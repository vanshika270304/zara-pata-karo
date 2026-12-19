import type { Person, Schedule } from "./types.ts";
import { hm } from "./time.ts";

/** Indian mobile numbers only, however they are typed. Null when it is not one. */
export function cleanPhone(raw: string): string | null {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const text = (v: unknown, max: number) => String(v ?? "").replace(/[{}<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

/** Counting pieces needs its own rules (a total never goes down). The questions say when, so nobody has to pick a type. */
const isMill = (qs: string[]) => qs.some((q) => /मिल (ठीक|चल|बंद|चालू|का|की|में|पर)(?=\s|$)|पीस|\bmill\b|\bpiece/i.test(q));

export type Input = Pick<Person, "name" | "phone" | "role" | "asker" | "kind" | "questions" | "schedule">;

export function readPerson(b: any, oldPhone?: string): { ok: Input } | { error: string } {
  const name = text(b?.name, 40);
  if (!name) return { error: "Naam likho" };
  const phone = String(b?.phone ?? "").trim() ? cleanPhone(b.phone) : (oldPhone ?? null);
  if (!phone) return { error: "Sahi Indian mobile number daalo (10 digit)" };
  const questions = (Array.isArray(b?.questions) ? b.questions : []).map((q: unknown) => text(q, 160)).filter(Boolean).slice(0, 4);
  if (!questions.length) return { error: "Kam se kam ek sawaal likho" };

  const s = b?.schedule ?? {};
  const picked = Array.isArray(s.days) ? [...new Set<number>(s.days.filter((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6))].sort() : [];
  const days = picked.length > 0 && picked.length < 7 ? { days: picked } : {};
  let schedule: Schedule;
  if (s.type === "hourly") {
    if (!TIME.test(s.from) || !TIME.test(s.to)) return { error: "Schedule ka time check karo" };
    if (hm(s.to) <= hm(s.from)) return { error: "Khatam hone ka time, shuru se baad ka hona chahiye" };
    schedule = { type: "hourly", from: s.from, to: s.to, ...days };
  } else if (s.type === "daily") {
    if (!TIME.test(s.at)) return { error: "Roz ka time check karo" };
    schedule = { type: "daily", at: s.at, ...days };
  } else if (s.type === "once") {
    if (!Number.isFinite(s.atMs)) return { error: "Call ka time chuno" };
    schedule = { type: "once", atMs: Number(s.atMs) };
  } else schedule = { type: "tap" };

  return { ok: { name, phone, role: text(b?.role, 60), asker: text(b?.asker, 40), kind: isMill(questions) ? "mill" : "general", questions, schedule } };
}
