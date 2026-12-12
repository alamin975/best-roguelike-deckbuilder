// Emberfall wiring: one state object, one delegated click handler, keyboard
// play, and deterministic ?shot= scenes so screenshots render the real game.

import { makeRng, seedFromUrl } from './rng.js';
import { CARDS } from './cards.js';
import {
  newRun, reachableNodes, startCombat, beginTurn, playCard, needsTarget,
  usePotion, endTurn, combatRewards, gainRelic, unownedRelic, makeShop,
  makeCard, EVENTS, hasRelic,
} from './engine.js';
import { makeFoe } from './foes.js';
import { render, showEffects } from './render.js';
import { sfx, toggleMute } from './audio.js';

const S = {
  screen: 'title', run: null, combat: null, reward: null, shop: null,
  event: null, eventNote: null, targeting: null, potionTarget: null,
  showDeck: false, forging: false, forgeLeft: 0, removing: false,
  treasureRelic: null, treasureGold: 0, pendingBossWin: false,
};

const app = document.getElementById('app');
function draw(effects = []) {
  app.innerHTML = render(S);
  if (effects.length) showEffects(effects);
}

function startRun(seed) {
  const rng = makeRng(seed);
  S.run = newRun(rng, seed);
  S.combat = null;
  S.targeting = null;
  S.screen = 'map';
  sfx.step();
  draw();
}

function enterNode(node) {
  const run = S.run;
  run.atNode = node.id;
  run.floor = node.floor;
  node.done = true;
  S.targeting = null;
  if (node.kind === 'battle' || node.kind === 'elite' || node.kind === 'boss') {
    S.combat = startCombat(run, node.kind);
    S.screen = 'combat';
    const effects = [];
    beginTurn(run, S.combat, effects);
    sfx.hit();
    draw(effects);
  } else if (node.kind === 'rest') {
    S.forging = false;
    S.screen = 'rest';
    draw();
  } else if (node.kind === 'shop') {
    S.shop = makeShop(run);
    S.removing = false;
    S.screen = 'shop';
    draw();
  } else if (node.kind === 'event') {
    S.event = run.rng.pick(EVENTS);
    S.eventNote = null;
    S.screen = 'event';
    draw();
  } else if (node.kind === 'treasure') {
    S.treasureRelic = unownedRelic(run);
    S.treasureGold = run.rng.int(30, 60);
    gainRelic(run, S.treasureRelic);
    run.gold += S.treasureGold;
    S.screen = 'treasure';
    sfx.coin();
    draw();
  }
}

function afterCombat() {
  const run = S.run;
  if (S.combat.over === 'lost') {
    S.screen = 'lost';
    sfx.lose();
    draw();
    return;
  }
  S.pendingBossWin = S.combat.kind === 'boss';
  S.reward = combatRewards(run, S.combat);
  run.gold += S.reward.gold;
  if (S.reward.relic) gainRelic(run, S.reward.relic);
  if (S.reward.potion && run.potions.length < 3) run.potions.push(S.reward.potion);
  S.screen = 'reward';
  sfx.win();
  draw();
}

function leaveToMap() {
  if (S.pendingBossWin) {
    S.pendingBossWin = false;
    S.screen = 'won';
    sfx.win();
  } else if (S.run.hp <= 0) {
    S.run.hp = 0;
    S.screen = 'lost';
    sfx.lose();
  } else {
    S.screen = 'map';
  }
  draw();
}

function tryPlayCard(uid) {
  const card = S.combat.hand.find((c) => c.uid === uid);
  if (!card || CARDS[card.id].cost > S.combat.energy) return;
  if (needsTarget(card) && S.combat.foes.filter((f) => !f.dead).length > 1) {
    S.targeting = S.targeting === uid ? null : uid;
    S.potionTarget = null;
    sfx.card();
    draw();
    return;
  }
  const target = S.combat.foes.findIndex((f) => !f.dead);
  const effects = [];
  if (playCard(S.run, S.combat, uid, target, effects)) {
    sfx.card();
    if (CARDS[card.id].type === 'attack') setTimeout(() => sfx.hit(), 60);
    S.targeting = null;
    draw(effects);
    if (S.combat.over) setTimeout(afterCombat, 650);
  }
}

const actions = {
  start: () => startRun(seedFromUrl()),
  restart: () => startRun(Math.floor(Math.random() * 900000) + 100000),
  'restart-same': () => startRun(S.run.seed),
  mute: () => { toggleMute(); draw(); },
  deck: () => { S.showDeck = !S.showDeck; draw(); },
  node: (arg) => {
    const node = S.run.map[Number(arg)];
    if (reachableNodes(S.run).includes(node)) { sfx.step(); enterNode(node); }
  },
  card: (arg) => tryPlayCard(Number(arg)),
  target: (arg) => {
    const effects = [];
    if (S.potionTarget !== null) {
      if (usePotion(S.run, S.combat, S.potionTarget, Number(arg), effects)) sfx.hit();
      S.potionTarget = null;
    } else if (S.targeting !== null) {
      const uid = S.targeting;
      S.targeting = null;
      if (playCard(S.run, S.combat, uid, Number(arg), effects)) { sfx.card(); setTimeout(() => sfx.hit(), 60); }
    }
    draw(effects);
    if (S.combat && S.combat.over) setTimeout(afterCombat, 650);
  },
  potion: (arg) => {
    if (S.screen !== 'combat' || !S.combat) return;
    const slot = Number(arg);
    if (S.run.potions[slot] === 'fire' && S.combat.foes.filter((f) => !f.dead).length > 1) {
      S.potionTarget = slot;
      S.targeting = -1; // any non-null value lights up targets; card uid check stays separate
      draw();
      return;
    }
    const effects = [];
    const target = S.combat.foes.findIndex((f) => !f.dead);
    if (usePotion(S.run, S.combat, slot, target, effects)) sfx.heal();
    draw(effects);
    if (S.combat.over) setTimeout(afterCombat, 650);
  },
  endturn: () => {
    const effects = [];
    S.targeting = null;
    endTurn(S.run, S.combat, effects);
    sfx.hurt();
    draw(effects);
    if (S.combat.over) setTimeout(afterCombat, 750);
  },
  draft: (arg) => {
    S.run.deck.push(makeCard(arg));
    sfx.coin();
    leaveToMap();
  },
  skipdraft: () => leaveToMap(),
  'rest-heal': () => {
    S.run.hp = Math.min(S.run.maxHp, S.run.hp + Math.round(S.run.maxHp * 0.3));
    sfx.heal();
    leaveToMap();
  },
  'rest-forge': () => {
    S.forging = true;
    S.forgeLeft = hasRelic(S.run, 'anvil') ? 2 : 1;
    draw();
  },
  forge: (arg) => {
    const card = S.run.deck.find((c) => c.uid === Number(arg));
    if (card && !card.up) {
      card.up = true;
      S.forgeLeft -= 1;
      sfx.coin();
      if (S.forgeLeft > 0 && S.run.deck.some((c) => !c.up && CARDS[c.id].rarity !== 'curse')) draw();
      else { S.forging = false; leaveToMap(); }
    }
  },
  'buy-card': (arg) => {
    const item = S.shop.cards[Number(arg)];
    if (item && !item.sold && S.run.gold >= item.price) {
      S.run.gold -= item.price;
      item.sold = true;
      S.run.deck.push(makeCard(item.id));
      sfx.coin();
      draw();
    }
  },
  'buy-relic': () => {
    if (S.shop.relic && S.run.gold >= S.shop.relicPrice) {
      S.run.gold -= S.shop.relicPrice;
      gainRelic(S.run, S.shop.relic);
      S.shop.relic = null;
      sfx.coin();
      draw();
    }
  },
  'buy-potion': () => {
    if (S.run.gold >= S.shop.potionPrice && S.run.potions.length < 3) {
      S.run.gold -= S.shop.potionPrice;
      S.run.potions.push(S.shop.potion);
      sfx.coin();
      draw();
    }
  },
  'buy-remove': () => { S.removing = !S.removing; draw(); },
  'remove-card': (arg) => {
    const index = S.run.deck.findIndex((c) => c.uid === Number(arg));
    if (index >= 0 && S.run.gold >= S.shop.removePrice && !S.shop.removed) {
      S.run.gold -= S.shop.removePrice;
      S.run.deck.splice(index, 1);
      S.shop.removed = true;
      S.removing = false;
      sfx.coin();
      draw();
    }
  },
  event: (arg) => {
    const result = S.event.choices[Number(arg)].apply(S.run) || {};
    if (result.relic) gainRelic(S.run, result.relic);
    S.eventNote = result.note || 'The tower says nothing more.';
    sfx.step();
    draw();
  },
  leave: () => leaveToMap(),
};

app.addEventListener('click', (event) => {
  const el = event.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const action = actions[el.dataset.act];
  if (action) action(el.dataset.arg);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'm' || event.key === 'M') { toggleMute(); draw(); return; }
  if (S.screen !== 'combat' || !S.combat) {
    if (event.key === 'Enter' && S.screen === 'title') actions.start();
    return;
  }
  if (event.key === 'Escape') { S.targeting = null; S.potionTarget = null; draw(); }
  else if (event.key === 'e' || event.key === 'E' || event.key === 'Enter') actions.endturn();
  else if (/^[1-9]$/.test(event.key)) {
    const card = S.combat.hand[Number(event.key) - 1];
    if (card) tryPlayCard(card.uid);
  }
});

// Deterministic screenshot scenes: the same engine and renderer, arranged
// mid-run so each shot shows a complete slice of the game.
function shotScene(name, seed) {
  const rng = makeRng(seed);
  S.run = newRun(rng, seed);
  const run = S.run;
  run.deck.push(makeCard('twin', true), makeCard('stoke'), makeCard('sweep'),
    makeCard('ember'), makeCard('bulwark'), makeCard('lantern'), makeCard('execution'));
  run.relics = ['wick', 'bellows', 'crown'];
  run.potions = ['fire', 'tonic'];
  run.gold = 164;
  run.hp = 54;
  // walk a plausible road so the map shows progress
  let node = run.map.find((n) => n.floor === 0);
  for (let f = 0; f < 5 && node; f++) {
    node.done = true;
    run.atNode = node.id;
    run.floor = node.floor;
    node = run.map[node.next[0]];
  }
  if (name === 'map') { S.screen = 'map'; draw(); return; }
  const battle = run.map.find((n) => n.floor === 5 && n.kind === 'battle')
    || run.map.find((n) => n.floor === 5);
  run.atNode = battle.id;
  run.floor = battle.floor;
  battle.done = true;
  if (name === 'reward') {
    S.combat = startCombat(run, 'elite');
    S.reward = { gold: 47, cards: ['avalanche', 'heart', 'secondwind'], relic: 'phial', potion: 'swift' };
    S.screen = 'reward';
    draw();
    return;
  }
  if (name === 'boss') {
    const boss = run.map[run.map.length - 1];
    run.atNode = boss.id;
    run.floor = boss.floor;
    run.hp = 61;
    S.combat = startCombat(run, 'boss');
    S.combat.foes[0].hp = 84;
    S.combat.foes[0].burn = 4;
    S.combat.foes[0].strength = 2;
    S.combat.foes[0].intent = { kind: 'attack', value: 14, rider: null };
  } else {
    S.combat = startCombat(run, 'battle');
    // a readable two-foe fight for the cover shot, mid-combat
    const hound = makeFoe(run.rng, 'hound', 5);
    hound.hp = 19; hound.burn = 3; hound.vuln = 2;
    hound.intent = { kind: 'attack', value: 9, rider: null };
    const acolyte = makeFoe(run.rng, 'acolyte', 5);
    acolyte.hp = 24; acolyte.block = 9;
    acolyte.intent = { kind: 'attack', value: 6, rider: null };
    S.combat.foes = [hound, acolyte];
  }
  const effects = [];
  beginTurn(run, S.combat, effects);
  S.combat.hand = [makeCard('twin', true), makeCard('stoke'), makeCard('sweep'),
    makeCard('ward', true), makeCard('kindle')];
  S.combat.energy = 3;
  S.combat.block = 6;
  S.combat.strength = 1;
  S.combat.log = ['Cinder Hound and Bell Acolyte block the stair.',
    'You play Raise Lantern. Draw 2 cards.'];
  if (name === 'boss') S.combat.log = ['The First Keeper turns its lantern toward you.',
    'You play Stoke the Fire. Strength rises.'];
  S.screen = 'combat';
  draw();
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot && shot !== 'title') shotScene(shot, seedFromUrl());
else draw();
