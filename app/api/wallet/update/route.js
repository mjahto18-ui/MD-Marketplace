import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { GoogleAuth } from "google-auth-library";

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
    const rawPhone = String(body.phone || body.customerPhone || "").trim();
    const customerID = String(body.customerID || "").trim();
    if (!rawPhone && !customerID) {
      return NextResponse.json({ success: false, error: "phone required" });
    }

    // متل الكود الاول بالضبط - منشيل بس اللي مش رقم و منخلي الصفر
    let cleanPhone = String(rawPhone).replace(/\D/g, "");
    if (cleanPhone.startsWith("961") && cleanPhone.length === 11) cleanPhone = "0" + cleanPhone.slice(3);
    if (cleanPhone.length === 8) cleanPhone = "0" + cleanPhone;
    const supabase = getSupabase();

    // 1 - جيب Customer ID من التلفون اذا ما اجا
    let custId = customerID;
    let customerRow = null;
    if (!custId && cleanPhone) {
      const { data } = await supabase
        .from("customers")
        .select("*")
        .or(`Mobile.eq.${cleanPhone},Mobile.eq.${cleanPhone.slice(1)},Mobile.eq.961${cleanPhone.slice(1)}`)
        .maybeSingle();
      customerRow = data;
      custId = String(data?.["Customer ID"] || data?.id || "");
    }
    if (!custId && customerRow) {
      custId = String(customerRow["Customer ID"] || "");
    }

    // 2 - جيب نقاطي و محفظتي - متل my-balance بالضبط
    let points = 0;
    let wallet = 0;
    let freeRemaining = 5;

    if (custId) {
      const { data: rewardRow } = await supabase
        .from("rewards")
        .select('"Bonus Balance"')
        .eq("Customer ID", custId)
        .order("Transaction Date", { ascending: false })
        .order("supa_id", { ascending: false })
        .limit(1)
        .maybeSingle();
      points = Number(rewardRow?.["Bonus Balance"] || 0);
    }

    // اذا اجا customerID بس - بلا تلفون - من السكان - جيب customerRow
if (!customerRow && custId) {
  const { data: c0 } = await supabase
    .from("customers")
    .select('"Customer ID", "Name", "Mobile", "Free Delivery Remaining"')
    .eq("Customer ID", custId)
    .maybeSingle();
  customerRow = c0;
  if (c0?.["Mobile"] && !cleanPhone) {
    cleanPhone = String(c0["Mobile"]).replace(/\D/g, "");
    if (cleanPhone.startsWith("961") && cleanPhone.length === 11) cleanPhone = "0" + cleanPhone.slice(3);
    if (cleanPhone.length === 8) cleanPhone = "0" + cleanPhone;
  }
}

if (customerRow && customerRow["Free Delivery Remaining"] != null) {
  freeRemaining = Number(customerRow["Free Delivery Remaining"] || 0);
} else if (custId) {
      const { data: c2 } = await supabase
        .from("customers")
        .select('"Free Delivery Remaining"')
        .eq("Customer ID", custId)
        .maybeSingle();
      if (c2) freeRemaining = Number(c2["Free Delivery Remaining"] || 0);
    }

    // محفظتي - من wallet_transactions
    if (custId) {
      const { data: userRow } = await supabase
        .from("users")
        .select('"User ID"')
        .eq("Customer ID", custId)
        .maybeSingle();
      const ownerUserId = userRow?.["User ID"] || custId;
      const { data: walletRow } = await supabase
        .from("wallet_transactions")
        .select('"Balance After"')
        .eq("Owner User ID", ownerUserId)
        .order("Created At", { ascending: false })
        .order("supa_id", { ascending: false })
        .limit(1)
        .maybeSingle();
      wallet = Number(walletRow?.["Balance After"] || 0);
    }

    
    // 3 - ابعت لـ Google - تحديث نفس الكرت - على Customer ID - متل Create
const issuerId = process.env.GOOGLE_WALLET_ISSUER_ID || "3388000000023248405";
const cleanCustomerId = String(custId).replace(/[^a-zA-Z0-9._-]/g, '');
const objectId = `${issuerId}.md_loyalty_${cleanCustomerId}`;

    // متل الكود الاول - من GOOGLE_WALLET_SERVICE_ACCOUNT_JSON - مش GOOGLE_CLIENT_EMAIL لحالو
    const serviceAccount = JSON.parse(process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_JSON || "{}");
    const auth = new GoogleAuth({
      credentials: {
        client_email: serviceAccount.client_email,
        private_key: serviceAccount.private_key,
      },
      scopes: ["https://www.googleapis.com/auth/wallet_object.issuer"],
    });
    const client = await auth.getClient();
    const token = await client.getAccessToken();

    // جديد - جيب locations متل ملف الكرت بالضبط - مشان الكرت يتحدث محلاتو مع كل update
const { data: stores } = await supabase
  .from('stores')
  .select('"Store ID", "Store Name", "Current Latitude", "Current Longitude", "Status"')
  .eq('Status', 'Active');

const { data: msgs } = await supabase
  .from('store_messages')
  .select('store_id, title, body')
  .eq('is_active', true);

const msgMap = {};
(msgs || []).forEach((m) => {
  msgMap[m.store_id] = m;
});

const locations = (stores || [])
  .filter((s) => {
    const m = msgMap[s["Store ID"]];
    return m && Number(s["Current Latitude"]) && Number(s["Current Longitude"]);
  })
  .map((s) => {
    const m = msgMap[s["Store ID"]];
    return {
      latitude: Number(s["Current Latitude"]),
      longitude: Number(s["Current Longitude"]),
      relevantText: m.title + ' - ' + m.body
    };
  });

    // متل الكود الاول بالضبط - accountName نص - و loyaltyPoints Free Delivery - و textModules المحفظة و النقاط
    const patchBody = {
  accountName: customerRow?.["Name"] || "NAME",
  loyaltyPoints: {
    label: "Free Delivery - باقي",
    balance: { string: String(freeRemaining) },
  },
  textModulesData: [
    {
      header: "المحفظة",
      body: String(wallet),
    },
    {
      header: "النقاط",
      body: String(points),
    },
  ],
      // جديد - بس اذا فيه locations - ابعتن - و الا ما تبعت شي - مشان ما تمحي القديم
...(locations.length > 0 ? {
locations: locations,
notifyPreference: 'NOTIFY_ON_ENTRY',
} : {}),
      
    // بس اذا بعتنا message - من الداشبورد - ابعتو - اذا لأ - ما تبعت شي
  ...(body.messageTitle ? {
    messages: [{
      header: body.messageTitle,
      body: body.messageBody,
      messageType: 'TEXT_AND_NOTIFY',
    }]
  } : {}),
};

    const res = await fetch(
      `https://walletobjects.googleapis.com/walletobjects/v1/loyaltyObject/${objectId}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(patchBody),
      }
    );

    const resJson = await res.json().catch(() => ({}));

    if (!res.ok) {
      console.error("WALLET UPDATE ERROR:", resJson);
      return NextResponse.json({ success: false, error: resJson, points, wallet, freeRemaining });
    }

    return NextResponse.json({ success: true, points, wallet, freeRemaining, objectId });
  } catch (e) {
    console.error("WALLET UPDATE ERROR:", e.message);
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
