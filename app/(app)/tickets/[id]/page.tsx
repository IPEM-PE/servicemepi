"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { StatusBadge, PriorityBadge } from "@/components/Badges";
import { ALLOWED_TRANSITIONS } from "@/services/ticket/stateMachine";
import { getPollIntervalMs } from "@/lib/pollInterval";
import { STATUS_LABELS, type TicketStatus } from "@/types/domain";

interface StaffUser {
  id: string;
  full_name: string;
  roles: string[];
}

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [selectedTechnician, setSelectedTechnician] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/tickets/${id}`);
    if (res.ok) setData(await res.json());
  }, [id]);

  useEffect(() => {
    load();
    fetch("/api/users")
      .then((r) => r.json())
      .then((d) => setStaff((d.users ?? []).filter((u: StaffUser) => u.roles.length > 0)));
  }, [load]);

  // Atualiza sozinho (comentários/status de outro técnico, por exemplo) —
  // a cada 8s dentro do expediente (seg-sex, 07:30–14:30) e a cada 1h fora
  // dele — só enquanto a aba está visível.
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    function scheduleNext() {
      if (stopped) return;
      timeoutId = setTimeout(async () => {
        await load();
        scheduleNext();
      }, getPollIntervalMs());
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        stopped = false;
        load();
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

  if (!data) return <p className="text-sm text-low">Carregando...</p>;

  const { ticket, comments, history } = data;

  async function changeStatus(status: TicketStatus) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/tickets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setBusy(false);
    if (!res.ok) {
      const d = await res.json();
      setError(typeof d.error === "string" ? d.error : "Não foi possível alterar o status.");
      return;
    }
    load();
  }

  async function assignTo(technicianId?: string) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/tickets/${id}/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(technicianId ? { technician_id: technicianId } : {}),
    });
    setBusy(false);
    if (!res.ok) {
      const d = await res.json();
      setError(typeof d.error === "string" ? d.error : "Não foi possível atribuir o chamado.");
      return;
    }
    setSelectedTechnician("");
    load();
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/tickets/${id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: commentBody, is_internal: isInternal }),
    });
    setBusy(false);
    if (!res.ok) {
      const d = await res.json();
      setError(typeof d.error === "string" ? d.error : "Não foi possível comentar.");
      return;
    }
    setCommentBody("");
    load();
  }

  // "Em atendimento" só entra na lista de botões de status quando já tem
  // alguém atribuído — do contrário, force o uso do fluxo de atribuição
  // (assim nunca fica um chamado "em atendimento" sem ninguém cuidando dele).
  const nextStatuses: TicketStatus[] = (ALLOWED_TRANSITIONS[ticket.status as TicketStatus] ?? []).filter(
    (s) => !(s === "EM_ATENDIMENTO" && !ticket.assigned_to)
  );

  return (
    <div className="grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <div className="card">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-sm text-low">{ticket.protocol}</span>
            <div className="flex gap-2">
              <PriorityBadge priority={ticket.priority} />
              <StatusBadge status={ticket.status} />
            </div>
          </div>
          <h1 className="mb-2 font-display text-xl text-ink">{ticket.title}</h1>
          <p className="whitespace-pre-wrap text-sm text-ink">{ticket.description}</p>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-low">
            <span>Categoria: {ticket.categories?.name ?? "-"}</span>
            {ticket.subcategories?.name && <span>Subcategoria: {ticket.subcategories.name}</span>}
            {ticket.departments?.name && <span>Setor: {ticket.departments.name}</span>}
            {ticket.asset_tag && <span>Patrimônio: {ticket.asset_tag}</span>}
          </div>
          <div className="mt-2 rounded-sm bg-paper px-3 py-2 text-xs text-ink">
            Solicitante: <span className="font-medium">{ticket.requester_name}</span>
            {ticket.requester_contact ? ` · ${ticket.requester_contact}` : " · sem contato informado"}
          </div>
        </div>

        <div className="card">
          <h2 className="mb-4 text-sm font-semibold text-ink">Comentários</h2>
          <div className="mb-4 space-y-3">
            {comments?.length === 0 && <p className="text-sm text-low">Sem comentários ainda.</p>}
            {comments?.map((c: any) => (
              <div
                key={c.id}
                className={`rounded-sm border p-3 text-sm ${
                  c.is_internal ? "border-amber-200 bg-amber-50" : "border-line bg-paper"
                }`}
              >
                <div className="mb-1 flex items-center justify-between text-xs text-low">
                  <span className="font-medium text-ink">{c.profiles?.full_name ?? "Usuário"}</span>
                  <span>
                    {c.is_internal ? "Nota interna · " : ""}
                    {new Date(c.created_at).toLocaleString("pt-BR")}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-ink">{c.body}</p>
              </div>
            ))}
          </div>

          <form onSubmit={submitComment} className="space-y-2">
            <textarea
              className="input"
              rows={3}
              placeholder="Escreva um comentário"
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
            />
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs text-low">
                <input
                  type="checkbox"
                  checked={isInternal}
                  onChange={(e) => setIsInternal(e.target.checked)}
                />
                Nota interna (não visível ao solicitante)
              </label>
              <button type="submit" disabled={busy} className="btn-secondary">
                Comentar
              </button>
            </div>
          </form>
        </div>

        <div className="card">
          <h2 className="mb-4 text-sm font-semibold text-ink">Histórico</h2>
          <ul className="space-y-2 text-sm">
            {history?.map((h: any) => (
              <li key={h.id} className="flex justify-between border-b border-line pb-2 last:border-0">
                <span className="text-ink">
                  {describeHistory(h)} — <span className="text-low">{h.profiles?.full_name ?? "Sistema"}</span>
                </span>
                <span className="text-low">{new Date(h.created_at).toLocaleString("pt-BR")}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="space-y-4">
        <div className="card">
          <h2 className="mb-3 text-sm font-semibold text-ink">Atendente</h2>

          {error && <p className="mb-3 text-sm text-critical">{error}</p>}

          <p className="mb-3 text-sm text-ink">
            {ticket.assigned_technician?.full_name ? (
              <>
                Atribuído a <span className="font-medium">{ticket.assigned_technician.full_name}</span>
              </>
            ) : (
              <span className="text-low">Ainda não atribuído a ninguém.</span>
            )}
          </p>

          <button onClick={() => assignTo()} disabled={busy} className="btn-primary mb-3 w-full">
            Assumir para mim
          </button>

          <div className="flex gap-2">
            <select
              className="input"
              value={selectedTechnician}
              onChange={(e) => setSelectedTechnician(e.target.value)}
            >
              <option value="">Atribuir a outro técnico...</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                </option>
              ))}
            </select>
            <button
              onClick={() => selectedTechnician && assignTo(selectedTechnician)}
              disabled={busy || !selectedTechnician}
              className="btn-secondary shrink-0"
            >
              Atribuir
            </button>
          </div>

          {nextStatuses.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-line pt-4">
              <p className="text-xs font-medium uppercase text-low">Mudar status</p>
              {nextStatuses.map((s) => (
                <button
                  key={s}
                  onClick={() => changeStatus(s)}
                  disabled={busy}
                  className="btn-secondary w-full justify-start"
                >
                  {STATUS_LABELS[s]}
                </button>
              ))}
            </div>
          )}
        </div>

        {ticket.ticket_sla?.[0] && (
          <div className="card">
            <h2 className="mb-3 text-sm font-semibold text-ink">SLA</h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-low">Resposta até</dt>
                <dd className="text-ink">
                  {ticket.ticket_sla[0].response_due_at
                    ? new Date(ticket.ticket_sla[0].response_due_at).toLocaleString("pt-BR")
                    : "-"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-low">Solução até</dt>
                <dd className="text-ink">
                  {ticket.ticket_sla[0].resolution_due_at
                    ? new Date(ticket.ticket_sla[0].resolution_due_at).toLocaleString("pt-BR")
                    : "-"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-low">Vencido</dt>
                <dd className={ticket.sla_breached ? "text-critical" : "text-ink"}>
                  {ticket.sla_breached ? "Sim" : "Não"}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}

function describeHistory(h: any) {
  const map: Record<string, string> = {
    created: "Chamado criado",
    status_changed: `Status alterado de ${h.from_value ?? "-"} para ${h.to_value ?? "-"}`,
    priority_changed: `Prioridade alterada de ${h.from_value ?? "-"} para ${h.to_value ?? "-"}`,
    assigned: "Chamado atribuído",
    comment_added: `Comentário adicionado (${h.to_value === "internal" ? "interno" : "público"})`,
  };
  return map[h.action] ?? h.action;
}
