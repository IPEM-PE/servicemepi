import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rateLimit";

const schema = z.object({
  protocol: z.string().min(3).max(40),
  pin: z.string().min(4).max(4),
});

// Rota pública (sem login) — usada pela tela /acompanhar. Devolve só o
// necessário para o solicitante entender o andamento (status, categoria,
// comentários NÃO internos, histórico de mudança de status). Nunca expõe
// e-mail/telefone de terceiros, quem é o técnico responsável, notas
// internas, nem qualquer outro chamado além do consultado.
//
// Autorização: protocolo + PIN de 4 dígitos gerado na criação do chamado
// (o protocolo sozinho é sequencial/previsível — o PIN cobre essa lacuna
// sem depender do contato, que é opcional).
export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe o protocolo e o código de acesso (4 dígitos)." }, { status: 422 });
  }

  const protocol = parsed.data.protocol.trim().toUpperCase();
  const pin = parsed.data.pin.trim();

  const admin = createAdminClient();

  const { data: ticket, error } = await admin
    .from("tickets")
    .select(
      "id, protocol, title, status, priority, access_pin, created_at, resolved_at, closed_at, categories(name), subcategories(name), departments(name)"
    )
    .eq("protocol", protocol)
    .maybeSingle();

  if (error || !ticket || ticket.access_pin !== pin) {
    // Consultas válidas atualizam a tela automaticamente a cada 15 s. O
    // limite precisa incidir somente sobre credenciais inválidas; caso
    // contrário a página ficaria congelada após alguns minutos.
    const allowed = await checkRateLimit(request, "lookup_ticket_invalid_pin", {
      maxAttempts: 15,
      windowMinutes: 10,
    });
    if (!allowed) {
      return NextResponse.json(
        { error: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo." },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: "Protocolo ou código de acesso incorretos. Confira e tente novamente." },
      { status: 404 }
    );
  }

  const [{ data: comments }, { data: history }] = await Promise.all([
    admin
      .from("ticket_comments")
      .select("body, created_at, author_name, author_type, profiles(full_name)")
      .eq("ticket_id", ticket.id)
      .eq("is_internal", false)
      .order("created_at", { ascending: true }),
    admin
      .from("ticket_history")
      .select("action, from_value, to_value, created_at")
      .eq("ticket_id", ticket.id)
      .in("action", ["created", "status_changed"])
      .order("created_at", { ascending: true }),
  ]);

  return NextResponse.json({
    ticket: {
      protocol: ticket.protocol,
      title: ticket.title,
      status: ticket.status,
      priority: ticket.priority,
      created_at: ticket.created_at,
      resolved_at: ticket.resolved_at,
      closed_at: ticket.closed_at,
      category: (ticket as any).categories?.name ?? null,
      subcategory: (ticket as any).subcategories?.name ?? null,
      department: (ticket as any).departments?.name ?? null,
    },
    comments: (comments ?? []).map((comment: any) => {
      const profile = Array.isArray(comment.profiles) ? comment.profiles[0] : comment.profiles;
      return {
        body: comment.body,
        created_at: comment.created_at,
        author_name:
          comment.author_type === "requester"
            ? comment.author_name ?? "Solicitante"
            : comment.author_name ?? profile?.full_name ?? "Técnico",
        author_type: comment.author_type,
      };
    }),
    history: history ?? [],
  });
}
