import { google } from 'googleapis';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const EXCLUDED = ['sessions', 'guestlogs'];

function colLetter(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

async function ensureGridRows(sheets, spreadsheetId, table, neededRows) {
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties',
  });

  const sheet = meta.data.sheets.find(s => s.properties.title === table);
  if (!sheet) return;

  const current = sheet.properties.gridProperties?.rowCount || 0;
  if (neededRows <= current) return;

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [{
        updateSheetProperties: {
          properties: {
            sheetId: sheet.properties.sheetId,
            gridProperties: { rowCount: neededRows + 500 },
          },
          fields: 'gridProperties.rowCount',
        },
      }],
    },
  });

  await sleep(1100);
}

async function getHeaders(sheets, spreadsheetId, table) {
  const headerRes = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `'${table}'!1:1`,
  });
  return (headerRes.data.values?.[0] || []).map(h => h.trim()).filter(Boolean);
}

async function fetchRows(supabase, table, columns, since) {
  const selectCols = columns.map(c => `"${c}"`).join(',');
  let allRows = [];
  let from = 0;

  while (true) {
    let query = supabase
      .from(table)
      .select(selectCols)
      .order('supa_id', { ascending: true })
      .range(from, from + 999);

    if (since) query = query.gt('md_changed_at', since);

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    allRows = allRows.concat(data);
    if (data.length < 1000) break;
    from += 1000;
  }

  return allRows;
}

function rowToLine(row, columns, hasDeletedCol) {
  const line = columns.map(c => {
    const v = row[c];
    if (v === null || v === undefined) return '';
    if (typeof v === 'object') return JSON.stringify(v);
    return v;
  });
  if (hasDeletedCol) line.push('');
  return line;
}

async function copyTableFull(supabase, sheets, spreadsheetId, table, prefetchedHeaders) {
  const headers = prefetchedHeaders || await getHeaders(sheets, spreadsheetId, table);
  const columns = headers.filter(h => h !== 'md_deleted_at');
  const hasDeletedCol = headers.includes('md_deleted_at');
  if (columns.length === 0) throw new Error('no headers');

  const allRows = await fetchRows(supabase, table, columns, null);
  const values = allRows.map(row => rowToLine(row, columns, hasDeletedCol));

  await ensureGridRows(sheets, spreadsheetId, table, values.length + 1);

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

async function copyTableIncremental(supabase, sheets, spreadsheetId, table, since, prefetchedHeaders) {
  const headers = prefetchedHeaders || await getHeaders(sheets, spreadsheetId, table);
  const columns = headers.filter(h => h !== 'md_deleted_at');
  const hasDeletedCol = headers.includes('md_deleted_at');
  if (columns.length === 0) throw new Error('no headers');

  
  const changed = await fetchRows(supabase, table, columns, since);
  if (changed.length === 0) return 0;

  const idsRes = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `'${table}'!A2:A`,
  });
  const existingIds = idsRes.data.values || [];

  const rowBySupaId = {};
  existingIds.forEach((r, i) => {
    if (r[0] !== undefined && r[0] !== '') rowBySupaId[String(r[0])] = i + 2;
  });
  let nextRow = existingIds.length + 2;

  const updates = [];
  for (const row of changed) {
    const key = String(row.supa_id);
    let targetRow = rowBySupaId[key];
    if (!targetRow) {
      targetRow = nextRow;
      rowBySupaId[key] = targetRow;
      nextRow += 1;
    }
    updates.push({
      range: `'${table}'!A${targetRow}`,
      values: [rowToLine(row, columns, hasDeletedCol)],
    });
  }

  await ensureGridRows(sheets, spreadsheetId, table, nextRow);

  for (let i = 0; i < updates.length; i += 100) {
    const chunk = updates.slice(i, i + 100);
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      requestBody: { valueInputOption: 'RAW', data: chunk },
    });
    if (i + 100 < updates.length) await sleep(1100);
  }

  return changed.length;
}

async function applyDeletions(supabase, sheets, spreadsheetId, since) {
  const { data, error } = await supabase
    .from('md_deleted_log')
    .select('table_name, deleted_supa_id, deleted_at')
    .gt('deleted_at', since);

  if (error) throw new Error(error.message);
  if (!data || data.length === 0) return 0;

  const byTable = {};
  for (const d of data) {
    if (EXCLUDED.includes(d.table_name)) continue;
    if (!byTable[d.table_name]) byTable[d.table_name] = [];
    byTable[d.table_name].push(d);
  }

  let marked = 0;

  for (const table of Object.keys(byTable)) {
    const headers = await getHeaders(sheets, spreadsheetId, table);
    const deletedIdx = headers.indexOf('md_deleted_at');
    if (deletedIdx === -1) continue;
    const letter = colLetter(deletedIdx + 1);

    const idsRes = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `'${table}'!A2:A`,
    });
    const existingIds = idsRes.data.values || [];

    const rowBySupaId = {};
    existingIds.forEach((r, i) => {
      if (r[0] !== undefined && r[0] !== '') rowBySupaId[String(r[0])] = i + 2;
    });

    const updates = [];
    for (const d of byTable[table]) {
      const targetRow = rowBySupaId[String(d.deleted_supa_id)];
      if (!targetRow) continue;
      updates.push({
        range: `'${table}'!${letter}${targetRow}`,
        values: [[d.deleted_at]],
      });
    }

    for (let i = 0; i < updates.length; i += 100) {
      const chunk = updates.slice(i, i + 100);
      await sheets.spreadsheets.values.batchUpdate({
        spreadsheetId,
        requestBody: { valueInputOption: 'RAW', data: chunk },
      });
      if (i + 100 < updates.length) await sleep(1100);
    }

    marked += updates.length;
    await sleep(1100);
  }

  return marked;
}

export async function GET(req) {
  const secret = req.headers.get('x-md-secret');

  if (!process.env.MD_BACKUP_SECRET || secret !== process.env.MD_BACKUP_SECRET) {
    return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const table = searchParams.get('table') || '';
  const mode = searchParams.get('mode') || 'full';

  if (!/^[a-z_]+$/.test(table) || EXCLUDED.includes(table)) {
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
    const since = new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString();

    if (table !== 'all') {
      const rows = mode === 'incremental'
        ? await copyTableIncremental(supabase, sheets, spreadsheetId, table, since)
        : await copyTableFull(supabase, sheets, spreadsheetId, table);
      return Response.json({ ok: true, table, mode, rows });
    }

    const meta = await sheets.spreadsheets.get({ spreadsheetId });
    const tables = meta.data.sheets
      .map(s => s.properties.title)
      .filter(t => /^[a-z_]+$/.test(t) && !EXCLUDED.includes(t));

    const results = {};
    const errors = {};

        const headersBatch = await sheets.spreadsheets.values.batchGet({
      spreadsheetId,
      ranges: tables.map(t => `'${t}'!1:1`),
    });

    const headersByTable = {};
    tables.forEach((t, i) => {
      const vals = headersBatch.data.valueRanges[i]?.values?.[0] || [];
      headersByTable[t] = vals.map(h => h.trim()).filter(Boolean);
    });

    for (const t of tables) {
      try {
          results[t] = mode === 'incremental'
          ? await copyTableIncremental(supabase, sheets, spreadsheetId, t, since, headersByTable[t])
          : await copyTableFull(supabase, sheets, spreadsheetId, t, headersByTable[t]);
      } catch (e) {
        errors[t] = e.message;
      }
      await sleep(1100);
    }

    let deletedMarked = 0;
    if (mode === 'incremental') {
      try {
        deletedMarked = await applyDeletions(supabase, sheets, spreadsheetId, since);
      } catch (e) {
        errors['md_deleted_log_apply'] = e.message;
      }
    }

    return Response.json({ ok: true, mode, tables: tables.length, results, deletedMarked, errors });

  } catch (e) {
    return Response.json({ ok: false, error: e.message }, { status: 500 });
  }
}
