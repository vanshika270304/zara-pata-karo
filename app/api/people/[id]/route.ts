import { bad, guarded } from "@/lib/api";
import { getDb, json } from "@/lib/db";
import { getPerson } from "@/lib/engine";
import { readPerson } from "@/lib/validate";

type Ctx = { params: Promise<{ id: string }> };

/** Only used to dial by hand when something is urgent. */
export const GET = (_: Request, { params }: Ctx) =>
  guarded(async () => {
    const p = await getPerson((await params).id);
    return p ? { tel: `tel:+91${p.phone}` } : bad("Ye banda nahi mila", 404);
  });

export const PUT = (req: Request, { params }: Ctx) =>
  guarded(async () => {
    const { id } = await params;
    const old = await getPerson(id);
    if (!old) return bad("Ye banda nahi mila", 404);
    const r = readPerson(await req.json().catch(() => null), old.phone);
    if ("error" in r) return bad(r.error);
    const p = r.ok;
    const now = Date.now();
    const changed = json(p.schedule) !== json(old.schedule);
    if (changed && p.schedule.type === "once" && p.schedule.atMs < now) return bad("Ye time nikal chuka hai. Aage ka time chuno.");
    await (await getDb()).q(
      `update people set name=$2, phone=$3, role=$4, asker=$5, kind=$6, questions=$7::text::jsonb, schedule=$8::text::jsonb,
       schedule_on=$9, schedule_set_at=$10 where id=$1`,
      [id, p.name, p.phone, p.role, p.asker, p.kind, json(p.questions), json(p.schedule), changed ? true : old.schedule_on, changed ? now : old.schedule_set_at],
    );
    return { id };
  });

/** Pause or resume the schedule. Resuming never places calls that were missed while paused. */
export const PATCH = (req: Request, { params }: Ctx) =>
  guarded(async () => {
    const { id } = await params;
    const on = (await req.json().catch(() => ({})))?.schedule_on === true;
    const db = await getDb();
    await db.q("update people set schedule_on=$2, schedule_set_at=$3 where id=$1", [id, on, Date.now()]);
    if (!on) await db.q("update calls set status='cancelled' where person_id=$1 and status='waiting'", [id]);
  });

export const DELETE = (_: Request, { params }: Ctx) =>
  guarded(async () => {
    await (await getDb()).q("delete from people where id=$1", [(await params).id]);
  });
