import { createHash, randomUUID } from "node:crypto";
import { ALL_GUEST_CALLS_PER_DAY, GUEST_CALLS_PER_DAY, GUEST_CALLS_PER_NUMBER, OWNER, guestHours, FINALIZE_WAIT_MS, LOST_AFTER_MS, MAX_CALLS_PER_DAY, RETRY_MS, SLOT_GRACE_MS, missingSetup, providerName } from "./config.ts";
import { getDb, json } from "./db.ts";
import { openingLine, spokenAsker, spokenName } from "./hindi.ts";
import { callRules } from "./presets.ts";
import { currentProvider, providerFor } from "./providers/index.ts";
import { StartError } from "./providers/types.ts";
import { speakable, toHinglish } from "./hinglish.ts";
import { sendPush } from "./push.ts";
import { buildResult, missedLine } from "./result.ts";
import { dueSlot, istDayStart, nextSlot } from "./time.ts";
import type { Call, Outcome, Person, PersonView } from "./types.ts";

type Ended = Extract<Outcome, { state: "ended" }>;
/** A problem the person using the app can read and act on. */
export class UserError extends Error {}

const COLS = "id,person_id,source,slot_key,slot_at,attempt,status,provider,provider_id,stage,run_at,created_at,started_at,finalizing_at,finished_at,error,result";
/** Only calls to people on one owner's list. The owner is always $1. */
const MINE = "person_id in (select id from people where owner=$1)";
const FINAL = "('done','no_answer','failed','lost')";

export async function getPerson(id: string): Promise<Person | null> {
  return (await (await getDb()).q<Person>("select * from people where id=$1", [id]))[0] ?? null;
}

/** The same, but only if it is on this owner's list. Every screen and route must use this one. */
export async function ownPerson(id: string, owner: string): Promise<Person | null> {
  const p = await getPerson(id);
  return p?.owner === owner ? p : null;
}

/** Last trusted count since morning, today only. A new day starts again from nothing. */
async function lastTotal(personId: string, now: number): Promise<number | null> {
  const r = await (await getDb()).q<{ t: string }>(
    "select result->>'total' as t from calls where person_id=$1 and status='done' and finished_at>=$2 and result->>'total' is not null order by finished_at desc limit 1",
    [personId, istDayStart(now)],
  );
  return r[0] ? Number(r[0].t) : null;
}

export async function callsToday(now = Date.now()): Promise<number> {
  const r = await (await getDb()).q<{ n: number }>("select count(*)::int as n from dials where at>=$1", [istDayStart(now)]);
  return Number(r[0].n);
}

const setupError = () => {
  const m = missingSetup();
  return m.length ? `Setup baaki hai: ${m.join(", ")}` : null;
};
const numberKey = (phone: string) => createHash("sha256").update(`dial:${phone}`).digest("hex");

/** Why this call may not go out today, or null. "counted" is 1 when the call itself is already in the log. */
export async function limitReason(person: Pick<Person, "owner" | "phone">, counted: 0 | 1, now = Date.now()): Promise<string | null> {
  const [n] = await (await getDb()).q<Record<"total" | "guests" | "mine" | "num", number>>(
    `select count(*)::int as total, (count(*) filter (where owner<>$2))::int as guests,
       (count(*) filter (where owner=$3))::int as mine, (count(*) filter (where owner<>$2 and number_key=$4))::int as num
     from dials where at>=$1`, [istDayStart(now), OWNER, person.owner, numberKey(person.phone)]);
  if (n.total - counted >= MAX_CALLS_PER_DAY()) return `Aaj ki limit (${MAX_CALLS_PER_DAY()} call) poori ho gayi`;
  if (person.owner === OWNER) return null;
  const [from, to] = guestHours();
  const hour = (now - istDayStart(now)) / 3_600_000;
  if (hour < from || hour >= to) return `Call subah ${from} se raat ${to > 12 ? to - 12 : to} baje tak hi ja sakti hai`;
  if (n.mine - counted >= GUEST_CALLS_PER_DAY()) return `Aaj ki ${GUEST_CALLS_PER_DAY()} free call ho gayi. Kal phir karo.`;
  if (n.num - counted >= GUEST_CALLS_PER_NUMBER) return "Is number par aaj kaafi call ho chuki hain. Kal phir karo.";
  if (n.guests - counted >= ALL_GUEST_CALLS_PER_DAY()) return "Aaj ki saari free call khatam ho gayi. Kal phir karo.";
  return null;
}

async function dial(call: Call, person: Person, scenario?: string) {
  const db = await getDb();
  const fail = (msg: string, status = "failed") =>
    db.q("update calls set status=$2, error=$3, finished_at=$4 where id=$1 and status='starting'", [call.id, status, msg, Date.now()]);
  const missing = setupError();
  if (missing) return void (await fail(missing));
  // Logged first, then checked, so calls started at the same moment can never slip past a limit together.
  await db.q("insert into dials (call_id,owner,number_key,at) values ($1,$2,$3,$4) on conflict do nothing", [call.id, person.owner, numberKey(person.phone), Date.now()]);
  const limit = await limitReason(person, 1);
  if (limit) {
    await db.q("delete from dials where call_id=$1", [call.id]);
    return void (await fail(limit));
  }
  try {
    const last = person.kind === "mill" ? await lastTotal(person.id, Date.now()) : null;
    const id = await currentProvider().start({
      callId: call.id, phone: person.phone, scenario,
      context: {
        opening_line: openingLine(person.name, person.asker, speakable(person.questions[0])),
        person_name: person.name ? spokenName(person.name) : "the person who answers",
        person_role: person.role || "someone they know",
        owner_name: spokenAsker(person.asker) || "इनके जानने वाले",
        questions: person.questions.map((q, i) => `${i + 1}. ${speakable(q)}`).join("\n"),
        special_rules: callRules(person.kind, last),
        kind: person.kind,
        last_total: last === null ? "" : String(last),
      },
    });
    await db.q("update calls set status='calling', provider_id=$2, stage='ringing' where id=$1 and status='starting'", [call.id, id]);
  } catch (e) {
    const maybe = e instanceof StartError ? e.maybeStarted : true;
    await fail(e instanceof Error ? e.message.slice(0, 200) : "Call nahi lag payi", maybe ? "lost" : "failed");
    // Only dial again when we know for sure the first call never went out.
    if (!maybe) await bookRetry(call);
  }
}

async function bookRetry(call: Call) {
  if (call.attempt >= 2) return;
  const now = Date.now();
  await (await getDb()).q(
    "insert into calls (id,person_id,source,slot_key,attempt,status,provider,run_at,created_at) values ($1,$2,'retry',$3,2,'waiting',$4,$5,$6) on conflict do nothing",
    [randomUUID(), call.person_id, `retry:${call.id}`, providerName(), now + RETRY_MS(), now],
  );
}

/** Claims the right to call this person. Returns null when someone else already has it. */
async function claim(person: Person, source: Call["source"], slotAt: number | null): Promise<Call | null> {
  const db = await getDb();
  const now = Date.now();
  const rows = await db.q<Call>(
    `insert into calls (id,person_id,source,slot_key,slot_at,attempt,status,provider,created_at,started_at)
     values ($1,$2,$3,$4,$5,1,'starting',$6,$7,$7) on conflict do nothing returning ${COLS}`,
    [randomUUID(), person.id, source, slotAt === null ? null : `${person.id}:${slotAt}`, slotAt, providerName(), now],
  );
  if (!rows[0]) return null;
  // A fresh call replaces any retry that was still waiting.
  await db.q("update calls set status='cancelled', finished_at=$2 where person_id=$1 and status='waiting'", [person.id, now]);
  return rows[0];
}

export async function callNow(personId: string, scenario?: string, owner = OWNER): Promise<string> {
  const person = await ownPerson(personId, owner);
  if (!person) throw new UserError("Ye banda nahi mila");
  const missing = setupError();
  if (missing) throw new UserError(missing);
  const limit = await limitReason(person, 0);
  if (limit) throw new UserError(limit);
  const call = await claim(person, "tap", null);
  if (!call) throw new UserError("Inhe abhi call chal hi rahi hai");
  await dial(call, person, scenario);
  return call.id;
}

async function finish(call: Call, o: Ended) {
  const db = await getDb();
  const now = Date.now();
  const person = await getPerson(call.person_id);
  if (!person) return;
  const missed = o.result === "no_answer" || o.result === "busy" || o.result === "voicemail" || o.result === "failed";
  const status = !missed ? "done" : o.result === "failed" ? "failed" : "no_answer";
  const result = missed ? null : buildResult(person, o, person.kind === "mill" ? await lastTotal(person.id, now) : null);
  // "returning" lets exactly one caller win, so one result means one retry and one notification.
  const won = await db.q<Call>(
    `update calls set status=$2, result=$3::text::jsonb, error=$4, finished_at=$5, stage=null where id=$1 and status='calling' returning ${COLS}`,
    [call.id, status, result ? json(result) : null, missed ? (o.error ?? o.result) : null, now],
  );
  if (!won[0]) return;
  if (status === "no_answer") {
    await bookRetry(call);
    if (call.attempt < 2) return; // tell the phone only after the second try
  }
  await notify(won[0], person);
}

async function notify(call: Call, person: Person) {
  const sev = call.result?.severity;
  const who = person.name || mask(person.phone);
  await sendPush(person.owner, {
    title: sev === "emergency" ? `EMERGENCY: ${who}` : who,
    body: call.result ? toHinglish(call.result.headline) : missedLine(call), tag: call.id, url: `/#/p/${person.id}`,
    urgent: sev === "emergency" || sev === "problem",
  }).catch(() => {});
}

async function sync(call: Call) {
  const db = await getDb();
  const now = Date.now();
  const age = now - (call.started_at ?? now);
  if (call.status === "starting") {
    // The server stopped halfway. We cannot know if the phone rang, so do not dial again.
    if (age > 120_000) await db.q("update calls set status='lost', finished_at=$2 where id=$1 and status='starting'", [call.id, now]);
    return;
  }
  try {
    let o = await providerFor(call.provider).check(call.provider_id!, call.id);
    if (o.state === "finalizing") {
      if (call.finalizing_at === null) await db.q("update calls set finalizing_at=$2, stage='writing' where id=$1 and status='calling'", [call.id, now]);
      else if (now - call.finalizing_at > FINALIZE_WAIT_MS) o = { state: "ended", result: "answered", extracted: {}, transcript: [] };
    } else if (o.state === "running" && o.stage && o.stage !== call.stage) {
      await db.q("update calls set stage=$2 where id=$1 and status='calling'", [call.id, o.stage]);
    }
    if (o.state === "ended") return await finish(call, o);
  } catch (e) {
    console.error("check failed", call.id, e instanceof Error ? e.message : e);
  }
  if (age > LOST_AFTER_MS) {
    const r = await db.q<Call>(`update calls set status='lost', finished_at=$2 where id=$1 and status='calling' returning ${COLS}`, [call.id, now]);
    const p = r[0] && (await getPerson(call.person_id));
    if (p) await notify(r[0], p);
  }
}

/** Runs everything that is due. Safe to run from many places at once: the open app, a timer, or both. */
let running: { at: number; p: Promise<void> } | null = null;
export function tick(): Promise<void> {
  // Several open screens share one run instead of each asking the calling service again.
  if (!running || Date.now() - running.at > 1500) running = { at: Date.now(), p: runDue() };
  return running.p;
}

export async function runDue() {
  const db = await getDb();
  const now = Date.now();
  const active = await db.q<Call>(`select ${COLS} from calls where status in ('starting','calling')`);
  await Promise.all(active.map(sync));

  const people = await db.q<Person>("select * from people where schedule_on and schedule->>'type'<>'tap'");
  await Promise.all(people.map(async (p) => {
    const slot = dueSlot(p.schedule, p.schedule_set_at, now);
    if (slot === null) return;
    if (p.schedule.type !== "once") {
      // Someone tapped just before the hour: they are on the phone, or have only just answered. Do not ring them again.
      const fresh = await db.q(
        "select 1 from calls where person_id=$1 and (status in ('starting','calling') or (status='done' and source='tap' and finished_at>$2)) limit 1",
        [p.id, now - SLOT_GRACE_MS],
      );
      if (fresh.length) return;
    }
    const c = await claim(p, "schedule", slot);
    if (c) await dial(c, p);
  }));

  const waiting = await db.q<Call>(`select ${COLS} from calls where status='waiting' and run_at<=$1`, [now]);
  await Promise.all(waiting.map(async (w) => {
    const got = await db
      .q<Call>(`update calls set status='starting', started_at=$2 where id=$1 and status='waiting' returning ${COLS}`, [w.id, now])
      .catch(() => [] as Call[]); // the one-active-call index said no: a call is already running, try again next time
    const p = got[0] && (await getPerson(w.person_id));
    if (p) await dial(got[0], p);
  }));
}

const mask = (p: string) => `${p.slice(0, 2)}••••••${p.slice(-2)}`;

export async function listPeople(owner = OWNER): Promise<PersonView[]> {
  const db = await getDb();
  const now = Date.now();
  const [people, active, last, waiting] = await Promise.all([
    db.q<Person>("select * from people where owner=$1 order by created_at desc", [owner]),
    db.q<Call>(`select ${COLS} from calls where status in ('starting','calling') and ${MINE}`, [owner]),
    db.q<Call>(`select distinct on (person_id) ${COLS} from calls where status in ${FINAL} and ${MINE} order by person_id, finished_at desc`, [owner]),
    db.q<{ person_id: string; run_at: number }>(`select person_id, run_at from calls where status='waiting' and ${MINE}`, [owner]),
  ]);
  return people.map(({ phone, owner: _, ...p }) => ({
    ...p,
    phoneMasked: mask(phone),
    active: active.find((c) => c.person_id === p.id) ?? null,
    last: last.find((c) => c.person_id === p.id) ?? null,
    retryAt: waiting.find((c) => c.person_id === p.id)?.run_at ?? null,
    nextAt: p.schedule_on ? nextSlot(p.schedule, now) : null,
  }));
}

export async function recentCalls(owner = OWNER): Promise<Call[]> {
  return (await getDb()).q<Call>(`select ${COLS} from calls where status in ${FINAL} and ${MINE} order by finished_at desc limit 60`, [owner]);
}

export async function history(personId: string, owner = OWNER): Promise<Call[]> {
  return (await getDb()).q<Call>(`select ${COLS} from calls where person_id=$2 and status in ${FINAL} and ${MINE} order by finished_at desc limit 40`, [owner, personId]);
}
