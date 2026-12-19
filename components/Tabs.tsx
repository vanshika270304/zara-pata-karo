"use client";
import { istDayStart } from "@/lib/time";
import type { Call, PersonView } from "@/lib/types";
import { Avatar, clock, dayName, headlineOf, RoundCall, scheduleLine, severityOf, stageText, Timer, title, when } from "./ui";

interface Props { people: PersonView[]; recent: Call[]; selected?: string; calling: string | null; onCall: (p: PersonView) => void }

const Live = ({ people }: { people: PersonView[] }) => {
  const on = people.filter((p) => p.active);
  return on.length === 0 ? null : (
    <ul className="group live">
      {on.map((p) => <li key={p.id}><a href={`#/p/${p.id}`}><b>{title(p)}</b><span className="ans on">{stageText(p.active!)} <Timer call={p.active!} /></span></a></li>)}
    </ul>
  );
};

const RANK: Record<string, number> = { emergency: 2, problem: 1 };

/** The latest answer from each person, injuries first, then problems. A later missed call never hides an answer. */
export function Answers({ people, recent, selected }: Props) {
  const cards = people
    .map((p) => ({ p, c: recent.find((c) => c.person_id === p.id && c.result) ?? (p.last?.result ? p.last : null) }))
    .filter((x): x is { p: PersonView; c: Call } => !!x.c)
    .sort((a, b) => (RANK[severityOf(b.c)] ?? 0) - (RANK[severityOf(a.c)] ?? 0) || b.c.finished_at! - a.c.finished_at!);
  const today = istDayStart(Date.now());
  const now = cards.filter((x) => x.c.finished_at! >= today);
  const old = cards.filter((x) => x.c.finished_at! < today);

  const card = ({ p, c }: { p: PersonView; c: Call }) => {
    const r = c.result!;
    const missed = p.last && p.last.id !== c.id && !p.last.result && p.last.finished_at! > c.finished_at! ? p.last : null;
    return (
      <li key={p.id} className={`card ${severityOf(c)} ${selected === p.id ? "sel" : ""}`}>
        <a href={`#/p/${p.id}`}>
          <span className="top"><b>{title(p)}</b><time>{when(c.finished_at!)}</time></span>
          <span className="big">{r.headline}</span>
          {r.delta != null && r.total != null && <span className="sub">Pichhle call se {r.delta} zyada</span>}
          {r.answers.length > 1
            ? r.answers.map((a, i) => <span className="qa1" key={i}><span lang="hi">{a.q}</span><span>{a.a || "Nahi bataya"}</span></span>)
            : <span className="sub" lang="hi">{r.answers[0]?.q}</span>}
          {missed && <span className="sub">{when(missed.finished_at!)}: {headlineOf(missed)}</span>}
        </a>
      </li>
    );
  };
  return (
    <>
      <Live people={people} />
      {cards.length === 0 && !people.some((p) => p.active) && (
        <div className="empty"><p className="lead">Abhi koi jawab nahi aaya</p><p>Kisi ko call karo, jawab yahan dikhega.</p><a className="primary" href="#/saved">Saved dekho</a></div>
      )}
      {now.length > 0 && <ul className="cards">{now.map(card)}</ul>}
      {old.length > 0 && <section className="block"><h2>Pehle ke jawab</h2><ul className="cards">{old.map(card)}</ul></section>}
    </>
  );
}

/** Everyone who is saved: the automatic ones first, soonest call on top. */
export function Saved({ people, selected, calling, onCall }: Props) {
  const auto = people.filter((p) => p.schedule.type !== "tap" && (p.nextAt || (!p.schedule_on && p.schedule.type !== "once")))
    .sort((a, b) => (a.nextAt ?? Infinity) - (b.nextAt ?? Infinity));
  const rest = people.filter((p) => !auto.includes(p));
  const row = (p: PersonView) => (
    <li key={p.id} className={selected === p.id ? "sel" : ""}>
      <a href={`#/p/${p.id}`}>
        <Avatar name={p.name} />
        <span className="mid">
          <b>{title(p)}</b>
          {p.active ? <span className="ans on">{stageText(p.active)} <Timer call={p.active} /></span> : <span className="ans quiet" lang="hi">{p.questions[0]}</span>}
          {auto.includes(p) && <small className="plan">{scheduleLine(p.schedule)}</small>}
          {auto.includes(p) && <small>{p.nextAt ? `Agli call ${when(p.nextAt)}` : "Abhi band hai"}</small>}
          {p.retryAt && <small>{when(p.retryAt)} par phir try</small>}
        </span>
      </a>
      <RoundCall p={p} busy={calling === p.id} onCall={onCall} />
    </li>
  );
  return (
    <>
      {auto.length > 0 && <section className="block"><h2>Apne aap call jayegi</h2><ul className="group people">{auto.map(row)}</ul></section>}
      {rest.length > 0 && <section className="block"><h2>Jab aap call karein</h2><ul className="group people">{rest.map(row)}</ul></section>}
    </>
  );
}

const SOURCE = { tap: "Aapne call ki", schedule: "Apne aap", retry: "Dobara try" } as const;
const length = (s?: number | null) => (!s ? "" : s < 60 ? `${Math.round(s)} second` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} sec`);

/** Every call, newest first, under the day it happened. */
export function CallLog({ people, recent }: Props) {
  const days: { at: number; calls: Call[] }[] = [];
  for (const c of recent) {
    const at = istDayStart(c.finished_at!);
    if (days[days.length - 1]?.at !== at) days.push({ at, calls: [] });
    days[days.length - 1].calls.push(c);
  }
  return (
    <>
      <Live people={people} />
      {days.length === 0 && <div className="empty"><p>Abhi tak koi call nahi hui.</p></div>}
      {days.map((d) => (
        <section className="block" key={d.at}>
          <h2>{dayName(d.at)}</h2>
          <ul className="group recent">
            {d.calls.map((c) => {
              const p = people.find((x) => x.id === c.person_id);
              return p && (
                <li key={c.id} className={severityOf(c)}>
                  <a href={`#/p/${p.id}`}>
                    <span className="mid"><b>{title(p)}</b><span className="ans">{headlineOf(c)}</span><small>{[SOURCE[c.source], length(c.result?.seconds)].filter(Boolean).join(" · ")}</small></span>
                    <time>{clock(c.finished_at!)}</time>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
