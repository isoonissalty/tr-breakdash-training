// scorer.js — pure scoring logic. No DOM, no timers. Testable in Node.
//
// Given the player's captured event times (relative to rep start, or null if the
// event never happened) and a level config, produce per-event judgments and a
// rep score in 0..100.
(function (global) {
  'use strict';

  var PERFECT = 'Perfect';
  var EARLY = 'Early';
  var LATE = 'Late';
  var MISSED = 'Missed';

  // Judge a single event. `pressTime` is ms relative to rep start, or null.
  // Returns { judgment, points (0..100), delta (ms; null if missed) }.
  function scoreEvent(pressTime, target, level) {
    if (pressTime == null) {
      return { judgment: MISSED, points: 0, delta: null };
    }
    var delta = pressTime - target; // <0 early, >0 late
    var a = Math.abs(delta);

    if (a > level.good) {
      // Pressed, but so far off it doesn't count.
      return { judgment: MISSED, points: 0, delta: delta };
    }
    if (a <= level.perfect) {
      return { judgment: PERFECT, points: 100, delta: delta };
    }
    // Partial credit, linear from edge of perfect window to edge of good window.
    var span = level.good - level.perfect;
    var points = Math.round(100 * (level.good - a) / span);
    if (points < 0) points = 0;
    if (points > 99) points = 99; // never award 100 outside the perfect window
    return { judgment: delta < 0 ? EARLY : LATE, points: points, delta: delta };
  }

  // events: { jump, release, repress } each a relative ms time or null.
  // Returns { events: {jump:{...}, release:{...}, repress:{...}}, score, perfectCount }.
  function scoreRep(events, level) {
    var t = global.BD.levels.targets(level);
    var jump = scoreEvent(events.jump, t.jump, level);
    var release = scoreEvent(events.release, t.release, level);
    var repress = scoreEvent(events.repress, t.repress, level);

    var score = Math.round((jump.points + release.points + repress.points) / 3);
    var perfectCount =
      (jump.judgment === PERFECT ? 1 : 0) +
      (release.judgment === PERFECT ? 1 : 0) +
      (repress.judgment === PERFECT ? 1 : 0);

    return {
      events: { jump: jump, release: release, repress: repress },
      score: score,
      perfectCount: perfectCount
    };
  }

  // Short coaching hint for an event judgment.
  function hint(name, ev) {
    if (ev.judgment === MISSED) return 'Missed the ' + name;
    if (ev.judgment === PERFECT) return name + ': perfect';
    var amt = Math.abs(Math.round(ev.delta));
    return name + ': ' + ev.judgment.toLowerCase() + ' by ' + amt + 'ms';
  }

  var api = {
    PERFECT: PERFECT, EARLY: EARLY, LATE: LATE, MISSED: MISSED,
    scoreEvent: scoreEvent, scoreRep: scoreRep, hint: hint
  };

  global.BD = global.BD || {};
  global.BD.Scorer = api;
  if (typeof module !== 'undefined' && module.exports) {
    // In Node, levels.js must be loaded so scoreRep can read targets.
    if (!(global.BD && global.BD.levels)) require('./levels.js');
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : global);
