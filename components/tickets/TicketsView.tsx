"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getPollIntervalMs } from "@/lib/pollInterval";
import { STATUS_LABELS, type TicketStatus } from "@/types/domain";
import { IconBoard, IconDownload, IconList, IconSearch } from "@/components/icons";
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
  const [display, setDisplay] = useState<Display>(view === "pending" ? "board" : "list");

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

  function exportXlsx() {
    const headers = [
      "Protocolo",
      "Título",
      "Solicitante",
      "Setor",
      "Sede",
      "Categoria",
      "Atendente",
      "Prioridade",
      "Status",
      "Criado em",
    ];

    const escape = (value: string) => `"${String(value).replace(/"/g, '""')}"`;
    const rows = tickets.map((t) =>
      [
        t.protocol,
        t.title,
        t.requester_name,
        t.department_name,
        t.branch ?? "",
        t.categories?.name ?? "",
        t.assigned_technician?.full_name ?? "",
        t.priority,
        STATUS_LABELS[t.status],
        new Date(t.created_at).toLocaleDateString("pt-BR"),
      ].map(escape).join(";")
    );

    const csv = "\uFEFF" + [headers.map(escape).join(";"), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chamados-${view}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="toolbar-sticky mb-4">
        <div className="relative min-w-[220px] flex-1">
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
          className="select w-auto"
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
          className="select w-auto"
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

        <div className="segmented ml-auto" role="group" aria-label="Formato de exibição">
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

        <button
          onClick={exportXlsx}
          disabled={tickets.length === 0}
          className="btn-secondary"
        >
          <IconDownload className="h-4 w-4" />
          Exportar Excel
        </button>
      </div>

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
  );
}