"use client";

import { useServiceHealth } from "@/components/ServiceHealthMonitor";

type Tone = "healthy" | "active" | "failure";

function StateBadge({ label, tone }: { label: string; tone: Tone }) {
  const color =
    tone === "healthy"
      ? "bg-emerald-100 text-emerald-800"
      : tone === "failure"
        ? "bg-red-700 text-white"
        : "bg-blue-100 text-blue-800";

  return (
    <span className={"inline-flex min-h-7 items-center rounded-full px-3 py-1 text-xs font-semibold " + color}>
      {label}
    </span>
  );
}

export function ServiceHealthPanel() {
  const { status, healthEndpointUnavailable, checkedAt } = useServiceHealth();
  const hasChecked = checkedAt !== null;

  const supabaseState = !hasChecked
    ? { label: "Verificando…", tone: "active" as const }
    : healthEndpointUnavailable
      ? { label: "Sem verificação", tone: "active" as const }
      : status?.supabase
        ? { label: "Saudável", tone: "healthy" as const }
        : { label: "Falha / desativado", tone: "failure" as const };

  const checkedTime = checkedAt?.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <section aria-labelledby="service-health-heading" className="card mb-6 min-w-0">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="service-health-heading" className="text-base font-semibold text-ink">
            Saúde do banco de dados
          </h2>
          <p className="mt-1 text-sm text-muted">
            Verificação automática a cada 30 segundos
            {checkedTime ? " · Última consulta às " + checkedTime : ""}
          </p>
        </div>
        <StateBadge label="Monitoramento ativo" tone="active" />
      </div>

      <div className="mt-4">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-paper p-4">
          <div className="min-w-0">
            <p className="font-medium text-ink">Supabase</p>
            <p className="mt-0.5 text-xs text-muted">Conexão com o banco de dados</p>
          </div>
          <StateBadge label={supabaseState.label} tone={supabaseState.tone} />
        </div>
      </div>
    </section>
  );
}
