"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { istDayStart } from "@/lib/time";
import { SCENARIOS, type Scenario } from "@/lib/scenarios";
import type { Call, PersonView } from "@/lib/types";
import PersonForm from "./PersonForm";
import PersonPage from "./PersonPage";
import { Answers, CallLog, Saved } from "./Tabs";
import { api, headlineOf, Icon, isBad, severityOf, title } from "./ui";

interface State {
  mode: "demo" | "halloo" | "bolna"; locked: boolean; guest?: boolean; missing: string[]; people?: PersonView[]; recent?: Call[];
  history?: { personId: string; calls: Call[] } | null; pushKey?: string;
}
type Route = { at: "home" | "saved" | "calls" | "new" | "pin" } | { at: "person" | "edit"; id: string };

function readRoute(): Route {
  const [, a, b] = window.location.hash.split("/");
  if (a === "new" || a === "calls" || a === "saved" || a === "pin") return { at: a };
  if ((a === "p" || a === "edit") && b) return { at: a === "p" ? "person" : "edit", id: b };
  return { at: "home" };
}
const go = (hash: string) => { window.location.hash = hash; };

export default function App() {
  const [s, setS] = useState<State | null>(null);
  const [offline, setOffline] = useState(false);
  const [route, setRoute] = useState<Route>({ at: "home" });
  const [tab, setTab] = useState<"home" | "saved" | "calls">("home");
  const [wide, setWide] = useState(false);
  const [toast, setToast] = useState<{ text: string; bad?: boolean; id?: string } | null>(null);
  const [calling, setCalling] = useState<string | null>(null);
  const [scenario, setScenario] = useState<Scenario>("ok");
  const [bell, setBell] = useState(false);
  const seen = useRef<Map<string, string> | null>(null);
  const routeRef = useRef(route);
  routeRef.current = route;

  useEffect(() => {
    const onHash = () => {
      const r = readRoute();
      setRoute(r);
      if (r.at === "home" || r.at === "saved" || r.at === "calls") setTab(r.at);
      window.scrollTo(0, 0);
    };
    const mq = window.matchMedia("(min-width: 900px)");
    const onMq = () => setWide(mq.matches);
    onHash(); onMq();
    window.addEventListener("hashchange", onHash); mq.addEventListener("change", onMq);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    setBell("Notification" in window && Notification.permission === "default");
    return () => { window.removeEventListener("hashchange", onHash); mq.removeEventListener("change", onMq); };
  }, []);

  const people = s?.people ?? [];
  const order = (p: PersonView) => (severityOf(p.last) === "emergency" ? 0 : isBad(p.last) ? 1 : 2);
  const sorted = [...people].sort((a, b) => order(a) - order(b));
  const shownId = route.at === "person" || route.at === "edit" ? route.id : wide && route.at !== "new" ? sorted[0]?.id : undefined;
  const shown = people.find((p) => p.id === shownId);

  /** New answers become a message on screen, and a phone notification if allowed. */
  const announce = useCallback((next: PersonView[]) => {
    const before = seen.current;
    seen.current = new Map(next.map((p) => [p.id, p.last?.id ?? ""]));
    if (!before) return;
    for (const p of next) {
      if (!p.last || !before.has(p.id) || before.get(p.id) === p.last.id) continue;
      const line = headlineOf(p.last);
      const r = routeRef.current;
      // Already looking at this answer: the page itself shows it.
      if (!(r.at === "person" && r.id === p.id)) setToast({ text: `${title(p)}: ${line}`, bad: isBad(p.last), id: p.id });
      if ("Notification" in window && Notification.permission === "granted")
        navigator.serviceWorker?.ready.then((w) =>
          w.showNotification(title(p), { body: line, tag: p.last!.id, icon: "/icon-192.png", data: { url: `/#/p/${p.id}` } })).catch(() => {});
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/state", { method: "POST", body: JSON.stringify({ personId: shownId }) });
      const j = await r.json();
      if (!r.ok) { setOffline(true); setS((old) => old ?? { mode: j.mode ?? "demo", locked: false, missing: j.missing ?? [] }); return; }
      setOffline(false);
      if (j.people) announce(j.people);
      setS(j);
    } catch { setOffline(true); }
  }, [shownId, announce]);

  const active = people.some((p) => p.active);
  useEffect(() => {
    let stop = false, t: ReturnType<typeof setTimeout>;
    const loop = async () => { await refresh(); if (!stop) t = setTimeout(loop, active ? 1800 : 5000); };
    loop();
    const back = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", back);
    return () => { stop = true; clearTimeout(t); document.removeEventListener("visibilitychange", back); };
  }, [refresh, active]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.bad ? 12_000 : 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const fail = (m: string) => setToast({ text: m, bad: true });

  async function saved(id: string | null, call?: boolean) {
    if (id && call) return onCall({ id });
    await refresh();
    go(id ? `/p/${id}` : "/");
  }

  async function onCall(p: { id: string }) {
    setCalling(p.id);
    go(`/p/${p.id}`); // like a phone: tapping call opens the call
    if (bell) turnOnBell(); // the tap is the moment people expect to be asked
    try { await api(`/api/people/${p.id}/call`, "POST", { scenario: s?.mode === "demo" ? scenario : undefined }); } catch (e) { fail((e as Error).message); }
    await refresh();
    setCalling(null);
  }

  async function turnOnBell() {
    try {
      const perm = await Notification.requestPermission();
      setBell(perm === "default");
      if (perm !== "granted" || !s?.pushKey) return;
      const reg = await navigator.serviceWorker.ready;
      const raw = atob(s.pushKey.replace(/-/g, "+").replace(/_/g, "/"));
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) });
      await api("/api/push", "POST", sub.toJSON());
    } catch { /* push is extra: while the app is open, messages still show */ }
  }

  if (!s) return <main className="splash"><h1>Zara pata karo</h1><p>{offline ? "Connect nahi ho raha. Dobara try kar raha hai." : ""}</p></main>;
  if (s.locked || (route.at === "pin" && s.guest)) return <Lock missing={s.missing} onIn={async () => { if (route.at === "pin") go("/"); await refresh(); }} />;

  const recent = s.recent ?? [];
  const start = istDayStart(Date.now());
  const todays = recent.filter((c) => c.result && c.finished_at! >= start);
  const trouble = todays.filter((c) => isBad(c)).length;
  const view = { people, recent, selected: wide ? shownId : undefined, calling, onCall };

  const main = (
    <div className="col">
      <header className="title">
        <h1>{tab === "calls" ? "Call log" : tab === "saved" && people.length > 0 ? "Saved" : "Zara pata karo"}</h1>
        {s.mode === "demo" && (
          <label className="demo"><span>Demo</span>
            <select value={scenario} onChange={(e) => setScenario(e.target.value as Scenario)} aria-label="Demo mein kaisa jawab aaye">
              {Object.entries(SCENARIOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        )}
        {bell && people.length > 0 && <button className="ghost" onClick={turnOnBell} aria-label="Notification chalu karo" title="Notification chalu karo"><Icon n="bell" /></button>}
      </header>
      {s.missing.length > 0 && <p className="error">Call abhi nahi lagegi. Ye set karna baaki hai: {s.missing.join(", ")}</p>}
      {offline && <p className="error" role="status">Connection nahi hai. Purana jawab dikh raha hai.</p>}
      {tab === "home" && todays.length > 0 && <p className="today">Aaj {todays.length} jawab{trouble > 0 && <b>, {trouble} mein problem</b>}</p>}
      {tab === "calls" ? <CallLog {...view} /> : people.length === 0 ? <PersonForm key="first" first onDone={saved} /> : tab === "saved" ? <Saved {...view} /> : <Answers {...view} />}
      <nav className="tabs" aria-label="Menu">
        <a href="#/" aria-current={tab === "home" ? "page" : undefined}><Icon n="answer" />Jawab</a>
        <a href="#/saved" aria-current={tab === "saved" ? "page" : undefined}><Icon n="book" />Saved</a>
        <a href="#/calls" aria-current={tab === "calls" ? "page" : undefined}><Icon n="clock" />Call log</a>
        <a href="#/new" className="plus" aria-label="Naya jodo"><Icon n="plus" /></a>
      </nav>
    </div>
  );

  const pane =
    route.at === "new" ? <PersonForm key="new" onCancel={() => go("/")} onDone={saved} />
    : route.at === "edit" && shown ? <PersonForm key={shown.id} person={shown} onCancel={() => go(`/p/${shown.id}`)} onDone={saved} />
    : shown ? <PersonPage p={shown} calls={s.history?.personId === shown.id ? s.history.calls : null} busy={calling === shown.id} demo={s.mode === "demo"} onCall={onCall}
        onBack={() => go(tab === "home" ? "/" : `/${tab}`)} onEdit={() => go(`/edit/${shown.id}`)} onChanged={refresh} onError={fail} />
    : null;

  return (
    <>
      <main className={wide ? "split" : ""}>{wide ? <>{main}<div className="detail">{pane}</div></> : pane ?? main}</main>
      {toast && (
        <button className={`toast ${toast.bad ? "bad" : ""}`} role="status" onClick={() => { if (toast.id) go(`/p/${toast.id}`); setToast(null); }}>{toast.text}</button>
      )}
    </>
  );
}

function Lock({ missing, onIn }: { missing: string[]; onIn: () => void }) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  return (
    <main className="splash">
      <h1>Zara pata karo</h1>
      {missing.length > 0 ? <p className="error">Ye set karna baaki hai: {missing.join(", ")}</p> : (
        <form onSubmit={async (e) => { e.preventDefault(); try { await api("/api/login", "POST", { pin }); onIn(); } catch (x) { setErr((x as Error).message); setPin(""); } }}>
          <input type="password" inputMode="numeric" autoComplete="current-password" placeholder="PIN" aria-label="PIN" value={pin} onChange={(e) => setPin(e.target.value)} autoFocus required />
          {err && <p className="error" role="alert">{err}</p>}
          <button className="primary">Kholo</button>
        </form>
      )}
    </main>
  );
}
