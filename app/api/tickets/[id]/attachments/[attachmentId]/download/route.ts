import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string; attachmentId: string } }
) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  // Confirma que o anexo pertence ao chamado informado e que o usuário
  // logado pode ver esse chamado (RLS de `tickets`/`ticket_attachments` já
  // cobre isso — usamos o client autenticado aqui, não o admin).
  const { data: attachment, error } = await supabase
    .from("ticket_attachments")
    .select("storage_path, file_name")
    .eq("id", params.attachmentId)
    .eq("ticket_id", params.id)
    .single();

  if (error || !attachment) {
    return NextResponse.json({ error: "Anexo não encontrado." }, { status: 404 });
  }

  // A geração da signed URL em si usa a service_role (a API de Storage do
  // Supabase exige isso para criar URLs assinadas de forma confiável) —
  // mas só chegamos aqui depois de confirmar acesso via RLS acima.
  const admin = createAdminClient();
  const { data: signed, error: signError } = await admin.storage
    .from("ticket-attachments")
    .createSignedUrl(attachment.storage_path, 300);

  if (signError || !signed) {
    return NextResponse.json({ error: "Não foi possível gerar o link de download." }, { status: 400 });
  }

  return NextResponse.json({ url: signed.signedUrl, file_name: attachment.file_name });
}
