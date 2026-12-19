import { mkdirSync } from "node:fs";
import { databaseUrl } from "./config.ts";
import { ensureTimer } from "./timer.ts";

type Row = Record<string, any>;
export interface Db { q<T = Row>(text: string, params?: unknown[]): Promise<T[]> }

// Times are epoch milliseconds in double precision: both drivers return plain numbers for it.
// The two unique indexes are what make a double call impossible, even with several timers running.
const SCHEMA = [
  `create table if not exists people (
    id text primary key, name text not null, phone text not null, role text not null default '',
    asker text not null default '', kind text not null default 'general', questions jsonb not null,
    schedule jsonb not null, schedule_on boolean not null default true,
    schedule_set_at double precision not null, created_at double precision not null)`,
  `create table if not exists calls (
    id text primary key, person_id text not null references people(id) on delete cascade,
    source text not null, slot_key text, slot_at double precision, attempt integer not null default 1,
    status text not null, provider text not null, provider_id text, stage text,
    run_at double precision, created_at double precision not null, started_at double precision,
    finalizing_at double precision, finished_at double precision, error text, result jsonb)`,
  `create unique index if not exists calls_slot on calls (slot_key)`,
  `create unique index if not exists calls_one_active on calls (person_id) where status in ('starting','calling')`,
  `create index if not exists calls_recent on calls (person_id, created_at desc)`,
  `alter table people add column if not exists owner text not null default 'owner'`,
  `create index if not exists people_owner on people (owner)`,
  // Every number dialled. Kept apart from "calls" so deleting a person never resets the daily limits.
  `create table if not exists dials (call_id text primary key, owner text not null, number_key text not null, at double precision not null)`,
  `create index if not exists dials_at on dials (at)`,
  `create table if not exists meta (key text primary key, value jsonb not null)`,
  `create table if not exists push_subs (endpoint text primary key, sub jsonb not null, created_at double precision not null)`,
  `alter table push_subs add column if not exists owner text not null default 'owner'`,
  // On Supabase, public tables are readable through its web API unless this is on.
  `alter table people enable row level security`,
  `alter table calls enable row level security`,
  `alter table meta enable row level security`,
  `alter table push_subs enable row level security`,
  `alter table dials enable row level security`,
];

async function open(): Promise<Db> {
  const url = databaseUrl();
  let db: Db;
  if (url) {
    const { default: postgres } = await import("postgres");
    const local = /@(localhost|127\.0\.0\.1)/.test(url);
    // max_pipeline: Supabase's transaction pooler never answers when several queries share a connection at once.
    const sql = postgres(url, { prepare: false, max: 5, max_pipeline: 1, idle_timeout: 20, ssl: local ? false : "require", onnotice() {} });
    db = { q: async (t, p = []) => (await sql.unsafe(t, p as any[])) as any };
  } else {
    if (process.env.VERCEL) throw new Error("DATABASE_URL is not set");
    const { PGlite } = await import("@electric-sql/pglite");
    const dir = process.env.PGLITE_DIR || ".data/pg";
    if (!dir.startsWith("memory:")) mkdirSync(dir, { recursive: true });
    const pg = await PGlite.create(dir);
    db = { q: async (t, p = []) => (await pg.query(t, p as any[])).rows as any };
  }
  for (const s of SCHEMA) await db.q(s);
  await ensureTimer(db);
  return db;
}

const g = globalThis as unknown as { __zpkDb?: Promise<Db> };
export function getDb(): Promise<Db> {
  if (!g.__zpkDb) {
    g.__zpkDb = open();
    g.__zpkDb.catch(() => { g.__zpkDb = undefined; });
  }
  return g.__zpkDb;
}
export const json = (v: unknown) => JSON.stringify(v);

export async function metaGet<T>(key: string): Promise<T | null> {
  const r = await (await getDb()).q<{ value: T }>("select value from meta where key=$1", [key]);
  return r[0]?.value ?? null;
}
export async function metaSet(key: string, value: unknown) {
  await (await getDb()).q(
    "insert into meta (key,value) values ($1,$2::text::jsonb) on conflict (key) do update set value=excluded.value",
    [key, json(value)],
  );
}
