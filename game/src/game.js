// Game state and rules for Twin Scene Sleuth.
import { THEMES, CAMPAIGN_LEVELS, levelTheme, levelVariant, levelDiffs } from './themes.js';
import { generatePair, diffLabel } from './scene.js';
import { hashSeed } from './random.js';
import { sfx } from './audio.js';

export const PANELS = [
  { x: 32, y: 106, w: 592, h: 502 },
  { x: 656, y: 106, w: 592, h: 502 },
];

function loadProgress() {
  const base = { unlocked: 1, stars: {}, best: {}, stats: { found: 0, pairs: 0, mistakes: 0, hints: 0, blitzBest: 0 } };
  try {
    const raw = localStorage.getItem('twin-scene-sleuth-v1');
    if (raw) return { ...base, ...JSON.parse(raw) };
  } catch { /* private mode */ }
  return base;
}
export function saveProgress() {
  try { localStorage.setItem('twin-scene-sleuth-v1', JSON.stringify(G.progress)); } catch { /* ignore */ }
}

export const G = {
  screen: 'title', phase: 'play', mode: 'campaign',
  level: 0, theme: THEMES[0], pair: null, pairLabel: '',
  score: 0, combo: 0, bestCombo: 0, mistakes: 0, hintsLeft: 3,
  timeLeft: null, timeTotal: null, elapsed: 0,
  message: '', messageT: 0, ripples: [], hintPulse: null,
  cursor: { panel: 0, x: 296, y: 251, visible: false },
  page: 0, blitzPairs: 0, blitzSeed: 1, seedBase: 1,
  starsEarned: 0, lastTickSecond: -1, progress: loadProgress(),
  preview: null, status: '',
};

function setStatus(text) {
  G.status = text;
  const el = document.getElementById('status');
  if (el) el.textContent = text;
}
export const foundCount = () => (G.pair ? G.pair.diffs.filter((d) => d.found).length : 0);
export const leftCount = () => (G.pair ? G.pair.diffs.length - foundCount() : 0);

function beginPair(theme, seed, diffCount, label, timeLimit) {
  G.theme = theme;
  G.pair = generatePair(theme, seed, diffCount);
  G.pairLabel = label;
  G.phase = 'play';
  G.mistakes = 0; G.combo = 0; G.bestCombo = 0;
  G.hintsLeft = 3; G.elapsed = 0;
  G.timeLeft = timeLimit; G.timeTotal = timeLimit;
  G.ripples = []; G.hintPulse = null; G.lastTickSecond = -1;
  G.message = `Find ${diffCount} differences — click either picture.`;
  G.messageT = 4;
  setStatus(`${label}. ${diffCount} differences to find.`);
}

export function startCampaign(level) {
  G.mode = 'campaign'; G.screen = 'play'; G.level = level; G.score = 0;
  const diffs = levelDiffs(level);
  beginPair(levelTheme(level), 5000 + level * 131 + G.seedBase, diffs,
    `Level ${level + 1} of ${CAMPAIGN_LEVELS} · ${levelTheme(level).name} ${levelVariant(level) + 1}/10`,
    75 + diffs * 18);
}
export function startDaily(date = new Date()) {
  G.mode = 'daily'; G.screen = 'play'; G.score = 0;
  const key = date.toISOString().slice(0, 10);
  const seed = hashSeed('daily-' + key);
  beginPair(THEMES[seed % THEMES.length], seed, 7,
    `Daily Pair · ${key} · ${THEMES[seed % THEMES.length].name}`, 240);
}
export function startBlitz() {
  G.mode = 'blitz'; G.screen = 'play'; G.score = 0; G.blitzPairs = 0;
  G.blitzSeed = 90000 + G.seedBase * 17;
  nextBlitzPair(60);
}
function nextBlitzPair(timeLeft) {
  const seed = G.blitzSeed += 977;
  const theme = THEMES[seed % THEMES.length];
  const keepScore = G.score;
  beginPair(theme, seed, 5, `Timed Blitz · pair ${G.blitzPairs + 1} · ${theme.name}`, timeLeft);
  G.score = keepScore;
  G.message = G.blitzPairs ? 'Pair cleared! +5 seconds — keep going!' : '60 seconds! Clear pairs for +5s each.';
  G.messageT = 3;
}
export function startZen(seed = Math.floor(Math.random() * 1e9)) {
  G.mode = 'zen'; G.screen = 'play'; G.score = 0;
  const theme = THEMES[seed % THEMES.length];
  beginPair(theme, seed, 7, `Zen Pair · ${theme.name} · no timer`, null);
}

export function guess(panel, x, y) {
  if (G.screen !== 'play' || G.phase !== 'play' || !G.pair) return 'ignored';
  const hit = G.pair.diffs.find((d) => !d.found && Math.hypot(d.x - x, d.y - y) <= d.r);
  if (hit) {
    hit.found = true;
    G.combo += 1; G.bestCombo = Math.max(G.bestCombo, G.combo);
    const gain = 100 + (G.combo - 1) * 25;
    G.score += gain;
    G.progress.stats.found += 1; saveProgress();
    G.ripples.push({ panel, x: hit.x, y: hit.y, t: 0, good: true });
    G.message = `${diffLabel(hit.kind)}! +${gain}  ·  ${leftCount()} left`;
    G.messageT = 2.6;
    sfx.found(G.combo);
    setStatus(`Found: ${diffLabel(hit.kind)}. ${foundCount()} of ${G.pair.diffs.length} found, ${leftCount()} left.`);
    if (leftCount() === 0) pairCleared();
    return 'found';
  }
  const already = G.pair.diffs.find((d) => d.found && Math.hypot(d.x - x, d.y - y) <= d.r);
  if (already) { G.message = 'Already marked — keep hunting.'; G.messageT = 1.6; return 'already'; }
  G.mistakes += 1; G.combo = 0;
  G.score = Math.max(0, G.score - 50);
  if (G.timeLeft !== null && G.mode !== 'blitz') G.timeLeft = Math.max(1, G.timeLeft - 3);
  if (G.mode === 'blitz' && G.timeLeft !== null) G.timeLeft = Math.max(1, G.timeLeft - 2);
  G.progress.stats.mistakes += 1; saveProgress();
  G.ripples.push({ panel, x, y, t: 0, good: false });
  G.message = G.timeLeft !== null ? 'Not there. −50 points, −time.' : 'Not there. −50 points.';
  G.messageT = 2;
  sfx.wrong();
  setStatus(`Wrong spot. ${leftCount()} differences remain.`);
  return 'wrong';
}

function pairCleared() {
  G.progress.stats.pairs += 1;
  const timeBonus = G.timeLeft !== null ? Math.round(G.timeLeft) * 5 : 0;
  G.score += timeBonus;
  if (G.mode === 'blitz') {
    G.blitzPairs += 1;
    G.progress.stats.blitzBest = Math.max(G.progress.stats.blitzBest, G.score);
    saveProgress();
    sfx.win();
    nextBlitzPair(Math.min(75, (G.timeLeft || 0) + 5));
    return;
  }
  G.starsEarned = G.mistakes === 0 && G.hintsLeft === 3 ? 3
    : G.mistakes <= 3 ? 2 : 1;
  if (G.mode === 'campaign') {
    const prev = G.progress.stars[G.level] || 0;
    G.progress.stars[G.level] = Math.max(prev, G.starsEarned);
    G.progress.best[G.level] = Math.max(G.progress.best[G.level] || 0, G.score);
    G.progress.unlocked = Math.min(CAMPAIGN_LEVELS, Math.max(G.progress.unlocked, G.level + 2));
  }
  saveProgress();
  G.phase = 'win';
  G.message = 'Pair solved!';
  sfx.win();
  setStatus(`Pair solved with ${G.starsEarned} stars. Score ${G.score}.`);
}

export function useHint() {
  if (G.phase !== 'play' || !G.pair) return false;
  if (G.hintsLeft <= 0) { G.message = 'No hints left on this pair.'; G.messageT = 2; return false; }
  const open = G.pair.diffs.filter((d) => !d.found);
  if (!open.length) return false;
  G.hintsLeft -= 1;
  G.score = Math.max(0, G.score - 30);
  G.hintPulse = { diff: open[0], t: 0 };
  G.progress.stats.hints += 1; saveProgress();
  G.message = 'Hint: watch the amber ring… (−30)';
  G.messageT = 2.4;
  sfx.hint();
  return true;
}

export function restart() {
  if (G.mode === 'campaign') startCampaign(G.level);
  else if (G.mode === 'daily') startDaily();
  else if (G.mode === 'blitz') startBlitz();
  else startZen();
}
export function nextLevel() {
  if (G.mode === 'campaign') startCampaign(Math.min(CAMPAIGN_LEVELS - 1, G.level + 1));
  else if (G.mode === 'zen') startZen();
  else if (G.mode === 'daily') startZen();
  else startBlitz();
}

export function update(dt) {
  G.messageT = Math.max(0, G.messageT - dt);
  G.ripples = G.ripples.filter((r) => (r.t += dt) < 0.85);
  if (G.hintPulse && (G.hintPulse.t += dt) > 2.4) G.hintPulse = null;
  if (G.screen !== 'play' || G.phase !== 'play') return;
  G.elapsed += dt;
  if (G.timeLeft !== null) {
    G.timeLeft -= dt;
    const sec = Math.ceil(G.timeLeft);
    if (sec <= 5 && sec > 0 && sec !== G.lastTickSecond) { G.lastTickSecond = sec; sfx.tick(); }
    if (G.timeLeft <= 0) {
      G.timeLeft = 0;
      G.phase = 'over';
      if (G.mode === 'blitz') {
        G.progress.stats.blitzBest = Math.max(G.progress.stats.blitzBest, G.score);
        saveProgress();
      }
      sfx.lose();
      setStatus(G.mode === 'blitz'
        ? `Time! ${G.blitzPairs} pairs cleared, score ${G.score}.`
        : `Time up with ${leftCount()} differences unfound.`);
    }
  }
}

export function ensurePreview() {
  if (!G.preview) {
    const theme = THEMES[9];
    G.preview = { theme, pair: generatePair(theme, 424242, 7) };
    G.preview.pair.diffs.slice(0, 3).forEach((d) => { d.found = true; });
  }
  return G.preview;
}
