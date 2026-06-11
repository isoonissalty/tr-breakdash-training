# Break Dash Timing Trainer — Design

**Date:** 2026-06-11
**Status:** Approved (design), pending spec review

## Purpose

An interactive web app to practice the **break dash** technique from TalesRunner.
Break dash is a timing technique: you hold a movement (arrow) key to run/dash, then
release and re-press it around a well-timed jump to keep maximum speed. The skill is
entirely about *precise button timing*, which is exactly what a focused trainer can drill.

Reference: [Dash – Tales Runner Wiki](https://talesrunner.fandom.com/wiki/Dash),
[Dash Jumping guide (Steam)](https://steamcommunity.com/sharedfiles/filedetails/?id=395006676),
and the source video "สอนเบรคแดช กับจุดที่ควรรู้ TalesRunner".

## The mechanic being modeled

In TalesRunner the **movement arrow key IS the dash** — holding it runs/dashes forward.
One break-dash "rep" is:

0. **Hold arrow** (forward) — running/dashing. Baseline state, not scored.
1. **Jump** — well-timed tap of the Jump key.
2. **Release arrow** — let go of the held arrow at the right moment during the jump
   (speed is preserved while airborne).
3. **Re-press arrow** — press the arrow again at the right moment, just before/at landing,
   so speed is kept on ground contact.

Three **scored timing events** per rep: **Jump → Release-arrow → Re-press-arrow.**
Each is judged **Perfect / Early / Late / Missed** against a target time and tolerance window.

> Note: the generic wiki describes a double-jump variant. We model the player-described
> sequence above as the core. The engine/level config is structured so an optional
> double-jump event can be added later without rework.

## Experience

- **Type:** timing trainer (drill + score), not a full game and not a passive explainer.
- **Keys:** mirror TalesRunner — a held **Arrow** key (default Right Arrow `→`) as dash/move,
  and a separate **Jump** key (default Spacebar). Both remappable in-app.
- **Difficulty:** progressive levels from beginner-forgiving to real-game-tight.

## Core loop / UX

- A side-view **jump arc + runner**: a character runs and leaps along an idealized arc.
  Markers on the arc show *where* each action should happen — jump point, release point,
  landing/re-press point.
- On easy levels a **ghost demo** and an **audio metronome** show the rhythm first;
  these aids fade out at higher levels.
- The player performs the sequence. Each key event is timestamped relative to rep start
  and compared to its target window.
- **Feedback:** per-event judgment (Perfect / Early / Late / Missed) shown inline on the arc,
  plus a combined rep score and a short "what to fix" hint (e.g. "released too early").
- **Stats:** accuracy %, current streak, best combo, per-event tendency (early/late bias).

## Difficulty levels (beginner → real)

| Level | Windows | Tempo | Aids |
|---|---|---|---|
| L1 Beginner | wide | slow | ghost + arc markers + audio metronome |
| L2 | narrower | medium | arc markers + audio |
| L3 | tight | fast | minimal markers |
| L4 Real | real-game-tight | real | minimal cue only |

Levels are **freely selectable** and also **unlock** as the player passes an accuracy
threshold on the previous level.

## Components (each independently testable)

| Unit | Responsibility | Depends on |
|---|---|---|
| `levels` (data) | per-level target offsets (ms), tolerance windows, tempo, which aids are on | — |
| `input` | keydown/keyup → timestamped arrow-hold/release + jump taps; remappable bindings; ignores OS key auto-repeat | — |
| `engine` | runs a rep, captures events relative to rep start, drives the rep state machine | levels, input |
| `scorer` (pure fn) | (captured events + level config) → per-event judgments + rep score | levels |
| `renderer` | Canvas: draws track, arc, action markers, runner, live feedback | engine state |
| `audio` | WebAudio metronome + hit/miss ticks; toggleable | — |
| `ui` | level select, key remap, settings (audio/aids), stats panel | engine, levels |

## Data flow

```
input (keydown/keyup, timestamped)
   → engine (captures events relative to rep start; detects rep end)
      → scorer (events + level config → judgments + score)   [pure]
         → renderer (draw feedback on arc) + ui (update stats)
            → next rep
```

## Tech & rationale

- **Vanilla JS + HTML + CSS**, Canvas 2D for the arc/runner, `requestAnimationFrame` loop.
- **No framework, no build step** — a zero-dependency file set you can open directly in a browser.
- `scorer` and `engine` are **pure logic** (timestamps + config in, judgments out), so the
  timing math is unit-testable headlessly without a browser or real key events.
- Timing uses `performance.now()` for sub-millisecond, monotonic timestamps.

## Error handling / edge cases

- **Key auto-repeat:** treat a held key as a single press; only the first `keydown` and the
  matching `keyup` count.
- **Missed events:** if a target window passes with no input, mark that event `Missed` and
  continue scoring the rest of the rep.
- **Out-of-order / spurious input:** events outside an active rep are ignored; extra presses
  within a rep are flagged, not crashed on.
- **Rep lifecycle:** clear start/abort/reset; player can restart a rep or change level mid-session.
- **Focus loss:** pause the rep if the window loses focus so a backgrounded tab isn't scored.

## Testing

- Unit tests for `scorer`: given fixed event timestamps + a level config, assert the exact
  per-event judgments and total score (covers Perfect/Early/Late/Missed boundaries).
- Unit tests for `engine` rep state machine: event capture, rep-end detection, auto-repeat
  filtering.
- `levels` data validated (windows monotonic, no overlaps that make scoring ambiguous).
- Renderer/audio/ui are thin and exercised manually in-browser.

## Out of scope (YAGNI)

- No actual physics / collision / full runner game.
- No accounts, network, leaderboards, or persistence beyond optional `localStorage` for
  settings + best stats.
- No mobile/touch controls in v1 (keyboard timing is the point).
- No double-jump variant in v1 (engine leaves room for it).

## Deliverable

A small file set in the repo root (e.g. `index.html` + `js/` modules + a test file),
opened directly in a browser. Tests runnable headlessly.
