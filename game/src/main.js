/*
 * main.js - bootstrap and frame loop, mouse/touch button handling,
 * and the deterministic screenshot scenes (?shot=grid|race|drift|
 * finish). Shot scenes pose the real simulation state - grid,
 * rivals, items, particles, HUD - and freeze it, so screenshots are
 * honest renders of the game with no post-processing.
 */
(function () {
  'use strict';
  var NK = window.NK;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  NK.input.attach(canvas);
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');
  var seed = parseInt(params.get('seed') || '20261223', 10);
  var G = NK.createGame(seed);

  function placeRivals(offsets) {
    // offsets: [ [racerIndex, distOffset, x, speed, boost], ... ]
    offsets.forEach(function (o) {
      var r = G.racers[o[0]];
      r.dist = G.player.dist + o[1];
      r.x = o[2];
      r.speed = o[3];
      r.boostT = o[4] || 0;
      r.spinT = 0;
      r.wobble = 0.4;
    });
    G.updateStandings();
  }

  function scenicSpot(itemRowAhead) {
    // Find a bend with an item-box row ahead for the cover shot.
    var segs = G.track.segments;
    var best = 400, bestScore = -1e9;
    for (var i = 120; i < segs.length - 80; i++) {
      var row = segs[i + itemRowAhead];
      if (!row.items.length) continue;
      var curveSum = 0, maxCurve = 0, billboards = 0;
      for (var j = 8; j < 72; j++) {
        curveSum += Math.abs(segs[i + j].curve);
        maxCurve = Math.max(maxCurve, Math.abs(segs[i + j].curve));
        segs[i + j].sprites.forEach(function (sp) {
          if (sp.type === 'billboard') billboards++;
        });
      }
      var avg = curveSum / 64;
      var score = -Math.abs(avg - 2.1) * 22 - Math.max(0, maxCurve - 3.4) * 9 +
        billboards * 7 - Math.abs(segs[i].p1.world.y - segs[i + 60].p1.world.y) / 260;
      if (score > bestScore) { bestScore = score; best = i; }
    }
    return best;
  }

  function setupShot(name) {
    var P = G.player;
    var startZ = NK.START_SEG * NK.SEG_LEN;
    G.shot = name;
    G.time = 12.34;
    G.resetRace();

    if (name === 'grid') {
      G.state = 'countdown';
      G.countT = 2.3;
      P.speed = 650;
      // Slightly tighter grid so both columns read in frame.
      G.racers.forEach(function (r) { r.x *= 0.82; });
      P.x = 0.30;
      G.spawnParticles('smoke', 22, { y: NK.H - 70, spread: 200, vy: -70, size: 26, life: 1.1 });
      G.particles.forEach(function (p) { p.life = p.maxLife * 0.35; });
    } else if (name === 'race' || name === 'drift') {
      var segIdx = scenicSpot(name === 'race' ? 16 : 22);
      P.dist = G.track.length + segIdx * NK.SEG_LEN; // lap 2, same scenery
      P.progress = P.dist - startZ;
      P.lap = 2;
      P.x = name === 'race' ? -0.18 : 0.30;
      P.speed = name === 'race' ? 11300 : 10500;
      P.boostT = name === 'race' ? 1.8 : 0;
      P.nitro = name === 'race' ? 68 : 82;
      P.item = name === 'race' ? 'nitro' : 'banana';
      P.steerVis = name === 'race' ? 0.35 : 1;
      G.state = 'racing';
      G.raceTime = name === 'race' ? 58.42 : 92.15;
      G.lastLap = 32.84;
      G.bestLap = 32.17;
      G.lapStart = G.raceTime - 23.4;
      if (name === 'race') {
        placeRivals([
          [1, 2700, -0.55, 10600, 1.2],
          [2, 5800, 0.52, 10400, 0],
          [3, 10400, -0.05, 10200, 0.8],
          [4, -2600, 0.62, 10800, 0],
          [5, -5400, -0.55, 10500, 0],
          [6, -9800, 0.15, 10100, 0],
          [7, -14500, -0.30, 9900, 0]
        ]);
        G.spawnParticles('spark', 26, {
          y: NK.H - 52, spread: 130, spreadX: 150, scatterY: 46, vy: 240, size: 8, life: 0.5,
          colors: ['#7ce7ff', '#37b6ff', '#ffb300']
        });
        G.spawnParticles('smoke', 10, { y: NK.H - 66, spread: 240, vy: -50, size: 22, life: 0.8 });
      } else {
        P.lap = 3;
        P.drifting = true;
        P.driftDir = 1;
        P.driftCharge = 1.25;
        placeRivals([
          [1, 3400, -0.35, 10300, 0],
          [2, -3000, 0.66, 10700, 0.6],
          [3, -6800, -0.50, 10400, 0],
          [4, 9200, 0.30, 10100, 0],
          [5, -11200, 0.10, 10000, 0],
          [6, -15600, -0.35, 9800, 0],
          [7, -19200, -0.55, 9900, 0]
        ]);
        // Rank 3rd: two rivals ahead, one closing in behind.
        G.showBanner('FINAL LAP!', 'Drift boost ready - release SHIFT!', '#ff2e4d', 2.4);
        G.spawnParticles('smoke', 64, {
          x: NK.W / 2 - 130, y: NK.H - 80, spread: 340, spreadX: 430, scatterY: 70, vy: -85, size: 38, life: 1.15
        });
        G.spawnParticles('spark', 20, {
          x: NK.W / 2 - 90, y: NK.H - 70, spread: 200, vy: -60, size: 7, life: 0.5,
          colors: ['#ffd166', '#ff7a1a', '#7ce7ff']
        });
      }
      G.particles.forEach(function (p, i) { p.life = p.maxLife * (0.15 + (i % 7) * 0.09); });
    } else if (name === 'finish') {
      P.dist = startZ + NK.TOTAL_LAPS * G.track.length - 1500;
      P.progress = P.dist - startZ;
      P.lap = 3;
      P.x = -0.10;
      P.speed = 9900;
      P.boostT = 1.2;
      P.nitro = 34;
      P.item = null;
      P.finished = true;
      P.finishTime = 98.64;
      G.state = 'finished';
      G.raceTime = 98.64;
      G.lastLap = 32.51;
      G.bestLap = 31.98;
      placeRivals([
        [1, -2300, 0.48, 9800, 0],
        [2, -4600, -0.52, 9600, 0],
        [3, -7200, 0.20, 9400, 0],
        [4, -10500, -0.30, 9200, 0],
        [5, -14000, 0.55, 9000, 0],
        [6, -17800, -0.15, 8800, 0],
        [7, -22000, 0.35, 8600, 0]
      ]);
      var times = [98.64, 100.08, 101.37, 102.86, 104.52, 106.19, 107.94, 110.23];
      G.results = G.racers.map(function (r, i) {
        return { name: r.name, color: r.color, time: times[i], isPlayer: r.isPlayer };
      });
      G.showBanner('FINISH!', 'You placed 1st of 8!', '#ffd166', 4);
      G.spawnParticles('confetti', 190, {
        x: NK.W / 2, y: 210, spread: 1050, spreadX: 1150, scatterY: 420, vy: 120, size: 11, life: 3.4,
        colors: ['#ff2e88', '#ffb300', '#00c2ff', '#2eff7a', '#b06bff', '#ffffff']
      });
      G.particles.forEach(function (p) { p.life = p.maxLife * 0.25; });
    }
    G.updateStandings();
  }

  if (shot) setupShot(shot);
  else {
    G.player.dist = scenicSpot(16) * NK.SEG_LEN;
    G.player.x = -0.18;
    G.player.speed = 0;
  }

  function hitButton(click, r) {
    return click && click.x >= r.x && click.x <= r.x + r.w &&
      click.y >= r.y && click.y <= r.y + r.h;
  }

  function handleClicks() {
    var click = NK.input.takeClick();
    if (!click) return;
    if (G.state === 'menu' && hitButton(click, NK.buttons.start)) {
      NK.audio.unlock(); NK.audio.click(); G.startCountdown();
    } else if (G.state === 'paused' && hitButton(click, NK.buttons.resume)) {
      G.state = 'racing';
    } else if (G.state === 'finished' && hitButton(click, NK.buttons.restart)) {
      G.startCountdown();
    }
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!G.shot) {
      handleClicks();
      G.update(dt);
      NK.audio.update(G.player.speed / NK.MAX_SPEED,
        G.state === 'racing' || G.state === 'countdown');
    }
    NK.render(ctx, G);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Debug hooks for automated verification (no gameplay effect).
  window.__NK_DEBUG = {
    NK: NK,
    game: G,
    step: function (seconds) {
      var dt = 1 / 60, n = Math.round(seconds / dt);
      for (var i = 0; i < n; i++) G.update(dt);
      return this.snapshot();
    },
    snapshot: function () {
      return {
        state: G.state,
        raceTime: G.raceTime,
        playerDist: G.player.dist,
        playerSpeed: G.player.speed,
        playerX: G.player.x,
        lap: G.player.lap,
        rank: G.player.rank,
        item: G.player.item,
        nitro: G.player.nitro,
        standings: G.standings.map(function (s) { return s.name; })
      };
    }
  };
})();
