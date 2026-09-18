import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rateLimit";

const schema = z.object({
  pin: z.string().regex(/^\d{4}$/),
  easy_to_use: z.enum(["facil", "mais_ou_menos", "dificil"]),
  problem_resolved: z.enum(["sim", "nao", "em_parte"]),
  why_text: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v ? v : undefined)),
  extra_text: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export async function POST(request: NextRequest) {
  const allowed = await checkRateLimit(request, "public_feedback", { maxAttempts: 8, windowMinutes: 10 });
  if (!allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente." },
      { status: 429 }
    );
  }

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Responda se o sistema foi fácil e se o problema foi resolvido." },
      { status: 422 }
    );
  }

  const admin = createAdminClient();
  const { pin, easy_to_use, problem_resolved, why_text, extra_text } = parsed.data;

  const { data: ticket, error } = await admin
    .from("tickets")
    .select("id, status")
    .eq("access_pin", pin)
    .maybeSingle();

  if (error || !ticket) {
    return NextResponse.json({ error: "Código de acesso incorreto." }, { status: 404 });
  }

  if (!["FECHADO", "RESOLVIDO"].includes(ticket.status)) {
    return NextResponse.json(
      { error: "A avaliação fica disponível depois que o chamado é finalizado." },
      { status: 400 }
    );
  }

  const { error: insertError } = await admin.from("ticket_feedback").insert({
    ticket_id: ticket.id,
    easy_to_use,
    problem_resolved,
    why_text: why_text ?? null,
    extra_text: extra_text ?? null,
  });

  if (insertError) {
    if (insertError.code === "23505") {
      return NextResponse.json({ error: "Você já enviou uma avaliação para este chamado." }, { status: 409 });
    }
    return NextResponse.json({ error: "Não foi possível enviar a avaliação." }, { status: 400 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
