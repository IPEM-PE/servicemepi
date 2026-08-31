import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

/**
 * Limite simples de requisições por IP, usado nas rotas públicas
 * (/api/public/**). Guardado em `public_request_log` (só a service_role
 * acessa essa tabela). Isso é uma proteção "boa o suficiente" para uso
 * interno — não substitui um captcha se o formulário for exposto na
 * internet aberta e virar alvo de bots (ver README, seção de segurança).
 *
 * Retorna `true` se a requisição pode prosseguir, `false` se deve ser
 * bloqueada (limite excedido).
 */
export async function checkRateLimit(
  request: NextRequest,
  endpoint: string,
  options: { maxAttempts: number; windowMinutes: number }
): Promise<boolean> {
  const ip = getClientIp(request);
  const admin = createAdminClient();
  const since = new Date(Date.now() - options.windowMinutes * 60_000).toISOString();

  const { count } = await admin
    .from("public_request_log")
    .select("id", { count: "exact", head: true })
    .eq("ip", ip)
    .eq("endpoint", endpoint)
    .gte("created_at", since);

  if ((count ?? 0) >= options.maxAttempts) {
    return false;
  }

  await admin.from("public_request_log").insert({ ip, endpoint });
  return true;
}
