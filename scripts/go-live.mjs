// Turns on real calls on the Vercel link: npm run go-live
// Sends the calling key from .env.local and a new PIN to Vercel, and deploys. The app then starts its own every-minute timer (lib/timer.ts).
// Nothing secret is printed or written to a file.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";

const URL_ = "https://zara-pata-karo.vercel.app";
const PROJECT = "zara-pata-karo";
const env = process.env;

function run(args, { input } = {}) {
  return new Promise((ok, no) => {
    // One fixed string: every part is written in this file, never typed by anyone.
    const p = spawn(`vercel ${args}`, { shell: true, stdio: "pipe" });
    let out = "";
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d));
    p.stdin.end(input ?? "");
    p.on("error", no);
    p.on("close", (code) => (code === 0 ? ok(out) : no(new Error(`"vercel ${args.split(" ").slice(0, 3).join(" ")}" did not work. Nothing else was changed after this step.`))));
  });
}

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();
let hidden = false;
const write = rl._writeToOutput?.bind(rl);
rl._writeToOutput = (s) => { if (!hidden) write?.(s); else if (/[\r\n]/.test(s)) process.stdout.write("\n"); };
async function ask(q, secret) {
  process.stdout.write(q);
  hidden = !!secret;
  const { value, done } = await lines.next();
  hidden = false;
  if (done) throw new Error("Stopped.");
  return value.trim();
}

try {
  for (const k of ["HALLOO_API_KEY", "HALLOO_TRIGGER_PATH", "HALLOO_WORKFLOW_ID"]) if (!env[k]?.trim()) throw new Error(`${k} is missing in .env.local`);
  if (!(await run("project inspect --non-interactive")).includes(`/${PROJECT}`)) throw new Error(`This folder is not connected to the Vercel project ${PROJECT}.`);

  console.log("\nThis turns on REAL calls on the link. They use your Halloo credits.\n");
  let pin = "";
  while (!pin) {
    const a = await ask("Choose a new PIN, 6 or more digits (it stays hidden): ", true);
    if (!/^\d{6,12}$/.test(a)) console.log("Only digits, 6 to 12 of them.");
    else if (a === env.APP_PIN?.trim()) console.log("That is your old PIN, which is easy to guess. Choose another.");
    else if (/^(\d)\1+$/.test(a) || "01234567890123456789".includes(a) || "98765432109876543210".includes(a)) console.log("That one is too easy to guess.");
    else if ((await ask("Type it once more: ", true)) !== a) console.log("They did not match. Start again.");
    else pin = a;
  }
  const open = /^y/i.test(await ask("Can anyone with the link call without a PIN? Limit: 5 calls a day each, 25 a day for everyone (y/n): "));
  rl.close();

  const timer = randomBytes(24).toString("hex");
  const secret = { HALLOO_API_KEY: env.HALLOO_API_KEY.trim(), APP_PIN: pin, CRON_SECRET: timer };
  const plain = {
    HALLOO_TRIGGER_PATH: env.HALLOO_TRIGGER_PATH.trim(), HALLOO_WORKFLOW_ID: env.HALLOO_WORKFLOW_ID.trim(),
    MAX_CALLS_PER_DAY: env.MAX_CALLS_PER_DAY?.trim() || "40", RETRY_SECONDS: env.RETRY_SECONDS?.trim() || "180",
    OPEN_ACCESS: open ? "1" : "0", CALL_PROVIDER: "halloo", // last, so real calls switch on only when the rest is there
  };
  console.log("\n1 of 3  Saving the settings in Vercel");
  for (const [k, v] of Object.entries(secret)) await run(`env add ${k} production --force --sensitive --yes`, { input: v });
  for (const [k, v] of Object.entries(plain)) await run(`env add ${k} production --force --no-sensitive --yes`, { input: v });

  console.log("2 of 3  Putting the app online (about a minute)");
  await run("deploy --prod --yes --non-interactive");
  // The link can answer from the old version for a few seconds after a deploy.
  let s = {};
  for (const end = Date.now() + 90_000; Date.now() < end; await new Promise((r) => setTimeout(r, 1500))) {
    s = await fetch(`${URL_}/api/state`, { method: "POST", body: "{}" }).then((r) => r.json()).catch(() => ({}));
    if (s.mode === "halloo" && !s.missing?.length) break;
  }
  if (s.mode !== "halloo" || s.missing?.length) throw new Error(`The link is not ready for real calls yet. Still missing: ${s.missing?.join(", ") || "unknown"}`);

  console.log("3 of 3  Checking the timer for automatic calls");
  const c = await fetch(`${URL_}/api/cron`, { headers: { Authorization: `Bearer ${timer}` } });
  if (!c.ok) throw new Error("Calls work, but the timer was refused. Automatic calls need the app open for now.");

  console.log(`\nDone. Real calls are on: ${URL_}\nYour own list: ${URL_}/#/pin${open ? "\nEveryone else gets a private list, without a PIN." : ""}\n`);
} catch (e) {
  console.log(`\nStopped: ${e.message}\n`);
  process.exitCode = 1;
} finally { rl.close(); }
