/*
 * sprites.js - all artwork is drawn with canvas paths at runtime:
 * rear-view karts with drivers, palms, neon billboards, lamps, the
 * start gantry, item boxes and bananas. No image files are loaded.
 * Sprites are drawn around (x, y) where y is the ground contact line
 * and w is the on-screen width in pixels.
 */
(function () {
  'use strict';
  var NK = window.NK;

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = NK.clamp((n >> 16) + amt, 0, 255);
    var g = NK.clamp(((n >> 8) & 255) + amt, 0, 255);
    var b = NK.clamp((n & 255) + amt, 0, 255);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  NK.shade = shade;

  // ---- Kart -------------------------------------------------------------
  // opts: { body, accent, suit, helmet, number, name, flame (0..1),
  //         shield, spin (radians), steer (-1..1), drift, player }
  NK.drawKart = function (ctx, x, y, w, o) {
    var h = w * 0.78;
    ctx.save();
    ctx.translate(x, y);
    if (o.spin) ctx.rotate(Math.sin(o.spin) * 0.5);
    if (o.drift) ctx.rotate(o.drift * 0.10);

    // Ground shadow.
    ctx.fillStyle = 'rgba(16,4,28,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.015, w * 0.52, h * 0.075, 0, 0, 6.29);
    ctx.fill();

    var tw = w * 0.20, th = h * 0.34;         // rear tyre size
    function tyre(tx, ty, s) {
      var g = ctx.createLinearGradient(tx - tw * s / 2, 0, tx + tw * s / 2, 0);
      g.addColorStop(0, '#17121f'); g.addColorStop(0.45, '#3d3549');
      g.addColorStop(0.6, '#241c30'); g.addColorStop(1, '#100b18');
      ctx.fillStyle = g;
      NK.roundRect(ctx, tx - tw * s / 2, ty - th * s, tw * s, th * s, tw * s * 0.32);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,180,120,0.35)';
      ctx.fillRect(tx - tw * s * 0.30, ty - th * s * 0.92, tw * s * 0.14, th * s * 0.8);
      ctx.fillStyle = shade(o.accent, -10);
      ctx.beginPath();
      ctx.ellipse(tx, ty - th * s * 0.5, tw * s * 0.20, th * s * 0.20, 0, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = '#0d0a14';
      ctx.beginPath();
      ctx.ellipse(tx, ty - th * s * 0.5, tw * s * 0.09, th * s * 0.09, 0, 0, 6.29);
      ctx.fill();
    }
    // Front tyres peek out ahead of the bodywork.
    tyre(-w * 0.40, -h * 0.16, 0.72);
    tyre(w * 0.40, -h * 0.16, 0.72);

    // Exhaust flames behind the body.
    if (o.flame > 0.02) {
      [-0.13, 0.13].forEach(function (fx) {
        var fl = h * (0.20 + o.flame * 0.30);
        var fg = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + fl);
        fg.addColorStop(0, 'rgba(190,240,255,0.95)');
        fg.addColorStop(0.35, 'rgba(70,170,255,0.85)');
        fg.addColorStop(0.75, 'rgba(255,130,40,0.55)');
        fg.addColorStop(1, 'rgba(255,60,20,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(w * fx - w * 0.042, -h * 0.17);
        ctx.quadraticCurveTo(w * fx, -h * 0.16 + fl, w * fx + w * 0.042, -h * 0.17);
        ctx.closePath(); ctx.fill();
      });
    }

    // Side pods.
    [-1, 1].forEach(function (s) {
      var g = ctx.createLinearGradient(s * w * 0.48, 0, s * w * 0.18, 0);
      g.addColorStop(0, shade(o.body, -55));
      g.addColorStop(0.6, o.body);
      g.addColorStop(1, shade(o.body, 45));
      ctx.fillStyle = g;
      NK.poly(ctx, [
        [s * w * 0.20, -h * 0.34], [s * w * 0.50, -h * 0.30],
        [s * w * 0.52, -h * 0.10], [s * w * 0.24, -h * 0.06]
      ]);
      ctx.fill();
      ctx.fillStyle = o.accent;
      ctx.fillRect(Math.min(s * w * 0.50, s * w * 0.26), -h * 0.145,
        w * 0.24, h * 0.035);
    });

    // Main body / engine cover.
    var bg = ctx.createLinearGradient(0, -h * 0.62, 0, -h * 0.05);
    bg.addColorStop(0, shade(o.body, 70));
    bg.addColorStop(0.45, o.body);
    bg.addColorStop(1, shade(o.body, -60));
    ctx.fillStyle = bg;
    NK.poly(ctx, [
      [-w * 0.30, -h * 0.10], [-w * 0.34, -h * 0.42], [-w * 0.22, -h * 0.58],
      [w * 0.22, -h * 0.58], [w * 0.34, -h * 0.42], [w * 0.30, -h * 0.10]
    ]);
    ctx.fill();
    // Racing stripe down the engine cover.
    ctx.fillStyle = o.accent;
    NK.poly(ctx, [
      [-w * 0.055, -h * 0.575], [w * 0.055, -h * 0.575],
      [w * 0.085, -h * 0.12], [-w * 0.085, -h * 0.12]
    ]);
    ctx.fill();
    // Sunset rim light on the body edges.
    ctx.strokeStyle = 'rgba(255,190,110,0.8)';
    ctx.lineWidth = Math.max(1, w * 0.008);
    ctx.beginPath();
    ctx.moveTo(-w * 0.34, -h * 0.42); ctx.lineTo(-w * 0.22, -h * 0.58);
    ctx.lineTo(w * 0.22, -h * 0.58); ctx.lineTo(w * 0.34, -h * 0.42);
    ctx.stroke();

    // Rear tyres (drawn over the pods) with body-colour mudguards.
    tyre(-w * 0.44, 0, 1);
    tyre(w * 0.44, 0, 1);
    [-1, 1].forEach(function (s) {
      ctx.strokeStyle = shade(o.body, 25);
      ctx.lineWidth = w * 0.045;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(s * w * 0.44, -h * 0.17, w * 0.125, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,190,110,0.75)';
      ctx.lineWidth = Math.max(1, w * 0.012);
      ctx.beginPath();
      ctx.arc(s * w * 0.44, -h * 0.17, w * 0.148, Math.PI * 1.15, Math.PI * 1.8);
      ctx.stroke();
    });
    // Rear diffuser fins between the exhausts.
    ctx.fillStyle = '#171021';
    NK.poly(ctx, [
      [-w * 0.20, -h * 0.045], [w * 0.20, -h * 0.045],
      [w * 0.16, -h * 0.145], [-w * 0.16, -h * 0.145]
    ]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,140,200,0.55)';
    ctx.lineWidth = Math.max(1, w * 0.01);
    [-0.10, 0, 0.10].forEach(function (fx) {
      ctx.beginPath();
      ctx.moveTo(w * fx, -h * 0.05);
      ctx.lineTo(w * fx * 0.8, -h * 0.14);
      ctx.stroke();
    });

    // Seat back and driver torso.
    ctx.fillStyle = '#1d1626';
    NK.roundRect(ctx, -w * 0.17, -h * 0.66, w * 0.34, h * 0.30, w * 0.05);
    ctx.fill();
    var sg = ctx.createLinearGradient(0, -h * 0.82, 0, -h * 0.45);
    sg.addColorStop(0, shade(o.suit, 55));
    sg.addColorStop(1, shade(o.suit, -35));
    ctx.fillStyle = sg;
    NK.poly(ctx, [
      [-w * 0.19, -h * 0.44], [-w * 0.17, -h * 0.72], [-w * 0.08, -h * 0.80],
      [w * 0.08, -h * 0.80], [w * 0.17, -h * 0.72], [w * 0.19, -h * 0.44]
    ]);
    ctx.fill();
    ctx.fillStyle = o.accent;
    ctx.fillRect(-w * 0.035, -h * 0.79, w * 0.07, h * 0.33);
    // Arms reaching to the wheel.
    ctx.strokeStyle = shade(o.suit, -15);
    ctx.lineWidth = w * 0.075;
    ctx.lineCap = 'round';
    [-1, 1].forEach(function (s) {
      ctx.beginPath();
      ctx.moveTo(s * w * 0.16, -h * 0.70);
      ctx.quadraticCurveTo(s * w * 0.27, -h * 0.62,
        s * w * 0.15 + (o.steer || 0) * w * 0.03, -h * 0.55);
      ctx.stroke();
    });
    // Steering wheel hint.
    ctx.strokeStyle = '#14101d';
    ctx.lineWidth = w * 0.028;
    ctx.beginPath();
    ctx.ellipse((o.steer || 0) * w * 0.03, -h * 0.57, w * 0.13, h * 0.055, 0, 0, 6.29);
    ctx.stroke();

    // Helmet with visor band and centre stripe.
    var hy = -h * 0.90, hr = w * 0.145;
    var hg = ctx.createRadialGradient(-hr * 0.4, hy - hr * 0.5, hr * 0.2, 0, hy, hr * 1.25);
    hg.addColorStop(0, shade(o.helmet, 85));
    hg.addColorStop(0.55, o.helmet);
    hg.addColorStop(1, shade(o.helmet, -70));
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(0, hy, hr, 0, 6.29); ctx.fill();
    ctx.fillStyle = o.accent;
    ctx.beginPath();
    ctx.ellipse(0, hy - hr * 0.12, hr * 0.30, hr * 0.98, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,16,40,0.85)';
    NK.roundRect(ctx, -hr * 0.55, hy + hr * 0.34, hr * 1.10, hr * 0.30, hr * 0.15);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(-hr * 0.42, hy - hr * 0.48, hr * 0.30, hr * 0.16, -0.6, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,130,0.9)';
    ctx.lineWidth = Math.max(1, w * 0.007);
    ctx.beginPath(); ctx.arc(0, hy, hr, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();

    // Rear wing on twin struts.
    ctx.fillStyle = '#191222';
    ctx.fillRect(-w * 0.19, -h * 0.58, w * 0.04, h * 0.17);
    ctx.fillRect(w * 0.15, -h * 0.58, w * 0.04, h * 0.17);
    var wg = ctx.createLinearGradient(0, -h * 0.71, 0, -h * 0.55);
    wg.addColorStop(0, shade(o.body, 65));
    wg.addColorStop(1, shade(o.body, -45));
    ctx.fillStyle = wg;
    NK.poly(ctx, [
      [-w * 0.435, -h * 0.60], [-w * 0.415, -h * 0.695],
      [w * 0.415, -h * 0.695], [w * 0.435, -h * 0.60]
    ]);
    ctx.fill();
    ctx.fillStyle = o.accent;
    ctx.fillRect(-w * 0.425, -h * 0.652, w * 0.85, h * 0.020);
    [-1, 1].forEach(function (s) {
      ctx.fillStyle = shade(o.body, -25);
      NK.poly(ctx, [
        [s * w * 0.415, -h * 0.73], [s * w * 0.455, -h * 0.73],
        [s * w * 0.455, -h * 0.555], [s * w * 0.415, -h * 0.555]
      ]);
      ctx.fill();
    });
    if (w > 90) NK.text(ctx, String(o.number), 0, -h * 0.65, w * 0.08, '#ffffff', 'center');

    // Exhausts and tail light.
    [-0.13, 0.13].forEach(function (fx) {
      ctx.fillStyle = '#2c2438';
      ctx.beginPath();
      ctx.ellipse(w * fx, -h * 0.175, w * 0.045, h * 0.035, 0, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = '#0c0913';
      ctx.beginPath();
      ctx.ellipse(w * fx, -h * 0.175, w * 0.028, h * 0.021, 0, 0, 6.29);
      ctx.fill();
    });
    ctx.fillStyle = '#ff2e4d';
    ctx.shadowColor = '#ff2e4d';
    ctx.shadowBlur = w * 0.05;
    NK.roundRect(ctx, -w * 0.07, -h * 0.30, w * 0.14, h * 0.045, h * 0.02);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Shield bubble.
    if (o.shield) {
      var shg = ctx.createRadialGradient(0, -h * 0.5, w * 0.1, 0, -h * 0.5, w * 0.62);
      shg.addColorStop(0, 'rgba(120,220,255,0.05)');
      shg.addColorStop(0.8, 'rgba(120,220,255,0.18)');
      shg.addColorStop(1, 'rgba(170,240,255,0.55)');
      ctx.fillStyle = shg;
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.46, w * 0.60, h * 0.62, 0, 0, 6.29);
      ctx.fill();
      ctx.strokeStyle = 'rgba(190,245,255,0.8)';
      ctx.lineWidth = Math.max(1.5, w * 0.01);
      ctx.stroke();
    }
    ctx.restore();

    // Name tag above AI karts.
    if (o.name && w > 46) {
      var fs = NK.clamp(w * 0.16, 11, 21);
      ctx.font = '900 ' + fs + 'px "Segoe UI", Arial, sans-serif';
      var twd = ctx.measureText(o.name).width + 18;
      var ty = y - h - fs * 1.15;
      ctx.fillStyle = 'rgba(18,6,34,0.62)';
      NK.roundRect(ctx, x - twd / 2, ty - fs * 0.72, twd, fs * 1.45, fs * 0.7);
      ctx.fill();
      ctx.fillStyle = o.accent;
      ctx.beginPath(); ctx.arc(x - twd / 2 + 11, ty, fs * 0.30, 0, 6.29); ctx.fill();
      NK.text(ctx, o.name, x + 7, ty + 1, fs, '#ffffff', 'center', 800);
    }
  };

  // ---- Roadside sprites ---------------------------------------------------
  NK.drawPalm = function (ctx, x, y, w, v) {
    var h = w * 1.9, lean = (v - 0.5) * w * 0.5;
    ctx.strokeStyle = '#3a2340';
    ctx.lineWidth = Math.max(2, w * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.3, y - h * 0.6, x + lean, y - h);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,170,100,0.5)';
    ctx.lineWidth = Math.max(1, w * 0.03);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.04, y);
    ctx.quadraticCurveTo(x + lean * 0.3 + w * 0.04, y - h * 0.6, x + lean + w * 0.03, y - h);
    ctx.stroke();
    var tx = x + lean, ty = y - h;
    for (var i = 0; i < 7; i++) {
      var a = Math.PI * (0.08 + i * 0.14);
      var len = w * (0.95 + (i % 3) * 0.16);
      ctx.strokeStyle = i % 2 ? '#14532f' : '#1c6b3a';
      ctx.lineWidth = Math.max(2, w * 0.075);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * len * 0.6, ty - Math.sin(a) * len * 0.55,
        tx + Math.cos(a) * len, ty - Math.sin(a) * len * 0.35 + len * 0.38);
      ctx.stroke();
    }
    ctx.fillStyle = '#5b3a1e';
    ctx.beginPath(); ctx.arc(tx - w * 0.07, ty + w * 0.08, w * 0.09, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + w * 0.08, ty + w * 0.10, w * 0.08, 0, 6.29); ctx.fill();
  };

  NK.drawLamp = function (ctx, x, y, w, v) {
    var h = w * 3.4, dir = v > 0.5 ? 1 : -1;
    ctx.strokeStyle = '#241733';
    ctx.lineWidth = Math.max(2, w * 0.10);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x, y - h);
    ctx.quadraticCurveTo(x, y - h - w * 0.25, x + dir * w * 0.85, y - h - w * 0.28);
    ctx.stroke();
    var lx = x + dir * w * 0.85, ly = y - h - w * 0.24;
    var g = ctx.createRadialGradient(lx, ly, 0, lx, ly, w * 1.15);
    g.addColorStop(0, 'rgba(255,214,140,0.85)');
    g.addColorStop(0.25, 'rgba(255,170,80,0.35)');
    g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(lx, ly, w * 1.15, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.beginPath(); ctx.ellipse(lx, ly, w * 0.22, w * 0.13, 0, 0, 6.29); ctx.fill();
  };

  var BOARD_COLORS = ['#ff2e88', '#00c2ff', '#ffb300', '#7c4dff', '#00e676'];
  NK.drawBillboard = function (ctx, x, y, w, v, text) {
    var bw = w, bh = w * 0.52, top = y - w * 1.35;
    ctx.fillStyle = '#221331';
    ctx.fillRect(x - bw * 0.36, top + bh, bw * 0.07, w * 0.85);
    ctx.fillRect(x + bw * 0.29, top + bh, bw * 0.07, w * 0.85);
    var col = BOARD_COLORS[Math.floor(v * BOARD_COLORS.length) % BOARD_COLORS.length];
    var g = ctx.createLinearGradient(x - bw / 2, top, x + bw / 2, top + bh);
    g.addColorStop(0, '#1b0f33'); g.addColorStop(1, shade(col, -70));
    ctx.fillStyle = g;
    NK.roundRect(ctx, x - bw / 2, top, bw, bh, bw * 0.04);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(2, bw * 0.018);
    ctx.shadowColor = col;
    ctx.shadowBlur = bw * 0.05;
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (bw > 70) {
      NK.text(ctx, text, x, top + bh * 0.42, bw * 0.145, '#ffffff', 'center');
      NK.text(ctx, 'SUNSET BAY GP', x, top + bh * 0.76, bw * 0.075, col, 'center', 800);
    }
  };

  NK.drawFlags = function (ctx, x, y, w, v) {
    var h = w * 2.6;
    ctx.strokeStyle = '#2a1a3d';
    ctx.lineWidth = Math.max(2, w * 0.07);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
    var cols = ['#ff2e4d', '#ffb300', '#00c2ff', '#00e676', '#ff2e88'];
    for (var i = 0; i < 5; i++) {
      var fy = y - h + i * h * 0.13;
      var wave = Math.sin(v * 9 + i * 1.4) * w * 0.10;
      ctx.fillStyle = cols[i];
      NK.poly(ctx, [
        [x, fy], [x + w * 0.85, fy + h * 0.045 + wave], [x, fy + h * 0.10]
      ]);
      ctx.fill();
    }
  };

  NK.drawRock = function (ctx, x, y, w) {
    var g = ctx.createLinearGradient(x, y - w * 0.8, x, y);
    g.addColorStop(0, '#6b5570'); g.addColorStop(1, '#33233f');
    ctx.fillStyle = g;
    NK.poly(ctx, [
      [x - w * 0.6, y], [x - w * 0.42, y - w * 0.55], [x - w * 0.05, y - w * 0.82],
      [x + w * 0.38, y - w * 0.6], [x + w * 0.62, y]
    ]);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,180,120,0.35)';
    NK.poly(ctx, [
      [x - w * 0.05, y - w * 0.82], [x + w * 0.38, y - w * 0.6],
      [x + w * 0.1, y - w * 0.42], [x - w * 0.18, y - w * 0.55]
    ]);
    ctx.fill();
  };

  NK.drawHouse = function (ctx, x, y, w, v) {
    var bw = w, bh = w * 0.62;
    ctx.fillStyle = v > 0.5 ? '#4a2c50' : '#3d2a55';
    ctx.fillRect(x - bw / 2, y - bh, bw, bh);
    ctx.fillStyle = '#8a3b4d';
    NK.poly(ctx, [
      [x - bw * 0.58, y - bh], [x, y - bh - w * 0.42], [x + bw * 0.58, y - bh]
    ]);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    for (var i = 0; i < 3; i++)
      for (var j = 0; j < 2; j++)
        if ((i + j + (v * 7 | 0)) % 2 === 0)
          ctx.fillRect(x - bw * 0.36 + i * bw * 0.28, y - bh * 0.78 + j * bh * 0.36,
            bw * 0.15, bh * 0.22);
  };

  NK.drawChevron = function (ctx, x, y, w, curve) {
    var dir = curve > 0 ? 1 : -1;
    ctx.fillStyle = '#2a1638';
    ctx.fillRect(x - w * 0.05, y - w * 0.75, w * 0.1, w * 0.75);
    ctx.fillStyle = '#ffb300';
    NK.roundRect(ctx, x - w * 0.55, y - w * 1.35, w * 1.1, w * 0.62, w * 0.08);
    ctx.fill();
    ctx.strokeStyle = '#1c0f2b';
    ctx.lineWidth = Math.max(2, w * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - dir * w * 0.28, y - w * 1.22);
    ctx.lineTo(x + dir * w * 0.22, y - w * 1.04);
    ctx.lineTo(x - dir * w * 0.28, y - w * 0.86);
    ctx.stroke();
  };

  NK.drawGantry = function (ctx, x, y, w) {
    // w spans the full road width; y is the road surface line.
    var top = y - w * 0.42, postW = w * 0.035;
    ctx.fillStyle = '#241436';
    ctx.fillRect(x - w * 0.56, top, postW, w * 0.42);
    ctx.fillRect(x + w * 0.56 - postW, top, postW, w * 0.42);
    var g = ctx.createLinearGradient(x - w * 0.58, top, x + w * 0.58, top);
    g.addColorStop(0, '#ff2e88'); g.addColorStop(0.5, '#7c2dff'); g.addColorStop(1, '#00a8ff');
    ctx.fillStyle = g;
    NK.roundRect(ctx, x - w * 0.58, top - w * 0.105, w * 1.16, w * 0.115, w * 0.02);
    ctx.fill();
    // Checkered band under the banner.
    var sq = w * 1.16 / 24;
    for (var i = 0; i < 24; i++) {
      ctx.fillStyle = i % 2 ? '#140a22' : '#f5f2ff';
      ctx.fillRect(x - w * 0.58 + i * sq, top + w * 0.01, sq, w * 0.028);
      ctx.fillStyle = i % 2 ? '#f5f2ff' : '#140a22';
      ctx.fillRect(x - w * 0.58 + i * sq, top + w * 0.038, sq, w * 0.028);
    }
    if (w > 260) {
      NK.text(ctx, 'NEON COAST GRAND PRIX', x, top - w * 0.047, w * 0.052, '#ffffff', 'center');
      // Start lights.
      for (var j = 0; j < 5; j++) {
        ctx.fillStyle = '#2b1a40';
        ctx.beginPath();
        ctx.arc(x + (j - 2) * w * 0.055, top + w * 0.115, w * 0.020, 0, 6.29);
        ctx.fill();
      }
    }
  };

  // ---- Pickups ------------------------------------------------------------
  NK.drawItemBox = function (ctx, x, y, w, time, phase) {
    var bob = Math.sin(time * 3.2 + phase) * w * 0.10;
    var cy = y - w * 0.62 + bob;
    var g = ctx.createRadialGradient(x, cy, 0, x, cy, w * 1.05);
    g.addColorStop(0, 'rgba(120,230,255,0.55)');
    g.addColorStop(1, 'rgba(120,230,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, cy, w * 1.05, 0, 6.29); ctx.fill();
    ctx.save();
    ctx.translate(x, cy);
    ctx.rotate(Math.sin(time * 2 + phase) * 0.16);
    var s = w * 0.78;
    var bg = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
    bg.addColorStop(0, 'rgba(190,245,255,0.92)');
    bg.addColorStop(0.5, 'rgba(60,180,255,0.78)');
    bg.addColorStop(1, 'rgba(150,80,255,0.85)');
    ctx.fillStyle = bg;
    NK.roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = Math.max(1.5, w * 0.035);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    NK.roundRect(ctx, -s / 2 + s * 0.08, -s / 2 + s * 0.07, s * 0.5, s * 0.22, s * 0.1);
    ctx.fill();
    if (w > 26) NK.text(ctx, '?', 0, s * 0.03, s * 0.62, '#ffffff', 'center');
    ctx.restore();
    ctx.fillStyle = 'rgba(20,10,40,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.42, w * 0.10, 0, 0, 6.29);
    ctx.fill();
  };

  NK.drawBanana = function (ctx, x, y, w) {
    ctx.save();
    ctx.translate(x, y - w * 0.16);
    ctx.fillStyle = 'rgba(20,10,40,0.35)';
    ctx.beginPath(); ctx.ellipse(0, w * 0.16, w * 0.5, w * 0.12, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffd21f';
    ctx.lineWidth = Math.max(2, w * 0.20);
    ctx.lineCap = 'round';
    [-0.55, 0, 0.55].forEach(function (a) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.sin(a) * w * 0.55, -w * 0.42,
        Math.sin(a) * w * 0.72, -w * 0.72 + Math.abs(a) * w * 0.2);
      ctx.stroke();
    });
    ctx.fillStyle = '#7a4a16';
    ctx.fillRect(-w * 0.07, -w * 0.14, w * 0.14, w * 0.18);
    ctx.restore();
  };

  // Item icons for the HUD slot. kind: nitro | shield | banana | magnet
  NK.drawItemIcon = function (ctx, kind, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    if (kind === 'nitro') {
      ctx.fillStyle = '#37b6ff';
      NK.roundRect(ctx, -s * 0.26, -s * 0.42, s * 0.52, s * 0.84, s * 0.16);
      ctx.fill();
      ctx.fillStyle = '#c9f2ff';
      ctx.fillRect(-s * 0.26, -s * 0.12, s * 0.52, s * 0.16);
      ctx.fillStyle = '#ff7a1a';
      NK.poly(ctx, [[-s * 0.14, s * 0.42], [0, s * 0.78], [s * 0.14, s * 0.42]]);
      ctx.fill();
      NK.text(ctx, 'N2', 0, -s * 0.24, s * 0.30, '#ffffff', 'center');
    } else if (kind === 'shield') {
      var g = ctx.createLinearGradient(0, -s * 0.5, 0, s * 0.5);
      g.addColorStop(0, '#9be9ff'); g.addColorStop(1, '#2f7bff');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.5);
      ctx.quadraticCurveTo(s * 0.45, -s * 0.36, s * 0.42, -s * 0.05);
      ctx.quadraticCurveTo(s * 0.40, s * 0.34, 0, s * 0.55);
      ctx.quadraticCurveTo(-s * 0.40, s * 0.34, -s * 0.42, -s * 0.05);
      ctx.quadraticCurveTo(-s * 0.45, -s * 0.36, 0, -s * 0.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      NK.poly(ctx, [[0, -s * 0.34], [s * 0.13, -s * 0.02], [s * 0.02, -s * 0.02],
        [s * 0.10, s * 0.30], [-s * 0.16, -s * 0.08], [-s * 0.03, -s * 0.08]]);
      ctx.fill();
    } else if (kind === 'banana') {
      ctx.strokeStyle = '#ffd21f';
      ctx.lineWidth = s * 0.20;
      ctx.lineCap = 'round';
      [-0.6, 0, 0.6].forEach(function (a) {
        ctx.beginPath();
        ctx.moveTo(0, s * 0.30);
        ctx.quadraticCurveTo(Math.sin(a) * s * 0.6, -s * 0.05,
          Math.sin(a) * s * 0.78, -s * 0.42 + Math.abs(a) * s * 0.22);
        ctx.stroke();
      });
      ctx.fillStyle = '#7a4a16';
      ctx.fillRect(-s * 0.08, s * 0.24, s * 0.16, s * 0.2);
    } else if (kind === 'magnet') {
      ctx.lineWidth = s * 0.30;
      ctx.strokeStyle = '#ff2e4d';
      ctx.beginPath();
      ctx.arc(0, -s * 0.05, s * 0.34, Math.PI, 0);
      ctx.stroke();
      ctx.strokeStyle = '#e8ecff';
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, -s * 0.05); ctx.lineTo(-s * 0.34, s * 0.34);
      ctx.moveTo(s * 0.34, -s * 0.05); ctx.lineTo(s * 0.34, s * 0.34);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120,220,255,0.8)';
      ctx.lineWidth = s * 0.06;
      [-0.34, 0, 0.34].forEach(function (fx) {
        ctx.beginPath();
        ctx.moveTo(fx * s, s * 0.48);
        ctx.lineTo(fx * s, s * 0.66);
        ctx.stroke();
      });
    }
    ctx.restore();
  };
})();
