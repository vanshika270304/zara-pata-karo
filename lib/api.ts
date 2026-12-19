import { NextResponse } from "next/server";
import { signedIn } from "./auth.ts";
import { UserError } from "./engine.ts";

export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Every private route goes through here: signed in, and errors come back as one readable line. */
export async function guarded(fn: () => Promise<unknown>) {
  try {
    if (!(await signedIn())) return bad("Pehle PIN daalo", 401);
    const out = await fn();
    return out instanceof NextResponse ? out : NextResponse.json(out ?? { ok: true });
  } catch (e) {
    if (e instanceof UserError) return bad(e.message);
    console.error(e);
    return bad("Kuch gadbad ho gayi. Dobara try karo.", 500);
  }
}
