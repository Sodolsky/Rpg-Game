import {
  VERSION,
  CAMPAIGN,
  ITEMS,
  SPELLS,
  GEMS,
  AFFIXES,
  KEYSTONES,
  ENEMIES,
} from "./data.mjs";
export const clone = (value) => (typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value)));
const eq = (s, slot) => ITEMS[s.equipment[slot].id];
const aff = (s, slot, id) => s.equipment[slot].affix === id;
const gem = (s, slot, id) => s.equipment[slot].gem === id;
const key = (s, id) => s.keystone === id;
export const maxMana = (s) =>
  CAMPAIGN.startingMana + (key(s, "reservoir") ? 3 : 0);
function random(s) {
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
  return s.rng / 4294967296;
}
function pick(s, list) {
  return list[Math.floor(random(s) * list.length)];
}
function sample(s, list, n) {
  let pool = [...list],
    out = [];
  while (pool.length && out.length < n)
    out.push(pool.splice(Math.floor(random(s) * pool.length), 1)[0]);
  return out;
}
function generateFloorMap(s, floorIndex) {
  return CAMPAIGN.mapTemplate.map((row, roomIndex) =>
    row.map((template, nodeIndex) => ({
      id: `${floorIndex + 1}-${roomIndex}-${nodeIndex}`,
      type: Array.isArray(template.type) ? pick(s, template.type) : template.type,
      next: [...template.next],
    })),
  );
}
function floorDef(s) {
  return CAMPAIGN.floorDefs[s.floor] || CAMPAIGN.floorDefs.at(-1);
}
export function newRun(seed = Date.now()) {
  const s = {
    version: VERSION,
    seed: seed >>> 0,
    rng: seed >>> 0,
    phase: "map",
    floor: 0,
    room: 0,
    reachable: [0],
    hp: CAMPAIGN.startingHp,
    maxHp: CAMPAIGN.startingHp,
    mana: CAMPAIGN.startingMana,
    gold: CAMPAIGN.startingGold,
    charges: CAMPAIGN.charges,
    equipment: {
      weapon: { id: "sword", gem: null, affix: null },
      defense: { id: "shield", gem: null, affix: null },
      grimoire: { id: "ember", gem: null, affix: null },
      belt: { id: "belt", gem: null, affix: null },
    },
    inventory: [],
    gems: [],
    keystone: null,
    map: [],
    maps: [],
    currentNode: null,
    log: [],
    combat: null,
    reward: [],
    shop: [],
    visited: [],
  };
  s.maps = CAMPAIGN.floorDefs.map((_, index) => generateFloorMap(s, index));
  s.map = s.maps[0];
  return s;
}
function log(s, text, type = "info") {
  s.eventId = (s.eventId || 0) + 1;
  s.log.unshift({ text, type, id: s.eventId });
  s.log.length = Math.min(s.log.length, 70);
}
export function intent(enemy, { savedBlock = enemy.block || 0, combat = null } = {}) {
  const d = ENEMIES[enemy.kind];
  if (enemy.statuses?.stagger) {
    return {
      name: "Przeciążenie",
      icon: "💫",
      animation: "hurt",
      skip: true,
      damage: 0,
      description: "Automat traci tę akcję po przełamaniu Adaptacji.",
    };
  }
  const pool = enemy.enraged && d.phase2 ? d.phase2 : d.intents;
  const i = pool[enemy.step % pool.length];
  const powerMultiplier = 1 + (enemy.power || 0);
  const statusDamage = i.damagePerStatus
    ? (enemy.statuses?.[i.damagePerStatus.status] || 0) * i.damagePerStatus.value
    : 0;
  const scaledDamage = i.damage
    ? Math.round(i.damage * enemy.scale * powerMultiplier)
    : 0;
  const playerStatusBonus = i.bonusIfPlayerStatus && combat?.statuses?.[i.bonusIfPlayerStatus.status]
    ? i.bonusIfPlayerStatus.value
    : 0;
  return {
    ...i,
    damage:
      scaledDamage +
      Math.round(playerStatusBonus * enemy.scale) +
      Math.round(statusDamage * enemy.scale) +
      Math.round(savedBlock * (i.damageFromBlock || 0)),
    powerMultiplier,
  };
}
export function intentDescription(enemy, combat = null) {
  const i = intent(enemy, { combat });
  const parts = [];
  if (i.damage) parts.push(`${i.damage} obrażeń`);
  if (i.block) parts.push(`+${i.block} Bloku`);
  if (i.allyBlock) parts.push(`+${i.allyBlock} Bloku dla rannego sojusznika`);
  if (i.blockPierce) parts.push(`ignoruje ${Math.round(i.blockPierce * 100)}% Bloku`);
  if (i.allyPower) parts.push(`następny atak sojusznika +${Math.round(i.allyPower * 100)}%`);
  if (i.defensePenalty) parts.push(`następna Obrona gracza −${i.defensePenalty} Bloku`);
  if (i.applySelf?.status === "aimed") parts.push("przygotowuje strzałę przebijającą");
  if (i.amplifyPlayerBurn) parts.push(`Podpalenie gracza +${i.amplifyPlayerBurn}/turę`);
  if (i.detonatePlayerBurn) parts.push("zużywa i detonuje pozostałe Podpalenie gracza");
  if (i.shatterPlayerBlock) parts.push(`przed ciosem niszczy ${Math.round(i.shatterPlayerBlock * 100)}% Bloku gracza`);
  if (i.consumePlayerBurnHeal) parts.push(`zużywa Podpalenie, lecząc się za ${i.consumePlayerBurnHeal}× jego mocy`);
  if (i.applySelf?.status === "dodge") parts.push("unika następnego bezpośredniego trafienia");
  if (i.incrementSelf) parts.push(`dodaje ${i.incrementSelf.value} do licznika ${i.incrementSelf.status}`);
  if (i.applyPlayerStatus) parts.push(`nakłada status ${i.applyPlayerStatus.status}`);
  if (i.bonusIfPlayerStatus) parts.push(`+${i.bonusIfPlayerStatus.value} przeciw oznaczonemu graczowi`);
  if (i.applyAdaptation) parts.push("35% redukcji przeciw ostatniemu typowi obrażeń");
  return i.description || parts.join(" · ") || "Efekt specjalny";
}
function spawn(s, kind, index) {
  const d = ENEMIES[kind],
    depth = s.floor * CAMPAIGN.roomsPerFloor + s.room,
    scale = d.isBoss ? 1 : 1 + depth * CAMPAIGN.enemyGrowthPerFloor,
    hp = Math.round(d.hp * scale);
  return {
    id: index,
    kind,
    name: d.name,
    hp,
    maxHp: hp,
    armor: d.armor,
    block: 0,
    burn: null,
    chill: false,
    statuses: {},
    power: 0,
    reactions: {},
    step: 0,
    scale,
    enraged: false,
  };
}
function startFight(s, type) {
  const def = floorDef(s);
  const kinds =
    type === "boss"
      ? [def.boss]
      : type === "elite"
        ? [def.elite]
        : s.room < 2
          ? [pick(s, def.enemies)]
          : sample(s, def.enemies, 2);
  s.phase = "combat";
  s.mana = maxMana(s);
  s.combat = {
    turn: 1,
    ap: 3,
    block: 0,
    burn: null,
    defensePenalty: 0,
    statuses: {},
    used: [],
    potionUsed: false,
    lastAction: null,
    riposte: 0,
    weaponUsed: false,
    triggered: [],
    triggerCount: 0,
    awaitingEnemies: false,
    enemies: kinds.map((k, i) => spawn(s, k, i)),
  };
  s.log = [];
  log(
    s,
    `Stage ${def.id}, komnata ${s.room + 1}/${CAMPAIGN.roomsPerFloor}: ${type === "boss" ? def.name + " — boss" : type === "elite" ? "elita" : "walka"}. Mana odnowiona, HP i ładunki zachowane.`,
  );
}
export function enter(s, index) {
  if (s.phase !== "map") return false;
  const node = s.map[s.room]?.[index];
  if (!node || !s.reachable.includes(index)) return false;
  const type = node.type;
  s.currentNode = clone(node);
  s.visited.push({ floor: s.floor + 1, room: s.room + 1, index, type });
  if (["fight", "elite", "boss"].includes(type)) startFight(s, type);
  else {
    s.phase = type;
    if (type === "shop") {
      s.shop = offers(s, 4);
      s.shopChargeBought = false;
    }
  }
  return true;
}
function completeRoom(s) {
  const node = s.currentNode;
  if (!node) return false;
  if (node.type === "boss") {
    s.floor++;
    s.room = 0;
    s.reachable = [0];
    s.currentNode = null;
    if (s.floor >= CAMPAIGN.floors) {
      s.phase = "won";
      return true;
    }
    s.map = s.maps[s.floor];
    s.phase = "map";
    return true;
  }
  s.room++;
  s.reachable = [...node.next];
  s.currentNode = null;
  s.phase = "map";
  return true;
}
function offers(s, n) {
  let list = [
    ...Object.keys(ITEMS)
      .filter((id) => id !== "belt")
      .map((id) => ({
        type: "item",
        id,
        affix: pick(
          s,
          Object.keys(AFFIXES).filter(
            (a) => AFFIXES[a].slot === ITEMS[id].slot,
          ),
        ),
      })),
    ...Object.keys(GEMS).map((id) => ({ type: "gem", id })),
  ];
  return sample(s, list, n);
}
function check(s) {
  if (s.hp <= 0) {
    s.hp = 0;
    s.phase = "dead";
    log(s, "Wyprawa zakończona.", "danger");
    return;
  }
  if (s.combat.enemies.every((e) => e.hp <= 0)) {
    const roomType = s.currentNode?.type;
    s.gold += roomType === "boss" ? 45 : roomType === "elite" ? 35 : 20;
    s.reward = offers(s, roomType === "fight" ? 2 : 3);
    s.phase = "reward";
    log(s, "Zwycięstwo! Wybierz jedną nagrodę.", "heal");
  }
}
function burn(s, target, power) {
  target.burn = { damage: Math.max(target.burn?.damage || 0, power), turns: 2 };
  log(
    s,
    `${target.name || "Gracz"}: Podpalenie ${target.burn.damage}/turę przez 2 tury. Mocniejszy efekt zastępuje słabszy; ponowne nałożenie odnawia czas.`,
    "fire",
  );
}
function hit(
  s,
  e,
  raw,
  {
    pierce = false,
    bypassBlock = false,
    label = "Trafienie",
    type = "damage",
  } = {},
) {
  if (!bypassBlock && e.statuses?.dodge) {
    delete e.statuses.dodge;
    log(s, `${label} → ${e.name}: UNIK. Zniknięcie zostało przełamane.`, "magic");
    return 0;
  }
  const reaction = ENEMIES[e.kind]?.passives?.onDirectHitTaken;
  const damageType = type === "damage" || type === "block" ? "physical" : type;
  let adjustedRaw = raw;
  if (!bypassBlock && reaction?.type === "adaptDamage" && e.statuses?.adaptType) {
    if (e.statuses.adaptType === damageType) {
      adjustedRaw *= 1 - reaction.reduction;
      log(s, `${e.name}: Adaptacja redukuje ${damageType} o ${Math.round(reaction.reduction * 100)}%.`, "block");
    } else {
      delete e.statuses.adaptType;
      e.statuses.stagger = 1;
      log(s, `${e.name}: zmiana typu obrażeń przełamuje Adaptację — następna akcja przepada.`, "magic");
    }
    e.lastDamageType = damageType;
  }
  const armor = pierce ? 0 : e.armor,
    after = Math.max(0, Math.round(adjustedRaw) - armor),
    blocked = bypassBlock ? 0 : Math.min(e.block, after),
    loss = Math.min(e.hp, after - blocked);
  e.block -= blocked;
  e.hp -= loss;
  log(
    s,
    `${label} → ${e.name}: ${Math.round(adjustedRaw)} − pancerz ${armor} − Blok ${blocked} = ${after - blocked} obrażeń; HP −${loss}.`,
    type,
  );
  if (!bypassBlock && loss > 0 && reaction?.type === "adaptDamage") {
    e.lastDamageType = damageType;
  }
  if (!bypassBlock && loss > 0 && reaction?.type === "reduceCounter") {
    const alreadyUsed = reaction.oncePerTurn && e.reactions?.[reaction.status] === s.combat.turn;
    const current = e.statuses?.[reaction.status] || 0;
    if (!alreadyUsed && current > 0) {
      e.statuses[reaction.status] = Math.max(0, current - reaction.amount);
      e.reactions[reaction.status] = s.combat.turn;
      log(s, `${e.name}: trafienie cofa licznik ${reaction.status} do ${e.statuses[reaction.status]}.`, "magic");
    }
  }
  return loss;
}
function directBonus(s, family, triggered = false) {
  let n = key(s, "furnace") ? -2 : 0;
  if (family === "weapon" && key(s, "bastion")) n -= 3;
  if (
    !triggered &&
    key(s, "weave") &&
    ["weapon", "spell"].includes(s.combat.lastAction)
  )
    n += s.combat.lastAction === family ? -3 : 5;
  return n;
}
export function actionInfo(s, id) {
  if (s.phase !== "combat") return { reason: "Poza walką" };
  const c = s.combat;
  if (c.awaitingEnemies) return { reason: "Trwa odpowiedź przeciwników" };
  let a;
  if (id === "attack")
    a = {
      name: "Atak",
      ap: eq(s, "weapon").cost || 1,
      mana: 0,
      hp: aff(s, "weapon", "sacrifice") ? 3 : 0,
    };
  else if (id === "defend")
    a = { name: "Obrona", ap: eq(s, "defense").cost || 1, mana: 0 };
  else if (id === "meditate") a = { name: "Medytacja", ap: 1, mana: 0 };
  else if (id === "potion") a = { name: "Mikstura", ap: 1, mana: 0 };
  else {
    const d = SPELLS[id];
    if (!d || !eq(s, "grimoire").spells.includes(id))
      return { reason: "Brak tego czaru" };
    a = {
      ...d,
      mana: d.mana
        ? Math.max(
            1,
            d.mana -
              (gem(s, "grimoire", "focus") ? 1 : 0) -
              (aff(s, "grimoire", "frugal") && !c.used.some((x) => SPELLS[x])
                ? 1
                : 0),
          )
        : 0,
      hp: d.hp ? Math.ceil(s.maxHp * d.hp) : 0,
    };
  }
  if (c.ap < a.ap) a.reason = "Za mało PA";
  else if (s.mana < a.mana) a.reason = "Za mało Many";
  else if (a.hp && s.hp <= a.hp) a.reason = "Nie możesz opłacić kosztu HP";
  else if ((SPELLS[id] || id === "meditate") && c.used.includes(id))
    a.reason = "Wykorzystano w tej turze";
  else if (
    id === "potion" &&
    (c.potionUsed || s.charges <= 0 || s.hp === s.maxHp)
  )
    a.reason = c.potionUsed
      ? "Mikstura użyta w tej walce"
      : s.charges <= 0
        ? "Brak ładunków"
        : "Pełne HP";
  return a;
}
function castSpell(s, id, target, triggered = false) {
  const d = SPELLS[id],
    scale = triggered ? 0.5 : 1,
    c = s.combat;
  let power = d.damage || 0;
  if (!triggered && aff(s, "grimoire", "ritual") && c.lastAction === "weapon")
    power += 4;
  if (d.damage)
    hit(
      s,
      target,
      Math.max(0, (power + directBonus(s, "spell", triggered)) * scale),
      { label: d.name, type: d.burn ? "fire" : "magic" },
    );
  if (d.block) {
    const block = Math.round(d.block * scale);
    c.block += block;
    log(s, `${d.name}: +${block} Bloku.`, "block");
  }
  if (target?.hp > 0) {
    if (d.burn)
      burn(
        s,
        target,
        Math.max(1, Math.round((d.burn + (key(s, "furnace") ? 2 : 0)) * scale)),
      );
    if (d.chill) {
      target.chill = true;
      log(s, `${target.name}: Chill — następny atak −30%.`, "magic");
    }
    if (d.detonate && target.burn) {
      hit(s, target, target.burn.damage * target.burn.turns * scale, {
        pierce: true,
        label: "Detonacja",
        type: "fire",
      });
      target.burn = null;
    }
  }
}
function resolveAction(s, id, targetId) {
  const a = actionInfo(s, id);
  if (a.reason) return false;
  const c = s.combat,
    target =
      c.enemies.find((e) => e.id === targetId && e.hp > 0) ||
      c.enemies.find((e) => e.hp > 0);
  if (!target) return false;
  c.ap -= a.ap;
  s.mana -= a.mana;
  s.hp -= a.hp || 0;
  if (a.hp) log(s, `${a.name}: koszt ${a.hp} HP.`, "danger");
  if (id === "attack") {
    const w = eq(s, "weapon");
    let power = w.damage + directBonus(s, "weapon") + c.riposte;
    if (aff(s, "weapon", "hunter") && target.burn) power += 4;
    if (aff(s, "weapon", "sacrifice")) power += 5;
    if (aff(s, "weapon", "patient") && c.lastAction === "defend") power += 5;
    power = Math.max(0, power);
    const detonating =
      key(s, "ash") && target.burn ? target.burn.damage * target.burn.turns : 0;
    const hits = gem(s, "weapon", "echo") ? 2 : 1,
      perHit = hits === 2 ? Math.round(power * 0.6) : power;
    for (let i = 0; i < hits && target.hp > 0; i++)
      hit(s, target, perHit, {
        pierce: w.pierce,
        label: `Atak ${hits === 2 ? `${i + 1}/2}` : ""}`,
      });
    if (gem(s, "weapon", "chain")) {
      const other = c.enemies.find((e) => e.hp > 0 && e.id !== target.id);
      if (other)
        hit(s, other, Math.round(power * 0.5), { label: "Rozszczepienie" });
    }
    if (target.hp > 0) {
      if (detonating) {
        hit(s, target, detonating, {
          pierce: true,
          label: "Popielny Wybuch",
          type: "fire",
        });
        target.burn = null;
      } else if (w.burn || gem(s, "weapon", "ignite"))
        burn(
          s,
          target,
          Math.max(w.burn || 0, gem(s, "weapon", "ignite") ? 3 : 0) +
            (key(s, "furnace") ? 2 : 0),
        );
      if (gem(s, "weapon", "chill")) {
        target.chill = true;
        log(s, `${target.name}: Chill — następny atak −30%.`, "magic");
      }
    }
    c.riposte = 0;
    c.weaponUsed = true;
  } else if (id === "defend") {
    const d = eq(s, "defense");
    const cursePenalty = c.defensePenalty || 0;
    const block = Math.max(
      0,
      d.block +
        (key(s, "bastion") ? 5 : 0) -
        (key(s, "reservoir") ? 4 : 0) +
        (aff(s, "defense", "steady") && !c.used.includes("defend") ? 5 : 0) -
        (aff(s, "defense", "thorn") ? 2 : 0) -
        cursePenalty,
    );
    c.defensePenalty = 0;
    c.block += block;
    c.riposte = Math.max(
      c.riposte,
      (d.riposte || 0) + (key(s, "counter") ? 6 : 0),
    );
    log(
      s,
      `Obrona: +${block} Bloku${cursePenalty ? ` (Klątwa −${cursePenalty})` : ""}${c.riposte ? `, następny atak +${c.riposte}` : ""}.`,
      "block",
    );
  } else if (id === "meditate") {
    const restored = Math.min(2, maxMana(s) - s.mana);
    s.mana += restored;
    log(s, `Medytacja: +${restored} Many, koszt 1 PA.`, "magic");
  } else if (id === "potion") {
    const healing = Math.min(
      s.maxHp - s.hp,
      Math.round(s.maxHp * (aff(s, "belt", "reserve") ? 0.4 : 0.5)),
    );
    s.hp += healing;
    s.charges--;
    c.potionUsed = true;
    if (gem(s, "belt", "cleanse")) {
      c.burn = null;
      c.block += 6;
    }
    if (aff(s, "belt", "reserve")) c.block += 10;
    log(
      s,
      `Mikstura: +${healing} HP. Pozostało ${s.charges} ładunków na wyprawę.`,
      "heal",
    );
  } else castSpell(s, id, target);
  c.used.push(id);
  c.lastAction = id === "attack" ? "weapon" : SPELLS[id] ? "spell" : id;
  check(s);
  return true;
}
export function act(s, id, targetId, { deferEnemyTurn = false } = {}) {
  if (!resolveAction(s, id, targetId)) return false;
  if (s.phase === "combat" && s.combat.ap === 0) {
    s.combat.awaitingEnemies = true;
    if (!deferEnemyTurn) endTurn(s);
  }
  return true;
}
export function queueEndTurn(s) {
  if (s.phase !== "combat" || s.combat.awaitingEnemies) return false;
  s.combat.ap = 0;
  s.combat.awaitingEnemies = true;
  return true;
}
export function preview(s, id, targetId) {
  const a = actionInfo(s, id);
  if (a.reason) return { ...a, text: a.reason };
  const copy = clone(s),
    before = copy.eventId || 0;
  resolveAction(copy, id, targetId);
  return {
    ...a,
    text: copy.log
      .filter((x) => x.id > before)
      .reverse()
      .map((x) => x.text)
      .join(" "),
  };
}
function trigger(s, id, e) {
  const c = s.combat;
  if (c.triggered.includes(id) || c.triggerCount >= 2 || e.hp <= 0) return;
  if (id === "cast") {
    const spell = eq(s, "grimoire").spells[0],
      d = SPELLS[spell],
      cost = d.mana
        ? Math.max(1, d.mana - (gem(s, "grimoire", "focus") ? 1 : 0))
        : 0;
    if (c.used.includes(spell) || s.mana < cost || d.hp) return;
    c.triggered.push(id);
    c.triggerCount++;
    c.used.push(spell);
    s.mana -= cost;
    log(
      s,
      `Zaklęcie Osłony: ${d.name}, koszt ${cost} Many, 50% siły.`,
      "magic",
    );
    castSpell(s, spell, e, true);
  } else {
    c.triggered.push(id);
    c.triggerCount++;
    hit(s, e, id === "riposte" ? 5 : 4, { label: "Kontratak", type: "block" });
  }
}
export function beginEnemyTurn(s) {
  if (s.phase !== "combat") return false;
  const c = s.combat;
  if (c.enemyTurn) return true;
  c.awaitingEnemies = false;
  c.ap = 0;
  log(s, `Tura wrogów — runda ${c.turn}.`);
  c.enemyTurn = {
    cursor: 0,
    savedBlocks: Object.fromEntries(c.enemies.map((enemy) => [enemy.id, enemy.block || 0])),
  };
  for (const enemy of c.enemies) enemy.block = 0;
  return true;
}

function nextLivingEnemy(c) {
  if (!c.enemyTurn) return null;
  while (c.enemyTurn.cursor < c.enemies.length) {
    const enemy = c.enemies[c.enemyTurn.cursor];
    if (enemy.hp > 0) return enemy;
    c.enemyTurn.cursor++;
  }
  return null;
}

export function currentEnemyAction(s) {
  if (s.phase !== "combat" || !s.combat.enemyTurn) return null;
  const c = s.combat;
  const enemy = nextLivingEnemy(c);
  if (!enemy) return null;
  return {
    enemyId: enemy.id,
    intent: intent(enemy, {
      savedBlock: c.enemyTurn.savedBlocks[enemy.id] || 0,
      combat: c,
    }),
  };
}

export function resolveEnemyAction(s) {
  if (s.phase !== "combat") return null;
  if (!s.combat.enemyTurn) beginEnemyTurn(s);
  const c = s.combat;
  const e = nextLivingEnemy(c);
  if (!e) return null;
  const hpBefore = s.hp;
  const i = intent(e, {
    savedBlock: c.enemyTurn.savedBlocks[e.id] || 0,
    combat: c,
  });
    if (i.skip) {
      delete e.statuses.stagger;
      log(s, `${e.name}: Przeciążenie — akcja przepada.`, "magic");
    }
    if (i.consumePlayerBurnHeal && !c.burn) {
      i.damage = Math.round((i.fallbackDamage || 0) * e.scale * (1 + (e.power || 0)));
    }
    if (i.shatterPlayerBlock && c.block > 0) {
      const shattered = Math.floor(c.block * i.shatterPlayerBlock);
      c.block -= shattered;
      log(s, `${e.name} kruszy ${shattered} Bloku przed uderzeniem.`, "danger");
    }
    if (!i.skip && i.damage) {
      const chill = e.chill ? 0.7 : 1,
        raw = i.damage,
        weak = Math.round(raw * chill),
        armor = s.equipment.defense.id === "plate" ? 2 : 0,
        afterArmor = Math.max(0, weak - armor),
        blockCap = Math.round(afterArmor * (1 - (i.blockPierce || 0))),
        blocked = Math.min(c.block, blockCap),
        damage = afterArmor - blocked,
        loss = Math.min(s.hp, damage);
      c.block -= blocked;
      s.hp -= loss;
      e.chill = false;
      log(
        s,
        `${e.name} — ${i.name}: ${raw}${chill < 1 ? " × 70% (Chill)" : ""} − pancerz ${armor} − Blok ${blocked}${i.blockPierce ? ` (${Math.round(i.blockPierce * 100)}% przebicia)` : ""} = ${damage} obrażeń; HP −${loss}.`,
        "enemy",
      );
      e.power = 0;
      if (s.hp <= 0) {
        check(s);
        c.enemyTurn.cursor++;
        return { enemyId: e.id, intent: i, damageTaken: hpBefore - s.hp };
      }
      if (i.burn && damage > 0) burn(s, c, i.burn);
      if (blocked > 0) {
        if (gem(s, "defense", "cast")) trigger(s, "cast", e);
        if (gem(s, "defense", "riposte")) trigger(s, "riposte", e);
        if (aff(s, "defense", "thorn")) trigger(s, "thorn", e);
      }
    } else if (i.block) {
      e.block = i.block;
      log(s, `${e.name}: +${i.block} Bloku.`, "block");
    }
    if (i.amplifyPlayerBurn) {
      if (c.burn) {
        c.burn.damage += i.amplifyPlayerBurn;
        c.burn.turns = Math.max(c.burn.turns, 2);
        log(s, `${e.name} podsyca Podpalenie gracza do ${c.burn.damage}/turę.`, "fire");
      } else burn(s, c, i.amplifyPlayerBurn);
    }
    if (i.detonatePlayerBurn && c.burn && s.hp > 0) {
      const detonation = Math.min(s.hp, c.burn.damage * c.burn.turns);
      s.hp -= detonation;
      log(s, `${e.name} detonuje Podpalenie gracza: HP −${detonation}.`, "fire");
      c.burn = null;
    }
    if (i.consumePlayerBurnHeal && c.burn) {
      const healing = Math.min(e.maxHp - e.hp, c.burn.damage * i.consumePlayerBurnHeal);
      e.hp += healing;
      c.burn = null;
      log(s, `${e.name} pożera Podpalenie: +${healing} HP.`, "heal");
    }
    if (s.hp <= 0) {
      check(s);
      c.enemyTurn.cursor++;
      return { enemyId: e.id, intent: i, damageTaken: hpBefore - s.hp };
    }
    if (i.allyBlock) {
      const candidates = c.enemies.filter((ally) => ally.hp > 0 && ally.id !== e.id);
      const ally = candidates.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] || e;
      ally.block += i.allyBlock;
      log(s, `${e.name} osłania ${ally.name}: +${i.allyBlock} Bloku.`, "block");
    }
    if (i.allyPower) {
      const ally = c.enemies.find((candidate) => candidate.hp > 0 && candidate.id !== e.id) || e;
      ally.power = Math.max(ally.power || 0, i.allyPower);
      log(s, `${e.name} wzmacnia ${ally.name}: następny atak +${Math.round(i.allyPower * 100)}%.`, "danger");
    }
    if (i.defensePenalty) {
      c.defensePenalty = Math.max(c.defensePenalty || 0, i.defensePenalty);
      log(s, `${e.name}: Klątwa kruszenia — następna Obrona daje o ${i.defensePenalty} mniej Bloku.`, "danger");
    }
    if (i.applySelf) {
      e.statuses[i.applySelf.status] = i.applySelf.value ?? true;
      log(s, `${e.name}: ${i.name}.`, "enemy");
    }
    if (i.applyPlayerStatus) {
      c.statuses[i.applyPlayerStatus.status] = i.applyPlayerStatus.value ?? true;
      log(s, `${e.name}: ${i.name} nakłada ${i.applyPlayerStatus.status}.`, "danger");
    }
    if (i.consumePlayerStatus) delete c.statuses[i.consumePlayerStatus];
    if (i.applyAdaptation) {
      e.statuses.adaptType = e.lastDamageType || "physical";
      log(s, `${e.name}: Adaptacja na ${e.statuses.adaptType} — 35% redukcji.`, "block");
    }
    if (i.incrementSelf) {
      const current = e.statuses[i.incrementSelf.status] || 0;
      e.statuses[i.incrementSelf.status] = Math.min(
        i.incrementSelf.max ?? Infinity,
        current + i.incrementSelf.value,
      );
      log(s, `${e.name}: ${i.incrementSelf.status} ${e.statuses[i.incrementSelf.status]}/${i.incrementSelf.max}.`, "danger");
    }
    if (i.consumeSelf) delete e.statuses[i.consumeSelf];
    if (e.hp > 0 && e.burn) {
      hit(s, e, e.burn.damage, {
        pierce: true,
        bypassBlock: true,
        label: "Podpalenie",
        type: "fire",
      });
      if (--e.burn.turns <= 0) e.burn = null;
    }
    if (!i.skip) e.step++;
    const enemyData = ENEMIES[e.kind];
    if (enemyData.phase2 && !e.enraged && e.hp > 0 && e.hp <= e.maxHp / 2) {
      e.enraged = true;
      e.step = 0;
      log(s, enemyData.phase2Text || `${e.name} wchodzi w drugą fazę!`, "danger");
    }
  c.enemyTurn.cursor++;
  check(s);
  return { enemyId: e.id, intent: i, damageTaken: Math.max(0, hpBefore - s.hp) };
}

export function finishEnemyTurn(s) {
  if (s.phase !== "combat") return false;
  const c = s.combat;
  if (!c.enemyTurn || nextLivingEnemy(c)) return false;
  if (c.burn) {
    const loss = Math.min(s.hp, c.burn.damage);
    s.hp -= loss;
    log(s, `Podpalenie gracza: −${loss} HP (omija Blok).`, "fire");
    if (--c.burn.turns <= 0) c.burn = null;
  }
  delete c.enemyTurn;
  check(s);
  if (s.phase !== "combat") return true;
  c.turn++;
  c.ap = key(s, "counter") && !c.weaponUsed ? 2 : 3;
  c.block = 0;
  c.used = [];
  c.lastAction = null;
  c.riposte = 0;
  c.weaponUsed = false;
  c.triggered = [];
  c.triggerCount = 0;
  s.mana = Math.min(maxMana(s), s.mana + (key(s, "reservoir") ? 2 : 1));
  log(
    s,
    `Twoja tura ${c.turn}: ${c.ap} PA, +${key(s, "reservoir") ? 2 : 1} Many.`,
  );
  return true;
}

export function endTurn(s) {
  if (!beginEnemyTurn(s)) return false;
  while (s.phase === "combat" && currentEnemyAction(s)) resolveEnemyAction(s);
  if (s.phase === "combat") finishEnemyTurn(s);
  return true;
}
function grant(s, reward) {
  if (reward.type === "gem") s.gems.push(reward.id);
  else s.inventory.push({ id: reward.id, affix: reward.affix, gem: null });
}
export function claim(s, index) {
  if (s.phase !== "reward") return false;
  if (index >= 0) {
    if (!s.reward[index]) return false;
    grant(s, s.reward[index]);
  }
  s.reward = [];
  return completeRoom(s);
}
export function equip(s, index) {
  if (s.phase === "combat" || ["dead"].includes(s.phase)) return false;
  const item = s.inventory[index];
  if (!item) return false;
  const slot = ITEMS[item.id].slot;
  [s.equipment[slot], s.inventory[index]] = [item, s.equipment[slot]];
  s.mana = Math.min(s.mana, maxMana(s));
  return true;
}
export function socket(s, slot, index) {
  if (s.phase === "combat" || s.phase === "dead" || !s.equipment[slot])
    return false;
  const id = s.gems[index];
  if (!id || !GEMS[id].slots.includes(slot)) return false;
  const old = s.equipment[slot].gem;
  s.equipment[slot].gem = id;
  s.gems.splice(index, 1);
  if (old) s.gems.push(old);
  return true;
}
export function unsocket(s, slot) {
  if (s.phase === "combat" || s.phase === "dead" || !s.equipment[slot]?.gem)
    return false;
  s.gems.push(s.equipment[slot].gem);
  s.equipment[slot].gem = null;
  return true;
}
export function chooseKeystone(s, id) {
  if (s.phase !== "map" || s.keystone || !KEYSTONES[id]) return false;
  s.keystone = id;
  s.mana = maxMana(s);
  return true;
}
export function roomAction(s, choice) {
  if (s.phase === "camp") {
    if (choice === "heal") s.hp = Math.min(s.maxHp, s.hp + 25);
    else if (choice === "charge") s.charges = Math.min(2, s.charges + 1);
    else if (choice === "gem")
      grant(s, { type: "gem", id: pick(s, Object.keys(GEMS)) });
    else return false;
    return completeRoom(s);
  }
  if (s.phase === "event") {
    if (choice === "risk") {
      if (s.hp <= 12) return false;
      s.hp -= 12;
      grant(s, offers(s, 1)[0]);
    } else if (choice === "gold") s.gold += 15;
    else return false;
    return completeRoom(s);
  }
  if (s.phase === "shop") {
    if (choice === "leave") {
      return completeRoom(s);
    }
    if (choice === "charge") {
      if (s.gold < 30 || s.charges >= 2 || s.shopChargeBought) return false;
      s.gold -= 30;
      s.charges++;
      s.shopChargeBought = true;
      return true;
    }
    const offer = s.shop[choice];
    if (!offer || s.gold < 35) return false;
    s.gold -= 35;
    grant(s, offer);
    s.shop[choice] = null;
    return true;
  }
  return false;
}
export function serialize(s) {
  return JSON.stringify(s);
}
export function restore(raw) {
  const s = JSON.parse(raw);
  if (
    s.version !== VERSION ||
    !Number.isFinite(s.hp) ||
    !Array.isArray(s.map) ||
    !Array.isArray(s.maps) ||
    !Number.isInteger(s.room) ||
    !Array.isArray(s.reachable) ||
    !Number.isInteger(s.floor) ||
    s.floor < 0 ||
    s.floor > CAMPAIGN.floors ||
    s.room < 0 ||
    s.room >= CAMPAIGN.roomsPerFloor ||
    !s.equipment ||
    ![
      "map",
      "combat",
      "reward",
      "camp",
      "event",
      "shop",
      "dead",
      "won",
    ].includes(s.phase)
  )
    throw Error("Nieobsługiwany zapis prototypu");
  return s;
}
