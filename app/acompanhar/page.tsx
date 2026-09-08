"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { StatusJourney } from "@/components/StatusJourney";
import { PRIORITY_LABELS, type TicketPriority, type TicketStatus } from "@/types/domain";

interface TicketSummary {
  protocol: string;
  title: string;
  status: TicketStatus;
  priority: TicketPriority;
  created_at: string;
  category: string | null;
  subcategory: string | null;
  department: string | null;
}

interface Comment {
  body: string;
  created_at: string;
  author_name: string;
  author_type: "staff" | "requester";
}

const POLL_MS = 15000;
const LAST_TICKET_STORAGE_KEY = "service-mepi:last-ticket";

interface LastTicketSession {
  protocol: string;
  pin: string;
  attachmentWarning?: string | null;
}

export default function AcompanharPage() {
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<TicketSummary | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentBody, setCommentBody] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

  const lastQueryRef = useRef<{ pin: string } | null>(null);

  const lookup = useCallback(async (opts: { silent?: boolean } = {}) => {
    const query = lastQueryRef.current;
    if (!query) return;

    if (!opts.silent) setLoading(true);
    const res = await fetch("/api/public/tickets/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(query),
    });
    const data = await res.json();

    if (!res.ok) {
      if (!opts.silent) {
        setError(typeof data.error === "string" ? data.error : "Não foi possível consultar o chamado.");
        setTicket(null);
      }
    } else {
      setError(null);
      setTicket(data.ticket);
      setComments(data.comments ?? []);
    }
    if (!opts.silent) setLoading(false);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    lastQueryRef.current = { pin: pin.trim() };
    await lookup();
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    const query = lastQueryRef.current;
    if (!query || !commentBody.trim()) return;

    setSendingComment(true);
    setError(null);
    const res = await fetch("/api/public/tickets/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...query, body: commentBody }),
    });
    setSendingComment(false);

    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Não foi possível enviar a mensagem.");
      return;
    }

    setCommentBody("");
    await lookup();
  }

  useEffect(() => {
    const savedTicket = sessionStorage.getItem(LAST_TICKET_STORAGE_KEY);
    if (!savedTicket) return;

    try {
      const session = JSON.parse(savedTicket) as LastTicketSession;
      if (!session.protocol || !session.pin) return;

      setIsRecentTicket(true);
      setAttachmentWarning(session.attachmentWarning ?? null);
      lastQueryRef.current = { protocol: session.protocol, pin: session.pin };
      void lookup();
    } catch {
      sessionStorage.removeItem(LAST_TICKET_STORAGE_KEY);
    }
  }, [lookup]);

  function consultAnotherTicket() {
    sessionStorage.removeItem(LAST_TICKET_STORAGE_KEY);
    lastQueryRef.current = null;
    setIsRecentTicket(false);
    setAttachmentWarning(null);
    setTicket(null);
    setComments([]);
    setError(null);
    setProtocol("");
    setPin("");
    setCommentBody("");
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    const query = lastQueryRef.current;
    if (!query || !commentBody.trim()) return;

    setSendingComment(true);
    setError(null);
    const res = await fetch("/api/public/tickets/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...query, body: commentBody }),
    });
    setSendingComment(false);

    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Não foi possível enviar a mensagem.");
      return;
    }

    setCommentBody("");
    await lookup();
  }

  // Enquanto o resultado está na tela, atualiza sozinho de tempos em tempos
  // — assim a pessoa vê o status mudar sem precisar consultar de novo.
  useEffect(() => {
    if (!ticket || ticket.status === "FECHADO") return;
    const interval = setInterval(() => lookup({ silent: true }), POLL_MS);
    return () => clearInterval(interval);
  }, [ticket, lookup]);

  if (ticket?.status === "FECHADO") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-10">
        <div className="card w-full max-w-md text-center">
          <p className="text-4xl" aria-hidden="true">🎉</p>
          <h1 className="mt-3 font-display text-2xl tracking-tight text-ink">Chamado finalizado</h1>
          <p className="mt-3 text-sm text-low">
            Obrigado por utilizar o suporte de TI. Se precisar de outra ajuda, você pode abrir um
            novo chamado.
          </p>
          <Link href="/solicitar" className="btn-primary mt-6 w-full">
            Abrir novo chamado
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper px-4 py-10">
      <div className="mx-auto max-w-xl">
        <div className="mb-6 text-center">
          <p className="font-display text-2xl tracking-tight text-ink">Acompanhar chamado</p>
          <p className="mt-1 text-sm text-low">
            Informe o código de acesso de 4 dígitos que você recebeu ao abrir o chamado. O
            protocolo será localizado automaticamente. {" "}
            <Link href="/solicitar" className="text-accent underline">
              Ainda não abriu um chamado?
            </Link>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card mb-6 space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">
              Código de acesso <span className="text-low">(4 dígitos)</span>
            </label>
            <input
              className="input font-mono"
              required
              maxLength={4}
              inputMode="numeric"
              placeholder="0000"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="card mb-6 space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">Protocolo</label>
              <input
                className="input font-mono"
                required
                placeholder="SD-2026-000001"
                value={protocol}
                onChange={(e) => setProtocol(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">
                Código de acesso <span className="text-low">(4 dígitos)</span>
              </label>
              <input
                className="input font-mono"
                required
                maxLength={4}
                inputMode="numeric"
                placeholder="0000"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              />
            </div>
            {error && <p className="text-sm text-critical">{error}</p>}
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? "Consultando..." : "Consultar"}
            </button>
          </form>
        )}

        {attachmentWarning && (
          <p className="mb-6 rounded-sm bg-amber-50 p-3 text-xs text-amber-800">{attachmentWarning}</p>
        )}

        {ticket && (
          <div className="card space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-low">{ticket.protocol}</p>
                <p className="font-medium text-ink">{ticket.title}</p>
              </div>
              <span className="badge shrink-0 bg-paper text-low">{PRIORITY_LABELS[ticket.priority]}</span>
            </div>

            <StatusJourney status={ticket.status} />

            <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-4 text-xs text-low">
              {ticket.category && <span>Categoria: {ticket.category}</span>}
              {ticket.subcategory && <span>Subcategoria: {ticket.subcategory}</span>}
              {ticket.department && <span>Setor: {ticket.department}</span>}
              <span>Aberto em {new Date(ticket.created_at).toLocaleDateString("pt-BR")}</span>
            </div>

            <div className="border-t border-line pt-4">
              <p className="mb-2 text-sm font-medium text-ink">Mensagens</p>
              {comments.length === 0 && <p className="mb-3 text-sm text-low">Nenhuma mensagem ainda.</p>}
              <div className="space-y-2">
                {comments.map((c, i) => (
                  <div key={i} className="rounded-sm bg-paper p-3 text-sm">
                    <div className="flex items-center justify-between gap-3 text-xs text-low">
                      <span className="font-medium text-ink">
                        {c.author_name}
                        {c.author_type === "requester" ? " (solicitante)" : " (equipe de TI)"}
                      </span>
                      <span>{new Date(c.created_at).toLocaleString("pt-BR")}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-ink">{c.body}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={submitComment} className="mt-4 space-y-2">
                <label className="block text-sm font-medium text-ink">Enviar mensagem à equipe de TI</label>
                <textarea
                  className="input"
                  rows={3}
                  maxLength={4000}
                  placeholder="Escreva sua mensagem"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                />
                {error && <p className="text-sm text-critical">{error}</p>}
                <button type="submit" disabled={sendingComment || !commentBody.trim()} className="btn-primary">
                  {sendingComment ? "Enviando..." : "Enviar mensagem"}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
