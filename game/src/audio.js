/*
 * audio.js - every sound is synthesized with WebAudio: a two-oscillator
 * kart engine whose pitch follows speed, a looping synthwave bass/arp
 * groove, and one-shot effects for pickups, boosts, bumps and fanfares.
 * The context is only created after the first user gesture, so menu and
 * screenshot modes stay silent and error-free.
 */
(function () {
  'use strict';
  var NK = window.NK;

  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, engine = null, engineGain = null;
  var musicTimer = 0, step = 0, nextNoteAt = 0, muted = false;

  // A-minor synthwave loop: driving bass eighths under a bright arp.
  var BASS = [110, 110, 130.81, 110, 98, 98, 146.83, 123.47,
              87.31, 87.31, 110, 87.31, 98, 123.47, 146.83, 164.81];
  var ARP = [440, 523.25, 659.25, 880, 659.25, 523.25, 440, 659.25,
             349.23, 440, 523.25, 698.46, 523.25, 440, 392, 587.33];

  function ensure() {
    if (ctx || !AC) return !!ctx;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.55;
      master.connect(ctx.destination);
      // Engine: sawtooth + square sub through a lowpass, gain by throttle.
      var osc1 = ctx.createOscillator(); osc1.type = 'sawtooth';
      var osc2 = ctx.createOscillator(); osc2.type = 'square';
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 900; filter.Q.value = 2;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      osc1.connect(filter); osc2.connect(filter);
      filter.connect(engineGain); engineGain.connect(master);
      osc1.start(); osc2.start();
      engine = { osc1: osc1, osc2: osc2, filter: filter };
      nextNoteAt = ctx.currentTime + 0.1;
    } catch (e) { ctx = null; }
    return !!ctx;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx) return;
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, freq, delay) {
    if (!ctx) return;
    var t = ctx.currentTime + (delay || 0);
    var len = Math.max(1, (dur * ctx.sampleRate) | 0);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    var g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  function scheduleMusic() {
    if (!ctx) return;
    var spb = 60 / 132 / 2; // eighth notes at 132 bpm
    while (nextNoteAt < ctx.currentTime + 0.18) {
      var delay = Math.max(0, nextNoteAt - ctx.currentTime);
      var i = step % 16;
      tone(BASS[i], spb * 0.92, 'triangle', 0.16, null, delay);
      if (step % 2 === 0) tone(ARP[i], spb * 1.7, 'square', 0.035, null, delay);
      if (step % 4 === 2) noise(0.05, 0.05, 6000, delay);
      if (step % 8 === 0) tone(55, 0.16, 'sine', 0.30, 38, delay);
      nextNoteAt += spb;
      step++;
    }
  }

  NK.audio = {
    unlock: function () {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    toggleMute: function () {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    isMuted: function () { return muted; },
    // Called every frame: engine pitch/gain plus the music scheduler.
    update: function (speedPct, racing) {
      if (!ctx) return;
      musicTimer -= 1;
      if (musicTimer <= 0) { scheduleMusic(); musicTimer = 6; }
      if (engine) {
        var f = 55 + speedPct * 235;
        engine.osc1.frequency.setTargetAtTime(f, ctx.currentTime, 0.05);
        engine.osc2.frequency.setTargetAtTime(f * 0.5 + 2, ctx.currentTime, 0.05);
        engine.filter.frequency.setTargetAtTime(500 + speedPct * 2200, ctx.currentTime, 0.08);
        engineGain.gain.setTargetAtTime(racing ? 0.05 + speedPct * 0.075 : 0.0,
          ctx.currentTime, 0.09);
      }
    },
    countBeep: function (go) {
      tone(go ? 880 : 440, go ? 0.55 : 0.18, 'square', 0.14);
      if (go) tone(1320, 0.5, 'square', 0.08, null, 0.02);
    },
    pickup: function () {
      tone(784, 0.09, 'square', 0.10);
      tone(1175, 0.14, 'square', 0.10, null, 0.07);
    },
    boost: function () {
      noise(0.7, 0.16, 1200);
      tone(220, 0.65, 'sawtooth', 0.07, 880);
    },
    bump: function () { noise(0.16, 0.22, 300); tone(90, 0.2, 'sine', 0.25, 45); },
    slip: function () { tone(900, 0.5, 'sine', 0.12, 240); },
    shield: function () { tone(523, 0.3, 'sine', 0.12, 1046); },
    lap: function () {
      tone(659, 0.12, 'square', 0.10);
      tone(988, 0.22, 'square', 0.10, null, 0.11);
    },
    finish: function () {
      var notes = [523, 659, 784, 1046, 784, 1046];
      for (var i = 0; i < notes.length; i++)
        tone(notes[i], 0.34, 'square', 0.11, null, i * 0.15);
    },
    click: function () { tone(660, 0.06, 'square', 0.08); }
  };
})();
