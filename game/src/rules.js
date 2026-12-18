// rules.js — lane scoring: base power, suit counters, resonance pairs,
// the Full Sky rainbow bonus, auras, soak and comeback effects.
// Pure functions over plain card objects; the UI and the opponent both
// read lane totals from here so what you see is what clashes.
import { SUITS } from './cards.js';

export const LANES = [
  { id: 'west', name: 'West Mast', icon: '⚑' },
  { id: 'bell', name: 'Harbour Bell', icon: '♪' },
  { id: 'east', name: 'East Mast', icon: '⚐' },
];
export const MAX_PER_LANE = 3;

// How many of a suit a side fields in a lane (Twin Kites count twice).
export function suitCount(cards, suit) {
  return cards.reduce((n, c) => n + (c.suit === suit ? (c.effect === 'twin' ? 2 : 1) : 0), 0);
}

export function resonanceBonus(cards) {
  let bonus = 0;
  for (const suit of Object.keys(SUITS)) {
    const n = suitCount(cards, suit);
    if (n >= 3) bonus += 5;
    else if (n === 2) bonus += 2;
  }
  return bonus;
}

export function fullSkyBonus(cards) {
  const suits = new Set(cards.map((c) => c.suit));
  return suits.size >= 3 ? 3 : 0;
}

// +2 for each of your suits that counters a suit the enemy fields here.
export function counterBonus(mine, theirs) {
  let bonus = 0;
  for (const suit of Object.keys(SUITS)) {
    if (suitCount(mine, suit) > 0 && suitCount(theirs, SUITS[suit].counters) > 0) bonus += 2;
  }
  return bonus;
}

export function cardPower(card, mine, theirs, behind) {
  let power = card.power - card.wear;
  if (card.effect === 'soak') power += 0; // soak hits the enemy, below
  if (theirs.some((c) => c.effect === 'soak') && card.suit === 'kite') power -= 2;
  if (mine.some((c) => c !== card && c.effect === 'aura' && c.suit === card.suit)) power += 1;
  if (card.effect === 'comeback' && behind) power += 2;
  return Math.max(0, power);
}

// Full breakdown of one side of one lane, for the score pips and log.
export function laneBreakdown(mine, theirs) {
  const rawMine = mine.reduce((n, c) => n + Math.max(0, c.power - c.wear), 0);
  const rawTheirs = theirs.reduce((n, c) => n + Math.max(0, c.power - c.wear), 0);
  const behind = rawMine < rawTheirs;
  const base = mine.reduce((n, c) => n + cardPower(c, mine, theirs, behind), 0);
  const resonance = resonanceBonus(mine);
  const fullSky = fullSkyBonus(mine);
  const counter = counterBonus(mine, theirs);
  return { base, resonance, fullSky, counter, total: base + resonance + fullSky + counter };
}

export function laneTotals(lane) {
  return {
    you: laneBreakdown(lane.you, lane.vex),
    vex: laneBreakdown(lane.vex, lane.you),
  };
}

// Damage a lane winner deals: the margin, capped so one lane cannot
// end the duel from full life.
export function clashDamage(winnerTotal, loserTotal) {
  return Math.min(5, Math.max(0, winnerTotal - loserTotal));
}

export function winnerOf(youLife, vexLife) {
  if (vexLife <= 0 && youLife > 0) return 'you';
  if (youLife <= 0 && vexLife > 0) return 'vex';
  if (youLife <= 0 && vexLife <= 0) return youLife >= vexLife ? 'you' : 'vex';
  return null;
}
