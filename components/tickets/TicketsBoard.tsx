import Link from "next/link";
import { PriorityBadge, SlaBadge, STATUS_STYLE } from "@/components/Badges";
import { EmptyColumnState } from "@/components/ui/EmptyState";
import { STATUS_LABELS, type TicketStatus } from "@/types/domain";
import type { TicketRow } from "@/components/tickets/types";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function shortDateTime(value: string) {
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// O status só é alterado no detalhe do chamado (a máquina de estados do
// servidor valida as transições) — por isso o cartão é só um link.
export function TicketCard({ ticket }: { ticket: TicketRow }) {
  return (
    <Link href={`/tickets/${ticket.id}`} className="board-card">
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-2xs font-semibold text-brand-600">#{ticket.protocol}</span>
        <span className="shrink-0 text-2xs text-muted">{shortDateTime(ticket.created_at)}</span>
      </div>

      <p className="mt-2 line-clamp-2 text-sm font-medium leading-snug text-ink">{ticket.title}</p>

      <div className="mt-2.5 flex items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-100 text-2xs font-semibold text-brand-700">
          {initials(ticket.requester_name)}
        </span>
        <span className="truncate text-xs text-muted">{ticket.requester_name}</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <PriorityBadge priority={ticket.priority} />
        {ticket.categories?.name ? (
          <span className="badge badge-neutral">{ticket.categories.name}</span>
        ) : null}
        {ticket.sla_breached ? <SlaBadge breached /> : null}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5 text-2xs text-muted">
        <span className="truncate">
          {ticket.assigned_technician?.full_name ?? "Não atribuído"}
        </span>
        <span className="shrink-0 truncate">{ticket.departments?.name ?? "-"}</span>
      </div>
    </Link>
  );
}

export function TicketsBoard({
  tickets,
  statuses,
  emptyLabel,
}: {
  tickets: TicketRow[];
  statuses: TicketStatus[];
  emptyLabel: string;
}) {
  return (
    <div className="board scroll-thin">
      {statuses.map((status) => {
        const items = tickets.filter((ticket) => ticket.status === status);
        const style = STATUS_STYLE[status];
        return (
          <section key={status} className="board-col" aria-label={STATUS_LABELS[status]}>
            <span className={`board-col-accent ${style.accent}`} />
            <header className="board-col-head">
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                <h2 className="text-sm font-semibold tracking-tight text-ink">{STATUS_LABELS[status]}</h2>
              </div>
              <span className="rounded-full bg-lowSoft px-2 py-0.5 text-2xs font-semibold text-muted">
                {items.length}
              </span>
            </header>
            <div className="flex flex-col gap-2.5 p-3">
              {items.length === 0 ? (
                <EmptyColumnState label={emptyLabel} />
              ) : (
                items.map((ticket) => <TicketCard key={ticket.id} ticket={ticket} />)
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
