import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

async function checkSupabase() {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return false;

    const supabase = createSupabaseClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await supabase.from("categories").select("id").limit(1);
    return !error;
  } catch {
    return false;
  }
}

export async function GET() {
  const supabase = await checkSupabase();

  return NextResponse.json(
    { supabase },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
