import { bad, guarded } from "@/lib/api";
import { saveSub } from "@/lib/push";

export const POST = (req: Request) =>
  guarded(async (owner) => ((await saveSub(await req.json().catch(() => null), owner)) ? { ok: true } : bad("Notification chalu nahi hua")));
