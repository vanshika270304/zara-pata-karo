import assert from "node:assert/strict";
import { after, describe, test } from "node:test";

process.env.PGLITE_DIR = "memory://test";
process.env.CALL_PROVIDER = "demo";
process.env.DEMO_SPEED = "1000"; // made-up calls finish at once
process.env.RETRY_SECONDS = "60";
delete process.env.DATABASE_URL;
delete process.env.VERCEL;

const { dueSlot, nextSlot } = await import("../lib/time.ts");
const { waitMinutes, isVague, openingLine, soundsDangerous, spokenName, toHindi } = await import("../lib/hindi.ts");
const { showQuestion, speakable, toHinglish } = await import("../lib/hinglish.ts");
const { IDEAS } = await import("../lib/presets.ts");
const { cleanPhone, readPerson } = await import("../lib/validate.ts");
const { buildResult } = await import("../lib/result.ts");
const { readHallooRun } = await import("../lib/providers/halloo.ts");
const { readBolnaRun } = await import("../lib/providers/bolna.ts");
const { getDb } = await import("../lib/db.ts");
const { callNow, history, listPeople, runDue } = await import("../lib/engine.ts");

const ist = (s: string) => Date.parse(`${s}+05:30`);
const MIN = 60_000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nextTick = async () => { await wait(20); await runDue(); };

describe("schedule", () => {
  const mill = { type: "hourly", from: "08:00", to: "20:00" } as const;
  const set = ist("2026-12-01T00:00");
  test("13 calls between 8 and 8, both ends included", () => {
    const hits = new Set<number>();
    for (let t = ist("2026-12-19T00:00"); t < ist("2026-12-20T00:00"); t += MIN) {
      const s = dueSlot(mill, set, t);
      if (s) hits.add(s);
    }
    assert.equal(hits.size, 13);
    assert.ok(hits.has(ist("2026-12-19T08:00")) && hits.has(ist("2026-12-19T20:00")));
  });
  test("a late timer still calls, a very late one does not", () => {
    assert.equal(dueSlot(mill, set, ist("2026-12-19T09:07")), ist("2026-12-19T09:00"));
    assert.equal(dueSlot(mill, set, ist("2026-12-19T09:30")), null);
  });
  test("saving at 9:05 does not fire the 9:00 call", () => {
    assert.equal(dueSlot(mill, ist("2026-12-19T09:05"), ist("2026-12-19T09:06")), null);
  });
  test("next call rolls to tomorrow morning", () => {
    assert.equal(nextSlot(mill, ist("2026-12-19T20:01")), ist("2026-12-20T08:00"));
  });
  test("chosen days only, and the next one can be days away", () => {
    const s = { type: "daily", at: "10:00", days: [1, 4] } as const; // Monday, Thursday
    const sat = ist("2026-12-19T09:00");
    assert.equal(nextSlot({ ...s, days: [1, 4] }, sat), ist("2026-12-21T10:00"));
    assert.equal(dueSlot({ ...s, days: [1, 4] }, set, ist("2026-12-19T10:01")), null);
    assert.equal(dueSlot({ ...s, days: [1, 4] }, set, ist("2026-12-21T10:01")), ist("2026-12-21T10:00"));
    assert.equal(nextSlot({ ...s, days: [6] }, ist("2026-12-19T10:01")), ist("2026-12-26T10:00"));
  });
  test("once fires once, daily near midnight works", () => {
    const at = ist("2026-12-19T15:30");
    assert.equal(dueSlot({ type: "once", atMs: at }, set, at + 1000), at);
    assert.equal(nextSlot({ type: "once", atMs: at }, at + 1000), null);
    assert.equal(dueSlot({ type: "daily", at: "23:58" }, set, ist("2026-12-20T00:02")), ist("2026-12-19T23:58"));
  });
});

describe("vague answers", () => {
  const q = "आज माल कितने बजे तक आएगा?";
  const vague = ["ho jayega", "bas aa raha hoon", "dekhte hain", "thodi der mein", "jaldi aa jayega", "raste mein hoon", "pata nahi", "abhi nikal raha hoon", "हो जाएगा", "बस आ रहा हूँ", "देखते हैं", "थोड़ी देर में"];
  const clear = ["20 minute mein", "bees minute mein aa raha hoon", "shaam tak", "5 baje tak", "aadhe ghante mein", "kal subah", "बीस मिनट में", "शाम तक आ जाएगा", "बस दस मिनट में आ रहा हूँ"];
  for (const a of vague) test(`not an answer: ${a}`, () => assert.equal(isVague(q, a), true));
  for (const a of clear) test(`an answer: ${a}`, () => assert.equal(isVague(q, a), false));
  test("yes is fine for a yes/no question", () => assert.equal(isVague("मिल ठीक चल रही है ना?", "haan"), false));
});

describe("words", () => {
  test("names are spoken in Hindi script", () => {
    assert.equal(spokenName("Prakash ji"), "प्रकाश जी");
    assert.equal(spokenName("Ramesh"), "रमेश जी");
    assert.equal(toHindi("Bhola"), "भोला");
  });
  test("the first line says it is an AI and for whom", () => {
    const l = openingLine("Prakash", "Bhaiya", "मिल ठीक चल रही है ना?");
    assert.match(l, /प्रकाश जी.*भैया.*AI.*मिल ठीक/);
    assert.doesNotMatch(openingLine("Prakash", "", "Maal kab aayega?"), /Maal/);
  });
  test("injury words, but not a burnt motor", () => {
    for (const s of ["ek ladke ka haath jal gaya", "चोट लग गई", "aag lag gayi"]) assert.ok(soundsDangerous(s), s);
    for (const s of ["motor jal gayi", "kisi ko chot nahi lagi", "sab theek"]) assert.ok(!soundsDangerous(s), s);
    assert.ok(soundsDangerous("motor jal gayi . aur ek ladke ka haath jal gaya"));
  });
  test("phone numbers", () => {
    for (const p of ["9000000001", "+91 90000 00001", "090000-00001"]) assert.equal(cleanPhone(p), "9000000001");
    for (const p of ["12345", "1800111222", "+1 415 555 2671", "5000000000"]) assert.equal(cleanPhone(p), null);
  });
  test("a mill is recognised from its questions", () => {
    const kind = (q: string) => (readPerson({ name: "A", phone: "9000000001", questions: [q] }) as any).ok.kind;
    assert.equal(kind("मिल ठीक चल रही है ना?"), "mill");
    assert.equal(kind("कितने पीस बने?"), "mill");
    assert.equal(kind("माल कब मिलेगा?"), "general");
    assert.equal(kind("क्या सामान मिल गया?"), "general");
  });
  test("bad input is refused in plain words", () => {
    assert.ok("error" in readPerson({ name: "A", phone: "9000000001", questions: [] }));
    assert.ok("error" in readPerson({ name: "A", phone: "9000000001", questions: ["x"], schedule: { type: "hourly", from: "20:00", to: "08:00" } }));
  });
});

const person = (over: any = {}): any => ({ kind: "general", questions: ["आज माल कितने बजे तक आएगा?"], ...over });
const ended = (extracted: any, over: any = {}): any => ({ state: "ended", result: "answered", extracted, transcript: [], ...over });

describe("result", () => {
  test("a vague reply is never shown as done, even if the AI says it is clear", () => {
    const r = buildResult(person(), ended({ clear: true, summary: "Ho jayega", answers: ["Ho jayega"] }), null);
    assert.equal(r.severity, "unclear");
    assert.match(r.headline, /Saaf jawab nahi mila/);
  });
  test("a plain answer counts even when the AI marks it unclear", () => {
    const pay = { ...person(), questions: ["पेमेंट कब तक हो जाएगा?"] };
    const said = (a: string, q = pay, summary = "") => buildResult(q, ended({ clear: false, answers: [a], theirWords: a, summary }), null, ist("2026-12-19T14:36"));
    const r = said("2 din", pay, "Payment 2 din mein hoga"); // the real call of 2:36 pm
    assert.deepEqual([r.headline, r.severity], ["2 din, 21 Dec tak", "ok"]);
    for (const [a, h] of [["दो दिन में", "दो दिन, 21 Dec tak"], ["Ek hafta", "Ek hafta, 26 Dec tak"], ["Kal shaam", "Kal shaam"], ["2-3 din", "2-3 din"], ["5 baje", "5 baje"]])
      assert.deepEqual([said(a).headline, said(a).severity], [h, "ok"], a);
    for (const a of ["Dekhte hain", "Ho jayega", "Kal dekhte hain", "Pata nahi", "Jaldi", "Aaj nahi"]) assert.equal(said(a).severity, "unclear", a);
    const work = { ...person(), questions: ["काम हो गया क्या?"] };
    for (const a of ["Haan ho gaya", "Nahi", "Nahi hua"]) assert.equal(said(a, work).severity, "ok", a);
    for (const a of ["Ho jayega", "Neend aa rahi hai", "Nahi pata"]) assert.equal(said(a, work).severity, "unclear", a);
  });
  test("a reply that changes the plan is shown as said", () => {
    const r = buildResult({ ...person(), questions: ["माल कब आएगा?"] }, ended({ clear: false, answers: [""], situation: "maal kal hi bhej diya tha" }), null);
    assert.deepEqual([r.headline, r.severity], ["Maal kal hi bhej diya tha", "unclear"]);
    const raju = buildResult({ ...person(), questions: ["माल कब आएगा?"] }, ended({ clear: false, answers: [""], summary: "time nahi pata kyunki Raju bahar gaya hai" }), null);
    assert.equal(raju.headline, "Time nahi pata kyunki Raju bahar gaya hai");
  });
  test("injury in their own words wins even when the AI missed it", () => {
    const r = buildResult(person(), ended({ clear: true, answers: ["5 baje"] }, { transcript: [{ who: "them", text: "एक लड़के का हाथ जल गया" }] }), null);
    assert.equal(r.severity, "emergency");
  });
  const mill = person({ kind: "mill", questions: ["मिल?", "कितने?"] });
  test("a plain yes settles a yes-or-when question, and a busy person's words are kept", () => {
    const q = "काम हो गया क्या? नहीं तो कब तक होगा?";
    for (const a of ["Haan ho gaya", "हाँ", "हो गया", "Kar diya"]) assert.equal(isVague(q, a), false, a);
    for (const a of ["Ho jayega", "Haan ho jayega", "Neend aa rahi hai", "Dekhte hain"]) assert.equal(isVague(q, a), true, a);
    assert.equal(isVague("माल कब आएगा?", "Haan"), true);
    const busy = { ...ended({ clear: false }), result: "busy_person" as const, transcript: [{ who: "them" as const, text: "मीटिंग में हूँ" }] };
    assert.deepEqual(buildResult({ ...person(), questions: [q] }, busy, null).notes, ['Unhone kaha: "मीटिंग में हूँ"']);
  });
  test("everything on screen is in English letters", () => {
    const want: [string, string][] = [
      ["आज माल कितने बजे तक आएगा?", "Aaj maal kitne baje tak aayega?"], ["आप कितने बजे तक आएँगे?", "Aap kitne baje tak aayenge?"],
      ["मिल ठीक चल रही है ना?", "Mill theek chal rahi hai na?"], ["आज की सेल कितनी हुई?", "Aaj ki sale kitni hui?"], ["दवाई ले ली क्या?", "Dawai le li kya?"], ["सुबह से अब तक टोटल कितने पीस बने?", "Subah se ab tak total kitne piece bane?"],
      ["काम हो गया क्या? नहीं तो कब तक होगा?", "Kaam ho gaya kya? Nahi to kab tak hoga?"], ["नमस्ते प्रकाश जी, ये वंशिका की तरफ़ से AI असिस्टेंट का कॉल है।", "Namaste Prakash ji, ye Vanshika ki taraf se AI assistant ka call hai."],
      ["बिजली मशीन कमरा", "Bijli mashin kamra"], ["२ घंटे।", "2 ghante."], ["Maal 2 ghante mein", "Maal 2 ghante mein"], ["abc देखो", "Abc dekho"],
    ];
    for (const [hi, en] of want) assert.equal(toHinglish(hi), en);
    assert.equal(speakable("Aur kaise ho?"), "और कैसे हो?");
    assert.equal(speakable("Khana khaya kya?"), "खाना खाया क्या?");
    assert.equal(speakable("Aaj maal kitne baje tak aayega?"), "आज माल कितने बजे तक आएगा?");
    assert.equal(speakable("Invoice GST number kya hai?"), "Invoice GST number kya hai?");
    assert.equal(speakable("काम हो गया क्या? नहीं तो कब तक होगा?"), "काम हो गया क्या?");
    assert.equal(showQuestion("Kaam ho gaya kya? Nahi to kab tak hoga?"), "Kaam ho gaya kya?");
    assert.equal(IDEAS.length, 10);
    for (const x of IDEAS) for (const q of x.questions) assert.equal((q.match(/\?/g) ?? []).length, 1, q);
    for (const x of IDEAS) for (const q of x.questions) assert.doesNotMatch(toHinglish(q), /[\u0900-\u097F]/);
  });
  test("a wait becomes a clock time, and anything unsure stays as said", () => {
    const yes: [string, number][] = [["लगभग दो घंटे", 120], ["Lagbhag 2 ghante", 120], ["20 minute mein", 20], ["आधे घंटे में", 30], ["dedh ghanta", 90],
      ["ek ghanta 20 minute", 80], ["साढ़े तीन घंटे", 210], ["सवा घंटा", 75], ["paune do ghante", 105], ["२ घंटे।", 120], ["1.5 ghante", 90]];
    for (const [a, m] of yes) assert.equal(waitMinutes(a), m, a);
    for (const a of ["दो तीन घंटे", "10-15 minute", "2 ghante late hai", "दो घंटे पहले", "do ghante baad niklunga", "5 baje", "kal", "thodi der", "ghante bhar", "2 ghante mein nahi"])
      assert.equal(waitMinutes(a), null, a);
    const at = ist("2026-12-19T13:39");
    const when = { ...person(), questions: ["आज माल कितने बजे तक आएगा?"] };
    const r = buildResult(when, ended({ clear: true, answers: ["लगभग दो घंटे"], summary: "आज माल लगभग दो घंटे में आएगा" }), null, at);
    assert.deepEqual([r.headline, r.severity, r.notes[0]], ["Lagbhag 3:40 pm tak", "ok", 'Unhone kaha: "लगभग दो घंटे"']);
    const late = buildResult(when, ended({ clear: true, answers: ["2 ghante"] }), null, ist("2026-12-19T22:30"));
    assert.equal(late.headline, "Lagbhag Kal 12:30 am tak");
  });
  test("mill: total, change, and the count never goes down", () => {
    const ok = buildResult(mill, ended({ millRunning: true, piecesTotal: 350 }), 305);
    assert.deepEqual([ok.severity, ok.delta, ok.total, ok.headline], ["ok", 45, 350, "350 piece, mill chal rahi hai"]);
    const low = buildResult(mill, ended({ millRunning: true, piecesTotal: 150 }), 305);
    assert.deepEqual([low.severity, low.total], ["unclear", null]);
    const hr = buildResult(mill, ended({ millRunning: true, piecesHour: 50, piecesTotal: null }), 305);
    assert.equal(hr.total, 355);
  });
  test("mill: a stop is a problem, no count is not an OK", () => {
    assert.equal(buildResult(mill, ended({ millRunning: false, problem: "Light gayi", piecesTotal: 205 }), null).severity, "problem");
    assert.equal(buildResult(mill, ended({ millRunning: true }), null).severity, "unclear");
  });
});

describe("calling services", () => {
  const run = (g: any, over: any = {}) => ({ is_completed: true, initial_context: { call_ref: "c1" }, cost_info: { call_duration_seconds: 20 }, gathered_context: g, ...over });
  test("Halloo results", () => {
    assert.equal((readHallooRun(run({ call_disposition: "no-answer" }), "c1") as any).result, "no_answer");
    assert.equal((readHallooRun(run({ call_disposition: "busy" }), "c1") as any).result, "busy");
    assert.equal(readHallooRun(run({}, { is_completed: false }), "c1").state, "running");
    assert.equal(readHallooRun(run({ call_disposition: "user_hangup" }), "c1").state, "finalizing");
    const ok: any = readHallooRun(run({ call_disposition: "done", extracted_variables: { clear_answer: "true", answer_1: "5 baje", pieces_total: "-1" } }), "c1");
    assert.deepEqual([ok.result, ok.extracted.clear, ok.extracted.answers[0], ok.extracted.piecesTotal], ["answered", true, "5 baje", null]);
    assert.equal((readHallooRun(run({ call_disposition: "voicemail" }), "c1") as any).result, "voicemail");
    assert.throws(() => readHallooRun(run({}), "someone-else"));
  });
  test("Bolna results", () => {
    assert.equal(readBolnaRun({ status: "call-disconnected" }).state, "finalizing");
    assert.equal((readBolnaRun({ status: "no-answer" }) as any).result, "no_answer");
    assert.equal((readBolnaRun({ status: "completed", termination_reason: "voicemail_reached" }) as any).result, "voicemail");
    const ok: any = readBolnaRun({ status: "completed", transcript: "assistant: hi\nuser: 5 baje", extracted_data: { G: { answer_1: { subjective: "5 baje" }, clear_answer: { objective: "true" } } } });
    assert.deepEqual([ok.extracted.clear, ok.extracted.answers[0], ok.transcript.length], [true, "5 baje", 2]);
  });
});

describe("engine, against a real database in memory", () => {
  const add = async (id: string, schedule: any, kind = "general", setAt = Date.now()) =>
    (await getDb()).q(
      "insert into people (id,name,phone,kind,questions,schedule,schedule_set_at,created_at) values ($1,$1,'9000000001',$2,$3::text::jsonb,$4::text::jsonb,$5,$5)",
      [id, kind, JSON.stringify(["कितने बजे?"]), JSON.stringify(schedule), setAt],
    );
  const rows = async (id: string) => (await getDb()).q<any>("select * from calls where person_id=$1 order by created_at, attempt", [id]);

  test("ten taps at once place one call", async () => {
    await add("tap", { type: "tap" });
    const r = await Promise.allSettled(Array.from({ length: 10 }, () => callNow("tap")));
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
    await nextTick();
    const h = await history("tap");
    assert.equal(h.length, 1);
    assert.match(h[0].result?.headline ?? "", /^Lagbhag (Kal )?\d+:\d\d [ap]m tak$/);
  });

  test("a scheduled time is called once, however often the timer runs", async () => {
    const at = Date.now() - 5000;
    await add("once", { type: "once", atMs: at }, "general", at - 1000);
    for (let i = 0; i < 3; i++) await nextTick();
    assert.equal((await rows("once")).length, 1);
  });

  test("nobody picks up: one retry, then it stops", async () => {
    await add("miss", { type: "tap" });
    await callNow("miss", "noanswer");
    await nextTick();
    let c = await rows("miss");
    assert.deepEqual(c.map((x) => x.status), ["no_answer", "waiting"]);
    assert.ok(c[1].run_at > Date.now() + 30_000);
    assert.ok((await listPeople()).find((p) => p.id === "miss")?.retryAt);
    const db = await getDb();
    await db.q("update calls set run_at=1 where status='waiting'");
    await nextTick();
    const id = (await rows("miss"))[1].provider_id.replace(":ok:", ":noanswer:");
    await db.q("update calls set provider_id=$1 where person_id='miss' and status='calling'", [id]);
    await nextTick();
    c = await rows("miss");
    assert.deepEqual(c.map((x) => x.status), ["no_answer", "no_answer"]);
  });

  test("a tap replaces a waiting retry", async () => {
    await add("swap", { type: "tap" });
    await callNow("swap", "noanswer");
    await nextTick();
    await callNow("swap");
    assert.deepEqual((await rows("swap")).map((x) => x.status).sort(), ["calling", "cancelled", "no_answer"]);
  });

  test("mill counts build up through the day", async () => {
    await add("mill", { type: "tap" }, "mill");
    await callNow("mill"); await nextTick();
    await callNow("mill"); await nextTick();
    const h = await history("mill");
    assert.deepEqual(h.map((c) => [c.result?.total, c.result?.delta]), [[90, 45], [45, null]]);
  });

  test("real calling without a PIN is refused", async () => {
    process.env.CALL_PROVIDER = "halloo";
    await assert.rejects(callNow("tap"), /Setup baaki hai/);
    process.env.CALL_PROVIDER = "demo";
  });

  test("the daily limit holds", async () => {
    process.env.MAX_CALLS_PER_DAY = "1";
    await assert.rejects(callNow("tap"), /limit/);
    delete process.env.MAX_CALLS_PER_DAY;
  });
});

after(() => setTimeout(() => process.exit(), 50).unref());
