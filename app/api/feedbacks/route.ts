import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { data, error } = await supabase
    .from("ticket_feedback")
    .select(
      "id, easy_to_use, problem_resolved, why_text, extra_text, created_at, tickets(protocol, title, requester_name)"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: "Não foi possível carregar as avaliações." }, { status: 400 });
  }

  return NextResponse.json({ feedbacks: data ?? [] });
}
