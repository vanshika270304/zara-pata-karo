import type { Line, Outcome } from "../types.ts";
import { hasFields, http, readFields, StartError, type CallProvider } from "./types.ts";

const API = "https://api.bolna.ai";
const headers = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${process.env.BOLNA_API_KEY!.trim()}` });

const FIELD =
  /^(summary_line|answer_[1-4]|clear_answer|their_words|new_situation|has_problem|problem_summary|safety_issue|message_for_owner|mill_running|pieces_total|pieces_this_hour|size_running|loading|outcome)$/;

/** Bolna nests extractions by group and can wrap each value, so look for our names wherever they are. */
function flatten(v: any, out: Record<string, unknown> = {}): Record<string, unknown> {
  if (!v || typeof v !== "object") return out;
  for (const [k, raw] of Object.entries<any>(v)) {
    const key = k.trim().toLowerCase().replace(/\s+/g, "_");
    if (FIELD.test(key)) out[key] = raw && typeof raw === "object" ? (raw.subjective ?? raw.objective ?? raw.value ?? null) : raw;
    else flatten(raw, out);
  }
  return out;
}

export function readBolnaRun(run: any): Outcome {
  const s = String(run.status ?? "");
  const why = String(run.termination_reason ?? "");
  const secs = run.conversation_duration ?? null;
  const none = { extracted: {}, transcript: [] as Line[], seconds: secs };
  if (s === "no-answer") return { state: "ended", result: "no_answer", ...none };
  if (s === "busy") return { state: "ended", result: "busy", ...none };
  if (s === "balance-low") return { state: "ended", result: "failed", error: "Bolna ka balance khatam hai", ...none };
  if (/^(failed|canceled|stopped|error)$/.test(s)) return { state: "ended", result: "failed", error: s, ...none };
  if (s === "call-disconnected") return { state: "finalizing" };
  if (s !== "completed") return { state: "running", stage: s === "in-progress" ? "talking" : "ringing" };
  if (run.answered_by_voice_mail || /voicemail/.test(why)) return { state: "ended", result: "voicemail", ...none };

  const transcript: Line[] = String(run.transcript ?? "").split("\n").flatMap((l) => {
    const m = l.match(/^(assistant|user):\s*(.+)$/i);
    return m ? [{ who: m[1].toLowerCase() === "user" ? ("them" as const) : ("ai" as const), text: m[2] }] : [];
  });
  const f = flatten(run.extracted_data);
  if (!hasFields(f)) return { state: "finalizing" };
  const oc = String(f.outcome ?? "");
  return {
    state: "ended",
    result: /wrong/.test(oc) ? "wrong_person" : /voicemail/.test(oc) ? "voicemail" : /busy/.test(oc) ? "busy_person" : "answered",
    extracted: readFields(f), transcript, seconds: secs,
  };
}

export const bolna: CallProvider = {
  async start({ callId, phone, context }) {
    const res = await http(`${API}/call`, {
      method: "POST", headers: headers(),
      body: JSON.stringify({
        agent_id: process.env.BOLNA_AGENT_ID!.trim(), recipient_phone_number: `+91${phone}`,
        user_data: { ...context, call_ref: callId },
      }),
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok || !body.execution_id) {
      const why =
        res.status === 401 ? "Bolna API key galat hai"
        : /verified/i.test(String(body.message ?? "")) ? "Bolna trial sirf verified number par call karta hai. Pehle number verify karo"
        : "Bolna ne call lene se mana kiya";
      throw new StartError(`${why} (${res.status})`, res.ok || res.status >= 500);
    }
    return String(body.execution_id);
  },
  async check(id) {
    const res = await http(`${API}/executions/${encodeURIComponent(id)}`, { headers: headers() });
    if (!res.ok) throw new Error(`Bolna execution ${res.status}`);
    return readBolnaRun(await res.json());
  },
};
