// Boot, input and the frame loop. Logical size is fixed at 1280x720 and
// letterboxed to the window, so screenshots and clicks agree everywhere.
import { G, PANELS, guess, useHint, restart, nextLevel, update,
  startCampaign, startDaily, startBlitz, startZen } from './game.js';
import { render, regions, W, H } from './render.js';
import { applyShot } from './shots.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
G.seedBase = Number(params.get('seed')) || 1;
if (params.get('shot')) applyShot(params.get('shot'), G.seedBase);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function toLogical(ev) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2, oy = (rect.height - H * scale) / 2;
  return { x: (ev.clientX - rect.left - ox) / scale, y: (ev.clientY - rect.top - oy) / scale };
}

function activate(id) {
  sfx.click();
  if (id === 'campaign') startCampaign(Math.min(G.progress.unlocked - 1, 239));
  else if (id === 'daily') startDaily();
  else if (id === 'blitz') startBlitz();
  else if (id === 'zen') startZen();
  else if (id === 'levels') { G.screen = 'levels'; G.page = Math.floor((G.progress.unlocked - 1) / 60); }
  else if (id === 'stats') G.screen = 'stats';
  else if (id === 'back' || id === 'menu') G.screen = 'title';
  else if (id === 'prev') G.page = Math.max(0, G.page - 1);
  else if (id === 'next' && G.screen === 'levels') G.page = Math.min(3, G.page + 1);
  else if (id === 'next') nextLevel();
  else if (id.startsWith('level:')) {
    const level = Number(id.slice(6));
    if (level + 1 <= G.progress.unlocked) startCampaign(level);
  }
  else if (id === 'hint') useHint();
  else if (id === 'pause') G.phase = 'pause';
  else if (id === 'resume') G.phase = 'play';
  else if (id === 'restart') restart();
}

canvas.addEventListener('pointerdown', (ev) => {
  const p = toLogical(ev);
  for (const r of regions()) {
    if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
      activate(r.id);
      return;
    }
  }
  if (G.screen === 'play' && G.phase === 'play') {
    PANELS.forEach((panel, i) => {
      if (p.x >= panel.x && p.x <= panel.x + panel.w && p.y >= panel.y && p.y <= panel.y + panel.h) {
        G.cursor = { panel: i, x: p.x - panel.x, y: p.y - panel.y, visible: false };
        guess(i, p.x - panel.x, p.y - panel.y);
      }
    });
  }
});

window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { toggleMute(); return; }
  if (G.screen === 'title') {
    if (k === 'enter' || k === ' ') { ev.preventDefault(); activate('campaign'); }
    return;
  }
  if (G.screen !== 'play') {
    if (k === 'escape') G.screen = 'title';
    return;
  }
  if (k === 'h') useHint();
  else if (k === 'p' || k === 'escape') {
    if (G.phase === 'play') G.phase = 'pause';
    else if (G.phase === 'pause') G.phase = 'play';
  }
  else if (k === 'r') restart();
  else if (k === 'n' && G.phase === 'win') nextLevel();
  else if (k === 'enter' && G.phase === 'win') nextLevel();
  else if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) {
    ev.preventDefault();
    G.cursor.visible = true;
    const step = ev.shiftKey ? 42 : 16;
    if (k === 'arrowleft') G.cursor.x = Math.max(8, G.cursor.x - step);
    if (k === 'arrowright') G.cursor.x = Math.min(PANELS[0].w - 8, G.cursor.x + step);
    if (k === 'arrowup') G.cursor.y = Math.max(8, G.cursor.y - step);
    if (k === 'arrowdown') G.cursor.y = Math.min(PANELS[0].h - 8, G.cursor.y + step);
  }
  else if (k === 'tab') { ev.preventDefault(); G.cursor.panel = 1 - G.cursor.panel; G.cursor.visible = true; }
  else if ((k === 'enter' || k === ' ') && G.phase === 'play') {
    ev.preventDefault();
    guess(G.cursor.panel, G.cursor.x, G.cursor.y);
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  update(dt);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#120d24';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  render(ctx, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Headless playtest hook (also handy in devtools).
window.__sleuth = { G, PANELS, guess, useHint, startCampaign, startBlitz, startZen, startDaily, regions };
