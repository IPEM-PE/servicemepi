import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const schema = z.object({
  unavailable_systems: z.array(z.string().trim().min(1).max(100)).max(30),
  other_notices: z.string().max(3000),
});

export async function GET() {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("service_notices")
    .select("unavailable_systems, other_notices, updated_at")
    .eq("id", true)
    .single();
  if (error) return NextResponse.json({ error: "Não foi possível carregar os avisos." }, { status: 503 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function PUT(request: NextRequest) {
  const currentUser = await getCurrentUser();
  if (!currentUser) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  if (!isStaff(currentUser.roles)) return NextResponse.json({ error: "Acesso restrito à equipe de TI." }, { status: 403 });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  const unavailable_systems = [...new Set(parsed.data.unavailable_systems.map((name) => name.trim()).filter(Boolean))];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("service_notices")
    .update({ ...parsed.data, unavailable_systems, updated_at: new Date().toISOString() })
    .eq("id", true)
    .select("unavailable_systems, other_notices, updated_at")
    .single();
  if (error) return NextResponse.json({ error: "Não foi possível salvar os avisos." }, { status: 400 });
  return NextResponse.json(data);
}
