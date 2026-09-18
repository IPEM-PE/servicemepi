"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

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
  tickets: { protocol: string; title: string; requester_name: string } | null;
}

export default function AvaliacoesPage() {
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/feedbacks")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Erro");
        setRows(d.feedbacks ?? []);
      })
      .catch(() => setError("Não foi possível carregar as avaliações."));
  }, []);

  return (
    <div className="max-w-4xl">
      <h1 className="mb-1 font-display text-2xl text-ink">Avaliações</h1>
      <p className="mb-6 text-sm text-low">
        Opiniões dos solicitantes depois que o chamado é finalizado.
      </p>

      {error && <p className="text-sm text-critical">{error}</p>}

      <div className="space-y-4">
        {rows.length === 0 && !error && <p className="text-sm text-low">Nenhuma avaliação ainda.</p>}
        {rows.map((f) => (
          <div key={f.id} className="card space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-mono text-sm text-ink">{f.tickets?.protocol ?? "-"}</p>
              <p className="text-xs text-low">{new Date(f.created_at).toLocaleString("pt-BR")}</p>
            </div>
            <p className="text-sm font-medium text-ink">{f.tickets?.title}</p>
            <p className="text-xs text-low">Solicitante: {f.tickets?.requester_name ?? "-"}</p>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="badge bg-paper text-ink">{EASY_LABEL[f.easy_to_use] ?? f.easy_to_use}</span>
              <span className="badge bg-paper text-ink">
                {RESOLVED_LABEL[f.problem_resolved] ?? f.problem_resolved}
              </span>
            </div>
            {f.why_text && (
              <p className="whitespace-pre-wrap text-sm text-ink">
                <span className="font-medium">Por quê: </span>
                {f.why_text}
              </p>
            )}
            {f.extra_text && (
              <p className="whitespace-pre-wrap text-sm text-ink">
                <span className="font-medium">Sugestão: </span>
                {f.extra_text}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
