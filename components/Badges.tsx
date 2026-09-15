import { PRIORITY_LABELS, STATUS_LABELS, type TicketPriority, type TicketStatus } from "@/types/domain";

// Um único mapa por status alimenta o badge, o ponto colorido e a faixa da
// coluna no quadro — evita cor divergente entre as três representações.
export const STATUS_STYLE: Record<TicketStatus, { badge: string; dot: string; accent: string }> = {
  NOVO: { badge: "badge-info", dot: "bg-brand-500", accent: "bg-brand-500" },
  EM_ATENDIMENTO: { badge: "badge-warn", dot: "bg-amber-500", accent: "bg-amber-500" },
  AGUARDANDO_USUARIO: { badge: "badge-neutral", dot: "bg-slate-400", accent: "bg-slate-400" },
  RESOLVIDO: { badge: "badge-success", dot: "bg-emerald-500", accent: "bg-emerald-500" },
  FECHADO: { badge: "badge-neutral", dot: "bg-slate-400", accent: "bg-slate-400" },
  CANCELADO: { badge: "badge-neutral line-through", dot: "bg-slate-300", accent: "bg-slate-300" },
};

const PRIORITY_TONE: Record<TicketPriority, string> = {
  CRITICA: "badge-danger",
  ALTA: "badge-warn",
  NORMAL: "badge-info",
  BAIXA: "badge-neutral",
};

export function StatusBadge({ status }: { status: TicketStatus }) {
  return (
    <span className={`badge ${STATUS_STYLE[status].badge}`}>
      <span className={`badge-dot ${STATUS_STYLE[status].dot}`} />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return <span className={`badge ${PRIORITY_TONE[priority]}`}>{PRIORITY_LABELS[priority]}</span>;
}

export function RoleBadge({ label, tone = "info" }: { label: string; tone?: "info" | "neutral" }) {
  return <span className={`badge ${tone === "info" ? "badge-info" : "badge-neutral"}`}>{label}</span>;
}

export function SlaBadge({ breached }: { breached: boolean }) {
  if (!breached) return <span className="badge badge-success">No prazo</span>;
  return <span className="badge badge-danger">SLA vencido</span>;
}
