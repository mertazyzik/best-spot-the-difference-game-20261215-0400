// Screenshot staging: ?shot=cover|title|play|win&seed=1 poses the real game.
import { G, startCampaign, startBlitz } from './game.js';

export function applyShot(shot, seed) {
  G.seedBase = seed || 1;
  if (shot === 'title') {
    G.screen = 'title';
    G.progress = { unlocked: 1, stars: {}, best: {},
      stats: { found: 0, pairs: 0, mistakes: 0, hints: 0, blitzBest: 0 } };
    return true;
  }
  if (shot === 'cover') {
    // Campaign level with 7 differences: 3 ringed, 4 still hiding.
    startCampaign(90); // 3 + 90/30 = 6 -> use level 120 for 7
    startCampaign(120);
    G.pair.diffs.slice(0, 3).forEach((d) => { d.found = true; });
    G.score = 375; G.combo = 3; G.mistakes = 1;
    G.message = 'Colour changed! +150  ·  4 left';
    G.messageT = 99;
    G.timeLeft = Math.round(G.timeTotal * 0.62);
    return true;
  }
  if (shot === 'play') {
    startBlitz();
    G.pair.diffs.slice(0, 2).forEach((d) => { d.found = true; });
    G.score = 225; G.combo = 2; G.blitzPairs = 1;
    G.pairLabel = G.pairLabel.replace('pair 1', 'pair 2');
    G.message = 'Pair cleared! +5 seconds — keep going!';
    G.messageT = 99;
    G.timeLeft = 41;
    return true;
  }
  if (shot === 'win') {
    startCampaign(120);
    G.pair.diffs.forEach((d) => { d.found = true; });
    G.score = 1240; G.mistakes = 1; G.bestCombo = 5; G.starsEarned = 2;
    G.phase = 'win';
    return true;
  }
  return false;
}
