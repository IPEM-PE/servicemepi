import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rateLimit";
import { recordHistory } from "@/services/ticket/ticketService";

const schema = z.object({
  pin: z.string().regex(/^\d{4}$/),
  body: z.string().trim().min(1).max(4000),
});

// O solicitante não possui conta. O PIN único autoriza apenas o envio
// de uma mensagem ao chamado correspondente; o nome vem do próprio chamado,
// nunca do corpo da requisição.
export async function POST(request: NextRequest) {
  const allowed = await checkRateLimit(request, "add_public_comment", { maxAttempts: 10, windowMinutes: 10 });
  if (!allowed) {
    return NextResponse.json(
      { error: "Muitas mensagens em pouco tempo. Aguarde alguns minutos e tente novamente." },
      { status: 429 }
    );
  }

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Escreva uma mensagem de até 4.000 caracteres." }, { status: 422 });
  }

  const admin = createAdminClient();
  const { pin, body } = parsed.data;
  const { data: ticket, error } = await admin
    .from("tickets")
    .select("id, requester_name")
    .eq("access_pin", pin)
    .maybeSingle();

  if (error || !ticket) {
    return NextResponse.json({ error: "Código de acesso incorreto." }, { status: 404 });
  }

  const { data: comment, error: commentError } = await admin
    .from("ticket_comments")
    .insert({
      ticket_id: ticket.id,
      author_id: null,
      author_type: "requester",
      author_name: ticket.requester_name,
      body,
      is_internal: false,
    })
    .select("body, author_name, author_type, created_at")
    .single();

  if (commentError) {
    return NextResponse.json({ error: "Não foi possível enviar a mensagem." }, { status: 400 });
  }

  await recordHistory(admin, ticket.id, null, "comment_added", null, "public");
  return NextResponse.json({ comment }, { status: 201 });
}
