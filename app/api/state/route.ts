import { NextResponse } from "next/server";
import { pinNeeded, signedIn } from "@/lib/auth";
import { MAX_CALLS_PER_DAY, missingSetup, providerName } from "@/lib/config";
import { callsToday, history, listPeople, recentCalls, tick } from "@/lib/engine";
import { publicKey } from "@/lib/push";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The open app asks this every few seconds. It also moves calls forward, so schedules run while the app is open. */
export async function POST(req: Request) {
  const mode = providerName();
  try {
    if (!(await signedIn())) return NextResponse.json({ mode, locked: true, missing: missingSetup() });
    const { personId } = await req.json().catch(() => ({}));
    await tick();
    const [people, recent, today, past, pushKey] = await Promise.all([
      listPeople(), recentCalls(), callsToday(), typeof personId === "string" ? history(personId) : null, publicKey(),
    ]);
    return NextResponse.json({
      mode, locked: false, pin: pinNeeded(), missing: missingSetup(), people, recent, callsToday: today, maxCalls: MAX_CALLS_PER_DAY(),
      history: past && { personId, calls: past }, pushKey, now: Date.now(),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ mode, missing: missingSetup(), error: "Server se jawab nahi aaya" }, { status: 500 });
  }
}
