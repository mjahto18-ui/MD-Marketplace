export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from '@supabase/supabase-js';
import { getCustomer } from "@/lib/auth";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return createClient(url, key);
}

async function getLastCaseID(supabase) {
  const { data } = await supabase.from('protection_cases').select('"Case ID"').order('supa_id', { ascending: false }).limit(1);
  if (!data?.length) return "REF-000000";
  return data[0]['Case ID'] || "REF-000000";
}

function generateCaseID(lastID) {
  const number = parseInt(String(lastID).replace("REF-", ""), 10) + 1;
  return `REF-${String(number).padStart(6, "0")}`;
}

// منوحد صيغة الرقم حتى نقارن صح: 03123456
function normalizePhone(phone) {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.startsWith("961")) d = d.slice(3);
  if (d.length === 7) d = "0" + d;
  return d;
}

export async function POST(req) {
  try {
    const body = await req.json();
    const supabase = getSupabase();

    const caseType = String(body.caseType || "").trim();
    const description = String(body.description || "").trim();
    const orderInput = String(body.orderId || "").trim();

    if (!caseType || !description) {
      return NextResponse.json({ success: false, error: "ناقص نوع البلاغ أو الوصف" }, { status: 400 });
    }

    // اذا مسجل دخول منعرفو من السيشن، واذا لا فهو زائر
    const sessionUser = await getCustomer().catch(() => null);

    // منحدد مين صاحب البلاغ ورقمو
    let whatsapp = "";
    let customerId = "";
    let guestPhone = "";

    if (sessionUser) {
      whatsapp = String(sessionUser["Mobile"] || "").trim();
      customerId = String(sessionUser["Customer ID"] || "").trim();
    } else {
      guestPhone = normalizePhone(body.whatsapp);
      if (guestPhone.length !== 8) {
        return NextResponse.json({ success: false, error: "رقم الواتساب لازم يكون 8 ارقام" }, { status: 400 });
      }
      // مندور على اليوزر حتى ناخد رقمو بصيغتو المخزنة وآيديه اذا موجود
      const phoneNoZero = guestPhone.replace(/^0+/, "");
      const { data: users } = await supabase
        .from('users')
        .select('"Mobile", "Customer ID"')
        .or(`Mobile.eq.${guestPhone},Mobile.eq.${phoneNoZero}`)
        .limit(1);
      whatsapp = users?.[0]?.["Mobile"] || guestPhone;
      customerId = users?.[0]?.["Customer ID"] || "";
    }

    // الداتا اللي رح تنحفظ، بتتعبى حسب نوع الرقم
    let orderIdToSave = "";
    let storeId = "";
    let driverId = "";

    if (!orderInput) {
      // بلاغ عام بلا طلب، بينحفظ برقم الواتساب والوصف بس
      orderIdToSave = "";
    } else if (/^MD-/i.test(orderInput)) {
      // رقم شحنة اكسبرس، منخزنو متل ما هو حتى تتابعوه
      orderIdToSave = orderInput;
    } else {
      // طلب متجر: كامل 36 حرف من الداشبورد، او اول 8 من الزائر
      let orderQuery = supabase
        .from('order_requuest')
        .select('"Request ID", "customer ID", "Assigned Driver", "Mobile"');

      if (orderInput.length > 8) {
        orderQuery = orderQuery.eq('"Request ID"', orderInput);
      } else {
        orderQuery = orderQuery.ilike('"Request ID"', orderInput + "%");
      }

      const { data: orders, error: orderError } = await orderQuery.limit(2);
      if (orderError) throw orderError;
      if (!orders?.length) {
        return NextResponse.json({ success: false, error: "ما لقينا هالطلب، تأكد من الرقم أو اتركو فاضي" }, { status: 404 });
      }
      if (orders.length > 1) {
        return NextResponse.json({ success: false, error: "رقم الطلب مش واضح، تواصل معنا واتساب" }, { status: 400 });
      }

      const order = orders[0];

      // منتأكد انو الطلب إلو
      if (sessionUser) {
        const myCustomerId = String(sessionUser["Customer ID"] || "").trim().toLowerCase();
        const orderCustomerId = String(order["customer ID"] || "").trim().toLowerCase();
        if (!myCustomerId || myCustomerId !== orderCustomerId) {
          return NextResponse.json({ success: false, error: "هالطلب مش إلك" }, { status: 403 });
        }
      } else {
        if (normalizePhone(order["Mobile"]) !== guestPhone) {
          return NextResponse.json({ success: false, error: "رقم التلفون ما بيطابق هالطلب" }, { status: 403 });
        }
      }

      orderIdToSave = order["Request ID"];
      customerId = order["customer ID"] || customerId;
      driverId = order["Assigned Driver"] || "";

      // المتجر من تفاصيل الطلب، اذا اكتر من متجر منتركها فاضية وانتو بتتابعوا
      const { data: details } = await supabase
        .from('order_details')
        .select('"Store ID"')
        .eq('"Request ID"', order["Request ID"]);

      const storeIds = [...new Set((details || []).map(d => String(d["Store ID"] || "").trim()).filter(Boolean))];
      storeId = storeIds.length === 1 ? storeIds[0] : "";
    }

    const lastID = await getLastCaseID(supabase);
    const caseID = generateCaseID(lastID);

    const { error: insertError } = await supabase.from('protection_cases').insert([{
      "Case ID": caseID,
      "Order ID": orderIdToSave,
      "Customer ID": customerId,
      "Store ID": storeId,
      "Driver ID": driverId,
      "Case Type": caseType,
      "Description": description,
      "Photo 1": body.photo1 || "",
      "Photo 2": body.photo2 || "",
      "Photo 3": body.photo3 || "",
      "Video": body.video || "",
      "Status": "Pending",
      "WhatsApp Chat": whatsapp,
      "Created Date": new Date().toISOString()
    }]);

    if (insertError) throw insertError;

    return NextResponse.json({ success: true, caseID, message: "تم إرسال البلاغ بنجاح" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
