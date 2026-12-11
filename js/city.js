/* Your city, in pixel art: a 128×128 grid drawn pixel by pixel, clipped to a circle and scaled up crisply.
   An empty desert grows into a Dubai-style skyline over 40 levels as your vocabulary grows; from 600 words
   the skyscrapers go up under cranes. Everything moves gently at 8 frames a second (still if the system
   asks for reduced motion). CITY.render() returns a <canvas>; the animator below draws every city on the page. */
(function () {
  'use strict';
  var S = 128, CX = 63.5, CY = 63.5, RAD = 62, G = 92;   // grid, circle, ground line
  var FLUENT = 5000;

  // ── palette ──
  var K = {
    skyDay: ['#69bdee', '#7cc6f0', '#8fd0f3', '#a3daf6', '#b8e4f8', '#cdeefa', '#e0f5fb'],
    skyDusk: ['#3b3f86', '#5a4f99', '#85609f', '#b46f9a', '#de8590', '#f4a37f', '#fbc58a'],
    sun: '#ffe58a', sunCore: '#fff7cf', sunDusk: '#ff9b52', sunDuskCore: '#ffd08a',
    cloud: '#ffffff', cloudShade: '#dceefa', cloudDusk: '#f6b5a8', cloudDuskShade: '#d68b9b',
    duneFar: '#efcf8f', duneFarShade: '#e2bc79',
    sand: '#f5dca0', sandMid: '#ecca86', sandDark: '#d6ad69', sandLight: '#fbeac0',
    water: ['#2f7fb8', '#3b8fc6', '#4c9fd3', '#5fb0dd'], waterHi: '#bfe7f8', waterFoam: '#ffffff',
    trunk: '#8a5a33', trunkLight: '#ab7642', leaf: '#3c9a4e', leafDark: '#2b7a3c', leafLight: '#71c46a', coconut: '#5b3a1e',
    camel: '#c98f55', camelDark: '#a3693a', camelLight: '#dcab73',
    tent: '#7b4a2e', tentDark: '#5a321d', tentStripe: '#e0b97c',
    stone: ['#f8e9c6', '#efd8a9', '#d9ba82', '#a9844e'],   // light, base, shade, line
    glass: ['#b4d2f0', '#7fa8d8', '#5a7fae', '#3a5578'],
    steel: ['#d2d9e3', '#a2adbd', '#77839a', '#4c566b'],
    teal:  ['#a9e2dc', '#6cbfb7', '#4a9690', '#2f6763'],
    gold:  ['#fbe7a6', '#e9c46a', '#c49a3e', '#8d6a25'],
    winDay: '#e4f0fb', winDark: '#3f4b69', lit: '#ffd76a', litWarm: '#ffb54f',
    crane: '#f2b134', craneDark: '#c98a1c', cable: '#4c566b',
    road: '#8d8a87', roadLine: '#f2efe8', walk: '#d9cdb8',
    green: '#5aa653', greenDark: '#3f8340',
    white: '#ffffff', red: '#e5534b', ink: '#2b2f3d', dome: '#e9c46a', domeShade: '#c49a3e'
  };

  // ── helpers ──
  function hash(a, b) { var h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return Math.abs(h ^ (h >> 16)); }
  function hexToRgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgbToHex(c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function mix(a, b, f) { var x = hexToRgb(a), y = hexToRgb(b); return rgbToHex([0, 1, 2].map(function (i) { return x[i] + (y[i] - x[i]) * f; })); }

  function Painter(ctx, dusk, t) {
    this.ctx = ctx; this.dusk = dusk; this.t = t;
  }
  Painter.prototype = {
    // buildings and ground take a dusky tint at golden hour
    c: function (col, keep) { return this.dusk && !keep ? mix(col, '#4a3a6b', 0.32) : col; },
    px: function (x, y, col, keep) { this.ctx.fillStyle = this.c(col, keep); this.ctx.fillRect(Math.round(x), Math.round(y), 1, 1); },
    rect: function (x, y, w, h, col, keep) { if (w <= 0 || h <= 0) return; this.ctx.fillStyle = this.c(col, keep); this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
    disc: function (cx, cy, r, col, keep, half) {
      for (var y = -r; y <= (half ? 0 : r); y++) for (var x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.8) this.px(cx + x, cy + y, col, keep);
    },
    line: function (x0, y0, x1, y1, col, keep) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
      for (;;) { this.px(x0, y0, col, keep); if (x0 === x1 && y0 === y1) break; var e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
    },
    sprite: function (x, y, rows, map, flip) {
      for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) {
        var ch = rows[j][flip ? rows[j].length - 1 - i : i];
        if (map[ch]) this.px(x + i, y + j, map[ch]);
      }
    }
  };

  // a tower: lit left edge, shaded right third, outlined, with a window grid
  function tower(P, x, w, h, pal, o) {
    o = o || {};
    var top = G - h, sh = Math.max(1, Math.round(w / 3));
    P.rect(x, top, w, h, pal[1]);
    P.rect(x, top, 1, h, pal[0]);
    P.rect(x + w - sh, top, sh, h, pal[2]);
    P.rect(x + w - 1, top, 1, h, pal[3]);
    P.rect(x, top, w, 1, pal[3]);
    var stepY = o.floors || 3, stepX = o.cols || 2;
    for (var yy = top + 2; yy < G - 1; yy += stepY) {
      for (var xx = x + 1; xx < x + w - 1; xx += stepX) {
        var k = hash(xx * 7 + 3, yy * 13 + x) % 100;
        if (P.dusk) {
          var on = k < 46;
          if (k < 6) on = ((P.t >> 3) + k) % 4 !== 0; // a few windows switch on and off
          P.px(xx, yy, on ? (k % 3 ? K.lit : K.litWarm) : K.winDark, on);
        } else if (k < (o.glassy ? 55 : 30)) {
          P.px(xx, yy, xx >= x + w - sh ? pal[3] : K.winDay);
        }
      }
    }
    if (o.band) for (var by = top + o.band; by < G - 3; by += o.band) P.rect(x, by, w, 1, pal[0]);
  }
  function spire(P, cx, top, len) {
    P.rect(cx, top - len, 1, len, K.steel[3]);
    P.px(cx, top - len - 1, P.dusk && (P.t >> 2) % 2 ? K.red : K.steel[2], true);
  }
  // a construction stage: the finished part, a bare steel frame on top, and a crane
  function building(P, x, w, h, pct, draw) {
    if (pct >= 1) { draw(h); return; }
    var done = Math.max(2, Math.round(h * pct)), frame = Math.min(6, Math.round(h * 0.15));
    draw(done);
    var ft = G - done - frame;
    for (var yy = ft; yy < G - done; yy += 2) P.rect(x, yy, w, 1, K.steel[3]);
    for (var xx = x; xx < x + w; xx += 3) P.rect(xx, ft, 1, frame, K.steel[2]);
    crane(P, x + Math.round(w / 2), ft - 1, Math.round(w / 2) + 7);
  }
  function crane(P, mx, ytop, mastH) {
    var t = P.t, top = ytop - mastH;
    for (var y = top; y <= ytop; y++) { P.px(mx, y, y % 2 ? K.crane : K.craneDark, true); P.px(mx + 1, y, y % 2 ? K.craneDark : K.crane, true); }
    // the jib slews slowly: its visible length changes as it turns
    var a = Math.sin(t / 22), L = Math.round(12 * a), R = Math.round(-5 * a);
    P.line(mx, top, mx + L, top, K.crane, true);
    P.line(mx + 1, top, mx + 1 + R, top, K.craneDark, true);
    if (R) P.rect(mx + 1 + R - (R > 0 ? 1 : 0), top, 2, 2, K.steel[3]);
    P.rect(mx, top - 2, 2, 2, K.craneDark);
    var drop = 6 + Math.round(3 * Math.sin(t / 9));
    if (L) { P.rect(mx + L, top + 1, 1, drop, K.cable, true); P.rect(mx + L - 1, top + 1 + drop, 2, 1, K.steel[3], true); }
  }

  function palm(P, x, yb, h, phase) {
    var lean = phase % 2 ? -1 : 1, tx = x, ty = yb - h;
    for (var i = 0; i < h; i++) {
      var off = Math.round(lean * (i * i) / (h * 5));
      P.px(x + off, yb - i, (i >> 1) % 2 ? K.trunk : K.trunkLight);
      P.px(x + off + 1, yb - i, K.trunk);
      tx = x + off; ty = yb - i;
    }
    var f = ((P.t >> 2) + phase) % 4 < 2 ? 0 : 1;     // fronds sway one pixel
    var fronds = [
      [[-1, 0], [-2, 0], [-3, 0], [-4, 1], [-5, 1], [-6, 2], [-7, 3 + f]],
      [[2, 0], [3, 0], [4, 0], [5, 1], [6, 1], [7, 2], [8, 3 + f]],
      [[-1, -1], [-2, -2], [-3, -2], [-4, -2 + f], [-5, -1 + f]],
      [[2, -1], [3, -2], [4, -2], [5, -2 + f], [6, -1 + f]],
      [[0, -1], [0, -2], [1, -3], [1, -2 - f]],
      [[-1, 1], [-2, 2], [-3, 3 + f]],
      [[2, 1], [3, 2], [4, 3 + f]]
    ];
    fronds.forEach(function (fr, n) {
      fr.forEach(function (p, j) { P.px(tx + p[0] + (j > 2 ? f * (p[0] < 0 ? -0 : 0) : 0), ty + p[1], j === fr.length - 1 ? K.leafLight : (n % 2 ? K.leafDark : K.leaf)); });
    });
    P.px(tx, ty + 1, K.coconut); P.px(tx + 1, ty + 1, K.coconut);
  }

  var CAMEL = [
    '...........hh.',
    '..........hhhe',
    '....bb....hh..',
    '...bbbb...h...',
    '..bbbbbb.hh...',
    '.bbbbbbbbhh...',
    'tbBbbbbbbb....',
    '.BBBBBBBB.....',
    '..l.l...l.l...',
    '..l.l...l.l...',
    '..L.L...L.L...'
  ];
  var CAMEL2 = CAMEL.slice(0, 8).concat(['..l..l..l.l...', '..l..l..l..l..', '..L..L..L..L..']);

  // ── what can be in the city (same thresholds as before) ──
  var EL = [
    { id: 'palm', at: 3, name: 'a first palm tree', z: 60, draw: function (P) { palm(P, 37, 116, 22, 0); } },
    { id: 'camel', at: 6, name: 'a camel', z: 61, draw: function (P) {
        var walk = (P.t >> 2) % 2, sp = walk ? CAMEL2 : CAMEL;
        P.sprite(42, 105, sp, { h: K.camel, b: K.camel, B: K.camelDark, l: K.camelDark, L: K.ink, e: K.ink, t: K.camelDark });
      } },
    { id: 'tent', at: 10, name: 'a Bedouin tent', z: 58, draw: function (P) {
        // a low black-goat-hair tent with two peaks, guy ropes and an open front
        var cx = 92;
        [[-6, 0], [5, 0]].forEach(function (pk) { P.px(cx + pk[0], 105, K.tentDark); P.rect(cx + pk[0] - 1, 106, 3, 1, K.tent); });
        for (var i = 0; i < 6; i++) { var w = 16 + i * 2; P.rect(cx - w / 2, 107 + i, w, 1, i === 2 ? K.tentStripe : (i > 3 ? K.tentDark : K.tent)); }
        P.rect(cx - 2, 109, 4, 4, K.ink); P.px(cx - 3, 110, K.tentDark); P.px(cx + 2, 110, K.tentDark);
        P.line(cx - 8, 107, cx - 12, 112, K.trunk); P.line(cx + 8, 107, cx + 12, 112, K.trunk);
      } },
    { id: 'falcon', at: 15, name: 'a falcon overhead', z: 90, sky: true, draw: function (P) {
        var x = (P.t * 0.6) % 150 - 12, y = 30 + Math.round(3 * Math.sin(P.t / 12)), up = (P.t >> 1) % 2;
        P.px(x, y, K.ink, true); P.px(x - 1, y - up, K.ink, true); P.px(x + 1, y - up, K.ink, true); P.px(x - 2, y - up, K.ink, true); P.px(x + 2, y - up, K.ink, true);
      } },
    { id: 'oasis', at: 20, name: 'an oasis', z: 55, draw: function (P) {
        for (var y = 0; y < 5; y++) { var w = [10, 14, 16, 14, 10][y]; P.rect(64 - w / 2, 114 + y, w, 1, y === 0 ? K.water[3] : K.water[1 + (y > 2 ? 0 : 1)]); }
        P.px(60 + ((P.t >> 2) % 6), 116, K.waterHi, true);
        [[56, 116], [57, 115], [71, 115], [72, 116]].forEach(function (p) { P.rect(p[0], p[1] - 3, 1, 3, K.greenDark); P.px(p[0], p[1] - 4, K.green); });
      } },
    { id: 'grove', at: 28, name: 'a palm grove', z: 57, draw: function (P) { palm(P, 28, 110, 15, 1); palm(P, 23, 106, 10, 2); palm(P, 104, 112, 13, 3); } },
    { id: 'fire', at: 36, name: 'a campfire', z: 62, draw: function (P) {
        P.rect(77, 120, 6, 1, K.trunk); P.px(78, 119, K.trunkLight); P.px(81, 119, K.trunkLight);
        var f = P.t % 3;
        P.rect(78, 117 - f % 2, 4, 2, '#ff9b2f', true); P.rect(79, 115 - f, 2, 3, '#ffd34f', true); P.px(79 + (f === 1), 114 - f, '#fff1a8', true);
      } },
    { id: 'windtower', at: 45, name: 'a wind-tower house', z: 40, draw: function (P) {
        P.rect(55, 84, 11, 8, K.stone[1]); P.rect(55, 84, 1, 8, K.stone[0]); P.rect(62, 84, 4, 8, K.stone[2]); P.rect(55, 83, 11, 1, K.stone[3]);
        P.rect(57, 76, 4, 7, K.stone[1]); P.rect(60, 76, 1, 7, K.stone[2]); P.rect(56, 75, 6, 1, K.stone[3]);
        P.px(58, 78, K.stone[3]); P.px(58, 80, K.stone[3]); P.px(59, 78, K.stone[3]); P.px(59, 80, K.stone[3]);
        P.rect(59, 88, 2, 4, K.tentDark); P.px(57, 86, K.winDark); P.px(64, 86, K.winDark);
      } },
    { id: 'well', at: 55, name: 'a well', z: 59, draw: function (P) {
        P.rect(48, 117, 6, 4, K.stone[2]); P.rect(48, 117, 6, 1, K.stone[0]); P.rect(48, 113, 1, 4, K.trunk); P.rect(53, 113, 1, 4, K.trunk); P.rect(48, 112, 6, 1, K.trunkLight);
        P.rect(51, 113, 1, 2 + (P.t >> 3) % 2, K.cable);
      } },
    { id: 'creek', at: 70, name: 'the creek', z: 30, draw: null },
    { id: 'dhow', at: 85, name: 'a dhow on the creek', z: 35, draw: function (P) {
        var b = (P.t >> 3) % 2, x = 68;
        P.rect(x, 104 + b, 10, 1, K.trunk); P.rect(x + 1, 105 + b, 8, 1, K.coconut); P.px(x - 1, 103 + b, K.trunk); P.px(x + 10, 103 + b, K.trunk);
        P.rect(x + 5, 97 + b, 1, 7, K.coconut);
        for (var i = 0; i < 6; i++) P.rect(x + 6, 97 + b + i, Math.max(1, 5 - i), 1, i % 2 ? '#efe3c8' : '#fbf3de');
      } },
    { id: 'fort', at: 100, name: 'an old fort', z: 41, draw: function (P) {
        P.rect(12, 83, 15, 9, K.stone[1]); P.rect(23, 83, 4, 9, K.stone[2]);
        for (var x = 12; x < 27; x += 2) P.px(x, 82, K.stone[1]);
        P.rect(11, 78, 5, 14, K.stone[0]); P.rect(14, 78, 2, 14, K.stone[2]);
        for (x = 11; x < 16; x += 2) P.px(x, 77, K.stone[0]);
        P.rect(18, 88, 3, 4, K.tentDark); P.px(19, 87, K.tentDark); P.px(13, 81, K.winDark);
      } },
    { id: 'mosque', at: 130, name: 'a mosque', z: 42, draw: function (P) {
        P.rect(84, 85, 15, 7, K.stone[0]); P.rect(95, 85, 4, 7, K.stone[1]); P.rect(84, 84, 15, 1, K.stone[2]);
        P.disc(91, 84, 5, K.dome, false, true); P.rect(93, 80, 3, 4, K.domeShade); P.rect(91, 77, 1, 2, K.gold[3]); P.px(92, 77, K.gold[3]);
        P.rect(101, 70, 2, 22, K.stone[0]); P.px(102, 70, K.stone[2]); P.rect(100, 75, 4, 1, K.stone[2]); P.px(101, 69, K.dome); P.px(101, 68, K.gold[3]);
        P.rect(88, 88, 2, 4, K.tentDark); P.rect(93, 88, 2, 4, K.tentDark);
        if (P.dusk) { P.px(101, 74, K.lit, true); P.px(89, 87, K.lit, true); }
      } },
    { id: 'souk', at: 170, name: 'a souk', z: 43, draw: function (P) {
        P.rect(30, 86, 20, 6, K.stone[1]); P.rect(30, 85, 20, 1, K.stone[3]);
        for (var x = 31; x < 49; x += 4) { P.rect(x, 89, 2, 3, K.tentDark); P.px(x, 88, K.stone[2]); }
        for (x = 30; x < 50; x++) P.px(x, 86, ['#e5534b', '#f2efe8', '#2f9e9a', '#f2efe8'][(x >> 1) % 4]);
      } },
    { id: 'dates', at: 220, name: 'date palms by the water', z: 56, draw: function (P) { palm(P, 16, 97, 13, 1); palm(P, 111, 97, 13, 0); } },
    { id: 'boulevard', at: 280, name: 'a boulevard with trees', z: 32, draw: null },
    { id: 'lamps', at: 350, name: 'street lamps', z: 33, draw: function (P) {
        for (var x = 14; x < 118; x += 16) { P.rect(x, 90, 1, 6, K.steel[3]); P.px(x + 1, 90, P.dusk ? K.lit : K.steel[2], P.dusk); }
      } },
    { id: 'apartments', at: 430, name: 'the first apartment blocks', z: 20, draw: function (P) {
        tower(P, 34, 9, 18, K.stone, { floors: 3 }); tower(P, 70, 8, 22, K.stone, { floors: 3 });
      } },
    { id: 'hotel', at: 510, name: 'a hotel', z: 21, draw: function (P) {
        tower(P, 104, 10, 28, K.teal, { floors: 3, band: 9 }); P.rect(106, 63, 6, 1, K.teal[3]); P.rect(108, 61, 2, 2, K.teal[2]);
      } },
    { id: 'cranes', at: 600, name: 'cranes: the first skyscraper is going up', z: 0, draw: null },
    { id: 'office', from: 600, at: 900, name: 'a glass office tower', z: 18, draw: function (P, pct) {
        building(P, 22, 8, 38, pct, function (h) { tower(P, 22, 8, h, K.glass, { glassy: true }); });
      } },
    { id: 'yacht', at: 1050, name: 'a yacht', z: 36, draw: function (P) {
        var b = ((P.t >> 3) + 1) % 2, x = 22;
        P.rect(x, 104 + b, 12, 2, K.white, true); P.rect(x + 2, 106 + b, 9, 1, K.steel[1]); P.rect(x + 3, 102 + b, 6, 2, K.white, true); P.rect(x + 4, 103 + b, 4, 1, K.glass[2]);
        P.px(x + 6, 101 + b, K.steel[2]);
      } },
    { id: 'marinaA', from: 900, at: 1200, name: 'the first marina tower', z: 16, draw: function (P, pct) {
        building(P, 46, 7, 44, pct, function (h) { tower(P, 46, 7, h, K.steel, { band: 6 }); });
      } },
    { id: 'metro', at: 1300, name: 'the metro', z: 34, draw: function (P) {
        P.rect(8, 87, 112, 1, K.steel[3]);
        for (var x = 14; x < 120; x += 14) P.rect(x, 88, 1, 4, K.steel[2]);
        var tx = Math.round(((P.t * 1.2) % 170) - 30);
        P.rect(tx, 84, 14, 3, K.white, true); P.rect(tx, 85, 14, 1, '#d9534f', true); P.rect(tx + 13, 84, 1, 2, K.glass[2], true);
        for (var w = tx + 1; w < tx + 13; w += 3) P.px(w, 84, P.dusk ? K.lit : K.glass[1], P.dusk);
      } },
    { id: 'marinaB', from: 1150, at: 1400, name: 'a second marina tower', z: 15, draw: function (P, pct) {
        building(P, 78, 7, 48, pct, function (h) { tower(P, 78, 7, h, K.glass, { glassy: true, band: 8 }); });
      } },
    { id: 'marinaC', from: 1350, at: 1600, name: 'a third marina tower', z: 17, draw: function (P, pct) {
        building(P, 112, 7, 34, pct, function (h) { tower(P, 112, 7, h, K.steel, {}); });
      } },
    { id: 'mall', at: 1800, name: 'a shopping mall', z: 25, draw: function (P) {
        P.rect(52, 84, 26, 8, K.glass[1]); P.rect(52, 84, 26, 1, K.white); P.rect(70, 84, 8, 8, K.glass[2]);
        for (var x = 53; x < 77; x += 3) P.rect(x, 86, 2, 4, P.dusk ? K.lit : K.glass[0], P.dusk);
        P.rect(63, 82, 4, 2, K.glass[2]);
      } },
    { id: 'twist', from: 1650, at: 2100, name: 'a twisting tower', z: 12, draw: function (P, pct) {
        building(P, 94, 7, 56, pct, function (h) {
          tower(P, 94, 7, h, K.teal, { floors: 2 });
          for (var y = G - h; y < G; y += 4) { var s = [0, 1, 2, 1][((y - G) / 4 | 0) & 3]; P.rect(94 + s, y, 1, 4, K.teal[0]); }
        });
      } },
    { id: 'island', at: 2300, name: 'a palm-shaped island', z: 37, draw: function (P) {
        P.rect(90, 104, 18, 1, K.sandMid); P.rect(98, 101, 2, 6, K.sandMid);
        [[-7, -1], [-5, -2], [7, -1], [5, -2], [-6, 1], [6, 1]].forEach(function (d) { P.line(99, 104, 99 + d[0], 104 + d[1], K.green); });
        P.px(99, 103, K.greenDark);
      } },
    { id: 'clusterA', from: 2100, at: 2500, name: 'a skyscraper', z: 10, draw: function (P, pct) {
        building(P, 8, 8, 40, pct, function (h) { tower(P, 8, 8, h, K.steel, { band: 5 }); spire(P, 11, G - h, 4); });
      } },
    { id: 'heli', at: 2650, name: 'a helicopter', z: 91, sky: true, draw: function (P) {
        var x = 30 + Math.round(4 * Math.sin(P.t / 30)), y = 40 + Math.round(Math.sin(P.t / 7));
        P.rect(x, y, 4, 2, K.red, true); P.rect(x + 4, y, 4, 1, K.red, true); P.px(x + 1, y, K.glass[0], true);
        P.rect(x - 2 + (P.t % 2) * 2, y - 1, 6, 1, K.ink, true); P.rect(x, y + 2, 5, 1, K.ink, true);
      } },
    { id: 'clusterB', from: 2350, at: 2800, name: 'a tall glass skyscraper', z: 9, draw: function (P, pct) {
        building(P, 85, 8, 62, pct, function (h) { tower(P, 85, 8, h, K.glass, { glassy: true }); P.rect(86, G - h - 3, 6, 3, K.glass[2]); spire(P, 89, G - h - 3, 5); });
      } },
    { id: 'wheel', at: 2950, name: 'an observation wheel', z: 22, draw: function (P) {
        var cx = 25, cy = 72, r = 11, a0 = P.t / 40;
        for (var a = 0; a < 64; a++) { var q = a / 64 * Math.PI * 2; P.px(cx + Math.round(Math.cos(q) * r), cy + Math.round(Math.sin(q) * r), K.white, true); }
        for (var s = 0; s < 8; s++) {
          var q2 = a0 + s * Math.PI / 4, ex = cx + Math.cos(q2) * r, ey = cy + Math.sin(q2) * r;
          P.line(cx, cy, ex, ey, K.steel[1]);
          P.rect(Math.round(ex) - 1, Math.round(ey), 2, 2, ['#e5534b', '#2f9e9a', '#e9c46a', '#7fa8d8'][s % 4], true);
        }
        P.line(cx, cy, cx - 6, G - 1, K.steel[3]); P.line(cx, cy, cx + 6, G - 1, K.steel[3]);
      } },
    { id: 'clusterC', from: 2700, at: 3100, name: 'a third skyscraper', z: 11, draw: function (P, pct) {
        building(P, 39, 7, 54, pct, function (h) { tower(P, 39, 7, h, K.gold, { floors: 3, band: 10 }); P.rect(40, G - h - 2, 5, 2, K.gold[2]); });
      } },
    { id: 'plane', at: 3300, name: 'planes in the sky', z: 92, sky: true, draw: function (P) {
        var x = Math.round((P.t * 0.9) % 180) - 25, y = 22;
        P.rect(x, y, 7, 1, K.white, true); P.px(x + 7, y, K.steel[1], true); P.rect(x + 3, y - 1, 2, 1, K.white, true); P.rect(x + 2, y + 1, 3, 1, K.steel[1], true); P.px(x, y - 1, K.white, true);
        if ((P.t >> 2) % 2) P.px(x + 4, y + 1, K.red, true);
        for (var i = 1; i < 10; i += 2) P.px(x - i - 1, y, '#ffffff', true);
      } },
    { id: 'fountain', at: 3600, name: 'the dancing fountain', z: 38, draw: function (P) {
        for (var i = 0; i < 7; i++) {
          var h = 3 + Math.round(4 + 4 * Math.sin(P.t / 3 + i * 0.9));
          P.rect(50 + i * 2, 101 - h, 1, h, P.dusk ? (i % 2 ? '#ffe9a8' : '#d9f4ff') : '#e9f8ff', true);
          P.px(50 + i * 2, 100 - h, K.white, true);
        }
      } },
    { id: 'halfway', at: 3800, name: 'the tallest tower reaches halfway', z: 0, draw: null },
    { id: 'golden', at: 4300, name: 'golden hour over the city', z: 0, draw: null },
    { id: 'tallest', from: 3000, at: 4600, name: 'the tallest tower', z: 5, draw: function (P, pct) {
        var full = 78;
        building(P, 60, 9, full, pct, function (h) {
          // stepped, tapering silver tower
          var steps = [[60, 9, 0.30], [61, 7, 0.26], [62, 5, 0.22], [63, 3, 0.14], [63.5, 2, 0.08]], y = G, used = 0;
          steps.forEach(function (s) {
            var sh = Math.round(full * s[2]); if (used >= h) return; sh = Math.min(sh, h - used);
            var top = y - sh;
            P.rect(Math.floor(s[0]), top, s[1], sh, K.steel[1]); P.rect(Math.floor(s[0]), top, 1, sh, K.steel[0]);
            P.rect(Math.floor(s[0]) + s[1] - Math.max(1, s[1] / 3 | 0), top, Math.max(1, s[1] / 3 | 0), sh, K.steel[2]);
            for (var yy = top + 1; yy < y - 1; yy += 2) for (var xx = Math.floor(s[0]) + 1; xx < Math.floor(s[0]) + s[1] - 1; xx += 2) {
              var k = hash(xx, yy) % 10;
              if (P.dusk ? k < 5 : k < 2) P.px(xx, yy, P.dusk ? K.lit : K.winDay, P.dusk);
            }
            y = top; used += sh;
          });
          if (h >= full) spire(P, 64, y, 7);
        });
      } },
    { id: 'fireworks', at: FLUENT, name: 'fireworks: you’re fluent!', z: 95, sky: true, draw: function (P) {
        [[34, 30, 0], [92, 22, 9], [70, 40, 17]].forEach(function (b) {
          var f = (P.t + b[2]) % 26; if (f > 12) return;
          var r = Math.min(8, f), col = ['#ffd76a', '#ff8fb1', '#8fe3ff'][b[2] % 3];
          if (f < 3) { P.px(b[0], b[1] + 10 - f * 3, '#fff3c4', true); return; }
          for (var a = 0; a < 12; a++) {
            var q = a / 12 * Math.PI * 2;
            if (f < 10 || a % 2) P.px(b[0] + Math.round(Math.cos(q) * r), b[1] + Math.round(Math.sin(q) * r * 0.9), col, true);
            if (r > 3) P.px(b[0] + Math.round(Math.cos(q) * (r - 3)), b[1] + Math.round(Math.sin(q) * (r - 3) * 0.9), '#fff3c4', true);
          }
        });
      } }
  ];

  function has(w, id) { var e = EL.find(function (x) { return x.id === id; }); return w >= e.at; }

  // ── draw one frame ──
  function draw(ctx, words, t, fresh) {
    fresh = fresh || [];
    function shown(e) { return fresh.indexOf(e.id) === -1 || t % 4 < 2; } // new things blink in
    var dusk = has(words, 'golden'), P = new Painter(ctx, dusk, t);
    ctx.clearRect(0, 0, S, S);

    // sky in bands, with a dithered row between bands
    var sky = dusk ? K.skyDusk : K.skyDay, bh = Math.ceil(G / sky.length);
    for (var i = 0; i < sky.length; i++) {
      P.rect(0, i * bh, S, bh, sky[i], true);
      if (i) for (var x = (i % 2); x < S; x += 2) P.px(x, i * bh, sky[i - 1], true);
    }
    // sun
    if (dusk) { P.disc(98, 66, 9, K.sunDusk, true); P.disc(98, 66, 6, K.sunDuskCore, true); for (var y = 60; y < 76; y += 3) P.rect(88, y, 21, 1, sky[5], true); }
    else {
      var pulse = (t >> 3) % 2;
      P.disc(100, 22, 6, K.sun, true); P.disc(100, 22, 4, K.sunCore, true);
      [[0, -9], [0, 9], [-9, 0], [9, 0], [-6, -6], [6, -6], [-6, 6], [6, 6]].forEach(function (d) { P.px(100 + d[0] + Math.sign(d[0]) * pulse, 22 + d[1] + Math.sign(d[1]) * pulse, K.sun, true); });
    }
    // clouds drift
    [[10, 18, 0.12], [70, 36, 0.08], [40, 10, 0.05]].forEach(function (c, n) {
      var cx = Math.round((c[0] + t * c[2]) % 160) - 20, cy = c[1], col = dusk ? K.cloudDusk : K.cloud, sh = dusk ? K.cloudDuskShade : K.cloudShade;
      P.rect(cx, cy, 14 - n * 2, 3, col, true); P.rect(cx + 3, cy - 2, 6, 2, col, true); P.rect(cx + 8 - n, cy - 1, 4, 1, col, true); P.rect(cx + 1, cy + 3, 12 - n * 2, 1, sh, true);
    });
    // far dunes
    for (x = 0; x < S; x++) {
      var dh = Math.round(4 + 3 * Math.sin(x / 13) + 2 * Math.sin(x / 5.3 + 1));
      P.rect(x, G - dh, 1, dh, (x + dh) % 7 === 0 ? K.duneFarShade : K.duneFar);
      P.px(x, G - dh, K.duneFarShade);
    }
    // sky things that sit behind the city (falcon, heli, plane, fireworks are drawn last)
    var list = EL.filter(function (e) { return e.draw && words >= (e.from != null ? e.from : e.at) && shown(e); });
    list.filter(function (e) { return !e.sky && e.z < 30; }).sort(function (a, b) { return a.z - b.z; }).forEach(function (e) {
      var pct = e.from != null ? Math.min(1, (words - e.from) / (e.at - e.from)) : 1; e.draw(P, pct);
    });

    // ground: promenade (sand → boulevard), creek (sand → water), shore
    var blvd = has(words, 'boulevard'), creek = has(words, 'creek');
    if (blvd) {
      P.rect(0, G, S, 3, K.walk); P.rect(0, G + 3, S, 3, K.road);
      for (x = (t >> 1) % 6; x < S; x += 6) P.rect(x, G + 4, 3, 1, K.roadLine);
      // cars along the boulevard
      [[0, K.red, 1.4], [50, K.glass[1], 1.1], [95, '#f2efe8', 1.7]].forEach(function (c) {
        var cxp = Math.round((c[0] + t * c[2]) % 150) - 10; P.rect(cxp, G + 3, 4, 2, c[1], true); P.px(cxp + 1, G + 3, K.glass[0], true);
        if (dusk) P.px(cxp + 4, G + 4, K.lit, true);
      });
      for (x = 6; x < S; x += 12) { P.rect(x, G - 1, 1, 2, K.trunk); P.rect(x - 1, G - 4, 3, 3, K.green); P.px(x + 1, G - 4, K.greenDark); }
    } else {
      P.rect(0, G, S, 6, K.sandMid); for (x = 0; x < S; x += 3) P.px(x, G, K.sand);
    }
    var wy = G + 6;
    if (creek) {
      for (var row = 0; row < 11; row++) P.rect(0, wy + row, S, 1, K.water[Math.min(3, (row * 4 / 11) | 0)], dusk && false);
      for (var s = 0; s < 18; s++) {
        var sx = (hash(s, 7) % S + Math.round(t * (0.3 + (s % 3) * 0.2))) % S, sy = wy + 1 + hash(s, 3) % 9;
        P.rect(sx, sy, 2 + s % 3, 1, s % 5 ? K.waterHi : K.waterFoam);
      }
      if (dusk) for (var ry = wy; ry < wy + 11; ry += 2) P.rect(93 + ((ry + (t >> 2)) % 3), ry, 9 - (ry - wy) / 2, 1, '#ffb27a', true);
    } else {
      P.rect(0, wy, S, 11, K.sand); for (x = 0; x < S; x += 2) P.px(x, wy + 4 + ((x >> 3) % 2), K.sandMid);
    }
    // shore
    var sh0 = wy + 11;
    P.rect(0, sh0, S, S - sh0, K.sand); P.rect(0, sh0, S, 1, K.sandDark);
    for (x = 0; x < S; x++) { if (hash(x, 9) % 11 === 0) P.px(x, sh0 + 3 + hash(x, 2) % 8, K.sandMid); if (hash(x, 5) % 17 === 0) P.px(x, sh0 + 2 + hash(x, 1) % 9, K.sandLight); }

    list.filter(function (e) { return !e.sky && e.z >= 30; }).sort(function (a, b) { return a.z - b.z; }).forEach(function (e) { e.draw(P, 1); });
    list.filter(function (e) { return e.sky; }).sort(function (a, b) { return a.z - b.z; }).forEach(function (e) { e.draw(P, 1); });

    // clip to the circle, pixel-perfect, with a two-tone rim
    var img = ctx.getImageData(0, 0, S, S), d = img.data, rim = hexToRgb('#ffffff'), rim2 = hexToRgb(dusk ? '#c9b6d6' : '#e7dcc1');
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var dd = Math.sqrt((x - CX) * (x - CX) + (y - CY) * (y - CY)), o = (y * S + x) * 4;
      if (dd > RAD + 1) d[o + 3] = 0;
      else if (dd > RAD) { d[o] = rim2[0]; d[o + 1] = rim2[1]; d[o + 2] = rim2[2]; d[o + 3] = 255; }
    }
    ctx.putImageData(img, 0, 0);
  }


  // ── the dashboard API ──
  function visibleAt(e, w) { return w >= (e.from != null ? e.from : e.at); }
  // words: the learner's word count · opts.preview: the finished city · opts.seen: ids already shown (new ones blink in)
  function render(words, opts) {
    opts = opts || {};
    var w = opts.preview ? FLUENT : words;
    var visible = EL.filter(function (e) { return visibleAt(e, w); });
    var seen = opts.seen || null;
    var fresh = seen ? visible.filter(function (e) { return e.draw && seen.indexOf(e.id) === -1; }).map(function (e) { return e.id; }) : [];
    var done = EL.filter(function (e) { return w >= e.at; });
    var building = EL.filter(function (e) { return e.from != null && w >= e.from && w < e.at; }).map(function (e) {
      return { name: e.name, pct: Math.round(((w - e.from) / (e.at - e.from)) * 100) };
    });
    var svg = '<canvas class="city-pix" width="' + S + '" height="' + S + '" data-words="' + w + '" data-fresh="' + fresh.join(',') + '" role="img" aria-label="Your city: ' + done.length + ' of ' + EL.length + ' levels"></canvas>';
    setTimeout(animate, 0);
    return {
      svg: svg, unlocked: done.length, total: EL.length, building: building,
      next: EL.find(function (e) { return w < e.at; }), last: done[done.length - 1],
      visible: visible.map(function (e) { return e.id; })
    };
  }

  // one timer draws every city canvas on the page; it stops by itself when none is left
  var timer = null, frame = 0;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick() {
    var cs = document.querySelectorAll('canvas.city-pix');
    if (!cs.length) { clearInterval(timer); timer = null; return; }
    if (document.hidden) return;
    cs.forEach(function (c) {
      if (!c._born) { c._born = frame; }
      var fresh = c.getAttribute('data-fresh'); fresh = fresh ? fresh.split(',') : [];
      draw(c.getContext('2d'), +c.getAttribute('data-words'), still ? 0 : frame - c._born, !still && frame - c._born < 24 ? fresh : []);
    });
    frame++;
  }
  function animate() {
    tick();
    if (still || timer) return;
    timer = setInterval(tick, 125);
  }

  window.CITY = { render: render, FLUENT_WORDS: FLUENT, ELEMENTS: EL, draw: draw };
})();
