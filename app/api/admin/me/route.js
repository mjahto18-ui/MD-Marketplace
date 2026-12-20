import { NextResponse } from "next/server";
import { cookies } from 'next/headers';
import { getSupabase as getSupabaseLib } from "@/lib/supabase";

export const dynamic = "force-dynamic";

function getSupabase() {
  return getSupabaseLib();
}

export async function GET(){
  const cookieStore = await cookies();
  const sessionStr = cookieStore.get('admin_session')?.value
  if(!sessionStr) return NextResponse.json({ logged:false }, {status:401})

  // جديد - الكوكي فيه بس sessionId - مش بيانات
  let sessionId = null;
  try {
    const parsed = JSON.parse(sessionStr);
    sessionId = parsed.sessionId || null;
  } catch {
    sessionId = sessionStr;
  }
  if(!sessionId) return NextResponse.json({ logged:false }, {status:401})

  const supabase = getSupabase();

  // 1 - جيب السيشن من جدول sessions - و تأكد انو type = admin و مش خالص
  const { data: sessionRow } = await supabase.from('sessions')
    .select('id, user_id, type, expires_at')
    .eq('id', sessionId)
    .eq('type', 'admin')
    .maybeSingle();

  if(!sessionRow) return NextResponse.json({ logged:false }, {status:401})
  if(sessionRow.expires_at && new Date(sessionRow.expires_at) < new Date()){
    return NextResponse.json({ logged:false }, {status:401})
  }

  // 2 - جيب المستخدم الحقيقي من جدول users - مش من الكوكي
  const { data: user } = await supabase.from('users')
        .select('"User ID", Name, Mobile, Role, Status, "AcceptedTerms", Active, Area, "Store ID", "Related ID", "Taxi_ID", "Trader ID"')
        .eq("User ID", sessionRow.user_id)
    .maybeSingle();

  if(!user) return NextResponse.json({ logged:false }, {status:401})

  const taxiId = user['Taxi_ID'] || null;

  const base = {
    logged: true,
    userId: user['User ID'],
    name: user.Name,
    phone: user.Mobile,
    role: user.Role,
    AcceptedTerms: user['AcceptedTerms'],
    storeId: user['Store ID'] || null,
    area: user.Area || null,
    relatedId: user['Related ID'] || null,
    traderId: user['Trader ID'] || null,
    Taxi_ID: taxiId,
    taxiId: taxiId,
  };

  if(!taxiId){
    return NextResponse.json(base)
  }

  // 3 - جيب بيانات السائق / التاكسي من taxi_drivers - هون بيرجع seats و car_color و كل شي
  const { data: driver } = await supabase.from('taxi_drivers')
    .select('Taxi_ID, full_name, vehicle_type, engine_cc, car_type, car_color, seats, is_online, status')
    .eq('Taxi_ID', taxiId)
    .single()

  if(driver){
    return NextResponse.json({
      ...base,
      vehicle_type: driver.vehicle_type,
      engine_cc: driver.engine_cc,
      Taxi_Engine: driver.engine_cc,
      car_type: driver.car_type,
      car_color: driver.car_color,
      seats: driver.seats,
      full_name: driver.full_name,
      name: driver.full_name,
      Taxi_ID: driver.Taxi_ID
    })
  }

  return NextResponse.json(base)
}
