// Runs the production build in real-call mode against a stand-in Halloo on this laptop.
// No phone rings and nothing leaves the machine. Run "npm run build:test" first, or use "npm run test:live".
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";

const PORT = 3211, FAKE = 3212;
const KEY = `test-${randomBytes(6).toString("hex")}`, PIN = String(100000 + (randomBytes(3).readUIntBE(0, 3) % 900000)), CRON = randomBytes(12).toString("hex");
const started = [];
const run = (gathered, over = {}) => ({ is_completed: true, gathered_context: gathered, cost_info: { call_duration_seconds: 21 }, ...over });
let reply = () => run({}, { is_completed: false });
let refuse = 0;

const fake = createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d)).on("end", () => {
    const send = (c, o) => { res.writeHead(c, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.headers["x-api-key"] !== KEY) return send(401, { detail: "bad key" });
    if (req.method === "POST" && req.url === "/api/v1/public/agent/zara-pata-karo") {
      if (refuse) return send(refuse, { detail: "no" });
      started.push(JSON.parse(body));
      return send(200, { status: "success", workflow_run_id: started.length, workflow_run_name: "t" });
    }
    const m = req.url.match(/^\/api\/v1\/workflow\/147\/runs\/(\d+)$/);
    if (m) return send(200, { ...reply(), id: Number(m[1]), initial_context: started[m[1] - 1].initial_context });
    send(404, {});
  });
}).listen(FAKE, "127.0.0.1");

const boot = (port, env) => spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
  stdio: ["ignore", "pipe", "pipe"],
  env: {
    ...process.env, NEXT_DIST: ".next-build", PGLITE_DIR: "memory://live", DATABASE_URL: "", CALL_PROVIDER: "halloo", HALLOO_BASE_URL: `http://127.0.0.1:${FAKE}`,
    HALLOO_API_KEY: KEY, HALLOO_TRIGGER_PATH: "zara-pata-karo", HALLOO_WORKFLOW_ID: "147", APP_PIN: PIN, CRON_SECRET: CRON, RETRY_SECONDS: "1", OPEN_ACCESS: "", ...env,
  },
});
const apps = [boot(PORT, {}), boot(PORT + 2, { OPEN_ACCESS: "1", GUEST_HOURS: "0-24", PGLITE_DIR: "memory://guests" })];
let log = "";
for (const a of apps) { a.stdout.on("data", (d) => (log += d)); a.stderr.on("data", (d) => (log += d)); }

const url = (p) => `http://127.0.0.1:${PORT}/api${p}`;
let cookie = "";
const call = async (p, body, method = "POST", headers = {}) => {
  const r = await fetch(url(p), { method, headers: { "Content-Type": "application/json", cookie, ...headers }, body: method === "GET" ? undefined : JSON.stringify(body ?? {}) });
  return { status: r.status, body: await r.json().catch(() => ({})), set: r.headers.get("set-cookie") };
};
const until = async (what, fn, ms = 30_000) => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Error(`Timed out: ${what}\n${log.slice(-1500)}`);
    await new Promise((r) => setTimeout(r, 200));
  }
};
const person = async (id) => (await call("/state", { personId: id })).body;
const ok = (m) => console.log("ok  ", m);

try {
  const first = await until("server start", () => call("/state"));
  assert.equal(first.body.locked, true);
  assert.equal(first.body.people, undefined);
  for (const [p, m] of [["/people", "POST"], ["/people/x", "GET"], ["/people/x", "DELETE"], ["/people/x/call", "POST"], ["/push", "POST"]])
    assert.equal((await call(p, {}, m)).status, 401, `${m} ${p}`);
  ok("everything is locked without the PIN");

  assert.equal((await call("/login", { pin: "000000" })).status, 401);
  const login = await call("/login", { pin: PIN });
  cookie = login.set.split(";")[0];
  assert.ok(/HttpOnly/i.test(login.set) && !cookie.includes(PIN));
  ok("PIN opens the app");

  assert.equal((await call("/cron", {}, "GET")).status, 401);
  assert.equal((await call("/cron", {}, "GET", { authorization: `Bearer ${CRON}` })).status, 200);
  ok("the timer address needs its secret");

  const { body: { id } } = await call("/people", { name: "Prakash ji", phone: "9000000001", asker: "Bhaiya", kind: "mill", questions: ["मिल ठीक चल रही है ना?", "कितने पीस बने?"], schedule: { type: "tap" } });
  assert.ok(id);

  const taps = await Promise.all(Array.from({ length: 6 }, () => call(`/people/${id}/call`)));
  assert.equal(taps.filter((t) => t.status === 200).length, 1);
  assert.equal(started.length, 1);
  const sent = started[0];
  assert.equal(sent.phone_number, "+919000000001");
  assert.match(sent.initial_context.opening_line, /प्रकाश जी.*भैया.*AI.*मिल ठीक/);
  assert.match(sent.initial_context.questions, /2\. कितने/);
  assert.equal(sent.model_overrides, undefined); // the agent's own voice and model are used
  ok("six quick taps place one call, with the right words");

  assert.ok((await person(id)).people[0].active);
  reply = () => run({ call_disposition: "done" });
  await until("writing stage", async () => (await person(id)).people[0].active?.stage === "writing");
  reply = () => run({ call_disposition: "done", extracted_variables: { answer_1: "haan theek", answer_2: "350", clear_answer: true, summary_line: "350 piece", mill_running: "yes", pieces_total: 350, pieces_this_hour: -1, safety_issue: false, has_problem: false } });
  let p = await until("result", async () => { const x = (await person(id)).people[0]; return x.last && !x.active && x; });
  assert.deepEqual([p.last.result.headline, p.last.result.severity], ["350 piece, mill chal rahi hai", "ok"]);
  assert.ok(!JSON.stringify(await person(id)).includes("9000000001"));
  ok("the answer reaches the screen, the full number does not");

  await call(`/people/${id}/call`);
  assert.match(started[1].initial_context.special_rules, /350/);
  reply = () => run({ call_disposition: "no-answer" }, { cost_info: { call_duration_seconds: 0 } });
  await until("retry placed", async () => { await person(id); return started.length === 3; });
  await until("second miss", async () => { const x = (await person(id)).people[0]; return !x.active && x.last.attempt === 2; });
  for (let i = 0; i < 12; i++) { await person(id); await new Promise((r) => setTimeout(r, 250)); }
  assert.equal(started.length, 3);
  ok("nobody picks up: exactly one more try");

  reply = () => run({ call_disposition: "emergency", extracted_variables: { answer_1: "", their_words: "haath jal gaya", clear_answer: false } });
  await call(`/people/${id}/call`);
  p = await until("emergency", async () => { const x = (await person(id)).people[0]; return !x.active && x.last.result && x.last.result.severity === "emergency" && x; });
  ok("an injury is flagged");

  const at = Date.now() + 2500;
  const once = (await call("/people", { name: "Ramesh", phone: "9000000002", questions: ["माल कितने बजे आएगा?"], schedule: { type: "once", atMs: at } })).body.id;
  reply = () => run({ call_disposition: "done", extracted_variables: { answer_1: "5 baje", clear_answer: true, summary_line: "5 baje aa jayega" } });
  const n = started.length;
  // Only the timer runs here, as if every screen were closed, and several timers fire together.
  await until("scheduled call", async () => {
    await Promise.all([1, 2, 3].map(() => call("/cron", {}, "GET", { authorization: `Bearer ${CRON}` })));
    return started.length > n;
  });
  const r = await until("scheduled answer", async () => { const x = (await person(once)).people.find((y) => y.id === once); return x.last?.result && x; });
  assert.equal(r.last.source, "schedule");
  assert.equal(started.length, n + 1);
  assert.ok(Date.now() >= at);
  ok("a scheduled call goes out once with every screen closed");

  refuse = 402;
  await call(`/people/${once}/call`);
  p = (await person(once)).people.find((y) => y.id === once);
  assert.equal(p.last.status, "failed");
  assert.match(p.last.error, /402/);
  ok("a refused call says so");

  // The public version: no PIN, no sign-up, every phone with its own private list.
  const phone = () => {
    let c = "";
    return async (p, body, method = "POST") => {
      const r = await fetch(`http://127.0.0.1:${PORT + 2}/api${p}`, { method, headers: { "Content-Type": "application/json", cookie: c }, body: method === "GET" ? undefined : JSON.stringify(body ?? {}) });
      for (const s of r.headers.getSetCookie()) c = s.split(";")[0];
      return { status: r.status, body: await r.json().catch(() => ({})) };
    };
  };
  refuse = 0; reply = () => run({ call_disposition: "done", extracted_variables: { answer_1: "5 baje", clear_answer: true, summary_line: "5 baje aayega" } });
  const a = phone(), b = phone();
  const open = await until("open server", () => a("/state"));
  assert.deepEqual([open.body.locked, open.body.guest, open.body.people.length], [false, true, 0]);
  const quick = (n) => ({ phone: n, asker: "Asha", questions: ["आज माल कितने बजे तक आएगा?"] });
  const mine = (await a("/people", quick("9000000011"))).body.id;
  assert.ok(mine);
  assert.equal((await a(`/people/${mine}/call`)).status, 200);
  assert.match(started.at(-1).initial_context.opening_line, /^नमस्ते जी, ये .+ की तरफ़ से AI/);
  const answered = await until("guest answer", async () => { const x = (await a("/state")).body.people[0]; return x.last && !x.active && x; });
  assert.equal(answered.last.result.headline, "5 baje aayega");
  ok("a new phone goes from nothing to an answer with only a number");

  await b("/state");
  const spy = (await b("/state", { personId: mine })).body;
  assert.deepEqual([spy.people, spy.recent, spy.history.calls], [[], [], []]);
  for (const [p, m] of [[`/people/${mine}`, "GET"], [`/people/${mine}`, "PUT"], [`/people/${mine}`, "PATCH"]]) assert.equal((await b(p, quick("9000000012"), m)).status, 404);
  assert.equal((await b(`/people/${mine}/call`)).status, 400);
  await b(`/people/${mine}`, {}, "DELETE");
  assert.equal((await a("/state")).body.people.length, 1);
  ok("one phone cannot see, change, call or delete another's people");

  let sentNow = started.length, stopped;
  for (let i = 0; i < 8 && !stopped; i++) {
    const { id: x } = (await a("/people", quick(`90000001${10 + i}`))).body;
    const r = await a(`/people/${x}/call`);
    if (r.status !== 200) stopped = r.body.error;
    await a(`/people/${x}`, {}, "DELETE"); // deleting must not give calls back
  }
  assert.equal(started.length - sentNow, 4);
  assert.match(stopped, /5 free call/);
  sentNow = started.length;
  for (let i = 0; i < 4; i++) { const g = phone(); const { id: x } = (await g("/people", quick("9000000099"))).body; await g(`/people/${x}/call`); }
  assert.equal(started.length - sentNow, 3);
  ok("five calls a day per phone, three a day to any one number");
  assert.ok(!log.includes(KEY) && !log.includes(PIN));
  console.log("\nAll live-mode checks passed");
} catch (e) {
  console.error("\nFAILED", e);
  process.exitCode = 1;
} finally {
  for (const a of apps) a.kill(); fake.close(); fake.closeAllConnections();
}
