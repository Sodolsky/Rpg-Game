const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../scripts/app.js'), 'utf8');
const html = fs.readFileSync(require.resolve('../classic.html'), 'utf8');
const dungeonMapSource = fs.readFileSync(require.resolve('../scripts/dungeon_map.js'), 'utf8');
const potionSource = source.slice(
  source.indexOf('const TACTICAL_POTIONS ='),
  source.indexOf('class Shopslot', source.indexOf('const TACTICAL_POTIONS ='))
);

function baseTactical() {
  return {
    attackMultiplier: 1, critChance: 0, damageTakenMultiplier: 1,
    manaDiscountTurns: 0, cleanseImmunityTurns: 0, shield: 0,
    perfectBlockHits: 0, venomHits: 0, extraTurnCharges: 0,
    fortuneGoldMultiplier: 1, fortuneRareRolls: 1, reflectTurns: 0,
    phoenixReady: false, phoenixUsed: false
  };
}

function fixture(id, random = 60) {
  const enemy = { hp: 100, burn: null };
  const tactical = baseTactical();
  const c = {
    gracz: { mana: 1, playerPoison: { turns: 2 }, playerCurse: { turns: 2 } },
    currentMonster: enemy,
    encounterManager: { enemies: [{ isDead: false, monster: enemy }], currentTarget: enemy, render() {} },
    dungeonPathManager: { isChoosing: false },
    combatStatus: {
      playerBurn: { turns: 2 },
      applyBurn(damage, _chance, target) { target.burn = { damagePerTurn: damage, turns: 3 }; },
      renderPlayer() {}
    },
    playerPotionBelt: [null, null],
    tacticalCombatState: () => tactical,
    getPlayerMaxMana: () => 20,
    generateRandomNumber: () => random,
    updateManaDisplay() {}, updateBuffsUI() {}, updatefightstats() {},
    showCombatEffect() {}, spawnDamageNumber() {}, save() {}, walkaCalls: 0,
    Dialog: { PokazNapisMain() {} },
    isDraggingItem: false, isAttacking: false, isCombatResolving: false,
    document: { querySelector() { return null; } }
  };
  c.walka = () => { c.walkaCalls++; };
  vm.createContext(c);
  vm.runInContext(potionSource + '\n;globalThis.ConsumablePotion=ConsumablePotion; globalThis.TACTICAL_POTIONS=TACTICAL_POTIONS; globalThis.usePotionBeltSlot=usePotionBeltSlot;', c);
  return { c, enemy, tactical, potion: new c.ConsumablePotion(id) };
}

test('Eliksir Berserka applies attack, crit and incoming-damage tradeoff', () => {
  const { potion, tactical } = fixture('berserker'); potion.use();
  assert.equal(tactical.attackMultiplier, 1.3); assert.equal(tactical.critChance, 15); assert.equal(tactical.damageTakenMultiplier, 1.1);
});
test('Czysty Eter restores full mana and grants three discounted turns', () => {
  const { c, potion, tactical } = fixture('aether'); potion.use();
  assert.equal(c.gracz.mana, 20); assert.equal(tactical.manaDiscountTurns, 3);
});
test('Panaceum clears all player ailments and grants two-turn immunity', () => {
  const { c, potion, tactical } = fixture('panacea'); potion.use();
  assert.equal(c.combatStatus.playerBurn, null); assert.equal(c.gracz.playerPoison, null); assert.equal(c.gracz.playerCurse, null); assert.equal(tactical.cleanseImmunityTurns, 2);
});
test('Kamienna Skóra rolls a visible shield and arms one perfect block', () => {
  const { potion, tactical } = fixture('stone_skin', 67); potion.use();
  assert.equal(tactical.shield, 67); assert.equal(tactical.perfectBlockHits, 1);
});
test('Płynny Ogień deals 40 AoE and applies 18 damage burn for three turns', () => {
  const { potion, enemy } = fixture('liquid_fire'); potion.use();
  assert.equal(enemy.hp, 60); assert.deepEqual(enemy.burn, { damagePerTurn: 18, turns: 3 });
});
test('Wilczy Jad primes exactly three sword hits', () => {
  const { potion, tactical } = fixture('wolf_venom'); potion.use();
  assert.equal(tactical.venomHits, 3);
});
test('Klepsydra Pustki primes one counter-free action without consuming a combat turn', () => {
  const { potion, tactical } = fixture('void_hourglass'); const result = potion.use();
  assert.equal(tactical.extraTurnCharges, 1); assert.equal(result.usesTurn, false);
});
test('Złota Fortuna grants +75% gold and a second rarity roll', () => {
  const { potion, tactical } = fixture('golden_fortune'); potion.use();
  assert.equal(tactical.fortuneGoldMultiplier, 1.75); assert.equal(tactical.fortuneRareRolls, 2);
});
test('Lustrzane Odbicie is active for two full turns', () => {
  const { potion, tactical } = fixture('mirror'); potion.use();
  assert.equal(tactical.reflectTurns, 2);
});
test('Krople Feniksa arm a fresh one-use cheat death', () => {
  const { potion, tactical } = fixture('phoenix'); tactical.phoenixUsed = true; potion.use();
  assert.equal(tactical.phoenixReady, true); assert.equal(tactical.phoenixUsed, false);
});

test('every tactical potion is a free action and never requests an enemy counter', () => {
  const potionIds = Object.keys(fixture('berserker').c.TACTICAL_POTIONS);
  for (const id of potionIds) {
    const { c, potion } = fixture(id);
    assert.equal(potion.use().usesTurn, false, id);
    c.playerPotionBelt[0] = potion;
    assert.equal(c.usePotionBeltSlot(0), true, id);
    assert.equal(c.walkaCalls, 0, `${id} triggered combat resolution`);
  }
});

test('all tactical effects are wired into their combat consumers and save/load', () => {
  for (const marker of [
    'tactical.attackMultiplier', 'tactical.critChance', 'tactical.damageTakenMultiplier',
    'manaDiscountTurns', 'cleanseImmunityTurns', 'tactical.shield', 'tactical.perfectBlockHits',
    'tactical.venomHits--', 'tacticalWeakenTurns', 'extraTurnCharges--',
    'fortuneGoldMultiplier', 'fortuneRareRolls', 'tactical.reflectTurns', 'tactical.phoenixReady',
    'playerPotionBelt: playerPotionBelt.map', 'restorePotionBelt(savedstate.playerPotionBelt)'
  ]) assert.ok(source.includes(marker), marker);
});

test('treasure, merchant upgrades and detached Soul Harvest use Phase 2 paths', () => {
  assert.match(html, /ZGARNIJ ŁUPY/);
  assert.match(source, /applyItemPreUpgrade\(itemInstance/);
  assert.match(source, /generatePotionStock/);
  assert.match(source, /enchantment\.id === "soul_harvest"/);
  assert.match(source, /Obrażenia Ciosu Enchantu \(co 3\. uderzenie miecza\)/);
  assert.doesNotMatch(dungeonMapSource, /20% zniżką/);
});

test('all established custom humorous titles remain available', () => {
  for (const title of ['Kasteta THC', 'Jarka Lichwały', 'Tadka z Firmy', 'Miśka z Nadarzyna', 'Korisa Starego', 'Twojego taty', 'Obszczymura', 'Denata']) {
    assert.ok(source.includes(title), title);
  }
});
