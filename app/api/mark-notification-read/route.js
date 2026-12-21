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
      return NextResponse.json({ success: false, message: "Not logged in" }, { status: 401 });
    }

    const customerId = customer["Customer ID"] || customer.customerId;
    if (!customerId) {
      return NextResponse.json({ success: false, message: "Customer not found" });
    }

    const body = await req.json();
    const notificationId = body.id;
    if (!notificationId) {
      return NextResponse.json({ success: false, message: "Missing id" });
    }

    const supabase = getSupabase();

    const { error } = await supabase
      .from('webhook')
      .update({ 'Is Read': true })
      .eq('Webhook ID', notificationId)
      .eq('Customer ID', customerId);

    if (error) {
      return NextResponse.json({ success: false, error: error.message });
    }

    return NextResponse.json({ success: true });

  } catch (err) {
    console.log(err);
    return NextResponse.json({ success: false, error: err.message });
  }
}
