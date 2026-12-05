export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from '@supabase/supabase-js';
import { getCustomer } from "@/lib/auth";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return createClient(url, key);
}

export async function POST(request) {
  try {
    const { AcceptedTerms } = await request.json();

    const customer = await getCustomer();
    if (!customer) {
      return NextResponse.json({ error: "No session" }, { status: 401 });
    }
    const userId = customer["User ID"];

    const supabase = getSupabase();

    const valueToSave = AcceptedTerms ? "TRUE" : "FALSE";

    const { data, error } = await supabase.from('users').update({
      "AcceptedTerms": valueToSave
    }).eq('User ID', userId).select();

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("UPDATE TERMS ERROR:", err);
    return NextResponse.json({ error: "Server error", details: err.message }, { status: 500 });
  }
}
