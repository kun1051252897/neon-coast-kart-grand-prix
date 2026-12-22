/*
 * util.js - shared constants, math helpers and a tiny seeded RNG.
 * Everything in the game hangs off the single NK namespace so the
 * classic scripts can cooperate without a module loader or bundler.
 */
(function () {
  'use strict';
  var NK = window.NK = window.NK || {};

  NK.W = 1280;
  NK.H = 720;

  // Road / camera constants for the pseudo-3D projection.
  NK.SEG_LEN = 200;          // world units per road segment
  NK.RUMBLE = 3;             // segments per red/white rumble band
  NK.ROAD_W = 2050;          // half-width of the road in world units
  NK.LANES = 3;
  NK.CAM_H = 1080;           // camera height above the road
  NK.CAM_DEPTH = 0.84;       // 1 / tan(fieldOfView / 2), tuned by eye
  NK.PLAYER_Z = NK.CAM_H * NK.CAM_DEPTH;
  NK.DRAW_DIST = 150;        // segments drawn ahead of the camera
  NK.FOG_DENSITY = 4.6;

  // Race constants.
  NK.TOTAL_LAPS = 3;
  NK.MAX_SPEED = 11600;      // world units per second at full throttle
  NK.BOOST_SPEED = 15600;
  NK.OFFROAD_MAX = 4200;
  NK.START_SEG = 34;         // segment holding the start/finish line

  NK.clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  NK.lerp = function (a, b, t) { return a + (b - a) * t; };
  NK.easeIn = function (a, b, t) { return a + (b - a) * t * t; };
  NK.easeInOut = function (a, b, t) {
    return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
  };
  NK.overlap = function (x1, w1, x2, w2, pct) {
    var half = (pct || 1) / 2;
    var min1 = x1 - w1 * half, max1 = x1 + w1 * half;
    var min2 = x2 - w2 * half, max2 = x2 + w2 * half;
    return !(max1 < min2 || min1 > max2);
  };
  NK.fmtTime = function (t) {
    if (t == null || !isFinite(t)) return '--:--.--';
    var m = Math.floor(t / 60);
    var s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  };
  NK.ordinal = function (n) {
    return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
  };

  // Deterministic RNG (mulberry32) so screenshot scenes are reproducible.
  NK.makeRng = function (seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // Canvas helpers shared by the renderer and HUD.
  NK.roundRect = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  NK.poly = function (ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  };
  NK.text = function (ctx, str, x, y, size, fill, align, weight) {
    ctx.font = (weight || 900) + ' ' + size + 'px "Arial Black", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(24,6,38,0.88)';
    ctx.lineWidth = Math.max(2, size / 7);
    ctx.strokeText(str, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(str, x, y);
  };
})();
