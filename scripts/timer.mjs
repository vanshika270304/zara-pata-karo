// Asks the database to open the app's /api/cron once a minute, so automatic calls go out with every screen closed.
// Run by go-live.mjs. "node scripts/timer.mjs off" removes the timer.
import postgres from "postgres";

const url = (process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL || "").split("?")[0];
const { TIMER_URL, TIMER_SECRET } = process.env;
const sql = postgres(url, { max: 1, ssl: "require", connect_timeout: 15, onnotice() {} });
const NAME = process.env.TIMER_NAME || "zara-pata-karo";
try {
  await sql`create extension if not exists pg_cron`;
  await sql`create extension if not exists pg_net`;
  await sql`select cron.unschedule(jobid) from cron.job where jobname = ${NAME}`;
  if (process.argv[2] !== "off") {
    if (!/^https:\/\/[a-z0-9./-]+$/.test(TIMER_URL) || !/^[a-f0-9]{48}$/.test(TIMER_SECRET)) throw new Error("Timer address or secret is missing");
    const job = `select net.http_get(url := '${TIMER_URL}', headers := '{"Authorization": "Bearer ${TIMER_SECRET}"}'::jsonb, timeout_milliseconds := 30000)`;
    await sql`select cron.schedule(${NAME}, '* * * * *', ${job})`;
  }
  console.log("timers:", (await sql`select count(*)::int n from cron.job`)[0].n);
} finally { await sql.end({ timeout: 5 }); }
