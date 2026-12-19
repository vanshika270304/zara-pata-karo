"use client";
import { useEffect, useRef, useState } from "react";
import type { Call, PersonView, Schedule, Severity } from "@/lib/types";
import { toHinglish } from "@/lib/hinglish";
import { missedLine } from "@/lib/result";
import { hm, istDayStart } from "@/lib/time";

const TZ = "Asia/Kolkata";
export const clock = (ms: number) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true }).format(ms).replace(":00", "");
export function when(ms: number, now = Date.now()) {
  const d = Math.round((istDayStart(ms) - istDayStart(now)) / 86_400_000);
  if (d === 0) return clock(ms);
  if (Math.abs(d) === 1) return `Kal ${clock(ms)}`;
  return `${new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "short" }).format(ms)}, ${clock(ms)}`;
}
export function dayName(start: number) {
  const d = Math.round((istDayStart(Date.now()) - start) / 86_400_000);
  return d === 0 ? "Aaj" : d === 1 ? "Kal" : new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "long" }).format(start);
}
export const clockHm = (s: string) => clock(istDayStart(Date.now()) + hm(s));

export const DAYS = ["Ravi", "Som", "Mangal", "Budh", "Guru", "Shukra", "Shani"];
/** "Som se Shani" for a run of days, names otherwise. */
const dayWords = (days?: number[]) => {
  if (!days || days.length === 7) return "Roz";
  const d = days.map((x) => (x + 6) % 7).sort((a, b) => a - b); // week starts on Monday
  const name = (x: number) => DAYS[(x + 1) % 7];
  return d.length > 2 && d[d.length - 1] - d[0] === d.length - 1 ? `${name(d[0])} se ${name(d[d.length - 1])}` : d.map(name).join(", ");
};
export function scheduleLine(s: Schedule) {
  if (s.type === "hourly") return `${dayWords(s.days)}, har ghante ${clockHm(s.from)} se ${clockHm(s.to)}`;
  if (s.type === "daily") return `${dayWords(s.days)}, ${clockHm(s.at)}`;
  if (s.type === "once") return `Ek baar, ${when(s.atMs)}`;
  return "Jab aap call karein";
}

export const severityOf = (c: Call | null): Severity | "missed" | "none" =>
  !c ? "none" : c.status === "done" && c.result ? c.result.severity : "missed";
export const headlineOf = (c: Call) => (c.result ? toHinglish(c.result.headline) : missedLine(c));
/** The headline without what the tag beside it already says. */
export const shortOf = (c: Call) => headlineOf(c).replace(/^Saaf jawab nahi mila\. Bas itna bola: /, "").replace(/^Emergency: /, "").replace(/^([a-z])/, (x) => x.toUpperCase());
const TAGS = { ok: "Jawab mila", unclear: "Dekh lo", problem: "Problem", emergency: "Emergency", missed: "Baat nahi hui", none: "" } as const;
export const Tag = ({ c }: { c: Call }) => <span className={`tag ${severityOf(c)}`}>{TAGS[severityOf(c)]}</span>;
export const isBad = (c: Call | null) => ["problem", "emergency"].includes(severityOf(c));
export const stageText = (c: Call) => (c.stage === "talking" ? "Baat ho rahi hai" : c.stage === "writing" ? "Jawab aa raha hai" : "Phone lag raha hai");

export async function api(path: string, method = "POST", body?: unknown) {
  const res = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);
  if (!res) throw new Error("Internet check karo");
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || "Kuch gadbad ho gayi. Dobara try karo.");
  return j;
}

const PATHS: Record<string, string> = {
  phone: "M21 16.5v2.6a1.9 1.9 0 0 1-2.1 1.9A18.5 18.5 0 0 1 3 5.1 1.9 1.9 0 0 1 4.9 3h2.6a1.6 1.6 0 0 1 1.6 1.3c.15 1 .4 1.9.7 2.8a1.6 1.6 0 0 1-.36 1.7L8.3 9.9a14.6 14.6 0 0 0 5.8 5.8l1.1-1.1a1.6 1.6 0 0 1 1.7-.36c.9.3 1.8.55 2.8.7A1.6 1.6 0 0 1 21 16.5z",
  bell: "M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2.2 2.2 0 0 0 4 0",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21",
  plus: "M12 5v14M5 12h14",
  x: "M6 6l12 12M18 6L6 18",
  book: "M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20a7 7 0 0 1 14 0",
  answer: "M20 11.500a7.500 7.500 0 0 1-7.500 7.500c-1.200 0-2.300-.25-3.300-.7L4 20l1.700-4.600A7.500 7.500 0 1 1 20 11.500zM9.200 11.700l2.200 2.200 4-4.200",
  home: "M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.500A1.5 1.5 0 0 1 4 19z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.500V12l3 2",
};
export const Icon = ({ n, fill }: { n: string; fill?: boolean }) => (
  <svg viewBox="0 0 24 24" width="1.375em" height="1.375em" fill={fill ? "currentColor" : "none"} stroke={fill ? "none" : "currentColor"}
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={PATHS[n]} /></svg>
);

/** A number is enough to call, so a person may have no name yet. */
export const title = (p: PersonView) => p.name || p.phoneMasked;
export const Avatar = ({ name, big }: { name: string; big?: boolean }) => (
  <span className={`avatar ${big ? "big" : ""}`} aria-hidden>{[...name.trim()][0]?.toUpperCase() ?? <Icon n="book" />}</span>
);

/** Seconds since the call began, counting while it runs. */
export function Timer({ call }: { call: Call }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - (call.started_at ?? now)) / 1000));
  return <span className="timer">{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}</span>;
}

export function RoundCall({ p, busy, onCall }: { p: PersonView; busy: boolean; onCall: (p: PersonView) => void }) {
  return (
    <button className="round-call" disabled={!!p.active || busy} onClick={() => onCall(p)} aria-label={`${title(p)} ko call karo`}><Icon n="phone" fill /></button>
  );
}

/** Speak a question in Hindi instead of typing it. Hidden where the browser cannot do it. */
export function MicButton({ onText, label }: { onText: (t: string) => void; label: string }) {
  const [can, setCan] = useState(false);
  const [on, setOn] = useState(false);
  const rec = useRef<any>(null);
  useEffect(() => {
    setCan("webkitSpeechRecognition" in window || "SpeechRecognition" in window);
    return () => rec.current?.abort?.();
  }, []);
  if (!can) return null;
  return (
    <button
      type="button" className={`ghost ${on ? "live" : ""}`} aria-label={on ? "Sun raha hai" : label} title={label}
      onClick={() => {
        if (on) return rec.current?.stop();
        const R = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        const r = (rec.current = new R());
        r.lang = "hi-IN";
        r.onresult = (e: any) => onText(e.results[0][0].transcript);
        r.onend = r.onerror = () => setOn(false);
        r.start();
        setOn(true);
      }}
    ><Icon n="mic" /></button>
  );
}
