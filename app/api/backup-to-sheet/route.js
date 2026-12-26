import { google } from 'googleapis';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function copyTable(supabase, sheets, spreadsheetId, table) {
  const headerRes = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `'${table}'!1:1`,
  });

  const headers = (headerRes.data.values?.[0] || []).map(h => h.trim()).filter(Boolean);
  const columns = headers.filter(h => h !== 'md_deleted_at');
  const hasDeletedCol = headers.includes('md_deleted_at');

  if (columns.length === 0) throw new Error('no headers');

  const selectCols = columns.map(c => `"${c}"`).join(',');
  let allRows = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(selectCols)
      .order('supa_id', { ascending: true })
      .range(from, from + 999);

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    allRows = allRows.concat(data);
    if (data.length < 1000) break;
    from += 1000;
  }

  const values = allRows.map(row => {
    const line = columns.map(c => {
      const v = row[c];
      if (v === null || v === undefined) return '';
      if (typeof v === 'object') return JSON.stringify(v);
      return v;
    });
    if (hasDeletedCol) line.push('');
    return line;
  });

  for (let i = 0; i < values.length; i += 500) {
    const chunk = values.slice(i, i + 500);
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `'${table}'!A${i + 2}`,
      valueInputOption: 'RAW',
      requestBody: { values: chunk },
    });
    if (i + 500 < values.length) await sleep(1100);
  }

  return values.length;
}

export async function GET(req) {
  const secret = req.headers.get('x-md-secret');

  if (!process.env.MD_BACKUP_SECRET || secret !== process.env.MD_BACKUP_SECRET) {
    return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const table = searchParams.get('table') || '';

  if (!/^[a-z_]+$/.test(table) || table === 'sessions') {
    return Response.json({ ok: false, error: 'bad table' }, { status: 400 });
  }

  try {
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_KEY
    );

    const auth = new google.auth.JWT({
      email: process.env.GOOGLE_CLIENT_EMAIL,
      key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    const sheets = google.sheets({ version: "v4", auth });
    const spreadsheetId = process.env.GOOGLE_SHEETS_ID;

    if (table !== 'all') {
      const rows = await copyTable(supabase, sheets, spreadsheetId, table);
      return Response.json({ ok: true, table, rows });
    }

    const meta = await sheets.spreadsheets.get({ spreadsheetId });
    const tables = meta.data.sheets
      .map(s => s.properties.title)
      .filter(t => /^[a-z_]+$/.test(t) && t !== 'sessions');

    const results = {};
    const errors = {};

    for (const t of tables) {
      try {
        results[t] = await copyTable(supabase, sheets, spreadsheetId, t);
      } catch (e) {
        errors[t] = e.message;
      }
      await sleep(1100);
    }

    return Response.json({ ok: true, tables: tables.length, results, errors });

  } catch (e) {
    return Response.json({ ok: false, error: e.message }, { status: 500 });
  }
}
