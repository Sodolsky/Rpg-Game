/* Moduł Hooków Bojowych i Integracji DPS Drzewka Umiejętności PoE 2.0 (Horda Podziemi v0.9.6).
 * Odpowiada za: egzekucję 15 ekskluzywnych Stylów Broni (Cyclone, Młot Burzy z sekwencyjnymi łańcuchami, fizyczne Klony Cienia, Deszcz Strzał, Łuk Rykoszetu, Wiązka Supernowej itd.) oraz 11 Keystonów uniwersalnych z trade-offami.
 * Przyjmuje: Game.Math, Game.SkillTree oraz instancję HordeEngine i przeliczone statystyki st.
 * Eksportuje: window.Game.SkillTreeCombat (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.SkillTreeCombat = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const MathUtil = (root && root.Game && root.Game.Math)
    || (typeof require === "function" ? require("./horde_math.js") : null);
  const clamp = (MathUtil && MathUtil.clamp) || ((v, lo, hi) => Math.max(lo, Math.min(hi, v)));
  const dist = (MathUtil && MathUtil.dist) || ((x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1));

  // v0.9.6 Rebalans: wyłącznie prawdziwe żywioły łapią elemDmgPct (blood i poison to fizyka/DoT!)
  const ELEMENTAL_SET = new Set(["fire", "cold", "lightning", "arcane"]);

  function getActiveSpellChainCount(engine) {
    if (!engine || !Array.isArray(engine.spellSlots)) return 0;
    let count = 0;
    for (const sl of engine.spellSlots) {
      if (sl && sl.unlocked && sl.spellId) count++;
    }
    return count;
  }

  function hasKs(st, id) {
    return Boolean(st && st.keystones && st.keystones[id]);
  }

  function isMonolithActive(engine, st) {
    if (!hasKs(st, "single_spell_monolith")) return false;
    const count = getActiveSpellChainCount(engine);
    return count === 1 || (count === 0 && Boolean(engine && engine._previewSingleChain));
  }

  function getSpellTreeModifiers(spell, st, engine, opts = {}) {
    const s = st || {};
    const ks = s.keystones || {};
    let dmgMul = 1.0;
    let cdMul = 1.0;
    let aoeMul = 1.0;

    if (spell && ELEMENTAL_SET.has(spell.element) && (s.elemDmgPct || 0) > 0) {
      dmgMul *= 1 + s.elemDmgPct / 100;
    }

    const monolithActive = isMonolithActive(engine, s);
    if (monolithActive) {
      dmgMul *= 1.55;
      cdMul *= 0.82;
      aoeMul *= 1.25;
    }

    const bloodCovenantActive = Boolean(ks.blood_covenant);
    if (bloodCovenantActive) {
      dmgMul *= 1.35;
    }

    const maxManaVal = Math.max(0, Number(s.maxMana) || 0);
    const refCurMana = Number.isFinite(opts.liveManaAvailable)
      ? Math.max(0, opts.liveManaAvailable)
      : maxManaVal * 0.85;
    let archmageOverloadCost = 0;
    let archmageOverloadFlat = 0;
    if (ks.archmage_overload && !bloodCovenantActive && !opts.hasBloodSacrifice && maxManaVal > 0) {
      archmageOverloadCost = Math.max(0, Math.round(refCurMana * 0.12));
      archmageOverloadFlat = Math.round(archmageOverloadCost * 1.35);
    }

    return {
      dmgMul,
      cdMul,
      aoeMul,
      extraProjectiles: Math.max(0, Math.round(s.extraProjectiles || 0)),
      extraChains: Math.max(0, Math.round(s.extraChains || 0)),
      extraOrbitals: Math.max(0, Math.round(s.extraOrbitals || 0)),
      extraPierce: Math.max(0, Math.round(s.extraPierce || 0)),
      monolithActive,
      bloodCovenantActive,
      archmageOverloadCost,
      archmageOverloadFlat
    };
  }

  function tickHeroTreeTimers(engine, dt, st = null) {
    if (!engine || !engine.hero) return;
    const h = engine.hero;
    if (h.alchemistRushTimer > 0) h.alchemistRushTimer = Math.max(0, h.alchemistRushTimer - dt);
    if (h.momFlashTimer > 0) h.momFlashTimer = Math.max(0, h.momFlashTimer - dt);
    if (h.cycloneContactTimer > 0) h.cycloneContactTimer = Math.max(0, h.cycloneContactTimer - dt);
    if (h.cycloneActiveTimer > 0) {
      h.cycloneActiveTimer = Math.max(0, h.cycloneActiveTimer - dt);
      h.cycloneSpinAngle = ((h.cycloneSpinAngle || 0) + dt * 16.5) % (Math.PI * 2);
    }
    if (h.supernovaChannelSlow > 0) h.supernovaChannelSlow = Math.max(0, h.supernovaChannelSlow - dt);
    if (h.supernovaBurstCd > 0) h.supernovaBurstCd = Math.max(0, h.supernovaBurstCd - dt);
    if (h.ricochetWindTimer > 0) {
      h.ricochetWindTimer = Math.max(0, h.ricochetWindTimer - dt);
      if (h.ricochetWindTimer <= 0) h.ricochetWindStacks = 0;
    }
    if (h.anvilTimer > 0) {
      h.anvilTimer = Math.max(0, h.anvilTimer - dt);
      if (h.anvilTimer <= 0) h.anvilStacks = 0;
    }
    if (h.isMoving) {
      h.standStillTimer = 0;
      h.momentumCharge = Math.min(1.0, (h.momentumCharge || 0) + dt * 0.90);
    } else {
      h.standStillTimer = (h.standStillTimer || 0) + dt;
      if (h.standStillTimer > 0.6) {
        h.momentumCharge = 0;
      } else {
        h.momentumCharge = Math.max(0, (h.momentumCharge || 0) - dt / 1.4);
      }
    }

    const s = st || (typeof engine.getHeroStats === "function" ? engine.getHeroStats() : null);
    if (s) {
      updateSequentialChains(engine, dt, s);
      updateShadowClones(engine, dt, s);
      updateArrowRains(engine, dt, s);
    }
  }

  // =========================================================================
  // 1. MIECZ I TARCZA — WIR OSTRZY (CYCLONE), SĄD RIPOSTY, KLINGA HORYZONTU
  // =========================================================================
  function performSwordCycloneTick(engine, st) {
    if (!engine || !hasKs(st, "sword_cyclone")) return false;
    const h = engine.hero;
    const crimsonArc = typeof engine.hasBreakthrough === "function" && engine.hasBreakthrough("sword_crimson_arc");
    const reachMul = (crimsonArc ? 1.25 : 1.0) * (1 + (st.swordReachPct || 0) / 140);
    const rad = Math.round(165 * (st.aoeMult || 1) * reachMul);
    const dmg = Math.max(3, Math.round((st.attackDmg || 12) * 0.56));
    const bleedChance = 0.40;

    h.cycloneActiveTimer = 0.52;
    h.cycloneRadius = rad;
    h.cycloneSpinAngle = ((h.cycloneSpinAngle || 0) + 1.35) % (Math.PI * 2);
    if (typeof engine.playSound === "function") engine.playSound("sword");

    let hits = 0;
    let anyCrit = false;
    for (const e of [...engine.enemies]) {
      if (!e || e.hp <= 0) continue;
      if (dist(h.x, h.y, e.x, e.y) <= rad && hits < 16) {
        hits++;
        const res = engine.damageEnemy(e, dmg, {
          element: "physical",
          source: "ks_sword_cyclone",
          isBasic: true,
          applyBleed: engine.rng() < bleedChance
        }, st);
        if (res.crit) anyCrit = true;
        // Delikatne przyciąganie/szarpanie wiru (jak Cyclone!)
        if (!e.isDummy && e.rarity !== "boss") {
          const dx = h.x - e.x;
          const dy = h.y - e.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d > 48) {
            e.vx = (e.vx || 0) + (dx / d) * 28;
            e.vy = (e.vy || 0) + (dy / d) * 20;
          }
        }
      }
    }

    if (hits > 0) {
      h.cycloneContactTimer = 0.55;
      h.cycloneHitCounter = (h.cycloneHitCounter || 0) + hits;
      // Co 10. trafienie Wiru: ogromny Rozbłysk Stali 360°!
      if (h.cycloneHitCounter >= 10) {
        h.cycloneHitCounter = h.cycloneHitCounter % 10;
        const burstRad = Math.round(rad * 1.42);
        const burstDmg = Math.max(6, Math.round((st.attackDmg || 12) * 1.45));
        engine.particles.push({
          kind: "cyclone_burst",
          x: h.x,
          y: h.y - 30,
          radius: 30,
          maxRadius: burstRad,
          color: "#fb7185",
          life: 0.34,
          maxLife: 0.34
        });
        engine.spawnBurst(h.x, h.y - 32, "#fef08a", 14);
        if (typeof engine.triggerShake === "function") engine.triggerShake(0.12, 4);
        for (const e of [...engine.enemies]) {
          if (!e || e.hp <= 0) continue;
          if (dist(h.x, h.y, e.x, e.y) <= burstRad) {
            engine.damageEnemy(e, burstDmg, {
              element: "physical",
              source: "ks_sword_cyclone",
              isBasic: true,
              applyBleed: true
            }, st);
          }
        }
      }
    }
    if (typeof engine.damageTotemsInArea === "function") {
      engine.damageTotemsInArea(h.x, h.y, rad, dmg * 1.4);
    }
    if (typeof engine._checkMeleeBarrels === "function") {
      engine._checkMeleeBarrels(h.x, h.y, rad, st);
    }
    return { handled: true, anyCrit };
  }

  function onPerfectParry(engine, attacker, st) {
    if (!engine || !hasKs(st, "sword_riposte")) return false;
    const rad = Math.round(260 * (st.aoeMult || 1));
    const dmg = Math.max(6, Math.round((st.attackDmg || 12) * 3.20));
    engine.particles.push({
      kind: "riposte_judgment",
      x: engine.hero.x,
      y: engine.hero.y - 26,
      radius: 26,
      maxRadius: rad,
      color: "#facc15",
      life: 0.50,
      maxLife: 0.50
    });
    engine.spawnBurst(engine.hero.x, engine.hero.y - 28, "#facc15", 18);
    if (typeof engine.triggerShake === "function") engine.triggerShake(0.18, 6);
    engine.addFloatingText(engine.hero.x, engine.hero.y - 138, "⚔️ ZŁOTY SĄD RIPOSTY!", "#facc15", 23, 1.25);
    let hitCount = 0;
    for (const e of [...engine.enemies]) {
      if (!e || e.hp <= 0) continue;
      if (dist(engine.hero.x, engine.hero.y, e.x, e.y) <= rad) {
        hitCount++;
        engine.damageEnemy(e, dmg, {
          element: "physical",
          source: "ks_sword_riposte",
          forceCrit: true,
          applyBleed: true
        }, st);
      }
    }
    if (hitCount >= 3 && engine.hero) {
      engine.hero.guardCd = Math.max(0, (engine.hero.guardCd || 0) * 0.50);
      engine.addFloatingText(engine.hero.x, engine.hero.y - 166, "🛡️ -50% CD PARADY!", "#fef08a", 16, 1.0);
    }
    return true;
  }

  function onSwordBasicAttack(engine, st, isHeavy, aimAng, aimTarget, slashCx, slashCy) {
    if (!engine || !hasKs(st, "sword_horizon")) return false;
    // v0.9.6: KAŻDE cięcie wypuszcza szeroką przebijającą Falę Ostrza!
    const waveTarget = aimTarget || { x: engine.hero.x + Math.cos(aimAng) * 240, y: engine.hero.y + Math.sin(aimAng) * 240 };
    const waveDmg = Math.max(4, Math.round((st.attackDmg || 12) * (isHeavy ? 1.25 : 1.05)));
    engine.spawnHeroProjectile(waveTarget, {
      angle: aimAng,
      speed: 720,
      maxDist: 480,
      life: 0.78,
      dmg: waveDmg,
      color: "#38bdf8",
      radius: 36,
      element: "physical",
      spriteKey: "sword_horizon_wave",
      pierce: true,
      maxHits: 14 + (st.extraPierce || 0),
      isBasic: false,
      source: "ks_sword_horizon"
    });
    engine.spawnBurst(slashCx, slashCy, "#38bdf8", 8);
    return true;
  }

  // =========================================================================
  // 2. ŁUK — BALISTA OBLĘŻNICZA, DESZCZ STRZAŁ, ŁUK RYKOSZETU
  // =========================================================================
  function queueArrowRain(engine, x, y, st) {
    if (!engine) return;
    if (!Array.isArray(engine.arrowRains)) engine.arrowRains = [];
    const rad = Math.round(190 * (st.aoeMult || 1));
    const dmg = Math.max(5, Math.round((st.attackDmg || 12) * 1.55));
    engine.arrowRains.push({
      x,
      y,
      radius: rad,
      dmg,
      delay: 0.35,
      maxDelay: 0.35,
      impactLife: 0,
      maxImpactLife: 0.52,
      detonated: false
    });
    // Subtelny telegraf opadu strzał + dedykowany świst salwy
    if (typeof engine.playSound === "function") engine.playSound("arrow_rain_descent");
    engine.particles.push({
      kind: "ring",
      x,
      y,
      radius: rad * 0.2,
      maxRadius: rad,
      color: "#a3e635",
      life: 0.35,
      maxLife: 0.35
    });
  }

  function updateArrowRains(engine, dt, st) {
    if (!engine || !Array.isArray(engine.arrowRains) || engine.arrowRains.length === 0) return;
    for (let i = engine.arrowRains.length - 1; i >= 0; i--) {
      const ar = engine.arrowRains[i];
      if (!ar.detonated) {
        ar.delay -= dt;
        if (ar.delay <= 0) {
          ar.detonated = true;
          ar.impactLife = ar.maxImpactLife;
          if (typeof engine.playSound === "function") engine.playSound("arrow_rain_impact");
          engine.spawnBurst(ar.x, ar.y - 16, "#a3e635", 16);
          if (typeof engine.triggerShake === "function") engine.triggerShake(0.10, 3.5);
          for (const e of [...engine.enemies]) {
            if (!e || e.hp <= 0) continue;
            if (dist(ar.x, ar.y, e.x, e.y) <= ar.radius) {
              engine.damageEnemy(e, ar.dmg, {
                element: "fire",
                source: "ks_bow_arrow_rain",
                applyChill: true,
                applyBurn: true,
                allowCrit: true
              }, st);
            }
          }
        }
      } else {
        ar.impactLife -= dt;
        if (ar.impactLife <= 0) engine.arrowRains.splice(i, 1);
      }
    }
  }

  function onBowCataclysmHit(engine, enemy, x, y, st) {
    if (!engine || !hasKs(st, "bow_cataclysm_volley")) return false;
    const rad = Math.round(135 * (st.aoeMult || 1));
    const dmg = Math.max(4, Math.round((st.attackDmg || 12) * 0.55));
    engine.spawnVfxSprite("fire_wave", x, y - 18, { radius: rad * 1.1, life: 0.42 });
    engine.spawnBurst(x, y - 18, "#fb923c", 10);
    for (const o of [...engine.enemies]) {
      if (!o || o.hp <= 0) continue;
      if (dist(x, y, o.x, o.y) <= rad) {
        engine.damageEnemy(o, dmg, {
          element: "fire",
          source: "ks_bow_cataclysm",
          applyBurn: true,
          applyShock: true,
          allowCrit: true
        }, st);
      }
    }
    return true;
  }

  function onBowRicochetHit(engine, st) {
    if (!engine || !engine.hero || !hasKs(st, "bow_ricochet")) return;
    engine.hero.ricochetWindStacks = Math.min(8, (engine.hero.ricochetWindStacks || 0) + 1);
    engine.hero.ricochetWindTimer = 3.0;
  }

  // =========================================================================
  // 3. SZTYLETY — LEGION CIENI (FIZYCZNE KLONY!), TANIEC WACHLARZA, TOKSYCZNA PLAGA
  // =========================================================================
  function spawnShadowClone(engine, x, y, facing) {
    if (!engine) return null;
    if (!Array.isArray(engine.shadowClones)) engine.shadowClones = [];
    if (engine.shadowClones.length >= 2) {
      engine.shadowClones.shift();
    }
    const clone = {
      id: (engine._nextCloneId = (engine._nextCloneId || 0) + 1),
      x,
      y,
      prevX: x,
      prevY: y,
      facing: facing || 1,
      life: 5.0,
      maxLife: 5.0,
      attackCd: 0.14,
      dashTrailTimer: 0.25,
      slashFlash: 0,
      animTime: 0
    };
    engine.shadowClones.push(clone);
    engine.spawnBurst(x, y - 34, "#a855f7", 12);
    if (typeof engine.playSound === "function") engine.playSound("shadow_clone_spawn");
    return clone;
  }

  function updateShadowClones(engine, dt, st) {
    if (!engine || !Array.isArray(engine.shadowClones) || engine.shadowClones.length === 0) return;
    for (let i = engine.shadowClones.length - 1; i >= 0; i--) {
      const c = engine.shadowClones[i];
      c.life -= dt;
      c.animTime += dt;
      if (c.dashTrailTimer > 0) c.dashTrailTimer = Math.max(0, c.dashTrailTimer - dt);
      if (c.slashFlash > 0) c.slashFlash = Math.max(0, c.slashFlash - dt);
      if (c.life <= 0) {
        engine.spawnBurst(c.x, c.y - 30, "#a855f7", 8);
        engine.shadowClones.splice(i, 1);
        continue;
      }

      c.attackCd -= dt;
      if (c.attackCd <= 0) {
        // Znajdź najbliższego żywego wroga w 380px (lub manekina w Kryjówce)
        const pool = engine.state === "hideout"
          ? (Array.isArray(engine.hideoutDummies) && engine.hideoutDummies.length > 0 ? engine.hideoutDummies : (engine.hideoutDummy ? [engine.hideoutDummy] : []))
          : (engine.enemies || []);
        let best = null;
        let bestD = 380;
        for (const e of pool) {
          if (!e || e.hp <= 0) continue;
          const d = dist(c.x, c.y, e.x, e.y);
          if (d < bestD) { bestD = d; best = e; }
        }
        if (best) {
          c.prevX = c.x;
          c.prevY = c.y;
          const ang = Math.atan2(best.y - c.y, best.x - c.x);
          const offDist = Math.min(44, Math.max(24, (best.size || 64) * 0.42));
          c.x = best.x - Math.cos(ang) * offDist;
          c.y = best.y - Math.sin(ang) * (offDist * 0.65);
          c.facing = best.x >= c.x ? 1 : -1;
          c.dashTrailTimer = 0.28;
          c.slashFlash = 0.22;
          c.attackCd = 0.65;

          // Wizualne X-cięcie klona cienia!
          engine.particles.push({
            kind: "dagger_x",
            x: best.x,
            y: best.y - 32,
            facing: c.facing,
            angle: ang,
            radius: 76,
            color: "#c084fc",
            enchantColor: "#a855f7",
            enchantAccent: "#f5d0fe",
            life: 0.22,
            maxLife: 0.22
          });
          engine.spawnBurst(best.x, best.y - 32, "#c084fc", 9);

          // Seria 2 szybkich cięć Klona (55% Ataku każde, mogą krytować i nakładać Krwawienie!)
          const cloneDmg = Math.max(3, Math.round((st.attackDmg || 12) * 0.55));
          for (let s = 0; s < 2; s++) {
            if (best.hp <= 0) break;
            engine.damageEnemy(best, cloneDmg, {
              element: "physical",
              source: "ks_daggers_shadow_clone",
              isBasic: false,
              allowCrit: true,
              applyBleed: s === 1
            }, st);
          }
        } else {
          // Orbituj blisko bohatera gdy brak wrogów
          const targetX = engine.hero.x + (i === 0 ? -58 : 58);
          const targetY = engine.hero.y + 8;
          c.x += (targetX - c.x) * Math.min(1, dt * 6);
          c.y += (targetY - c.y) * Math.min(1, dt * 6);
          c.facing = engine.hero.facing || 1;
          c.attackCd = 0.25;
        }
      }
    }
  }

  function onDaggerAttackComplete(engine, st, isHeavy, anyCrit, aimAng, aimTarget, hitEnemies) {
    if (!engine) return false;
    let triggered = false;

    // 1. LEGION CIENI (daggers_shadow_clone): co 2. atak krytyczny lub Krok Cienia przywołuje FIZYCZNEGO Klona Cienia!
    if (hasKs(st, "daggers_shadow_clone") || hasKs(st, "daggers_phantom")) {
      const h = engine.hero;
      const shadowStepActive = (h.shadowStepBuff || 0) > 0;
      if (anyCrit) h.shadowCloneCritCount = (h.shadowCloneCritCount || 0) + 1;
      const shouldSpawn = shadowStepActive || (anyCrit && (h.shadowCloneCritCount || 0) >= 2);
      if (shouldSpawn) {
        if (anyCrit && (h.shadowCloneCritCount || 0) >= 2) h.shadowCloneCritCount = 0;
        const spawnX = h.x + Math.cos(aimAng) * 52 + (engine.rng() - 0.5) * 32;
        const spawnY = h.y + Math.sin(aimAng) * 32 + (engine.rng() - 0.5) * 24;
        spawnShadowClone(engine, spawnX, spawnY, h.facing || 1);
        triggered = true;
      }
    }

    // 2. TANIEC WACHLARZA (daggers_fan): wachlarz 5 zbalansowanych sztyletów na KAŻDYM ataku + Pierścień 12 Sztyletów 360° co 3. atak!
    if (hasKs(st, "daggers_fan")) {
      const fanTarget = aimTarget || { x: engine.hero.x + Math.cos(aimAng) * 220, y: engine.hero.y + Math.sin(aimAng) * 220 };
      const fanDmg = Math.max(3, Math.round((st.attackDmg || 12) * 0.42));
      const count = 5;
      for (let i = 0; i < count; i++) {
        const spread = ((i / (count - 1)) - 0.5) * 0.54;
        engine.spawnHeroProjectile(fanTarget, {
          angle: aimAng + spread,
          speed: 780,
          maxDist: 360,
          life: 0.54,
          dmg: fanDmg,
          color: "#fb7185",
          radius: 12,
          element: "physical",
          spriteKey: "dagger_fan_blade",
          pierce: true,
          maxHits: 3 + Math.min(1, st.extraPierce || 0),
          applyBleed: true,
          source: "ks_daggers_fan"
        });
      }
      if (isHeavy) {
        // Co 3. atak: spektakularny PIERŚCIEŃ 12 SZTYLETÓW 360°!
        const ringCount = 12;
        const ringDmg = Math.max(3, Math.round((st.attackDmg || 12) * 0.48));
        for (let i = 0; i < ringCount; i++) {
          const a = (i / ringCount) * Math.PI * 2;
          engine.spawnHeroProjectile(fanTarget, {
            angle: a,
            speed: 740,
            maxDist: 340,
            life: 0.52,
            dmg: ringDmg,
            color: "#f43f5e",
            radius: 12,
            element: "physical",
            spriteKey: "dagger_fan_blade",
            pierce: true,
            maxHits: 3,
            applyBleed: true,
            source: "ks_daggers_fan"
          });
        }
        engine.spawnBurst(engine.hero.x, engine.hero.y - 34, "#fb7185", 12);
      }
      triggered = true;
    }

    return triggered;
  }

  // =========================================================================
  // 4. MŁOT DWURĘCZNY — MŁOT BURZY (SEKWENCYJNE ŁAŃCUCHY!), KATAKLIZM, KOWADŁO KOLOSSA
  // =========================================================================
  function queueSequentialChainLightning(engine, originX, originY, maxJumps, dmg, st, initialVisited = null) {
    if (!engine || maxJumps <= 0) return false;
    if (!Array.isArray(engine.queuedChainJumps)) engine.queuedChainJumps = [];
    const visited = initialVisited ? new Set(initialVisited) : new Set();

    // Znajdź pierwszy cel natychmiast i odpal 1. skok od razu, a kolejne co 0.045s!
    const hopNow = (fx, fy, jumpsLeft) => {
      if (jumpsLeft <= 0) return;
      const pool = engine.state === "hideout"
        ? (Array.isArray(engine.hideoutDummies) && engine.hideoutDummies.length > 0 ? engine.hideoutDummies : (engine.hideoutDummy ? [engine.hideoutDummy] : []))
        : (engine.enemies || []);
      let best = null;
      let bestD = 340;
      for (const e of pool) {
        if (!e || e.hp <= 0 || visited.has(e.id)) continue;
        const d = dist(fx, fy, e.x, e.y);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (!best) return;
      visited.add(best.id);
      engine.lightningBolts.push({
        x1: fx,
        y1: fy - 24,
        x2: best.x,
        y2: best.y - 28,
        color: "#fde047",
        thick: true,
        life: 0.34,
        maxLife: 0.34
      });
      engine.spawnVfxSprite("lightning_burst", best.x, best.y - 26, { radius: 74, life: 0.28 });
      engine.spawnBurst(best.x, best.y - 26, "#fde047", 8);
      engine.damageEnemy(best, dmg, {
        element: "lightning",
        applyShock: true,
        shockAmp: 0.30,
        allowCrit: true,
        source: "ks_hammer_thunder"
      }, st);
      if (jumpsLeft > 1) {
        engine.queuedChainJumps.push({
          fromX: best.x,
          fromY: best.y,
          jumpsLeft: jumpsLeft - 1,
          dmg,
          visited,
          timer: 0.045
        });
      }
    };

    hopNow(originX, originY, maxJumps);
    return true;
  }

  function updateSequentialChains(engine, dt, st) {
    if (!engine || !Array.isArray(engine.queuedChainJumps) || engine.queuedChainJumps.length === 0) return;
    for (let i = engine.queuedChainJumps.length - 1; i >= 0; i--) {
      const q = engine.queuedChainJumps[i];
      q.timer -= dt;
      if (q.timer <= 0) {
        engine.queuedChainJumps.splice(i, 1);
        queueSequentialChainLightning(engine, q.fromX, q.fromY, q.jumpsLeft, q.dmg, st, q.visited);
      }
    }
  }

  function onHammerBasicAttack(engine, st, isHeavy, isMomentum, slamX, slamY, slamRadius, dmgMult, aimAng = 0) {
    if (!engine) return false;
    let fired = false;

    // 1. MŁOT BURZY (hammer_thunder_wrath): KAŻDY cios wypuszcza sekwencyjny Łańcuch Piorunów po 5+ wrogach!
    if (hasKs(st, "hammer_thunder_wrath")) {
      const boltDmg = Math.max(4, Math.round((st.attackDmg || 12) * 0.46));
      const hops = 5 + (st.extraChains || 0);
      queueSequentialChainLightning(engine, slamX, slamY, hops, boltDmg, st);
      fired = true;

      // Ciężki cios / Pęd Kolosa zostawia Burzowy Wstrząs Wtórny odpalający drugą kaskadę piorunów (w hordzie)!
      if (isHeavy || isMomentum) {
        const hasCrowd = (engine.enemies || []).filter((e) => e && e.hp > 0 && dist(slamX, slamY, e.x, e.y) <= 360).length >= 2;
        engine.aftershocks.push({
          x: slamX,
          y: slamY,
          radius: Math.round(slamRadius * 1.05),
          dmg: Math.max(4, Math.round((st.attackDmg || 12) * dmgMult * 0.62)),
          timer: 0.40,
          vfxKey: "lightning_burst",
          color: "#fde047",
          triggerStormChain: hasCrowd,
          opts: {
            element: "lightning",
            applySunder: 1,
            applyShock: true,
            shockAmp: 0.30,
            source: "ks_hammer_aftershock"
          }
        });
      }
    }

    // 2. KOWADŁO KOLOSSA (hammer_anvil): ciężkie ciosy również ładują Furię Kowadła (do 5 stosów!)
    if (hasKs(st, "hammer_anvil") && (isHeavy || isMomentum)) {
      addAnvilStack(engine, st, 1);
      fired = true;
    }

    if (!isHeavy && !isMomentum) return fired;

    // 3. KATAKLIZM TEKTONICZNY (hammer_tectonic): Kaskada 3 rosnących Kraterów w linii przed bohaterem!
    if (hasKs(st, "hammer_tectonic")) {
      const stepX = Math.cos(aimAng);
      const stepY = Math.sin(aimAng);
      const steps = [
        { dist: 0, rad: Math.round(140 * (st.aoeMult || 1)), mul: 0.75, delay: 0.24 },
        { dist: 105, rad: Math.round(185 * (st.aoeMult || 1)), mul: 0.90, delay: 0.50 },
        { dist: 210, rad: Math.round(230 * (st.aoeMult || 1)), mul: 1.10, delay: 0.76 }
      ];
      for (const cs of steps) {
        engine.aftershocks.push({
          x: slamX + stepX * cs.dist,
          y: slamY + stepY * cs.dist,
          radius: cs.rad,
          dmg: Math.max(5, Math.round((st.attackDmg || 12) * dmgMult * cs.mul)),
          timer: cs.delay,
          vfxKey: null,
          color: "#fb923c",
          opts: {
            element: "physical",
            applySunder: 2,
            applyStun: 0.60,
            source: "ks_hammer_aftershock"
          }
        });
      }
      fired = true;
    } else {
      // Zwykłe Sejsmiczne Echo (+1 Wstrząs Wtórny z Notable)
      const extraShocks = Math.max(0, Math.round(st.extraAftershocks || 0));
      if (extraShocks > 0) {
        for (let i = 0; i < extraShocks; i++) {
          engine.aftershocks.push({
            x: slamX,
            y: slamY,
            radius: Math.round(slamRadius * (0.95 + i * 0.14)),
            dmg: Math.max(4, Math.round((st.attackDmg || 12) * dmgMult * (0.70 + i * 0.10))),
            timer: 0.42 + i * 0.34,
            vfxKey: hasKs(st, "hammer_thunder_wrath") ? "lightning_burst" : null,
            color: hasKs(st, "hammer_thunder_wrath") ? "#fde047" : "#fb923c",
            opts: {
              element: hasKs(st, "hammer_thunder_wrath") ? "lightning" : "physical",
              applySunder: 1,
              applyShock: hasKs(st, "hammer_thunder_wrath"),
              shockAmp: hasKs(st, "hammer_thunder_wrath") ? 0.30 : 0.25,
              source: "ks_hammer_aftershock"
            }
          });
        }
        fired = true;
      }
    }
    return fired;
  }

  function addAnvilStack(engine, st, amount = 1) {
    if (!engine || !hasKs(st, "hammer_anvil")) return false;
    engine.hero.anvilStacks = Math.min(5, (engine.hero.anvilStacks || 0) + amount);
    engine.hero.anvilTimer = 7.0;
    if (engine.hero.anvilStacks >= 5) {
      engine.hero.anvilStacks = 0;
      const rad = Math.round(220 * (st.aoeMult || 1));
      const dmg = Math.max(6, Math.round((st.attackDmg || 12) * 2.40));
      const cap = typeof engine.getHeroBarrierCap === "function" ? engine.getHeroBarrierCap(st) : (engine.hero.maxHp * 0.45);
      engine.hero.barrier = Math.min(cap, (engine.hero.barrier || 0) + Math.round((engine.hero.maxHp || 130) * 0.18));
      engine.particles.push({
        kind: "anvil_burst",
        x: engine.hero.x,
        y: engine.hero.y - 24,
        radius: 26,
        maxRadius: rad,
        color: "#fb923c",
        life: 0.48,
        maxLife: 0.48
      });
      engine.spawnBurst(engine.hero.x, engine.hero.y - 24, "#fb923c", 18);
      if (typeof engine.playSound === "function") engine.playSound("hammer_anvil_wave");
      if (typeof engine.triggerShake === "function") engine.triggerShake(0.18, 6);
      engine.addFloatingText(engine.hero.x, engine.hero.y - 134, "🪨 FALA KOLOSSA 360°!", "#fb923c", 22, 1.2);
      for (const e of [...engine.enemies]) {
        if (!e || e.hp <= 0) continue;
        if (dist(engine.hero.x, engine.hero.y, e.x, e.y) <= rad) {
          engine.damageEnemy(e, dmg, { element: "physical", applyStun: 1.2, applySunder: 2, source: "ks_hammer_anvil" }, st);
        }
      }
      return true;
    }
    return false;
  }

  function onHeroHitOrBlock(engine, st) {
    return addAnvilStack(engine, st, 1);
  }

  // =========================================================================
  // 5. KOSTUR ŻYWIOŁÓW — PRYZMAT KONWERGENCJI, WIĄZKA SUPERNOWEJ, CHÓR ECHA
  // =========================================================================
  function applyStaffPrismToProj(engine, st, projCfg) {
    if (!engine || !hasKs(st, "staff_prism") || !projCfg) return projCfg;
    const idx = (engine.hero.prismIdx || 0) % 3;
    engine.hero.prismIdx = (idx + 1) % 3;
    projCfg.spriteKey = "staff_prism_bolt";
    projCfg.prismIdx = idx;
    if (idx === 0) {
      projCfg.element = "fire";
      projCfg.color = "#fb923c";
      projCfg.applyBurn = true;
    } else if (idx === 1) {
      projCfg.element = "cold";
      projCfg.color = "#67e8f9";
      projCfg.applyChill = true;
    } else {
      projCfg.element = "lightning";
      projCfg.color = "#fde047";
      projCfg.applyShock = true;
      projCfg.prismTriadDischarge = true; // 3. strzał zamyka triadę i odpala Wyładowanie Pryzmatu!
    }
    return projCfg;
  }

  function onStaffPrismDischarge(engine, x, y, st) {
    if (!engine || !hasKs(st, "staff_prism")) return false;
    const rad = Math.round(170 * (st.aoeMult || 1));
    const dmg = Math.max(5, Math.round((st.spellPower || 12) * 1.15));
    engine.spawnVfxSprite("arcane_nova", x, y - 20, { radius: rad * 1.05, life: 0.45 });
    engine.spawnBurst(x, y - 20, "#38bdf8", 12);
    for (const e of [...engine.enemies]) {
      if (!e || e.hp <= 0) continue;
      if (dist(x, y, e.x, e.y) <= rad) {
        engine.damageEnemy(e, dmg, {
          element: "lightning",
          applyBurn: true,
          applyShock: true,
          applyChill: true,
          source: "ks_staff_prism"
        }, st);
      }
    }
    return true;
  }

  function performStaffSupernovaBeam(engine, st, aimAng, aimTarget) {
    if (!engine || !hasKs(st, "staff_supernova")) return false;
    const h = engine.hero;
    const beamLen = 620;
    const beamHalfW = 34;
    const startX = h.x + Math.cos(aimAng) * 28;
    const startY = h.y - 44 + Math.sin(aimAng) * 18;
    const endX = startX + Math.cos(aimAng) * beamLen;
    const endY = startY + Math.sin(aimAng) * beamLen;

    // Trade-Off: 4 Many/s (proporcjonalnie do 1/APS) + -15% ruchu przez 0.45s
    const manaSpend = Math.max(1, Math.round(4 / Math.max(0.6, st.aps || 1.2)));
    let lowManaMul = 1.0;
    if ((h.mana || 0) >= manaSpend) {
      h.mana = Math.max(0, (h.mana || 0) - manaSpend);
    } else {
      h.mana = 0;
      lowManaMul = 0.65;
    }
    h.supernovaChannelSlow = 0.45;

    // Gruby, epicki animowany Promień Tajemny (wypinany przez drawBeams z focused_beam_sheet!)
    engine.beams.push({
      x1: startX,
      y1: startY,
      x2: endX,
      y2: endY,
      width: 34,
      color: "#c084fc",
      coreColor: "#fef08a",
      isSupernovaBeam: true,
      life: 0.34,
      maxLife: 0.34
    });

    const dmg = Math.max(5, Math.round((st.spellPower || 12) * 1.15 * lowManaMul));
    const ux = Math.cos(aimAng);
    const uy = Math.sin(aimAng);
    let lastHitPos = aimTarget && Number.isFinite(aimTarget.x)
      ? { x: aimTarget.x, y: aimTarget.y }
      : { x: startX + ux * 360, y: startY + uy * 360 };
    let anyCrit = false;
    let firstHitPos = null;

    for (const e of [...engine.enemies]) {
      if (!e || e.hp <= 0) continue;
      const rx = e.x - startX;
      const ry = (e.y - 30) - startY;
      const proj = rx * ux + ry * uy;
      if (proj < -15 || proj > beamLen + 25) continue;
      const perp = Math.abs(-rx * uy + ry * ux);
      if (perp <= beamHalfW + Math.min(30, (e.size || 64) * 0.35)) {
        if (!firstHitPos) firstHitPos = { x: e.x, y: e.y };
        lastHitPos = { x: e.x, y: e.y };
        const res = engine.damageEnemy(e, dmg, {
          element: "arcane",
          source: "ks_staff_supernova",
          isBasic: true,
          applySunder: 1
        }, st);
        if (res.crit) anyCrit = true;
      }
    }
    // Wiązka Supernowej niszczy także Totemy, Beczki Prochu i segmenty Klatek na swojej linii!
    for (const tm of [...(engine.totems || [])]) {
      if (!tm || tm.hp <= 0) continue;
      const rx = tm.x - startX, ry = (tm.y - 26) - startY;
      const proj = rx * ux + ry * uy;
      if (proj >= -15 && proj <= beamLen + 25 && Math.abs(-rx * uy + ry * ux) <= beamHalfW + 26) {
        if (typeof engine.damageTotem === "function") engine.damageTotem(tm, dmg);
      }
    }
    for (const prop of [...(engine.arenaProps || [])]) {
      if (!prop || !prop.active || prop.kind !== "barrel") continue;
      const rx = prop.x - startX, ry = (prop.y - 16) - startY;
      const proj = rx * ux + ry * uy;
      if (proj >= -15 && proj <= beamLen + 25 && Math.abs(-rx * uy + ry * ux) <= beamHalfW + (prop.radius || 22)) {
        if (typeof engine.detonateBarrel === "function") engine.detonateBarrel(prop, st);
      }
    }
    if (typeof engine.damageCageSegmentsInArea === "function") {
      engine.damageCageSegmentsInArea(startX + ux * Math.min(260, beamLen * 0.5), startY + uy * Math.min(260, beamLen * 0.5), Math.min(280, beamLen * 0.5), 1, st);
    }

    // Co 1.2s na czubku/pierwszym celu wybucha OGROMNA SUPERNOWA 185px!
    if ((h.supernovaBurstCd || 0) <= 0) {
      h.supernovaBurstCd = 1.2;
      const cx = (firstHitPos || lastHitPos).x;
      const cy = (firstHitPos || lastHitPos).y;
      const rad = Math.round(185 * (st.aoeMult || 1));
      const novaDmg = Math.max(6, Math.round((st.spellPower || 12) * 1.50 * lowManaMul));
      engine.particles.push({
        kind: "supernova_core",
        x: cx,
        y: cy - 22,
        radius: 28,
        maxRadius: rad,
        color: "#c084fc",
        life: 0.56,
        maxLife: 0.56
      });
      engine.spawnBurst(cx, cy - 22, "#fef08a", 18);
      if (typeof engine.playSound === "function") engine.playSound("supernova_boom");
      if (typeof engine.triggerShake === "function") engine.triggerShake(0.14, 5);
      engine.addFloatingText(cx, cy - 92, "☀️ SUPERNOWA!", "#fde047", 20, 0.95);
      for (const e of [...engine.enemies]) {
        if (!e || e.hp <= 0) continue;
        if (dist(cx, cy, e.x, e.y) <= rad) {
          engine.damageEnemy(e, novaDmg, {
            element: "arcane",
            source: "ks_staff_supernova",
            applySunder: 1
          }, st);
        }
      }
      if (typeof engine.damageTotemsInArea === "function") engine.damageTotemsInArea(cx, cy, rad, novaDmg);
      if (typeof engine.damageCageSegmentsInArea === "function") engine.damageCageSegmentsInArea(cx, cy, rad, 1, st);
      if (typeof engine._checkMeleeBarrels === "function") engine._checkMeleeBarrels(cx, cy, rad, st);
    }
    return { handled: true, anyCrit };
  }

  // v0.9.6+: CIĄGŁA WIĄZKA SUPERNOWEJ (styl Disintegrate z Diablo 3!) — nie czeka na cooldown broni,
  // utrzymuje ciągły przebijający strumień energii z płynnym śledzeniem celu/kursora, narastającą mocą
  // (do +25% po 1.5s ciągłego kanałowania), tikami obrażeń co 0.12s (skalowane APS) i Supernową co 1.2s!
  function updateStaffSupernovaChannel(engine, dt, st, opts = {}) {
    if (!engine || !engine.hero) return false;
    const h = engine.hero;
    if (!st || st.weaponClass !== "staff" || !hasKs(st, "staff_supernova")) {
      h.supernovaBeam = null;
      h.supernovaRampTime = 0;
      return false;
    }

    const cursorActive = typeof engine.isCursorAimActive === "function" && engine.isCursorAimActive();
    const autoTarget = opts.target !== undefined ? opts.target : (typeof engine.pickTarget === "function" ? engine.pickTarget() : null);
    const hasTargets = Boolean(
      (engine.enemies && engine.enemies.length > 0) ||
      (engine.totems && engine.totems.length > 0) ||
      (typeof engine.isHeroInsideActiveCage === "function" && engine.isHeroInsideActiveCage())
    );
    const shouldChannel = opts.forceActive || (cursorActive ? hasTargets : Boolean(autoTarget));
    if (!shouldChannel) {
      h.supernovaBeam = null;
      h.supernovaRampTime = Math.max(0, (h.supernovaRampTime || 0) - dt * 1.8);
      h.supernovaTickTimer = 0;
      return false;
    }

    const aimCtx = cursorActive && typeof engine.getAimContext === "function" ? engine.getAimContext(autoTarget) : null;
    const aimTarget = (aimCtx && aimCtx.isCursor) ? aimCtx.pseudoTarget : (autoTarget || null);
    const targetAng = (aimCtx && Number.isFinite(aimCtx.angle))
      ? aimCtx.angle
      : (aimTarget && Number.isFinite(aimTarget.x))
        ? Math.atan2((aimTarget.y - 26) - (h.y - 44), aimTarget.x - h.x)
        : (h.facing >= 0 ? 0 : Math.PI);

    // Płynne obracanie wiązki ku kursorowi / kolejnemu celowi (Disintegrate sweep!)
    if (!h.supernovaBeam || !Number.isFinite(h.supernovaBeam.angle)) {
      h.supernovaBeamAngle = targetAng;
    } else {
      let diff = targetAng - (h.supernovaBeamAngle ?? targetAng);
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turnRate = cursorActive ? 18 : 11;
      h.supernovaBeamAngle = (h.supernovaBeamAngle ?? targetAng) + diff * Math.min(1, dt * turnRate);
    }
    const beamAng = h.supernovaBeamAngle;
    const ux = Math.cos(beamAng);
    const uy = Math.sin(beamAng);
    if (Math.abs(ux) > 0.12 && !h.isMoving) {
      h.facing = ux >= 0 ? 1 : -1;
      h.bodyFacing = h.facing;
    }

    // Trade-Off: ciągły pobór 12 Many/s + -15% ruchu podczas kanałowania (przy 0 Many moc 65%, wiązka nie gaśnie)
    const manaDrain = 12.0 * dt;
    let lowManaMul = 1.0;
    if ((h.mana || 0) >= manaDrain) {
      h.mana = Math.max(0, (h.mana || 0) - manaDrain);
    } else {
      h.mana = 0;
      lowManaMul = 0.65;
    }
    h.supernovaChannelSlow = 0.22;
    h.supernovaRampTime = Math.min(1.5, (h.supernovaRampTime || 0) + dt);
    const rampPct = h.supernovaRampTime / 1.5; // 0..1 -> do +25% mocy wiązki!
    const rampMul = 1 + rampPct * 0.25;

    const beamLen = 640;
    const beamHalfW = 32 + rampPct * 6;
    const startX = h.x + ux * 30;
    const startY = h.y - 44 + uy * 18;
    const endX = startX + ux * beamLen;
    const endY = startY + uy * beamLen;

    // Punkt ogniskowy (pierwszy trafiony wróg na drodze promienia lub punkt kursora/celu)
    let firstHitPos = null;
    let firstProj = Infinity;
    for (const e of (engine.enemies || [])) {
      if (!e || e.hp <= 0) continue;
      const rx = e.x - startX;
      const ry = (e.y - 30) - startY;
      const proj = rx * ux + ry * uy;
      if (proj < -12 || proj > beamLen + 25) continue;
      const perp = Math.abs(-rx * uy + ry * ux);
      if (perp <= beamHalfW + Math.min(30, (e.size || 64) * 0.35) && proj < firstProj) {
        firstProj = proj;
        firstHitPos = { x: e.x, y: e.y - 24 };
      }
    }
    const focalX = firstHitPos ? firstHitPos.x : (aimTarget && Number.isFinite(aimTarget.x) ? startX + ux * clamp(dist(startX, startY, aimTarget.x, aimTarget.y), 90, beamLen) : startX + ux * 380);
    const focalY = firstHitPos ? firstHitPos.y : (aimTarget && Number.isFinite(aimTarget.y) ? startY + uy * clamp(dist(startX, startY, aimTarget.x, aimTarget.y), 90, beamLen) : startY + uy * 380);

    // Ciągły stan wizualny wiązki renderowany 60 FPS przez drawSupernovaChannelBeam
    const novaCd = Math.max(0, h.supernovaBurstCd || 0);
    h.supernovaBeam = {
      active: true,
      x1: startX,
      y1: startY,
      x2: endX,
      y2: endY,
      focalX,
      focalY,
      hasHit: Boolean(firstHitPos),
      angle: beamAng,
      width: 28 + rampPct * 12,
      intensity: rampPct,
      chargePct: clamp(1 - novaCd / 1.2, 0, 1),
      lowMana: lowManaMul < 1.0
    };

    // Animacja postaci + subtelny, dławiony dźwięk strumienia co 0.45s
    if (!h.isMoving && (h.anim === "idle" || h.anim === "walk")) {
      engine.setHeroAnim("cast_arcane", 0.18);
    }
    h.supernovaSfxCd = Math.max(0, (h.supernovaSfxCd || 0) - dt);
    if (h.supernovaSfxCd <= 0) {
      h.supernovaSfxCd = 1.75;
      if (typeof engine.playSound === "function") engine.playSound("supernova_beam_loop");
    }

    // Ciągłe tiki obrażeń co 0.12s (8.33/s, obrażenia skalowane APS — dokładnie jak Disintegrate!)
    const TICK_INTERVAL = 0.12;
    h.supernovaTickTimer = (h.supernovaTickTimer || 0) + dt;
    let didDamage = false;
    while (h.supernovaTickTimer >= TICK_INTERVAL) {
      h.supernovaTickTimer -= TICK_INTERVAL;
      h.supernovaTickCount = (h.supernovaTickCount || 0) + 1;
      const tickDmg = Math.max(2, Math.round((st.spellPower || 12) * 1.15 * Math.max(0.6, st.aps || 1.2) * TICK_INTERVAL * rampMul * lowManaMul));
      let anyHit = false;
      let anyCrit = false;
      let hitTargetRef = null;

      for (const e of [...(engine.enemies || [])]) {
        if (!e || e.hp <= 0) continue;
        const rx = e.x - startX;
        const ry = (e.y - 30) - startY;
        const proj = rx * ux + ry * uy;
        if (proj < -15 || proj > beamLen + 25) continue;
        const perp = Math.abs(-rx * uy + ry * ux);
        if (perp <= beamHalfW + Math.min(30, (e.size || 64) * 0.35)) {
          anyHit = true;
          if (!hitTargetRef) hitTargetRef = e;
          const res = engine.damageEnemy(e, tickDmg, {
            element: "arcane",
            source: "ks_staff_supernova",
            isBasic: true,
            skipCritTrigger: true,
            applySunder: (h.supernovaTickCount % 3 === 0) ? 1 : 0
          }, st);
          if (res.crit) anyCrit = true;
          if (e.isDummy) {
            e.wobble = (h.x <= e.x ? 1 : -1) * 0.16;
            e.hitRecoilTimer = Math.max(e.hitRecoilTimer || 0, 0.25);
          }
        }
      }
      // Niszcz totemy, beczki, klatki i interaktywne obiekty Aktu II wzdłuż wiązki!
      for (const tm of [...(engine.totems || [])]) {
        if (!tm || tm.hp <= 0) continue;
        const rx = tm.x - startX, ry = (tm.y - 26) - startY;
        const proj = rx * ux + ry * uy;
        if (proj >= -15 && proj <= beamLen + 25 && Math.abs(-rx * uy + ry * ux) <= beamHalfW + 26) {
          if (typeof engine.damageTotem === "function") engine.damageTotem(tm, tickDmg);
        }
      }
      for (const prop of [...(engine.arenaProps || [])]) {
        if (!prop || !prop.active || prop.kind !== "barrel") continue;
        const rx = prop.x - startX, ry = (prop.y - 16) - startY;
        const proj = rx * ux + ry * uy;
        if (proj >= -15 && proj <= beamLen + 25 && Math.abs(-rx * uy + ry * ux) <= beamHalfW + (prop.radius || 22)) {
          if (typeof engine.detonateBarrel === "function") engine.detonateBarrel(prop, st);
        }
      }
      if (typeof engine.damageCageSegmentsInArea === "function" && h.supernovaTickCount % 3 === 0) {
        engine.damageCageSegmentsInArea(startX + ux * Math.min(280, beamLen * 0.5), startY + uy * Math.min(280, beamLen * 0.5), 290, 1, st);
      }
      if (typeof engine._notifyAct2BeamHit === "function") {
        engine._notifyAct2BeamHit(startX, startY, endX, endY, beamHalfW, st);
      }

      if (anyHit) {
        didDamage = true;
        if (h.supernovaTickCount % 3 === 0 && typeof engine.applyTriggerEvent === "function") {
          engine.applyTriggerEvent("hit", st, hitTargetRef || aimTarget);
        }
        // v0.9.8 P0 Balance Fix: ICD 0.40s na crit-trigger z ciągłej wiązki (zapobiega pętli 6.5M DPS z trig_crit_reset!)
        const nowT = engine.time || 0;
        if (anyCrit && (nowT - (h._supernovaCritTrigAt || -9)) >= 0.40 && typeof engine.applyTriggerEvent === "function") {
          h._supernovaCritTrigAt = nowT;
          engine.applyTriggerEvent("crit", st, hitTargetRef || aimTarget);
        }
      }

      // Co 1.2s w punkcie ogniskowym wybucha OGROMNA SUPERNOWA 185px!
      if ((h.supernovaBurstCd || 0) <= 0) {
        h.supernovaBurstCd = 1.2;
        const cx = focalX;
        const cy = focalY + 22;
        const rad = Math.round(185 * (st.aoeMult || 1));
        const novaDmg = Math.max(6, Math.round((st.spellPower || 12) * 1.50 * rampMul * lowManaMul));
        engine.particles.push({
          kind: "supernova_core",
          x: cx,
          y: cy - 22,
          radius: 28,
          maxRadius: rad,
          color: "#c084fc",
          life: 0.56,
          maxLife: 0.56
        });
        engine.spawnBurst(cx, cy - 22, "#fef08a", 18);
        if (typeof engine.playSound === "function") engine.playSound("supernova_boom");
        if (typeof engine.triggerShake === "function") engine.triggerShake(0.14, 5);
        engine.addFloatingText(cx, cy - 92, "☀️ SUPERNOWA!", "#fde047", 20, 0.95);
        for (const e of [...(engine.enemies || [])]) {
          if (!e || e.hp <= 0) continue;
          if (dist(cx, cy, e.x, e.y) <= rad) {
            engine.damageEnemy(e, novaDmg, {
              element: "arcane",
              source: "ks_staff_supernova",
              applySunder: 1
            }, st);
          }
        }
        if (typeof engine.damageTotemsInArea === "function") engine.damageTotemsInArea(cx, cy, rad, novaDmg);
        if (typeof engine.damageCageSegmentsInArea === "function") engine.damageCageSegmentsInArea(cx, cy, rad, 1, st);
        if (typeof engine._checkMeleeBarrels === "function") engine._checkMeleeBarrels(cx, cy, rad, st);
      }
    }
    return { active: true, didDamage };
  }

  function onStaffSupernova(engine, st, isHeavy, aimTarget) {
    // Zachowane dla wstecznej kompatybilności testów; główna logika w performStaffSupernovaBeam
    if (!engine || !isHeavy || !hasKs(st, "staff_supernova")) return false;
    const cx = aimTarget && Number.isFinite(aimTarget.x) ? aimTarget.x : engine.hero.x;
    const cy = aimTarget && Number.isFinite(aimTarget.y) ? aimTarget.y : engine.hero.y;
    const rad = Math.round(185 * (st.aoeMult || 1));
    const dmg = Math.max(6, Math.round((st.spellPower || 12) * 1.50));
    engine.particles.push({ kind: "supernova_core", x: cx, y: cy - 22, radius: 28, maxRadius: rad, color: "#c084fc", life: 0.56, maxLife: 0.56 });
    engine.spawnBurst(cx, cy - 22, "#c084fc", 14);
    for (const e of [...engine.enemies]) {
      if (!e || e.hp <= 0) continue;
      if (dist(cx, cy, e.x, e.y) <= rad) {
        engine.damageEnemy(e, dmg, { element: "arcane", source: "ks_staff_supernova", applySunder: 1 }, st);
      }
    }
    return true;
  }

  function onSpellCastComplete(engine, st, aimTarget) {
    if (!engine || !hasKs(st, "staff_archmage_choir")) return false;
    const target = aimTarget || engine.pickTarget();
    if (!target) return false;
    const dmg = Math.max(4, Math.round((st.spellPower || 12) * 0.75));
    // v0.9.6 Chór Echa: 2 samonaprowadzające, przeskakujące Iskry Tajemne!
    const baseAng = Math.atan2((target.y - 34) - (engine.hero.y - 44), target.x - engine.hero.x);
    for (const off of [-0.32, 0.32]) {
      engine.spawnHeroProjectile(target, {
        angle: baseAng + off,
        speed: 640,
        dmg,
        color: "#c084fc",
        radius: 11,
        element: "arcane",
        homing: true,
        turnRate: 7.5,
        bounces: 1 + (st.extraStaffBounces || 0),
        source: "ks_staff_choir"
      });
    }
    return true;
  }

  // =========================================================================
  // 6. UNIWERSALNE KEYSTONY (Alchemik Pędu, Pęd Niszczyciela, Toksyczna Plaga, MoM)
  // =========================================================================
  function onFlaskUsed(engine, st) {
    if (!engine || !hasKs(st, "alchemist_rush")) return false;
    engine.hero.alchemistRushTimer = 4.0;
    const rad = Math.round(190 * (st.aoeMult || 1));
    const dmg = Math.max(8, Math.round(Math.max(st.attackDmg || 12, st.spellPower || 12) * 1.25));
    engine.particles.push({ kind: "ring", x: engine.hero.x, y: engine.hero.y - 26, radius: 22, maxRadius: rad, color: "#4ade80", life: 0.42, maxLife: 0.42 });
    engine.spawnBurst(engine.hero.x, engine.hero.y - 28, "#4ade80", 16);
    engine.addFloatingText(engine.hero.x, engine.hero.y - 134, "🧪 ALCHEMIK PĘDU (+22% DMG + FALA)!", "#4ade80", 18, 1.1);
    for (const e of [...engine.enemies]) {
      if (!e || e.hp <= 0) continue;
      if (dist(engine.hero.x, engine.hero.y, e.x, e.y) <= rad) {
        engine.damageEnemy(e, dmg, { element: "poison", applyPoison: true, source: "ks_alchemist_wave" }, st);
      }
    }
    return true;
  }

  function onEnemyKilledByTree(engine, enemy, st, lastOpts) {
    if (!engine || !enemy) return;
    if (hasKs(st, "destroyer_momentum") && typeof engine.addHeroFrenzy === "function") {
      engine.addHeroFrenzy(1, 4.5);
    }
    // TOKSYCZNA PLAGA (daggers_toxic_plague / legacy daggers_toxic_slaughter): przenosi 100% stosów Trucizny!
    if ((hasKs(st, "daggers_toxic_plague") || hasKs(st, "daggers_toxic_slaughter")) && !(lastOpts && lastOpts.isDeathExplosion)) {
      const prevStacks = Math.max(0, enemy.poisonStacks || 0);
      const hadDot = prevStacks > 0 || (enemy.bleedTimer || 0) > 0;
      if (hadDot) {
        const rad = Math.round(150 * (st.aoeMult || 1));
        const dps = Math.max(8, Math.round((st.attackDmg || 12) * 0.72));
        const burstDmg = Math.max(6, Math.round((st.attackDmg || 12) * (0.45 + prevStacks * 0.14)));
        engine.poisonClouds.push({ x: enemy.x, y: enemy.y - 12, radius: rad, dps, life: 3.4, maxLife: 3.4, tick: 0 });
        engine.particles.push({ kind: "toxic_burst", x: enemy.x, y: enemy.y - 22, radius: 20, maxRadius: rad, color: "#4ade80", life: 0.42, maxLife: 0.42 });
        engine.spawnBurst(enemy.x, enemy.y - 20, "#4ade80", 14);
        const maxPoison = 9;
        for (const o of [...engine.enemies]) {
          if (!o || o.hp <= 0 || o.id === enemy.id) continue;
          if (dist(enemy.x, enemy.y, o.x, o.y) <= rad) {
            if (prevStacks > 0) {
              o.poisonStacks = Math.min(maxPoison, (o.poisonStacks || 0) + prevStacks);
              o.poisonTimer = Math.max(o.poisonTimer || 0, 5.0);
            }
            engine.damageEnemy(o, burstDmg, {
              element: "poison",
              isDeathExplosion: true,
              source: "ks_daggers_toxic_plague"
            }, st);
          }
        }
      }
    }
  }

  function applyMindOverMatter(engine, incomingDmg, st) {
    if (!engine || !engine.hero || incomingDmg <= 0 || !hasKs(st, "mind_over_matter")) {
      return { absorbedByMana: 0, remainingDmg: incomingDmg };
    }
    if (hasKs(st, "blood_covenant")) return { absorbedByMana: 0, remainingDmg: incomingDmg };
    const curMana = Math.max(0, engine.hero.mana || 0);
    if (curMana <= 0) return { absorbedByMana: 0, remainingDmg: incomingDmg };
    const wantAbsorb = Math.round(incomingDmg * 0.35);
    const absorbedByMana = Math.min(curMana, wantAbsorb);
    if (absorbedByMana <= 0) return { absorbedByMana: 0, remainingDmg: incomingDmg };
    engine.hero.mana = Math.max(0, curMana - absorbedByMana);
    engine.hero.momFlashTimer = 0.45;
    if (Array.isArray(engine.particles)) {
      engine.particles.push({ kind: "ring", x: engine.hero.x, y: engine.hero.y - 34, radius: 18, maxRadius: 72, color: "#38bdf8", life: 0.34, maxLife: 0.34 });
    }
    const remainingDmg = Math.max(0, incomingDmg - absorbedByMana);
    if (typeof engine.addFloatingText === "function") {
      engine.addFloatingText(engine.hero.x + 18, engine.hero.y - 98, `🔵 -${Math.round(absorbedByMana)} MANY`, "#38bdf8", 15, 0.8);
    }
    return { absorbedByMana, remainingDmg };
  }

  function collectTreeCrossBonuses(spell, st, engine) {
    const list = [];
    if (!st) return list;
    const ks = st.keystones || {};
    if (ks.glass_god_pact) {
      list.push({ label: "Pakt Szklanego Boga: 100% Gwarantowany Krytyk (+40% Obr. Kryt, 3× obr. otrzym., 0 Bariery)", color: "#fb7185" });
    }
    if (isMonolithActive(engine, st)) {
      list.push({ label: "Monolit Jednego Zaklęcia: +70% DMG, -25% CD, +25% AoE", color: "#2dd4bf" });
    }
    if (ks.archmage_overload && !ks.blood_covenant) {
      list.push({ label: "Przeciążenie Arcymaga: spala 12% Many → +135% spalonej Many jako płaski DMG", color: "#38bdf8" });
    }
    if (ks.archmage_reservoir && !ks.blood_covenant) {
      list.push({ label: `Rezerwuar Arcymaga: +${Math.round((st.maxMana || 50) * 0.10)} płaskiej Mocy Zaklęć z Puli Many`, color: "#38bdf8" });
    }
    if (ks.blood_covenant) {
      list.push({ label: "Przymierze Krwi: 0 Many (koszt 7% HP), +35% DMG zaklęć", color: "#e11d48" });
    }
    if (ks.cataclysm_master) {
      list.push({ label: "Mistrz Kataklizmu: +55% Reakcji (-30% ICD), +18% DMG w cele z ≥2 statusami", color: "#c084fc" });
    }
    if (ks.titan_slayer) {
      list.push({ label: "Pogromca Tytanów: +40% w Bossów/Elity + Dobicie 12%/8% HP (-15% w zwykłe)", color: "#facc15" });
    }
    if (ks.unyielding_blow) {
      list.push({ label: "Niezłomny Cios: ignoruje 25% pancerza wroga, +35% DoT, 0% Kryt", color: "#4ade80" });
    }
    if ((st.elemDmgPct || 0) > 0 && spell && ELEMENTAL_SET.has(spell.element)) {
      list.push({ label: `Drzewko: +${Math.round(st.elemDmgPct)}% Obrażeń Żywiołów`, color: "#c084fc" });
    }
    if ((st.extraProjectiles || 0) > 0 || (st.extraChains || 0) > 0 || (st.extraOrbitals || 0) > 0) {
      const parts = [];
      if (st.extraProjectiles > 0) parts.push(`+${st.extraProjectiles} pocisk`);
      if (st.extraChains > 0) parts.push(`+${st.extraChains} przeskok`);
      if (st.extraOrbitals > 0) parts.push(`+${st.extraOrbitals} orbita`);
      list.push({ label: `Drzewko Kształtu: ${parts.join(", ")}`, color: "#a78bfa" });
    }
    return list;
  }

  return {
    ELEMENTAL_SET,
    getActiveSpellChainCount,
    hasKs,
    isMonolithActive,
    getSpellTreeModifiers,
    tickHeroTreeTimers,
    performSwordCycloneTick,
    onPerfectParry,
    onSwordBasicAttack,
    queueArrowRain,
    updateArrowRains,
    onBowCataclysmHit,
    onBowRicochetHit,
    spawnShadowClone,
    updateShadowClones,
    onDaggerAttackComplete,
    queueSequentialChainLightning,
    updateSequentialChains,
    onHammerBasicAttack,
    addAnvilStack,
    onHeroHitOrBlock,
    applyStaffPrismToProj,
    onStaffPrismDischarge,
    performStaffSupernovaBeam,
    updateStaffSupernovaChannel,
    onStaffSupernova,
    onSpellCastComplete,
    onFlaskUsed,
    onEnemyKilledByTree,
    applyMindOverMatter,
    collectTreeCrossBonuses
  };
});
