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
        // 2. جيب التنبيهات من webhook - الاحدث فوق
    const { data: rows } = await supabase
      .from('webhook')
      .select('*')
      .eq('Customer ID', customerId)
      .order('supa_id', { ascending: false })
      .limit(10);

    // عدد يلي مش مقروءين - هيدا يلي بيضوي الجرس
    const { count: unreadCount } = await supabase
      .from('webhook')
      .select('*', { count: 'exact', head: true })
      .eq('Customer ID', customerId)
      .eq('Is Read', false);

       const notifications = (rows || [])
    .map(r => ({
        id: r['Webhook ID'],
        customerId: r['Customer ID'],
        title: r['Title'],
        message: r['Message'],
        image: r['Image'],
        date: r['Date'],
        isRead: r['Is Read'] === true,
      }));

        return NextResponse.json({
      success: true,
      notifications,
      count: notifications.length,
      unreadCount: unreadCount || 0,
    });
  } catch (err) {
    console.log(err);
    return NextResponse.json({ success: false, error: err.message, notifications: [] });
  }
}
