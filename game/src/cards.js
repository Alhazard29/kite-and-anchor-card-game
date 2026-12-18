// cards.js — the four suits, the card catalogue and deck building.
// Suits are told apart by shape AND colour, never by text alone:
// Kite is a coral triangle, Anchor a teal disc, Gust a gold diamond,
// Rain a violet square. Each suit counters the next in the cycle.
export const SUITS = {
  kite:   { name: 'Kite',   shape: '▲', colour: '#ff6b57', deep: '#8f2b1d', counters: 'anchor' },
  anchor: { name: 'Anchor', shape: '●', colour: '#2ec4b6', deep: '#0d5a52', counters: 'gust' },
  gust:   { name: 'Gust',   shape: '◆', colour: '#ffc53d', deep: '#8a5a00', counters: 'rain' },
  rain:   { name: 'Rain',   shape: '■', colour: '#9b7bff', deep: '#46308f', counters: 'kite' },
};
export const SUIT_KEYS = Object.keys(SUITS);

// effect tags: draw (draw a card), wind (gain energy), aura (same-suit
// friends in the lane +1), soak (enemy Kites in the lane -2),
// twin (counts as two of its suit for resonance), shield (survives
// being blown away once), comeback (+2 while your lane is behind).
export const CATALOGUE = [
  { id: 'kite-pup',       name: 'Kite Pup',       suit: 'kite',   cost: 1, power: 2, text: 'Eager. Slightly tangled.', copies: 3 },
  { id: 'storm-kite',     name: 'Storm Kite',     suit: 'kite',   cost: 3, power: 5, text: 'It has seen weather.', copies: 2 },
  { id: 'twin-kites',     name: 'Twin Kites',     suit: 'kite',   cost: 2, power: 3, effect: 'twin', text: 'Counts as two Kites.', copies: 2 },
  { id: 'paper-admiral',  name: 'Paper Admiral',  suit: 'kite',   cost: 3, power: 4, effect: 'draw', text: 'Draw a card.', copies: 1 },
  { id: 'harbour-anchor', name: 'Harbour Anchor', suit: 'anchor', cost: 2, power: 3, text: 'Holds the harbour down.', copies: 3 },
  { id: 'deep-anchor',    name: 'Deep Anchor',    suit: 'anchor', cost: 3, power: 5, text: 'The seabed respects it.', copies: 2 },
  { id: 'ballast',        name: 'Old Ballast',    suit: 'anchor', cost: 1, power: 3, effect: 'shield', text: 'Survives one blow-away.', copies: 2 },
  { id: 'iron-grandma',   name: 'Iron Grandmother', suit: 'anchor', cost: 4, power: 6, effect: 'aura', text: 'Your Anchors here +1.', copies: 1 },
  { id: 'trade-gust',     name: 'Trade Gust',     suit: 'gust',   cost: 1, power: 2, text: 'Arrives with the cargo.', copies: 3 },
  { id: 'tailwind',       name: 'Tailwind',       suit: 'gust',   cost: 2, power: 3, effect: 'wind', text: 'Gain 1 Wind.', copies: 2 },
  { id: 'sister-cyclone', name: 'Sister Cyclone', suit: 'gust',   cost: 3, power: 3, effect: 'comeback', text: '+2 while behind here.', copies: 2 },
  { id: 'drizzle',        name: 'Drizzle',        suit: 'rain',   cost: 1, power: 2, text: 'Polite, persistent.', copies: 3 },
  { id: 'cloudburst',     name: 'Cloudburst',     suit: 'rain',   cost: 2, power: 4, text: 'No warning. All at once.', copies: 2 },
  { id: 'monsoon-uncle',  name: 'Monsoon Uncle',  suit: 'rain',   cost: 4, power: 5, effect: 'soak', text: 'Enemy Kites here -2.', copies: 1 },
  { id: 'rainbow-regatta', name: 'Rainbow Regatta', suit: 'gust', cost: 4, power: 4, effect: 'draw', text: 'Draw a card. Festive.', copies: 1 },
];

let serial = 0;
export function makeCard(defId) {
  const def = CATALOGUE.find((c) => c.id === defId);
  return { ...def, uid: ++serial, wear: 0, shieldUsed: false };
}

export function buildDeck(rng) {
  const deck = [];
  for (const def of CATALOGUE) for (let i = 0; i < def.copies; i++) deck.push(makeCard(def.id));
  return shuffle(deck, rng);
}

export function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Small seeded RNG so screenshot scenes and tests are reproducible.
export function seededRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
