import type { Schedule } from "./types.ts";
import { SLOT_GRACE_MS } from "./config.ts";

// India has one time zone and no clock changes, so a fixed offset is exact.
const IST = 5.5 * 3600_000;
const DAY = 86_400_000;
const HOUR = 3_600_000;

export const istDayStart = (ms: number) => Math.floor((ms + IST) / DAY) * DAY - IST;
export const hm = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return (h * 60 + m) * 60_000;
};

function slotsOfDay(s: Schedule, dayStart: number): number[] {
  // 1 January 1970 was a Thursday.
  const weekday = (Math.floor((dayStart + IST) / DAY) + 4) % 7;
  if ("days" in s && s.days && !s.days.includes(weekday)) return [];
  if (s.type === "daily") return [dayStart + hm(s.at)];
  if (s.type === "hourly") {
    const out: number[] = [];
    for (let t = hm(s.from); t <= hm(s.to); t += HOUR) out.push(dayStart + t);
    return out;
  }
  return [];
}

/** The slot that should be called right now, if any. Slots from before the schedule was saved never count. */
export function dueSlot(s: Schedule, setAt: number, now: number): number | null {
  if (s.type === "tap") return null;
  const candidates =
    s.type === "once" ? [s.atMs] : [...slotsOfDay(s, istDayStart(now) - DAY), ...slotsOfDay(s, istDayStart(now))];
  const due = candidates.filter((t) => t <= now && t > now - SLOT_GRACE_MS && t >= setAt);
  return due.length ? Math.max(...due) : null;
}

/** The next time a call will go out on its own. */
/** "21 Dec" */
export const sayDate = (ms: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" }).format(ms);

/** "3:40 pm", or "Kal 12:10 am" when it falls on the next day. */
export function sayTime(ms: number, now: number): string {
  const t = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true }).format(ms);
  return istDayStart(ms) > istDayStart(now) ? `Kal ${t}` : t;
}

export function nextSlot(s: Schedule, now: number): number | null {
  if (s.type === "tap") return null;
  if (s.type === "once") return s.atMs > now ? s.atMs : null;
  const d = istDayStart(now);
  for (let i = 0; i <= 7; i++) {
    const t = slotsOfDay(s, d + i * DAY).find((x) => x > now);
    if (t) return t;
  }
  return null;
}
