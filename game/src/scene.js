// Procedural picture-pair generation + painting.
// A scene is a list of objects; the right picture is the same list with
// N differences applied, one per difference kind where possible.
import { makeRng, pick, range, int, shuffled } from './random.js';

export const PANEL_W = 592, PANEL_H = 502;

export const DIFF_KINDS = [
  ['colour', 'Colour changed'], ['missing', 'Object vanished'],
  ['added', 'Object appeared'], ['size', 'Size changed'],
  ['rotation', 'Turned around'], ['pattern', 'Pattern changed'],
  ['text', 'Writing changed'], ['shift', 'Moved sideways'],
  ['shadow', 'Shadow toggled'], ['count', 'One became two'],
  ['mirror', 'Mirrored'], ['detail', 'Detail toggled'],
];
export const diffLabel = (k) => (DIFF_KINDS.find(([id]) => id === k) || [k, k])[1];

const SKY = new Set(['sun', 'cloud', 'bird', 'balloon', 'star', 'kite']);
const MID = new Set(['tree', 'house', 'lamp', 'clock', 'sign', 'boat', 'umbrella']);
const ASYM = new Set(['boat', 'fish', 'bird', 'kite', 'umbrella', 'key', 'cat', 'butterfly', 'car', 'sign']);
const LABELLED = new Set(['sign', 'clock', 'book']);
const BIG = new Set(['house', 'tree', 'boat', 'car', 'umbrella']);

function zoneY(rng, kind) {
  if (SKY.has(kind)) return range(rng, 52, 168);
  if (MID.has(kind)) return range(rng, 205, 345);
  if (kind === 'fish') return range(rng, 350, 452);
  return range(rng, 345, 458);
}

function makeObject(rng, theme, kind, x, y) {
  const palette = theme.palette;
  const color = pick(rng, palette);
  let alt = pick(rng, palette);
  if (alt === color) alt = palette[(palette.indexOf(color) + 2) % palette.length];
  return {
    kind, x, y,
    s: BIG.has(kind) ? range(rng, 46, 64) : range(rng, 25, 42),
    color, alt,
    rot: range(rng, -0.08, 0.08),
    pattern: int(rng, 0, 2),
    label: kind === 'clock' ? String(int(rng, 1, 12))
      : String.fromCharCode(65 + int(rng, 0, 25)) + int(rng, 2, 9),
    shadow: rng() < 0.55,
    detail: rng() < 0.6,
    flip: 1, count: 1,
  };
}

export function generatePair(theme, seed, diffCount) {
  const rng = makeRng(seed);
  const objects = [];
  const kinds = [];
  for (let i = 0; i < 30; i++) kinds.push(theme.kinds[i % theme.kinds.length]);
  for (const kind of shuffled(rng, kinds)) {
    if (objects.length >= 26) break;
    for (let tries = 0; tries < 90; tries++) {
      const x = range(rng, 48, PANEL_W - 48), y = zoneY(rng, kind);
      if (objects.every((o) => Math.hypot(o.x - x, o.y - y) > 66)) {
        objects.push(makeObject(rng, theme, kind, x, y));
        break;
      }
    }
  }
  objects.forEach((o, i) => { o.id = i; });

  // Choose difference targets: spaced apart, kind-appropriate.
  const diffs = [];
  const used = new Set();
  const spaced = (x, y) => diffs.every((d) => Math.hypot(d.x - x, d.y - y) > 92);
  for (const [dk] of shuffled(rng, DIFF_KINDS)) {
    if (diffs.length >= diffCount) break;
    if (dk === 'added') {
      for (let tries = 0; tries < 120; tries++) {
        const kind = pick(rng, theme.kinds);
        const x = range(rng, 52, PANEL_W - 52), y = zoneY(rng, kind);
        if (spaced(x, y) && objects.every((o) => Math.hypot(o.x - x, o.y - y) > 72)) {
          const obj = makeObject(rng, theme, kind, x, y);
          obj.id = 1000 + diffs.length;
          diffs.push({ kind: dk, obj, x, y, r: Math.max(38, obj.s), found: false });
          break;
        }
      }
      continue;
    }
    const pool = shuffled(rng, objects.filter((o) =>
      !used.has(o.id) && spaced(o.x, o.y) &&
      (dk !== 'text' || LABELLED.has(o.kind)) &&
      ((dk !== 'rotation' && dk !== 'mirror') || ASYM.has(o.kind))));
    if (!pool.length) continue;
    const o = pool[0];
    used.add(o.id);
    diffs.push({ kind: dk, objId: o.id, x: o.x, y: o.y, r: Math.max(38, o.s * 0.98), found: false });
  }
  // Top up with plain colour changes if constraints starved us.
  for (const o of shuffled(rng, objects)) {
    if (diffs.length >= diffCount) break;
    if (used.has(o.id) || !spaced(o.x, o.y)) continue;
    used.add(o.id);
    diffs.push({ kind: 'colour', objId: o.id, x: o.x, y: o.y, r: Math.max(38, o.s), found: false });
  }

  const right = objects.map((o) => ({ ...o }));
  const byId = new Map(right.map((o) => [o.id, o]));
  for (const d of diffs) {
    if (d.kind === 'added') { right.push({ ...d.obj }); continue; }
    const o = byId.get(d.objId);
    if (!o) continue;
    switch (d.kind) {
      case 'colour': o.color = o.alt; break;
      case 'missing': o.gone = true; break;
      case 'size': o.s = o.s > 44 ? o.s * 0.62 : o.s * 1.5; break;
      case 'rotation': o.rot += 0.65; break;
      case 'pattern': o.pattern = (o.pattern + 1) % 3; break;
      case 'text': o.label = o.kind === 'clock' ? String((Number(o.label) % 12) + 3) : 'Z' + int(rng, 2, 9); break;
      case 'shift': o.x += o.x < PANEL_W / 2 ? 34 : -34; d.x = (d.x + o.x) / 2; break;
      case 'shadow': o.shadow = !o.shadow; break;
      case 'count': o.count = 2; break;
      case 'mirror': o.flip = -1; break;
      case 'detail': o.detail = !o.detail; break;
    }
  }
  return { left: objects, right: right.filter((o) => !o.gone), diffs, decorSeed: seed ^ 0x9e3779b9 };
}

// ---------- painting ----------
function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function circ(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); }
function ell(c, x, y, rx, ry, fill, rot = 0) {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fillStyle = fill; c.fill();
}
function poly(c, pts, fill) {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath(); c.fillStyle = fill; c.fill();
}

function backdrop(c, theme, seed) {
  const g = c.createLinearGradient(0, 0, 0, PANEL_H);
  g.addColorStop(0, theme.sky[0]); g.addColorStop(1, theme.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, PANEL_W, PANEL_H);
  const rng = makeRng(seed);
  const kind = theme.backdrop;
  if (kind === 'stars' || kind === 'city') {
    for (let i = 0; i < 70; i++) circ(c, rng() * PANEL_W, rng() * 300, range(rng, 0.8, 2.2), 'rgba(255,255,255,.75)');
  }
  if (kind === 'hills' || kind === 'dunes' || kind === 'peaks') {
    c.fillStyle = 'rgba(0,0,0,.13)';
    c.beginPath(); c.moveTo(0, 330);
    for (let x = 0; x <= PANEL_W; x += 74) c.lineTo(x, 300 + Math.sin(x * 0.02 + seed % 7) * 34);
    c.lineTo(PANEL_W, PANEL_H); c.lineTo(0, PANEL_H); c.fill();
    if (kind === 'peaks') for (let i = 0; i < 4; i++) {
      const x = 60 + i * 150 + (seed % 40);
      poly(c, [[x, 330], [x + 62, 205], [x + 124, 330]], 'rgba(90,110,140,.55)');
      poly(c, [[x + 44, 244], [x + 62, 205], [x + 80, 244], [x + 62, 256]], '#ffffff');
    }
  }
  if (kind === 'forest') {
    for (let i = 0; i < 15; i++) {
      const x = (i / 15) * PANEL_W + rng() * 22, h = range(rng, 110, 190);
      poly(c, [[x, 360], [x + 24, 360 - h], [x + 48, 360]], 'rgba(20,60,40,.4)');
    }
  }
  if (kind === 'city') {
    for (let x = 0; x < PANEL_W; x += 58) {
      const h = 120 + ((x * 37 + seed) % 130);
      c.fillStyle = 'rgba(20,16,48,.5)'; c.fillRect(x + 3, 380 - h, 52, h);
      c.fillStyle = 'rgba(255,220,120,.85)';
      for (let wy = 392 - h; wy < 366; wy += 20)
        for (let wx = x + 10; wx < x + 46; wx += 15)
          if ((wx * wy + seed) % 3) c.fillRect(wx, wy, 7, 9);
    }
  }
  if (kind === 'shelves') {
    for (let y = 96; y < 430; y += 104) {
      c.fillStyle = 'rgba(60,36,20,.55)'; c.fillRect(14, y + 58, PANEL_W - 28, 9);
      for (let x = 26; x < PANEL_W - 50; x += 26) {
        c.fillStyle = pick(rng, theme.palette);
        c.globalAlpha = 0.5; c.fillRect(x, y + range(rng, 4, 18), 17, 56); c.globalAlpha = 1;
      }
    }
  }
  // ground / water
  c.fillStyle = theme.ground;
  c.beginPath(); c.moveTo(0, 386);
  for (let x = 0; x <= PANEL_W; x += 49) c.lineTo(x, 380 + Math.sin(x * 0.03 + seed % 5) * 7);
  c.lineTo(PANEL_W, PANEL_H); c.lineTo(0, PANEL_H); c.fill();
  if (kind === 'waves' || kind === 'reef') {
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2.4;
    for (let i = 0; i < 26; i++) {
      const x = rng() * (PANEL_W - 60), y = range(rng, 398, 486);
      c.beginPath(); c.arc(x, y, 15, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    }
  } else {
    for (let i = 0; i < 90; i++) {
      const x = rng() * PANEL_W, y = range(rng, 398, 492);
      c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + range(rng, -4, 4), y - range(rng, 6, 13)); c.stroke();
      if (rng() < 0.24) circ(c, x, y - 12, 2.6, pick(rng, theme.palette));
    }
  }
}

const PAINTERS = {
  sun(c, o) {
    c.fillStyle = o.color;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      poly(c, [[Math.cos(a) * o.s * 0.72, Math.sin(a) * o.s * 0.72],
        [Math.cos(a + 0.32) * o.s * 0.72, Math.sin(a + 0.32) * o.s * 0.72],
        [Math.cos(a + 0.16) * o.s * 1.18, Math.sin(a + 0.16) * o.s * 1.18]], o.color);
    }
    circ(c, 0, 0, o.s * 0.72, o.color);
    if (o.detail) { circ(c, -o.s * 0.24, -o.s * 0.1, 3.4, '#333'); circ(c, o.s * 0.24, -o.s * 0.1, 3.4, '#333');
      c.strokeStyle = '#333'; c.lineWidth = 3; c.beginPath(); c.arc(0, o.s * 0.08, o.s * 0.3, 0.25, Math.PI - 0.25); c.stroke(); }
  },
  cloud(c, o) {
    ell(c, 0, o.s * 0.16, o.s * 0.95, o.s * 0.42, '#ffffff');
    circ(c, -o.s * 0.42, 0, o.s * 0.46, '#ffffff'); circ(c, o.s * 0.1, -o.s * 0.3, o.s * 0.56, '#ffffff');
    circ(c, o.s * 0.55, -o.s * 0.05, o.s * 0.4, '#ffffff');
    ell(c, 0, o.s * 0.34, o.s * 0.8, o.s * 0.26, 'rgba(160,190,220,.45)');
    if (o.detail) circ(c, o.s * 0.62, o.s * 0.55, o.s * 0.2, o.color);
  },
  bird(c, o) {
    ell(c, 0, 0, o.s * 0.78, o.s * 0.5, o.color, -0.15);
    poly(c, [[-o.s * 0.7, 0], [-o.s * 1.25, -o.s * 0.42], [-o.s * 1.1, o.s * 0.3]], o.alt);
    circ(c, o.s * 0.62, -o.s * 0.34, o.s * 0.4, o.color);
    poly(c, [[o.s * 0.95, -o.s * 0.38], [o.s * 1.35, -o.s * 0.22], [o.s * 0.92, -o.s * 0.08]], '#f2a03d');
    ell(c, -o.s * 0.08, -o.s * 0.12, o.s * 0.5, o.s * 0.26, o.alt, -0.5);
    circ(c, o.s * 0.72, -o.s * 0.44, 3.6, '#222');
    if (o.detail) circ(c, o.s * 0.5, -o.s * 0.78, o.s * 0.18, o.alt);
  },
  tree(c, o) {
    c.fillStyle = '#7a4a2c'; c.fillRect(-o.s * 0.11, o.s * 0.2, o.s * 0.22, o.s * 0.95);
    circ(c, 0, -o.s * 0.42, o.s * 0.68, o.color);
    circ(c, -o.s * 0.52, -o.s * 0.05, o.s * 0.48, o.color);
    circ(c, o.s * 0.52, -o.s * 0.05, o.s * 0.48, o.color);
    circ(c, -o.s * 0.2, -o.s * 0.6, o.s * 0.3, 'rgba(255,255,255,.22)');
    if (o.detail) [[-0.4, -0.3], [0.3, -0.55], [0.45, 0], [-0.1, -0.05]].forEach(([x, y]) =>
      circ(c, x * o.s, y * o.s, o.s * 0.11, o.alt));
  },
  flower(c, o) {
    c.strokeStyle = '#3d7a3d'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, o.s * 1.05); c.quadraticCurveTo(o.s * 0.16, o.s * 0.4, 0, 0); c.stroke();
    ell(c, o.s * 0.3, o.s * 0.62, o.s * 0.3, o.s * 0.14, '#4a9a4a', -0.6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ell(c, Math.cos(a) * o.s * 0.46, Math.sin(a) * o.s * 0.46 - o.s * 0.1, o.s * 0.36, o.s * 0.24, o.color, a);
    }
    circ(c, 0, -o.s * 0.1, o.s * 0.3, o.alt);
    if (o.detail) circ(c, 0, -o.s * 0.1, o.s * 0.13, '#fff');
  },
  house(c, o) {
    c.fillStyle = o.color; c.fillRect(-o.s * 0.72, -o.s * 0.1, o.s * 1.44, o.s * 1.15);
    poly(c, [[-o.s * 0.92, -o.s * 0.08], [0, -o.s * 0.95], [o.s * 0.92, -o.s * 0.08]], o.alt);
    c.fillStyle = '#6a4226'; c.fillRect(-o.s * 0.18, o.s * 0.42, o.s * 0.36, o.s * 0.63);
    circ(c, o.s * 0.1, o.s * 0.74, 3, '#f6e27a');
    c.fillStyle = o.detail ? '#ffe98a' : '#bcd8e8';
    c.fillRect(-o.s * 0.58, o.s * 0.14, o.s * 0.34, o.s * 0.34);
    c.fillRect(o.s * 0.26, o.s * 0.14, o.s * 0.34, o.s * 0.34);
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2;
    c.strokeRect(-o.s * 0.58, o.s * 0.14, o.s * 0.34, o.s * 0.34);
    c.strokeRect(o.s * 0.26, o.s * 0.14, o.s * 0.34, o.s * 0.34);
    c.fillStyle = '#8a8a8a'; c.fillRect(o.s * 0.42, -o.s * 0.92, o.s * 0.22, o.s * 0.42);
  },
  lamp(c, o) {
    c.fillStyle = '#33404f'; c.fillRect(-3, -o.s * 0.3, 6, o.s * 1.45);
    c.fillRect(-o.s * 0.3, o.s * 1.08, o.s * 0.6, 7);
    const g = c.createRadialGradient(0, -o.s * 0.62, 2, 0, -o.s * 0.62, o.s * 0.95);
    g.addColorStop(0, 'rgba(255,230,140,.85)'); g.addColorStop(1, 'rgba(255,230,140,0)');
    circ(c, 0, -o.s * 0.62, o.s * 0.95, g);
    circ(c, 0, -o.s * 0.62, o.s * 0.34, o.detail ? '#ffe98a' : '#cfd8dc');
    poly(c, [[-o.s * 0.48, -o.s * 0.82], [0, -o.s * 1.22], [o.s * 0.48, -o.s * 0.82]], o.color);
  },
  bench(c, o) {
    c.fillStyle = o.color;
    [-0.52, -0.22].forEach((y) => c.fillRect(-o.s * 0.95, y * o.s, o.s * 1.9, o.s * 0.18));
    c.fillRect(-o.s * 0.95, o.s * 0.18, o.s * 1.9, o.s * 0.2);
    c.fillStyle = '#4a3626';
    c.fillRect(-o.s * 0.8, o.s * 0.38, 7, o.s * 0.62); c.fillRect(o.s * 0.8 - 7, o.s * 0.38, 7, o.s * 0.62);
    c.fillRect(-o.s * 0.8, -o.s * 0.55, 6, o.s * 0.75); c.fillRect(o.s * 0.8 - 6, -o.s * 0.55, 6, o.s * 0.75);
    if (o.detail) circ(c, o.s * 0.45, -o.s * 0.02, o.s * 0.2, o.alt);
  },
  boat(c, o) {
    poly(c, [[-o.s * 0.95, o.s * 0.42], [o.s * 0.95, o.s * 0.42], [o.s * 0.62, o.s * 0.95], [-o.s * 0.62, o.s * 0.95]], o.color);
    c.fillStyle = '#7a4a2c'; c.fillRect(-3, -o.s * 1.05, 6, o.s * 1.5);
    poly(c, [[5, -o.s * 1.02], [5, o.s * 0.32], [o.s * 0.82, o.s * 0.32]], '#ffffff');
    poly(c, [[-5, -o.s * 0.86], [-5, o.s * 0.32], [-o.s * 0.62, o.s * 0.32]], o.alt);
    if (o.detail) poly(c, [[3, -o.s * 1.05], [o.s * 0.52, -o.s * 0.9], [3, -o.s * 0.74]], o.alt);
    circ(c, -o.s * 0.35, o.s * 0.66, o.s * 0.11, '#fff'); circ(c, o.s * 0.3, o.s * 0.66, o.s * 0.11, '#fff');
  },
  fish(c, o) {
    ell(c, 0, 0, o.s * 0.85, o.s * 0.48, o.color);
    poly(c, [[-o.s * 0.78, 0], [-o.s * 1.3, -o.s * 0.52], [-o.s * 1.3, o.s * 0.52]], o.alt);
    poly(c, [[-o.s * 0.1, -o.s * 0.42], [o.s * 0.3, -o.s * 0.85], [o.s * 0.45, -o.s * 0.36]], o.alt);
    circ(c, o.s * 0.52, -o.s * 0.12, 4, '#222');
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3;
    c.beginPath(); c.arc(o.s * 0.28, 0, o.s * 0.34, -1.1, 1.1); c.stroke();
    if (o.detail) { circ(c, -o.s * 0.25, o.s * 0.08, o.s * 0.13, o.alt); circ(c, o.s * 0.05, -o.s * 0.16, o.s * 0.1, '#fff'); }
  },
  star(c, o) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? o.s * 0.46 : o.s;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    poly(c, pts, o.color);
    if (o.detail) circ(c, 0, 0, o.s * 0.2, o.alt);
  },
  mushroom(c, o) {
    c.fillStyle = '#f5ead8'; c.fillRect(-o.s * 0.24, 0, o.s * 0.48, o.s * 0.85);
    c.beginPath(); c.arc(0, o.s * 0.08, o.s * 0.88, Math.PI, 0); c.closePath();
    c.fillStyle = o.color; c.fill();
    if (o.detail) [[-0.42, -0.34], [0.1, -0.58], [0.48, -0.28]].forEach(([x, y]) =>
      circ(c, x * o.s, y * o.s, o.s * 0.15, '#fff'));
  },
  balloon(c, o) {
    ell(c, 0, -o.s * 0.3, o.s * 0.72, o.s * 0.85, o.color);
    ell(c, -o.s * 0.26, -o.s * 0.58, o.s * 0.22, o.s * 0.4, 'rgba(255,255,255,.4)', 0.3);
    c.strokeStyle = 'rgba(60,40,20,.7)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-o.s * 0.3, o.s * 0.42); c.lineTo(-o.s * 0.2, o.s * 0.82);
    c.moveTo(o.s * 0.3, o.s * 0.42); c.lineTo(o.s * 0.2, o.s * 0.82); c.stroke();
    c.fillStyle = '#8a5a3a'; c.fillRect(-o.s * 0.26, o.s * 0.82, o.s * 0.52, o.s * 0.36);
    if (o.detail) { c.fillStyle = o.alt; c.fillRect(-o.s * 0.72, -o.s * 0.42, o.s * 1.44, o.s * 0.2); }
  },
  car(c, o) {
    rr(c, -o.s * 1.02, -o.s * 0.08, o.s * 2.04, o.s * 0.52, o.s * 0.18); c.fillStyle = o.color; c.fill();
    rr(c, -o.s * 0.58, -o.s * 0.62, o.s * 1.05, o.s * 0.58, o.s * 0.16); c.fillStyle = o.color; c.fill();
    c.fillStyle = o.detail ? '#ffe98a' : '#bcd8e8';
    c.fillRect(-o.s * 0.46, -o.s * 0.52, o.s * 0.4, o.s * 0.38);
    c.fillRect(o.s * 0.02, -o.s * 0.52, o.s * 0.36, o.s * 0.38);
    circ(c, -o.s * 0.62, o.s * 0.46, o.s * 0.27, '#26303a'); circ(c, o.s * 0.62, o.s * 0.46, o.s * 0.27, '#26303a');
    circ(c, -o.s * 0.62, o.s * 0.46, o.s * 0.12, '#cfd8dc'); circ(c, o.s * 0.62, o.s * 0.46, o.s * 0.12, '#cfd8dc');
    circ(c, o.s * 0.94, o.s * 0.14, o.s * 0.1, '#ffe98a');
  },
  sign(c, o) {
    c.fillStyle = '#6a4226'; c.fillRect(-4, -o.s * 0.2, 8, o.s * 1.3);
    rr(c, -o.s * 0.92, -o.s * 0.95, o.s * 1.84, o.s * 0.92, 8); c.fillStyle = o.color; c.fill();
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3;
    rr(c, -o.s * 0.8, -o.s * 0.83, o.s * 1.6, o.s * 0.68, 6); c.stroke();
    c.fillStyle = '#fff'; c.font = `bold ${Math.round(o.s * 0.62)}px Georgia, serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(o.label, 0, -o.s * 0.48);
    if (o.detail) circ(c, o.s * 0.72, -o.s * 0.78, o.s * 0.13, o.alt);
  },
  clock(c, o) {
    circ(c, 0, 0, o.s * 0.88, o.color);
    circ(c, 0, 0, o.s * 0.72, '#fffaf0');
    c.fillStyle = '#333'; c.font = `bold ${Math.round(o.s * 0.5)}px Georgia, serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(o.label, 0, -o.s * 0.34);
    c.strokeStyle = '#333'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(o.s * 0.42, o.s * 0.18);
    c.moveTo(0, 0); c.lineTo(-o.s * 0.14, -o.s * 0.5); c.stroke();
    circ(c, 0, 0, 4.5, o.alt);
    if (o.detail) circ(c, 0, -o.s * 1.02, o.s * 0.16, o.alt);
  },
  kite(c, o) {
    poly(c, [[0, -o.s], [o.s * 0.72, -o.s * 0.1], [0, o.s * 0.85], [-o.s * 0.72, -o.s * 0.1]], o.color);
    poly(c, [[0, -o.s], [o.s * 0.72, -o.s * 0.1], [0, -o.s * 0.1]], o.alt);
    c.strokeStyle = 'rgba(60,40,20,.75)'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(0, o.s * 0.85);
    c.quadraticCurveTo(o.s * 0.5, o.s * 1.25, o.s * 0.1, o.s * 1.6); c.stroke();
    if (o.detail) [[0.28, 1.12], [0.3, 1.38]].forEach(([x, y]) =>
      poly(c, [[x * o.s - 8, y * o.s], [x * o.s + 8, y * o.s - 6], [x * o.s + 8, y * o.s + 6]], o.alt));
  },
  umbrella(c, o) {
    c.beginPath(); c.arc(0, o.s * 0.1, o.s * 1.02, Math.PI, 0); c.closePath();
    c.fillStyle = o.color; c.fill();
    for (let i = 0; i < 4; i++) {
      const a = Math.PI + (i / 4) * Math.PI;
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(0, o.s * 0.1);
      c.lineTo(Math.cos(a) * o.s * 1.02, o.s * 0.1 + Math.sin(a) * o.s * 1.02); c.stroke();
    }
    c.strokeStyle = '#4a3626'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -o.s * 0.92); c.lineTo(0, o.s * 0.95);
    c.arc(-o.s * 0.2, o.s * 0.95, o.s * 0.2, 0, Math.PI); c.stroke();
    if (o.detail) circ(c, 0, -o.s * 1.02, o.s * 0.14, o.alt);
  },
  cat(c, o) {
    c.strokeStyle = o.color; c.lineWidth = o.s * 0.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-o.s * 0.62, o.s * 0.42);
    c.quadraticCurveTo(-o.s * 1.2, o.s * 0.2, -o.s * 1.05, -o.s * 0.55); c.stroke();
    ell(c, 0, o.s * 0.38, o.s * 0.72, o.s * 0.5, o.color);
    circ(c, o.s * 0.42, -o.s * 0.28, o.s * 0.46, o.color);
    poly(c, [[o.s * 0.08, -o.s * 0.58], [o.s * 0.16, -o.s * 1.02], [o.s * 0.42, -o.s * 0.66]], o.color);
    poly(c, [[o.s * 0.5, -o.s * 0.68], [o.s * 0.78, -o.s * 1.0], [o.s * 0.84, -o.s * 0.5]], o.color);
    if (o.detail) { circ(c, o.s * 0.3, -o.s * 0.34, 3.6, '#222'); circ(c, o.s * 0.6, -o.s * 0.34, 3.6, '#222');
      poly(c, [[o.s * 0.4, -o.s * 0.16], [o.s * 0.52, -o.s * 0.16], [o.s * 0.46, -o.s * 0.06]], '#c93b6e'); }
    ell(c, -o.s * 0.3, o.s * 0.3, o.s * 0.3, o.s * 0.2, o.alt, 0.4);
  },
  butterfly(c, o) {
    ell(c, -o.s * 0.52, -o.s * 0.34, o.s * 0.55, o.s * 0.36, o.color, -0.6);
    ell(c, o.s * 0.52, -o.s * 0.34, o.s * 0.55, o.s * 0.36, o.color, 0.6);
    ell(c, -o.s * 0.44, o.s * 0.34, o.s * 0.44, o.s * 0.3, o.alt, 0.55);
    ell(c, o.s * 0.44, o.s * 0.34, o.s * 0.44, o.s * 0.3, o.alt, -0.55);
    ell(c, 0, 0, o.s * 0.14, o.s * 0.62, '#33302e');
    circ(c, 0, -o.s * 0.66, o.s * 0.18, '#33302e');
    c.strokeStyle = '#33302e'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(0, -o.s * 0.78); c.quadraticCurveTo(-o.s * 0.4, -o.s * 1.15, -o.s * 0.55, -o.s * 1.02);
    c.moveTo(0, -o.s * 0.78); c.quadraticCurveTo(o.s * 0.4, -o.s * 1.15, o.s * 0.55, -o.s * 1.02); c.stroke();
    if (o.detail) { circ(c, -o.s * 0.55, -o.s * 0.38, o.s * 0.13, '#fff'); circ(c, o.s * 0.55, -o.s * 0.38, o.s * 0.13, '#fff'); }
  },
  lantern(c, o) {
    const g = c.createRadialGradient(0, 0, 2, 0, 0, o.s * 1.25);
    g.addColorStop(0, 'rgba(255,220,130,.8)'); g.addColorStop(1, 'rgba(255,220,130,0)');
    circ(c, 0, 0, o.s * 1.25, g);
    ell(c, 0, 0, o.s * 0.62, o.s * 0.78, o.color);
    c.strokeStyle = 'rgba(120,60,20,.55)'; c.lineWidth = 2.4;
    [-0.36, 0, 0.36].forEach((x) => {
      c.beginPath(); c.ellipse(0, 0, Math.abs(x) * o.s + 4, o.s * 0.78, 0, 0, 7); c.stroke();
    });
    c.fillStyle = '#8a5a1e';
    c.fillRect(-o.s * 0.3, -o.s * 0.94, o.s * 0.6, o.s * 0.18);
    c.fillRect(-o.s * 0.3, o.s * 0.76, o.s * 0.6, o.s * 0.18);
    if (o.detail) { c.strokeStyle = o.alt; c.lineWidth = 3.4;
      c.beginPath(); c.moveTo(0, o.s * 0.94); c.lineTo(0, o.s * 1.3); c.stroke();
      circ(c, 0, o.s * 1.36, o.s * 0.13, o.alt); }
  },
  book(c, o) {
    rr(c, -o.s * 0.62, -o.s * 0.85, o.s * 1.24, o.s * 1.7, 6); c.fillStyle = o.color; c.fill();
    c.fillStyle = '#fffaf0'; c.fillRect(o.s * 0.34, -o.s * 0.74, o.s * 0.2, o.s * 1.48);
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3;
    rr(c, -o.s * 0.46, -o.s * 0.68, o.s * 0.66, o.s * 0.72, 4); c.stroke();
    c.fillStyle = '#fff'; c.font = `bold ${Math.round(o.s * 0.58)}px Georgia, serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(o.label[0], -o.s * 0.13, -o.s * 0.3);
    if (o.detail) poly(c, [[o.s * 0.1, o.s * 0.85], [o.s * 0.1, o.s * 0.3], [o.s * 0.34, o.s * 0.3], [o.s * 0.34, o.s * 0.85], [o.s * 0.22, o.s * 0.68]], o.alt);
  },
  cup(c, o) {
    poly(c, [[-o.s * 0.62, -o.s * 0.5], [o.s * 0.62, -o.s * 0.5], [o.s * 0.46, o.s * 0.72], [-o.s * 0.46, o.s * 0.72]], o.color);
    ell(c, 0, -o.s * 0.5, o.s * 0.62, o.s * 0.16, '#6a4226');
    c.strokeStyle = o.color; c.lineWidth = o.s * 0.16;
    c.beginPath(); c.arc(o.s * 0.72, o.s * 0.05, o.s * 0.34, -1.25, 1.25); c.stroke();
    ell(c, 0, o.s * 0.86, o.s * 0.78, o.s * 0.14, 'rgba(255,255,255,.85)');
    if (o.detail) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3.4; c.lineCap = 'round';
      [-0.25, 0.15].forEach((x) => { c.beginPath();
        c.moveTo(x * o.s, -o.s * 0.78);
        c.quadraticCurveTo((x + 0.18) * o.s, -o.s * 1.05, x * o.s, -o.s * 1.3); c.stroke(); }); }
  },
  apple(c, o) {
    circ(c, -o.s * 0.34, o.s * 0.12, o.s * 0.55, o.color);
    circ(c, o.s * 0.34, o.s * 0.12, o.s * 0.55, o.color);
    circ(c, 0, o.s * 0.34, o.s * 0.58, o.color);
    c.strokeStyle = '#6a4226'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -o.s * 0.32); c.quadraticCurveTo(o.s * 0.1, -o.s * 0.7, o.s * 0.3, -o.s * 0.82); c.stroke();
    ell(c, o.s * 0.48, -o.s * 0.62, o.s * 0.36, o.s * 0.17, '#4a9a4a', -0.5);
    if (o.detail) ell(c, -o.s * 0.36, -o.s * 0.05, o.s * 0.15, o.s * 0.3, 'rgba(255,255,255,.55)', 0.4);
  },
  key(c, o) {
    c.strokeStyle = o.color; c.lineWidth = o.s * 0.24;
    c.beginPath(); c.arc(-o.s * 0.55, 0, o.s * 0.42, 0, 7); c.stroke();
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(-o.s * 0.16, 0); c.lineTo(o.s * 0.95, 0); c.stroke();
    c.lineWidth = o.s * 0.2;
    c.beginPath(); c.moveTo(o.s * 0.62, 0); c.lineTo(o.s * 0.62, o.s * 0.48);
    c.moveTo(o.s * 0.95, 0); c.lineTo(o.s * 0.95, o.s * 0.62); c.stroke();
    if (o.detail) circ(c, -o.s * 0.55, 0, o.s * 0.17, o.alt);
  },
};

function drawObject(c, o) {
  if (o.shadow) ell(c, o.x + 7, o.y + o.s * 1.02, o.s * 0.82, o.s * 0.2, 'rgba(20,20,40,.3)');
  const paint = PAINTERS[o.kind] || PAINTERS.star;
  const one = (dx, dy, scale) => {
    c.save();
    c.translate(o.x + dx, o.y + dy);
    c.rotate(o.rot); c.scale(o.flip * scale, scale);
    paint(c, o);
    if (o.pattern === 1) {
      c.save(); c.beginPath(); c.arc(0, 0, o.s * 0.78, 0, 7); c.clip();
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 6;
      for (let x = -o.s; x < o.s; x += 15) { c.beginPath(); c.moveTo(x, -o.s); c.lineTo(x + o.s * 0.5, o.s); c.stroke(); }
      c.restore();
    } else if (o.pattern === 2) {
      c.save(); c.beginPath(); c.arc(0, 0, o.s * 0.78, 0, 7); c.clip();
      for (let x = -o.s * 0.7; x <= o.s * 0.7; x += o.s * 0.42)
        for (let y = -o.s * 0.7; y <= o.s * 0.7; y += o.s * 0.42)
          circ(c, x, y, 4.2, 'rgba(30,20,60,.4)');
      c.restore();
    }
    c.restore();
  };
  one(0, 0, 1);
  if (o.count === 2) one(o.s * 0.95, o.s * 0.42, 0.55);
}

export function drawScene(c, theme, objects, decorSeed) {
  backdrop(c, theme, decorSeed);
  [...objects].sort((a, b) => a.y - b.y).forEach((o) => drawObject(c, o));
}
