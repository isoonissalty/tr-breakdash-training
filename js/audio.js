// audio.js — tiny WebAudio helper: metronome ticks + hit/miss blips. Toggleable.
(function (global) {
  'use strict';

  function Audio() {
    this.ctx = null;
    this.enabled = true;
  }

  Audio.prototype._ensure = function () {
    if (!this.ctx) {
      var Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  };

  Audio.prototype.beep = function (freq, durMs, gain) {
    if (!this.enabled) return;
    var ctx = this._ensure();
    if (!ctx) return;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.frequency.value = freq;
    osc.type = 'square';
    g.gain.value = gain == null ? 0.06 : gain;
    osc.connect(g);
    g.connect(ctx.destination);
    var t = ctx.currentTime;
    osc.start(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + durMs / 1000);
    osc.stop(t + durMs / 1000 + 0.02);
  };

  Audio.prototype.tick = function () { this.beep(880, 40, 0.05); };
  Audio.prototype.hitPerfect = function () { this.beep(1320, 70, 0.08); };
  Audio.prototype.hitOk = function () { this.beep(660, 70, 0.06); };
  Audio.prototype.miss = function () { this.beep(180, 120, 0.07); };

  global.BD = global.BD || {};
  global.BD.Audio = Audio;
})(typeof window !== 'undefined' ? window : global);
