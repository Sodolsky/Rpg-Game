/**
 * scripts/modules/horde_weapon_styles_v2.js — 5 Nowych 4. Stylów Broni Drzewka 2.0+ (v0.9.8, Partia 7).
 * Odpowiada za: mechaniki bojowe, manekin w Kryjówce, delty DPS oraz render PNG (P7.1–P7.10, 0 shadowBlur)
 * dla 5 nowych Keystonów: Błysk Skrytego Miecza, Gniazdo Runicznych Balist, Krwawa Nić Żniwiarza,
 * Spirala Kuźni Tytana oraz Osobliwość Pustki.
 * Przyjmuje: instancję HordeEngine / HordeRenderer; współpracuje z HordeAct2Biomes i HordeSkillTreeCombat.
 * Eksportuje: window.Game.WeaponStylesV2 oraz module.exports w Node/CommonJS.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.WeaponStylesV2 = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

  const NEW_STYLE_KEYSTONES = Object.freeze({
    sword: "sword_flicker",
    bow: "bow_ballista_totems",
    daggers: "daggers_sanguine_tether",
    warhammer: "hammer_orbital_throw",
    staff: "staff_black_hole"
  });

  function ensureState(eng) {
    const h = eng?.hero;
    if (!h) return null;
    if (!Array.isArray(h.ballistaTurrets)) h.ballistaTurrets = [];
    if (!Array.isArray(h.tetherBlades)) h.tetherBlades = [];
    if (!Array.isArray(h.orbitalHammers)) h.orbitalHammers = [];
    if (!Array.isArray(h.blackHoles)) h.blackHoles = [];
    if (!Number.isFinite(h.flickerComboCount)) h.flickerComboCount = 0;
    if (!Number.isFinite(h.flickerPhaseTimer)) h.flickerPhaseTimer = 0;
    if (!Number.isFinite(h.orbitalEmberCharge)) h.orbitalEmberCharge = 0;
    if (!Number.isFinite(h.blackHoleCd)) h.blackHoleCd = 0;
    return h;
  }

  function clearRuntimeState(eng) {
    const h = eng?.hero;
    if (!h) return;
    h.ballistaTurrets = [];
    h.tetherBlades = [];
    h.orbitalHammers = [];
    h.blackHoles = [];
    h.flickerComboCount = 0;
    h.flickerPhaseTimer = 0;
    h.orbitalEmberCharge = 0;
    h.blackHoleCd = 0;
  }

  function safeWalkablePos(eng, x, y, r = 24) {
    let px = clamp(x, 110, 3310);
    let py = clamp(y, 400, 1740);
    if (eng.inHideout) {
      px = clamp(x, 140, 1140);
      py = clamp(y, 260, 620);
      return { x: px, y: py };
    }
    const Act2 = root?.Game?.Act2Biomes || null;
    const bId = eng.getBiome?.()?.id;
    if (Act2 && bId && Act2.isAct2Biome?.(bId)) {
      const p = Act2.constrainToWalkable(bId, px, py, r);
      px = p.x; py = p.y;
    }
    if (typeof eng.resolveObstacleCollision === "function") {
      const p = eng.resolveObstacleCollision(px, py, r, { ignoreCages: true });
      px = p.x; py = p.y;
    }
    return { x: px, y: py };
  }

  function getActiveTargets(eng) {
    if (eng.inHideout) {
      const d = (Array.isArray(eng.hideoutDummies) && eng.hideoutDummies.length > 0)
        ? eng.hideoutDummies
        : (eng.hideoutDummy ? [eng.hideoutDummy] : []);
      return d.filter((e) => e && e.hp > 0);
    }
    return (eng.enemies || []).filter((e) => e && e.hp > 0);
  }

  function getAimPoint(eng, target, fallbackDist = 260) {
    const h = eng.hero;
    if (eng.cursorAimMode && eng.cursorWorld && Number.isFinite(eng.cursorWorld.x)) {
      return { x: eng.cursorWorld.x, y: eng.cursorWorld.y };
    }
    if (target) return { x: target.x, y: target.y };
    return { x: h.x + (h.facing || 1) * fallbackDist, y: h.y };
  }

  // =========================================================================
  // 1. PRZECHWYTYWANIE PODSTAWOWEGO ATAKU (performBasicAttack)
  // Zwraca true jeśli 4. Styl w pełni obsłużył atak (zastępując standardowy atak)
  // =========================================================================
  function tryHandleBasicAttack(eng, target, st) {
    if (!eng || !st || !st.keystones) return false;
    const ks = st.keystones;
    const wc = st.weaponClass;
    const h = ensureState(eng);
    if (!h) return false;

    // 1. MIECZ: Błysk Skrytego Miecza (ks_sword_flicker)
    if (wc === "sword" && ks.sword_flicker) {
      const manaCost = 4;
      if ((h.mana || 0) < manaCost) {
        // Fallback: powolny zwykły zamach gdy brak Many — nigdy nie blokuje gracza!
        return false;
      }
      h.mana = Math.max(0, h.mana - manaCost);
      const aim = getAimPoint(eng, target, 240);
      const dx = aim.x - h.x;
      const dy = aim.y - h.y;
      const d = Math.hypot(dx, dy);
      const ang = d > 4 ? Math.atan2(dy, dx) : (h.facing < 0 ? Math.PI : 0);
      const dashDist = clamp(d > 40 ? d + 54 : 185, 90, 340);
      const dest = safeWalkablePos(eng, h.x + Math.cos(ang) * dashDist, h.y + Math.sin(ang) * dashDist, 24);
      const startX = h.x, startY = h.y;
      h.x = dest.x;
      h.y = dest.y;
      h.facing = Math.cos(ang) >= 0 ? 1 : -1;
      h.flickerPhaseTimer = 0.22;
      h.flickerComboCount = (h.flickerComboCount || 0) + 1;

      const targets = getActiveTargets(eng);
      const dashDmg = Math.max(8, Math.round(st.attackDmg * 1.30));
      const segLen = Math.max(1, dist(startX, startY, dest.x, dest.y));
      const ux = (dest.x - startX) / segLen;
      const uy = (dest.y - startY) / segLen;
      for (const e of targets) {
        const rx = e.x - startX, ry = e.y - startY;
        const proj = clamp(rx * ux + ry * uy, 0, segLen);
        const perp = dist(e.x, e.y, startX + ux * proj, startY + uy * proj);
        if (perp <= 82) {
          eng.damageEnemy(e, dashDmg, { element: "physical", isBasic: true, applyBleed: true, source: "style_sword_flicker" }, st);
        }
      }
      eng.particles?.push({ kind: "vfx_sheet", vfxKey: "sword_flicker_dash_sheet", x: (startX + dest.x) * 0.5, y: (startY + dest.y) * 0.5 - 24, size: Math.max(170, segLen * 1.05), rotation: ang, life: 0.28, maxLife: 0.28 });
      eng.playSound?.("sword_flicker_dash");

      // Co 3. przeskok: Krzyżowe Cięcie 210% Ataku (170px)!
      if (h.flickerComboCount >= 3) {
        h.flickerComboCount = 0;
        const crossDmg = Math.max(12, Math.round(st.attackDmg * 2.10));
        const crossR = Math.round(170 * (st.aoeMult || 1));
        for (const e of getActiveTargets(eng)) {
          if (dist(h.x, h.y, e.x, e.y) <= crossR) {
            eng.damageEnemy(e, crossDmg, { element: "blood", isBasic: true, applyBleed: true, source: "style_sword_flicker_cross" }, st);
          }
        }
        eng.particles?.push({ kind: "vfx_sheet", vfxKey: "sword_flicker_cross_sheet", x: h.x, y: h.y - 26, size: crossR * 1.7, life: 0.36, maxLife: 0.36 });
        eng.addFloatingText?.(h.x, h.y - 84, "⚡ KRZYŻOWY BŁYSK!", "#38bdf8", 17, 0.9);
        eng.playSound?.("sword_flicker_cross");
      }
      return true;
    }

    // 2. ŁUK: Gniazdo Runicznych Balist (ks_bow_ballista_totems)
    if (wc === "bow" && ks.bow_ballista_totems) {
      const manaCost = 10;
      if ((h.mana || 0) >= manaCost) {
        h.mana = Math.max(0, h.mana - manaCost);
        const aim = getAimPoint(eng, target, 145);
        const ang = Math.atan2(aim.y - h.y, aim.x - h.x);
        const placeDist = clamp(dist(h.x, h.y, aim.x, aim.y), 60, 210);
        const pos = safeWalkablePos(eng, h.x + Math.cos(ang) * placeDist, h.y + Math.sin(ang) * placeDist, 24);
        if (h.ballistaTurrets.length >= 3) h.ballistaTurrets.shift();
        h.ballistaTurrets.push({
          id: eng.nextId++, x: pos.x, y: pos.y, life: 8.0, maxLife: 8.0,
          fireCd: 0.12, facing: Math.cos(ang) >= 0 ? 1 : -1, recoil: 0
        });
        eng.playSound?.("ballista_deploy");
        eng.addFloatingText?.(pos.x, pos.y - 52, `🏹 BALISTA (${h.ballistaTurrets.length}/3)`, "#fde047", 15, 0.85);
      }
      // Koszt stylu: łuk bohatera nie zadaje bezpośrednich obrażeń — walczą wyłącznie wieżyczki!
      return true;
    }

      // 3. SZTYLETY: Krwawa Nić Żniwiarza (ks_daggers_sanguine_tether)
    if (wc === "daggers" && ks.daggers_sanguine_tether) {
      const targets = getActiveTargets(eng);
      const primary = target || targets[0];
      if (!primary) return true;
      const stabDmg = Math.max(4, Math.round(st.attackDmg * 0.45)); // Koszt: -55% bazowych obrażeń pchnięcia
      const stabs = 2 + (st.extraDaggerStabs || 0);
      for (let i = 0; i < stabs; i++) {
        if (primary.hp <= 0) break;
        eng.damageEnemy(primary, stabDmg, { element: "blood", isBasic: true, applyBleed: true, source: "style_dagger_tether_stab" }, st);
      }
      // Delikatny łuk cięcia w hordzie (95px), by styl nie tracił AoE w tłumie
      let cleaveHits = 0;
      for (const e of targets) {
        if (e === primary || e.hp <= 0 || cleaveHits >= 3) continue;
        if (dist(primary.x, primary.y, e.x, e.y) <= 95) {
          cleaveHits++;
          eng.damageEnemy(e, Math.round(stabDmg * 1.15), { element: "blood", isBasic: true, applyBleed: true, source: "style_dagger_tether_stab" }, st);
        }
      }
      // Wbij ostrze na Krwawej Nici (maks. 6, 6.0s — zapobiega kwadratowej eksplozji O(N^2) na Bossie!)
      if (h.tetherBlades.length >= 6) h.tetherBlades.shift();
      h.tetherBlades.push({
        id: eng.nextId++, targetRef: primary, targetId: primary.id,
        x: primary.x, y: primary.y, offX: (eng.rng ? eng.rng() - 0.5 : 0) * 26, offY: -24 + (eng.rng ? eng.rng() - 0.5 : 0) * 22,
        life: 6.0, maxLife: 6.0
      });
      eng.particles?.push({ kind: "dagger_x", x: primary.x, y: primary.y - 24, radius: 52, facing: h.facing, color: "#e11d48", life: 0.22, maxLife: 0.22 });
      eng.playSound?.("tether_embed");
      if (h.tetherBlades.length >= 6) {
        triggerTetherRip(eng, st);
      }
      return true;
    }

    // 4. MŁOT: Spirala Kuźni Tytana (ks_hammer_orbital_throw)
    if (wc === "warhammer" && ks.hammer_orbital_throw) {
      // Koszt: brak ataków wręcz gdy młot jest w locie!
      if (h.orbitalHammers.length > 0) return true;
      const aim = getAimPoint(eng, target, 320);
      const baseAng = Math.atan2(aim.y - h.y, aim.x - h.x);
      const count = (st.extraProjectiles || 0) >= 1 ? 2 : 1;
      const empowered = (h.orbitalEmberCharge || 0) > 0;
      if (empowered) h.orbitalEmberCharge = 0;
      for (let i = 0; i < count; i++) {
        const ang = count === 2 ? baseAng + (i === 0 ? -0.35 : 0.35) : baseAng;
        h.orbitalHammers.push({
          id: eng.nextId++, x: h.x, y: h.y - 26, startX: h.x, startY: h.y - 26,
          angle: ang, spin: 0, age: 0, duration: 1.8, maxDist: 520,
          empowered, radius: empowered ? 74 : 56, hitCd: new Map(), sign: i === 0 ? 1 : -1
        });
      }
      eng.playSound?.("hammer_orbital_throw");
      return true;
    }

    // 5. KOSTUR: Osobliwość Pustki (ks_staff_black_hole)
    if (wc === "staff" && ks.staff_black_hole) {
      if ((h.blackHoleCd || 0) <= 0) {
        spawnBlackHole(eng, target, st);
        h.blackHoleCd = 1.6;
      }
      // Koszt: 0 bezpośrednich pocisków z Kostura!
      return true;
    }

    return false;
  }

  // =========================================================================
  // 2. AKTYWACJA NA [SPACJA] / [Q]: SALWA BALIST + WYRWANIE OSTRZY
  // =========================================================================
  function onGuardOrBurstTriggered(eng, st) {
    if (!eng || !st || !st.keystones) return;
    const ks = st.keystones;
    const h = ensureState(eng);
    if (!h) return;

    // Łuk: Salwa wszystkich aktywnych Balist!
    if (st.weaponClass === "bow" && ks.bow_ballista_totems && h.ballistaTurrets.length > 0) {
      const targets = getActiveTargets(eng);
      for (const tur of h.ballistaTurrets) {
        const tgt = targets.reduce((best, e) => (!best || dist(tur.x, tur.y, e.x, e.y) < dist(tur.x, tur.y, best.x, best.y)) ? e : best, null);
        const ang = tgt ? Math.atan2(tgt.y - tur.y, tgt.x - tur.x) : (tur.facing < 0 ? Math.PI : 0);
        for (const spread of [-0.18, 0, 0.18]) {
          fireBallistaArrow(eng, tur, ang + spread, st, 0.82);
        }
        eng.particles?.push({ kind: "vfx_sheet", vfxKey: "bow_turret_shot_sheet", x: tur.x, y: tur.y - 26, size: 120, rotation: ang, life: 0.30, maxLife: 0.30 });
      }
      eng.addFloatingText?.(h.x, h.y - 86, "🏹 SALWA BALIST!", "#fde047", 18, 0.9);
      eng.playSound?.("ballista_shot");
    }

    // Sztylety: Natychmiastowe Wyrwanie Krwawej Nici!
    if (st.weaponClass === "daggers" && ks.daggers_sanguine_tether && h.tetherBlades.length > 0) {
      triggerTetherRip(eng, st);
    }

    // Kostur: Natychmiastowa Super-Implozja aktywnych Czarnych Dziur!
    if (st.weaponClass === "staff" && ks.staff_black_hole && h.blackHoles.length > 0) {
      const holes = h.blackHoles.splice(0);
      for (const bh of holes) {
        detonateBlackHole(eng, bh, st, true);
      }
    }
  }

  function fireBallistaArrow(eng, tur, ang, st, dmgRatio = 0.46) {
    const dmg = Math.max(6, Math.round(st.attackDmg * dmgRatio));
    const speed = 720;
    eng.projectiles?.push({
      id: eng.nextId++, from: "hero", x: tur.x, y: tur.y - 28,
      vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      dmg, color: "#fde047", radius: 11, pierce: true, maxHits: 2 + (st.extraPierce || 0),
      sprite: "img/projectiles/arrow01.png", isBasic: true, source: "style_bow_ballista_turret",
      element: "physical", life: 1.45, hitIds: new Set()
    });
    tur.recoil = 0.16;
  }

  function triggerTetherRip(eng, st) {
    const h = ensureState(eng);
    if (!h || h.tetherBlades.length === 0) return;
    const blades = h.tetherBlades.splice(0);
    const targets = getActiveTargets(eng);
    const countPerTarget = new Map();
    for (const bl of blades) {
      const tid = bl.targetRef?.id || bl.targetId;
      countPerTarget.set(tid, (countPerTarget.get(tid) || 0) + 1);
    }
    const baseRipDmg = Math.max(10, Math.round(st.attackDmg * 1.15));
    for (const bl of blades) {
      const bx = (bl.targetRef && bl.targetRef.hp > 0) ? bl.targetRef.x : bl.x;
      const by = (bl.targetRef && bl.targetRef.hp > 0) ? bl.targetRef.y : bl.y;
      const segLen = Math.max(1, dist(bx, by, h.x, h.y));
      const ux = (h.x - bx) / segLen, uy = (h.y - by) / segLen;
      for (const e of targets) {
        if (e.hp <= 0) continue;
        const rx = e.x - bx, ry = e.y - by;
        const proj = clamp(rx * ux + ry * uy, 0, segLen);
        const perp = dist(e.x, e.y, bx + ux * proj, by + uy * proj);
        if (perp <= 64 || e.id === bl.targetId) {
          const sameBossCount = (e.rarity === "boss" || e.isDummy) ? Math.max(0, (countPerTarget.get(e.id) || 1) - 1) : 0;
          const ripBonus = Math.min(0.75, sameBossCount * 0.15);
          const ripDmg = Math.round(baseRipDmg * (1 + ripBonus));
          eng.damageEnemy(e, ripDmg, { element: "blood", applyBleed: true, source: "style_dagger_tether_rip" }, st);
        }
      }
      eng.particles?.push({ kind: "vfx_sheet", vfxKey: "dagger_rend_pull_sheet", x: bx, y: by - 22, size: 138, life: 0.32, maxLife: 0.32 });
    }
    const heal = Math.round((st.maxHp || h.maxHp || 100) * 0.015 * blades.length);
    if (heal > 0) h.hp = Math.min(st.maxHp || h.maxHp || 100, h.hp + heal);
    eng.addFloatingText?.(h.x, h.y - 88, `🩸 WYRWANIE ×${blades.length} (+${heal} HP)!`, "#f43f5e", 19, 1.05);
    eng.playSound?.("tether_rip");
  }

  function spawnBlackHole(eng, target, st) {
    const h = ensureState(eng);
    if (!h) return;
    const aim = getAimPoint(eng, target, 240);
    const pos = safeWalkablePos(eng, aim.x, aim.y, 28);
    if (h.blackHoles.length >= 2) {
      detonateBlackHole(eng, h.blackHoles.shift(), st, false);
    }
    h.blackHoles.push({
      id: eng.nextId++, x: pos.x, y: pos.y, life: 4.0, maxLife: 4.0,
      radius: Math.round(240 * (st.aoeMult || 1)), charges: 0, absorbedElements: new Set(), tick: 0
    });
    eng.playSound?.("black_hole_cast");
    // Kolizja 2 osobliwości -> natychmiastowy Super-Kolaps!
    if (h.blackHoles.length === 2 && dist(h.blackHoles[0].x, h.blackHoles[0].y, h.blackHoles[1].x, h.blackHoles[1].y) <= 180) {
      const a = h.blackHoles.pop();
      const b = h.blackHoles.pop();
      const merged = {
        x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5,
        radius: Math.max(a.radius, b.radius) * 1.25,
        charges: Math.min(6, (a.charges || 0) + (b.charges || 0) + 2),
        absorbedElements: new Set([...a.absorbedElements, ...b.absorbedElements])
      };
      detonateBlackHole(eng, merged, st, true);
    }
  }

  function detonateBlackHole(eng, bh, st, isSuper = false) {
    const chargeMul = 1 + Math.min(6, bh.charges || 0) * 0.25;
    const baseMul = isSuper ? 4.8 : 3.4;
    const dmg = Math.max(18, Math.round((st.spellPower || st.attackDmg || 25) * baseMul * chargeMul));
    const rad = Math.round(bh.radius * (1 + Math.min(6, bh.charges || 0) * 0.15));
    const elems = bh.absorbedElements || new Set();
    for (const e of getActiveTargets(eng)) {
      if (dist(bh.x, bh.y, e.x, e.y) <= rad) {
        eng.damageEnemy(e, dmg, {
          element: "arcane", isBasic: true,
          applyBurn: elems.has("fire"), applyChill: elems.has("cold"),
          applyShock: elems.has("lightning"), applyPoison: elems.has("poison"),
          source: isSuper ? "style_staff_super_collapse" : "style_staff_quantum_collapse"
        }, st);
      }
    }
    eng.particles?.push({ kind: "vfx_sheet", vfxKey: "staff_singularity_collapse_sheet", x: bh.x, y: bh.y - 18, size: rad * 1.65, life: 0.45, maxLife: 0.45 });
    eng.triggerShake?.(isSuper ? 0.28 : 0.16, isSuper ? 8 : 5);
    eng.addFloatingText?.(bh.x, bh.y - 78, isSuper ? "🌌 SUPER-KOLAPS PUSTKI!" : "🌌 KWANTOWY KOLAPS!", "#c084fc", isSuper ? 22 : 18, 1.2);
    eng.playSound?.("black_hole_collapse");
  }

  // =========================================================================
  // 3. AKTUALIZACJA CO KLATKĘ (update — Arena + Kryjówka!)
  // =========================================================================
  function update(eng, dt, st) {
    if (!eng || !st) return;
    const h = ensureState(eng);
    if (!h) return;
    const targets = getActiveTargets(eng);

    if (h.flickerPhaseTimer > 0) h.flickerPhaseTimer = Math.max(0, h.flickerPhaseTimer - dt);
    if (h.blackHoleCd > 0) h.blackHoleCd = Math.max(0, h.blackHoleCd - dt);

    // 1. Wieżyczki Runicznych Balist
    for (let i = h.ballistaTurrets.length - 1; i >= 0; i--) {
      const tur = h.ballistaTurrets[i];
      tur.life -= dt;
      if (tur.recoil > 0) tur.recoil = Math.max(0, tur.recoil - dt);
      if (tur.life <= 0) { h.ballistaTurrets.splice(i, 1); continue; }
      tur.fireCd -= dt;
      if (tur.fireCd <= 0 && targets.length > 0) {
        const tgt = targets.reduce((best, e) => (!best || dist(tur.x, tur.y, e.x, e.y) < dist(tur.x, tur.y, best.x, best.y)) ? e : best, null);
        if (tgt && dist(tur.x, tur.y, tgt.x, tgt.y) <= 680) {
          const baseAng = Math.atan2(tgt.y - tur.y, tgt.x - tur.x);
          tur.facing = Math.cos(baseAng) >= 0 ? 1 : -1;
          const totalArrows = 1 + (st.extraArrows || 0);
          for (let k = 0; k < totalArrows; k++) {
            const off = totalArrows > 1 ? (k - (totalArrows - 1) * 0.5) * 0.14 : 0;
            fireBallistaArrow(eng, tur, baseAng + off, st, 0.46);
          }
          eng.playSound?.("ballista_shot");
          tur.fireCd = 1 / (Math.max(0.5, st.aps || 1.2) * 0.80);
        } else {
          tur.fireCd = 0.2;
        }
      }
    }

    // 2. Krwawa Nić Żniwiarza (śledzenie celów + auto-wyrwanie przy >260px)
    let shouldRipDist = false;
    for (let i = h.tetherBlades.length - 1; i >= 0; i--) {
      const bl = h.tetherBlades[i];
      bl.life -= dt;
      if (bl.targetRef && bl.targetRef.hp > 0) {
        bl.x = bl.targetRef.x;
        bl.y = bl.targetRef.y;
      }
      if (dist(h.x, h.y, bl.x, bl.y) > 260) shouldRipDist = true;
      if (bl.life <= 0) h.tetherBlades.splice(i, 1);
    }
    if (shouldRipDist && h.tetherBlades.length > 0) {
      triggerTetherRip(eng, st);
    }

    // 3. Spirala Kuźni Tytana (Bumerang Młota + Łapanie = Fala Lawy + Żar Kuźni!)
    for (let i = h.orbitalHammers.length - 1; i >= 0; i--) {
      const hm = h.orbitalHammers[i];
      hm.age += dt;
      hm.spin += dt * 18;
      const t = clamp(hm.age / hm.duration, 0, 1);
      // Eliptyczna spirala bumerangu wracająca dokładnie do aktualnej pozycji bohatera!
      const outDist = Math.sin(t * Math.PI) * hm.maxDist;
      const lateral = Math.sin(t * Math.PI * 2) * 110 * hm.sign;
      const dirX = Math.cos(hm.angle), dirY = Math.sin(hm.angle);
      const perpX = -dirY, perpY = dirX;
      hm.x = h.x + dirX * outDist + perpX * lateral;
      hm.y = (h.y - 26) + dirY * outDist + perpY * lateral;

      const dualPenalty = h.orbitalHammers.length > 1 ? 0.65 : 1.0;
      const dmgMul = (hm.empowered ? 1.50 : 1.05) * dualPenalty;
      const hitDmg = Math.max(8, Math.round(st.attackDmg * dmgMul));
      for (const e of targets) {
        const lastT = hm.hitCd.get(e.id) || -99;
        if (hm.age - lastT >= 0.24 && dist(hm.x, hm.y, e.x, e.y) <= hm.radius + 26) {
          hm.hitCd.set(e.id, hm.age);
          eng.damageEnemy(e, hitDmg, {
            element: hm.empowered ? "fire" : "physical",
            isBasic: true, isHammer: true, applyBurn: hm.empowered, applySunder: 1,
            source: "style_hammer_orbital"
          }, st);
          if (!e.isDummy && e.rarity !== "boss") {
            const pAng = Math.atan2(hm.y - e.y, hm.x - e.x);
            e.x += Math.cos(pAng) * 14;
            e.y += Math.sin(pAng) * 14;
          }
        }
      }

      if (hm.age > 0.12 && t < 0.86) {
        eng.playSound?.("hammer_orbital_whoosh");
      }

      if (t >= 0.98 || (t >= 0.52 && dist(hm.x, hm.y, h.x, h.y - 24) <= 58)) {
        // ZŁAPANO MŁOT -> 360° Fala Lawy (180px, 120% Ataku) + Żar Kuźni na następny rzut!
        const catchR = Math.round(180 * (st.aoeMult || 1));
        const catchDmg = Math.max(10, Math.round(st.attackDmg * 1.20));
        for (const e of targets) {
          if (dist(h.x, h.y, e.x, e.y) <= catchR) {
            eng.damageEnemy(e, catchDmg, { element: "fire", isBasic: true, isHammer: true, applyBurn: true, source: "style_hammer_catch_lava" }, st);
          }
        }
        h.orbitalEmberCharge = 1;
        eng.particles?.push({ kind: "vfx_sheet", vfxKey: "hammer_catch_burst_sheet", x: h.x, y: h.y - 16, size: catchR * 1.85, life: 0.38, maxLife: 0.38 });
        eng.playSound?.("hammer_catch_lava");
        h.orbitalHammers.splice(i, 1);
      }
    }

    // 4. Osobliwość Pustki (Czarne Dziury zasysające moby + pociski zaklęć!)
    if (h.blackHoles.length > 0) {
      eng.playSound?.("black_hole_pull_loop");
    }
    for (let i = h.blackHoles.length - 1; i >= 0; i--) {
      const bh = h.blackHoles[i];
      bh.life -= dt;
      bh.tick += dt;
      const effR = bh.radius * (1 + Math.min(6, bh.charges) * 0.15);

      // Wsysanie pocisków zaklęć gracza!
      for (const p of eng.projectiles || []) {
        if (p.from === "enemy" || p.isBasic || p._bhAbsorbed || (p.life || 0) <= 0) continue;
        if (dist(p.x, p.y, bh.x, bh.y) <= 68 && bh.charges < 6) {
          p._bhAbsorbed = true;
          p.life = 0;
          bh.charges++;
          if (p.element) bh.absorbedElements.add(p.element);
        }
      }

      // Grawitacyjne przyciąganie mobów + okresowy tik pustki (0.35s zsynchronizowany z raportem DPS!)
      const pullTick = bh.tick >= 0.35;
      if (pullTick) bh.tick = 0;
      for (const e of targets) {
        const d = dist(bh.x, bh.y, e.x, e.y);
        if (d <= effR) {
          if (!e.isDummy && e.rarity !== "boss" && d > 22) {
            const pAng = Math.atan2(bh.y - e.y, bh.x - e.x);
            e.x += Math.cos(pAng) * 95 * dt;
            e.y += Math.sin(pAng) * 95 * dt;
          }
          if (pullTick) {
            const tickDmg = Math.max(5, Math.round((st.spellPower || 20) * 0.42));
            eng.damageEnemy(e, tickDmg, { element: "arcane", isBasic: true, source: "style_staff_black_hole_tick" }, st);
          }
        }
      }

      if (bh.life <= 0) {
        detonateBlackHole(eng, bh, st, false);
        h.blackHoles.splice(i, 1);
      }
    }
  }

  // =========================================================================
  // 4. RENDEROWANIE 60 FPS (PNG P7.1–P7.10, ZERO ctx.shadowBlur!)
  // =========================================================================
  function drawForeground(renderer, ctx, eng, time) {
    const h = eng?.hero;
    if (!h || !renderer) return;
    const drawSheet = (src, cols, fi, x, y, w, hSz, opts = {}) => {
      if (typeof renderer.drawAnimSheet === "function") {
        return renderer.drawAnimSheet(ctx, src, cols, fi, x, y, w, hSz, opts);
      }
      const img = renderer.getImg?.(src);
      if (!img || !img.complete || img.naturalWidth <= 0) return false;
      const fw = img.naturalWidth / cols;
      const col = ((Math.floor(fi) % cols) + cols) % cols;
      ctx.save();
      ctx.translate(x, y);
      if (opts.rotation) ctx.rotate(opts.rotation);
      if (opts.flipX) ctx.scale(-1, 1);
      if (opts.additive) ctx.globalCompositeOperation = "lighter";
      if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
      ctx.drawImage(img, col * fw, 0, fw, img.naturalHeight, -w * 0.5, -hSz * (opts.anchorY ?? 0.5), w, hSz);
      ctx.restore();
      return true;
    };

    // 1. Runiczne Balisty (P7.3)
    for (const tur of h.ballistaTurrets || []) {
      const fi = tur.recoil > 0 ? Math.min(5, 3 + Math.floor((1 - tur.recoil / 0.16) * 3)) : Math.floor(time * 6) % 3;
      drawSheet("img/vfx/v3/bow_turret_ballista_sheet.png", 6, fi, tur.x, tur.y + 8, 108, 108, { anchorY: 0.85, flipX: tur.facing < 0 });
    }

    // 2. Krwawa Nić Żniwiarza (P7.5 ostrza + cienka karmazynowa nić napięcia!)
    if (h.tetherBlades && h.tetherBlades.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = 0.78;
      for (const bl of h.tetherBlades) {
        ctx.beginPath();
        ctx.moveTo(h.x, h.y - 34);
        ctx.lineTo(bl.x + (bl.offX || 0), bl.y + (bl.offY || -24));
        ctx.stroke();
      }
      ctx.restore();
      for (const bl of h.tetherBlades) {
        drawSheet("img/vfx/v3/dagger_embedded_blade_sheet.png", 6, Math.floor(time * 12 + bl.id) % 6, bl.x + (bl.offX || 0), bl.y + (bl.offY || -24), 68, 68, { anchorY: 0.5, additive: true, alpha: 0.94 });
      }
    }

    // 3. Spirala Kuźni Tytana — wirujący młot bumerangowy (P7.7)
    for (const hm of h.orbitalHammers || []) {
      const sz = hm.empowered ? 148 : 116;
      drawSheet("img/vfx/v3/hammer_orbital_throw_sheet.png", 6, Math.floor(time * 18 + hm.id) % 6, hm.x, hm.y, sz, sz, { anchorY: 0.5, rotation: hm.spin, additive: true, alpha: 0.96 });
    }

    // 4. Osobliwość Pustki — Czarne Dziury (P7.9, czysty 32-bit RGBA 8-klatkowy 2048x256, bez hacka additive!)
    for (const bh of h.blackHoles || []) {
      const sc = 1 + Math.min(6, bh.charges || 0) * 0.14;
      const sz = 195 * sc;
      drawSheet("img/vfx/v3/staff_singularity_loop_sheet.png", 8, Math.floor(time * 14 + bh.id) % 8, bh.x, bh.y - 16, sz, sz, { anchorY: 0.5, additive: false, alpha: 0.96 });
    }
  }

  return Object.freeze({
    NEW_STYLE_KEYSTONES,
    ensureState,
    clearRuntimeState,
    tryHandleBasicAttack,
    onGuardOrBurstTriggered,
    triggerTetherRip,
    update,
    drawForeground
  });
});
