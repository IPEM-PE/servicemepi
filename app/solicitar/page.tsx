"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { StatusJourney } from "@/components/StatusJourney";
import { PublicLogo } from "@/components/PublicLogo";
import { SEDE_RECIFE, TICKET_BRANCH_LABELS, TICKET_BRANCHES } from "@/types/domain";

interface Category {
  id: string;
  name: string;
  subcategories: { id: string; name: string }[];
}

export default function SolicitarPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [requesterName, setRequesterName] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [branch, setBranch] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "ALTA">("NORMAL");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ protocol: string; accessPin: string } | null>(null);
  const [pinCopied, setPinCopied] = useState(false);
  const [showCopiedNotice, setShowCopiedNotice] = useState(false);
  const [serviceNotices, setServiceNotices] = useState<{ unavailable_systems: string[]; other_notices: string }>({ unavailable_systems: [], other_notices: "" });

  const turnstileRef = useRef<HTMLDivElement>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    fetch("/api/categories?active=1")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories ?? []));
    fetch("/api/departments")
      .then((r) => r.json())
      .then((d) =>
        setDepartments(
          (d.departments ?? []).filter((x: { name: string }) => x.name !== "Não informado")
        )
      );
  }, []);

  useEffect(() => {
    let active = true;
    async function loadNotices() {
      try {
        const response = await fetch("/api/service-notices", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (active) setServiceNotices({ unavailable_systems: data.unavailable_systems ?? [], other_notices: data.other_notices ?? "" });
      } catch { /* avisos indisponíveis não devem bloquear a abertura de chamados */ }
    }
    void loadNotices();
    const interval = window.setInterval(() => void loadNotices(), 30_000);
    return () => { active = false; window.clearInterval(interval); };
  }, []);

  // Carrega o widget do Cloudflare Turnstile só se o site key estiver
  // configurado (NEXT_PUBLIC_TURNSTILE_SITE_KEY) — sem isso, o formulário
  // funciona normalmente sem captcha.
  useEffect(() => {
    if (!turnstileSiteKey) return;

    const scriptId = "turnstile-script";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
      script.async = true;
      document.body.appendChild(script);
    }

    let rendered = false;
    const interval = setInterval(() => {
      const turnstile = (window as any).turnstile;
      if (turnstile && turnstileRef.current && !rendered) {
        rendered = true;
        turnstile.render(turnstileRef.current, {
          sitekey: turnstileSiteKey,
          callback: (token: string) => setTurnstileToken(token),
        });
        clearInterval(interval);
      }
    }, 300);

    return () => clearInterval(interval);
  }, [turnstileSiteKey]);

  const selectedCategory = categories.find((c) => c.id === categoryId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/public/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requester_name: requesterName,
        department_name: departmentName,
        branch,
        title,
        description,
        category_id: categoryId,
        subcategory_id: subcategoryId || null,
        priority,
        turnstile_token: turnstileToken ?? undefined,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setLoading(false);
      setError(typeof data.error === "string" ? data.error : "Verifique os campos e tente novamente.");
      return;
    }

    const data = await res.json();
    setLoading(false);
    setResult({ protocol: data.protocol, accessPin: data.access_pin });
  }

  async function copyAccessPin(pin: string) {
    try {
      await navigator.clipboard.writeText(pin);
      setPinCopied(true);
      setShowCopiedNotice(true);
    } catch {
      setShowCopiedNotice(false);
    }
  }

  if (result) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-10">
        <div className="card w-full max-w-md text-center">
          <p className="mb-1 text-sm text-low">Chamado registrado com sucesso</p>
          <div className="mb-1 flex items-center justify-center gap-2">
            <p className="text-sm text-low">
              Código de acesso:{" "}
              <span className="font-mono text-2xl font-medium text-ink">{result.accessPin}</span>
            </p>
            <button
              type="button"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line text-ink hover:bg-paper"
              title="Copiar código de acesso"
              onClick={() => copyAccessPin(result.accessPin)}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            </button>
          </div>
          {showCopiedNotice && (
            <div
              role="status"
              className="mb-3 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm font-semibold text-green-800"
            >
              Código de 4 dígitos copiado! Agora você pode acompanhar o chamado.
            </div>
          )}
          <p className="mb-4 font-mono text-xs text-low">{result.protocol}</p>
          <p className="mb-6 text-sm text-low">
            Guarde somente o código de 4 dígitos. O protocolo será localizado automaticamente ao
            acompanhar este chamado.
          </p>

          <StatusJourney status="NOVO" />

          <div className="mt-6 rounded-lg border-2 border-accent/40 bg-accent/5 px-4 py-3 text-left">
            <p className="text-base font-semibold text-ink">Faça nesta ordem:</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-low">
              <li>
                Primeiro, copie o código de 4 dígitos (botão{" "}
                <span className="font-semibold text-ink">Copiar código</span> abaixo).
              </li>
              <li>
                Depois, clique em{" "}
                <span className="font-semibold text-ink">Acompanhar este chamado</span>.
              </li>
            </ol>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              className="btn-secondary w-full py-3 text-base font-semibold"
              onClick={() => copyAccessPin(result.accessPin)}
            >
              {pinCopied ? "Código copiado" : "1. Copiar código"}
            </button>
            {pinCopied ? (
              <Link
                href="/acompanhar"
                className="btn-primary w-full py-3 text-base font-semibold"
              >
                2. Acompanhar este chamado
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="btn-primary w-full cursor-not-allowed py-3 text-base font-semibold opacity-50"
                title="Copie o código de 4 dígitos antes de acompanhar o chamado"
              >
                2. Acompanhar este chamado
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper px-4 py-10">
      <div className="mx-auto max-w-xl">
        <div className="mb-6 text-center">
          <PublicLogo />
          <p className="font-display text-2xl tracking-tight text-ink">Suporte de TI</p>
          <p className="mt-1 text-sm text-low">
            Descreva o problema abaixo. Você não precisa de login — depois de enviar, a comunicação
            com a equipe de TI acontece por aqui.
          </p>
          <p className="mt-2 text-sm">
            <Link href="/acompanhar" className="text-accent underline">
              Já abriu um chamado? Acompanhe aqui
            </Link>
          </p>
        </div>

        {serviceNotices.unavailable_systems.length > 0 || serviceNotices.other_notices.trim() ? (
          <section role="alert" aria-labelledby="service-notices-title" className="mb-5 rounded-lg border-2 border-red-700 bg-red-50 p-5 text-red-950 shadow-card sm:p-6">
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-700 text-2xl font-bold text-white">!</span>
              <div className="min-w-0">
                <h2 id="service-notices-title" className="font-display text-xl font-bold sm:text-2xl">Aviso importante sobre os serviços</h2>
                {serviceNotices.unavailable_systems.length > 0 ? <div className="mt-3">
                  <p className="text-base font-semibold sm:text-lg">No momento, estes serviços estão fora do ar:</p>
                  <ul className="mt-1 list-disc space-y-1 pl-6 text-lg font-bold sm:text-xl">{serviceNotices.unavailable_systems.map((system) => <li key={system}>{system === "Internet do IPEM" ? "Estamos sem internet no IPEM." : system}</li>)}</ul>
                </div> : null}
                {serviceNotices.other_notices.trim() ? <div className="mt-3 border-t border-red-300 pt-3">
                  <p className="text-base font-semibold sm:text-lg">Outros avisos:</p>
                  <p className="mt-1 whitespace-pre-wrap text-base leading-relaxed sm:text-lg">{serviceNotices.other_notices}</p>
                </div> : null}
              </div>
            </div>
          </section>
        ) : null}

        <form onSubmit={handleSubmit} className="card space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Seu nome</label>
            <input
              className="input"
              required
              minLength={2}
              value={requesterName}
              onChange={(e) => setRequesterName(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Sede</label>
            <select
              className="input"
              required
              value={branch}
              onChange={(e) => {
                const next = e.target.value;
                setBranch(next);
                if (next !== SEDE_RECIFE) setDepartmentName("");
              }}
            >
              <option value="">Selecione a sede</option>
              {TICKET_BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {TICKET_BRANCH_LABELS[b]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Seu setor</label>
            <select
              className={`input ${branch !== SEDE_RECIFE ? "opacity-50 cursor-not-allowed bg-paper" : ""}`}
              required={branch === SEDE_RECIFE}
              disabled={branch !== SEDE_RECIFE}
              value={departmentName}
              onChange={(e) => setDepartmentName(e.target.value)}
            >
              <option value="">
                {branch === SEDE_RECIFE ? "Selecione o setor" : "Disponível apenas para Recife"}
              </option>
              {departments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Título</label>
            <input
              className="input"
              required
              minLength={5}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Resumo curto do problema"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">Categoria</label>
              <select
                className="input"
                required
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId("");
                }}
              >
                <option value="">Selecione</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">Subcategoria</label>
              <select
                className="input"
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                disabled={!selectedCategory?.subcategories?.length}
              >
                <option value="">
                  {selectedCategory?.subcategories?.length ? "Selecione" : "Não se aplica"}
                </option>
                {selectedCategory?.subcategories?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Isso é urgente?</label>
            <select className="input" value={priority} onChange={(e) => setPriority(e.target.value as any)}>
              <option value="NORMAL">Não — há alternativa, dá para esperar</option>
              <option value="ALTA">Sim — impede meu trabalho agora</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Descrição</label>
            <textarea
              className="input"
              required
              minLength={10}
              maxLength={2000}
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descreva o problema, quando começou e o que já foi tentado"
            />
          </div>

          {turnstileSiteKey && <div ref={turnstileRef} className="flex justify-center" />}

          {error && <p className="text-sm text-critical">{error}</p>}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Enviando..." : "Enviar chamado"}
          </button>
        </form>
      </div>
    </div>
  );
}
