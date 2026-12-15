"use client";

import { useEffect, useState } from "react";
import { PRIORITY_LABELS, type SlaPolicy } from "@/types/domain";

export default function SlaPage() {
  const [policies, setPolicies] = useState<SlaPolicy[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/sla");
    const data = await res.json();
    setPolicies(data.policies ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function save(policy: SlaPolicy) {
    setBusy(policy.priority);
    await fetch("/api/sla", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(policy),
    });
    setBusy(null);
    load();
  }

  return (
    <div className="max-w-2xl">
      <h1 className="mb-2 font-display text-2xl text-ink">Política de SLA</h1>
      <p className="mb-6 text-sm text-low">
        Tempos em minutos, contados em horário comercial (08h–18h, dias úteis), exceto para
        prioridade Crítica, que conta 24/7.
      </p>

      <div className="space-y-3">
        {policies.map((p) => (
          <div key={p.id} className="card flex min-w-0 flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4">
            <span className="w-full font-medium text-ink sm:w-24">{PRIORITY_LABELS[p.priority]}</span>
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-low sm:flex-row sm:items-center sm:gap-2">
              Resposta (min)
              <input
                type="number"
                className="input"
                value={p.response_minutes}
                onChange={(e) =>
                  setPolicies((prev) =>
                    prev.map((x) => (x.id === p.id ? { ...x, response_minutes: Number(e.target.value) } : x))
                  )
                }
              />
            </label>
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-low sm:flex-row sm:items-center sm:gap-2">
              Solução (min)
              <input
                type="number"
                className="input"
                value={p.resolution_minutes}
                onChange={(e) =>
                  setPolicies((prev) =>
                    prev.map((x) => (x.id === p.id ? { ...x, resolution_minutes: Number(e.target.value) } : x))
                  )
                }
              />
            </label>
            <button className="btn-secondary w-full sm:w-auto" disabled={busy === p.priority} onClick={() => save(p)}>
              Salvar
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
