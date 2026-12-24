#!/usr/bin/env node
"use strict";

/* ============================================================================
 * Balance Simulator for Horda Podziemi v0.7.0
 * ("Wielki Rebalans, Taktyczne Areny 3x, 25 Ról Mobów i Atlas 11+")
 * Author: ROLA E (QA Playtester, Balance Simulator & Audio-Visual Critic)
 *
 * Run via: node tests/balance_sim.cjs
 * (Intentionally NOT *.test.cjs so `npm test` stays instant.)
 * ============================================================================ */

const H = require("../scripts/horde_game.js");

const SEEDS = [1011, 2022, 3033];
const DT = 1 / 30;
const MAX_SIM_SEC = 540; // 9 minutes cap to distinguish slow clears from stalls

function makeRng(seed = 1234) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// Mirrors HordeApp.getEffectiveStats power formula
function itemPower(it, preferSpell = false) {
  if (!it) return 0;
  const upMul = 1 + (it.upgrade || 0) * 0.14;
  const atk = Math.round((it.atk || 0) * upMul);
  const spell = Math.round((it.spell || 0) * upMul);
  const hp = Math.round((it.hp || 0) * upMul);
  const armor = Math.round((it.armor || 0) * (1 + (it.upgrade || 0) * 0.06));
  const crit = it.crit || 0;
  const leech = it.leech || 0;
  const movePct = it.movePct || 0;
  const cdrPct = it.cdrPct || 0;
  const atkW = preferSpell ? 1.0 : 2.3;
  const spellW = preferSpell ? 2.9 : 1.9;
  const traitBonus = (it.trait ? 8 : 0) + (it.secondTrait ? 8 : 0) + (it.power ? 16 : 0);
  const uniqueBonus = it.isUnique ? 22 : 0;
  return atk * atkW + spell * spellW + hp * 0.55 + armor * 3.0 + crit * 2.4 + leech * 4.0 + movePct * 2.2 + cdrPct * 2.6 + traitBonus + uniqueBonus;
}

// Equips best gear into ALL 8 slots (weapon, shield, helmet, armor, boots, amulet, ring, ring2) via equipItemById
function autoEquipBest(eng, lockWeaponClass = null) {
  const preferSpell = (eng.equipment.weapon?.weaponClass === "staff") || lockWeaponClass === "staff";
  const ids = eng.backpack.map((x) => x.id);
  for (const id of ids) {
    const it = eng.backpack.find((x) => x.id === id);
    if (!it || (it.reqLevel || 1) > eng.level) continue;
    if (it.slot === "weapon" && lockWeaponClass && it.weaponClass !== lockWeaponClass) continue;
    if (it.slot === "shield" && typeof eng.canEquipOffhand === "function") {
      const wCls = eng.equipment.weapon?.weaponClass || "sword";
      if (!eng.canEquipOffhand(wCls, it)) continue;
    }

    if (it.slot === "ring") {
      const r1 = eng.equipment.ring;
      const r2 = eng.equipment.ring2;
      if (!r1) {
        eng.equipItemById(it.id, "ring");
      } else if (!r2) {
        eng.equipItemById(it.id, "ring2");
      } else {
        const p1 = itemPower(r1, preferSpell);
        const p2 = itemPower(r2, preferSpell);
        const targetSlot = p1 <= p2 ? "ring" : "ring2";
        const targetPow = Math.min(p1, p2);
        if (itemPower(it, preferSpell) > targetPow + 0.5) {
          eng.equipItemById(it.id, targetSlot);
        }
      }
      continue;
    }

    const eq = eng.equipment[it.slot];
    if (!eq || itemPower(it, preferSpell) > itemPower(eq, preferSpell) + 0.5) {
      eng.equipItemById(it.id, it.slot);
    }
  }
}

const GEM_PREF = {
  skill: ["meteor_rain", "orbit_blades", "spark", "fireball", "arcane_nova", "splash", "blood_magic", "light_beam", "poison_orb", "heal"],
  trigger: ["trig_overcharge", "trig_crit_reset", "trig_atk_cdr", "trig_kill_cdr", "trig_move_cdr", "trig_hit_proc"],
  delivery: ["del_chain", "del_nova", "del_multi", "del_pierce", "del_orbit", "del_single"],
  effect: ["eff_ice_boom", "eff_blood_boom", "eff_leech", "eff_shield", "eff_burn_spread", "eff_shock", "eff_poison_cloud", "eff_gold", "eff_none"]
};

function gemScore(g) {
  if (!g) return -1;
  const list = GEM_PREF[g.kind] || [];
  const idx = list.indexOf(g.gemId);
  const pref = idx >= 0 ? (list.length - idx) : 1;
  return (g.tier || 1) * 100 + pref;
}

// v0.7.0 True PoE Gem Stash Manager: fuses duplicate gems up to T5 and sockets into Skill + 3 universal Support sockets
function autoManageGems(eng, allowFusion = true) {
  if (!eng.gemStash || eng.gemStash.length === 0) return;
  const maxGemTier = H.MAX_GEM_TIER || 5;

  if (allowFusion) {
    let fused = true;
    let guard = 0;
    while (fused && guard < 24) {
      fused = false;
      guard++;
      const ordered = [...eng.gemStash].sort((a, b) => {
        const eqA = a.equippedChain !== null && a.equippedChain !== undefined ? 0 : 1;
        const eqB = b.equippedChain !== null && b.equippedChain !== undefined ? 0 : 1;
        return eqA - eqB;
      });
      for (const g of ordered) {
        if ((g.tier || 1) >= maxGemTier) continue;
        const hasMate = eng.gemStash.some(
          (m) => m.uid !== g.uid && m.kind === g.kind && m.gemId === g.gemId && m.tier === g.tier && m.equippedChain === null
        );
        if (hasMate) {
          const res = eng.fuseDuplicateGems(g.uid);
          if (res && res.ok) {
            fused = true;
            break;
          }
        }
      }
    }
  }

  // 1. Socket best Skill Gems into unlocked chains
  for (let c = 0; c < eng.spellSlots.length; c++) {
    const slot = eng.spellSlots[c];
    if (!slot.unlocked) continue;
    const curGem = slot.skillUid ? eng.getGemByUid(slot.skillUid) : null;
    const curScore = gemScore(curGem);
    const bestSkill = eng.gemStash
      .filter((g) => g.kind === "skill" && (g.equippedChain === null || g.equippedChain === undefined))
      .sort((a, b) => gemScore(b) - gemScore(a))[0];
    if (bestSkill && (!curGem || gemScore(bestSkill) > curScore + 50)) {
      eng.socketGemUid(c, "skill", bestSkill.uid);
    }
  }

  // 2. Socket best free Support Gems into 3 universal support sockets of chains that have a Skill Gem
  for (let c = 0; c < eng.spellSlots.length; c++) {
    const slot = eng.spellSlots[c];
    if (!slot.unlocked || !slot.skillUid) continue;
    const supUids = Array.isArray(slot.supportUids) ? slot.supportUids : [null, null, null];
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const curGem = supUids[sIdx] ? eng.getGemByUid(supUids[sIdx]) : null;
      const curScore = gemScore(curGem);
      const bestSup = eng.gemStash
        .filter((g) => g.kind !== "skill" && (g.equippedChain === null || g.equippedChain === undefined))
        .sort((a, b) => gemScore(b) - gemScore(a))[0];
      if (bestSup && (!curGem || gemScore(bestSup) > curScore + 50)) {
        eng.socketGemUid(c, sIdx, bestSup.uid);
      }
    }
  }
}

function pickLevelUpCard(eng, profile) {
  const cards = eng.pendingLevelUp.cards;
  if (profile === "afk") return cards[0].id;

  const isStaff = eng.equipment.weapon?.weaponClass === "staff";
  const pref = (profile === "good" || profile === "pro")
    ? (isStaff
      ? ["up_spell", "up_cdr", "up_hp", "up_leech", "up_crit", "up_speed", "up_atk"]
      : ["up_atk", "up_hp", "up_crit", "up_leech", "up_cdr", "up_speed", "up_spell"])
    : (profile === "active"
      ? ["up_atk", "up_hp", "up_spell", "up_leech", "up_crit", "up_cdr", "up_speed"]
      : ["up_atk", "up_hp", "up_spell", "up_speed", "up_crit", "up_leech", "up_cdr"]);

  for (const id of pref) {
    const found = cards.find((c) => c.id === id);
    if (found) return found.id;
  }
  return cards[0].id;
}

// 6 Distinct Player Profiles for Matrix Calibration:
// 1. afk     - Zero WASD, zero flasks/guard, zero gear/gem upgrades (must die fast!)
// 2. passive - Zero WASD dodging, drinks Life Flask & equips gear/gems (tests movement requirement)
// 3. casual  - Basic WASD toward mobs + Life Flask + equips/sockets, NO telegraph dodge / NO Guard / NO Speed Flask
// 4. active  - Active WASD + dodges red hazards & bombers + Life Flask + basic Guard + equips/sockets
// 5. good    - Skilled ARPG player: full dodging, kiting, Guard, Life+Speed Flasks, full gear/gem optimization + fusion
// 6. pro     - Veteran PoE player: optimal kiting, active loot clicking, tight Guard/Flask timing, full gem fusion
function driveBot(eng, profile, lockWeaponClass) {
  eng.keys = {};
  if (profile === "afk") return;

  const hero = eng.hero;
  const st = eng.getHeroStats();

  // ---- PASSIVE (Stands still, only uses Life Flask) ----
  if (profile === "passive") {
    if (hero.hp < hero.maxHp * 0.50 && hero.lifeFlask >= 50) {
      eng.useLifeFlask();
    }
    return;
  }

  // ---- CASUAL (Walks toward enemies on WASD, drinks Life Flask, ignores hazards/guard) ----
  if (profile === "casual") {
    const target = eng.pickTarget();
    if (target) {
      const desiredDist = st.isRanged ? 225 : Math.max(70, st.reach * 0.65);
      const dx = target.x - hero.x;
      const dy = target.y - hero.y;
      const d = Math.hypot(dx, dy);
      if (d > desiredDist) {
        if (dx > 22) eng.keys.KeyD = true;
        else if (dx < -22) eng.keys.KeyA = true;
        if (dy > 18) eng.keys.KeyS = true;
        else if (dy < -18) eng.keys.KeyW = true;
      }
    }
    if (hero.hp < hero.maxHp * 0.45 && hero.lifeFlask >= 50) {
      eng.useLifeFlask();
    }
    return;
  }

  // ---- ACTIVE / GOOD / PRO ----
  const isPro = profile === "pro";
  const isGoodOrPro = profile === "good" || isPro;

  // Pro player clicks high-value drops immediately (gems / rare+ gear) instead of waiting 5s auto-scoop
  if (isPro && eng.lootDrops.length > 0) {
    for (const d of eng.lootDrops) {
      if (d.kind === "rune" || (d.kind === "item" && d.rarityKey !== "common")) {
        eng.handleArenaClick(d.x, d.y);
        break;
      }
    }
  }

  let dodgeX = 0;
  let dodgeY = 0;
  let imminentDanger = false;

  // 1. Dodge red hazard zones (Boss slams, Golem slams, Volatile deaths)
  const arenaMidX = (H.ARENA_BOX.minX + H.ARENA_BOX.maxX) * 0.5;
  const arenaMidY = (H.ARENA_BOX.minY + H.ARENA_BOX.maxY) * 0.5;
  for (const hz of eng.hazardZones) {
    const d = dist(hero.x, hero.y, hz.x, hz.y);
    const padR = isPro ? 50 : 40;
    if (d < hz.radius + padR) {
      const inv = 1 / Math.max(1, d);
      const dirX = d > 1 ? (hero.x - hz.x) * inv : (hero.x > arenaMidX ? -1 : 1);
      const dirY = d > 1 ? (hero.y - hz.y) * inv : (hero.y > arenaMidY ? -1 : 1);
      dodgeX += dirX * 2.5;
      dodgeY += dirY * 2.5;
      if (hz.charge / hz.duration > 0.65 && d < hz.radius + 16) imminentDanger = true;
    }
  }

  // 2. Dodge Volatile Bomber fuse rings, Charger/Roller corridors, and Orbital Drone sweeping lasers
  for (const e of eng.enemies) {
    if ((e.fuseTimer || 0) > 0) {
      const rad = (e.behavior && e.behavior.detonateRadius) || 125;
      const d = dist(hero.x, hero.y, e.x, e.y);
      if (d < rad + 45) {
        const inv = 1 / Math.max(1, d);
        dodgeX += (hero.x - e.x) * inv * 2.6;
        dodgeY += (hero.y - e.y) * inv * 2.6;
        if (e.fuseTimer < 0.24 && d < rad + 16) imminentDanger = true;
      }
    }
    if (isGoodOrPro && ((e.chargeTelegraph || 0) > 0 || (e.chargeTimer || 0) > 0 || (e.rollTimer || 0) > 0)) {
      const vx = (e.rollTimer > 0 ? e.rollDirX : e.chargeDirX) || 1;
      const vy = (e.rollTimer > 0 ? e.rollDirY : e.chargeDirY) || 0;
      const rx = hero.x - e.x;
      const ry = hero.y - e.y;
      const proj = rx * vx + ry * vy;
      if (proj > -20 && proj < 280) {
        const perp = rx * (-vy) + ry * vx;
        if (Math.abs(perp) < 70) {
          const sign = perp >= 0 ? 1 : -1;
          dodgeX += (-vy) * sign * 2.2;
          dodgeY += vx * sign * 2.2;
          if (((e.chargeTimer || 0) > 0 || (e.rollTimer || 0) > 0) && dist(hero.x, hero.y, e.x, e.y) < 105) imminentDanger = true;
        }
      }
    }
  }
  for (const lz of (eng.enemyLasers || [])) {
    const vx = Math.cos(lz.angle || 0);
    const vy = Math.sin(lz.angle || 0);
    const rx = hero.x - lz.x;
    const ry = hero.y - lz.y;
    const proj = rx * vx + ry * vy;
    if (proj > 0 && proj < (lz.range || 520)) {
      const perp = rx * (-vy) + ry * vx;
      if (Math.abs(perp) < 70) {
        const sign = perp >= 0 ? 1 : -1;
        dodgeX += (-vy) * sign * 2.4;
        dodgeY += vx * sign * 2.4;
        imminentDanger = true;
      }
    }
  }

  // 3. Jarvan Cage awareness: if trapped inside an active/telegraphed cage, head out through its 75-deg exit gate
  let cageEscape = false;
  for (const cage of (eng.activeCages || [])) {
    if (dist(hero.x, hero.y, cage.x, cage.y) < (cage.radius || 165) + 12) {
      const gx = cage.x + Math.cos(cage.exitAngle || 0) * ((cage.radius || 165) + 60);
      const gy = cage.y + Math.sin(cage.exitAngle || 0) * ((cage.radius || 165) + 60);
      const d = dist(hero.x, hero.y, gx, gy);
      if (d > 10) {
        dodgeX += ((gx - hero.x) / d) * 3.0;
        dodgeY += ((gy - hero.y) / d) * 3.0;
        cageEscape = true;
      }
    }
  }

  // Keep dodge inside arena interior and steer around hard obstacles
  if (hero.x < H.ARENA_BOX.minX + 55) dodgeX += 1.2;
  if (hero.x > H.ARENA_BOX.maxX - 55) dodgeX -= 1.2;
  if (hero.y < H.ARENA_BOX.minY + 35) dodgeY += 1.2;
  if (hero.y > H.ARENA_BOX.maxY - 35) dodgeY -= 1.2;
  for (const pr of (eng.arenaProps || [])) {
    if (!pr || !pr.active || !pr.isObstacle) continue;
    const d = dist(hero.x, hero.y, pr.x, pr.y);
    const avoidR = (pr.radius || 52) + 46;
    if (d < avoidR && d > 0.1) {
      const nx = (hero.x - pr.x) / d;
      const ny = (hero.y - pr.y) / d;
      dodgeX += nx * 1.4 - ny * 0.6;
      dodgeY += ny * 1.4 + nx * 0.6;
    }
  }

  const hasActiveDanger = cageEscape
    || eng.hazardZones.length > 0
    || (eng.enemyLasers || []).length > 0
    || eng.enemies.some((e) => e.fuseTimer > 0 || (isGoodOrPro && (e.chargeTelegraph > 0 || e.chargeTimer > 0 || e.rollTimer > 0)));

  if (Math.hypot(dodgeX, dodgeY) > 0.35 && hasActiveDanger) {
    if (dodgeX > 0.2) eng.keys.KeyD = true;
    else if (dodgeX < -0.2) eng.keys.KeyA = true;
    if (dodgeY > 0.2) eng.keys.KeyS = true;
    else if (dodgeY < -0.2) eng.keys.KeyW = true;
  } else {
    const target = eng.pickTarget();
    let closeEnemies = 0;
    let pushX = 0;
    let pushY = 0;
    const kiteRad = isPro ? 165 : 145;
    for (const e of eng.enemies) {
      const d = dist(hero.x, hero.y, e.x, e.y);
      if (d < kiteRad) {
        closeEnemies++;
        const inv = 1 / Math.max(1, d);
        pushX += (hero.x - e.x) * inv;
        pushY += (hero.y - e.y) * inv;
      }
    }

    const shouldRangedKite = st.isRanged && closeEnemies > 0 && (isGoodOrPro || closeEnemies >= 2);
    const shouldMeleeKite = !st.isRanged && (
      (isPro && closeEnemies >= 5 && hero.hp < hero.maxHp * 0.72)
      || (isGoodOrPro && closeEnemies >= 6 && hero.hp < hero.maxHp * 0.65)
      || (profile === "active" && closeEnemies >= 8 && hero.hp < hero.maxHp * 0.50)
    );

    if (shouldRangedKite || shouldMeleeKite) {
      if (hero.x < H.ARENA_BOX.minX + 90) pushX += 2.0;
      if (hero.x > H.ARENA_BOX.maxX - 90) pushX -= 2.0;
      if (hero.y < H.ARENA_BOX.minY + 45) pushY += 2.0;
      if (hero.y > H.ARENA_BOX.maxY - 45) pushY -= 2.0;
      for (const pr of (eng.arenaProps || [])) {
        if (!pr || !pr.active || !pr.isObstacle) continue;
        const d = dist(hero.x, hero.y, pr.x, pr.y);
        if (d < (pr.radius || 52) + 52 && d > 0.1) {
          pushX += ((hero.x - pr.x) / d) * 1.6;
          pushY += ((hero.y - pr.y) / d) * 1.6;
        }
      }
      if (pushX > 0.25) eng.keys.KeyD = true;
      else if (pushX < -0.25) eng.keys.KeyA = true;
      if (pushY > 0.25) eng.keys.KeyS = true;
      else if (pushY < -0.25) eng.keys.KeyW = true;
    } else if (target) {
      const desired = st.isRanged ? (isPro ? 350 : 310) : Math.max(72, st.reach * 0.68);
      let dx = target.x - hero.x;
      let dy = target.y - hero.y;
      const d = Math.hypot(dx, dy);
      if (d > desired) {
        for (const pr of (eng.arenaProps || [])) {
          if (!pr || !pr.active || !pr.isObstacle) continue;
          const dp = dist(hero.x, hero.y, pr.x, pr.y);
          if (dp < (pr.radius || 52) + 46 && dp > 0.1) {
            dx += ((hero.x - pr.x) / dp) * 90;
            dy += ((hero.y - pr.y) / dp) * 90;
          }
        }
        if (dx > 22) eng.keys.KeyD = true;
        else if (dx < -22) eng.keys.KeyA = true;
        if (dy > 18) eng.keys.KeyS = true;
        else if (dy < -18) eng.keys.KeyW = true;
      }
    }
  }

  // Active skills
  const nearbyThreat = eng.enemies.filter((e) => dist(hero.x, hero.y, e.x, e.y) < 175).length;
  if (hero.guardCd <= 0) {
    if (isGoodOrPro && (imminentDanger || nearbyThreat >= 4 || (nearbyThreat >= 1 && hero.hp < hero.maxHp * 0.74))) {
      eng.triggerGuard();
    } else if (profile === "active" && (imminentDanger || (nearbyThreat >= 3 && hero.hp < hero.maxHp * 0.60))) {
      eng.triggerGuard();
    }
  }

  const flaskThreshold = isPro ? 0.62 : isGoodOrPro ? 0.56 : 0.48;
  if (hero.hp < hero.maxHp * flaskThreshold && hero.lifeFlask >= 50) {
    eng.useLifeFlask();
  }
  if (isGoodOrPro && hero.speedFlask >= 50 && hero.speedBuff <= 0 && eng.enemies.length >= (isPro ? 8 : 10)) {
    eng.useSpeedFlask();
  }
}

function runMapSimulation(eng, { profile, tier, difficulty, lockWeaponClass = null, startNewMap = true }) {
  if (difficulty) eng.setDifficulty(difficulty);
  if (startNewMap) eng.startMap(tier, false);

  let altarCount = 0;
  let deaths = 0;
  let minHpPct = 100;
  let skillGemsDropped = 0;
  let supportGemsDropped = 0;
  let legendariesDropped = 0;
  let uniquesDropped = 0;
  let gemsDiscovered = 0;
  const seenDropIds = new Set();
  const dpsSamples = [];
  let nextSampleAt = 1.0;
  let nextManageAt = 1.0;

  const canManage = profile !== "afk";
  const allowFusion = profile === "good" || profile === "pro";

  const onPortalLost = () => { deaths++; };
  const onMapFailed = () => { deaths++; };
  const onGemDiscovered = () => { gemsDiscovered++; };

  eng.on("portal_lost", onPortalLost);
  eng.on("map_failed", onMapFailed);
  eng.on("gem_discovered", onGemDiscovered);

  const scanDrops = () => {
    for (const d of eng.lootDrops) {
      if (seenDropIds.has(d.id)) continue;
      seenDropIds.add(d.id);
      if (d.kind === "rune") {
        const isSkill = d.gemKind === "skill" || Boolean(H.SPELLS[d.runeId]);
        if (isSkill) skillGemsDropped++;
        else supportGemsDropped++;
      } else if (d.kind === "item" && d.item) {
        if (d.item.isUnique) uniquesDropped++;
        else if (d.item.rarityKey === "legendary") legendariesDropped++;
      }
    }
  };

  const prevExitPrompt = eng.onExitPortalPrompt;
  eng.onExitPortalPrompt = () => eng.confirmExitPortal();

  const maxTicks = Math.round(MAX_SIM_SEC / DT);
  for (let tick = 0; tick < maxTicks; tick++) {
    if (eng.state === "levelup") {
      eng.chooseLevelUp(pickLevelUpCard(eng, profile));
    }
    if (eng.state === "altar") {
      altarCount++;
      if (profile === "afk" || profile === "passive") {
        eng.chooseAltar("shrine");
      } else if (profile === "casual" || profile === "active") {
        eng.chooseAltar(eng.hero.hp < eng.hero.maxHp * 0.72 || altarCount === 1 ? "shrine" : "breach");
      } else {
        eng.chooseAltar(eng.hero.hp < eng.hero.maxHp * 0.56 ? "shrine" : "breach");
      }
    }
    if (eng.state === "portal_pause") {
      if (canManage) {
        autoEquipBest(eng, lockWeaponClass);
        autoManageGems(eng, allowFusion);
      }
      eng.reenterThroughPortal();
    }
    if (eng.state === "map_complete" || eng.state === "map_failed") {
      break;
    }

    if (eng.arenaClearPhase === "portal_ready" && eng.exitPortal && eng.enemies.length === 0) {
      if (canManage && eng.lootDrops.length > 0) {
        for (const d of [...eng.lootDrops]) {
          if (d.kind === "rune" || (d.kind === "item" && d.rarityKey !== "common") || d.kind === "ember" || d.kind === "essence") {
            eng.handleArenaClick(d.x, d.y);
          }
        }
      }
      eng.keys = {};
      const dxp = eng.exitPortal.x - eng.hero.x;
      const dyp = eng.exitPortal.y - eng.hero.y;
      if (dxp > 12) eng.keys.KeyD = true; else if (dxp < -12) eng.keys.KeyA = true;
      if (dyp > 12) eng.keys.KeyS = true; else if (dyp < -12) eng.keys.KeyW = true;
    } else {
      driveBot(eng, profile, lockWeaponClass);
    }
    eng.step(DT);
    scanDrops();

    // Every ~1s: equip upgrades into all 8 slots + socket/fuse gems in 4 chains!
    if (canManage && eng.mapTime >= nextManageAt) {
      nextManageAt += 1.0;
      if (eng.backpack.length > 0) autoEquipBest(eng, lockWeaponClass);
      autoManageGems(eng, allowFusion);
    }

    if (eng.hero.hp > 0) {
      const hpPct = (eng.hero.hp / Math.max(1, eng.hero.maxHp)) * 100;
      if (hpPct < minHpPct) minHpPct = hpPct;
    }

    if (eng.mapTime >= nextSampleAt) {
      dpsSamples.push(eng.getCurrentDps());
      nextSampleAt += 1.0;
    }
  }

  scanDrops();

  // Collect remaining boss-death drops cleanly if player won
  if (eng.state === "map_complete" && canManage) {
    while (eng.lootDrops.length > 0) {
      const d = eng.lootDrops.pop();
      eng.collectLoot(d);
    }
    autoEquipBest(eng, lockWeaponClass);
    autoManageGems(eng, allowFusion);
  }

  // Clean up listeners so engine can be reused across tiers
  eng.onExitPortalPrompt = prevExitPrompt;
  eng.listeners.portal_lost = (eng.listeners.portal_lost || []).filter((f) => f !== onPortalLost);
  eng.listeners.map_failed = (eng.listeners.map_failed || []).filter((f) => f !== onMapFailed);
  eng.listeners.gem_discovered = (eng.listeners.gem_discovered || []).filter((f) => f !== onGemDiscovered);

  const avgDps = dpsSamples.length > 0
    ? Math.round(dpsSamples.reduce((a, b) => a + b, 0) / dpsSamples.length)
    : eng.getCurrentDps();

  const equippedSlotsCount = H.GEAR_SLOT_KEYS.filter((k) => Boolean(eng.equipment[k])).length;
  const socketedSkills = eng.spellSlots.filter((s) => Boolean(s.skillUid)).length;
  const socketedSupports = eng.spellSlots.reduce((acc, s) => acc + (Array.isArray(s.supportUids) ? s.supportUids.filter(Boolean).length : 0), 0);

  const result = eng.state === "map_complete" ? "WIN" : eng.state === "map_failed" ? "FAIL" : "TIMEOUT";
  return {
    result,
    mapTime: eng.mapTime,
    portalsLeft: eng.portals,
    deaths,
    minHpPct: Math.round(minHpPct),
    avgDps,
    peakDps: eng.bestDps,
    kills: eng.mapKills,
    skillGemsDropped,
    supportGemsDropped,
    gemsDropped: skillGemsDropped + supportGemsDropped,
    gemsDiscovered,
    legendariesDropped,
    uniquesDropped,
    equippedSlotsCount,
    socketedSkills,
    socketedSupports,
    level: eng.level,
    wave: Math.min(H.WAVE_PLAN.length, eng.waveIdx + 1)
  };
}

function fmtSec(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function pad(str, w) {
  const s = String(str);
  return s.length >= w ? s : s + " ".repeat(w - s.length);
}

function avg(arr) {
  return arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
}

function printTable(title, headers, rows) {
  console.log(`\n${"=".repeat(118)}`);
  console.log(title);
  console.log("=".repeat(118));
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)) + 2);
  console.log(headers.map((h, i) => pad(h, widths[i])).join(""));
  console.log(widths.map((w) => "-".repeat(w)).join(""));
  for (const r of rows) {
    console.log(r.map((c, i) => pad(c, widths[i])).join(""));
  }
}

function createFreshEngine(seed, weaponClass = "sword", difficulty = "normal") {
  const eng = new H.HordeEngine({ rng: makeRng(seed) });
  eng.setDifficulty(difficulty);
  eng.selectStarterWeapon(weaponClass); // v0.3.5 true 0-gem, 0-spell start!
  return eng;
}

function main() {
  console.log(`Horda Podziemi ${H.GAME_VERSION} — Deterministyczny Symulator Balansu (Seedy: ${SEEDS.join(", ")})`);
  console.log(`Start: selectStarterWeapon() -> 0 Klejnotów, 0 Zaklęć, 8-slotowy Ekwipunek 2.5, 4 Łańcuchy PoE.`);

  // =========================================================================
  // TEST 1: Macierz 6 Profili Gracza x 3 Poziomy Trudności (Tier 1, Start: Miecz)
  // =========================================================================
  const t1Rows = [];
  const profiles = [
    { id: "afk", label: "1. AFK Gracz" },
    { id: "passive", label: "2. Stojący+Flaszki" },
    { id: "casual", label: "3. Zwykły WASD" },
    { id: "active", label: "4. Aktywny WASD" },
    { id: "good", label: "5. Dobry Gracz PoE" },
    { id: "pro", label: "6. Weteran (Pro)" }
  ];
  const diffs = ["normal", "hard", "nightmare"];

  for (const diff of diffs) {
    for (const prof of profiles) {
      const runs = SEEDS.map((seed) => {
        const eng = createFreshEngine(seed, "sword", diff);
        return runMapSimulation(eng, { profile: prof.id, tier: 1, difficulty: diff, startNewMap: false });
      });
      const wins = runs.filter((r) => r.result === "WIN").length;
      t1Rows.push([
        diff.toUpperCase(),
        prof.label,
        `${wins}/${runs.length} WIN`,
        fmtSec(avg(runs.map((r) => r.mapTime))),
        avg(runs.map((r) => r.portalsLeft)).toFixed(1),
        `${Math.round(avg(runs.map((r) => r.minHpPct)))}%`,
        Math.round(avg(runs.map((r) => r.avgDps))),
        Math.round(avg(runs.map((r) => r.kills))),
        `F${avg(runs.map((r) => r.wave)).toFixed(1)}`,
        `${avg(runs.map((r) => r.skillGemsDropped)).toFixed(1)}/${avg(runs.map((r) => r.supportGemsDropped)).toFixed(1)}`,
        `${avg(runs.map((r) => r.legendariesDropped)).toFixed(1)}+${avg(runs.map((r) => r.uniquesDropped)).toFixed(1)}U`
      ]);
    }
  }

  printTable(
    "TEST 1 — Macierz 6 Profili Gracza × 3 Poziomy Trudności (Tier 1, Start od Zera: Miecz i Tarcza)",
    ["Trudność", "Profil", "Wynik", "Czas", "Port.", "MinHP", "AvgDPS", "Kills", "Fala", "Sk/Sup", "Leg+Uniq"],
    t1Rows
  );

  // =========================================================================
  // TEST 2: Porównanie WSZYSTKICH 5 Broni Startowych (Tier 1 Normal, 0-gem start!)
  // =========================================================================
  const t2Rows = [];
  for (const wClass of H.WEAPON_CLASS_IDS) {
    const runs = SEEDS.map((seed) => {
      const eng = createFreshEngine(seed, wClass, "normal");
      return runMapSimulation(eng, { profile: "good", tier: 1, difficulty: "normal", lockWeaponClass: wClass, startNewMap: false });
    });
    const wins = runs.filter((r) => r.result === "WIN").length;
    t2Rows.push([
      wClass,
      `${wins}/${runs.length} WIN`,
      fmtSec(avg(runs.map((r) => r.mapTime))),
      avg(runs.map((r) => r.portalsLeft)).toFixed(1),
      `${Math.round(avg(runs.map((r) => r.minHpPct)))}%`,
      Math.round(avg(runs.map((r) => r.avgDps))),
      Math.round(avg(runs.map((r) => r.peakDps))),
      Math.round(avg(runs.map((r) => r.kills))),
      `${avg(runs.map((r) => r.equippedSlotsCount)).toFixed(1)}/8`,
      `${avg(runs.map((r) => r.skillGemsDropped)).toFixed(1)}/${avg(runs.map((r) => r.supportGemsDropped)).toFixed(1)}`,
      `${avg(runs.map((r) => r.legendariesDropped)).toFixed(1)}+${avg(runs.map((r) => r.uniquesDropped)).toFixed(1)}U`
    ]);
  }

  printTable(
    "TEST 2 — Porównanie 5 Broni Startowych (0 Gemów na start, Tier 1 Normal, Dobry Gracz PoE)",
    ["Broń", "Wynik", "Czas", "Port.", "MinHP", "AvgDPS", "PeakDPS", "Kills", "Sloty", "Sk/Sup", "Leg+Uniq"],
    t2Rows
  );

  // =========================================================================
  // TEST 3: Progresja Tier 1 -> Tier 2 -> Tier 3 (Aktywny / Dobry Gracz PoE)
  // =========================================================================
  const t3Summary = {
    t1_norm: [],
    t2_norm: [],
    t2_hard: [],
    t3_norm: [],
    t3_hard: []
  };

  for (const seed of SEEDS) {
    // Branch A: T1 Normal -> T2 Normal -> T3 Normal
    const engA = createFreshEngine(seed, "sword", "normal");
    const r1 = runMapSimulation(engA, { profile: "good", tier: 1, difficulty: "normal", startNewMap: false });
    t3Summary.t1_norm.push(r1);

    const r2n = runMapSimulation(engA, { profile: "good", tier: 2, difficulty: "normal", startNewMap: true });
    t3Summary.t2_norm.push(r2n);

    const r3n = runMapSimulation(engA, { profile: "good", tier: 3, difficulty: "normal", startNewMap: true });
    t3Summary.t3_norm.push(r3n);

    // Branch B: Fresh T1 Normal -> T2 Hard
    const engB = createFreshEngine(seed, "sword", "normal");
    runMapSimulation(engB, { profile: "good", tier: 1, difficulty: "normal", startNewMap: false });
    const r2h = runMapSimulation(engB, { profile: "good", tier: 2, difficulty: "hard", startNewMap: true });
    t3Summary.t2_hard.push(r2h);

    // Branch C: Fresh T1 Normal -> T2 Normal -> T3 Hard
    const engC = createFreshEngine(seed, "sword", "normal");
    runMapSimulation(engC, { profile: "good", tier: 1, difficulty: "normal", startNewMap: false });
    runMapSimulation(engC, { profile: "good", tier: 2, difficulty: "normal", startNewMap: true });
    const r3h = runMapSimulation(engC, { profile: "good", tier: 3, difficulty: "hard", startNewMap: true });
    t3Summary.t3_hard.push(r3h);
  }

  const t3Defs = [
    ["Tier 1 Normal (start od 0)", t3Summary.t1_norm],
    ["Tier 2 Normal (po T1)", t3Summary.t2_norm],
    ["Tier 2 Hard (po T1)", t3Summary.t2_hard],
    ["Tier 3 Normal (po T1->T2)", t3Summary.t3_norm],
    ["Tier 3 Hard (po T1->T2)", t3Summary.t3_hard]
  ];

  const t3Rows = t3Defs.map(([label, runs]) => {
    const wins = runs.filter((r) => r.result === "WIN").length;
    return [
      label,
      `${wins}/${runs.length} WIN`,
      fmtSec(avg(runs.map((r) => r.mapTime))),
      avg(runs.map((r) => r.portalsLeft)).toFixed(1),
      `${Math.round(avg(runs.map((r) => r.minHpPct)))}%`,
      Math.round(avg(runs.map((r) => r.avgDps))),
      Math.round(avg(runs.map((r) => r.kills))),
      `Poz.${avg(runs.map((r) => r.level)).toFixed(1)}`,
      `${avg(runs.map((r) => r.equippedSlotsCount)).toFixed(1)}/8`,
      `${avg(runs.map((r) => r.skillGemsDropped)).toFixed(1)}/${avg(runs.map((r) => r.supportGemsDropped)).toFixed(1)}`,
      `${avg(runs.map((r) => r.legendariesDropped)).toFixed(1)}+${avg(runs.map((r) => r.uniquesDropped)).toFixed(1)}U`
    ];
  });

  printTable(
    "TEST 3 — Progresja Tier 1 -> Tier 2 -> Tier 3 (Dobry Gracz PoE: 8 Slotów + 4 Łańcuchy + Fuzja Gemów)",
    ["Etap", "Wynik", "Czas", "Port.", "MinHP", "AvgDPS", "Kills", "Poziom", "Sloty", "Sk/Sup", "Leg+Uniq"],
    t3Rows
  );

  // =========================================================================
  // TEST 4: Atlas Endgame T5 / T10 / T15 / T20 (Normal / Hard / Koszmar)
  // =========================================================================
  const atlasSpecs = [
    { label: "T5 Normal (mLvl 21, Poz.12)", tier: 5, diff: "normal", lvl: 12, gemT: 2, chains: 3 },
    { label: "T10 Normal (mLvl 46, Poz.24)", tier: 10, diff: "normal", lvl: 24, gemT: 3, chains: 3 },
    { label: "T15 Normal (mLvl 71, Poz.36)", tier: 15, diff: "normal", lvl: 36, gemT: 4, chains: 4 },
    { label: "T20 Normal (mLvl 96, Poz.46)", tier: 20, diff: "normal", lvl: 46, gemT: 5, chains: 4 },
    { label: "T20 Koszmar (mLvl 106, Poz.50)", tier: 20, diff: "nightmare", lvl: 50, gemT: 5, chains: 4 }
  ];
  const t4Rows = [];
  for (const spec of atlasSpecs) {
    const runs = SEEDS.map((seed) => {
      const eng = createFreshEngine(seed, "sword", spec.diff);
      while (eng.level < spec.lvl) eng.grantXp(eng.xpToNext);
      eng.highestTier = Math.max(eng.highestTier, spec.tier);
      const refILvl = H.getMapMonsterLevel(spec.tier, spec.diff);
      for (const slotKey of H.GEAR_SLOT_KEYS) {
        if (slotKey === "shield") {
          const it = H.generateItem(spec.tier, "shield", true, false, eng.rng, { itemLevel: refILvl, forcedRarityKey: spec.tier >= 15 ? "epic" : "rare" });
          it.reqLevel = Math.min(eng.level, it.reqLevel || 1);
          eng.equipment.shield = it;
        } else if (slotKey === "ring2") {
          const it = H.generateItem(spec.tier, "ring", true, false, eng.rng, { itemLevel: refILvl, forcedRarityKey: spec.tier >= 15 ? "epic" : "rare" });
          it.reqLevel = Math.min(eng.level, it.reqLevel || 1);
          eng.equipment.ring2 = it;
        } else {
          const it = H.generateItem(spec.tier, slotKey, true, false, eng.rng, {
            itemLevel: refILvl,
            forcedWeaponClass: slotKey === "weapon" ? "sword" : undefined,
            forcedRarityKey: spec.tier >= 15 ? "epic" : "rare",
            forceEmpowered: spec.tier >= 10 && slotKey === "weapon"
          });
          it.reqLevel = Math.min(eng.level, it.reqLevel || 1);
          eng.equipment[slotKey] = it;
        }
      }
      const presetChains = [
        ["fireball", "trig_overcharge", "del_multi", "eff_burn_spread"],
        ["spark", "trig_atk_cdr", "del_chain", "eff_shock"],
        ["orbit_blades", "trig_crit_reset", "del_pierce", "eff_blood_boom"],
        ["meteor_rain", "trig_kill_cdr", "del_nova", "eff_ice_boom"]
      ];
      for (let c = 0; c < spec.chains; c++) {
        const [sk, tr, dl, ef] = presetChains[c];
        const gSk = eng.grantGem("skill", sk, false, spec.gemT);
        const gTr = eng.grantGem("trigger", tr, false, spec.gemT);
        const gDl = eng.grantGem("delivery", dl, false, spec.gemT);
        const gEf = eng.grantGem("effect", ef, false, spec.gemT);
        eng.socketGemUid(c, "skill", gSk.uid);
        eng.socketGemUid(c, 0, gTr.uid);
        eng.socketGemUid(c, 1, gDl.uid);
        eng.socketGemUid(c, 2, gEf.uid);
      }
      return runMapSimulation(eng, { profile: "good", tier: spec.tier, difficulty: spec.diff, lockWeaponClass: "sword", startNewMap: true });
    });
    const wins = runs.filter((r) => r.result === "WIN").length;
    t4Rows.push([
      spec.label,
      `${wins}/${runs.length} WIN`,
      fmtSec(avg(runs.map((r) => r.mapTime))),
      avg(runs.map((r) => r.portalsLeft)).toFixed(1),
      `${Math.round(avg(runs.map((r) => r.minHpPct)))}%`,
      Math.round(avg(runs.map((r) => r.avgDps))),
      Math.round(avg(runs.map((r) => r.kills))),
      `${avg(runs.map((r) => r.skillGemsDropped)).toFixed(1)}/${avg(runs.map((r) => r.supportGemsDropped)).toFixed(1)}`,
      `${avg(runs.map((r) => r.legendariesDropped)).toFixed(1)}+${avg(runs.map((r) => r.uniquesDropped)).toFixed(1)}U`
    ]);
  }

  printTable(
    "TEST 4 — Progresja Atlasu v0.7.0 T5 / T10 / T15 / T20 (Dobry Gracz PoE, bez limitów T10/iLvl 55)",
    ["Mapa", "Wynik", "Czas", "Port.", "MinHP", "AvgDPS", "Kills", "Sk/Sup", "Leg+Uniq"],
    t4Rows
  );
}

main();
