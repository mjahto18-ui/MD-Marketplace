export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from '@supabase/supabase-js';
import { getStaff } from "@/lib/auth";

function getSupabase() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const url = rawUrl?.replace('/rest/v1','').replace(/\/$/,'');
  const key = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url) throw new Error("Missing Supabase URL");
  return createClient(url, key);
}

export async function POST(request) {
  try {
    const { AcceptedTerms } = await request.json();

    const staff = await getStaff();
    if (!staff) {
      return NextResponse.json({ error: "No session" }, { status: 401 });
    }
    const userId = staff["User ID"];
    const role = staff.Role;

    const supabase = getSupabase();

    const valueToSave = AcceptedTerms ? "TRUE" : "FALSE";

    const { data, error } = await supabase.from('users').update({
      "AcceptedTerms": valueToSave
    }).eq('User ID', userId).select();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      role: role,
      redirectTo:
        role === 'Store Owner' ? '/store-owner' :
        role === 'Driver' ? '/driver-owner' :
        role === 'Taxi Driver' ? '/taxi-driver' :
        role === 'Trader' ? '/trader-owner' :
        '/admin'
    });
  } catch (err) {
    console.error("ADMIN UPDATE TERMS ERROR:", err);
    return NextResponse.json({ error: "Server error", details: err.message }, { status: 500 });
  }
}
