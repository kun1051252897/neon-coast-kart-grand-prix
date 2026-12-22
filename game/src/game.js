/*
 * game.js - race state and simulation: grid start, countdown, player
 * physics (steering, drift charge, nitro, off-road drag), seven AI
 * rivals with rubber-banding and banana avoidance, item boxes and
 * effects, lap/rank accounting, particles and the finish sequence.
 * Rendering lives in render.js; this file never touches the canvas.
 */
(function () {
  'use strict';
  var NK = window.NK;

  var ROSTER = [
    { name: 'YOU', body: '#ff2e4d', accent: '#ffd166', suit: '#20306e', helmet: '#ff2e4d', number: 7 },
    { name: 'MIRA', body: '#00a8ff', accent: '#ffffff', suit: '#0b3b5e', helmet: '#00c2ff', number: 3 },
    { name: 'KENJI', body: '#ffb300', accent: '#1c0f2b', suit: '#5e2b0b', helmet: '#ffd21f', number: 11 },
    { name: 'ZOE', body: '#b06bff', accent: '#7ce7ff', suit: '#33115e', helmet: '#ff2e88', number: 5 },
    { name: 'DIEGO', body: '#00c853', accent: '#ffffff', suit: '#0b4d2e', helmet: '#00e676', number: 9 },
    { name: 'IVY', body: '#ff7a1a', accent: '#20306e', suit: '#5e1a0b', helmet: '#ffffff', number: 14 },
    { name: 'OMAR', body: '#00bfa5', accent: '#ffd166', suit: '#063f3a', helmet: '#ffb300', number: 21 },
    { name: 'LUNA', body: '#ec407a', accent: '#aef1ff', suit: '#4d1030', helmet: '#b06bff', number: 8 }
  ];
  var ITEM_KINDS = ['nitro', 'shield', 'banana', 'magnet'];
  var ITEM_LABEL = { nitro: 'NITRO TANK!', shield: 'SHIELD!', banana: 'BANANA PEEL!', magnet: 'MAGNET!' };

  function makeRacer(def, i, isPlayer) {
    return {
      name: def.name, body: def.body, accent: def.accent, suit: def.suit,
      helmet: def.helmet, number: def.number, color: def.body,
      isPlayer: !!isPlayer,
      dist: 0, x: 0, speed: 0, rank: i + 1,
      // AI personality.
      skill: 0.88 + i * 0.011,
      lanePhase: i * 1.7,
      spinT: 0, boostT: 0, finished: false, finishTime: null,
      wobble: 0
    };
  }

  NK.createGame = function (seed) {
    var rng = NK.makeRng(seed || 987654321);
    var track = NK.buildTrack(20261223);
    var startZ = NK.START_SEG * NK.SEG_LEN;

    var G = {
      track: track,
      state: 'menu',           // menu | countdown | racing | paused | finished
      time: 0,                 // global animation clock
      raceTime: 0,
      countT: 0,
      countStage: 4,
      banner: { text: '', sub: '', t: 0, color: '#ffd166' },
      particles: [],
      bananas: [],             // {dist, x}
      results: [],
      standings: [],
      bestLap: null,
      lastLap: null,
      lapStart: 0,
      skyOffset: 0, hillOffset: 0, cityOffset: 0,
      shake: 0,
      shot: null,
      rng: rng
    };

    G.player = makeRacer(ROSTER[0], 0, true);
    G.player.lap = 1;
    G.player.nitro = 45;
    G.player.item = null;
    G.player.shieldT = 0;
    G.player.magnetT = 0;
    G.player.drifting = false;
    G.player.driftCharge = 0;
    G.player.driftDir = 0;
    G.player.steerVis = 0;
    G.player.progress = 0;
    G.racers = [G.player];
    for (var i = 1; i < 8; i++) G.racers.push(makeRacer(ROSTER[i], i, false));

    function gridPositions() {
      // Two-wide grid behind the line; player starts 6th for a real fight.
      var order = [1, 2, 3, 4, 5, 0, 6, 7]; // racer indices in grid slots
      order.forEach(function (racerIdx, slot) {
        var r = G.racers[racerIdx];
        var row = Math.floor(slot / 2);
        r.dist = startZ - 1500 - row * 1950;
        r.x = slot % 2 === 0 ? -0.50 : 0.50;
        r.speed = 0;
        r.spinT = 0; r.boostT = 0;
        r.finished = false; r.finishTime = null;
      });
      G.player.progress = G.player.dist - startZ;
      G.player.lap = 1;
    }

    G.resetRace = function () {
      gridPositions();
      G.raceTime = 0;
      G.bestLap = null; G.lastLap = null; G.lapStart = 0;
      G.bananas = [];
      G.particles = [];
      G.results = [];
      G.player.nitro = 45;
      G.player.item = null;
      G.player.shieldT = 0; G.player.magnetT = 0;
      G.player.drifting = false; G.player.driftCharge = 0;
      track.segments.forEach(function (seg) {
        seg.items.forEach(function (it) { it.taken = false; it.respawn = 0; });
      });
      updateStandings();
    };

    G.startCountdown = function () {
      G.resetRace();
      G.state = 'countdown';
      G.countT = 3.6;
      G.countStage = 4;
      G.banner.t = 0;
    };

    function showBanner(text, sub, color, dur) {
      G.banner = { text: text, sub: sub || '', t: dur || 2.2, color: color || '#ffd166' };
    }
    G.showBanner = showBanner;

    function spawnParticles(kind, count, opts) {
      opts = opts || {};
      for (var i = 0; i < count; i++) {
        G.particles.push({
          kind: kind,
          // Screen-space particles anchor near the player kart; world
          // particles (confetti) fall from the top of the frame.
          x: (opts.x != null ? opts.x : NK.W / 2) + (rng() - 0.5) * (opts.spreadX || 260),
          y: (opts.y != null ? opts.y : NK.H - 90) + (rng() - 0.5) * (opts.scatterY || 60),
          vx: (rng() - 0.5) * (opts.spread || 160),
          vy: (opts.vy != null ? opts.vy : -40) + (rng() - 0.5) * 90,
          life: 0, maxLife: (opts.life || 0.8) * (0.6 + rng() * 0.7),
          size: (opts.size || 16) * (0.6 + rng() * 0.9),
          color: opts.colors ? opts.colors[(rng() * opts.colors.length) | 0] : null,
          rot: rng() * 6.28
        });
      }
      if (G.particles.length > 900)
        G.particles.splice(0, G.particles.length - 900);
    }
    G.spawnParticles = spawnParticles;

    function updateStandings() {
      var sorted = G.racers.slice().sort(function (a, b) {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.dist - a.dist;
      });
      var leader = sorted[0];
      sorted.forEach(function (r, i) {
        r.rank = i + 1;
        var gap;
        if (i === 0) gap = 'LEADER';
        else if (r.finished) gap = '+' + (r.finishTime - leader.finishTime).toFixed(1);
        else gap = '+' + Math.max(0, (leader.dist - r.dist) / NK.MAX_SPEED).toFixed(1);
        r.gapText = gap;
      });
      G.standings = sorted.map(function (r) {
        return { name: r.name, color: r.color, isPlayer: r.isPlayer, gap: r.gapText };
      });
    }
    G.updateStandings = updateStandings;

    function giveItem() {
      var kind = ITEM_KINDS[(rng() * ITEM_KINDS.length) | 0];
      if (G.player.item) {
        G.player.nitro = Math.min(100, G.player.nitro + 30);
        showBanner('+30 NITRO', 'Item slot full - converted to nitro', '#7ce7ff', 1.4);
      } else {
        G.player.item = kind;
        showBanner(ITEM_LABEL[kind], 'Press SPACE to use', '#7ce7ff', 1.5);
      }
      NK.audio.pickup();
      spawnParticles('spark', 16, { colors: ['#7ce7ff', '#ffffff', '#ffd166'], size: 7, vy: -160 });
    }
    G.giveItem = giveItem;

    G.useItem = function () {
      var P = G.player;
      if (!P.item || G.state !== 'racing') return;
      var kind = P.item;
      P.item = null;
      if (kind === 'nitro') {
        P.boostT = Math.max(P.boostT, 2.6);
        NK.audio.boost();
        showBanner('NITRO BOOST!', '', '#7ce7ff', 1.1);
      } else if (kind === 'shield') {
        P.shieldT = 7;
        NK.audio.shield();
        showBanner('SHIELD UP!', '', '#9be9ff', 1.1);
      } else if (kind === 'banana') {
        G.bananas.push({ dist: P.dist - 500, x: P.x, armed: 1.2 });
        showBanner('BANANA DROPPED!', 'Mind the peel, rivals', '#ffd21f', 1.1);
        NK.audio.click();
      } else if (kind === 'magnet') {
        P.magnetT = 5;
        P.boostT = Math.max(P.boostT, 1.4);
        NK.audio.boost();
        showBanner('MAGNET!', 'Item boxes fly to you', '#ff9db1', 1.2);
      }
    };

    function playerSegment() {
      return NK.findSegment(track.segments, G.player.dist + NK.PLAYER_Z);
    }
    G.playerSegment = playerSegment;

    function updatePlayer(dt) {
      var P = G.player;
      var seg = playerSegment();
      var speedPct = P.speed / NK.MAX_SPEED;
      var steer = NK.input.steer();
      P.steerVis = NK.lerp(P.steerVis, steer, Math.min(1, dt * 10));

      var boosting = P.boostT > 0;
      var maxSpeed = boosting ? NK.BOOST_SPEED : NK.MAX_SPEED;
      var offroad = Math.abs(P.x) > 1.02;

      // Drift state machine: hold SHIFT while steering at speed.
      var wantDrift = NK.input.drift() && Math.abs(steer) > 0.25 &&
        P.speed > NK.MAX_SPEED * 0.42 && !offroad && P.spinT <= 0;
      if (wantDrift && !P.drifting) {
        P.drifting = true;
        P.driftDir = steer > 0 ? 1 : -1;
        P.driftCharge = 0;
      }
      if (P.drifting) {
        if (!NK.input.drift() || P.speed < NK.MAX_SPEED * 0.3) {
          P.drifting = false;
          if (P.driftCharge >= 0.7) {
            P.boostT = Math.max(P.boostT, 0.7 + P.driftCharge * 0.55);
            NK.audio.boost();
            showBanner('DRIFT BOOST!', '', '#7ce7ff', 0.9);
          }
          P.driftCharge = 0;
        } else {
          P.driftCharge = Math.min(1.6, P.driftCharge + dt);
          P.nitro = Math.min(100, P.nitro + dt * 9);
          if (rng() < 0.85)
            spawnParticles('smoke', 2, {
              x: NK.W / 2 + P.driftDir * -95 + (rng() - 0.5) * 130,
              y: NK.H - 78 - rng() * 26, spread: 90, vy: -55, size: 30, life: 0.9
            });
        }
      }

      // Steering: drift turns harder; centrifugal force pushes out of bends.
      var steerPower = P.drifting ? 3.1 : 2.15;
      var dx = dt * steerPower * Math.min(1, speedPct + 0.12);
      if (P.spinT > 0) { P.spinT -= dt; steer = 0; }
      P.x += dx * steer;
      P.x -= dx * speedPct * seg.curve * 0.16;
      P.x = NK.clamp(P.x, -2.35, 2.35);

      // Longitudinal physics.
      if (NK.input.throttle() && P.spinT <= 0 &&
          !(offroad && P.speed > NK.OFFROAD_MAX))
        P.speed += (boosting ? 6200 : 4600) * dt;
      else if (NK.input.brake())
        P.speed -= 9800 * dt;
      else
        P.speed -= 1500 * dt;
      if (P.drifting) P.speed -= 650 * dt;
      if (offroad && P.speed > NK.OFFROAD_MAX) {
        P.speed -= 10500 * dt;
        G.shake = Math.min(1, G.shake + dt * 5);
        if (rng() < 0.6)
          spawnParticles('dust', 2, { spread: 220, vy: -90, size: 20, life: 0.6 });
      }
      // Nitro meter burn on E.
      if (NK.input.take('KeyE') && P.nitro >= 25 && P.boostT <= 0) {
        P.nitro -= 25;
        P.boostT = 1.6;
        NK.audio.boost();
      }
      P.speed = NK.clamp(P.speed, 0, maxSpeed);
      if (P.boostT > 0) {
        P.boostT -= dt;
        if (rng() < 0.9)
          spawnParticles('spark', 2, {
            x: NK.W / 2 + (rng() - 0.5) * 90, y: NK.H - 105,
            spread: 60, vy: 260, size: 8, life: 0.35,
            colors: ['#7ce7ff', '#37b6ff', '#ffb300']
          });
      }
      if (P.shieldT > 0) P.shieldT -= dt;
      if (P.magnetT > 0) P.magnetT -= dt;

      var prevProgress = P.progress;
      P.dist += P.speed * dt;
      P.progress = P.dist - startZ;

      // Slipstream: sitting behind a rival charges nitro.
      G.racers.forEach(function (r) {
        if (r.isPlayer) return;
        var gap = r.dist - P.dist;
        if (gap > 300 && gap < 1900 && Math.abs(r.x - P.x) < 0.35)
          P.nitro = Math.min(100, P.nitro + dt * 7);
      });

      checkPickupsAndHazards(dt, prevProgress);
      checkLapCrossing(prevProgress);
    }

    function checkPickupsAndHazards(dt, prevProgress) {
      var P = G.player;
      var segIdx = Math.floor((P.dist + NK.PLAYER_Z) / NK.SEG_LEN);
      // Item boxes in the segments just around the kart.
      for (var d = -1; d <= 2; d++) {
        var seg = track.segments[((segIdx + d) % track.segments.length +
          track.segments.length) % track.segments.length];
        seg.items.forEach(function (it) {
          if (it.taken) return;
          var magnetPull = P.magnetT > 0 && d >= 0 && d <= 2;
          if (magnetPull || Math.abs(it.x - P.x) < 0.38) {
            it.taken = true;
            it.respawn = 9;
            giveItem();
          }
        });
        if (seg.boostPad !== 0 && Math.abs(seg.boostPad - P.x) < 0.42 &&
            P.speed > 2000 && P.boostT <= 0.2) {
          P.boostT = 1.15;
          NK.audio.boost();
          showBanner('BOOST PAD!', '', '#2eff7a', 0.8);
        }
      }
      // Banana hazards.
      G.bananas.forEach(function (b) {
        if (b.armed > 0) { b.armed -= dt; return; }
        if (Math.abs(b.dist - P.dist) < 260 && Math.abs(b.x - P.x) < 0.34 &&
            P.spinT <= 0) {
          if (P.shieldT > 0) {
            P.shieldT = 0;
            showBanner('SHIELD SAVED YOU!', '', '#9be9ff', 1.3);
            NK.audio.shield();
          } else {
            P.spinT = 1.1;
            P.speed *= 0.38;
            showBanner('BANANA SLIP!', '', '#ffd21f', 1.3);
            NK.audio.slip();
            G.shake = 1;
          }
          b.dist = -1e9; // consumed
        }
      });
      G.bananas = G.bananas.filter(function (b) { return b.dist > -1e8; });
      // Kart-to-kart contact.
      G.racers.forEach(function (r) {
        if (r.isPlayer || r.finished) return;
        var dz = r.dist - P.dist;
        if (Math.abs(dz) < 620 && NK.overlap(P.x, 0.62, r.x, 0.62, 0.85)) {
          if (P.shieldT > 0) {
            r.speed *= 0.55;
            r.x += (r.x > P.x ? 0.5 : -0.5);
            P.shieldT = Math.max(0, P.shieldT - 1.5);
            NK.audio.bump();
          } else if (dz > 0 && P.speed > r.speed) {
            P.speed = r.speed * 0.82;
            P.x += (P.x > r.x ? 1 : -1) * dt * 1.1;
            G.shake = Math.min(1, G.shake + 0.7);
            NK.audio.bump();
            spawnParticles('spark', 10, { size: 7, vy: -120,
              colors: ['#ffd166', '#ff7a1a', '#ffffff'] });
          }
        }
      });
      void prevProgress;
    }

    function checkLapCrossing(prevProgress) {
      var P = G.player;
      var lapLen = track.length;
      var prevLapIdx = Math.floor(prevProgress / lapLen);
      var lapIdx = Math.floor(P.progress / lapLen);
      if (lapIdx <= prevLapIdx || P.progress <= 0) return;
      // Completed a lap (lapIdx laps done).
      var lapTime = G.raceTime - G.lapStart;
      G.lapStart = G.raceTime;
      if (lapIdx >= 1 && lapTime > 5) {
        G.lastLap = lapTime;
        if (!G.bestLap || lapTime < G.bestLap) G.bestLap = lapTime;
      }
      P.lap = lapIdx + 1;
      if (lapIdx >= NK.TOTAL_LAPS) {
        finishRace();
      } else if (P.lap === NK.TOTAL_LAPS) {
        showBanner('FINAL LAP!', 'Lap ' + NK.fmtTime(lapTime) + ' - bring it home', '#ff2e4d', 2.6);
        NK.audio.lap();
      } else {
        showBanner('LAP ' + P.lap, 'Lap time ' + NK.fmtTime(lapTime), '#ffd166', 2.2);
        NK.audio.lap();
      }
    }

    function finishRace() {
      var P = G.player;
      P.finished = true;
      P.finishTime = G.raceTime;
      // Project rivals home at their current pace for the results table.
      G.racers.forEach(function (r) {
        if (r.finished) return;
        var remaining = startZ + NK.TOTAL_LAPS * track.length - r.dist;
        var pace = Math.max(5200, r.speed || 8000);
        r.finishTime = G.raceTime + Math.max(0.4, remaining / pace);
        r.finished = true;
      });
      G.results = G.racers.slice()
        .sort(function (a, b) { return a.finishTime - b.finishTime; })
        .map(function (r) {
          return { name: r.name, color: r.color, time: r.finishTime, isPlayer: r.isPlayer };
        });
      updateStandings();
      G.state = 'finished';
      showBanner('FINISH!', 'You placed ' + NK.ordinal(P.rank) + ' of 8!', '#ffd166', 4);
      NK.audio.finish();
      spawnParticles('confetti', 160, {
        x: NK.W / 2, y: -30, spread: 900, vy: 130, size: 11, life: 3.2,
        colors: ['#ff2e88', '#ffb300', '#00c2ff', '#2eff7a', '#b06bff', '#ffffff']
      });
    }
    G.finishRace = finishRace;

    function updateAI(dt) {
      var P = G.player;
      G.racers.forEach(function (r, idx) {
        if (r.isPlayer) return;
        var seg = NK.findSegment(track.segments, r.dist + NK.PLAYER_Z);
        if (r.spinT > 0) {
          r.spinT -= dt;
          r.speed = Math.max(1200, r.speed - 6000 * dt);
        } else {
          // Target speed: skill, corner caution and gentle rubber-banding
          // so the pack stays in sight without feeling scripted.
          var gap = r.dist - P.dist;
          var rubber = NK.clamp(-gap / 60000, -0.045, 0.055);
          var corner = 1 - Math.min(0.30, Math.abs(seg.curve) * 0.045);
          var target = NK.MAX_SPEED * (r.skill + rubber) * corner;
          if (r.boostT > 0) { target = NK.BOOST_SPEED * 0.94; r.boostT -= dt; }
          var accel = r.speed < target ? 3800 : 7000;
          r.speed += NK.clamp(target - r.speed, -accel * dt, accel * dt);
          // Lane choice: flowing sine line, dodge bananas and the player.
          var wantX = Math.sin(G.raceTime * 0.35 + r.lanePhase) * 0.55 -
            seg.curve * 0.07;
          G.bananas.forEach(function (b) {
            if (b.dist > r.dist && b.dist - r.dist < 2600 &&
                Math.abs(b.x - r.x) < 0.5)
              wantX = b.x + (r.x >= b.x ? 0.75 : -0.75);
          });
          if (Math.abs(r.dist - P.dist) < 900 && Math.abs(r.x - P.x) < 0.5)
            wantX = P.x + (r.x >= P.x ? 0.72 : -0.72);
          r.x += NK.clamp(wantX - r.x, -dt * 1.5, dt * 1.5);
          r.x = NK.clamp(r.x, -0.92, 0.92);
          // Occasional AI item use keeps the race lively.
          if (rng() < dt * 0.012 && gap > 0) r.boostT = 1.6;
          if (rng() < dt * 0.006 && gap > 1500)
            G.bananas.push({ dist: r.dist - 500, x: r.x, armed: 1.5 });
        }
        r.dist += r.speed * dt;
        r.wobble = Math.sin(G.time * 9 + idx * 2.1) * Math.min(1, r.speed / NK.MAX_SPEED);
        // Banana hits for AI.
        G.bananas.forEach(function (b) {
          if (b.armed <= 0 && Math.abs(b.dist - r.dist) < 260 &&
              Math.abs(b.x - r.x) < 0.34 && r.spinT <= 0) {
            r.spinT = 1.2;
            r.speed *= 0.4;
            b.dist = -1e9;
          }
        });
      });
      G.bananas = G.bananas.filter(function (b) { return b.dist > -1e8; });
    }

    function updateParticles(dt) {
      G.particles.forEach(function (p) {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'smoke' || p.kind === 'dust') {
          p.vx *= (1 - dt * 1.6);
          p.size += dt * 46;
        }
        if (p.kind === 'confetti') {
          p.vy = Math.min(230, p.vy + dt * 260);
          p.x += Math.sin(G.time * 5 + p.rot) * dt * 90;
          p.rot += dt * 7;
        }
        if (p.kind === 'spark') p.vy += dt * 420;
      });
      G.particles = G.particles.filter(function (p) { return p.life < p.maxLife; });
    }

    function updateRespawns(dt) {
      track.segments.forEach(function (seg) {
        seg.items.forEach(function (it) {
          if (it.taken) {
            it.respawn -= dt;
            if (it.respawn <= 0) it.taken = false;
          }
        });
      });
    }

    // Main simulation step. Input one-shots are consumed here so the
    // renderer stays purely presentational.
    G.update = function (dt) {
      G.time += dt;
      if (G.banner.t > 0) G.banner.t -= dt;
      G.shake = Math.max(0, G.shake - dt * 3.2);
      updateParticles(dt);

      if (NK.input.take('KeyM')) NK.audio.toggleMute();

      if (G.state === 'menu') {
        if (NK.input.take('Enter') || NK.input.take('Space')) G.startCountdown();
        NK.input.takeClick();
        return;
      }
      if (G.state === 'paused') {
        if (NK.input.take('KeyP') || NK.input.take('Escape') || NK.input.take('Enter'))
          G.state = 'racing';
        if (NK.input.take('KeyR')) G.startCountdown();
        NK.input.takeClick();
        return;
      }
      if (G.state === 'countdown') {
        G.countT -= dt;
        var stage = Math.ceil(G.countT - 0.6);
        if (stage !== G.countStage && stage >= 0) {
          G.countStage = stage;
          NK.audio.countBeep(stage === 0);
        }
        // Revving on the grid: throttle builds a launch bonus.
        if (NK.input.throttle()) G.player.speed = Math.min(900, G.player.speed + 2400 * dt);
        else G.player.speed = Math.max(0, G.player.speed - 1600 * dt);
        if (G.countT <= 0) {
          G.state = 'racing';
          G.raceTime = 0;
          G.lapStart = 0;
          var rocket = NK.input.throttle() && G.player.speed > 500;
          G.player.speed = rocket ? 2600 : 400;
          if (rocket) {
            G.player.boostT = 1.1;
            showBanner('ROCKET START!', '', '#2eff7a', 1.4);
          } else {
            showBanner('GO!', '', '#2eff7a', 1.0);
          }
        }
        updateStandings();
        return;
      }
      if (G.state === 'finished') {
        // Victory cruise: karts roll on while confetti falls.
        G.player.speed = Math.max(3200, G.player.speed - 2600 * dt);
        G.player.dist += G.player.speed * dt;
        G.player.progress = G.player.dist - startZ;
        G.racers.forEach(function (r) {
          if (!r.isPlayer) r.dist += Math.max(3000, r.speed - 2000 * dt) * dt;
        });
        if (NK.input.take('KeyR') || NK.input.take('Enter')) G.startCountdown();
        return;
      }
      // Racing.
      if (NK.input.take('KeyP') || NK.input.take('Escape')) { G.state = 'paused'; return; }
      if (NK.input.take('KeyR')) { G.startCountdown(); return; }
      if (NK.input.take('Space')) G.useItem();
      G.raceTime += dt;
      updatePlayer(dt);
      if (G.state === 'racing') updateAI(dt);
      updateRespawns(dt);
      updateStandings();
      // Parallax scroll follows the bend under the kart.
      var seg = playerSegment();
      var pct = G.player.speed / NK.MAX_SPEED;
      G.skyOffset += seg.curve * pct * dt * 0.6;
      G.hillOffset += seg.curve * pct * dt * 2.2;
      G.cityOffset += seg.curve * pct * dt * 5.0;
    };

    G.resetRace();
    return G;
  };
})();
