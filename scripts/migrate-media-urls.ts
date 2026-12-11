/**
 * Rewrites every Cloudinary picture address stored in the database to the store's own media address.
 *
 *   npx tsx --env-file=.env scripts/migrate-media-urls.ts                 dry run (the default): changes nothing, shows counts and samples
 *   npx tsx --env-file=.env scripts/migrate-media-urls.ts --apply         writes the changes
 *   npx tsx --env-file=.env scripts/migrate-media-urls.ts --revert FILE   puts the old values back from a backup file
 *   --map PATH     the CSV from the backup dashboard's "Old → new URL list" (default: scripts/media-map.csv)
 *
 * - The CSV has the columns resource_type, public_id, path, bytes, cloudinary_url, new_url.
 * - Every text, list and JSON column of every table is searched (products, galleries, categories, homepage settings,
 *   gifts, order and vault copies of a photo, ...).
 * - It never guesses: an address that is not in the CSV is left as it is and listed in scripts/media-unmapped.csv.
 * - --apply first writes the old value of every field it will change to scripts/media-migration-<time>.jsonl.
 * - Running it twice changes nothing: rewritten addresses no longer look like Cloudinary ones.
 */
import fs from 'fs';
import path from 'path';
import { Prisma } from '@prisma/client';
import prisma from '../src/lib/db';

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const revertIdx = args.indexOf('--revert');
const mapIdx = args.indexOf('--map');
const MAP_FILE = mapIdx >= 0 ? args[mapIdx + 1] : path.join(__dirname, 'media-map.csv');
const BATCH = 500;

// ───────────────────────────── CSV ─────────────────────────────

/** Quoted CSV (fields in "…" may hold commas, quotes as "" and line breaks). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

export function loadMap(file: string): Map<string, string> {
  const rows = parseCsv(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const head = rows[0].map((h) => h.trim());
  const col = (name: string) => head.indexOf(name);
  const [iType, iId, iPath, iNew] = [col('resource_type'), col('public_id'), col('path'), col('new_url')];
  if ([iType, iId, iNew].some((i) => i < 0)) throw new Error(`${file}: expected the columns resource_type, public_id, path, bytes, cloudinary_url, new_url`);
  const map = new Map<string, string>();
  for (const r of rows.slice(1)) {
    const [type, id, newUrl] = [r[iType], r[iId], r[iNew]];
    if (!id || !newUrl) continue;
    map.set(`${type}/${id}`, newUrl);
    if (!map.has(id)) map.set(id, newUrl);
    if (iPath >= 0 && r[iPath]) map.set(`${type}/${r[iPath]}`, newUrl); // raw files keep their extension in the id
  }
  return map;
}

// ───────────────────────────── finding and replacing addresses ─────────────────────────────

// https://res.cloudinary.com/<cloud>/<image|video|raw>/upload/[<transformations>/][v<digits>/]<public_id>[.<ext>]
const CLOUDINARY_URL = /https:\/\/res\.cloudinary\.com\/[^/\s"'\\)<>]+\/(image|video|raw)\/upload\/([^\s"'\\)<>?]+)/g;

function lookup(map: Map<string, string>, type: string, tail: string): string | undefined {
  let segments = tail.split('/');
  const v = segments.findIndex((s) => /^v\d+$/.test(s));
  if (v >= 0) segments = segments.slice(v + 1);
  else while (segments.length > 1 && (segments[0].includes(',') || /^[a-z]{1,3}_[^/]+$/.test(segments[0]))) segments = segments.slice(1);
  let id: string;
  try {
    id = segments.map(decodeURIComponent).join('/');
  } catch {
    return undefined;
  }
  const withoutExt = id.replace(/\.[A-Za-z0-9]{1,5}$/, '');
  for (const candidate of [withoutExt, id]) {
    const hit = map.get(`${type}/${candidate}`) ?? map.get(candidate);
    if (hit) return hit;
  }
  return undefined;
}

export interface Ctx {
  map: Map<string, string>;
  replaced: number;
  unmapped: Map<string, string>; // address -> where it was found
  where: string;
}

export function rewriteString(s: string, ctx: Ctx): string {
  return s.replace(CLOUDINARY_URL, (url, type: string, tail: string) => {
    const hit = lookup(ctx.map, type, tail);
    if (hit) {
      ctx.replaced++;
      return hit;
    }
    if (!ctx.unmapped.has(url)) ctx.unmapped.set(url, ctx.where);
    return url;
  });
}

function rewrite(value: unknown, ctx: Ctx): unknown {
  if (typeof value === 'string') return rewriteString(value, ctx);
  if (Array.isArray(value)) return value.map((v) => rewrite(v, ctx));
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rewrite(v, ctx)]));
  }
  return value;
}

// ───────────────────────────── database ─────────────────────────────

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Every table with at least one text or JSON column, and its id column. */
function targets() {
  const out: { model: string; delegate: string; idField: string; fields: string[] }[] = [];
  for (const m of Prisma.dmmf.datamodel.models) {
    const idField = m.fields.find((f) => f.isId)?.name;
    const fields = m.fields.filter((f) => f.kind === 'scalar' && ['String', 'Json'].includes(f.type) && !f.isId).map((f) => f.name);
    if (!idField) {
      if (fields.length) console.warn(`skipped ${m.name}: no single id column`);
      continue;
    }
    if (fields.length) out.push({ model: m.name, delegate: lowerFirst(m.name), idField, fields });
  }
  return out;
}

async function revert(file: string) {
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as { model: string; id: string; idField: string; field: string; old: unknown });
  console.log(`restoring ${lines.length} fields from ${file}`);
  for (let i = 0; i < lines.length; i += BATCH) {
    await prisma.$transaction(
      lines.slice(i, i + BATCH).map((l) =>
        (prisma as any)[lowerFirst(l.model)].update({ where: { [l.idField]: l.id }, data: { [l.field]: l.old === null ? Prisma.JsonNull : l.old } })
      )
    );
  }
  console.log('done');
}

async function main() {
  if (revertIdx >= 0) return revert(args[revertIdx + 1]);

  const map = loadMap(MAP_FILE);
  console.log(`${APPLY ? 'APPLY' : 'DRY RUN'}: ${map.size} addresses in ${MAP_FILE}`);

  const ctx: Ctx = { map, replaced: 0, unmapped: new Map(), where: '' };
  const changes: { model: string; delegate: string; idField: string; id: string; data: Record<string, unknown>; old: Record<string, unknown> }[] = [];
  const perColumn = new Map<string, number>();
  const samples: string[] = [];

  for (const t of targets()) {
    const rows: any[] = await (prisma as any)[t.delegate].findMany({ select: Object.fromEntries([[t.idField, true], ...t.fields.map((f) => [f, true])]) });
    for (const row of rows) {
      const data: Record<string, unknown> = {};
      const old: Record<string, unknown> = {};
      for (const f of t.fields) {
        if (row[f] === null || row[f] === undefined) continue;
        ctx.where = `${t.model}.${f} (${row[t.idField]})`;
        const before = ctx.replaced;
        const next = rewrite(row[f], ctx);
        if (ctx.replaced !== before) {
          data[f] = next;
          old[f] = row[f];
          perColumn.set(`${t.model}.${f}`, (perColumn.get(`${t.model}.${f}`) ?? 0) + (ctx.replaced - before));
          if (samples.length < 10) samples.push(`${t.model}.${f}\n    before: ${JSON.stringify(row[f]).slice(0, 150)}\n    after:  ${JSON.stringify(next).slice(0, 150)}`);
        }
      }
      if (Object.keys(data).length) changes.push({ model: t.model, delegate: t.delegate, idField: t.idField, id: row[t.idField], data, old });
    }
  }

  console.log(`\naddresses to rewrite: ${ctx.replaced}, in ${changes.length} rows`);
  for (const [k, n] of [...perColumn.entries()].sort()) console.log(`  ${k}: ${n}`);
  if (samples.length) console.log(`\nsamples:\n  ${samples.join('\n  ')}`);

  // Unmapped addresses are never guessed: they stay as they are
  const unmappedFile = path.join(__dirname, 'media-unmapped.csv');
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  fs.writeFileSync(unmappedFile, ['cloudinary_url,found_in', ...[...ctx.unmapped].map(([u, w]) => `${q(u)},${q(w)}`)].join('\n') + '\n');
  console.log(`\nnot in the CSV (left unchanged): ${ctx.unmapped.size}${ctx.unmapped.size ? `  → ${unmappedFile}` : ''}`);

  if (!APPLY) {
    console.log('\ndry run: nothing was changed. Add --apply to write the changes.');
    return;
  }
  if (changes.length === 0) {
    console.log('nothing to change');
    return;
  }

  // The old value of every field that will change, so it can be put back with --revert
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = path.join(__dirname, `media-migration-${stamp}.jsonl`);
  fs.writeFileSync(
    backup,
    changes.flatMap((c) => Object.entries(c.old).map(([field, old]) => JSON.stringify({ model: c.model, idField: c.idField, id: c.id, field, old }))).join('\n') + '\n'
  );
  console.log(`backup of the old values: ${backup}`);

  for (let i = 0; i < changes.length; i += BATCH) {
    await prisma.$transaction(changes.slice(i, i + BATCH).map((c) => (prisma as any)[c.delegate].update({ where: { [c.idField]: c.id }, data: c.data })));
    console.log(`written ${Math.min(i + BATCH, changes.length)}/${changes.length} rows`);
  }
  console.log('APPLIED');
}

// run only when started directly (so the helpers above can be tested)
if (process.argv[1]?.replace(/\\/g, '/').endsWith('migrate-media-urls.ts')) {
  main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
}
