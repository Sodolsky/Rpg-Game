const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Rules = require('../scripts/affixes.js');
const source = fs.readFileSync(require.resolve('../scripts/app.js'), 'utf8');
function section(start, end) { return source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start))); }
const pools = vm.runInNewContext(section('const AFFIX_POOLS =', 'const SWORD_PREFIXES') + '\nAFFIX_POOLS');
function item(type, ids = [], stats = {}) {
  const pool = pools[type];
  return { type: type === 'staff' ? 'sword' : type, subtype: type, title: 'Test', ...stats,
    affixes: { prefixes: pool.prefixes.filter(a => ids.includes(a.id)), suffixes: pool.suffixes.filter(a => ids.includes(a.id)) } };
}
function runtime() {
  const noop = () => {};
  const c = { AffixRules: Rules, console: { log: noop }, Math, roll: 100,
    gracz: { hp: 50, atak: 100, magia: 10, astrologia: 0, mana: 0 }, wearingarray: [],
    astrologyTree: { maximumMana: () => 10, modifiers: {}, onEnemyDefeated: noop },
    mods: { buffmoddmg: 1 }, gold: { amount: 0, display: {} },
    document: { querySelector: () => null }, Dialog: { PokazNapisMain: noop },
    FirstHP: {}, SecondHP: {}, obrazki: {}, ManaLeftDisplay: {},
    showCombatEffect: noop, spawnDamageNumber: noop, animateValue: noop, red: noop,
    restartAnimation: noop, playSwordHit: noop, showCriticalEffect: noop, playEnemyAttack: noop,
    updatefightstats: noop, handlePlayerDeath: noop, handleMonsterDefeatRewards: noop,
    save: noop, updateSoloIntentUI: noop, isCombatResolving: false,
    dungeonPathManager: null, treasureChestModal: null, fightgrid: [{style:{}},{style:{}}],
    Healpot: { canheal: true, CheckforHeal: noop }, turnsbeforepotion: 0,
    bar: {}, rewards: 0, spendedonhealth: 0,
  };
  c.generateRandomNumber = () => c.roll;
  c.setTimeout = fn => fn();
  c.addGoldAfterKillingEnemy = () => c.rewards++;
  c.currentMonster = { hp: 1000, maxhp: 1000, atak: 20, title: 'Dummy', bossExist: false,
    intent: { type: 'normal' }, rollIntent() { return this.intent; }, playAttackAnimation: noop };
  c.encounterManager = { enemies: [{id: 0, monster: c.currentMonster, isDead: false}], render: noop, currentTarget: c.currentMonster,
    get aliveEnemies() { return this.enemies.filter(e => !e.isDead && e.monster.hp > 0); },
    checkEncounterStatus() { return this.enemies.length ? !this.aliveEnemies.length : c.currentMonster.hp <= 0; } };
  vm.createContext(c);
  vm.runInContext(section('function getPlayerMaxMana()', 'function spawnDamageNumber') +
    section('function getEquippedSword()', 'function updateWeaponCharge()') +
    section('class CombatStatus {', 'class Spell {') +
    section('function checkEnemyDeaths()', 'let ftime =') +
    section('function liczmaxhp()', 'function addGoldAfterKillingEnemy()') +
    '\nCombatStatus.prototype.render = function() {}; CombatStatus.prototype.renderPlayer = function() {};\n' +
    'globalThis.combatStatus = new CombatStatus();', c);
  c.equip = (...items) => { c.wearingarray = items.map(i => ({ item: i, hasitem: true })); };
  c.hit = enchant => c.resolvePlayerSwordAttack(c.gracz, c.currentMonster,
    { charged: !!enchant, enchantment: enchant ? { id: enchant } : null });
  return c;
}
test('all 43 affixes survive aggregation, including second entries; aliases not doubled', () => {
  let count = 0;
  for (const [type, pool] of Object.entries(pools)) {
    const all = [...pool.prefixes, ...pool.suffixes]; count += all.length;
    for (const affix of all) {
      const i = item(type, [affix.id]); i.affixes.prefix = i.affixes.prefixes[0]; i.affixes.suffix = i.affixes.suffixes[0];
      const b = Rules.bonuses([i]);
      for (const [key, value] of Object.entries(affix)) if (typeof value === 'number' || typeof value === 'boolean') assert.equal(b[key], value, affix.id + ':' + key);
    }
  }
  assert.equal(count, 43);
  assert.equal(Rules.bonuses([item('sword', ['vicious']), item('ring', ['deadly'])]).critChance, 22);
});
test('fresh stat affixes, all entries, reforge removal and repeated refresh are stable', () => {
  const sword = item('sword', ['vicious', 'ancient'], { atak: 100 });
  Rules.refresh(sword, true); assert.equal(sword.atak, 125);
  Rules.refresh(sword); assert.equal(sword.atak, 125);
  sword.affixes = { prefixes: [], suffixes: [] }; Rules.refresh(sword); assert.equal(sword.atak, 100);
  for (const [type, id, stat, base, expected] of [
    ['staff','astral_flow','astrologia',10,35], ['chestplate','colossus','hp',100,130],
    ['shield','towering','hp',100,150], ['gauntlet','titan','atak',10,20]]) {
    const i = item(type,[id],{[stat]:base}); Rules.refresh(i,true); assert.equal(i[stat],expected);
    i.affixes = {}; Rules.refresh(i); assert.equal(i[stat],base);
  }
});
test('legacy first-affix baking is migrated once and survives JSON/F5 roundtrip', () => {
  const i = item('sword',['ancient'],{atak:125}); i.affixes.prefix = i.affixes.prefixes[0];
  Rules.refresh(i); assert.equal(i.atak,125); assert.equal(i.affixBase.atak,100);
  const loaded = JSON.parse(JSON.stringify(i)); Rules.refresh(loaded); assert.equal(loaded.atak,125);
  loaded.affixes = {}; Rules.refresh(loaded); assert.equal(loaded.atak,100);
});
test('mana costs have min 1; free spells remain free; reductions combine', () => {
  assert.equal(Rules.manaCost(5,{manaCostReduction:1}),4);
  assert.equal(Rules.manaCost(1,{manaCostReduction:5}),1);
  assert.equal(Rules.manaCost(5,{manaCostReduction:1},true),0);
  assert.equal(Rules.mitigate(100,{dmgReduction:.15,flatReduction:6}),79);
  assert.equal(Rules.mitigate(100,{runicAegis:true},true),70);
  assert.equal(Rules.mitigate(3,{flatReduction:6}),0);
});
test('ring lifesteal and second sword prefix affect actual attacks, not overkill', () => {
  const c=runtime(); c.equip(item('sword',['vicious','lifesteal']),item('ring',['vampiric']));
  c.currentMonster.hp=10; c.hit(); assert.equal(c.currentMonster.hp,0); assert.equal(c.gracz.hp,52);
});
test('all three charged enchants gain true +40% direct damage', () => {
  for(const enchant of ['starforged','emberbrand','viperfang']) {
    const a=runtime(); a.equip(item('sword')); a.hit(enchant); const base=1000-a.currentMonster.hp;
    const b=runtime(); b.equip(item('sword',['titan_smash'])); b.hit(enchant);
    assert.equal(1000-b.currentMonster.hp,Math.round(base*1.4),enchant);
  }
});
test('mana on hit, stealing, flat fire, full pierce, crit and double strike', () => {
  const c=runtime(); c.equip(item('sword',['souleater']),item('gauntlet',['flamefist','thief','crush']));
  c.currentMonster.archetype={armorReduction:.9}; c.roll=1; c.hit();
  assert.equal(c.currentMonster.hp,885); assert.equal(c.gracz.mana,1); assert.equal(c.gold.amount,10);
  const d=runtime(); d.equip(item('sword',['swift']),item('ring',['deadly'])); d.roll=1; d.hit();
  assert.equal(d.currentMonster.hp,680);
});
test('magic hit effects: chill, burn, mana on kill, AoE each target once', () => {
  const c=runtime(); c.equip(item('staff',['frostbound','ignited','mana_surge'])); c.roll=1;
  c.resolvePlayerMagicAttack(c.gracz,c.currentMonster,100);
  assert.equal(c.currentMonster.affixChill,true); assert.equal(c.currentMonster.burn.damage,25);
  c.currentMonster.hp=10; c.resolvePlayerMagicAttack(c.gracz,c.currentMonster,100); assert.equal(c.gracz.mana,1);
  const other={hp:10,maxhp:10}; c.currentMonster.hp=10;
  c.encounterManager.enemies=[{monster:c.currentMonster},{monster:other}];
  c.resolvePlayerMagicAoe(c.gracz,c.currentMonster,100); c.checkEnemyDeaths(); c.checkEnemyDeaths();
  assert.equal(c.gracz.mana,3); assert.equal(c.rewards,2); assert.equal(c.affixCombatState().kills,2);
});
test('max mana, regeneration, passive mana every four rounds', () => {
  const c=runtime(); c.equip(item('staff',['mystic_pool']),item('ring',['liquid_mana']),item('chestplate',['regrowth']));
  assert.equal(c.getPlayerMaxMana(),11);
  for(let i=0;i<4;i++)c.affixEndRound();
  assert.equal(c.gracz.hp,74); assert.equal(c.gracz.mana,1);
});
test('burn immunity clears existing burn; reflection uses the attacker, not selected target', () => {
  const c=runtime(); c.equip(item('shield',['mirror'])); c.roll=1; const attacker={hp:100};
  c.combatStatus.applyPlayerBurn(10,3,attacker); assert.equal(attacker.burn.damage,10); assert.equal(c.combatStatus.playerBurn,null);
  c.equip(); c.combatStatus.applyPlayerBurn(10); c.equip(item('chestplate',['fireproof'])); c.combatStatus.tickPlayer();
  assert.equal(c.gracz.hp,50); assert.equal(c.combatStatus.playerBurn,null);
});
test('cheat death once per encounter, saved state cannot reset it, no healing resurrection', () => {
  const c=runtime(); c.equip(item('chestplate',['undying'])); c.affixPlayerDamage(1000); assert.equal(c.gracz.hp,1);
  c.gracz.affixCombat=JSON.parse(JSON.stringify(c.gracz.affixCombat)); c.affixPlayerDamage(1000); assert.equal(c.gracz.hp,0);
  c.affixHeal(100); assert.equal(c.gracz.hp,0);
});
test('block hooks: thorns, low HP heal, riposte consumed once, runic mana', () => {
  const c=runtime(); c.equip(item('shield',['spiked','iron_will','riposte','runic'])); c.roll=1; c.gracz.hp=20;
  c.affixBlockEffects(c.currentMonster,50,c.equipmentAffixes());
  assert.equal(c.currentMonster.hp,985); assert.equal(c.gracz.hp,35); assert.equal(c.gracz.mana,1);
  c.hit(); assert.equal(c.currentMonster.hp,835); c.hit(); assert.equal(c.currentMonster.hp,735);
});
test('actual enemy round honors dodge, perfect block, reduction, reflect and chill', () => {
  const c=runtime(); c.equip(item('ring',['swiftfoot'])); c.roll=1;
  c.walka(c.gracz,c.currentMonster,'magic',0); assert.equal(c.gracz.hp,50);
  const d=runtime(); d.equip(item('shield',['steadfast'])); d.roll=1;
  d.walka(d.gracz,d.currentMonster,'block',0); assert.equal(d.gracz.hp,50);
  const e=runtime(); e.equip(item('chestplate',['reinforced','barbed']),item('ring',['iron_skin']));
  e.currentMonster.affixChill=true; e.walka(e.gracz,e.currentMonster,'magic',0);
  assert.equal(e.gracz.hp,42); assert.equal(e.currentMonster.hp,997); assert.equal(e.currentMonster.affixChill,false);
});
test('equipped reforge adjusts player totals without healing; HP includes ring', () => {
  const c=runtime(), i=item('sword',['ancient'],{atak:100}); Rules.refresh(i,true); c.equip(i); c.gracz.atak=130;
  i.affixes={}; c.refreshAffixItem(i); assert.equal(c.gracz.atak,105); assert.equal(c.gracz.hp,50);
  c.equip(item('ring',[],{hp:50})); assert.equal(c.liczmaxhp(),150);
});
test('Skeleton King sword soul harvest heals actual damage and critical property is supported', () => {
  const c=runtime(); c.roll=1;
  c.resolvePlayerSwordAttack(c.gracz,c.currentMonster,{charged:true,enchantment:{id:'soul_harvest'}});
  assert.equal(c.gracz.hp,65);
  const unique=section('class OstrzeZgladzonedoKrola','class SerceWulkanu');
  assert.ok(unique.includes('critDamageBonus: 0.35'));
  assert.ok(!unique.includes('critMultiplierBonus'));
});
