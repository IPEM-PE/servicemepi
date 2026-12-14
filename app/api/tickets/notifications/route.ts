import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PENDING_STATUSES } from "@/types/domain";

// Endpoint leve das notificações: devolve a quantidade de chamados abertos e
// IDs recentes para o fallback de alerta. A RLS filtra as linhas; nada de cache.
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const [{ count, error }, { data: recentTickets }] = await Promise.all([
    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .in("status", PENDING_STATUSES),
    // IDs recentes permitem ao cliente detectar novas chegadas mesmo quando
    // o navegador não recebe o evento de push do Realtime.
    supabase.from("tickets").select("id").order("created_at", { ascending: false }).limit(20),
  ]);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json(
    { count: count ?? 0, recentTicketIds: (recentTickets ?? []).map((ticket) => ticket.id) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
