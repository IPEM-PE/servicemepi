import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Cliente que respeita RLS: sempre usa o JWT do usuário logado.
export function createClient() {
  const cookieStore = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // chamado a partir de um Server Component sem permissão de escrita;
            // o middleware cuida do refresh de sessão nesse caso.
          }
        },
      },
    }
  );
}
