// Verificação de captcha para o formulário público, via Cloudflare
// Turnstile (gratuito). É opcional: se TURNSTILE_SECRET_KEY não estiver
// configurada, a verificação é pulada (não bloqueia o uso do sistema em
// ambientes sem essa proteção configurada ainda) — mesmo padrão usado em
// outras integrações opcionais deste projeto.
export async function verifyTurnstile(token: string | null, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true; // não configurado — não bloqueia

  if (!token) return false;

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
    });
    const data = await res.json();
    return data.success === true;
  } catch (err) {
    console.error("[turnstile] falha ao verificar:", err);
    return false;
  }
}
