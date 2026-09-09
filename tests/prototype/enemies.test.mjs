import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../../prototype/engine.mjs";
import { CAMPAIGN, ENEMIES } from "../../prototype/data.mjs";

function combatState() {
  const state = E.newRun(41);
  E.enter(state, 0);
  state.combat.enemies[0].hp = state.combat.enemies[0].maxHp = 100;
  state.combat.enemies[0].scale = 1;
  return state;
}

function replaceEnemy(enemy, kind, overrides = {}) {
  const data = ENEMIES[kind];
  Object.assign(enemy, {
    kind,
    name: data.name,
    hp: data.hp,
    maxHp: data.hp,
    armor: data.armor,
    block: 0,
    burn: null,
    chill: false,
    statuses: {},
    power: 0,
    reactions: {},
    step: 0,
    scale: 1,
    enraged: false,
    ...overrides,
  });
  return enemy;
}

test("all ten new enemies belong to their floor and expose complete animation contracts", () => {
  const expectedByFloor = [
    ["bone_archer", "crypt_guard", "grave_hexer"],
    ["cinder_imp", "basalt_golem", "furnace_maw"],
    ["shadow_stalker", "void_bellkeeper"],
    ["forge_hound", "soul_automaton"],
  ];
  assert.equal(expectedByFloor.flat().length, 10);
  expectedByFloor.forEach((ids, floorIndex) => ids.forEach((id) => {
    assert.ok(CAMPAIGN.floorDefs[floorIndex].enemies.includes(id));
    assert.deepEqual(Object.keys(ENEMIES[id].animations), [
      "idle",
      "attack",
      "special",
      "hurt",
      "death",
    ]);
  }));
});

test("staged enemy turn resolves each group member separately and matches endTurn", () => {
  const staged = combatState();
  staged.combat.enemies = [
    replaceEnemy(staged.combat.enemies[0], "bone_archer", { step: 0 }),
    replaceEnemy({ id: 1 }, "forge_hound", { step: 0 }),
  ];
  const immediate = JSON.parse(JSON.stringify(staged));

  assert.equal(E.beginEnemyTurn(staged), true);
  assert.equal(E.currentEnemyAction(staged).enemyId, staged.combat.enemies[0].id);
  E.resolveEnemyAction(staged);
  assert.equal(E.currentEnemyAction(staged).enemyId, staged.combat.enemies[1].id);
  E.resolveEnemyAction(staged);
  assert.equal(E.currentEnemyAction(staged), null);
  assert.equal(E.finishEnemyTurn(staged), true);

  E.endTurn(immediate);
  assert.equal(staged.hp, immediate.hp);
  assert.equal(staged.combat.turn, immediate.combat.turn);
  assert.equal(staged.combat.ap, immediate.combat.ap);
});

test("piercing arrow ignores half of player Block and consumes Aim", () => {
  const state = combatState();
  const archer = replaceEnemy(state.combat.enemies[0], "bone_archer", {
    hp: 100,
    maxHp: 100,
    step: 2,
    statuses: { aimed: 1 },
  });
  state.combat.block = 100;
  E.endTurn(state);
  assert.equal(state.hp, 93);
  assert.equal(archer.statuses.aimed, undefined);
  assert.ok(state.log.some((entry) => entry.text.includes("Blok 8 (50% przebicia)")));
});

test("crypt guard protects the most wounded ally", () => {
  const state = combatState();
  const guard = replaceEnemy(state.combat.enemies[0], "crypt_guard", { step: 1 });
  const ally = replaceEnemy({ id: 1 }, "bone_archer", { hp: 10 });
  state.combat.enemies = [guard, ally];
  state.combat.block = 100;
  E.endTurn(state);
  assert.equal(ally.block, 10);
  assert.ok(state.log.some((entry) => entry.text.includes("osłania Kościany Łucznik")));
});

test("grave hexer empowers one attack and its curse weakens one Defense", () => {
  const empowered = combatState();
  const hexer = replaceEnemy(empowered.combat.enemies[0], "grave_hexer", { step: 1 });
  const archer = replaceEnemy({ id: 1 }, "bone_archer");
  empowered.combat.enemies = [hexer, archer];
  E.endTurn(empowered);
  assert.equal(empowered.hp, 91);
  assert.equal(archer.power, 0);

  const cursed = combatState();
  replaceEnemy(cursed.combat.enemies[0], "grave_hexer", { step: 2 });
  E.endTurn(cursed);
  assert.equal(cursed.combat.defensePenalty, 5);
  E.act(cursed, "defend", 0, { deferEnemyTurn: true });
  assert.equal(cursed.combat.block, 8);
  assert.equal(cursed.combat.defensePenalty, 0);
});

test("cinder imp strengthens and detonates player Burn", () => {
  const state = combatState();
  replaceEnemy(state.combat.enemies[0], "cinder_imp", { step: 1 });
  state.combat.burn = { damage: 3, turns: 2 };
  state.combat.block = 100;
  E.endTurn(state);
  assert.deepEqual(state.combat.burn, { damage: 5, turns: 1 });

  state.combat.enemies[0].step = 2;
  state.combat.block = 100;
  const hp = state.hp;
  E.endTurn(state);
  assert.equal(state.hp, hp - 5);
  assert.equal(state.combat.burn, null);
});

test("basalt golem shatters half of Block before dealing damage", () => {
  const state = combatState();
  replaceEnemy(state.combat.enemies[0], "basalt_golem", { step: 2 });
  state.combat.block = 20;
  E.endTurn(state);
  assert.equal(state.hp, 98);
  assert.ok(state.log.some((entry) => entry.text.includes("kruszy 10 Bloku")));
});

test("furnace maw consumes Burn to heal or attacks when there is no Burn", () => {
  const fed = combatState();
  const maw = replaceEnemy(fed.combat.enemies[0], "furnace_maw", {
    step: 2,
    hp: 30,
    maxHp: 50,
  });
  fed.combat.burn = { damage: 4, turns: 2 };
  E.endTurn(fed);
  assert.equal(maw.hp, 38);
  assert.equal(fed.combat.burn, null);

  const hungry = combatState();
  replaceEnemy(hungry.combat.enemies[0], "furnace_maw", { step: 2 });
  E.endTurn(hungry);
  assert.equal(hungry.hp, 92);
});

test("shadow stalker dodges one direct hit but not Burn and loses Backstab bonus", () => {
  const state = combatState();
  const stalker = replaceEnemy(state.combat.enemies[0], "shadow_stalker", {
    hp: 100,
    maxHp: 100,
    statuses: { dodge: 1 },
  });
  E.act(state, "attack", stalker.id, { deferEnemyTurn: true });
  assert.equal(stalker.hp, 100);
  assert.equal(stalker.statuses.dodge, undefined);
  stalker.step = 2;
  const intent = E.intent(stalker);
  assert.equal(intent.damage, 17);
});

test("bellkeeper Requiem scales with tones and one direct hit per turn removes one", () => {
  const state = combatState();
  const bellkeeper = replaceEnemy(state.combat.enemies[0], "void_bellkeeper", {
    hp: 100,
    maxHp: 100,
    statuses: { bell: 2 },
    step: 3,
  });
  assert.equal(E.intent(bellkeeper).damage, 20);
  E.act(state, "attack", bellkeeper.id, { deferEnemyTurn: true });
  assert.equal(bellkeeper.statuses.bell, 1);
  E.act(state, "attack", bellkeeper.id, { deferEnemyTurn: true });
  assert.equal(bellkeeper.statuses.bell, 1);
  assert.equal(E.intent(bellkeeper).damage, 14);
});

test("forge hound mark makes the next fangs hit for 20 and is consumed", () => {
  const state = combatState();
  const hound = replaceEnemy(state.combat.enemies[0], "forge_hound", { step: 1 });
  E.endTurn(state);
  assert.equal(state.combat.statuses.heatedMark, 1);
  hound.step = 2;
  assert.equal(E.intent(hound, { combat: state.combat }).damage, 20);
  const hp = state.hp;
  E.endTurn(state);
  assert.equal(state.hp, hp - 20);
  assert.equal(state.combat.statuses.heatedMark, undefined);
});

test("soul automaton resists repeated damage type and a new type staggers it", () => {
  const state = combatState();
  const automaton = replaceEnemy(state.combat.enemies[0], "soul_automaton", {
    hp: 100,
    maxHp: 100,
    step: 1,
    lastDamageType: "physical",
  });
  state.combat.block = 100;
  E.endTurn(state);
  assert.equal(automaton.statuses.adaptType, "physical");

  E.act(state, "attack", automaton.id, { deferEnemyTurn: true });
  assert.equal(automaton.hp, 94);
  E.act(state, "spark", automaton.id, { deferEnemyTurn: true });
  assert.equal(automaton.hp, 81);
  assert.equal(automaton.statuses.adaptType, undefined);
  assert.equal(automaton.statuses.stagger, 1);
  assert.equal(E.intent(automaton).skip, true);
  const hp = state.hp;
  E.endTurn(state);
  assert.equal(state.hp, hp);
  assert.equal(automaton.statuses.stagger, undefined);
});
