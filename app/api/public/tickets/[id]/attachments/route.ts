import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { saveTicketAttachment, AttachmentError } from "@/services/ticket/attachmentService";
import { checkRateLimit } from "@/lib/rateLimit";

// Rota pública: usada logo após a criação do chamado em /solicitar, antes
// de mostrar a tela de sucesso. Exige o PIN do próprio chamado (não só o
// id na URL) para evitar que alguém tente anexar arquivo a um chamado
// aleatório só adivinhando/reaproveitando um UUID.
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const allowed = await checkRateLimit(request, "upload_attachment", { maxAttempts: 20, windowMinutes: 30 });
  if (!allowed) {
    return NextResponse.json({ error: "Muitas tentativas em pouco tempo." }, { status: 429 });
  }

  const admin = createAdminClient();

  const formData = await request.formData();
  const file = formData.get("file");
  const pin = formData.get("pin");

  if (!(file instanceof File) || typeof pin !== "string") {
    return NextResponse.json({ error: "Arquivo e código de acesso são obrigatórios." }, { status: 422 });
  }

  const { data: ticket } = await admin
    .from("tickets")
    .select("id, access_pin")
    .eq("id", params.id)
    .maybeSingle();

  if (!ticket || ticket.access_pin !== pin.trim()) {
    return NextResponse.json({ error: "Chamado ou código de acesso inválidos." }, { status: 403 });
  }

  try {
    const attachment = await saveTicketAttachment(admin, params.id, file, null, "public");
    return NextResponse.json({ attachment }, { status: 201 });
  } catch (err) {
    const status = err instanceof AttachmentError ? err.status : 400;
    const message = err instanceof Error ? err.message : "Erro ao enviar anexo.";
    return NextResponse.json({ error: message }, { status });
  }
}
