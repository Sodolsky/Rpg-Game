const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const H = require("../scripts/horde_game.js");
const ContentCatalog = require("../scripts/content_catalog.js");

function makeRng(seed = 1234) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

test("horde_game v0.9.8 starts with 0 spells & 0 gems, 4 chains (unlocked at Lv 1/5/10/25), 8 gear slots, and exports version/WORLD/ZOOM/HIDEOUT/v0.9.8 progression", () => {
  assert.equal(H.GAME_VERSION, "v0.9.8");
  assert.equal(H.MAX_PLAYER_LEVEL, 50);
  assert.equal(H.MAX_GEM_TIER, 5);
  assert.deepEqual(H.SPELL_UNLOCK_LEVELS, [1, 5, 10, 25]);
  assert.equal(H.CAMERA_ZOOM, 0.76);
  assert.equal(H.WORLD_W, 3420);
  assert.equal(H.WORLD_H, 1860);
  assert.ok(H.WORLD_W > H.CANVAS_W * 1.5 && H.WORLD_H > H.CANVAS_H * 1.5);
  assert.ok(H.ARENA_BOX && H.ARENA_BOX.minX > 0 && H.ARENA_BOX.maxX < H.WORLD_W);
  assert.ok(H.ARENA_BOX.minY >= 380 && H.ARENA_BOX.maxY < H.WORLD_H, "Hero floor must stay strictly below wall horizon");
  assert.ok(H.ARENA_SPAWN_CONFIG && H.ARENA_SPAWN_CONFIG.baseAliveCap >= 18 && H.ARENA_SPAWN_CONFIG.baseAliveCap <= 24);
  assert.ok(H.HIDEOUT_BOX && H.HIDEOUT_PORTAL_POS && H.HIDEOUT_STATION_POS, "Hideout geometry must be exported");
  assert.equal(H.WAVE_PLAN.length, 5, "v0.8.0 map pacing has 4 tactical waves + 1 Boss");
  assert.equal(H.FEATURES.mapEnhancement, true, "Map Device modifiers enabled");
  assert.equal(H.FEATURES.lobby, true, "2.5D Hideout sanctuary enabled");
  assert.equal(H.FEATURES.forging, true, "v0.8.0 unlocks Kuźnia Ignisa crafting system");
  assert.ok(H.DIFFICULTIES.normal && H.DIFFICULTIES.hard && H.DIFFICULTIES.nightmare);
  assert.deepEqual(H.GEAR_SLOT_KEYS, ["weapon", "shield", "helmet", "armor", "boots", "amulet", "ring", "ring2"]);

  const eng = new H.HordeEngine({ rng: makeRng(10) });
  assert.equal(eng.difficulty, "normal");
  assert.equal(eng.hasChosenStarter, false);
  assert.equal(eng.gemStash.length, 0, "Player must start with 0 gems");
  assert.equal(eng.unlockedSpells.length, 0, "Player must start with 0 spells");
  assert.equal(eng.spellSlots.length, 4, "Must have 4 PoE Spell Link Chains");
  assert.equal(eng.spellSlots[0].unlocked, true, "Chain 1 unlocks at Lv 1");
  assert.equal(eng.spellSlots[1].unlocked, false, "Chain 2 unlocks at Lv 5");
  assert.equal(eng.spellSlots[2].unlocked, false, "Chain 3 unlocks at Lv 10");
  assert.equal(eng.spellSlots[3].unlocked, false, "Chain 4 unlocks at Lv 25");
  assert.equal(eng.spellSlots[0].spellId, null);
  assert.deepEqual(eng.spellSlots[0].supportUids, [null, null, null]);

  eng.gold = 500;
  eng.ignisEmbers = 0;
  assert.equal(eng.upgradeEquipped("weapon").ok, false, "Tempering without Żar Ignisa must fail cleanly");
  eng.ignisEmbers = 20;
  assert.equal(eng.upgradeEquipped("weapon").ok, true, "v0.8.0 Kuźnia Ignisa tempering succeeds with Żar Ignisa + Gold");
});

test("v0.3.5 starter weapon selection gives 5 distinct weapons, matching offhands, and unique classPassive perks", () => {
  const statsByClass = {};
  for (const cls of H.WEAPON_CLASS_IDS) {
    const eng = new H.HordeEngine({ rng: makeRng(100 + cls.length) });
    assert.equal(eng.selectStarterWeapon(cls), true);
    assert.equal(eng.hasChosenStarter, true);
    assert.equal(eng.equipment.weapon.weaponClass, cls);
    assert.equal(eng.gemStash.length, 0, "Choosing starter weapon must keep 0 gems");
    assert.equal(eng.unlockedSpells.length, 0, "Choosing starter weapon must keep 0 spells");
    statsByClass[cls] = eng.getHeroStats();

    if (cls === "sword") {
      assert.ok(eng.equipment.shield && eng.equipment.shield.offhandSubtype === "shield");
      eng.triggerGuard();
      assert.ok(eng.hero.guardCd <= 7.1 && eng.hero.guardCd >= 6.9, `Sword Blade Bulwark guard CD must be ~7.0s, got ${eng.hero.guardCd}`);
    } else if (cls === "bow") {
      assert.ok(eng.equipment.shield && eng.equipment.shield.offhandSubtype === "quiver");
    } else if (cls === "staff") {
      assert.ok(eng.equipment.shield && eng.equipment.shield.offhandSubtype === "focus");
    } else if (cls === "daggers") {
      assert.equal(eng.equipment.shield, null);
      eng.triggerGuard();
      assert.ok(eng.hero.shadowStepBuff >= 2.4, `Daggers Shadowstep Guard must grant +35% speed buff (2.5s), got ${eng.hero.shadowStepBuff}`);
    } else if (cls === "warhammer") {
      assert.equal(eng.equipment.shield, null);
    }
  }
  assert.ok(statsByClass.bow.moveSpeed > statsByClass.sword.moveSpeed * 1.09, "Bow Windrunner must give +10% move speed");
  assert.ok(statsByClass.warhammer.maxHp > statsByClass.daggers.maxHp * 1.15, "Warhammer Juggernaut must give +20% max HP");
  assert.ok(statsByClass.staff.spellPower > statsByClass.sword.spellPower * 1.4, "Staff Arcane Echo must give massive spell power");
});

test("WASD movement moves hero smoothly with parallax background and dodges red hazard slams", () => {
  const eng = new H.HordeEngine({ rng: makeRng(20) });
  const startX = eng.hero.x;
  const startY = eng.hero.y;
  const startCam = eng.cameraX;

  eng.keys.KeyD = true;
  eng.keys.KeyW = true;
  for (let i = 0; i < 20; i++) eng.step(1 / 30);
  assert.ok(eng.hero.x > startX + 80, "KeyD should move hero right");
  assert.ok(eng.hero.y < startY - 40, "KeyW should move hero up");
  assert.ok(eng.cameraX > startCam + 30, "Background camera should scroll smoothly with hero movement");
  assert.equal(eng.hero.facing, 1);

  eng.hero.barrier = 0;
  eng.hero.invulnTimer = 0;
  const hpBefore = eng.hero.hp;
  eng.hazardZones.push({ x: eng.hero.x, y: eng.hero.y, radius: 90, charge: 0, duration: 1.2, dmg: 80, label: "TEST", color: "#ef4444" });
  eng.keys = { KeyA: true };
  for (let i = 0; i < 45; i++) eng.step(1 / 30);
  assert.ok(eng.hero.hp >= hpBefore, "Walking out of red hazard zone with WASD should dodge all damage");
});

test("Invisible Arena Box keeps entered mobs inside playable bounds even under heavy Guard knockback", () => {
  const eng = new H.HordeEngine({ rng: makeRng(25) });
  eng.startMap(1, false);

  const archer = eng.spawnEnemy("bone_archer", "normal", H.WORLD_W + 90, 760);
  assert.equal(archer.enteredArena, false);
  for (let i = 0; i < 60; i++) eng.step(1 / 30);
  assert.equal(archer.enteredArena, true);
  assert.ok(archer.x >= H.ARENA_BOX.minX && archer.x <= H.ARENA_BOX.maxX, `Archer should enter ARENA_BOX, got x=${archer.x}`);

  eng.hero.x = H.ARENA_BOX.minX + 60;
  eng.hero.y = 760;
  const mob = eng.spawnEnemy("crypt_guard", "normal", H.ARENA_BOX.minX + 10, 760);
  mob.vx = -600;
  eng.triggerGuard();
  for (let i = 0; i < 30; i++) eng.step(1 / 30);
  assert.ok(mob.x >= H.ARENA_BOX.minX, `Mob must stay >= ARENA_BOX.minX (${H.ARENA_BOX.minX}), got ${mob.x}`);
  assert.ok(mob.x <= H.ARENA_BOX.maxX, `Mob must stay <= ARENA_BOX.maxX (${H.ARENA_BOX.maxX}), got ${mob.x}`);
});

test("v0.6.0 seamless Lv 1-50 level-ups bank Skill Points without pausing combat and unlock Chains at Lv 5 / 10 / 25", () => {
  const eng = new H.HordeEngine({ rng: makeRng(30) });

  // Lv 1 -> 2 (seamless, no blocking levelup modal!)
  eng.grantXp(eng.xpToNext);
  assert.equal(eng.state, "running", "v0.6.0 level-up must NOT pause combat");
  assert.equal(eng.level, 2);
  assert.equal(eng.skillPoints, 1, "Lv 2 must bank +1 Skill Point");
  assert.equal(eng.spellSlots[1].unlocked, false);
  assert.equal(eng.unlockedSpells.length, 0, "Level-up must NOT grant free spells");

  // Level up to Lv 5 -> unlocks Chain 2
  while (eng.level < 5) eng.grantXp(eng.xpToNext);
  assert.equal(eng.level, 5);
  assert.equal(eng.skillPoints, 4);
  assert.equal(eng.spellSlots[1].unlocked, true, "Level 5 must unlock Spell Chain 2");
  assert.equal(eng.spellSlots[2].unlocked, false);

  // Level up to Lv 10 -> unlocks Chain 3
  while (eng.level < 10) eng.grantXp(eng.xpToNext);
  assert.equal(eng.level, 10);
  assert.equal(eng.spellSlots[2].unlocked, true, "Level 10 must unlock Spell Chain 3");
  assert.equal(eng.spellSlots[3].unlocked, false);

  // Level up to Lv 25 -> unlocks Chain 4
  while (eng.level < 25) eng.grantXp(eng.xpToNext);
  assert.equal(eng.level, 25);
  assert.equal(eng.spellSlots[3].unlocked, true, "Level 25 must unlock Spell Chain 4");
});

test("v0.3.5 PoE Auto-Cooldown Gems: duplicate Skill Gems in separate chains, cooldown-cutting Triggers, 10 unique Spells, & Gem Fusion", () => {
  const eng = new H.HordeEngine({ rng: makeRng(35) });
  while (eng.level < 5) eng.grantXp(eng.xpToNext); // Unlock Chain 2 at Lv 5
  eng.startMap(1, false);

  // Grant TWO separate copies of Fireball + different supports!
  const fb1 = eng.grantGem("skill", "fireball", false, 1);
  const fb2 = eng.grantGem("skill", "fireball", false, 1);
  const trigAtk = eng.grantGem("trigger", "trig_atk_cdr", false, 1);
  const delMulti = eng.grantGem("delivery", "del_multi", false, 1);
  const effIce = eng.grantGem("effect", "eff_ice_boom", false, 1);

  // First Skill Gem auto-socketed into Chain 0
  assert.equal(eng.spellSlots[0].skillUid, fb1.uid);
  // Socket second Fireball into Chain 1 with different delivery/effect!
  assert.equal(eng.socketGemUid(1, "skill", fb2.uid).ok, true);
  assert.equal(eng.socketGemUid(0, "trigger", trigAtk.uid).ok, true);
  assert.equal(eng.socketGemUid(1, "delivery", delMulti.uid).ok, true);
  assert.equal(eng.socketGemUid(1, "effect", effIce.uid).ok, true);
  assert.equal(eng.spellSlots[0].spellId, "fireball");
  assert.equal(eng.spellSlots[1].spellId, "fireball");
  assert.notEqual(eng.spellSlots[0].skillUid, eng.spellSlots[1].skillUid);

  // Verify auto-cooldown casting + trig_atk_cdr cutting remaining CD on basic attack
  const dummy = eng.spawnEnemy("crypt_guard", "normal", eng.hero.x + 120, eng.hero.y);
  dummy.hp = 9000;
  dummy.maxHp = 9000;
  eng.spellSlots[0].cd = 0.01;
  eng.step(1 / 30);
  assert.ok(eng.spellSlots[0].cd > 1.0, "Auto-cast on cooldown must put Chain 0 back on cooldown");
  const cdBeforeAtk = eng.spellSlots[0].cd;
  eng.performBasicAttack(dummy, eng.getHeroStats());
  assert.ok(eng.spellSlots[0].cd < cdBeforeAtk * 0.88, `trig_atk_cdr must cut remaining CD by >=16% (before=${cdBeforeAtk.toFixed(2)}, after=${eng.spellSlots[0].cd.toFixed(2)})`);

  // Verify new unique spells spawn their custom visual entities
  const orb = eng.grantGem("skill", "orbit_blades", false, 1);
  const met = eng.grantGem("skill", "meteor_rain", false, 1);
  const beam = eng.grantGem("skill", "light_beam", false, 1);
  const blood = eng.grantGem("skill", "blood_magic", false, 1);
  const pois = eng.grantGem("skill", "poison_orb", false, 1);

  eng.hero.mana = eng.hero.maxMana;
  eng.socketGemUid(0, "skill", orb.uid);
  eng.spellSlots[0].cd = 0;
  eng.tryCastSpellSlot(eng.spellSlots[0], eng.getHeroStats(), dummy, {});
  assert.ok(eng.orbitals.length >= 3, "orbit_blades must create orbiting blades");

  eng.hero.mana = eng.hero.maxMana;
  eng.socketGemUid(0, "skill", met.uid);
  eng.spellSlots[0].cd = 0;
  eng.tryCastSpellSlot(eng.spellSlots[0], eng.getHeroStats(), dummy, {});
  assert.ok(eng.skyMeteors.length >= 2, "meteor_rain must spawn falling sky meteors");

  eng.hero.mana = eng.hero.maxMana;
  eng.socketGemUid(0, "skill", beam.uid);
  eng.spellSlots[0].cd = 0;
  eng.tryCastSpellSlot(eng.spellSlots[0], eng.getHeroStats(), dummy, {});
  assert.ok(eng.beams.length >= 1, "light_beam must create piercing light beam");

  eng.hero.mana = eng.hero.maxMana;
  eng.socketGemUid(0, "skill", blood.uid);
  eng.spellSlots[0].cd = 0;
  eng.tryCastSpellSlot(eng.spellSlots[0], eng.getHeroStats(), dummy, {});
  assert.ok(eng.projectiles.some((p) => p.boomerang), "blood_magic must fire boomerang scythe");

  eng.hero.mana = eng.hero.maxMana;
  eng.socketGemUid(0, "skill", pois.uid);
  eng.spellSlots[0].cd = 0;
  eng.tryCastSpellSlot(eng.spellSlots[0], eng.getHeroStats(), dummy, {});
  assert.ok(eng.projectiles.some((p) => p.spawnPoisonPool), "poison_orb must fire pool-spawning orb");

  // Gem Fusion: 2 identical T1 gems -> 1 T2 gem
  const gA = eng.grantGem("trigger", "trig_kill_cdr", false, 1);
  const gB = eng.grantGem("trigger", "trig_kill_cdr", false, 1);
  const resFuse = eng.fuseDuplicateGems(gA.uid);
  assert.equal(resFuse.ok, true);
  assert.equal(resFuse.gem.tier, 2);
  assert.equal(eng.getGemByUid(gB.uid), null, "Consumed mate gem must be removed from stash");
});

test("v0.3.5 dense horde full Tier 1 run from 0 gems yields 500+ kills, drops Skill & Support Gems, and has zero out-of-box violations", () => {
  const eng = new H.HordeEngine({ rng: makeRng(4099) });
  eng.selectStarterWeapon("sword");
  eng.onExitPortalPrompt = () => eng.confirmExitPortal();
  let events = 0;
  let maxMobs = 0;
  let oobViolations = 0;

  for (let tick = 0; tick < 30 * 360; tick++) {
    if (eng.state === "levelup") eng.chooseLevelUp(eng.pendingLevelUp.cards[0].id);
    if (eng.state === "altar") {
      events++;
      eng.chooseAltar(events === 1 ? "shrine" : "breach");
    }
    if (eng.state === "portal_pause") eng.reenterThroughPortal();
    if (eng.state === "map_complete" || eng.state === "map_failed") break;

    // Pick up dropped gems & gear upgrades as an active player
    if (tick % 15 === 0 && eng.lootDrops.length > 0) {
      for (const d of [...eng.lootDrops]) {
        if (d.kind === "rune" || d.kind === "item") eng.handleArenaClick(d.x, d.y);
      }
      for (const it of [...eng.backpack]) {
        const cur = eng.equipment[it.slot];
        const curScore = cur ? (cur.atk || 0) * 1.4 + (cur.spell || 0) + (cur.hp || 0) * 0.2 + (cur.armor || 0) * 0.6 : 0;
        const newScore = (it.atk || 0) * 1.4 + (it.spell || 0) + (it.hp || 0) * 0.2 + (it.armor || 0) * 0.6;
        if (newScore > curScore) eng.equipFromBackpack(it.id);
      }
    }

    // Auto-socket newly dropped free gems into unlocked empty sockets
    if (tick % 30 === 0 && eng.gemStash.length > 0) {
      for (const g of eng.gemStash) {
        if (g.equippedChain !== null) continue;
        const field = g.kind === "skill" ? "skill" : "support";
        const targetIdx = eng.spellSlots.findIndex((s) => s.unlocked && (field === "skill" ? !s.skillUid : (s.supportUids || []).some((u) => !u)));
        if (targetIdx >= 0) eng.socketGemUid(targetIdx, field, g.uid);
      }
    }

    eng.keys = {};
    const hz = eng.hazardZones.find((z) => Math.hypot(z.x - eng.hero.x, z.y - eng.hero.y) < z.radius + 55);
    if (hz) {
      if (eng.hero.x <= hz.x) eng.keys.KeyA = true; else eng.keys.KeyD = true;
      if (eng.hero.y <= hz.y) eng.keys.KeyW = true; else eng.keys.KeyS = true;
    } else if (eng.arenaClearPhase === "portal_ready" && eng.exitPortal && eng.enemies.length === 0) {
      const dxp = eng.exitPortal.x - eng.hero.x;
      const dyp = eng.exitPortal.y - eng.hero.y;
      if (dxp > 12) eng.keys.KeyD = true; else if (dxp < -12) eng.keys.KeyA = true;
      if (dyp > 12) eng.keys.KeyS = true; else if (dyp < -12) eng.keys.KeyW = true;
    } else if (eng.enemies.length > 0) {
      let rx = 0;
      let ry = 0;
      for (const e of eng.enemies) {
        const d = Math.hypot(e.x - eng.hero.x, e.y - eng.hero.y);
        const r = e.rarity === "boss" ? 170 : 120;
        if (d < r && d > 1) {
          const w = (r - d) / r;
          rx += ((eng.hero.x - e.x) / d) * w;
          ry += ((eng.hero.y - e.y) / d) * w;
        }
      }
      if (Math.hypot(rx, ry) > 0.15) {
        if (eng.hero.x < H.ARENA_BOX.minX + 80) rx += 1;
        else if (eng.hero.x > H.ARENA_BOX.maxX - 80) rx -= 1;
        if (eng.hero.y < H.ARENA_BOX.minY + 80) ry += 1;
        else if (eng.hero.y > H.ARENA_BOX.maxY - 80) ry -= 1;
        if (rx > 0.1) eng.keys.KeyD = true; else if (rx < -0.1) eng.keys.KeyA = true;
        if (ry > 0.1) eng.keys.KeyS = true; else if (ry < -0.1) eng.keys.KeyW = true;
      } else {
        const t = eng.pickTarget();
        if (t) {
          if (t.x - eng.hero.x > 135) eng.keys.KeyD = true;
          else if (eng.hero.x - t.x > 135) eng.keys.KeyA = true;
          if (t.y - eng.hero.y > 40) eng.keys.KeyS = true;
          else if (eng.hero.y - t.y > 40) eng.keys.KeyW = true;
        }
      }
    }
    if (eng.hero.hp < eng.hero.maxHp * 0.72 && eng.hero.lifeFlask >= 50) eng.useLifeFlask();
    if (eng.hero.speedFlask >= 50 && eng.hero.speedBuff <= 0 && eng.enemies.length >= 10) eng.useSpeedFlask();
    const nearThreat = eng.enemies.some((e) => Math.hypot(e.x - eng.hero.x, e.y - eng.hero.y) < 72 && (e.atkTimer || 0) < 0.24) || eng.projectiles.some((p) => p.from === "enemy" && Math.hypot(p.x - eng.hero.x, p.y - eng.hero.y) < 75);
    if (eng.hero.guardCd <= 0 && (eng.hazardZones.length > 0 || nearThreat)) eng.triggerGuard();

    eng.step(1 / 30);
    if (eng.enemies.length > maxMobs) maxMobs = eng.enemies.length;
    for (const e of eng.enemies) {
      if (e.enteredArena && (e.x < H.ARENA_BOX.minX - 0.1 || e.x > H.ARENA_BOX.maxX + 0.1)) {
        oobViolations++;
      }
    }
  }

  assert.equal(eng.state, "map_complete", "Active WASD player starting with 0 gems should clear Tier 1 map");
  assert.ok(eng.mapKills >= 140 && eng.mapKills <= 340, `Expected punchy v0.5.5 tactical 4-wave horde (140..340 kills), got ${eng.mapKills}`);
  assert.ok(maxMobs >= 8 && maxMobs <= 48, `Expected ZERO mob-soup density (8..48 simultaneous mobs), got ${maxMobs}`);
  assert.equal(oobViolations, 0, "Zero entered enemies may ever escape ARENA_BOX");
  assert.ok(eng.gemStash.some((g) => g.kind === "skill"), "Player must loot at least 1 Skill Gem during Map 1");
  assert.ok(eng.gemStash.some((g) => g.kind !== "skill"), "Player must loot at least 1 Support Gem during Map 1");
});

test("v0.3.5 8-slot gear equip (including helmet/boots/amulet/ring2), ultra-rare Legendaries, and 3-portal safety", () => {
  const eng = new H.HordeEngine({ rng: makeRng(50) });
  eng.spawnItemDrop(400, 480, true, false);
  eng.spawnGemDrop(450, 480, "skill");
  eng.spawnGoldDrop(500, 480, 25);

  assert.equal(eng.lootDrops.length, 3);
  for (const drop of eng.lootDrops) {
    assert.ok(drop.icon && drop.icon.endsWith(".png"), `Loot drop missing sprite icon: ${JSON.stringify(drop)}`);
    assert.ok(drop.rarityKey, "Loot drop must carry rarityKey for AudioEngine");
  }

  // Test equipping all 8 slots including smart ring -> ring2 placement (with compatible Sword + Shield)
  eng.level = 10; // Satisfy Tier 2 item reqLevel
  for (const sl of ["helmet", "armor", "boots", "amulet", "weapon", "shield"]) {
    const genOpts = sl === "weapon" ? { forcedWeaponClass: "sword" } : sl === "shield" ? { forcedOffhandSubtype: "shield" } : {};
    const it = H.generateItem(2, sl, true, false, makeRng(50 + sl.length), genOpts);
    eng.backpack.push(it);
    assert.equal(eng.equipItemById(it.id), true, `Should equip ${sl}`);
    assert.equal(eng.equipment[sl].id, it.id);
  }
  const r1 = H.generateItem(2, "ring", true, false, makeRng(61));
  const r2 = H.generateItem(2, "ring", true, false, makeRng(62));
  eng.backpack.push(r1, r2);
  assert.equal(eng.equipItemById(r1.id), true);
  assert.equal(eng.equipment.ring.id, r1.id);
  assert.equal(eng.equipItemById(r2.id), true);
  assert.equal(eng.equipment.ring2.id, r2.id, "Second ring must auto-equip into empty ring2 slot");

  // Ultra-rare Legendaries: 0% from normal & magic mobs!
  const legRng = makeRng(777);
  for (let i = 0; i < 400; i++) {
    const normItem = H.generateItem(5, null, false, false, legRng);
    const magItem = H.generateItem(5, null, true, false, legRng, { isMagicOnly: true });
    assert.notEqual(normItem.rarityKey, "legendary", "Normal mob must NEVER drop Legendary");
    assert.notEqual(magItem.rarityKey, "legendary", "Magic mob must NEVER drop Legendary");
  }

  // Portal death preserves gear and gold
  eng.hero.invulnTimer = 0;
  eng.hero.barrier = 0;
  const goldBefore = eng.gold;
  eng.damageHero(9999, "physical", false, false);
  assert.equal(eng.portals, 2);
  assert.equal(eng.state, "portal_pause");
  assert.equal(eng.gold, goldBefore);
  assert.equal(eng.reenterThroughPortal(), true);
  assert.equal(eng.state, "running");
});

test("all referenced v0.3.5 biome, 20 v2 enemy sheets, hero walk sheet, spell, rune, and 28 new icon assets exist on disk", () => {
  const root = path.resolve(__dirname, "..");
  for (const b of H.BIOMES) {
    assert.ok(fs.existsSync(path.join(root, b.bg)), `Missing ${b.bg}`);
    assert.ok(fs.existsSync(path.join(root, b.boss.idle)), `Missing ${b.boss.idle}`);
  }
  assert.equal(H.BIOMES[4].bg, "img/backgrounds/v2/arena_5_orbit.png");

  for (const k of Object.keys(H.ENEMIES)) {
    for (const st of ["idle", "attack", "hurt", "death", "special"]) {
      const rel = `img/enemies/animated/${k}_${st}.png`;
      assert.ok(fs.existsSync(path.join(root, rel)), `Missing ${rel}`);
    }
  }
  const expEnemies = Object.values(ContentCatalog.EXPANSION_ENEMIES);
  assert.equal(expEnemies.length, 51, "Must have 51 v2/v3 expansion enemies (40 tactical roster + 9 legacy v2 + 2 Apex Predators)");
  for (const e of expEnemies) {
    assert.ok(/^img\/enemies\/v[23]\//.test(e.sprites.sheet), `${e.key} must use img/enemies/v2/ or v3/ sheet`);
    assert.ok(fs.existsSync(path.join(root, e.sprites.sheet)), `Missing ${e.sprites.sheet}`);
  }
  for (const sp of Object.values(H.SPELLS)) {
    assert.ok(fs.existsSync(path.join(root, sp.icon)), `Missing ${sp.icon}`);
  }
  for (const r of Object.values(H.RUNES)) {
    assert.ok(fs.existsSync(path.join(root, r.icon)), `Missing ${r.icon}`);
  }
  assert.ok(fs.existsSync(path.join(root, "img/player/prototype/hero-weapons-sheet.png")), "Missing hero-weapons-sheet.png");
  assert.ok(fs.existsSync(path.join(root, "img/player/prototype/hero-walk-weapons-sheet.png")), "Missing hero-walk-weapons-sheet.png");
  assert.ok(fs.existsSync(path.join(root, "img/projectiles/arrow01.png")), "Missing arrow01.png");
});

test("v0.3.5 5 weapon classes produce distinct attacks, animations, and statuses (bow, daggers, warhammer, staff, sword)", () => {
  const rng = makeRng(777);
  for (const wClass of H.WEAPON_CLASS_IDS) {
    const eng = new H.HordeEngine({ rng: makeRng(700 + wClass.length) });
    const wpn = H.generateItem(3, "weapon", true, false, rng, { forcedWeaponClass: wClass });
    assert.equal(wpn.weaponClass, wClass);
    eng.equipment.weapon = wpn;
    const dummy = eng.spawnEnemy("basalt_golem", "normal", eng.hero.x + 100, eng.hero.y);
    dummy.hp = 5000;
    dummy.maxHp = 5000;

    eng.performBasicAttack(dummy, eng.getHeroStats());
    if (wClass === "bow") {
      assert.equal(eng.hero.anim, "attack_bow");
      assert.ok(eng.projectiles.some((p) => p.sprite === "img/projectiles/arrow01.png" && p.pierce), "Bow must fire piercing arrow01 sprite");
    } else if (wClass === "daggers") {
      assert.equal(eng.hero.anim, "attack_daggers");
      assert.ok(eng.particles.some((p) => p.kind === "dagger_x"), "Daggers must spawn dagger_x VFX");
    } else if (wClass === "warhammer") {
      assert.equal(eng.hero.anim, "attack_warhammer");
      assert.ok(eng.particles.some((p) => p.kind === "hammer_slam"), "Warhammer must spawn hammer_slam VFX");
    } else if (wClass === "staff") {
      assert.equal(eng.hero.anim, "cast_arcane");
      assert.ok(eng.projectiles.length > 0, "Staff must fire arcane bolt");
    } else {
      assert.ok(["slash", "thrust"].includes(eng.hero.anim));
    }
  }
});

test("v0.3.5 shock (+25% dmg), sunder (armor break), rare progressive gems, and unlimited backpack", () => {
  const eng = new H.HordeEngine({ rng: makeRng(888) });
  // Shock amplifies damage taken by 25%
  const e1 = eng.spawnEnemy("crypt_guard", "normal", 500, 500);
  e1.hp = 2000; e1.maxHp = 2000; e1.armor = 0;
  const rBase = eng.damageEnemy(e1, 100, { allowCrit: false });
  e1.shockTimer = 3.5;
  const rShock = eng.damageEnemy(e1, 100, { allowCrit: false });
  assert.equal(rShock.dealt, Math.round(rBase.dealt * 1.25));

  // Sunder reduces enemy armor
  const e2 = eng.spawnEnemy("basalt_golem", "normal", 520, 500);
  e2.hp = 2000; e2.maxHp = 2000; e2.armor = 0.24;
  const rArmored = eng.damageEnemy(e2, 100, { allowCrit: false });
  e2.sunderStacks = 3; e2.sunderTimer = 5;
  const rSundered = eng.damageEnemy(e2, 100, { allowCrit: false });
  assert.ok(rSundered.dealt > rArmored.dealt, "Sunder must increase damage against armored targets");

  // Gem discovery banner event + socketRune / unsocketRune backwards-compatible API
  let discoveredEvent = null;
  eng.on("gem_discovered", (ev) => { discoveredEvent = ev; });
  eng.grantRune("del_multi", true);
  assert.ok(discoveredEvent && discoveredEvent.runeId === "del_multi" && discoveredEvent.isNew === true);

  const sockOk = eng.socketRune(0, "deliveryId", "del_multi");
  assert.equal(sockOk.ok, true);
  assert.equal(eng.spellSlots[0].deliveryId, "del_multi");
  const sockBad = eng.socketRune(0, "triggerId", "del_multi");
  assert.equal(sockBad.ok, false, "Mismatched gem socket type must be rejected");
  assert.equal(eng.unsocketRune(0, "deliveryId").ok, true);
  assert.equal(eng.spellSlots[0].deliveryId, null);

  // Unlimited backpack (> 12 items!) + equipItemById
  eng.level = 10; // Satisfy Tier 2 ring reqLevel
  eng.autoSellCommon = false;
  for (let i = 0; i < 18; i++) {
    const it = H.generateItem(2, "ring", false, false, makeRng(900 + i));
    eng.collectLoot({ kind: "item", item: it, label: it.name, color: it.color, x: 500, y: 500 });
  }
  assert.equal(eng.backpack.length, 18, "Equipment 2.5 backpack must have no 12-item cap");
  const targetId = eng.backpack[5].id;
  assert.equal(eng.equipItemById(targetId, "ring"), true);
  assert.equal(eng.equipment.ring.id, targetId);
});

test("v0.3.5 new v2 enemies (crypt_necromancer totem_summoner, ripper_ghoul, orbital_drone) & destructible totems work cleanly", () => {
  const eng = new H.HordeEngine({ rng: makeRng(999) });
  const summoner = eng.spawnEnemy("crypt_necromancer", "normal", 640, 500);
  summoner.enteredArena = true;
  summoner.totemCd = 0.05;
  for (let i = 0; i < 10; i++) eng.step(1 / 30);
  assert.ok(eng.totems.length >= 1, "Crypt Necromancer (totem_summoner) should plant a destructible Totem");
  const tm = eng.totems[0];
  assert.equal(eng.damageTotem(tm, tm.maxHp + 50), true, "Hero should be able to smash Totems");
  assert.equal(eng.totems.length, 0);

  // Orbital Drone spawns cleanly
  const drone = eng.spawnEnemy("orbital_drone", "normal", 700, 500);
  assert.equal(drone.key, "orbital_drone");
  assert.equal(drone.isExpansion, true);

  // Difficulty scaling check
  eng.setDifficulty("nightmare");
  assert.equal(eng.getDifficulty().id, "nightmare");
  const nmMob = eng.spawnEnemy("ripper_ghoul", "normal", 600, 720);
  eng.setDifficulty("normal");
  const normMob = eng.spawnEnemy("ripper_ghoul", "normal", 600, 720);
  assert.ok(nmMob.maxHp > normMob.maxHp * 2.1, "Nightmare v0.4.0 mobs must have ~+135% HP over Normal");
  assert.ok(nmMob.dmg > normMob.dmg * 1.30 && nmMob.dmg < normMob.dmg * 1.45, `Nightmare v0.9.5 anti-oneshot mobs must deal ~+36% DMG over Normal (got ${nmMob.dmg} vs ${normMob.dmg})`);
});

test("v0.4.0 Free-Form 3 Universal Support Sockets: stack 3x CDR, move/swap between sockets, and respect 0.35s CD floor", () => {
  const eng = new H.HordeEngine({ rng: makeRng(4001) });
  while (eng.level < 5) eng.grantXp(eng.xpToNext); // Unlock Chain 2 at Lv 5
  eng.startMap(1, false);

  const fb = eng.grantGem("skill", "fireball", false, 1);
  const sp = eng.grantGem("skill", "spark", false, 1);
  const c1 = eng.grantGem("trigger", "trig_atk_cdr", false, 2);
  const c2 = eng.grantGem("trigger", "trig_atk_cdr", false, 2);
  const c3 = eng.grantGem("trigger", "trig_atk_cdr", false, 2);
  const m1 = eng.grantGem("delivery", "del_multi", false, 1);

  assert.equal(eng.spellSlots[0].skillUid, fb.uid);
  assert.equal(eng.socketGemUid(1, "skill", sp.uid).ok, true);

  // Stack 3 identical trigger gems into ALL 3 universal support sockets of Chain 0!
  assert.equal(eng.socketGemUid(0, 0, c1.uid).ok, true);
  assert.equal(eng.socketGemUid(0, 1, c2.uid).ok, true);
  assert.equal(eng.socketGemUid(0, 2, c3.uid).ok, true);
  assert.deepEqual(eng.spellSlots[0].supportUids, [c1.uid, c2.uid, c3.uid]);
  assert.equal(eng.getGemByUid(c1.uid).equippedChain, 0);
  assert.equal(eng.getGemByUid(c2.uid).equippedChain, 0);
  assert.equal(eng.getGemByUid(c3.uid).equippedChain, 0);

  // Check CD reduction stacking & 0.35s floor
  const effCd = eng.getEffectiveSpellCd(eng.spellSlots[0], eng.getHeroStats());
  assert.ok(effCd >= 0.35, `Effective CD must respect 0.35s floor, got ${effCd}`);

  // Socket m1 into Chain 1 support 0, then SWAP Chain 0 support 2 (c3) with Chain 1 support 0 (m1)!
  assert.equal(eng.socketGemUid(1, 0, m1.uid).ok, true);
  const swapRes = eng.socketGemUid(1, 0, c3.uid);
  assert.equal(swapRes.ok, true);
  assert.equal(eng.spellSlots[1].supportUids[0], c3.uid, "c3 must move into Chain 1 support 0");
  assert.equal(eng.spellSlots[0].supportUids[2], m1.uid, "m1 must swap back into Chain 0 support 2");
  assert.equal(eng.getGemByUid(c3.uid).equippedChain, 1);
  assert.equal(eng.getGemByUid(m1.uid).equippedChain, 0);

  // Unsocket returns gem to stash (equippedChain = null)
  assert.equal(eng.unsocketGem(1, 0).ok, true);
  assert.equal(eng.getGemByUid(c3.uid).equippedChain, null);
  assert.equal(eng.spellSlots[1].supportUids[0], null);
});

test("v0.4.0 Offhand Compatibility Rules: Sword/Bow/Staff rules, 2H Daggers/Warhammer auto-unequip + 18% ATK bonus", () => {
  const eng = new H.HordeEngine({ rng: makeRng(4002) });
  eng.selectStarterWeapon("sword");
  eng.level = 10; // Satisfy Tier 2 reqLevel for compatibility testing
  assert.equal(eng.equipment.weapon.weaponClass, "sword");
  assert.equal(eng.equipment.shield.offhandSubtype, "shield");

  // Sword rejects Quiver and Focus
  const quiver = H.generateItem(2, "shield", false, false, makeRng(11), { forcedOffhandSubtype: "quiver" });
  const focus = H.generateItem(2, "shield", false, false, makeRng(12), { forcedOffhandSubtype: "focus" });
  const shield = H.generateItem(2, "shield", false, false, makeRng(13), { forcedOffhandSubtype: "shield" });
  eng.backpack.push(quiver, focus, shield);
  assert.equal(eng.equipItemById(quiver.id), false, "Sword must reject Quiver");
  assert.ok(eng.lastEquipError && eng.lastEquipError.length > 5);
  assert.equal(eng.equipItemById(focus.id), false, "Sword must reject Focus");
  assert.equal(eng.equipItemById(shield.id), true, "Sword must accept Shield");

  // Equip Bow -> Shield auto-unequips to backpack, Quiver succeeds, Focus rejected
  const bow = H.generateItem(2, "weapon", false, false, makeRng(14), { forcedWeaponClass: "bow" });
  eng.backpack.push(bow);
  assert.equal(eng.equipItemById(bow.id), true);
  assert.equal(eng.equipment.shield, null, "Switching to Bow must auto-unequip incompatible Shield");
  assert.ok(eng.backpack.some((i) => i.id === shield.id), "Auto-unequipped Shield must be safely in backpack");
  assert.equal(eng.equipItemById(quiver.id), true, "Bow must accept Quiver");
  assert.equal(eng.equipItemById(focus.id), false, "Bow must reject Focus");

  // Equip Staff -> accepts BOTH Focus and Shield, rejects Quiver
  const staff = H.generateItem(2, "weapon", false, false, makeRng(15), { forcedWeaponClass: "staff" });
  eng.backpack.push(staff);
  assert.equal(eng.equipItemById(staff.id), true);
  assert.equal(eng.equipment.shield, null, "Switching to Staff must auto-unequip Quiver");
  assert.equal(eng.equipItemById(focus.id), true, "Staff must accept Focus");
  assert.equal(eng.equipItemById(shield.id), true, "Staff must also accept Shield");

  // Equip Warhammer (2H) -> auto-unequips Shield & rejects ALL offhands
  const hammer = H.generateItem(2, "weapon", false, false, makeRng(16), { forcedWeaponClass: "warhammer" });
  eng.backpack.push(hammer);
  assert.equal(eng.equipItemById(hammer.id), true);
  assert.equal(eng.equipment.shield, null, "2H Warhammer must auto-unequip offhand");
  assert.equal(eng.equipItemById(shield.id), false, "2H Warhammer must reject Shield");
  assert.equal(eng.equipItemById(quiver.id), false, "2H Warhammer must reject Quiver");
  assert.equal(eng.equipItemById(focus.id), false, "2H Warhammer must reject Focus");
});

test("v0.4.0 Post-Map Damage Log tracks weapon + per-spell breakdown and v0.4.0 VFX/Hero/v2 assets exist", () => {
  const eng = new H.HordeEngine({ rng: makeRng(4003) });
  eng.selectStarterWeapon("sword");
  const fb = eng.grantGem("skill", "fireball", false, 1);
  eng.socketGemUid(0, "skill", fb.uid);

  const mob = eng.spawnEnemy("basalt_golem", "normal", eng.hero.x + 100, eng.hero.y);
  mob.hp = 8000; mob.maxHp = 8000;
  eng.performBasicAttack(mob, eng.getHeroStats());
  eng.damageEnemy(mob, 250, { source: "spell", spellId: "fireball", element: "fire", allowCrit: false });
  eng.damageEnemy(mob, 60, { source: "burn", isDot: true, element: "fire", allowCrit: false });

  const bd = eng.getDamageBreakdown();
  assert.ok(bd.totalDmg > 250, `Total tracked damage should exceed 250, got ${bd.totalDmg}`);
  assert.ok(bd.rows.some((e) => e.key === "basic_weapon" && e.total > 0), "Must track basic weapon damage");
  assert.ok(bd.rows.some((e) => e.key === "spell_fireball" && e.total > 0), "Must track Fireball damage separately");
  assert.ok(bd.rows.some((e) => e.key === "dot_burn" && e.total > 0), "Must track DoT damage");
  const pctSum = bd.rows.reduce((acc, e) => acc + e.pct, 0);
  assert.ok(pctSum >= 98 && pctSum <= 102, `Damage breakdown percentages should sum near 100%, got ${pctSum}`);

  // Verify v0.4.0/v0.4.1 VFX sheets, 8-directional Hero sheets & 5 wide-floor v2 arena backgrounds exist on disk
  const root = path.resolve(__dirname, "..");
  for (const rel of [
    "img/vfx/spell_vfx_1.png",
    "img/vfx/spell_vfx_2.png",
    "img/player/prototype/hero-run-se-sheet.png",
    "img/player/prototype/hero-run-ne-sheet.png",
    "img/backgrounds/v2/arena_1_throne.png",
    "img/backgrounds/v2/arena_2_abyss.png",
    "img/backgrounds/v2/arena_3_cathedral.png",
    "img/backgrounds/v2/arena_4_forge.png",
    "img/backgrounds/v2/arena_5_orbit.png"
  ]) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing v0.4.1 asset: ${rel}`);
  }
  for (const b of H.BIOMES) {
    assert.ok(/^img\/backgrounds\/v2\/arena_[1-5]_[a-z]+\.png$/.test(b.bg), `Biome ${b.id} must use v2 wide-floor arena background, got ${b.bg}`);
  }
});

test("v0.7.0 smooth follow-camera clamps strictly inside 3420x1860 world bounds", () => {
  const eng = new H.HordeEngine({ rng: makeRng(410) });
  eng.selectStarterWeapon("sword");
  const viewW = H.CANVAS_W / H.CAMERA_ZOOM;
  const viewH = H.CANVAS_H / H.CAMERA_ZOOM;
  const maxCamX = H.WORLD_W - viewW;
  const maxCamY = H.WORLD_H - viewH;

  // Starts centered on arena
  assert.ok(Math.abs(eng.hero.x - H.WORLD_W * 0.5) < 1);
  assert.ok(eng.cameraX >= 0 && eng.cameraX <= maxCamX);
  assert.ok(eng.cameraY >= 0 && eng.cameraY <= maxCamY);

  // Move hero to far top-left corner and step camera
  eng.hero.x = H.ARENA_BOX.minX;
  eng.hero.y = H.ARENA_BOX.minY;
  for (let i = 0; i < 40; i++) eng.updateCamera(0.05, false);
  assert.ok(eng.cameraX >= 0 && eng.cameraX < 10, `Expected cameraX near 0 at left edge, got ${eng.cameraX}`);
  assert.ok(eng.cameraY >= 0 && eng.cameraY < 10, `Expected cameraY near 0 at top edge, got ${eng.cameraY}`);

  // Move hero to far bottom-right corner and step camera
  eng.hero.x = H.ARENA_BOX.maxX;
  eng.hero.y = H.ARENA_BOX.maxY;
  for (let i = 0; i < 40; i++) eng.updateCamera(0.05, false);
  assert.ok(Math.abs(eng.cameraX - maxCamX) < 10, `Expected cameraX near ${maxCamX}, got ${eng.cameraX}`);
  assert.ok(Math.abs(eng.cameraY - maxCamY) < 10, `Expected cameraY near ${maxCamY}, got ${eng.cameraY}`);
});

test("v0.4.1 unequipSlot moves non-weapon gear back to backpack and refuses to unequip weapon", () => {
  const eng = new H.HordeEngine({ rng: makeRng(411) });
  eng.selectStarterWeapon("sword");
  assert.ok(eng.equipment.weapon, "Starter weapon must be equipped");
  assert.ok(eng.equipment.shield, "Sword starter must equip shield");

  // Cannot unequip weapon
  assert.equal(eng.unequipSlot("weapon"), false);
  assert.ok(eng.lastEquipError && eng.lastEquipError.length > 5);
  assert.ok(eng.equipment.weapon, "Weapon must remain equipped");

  // Can unequip shield back to backpack
  const shieldId = eng.equipment.shield.id;
  const beforeBag = eng.backpack.length;
  assert.equal(eng.unequipSlot("shield"), true);
  assert.equal(eng.equipment.shield, null);
  assert.equal(eng.backpack.length, beforeBag + 1);
  assert.ok(eng.backpack.some((it) => it.id === shieldId));
});

test("v0.4.1 Breach completion triggers a staggered PoE-style loot fountain inside ARENA_BOX", () => {
  const eng = new H.HordeEngine({ rng: makeRng(412) });
  eng.selectStarterWeapon("bow");
  eng.startBreach();
  assert.ok(eng.breach, "Breach should be active");
  eng.breach.kills = 22;
  eng.breach.timeLeft = 0.01;
  eng.updateBreach(0.05);

  assert.equal(eng.breach, null, "Breach should complete when timer hits 0");
  assert.ok(eng.lootFountain.length >= 6, `Expected >= 6 staggered fountain drops, got ${eng.lootFountain.length}`);
  assert.ok(eng.lootFountain.some((d) => d.kind === "gold"));
  assert.ok(eng.lootFountain.some((d) => d.kind === "item"));

  // Drain fountain via updateLootFountain and verify all spawned drops lie inside ARENA_BOX
  for (let i = 0; i < 30; i++) eng.updateLootFountain(0.1);
  assert.equal(eng.lootFountain.length, 0, "Fountain should drain completely");
  assert.ok(eng.lootDrops.length >= 6, `Expected >= 6 spawned lootDrops, got ${eng.lootDrops.length}`);
  for (const drop of eng.lootDrops) {
    assert.ok(drop.x >= H.ARENA_BOX.minX && drop.x <= H.ARENA_BOX.maxX, `Drop x=${drop.x} outside ARENA_BOX`);
    assert.ok(drop.y >= H.ARENA_BOX.minY && drop.y <= H.ARENA_BOX.maxY, `Drop y=${drop.y} outside ARENA_BOX`);
  }
});

test("v0.4.1 renderer maintains zero ctx.shadowBlur and zero ctx.filter for steady 60 FPS", () => {
  const src = fs.readFileSync(path.resolve(__dirname, "../scripts/horde_game.js"), "utf8")
    + "\n" + fs.readFileSync(path.resolve(__dirname, "../scripts/modules/horde_renderer.js"), "utf8");
  assert.equal(/ctx\.shadowBlur\s*=/.test(src), false, "Must NOT set ctx.shadowBlur in horde_game.js / horde_renderer.js");
  assert.equal(/ctx\.filter\s*=/.test(src), false, "Must NOT set ctx.filter in horde_game.js / horde_renderer.js");
});

test("v0.6.0 economy rebalance: Boss drops 1-2 curated items (never 3+), Breach drops 1 curated item avoiding Legendary inflation, and Gems favor Support ~3:1", () => {
  // 1. Boss kill (rollLoot + handleBossDefeated) must yield 1-2 curated gear items, never 3+!
  const bossEng = new H.HordeEngine({ rng: makeRng(777) });
  bossEng.selectStarterWeapon("sword");
  bossEng.lootDrops = [];
  const fakeBoss = { rarity: "boss", x: 1100, y: 760, bossData: bossEng.getBiome().boss };
  bossEng.rollLoot(fakeBoss, {});
  bossEng.handleBossDefeated(fakeBoss);
  const bossGear = bossEng.lootDrops.filter((d) => d.kind === "item");
  assert.ok(bossGear.length >= 1 && bossGear.length <= 2, `Boss must drop 1-2 curated gear items (got ${bossGear.length})`);

  // 2. Breach drops on T1 Normal must NOT use Boss-tier inflation and follow v0.6.0 -90% loot scarcity (1 guaranteed >= Rare item)
  const rng = makeRng(888);
  let breachEpics = 0;
  let breachLegs = 0;
  const N = 400;
  for (let i = 0; i < N; i++) {
    const eng = new H.HordeEngine({ rng });
    eng.selectStarterWeapon("bow");
    eng.startBreach();
    eng.breach.kills = 25;
    eng.breach.timeLeft = 0.01;
    eng.updateBreach(0.05);
    eng.updateLootFountain(99);
    const items = eng.lootDrops.filter((d) => d.kind === "item");
    assert.ok(items.length >= 1 && items.length <= 2, `Breach fountain on T1 Normal (25 kills) should drop 1-2 curated items, got ${items.length}`);
    for (const d of items) {
      if (d.rarityKey === "epic") breachEpics++;
      if (d.rarityKey === "legendary") breachLegs++;
    }
  }
  const totalBreachItems = Math.max(1, N);
  assert.ok(breachEpics / totalBreachItems <= 0.25, `Breach Epic rate too high: ${(breachEpics / totalBreachItems * 100).toFixed(1)}%`);
  assert.ok(breachLegs / totalBreachItems <= 0.05, `Breach Legendary rate too high: ${(breachLegs / totalBreachItems * 100).toFixed(1)}%`);

  // 3. Random Gem Drops must heavily favor Support Gems (~78% Support vs ~22% Skill for 1:3 chains!)
  const gemEng = new H.HordeEngine({ rng: makeRng(999) });
  gemEng.selectStarterWeapon("staff");
  gemEng.grantGem("skill", "fireball", false, 1);
  gemEng.grantGem("skill", "spark", false, 1);
  let skills = 0;
  let supports = 0;
  for (let i = 0; i < 400; i++) {
    gemEng.lootDrops = [];
    gemEng.spawnGemDrop(1100, 760);
    const drop = gemEng.lootDrops[0];
    if (drop.gemKind === "skill") skills++;
    else supports++;
  }
  const supportRatio = supports / (skills + supports);
  assert.ok(supportRatio >= 0.70 && supportRatio <= 0.88, `Expected ~78% Support Gems, got ${(supportRatio * 100).toFixed(1)}% (${skills} skill vs ${supports} support)`);
});


// ============================================================================
// v0.5.0 TESTS: RUNNING ANIMATION, 2.5D HIDEOUT, 14 MAP MODS, 6 EVENTS,
//               6 ELEMENTAL REACTIONS, BREAKTHROUGHS, ARENA PROPS & BOSS PATTERNS
// ============================================================================

test("v0.5.0 Hero Running Fix: distance-driven walkPhase, footstep dust, and anti-moonwalk bodyFacing", () => {
  const eng = new H.HordeEngine({ rng: makeRng(5001) });
  eng.selectStarterWeapon("bow");
  const startPhase = eng.hero.walkPhase;
  // Move left while attacking an enemy to the right (classic kiting!)
  const enemy = eng.spawnEnemy("skeleton", 1, false);
  enemy.x = eng.hero.x + 220;
  enemy.y = eng.hero.y;
  eng.keys.KeyA = true;
  for (let i = 0; i < 20; i++) eng.step(1 / 30);

  assert.ok(eng.hero.walkPhase > startPhase + 1.5, `walkPhase must advance with travel distance (got ${eng.hero.walkPhase})`);
  assert.equal(eng.hero.isMoving, true, "Hero must be flagged as moving");
  assert.equal(eng.hero.bodyFacing, -1, "Anti-moonwalk: bodyFacing must match movement direction (-1 left), even when shooting right");
  assert.ok(eng.particles.some((p) => p.kind === "dust"), "Running hero must kick up footstep dust particles");
});

test("v0.5.0 Interactive 2.5D Hideout: movement, Training Dummy 3 modes & DPS, Portal suction launch", () => {
  const eng = new H.HordeEngine({ rng: makeRng(5002), startInHideout: true });
  eng.selectStarterWeapon("sword");
  assert.equal(eng.state, "hideout", "Browser startInHideout enters Hideout after starter selection");
  assert.ok(eng.hideout && eng.hideoutDummy, "Hideout state and Training Dummy must exist");

  // Move hero right next to Training Dummy and verify attacks register live DPS
  eng.hero.x = H.HIDEOUT_STATION_POS.training_dummy.x - 55;
  eng.hero.y = H.HIDEOUT_STATION_POS.training_dummy.y;
  eng.setDummyMode("armored");
  assert.equal(eng.hideoutDummy.mode, "armored");
  assert.equal(eng.hideoutDummy.armor, 0.25);
  eng.hero.focusEnemyId = eng.hideoutDummy.id;
  for (let i = 0; i < 60; i++) eng.step(1 / 30);
  assert.ok(eng.getCurrentDps() > 0 && eng.hideoutDummy.totalDamageTaken > 0, `Training Dummy must record live DPS (got ${eng.getCurrentDps()})`);
  eng.resetDummyDps();
  assert.equal(eng.getCurrentDps(), 0, "resetDummyDps must zero out DPS meter");

  // Open Map Portal and walk into it -> 0.45s suction transition -> starts map!
  eng.setMapDeviceTier(1);
  eng.openPortalFromHideout();
  assert.equal(eng.activeMapConfig.portalOpen, true);
  eng.hero.x = H.HIDEOUT_PORTAL_POS.x;
  eng.hero.y = H.HIDEOUT_PORTAL_POS.y;
  for (let i = 0; i < 30; i++) eng.step(1 / 30);
  assert.equal(eng.state, "running", "Walking into active Hideout Portal must launch the map");
});

test("v0.5.0 Hideout Stations: Stash, Vendor + Gamble, Bounty Contracts, and Locked Ignis Forge Teaser", () => {
  const eng = new H.HordeEngine({ rng: makeRng(5003), startInHideout: true });
  eng.selectStarterWeapon("staff");
  eng.gold = 600;

  // 1. Stash move/take/stashAll
  const item = H.generateItem(1, "weapon", false, false, eng.rng);
  eng.backpack.push(item);
  assert.equal(eng.moveToStash(item.id), true);
  assert.equal(eng.stash.length, 1);
  assert.equal(eng.takeFromStash(item.id), true);
  assert.equal(eng.stash.length, 0);
  const moved = eng.stashAllBackpack();
  assert.ok(moved >= 1);

  // 2. Vendor stock, buy, and gamble
  assert.ok(eng.vendorStock.length >= 4, "Vendor should stock at least 4 items");
  const buyRes = eng.buyVendorOffer(0);
  assert.equal(buyRes.ok, true);
  const gamRes = eng.gambleVendorSlot("weapon");
  assert.equal(gamRes.ok, true);
  assert.ok(gamRes.item && gamRes.item.slot === "weapon");

  // 3. Bounty Contracts progress & claim (strictly blocked in Hideout, active on maps!)
  assert.equal(eng.activeContracts.length, 5, "Must always have 5 active Bounty Contracts");
  const c = eng.activeContracts[0];
  const cDef = ContentCatalog.BOUNTY_CONTRACTS.find((d) => d.id === c.id);
  assert.ok(cDef, "Contract definition must exist in ContentCatalog");
  const cTarget = c.target || cDef.target;
  const contractMeta = {
    statusId: cDef.filter?.statusId || "bleed",
    reactionId: cDef.filter?.reactionId || "frost_shatter",
    eventId: cDef.filter?.eventId || "blood_ritual",
    modCount: cDef.filter?.minMods || 5,
    portalsLost: 0
  };
  eng.trackContractProgress(cDef.goalType, cTarget, contractMeta);
  assert.equal(c.progress, 0, "v0.9.5 Hideout state must block Bounty Contract progress");
  eng.startMap(1, false);
  eng.trackContractProgress(cDef.goalType, cTarget, contractMeta);
  assert.ok(eng.getClaimableContractsCount() >= 1);
  const goldBefore = eng.gold;
  const claimRes = eng.claimContract(c.id);
  assert.equal(claimRes.ok, true);
  assert.ok(eng.gold > goldBefore, "Claiming contract must reward gold");

  // 4. Ignis Forge is active in v0.8.0 (requires Żar Ignisa + Gold to temper!)
  const teaser = eng.getIgnisTeaser();
  assert.ok(teaser.line && teaser.line.length > 5);
  eng.ignisEmbers = 0;
  const noEmbRes = eng.upgradeEquipped("weapon");
  assert.equal(noEmbRes.ok, false, "Tempering without Żar Ignisa must fail cleanly");
  assert.ok(String(noEmbRes.msg).includes("Żar"), "Error message should specify missing Żar Ignisa");
});

test("v0.5.0 Map Device: 4 rarities, 14 rollable mods, lock-1-mod preservation, and runtime map hazards", () => {
  const eng = new H.HordeEngine({ rng: makeRng(5004), startInHideout: true });
  eng.selectStarterWeapon("warhammer");
  eng.gold = 500;

  eng.rollMapDevice("rare");
  assert.equal(eng.activeMapConfig.rarity, "rare");
  assert.equal(eng.activeMapConfig.mods.length, 4, "Rare map must roll 4 modifiers");

  const lockId = eng.activeMapConfig.mods[0].id;
  eng.toggleLockMapMod(lockId);
  assert.equal(eng.activeMapConfig.lockedModId, lockId);
  const rerollRes = eng.rerollMapDeviceMods();
  assert.equal(rerollRes.ok, true);
  assert.ok(eng.activeMapConfig.mods.some((m) => m.id === lockId), "Locked modifier must survive reroll");

  // Force environmental & escort mods and launch map
  const allMods = ContentCatalog.MAP_MODS_V2;
  eng.activeMapConfig.mods = ["meteor_shower", "acid_fissures", "solar_pylons", "immortal_escort"]
    .map((id) => ({ ...allMods.find((m) => m.id === id) }));
  eng.startMap(1);
  assert.equal(eng.mapMods.length, 4);
  for (let i = 0; i < 120; i++) eng.step(1 / 30);
  assert.ok((eng.mapModState.pylonAngle || 0) > 0.5, "Solar Pylons mod must rotate laser beams during combat");
  assert.ok(eng.enemies.length >= 1, "Map should run cleanly with 4 active modifiers");
});

test("v0.5.0 All 6 Elemental / Status Reactions trigger burst combos cleanly", () => {
  const eng = new H.HordeEngine({ rng: makeRng(5005) });
  eng.selectStarterWeapon("staff");
  const st = eng.getHeroStats();

  const makeTarget = (offsetX = 120) => {
    const e = eng.spawnEnemy("orc_warrior", 1, false);
    e.hp = 5000;
    e.maxHp = 5000;
    e.x = eng.hero.x + offsetX;
    e.y = eng.hero.y;
    return e;
  };

  // 1. Kruszenie Mrozu (Chill + Crit)
  const e1 = makeTarget(110);
  e1.chillTimer = 4;
  assert.ok(eng.tryTriggerElementalReactions(e1, true, {}, st).includes("frost_shatter"));

  // 2. Rozbłysk Piekieł (Burn + Shock)
  const e2 = makeTarget(120);
  e2.burnTimer = 4;
  e2.shockTimer = 4;
  assert.ok(eng.tryTriggerElementalReactions(e2, false, {}, st).includes("hellfire_burst"));

  // 3. Kwasowy Wybuch (Poison >= 3 + Burn)
  const e3 = makeTarget(130);
  e3.poisonStacks = 3;
  e3.burnTimer = 4;
  assert.ok(eng.tryTriggerElementalReactions(e3, false, {}, st).includes("acid_detonation"));

  // 4. Otwarta Żyła (Bleed + Sunder)
  const e4 = makeTarget(140);
  e4.bleedTimer = 4;
  e4.sunderStacks = 2;
  assert.ok(eng.tryTriggerElementalReactions(e4, false, {}, st).includes("open_vein"));

  // 5. Burza Krwi (Shock + Bleed)
  const e5 = makeTarget(150);
  e5.shockTimer = 4;
  e5.bleedTimer = 4;
  assert.ok(eng.tryTriggerElementalReactions(e5, false, {}, st).includes("blood_storm"));

  // 6. Mroźne Okowy (Chill + Bleed)
  const e6 = makeTarget(160);
  e6.chillTimer = 4;
  e6.bleedTimer = 4;
  assert.ok(eng.tryTriggerElementalReactions(e6, false, {}, st).includes("frozen_chains"));
});

test("v0.5.0 Physical Mid-Map Events, Interactive Arena Props, Breakthrough Cards + Reroll, and 5 Boss Signature Patterns", () => {
  const eng = new H.HordeEngine({ rng: makeRng(5006) });
  eng.selectStarterWeapon("daggers");
  eng.gold = 300;

  // 1. Arena Props exist & explosive barrel detonates
  assert.ok(eng.arenaProps.length >= 3, `Expected 3-5 interactive arena props, got ${eng.arenaProps.length}`);
  const barrel = eng.arenaProps.find((p) => p.kind === "barrel");
  if (barrel) {
    const foe = eng.spawnEnemy("skeleton", 1, false);
    foe.x = barrel.x + 25;
    foe.y = barrel.y;
    const hpBefore = foe.hp;
    eng.detonateBarrel(barrel);
    assert.equal(barrel.active, false);
    assert.ok(foe.hp < hpBefore, "Explosive Barrel must blast nearby enemies");
  }

  // 2. Physical Mid-Map Events spawn without blocking modal
  for (const evId of ["blood_ritual", "storm_obelisk", "treasure_goblin", "twin_shrines", "executioner_contract"]) {
    eng.activeMapEvent = null;
    eng.spawnPhysicalMapEvent(evId);
    assert.equal(eng.state, "running", `Physical event ${evId} must NOT pause/block combat`);
    assert.equal(eng.activeMapEvent.id, evId);
    for (let i = 0; i < 10; i++) eng.updatePhysicalMapEvent(0.1);
  }

  // 3. v0.6.0 Seamless Level-Up (non-blocking combat flow + Skill Points banking)
  const spBefore = eng.skillPoints;
  eng.grantXp(eng.xpToNext);
  assert.equal(eng.state, "running", "v0.6.0 level-up must keep combat running without blocking modal");
  assert.equal(eng.skillPoints, spBefore + 1, "Level-up must bank +1 Skill Point");

  // 4. All 5 Bosses execute both Signature Attack Patterns cleanly
  for (let tier = 1; tier <= 5; tier++) {
    eng.startMap(tier);
    eng.spawnMapBoss();
    const boss = eng.enemies.find((e) => e.rarity === "boss");
    assert.ok(boss, `Boss must spawn for tier ${tier}`);
    eng.triggerBossSignatureAttack(boss, 0);
    eng.triggerBossSignatureAttack(boss, 1);
    assert.ok(eng.hazardZones.length > 0 || eng.enemyProjectiles.length > 0 || eng.enemies.length > 1,
      `Tier ${tier} boss signature attacks must spawn hazards, projectiles, or adds`);
  }
});

test("v0.5.0 All new Hideout, Hero Run, and 12 Prop visual assets exist & index.html preserves DOM Contract", () => {
  const root = path.resolve(__dirname, "..");
  const v5Assets = [
    "img/player/prototype/hero-run-side-sheet.png",
    "img/backgrounds/v2/hideout_main.png",
    "img/props/stash_chest.png",
    "img/props/ignis_forge.png",
    "img/props/vendor_cart.png",
    "img/props/training_dummy.png",
    "img/props/contract_board.png",
    "img/props/weapon_rack.png",
    "img/props/explosive_barrel.png",
    "img/props/stone_pillar.png",
    "img/props/haste_crystal.png",
    "img/props/treasure_goblin.png",
    "img/props/storm_obelisk.png",
    "img/props/twin_shrine.png"
  ];
  for (const rel of v5Assets) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing v0.5.0 visual asset: ${rel}`);
  }

  // Verify ALL 46 DOM Contract IDs in index.html
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const requiredIds = [
    "game-canvas", "center-overlay", "modal-backdrop", "modal-content", "danger-vignette", "hud-toast-layer",
    "hud-biome", "hud-portals", "hud-timer", "hud-level", "hud-gold", "hud-progress-fill", "hud-wave-label", "hud-dps", "hud-kills", "hud-version",
    "btn-gear", "btn-spells", "btn-maps", "btn-gamespeed", "btn-pause", "btn-mute",
    "bar-hp", "bar-hp-trail", "bar-shield", "bar-mana", "bar-xp", "txt-hp", "txt-mana", "txt-xp",
    "btn-guard", "cd-guard", "btn-life", "fill-life", "cd-life", "btn-speed", "fill-speed", "cd-speed", "hud-spell-slots",
    "sfx-sword", "sfx-block", "sfx-fire", "sfx-electric", "sfx-splash", "sfx-blood", "sfx-potion", "sfx-coins", "sfx-equip", "sfx-monster", "sfx-gameover",
    "hideout-dock"
  ];
  for (const id of requiredIds) {
    assert.ok(html.includes(`id="${id}"`), `DOM Contract broken: missing #${id} in index.html`);
  }
});


test("v0.6.0 Glowing Empowered Item Powers roll exclusively on Empowered items and execute live in combat (Frost Nova, Fire Wave, Corpse Boom)", () => {
  const empWpn = H.generateItem(2, "weapon", true, false, makeRng(101), { forcedWeaponClass: "sword", forceEmpowered: true });
  assert.equal(empWpn.isEmpowered, true, "Forced Empowered item must have isEmpowered === true");
  assert.ok(empWpn.power && empWpn.power.id && empWpn.power.bgArt, "Empowered weapon must roll a build-changing Item Power");

  const plainRare = H.generateItem(2, "weapon", true, false, makeRng(101), { forcedWeaponClass: "sword", forceEmpowered: false });
  assert.equal(plainRare.isEmpowered, false, "Non-Empowered Rare item must have isEmpowered === false");
  assert.equal(plainRare.power, null, "Non-Empowered Rare item must be a clean stat base with power === null");

  const eng = new H.HordeEngine({ rng: makeRng(202) });
  eng.selectStarterWeapon("sword");
  eng.startMap(1, true);
  eng.enemies = [];

  // Equip Frost Nova (every 3rd basic attack) + Guard Fire Wave + Corpse Explosion
  eng.equipment.weapon.power = ContentCatalog.getItemPower("frost_nova_3rd");
  eng.equipment.armor = {
    ...H.generateItem(1, "armor", true, false, makeRng(203)),
    power: ContentCatalog.getItemPower("guard_fire_wave")
  };
  eng.equipment.ring = {
    ...H.generateItem(1, "ring", true, false, makeRng(204)),
    power: ContentCatalog.getItemPower("corpse_explosion_30")
  };
  assert.equal(eng.hasItemPower("frost_nova_3rd"), true);
  assert.equal(eng.hasItemPower("guard_fire_wave"), true);
  assert.equal(eng.hasItemPower("corpse_explosion_30"), true);

  // 1. Frost Nova on 3rd basic attack emits vfx_sprite "frost_nova" & chills nearby enemy!
  const target = eng.spawnEnemy("goblin", "normal", eng.hero.x + 80, eng.hero.y);
  eng.hero.attackCount = 2;
  eng.particles = [];
  eng.performBasicAttack(target, eng.getHeroStats());
  assert.ok(eng.particles.some((p) => p.kind === "vfx_sprite" && p.vfxKey === "frost_nova"), "3rd attack must emit frost_nova VFX sprite");

  // 2. Guard Fire Wave emits vfx_sprite "fire_wave" & grants barrier!
  eng.hero.guardCd = 0;
  eng.hero.barrier = 0;
  eng.particles = [];
  eng.triggerGuard();
  assert.ok(eng.particles.some((p) => p.kind === "vfx_sprite" && p.vfxKey === "fire_wave"), "Guard with guard_fire_wave must emit fire_wave VFX sprite");
  assert.ok(eng.hero.barrier > 0, "guard_fire_wave must grant barrier");

  // 3. Corpse Explosion emits vfx_sprite "corpse_boom" and damages neighbor on death!
  const dying = eng.spawnEnemy("goblin", "normal", eng.hero.x + 120, eng.hero.y);
  const neighbor = eng.spawnEnemy("goblin", "normal", eng.hero.x + 160, eng.hero.y);
  const beforeHp = neighbor.hp;
  eng.particles = [];
  eng.handleEnemyDeath(dying, { source: "basic" }, eng.getHeroStats());
  assert.ok(eng.particles.some((p) => p.kind === "vfx_sprite" && p.vfxKey === "corpse_boom"), "corpse_explosion_30 must emit corpse_boom VFX sprite");
  assert.ok(neighbor.hp < beforeHp, "corpse_explosion_30 must damage nearby monsters on death");
});

test("v0.5.5 Clean New Adventure Reset, 3-Dummy AoE Trio Mode, and Interactive Hideout Wall Torches", () => {
  const eng = new H.HordeEngine({ rng: makeRng(303), startInHideout: true });
  eng.selectStarterWeapon("bow");
  eng.highestTier = 5;
  eng.tier = 5;
  eng.clearedTiers = { 1: true, 2: true, 3: true, 4: true };
  eng.bossTrophies = { kościotrup_boss: 2 };
  eng.stash.push(H.generateItem(3, "amulet", true, false, makeRng(304)));
  eng.gold = 999;

  // Clean full reset!
  eng.resetNewAdventure("warhammer");
  assert.equal(eng.highestTier, 1, "resetNewAdventure must reset highestTier to 1");
  assert.equal(eng.tier, 1, "resetNewAdventure must reset tier to 1");
  assert.equal(Object.keys(eng.clearedTiers).length, 0, "resetNewAdventure must clear clearedTiers");
  assert.equal(eng.stash.length, 0, "resetNewAdventure must wipe stash");
  assert.equal(Object.keys(eng.bossTrophies).length, 0, "resetNewAdventure must wipe bossTrophies");
  assert.equal(eng.equipment.weapon.weaponClass, "warhammer");
  assert.equal(eng.state, "hideout", "Clean new adventure spawns hero in Living Hideout");

  // 3-Dummy AoE Trio Mode!
  eng.setDummyMode("trio");
  assert.equal(eng.hideoutDummies.length, 3, "Trio mode must spawn 3 simultaneous Training Dummies");
  assert.equal(eng.hideoutDummy.mode, "trio");

  // Interactive clickable Hideout Wall Torches!
  assert.equal(eng.hideout.torches.length, 4);
  assert.equal(eng.hideout.torches[0].lit, true);
  eng.toggleHideoutTorch(0);
  assert.equal(eng.hideout.torches[0].lit, false, "Clicking wall torch must extinguish it");
  eng.toggleHideoutTorch(0);
  assert.equal(eng.hideout.torches[0].lit, true, "Clicking wall torch again must relight it");
});

test("v0.5.5 Advanced Pre-Map Build DPS, Gem Damage Preview, Support Scaling & Combo Scanner", () => {
  const eng = new H.HordeEngine({ rng: makeRng(505), startInHideout: true });
  eng.selectStarterWeapon("staff");

  // Give Fireball [T2] + Overcharge [T2] + Shock Effect [T1] + Multi-Proj [T2]
  const fb = eng.grantGem("skill", "fireball", true, 2);
  const ov = eng.grantGem("trigger", "trig_overcharge", true, 2);
  const sh = eng.grantGem("effect", "eff_shock", true, 1);
  const mp = eng.grantGem("delivery", "del_multi", true, 2);

  // Socket Fireball into Chain #1 and verify standalone vs supported DPS
  assert.equal(eng.socketGemUid(0, "skill", fb.uid).ok, true);
  const baseChain = eng.computeSpellChainReport(0);
  assert.ok(baseChain && !baseChain.empty, "Chain #1 must compute valid spell math");
  assert.ok(baseChain.rawHit > 0 && baseChain.critHit > baseChain.rawHit && baseChain.dpsSingle > 0, "Skill gem must compute live hit, crit & DPS");

  // Preview Overcharge support gem BEFORE socketing -> must show positive Boss DPS delta on Chain #1!
  const ovPreview = eng.computeGemDamagePreview(ov);
  assert.ok(ovPreview && ovPreview.chainImpacts.length >= 1, "Support gem preview must simulate impact on active chains");
  assert.ok(ovPreview.chainImpacts[0].deltaSingle > 0, "Overcharge must increase single-target DPS on Fireball");

  // Socket Overcharge + Shock + Multi-Proj
  assert.equal(eng.socketGemUid(0, 0, ov.uid).ok, true);
  assert.equal(eng.socketGemUid(0, 1, sh.uid).ok, true);
  assert.equal(eng.socketGemUid(0, 2, mp.uid).ok, true);
  const boostedChain = eng.computeSpellChainReport(0);
  assert.ok(boostedChain.rawHit > baseChain.rawHit, "Overcharge must boost raw hit damage");
  assert.ok(boostedChain.dpsAoe > baseChain.dpsAoe, "Multi-proj + Overcharge must boost AoE DPS");
  assert.ok(boostedChain.statuses.includes("burn") && boostedChain.statuses.includes("shock"), "Chain must track both Burn and Shock statuses");

  // Equip Frost Nova item power + crit ring so Kruszenie Mrozu + Rozbłysk Piekieł combos trigger!
  eng.equipment.armor = {
    ...H.generateItem(2, "armor", true, false, makeRng(506)),
    power: ContentCatalog.getItemPower("frost_nova_3rd")
  };
  eng.equipment.ring = {
    ...H.generateItem(2, "ring", true, false, makeRng(507)),
    stats: { crit: 12 }
  };

  const report = eng.computeBuildDpsReport(1);
  assert.ok(report.totals.dpsSingle > 0 && report.totals.dpsAoe >= report.totals.dpsSingle, "Build report must compute positive Boss & AoE DPS");
  assert.ok(report.powers.some((p) => p.id === "frost_nova_3rd" && p.dpsSingle > 0), "Equipped Item Power must show exact DPS contribution");
  assert.ok(report.activeCombos.some((c) => c.id === "hellfire_burst"), "Burn + Shock must detect Rozbłysk Piekieł reaction combo");
  assert.ok(report.activeCombos.some((c) => c.id === "frost_shatter"), "Frost Nova + Crit must detect Kruszenie Mrozu reaction combo");
  assert.ok(report.activeCombos.some((c) => c.id === "syn_staff_echo"), "Staff + active spell chain must detect Rezonans Kostura synergy");
  assert.ok(report.readiness.bossHp > 0 && report.readiness.estBossTtk > 0, "Boss readiness must estimate Boss HP and Time-to-Kill");
});

test("v0.5.5 Exhaustive 1,050-Combo Matrix (5 Weapons x 10 Skills x 21 Supports x 8 Item Powers) — Zero Dead Combos, Live VFX & Recalc", () => {
  const root = path.resolve(__dirname, "..");
  // Verify all 11 multi-frame VFX spritesheets exist on disk
  for (const [k, meta] of Object.entries(ContentCatalog.V055_ASSETS.vfx)) {
    assert.ok(fs.existsSync(path.join(root, meta.src)), `Missing V055 VFX sheet ${k}: ${meta.src}`);
  }

  const weapons = ["sword", "bow", "daggers", "warhammer", "staff"];
  const skillIds = Object.keys(H.SPELLS);
  const supportIds = Object.keys(H.RUNES);
  const powerIds = Object.keys(ContentCatalog.ITEM_POWERS || {});
  assert.equal(weapons.length, 5);
  assert.equal(skillIds.length, 14);
  assert.equal(supportIds.length, 39);
  assert.ok(powerIds.length >= 8);

  const eng = new H.HordeEngine({ rng: makeRng(777) });
  const deadCombos = [];
  let testedCombos = 0;

  // 1. Verify all 5 weapons x 10 skills x 27 supports = 1,350 combinations
  for (const wClass of weapons) {
    eng.selectStarterWeapon(wClass);
    const st = eng.getHeroStats();
    for (const skId of skillIds) {
      const baseMath = eng._computeSpellMath(skId, 1, [], st);
      assert.ok(baseMath, `Base math failed for ${wClass}/${skId}`);
      for (const supId of supportIds) {
        testedCombos++;
        const modMath = eng._computeSpellMath(skId, 1, [{ gemId: supId, tier: 1 }], st);
        assert.ok(modMath && Number.isFinite(modMath.dpsSingle) && Number.isFinite(modMath.dpsAoe),
          `Invalid/NaN math for ${wClass}/${skId}/${supId}`);
        if (skId !== "heal") {
          const changed =
            modMath.dpsSingle !== baseMath.dpsSingle ||
            modMath.dpsAoe !== baseMath.dpsAoe ||
            modMath.rawHit !== baseMath.rawHit ||
            modMath.critHit !== baseMath.critHit ||
            modMath.realCdSingle !== baseMath.realCdSingle ||
            modMath.manaCost !== baseMath.manaCost ||
            modMath.manaMul !== baseMath.manaMul ||
            modMath.deliverySummary !== baseMath.deliverySummary ||
            modMath.shieldAmt !== baseMath.shieldAmt ||
            modMath.leechPct !== baseMath.leechPct ||
            modMath.goldBonusPct !== baseMath.goldBonusPct ||
            JSON.stringify(modMath.statuses) !== JSON.stringify(baseMath.statuses);
          if (!changed) deadCombos.push(`${wClass}:${skId}+${supId}`);
        }
      }
    }
  }
  assert.equal(testedCombos, 2730, "Must test all 2,730 weapon x skill x support combinations (5 x 14 x 39)");
  assert.deepEqual(deadCombos, [], `Found dead skill+support combinations: ${deadCombos.join(", ")}`);

  // 2. Verify live combat execution & distinct animated VFX spawning across all 9 damaging skills x 8 delivery supports
  eng.selectStarterWeapon("staff");
  eng.startMap(1, true);
  const deliveryIds = ["del_single", "del_multi", "del_chain", "del_nova", "del_pierce", "del_orbit", "del_fork", "del_vortex"];
  for (const skId of skillIds) {
    if (skId === "heal") continue;
    for (const delId of deliveryIds) {
      eng.enemies = [];
      eng.projectiles = [];
      eng.orbitals = [];
      eng.skyMeteors = [];
      eng.beams = [];
      eng.lightningBolts = [];
      eng.particles = [];
      eng.hero.mana = eng.hero.maxMana;
      const e1 = eng.spawnEnemy("goblin", "normal", eng.hero.x + 120, eng.hero.y);
      eng.spawnEnemy("goblin", "normal", eng.hero.x + 180, eng.hero.y + 18);
      eng.spawnEnemy("goblin", "normal", eng.hero.x + 220, eng.hero.y - 16);
      eng.gemStash = [];
      eng.spellSlots[0] = { unlocked: true, spellId: null, skillUid: null, supportUids: [null, null, null], cd: 0, maxCd: 2, lastProcAt: -99 };
      const gSk = eng.grantGem("skill", skId, true, 1);
      const gDel = eng.grantGem("delivery", delId, true, 1);
      assert.equal(eng.socketGemUid(0, "skill", gSk.uid).ok, true);
      assert.equal(eng.socketGemUid(0, 0, gDel.uid).ok, true);
      eng.spellSlots[0].cd = 0;
      const casted = eng.tryCastSpellSlot(eng.spellSlots[0], eng.getHeroStats(), e1, { forceFreeCast: true });
      assert.equal(casted, true, `Failed live cast for ${skId} + ${delId}`);
      const spawnedVfx = eng.projectiles.length + eng.orbitals.length + eng.skyMeteors.length + eng.beams.length + eng.lightningBolts.length + eng.particles.length;
      assert.ok(spawnedVfx > 0, `No live VFX entity spawned for ${skId} + ${delId}`);

      // Specifically confirm bonus combo VFX on newly wired synergies:
      if (delId === "del_chain" && (skId === "orbit_blades" || skId === "light_beam" || skId === "blood_magic" || skId === "arcane_nova")) {
        assert.ok(eng.lightningBolts.length > 0, `${skId} + del_chain must arc visible lightningBolts`);
      }
      if (delId === "del_chain" && skId === "meteor_rain") {
        assert.ok(eng.skyMeteors.every((m) => m.chainJumps > 0), `meteor_rain + del_chain must set chainJumps on skyMeteors`);
        eng.skyMeteors[0].delay = 0.01;
        eng.updateSkyMeteors(0.05, eng.getHeroStats());
        assert.ok(eng.lightningBolts.length > 0, `meteor_rain + del_chain impact must arc lightningBolts`);
      }
      if (delId === "del_nova" && (skId === "orbit_blades" || skId === "light_beam" || skId === "blood_magic")) {
        assert.ok(eng.particles.some((p) => p.kind === "ring"), `${skId} + del_nova must unleash 360° nova ring`);
      }
      if (delId === "del_multi" && skId === "arcane_nova") {
        assert.ok(eng.projectiles.length >= 2, `arcane_nova + del_multi must launch radial echoing projectiles`);
      }
    }
  }

  // 3. Verify live DPS report recalculation across all 5 weapons & all 8 Item Powers
  const weaponDpsSnapshots = new Set();
  for (const wClass of weapons) {
    eng.selectStarterWeapon(wClass);
    const rep = eng.computeBuildDpsReport(1);
    assert.ok(rep.totals.dpsSingle > 0 && rep.totals.dpsAoe > 0);
    weaponDpsSnapshots.add(`${wClass}:${rep.weapon.dpsSingle}:${rep.weapon.dpsAoe}`);
  }
  assert.equal(weaponDpsSnapshots.size, 5, "Each of the 5 weapons must compute its own distinct live DPS profile");

  for (const pId of powerIds) {
    eng.equipment.armor = {
      ...H.generateItem(2, "armor", true, false, makeRng(808)),
      power: ContentCatalog.getItemPower(pId)
    };
    const rep = eng.computeBuildDpsReport(1);
    assert.ok(rep.powers.some((p) => p.id === pId), `Item power ${pId} must appear in live DPS report`);
  }

  // 4. Verify Expandable Post-Map Damage Attribution (sub-sources + exact equipped origins) & Longer Boom VFX
  eng.dmgLog = {};
  eng.mapTime = 20;
  eng.equipment.armor = {
    ...H.generateItem(2, "armor", true, false, makeRng(809)),
    name: "Płaszcz Denata",
    power: ContentCatalog.getItemPower("corpse_explosion_30"),
    traits: [{ id: "death_detonation", name: "Wybuch Śmierci" }]
  };
  eng.recordDamage(5000, { source: "ice_boom", element: "cold" });
  eng.recordDamage(3000, { source: "blood_boom", element: "blood" });
  eng.recordDamage(2000, { source: "death_detonation", element: "fire" });
  eng.recordDamage(1500, { source: "arena_barrel", element: "fire" });
  eng.recordDamage(4000, { source: "power_corpse_boom", element: "blood" });
  eng.recordDamage(1200, { source: "reaction_frost_shatter", element: "cold" });

  const bd = eng.getDamageBreakdown();
  const expRow = bd.rows.find((r) => r.key === "chain_explosions");
  assert.ok(expRow && expRow.children.length === 4, "Explosions group must break down into all 4 sub-causes");
  assert.ok(expRow.children.some((c) => c.key === "ice_boom" && c.origin.includes("Wybuch Lodu")), "ice_boom must explain Gem source");
  assert.ok(expRow.children.some((c) => c.key === "death_detonation" && c.origin.includes("Płaszcz Denata")), "death_detonation must name equipped armor");
  assert.ok(expRow.children.some((c) => c.key === "arena_barrel" && c.origin.includes("Beczka Prochu")), "arena_barrel must explain Arena Barrel");
  const corpRow = bd.rows.find((r) => r.key === "power_corpse_boom");
  assert.ok(corpRow && corpRow.origin.includes("Płaszcz Denata"), "Item Power row must attribute exact equipped item name");

  // Longer, punchier explosions (>= 0.78s)
  eng.particles = [];
  eng.spawnVfxSprite("corpse_boom", 500, 300, { radius: 165, life: 0.44 });
  assert.ok(eng.particles[0].life >= 0.80, "Explosion VFX must linger >= 0.80s so players clearly see the boom");
});

// ============================================================================
// v0.6.0 TESTS: LV 1-50 ARPG PROGRESSION, mLvl SCALING, iLvl/reqLevel,
//               GLOWING EMPOWERED ITEMS, 10-ITEM VENDOR [R] & BOUNTY BOARD
// ============================================================================

test("v0.6.0 Lv 1-50 progression caps at Lv 50, scales mLvl smoothly, and enforces iLvl/reqLevel on equip", () => {
  const eng = new H.HordeEngine({ rng: makeRng(6001) });
  eng.selectStarterWeapon("sword");

  // 1. v0.7.1 mLvl scaling: decoupled from difficulty (Map 1=1, Map 2=5, Map 3=10, ...), scales strictly by Tier!
  assert.equal(H.getMapMonsterLevel(1, "normal"), 1);
  assert.equal(H.getMapMonsterLevel(1, "hard"), 1);
  assert.equal(H.getMapMonsterLevel(1, "nightmare"), 1);
  assert.equal(H.getMapMonsterLevel(2, "normal"), 5);
  assert.equal(H.getMapMonsterLevel(3, "nightmare"), 10);
  assert.ok(H.getMapMonsterLevel(5, "normal") > H.getMapMonsterLevel(2, "normal"));

  // 2. High-tier item reqLevel must block equip at Lv 1 with clear Polish error
  const hiArmor = H.generateItem(4, "armor", true, false, makeRng(6002), { forceEmpowered: true });
  assert.ok(hiArmor.itemLevel >= 10, `Expected high iLvl on T4 item, got ${hiArmor.itemLevel}`);
  assert.ok(hiArmor.reqLevel > 1, `Expected reqLevel > 1 on T4 item, got ${hiArmor.reqLevel}`);
  assert.equal(hiArmor.isEmpowered, true);
  assert.ok(hiArmor.maxForgeTier >= 3 && hiArmor.forgeTier === 0, "Empowered item must carry Ignis Forge metadata");
  eng.backpack.push(hiArmor);
  assert.equal(eng.equipItemById(hiArmor.id), false, "Lv 1 hero must NOT be able to equip high reqLevel item");
  assert.ok(eng.lastEquipError && eng.lastEquipError.includes("poziom"), `Expected Polish reqLevel error, got: ${eng.lastEquipError}`);

  // 3. Level up smoothly all the way to Lv 50 cap
  while (eng.level < H.MAX_PLAYER_LEVEL) {
    eng.grantXp(eng.xpToNext);
  }
  assert.equal(eng.level, 50);
  assert.equal(eng.skillPoints, 49, "Lv 50 hero must have 49 banked Skill Points");
  assert.equal(eng.spellSlots.every((s) => s.unlocked), true, "All 4 PoE Spell Chains must be unlocked by Lv 25+");
  eng.grantXp(999999);
  assert.equal(eng.level, 50, "Level must stay capped at MAX_PLAYER_LEVEL = 50");

  // 4. Now Lv 50 hero equips hiArmor cleanly!
  assert.equal(eng.equipItemById(hiArmor.id), true, "Lv 50 hero must be able to equip T4 item");
  assert.equal(eng.equipment.armor.id, hiArmor.id);
});

test("v0.6.0 Glowing Empowered Items drop with radiant SFX/event and stay exclusive (~12-22% natural rate)", () => {
  const eng = new H.HordeEngine({ rng: makeRng(6010) });
  eng.selectStarterWeapon("bow");
  let empEvent = null;
  const sounds = [];
  eng.on("empowered_dropped", (ev) => { empEvent = ev; });
  const origPlay = eng.playSound.bind(eng);
  eng.playSound = (name, meta) => { sounds.push(name); return origPlay(name, meta); };

  const empItem = H.generateItem(2, "weapon", true, false, makeRng(6011), { forcedWeaponClass: "bow", forceEmpowered: true });
  eng.spawnItemDrop(600, 600, true, false, 0, empItem);
  assert.ok(empEvent && empEvent.item.id === empItem.id, "Empowered drop must emit empowered_dropped event");
  assert.ok(sounds.includes("empowered_drop"), "Empowered drop must trigger celestial empowered_drop SFX");

  // Natural drop exclusivity: 400 >=Rare items -> ~8-16% Empowered, non-Empowered have power === null
  const rng = makeRng(6012);
  let empoweredCount = 0;
  for (let i = 0; i < 400; i++) {
    const it = H.generateItem(2, "weapon", true, false, rng, { forcedWeaponClass: "sword", minRare: true });
    if (it.isEmpowered) {
      empoweredCount++;
      assert.ok(it.power || it.trait, "Empowered item must carry a power or trait");
    } else if (!it.isUnique) {
      assert.equal(it.power, null, "Non-Empowered item must NEVER carry a build-changing Item Power");
    }
  }
  assert.ok(empoweredCount >= 20 && empoweredCount <= 80, `Expected rare Empowered drop rate (~9.5% on Rare+), got ${empoweredCount}/400`);
});

test("v0.6.0 Vendor Zdzisław stocks 10 gear items + 2 Gems, escalates [R] refresh cost, resets after map clear, and Bounty Board assets exist", () => {
  const root = path.resolve(__dirname, "..");
  const eng = new H.HordeEngine({ rng: makeRng(6020), startInHideout: true });
  eng.selectStarterWeapon("staff");
  eng.gold = 2000;

  // 1. Vendor stock: 10 gear items + 1 Gem below Lv 25 (2 Gems at Lv 25+)
  const gearOffers = eng.vendorStock.filter((o) => o.kind === "item");
  const gemOffers = eng.vendorStock.filter((o) => o.kind === "gem");
  assert.equal(gearOffers.length, 10, "Vendor Zdzisław must stock exactly 10 gear items (2x5 grid)");
  assert.equal(gemOffers.length, 1, "Vendor Zdzisław must stock 1 Gem below Lv 25");
  for (const o of gearOffers) {
    assert.ok(o.item.itemLevel >= 1 && o.item.reqLevel >= 1, "Every Vendor item must carry iLvl and reqLevel");
  }
  eng.level = 25;
  eng.refreshVendorStock(false);
  assert.equal(eng.vendorStock.filter((o) => o.kind === "gem").length, 2, "Vendor Zdzisław must stock 2 Gems at Lv 25+");
  eng.level = 1;
  eng.vendorRerolls = 0;
  eng.refreshVendorStock(false);

  // 2. Escalating refresh cost on [R] paid reroll
  const cost0 = eng.getVendorRefreshCost();
  assert.ok(cost0 > 0);
  const r1 = eng.refreshVendorStock(true);
  assert.equal(r1.ok, true);
  assert.equal(eng.vendorStock.filter((o) => o.kind === "item").length, 10);
  const cost1 = eng.getVendorRefreshCost();
  assert.ok(cost1 > cost0, `Refresh cost must escalate after reroll (${cost0} -> ${cost1})`);

  // 3. Free refresh (post-map clear) resets reroll counter back to base cost
  eng.refreshVendorStock(false);
  assert.equal(eng.vendorSessionRerolls, 0);
  assert.equal(eng.getVendorRefreshCost(), cost0, "Free post-map refresh must reset refresh cost");

  // 4. v0.8.0 Doubled Gamble cost (~260g on T1 Normal, min 200g)
  const gambleCost = eng.getVendorGambleCost();
  assert.ok(gambleCost >= 200 && gambleCost <= 320, `Expected v0.8.0 doubled T1 gamble cost ~260g, got ${gambleCost}`);
  const gRes = eng.gambleVendorSlot("ring");
  assert.equal(gRes.ok, true);
  assert.equal(gRes.item.slot, "ring");

  // 5. Bounty Board v0.6.0 visual assets & Boss Trophies spritesheet exist on disk
  assert.ok(fs.existsSync(path.join(root, "img/props/v3/boss_trophies_sheet.png")), "Missing boss_trophies_sheet.png");
  const contracts = ContentCatalog.BOUNTY_CONTRACTS || [];
  assert.ok(contracts.length >= 6, "Must have rich v0.6.0 Bounty Contracts");
  for (const c of contracts) {
    assert.ok(c.artIcon && fs.existsSync(path.join(root, c.artIcon)), `Missing contract artIcon: ${c.artIcon}`);
    assert.ok(c.badge && c.badge.length > 0, `Contract ${c.id} missing badge`);
    assert.ok(c.richDesc && c.richDesc.includes("bkw"), `Contract ${c.id} must have colored .bkw richDesc`);
    assert.ok(c.reward && (c.reward.gold || c.reward.gems || c.reward.empowered), `Contract ${c.id} missing structured reward`);
  }
});

test("v0.6.0 Starter weapons apply ZERO unsolicited statuses or reactions — effects only trigger from explicit skills, powers, traits, or Warhammer's 3rd-hit passive", () => {
  // 1. Clean starter Sword, Staff, Bow, Daggers must NEVER apply Chill, Bleed, Shock, Burn, Poison, Sunder, Stun, or Reactions!
  for (const cls of ["sword", "staff", "bow", "daggers"]) {
    const eng = new H.HordeEngine({ rng: makeRng(6050 + cls.length) });
    eng.selectStarterWeapon(cls);
    eng.startMap(1, false);
    eng.enemies = [];
    let reactionsFired = 0;
    eng.on("elemental_reaction", () => { reactionsFired++; });

    const dummy = eng.spawnEnemy("basalt_golem", "normal", eng.hero.x + 95, eng.hero.y);
    dummy.hp = 999999;
    dummy.maxHp = 999999;
    dummy.speed = 0;
    dummy.dmg = 0;

    const st = eng.getHeroStats();
    for (let i = 0; i < 20; i++) {
      eng.performBasicAttack(dummy, st);
      for (let t = 0; t < 6; t++) eng.updateProjectiles(1 / 30, st);
    }

    assert.equal(dummy.chillTimer || 0, 0, `${cls} starter must NOT apply Chill`);
    assert.equal(dummy.bleedStacks || 0, 0, `${cls} starter must NOT apply Bleed`);
    assert.equal(dummy.shockTimer || 0, 0, `${cls} starter must NOT apply Shock`);
    assert.equal(dummy.burnTimer || 0, 0, `${cls} starter must NOT apply Burn`);
    assert.equal(dummy.poisonStacks || 0, 0, `${cls} starter must NOT apply Poison`);
    assert.equal(dummy.sunderStacks || 0, 0, `${cls} starter must NOT apply Sunder`);
    assert.equal(dummy.stunTimer || 0, 0, `${cls} starter must NOT apply Stun`);
    assert.equal(reactionsFired, 0, `${cls} starter with 0 gems/powers must trigger 0 Elemental Reactions`);

    // DPS Report must match live combat 1:1 (zero phantom statuses/reactions!)
    const rep = eng.computeBuildDpsReport(1);
    assert.equal(rep.activeStatuses.length, 0, `${cls} starter DPS report must show 0 active statuses, got ${rep.activeStatuses.map((s) => s.id)}`);
    assert.equal(rep.activeCombos.filter((c) => c.category === "Reakcja Żywiołów").length, 0, `${cls} starter must show 0 active Elemental Reactions`);
  }

  // 2. Warhammer: swings 1 & 2 apply ZERO Sunder/Stun; ONLY swing #3 (co 3. cios) or charged Pęd Kolosa triggers Sunder + Stun!
  const whEng = new H.HordeEngine({ rng: makeRng(6060) });
  whEng.selectStarterWeapon("warhammer");
  whEng.startMap(1, false);
  whEng.enemies = [];
  const whDummy = whEng.spawnEnemy("basalt_golem", "normal", whEng.hero.x + 80, whEng.hero.y);
  whDummy.hp = 999999;
  whDummy.maxHp = 999999;
  const whSt = whEng.getHeroStats();

  whEng.performBasicAttack(whDummy, whSt); // Swing 1
  whEng.performBasicAttack(whDummy, whSt); // Swing 2
  assert.equal(whDummy.sunderStacks || 0, 0, "Warhammer swings 1-2 must NOT apply Sunder");
  assert.equal(whDummy.stunTimer || 0, 0, "Warhammer swings 1-2 must NOT apply Stun");

  whEng.performBasicAttack(whDummy, whSt); // Swing 3 (Pęd Kolosa slam!)
  assert.ok((whDummy.sunderStacks || 0) >= 1, "Warhammer 3rd swing must apply Sunder");
  assert.ok((whDummy.stunTimer || 0) > 0, "Warhammer 3rd swing must apply Stun");
  assert.equal(whDummy.chillTimer || 0, 0, "Warhammer must NOT apply Chill");
  assert.equal(whDummy.bleedStacks || 0, 0, "Warhammer must NOT apply Bleed");
  assert.equal(whDummy.shockTimer || 0, 0, "Warhammer must NOT apply Shock");

  // 3. Explicit Item Power (frost_nova_3rd) on Bow DOES apply Chill on 3rd hit and enables Kruszenie Mrozu!
  const bowEng = new H.HordeEngine({ rng: makeRng(6070) });
  bowEng.selectStarterWeapon("bow");
  bowEng.startMap(1, false);
  bowEng.enemies = [];
  bowEng.equipment.weapon.power = ContentCatalog.getItemPower("frost_nova_3rd");
  const bowDummy = bowEng.spawnEnemy("basalt_golem", "normal", bowEng.hero.x + 90, bowEng.hero.y);
  bowDummy.hp = 999999;
  bowDummy.maxHp = 999999;
  const bowSt = bowEng.getHeroStats();
  bowEng.hero.attackCount = 2;
  bowEng.performBasicAttack(bowDummy, bowSt);
  assert.ok((bowDummy.chillTimer || 0) > 0, "Bow WITH frost_nova_3rd Item Power must apply Chill on 3rd hit");
});

test("v0.6.1 Skill Gem Fusion up to T5 unlocks unique evolving perks for all 10 Skill Gems live in combat", () => {
  assert.equal(H.MAX_GEM_TIER, 5);
  const allSpellIds = Object.keys(H.SPELLS);
  assert.equal(allSpellIds.length, 14);
  for (const sid of allSpellIds) {
    const perks = H.SKILL_TIER_PERKS[sid];
    assert.ok(Array.isArray(perks) && perks.length === 4, `Spell ${sid} must define 4 T2-T5 evolution perks`);
    assert.deepEqual(perks.map((p) => p.tier), [2, 3, 4, 5], `Spell ${sid} perks must cover tiers 2, 3, 4, 5`);
  }

  // Fuse meteor_rain all the way from T1 -> T2 -> T3 -> T4 -> T5 and confirm T6 is rejected!
  const eng = new H.HordeEngine({ rng: makeRng(6101) });
  eng.selectStarterWeapon("staff");
  eng.startMap(1, false);
  eng.enemies = [];
  const target = eng.spawnEnemy("basalt_golem", "normal", eng.hero.x + 120, eng.hero.y);
  target.hp = 999999; target.maxHp = 999999;

  let base = eng.grantGem("skill", "meteor_rain", false, 1);
  for (let nextTier = 2; nextTier <= 5; nextTier++) {
    eng.grantGem("skill", "meteor_rain", false, nextTier - 1);
    const res = eng.fuseDuplicateGems(base.uid);
    assert.equal(res.ok, true, `Must fuse meteor_rain to T${nextTier}`);
    assert.equal(res.gem.tier, nextTier);
  }
  // Duplicate T5 must NOT fuse to T6
  eng.grantGem("skill", "meteor_rain", false, 5);
  const resT6 = eng.fuseDuplicateGems(base.uid);
  assert.equal(resT6.ok, false, "Fusion beyond T5 must be rejected");
  const fusedGem = eng.getGemByUid(base.uid);
  assert.equal(fusedGem.tier, 5, "Base gem in stash must be at T5 after 4 fusions");

  // Live T5 Meteor Rain: Apocalypse Giant Meteor + T3 Fire Craters!
  eng.socketGemUid(0, "skill", base.uid);
  eng.spellSlots[0].cd = 0;
  eng.hero.mana = eng.hero.maxMana;
  eng.skyMeteors = [];
  eng.poisonClouds = [];
  eng.tryCastSpellSlot(eng.spellSlots[0], eng.getHeroStats(), target, {});
  assert.ok(eng.skyMeteors.length >= 10, `T5 Meteor Rain should spawn >= 10 meteors, got ${eng.skyMeteors.length}`);
  assert.ok(eng.skyMeteors.some((m) => m.isApocalypse), "T5 Meteor Rain must include Giant Apocalypse Meteor");
  assert.ok(eng.skyMeteors.every((m) => m.leaveFireCrater), "T3+ Meteor Rain meteors must leave fire craters");
  for (let i = 0; i < 120; i++) eng.updateSkyMeteors(0.05, eng.getHeroStats());
  assert.ok(eng.poisonClouds.some((c) => c.element === "fire"), "T3+ Meteor impacts must spawn burning fire craters");

  // Live T5 Fireball: 3 fireballs + shrapnel flag + Fire Wave!
  const fb5 = eng.grantGem("skill", "fireball", false, 5);
  eng.socketGemUid(0, "skill", fb5.uid);
  eng.spellSlots[0].cd = 0;
  eng.hero.mana = eng.hero.maxMana;
  eng.projectiles = [];
  eng.tryCastSpellSlot(eng.spellSlots[0], eng.getHeroStats(), target, {});
  const fbProjCount = eng.projectiles.filter((p) => p.spellId === "fireball").length;
  assert.ok(fbProjCount === 3 || fbProjCount === 6, `T5 Fireball must launch 3 fireballs (or 6 on Staff Echo), got ${fbProjCount}`);
  assert.ok(eng.projectiles.some((p) => p.fireShrapnel), "T4+ Fireball must enable fireShrapnel");

  // Live T3 Arcane Nova: Echo Tajemne aftershock + full 3 Sunder stacks!
  const an5 = eng.grantGem("skill", "arcane_nova", false, 5);
  eng.socketGemUid(0, "skill", an5.uid);
  eng.spellSlots[0].cd = 0;
  eng.hero.mana = eng.hero.maxMana;
  eng.aftershocks = [];
  eng.projectiles = [];
  eng.tryCastSpellSlot(eng.spellSlots[0], eng.getHeroStats(), target, {});
  assert.ok(eng.aftershocks.some((a) => a.vfxKey === "arcane_nova"), "T3+ Arcane Nova must schedule Echo Tajemne aftershock");
  assert.ok(eng.projectiles.length >= 8, "T5 Arcane Nova must fire 8 radial arcane orbs");
  const hpBeforeEcho = target.hp;
  eng.updateAftershocks(0.45, eng.getHeroStats());
  assert.ok(target.hp < hpBeforeEcho, "Echo Tajemne aftershock must detonate and damage target");

  // Live T5 Heal: Święta Aegis 220px wave + full barrier!
  const heal5 = eng.grantGem("skill", "heal", false, 5);
  eng.socketGemUid(0, "skill", heal5.uid);
  eng.spellSlots[0].cd = 0;
  eng.hero.mana = eng.hero.maxMana;
  const hpBefore = target.hp;
  eng.tryCastSpellSlot(eng.spellSlots[0], eng.getHeroStats(), target, {});
  assert.ok(target.hp < hpBefore, "T5 Heal (Święta Aegis) must damage nearby enemies with Holy Wave");
  assert.ok(eng.hero.speedBuff >= 2.5, "T4+ Heal must grant speed boost");
});

test("v0.6.1 Strict Vendor Zdzisław: always matches player level, ZERO Legendaries, 5x rarer Epics & Empowered, expensive Skill Gems, auto-refresh on level-up", () => {
  const eng = new H.HordeEngine({ rng: makeRng(6102) });
  eng.level = 12;
  eng.highestTier = 4;
  eng.gold = 9999999;

  let totalItems = 0;
  let legendaryCount = 0;
  let epicCount = 0;
  let empoweredCount = 0;
  let skillGemPriceMin = Infinity;

  for (let r = 0; r < 100; r++) {
    eng.vendorSessionRerolls = 0;
    eng.refreshVendorStock(false);
    const items = eng.vendorStock.filter((o) => o.kind === "item");
    const gems = eng.vendorStock.filter((o) => o.kind === "gem");
    assert.equal(items.length, 10, "Vendor must always stock 10 gear items");
    assert.equal(gems.length, 1, "Vendor must stock 1 Gem below Lv 25");
    if (gems[0].gemKind === "skill") {
      skillGemPriceMin = Math.min(skillGemPriceMin, gems[0].price);
    }

    for (const o of items) {
      totalItems++;
      assert.equal(o.item.itemLevel, 12, `Vendor item iLvl must strictly equal refLvl 12, got ${o.item.itemLevel}`);
      assert.equal(o.item.reqLevel, 10, `Vendor item reqLevel must equal floor(12*0.86)=10, got ${o.item.reqLevel}`);
      if (o.item.rarityKey === "legendary") legendaryCount++;
      if (o.item.rarityKey === "epic") epicCount++;
      if (o.item.isEmpowered) empoweredCount++;
    }
  }

  assert.equal(legendaryCount, 0, `Vendor MUST have 0 Legendaries across 1,000 items, got ${legendaryCount}`);
  assert.ok(epicCount / totalItems < 0.12, `Vendor Epics must stay controlled (<12% after v0.9.6 Epic boost), got ${(epicCount / totalItems * 100).toFixed(2)}%`);
  assert.ok(empoweredCount / totalItems < 0.05, `Vendor Empowered items must be rare (<5%), got ${(empoweredCount / totalItems * 100).toFixed(2)}%`);
  assert.ok(skillGemPriceMin >= 450, `Skill Gem at Lv 12 must be Epic-priced (>=450g), got ${skillGemPriceMin}g`);

  // At Lv 25+, Vendor unlocks 2 Gem slots (Skill + Support)
  eng.level = 25;
  eng.refreshVendorStock(false);
  const lv25Gems = eng.vendorStock.filter((o) => o.kind === "gem");
  assert.equal(lv25Gems.length, 2, "Vendor at Lv 25+ must stock 2 Gems");
  assert.equal(lv25Gems[0].gemKind, "skill");
  assert.notEqual(lv25Gems[1].gemKind, "skill");
  eng.level = 12;
  eng.refreshVendorStock(false);

  // Gamble enforces player level, 0 Uniques, and rare 0.60% Legendaries
  let gambleUniques = 0;
  let gambleLegendaries = 0;
  for (let g = 0; g < 80; g++) {
    const res = eng.gambleVendorSlot("weapon");
    assert.equal(res.ok, true);
    assert.equal(res.item.itemLevel, 12);
    assert.equal(res.item.reqLevel, 10);
    if (res.item.rarityKey === "unique") gambleUniques++;
    if (res.item.rarityKey === "legendary") gambleLegendaries++;
  }
  assert.equal(gambleUniques, 0, "Vendor Gamble must produce 0 Uniques");
  assert.ok(gambleLegendaries <= 5, `80 Gambles at 0.60% base rate should yield few/no Legendaries, got ${gambleLegendaries}`);

  // Level-up immediately updates Vendor stock to match new player level (13)!
  eng.grantXp(eng.xpToNext + 50);
  assert.equal(eng.level, 13);
  const postLvlItems = eng.vendorStock.filter((o) => o.kind === "item");
  assert.ok(postLvlItems.every((o) => o.item.itemLevel === 13 && o.item.reqLevel === 11), "Leveling up must immediately sync Vendor items to Lv 13");
});

test("v0.6.1 Economy & Balance: >=80% Gem drop reduction, Nightmare gold normalized, and rebalanced Reaction CDs / Support soft-cap", () => {
  // 1. Measure ongoing Gem drop rate across 500 Rare kills (after first-drop pity is already spent)
  const eng = new H.HordeEngine({ rng: makeRng(6103) });
  eng.selectStarterWeapon("sword");
  eng.startMap(1, false);
  eng._firstSkillDropped = true;
  eng._firstSupportDropped = true;
  eng.mapKills = 200;

  let gemsDropped = 0;
  let goldNormal = 0;
  for (let i = 0; i < 500; i++) {
    eng.lootDrops = [];
    const e = { x: 500, y: 500, rarity: "rare", name: "Czempion", key: "crypt_guard" };
    eng.rollLoot(e, {});
    for (const d of eng.lootDrops) {
      if (d.kind === "rune") gemsDropped++;
      if (d.kind === "gold") goldNormal += d.amount || 0;
    }
  }
  assert.ok(gemsDropped < 42, `Ongoing Rare gem drops across 500 kills must reflect >=80% cut (<42), got ${gemsDropped}`);

  // 2. Compare Nightmare vs Normal Gold on T1 (Nightmare must be bounded, not runaway 2x+!)
  const engNm = new H.HordeEngine({ rng: makeRng(6103) });
  engNm.selectStarterWeapon("sword");
  engNm.setDifficulty("nightmare");
  engNm.startMap(1, false);
  engNm._firstSkillDropped = true;
  engNm._firstSupportDropped = true;
  engNm.mapKills = 200;
  let goldNm = 0;
  for (let i = 0; i < 500; i++) {
    engNm.lootDrops = [];
    const e = { x: 500, y: 500, rarity: "rare", name: "Czempion", key: "crypt_guard" };
    engNm.rollLoot(e, {});
    for (const d of engNm.lootDrops) {
      if (d.kind === "gold") goldNm += d.amount || 0;
    }
  }
  const nmRatio = goldNm / Math.max(1, goldNormal);
  assert.ok(nmRatio > 1.1 && nmRatio < 1.75, `Nightmare gold ratio vs Normal must be controlled (1.1x-1.75x), got ${nmRatio.toFixed(2)}x`);

  // 3. v0.9.6 Rebalanced frost_shatter CD (4.2s), 30% timer trim (non-sabotaging) & no infinite neighbor chill re-application
  const eA = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  const eB = eng.spawnEnemy("basalt_golem", "normal", 660, 600);
  eA.hp = 99999; eA.maxHp = 99999; eA.chillTimer = 3.0;
  eB.hp = 99999; eB.maxHp = 99999; eB.chillTimer = 0;
  eng.time = 10.0;
  const r1 = eng.tryTriggerElementalReactions(eA, true, {}, eng.getHeroStats());
  assert.ok(r1.includes("frost_shatter"));
  assert.ok(eA.chillTimer > 0 && Math.abs(eA.chillTimer - 2.1) < 0.05, `v0.9.6 frost_shatter must shorten Chill by 30% (~2.1s), got ${eA.chillTimer}`);
  assert.equal(eB.chillTimer, 0, "frost_shatter must NOT re-apply Chill to neighbors (prevents infinite chain)");
  eA.chillTimer = 3.0; // Re-apply Chill to test per-reaction CD
  eng.time = 13.0; // +3.0s (< 4.2s CD!)
  const r2 = eng.tryTriggerElementalReactions(eA, true, {}, eng.getHeroStats());
  assert.ok(!r2.includes("frost_shatter"), "frost_shatter must stay on 4.2s cooldown at +3.0s");
  eng.time = 14.3; // +4.3s (>= 4.2s CD)
  const r3 = eng.tryTriggerElementalReactions(eA, true, {}, eng.getHeroStats());
  assert.ok(r3.includes("frost_shatter"), "frost_shatter should fire again after 4.2s CD with re-applied Chill");
});

test("v0.7.1 Uncapped Atlas 1..25+, decoupled getMapMonsterLevel (1,5,10,15...), and Atlas Seals ([5,10,15,20,25]) bonuses", () => {
  assert.equal(H.getMapMonsterLevel(1, "normal"), 1);
  assert.equal(H.getMapMonsterLevel(2, "normal"), 5);
  assert.equal(H.getMapMonsterLevel(11, "normal"), 50);
  assert.equal(H.getMapMonsterLevel(25, "nightmare"), 120);
  assert.equal(H.getMapMonsterLevel(25, "normal"), 120);
  assert.ok(H.getMapMonsterLevel(26, "normal") > H.getMapMonsterLevel(25, "normal"), "Atlas 26+ must continue scaling mLvl uncapped");

  const eng = new H.HordeEngine({ rng: makeRng(7001), startInHideout: true });
  eng.selectStarterWeapon("sword");
  assert.equal(eng.getAtlasSealsCount(), 0);
  eng.clearedTiers = { 5: true, 10: true, 15: true };
  assert.equal(eng.getAtlasSealsCount(), 3);
  const b3 = eng.getAtlasSealBonuses();
  assert.equal(b3.count, 3);
  assert.ok(Math.abs(b3.gemBonus - 0.15) < 1e-9);
  assert.ok(Math.abs(b3.empoweredBonus - 0.12) < 1e-9);

  eng.clearedTiers[20] = true;
  eng.clearedTiers[25] = true;
  assert.equal(eng.getAtlasSealsCount(), 5);
  const totals = eng.getMapTotals();
  assert.ok(totals.sealEmpoweredBonus >= 0.20, "Map totals must expose Atlas Seal empowered drop bonus");

  // Completing T25 boss + Exit Portal unlocks T26 uncapped!
  eng.tier = 25;
  eng.highestTier = 25;
  eng.startMap(25, false);
  eng.handleBossDefeated({ x: 600, y: 600, rarity: "boss", name: "Boss T25", key: "skeleton_king" });
  eng.confirmExitPortal();
  assert.equal(eng.highestTier, 26, "Clearing Tier 25 must unlock Tier 26 uncapped");
});

test("v0.7.1 Flattened XP curve 5200 + lvl*950 + round(lvl^1.92*46) & DIFFICULTIES.xpMul (1.0/1.35/1.80)", () => {
  assert.equal(H.DIFFICULTIES.normal.xpMul, 1.0);
  assert.equal(H.DIFFICULTIES.hard.xpMul, 1.35);
  assert.equal(H.DIFFICULTIES.nightmare.xpMul, 1.80);
  for (const lvl of [1, 5, 10, 25, 49]) {
    const expected = Math.round(5200 + lvl * 950 + Math.pow(lvl, 1.92) * 46);
    assert.equal(H.getXpToNextLevel(lvl), expected, `XP curve mismatch at Lv ${lvl}`);
  }
  assert.equal(H.getXpToNextLevel(50), 0);

  const eng = new H.HordeEngine({ rng: makeRng(7002) });
  eng.selectStarterWeapon("bow");
  eng.level = 1;
  eng.xp = 0;
  eng.xpToNext = H.getXpToNextLevel(1);
  assert.equal(eng.xpToNext, Math.round(5200 + 950 + 46));
  eng.startMap(1, false);
  const mobT1 = eng.spawnEnemy("skeleton_grunt", "normal", 600, 600);
  eng.startMap(4, false);
  const mobT4 = eng.spawnEnemy("skeleton_grunt", "normal", 620, 600);
  assert.ok(mobT4.xp > mobT1.xp, `Expected T4 mob XP (${mobT4.xp}) > T1 mob XP (${mobT1.xp})`);
  // Exact getGemDropMLvlMul checkpoints (1, 25, 50, 75, 100)
  assert.ok(Math.abs(H.getGemDropMLvlMul(1) - 0.34) < 1e-6);
  assert.ok(Math.abs(H.getGemDropMLvlMul(25) - 0.42) < 1e-6);
  assert.ok(Math.abs(H.getGemDropMLvlMul(50) - 1.00) < 1e-6);
  assert.ok(Math.abs(H.getGemDropMLvlMul(75) - 1.18) < 1e-6);
  assert.ok(Math.abs(H.getGemDropMLvlMul(100) - 1.35) < 1e-6);
});

test("v0.7.0 Orbit Blades & del_orbit rework: Refresh-on-Recast + Impuls Odnowienia, global cap 12, shared per-slot ICD runtime & high-CDR DPS report sync", () => {
  const eng = new H.HordeEngine({ rng: makeRng(7003) });
  eng.selectStarterWeapon("staff");
  eng.startMap(1, false);
  const orbGem = eng.grantGem("skill", "orbit_blades", false, 3);
  eng.socketGemUid(0, "skill", orbGem.uid);
  const st = eng.getHeroStats();
  const target = eng.spawnEnemy("basalt_golem", "normal", eng.hero.x + 80, eng.hero.y);
  target.hp = 999999; target.maxHp = 999999;

  // Cast #1 spawns blades for slot 0
  eng.spellSlots[0].cd = 0;
  eng.hero.mana = eng.hero.maxMana;
  eng.orbitals = [];
  eng.tryCastSpellSlot(eng.spellSlots[0], st, target, { isEcho: true });
  const countAfterFirst = eng.orbitals.filter((o) => o.ownerSlotId === "slot_0").length;
  assert.ok(countAfterFirst >= 3 && countAfterFirst <= 6, `First orbit_blades cast should spawn 3..6 blades, got ${countAfterFirst}`);

  // Cast #2 (recast) replaces/refreshes slot_0 orbitals instead of stacking duplicates infinitely
  eng.spellSlots[0].cd = 0;
  eng.hero.mana = eng.hero.maxMana;
  const hpBeforePulse = target.hp;
  eng.tryCastSpellSlot(eng.spellSlots[0], st, target, { isEcho: true });
  const countAfterSecond = eng.orbitals.filter((o) => o.ownerSlotId === "slot_0").length;
  assert.equal(countAfterSecond, countAfterFirst, "Recasting orbit_blades must refresh existing slot blades without multiplying count");
  assert.ok(target.hp < hpBeforePulse, "Recasting orbit_blades while active must deal Impuls Odnowienia damage");

  // Runtime updateOrbitals() test: shared per-slot orbitSlotHitCd blocks simultaneous multi-orb hits within 0.22s ICD window
  eng.enemies = [target];
  eng.orbitSlotHitCd = new Map();
  eng.time = 10.0;
  const orbRadius = 100;
  eng.orbitals = [
    { ownerSlotId: "slot_0", slotIdx: 0, spellId: "orbit_blades", isBlade: true, hitIcd: 0.22, life: 3.0, angle: 0, angularSpeed: 0, radius: orbRadius, dmg: 100, opts: { allowCrit: false } },
    { ownerSlotId: "slot_0", slotIdx: 0, spellId: "orbit_blades", isBlade: true, hitIcd: 0.22, life: 3.0, angle: 0, angularSpeed: 0, radius: orbRadius, dmg: 100, opts: { allowCrit: false } },
    { ownerSlotId: "slot_0", slotIdx: 0, spellId: "orbit_blades", isBlade: true, hitIcd: 0.22, life: 3.0, angle: 0, angularSpeed: 0, radius: orbRadius, dmg: 100, opts: { allowCrit: false } }
  ];
  target.x = eng.hero.x + orbRadius;
  target.y = eng.hero.y - 34 + target.size * 0.35;
  const hpPreIcd = target.hp;
  eng.updateOrbitals(0.016, st);
  const dmg1 = hpPreIcd - target.hp;
  assert.ok(dmg1 > 0 && dmg1 <= 105, `3 overlapping slot_0 orbs must only deal 1 hit per ICD tick, got ${dmg1}`);
  // Advance 0.10s (still inside 0.22s ICD) -> 0 damage
  eng.time = 10.10;
  const hpMidIcd = target.hp;
  eng.updateOrbitals(0.016, st);
  assert.equal(target.hp, hpMidIcd, "Shared slot ICD must block hits at +0.10s (< 0.22s)");
  // Advance past 0.22s (+0.23s) -> allows 1 more hit
  eng.time = 10.23;
  eng.updateOrbitals(0.016, st);
  assert.ok(target.hp < hpMidIcd, "Shared slot ICD must allow next hit after 0.22s");

  // Verify global cap <= 12 even with del_orbit across multiple slots
  const delOrbit = eng.grantGem("delivery", "del_orbit", false, 2);
  const fb = eng.grantGem("skill", "fireball", false, 2);
  eng.spellSlots[1].unlocked = true;
  eng.socketGemUid(1, "skill", fb.uid);
  eng.socketGemUid(1, "delivery", delOrbit.uid);
  eng.spellSlots[1].cd = 0;
  eng.hero.mana = eng.hero.maxMana;
  eng.tryCastSpellSlot(eng.spellSlots[1], eng.getHeroStats(), target, { isEcho: true });
  assert.ok(eng.orbitals.length <= 12, `Global orbitals must be capped at 12, got ${eng.orbitals.length}`);

  const math = eng._computeSpellMath("orbit_blades", 3, [], eng.getHeroStats());
  assert.ok(math.deliverySummary.includes("ICD 0.22s"), `Expected synced ICD summary, got: ${math.deliverySummary}`);

  // High-CDR check: _computeSpellMath must use realCdSingle / realCdAoe (no 1.48x-2.16x double-counting!)
  const highCdrStats = { ...eng.getHeroStats(), cdrPct: 50, aps: 2.0, critChance: 0, spellPower: 100 };
  const trigMove = { gemId: "trig_move_cdr", tier: 5 };
  const highCdrMath = eng._computeSpellMath("fireball", 5, [{ gemId: "del_orbit", tier: 5 }, trigMove], highCdrStats);
  assert.ok(highCdrMath.realCdSingle < 1.0, `Expected realCdSingle < 1.0s under 50% CDR + trig_move_cdr, got ${highCdrMath.realCdSingle}`);
  // Theoretical max ceiling with 4.0 hits/s (0.25s ICD) + 1.25 pulse/cast: should be well below old 2.16x inflated value
  const rawBase = highCdrMath.rawHit / 0.28;
  const ceilingDps = (4.0 * 0.28 + (1 / highCdrMath.realCdSingle) * 0.35) * rawBase * 1.18;
  assert.ok(highCdrMath.dpsSingle <= ceilingDps, `High-CDR orbital _computeSpellMath dpsSingle (${highCdrMath.dpsSingle}) must not double-count above ceiling (${Math.round(ceilingDps)})`);
});

test("v0.7.0 Death Explosions nerf (ice/blood/corpse/death_detonation), maxSupTier, isDeathExplosion lock, Reactive Detonation, and +25% Reaction Buff", () => {
  const eng = new H.HordeEngine({ rng: makeRng(7004) });
  eng.selectStarterWeapon("sword");
  eng.startMap(1, false);
  const st = { ...eng.getHeroStats(), attackDmg: 200, spellPower: 200, critChance: 0 };

  // 1. Reaction +25% buff & recent timestamp tracking
  const victim = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  victim.hp = 99999; victim.maxHp = 99999;
  victim.burnTimer = 3.0;
  victim.shockTimer = 3.0;
  eng.time = 10.0;
  const rx = eng.tryTriggerElementalReactions(victim, true, {}, st);
  assert.ok(rx.includes("hellfire_burst"));
  assert.equal(victim.lastReactionAt, 10.0);
  assert.equal(victim.reactionTriggeredAt.hellfire_burst, 10.0);

  // 2. v0.7.1 corpse_explosion_30: 4.5% HP (cap 0.85x) -> 7.0% HP (cap 1.15x) at >= 2 active statuses, unaffected by reactMul!
  eng.equipment.armor = { id: "ce_test", name: "Test CE", slot: "armor", rarityKey: "rare", isEmpowered: true, power: { id: "corpse_explosion_30" }, stats: {} };
  const makeBystander = (x, y) => {
    const b = eng.spawnEnemy("basalt_golem", "normal", x, y);
    b.hp = 50000; b.maxHp = 50000; b.armor = 0;
    return b;
  };
  const bNoRx = makeBystander(640, 600);
  const c0 = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  c0.maxHp = 100000; c0.hp = 0;
  eng.enemies = [bNoRx];
  eng.handleEnemyDeath(c0, { isDeathExplosion: false }, { ...st, attackDmg: 50000, spellPower: 50000 });
  assert.equal(50000 - bNoRx.hp, 4500, "corpse_explosion_30 (<2 statuses) must deal 4.5% HP (4500)");

  // Even with hellfire_burst triggered <= 2.5s ago, corpse_explosion_30 must NOT get reactMul inflation
  const bWithRx = makeBystander(640, 600);
  const c0Rx = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  c0Rx.maxHp = 100000; c0Rx.hp = 0;
  c0Rx.lastReactionAt = 11.0; c0Rx.lastReactionId = "hellfire_burst";
  c0Rx.reactionTriggeredAt = { hellfire_burst: 11.0 };
  eng.time = 12.0;
  eng.enemies = [bWithRx];
  eng.handleEnemyDeath(c0Rx, { isDeathExplosion: false }, { ...st, attackDmg: 50000, spellPower: 50000 });
  assert.equal(50000 - bWithRx.hp, 4500, "corpse_explosion_30 must NOT multiply by reactMul");

  // >= 2 distinct active statuses upgrades corpse_explosion_30 to 7.0% HP (7000) and cap 1.15x
  const b2Stat = makeBystander(640, 600);
  const c2 = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  c2.maxHp = 100000; c2.hp = 0;
  c2.chillTimer = 2.0; c2.bleedTimer = 2.0;
  eng.enemies = [b2Stat];
  eng.handleEnemyDeath(c2, { isDeathExplosion: false }, { ...st, attackDmg: 50000, spellPower: 50000 });
  assert.equal(50000 - b2Stat.hp, 7000, "corpse_explosion_30 (>=2 statuses) must upgrade to 7.0% HP (7000)");

  // Anti-loop lock
  const bChain = makeBystander(640, 600);
  const cChain = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  cChain.maxHp = 100000; cChain.hp = 0;
  eng.enemies = [bChain];
  eng.handleEnemyDeath(cChain, { isDeathExplosion: true }, st);
  assert.equal(bChain.hp, 50000, "isDeathExplosion: true must prevent recursive chain death explosions");
  eng.equipment.armor = null;

  // 3. eff_ice_boom: maxSupTier non-stacking across sockets, 1.0x SP cap, 135->160px, +60% ONLY on frost_shatter/frozen_chains
  const fb0 = eng.grantGem("skill", "fireball", false, 1);
  const fb1 = eng.grantGem("skill", "fireball", false, 1);
  const fb2 = eng.grantGem("skill", "fireball", false, 1);
  const iceT2 = eng.grantGem("effect", "eff_ice_boom", false, 2);
  const iceT4 = eng.grantGem("effect", "eff_ice_boom", false, 4);
  const iceT3 = eng.grantGem("effect", "eff_ice_boom", false, 3);
  eng.spellSlots[0].unlocked = true; eng.spellSlots[1].unlocked = true; eng.spellSlots[2].unlocked = true;
  eng.socketGemUid(0, "skill", fb0.uid); eng.socketGemUid(0, "effect", iceT2.uid);
  eng.socketGemUid(1, "skill", fb1.uid); eng.socketGemUid(1, "effect", iceT4.uid);
  eng.socketGemUid(2, "skill", fb2.uid); eng.socketGemUid(2, "effect", iceT3.uid);

  const bIceCap = makeBystander(700, 600); // 100px away
  const bIceEdge = makeBystander(750, 600); // 150px away (outside 135px, inside 160px)
  const cIce = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  cIce.maxHp = 100000; cIce.hp = 0; cIce.chillTimer = 2.0;
  cIce.reactionTriggeredAt = { open_vein: 11.5 }; // non-matching reaction!
  eng.time = 12.0;
  eng.enemies = [bIceCap, bIceEdge];
  eng.handleEnemyDeath(cIce, { isDeathExplosion: false }, { ...st, spellPower: 200 });
  assert.equal(50000 - bIceCap.hp, 200, "eff_ice_boom cap must be 1.0x SP (200) and ignore non-frost reaction");
  assert.equal(bIceEdge.hp, 50000, "eff_ice_boom base radius must be 135px (miss 150px)");

  // maxSupTier test: T2+T4+T3 uses max tier T4 (4% + 1.2%*4 = 8.8% = 880 on 10000 HP)
  const bMaxSup = makeBystander(680, 600);
  const cMaxSup = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  cMaxSup.maxHp = 10000; cMaxSup.hp = 0; cMaxSup.chillTimer = 2.0;
  eng.enemies = [bMaxSup];
  eng.handleEnemyDeath(cMaxSup, { isDeathExplosion: false }, { ...st, spellPower: 10000 });
  assert.equal(50000 - bMaxSup.hp, 880, "maxSupTier must take max tier (T4 = 8.8%) rather than summing across sockets");

  // eff_ice_boom + frost_shatter -> +60% (1.60x) and radius 160px
  const bIceRx = makeBystander(755, 600); // 155px away
  const cIceRx = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  cIceRx.maxHp = 100000; cIceRx.hp = 0; cIceRx.chillTimer = 2.0;
  cIceRx.reactionTriggeredAt = { frost_shatter: 11.0 };
  eng.time = 12.0;
  eng.enemies = [bIceRx];
  eng.handleEnemyDeath(cIceRx, { isDeathExplosion: false }, { ...st, spellPower: 50000 });
  assert.equal(50000 - bIceRx.hp, Math.round(100000 * 0.088 * 1.60), "eff_ice_boom with frost_shatter must hit 155px (<=160px) for +60%");

  // 4. eff_blood_boom: 1.0x ATK cap, 130->155px, +60% ONLY on open_vein/blood_storm
  eng.spellSlots[0].effectGem = null; eng.spellSlots[1].effectGem = null; eng.spellSlots[2].effectGem = null;
  const bloodT5 = eng.grantGem("effect", "eff_blood_boom", false, 5);
  eng.socketGemUid(0, "effect", bloodT5.uid);

  const bBlood128 = makeBystander(728, 600); // 128px (inside 130px)
  const bBlood145 = makeBystander(745, 600); // 145px (outside 130px, inside 155px)
  const cBlood = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  cBlood.maxHp = 100000; cBlood.hp = 0; cBlood.bleedTimer = 2.0;
  cBlood.reactionTriggeredAt = { frost_shatter: 11.5 }; // non-matching!
  eng.time = 12.0;
  eng.enemies = [bBlood128, bBlood145];
  eng.handleEnemyDeath(cBlood, { isDeathExplosion: false }, { ...st, attackDmg: 200 });
  assert.equal(50000 - bBlood128.hp, 200, "eff_blood_boom cap must be 1.0x ATK (200) and hit 128px (<=130px)");
  assert.equal(bBlood145.hp, 50000, "eff_blood_boom base radius must be 130px (miss 145px)");

  const bBloodRx = makeBystander(750, 600); // 150px (<=155px)
  const cBloodRx = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  cBloodRx.maxHp = 100000; cBloodRx.hp = 0; cBloodRx.bleedTimer = 2.0;
  cBloodRx.reactionTriggeredAt = { open_vein: 11.0 };
  eng.time = 12.0;
  eng.enemies = [bBloodRx];
  eng.handleEnemyDeath(cBloodRx, { isDeathExplosion: false }, { ...st, attackDmg: 50000 });
  assert.equal(50000 - bBloodRx.hp, Math.round(100000 * 0.095 * 1.60), "eff_blood_boom with open_vein must hit 150px (<=155px) for +60%");

  // 5. death_detonation: 6.5% HP, 1.15x cap, 115px radius, +55% ONLY on hellfire_burst/acid_detonation
  eng.spellSlots[0].effectGem = null;
  eng.equipment.weapon = { id: "dd_wpn", name: "Death Blade", slot: "weapon", weaponClass: "sword", rarityKey: "epic", trait: { id: "death_detonation" }, stats: {} };
  const bDD115 = makeBystander(715, 600);
  const bDD118 = makeBystander(718, 600);
  const cDD = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  cDD.maxHp = 100000; cDD.hp = 0; cDD.burnTimer = 2.0;
  cDD.reactionTriggeredAt = { frost_shatter: 11.5 };
  eng.time = 12.0;
  eng.enemies = [bDD115, bDD118];
  eng.handleEnemyDeath(cDD, { isDeathExplosion: false }, { ...st, attackDmg: 200, spellPower: 200 });
  assert.equal(50000 - bDD115.hp, 230, "death_detonation cap must be 1.15x max(ATK,SP) = 230 and hit 115px");
  assert.equal(bDD118.hp, 50000, "death_detonation radius must be 115px");

  const bDDRx = makeBystander(710, 600);
  const cDDRx = eng.spawnEnemy("basalt_golem", "normal", 600, 600);
  cDDRx.maxHp = 100000; cDDRx.hp = 0; cDDRx.burnTimer = 2.0;
  cDDRx.reactionTriggeredAt = { acid_detonation: 11.0 };
  eng.time = 12.0;
  eng.enemies = [bDDRx];
  eng.handleEnemyDeath(cDDRx, { isDeathExplosion: false }, { ...st, attackDmg: 50000, spellPower: 50000 });
  assert.equal(50000 - bDDRx.hp, 10075, "death_detonation with acid_detonation must deal 6.5% * 1.55 = 10075");
});

test("v0.7.0 Overkill clamping in damageEnemy/recordDamage (Bug #7) & Boss HP / Armor / syn_corpse_chain sync in computeBuildDpsReport (Bug #4)", () => {
  const eng = new H.HordeEngine({ rng: makeRng(7005) });
  eng.selectStarterWeapon("hammer");
  eng.startMap(4, false);
  const weakMob = eng.spawnEnemy("skeleton_grunt", "normal", 600, 600);
  weakMob.hp = 12;
  weakMob.es = 0;
  eng.dmgLog = {};
  eng.damageWindow = [];

  const res = eng.damageEnemy(weakMob, 99999, { allowCrit: false, source: "basic_attack" }, eng.getHeroStats());
  assert.ok(res.killed);
  const totalLogged = Object.values(eng.dmgLog).reduce((acc, entry) => acc + (entry?.total || 0), 0);
  assert.equal(totalLogged, 12, `dmgLog must clamp overkill to prevHp+prevEs (12), got ${totalLogged}`);
  assert.equal(eng.damageWindow[0].dmg, 12, "damageWindow must clamp overkill to real HP+ES removed");

  // Dummy keeps uncapped damage tracking
  const dummy = { id: 9999, isDummy: true, hp: 999999, maxHp: 999999, es: 0, armor: 0, size: 40, x: 500, y: 500, totalDamageTaken: 0 };
  eng.damageEnemy(dummy, 5000, { allowCrit: false, source: "basic_attack" }, eng.getHeroStats());
  assert.equal(dummy.totalDamageTaken, 5000);

  // Bug #4: Boss HP & Boss Armor in computeBuildDpsReport must match real scaleEnemy at Tier 5 Nightmare + iron_carapace
  eng.setDifficulty("nightmare");
  const ironMod = ContentCatalog.MAP_MODS_V2.find((m) => m.id === "iron_carapace");
  eng.activeMapConfig = { tier: 5, rarity: "magic", mods: [{ ...ironMod }], lockedModId: null };
  const rep = eng.computeBuildDpsReport();
  eng.startMap(5, true);
  const realBoss = eng.spawnEnemy("skeleton_king", "boss", 600, 600);
  const relDiff = Math.abs(rep.readiness.bossHp - realBoss.maxHp) / realBoss.maxHp;
  assert.ok(relDiff < 0.02, `DPS report Boss HP (${rep.readiness.bossHp}) must match real Boss HP (${realBoss.maxHp}) within 2%, got ${(relDiff * 100).toFixed(2)}%`);
  assert.equal(rep.readiness.bossArmorPct, 29, `iron_carapace bossArmorPct must be 29% (not 16%), got ${rep.readiness.bossArmorPct}%`);

  // Legacy m.mobHp must additively adjust Boss HP (not multiply by 0.25!)
  eng.activeMapConfig = { tier: 5, rarity: "magic", mods: [{ id: "legacy_armored", mobHp: 0.25 }], lockedModId: null };
  const repLegacy = eng.computeBuildDpsReport();
  eng.activeMapConfig = { tier: 5, rarity: "normal", mods: [], lockedModId: null };
  const repPlain = eng.computeBuildDpsReport();
  assert.ok(repLegacy.readiness.bossHp > repPlain.readiness.bossHp, "Legacy m.mobHp: 0.25 must increase Boss HP (+25%), not quarter it");

  // syn_corpse_chain procDmg must reflect 5.5% / 9.0% HP (not stale 30%!)
  eng.equipment.armor = { id: "ce_rep", name: "CE Armor", slot: "armor", rarityKey: "rare", isEmpowered: true, power: { id: "corpse_explosion_30" }, stats: {} };
  const repCe = eng.computeBuildDpsReport();
  const ceCombo = repCe.activeCombos.find((c) => c.id === "syn_corpse_chain");
  assert.ok(ceCombo && ceCombo.procDmg < repPlain.readiness.bossHp * 0.05, `syn_corpse_chain procDmg (${ceCombo?.procDmg}) must use 5.5%/9% HP, not 30%`);
});

test("v0.7.0 Zdzisław Gem Prices scale at 2.5x/2.8x (Support) & 3.25x/3.5x (Skill) vs eng.getBaseMapGold()", () => {
  for (const lvl of [1, 15, 25, 50]) {
    const eng = new H.HordeEngine({ rng: () => 0.5, startInHideout: true });
    eng.selectStarterWeapon("sword");
    eng.level = lvl;
    eng.vendorRerolls = 0;
    eng.refreshVendorStock(false);
    const baseGold = eng.getBaseMapGold(lvl);
    const skillGem = eng.vendorStock.find((o) => o.kind === "gem" && o.gemKind === "skill");
    assert.ok(skillGem, `Expected skill gem offer at Lv ${lvl}`);
    assert.equal(skillGem.price, Math.round(baseGold * 3.25), `T1 Skill Gem price at Lv ${lvl} must be 3.25x baseMapGold`);

    if (lvl >= 25) {
      const supGem = eng.vendorStock.find((o) => o.kind === "gem" && o.gemKind !== "skill");
      assert.ok(supGem, `Expected support gem offer at Lv ${lvl}`);
      assert.equal(supGem.price, Math.round(baseGold * 2.50), `T1 Support Gem price at Lv ${lvl} must be 2.50x baseMapGold`);
    } else {
      // Odd reroll at < Lv 25 stocks Support gem
      eng.vendorRerolls = 1;
      eng.refreshVendorStock(false);
      const supGemLow = eng.vendorStock.find((o) => o.kind === "gem" && o.gemKind !== "skill");
      assert.ok(supGemLow, `Expected support gem offer on odd reroll at Lv ${lvl}`);
      assert.equal(supGemLow.price, Math.round(baseGold * 2.50), `T1 Support Gem price at Lv ${lvl} must be 2.50x baseMapGold`);
    }

    // v0.9.5 Endgame Gem Tier floors: T2 guaranteed at refLvl 60..99, T3 possible at refLvl >= 100
    if (lvl >= 25) {
      const engT2 = new H.HordeEngine({ rng: () => 0.1, startInHideout: true });
      engT2.selectStarterWeapon("sword");
      engT2.level = lvl;
      engT2.clearedTiers = { 13: true }; // Map 13 -> mLvl 60
      engT2.vendorRerolls = 0;
      engT2.refreshVendorStock(false);
      const baseGold60 = engT2.getBaseMapGold(60);
      const gSkillT2 = engT2.vendorStock.find((o) => o.kind === "gem" && o.gemKind === "skill");
      const gSupT2 = engT2.vendorStock.find((o) => o.kind === "gem" && o.gemKind !== "skill");
      assert.equal(gSkillT2.gemTier, 2);
      assert.equal(gSupT2.gemTier, 2);
      assert.equal(gSkillT2.price, Math.round(baseGold60 * 3.50), `T2 Skill Gem price at refLvl 60 must be 3.50x baseMapGold`);
      assert.equal(gSupT2.price, Math.round(baseGold60 * 2.80), `T2 Support Gem price at refLvl 60 must be 2.80x baseMapGold`);
    }
  }
});

test("v0.7.0 Atlas 11+ (T1..T25) treasure_goblin & executioner_contract HP scales proportionally with Boss HP", () => {
  for (const t of [1, 5, 10, 11, 15, 20, 25]) {
    const eng = new H.HordeEngine({ rng: () => 0.5, startInHideout: true });
    eng.selectStarterWeapon("bow");
    eng.tier = t;
    const boss = eng.scaleEnemy({ key: "crypt_guard", hpMul: 1, dmgMul: 1, speed: 70, armor: 0.05, size: 110, xp: 8 }, "boss");
    eng.enemies = [];
    eng.spawnPhysicalMapEvent("treasure_goblin");
    const gob = eng.enemies.find((e) => e.isTreasureGoblin);
    eng.enemies = [];
    eng.spawnPhysicalMapEvent("executioner_contract");
    const exec = eng.enemies.find((e) => e.isExecutionerTarget);

    assert.ok(gob && exec, `Missing timed event target at T${t}`);
    const gobRatio = gob.maxHp / boss.maxHp;
    const execRatio = exec.maxHp / boss.maxHp;
    assert.ok(gobRatio >= 0.35 && gobRatio <= 0.45, `T${t} Goblin HP ratio (${gobRatio.toFixed(3)}x Boss) must stay in 0.35x-0.45x`);
    assert.ok(execRatio >= 0.55 && execRatio <= 0.75, `T${t} Executioner HP ratio (${execRatio.toFixed(3)}x Boss) must stay in 0.55x-0.75x`);
  }
});

test("v0.7.0 Gamble 0.60% Legendary rate, soft-pity >=160..180 Guarantee, and save/load persistence", () => {
  const store = {};
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
  try {
    const eng = new H.HordeEngine({ rng: makeRng(7006), startInHideout: true });
    eng.selectStarterWeapon("daggers");
    eng.level = 18;
    eng.gold = 99999999;

    // Force deterministic pity guarantee at gamblePityCount = 560 (legChance reaches 1.0)
    eng.gamblePityCount = 560;
    const pityRes = eng.gambleVendorSlot("amulet");
    assert.equal(pityRes.ok, true);
    assert.equal(pityRes.item.rarityKey, "legendary", "High soft-pity gamblePityCount must guarantee Legendary");
    assert.equal(eng.gamblePityCount, 0, "Winning a Legendary via Gamble must reset gamblePityCount to 0");

    // Verify gamblePityCount and uncapped highestTier persist through save() -> load()
    eng.gamblePityCount = 165;
    eng.highestTier = 26;
    eng.save();

    const engReloaded = new H.HordeEngine({ rng: makeRng(7007), startInHideout: true });
    assert.equal(engReloaded.gamblePityCount, 165, "gamblePityCount must persist via localStorage save/load");
    assert.equal(engReloaded.highestTier, 26, "Uncapped highestTier >= 26 must persist via localStorage save/load");
  } finally {
    if (prevLS === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLS;
  }
});

test("v0.7.0 UI Contracts: #hud-active-affixes, .mkw-* keywords, #hideout-dock compaction, .tile-ilvl cascade, and silent Gamble pity", () => {
  const root = path.resolve(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(root, "horde.css"), "utf8");
  const js = fs.readFileSync(path.join(root, "scripts", "horde_game.js"), "utf8")
    + "\n" + fs.readFileSync(path.join(root, "scripts", "modules", "horde_renderer.js"), "utf8")
    + "\n" + fs.readFileSync(path.join(root, "scripts", "modules", "horde_app.js"), "utf8");

  assert.ok(html.includes('id="hud-active-affixes"'), "index.html must include #hud-active-affixes shield container");
  assert.ok(!/ctx\.(shadowBlur|filter)\s*=/.test(js), "scripts/horde_game.js must stay 100% free of ctx.shadowBlur / ctx.filter");
  assert.ok(!js.includes("Pity:"), "renderVendorModal must NOT leak visible Pity counter (silent soft-pity)");
  assert.ok(!js.includes("hud_panel_frame.png") && !js.includes("weapons/sword.png"), "scripts/horde_game.js must have zero dead fallback paths");

  for (const sel of [
    ".ilvl-t1", ".ilvl-t4", ".atlas-seals-bar", ".atlas-circles-wrap",
    ".map-mod-card.is-locked", ".map-mod-cat", ".map-mod-emblem-ico", ".hud-affix-emblem-ico",
    ".btn-gamble", ".gamble-result", ".stash-item-meta", ".stash-item-meta .ilvl-chip",
    ".hud-active-affixes", "body:not(.is-hideout) .hud-toast-layer",
    ".mkw", ".mkw-num", ".mkw-fire", ".mkw-ice", ".mkw-poison", ".mkw-blood", ".mkw-horde",
    "body.is-hideout .hd-btn", ".hd-dummy-pill", ".hd-dummy-reset"
  ]) {
    assert.ok(css.includes(sel), `horde.css missing v0.7.0 selector: ${sel}`);
  }
  assert.ok(css.indexOf(".tile-ilvl {") < css.indexOf(".ilvl-t1"), ".tile-ilvl must precede .ilvl-t1..t4 in horde.css cascade");
  const corpseBlock = js.match(/else if \(pid === "corpse_explosion_30"\) \{[\s\S]*?\n        \}/);
  assert.ok(corpseBlock && corpseBlock[0].includes("Wybuch zwłok") && !corpseBlock[0].includes("Krwawienie") && !corpseBlock[0].includes("bleed"), "corpse_explosion_30 DPS preview must not claim stale + Krwawienie");
});

test("v0.7.0 M2 Arena 3420x1860 spawns biome obstacles (>=260px clearance) plus barrels & haste crystal", () => {
  assert.deepEqual(H.ARENA_BOX, { minX: 90, maxX: 3330, minY: 380, maxY: 1760 });
  for (let tier = 1; tier <= 5; tier++) {
    const eng = new H.HordeEngine({ rng: makeRng(7200 + tier) });
    eng.selectStarterWeapon("sword");
    eng.startMap(tier, false);
    assert.equal(eng.hero.x, 1710);
    assert.equal(eng.hero.y, 1070);

    const obstacles = eng.arenaProps.filter((p) => p.active && p.isObstacle);
    const barrels = eng.arenaProps.filter((p) => p.active && p.kind === "barrel");
    const crystals = eng.arenaProps.filter((p) => p.active && p.kind === "crystal");
    assert.ok(obstacles.length >= 4, `Tier ${tier} must spawn >= 4 hard obstacles`);
    assert.ok(barrels.length >= 1, `Tier ${tier} must preserve >= 1 explosive barrel`);
    assert.equal(crystals.length, 1, `Tier ${tier} must spawn 1 haste crystal`);

    for (let i = 0; i < obstacles.length; i++) {
      const a = obstacles[i];
      assert.ok(a.radius >= 46 && a.radius <= 64);
      assert.ok(Math.hypot(a.x - 1710, a.y - 1070) >= 200, "Obstacle must stay >=200px from hero start");
      for (let j = i + 1; j < obstacles.length; j++) {
        const b = obstacles[j];
        const edge = Math.hypot(a.x - b.x, a.y - b.y) - a.radius - b.radius;
        assert.ok(edge >= 260, `Tier ${tier} obstacles ${i}&${j} must have >=260px clearance, got ${edge.toFixed(1)}`);
      }
    }
  }
});

test("v0.7.0 M2 Hero and Enemy circle-sliding & tangent steering around hard obstacles", () => {
  const eng = new H.HordeEngine({ rng: makeRng(7210) });
  eng.selectStarterWeapon("sword");
  eng.startMap(1, false);
  eng.enemies = [];

  const pillar = { id: 9901, kind: "pillar", isObstacle: true, indestructible: true, x: 1900, y: 1070, radius: 56, hp: 9999, maxHp: 9999, active: true };
  eng.arenaProps = [pillar];

  // Hero approaches pillar slightly off-center (y = 1090) moving right -> must slide tangentially without penetrating
  eng.hero.x = 1810;
  eng.hero.y = 1090;
  eng.keys = { KeyD: true };
  const st = eng.getHeroStats();
  for (let i = 0; i < 20; i++) eng.updateHeroMovementAndAttack(1 / 30, st);
  const dHero = Math.hypot(eng.hero.x - pillar.x, eng.hero.y - pillar.y);
  assert.ok(dHero >= pillar.radius + 21.5, `Hero must not penetrate obstacle (dist=${dHero.toFixed(2)})`);
  assert.ok(eng.hero.y > 1095, `Hero must slide tangentially around pillar (y=${eng.hero.y.toFixed(2)})`);

  // Enemy behind pillar steers tangentially around it without entering obstacle radius
  eng.keys = {};
  eng.hero.x = 1710;
  eng.hero.y = 1070;
  const foe = eng.spawnEnemy("crypt_guard", "normal", 2050, 1085);
  foe.enteredArena = true;
  for (let i = 0; i < 30; i++) eng.updateEnemies(1 / 30, st);
  const dFoe = Math.hypot(foe.x - pillar.x, foe.y - pillar.y);
  assert.ok(dFoe >= pillar.radius + 17, `Enemy must not penetrate obstacle (dist=${dFoe.toFixed(2)})`);
  assert.ok(foe.x < 2020, `Enemy must steer/advance toward hero around obstacle (x=${foe.x.toFixed(2)})`);
});

test("v0.7.0 M2 Obstacle raycast blocks enemy projectiles & solar_pylons without destroying pillars, while skyMeteors & chain lightning bypass", () => {
  const eng = new H.HordeEngine({ rng: makeRng(7220) });
  eng.selectStarterWeapon("staff");
  eng.startMap(1, false);
  eng.enemies = [];

  const pillar = { id: 9902, kind: "pillar", isObstacle: true, indestructible: true, x: 1710, y: 1070, radius: 56, hp: 9999, maxHp: 9999, active: true };
  eng.arenaProps = [pillar];
  eng.hero.x = 1520;
  eng.hero.y = 1070;

  // 1. _segmentIntersectsObstacle helper detects blocked vs clear segments
  assert.ok(eng._segmentIntersectsObstacle(1520, 1070, 1920, 1070), "Segment through pillar must intersect");
  assert.equal(eng._segmentIntersectsObstacle(1520, 900, 1920, 900), null, "Clear segment above pillar must return null");

  // 2. Enemy projectile fired straight into pillar is blocked without destroying pillar
  eng.projectiles = [{
    from: "enemy", x: 1820, y: 1070, vx: -600, vy: 0, dmg: 25, color: "#ef4444", radius: 8, life: 2.0
  }];
  const st = eng.getHeroStats();
  for (let i = 0; i < 15; i++) eng.updateProjectiles(1 / 30, st);
  assert.equal(eng.projectiles.length, 0, "Enemy projectile hitting stone pillar must be blocked/removed");
  assert.equal(pillar.active, true, "Indestructible obstacle pillar must stay active");
  assert.equal(pillar.hp, 9999, "Indestructible obstacle pillar must not lose HP from enemy projectiles");

  // 3. Solar Pylons beams extend up to 1150px when clear and clip at obstacle surface when blocked
  eng.mapMods = [{ id: "solar_pylons" }];
  eng.mapModState.pylonAngle = 0;
  eng.arenaProps = [{ id: 9903, kind: "pillar", isObstacle: true, indestructible: true, x: 2110, y: 1070, radius: 56, hp: 9999, maxHp: 9999, active: true }];
  eng.updateMapModHazards(0.016, st);
  const beams = eng.mapModState.pylonBeams;
  assert.equal(beams.length, 2);
  const blockedBeam = beams.find((b) => b.x2 > b.x1);
  const clearBeam = beams.find((b) => b.x2 < b.x1);
  assert.ok(blockedBeam.blocked && blockedBeam.x2 < 2110 && blockedBeam.x2 >= 2040, `East solar beam must clip on obstacle at ~2050, got ${blockedBeam.x2}`);
  assert.ok(!clearBeam.blocked && Math.abs(Math.hypot(clearBeam.x2 - clearBeam.x1, clearBeam.y2 - clearBeam.y1) - 1150) < 4, "Clear west solar beam must reach 1150px");

  // 4. Sky Meteors & player Chain Lightning bypass obstacles
  const behind = eng.spawnEnemy("crypt_guard", "normal", 2260, 1070);
  behind.hp = 5000; behind.maxHp = 5000;
  eng.skyMeteors = [{ x: behind.x, y: behind.y, radius: 95, dmg: 120, delay: 0.01, maxDelay: 0.5, color: "#fb923c" }];
  eng.updateSkyMeteors(0.05, st);
  assert.ok(behind.hp < 5000, "Sky meteors must bypass obstacles and damage targets behind pillars");

  const hpBeforeChain = behind.hp;
  eng._castBonusChainBolts(1710, 1070, 2, 100, "#fde047", { element: "lightning" }, st, behind);
  assert.ok(behind.hp < hpBeforeChain, "Player chain lightning must bypass obstacles");
});

test("v0.8.0 M2 Configurable tactical aliveCap (20 + up to 4 bonus) and 85% obstacle-safe Runic Rifts + 15% camera-edge spawn", () => {
  const eng = new H.HordeEngine({ rng: makeRng(7230) });
  eng.selectStarterWeapon("bow");
  eng.startMap(1, false);
  eng.enemies = [];
  eng.spawnRifts = [];

  // 1. Configurable tactical aliveCap (v0.8.0: base 20 + up to 4 bonus)
  assert.ok(H.ARENA_SPAWN_CONFIG.baseAliveCap >= 18 && H.ARENA_SPAWN_CONFIG.baseAliveCap <= 24);
  assert.equal(eng.getAliveCap({ aliveCapBonus: 0 }), H.ARENA_SPAWN_CONFIG.baseAliveCap);
  assert.equal(eng.getAliveCap({ aliveCapBonus: 18 }), H.ARENA_SPAWN_CONFIG.baseAliveCap + H.ARENA_SPAWN_CONFIG.maxBonusAliveCap);

  // 2. spawnPack spawns 85% in obstacle-safe Runic Rifts & 15% along current camera edges (NOT WORLD_W borders)
  eng.spawnPack(20, 0.2, false, true);
  const riftQueued = eng.spawnRifts.reduce((sum, r) => sum + r.entries.length, 0);
  const edgeSpawned = eng.enemies.length;
  assert.equal(riftQueued, 17, "85% of 20-mob pack (17) must spawn in Runic Rifts");
  assert.equal(edgeSpawned, 3, "15% of 20-mob pack (3) must spawn along current camera edges");

  for (const r of eng.spawnRifts) {
    for (const pr of eng.arenaProps.filter((p) => p.isObstacle)) {
      assert.ok(Math.hypot(r.x - pr.x, r.y - pr.y) >= pr.radius + 50, "Runic Rift must not overlap obstacle");
    }
  }
  const viewW = H.CANVAS_W / H.CAMERA_ZOOM;
  for (const e of eng.enemies) {
    assert.ok(e.x > 100 && e.x < H.WORLD_W - 100, `Camera-edge spawn (${e.x.toFixed(0)}) must be near camera, not WORLD_W edge`);
    assert.ok(Math.abs(e.x - (eng.cameraX + viewW * 0.5)) <= viewW * 0.65, "Camera-edge spawn must be within camera perimeter");
  }
});

test("v0.7.0 M2 Forged Minimap [TAB] toggle, 360-degree Edge Indicators (incl. valuable loot & y>=184), and zero geometry/shadowBlur", () => {
  const root = path.resolve(__dirname, "..");
  const js = fs.readFileSync(path.join(root, "scripts", "horde_game.js"), "utf8")
    + "\n" + fs.readFileSync(path.join(root, "scripts", "modules", "horde_renderer.js"), "utf8")
    + "\n" + fs.readFileSync(path.join(root, "scripts", "modules", "horde_app.js"), "utf8");

  // 1. [TAB] tactical map toggle state rules
  const eng = new H.HordeEngine({ rng: makeRng(7240), startInHideout: true });
  eng.selectStarterWeapon("daggers");
  assert.equal(eng.toggleTacticalMap(), false, "Tactical map must stay closed in hideout");
  eng.startMap(1, false);
  assert.equal(eng.showTacticalMap, false);
  assert.equal(eng.toggleTacticalMap(), true);
  assert.equal(eng.toggleTacticalMap(), false);

  // 2. 360-degree Edge Indicators cover all 4 edges, right-side clamped y>=184 below minimap, and valuable loot
  eng.enemies = [];
  eng.lootDrops = [];
  eng.activeMapEvent = null;
  eng.breach = null;
  eng.hero.x = 1710;
  eng.hero.y = 1070;
  eng.updateCamera(1, true);

  // Place off-screen targets: Boss top, Champion right-top (tests y>=184 clamp!), Gem bottom, Empowered left
  eng.spawnEnemy("crypt_guard", "boss", 1710, 400);
  eng.spawnEnemy("crypt_guard", "rare", 3200, 420);
  eng.lootDrops.push({ id: 1, x: 1710, y: 1740, isGem: true, color: "#2dd4bf", label: "Klejnot" });
  eng.lootDrops.push({ id: 2, x: 180, y: 1070, isEmpowered: true, color: "#facc15", label: "Poświata" });

  const stubRenderer = { camX: eng.cameraX, camY: eng.cameraY };
  const indicators = H.HordeRenderer.prototype.computeEdgeIndicators.call(stubRenderer, eng);
  const edges = new Set(indicators.map((i) => i.edge));
  assert.ok(edges.has("top") && edges.has("right") && edges.has("bottom") && edges.has("left"), `Must indicate all 4 edges, got ${Array.from(edges)}`);
  assert.ok(indicators.some((i) => i.label === "KLEJNOT"), "Off-screen Gem must produce KLEJNOT indicator");
  assert.ok(indicators.some((i) => i.label === "POŚWIATA"), "Off-screen Empowered loot must produce POŚWIATA indicator");
  const rightInd = indicators.find((i) => i.edge === "right");
  assert.ok(rightInd.screenY >= 184, `Right-side edge indicator must clamp y>=184 below minimap, got ${rightInd.screenY}`);

  // 3. Bug #6 & Zero-Geometry / Zero-shadowBlur verification in source
  assert.ok(js.includes('e.code === "Tab"') && js.includes("e.preventDefault()"), "HordeApp must bind [TAB] with preventDefault");
  assert.ok(js.includes("drawMinimap(") && js.includes("drawTacticalMapOverlay("), "HordeRenderer must implement Minimap & [TAB] Tactical Map");
  assert.ok(!/ctx\.(shadowBlur|filter)\s*=/.test(js), "Zero ctx.shadowBlur / ctx.filter allowed");

  const drawTotemsStart = js.indexOf("drawTotems(ctx, eng, time)");
  const drawTotemsEnd = js.indexOf("drawPoisonClouds(ctx, clouds, time)");
  const drawTotemsBody = js.slice(drawTotemsStart, drawTotemsEnd);
  assert.ok(!drawTotemsBody.includes("ctx.arc(") && !drawTotemsBody.includes("ctx.ellipse(") && !drawTotemsBody.includes("ctx.moveTo("), "drawTotems must be 100% sprite-based (zero arc/ellipse/polygon)");

  const drawModsStart = js.indexOf("drawMapModVisuals(ctx, eng, time)");
  const drawModsEnd = js.indexOf("drawSpawnRifts(ctx, rifts, time)");
  const drawModsBody = js.slice(drawModsStart, drawModsEnd);
  assert.ok(!drawModsBody.includes("ctx.stroke(") && !drawModsBody.includes("ctx.arc(") && !drawModsBody.includes("ctx.ellipse("), "drawMapModVisuals must use animated PNGs with zero ctx.stroke/arc/ellipse");
});

test("v0.7.0 M3 Biome rosters use all 25 tactical units across 5 roles per biome", () => {
  assert.equal(H.BIOMES.length, 5);
  for (const b of H.BIOMES) {
    assert.equal(b.mobs.length, 5, `Biome ${b.id} must have 5 tactical mobs`);
    const roster = ContentCatalog.getBiomeTacticalRoster(b.id);
    assert.equal(roster.length, 5);
    assert.deepEqual(
      b.mobs.slice().sort(),
      roster.map((r) => r.key).sort(),
      `BIOMES[${b.id}].mobs must match tactical roster`
    );
  }
  // Verify spawnPack populates tactical units (direct + Runic Rift queued) for each biome without throwing
  for (let bi = 0; bi < 5; bi++) {
    const eng = new H.HordeEngine({ rng: makeRng(8100 + bi) });
    eng.startMap(bi * 2 + 1, "normal", []);
    eng.enemies = [];
    eng.spawnRifts = [];
    eng.spawnPack(10, 0.2, true, true);
    const totalSpawnedOrQueued = eng.enemies.length + (eng.spawnRifts || []).reduce((s, r) => s + (r.entries ? r.entries.length : (r.count || 0)), 0);
    assert.ok(totalSpawnedOrQueued >= 10, `Biome ${bi} spawnPack must spawn/queue >=10 tactical enemies, got ${totalSpawnedOrQueued}`);
  }
});

test("v0.7.0 M3 Rollers ricochet inside ARENA_BOX, Pinball Stun (+50% DMG for 1.8s) on hard obstacles, and execute biome twists", () => {
  const eng = new H.HordeEngine({ rng: makeRng(8201) });
  eng.enemies = [];
  eng.arenaProps = [
    { id: 901, kind: "pillar", isObstacle: true, active: true, indestructible: true, x: 1850, y: 1070, radius: 52, hitFlash: 0 }
  ];
  eng.hero.x = 1500;
  eng.hero.y = 1070;

  const roller = eng.spawnEnemy("bone_wheeler", "normal", 1740, 1070);
  roller.enteredArena = true;
  roller.rollCd = 0;
  roller.rollTelegraph = 0;
  roller.rollTimer = 1.4;
  roller.rollDirX = 1;
  roller.rollDirY = 0;

  const st = eng.getHeroStats();
  // Step until roller slams into obstacle at x=1850
  for (let i = 0; i < 20; i++) {
    eng.updateEnemies(1 / 30, st);
    if (roller.pinballStunTimer > 0) break;
  }
  assert.ok(roller.stunTimer >= 1.5, `Pinball Stun must stun roller ~1.8s, got ${roller.stunTimer}`);
  assert.ok(roller.pinballStunTimer >= 1.5, "pinballStunTimer must be active after hitting hard obstacle");
  assert.equal(roller.rollTimer, 0, "Roller rollTimer must stop on Pinball Stun");
  assert.ok(eng.floatingTexts.some((ft) => ft.text.includes("PINBALL STUN")), "Must emit PINBALL STUN floating feedback");

  // Verify +50% damage vulnerability during Pinball Stun
  const dummyCtrl = eng.spawnEnemy("bone_wheeler", "normal", 1600, 1200);
  dummyCtrl.pinballStunTimer = 0;
  const hpCtrlBefore = dummyCtrl.hp;
  eng.damageEnemy(dummyCtrl, 40, { element: "physical", allowCrit: false }, st);
  const ctrlDealt = hpCtrlBefore - dummyCtrl.hp;

  roller.hp = roller.maxHp;
  const hpStunBefore = roller.hp;
  eng.damageEnemy(roller, 40, { element: "physical", allowCrit: false }, st);
  const stunDealt = hpStunBefore - roller.hp;
  assert.ok(stunDealt >= Math.round(ctrlDealt * 1.42), `Pinball Stun must boost damage by ~50%: ctrl=${ctrlDealt}, stunned=${stunDealt}`);

  // Magma Roller drops enemy fire pool on ARENA_BOX wall bounce
  eng.poisonClouds = [];
  const magma = eng.spawnEnemy("magma_roller", "normal", H.ARENA_BOX.maxX - 8, 1000);
  magma.enteredArena = true;
  magma.rollTimer = 1.0;
  magma.rollDirX = 1;
  magma.rollDirY = 0;
  eng.updateEnemies(1 / 30, st);
  assert.ok(magma.rollDirX < 0, "Magma Roller must ricochet off ARENA_BOX wall");
  assert.ok(eng.poisonClouds.some((c) => c.from === "enemy" && c.element === "fire"), "Magma Roller bounce must spawn enemy fire trail");
});

test("v0.7.0 M3 Cage Architect 4-Layer Anti-Softlock Jarvan Cage works cleanly across biomes", () => {
  const eng = new H.HordeEngine({ rng: makeRng(8302) });
  eng.enemies = [];
  // Place hero right next to ARENA_BOX corner + obstacle to verify Layer 2 clamping
  eng.arenaProps = [
    { id: 910, kind: "pillar", isObstacle: true, active: true, indestructible: true, x: 320, y: 500, radius: 54, hitFlash: 0 }
  ];
  eng.hero.x = 120;
  eng.hero.y = 420;

  const arch = eng.spawnEnemy("bone_gravedigger", "normal", 260, 480);
  arch.enteredArena = true;
  const ok1 = eng.spawnJarvanCage(arch);
  assert.ok(ok1 && ok1.id, "First Jarvan Cage must spawn");
  assert.equal(eng.activeCages.length, 1, "Layer 1: max 1 active cage");
  assert.equal(eng.spawnJarvanCage(arch), null, "Layer 1: cannot spawn a second cage while one is active");

  const cage = eng.activeCages[0];
  assert.ok(cage.telegraphTimer >= 0.9, "Layer 1: 0.95s ground telegraph before solid walls");
  assert.ok(cage.x >= H.ARENA_BOX.minX + 199 && cage.x <= H.ARENA_BOX.maxX - 199, `Layer 2: cage X clamped >=200px from edges, got ${cage.x}`);
  assert.ok(cage.y >= H.ARENA_BOX.minY + 199 && cage.y <= H.ARENA_BOX.maxY - 199, `Layer 2: cage Y clamped >=200px from edges, got ${cage.y}`);
  assert.ok(Math.hypot(cage.x - 320, cage.y - 500) >= 195, "Layer 2: cage pushed clear of hard obstacle center");

  // Advance past 0.95s telegraph so segments solidify
  for (let i = 0; i < 32; i++) eng.updateCages(1 / 30, eng.getHeroStats());
  assert.equal(cage.phase, "active", "Telegraph must expire into active cage");

  // Layer 3: always-open 75-deg exit gate leaves gap along exitAngle
  const hasSegmentInsideGate = cage.segments.some((s) => {
    const da = Math.abs(Math.atan2(Math.sin(s.angle - cage.exitAngle), Math.cos(s.angle - cage.exitAngle)));
    return da < (34 * Math.PI) / 180;
  });
  assert.equal(hasSegmentInsideGate, false, "Layer 3: 75-degree exit gate must have zero solid segments");

  // Layer 4a: pickTarget auto-prioritizes intact cage segment when hero is inside cage
  eng.hero.x = cage.x;
  eng.hero.y = cage.y;
  const target = eng.pickTarget();
  assert.ok(target && target.isCageSegment, "Layer 4: hero inside active cage must auto-prioritize cage segment");

  // Layer 4b: 3 hits shatter segment
  const seg = cage.segments[0];
  eng.damageCageSegment(seg, 1);
  eng.damageCageSegment(seg, 1);
  assert.equal(seg.active, true);
  eng.damageCageSegment(seg, 1);
  assert.equal(seg.active, false, "Segment must break after 3 hits");

  // Layer 4c: [SPACJA] triggerGuard shatters active cage instantly
  eng.hero.guardCd = 0;
  eng.triggerGuard();
  assert.equal(eng.activeCages.length, 0, "[SPACJA] Guard must shatter active cage instantly");
  assert.ok(eng.cageGlobalCd >= 7.5, "Layer 1: 9s global cooldown after cage");

  // Layer 4d: Cathedral shadow_weaver dark grates allow projectiles to pass (blocksProjectiles: false)
  eng.cageGlobalCd = 0;
  const weaver = eng.spawnEnemy("shadow_weaver", "normal", 1600, 1000);
  weaver.enteredArena = true;
  eng.hero.x = 1600;
  eng.hero.y = 1000;
  assert.ok(eng.spawnJarvanCage(weaver), "Shadow Weaver must spawn cage");
  const darkCage = eng.activeCages[0];
  darkCage.phase = "active";
  darkCage.telegraphTimer = 0;
  assert.equal(darkCage.blocksProjectiles, false, "Cathedral dark grates must allow projectiles through");
  const seg0 = darkCage.segments[0];
  assert.equal(eng.raycastCageSegments(seg0.x - 60, seg0.y, seg0.x + 60, seg0.y), null, "raycastCageSegments must ignore blocksProjectiles:false grates");

  // Auto-expiry after 4.5s
  for (let i = 0; i < 150; i++) eng.updateCages(1 / 30, eng.getHeroStats());
  assert.equal(eng.activeCages.length, 0, "Cage must auto-expire by 4.5s");
});

test("v0.7.0 M3 Commanders link max 6 allies and Morale Break stuns subordinates 1.4s + grants +50% XP/Gold", () => {
  const eng = new H.HordeEngine({ rng: makeRng(8403) });
  eng.enemies = [];
  eng.hero.x = 1710;
  eng.hero.y = 1070;

  const cmd = eng.spawnEnemy("catacomb_marshal", "normal", 1710, 1020);
  cmd.enteredArena = true;
  assert.ok(cmd.size >= 165, `Commander must render at large scale, got ${cmd.size}`);

  const subs = [];
  for (let i = 0; i < 8; i++) {
    const sub = eng.spawnEnemy("bone_wheeler", "normal", 1710 + (i - 4) * 24, 1050);
    sub.enteredArena = true;
    subs.push(sub);
  }
  const st = eng.getHeroStats();
  eng.updateEnemies(1 / 30, st);

  assert.equal(cmd._linkedAllies.length, 6, "Commander aura must link at most 6 allies");
  const buffedCount = subs.filter((s) => s._commanderId === cmd.id).length;
  assert.equal(buffedCount, 6);
  const buffedSub = subs.find((s) => s._commanderId === cmd.id);
  assert.ok(buffedSub._cmdEsAdded > 0 && buffedSub.es > 0, "Throne Commander must grant Barrier/ES to linked subordinates");

  const xpBefore = eng.xp;
  eng.lootDrops = [];
  eng.damageEnemy(cmd, cmd.hp + 9999, { element: "physical", allowCrit: false }, st);
  assert.ok(cmd.hp <= 0, "Commander must die");
  assert.ok(buffedSub.stunTimer >= 1.35, `Morale Break must stun subordinates ~1.4s, got ${buffedSub.stunTimer}`);
  assert.equal(buffedSub._commanderBuff, null, "Morale Break must strip subordinate commander buff");
  assert.equal(buffedSub.es, 0, "Morale Break must strip Commander Barrier/ES");
  assert.equal(cmd._moraleBreakBonus, true, "Morale Break must flag +50% XP/Gold bonus");
  assert.ok(eng.xp - xpBefore >= Math.round(cmd.xp * 1.45), "Morale Break must grant +50% bonus XP");
  assert.ok(eng.floatingTexts.some((ft) => ft.text.includes("ZŁAMANIE MORALE")), "Must emit ZŁAMANIE MORALE floating text");
});

test("v0.7.0 M3 Bug #5 Orbital Drone true sweeping laser + Specialists & Pressure mechanics", () => {
  const eng = new H.HordeEngine({ rng: makeRng(8504) });
  eng.enemies = [];
  eng.projectiles = [];
  eng.enemyLasers = [];
  eng.hazardZones = [];
  eng.poisonClouds = [];
  eng.hero.x = 1900;
  eng.hero.y = 1070;

  // 1. Bug #5: Orbital Drone fires sweeping laser into enemyLasers (ZERO arrow01.png!)
  const drone = eng.spawnEnemy("orbital_drone", "normal", 1600, 1070);
  drone.enteredArena = true;
  drone.aimTimer = 0.02;
  drone.aimMax = 0.8;
  drone.aimTargetX = 1900;
  drone.aimTargetY = 1070;
  const st = eng.getHeroStats();
  eng.updateEnemies(0.05, st);
  assert.equal(eng.enemyLasers.length, 1, "Bug #5: orbital_drone must create a true laser beam");
  assert.equal(eng.projectiles.filter((p) => p.sourceEnemy === drone).length, 0, "Bug #5: orbital_drone must NOT fire arrow01.png projectiles");

  // Laser respects hard obstacles
  eng.arenaProps = [{ id: 920, kind: "pillar", isObstacle: true, active: true, indestructible: true, x: 1750, y: 1070, radius: 54, hitFlash: 0 }];
  eng.hero.invulnTimer = 0;
  const hpBeforeLaser = eng.hero.hp;
  eng.enemyLasers[0].angle = 0;
  eng.enemyLasers[0].startAngle = 0;
  eng.enemyLasers[0].endAngle = 0;
  eng.updateEnemyLasers(0.25, st);
  assert.equal(eng.hero.hp, hpBeforeLaser, "Hard obstacle must block Orbital Drone laser");

  // 2. Tomb Wraith true kiter (retreats when closer than 250px)
  eng.enemies = [];
  eng.arenaProps = [];
  eng.hero.x = 1600;
  eng.hero.y = 1070;
  const wraith = eng.spawnEnemy("tomb_wraith", "normal", 1720, 1070); // 120px away < 250px keepDistance
  wraith.enteredArena = true;
  eng.updateEnemies(0.25, st);
  assert.ok(wraith.x > 1720, `Tomb Wraith must kite away when <250px from hero (was 1720, now ${wraith.x})`);

  // 3. Magma Salamander mortar -> firePool (from: "enemy") damages hero, not enemies
  const sal = eng.spawnEnemy("magma_salamander", "normal", 1850, 1070);
  sal.enteredArena = true;
  eng.performEnemyAttack(sal);
  assert.ok(eng.hazardZones.some((h) => h.spawnFirePool), "Magma Salamander must lob mortar hazardZone");
  eng.hazardZones[0].charge = eng.hazardZones[0].duration + 0.1;
  eng.updateHazardZones(0.05);
  assert.ok(eng.poisonClouds.some((c) => c.from === "enemy" && c.element === "fire"), "Mortar detonation must spawn enemy fire pool");

  // 4. Blood Cultist 3-shot fan + heals injured Commander
  const cultist = eng.spawnEnemy("blood_cultist", "normal", 1820, 1070);
  const bCmd = eng.spawnEnemy("blood_inquisitor", "normal", 1900, 980);
  bCmd.hp = Math.round(bCmd.maxHp * 0.5);
  const cmdHpBefore = bCmd.hp;
  eng.projectiles = [];
  eng.performEnemyAttack(cultist);
  assert.equal(eng.projectiles.filter((p) => p.sourceEnemy === cultist).length, 3, "Blood Cultist must fire 3-shot fan");
  assert.ok(bCmd.hp > cmdHpBefore, "Blood Cultist must heal injured Commander");

  // 5. Dread Lancer charge stops & stuns on hard obstacle
  eng.arenaProps = [{ id: 925, kind: "pillar", isObstacle: true, active: true, indestructible: true, x: 1700, y: 1200, radius: 52, hitFlash: 0 }];
  const lancer = eng.spawnEnemy("dread_lancer", "normal", 1620, 1200);
  lancer.enteredArena = true;
  lancer.chargeTimer = 0.8;
  lancer.chargeDirX = 1;
  lancer.chargeDirY = 0;
  for (let i = 0; i < 15; i++) {
    eng.updateEnemies(1 / 30, st);
    if (lancer.stunTimer > 0) break;
  }
  assert.ok(lancer.stunTimer >= 0.9 && lancer.chargeTimer === 0, "Dread Lancer must stop and stun on hitting hard obstacle");

  // 6. Plasma Tick gentle gravity pull during fuse
  eng.arenaProps = [];
  eng.hero.x = 1800;
  eng.hero.y = 1070;
  const tick = eng.spawnEnemy("plasma_tick", "normal", 1680, 1070);
  tick.enteredArena = true;
  tick.fuseMax = 1.0;
  tick.fuseTimer = 1.0;
  eng.updateEnemies(0.25, st);
  assert.ok(eng.hero.x < 1800, `Plasma Tick fuse must gently pull hero inward (was 1800, now ${eng.hero.x})`);
});

test("v0.7.0 M4 Regression: damageEnemy handles isCageSegment without NaN DPS, del_orbit 0.25s ICD, Gamble 1/167 + soft-pity threshold, and mLvl gem drop / uncapped iLvl", () => {
  // 1. Cage segment targeted by spark/damageEnemy delegates to damageCageSegment and never produces NaN DPS
  const eng = new H.HordeEngine({ rng: makeRng(9401) });
  eng.selectStarterWeapon("sword");
  eng.startMap(1, false);
  eng.enemies = [];
  const arch = eng.spawnEnemy("bone_gravedigger", "normal", 1710, 1070);
  arch.enteredArena = true;
  eng.hero.x = 1710;
  eng.hero.y = 1070;
  const cage = eng.spawnJarvanCage(arch, 1710, 1070);
  cage.phase = "active";
  cage.telegraphTimer = 0;

  const sparkGem = eng.grantGem("skill", "spark", false, 1);
  eng.socketGemUid(0, "skill", sparkGem.uid);
  const seg = cage.segments[0];
  const target = eng.pickTarget();
  assert.ok(target && target.isCageSegment, "Hero inside cage must pick a cage segment");
  eng.damageWindow = [];
  for (let i = 0; i < 3; i++) {
    eng.tryCastSpellSlot(eng.spellSlots[0], eng.getHeroStats(), seg, { forceFreeCast: true });
  }
  assert.equal(seg.active, false, "3 spark hits via damageEnemy must shatter targeted cage segment");
  assert.ok(Number.isFinite(eng.getCurrentDps()), `getCurrentDps() must stay finite (not NaN), got ${eng.getCurrentDps()}`);

  // 2. del_orbit runtime 0.25s ICD + Refresh-on-Recast + Impuls Odnowienia
  const engOrb = new H.HordeEngine({ rng: makeRng(9402) });
  engOrb.selectStarterWeapon("staff");
  engOrb.startMap(1, false);
  engOrb.enemies = [];
  const fb = engOrb.grantGem("skill", "fireball", false, 1);
  const delOrb = engOrb.grantGem("delivery", "del_orbit", false, 1);
  engOrb.socketGemUid(0, "skill", fb.uid);
  engOrb.socketGemUid(0, 0, delOrb.uid);
  const stOrb = { ...engOrb.getHeroStats(), critChance: 0 };
  const dummy = engOrb.spawnEnemy("basalt_golem", "normal", engOrb.hero.x + 152, engOrb.hero.y);
  dummy.hp = 50000; dummy.maxHp = 50000; dummy.armor = 0;

  engOrb.orbitals = [];
  engOrb.orbitSlotHitCd = new Map();
  engOrb.time = 5.0;
  engOrb.tryCastSpellSlot(engOrb.spellSlots[0], stOrb, dummy, { forceFreeCast: true });
  assert.equal(engOrb.orbitals.length, 3, "T1 del_orbit must spawn 3 orbs");
  assert.equal(engOrb.orbitals[0].hitIcd, 0.25, "del_orbit must enforce 0.25s shared per-slot ICD");

  // Snap two orbs onto dummy -> only 1 hit allowed per 0.25s window
  engOrb.orbitals[0].x = dummy.x; engOrb.orbitals[0].y = dummy.y - 20; engOrb.orbitals[0].angularSpeed = 0; engOrb.orbitals[0].angle = 0;
  engOrb.orbitals[1].x = dummy.x; engOrb.orbitals[1].y = dummy.y - 20; engOrb.orbitals[1].angularSpeed = 0; engOrb.orbitals[1].angle = 0;
  dummy.x = engOrb.hero.x + 152;
  dummy.y = engOrb.hero.y - 24 + dummy.size * 0.35;
  const hp0 = dummy.hp;
  engOrb.updateOrbitals(0.016, stOrb);
  const firstHitDmg = hp0 - dummy.hp;
  assert.ok(firstHitDmg > 0, "del_orbit orb must deal damage on contact");
  engOrb.time = 5.15; // +0.15s < 0.25s ICD
  engOrb.updateOrbitals(0.016, stOrb);
  assert.equal(dummy.hp, hp0 - firstHitDmg, "del_orbit 0.25s ICD must block second hit at +0.15s");
  engOrb.time = 5.26; // +0.26s >= 0.25s ICD
  engOrb.updateOrbitals(0.016, stOrb);
  assert.ok(dummy.hp < hp0 - firstHitDmg, "del_orbit must hit again after 0.25s ICD");

  // 3. Gamble 0.60% (1/167) Legendary rate, 4.20% Epic rate, and exact soft-pity threshold at roll 160
  const gEng = new H.HordeEngine({ rng: makeRng(9403), startInHideout: true });
  gEng.selectStarterWeapon("bow");
  gEng.level = 20;
  gEng.gold = 999999999;

  // Roll 159 (pity=158 -> 159): legChance = 0.006 (no pityBonus yet), rng = 0.007 gives Epic, NOT Legendary
  gEng.rng = () => 0.007;
  gEng.gamblePityCount = 158;
  const r159 = gEng.gambleVendorSlot("ring");
  assert.equal(r159.item.rarityKey, "epic", "Roll 159 at 0.007 must NOT get soft-pity Legendary");

  // Roll 160 (pity=159 -> 160): legChance = 0.006 + 0.0025 = 0.0085, rng = 0.007 gives Legendary!
  gEng.gamblePityCount = 159;
  const r160 = gEng.gambleVendorSlot("ring");
  assert.equal(r160.item.rarityKey, "legendary", "Roll 160 at 0.007 must trigger silent soft-pity Legendary");
  assert.equal(gEng.gamblePityCount, 0);

  // Monte Carlo rate check (2,000 rolls without pity reset drift -> reset pity each roll)
  const mcRng = makeRng(9404);
  gEng.rng = mcRng;
  let mcLeg = 0, mcEpic = 0;
  for (let i = 0; i < 2000; i++) {
    gEng.gamblePityCount = 0;
    const res = gEng.gambleVendorSlot("amulet");
    if (res.item.rarityKey === "legendary") mcLeg++;
    else if (res.item.rarityKey === "epic") mcEpic++;
  }
  assert.ok(mcLeg >= 4 && mcLeg <= 26, `2000 Gamble rolls at 0.60% should yield ~12 Legendaries, got ${mcLeg}`);
  assert.ok(mcEpic >= 55 && mcEpic <= 120, `2000 Gamble rolls at 4.20% should yield ~84 Epics, got ${mcEpic}`);

  // 4. Runtime mLvl gem drop scaling (mLvl 1 vs mLvl 100) + uncapped iLvl with reqLevel capped at 50 + flattened rarity scaling
  const t20Common = H.generateItem(20, "weapon", false, false, () => 0.5, { forcedWeaponClass: "sword", forcedRarityKey: "common" });
  const t20Leg = H.generateItem(20, "weapon", true, false, () => 0.5, { forcedWeaponClass: "sword", forcedRarityKey: "legendary" });
  assert.ok(t20Leg.itemLevel >= 90, `Tier 20 itemLevel must scale past 55 (>=90), got ${t20Leg.itemLevel}`);
  assert.equal(t20Leg.reqLevel, 50, "reqLevel must cap at MAX_PLAYER_LEVEL = 50 even on T20");
  const rarRatio = t20Leg.atk / Math.max(1, t20Common.atk);
  assert.ok(rarRatio >= 1.55 && rarRatio <= 1.75, `Flattened Legendary vs Common atk ratio must be ~1.65x (not 2.02x), got ${rarRatio.toFixed(2)}x`);

  const countRareGems = (tier) => {
    const e = new H.HordeEngine({ rng: makeRng(9406) });
    e.selectStarterWeapon("sword");
    e.startMap(tier, false);
    e._firstSkillDropped = true;
    e._firstSupportDropped = true;
    e.mapKills = 200;
    let gems = 0;
    for (let i = 0; i < 600; i++) {
      e.lootDrops = [];
      e.rollLoot({ x: 600, y: 600, rarity: "rare", name: "Czempion", key: "crypt_guard" }, {});
      for (const d of e.lootDrops) if (d.kind === "rune") gems++;
    }
    return gems;
  };
  const gemsT1 = countRareGems(1); // mLvl 1 -> 0.34x
  const gemsT21 = countRareGems(21); // mLvl 100 -> 1.35x
  assert.ok(gemsT21 > gemsT1 * 2.2, `High mLvl (T21=${gemsT21}) must drop significantly more gems than mLvl 1 (T1=${gemsT1})`);
});

test("v0.7.1 Anti-Infinite-Gold Economy: Gamble EV strictly < 65% of cost at Lv 1, 24, 50 & unified getItemSellValue", () => {
  assert.equal(H.SELL_PRICE_RATIO, 0.22);
  for (const lvl of [1, 12, 24, 50]) {
    const eng = new H.HordeEngine({ rng: makeRng(7100 + lvl), startInHideout: true });
    eng.selectStarterWeapon("sword");
    eng.level = lvl;
    eng.tier = Math.max(1, Math.round(lvl / 2));
    eng.gold = 999999999;
    const cost = eng.getVendorGambleCost();
    let totalSold = 0;
    const N = 300;
    for (let i = 0; i < N; i++) {
      eng.backpack = [];
      const res = eng.gambleVendorSlot("weapon");
      assert.ok(res.ok && res.item, `Gamble must succeed at Lv ${lvl}`);
      const goldBefore = eng.gold;
      const sellVal = H.getItemSellValue(res.item);
      assert.ok(eng.sellItemById(res.item.id), "Gambled item must sell cleanly");
      assert.equal(eng.gold - goldBefore, sellVal, "sellItemById must pay exact getItemSellValue");
      if (res.item.rarityKey === "common" || res.item.rarityKey === "rare") {
        assert.ok(sellVal < cost, `Lv ${lvl} ${res.item.rarityKey} sell (${sellVal}) must be strictly < Gamble cost (${cost})`);
      }
      totalSold += sellVal;
    }
    const avgReturnRatio = (totalSold / N) / cost;
    assert.ok(avgReturnRatio > 0.25 && avgReturnRatio < 0.65, `Lv ${lvl} Gamble avg sell ROI must be 0.25..0.65 (zero infinite gold), got ${(avgReturnRatio * 100).toFixed(1)}%`);
  }
});

test("v0.7.1 Decoupled mLvl (1,5,10,15...) + Underlevel Catch-Up XP (up to +150%) + Nightmare +80% XP", () => {
  for (const [tier, expected] of [[1, 1], [2, 5], [3, 10], [4, 15], [5, 20], [11, 50], [13, 60]]) {
    assert.equal(H.getMapMonsterLevel(tier, "normal"), expected);
    assert.equal(H.getMapMonsterLevel(tier, "hard"), expected);
    assert.equal(H.getMapMonsterLevel(tier, "nightmare"), expected);
  }

  // Underlevel catch-up XP: Lv 12 hero killing mLvl 20 mob gets +112% XP vs Lv 20 hero killing same mob
  const engLow = new H.HordeEngine({ rng: makeRng(7110) });
  engLow.selectStarterWeapon("bow");
  engLow.level = 12; engLow.xp = 0;
  engLow.startMap(5, false); // mLvl 20
  const mobLow = engLow.spawnEnemy("skeleton_grunt", "normal", 600, 600);
  mobLow.mLvl = 20; mobLow.xp = 100; mobLow.hp = 0;
  engLow.handleEnemyDeath(mobLow, {}, engLow.getHeroStats());

  const engEq = new H.HordeEngine({ rng: makeRng(7110) });
  engEq.selectStarterWeapon("bow");
  engEq.level = 20; engEq.xp = 0;
  engEq.startMap(5, false);
  const mobEq = engEq.spawnEnemy("skeleton_grunt", "normal", 600, 600);
  mobEq.mLvl = 20; mobEq.xp = 100; mobEq.hp = 0;
  engEq.handleEnemyDeath(mobEq, {}, engEq.getHeroStats());

  assert.ok(engLow.xp >= Math.round(engEq.xp * 2.0), `Underleveled Lv12 hero on mLvl20 must get >=2.0x catch-up XP (low=${engLow.xp}, eq=${engEq.xp})`);
});

test("v0.7.1 Faster Mobs + Tactical Flanking AI + Sprite-Aware Crowd Separation (no conga-line stack)", () => {
  const eng = new H.HordeEngine({ rng: makeRng(7120) });
  eng.selectStarterWeapon("bow");
  eng.startMap(6, false); // mLvl 25
  eng.arenaProps = [];
  eng.enemies = [];
  eng.hero.x = 1800; eng.hero.y = 1050;
  eng.hero.vx = 240; eng.hero.vy = 0;

  // Spawn 14 mobs stacked tightly at the same spot to verify crowd separation & flanking spread
  const foes = [];
  for (let i = 0; i < 14; i++) {
    const f = eng.spawnEnemy("skeleton_grunt", "normal", 1300 + (i % 3) * 6, 1050 + Math.floor(i / 3) * 6);
    f.enteredArena = true;
    foes.push(f);
  }
  assert.ok(foes[0].speed >= 120, `v0.7.1 mLvl 25 mobs must move briskly (>=120 px/s), got ${foes[0].speed}`);
  const st = eng.getHeroStats();
  for (let i = 0; i < 45; i++) eng.updateEnemies(1 / 30, st);

  // Measure vertical spread & average nearest-neighbor distance
  const ys = foes.map((f) => f.y);
  const ySpread = Math.max(...ys) - Math.min(...ys);
  let minPairSum = 0;
  for (let i = 0; i < foes.length; i++) {
    let best = Infinity;
    for (let j = 0; j < foes.length; j++) {
      if (i === j) continue;
      best = Math.min(best, Math.hypot(foes[i].x - foes[j].x, foes[i].y - foes[j].y));
    }
    minPairSum += best;
  }
  const avgNearest = minPairSum / foes.length;
  assert.ok(ySpread >= 120, `Flanking AI + separation must fan mobs vertically (>=120px spread), got ${ySpread.toFixed(1)}px`);
  assert.ok(avgNearest >= 50, `Sprite-aware separation must prevent stacking (avg nearest >=50px), got ${avgNearest.toFixed(1)}px`);
});

test("v0.7.1 Anti-Stomp Reactions (1.8s Global ICD, max 1/hit, status consumption) & Steep mLvl 60 Endgame Boss Scaling", () => {
  assert.equal(H.GLOBAL_REACTION_ICD, 1.8);
  const eng = new H.HordeEngine({ rng: makeRng(7130) });
  eng.selectStarterWeapon("hammer");
  eng.startMap(13, false); // mLvl 60!
  const boss60 = eng.spawnEnemy("skeleton_grunt", "boss", 900, 900);
  assert.ok(boss60.hp >= 120000, `mLvl 60 Normal Boss HP must be genuinely intimidating (>=120k), got ${boss60.hp}`);
  assert.ok(boss60.dmg >= 380, `mLvl 60 Normal Boss DMG must threaten underleveled heroes (>=380), got ${boss60.dmg}`);

  // Pile ALL 5 statuses onto 1 target and hit once -> strictly AT MOST 1 reaction fires, consumes statuses, and locks 1.8s Global ICD!
  const target = eng.spawnEnemy("basalt_golem", "normal", 800, 800);
  target.hp = 500000; target.maxHp = 500000;
  target.chillTimer = 4.0;
  target.burnTimer = 4.0;
  target.shockTimer = 4.0;
  target.bleedTimer = 4.0;
  target.poisonStacks = 5; target.poisonTimer = 4.0;
  target.sunderStacks = 3; target.sunderTimer = 4.0;

  eng.time = 20.0;
  const st = eng.getHeroStats();
  const rFirst = eng.tryTriggerElementalReactions(target, true, {}, st);
  assert.equal(rFirst.length, 1, `Single hit must trigger AT MOST 1 reaction (anti-7-reaction-stomp), got ${JSON.stringify(rFirst)}`);
  assert.ok(target.chillTimer > 0 && target.chillTimer < 4.0, "Triggered frost_shatter must shorten Chill timer by 30%");

  // Re-apply all statuses immediately; 1.0s later (< 1.8s Global ICD), ZERO reactions may fire!
  target.chillTimer = 4.0; target.burnTimer = 4.0; target.shockTimer = 4.0;
  eng.time = 21.0;
  const rBlocked = eng.tryTriggerElementalReactions(target, true, {}, st);
  assert.equal(rBlocked.length, 0, "Global 1.8s per-enemy reaction ICD must block chaining a 2nd reaction at +1.0s");

  // At +1.9s (>= 1.8s Global ICD), next distinct reaction (hellfire_burst) can fire & shortens burn + shock by 30%!
  eng.time = 21.9;
  const rSecond = eng.tryTriggerElementalReactions(target, false, {}, st);
  assert.deepEqual(rSecond, ["hellfire_burst"], "After 1.8s Global ICD, hellfire_burst should fire");
  assert.ok(target.burnTimer > 0 && Math.abs(target.burnTimer - 2.8) < 0.05, "hellfire_burst must shorten Burn by 30%");
  assert.ok(target.shockTimer > 0 && Math.abs(target.shockTimer - 2.8) < 0.05, "hellfire_burst must shorten Shock by 30%");
});





test("v0.8.0 Daggers Rebalance (+15% Evasion, +8% Move, competitive ATK) vs Warhammer", () => {
  const dagEng = new H.HordeEngine({ rng: makeRng(8001) });
  dagEng.selectStarterWeapon("daggers");
  const hamEng = new H.HordeEngine({ rng: makeRng(8001) });
  hamEng.selectStarterWeapon("warhammer");

  const dSt = dagEng.getHeroStats();
  const hSt = hamEng.getHeroStats();
  assert.equal(dSt.evasionPct, 0.15, "Daggers must grant permanent +15% Evasion");
  assert.equal(hSt.evasionPct, 0, "Warhammer must not have Daggers evasion");
  assert.ok(dSt.moveSpeed > hSt.moveSpeed * 1.06, `Daggers moveSpeed (${dSt.moveSpeed.toFixed(0)}) should beat Warhammer (${hSt.moveSpeed.toFixed(0)}) by ~8%`);
  assert.ok(dSt.attackDmg >= hSt.attackDmg * 0.68, `Daggers base ATK (${dSt.attackDmg}) should no longer suffer 2.2x penalty vs Warhammer (${hSt.attackDmg})`);

  // Verify Evasion actually avoids ~15% of incoming hits!
  dagEng.startMap(1, false);
  let dodges = 0;
  const trials = 1000;
  for (let i = 0; i < trials; i++) {
    dagEng.hero.hp = dSt.maxHp;
    dagEng.hero.invulnTimer = 0;
    dagEng.hero.barrier = 0;
    dagEng.hero.guardActive = 0;
    dagEng.damageHero(20, "physical", true, false);
    if (dagEng.hero.hp === dSt.maxHp) dodges++;
  }
  const dodgeRate = dodges / trials;
  assert.ok(dodgeRate >= 0.10 && dodgeRate <= 0.21, `Expected ~15% Evasion dodge rate, got ${(dodgeRate * 100).toFixed(1)}%`);
});

test("v0.8.0 Regression: Staff AoE projectile with bounce hits each of 3 AoE dummies AT MOST ONCE (ZERO double-damage!)", () => {
  const eng = new H.HordeEngine({ rng: makeRng(8002), startInHideout: true });
  eng.selectStarterWeapon("staff");
  eng.setDummyMode("trio");
  assert.equal(eng.hideoutDummies.length, 3, "Trio mode must spawn 3 AoE dummies");

  const hitCounts = new Map();
  const origDamageEnemy = eng.damageEnemy.bind(eng);
  eng.damageEnemy = (e, dmg, opts, st) => {
    if (e && e.isDummy) hitCounts.set(e.id, (hitCounts.get(e.id) || 0) + 1);
    return origDamageEnemy(e, dmg, opts, st);
  };

  // Fire a single Staff bolt with AoE splash + bounce directly at Dummy #0
  eng.enemies = eng.hideoutDummies;
  const d0 = eng.hideoutDummies[0];
  eng.projectiles = [];
  eng.spawnHeroProjectile(d0, {
    startX: d0.x - 90,
    startY: d0.y - 44,
    angle: 0,
    speed: 620,
    dmg: 50,
    color: "#a78bfa",
    radius: 12,
    aoeRadius: 120,
    bouncesLeft: 2,
    isStaffBolt: true,
    life: 1.5
  });

  const st = eng.getHeroStats();
  for (let step = 0; step < 60; step++) {
    eng.updateProjectiles(1 / 60, st);
  }
  assert.ok(hitCounts.size >= 2, `Staff AoE bolt should hit multiple clustered dummies (hit ${hitCounts.size})`);
  for (const [id, cnt] of hitCounts.entries()) {
    assert.equal(cnt, 1, `Dummy ${id} was hit ${cnt} times by a single Staff bolt (expected strictly 1 — ZERO double-hit!)`);
  }
});

test("v0.8.0 Tactical Stronger/Smaller Horde, Wider Separation, and Berserk Elites (+1 bonus Żar Ignisa)", () => {
  const eng = new H.HordeEngine({ rng: makeRng(8003) });
  eng.selectStarterWeapon("sword");
  eng.activeMapConfig.mods = [ContentCatalog.MAP_MODS_V2.find((m) => m.id === "berserk_elites")].filter(Boolean);
  eng.startMap(1, true);
  eng.enemies = [];

  // 1. Scale check: v0.8.0 normal HP >= 100 (scaled by mob hpMul), XP >= 22
  const norm = eng.spawnEnemy(H.BIOMES[0].mobs[0], "normal", 1100, 800);
  assert.ok(norm.maxHp >= 100, `v0.8.0 normal mob HP should be boosted +38% (>=100, got ${norm.maxHp})`);
  assert.ok(norm.xp >= 22, `v0.8.0 normal mob XP should be boosted +42% (>=22, got ${norm.xp})`);

  // 2. Berserk Elites: Rare below 50% HP enrages (_isBerserk = true) and drops +1 Żar Ignisa on death!
  const champ = eng.spawnEnemy(H.BIOMES[0].mobs[0], "rare", eng.hero.x + 220, eng.hero.y);
  champ.hp = Math.floor(champ.maxHp * 0.40);
  eng.updateEnemies(0.05, eng.getHeroStats());
  assert.equal(champ._isBerserk, true, "Rare below 50% HP with berserk_elites mod must enrage!");

  eng.lootDrops = [];
  eng.handleEnemyDeath(champ, eng.getHeroStats());
  const emberDrops = eng.lootDrops.filter((d) => d.kind === "ember");
  const totalEmbersDropped = emberDrops.reduce((s, d) => s + (d.amount || 0), 0);
  assert.ok(totalEmbersDropped >= 1, `Berserk Champion kill must drop at least +1 bonus Żar Ignisa (got ${totalEmbersDropped})`);
});

test("v0.8.0 Juiced Scaling Breach Rewards (Brąz → Otchłań) & 2x Vendor Gamble Cost", () => {
  const eng = new H.HordeEngine({ rng: makeRng(8004) });
  eng.selectStarterWeapon("bow");

  // 2x Gamble cost check
  const gCost = eng.getVendorGambleCost();
  assert.ok(gCost >= 200, `v0.8.0 Gamble cost must be at least 200g (got ${gCost})`);

  // Compare Plain T1 Normal Bronze Breach vs Juiced Cursed Nightmare Abyss Breach!
  eng.difficulty = "normal";
  eng.mapRarity = "normal";
  eng.mapMods = [];
  const bronze = eng.computeBreachRewards(10, 0);
  assert.equal(bronze.rankId, "bronze");
  assert.equal(bronze.itemCount, 1);
  assert.ok(bronze.embers >= 1 && bronze.essence >= 1, "Even Bronze Breach must award Forge currencies");

  eng.difficulty = "nightmare";
  eng.mapRarity = "cursed";
  eng.mapMods = (ContentCatalog.MAP_MODS_V2 || []).slice(0, 6);
  const abyss = eng.computeBreachRewards(30, 5);
  assert.equal(abyss.rankId, "abyss", `Expected Abyss rank for juiced Breach (got ${abyss.rankId}, score ${abyss.score})`);
  assert.equal(abyss.itemCount, 3, "Abyss Breach must award 3 curated >= Rare items");
  assert.ok(abyss.juiceMul >= 2.0, `Expected high juiceMul >= 2.0 (got ${abyss.juiceMul})`);
  assert.ok(abyss.totalGold > bronze.totalGold * 3, "Juiced Abyss Breach gold must vastly exceed Bronze");
  assert.ok(abyss.embers > bronze.embers * 2 && abyss.essence > bronze.essence * 2, "Juiced Abyss Breach must shower Forge currencies");
});

test("v0.8.0 Kuźnia Ignisa: Progressive Map Unlocks (1..14), All 12 Equipment/Gem Recipes, Anti-OP Caps, DPS Boost & Save/Load", () => {
  const eng = new H.HordeEngine({ rng: makeRng(8005) });
  eng.selectStarterWeapon("sword");
  eng.gold = 999999;
  eng.ignisEmbers = 2000;
  eng.runeEssence = 2000;

  // 1. Fresh hero (0 maps cleared): Map 1 recipes unlocked; Map 3/5/6/8/10/12/14 locked!
  const u0 = eng.getForgeUnlocks();
  assert.equal(u0.byId.temper_item.unlocked, true);
  assert.equal(u0.byId.salvage_item.unlocked, true);
  assert.equal(u0.byId.gem_quality.unlocked, true);
  assert.equal(u0.byId.gem_crush.unlocked, true);
  assert.equal(u0.byId.reforge_affixes.unlocked, false);
  assert.equal(u0.byId.upgrade_rarity.unlocked, false);
  assert.equal(u0.byId.empower_item.unlocked, false);
  assert.equal(u0.byId.reroll_power.unlocked, false);
  assert.equal(u0.byId.gem_resonance.unlocked, false);
  assert.equal(u0.byId.gem_craft_targeted.unlocked, false);
  assert.equal(u0.byId.gem_crown.unlocked, false);

  // Blocked while locked
  const wpn = eng.equipment.weapon;
  assert.equal(eng.forgeReforgeItem(wpn.id).ok, false);
  assert.equal(eng.forgeUpgradeRarity(wpn.id).ok, false);

  // 2. Temper weapon up to normal max (+3) and confirm getHeroStats ATK increases by +21%!
  const atkBefore = eng.getHeroStats().attackDmg;
  assert.equal(eng.forgeTemperItem(wpn.id).ok, true);
  assert.equal(eng.forgeTemperItem(wpn.id).ok, true);
  assert.equal(eng.forgeTemperItem(wpn.id).ok, true);
  assert.equal(wpn.forgeTier, 3);
  assert.equal(eng.forgeTemperItem(wpn.id).ok, false, "Non-empowered item must cap at +3 Forge Tier!");
  assert.ok(eng.getHeroStats().attackDmg > atkBefore, "Tempering weapon must visibly boost Hero ATK!");

  // 3. Unlock all milestones by clearing Map 14
  eng.clearedTiers[14] = true;
  eng.highestTier = 15;
  const u14 = eng.getForgeUnlocks();
  assert.equal(u14.byId.reroll_power.unlocked, true);
  assert.equal(u14.byId.gem_crown.unlocked, true);

  // 4. Upgrade rarity: common -> rare -> epic, and STRICTLY BLOCK epic -> legendary!
  assert.equal(wpn.rarityKey, "common");
  assert.equal(eng.forgeUpgradeRarity(wpn.id).ok, true);
  assert.equal(wpn.rarityKey, "rare");
  assert.equal(eng.forgeUpgradeRarity(wpn.id).ok, true);
  assert.equal(wpn.rarityKey, "epic");
  assert.equal(eng.forgeUpgradeRarity(wpn.id).ok, false, "Anti-OP: Upgrade Rarity MUST stop at Epic!");

  // 5. Reforge affixes preserves forgeTier & rarity
  assert.equal(eng.forgeReforgeItem(wpn.id).ok, true);
  assert.equal(wpn.forgeTier, 3);
  assert.equal(wpn.rarityKey, "epic");

  // 6. Empower item grants Poświata, Power, and raises maxForgeTier 3 -> 5!
  assert.equal(eng.forgeEmpowerItem(wpn.id).ok, true);
  assert.equal(wpn.isEmpowered, true);
  assert.equal(wpn.maxForgeTier, 5);
  assert.ok(wpn.power && wpn.power.id, "Empowered item must roll an Item Power");
  assert.equal(eng.forgeTemperItem(wpn.id).ok, true);
  assert.equal(eng.forgeTemperItem(wpn.id).ok, true);
  assert.equal(wpn.forgeTier, 5);
  assert.equal(eng.forgeTemperItem(wpn.id).ok, false, "Empowered item must cap at +5 Forge Tier!");

  // 7. Reroll Power strictly capped at 2/2 ("Zahartowany na Stałe" anti-OP!)
  const p0 = wpn.power.id;
  assert.equal(eng.forgeRerollPower(wpn.id).ok, true);
  assert.notEqual(wpn.power.id, p0, "Reroll Power must pick a different Power");
  assert.equal(eng.forgeRerollPower(wpn.id).ok, true);
  assert.equal(wpn.powerRerolls, 2);
  assert.equal(eng.forgeRerollPower(wpn.id).ok, false, "Anti-OP: Reroll Power must cap at 2/2!");

  // 8. Salvage blocks equipped items, succeeds on backpack items and awards Embers!
  assert.equal(eng.forgeSalvageItem(wpn.id).ok, false, "Cannot salvage equipped item");
  const trash = H.generateItem(3, "ring", false, false, eng.rng, { forcedRarityKey: "epic", forceEmpowered: false });
  eng.backpack.push(trash);
  const embBefore = eng.ignisEmbers;
  const salvRes = eng.forgeSalvageItem(trash.id);
  assert.equal(salvRes.ok, true);
  assert.equal(eng.ignisEmbers, embBefore + 7, "Salvaging Epic item must grant +7 Embers");

  // 9. Gem Forge: Quality +20% boosts DPS, Transmute, Resonance T1->T5, Targeted Craft, Awaken +25% (max 1/chain), Crush!
  eng.level = 20;
  const sk = eng.grantGem("skill", "fireball", false, 1);
  const skGem = eng.getGemByUid(sk.uid);
  const raw0 = eng.computeGemDamagePreview(skGem).standalone.rawHit;
  for (let i = 0; i < 4; i++) assert.equal(eng.forgeQualityGem(skGem.uid).ok, true);
  assert.equal(skGem.quality, 20);
  assert.equal(eng.forgeQualityGem(skGem.uid).ok, false, "Regular quality polish must cap at +20%");
  const raw20 = eng.computeGemDamagePreview(skGem).standalone.rawHit;
  assert.ok(raw20 >= Math.floor(raw0 * 1.11), `Gem +20% Quality must boost skill rawHit by +12% (${raw0} -> ${raw20})`);

  // Awaken to +25% + verify max 1 Awakened per chain!
  assert.equal(eng.forgeAwakenGem(skGem.uid).ok, true);
  assert.equal(skGem.awakened, true);
  assert.equal(skGem.quality, 25);

  const sup = eng.grantGem("delivery", "del_multi", false, 1);
  const supGem = eng.getGemByUid(sup.uid);
  eng.socketGemUid(0, 0, supGem.uid);
  for (let i = 0; i < 4; i++) assert.equal(eng.forgeQualityGem(supGem.uid).ok, true);
  assert.equal(eng.forgeAwakenGem(supGem.uid).ok, false, "Anti-OP: Max 1 Awakened gem per Spell Chain!");

  // Resonance T1 -> T5 & Transmute
  for (let t = 2; t <= 5; t++) {
    assert.equal(eng.forgeUpgradeGemTier(skGem.uid).ok, true);
    assert.equal(skGem.tier, t);
  }
  assert.equal(eng.forgeUpgradeGemTier(skGem.uid).ok, false, "Cannot upgrade past T5");

  const prevGemId = skGem.gemId;
  assert.equal(eng.forgeTransmuteGem(skGem.uid).ok, true);
  assert.notEqual(skGem.gemId, prevGemId, "Transmute must change gemId");
  assert.equal(skGem.tier, 5, "Transmute must preserve Tier");
  assert.equal(skGem.quality, 25, "Transmute must preserve Quality");

  // Targeted Craft & Crush
  const craftRes = eng.forgeCraftTargetedGem("skill_lightning");
  assert.equal(craftRes.ok, true);
  const crafted = eng.getGemByUid(craftRes.gemUid);
  assert.ok(crafted && crafted.kind === "skill" && crafted.tier === 1);
  const essBefore = eng.runeEssence;
  assert.equal(eng.forgeCrushGem(crafted.uid).ok, true);
  assert.equal(eng.runeEssence, essBefore + 5, "Crushing T1 0% gem must grant +5 Essence");

  // 10. Save/Load persistence of currencies & forged gear/gems!
  const store = {};
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  try {
    eng.save();
    const eng2 = new H.HordeEngine({ rng: makeRng(8005) });
    assert.equal(eng2.ignisEmbers, eng.ignisEmbers);
    assert.equal(eng2.runeEssence, eng.runeEssence);
    assert.equal(eng2.equipment.weapon.forgeTier, 5);
    assert.equal(eng2.equipment.weapon.powerRerolls, 2);
    const loadedSk = eng2.getGemByUid(skGem.uid);
    assert.equal(loadedSk.quality, 25);
    assert.equal(loadedSk.awakened, true);
  } finally {
    if (prevLS === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLS;
  }
});

test("v0.9.0 Partia 1 Boss Overhaul: clean boss archetype (no suicide/backward kite), unpacked multi-frame sheets, animLockTimer, and 5 bosses x 3 attacks + Phase 2", () => {
  const root = path.resolve(__dirname, "..");
  const js = fs.readFileSync(path.join(root, "scripts", "horde_game.js"), "utf8")
    + "\n" + fs.readFileSync(path.join(root, "scripts", "modules", "horde_renderer.js"), "utf8")
    + "\n" + fs.readFileSync(path.join(root, "scripts", "modules", "horde_app.js"), "utf8");
  assert.ok(!/ctx\.(shadowBlur|filter)\s*=/.test(js), "scripts/horde_game.js must stay 100% free of ctx.shadowBlur / ctx.filter");

  // 1. Metadata & 9 unpacked multi-frame boss sheets on disk + preloaded
  const expectedBosses = [
    { id: "SkeletonKing", baseSpeed: 120, baseRange: 150, facesLeft: false, idleFrames: 4, attackFrames: 3 },
    { id: "MagmaColossus", baseSpeed: 116, baseRange: 165, facesLeft: true, idleFrames: 4, attackFrames: 3 },
    { id: "ShadowGargoyle", baseSpeed: 135, baseRange: 145, facesLeft: true, idleFrames: 4, attackFrames: 3 },
    { id: "Ignis", baseSpeed: 118, baseRange: 158, facesLeft: true, idleFrames: 4, attackFrames: 3, specialFrames: 2 },
    { id: "UfoLichwaly", baseSpeed: 128, baseRange: 260, facesLeft: true, idleFrames: 4, attackFrames: 3 }
  ];
  for (let i = 0; i < 5; i++) {
    const b = H.BIOMES[i].boss;
    const exp = expectedBosses[i];
    assert.equal(b.id, exp.id);
    assert.equal(b.baseSpeed, exp.baseSpeed);
    assert.equal(b.baseRange, exp.baseRange);
    assert.equal(b.facesLeft, exp.facesLeft);
    assert.equal(b.idleFrames, exp.idleFrames);
    assert.ok(fs.existsSync(path.join(root, b.idleSheet)), `Missing ${b.idleSheet}`);
    assert.ok(fs.existsSync(path.join(root, b.attackSheet)), `Missing ${b.attackSheet}`);
    assert.equal(b.attackFrames, exp.attackFrames);
    assert.ok(js.includes(b.idleSheet), `${b.idleSheet} must be in preload`);
    assert.ok(js.includes(b.attackSheet), `${b.attackSheet} must be in preload`);
    if (exp.specialFrames) {
      assert.ok(fs.existsSync(path.join(root, b.specialSheet)), `Missing ${b.specialSheet}`);
      assert.equal(b.specialFrames, exp.specialFrames);
      assert.ok(js.includes(b.specialSheet), `${b.specialSheet} must be in preload`);
    }
  }

  // 2. Bug #1: Clean boss archetype across all 5 tiers (no volatile_bomber/keepDistance/heavy_ranged inheritance)
  for (let tier = 1; tier <= 5; tier++) {
    const eng = new H.HordeEngine({ rng: makeRng(9000 + tier) });
    eng.selectStarterWeapon("sword");
    eng.startMap(tier, false);
    eng.enemies = [];
    eng.spawnRifts = [];
    eng.spawnMapBoss();
    const boss = eng.enemies.find((e) => e.rarity === "boss");
    assert.ok(boss, `Tier ${tier} boss must spawn`);
    assert.equal(boss.role, "boss");
    assert.equal(boss.tacticalRole, "boss");
    assert.equal(boss.behavior, null);
    assert.equal(boss.hasTelegraph, false);
    assert.equal(boss.size, 248);
    assert.equal(boss.atkCd, 1.85);
    assert.equal(boss.bossSigTimer, 3.0);
    assert.equal(boss.bossSigIndex, 0);
    assert.equal(boss.speed, expectedBosses[tier - 1].baseSpeed);
    assert.equal(boss.range, expectedBosses[tier - 1].baseRange);

    // Place hero close (120px) and verify boss neither kites backwards (SkeletonKing) nor self-destructs (Magma/Ignis) nor heavy-aims (UFO)
    boss.enteredArena = true;
    boss.x = eng.hero.x + 120;
    boss.y = eng.hero.y;
    const xBefore = boss.x;
    for (let k = 0; k < 10; k++) eng.updateEnemies(0.05, eng.getHeroStats());
    assert.ok(boss.hp > 0, `Tier ${tier} boss must never self-destruct as volatile_bomber`);
    assert.equal(boss.fuseTimer, 0);
    assert.equal(boss.aimTimer, 0);
    if (tier === 1) {
      assert.ok(boss.x <= xBefore + 2, `SkeletonKing must NOT kite backwards away from hero (${xBefore} -> ${boss.x})`);
    }
  }

  // 3. Bug #3: animLockTimer & boss never stuck in "hurt" / "special"
  {
    const eng = new H.HordeEngine({ rng: makeRng(9010) });
    eng.selectStarterWeapon("sword");
    eng.startMap(4, false); // Ignis
    eng.enemies = [];
    eng.spawnMapBoss();
    const boss = eng.enemies.find((e) => e.rarity === "boss");
    const grunt = eng.spawnEnemy("crypt_guard", "normal", eng.hero.x + 400, eng.hero.y);
    grunt.enteredArena = true;
    const st = eng.getHeroStats();

    boss.anim = "idle";
    eng.damageEnemy(boss, 50, { element: "physical", allowCrit: false }, st);
    assert.equal(boss.anim, "idle", "Boss must NEVER be forced into hurt anim");
    assert.ok(boss.hitFlash > 0, "Boss still gets additive hitFlash");

    eng.damageEnemy(grunt, 15, { element: "physical", allowCrit: false }, st);
    assert.equal(grunt.anim, "hurt");
    assert.ok(grunt.animLockTimer > 0.15);
    for (let k = 0; k < 6; k++) eng.updateEnemies(0.05, st);
    assert.equal(grunt.anim, "idle", "Non-boss hurt anim must reset to idle when animLockTimer expires");

    eng.triggerBossSignatureAttack(boss, 0);
    assert.equal(boss.anim, "special");
    assert.equal(boss.animLockTimer, 0.85);
    for (let k = 0; k < 20; k++) eng.updateEnemies(0.05, st);
    assert.equal(boss.anim, "idle", "Boss special anim must unlock back to idle after 0.85s");
  }

  // 4. Bug #2 & #4: drawEnemy multi-frame sheet slicing, facing flip, kinetics, and drawHazard 4 shapes
  {
    const drawCalls = [];
    const scaleCalls = [];
    const makeMockCtx = () => ({
      save() {}, restore() {}, translate() {}, rotate() {},
      scale(sx, sy) { scaleCalls.push([sx, sy]); },
      beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, quadraticCurveTo() {}, quadraticCurveTo() {},
      fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, setLineDash() {}, fillText() {},
      measureText(t) { return { width: String(t || "").length * 8 }; },
      createLinearGradient() { return { addColorStop() {} }; },
      createRadialGradient() { return { addColorStop() {} }; },
      drawImage(...args) { drawCalls.push(args); }
    });
    const fakeImages = new Map([
      ["img/enemies/sheets/boss_skeleton_king_idle_sheet.png", { complete: true, naturalWidth: 1396, naturalHeight: 526 }],
      ["img/enemies/sheets/boss_ignis_idle_sheet.png", { complete: true, naturalWidth: 1476, naturalHeight: 384 }],
      ["img/enemies/sheets/boss_ignis_attack_sheet.png", { complete: true, naturalWidth: 1107, naturalHeight: 384 }],
      ["img/enemies/sheets/boss_ignis_special_sheet.png", { complete: true, naturalWidth: 738, naturalHeight: 384 }],
      ["img/UfoLichwaly.png", { complete: true, naturalWidth: 512, naturalHeight: 512 }],
      ["img/vfx/v3/telegraph_sigil_sheet.png", { complete: true, naturalWidth: 1536, naturalHeight: 256 }]
    ]);
    const stubRenderer = {
      _enemyHpTrail: new WeakMap(),
      getImg(src) { return fakeImages.get(src) || null; },
      drawV055Sheet: H.HordeRenderer.prototype.drawV055Sheet,
      drawV070Sheet() { return false; },
      getV070SheetMeta() { return null; },
      drawEnemyStatuses() {}
    };

    const skBoss = { id: 1, rarity: "boss", x: 1000, y: 800, hp: 2000, maxHp: 2000, es: 0, maxEs: 0, size: 248, facing: -1, anim: "idle", animTimer: 0, walkPhase: 1.2, hitFlash: 0, phase2: false, bossData: H.BIOMES[0].boss, mods: [] };
    H.HordeRenderer.prototype.drawEnemy.call(stubRenderer, makeMockCtx(), skBoss, 0.5, null, 0.016, { x: 800, y: 800 });
    assert.ok(scaleCalls.some(([sx]) => sx === -1), "SkeletonKing (facesLeft:false) must flip when facing < 0");
    const skDraw = drawCalls.find((a) => a[0].naturalWidth === 1396);
    assert.ok(skDraw && Math.abs(skDraw[3] - 349) < 0.1, "SkeletonKing idle sheet must slice 1396/4 = 349px frame width");

    drawCalls.length = 0;
    scaleCalls.length = 0;
    const igBoss = { id: 2, rarity: "boss", x: 1000, y: 800, hp: 900, maxHp: 2000, es: 0, maxEs: 0, size: 248, facing: 1, anim: "special", animTimer: 0.5, walkPhase: 0, hitFlash: 0, phase2: true, bossData: H.BIOMES[3].boss, mods: [] };
    H.HordeRenderer.prototype.drawEnemy.call(stubRenderer, makeMockCtx(), igBoss, 0.5, null, 0.016, { x: 1200, y: 800 });
    assert.ok(scaleCalls.some(([sx]) => sx === -1), "Ignis (facesLeft:true) must flip when facing > 0");
    const igDraw = drawCalls.find((a) => a[0].naturalWidth === 738);
    assert.ok(igDraw && Math.abs(igDraw[3] - 369) < 0.1 && igDraw[1] === 369, "Ignis special anim must slice 2-frame special_sheet (frame 1 at x=369)");

    // Verify drawHazard handles all 4 shapes cleanly
    for (const shape of ["circle", "cone", "donut", "lane"]) {
      H.HordeRenderer.prototype.drawHazard.call(stubRenderer, makeMockCtx(), {
        x: 1000, y: 900, shape, radius: 220, innerRadius: 110, angle: 0.5, halfArc: 1.0, length: 340, halfWidth: 38,
        charge: 0.4, duration: 1.0, label: "TEST", color: "#ef4444", pullHero: shape === "circle"
      }, 1.0);
    }
  }

  // 5. All 5 Bosses x 3 Signature Attacks + Phase 2 mechanics
  // 5a. SkeletonKing (P0 cone + P2 double, P1 10->14 piercing spears, P2 Falanga cap <= 6 adds)
  {
    const eng = new H.HordeEngine({ rng: makeRng(9101) });
    eng.selectStarterWeapon("sword");
    eng.startMap(1, false);
    eng.enemies = [];
    eng.spawnRifts = [];
    eng.spawnMapBoss();
    const boss = eng.enemies.find((e) => e.rarity === "boss");

    eng.hazardZones = [];
    eng.triggerBossSignatureAttack(boss, 0);
    assert.equal(eng.hazardZones.length, 1);
    assert.equal(eng.hazardZones[0].shape, "cone");
    assert.equal(eng.hazardZones[0].halfArc, 1.25);
    assert.equal(eng.hazardZones[0].radius, 255);
    assert.equal(eng.hazardZones[0].vfxOnBoom, "corpse_boom");

    eng.projectiles = [];
    eng.triggerBossSignatureAttack(boss, 1);
    assert.equal(eng.projectiles.length, 10, "P1 must fire 10 piercing bone spears");
    assert.ok(eng.projectiles.every((p) => p.pierce && p.statusOnHit === "bleed"));

    // Pre-populate 5 adds so P2 Falanga respects max 6 non-boss cap!
    for (let k = 0; k < 5; k++) eng.spawnEnemy("crypt_guard", "normal", 1300 + k * 20, 1070);
    eng.hazardZones = [];
    eng.triggerBossSignatureAttack(boss, 2);
    const liveAdds = eng.enemies.filter((e) => e.rarity !== "boss").length;
    assert.ok(liveAdds <= 6, `Falanga Krypty must cap live adds at <=6, got ${liveAdds}`);
    assert.equal(eng.hazardZones.length, 2, "Falanga Krypty must also spawn 2 Bone Tomb circles");

    // Phase 2 upgrades
    boss.phase2 = true;
    eng.hazardZones = [];
    eng.triggerBossSignatureAttack(boss, 0);
    assert.equal(eng.hazardZones.length, 2, "Phase 2 Rozległe Cięcie must queue 2nd sweep");
    assert.equal(eng.hazardZones[1].duration, 1.45);
    eng.projectiles = [];
    eng.triggerBossSignatureAttack(boss, 1);
    assert.equal(eng.projectiles.length, 14, "Phase 2 Kościana Nowa must fire 14 spears");
  }

  // 5b. MagmaColossus (P0 leap + magma pool, P1 donut safe inside innerRadius, P2 fissure + P2 prongs)
  {
    const eng = new H.HordeEngine({ rng: makeRng(9102) });
    eng.selectStarterWeapon("sword");
    eng.startMap(2, false);
    eng.enemies = [];
    eng.spawnRifts = [];
    eng.spawnMapBoss();
    const boss = eng.enemies.find((e) => e.rarity === "boss");
    eng.hero.x = 1710; eng.hero.y = 1070;

    eng.hazardZones = [];
    eng.poisonClouds = [];
    eng.triggerBossSignatureAttack(boss, 0);
    assert.equal(eng.hazardZones.length, 1);
    assert.equal(eng.hazardZones[0].leaveMagmaPool, true);
    assert.equal(eng.hazardZones[0].vfxOnBoom, "meteor_drop");
    eng.updateHazardZones(1.0);
    assert.ok(eng.poisonClouds.some((c) => c.from === "enemy" && c.element === "fire"), "Skok Magmowy must leave magma burn pool");

    // Donut safe inside innerRadius!
    eng.hazardZones = [];
    eng.triggerBossSignatureAttack(boss, 1);
    assert.equal(eng.hazardZones[0].shape, "donut");
    assert.equal(eng.hazardZones[0].innerRadius, 112);
    assert.equal(eng.hazardZones[0].radius, 265);
    eng.hero.x = boss.x + 50;
    eng.hero.y = boss.y;
    const hpInsideBefore = eng.hero.hp;
    eng.updateHazardZones(1.05);
    assert.equal(eng.hero.hp, hpInsideBefore, "Hero standing inside donut innerRadius (<112px) must take ZERO damage");

    boss.phase2 = true;
    eng.hazardZones = [];
    eng.triggerBossSignatureAttack(boss, 2);
    assert.equal(eng.hazardZones.length, 12, "Phase 2 Erupcja Szczeliny must fire 3 prongs x 4 blasts = 12");
  }

  // 5c. ShadowGargoyle (P0 flank blink + cone, P1 lifesteal blood rings, P2 7->10 bat volley)
  {
    const eng = new H.HordeEngine({ rng: makeRng(9103) });
    eng.selectStarterWeapon("sword");
    eng.startMap(3, false);
    eng.enemies = [];
    eng.spawnRifts = [];
    eng.spawnMapBoss();
    const boss = eng.enemies.find((e) => e.rarity === "boss");
    const bx0 = boss.x;

    eng.hazardZones = [];
    eng.triggerBossSignatureAttack(boss, 0);
    assert.notEqual(boss.x, bx0, "ShadowGargoyle P0 must blink near hero flank");
    assert.equal(eng.hazardZones[0].shape, "cone");
    assert.equal(eng.hazardZones[0].duration, 0.78);

    boss.hp = Math.round(boss.maxHp * 0.6);
    eng.hazardZones = [];
    eng.triggerBossSignatureAttack(boss, 1);
    assert.equal(eng.hazardZones.length, 3);
    assert.equal(eng.hazardZones[0].lifestealBoss, true);
    eng.hero.x = eng.hazardZones[0].x;
    eng.hero.y = eng.hazardZones[0].y;
    eng.hero.invulnTimer = 0;
    const bossHpBeforeHeal = boss.hp;
    eng.updateHazardZones(1.5);
    assert.ok(boss.hp > bossHpBeforeHeal, "ShadowGargoyle Krwawe Pierścienie must heal boss 12% of damage dealt");

    eng.projectiles = [];
    eng.triggerBossSignatureAttack(boss, 2);
    assert.equal(eng.projectiles.length, 7);
    boss.phase2 = true;
    eng.projectiles = [];
    eng.triggerBossSignatureAttack(boss, 2);
    assert.equal(eng.projectiles.length, 10);
  }

  // 5d. Ignis (P0 +/x lanes, P1 pullHeroToBoss chain + Anvil Smash, P2 2->3 anchored flame lasers)
  {
    const eng = new H.HordeEngine({ rng: makeRng(9104) });
    eng.selectStarterWeapon("sword");
    eng.startMap(4, false);
    eng.enemies = [];
    eng.spawnRifts = [];
    eng.spawnMapBoss();
    const boss = eng.enemies.find((e) => e.rarity === "boss");

    eng.hazardZones = [];
    eng.triggerBossSignatureAttack(boss, 0);
    assert.equal(eng.hazardZones.length, 4);
    assert.ok(eng.hazardZones.every((z) => z.shape === "lane" && z.length === 360 && z.halfWidth === 38));

    // P1 Chain pull on unguarded hit
    eng.projectiles = [];
    eng.hazardZones = [];
    eng.hero.x = boss.x - 240;
    eng.hero.y = boss.y;
    eng.hero.guardActive = 0;
    eng.hero.invulnTimer = 0;
    eng.triggerBossSignatureAttack(boss, 1);
    assert.equal(eng.projectiles.length, 1);
    assert.equal(eng.projectiles[0].pullHeroToBoss, true);
    const st = eng.getHeroStats();
    for (let k = 0; k < 20; k++) eng.updateProjectiles(0.03, st);
    assert.ok(Math.hypot(eng.hero.x - boss.x, eng.hero.y - boss.y) < 120, "Unguarded Ignis chain hit must pull hero toward Ignis");
    assert.ok(eng.hazardZones.some((z) => z.radius === 150 && z.duration === 0.95), "Ignis chain pull must trigger 0.95s Anvil Smash circle");

    eng.enemyLasers = [];
    eng.triggerBossSignatureAttack(boss, 2);
    assert.equal(eng.enemyLasers.length, 2, "Ignis Dysze Pieca must spawn 2 opposite anchored flame jets");
    assert.equal(eng.enemyLasers[0].anchorToSource, true);
    boss.phase2 = true;
    eng.enemyLasers = [];
    eng.triggerBossSignatureAttack(boss, 2);
    assert.equal(eng.enemyLasers.length, 3, "Phase 2 Ignis Dysze Pieca must spawn 3 flame jets");
  }

  // 5e. UfoLichwaly (P0 2->4 lasers, P1 Gravity Well pullHero, P2 6->8 meteors + 8-orb Plasma Ring) + Phase 2 Trigger
  {
    const eng = new H.HordeEngine({ rng: makeRng(9105) });
    eng.selectStarterWeapon("sword");
    eng.startMap(5, false);
    eng.enemies = [];
    eng.spawnRifts = [];
    eng.spawnMapBoss();
    const boss = eng.enemies.find((e) => e.rarity === "boss");
    boss.enteredArena = true;

    eng.enemyLasers = [];
    eng.triggerBossSignatureAttack(boss, 0);
    assert.equal(eng.enemyLasers.length, 2);

    // P1 Gravity Well pulls hero inward during charge
    eng.hazardZones = [];
    eng.hero.x = boss.x - 200;
    eng.hero.y = boss.y;
    const dStart = Math.hypot(eng.hero.x - boss.x, eng.hero.y - boss.y);
    eng.triggerBossSignatureAttack(boss, 1);
    assert.equal(eng.hazardZones[0].pullHero, true);
    eng.updateHazardZones(0.4);
    const dAfter = Math.hypot(eng.hero.x - boss.x, eng.hero.y - boss.y);
    assert.ok(dAfter < dStart - 20, `Studnia Grawitacji must pull hero inward (${dStart.toFixed(1)} -> ${dAfter.toFixed(1)})`);

    // Phase 2 trigger (<50% HP): speed +20%, knockback out of 260px, bossSigCd 3.3s, max 4 adds (<=6 total)
    eng.enemies = [boss];
    for (let k = 0; k < 3; k++) eng.spawnEnemy("orbital_drone", "normal", 1200 + k * 20, 1000);
    const speedBeforeP2 = boss.speed;
    eng.hero.x = boss.x - 80;
    eng.hero.y = boss.y;
    boss.hp = Math.floor(boss.maxHp * 0.45);
    eng.updateEnemies(0.05, eng.getHeroStats());
    assert.equal(boss.phase2, true);
    assert.equal(boss.speed, Math.round(speedBeforeP2 * 1.20));
    assert.ok(Math.hypot(eng.hero.x - boss.x, eng.hero.y - boss.y) >= 255, "Phase 2 trigger must knock hero back ~260px");
    const nonBossAdds = eng.enemies.filter((e) => e.rarity !== "boss").length;
    assert.ok(nonBossAdds <= 6, `Phase 2 adds must respect <=6 total cap, got ${nonBossAdds}`);

    eng.hazardZones = [];
    eng.projectiles = [];
    eng.triggerBossSignatureAttack(boss, 2);
    assert.equal(eng.hazardZones.length, 8, "Phase 2 Deszcz Meteorów must spawn 8 strikes");
    assert.equal(eng.projectiles.length, 8, "Phase 2 Deszcz Meteorów must also fire 8-orb Plasma Ring");
  }
});

test("Kuźnia Ignisa QoL & Economy: Reforge Roll Ranges, Boosted Yields, Bulk Salvage & ~50% Reduced Drops", () => {
  const eng = new H.HordeEngine({ rng: makeRng(9901) });
  eng.selectStarterWeapon("sword");
  eng.clearedTiers[14] = true;
  eng.highestTier = 15;
  eng.gold = 999999;
  eng.ignisEmbers = 99999;
  eng.runeEssence = 99999;

  // 1. getForgeReforgeRanges(item) accurately bounds repeated forgeReforgeItem rolls across slots & upgrades
  const testSpecs = [
    { slot: "weapon", opts: { forcedWeaponClass: "sword", forcedRarityKey: "epic", itemLevel: 25 }, upgrade: 1, forgeTier: 3 },
    { slot: "weapon", opts: { forcedWeaponClass: "daggers", forcedRarityKey: "legendary", itemLevel: 40 }, upgrade: 0, forgeTier: 5 },
    { slot: "shield", opts: { forcedOffhandSubtype: "quiver", forcedRarityKey: "rare", itemLevel: 18 }, upgrade: 0, forgeTier: 2 },
    { slot: "shield", opts: { forcedOffhandSubtype: "focus", forcedRarityKey: "epic", itemLevel: 30 }, upgrade: 1, forgeTier: 1 },
    { slot: "shield", opts: { forcedOffhandSubtype: "shield", forcedRarityKey: "rare", itemLevel: 12 }, upgrade: 0, forgeTier: 3 },
    { slot: "helmet", opts: { forcedRarityKey: "epic", itemLevel: 22 }, upgrade: 0, forgeTier: 2 },
    { slot: "armor", opts: { forcedRarityKey: "legendary", itemLevel: 50 }, upgrade: 1, forgeTier: 4 },
    { slot: "boots", opts: { forcedRarityKey: "rare", itemLevel: 15 }, upgrade: 0, forgeTier: 1 },
    { slot: "amulet", opts: { forcedRarityKey: "epic", itemLevel: 35 }, upgrade: 0, forgeTier: 3 },
    { slot: "ring", opts: { forcedRarityKey: "legendary", itemLevel: 45 }, upgrade: 1, forgeTier: 2 }
  ];

  for (const spec of testSpecs) {
    const it = H.generateItem(5, spec.slot, spec.upgrade > 0, spec.upgrade > 0, eng.rng, spec.opts);
    it.upgrade = spec.upgrade;
    it.forgeTier = spec.forgeTier;
    eng.backpack.push(it);
    const ranges = eng.getForgeReforgeRanges(it);
    assert.ok(ranges && Object.keys(ranges).length > 0, `Ranges must exist for ${spec.slot}`);
    for (const [k, r] of Object.entries(ranges)) {
      assert.ok(r.min <= r.current && r.current <= r.max, `Initial ${spec.slot}.${k}=${r.current} must be within [${r.min}, ${r.max}]`);
    }
    for (let rep = 0; rep < 30; rep++) {
      assert.equal(eng.forgeReforgeItem(it.id).ok, true);
      const eff = eng.getEffectiveStats(it);
      const updatedRanges = eng.getForgeReforgeRanges(it);
      for (const [k, r] of Object.entries(updatedRanges)) {
        assert.equal(r.min, ranges[k].min);
        assert.equal(r.max, ranges[k].max);
        assert.ok(r.min <= eff[k] && eff[k] <= r.max, `Reforge #${rep} ${spec.slot}.${k}=${eff[k]} out of [${r.min}, ${r.max}]`);
      }
    }
  }
  const uniq = H.generateItem(5, "weapon", true, true, eng.rng, { forcedWeaponClass: "sword" });
  uniq.uniqueId = "test_unique";
  assert.equal(eng.getForgeReforgeRanges(uniq), null, "Uniques must not expose reforge ranges");

  // 2. Boosted Salvage & Gem Crush yields
  eng.backpack = [];
  const yCommon = H.generateItem(1, "ring", false, false, eng.rng, { forcedRarityKey: "common", forceEmpowered: false });
  const yRare = H.generateItem(1, "ring", false, false, eng.rng, { forcedRarityKey: "rare", forceEmpowered: false });
  const yEpic = H.generateItem(1, "ring", false, false, eng.rng, { forcedRarityKey: "epic", forceEmpowered: false });
  const yEmp = H.generateItem(1, "ring", false, false, eng.rng, { forcedRarityKey: "rare", forceEmpowered: true });
  const yLeg = H.generateItem(1, "ring", false, false, eng.rng, { forcedRarityKey: "legendary", forceEmpowered: false });
  const yUniq = { ...yLeg, id: "uniq_yield_test", uniqueId: "blood_cleaver", isUnique: true };
  assert.equal(eng.getForgeSalvageYield(yCommon), 2);
  assert.equal(eng.getForgeSalvageYield(yRare), 4);
  assert.equal(eng.getForgeSalvageYield(yEpic), 7);
  assert.equal(eng.getForgeSalvageYield(yEmp), 14);
  assert.equal(eng.getForgeSalvageYield(yLeg), 14);
  assert.equal(eng.getForgeSalvageYield(yUniq), 18);
  assert.equal(eng.getForgeCrushGemYield({ tier: 1, quality: 0 }), 5);
  assert.equal(eng.getForgeCrushGemYield({ tier: 2, quality: 10 }), 12);
  assert.equal(eng.getForgeCrushGemYield({ tier: 5, quality: 25 }), 30);

  // 3. Bulk Salvage ("common_rare" & "all") strictly protects equipped gear, stash, epics, legendaries, uniques & empowered items!
  const eqWeaponId = eng.equipment.weapon.id;
  const stashItem = H.generateItem(2, "armor", false, false, eng.rng, { forcedRarityKey: "common", forceEmpowered: false });
  eng.stash = [stashItem];
  eng.backpack = [yCommon, yRare, yEmp, yEpic, yLeg, yUniq];

  const prevCR = eng.getForgeBulkSalvagePreview("common_rare");
  assert.equal(prevCR.count, 2, "common_rare preview must target only non-empowered common & rare backpack items");
  assert.equal(prevCR.embersTotal, 6, "2 (common) + 4 (rare) = 6 embers");

  const embBeforeCR = eng.ignisEmbers;
  const resCR = eng.forgeSalvageBulk("common_rare");
  assert.equal(resCR.ok, true);
  assert.equal(resCR.count, 2);
  assert.equal(resCR.embersGained, 6);
  assert.equal(eng.ignisEmbers, embBeforeCR + 6);
  assert.equal(eng.backpack.length, 4, "Empowered Rare, Epic, Legendary & Unique must remain in backpack");
  assert.ok(eng.backpack.some((i) => i.id === yEmp.id), "Empowered Rare must be preserved by common_rare bulk salvage");
  assert.ok(eng.backpack.some((i) => i.id === yEpic.id), "Epic must be preserved by common_rare bulk salvage");
  assert.equal(eng.equipment.weapon.id, eqWeaponId, "Equipped weapon must remain untouched");
  assert.equal(eng.stash.length, 1, "Stash must remain untouched");

  const prevAll = eng.getForgeBulkSalvagePreview("all");
  assert.equal(prevAll.count, 4);
  assert.equal(prevAll.embersTotal, 14 + 7 + 14 + 18); // 53
  const embBeforeAll = eng.ignisEmbers;
  const resAll = eng.forgeSalvageBulk("all");
  assert.equal(resAll.ok, true);
  assert.equal(resAll.count, 4);
  assert.equal(resAll.embersGained, 53);
  assert.equal(eng.ignisEmbers, embBeforeAll + 53);
  assert.equal(eng.backpack.length, 0);
  assert.equal(eng.equipment.weapon.id, eqWeaponId, "Equipped weapon must remain untouched after salvage all");
  assert.equal(eng.stash.length, 1, "Stash must remain untouched after salvage all");
  assert.equal(eng.forgeSalvageBulk("all").ok, false, "Empty backpack bulk salvage must return ok: false");

  // 4. T1 Normal Breach & Boss Forge Currency Baseline (v0.9.5 Endgame-scaled formula at mLvl 1)
  eng.tier = 1;
  eng.difficulty = "normal";
  eng.mapRarity = "normal";
  eng.mapMods = [];
  const brT1 = eng.computeBreachRewards(10, 0);
  assert.equal(brT1.embers, 2, "T1 Normal Bronze Breach must yield 2 Embers");
  assert.equal(brT1.essence, 2, "T1 Normal Bronze Breach must yield 2 Essence");

  eng.startMap(1, false);
  eng.lootDrops = [];
  eng.handleBossDefeated({ x: 800, y: 800, rarity: "boss", name: "Król Szkieletów", key: "skeleton_king" });
  const bossEmbers = eng.lootDrops.filter((d) => d.kind === "ember").reduce((s, d) => s + (d.amount || 0), 0);
  const bossEssence = eng.lootDrops.filter((d) => d.kind === "essence").reduce((s, d) => s + (d.amount || 0), 0);
  assert.equal(bossEmbers, 5, "T1 Normal Boss must drop 5 Embers");
  assert.equal(bossEssence, 4, "T1 Normal Boss must drop 4 Essence");
});

test("v0.9.0 Partia 2: 3-Ring Encirclement, 2-Pass Mass-Weighted Separation, Hero Cushion, Pursuit Surge, Anti-Kite, Tactical Parry, Flasks & Floating Text Coalescing", () => {
  // 1. 3-Ring Encirclement & 2-Pass Separation (16 melee enemies spread around hero without clumping & respect hero cushion)
  const eng = new H.HordeEngine({ rng: makeRng(9901) });
  eng.selectStarterWeapon("sword");
  eng.startMap(1, false);
  eng.enemies = [];
  eng.arenaProps = [];
  eng.hero.x = 1600;
  eng.hero.y = 1000;
  eng.hero.vx = 200;
  eng.hero.vy = 0;

  const melees = [];
  for (let i = 0; i < 16; i++) {
    const m = eng.spawnEnemy("crypt_guard", "normal", 1615 + (i % 4) * 2, 1005 + Math.floor(i / 4) * 2);
    m.enteredArena = true;
    melees.push(m);
  }
  const st = eng.getHeroStats();
  eng.slotAssignTimer = 0;
  for (let k = 0; k < 25; k++) eng.updateEnemies(1 / 30, st);

  const innerCount = melees.filter((m) => m.slotRing === "inner").length;
  const stagingCount = melees.filter((m) => m.slotRing === "staging").length;
  assert.equal(innerCount, 8, `Expected 8 Inner Ring claimers, got ${innerCount}`);
  assert.equal(stagingCount, 8, `Expected 8 Staging Ring overflow mobs, got ${stagingCount}`);

  // Verify inner slots are in [92..112px] and staging slots at ~170px, and mobs are spread across quadrants (not clumped)
  let qRight = 0, qLeft = 0, qUp = 0, qDown = 0;
  for (const m of melees) {
    const dSlot = Math.hypot(m.slotX - eng.hero.x, m.slotY - eng.hero.y);
    if (m.slotRing === "inner") {
      assert.ok(dSlot >= 90 && dSlot <= 114, `Inner slot distance must be 92-112px, got ${dSlot.toFixed(1)}`);
    } else {
      assert.ok(dSlot >= 165 && dSlot <= 175, `Staging slot distance must be ~170px, got ${dSlot.toFixed(1)}`);
    }
    const dHero = Math.hypot(m.x - eng.hero.x, m.y - eng.hero.y);
    const expectedCushion = Math.max(42, (eng.hero.radius || 22) + (m.radius || 36) * 0.72);
    assert.ok(dHero >= expectedCushion - 1.5, `Hero cushion must keep mob >= ${expectedCushion.toFixed(1)}px away, got ${dHero.toFixed(1)}`);
    if (m.slotX > eng.hero.x + 20) qRight++;
    if (m.slotX < eng.hero.x - 20) qLeft++;
    if (m.slotY > eng.hero.y + 20) qDown++;
    if (m.slotY < eng.hero.y - 20) qUp++;
  }
  assert.ok(qRight >= 3 && qLeft >= 3 && qUp >= 3 && qDown >= 3, "16 melee enemies must encircle all 4 quadrants around hero");

  // Verify minimum pairwise separation (no two mobs stacked on exact same point)
  let minPairDist = Infinity;
  for (let i = 0; i < melees.length; i++) {
    for (let j = i + 1; j < melees.length; j++) {
      minPairDist = Math.min(minPairDist, Math.hypot(melees[i].x - melees[j].x, melees[i].y - melees[j].y));
    }
  }
  assert.ok(minPairDist >= 30, `Mobs must stay separated instead of clumping on one point (minPairDist=${minPairDist.toFixed(1)})`);

  // Verify Mid Ring (commander) & Outer Firing Arc (ranged)
  const cmd = eng.spawnEnemy("catacomb_marshal", "rare", 1700, 1000);
  const archer = eng.spawnEnemy("bone_archer", "normal", 1900, 1000);
  cmd.enteredArena = true;
  archer.enteredArena = true;
  eng.slotAssignTimer = 0;
  eng.updateEnemies(1 / 30, st);
  assert.equal(cmd.slotRing, "mid");
  const dCmdSlot = Math.hypot(cmd.slotX - eng.hero.x, cmd.slotY - eng.hero.y);
  assert.ok(dCmdSlot >= 178 && dCmdSlot <= 227, `Mid Ring slot must be 180-225px, got ${dCmdSlot.toFixed(1)}`);
  assert.equal(archer.slotRing, "outer");
  const dArchSlot = Math.hypot(archer.slotX - eng.hero.x, archer.slotY - eng.hero.y);
  assert.ok(dArchSlot >= 293 && dArchSlot <= 387, `Outer Firing Arc slot must be 295-385px, got ${dArchSlot.toFixed(1)}`);

  // 2. Distance-Scaled Pursuit Surge + Velocity-Lead Ranged Shots + Anti-Kite Pounce + Bow/Staff Trim
  assert.equal(eng.getEnemyPursuitSpeedMult(archer, 120), 1.0, "d <= 240px must return strictly 1.0");
  assert.equal(eng.getEnemyPursuitSpeedMult(archer, 240), 1.0, "d == 240px must return strictly 1.0");
  const mult500 = eng.getEnemyPursuitSpeedMult(archer, 500);
  assert.ok(mult500 > 1.35 && mult500 < 1.45, `d = 500px pursuit surge must be ~1.397, got ${mult500}`);
  assert.ok(eng.getEnemyPursuitSpeedMult(archer, 700) <= 1.55 + 1e-9, "Pursuit surge caps at +55% (1.55)");

  // Velocity-lead ranged shot: hero moving upward (vy = -300) causes archer at right to aim upward (proj.vy < 0)
  eng.enemies = [];
  eng.projectiles = [];
  eng.hero.x = 1200;
  eng.hero.y = 1000;
  eng.hero.vx = 0;
  eng.hero.vy = -350;
  const sniper = eng.spawnEnemy("bone_archer", "normal", 1550, 1000);
  eng.performEnemyAttack(sniper);
  const aimedProj = eng.projectiles.find((p) => p.sourceEnemy === sniper);
  assert.ok(aimedProj, "Archer must fire projectile");
  const noLeadDy = (eng.hero.y - 42) - (sniper.y - sniper.size * 0.42);
  const noLeadAng = Math.atan2(noLeadDy, eng.hero.x - (sniper.x + sniper.facing * 20));
  const actualAng = Math.atan2(aimedProj.vy, aimedProj.vx);
  assert.ok(aimedProj.vy < Math.sin(noLeadAng) * sniper.projSpeed - 15, `Projectile must lead hero upward velocity (vy=${aimedProj.vy.toFixed(1)}, actualAng=${actualAng.toFixed(3)}, noLead=${noLeadAng.toFixed(3)})`);

  // Anti-Kite Pounce: assassin at 350px with pounceCd <= 0 enters 0.45s pounceWindup then leaps
  eng.enemies = [];
  eng.hero.vx = 0;
  eng.hero.vy = 0;
  const stalker = eng.spawnEnemy("shadow_stalker", "normal", 1550, 1000);
  stalker.enteredArena = true;
  stalker.pounceCd = 0;
  eng.updateEnemies(1 / 30, st);
  assert.ok(stalker.pounceWindup > 0.35 && stalker.pounceWindup <= 0.45, `Stalker at 350px must enter 0.45s pounceWindup, got ${stalker.pounceWindup}`);
  assert.ok(stalker.pounceCd >= 5.4 && stalker.pounceCd <= 7.1, `pounceCd must reset to 5.5-7.0s, got ${stalker.pounceCd}`);
  for (let k = 0; k < 22; k++) eng.updateEnemies(1 / 30, st);
  assert.ok(stalker.x < 1450, `Stalker must leap rapidly toward hero after windup (was 1550, now ${stalker.x})`);

  // Bow & Staff gentle trim
  eng.selectStarterWeapon("bow");
  assert.equal(eng.getHeroStats().reach, 600, "Bow reach must be trimmed to 600px");
  eng.selectStarterWeapon("staff");
  assert.equal(eng.getHeroStats().reach, 560, "Staff reach must be trimmed to 560px");

  // 3. Tactical Parry (Perfect Parry at 0.15s vs Standard Guard at 0.50s vs Whiffed Guard)
  const pEng = new H.HordeEngine({ rng: makeRng(9902) });
  pEng.selectStarterWeapon("warhammer"); // Base 8.0s Guard CD
  pEng.startMap(1, false);
  pEng.enemies = [];
  pEng.hero.invulnTimer = 0;
  pEng.hero.barrier = 0;
  pEng.hero.hp = pEng.hero.maxHp;

  // 3a. Whiffed Guard -> full 8.5s CD, 0 barrier, ZERO Counter Buff
  assert.equal(pEng.triggerGuard(), true);
  assert.ok(Math.abs(pEng.hero.guardCd - 8.5) < 0.05, `Non-sword base Guard CD must be 8.5s, got ${pEng.hero.guardCd}`);
  assert.equal(pEng.hero.counterBuff, 0, "Whiffed guard must grant ZERO counterBuff");
  assert.equal(pEng.hero.barrier, 0, "Whiffed guard must grant ZERO initial barrier");
  for (let k = 0; k < 20; k++) pEng.step(1 / 30); // let 0.55s guard window expire
  assert.equal(pEng.hero.guardActive, 0);
  assert.equal(pEng.hero.counterBuff, 0, "Whiffed guard must still have ZERO counterBuff after expiry");

  // 3b. Perfect Parry at 0.15s -> 90% DR, 35% CD refund (floor >= 3.0s), +35% DMG / +12% Crit for 3.5s, 10% barrier, stuns attacker 0.9s
  pEng.hero.guardCd = 0;
  pEng.hero.barrier = 0;
  pEng.hero.hp = pEng.hero.maxHp;
  pEng.floatingTexts = [];
  const attacker1 = pEng.spawnEnemy("crypt_guard", "normal", pEng.hero.x + 80, pEng.hero.y);
  attacker1.enteredArena = true;
  pEng.triggerGuard();
  for (let k = 0; k < 3; k++) pEng.step(0.05); // 0.15s -> Perfect Parry window (0..0.26s)
  const cdBeforeParry = pEng.hero.guardCd;
  const hpBeforeParry = pEng.hero.hp;
  const barBeforeParry = pEng.hero.barrier;
  pEng.damageHero(100, "physical", true, false, attacker1);
  // 90% DR on 100 -> 10 dmg absorbed by 10% barrier -> 0 HP lost!
  assert.equal(pEng.hero.hp, hpBeforeParry, "Perfect Parry must block 90% damage cleanly with barrier");
  assert.ok(pEng.hero.barrier > barBeforeParry, "Perfect Parry must grant 10% Max HP barrier (net positive after 10 dmg)");
  assert.ok(Math.abs(pEng.hero.guardCd - Math.max(3.0, cdBeforeParry * 0.65)) < 0.15, `Perfect Parry must refund 35% of remaining Guard CD (${Math.max(3.0, cdBeforeParry * 0.65).toFixed(2)} vs ${pEng.hero.guardCd.toFixed(2)})`);
  assert.ok(pEng.hero.counterBuff >= 3.4, `Perfect Parry must grant 3.5s Counter Buff, got ${pEng.hero.counterBuff}`);
  const parrySt = pEng.getHeroStats();
  assert.ok(parrySt.attackDmg > 12 * 1.25, "Perfect Parry Counter Buff must grant +35% DMG");
  assert.ok(attacker1.stunTimer >= 0.85, `Perfect Parry must stun attacker for 0.9s, got ${attacker1.stunTimer}`);
  assert.ok(pEng.floatingTexts.some((ft) => ft.text.includes("IDEALNA PARADA!")), "Perfect Parry must show IDEALNA PARADA! text");

  // 3c. Standard Guard at 0.40s -> 55% DR on 1st hit, NO CD refund, +15% DMG / 0% Crit for 2.0s, 4% barrier
  pEng.hero.guardCd = 0;
  pEng.hero.guardActive = 0;
  pEng.hero.counterBuff = 0;
  pEng.hero.counterDmgBonus = 0;
  pEng.hero.counterCritBonus = 0;
  pEng.hero.barrier = 0;
  pEng.hero.hp = pEng.hero.maxHp;
  const attacker2 = pEng.spawnEnemy("crypt_guard", "normal", pEng.hero.x + 180, pEng.hero.y);
  pEng.triggerGuard();
  for (let k = 0; k < 8; k++) pEng.step(0.05); // 0.40s -> Standard Guard window (0.26..0.55s)
  const cdBeforeStd = pEng.hero.guardCd;
  const expectedBarBeforeStd = pEng.hero.barrier;
  pEng.damageHero(100, "physical", true, false, attacker2);
  // 55% DR -> 45 dmg taken against (barrier + 4% barrier)
  const stStd = pEng.getHeroStats();
  const expectedAddedBar = Math.round(pEng.hero.maxHp * 0.04);
  const expectedTotalBar = expectedBarBeforeStd + expectedAddedBar;
  const expectedStdDmg = Math.max(1, Math.round(100 * (1 - stStd.dmgReduction) * (stStd.dmgTakenMul || 1) * 0.45));
  const expectedHpLost = Math.max(0, expectedStdDmg - expectedTotalBar);
  assert.equal(pEng.hero.hp, pEng.hero.maxHp - expectedHpLost, "Standard Guard must apply 55% DR on 1st hit");
  assert.equal(pEng.hero.guardCd, cdBeforeStd, "Standard Guard must NOT refund Guard CD");
  assert.ok(pEng.hero.counterBuff >= 1.9 && pEng.hero.counterBuff <= 2.05, "Standard Guard must grant 2.0s Counter Buff");
  assert.equal(pEng.hero.counterDmgBonus, 0.15, "Standard Guard Counter Buff must be +15% DMG");
  assert.equal(pEng.hero.counterCritBonus, 0, "Standard Guard Counter Buff must grant 0% Crit");

  // 4. Speed Flask [Q] & Life Flask [H] Rebalance
  const fEng = new H.HordeEngine({ rng: makeRng(9903) });
  fEng.selectStarterWeapon("sword");
  fEng.startMap(1, false);
  fEng.enemies = [];
  fEng.hero.lifeFlask = 0;
  fEng.hero.speedFlask = 0;
  const killTest = (rarity) => {
    const mob = fEng.spawnEnemy("crypt_guard", rarity, 800, 800);
    fEng.handleEnemyDeath(mob, { source: "basic" }, fEng.getHeroStats());
  };
  killTest("normal");
  assert.equal(fEng.hero.lifeFlask, 4);
  assert.equal(fEng.hero.speedFlask, 3);
  killTest("magic");
  assert.equal(fEng.hero.lifeFlask, 4 + 8);
  assert.equal(fEng.hero.speedFlask, 3 + 6);
  killTest("rare");
  assert.equal(fEng.hero.lifeFlask, 4 + 8 + 20);
  assert.equal(fEng.hero.speedFlask, 3 + 6 + 16);
  killTest("boss");
  assert.equal(fEng.hero.lifeFlask, 4 + 8 + 20 + 50);
  assert.equal(fEng.hero.speedFlask, 3 + 6 + 16 + 40);

  // Speed Flask use: 3.5s duration, 6.5s CD
  fEng.hero.speedFlask = 100;
  assert.equal(fEng.useSpeedFlask(), true);
  assert.equal(fEng.hero.speedBuff, 3.5);
  assert.equal(fEng.hero.speedFlaskCd, 6.5);
  assert.equal(fEng.useSpeedFlask(), false, "Speed Flask cannot be reused during 6.5s CD");

  // Life Flask use: 30% instant + 20% HoT over 2.0s, 1.5s CD
  fEng.hero.lifeFlask = 100;
  fEng.hero.hp = 10;
  const maxHpF = fEng.hero.maxHp;
  assert.equal(fEng.useLifeFlask(), true);
  assert.equal(fEng.hero.hp, 10 + Math.round(maxHpF * 0.30), "Life Flask must heal 30% Max HP instantly");
  assert.equal(fEng.hero.lifeFlaskHotTimer, 2.0);
  assert.ok(Math.abs(fEng.hero.lifeFlaskHotRate - (maxHpF * 0.20) / 2.0) < 0.01);
  assert.equal(fEng.hero.lifeFlaskCd, 1.5);
  assert.equal(fEng.useLifeFlask(), false, "Life Flask cannot be reused during 1.5s CD");
  for (let k = 0; k < 42; k++) fEng.step(0.05); // 2.1s -> full HoT applied
  assert.ok(Math.abs(fEng.hero.hp - (10 + Math.round(maxHpF * 0.30) + maxHpF * 0.20)) < 2.5, "Life Flask HoT must heal +20% Max HP over 2s");

  // Boss-fight passive trickle (+2.0/s while bossActive && !bossDefeated)
  fEng.state = "running";
  fEng._victoryTimer = 0;
  fEng.hero.lifeFlask = 20;
  fEng.bossActive = true;
  fEng.bossDefeated = false;
  for (let k = 0; k < 40; k++) fEng.step(0.05); // 2.0s -> +4.0 charges
  assert.ok(Math.abs(fEng.hero.lifeFlask - 24.0) < 0.15, `Boss trickle must add +2.0/s life flask charges (got ${fEng.hero.lifeFlask})`);

  // 5. Floating Text Coalescing ("ZABLOKOWANO!" x5 -> 1 entry "ZABLOKOWANO! ×5")
  fEng.floatingTexts = [];
  for (let k = 0; k < 5; k++) {
    fEng.addFloatingText(500, 500, "ZABLOKOWANO!", "#38bdf8", 18, 0.9);
  }
  const blockEntries = fEng.floatingTexts.filter((ft) => ft.baseText === "ZABLOKOWANO!");
  assert.equal(blockEntries.length, 1, "Rapid identical status texts must coalesce into 1 entry");
  assert.equal(blockEntries[0].count, 5);
  assert.equal(blockEntries[0].text, "ZABLOKOWANO! ×5");
});

test("v0.9.0 Partia 3: Two-Stage Arena Clear, Physical Exit Portal, Manual Loot Summary, Safe Cancel/Confirm, Epic Level-Up & Zero shadowBlur", () => {
  // 1. Boss death with remaining alive mobs enters arenaClearPhase === "cleanup", keeps exitPortal === null,
  //    does NOT end the map, and does NOT auto-vacuum ground lootDrops (even after >5s!).
  const eng = new H.HordeEngine({ rng: makeRng(9951) });
  eng.selectStarterWeapon("sword");
  eng.tier = 1;
  eng.highestTier = 1;
  eng.startMap(1, false);
  eng.enemies = [];
  eng.lootDrops = [];

  const strayA = eng.spawnEnemy("crypt_guard", "normal", 1200, 1000);
  const strayB = eng.spawnEnemy("crypt_guard", "normal", 1300, 1050);
  const boss = eng.spawnEnemy("crypt_guard", "boss", 1700, 1000, { bossData: eng.getBiome().boss });
  eng.bossSpawned = true;
  eng.bossActive = true;

  eng.handleEnemyDeath(boss, { source: "basic" }, eng.getHeroStats());
  assert.equal(eng.bossDefeated, true, "Boss defeat must mark bossDefeated = true");
  assert.equal(eng.bossActive, false);
  assert.equal(eng.waveDone, true);
  assert.equal(eng.arenaClearPhase, "cleanup", "With remaining mobs alive, arenaClearPhase must enter 'cleanup'");
  assert.equal(eng.exitPortal, null, "Exit portal must NOT spawn while enemies remain alive");
  assert.equal(eng.state, "running", "Map must NOT end automatically after boss death");
  assert.equal(eng.highestTier, 1, "Next tier must NOT unlock before confirming Exit Portal");
  assert.ok(eng.lootDrops.length >= 4, "Boss loot must stay physically on the ground");

  // Step 6.5s away from loot -> items/gems/currencies far from hero must NOT auto-vacuum!
  const dropCountBeforeWait = eng.lootDrops.length;
  eng.hero.x = 300;
  eng.hero.y = 1500;
  for (let k = 0; k < 65; k++) eng.step(0.1);
  assert.equal(eng.state, "running", "Map must stay running during cleanup (no 2s auto-victory)");
  assert.equal(eng.lootDrops.length, dropCountBeforeWait, "Ground loot must NOT auto-vacuum after 5s");

  // 2. Killing the final remaining mobs transitions arenaClearPhase === "portal_ready" and spawns exitPortal at top-center of ARENA_BOX
  eng.handleEnemyDeath(strayA, { source: "basic" }, eng.getHeroStats());
  eng.step(0.05);
  assert.equal(eng.arenaClearPhase, "cleanup", "Still 1 stray mob alive -> remain in cleanup");
  assert.equal(eng.exitPortal, null);

  eng.handleEnemyDeath(strayB, { source: "basic" }, eng.getHeroStats());
  eng.step(0.05);
  assert.equal(eng.arenaClearPhase, "portal_ready", "Killing final mob must transition to 'portal_ready'");
  assert.ok(eng.exitPortal, "Exit portal must spawn once all enemies are defeated");
  const expectedPortalX = H.ARENA_BOX.minX + (H.ARENA_BOX.maxX - H.ARENA_BOX.minX) * 0.5;
  const expectedPortalY = H.ARENA_BOX.minY + 135;
  assert.equal(eng.exitPortal.x, expectedPortalX, "Exit portal must spawn horizontally centered in ARENA_BOX");
  assert.equal(eng.exitPortal.y, expectedPortalY, "Exit portal must spawn at top-center of ARENA_BOX (minY + 135)");
  assert.equal(eng.lootDrops.length >= dropCountBeforeWait, true, "Spawning exit portal must preserve ground lootDrops");

  // 3. getUncollectedValuableLootSummary() accurately counts Rare+/Gems/Forge currencies & gold
  eng.lootDrops = [];
  const commonIt = H.generateItem(1, "weapon", false, false, makeRng(11));
  commonIt.rarityKey = "common";
  const rareIt = H.generateItem(1, "weapon", true, false, makeRng(12));
  rareIt.rarityKey = "rare";
  const legIt = H.generateItem(1, "armor", true, false, makeRng(13));
  legIt.rarityKey = "legendary";
  eng.spawnItemDrop(1500, 900, false, false, 0, commonIt);
  eng.spawnItemDrop(1540, 900, true, false, 0, rareIt);
  eng.spawnItemDrop(1580, 900, true, false, 0, legIt);
  eng.spawnGemDrop(1620, 900, "skill");
  eng.spawnEmberDrop(1660, 900, 2);
  eng.spawnEssenceDrop(1700, 900, 2);
  eng.spawnGoldDrop(1740, 900, 45);

  const summary = eng.getUncollectedValuableLootSummary();
  assert.equal(summary.rarePlusGear, 2, "Summary must count Rare + Legendary items (exclude Common)");
  assert.equal(summary.gems, 1, "Summary must count ground Gems");
  assert.equal(summary.forgeCurrency, 2, "Summary must count Ember + Essence ground drops");
  assert.equal(summary.goldCount, 1, "Summary must count Gold ground drops");
  assert.equal(summary.total, 5, "Summary total must equal rarePlusGear + gems + forgeCurrency");

  // Walking into exitPortal triggers onExitPortalPrompt & cancelExitPortal sets cooldown + resumes
  let promptSummary = null;
  eng.onExitPortalPrompt = (s) => { promptSummary = s; };
  eng.hero.x = eng.exitPortal.x;
  eng.hero.y = eng.exitPortal.y;
  eng.step(0.05);
  assert.ok(promptSummary, "Stepping into Exit Portal must trigger onExitPortalPrompt");
  assert.equal(promptSummary.total, 5);
  assert.equal(eng.state, "paused");
  eng.cancelExitPortal();
  assert.equal(eng.state, "running");
  assert.ok(eng.exitPortal.promptCooldown >= 2.4 && eng.exitPortal.wasInside === true);

  // 4. confirmExitPortal() completes map victory cleanly & unlocks next tier WITHOUT vacuuming leftover ground items
  const backpackBeforeConfirm = eng.backpack.length;
  const gemsBeforeConfirm = eng.gemStash.length;
  const embersBeforeConfirm = eng.ignisEmbers;
  const goldBeforeConfirm = eng.gold;
  const leftDropsBeforeConfirm = eng.lootDrops.length;

  assert.equal(eng.confirmExitPortal(), true);
  assert.equal(eng.state, "map_complete", "confirmExitPortal must transition to map_complete");
  assert.equal(eng.clearedTiers[1], true, "confirmExitPortal must mark current tier cleared");
  assert.equal(eng.highestTier, 2, "confirmExitPortal must unlock next tier");
  assert.equal(eng.lootDrops.length, leftDropsBeforeConfirm, "confirmExitPortal must NOT vacuum leftover ground lootDrops");
  assert.equal(eng.backpack.length, backpackBeforeConfirm, "Uncollected ground gear must NOT auto-enter backpack");
  assert.equal(eng.gemStash.length, gemsBeforeConfirm, "Uncollected ground gems must NOT auto-enter gemStash");
  assert.equal(eng.ignisEmbers, embersBeforeConfirm, "Uncollected embers must NOT auto-collect");
  assert.equal(eng.gold, goldBeforeConfirm, "Uncollected gold must NOT auto-collect");

  // 5. Hero level-up creates levelUpFx (timer > 0) and rising golden rune particles without overlapping center-hero floating text
  const lvlEng = new H.HordeEngine({ rng: makeRng(9952) });
  lvlEng.selectStarterWeapon("staff");
  lvlEng.startMap(1, false);
  lvlEng.particles = [];
  lvlEng.floatingTexts = [];
  lvlEng.grantXp(lvlEng.xpToNext + 10);
  assert.equal(lvlEng.level, 2);
  assert.ok(lvlEng.levelUpFx && lvlEng.levelUpFx.timer > 0, "Level-up must initialize levelUpFx with timer > 0");
  assert.ok(lvlEng.levelUpFlashTimer > 0, "Level-up must trigger brief golden screen triumph flash");
  const runeParticles = lvlEng.particles.filter((p) => p.kind === "levelup_rune");
  assert.ok(runeParticles.length >= 30, `Level-up must spawn ~36 rising golden rune particles (got ${runeParticles.length})`);
  assert.equal(lvlEng.floatingTexts.some((ft) => ft.text.includes("POZIOM 2")), false, "Level-up must NOT spawn overlapping center-hero POZIOM floating text");

  // 6. Zero ctx.shadowBlur / ctx.filter in scripts/horde_game.js
  const jsSrc = fs.readFileSync(path.resolve(__dirname, "../scripts/horde_game.js"), "utf8")
    + "\n" + fs.readFileSync(path.resolve(__dirname, "../scripts/modules/horde_renderer.js"), "utf8");
  assert.equal(/ctx\.shadowBlur\s*=/.test(jsSrc), false, "Must NOT set ctx.shadowBlur in horde_game.js");
  assert.equal(/ctx\.filter\s*=/.test(jsSrc), false, "Must NOT set ctx.filter in horde_game.js");
});

test("v0.9.0 Partia 4: 6 Build-Defining Support Gems + Full 10 Active Skills x 8 Delivery Shapes Matrix", () => {
  const newGemIds = ["trig_echo", "trig_blood_sacrifice", "del_fork", "del_vortex", "eff_executioner", "eff_cursed_ground"];
  const jargonRe = /\b(APS|IIQ|IIR|CWDT|CoC|Alch\s*&\s*Go|Proliferacja)\b/i;

  // 1. Metadata, Polish text, icons on disk, Forge & Pool integration
  for (const id of newGemIds) {
    const r = H.RUNES[id];
    assert.ok(r, `Support gem ${id} must exist in RUNES`);
    assert.ok(["trigger", "delivery", "effect"].includes(r.slot), `${id} must have valid slot`);
    assert.equal(r.category, r.slot, `${id} category must match slot`);
    assert.ok(r.name && !jargonRe.test(r.name), `${id} name must be clean Polish`);
    for (let t = 1; t <= 5; t++) {
      const desc = r.desc(t);
      const stat = r.shortStat(t);
      assert.ok(desc && !jargonRe.test(desc), `${id} T${t} desc must have zero forbidden jargon: ${desc}`);
      assert.ok(stat && !jargonRe.test(stat), `${id} T${t} shortStat must have zero forbidden jargon: ${stat}`);
    }
    const iconAbs = path.resolve(__dirname, "..", r.icon);
    assert.equal(fs.existsSync(iconAbs), true, `${id} icon must exist on disk: ${r.icon}`);
  }

  const poolEng = new H.HordeEngine({ rng: makeRng(9960) });
  poolEng.level = 10;
  poolEng.tier = 5;
  const pool = poolEng.getDiscoverableRunePool();
  for (const id of newGemIds) {
    assert.ok(pool.includes(id), `${id} must appear in discoverable rune pool at Lv10/T5`);
  }
  const forgeCats = poolEng.getForgeTargetedGemCategories();
  assert.ok(forgeCats.some((c) => c.slot === "trigger"));
  assert.ok(forgeCats.some((c) => c.slot === "delivery"));
  assert.ok(forgeCats.some((c) => c.slot === "effect"));

  // 2. Exhaustive 14 Active Skills x 8 Legacy Delivery Shapes Matrix (112 combinations; full 14x12 matrix tested in Partia 3!)
  const allSkills = Object.keys(H.SPELLS);
  const allDeliveries = ["del_single", "del_multi", "del_chain", "del_nova", "del_pierce", "del_orbit", "del_fork", "del_vortex"];
  assert.equal(allSkills.length, 14);
  assert.equal(allDeliveries.length, 8);

  const mEng = new H.HordeEngine({ rng: makeRng(9961) });
  mEng.selectStarterWeapon("staff");
  mEng.startMap(1, true);
  const stBase = mEng.getHeroStats();

  for (const skId of allSkills) {
    const mathSignatures = new Set();
    for (const delId of allDeliveries) {
      const m = mEng._computeSpellMath(skId, 1, [{ gemId: delId, tier: 2 }], stBase);
      assert.ok(m && m.dpsSingle > 0 && m.dpsAoe > 0, `${skId} + ${delId} must compute non-zero DPS in _computeSpellMath`);
      mathSignatures.add(`${m.dpsSingle}:${m.dpsAoe}:${m.deliverySummary}`);

      // Live combat cast + 0.65s simulation to confirm real entity spawning & real enemy damage
      mEng.enemies = [];
      mEng.projectiles = [];
      mEng.orbitals = [];
      mEng.skyMeteors = [];
      mEng.beams = [];
      mEng.lightningBolts = [];
      mEng.gravityVortexes = [];
      mEng.cursedZones = [];
      mEng.pendingSpellEchoes = [];
      mEng.particles = [];
      mEng.hero.x = 1200;
      mEng.hero.y = 950;
      mEng.hero.hp = mEng.hero.maxHp;
      mEng.hero.mana = mEng.hero.maxMana;

      const e1 = mEng.spawnEnemy("crypt_guard", "normal", 1360, 950);
      const e2 = mEng.spawnEnemy("crypt_guard", "normal", 1450, 960);
      const e3 = mEng.spawnEnemy("crypt_guard", "normal", 1540, 940);
      for (const e of [e1, e2, e3]) {
        e.maxHp = 50000;
        e.hp = 50000;
        e.enteredArena = true;
      }
      const totalHpBefore = e1.hp + e2.hp + e3.hp;

      mEng.gemStash = [];
      mEng.spellSlots[0] = { unlocked: true, spellId: null, skillUid: null, supportUids: [null, null, null], cd: 0, maxCd: 2, lastProcAt: -99 };
      const gSk = mEng.grantGem("skill", skId, false, 2);
      const gDel = mEng.grantGem("delivery", delId, false, 2);
      mEng.socketGemUid(0, "skill", gSk.uid);
      mEng.socketGemUid(0, 0, gDel.uid);
      mEng.spellSlots[0].cd = 0;

      const ok = mEng.tryCastSpellSlot(mEng.spellSlots[0], stBase, e1, { forceFreeCast: true });
      assert.equal(ok, true, `tryCastSpellSlot must succeed for ${skId} + ${delId}`);

      const immediateEntities = mEng.projectiles.length + mEng.orbitals.length + mEng.skyMeteors.length +
        mEng.beams.length + mEng.lightningBolts.length + mEng.gravityVortexes.length + mEng.particles.length;
      assert.ok(immediateEntities > 0, `${skId} + ${delId} must spawn active combat effects on cast`);

      // Specific meteor_rain delivery checks
      if (skId === "meteor_rain" && delId === "del_pierce") {
        assert.ok(mEng.skyMeteors.length >= 3, "meteor_rain + del_pierce must drop a rolling line of 3-4 meteors");
      }
      if (skId === "meteor_rain" && delId === "del_nova") {
        assert.ok(mEng.skyMeteors.length >= 5, "meteor_rain + del_nova must drop a 360° ring of 5-6 meteors");
      }

      // Advance simulation so projectiles/meteors/orbitals/vortexes/totems/cyclones land and deal damage
      for (let k = 0; k < 24; k++) {
        mEng.updateOrbitals(0.03, stBase);
        mEng.updateSkyMeteors(0.03, stBase);
        mEng.updateProjectiles(0.03, stBase);
        mEng.updateGravityVortexes(0.03, stBase);
        if (H.HordeSpellEntities) H.HordeSpellEntities.updateAll(mEng, 0.03, stBase);
      }
      const totalHpAfter = e1.hp + e2.hp + e3.hp;
      assert.ok(totalHpAfter < totalHpBefore, `${skId} + ${delId} must deal real damage to enemies`);
    }
    assert.ok(mathSignatures.size >= 6, `${skId} must produce distinct DPS profiles across 8 delivery shapes`);
  }

  // 3. trig_echo: fires free spectral Echo 0.28s later without infinite recursion & updates DPS math
  const echoEng = new H.HordeEngine({ rng: makeRng(9962) });
  echoEng.selectStarterWeapon("sword");
  echoEng.startMap(1, false);
  echoEng.enemies = [];
  echoEng.gemStash = [];
  echoEng.spellSlots[0] = { unlocked: true, spellId: null, skillUid: null, supportUids: [null, null, null], cd: 0, maxCd: 2, lastProcAt: -99 };
  const fbEcho = echoEng.grantGem("skill", "fireball", false, 1);
  const gEcho = echoEng.grantGem("trigger", "trig_echo", false, 5); // T5: 0.90
  echoEng.socketGemUid(0, "skill", fbEcho.uid);
  echoEng.socketGemUid(0, 0, gEcho.uid);

  const echoTarget = echoEng.spawnEnemy("crypt_guard", "normal", echoEng.hero.x + 150, echoEng.hero.y);
  echoTarget.maxHp = 50000;
  echoTarget.hp = 50000;
  echoTarget.enteredArena = true;
  echoEng.hero.mana = 20;
  echoEng.spellSlots[0].cd = 0;

  const fbBaseMath = echoEng._computeSpellMath("fireball", 1, [], echoEng.getHeroStats());
  const fbEchoMath = echoEng._computeSpellMath("fireball", 1, [{ gemId: "trig_echo", tier: 5 }], echoEng.getHeroStats());
  assert.ok(Math.abs(fbEchoMath.effCd - fbBaseMath.effCd * 1.22) < 0.05, "trig_echo must increase effCd by +22%");
  assert.ok(fbEchoMath.dpsSingle > fbBaseMath.dpsSingle * 1.45, "T5 trig_echo must substantially boost effective DPS");

  echoEng.tryCastSpellSlot(echoEng.spellSlots[0], echoEng.getHeroStats(), echoTarget, {});
  const manaAfterPrimary = echoEng.hero.mana;
  assert.equal(echoEng.pendingSpellEchoes.length, 1, "trig_echo must queue 1 spectral Echo");
  assert.equal(echoEng.projectiles.length, 1, "Primary cast must spawn 1 projectile");

  // Step 0.32s -> Echo triggers for 0 Mana and does NOT re-queue another Echo!
  echoEng.updatePendingSpellEchoes(0.32, echoEng.getHeroStats());
  assert.equal(echoEng.pendingSpellEchoes.length, 0, "Echo must NOT infinitely re-queue itself");
  assert.equal(echoEng.hero.mana, manaAfterPrimary, "Spectral Echo must cost 0 Mana");
  assert.equal(echoEng.projectiles.length, 2, "Spectral Echo must spawn a second projectile");
  assert.ok(echoEng.particles.some((p) => p.kind === "echo_ripple"), "trig_echo must spawn violet-cyan echo_ripple VFX");
  assert.ok(echoEng.projectiles[1].dmg < echoEng.projectiles[0].dmg && echoEng.projectiles[1].dmg >= Math.round(echoEng.projectiles[0].dmg * 0.85), "T5 Echo projectile must deal ~90% primary damage");

  // 4. trig_blood_sacrifice: 0 Mana, 6% current HP sacrifice (never kills at 1 HP), +DMG, -18% CD
  const sacEng = new H.HordeEngine({ rng: makeRng(9963) });
  sacEng.selectStarterWeapon("sword");
  sacEng.startMap(1, false);
  sacEng.enemies = [];
  sacEng.gemStash = [];
  sacEng.spellSlots[0] = { unlocked: true, spellId: null, skillUid: null, supportUids: [null, null, null], cd: 0, maxCd: 2, lastProcAt: -99 };
  const fbSac = sacEng.grantGem("skill", "fireball", false, 1);
  const gSac = sacEng.grantGem("trigger", "trig_blood_sacrifice", false, 5);
  sacEng.socketGemUid(0, "skill", fbSac.uid);
  sacEng.socketGemUid(0, 0, gSac.uid);
  const sacTarget = sacEng.spawnEnemy("crypt_guard", "normal", sacEng.hero.x + 150, sacEng.hero.y);
  sacTarget.enteredArena = true;

  const sacMath = sacEng._computeSpellMath("fireball", 1, [{ gemId: "trig_blood_sacrifice", tier: 5 }], sacEng.getHeroStats());
  assert.equal(sacMath.manaPerSec, 0, "trig_blood_sacrifice must set manaPerSec to 0");
  assert.ok(Math.abs(sacMath.effCd - fbBaseMath.effCd * 0.82) < 0.05, "trig_blood_sacrifice must reduce CD by -18%");
  assert.ok(sacMath.rawHit > fbBaseMath.rawHit * 1.5, "T5 trig_blood_sacrifice must strongly boost hit damage");

  sacEng.hero.mana = 0;
  sacEng.hero.hp = 100;
  sacEng.spellSlots[0].cd = 0;
  assert.equal(sacEng.tryCastSpellSlot(sacEng.spellSlots[0], sacEng.getHeroStats(), sacTarget, {}), true, "Must cast at 0 Mana with trig_blood_sacrifice");
  assert.equal(sacEng.hero.hp, 94, "Must sacrifice 6% current HP (100 -> 94)");
  assert.ok(sacEng.particles.some((p) => p.kind === "blood_sigil"), "Must spawn crimson blood_sigil ring burst");

  sacEng.hero.hp = 1;
  sacEng.spellSlots[0].cd = 0;
  assert.equal(sacEng.tryCastSpellSlot(sacEng.spellSlots[0], sacEng.getHeroStats(), sacTarget, {}), true);
  assert.equal(sacEng.hero.hp, 1, "Blood Sacrifice must NEVER kill hero when at 1 HP");

  // 5. del_fork: -15% primary hit, spawns +/-32 deg splinters on impact (3 splinters + 1 bounce at T4+)
  const forkEng = new H.HordeEngine({ rng: makeRng(9964) });
  forkEng.selectStarterWeapon("sword");
  forkEng.startMap(1, false);
  forkEng.enemies = [];
  forkEng.gemStash = [];
  forkEng.spellSlots[0] = { unlocked: true, spellId: null, skillUid: null, supportUids: [null, null, null], cd: 0, maxCd: 2, lastProcAt: -99 };
  const fbFork = forkEng.grantGem("skill", "fireball", false, 1);
  const gFork = forkEng.grantGem("delivery", "del_fork", false, 4); // T4: 3 splinters, 84%, +1 ricochet
  forkEng.socketGemUid(0, "skill", fbFork.uid);
  forkEng.socketGemUid(0, 0, gFork.uid);
  const forkMath = forkEng._computeSpellMath("fireball", 1, [{ gemId: "del_fork", tier: 4 }], forkEng.getHeroStats());
  assert.equal(forkMath.rawHit, Math.max(2, Math.round(fbBaseMath.rawHit * 0.85)), "del_fork primary hit must be 0.85x");
  assert.ok(forkMath.dpsAoe > fbBaseMath.dpsAoe, "del_fork must increase AoE DPS");

  const fTarget = forkEng.spawnEnemy("crypt_guard", "normal", forkEng.hero.x + 80, forkEng.hero.y);
  fTarget.maxHp = 50000; fTarget.hp = 50000;
  forkEng.spellSlots[0].cd = 0;
  forkEng.tryCastSpellSlot(forkEng.spellSlots[0], forkEng.getHeroStats(), fTarget, { forceFreeCast: true });
  for (let k = 0; k < 12; k++) forkEng.updateProjectiles(0.03, forkEng.getHeroStats());
  const splinters = forkEng.projectiles.filter((p) => p.isForkSplinter);
  assert.equal(splinters.length, 3, "T4 del_fork must spawn 3 splinters on impact");
  assert.equal(splinters[0].bouncesLeft, 1, "T3+ del_fork splinters must have +1 ricochet bounce");

  // 6. del_vortex: pulls enemies inward, slows by 35%, and deals 3 pulse ticks
  const vorEng = new H.HordeEngine({ rng: makeRng(9965) });
  vorEng.selectStarterWeapon("sword");
  vorEng.startMap(1, false);
  vorEng.enemies = [];
  vorEng.gemStash = [];
  vorEng.spellSlots[0] = { unlocked: true, spellId: null, skillUid: null, supportUids: [null, null, null], cd: 0, maxCd: 2, lastProcAt: -99 };
  const spVor = vorEng.grantGem("skill", "spark", false, 1);
  const gVor = vorEng.grantGem("delivery", "del_vortex", false, 3); // T3: 2.4s, 176px, 38% x3
  vorEng.socketGemUid(0, "skill", spVor.uid);
  vorEng.socketGemUid(0, 0, gVor.uid);

  const vCenter = vorEng.spawnEnemy("crypt_guard", "normal", 1300, 950);
  const vPullMob = vorEng.spawnEnemy("crypt_guard", "normal", 1420, 950);
  vCenter.maxHp = 50000; vCenter.hp = 50000;
  vPullMob.maxHp = 50000; vPullMob.hp = 50000;
  vCenter.enteredArena = true; vPullMob.enteredArena = true;

  vorEng.tryCastSpellSlot(vorEng.spellSlots[0], vorEng.getHeroStats(), vCenter, { forceFreeCast: true });
  assert.equal(vorEng.gravityVortexes.length, 1, "del_vortex must spawn a Gravitational Singularity");
  const distBeforePull = Math.hypot(vPullMob.x - vorEng.gravityVortexes[0].x, vPullMob.y - vorEng.gravityVortexes[0].y);
  const hpBeforePulses = vPullMob.hp;
  for (let k = 0; k < 50; k++) vorEng.updateGravityVortexes(0.05, vorEng.getHeroStats()); // 2.5s -> full 3 pulses
  const distAfterPull = Math.hypot(vPullMob.x - 1300, vPullMob.y - 950);
  assert.ok(distAfterPull < distBeforePull - 20, `Vortex must physically pull enemies inward (${distBeforePull.toFixed(1)} -> ${distAfterPull.toFixed(1)})`);
  assert.ok(vPullMob.vortexSlowTimer > 0, "Vortex must apply 35% slow timer");
  assert.ok(vPullMob.hp < hpBeforePulses, "Vortex must deal 3 damage pulses over its duration");

  // 7. eff_executioner: +47%..+95% <40% HP & instant cull on mobs and bosses
  const exEng = new H.HordeEngine({ rng: makeRng(9966) });
  exEng.selectStarterWeapon("sword");
  exEng.startMap(1, false);
  exEng.enemies = [];
  const exSt = exEng.getHeroStats();
  const execCfgT1 = { lowHpBonus: 0.47, mobCullPct: 0.115, bossCullPct: 0.07 };

  const fullMob = exEng.spawnEnemy("crypt_guard", "normal", 1300, 950);
  fullMob.maxHp = 10000; fullMob.hp = 10000; fullMob.armor = 0;
  const lowMob = exEng.spawnEnemy("crypt_guard", "normal", 1320, 950);
  lowMob.maxHp = 10000; lowMob.hp = 3500; lowMob.armor = 0; // 35% HP (<40%)
  const rFull = exEng.damageEnemy(fullMob, 100, { allowCrit: false, execCfg: execCfgT1 }, exSt);
  const rLow = exEng.damageEnemy(lowMob, 100, { allowCrit: false, execCfg: execCfgT1 }, exSt);
  assert.equal(rFull.dealt, 100);
  assert.equal(rLow.dealt, 147, "eff_executioner T1 must deal +47% MORE damage below 40% HP");

  const cullMob = exEng.spawnEnemy("crypt_guard", "normal", 1340, 950);
  cullMob.maxHp = 10000; cullMob.hp = 1100; cullMob.armor = 0; // 11% HP <= 11.5%
  const rCull = exEng.damageEnemy(cullMob, 10, { allowCrit: false, execCfg: execCfgT1 }, exSt);
  assert.equal(rCull.killed, true, "eff_executioner T1 must instantly execute mobs <= 11.5% HP");
  assert.ok(exEng.particles.some((p) => p.kind === "execution_slash"), "Execution must spawn execution_slash VFX");
  assert.ok(exEng.floatingTexts.some((ft) => ft.text.includes("EGZEKUCJA")), "Execution must spawn EGZEKUCJA floating text");

  const cullBoss = exEng.spawnEnemy("crypt_guard", "boss", 1400, 950, { bossData: exEng.getBiome().boss });
  cullBoss.maxHp = 10000; cullBoss.hp = 680; cullBoss.armor = 0; // 6.8% HP <= 7%
  const rBossCull = exEng.damageEnemy(cullBoss, 5, { allowCrit: false, execCfg: execCfgT1 }, exSt);
  assert.equal(rBossCull.killed, true, "eff_executioner T1 must execute Bosses <= 7% HP");

  // 8. eff_cursed_ground: boosts ALL damage sources (Weapon + other Spell Chains), -20% Armor, -25% Speed & boosts computeBuildDpsReport
  const cgEng = new H.HordeEngine({ rng: makeRng(9967) });
  cgEng.selectStarterWeapon("sword");
  cgEng.startMap(1, false);
  cgEng.enemies = [];
  cgEng.gemStash = [];
  cgEng.spellSlots[0] = { unlocked: true, spellId: null, skillUid: null, supportUids: [null, null, null], cd: 0, maxCd: 2, lastProcAt: -99 };
  const spCg = cgEng.grantGem("skill", "spark", false, 1);
  cgEng.socketGemUid(0, "skill", spCg.uid);
  const repNoCurse = cgEng.computeBuildDpsReport(1);
  assert.equal(repNoCurse.amp.hasCursedGround, false);

  const gCurse = cgEng.grantGem("effect", "eff_cursed_ground", false, 5); // T5: +34% amp
  cgEng.socketGemUid(0, 0, gCurse.uid);
  const repWithCurse = cgEng.computeBuildDpsReport(1);
  assert.equal(repWithCurse.amp.hasCursedGround, true, "computeBuildDpsReport must detect eff_cursed_ground");
  assert.ok(repWithCurse.totals.dpsSingle > repNoCurse.totals.dpsSingle * 1.20, "eff_cursed_ground must boost total build DPS (weapon + spells)");

  const cgTarget = cgEng.spawnEnemy("crypt_guard", "normal", 1320, 950);
  cgTarget.maxHp = 50000; cgTarget.hp = 50000; cgTarget.armor = 0.20;
  const wpnDmgClean = cgEng.damageEnemy(cgTarget, 100, { allowCrit: false, source: "basic" }, cgEng.getHeroStats()).dealt;
  assert.equal(wpnDmgClean, 80, "Uncursed 20% armor enemy takes 80 from 100 raw");

  cgEng.tryCastSpellSlot(cgEng.spellSlots[0], cgEng.getHeroStats(), cgTarget, { forceFreeCast: true });
  assert.equal(cgEng.cursedZones.length, 1, "eff_cursed_ground must create a Cursed Runic Seal zone");
  cgEng.updateCursedZones(0.05, cgEng.getHeroStats());
  cgTarget.shockTimer = 0; // Isolate pure Cursed Ground amp (-20% armor + 34% dmg taken) from Spark's Shock
  assert.ok(cgTarget.cursedGroundTimer > 0 && cgTarget.cursedGroundAmp >= 0.34, "Enemy in seal must receive cursedGroundTimer/Amp");

  const wpnDmgCursed = cgEng.damageEnemy(cgTarget, 100, { allowCrit: false, source: "basic" }, cgEng.getHeroStats()).dealt;
  assert.equal(wpnDmgCursed, 134, "Cursed (-20% armor -> 0% net armor, +34% amp) must amplify Hero Weapon damage (80 -> 134)");
  const otherSpellDmgCursed = cgEng.damageEnemy(cgTarget, 100, { allowCrit: false, source: "spell", spellId: "fireball" }, cgEng.getHeroStats()).dealt;
  assert.equal(otherSpellDmgCursed, 134, "Cursed Ground must amplify OTHER spell chains too");
});

test("v0.9.0 Partia 5: Dynamic Weapon Glow Profiles (Unique/Legendary/Empowered/Forge +3..+5/Epic/Common), Spell Enchant Imbue & Decay, and Zero shadowBlur", () => {
  const eng = new H.HordeEngine({ rng: makeRng(9970) });
  eng.selectStarterWeapon("sword");

  // 1. Plain Common weapon -> null (intensity 0)
  eng.equipment.weapon = { id: 1, slot: "weapon", weaponClass: "sword", rarityKey: "common", isEmpowered: false, forgeTier: 0 };
  assert.equal(eng.getHeroWeaponGlowProfile(), null, "Plain Common weapon must have no glow profile");

  eng.equipment.weapon = null;
  assert.equal(eng.getHeroWeaponGlowProfile(), null, "Missing weapon must return null glow profile");

  // 2. Epic (intensity 0.28)
  eng.equipment.weapon = { id: 2, slot: "weapon", weaponClass: "bow", rarityKey: "epic", isEmpowered: false, forgeTier: 0 };
  const epicGlow = eng.getHeroWeaponGlowProfile();
  assert.ok(epicGlow && epicGlow.intensity === 0.28 && epicGlow.weaponClass === "bow");

  // 3. Forged +3 / +4 / +5 (0.55 / 0.72 / 0.88)
  for (const [ft, expInt] of [[3, 0.55], [4, 0.72], [5, 0.88]]) {
    eng.equipment.weapon = { id: 10 + ft, slot: "weapon", weaponClass: "warhammer", rarityKey: "rare", isEmpowered: false, forgeTier: ft };
    const fg = eng.getHeroWeaponGlowProfile();
    assert.ok(fg && fg.tier === "forged" && fg.color === "#fb923c", `Forge +${ft} must return heated ember glow`);
    assert.equal(fg.intensity, expInt, `Forge +${ft} intensity must be ${expInt}`);
  }

  // 4. Empowered / Poświata (0.85)
  eng.equipment.weapon = { id: 20, slot: "weapon", weaponClass: "staff", rarityKey: "rare", isEmpowered: true, forgeTier: 0 };
  const empGlow = eng.getHeroWeaponGlowProfile();
  assert.ok(empGlow && empGlow.tier === "empowered" && empGlow.color === "#38bdf8" && empGlow.accent === "#c084fc");
  assert.equal(empGlow.intensity, 0.85);

  // 5. Legendary (0.92)
  eng.equipment.weapon = { id: 21, slot: "weapon", weaponClass: "daggers", rarityKey: "legendary", isEmpowered: false, forgeTier: 0 };
  const legGlow = eng.getHeroWeaponGlowProfile();
  assert.ok(legGlow && legGlow.tier === "legendary" && legGlow.color === "#facc15" && legGlow.accent === "#fb923c");
  assert.equal(legGlow.intensity, 0.92);

  // 6. Unique (1.0)
  eng.equipment.weapon = { id: 22, slot: "weapon", weaponClass: "warhammer", rarityKey: "unique", uniqueId: "ignis_worldbreaker_hammer", isEmpowered: true, forgeTier: 5 };
  const uniqGlow = eng.getHeroWeaponGlowProfile();
  assert.ok(uniqGlow && uniqGlow.tier === "unique" && uniqGlow.color === "#f59e0b" && uniqGlow.accent === "#fb7185");
  assert.equal(uniqGlow.intensity, 1.0);

  // 7. Spell Cast Elemental Enchant Imbue & Clean Decay in step(dt)
  eng.startMap(1, false);
  eng.enemies = [];
  const dummy = eng.spawnEnemy("crypt_guard", "normal", eng.hero.x + 220, eng.hero.y);
  dummy.maxHp = 50000; dummy.hp = 50000;
  const st = eng.getHeroStats();

  const expectedEnchants = [
    ["meteor_rain", "fire", "#fb923c"],
    ["spark", "lightning", "#38bdf8"],
    ["blood_magic", "blood", "#ef4444"],
    ["splash", "frost", "#67e8f9"],
    ["arcane_nova", "arcane", "#c084fc"],
    ["poison_orb", "poison", "#4ade80"],
    ["light_beam", "holy", "#fde047"]
  ];

  for (const [spellId, expElem, expColor] of expectedEnchants) {
    eng.gemStash = [];
    eng.spellSlots[0] = { unlocked: true, spellId: null, skillUid: null, supportUids: [null, null, null], cd: 0, maxCd: 2, lastProcAt: -99 };
    const gem = eng.grantGem("skill", spellId, false, 1);
    eng.socketGemUid(0, "skill", gem.uid);
    const ok = eng.tryCastSpellSlot(eng.spellSlots[0], st, dummy, { forceFreeCast: true });
    assert.equal(ok, true, `tryCastSpellSlot must cast ${spellId}`);
    assert.ok(eng.hero.spellEnchant, `${spellId} must activate hero.spellEnchant`);
    assert.equal(eng.hero.spellEnchant.element, expElem, `${spellId} element must be ${expElem}`);
    assert.equal(eng.hero.spellEnchant.color, expColor, `${spellId} color must be ${expColor}`);
    assert.equal(eng.hero.spellEnchant.timer, 1.85);
    assert.equal(eng.hero.spellEnchant.maxTimer, 1.85);
  }

  // Verify melee cleave picks up active spellEnchant color
  eng.equipment.weapon = { id: 30, slot: "weapon", weaponClass: "sword", rarityKey: "rare", isEmpowered: false, forgeTier: 0 };
  eng.particles = [];
  eng.performBasicAttack(dummy, eng.getHeroStats());
  const slashPt = eng.particles.find((p) => p.kind === "slash");
  assert.ok(slashPt && slashPt.enchantColor === "#fde047", "Melee cleave trail must be tinted with active spellEnchant color");

  // Verify decay in step(dt) (put slot on cooldown so step(dt) doesn't auto-recast light_beam)
  eng.spellSlots[0].cd = 10;
  const tBefore = eng.hero.spellEnchant.timer;
  eng.step(0.05);
  assert.ok(eng.hero.spellEnchant && eng.hero.spellEnchant.timer < tBefore, "spellEnchant timer must decay in step(dt)");
  for (let i = 0; i < 45; i++) eng.step(0.05);
  assert.equal(eng.hero.spellEnchant, null, "spellEnchant must expire cleanly to null after 1.85s");

  // 8. Verify drawHero renders weapon glow across all 5 weapon classes cleanly without shadowBlur/filter
  const gradStops = [];
  const mockCtx = {
    globalCompositeOperation: "source-over",
    globalAlpha: 1,
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, quadraticCurveTo() {}, quadraticCurveTo() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, setLineDash() {}, drawImage() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop(o, c) { gradStops.push(c); } }; }
  };
  const stubRenderer = {
    engine: eng,
    _heroHpTrail: 100,
    _damageFlash: 0,
    getImg() { return null; },
    heroSpec: H.HordeRenderer.prototype.heroSpec,
    _drawWeaponGlowLayer: H.HordeRenderer.prototype._drawWeaponGlowLayer
  };
  eng.hero.spellEnchant = { color: "#fb923c", accent: "#fde047", element: "fire", timer: 1.5, maxTimer: 1.85 };
  for (const wc of ["sword", "bow", "daggers", "warhammer", "staff"]) {
    eng.equipment.weapon = { id: 40, slot: "weapon", weaponClass: wc, rarityKey: "legendary", isEmpowered: false, forgeTier: 0 };
    H.HordeRenderer.prototype.drawHero.call(stubRenderer, mockCtx, eng.hero, 1.2);
  }
  assert.ok(gradStops.length >= 10, "drawHero must render radial weapon glow layers across all 5 weapon classes");

  const srcText = fs.readFileSync(path.join(__dirname, "../scripts/horde_game.js"), "utf8")
    + "\n" + fs.readFileSync(path.join(__dirname, "../scripts/modules/horde_renderer.js"), "utf8");
  assert.equal(/\bctx\.(shadowBlur|filter)\s*=/.test(srcText), false, "horde_game.js must contain ZERO ctx.shadowBlur or ctx.filter assignments");
});

test("v0.9.0 Maximum Audit: light_beam + del_fork ±90° Refraction, ALL 2x Delivery Pair Combos, <=180 Projectile Cap, DPS Math Sync & All 8 ITEM_POWERS / 5 BOSS_UNIQUES", () => {
  const jargonRe = /\b(APS|IIQ|IIR|CWDT|CoC|Alch\s*&\s*Go|Proliferacja)\b/i;

  // 1. light_beam + del_fork AND light_beam + del_multi + del_fork
  const lbEng = new H.HordeEngine({ rng: makeRng(9980) });
  lbEng.selectStarterWeapon("staff");
  lbEng.startMap(1, false);
  lbEng.hero.x = 1200;
  lbEng.hero.y = 950;
  const lbSt = lbEng.getHeroStats();

  const lbBaseMath = lbEng._computeSpellMath("light_beam", 1, [], lbSt);
  const lbForkMath = lbEng._computeSpellMath("light_beam", 1, [{ gemId: "del_fork", tier: 2 }], lbSt);
  const lbMultiForkMath = lbEng._computeSpellMath("light_beam", 1, [{ gemId: "del_multi", tier: 1 }, { gemId: "del_fork", tier: 2 }], lbSt);

  assert.ok(lbForkMath.dpsSingle > lbBaseMath.dpsSingle, "light_beam + del_fork must boost Boss DPS");
  assert.ok(lbForkMath.dpsAoe > lbBaseMath.dpsAoe * 1.4, "light_beam + del_fork ±90° + Prism Explosion must massively boost Horde AoE DPS");
  assert.ok(lbMultiForkMath.dpsAoe > lbForkMath.dpsAoe, "light_beam + del_multi + del_fork must exceed single beam + del_fork AoE DPS");
  assert.ok(lbMultiForkMath.deliverySummary.includes("2× promień") && lbMultiForkMath.deliverySummary.includes("Pryzmat ±90°") && lbMultiForkMath.deliverySummary.includes("Wybuch"),
    `Polish summary pill must read clearly like '2× promień + Pryzmat ±90° + Wybuch', got: ${lbMultiForkMath.deliverySummary}`);
  assert.equal(jargonRe.test(lbMultiForkMath.deliverySummary), false, "Summary pill must have zero forbidden jargon");

  // Live cast: single light_beam + del_fork (T2 -> 1 main + 2 ±90° sub-beams = >= 3 beams; off-beam enemy hit by Solar Prism Explosion!)
  lbEng.enemies = [];
  lbEng.beams = [];
  lbEng.particles = [];
  const mainTarget = lbEng.spawnEnemy("crypt_guard", "normal", 1500, 950);
  const offBeamNear = lbEng.spawnEnemy("crypt_guard", "normal", 1500, 865); // ~85px perpendicular, inside 145px Solar Prism Explosion & ±90° beam
  const perpFar = lbEng.spawnEnemy("crypt_guard", "normal", 1500, 720); // ~230px perpendicular (outside 145px explosion, hit ONLY by ±90° sub-beam!)
  for (const e of [mainTarget, offBeamNear, perpFar]) {
    e.maxHp = 50000; e.hp = 50000; e.enteredArena = true;
  }
  lbEng.gemStash = [];
  lbEng.spellSlots[0] = { unlocked: true, spellId: null, skillUid: null, supportUids: [null, null, null], cd: 0, maxCd: 2, lastProcAt: -99 };
  const gBeam = lbEng.grantGem("skill", "light_beam", false, 1);
  const gForkT2 = lbEng.grantGem("delivery", "del_fork", false, 2);
  lbEng.socketGemUid(0, "skill", gBeam.uid);
  lbEng.socketGemUid(0, 0, gForkT2.uid);
  lbEng.tryCastSpellSlot(lbEng.spellSlots[0], lbSt, mainTarget, { forceFreeCast: true });

  assert.ok(lbEng.beams.length >= 3, `light_beam + del_fork must spawn >= 3 beams (main + ±90° sub-beams), got ${lbEng.beams.length}`);
  assert.ok(lbEng.beams.some((b) => b.isSubBeam), "Must push perpendicular isSubBeam laser refractions");
  assert.ok(lbEng.particles.some((p) => p.kind === "vfx_sprite" && p.vfxKey === "fire_wave"), "Must trigger Solar Prism Explosion (fire_wave)");
  assert.ok(offBeamNear.hp < 50000, "Solar Prism Explosion + ±90° sub-beam must damage off-beam enemy");
  assert.ok(perpFar.hp < 50000, "±90° Solar Sub-Beam must reach and damage perpendicular enemies up to 540px away");

  // Live cast: light_beam + del_multi + del_fork -> >= 6 beams (2 main + 4 ±90° sub-beams)!
  lbEng.beams = [];
  lbEng.particles = [];
  const gMulti = lbEng.grantGem("delivery", "del_multi", false, 1);
  lbEng.socketGemUid(0, 1, gMulti.uid);
  lbEng.tryCastSpellSlot(lbEng.spellSlots[0], lbSt, mainTarget, { forceFreeCast: true });
  assert.ok(lbEng.beams.length >= 6, `light_beam + del_multi + del_fork must spawn >= 6 beams (2× main + 4× ±90°), got ${lbEng.beams.length}`);

  // T4 del_fork adds 3rd 180° back-prism flare -> single beam >= 4 beams
  lbEng.unsocketGem(0, 1);
  lbEng.unsocketGem(0, 0);
  const gForkT4 = lbEng.grantGem("delivery", "del_fork", false, 4);
  lbEng.socketGemUid(0, 0, gForkT4.uid);
  lbEng.beams = [];
  lbEng.tryCastSpellSlot(lbEng.spellSlots[0], lbSt, mainTarget, { forceFreeCast: true });
  assert.ok(lbEng.beams.length >= 4, `light_beam + T4 del_fork must spawn >= 4 beams (main + ±90° + 180° back-prism), got ${lbEng.beams.length}`);

  // 2. ALL 2x Delivery Pair Combos across signature Active Skills
  const pairCombos = [
    ["del_multi", "del_fork"],
    ["del_pierce", "del_fork"],
    ["del_nova", "del_fork"],
    ["del_chain", "del_fork"],
    ["del_pierce", "del_chain"],
    ["del_multi", "del_vortex"],
    ["del_nova", "del_vortex"],
    ["del_orbit", "del_fork"],
    ["del_orbit", "del_multi"],
    ["del_orbit", "del_chain"]
  ];
  const testSkills = ["fireball", "meteor_rain", "light_beam", "spark", "blood_magic", "splash", "orbit_blades", "heal"];

  const cEng = new H.HordeEngine({ rng: makeRng(9981) });
  cEng.selectStarterWeapon("staff");
  cEng.startMap(1, true);
  const cSt = cEng.getHeroStats();

  for (const skId of testSkills) {
    for (const [d1, d2] of pairCombos) {
      cEng.enemies = [];
      cEng.projectiles = [];
      cEng.orbitals = [];
      cEng.skyMeteors = [];
      cEng.beams = [];
      cEng.lightningBolts = [];
      cEng.gravityVortexes = [];
      cEng.cursedZones = [];
      cEng.pendingSpellEchoes = [];
      cEng.particles = [];
      cEng.poisonClouds = [];
      cEng.hero.x = 1200;
      cEng.hero.y = 950;
      cEng.hero.hp = Math.round(cEng.hero.maxHp * 0.5);
      cEng.hero.mana = cEng.hero.maxMana;

      const e1 = cEng.spawnEnemy("crypt_guard", "normal", 1310, 950);
      const e2 = cEng.spawnEnemy("crypt_guard", "normal", 1390, 980);
      const e3 = cEng.spawnEnemy("crypt_guard", "normal", 1470, 920);
      const e4 = cEng.spawnEnemy("crypt_guard", "normal", 1290, 880);
      for (const e of [e1, e2, e3, e4]) {
        e.maxHp = 100000; e.hp = 100000; e.enteredArena = true;
      }
      const hpBefore = e1.hp + e2.hp + e3.hp + e4.hp;

      cEng.gemStash = [];
      cEng.spellSlots[0] = { unlocked: true, spellId: null, skillUid: null, supportUids: [null, null, null], cd: 0, maxCd: 2, lastProcAt: -99 };
      const gSk = cEng.grantGem("skill", skId, false, 2);
      const g1 = cEng.grantGem("delivery", d1, false, 3);
      const g2 = cEng.grantGem("delivery", d2, false, 3);
      cEng.socketGemUid(0, "skill", gSk.uid);
      cEng.socketGemUid(0, 0, g1.uid);
      cEng.socketGemUid(0, 1, g2.uid);

      const mathRep = cEng._computeSpellMath(skId, 2, [{ gemId: d1, tier: 3 }, { gemId: d2, tier: 3 }], cSt);
      assert.ok(mathRep && mathRep.deliverySummary, `${skId} + ${d1} + ${d2} must compute math summary`);
      if (skId !== "heal") {
        assert.ok(mathRep.dpsSingle > 0 && mathRep.dpsAoe > 0, `${skId} + ${d1} + ${d2} must have >0 Boss & Horde DPS`);
      }

      const castOk = cEng.tryCastSpellSlot(cEng.spellSlots[0], cSt, e1, { forceFreeCast: true });
      assert.equal(castOk, true, `${skId} + ${d1} + ${d2} must cast cleanly`);
      assert.ok(cEng.projectiles.length <= 180, `${skId} + ${d1} + ${d2} projectile count must stay <= 180`);
      assert.ok(cEng.gravityVortexes.length <= 3, `${skId} + ${d1} + ${d2} active vortexes must stay <= 3`);

      // Simulate 0.75s combat ticks (move enemy onto orbital ring if del_orbit / orbit_blades!)
      if (d1 === "del_orbit" || d2 === "del_orbit" || skId === "orbit_blades") {
        if (cEng.orbitals.length > 0) {
          cEng.orbitals[0].x = e1.x;
          cEng.orbitals[0].y = e1.y - 25;
        }
      }
      for (let t = 0; t < 25; t++) {
        cEng.time += 0.03;
        cEng.updateOrbitals(0.03, cSt);
        cEng.updateSkyMeteors(0.03, cSt);
        cEng.updateProjectiles(0.03, cSt);
        cEng.updateGravityVortexes(0.03, cSt);
        assert.ok(cEng.projectiles.length <= 180, `${skId} + ${d1} + ${d2} exceeded 180 projectile cap during simulation`);
      }
      const hpAfter = e1.hp + e2.hp + e3.hp + e4.hp;
      assert.ok(hpAfter < hpBefore, `${skId} + ${d1} + ${d2} must deal real damage in combat`);

      // Verify specific multi-delivery signatures
      if (d2 === "del_vortex") {
        assert.ok(cEng.gravityVortexes.length >= 1, `${skId} + ${d1} + del_vortex must spawn Gravity Singularity`);
      }
      if (d1 === "del_orbit" && d2 === "del_multi" && skId !== "heal") {
        assert.ok(cEng.orbitals.length >= 5, `${skId} + del_orbit + del_multi must spawn >= 5 orbitals (got ${cEng.orbitals.length})`);
      }
      if (skId === "spark" && d1 === "del_pierce" && d2 === "del_chain") {
        assert.ok(cEng.beams.length >= 1 && cEng.lightningBolts.length >= 2, "spark + del_pierce + del_chain must fire Railgun Beam AND Chain Lightning");
      }
      if (skId === "fireball" && d1 === "del_pierce" && d2 === "del_chain") {
        assert.ok(cEng.lightningBolts.length >= 2, "fireball + del_pierce + del_chain must fire piercing fireball AND chain bolts on hit");
      }
      if (skId === "heal" && d2 === "del_fork") {
        assert.ok(cEng.beams.length >= 2, "heal + del_fork must fire ±90° Holy Cross-Beams");
      }
    }
  }

  // Verify 4+ vortex cap never exceeds 3
  for (let i = 0; i < 6; i++) {
    cEng.spawnGravityVortex(1200 + i * 30, 950, { duration: 2.0, radius: 160, pulseRatio: 0.35 }, {}, cSt);
  }
  assert.equal(cEng.gravityVortexes.length, 3, "Active gravity vortexes must be capped at 3 for 60 FPS");

  // 3. Exhaustive Audit of ALL 8 ITEM_POWERS & ALL 5 BOSS_UNIQUES
  const allPowerIds = Object.keys(ContentCatalog.ITEM_POWERS);
  assert.equal(allPowerIds.length, 8);
  const pEng = new H.HordeEngine({ rng: makeRng(9982) });
  pEng.selectStarterWeapon("sword");
  pEng.startMap(1, false);
  pEng.enemies = [];
  const pTarget = pEng.spawnEnemy("crypt_guard", "normal", pEng.hero.x + 100, pEng.hero.y);
  pTarget.maxHp = 50000; pTarget.hp = 50000; pTarget.enteredArena = true;

  // blood_nova_dash triggers on BOTH Guard [SPACJA] AND Speed Flask [Q]
  pEng.equipment.boots = { ...H.generateItem(2, "boots", true, false, makeRng(55)), power: ContentCatalog.getItemPower("blood_nova_dash") };
  const hpBeforeGuard = pTarget.hp;
  pEng.hero.guardCd = 0;
  pEng.triggerGuard();
  assert.ok(pTarget.hp < hpBeforeGuard, "blood_nova_dash must deal wave damage on Guard [SPACJA]");
  assert.ok(pEng.particles.some((p) => p.kind === "vfx_sprite" && p.vfxKey === "corpse_boom"), "blood_nova_dash on Guard must spawn corpse_boom VFX");
  pEng.particles = [];
  pEng.hero.speedFlask = 100;
  pEng.hero.speedFlaskCd = 0;
  const hpBeforeFlask = pTarget.hp;
  pEng.useSpeedFlask();
  assert.ok(pTarget.hp < hpBeforeFlask, "blood_nova_dash must deal wave damage on Speed Flask [Q]");

  // venom_fissure_hit spawns acid fissure + applies 2x poison stacks immediately
  pEng.equipment.boots = null;
  pEng.equipment.ring = { ...H.generateItem(2, "ring", true, false, makeRng(56)), power: ContentCatalog.getItemPower("venom_fissure_hit") };
  pEng.hero.attackCount = 2; // next attack is 3rd
  pTarget.poisonStacks = 0;
  pEng.performBasicAttack(pTarget, pEng.getHeroStats());
  assert.ok(pTarget.poisonStacks >= 2, "venom_fissure_hit 3rd attack must immediately apply 2x poison stacks");

  // _resolveSourceOrigin verifies ALL 8 power_* keys + bone_spike + traits
  const sourceChecks = [
    ["power_frost_nova", "frost_nova_3rd"],
    ["power_chain_lightning", "crit_chain_lightning"],
    ["power_fire_wave", "guard_fire_wave"],
    ["power_corpse_boom", "corpse_explosion_30"],
    ["power_volley", "volley_plus_2"],
    ["power_orbit_blades", "orbiting_blades_proc"],
    ["power_venom_fissure", "venom_fissure_hit"],
    ["power_blood_nova", "blood_nova_dash"]
  ];
  for (const [srcKey, pId] of sourceChecks) {
    pEng.equipment.amulet = { id: `test_${pId}`, name: `Relikwia ${pId}`, slot: "amulet", rarityKey: "epic", isEmpowered: true, power: ContentCatalog.getItemPower(pId) };
    const origin = pEng._resolveSourceOrigin(srcKey, null);
    assert.ok(origin.includes(`Relikwia ${pId}`), `_resolveSourceOrigin(${srcKey}) must resolve equipped item for ${pId}, got: ${origin}`);
  }

  // Boss Uniques: all 11 (5 Act I + 6 Act II) generate cleanly with up to 2 traits & execute in combat
  assert.equal(ContentCatalog.BOSS_UNIQUES.length, 11);
  for (const u of ContentCatalog.BOSS_UNIQUES) {
    const uItem = H.generateUniqueItemById(u.id, 2, makeRng(9983), "normal");
    assert.ok(uItem && uItem.uniqueId === u.id && uItem.isUnique, `generateUniqueItemById must create ${u.id}`);
    const byBoss = H.generateBossUniqueItem(u.bossId, 2, makeRng(9983), "normal");
    assert.ok(byBoss && byBoss.isUnique, `generateBossUniqueItem must resolve a unique for boss ${u.bossId}`);
    if ((u.traitIds || []).length >= 2) {
      assert.ok(uItem.trait && uItem.secondTrait, `${u.id} must attach BOTH defined traits`);
    }
  }

  // skeletal_sovereign_bow origin resolution
  const bowUniq = H.generateBossUniqueItem("SkeletonKing", 2, makeRng(9984), "normal");
  pEng.equipment.weapon = bowUniq;
  assert.ok(pEng._resolveSourceOrigin("explosions", "bone_spike").includes(bowUniq.name), "bone_spike origin must resolve skeletal_sovereign_bow");

  // magma_colossus_aegis movement lava trail + guard wave + DPS burn detection
  const magmaShield = H.generateBossUniqueItem("MagmaColossus", 2, makeRng(9985), "normal");
  pEng.equipment.weapon = H.generateItem(2, "weapon", true, false, makeRng(57), { forcedWeaponClass: "sword" });
  pEng.equipment.shield = magmaShield;
  pEng.poisonClouds = [];
  pEng.hero.lavaTrailDist = 0;
  pEng.keys = { KeyD: true };
  for (let i = 0; i < 15; i++) pEng.step(1 / 30);
  assert.ok(pEng.poisonClouds.some((c) => c.element === "fire" && c.isLavaTrail), "magma_colossus_aegis must drop burning lava trail on WASD movement");
  const magmaRep = pEng.computeBuildDpsReport(1);
  assert.ok(magmaRep.activeStatuses.some((s) => s.id === "burn"), "computeBuildDpsReport must recognize Burn from magma_colossus_aegis");

  // ignis_worldbreaker_hammer momentum slam applies 3x Sunder + pushes secondary seismic aftershock
  const ignisHammer = H.generateBossUniqueItem("Ignis", 2, makeRng(9986), "normal");
  pEng.equipment.shield = null;
  pEng.equipment.weapon = ignisHammer;
  pEng.aftershocks = [];
  pEng.hero.moveChargeDist = 240;
  pEng.hero.facing = 1;
  pTarget.sunderStacks = 0;
  pTarget.bleedTimer = 0;
  pTarget.x = pEng.hero.x + 80;
  pTarget.y = pEng.hero.y;
  pEng.performBasicAttack(pTarget, pEng.getHeroStats());
  assert.equal(pTarget.sunderStacks, 3, "ignis_worldbreaker_hammer charged slam must apply max 3x Sunder stacks");
  assert.ok(pEng.aftershocks.length >= 1, "ignis_worldbreaker_hammer charged slam must trigger secondary seismic aftershock");
});

test("v0.9.1 PoE Unique vs Legendary Rebalance, Legacy Save Migration, All 6 World Uniques Combat/DPS/Drops & Zero shadowBlur", () => {
  // 1. Exported helpers & all 6 WORLD_UNIQUES icons exist on disk
  assert.equal(typeof H.generateUniqueItemById, "function", "generateUniqueItemById must be exported");
  assert.equal(typeof H.generateWorldUniqueItem, "function", "generateWorldUniqueItem must be exported");
  assert.equal(typeof H.normalizeLegacyUniqueItem, "function", "normalizeLegacyUniqueItem must be exported");
  assert.equal(ContentCatalog.WORLD_UNIQUES.length, 6);
  for (const wu of ContentCatalog.WORLD_UNIQUES) {
    assert.ok(fs.existsSync(path.join(__dirname, "..", wu.icon)), `Missing WORLD_UNIQUES icon on disk: ${wu.icon}`);
  }

  // 2. Every BOSS_UNIQUES + WORLD_UNIQUES at iLvl 27 & iLvl 50 matches PoE Unique balance (upgrade=0, isEmpowered=false, power=null, raw stats <= 1.05x Legendary)
  const allUniques = [...ContentCatalog.BOSS_UNIQUES, ...ContentCatalog.WORLD_UNIQUES];
  assert.equal(allUniques.length, 17);
  for (const iLvl of [27, 50]) {
    for (const u of allUniques) {
      const uniq = H.generateUniqueItemById(u.id, 1, makeRng(9100 + iLvl), "normal", { itemLevel: iLvl });
      const leg = H.generateItem(1, u.slot, true, false, makeRng(42), {
        itemLevel: iLvl,
        forcedRarityKey: "legendary",
        forcedWeaponClass: u.weaponClass || undefined,
        forcedOffhandSubtype: u.offhandSubtype || (u.slot === "shield" ? "shield" : undefined)
      });
      assert.ok(uniq && uniq.isUnique, `${u.id} must generate cleanly at iLvl ${iLvl}`);
      assert.equal(uniq.upgrade, 0, `${u.id} must have upgrade === 0 (no inflated +2)`);
      assert.equal(uniq.isEmpowered, false, `${u.id} must have isEmpowered === false`);
      assert.equal(uniq.power, null, `${u.id} must have power === null`);
      for (const statKey of ["atk", "spell", "hp", "armor", "crit", "leech", "movePct", "cdrPct"]) {
        const uVal = uniq[statKey] || 0;
        const lVal = leg[statKey] || 0;
        if (lVal > 0) {
          assert.ok(
            uVal <= lVal * 1.05,
            `${u.id} iLvl ${iLvl} stat ${statKey}=${uVal} must be <= 1.05x Legendary (${lVal})`
          );
        }
      }
    }
  }

  // 3. normalizeLegacyUniqueItem & load() cleanly migrate old inflated Unique saves (upgrade: 2, isEmpowered: true, atk: 119)
  const legacySave = {
    equipment: {
      weapon: {
        id: "uniq_legacy_eq",
        uniqueId: "miecz_tadka_z_firmy",
        isUnique: true,
        isEmpowered: true,
        upgrade: 2,
        itemLevel: 27,
        slot: "weapon",
        weaponClass: "sword",
        atk: 119,
        spell: 55,
        power: { id: "volley_plus_2", name: "Old" }
      }
    },
    backpack: [{
      id: "uniq_legacy_bp",
      uniqueId: "ignis_worldbreaker_hammer",
      isUnique: true,
      isEmpowered: true,
      upgrade: 2,
      itemLevel: 27,
      slot: "weapon",
      weaponClass: "warhammer",
      atk: 150,
      power: { id: "frost_nova_3rd", name: "Old" }
    }],
    stash: [{
      id: "uniq_legacy_st",
      uniqueId: "zbroja_twojego_taty_prime",
      isUnique: true,
      isEmpowered: true,
      upgrade: 2,
      itemLevel: 27,
      slot: "armor",
      hp: 340,
      armor: 32,
      power: { id: "blood_nova_dash", name: "Old" }
    }]
  };
  const standaloneNorm = H.normalizeLegacyUniqueItem({ ...legacySave.equipment.weapon });
  assert.equal(standaloneNorm.upgrade, 0);
  assert.equal(standaloneNorm.isEmpowered, false);
  assert.equal(standaloneNorm.power, null);
  assert.ok(standaloneNorm.atk < 60, `Migrated atk must be normalized from 119, got ${standaloneNorm.atk}`);

  const prevLS = global.localStorage;
  global.localStorage = { getItem: () => JSON.stringify(legacySave), setItem() {} };
  const migEng = new H.HordeEngine({ rng: makeRng(9101) });
  global.localStorage = prevLS;
  for (const migItem of [migEng.equipment.weapon, migEng.backpack[0], migEng.stash[0]]) {
    assert.equal(migItem.upgrade, 0, "load() migration must reset upgrade to 0");
    assert.equal(migItem.isEmpowered, false, "load() migration must reset isEmpowered to false");
    assert.equal(migItem.power, null, "load() migration must clear power to null");
    assert.equal(migItem._v091PoENorm, true, "load() migration must stamp _v091PoENorm");
    assert.ok(migItem.atk < 90 && migItem.hp < 180, "load() migration must normalize legacy 2-3x stats");
  }

  // 4. Kastety THC: works 1:1 as daggers, procs Mocarz after 5.0s for 1.0s (+100% APS & 100% Crit), expires cleanly, triggers on Hideout dummies, renders emerald-gold aura & shows in DPS Report
  const thcEng = new H.HordeEngine({ rng: makeRng(9102) });
  thcEng.selectStarterWeapon("daggers");
  thcEng.startMap(2, false);
  const kastety = H.generateUniqueItemById("kastety_thc", 2, makeRng(9103), "normal", { itemLevel: 27 });
  thcEng.equipment.weapon = kastety;
  thcEng.equipment.shield = null;
  const baseSt = thcEng.getHeroStats();
  assert.equal(baseSt.weaponClass, "daggers");
  assert.equal(baseSt.evasionPct, 0.15);
  assert.ok(baseSt.critChance < 1.0);

  // Check DPS report includes Kastety THC Mocarz before buff procs
  const thcRep = thcEng.computeBuildDpsReport(2);
  const thcPowerRow = thcRep.powers.find((p) => p.id === "unique_kastety_thc");
  assert.ok(thcPowerRow && thcPowerRow.dpsSingle > 0 && thcPowerRow.dpsAoe > 0, "computeBuildDpsReport must include kastety_thc Mocarz DPS");

  // Step 4.90s -> Mocarz should NOT be active yet; step past 5.0s -> Mocarz triggers!
  thcEng.enemies = [];
  thcEng.waveTimer = 99; // keep wave spawns paused during pure cycle-timer verification
  thcEng.hero.thcCycleTimer = 0;
  thcEng.hero.thcBuffTimer = 0;
  thcEng.hero.frenzyStacks = 0;
  for (let i = 0; i < 98; i++) thcEng.step(0.05); // 4.90s
  assert.equal(thcEng.hero.thcBuffTimer, 0, "Mocarz must not trigger before 5.0s");
  for (let i = 0; i < 4; i++) thcEng.step(0.05); // reach 5.10s (buff remaining ~1.40s in v0.9.6)
  assert.ok(thcEng.hero.thcBuffTimer > 1.25, `Mocarz must be active for ~1.5s after 5.0s, got ${thcEng.hero.thcBuffTimer}`);
  thcEng.hero.frenzyStacks = 0;
  const mocarzSt = thcEng.getHeroStats();
  assert.ok(mocarzSt.critChance >= Math.min(0.85, baseSt.critChance + 0.39), `v0.9.6 Mocarz must grant +40% Crit (${baseSt.critChance} -> ${mocarzSt.critChance})`);
  assert.ok(mocarzSt.aps > baseSt.aps * 1.38 && mocarzSt.aps < baseSt.aps * 1.55, `v0.9.6 Mocarz must give ~+45% APS (${baseSt.aps} -> ${mocarzSt.aps})`);

  // Verify drawHero renders emerald-gold "lighter" Mocarz aura without shadowBlur/filter
  const mocarzGradStops = [];
  let sawLighter = false;
  const mMockCtx = {
    globalCompositeOperation: "source-over",
    globalAlpha: 1,
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, quadraticCurveTo() {}, quadraticCurveTo() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, setLineDash() {}, drawImage() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() {
      if (this.globalCompositeOperation === "lighter") sawLighter = true;
      return { addColorStop(o, c) { mocarzGradStops.push(c); } };
    }
  };
  const mStubRenderer = {
    engine: thcEng,
    _heroHpTrail: 100,
    _damageFlash: 0,
    getImg() { return null; },
    heroSpec: H.HordeRenderer.prototype.heroSpec,
    _drawWeaponGlowLayer: H.HordeRenderer.prototype._drawWeaponGlowLayer
  };
  H.HordeRenderer.prototype.drawHero.call(mStubRenderer, mMockCtx, thcEng.hero, 1.5);
  assert.ok(sawLighter && mocarzGradStops.some((c) => c.includes("74, 222, 128")), "drawHero must render emerald-gold lighter aura while Mocarz is active");

  // Expire Mocarz cleanly after 1.0s
  for (let i = 0; i < 30; i++) {
    thcEng.hero.hp = thcEng.hero.maxHp;
    thcEng.hitstopTimer = 0;
    thcEng.step(0.05);
  } // +1.50s
  assert.equal(thcEng.hero.thcBuffTimer, 0, "Mocarz must expire after 1.0s");
  thcEng.hero.frenzyStacks = 0;
  const expiredSt = thcEng.getHeroStats();
  assert.ok(expiredSt.critChance < 1.0, "Crit must return below 1.0 after Mocarz expires");
  assert.ok(Math.abs(expiredSt.aps - baseSt.aps) < 0.05, "APS must return to baseline after Mocarz expires");

  // Hideout Dummy combat also triggers Kastety THC Mocarz
  const hideoutEng = new H.HordeEngine({ rng: makeRng(9104), startInHideout: true });
  hideoutEng.selectStarterWeapon("daggers");
  hideoutEng.enterHideout();
  hideoutEng.equipment.weapon = H.generateUniqueItemById("kastety_thc", 2, makeRng(9105), "normal", { itemLevel: 27 });
  hideoutEng.hero.x = hideoutEng.hideoutDummy.x - 90;
  hideoutEng.hero.y = hideoutEng.hideoutDummy.y;
  hideoutEng.hero.focusEnemyId = hideoutEng.hideoutDummy.id;
  for (let i = 0; i < 105; i++) hideoutEng.stepHideout(0.05); // 5.25s near training dummy
  assert.ok(hideoutEng.hero.thcBuffTimer > 0, "Kastety THC Mocarz must trigger while fighting Training Dummies in Hideout");

  // 5. All 5 other WORLD_UNIQUES trigger combat passives cleanly & wire into computeBuildDpsReport
  // 5a. Klinga Tadka z Firmy (every 4th Sword swing: fiery wave + Burn + 10% Barrier)
  const wEng = new H.HordeEngine({ rng: makeRng(9106) });
  wEng.selectStarterWeapon("sword");
  wEng.startMap(2, false);
  wEng.equipment.weapon = H.generateUniqueItemById("miecz_tadka_z_firmy", 2, makeRng(9107), "normal", { itemLevel: 27 });
  const wTarget = wEng.spawnEnemy("basalt_golem", "normal", wEng.hero.x + 80, wEng.hero.y);
  wTarget.hp = 99999; wTarget.maxHp = 99999;
  wEng.hero.attackCount = 3; // next attack is #4
  wEng.hero.barrier = 0;
  wEng.projectiles = [];
  wEng.performBasicAttack(wTarget, wEng.getHeroStats());
  assert.ok(wEng.projectiles.some((p) => p.isOvertimeWave && (p.applyBurn || p.opts?.applyBurn)), "miecz_tadka_z_firmy must fire fiery wave on 4th Sword swing");
  wTarget.burnTimer = 0;
  wEng.updateProjectiles(0.15, wEng.getHeroStats());
  assert.ok(wTarget.burnTimer > 0, "miecz_tadka_z_firmy fiery wave must ignite hit enemies");
  assert.ok(wEng.hero.barrier > 0, "miecz_tadka_z_firmy must grant +10% Max HP Barrier on 4th swing");
  const tadekRep = wEng.computeBuildDpsReport(2);
  assert.ok(tadekRep.activeStatuses.some((s) => s.id === "burn"), "computeBuildDpsReport must include Burn from miecz_tadka_z_firmy");
  assert.ok(tadekRep.powers.some((p) => p.id === "unique_miecz_tadka_z_firmy" && p.dpsSingle > 0), "computeBuildDpsReport must include miecz_tadka_z_firmy power");

  // 5b. Korona Króla Obszczymurów (every 2.5s -> 2x Poison + slow)
  wEng.equipment.helmet = H.generateUniqueItemById("helm_korony_obszczymura", 2, makeRng(9108), "normal", { itemLevel: 27 });
  wTarget.poisonStacks = 0;
  wTarget.obszczymurSlowTimer = 0;
  wEng.hero.obszczymurAuraTimer = 2.46;
  wEng._tickUniqueCombatEffects(0.05, wEng.getHeroStats());
  assert.ok(wTarget.poisonStacks >= 2, "helm_korony_obszczymura must apply 2x Poison stacks");
  assert.ok(wTarget.obszczymurSlowTimer > 0, "helm_korony_obszczymura must apply slow timer");
  const obszRep = wEng.computeBuildDpsReport(2);
  assert.ok(obszRep.activeStatuses.some((s) => s.id === "poison"), "computeBuildDpsReport must include Poison from helm_korony_obszczymura");
  assert.ok(obszRep.powers.some((p) => p.id === "unique_helm_korony_obszczymura" && p.dpsAoe > 0));

  // 5c. Pancerz Twojego Taty (Rocznik '98) (<45% HP -> 35% Barrier + knockback wave, 10s CD)
  wEng.equipment.armor = H.generateUniqueItemById("zbroja_twojego_taty_prime", 2, makeRng(9109), "normal", { itemLevel: 27 });
  wEng.hero.tataGuardCd = 0;
  wEng.hero.invulnTimer = 0;
  wEng.hero.barrier = 0;
  wEng.hero.maxHp = 200;
  wEng.hero.hp = 100;
  wTarget.stunTimer = 0;
  const oldTargetHp = wTarget.hp;
  wEng.damageHero(45, "physical", false, false); // drops HP cleanly below 45% of maxHp
  assert.ok(wEng.hero.barrier >= 60, "zbroja_twojego_taty_prime must grant 35% Max HP barrier below 45% HP");
  assert.ok(wEng.hero.tataGuardCd > 9.0, "zbroja_twojego_taty_prime must enter 10s cooldown");
  assert.ok(wTarget.hp < oldTargetHp && wTarget.stunTimer > 0, "zbroja_twojego_taty_prime must stun & damage nearby horde");
  const tataRep = wEng.computeBuildDpsReport(2);
  assert.ok(tataRep.survival.emergencyBarrier > 0 && tataRep.activeCombos.some((c) => c.id === "syn_tata_iron_will"), "computeBuildDpsReport must expose defensive barrier synergy for zbroja_twojego_taty_prime");

  // 5d. Trampki Miśka z Nadarzyna (2s WASD sprint + 4s lightning sparks + Shock)
  wEng.equipment.boots = H.generateUniqueItemById("buty_miska_z_nadarzyna", 2, makeRng(9110), "normal", { itemLevel: 27 });
  wEng.hero.isMoving = true;
  wEng.hero.misiekMoveTimer = 1.96;
  wEng.hero.misiekSparkTimer = 3.96;
  wEng.hero.misiekSprintTimer = 0;
  wTarget.burnTimer = 0;
  wTarget.poisonTimer = 0;
  wTarget.bleedTimer = 0;
  wTarget.shockTimer = 0;
  wEng._tickUniqueMovementEffects(0.05, wEng.getHeroStats(), wEng.enemies);
  assert.ok(wEng.hero.misiekSprintTimer > 1.5, "buty_miska_z_nadarzyna must grant +22% sprint buff after 2s movement");
  assert.ok(wTarget.shockTimer > 0, "buty_miska_z_nadarzyna must apply Shock from lightning sparks after 4s movement");
  const misiekRep = wEng.computeBuildDpsReport(2);
  assert.ok(misiekRep.activeStatuses.some((s) => s.id === "shock"), "computeBuildDpsReport must include Shock from buty_miska_z_nadarzyna");

  // 5e. Sygnet Wiecznego Korisa (every 6.0s -> -1.2s spell CD + 25% Max Mana + Spell Chain DPS & Mana Regen in report)
  wEng.gemStash.push({ uid: 901, kind: "skill", gemId: "fireball", tier: 1, quality: 0, equippedChain: 0 });
  wEng.spellSlots[0].unlocked = true;
  wEng.spellSlots[0].spellId = "fireball";
  wEng.spellSlots[0].skillUid = 901;
  wEng.spellSlots[0].cd = 2.5;
  const repBeforeKoris = wEng.computeBuildDpsReport(2);
  wEng.equipment.ring = H.generateUniqueItemById("pierscien_wiecznego_korisa", 2, makeRng(9111), "normal", { itemLevel: 27 });
  wEng.hero.mana = 0;
  wEng.hero.korisPulseTimer = 5.96;
  wEng._tickUniqueCombatEffects(0.05, wEng.getHeroStats());
  assert.ok(Math.abs(wEng.spellSlots[0].cd - 1.3) < 0.05, `pierscien_wiecznego_korisa must cut spell CD by 1.2s (expected 1.3s, got ${wEng.spellSlots[0].cd})`);
  assert.ok(wEng.hero.mana > 0, "pierscien_wiecznego_korisa must restore 25% Max Mana");
  const repAfterKoris = wEng.computeBuildDpsReport(2);
  assert.ok(repAfterKoris.mana.regen > repBeforeKoris.mana.regen, "computeBuildDpsReport must reflect Koris Mana Regen boost");
  assert.ok(repAfterKoris.chains[0].dpsSingle > repBeforeKoris.chains[0].dpsSingle, "computeBuildDpsReport must factor Koris -1.2s CD into Spell Chain DPS");

  // 6. World Unique drops in rollLoot (Rare Elites ~3.5%, Treasure Goblins ~15%) & updateBreach (no ev ReferenceError!)
  const dropEng = new H.HordeEngine({ rng: makeRng(9112) });
  dropEng.selectStarterWeapon("sword");
  dropEng.startMap(2, false);
  dropEng._firstSkillDropped = true;
  dropEng._firstSupportDropped = true;
  let rareWorldUniques = 0;
  for (let i = 0; i < 600; i++) {
    dropEng.lootDrops = [];
    dropEng.rollLoot({ x: 500, y: 500, rarity: "rare", isTreasureGoblin: false, name: "Czempion", key: "crypt_guard" }, {});
    rareWorldUniques += dropEng.lootDrops.filter((d) => d.kind === "item" && d.item?.isUnique).length;
  }
  assert.ok(rareWorldUniques >= 8 && rareWorldUniques <= 40, `Expected ~3.5% (~21/600) World Uniques from Rare Elites, got ${rareWorldUniques}`);

  let goblinWorldUniques = 0;
  for (let i = 0; i < 400; i++) {
    dropEng.lootDrops = [];
    dropEng.rollLoot({ x: 500, y: 500, rarity: "rare", isTreasureGoblin: true, name: "Złoty Skarbnik", key: "goblin" }, {});
    goblinWorldUniques += dropEng.lootDrops.filter((d) => d.kind === "item" && d.item?.isUnique).length;
  }
  assert.ok(goblinWorldUniques >= 38 && goblinWorldUniques <= 85, `Expected ~15% (~60/400) World Uniques from Treasure Goblins, got ${goblinWorldUniques}`);

  // updateBreach gold/abyss completion must not throw ReferenceError on ev
  dropEng.breach = { x: 600, y: 400, kills: 60, timeLeft: 0.01, spawnTimer: 1.0 };
  dropEng.updateBreach(0.05);
  assert.equal(dropEng.breach, null, "updateBreach must complete cleanly without ev ReferenceError");

  // 7. Zero ctx.shadowBlur or ctx.filter in scripts/horde_game.js
  const srcText = fs.readFileSync(path.join(__dirname, "../scripts/horde_game.js"), "utf8")
    + "\n" + fs.readFileSync(path.join(__dirname, "../scripts/modules/horde_renderer.js"), "utf8");
  assert.equal(/\bctx\.(shadowBlur|filter)\s*=/.test(srcText), false, "horde_game.js must contain ZERO ctx.shadowBlur or ctx.filter assignments");
});

test("v0.9.5 Partia 1: Anti-One-Shot mLvl 120 + Armor Rating, Uncapped Forge/Gem Scaling, Vendor Stepper, Bounties isDummy/Scaling, 2-Seg Flask & Status Badges, Anti-Cheese Guard", () => {
  // 1. DIFFICULTIES, Anti-One-Shot mLvl 120 Boss Slam & Armor Rating Scaling
  assert.equal(H.DIFFICULTIES.normal.dmgMul, 1.00);
  assert.equal(H.DIFFICULTIES.hard.dmgMul, 1.18);
  assert.equal(H.DIFFICULTIES.nightmare.dmgMul, 1.36);
  assert.equal(H.DIFFICULTIES.nightmare.hpMul, 2.35);

  const eng = new H.HordeEngine({ rng: makeRng(9501) });
  eng.selectStarterWeapon("sword");
  eng.level = 50;
  eng.difficulty = "normal";
  eng.startMap(25, false); // Normal Tier 25 -> mLvl 120
  assert.equal(eng.getMapMonsterLevel(25, "normal"), 120);

  for (const slot of ["weapon", "shield", "armor", "helmet", "boots", "ring", "ring2", "amulet"]) {
    eng.equipment[slot] = H.generateItem(25, slot, false, false, eng.rng, {
      itemLevel: 120,
      forcedRarityKey: "rare",
      forcedOffhandSubtype: slot === "shield" ? "shield" : undefined
    });
  }
  assert.ok(eng.equipment.armor.armor > 100 && eng.equipment.armor._v095ArmorRating === true, "Armor piece at iLvl 120 must have flat Armor Rating + _v095ArmorRating flag");
  assert.ok(eng.equipment.shield.armor > 80 && eng.equipment.helmet.armor > 50 && eng.equipment.boots.armor > 35);

  const st120 = eng.getHeroStats();
  assert.ok(st120.armorRating >= 500, `Expected high Armor Rating at iLvl 120, got ${st120.armorRating}`);
  assert.ok(st120.armorDR >= 0.34 && st120.armorDR <= 0.65, `Expected realistic PoE mLvl 120 armorDR (0.34..0.65), got ${st120.armorDR}`);

  const boss120 = eng.scaleEnemy({ id: "b_test", hpMul: 1, dmgMul: 1, speed: 120, armor: 0.16, xp: 100 }, "boss");
  const slamAfterDr = Math.round(boss120.dmg * 1.75 * (1 - st120.dmgReduction));
  assert.ok(slamAfterDr < st120.maxHp * 0.70, `mLvl 120 Boss Slam (${slamAfterDr}) must NOT one-shot well-geared Lv50 Hero (${st120.maxHp} HP)`);

  // Legacy armor migration in load() + Starter armor preservation
  const legacySave = {
    version: "v0.9.1",
    level: 30,
    tier: 10,
    equipment: {
      armor: { id: "leg_arm", slot: "armor", name: "Stara Zbroja", rarity: "Rzadki", rarityKey: "rare", itemLevel: 60, armor: 18, hp: 50 },
      shield: { id: "starter_sh", slot: "shield", name: "Tarcza", rarity: "Zwykły", rarityKey: "common", itemLevel: 1, armor: 7, _v095ArmorRating: true }
    },
    backpack: [
      { id: "leg_helm", slot: "helmet", name: "Stary Hełm", rarity: "Rzadki", rarityKey: "rare", itemLevel: 60, armor: 9 }
    ]
  };
  const prevLS = globalThis.localStorage;
  try {
    globalThis.localStorage = { getItem: () => JSON.stringify(legacySave), setItem: () => {} };
    const migEng = new H.HordeEngine({ rng: makeRng(9502) });
    assert.ok(migEng.equipment.armor.armor > 60 && migEng.equipment.armor._v095ArmorRating === true, "load() must migrate legacy % armor to scaled Armor Rating");
    assert.ok(migEng.backpack[0].armor > 35 && migEng.backpack[0]._v095ArmorRating === true, "load() must migrate backpack legacy % armor");
    assert.equal(migEng.equipment.shield.armor, 7, "Starter shield marked _v095ArmorRating must preserve 7 armor");
  } finally {
    if (prevLS === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLS;
  }

  // UI formatting must show flat Pancerz (no %) on items and Armor Rating in Hero stats
  const mockApp = Object.assign(Object.create(H.HordeApp.prototype), { engine: eng });
  const ttHtml = mockApp.buildItemTooltipHtml(eng.equipment.armor, { isEquipped: true });
  assert.ok(ttHtml.includes("Pancerz") && ttHtml.includes(`+${eng.equipment.armor.armor} <`), "Item tooltip must display flat Pancerz +X without %");
  assert.ok(!ttHtml.includes(`+${eng.equipment.armor.armor}%`), "Item tooltip must NOT append % to Armor Rating");
  const compactStats = mockApp.formatItemStats(eng.equipment.armor);
  assert.ok(compactStats.includes(`Pancerz +${eng.equipment.armor.armor}<`), "Compact item stats must display Pancerz +X without %");
  const dpsRep = eng.computeBuildDpsReport(25);
  assert.equal(dpsRep.survival.armorRating, st120.armorRating);

  // 2. Full Endgame Forge Currency & Gem Tier Scaling
  assert.ok(H.getCurrencyMLvlScale(120) > H.getCurrencyMLvlScale(60) && H.getCurrencyMLvlScale(150) > H.getCurrencyMLvlScale(120));
  assert.ok(H.getGemDropMLvlMul(140) > H.getGemDropMLvlMul(100), "Gem drop multiplier must continue growing above mLvl 100");
  for (let i = 0; i < 60; i++) {
    assert.equal(H.rollGemTierForMLvl(59, makeRng(9510 + i)), 1);
    assert.equal(H.rollGemTierForMLvl(60, makeRng(9520 + i)), 2);
  }
  const t3Rolls = [];
  for (let i = 0; i < 120; i++) {
    const t = H.rollGemTierForMLvl(120, makeRng(9600 + i));
    assert.ok(t >= 2, `mLvl 120 must NEVER roll T1 gems, got T${t}`);
    t3Rolls.push(t);
  }
  assert.ok(t3Rolls.includes(3), "mLvl 120 must be able to roll T3 gems");

  eng.lootDrops = [];
  eng.handleBossDefeated({ ...boss120, rarity: "boss", name: "Boss 120", x: 500, y: 500 });
  const bossEmber = eng.lootDrops.find((d) => d.kind === "ember");
  const bossEss = eng.lootDrops.find((d) => d.kind === "essence");
  assert.ok(bossEmber && bossEmber.amount >= 20, `mLvl 120 Boss must drop uncapped Embers (>=20), got ${bossEmber?.amount}`);
  assert.ok(bossEss && bossEss.amount >= 18, `mLvl 120 Boss must drop uncapped Essence (>=18), got ${bossEss?.amount}`);
  assert.ok(eng.getForgeSalvageYield(eng.equipment.armor) >= 6, "Salvaging iLvl 120 Rare must include endgame iLvl bonus");

  // Uncapped Breach rewards at mLvl 120
  const highBreach = eng.computeBreachRewards(18, { extraLootJuice: 2.5 });
  const lowTierEng = new H.HordeEngine({ rng: makeRng(9503) });
  lowTierEng.startMap(1, false);
  const lowBreach = lowTierEng.computeBreachRewards(18, { extraLootJuice: 0 });
  assert.ok(highBreach.embers > lowBreach.embers * 3 && highBreach.essence > lowBreach.essence * 3, "mLvl 120 juiced Breach rewards must outscale Tier 1 without old 2.2 cap");

  // 3. Vendor Uncap + Stepper + Strict isDummy & Hideout Bounty Exclusion + Scaled Bounties
  eng.clearedTiers[25] = true;
  assert.equal(eng.getVendorMaxILvl(), 120);
  eng.setVendorTargetILvl(95);
  assert.equal(eng.getVendorReferenceLevel(), 95);
  eng.refreshVendorStock(false);
  const vendorGear = eng.vendorStock.filter((o) => o.kind === "item");
  const vendorGems = eng.vendorStock.filter((o) => o.kind === "gem");
  assert.ok(vendorGear.every((o) => o.item.itemLevel === 95 && o.item.reqLevel <= eng.level), "Vendor items must match target iLvl 95 and clamp reqLevel <= hero.level");
  assert.ok(vendorGems.every((o) => o.gemTier >= 2), "Vendor at refLvl 95 must strictly sell >= T2 gems");

  // Strict Hideout & isDummy Bounty exclusion
  const bEng = new H.HordeEngine({ rng: makeRng(9504) });
  bEng.selectStarterWeapon("sword");
  bEng.level = 45;
  bEng.clearedTiers[15] = true; // mLvl 70 -> endgame bounty rewards + minMLvl
  bEng.enterHideout();
  bEng.rollBountyContracts(true);
  assert.equal(bEng.activeContracts.length, 5);
  assert.ok(bEng.activeContracts.every((c) => c.reward && c.reward.embers > 0 && c.reward.essence > 0 && (c.reward.gemCount === 0 || c.reward.gemTier >= 2)), "Endgame Bounties at refMLvl >= 60 must award scaled Forge currencies & T2+ gems");
  const cat = require("../scripts/content_catalog.js").BOUNTY_CONTRACTS;
  const firstContract = bEng.activeContracts[0];
  const firstDef = cat.find((d) => d.id === firstContract.id);
  const metaForFirst = { ...(firstDef.filter || {}), modCount: 4, portalsLost: 0, mLvl: 70 };
  const beforeProg = bEng.activeContracts.map((c) => c.progress);
  bEng.trackContractProgress(firstDef.goalType, 3, { ...metaForFirst, isDummy: false });
  assert.deepEqual(bEng.activeContracts.map((c) => c.progress), beforeProg, "Hideout MUST block all Bounty progress");
  bEng.startMap(15, false);
  bEng.trackContractProgress(firstDef.goalType, 3, { ...metaForFirst, isDummy: true });
  bEng.handleEnemyDeath({ id: "dummy_1", isDummy: true, name: "Kukła", rarity: "normal", x: 500, y: 500, gold: 0, xp: 0 });
  assert.deepEqual(bEng.activeContracts.map((c) => c.progress), beforeProg, "Dummy kills/hits MUST never advance Bounties");
  bEng.trackContractProgress(firstDef.goalType, 3, { ...metaForFirst, isDummy: false });
  assert.ok(bEng.activeContracts[0].progress > beforeProg[0], "Real combat enemy must advance matching Bounty progress");

  // 4. Flask 2-Segment UI Clarity & Hero Overhead Status Badges
  const indexHtml = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  const cssText = fs.readFileSync(path.join(__dirname, "../horde.css"), "utf8");
  assert.ok(cssText.includes(".flask-bar::after") && cssText.includes(".skill-btn.charges-1"), "horde.css must define 2-segment flask divider and charge classes");
  assert.ok(indexHtml.includes("Ładunki: 2/2"), "index.html must initialize flask counters with Ładunki: 2/2");

  const makeMockEl = () => ({ textContent: "", innerHTML: "", style: {}, className: "", dataset: {}, offsetWidth: 0, classList: { _s: new Set(), add(k) { this._s.add(k); }, remove(k) { this._s.delete(k); }, contains(k) { return this._s.has(k); }, toggle(k, f) { if (f) this._s.add(k); else this._s.delete(k); } } });
  const domMap = {
    "#fill-life": makeMockEl(), "#cd-life": makeMockEl(), "#btn-life": makeMockEl(),
    "#fill-speed": makeMockEl(), "#cd-speed": makeMockEl(), "#btn-speed": makeMockEl()
  };
  eng.hero.lifeFlask = 65; // 1 charge (65% -> 1/2)
  eng.hero.lifeFlaskCd = 0;
  eng.hero.lifeBuff = 0;
  eng.hero.speedFlask = 30; // 0 charges (30% -> 60% to next)
  eng.hero.speedFlaskCd = 0;
  eng.hero.speedBuff = 0;
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  try {
    globalThis.document = { body: makeMockEl(), querySelector: (sel) => domMap[sel] || null, querySelectorAll: () => [] };
    globalThis.window = { requestAnimationFrame: () => 0, setTimeout: () => 0, clearTimeout: () => {} };
    H.HordeApp.prototype.updateHud.call(Object.assign(Object.create(H.HordeApp.prototype), { engine: eng, _lastHudSlow: 0 }));
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  }
  assert.equal(domMap["#cd-life"].textContent, "Ładunki: 1/2");
  assert.ok(domMap["#btn-life"].classList._s.has("charges-1"), "65% flask must set .charges-1 on #btn-life");
  assert.equal(domMap["#cd-speed"].textContent, "0/2 (60%)");
  assert.ok(domMap["#btn-speed"].classList._s.has("charges-0"), "30% flask must set .charges-0 on #btn-speed");

  // Status badges rendered above Hero HP bar via drawHero without shadowBlur/filter
  eng.hero.burnTimer = 2.4;
  eng.hero.shockTimer = 1.8;
  eng.hero.thcBuffTimer = 1.0;
  const drawnTexts = [];
  const badgeCtx = {
    globalCompositeOperation: "source-over", globalAlpha: 1, font: "", textAlign: "", textBaseline: "",
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, quadraticCurveTo() {}, quadraticCurveTo() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, setLineDash() {}, drawImage() {},
    fillText(txt) { drawnTexts.push(txt); },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; }
  };
  const badgeRenderer = {
    engine: eng, _heroHpTrail: eng.hero.hp, _damageFlash: 0,
    getImg() { return null; }, heroSpec: H.HordeRenderer.prototype.heroSpec, _drawWeaponGlowLayer: H.HordeRenderer.prototype._drawWeaponGlowLayer
  };
  H.HordeRenderer.prototype.drawHero.call(badgeRenderer, badgeCtx, eng.hero, 0.5);
  assert.ok(drawnTexts.some((t) => t.includes("2.4s")) && drawnTexts.some((t) => t.includes("1.8s")) && drawnTexts.some((t) => t.includes("1.0s")), "drawHero must render overhead pill timers for active Hero statuses");

  // 5. Anti-Cheese Guard Mechanics & Surrounded Pressure
  const gEng = new H.HordeEngine({ rng: makeRng(9505) });
  gEng.selectStarterWeapon("sword");
  gEng.startMap(1, false);
  gEng.enemies = [
    { id: 1, x: gEng.hero.x + 60, y: gEng.hero.y, hp: 500, maxHp: 500, rarity: "normal", dmg: 20, speed: 60, atkTimer: 0.5, stunTimer: 0, role: "melee", anim: "idle", animTimer: 0 },
    { id: 2, x: gEng.hero.x - 500, y: gEng.hero.y, hp: 500, maxHp: 500, rarity: "normal", dmg: 20, speed: 60, atkTimer: 0.5, stunTimer: 0, role: "melee", anim: "idle", animTimer: 0 },
    { id: 3, x: gEng.hero.x + 150, y: gEng.hero.y, hp: 5000, maxHp: 5000, rarity: "boss", dmg: 60, speed: 90, atkTimer: 0.5, stunTimer: 0, staggerTimer: 0, role: "boss", anim: "idle", animTimer: 0 }
  ];
  gEng.hero.barrier = 0;
  gEng.hero.invulnTimer = 0;
  const xBeforeGuard = gEng.enemies[0].x;
  assert.equal(gEng.triggerGuard(), true);
  assert.equal(gEng.hero.barrier, 0, "Whiffed Guard must grant ZERO initial Barrier");
  assert.equal(gEng.enemies[0].x, xBeforeGuard, "Whiffed Guard must NOT knock back nearby mobs on activation");

  // Perfect Parry (0..0.26s): 90% DR + 35% CD refund (floor >= 3.0s) + +10% barrier + single-attacker stun 0.9s + narrow push
  gEng.hero.guardElapsed = 0.10;
  gEng.hero.hp = gEng.hero.maxHp;
  const cdBeforeParry = gEng.hero.guardCd;
  const parryDealt = gEng.damageHero(100, "physical", false, false, gEng.enemies[0]);
  assert.ok(parryDealt <= 12, `Perfect Parry must apply 90% DR, dealt=${parryDealt}`);
  assert.equal(gEng.enemies[0].stunTimer, 0.9, "Perfect Parry must stun attacking mob for 0.9s");
  assert.ok(Math.abs(gEng.hero.guardCd - Math.max(3.0, cdBeforeParry * 0.65)) < 0.05, "Perfect Parry must refund 35% Guard CD");
  assert.equal(gEng.hero.counterDmgBonus, 0.35);

  // DoT bypasses active Guard completely
  gEng.hero.barrier = 0;
  const hpBeforeDot = gEng.hero.hp;
  const dotDealt = gEng.damageHero(25, "fire", false, true, null);
  assert.ok(dotDealt >= 15 && gEng.hero.hp < hpBeforeDot, `DoT damage must bypass active Guard (dealt=${dotDealt})`);

  // Overwhelmed Standard Guard DR progression: 55% -> 40% -> 25%
  gEng.hero.guardCd = 0;
  gEng.hero.guardActive = 0.55;
  gEng.hero.guardElapsed = 0.35; // past 0.26s parry window
  gEng.hero.guardBlockedHit = false;
  gEng.hero.guardHitsTaken = 0;
  gEng.hero.guardGraceTimer = 0;
  gEng.hero.barrier = 0;
  gEng.equipment.shield = null;
  gEng.equipment.armor = null;
  gEng.equipment.helmet = null;
  gEng.equipment.boots = null;
  const h1 = gEng.damageHero(100, "physical", false, false, gEng.enemies[2]);
  gEng.hero.barrier = 0;
  const h2 = gEng.damageHero(100, "physical", false, false, gEng.enemies[2]);
  gEng.hero.barrier = 0;
  const h3 = gEng.damageHero(100, "physical", false, false, gEng.enemies[2]);
  assert.ok(h1 < h2 && h2 < h3, `Standard Guard hits must escalate as Guard breaks (${h1} < ${h2} < ${h3})`);

  // Surrounded Pressure: standing still >= 1.2s with >= 3 non-dummy mobs <= 100px accelerates atkTimer by 1.20x
  const sEng = new H.HordeEngine({ rng: makeRng(9506) });
  sEng.selectStarterWeapon("sword");
  sEng.startMap(1, false);
  sEng.hero.stillTimer = 1.5;
  sEng.keys = {};
  const mkNear = (id, dx) => ({ id, x: sEng.hero.x + dx, y: sEng.hero.y, hp: 500, maxHp: 500, rarity: "normal", dmg: 10, speed: 60, atkTimer: 2.0, stunTimer: 0, role: "melee", anim: "idle", animTimer: 0, enteredArena: true, mods: [] });
  sEng.enemies = [mkNear(1, 50), mkNear(2, -50), mkNear(3, 75)];
  sEng.updateEnemies(0.5);
  assert.ok(Math.abs(sEng.enemies[0].atkTimer - 1.40) < 0.05, `Surrounded Pressure must tick atkTimer 1.20x faster (2.0 - 0.6 = 1.40), got ${sEng.enemies[0].atkTimer}`);
});

test("v0.9.5 Partia 2: Cursor Aim [C], Mana Economy & Flask [R], Single-Source SpellMath, Heal Fix & 10 Constant Syncs", () => {
  const fs = require("fs");
  const path = require("path");
  const rootDir = path.join(__dirname, "..");

  // 1. Cursor Aim [C] module, persistence, camera-relative projection, 48px magnetic lock & zero shadowBlur/filter
  assert.ok(H.HordeAim && H.HordeMana && H.HordeSpellMath, "HordeAim, HordeMana, and HordeSpellMath must be exported");

  let savedJson = null;
  const prevLS = global.localStorage;
  global.localStorage = {
    getItem: () => savedJson,
    setItem: (_k, v) => { savedJson = v; }
  };
  const aimEng = new H.HordeEngine({ rng: makeRng(9601) });
  aimEng.selectStarterWeapon("bow");
  assert.equal(aimEng.aimMode, "auto", "Default aimMode must be 'auto'");
  assert.equal(aimEng.toggleAimMode(), "cursor", "toggleAimMode must switch to 'cursor'");
  aimEng.save();
  const aimReloaded = new H.HordeEngine({ rng: makeRng(9602) });
  assert.equal(aimReloaded.aimMode, "cursor", "aimMode='cursor' must persist across save()/load()");
  global.localStorage = prevLS;

  // Camera-relative world projection & 48px magnetic target lock
  aimEng.startMap(1, false);
  H.HordeAim.setPointerScreen(aimEng, 640, 360, true, false);
  aimEng.cameraX = 100;
  aimEng.cameraY = 200;
  const cw1 = H.HordeAim.projectCursorWorld(aimEng);
  aimEng.cameraX = 420;
  aimEng.cameraY = 380;
  const cw2 = H.HordeAim.projectCursorWorld(aimEng);
  assert.ok(cw2.x > cw1.x + 250 && cw2.y > cw1.y + 120, "projectCursorWorld must follow camera movement without new mousemove");

  // Magnetic lock within 48px snaps onto enemy; cursor angle drives projectile direction
  aimEng.enemies = [{
    id: 777, x: cw2.x + 24, y: cw2.y - 12, hp: 500, maxHp: 500,
    rarity: "normal", size: 48, dmg: 10, speed: 60, atkTimer: 2, stunTimer: 0, enteredArena: true, mods: []
  }];
  const aimCtx = aimEng.getAimContext();
  assert.equal(aimCtx.isCursor, true);
  assert.equal(aimCtx.target?.id, 777, "Cursor within 48px must magnetically lock onto enemy");

  // Cursor Aim drives bow projectile toward cursor angle (even when an enemy is closer in opposite direction)
  aimEng.enemies.push({
    id: 778, x: aimEng.hero.x - 120, y: aimEng.hero.y, hp: 500, maxHp: 500,
    rarity: "normal", size: 48, dmg: 10, speed: 60, atkTimer: 2, stunTimer: 0, enteredArena: true, mods: []
  });
  H.HordeAim.setPointerScreen(aimEng, 1180, 360, true, false); // far right of hero
  aimEng.cameraX = Math.max(0, aimEng.hero.x - 640 / H.CAMERA_ZOOM);
  aimEng.cameraY = Math.max(0, aimEng.hero.y - 360 / H.CAMERA_ZOOM);
  aimEng.projectiles = [];
  aimEng.performBasicAttack(aimEng.enemies[1], aimEng.getHeroStats());
  assert.ok(aimEng.projectiles.length >= 1 && aimEng.projectiles[0].vx > 0, "Bow attack in Cursor Mode must shoot toward cursor (right), not closest auto target (left)");

  // Zero ctx.shadowBlur / ctx.filter in new modules & renderer
  for (const rel of ["scripts/modules/horde_aim.js", "scripts/modules/horde_mana.js", "scripts/modules/horde_spell_math.js", "scripts/modules/horde_renderer.js"]) {
    const src = fs.readFileSync(path.join(rootDir, rel), "utf8");
    assert.ok(!/\bctx\.(shadowBlur|filter)\s*=/.test(src), `${rel} must contain ZERO ctx.shadowBlur / ctx.filter assignments`);
  }

  // 2. Mana Economy & Mana Flask [R]
  const manaEng = new H.HordeEngine({ rng: makeRng(9603) });
  manaEng.selectStarterWeapon("sword");
  const swSt = manaEng.getHeroStats();
  const staffEng = new H.HordeEngine({ rng: makeRng(9604) });
  staffEng.selectStarterWeapon("staff");
  const stfSt = staffEng.getHeroStats();
  assert.ok(stfSt.maxMana > swSt.maxMana * 1.18, `Staff must grant +25% MaxMana (${swSt.maxMana} -> ${stfSt.maxMana})`);
  assert.ok(stfSt.manaRegen > swSt.manaRegen * 1.15, `Staff must grant +20% ManaRegen (${swSt.manaRegen} -> ${stfSt.manaRegen})`);

  // All 39 Support Gems have explicit manaMul
  const runeKeys = Object.keys(H.RUNES);
  assert.equal(runeKeys.length, 39);
  for (const rk of runeKeys) {
    assert.ok(typeof H.RUNES[rk].manaMul === "number", `RUNES.${rk} must define numeric manaMul`);
    assert.ok(typeof H.HordeMana.RUNE_MANA_MUL[rk] === "number", `HordeMana.RUNE_MANA_MUL.${rk} must exist`);
  }
  assert.equal(H.RUNES.trig_blood_sacrifice.manaMul, 0, "trig_blood_sacrifice must have manaMul=0");

  // Multiplicative spell mana cost (fireball base 6 * del_multi 1.30 * trig_echo 1.35 = 11)
  manaEng.startMap(1, false);
  const fbGem = { uid: "g_fb_m", kind: "skill", gemId: "fireball", tier: 1, quality: 0, equippedChain: 0 };
  const multiGem = { uid: "g_mul_m", kind: "delivery", gemId: "del_multi", tier: 1, quality: 0, equippedChain: 0 };
  const echoGem = { uid: "g_ech_m", kind: "trigger", gemId: "trig_echo", tier: 1, quality: 0, equippedChain: 0 };
  const bloodGem = { uid: "g_bld_m", kind: "trigger", gemId: "trig_blood_sacrifice", tier: 1, quality: 0, equippedChain: 0 };
  manaEng.gemStash.push(fbGem, multiGem, echoGem, bloodGem);
  manaEng.spellSlots[0].unlocked = true;
  manaEng.spellSlots[0].skillUid = fbGem.uid;
  manaEng.spellSlots[0].spellId = "fireball";
  manaEng.spellSlots[0].supportUids = [multiGem.uid, echoGem.uid, null];
  const mCostInfo = manaEng.getEffectiveSpellManaCost(manaEng.spellSlots[0]);
  const expectedFbCost = Math.round(H.SPELLS.fireball.manaCost * H.RUNES.del_multi.manaMul * H.RUNES.trig_echo.manaMul);
  assert.equal(mCostInfo.cost, expectedFbCost, `Expected ${expectedFbCost}, got ${mCostInfo.cost}`);
  assert.ok(mCostInfo.cost > H.SPELLS.fireball.manaCost, "Linked supports must multiplicatively raise mana cost");

  // Insufficient mana blocks cast & triggers manaStarvedTimer
  manaEng.enemies = [{ id: 1, x: manaEng.hero.x + 120, y: manaEng.hero.y, hp: 500, maxHp: 500, rarity: "normal", size: 48, dmg: 10, speed: 60, atkTimer: 2, stunTimer: 0, enteredArena: true, mods: [] }];
  manaEng.hero.mana = 2;
  manaEng.spellSlots[0].cd = 0;
  manaEng.hero.manaStarvedTimer = 0;
  const blocked = manaEng.tryCastSpellSlot(manaEng.spellSlots[0], manaEng.getHeroStats(), manaEng.enemies[0]);
  assert.equal(blocked, false, "Spell cast must be blocked when hero.mana < effective manaCost");
  assert.ok(manaEng.hero.manaStarvedTimer > 0, "Failed cast due to low mana must set hero.manaStarvedTimer > 0");

  // Blood Sacrifice overrides mana cost to 0
  manaEng.spellSlots[0].supportUids = [multiGem.uid, bloodGem.uid, null];
  const bCostInfo = manaEng.getEffectiveSpellManaCost(manaEng.spellSlots[0]);
  assert.equal(bCostInfo.cost, 0);
  assert.equal(bCostInfo.isBloodSacrifice, true);

  // Mana Flask [R]: restores 45% MaxMana + 5s +45% regen buff, 50/100 charge, 2.5s CD
  manaEng.hero.mana = 5;
  manaEng.hero.manaFlask = 100;
  manaEng.hero.manaFlaskCd = 0;
  manaEng.hero.manaFlaskBuff = 0;
  assert.equal(manaEng.useManaFlask(), true, "useManaFlask must succeed when mana < maxMana and charge >= 50");
  assert.equal(manaEng.hero.manaFlask, 50, "useManaFlask must consume 50 charge");
  assert.equal(manaEng.hero.manaFlaskCd, 2.5, "useManaFlask must set 2.5s CD");
  assert.equal(manaEng.hero.manaFlaskBuff, 5.0, "useManaFlask must grant 5.0s +45% regen buff");
  assert.ok(manaEng.hero.mana >= 5 + manaEng.hero.maxMana * 0.44, "useManaFlask must restore 45% MaxMana");
  assert.equal(manaEng.useManaFlask(), false, "useManaFlask must reject while on CD");

  // Mana Leech cap (12% MaxMana/s) & Mana-on-Kill + Boss flask regen
  manaEng.hero.mana = 0;
  manaEng.hero.manaLeechPool = 12;
  const leechSt = { ...manaEng.getHeroStats(), manaLeechPct: 0.20, maxMana: 100 };
  H.HordeMana.applyManaLeech(manaEng, 10000, leechSt);
  assert.ok(manaEng.hero.mana <= 12.01 && manaEng.hero.mana >= 11.99, `Mana Leech per second must be capped at 12% MaxMana/s, got ${manaEng.hero.mana}`);
  manaEng.hero.manaFlask = 20;
  H.HordeMana.gainManaOnKillAndFlask(manaEng, { rarity: "magic" }, leechSt);
  assert.equal(manaEng.hero.manaFlask, 30, "Magic kill must grant +10 Mana Flask charge");
  H.HordeMana.gainManaOnKillAndFlask(manaEng, { rarity: "rare" }, leechSt);
  assert.equal(manaEng.hero.manaFlask, 55, "Rare kill must grant +25 Mana Flask charge");

  // Gear Mana stats roll on Focus / Helmet / Amulet / Ring
  let sawManaGear = false;
  for (let i = 0; i < 40; i++) {
    const it = H.generateItem(3, "amulet", false, true, makeRng(9700 + i), { forcedRarityKey: "legendary" });
    if ((it.manaFlat || 0) > 0 || (it.manaRegen || 0) > 0 || (it.manaLeechPct || 0) > 0 || (it.manaOnKill || 0) > 0) {
      sawManaGear = true;
      break;
    }
  }
  assert.ok(sawManaGear, "Generated jewelry/focus/helmet items must roll Partia 2 mana stats");

  // 3. Single Source of Truth (resolveSpellChainStats) + Duplicate Diminishing + Heal Fixes
  const smEng = new H.HordeEngine({ rng: makeRng(9605) });
  smEng.selectStarterWeapon("staff");
  smEng.startMap(1, false);
  const sGem = { uid: "sm_fb", kind: "skill", gemId: "fireball", tier: 3, quality: 20, equippedChain: 0 };
  const f1 = { uid: "sm_fk1", kind: "delivery", gemId: "del_fork", tier: 2, quality: 10, equippedChain: 0 };
  const f2 = { uid: "sm_fk2", kind: "delivery", gemId: "del_fork", tier: 2, quality: 10, equippedChain: 0 };
  const t1 = { uid: "sm_tr1", kind: "trigger", gemId: "trig_echo", tier: 2, quality: 15, equippedChain: 0 };
  smEng.gemStash.push(sGem, f1, f2, t1);
  smEng.spellSlots[0].unlocked = true;
  smEng.spellSlots[0].skillUid = sGem.uid;
  smEng.spellSlots[0].spellId = "fireball";
  smEng.spellSlots[0].supportUids = [f1.uid, f2.uid, t1.uid];
  const smSt = smEng.getHeroStats();
  const resChain = smEng.resolveSpellChainStats(smEng.spellSlots[0], smSt);
  const effCdFn = smEng.getEffectiveSpellCd(smEng.spellSlots[0], smSt);
  const calcMath = smEng._computeSpellMath("fireball", sGem.tier, [f1, f2, t1], smSt, sGem.quality);
  assert.ok(Math.abs(resChain.effCd - effCdFn) < 0.001, `resolveSpellChainStats.effCd (${resChain.effCd}) must match getEffectiveSpellCd (${effCdFn})`);
  assert.ok(Math.abs(calcMath.effCd - effCdFn) < 0.01, `_computeSpellMath.effCd (${calcMath.effCd}) must match getEffectiveSpellCd (${effCdFn})`);
  assert.equal(resChain.forkSpec?.count, 3, "Duplicate del_fork (2x) must grant non-dead +3 forks (not capped at 2)");
  assert.ok(Array.isArray(calcMath.crossBonuses), "_computeSpellMath must expose crossBonuses array for live tooltips");

  // Unified 60% CDR cap
  smEng.equipment.amulet = { id: "cdr_test_a", slot: "amulet", name: "Test A", rarity: "Legendarny", color: "#facc15", cdrPct: 45 };
  smEng.equipment.ring = { id: "cdr_test_r", slot: "ring", name: "Test R", rarity: "Legendarny", color: "#facc15", cdrPct: 45 };
  assert.equal(smEng.getHeroStats().cdrPct, 60, "CDR cap must be unified at 60%");

  // Heal (Tarcza Odnowy) full fix: healPowerMul, del_single, eff_shield 45% cap, T5 Aegis mult, base Święty Rozbłysk on ANY offensive eff_* + T2 cleanse on chill/shock
  const hEng = new H.HordeEngine({ rng: makeRng(9606) });
  hEng.selectStarterWeapon("staff");
  hEng.startMap(1, false);
  const hSkill = { uid: "h_sk", kind: "skill", gemId: "heal", tier: 1, quality: 0, equippedChain: 0 };
  const hBurn = { uid: "h_bn", kind: "effect", gemId: "eff_burn_spread", tier: 1, quality: 0, equippedChain: 0 };
  const hShld = { uid: "h_sh", kind: "effect", gemId: "eff_shield", tier: 2, quality: 0, equippedChain: 0 };
  const hSing = { uid: "h_sg", kind: "delivery", gemId: "del_single", tier: 2, quality: 0, equippedChain: 0 };
  hEng.gemStash.push(hSkill, hBurn, hShld, hSing);
  hEng.spellSlots[0].unlocked = true;
  hEng.spellSlots[0].skillUid = hSkill.uid;
  hEng.spellSlots[0].spellId = "heal";
  hEng.spellSlots[0].supportUids = [null, null, null];
  const hSt = hEng.getHeroStats();
  const healBaseMath = hEng._computeSpellMath("heal", hSkill.tier, [], hSt, 0);
  const healSingleMath = hEng._computeSpellMath("heal", hSkill.tier, [hSing], hSt, 0);
  assert.ok(healSingleMath.healAmt > healBaseMath.healAmt, `del_single must boost healAmt (${healBaseMath.healAmt} -> ${healSingleMath.healAmt})`);

  hEng.spellSlots[0].supportUids = [hShld.uid, hBurn.uid, null];
  const healLinkedMath = hEng._computeSpellMath("heal", hSkill.tier, [hShld, hBurn], hSt, 0);
  assert.equal(healLinkedMath.healIsOffensive, true, "heal + eff_burn_spread must set healIsOffensive = true from T1");
  assert.ok(healLinkedMath.dpsSingle > 0 && healLinkedMath.dpsAoe > 0, "Offensive heal must compute real Święty Rozbłysk DPS");

  // Cast offensive heal (without del_*) at full HP when enemy is within 155px -> deals instant Święty Rozbłysk damage + raises barrier cap to 45% MaxHP!
  hEng.hero.hp = hEng.hero.maxHp;
  hEng.hero.mana = hEng.hero.maxMana;
  hEng.hero.barrier = hEng.hero.maxHp * 0.40;
  const hEnemy = { id: 901, x: hEng.hero.x + 110, y: hEng.hero.y, hp: 600, maxHp: 600, rarity: "normal", size: 48, dmg: 10, speed: 60, atkTimer: 2, stunTimer: 0, enteredArena: true, mods: [] };
  hEng.enemies = [hEnemy];
  hEng.spellSlots[0].cd = 0;
  hEng.tryCastSpellSlot(hEng.spellSlots[0], hEng.getHeroStats(), hEnemy);
  assert.ok(hEnemy.hp < 600, "heal + eff_burn_spread must deal base Święty Rozbłysk damage within 155px at T1");
  assert.ok(hEng.hero.barrier > hEng.hero.maxHp * 0.40, "eff_shield on heal must allow barrier above 35% up to 45% MaxHP");

  // 4. 10 Constant Syncs + Spell Crits -> trig_crit_reset + BOSS_UNIQUES real DPS + DOM Contract
  // eff_shock T5 deals +41% amp in combat & desc(5)
  assert.ok(H.RUNES.eff_shock.desc(5).includes("+41%"), `RUNES.eff_shock.desc(5) must show +41%, got: ${H.RUNES.eff_shock.desc(5)}`);
  assert.ok(H.RUNES.eff_shock.desc(5, 1.15).includes("+47%"), "RUNES.eff_shock.desc(5, qMul) must scale dynamically with quality");
  assert.ok(H.RUNES.del_orbit.desc(1).includes("maks. 8"), "RUNES.del_orbit.desc must state maks. 8");

  const shEng = new H.HordeEngine({ rng: makeRng(9607) });
  shEng.selectStarterWeapon("sword");
  shEng.startMap(1, false);
  const shE1 = { id: 1, x: shEng.hero.x + 80, y: shEng.hero.y, hp: 5000, maxHp: 5000, rarity: "normal", size: 48, dmg: 10, speed: 60, atkTimer: 2, stunTimer: 0, shockTimer: 4, shockAmp: 0.41, mods: [] };
  const shE2 = { id: 2, x: shEng.hero.x + 80, y: shEng.hero.y, hp: 5000, maxHp: 5000, rarity: "normal", size: 48, dmg: 10, speed: 60, atkTimer: 2, stunTimer: 0, shockTimer: 0, mods: [] };
  shEng.damageEnemy(shE1, 100, { allowCrit: false, source: "spell" });
  shEng.damageEnemy(shE2, 100, { allowCrit: false, source: "spell" });
  assert.equal(5000 - shE1.hp, 141, `Shock with shockAmp=0.41 must deal 141 dmg, got ${5000 - shE1.hp}`);
  assert.equal(5000 - shE2.hp, 100);

  // Spell crits trigger trig_crit_reset (throttled 0.25s)
  const crGem = { uid: "cr_sk", kind: "skill", gemId: "splash", tier: 1, quality: 0, equippedChain: 0 };
  const crTrig = { uid: "cr_tr", kind: "trigger", gemId: "trig_crit_reset", tier: 3, quality: 0, equippedChain: 0 };
  shEng.gemStash.push(crGem, crTrig);
  shEng.spellSlots[0].unlocked = true;
  shEng.spellSlots[0].skillUid = crGem.uid;
  shEng.spellSlots[0].spellId = "splash";
  shEng.spellSlots[0].supportUids = [crTrig.uid, null, null];
  shEng.spellSlots[0].cd = 4.0;
  shEng.time = 5.0;
  shEng._lastSpellCritTrigAt = -99;
  shEng.damageEnemy(shE2, 100, { forceCrit: true, source: "spell" });
  assert.ok(shEng.spellSlots[0].cd < 3.6, `Spell crit must reduce CD of trig_crit_reset slot, cd=${shEng.spellSlots[0].cd}`);

  // All 5 BOSS_UNIQUES have distinct real DPS rows in computeBuildDpsReport
  const bossUniqueIds = ["skeletal_sovereign_bow", "magma_colossus_aegis", "shadow_gargoyle_fangs", "ignis_worldbreaker_hammer", "lichwala_orbital_staff"];
  for (const uid of bossUniqueIds) {
    const uEng = new H.HordeEngine({ rng: makeRng(9610) });
    uEng.selectStarterWeapon("sword");
    const uIt = H.generateUniqueItemById(uid, 3, makeRng(9611), "normal");
    if (uIt.slot === "weapon") { uEng.equipment.weapon = uIt; uEng.equipment.shield = null; }
    else uEng.equipment[uIt.slot] = uIt;
    const uRep = uEng.computeBuildDpsReport(3);
    const uRow = uRep.powers.find((p) => p.id === `unique_${uid}`);
    assert.ok(uRow && (uRow.dpsSingle > 0 || uRow.dpsAoe > 0), `BOSS_UNIQUE ${uid} must have real combat DPS in computeBuildDpsReport`);
  }

  // index.html includes new Partia 2 modules + HUD controls & preserves DOM contract
  const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  for (const needle of [
    "scripts/modules/horde_aim.js",
    "scripts/modules/horde_mana.js",
    "scripts/modules/horde_spell_math.js",
    'id="btn-aim-mode"',
    'id="vital-mp-wrap"',
    'id="bar-mana"',
    'id="txt-mana"'
  ]) {
    assert.ok(html.includes(needle), `index.html must include ${needle}`);
  }
});

test("v0.9.5 Partia 3: 4 New Active Spells (14 total) + 12 New Support Gems (39 total), Full 14x12 Delivery Matrix, Single-Source DPS/Mana, Audio & Zero shadowBlur", () => {
  const rootDir = path.resolve(__dirname, "..");
  const SpellEntities = require("../scripts/modules/horde_spell_entities.js");
  const AudioEngine = require("../scripts/audio_engine.js");

  // 1. Exact catalog counts, T2->T5 ladders, unlock gates, manaMul, icons on disk, zero forbidden jargon
  const newSpells = ["mana_singularity", "frost_totem", "blood_lance", "storm_cyclone"];
  const newSupports = [
    "trig_step_pulse", "trig_parry_wrath",
    "del_homing", "del_cascade", "del_mine", "del_focused_beam",
    "eff_mana_overload", "eff_mana_siphon", "eff_alchemist_plague",
    "eff_blood_verdict", "eff_crit_amp", "eff_elemental_catalyst"
  ];
  const allSpellIds = Object.keys(H.SPELLS);
  const allRuneIds = Object.keys(H.RUNES);
  assert.equal(allSpellIds.length, 14, "Must have exactly 14 active spells");
  assert.equal(allRuneIds.length, 39, "Must have exactly 39 support gems");

  const forbiddenJargon = /\b(IIQ|IIR|CWDT|CoC|APS|Proliferacja|Alch\s*&\s*Go)\b/i;
  for (const sid of allSpellIds) {
    const sp = H.SPELLS[sid];
    assert.ok(fs.existsSync(path.join(rootDir, sp.icon)), `Missing spell icon on disk: ${sp.icon}`);
    assert.ok(Array.isArray(H.SKILL_TIER_PERKS[sid]) && H.SKILL_TIER_PERKS[sid].length === 4, `Missing T2-T5 ladder for ${sid}`);
    assert.equal(forbiddenJargon.test(`${sp.name} ${sp.shortDesc}`), false, `Forbidden jargon in spell ${sid}`);
  }
  for (const rid of allRuneIds) {
    const r = H.RUNES[rid];
    assert.ok(fs.existsSync(path.join(rootDir, r.icon)), `Missing support icon on disk: ${r.icon}`);
    assert.ok(H.RUNE_UNLOCK_GATES[rid], `Missing RUNE_UNLOCK_GATES.${rid}`);
    assert.ok(typeof r.manaMul === "number" && r.manaMul >= 0, `Invalid manaMul on RUNES.${rid}`);
    assert.equal(H.HordeMana.RUNE_MANA_MUL[rid], r.manaMul, `RUNE_MANA_MUL.${rid} must match RUNES.${rid}.manaMul`);
    assert.equal(forbiddenJargon.test(`${r.name} ${r.desc(3, 1.1)} ${r.shortStat(3, 1.1)}`), false, `Forbidden jargon in support ${rid}`);
  }
  assert.equal(H.RUNES.eff_mana_siphon.manaMul, 0.85, "eff_mana_siphon must have 0.85 manaMul (-15%)");

  // 2. Full 14 Active Skills x 12 Delivery Shapes Matrix (168 combinations!) — live cast + Single-Source SpellMath!
  const all12Deliveries = [
    "del_single", "del_multi", "del_chain", "del_nova", "del_pierce", "del_orbit",
    "del_fork", "del_vortex", "del_homing", "del_cascade", "del_mine", "del_focused_beam"
  ];
  const mEng = new H.HordeEngine({ rng: makeRng(9701) });
  mEng.selectStarterWeapon("staff");
  mEng.startMap(1, true);
  const stBase = mEng.getHeroStats();

  for (const sid of allSpellIds) {
    for (const did of all12Deliveries) {
      const sk = { uid: `p3_${sid}_${did}_sk`, kind: "skill", gemId: sid, tier: 3, quality: 10, equippedChain: 0 };
      const dg = { uid: `p3_${sid}_${did}_dl`, kind: "delivery", gemId: did, tier: 3, quality: 10, equippedChain: 0 };
      const math = mEng._computeSpellMath(sid, 3, [dg], stBase, 10);
      assert.ok(math && Number.isFinite(math.dpsSingle) && Number.isFinite(math.dpsAoe), `computeSpellMath failed for ${sid} + ${did}`);
      assert.ok(math.dpsSingle > 0 || math.healAmt > 0, `Zero output for ${sid} + ${did}`);
      assert.ok(math.manaCost > 0, `Mana cost must be > 0 for ${sid} + ${did}`);

      mEng.gemStash = [sk, dg];
      mEng.spellSlots[0].unlocked = true;
      mEng.spellSlots[0].skillUid = sk.uid;
      mEng.spellSlots[0].spellId = sid;
      mEng.spellSlots[0].supportUids = [dg.uid, null, null];
      mEng.spellSlots[0].cd = 0;
      mEng.hero.mana = mEng.hero.maxMana;
      const e1 = { id: 8001, x: mEng.hero.x + 150, y: mEng.hero.y, hp: 5000, maxHp: 5000, rarity: "normal", size: 60, dmg: 10, speed: 60, atkTimer: 2, stunTimer: 0, enteredArena: true, mods: [] };
      mEng.enemies = [e1];
      const ok = mEng.tryCastSpellSlot(mEng.spellSlots[0], stBase, e1, { forceFreeCast: true });
      assert.equal(ok, true, `tryCastSpellSlot must succeed for ${sid} + ${did}`);
    }
  }

  // Helper to equip a clean chain on an engine
  const makeEng = (seed, wpn = "staff") => {
    const e = new H.HordeEngine({ rng: makeRng(seed) });
    e.selectStarterWeapon(wpn);
    e.startMap(1, false);
    e.enemies = [];
    return e;
  };
  const equipChain = (eng, spellId, skillTier, supSpecs = []) => {
    const sk = { uid: "t_sk", kind: "skill", gemId: spellId, tier: skillTier, quality: 0, equippedChain: 0 };
    const sups = supSpecs.map((s, idx) => ({
      uid: `t_sup_${idx}`, kind: H.RUNES[s.id].slot, gemId: s.id, tier: s.tier || 3, quality: s.quality || 0, equippedChain: 0
    }));
    eng.gemStash = [sk, ...sups];
    eng.spellSlots[0].unlocked = true;
    eng.spellSlots[0].skillUid = sk.uid;
    eng.spellSlots[0].spellId = spellId;
    eng.spellSlots[0].supportUids = [sups[0]?.uid || null, sups[1]?.uid || null, sups[2]?.uid || null];
    eng.spellSlots[0].cd = 0;
    return { sk, sups };
  };
  const mkMob = (id, x, y, extra = {}) => ({
    id, x, y, hp: 6000, maxHp: 6000, es: 0, maxEs: 0, armor: 0, rarity: "normal", size: 64,
    dmg: 12, speed: 60, atkTimer: 2, stunTimer: 0, enteredArena: true, mods: [],
    burnTimer: 0, burnDps: 0, chillTimer: 0, poisonStacks: 0, poisonTimer: 0, poisonDpsPerStack: 0,
    shockTimer: 0, shockAmp: 0.25, bleedStacks: 0, bleedTimer: 0, bleedDps: 0, sunderStacks: 0, sunderTimer: 0,
    ...extra
  });

  // 3. Spell #1: mana_singularity (burns 12% Mana -> +7-9%/pt scaling + Resonance Crystal pickup restores Mana + T4 regen buff)
  {
    const eng = makeEng(9710);
    equipChain(eng, "mana_singularity", 4, []);
    eng.hero.maxMana = 200;
    eng.hero.mana = 200;
    const e1 = mkMob(1, eng.hero.x + 120, eng.hero.y);
    eng.enemies = [e1];
    const st = { ...eng.getHeroStats(), maxMana: 200 };
    eng.tryCastSpellSlot(eng.spellSlots[0], st, e1, {});
    assert.ok(eng.hero.mana < 175, `mana_singularity must burn base cost + 12% current mana, mana=${eng.hero.mana}`);
    assert.ok(e1.hp < 6000, "mana_singularity implosion must damage enemies");
    assert.ok(eng.manaCrystals.length >= 1 && eng.manaCrystals.length <= 2, "mana_singularity must spawn 1 Resonance Crystal (or 2 on Staff Spell Echo)");
    const manaBeforePickup = eng.hero.mana;
    eng.hero.x = eng.manaCrystals[0].x;
    eng.hero.y = eng.manaCrystals[0].y;
    SpellEntities.updateAll(eng, 0.05, st);
    assert.equal(eng.manaCrystals.length, 0, "Resonance Crystal must be collected on hero proximity");
    assert.ok(eng.hero.mana > manaBeforePickup, "Collecting Resonance Crystal must restore Mana");
    assert.ok(eng.hero.manaCrystalBuff > 0, "T4+ Resonance Crystal must grant Mana Regen buff");
  }

  // 4. Spell #2: frost_totem (2->3 totems, shots inherit ALL Deliveries & Effects)
  {
    const eng = makeEng(9711);
    equipChain(eng, "frost_totem", 3, [{ id: "del_multi", tier: 2 }, { id: "eff_burn_spread", tier: 2 }]);
    const e1 = mkMob(1, eng.hero.x + 220, eng.hero.y);
    eng.enemies = [e1];
    const st = eng.getHeroStats();
    for (let k = 0; k < 4; k++) {
      eng.tryCastSpellSlot(eng.spellSlots[0], st, e1, { forceFreeCast: true });
    }
    assert.equal(eng.playerTotems.length, 4, "T3 Frost Totem (3) + del_multi (+1) must cap at 4 active totems");
    eng.projectiles = [];
    SpellEntities.updateAll(eng, 0.25, st);
    assert.ok(eng.projectiles.length >= 3, `Frost Totem shots must inherit del_multi fan, got ${eng.projectiles.length}`);
    assert.equal(eng.projectiles[0].opts.applyBurn, true, "Frost Totem shots must inherit eff_burn_spread");
  }

  // 5. Spell #3: blood_lance (piercing ramp +15..30%/enemy up to +150% + Bleed)
  {
    const eng = makeEng(9712);
    equipChain(eng, "blood_lance", 5, []);
    const m1 = mkMob(1, eng.hero.x + 110, eng.hero.y);
    const m2 = mkMob(2, eng.hero.x + 210, eng.hero.y);
    const m3 = mkMob(3, eng.hero.x + 310, eng.hero.y);
    eng.enemies = [m1, m2, m3];
    const st = { ...eng.getHeroStats(), critChance: 0 };
    eng.tryCastSpellSlot(eng.spellSlots[0], st, m1, { forceFreeCast: true });
    // Keep only center straight lance to verify clean monotonic piercing ramp
    const center = eng.projectiles.find((p) => p.isBloodLance && Math.abs(p.vy) < 40);
    assert.ok(center, "blood_lance must spawn a straight piercing lance projectile");
    eng.projectiles = [center];
    for (let f = 0; f < 30; f++) eng.updateProjectiles(0.02, st);
    const d1 = 6000 - m1.hp, d2 = 6000 - m2.hp, d3 = 6000 - m3.hp;
    assert.ok(d1 > 0 && d2 > d1 && d3 > d2, `Blood Lance piercing ramp must strictly grow per pierced enemy: ${d1} -> ${d2} -> ${d3}`);
    assert.ok(m1.bleedStacks >= 2, "T3+ Blood Lance must apply 2 Bleed stacks");
  }

  // 6. Spell #4: storm_cyclone (max 5 active cap + elemental absorption from enemies & poison clouds!)
  {
    const eng = makeEng(9713);
    equipChain(eng, "storm_cyclone", 4, []);
    const st = eng.getHeroStats();
    const burningMob = mkMob(1, eng.hero.x + 80, eng.hero.y, { burnTimer: 4.0, burnDps: 20 });
    eng.enemies = [burningMob];
    eng.poisonClouds = [{ x: eng.hero.x + 85, y: eng.hero.y, element: "poison", radius: 120, dps: 10, life: 4, maxLife: 4, tick: 0 }];
    for (let k = 0; k < 5; k++) eng.tryCastSpellSlot(eng.spellSlots[0], st, burningMob, { forceFreeCast: true });
    assert.equal(eng.stormCyclones.length, 5, "Storm Cyclone must enforce max 5 active cyclones");
    SpellEntities.updateAll(eng, 0.12, st);
    const absorbedCyc = eng.stormCyclones.find((c) => c.absorbed.length >= 2);
    assert.ok(absorbedCyc && absorbedCyc.absorbed.includes("fire") && absorbedCyc.absorbed.includes("poison"),
      `T4 Storm Cyclone must absorb up to 2 elements (fire + poison), got: ${JSON.stringify(eng.stormCyclones[0].absorbed)}`);
  }

  // 7. Support Gems #1 & #2 (Triggers): trig_step_pulse + trig_parry_wrath
  {
    const eng = makeEng(9714, "daggers");
    equipChain(eng, "fireball", 1, [{ id: "trig_step_pulse", tier: 5 }]);
    eng.enemies = [mkMob(1, eng.hero.x + 250, eng.hero.y)];
    eng.spellSlots[0].cd = 5.0; // On cooldown -> only step pulse can fire!
    eng.keys.KeyD = true;
    eng.projectiles = [];
    let stepFired = false;
    for (let f = 0; f < 40; f++) {
      eng.step(0.05);
      if (eng.projectiles.length > 0 || eng.floatingTexts.some((ft) => String(ft.text || "").includes("PULS KROKU"))) stepFired = true;
    }
    eng.keys.KeyD = false;
    assert.ok(stepFired, "trig_step_pulse must fire free spell after running WASD distance");

    const pEng = makeEng(9715, "sword");
    equipChain(pEng, "spark", 1, [{ id: "trig_parry_wrath", tier: 3 }]);
    const att = mkMob(1, pEng.hero.x + 90, pEng.hero.y);
    pEng.enemies = [att];
    pEng.spellSlots[0].cd = 4.0;
    pEng.hero.invulnTimer = 0;
    pEng.hero.guardActive = 0.55;
    pEng.hero.guardElapsed = 0.05; // Inside Perfect Parry window (<= 0.26s)
    pEng.hero.guardBlockedHit = false;
    pEng.damageHero(40, "physical", true, false, att);
    assert.ok(pEng.spellSlots[0].cd <= 2.01, `trig_parry_wrath must cut slot CD by -50%, got ${pEng.spellSlots[0].cd}`);
    assert.ok(att.hp < 6000, "trig_parry_wrath must immediately cast guaranteed-crit spell on Perfect Parry");
  }

  // 8. Support Gems #3..#6 (Deliveries): del_homing, del_cascade, del_mine, del_focused_beam
  {
    // del_homing steers off-axis projectile toward enemy
    const hEng = makeEng(9716);
    equipChain(hEng, "fireball", 1, [{ id: "del_homing", tier: 4 }]);
    const offMob = mkMob(1, hEng.hero.x + 220, hEng.hero.y - 160);
    hEng.enemies = [offMob];
    hEng.spawnHeroProjectile(null, { angle: 0, speed: 500, dmg: 25, homingTier: 4, color: "#fb923c" });
    const initVy = hEng.projectiles[0].vy;
    for (let f = 0; f < 10; f++) hEng.updateProjectiles(0.03, hEng.getHeroStats());
    assert.ok(hEng.projectiles[0].vy < initVy - 50, "del_homing must steer projectile vertically toward off-axis enemy");

    // del_cascade schedules 3 growing waves at T4+ and damages along the line
    const cEng = makeEng(9717);
    equipChain(cEng, "arcane_nova", 1, [{ id: "del_cascade", tier: 4 }]);
    const cMob = mkMob(1, cEng.hero.x + 220, cEng.hero.y);
    cEng.enemies = [cMob];
    cEng.tryCastSpellSlot(cEng.spellSlots[0], cEng.getHeroStats(), cMob, { forceFreeCast: true });
    assert.equal(cEng.waveCascades.length, 3, "T4 del_cascade must schedule 3 growing waves");
    for (let f = 0; f < 25; f++) SpellEntities.updateAll(cEng, 0.03, cEng.getHeroStats());
    assert.equal(cEng.waveCascades.length, 0);
    assert.ok(cMob.hp < 6000, "del_cascade waves must detonate and damage enemies along the line");

    // del_mine places armed mines and detonates on enemy proximity
    const mnEng = makeEng(9718);
    equipChain(mnEng, "fireball", 1, [{ id: "del_mine", tier: 3 }]);
    const mnMob = mkMob(1, mnEng.hero.x + 200, mnEng.hero.y);
    mnEng.enemies = [mnMob];
    mnEng.tryCastSpellSlot(mnEng.spellSlots[0], mnEng.getHeroStats(), mnMob, { forceFreeCast: true });
    assert.equal(mnEng.runicMines.length, 2, "T3 del_mine must plant 2 Runic Mines");
    SpellEntities.updateAll(mnEng, 0.30, mnEng.getHeroStats());
    assert.equal(mnEng.runicMines.length, 0, "Armed Runic Mines must detonate when enemy is within triggerRadius");
    assert.ok(mnMob.hp < 6000, "Runic Mine detonation must damage nearby enemies");

    // del_focused_beam deals +25..45% bonus damage to Boss vs Normal
    const bEng = makeEng(9719);
    equipChain(bEng, "fireball", 1, [{ id: "del_focused_beam", tier: 5 }]);
    const normM = mkMob(1, bEng.hero.x + 180, bEng.hero.y, { rarity: "normal" });
    const bossM = mkMob(2, bEng.hero.x + 320, bEng.hero.y, { rarity: "boss" });
    bEng.enemies = [normM, bossM];
    const stB = { ...bEng.getHeroStats(), critChance: 0 };
    const resB = bEng.resolveSpellChainStats(bEng.spellSlots[0], stB);
    SpellEntities.fireFocusedBeam(bEng, bEng.hero.x, bEng.hero.y - 36, 0, 100, resB.focusedBeamSpec, "#fde047", "fireball", { allowCrit: false, source: "spell" }, stB);
    assert.equal(6000 - normM.hp, 100);
    assert.equal(6000 - bossM.hp, 145, "T5 del_focused_beam must deal +45% bonus damage to Bosses");
  }

  // 9. Support Gems #7..#12 (Effects): eff_mana_overload, eff_mana_siphon, eff_alchemist_plague, eff_blood_verdict, eff_crit_amp, eff_elemental_catalyst
  {
    // eff_mana_overload boosts BOTH DPS calculator AND combat damage while burning extra Max Mana!
    const moEng = makeEng(9720);
    const moSt = { ...moEng.getHeroStats(), maxMana: 250 };
    const mBase = moEng._computeSpellMath("fireball", 2, [], moSt, 0);
    const mOver = moEng._computeSpellMath("fireball", 2, [{ gemId: "eff_mana_overload", tier: 5, quality: 0 }], moSt, 0);
    assert.ok(mOver.rawHit > mBase.rawHit * 1.5, `eff_mana_overload must massively raise rawHit (${mBase.rawHit} -> ${mOver.rawHit})`);
    assert.ok(mOver.dpsSingle > mBase.dpsSingle * 1.5, "eff_mana_overload must reflect in DPS calculator");

    // eff_mana_siphon lowers mana cost (-15%) AND restores Mana on hit
    const msEng = makeEng(9721);
    const fbBase = msEng._computeSpellMath("fireball", 1, [], moSt, 0);
    const fbSiph = msEng._computeSpellMath("fireball", 1, [{ gemId: "eff_mana_siphon", tier: 3, quality: 0 }], moSt, 0);
    assert.ok(fbSiph.manaCost < fbBase.manaCost, `eff_mana_siphon (-15%) must reduce manaCost (${fbBase.manaCost} -> ${fbSiph.manaCost})`);
    msEng.hero.mana = 20;
    msEng.hero.maxMana = 100;
    msEng.time = 5.0;
    msEng.damageEnemy(mkMob(1, 500, 500), 40, { manaSiphonPerHit: 4.5, allowCrit: false, source: "spell" });
    assert.ok(msEng.hero.mana >= 24.4, `eff_mana_siphon must immediately restore Mana on hit, mana=${msEng.hero.mana}`);

    // eff_alchemist_plague applies 2x poison stacks (up to 7) AND spreads Poison + Bleed on death
    const apEng = makeEng(9722);
    equipChain(apEng, "poison_orb", 1, [{ id: "eff_alchemist_plague", tier: 4 }]);
    const dying = mkMob(1, 500, 500, { hp: 30, maxHp: 6000, bleedStacks: 3, bleedTimer: 4, bleedDps: 25 });
    const neigh = mkMob(2, 580, 500);
    apEng.enemies = [dying, neigh];
    apEng.damageEnemy(dying, 50, { applyPoison: 3, alchemistPlagueTier: 4, alchemistDotBonus: 0.24, allowCrit: false, source: "spell" });
    assert.ok(neigh.poisonStacks >= 6, `eff_alchemist_plague must spread 2x poison stacks to neighbor on death, got ${neigh.poisonStacks}`);
    assert.equal(neigh.bleedStacks, 3, "eff_alchemist_plague must also spread active Bleed stacks on death");

    // eff_blood_verdict detonates >=2 Bleed stacks + heals 2.5% Max HP!
    const bvEng = makeEng(9723);
    bvEng.hero.maxHp = 400;
    bvEng.hero.hp = 200;
    bvEng.time = 6.0;
    const bvMob = mkMob(1, 500, 500, { bleedStacks: 3, bleedTimer: 4, bleedDps: 40 });
    bvEng.enemies = [bvMob];
    bvEng.damageEnemy(bvMob, 50, { bloodVerdict: { mult: 1.85, healPct: 0.025 }, allowCrit: false, source: "spell" });
    assert.equal(bvMob.bleedStacks, 0, "eff_blood_verdict must consume Bleed stacks on detonation");
    assert.ok(bvMob.hp < 6000 - 150, `eff_blood_verdict must deal detonation burst damage, hp=${bvMob.hp}`);
    assert.ok(bvEng.hero.hp >= 210, `eff_blood_verdict must heal 2.5% Max HP (+10 HP), hp=${bvEng.hero.hp}`);

    // eff_crit_amp boosts crit chance/mult in combat + stacks critAmpStacks + reflects in DPS calculator!
    const caEng = makeEng(9724);
    const caMob = mkMob(1, 500, 500);
    caEng.enemies = [caMob];
    caEng.hero.critAmpStacks = 0;
    caEng.damageEnemy(caMob, 100, { isCritAmpChain: true, bonusCritChance: 1.0, bonusCritMult: 0.60, source: "spell" });
    assert.equal(caEng.hero.critAmpStacks, 1, "eff_crit_amp spell crit must build critAmpStacks");
    assert.ok(6000 - caMob.hp > 200, "eff_crit_amp bonusCritMult must amplify crit damage");
    const caBase = caEng._computeSpellMath("fireball", 1, [], moSt, 0);
    const caAmp = caEng._computeSpellMath("fireball", 1, [{ gemId: "eff_crit_amp", tier: 4, quality: 0 }], moSt, 0);
    assert.ok(caAmp.critHit > caBase.critHit && caAmp.dpsSingle > caBase.dpsSingle, "eff_crit_amp must increase critHit & DPS in computeSpellMath");

    // eff_elemental_catalyst deals +10..30%/status AND reduces reaction ICD by -30%!
    const ecEng = makeEng(9725);
    const ecMob = mkMob(1, 500, 500, { burnTimer: 4, chillTimer: 4, poisonStacks: 2, poisonTimer: 4 }); // 3 active statuses
    ecEng.enemies = [ecMob];
    ecEng.damageEnemy(ecMob, 100, { catalystPerStatus: 0.30, allowCrit: false, source: "spell" });
    assert.equal(6000 - ecMob.hp, 190, "eff_elemental_catalyst (+30% x 3 statuses = +90%) must deal 190 dmg");
    // Reaction ICD test: at 1.30s (< 1.8s default, >= 1.8*0.7 = 1.26s), catalyst allows reaction while default blocks!
    const rxMob = mkMob(2, 500, 500, { burnTimer: 4, shockTimer: 4, lastReactionAt: 10.0 });
    ecEng.enemies = [rxMob];
    ecEng.time = 11.30;
    const blockedRx = ecEng.tryTriggerElementalReactions(rxMob, false, { reactionIcdMul: 1.0 });
    assert.equal(blockedRx.length, 0, "Default 1.8s ICD must block reaction at +1.30s");
    const allowedRx = ecEng.tryTriggerElementalReactions(rxMob, false, { reactionIcdMul: 0.70 });
    assert.ok(allowedRx.length > 0, "eff_elemental_catalyst (-30% ICD = 1.26s) must trigger reaction at +1.30s!");
  }

  // 10. Audio profiles + Zero ctx.shadowBlur / ctx.filter + index.html wiring + render smoke test
  for (const sfx of ["mana_singularity", "frost_totem", "blood_lance", "storm_cyclone", "runic_mine"]) {
    const prof = AudioEngine.getEventProfile(sfx);
    assert.ok(prof && prof.fallbackDomId === null && Array.isArray(prof.samples) && prof.samples.length > 0, `Audio profile ${sfx} must be valid`);
  }
  const entitiesSrc = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_spell_entities.js"), "utf8");
  assert.ok(!/\bctx\.(shadowBlur|filter)\s*=/.test(entitiesSrc), "horde_spell_entities.js must have ZERO ctx.shadowBlur / ctx.filter");
  const rendererSrc = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_renderer.js"), "utf8");
  assert.ok(!/\bctx\.(shadowBlur|filter)\s*=/.test(rendererSrc), "horde_renderer.js must have ZERO ctx.shadowBlur / ctx.filter");
  const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  assert.ok(html.includes("scripts/modules/horde_spell_entities.js"), "index.html must load horde_spell_entities.js");

  // Mock Canvas smoke render for drawFloor & drawForeground
  const noop = () => {};
  const mockCtx = {
    save: noop, restore: noop, beginPath: noop, arc: noop, fill: noop, moveTo: noop, lineTo: noop, closePath: noop, fillRect: noop, drawImage: noop,
    createRadialGradient: () => ({ addColorStop: noop })
  };
  const mockRenderer = { drawV055Sheet: () => true, getImg: () => null };
  const rEng = makeEng(9730);
  SpellEntities.drawFloor(mockRenderer, mockCtx, rEng, 1.5);
  SpellEntities.drawForeground(mockRenderer, mockCtx, rEng, 1.5);
});

test("v0.9.5 Partia 4: Instynkt Drapieżcy — Curvilinear Prediction, 2 Apex Predators, Cutoff Zones, Fair 0.35s Lock, Pack Coordination, Parry/CC Counterplay, Audio & Zero shadowBlur", () => {
  const PredatorAI = H.HordePredatorAI;
  const AudioEngine = require("../scripts/audio_engine.js");
  const rootDir = path.join(__dirname, "..");

  assert.ok(PredatorAI, "HordePredatorAI must be exported on HordeGame");
  assert.deepEqual(ContentCatalog.APEX_PREDATOR_KEYS, ["apex_bloodhound", "phantom_interceptor"]);
  assert.ok(ContentCatalog.EXPANSION_ENEMIES.apex_bloodhound && ContentCatalog.EXPANSION_ENEMIES.phantom_interceptor, "Both Apex Predators must exist in ContentCatalog");

  const makeEng = (seed, tier = 2) => {
    const e = new H.HordeEngine({ rng: makeRng(seed) });
    e.selectStarterWeapon("sword");
    e.tier = tier;
    e.waveIdx = 2;
    e.state = "running";
    e.enemies = [];
    e.hazardZones = [];
    e.arenaProps = [];
    PredatorAI.resetState(e);
    return e;
  };

  // 1. Curvilinear hero motion prediction (straight vs circular kiting arc + ARENA_BOX clamp)
  {
    const eng = makeEng(4101);
    eng.hero.x = 1200; eng.hero.y = 900;
    PredatorAI.resetState(eng);
    // Move hero along a circular arc (radius 240, angular speed 2.2 rad/s)
    const cx = 1200, cy = 1140, rad = 240, omega = 2.2, dt = 1 / 30;
    for (let i = 1; i <= 20; i++) {
      const a = -Math.PI / 2 + omega * (i * dt);
      eng.hero.x = cx + Math.cos(a) * rad;
      eng.hero.y = cy + Math.sin(a) * rad;
      eng.updateHeroMotionTracker(dt);
    }
    assert.ok(Math.abs(eng.heroMotion.turnRateEma) > 0.6, `Circular kiting must build turnRateEma, got ${eng.heroMotion.turnRateEma}`);
    const pred = eng.predictHeroPosition(0.55);
    assert.equal(pred.curved, true, "Curvilinear prediction must engage on circular kiting");
    assert.ok(pred.x >= H.ARENA_BOX.minX && pred.x <= H.ARENA_BOX.maxX && pred.y >= H.ARENA_BOX.minY && pred.y <= H.ARENA_BOX.maxY, "Predicted position must clamp inside ARENA_BOX");
    // Curved prediction should bend inward toward the circle center compared to pure tangent line
    const linearX = eng.hero.x + eng.heroMotion.vx * 0.55;
    const linearY = eng.hero.y + eng.heroMotion.vy * 0.55;
    assert.ok(Math.hypot(pred.x - cx, pred.y - cy) < Math.hypot(linearX - cx, linearY - cy), "Curved prediction must cut inside the circular arc vs linear extrapolation");
  }

  // 2. Apex Predator spawn rules (0 on Map 1 Wave 1 & Boss wave; cap 1-2 alive; speed 405-540 px/s)
  {
    const eng = makeEng(4102, 1);
    eng.waveIdx = 0; eng.bossSpawned = false; eng.bossActive = false;
    assert.equal(PredatorAI.getMaxPredatorsAlive(eng), 0, "Map 1 Wave 1 must allow 0 Apex Predators");
    eng.waveIdx = 4;
    assert.equal(PredatorAI.getMaxPredatorsAlive(eng), 0, "Boss wave must allow 0 Apex Predators");
    eng.waveIdx = 1;
    assert.equal(PredatorAI.getMaxPredatorsAlive(eng), 1, "Map 1 Wave 2+ caps Apex Predators at 1");
    eng.tier = 3; eng.waveIdx = 2;
    assert.equal(PredatorAI.getMaxPredatorsAlive(eng), 2, "Tier 3+ Wave 3+ allows up to 2 Apex Predators");

    eng.predatorSpawnCd = 0;
    const p1 = PredatorAI.maybeSpawnPredator(eng, 0);
    assert.ok(p1 && PredatorAI.isPredator(p1), "First predator must spawn when cooldown ready");
    assert.ok(p1.speed >= 405 && p1.speed <= 540, `Predator speed must be 405..540 px/s, got ${p1.speed}`);
    eng.predatorSpawnCd = 0;
    const p2 = PredatorAI.maybeSpawnPredator(eng, 0);
    assert.ok(p2 && p2.key !== p1.key, "Second predator must spawn and alternate archetype");
    assert.ok(p2.speed >= 405 && p2.speed <= 540, `Second predator speed must be 405..540 px/s, got ${p2.speed}`);
    eng.predatorSpawnCd = 0;
    const p3 = PredatorAI.maybeSpawnPredator(eng, 0);
    assert.equal(p3, null, "Must never exceed max alive predator cap (2)");
  }

  // 3. apex_bloodhound: Zew Pościgu (+18% fleeing), Krwawy Skok telegraph + 0.22s lock + Pillar Crash (1.4s stun + 3.5s EXPOSED)
  {
    const eng = makeEng(4103, 2);
    eng.hero.x = 1200; eng.hero.y = 900;
    PredatorAI.resetState(eng);
    const hound = eng.spawnEnemy("apex_bloodhound", "normal", 960, 900);
    hound.enteredArena = true;
    hound.predatorSkillCd = 10; // test chase first
    // Hero flees rightward away from hound
    eng.hero.vx = 280; eng.hero.vy = 0;
    eng.heroMotion.vx = 280; eng.heroMotion.vy = 0; eng.heroMotion.speed = 280;
    assert.equal(PredatorAI.isHeroFleeingFrom(eng, hound), true, "Hero running away must trigger isHeroFleeingFrom");
    eng.updateEnemies(1 / 30);
    assert.equal(hound._zealChaseActive, true, "Krwawy Ogar must activate Zew Pościgu when hero flees");

    // Trigger Krwawy Skok telegraph -> lock <= 0.22s -> crash into pillar!
    hound.x = 1000; hound.y = 900; eng.hero.x = 1260; eng.hero.y = 900;
    eng.hero.vx = 0; eng.hero.vy = 0; eng.heroMotion.vx = 0; eng.heroMotion.vy = 0; eng.heroMotion.speed = 0;
    hound.predatorSkillCd = 0;
    eng.updateEnemies(1 / 30);
    assert.equal(hound.predatorState, "leap_telegraph", "Bloodhound must enter leap_telegraph in 135..440px range");
    assert.equal(hound.predatorAimLocked, false, "Leap vector should still track above 0.22s");
    // Advance until <= 0.22s remaining
    eng.updateEnemies(0.40);
    assert.equal(hound.predatorAimLocked, true, "Leap vector must strictly lock <= 0.22s before leap");
    // Place hard pillar obstacle directly on leap trajectory
    eng.arenaProps.push({ id: 999, active: true, isObstacle: true, x: 1110, y: 900, radius: 44, size: 88 });
    // Finish telegraph and leap into pillar
    for (let i = 0; i < 15; i++) eng.updateEnemies(1 / 30);
    assert.ok(hound.stunTimer >= 1.0, `Pillar crash must stun Bloodhound (~1.4s), got ${hound.stunTimer}`);
    assert.ok(hound.exposedTimer >= 3.0, `Pillar crash must apply ODSŁONIĘTY (~3.5s), got ${hound.exposedTimer}`);
  }

  // 4. phantom_interceptor: Afterimages + Transverse Cięcie Odcinające (0.55s telegraph, 0.35s lock) + Feint ZMYŁKA
  {
    const eng = makeEng(4104, 2);
    eng.hero.x = 1200; eng.hero.y = 900;
    PredatorAI.resetState(eng);
    const phantom = eng.spawnEnemy("phantom_interceptor", "normal", 960, 900);
    phantom.enteredArena = true;
    phantom.predatorSkillCd = 5;
    eng.updateEnemies(1 / 30);
    assert.ok(eng.predatorAfterimages.length > 0, "Phantom Interceptor must leave afterimages during pursuit");

    // Start slash telegraph
    phantom.predatorSkillCd = 0;
    eng.updateEnemies(1 / 30);
    assert.equal(phantom.predatorState, "slash_telegraph", "Phantom must enter slash_telegraph");
    // Step into locked window (<= 0.35s)
    eng.updateEnemies(0.24);
    assert.equal(phantom.predatorAimLocked, true, "Slash line must lock <= 0.35s before execution");
    const lockedX1 = phantom.slashX1, lockedY1 = phantom.slashY1;
    // Player feints backwards ~95px from slash line (within 140px feint reward band, outside 46px hit band)
    eng.hero.x = phantom.slashCenterX - 95; eng.hero.y = phantom.slashCenterY;
    eng.updateEnemies(0.05);
    assert.equal(phantom.slashX1, lockedX1, "Locked slash endpoints must not shift after 0.35s lock");
    assert.equal(phantom.slashY1, lockedY1, "Locked slash endpoints must not shift after 0.35s lock");
    const hpBefore = eng.hero.hp;
    // Execute slash
    for (let i = 0; i < 12; i++) eng.updateEnemies(1 / 30);
    assert.equal(eng.hero.hp, hpBefore, "Feinting out of locked Cięcie Odcinające must dodge damage");
    assert.ok(eng.predatorSlashFx.length > 0 || phantom.predatorRecoverTimer > 0, "Feinted slash must render VFX and apply recovery punish window");
  }

  // 5. Idealna Parada [SPACJA] vs Apex Predator -> PRZEŁAMANY (2.0s stun + 3.5s ODSŁONIĘTY +50% DMG + -50% guardCd)
  {
    const eng = makeEng(4105, 2);
    eng.hero.x = 1200; eng.hero.y = 900;
    const hound = eng.spawnEnemy("apex_bloodhound", "normal", 1240, 900);
    hound.enteredArena = true;
    hound.maxHp = 10000; hound.hp = 10000;
    hound.predatorState = "leaping"; hound.predatorTimer = 0.25;
    eng.hero.invulnTimer = 0;
    eng.hero.guardCd = 0;
    eng.triggerGuard();
    assert.ok(eng.hero.guardParryWindow > 0 && eng.hero.guardActive > 0, "triggerGuard must open Perfect Parry window");
    const maxCd = eng.hero.guardMaxCd || 8.5;
    const dealt = eng.damageHero(80, "physical", true, false, hound);
    assert.ok(dealt <= 8, `Perfect Parry must negate/90%-reduce Apex Predator leap damage, got ${dealt}`);
    assert.equal(hound.predatorState, "chase", "Perfect Parry must cancel active leap");
    assert.ok(hound.stunTimer >= 1.99, `Perfect Parry must stun predator for 2.0s, got ${hound.stunTimer}`);
    assert.ok(hound.exposedTimer >= 3.49, `Perfect Parry must apply 3.5s ODSŁONIĘTY, got ${hound.exposedTimer}`);
    assert.ok(eng.hero.guardCd <= maxCd * 0.50 + 0.01, `Perfect Parry on predator must refund -50% guard CD, got ${eng.hero.guardCd}`);
    assert.ok(eng.hitstopTimer >= 0.069, "Perfect Parry on predator must trigger 0.07s hitstop");

    // Verify ODSŁONIĘTY gives exact +50% damage multiplier in damageEnemy
    const ctrl = eng.spawnEnemy("apex_bloodhound", "normal", 1360, 900);
    ctrl.maxHp = 10000; ctrl.hp = 10000; ctrl.armor = 0; ctrl.exposedTimer = 0;
    hound.hp = 10000; hound.armor = 0;
    eng.rng = () => 0.5;
    eng.damageEnemy(ctrl, 200, { allowCrit: false, source: "spell" });
    eng.damageEnemy(hound, 200, { allowCrit: false, source: "spell" });
    const baseDmg = 10000 - ctrl.hp;
    const expDmg = 10000 - hound.hp;
    assert.equal(expDmg, Math.round(baseDmg * 1.5), `ODSŁONIĘTY must deal exact +50% damage (${expDmg} vs 1.5x ${baseDmg})`);
  }

  // 6. CC Momentum Break (Chill / Vortex / Cursed Ground / Stun -> predatorCcLockTimer >= 2.2s + interrupts leap/slash)
  {
    const eng = makeEng(4106, 2);
    const hound = eng.spawnEnemy("apex_bloodhound", "normal", 1000, 900);
    hound.enteredArena = true;
    hound.maxHp = 10000; hound.hp = 10000;
    hound.predatorState = "leap_telegraph"; hound.predatorTimer = 0.4;
    eng.damageEnemy(hound, 40, { applyChill: true, allowCrit: false, source: "spell" });
    assert.ok(hound.predatorCcLockTimer >= 2.19, `Chill must trigger 2.2s CC momentum lock, got ${hound.predatorCcLockTimer}`);
    // Stun interrupts active telegraph!
    eng.damageEnemy(hound, 40, { applyStun: 0.8, allowCrit: false, source: "weapon" });
    assert.equal(hound.predatorState, "chase", "Stun must interrupt active predator leap_telegraph");
    assert.ok(hound.predatorSkillCd >= 2.0, "Interrupted predator skill must go on cooldown");
  }

  // 7. Szachownica Stref Odcinających (Mortar lateral shift) + Sniper fair 0.35s lock
  {
    const eng = makeEng(4107, 2);
    eng.hero.x = 1200; eng.hero.y = 900;
    eng.heroMotion.vx = 240; eng.heroMotion.vy = 0; eng.heroMotion.speed = 240;
    const mortar = { id: 12, x: 900, y: 900 };
    const pFirst = PredatorAI.computeCutoffZonePosition(eng, mortar, "mortar");
    assert.ok(pFirst.x > eng.hero.x + 80, "Mortar cutoff must lead ahead of moving hero");
    // Place an active hazardZone at pFirst -> next mortar shifts laterally to form checkerboard
    eng.hazardZones.push({ x: pFirst.x, y: pFirst.y, radius: 72 });
    const pSecond = PredatorAI.computeCutoffZonePosition(eng, mortar, "mortar");
    assert.ok(Math.hypot(pSecond.x - pFirst.x, pSecond.y - pFirst.y) >= 70, "Overlapping mortar must shift laterally into checkerboard pattern");

    // Sniper fair 0.35s lock
    const sniper = { id: 13, role: "heavy_ranged", aimTimer: 0.60, aimTargetX: 0, aimTargetY: 0, aimLocked: false };
    PredatorAI.updateSniperAimTracking(eng, sniper);
    assert.equal(sniper.aimLocked, false, "Sniper tracks while aimTimer > 0.35s");
    const trackedX = sniper.aimTargetX;
    sniper.aimTimer = 0.30;
    eng.hero.x = 1600;
    PredatorAI.updateSniperAimTracking(eng, sniper);
    assert.equal(sniper.aimLocked, true, "Sniper must lock when aimTimer <= 0.35s");
    assert.equal(sniper.aimTargetX, trackedX, "Locked sniper target must remain strictly frozen during final 0.35s");
  }

  // 8. Pack Coordination: Interruptible Commander Order, Backline Escort, Crossfire ±95°
  {
    const eng = makeEng(4108, 2);
    eng.hero.x = 1200; eng.hero.y = 900;
    const cmd = eng.spawnEnemy("catacomb_marshal", "normal", 1320, 900);
    const ally = eng.spawnEnemy("skeleton", "normal", 1360, 930);
    cmd.enteredArena = true; ally.enteredArena = true;
    cmd.cmdOrderCd = 0; cmd._linkedAllies = [ally.id]; ally._commanderId = cmd.id;
    // Start order telegraph
    PredatorAI.updatePackCoordination(eng, 1 / 30);
    assert.ok(cmd.cmdOrderTelegraph > 0.7, "Commander must begin 0.85s Rozkaz Natarcia telegraph");
    // Interrupt via stun -> Złamanie Morale!
    ally.aimTimer = 0.5;
    cmd.stunTimer = 1.0;
    PredatorAI.updatePackCoordination(eng, 1 / 30);
    assert.equal(cmd.cmdOrderTelegraph, 0, "Stun must cancel Commander Order telegraph");
    assert.ok(ally.stunTimer >= 1.35 && ally.exposedTimer >= 2.4, "Interrupting Commander Order must trigger Złamanie Morale (stun + ODSŁONIĘTY)");
    assert.equal(ally.aimTimer, 0, "Złamanie Morale must cancel enemy windups");

    // Backline Escort
    const caster = eng.spawnEnemy("crypt_necromancer", "normal", 1350, 900);
    const escort = eng.spawnEnemy("skeleton", "normal", 1420, 940);
    caster.enteredArena = true; escort.enteredArena = true;
    PredatorAI.updatePackCoordination(eng, 1 / 30);
    assert.ok(Number.isFinite(escort._escortTargetX) && Number.isFinite(escort._escortTargetY), "Melee escort must receive intercept point between hero and threatened backliner");

    // Crossfire ±95°
    const r1 = { id: 101 }, r2 = { id: 102 };
    const placed = [];
    const okCf = PredatorAI.applyCrossfireSlots(eng, [r1, r2], 0, (e, ring, ang, rad) => placed.push({ id: e.id, ring, ang, rad }));
    assert.equal(okCf, true);
    assert.equal(r1._crossfireSide, 1);
    assert.equal(r2._crossfireSide, -1);
    assert.ok(Math.abs(placed[0].ang - placed[1].ang) > 2.5, "Crossfire must split outer ranged units onto opposing ~±95° flanks");
  }

  // 9. Custom Web Audio profiles + Zero shadowBlur/filter + index.html script tag + Mock Canvas smoke render
  for (const sfx of ["predator_howl", "predator_leap_warn", "predator_break", "commander_order"]) {
    const prof = AudioEngine.getEventProfile(sfx);
    assert.ok(prof && prof.fallbackDomId === null && Array.isArray(prof.samples) && prof.samples.length > 0, `Partia 4 audio profile ${sfx} must exist with custom samples`);
    for (const s of prof.samples) {
      assert.ok(s.startsWith("img/audio/custom/"), `Audio sample ${s} must be in img/audio/custom/`);
      assert.ok(fs.existsSync(path.join(rootDir, s)), `Audio sample must exist on disk: ${s}`);
    }
  }
  const predSrc = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_predator_ai.js"), "utf8");
  assert.ok(!/\bctx\.(shadowBlur|filter)\s*=/.test(predSrc), "horde_predator_ai.js must have ZERO ctx.shadowBlur / ctx.filter");
  const rendSrc = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_renderer.js"), "utf8");
  assert.ok(!/\bctx\.(shadowBlur|filter)\s*=/.test(rendSrc), "horde_renderer.js must have ZERO ctx.shadowBlur / ctx.filter");
  const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  assert.ok(html.includes("scripts/modules/horde_predator_ai.js"), "index.html must load horde_predator_ai.js");

  const noop = () => {};
  const mockCtx = {
    save: noop, restore: noop, beginPath: noop, ellipse: noop, stroke: noop, fill: noop,
    setLineDash: noop, translate: noop, rotate: noop, scale: noop, fillRect: noop, strokeRect: noop,
    moveTo: noop, lineTo: noop, drawImage: noop
  };
  const rEng = makeEng(4109, 2);
  const hMock = rEng.spawnEnemy("apex_bloodhound", "normal", 1100, 900);
  hMock.predatorState = "leap_telegraph"; hMock.predatorTimer = 0.2; hMock.predatorMaxTimer = 0.58; hMock.predatorAimLocked = true;
  hMock.leapTargetX = 1320; hMock.leapTargetY = 900; hMock.exposedTimer = 2.0;
  rEng.predatorAfterimages.push({ x: 1080, y: 900, size: 120, facing: 1, color: "#c084fc", alpha: 0.4, life: 0.2, maxLife: 0.28 });
  rEng.predatorSlashFx.push({ x1: 1050, y1: 840, x2: 1180, y2: 960, color: "#d8b4fe", life: 0.2, maxLife: 0.28 });
  PredatorAI.drawFloorEffects({ getImg: () => null }, mockCtx, rEng, 1.5);
  PredatorAI.drawAfterimages({ getImg: () => null }, mockCtx, rEng);
});

test("v0.9.5 Partia 5 / v0.9.8 Drzewko 2.0+: Wielkie Połączone Drzewko Umiejętności PoE (246 węzłów) — Graf, Pathing, Ekskluzywne Style (1 z 4), Respec, Zwrot Broni, Zero Martwych Węzłów & Wszystkie 31 Keystonów", () => {
  const rootDir = path.resolve(__dirname, "..");
  const TreeData = H.HordeSkillTreeData || require("../scripts/modules/horde_skill_tree_data.js");
  const Tree = H.HordeSkillTree || require("../scripts/modules/horde_skill_tree.js");
  const SpellMath = H.HordeSpellMath || require("../scripts/modules/horde_spell_math.js");

  const list = TreeData.SKILL_TREE_LIST;
  const nodes = TreeData.SKILL_TREE_NODES;
  const adj = TreeData.SKILL_TREE_ADJ;

  // 1. INTEGRALNOŚĆ GRAFU (246 węzłów, brak nakładania >= 74px, symetria, 100% BFS, obwodnica, 0 żargonu, assety UI)
  assert.equal(list.length, 246, `Expected 246 nodes in Drzewko 2.0+ SKILL_TREE_CATALOG, got ${list.length}`);
  const idSet = new Set(list.map((n) => n.id));
  assert.equal(idSet.size, 246, "All 246 node IDs must be unique");
  assert.ok(nodes.start && nodes.start.type === "start", "Must have central start node");

  const typeCounts = { start: 0, small: 0, notable: 0, keystone: 0 };
  for (const n of list) typeCounts[n.type] = (typeCounts[n.type] || 0) + 1;
  assert.equal(typeCounts.start, 1);
  assert.equal(typeCounts.keystone, 31, "Must have all 31 Keystones (20 Weapon Styles [4/broń] + 11 Universal)");
  assert.ok(typeCounts.notable >= 30, `Must have >=30 Notables, got ${typeCounts.notable}`);

  // Symetria krawędzi + 100% osiągalność ze start przez BFS
  for (const [a, b] of TreeData.SKILL_TREE_EDGES) {
    assert.ok(adj[a].includes(b) && adj[b].includes(a), `Edge ${a}<->${b} must be symmetric`);
  }
  const visited = new Set(["start"]);
  const queue = ["start"];
  while (queue.length > 0) {
    const u = queue.shift();
    for (const v of adj[u] || []) {
      if (!visited.has(v)) { visited.add(v); queue.push(v); }
    }
  }
  assert.equal(visited.size, 246, "100% of nodes must be reachable from start via BFS");

  // Brak nakładania się współrzędnych (x, y) — Drzewko 2.0 >= 74px!
  let minPairDist = Infinity;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const d = Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y);
      if (d < minPairDist) minPairDist = d;
    }
  }
  assert.ok(minPairDist >= 74, `Drzewko 2.0 nodes must not overlap (minDist=${minPairDist.toFixed(1)}px < 74px)`);

  // Obwodnica między domenami (możliwość przejścia np. Miecz -> Arcymag oraz Miecz -> Pakt Szklanego Boga BEZ powrotu przez start!)
  const bfsAvoidingStart = (src, dst) => {
    const seen = new Set([src, "start"]);
    const q = [src];
    while (q.length) {
      const u = q.shift();
      if (u === dst) return true;
      for (const v of adj[u] || []) {
        if (!seen.has(v)) { seen.add(v); q.push(v); }
      }
    }
    return false;
  };
  assert.equal(bfsAvoidingStart("sw_gate", "ks_archmage_overload"), true, "Must have mid-ring path Sword -> Archmage without going through start");
  assert.equal(bfsAvoidingStart("sw_gate", "ks_glass_god_pact"), true, "Must have mid-ring path Sword -> Glass God Pact without going through start");

  // Zero zakazanego żargonu
  const forbiddenJargon = /\b(IIQ|IIR|APS|CWDT|CoC|Proliferacja)\b/i;
  for (const n of list) {
    assert.ok(!forbiddenJargon.test(`${n.name} ${n.desc}`), `Forbidden jargon found in node ${n.id}: ${n.name}`);
  }

  // Weryfikacja wygenerowanych ramek UI PNG na dysku, <script defer> i 0 shadowBlur/filter
  for (const rel of Object.values(TreeData.SKILL_TREE_UI_ASSETS)) {
    assert.ok(fs.existsSync(path.join(rootDir, rel)), `Skill tree UI asset must exist on disk: ${rel}`);
  }
  const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  for (const modFile of ["horde_skill_tree_data.js", "horde_skill_tree.js", "horde_skill_tree_combat.js"]) {
    assert.ok(html.includes(`scripts/modules/${modFile}`), `index.html must load ${modFile}`);
    const src = fs.readFileSync(path.join(rootDir, "scripts/modules", modFile), "utf8");
    assert.ok(!/\bctx\.(shadowBlur|filter)\s*=/.test(src), `${modFile} must have ZERO ctx.shadowBlur / ctx.filter`);
  }

  // Pomocnik silnika z w pełni wyczyszczonym stanem testowym
  const makeEng = (weaponClass = "sword", seed = 5500) => {
    const eng = new H.HordeEngine({ rng: makeRng(seed) });
    eng.resetNewAdventure(weaponClass);
    eng.startMap(1, false);
    eng.enemies = [];
    eng.projectiles = [];
    eng.aftershocks = [];
    eng.poisonClouds = [];
    eng.lightningBolts = [];
    eng.orbitals = [];
    eng.hero.x = 1200;
    eng.hero.y = 900;
    eng.hero.facing = 1;
    eng.hero.invulnTimer = 0;
    eng.level = 50;
    eng.skillPoints = 49;
    eng.gold = 50000;
    return eng;
  };

  // 2. WALIDACJA ALOKACJI, BLOKADA ROZSPÓJNIENIA, RESPEC <=14 vs >=15, DARMOWY ZWROT NIEAKTYWNEJ BRONI & LOCALSTORAGE
  {
    const eng = makeEng("sword", 5501);
    eng.level = 10;
    eng.skillPoints = 10;
    eng.gold = 0;

    // Nie można odblokować niesąsiadującego węzła bezpośrednio
    const badAlloc = eng.allocateSkillNode("sw_wide_cleave");
    assert.equal(badAlloc.ok, false, "Must reject allocating non-adjacent node");

    // Można odblokować najkrótszą ścieżką BFS
    const pathRes = eng.allocateSkillPathTo("sw_wide_cleave");
    assert.equal(pathRes.ok, true, "allocateSkillPathTo must succeed");
    assert.equal(pathRes.path[pathRes.path.length - 1], "sw_wide_cleave");
    assert.equal(eng.allocatedNodes.includes("sw_wide_cleave"), true);

    // Blokada cofnięcia węzła rozspójniającego graf (sw_gate łączy resztę gałęzi Miecza ze start!)
    const badDealloc = eng.deallocateSkillNode("sw_gate");
    assert.equal(badDealloc.ok, false, "Must block deallocating trunk node that would disconnect graph");

    // Można cofnąć liść (sw_wide_cleave) za 0 złota na Poz. <= 14!
    assert.equal(eng.getSkillRespecCost(1), 0, "Respec must be FREE at level <= 14");
    const okDealloc = eng.deallocateSkillNode("sw_wide_cleave");
    assert.equal(okDealloc.ok, true);
    assert.equal(okDealloc.cost, 0);

    // Pełny darmowy respec na Poz. 14
    eng.level = 14;
    const freeRespec = eng.respecSkillTree();
    assert.equal(freeRespec.ok, true);
    assert.equal(freeRespec.cost, 0);
    assert.deepEqual(eng.allocatedNodes, ["start"]);

    // Płatny respec od Poz. 15+
    eng.level = 15;
    eng.skillPoints = 20;
    eng.allocateSkillPathTo("ks_sword_horizon");
    const expectedCost = eng.getSkillRespecCost(eng.allocatedNodes.length - 1);
    assert.ok(expectedCost > 0, "Respec at level >= 15 must cost gold");
    eng.gold = 0;
    const brokeRespec = eng.respecSkillTree();
    assert.equal(brokeRespec.ok, false, "Must block paid respec when gold is insufficient");
    eng.gold = expectedCost + 100;
    const paidRespec = eng.respecSkillTree();
    assert.equal(paidRespec.ok, true);
    assert.equal(paidRespec.cost, expectedCost);
    assert.equal(eng.gold, 100);

    // ZAWSZE DARMOWY zwrot punktów nieaktywnej broni przy zmianie klasy (nawet na Poz. 40 z 0 złota!)
    eng.level = 40;
    eng.gold = 0;
    eng.skillPoints = 20;
    eng.allocateSkillPathTo("ks_sword_riposte");
    const swordOnlyCount = eng.allocatedNodes.filter((id) => nodes[id] && nodes[id].weaponClass === "sword").length;
    assert.ok(swordOnlyCount >= 5, `Must have >=5 sword nodes allocated, got ${swordOnlyCount}`);
    const spBeforeSwap = eng.skillPoints;
    // Dodaj Łuk do plecaka i załóż przez equipFromBackpack
    const bowItem = eng._makeStarterWeapon("bow");
    bowItem.reqLevel = 1;
    eng.backpack.push(bowItem);
    const equipped = eng.equipFromBackpack(eng.backpack.length - 1);
    assert.equal(equipped, true, "Switching to Bow must succeed");
    assert.equal(eng.skillPoints, spBeforeSwap + swordOnlyCount, "All inactive Sword nodes must be refunded for FREE on weapon swap!");
    assert.equal(eng.gold, 0, "Inactive weapon refund must ALWAYS cost 0 gold");
    assert.equal(eng.allocatedNodes.some((id) => nodes[id] && nodes[id].weaponClass === "sword"), false, "No Sword nodes may remain after swap");
    // Wyczyść resztę punktów przed testem save/load
    eng.gold = 50000;
    eng.respecSkillTree();

    // Zapis i odczyt localStorage
    const store = {};
    const prevLS = global.localStorage;
    global.localStorage = {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; }
    };
    try {
      eng.allocateSkillPathTo("bw_extra_arrow");
      const savedNodes = [...eng.allocatedNodes];
      const savedSp = eng.skillPoints;
      eng.save();

      const eng2 = new H.HordeEngine({ rng: makeRng(5502) });
      eng2.load();
      assert.deepEqual(eng2.allocatedNodes, savedNodes, "load() must restore allocatedNodes");
      assert.equal(eng2.skillPoints, savedSp, "load() must restore skillPoints");

      // Wyszukiwarka (gotowa pod Partię 6)
      assert.ok(eng2.searchSkillTree("kryt").includes("ks_glass_god_pact"), "Search 'kryt' must find Pakt Szklanego Boga");
      assert.ok(eng2.searchSkillTree("mana").includes("ks_mind_over_matter"), "Search 'mana' must find Umysł Ponad Materią");
      assert.ok(eng2.searchSkillTree("salwa").includes("bw_extra_arrow"), "Search 'salwa' must find Podwójna Cięciwa");
    } finally {
      global.localStorage = prevLS;
    }
  }

  // 3. AUTOMATYCZNA WERYFIKACJA ZERO MARTWYCH WĘZŁÓW (WSZYSTKIE 149 nie-startowych węzłów!)
  {
    const statFields = [
      "attackDmg", "spellPower", "aps", "critChance", "critMult", "maxHp", "armorRating",
      "evasionPct", "moveSpeed", "leech", "cdrPct", "aoeMult", "maxMana", "manaRegen",
      "manaLeechPct", "manaOnKill", "manaCostRedPct", "elemDmgPct", "dotDmgPct",
      "reactionDmgPct", "bossDmgPct", "maxBarrierPct", "flaskChargeGainPct", "flaskEffectPct",
      "guardMaxCd", "parryWindowAdd", "extraArrows", "extraPierce", "extraChains",
      "extraProjectiles", "extraOrbitals", "extraDaggerStabs", "swordReachPct",
      "extraAftershocks", "extraStaffBounces", "dmgTakenMul"
    ];
    for (const node of list) {
      if (node.type === "start") continue;
      const wCls = node.weaponClass || "sword";
      const eng = makeEng(wCls, 5600);
      // Upewnij się że ma bazowy pancerz na sprzęcie dla testu armorPct
      eng.equipment.armor = { id: "t_arm", slot: "armor", armor: 100, hp: 50, reqLevel: 1 };
      const baseSt = eng.getHeroStats();
      // Tymczasowo przypisz bezpośrednio [start, node.id] przez computeTreeBonuses + bezpośrednią symulację getHeroStats
      // (alokujemy ścieżkę z pathingu, ale porównujemy stan z tym węzłem vs ścieżka bez tego węzła!)
      const pathRes = Tree.findShortestPath(["start"], node.id);
      assert.ok(pathRes.ok && pathRes.path.length > 0, `Node ${node.id} must have valid path from start`);
      const prePath = pathRes.path.slice(0, -1);
      for (const pid of prePath) eng.allocateSkillNode(pid);
      const beforeSt = eng.getHeroStats();
      const allocOk = eng.allocateSkillNode(node.id);
      assert.equal(allocOk.ok, true, `Must be able to allocate ${node.id}`);
      const afterSt = eng.getHeroStats();

      const statChanged = statFields.some((k) => Math.abs((afterSt[k] || 0) - (beforeSt[k] || 0)) > 1e-6);
      const keystoneActivated = Boolean(node.keystoneId && afterSt.keystones[node.keystoneId] && !beforeSt.keystones[node.keystoneId]);
      assert.ok(statChanged || keystoneActivated, `DEAD NODE DETECTED: ${node.id} (${node.name}) caused zero change in getHeroStats() or keystones!`);
      assert.ok(baseSt.maxHp > 0);
    }
  }

  // 4. WSZYSTKIE 5 NOTABLE BRONI + WSZYSTKIE 15 EKSLUZYWNYCH STYLÓW BRONI W ŻYWEJ WALCE + DPS
  // --- A) MIECZ: Szerokie Cięcie, Klinga Horyzontu, Sąd Riposty, Wir Ostrzy (Cyclone 360°) ---
  {
    const eng = makeEng("sword", 5701);
    const baseReach = eng.getHeroStats().reach;
    eng.allocateSkillPathTo("sw_wide_cleave");
    assert.ok(eng.getHeroStats().reach >= Math.round(baseReach * 1.24), "Szerokie Cięcie must boost Sword reach by +25%");

    // Klinga Horyzontu: KAŻDE cięcie wystrzeliwuje Falę Ostrza!
    eng.allocateSkillPathTo("ks_sword_horizon");
    const e1 = eng.spawnEnemy("skeleton", "normal", 1320, 900);
    e1.hp = e1.maxHp = 50000;
    eng.hero.attackCount = 0; // 1st attack also fires Horizon Wave in v0.9.6!
    eng.performBasicAttack(e1, eng.getHeroStats());
    assert.ok(eng.projectiles.some((p) => p.opts && p.opts.source === "ks_sword_horizon"), "Klinga Horyzontu must fire Blade Wave projectile on every sword attack");

    // Ekskluzywność: Sąd Riposty wymaga respecu innego stylu Miecza!
    assert.equal(eng.allocateSkillPathTo("ks_sword_riposte").ok, false, "Exclusive Weapon Style must block allocating 2nd Sword Style");
    eng.respecSkillTree();
    eng.allocateSkillPathTo("ks_sword_riposte");
    const stRip = eng.getHeroStats();
    assert.ok(stRip.parryWindowAdd >= 0.12, "Sąd Riposty must extend Perfect Parry window by +0.12s");
    eng.triggerGuard();
    eng.hero.guardElapsed = 0.05; // inside Perfect Parry window
    const hpBeforeRip = e1.hp;
    eng.damageHero(100, "physical", true, false, e1);
    assert.ok(e1.hp < hpBeforeRip, "Sąd Riposty must damage nearby enemies on Perfect Parry");
    assert.ok((e1.bleedTimer || 0) > 0, "Sąd Riposty must apply Bleed");

    // Wir Ostrzy (Cyclone 360°): kręci 360°, ×2.2 szybkości, bije wrogów za plecami!
    eng.respecSkillTree();
    eng.allocateSkillPathTo("ks_sword_cyclone");
    const stCyc = eng.getHeroStats();
    assert.ok(stCyc.aps > 2.0, "Wir Ostrzy must greatly boost attack speed (2.2x)");
    const behind = eng.spawnEnemy("skeleton", "normal", eng.hero.x - 110, eng.hero.y);
    behind.hp = behind.maxHp = 50000;
    eng.hero.facing = 1; // facing right, enemy is behind on the left!
    eng.performBasicAttack(e1, stCyc);
    assert.ok(behind.hp < 50000, "Wir Ostrzy (Cyclone 360°) must hit enemies all around including behind hero");
    assert.ok((eng.hero.cycloneActiveTimer || 0) > 0, "Wir Ostrzy must activate visual whirlwind timer");
  }

  // --- B) ŁUK: Podwójna Cięciwa (+1 Strzała), Balista Oblężnicza, Deszcz Strzał, Łuk Rykoszetu ---
  {
    const eng = makeEng("bow", 5702);
    const target = eng.spawnEnemy("skeleton", "normal", 1500, 900);
    target.hp = target.maxHp = 50000;
    const dpsBase = eng.computeBuildDpsReport().weapon.dpsAoe;

    eng.allocateSkillPathTo("bw_extra_arrow");
    eng.projectiles = [];
    eng.hero.attackCount = 0; // 1st shot -> 2 arrows!
    eng.performBasicAttack(target, eng.getHeroStats());
    assert.equal(eng.projectiles.length, 2, "Podwójna Cięciwa must fire 2 arrows on normal shot");
    eng.projectiles = [];
    eng.hero.attackCount = 3; // 4th shot (volley) -> 5 + 1 = 6 arrows!
    eng.performBasicAttack(target, eng.getHeroStats());
    assert.equal(eng.projectiles.length, 6, "Podwójna Cięciwa must fire 6 arrows on Volley");
    assert.ok(eng.computeBuildDpsReport().weapon.dpsAoe > dpsBase, "+1 Extra Arrow must increase Bow DPS report");

    // Balista Oblężnicza: 1 gigantyczny bełt, -25% APS, +30% Boss dmg
    const apsBeforeBal = eng.getHeroStats().aps;
    eng.allocateSkillPathTo("ks_bow_ballista");
    const stBal = eng.getHeroStats();
    assert.ok(stBal.aps < apsBeforeBal, "Balista Oblężnicza must reduce attack speed");
    assert.ok(stBal.bossDmgPct >= 30, "Balista Oblężnicza must add +30% boss dmg");
    eng.projectiles = [];
    eng.performBasicAttack(target, stBal);
    assert.equal(eng.projectiles.length, 1, "Balista Oblężnicza must fire 1 massive siege bolt");
    assert.equal(eng.projectiles[0].spriteKey, "bow_ballista_bolt");

    // Deszcz Strzał: co 2. strzał kolejkuje artylerię Arrow Rain z nieba!
    eng.respecSkillTree();
    eng.allocateSkillPathTo("ks_bow_arrow_rain");
    eng.arrowRains = [];
    eng.hero.attackCount = 1; // next is 2nd shot -> triggers Arrow Rain!
    eng.performBasicAttack(target, eng.getHeroStats());
    assert.equal(eng.arrowRains.length, 1, "Deszcz Strzał must queue Arrow Rain zone on every 2nd shot");
    const hpBeforeRain = target.hp;
    for (let i = 0; i < 12; i++) H.HordeSkillTreeCombat.tickHeroTreeTimers(eng, 0.05, eng.getHeroStats());
    assert.ok(target.hp < hpBeforeRain, "Arrow Rain must detonate after delay and damage targets inside zone");

    // Łuk Rykoszetu: pinballowe odbicia po wrogach + stosy Wiatru!
    eng.respecSkillTree();
    eng.allocateSkillPathTo("ks_bow_ricochet");
    const t2 = eng.spawnEnemy("skeleton", "normal", 1640, 900);
    t2.hp = t2.maxHp = 50000;
    eng.projectiles = [];
    eng.hero.attackCount = 0;
    eng.performBasicAttack(target, eng.getHeroStats());
    assert.ok(eng.projectiles[0].isRicochetArrow && eng.projectiles[0].bouncesLeft >= 4, "Łuk Rykoszetu must fire bouncing ricochet arrows");
    eng.projectiles[0].x = target.x;
    eng.projectiles[0].y = target.y - 20;
    eng.updateProjectiles(1 / 60, eng.getHeroStats());
    assert.ok((eng.hero.ricochetWindStacks || 0) >= 1, "Ricochet bounce must grant Wind stacks");
  }

  // --- C) SZTYLETY: Trzecie Ostrze (+1 Pchnięcie), Legion Cieni (Klony!), Toksyczna Plaga, Taniec Wachlarza ---
  {
    const eng = makeEng("daggers", 5703);
    const e1 = eng.spawnEnemy("skeleton", "normal", 1280, 900);
    e1.hp = e1.maxHp = 50000;
    const baseDps = eng.computeBuildDpsReport().weapon.dpsSingle;

    eng.allocateSkillPathTo("dg_extra_stab");
    assert.equal(eng.getHeroStats().extraDaggerStabs, 1);
    assert.ok(eng.computeBuildDpsReport().weapon.dpsSingle > baseDps, "+1 Extra Stab must increase Daggers DPS");

    // Legion Cieni: przywołuje FIZYCZNEGO Klona Cienia, który sam szarżuje i bije wroga!
    eng.allocateSkillPathTo("ks_daggers_shadow_clone");
    eng.hero.shadowStepBuff = 2.0;
    eng.shadowClones = [];
    eng.performBasicAttack(e1, eng.getHeroStats());
    assert.equal(eng.shadowClones.length, 1, "Legion Cieni must spawn a physical Shadow Clone entity");
    const hpBeforeClone = e1.hp;
    for (let i = 0; i < 10; i++) H.HordeSkillTreeCombat.tickHeroTreeTimers(eng, 0.05, eng.getHeroStats());
    assert.ok(e1.hp < hpBeforeClone, "Physical Shadow Clone must independently dash and slash enemies");

    // Toksyczna Plaga: nakłada Truciznę (do 9 stosów) + 100% transfer stosów po śmierci!
    eng.respecSkillTree();
    eng.allocateSkillPathTo("ks_daggers_toxic_plague");
    const eVic = eng.spawnEnemy("skeleton", "normal", 1280, 900);
    const eNb = eng.spawnEnemy("skeleton", "normal", 1340, 900);
    eVic.hp = eVic.maxHp = 50000;
    eNb.hp = eNb.maxHp = 50000;
    eng.performBasicAttack(eVic, eng.getHeroStats());
    assert.ok((eVic.poisonStacks || 0) >= 1, "Toksyczna Plaga must apply Poison on dagger hit");
    eVic.poisonStacks = 7;
    eVic.poisonTimer = 4.0;
    eNb.poisonStacks = 0;
    eng.poisonClouds = [];
    eVic.hp = 1;
    eng.damageEnemy(eVic, 500, { isBasic: true }, eng.getHeroStats());
    assert.ok(eng.poisonClouds.length >= 1, "Toksyczna Plaga must spawn poison cloud on kill");
    assert.equal(eNb.poisonStacks, 7, "Toksyczna Plaga must transfer 100% poison stacks to nearby enemy");

    // Taniec Wachlarza: 5 sztyletów co atak + Pierścień 12 sztyletów 360° co 3. atak!
    eng.respecSkillTree();
    eng.allocateSkillPathTo("ks_daggers_fan");
    const e2 = eng.spawnEnemy("skeleton", "normal", 1280, 900);
    e2.hp = e2.maxHp = 50000;
    eng.projectiles = [];
    eng.hero.attackCount = 2; // 3rd attack -> 5 fan + 12 ring = 17 blades!
    eng.performBasicAttack(e2, eng.getHeroStats());
    const fanProjs = eng.projectiles.filter((p) => p.opts && p.opts.source === "ks_daggers_fan");
    assert.equal(fanProjs.length, 17, "Taniec Wachlarza must fire 5-dagger fan + 12-dagger 360° ring on 3rd attack");
  }

  // --- D) MŁOT: Sejsmiczne Echo (+1 Wstrząs), Kataklizm Tektoniczny, Młot Burzy (Sekwencyjne Łańcuchy), Kowadło Kolossa ---
  {
    const eng = makeEng("warhammer", 5704);
    const e1 = eng.spawnEnemy("skeleton", "normal", 1290, 900);
    const e2 = eng.spawnEnemy("skeleton", "normal", 1360, 910);
    const e3 = eng.spawnEnemy("skeleton", "normal", 1430, 900);
    e1.hp = e1.maxHp = 50000; e2.hp = e2.maxHp = 50000; e3.hp = e3.maxHp = 50000;

    eng.allocateSkillPathTo("wh_extra_aftershock");
    eng.aftershocks = [];
    eng.hero.attackCount = 2;
    eng.performBasicAttack(e1, eng.getHeroStats());
    assert.equal(eng.aftershocks.length, 1, "Sejsmiczne Echo must queue 1 aftershock on heavy slam");

    eng.allocateSkillPathTo("ks_hammer_tectonic");
    eng.aftershocks = [];
    eng.hero.attackCount = 2;
    eng.performBasicAttack(e1, eng.getHeroStats());
    assert.equal(eng.aftershocks.length, 3, "Kataklizm Tektoniczny must queue 3 growing craters in a line");

    eng.respecSkillTree();
    eng.allocateSkillPathTo("ks_hammer_thunder_wrath");
    eng.lightningBolts = [];
    eng.queuedChainJumps = [];
    eng.hero.attackCount = 0; // EVERY swing launches sequential chain lightning in v0.9.6!
    eng.performBasicAttack(e1, eng.getHeroStats());
    assert.ok((e1.shockTimer || 0) > 0 && e1.shockAmp >= 0.30, "Młot Burzy must apply 30% Shock on EVERY swing");
    assert.ok(eng.lightningBolts.length >= 1 && eng.queuedChainJumps.length >= 1, "Młot Burzy must cast thick chain lightning and queue sequential hops");
    for (let i = 0; i < 6; i++) H.HordeSkillTreeCombat.tickHeroTreeTimers(eng, 0.05, eng.getHeroStats());
    assert.ok(eng.lightningBolts.length >= 3, "Sequential chain lightning must hop across multiple enemies over time");

    eng.respecSkillTree();
    eng.allocateSkillPathTo("ks_hammer_anvil");
    eng.hero.barrier = 0;
    eng.hero.anvilStacks = 0;
    const hpBeforeAnvil = e1.hp;
    for (let i = 0; i < 5; i++) eng.damageHero(10, "physical", false, false, e1); // 5 stacks unleash Colossus Wave!
    assert.ok(e1.hp < hpBeforeAnvil, "Kowadło Kolossa must unleash 360° shockwave at 5 stacks");
    assert.ok(eng.hero.barrier > 0, "Kowadło Kolossa must grant +18% Barrier on trigger");
  }

  // --- E) KOSTUR: Łańcuch Tajemny (+1 Przeskok), Pryzmat Konwergencji, Wiązka Supernowej, Chór Echa ---
  {
    const eng = makeEng("staff", 5705);
    const e1 = eng.spawnEnemy("skeleton", "normal", 1400, 900);
    e1.hp = e1.maxHp = 50000;

    eng.allocateSkillPathTo("st_extra_chain");
    assert.equal(eng.getHeroStats().extraStaffBounces, 1);

    eng.allocateSkillPathTo("ks_staff_prism");
    eng.projectiles = [];
    eng.performBasicAttack(e1, eng.getHeroStats());
    eng.performBasicAttack(e1, eng.getHeroStats());
    eng.performBasicAttack(e1, eng.getHeroStats());
    const elems = eng.projectiles.slice(0, 3).map((p) => p.element);
    assert.deepEqual(elems, ["fire", "cold", "lightning"], "Pryzmat Konwergencji must cycle Fire -> Cold -> Lightning");
    assert.equal(eng.projectiles[2].prismTriadDischarge, true, "3rd Prism shot must carry Prism Triad Discharge");

    eng.respecSkillTree();
    eng.allocateSkillPathTo("ks_staff_supernova");
    eng.beams = [];
    eng.hero.mana = eng.hero.maxMana;
    eng.hero.supernovaBurstCd = 0;
    const hpBeforeNova = e1.hp;
    eng.performBasicAttack(e1, eng.getHeroStats());
    assert.ok(eng.beams.some((b) => b.isSupernovaBeam), "Wiązka Supernowej must replace staff bolt with piercing Supernova laser beam");
    assert.ok(e1.hp < hpBeforeNova, "Wiązka Supernowej must deal beam + Supernova burst damage");

    eng.respecSkillTree();
    eng.allocateSkillPathTo("ks_staff_archmage_choir");
    const skGem = { uid: 9901, kind: "skill", gemId: "fireball", tier: 1, quality: 0, equippedChain: null };
    eng.gemStash.push(skGem);
    eng.socketGemUid(0, "skill", skGem.uid);
    eng.projectiles = [];
    eng.hero.mana = eng.hero.maxMana;
    eng.tryCastSpellSlot(eng.spellSlots[0], eng.getHeroStats(), e1);
    const choirSparks = eng.projectiles.filter((p) => p.opts && p.opts.source === "ks_staff_choir");
    assert.equal(choirSparks.length, 2, "Chór Echa must fire 2 homing arcane sparks on spell cast");
  }

  // 5. WSZYSTKIE 11 KEYSTONÓW UNIWERSALNYCH + REZERWUAR ARCYMAGA (+ _computeSpellMath, computeBuildDpsReport, Tooltips & Audyt #10!)
  // --- Pakt Szklanego Boga: 100% Crit + +40% CritDmg + 3× DMG Taken + 0 Bariery ---
  {
    const eng = makeEng("sword", 5710);
    const baseSt = eng.getHeroStats();
    const baseTaken = eng.damageHero(20, "physical", false, false);
    eng.hero.hp = eng.hero.maxHp;

    eng.allocateSkillPathTo("ks_glass_god_pact");
    const stGlass = eng.getHeroStats();
    assert.equal(stGlass.critChance, 1.0, "Pakt Szklanego Boga must set critChance to 100%");
    assert.ok(stGlass.critMult >= baseSt.critMult + 0.40, "Pakt Szklanego Boga must add >= +40% critMult");
    assert.ok(Math.abs(stGlass.dmgTakenMul - baseSt.dmgTakenMul * 3.0) < 0.01, "Pakt Szklanego Boga must multiply dmgTakenMul by 3x");
    assert.equal(eng.getHeroBarrierCap(stGlass), 0, "Pakt Szklanego Boga must set Barrier cap to 0");
    eng.hero.barrier = 0;
    eng.hero.hp = eng.hero.maxHp = 50000;
    const glassTaken = eng.damageHero(20, "physical", false, false);
    assert.ok(glassTaken >= baseTaken * 2.7, `Pakt Szklanego Boga must take ~3x damage: base=${baseTaken}, glass=${glassTaken}`);

    const spMath = SpellMath.computeSpellMath("fireball", 1, [], stGlass, 0, eng);
    assert.ok(spMath.crossBonuses.some((b) => b.label.includes("Pakt Szklanego Boga")), "Tooltips crossBonuses must include Pakt Szklanego Boga");
    const rep = eng.computeBuildDpsReport();
    assert.ok(rep.skillTree.activeKeystones.includes("glass_god_pact"), "DPS report must include active keystones");
  }

  // --- Konstelacja Arcymaga: Rezerwuar Arcymaga (Notable), Umysł Ponad Materią (35% w Manę), Przeciążenie Arcymaga ---
  {
    const eng = makeEng("staff", 5711);
    const baseSt = eng.getHeroStats();
    eng.allocateSkillPathTo("am_not_reservoir");
    const stRes = eng.getHeroStats();
    assert.ok(stRes.maxMana > baseSt.maxMana * 1.4, "Rezerwuar Arcymaga must greatly increase maxMana");
    assert.ok(stRes.spellPower > baseSt.spellPower + Math.round(stRes.maxMana * 0.08), "Rezerwuar Arcymaga must convert 10% maxMana into flat spellPower");

    // Umysł Ponad Materią: 35% obrażeń idzie w Manę zanim zbije HP!
    eng.allocateSkillPathTo("ks_mind_over_matter");
    const stMom = eng.getHeroStats();
    eng.hero.barrier = 0;
    eng.hero.maxHp = eng.hero.hp = 1000;
    eng.hero.maxMana = eng.hero.mana = 500;
    const hpLost = eng.damageHero(100, "physical", false, false);
    const manaLost = 500 - eng.hero.mana;
    assert.ok(manaLost >= 28, `Umysł Ponad Materią must absorb ~35% damage from Mana (manaLost=${manaLost})`);
    assert.ok(hpLost < 80 && hpLost > 0, `HP damage must be reduced by Mana absorption (hpLost=${hpLost})`);

    // Przeciążenie Arcymaga: spala dodatkowe 12% Many na +135% płaskich obrażeń bazowych!
    const preOverloadMath = SpellMath.computeSpellMath("fireball", 1, [], stMom, 0, eng);
    eng.allocateSkillPathTo("ks_archmage_overload");
    const stOver = eng.getHeroStats();
    const postOverloadMath = SpellMath.computeSpellMath("fireball", 1, [], stOver, 0, eng);
    assert.ok(postOverloadMath.rawHit > preOverloadMath.rawHit, "Przeciążenie Arcymaga must boost spell rawHit in _computeSpellMath");
    assert.ok(postOverloadMath.crossBonuses.some((b) => b.label.includes("Przeciążenie Arcymaga")), "Tooltip must show Przeciążenie Arcymaga");
  }

  // --- Monolit Jednego Zaklęcia (1 łańcuch -> +65% DMG, -25% CD; 2 łańcuchy -> wyłączony!) ---
  {
    const eng = makeEng("staff", 5712);
    const g1 = { uid: 9911, kind: "skill", gemId: "fireball", tier: 1, quality: 0, equippedChain: null };
    eng.gemStash.push(g1);
    eng.socketGemUid(0, "skill", g1.uid);
    const beforeMath = eng.computeSpellChainReport(0);

    eng.allocateSkillPathTo("ks_single_spell_monolith");
    const monoMath = eng.computeSpellChainReport(0);
    assert.ok(monoMath.rawHit > beforeMath.rawHit * 1.5, "Monolit Jednego Zaklęcia must boost 1-chain damage by +65%");
    assert.ok(monoMath.effCd < beforeMath.effCd * 0.85, "Monolit Jednego Zaklęcia must cut CD by -25%");

    // Dodanie 2. łańcucha wyłącza Monolit!
    eng.spellSlots[1].unlocked = true;
    const g2 = { uid: 9912, kind: "skill", gemId: "spark", tier: 1, quality: 0, equippedChain: null };
    eng.gemStash.push(g2);
    eng.socketGemUid(1, "skill", g2.uid);
    const twoChainMath = eng.computeSpellChainReport(0);
    assert.ok(twoChainMath.rawHit < monoMath.rawHit * 0.85, "Equipping a 2nd spell chain must deactivate Monolit Jednego Zaklęcia");
  }

  // --- Przymierze Krwi (0 Many, koszt 6% HP, +32% DMG) & Żelazna Twierdza (+55% Armor, +20% HP, +15% BarrierCap, -12% Move) ---
  {
    const eng = makeEng("sword", 5713);
    eng.equipment.armor = { id: "arm_fort", slot: "armor", armor: 200, hp: 100, reqLevel: 1 };
    const baseSt = eng.getHeroStats();
    eng.allocateSkillPathTo("ks_iron_fortress");
    const fortSt = eng.getHeroStats();
    assert.ok(fortSt.armorRating > baseSt.armorRating * 1.5, "Żelazna Twierdza must boost armorRating");
    assert.ok(fortSt.maxHp > baseSt.maxHp * 1.18, "Żelazna Twierdza must boost maxHp");
    assert.ok(fortSt.maxBarrierPct >= 0.15, "Żelazna Twierdza must boost barrier cap");
    assert.ok(fortSt.moveSpeed < baseSt.moveSpeed, "Żelazna Twierdza must apply -12% move speed");

    eng.allocateSkillPathTo("ks_blood_covenant");
    const g1 = { uid: 9921, kind: "skill", gemId: "fireball", tier: 1, quality: 0, equippedChain: null };
    eng.gemStash.push(g1);
    eng.socketGemUid(0, "skill", g1.uid);
    const bcSt = eng.getHeroStats();
    const bcMath = eng.computeSpellChainReport(0, bcSt);
    assert.equal(bcMath.manaCost, 0, "Przymierze Krwi must set spell manaCost to 0");
    eng.hero.mana = 0;
    eng.hero.hp = eng.hero.maxHp = 1000;
    const foe = eng.spawnEnemy("skeleton", "normal", 1320, 900);
    const casted = eng.tryCastSpellSlot(eng.spellSlots[0], bcSt, foe);
    assert.equal(casted, true, "Przymierze Krwi must allow casting spells at 0 Mana");
    assert.ok(eng.hero.hp < 1000 && eng.hero.hp >= 1, "Przymierze Krwi must spend ~6% HP on cast");
  }

  // --- Alchemik Pędu, Pęd Niszczyciela, Niezłomny Cios, Mistrz Kataklizmu, Pogromca Tytanów & Audyt #10 (orbitals 20, projectiles 240) ---
  {
    const eng = makeEng("sword", 5714);
    eng.allocateSkillPathTo("ks_alchemist_rush");
    eng.hero.lifeFlask = 100;
    eng.hero.hp = 100;
    const dmgBeforeFlask = eng.getHeroStats().attackDmg;
    assert.equal(eng.useLifeFlask(), true);
    assert.ok((eng.hero.alchemistRushTimer || 0) >= 3.9, "Alchemik Pędu must activate 4s damage buff on flask use");
    assert.ok(eng.getHeroStats().attackDmg > dmgBeforeFlask, "Alchemik Pędu buff must increase attackDmg");

    eng.allocateSkillPathTo("ks_destroyer_momentum");
    eng.hero.isMoving = true;
    for (let i = 0; i < 40; i++) H.HordeSkillTreeCombat.tickHeroTreeTimers(eng, 0.05);
    assert.ok(eng.hero.momentumCharge >= 0.9, "Pęd Niszczyciela must build momentumCharge while moving");

    eng.allocateSkillPathTo("ks_unyielding_blow");
    const armFoe = eng.spawnEnemy("skeleton", "normal", 1300, 900);
    armFoe.hp = armFoe.maxHp = 50000; armFoe.armor = 0.40;
    const unySt = eng.getHeroStats();
    const dealtUny = eng.damageEnemy(armFoe, 100, { allowCrit: false }, unySt).dealt;
    assert.ok(dealtUny >= 75, `Niezłomny Cios must ignore 18% armor (expected >=75 on 40% armor foe, got ${dealtUny})`);

    eng.respecSkillTree();
    eng.allocateSkillPathTo("ks_cataclysm_master");
    assert.ok(eng.getHeroStats().reactionDmgMul >= 1.45 && eng.getHeroStats().reactionIcdMul <= 0.76, "Mistrz Kataklizmu must boost reactionDmgMul & cut reactionIcdMul");

    eng.respecSkillTree();
    eng.allocateSkillPathTo("ks_titan_slayer");
    const boss = eng.spawnEnemy("skeleton", "boss", 1320, 900);
    boss.maxHp = 10000; boss.hp = 700; // 7% HP <= 8% Boss cull threshold!
    eng.damageEnemy(boss, 50, { allowCrit: false }, eng.getHeroStats());
    assert.equal(boss.hp, 0, "Pogromca Tytanów must instantly cull Boss <= 8% HP");

    // Audyt #10: Orbitals cap 20 z el_not_orbit + Projectiles cap 240!
    eng.allocateSkillPathTo("el_not_orbit");
    assert.equal(eng.getHeroStats().maxOrbitals, 20, "Orbitals cap must increase to 20 with el_not_orbit");
    eng.projectiles = [];
    for (let i = 0; i < 230; i++) {
      eng.spawnHeroProjectile({ x: 1500, y: 900 }, { dmg: 10, speed: 500 });
    }
    assert.equal(eng.projectiles.length, 230, "Projectiles cap must allow up to 240 active projectiles");
  }
});

test("v0.9.5 Partia 6: Interaktywny UI Drzewka PoE [T], Wyszukiwarka PL, Symulacja Delty DPS, Audio Drzewka, VFX Keystonów & Końcowy Audyt Cross-Skalowania", () => {
  const rootDir = path.join(__dirname, "..");
  const TreeUI = require("../scripts/modules/horde_skill_tree_ui.js");
  const TreeData = H.HordeSkillTreeData;
  const SpellMath = H.HordeSpellMath;

  // 1. Walidacja modułu UI, 0 shadowBlur/filter, Kontrakt DOM & <script defer> w index.html
  assert.ok(TreeUI && typeof TreeUI.mount === "function" && typeof TreeUI.computeNodeDeltaPreview === "function");
  const uiSrc = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_skill_tree_ui.js"), "utf8");
  const renSrc = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_renderer.js"), "utf8");
  assert.ok(!/\bctx\.(shadowBlur|filter)\s*=/.test(uiSrc), "horde_skill_tree_ui.js must have ZERO ctx.shadowBlur / ctx.filter");
  assert.ok(!/\bctx\.(shadowBlur|filter)\s*=/.test(renSrc), "horde_renderer.js must have ZERO ctx.shadowBlur / ctx.filter");
  assert.ok(renSrc.includes("drawHeroKeystoneAuras"), "HordeRenderer must render Keystone auras on hero");

  const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  assert.ok(html.includes('id="btn-talents"'), "index.html must include #btn-talents button");
  assert.ok(html.includes('id="hd-btn-talents"'), "index.html Hideout dock must include #hd-btn-talents");
  assert.ok(html.includes('scripts/modules/horde_skill_tree_ui.js'), "index.html must load horde_skill_tree_ui.js");
  assert.ok(html.includes('id="hud-level"'), "DOM Contract #hud-level preserved");

  // 2. Kolorowe formatowanie opisów (ZERO suchego tekstu) + Kotwice wszystkich 12 skrzydeł
  const richGlass = TreeUI.formatRichNodeDesc(TreeData.SKILL_TREE_NODES.ks_glass_god_pact.desc);
  assert.ok(richGlass.includes("st-kw-num") && richGlass.includes("st-kw-crit"), "formatRichNodeDesc must highlight numbers & crit keywords");
  for (const secId of TreeUI.SECTOR_JUMP_ORDER) {
    const anc = TreeUI.getSectorAnchor(secId);
    assert.ok(Number.isFinite(anc.x) && Number.isFinite(anc.y) && anc.zoom > 0.3, `Valid sector anchor for ${secId}`);
  }

  // 3. Wyszukiwarka na żywo (z i bez polskich znaków diakrytycznych!)
  const eng = new H.HordeEngine({ rng: makeRng(6601) });
  eng.resetNewAdventure("bow");
  eng.startMap(1, false);
  eng.level = 50;
  eng.skillPoints = 49;
  eng.gold = 50000;

  assert.ok(eng.searchSkillTree("kryt").length >= 5, 'Search "kryt" must match >= 5 nodes');
  assert.ok(eng.searchSkillTree("mana").length >= 8, 'Search "mana" must match >= 8 nodes');
  assert.ok(eng.searchSkillTree("parada").length >= 2, 'Search "parada" must match >= 2 nodes');
  assert.ok(eng.searchSkillTree("salwa").length >= 2, 'Search "salwa" must match >= 2 nodes');
  assert.ok(eng.searchSkillTree("szklanego").includes("ks_glass_god_pact"), 'Search "szklanego" must find Pakt Szklanego Boga');
  assert.ok(eng.searchSkillTree("krwawienie").length >= 3, 'Search "krwawienie" must match >= 3 nodes');
  assert.ok(eng.searchSkillTree("zywiol").length >= 4, 'Polish-folded search "zywiol" must find elemental nodes');

  // 4. Symulacja Delty DPS w Inspektorze (bezinwazyjna — nie mutuje eng.allocatedNodes!)
  const beforeAlloc = [...eng.allocatedNodes];
  const prevBowArrow = TreeUI.computeNodeDeltaPreview(eng, "bw_extra_arrow");
  assert.deepEqual(eng.allocatedNodes, beforeAlloc, "computeNodeDeltaPreview must NOT mutate engine.allocatedNodes");
  assert.equal(prevBowArrow.action, "allocate");
  assert.ok(prevBowArrow.pointCost >= 1 && prevBowArrow.canExecute);
  assert.ok(prevBowArrow.deltas.some((d) => d.label.includes("DPS") && d.delta > 0 && d.good), "+1 Extra Arrow preview must show positive DPS delta");

  const prevGlass = TreeUI.computeNodeDeltaPreview(eng, "ks_glass_god_pact");
  assert.ok(prevGlass.deltas.some((d) => d.label.includes("Otrzymywane Obr.") && d.delta >= 190 && !d.good), "Glass God Pact preview must warn about 3x (+200%) damage taken");
  assert.ok(prevGlass.deltas.some((d) => d.label.includes("Szansa na Kryt") && d.delta > 0 && d.good), "Glass God Pact preview must show positive crit chance gain");

  // 5. Dźwięki Drzewka (skill_allocate, keystone_unlock, skill_respec) i blokada rozspójnienia w Inspektorze
  const played = [];
  const origPlay = eng.playSound.bind(eng);
  eng.playSound = (ev, meta) => { played.push(ev); return origPlay(ev, meta); };

  const allocSmall = eng.allocateSkillPathTo("bw_extra_arrow");
  assert.equal(allocSmall.ok, true);
  assert.equal(played[played.length - 1], "skill_allocate", "Allocating non-keystone path must play skill_allocate");

  const allocKs = eng.allocateSkillPathTo("ks_bow_ballista");
  assert.equal(allocKs.ok, true);
  assert.equal(played[played.length - 1], "keystone_unlock", "Unlocking a Keystone must play keystone_unlock");

  // Podgląd na węźle-moście (bw_gate podtrzymuje ks_bow_ballista) musi zgłosić action === "blocked"
  const bridgeCheck = TreeUI.computeNodeDeltaPreview(eng, "bw_gate");
  assert.equal(bridgeCheck.action, "blocked", "Inspector must flag bridge node deallocation as blocked");

  const deallocLeaf = eng.deallocateSkillNode("ks_bow_ballista");
  assert.equal(deallocLeaf.ok, true);
  assert.equal(played[played.length - 1], "skill_respec", "Deallocating node must play skill_respec");

  const respec = eng.respecSkillTree();
  assert.equal(respec.ok, true);
  assert.equal(played[played.length - 1], "skill_respec", "Full respec must play skill_respec");

  // 6. Końcowy Audyt Cross-Skalowania: 5 klas broni × top Keystony (z poszanowaniem Ekskluzywnych Stylów!) × 14 zaklęć × 39 wsparć = 0 NaN/Infinity!
  const weaponSetups = [
    { cls: "sword", ks: ["ks_sword_cyclone", "ks_iron_fortress", "ks_blood_covenant"] },
    { cls: "bow", ks: ["ks_bow_ballista", "ks_glass_god_pact"] },
    { cls: "daggers", ks: ["ks_daggers_shadow_clone", "ks_alchemist_rush"] },
    { cls: "warhammer", ks: ["ks_hammer_thunder_wrath", "ks_destroyer_momentum"] },
    { cls: "staff", ks: ["ks_staff_supernova", "am_not_reservoir", "ks_archmage_overload", "ks_mind_over_matter"] }
  ];
  const spellIds = Object.keys(H.SPELLS);
  const runeIds = Object.keys(H.RUNES);
  assert.equal(spellIds.length, 14, "Must have 14 active spells");
  assert.equal(runeIds.length, 39, "Must have 39 support gems");

  for (const setup of weaponSetups) {
    const e = new H.HordeEngine({ rng: makeRng(6700) });
    e.resetNewAdventure(setup.cls);
    e.startMap(1, false);
    e.level = 50;
    e.skillPoints = 49;
    e.gold = 50000;
    for (const ksId of setup.ks) {
      const r = e.allocateSkillPathTo(ksId);
      assert.equal(r.ok, true, `Must allocate ${ksId} for ${setup.cls}: ${r.reason}`);
    }
    const st = e.getHeroStats();
    const rep = e.computeBuildDpsReport();
    assert.ok(Number.isFinite(rep.totals.dpsSingle) && rep.totals.dpsSingle > 0, `${setup.cls} DPS single finite & > 0`);
    assert.ok(Number.isFinite(rep.totals.dpsAoe) && rep.totals.dpsAoe > 0, `${setup.cls} DPS AoE finite & > 0`);
    assert.ok(rep.skillTree.activeKeystones.length >= setup.ks.length, `${setup.cls} active keystones synced in DPS report`);

    // Próbkowanie wszystkich 14 zaklęć × wsparcia (każde z 39 wsparć przetestowane na co najmniej kilku zaklęciach)
    for (let si = 0; si < spellIds.length; si++) {
      const spId = spellIds[si];
      const supA = { uid: 1, kind: "support", gemId: runeIds[(si * 3) % runeIds.length], tier: 3, quality: 10 };
      const supB = { uid: 2, kind: "support", gemId: runeIds[(si * 3 + 1) % runeIds.length], tier: 3, quality: 10 };
      const supC = { uid: 3, kind: "support", gemId: runeIds[(si * 3 + 2) % runeIds.length], tier: 3, quality: 10 };
      const m = SpellMath.computeSpellMath(spId, 3, [supA, supB, supC], st, 10, e);
      assert.ok(m && Number.isFinite(m.dpsSingle) && Number.isFinite(m.dpsAoe) && Number.isFinite(m.manaCost), `Valid SpellMath for ${setup.cls}/${spId}`);
    }
  }
});

test("v0.9.6 Etap 1: Kill Log 100% mapped (0 raw technical keys), High-Vis Cursor [C] sprites & presets, Skill Tree responsive CSS", () => {
  const root = path.resolve(__dirname, "..");
  const HordeAim = require("../scripts/modules/horde_aim.js");

  // 1. Kill Log Guard: scan every literal `source: "..."` across engine & combat modules
  const eng = new H.HordeEngine({ rng: makeRng(9601) });
  eng.selectStarterWeapon("daggers");
  eng.startMap(1, false);

  const filesToScan = [
    path.join(root, "scripts", "horde_game.js"),
    path.join(root, "scripts", "modules", "horde_skill_tree_combat.js"),
    path.join(root, "scripts", "modules", "horde_spell_entities.js")
  ];
  const foundSources = new Set();
  const re = /source:\s*"([a-z0-9_]+)"/g;
  for (const fp of filesToScan) {
    const srcTxt = fs.readFileSync(fp, "utf8");
    let m;
    while ((m = re.exec(srcTxt)) !== null) {
      foundSources.add(m[1]);
    }
  }
  assert.ok(foundSources.has("ks_daggers_fan") && foundSources.has("cage_shatter_aoe"), "Scanner must detect ks_daggers_fan & cage_shatter_aoe");

  // Verify every single scanned source resolves cleanly without falling into "other" or "Źródło techniczne:"
  for (const s of foundSources) {
    if (s === "poison_dot" || s === "burn_dot" || s === "bleed_dot") continue; // DoT paths use opts.isDot
    eng.dmgLog = {};
    eng.recordDamage(100, { source: s });
    const bd = eng.getDamageBreakdown();
    const rows = Array.isArray(bd) ? bd : (bd.rows || []);
    assert.ok(rows.length > 0, `Source ${s} must record a breakdown row`);
    assert.notEqual(rows[0].key, "other", `Source "${s}" must NOT fall back to "Inne Obrażenia" (other)!`);
    for (const ch of (rows[0].children || [])) {
      assert.ok(!String(ch.label || "").startsWith("Źródło:"), `Sub-source "${s}" must have Polish label, got "${ch.label}"`);
      assert.ok(!String(ch.origin || "").startsWith("Źródło techniczne:"), `Sub-source "${s}" must have Polish origin, got "${ch.origin}"`);
    }
  }

  // 2. High-Vis Cursor [C] presets, screen-space projection & PNG sprites on disk
  assert.equal(eng.cursorSettings.color, "lime");
  assert.equal(eng.cursorSettings.size, "normal");
  eng.setCursorSettings({ color: "magenta", size: "xl" });
  assert.deepEqual(eng.cursorSettings, { color: "magenta", size: "xl" });
  eng.setCursorSettings({ color: "invalid", size: "nope" });
  assert.deepEqual(eng.cursorSettings, { color: "magenta", size: "xl" }, "Invalid cursor presets must be ignored");

  const cfg = HordeAim.getCursorVisualConfig(eng);
  assert.equal(cfg.colorKey, "magenta");
  assert.equal(cfg.sizeKey, "xl");
  assert.ok(cfg.dims.freePx >= 72 && cfg.dims.lockPx >= 90, "XL cursor dimensions must be large & readable");

  const sc = HordeAim.worldToScreen(eng, eng.cameraX + 100, eng.cameraY + 100);
  assert.ok(Math.abs(sc.x - 100 * H.CAMERA_ZOOM) < 1 && Math.abs(sc.y - 100 * H.CAMERA_ZOOM) < 1, "worldToScreen must apply CAMERA_ZOOM cleanly");

  const freeSheetPath = path.join(root, "img", "vfx", "v3", "reticle_cursor_free_sheet.png");
  const lockSheetPath = path.join(root, "img", "vfx", "v3", "reticle_cursor_lock_sheet.png");
  assert.ok(fs.existsSync(freeSheetPath), "reticle_cursor_free_sheet.png must exist on disk");
  assert.ok(fs.existsSync(lockSheetPath), "reticle_cursor_lock_sheet.png must exist on disk");
  assert.ok(ContentCatalog.V070_ASSETS.vfx.reticle_cursor_free_sheet, "Free reticle sheet registered in V070_ASSETS");
  assert.ok(ContentCatalog.V070_ASSETS.vfx.reticle_cursor_lock_sheet, "Lock reticle sheet registered in V070_ASSETS");

  // 3. Skill Tree CSS responsiveness & zero-shadowBlur check
  const css = fs.readFileSync(path.join(root, "horde.css"), "utf8");
  assert.ok(css.includes("justify-content: safe center") && css.includes("calc(100vw - 20px)"), "Skill tree modal backdrop/content must clamp cleanly inside viewport");
  assert.ok(css.includes(".st-jump-pills") && css.includes("@media (max-width: 1180px)"), "Skill tree header & jump bar must be responsive");
  assert.ok(css.includes("#game-canvas.is-cursor-aim-canvas"), "CSS must hide native OS cursor over canvas in cursor aim mode");
});

test("v0.9.6 Etap 2–4: Drzewko 2.0 (Level 17 <= 1 Keystone, Exclusive Groups, Free Save Migration), Rebalance & Bespoke Style VFX", () => {
  const TreeData = H.HordeSkillTreeData;
  const Tree = H.HordeSkillTree;
  const TreeCombat = H.HordeSkillTreeCombat;
  const SpellMath = H.HordeSpellMath;

  // 1. Pacing: Level 17 (16 pts) can reach AT MOST 1 Keystone (all Keystones dist >= 12, cheapest non-conflicting pair >= 17)
  const distFromStart = { start: 0 };
  const bfsQ = ["start"];
  while (bfsQ.length) {
    const u = bfsQ.shift();
    for (const v of TreeData.SKILL_TREE_ADJ[u] || []) {
      if (distFromStart[v] === undefined) {
        distFromStart[v] = distFromStart[u] + 1;
        bfsQ.push(v);
      }
    }
  }
  const keystones = TreeData.SKILL_TREE_LIST.filter((n) => n.type === "keystone");
  for (const ks of keystones) {
    assert.ok(distFromStart[ks.id] >= 12, `Keystone ${ks.id} too close to start: dist=${distFromStart[ks.id]} (expected >= 12)`);
  }
  let minPairCost = Infinity;
  for (let i = 0; i < keystones.length; i++) {
    for (let j = i + 1; j < keystones.length; j++) {
      const a = keystones[i];
      const b = keystones[j];
      if (a.exclusiveGroup && a.exclusiveGroup === b.exclusiveGroup) continue;
      const p1 = Tree.findShortestPath(["start"], a.id);
      const after1 = ["start", ...p1.path];
      const p2 = Tree.findShortestPath(after1, b.id);
      if (p2.ok) {
        const totalPts = p1.cost + p2.cost;
        if (totalPts < minPairCost) minPairCost = totalPts;
      }
    }
  }
  assert.ok(minPairCost >= 17, `Level 17 (16 pts) must NOT reach 2 Keystones! Cheapest pair = ${minPairCost} pts`);

  // 2. Exclusive Groups enforcement (Weapon Styles, Resource Pact, Crit Doctrine)
  const eng = new H.HordeEngine({ rng: makeRng(9620) });
  eng.resetNewAdventure("sword");
  eng.level = 50;
  eng.skillPoints = 49;
  eng.gold = 50000;
  assert.equal(eng.allocateSkillPathTo("ks_sword_cyclone").ok, true);
  const conflictSword = eng.allocateSkillPathTo("ks_sword_horizon");
  assert.equal(conflictSword.ok, false, "Exclusive style_sword must block 2nd Sword Style");

  eng.respecSkillTree();
  assert.equal(eng.allocateSkillPathTo("ks_blood_covenant").ok, true);
  assert.equal(eng.allocateSkillPathTo("ks_mind_over_matter").ok, false, "Exclusive resource_pact must block MoM with Blood Covenant");
  assert.equal(eng.allocateSkillPathTo("ks_archmage_overload").ok, false, "Exclusive resource_pact must block Archmage Overload with Blood Covenant");

  eng.respecSkillTree();
  assert.equal(eng.allocateSkillPathTo("ks_glass_god_pact").ok, true);
  assert.equal(eng.allocateSkillPathTo("ks_unyielding_blow").ok, false, "Exclusive crit_doctrine must block Unyielding Blow with Glass God Pact");

  // 3. Automatic FREE legacy save migration (v0.9.5 -> v0.9.6)
  const mig = Tree.migrateAllocatedNodes(["start", "sw_gate", "ks_sword_bloodmill", "ks_bow_arrowstorm"], "v0.9.5");
  assert.equal(mig.migrated, true, "Legacy v0.9.5 tree version must trigger free migration");
  assert.deepEqual(mig.allocatedNodes, ["start"]);
  assert.equal(mig.refundedPoints, 3, "Legacy migration must refund all 3 non-start points");

  const firstNeighbor = TreeData.SKILL_TREE_ADJ.start[0];
  const alreadyNew = Tree.migrateAllocatedNodes(["start", firstNeighbor], Tree.TREE_VERSION);
  assert.equal(alreadyNew.migrated, false, "v0.9.6 save must NOT be reset");
  assert.deepEqual(alreadyNew.allocatedNodes, ["start", firstNeighbor]);

  // 4. Structural Rebalance: ELEMENTAL_SET, Catalyst 4-status cap & Mana Singularity cap
  assert.equal(TreeCombat.ELEMENTAL_SET.has("blood"), false, "blood must NOT be in ELEMENTAL_SET");
  assert.equal(TreeCombat.ELEMENTAL_SET.has("poison"), false, "poison must NOT be in ELEMENTAL_SET");
  assert.equal(TreeCombat.ELEMENTAL_SET.has("fire"), true);
  assert.equal(TreeCombat.ELEMENTAL_SET.has("cold"), true);
  assert.equal(TreeCombat.ELEMENTAL_SET.has("lightning"), true);
  assert.equal(TreeCombat.ELEMENTAL_SET.has("arcane"), true);

  eng.startMap(1, false);
  eng.respecSkillTree();
  const stClean = eng.getHeroStats();
  const e4 = eng.spawnEnemy("skeleton", "normal", 1300, 900);
  const e6 = eng.spawnEnemy("skeleton", "normal", 1360, 900);
  e4.hp = e4.maxHp = 50000; e4.armor = 0;
  e6.hp = e6.maxHp = 50000; e6.armor = 0;
  e4.burnTimer = 4; e4.chillTimer = 4; e4.bleedTimer = 4; e4.poisonStacks = 2; e4.poisonTimer = 4;
  e6.burnTimer = 4; e6.chillTimer = 4; e6.bleedTimer = 4; e6.poisonStacks = 2; e6.poisonTimer = 4; e6.shockTimer = 4;
  const dmg4 = eng.damageEnemy(e4, 100, { catalystPerStatus: 0.15, allowCrit: false }, stClean).dealt;
  const dmg6 = eng.damageEnemy(e6, 100, { catalystPerStatus: 0.15, allowCrit: false }, stClean).dealt;
  assert.equal(dmg4, 160, `4 statuses at 0.15/status must give 160 dmg, got ${dmg4}`);
  assert.equal(dmg6, 200, `5 statuses (+25% Shock) must cap Catalyst at 4 statuses (160*1.25=200, NOT 219), got ${dmg6}`);

  const sOver = SpellMath.resolveSpellChainStats({ spellId: "mana_singularity", skillTier: 5, skillQuality: 20, supports: [{ gemId: "eff_mana_overload", tier: 5, quality: 20 }] }, { ...stClean, maxMana: 2000 }, eng);
  assert.ok(sOver && sOver.manaSingularityMul <= 2.21, `manaSingularityMul must be capped <= 2.2, got ${sOver && sOver.manaSingularityMul}`);

  // 5. Bespoke Canvas VFX smoke test (Cyclone, Shadow Clones, Arrow Rains, Supernova Beam, Balista, Horizon Wave, Thick Bolt)
  const noopGrad = { addColorStop() {} };
  const mockCtx = {
    globalCompositeOperation: "source-over",
    globalAlpha: 1,
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    fillStyle: "#fff",
    strokeStyle: "#fff",
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, quadraticCurveTo() {}, quadraticCurveTo() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, setLineDash() {}, drawImage() {},
    createLinearGradient() { return noopGrad; },
    createRadialGradient() { return noopGrad; }
  };
  const stubR = {
    engine: eng,
    _heroHpTrail: 100,
    _damageFlash: 0,
    _projTrails: new WeakMap(),
    getImg() { return null; },
    drawV055Sheet() { return false; },
    drawVfxSprite() { return false; },
    heroSpec: H.HordeRenderer.prototype.heroSpec,
    _drawWeaponGlowLayer: H.HordeRenderer.prototype._drawWeaponGlowLayer
  };
  eng.hero.cycloneActiveTimer = 0.4;
  eng.hero.cycloneRadius = 175;
  eng.hero.cycloneSpinAngle = 1.2;
  H.HordeRenderer.prototype.drawHero.call(stubR, mockCtx, eng.hero, 2.0);
  eng.shadowClones = [{ id: 1, x: 1250, y: 900, prevX: 1180, prevY: 900, facing: 1, life: 4, maxLife: 5, dashTrailTimer: 0.2 }];
  H.HordeRenderer.prototype.drawShadowClones.call(stubR, mockCtx, eng, 2.0);
  eng.arrowRains = [
    { x: 1300, y: 900, radius: 190, delay: 0.15, maxDelay: 0.35, detonated: false },
    { x: 1360, y: 900, radius: 190, delay: 0, maxDelay: 0.35, impactLife: 0.3, maxImpactLife: 0.52, detonated: true }
  ];
  H.HordeRenderer.prototype.drawArrowRains.call(stubR, mockCtx, eng, 2.0);
  H.HordeRenderer.prototype.drawBeams.call(stubR, mockCtx, [{ x1: 1200, y1: 860, x2: 1800, y2: 860, width: 34, color: "#c084fc", coreColor: "#fef08a", isSupernovaBeam: true, life: 0.25, maxLife: 0.34 }], 2.0);
  H.HordeRenderer.prototype.drawBolt.call(stubR, mockCtx, { x1: 1200, y1: 880, x2: 1400, y2: 880, color: "#fde047", thick: true, life: 0.25, maxLife: 0.34 });
  for (const sk of ["sword_horizon_wave", "bow_ballista_bolt", "dagger_fan_blade", "staff_prism_bolt"]) {
    H.HordeRenderer.prototype.drawProj.call(stubR, mockCtx, { x: 1300, y: 880, vx: 600, vy: 0, radius: 20, color: "#38bdf8", spriteKey: sk, age: 0.2 }, 2.0);
  }
  for (const pk of ["cyclone_burst", "riposte_judgment", "anvil_burst", "supernova_core", "toxic_burst"]) {
    H.HordeRenderer.prototype.drawParticle.call(stubR, mockCtx, { kind: pk, x: 1300, y: 880, radius: 24, maxRadius: 180, color: "#fb7185", life: 0.2, maxLife: 0.4 }, 2.0);
  }
});

test("v0.9.6 Polish: Vendor Lock Controls + Epic Odds, Contracts 2.0 (18 Catalog, 5 Active, Free Reroll, Trackers) & Gem Silhouettes", () => {
  const storage = {};
  const prevLocalStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem(k) { return Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null; },
    setItem(k, v) { storage[k] = String(v); },
    removeItem(k) { delete storage[k]; }
  };

  try {
  // 1. Vendor Lock (per-offer + full shop) & persistence
  const eng = new H.HordeEngine({ rng: makeRng(9621) });
  eng.selectStarterWeapon("sword");
  eng.gold = 99999;
  const offer0Id = eng.vendorStock[0].id;
  const offer1Id = eng.vendorStock[1].id;
  const lockRes = eng.toggleVendorOfferLock(0);
  assert.equal(lockRes.ok, true);
  assert.equal(eng.vendorStock[0].locked, true);
  eng.refreshVendorStock(false);
  assert.equal(eng.vendorStock[0].id, offer0Id, "Locked vendor offer #0 must survive refreshVendorStock");
  assert.notEqual(eng.vendorStock[1].id, offer1Id, "Unlocked vendor offer #1 must re-roll on refreshVendorStock");

  const snapIds = eng.vendorStock.map((o) => o.id);
  const fullLock = eng.toggleVendorLock();
  assert.equal(fullLock.ok, true);
  assert.equal(eng.vendorLocked, true);
  eng.refreshVendorStock(false);
  assert.deepEqual(eng.vendorStock.map((o) => o.id), snapIds, "Full vendor lock must preserve entire stock across refresh");

  // Persistence via save/load
  eng.save();
  const eng2 = new H.HordeEngine({ rng: makeRng(9622) });
  assert.equal(eng2.vendorLocked, true, "vendorLocked must persist across save/load");
  assert.equal(eng2.vendorStock[0].id, offer0Id, "vendorStock locked offer must persist across save/load");
  assert.equal(eng2.vendorStock[0].locked, true, "offer.locked flag must persist across save/load");

  // Higher Epic+ odds across 20 vendor refreshes at refLvl 15
  eng.toggleVendorLock(); // unlock shop
  eng.toggleVendorOfferLock(0); // unlock offer 0
  eng.level = 15;
  let totalGear = 0;
  let epicOrBetter = 0;
  for (let i = 0; i < 20; i++) {
    eng.refreshVendorStock(false);
    for (const o of eng.vendorStock) {
      if (o.kind === "item" && o.item) {
        totalGear++;
        if (o.item.rarityKey === "epic" || o.item.rarityKey === "legendary") epicOrBetter++;
      }
    }
  }
  assert.ok(epicOrBetter / Math.max(1, totalGear) >= 0.04, `Vendor Epic+ rate should be elevated (>=4% per item, ~0.5-0.8 Epics/screen), got ${(epicOrBetter / totalGear * 100).toFixed(1)}%`);

  // 2. Contracts 2.0 (18 catalog, 5 active, 1st reroll free then paid, new trackers)
  assert.equal(ContentCatalog.BOUNTY_CONTRACTS.length, 18);
  assert.equal(eng.activeContracts.length, 5, "Must maintain 5 active contracts");
  assert.equal(eng.getContractRerollCost(), 0, "First contract reroll per map must be FREE");
  const oldId = eng.activeContracts[0].id;
  const rr1 = eng.rerollContract(oldId);
  assert.equal(rr1.ok, true);
  assert.equal(rr1.cost, 0);
  assert.notEqual(eng.activeContracts[0].id, oldId, "Reroll must replace the targeted contract");
  assert.ok(eng.getContractRerollCost() > 0, "Second reroll must cost gold");

  // Track burn/poison/predator/crit/parry contracts in active map combat
  eng.startMap(2, false);
  eng.activeContracts = [
    { id: "bounty_burn_inferno", progress: 0, target: 5, claimed: false },
    { id: "bounty_poison_plague", progress: 0, target: 5, claimed: false },
    { id: "bounty_predator_hunter", progress: 0, target: 3, claimed: false },
    { id: "bounty_crit_reaper", progress: 0, target: 5, claimed: false },
    { id: "bounty_perfect_parry", progress: 0, target: 3, claimed: false }
  ];
  const pred = eng.spawnEnemy("apex_bloodhound", "elite", 1400, 900);
  pred.burnTimer = 3;
  pred.poisonTimer = 3;
  pred.poisonStacks = 2;
  pred.hp = 10;
  eng.damageEnemy(pred, 500, { forceCrit: true }, eng.getHeroStats());
  assert.equal(eng.activeContracts[0].progress, 1, "Burning kill must advance bounty_burn_inferno");
  assert.equal(eng.activeContracts[1].progress, 1, "Poisoned kill must advance bounty_poison_plague");
  assert.equal(eng.activeContracts[2].progress, 1, "Apex predator kill must advance bounty_predator_hunter");
  assert.equal(eng.activeContracts[3].progress, 1, "Crit kill must advance bounty_crit_reaper");

  // Perfect parry advances bounty_perfect_parry
  eng.hero.invulnTimer = 0;
  eng.hero.guardCd = 0;
  eng.triggerGuard();
  eng.damageHero(20, "physical", true, false, { x: eng.hero.x + 50, y: eng.hero.y, hp: 500, maxHp: 500, size: 60 });
  assert.equal(eng.activeContracts[4].progress, 1, "Perfect Parry must advance bounty_perfect_parry");

  // 3. Distinct Skill Gem vs Support Gem CSS + Renderer smoke check (0 shadowBlur)
  const cssText = fs.readFileSync(path.join(__dirname, "../horde.css"), "utf8");
  assert.ok(cssText.includes(".is-skill-gem") && cssText.includes(".is-support-gem"), "horde.css must style distinct skill vs support gem silhouettes");
  const noopGrad = { addColorStop() {} };
  const mockCtx = {
    globalCompositeOperation: "source-over", globalAlpha: 1, lineWidth: 1, fillStyle: "#fff", strokeStyle: "#fff",
    font: "12px sans-serif", textAlign: "center", textBaseline: "middle",
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, quadraticCurveTo() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, drawImage() {}, fillText() {},
    measureText() { return { width: 40 }; },
    createLinearGradient() { return noopGrad; }, createRadialGradient() { return noopGrad; }
  };
  const stubR = { engine: eng, getImg() { return null; } };
  H.HordeRenderer.prototype.drawLoot.call(stubR, mockCtx, {
    x: 1300, y: 900, type: "gem", gemKind: "skill", color: "#f97316", rarity: "epic", label: "Kula Ognia T3", age: 1.0, bob: 0.2
  }, 2.0);
  H.HordeRenderer.prototype.drawLoot.call(stubR, mockCtx, {
    x: 1360, y: 900, type: "gem", gemKind: "delivery", color: "#38bdf8", rarity: "rare", label: "Wielostrzał T2", age: 1.0, bob: 0.4
  }, 2.0);
  } finally {
    if (prevLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLocalStorage;
  }
});

test("v0.9.6 Audit Regressions: 0% Crit Keystones, Zero-Waste Spell Abort, Glass God Cap, conflictsWith & Hideout Clamping", () => {
  const SkillTree = require("../scripts/modules/horde_skill_tree.js");
  const SpellMath = require("../scripts/modules/horde_spell_math.js");
  const SpellEntities = require("../scripts/modules/horde_spell_entities.js");

  // Bug #1: 0% Crit Keystones (ks_unyielding_blow & ks_hammer_anvil) must NEVER crit live or in SpellMath
  const eng = new H.HordeEngine({ rng: makeRng(9630) });
  eng.selectStarterWeapon("sword");
  eng.startMap(1, false);
  eng.level = 40;
  eng.skillPoints = 60;
  const alloc1 = eng.allocateSkillPathTo("ks_unyielding_blow");
  assert.equal(alloc1.ok, true, "Must allocate ks_unyielding_blow");
  const stUnyield = eng.getHeroStats();
  assert.equal(stUnyield.critChance, 0, "ks_unyielding_blow must set critChance = 0");
  const target = eng.spawnEnemy("skeleton", "normal", 1400, 900);
  target.hp = target.maxHp = 500000;
  eng.hero.guaranteedCrits = 10;
  for (let i = 0; i < 40; i++) {
    const res = eng.damageEnemy(target, 100, { forceCrit: true, bonusCritChance: 0.99 }, stUnyield);
    assert.equal(res.crit, false, "ks_unyielding_blow must block ALL crits even with forceCrit/guaranteedCrits");
  }
  const sm = SpellMath.computeSpellMath("fireball", 3, [{ gemId: "eff_crit_amp", tier: 4, quality: 0 }], stUnyield, 0, eng);
  assert.equal(sm.avgHit, sm.rawHit, "SpellMath avgHit must equal rawHit (0% effCritChance) under ks_unyielding_blow");

  // Bug #2: tryCastSpellSlot with no target must spend 0 Mana and 0 CD
  const eng2 = new H.HordeEngine({ rng: makeRng(9631) });
  eng2.selectStarterWeapon("staff");
  eng2.startMap(1, false);
  eng2.enemies = [];
  eng2.totems = [];
  eng2.aimState.mode = "auto";
  const fb = { uid: "sk_fb", kind: "skill", gemId: "fireball", tier: 2, quality: 0, equippedChain: 0 };
  eng2.gemStash = [fb];
  eng2.spellSlots[0].unlocked = true;
  eng2.spellSlots[0].skillUid = fb.uid;
  eng2.spellSlots[0].spellId = "fireball";
  eng2.spellSlots[0].supportUids = [null, null, null];
  eng2.spellSlots[0].cd = 0;
  eng2.hero.mana = eng2.hero.maxMana;
  const manaBefore = eng2.hero.mana;
  const okEmpty = eng2.tryCastSpellSlot(eng2.spellSlots[0], eng2.getHeroStats(), null, {});
  assert.equal(okEmpty, false, "Non-heal spell with no target in auto mode must return false");
  assert.equal(eng2.hero.mana, manaBefore, "Aborted spell cast must spend 0 Mana");
  assert.equal(eng2.spellSlots[0].cd, 0, "Aborted spell cast must leave cooldown at 0");

  // Bug #3: ks_glass_god_pact keeps barrier = 0 on heal & reenterThroughPortal
  const eng3 = new H.HordeEngine({ rng: makeRng(9632) });
  eng3.selectStarterWeapon("staff");
  eng3.level = 45;
  eng3.skillPoints = 60;
  const alloc3 = eng3.allocateSkillPathTo("ks_glass_god_pact");
  assert.equal(alloc3.ok, true, "Must allocate ks_glass_god_pact");
  const stGlass = eng3.getHeroStats();
  assert.equal(eng3.getHeroBarrierCap(stGlass, 0.15), 0, "Glass God Pact barrier cap must be 0");
  const hl = { uid: "sk_hl", kind: "skill", gemId: "heal", tier: 5, quality: 0, equippedChain: 0 };
  eng3.gemStash = [hl];
  eng3.spellSlots[0].unlocked = true;
  eng3.spellSlots[0].skillUid = hl.uid;
  eng3.spellSlots[0].spellId = "heal";
  eng3.spellSlots[0].supportUids = [null, null, null];
  eng3.spellSlots[0].cd = 0;
  eng3.hero.mana = eng3.hero.maxMana;
  eng3.hero.barrier = 0;
  eng3.tryCastSpellSlot(eng3.spellSlots[0], stGlass, null, {});
  assert.equal(eng3.hero.barrier, 0, "T5 Heal must NOT grant barrier under ks_glass_god_pact");
  const smHeal = SpellMath.resolveSpellChainStats({ spellId: "heal", skillTier: 5, skillQuality: 0, supports: [] }, stGlass, eng3);
  assert.equal(smHeal.healBarrierCapPct, 0, "SpellMath healBarrierCapPct must be 0 under ks_glass_god_pact");

  // Bug #8: normalizeAllocatedNodes enforces conflictsWith (ks_blood_covenant vs ks_mind_over_matter)
  const engMix = new H.HordeEngine({ rng: makeRng(9634) });
  engMix.selectStarterWeapon("sword");
  engMix.skillPoints = 80;
  assert.equal(engMix.allocateSkillPathTo("ks_blood_covenant").ok, true);
  const momPathRes = SkillTree.findShortestPath(["start"], "ks_mind_over_matter");
  assert.equal(momPathRes.ok, true);
  const dirty = [...engMix.allocatedNodes, ...momPathRes.path];
  const cleaned = SkillTree.normalizeAllocatedNodes(dirty);
  assert.ok(!(cleaned.includes("ks_blood_covenant") && cleaned.includes("ks_mind_over_matter")), "normalizeAllocatedNodes must strip conflicting conflictsWith Keystones");

  // Bug #5 & #6: storm_cyclone reads aimState.cursorWorld & clamps inside HIDEOUT_BOX in Hideout
  const eng4 = new H.HordeEngine({ rng: makeRng(9633) });
  eng4.selectStarterWeapon("staff");
  eng4.enterHideout();
  eng4.aimState.mode = "cursor";
  eng4.aimState.cursorWorld = { x: 1100, y: 400 };
  eng4.stormCyclones = [{
    id: 99, x: 500, y: 400, vx: 0, vy: 0, speed: 300, radius: 120,
    tickTimer: 1, tickInterval: 0.5, dmg: 50, color: "#38bdf8",
    life: 5, maxLife: 5, skillT: 2, absorbed: [], maxAbsorb: 2, delivery: {}, opts: {}
  }];
  SpellEntities.updateAll(eng4, 0.2, eng4.getHeroStats());
  assert.ok(eng4.stormCyclones[0].x > 510, "storm_cyclone must steer toward eng.aimState.cursorWorld");
  assert.ok(eng4.stormCyclones[0].x <= H.HIDEOUT_BOX.maxX, "storm_cyclone in Hideout must clamp inside HIDEOUT_BOX");
});

test("Diablo 3 Continuous Disintegrate Wiązka Supernowy (ks_staff_supernova): continuous ticks, ramp, mana drain, 1.2s Supernova & Hideout dummy + 0 shadowBlur", () => {
  const eng = new H.HordeEngine({ rng: makeRng(9701) });
  eng.selectStarterWeapon("staff");
  eng.level = 30;
  eng.skillPoints = 40;
  const alloc = eng.allocateSkillPathTo("ks_staff_supernova");
  assert.equal(alloc.ok, true, "Must allocate ks_staff_supernova");

  eng.startMap(1, false);
  eng.enemies = [];
  eng.hero.mana = eng.hero.maxMana;
  eng.hero.atkCd = 5.0; // Huge weapon CD — continuous beam MUST tick anyway!
  const target = eng.spawnEnemy("crypt_guard", "normal", eng.hero.x + 220, eng.hero.y);
  target.maxHp = 50000;
  target.hp = 50000;
  target.enteredArena = true;
  const startHp = target.hp;
  const startMana = eng.hero.mana;

  // Step 0.6s (12 frames × 0.05s, since HordeEngine.step clamps dt <= 0.05s) -> expects >=4 ticks (every 0.12s), ramp buildup & continuous mana burn
  for (let i = 0; i < 12; i++) {
    eng.step(0.05);
  }
  assert.ok(eng.hero.supernovaBeam && eng.hero.supernovaBeam.active, "Continuous beam state must stay active while channeling");
  assert.ok((eng.hero.supernovaTickCount || 0) >= 4, `Expected >=4 continuous ticks in 0.6s regardless of atkCd, got ${eng.hero.supernovaTickCount}`);
  assert.ok((eng.hero.supernovaRampTime || 0) >= 0.45, "Beam intensity ramp must build smoothly over time");
  assert.ok(target.hp < startHp, "Continuous beam must deal real damage on ticks");
  assert.ok(eng.hero.mana < startMana, "Continuous beam must drain Mana smoothly");

  // Continue up to 1.35s to verify focal-point Supernova explosion triggers
  let sawNova = false;
  for (let i = 0; i < 18; i++) {
    eng.step(0.05);
    if (eng.particles.some((p) => p.kind === "supernova_core")) sawNova = true;
  }
  assert.equal(sawNova, true, "Continuous Wiązka Supernowej must trigger focal-point Supernova detonation every 1.2s");

  // Hideout training dummy channeling works too
  eng.enterHideout(false);
  assert.equal(eng.hero.supernovaBeam, null, "Entering Hideout must clear stale beam");
  const dummy = eng.hideoutDummies && eng.hideoutDummies[0];
  assert.ok(dummy, "Hideout must have a training dummy");
  eng.hero.x = dummy.x - 180;
  eng.hero.y = dummy.y;
  eng.hero.mana = eng.hero.maxMana;
  const dummyStartHp = dummy.hp;
  for (let i = 0; i < 10; i++) eng.step(0.05);
  assert.ok(eng.hero.supernovaBeam && eng.hero.supernovaBeam.active, "Wiązka Supernowej must channel continuously on Hideout dummy");
  assert.ok(dummy.hp < dummyStartHp || eng.damageWindow.length > 0, "Hideout continuous beam must deal real dummy damage");

  // Renderer smoke check: 0 shadowBlur / 0 filter
  const fakeCtx = {
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
    arc() {}, ellipse() {}, rect() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {},
    translate() {}, rotate() {}, scale() {}, drawImage() {}, setLineDash() {}, fillText() {}, strokeText() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    globalAlpha: 1, globalCompositeOperation: "source-over", shadowBlur: 0, filter: "none"
  };
  const mockRenderer = { getImg: () => null, drawV055Sheet: () => false, drawVfxSheet: () => false };
  H.HordeRenderer.prototype.drawSupernovaChannelBeam.call(mockRenderer, fakeCtx, eng, eng.time);
  assert.equal(fakeCtx.shadowBlur, 0, "drawSupernovaChannelBeam must NEVER use shadowBlur");
  assert.equal(fakeCtx.filter, "none", "drawSupernovaChannelBeam must NEVER use ctx.filter");
});

test("Act II Blueprint Biomes (6-8): non-flat topology clamping, bridge/brazier/prism/clockwork mechanics, asset fallback integrity & 0 shadowBlur render", () => {
  const Act2 = H.HordeAct2Biomes;
  assert.ok(Act2, "HordeAct2Biomes must be exported");
  assert.equal(H.BIOMES.length, 5, "Act I BIOMES length must remain 5 for backward compatibility");
  assert.equal(Act2.ACT2_BIOMES.length, 3, "Must define 3 Act II Blueprint Biomes");

  // Verify every fallback asset in ACT2_BIOMES and ACT2_ASSET_SWAP_LIST exists on disk (0 404s!)
  const rootDir = path.join(__dirname, "..");
  for (const b of Act2.ACT2_BIOMES) {
    assert.ok(fs.existsSync(path.join(rootDir, b.bg)), `Act II biome ${b.id} fallback bg must exist: ${b.bg}`);
    assert.ok(b.boss && fs.existsSync(path.join(rootDir, b.boss.idle)), `Act II biome ${b.id} fallback boss idle must exist: ${b.boss?.idle}`);
    assert.ok(b.boss && fs.existsSync(path.join(rootDir, b.boss.idleSheet)), `Act II biome ${b.id} fallback boss idleSheet must exist: ${b.boss?.idleSheet}`);
    assert.ok(b.isBlueprint === false && b.layoutTag && b.mechanicTag, `Act II biome ${b.id} must be a full map (not blueprint) with layout & mechanic metadata`);
  }
  // Verify full natural 8-map Atlas progression (Maps 1-5 Act I -> 6 Mire -> 7 Frost -> 8 Chancery -> 9 loops back to Throne with higher mLvl!)
  const engSeq = new H.HordeEngine({ rng: makeRng(9701), skipInitialLoad: true });
  assert.equal(engSeq.getBiome(1).id, "throne_of_bones");
  assert.equal(engSeq.getBiome(5).id, "ufo_orbit");
  assert.equal(engSeq.getBiome(6).id, "amber_plague_mire", "Map 6 must natively be Topielisko Zarazy");
  assert.equal(engSeq.getBiome(7).id, "eternal_frost_bastion", "Map 7 must natively be Bastion Wiecznego Szronu");
  assert.equal(engSeq.getBiome(8).id, "golden_chancery_of_time", "Map 8 must natively be Złota Kancelaria Czasu");
  assert.equal(engSeq.getBiome(9).id, "throne_of_bones", "Map 9 must cycle back to Map 1 with stronger monsters");
  assert.equal(engSeq.getBiome(14).id, "amber_plague_mire", "Map 14 must cycle back to Topielisko Zarazy with stronger monsters");
  assert.ok(engSeq.getMapMonsterLevel(9) > engSeq.getMapMonsterLevel(1), "Looped Map 9 must have higher mLvl than Map 1");
  engSeq.selectStarterWeapon("sword");
  engSeq.startMap(6, true);
  assert.equal(engSeq.getBiome().id, "amber_plague_mire", "startMap(6) must activate Topielisko Zarazy without any override");
  assert.equal(engSeq.act2State?.biomeId, "amber_plague_mire");
  for (const entry of Act2.ACT2_ASSET_SWAP_LIST) {
    assert.ok(fs.existsSync(path.join(rootDir, entry.fallbackSrc)), `ACT2_ASSET_SWAP_LIST fallback must exist: ${entry.fallbackSrc}`);
  }

  // 1. BIOM 6: Topielisko Zarazy — 5 Islands + 8 Bridges + Spore Bulbs + Bridge Sprint
  const engMire = new H.HordeEngine({ rng: makeRng(9710) });
  engMire.selectStarterWeapon("sword");
  engMire.setMapBiomeOverride("amber_plague_mire");
  engMire.startMap(1, true);
  assert.equal(engMire.getBiome().id, "amber_plague_mire", "startMap must activate selected Act II biome override");
  assert.ok(engMire.act2State && engMire.act2State.biomeId === "amber_plague_mire", "act2State must initialize for amber_plague_mire");

  // Center island walkable; deep swamp void at (1710, 420) must NOT be walkable and must clamp back onto land
  assert.equal(Act2.isPointWalkable("amber_plague_mire", 1710, 930), true, "Center island must be walkable");
  assert.equal(Act2.isPointWalkable("amber_plague_mire", 1710, 420), false, "Toxic abyss gap between upper islands must NOT be walkable");
  const clampedMire = Act2.constrainToWalkable("amber_plague_mire", 1710, 420, 20);
  assert.equal(Act2.isPointWalkable("amber_plague_mire", clampedMire.x, clampedMire.y, 0), true, "constrainToWalkable must pull abyss point back onto island/bridge");

  // Bridge sprint buff (+10% speed)
  const topBridge = Act2.TOPOLOGIES.amber_plague_mire.bridges[0];
  engMire.hero.x = (topBridge.x1 + topBridge.x2) * 0.5;
  engMire.hero.y = (topBridge.y1 + topBridge.y2) * 0.5;
  assert.equal(Act2.isPointOnBridge("amber_plague_mire", engMire.hero.x, engMire.hero.y), true, "Bridge midpoint must be detected as bridge");
  Act2.update(engMire, 0.05, engMire.getHeroStats());
  const mireMod = Act2.getHeroBiomeModifiers(engMire);
  assert.ok(mireMod.moveSpeedMul > 1.05, "Standing on Mire bridge must grant +10% moveSpeedMul");

  // Spore Bulb detonation damages nearby enemies & applies poison
  const bulb = engMire.act2State.bulbs[0];
  engMire.enemies = [];
  const mireMob = engMire.spawnEnemy("crypt_guard", "normal", bulb.x + 40, bulb.y);
  mireMob.maxHp = 10000; mireMob.hp = 10000; mireMob.enteredArena = true;
  Act2.onHeroAttackArea(engMire, bulb.x, bulb.y, 90, engMire.getHeroStats());
  assert.equal(bulb.active, false, "Hitting Spore Bulb must detonate it");
  assert.ok(mireMob.hp < 10000 && mireMob.poisonStacks >= 1, "Spore Bulb detonation must damage enemy and apply poison");

  // 2. BIOM 7: Bastion Wiecznego Szronu — Glacier Crevasses + Warmth Braziers + Crystal Prisms
  const engFrost = new H.HordeEngine({ rng: makeRng(9711) });
  engFrost.selectStarterWeapon("bow");
  engFrost.setMapBiomeOverride("eternal_frost_bastion");
  engFrost.startMap(1, true);
  assert.equal(engFrost.getBiome().id, "eternal_frost_bastion");
  // Crevasse between West & Central glacier (x=1162, y=930 -> outside ice bridges y=590 & y=1270) is NOT walkable
  assert.equal(Act2.isPointWalkable("eternal_frost_bastion", 1162, 930), false, "Arctic crevasse gap must NOT be walkable");
  assert.equal(Act2.isPointWalkable("eternal_frost_bastion", 1162, 590), true, "Ice bridge over crevasse must be walkable");

  // Standing by lit Warmth Brazier grants +12% crit & +15% manaRegen
  const brazier = engFrost.act2State.braziers[0];
  engFrost.hero.x = brazier.x + 20;
  engFrost.hero.y = brazier.y;
  Act2.update(engFrost, 0.05, engFrost.getHeroStats());
  const frostMod = Act2.getHeroBiomeModifiers(engFrost);
  assert.ok(frostMod.critAdd >= 0.12 && frostMod.manaRegenMul >= 1.15, "Warmth Brazier must grant +12% crit and +15% manaRegen");

  // Crystal Prism refracts player projectile into 2 extra shards (±32°, +15% DMG)
  const prism = engFrost.act2State.prisms[0];
  engFrost.projectiles = [{
    from: "hero", x: prism.x, y: prism.y, vx: 500, vy: 0, dmg: 100, radius: 10, life: 1.5, color: "#67e8f9", hitIds: new Set(), opts: {}
  }];
  engFrost.updateProjectiles(0.016, engFrost.getHeroStats());
  assert.equal(engFrost.projectiles.length, 3, "Crystal Prism must refract 1 player projectile into +2 split shards (3 total)");
  assert.ok(engFrost.projectiles[1].dmg >= 115 && engFrost.projectiles[2].dmg >= 115, "Refracted shards must deal +15% DMG");

  // 3. BIOM 8: Złota Kancelaria Czasu — Clockface Hub/Ring/Spokes + Time Zones + Hourglass Flip
  const engClock = new H.HordeEngine({ rng: makeRng(9712) });
  engClock.selectStarterWeapon("staff");
  engClock.setMapBiomeOverride("golden_chancery_of_time");
  engClock.startMap(1, true);
  assert.equal(engClock.getBiome().id, "golden_chancery_of_time");
  // Diagonal chasm between Hub and Outer Ring (45°, r=460) is NOT walkable; 3 o'clock spoke (0°, r=460) IS walkable
  const diagX = 1710 + Math.cos(Math.PI / 4) * 460;
  const diagY = 930 + Math.sin(Math.PI / 4) * 460 * 0.62;
  assert.equal(Act2.isPointWalkable("golden_chancery_of_time", diagX, diagY), false, "Void gear chasm off spokes must NOT be walkable");
  assert.equal(Act2.isPointWalkable("golden_chancery_of_time", 1710 + 460, 930), true, "3 o'clock brass bridge spoke must be walkable");

  // Trigger Gong Godziny -> spawns Golden Haste (+25% APS & -30% CD) & Obsidian Time-Stop (0.45x enemy proj)
  engClock.act2State.gongTimer = 0.01;
  Act2.update(engClock, 0.05, engClock.getHeroStats());
  const hasteZone = engClock.act2State.zones.find((z) => z.kind === "haste");
  const stopZone = engClock.act2State.zones.find((z) => z.kind === "stop");
  assert.ok(hasteZone && stopZone, "Chancery Gong Godziny must spawn both Golden Haste and Obsidian Time-Stop zones");
  engClock.hero.x = hasteZone.x;
  engClock.hero.y = hasteZone.y;
  Act2.update(engClock, 0.05, engClock.getHeroStats());
  const clockMod = Act2.getHeroBiomeModifiers(engClock);
  assert.ok(clockMod.apsMul >= 1.25 && clockMod.cdrBonus >= 0.30, "Golden Haste Zone must grant +25% APS and +30% CDR");
  const enemyProj = { from: "enemy", x: stopZone.x, y: stopZone.y, vx: 200, vy: 0, life: 2, radius: 10 };
  const spdMul = Act2.onProjectileTick(engClock, enemyProj, 0.05, engClock.getHeroStats());
  assert.equal(spdMul, 0.45, "Obsidian Time-Stop Zone must slow enemy projectiles to 0.45x speed");

  // Hourglass flip reduces active spell & guard cooldowns by 25%
  const hg = engClock.act2State.hourglasses[0];
  engClock.hero.guardCd = 8.0;
  engClock.spellSlots[0].cd = 4.0;
  Act2.onHeroAttackArea(engClock, hg.x, hg.y, 90, engClock.getHeroStats());
  assert.ok(engClock.hero.guardCd <= 6.01 && engClock.spellSlots[0].cd <= 3.01, "Flipping Chancery Hourglass must reduce Guard & Spell cooldowns by 25%");

  // Render smoke test across all 3 Act II Biomes: 0 errors, 0 shadowBlur, 0 ctx.filter
  const fakeCtx = {
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
    arc() {}, ellipse() {}, rect() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {},
    translate() {}, rotate() {}, scale() {}, drawImage() {}, setLineDash() {}, fillText() {}, strokeText() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    globalAlpha: 1, globalCompositeOperation: "source-over", shadowBlur: 0, filter: "none"
  };
  const r = { getImg: () => null, drawV055Sheet: () => false, drawVfxSheet: () => false };
  for (const eInst of [engMire, engFrost, engClock]) {
    eInst.step(0.1);
    Act2.drawFloorTopology(r, fakeCtx, eInst, eInst.time);
    Act2.drawForegroundProps(r, fakeCtx, eInst, eInst.time);
    assert.equal(fakeCtx.shadowBlur, 0, `${eInst.getBiome().id} render must NEVER use shadowBlur`);
    assert.equal(fakeCtx.filter, "none", `${eInst.getBiome().id} render must NEVER use ctx.filter`);
  }
});


test("Map Device paidRarities fix: switching from 5-mod Cursed to Normal and back NEVER charges gold twice", () => {
  const eng = new H.HordeEngine({ rng: makeRng(9801), startInHideout: true });
  eng.selectStarterWeapon("sword");
  const cursedCost = (ContentCatalog.MAP_TIERS_RARITY && ContentCatalog.MAP_TIERS_RARITY.cursed && ContentCatalog.MAP_TIERS_RARITY.cursed.goldCost) || 140;
  eng.gold = cursedCost + 10;

  // Pay once for Cursed (5 mods) -> 10g remaining (not enough to pay a second time!)
  const r1 = eng.rollMapDevice("cursed", true);
  assert.equal(r1.ok, true, "Rolling Cursed with exact cost + 10g must succeed");
  const goldAfterPaid = eng.gold;
  assert.equal(goldAfterPaid, 10, "Paying for Cursed must deduct gold once");
  const paidModIds = eng.activeMapConfig.mods.map((m) => m.id);
  assert.equal(paidModIds.length, 5, "Cursed map must have 5 modifiers");

  // Clicking already active Cursed again must NOT charge gold
  const rDup = eng.rollMapDevice("cursed", true);
  assert.equal(rDup.ok, true);
  assert.equal(rDup.alreadyActive, true, "Clicking active rarity again must be a no-op");
  assert.equal(eng.gold, goldAfterPaid, "Gold must not change when clicking already-active rarity");

  // Switch to Normal (0 mods) -> free, paid Cursed stays cached
  const rNorm = eng.rollMapDevice("normal", true);
  assert.equal(rNorm.ok, true);
  assert.equal(eng.activeMapConfig.rarity, "normal");
  assert.equal(eng.activeMapConfig.mods.length, 0);
  assert.equal(eng.gold, goldAfterPaid, "Switching to Normal must be free");

  // Switch BACK to Cursed even with only 10g left -> restores exact same 5 mods for 0g!
  const rBack = eng.rollMapDevice("cursed", true);
  assert.equal(rBack.ok, true, "Returning to already-paid Cursed rarity must succeed even with low gold");
  assert.equal(rBack.restoredPaid, true, "Must restore cached paid rarity");
  assert.equal(eng.gold, goldAfterPaid, "Returning to already-paid rarity must cost 0 gold");
  assert.deepEqual(
    eng.activeMapConfig.mods.map((m) => m.id),
    paidModIds,
    "Restored Cursed rarity must keep exact same rolled modifiers (no free reroll exploit)"
  );

  // Launching map consumes paidRarities cache so next map requires paying again
  eng.startMap(1, true);
  assert.equal(eng.mapMods.length, 5, "Started map must receive the 5 paid modifiers");
  assert.equal(Object.keys(eng.activeMapConfig.paidRarities || {}).length, 0, "Starting map must consume paidRarities cache");
});

test("Campaign 3-Slot Save System (HordeSaveSlots) + Legacy Migration + Story/Cutscene/Tutorial API (HordeStory)", () => {
  const SaveSlots = H.HordeSaveSlots;
  const Story = H.HordeStory;
  assert.ok(SaveSlots && Story, "HordeSaveSlots and HordeStory must be exported");
  assert.deepEqual(SaveSlots.SLOT_IDS, ["slot_1", "slot_2", "slot_3"]);

  // Mock localStorage in Node
  const mem = new Map();
  const mockLs = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); }
  };
  const prevLs = global.localStorage;
  global.localStorage = mockLs;
  try {
    // 1. Legacy single-save migration into slot_1
    mockLs.setItem(SaveSlots.LEGACY_STORAGE_KEY, JSON.stringify({
      level: 14, gold: 777, highestTier: 4, hasChosenStarter: true, starterWeaponClass: "bow"
    }));
    const migrated = SaveSlots.migrateLegacySaveIfNeeded();
    assert.equal(migrated, true, "Legacy single-slot save must migrate to slot_1");
    const slots0 = SaveSlots.listSlots();
    assert.equal(slots0[0].occupied, true);
    assert.equal(slots0[0].level, 14);
    assert.equal(slots0[0].gold, 777);
    assert.equal(slots0[1].occupied, false);
    assert.equal(slots0[2].occupied, false);

    // 2. Start independent new campaign on slot_2 without touching slot_1
    const eng = new H.HordeEngine({ rng: makeRng(9802), startInHideout: true, skipInitialLoad: true });
    eng.startNewCampaignInSlot("slot_2", "Pościg Barta");
    eng.markCutsceneSeen("intro_piotrek_chase");
    eng.selectStarterWeapon("daggers");
    eng.markDialogSeen("hideout_arrival");
    eng.setMapTutorialDone(true);
    eng.gold = 321;
    eng.save();

    const slots1 = SaveSlots.listSlots();
    assert.equal(slots1[0].gold, 777, "Slot 1 must remain intact after creating Slot 2");
    assert.equal(slots1[1].occupied, true);
    assert.equal(slots1[1].campaignName, "Pościg Barta");
    assert.equal(slots1[1].gold, 321);
    assert.equal(slots1[1].weaponClass, "daggers");

    // 3. Load back slot_1 and slot_2 cleanly
    eng.loadFromSlot("slot_1");
    assert.equal(eng.level, 14);
    assert.equal(eng.gold, 777);
    eng.loadFromSlot("slot_2");
    assert.equal(eng.campaignName, "Pościg Barta");
    assert.equal(eng.gold, 321);
    assert.equal(eng.storyProgress.introWatched, true);
    assert.equal(eng.storyProgress.seenDialogs.hideout_arrival, true);
    assert.equal(eng.storyProgress.mapTutorialDone, true);

    // 4. Story catalog: intro cutscene, top dialogs & 4-step Map Device tutorial
    const intro = Story.getCutscene("intro_piotrek_chase");
    assert.ok(intro && Array.isArray(intro.slides) && intro.slides.length >= 3, "Intro cutscene must have storyboard slides");
    assert.ok(Object.prototype.hasOwnProperty.call(intro, "videoSrc"), "Cutscene must expose videoSrc hook for AI-generated video");
    assert.ok(Story.getDialog("hideout_arrival") && Story.getDialog("throne_of_bones_entry") && Story.getDialog("throne_of_bones_boss") && Story.getDialog("throne_of_bones_cleared"));
    assert.equal(Story.MAP_DEVICE_TUTORIAL_STEPS.length, 4, "Map Device tutorial must have 4 clear steps");

    // 5. Act II modular tile kit structure check
    const Act2 = H.HordeAct2Biomes;
    assert.ok(Act2 && Act2.ACT2_MODULAR_KIT, "Act II modular tile kit must be exported");
    for (const id of ["amber_plague_mire", "eternal_frost_bastion", "golden_chancery_of_time"]) {
      assert.ok(Act2.ACT2_MODULAR_KIT[id].abyssTile && Act2.ACT2_MODULAR_KIT[id].bridgeSegment, `${id} must define modular abyss & rotatable bridge segment`);
    }
  } finally {
    if (prevLs === undefined) delete global.localStorage;
    else global.localStorage = prevLs;
  }
});


test("Audit transitions: inHideout stays true while paused in Hideout, false on Map, starter pick preserves intro only on first pick, and zero duplicate DOM IDs", () => {
  const fs = require("fs");
  const path = require("path");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const idMatches = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  const seen = new Set();
  const dupes = [];
  for (const id of idMatches) {
    if (seen.has(id)) dupes.push(id);
    seen.add(id);
  }
  assert.deepEqual(dupes, [], `index.html must not contain duplicate DOM IDs, found: ${dupes.join(", ")}`);
  // Verify critical browser script load order (horde_act2_biomes MUST load before horde_renderer, horde_app, and horde_game!)
  const idxAct2 = html.indexOf("scripts/modules/horde_act2_biomes.js");
  const idxRend = html.indexOf("scripts/modules/horde_renderer.js");
  const idxApp = html.indexOf("scripts/modules/horde_app.js");
  const idxGame = html.indexOf("scripts/horde_game.js");
  assert.ok(idxAct2 > 0 && idxRend > idxAct2 && idxApp > idxAct2 && idxGame > idxAct2, "index.html must load horde_act2_biomes.js BEFORE horde_renderer.js, horde_app.js, and horde_game.js");

  const eng = new H.HordeEngine({ rng: makeRng(9810), startInHideout: true, skipInitialLoad: true });
  assert.equal(eng.inHideout, true, "Hideout start must set inHideout = true");
  eng.markCutsceneSeen("intro_piotrek_chase");
  eng.hasChosenStarter = false;

  // First starter weapon pick right after intro cutscene keeps introWatched = true
  eng.selectStarterWeapon("bow");
  assert.equal(eng.inHideout, true, "After starter pick in Hideout, inHideout must stay true");
  assert.equal(eng.storyProgress.introWatched, true, "First starter pick must preserve introWatched");

  // Pausing in Hideout (e.g. top dialog / main menu) must keep inHideout = true so renderer draws Hideout, not Map 1!
  eng.state = "paused";
  assert.equal(eng.inHideout, true, "Pausing inside Hideout must preserve inHideout = true");

  // Entering map switches inHideout = false, and pausing on map keeps inHideout = false
  eng.startMap(1, true);
  assert.equal(eng.inHideout, false, "Active map must set inHideout = false");
  eng.state = "paused";
  assert.equal(eng.inHideout, false, "Pausing on active map must keep inHideout = false");

  // Restarting via weapon rack when hasChosenStarter is already true wipes storyProgress cleanly
  eng.markDialogSeen("hideout_arrival");
  eng.selectStarterWeapon("sword");
  assert.equal(Boolean(eng.storyProgress.seenDialogs.hideout_arrival), false, "Full restart via Weapon Rack must reset storyProgress");

  // Full reset (resetNewAdventure(null)) must emit reset_run so UI opens Starter Weapon picker
  let resetRunCount = 0;
  eng.on("reset_run", () => { resetRunCount += 1; });
  eng.resetNewAdventure(null);
  assert.equal(resetRunCount, 1, "resetNewAdventure(null) must emit reset_run");
  assert.equal(eng.hasChosenStarter, false);
});

test("New Graphics Batch (P0 VFX + P1 Act II Modular Kit/Obstacles/Cages + P2 Boruta & Marzanna) wiring & invariants", () => {
  const fs = require("fs");
  const path = require("path");
  const rootDir = path.join(__dirname, "..");
  const Act2 = H.HordeAct2Biomes;
  const Catalog = require("../scripts/content_catalog.js");

  // 1. All 13 ready Act II modular kit PNGs must exist on disk (100% P1!)
  let readyCount = 0;
  for (const [bId, kit] of Object.entries(Act2.ACT2_MODULAR_KIT)) {
    for (const [k, entry] of Object.entries(kit)) {
      if (entry.ready) {
        readyCount++;
        assert.ok(fs.existsSync(path.join(rootDir, entry.src)), `Ready Act II kit PNG missing (${bId}.${k}): ${entry.src}`);
      }
    }
  }
  assert.equal(readyCount, 13, "All 13 Act II modular kit assets (Biomes 6-8 including mire_spore_bulb_sheet) must be ready");

  // 2. Boruta & Marzanna must use their custom 4x1/3x1/3x1 sheets with isPlaceholderArt === false
  const boruta = Act2.getBiomeById("amber_plague_mire").boss;
  const marzanna = Act2.getBiomeById("eternal_frost_bastion").boss;
  for (const boss of [boruta, marzanna]) {
    assert.equal(boss.isPlaceholderArt, false, `${boss.id} must have isPlaceholderArt = false`);
    assert.equal(boss.idleFrames, 4);
    assert.equal(boss.attackFrames, 3);
    assert.equal(boss.specialFrames, 3);
    assert.equal(boss.facesLeft, true);
    for (const p of [boss.idleSheet, boss.attackSheet, boss.specialSheet]) {
      assert.ok(fs.existsSync(path.join(rootDir, p)), `Missing boss sheet PNG for ${boss.id}: ${p}`);
    }
  }

  // 3. Every obstacle in Act II OBSTACLE_TEMPLATES must sit strictly on walkable Act II ground & satisfy clearances
  const ARENA = { minX: 90, maxX: 3330, minY: 380, maxY: 1760 };
  const HERO_START = { x: 1710, y: 1070 };
  for (const bId of ["amber_plague_mire", "eternal_frost_bastion", "golden_chancery_of_time"]) {
    const templates = Catalog.getObstacleTemplatesForBiome(bId);
    assert.ok(templates.length >= 4, `Act II biome ${bId} must have >= 4 dedicated obstacle templates`);
    for (const tmpl of templates) {
      for (let i = 0; i < tmpl.obstacles.length; i++) {
        const a = tmpl.obstacles[i];
        assert.ok(fs.existsSync(path.join(rootDir, a.sprite)), `Missing Act II obstacle sprite: ${a.sprite}`);
        assert.equal(Act2.isPointWalkable(bId, a.x, a.y, 32), true, `Obstacle (${a.x},${a.y}) in ${tmpl.id} must sit on walkable ${bId} ground`);
        assert.ok(a.x - ARENA.minX >= 220 && ARENA.maxX - a.x >= 220 && a.y - ARENA.minY >= 220 && ARENA.maxY - a.y >= 220, `Arena edge margin violated in ${tmpl.id}`);
        assert.ok(Math.hypot(a.x - HERO_START.x, a.y - HERO_START.y) >= 200, `Hero start clearance violated in ${tmpl.id}`);
        for (let j = i + 1; j < tmpl.obstacles.length; j++) {
          const b = tmpl.obstacles[j];
          assert.ok(Math.hypot(a.x - b.x, a.y - b.y) - a.radius - b.radius >= 260, `Inter-obstacle clearance violated in ${tmpl.id}`);
        }
      }
    }
    // Verify spawned arena barrels/crystals land strictly on walkable Act II ground
    const eng = new H.HordeEngine({ rng: makeRng(9900 + bId.length), skipInitialLoad: true });
    eng.selectStarterWeapon("sword");
    eng.setMapBiomeOverride(bId);
    eng.startMap(1, true);
    for (const prop of eng.arenaProps) {
      assert.equal(Act2.isPointWalkable(bId, prop.x, prop.y, 12), true, `Spawned prop ${prop.kind} (${prop.x},${prop.y}) must be walkable in ${bId}`);
    }
  }

  // 4. Verify drawFloorTopology & drawForegroundProps resolve tiles via HordeRenderer's getImg() method (no getImage mismatch!)
  let fetchedSrcs = [];
  const fakeImg = { complete: true, naturalWidth: 512, naturalHeight: 512 };
  const fakeRenderer = {
    getImg(src) { fetchedSrcs.push(src); return fakeImg; }
  };
  const noop = () => {};
  const fakeCtx = {
    save: noop, restore: noop, beginPath: noop, rect: noop, clip: noop, drawImage: noop,
    fillRect: noop, strokeRect: noop, ellipse: noop, arc: noop, fill: noop, stroke: noop,
    translate: noop, rotate: noop, moveTo: noop, lineTo: noop, closePath: noop, fillText: noop,
    createRadialGradient: () => ({ addColorStop: noop })
  };
  for (const bId of ["amber_plague_mire", "eternal_frost_bastion", "golden_chancery_of_time"]) {
    const eng = new H.HordeEngine({ rng: makeRng(9950), skipInitialLoad: true });
    eng.selectStarterWeapon("sword");
    eng.setMapBiomeOverride(bId);
    eng.startMap(1, true);
    fetchedSrcs = [];
    Act2.drawFloorTopology(fakeRenderer, fakeCtx, eng, 1.5);
    Act2.drawForegroundProps(fakeRenderer, fakeCtx, eng, 1.5);
    assert.ok(fetchedSrcs.some((s) => s.includes("img/biomes/act2/")), `Act II renderer must fetch modular PNG tiles via getImg() for ${bId}`);

    // 5. Verify bridge-aware navigation, walkable map events/drops & dedicated Act II Boss signatures
    eng.spawnPhysicalMapEvent("storm_obelisk");
    assert.ok(eng.activeMapEvent.pylons.every((p) => Act2.isPointWalkable(bId, p.x, p.y, 10)), `Storm Obelisk pylons must be walkable in ${bId}`);
    eng.spawnPhysicalMapEvent("twin_shrines");
    assert.ok(eng.activeMapEvent.shrines.every((s) => Act2.isPointWalkable(bId, s.x, s.y, 10)), `Twin Shrines must be walkable in ${bId}`);
    const dropSafe = eng.clampDropPos(1162, 930);
    assert.equal(Act2.isPointWalkable(bId, dropSafe.x, dropSafe.y, 8), true, `clampDropPos must keep loot walkable in ${bId}`);
    eng.spawnMapBoss();
    const boss = eng.enemies.find((e) => e.rarity === "boss");
    assert.ok(boss && Act2.isPointWalkable(bId, boss.x, boss.y, 10), `Boss must spawn on walkable ground in ${bId}`);
    eng.hazardZones = [];
    eng.enemyLasers = [];
    eng.triggerBossSignatureAttack(boss, 0);
    eng.triggerBossSignatureAttack(boss, 1);
    eng.triggerBossSignatureAttack(boss, 2);
    assert.ok(eng.hazardZones.length >= 2, `Act II Boss ${boss.name} must fire dedicated hazard signatures`);
  }
  // Bridge navigation across chasm on Frost Bastion (west plateau -> center plateau must route via bridge mouth y=590 or y=1270)
  const navFrost = Act2.getNavigationTarget("eternal_frost_bastion", 700, 930, 1710, 930);
  assert.equal(navFrost.viaBridge, true, "Cross-chasm navigation in Frost Bastion must route via bridge");
  assert.ok(Math.abs(navFrost.y - 590) < 120 || Math.abs(navFrost.y - 1270) < 120, "Frost Bastion waypoint must aim toward north or south ice bridge");
});

test("v0.9.8 Partia 7 — 5 New 4th Weapon Styles (Drzewko 2.0+ 1 z 4, Arena + Kryjówka, [SPACJA], DPS Report, 0 raw keys, 0 shadowBlur)", () => {
  const TreeData = require("../scripts/modules/horde_skill_tree_data.js");
  const Tree = require("../scripts/modules/horde_skill_tree.js");
  const StylesV2 = require("../scripts/modules/horde_weapon_styles_v2.js");

  // 1. Every weapon exclusiveGroup must now have 4 styles (1 z 4) and mutual exclusion must hold
  const newStyles = [
    { wc: "sword", ksNode: "ks_sword_flicker", ksFlag: "sword_flicker", sibling: "ks_sword_cyclone", group: "style_sword" },
    { wc: "bow", ksNode: "ks_bow_ballista_totems", ksFlag: "bow_ballista_totems", sibling: "ks_bow_ballista", group: "style_bow" },
    { wc: "daggers", ksNode: "ks_daggers_sanguine_tether", ksFlag: "daggers_sanguine_tether", sibling: "ks_daggers_shadow_legion", group: "style_daggers" },
    { wc: "warhammer", ksNode: "ks_hammer_orbital_throw", ksFlag: "hammer_orbital_throw", sibling: "ks_hammer_thunder_wrath", group: "style_warhammer" },
    { wc: "staff", ksNode: "ks_staff_black_hole", ksFlag: "staff_black_hole", sibling: "ks_staff_supernova", group: "style_staff" }
  ];

  for (const cfg of newStyles) {
    const groupNodes = TreeData.SKILL_TREE_LIST.filter((n) => n.exclusiveGroup === cfg.group);
    assert.equal(groupNodes.length, 4, `Weapon group ${cfg.group} must have exactly 4 exclusive styles`);
    const node = TreeData.SKILL_TREE_NODES[cfg.ksNode];
    assert.ok(node && node.type === "keystone" && node.keystoneId === cfg.ksFlag, `Missing keystone ${cfg.ksNode}`);

    // Allocate path to new 4th style, verify mutual exclusion against sibling, combat & DPS report
    const eng = new H.HordeEngine({ rng: makeRng(9870 + cfg.wc.length), skipInitialLoad: true });
    eng.selectStarterWeapon(cfg.wc);
    eng.hero.level = 25;
    eng.skillPoints = 40;
    const baseReport = eng.computeBuildDpsReport();
    const res = Tree.allocatePathTo(eng, cfg.ksNode);
    assert.equal(res.ok, true, `allocatePathTo(${cfg.ksNode}) must succeed: ${res.reason || ""}`);
    const siblingChk = Tree.canAllocateNode(eng.allocatedNodes, cfg.sibling, eng.skillPoints);
    assert.equal(siblingChk.ok, false, `Sibling style ${cfg.sibling} must be blocked by exclusiveGroup ${cfg.group}`);

    const st = eng.getHeroStats();
    assert.equal(Boolean(st.keystones && st.keystones[cfg.ksFlag]), true, `Keystone flag ${cfg.ksFlag} must be active`);
    const styleReport = eng.computeBuildDpsReport();
    assert.ok(styleReport.weapon.dpsSingle > 0 && styleReport.weapon.dpsAoe > 0, `DPS report for ${cfg.ksNode} must be positive`);
    assert.notEqual(styleReport.weapon.dpsAoe, baseReport.weapon.dpsAoe, `Activating ${cfg.ksNode} must change AoE DPS report`);

    // Combat execution on Arena
    eng.startMap(1, true);
    eng.enemies = [
      { id: 901, name: "Test Mob A", x: eng.hero.x + 150, y: eng.hero.y, hp: 5000, maxHp: 5000, radius: 22, size: 96, speed: 60, atk: 5, armor: 0, dmg: 5, rarity: "normal", type: "slime" },
      { id: 902, name: "Test Mob B", x: eng.hero.x + 210, y: eng.hero.y + 30, hp: 5000, maxHp: 5000, radius: 22, size: 96, speed: 60, atk: 5, armor: 0, dmg: 5, rarity: "normal", type: "slime" }
    ];
    for (let k = 0; k < 4; k++) {
      const curSt = eng.getHeroStats();
      StylesV2.tryHandleBasicAttack(eng, eng.enemies[0], curSt);
      for (let s = 0; s < 4; s++) {
        StylesV2.update(eng, 0.08, curSt);
        eng.updateProjectiles(0.08, curSt);
      }
    }
    StylesV2.onGuardOrBurstTriggered(eng, eng.getHeroStats());
    for (let s = 0; s < 6; s++) {
      const curSt = eng.getHeroStats();
      StylesV2.update(eng, 0.1, curSt);
      eng.updateProjectiles(0.1, curSt);
    }
    const totalDealt = (5000 - eng.enemies[0].hp) + (5000 - eng.enemies[1].hp);
    assert.ok(totalDealt > 0, `4th Weapon Style ${cfg.ksNode} must deal combat damage in Arena`);

    // Render safety (0 shadowBlur/filter)
    const noop = () => {};
    let shadowUsed = false;
    const fakeCtx = new Proxy({
      save: noop, restore: noop, translate: noop, rotate: noop, scale: noop,
      drawImage: noop, beginPath: noop, moveTo: noop, lineTo: noop, stroke: noop
    }, {
      set(target, prop, val) {
        if ((prop === "shadowBlur" && Number(val) > 0) || (prop === "filter" && val && val !== "none")) shadowUsed = true;
        target[prop] = val;
        return true;
      }
    });
    const fakeRenderer = { getImg: () => ({ complete: true, naturalWidth: 512, naturalHeight: 128 }) };
    StylesV2.drawForeground(fakeRenderer, fakeCtx, eng, 1.2);
    assert.equal(shadowUsed, false, `StylesV2.drawForeground for ${cfg.ksNode} must NEVER use shadowBlur/filter`);

    // Respec cleanup must clear active runtime arrays on hero
    Tree.respecAll(eng);
    assert.equal((eng.hero.ballistaTurrets || []).length, 0);
    assert.equal((eng.hero.tetherBlades || []).length, 0);
    assert.equal((eng.hero.orbitalHammers || []).length, 0);
    assert.equal((eng.hero.blackHoles || []).length, 0);
  }

  // 2. Verify all new style/Act II damage source keys map to clean Polish labels (0 raw technical keys)
  const engLbl = new H.HordeEngine({ rng: makeRng(9880), skipInitialLoad: true });
  engLbl.selectStarterWeapon("sword");
  const checkSources = [
    "ks_sword_flicker", "style_sword_flicker", "style_sword_flicker_cross",
    "ks_bow_ballista_totems", "style_bow_ballista_turret",
    "ks_daggers_sanguine_tether", "style_dagger_tether_stab", "style_dagger_tether_rip",
    "ks_hammer_orbital_throw", "style_hammer_orbital", "style_hammer_catch_lava",
    "ks_staff_black_hole", "style_staff_black_hole_tick", "style_staff_quantum_collapse", "style_staff_super_collapse",
    "spore_bulb", "mod_spore_bloom", "boss_boruta_bubble_pop"
  ];
  for (const sKey of checkSources) {
    engLbl.recordDamage(100, { source: sKey });
    const origin = engLbl._resolveSourceOrigin(sKey, null);
    assert.ok(!origin.includes("Źródło techniczne:"), `Source ${sKey} must have human Polish origin, got: ${origin}`);
  }
});

test("v0.9.8 Full Act II Content, 3 Multi-Phase Bosses, 6 Boss Uniques, Story/Portraits, DevTools & 100% Disk Asset Integrity", () => {
  const rootDir = path.resolve(__dirname, "..");
  const Act2Content = require("../scripts/modules/horde_act2_content.js");
  const Act2Bosses = require("../scripts/modules/horde_act2_bosses.js");
  const Story = require("../scripts/modules/horde_story.js");
  const DevTools = require("../scripts/modules/horde_devtools.js");

  // 1. 15 Act II enemies, 6 Boss Uniques, 3 Act II Map Mods
  assert.equal(Object.keys(Act2Content.ACT2_ENEMIES).length, 15, "Must define all 15 Act II enemies");
  assert.equal(Act2Content.ACT2_UNIQUES.length, 6, "Must define all 6 Act II Boss Uniques");
  assert.equal(Act2Content.ACT2_MAP_MODS.length, 3, "Must define all 3 Act II Map Mods");
  for (const u of Act2Content.ACT2_UNIQUES) {
    assert.ok(fs.existsSync(path.join(rootDir, u.icon)), `Missing Act II unique icon on disk: ${u.icon}`);
  }
  for (const e of Object.values(Act2Content.ACT2_ENEMIES)) {
    assert.ok(e.sprites && fs.existsSync(path.join(rootDir, e.sprites.sheet)), `Missing Act II enemy sheet on disk: ${e.sprites?.sheet}`);
  }

  // 2. All 3 Multi-Phase Act II Bosses transition Phases 1 -> 2 -> 3 and emit canonical hazardZones / enemy projectiles
  for (const [bId, bossId] of [
    ["amber_plague_mire", "PrinceBoruta"],
    ["eternal_frost_bastion", "MarzannaNorth"],
    ["golden_chancery_of_time", "ArchWatchmakerKronos"]
  ]) {
    const eng = new H.HordeEngine({ rng: makeRng(9910 + bId.length), skipInitialLoad: true });
    eng.selectStarterWeapon("sword");
    eng.setMapBiomeOverride(bId);
    eng.startMap(6, true);
    eng.spawnMapBoss();
    const boss = eng.enemies.find((e) => e.rarity === "boss");
    assert.ok(boss, `Boss must spawn for ${bId}`);
    eng.hazardZones = [];
    eng.projectiles = [];
    boss.hp = Math.round(boss.maxHp * 0.65);
    Act2Bosses.update(eng, boss, 0.25, eng.getHeroStats());
    boss.hp = Math.round(boss.maxHp * 0.30);
    Act2Bosses.update(eng, boss, 0.25, eng.getHeroStats());
    assert.ok(Act2Bosses.getPhase(boss) >= 2, `Boss ${bossId} must advance to Phase >= 2 at low HP (got ${Act2Bosses.getPhase(boss)})`);
    Act2Bosses.executeSignature(eng, boss, 0, eng.getHeroStats());
    Act2Bosses.executeSignature(eng, boss, 1, eng.getHeroStats());
    Act2Bosses.executeSignature(eng, boss, 2, eng.getHeroStats());
    assert.ok(eng.hazardZones.length > 0 || eng.projectiles.some((p) => p.from === "enemy"), `Boss ${bossId} must emit canonical hazardZones or enemy projectiles`);
  }

  // 3. All 8 PNG Portraits & 8 Act II Story Dialogs exist
  const portraitFiles = [
    "portrait_hero.png", "portrait_zdzislaw.png", "portrait_ignis.png", "portrait_piotrek_echo.png",
    "portrait_skeleton_king.png", "portrait_boruta.png", "portrait_marzanna.png", "portrait_kronos.png"
  ];
  for (const pf of portraitFiles) {
    assert.ok(fs.existsSync(path.join(rootDir, "img/portraits", pf)), `Missing portrait PNG: img/portraits/${pf}`);
  }
  for (const dlgId of [
    "act2_intro_after_ufo", "act2_mire_boss", "act2_after_boruta", "act2_frost_boss",
    "act2_after_marzanna", "act2_chancery_entry", "act2_chancery_boss", "act2_epilogue_after_kronos"
  ]) {
    assert.ok(Story.DIALOGS[dlgId] && Story.DIALOGS[dlgId].lines.length >= 2, `Missing Act II dialog: ${dlgId}`);
  }

  // 4. DevTools QA Bridge API smoke check
  assert.equal(typeof DevTools.attach, "function", "HordeDevTools must expose attach");
  const engDev = new H.HordeEngine({ rng: makeRng(9940), skipInitialLoad: true });
  engDev.selectStarterWeapon("bow");
  const devApi = DevTools.attach(engDev);
  const ptsBefore = engDev.skillPoints || 0;
  devApi.grantSkillPoints(20);
  assert.equal(engDev.skillPoints, ptsBefore + 20, "DevTools.grantSkillPoints(20) must add skill points");
  devApi.godMode(true);
  assert.equal(Boolean(engDev.devGodMode || engDev._devGodMode), true, "DevTools.godMode(true) must enable god mode");
  devApi.giveAct2Uniques();
  assert.ok((engDev.backpack || []).length >= 6, "DevTools.giveAct2Uniques() must grant all 6 Act II Uniques into backpack");

  // 5. 100% Disk Asset Integrity check for all P0-P7 PNG paths referenced across v0.9.8 modules + renderer
  const modulesToScan = [
    "scripts/modules/horde_renderer.js",
    "scripts/modules/horde_weapon_styles_v2.js",
    "scripts/modules/horde_act2_content.js",
    "scripts/modules/horde_act2_biomes.js",
    "scripts/modules/horde_act2_bosses.js",
    "scripts/modules/horde_story.js",
    "scripts/modules/horde_skill_tree_ui.js"
  ];
  const imgPathRe = /["'`](img\/[a-zA-Z0-9_./-]+\.png)["'`]/g;
  let checkedImgs = 0;
  for (const relMod of modulesToScan) {
    const src = fs.readFileSync(path.join(rootDir, relMod), "utf8");
    let m;
    while ((m = imgPathRe.exec(src)) !== null) {
      checkedImgs++;
      assert.ok(fs.existsSync(path.join(rootDir, m[1])), `Referenced PNG in ${relMod} missing on disk: ${m[1]}`);
    }
  }
  assert.ok(checkedImgs >= 35, `Expected to verify >= 35 PNG paths across v0.9.8 modules, verified ${checkedImgs}`);

  // 6. Verify 0 active ctx.shadowBlur / ctx.filter calls in all core scripts
  for (const relMod of [
    "scripts/horde_game.js",
    "scripts/modules/horde_renderer.js",
    "scripts/modules/horde_skill_tree_ui.js",
    "scripts/modules/horde_weapon_styles_v2.js",
    "scripts/modules/horde_act2_biomes.js",
    "scripts/modules/horde_act2_bosses.js"
  ]) {
    const lines = fs.readFileSync(path.join(rootDir, relMod), "utf8").split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const codeOnly = lines[i].replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "");
      assert.ok(!/ctx\.(shadowBlur|filter)\s*=/.test(codeOnly), `Forbidden ctx.shadowBlur/ctx.filter in ${relMod}:${i + 1}`);
    }
  }
});

test("94. v0.9.8 Post-Audit Regression: ForgeLord drawEnemyLasers (no isFireLaser ReferenceError), 8-frame slicing, Skill Tree icons & Balance P0 fixes", () => {
  const rootDir = path.join(__dirname, "..");
  const RendererMod = require(path.join(rootDir, "scripts/modules/horde_renderer.js"));
  const Tree = require(path.join(rootDir, "scripts/modules/horde_skill_tree.js"));
  const TreeData = require(path.join(rootDir, "scripts/modules/horde_skill_tree_data.js"));
  const DevTools = require(path.join(rootDir, "scripts/modules/horde_devtools.js"));

  // 1. ForgeLord (Map 4) & UfoLichwaly drawEnemyLasers MUST NOT throw ReferenceError: isFireLaser is not defined (even when hitting obstacle!)
  const eng = new H.HordeEngine({ rng: makeRng(9950), skipInitialLoad: true });
  eng.selectStarterWeapon("sword");
  eng.startMap(4, "normal");
  eng.enemyLasers = [
    { x: 600, y: 600, angle: 0.4, range: 330, width: 24, color: "#fb923c", element: "fire", statusOnHit: "burn", life: 1.5, maxLife: 2.1 },
    { x: 600, y: 600, angle: 2.1, range: 520, width: 22, color: "#38bdf8", element: "lightning", statusOnHit: "shock", life: 1.0, maxLife: 1.5 },
    { x: 600, y: 600, angle: -0.6, range: 520, width: 22, color: "#fbbf24", element: "lightning", statusOnHit: "sunder", life: 1.2, maxLife: 1.65 }
  ];
  eng.raycastObstacles = () => ({ x: 740, y: 650 });
  const noop = () => {};
  const fakeCtx = {
    save: noop, restore: noop, translate: noop, rotate: noop, scale: noop,
    fillRect: noop, drawImage: noop, beginPath: noop, arc: noop, ellipse: noop, stroke: noop, fill: noop,
    createLinearGradient: () => ({ addColorStop: noop }),
    globalAlpha: 1, globalCompositeOperation: "source-over", fillStyle: "#fff", strokeStyle: "#fff", lineWidth: 1
  };
  const fakeRenderer = Object.create(RendererMod.HordeRenderer.prototype);
  fakeRenderer.engine = eng;
  fakeRenderer.getImg = () => ({ complete: true, naturalWidth: 1536, naturalHeight: 128 });
  fakeRenderer.getV070SheetMeta = () => ({ src: "img/vfx/v3/lightning_burst_sheet.png", cols: 6 });
  fakeRenderer.drawV055Sheet = noop;
  assert.doesNotThrow(() => {
    fakeRenderer.drawEnemyLasers(fakeCtx, eng, 1.25);
  }, "drawEnemyLasers must render ForgeLord fire lasers & obstacle hits without ReferenceError");

  // 2. Verify bidirectional conflictsWith P0 balance fixes (no 0-DPS Blood Covenant soft-locks or Tank+Glass bypass)
  const nodes = TreeData.SKILL_TREE_NODES;
  assert.ok((nodes.ks_blood_covenant.conflictsWith || []).includes("ks_bow_ballista_totems"), "ks_blood_covenant must conflict with ks_bow_ballista_totems");
  assert.ok((nodes.ks_bow_ballista_totems.conflictsWith || []).includes("ks_blood_covenant"), "ks_bow_ballista_totems must conflict with ks_blood_covenant");
  assert.ok((nodes.ks_glass_god_pact.conflictsWith || []).includes("ks_iron_fortress"), "ks_glass_god_pact must conflict with ks_iron_fortress");
  assert.ok((nodes.ks_glass_god_pact.conflictsWith || []).includes("ks_hammer_anvil"), "ks_glass_god_pact must conflict with ks_hammer_anvil");

  eng.skillPoints = 50;
  eng.allocatedNodes = ["start"];
  const r1 = Tree.allocatePathTo(eng, "ks_bow_ballista_totems");
  assert.equal(r1.ok, true, "Allocating ks_bow_ballista_totems with 50 SP must succeed");
  const rConflict = Tree.allocatePathTo(eng, "ks_blood_covenant");
  assert.equal(rConflict.ok, false, "Allocating ks_blood_covenant with ks_bow_ballista_totems must be blocked");

  // 3. Verify 8-frame sheet slicing fixes & Skill Tree ICON_SPRITE_POS fix
  const wv2Src = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_weapon_styles_v2.js"), "utf8");
  assert.ok(/staff_singularity_loop_sheet\.png",\s*8/.test(wv2Src), "staff_singularity_loop_sheet.png must be sliced with 8 cols");
  const rendSrc = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_renderer.js"), "utf8");
  assert.ok(/levelup_pillar_sheet\.png",\s*8/.test(rendSrc), "levelup_pillar_sheet.png must be sliced with 8 cols");
  assert.ok(/sky_legendary_strike_sheet\.png",\s*8/.test(rendSrc), "sky_legendary_strike_sheet.png must be sliced with 8 cols");
  const stUiSrc = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_skill_tree_ui.js"), "utf8");
  assert.ok(/bow:\s*\[\s*2\s*,\s*0\s*\]/.test(stUiSrc), "Skill Tree bow icon must map to [2, 0]");
  assert.ok(/staff:\s*\[\s*5\s*,\s*0\s*\]/.test(stUiSrc), "Skill Tree staff icon must map to [5, 0]");

  // 4. Verify regeneration prompts doc exists
  assert.ok(fs.existsSync(path.join(rootDir, "docs/ASSET_REGENERATION_PROMPTS.md")), "docs/ASSET_REGENERATION_PROMPTS.md must exist");
  assert.equal(typeof DevTools.attach, "function");
});

test("95. v0.9.8+ Regenerated RGBA Assets & Unique Icons: 0 duplicate spell/rune/unique icons, 8x4 Skill Tree, 8x1 Arrow Rain, Plasma Laser & UFO Sheets", () => {
  const rootDir = path.resolve(__dirname, "..");
  const Catalog = require("../scripts/content_catalog.js");

  // 1. All 14 active SPELLS must have unique icons on disk
  const spellIcons = new Set();
  for (const sp of Object.values(H.SPELLS)) {
    assert.ok(fs.existsSync(path.join(rootDir, sp.icon)), `Missing spell icon on disk: ${sp.icon}`);
    assert.ok(!spellIcons.has(sp.icon), `Duplicate spell icon detected on ${sp.id}: ${sp.icon}`);
    spellIcons.add(sp.icon);
  }
  assert.equal(spellIcons.size, 14, "All 14 spells must have distinct icons");

  // 2. All 39 support RUNES must have unique icons on disk (+ master 8x5 support_gems_sheet.png)
  assert.ok(fs.existsSync(path.join(rootDir, "img/icons/gems/support_gems_sheet.png")));
  const runeIcons = new Set();
  for (const r of Object.values(H.RUNES)) {
    assert.ok(fs.existsSync(path.join(rootDir, r.icon)), `Missing rune icon on disk: ${r.icon}`);
    assert.ok(!runeIcons.has(r.icon), `Duplicate rune icon detected on ${r.id}: ${r.icon}`);
    runeIcons.add(r.icon);
  }
  assert.equal(runeIcons.size, Object.keys(H.RUNES).length, "All support runes must have distinct icons");

  // 3. All 17 Uniques (11 Act I + 6 Act II) must have unique icons on disk
  const uniqIcons = new Set();
  for (const u of Catalog.getAllUniques()) {
    assert.ok(fs.existsSync(path.join(rootDir, u.icon)), `Missing unique icon on disk: ${u.icon}`);
    assert.ok(!uniqIcons.has(u.icon), `Duplicate unique icon detected on ${u.id}: ${u.icon}`);
    uniqIcons.add(u.icon);
  }
  assert.equal(uniqIcons.size, 17, "All 17 Uniques must have distinct icons");

  // 4. Verify key new & upgraded assets + code wiring (speedpot, 8x4 skill tree, 8x1 arrow rain, plasma laser, map mods extra emblems)
  for (const rel of [
    "img/icons/potions/speedpot.png",
    "img/ui/v3/skill_tree_icons_sheet.png",
    "img/ui/v3/skill_tree_icons_row4.png",
    "img/ui/v3/map_mods_extra_emblems_sheet.png",
    "img/vfx/v3/enemy_plasma_laser_sheet.png",
    "img/vfx/v3/bow_arrow_rain_sheet.png",
    "img/vfx/v3/hero_guard_parry_dome_sheet.png",
    "img/enemies/sheets/boss_ufo_lichwaly_idle_sheet.png",
    "img/enemies/sheets/boss_ufo_lichwaly_attack_sheet.png"
  ]) {
    assert.ok(fs.existsSync(path.join(rootDir, rel)), `Missing upgraded RGBA asset on disk: ${rel}`);
  }
  const indexHtml = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  assert.ok(indexHtml.includes("img/icons/potions/speedpot.png"), "index.html must use speedpot.png for [Q] potion");
  const rendSrc = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_renderer.js"), "utf8");
  assert.ok(/bow_arrow_rain_sheet\.png",\s*8/.test(rendSrc), "bow_arrow_rain_sheet.png must be sliced with 8 cols");
  assert.ok(rendSrc.includes("enemy_plasma_laser_sheet.png"), "drawEnemyLasers must use enemy_plasma_laser_sheet.png");
  const stUiSrc = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_skill_tree_ui.js"), "utf8");
  assert.ok(stUiSrc.includes("naturalHeight / 4") && stUiSrc.includes("800% 400%"), "Skill Tree UI must slice 8x4 icon sheet");
  const appSrc = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_app.js"), "utf8");
  assert.ok(appSrc.includes("map_mods_extra_emblems_sheet.png"), "HordeApp must render 4 extra Act I map mod emblems");
});

test("96. v0.9.8 Hotfix: Act II Pre-Boss Dialogs (Maps 6-8) never freeze engine & Hideout Map Device pedestal sprite renders", () => {
  const rootDir = path.resolve(__dirname, "..");
  const StoryUI = require("../scripts/modules/horde_story_ui.js");

  // 1. Maps 6, 7, 8 spawnMapBoss() must emit 'boss_spawned' EXACTLY ONCE
  for (const tier of [6, 7, 8]) {
    const eng = new H.HordeEngine({ rng: makeRng(9600 + tier) });
    eng.selectStarterWeapon("sword");
    eng.startMap(tier, false);
    let emitCount = 0;
    let lastPayload = null;
    eng.on("boss_spawned", (ev) => {
      emitCount += 1;
      lastPayload = ev;
    });
    eng.spawnMapBoss();
    assert.equal(emitCount, 1, `Map ${tier} spawnMapBoss() must emit 'boss_spawned' exactly once (got ${emitCount})`);
    assert.ok(lastPayload && lastPayload.tier === tier && lastPayload.boss && lastPayload.entity, `Map ${tier} boss_spawned payload must contain tier, boss, and entity`);
  }

  // 2. StoryUI.playDialog / triggerStoryDialogOnce must NEVER lock engine in 'paused' even if called twice before closing
  const prevDoc = global.document;
  try {
    const fakeLayer = {
      id: "story-dialog-overlay",
      className: "story-dialog-overlay hidden",
      innerHTML: "",
      classList: {
        _set: new Set(["hidden"]),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); }
      },
      querySelector() { return null; }
    };
    global.document = {
      querySelector(sel) { return sel === "#story-dialog-overlay" ? fakeLayer : null; },
      createElement() { return fakeLayer; },
      body: { appendChild() {} }
    };

    for (const dialogId of ["act2_mire_boss", "act2_frost_boss", "act2_chancery_boss"]) {
      const eng = new H.HordeEngine({ rng: makeRng(9650) });
      eng.selectStarterWeapon("sword");
      eng.state = "running";
      const mockApp = { engine: eng, openModal: null, updateHud() {} };

      const opened1 = StoryUI.triggerStoryDialogOnce(mockApp, dialogId);
      assert.equal(opened1, true, `${dialogId} should open on first trigger`);
      assert.equal(eng.state, "paused", `${dialogId} should pause engine while open`);

      // Simulate accidental duplicate trigger while already open
      StoryUI.triggerStoryDialogOnce(mockApp, dialogId);
      StoryUI.playDialog(mockApp, dialogId);
      assert.equal(StoryUI.state.activeDialog.prevEngineState, "running", `${dialogId} must preserve prevEngineState='running'`);

      StoryUI.finishDialog(mockApp);
      assert.equal(eng.state, "running", `${dialogId} MUST unfreeze engine back to 'running' after closing!`);
      assert.equal(StoryUI.state.activeDialog, null);
    }
  } finally {
    if (typeof prevDoc === "undefined") delete global.document;
    else global.document = prevDoc;
  }

  // 3. Hideout Map Device pedestal sprite must exist on disk, be configured, and NOT skipped in drawHideout
  assert.equal(H.HIDEOUT_STATION_POS.map_device.sprite, "img/props/v3/map_device_pedestal_sheet.png");
  assert.ok(fs.existsSync(path.join(rootDir, "img/props/v3/map_device_pedestal_sheet.png")));
  const rendSrc = fs.readFileSync(path.join(rootDir, "scripts/modules/horde_renderer.js"), "utf8");
  assert.ok(!/if\s*\(\s*s\.id\s*===\s*"map_device"\s*\)\s*continue/.test(rendSrc), "drawHideout must NOT skip rendering map_device pedestal");
});
