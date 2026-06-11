# Break Dash Trainer (TalesRunner)

An interactive trainer for the **break dash** timing technique from TalesRunner:
hold the dash/move arrow, jump, then **release** and **re-press** the arrow with
precise timing to keep top speed.

## Run it

Just open `index.html` in a browser — no build step, no dependencies.

(If your browser blocks anything over `file://`, serve the folder instead:
`python3 -m http.server` then visit `http://localhost:8000/`.)

## How to practice

1. **Hold the dash/move arrow** (default `→`) — this starts a rep.
2. **Jump** (default `Space`) at the marked point.
3. **Release the arrow** mid-air — speed is preserved while airborne.
4. **Re-press the arrow** just before landing.

Each event is judged **Perfect / Early / Late / Missed**. Start on **L1** (wide
windows, ghost + metronome help) and unlock harder levels (down to real-game-tight
timing on **L4**) by scoring well. Use **Demo rhythm** to watch the ideal timing first.
Keys are rebindable.

## Project layout

| File | Role |
|---|---|
| `js/levels.js` | Difficulty configs + target/landing time math |
| `js/scorer.js` | Pure scoring of jump/release/re-press timing (Node-testable) |
| `js/engine.js` | `RepRecorder` — captures event times relative to rep start |
| `js/audio.js` | WebAudio metronome + hit/miss blips |
| `js/renderer.js` | Canvas drawing: arc, runner, markers, dash bar |
| `js/app.js` | Input handling, rep lifecycle, demo, stats, unlocks, persistence |
| `index.html` | UI shell |
| `test/test.js` | Headless unit tests |
| `docs/superpowers/specs/` | Design spec |

## Tests

```
node test/test.js
```

Covers scoring boundaries (Perfect/Early/Late/Missed) and the rep recorder
(event capture, ordering, auto-repeat filtering).
