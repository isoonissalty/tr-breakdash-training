// engine.js — RepRecorder captures the timing events of one break-dash rep.
//
// Sequence captured (times stored relative to rep start):
//   1. arrow down (from idle)  -> starts the rep (t=0)
//   2. jump down               -> jump
//   3. arrow up                -> release
//   4. arrow down (again)      -> repress
//
// The recorder is deliberately lenient about ordering but records the first
// occurrence of each expected event. Auto-repeat filtering is the input layer's
// job; the recorder assumes it receives clean down/up edges.
(function (global) {
  'use strict';

  function RepRecorder() {
    this.reset();
  }

  RepRecorder.prototype.reset = function () {
    this.started = false;
    this.tStart = 0;
    this.released = false; // arrow has been released at least once
    this.jump = null;
    this.release = null;
    this.repress = null;
  };

  // Call when the arrow key goes down. `now` is a monotonic timestamp (ms).
  RepRecorder.prototype.onArrowDown = function (now) {
    if (!this.started) {
      // First arrow press begins the rep.
      this.started = true;
      this.tStart = now;
      return 'start';
    }
    if (this.released && this.repress == null) {
      this.repress = now - this.tStart;
      return 'repress';
    }
    return null;
  };

  // Call when the arrow key goes up.
  RepRecorder.prototype.onArrowUp = function (now) {
    if (!this.started) return null;
    if (this.release == null) {
      this.release = now - this.tStart;
      this.released = true;
      return 'release';
    }
    return null;
  };

  // Call when the jump key goes down.
  RepRecorder.prototype.onJumpDown = function (now) {
    if (!this.started) return null;
    if (this.jump == null) {
      this.jump = now - this.tStart;
      return 'jump';
    }
    return null;
  };

  RepRecorder.prototype.elapsed = function (now) {
    return this.started ? now - this.tStart : 0;
  };

  RepRecorder.prototype.isComplete = function () {
    return this.jump != null && this.release != null && this.repress != null;
  };

  RepRecorder.prototype.getRelative = function () {
    return { jump: this.jump, release: this.release, repress: this.repress };
  };

  var api = { RepRecorder: RepRecorder };

  global.BD = global.BD || {};
  global.BD.RepRecorder = RepRecorder;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : global);
