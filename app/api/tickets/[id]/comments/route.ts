import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { addComment, DomainError } from "@/services/ticket/ticketService";

const schema = z.object({
  body: z.string().min(1).max(4000),
  is_internal: z.boolean().default(false),
});

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  try {
    const comment = await addComment(
      supabase,
      params.id,
      user.id,
      parsed.data.body,
      parsed.data.is_internal
    );
    return NextResponse.json({ comment }, { status: 201 });
  } catch (err) {
    const message = err instanceof DomainError ? err.message : "Erro ao comentar.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
