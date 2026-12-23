/*
 * render.js - pseudo-3D renderer. Road segments are projected with a
 * simple pinhole camera and painted far-to-near as textured quads
 * (sea, sand, rumble strips, asphalt, lane paint, boost pads), then
 * roadside sprites, item boxes, bananas and rival karts are drawn
 * into the same pass so hills correctly occlude them. The sky is a
 * layered sunset: stars, striped sun, clouds, mountains, a lit
 * skyline and a glittering sea horizon, all parallax-scrolled.
 */
(function () {
  'use strict';
  var NK = window.NK;
  var W = NK.W, H = NK.H;

  var COLORS = {
    groundLight: '#2e6b57', groundDark: '#275e4e',
    seaLight: '#17607e', seaDark: '#14536e',
    sandLight: '#8a5a44', sandDark: '#7d5140',
    rumbleLight: '#f4f1ff', rumbleDark: '#e0204e',
    roadLight: '#4b4258', roadDark: '#463d52',
    lane: 'rgba(255,240,210,0.85)',
    fog: '255,138,92'
  };

  function project(p, camX, camY, camZ) {
    p.camera.x = (p.world.x || 0) - camX;
    p.camera.y = (p.world.y || 0) - camY;
    p.camera.z = (p.world.z || 0) - camZ;
    p.screen.scale = NK.CAM_DEPTH / Math.max(1, p.camera.z);
    p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
    p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
    p.screen.w = Math.round(p.screen.scale * NK.ROAD_W * W / 2);
  }

  function quad(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    NK.poly(ctx, [[x1, y1], [x2, y2], [x3, y3], [x4, y4]]);
    ctx.fill();
  }

  function drawSky(ctx, G) {
    var g = ctx.createLinearGradient(0, 0, 0, 390);
    g.addColorStop(0, '#160b38');
    g.addColorStop(0.34, '#3d1663');
    g.addColorStop(0.58, '#8e2468');
    g.addColorStop(0.80, '#e84e5f');
    g.addColorStop(1, '#ff9a3d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Stars fading toward the horizon.
    var rng = NK.makeRng(4242);
    for (var i = 0; i < 130; i++) {
      var sx = rng() * W, sy = rng() * 230;
      ctx.fillStyle = 'rgba(255,244,220,' + (0.25 + rng() * 0.65) * (1 - sy / 280) + ')';
      var ss = rng() < 0.12 ? 2.4 : 1.4;
      ctx.fillRect(sx, sy, ss, ss);
    }

    // Striped retro sun, low over the sea.
    var sunX = W * 0.665 - (G.skyOffset * 18 % 60);
    var sunY = 318, sunR = 128;
    var glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, sunR * 2.6);
    glow.addColorStop(0, 'rgba(255,190,90,0.75)');
    glow.addColorStop(0.4, 'rgba(255,120,80,0.32)');
    glow.addColorStop(1, 'rgba(255,100,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - sunR * 2.6, sunY - sunR * 2.6, sunR * 5.2, sunR * 5.2);
    ctx.save();
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, 6.29); ctx.clip();
    var sg = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sg.addColorStop(0, '#fff3b0');
    sg.addColorStop(0.45, '#ffb300');
    sg.addColorStop(0.78, '#ff5e3a');
    sg.addColorStop(1, '#ff2e88');
    ctx.fillStyle = sg;
    ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
    ctx.fillStyle = 'rgba(80,20,80,0.55)';
    var bandY = sunY + sunR * 0.18, bandH = 3;
    while (bandY < sunY + sunR) {
      ctx.fillRect(sunX - sunR, bandY, sunR * 2, bandH);
      bandY += bandH + 13;
      bandH += 2.6;
    }
    ctx.restore();

    // Clouds: long dusk bands drifting with parallax.
    var crng = NK.makeRng(777);
    for (i = 0; i < 16; i++) {
      var cx = ((crng() * 1600 - G.skyOffset * 26 - G.time * 2.2) % 1600 + 1600) % 1600 - 160;
      var cy = 46 + crng() * 215;
      var cw = 130 + crng() * 260;
      ctx.fillStyle = cy < 150 ? 'rgba(70,32,110,0.55)' : 'rgba(255,130,130,0.34)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw / 2, 7 + crng() * 9, 0, 0, 6.29);
      ctx.ellipse(cx + cw * 0.22, cy - 7, cw / 3.4, 6 + crng() * 7, 0, 0, 6.29);
      ctx.fill();
    }

    // Mountain layers.
    drawRidge(ctx, 368, 118, G.hillOffset * 14, '#4a1e5e', 0.9, 11);
    drawRidge(ctx, 376, 74, G.hillOffset * 30 + 300, '#33164a', 1.7, 23);

    // City skyline with lit windows.
    drawCity(ctx, G);

    // Ferris wheel silhouette on the promenade, cabins lit, turning slowly.
    (function () {
      var fx = 318 - ((G.cityOffset * 10) % 90), fy = 318, fr = 66;
      ctx.strokeStyle = 'rgba(38,16,62,0.92)';
      ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx - 34, 378); ctx.lineTo(fx, fy);
      ctx.moveTo(fx + 34, 378); ctx.lineTo(fx, fy);
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(fx, fy, fr, 0, 6.29); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(fx, fy, fr * 0.68, 0, 6.29); ctx.stroke();
      var rot = G.time * 0.07;
      var cabinCols = ['#ffd166', '#ff8fab', '#7ce7ff', '#b8f7c9'];
      for (var ci = 0; ci < 12; ci++) {
        var a = rot + ci * Math.PI / 6;
        var px = fx + Math.cos(a) * fr, py = fy + Math.sin(a) * fr;
        ctx.strokeStyle = 'rgba(38,16,62,0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(px, py); ctx.stroke();
        ctx.fillStyle = cabinCols[ci % 4];
        ctx.shadowColor = cabinCols[ci % 4]; ctx.shadowBlur = 7;
        ctx.beginPath(); ctx.arc(px, py + 5, 4.6, 0, 6.29); ctx.fill();
        ctx.shadowBlur = 0;
      }
      ctx.fillStyle = '#ffe9b8';
      ctx.beginPath(); ctx.arc(fx, fy, 5, 0, 6.29); ctx.fill();
    })();

    // Sailboats drifting on the horizon with sunset reflections.
    (function () {
      var brng = NK.makeRng(5150);
      for (var bi = 0; bi < 4; bi++) {
        var bx = ((brng() * 1500 - G.skyOffset * 12 - G.time * (3 + bi)) % 1500 + 1500) % 1500 - 110;
        var by = 360 + brng() * 10, bs = 0.7 + brng() * 0.9;
        ctx.fillStyle = 'rgba(30,14,52,0.9)';
        NK.poly(ctx, [[bx - 15 * bs, by], [bx + 15 * bs, by],
          [bx + 9 * bs, by + 5 * bs], [bx - 9 * bs, by + 5 * bs]]);
        ctx.fill();
        ctx.fillStyle = bi % 2 ? 'rgba(255,214,170,0.92)' : 'rgba(255,240,225,0.95)';
        NK.poly(ctx, [[bx, by - 2], [bx, by - 30 * bs], [bx + 14 * bs, by - 3]]);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,180,150,0.75)';
        NK.poly(ctx, [[bx - 2, by - 2], [bx - 2, by - 23 * bs], [bx - 11 * bs, by - 3]]);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,190,120,0.35)';
        ctx.fillRect(bx - 10 * bs, by + 7 * bs, 20 * bs, 1.6);
      }
      // Distant birds heading home across the dusk.
      ctx.strokeStyle = 'rgba(40,16,60,0.8)';
      ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (var di = 0; di < 7; di++) {
        var dx = ((di * 173 + 120 - G.time * 9) % 1400 + 1400) % 1400 - 60;
        var dy = 120 + (di % 3) * 26 + Math.sin(G.time * 2 + di) * 3;
        var flap = Math.sin(G.time * 7 + di * 1.7) * 4;
        ctx.beginPath();
        ctx.moveTo(dx - 9, dy + flap);
        ctx.quadraticCurveTo(dx - 3, dy - 4, dx, dy);
        ctx.quadraticCurveTo(dx + 3, dy - 4, dx + 9, dy + flap);
        ctx.stroke();
      }
    })();

    // Sea horizon glitter (the road ground covers the rest).
    var sea = ctx.createLinearGradient(0, 356, 0, 402);
    sea.addColorStop(0, '#ff9a5c');
    sea.addColorStop(0.25, '#b84a6e');
    sea.addColorStop(1, '#1d4e6e');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 356, W, 30);
    var srng = NK.makeRng(99);
    ctx.fillStyle = 'rgba(255,220,160,0.8)';
    for (i = 0; i < 70; i++) {
      var gx = sunX + (srng() - 0.5) * 330;
      var gy = 360 + srng() * 36;
      ctx.fillRect(gx, gy, 6 + srng() * 22, 1.8);
    }
  }

  function drawRidge(ctx, baseY, amp, offset, color, freq, seed) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (var x = 0; x <= W; x += 16) {
      var t = (x + offset) * 0.004 * freq + seed;
      var y = baseY - amp * (0.45 + 0.30 * Math.sin(t) +
        0.18 * Math.sin(t * 2.7 + 1.3) + 0.10 * Math.sin(t * 6.1));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, baseY);
    ctx.closePath();
    ctx.fill();
  }

  function drawCity(ctx, G) {
    var baseY = 372, pattern = 1680;
    var off = ((G.cityOffset * 42) % pattern + pattern) % pattern;
    var rng = NK.makeRng(31337);
    var buildings = [];
    var bx = 0;
    while (bx < pattern) {
      var bw = 34 + rng() * 58;
      buildings.push({ x: bx, w: bw, h: 22 + rng() * 62, seed: rng() });
      bx += bw + 4 + rng() * 14;
    }
    [-off, pattern - off].forEach(function (shift) {
      buildings.forEach(function (b) {
        var x = b.x + shift;
        if (x + b.w < -20 || x > W + 20) return;
        ctx.fillStyle = 'rgba(34,16,54,0.92)';
        ctx.fillRect(x, baseY - b.h, b.w, b.h);
        ctx.fillRect(x + b.w * 0.3, baseY - b.h - 7, b.w * 0.4, 7);
        var wrng = NK.makeRng((b.seed * 100000) | 0);
        for (var wy = baseY - b.h + 9; wy < baseY - 8; wy += 13)
          for (var wx = x + 6; wx < x + b.w - 7; wx += 11)
            if (wrng() < 0.42) {
              ctx.fillStyle = wrng() < 0.8 ? 'rgba(255,205,120,0.9)' : 'rgba(150,230,255,0.9)';
              ctx.fillRect(wx, wy, 4.5, 6);
            }
      });
    });
  }

  function drawSegment(ctx, seg, light) {
    var p1 = seg.p1.screen, p2 = seg.p2.screen;
    var r1 = p1.w * 1.16, r2 = p2.w * 1.16;
    // Ground, sea on the left, warm promenade on the right.
    ctx.fillStyle = light ? COLORS.groundLight : COLORS.groundDark;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    quad(ctx, 0, p1.y, p1.x - r1 * 1.32, p1.y, p2.x - r2 * 1.32, p2.y, 0, p2.y,
      light ? COLORS.seaLight : COLORS.seaDark);
    quad(ctx, p1.x + r1 * 1.45, p1.y, W, p1.y, W, p2.y, p2.x + r2 * 1.45, p2.y,
      light ? COLORS.sandLight : COLORS.sandDark);
    // Rumble strips and asphalt.
    quad(ctx, p1.x - r1, p1.y, p1.x + r1, p1.y, p2.x + r2, p2.y, p2.x - r2, p2.y,
      light ? COLORS.rumbleLight : COLORS.rumbleDark);
    quad(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
      light ? COLORS.roadLight : COLORS.roadDark);
    if (seg.checkered) {
      var cols = 8;
      for (var i = 0; i < cols; i++) {
        var fx1 = -1 + i * 2 / cols, fx2 = -1 + (i + 1) * 2 / cols;
        quad(ctx,
          p1.x + fx1 * p1.w, p1.y, p1.x + fx2 * p1.w, p1.y,
          p2.x + fx2 * p2.w, p2.y, p2.x + fx1 * p2.w, p2.y,
          (i + seg.index) % 2 ? '#17102a' : '#f6f2ff');
      }
    } else if (light) {
      // Lane paint.
      [-1 / 3, 1 / 3].forEach(function (fx) {
        var lw1 = Math.max(1, p1.w * 0.016), lw2 = Math.max(1, p2.w * 0.016);
        quad(ctx,
          p1.x + fx * p1.w - lw1, p1.y, p1.x + fx * p1.w + lw1, p1.y,
          p2.x + fx * p2.w + lw2, p2.y, p2.x + fx * p2.w - lw2, p2.y,
          COLORS.lane);
      });
    }
    // Boost pad chevrons.
    if (seg.boostPad !== 0) {
      var bx1 = p1.x + seg.boostPad * p1.w, bx2 = p2.x + seg.boostPad * p2.w;
      var bw1 = p1.w * 0.30, bw2 = p2.w * 0.30;
      ctx.fillStyle = 'rgba(30,230,255,0.85)';
      ctx.shadowColor = '#1ee6ff';
      ctx.shadowBlur = 14;
      NK.poly(ctx, [
        [bx1 - bw1, p1.y], [bx1, p1.y - (p1.y - p2.y) * 0.55], [bx1 + bw1, p1.y],
        [bx2 + bw2, p2.y], [bx2, p2.y - (p1.y - p2.y) * 0.2], [bx2 - bw2, p2.y]
      ]);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    // Wet-look sunset sheen sweeping the asphalt.
    if (p1.w > 60) {
      var sheen = ctx.createLinearGradient(p1.x - p1.w, 0, p1.x + p1.w, 0);
      sheen.addColorStop(0, 'rgba(255,120,90,0)');
      sheen.addColorStop(0.72, 'rgba(255,150,90,' + (light ? 0.10 : 0.05) + ')');
      sheen.addColorStop(1, 'rgba(255,190,110,0.16)');
      ctx.fillStyle = sheen;
      NK.poly(ctx, [[p1.x - p1.w, p1.y], [p1.x + p1.w, p1.y],
        [p2.x + p2.w, p2.y], [p2.x - p2.w, p2.y]]);
      ctx.fill();
    }
    // Glittering sea sparkles left, warm promenade bulbs right: both
    // stream past with the segments, selling the speed.
    if (light && p1.w > 26) {
      var grng = NK.makeRng(seg.index * 7919 + 13);
      ctx.fillStyle = 'rgba(255,214,150,0.75)';
      for (var gi = 0; gi < 3; gi++) {
        var gx = p1.x - r1 * (1.42 + grng() * 1.5);
        if (gx > 4) ctx.fillRect(gx, p1.y - (p1.y - p2.y) * grng(),
          Math.max(2, p1.w * 0.05 * (0.5 + grng())), Math.max(1, p1.w * 0.008));
      }
      var bulbX = p1.x + r1 * 1.30, bulbR = Math.max(1.2, p1.w * 0.014);
      if (bulbX < W - 4) {
        ctx.fillStyle = '#ffd98a';
        ctx.shadowColor = '#ffb84d'; ctx.shadowBlur = bulbR * 3.2;
        ctx.beginPath(); ctx.arc(bulbX, p1.y - bulbR, bulbR, 0, 6.29); ctx.fill();
        ctx.shadowBlur = 0;
      }
      // Reflective studs on the rumble inner edge.
      [-1, 1].forEach(function (sd) {
        ctx.fillStyle = sd < 0 ? 'rgba(255,120,140,0.9)' : 'rgba(140,240,255,0.9)';
        ctx.beginPath();
        ctx.arc(p1.x + sd * p1.w * 1.045, p1.y - Math.max(1, p1.w * 0.01),
          Math.max(1.1, p1.w * 0.012), 0, 6.29);
        ctx.fill();
      });
    }
    // Sunset fog.
    if (seg.fog > 0.01) {
      ctx.fillStyle = 'rgba(' + COLORS.fog + ',' + (seg.fog * 0.82).toFixed(3) + ')';
      ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    }
  }

  var SPRITE_W = {
    palm: 0.40, lamp: 0.15, billboard: 1.02, flags: 0.30,
    rock: 0.55, house: 1.0, chevron: 0.34, gantry: 2.12
  };

  function drawSprite(ctx, G, seg, spr) {
    var scale = seg.p1.screen.scale;
    var destX = seg.p1.screen.x + scale * spr.offset * NK.ROAD_W * W / 2;
    var destY = seg.p1.screen.y;
    var destW = SPRITE_W[spr.type] * seg.p1.screen.w;
    if (destW < 3 || destX < -destW * 1.6 || destX > W + destW * 1.6) return;
    // Signs the camera has nearly reached would fill the frame; skip them.
    if (spr.type === 'chevron' && destW > 165) return;
    if (spr.type === 'billboard' && destW > 540) return;
    if (spr.type === 'flags' && destW > 240) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, seg.clip);
    ctx.clip();
    ctx.globalAlpha = 1 - seg.fog * 0.75;
    if (spr.type === 'palm') NK.drawPalm(ctx, destX, destY, destW, spr.v);
    else if (spr.type === 'lamp') NK.drawLamp(ctx, destX, destY, destW, spr.offset < 0 ? 1 : 0);
    else if (spr.type === 'billboard') NK.drawBillboard(ctx, destX, destY, destW, spr.v, spr.text);
    else if (spr.type === 'flags') NK.drawFlags(ctx, destX, destY, destW, spr.v + G.time * 0.6);
    else if (spr.type === 'rock') NK.drawRock(ctx, destX, destY, destW);
    else if (spr.type === 'house') NK.drawHouse(ctx, destX, destY, destW, spr.v);
    else if (spr.type === 'chevron') NK.drawChevron(ctx, destX, destY, destW, spr.v);
    else if (spr.type === 'gantry') NK.drawGantry(ctx, destX, destY, destW);
    ctx.restore();
  }

  function interpScreen(seg, pct) {
    return {
      x: NK.lerp(seg.p1.screen.x, seg.p2.screen.x, pct),
      y: NK.lerp(seg.p1.screen.y, seg.p2.screen.y, pct),
      w: NK.lerp(seg.p1.screen.w, seg.p2.screen.w, pct)
    };
  }

  function drawKartInSegment(ctx, G, seg, r) {
    var pct = ((r.dist % NK.SEG_LEN) + NK.SEG_LEN) % NK.SEG_LEN / NK.SEG_LEN;
    var s = interpScreen(seg, pct);
    var destX = s.x + r.x * s.w;
    var destW = 0.318 * s.w;
    if (destW < 7) return;
    var bounce = Math.abs(r.wobble || 0) * destW * 0.012;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, seg.clip + 4);
    ctx.clip();
    ctx.globalAlpha = 1 - seg.fog * 0.7;
    NK.drawKart(ctx, destX, s.y - bounce, destW, {
      body: r.body, accent: r.accent, suit: r.suit, helmet: r.helmet,
      number: r.number, name: r.name,
      flame: r.boostT > 0 ? 0.85 : (r.speed > NK.MAX_SPEED * 0.92 ? 0.3 : 0),
      spin: r.spinT > 0 ? (1.2 - r.spinT) * 9 : 0,
      steer: 0
    });
    ctx.restore();
  }

  function drawParticles(ctx, G, kinds) {
    G.particles.forEach(function (p) {
      if (kinds.indexOf(p.kind) < 0) return;
      var t = p.life / p.maxLife;
      if (p.kind === 'smoke' || p.kind === 'dust') {
        ctx.fillStyle = p.kind === 'smoke'
          ? 'rgba(226,218,240,' + (0.42 * (1 - t)).toFixed(3) + ')'
          : 'rgba(214,164,110,' + (0.4 * (1 - t)).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + t), 0, 6.29);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color || '#ffd166';
        ctx.globalAlpha = 1 - t;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - t * 0.6), 0, 6.29); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color || '#ffffff';
        ctx.globalAlpha = 1 - t * t;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    });
  }

  NK.render = function (ctx, G) {
    var track = G.track, segments = track.segments, P = G.player;
    drawSky(ctx, G);

    // Camera position wraps around the circuit; racer distances do not.
    var camPos = ((P.dist % track.length) + track.length) % track.length;
    var baseSeg = segments[Math.floor(camPos / NK.SEG_LEN) % segments.length];
    var basePct = (camPos % NK.SEG_LEN) / NK.SEG_LEN;
    var playerSeg = NK.findSegment(segments, P.dist + NK.PLAYER_Z);
    var playerPct = (((P.dist + NK.PLAYER_Z) % NK.SEG_LEN) + NK.SEG_LEN) % NK.SEG_LEN / NK.SEG_LEN;
    var playerY = NK.lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);

    // Assign rivals and bananas to the segment they occupy.
    segments.forEach(function (s) { s.cars.length = 0; });
    var bananaSegs = {};
    G.racers.forEach(function (r) {
      if (r.isPlayer) return;
      var rel = ((r.dist - P.dist) % track.length + track.length) % track.length;
      if (rel > 200 && rel < NK.DRAW_DIST * NK.SEG_LEN)
        NK.findSegment(segments, r.dist).cars.push(r);
    });
    G.bananas.forEach(function (b) {
      var rel = ((b.dist - P.dist) % track.length + track.length) % track.length;
      if (rel > 100 && rel < NK.DRAW_DIST * NK.SEG_LEN) {
        var seg = NK.findSegment(segments, b.dist);
        (bananaSegs[seg.index] = bananaSegs[seg.index] || []).push(b);
      }
    });

    // Project and paint the road.
    var maxY = H;
    var x = 0;
    var dx = -(baseSeg.curve * basePct);
    var n, seg;
    for (n = 0; n < NK.DRAW_DIST; n++) {
      seg = segments[(baseSeg.index + n) % segments.length];
      seg.looped = seg.index < baseSeg.index;
      seg.fog = 1 - Math.exp(-Math.pow(n / NK.DRAW_DIST, 2) * 2.7);
      seg.clip = maxY;
      var camZ = camPos - (seg.looped ? track.length : 0);
      project(seg.p1, P.x * NK.ROAD_W - x, playerY + NK.CAM_H, camZ);
      project(seg.p2, P.x * NK.ROAD_W - x - dx, playerY + NK.CAM_H, camZ);
      x += dx;
      dx += seg.curve;
      if (seg.p1.camera.z <= NK.CAM_DEPTH ||
          seg.p2.screen.y >= seg.p1.screen.y ||
          seg.p2.screen.y >= maxY) continue;
      drawSegment(ctx, seg, Math.floor(seg.index / NK.RUMBLE) % 2 === 0);
      maxY = seg.p1.screen.y;
    }

    // Sprites, pickups and karts, far to near.
    for (n = NK.DRAW_DIST - 1; n >= 0; n--) {
      seg = segments[(baseSeg.index + n) % segments.length];
      if (seg.p1.camera.z <= NK.CAM_DEPTH) continue;
      seg.sprites.forEach(function (spr) { drawSprite(ctx, G, seg, spr); });
      seg.items.forEach(function (it) {
        if (it.taken) return;
        var destX = seg.p1.screen.x + it.x * seg.p1.screen.w;
        var destW = 0.21 * seg.p1.screen.w;
        if (destW < 5) return;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
        ctx.globalAlpha = 1 - seg.fog * 0.7;
        NK.drawItemBox(ctx, destX, seg.p1.screen.y, destW, G.time, it.phase);
        ctx.restore();
      });
      (bananaSegs[seg.index] || []).forEach(function (b) {
        var pct = ((b.dist % NK.SEG_LEN) + NK.SEG_LEN) % NK.SEG_LEN / NK.SEG_LEN;
        var s = interpScreen(seg, pct);
        var destW = 0.17 * s.w;
        if (destW < 4) return;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
        NK.drawBanana(ctx, s.x + b.x * s.w, s.y, destW);
        ctx.restore();
      });
      seg.cars.forEach(function (r) { drawKartInSegment(ctx, G, seg, r); });
    }

    // Smoke behind the player kart, sparks/confetti in front.
    drawParticles(ctx, G, ['smoke', 'dust']);

    // Player kart, anchored bottom-centre with speed bounce and shake.
    var speedPct = P.speed / NK.MAX_SPEED;
    var shakeX = G.shake > 0 ? (Math.random() - 0.5) * 14 * G.shake : 0;
    var shakeY = G.shake > 0 ? (Math.random() - 0.5) * 10 * G.shake : 0;
    var bounce = Math.sin(G.time * 26) * 2.4 * speedPct;
    var kartW = 330;
    NK.drawKart(ctx,
      W / 2 + P.steerVis * 22 + (P.drifting ? -P.driftDir * 26 : 0) + shakeX,
      H - 4 + bounce + shakeY,
      kartW, {
        body: P.body, accent: P.accent, suit: P.suit, helmet: P.helmet,
        number: P.number, name: null,
        flame: P.boostT > 0 ? 1 : (speedPct > 0.97 ? 0.35 : 0),
        shield: P.shieldT > 0,
        spin: P.spinT > 0 ? (1.1 - P.spinT) * 10 : 0,
        steer: P.steerVis,
        drift: P.drifting ? P.driftDir : 0,
        player: true
      });

    // Speed lines at full chat.
    if (P.boostT > 0 && G.state === 'racing') {
      var pulse = 0.16 + 0.07 * Math.sin(G.time * 18);
      var egL = ctx.createLinearGradient(0, 0, 190, 0);
      egL.addColorStop(0, 'rgba(60,200,255,' + pulse.toFixed(3) + ')');
      egL.addColorStop(1, 'rgba(60,200,255,0)');
      ctx.fillStyle = egL; ctx.fillRect(0, 0, 190, H);
      var egR = ctx.createLinearGradient(W, 0, W - 190, 0);
      egR.addColorStop(0, 'rgba(255,60,150,' + pulse.toFixed(3) + ')');
      egR.addColorStop(1, 'rgba(255,60,150,0)');
      ctx.fillStyle = egR; ctx.fillRect(W - 190, 0, 190, H);
    }
    if (speedPct > 0.76 && G.state === 'racing') {
      var intensity = (speedPct - 0.76) / 0.24;
      ctx.strokeStyle = 'rgba(255,240,220,' + (0.30 * intensity).toFixed(3) + ')';
      ctx.lineWidth = 2.5;
      var lrng = NK.makeRng((G.time * 24) | 0);
      for (var i = 0; i < 34; i++) {
        var side = lrng() < 0.5 ? 0 : 1;
        var lx = side ? W - lrng() * 300 : lrng() * 300;
        var ly = lrng() * H;
        var len = 40 + lrng() * 110 * intensity;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + (side ? len : -len) * 0.55, ly + len * 0.24);
        ctx.stroke();
      }
    }
    drawParticles(ctx, G, ['spark', 'confetti']);

    // Vignette to seat the HUD.
    var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    vg.addColorStop(0, 'rgba(10,2,24,0)');
    vg.addColorStop(1, 'rgba(10,2,24,0.30)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    // Overlays.
    if (G.state === 'menu') NK.drawMenu(ctx, G, G.time);
    else {
      NK.drawHUD(ctx, G);
      if (G.state === 'countdown') NK.drawCountdown(ctx, G);
      else if (G.state === 'paused') NK.drawPause(ctx);
      else if (G.state === 'finished') NK.drawResults(ctx, G);
    }
  };
})();
