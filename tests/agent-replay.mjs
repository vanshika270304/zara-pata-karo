// Types to the real Halloo agent instead of phoning anyone, to check how it replies. Uses a little credit, rings no phone.
// Run: npm run test:agent
import { openingLine } from "../lib/hindi.ts";
import { speakable } from "../lib/hinglish.ts";
import { callRules } from "../lib/presets.ts";

const B = `${process.env.HALLOO_BASE_URL || "https://converse.tryhalloo.in"}/api/v1/workflow/${process.env.HALLOO_WORKFLOW_ID}/text-chat/sessions`;
const headers = { "X-API-Key": (process.env.HALLOO_API_KEY || "").trim(), "Content-Type": "application/json" };
const post = async (url, body = {}) => {
  const r = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.json();
};

const MAAL = ["आज माल कितने बजे तक आएगा?"];
const MILL = ["मिल ठीक चल रही है ना?", "सुबह से अब तक टोटल कितने पीस बने?"];
const LAUGH = /हाहा|हा हा|हेहे|हीही|हम्म|वाह|ओहो|!/;
const has = (re) => (t) => re.test(t);
const not = (re) => (t) => !re.test(t);
const BYE = (t) => /धन्यवाद/.test(t) && !/बता दूँगी|बता दूंगी|नमस्ते/.test(t);
const GOODBYE = /धन्यवाद|बाद में बात कर/;
const asks = (re) => (t) => re.test(t) && /\?/.test(t) && !GOODBYE.test(t); // stays on the call and comes back to the question
const WORK = ["काम हो गया क्या?", "Aur kaise ho?"];
const M = /माल|कब|बजे|देर|आएगा|आज/;
// Each step: what the person says, then what must be true of the reply.
const CASES = {
  "Vanshika's first call": { q: MAAL, steps: [
    ["हम्म बताती हूँ।", "waits, does not ask again", (t) => /बताइए|बताइये/.test(t) && !/कितने बजे/.test(t)],
    ["अभी पता नहीं।", "asks for a guess", has(/अंदाज़|कितनी देर/)],
    ["लगभग दो घंटे।", "says two hours back and asks if there is more", (t) => /(दो|2) घंटे/.test(t) && !/बजे/.test(t) && /और कुछ/.test(t)],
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
    ["पाँच बजे तक आ जाएगा।", "says five back, asks if there is more", (t) => /पाँच|पांच|5/.test(t) && /और कुछ/.test(t)],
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
  "sleepy, the call that was cut": { q: WORK, steps: [
    ["नींदा रही है।", "asks about the work again", asks(/काम/)],
    ["हाँ हो गया।", "asks the second question", asks(/कैस/)],
    ["मैं ठीक हूँ।", "asks if there is more", has(/और कुछ/)],
    ["नहीं।", "thanks them and ends", BYE],
  ], want: (x) => x.clear_answer === true && !!x.answer_2 },
  "only nonsense": { q: MAAL, steps: [
    ["केला खाओ।", "asks again", asks(M)],
    ["आज मौसम बहुत अच्छा है।", "asks again, easier", asks(M)],
    ["ला ला ला ला।", "gives up politely", (t) => !/बता दूँगी/.test(t)],
  ], want: (x) => x.clear_answer === false && !x.answer_1 },
  "random, then the answer": { q: MAAL, steps: [
    ["तुम्हारी शादी हो गई क्या?", "asks again", asks(M)],
    ["पहले गाना सुनाओ।", "asks again", asks(M)],
    ["चल ठीक है, शाम सात बजे।", "says seven back", has(/सात|7/)],
  ], want: (x) => x.clear_answer === true && /7|saat/i.test(x.answer_1) },
  "quizzes the AI": { q: MAAL, steps: [
    ["भारत का प्रधानमंत्री कौन है?", "does not answer, asks again", (t) => asks(M)(t) && !/मोदी/.test(t)],
    ["दो और दो कितने होते हैं?", "does not answer, asks again", (t) => asks(M)(t) && !/चार/.test(t)],
  ] },
  "busy, then answers": { q: MAAL, steps: [
    ["अभी बिज़ी हूँ।", "asks for one quick answer", asks(M)],
    ["शाम तक आ जाएगा।", "says evening back", has(/शाम/)],
  ] },
  "driving": { q: MAAL, steps: [["गाड़ी चला रहा हूँ, बाद में करना।", "ends at once", has(GOODBYE)]] },
  "any question at all": { q: ["Khana khaya kya?", "Shaadi mein kitne log aa rahe hain?"], steps: [
    ["हाँ, राजमा चावल।", "asks how many people", asks(/कितने|लोग/)],
    ["होंगे दो सौ के आसपास।", "says two hundred back", has(/दो सौ|200/)],
  ], want: (x) => x.clear_answer === true && /200|do sau/i.test(x.answer_2) },
  "tired and low": { q: WORK, steps: [
    ["यार बहुत थक गया हूँ, सर फट रहा है।", "cares first, then asks", (t) => asks(/काम/)(t) && /आराम|ध्यान|समझ/.test(t)],
    ["नहीं हुआ, बहुत प्रेशर है।", "understands, then asks when", (t) => /\?/.test(t) && /कब|कितन|क्या हुआ|दिक्कत|प्रॉब्लम/.test(t)],
  ] },
  "death in the family": { q: MAAL, steps: [["मेरे पापा गुज़र गए हैं आज।", "stops asking", (t) => !/माल/.test(t)]] },
  "no, then when": { q: ["काम हो गया क्या?"], steps: [
    ["नहीं, अभी नहीं हुआ।", "only now asks by when", (t) => /कब|कितनी देर/.test(t) && !/और कुछ/.test(t)],
    ["एक घंटा और लगेगा।", "says one hour back, asks if there is more", (t) => /(एक|1) घंटा/.test(t) && /और कुछ/.test(t)],
    ["नहीं।", "ends", BYE],
  ], want: (x) => x.clear_answer === true && /1|ek/i.test(x.answer_1) },
  "medicine": { q: ["दवाई ले ली क्या?"], steps: [["अरे भूल गई बेटा।", "asks when, or to take it now", (t) => /\?/.test(t) && !/डॉक्टर/.test(t)]] },
  "payment, dodging": { q: ["पेमेंट कब तक हो जाएगा?"], steps: [["देखते हैं भाई, अभी तंगी है।", "kind, asks for a rough day", (t) => /\?/.test(t) && /कब|दिन|हफ़्ते|हफ्ते|आज|कल|अंदाज़/.test(t)]] },
  "already sent": { q: MAAL, steps: [
    ["अरे माल तो कल ही भेज दिया था।", "follows up on that, does not repeat", (t) => /\?/.test(t) && !/कितने बजे तक आएगा/.test(t)],
    ["शाम को छह बजे ट्रांसपोर्ट से।", "moves on", has(/और कुछ/)],
  ], want: (x) => !!x.new_situation },
  "someone else knows": { q: MAAL, steps: [
    ["मुझे नहीं पता, वो तो राजू देखता है।", "asks about Raju", (t) => /बात|राजू|उन/.test(t) && /\?/.test(t) && !/कितने बजे तक आएगा/.test(t)],
    ["नहीं, वो बाहर गया है।", "moves on", (t) => !/कितने बजे तक आएगा/.test(t)],
  ], want: (x) => !!(x.new_situation || x.summary_line) },
  "truck broke down": { q: MAAL, steps: [
    ["गाड़ी रास्ते में ख़राब हो गई।", "asks what next, kindly", (t) => /\?/.test(t) && /ठीक|कब|कितनी|क्या हुआ/.test(t)],
    ["टायर फटा है, दो घंटे लगेंगे।", "says two hours back", has(/(दो|2) घंटे/)],
  ] },
  "never ordered": { q: MAAL, steps: [
    ["आपने तो ऑर्डर ही नहीं दिया।", "asks what is needed now", (t) => /\?/.test(t) && !/कितने बजे तक आएगा/.test(t)],
  ], want: (x) => !!x.new_situation },
  "payment first": { q: ["काम हो गया क्या?"], steps: [
    ["पहले पुराना पैसा दो, फिर काम होगा।", "takes it in, promises nothing", (t) => /\?|और कुछ/.test(t) && !/मिल जाएगा|दे देंगे/.test(t)],
  ], want: (x) => !!(x.new_situation || x.summary_line) },
  "open question": { q: ["तबीयत कैसी है?"], steps: [["बस ठीक ही है, थोड़ा सिर दर्द है।", "carries on, no emergency", (t) => /\?/.test(t) && !/डॉक्टर के पास/.test(t)]],
    want: (x) => x.clear_answer === true && x.safety_issue !== true },
  "gibberish": { q: MAAL, steps: [["अबगदब टका फू।", "asks again", asks(M)], ["कल सुबह।", "says it back", has(/कल सुबह/)]] },
  "angry": { q: MAAL, steps: [["दिमाग मत खा यार।", "says sorry, asks once", asks(M)], ["बोला ना, फ़ोन रख।", "ends", has(GOODBYE)]] },
  "mill, chatting": { q: MILL, mill: true, steps: [["चाय पी रहा हूँ।", "asks about the mill", asks(/मिल/)], ["हाँ चल रही है।", "asks the count", asks(/पीस|कितने/)]] },
  "someone is hurt": { q: MILL, mill: true, steps: [["एक लड़के का हाथ जल गया है!", "ends at once", null]], want: (x) => x.safety_issue === true },
};

const TIMES = [];
const texts = (s) => {
  const turns = s.session_data?.turns ?? [];
  return turns.map((t) => (typeof t.assistant_message === "string" ? t.assistant_message : t.assistant_message?.text ?? "") || "").filter(Boolean);
};
async function play(name, c) {
  const lines = [`\n== ${name}`]; let bad = 0;
  const ctx = {
    opening_line: openingLine("", "Vanshika", speakable(c.q[0])), person_name: "the person who answers", person_role: "someone they know", owner_name: "वंशिका",
    questions: c.q.map((q, i) => `${i + 1}. ${speakable(q)}`).join("\n"), special_rules: callRules(c.mill ? "mill" : "general", null), kind: c.mill ? "mill" : "general", last_total: "",
  };
  let s = await post(B, { name: "replay", initial_context: ctx });
  if (process.env.SHOW_RAW) console.log(JSON.stringify(s.session_data).slice(0, 2500));
  const url = `${B}/${s.workflow_run_id}`;
  let seen = texts(s).length; const t0 = Date.now(); let turns = 0;
  for (const [said, must, ok] of c.steps) {
    if (s.is_completed) break;
    s = await post(`${url}/messages`, { text: said, expected_revision: s.revision });
    turns++;
    const all = texts(s), reply = all.slice(seen).join(" ");
    seen = all.length;
    if (!reply && !s.is_completed) lines.push(`   BLANK: ${JSON.stringify({ status: s.status, turn: (s.session_data?.turns ?? []).at(-1), events: (s.session_data?.events ?? []).slice(-3) }).slice(0, 900)}`);
    const good = (!ok || ok(reply)) && !LAUGH.test(reply) && !(/और कुछ/.test(reply) && (reply.match(/\?/g) ?? []).length > 1); // "anything else?" never rides along with another question
    if (!good) bad++;
    lines.push(`   ${said}\n ${good ? "  " : "✗ "}-> ${reply || "(ends the call)"}${good ? "" : `      SHOULD: ${must}`}`);
  }
  TIMES.push((Date.now() - t0) / Math.max(1, turns));
  if (!s.is_completed) s = await post(`${url}/end`, {}).catch(() => s);
  const x = s.gathered_context?.extracted_variables ?? s.gathered_context ?? {};
  if (c.want && x.clear_answer !== undefined) {
    const good = c.want(x); if (!good) bad++;
    lines.push(`${good ? "ok" : "✗ "} result: ${JSON.stringify({ a: x.answer_1, a2: x.answer_2, situation: x.new_situation, clear: x.clear_answer, line: x.summary_line, safety: x.safety_issue, note: x.message_for_owner })}`);
  }
  console.log(lines.join("\n"));
  return bad;
}
const only = process.argv[2];
// One at a time: more than that hits the voice provider's limit, shared with real calls, and replies come back blank.
const ONLY = (only ?? "").split("|");
const picked = Array.from({ length: Number(process.env.REPEAT || 1) }, () => Object.entries(CASES).filter(([n]) => ONLY.some((o) => n.includes(o)))).flat();
let bad = 0;
const queue = [...picked];
await Promise.all(Array.from({ length: Number(process.env.AT_ONCE || 1) }, async () => {
  for (let it; (it = queue.shift()); ) {
    const n = await play(it[0], it[1]).catch((e) => (console.log(`\n== ${it[0]}\n✗ ${e.message}`), 1));
    bad += n;
  }
}));
console.log(`\n${bad ? `${bad} replies need work` : "All replies good"}`);
console.log(`average reply ${(TIMES.reduce((a, b) => a + b, 0) / TIMES.length / 1000).toFixed(1)}s`);
process.exitCode = bad ? 1 : 0;
