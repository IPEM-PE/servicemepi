import Link from "next/link";
import { PriorityBadge, StatusBadge } from "@/components/Badges";
import { shortDateTime } from "@/components/tickets/TicketsBoard";
import type { TicketRow } from "@/components/tickets/types";

export function TicketsTable({
  tickets,
  loading,
  emptyMessage,
}: {
  tickets: TicketRow[];
  loading: boolean;
  emptyMessage: string;
}) {
  return (
    <div className="card-flush">
      <div className="overflow-x-auto scroll-thin">
        <table className="min-w-[980px]">
          <thead>
            <tr>
              <th className="w-[110px]">Protocolo</th>
              <th>Chamado</th>
              <th className="w-[190px]">Solicitante</th>
              <th className="w-[170px]">Atendente</th>
              <th className="w-[120px]">Prioridade</th>
              <th className="w-[190px]">Status</th>
              <th className="w-[170px]">Criado em</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="py-10 text-center text-sm text-muted">
                  Carregando chamados...
                </td>
              </tr>
            )}

            {!loading && tickets.length === 0 && (
              <tr>
                <td colSpan={7} className="py-10 text-center text-sm text-muted">
                  {emptyMessage}
                </td>
              </tr>
            )}

            {tickets.map((ticket) => (
              <tr key={ticket.id}>
                <td>
                  <Link
                    href={`/tickets/${ticket.id}`}
                    className="font-mono text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline"
                  >
                    #{ticket.protocol}
                  </Link>
                </td>
                <td>
                  <Link href={`/tickets/${ticket.id}`} className="font-medium text-ink hover:text-brand-700">
                    {ticket.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted">
                    {ticket.categories?.name ?? "Sem categoria"}
                    {ticket.departments?.name ? ` · ${ticket.departments.name}` : ""}
                  </p>
                </td>
                <td className="text-muted">{ticket.requester_name}</td>
                <td>
                  {ticket.assigned_technician?.full_name ? (
                    <span className="text-ink">{ticket.assigned_technician.full_name}</span>
                  ) : (
                    <span className="text-muted">Não atribuído</span>
                  )}
                </td>
                <td>
                  <PriorityBadge priority={ticket.priority} />
                </td>
                <td>
                  <StatusBadge status={ticket.status} />
                </td>
                <td className="whitespace-nowrap text-muted">{shortDateTime(ticket.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
