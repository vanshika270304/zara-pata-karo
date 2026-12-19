import type { Answer, Call, Extracted, Outcome, Person, Result } from "./types.ts";
import { asksWhen, isVague, plainlyAnswers, soundsDangerous, waitDays, waitMinutes } from "./hindi.ts";
import { sayDate, sayTime } from "./time.ts";

type Ended = Extract<Outcome, { state: "ended" }>;

const said = (s?: string | null) => {
  const t = (s ?? "").trim();
  return /^(|-1|null|none|unknown|n\/?a|not (said|asked|known|answered|given)|empty|""|nahi bataya)\.?$/i.test(t) ? "" : t;
};
const count = (n?: number | null) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.round(n) : null);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Turns what the voice agent reported into the one line shown on screen. All the maths happens here, never in the call. */
export function buildResult(person: Person, o: Ended, lastTotal: number | null, endedAt = Date.now()): Result {
  const x = o.extracted;
  const answers: Answer[] = person.questions.map((q, i) => ({ q, a: said(x.answers?.[i]) }));
  const notes: string[] = [];
  const theirs = o.transcript.filter((l) => l.who === "them").map((l) => l.text).join(" . ");
  const words = said(x.theirWords);
  const message = said(x.message);
  const base = { answers, notes, transcript: o.transcript, seconds: o.seconds ?? null };

  if (x.safety || soundsDangerous(theirs) || soundsDangerous(`${said(x.problem)} ${words}`)) {
    if (message) notes.push(message);
    return { ...base, severity: "emergency", headline: `Emergency: ${said(x.problem) || words || "kisi ko chot lagi ho sakti hai"}` };
  }
  if (o.result === "wrong_person") return { ...base, severity: "unclear", headline: "Kisi aur ne uthaya. Number check kar lo." };

  if (person.kind === "mill") return millResult(x, base, lastTotal, o.result === "busy_person", message);

  if (message) notes.push(message);
  if (x.hasProblem) return { ...base, severity: "problem", headline: cap(said(x.problem) || said(x.summary) || "Koi problem batayi hai") };

  const main = answers[0];
  const vague = !main?.a || isVague(main.q, `${main.a} ${said(x.summary)}`);
  const clear = !vague && (!!x.clear || (!said(x.situation) && plainlyAnswers(main.q, main.a)));
  if (clear && asksWhen(main.q)) {
    // "2 ghante" read an hour later would mislead, so the screen gives the time itself.
    const wait = waitMinutes(main.a);
    if (wait !== null) {
      const at = Math.round((endedAt + wait * 60_000) / 300_000) * 300_000;
      notes.unshift(`Unhone kaha: "${main.a}"`);
      return { ...base, severity: "ok", headline: `Lagbhag ${sayTime(at, endedAt)} tak` };
    }
    const days = waitDays(main.a);
    if (days !== null) return { ...base, severity: "ok", headline: `${cap(main.a.replace(/\s+(mein|me|में)\s*$/i, ""))}, ${sayDate(endedAt + days * 86_400_000)} tak` };
  }
  if (clear) return { ...base, severity: "ok", headline: cap(said(x.summary) || main.a) };
  // "Maal kal hi bhej diya" answers no "kab?", yet it is exactly what the owner needs to see.
  const told = said(x.situation) || (main && !isVague(main.q, said(x.summary)) ? said(x.summary) : "");
  if (told) return { ...base, severity: "unclear", headline: cap(told) };
  if (o.result === "busy_person") {
    const last = o.transcript.filter((l) => l.who === "them" && l.text.trim()).pop();
    if (last) notes.push(`Unhone kaha: "${last.text.trim()}"`);
  }
  if (o.result === "busy_person") return { ...base, severity: "unclear", headline: "Abhi busy hain. Baad mein baat karenge." };
  const heard = words || main?.a;
  return {
    ...base,
    severity: "unclear",
    headline: heard ? `Saaf jawab nahi mila. Bas itna bola: "${heard}"` : "Phone uthaya, par jawab nahi mila.",
  };
}

function millResult(
  x: Extracted, base: Pick<Result, "answers" | "notes" | "transcript" | "seconds">,
  lastTotal: number | null, busy: boolean, message: string,
): Result {
  const notes = base.notes;
  const total = count(x.piecesTotal);
  const hour = count(x.piecesHour);
  let shown: number | null = total;
  let delta: number | null = null;
  let doubt = false;

  if (total !== null) {
    if (lastTotal !== null && total < lastTotal) {
      // A count since morning can only go up.
      doubt = true;
      notes.push(`Pichhli baar ${lastTotal} bola tha, ab ${total}. Total kam nahi ho sakta, ek baar check kar lo.`);
    } else if (lastTotal !== null) delta = total - lastTotal;
  } else if (hour !== null) {
    delta = hour;
    if (lastTotal !== null) {
      shown = lastTotal + hour;
      notes.push(`Sirf is ghante ke ${hour} bataye. ${lastTotal} mein jod kar ${shown} hua.`);
    }
  }
  if (said(x.size)) notes.push(`Size: ${said(x.size)}`);
  if (said(x.loading)) notes.push(`Loading: ${said(x.loading)}`);
  if (message) notes.push(message);

  const pieces = shown !== null ? `${shown} piece` : hour !== null ? `Is ghante ${hour} piece` : "";
  const keep = { ...base, total: doubt ? null : shown, delta };

  if (x.millRunning === false) {
    const why = said(x.problem);
    return { ...keep, severity: "problem", headline: `Mill band hai${why ? `: ${why}` : ""}${pieces ? `. Band hone tak ${pieces}.` : ""}` };
  }
  if (x.hasProblem) return { ...keep, severity: "problem", headline: `${cap(said(x.problem) || "Problem batayi hai")}${pieces ? `. ${pieces}.` : ""}` };
  if (x.millRunning && pieces) return { ...keep, severity: doubt ? "unclear" : "ok", headline: `${pieces}, mill chal rahi hai` };
  if (x.millRunning) return { ...keep, severity: "unclear", headline: "Mill chal rahi hai, par ginti nahi batayi" };
  if (pieces) return { ...keep, severity: "unclear", headline: `${pieces}. Mill ka haal saaf nahi bataya.` };
  return { ...keep, severity: "unclear", headline: busy ? "Abhi busy hain, kuch nahi bataya" : "Phone uthaya, par jawab nahi mila" };
}

/** One line for a call that never reached a person. */
export function missedLine(c: Pick<Call, "status" | "error">): string {
  if (c.status === "no_answer") return c.error === "voicemail" ? "Voicemail lag gaya" : c.error === "busy" ? "Phone busy tha" : "Phone nahi uthaya";
  if (c.status === "lost") return "Call ka jawab hum tak nahi pahucha";
  if (c.status === "failed") return "Call nahi lag payi";
  return "";
}
