import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  priority: z.enum(["CRITICA", "ALTA", "NORMAL", "BAIXA"]),
  response_minutes: z.number().int().positive(),
  resolution_minutes: z.number().int().positive(),
});

export async function GET() {
  const supabase = createClient();
  const { data, error } = await supabase.from("sla_policies").select("*").order("priority");
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ policies: data });
}

export async function PUT(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  const { data, error } = await supabase
    .from("sla_policies")
    .update({
      response_minutes: parsed.data.response_minutes,
      resolution_minutes: parsed.data.resolution_minutes,
    })
    .eq("priority", parsed.data.priority)
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ policy: data });
}
