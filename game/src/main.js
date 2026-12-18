// main.js — game state and turn flow: deal, play cards to lanes,
// Vex answers with her telegraphed plan, all three lanes clash, hulls
// take damage, and the duel ends in a win or loss screen. Mouse and
// keyboard both drive the same actions. Hash scenes (#table, #win,
// #loss) stage deterministic real renders for screenshots.
import { buildDeck, makeCard, seededRng } from './cards.js';
import { LANES, MAX_PER_LANE, clashDamage, laneTotals, winnerOf } from './rules.js';
import { DIFFICULTIES, playVexTurn, telegraphIntent } from './opponent.js';
import { legendHtml, renderTable, renderEnd, showScreen, floater } from './render.js';
import { sfx, setMuted, isMuted } from './sound.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let difficulty = 'gale';
let state = null;
let ui = { selectedUid: null, busy: false, log: '', intent: '', justPlayed: null, clashing: -1 };
let rng = Math.random;

function newDuel(seed) {
  rng = seed ? seededRng(seed) : Math.random;
  const vexLife = DIFFICULTIES[difficulty].vexLife;
  state = {
    round: 1, youLife: 22, youMaxLife: 22, vexLife, vexMaxLife: vexLife,
    wind: 4, windMax: 4, vexWind: 4,
    deck: buildDeck(rng), vexDeck: buildDeck(rng),
    hand: [], vexHand: [],
    lanes: LANES.map(() => ({ you: [], vex: [] })),
    stats: { cardsPlayed: 0, biggestClash: 0 },
  };
  drawCards('you', 5);
  drawCards('vex', 5);
  ui = { selectedUid: null, busy: false, justPlayed: null, clashing: -1,
    log: 'Your move, Captain. Pick a card, then a lane.', intent: telegraphIntent(state, difficulty) };
}

function drawCards(who, count) {
  const deck = who === 'you' ? state.deck : state.vexDeck;
  const hand = who === 'you' ? state.hand : state.vexHand;
  for (let i = 0; i < count && deck.length && hand.length < 7; i++) hand.push(deck.pop());
}

function refresh() { renderTable(state, ui); }

function playCard(card, laneIndex) {
  const lane = state.lanes[laneIndex];
  if (ui.busy || card.cost > state.wind || lane.you.length >= MAX_PER_LANE) return false;
  state.wind -= card.cost;
  state.hand = state.hand.filter((c) => c.uid !== card.uid);
  lane.you.push(card);
  state.stats.cardsPlayed++;
  ui.selectedUid = null;
  ui.justPlayed = card.uid;
  ui.log = `${card.name} takes the ${LANES[laneIndex].name}.`;
  if (card.effect === 'wind') { state.wind += 1; ui.log += ' Tailwind: +1 Wind.'; }
  if (card.effect === 'draw') { drawCards('you', 1); ui.log += ' You draw a card.'; }
  sfx.play();
  refresh();
  return true;
}

// One lane clash: margin damage, losing cards blow away (a shielded
// Ballast stays), winning cards wear by 1 and fall at 0 power.
function resolveLane(index) {
  const lane = state.lanes[index];
  const totals = laneTotals(lane);
  const notes = [];
  if (totals.you.total === totals.vex.total) {
    if (totals.you.total > 0) notes.push(`${LANES[index].name} is dead even at ${totals.you.total}.`);
    return notes;
  }
  const youWin = totals.you.total > totals.vex.total;
  const damage = clashDamage(Math.max(totals.you.total, totals.vex.total),
    Math.min(totals.you.total, totals.vex.total));
  state.stats.biggestClash = Math.max(state.stats.biggestClash, damage);
  if (youWin) state.vexLife -= damage; else state.youLife -= damage;
  notes.push(`${LANES[index].name}: ${totals.you.total}–${totals.vex.total}, `
    + `${youWin ? 'Vex' : 'you'} take${youWin ? 's' : ''} ${damage}.`);
  const losers = youWin ? lane.vex : lane.you;
  const winners = youWin ? lane.you : lane.vex;
  const survivors = losers.filter((c) => c.effect === 'shield' && !c.shieldUsed
    && (c.shieldUsed = true));
  if (youWin) lane.vex = survivors; else lane.you = survivors;
  for (const card of winners) card.wear += 1;
  const kept = winners.filter((c) => c.power - c.wear > 0);
  if (youWin) lane.you = kept; else lane.vex = kept;
  floater(`-${damage} hull`, 18 + index * 32, youWin ? 16 : 72, youWin);
  return notes;
}

async function endTurn() {
  if (ui.busy || !state) return;
  ui.busy = true; ui.selectedUid = null;
  ui.log = 'Vex answers…'; refresh();
  await wait(650);
  const moves = playVexTurn(state, difficulty, rng);
  ui.log = moves.length
    ? moves.map((m) => `Vex plays ${m.card.name} to the ${LANES[m.lane].name}.`).join(' ')
    : 'Vex holds her cards and watches.';
  if (moves.length) sfx.play();
  refresh();
  await wait(950);
  const notes = [];
  for (let i = 0; i < LANES.length; i++) {
    ui.clashing = i; refresh(); sfx.clash();
    notes.push(...resolveLane(i));
    await wait(620);
  }
  ui.clashing = -1;
  const winner = winnerOf(state.youLife, state.vexLife);
  if (winner) return finishDuel(winner === 'you');
  state.round++;
  state.windMax = Math.min(7, 4 + Math.floor((state.round - 1) / 2));
  state.wind = state.windMax;
  state.vexWind = Math.max(3, state.windMax - 1);
  drawCards('you', 2);
  drawCards('vex', difficulty === 'tempest' ? 2 : 1);
  ui.busy = false;
  ui.log = `${notes.join(' ')} Round ${state.round}: your move.`;
  ui.intent = telegraphIntent(state, difficulty);
  sfx.deal();
  refresh();
}

function finishDuel(won) {
  ui.busy = false;
  renderEnd(state, won);
  showScreen('end');
  if (won) sfx.win(); else sfx.lose();
}

function startDuel() {
  newDuel();
  showScreen('table');
  sfx.deal(); sfx.gull();
  refresh();
}

// ---- input: mouse and keyboard drive the same actions ----
$('hand').addEventListener('click', (event) => {
  const el = event.target.closest('.card');
  if (!el || ui.busy) return;
  const card = state.hand.find((c) => c.uid === Number(el.dataset.uid));
  if (!card || card.cost > state.wind) return;
  ui.selectedUid = ui.selectedUid === card.uid ? null : card.uid;
  sfx.select();
  refresh();
});
$('lanes').addEventListener('click', (event) => {
  const laneEl = event.target.closest('.lane');
  if (!laneEl || ui.selectedUid === null) return;
  const card = state.hand.find((c) => c.uid === ui.selectedUid);
  if (card) playCard(card, Number(laneEl.dataset.lane));
});
$('end-turn-btn').addEventListener('click', endTurn);
$('start-btn').addEventListener('click', startDuel);
$('again-btn').addEventListener('click', startDuel);
$('title-btn').addEventListener('click', () => showScreen('title'));
$('help-btn').addEventListener('click', () => $('help-overlay').classList.remove('hidden'));
$('help-close').addEventListener('click', () => $('help-overlay').classList.add('hidden'));
$('mute-btn').addEventListener('click', toggleMute);
function toggleMute() {
  setMuted(!isMuted());
  $('mute-btn').textContent = isMuted() ? '✕ Muted' : '♪ Sound';
}
document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') return toggleMute();
  if (key === 'h') return $('help-overlay').classList.toggle('hidden');
  if (!$('title-screen').classList.contains('hidden') && (key === 'enter' || key === ' ')) return startDuel();
  if (!$('end-screen').classList.contains('hidden') && key === 'enter') return startDuel();
  if (!state || ui.busy) return;
  if (key >= '1' && key <= '7') {
    const card = state.hand[Number(key) - 1];
    if (card && card.cost <= state.wind) { ui.selectedUid = card.uid; sfx.select(); refresh(); }
  } else if (['a', 's', 'd'].includes(key) && ui.selectedUid !== null) {
    const card = state.hand.find((c) => c.uid === ui.selectedUid);
    if (card) playCard(card, 'asd'.indexOf(key));
  } else if (key === ' ' || key === 'enter') {
    event.preventDefault();
    endTurn();
  }
});

// ---- title setup ----
$('title-legend').innerHTML = legendHtml();
$('help-legend').innerHTML = legendHtml();
$('difficulty-row').innerHTML = Object.entries(DIFFICULTIES).map(([key, d]) =>
  `<button class="diff-btn ${key === difficulty ? 'chosen' : ''}" data-diff="${key}">
     <b>${d.label}</b><span>${d.blurb} Vex hull ${d.vexLife}.</span></button>`).join('');
$('difficulty-row').addEventListener('click', (event) => {
  const btn = event.target.closest('.diff-btn');
  if (!btn) return;
  difficulty = btn.dataset.diff;
  document.querySelectorAll('.diff-btn').forEach((b) => b.classList.toggle('chosen', b === btn));
  sfx.select();
});

// ---- deterministic screenshot scenes (real renders of this code) ----
function stageScene(name) {
  difficulty = 'gale';
  newDuel(20261218);
  if (name === 'title') return showScreen('title');
  // A rich mid-duel table: both hands, all lanes contested, bonuses live.
  state.round = 4; state.youLife = 14; state.vexLife = 11;
  state.wind = 3; state.windMax = 5; state.vexWind = 5;
  state.lanes = [
    { you: [makeCard('storm-kite'), makeCard('twin-kites')], vex: [makeCard('harbour-anchor'), makeCard('drizzle')] },
    { you: [makeCard('iron-grandma'), makeCard('ballast')], vex: [makeCard('sister-cyclone'), makeCard('trade-gust')] },
    { you: [makeCard('cloudburst')], vex: [makeCard('monsoon-uncle'), makeCard('kite-pup')] },
  ];
  state.hand = [makeCard('paper-admiral'), makeCard('tailwind'), makeCard('deep-anchor'),
    makeCard('rainbow-regatta'), makeCard('kite-pup')];
  state.vexHand = [makeCard('storm-kite'), makeCard('cloudburst'), makeCard('harbour-anchor'), makeCard('drizzle')];
  state.stats = { cardsPlayed: 11, biggestClash: 5 };
  ui.log = 'Harbour Bell: resonance holds. Counter Vex before she strikes the East Mast!';
  ui.intent = telegraphIntent(state, difficulty);
  ui.selectedUid = state.hand[0].uid;
  if (name === 'table') { showScreen('table'); return refresh(); }
  if (name === 'win') { state.vexLife = 0; state.youLife = 9; renderEnd(state, true); return showScreen('end'); }
  if (name === 'loss') { state.youLife = 0; state.vexLife = 7; renderEnd(state, false); return showScreen('end'); }
}
const scene = location.hash.replace('#', '');
if (['title', 'table', 'win', 'loss'].includes(scene)) stageScene(scene);
else showScreen('title');
