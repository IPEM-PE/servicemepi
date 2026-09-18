import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createTicket, createTicketPublicSchema, DomainError } from "@/services/ticket/ticketService";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { verifyTurnstile } from "@/lib/turnstile";

const bodySchema = createTicketPublicSchema.extend({
  turnstile_token: z.string().optional(),
});

// Rota pública: quem abre o chamado não tem conta no sistema, então não há
// sessão/JWT de usuário aqui. Por isso usamos a service_role (que ignora
// RLS) apenas neste endpoint, com validação estrita do payload via zod —
// é a única porta de entrada de dados não autenticados no sistema.
export async function POST(request: NextRequest) {
  const allowed = await checkRateLimit(request, "create_ticket", { maxAttempts: 50, windowMinutes: 60 });
  if (!allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo." },
      { status: 429 }
    );
  }

  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const captchaOk = await verifyTurnstile(parsed.data.turnstile_token ?? null, getClientIp(request));
  if (!captchaOk) {
    return NextResponse.json({ error: "Verificação de segurança falhou. Tente novamente." }, { status: 400 });
  }

  const admin = createAdminClient();

  try {
    const ticket = await createTicket(admin, parsed.data, { createdBy: null, source: "public" });
    return NextResponse.json(
      { id: ticket.id, protocol: ticket.protocol, access_pin: ticket.access_pin },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof DomainError ? err.message : "Erro ao registrar o chamado.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
