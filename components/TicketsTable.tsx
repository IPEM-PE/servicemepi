"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { StatusBadge, PriorityBadge } from "@/components/Badges";
import { getPollIntervalMs } from "@/lib/pollInterval";
import { STATUS_LABELS, type Ticket, type TicketStatus } from "@/types/domain";

type TicketRow = Ticket & {
  categories: { name: string } | null;
  departments: { name: string } | null;
  assigned_technician: { full_name: string } | null;
};

interface StatusOption {
  value: TicketStatus;
  label: string;
}

export function TicketsTable({
  view,
  statusOptions,
  emptyMessage,
}: {
  view: "pending" | "done";
  statusOptions: StatusOption[];
  emptyMessage: string;
}) {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [search, setSearch] = useState("");

  // guarda os filtros atuais para o polling em background usar sem precisar
  // recriar o agendamento a cada tecla digitada na busca.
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

  // Recarrega ao mudar filtro (com indicador de carregamento), inclusive ao
  // trocar de aba (Pendentes/Encerrados), já que `view` muda.
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, priority, load]);

  // Atualiza sozinho em segundo plano — a cada 8s dentro do expediente
  // (seg-sex, 07:30–14:30) e a cada 1h fora dele — só enquanto a aba está
  // visível, pra não gastar requisições à toa.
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

  function exportCsv() {
    const headers = [
      "Protocolo",
      "Título",
      "Solicitante",
      "Setor",
      "Categoria",
      "Atendente",
      "Prioridade",
      "Status",
      "Criado em",
    ];
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = tickets.map((t) =>
      [
        t.protocol,
        t.title,
        t.requester_name,
        t.departments?.name ?? "",
        t.categories?.name ?? "",
        t.assigned_technician?.full_name ?? "",
        t.priority,
        STATUS_LABELS[t.status],
        new Date(t.created_at).toLocaleDateString("pt-BR"),
      ]
        .map((v) => escape(String(v)))
        .join(",")
    );
    const csv = "\uFEFF" + [headers.map(escape).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chamados-${view}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          className="input max-w-xs"
          placeholder="Buscar por protocolo ou título"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load()}
        />
        <select className="input max-w-[200px]" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todos ({statusOptions.length})</option>
          {statusOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <select className="input max-w-[160px]" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">Todas as prioridades</option>
          <option value="CRITICA">Crítica</option>
          <option value="ALTA">Alta</option>
          <option value="NORMAL">Normal</option>
          <option value="BAIXA">Baixa</option>
        </select>
        <button onClick={exportCsv} disabled={tickets.length === 0} className="btn-secondary ml-auto">
          Exportar CSV
        </button>
      </div>

      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-line bg-paper text-left text-xs uppercase text-low">
            <tr>
              <th className="px-4 py-3">Protocolo</th>
              <th className="px-4 py-3">Título</th>
              <th className="px-4 py-3">Solicitante</th>
              <th className="px-4 py-3">Setor</th>
              <th className="px-4 py-3">Categoria</th>
              <th className="px-4 py-3">Atendente</th>
              <th className="px-4 py-3">Prioridade</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Criado em</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-low">
                  Carregando...
                </td>
              </tr>
            )}
            {!loading && tickets.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-low">
                  {emptyMessage}
                </td>
              </tr>
            )}
            {tickets.map((t) => (
              <tr key={t.id} className="border-b border-line last:border-0 hover:bg-paper">
                <td className="px-4 py-3">
                  <Link href={`/tickets/${t.id}`} className="font-mono text-accent">
                    {t.protocol}
                  </Link>
                </td>
                <td className="px-4 py-3">{t.title}</td>
                <td className="px-4 py-3 text-low">{t.requester_name}</td>
                <td className="px-4 py-3 text-low">{t.departments?.name ?? "-"}</td>
                <td className="px-4 py-3 text-low">{t.categories?.name ?? "-"}</td>
                <td className="px-4 py-3 text-low">
                  {t.assigned_technician?.full_name ?? <span className="text-line">Não atribuído</span>}
                </td>
                <td className="px-4 py-3">
                  <PriorityBadge priority={t.priority} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={t.status} />
                </td>
                <td className="px-4 py-3 text-low">
                  {new Date(t.created_at).toLocaleDateString("pt-BR")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
