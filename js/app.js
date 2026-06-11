// app.js — glue: input handling, rep lifecycle, demo/ghost, metronome, stats,
// level unlocks, persistence, and DOM wiring. Browser-only.
(function (global) {
  'use strict';

  var BD = global.BD;
  var levels = BD.levels;
  var Scorer = BD.Scorer;

  var STORE = 'bd.state.v1';

  function loadState() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE));
      if (s && s.settings && s.progress) return s;
    } catch (e) {}
    return {
      settings: { audio: true, dashKey: 'ArrowRight', jumpKey: 'Control' },
      progress: { bestAcc: {}, unlocked: [1] }
    };
  }

  function saveState(s) {
    try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) {}
  }

  function keyLabel(code) {
    if (code === ' ') return 'Space';
    if (code === 'ArrowRight') return '→';
    if (code === 'ArrowLeft') return '←';
    if (code === 'ArrowUp') return '↑';
    if (code === 'ArrowDown') return '↓';
    if (code === 'Control' || code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
    if (code === 'Shift') return 'Shift';
    if (code.length === 1) return code.toUpperCase();
    return code;
  }

  function App(opts) {
    this.state = loadState();
    this.canvas = opts.canvas;
    this.renderer = new BD.Renderer(this.canvas);
    this.audio = new BD.Audio();
    this.audio.enabled = this.state.settings.audio;
    this.level = levels.byId(1);
    this.renderer.setLevel(this.level);

    this.recorder = new BD.RepRecorder();
    this.phase = 'idle';        // idle | live | result | demo
    this.result = null;
    this.metronomeTimers = [];
    this.finalizeTimer = null;  // fires when a rep is complete (setTimeout, not rAF)
    this.timeoutTimer = null;   // safety: finalize a stalled rep even if hidden
    this.demo = null;           // { start, perfectRel }
    this.remapTarget = null;    // 'dash' | 'jump' when awaiting a key

    this.held = {};             // physical key down-state, filters auto-repeat
    this.session = { reps: 0, sumScore: 0, streak: 0, bestStreak: 0 };

    this.dom = opts.dom;
    this._bind();
    this._refreshUI();
    this._loop();
  }

  App.prototype.now = function () { return global.performance.now(); };

  App.prototype._bind = function () {
    var self = this;
    global.addEventListener('keydown', function (e) { self._onKeyDown(e); });
    global.addEventListener('keyup', function (e) { self._onKeyUp(e); });
    global.addEventListener('blur', function () { self._abortRep(); });

    this.dom.demoBtn.addEventListener('click', function () { self._startDemo(); });
    this.dom.resetBtn.addEventListener('click', function () { self._resetRep(); });
    this.dom.audioToggle.addEventListener('change', function (e) {
      self.audio.enabled = e.target.checked;
      self.state.settings.audio = e.target.checked;
      saveState(self.state);
    });
    this.dom.remapDash.addEventListener('click', function () { self._beginRemap('dash'); });
    this.dom.remapJump.addEventListener('click', function () { self._beginRemap('jump'); });
  };

  App.prototype._beginRemap = function (which) {
    this.remapTarget = which;
    this.dom.hint.textContent = 'Press a key to bind ' + (which === 'dash' ? 'DASH/MOVE' : 'JUMP') + '…';
  };

  App.prototype._onKeyDown = function (e) {
    // remap capture takes priority
    if (this.remapTarget) {
      e.preventDefault();
      if (e.key === 'Escape') { this.remapTarget = null; this._refreshUI(); return; }
      if (this.remapTarget === 'dash') this.state.settings.dashKey = e.key;
      else this.state.settings.jumpKey = e.key;
      this.remapTarget = null;
      saveState(this.state);
      this._refreshUI();
      return;
    }

    if (this.held[e.key]) { e.preventDefault(); return; } // auto-repeat
    this.held[e.key] = true;

    var s = this.state.settings;
    if (e.key === s.dashKey || e.key === s.jumpKey) e.preventDefault();
    if (this.phase === 'demo') return;
    if (this.phase === 'result') this._resetRep();

    var now = this.now();
    if (e.key === s.dashKey) {
      var r = this.recorder.onArrowDown(now);
      if (r === 'start') this._startRep();
      else if (r === 'repress') this._maybeFinalizeSoon();
    } else if (e.key === s.jumpKey) {
      this.recorder.onJumpDown(now);
    }
  };

  App.prototype._onKeyUp = function (e) {
    this.held[e.key] = false;
    if (this.phase !== 'live') return;
    if (e.key === this.state.settings.dashKey) {
      this.recorder.onArrowUp(this.now());
    }
  };

  App.prototype._startRep = function () {
    this.phase = 'live';
    this.result = null;
    this._clearTimers();
    if (this.level.aids.metronome) this._scheduleMetronome();
    // Safety net: if the player stalls (or the tab is hidden so rendering pauses),
    // still resolve the rep. setTimeout fires regardless of page visibility.
    var self = this;
    this.timeoutTimer = setTimeout(function () {
      if (self.phase === 'live') self._finalize();
    }, this.renderer._tMax() + 250);
    this.dom.hint.textContent = 'Go! release → jump → re-press';
  };

  App.prototype._maybeFinalizeSoon = function () {
    if (this.recorder.isComplete() && this.finalizeTimer == null) {
      // small tail so the runner visually lands before we settle on the result
      var self = this;
      this.finalizeTimer = setTimeout(function () { self._finalize(); }, 280);
    }
  };

  App.prototype._clearTimers = function () {
    this._clearMetronome();
    if (this.finalizeTimer != null) { clearTimeout(this.finalizeTimer); this.finalizeTimer = null; }
    if (this.timeoutTimer != null) { clearTimeout(this.timeoutTimer); this.timeoutTimer = null; }
  };

  App.prototype._scheduleMetronome = function () {
    var self = this;
    var T = levels.targets(this.level);
    [T.jump, T.release, T.repress].forEach(function (t) {
      self.metronomeTimers.push(setTimeout(function () {
        if (self.phase === 'live') self.audio.tick();
      }, t));
    });
  };

  App.prototype._clearMetronome = function () {
    this.metronomeTimers.forEach(clearTimeout);
    this.metronomeTimers = [];
  };

  App.prototype._abortRep = function () {
    if (this.phase === 'live') this._resetRep();
  };

  App.prototype._resetRep = function () {
    this._clearTimers();
    this.recorder.reset();
    this.phase = 'idle';
    this.result = null;
    this.held = {};
    this.dom.hint.textContent = 'Hold the DASH key (' + keyLabel(this.state.settings.dashKey) + ') to begin a rep.';
  };

  App.prototype._finalize = function () {
    if (this.phase !== 'live') return; // idempotent: only resolve an active rep once
    this._clearTimers();
    var rel = this.recorder.getRelative();
    this.result = Scorer.scoreRep(rel, this.level);
    this.phase = 'result';
    this.finalizeAt = null;

    // audio summary
    if (this.result.perfectCount === 3) this.audio.hitPerfect();
    else if (this.result.score >= 60) this.audio.hitOk();
    else this.audio.miss();

    this._recordStats(this.result);
    this._showResultText(rel);
  };

  App.prototype._showResultText = function (rel) {
    var ev = this.result.events;
    var lines = [
      Scorer.hint('Release', ev.release),
      Scorer.hint('Jump', ev.jump),
      Scorer.hint('Re-press', ev.repress)
    ];
    this.dom.hint.textContent = 'Score ' + this.result.score + '  ·  ' + lines.join('  ·  ') +
      '  —  press ' + keyLabel(this.state.settings.dashKey) + ' to go again';
  };

  App.prototype._recordStats = function (result) {
    this.session.reps++;
    this.session.sumScore += result.score;
    if (result.score >= 80) {
      this.session.streak++;
      if (this.session.streak > this.session.bestStreak) this.session.bestStreak = this.session.streak;
    } else {
      this.session.streak = 0;
    }

    // lifetime best accuracy per level + unlocks
    var id = this.level.id;
    var prev = this.state.progress.bestAcc[id] || 0;
    if (result.score > prev) this.state.progress.bestAcc[id] = result.score;
    var next = levels.byId(id + 1);
    if (next && this.state.progress.bestAcc[id] >= this.level.unlockAccuracy &&
        this.state.progress.unlocked.indexOf(next.id) === -1) {
      this.state.progress.unlocked.push(next.id);
      this.dom.hint.textContent = '🔓 Unlocked ' + next.name + '!  ' + this.dom.hint.textContent;
      this._renderLevelButtons(); // reflect the unlock in the level buttons immediately
    }
    saveState(this.state);
    this._refreshStats();
  };

  // ---- Demo / ghost playback ----
  App.prototype._startDemo = function () {
    if (this.phase === 'live') return;
    this._resetRep();
    this.phase = 'demo';
    var T = levels.targets(this.level);
    this.demo = { start: this.now(), T: T, land: levels.landTime(this.level), ticked: {} };
    this.dom.hint.textContent = 'Demo: watch the ideal rhythm.';
  };

  App.prototype._demoRecorder = function (elapsed) {
    // a synthetic recorder reflecting a perfect run up to `elapsed`
    var T = this.demo.T;
    var rec = { started: true };
    rec.getRelative = function () {
      return {
        jump: elapsed >= T.jump ? T.jump : null,
        release: elapsed >= T.release ? T.release : null,
        repress: elapsed >= T.repress ? T.repress : null
      };
    };
    return rec;
  };

  // ---- main loop ----
  App.prototype._loop = function () {
    var self = this;
    function frame() {
      self._tick();
      global.requestAnimationFrame(frame);
    }
    global.requestAnimationFrame(frame);
  };

  App.prototype._tick = function () {
    var now = this.now();
    var aids = this.level.aids;

    if (this.phase === 'live') {
      // Rendering only — rep completion is driven by setTimeout in _maybeFinalizeSoon
      // / _startRep, so scoring still happens even when the tab is hidden (rAF paused).
      var elapsed = this.recorder.elapsed(now);
      this.renderer.render({ phase: 'live', elapsed: elapsed, recorder: this.recorder, result: null, aids: aids });
    } else if (this.phase === 'demo') {
      var de = now - this.demo.start;
      // metronome ticks during demo
      var T = this.demo.T;
      var self = this;
      [['jump', T.jump], ['release', T.release], ['repress', T.repress]].forEach(function (p) {
        if (de >= p[1] && !self.demo.ticked[p[0]]) { self.demo.ticked[p[0]] = true; self.audio.tick(); }
      });
      if (de > this.demo.land + 400) { this._resetRep(); return; }
      this.renderer.render({
        phase: 'demo', elapsed: de, recorder: this._demoRecorder(de), result: null,
        aids: { ghost: true, markers: true }
      });
    } else if (this.phase === 'result') {
      this.renderer.render({
        phase: 'result', elapsed: levels.landTime(this.level), recorder: this.recorder,
        result: this.result, aids: aids
      });
    } else {
      this.renderer.render({ phase: 'idle', elapsed: 0, recorder: this.recorder, result: null, aids: aids });
    }
  };

  // ---- UI ----
  App.prototype._refreshUI = function () {
    this._renderLevelButtons();
    this.dom.audioToggle.checked = this.audio.enabled;
    this.dom.remapDash.textContent = 'Dash/Move: ' + keyLabel(this.state.settings.dashKey);
    this.dom.remapJump.textContent = 'Jump: ' + keyLabel(this.state.settings.jumpKey);
    if (this.phase === 'idle' && !this.remapTarget) {
      this.dom.hint.textContent = 'Hold the DASH key (' + keyLabel(this.state.settings.dashKey) +
        ') to run, then release → jump → re-press.';
    }
    this._refreshStats();
  };

  App.prototype._renderLevelButtons = function () {
    var self = this;
    this.dom.levelRow.innerHTML = '';
    levels.LEVELS.forEach(function (lv) {
      var unlocked = self.state.progress.unlocked.indexOf(lv.id) !== -1;
      var best = self.state.progress.bestAcc[lv.id] || 0;
      var btn = document.createElement('button');
      btn.className = 'level-btn' + (lv.id === self.level.id ? ' active' : '') + (unlocked ? '' : ' locked');
      btn.disabled = !unlocked;
      btn.innerHTML = '<span class="lv-name">' + (unlocked ? '' : '🔒 ') + lv.name + '</span>' +
        '<span class="lv-sub">' + lv.tempoLabel + ' · ±' + lv.perfect + 'ms' +
        (best ? ' · best ' + best : '') + '</span>';
      btn.addEventListener('click', function () { self._selectLevel(lv); });
      self.dom.levelRow.appendChild(btn);
    });
  };

  App.prototype._selectLevel = function (lv) {
    this.level = lv;
    this.renderer.setLevel(lv);
    this._resetRep();
    this._refreshUI();
  };

  App.prototype._refreshStats = function () {
    var s = this.session;
    var avg = s.reps ? Math.round(s.sumScore / s.reps) : 0;
    this.dom.statReps.textContent = s.reps;
    this.dom.statAvg.textContent = avg;
    this.dom.statStreak.textContent = s.streak;
    this.dom.statBest.textContent = s.bestStreak;
  };

  global.BD = global.BD || {};
  global.BD.App = App;
})(typeof window !== 'undefined' ? window : global);
