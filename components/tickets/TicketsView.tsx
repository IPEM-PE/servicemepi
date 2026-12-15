"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getPollIntervalMs } from "@/lib/pollInterval";
import { PRIORITY_LABELS, STATUS_LABELS, type TicketStatus } from "@/types/domain";
import { IconBoard, IconList, IconSearch } from "@/components/icons";
import { PdfPrintButton } from "@/components/PdfPrintButton";
import { TicketsBoard } from "@/components/tickets/TicketsBoard";
import { TicketsTable } from "@/components/tickets/TicketsTable";
import type { TicketRow } from "@/components/tickets/types";

interface StatusOption {
  value: TicketStatus;
  label: string;
}

type Display = "board" | "list";

export function TicketsView({
  view,
  statuses,
  statusOptions,
  emptyMessage,
  emptyColumnLabel,
}: {
  view: "pending" | "done";
  statuses: TicketStatus[];
  statusOptions: StatusOption[];
  emptyMessage: string;
  emptyColumnLabel: string;
}) {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [search, setSearch] = useState("");
  const [display, setDisplay] = useState<Display>("board");

  const filtersRef = useRef({ status, priority, search });
  filtersRef.current = { status, priority, search };

  const load = useCallback(
    async (opts: { silent?: boolean } = {}) => {
      if (!opts.silent) setLoading(true);
      const { status, priority, search } = filtersRef.current;
      const params = new URLSearchParams();
      params.set("view", view);
      if (status) params.set("status", status);
      if (priority) params.set("priority", priority);
      if (search) params.set("q", search);
      const res = await fetch(`/api/tickets?${params.toString()}`);
      const data = await res.json();
      setTickets(data.tickets ?? []);
      if (!opts.silent) setLoading(false);
    },
    [view]
  );

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, priority, load]);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    function scheduleNext() {
      if (stopped) return;
      timeoutId = setTimeout(async () => {
        await load({ silent: true });
        scheduleNext();
      }, getPollIntervalMs());
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        stopped = false;
        load({ silent: true });
        scheduleNext();
      } else {
        stopped = true;
        if (timeoutId) clearTimeout(timeoutId);
      }
    }

    if (document.visibilityState === "visible") scheduleNext();
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      stopped = true;
      if (timeoutId) clearTimeout(timeoutId);
      window.removeEventListener("focus", handleVisibility);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [load]);

  const reportTitle = view === "pending" ? "Chamados pendentes" : "Chamados encerrados";
  const reportFilename = `chamados-${view}-${new Date().toISOString().slice(0, 10)}`;

  return (
    <div>
      <div className="no-print toolbar-sticky mb-4">
        <div className="relative min-w-0 w-full flex-1 sm:min-w-[220px]">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            className="input pl-9"
            placeholder="Buscar por protocolo ou título"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            aria-label="Buscar chamados"
          />
        </div>

        <select
          className="select w-full sm:w-auto"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filtrar por status"
        >
          <option value="">Todos os status</option>
          {statusOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          className="select w-full sm:w-auto"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          aria-label="Filtrar por prioridade"
        >
          <option value="">Todas as prioridades</option>
          <option value="CRITICA">Crítica</option>
          <option value="ALTA">Alta</option>
          <option value="NORMAL">Normal</option>
          <option value="BAIXA">Baixa</option>
        </select>

        <div className="segmented ml-0 sm:ml-auto" role="group" aria-label="Formato de exibição">
          <button
            type="button"
            className={`segmented-item ${display === "board" ? "segmented-item-active" : ""}`}
            onClick={() => setDisplay("board")}
            aria-pressed={display === "board"}
          >
            <IconBoard className="h-4 w-4" />
            Quadro
          </button>
          <button
            type="button"
            className={`segmented-item ${display === "list" ? "segmented-item-active" : ""}`}
            onClick={() => setDisplay("list")}
            aria-pressed={display === "list"}
          >
            <IconList className="h-4 w-4" />
            Lista
          </button>
        </div>

        <PdfPrintButton
          filename={reportFilename}
          disabled={tickets.length === 0}
        />
      </div>

      <div className="no-print">
        {display === "board" ? (
          <TicketsBoard
            tickets={tickets}
            statuses={statuses}
            emptyLabel={loading ? "Carregando..." : emptyColumnLabel}
          />
        ) : (
          <TicketsTable tickets={tickets} loading={loading} emptyMessage={emptyMessage} />
        )}
      </div>

      <div className="print-only hidden pdf-report">
        <h1>{reportTitle}</h1>
        <p>Gerado em {new Date().toLocaleString("pt-BR")}</p>
        <p>Total de registros incluídos: {tickets.length}</p>
        {status || priority || search ? (
          <p>
            Filtros: {status ? `status ${STATUS_LABELS[status as TicketStatus] ?? status}; ` : ""}
            {priority ? `prioridade ${PRIORITY_LABELS[priority as keyof typeof PRIORITY_LABELS] ?? priority}; ` : ""}
            {search ? `busca “${search}”` : ""}
          </p>
        ) : null}

        {tickets.map((ticket) => (
          <article key={ticket.id} className="pdf-ticket">
            <h2>{ticket.protocol} · {ticket.title}</h2>
            <div className="pdf-ticket-grid">
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">ID do chamado</span>{ticket.id}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Status</span>{STATUS_LABELS[ticket.status]}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Prioridade</span>{PRIORITY_LABELS[ticket.priority]}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Solicitante</span>{ticket.requester_name}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Contato</span>{ticket.requester_contact ?? "—"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">ID do solicitante</span>{ticket.requester_id ?? "—"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Setor</span>{ticket.department_name || "—"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Sede</span>{ticket.branch ?? "—"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Categoria</span>{ticket.categories?.name ?? "—"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Subcategoria</span>{ticket.subcategories?.name ?? "—"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Técnico</span>{ticket.assigned_technician?.full_name ?? "—"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">ID do técnico</span>{ticket.assigned_to ?? "—"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Equipe</span>{ticket.team_id ?? "—"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Patrimônio</span>{ticket.asset_tag ?? "—"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Origem</span>{ticket.source}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">SLA violado</span>{ticket.sla_breached ? "Sim" : "Não"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Criado em</span>{new Date(ticket.created_at).toLocaleString("pt-BR")}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Atualizado em</span>{new Date(ticket.updated_at).toLocaleString("pt-BR")}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Resolvido em</span>{ticket.resolved_at ? new Date(ticket.resolved_at).toLocaleString("pt-BR") : "—"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Fechado em</span>{ticket.closed_at ? new Date(ticket.closed_at).toLocaleString("pt-BR") : "—"}</div>
              <div className="pdf-ticket-field"><span className="pdf-ticket-label">Criado por</span>{ticket.created_by ?? "—"}</div>
            </div>
            <div className="pdf-ticket-description">
              <span className="pdf-ticket-label">Descrição</span>
              {ticket.description || "—"}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
