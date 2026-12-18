"use client";

import { useCallback, useEffect, useState } from "react";

const SYSTEMS = ["SGI", "SoGo/Expresso PE", "Internet do IPEM", "SEI"];
type Notices = { unavailable_systems: string[]; other_notices: string; updated_at?: string };

export default function ServiceNoticesPage() {
  const [notices, setNotices] = useState<Notices>({ unavailable_systems: [], other_notices: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/service-notices", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setNotices({ unavailable_systems: data.unavailable_systems ?? [], other_notices: data.other_notices ?? "" });
    } catch {
      setFeedback("Não foi possível carregar os avisos salvos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(), 30_000);
    return () => window.clearInterval(interval);
  }, [load]);

  function toggleSystem(system: string) {
    setNotices((current) => ({
      ...current,
      unavailable_systems: current.unavailable_systems.includes(system)
        ? current.unavailable_systems.filter((item) => item !== system)
        : [...current.unavailable_systems, system],
    }));
  }

  async function save() {
    setSaving(true);
    setFeedback("");
    try {
      const response = await fetch("/api/service-notices", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(notices),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setNotices({ unavailable_systems: data.unavailable_systems ?? [], other_notices: data.other_notices ?? "" });
      setFeedback("Avisos publicados na página de solicitação.");
    } catch {
      setFeedback("Não foi possível salvar. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  async function clearNotices() {
    setSaving(true);
    setFeedback("");
    try {
      const response = await fetch("/api/service-notices", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unavailable_systems: [], other_notices: "" }),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setNotices({ unavailable_systems: data.unavailable_systems ?? [], other_notices: data.other_notices ?? "" });
      setFeedback("Todos os avisos foram removidos de /solicitar.");
    } catch {
      setFeedback("Não foi possível remover os avisos. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <h1 className="mb-2 font-display text-2xl text-ink">Avisos de serviços</h1>
      <p className="mb-6 text-sm text-low">Publique indisponibilidades e orientações que serão exibidas com destaque em /solicitar.</p>

      {!loading && <section aria-live="polite" aria-labelledby="publication-status-title" className={`mb-5 rounded-lg border-2 p-4 sm:p-5 ${notices.unavailable_systems.length || notices.other_notices.trim() ? "border-amber-500 bg-amber-50 text-amber-950" : "border-emerald-600 bg-emerald-50 text-emerald-950"}`}>
        <h2 id="publication-status-title" className="text-lg font-bold sm:text-xl">
          {notices.unavailable_systems.length || notices.other_notices.trim() ? "Há avisos publicados em /solicitar" : "Nenhum aviso ativo em /solicitar"}
        </h2>
        {notices.unavailable_systems.length || notices.other_notices.trim() ? <div className="mt-2 space-y-1 text-base">
          {notices.unavailable_systems.length > 0 && <p><span className="font-semibold">Serviços fora do ar:</span> {notices.unavailable_systems.join(", ")}</p>}
          {notices.other_notices.trim() && <p className="whitespace-pre-wrap"><span className="font-semibold">Outros avisos:</span> {notices.other_notices}</p>}
          <p className="pt-1 text-sm">Esses avisos são sincronizados automaticamente a cada 30 segundos.</p>
        </div> : <p className="mt-1 text-base">A página /solicitar não está exibindo nenhum aviso de serviço no momento.</p>}
      </section>}

      {loading ? <div className="card text-sm text-low">Carregando avisos…</div> : <div className="card space-y-6">
        <fieldset>
          <legend className="text-base font-semibold text-ink">Sistemas fora do ar</legend>
          <p className="mb-3 mt-1 text-sm text-low">Marque os serviços que estão indisponíveis. Desmarque quando voltarem.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {SYSTEMS.map((system) => <label key={system} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-line px-4 py-3 text-base font-medium text-ink">
              <input type="checkbox" className="h-5 w-5 accent-red-700" checked={notices.unavailable_systems.includes(system)} onChange={() => toggleSystem(system)} />
              {system}
            </label>)}
          </div>
        </fieldset>

        <div>
          <label htmlFor="other-notices" className="mb-1 block text-base font-semibold text-ink">Outros sistemas e avisos</label>
          <p className="mb-2 text-sm text-low">Escreva livremente sobre qualquer outro sistema, serviço ou orientação aos usuários.</p>
          <textarea id="other-notices" className="input min-h-36 text-base" maxLength={3000} rows={6} value={notices.other_notices} onChange={(event) => setNotices((current) => ({ ...current, other_notices: event.target.value }))} placeholder="Ex.: Sistema de protocolo instável. A equipe já está verificando; tente novamente mais tarde." />
          <p className="mt-1 text-right text-xs text-low">{notices.other_notices.length}/3000</p>
        </div>

        {feedback && <p role="status" className="text-sm font-semibold text-ink">{feedback}</p>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={save} disabled={saving} className="btn-primary min-h-12 w-full sm:w-auto">
            {saving ? "Salvando…" : "Salvar e publicar avisos"}
          </button>
          <button type="button" onClick={clearNotices} disabled={saving} className="min-h-12 w-full rounded-md border-2 border-red-700 px-4 py-2 text-base font-semibold text-red-800 transition-colors hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
            {saving ? "Aguarde…" : "Remover avisos de /solicitar"}
          </button>
        </div>
      </div>}
    </div>
  );
}
