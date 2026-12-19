import { guarded } from "@/lib/api";
import { callNow } from "@/lib/engine";

export const maxDuration = 60;
export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  guarded(async (owner) => {
    const b = await req.json().catch(() => ({}));
    return { callId: await callNow((await params).id, typeof b?.scenario === "string" ? b.scenario : undefined, owner) };
  });
