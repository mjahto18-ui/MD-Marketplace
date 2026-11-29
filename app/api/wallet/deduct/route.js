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
    const custId = String(body.customerID || "").trim();
    const requestID = String(body.requestID || body.requestId || "").trim();
    const amount = Number(body.amount || 0);
    if (!custId || !requestID || !amount || amount <= 0) {
      return NextResponse.json({ success: false, error: "customerID + requestID + amount required" });
    }

    const supabase = getSupabase();

    // 1 - جيب User ID اول - مشان الفحص و الرصيد و الـ insert يكونو على نفس الـ ID
    const { data: userRow } = await supabase
      .from("users")
      .select('"User ID"')
      .eq("Customer ID", custId)
      .maybeSingle();
    const ownerUserId = userRow?.["User ID"] || custId;

    // 2 - منع الخصم مرتين على نفس الاوردر - بـ Order ID مش بـ Notes
    const { data: existing } = await supabase
      .from("wallet_transactions")
      .select("supa_id")
      .eq("Owner User ID", ownerUserId)
      .eq("Order ID", requestID)
      .eq("Type", "DEDUCT")
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ success: true, alreadyDeducted: true });
    }

    // 3 - جيب اخر Balance - بس مشان نفحص رصيد كافي قبل ما نخصم
    const { data: lastRow } = await supabase
      .from("wallet_transactions")
      .select('"Balance After"')
      .eq("Owner User ID", ownerUserId)
      .order("Created At", { ascending: false })
      .order("supa_id", { ascending: false })
      .limit(1)
      .maybeSingle();
    const currentBalance = Number(lastRow?.["Balance After"] || 0);

    if (currentBalance < amount) {
      return NextResponse.json({ success: false, error: `رصيد غير كافي - عندو ${currentBalance} و الاوردر ${amount}` });
    }

    // 4 - سجل الخصم - مطابق 100% للجدول
    // - Reason = ORDER_COMPLETED - لان هو الوحيد المسموح بالـ check للدفع
    // - ما منبعت Balance After - الـ trigger trg_wallet_balance هو بيحسبو
    // - ما منبعت Created At - عندو default now()
    const { data: inserted, error: insertErr } = await supabase
      .from("wallet_transactions")
      .insert([{
        "Owner User ID": ownerUserId,
        "Owner Role": "Customer",
        "Customer ID": custId,
        "Amount": amount,
        "Type": "DEDUCT",
        "Reason": "ORDER_COMPLETED",
        "Order ID": requestID,
        "Notes": `Order ${requestID} - Wallet Pay`,
        "Triggered By": "Driver",
        "Date": new Date().toISOString(),
      }])
      .select('"Balance After"')
      .single();

    if (insertErr) {
      return NextResponse.json({ success: false, error: insertErr.message });
    }

    // 5 - حدث كرت Google Wallet - ما بيوقف اذا فشل
    // ملاحظة: الـ DriverDashboard بحد ذاتو بينادي /api/wallet/update بعد التسليم
    // فهيدي الخطوة اختيارية - اذا NEXT_PUBLIC_BASE_URL فاضي ما رح تشتغل
    try {
      const base = process.env.NEXT_PUBLIC_BASE_URL || "";
      if (base) {
        await fetch(`${base}/api/wallet/update`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ customerID: custId }),
        }).catch(() => {});
      }
    } catch (e) {}

    return NextResponse.json({
      success: true,
      newBalance: Number(inserted?.["Balance After"] || 0),
      oldBalance: currentBalance,
    });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
