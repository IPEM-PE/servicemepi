import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  name: z.string().min(2).max(80),
  subcategories: z.array(z.string().min(2).max(80)).optional(),
});

export async function GET(request: NextRequest) {
  const supabase = createClient();
  const activeOnly = new URL(request.url).searchParams.get("active") === "1";

  let query = supabase.from("categories").select("*, subcategories(*)").order("name");
  if (activeOnly) query = query.eq("is_active", true);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const categories = activeOnly
    ? (data ?? []).map((c: any) => ({
        ...c,
        subcategories: c.subcategories.filter((s: any) => s.is_active),
      }))
    : data;

  return NextResponse.json({ categories });
}

export async function POST(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  const { data: category, error } = await supabase
    .from("categories")
    .insert({ name: parsed.data.name })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (parsed.data.subcategories?.length) {
    await supabase.from("subcategories").insert(
      parsed.data.subcategories.map((name) => ({ category_id: category.id, name }))
    );
  }

  return NextResponse.json({ category }, { status: 201 });
}
