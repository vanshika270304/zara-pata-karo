import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { providerName } from "./config.ts";
import { metaGet, metaSet } from "./db.ts";

const COOKIE = "zpk";
const pin = () => (process.env.APP_PIN || "").trim();
const token = () => createHmac("sha256", pin()).update("zara-pata-karo-session").digest("hex");
const same = (a: string, b: string) => {
  const h = (s: string) => createHmac("sha256", "compare").update(s).digest();
  return timingSafeEqual(h(a), h(b));
};

/** Only the demo, where no phone can ring, may run without a PIN. */
export const pinNeeded = () => providerName() !== "demo" || !!pin();

export async function signedIn(): Promise<boolean> {
  if (!pinNeeded()) return true;
  if (!pin()) return false;
  const c = (await cookies()).get(COOKIE)?.value;
  return !!c && same(c, token());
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
