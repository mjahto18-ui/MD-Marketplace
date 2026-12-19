export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { cookies } from 'next/headers';
import { getSupabase as getSupabaseLib } from "@/lib/supabase";

function getSupabase() {
  return getSupabaseLib();
}

export async function POST() {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get('admin_session')?.value;

    let sessionId = null;
    if (raw) {
      try {
        const parsed = JSON.parse(decodeURIComponent(raw));
        sessionId = parsed.sessionId || null;
      } catch {
        sessionId = raw;
      }
    }

    if (sessionId) {
      const supabase = getSupabase();
      await supabase.from('sessions').delete().eq('id', sessionId);
    }
  } catch (e) {
    console.error("LOGOUT ADMIN ERROR:", e);
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set('admin_session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });
  return response;
}

export async function GET() {
  // نفس POST - بلا redirect
  return POST();
}
