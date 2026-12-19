# Zara Pata Karo

**Your phone saves the number. Zara Pata Karo also saves the question.**

Every day people make the same small phone calls. *"Maal kab aayega?" "Kaam ho gaya?" "Mill chal rahi hai?"* Each one needs a single answer, yet it takes a call, some small talk, and often a second call because the first reply was "bas aa raha hoon".

Save a person and what you ask them, once. After that an AI makes the call in Hindi, when you tap or on a schedule, gets past the vague reply, and puts one clear answer on your screen.

**Live:** https://zara-pata-karo.vercel.app. No sign-up. Calls there are real, so try it on your own number.

![First visit, choosing a question, and the answers](public/screens.png)

*Sample people and demo calls.*

## Why a phone call

The other person installs nothing, learns nothing and types nothing. They pick up the phone, as they already do. That matters for a supervisor on a loud floor, a driver, a shopkeeper or a parent.

## What it does

- **Save once.** Name, number, up to four questions, and when to call: on tap, daily, every hour, or once. Ten everyday questions are one tap away.
- **Calls that hold a real conversation.** The AI says it is an AI, asks one thing at a time, and reacts to what it hears.
- **Jawab.** The latest answer from each person, emergencies and problems first.
- **Saved** shows who gets called automatically and when. **Call log** has every call, missed ones too.

## The hard part: people do not answer the question

| They say | What happens |
|---|---|
| "बस आ रहा हूँ" | Not accepted. It asks for a rough time, then offers two choices, then lets it go politely. |
| "नींद आ रही है", a joke, a song request | It reacts like a person would and comes back to the question. It does not hang up. |
| "वो तो राजू देखता है" | The plan changed, so it follows that instead of repeating itself. |
| "गाड़ी चला रहा हूँ" | It ends the call at once. |
| Someone is hurt | It stops asking, gives safety advice, and the answer is marked as an emergency. |

The app does not simply trust the AI:

- **The app judges clarity itself.** On a real test call, "2 din" came back from the AI marked as unclear. The words now decide.
- **The app does the maths.** "Do ghante" becomes an actual time on screen, because "two hours" is useless an hour later. For a mill, a total since morning that goes down is flagged.
- **A second check for injuries** reads the person's own words, in case the AI missed one.
- **No double calls.** Database rules allow one active call per person and one call per scheduled slot, even with several timers running. A missed call is retried once.

## Try it without calling anyone

Needs Node 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3210. With no settings it runs in **demo mode**: no phone rings and the replies are samples.

For real calls and deployment, see [SETUP.md](SETUP.md). Keys go into `.env.local`, which is never committed.

## How it works

```
tap or schedule -> lib/engine.ts -> voice agent phones the person (Halloo Converse)
                                         |
answer on screen <- lib/result.ts <- transcript and answers
```

- **App:** Next.js, React, TypeScript. Postgres when deployed, PGlite on a laptop.
- **Calling:** [Halloo Converse](https://converse.tryhalloo.in), with Sarvam for hearing, language and voice. The agent's full instructions are in [`agent/`](agent).
- **Built with** Claude Code.

## Tests

| Command | What it checks |
|---|---|
| `npm test` | 51 tests: schedules, retries, double calls, vague replies, times |
| `npm run test:live` | 12 checks of real-call mode against a fake calling service |
| `npm run test:agent` | 27 typed conversations with the real agent, no phone rings (needs a key) |

## Honest limits

- On a laptop, automatic calls need the app to be running. The deployed app sets up its own every-minute timer.
- There is no sign-up, so each phone keeps its own list. Clearing the browser's data loses it.
- Picking from phone contacts works only in Chrome on Android.
- The typed conversations check what the agent says, not how it sounds on a noisy line.
- Only call people who know you and expect it.
