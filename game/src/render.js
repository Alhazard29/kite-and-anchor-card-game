// render.js — DOM rendering for cards, lanes, hands, life totals and
// the suit legend. Everything is rebuilt from state each render; CSS
// animations (deal, snap, blown away) give cards their weight.
import { SUITS } from './cards.js';
import { LANES, laneTotals } from './rules.js';

const $ = (id) => document.getElementById(id);

export function legendHtml() {
  return Object.values(SUITS).map((suit) => {
    const beaten = SUITS[suit.counters];
    return `<span class="legend-chip" style="border-color:${suit.colour}">
      <span class="shape" style="color:${suit.colour}">${suit.shape}</span>${suit.name}
      <span class="beats">beats <span style="color:${beaten.colour}">${beaten.shape}</span> ${beaten.name}</span></span>`;
  }).join('');
}

export function cardHtml(card, extraClass = '', index = 0) {
  const suit = SUITS[card.suit];
  const shownPower = Math.max(0, card.power - card.wear);
  const wear = card.wear > 0 ? `<span class="wear-pips">${'✕'.repeat(card.wear)}</span>` : '';
  const shield = card.effect === 'shield' && !card.shieldUsed ? '<span class="wear-pips" style="color:#0d5a52">⛨</span>' : '';
  return `<div class="card ${extraClass}" data-uid="${card.uid}" style="border-color:${suit.colour};animation-delay:${index * 70}ms"
      title="${card.name} — ${suit.name}, cost ${card.cost}, power ${shownPower}. ${card.text}">
    <span class="cost">${card.cost}</span>${wear}${shield}
    <div class="suit-shape" style="color:${suit.colour}">${suit.shape}</div>
    <div class="card-name">${card.name}</div>
    <div class="card-text">${card.text}</div>
    <div class="suit-name" style="color:${suit.deep}">${suit.shape} ${suit.name}</div>
    <span class="power" style="background:${suit.deep}">${shownPower}</span>
  </div>`;
}

function bonusLine(breakdown) {
  const parts = [];
  if (breakdown.resonance) parts.push(`resonance +${breakdown.resonance}`);
  if (breakdown.fullSky) parts.push(`Full Sky +${breakdown.fullSky}`);
  if (breakdown.counter) parts.push(`counter +${breakdown.counter}`);
  return parts.join(' · ');
}

export function renderTable(state, ui) {
  $('vex-life').textContent = Math.max(0, state.vexLife);
  $('you-life').textContent = Math.max(0, state.youLife);
  $('vex-life-fill').style.width = `${Math.max(0, state.vexLife / state.vexMaxLife * 100)}%`;
  $('you-life-fill').style.width = `${Math.max(0, state.youLife / state.youMaxLife * 100)}%`;
  $('vex-intent').textContent = ui.intent;
  $('round-num').textContent = state.round;
  $('log').textContent = ui.log;
  $('wind-pips').textContent = '◆'.repeat(state.wind) + '◇'.repeat(Math.max(0, state.windMax - state.wind));
  $('deck-count').textContent = `${state.deck.length} in deck`;
  $('end-turn-btn').disabled = ui.busy;

  $('vex-hand').innerHTML = state.vexHand.map((c, i) => cardHtml(c, 'mini', i)).join('')
    || '<span class="intent">Vex holds no cards</span>';

  $('lanes').innerHTML = state.lanes.map((lane, i) => {
    const totals = laneTotals(lane);
    const targetable = ui.selectedUid !== null && lane.you.length < 3 && !ui.busy;
    const side = (cards) => cards.length
      ? cards.map((c, j) => cardHtml(c, `board ${ui.justPlayed === c.uid ? 'played' : ''}`, j)).join('')
      : '<div class="empty-slot">·</div>';
    return `<div class="lane ${targetable ? 'targetable' : ''} ${ui.clashing === i ? 'clashing' : ''}" data-lane="${i}">
      <div class="lane-name">${LANES[i].icon} ${LANES[i].name}</div>
      <div class="lane-side">${side(lane.vex)}</div>
      <div class="lane-bonus">${bonusLine(totals.vex)}</div>
      <div class="lane-mid">
        <span class="lane-score ${totals.vex.total > totals.you.total ? 'winning' : ''}">${totals.vex.total}</span>
        <span class="lane-vs">⚔</span>
        <span class="lane-score ${totals.you.total > totals.vex.total ? 'winning' : ''}">${totals.you.total}</span>
      </div>
      <div class="lane-bonus">${bonusLine(totals.you)}</div>
      <div class="lane-side">${side(lane.you)}</div>
    </div>`;
  }).join('');

  $('hand').innerHTML = state.hand.map((c, i) => {
    const classes = ['dealt'];
    if (c.uid === ui.selectedUid) classes.push('selected');
    if (c.cost > state.wind || ui.busy) classes.push('unaffordable');
    return cardHtml(c, classes.join(' '), i);
  }).join('') || '<span class="intent">Your hand is empty — end the turn to draw.</span>';
}

export function floater(text, xPercent, yPercent, good = false) {
  const el = document.createElement('div');
  el.className = `floater ${good ? 'good' : ''}`;
  el.textContent = text;
  el.style.left = `${xPercent}%`;
  el.style.top = `${yPercent}%`;
  $('floaters').appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

export function showScreen(name) {
  for (const id of ['title-screen', 'table-screen', 'end-screen']) {
    $(id).classList.toggle('hidden', id !== `${name}-screen`);
  }
}

export function renderEnd(state, won) {
  $('end-title').textContent = won ? '⚑ VICTORY' : 'THE HARBOUR FALLS';
  $('end-title').style.color = won ? '#ffd873' : '#ff8a75';
  $('end-line').textContent = won
    ? 'Captain Vex strikes her colours. The Sky Harbour flies your kites tonight!'
    : 'Vex takes the harbour this time. Re-rig your kites and sail again, Captain.';
  $('end-stats').innerHTML = [
    [state.round, 'rounds'], [state.stats.cardsPlayed, 'cards played'],
    [state.stats.biggestClash, 'biggest clash'], [`${Math.max(0, state.youLife)}–${Math.max(0, state.vexLife)}`, 'final hulls'],
  ].map(([v, label]) => `<div class="stat-box"><b>${v}</b><span>${label}</span></div>`).join('');
  const shapes = ['▲', '◆', '■', '●'];
  const colours = ['#ff6b57', '#ffc53d', '#b79bff', '#2ec4b6'];
  $('end-kites').innerHTML = Array.from({ length: won ? 42 : 10 }, (_, i) =>
    `<span class="falling-kite" style="left:${(i * 37) % 100}%;font-size:${22 + (i % 5) * 9}px;
      color:${colours[i % 4]};animation-duration:${2.6 + (i % 7) * 0.5}s;animation-delay:${(i % 9) * 0.22}s">${shapes[i % 4]}</span>`).join('');
}
