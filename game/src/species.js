// Emberwater species table: every fish is an original invention of this lake.
// rarity 1 (common) .. 5 (legendary); value is coins per kilogram, roughly.
export const SPECIES = [
  { id: 'minnow',  name: 'Ember Minnow',   rarity: 1, kg: [0.2, 0.7],  coins: 6,  len: 52,  body: '#f2a541', belly: '#ffe3ae', fin: '#c96a1e', pattern: 'stripe' },
  { id: 'perch',   name: 'Pine Perch',     rarity: 1, kg: [0.4, 1.4],  coins: 9,  len: 74,  body: '#7fb069', belly: '#e8f3c9', fin: '#4c7a3f', pattern: 'bars' },
  { id: 'dace',    name: 'Silver Dace',    rarity: 1, kg: [0.3, 1.1],  coins: 8,  len: 66,  body: '#b8c9d4', belly: '#f4f8fa', fin: '#7d97a6', pattern: 'stripe' },
  { id: 'trout',   name: 'Copper Trout',   rarity: 2, kg: [0.8, 2.6],  coins: 14, len: 96,  body: '#c97b4a', belly: '#f6d7b8', fin: '#8f4f27', pattern: 'spots' },
  { id: 'bream',   name: 'Lantern Bream',  rarity: 2, kg: [0.9, 3.0],  coins: 15, len: 92,  body: '#e9c46a', belly: '#fdf0c8', fin: '#c79a2e', pattern: 'scales' },
  { id: 'pike',    name: 'Reed Pike',      rarity: 3, kg: [1.6, 4.8],  coins: 20, len: 132, body: '#5b8e7d', belly: '#d9ead3', fin: '#38614f', pattern: 'spots' },
  { id: 'catfish', name: 'Dusk Catfish',   rarity: 3, kg: [2.0, 6.5],  coins: 22, len: 128, body: '#5d5a8a', belly: '#cfcbe8', fin: '#3d3a63', pattern: 'whiskers' },
  { id: 'koi',     name: 'Blossom Koi',    rarity: 3, kg: [1.2, 3.8],  coins: 26, len: 104, body: '#f4f1de', belly: '#ffffff', fin: '#e07a5f', pattern: 'blotches' },
  { id: 'sturgeon',name: 'Stone Sturgeon', rarity: 4, kg: [4.0, 11.0], coins: 30, len: 168, body: '#6c757d', belly: '#ced4da', fin: '#495057', pattern: 'plates' },
  { id: 'moon',    name: 'Moonlace Eel',   rarity: 4, kg: [1.5, 4.2],  coins: 38, len: 150, body: '#a8dadc', belly: '#f1faee', fin: '#457b9d', pattern: 'glow' },
  { id: 'sun',     name: 'Sunforge Carp',  rarity: 4, kg: [3.0, 8.5],  coins: 36, len: 142, body: '#f4842c', belly: '#ffd9a0', fin: '#b54e12', pattern: 'scales' },
  { id: 'aurora',  name: 'Aurora Salmon',  rarity: 5, kg: [2.5, 7.0],  coins: 60, len: 138, body: '#7bd3c3', belly: '#e6fff7', fin: '#e56b9f', pattern: 'glow' },
  { id: 'king',    name: 'Ember King',     rarity: 5, kg: [6.0, 14.0], coins: 75, len: 190, body: '#d90429', belly: '#ffb3a7', fin: '#7f1d1d', pattern: 'crown' },
];

export const BAITS = [
  { name: 'Worm Tin',        note: 'honest worms',        luck: 0 },
  { name: 'Honey Grubs',     note: 'rare fish notice',    luck: 1 },
  { name: 'Starlight Paste', note: 'legends come close',  luck: 2 },
];

export const SHOP = [
  { key: 'bait',  label: 'BAIT',  tiers: ['Worm Tin', 'Honey Grubs', 'Starlight Paste'], prices: [0, 40, 110], effect: 'rarer fish bite' },
  { key: 'rod',   label: 'ROD',   tiers: ['Pine Rod', 'Cedar Rod', 'Emberglass Rod'],    prices: [0, 55, 140], effect: 'casts farther, reels faster' },
  { key: 'line',  label: 'LINE',  tiers: ['Cotton Line', 'Braided Line', 'Moonthread'],  prices: [0, 45, 120], effect: 'tension forgives more' },
  { key: 'float', label: 'FLOAT', tiers: ['Cork Float', 'Painted Float', 'Bell Float'], prices: [0, 35, 90],  effect: 'longer strike window' },
];

export const SPOTS = [
  { name: 'Emberwater Dock', unlock: 0, tint: '#0e7c86', deep: '#083f57', skyShift: 0 },
  { name: 'Pine Shadow',     unlock: 4, tint: '#0a6e63', deep: '#06384a', skyShift: -0.08 },
  { name: 'Kingsdeep',       unlock: 8, tint: '#14507e', deep: '#0a2a4a', skyShift: 0.1 },
];

export function pickSpecies(rand, luck, spotIndex) {
  const weights = SPECIES.map((s) => {
    let w = Math.pow(0.42, s.rarity - 1);
    if (s.rarity >= 4) w *= 1 + luck * 1.6 + spotIndex * 0.7;
    if (s.rarity === 5) w *= 1 + luck * 1.2;
    return w;
  });
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = rand() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

export function rollWeight(rand, species) {
  const [lo, hi] = species.kg;
  const kg = lo + (hi - lo) * Math.pow(rand(), 1.35);
  return Math.round(kg * 10) / 10;
}

export function fishValue(species, kg) {
  return Math.max(2, Math.round(kg * species.coins * (0.9 + species.rarity * 0.08)));
}
