export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from '@supabase/supabase-js';
import { getCustomer } from "@/lib/auth";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return createClient(url, key);
}

export async function POST(req) {
  try {
    const customer = await getCustomer();
    if (!customer) {
      return NextResponse.json({ success: false, message: "Not logged in", notifications: [] }, { status: 401 });
    }

    const customerId = customer["Customer ID"] || customer.customerId;
    if (!customerId) {
      return NextResponse.json({ success: false, notifications: [], message: "Customer not found" });
    }

    const supabase = getSupabase();

    // 2. جيب التنبيهات من webhook
    const { data: rows } = await supabase.from('webhook').select('*').eq('Customer ID', customerId);

    const notifications = (rows || [])
    .map(r => ({
        customerId: r['Customer ID'],
        title: r['Title'],
        message: r['Message'],
        image: r['Image'],
        date: r['Date'],
      }))
    .reverse()
    .slice(0, 10);

    return NextResponse.json({
      success: true,
      notifications,
      count: notifications.length,
    });

  } catch (err) {
    console.log(err);
    return NextResponse.json({ success: false, error: err.message, notifications: [] });
  }
}
