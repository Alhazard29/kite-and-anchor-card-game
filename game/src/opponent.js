// opponent.js — Captain Vex, the rival harbourmaster. Her hand is
// face-up and her intent is telegraphed before you play, so every one
// of her choices can be read and countered. Difficulty changes how
// carefully she searches: Breeze plays the first decent card, Gale
// scores every play, Tempest also values counters and resonance.
import { LANES, MAX_PER_LANE, laneBreakdown } from './rules.js';

export const DIFFICULTIES = {
  breeze: { label: 'Breeze', vexLife: 16, blurb: 'A friendly first duel.' },
  gale: { label: 'Gale', vexLife: 18, blurb: 'Vex plays to win lanes.' },
  tempest: { label: 'Tempest', vexLife: 20, blurb: 'Vex hunts your counters.' },
};

// Score one hypothetical Vex play: lane swing she gains, plus a taste
// for finishing lanes she is losing and for cheap efficiency.
export function scorePlay(state, card, laneIndex, difficulty) {
  const lane = state.lanes[laneIndex];
  if (lane.vex.length >= MAX_PER_LANE) return -Infinity;
  const before = laneBreakdown(lane.vex, lane.you).total - laneBreakdown(lane.you, lane.vex).total;
  const after = laneBreakdown([...lane.vex, card], lane.you).total
    - laneBreakdown(lane.you, [...lane.vex, card]).total;
  let score = (after - before) * 2 - card.cost * 0.4;
  if (before < 0 && after >= 0) score += 3; // flipping a lost lane
  if (difficulty === 'tempest') {
    const b = laneBreakdown([...lane.vex, card], lane.you);
    score += b.counter * 0.8 + b.resonance * 0.6 + b.fullSky;
  }
  return score;
}

export function bestPlay(state, difficulty) {
  let best = null;
  for (const card of state.vexHand) {
    if (card.cost > state.vexWind) continue;
    for (let lane = 0; lane < LANES.length; lane++) {
      const score = scorePlay(state, card, lane, difficulty);
      if (score > -Infinity && (!best || score > best.score)) best = { card, lane, score };
    }
  }
  return best;
}

// The telegraphed intent shown during your turn: where Vex means to
// strike, in words a player can plan around.
export function telegraphIntent(state, difficulty) {
  const plan = bestPlay(state, difficulty);
  if (!plan) return 'Vex is watching the wind…';
  const lane = LANES[plan.lane].name;
  if (difficulty === 'breeze') return `Vex drifts toward the ${lane}.`;
  return `Vex intends to strike the ${lane} with ${plan.card.name}.`;
}

// Play out Vex's whole turn, returning the moves for the log/animation.
export function playVexTurn(state, difficulty, rng) {
  const moves = [];
  let guard = 0;
  while (guard++ < 8) {
    let plan = bestPlay(state, difficulty);
    if (!plan) break;
    if (difficulty === 'breeze' && rng() < 0.45) {
      const affordable = state.vexHand.filter((c) => c.cost <= state.vexWind);
      const card = affordable[Math.floor(rng() * affordable.length)];
      const open = LANES.map((_, i) => i).filter((i) => state.lanes[i].vex.length < MAX_PER_LANE);
      if (card && open.length) plan = { card, lane: open[Math.floor(rng() * open.length)], score: 0 };
    }
    if (plan.score <= 0 && moves.length > 0) break;
    state.vexWind -= plan.card.cost;
    state.vexHand = state.vexHand.filter((c) => c.uid !== plan.card.uid);
    state.lanes[plan.lane].vex.push(plan.card);
    moves.push(plan);
    if (plan.card.effect === 'wind') state.vexWind += 1;
    if (plan.card.effect === 'draw' && state.vexDeck.length) state.vexHand.push(state.vexDeck.pop());
  }
  return moves;
}
