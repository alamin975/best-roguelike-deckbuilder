// The things that live in the ash tower. Each foe telegraphs its next move
// (its intent) so the player plans around it; patterns are weighted lists
// the engine rolls on the run's seeded stream.

export const FOES = {
  moth:    { name: 'Ash Moth',       icon: '🦋', hp: [16, 20], hue: 265,
             moves: [['attack', 6, 3], ['attack', 4, 2, 'weak'], ['defend', 6, 1]] },
  imp:     { name: 'Soot Imp',       icon: '👺', hp: [18, 24], hue: 18,
             moves: [['attack', 7, 3], ['attack', 5, 2, 'burnSelf'], ['buff', 2, 1]] },
  hound:   { name: 'Cinder Hound',   icon: '🐺', hp: [24, 30], hue: 24,
             moves: [['attack', 9, 3], ['attack', 5, 2, 'multi2'], ['defend', 8, 1]] },
  acolyte: { name: 'Bell Acolyte',   icon: '🧙', hp: [22, 28], hue: 285,
             moves: [['attack', 6, 2], ['debuff', 1, 2], ['buff', 2, 1], ['defend', 9, 1]] },
  golem:   { name: 'Kiln Golem',     icon: '🗿', hp: [38, 46], hue: 32,
             moves: [['attack', 12, 2], ['defend', 14, 2], ['attack', 8, 1, 'vuln']] },
  wisp:    { name: 'Grave Wisp',     icon: '👻', hp: [15, 19], hue: 190,
             moves: [['attack', 5, 2, 'weak'], ['attack', 8, 2], ['defend', 5, 1]] },
  knight:  { name: 'Rust Knight',    icon: '♞', hp: [44, 54], hue: 210, elite: true,
             moves: [['attack', 13, 3], ['attack', 7, 2, 'multi2'], ['buff', 3, 1], ['defend', 12, 1]] },
  matron:  { name: 'Moth Matron',    icon: '🦉', hp: [52, 62], hue: 300, elite: true,
             moves: [['attack', 10, 2, 'weak'], ['debuff', 2, 1], ['attack', 15, 2], ['defend', 10, 1]] },
  keeper:  { name: 'The First Keeper', icon: '🔥', hp: [118, 118], hue: 12, boss: true,
             moves: [['attack', 14, 3], ['attack', 8, 2, 'multi2'], ['buff', 2, 1],
                     ['debuff', 1, 1], ['attack', 20, 1, 'vuln'], ['defend', 16, 1]] },
};

const EARLY = [['moth'], ['imp'], ['moth', 'moth'], ['wisp'], ['imp', 'moth']];
const MID = [['hound'], ['acolyte', 'imp'], ['golem'], ['wisp', 'wisp'], ['hound', 'moth'], ['acolyte']];
const LATE = [['golem', 'wisp'], ['hound', 'hound'], ['acolyte', 'hound'], ['golem', 'imp']];

export function encounterFor(rng, floor, kind) {
  if (kind === 'boss') return ['keeper'];
  if (kind === 'elite') return [rng.pick(['knight', 'matron'])];
  const table = floor <= 3 ? EARLY : floor <= 7 ? MID : LATE;
  return rng.pick(table).slice();
}

export function makeFoe(rng, id, floor) {
  const def = FOES[id];
  const scale = def.boss ? 0 : Math.floor(floor / 4) * 2;
  const hp = rng.int(def.hp[0], def.hp[1]) + scale;
  return {
    id, name: def.name, icon: def.icon, hue: def.hue,
    hp, maxHp: hp, block: 0, strength: 0,
    vuln: 0, weak: 0, burn: 0, intent: null, dead: false, flash: 0,
  };
}

export function rollIntent(rng, foe) {
  const moves = FOES[foe.id].moves;
  const total = moves.reduce((sum, m) => sum + m[2], 0);
  let roll = rng.next() * total;
  for (const [kind, value, weight, rider] of moves) {
    roll -= weight;
    if (roll <= 0) return { kind, value, rider: rider || null };
  }
  const [kind, value, , rider] = moves[0];
  return { kind, value, rider: rider || null };
}

export function intentLabel(intent) {
  if (!intent) return '…';
  switch (intent.kind) {
    case 'attack': return intent.rider === 'multi2' ? `⚔ ${intent.value}×2` : `⚔ ${intent.value}`;
    case 'defend': return `⬢ ${intent.value}`;
    case 'buff': return `▲ +${intent.value} Str`;
    case 'debuff': return `☠ Curse ×${intent.value}`;
    default: return intent.kind;
  }
}

export function intentHint(intent) {
  if (!intent) return '';
  const rider = { weak: ' and Weakens you', vuln: ' and makes you Vulnerable',
    multi2: ', twice', burnSelf: ' and Burns itself' }[intent.rider] || '';
  switch (intent.kind) {
    case 'attack': return `Intends to attack for ${intent.value}${rider}.`;
    case 'defend': return `Intends to gain ${intent.value} Block.`;
    case 'buff': return `Intends to gain ${intent.value} Strength.`;
    case 'debuff': return `Intends to shuffle ${intent.value} Soot Lung into your discard.`;
    default: return '';
  }
}
