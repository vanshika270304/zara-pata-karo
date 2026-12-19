import type { Line, Outcome } from "../types.ts";
import { hasFields, http, readFields, StartError, type CallProvider } from "./types.ts";

const base = () => (process.env.HALLOO_BASE_URL || "https://converse.tryhalloo.in").replace(/\/+$/, "");
const headers = () => ({ "Content-Type": "application/json", "X-API-Key": process.env.HALLOO_API_KEY!.trim() });

function readLines(run: any): Line[] {
  const events = run.logs?.realtime_feedback_events;
  if (!Array.isArray(events)) return [];
  const out: Line[] = [];
  for (const e of events) {
    const text = e?.payload?.text;
    if (typeof text !== "string" || !text.trim()) continue;
    const type = String(e.type ?? "");
    const who = /user-transcription/.test(type) ? "them" : /bot-text/.test(type) ? "ai" : null;
    if (!who || e.payload.final === false) continue;
    const last = out[out.length - 1];
    if (last?.who === who) last.text += ` ${text.trim()}`;
    else out.push({ who, text: text.trim() });
  }
  return out;
}

/** Only for our own calls: a steady voice (the "conversation" ones laugh and act) and less random replies. */
const models = () => ({
  llm: { settings: { temperature: 0.2 } },
  tts: { settings: { voice: process.env.HALLOO_VOICE?.trim() || "ritu_hi_customer_utility" } },
});

/** Pure, so the odd cases can be tested without calling anyone. */
export function readHallooRun(run: any, callId: string): Outcome {
  const g = run.gathered_context ?? {};
  // Our own id went out with the call. A run carrying another id is not this call.
  const ref = run.initial_context?.call_ref;
  if (ref && ref !== callId) throw new Error("Run does not belong to this call");

  const code = String(g.call_disposition || g.mapped_call_disposition || "").toLowerCase();
  const fields = { ...g, ...(g.extracted_variables && typeof g.extracted_variables === "object" ? g.extracted_variables : {}) };
  const seconds = Number(run.cost_info?.call_duration_seconds ?? NaN);
  const missed = { extracted: {}, transcript: [] as Line[], seconds: Number.isFinite(seconds) ? seconds : null };

  if (/^no[-_ ]?answer|not[-_ ]answered/.test(code)) return { state: "ended", result: "no_answer", ...missed };
  if (code === "busy") return { state: "ended", result: "busy", ...missed };
  if (/^(failed|canceled|cancelled|error)$/.test(code)) return { state: "ended", result: "failed", error: code, ...missed };
  if (!run.is_completed) return { state: "running" };

  const transcript = readLines(run);
  if (/voicemail/.test(code)) return { state: "ended", result: "voicemail", ...missed, transcript };
  if (!hasFields(fields)) {
    if (seconds === 0) return { state: "ended", result: "no_answer", ...missed };
    return { state: "finalizing" };
  }
  const result = /wrong/.test(code) ? "wrong_person" : /busy|callback/.test(code) ? "busy_person" : "answered";
  const extracted = readFields(fields);
  if (code === "emergency") extracted.safety = true; // the agent ended the call because of danger
  return { state: "ended", result, extracted, transcript, seconds: missed.seconds };
}

export const halloo: CallProvider = {
  async start({ callId, phone, context }) {
    const res = await http(`${base()}/api/v1/public/agent/${encodeURIComponent(process.env.HALLOO_TRIGGER_PATH!.trim())}`, {
      method: "POST", headers: headers(),
      body: JSON.stringify({ phone_number: `+91${phone}`, initial_context: { ...context, call_ref: callId }, model_overrides: models() }),
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok || !body.workflow_run_id) {
      const why = res.status === 401 || res.status === 403 ? "Halloo API key galat hai" : res.status === 404 ? "Halloo agent nahi mila" : "Halloo ne call lene se mana kiya";
      throw new StartError(`${why} (${res.status})`, res.ok || res.status >= 500);
    }
    return String(body.workflow_run_id);
  },
  async check(id, callId) {
    const res = await http(`${base()}/api/v1/workflow/${process.env.HALLOO_WORKFLOW_ID!.trim()}/runs/${id}`, { headers: headers() });
    if (!res.ok) throw new Error(`Halloo run ${res.status}`);
    return readHallooRun(await res.json(), callId);
  },
};
