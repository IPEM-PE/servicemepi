import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { changeStatus, DomainError } from "@/services/ticket/ticketService";

export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  try {
    const ticket = await changeStatus(supabase, params.id, user.id, "RESOLVIDO");
    return NextResponse.json({ ticket });
  } catch (err) {
    const message = err instanceof DomainError ? err.message : "Erro ao resolver chamado.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
