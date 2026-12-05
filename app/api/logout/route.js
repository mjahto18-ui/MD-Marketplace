export const dynamic = "force-dynamic";
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return createClient(url, key);
}

export async function POST() {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get('session')?.value;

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
    console.error("LOGOUT ERROR:", e);
  }

  const response = NextResponse.json({ success: true });

  // امحي كوكي الـ session
  response.cookies.set('session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });

  // امحي md_guest كمان مشان يرجع زائر نظيف
  response.cookies.set('md_guest', '', {
    httpOnly: false,
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });

  return response;
}
