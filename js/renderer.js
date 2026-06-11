// renderer.js — Canvas 2D drawing of the jump arc, runner, markers, dash bar,
// and per-event feedback. Pure drawing given a state object; no game logic.
(function (global) {
  'use strict';

  var COL = {
    bg: '#0e1320',
    ground: '#2a3550',
    ruler: '#1c2740',
    arcIdeal: 'rgba(120,160,255,0.28)',
    dashIdeal: 'rgba(90,200,140,0.22)',
    dashLive: '#34d27a',
    runner: '#ffd35c',
    runnerEdge: '#7a5a10',
    playhead: 'rgba(255,255,255,0.35)',
    text: '#cdd6f4',
    sub: '#7f8bb0',
    Perfect: '#34d27a',
    Early: '#f2b441',
    Late: '#e06c9b',
    Missed: '#e2574c'
  };

  function Renderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.level = null;
    this.padL = 70;
    this.padR = 40;
  }

  Renderer.prototype.setLevel = function (level) { this.level = level; };

  Renderer.prototype._dims = function () {
    return { W: this.canvas.width, H: this.canvas.height };
  };

  // Used by app for the live timeout / result elapsed.
  Renderer.prototype._tMax = function () {
    return global.BD.levels.landTime(this.level) + 500;
  };

  // Visible time window — zoomed onto the action (the release→jump→repress burst)
  // plus a short run-in and landing tail, so tight markers stay readable.
  Renderer.prototype._view = function () {
    var T = global.BD.levels.targets(this.level);
    var land = global.BD.levels.landTime(this.level);
    var t0 = Math.max(0, T.release - 420);
    var t1 = land + 220;
    return { t0: t0, t1: t1 };
  };

  Renderer.prototype._x = function (t) {
    var W = this.canvas.width;
    var usable = W - this.padL - this.padR;
    var v = this._view();
    return this.padL + ((t - v.t0) / (v.t1 - v.t0)) * usable;
  };

  Renderer.prototype._groundY = function () { return this.canvas.height - 64; };

  // Parabolic arc height (0 at takeoff/land, peak in middle).
  Renderer.prototype._arcY = function (t, t0, t1, peak) {
    if (t <= t0 || t >= t1) return this._groundY();
    var u = (t - t0) / (t1 - t0); // 0..1
    var h = peak * (1 - Math.pow(2 * u - 1, 2));
    return this._groundY() - h;
  };

  // state: { phase, elapsed, recorder, result, aids }
  Renderer.prototype.render = function (state) {
    var ctx = this.ctx;
    var d = this._dims();
    var lv = this.level;
    var T = global.BD.levels.targets(lv);
    var land = global.BD.levels.landTime(lv);
    var groundY = this._groundY();
    var peak = 130;

    ctx.clearRect(0, 0, d.W, d.H);
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, d.W, d.H);

    // ground
    ctx.strokeStyle = COL.ground;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY + 1);
    ctx.lineTo(d.W, groundY + 1);
    ctx.stroke();

    // ideal dash bar along the ground: held [0,release], gap, held [repress, end]
    this._dashSegment(0, T.release, COL.dashIdeal, groundY + 14, 8);
    this._dashSegment(T.repress, this._tMax(), COL.dashIdeal, groundY + 14, 8);

    // ideal arc
    if (state.aids.ghost || state.aids.markers) {
      ctx.strokeStyle = COL.arcIdeal;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      var first = true;
      for (var t = T.jump; t <= land; t += 12) {
        var x = this._x(t);
        var y = this._arcY(t, T.jump, land, peak);
        if (first) { ctx.moveTo(x, y); first = false; } else { ctx.lineTo(x, y); }
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // markers for the three scored events
    if (state.aids.markers || (state.result)) {
      this._marker('JUMP', T.jump, this._arcY(T.jump, T.jump, land, peak), state.result, 'jump');
      this._marker('RELEASE', T.release, this._arcY(T.release, T.jump, land, peak), state.result, 'release');
      this._marker('RE-PRESS', T.repress, this._arcY(T.repress, T.jump, land, peak), state.result, 'repress');
    }

    // live dash bar (what the player actually held)
    var rec = state.recorder;
    if (rec && rec.started) {
      var rel = rec.getRelative();
      var elapsed = state.elapsed;
      var heldEnd = rel.release != null ? rel.release : elapsed;
      this._dashSegment(0, heldEnd, COL.dashLive, groundY + 14, 8);
      if (rel.repress != null) {
        this._dashSegment(rel.repress, elapsed, COL.dashLive, groundY + 14, 8);
      }

      // playhead
      var px = this._x(Math.min(elapsed, this._tMax()));
      ctx.strokeStyle = COL.playhead;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, 8);
      ctx.lineTo(px, groundY);
      ctx.stroke();

      // runner
      this._drawRunner(rel, elapsed, T, land, peak, groundY);
    } else {
      // idle: runner waiting at start
      this._runnerDot(this._x(0), groundY, COL.runner);
    }

    // axis labels
    ctx.fillStyle = COL.sub;
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillText('run → release → jump → re-press', this.padL, 18);
  };

  Renderer.prototype._drawRunner = function (rel, elapsed, T, land, peak, groundY) {
    var x = this._x(Math.min(elapsed, this._tMax()));
    var y = groundY;
    if (rel.jump != null) {
      var airDur = land - T.jump;
      var landActual = rel.jump + airDur;
      if (elapsed >= rel.jump && elapsed <= landActual) {
        y = this._arcY(elapsed, rel.jump, landActual, peak);
      }
    }
    this._runnerDot(x, y, COL.runner);
  };

  Renderer.prototype._runnerDot = function (x, y, color) {
    var ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y - 12, 11, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = COL.runnerEdge;
    ctx.stroke();
  };

  Renderer.prototype._dashSegment = function (t0, t1, color, y, h) {
    if (t1 <= t0) return;
    var ctx = this.ctx;
    var x0 = this._x(t0);
    var x1 = this._x(Math.min(t1, this._tMax()));
    ctx.fillStyle = color;
    ctx.fillRect(x0, y, Math.max(1, x1 - x0), h);
  };

  Renderer.prototype._marker = function (label, t, y, result, key) {
    var ctx = this.ctx;
    var x = this._x(t);
    var groundY = this._groundY();
    var col = COL.sub;
    var note = '';
    if (result && result.events[key]) {
      var ev = result.events[key];
      col = COL[ev.judgment] || COL.sub;
      note = ev.judgment === 'Missed'
        ? 'miss'
        : (ev.judgment === 'Perfect' ? 'perfect' : (ev.judgment.toLowerCase() + ' ' + Math.abs(Math.round(ev.delta)) + 'ms'));
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x, groundY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();

    ctx.fillStyle = col;
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y - 22);
    if (note) ctx.fillText(note, x, groundY + 36);
    ctx.textAlign = 'left';
  };

  global.BD = global.BD || {};
  global.BD.Renderer = Renderer;
})(typeof window !== 'undefined' ? window : global);
