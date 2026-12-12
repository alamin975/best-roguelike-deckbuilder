// Rendering: every screen as HTML the main module wires with one delegated
// click handler. Cards, foes, intents, the map and the reward draft are all
// real DOM, so the screenshots are the game itself, legible at a glance.

import { CARDS, RELICS, POTIONS, cardText } from './cards.js';
import { NODE_KINDS, reachableNodes } from './engine.js';
import { intentLabel, intentHint } from './foes.js';
import { isMuted } from './audio.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function cardHtml(card, opts = {}) {
  const def = CARDS[card.id];
  const classes = ['card', def.type, def.rarity,
    opts.playable ? 'playable' : '', opts.selected ? 'selected' : '',
    opts.dim ? 'dim' : '', opts.small ? 'small' : ''].join(' ');
  const act = opts.act ? ` data-act="${opts.act}" data-arg="${opts.arg ?? card.uid}"` : '';
  const key = opts.key ? `<span class="key">${opts.key}</span>` : '';
  return `<button class="${classes}" style="--hue:${def.hue}"${act} ${opts.disabled ? 'disabled' : ''}
    title="${esc(def.name)} — ${esc(cardText(card.id, card.up))}">
    <span class="cost">${def.cost}</span>${key}
    <span class="card-name">${esc(def.name)}${card.up ? '<b class="plus">+</b>' : ''}</span>
    <span class="card-art">${def.icon}</span>
    <span class="card-type">${def.type} · ${def.rarity}</span>
    <span class="card-text">${esc(cardText(card.id, card.up))}</span>
  </button>`;
}

function topbar(S) {
  const run = S.run;
  if (!run) return '';
  const relics = run.relics.map((id) =>
    `<span class="relic" title="${esc(RELICS[id].name)} — ${esc(RELICS[id].text)}">${RELICS[id].icon}</span>`).join('');
  const potions = run.potions.map((id, i) =>
    `<button class="potion" data-act="potion" data-arg="${i}" title="${esc(POTIONS[id].name)} — ${esc(POTIONS[id].text)}">${POTIONS[id].icon}</button>`).join('');
  return `<header id="topbar">
    <span class="brand">🔥 EMBERFALL</span>
    <span class="stat hp" title="Health">♥ ${run.hp}/${run.maxHp}</span>
    <span class="stat gold" title="Gold">🪙 ${run.gold}</span>
    <span class="stat" title="Floor">Floor ${Math.min(run.floor + 1, run.floors)}/${run.floors}</span>
    <button class="stat deckbtn" data-act="deck" title="View your deck">🂠 Deck ${run.deck.length}</button>
    <span class="relics">${relics}</span>
    <span class="potions">${potions}</span>
    <span class="spacer"></span>
    <span class="stat dim">seed ${run.seed}</span>
    <button class="stat" data-act="mute" title="Toggle sound (M)">${isMuted() ? '🔇' : '🔊'}</button>
  </header>`;
}

function titleScreen(S) {
  return `<main class="screen title">
    <div class="embers" aria-hidden="true">${'<i></i>'.repeat(28)}</div>
    <h1>EMBERFALL</h1>
    <p class="tagline">A lanternkeeper's descent — a roguelike deckbuilder</p>
    <p class="lore">The ash tower went dark a century ago. You carry the last lit lantern
      down twelve floors of moths, golems and bells, building your deck from every
      spark you can steal — until you face the First Keeper, who let it all go out.</p>
    <div class="title-cards">
      ${cardHtml({ uid: 0, id: 'twin', up: false })}
      ${cardHtml({ uid: 0, id: 'stoke', up: false })}
      ${cardHtml({ uid: 0, id: 'supernova', up: true })}
    </div>
    <button class="big" data-act="start">▶ Begin the descent</button>
    <p class="howto">Click a card to play it (attacks then ask for a target) · keys 1–9 play cards ·
      <b>E</b> ends the turn · read each enemy's <b>intent</b> before it strikes ·
      draft a card after every fight, forge at hearths, and reach the Keeper.</p>
  </main>`;
}

function mapScreen(S) {
  const run = S.run;
  const reachable = new Set(reachableNodes(run).map((n) => n.id));
  const rows = [];
  for (let f = run.floors - 1; f >= 0; f--) {
    const row = run.map.filter((n) => n.floor === f);
    const cells = row.map((node) => {
      const kind = NODE_KINDS[node.kind];
      const state = node.id === run.atNode ? 'here' : node.done ? 'done'
        : reachable.has(node.id) ? 'open' : 'locked';
      const act = state === 'open' ? ` data-act="node" data-arg="${node.id}"` : '';
      return `<button class="node ${node.kind} ${state}"${act} ${state !== 'open' ? 'disabled' : ''}
        title="Floor ${f + 1}: ${kind.label}${state === 'open' ? ' — click to travel' : ''}">
        <span class="node-icon">${node.done ? '✓' : kind.icon}</span>
        <span class="node-label">${kind.label}</span></button>`;
    }).join('<span class="road"></span>');
    rows.push(`<div class="map-row"><span class="floor-no">${f + 1}</span>${cells}</div>`);
  }
  return `<main class="screen map">
    <h2>The Ash Tower</h2>
    <p class="sub">Choose your road through the tower. Elites guard relics; hearths heal or forge;
      the First Keeper waits on floor 12.</p>
    <div class="map-grid">${rows.join('')}</div>
    <p class="legend">⚔ Battle &nbsp; ♞ Elite (relic) &nbsp; 🔥 Hearth &nbsp; 🪙 Peddler &nbsp;
      ✦ Omen &nbsp; 🎁 Cache &nbsp; — glowing rooms are reachable.</p>
  </main>`;
}

function foeHtml(foe, index, S) {
  const pct = Math.max(0, Math.round((foe.hp / foe.maxHp) * 100));
  const statuses = [
    foe.block ? `<span class="chip blk">⬢ ${foe.block}</span>` : '',
    foe.strength ? `<span class="chip buff">▲ Str ${foe.strength}</span>` : '',
    foe.vuln ? `<span class="chip vuln">Vuln ${foe.vuln}</span>` : '',
    foe.weak ? `<span class="chip weak">Weak ${foe.weak}</span>` : '',
    foe.burn ? `<span class="chip burn">♨ Burn ${foe.burn}</span>` : '',
  ].join('');
  const targetable = S.targeting !== null && !foe.dead;
  return `<div class="foe ${foe.dead ? 'dead' : ''} ${targetable ? 'targetable' : ''}"
      id="foe-${index}" style="--hue:${foe.hue}"
      ${targetable ? `data-act="target" data-arg="${index}" role="button"` : ''}
      title="${esc(intentHint(foe.intent))}">
    <div class="intent ${foe.intent ? foe.intent.kind : ''}">${foe.dead ? '✝' : intentLabel(foe.intent)}</div>
    <div class="foe-art">${foe.icon}</div>
    <div class="foe-name">${esc(foe.name)}</div>
    <div class="hpbar"><i style="width:${pct}%"></i><span>${foe.hp} / ${foe.maxHp}</span></div>
    <div class="chips">${statuses}</div>
  </div>`;
}

function combatScreen(S) {
  const { run, combat } = S;
  const hand = combat.hand.map((card, i) => cardHtml(card, {
    act: 'card', key: i + 1,
    playable: CARDS[card.id].cost <= combat.energy,
    selected: S.targeting === card.uid,
    dim: CARDS[card.id].cost > combat.energy,
  })).join('');
  const playerChips = [
    combat.block ? `<span class="chip blk">⬢ Block ${combat.block}</span>` : '',
    combat.strength ? `<span class="chip buff">▲ Str ${combat.strength}</span>` : '',
    combat.thorns ? `<span class="chip">Thorns ${combat.thorns}</span>` : '',
    combat.plated ? `<span class="chip blk">Plated ${combat.plated}</span>` : '',
    combat.weak ? `<span class="chip weak">Weak ${combat.weak}</span>` : '',
    combat.vuln ? `<span class="chip vuln">Vuln ${combat.vuln}</span>` : '',
  ].join('');
  const log = combat.log.slice(-4).map((line) => `<div>${esc(line)}</div>`).join('');
  return `<main class="screen combat">
    <section class="arena">
      <div class="hero" id="player">
        <div class="hero-art">🧝</div>
        <div class="foe-name">The Lanternkeeper</div>
        <div class="hpbar hero-hp"><i style="width:${Math.round((run.hp / run.maxHp) * 100)}%"></i>
          <span>♥ ${run.hp} / ${run.maxHp}</span></div>
        <div class="chips">${playerChips}</div>
        <div class="lantern" title="Your lantern">🏮</div>
      </div>
      <div class="foes">${combat.foes.map((foe, i) => foeHtml(foe, i, S)).join('')}</div>
    </section>
    <section class="combat-bar">
      <div class="pile" title="Draw pile">🂠<b>${combat.draw.length}</b><small>draw</small></div>
      <div class="energy" title="Energy: spend it on cards, refills each turn">
        ${'●'.repeat(combat.energy)}${'○'.repeat(Math.max(0, combat.maxEnergy - combat.energy))}
        <small>${combat.energy}/${combat.maxEnergy} energy</small></div>
      <div class="log">${log}</div>
      <button class="endturn" data-act="endturn">End Turn ⏎ <small>(E)</small></button>
      <div class="pile" title="Discard pile">♻<b>${combat.discard.length}</b><small>discard</small></div>
    </section>
    ${S.targeting !== null ? '<p class="prompt">Choose a target — click an enemy, or press Esc to cancel.</p>' : ''}
    <section class="hand">${hand || '<p class="empty-hand">Your hand is empty — end the turn.</p>'}</section>
  </main>`;
}

function rewardScreen(S) {
  const { reward } = S;
  const cards = reward.cards.map((id) =>
    cardHtml({ uid: 0, id, up: false }, { act: 'draft', arg: id, playable: true })).join('');
  return `<main class="screen reward">
    <h2>Victory — the stair is yours</h2>
    <p class="sub">Spoils: <b class="gold">🪙 ${reward.gold} gold</b>
      ${reward.relic ? `· relic <b>${RELICS[reward.relic].icon} ${esc(RELICS[reward.relic].name)}</b> (${esc(RELICS[reward.relic].text)})` : ''}
      ${reward.potion ? `· potion <b>${POTIONS[reward.potion].icon} ${esc(POTIONS[reward.potion].name)}</b>` : ''}</p>
    <p class="sub">Draft one card into your deck:</p>
    <div class="draft">${cards}</div>
    <button class="big ghost" data-act="skipdraft">Skip — keep the deck lean</button>
  </main>`;
}

function restScreen(S) {
  const run = S.run;
  if (S.forging) {
    const options = run.deck.filter((c) => !c.up && CARDS[c.id].rarity !== 'curse')
      .map((card) => cardHtml(card, { act: 'forge', playable: true, small: true })).join('');
    return `<main class="screen rest"><h2>🔥 Forge a card</h2>
      <p class="sub">Choose a card to upgrade for the rest of the run${S.forgeLeft > 1 ? ` (${S.forgeLeft} forges left)` : ''}.</p>
      <div class="deckgrid">${options || '<p>Nothing left to forge.</p>'}</div></main>`;
  }
  return `<main class="screen rest">
    <h2>🔥 A Hearth in the Ash</h2>
    <p class="sub">For one quiet moment, nothing is trying to kill you. (♥ ${run.hp}/${run.maxHp})</p>
    <div class="choices">
      <button class="choice" data-act="rest-heal"><b>Rest</b><span>Heal ${Math.round(run.maxHp * 0.3)} HP</span></button>
      <button class="choice" data-act="rest-forge"><b>Forge</b><span>Upgrade a card${run.relics.includes('anvil') ? ' (twice, thanks to your anvil)' : ''}</span></button>
    </div></main>`;
}

function shopScreen(S) {
  const { run, shop } = S;
  const cards = shop.cards.map((item, i) => `<div class="shop-item">
    ${cardHtml({ uid: 0, id: item.id, up: false }, { small: true, dim: item.sold })}
    <button class="buy" data-act="buy-card" data-arg="${i}" ${item.sold || run.gold < item.price ? 'disabled' : ''}>
      ${item.sold ? 'Sold' : `🪙 ${item.price}`}</button></div>`).join('');
  return `<main class="screen shop">
    <h2>🪙 The Peddler of the Stair</h2>
    <p class="sub">"Gold for sparks, keeper. Fair and final." You carry <b class="gold">🪙 ${run.gold}</b>.</p>
    <div class="draft">${cards}</div>
    <div class="choices">
      ${shop.relic ? `<button class="choice" data-act="buy-relic" ${run.gold < shop.relicPrice ? 'disabled' : ''}>
        <b>${RELICS[shop.relic].icon} ${esc(RELICS[shop.relic].name)}</b>
        <span>${esc(RELICS[shop.relic].text)} — 🪙 ${shop.relicPrice}</span></button>` : ''}
      <button class="choice" data-act="buy-potion" ${run.gold < shop.potionPrice || run.potions.length >= 3 ? 'disabled' : ''}>
        <b>${POTIONS[shop.potion].icon} ${esc(POTIONS[shop.potion].name)}</b>
        <span>${esc(POTIONS[shop.potion].text)} — 🪙 ${shop.potionPrice}</span></button>
      <button class="choice" data-act="buy-remove" ${shop.removed || run.gold < shop.removePrice ? 'disabled' : ''}>
        <b>✂ Card Removal</b><span>${shop.removed ? 'Used' : `Thin your deck — 🪙 ${shop.removePrice}`}</span></button>
    </div>
    ${S.removing ? `<p class="sub">Choose a card to remove forever:</p>
      <div class="deckgrid">${run.deck.map((card) => cardHtml(card, { act: 'remove-card', small: true, playable: true })).join('')}</div>` : ''}
    <button class="big" data-act="leave">Leave the peddler</button>
  </main>`;
}

function eventScreen(S) {
  const event = S.event;
  if (S.eventNote) {
    return `<main class="screen event"><div class="event-icon">${event.icon}</div>
      <h2>${esc(event.title)}</h2><p class="lore">${esc(S.eventNote)}</p>
      <button class="big" data-act="leave">Continue down</button></main>`;
  }
  const choices = event.choices.map((choice, i) =>
    `<button class="choice" data-act="event" data-arg="${i}"><b>${esc(choice.label)}</b><span>${esc(choice.hint)}</span></button>`).join('');
  return `<main class="screen event"><div class="event-icon">${event.icon}</div>
    <h2>${esc(event.title)}</h2><p class="lore">${esc(event.body)}</p>
    <div class="choices">${choices}</div></main>`;
}

function treasureScreen(S) {
  return `<main class="screen event"><div class="event-icon">🎁</div>
    <h2>A Keeper's Cache</h2>
    <p class="lore">Under a loose stair: <b>${RELICS[S.treasureRelic].icon} ${esc(RELICS[S.treasureRelic].name)}</b>
      — ${esc(RELICS[S.treasureRelic].text)} And a purse of <b class="gold">🪙 ${S.treasureGold} gold</b>.</p>
    <button class="big" data-act="leave">Take it and go</button></main>`;
}

function endScreen(S, won) {
  const run = S.run;
  const minutes = Math.max(1, Math.round((Date.now() - run.startedAt) / 60000));
  return `<main class="screen end ${won ? 'won' : 'lost'}">
    <div class="event-icon">${won ? '☀' : '🕯'}</div>
    <h2>${won ? 'The tower is lit again' : 'The lantern goes out'}</h2>
    <p class="lore">${won
      ? 'The First Keeper bows, and every floor of the ash tower kindles at once. Somewhere below, bells begin to ring themselves.'
      : `On floor ${run.floor + 1}, the dark closes over the last lit lantern. The tower keeps your deck — for now.`}</p>
    <div class="scoreboard">
      <div><b>${run.score + (won ? run.hp * 5 : 0)}</b><span>score</span></div>
      <div><b>${run.kills}</b><span>foes slain</span></div>
      <div><b>${run.deck.length}</b><span>cards in deck</span></div>
      <div><b>${run.relics.length}</b><span>relics</span></div>
      <div><b>${run.turns}</b><span>turns</span></div>
      <div><b>${minutes}m</b><span>descent</span></div>
    </div>
    <button class="big" data-act="restart">↻ Descend again (new seed)</button>
    <button class="big ghost" data-act="restart-same">Retry seed ${run.seed}</button>
  </main>`;
}

function deckOverlay(S) {
  const cards = S.run.deck.slice()
    .sort((a, b) => CARDS[a.id].cost - CARDS[b.id].cost || CARDS[a.id].name.localeCompare(CARDS[b.id].name))
    .map((card) => cardHtml(card, { small: true })).join('');
  return `<div class="overlay" data-act="deck"><div class="overlay-box">
    <h2>Your deck (${S.run.deck.length})</h2><div class="deckgrid">${cards}</div>
    <p class="sub">Click anywhere to close.</p></div></div>`;
}

export function render(S) {
  const screens = {
    title: titleScreen, map: mapScreen, combat: combatScreen, reward: rewardScreen,
    rest: restScreen, shop: shopScreen, event: eventScreen, treasure: treasureScreen,
    won: (s) => endScreen(s, true), lost: (s) => endScreen(s, false),
  };
  return topbar(S) + screens[S.screen](S) + (S.showDeck ? deckOverlay(S) : '');
}

export function showEffects(effects) {
  const layer = document.getElementById('fx');
  for (const effect of effects) {
    const anchor = document.getElementById(effect.target);
    if (!anchor) continue;
    const rect = anchor.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = `floater ${effect.cls}`;
    el.textContent = effect.text;
    el.style.left = `${rect.left + rect.width / 2 + (Math.random() * 40 - 20)}px`;
    el.style.top = `${rect.top + 6}px`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }
}
