import type { Outcome } from "../types.ts";

export interface StartInput {
  callId: string;
  phone: string; // 10 digits
  scenario?: string; // demo only
  context: Record<string, string>;
}

/** "maybeStarted" means we cannot tell if the phone is already ringing, so nobody may dial again. */
export class StartError extends Error {
  maybeStarted: boolean;
  constructor(message: string, maybeStarted = false) {
    super(message);
    this.maybeStarted = maybeStarted;
  }
}

export interface CallProvider {
  start(input: StartInput): Promise<string>;
  check(providerId: string, callId: string): Promise<Outcome>;
}

export async function http(url: string, init: RequestInit, ms = 20_000) {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(ms), cache: "no-store" });
  } catch (e) {
    const code = (e as any)?.cause?.code ?? "";
    // Refused or not found: the request never arrived. Anything else may have.
    throw new StartError("Calling service se connect nahi hua", !/ECONNREFUSED|ENOTFOUND|EAI_AGAIN/.test(code));
  }
}

const bool = (v: unknown): boolean | undefined =>
  typeof v === "boolean" ? v : /^(true|yes|haan)$/i.test(String(v ?? "")) ? true : /^(false|no|nahi)$/i.test(String(v ?? "")) ? false : undefined;
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const str = (v: unknown) => (v === null || v === undefined || typeof v === "object" ? "" : String(v));

/** Both calling services use the same field names, see scripts/setup-bolna.mjs. */
export function readFields(f: Record<string, unknown>) {
  return {
    summary: str(f.summary_line),
    answers: [1, 2, 3, 4].map((i) => str(f[`answer_${i}`])),
    clear: bool(f.clear_answer) ?? false,
    theirWords: str(f.their_words),
    situation: str(f.new_situation),
    hasProblem: bool(f.has_problem) ?? false,
    problem: str(f.problem_summary),
    safety: bool(f.safety_issue) ?? false,
    message: str(f.message_for_owner),
    millRunning: bool(f.mill_running) ?? null,
    piecesTotal: num(f.pieces_total),
    piecesHour: num(f.pieces_this_hour),
    size: str(f.size_running),
    loading: str(f.loading),
  };
}
export const hasFields = (f: Record<string, unknown>) =>
  ["summary_line", "answer_1", "clear_answer", "their_words"].some((k) => f[k] !== undefined && f[k] !== null);
