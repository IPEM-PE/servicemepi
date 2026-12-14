"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PublicLogo } from "@/components/PublicLogo";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });

      if (signInError) {
        const isCredentialError = signInError.status === 400 || signInError.status === 401;
        setError(
          isCredentialError
            ? "E-mail ou senha incorretos. Confira os dados e tente novamente."
            : "Não foi possível conectar ao sistema. Verifique sua conexão e tente novamente."
        );
        return;
      }

      setSuccess("Login confirmado. Redirecionando para o painel…");
      window.setTimeout(() => {
        router.replace("/dashboard");
        router.refresh();
      }, 700);
    } catch {
      setError("Não foi possível conectar ao sistema. Verifique sua conexão e tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen min-h-[100svh] items-center justify-center bg-paper px-4 py-8 sm:px-6">
      <div className="w-full max-w-sm">
        <header className="mb-6 text-center sm:mb-8">
          <PublicLogo />
          <p className="font-display text-2xl font-semibold tracking-tight text-ink">Service MEPI</p>
          <p className="mt-1 text-sm text-low">Service Desk interno de TI</p>
        </header>

        <form
          onSubmit={handleSubmit}
          aria-labelledby="login-heading"
          className="card space-y-5 !p-4 sm:!p-6"
        >
          <div>
            <h1 id="login-heading" className="text-lg font-semibold text-ink">
              Entrar na sua conta
            </h1>
            <p className="mt-1 text-sm text-muted">Informe seu e-mail institucional e sua senha.</p>
          </div>

          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-ink">
              E-mail institucional
            </label>
            <input
              id="login-email"
              type="email"
              required
              className="input"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
                setSuccess(null);
              }}
              placeholder="voce@orgao.gov.br"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "login-error" : undefined}
            />
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <label htmlFor="login-password" className="block text-sm font-medium text-ink">
                Senha
              </label>
              <Link href="/forgot-password" className="text-xs text-accent underline underline-offset-2">
                Esqueci minha senha
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              className="input"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(null);
                setSuccess(null);
              }}
              autoComplete="current-password"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "login-error" : undefined}
            />
          </div>

          {error ? (
            <div
              id="login-error"
              role="alert"
              aria-live="assertive"
              className="rounded-sm border border-critical/20 bg-criticalSoft p-3 text-sm leading-5 text-critical"
            >
              {error}
            </div>
          ) : null}

          {success ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-sm border border-success/20 bg-successSoft p-3 text-sm leading-5 text-success"
            >
              {success}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading || Boolean(success)}
            className="btn-primary min-h-11 w-full whitespace-normal text-center leading-5"
          >
            {loading ? "Verificando acesso…" : success ? "Acesso confirmado" : "Entrar"}
          </button>

          <p className="text-center text-xs leading-5 text-low">
            Não há cadastro público. Peça ao administrador para criar sua conta.
          </p>
        </form>
      </div>
    </main>
  );
}
