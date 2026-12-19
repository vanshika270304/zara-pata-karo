/** On a laptop there is no outside timer, so the server runs the schedule itself. On Vercel /api/cron does it. */
export async function register() {
  // Next only leaves server code out of its edge bundle when the import sits inside this exact check.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (process.env.VERCEL) return;
    const g = globalThis as unknown as { __zpkTimer?: NodeJS.Timeout };
    if (g.__zpkTimer) return;
    const { tick } = await import("./lib/engine");
    g.__zpkTimer = setInterval(() => void tick().catch((e) => console.error("tick", e)), 10_000);
  }
}
