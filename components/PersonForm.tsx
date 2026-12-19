"use client";
import { useEffect, useState } from "react";
import { openingLine } from "@/lib/hindi";
import { IDEAS } from "@/lib/presets";
import type { PersonView, Schedule } from "@/lib/types";
import { cleanPhone } from "@/lib/validate";
import { api, DAYS, Icon, MicButton, when } from "./ui";

const ASKER = "zpk-asker";
const ALL = [0, 1, 2, 3, 4, 5, 6];
const WEEK = [1, 2, 3, 4, 5, 6, 0]; // shown Monday first
const localInput = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export default function PersonForm({ person, onDone, onCancel }: {
  person?: PersonView; onDone: (id: string | null) => void; onCancel: () => void;
}) {
  const [name, setName] = useState(person?.name ?? "");
  const [phone, setPhone] = useState("");
  const [numbers, setNumbers] = useState<string[]>([]);
  const [asker, setAsker] = useState(person?.asker ?? "");
  const [askAsker, setAskAsker] = useState(!!person);
  const [questions, setQuestions] = useState(person?.questions ?? [""]);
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
  const addIdea = (qs: readonly string[]) => setQuestions((old) => [...new Set([...old.filter((x) => x.trim()), ...qs])].slice(0, 4));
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
      const r = await api(person ? `/api/people/${person.id}` : "/api/people", person ? "PUT" : "POST", { name, phone, role: person?.role ?? "", asker, questions, schedule });
      if (asker.trim()) localStorage.setItem(ASKER, asker.trim());
      onDone(r.id);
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
    ["daily", "Din mein ek baar", () => ({ type: "daily", at: "10:00" })],
    ["hourly", "Har ghante", () => ({ type: "hourly", from: "08:00", to: "20:00" })],
    ["once", "Sirf ek baar", () => ({ type: "once", atMs: Math.ceil(Date.now() / 60_000 + 30) * 60_000 })],
  ];

  return (
    <form className="page form" onSubmit={save}>
      <header className="bar">
        <button type="button" className="ghost" onClick={onCancel} aria-label="Band karo"><Icon n="x" /></button>
        <h1>{person ? "Badlo" : "Naya"}</h1><span />
      </header>

      <section>
        <h2>Kisko call karna hai?</h2>
        {canPick && <button type="button" className="soft wide" onClick={pickContact}><Icon n="book" /> Contacts se chuno</button>}
        <div className="group">
          <label><span>Naam</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Prakash ji" maxLength={40} required autoComplete="off" /></label>
          <label><span>Number</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" type="tel" autoComplete="off" placeholder={person ? person.phoneMasked : "10 digit mobile"} required={!person} />
          </label>
          {askAsker && <label><span>Aapka naam</span><input value={asker} onChange={(e) => setAsker(e.target.value)} placeholder="Call mein bola jayega" maxLength={40} /></label>}
        </div>
        {numbers.length > 1 && <div className="chips">{numbers.map((n) => <button type="button" key={n} aria-pressed={phone === n} onClick={() => setPhone(n)}>{n}</button>)}</div>}
      </section>

      <section>
        <h2>Kya poochna hai?</h2>
        <div className="group">
          {questions.map((q, i) => (
            <div className="q" key={i}>
              <input value={q} onChange={(e) => setQ(i, e.target.value)} placeholder="Sawaal likho ya bolo" maxLength={160} aria-label={`Sawaal ${i + 1}`} required={i === 0} />
              <MicButton label="Sawaal bolo" onText={(t) => setQ(i, t)} />
              {questions.length > 1 && <button type="button" className="ghost" aria-label={`Sawaal ${i + 1} hatao`} onClick={() => setQuestions(questions.filter((_, j) => j !== i))}><Icon n="x" /></button>}
            </div>
          ))}
          {!empty && questions.length < 4 && <button type="button" className="add-q" onClick={() => setQuestions([...questions, ""])}><Icon n="plus" /> Aur sawaal</button>}
        </div>
        {empty && <div className="chips">{IDEAS.map((x) => <button type="button" key={x.label} onClick={() => addIdea(x.questions)}>{x.label}</button>)}</div>}
      </section>

      <section>
        <h2>Apne aap call karni hai?</h2>
        <div className="group">
          <button type="button" className="line" role="switch" aria-checked={schedule.type !== "tap"}
            onClick={() => setSchedule(schedule.type === "tap" ? { type: "daily", at: "10:00" } : { type: "tap" })}>
            <span><b>Schedule</b><small>{schedule.type === "tap" ? "Band. Jab chaho, khud call dabao." : "Chalu. Call apne aap jayegi."}</small></span><i className="switch" />
          </button>
          {schedule.type !== "tap" && (
            <div className="sched-body">
              <div className="chips tight">{kinds.map(([t, label, make]) => (
                <button type="button" key={t} aria-pressed={schedule.type === t} onClick={() => schedule.type !== t && setSchedule(make())}>{label}</button>
              ))}</div>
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
          )}
        </div>
      </section>

      {name.trim() && !empty && <p className="hint">Call aise shuru hogi: <span lang="hi">{openingLine(name, asker, questions.find((q) => q.trim()) ?? "")}</span></p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="sticky"><button className="primary" disabled={saving}>{saving ? "Save ho raha hai" : "Save"}</button></div>
      {person && (
        <button type="button" className="delete" onClick={async () => {
          if (!confirm(`${person.name} aur saare purane jawab hata dein? Ye wapas nahi aayenge.`)) return;
          try { await api(`/api/people/${person.id}`, "DELETE"); onDone(null); } catch (err) { setError((err as Error).message); }
        }}>{person.name} ko hatao</button>
      )}
    </form>
  );
}
