import type { Kind, Schedule } from "./types.ts";

/**
 * Ten everyday calls. One tap fills the question, and the usual timing for the ones that repeat.
 * Each question asks one thing: the AI asks "kab tak?" by itself, and only when the answer is no.
 */
export const IDEAS: { label: string; questions: string[]; schedule?: Schedule }[] = [
  { label: "Maal kab aayega?", questions: ["आज माल कितने बजे तक आएगा?"] },
  { label: "Kitni der mein?", questions: ["आप कितनी देर में पहुँचेंगे?"] },
  { label: "Kaam ho gaya?", questions: ["काम हो गया क्या?"] },
  { label: "Order ready hai?", questions: ["मेरा ऑर्डर तैयार है क्या?"] },
  { label: "Payment kab?", questions: ["पेमेंट कब तक हो जाएगा?"] },
  { label: "Dukaan khuli hai?", questions: ["दुकान अभी खुली है क्या?"] },
  { label: "Aaj aa rahe ho?", questions: ["आज आप काम पर आ रहे हैं ना?"], schedule: { type: "daily", at: "09:00", days: [1, 2, 3, 4, 5, 6] } },
  { label: "Aaj ki sale", questions: ["आज की सेल कितनी हुई?"], schedule: { type: "daily", at: "20:30" } },
  { label: "Dawai li?", questions: ["दवाई ले ली क्या?"], schedule: { type: "daily", at: "20:00" } },
  { label: "Mill ka haal", questions: ["मिल ठीक चल रही है ना?", "सुबह से अब तक टोटल कितने पीस बने?"], schedule: { type: "hourly", from: "08:00", to: "20:00" } },
];

/** Extra rules the voice agent gets for a mill. Learned from yesterday's real calls. */
export function callRules(kind: Kind, lastTotal: number | null): string {
  if (kind !== "mill") return "No special rules for this person.";
  return [
    "This is a steel mill floor: loud, busy, hot steel. Keep it very short. Background talk is noise, not an answer.",
    lastTotal !== null
      ? `On the last call today the total since morning was ${lastTotal}. A total since morning never goes down. If they say a number below ${lastTotal}, ask once whether it is only this hour or the total since morning. Never calculate anything yourself.`
      : "This is the first count today. Take the number they say as the total since morning, unless they say it is only for this hour. Never calculate anything yourself.",
    "If the mill is stopped, ask one at a time: what happened, since when, how long until it restarts, pieces made before it stopped. Skip the other questions.",
    "Lunch, shift change and roll change are planned stops, not breakdowns. Still report them as stopped.",
    "A size is two numbers, width and thickness. It is never a piece count.",
  ].join(" ");
}
