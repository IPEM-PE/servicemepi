import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createTicket, createTicketStaffSchema, DomainError } from "@/services/ticket/ticketService";
import { PENDING_STATUSES, DONE_STATUSES } from "@/types/domain";

export async function GET(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const view = searchParams.get("view"); // "pending" | "done"
  const status = searchParams.get("status");
  const priority = searchParams.get("priority");
  const mine = searchParams.get("mine");
  const search = searchParams.get("q");

  let query = supabase
    .from("tickets")
    .select(
      "*, categories(name), subcategories(name), departments(name), assigned_technician:profiles!tickets_assigned_to_fkey(full_name)"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  // "status" (um valor específico) tem prioridade sobre "view" (o grupo de
  // status da aba Pendentes/Concluídos).
  if (status) {
    query = query.eq("status", status);
  } else if (view === "pending") {
    query = query.in("status", PENDING_STATUSES);
  } else if (view === "done") {
    query = query.in("status", DONE_STATUSES);
  }

  if (priority) query = query.eq("priority", priority);
  if (mine === "1") query = query.eq("requester_id", user.id);
  if (search) query = query.or(`protocol.ilike.%${search}%,title.ilike.%${search}%`);

  // RLS já restringe o que cada papel pode ver; o filtro acima é só UX.
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ tickets: data });
}

export async function POST(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await request.json();
  const parsed = createTicketStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  try {
    const ticket = await createTicket(supabase, parsed.data, { createdBy: user.id, source: "web" });
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    const message = err instanceof DomainError ? err.message : "Erro ao criar chamado.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
