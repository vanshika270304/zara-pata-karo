import type { Db } from "./db.ts";

const NAME = "zara-pata-karo";

/**
 * On Vercel the database opens /api/cron once a minute, so automatic calls go out with every screen closed.
 * The live app sets this up itself when it starts, and again if the secret ever changes.
 */
export async function ensureTimer(db: Db) {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ?? "";
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  if (process.env.VERCEL_ENV !== "production" || !/^[\w.-]+$/.test(host) || !/^[\w-]{16,}$/.test(secret)) return;
  const job = `select net.http_get(url := 'https://${host}/api/cron', headers := '{"Authorization": "Bearer ${secret}"}'::jsonb, timeout_milliseconds := 30000)`;
  try {
    const now = await db.q<{ command: string }>("select command from cron.job where jobname=$1 and active", [NAME]).catch(() => []);
    if (now[0]?.command === job) return;
    await db.q("create extension if not exists pg_cron");
    await db.q("create extension if not exists pg_net");
    await db.q("select cron.schedule($1::text, '* * * * *'::text, $2::text)", [NAME, job]);
  } catch (e) {
    // Never stops the app: schedules still run while a screen is open. The message can hold the secret, so only its code is logged.
    console.error("timer not set", (e as { code?: string }).code ?? "");
  }
}
