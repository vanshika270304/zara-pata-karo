import { randomUUID } from "node:crypto";
import { bad, guarded } from "@/lib/api";
import { getDb, json } from "@/lib/db";
import { readPerson } from "@/lib/validate";

export const POST = (req: Request) =>
  guarded(async () => {
    const r = readPerson(await req.json().catch(() => null));
    if ("error" in r) return bad(r.error);
    const p = r.ok;
    const id = randomUUID();
    const now = Date.now();
    if (p.schedule.type === "once" && p.schedule.atMs < now) return bad("Ye time nikal chuka hai. Aage ka time chuno.");
    await (await getDb()).q(
      `insert into people (id,name,phone,role,asker,kind,questions,schedule,schedule_on,schedule_set_at,created_at)
       values ($1,$2,$3,$4,$5,$6,$7::text::jsonb,$8::text::jsonb,true,$9,$9)`,
      [id, p.name, p.phone, p.role, p.asker, p.kind, json(p.questions), json(p.schedule), now],
    );
    return { id };
  });
