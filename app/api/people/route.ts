import { randomUUID } from "node:crypto";
import { bad, guarded } from "@/lib/api";
import { GUEST_PEOPLE, OWNER } from "@/lib/config";
import { getDb, json } from "@/lib/db";
import { readPerson } from "@/lib/validate";

export const POST = (req: Request) =>
  guarded(async (owner) => {
    const r = readPerson(await req.json().catch(() => null));
    if ("error" in r) return bad(r.error);
    const p = r.ok;
    const id = randomUUID();
    const now = Date.now();
    if (p.schedule.type === "once" && p.schedule.atMs < now) return bad("Ye time nikal chuka hai. Aage ka time chuno.");
    const db = await getDb();
    if (owner !== OWNER) {
      const [{ n }] = await db.q<{ n: number }>("select count(*)::int as n from people where owner=$1", [owner]);
      if (n >= GUEST_PEOPLE) return bad(`${GUEST_PEOPLE} log save ho chuke hain. Pehle kisi ko hatao.`);
    }
    await db.q(
      `insert into people (owner,id,name,phone,role,asker,kind,questions,schedule,schedule_on,schedule_set_at,created_at)
       values ($10,$1,$2,$3,$4,$5,$6,$7::text::jsonb,$8::text::jsonb,true,$9,$9)`,
      [id, p.name, p.phone, p.role, p.asker, p.kind, json(p.questions), json(p.schedule), now, owner],
    );
    return { id };
  });
