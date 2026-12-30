export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return createClient(url, key);
}

export async function POST(req) {
  try {
    const body = await req.json();
    const supabase = getSupabase();
    await supabase.from("geofence_events").insert([
      {
        user_id: String(body.userId || ""),
        tower_id: null,
        tower_name: "DEBUG-" + String(body.stage || ""),
        lat: body.lat || null,
        lng: body.lng || null,
        event_date: new Date().toISOString().slice(0, 10),
      },
    ]);
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
