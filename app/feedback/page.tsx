"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PublicLogo } from "@/components/PublicLogo";

type Easy = "facil" | "mais_ou_menos" | "dificil";
type Resolved = "sim" | "nao" | "em_parte";

function ChoiceButton<T extends string>({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-md border px-4 py-3 text-left text-base ${
        selected
          ? "border-accent bg-accent/10 font-semibold text-ink"
          : "border-line bg-white text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function FeedbackForm() {
  const searchParams = useSearchParams();
  const pinFromUrl = searchParams.get("pin") ?? "";

  const [pin, setPin] = useState(pinFromUrl.replace(/\D/g, "").slice(0, 4));
  const [easy, setEasy] = useState<Easy | null>(null);
  const [resolved, setResolved] = useState<Resolved | null>(null);
  const [why, setWhy] = useState("");
  const [extra, setExtra] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const whyLabel = useMemo(() => {
    if (resolved === "sim") return "Conte por que o atendimento ajudou";
    if (resolved === "nao") return "Conte por que não ajudou";
    if (resolved === "em_parte") return "Conte o que ajudou e o que ainda faltou";
    return "Conte por que ajudou ou por que não ajudou";
  }, [resolved]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!easy || !resolved) {
      setError("Escolha uma opção nas duas primeiras perguntas.");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await fetch("/api/public/tickets/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pin,
        easy_to_use: easy,
        problem_resolved: resolved,
        why_text: why,
        extra_text: extra,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Não foi possível enviar.");
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-10">
        <div className="card w-full max-w-md text-center">
          <h1 className="font-display text-2xl tracking-tight text-ink">Obrigado pela sua opinião</h1>
          <p className="mt-3 text-sm text-low">
            Sua resposta ajuda a deixar o Service MEPI mais fácil para todo mundo.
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
      <div className="mx-auto max-w-md">
        <div className="mb-6 text-center">
          <PublicLogo />
          <h1 className="font-display text-2xl tracking-tight text-ink">Como foi usar o sistema?</h1>
          <p className="mt-2 text-sm text-low">
            São poucas perguntas. Aperte a opção que mais combina com você.
          </p>
        </div>

        <p className="mb-4 rounded-md border border-brand-200 bg-brand-50 px-4 py-3 text-sm leading-5 text-brand-900">
          Avaliações de chamados do setor Jurídico serão identificadas para a equipe. As demais serão
          exibidas sem seu nome nem a identificação do chamado. Evite incluir dados pessoais nos comentários.
        </p>

        <form onSubmit={handleSubmit} className="card space-y-6">
          {!pinFromUrl && (
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">
                Código de acesso (4 dígitos)
              </label>
              <input
                className="input font-mono text-lg"
                required
                maxLength={4}
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              />
            </div>
          )}

          <fieldset className="space-y-2">
            <legend className="mb-1 text-base font-semibold text-ink">
              1. O sistema foi fácil de entender?
            </legend>
            <ChoiceButton selected={easy === "facil"} onClick={() => setEasy("facil")}>
              Sim, foi fácil
            </ChoiceButton>
            <ChoiceButton selected={easy === "mais_ou_menos"} onClick={() => setEasy("mais_ou_menos")}>
              Mais ou menos
            </ChoiceButton>
            <ChoiceButton selected={easy === "dificil"} onClick={() => setEasy("dificil")}>
              Não, foi difícil
            </ChoiceButton>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="mb-1 text-base font-semibold text-ink">
              2. O seu problema foi resolvido?
            </legend>
            <ChoiceButton selected={resolved === "sim"} onClick={() => setResolved("sim")}>
              Sim, foi resolvido
            </ChoiceButton>
            <ChoiceButton selected={resolved === "em_parte"} onClick={() => setResolved("em_parte")}>
              Em parte
            </ChoiceButton>
            <ChoiceButton selected={resolved === "nao"} onClick={() => setResolved("nao")}>
              Não foi resolvido
            </ChoiceButton>
          </fieldset>

          <div>
            <label className="mb-1 block text-base font-semibold text-ink">3. {whyLabel}</label>
            <textarea
              className="input text-base"
              rows={4}
              maxLength={2000}
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder="Pode escrever com as suas palavras"
            />
          </div>

          <div>
            <label className="mb-1 block text-base font-semibold text-ink">
              4. Quer sugerir alguma melhoria no Service MEPI?
            </label>
            <textarea
              className="input text-base"
              rows={3}
              maxLength={2000}
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              placeholder="Opcional — o que deixaria o sistema mais fácil?"
            />
          </div>

          {error && <p className="text-sm text-critical">{error}</p>}

          <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base font-semibold">
            {loading ? "Enviando..." : "Enviar avaliação"}
          </button>

          <Link href="/solicitar" className="btn-secondary block w-full text-center">
            Abrir novo chamado
          </Link>
        </form>
      </div>
    </div>
  );
}

export default function FeedbackPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-low">Carregando...</p>}>
      <FeedbackForm />
    </Suspense>
  );
}
