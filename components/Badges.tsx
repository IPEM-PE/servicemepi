import { PRIORITY_LABELS, STATUS_LABELS, type TicketPriority, type TicketStatus } from "@/types/domain";

const STATUS_COLORS: Record<TicketStatus, string> = {
  NOVO: "bg-line text-ink",
  TRIAGEM: "bg-accentSoft text-accent",
  EM_ATENDIMENTO: "bg-accentSoft text-accent",
  AGUARDANDO_USUARIO: "bg-amber-100 text-amber-800",
  RESOLVIDO: "bg-green-100 text-green-800",
  FECHADO: "bg-line text-low",
  CANCELADO: "bg-line text-low line-through",
};

const PRIORITY_COLORS: Record<TicketPriority, string> = {
  CRITICA: "bg-red-100 text-critical",
  ALTA: "bg-orange-100 text-high",
  NORMAL: "bg-accentSoft text-accent",
  BAIXA: "bg-line text-low",
};

export function StatusBadge({ status }: { status: TicketStatus }) {
  return <span className={`badge ${STATUS_COLORS[status]}`}>{STATUS_LABELS[status]}</span>;
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return <span className={`badge ${PRIORITY_COLORS[priority]}`}>{PRIORITY_LABELS[priority]}</span>;
}
