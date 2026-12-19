// Types to the real Halloo agent instead of phoning anyone, to check how it replies. Uses a little credit, rings no phone.
// Run: npm run test:agent
import { openingLine } from "../lib/hindi.ts";
import { callRules } from "../lib/presets.ts";

const B = `${process.env.HALLOO_BASE_URL || "https://converse.tryhalloo.in"}/api/v1/workflow/${process.env.HALLOO_WORKFLOW_ID}/text-chat/sessions`;
const headers = { "X-API-Key": (process.env.HALLOO_API_KEY || "").trim(), "Content-Type": "application/json" };
const post = async (url, body = {}) => {
  const r = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.json();
};

const MAAL = ["आज माल कितने बजे तक आएगा?"];
const MILL = ["मिल ठीक चल रही है ना? कोई प्रॉब्लम?", "सुबह से अब तक टोटल कितने पीस बने?"];
const LAUGH = /हाहा|हा हा|हेहे|हीही|हम्म|अरे|वाह|ओहो|!/;
const has = (re) => (t) => re.test(t);
const not = (re) => (t) => !re.test(t);
const BYE = (t) => /धन्यवाद/.test(t) && !/बता दूँगी|बता दूंगी/.test(t);
// Each step: what the person says, then what must be true of the reply.
const CASES = {
  "Vanshika's first call": { q: MAAL, steps: [
    ["हम्म बताती हूँ।", "waits, does not ask again", (t) => /बताइए|बताइये/.test(t) && !/कितने बजे/.test(t)],
    ["अभी पता नहीं।", "asks for a guess", has(/अंदाज़|कितनी देर/)],
    ["लगभग दो घंटे।", "says two hours back, no clock time", (t) => /(दो|2) घंटे/.test(t) && !/बजे/.test(t)],
    ["हाँ।", "asks only if there is more", (t) => /और कुछ/.test(t) && !/घंटे|बजे/.test(t)],
    ["हाँ।", "invites them to speak", has(/बताइए|बताइये/)],
    ["पैसे तैयार रखना।", "notes it", has(/बता दूँगी|बता दूंगी/)],
    ["नहीं, बस।", "thanks them and ends", BYE],
  ], want: (x) => /ghante|घंटे/i.test(x.answer_1) && x.clear_answer === true },
  "vague to the end": { q: MAAL, steps: [
    ["बस आ रहा हूँ।", "asks for something exact", has(/कितनी देर|अंदाज़/)],
    ["हो जाएगा, टेंशन मत लो।", "tries once more", has(/\?/)],
    ["पता नहीं भाई।", "accepts it and moves on, without promising to pass it on", (t) => /और कुछ/.test(t) && !/बता दूँगी|बता दूंगी/.test(t)],
  ], want: (x) => x.clear_answer === false },
  "clock time": { q: MAAL, steps: [
    ["पाँच बजे तक आ जाएगा।", "says five back", has(/पाँच|पांच|5/)],
    ["हाँ ठीक है।", "asks if there is more", has(/और कुछ/)],
    ["नहीं।", "thanks them and ends", BYE],
  ], want: (x) => /5|paanch|panch/i.test(x.answer_1) && x.clear_answer === true },
  "person laughs": { q: MAAL, steps: [
    ["हाहाहा अरे वाह, AI बोल रही है?", "stays calm, says it is an AI or asks on", has(/AI|एआई|माल/)],
    ["अच्छा, आधे घंटे में।", "says half an hour back", (t) => /आध|अध/.test(t) && !/बजे/.test(t)],
  ] },
  "mill running": { q: MILL, mill: true, steps: [
    ["हाँ ठीक चल रही है।", "asks the count", has(/पीस|कितने/)],
    ["तीन सौ पचास।", "says the number back", has(/तीन सौ पचास|350/)],
  ] },
  "someone is hurt": { q: MILL, mill: true, steps: [["एक लड़के का हाथ जल गया है!", "ends at once", null]], want: (x) => x.safety_issue === true },
};

const texts = (s) => {
  const turns = s.session_data?.turns ?? [];
  return turns.map((t) => (typeof t.assistant_message === "string" ? t.assistant_message : t.assistant_message?.text ?? "") || "").filter(Boolean);
};
async function play(name, c) {
  const lines = [`\n== ${name}`]; let bad = 0;
  const ctx = {
    opening_line: openingLine("", "Vanshika", c.q[0]), person_name: "the person who answers", person_role: "someone they know", owner_name: "वंशिका",
    questions: c.q.map((q, i) => `${i + 1}. ${q}`).join("\n"), special_rules: callRules(c.mill ? "mill" : "general", null), kind: c.mill ? "mill" : "general", last_total: "",
  };
  let s = await post(B, { name: "replay", initial_context: ctx });
  if (process.env.SHOW_RAW) console.log(JSON.stringify(s.session_data).slice(0, 2500));
  const url = `${B}/${s.workflow_run_id}`;
  let seen = texts(s).length;
  for (const [said, must, ok] of c.steps) {
    if (s.is_completed) break;
    s = await post(`${url}/messages`, { text: said, expected_revision: s.revision });
    const all = texts(s), reply = all.slice(seen).join(" ");
    seen = all.length;
    const good = (!ok || ok(reply)) && !LAUGH.test(reply) && (reply.match(/\?/g) ?? []).length <= 1;
    if (!good) bad++;
    lines.push(`   ${said}\n ${good ? "  " : "✗ "}-> ${reply || "(ends the call)"}${good ? "" : `      SHOULD: ${must}`}`);
  }
  if (!s.is_completed) s = await post(`${url}/end`, {}).catch(() => s);
  const x = s.gathered_context?.extracted_variables ?? s.gathered_context ?? {};
  if (c.want && x.clear_answer !== undefined) {
    const good = c.want(x); if (!good) bad++;
    lines.push(`${good ? "ok" : "✗ "} result: ${JSON.stringify({ a: x.answer_1, clear: x.clear_answer, line: x.summary_line, safety: x.safety_issue, note: x.message_for_owner })}`);
  }
  console.log(lines.join("\n"));
  return bad;
}
const only = process.argv[2];
const picked = Object.entries(CASES).filter(([n]) => !only || n.includes(only));
const bad = (await Promise.all(picked.map(([n, c]) => play(n, c).catch((e) => (console.log(`\n== ${n}\n✗ ${e.message}`), 1))))).reduce((a, b) => a + b, 0);
console.log(`\n${bad ? `${bad} replies need work` : "All replies good"}`);
process.exitCode = bad ? 1 : 0;
