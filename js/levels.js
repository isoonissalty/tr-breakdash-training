// levels.js — progressive difficulty configs for the Break Dash trainer.
// All timing values are milliseconds relative to the moment the player presses
// and holds the arrow key (rep start, t=0).
//
// Real break-dash order is: run -> release -> jump -> run (re-press).
// A rep has three scored events:
//   release : ideal at  runup                              (let go of the held arrow)
//   jump    : ideal at  runup + releaseToJump              (press Jump / Left Ctrl)
//   repress : ideal at  runup + releaseToJump + jumpToRepress (press arrow again)
//
// `perfect` is the ± window for a Perfect; `good` is the outer ± tolerance.
// Anything outside `good` (or no input) counts as Missed.
(function (global) {
  'use strict';

  var LEVELS = [
    {
      id: 1,
      name: 'L1 · Beginner',
      tempoLabel: 'Slow',
      runup: 600,          // run before releasing the arrow
      releaseToJump: 120,  // release, then jump quickly after — tight burst
      jumpToRepress: 160,  // re-press the arrow right after the jump
      landMargin: 90,
      perfect: 60,
      good: 110,
      aids: { ghost: true, markers: true, metronome: true },
      unlockAccuracy: 70
    },
    {
      id: 2,
      name: 'L2 · Improver',
      tempoLabel: 'Medium',
      runup: 540,
      releaseToJump: 100,
      jumpToRepress: 140,
      landMargin: 85,
      perfect: 45,
      good: 85,
      aids: { ghost: false, markers: true, metronome: true },
      unlockAccuracy: 75
    },
    {
      id: 3,
      name: 'L3 · Advanced',
      tempoLabel: 'Fast',
      runup: 480,
      releaseToJump: 85,
      jumpToRepress: 120,
      landMargin: 80,
      perfect: 34,
      good: 62,
      aids: { ghost: false, markers: true, metronome: false },
      unlockAccuracy: 80
    },
    {
      id: 4,
      name: 'L4 · Real',
      tempoLabel: 'Real game',
      runup: 440,
      releaseToJump: 70,
      jumpToRepress: 100,
      landMargin: 70,
      perfect: 26, // ~1.5 frames @60fps
      good: 45,
      aids: { ghost: false, markers: false, metronome: false },
      unlockAccuracy: 100
    }
  ];

  // Absolute target times (ms from rep start) for each scored event.
  // Order: release -> jump -> repress.
  function targets(level) {
    var release = level.runup;
    var jump = release + level.releaseToJump;
    var repress = jump + level.jumpToRepress;
    return { jump: jump, release: release, repress: repress };
  }

  // When the runner visually lands (for the arc animation).
  function landTime(level) {
    return targets(level).repress + level.landMargin;
  }

  function byId(id) {
    for (var i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].id === id) return LEVELS[i];
    }
    return null;
  }

  var api = { LEVELS: LEVELS, targets: targets, landTime: landTime, byId: byId };

  global.BD = global.BD || {};
  global.BD.levels = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : global);
