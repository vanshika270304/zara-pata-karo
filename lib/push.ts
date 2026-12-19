import { generateVAPIDKeys, sendNotification } from "web-push";
import { getDb, json, metaGet } from "./db.ts";

interface Keys { publicKey: string; privateKey: string }

/** Keys for phone notifications are made once and kept in the database, so there is nothing to set up. */
async function keys(): Promise<Keys> {
  const have = await metaGet<Keys>("vapid");
  if (have) return have;
  await (await getDb()).q("insert into meta (key,value) values ('vapid',$1::text::jsonb) on conflict (key) do nothing", [
    json(generateVAPIDKeys()),
  ]);
  return (await metaGet<Keys>("vapid"))!;
}
export const publicKey = async () => (await keys()).publicKey;

export async function saveSub(sub: any, owner: string): Promise<boolean> {
  const ok =
    typeof sub?.endpoint === "string" && /^https:\/\//.test(sub.endpoint) && sub.endpoint.length < 1000 && sub.keys?.p256dh && sub.keys?.auth;
  if (!ok) return false;
  const clean = { endpoint: sub.endpoint, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } };
  await (await getDb()).q(
    "insert into push_subs (endpoint,sub,created_at,owner) values ($1,$2::text::jsonb,$3,$4) on conflict (endpoint) do update set sub=excluded.sub, owner=excluded.owner",
    [clean.endpoint, json(clean), Date.now(), owner],
  );
  return true;
}

export async function sendPush(owner: string, n: { title: string; body: string; tag: string; url: string; urgent?: boolean }) {
  const db = await getDb();
  const subs = await db.q<{ endpoint: string; sub: any }>("select endpoint, sub from push_subs where owner=$1 order by created_at desc limit 20", [owner]);
  if (!subs.length) return;
  const vapidDetails = { subject: "https://zara-pata-karo.example.com", ...(await keys()) };
  await Promise.all(subs.map(async ({ endpoint, sub }) => {
    try {
      await sendNotification(sub, json(n), { vapidDetails, TTL: 3600, timeout: 8000, urgency: n.urgent ? "high" : "normal" });
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await db.q("delete from push_subs where endpoint=$1", [endpoint]);
    }
  }));
}
