// Canvas rendering + clickable regions for Twin Scene Sleuth.
import { G, PANELS, foundCount, leftCount, ensurePreview } from './game.js';
import { THEMES, CAMPAIGN_LEVELS, levelTheme } from './themes.js';
import { drawScene, diffLabel, PANEL_W, PANEL_H } from './scene.js';
import { muted } from './audio.js';

export const W = 1280, H = 720;
const INK = '#f5eedd', DIM = '#c9bce0', GOLD = '#f6c453', GREEN = '#57d977', RED = '#ff6b6b';

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function text(c, s, x, y, size, color = INK, align = 'left', weight = 'bold', font = 'Georgia, serif') {
  c.fillStyle = color; c.font = `${weight} ${size}px ${font}`;
  c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
}
function bg(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#241a3e'); g.addColorStop(0.6, '#191230'); g.addColorStop(1, '#120d24');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % W, y = (i * 97) % H;
    c.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t * 0.7 + i));
    c.fillStyle = '#ffe9b0'; c.beginPath(); c.arc(x, y, i % 5 ? 1.3 : 2.2, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
}
function button(c, r, label, sub = '', accent = false) {
  rr(c, r.x, r.y, r.w, r.h, 14);
  c.fillStyle = accent ? '#7a4a9e' : 'rgba(255,255,255,.08)'; c.fill();
  c.strokeStyle = accent ? GOLD : 'rgba(246,196,83,.55)'; c.lineWidth = accent ? 2.4 : 1.6; c.stroke();
  text(c, label, r.x + r.w / 2, r.y + r.h / 2 - (sub ? 13 : 0), r.h > 70 ? 25 : 19, INK, 'center');
  if (sub) text(c, sub, r.x + r.w / 2, r.y + r.h / 2 + 17, 15, DIM, 'center', 'normal', 'system-ui, sans-serif');
}

export function regions() {
  const R = [];
  const add = (id, x, y, w, h) => R.push({ id, x, y, w, h });
  if (G.screen === 'title') {
    const cards = ['campaign', 'daily', 'blitz', 'zen', 'levels', 'stats'];
    cards.forEach((id, i) => add(id, 92 + (i % 3) * 382, 520 + Math.floor(i / 3) * 88, 352, 76));
  } else if (G.screen === 'levels') {
    add('back', 40, 636, 150, 52); add('prev', 850, 636, 150, 52); add('next', 1020, 636, 150, 52);
    for (let i = 0; i < 60; i++) {
      const level = G.page * 60 + i;
      if (level >= CAMPAIGN_LEVELS) break;
      add('level:' + level, 62 + (i % 10) * 118, 128 + Math.floor(i / 10) * 82, 104, 70);
    }
  } else if (G.screen === 'stats') {
    add('back', 40, 636, 150, 52);
  } else if (G.screen === 'play') {
    if (G.phase === 'play') {
      add('hint', 896, 26, 118, 52); add('pause', 1024, 26, 118, 52); add('menu', 1152, 26, 96, 52);
    } else if (G.phase === 'pause') {
      add('resume', 490, 330, 300, 60); add('restart', 490, 406, 300, 60); add('menu', 490, 482, 300, 60);
    } else if (G.phase === 'win') {
      add('next', 400, 500, 220, 62); add('restart', 640, 500, 220, 62); add('menu', 880, 500, 220, 62);
    } else if (G.phase === 'over') {
      add('restart', 470, 500, 240, 62); add('menu', 730, 500, 240, 62);
    }
  }
  return R;
}

function drawPanel(c, panel, theme, objects, decorSeed, label) {
  c.save();
  c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  rr(c, panel.x - 5, panel.y - 5, panel.w + 10, panel.h + 10, 18);
  c.fillStyle = '#f5eedd'; c.fill();
  c.restore();
  c.save();
  rr(c, panel.x, panel.y, panel.w, panel.h, 13); c.clip();
  c.translate(panel.x, panel.y);
  drawScene(c, theme, objects, decorSeed);
  c.restore();
  rr(c, panel.x + 12, panel.y + 10, 104, 30, 15);
  c.fillStyle = 'rgba(20,14,40,.72)'; c.fill();
  text(c, label, panel.x + 64, panel.y + 26, 16, INK, 'center', 'bold', 'system-ui, sans-serif');
}

function marker(c, panel, d, t) {
  const x = panel.x + d.x, y = panel.y + d.y;
  const pulse = 1 + Math.sin(t * 4) * 0.05;
  c.strokeStyle = GREEN; c.lineWidth = 4.5;
  c.beginPath(); c.arc(x, y, d.r * 0.82 * pulse, 0, 7); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2;
  c.beginPath(); c.arc(x, y, d.r * 0.82 * pulse + 5, 0, 7); c.stroke();
  c.strokeStyle = GREEN; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x + d.r * 0.5, y - d.r * 0.78);
  c.lineTo(x + d.r * 0.68, y - d.r * 0.56);
  c.lineTo(x + d.r * 1.02, y - d.r * 1.0);
  c.stroke();
}

function drawPlay(c, t) {
  const pair = G.pair;
  text(c, 'TWIN SCENE SLEUTH', 36, 38, 27, GOLD);
  text(c, G.pairLabel, 36, 70, 17, DIM, 'left', 'normal', 'system-ui, sans-serif');
  // Counter pill — the heart of the HUD.
  rr(c, 468, 20, 344, 64, 32);
  c.fillStyle = 'rgba(246,196,83,.16)'; c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 2.2; c.stroke();
  text(c, `${foundCount()} of ${pair.diffs.length} found`, 640, 42, 27, INK, 'center');
  text(c, `${leftCount()} left`, 640, 68, 17, GOLD, 'center', 'bold', 'system-ui, sans-serif');
  const labels = { hint: `Hint (${G.hintsLeft})`, pause: 'Pause', menu: 'Menu' };
  for (const r of regions()) if (labels[r.id]) button(c, r, labels[r.id]);

  drawPanel(c, PANELS[0], G.theme, pair.left, pair.decorSeed, 'PICTURE A');
  drawPanel(c, PANELS[1], G.theme, pair.right, pair.decorSeed, 'PICTURE B');
  for (const d of pair.diffs) if (d.found) { marker(c, PANELS[0], d, t); marker(c, PANELS[1], d, t); }
  if (G.hintPulse) {
    const { diff, t: ht } = G.hintPulse;
    for (const panel of PANELS) {
      const x = panel.x + diff.x, y = panel.y + diff.y;
      c.strokeStyle = GOLD; c.lineWidth = 4;
      c.globalAlpha = Math.max(0, 1 - ht / 2.4);
      c.beginPath(); c.arc(x, y, diff.r * (0.7 + (ht % 0.8)), 0, 7); c.stroke();
      c.globalAlpha = 1;
    }
  }
  for (const r of G.ripples) {
    const panel = PANELS[r.panel], x = panel.x + r.x, y = panel.y + r.y;
    c.globalAlpha = 1 - r.t / 0.85;
    c.strokeStyle = r.good ? GREEN : RED; c.lineWidth = 4; c.lineCap = 'round';
    if (r.good) { c.beginPath(); c.arc(x, y, 16 + r.t * 52, 0, 7); c.stroke(); }
    else {
      const s = 15;
      c.beginPath();
      c.moveTo(x - s, y - s); c.lineTo(x + s, y + s);
      c.moveTo(x + s, y - s); c.lineTo(x - s, y + s); c.stroke();
    }
    c.globalAlpha = 1;
  }
  if (G.cursor.visible && G.phase === 'play') {
    const panel = PANELS[G.cursor.panel];
    const x = panel.x + G.cursor.x, y = panel.y + G.cursor.y;
    c.strokeStyle = '#fff'; c.lineWidth = 2.6;
    c.beginPath(); c.arc(x, y, 20, 0, 7); c.stroke();
    c.beginPath();
    c.moveTo(x - 30, y); c.lineTo(x - 10, y); c.moveTo(x + 10, y); c.lineTo(x + 30, y);
    c.moveTo(x, y - 30); c.lineTo(x, y - 10); c.moveTo(x, y + 10); c.lineTo(x, y + 30); c.stroke();
  }

  // Bottom bar: score / combo / timer / message / progress dots.
  rr(c, 32, 624, 1216, 80, 16);
  c.fillStyle = 'rgba(255,255,255,.07)'; c.fill();
  c.strokeStyle = 'rgba(246,196,83,.4)'; c.lineWidth = 1.6; c.stroke();
  text(c, `Score ${G.score}`, 58, 650, 24, INK);
  text(c, G.combo > 1 ? `Combo ×${G.combo}` : `Mistakes ${G.mistakes}`, 58, 682, 16,
    G.combo > 1 ? GREEN : DIM, 'left', 'normal', 'system-ui, sans-serif');
  if (G.timeLeft !== null) {
    const frac = Math.max(0, G.timeLeft / (G.timeTotal || 1));
    rr(c, 300, 640, 300, 18, 9); c.fillStyle = 'rgba(255,255,255,.14)'; c.fill();
    rr(c, 300, 640, 300 * frac, 18, 9);
    c.fillStyle = G.timeLeft < 15 ? RED : GOLD; c.fill();
    text(c, `${Math.ceil(G.timeLeft)}s`, 450, 682, 18, G.timeLeft < 15 ? RED : INK, 'center', 'bold', 'system-ui, sans-serif');
  } else {
    text(c, 'Zen — take your time', 450, 664, 18, DIM, 'center', 'normal', 'system-ui, sans-serif');
  }
  text(c, G.messageT > 0 ? G.message : 'Click a difference in either picture. H hint · P pause · R restart',
    640, 664, 19, INK, 'center', 'normal', 'system-ui, sans-serif');
  pair.diffs.forEach((d, i) => {
    const x = 1010 + i * 24;
    c.beginPath(); c.arc(x, 650, 8, 0, 7);
    c.fillStyle = d.found ? GREEN : 'rgba(255,255,255,.22)'; c.fill();
  });
  const foundKinds = pair.diffs.filter((d) => d.found).map((d) => diffLabel(d.kind));
  text(c, foundKinds.length ? foundKinds.slice(-3).join(' · ') : '12 difference kinds hide in every pair',
    1224, 682, 13.5, DIM, 'right', 'normal', 'system-ui, sans-serif');
}

function overlayCard(c, title, lines) {
  c.fillStyle = 'rgba(10,6,24,.66)'; c.fillRect(0, 0, W, H);
  rr(c, 330, 150, 620, 330, 24);
  c.fillStyle = '#2b1f4d'; c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 2.4; c.stroke();
  text(c, title, 640, 212, 46, GOLD, 'center');
  lines.forEach((line, i) =>
    text(c, line, 640, 282 + i * 42, 23, INK, 'center', 'normal', 'system-ui, sans-serif'));
}

function drawTitle(c, t) {
  text(c, 'TWIN SCENE SLEUTH', 640, 62, 58, GOLD, 'center');
  text(c, '240 procedural picture pairs · 24 scene themes · 12 difference kinds · 4 modes',
    640, 108, 21, DIM, 'center', 'normal', 'system-ui, sans-serif');
  const { theme, pair } = ensurePreview();
  const mini = [
    { x: 196, y: 140, w: 414, h: 351 },
    { x: 670, y: 140, w: 414, h: 351 },
  ];
  mini.forEach((panel, i) => {
    c.save();
    rr(c, panel.x - 4, panel.y - 4, panel.w + 8, panel.h + 8, 16);
    c.fillStyle = '#f5eedd'; c.fill();
    rr(c, panel.x, panel.y, panel.w, panel.h, 12); c.clip();
    c.translate(panel.x, panel.y);
    c.scale(panel.w / PANEL_W, panel.h / PANEL_H);
    drawScene(c, theme, i ? pair.right : pair.left, pair.decorSeed);
    c.restore();
    for (const d of pair.diffs) if (d.found) {
      const x = panel.x + (d.x / PANEL_W) * panel.w, y = panel.y + (d.y / PANEL_H) * panel.h;
      c.strokeStyle = GREEN; c.lineWidth = 4;
      c.beginPath(); c.arc(x, y, 30, 0, 7); c.stroke();
    }
  });
  rr(c, 512, 468, 256, 42, 21);
  c.fillStyle = 'rgba(20,14,40,.85)'; c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 2; c.stroke();
  text(c, '3 of 7 found · 4 left', 640, 490, 20, INK, 'center', 'bold', 'system-ui, sans-serif');
  const unlocked = G.progress.unlocked;
  const cards = [
    ['Campaign', `${CAMPAIGN_LEVELS} pairs · next: level ${Math.min(unlocked, CAMPAIGN_LEVELS)}`],
    ['Daily Pair', 'a fresh seeded pair every day'],
    ['Timed Blitz', '60 seconds · clear pairs for +5s'],
    ['Zen Pair', 'no timer, no pressure'],
    ['Level Select', 'all 240 pairs, stars & bests'],
    ['Sleuth Stats', `${G.progress.stats.found} differences found so far`],
  ];
  regions().forEach((r, i) => button(c, r, cards[i][0], cards[i][1], i === 0));
  text(c, `M ${muted ? 'unmute' : 'mute'} · click either picture to mark a difference · wrong clicks cost points and time`,
    640, 706, 14, DIM, 'center', 'normal', 'system-ui, sans-serif');
}

function drawLevels(c) {
  text(c, 'LEVEL SELECT — 240 PICTURE PAIRS', 640, 56, 40, GOLD, 'center');
  text(c, `24 themes × 10 variants · unlocked up to level ${G.progress.unlocked} · page ${G.page + 1} of 4`,
    640, 96, 18, DIM, 'center', 'normal', 'system-ui, sans-serif');
  for (const r of regions()) {
    if (r.id.startsWith('level:')) {
      const level = Number(r.id.slice(6));
      const locked = level + 1 > G.progress.unlocked;
      const stars = G.progress.stars[level] || 0;
      rr(c, r.x, r.y, r.w, r.h, 12);
      c.fillStyle = locked ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.1)'; c.fill();
      c.strokeStyle = stars ? GOLD : 'rgba(246,196,83,.4)'; c.lineWidth = 1.6; c.stroke();
      text(c, locked ? '🔒' : String(level + 1), r.x + r.w / 2, r.y + 24, 22,
        locked ? DIM : INK, 'center');
      text(c, locked ? 'locked' : levelTheme(level).name.split(' ')[0],
        r.x + r.w / 2, r.y + 48, 13, DIM, 'center', 'normal', 'system-ui, sans-serif');
      if (stars) text(c, '★'.repeat(stars), r.x + r.w / 2, r.y + 62, 13, GOLD, 'center');
    } else {
      button(c, r, { back: '← Title', prev: '← Prev', next: 'Next →' }[r.id]);
    }
  }
}

function drawStats(c) {
  text(c, 'SLEUTH STATS', 640, 80, 46, GOLD, 'center');
  const s = G.progress.stats;
  const stars = Object.values(G.progress.stars).reduce((a, b) => a + b, 0);
  const rows = [
    ['Differences found', s.found], ['Pairs solved', s.pairs],
    ['Wrong clicks', s.mistakes], ['Hints used', s.hints],
    ['Campaign stars', `${stars} / ${CAMPAIGN_LEVELS * 3}`],
    ['Levels unlocked', `${G.progress.unlocked} / ${CAMPAIGN_LEVELS}`],
    ['Best Blitz score', s.blitzBest],
    ['Scene themes', `${THEMES.length} themes × 10 variants = ${CAMPAIGN_LEVELS} pairs`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 160 + i * 56;
    rr(c, 340, y - 24, 600, 48, 12);
    c.fillStyle = 'rgba(255,255,255,.07)'; c.fill();
    text(c, label, 372, y, 20, DIM, 'left', 'normal', 'system-ui, sans-serif');
    text(c, String(value), 908, y, 22, INK, 'right');
  });
  for (const r of regions()) button(c, r, '← Title');
}

export function render(c, t) {
  bg(c, t);
  if (G.screen === 'title') drawTitle(c, t);
  else if (G.screen === 'levels') drawLevels(c);
  else if (G.screen === 'stats') drawStats(c);
  else {
    drawPlay(c, t);
    if (G.phase === 'pause') {
      overlayCard(c, 'Paused', [G.pairLabel, `${foundCount()} of ${G.pair.diffs.length} found · ${leftCount()} left`]);
      const labels = { resume: 'Resume', restart: 'Restart pair', menu: 'Title menu' };
      for (const r of regions()) button(c, r, labels[r.id], '', r.id === 'resume');
    } else if (G.phase === 'win') {
      overlayCard(c, 'Pair Solved!', [
        '★'.repeat(G.starsEarned) + '☆'.repeat(3 - G.starsEarned),
        `Score ${G.score} · mistakes ${G.mistakes} · best combo ×${Math.max(1, G.bestCombo)}`,
        G.mode === 'campaign' && G.level + 1 < CAMPAIGN_LEVELS
          ? `Level ${G.level + 2} unlocked — ${levelTheme(G.level + 1).name}` : G.pairLabel,
      ]);
      const labels = { next: G.mode === 'campaign' ? 'Next level →' : 'Another pair →', restart: 'Replay', menu: 'Title menu' };
      for (const r of regions()) button(c, r, labels[r.id], '', r.id === 'next');
    } else if (G.phase === 'over') {
      overlayCard(c, G.mode === 'blitz' ? 'Blitz Over!' : 'Time Up!', [
        G.mode === 'blitz'
          ? `${G.blitzPairs} pairs cleared · score ${G.score}`
          : `${foundCount()} of ${G.pair.diffs.length} found · ${leftCount()} still hiding`,
        G.mode === 'blitz' ? `Best Blitz score ${G.progress.stats.blitzBest}` : 'The differences are ringed in green — study them, then retry.',
      ]);
      if (G.mode !== 'blitz') {
        for (const d of G.pair.diffs) if (!d.found) {
          for (const panel of PANELS) {
            c.strokeStyle = GREEN; c.lineWidth = 3.4;
            c.beginPath(); c.arc(panel.x + d.x, panel.y + d.y, d.r * 0.82, 0, 7); c.stroke();
          }
        }
      }
      const labels = { restart: G.mode === 'blitz' ? 'Blitz again' : 'Retry pair', menu: 'Title menu' };
      for (const r of regions()) button(c, r, labels[r.id], '', r.id === 'restart');
    }
  }
}
