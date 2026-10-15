import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PENDING_STATUSES } from "@/types/domain";

// Endpoint leve do contador de notificações: devolve apenas a quantidade de
// chamados abertos que o usuário pode ver (a RLS já filtra por papel), sem
// trafegar as linhas. Consulta a cada poucos segundos, então nada de cache.
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { count, error } = await supabase
    .from("tickets")
    .select("id", { count: "exact", head: true })
    .in("status", PENDING_STATUSES);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json(
    { count: count ?? 0 },
    { headers: { "Cache-Control": "no-store" } }
  );
}
