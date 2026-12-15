import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isLegalDepartment } from "@/lib/feedbackPrivacy";
import { changeStatus, DomainError, recordHistory } from "@/services/ticket/ticketService";
import type { TicketStatus } from "@/types/domain";

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { data: ticket, error } = await supabase
    .from("tickets")
    .select(
      "*, categories(name), subcategories(name), ticket_sla(*), assigned_technician:profiles!tickets_assigned_to_fkey(full_name)"
    )
    .eq("id", params.id)
    .single();

  if (error || !ticket) {
    return NextResponse.json(
      { error: "Chamado não encontrado ou sem permissão." },
      { status: 404 }
    );
  }

  const { data: comments } = await supabase
    .from("ticket_comments")
    .select("*, profiles(full_name)")
    .eq("ticket_id", params.id)
    .order("created_at", { ascending: true });

  const { data: history } = await supabase
    .from("ticket_history")
    .select("*, profiles(full_name)")
    .eq("ticket_id", params.id)
    .order("created_at", { ascending: true });

  const feedbackResult = isLegalDepartment(ticket.department_name)
    ? await supabase
        .from("ticket_feedback")
        .select("easy_to_use, problem_resolved, why_text, extra_text, created_at")
        .eq("ticket_id", params.id)
        .maybeSingle()
    : { data: null };

  const feedback = feedbackResult.data;

  const commentsWithAuthor = (comments ?? []).map((comment: any) => {
    const profile = Array.isArray(comment.profiles)
      ? comment.profiles[0]
      : comment.profiles;

    return {
      ...comment,
      author_name:
        comment.author_type === "requester"
          ? comment.author_name ?? "Solicitante"
          : comment.author_name ?? profile?.full_name ?? "Técnico",
    };
  });

  return NextResponse.json({
    ticket,
    comments: commentsWithAuthor,
    history,
    feedback,
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const body = await request.json();

  try {
    if (body.status) {
      const ticket = await changeStatus(
        supabase,
        params.id,
        user.id,
        body.status as TicketStatus
      );

      return NextResponse.json({ ticket });
    }

    if (body.priority) {
      const { data: current } = await supabase
        .from("tickets")
        .select("priority")
        .eq("id", params.id)
        .single();

      const { data: ticket, error } = await supabase
        .from("tickets")
        .update({ priority: body.priority })
        .eq("id", params.id)
        .select("*")
        .single();

      if (error) throw new DomainError(error.message);

      await recordHistory(
        supabase,
        params.id,
        user.id,
        "priority_changed",
        current?.priority ?? null,
        body.priority
      );

      return NextResponse.json({ ticket });
    }

    return NextResponse.json({ error: "Nada para atualizar." }, { status: 400 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao atualizar o chamado.";

    return NextResponse.json({ error: message }, { status: 400 });
  }
}