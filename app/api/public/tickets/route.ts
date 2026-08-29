import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createTicket, createTicketPublicSchema, DomainError } from "@/services/ticket/ticketService";

// Rota pública: quem abre o chamado não tem conta no sistema, então não há
// sessão/JWT de usuário aqui. Por isso usamos a service_role (que ignora
// RLS) apenas neste endpoint, com validação estrita do payload via zod —
// é a única porta de entrada de dados não autenticados no sistema.
export async function POST(request: NextRequest) {
  const parsed = createTicketPublicSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const admin = createAdminClient();

  try {
    const ticket = await createTicket(admin, parsed.data, { createdBy: null, source: "public" });
    return NextResponse.json({ protocol: ticket.protocol }, { status: 201 });
  } catch (err) {
    const message = err instanceof DomainError ? err.message : "Erro ao registrar o chamado.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
