export const dynamic = "force-dynamic";
export const revalidate = 0;
import { createClient } from "@supabase/supabase-js";
import { getCustomer } from "@/lib/auth";

function getSupabase(){
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function GET(req){
  // --- 1 - مين - الفايت - من - الجلسة ---
  const customer = await getCustomer();
  if (!customer) {
    return new Response(JSON.stringify({ orders: [] }), { status: 401, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }

  const sessionCustomerId = String(customer["Customer ID"] || customer.customerId || "").trim();

  // --- 2 - شو - طلب - من - الرابط ---
  const { searchParams } = new URL(req.url);
  const customer_id = searchParams.get('customer_id');
  const page = Number(searchParams.get('page') || 1);
  const limit = 20;
  const from = (page-1)*limit;
  const to = from + limit - 1;

  // --- 3 - اذا - طلب - customer_id - غير - تبعو - منمنعو ---
  if(!customer_id || String(customer_id).trim() !== sessionCustomerId) {
    return new Response(JSON.stringify({ orders: [] }), { status: 403, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }

  const supabase = getSupabase();
  const { data, count } = await supabase.from('taxi_orders')
    .select('*', { count: 'exact' })
    .eq('customer_id', sessionCustomerId)
    .in('status', ['completed','cancelled','expired'])
    .order('created_at', { ascending: false })
    .range(from, to);

  return new Response(JSON.stringify({orders: data || [], total: count || 0, page}), {
    headers:{'Content-Type':'application/json', 'Cache-Control':'no-store'}
  });
}
