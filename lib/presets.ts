import type { Kind } from "./types.ts";

/** One tap fills a ready question in Hindi. */
export const IDEAS = [
  { label: "Maal kab aayega?", questions: ["आज माल कितने बजे तक आएगा?"] },
  { label: "Kitne baje aaoge?", questions: ["आप कितने बजे तक आएँगे?"] },
  { label: "Mill ka haal", questions: ["मिल ठीक चल रही है ना? कोई प्रॉब्लम?", "सुबह से अब तक टोटल कितने पीस बने?"] },
  { label: "Kaam ho gaya?", questions: ["काम हो गया क्या? नहीं तो कब तक होगा?"] },
] as const;

/** Extra rules the voice agent gets for a mill. Learned from yesterday's real calls. */
export function callRules(kind: Kind, lastTotal: number | null): string {
  if (kind !== "mill") return "No special rules for this person.";
  return [
    "This is a steel mill floor: loud, busy, hot steel. Keep it very short. Background talk is noise, not an answer.",
    lastTotal !== null
      ? `On the last call today the total since morning was ${lastTotal}. A total since morning never goes down. If they say a number below ${lastTotal}, ask once whether it is only this hour or the total since morning. Never calculate anything yourself.`
      : "This is the first count today. When they say a number, ask once whether it is the total since morning, if they did not say. Never calculate anything yourself.",
    "If the mill is stopped, ask one at a time: what happened, since when, how long until it restarts, pieces made before it stopped. Skip the other questions.",
    "Lunch, shift change and roll change are planned stops, not breakdowns. Still report them as stopped.",
    "A size is two numbers, width and thickness. It is never a piece count.",
  ].join(" ");
}
