export type ProviderName = "demo" | "halloo" | "bolna";

const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

export function providerName(): ProviderName {
  const p = (process.env.CALL_PROVIDER || "demo").trim().toLowerCase();
  return p === "halloo" || p === "bolna" ? p : "demo";
}

/** Everything still missing before this setup may place a call. Names only, never values. */
export function missingSetup(): string[] {
  const need: Record<ProviderName, string[]> = {
    demo: [],
    halloo: ["HALLOO_API_KEY", "HALLOO_TRIGGER_PATH", "HALLOO_WORKFLOW_ID"],
    bolna: ["BOLNA_API_KEY", "BOLNA_AGENT_ID"],
  };
  const p = providerName();
  const missing = need[p].filter((k) => !process.env[k]?.trim());
  if (p !== "demo" && (process.env.APP_PIN || "").trim().length < 6) missing.push("APP_PIN (kam se kam 6 digit)");
  if (process.env.VERCEL && !process.env.DATABASE_URL) missing.push("DATABASE_URL");
  return missing;
}

export const MAX_CALLS_PER_DAY = () => num(process.env.MAX_CALLS_PER_DAY, 40);
export const RETRY_MS = () => num(process.env.RETRY_SECONDS, providerName() === "demo" ? 20 : 180) * 1000;
/** A scheduled call older than this is skipped, not placed late. */
export const SLOT_GRACE_MS = 10 * 60_000;
/** No result after this long: say so honestly. */
export const LOST_AFTER_MS = 6 * 60_000;
export const FINALIZE_WAIT_MS = 20_000;
