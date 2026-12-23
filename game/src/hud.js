/*
 * hud.js - the race interface: position and lap readouts, standings
 * tower, minimap, speedometer, item slot, nitro meter, centre
 * banners, plus the menu, countdown, pause and results overlays.
 * Everything is canvas-drawn so it composites over the 3D view.
 */
(function () {
  'use strict';
  var NK = window.NK;

  NK.buttons = {
    start: { x: NK.W / 2 - 170, y: 548, w: 340, h: 68 },
    restart: { x: 841, y: 604, w: 300, h: 56 },
    resume: { x: NK.W / 2 - 150, y: 420, w: 300, h: 56 }
  };

  function panel(ctx, x, y, w, h, alpha) {
    var a = alpha == null ? 0.42 : alpha * 0.78;
    var g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(34,14,58,' + a.toFixed(3) + ')');
    g.addColorStop(1, 'rgba(12,4,28,' + Math.min(0.92, a + 0.10).toFixed(3) + ')');
    ctx.fillStyle = g;
    NK.roundRect(ctx, x, y, w, h, 13);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,205,150,0.26)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Glass sheen along the top edge.
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 1.5);
    ctx.lineTo(x + w - 14, y + 1.5);
    ctx.stroke();
  }
  NK.hudPanel = panel;

  function button(ctx, r, label, hot) {
    var g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y);
    if (hot) { g.addColorStop(0, '#ff2e88'); g.addColorStop(1, '#ff7a1a'); }
    else { g.addColorStop(0, '#5b2dff'); g.addColorStop(1, '#00a8ff'); }
    ctx.save();
    ctx.shadowColor = hot ? 'rgba(255,70,120,0.8)' : 'rgba(60,140,255,0.7)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = g;
    NK.roundRect(ctx, r.x, r.y, r.w, r.h, r.h / 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    NK.roundRect(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, r.h / 2);
    ctx.stroke();
    NK.text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, r.h * 0.42, '#ffffff', 'center');
  }
  NK.drawButton = button;

  function drawTower(ctx, G) {
    var x = 20, y = 188, w = 186, rowH = 26;
    panel(ctx, x, y, w, rowH * 8 + 16, 0.5);
    G.standings.forEach(function (r, i) {
      var ry = y + 22 + i * rowH;
      if (r.isPlayer) {
        ctx.fillStyle = 'rgba(255,170,60,0.30)';
        NK.roundRect(ctx, x + 6, ry - rowH / 2 + 2, w - 12, rowH - 3, 7);
        ctx.fill();
      }
      NK.text(ctx, String(i + 1), x + 22, ry, 16, r.isPlayer ? '#ffd166' : '#cfc4ee', 'center');
      ctx.fillStyle = r.color;
      ctx.beginPath(); ctx.arc(x + 44, ry, 7, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.5; ctx.stroke();
      NK.text(ctx, r.name, x + 60, ry, 16, '#ffffff', 'left', 800);
      NK.text(ctx, r.gap, x + w - 12, ry, 14, '#b9a8e8', 'right', 700);
    });
  }

  function drawMinimap(ctx, G) {
    var x = NK.W - 210, y = 16, w = 190, h = 150;
    panel(ctx, x, y, w, h, 0.5);
    NK.text(ctx, 'SUNSET BAY', x + w / 2, y + 18, 14, '#ffd9a0', 'center', 800);
    var o = G.track.outline;
    var pad = 16, top = y + 34;
    var sx = (w - pad * 2) / (o.maxX - o.minX || 1);
    var sy = (h - 48) / (o.maxY - o.minY || 1);
    var s = Math.min(sx, sy);
    var ox = x + w / 2 - (o.minX + o.maxX) / 2 * s;
    var oy = top + (h - 48) / 2 - (o.minY + o.maxY) / 2 * s;
    function pt(p) { return [ox + p.x * s, oy + p.y * s]; }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(10,4,24,0.9)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    o.pts.forEach(function (p, i) {
      var q = pt(p);
      if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
    });
    ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = '#e8ddff';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    // Start line tick.
    var sp = pt(o.pts[Math.floor(NK.START_SEG / 3) % o.pts.length]);
    ctx.fillStyle = '#ffb300';
    ctx.fillRect(sp[0] - 5, sp[1] - 2, 10, 4);
    // Racer dots, player last so it stays on top.
    var racers = G.racers.slice().sort(function (a, b) {
      return (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0);
    });
    racers.forEach(function (r) {
      var frac = ((r.dist / G.track.length) % 1 + 1) % 1;
      var p = o.pts[Math.floor(frac * o.pts.length) % o.pts.length];
      var q = pt(p);
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(q[0], q[1], r.isPlayer ? 6 : 4.2, 0, 6.29);
      ctx.fill();
      ctx.strokeStyle = r.isPlayer ? '#ffffff' : 'rgba(10,4,24,0.8)';
      ctx.lineWidth = r.isPlayer ? 2.4 : 1.4;
      ctx.stroke();
    });
  }

  function drawSpeedo(ctx, G) {
    var cx = NK.W - 120, cy = NK.H - 102, r = 82;
    panel(ctx, cx - r - 14, cy - r - 16, (r + 14) * 2, r + 92, 0.45);
    var pct = NK.clamp(G.player.speed / NK.BOOST_SPEED, 0, 1);
    var a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 13;
    ctx.beginPath(); ctx.arc(cx, cy, r - 12, a0, a1); ctx.stroke();
    var g = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
    g.addColorStop(0, '#00c2ff'); g.addColorStop(0.6, '#ffb300'); g.addColorStop(1, '#ff2e4d');
    ctx.strokeStyle = g;
    ctx.shadowColor = 'rgba(255,150,60,0.7)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 12, a0, a0 + (a1 - a0) * pct);
    ctx.stroke();
    ctx.shadowBlur = 0;
    for (var i = 0; i <= 8; i++) {
      var a = a0 + (a1 - a0) * i / 8;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 30), cy + Math.sin(a) * (r - 30));
      ctx.lineTo(cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22));
      ctx.stroke();
    }
    var kmh = Math.round(G.player.speed / NK.MAX_SPEED * 168);
    NK.text(ctx, String(kmh), cx, cy + 6, 50, '#ffffff', 'center');
    NK.text(ctx, 'km/h', cx, cy + 42, 17, '#ffd9a0', 'center', 800);
    if (G.player.boostT > 0)
      NK.text(ctx, 'BOOST!', cx, cy - 52, 20, '#7ce7ff', 'center');
  }

  function drawItemSlot(ctx, G) {
    var x = 20, y = NK.H - 216, s = 88;
    panel(ctx, x, y, s + 36, 200, 0.5);
    NK.text(ctx, 'ITEM  [SPACE]', x + (s + 36) / 2, y + 20, 14, '#ffd9a0', 'center', 800);
    var cx = x + (s + 36) / 2, cy = y + 36 + s / 2;
    ctx.strokeStyle = G.player.item ? '#7ce7ff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    if (G.player.item) { ctx.shadowColor = '#37b6ff'; ctx.shadowBlur = 16; }
    NK.roundRect(ctx, cx - s / 2, cy - s / 2, s, s, 16);
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (G.player.item) {
      NK.drawItemIcon(ctx, G.player.item, cx, cy, 66);
      NK.text(ctx, G.player.item.toUpperCase(), cx, cy + s / 2 - 12, 15, '#ffffff', 'center', 800);
    } else {
      NK.text(ctx, '?', cx, cy, 44, 'rgba(255,255,255,0.35)', 'center');
    }
    // Nitro meter under the slot.
    var bx = x + 10, by = y + s + 54, bw = s + 16;
    NK.text(ctx, 'NITRO [E]', bx, by - 4, 13, '#9be9ff', 'left', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    NK.roundRect(ctx, bx, by + 6, bw, 14, 7);
    ctx.fill();
    var ng = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    ng.addColorStop(0, '#37b6ff'); ng.addColorStop(1, '#b06bff');
    ctx.fillStyle = ng;
    if (G.player.nitro > 1) {
      NK.roundRect(ctx, bx, by + 6, bw * G.player.nitro / 100, 14, 7);
      ctx.fill();
    }
    if (G.player.shieldT > 0)
      NK.text(ctx, 'SHIELD ' + G.player.shieldT.toFixed(0) + 's', bx, by + 38, 13, '#9be9ff', 'left', 800);
    if (G.player.magnetT > 0)
      NK.text(ctx, 'MAGNET ' + G.player.magnetT.toFixed(0) + 's', bx + 84, by + 38, 13, '#ff9db1', 'left', 800);
  }

  var rankFlash = { rank: null, dir: 0, until: 0 };

  NK.drawHUD = function (ctx, G) {
    var P = G.player;
    // Position + lap, top-left.
    panel(ctx, 20, 16, 186, 156, 0.5);
    NK.text(ctx, NK.ordinal(P.rank), 38, 68, 72, P.rank === 1 ? '#ffd166' : '#ffffff', 'left');
    NK.text(ctx, '/ 8', 158, 86, 28, '#b9a8e8', 'left', 800);
    NK.text(ctx, 'LAP ' + Math.min(P.lap, NK.TOTAL_LAPS) + ' / ' + NK.TOTAL_LAPS,
      38, 132, 29, '#7ce7ff', 'left');
    // Rank-change flash: green up / red down beside the position.
    if (G.state === 'racing') {
      if (rankFlash.rank !== P.rank) {
        if (rankFlash.rank != null && G.raceTime > 2) {
          rankFlash.dir = P.rank < rankFlash.rank ? 1 : -1;
          rankFlash.until = G.time + 1.6;
        }
        rankFlash.rank = P.rank;
      }
      if (rankFlash.dir && G.time < rankFlash.until) {
        var fa = NK.clamp((rankFlash.until - G.time) / 0.5, 0, 1);
        ctx.save();
        ctx.globalAlpha = fa;
        var up = rankFlash.dir > 0;
        ctx.fillStyle = up ? '#2eff7a' : '#ff5a6e';
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
        var tx2 = 176, ty2 = 46 + (up ? -1 : 1) * (1.6 - (rankFlash.until - G.time)) * 4;
        NK.poly(ctx, up
          ? [[tx2, ty2 - 11], [tx2 + 11, ty2 + 8], [tx2 - 11, ty2 + 8]]
          : [[tx2, ty2 + 11], [tx2 + 11, ty2 - 8], [tx2 - 11, ty2 - 8]]);
        ctx.fill();
        ctx.restore();
      }
    }
    drawTower(ctx, G);
    // Race clock, top-centre.
    panel(ctx, NK.W / 2 - 138, 16, 276, 70, 0.45);
    NK.text(ctx, NK.fmtTime(G.raceTime), NK.W / 2, 44, 36, '#ffffff', 'center');
    var sub = 'BEST ' + NK.fmtTime(G.bestLap);
    if (G.lastLap) sub = 'LAST ' + NK.fmtTime(G.lastLap) + '   ' + sub;
    NK.text(ctx, sub, NK.W / 2, 74, 15, '#ffd9a0', 'center', 800);
    drawMinimap(ctx, G);
    if (G.state !== 'finished') {
      drawSpeedo(ctx, G);
      drawItemSlot(ctx, G);
    }
    // Drift charge bar floating above the player kart.
    if (P.drifting || P.driftCharge > 0.05) {
      var bw = 216, bx = NK.W / 2 - bw / 2, by = NK.H - 294;
      NK.text(ctx, P.driftCharge >= 0.7 ? 'DRIFT BOOST READY!' : 'DRIFTING',
        NK.W / 2, by - 16, 17, P.driftCharge >= 0.7 ? '#7ce7ff' : '#ffd166', 'center');
      ctx.fillStyle = 'rgba(10,4,24,0.55)';
      NK.roundRect(ctx, bx, by, bw, 13, 7);
      ctx.fill();
      var dg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      dg.addColorStop(0, '#ffb300'); dg.addColorStop(1, '#37b6ff');
      ctx.fillStyle = dg;
      NK.roundRect(ctx, bx, by, bw * NK.clamp(P.driftCharge / 1.4, 0, 1), 13, 7);
      ctx.fill();
    }
    // Centre banner (FINAL LAP, LAP 2, item names...).
    if (G.banner && G.banner.t > 0) {
      var a = NK.clamp(G.banner.t / 0.35, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      var scale = 1 + (1 - a) * 0.25;
      ctx.translate(G.state === 'finished' ? 398 : NK.W / 2, 168);
      ctx.scale(scale, scale);
      NK.text(ctx, G.banner.text, 0, 0, 58, G.banner.color || '#ffd166', 'center');
      if (G.banner.sub)
        NK.text(ctx, G.banner.sub, 0, 46, 21, '#ffffff', 'center', 800);
      ctx.restore();
    }
    if (NK.audio.isMuted())
      NK.text(ctx, 'MUTED [M]', NK.W - 40, NK.H - 24, 14, '#b9a8e8', 'right', 700);
  };

  NK.drawCountdown = function (ctx, G) {
    var n = Math.ceil(G.countT - 0.6);
    var label = G.countT <= 0.6 ? 'GO!' : String(NK.clamp(n, 1, 3));
    // Light gantry row.
    var lit = G.countT <= 0.6 ? 0 : NK.clamp(4 - n, 1, 3);
    panel(ctx, NK.W / 2 - 150, 104, 300, 64, 0.65);
    for (var i = 0; i < 5; i++) {
      var on = G.countT <= 0.6 ? i < 5 : i < lit + 1;
      ctx.fillStyle = on ? (G.countT <= 0.6 ? '#2eff7a' : '#ff2e4d') : '#35204d';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = on ? 18 : 0;
      ctx.beginPath();
      ctx.arc(NK.W / 2 + (i - 2) * 54, 136, 19, 0, 6.29);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    var frac = G.countT % 1;
    var scale = 1 + Math.max(0, frac - 0.75) * 1.6;
    ctx.save();
    ctx.translate(NK.W / 2, 300);
    ctx.scale(scale, scale);
    NK.text(ctx, label, 0, 0, 150, label === 'GO!' ? '#2eff7a' : '#ffffff', 'center');
    ctx.restore();
    NK.text(ctx, 'Hold UP / W to rev - release on GO for a rocket start',
      NK.W / 2, 188, 17, '#ffd9a0', 'center', 800);
  };

  NK.drawMenu = function (ctx, G, time) {
    // Title block with a sunset gradient.
    var g = ctx.createLinearGradient(0, 40, 0, 210);
    g.addColorStop(0, '#ffe9a8');
    g.addColorStop(0.45, '#ffb300');
    g.addColorStop(0.75, '#ff5e3a');
    g.addColorStop(1, '#ff2e88');
    ctx.save();
    ctx.shadowColor = 'rgba(255,90,60,0.65)';
    ctx.shadowBlur = 34;
    NK.text(ctx, 'NEON COAST', NK.W / 2, 96, 104, g, 'center');
    ctx.restore();
    NK.text(ctx, 'K A R T   G R A N D   P R I X', NK.W / 2, 172, 44, '#aef1ff', 'center');
    NK.text(ctx, '3 laps - 8 racers - one sunset. Drift, boost and outsmart the pack!',
      NK.W / 2, 222, 20, '#ffffff', 'center', 800);

    // Controls card, lower left.
    panel(ctx, 34, 430, 352, 238, 0.62);
    NK.text(ctx, 'HOW TO RACE', 58, 462, 22, '#ffd166', 'left');
    var lines = [
      ['UP / W', 'accelerate'], ['DOWN / S', 'brake'],
      ['LEFT RIGHT / A D', 'steer (or hold pointer)'],
      ['SHIFT + steer', 'drift - release for mini-turbo'],
      ['SPACE', 'use item'], ['E', 'burn nitro meter'],
      ['P / ESC', 'pause'], ['R', 'restart'], ['M', 'mute']
    ];
    lines.forEach(function (ln, i) {
      var y = 494 + i * 20;
      NK.text(ctx, ln[0], 58, y, 15, '#7ce7ff', 'left', 800);
      NK.text(ctx, ln[1], 228, y, 15, '#f2ecff', 'left', 700);
    });
    // Items card, lower right.
    panel(ctx, NK.W - 386, 430, 352, 238, 0.62);
    NK.text(ctx, 'ITEM BOXES', NK.W - 362, 462, 22, '#ffd166', 'left');
    var items = [
      ['nitro', 'Nitro tank - instant boost'],
      ['shield', 'Shield - shrug off bumps'],
      ['banana', 'Banana peel - drop a trap'],
      ['magnet', 'Magnet - vacuum up boxes']
    ];
    items.forEach(function (it, i) {
      var y = 512 + i * 42;
      NK.drawItemIcon(ctx, it[0], NK.W - 330, y, 36);
      NK.text(ctx, it[1], NK.W - 296, y, 16, '#f2ecff', 'left', 700);
    });
    var pulse = 0.5 + Math.sin(time * 4) * 0.5;
    button(ctx, NK.buttons.start, 'START RACE', pulse > 0.25);
    NK.text(ctx, 'or press ENTER', NK.W / 2, 642, 16, '#cfc4ee', 'center', 700);
  };

  NK.drawPause = function (ctx) {
    ctx.fillStyle = 'rgba(10,3,24,0.55)';
    ctx.fillRect(0, 0, NK.W, NK.H);
    NK.text(ctx, 'PAUSED', NK.W / 2, 300, 84, '#ffffff', 'center');
    NK.text(ctx, 'P / ESC to resume - R to restart', NK.W / 2, 362, 20, '#ffd9a0', 'center', 800);
    button(ctx, NK.buttons.resume, 'RESUME', true);
  };

  NK.drawResults = function (ctx, G) {
    var x = 742, y = 150, w = 498, rowH = 40;
    panel(ctx, x, y, w, 118 + rowH * 8, 0.72);
    NK.text(ctx, 'RACE RESULTS', x + w / 2, y + 40, 34, '#ffd166', 'center');
    NK.text(ctx, 'Sunset Bay Circuit - ' + NK.TOTAL_LAPS + ' laps',
      x + w / 2, y + 74, 16, '#b9a8e8', 'center', 800);
    G.results.forEach(function (r, i) {
      var ry = y + 112 + i * rowH;
      if (r.isPlayer) {
        ctx.fillStyle = 'rgba(255,170,60,0.32)';
        NK.roundRect(ctx, x + 14, ry - rowH / 2 + 3, w - 28, rowH - 5, 9);
        ctx.fill();
      }
      NK.text(ctx, NK.ordinal(i + 1), x + 58, ry, 21,
        i === 0 ? '#ffd166' : '#cfc4ee', 'center');
      ctx.fillStyle = r.color;
      ctx.beginPath(); ctx.arc(x + 104, ry, 10, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2; ctx.stroke();
      NK.text(ctx, r.name, x + 128, ry, 21, '#ffffff', 'left', 800);
      NK.text(ctx, NK.fmtTime(r.time), x + w - 30, ry, 20, '#aef1ff', 'right', 800);
    });
    button(ctx, NK.buttons.restart, 'RACE AGAIN  [R]', true);
  };
})();
