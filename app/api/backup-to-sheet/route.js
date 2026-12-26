import { google } from 'googleapis';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(req) {
  const secret = req.headers.get('x-md-secret');

  if (!process.env.MD_BACKUP_SECRET || secret !== process.env.MD_BACKUP_SECRET) {
    return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  return Response.json({ ok: true, message: 'backup route ready' });
}
