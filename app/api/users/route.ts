import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasRole } from "@/lib/auth";
import { STAFF_ROLES, type RoleName, type StaffRoleName } from "@/types/domain";

const schema = z.object({
  full_name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["technician", "admin"]),
});

const userActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("reset_password"),
    user_id: z.string().uuid(),
    password: z.string().min(8),
  }),
  z.object({
    action: z.literal("update_role"),
    user_id: z.string().uuid(),
    role: z.enum(["technician", "admin"]),
  }),
  z.object({
    action: z.literal("delete"),
    user_id: z.string().uuid(),
  }),
]);

async function requireAdmin() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Não autenticado." }, { status: 401 }) };

  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("roles(name)")
    .eq("user_id", user.id);
  const roles = (roleRows ?? []).map((row: any) => row.roles.name) as RoleName[];
  if (!hasRole(roles, "admin")) {
    return { error: NextResponse.json({ error: "Apenas administradores podem gerenciar usuários." }, { status: 403 }) };
  }

  return { supabase, user };
}

export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const { data: profiles } = await auth.supabase
    .from("profiles")
    .select("*, user_roles(roles(name))")
    .order("full_name");

  return NextResponse.json({
    current_user_id: auth.user.id,
    users: (profiles ?? [])
      .map((profile: any) => ({
        ...profile,
        roles: profile.user_roles.map((userRole: any) => userRole.roles.name),
      }))
      .filter((profile: any) => profile.roles.some((role: RoleName) => role === "technician" || role === "admin")),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  const admin = createAdminClient();

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.full_name },
  });
  if (createError || !created.user) {
    return NextResponse.json({ error: createError?.message ?? "Erro ao criar usuário." }, { status: 400 });
  }

  // O trigger on_auth_user_created só cria o profile — o papel (Técnico ou
  // Admin) é sempre atribuído explicitamente aqui, nunca por padrão.
  const { data: roleRow } = await admin.from("roles").select("id").eq("name", parsed.data.role).single();
  if (roleRow) {
    await admin.from("user_roles").insert({ user_id: created.user.id, role_id: roleRow.id });
  }

  await admin.from("admin_audit_log").insert({
    actor_id: auth.user.id,
    action: "user_created",
    entity: "profiles",
    entity_id: created.user.id,
    to_value: parsed.data.role,
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const parsed = userActionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  const admin = createAdminClient();
  const action = parsed.data;
  const { data: target, error: targetError } = await admin
    .from("profiles")
    .select("id, full_name, user_roles(roles(name))")
    .eq("id", action.user_id)
    .maybeSingle();

  if (targetError || !target) {
    return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  }

  const targetRoles = (target.user_roles ?? []).map((userRole: any) => userRole.roles.name) as RoleName[];
  if (!targetRoles.some((role) => role === "technician" || role === "admin")) {
    return NextResponse.json({ error: "Somente contas da equipe podem ser gerenciadas aqui." }, { status: 400 });
  }

  if (action.action === "update_role") {
    // O ator é sempre admin, então bloquear a mudança do próprio papel garante
    // que sempre reste pelo menos um administrador no sistema.
    if (action.user_id === auth.user.id) {
      return NextResponse.json({ error: "Você não pode alterar o próprio papel." }, { status: 400 });
    }

    // Se a conta tiver os dois papéis, o mais permissivo é o que vale.
    const currentRole: StaffRoleName = targetRoles.includes("admin") ? "admin" : "technician";
    if (currentRole === action.role) return NextResponse.json({ ok: true });

    const { data: staffRoles } = await admin.from("roles").select("id, name").in("name", STAFF_ROLES);
    const roleIdByName = new Map((staffRoles ?? []).map((row: any) => [row.name as StaffRoleName, row.id as string]));
    const nextRoleId = roleIdByName.get(action.role);
    const staffRoleIds = STAFF_ROLES.map((role) => roleIdByName.get(role)).filter(
      (id): id is string => Boolean(id)
    );
    if (!nextRoleId || staffRoleIds.length === 0) {
      return NextResponse.json({ error: "Papel inválido." }, { status: 400 });
    }

    // A conta fica com exatamente um papel de equipe: remove os papéis atuais e
    // grava o novo em uma única operação de escrita.
    const { error: deleteRoleError } = await admin
      .from("user_roles")
      .delete()
      .eq("user_id", action.user_id)
      .in("role_id", staffRoleIds);
    if (deleteRoleError) return NextResponse.json({ error: deleteRoleError.message }, { status: 400 });

    const { error: insertRoleError } = await admin
      .from("user_roles")
      .insert({ user_id: action.user_id, role_id: nextRoleId });
    if (insertRoleError) return NextResponse.json({ error: insertRoleError.message }, { status: 400 });

    await admin.from("admin_audit_log").insert({
      actor_id: auth.user.id,
      action: "user_role_changed",
      entity: "profiles",
      entity_id: action.user_id,
      from_value: currentRole ?? null,
      to_value: action.role,
    });

    return NextResponse.json({ ok: true });
  }

  if (action.action === "reset_password") {
    const { error } = await admin.auth.admin.updateUserById(action.user_id, { password: action.password });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await admin.from("profiles").update({ must_change_password: true }).eq("id", action.user_id);
    await admin.from("admin_audit_log").insert({
      actor_id: auth.user.id,
      action: "user_password_reset",
      entity: "profiles",
      entity_id: action.user_id,
      to_value: target.full_name,
    });

    return NextResponse.json({ ok: true });
  }

  if (action.user_id === auth.user.id) {
    return NextResponse.json({ error: "Você não pode excluir a própria conta." }, { status: 400 });
  }

  if (targetRoles.includes("admin")) {
    const { data: adminRole } = await admin.from("roles").select("id").eq("name", "admin").single();
    if (adminRole) {
      const { count } = await admin
        .from("user_roles")
        .select("user_id", { count: "exact", head: true })
        .eq("role_id", adminRole.id);
      if ((count ?? 0) <= 1) {
        return NextResponse.json({ error: "Não é possível excluir o último administrador." }, { status: 400 });
      }
    }
  }

  await admin.from("admin_audit_log").insert({
    actor_id: auth.user.id,
    action: "user_deleted",
    entity: "profiles",
    entity_id: action.user_id,
    from_value: target.full_name,
  });

  const { error } = await admin.auth.admin.deleteUser(action.user_id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ ok: true });
}
