import { bad, guarded } from "@/lib/api";
import { saveSub } from "@/lib/push";

export const POST = (req: Request) =>
  guarded(async () => ((await saveSub(await req.json().catch(() => null))) ? { ok: true } : bad("Notification chalu nahi hua")));
