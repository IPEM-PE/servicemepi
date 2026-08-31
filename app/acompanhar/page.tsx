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
}

const POLL_MS = 15000;

export default function AcompanharPage() {
  const [protocol, setProtocol] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<TicketSummary | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);

  const lastQueryRef = useRef<{ protocol: string; pin: string } | null>(null);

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
    lastQueryRef.current = { protocol: protocol.trim(), pin: pin.trim() };
    await lookup();
  }

  // Enquanto o resultado está na tela, atualiza sozinho de tempos em tempos
  // — assim a pessoa vê o status mudar sem precisar consultar de novo.
  useEffect(() => {
    if (!ticket) return;
    const interval = setInterval(() => lookup({ silent: true }), POLL_MS);
    return () => clearInterval(interval);
  }, [ticket, lookup]);

  return (
    <div className="min-h-screen bg-paper px-4 py-10">
      <div className="mx-auto max-w-xl">
        <div className="mb-6 text-center">
          <p className="font-display text-2xl tracking-tight text-ink">Acompanhar chamado</p>
          <p className="mt-1 text-sm text-low">
            Informe o protocolo e o código de acesso que você recebeu ao abrir o chamado.{" "}
            <Link href="/solicitar" className="text-accent underline">
              Ainda não abriu um chamado?
            </Link>
          </p>
        </div>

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

            {comments.length > 0 && (
              <div className="border-t border-line pt-4">
                <p className="mb-2 text-sm font-medium text-ink">Atualizações da equipe</p>
                <div className="space-y-2">
                  {comments.map((c, i) => (
                    <div key={i} className="rounded-sm bg-paper p-3 text-sm">
                      <p className="text-ink">{c.body}</p>
                      <p className="mt-1 text-xs text-low">
                        {new Date(c.created_at).toLocaleString("pt-BR")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
