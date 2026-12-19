import type { Extracted, Line, Outcome } from "../types.ts";
import { SCENARIOS } from "../scenarios.ts";
import type { CallProvider } from "./types.ts";

const L = (...t: string[]): Line[] => t.map((text, i) => ({ who: i % 2 ? "them" : "ai", text }));
const speed = () => Number(process.env.DEMO_SPEED || 1);

/** No phone rings here. Every result is made up, and every screen says DEMO while this is on. */
export const demo: CallProvider = {
  async start({ scenario, context }) {
    const s = scenario && scenario in SCENARIOS ? scenario : "ok";
    return ["demo", s, context.kind, context.last_total || "0", Date.now()].join(":");
  },
  async check(id): Promise<Outcome> {
    const [, s, kind, last, at] = id.split(":");
    const t = (Date.now() - Number(at)) * speed();
    if (t < 2500) return { state: "running", stage: "ringing" };
    if (s === "noanswer")
      return t < 6000 ? { state: "running", stage: "ringing" } : { state: "ended", result: "no_answer", extracted: {}, transcript: [] };
    if (t < 8000) return { state: "running", stage: "talking" };
    if (s === "voicemail") return { state: "ended", result: "voicemail", extracted: {}, transcript: [] };
    const end = (extracted: Extracted, transcript: Line[], seconds: number): Outcome => ({ state: "ended", result: "answered", extracted, transcript, seconds });
    const hi = "नमस्ते जी, ये AI असिस्टेंट का कॉल है।";

    if (s === "emergency")
      return end(
        { safety: true, problem: "Ek ladke ka haath jal gaya", millRunning: false, theirWords: "ek ladke ka haath jal gaya" },
        L(`${hi} सब ठीक चल रहा है ना?`, "अरे, एक लड़के का हाथ जल गया!", "पहले सबको सुरक्षित रखिए। मैं अभी बता रही हूँ।"), 14,
      );

    if (kind === "mill") {
      const total = Number(last) + 45;
      if (s === "problem")
        return end(
          { millRunning: false, hasProblem: true, problem: "Roll toot gaya, 1:40 se band, aadha ghanta lagega", piecesTotal: total, answers: ["Band hai, roll toot gaya", `${total} piece`] },
          L(`${hi} मिल ठीक चल रही है ना?`, "नहीं, रोल टूट गया है", "अरे। कब से बंद है?", "एक चालीस से", "कितनी देर लगेगी?", "आधा घंटा", "बंद होने तक टोटल कितने बने थे?", String(total)), 41,
        );
      if (s === "vague")
        return end(
          { millRunning: true, piecesTotal: -1, answers: ["Chal rahi hai", ""], theirWords: "dekh kar batata hoon" },
          L(`${hi} मिल ठीक चल रही है ना?`, "हाँ हाँ चल रही है", "सुबह से टोटल कितने पीस बने?", "देख कर बताता हूँ", "अंदाज़ा बता दीजिए?", "अभी नहीं पता"), 27,
        );
      return end(
        { millRunning: true, piecesTotal: total, answers: ["Haan, theek chal rahi hai", `${total} piece`], clear: true },
        L(`${hi} मिल ठीक चल रही है ना?`, "हाँ, सब ठीक", "सुबह से टोटल कितने पीस बने?", String(total), `टोटल ${total}. सही है?`, "हाँ"), 24,
      );
    }
    if (s === "problem")
      return end({ hasProblem: true, problem: "Gaadi kharab ho gayi, aaj nahi aa payenge", answers: ["Aaj nahi"], clear: true },
        L(`${hi} आज कितने बजे तक?`, "गाड़ी ख़राब हो गई, आज नहीं आ पाएँगे"), 18);
    if (s === "vague")
      return end({ clear: false, answers: ["Aa raha hai"], theirWords: "bas aa raha hoon" },
        L(`${hi} आज कितने बजे तक?`, "बस आ रहा हूँ", "अंदाज़न कितनी देर लगेगी?", "अरे आ रहा हूँ ना", "ठीक है जी।"), 22);
    return end({ clear: true, summary: "20 minute mein aa raha hai", answers: ["20 minute mein"] },
      L(`${hi} आज कितने बजे तक?`, "बस आ रहा हूँ", "अंदाज़न कितनी देर लगेगी?", "बीस मिनट में", "बीस मिनट में। ठीक है ना?", "हाँ"), 23);
  },
};
