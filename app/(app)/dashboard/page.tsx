import { createClient } from "@/lib/supabase/server";
import { STATUS_LABELS } from "@/types/domain";
import { ServiceHealthPanel } from "@/components/ServiceHealthPanel";

async function getCounts() {
  const supabase = createClient();

  const statusesOpen = ["NOVO", "EM_ATENDIMENTO", "AGUARDANDO_USUARIO"];

  const [openRes, atendimentoRes, aguardandoRes, resolvidoRes, vencidoRes, porPrioridadeRes, porCategoriaRes] =
    await Promise.all([
      createClient().from("tickets").select("id", { count: "exact", head: true }).in("status", statusesOpen),
      createClient().from("tickets").select("id", { count: "exact", head: true }).eq("status", "EM_ATENDIMENTO"),
      createClient().from("tickets").select("id", { count: "exact", head: true }).eq("status", "AGUARDANDO_USUARIO"),
      createClient().from("tickets").select("id", { count: "exact", head: true }).eq("status", "RESOLVIDO"),
      createClient().from("tickets").select("id", { count: "exact", head: true }).eq("sla_breached", true),
      createClient().from("tickets").select("priority").in("status", statusesOpen),
      createClient().from("tickets").select("categories(name)").in("status", statusesOpen),
    ]);

  const byPriority: Record<string, number> = {};
  for (const row of porPrioridadeRes.data ?? []) {
    byPriority[row.priority] = (byPriority[row.priority] ?? 0) + 1;
  }

  const byCategory: Record<string, number> = {};
  for (const row of (porCategoriaRes.data ?? []) as any[]) {
    const name = row.categories?.name ?? "Sem categoria";
    byCategory[name] = (byCategory[name] ?? 0) + 1;
  }

  return {
    open: openRes.count ?? 0,
    inProgress: atendimentoRes.count ?? 0,
    waitingUser: aguardandoRes.count ?? 0,
    resolved: resolvidoRes.count ?? 0,
    breached: vencidoRes.count ?? 0,
    byPriority,
    byCategory,
  };
}

export default async function DashboardPage() {
  const counts = await getCounts();

  const cards = [
    { label: "Chamados abertos", value: counts.open },
    { label: "Em atendimento", value: counts.inProgress },
    { label: "Aguardando usuário", value: counts.waitingUser },
    { label: "Resolvidos (não fechados)", value: counts.resolved },
    { label: "SLA vencido", value: counts.breached, danger: true },
  ];

  return (
    <div className="max-w-5xl">
      <h1 className="mb-6 font-display text-2xl text-ink">Painel</h1>

      <ServiceHealthPanel />

      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className="card min-w-0 !p-3 sm:!p-5">
            <p className={`font-display text-2xl sm:text-3xl ${c.danger && c.value > 0 ? "text-critical" : "text-ink"}`}>
              {c.value}
            </p>
            <p className="mt-1 break-words text-xs text-low sm:text-sm">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="card">
          <h2 className="mb-4 text-sm font-semibold text-ink">Chamados abertos por prioridade</h2>
          <BarList
            data={Object.entries(counts.byPriority).map(([label, value]) => ({ label, value }))}
          />
        </div>
        <div className="card">
          <h2 className="mb-4 text-sm font-semibold text-ink">Chamados abertos por categoria</h2>
          <BarList
            data={Object.entries(counts.byCategory).map(([label, value]) => ({ label, value }))}
          />
        </div>
      </div>
    </div>
  );
}

function BarList({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (data.length === 0) return <p className="text-sm text-low">Sem dados no momento.</p>;
  return (
    <div className="space-y-2">
      {data.map((d) => (
        <div key={d.label} className="flex items-center gap-3">
          <span className="w-24 shrink-0 truncate text-xs text-low sm:w-32">{d.label}</span>
          <div className="h-2 flex-1 rounded-sm bg-line">
            <div
              className="h-2 rounded-sm bg-accent"
              style={{ width: `${(d.value / max) * 100}%` }}
            />
          </div>
          <span className="w-6 text-right text-xs text-ink">{d.value}</span>
        </div>
      ))}
    </div>
  );
}
