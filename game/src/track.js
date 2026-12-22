/*
 * track.js - builds the Sunset Bay circuit as a list of road segments.
 * Each segment carries its curve, elevation, roadside sprites, item
 * boxes and boost pads. The same segment list is integrated into a
 * closed outline used by the HUD minimap.
 */
(function () {
  'use strict';
  var NK = window.NK;

  var BILLBOARDS = ['NEON COAST', 'TURBO!', 'KART GP', 'SUNSET BAY',
    'DRIFT KING', 'NITRO+', 'PALM BEACH', 'GO GO GO'];

  function lastY(segments) {
    return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
  }

  function addSegment(segments, curve, y) {
    var n = segments.length;
    segments.push({
      index: n,
      curve: curve,
      p1: { world: { x: 0, y: lastY(segments), z: n * NK.SEG_LEN },
            camera: {}, screen: {} },
      p2: { world: { x: 0, y: y, z: (n + 1) * NK.SEG_LEN },
            camera: {}, screen: {} },
      sprites: [],
      cars: [],
      items: [],
      boostPad: 0,        // 0 = none, otherwise the lane x of the pad
      fog: 0,
      clip: 0,
      looped: false,
      checkered: false
    });
  }

  function addRoad(segments, enter, hold, leave, curve, dy) {
    var startY = lastY(segments);
    var endY = startY + dy * NK.SEG_LEN;
    var total = enter + hold + leave;
    var n;
    for (n = 0; n < enter; n++)
      addSegment(segments, NK.easeIn(0, curve, n / enter),
        NK.easeInOut(startY, endY, n / total));
    for (n = 0; n < hold; n++)
      addSegment(segments, curve,
        NK.easeInOut(startY, endY, (enter + n) / total));
    for (n = 0; n < leave; n++)
      addSegment(segments, NK.easeInOut(curve, 0, n / leave),
        NK.easeInOut(startY, endY, (enter + hold + n) / total));
  }

  function addStraight(segments, n) { addRoad(segments, n, n, n, 0, 0); }
  function addHill(segments, n, dy) { addRoad(segments, n, n, n, 0, dy); }
  function addCurve(segments, n, curve, dy) { addRoad(segments, n, n, n, curve, dy); }
  function addSCurves(segments) {
    addRoad(segments, 22, 22, 22, -2, 6);
    addRoad(segments, 22, 22, 22, 3, -4);
    addRoad(segments, 22, 22, 22, -4, 2);
    addRoad(segments, 22, 22, 22, 2, -4);
  }

  function buildSegments() {
    var s = [];
    addStraight(s, 16);            // start/finish straight (line at seg 34)
    addCurve(s, 30, 2, 10);        // gentle right, climbing past the palms
    addStraight(s, 14);
    addCurve(s, 34, -4, -14);      // fast left sweeper down to the sea wall
    addSCurves(s);                 // S-curves through the billboard canyon
    addHill(s, 26, 22);            // blind crest
    addCurve(s, 30, 5, -10);       // tight right hairpin approach
    addCurve(s, 26, 3, 4);
    addStraight(s, 18);            // boost straight along the marina
    addCurve(s, 36, -3, 16);       // long left climb to the lighthouse hill
    addHill(s, 20, -24);           // plunging drop
    addCurve(s, 28, 4, 0);         // right kink between the neon signs
    addSCurves(s);
    addCurve(s, 30, -5, 8);        // final hairpin
    addCurve(s, 24, 2, -8);
    addStraight(s, 20);            // run to the line
    // The closing segments must land back at y = 0 for a seamless loop.
    var drift = lastY(s);
    if (drift !== 0) {
      var fix = 30;
      for (var i = 0; i < fix; i++)
        addSegment(s, 0, NK.easeInOut(drift, 0, (i + 1) / fix));
    }
    return s;
  }

  function decorate(segments, rng) {
    var n = segments.length;
    var i, seg;
    for (i = 0; i < n; i++) {
      seg = segments[i];
      // Alternating palm / lamp rhythm keeps the roadside readable at speed.
      if (i % 6 === 0) seg.sprites.push({ type: 'palm', offset: -2.5 - rng() * 0.7, v: rng() });
      if (i % 6 === 3) seg.sprites.push({ type: 'palm', offset: 2.5 + rng() * 0.7, v: rng() });
      if (i % 9 === 4) seg.sprites.push({ type: 'lamp', offset: -1.55, v: rng() });
      if (i % 9 === 0 && i > 0) seg.sprites.push({ type: 'lamp', offset: 1.55, v: rng() });
      if (i % 46 === 20) {
        var side = (i / 46) % 2 === 0 ? 1 : -1;
        seg.sprites.push({ type: 'billboard', offset: side * 3.1, v: rng(),
          text: BILLBOARDS[((i / 46) | 0) % BILLBOARDS.length] });
      }
      if (i % 34 === 12) seg.sprites.push({ type: 'flags', offset: -1.9, v: rng() });
      if (i % 34 === 29) seg.sprites.push({ type: 'flags', offset: 1.9, v: rng() });
      if (i % 57 === 40) seg.sprites.push({ type: 'rock', offset: -3.4 - rng(), v: rng() });
      if (i % 63 === 8) seg.sprites.push({ type: 'house', offset: 4.2 + rng(), v: rng() });
      if (Math.abs(seg.curve) >= 4 && i % 5 === 0)
        seg.sprites.push({ type: 'chevron', offset: (seg.curve > 0 ? 1.7 : -1.7), v: seg.curve });
    }
    // Start gantry + checkered line.
    segments[NK.START_SEG].sprites.push({ type: 'gantry', offset: 0, v: 0 });
    segments[NK.START_SEG].checkered = true;
    segments[NK.START_SEG + 1].checkered = true;
    // Item box rows: three boxes across the road, roughly every 52 segments.
    for (i = 90; i < n; i += 52) {
      [-0.55, 0, 0.55].forEach(function (x) {
        segments[i].items.push({ x: x, taken: false, respawn: 0, phase: rng() * 6.28 });
      });
    }
    // Boost pads on straights and corner exits, alternating lanes.
    var lanes = [-0.5, 0.5, 0, -0.5, 0.5];
    for (i = 130, varPad = 0; i < n; i += 118, varPad++)
      for (var j = 0; j < 3; j++)
        segments[(i + j) % n].boostPad = lanes[varPad % lanes.length];
    var varPad;
  }

  // Integrate curve headings into a closed 2D outline for the minimap.
  function buildOutline(segments) {
    var pts = [], heading = 0, x = 0, y = 0, i;
    for (i = 0; i < segments.length; i++) {
      heading += segments[i].curve * 0.0078;
      x += Math.sin(heading);
      y -= Math.cos(heading);
      if (i % 3 === 0) pts.push({ x: x, y: y, seg: i });
    }
    // Remove the closure drift so the loop joins up cleanly.
    var dx = x, dy = y;
    for (i = 0; i < pts.length; i++) {
      var t = i / pts.length;
      pts[i].x -= dx * t;
      pts[i].y -= dy * t;
    }
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    pts.forEach(function (p) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    });
    return { pts: pts, minX: minX, maxX: maxX, minY: minY, maxY: maxY };
  }

  NK.buildTrack = function (seed) {
    var rng = NK.makeRng(seed || 20261223);
    var segments = buildSegments();
    decorate(segments, rng);
    return {
      segments: segments,
      length: segments.length * NK.SEG_LEN,
      outline: buildOutline(segments)
    };
  };

  NK.findSegment = function (segments, z) {
    var n = segments.length;
    var idx = Math.floor(z / NK.SEG_LEN) % n;
    if (idx < 0) idx += n;
    return segments[idx];
  };
})();
