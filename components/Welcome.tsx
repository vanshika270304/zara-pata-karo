import { Icon } from "./ui";

/** What a new person sees: what the app does, shown as one call, and a single button. */
export default function Welcome({ problem }: { problem?: string }) {
  return (
    <div className="welcome">
      <p className="mark"><span><Icon n="phone" fill /></span>Zara pata karo</p>
      <div className="pitch">
        <h1>AI call karegi.<br />Jawab aapko milega.</h1>
        <p>Number aur sawaal do. AI phone par Hindi mein baat karke poochegi, aur jawab yahan dikha degi.</p>
      </div>
      <figure className="sample" aria-label="Example call">
        <figcaption><b>Raju bhai</b><span>Example</span></figcaption>
        <p>Aaj maal kitne baje tak aayega?</p>
        <p className="them">Bas, aa raha hoon.</p>
        <p>Ji, kitne baje tak?</p>
        <p className="them">5 baje tak.</p>
        <div><small>Aapko dikhega</small><strong>5 baje tak aa jayega</strong></div>
      </figure>
      <div className="start">
        {problem && <p className="error">{problem}</p>}
        <a className="primary" href="#/new">Pehli call karo</a>
        <p>Saamne wale ko koi app nahi chahiye.</p>
      </div>
    </div>
  );
}
