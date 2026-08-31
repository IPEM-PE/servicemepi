import type { SupabaseClient } from "@supabase/supabase-js";

export const MAX_ATTACHMENTS_PER_TICKET = 5;
export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

// Lista fixa no MVP (seção 16 da especificação) — não configurável pela UI
// ainda.
export const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
]);

export class AttachmentError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * Valida e salva um único arquivo no bucket `ticket-attachments`, e cria o
 * registro correspondente em `ticket_attachments`. Sempre usa o client
 * passado (pode ser o admin/service_role, para a rota pública, ou o client
 * autenticado do staff) — quem chama decide o nível de acesso.
 */
export async function saveTicketAttachment(
  supabase: SupabaseClient,
  ticketId: string,
  file: File,
  uploadedBy: string | null,
  source: "public" | "web"
) {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new AttachmentError(`Tipo de arquivo não permitido: ${file.type || "desconhecido"}.`);
  }
  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    throw new AttachmentError(`Arquivo maior que ${MAX_ATTACHMENT_SIZE_BYTES / 1024 / 1024}MB.`);
  }

  const { count } = await supabase
    .from("ticket_attachments")
    .select("id", { count: "exact", head: true })
    .eq("ticket_id", ticketId);
  if ((count ?? 0) >= MAX_ATTACHMENTS_PER_TICKET) {
    throw new AttachmentError(`Este chamado já tem o máximo de ${MAX_ATTACHMENTS_PER_TICKET} anexos.`);
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
  const storagePath = `tickets/${ticketId}/${crypto.randomUUID()}-${safeName}`;

  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from("ticket-attachments")
    .upload(storagePath, bytes, { contentType: file.type, upsert: false });
  if (uploadError) throw new AttachmentError(`Falha ao enviar o arquivo: ${uploadError.message}`);

  const { data: attachment, error: insertError } = await supabase
    .from("ticket_attachments")
    .insert({
      ticket_id: ticketId,
      uploaded_by: uploadedBy,
      storage_path: storagePath,
      file_name: file.name,
      mime_type: file.type,
      size_bytes: file.size,
      source,
    })
    .select("*")
    .single();

  if (insertError) {
    // limpa o arquivo órfão no storage se o insert falhar
    await supabase.storage.from("ticket-attachments").remove([storagePath]);
    throw new AttachmentError(`Falha ao registrar o anexo: ${insertError.message}`);
  }

  return attachment;
}
