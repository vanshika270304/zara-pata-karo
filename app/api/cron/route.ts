import { NextResponse } from "next/server";
import { cronAllowed } from "@/lib/auth";
import { tick } from "@/lib/engine";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** A one-minute timer calls this, so schedules run with every screen closed. */
async function run(req: Request) {
  if (!(await cronAllowed(req))) return NextResponse.json({ error: "no" }, { status: 401 });
  await tick();
  return NextResponse.json({ ok: true });
}
export { run as GET, run as POST };
