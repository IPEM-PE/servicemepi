import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// ATENÇÃO: este cliente ignora RLS. Use apenas em scripts administrativos
// (ex.: scripts/seed.ts) rodados fora do fluxo normal da aplicação.
// Nunca importe este arquivo em código que roda a partir de uma requisição
// de usuário (app/api/**, app/**/page.tsx).
export function createAdminClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
