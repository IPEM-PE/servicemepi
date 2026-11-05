import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  SEDE_RECIFE,
  TICKET_BRANCHES,
  type Ticket,
  type TicketPriority,
  type TicketStatus,
} from "@/types/domain";
import { assertTransition } from "./stateMachine";
import { addBusinessMinutes } from "./slaCalculator";
import { notifyTicketEvent } from "./pushNotify";

// Base comum: quem abre o chamado (solicitante) não tem conta no sistema —
// é identificado por nome (obrigatório) e contato (opcional) em texto livre.
const requesterFields = {
  requester_name: z.string().min(2).max(120),
  requester_contact: z.string().min(3).max(120).nullable().optional(),
};

// Setor de origem: texto livre digitado por quem abre o chamado (não existe
// mais lista cadastrada de setores no formulário).
const departmentNameField = z
  .string()
  .trim()
  .max(120, { message: "O setor deve ter no máximo 120 caracteres." })
  .optional();

// Sede de origem: lista fixa (os mesmos valores do check constraint de
// tickets.branch no banco).
const branchField = z.enum(TICKET_BRANCHES, {
  errorMap: () => ({ message: "Selecione a sede." }),
});

// Formulário público (sem login): solicitante nunca escolhe CRÍTICA — só é
// definida por um técnico/admin ao classificar/assumir o chamado.
export const createTicketPublicSchema = z.object({
  ...requesterFields,
  title: z.string().min(5).max(120),
  description: z.string().min(10).max(2000),
  category_id: z.string().uuid(),
  subcategory_id: z.string().uuid().nullable().optional(),
  department_name: departmentNameField,
  branch: branchField,
  priority: z.enum(["ALTA", "NORMAL", "BAIXA"]).default("NORMAL"),
  asset_tag: z.string().max(120).nullable().optional(),
});

// Registro feito por um Técnico/Admin em nome de alguém (ex.: ligação
// telefônica) — aqui a equipe já pode classificar como CRÍTICA direto.
export const createTicketStaffSchema = createTicketPublicSchema.extend({
  priority: z.enum(["CRITICA", "ALTA", "NORMAL", "BAIXA"]).default("NORMAL"),
});

export class DomainError extends Error {}

/**
 * Cria um chamado. Usado tanto pelas rotas /api/public/tickets (formulário
 * público) e /api/tickets (staff logado) quanto, futuramente, pelos
 * handlers do Slack — nunca duplicar esta lógica.
 */
export async function createTicket(
  supabase: SupabaseClient,
  input: z.infer<typeof createTicketStaffSchema>,
  options: { createdBy: string | null; source: "public" | "web" | "slack" }
): Promise<Ticket> {
  if (input.branch === SEDE_RECIFE && (input.department_name ?? "").trim().length < 2) {
    throw new DomainError("Informe o seu setor.");
  }

  const { data: ticket, error } = await supabase
    .from("tickets")
    .insert({
      title: input.title,
      description: input.description,
      category_id: input.category_id,
      subcategory_id: input.subcategory_id ?? null,
      department_name:
        input.branch === SEDE_RECIFE
          ? (input.department_name ?? "").trim()
          : "Não se aplica",
      branch: input.branch,
      priority: input.priority,
      requester_name: input.requester_name,
      requester_contact: input.requester_contact ?? null,
      created_by: options.createdBy,
      asset_tag: input.asset_tag ?? null,
      source: options.source,
    })
    .select("*")
    .single();

  if (error) throw new DomainError(error.message);

  await recordHistory(supabase, ticket.id, options.createdBy, "created", null, ticket.status);
  await initializeSla(supabase, ticket.id, ticket.priority as TicketPriority);
  void notifyTicketEvent(ticket, "created");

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
  void notifyTicketEvent(updated, "assigned");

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
  void notifyTicketEvent(updated, "status");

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
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", authorId)
    .maybeSingle();

  const { data, error } = await supabase
    .from("ticket_comments")
    .insert({
      ticket_id: ticketId,
      author_id: authorId,
      author_type: "staff",
      author_name: profile?.full_name ?? "Técnico",
      body,
      is_internal: isInternal,
    })
    .select("*")
    .single();
  if (error) throw new DomainError(error.message);

  await recordHistory(supabase, ticketId, authorId, "comment_added", null, isInternal ? "internal" : "public");
  return data;
}
