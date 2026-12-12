// Run and combat engine: map generation, turn flow, card effects, enemy
// turns, rewards, rest/shop/event outcomes. Pure state mutation plus a
// list of visual effects (floaters) the renderer drains.

import { CARDS, STARTER_DECK, RELICS, POTIONS, cardValues, rewardPool } from './cards.js';
import { encounterFor, makeFoe, rollIntent } from './foes.js';

let uidCounter = 1;
export const makeCard = (id, up = false) => ({ uid: uidCounter++, id, up });

export const NODE_KINDS = {
  battle: { icon: '⚔', label: 'Battle' },
  elite: { icon: '♞', label: 'Elite' },
  rest: { icon: '🔥', label: 'Hearth' },
  shop: { icon: '🪙', label: 'Peddler' },
  event: { icon: '✦', label: 'Omen' },
  treasure: { icon: '🎁', label: 'Cache' },
  boss: { icon: '🔥', label: 'The First Keeper' },
};

export function newRun(rng, seed) {
  const floors = 12;
  const nodes = [];
  const byFloor = [];
  for (let f = 0; f < floors; f++) {
    const count = f === floors - 1 ? 1 : rng.int(2, 4);
    const row = [];
    for (let i = 0; i < count; i++) {
      let kind = 'battle';
      if (f === floors - 1) kind = 'boss';
      else if (f === 0) kind = 'battle';
      else if (f === floors - 2) kind = 'rest';
      else {
        const roll = rng.next();
        kind = roll < 0.46 ? 'battle' : roll < 0.58 ? 'elite' : roll < 0.70 ? 'event'
          : roll < 0.82 ? 'rest' : roll < 0.93 ? 'shop' : 'treasure';
      }
      const node = { id: nodes.length, floor: f, lane: i, lanes: count, kind, next: [], done: false };
      nodes.push(node);
      row.push(node);
    }
    byFloor.push(row);
  }
  for (let f = 0; f < floors - 1; f++) {
    for (const node of byFloor[f]) {
      const targets = byFloor[f + 1]
        .slice()
        .sort((a, b) => Math.abs(a.lane / Math.max(1, a.lanes - 1) - node.lane / Math.max(1, node.lanes - 1))
          - Math.abs(b.lane / Math.max(1, b.lanes - 1) - node.lane / Math.max(1, node.lanes - 1)));
      node.next.push(targets[0].id);
      if (targets[1] && rng.chance(0.55)) node.next.push(targets[1].id);
    }
    // every node on the next floor keeps at least one road in
    for (const target of byFloor[f + 1]) {
      if (!byFloor[f].some((n) => n.next.includes(target.id))) {
        rng.pick(byFloor[f]).next.push(target.id);
      }
    }
  }
  return {
    seed, rng, hp: 72, maxHp: 72, gold: 99,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: [], potions: ['fire'],
    map: nodes, floors, atNode: null, floor: 0,
    kills: 0, turns: 0, score: 0, startedAt: Date.now(),
  };
}

export const hasRelic = (run, id) => run.relics.includes(id);

export function reachableNodes(run) {
  if (run.atNode === null) return run.map.filter((n) => n.floor === 0);
  return run.map[run.atNode].next.map((id) => run.map[id]);
}

function fx(list, target, text, cls) { list.push({ target, text, cls }); }

export function startCombat(run, kind) {
  const node = run.map[run.atNode];
  const foes = encounterFor(run.rng, node.floor, kind).map((id) => makeFoe(run.rng, id, node.floor));
  const combat = {
    kind, foes, turn: 0, energy: 0, maxEnergy: 3, block: 0,
    strength: 0, thorns: 0, plated: 0, weak: 0, vuln: 0,
    hand: [], draw: run.rng.shuffle(run.deck.map((c) => ({ ...c }))),
    discard: [], exhaust: [], log: [], selected: null, over: false,
  };
  if (hasRelic(run, 'wick')) combat.block += 6;
  if (hasRelic(run, 'thimble')) combat.thorns += 2;
  if (hasRelic(run, 'crown')) combat.strength += 1;
  for (const foe of foes) foe.intent = rollIntent(run.rng, foe);
  combat.log.push(kind === 'boss' ? 'The First Keeper turns its lantern toward you.'
    : `${foes.map((f) => f.name).join(' and ')} block the stair.`);
  return combat;
}

export function beginTurn(run, combat, effects) {
  combat.turn += 1;
  run.turns += 1;
  combat.block = combat.plated;
  combat.energy = combat.maxEnergy + (combat.turn === 1 && hasRelic(run, 'phial') ? 1 : 0);
  const drawCount = 5 + (combat.turn === 1 && hasRelic(run, 'bellows') ? 1 : 0);
  drawCards(run, combat, drawCount);
  fx(effects, 'player', `Turn ${combat.turn}`, 'turn');
}

export function drawCards(run, combat, count) {
  for (let i = 0; i < count; i++) {
    if (combat.hand.length >= 10) return;
    if (!combat.draw.length) {
      if (!combat.discard.length) return;
      combat.draw = run.rng.shuffle(combat.discard);
      combat.discard = [];
    }
    combat.hand.push(combat.draw.pop());
  }
}

function damageFoe(combat, foe, raw, effects) {
  if (foe.dead) return 0;
  let amount = raw;
  if (foe.vuln > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(foe.block, amount);
  foe.block -= blocked;
  const dealt = amount - blocked;
  foe.hp -= dealt;
  foe.flash = Date.now();
  fx(effects, `foe-${combat.foes.indexOf(foe)}`, dealt > 0 ? `-${dealt}` : 'Blocked', dealt > 0 ? 'dmg' : 'blk');
  if (foe.hp <= 0 && !foe.dead) {
    foe.dead = true;
    foe.hp = 0;
    fx(effects, `foe-${combat.foes.indexOf(foe)}`, 'Slain!', 'kill');
  }
  return dealt;
}

function damagePlayer(run, combat, raw, effects, ignoreBlock = false) {
  let amount = raw;
  if (combat.vuln > 0 && !ignoreBlock) amount = Math.floor(amount * 1.5);
  const blocked = ignoreBlock ? 0 : Math.min(combat.block, amount);
  combat.block -= blocked;
  const dealt = amount - blocked;
  run.hp -= dealt;
  if (dealt > 0) fx(effects, 'player', `-${dealt}`, 'hurt');
  else if (amount > 0) fx(effects, 'player', 'Blocked', 'blk');
  return dealt;
}

export function needsTarget(card) {
  const v = cardValues(card.id, card.up);
  return CARDS[card.id].type === 'attack' && !v.aoe;
}

export function playCard(run, combat, uid, targetIndex, effects) {
  const index = combat.hand.findIndex((c) => c.uid === uid);
  if (index < 0 || combat.over) return false;
  const card = combat.hand[index];
  const def = CARDS[card.id];
  if (def.cost > combat.energy) return false;
  const v = cardValues(card.id, card.up);
  combat.energy -= def.cost;
  combat.hand.splice(index, 1);
  combat.selected = null;
  combat.log.push(`You play ${def.name}${card.up ? '+' : ''}.`);

  const alive = combat.foes.filter((f) => !f.dead);
  const target = combat.foes[targetIndex] && !combat.foes[targetIndex].dead
    ? combat.foes[targetIndex] : alive[0];

  if (v.dmg) {
    const hits = v.hits || 1;
    for (let h = 0; h < hits; h++) {
      const targets = v.aoe ? combat.foes.filter((f) => !f.dead) : [target].filter(Boolean);
      for (const foe of targets) {
        let dmg = v.dmg + combat.strength;
        if (combat.weak > 0) dmg = Math.floor(dmg * 0.75);
        if (v.execute && foe.hp < foe.maxHp / 2) dmg *= v.execute;
        damageFoe(combat, foe, Math.max(0, dmg), effects);
      }
    }
  }
  if (v.burn && target) { target.burn += v.burn; fx(effects, `foe-${combat.foes.indexOf(target)}`, `Burn ${v.burn}`, 'burn'); }
  if (v.burnAll) for (const foe of combat.foes) if (!foe.dead) foe.burn += v.burnAll;
  if (v.vuln && target) target.vuln += v.vuln;
  if (v.weakAll) for (const foe of combat.foes) if (!foe.dead) foe.weak += v.weakAll;
  if (v.block) { combat.block += v.block; fx(effects, 'player', `⬢ +${v.block}`, 'blk'); }
  if (v.thorns) combat.thorns += v.thorns;
  if (v.plated) combat.plated += v.plated;
  if (v.strength) { combat.strength += v.strength; fx(effects, 'player', `▲ Str +${v.strength}`, 'buff'); }
  if (v.maxEnergy) combat.maxEnergy += v.maxEnergy;
  if (v.energy) combat.energy += v.energy;
  if (v.draw) drawCards(run, combat, v.draw);
  if (v.heal) { run.hp = Math.min(run.maxHp, run.hp + v.heal); fx(effects, 'player', `+${v.heal} HP`, 'heal'); }
  if (v.self) damagePlayer(run, combat, v.self, effects, true);

  if (def.type === 'power' || v.exhaust) combat.exhaust.push(card);
  else combat.discard.push(card);
  checkCombatEnd(run, combat);
  return true;
}

export function usePotion(run, combat, slot, targetIndex, effects) {
  const id = run.potions[slot];
  if (!id || combat.over) return false;
  if (id === 'fire') {
    const foe = combat.foes[targetIndex];
    if (!foe || foe.dead) return false;
    damageFoe(combat, foe, 12, effects);
  } else if (id === 'tonic') {
    run.hp = Math.min(run.maxHp, run.hp + 12);
    fx(effects, 'player', '+12 HP', 'heal');
  } else if (id === 'swift') {
    combat.energy += 2;
    drawCards(run, combat, 2);
  } else if (id === 'stone') {
    combat.block += 14;
    fx(effects, 'player', '⬢ +14', 'blk');
  }
  combat.log.push(`You use ${POTIONS[id].name}.`);
  run.potions.splice(slot, 1);
  checkCombatEnd(run, combat);
  return true;
}

export function endTurn(run, combat, effects) {
  if (combat.over) return;
  combat.discard.push(...combat.hand);
  combat.hand = [];
  combat.selected = null;

  for (const foe of combat.foes) {
    if (foe.dead) continue;
    if (foe.burn > 0) {
      foe.hp -= foe.burn;
      fx(effects, `foe-${combat.foes.indexOf(foe)}`, `Burn -${foe.burn}`, 'burn');
      foe.burn = Math.max(0, foe.burn - 1);
      if (foe.hp <= 0) { foe.dead = true; foe.hp = 0; fx(effects, `foe-${combat.foes.indexOf(foe)}`, 'Burned out!', 'kill'); }
    }
  }
  checkCombatEnd(run, combat);
  if (combat.over) return;

  for (const foe of combat.foes) {
    if (foe.dead || run.hp <= 0) continue;
    foe.block = 0;
    const intent = foe.intent;
    if (intent.kind === 'attack') {
      const hits = intent.rider === 'multi2' ? 2 : 1;
      for (let h = 0; h < hits; h++) {
        let dmg = intent.value + foe.strength;
        if (foe.weak > 0) dmg = Math.floor(dmg * 0.75);
        damagePlayer(run, combat, Math.max(0, dmg), effects);
        if (combat.thorns > 0) damageFoe(combat, foe, combat.thorns, effects);
      }
      if (intent.rider === 'weak') combat.weak += 1;
      if (intent.rider === 'vuln') combat.vuln += 1;
      if (intent.rider === 'burnSelf') foe.burn += 2;
      combat.log.push(`${foe.name} attacks.`);
    } else if (intent.kind === 'defend') {
      foe.block += intent.value;
      combat.log.push(`${foe.name} braces.`);
    } else if (intent.kind === 'buff') {
      foe.strength += intent.value;
      fx(effects, `foe-${combat.foes.indexOf(foe)}`, `▲ +${intent.value}`, 'buff');
      combat.log.push(`${foe.name} grows stronger.`);
    } else if (intent.kind === 'debuff') {
      for (let i = 0; i < intent.value; i++) combat.discard.push(makeCard('curse'));
      combat.log.push(`${foe.name} chokes the air with soot.`);
    }
    if (foe.vuln > 0) foe.vuln -= 1;
    if (foe.weak > 0) foe.weak -= 1;
    foe.intent = rollIntent(run.rng, foe);
  }
  if (combat.weak > 0) combat.weak -= 1;
  if (combat.vuln > 0) combat.vuln -= 1;
  checkCombatEnd(run, combat);
  if (!combat.over && run.hp > 0) beginTurn(run, combat, effects);
}

function checkCombatEnd(run, combat) {
  if (combat.foes.every((f) => f.dead)) combat.over = 'won';
  else if (run.hp <= 0) { run.hp = 0; combat.over = 'lost'; }
}

export function combatRewards(run, combat) {
  const node = run.map[run.atNode];
  run.kills += combat.foes.length;
  let gold = combat.kind === 'boss' ? 120 : combat.kind === 'elite' ? run.rng.int(35, 55) : run.rng.int(12, 26);
  if (hasRelic(run, 'magnet')) gold = Math.floor(gold * 1.4);
  const reward = { gold, cards: rewardPool(run.rng, 3), relic: null, potion: null };
  if (combat.kind === 'elite' || combat.kind === 'boss') reward.relic = unownedRelic(run);
  if (run.rng.chance(0.35) && run.potions.length < 3) reward.potion = run.rng.pick(Object.keys(POTIONS));
  if (hasRelic(run, 'kettle')) run.hp = Math.min(run.maxHp, run.hp + 4);
  run.score += 100 + node.floor * 25 + (combat.kind === 'elite' ? 150 : 0) + (combat.kind === 'boss' ? 1000 : 0);
  return reward;
}

export function unownedRelic(run) {
  const options = Object.keys(RELICS).filter((id) => !run.relics.includes(id));
  return options.length ? run.rng.pick(options) : null;
}

export function gainRelic(run, id) {
  if (!id || run.relics.includes(id)) return;
  run.relics.push(id);
  if (id === 'emberheart') { run.maxHp += 12; run.hp += 12; }
  run.score += 75;
}

export function makeShop(run) {
  const discount = hasRelic(run, 'compass') ? 0.75 : 1;
  const price = (base) => Math.max(1, Math.round(base * discount));
  return {
    cards: rewardPool(run.rng, 4).map((id) => ({ id, price: price(CARDS[id].rarity === 'rare' ? 150 : CARDS[id].rarity === 'uncommon' ? 85 : 50), sold: false })),
    relic: unownedRelic(run),
    relicPrice: price(160),
    potion: run.rng.pick(Object.keys(POTIONS)),
    potionPrice: price(45),
    removePrice: price(75),
    removed: false,
  };
}

export const EVENTS = [
  { title: 'The Drowned Bell', icon: '🔔',
    body: 'A bronze bell hangs in a flooded shaft, still warm. Something glints below the black water.',
    choices: [
      { label: 'Dive for the glint', hint: 'Lose 6 HP, gain a relic', apply(run) { run.hp -= 6; return { relic: unownedRelic(run), note: 'Your fingers close on something old and useful.' }; } },
      { label: 'Ring it softly', hint: 'Heal 10 HP', apply(run) { run.hp = Math.min(run.maxHp, run.hp + 10); return { note: 'The note settles your breathing like a hand on a shoulder.' }; } },
      { label: 'Walk on', hint: 'Nothing happens', apply() { return { note: 'The bell keeps its counsel.' }; } },
    ] },
  { title: 'A Peddler of Sparks', icon: '✦',
    body: 'A hooded figure sells bottled first-light. "One bottle," she says. "No refunds in the ash."',
    choices: [
      { label: 'Pay 40 gold', hint: 'Gain a random rare card', apply(run) { if (run.gold < 40) return { note: 'Your purse is too light. She shrugs.' }; run.gold -= 40; const rare = run.rng.pick(Object.keys(CARDS).filter((id) => CARDS[id].rarity === 'rare')); run.deck.push(makeCard(rare)); return { note: `She presses ${CARDS[rare].name} into your hand.` }; } },
      { label: 'Trade a memory', hint: 'Remove a random card, gain 60 gold', apply(run) { const i = run.rng.int(0, run.deck.length - 1); const [gone] = run.deck.splice(i, 1); run.gold += 60; return { note: `${CARDS[gone.id].name} is gone. The gold is real.` }; } },
      { label: 'Refuse', hint: 'Nothing happens', apply() { return { note: 'She is gone before you turn around.' }; } },
    ] },
  { title: 'The Warm Shrine', icon: '🕯',
    body: 'Candles burn in a niche, untended for a century. The flame leans toward your lantern, curious.',
    choices: [
      { label: 'Offer 8 HP', hint: 'Upgrade two random cards', apply(run) { run.hp -= 8; const opts = run.deck.filter((c) => !c.up && CARDS[c.id].rarity !== 'curse'); for (const c of run.rng.shuffle(opts).slice(0, 2)) c.up = true; return { note: 'Two cards come back brighter than they went in.' }; } },
      { label: 'Rest a moment', hint: 'Heal 14 HP', apply(run) { run.hp = Math.min(run.maxHp, run.hp + 14); return { note: 'You wake with ash on your cheek and strength in your legs.' }; } },
      { label: 'Take the candles', hint: 'Gain 50 gold, gain a curse', apply(run) { run.gold += 50; run.deck.push(makeCard('curse')); return { note: 'The dark notices. It always notices.' }; } },
    ] },
];
