import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return createClient(url, key);
}

export async function POST(req) {
  try {
    const body = await req.json();
    const messageTitle = String(body.messageTitle || "").trim();
    const messageBody = String(body.messageBody || "").trim();
    const onlyCustomerID = String(body.customerID || "").trim();

    if (!messageTitle || !messageBody) {
      return NextResponse.json({ success: false, error: "messageTitle + messageBody required" });
    }

    const supabase = getSupabase();

    // اذا زبون واحد - بس هو - اذا لأ - الكل
    let customerIDs = [];
    if (onlyCustomerID) {
      customerIDs = [onlyCustomerID];
    } else {
      const { data } = await supabase
        .from("customers")
        .select('"Customer ID"')
        .not("Customer ID", "is", null);
      customerIDs = (data || []).map(r => String(r["Customer ID"])).filter(Boolean);
    }

    const origin = req.headers.get("origin") || req.headers.get("host") ? `https://${req.headers.get("host")}` : "";
    let sent = 0;
    let failed = 0;

    // منستعمل Update - متل ما هو - واحد واحد
    for (const customerID of customerIDs) {
      try {
        const res = await fetch(`${origin}/api/wallet/update`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ customerID, messageTitle, messageBody }),
        });
        const j = await res.json().catch(() => ({}));
        if (j.success) sent++;
        else failed++;
      } catch (e) {
        failed++;
      }
    }

    return NextResponse.json({ success: true, total: customerIDs.length, sent, failed });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
