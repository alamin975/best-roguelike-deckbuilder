// Card, relic and potion definitions. Effects are declarative numbers the
// combat engine reads; `up` is the upgraded value of each number, so the
// rest-site forge and the card text always agree.

export const CARDS = {
  spark:      { name: 'Spark Jab',      cost: 1, type: 'attack', rarity: 'starter', icon: '✦', hue: 24,
                fx: { dmg: 6 }, up: { dmg: 9 }, text: (v) => `Deal ${v.dmg} damage.` },
  ward:       { name: 'Ash Ward',       cost: 1, type: 'skill',  rarity: 'starter', icon: '⬢', hue: 210,
                fx: { block: 5 }, up: { block: 8 }, text: (v) => `Gain ${v.block} Block.` },
  cinder:     { name: 'Cinder Arc',     cost: 1, type: 'attack', rarity: 'common', icon: '⌒', hue: 16,
                fx: { dmg: 4, vuln: 1 }, up: { dmg: 6, vuln: 2 },
                text: (v) => `Deal ${v.dmg} damage. Apply ${v.vuln} Vulnerable.` },
  kindle:     { name: 'Kindle',         cost: 0, type: 'skill',  rarity: 'common', icon: '♨', hue: 38,
                fx: { energy: 1, exhaust: 1 }, up: { energy: 2 },
                text: (v) => `Gain ${v.energy} Energy. Exhaust.` },
  twin:       { name: 'Twin Flames',    cost: 1, type: 'attack', rarity: 'common', icon: '⚔', hue: 28,
                fx: { dmg: 4, hits: 2 }, up: { dmg: 5 },
                text: (v) => `Deal ${v.dmg} damage ${v.hits} times.` },
  soot:       { name: 'Soot Veil',      cost: 1, type: 'skill',  rarity: 'common', icon: '☁', hue: 260,
                fx: { block: 4, weakAll: 1 }, up: { block: 7, weakAll: 2 },
                text: (v) => `Gain ${v.block} Block. ALL enemies gain ${v.weakAll} Weak.` },
  lantern:    { name: 'Raise Lantern',  cost: 1, type: 'skill',  rarity: 'common', icon: '✧', hue: 48,
                fx: { draw: 2 }, up: { draw: 3 }, text: (v) => `Draw ${v.draw} cards.` },
  ember:      { name: 'Ember Brand',    cost: 1, type: 'attack', rarity: 'common', icon: '♜', hue: 8,
                fx: { dmg: 3, burn: 3 }, up: { dmg: 5, burn: 5 },
                text: (v) => `Deal ${v.dmg} damage. Apply ${v.burn} Burn.` },
  sweep:      { name: 'Hearth Sweep',   cost: 2, type: 'attack', rarity: 'common', icon: '≋', hue: 20,
                fx: { dmg: 8, aoe: 1 }, up: { dmg: 11 },
                text: (v) => `Deal ${v.dmg} damage to ALL enemies.` },
  bulwark:    { name: 'Kiln Bulwark',   cost: 2, type: 'skill',  rarity: 'common', icon: '⛨', hue: 200,
                fx: { block: 11 }, up: { block: 15 }, text: (v) => `Gain ${v.block} Block.` },
  stoke:      { name: 'Stoke the Fire', cost: 1, type: 'power',  rarity: 'uncommon', icon: '▲', hue: 34,
                fx: { strength: 2 }, up: { strength: 3 },
                text: (v) => `Gain ${v.strength} Strength for this fight.` },
  phoenix:    { name: 'Phoenix Down',   cost: 2, type: 'skill',  rarity: 'uncommon', icon: '🪶', hue: 44,
                fx: { heal: 7, exhaust: 1 }, up: { heal: 11 },
                text: (v) => `Heal ${v.heal} HP. Exhaust.` },
  reckless:   { name: 'Reckless Blaze', cost: 0, type: 'attack', rarity: 'uncommon', icon: '✸', hue: 4,
                fx: { dmg: 9, self: 2 }, up: { dmg: 13 },
                text: (v) => `Deal ${v.dmg} damage. Take ${v.self} damage.` },
  mirror:     { name: 'Mirror Ward',    cost: 1, type: 'skill',  rarity: 'uncommon', icon: '◐', hue: 190,
                fx: { block: 6, thorns: 3 }, up: { block: 9, thorns: 5 },
                text: (v) => `Gain ${v.block} Block and ${v.thorns} Thorns.` },
  gamble:     { name: 'Gamblers Match', cost: 1, type: 'skill',  rarity: 'uncommon', icon: '⚄', hue: 280,
                fx: { draw: 2, energy: 1 }, up: { draw: 3 },
                text: (v) => `Draw ${v.draw} cards. Gain ${v.energy} Energy.` },
  furnace:    { name: 'Open Furnace',   cost: 2, type: 'attack', rarity: 'uncommon', icon: '♨', hue: 12,
                fx: { burnAll: 4, dmg: 5, aoe: 1 }, up: { burnAll: 6, dmg: 8 },
                text: (v) => `Deal ${v.dmg} to ALL. Apply ${v.burnAll} Burn to ALL.` },
  sentinel:   { name: 'Cinder Sentinel',cost: 2, type: 'power',  rarity: 'uncommon', icon: '♟', hue: 220,
                fx: { plated: 3 }, up: { plated: 5 },
                text: (v) => `Gain ${v.plated} Plated: Block every turn.` },
  execution:  { name: 'Final Bell',     cost: 2, type: 'attack', rarity: 'rare', icon: '🔔', hue: 52,
                fx: { dmg: 14, execute: 2 }, up: { dmg: 18 },
                text: (v) => `Deal ${v.dmg} damage, doubled if the target is below half HP.` },
  supernova:  { name: 'Supernova',      cost: 3, type: 'attack', rarity: 'rare', icon: '☀', hue: 40,
                fx: { dmg: 20, aoe: 1, exhaust: 1 }, up: { dmg: 27 },
                text: (v) => `Deal ${v.dmg} damage to ALL enemies. Exhaust.` },
  heart:      { name: 'Heart of Coals', cost: 2, type: 'power',  rarity: 'rare', icon: '♥', hue: 350,
                fx: { strength: 3, maxEnergy: 1 }, up: { strength: 4 },
                text: (v) => `Gain ${v.strength} Strength and +${v.maxEnergy} Energy each turn.` },
  avalanche:  { name: 'Ash Avalanche',  cost: 2, type: 'attack', rarity: 'rare', icon: '⛰', hue: 30,
                fx: { dmg: 7, hits: 3 }, up: { dmg: 9 },
                text: (v) => `Deal ${v.dmg} damage ${v.hits} times.` },
  secondwind: { name: 'Second Wind',    cost: 1, type: 'skill',  rarity: 'rare', icon: '≫', hue: 160,
                fx: { block: 8, draw: 2, heal: 3 }, up: { block: 12, draw: 3, heal: 5 },
                text: (v) => `Gain ${v.block} Block, draw ${v.draw}, heal ${v.heal}.` },
  curse:      { name: 'Soot Lung',      cost: 1, type: 'skill',  rarity: 'curse', icon: '☠', hue: 0,
                fx: { self: 3, exhaust: 1 }, up: {},
                text: () => 'Take 3 damage. Exhaust. (A curse from the deep.)' },
};

export const STARTER_DECK = ['spark', 'spark', 'spark', 'spark', 'spark',
  'ward', 'ward', 'ward', 'ward', 'cinder'];

export const RELICS = {
  wick:    { name: 'Trimmed Wick',    icon: '✧', text: 'Start each fight with 6 Block.' },
  kettle:  { name: 'Copper Kettle',   icon: '☕', text: 'Heal 4 HP after every fight.' },
  bellows: { name: 'Pocket Bellows',  icon: '≋', text: 'Draw 1 extra card on turn 1.' },
  magnet:  { name: 'Soot Magnet',     icon: '🧲', text: 'Enemies drop 40% more gold.' },
  anvil:   { name: 'Travel Anvil',    icon: '⚒', text: 'Rest sites also upgrade a second card.' },
  emberheart: { name: 'Ember Heart',  icon: '♥', text: '+12 Max HP. Heal 12 now.' },
  thimble: { name: 'Iron Thimble',    icon: '⬢', text: 'Gain 2 Thorns in every fight.' },
  compass: { name: 'Ash Compass',     icon: '🧭', text: 'Shop prices are 25% lower.' },
  crown:   { name: 'Cinder Crown',    icon: '♛', text: 'Start each fight with 1 Strength.' },
  phial:   { name: 'Sun Phial',       icon: '☀', text: '+1 Energy on turn 1 of each fight.' },
};

export const POTIONS = {
  fire:   { name: 'Fire Flask',   icon: '🧪', text: 'Deal 12 damage to a chosen enemy.' },
  tonic:  { name: 'Lantern Tonic',icon: '🍶', text: 'Heal 12 HP.' },
  swift:  { name: 'Swift Draught',icon: '💨', text: 'Gain 2 Energy and draw 2.' },
  stone:  { name: 'Stone Skin',   icon: '🪨', text: 'Gain 14 Block.' },
};

export function cardValues(id, upgraded) {
  const def = CARDS[id];
  return upgraded ? { ...def.fx, ...def.up } : { ...def.fx };
}

export function cardText(id, upgraded) {
  return CARDS[id].text(cardValues(id, upgraded));
}

export function rewardPool(rng, count, ownedRarities) {
  const pool = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter' && CARDS[id].rarity !== 'curse');
  const out = [];
  while (out.length < count) {
    const roll = rng.next();
    const want = roll < 0.08 ? 'rare' : roll < 0.38 ? 'uncommon' : 'common';
    const options = pool.filter((id) => CARDS[id].rarity === want && !out.includes(id));
    out.push(rng.pick(options.length ? options : pool));
  }
  return out;
}
