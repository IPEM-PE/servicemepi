import type { TicketStatus } from "@/types/domain";

// Transições permitidas — sem o status "Triagem": o chamado vai direto de
// Novo para Em Atendimento no momento em que é atribuído a um técnico.
export const ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  NOVO: ["EM_ATENDIMENTO", "CANCELADO"],
  EM_ATENDIMENTO: ["AGUARDANDO_USUARIO", "RESOLVIDO", "CANCELADO"],
  AGUARDANDO_USUARIO: ["EM_ATENDIMENTO"],
  RESOLVIDO: ["FECHADO", "EM_ATENDIMENTO"],
  FECHADO: ["EM_ATENDIMENTO"],
  CANCELADO: [],
};

export function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  if (from === to) return false;
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertTransition(from: TicketStatus, to: TicketStatus) {
  if (!canTransition(from, to)) {
    throw new Error(
      `Transição não permitida: ${from} → ${to}. Transições válidas a partir de ${from}: ${
        ALLOWED_TRANSITIONS[from]?.join(", ") || "nenhuma"
      }.`
    );
  }
}
