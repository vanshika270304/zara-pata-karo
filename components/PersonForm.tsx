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
 * Add a person once: who, what to ask, and when. From then on the calls and answers come by themselves.
 * Only the number is compulsory, so a quick one-off call still takes seconds.
 */
export default function PersonForm({ person, first, onDone, onCancel }: {
  person?: PersonView; first?: boolean; onDone: (id: string | null, call?: boolean) => void; onCancel?: () => void;
}) {
  const callAfter = useRef(false);
  const ownRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(person?.name ?? "");
  const [phone, setPhone] = useState("");
  const [numbers, setNumbers] = useState<string[]>([]);
  const [asker, setAsker] = useState(person?.asker ?? "");
  const [askAsker, setAskAsker] = useState(!!person);
  const [questions, setQuestions] = useState<string[]>(() => (person?.questions ?? [...IDEAS[0].questions]).map(show));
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
    setSaving(true); setError("");
    try {
      const r = await api(person ? `/api/people/${person.id}` : "/api/people", person ? "PUT" : "POST", { name, phone, role: person?.role ?? "", asker, questions: questions.map(behind), schedule });
      if (asker.trim()) localStorage.setItem(ASKER, asker.trim());
      onDone(r.id, callAfter.current);
    } catch (err) {
      setError((err as Error).message); setSaving(false);
    }
  }

  const days = "days" in schedule && schedule.days ? schedule.days : ALL;
  const toggleDay = (d: number) => {
    if (schedule.type !== "hourly" && schedule.type !== "daily") return;
    const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d];
    if (next.length) setSchedule({ ...schedule, days: next.length === 7 ? undefined : next });
  };
  const kinds: [Schedule["type"], string, () => Schedule][] = [
    ["tap", "Jab main chahu", () => ({ type: "tap" })],
    ["daily", "Roz", () => ({ type: "daily", at: "10:00" })],
    ["hourly", "Har ghante", () => ({ type: "hourly", from: "08:00", to: "20:00" })],
    ["once", "Ek baar", () => ({ type: "once", atMs: Math.ceil(Date.now() / 60_000 + 30) * 60_000 })],
  ];

  return (
    <form className={`page form ${first ? "first" : ""}`} onSubmit={save}>
      {!first && (
        <header className="bar">
          <button type="button" className="ghost" onClick={onCancel} aria-label="Band karo"><Icon n="x" /></button>
          <h1>{person ? "Badlo" : "Naya"}</h1><span />
        </header>
      )}

      <section>
        {!person && <p className="lead">{first ? "Ek baar jodo. Roz ka jawab apne aap." : "Kisko call karna hai?"}</p>}
        <div className="group">
          <label className="field"><span>Naam</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Prakash ji" maxLength={40} autoComplete="off" /></label>
          <div className="q">
            <label className="field"><span>Number</span>
              <input className="num" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" type="tel" autoComplete="off"
                placeholder={person ? person.phoneMasked : "10 digit mobile"} required={!person} />
            </label>
            {canPick && <button type="button" className="ghost pick" onClick={pickContact} aria-label="Contacts se chuno" title="Contacts se chuno"><Icon n="book" /></button>}
          </div>
          {askAsker && <label className="field"><span>Aapka naam</span><input value={asker} onChange={(e) => setAsker(e.target.value)} placeholder="Call mein bolenge" maxLength={40} autoComplete="given-name" required={!person} /></label>}
        </div>
        {numbers.length > 1 && <div className="chips">{numbers.map((n) => <button type="button" key={n} aria-pressed={phone === n} onClick={() => setPhone(n)}>{n}</button>)}</div>}
      </section>

      <section>
        <h2>Kya poochna hai?</h2>
        {!person && (
          <div className="chips tight ideas">
            {IDEAS.map((x) => <button type="button" key={x.label} aria-pressed={questions[0] === show(x.questions[0])} onClick={() => pickIdea(x)}>{x.label}</button>)}
            <button type="button" aria-pressed={!IDEAS.some((x) => show(x.questions[0]) === questions[0])} onClick={() => { setQuestions([""]); ownRef.current?.focus(); }}>Apna sawaal</button>
          </div>
        )}
          <div className={`group ${person ? "" : "gap"}`}>
            {questions.map((q, i) => (
              <div className="q" key={i}>
                <input value={q} onChange={(e) => setQ(i, e.target.value)} placeholder="Sawaal likho ya bolo" maxLength={160} aria-label={`Sawaal ${i + 1}`} required={i === 0} ref={i === 0 ? ownRef : undefined} />
                <MicButton label="Sawaal bolo" onText={(t) => setQ(i, show(t))} />
                {questions.length > 1 && <button type="button" className="ghost" aria-label={`Sawaal ${i + 1} hatao`} onClick={() => setQuestions(questions.filter((_, j) => j !== i))}><Icon n="x" /></button>}
              </div>
            ))}
            {!empty && questions.length < 4 && <button type="button" className="add-q" onClick={() => setQuestions([...questions, ""])}><Icon n="plus" /> Aur sawaal</button>}
          </div>
      </section>

      <section>
        <h2>Call kab jaaye?</h2>
        <div className="chips tight">{kinds.map(([t, label, make]) => (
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
        <p className="hint when">{schedule.type === "tap" ? "Bas save rahega. Jab pata karna ho, call dabao." : `${scheduleLine(schedule)}. Call apne aap jayegi, jawab ki notification aayegi.`}</p>
      </section>


      {!empty && <p className="hint">AI bolegi: {toHinglish(openingLine(name, asker, speakable(behind(questions.find((q) => q.trim()) ?? ""))))}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="sticky">
        {person ? (
          <button className="primary" disabled={saving}>{saving ? "Save ho raha hai" : "Save"}</button>
        ) : schedule.type === "tap" ? (
          <>
            <button className="primary" disabled={saving} onClick={() => { callAfter.current = true; }}><Icon n="phone" fill /> {saving ? "Ek second" : "Abhi call karo"}</button>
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
