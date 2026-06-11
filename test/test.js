// Headless tests for the pure logic. Run with:  node test/test.js
'use strict';
var assert = require('assert');
var levels = require('../js/levels.js');
var Scorer = require('../js/scorer.js');
var engine = require('../js/engine.js');
var RepRecorder = engine.RepRecorder;

var L1 = levels.byId(1);
var T = levels.targets(L1); // { jump:800, release:1100, repress:1550 }

var passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ok - ' + name);
}

console.log('scorer.scoreEvent');

test('exact hit is Perfect, 100 pts', function () {
  var r = Scorer.scoreEvent(T.jump, T.jump, L1);
  assert.strictEqual(r.judgment, Scorer.PERFECT);
  assert.strictEqual(r.points, 100);
  assert.strictEqual(r.delta, 0);
});

test('within perfect window is Perfect', function () {
  var r = Scorer.scoreEvent(T.jump + L1.perfect, T.jump, L1);
  assert.strictEqual(r.judgment, Scorer.PERFECT);
  assert.strictEqual(r.points, 100);
});

test('just past perfect window, early, is Early with partial points', function () {
  var r = Scorer.scoreEvent(T.jump - (L1.perfect + 1), T.jump, L1);
  assert.strictEqual(r.judgment, Scorer.EARLY);
  assert.ok(r.points > 0 && r.points < 100, 'points in (0,100), got ' + r.points);
});

test('just past perfect window, late, is Late', function () {
  var r = Scorer.scoreEvent(T.jump + (L1.perfect + 1), T.jump, L1);
  assert.strictEqual(r.judgment, Scorer.LATE);
});

test('at edge of good window still scores (>0)', function () {
  var r = Scorer.scoreEvent(T.jump + L1.good, T.jump, L1);
  assert.notStrictEqual(r.judgment, Scorer.MISSED);
  assert.ok(r.points >= 0);
});

test('beyond good window is Missed even though pressed', function () {
  var r = Scorer.scoreEvent(T.jump + L1.good + 1, T.jump, L1);
  assert.strictEqual(r.judgment, Scorer.MISSED);
  assert.strictEqual(r.points, 0);
});

test('no press is Missed with null delta', function () {
  var r = Scorer.scoreEvent(null, T.jump, L1);
  assert.strictEqual(r.judgment, Scorer.MISSED);
  assert.strictEqual(r.delta, null);
});

test('partial points never reach 100 outside perfect window', function () {
  var r = Scorer.scoreEvent(T.jump + L1.perfect + 1, T.jump, L1);
  assert.ok(r.points <= 99);
});

console.log('scorer.scoreRep');

test('all-perfect rep scores 100 with 3 perfects', function () {
  var rep = Scorer.scoreRep({ jump: T.jump, release: T.release, repress: T.repress }, L1);
  assert.strictEqual(rep.score, 100);
  assert.strictEqual(rep.perfectCount, 3);
});

test('one missed event lowers score and perfectCount', function () {
  var rep = Scorer.scoreRep({ jump: T.jump, release: null, repress: T.repress }, L1);
  assert.ok(rep.score < 100);
  assert.strictEqual(rep.perfectCount, 2);
  assert.strictEqual(rep.events.release.judgment, Scorer.MISSED);
});

test('score is the mean of the three event points', function () {
  // jump perfect (100), release missed (0), repress perfect (100) => 200/3 = 67
  var rep = Scorer.scoreRep({ jump: T.jump, release: null, repress: T.repress }, L1);
  assert.strictEqual(rep.score, Math.round((100 + 0 + 100) / 3));
});

console.log('RepRecorder');

test('captures a clean sequence (run->release->jump->run) relative to start', function () {
  var r = new RepRecorder();
  assert.strictEqual(r.onArrowDown(1000), 'start'); // run
  assert.strictEqual(r.onArrowUp(1750), 'release');  // release first
  assert.strictEqual(r.onJumpDown(1930), 'jump');    // then jump
  assert.strictEqual(r.onArrowDown(2360), 'repress');// then run again
  assert.ok(r.isComplete());
  var rel = r.getRelative();
  assert.strictEqual(rel.release, 750);
  assert.strictEqual(rel.jump, 930);
  assert.strictEqual(rel.repress, 1360);
});

test('events before rep start are ignored', function () {
  var r = new RepRecorder();
  assert.strictEqual(r.onJumpDown(500), null); // no rep yet
  assert.strictEqual(r.onArrowUp(500), null);
  assert.strictEqual(r.isComplete(), false);
});

test('only first jump is recorded (later jumps ignored)', function () {
  var r = new RepRecorder();
  r.onArrowDown(0);
  assert.strictEqual(r.onJumpDown(800), 'jump');
  assert.strictEqual(r.onJumpDown(900), null);
  assert.strictEqual(r.getRelative().jump, 800);
});

test('repress only recorded after a release', function () {
  var r = new RepRecorder();
  r.onArrowDown(0);
  // a second arrow-down before any release must not count as repress
  assert.strictEqual(r.onArrowDown(700), null);
  assert.strictEqual(r.getRelative().repress, null);
  r.onArrowUp(1100);
  assert.strictEqual(r.onArrowDown(1550), 'repress');
});

console.log('\nAll ' + passed + ' tests passed.');
