import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { saveTicketAttachment, AttachmentError } from "@/services/ticket/attachmentService";
import { recordHistory } from "@/services/ticket/ticketService";

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { data, error } = await supabase
    .from("ticket_attachments")
    .select("*")
    .eq("ticket_id", params.id)
    .order("created_at", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ attachments: data });
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Arquivo é obrigatório." }, { status: 422 });
  }

  try {
    const attachment = await saveTicketAttachment(supabase, params.id, file, user.id, "web");
    await recordHistory(supabase, params.id, user.id, "attachment_added", null, attachment.file_name);
    return NextResponse.json({ attachment }, { status: 201 });
  } catch (err) {
    const status = err instanceof AttachmentError ? err.status : 400;
    const message = err instanceof Error ? err.message : "Erro ao enviar anexo.";
    return NextResponse.json({ error: message }, { status });
  }
}
