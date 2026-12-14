import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isLegalDepartment } from "@/lib/feedbackPrivacy";

export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { data, error } = await supabase
    .from("ticket_feedback")
    .select(
      "id, easy_to_use, problem_resolved, why_text, extra_text, created_at, tickets(protocol, title, requester_name, department_name)"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: "Não foi possível carregar as avaliações." }, { status: 400 });
  }

  const feedbacks = (data ?? []).map((feedback: any) => {
    const ticket = Array.isArray(feedback.tickets) ? feedback.tickets[0] : feedback.tickets;
    const identified = isLegalDepartment(ticket?.department_name);

    return {
      id: feedback.id,
      easy_to_use: feedback.easy_to_use,
      problem_resolved: feedback.problem_resolved,
      why_text: feedback.why_text,
      extra_text: feedback.extra_text,
      created_at: feedback.created_at,
      is_anonymous: !identified,
      requester_name: identified ? ticket?.requester_name ?? "Solicitante" : null,
      ticket_protocol: identified ? ticket?.protocol ?? null : null,
      ticket_title: identified ? ticket?.title ?? null : null,
      ticket_department: identified ? ticket?.department_name ?? "Jurídico" : null,
    };
  });

  return NextResponse.json({ feedbacks });
}
