"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";

const EASY_LABEL: Record<string, string> = {
  facil: "Fácil de entender",
  mais_ou_menos: "Mais ou menos",
  dificil: "Difícil de entender",
};

const RESOLVED_LABEL: Record<string, string> = {
  sim: "Problema resolvido",
  em_parte: "Resolvido em parte",
  nao: "Não resolvido",
};

interface FeedbackRow {
  id: string;
  easy_to_use: string;
  problem_resolved: string;
  why_text: string | null;
  extra_text: string | null;
  created_at: string;
  is_anonymous: boolean;
  requester_name: string | null;
  ticket_protocol: string | null;
  ticket_title: string | null;
  ticket_department: string | null;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="card min-w-0 !p-4 sm:!p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-ink">{value}</p>
    </div>
  );
}

export default function AvaliacoesPage() {
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/feedbacks", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Erro ao carregar avaliações.");
      setRows(data.feedbacks ?? []);
    } catch {
      setError("Não foi possível carregar as avaliações. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeedback();
  }, [loadFeedback]);

  const resolvedCount = rows.filter((row) => row.problem_resolved === "sim").length;
  const easyCount = rows.filter((row) => row.easy_to_use === "facil").length;

  return (
    <div className="w-full min-w-0 space-y-5">
      <PageHeader
        title="Avaliações"
        description="Opiniões dos solicitantes sobre o atendimento e a facilidade de uso do sistema."
      />

      <div className="rounded-md border border-brand-200 bg-brand-50 px-4 py-3 text-sm leading-5 text-brand-900">
        Avaliações de chamados do setor Jurídico são identificadas e mostram o nome e o chamado. As
        demais são exibidas sem esses dados. Comentários livres podem conter informações pessoais.
      </div>

      {!loading && !error && rows.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SummaryCard label="Avaliações recebidas" value={rows.length} />
          <SummaryCard label="Fácil de entender" value={easyCount} />
          <SummaryCard label="Problema resolvido" value={resolvedCount} />
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-critical/20 bg-criticalSoft p-4 text-sm text-critical"
        >
          <p>{error}</p>
          <button type="button" className="btn-secondary" onClick={() => void loadFeedback()}>
            Tentar novamente
          </button>
        </div>
      ) : loading ? (
        <div role="status" aria-live="polite" className="card text-sm text-muted">
          Carregando avaliações…
        </div>
      ) : rows.length === 0 ? (
        <div className="empty px-4 py-10 sm:px-6">
          <p className="font-medium text-ink">Nenhuma avaliação ainda</p>
          <p className="mt-1 text-sm text-muted">As respostas recebidas aparecerão aqui.</p>
        </div>
      ) : (
        <div
          role="list"
          aria-label="Avaliações recebidas"
          className="grid min-w-0 grid-cols-1 gap-4 2xl:grid-cols-2"
        >
          {rows.map((feedback) => (
            <article
              key={feedback.id}
              role="listitem"
              className="card min-w-0 space-y-4 !p-4 sm:!p-5"
            >
              <header className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <span className={feedback.is_anonymous ? "badge badge-info" : "badge badge-warn"}>
                  {feedback.is_anonymous
                    ? "Resposta anônima"
                    : `Identificada · ${feedback.ticket_department ?? "Jurídico"}`}
                </span>
                <time className="shrink-0 text-xs text-muted" dateTime={feedback.created_at}>
                  {formatDate(feedback.created_at)}
                </time>
              </header>

              {!feedback.is_anonymous ? (
                <dl className="grid min-w-0 grid-cols-1 gap-2 rounded-sm border border-warn/20 bg-warnSoft p-3 text-sm sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted">Solicitante</dt>
                    <dd className="mt-0.5 break-words font-medium text-ink">
                      {feedback.requester_name ?? "Solicitante"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted">Chamado</dt>
                    <dd className="mt-0.5 break-words font-medium text-ink">
                      {feedback.ticket_protocol ?? "—"}
                      {feedback.ticket_title ? ` · ${feedback.ticket_title}` : ""}
                    </dd>
                  </div>
                </dl>
              ) : null}

              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="min-w-0 rounded-sm bg-paper p-3">
                  <p className="mb-2 text-xs font-medium text-muted">Facilidade de uso</p>
                  <span className="badge badge-neutral whitespace-normal">
                    {EASY_LABEL[feedback.easy_to_use] ?? feedback.easy_to_use}
                  </span>
                </div>
                <div className="min-w-0 rounded-sm bg-paper p-3">
                  <p className="mb-2 text-xs font-medium text-muted">Resolução do problema</p>
                  <span className="badge badge-neutral whitespace-normal">
                    {RESOLVED_LABEL[feedback.problem_resolved] ?? feedback.problem_resolved}
                  </span>
                </div>
              </div>

              {feedback.why_text ? (
                <div className="min-w-0 border-t border-line pt-3">
                  <h2 className="text-sm font-semibold text-ink">Comentário</h2>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-ink">
                    {feedback.why_text}
                  </p>
                </div>
              ) : null}

              {feedback.extra_text ? (
                <div className="min-w-0 border-t border-line pt-3">
                  <h2 className="text-sm font-semibold text-ink">Sugestão</h2>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-ink">
                    {feedback.extra_text}
                  </p>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}