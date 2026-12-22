/*
 * input.js - keyboard state plus pointer handling. Driving keys are
 * polled each frame; one-shot actions (item, pause, restart, mute)
 * are queued as flags the game loop consumes. Holding the pointer
 * on the canvas steers toward that side, which also covers touch.
 */
(function () {
  'use strict';
  var NK = window.NK;

  var down = {};
  var pressed = {};
  var pointer = { held: false, x: 0, y: 0, clicked: null };

  var GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];

  window.addEventListener('keydown', function (e) {
    if (GAME_KEYS.indexOf(e.code) >= 0) e.preventDefault();
    if (!e.repeat) pressed[e.code] = true;
    down[e.code] = true;
    NK.audio.unlock();
  });
  window.addEventListener('keyup', function (e) { down[e.code] = false; });
  window.addEventListener('blur', function () { down = {}; pointer.held = false; });

  NK.input = {
    attach: function (canvas) {
      function toGame(e) {
        var r = canvas.getBoundingClientRect();
        return {
          x: (e.clientX - r.left) / r.width * NK.W,
          y: (e.clientY - r.top) / r.height * NK.H
        };
      }
      canvas.addEventListener('pointerdown', function (e) {
        NK.audio.unlock();
        var p = toGame(e);
        pointer.held = true;
        pointer.x = p.x; pointer.y = p.y;
        pointer.clicked = p;
      });
      canvas.addEventListener('pointermove', function (e) {
        var p = toGame(e);
        pointer.x = p.x; pointer.y = p.y;
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (name) {
        canvas.addEventListener(name, function () { pointer.held = false; });
      });
    },
    steer: function () {
      var s = 0;
      if (down.ArrowLeft || down.KeyA) s -= 1;
      if (down.ArrowRight || down.KeyD) s += 1;
      if (s === 0 && pointer.held)
        s = NK.clamp((pointer.x - NK.W / 2) / (NK.W * 0.28), -1, 1);
      return s;
    },
    throttle: function () { return !!(down.ArrowUp || down.KeyW); },
    brake: function () { return !!(down.ArrowDown || down.KeyS); },
    drift: function () { return !!(down.ShiftLeft || down.ShiftRight); },
    // One-shot queries clear their flag when read.
    take: function (code) {
      var v = !!pressed[code];
      pressed[code] = false;
      return v;
    },
    takeClick: function () {
      var c = pointer.clicked;
      pointer.clicked = null;
      return c;
    },
    clearPressed: function () { pressed = {}; }
  };
})();
