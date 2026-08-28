import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Ticket, TicketPriority, TicketStatus } from "@/types/domain";
import { assertTransition } from "./stateMachine";
import { addBusinessMinutes } from "./slaCalculator";

export const createTicketSchema = z.object({
  title: z.string().min(5).max(120),
  description: z.string().min(10).max(2000),
  category_id: z.string().uuid(),
  subcategory_id: z.string().uuid().nullable().optional(),
  priority: z.enum(["ALTA", "NORMAL", "BAIXA"]).default("NORMAL"),
  // CRÍTICA não pode ser escolhida pelo solicitante (seção 4.3) — só na triagem.
  asset_tag: z.string().max(120).nullable().optional(),
});

export class DomainError extends Error {}

/**
 * Cria um chamado. Usado tanto pela rota /api/tickets (Web) quanto,
 * futuramente, pelos handlers do Slack — nunca duplicar esta lógica.
 */
export async function createTicket(
  supabase: SupabaseClient,
  requesterId: string,
  input: z.infer<typeof createTicketSchema>,
  source: "web" | "slack" = "web"
): Promise<Ticket> {
  const parsed = createTicketSchema.parse(input);

  const { data: ticket, error } = await supabase
    .from("tickets")
    .insert({
      title: parsed.title,
      description: parsed.description,
      category_id: parsed.category_id,
      subcategory_id: parsed.subcategory_id ?? null,
      priority: parsed.priority,
      requester_id: requesterId,
      asset_tag: parsed.asset_tag ?? null,
      source,
    })
    .select("*")
    .single();

  if (error) throw new DomainError(error.message);

  await recordHistory(supabase, ticket.id, requesterId, "created", null, ticket.status);
  await initializeSla(supabase, ticket.id, ticket.priority as TicketPriority);

  return ticket as Ticket;
}

async function initializeSla(
  supabase: SupabaseClient,
  ticketId: string,
  priority: TicketPriority
) {
  const { data: policy } = await supabase
    .from("sla_policies")
    .select("response_minutes, resolution_minutes")
    .eq("priority", priority)
    .single();

  if (!policy) return;

  const now = new Date();
  const responseDue = await addBusinessMinutes(
    supabase,
    now,
    policy.response_minutes,
    priority
  );
  const resolutionDue = await addBusinessMinutes(
    supabase,
    now,
    policy.resolution_minutes,
    priority
  );

  await supabase.from("ticket_sla").insert({
    ticket_id: ticketId,
    response_due_at: responseDue.toISOString(),
    resolution_due_at: resolutionDue.toISOString(),
  });
}

export async function recordHistory(
  supabase: SupabaseClient,
  ticketId: string,
  actorId: string | null,
  action: string,
  fromValue: string | null,
  toValue: string | null
) {
  await supabase.from("ticket_history").insert({
    ticket_id: ticketId,
    actor_id: actorId,
    action,
    from_value: fromValue,
    to_value: toValue,
  });
}

export async function assignTicket(
  supabase: SupabaseClient,
  ticketId: string,
  actorId: string,
  technicianId: string
): Promise<Ticket> {
  const { data: current, error: fetchError } = await supabase
    .from("tickets")
    .select("*")
    .eq("id", ticketId)
    .single();
  if (fetchError || !current) throw new DomainError("Chamado não encontrado.");

  const from = current.status as TicketStatus;
  const to: TicketStatus = "EM_ATENDIMENTO";
  if (from !== "EM_ATENDIMENTO") {
    assertTransition(from, to);
  }

  const { data: updated, error } = await supabase
    .from("tickets")
    .update({ assigned_to: technicianId, status: to })
    .eq("id", ticketId)
    .select("*")
    .single();
  if (error) throw new DomainError(error.message);

  await recordHistory(supabase, ticketId, actorId, "assigned", current.assigned_to, technicianId);
  if (from !== to) {
    await recordHistory(supabase, ticketId, actorId, "status_changed", from, to);
  }

  return updated as Ticket;
}

export async function changeStatus(
  supabase: SupabaseClient,
  ticketId: string,
  actorId: string,
  toStatus: TicketStatus
): Promise<Ticket> {
  const { data: current, error: fetchError } = await supabase
    .from("tickets")
    .select("*")
    .eq("id", ticketId)
    .single();
  if (fetchError || !current) throw new DomainError("Chamado não encontrado.");

  const from = current.status as TicketStatus;
  assertTransition(from, toStatus);

  const patch: Record<string, unknown> = { status: toStatus };
  if (toStatus === "RESOLVIDO") patch.resolved_at = new Date().toISOString();
  if (toStatus === "FECHADO") patch.closed_at = new Date().toISOString();

  const { data: updated, error } = await supabase
    .from("tickets")
    .update(patch)
    .eq("id", ticketId)
    .select("*")
    .single();
  if (error) throw new DomainError(error.message);

  await recordHistory(supabase, ticketId, actorId, "status_changed", from, toStatus);
  await handleSlaOnStatusChange(supabase, ticketId, from, toStatus);

  return updated as Ticket;
}

// Pausa/retoma o cronômetro de solução ao entrar/sair de AGUARDANDO_USUARIO
// (seção 3.3 da especificação).
async function handleSlaOnStatusChange(
  supabase: SupabaseClient,
  ticketId: string,
  from: TicketStatus,
  to: TicketStatus
) {
  const { data: sla } = await supabase
    .from("ticket_sla")
    .select("*")
    .eq("ticket_id", ticketId)
    .single();
  if (!sla) return;

  const now = new Date();

  if (to === "AGUARDANDO_USUARIO") {
    await supabase
      .from("ticket_sla")
      .update({ paused_since: now.toISOString() })
      .eq("ticket_id", ticketId);
    return;
  }

  if (from === "AGUARDANDO_USUARIO" && sla.paused_since) {
    const pausedMinutes =
      Math.floor((now.getTime() - new Date(sla.paused_since).getTime()) / 60_000);
    await supabase
      .from("ticket_sla")
      .update({
        paused_since: null,
        paused_minutes: (sla.paused_minutes ?? 0) + pausedMinutes,
        resolution_due_at: sla.resolution_due_at
          ? new Date(
              new Date(sla.resolution_due_at).getTime() + pausedMinutes * 60_000
            ).toISOString()
          : sla.resolution_due_at,
      })
      .eq("ticket_id", ticketId);
  }
}

export async function addComment(
  supabase: SupabaseClient,
  ticketId: string,
  authorId: string,
  body: string,
  isInternal: boolean
) {
  const { data, error } = await supabase
    .from("ticket_comments")
    .insert({ ticket_id: ticketId, author_id: authorId, body, is_internal: isInternal })
    .select("*")
    .single();
  if (error) throw new DomainError(error.message);

  await recordHistory(supabase, ticketId, authorId, "comment_added", null, isInternal ? "internal" : "public");
  return data;
}
