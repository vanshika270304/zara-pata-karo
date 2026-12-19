"use client";
import { istDayStart } from "@/lib/time";
import type { Call, PersonView } from "@/lib/types";
import { showQuestion, toHinglish } from "@/lib/hinglish";
import { api, Avatar, clock, headlineOf, Icon, scheduleLine, severityOf, shortOf, stageText, Tag, Timer, title, when } from "./ui";

export default function PersonPage({ p, calls, busy, demo, onCall, onBack, onEdit, onChanged, onError }: {
  p: PersonView; calls: Call[] | null; busy: boolean; demo: boolean; onCall: (p: PersonView) => void;
  onBack: () => void; onEdit: () => void; onChanged: () => void; onError: (m: string) => void;
}) {
  const last = p.last;
  const sev = severityOf(last);
  const r = last?.result;
  const urgent = sev === "emergency" || sev === "problem";
  const older = (calls ?? []).filter((c) => c.id !== last?.id);
  const counts = (calls ?? []).filter((c) => c.finished_at! >= istDayStart(Date.now()) && c.result && (c.result.total != null || c.result.delta != null));

  async function dialSelf() {
    try { window.location.href = (await api(`/api/people/${p.id}`, "GET")).tel; } catch (e) { onError((e as Error).message); }
  }
  async function toggle() {
    try { await api(`/api/people/${p.id}`, "PATCH", { schedule_on: !p.schedule_on }); onChanged(); } catch (e) { onError((e as Error).message); }
  }

  return (
    <article className="page person">
      <header className="bar">
        <button className="ghost only-phone" onClick={onBack} aria-label="Wapas"><Icon n="back" /></button>
        <span /><button className="text-btn" onClick={onEdit}>Edit</button>
      </header>

      <div className={`who ${p.active ? "ringing" : ""}`}>
        <Avatar name={p.name} big />
        <h1>{title(p)}</h1>
        {p.active ? <p className="stage" role="status">{stageText(p.active)} <Timer call={p.active} /></p> : p.name ? <p>{p.phoneMasked}</p> : <button className="text-btn" onClick={onEdit}>Naam likho</button>}
        {p.active && demo && <p className="hint">Demo hai, asli phone nahi baj raha</p>}
      </div>

      {!p.active && (
        <section className={`answer ${sev}`} aria-live="polite">
          {last ? (
            <>
              <p className="meta"><Tag c={last} /><time>{when(last.finished_at!)}</time></p>
              <p className="say">{shortOf(last)}</p>
              {r?.delta != null && r.total != null && <p>Pichhle call se {r.delta} zyada</p>}
              {last.error && last.status !== "no_answer" && <p>{last.error}</p>}
              {p.retryAt && <p>{when(p.retryAt)} par ek baar aur try hoga</p>}
              {r?.notes.map((n, i) => <p key={i}>{toHinglish(n)}</p>)}
            </>
          ) : <p className="say quiet">{p.questions.map(showQuestion).join(" ")}</p>}
        </section>
      )}

      <div className="sticky">
        {urgent && !p.active && <button className="primary red" onClick={dialSelf}><Icon n="phone" fill /> Khud baat karo</button>}
        <button className={`primary ${urgent && !p.active ? "second" : ""}`} disabled={!!p.active || busy} onClick={() => onCall(p)}>
          <Icon n="phone" fill /> {p.active || busy ? "Call chal rahi hai" : last ? "Phir se pata karo" : "Pata karo"}
        </button>
      </div>

      {!p.active && r && r.answers.length > 0 && (
        <dl className="group qa">{r.answers.map((a, i) => <div key={i}><dt>{showQuestion(a.q)}</dt><dd className={a.a ? "" : "none"}>{toHinglish(a.a) || "Nahi bataya"}</dd></div>)}</dl>
      )}
      {!p.active && !!r?.transcript.length && (
        <details className="group talk"><summary>Poori baat-cheet</summary>
          {r.transcript.map((l, i) => <p key={i} className={l.who}>{toHinglish(l.text)}</p>)}
        </details>
      )}

      {p.schedule.type !== "tap" && (
        <div className="group">
          <button className="line" role="switch" aria-checked={p.schedule_on} onClick={toggle}>
            <span><b>{scheduleLine(p.schedule)}</b><small>{!p.schedule_on ? "Band hai" : p.nextAt ? `Agla call ${when(p.nextAt)}` : "Ye call ho chuki hai"}</small></span><i className="switch" />
          </button>
        </div>
      )}

      {counts.length > 1 && (
        <section><h2>Aaj ki ginti</h2>
          <table className="group count"><tbody>{counts.map((c) => (
            <tr key={c.id} className={severityOf(c)}><td>{clock(c.finished_at!)}</td><td>{c.result!.total ?? "?"} piece</td><td>{c.result!.delta != null ? `+${c.result!.delta}` : ""}</td></tr>
          ))}</tbody></table>
        </section>
      )}

      {older.length > 0 && (
        <section><h2>Pehle</h2>
          <ul className="group past">{older.map((c) => <li key={c.id} className={severityOf(c)}><span>{headlineOf(c)}</span><time>{when(c.finished_at!)}</time></li>)}</ul>
        </section>
      )}
    </article>
  );
}
