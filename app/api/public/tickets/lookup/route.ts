import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  protocol: z.string().min(3).max(40),
  contact: z.string().max(120).optional(),
});

// Rota pública (sem login) — usada pela tela /acompanhar. Devolve só o
// necessário para o solicitante entender o andamento (status, categoria,
// comentários NÃO internos, histórico de mudança de status). Nunca expõe
// e-mail/telefone de terceiros, quem é o técnico responsável, notas
// internas, nem qualquer outro chamado além do consultado.
//
// Proteção contra "adivinhar o protocolo": se o chamado tiver contato
// cadastrado, é obrigatório informá-lo corretamente para ver o andamento.
// Chamados sem contato cadastrado (campo é opcional) ficam com essa camada
// de proteção mais fraca — é um trade-off aceitável para um sistema interno
// de baixa sensibilidade, mas fica registrado aqui para quem for evoluir.
export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe um protocolo válido." }, { status: 422 });
  }

  const protocol = parsed.data.protocol.trim().toUpperCase();
  const contact = parsed.data.contact?.trim().toLowerCase();

  const admin = createAdminClient();

  const { data: ticket, error } = await admin
    .from("tickets")
    .select(
      "id, protocol, title, status, priority, created_at, resolved_at, closed_at, requester_contact, categories(name), subcategories(name), departments(name)"
    )
    .eq("protocol", protocol)
    .maybeSingle();

  if (error || !ticket) {
    return NextResponse.json({ error: "Não encontramos nenhum chamado com esse protocolo." }, { status: 404 });
  }

  if (ticket.requester_contact) {
    const matches = contact && ticket.requester_contact.trim().toLowerCase() === contact;
    if (!matches) {
      return NextResponse.json(
        { error: "Protocolo encontrado, mas o e-mail/telefone não confere. Confira e tente novamente." },
        { status: 403 }
      );
    }
  }

  const [{ data: comments }, { data: history }] = await Promise.all([
    admin
      .from("ticket_comments")
      .select("body, created_at")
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
    comments: comments ?? [],
    history: history ?? [],
  });
}
