"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { PublicLogo } from "@/components/PublicLogo";

export default function ForgotPasswordPage() {
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/change-password`,
    });

    setLoading(false);
    if (error) {
      setError("Não foi possível enviar o link. Confira o e-mail e tente novamente.");
      return;
    }
    setSent(true);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <PublicLogo />
          <p className="font-display text-2xl tracking-tight text-ink">Service MEPI</p>
          <p className="mt-1 text-sm text-low">Redefinir senha</p>
        </div>

        {sent ? (
          <div className="card text-center">
            <p className="text-sm text-ink">
              Se <strong>{email}</strong> tiver uma conta, enviamos um link para redefinir a senha.
            </p>
            <p className="mt-2 text-xs text-low">
              Não recebeu? Confira a caixa de spam, ou peça ao Administrador para verificar se o
              e-mail está correto.
            </p>
            <Link href="/login" className="mt-4 inline-block text-sm text-accent underline">
              Voltar ao login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="card space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">E-mail institucional</label>
              <input
                type="email"
                required
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@orgao.gov.br"
              />
            </div>

            {error && <p className="text-sm text-critical">{error}</p>}

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? "Enviando..." : "Enviar link de redefinição"}
            </button>

            <p className="text-center text-xs text-low">
              <Link href="/login" className="text-accent underline">
                Voltar ao login
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
