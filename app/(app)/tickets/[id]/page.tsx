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

interface Attachment {
  id: string;
  file_name: string;
  size_bytes: number;
  mime_type: string;
  created_at: string;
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
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/tickets/${id}`);
    if (res.ok) setData(await res.json());
  }, [id]);

  const loadAttachments = useCallback(async () => {
    const res = await fetch(`/api/tickets/${id}/attachments`);
    if (res.ok) {
      const d = await res.json();
      setAttachments(d.attachments ?? []);
    }
  }, [id]);

  useEffect(() => {
    load();
    loadAttachments();
    fetch("/api/users")
      .then((r) => r.json())
      .then((d) => setStaff((d.users ?? []).filter((u: StaffUser) => u.roles.length > 0)));
  }, [load, loadAttachments]);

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

  const { ticket, comments, history, feedback } = data;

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

  async function handleAttachmentUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingFile(true);
    setError(null);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`/api/tickets/${id}/attachments`, { method: "POST", body: form });
    setUploadingFile(false);

    if (!res.ok) {
      const d = await res.json();
      setError(typeof d.error === "string" ? d.error : "Não foi possível enviar o anexo.");
      return;
    }
    loadAttachments();
    load();
  }

  async function downloadAttachment(attachmentId: string) {
    const res = await fetch(`/api/tickets/${id}/attachments/${attachmentId}/download`);
    if (!res.ok) {
      alert("Não foi possível gerar o link de download.");
      return;
    }
    const { url } = await res.json();
    window.open(url, "_blank");
  }

  function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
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
            {ticket.department_name && <span>Setor: {ticket.department_name}</span>}
            {ticket.branch && <span>Sede: {ticket.branch}</span>}
            {ticket.asset_tag && <span>Patrimônio: {ticket.asset_tag}</span>}
          </div>
          <div className="mt-2 rounded-sm bg-paper px-3 py-2 text-xs text-ink">
            Solicitante: <span className="font-medium">{ticket.requester_name}</span>
          </div>
          {feedback && (
            <div className="mt-4 rounded-sm border border-line bg-paper px-3 py-3 text-sm">
              <p className="mb-1 font-semibold text-ink">Avaliação do solicitante</p>
              <p className="text-low">
                Sistema: {feedback.easy_to_use === "facil" ? "fácil" : feedback.easy_to_use === "dificil" ? "difícil" : "mais ou menos"}
                {" · "}
                Problema: {feedback.problem_resolved === "sim" ? "resolvido" : feedback.problem_resolved === "nao" ? "não resolvido" : "em parte"}
              </p>
              {feedback.why_text && <p className="mt-2 whitespace-pre-wrap text-ink">{feedback.why_text}</p>}
              {feedback.extra_text && (
                <p className="mt-2 whitespace-pre-wrap text-ink">
                  Sugestão: {feedback.extra_text}
                </p>
              )}
            </div>
          )}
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
                  <span className="font-medium text-ink">
                    {c.author_name}
                    {c.author_type === "requester" ? " (solicitante)" : " (equipe de TI)"}
                  </span>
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
          <h2 className="mb-4 text-sm font-semibold text-ink">Anexos</h2>
          {attachments.length === 0 && <p className="mb-3 text-sm text-low">Nenhum anexo ainda.</p>}
          {attachments.length > 0 && (
            <ul className="mb-3 space-y-2">
              {attachments.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-sm bg-paper px-3 py-2 text-sm"
                >
                  <span className="truncate text-ink">{a.file_name}</span>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-xs text-low">{formatSize(a.size_bytes)}</span>
                    <button onClick={() => downloadAttachment(a.id)} className="text-xs text-accent underline">
                      Baixar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <label className="btn-secondary inline-block cursor-pointer text-xs">
            {uploadingFile ? "Enviando..." : "Adicionar anexo"}
            <input type="file" className="hidden" onChange={handleAttachmentUpload} disabled={uploadingFile} />
          </label>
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
              {nextStatuses.some((status) => status === "RESOLVIDO" || status === "FECHADO") && (
                <p className="text-xs text-low">
                  Resolvido informa que a solução foi aplicada. Finalizar encerra definitivamente o chamado.
                </p>
              )}
              {nextStatuses.map((s) => (
                <button
                  key={s}
                  onClick={() => changeStatus(s)}
                  disabled={busy}
                  className="btn-secondary w-full justify-start"
                >
                  {s === "RESOLVIDO"
                    ? "Marcar como resolvido"
                    : s === "FECHADO"
                    ? "Finalizar chamado"
                    : STATUS_LABELS[s]}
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
    status_changed: `Status alterado de ${
      h.from_value ? STATUS_LABELS[h.from_value as TicketStatus] ?? h.from_value : "-"
    } para ${h.to_value ? STATUS_LABELS[h.to_value as TicketStatus] ?? h.to_value : "-"}`,
    priority_changed: `Prioridade alterada de ${h.from_value ?? "-"} para ${h.to_value ?? "-"}`,
    assigned: "Chamado atribuído",
    comment_added: `Comentário adicionado (${h.to_value === "internal" ? "interno" : "público"})`,
    attachment_added: `Anexo adicionado: ${h.to_value ?? ""}`,
  };
  return map[h.action] ?? h.action;
}
