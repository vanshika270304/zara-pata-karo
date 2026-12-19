"use client";
import { useEffect, useRef, useState } from "react";
import { openingLine } from "@/lib/hindi";
import { showQuestion, speakable, toHinglish } from "@/lib/hinglish";
import { IDEAS } from "@/lib/presets";
import type { PersonView, Schedule } from "@/lib/types";
import { cleanPhone } from "@/lib/validate";
import { api, DAYS, Icon, MicButton, scheduleLine, when } from "./ui";

const ASKER = "zpk-asker";
// Questions are shown in Hinglish. The Hindi behind a ready or spoken one is kept, because the voice reads it better.
const HINDI = new Map<string, string>();
const show = (q: string) => { const h = showQuestion(q); if (h !== q) HINDI.set(h, q); return h; };
const behind = (q: string) => HINDI.get(q) ?? q;
const ALL = [0, 1, 2, 3, 4, 5, 6];
const WEEK = [1, 2, 3, 4, 5, 6, 0]; // shown Monday first
const localInput = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

/**
 * A new person takes two short screens: who, then what to ask and when. Editing shows everything together.
 * The second screen is its own address, so the phone's back button returns to the first with nothing lost.
 */
export default function PersonForm({ person, onDone, onCancel }: {
  person?: PersonView; onDone: (id: string | null, call?: boolean) => void; onCancel?: () => void;
}) {
  const callAfter = useRef(false);
  const ownRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(person?.name ?? "");
  const [phone, setPhone] = useState("");
  const [numbers, setNumbers] = useState<string[]>([]);
  const [asker, setAsker] = useState(person?.asker ?? "");
  const [askAsker, setAskAsker] = useState(!!person);
  const [questions, setQuestions] = useState<string[]>(() => (person?.questions ?? [""]).map(show));
  const [heard, setHeard] = useState("");
  const [two, setTwo] = useState(false);
  const [allIdeas, setAllIdeas] = useState(false);
  const [schedule, setSchedule] = useState<Schedule>(person?.schedule ?? { type: "tap" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [canPick, setCanPick] = useState(false);

  useEffect(() => {
    if (!person) {
      const known = localStorage.getItem(ASKER) ?? "";
      setAsker(known);
      setAskAsker(!known); // asked once, then remembered
    }
    setCanPick("contacts" in navigator && "ContactsManager" in window);
  }, [person]);

  const step = person ? 0 : two && cleanPhone(phone) ? 2 : 1;
  useEffect(() => {
    if (person) return;
    const read = () => setTwo(window.location.hash === "#/new/2");
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [person]);

  const setQ = (i: number, v: string) => setQuestions((q) => q.map((x, j) => (j === i ? v : x)));
  const timed = useRef(false); // once they choose a timing themselves, a ready question never changes it
  function pickIdea(x: (typeof IDEAS)[number]) {
    setQuestions(x.questions.map(show));
    if (!timed.current) setSchedule(x.schedule ?? { type: "tap" });
  }
  const empty = questions.every((q) => !q.trim());

  async function pickContact() {
    try {
      const [c] = await (navigator as any).contacts.select(["name", "tel"], { multiple: false });
      if (!c) return;
      if (c.name?.[0]) setName(c.name[0]);
      const good = [...new Set((c.tel ?? []).map(cleanPhone).filter(Boolean))] as string[];
      setNumbers(good.length > 1 ? good : []);
      if (good[0]) setPhone(good[0]);
      setError(good.length ? "" : "Is contact mein Indian mobile number nahi mila");
    } catch {
      setError("Contacts nahi khule. Number yahan likh do.");
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if ((!person || phone.trim()) && !cleanPhone(phone)) return setError("Sahi Indian mobile number daalo (10 digit)");
    setError("");
    if (step === 1) { window.location.hash = "/new/2"; return setTwo(true); }
    setSaving(true);
    try {
      const r = await api(person ? `/api/people/${person.id}` : "/api/people", person ? "PUT" : "POST", { name, phone, role: person?.role ?? "", asker, questions: questions.map(behind), schedule });
      if (asker.trim()) localStorage.setItem(ASKER, asker.trim());
      onDone(r.id, callAfter.current);
    } catch (err) {
      setError((err as Error).message); setSaving(false);
    }
  }

  const me = asker.trim();
  const line = toHinglish(openingLine(name, asker, speakable(behind(questions.find((q) => q.trim()) ?? ""))));
  const at = me ? line.toLowerCase().indexOf(`ye ${me.toLowerCase()} `) : -1;
  const spoken = at < 0 ? line : line.slice(0, at + 3) + me + line.slice(at + 3 + me.length); // their name the way they typed it

  const days = "days" in schedule && schedule.days ? schedule.days : ALL;
  const toggleDay = (d: number) => {
    if (schedule.type !== "hourly" && schedule.type !== "daily") return;
    const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d];
    if (next.length) setSchedule({ ...schedule, days: next.length === 7 ? undefined : next });
  };
  const kinds: [Schedule["type"], string, () => Schedule][] = [
    ["tap", person ? "Tap karne par" : "Abhi", () => ({ type: "tap" })],
    ["daily", "Roz", () => ({ type: "daily", at: "10:00" })],
    ["hourly", "Har ghante", () => ({ type: "hourly", from: "08:00", to: "20:00" })],
    ["once", "Baad mein", () => ({ type: "once", atMs: Math.ceil(Date.now() / 60_000 + 30) * 60_000 })],
  ];

  return (
    <form className="page form" onSubmit={save}>
      <header className="bar">
        {step === 2
          ? <button type="button" className="ghost" onClick={() => window.history.back()} aria-label="Wapas"><Icon n="back" /></button>
          : <button type="button" className="ghost" onClick={onCancel} aria-label="Band karo"><Icon n="x" /></button>}
        {person ? <h1>Badlo</h1> : <p className="steps" aria-label={`${step} of 2`}><i className="on" /><i className={step === 2 ? "on" : ""} /></p>}
        <span />
      </header>

      {step !== 2 && <section>
        {!person && <h1 className="lead">Kisko call karni hai?</h1>}
        {canPick && <button type="button" className="soft wide" onClick={pickContact}><Icon n="book" /> Contacts se chuno</button>}
        <div className="group">
          <label className="field"><span>Naam</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jaise Raju bhai" maxLength={40} autoComplete="off" /></label>
            <label className="field"><span>Number</span>
              <input className="num" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" type="tel" autoComplete="off"
                placeholder={person ? person.phoneMasked : "10 digit mobile"} required={!person} />
            </label>
          {askAsker && <label className="field"><span>Aapka naam</span><input value={asker} onChange={(e) => setAsker(e.target.value)} placeholder="AI ye naam bolegi" maxLength={40} autoComplete="given-name" required={!person} /></label>}
        </div>
        {numbers.length > 1 && <div className="chips">{numbers.map((n) => <button type="button" key={n} aria-pressed={phone === n} onClick={() => setPhone(n)}>{n}</button>)}</div>}
      </section>}

      {step !== 1 && <section>
        {person ? <h2>Kya poochna hai?</h2> : <h1 className="lead">{name.trim() || "Unse"}{name.trim() ? " se" : ""} kya poochna hai?</h1>}
          <div className="group">
            {questions.map((q, i) => (
              <div className="q" key={i}>
                <input value={q} onChange={(e) => setQ(i, e.target.value)} placeholder="Sawaal likho ya bolo" maxLength={160} aria-label={`Sawaal ${i + 1}`} required={i === 0} ref={i === 0 ? ownRef : undefined} />
                <MicButton label="Sawaal bolo" onText={(t) => setQ(i, show(t))} onNote={setHeard} />
                {questions.length > 1 && <button type="button" className="ghost" aria-label={`Sawaal ${i + 1} hatao`} onClick={() => setQuestions(questions.filter((_, j) => j !== i))}><Icon n="x" /></button>}
              </div>
            ))}
            {!empty && questions.length < 4 && <button type="button" className="add-q" onClick={() => setQuestions([...questions, ""])}><Icon n="plus" /> Ek aur sawaal</button>}
          </div>
        {heard && <p className="hint when" role="status">{heard}</p>}
        {!person && (
          <div className="chips ideas">
            {(allIdeas ? IDEAS : IDEAS.slice(0, 5)).map((x) => <button type="button" key={x.label} aria-pressed={questions[0] === show(x.questions[0])} onClick={() => pickIdea(x)}>{x.label}</button>)}
            {!allIdeas && <button type="button" className="more" onClick={() => setAllIdeas(true)}>Aur dekho</button>}
          </div>
        )}
      </section>}

      {step !== 1 && <section>
        <h2>Call kab karni hai?</h2>
        <div className="kinds">{kinds.map(([t, label, make]) => (
          <button type="button" key={t} aria-pressed={schedule.type === t} onClick={() => { timed.current = true; if (schedule.type !== t) setSchedule(make()); }}>{label}</button>
        ))}</div>
        {schedule.type !== "tap" && (
          <div className="group gap">
            <div className="sched-body">
              {schedule.type !== "once" && (
                <div className="days" role="group" aria-label="Kaunse din">
                  {WEEK.map((d) => <button type="button" key={d} aria-pressed={days.includes(d)} aria-label={DAYS[d]} onClick={() => toggleDay(d)}>{DAYS[d].slice(0, 3)}</button>)}
                </div>
              )}
              {schedule.type === "daily" && <label className="time"><span>Time</span><input type="time" required value={schedule.at} onChange={(e) => setSchedule({ ...schedule, at: e.target.value })} /></label>}
              {schedule.type === "hourly" && (
                <div className="times">
                  <label className="time"><span>Pehli call</span><input type="time" required value={schedule.from} onChange={(e) => setSchedule({ ...schedule, from: e.target.value })} /></label>
                  <label className="time"><span>Aakhri call</span><input type="time" required value={schedule.to} onChange={(e) => setSchedule({ ...schedule, to: e.target.value })} /></label>
                </div>
              )}
              {schedule.type === "once" && (
                <>
                  <div className="chips tight">{([[2, "2 minute baad"], [30, "30 minute baad"], [60, "1 ghante baad"]] as const).map(([m, l]) => (
                    <button type="button" key={m} onClick={() => setSchedule({ type: "once", atMs: Date.now() + m * 60_000 })}>{l}</button>))}</div>
                  <label className="time"><span>{when(schedule.atMs)}</span>
                    <input type="datetime-local" value={localInput(schedule.atMs)} onChange={(e) => { const t = Date.parse(e.target.value); if (t) setSchedule({ type: "once", atMs: t }); }} />
                  </label>
                </>
              )}
            </div>
          </div>
        )}
        {schedule.type !== "tap" && <p className="hint when">{scheduleLine(schedule)}. Call apne aap jayegi.</p>}
      </section>}

      {step !== 1 && !empty && <p className="hint">AI bolegi: {spoken}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="sticky">
        {person ? (
          <button className="primary" disabled={saving}>{saving ? "Save ho raha hai" : "Save"}</button>
        ) : step === 1 ? (
          <button className="primary">Aage</button>
        ) : schedule.type === "tap" ? (
          <>
            <button className="primary" disabled={saving} onClick={() => { callAfter.current = true; }}><Icon n="phone" fill /> {saving ? "Ek second" : "Call karo"}</button>
            <button className="primary second" disabled={saving} onClick={() => { callAfter.current = false; }}>Sirf save karo</button>
          </>
        ) : (
          <>
            <button className="primary" disabled={saving} onClick={() => { callAfter.current = false; }}>{saving ? "Ek second" : "Save karo"}</button>
            <button className="primary second" disabled={saving} onClick={() => { callAfter.current = true; }}><Icon n="phone" fill /> Save aur abhi call karo</button>
          </>
        )}
      </div>
      {person && (
        <button type="button" className="delete" onClick={async () => {
          if (!confirm(`${person.name || person.phoneMasked} aur saare purane jawab hata dein? Ye wapas nahi aayenge.`)) return;
          try { await api(`/api/people/${person.id}`, "DELETE"); onDone(null); } catch (err) { setError((err as Error).message); }
        }}>{person.name || "Is number"} ko hatao</button>
      )}
    </form>
  );
}
