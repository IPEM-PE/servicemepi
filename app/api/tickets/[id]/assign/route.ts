import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assignTicket, DomainError } from "@/services/ticket/ticketService";

const schema = z.object({ technician_id: z.string().uuid().optional() });

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  const technicianId = parsed.success && parsed.data.technician_id ? parsed.data.technician_id : user.id;

  try {
    const ticket = await assignTicket(supabase, params.id, user.id, technicianId);
    return NextResponse.json({ ticket });
  } catch (err) {
    const message = err instanceof DomainError ? err.message : "Erro ao atribuir chamado.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
