/* Moduł Hooków Bojowych i Integracji DPS Drzewka Umiejętności PoE (Horda Podziemi).
 * Odpowiada za: egzekucję 27 Keystonów i 5 Notable broni w walce (parada, ataki broni, zaklęcia, mikstury, Umysł Ponad Materią, Pęd Niszczyciela) oraz spójne modyfikatory dla Kalkulatora DPS i Dymków Live.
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

  const ELEMENTAL_SET = new Set(["fire", "cold", "lightning", "poison", "blood", "arcane"]);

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
      dmgMul *= 1.65;
      cdMul *= 0.75;
      aoeMul *= 1.25;
    }

    const bloodCovenantActive = Boolean(ks.blood_covenant);
    if (bloodCovenantActive) {
      dmgMul *= 1.32;
    }

    const maxManaVal = Math.max(20, Number(s.maxMana) || 50);
    const refCurMana = Number.isFinite(opts.liveManaAvailable)
      ? Math.max(0, opts.liveManaAvailable)
      : maxManaVal * 0.85;
    let archmageOverloadCost = 0;
    let archmageOverloadFlat = 0;
    if (ks.archmage_overload && !bloodCovenantActive && !opts.hasBloodSacrifice) {
      archmageOverloadCost = Math.max(0, Math.round(refCurMana * 0.10));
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

  function tickHeroTreeTimers(engine, dt) {
    if (!engine || !engine.hero) return;
    const h = engine.hero;
    if (h.alchemistRushTimer > 0) h.alchemistRushTimer = Math.max(0, h.alchemistRushTimer - dt);
    if (h.momFlashTimer > 0) h.momFlashTimer = Math.max(0, h.momFlashTimer - dt);
    if (h.anvilTimer > 0) {
      h.anvilTimer = Math.max(0, h.anvilTimer - dt);
      if (h.anvilTimer <= 0) h.anvilStacks = 0;
    }
    if (h.isMoving) {
      h.momentumCharge = Math.min(1.0, (h.momentumCharge || 0) + dt * 0.85);
    } else {
      h.momentumCharge = Math.max(0, (h.momentumCharge || 0) - dt / 1.5);
    }
  }

  function onPerfectParry(engine, attacker, st) {
    if (!engine || !hasKs(st, "sword_riposte")) return false;
    const rad = Math.round(240 * (st.aoeMult || 1));
    const dmg = Math.max(6, Math.round((st.attackDmg || 12) * 2.60));
    engine.particles.push({ kind: "ring", x: engine.hero.x, y: engine.hero.y - 26, radius: 22, maxRadius: rad, color: "#facc15", life: 0.44, maxLife: 0.44 });
    engine.spawnBurst(engine.hero.x, engine.hero.y - 28, "#facc15", 16);
    engine.addFloatingText(engine.hero.x, engine.hero.y - 138, "⚔️ SĄD RIPOSTY!", "#facc15", 22, 1.2);
    for (const e of [...engine.enemies]) {
      if (!e || e.hp <= 0) continue;
      if (dist(engine.hero.x, engine.hero.y, e.x, e.y) <= rad) {
        engine.damageEnemy(e, dmg, {
          element: "physical",
          source: "ks_sword_riposte",
          forceCrit: true,
          applyBleed: true
        }, st);
      }
    }
    return true;
  }

  function onSwordBasicAttack(engine, st, isHeavy, aimAng, aimTarget, slashCx, slashCy) {
    if (!engine || !isHeavy || !hasKs(st, "sword_horizon")) return false;
    const waveTarget = aimTarget || { x: engine.hero.x + Math.cos(aimAng) * 220, y: engine.hero.y + Math.sin(aimAng) * 220 };
    const waveDmg = Math.max(4, Math.round((st.attackDmg || 12) * 1.25));
    engine.spawnHeroProjectile(waveTarget, {
      angle: aimAng,
      speed: 680,
      maxDist: 460,
      life: 0.80,
      dmg: waveDmg,
      color: "#38bdf8",
      radius: 32,
      element: "physical",
      pierce: true,
      maxHits: 14,
      isBasic: false,
      source: "ks_sword_horizon"
    });
    engine.spawnBurst(slashCx, slashCy, "#38bdf8", 8);
    return true;
  }

  function onBowCataclysmHit(engine, enemy, x, y, st) {
    if (!engine || !hasKs(st, "bow_cataclysm_volley")) return false;
    const rad = Math.round(135 * (st.aoeMult || 1));
    const dmg = Math.max(4, Math.round((st.attackDmg || 12) * 1.10));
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

  function onDaggerAttackComplete(engine, st, isHeavy, anyCrit, aimAng, aimTarget, hitEnemies) {
    if (!engine) return false;
    let triggered = false;
    // 1. Cios Widma (daggers_phantom): Crit or Shadow Step summons a shadow strike for 65% DMG!
    if (hasKs(st, "daggers_phantom") && (anyCrit || (engine.hero.shadowStepBuff || 0) > 0)) {
      const targets = (Array.isArray(hitEnemies) && hitEnemies.length > 0 ? hitEnemies : engine.enemies)
        .filter((e) => e && e.hp > 0 && dist(engine.hero.x, engine.hero.y, e.x, e.y) <= 230)
        .slice(0, 5);
      const phantomDmg = Math.max(3, Math.round((st.attackDmg || 12) * 0.65));
      if (targets.length > 0) {
        engine.spawnBurst(engine.hero.x + Math.cos(aimAng) * 52, engine.hero.y - 36, "#a855f7", 8);
        for (const e of targets) {
          if (e.hp <= 0) continue;
          engine.damageEnemy(e, phantomDmg, {
            element: "physical",
            source: "ks_daggers_phantom",
            isBasic: false,
            allowCrit: true
          }, st);
        }
        triggered = true;
      }
    }
    // 2. Wachlarz Sztyletów (daggers_fan): Every 3rd dagger attack throws 5 piercing bleeding daggers!
    if (hasKs(st, "daggers_fan") && isHeavy) {
      const fanTarget = aimTarget || { x: engine.hero.x + Math.cos(aimAng) * 200, y: engine.hero.y + Math.sin(aimAng) * 200 };
      const fanDmg = Math.max(3, Math.round((st.attackDmg || 12) * 0.80));
      const count = 5;
      for (let i = 0; i < count; i++) {
        const spread = ((i / (count - 1)) - 0.5) * 0.52;
        engine.spawnHeroProjectile(fanTarget, {
          angle: aimAng + spread,
          speed: 740,
          maxDist: 380,
          life: 0.60,
          dmg: fanDmg,
          color: "#fb7185",
          radius: 10,
          element: "blood",
          pierce: true,
          maxHits: 4 + (st.extraPierce || 0),
          applyBleed: true,
          source: "ks_daggers_fan"
        });
      }
      triggered = true;
    }
    return triggered;
  }

  function onHammerBasicAttack(engine, st, isHeavy, isMomentum, slamX, slamY, slamRadius, dmgMult) {
    if (!engine || (!isHeavy && !isMomentum)) return false;
    let fired = false;
    const extraShocks = Math.max(0, Math.round(st.extraAftershocks || 0));
    if (extraShocks > 0) {
      for (let i = 0; i < extraShocks; i++) {
        engine.aftershocks.push({
          x: slamX,
          y: slamY,
          radius: Math.round(slamRadius * (0.95 + i * 0.14)),
          dmg: Math.max(4, Math.round((st.attackDmg || 12) * dmgMult * (0.70 + i * 0.10))),
          timer: 0.42 + i * 0.34,
          vfxKey: hasKs(st, "hammer_thunder_wrath") ? "lightning_burst" : "fire_wave",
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
    if (hasKs(st, "hammer_thunder_wrath") && typeof engine._castBonusChainBolts === "function") {
      const boltDmg = Math.max(4, Math.round((st.attackDmg || 12) * 0.75));
      engine._castBonusChainBolts(
        slamX,
        slamY,
        4 + (st.extraChains || 0),
        boltDmg,
        "#fde047",
        { element: "lightning", applyShock: true, shockAmp: 0.30, source: "ks_hammer_thunder" },
        st
      );
      fired = true;
    }
    return fired;
  }

  function onHeroHitOrBlock(engine, st) {
    if (!engine || !hasKs(st, "hammer_anvil")) return false;
    engine.hero.anvilStacks = Math.min(3, (engine.hero.anvilStacks || 0) + 1);
    engine.hero.anvilTimer = 6.0;
    if (engine.hero.anvilStacks >= 3) {
      engine.hero.anvilStacks = 0;
      const rad = Math.round(210 * (st.aoeMult || 1));
      const dmg = Math.max(6, Math.round((st.attackDmg || 12) * 1.80));
      const cap = typeof engine.getHeroBarrierCap === "function" ? engine.getHeroBarrierCap(st) : (engine.hero.maxHp * 0.45);
      engine.hero.barrier = Math.min(cap, (engine.hero.barrier || 0) + Math.round((engine.hero.maxHp || 130) * 0.12));
      engine.particles.push({ kind: "ring", x: engine.hero.x, y: engine.hero.y - 24, radius: 22, maxRadius: rad, color: "#fb923c", life: 0.42, maxLife: 0.42 });
      engine.spawnBurst(engine.hero.x, engine.hero.y - 24, "#fb923c", 14);
      engine.addFloatingText(engine.hero.x, engine.hero.y - 134, "🔨 KOWADŁO ODWETU!", "#fb923c", 21, 1.15);
      for (const e of [...engine.enemies]) {
        if (!e || e.hp <= 0) continue;
        if (dist(engine.hero.x, engine.hero.y, e.x, e.y) <= rad) {
          engine.damageEnemy(e, dmg, { element: "physical", applyStun: 1.0, applySunder: 2, source: "ks_hammer_anvil" }, st);
        }
      }
      return true;
    }
    return false;
  }

  function applyStaffPrismToProj(engine, st, projCfg) {
    if (!engine || !hasKs(st, "staff_prism") || !projCfg) return projCfg;
    const idx = (engine.hero.prismIdx || 0) % 3;
    engine.hero.prismIdx = (idx + 1) % 3;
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
    }
    return projCfg;
  }

  function onStaffSupernova(engine, st, isHeavy, aimTarget) {
    if (!engine || !isHeavy || !hasKs(st, "staff_supernova")) return false;
    const cx = aimTarget && Number.isFinite(aimTarget.x) ? aimTarget.x : engine.hero.x;
    const cy = aimTarget && Number.isFinite(aimTarget.y) ? aimTarget.y : engine.hero.y;
    const rad = Math.round(190 * (st.aoeMult || 1));
    const dmg = Math.max(6, Math.round((st.spellPower || 12) * 1.45));
    engine.spawnVfxSprite("arcane_nova", cx, cy - 22, { radius: rad * 1.15, life: 0.62 });
    engine.spawnBurst(cx, cy - 22, "#c084fc", 14);
    engine.addFloatingText(cx, cy - 88, "✨ SUPERNOWA!", "#c084fc", 19, 0.95);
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
    const dmg = Math.max(4, Math.round((st.spellPower || 12) * 0.90));
    engine.spawnHeroProjectile(target, {
      speed: 620,
      dmg,
      color: "#c084fc",
      radius: 11,
      element: "arcane",
      bounces: 1 + (st.extraStaffBounces || 0),
      source: "ks_staff_choir"
    });
    return true;
  }

  function onFlaskUsed(engine, st) {
    if (!engine || !hasKs(st, "alchemist_rush")) return false;
    engine.hero.alchemistRushTimer = 4.0;
    engine.addFloatingText(engine.hero.x, engine.hero.y - 134, "🧪 ALCHEMIK PĘDU (+15% DMG)!", "#4ade80", 17, 1.0);
    return true;
  }

  function onEnemyKilledByTree(engine, enemy, st, lastOpts) {
    if (!engine || !enemy) return;
    if (hasKs(st, "destroyer_momentum") && typeof engine.addHeroFrenzy === "function") {
      engine.addHeroFrenzy(1, 4.5);
    }
    if (hasKs(st, "daggers_toxic_slaughter") && !(lastOpts && lastOpts.isDeathExplosion)) {
      const hadDot = (enemy.poisonStacks || 0) > 0 || (enemy.bleedTimer || 0) > 0;
      if (hadDot) {
        const rad = Math.round(115 * (st.aoeMult || 1));
        const dps = Math.max(8, Math.round((st.attackDmg || 12) * 0.65));
        engine.poisonClouds.push({ x: enemy.x, y: enemy.y - 12, radius: rad, dps, life: 3.2, maxLife: 3.2, tick: 0 });
        engine.spawnBurst(enemy.x, enemy.y - 20, "#4ade80", 10);
      }
    }
  }

  function applyMindOverMatter(engine, incomingDmg, st) {
    if (!engine || !engine.hero || incomingDmg <= 0 || !hasKs(st, "mind_over_matter")) {
      return { absorbedByMana: 0, remainingDmg: incomingDmg };
    }
    const curMana = Math.max(0, engine.hero.mana || 0);
    if (curMana <= 0) return { absorbedByMana: 0, remainingDmg: incomingDmg };
    const wantAbsorb = Math.round(incomingDmg * 0.30);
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
      list.push({ label: "Pakt Szklanego Boga: 100% Gwarantowany Krytyk (+40% Obr. Kryt, 5× obr. otrzym.)", color: "#fb7185" });
    }
    if (isMonolithActive(engine, st)) {
      list.push({ label: "Monolit Jednego Zaklęcia: +65% DMG, -25% CD, +25% AoE", color: "#2dd4bf" });
    }
    if (ks.archmage_overload && !ks.blood_covenant) {
      list.push({ label: "Przeciążenie Arcymaga: spala 10% Many → +135% spalonej Many jako płaski DMG", color: "#38bdf8" });
    }
    if (ks.archmage_reservoir) {
      list.push({ label: `Rezerwuar Arcymaga: +${Math.round((st.maxMana || 50) * 0.10)} płaskiej Mocy Zaklęć z Puli Many`, color: "#38bdf8" });
    }
    if (ks.blood_covenant) {
      list.push({ label: "Przymierze Krwi: 0 Many (koszt 6% HP), +32% DMG zaklęć", color: "#e11d48" });
    }
    if (ks.cataclysm_master) {
      list.push({ label: "Mistrz Kataklizmu: +45% Reakcji (-25% ICD), +18% DMG w cele z ≥2 statusami", color: "#c084fc" });
    }
    if (ks.titan_slayer) {
      list.push({ label: "Pogromca Tytanów: +35% w Bossów/Elity + Dobicie 12%/8% HP", color: "#facc15" });
    }
    if (ks.unyielding_blow) {
      list.push({ label: "Niezłomny Cios: ignoruje 18% pancerza wroga, +30% DoT", color: "#4ade80" });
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
    onPerfectParry,
    onSwordBasicAttack,
    onBowCataclysmHit,
    onDaggerAttackComplete,
    onHammerBasicAttack,
    onHeroHitOrBlock,
    applyStaffPrismToProj,
    onStaffSupernova,
    onSpellCastComplete,
    onFlaskUsed,
    onEnemyKilledByTree,
    applyMindOverMatter,
    collectTreeCrossBonuses
  };
});
