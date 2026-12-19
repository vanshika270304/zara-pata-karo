import { NextResponse } from "next/server";
import { signIn } from "@/lib/auth";
import { bad } from "@/lib/api";

export async function POST(req: Request) {
  const { pin } = await req.json().catch(() => ({ pin: "" }));
  const r = await signIn(String(pin ?? ""));
  return r.ok ? NextResponse.json({ ok: true }) : bad(r.error!, 401);
}
