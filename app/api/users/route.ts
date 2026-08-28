import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasRole } from "@/lib/auth";
import type { RoleName } from "@/types/domain";

const schema = z.object({
  full_name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["requester", "technician", "manager", "admin"]),
});

export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { data: profiles } = await supabase
    .from("profiles")
    .select("*, user_roles(roles(name))")
    .order("full_name");

  return NextResponse.json({
    users: (profiles ?? []).map((p: any) => ({
      ...p,
      roles: p.user_roles.map((ur: any) => ur.roles.name),
    })),
  });
}

export async function POST(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("roles(name)")
    .eq("user_id", user.id);
  const roles = (roleRows ?? []).map((r: any) => r.roles.name) as RoleName[];

  if (!hasRole(roles, "admin")) {
    return NextResponse.json({ error: "Apenas administradores podem criar usuários." }, { status: 403 });
  }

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

  // O trigger on_auth_user_created já cria o profile e atribui 'requester'.
  // Se o papel solicitado for diferente, ajustamos aqui.
  if (parsed.data.role !== "requester") {
    const { data: roleRow } = await admin.from("roles").select("id").eq("name", parsed.data.role).single();
    if (roleRow) {
      await admin.from("user_roles").insert({ user_id: created.user.id, role_id: roleRow.id });
    }
  }

  await admin.from("admin_audit_log").insert({
    actor_id: user.id,
    action: "user_created",
    entity: "profiles",
    entity_id: created.user.id,
    to_value: parsed.data.role,
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
