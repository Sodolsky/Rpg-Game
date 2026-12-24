const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const Auto = require("../scripts/autobattler.js");

function createMockBridge() {
  const bag = [];
  return {
    gracz: { atak: 24, magia: 20, hp: 220, maxhp: 220, mana: 20 },
    gold: { amount: 500 },
    stage: [1, 1],
    freepoints: 0,
    bar: {
      xpGained: 0,
      grantXp(v) { this.xpGained += v; }
    },
    wearingarray: [
      { hasitem: true, item: { type: "sword", subtype: "sword", atak: 18, enchant: { id: "frostbite" } } },
      { hasitem: true, item: { type: "shield", block: 0.25 } },
      { hasitem: false },
      { hasitem: false },
      { hasitem: false }
    ],
    inventoryarray: [{ hasitem: false }, { hasitem: false }],
    playerPotionBelt: [null, null],
    astrologyTree: { rank: (id) => (id === "frostMastery" ? 1 : id === "ironCore" ? 10 : 0) },
    equipmentAffixes: () => ({ critChance: 25, critDamageBonus: 0.3, dmgReduction: 0.1, goldBonus: 0.15 }),
    liczmaxhp: () => 220,
    updatenumbers: () => {},
    updateManaDisplay: () => {},
    updatestage: () => {},
    checkforpoint: () => {},
    save: () => {},
    renderAlchemyBeltUI: () => {},
    hasFreeInventorySlot: () => true,
    addSpecificItem: (item) => { bag.push(item); },
    _bag: bag
  };
}

function deterministicRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test("all referenced enemy strips, hero sheets, biome backgrounds, bosses, and gem icons exist on disk", () => {
  const root = path.resolve(__dirname, "..");
  const heroSheets = [
    "img/player/prototype/hero-combat-sheet.png",
    "img/player/prototype/hero-offensive-magic-sheet.png",
    "img/player/prototype/hero-utility-sheet.png",
    "img/player/prototype/hero-reactions-sheet.png"
  ];
  for (const rel of heroSheets) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing hero sheet: ${rel}`);
  }
  for (const key of Object.keys(Auto.ENEMY_ARCHETYPES)) {
    for (const st of ["idle", "attack", "hurt", "death", "special"]) {
      const rel = `img/enemies/animated/${key}_${st}.png`;
      assert.ok(fs.existsSync(path.join(root, rel)), `Missing enemy strip: ${rel}`);
    }
  }
  for (const biome of Auto.BIOMES) {
    assert.ok(fs.existsSync(path.join(root, biome.bg)), `Missing biome bg: ${biome.bg}`);
    assert.ok(fs.existsSync(path.join(root, biome.boss.idle)), `Missing boss idle: ${biome.boss.idle}`);
  }
  for (const gem of Object.values(Auto.GEMS)) {
    assert.ok(fs.existsSync(path.join(root, gem.icon)), `Missing gem icon: ${gem.icon}`);
  }
});

test("horde pack spawning creates large multi-enemy packs and Rare Champions with PoE mods", () => {
  const bridge = createMockBridge();
  const eng = new Auto.PoeHordeEngine(bridge, { rng: deterministicRng(101) });
  eng.startMap(1, false);
  eng.mapProgress = 30;
  eng.spawnPack();
  assert.ok(eng.enemies.length >= 6, `Expected >= 6 enemies in a pack, got ${eng.enemies.length}`);

  const rare = eng.spawnEnemy("crypt_guard", "rare", 600, 380);
  assert.equal(rare.rarity, "rare");
  assert.ok(rare.mods.length >= 2, "Rare champion should roll at least 2 PoE mods");
});

test("Runic Link Engine triggers Fireball every 3 hits and Shatter explodes chilled packs on death", () => {
  const bridge = createMockBridge();
  const eng = new Auto.PoeHordeEngine(bridge, { rng: deterministicRng(7) });
  eng.startMap(1, false);

  const e1 = eng.spawnEnemy("cinder_imp", "normal", eng.hero.x + 85, eng.hero.y);
  const e2 = eng.spawnEnemy("cinder_imp", "normal", eng.hero.x + 120, eng.hero.y + 10);
  e1.hp = 10;
  e1.chillTimer = 3.0;
  const e2StartHp = e2.hp;

  let linkFired = false;
  eng.on("link_triggered", () => { linkFired = true; });

  const stats = eng.getHeroStats();
  // Trigger 3 basic attacks so Every-3-Hits Fireball fires + kills chilled e1 for Shatter!
  eng.performHeroBasicAttack(e1, stats);
  assert.ok(e2.hp < e2StartHp, "Shatter explosion should damage nearby enemy when chilled enemy dies");

  const dummy = eng.spawnEnemy("basalt_golem", "normal", eng.hero.x + 90, eng.hero.y);
  eng.performHeroBasicAttack(dummy, stats);
  eng.performHeroBasicAttack(dummy, stats);
  assert.ok(linkFired, "Every-3-hits Runic Link should automatically fire on 3rd attack");
});

test("Active Guard parries 85% incoming damage, stuns nearby mobs, and grants Counter buff", () => {
  const bridge = createMockBridge();
  const eng = new Auto.PoeHordeEngine(bridge, { rng: deterministicRng(13) });
  eng.startMap(1, false);
  eng.hero.barrier = 0;
  eng.hero.invulnTimer = 0;

  const mob = eng.spawnEnemy("crypt_guard", "normal", eng.hero.x + 90, eng.hero.y);
  const ok = eng.triggerGuard();
  assert.equal(ok, true);
  assert.ok(eng.hero.guardActive > 0);
  assert.ok(eng.hero.counterBuff > 0);
  assert.ok(mob.stunTimer > 0.5, "Guard shockwave should stun nearby melee mob");

  eng.hero.barrier = 0;
  const hpBefore = eng.hero.hp;
  eng.damageHero(100, "physical", false, false);
  const lost = hpBefore - eng.hero.hp;
  assert.ok(lost <= 18, `Expected guarded hit <= 18 DMG, took ${lost}`);
});

test("Flasks recharge on kills and Life / Quicksilver flasks consume 50 charges", () => {
  const bridge = createMockBridge();
  const eng = new Auto.PoeHordeEngine(bridge, { rng: deterministicRng(22) });
  eng.startMap(1, false);

  eng.hero.hp = 60;
  eng.hero.lifeFlaskCharges = 50;
  assert.equal(eng.useLifeFlask(), true);
  assert.equal(eng.hero.lifeFlaskCharges, 0);
  assert.ok(eng.hero.hp > 180, "Life Flask should restore substantial HP");

  const mob = eng.spawnEnemy("cinder_imp", "rare", eng.hero.x + 70, eng.hero.y);
  eng.handleEnemyDeath(mob, {}, eng.getHeroStats());
  assert.ok(eng.hero.lifeFlaskCharges >= 30, "Killing Rare champion should grant >= 30 flask charges");
  assert.ok(bridge.bar.xpGained > 0, "Killing mob should grant continuous XP to master ProgressBar");
});

test("Mid-map Altar & Breach spawn encounter and reward guaranteed Gem on completion", () => {
  const bridge = createMockBridge();
  const eng = new Auto.PoeHordeEngine(bridge, { rng: deterministicRng(55) });
  eng.startMap(1, false);

  eng.mapProgress = 45;
  eng.updateSpawner(0.1);
  assert.equal(eng.state, "altar");
  assert.ok(eng.activeAltar && eng.activeAltar.choices.length === 3);

  eng.chooseAltar("breach_rift");
  assert.equal(eng.state, "running");
  assert.ok(eng.breach !== null, "Choosing Breach should open a live Breach Rift");

  eng.breach.timeLeft = 0.05;
  eng.breach.kills = 14;
  eng.updateBreach(0.1);
  assert.equal(eng.breach, null);
  assert.ok(eng.lootDrops.some((d) => d.kind === "gem"), "Closing Breach should drop a guaranteed Support/Trigger Gem");
});

test("Alch & Go and Vaal Map crafting boost pack size/IIQ, and Loot Filter salvages filtered items", () => {
  const bridge = createMockBridge();
  const eng = new Auto.PoeHordeEngine(bridge, { rng: deterministicRng(99) });
  eng.startMap(2, false);

  const alch = eng.alchMap();
  assert.equal(alch.ok, true);
  assert.ok(eng.mapMods.length >= 2);
  assert.ok(eng.getMapTotals().iiq > 0);

  const vaal = eng.vaalMap();
  assert.equal(vaal.ok, true);
  assert.equal(eng.corrupted, true);
  assert.ok(eng.getMapTotals().packMul > 1.3);

  // Loot Filter auto-salvages Common into Yangs while keeping Legendary
  eng.lootFilter = "common";
  const goldBefore = bridge.gold.amount;
  eng.collectLootDrop({ kind: "item", item: { rarity: "Common", price: 40, title: "Zwykły Miecz" }, label: "Zwykły Miecz", color: "#fff", x: 300, y: 380 });
  assert.ok(bridge.gold.amount > goldBefore, "Auto-salvage should award Yangs for filtered Common item");
  assert.equal(bridge._bag.length, 0);

  eng.collectLootDrop({ kind: "item", item: { rarity: "Legendary", price: 300, title: "Miecz Kasteta THC" }, label: "Miecz Kasteta THC", color: "#f59e0b", x: 300, y: 380 });
  assert.equal(bridge._bag.length, 1, "Legendary item must never be auto-salvaged");
});

test("3-Portal death system pauses safely without wiping gear/gold and allows portal re-entry", () => {
  const bridge = createMockBridge();
  const eng = new Auto.PoeHordeEngine(bridge, { rng: deterministicRng(77) });
  eng.startMap(1, false);
  eng.hero.invulnTimer = 0;
  eng.hero.barrier = 0;

  eng.damageHero(9999, "physical", false, false);
  assert.equal(eng.portals, 2);
  assert.equal(eng.state, "portal_pause");
  assert.equal(bridge.gold.amount, 500, "Death must not wipe player gold or character");

  assert.equal(eng.reenterThroughPortal(), true);
  assert.equal(eng.state, "running");
  assert.equal(eng.hero.hp, eng.hero.maxHp);

  // Losing remaining portals closes map cleanly
  eng.hero.invulnTimer = 0; eng.hero.barrier = 0;
  eng.damageHero(9999, "physical", false, false);
  eng.reenterThroughPortal();
  eng.hero.invulnTimer = 0; eng.hero.barrier = 0;
  eng.damageHero(9999, "physical", false, false);
  assert.equal(eng.portals, 0);
  assert.equal(eng.state, "map_failed");
});
