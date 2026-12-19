import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { OWNER, openAccess, providerName } from "./config.ts";
import { metaGet, metaSet } from "./db.ts";

const COOKIE = "zpk";
const GUEST = "zpk_me";
const pin = () => (process.env.APP_PIN || "").trim();
const token = () => createHmac("sha256", pin()).update("zara-pata-karo-session").digest("hex");
const same = (a: string, b: string) => {
  const h = (s: string) => createHmac("sha256", "compare").update(s).digest();
  return timingSafeEqual(h(a), h(b));
};

/** Only the demo, where no phone can ring, may run without a PIN. */
export const pinNeeded = () => providerName() !== "demo" || !!pin();

/**
 * Whose list this phone sees: the owner's, a guest's own, or none (locked).
 * A guest needs no sign-up. Their phone holds a long random key, and only its fingerprint is stored here.
 */
export async function whoami(): Promise<string | null> {
  // A public demo link has no PIN, so each visitor gets a list of their own instead of one everybody can read.
  const publicDemo = !pinNeeded() && !!process.env.VERCEL;
  if (!pinNeeded() && !publicDemo) return OWNER;
  const jar = await cookies();
  const c = jar.get(COOKIE)?.value;
  if (pin() && c && same(c, token())) return OWNER;
  if (!openAccess() && !publicDemo) return null;
  let key = jar.get(GUEST)?.value;
  if (!key || !/^[a-f0-9]{48}$/.test(key)) key = randomBytes(24).toString("hex");
  // Set again on every visit, so a list in daily use never expires.
  jar.set(GUEST, key, { httpOnly: true, sameSite: "lax", secure: !!process.env.VERCEL, path: "/", maxAge: 60 * 60 * 24 * 365 });
  return `g:${createHash("sha256").update(key).digest("hex")}`;
}

const TRIES = 8;
const WINDOW = 10 * 60_000;
export async function signIn(given: string): Promise<{ ok: boolean; error?: string }> {
  if (!pin()) return { ok: false, error: "APP_PIN abhi set nahi hai" };
  const ip = ((await headers()).get("x-forwarded-for") || "local").split(",")[0].trim().slice(0, 60);
  const key = `login:${ip}`;
  const now = Date.now();
  const past = ((await metaGet<number[]>(key)) ?? []).filter((t) => t > now - WINDOW);
  if (past.length >= TRIES) return { ok: false, error: "Bahut baar galat PIN. 10 minute baad try karo." };
  if (!same(given.trim(), pin())) {
    await metaSet(key, [...past, now]);
    return { ok: false, error: "PIN galat hai" };
  }
  (await cookies()).set(COOKIE, token(), {
    httpOnly: true, sameSite: "lax", secure: !!process.env.VERCEL, path: "/", maxAge: 60 * 60 * 24 * 60,
  });
  return { ok: true };
}

export async function cronAllowed(req: Request): Promise<boolean> {
  const secret = (process.env.CRON_SECRET || "").trim();
  const given = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return secret.length >= 16 && same(given, secret);
}
