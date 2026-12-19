import { NextResponse } from "next/server";
import { whoami } from "./auth.ts";
import { UserError } from "./engine.ts";

export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Every private route goes through here: it learns whose list it may touch, and errors come back as one readable line. */
export async function guarded(fn: (owner: string) => Promise<unknown>) {
  try {
    const owner = await whoami();
    if (!owner) return bad("Pehle PIN daalo", 401);
    const out = await fn(owner);
    return out instanceof NextResponse ? out : NextResponse.json(out ?? { ok: true });
  } catch (e) {
    if (e instanceof UserError) return bad(e.message);
    console.error(e);
    return bad("Kuch gadbad ho gayi. Dobara try karo.", 500);
  }
}
