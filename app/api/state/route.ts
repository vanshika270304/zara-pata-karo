import { NextResponse } from "next/server";
import { whoami } from "@/lib/auth";
import { OWNER, missingSetup, providerName } from "@/lib/config";
import { history, listPeople, recentCalls, tick } from "@/lib/engine";
import { publicKey } from "@/lib/push";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The open app asks this every few seconds. It also moves calls forward, so schedules run while the app is open. */
export async function POST(req: Request) {
  const mode = providerName();
  try {
    const owner = await whoami();
    if (!owner) return NextResponse.json({ mode, locked: true, missing: missingSetup() });
    const { personId } = await req.json().catch(() => ({}));
    await tick();
    const [people, recent, past, pushKey] = await Promise.all([
      listPeople(owner), recentCalls(owner), typeof personId === "string" ? history(personId, owner) : null, publicKey(),
    ]);
    return NextResponse.json({
      mode, locked: false, guest: owner !== OWNER, missing: missingSetup(), people, recent,
      history: past && { personId, calls: past }, pushKey, now: Date.now(),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ mode, missing: missingSetup(), error: "Server se jawab nahi aaya" }, { status: 500 });
  }
}
