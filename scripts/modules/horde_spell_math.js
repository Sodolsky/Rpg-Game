/* Moduł Jednego Źródła Prawdy Matematyki Zaklęć i Łańcuchów (Horda Podziemi).
 * Odpowiada za: resolveSpellChainStats() (walka + CD + Mana + duplikaty 2x/3x + pełna naprawa heal) oraz computeSpellMath() (Kalkulator DPS i Dynamiczne Dymki Live).
 * Przyjmuje: dane z Game.Config, Game.Data, Game.Math, Game.Mana oraz stan bohatera/instancję HordeEngine.
 * Eksportuje: window.Game.SpellMath (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.SpellMath = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const Config = (root && root.Game && root.Game.Config)
    || (typeof require === "function" ? require("./horde_config.js") : null);
  const Data = (root && root.Game && root.Game.Data)
    || (typeof require === "function" ? require("./horde_data.js") : null);
  const MathUtil = (root && root.Game && root.Game.Math)
    || (typeof require === "function" ? require("./horde_math.js") : null);
  const ManaMod = (root && root.Game && root.Game.Mana)
    || (typeof require === "function" ? require("./horde_mana.js") : null);
  const SkillTreeCombat = (root && root.Game && root.Game.SkillTreeCombat)
    || (typeof require === "function" ? require("./horde_skill_tree_combat.js") : null);

  const MAX_GEM_TIER = (Config && Config.MAX_GEM_TIER) || 5;
  const SPELLS = (Data && Data.SPELLS) || {};
  const RUNES = (Data && Data.RUNES) || {};
  const clamp = (MathUtil && MathUtil.clamp) || ((v, lo, hi) => Math.max(lo, Math.min(hi, v)));

  const CDR_HARD_CAP = 0.60;
  const MIN_SPELL_CD = 0.45;
  const DUP_SCALES = [1.0, 0.60, 0.35];

  function getGemQualityMul(gem, isSkill = false) {
    const q = clamp(Number(gem && gem.quality) || 0, 0, 25);
    return 1 + (q / 5) * (isSkill ? 0.03 : 0.025);
  }

  function getDuplicateScale(dupIdx) {
    if (dupIdx <= 0) return DUP_SCALES[0];
    if (dupIdx === 1) return DUP_SCALES[1];
    return DUP_SCALES[2];
  }

  function _collectCrossBonuses(spell, s, engine) {
    const list = [];
    if (!s) return list;
    if (s.weaponClass === "staff") {
      list.push({ label: "Kostur (+30% Mocy Zaklęć, 25% darmowe Echo)", color: "#a78bfa" });
    }
    if ((s.cdrPct || 0) > 0) {
      list.push({ label: `Skrócenie Odnowienia (sprzęt/post.): -${Math.min(60, Math.round(s.cdrPct))}% CD`, color: "#38bdf8" });
    }
    if ((s.aoeMult || 1) > 1.005) {
      list.push({ label: `Obszar efektu (AoE): +${Math.round((s.aoeMult - 1) * 100)}%`, color: "#2dd4bf" });
    }
    if ((s.critChance || 0) > 0.055) {
      list.push({ label: `Krytyk postaci: ${Math.round(s.critChance * 100)}% (×${(s.critMult || 1.65).toFixed(2)})`, color: "#facc15" });
    }
    if (engine && typeof engine._hasEquippedUnique === "function" && engine._hasEquippedUnique("pierscien_wiecznego_korisa")) {
      list.push({ label: "Pierścień Korisa: -1.2s CD i +25% Many co 6s", color: "#38bdf8" });
    }
    if (engine && typeof engine.hasBreakthrough === "function") {
      if (engine.hasBreakthrough("arcane_frenzy")) list.push({ label: "Pakt Szału Tajemnego: +30% Mocy Zaklęć, +28% CDR", color: "#c084fc" });
      if (engine.hasBreakthrough("staff_overload_surge")) list.push({ label: "Przełom Kostura: +18% CDR, +35% obr. Reakcji", color: "#a78bfa" });
      if (engine.hasBreakthrough("blood_pact")) list.push({ label: "Pakt Krwi: +38% wszystkich obrażeń", color: "#fb7185" });
    }
    if (spell && spell.id === "heal" && (s.maxHp || 0) > 0) {
      list.push({ label: `Skalowanie z Maks. Życia postaci (${Math.round(s.maxHp)} HP)`, color: "#4ade80" });
    }
    if (spell && spell.id === "mana_singularity" && (s.maxMana || 0) > 0) {
      list.push({ label: `Skalowanie z Puli Many (${Math.round(s.maxMana)} Maks. Many)`, color: "#38bdf8" });
    }
    if (SkillTreeCombat && typeof SkillTreeCombat.collectTreeCrossBonuses === "function") {
      const treeList = SkillTreeCombat.collectTreeCrossBonuses(spell, s, engine);
      for (const item of treeList) list.push(item);
    }
    return list;
  }

  function resolveSpellChainStats(slotOrSpec, st, engine = null, opts = {}) {
    if (!slotOrSpec) return null;
    const isLiveSlot = Object.prototype.hasOwnProperty.call(slotOrSpec, "skillUid") || Object.prototype.hasOwnProperty.call(slotOrSpec, "supportUids");
    const spellId = slotOrSpec.spellId;
    const spell = SPELLS[spellId];
    if (!spell) return null;

    const s = st || (engine && typeof engine.getHeroStats === "function" ? engine.getHeroStats() : {
      maxHp: 130, maxMana: 50, spellPower: 12, attackDmg: 12, aps: 1.5, critChance: 0.05, critMult: 1.65, cdrPct: 0, aoeMult: 1, weaponClass: "sword"
    });

    let skillTier = 1;
    let skillQuality = 0;
    let supportGems = [];
    if (isLiveSlot && engine && typeof engine.getGemByUid === "function") {
      const skGem = engine.getGemByUid(slotOrSpec.skillUid);
      skillTier = clamp(skGem ? (skGem.tier || 1) : 1, 1, MAX_GEM_TIER);
      skillQuality = clamp(skGem ? (skGem.quality || 0) : 0, 0, 25);
      supportGems = typeof engine.getSlotSupportGems === "function" ? engine.getSlotSupportGems(slotOrSpec) : [];
    } else {
      skillTier = clamp(slotOrSpec.skillTier || 1, 1, MAX_GEM_TIER);
      skillQuality = clamp(slotOrSpec.skillQuality || 0, 0, 25);
      supportGems = Array.isArray(slotOrSpec.supportGems) ? slotOrSpec.supportGems.filter(Boolean) : [];
    }

    const skillQualMul = 1 + (skillQuality / 5) * 0.03;
    const isMovingNow = typeof opts.isMovingNow === "boolean"
      ? opts.isMovingNow
      : Boolean(engine && engine.hero && Math.hypot(engine.hero.vx || 0, engine.hero.vy || 0) > 25);
    const applyMoveMultLive = Boolean(opts.applyMoveMultLive);

    let mult = (1 + (skillTier - 1) * 0.16) * skillQualMul * (opts.bonusDmgMul || 1.0);
    let cdBase = spell.baseCd || 3.0;
    let aoeBonus = 1.0;
    let multiAdd = 0;
    let chainAdd = 0;
    let delOrbitMaxT = 0;
    let delOrbitExtraOrbs = 0;
    let novaBonus = 0;
    let hasSingleDel = false;
    let singleDelHealBonus = 0;
    let hasNova = false;
    let hasPierce = false;
    let pierceTierSum = 0;
    let hasEffNone = false;
    let hasBurnSpread = false;
    let iceBoomTier = 0;
    let poisonCloudTier = 0;
    let shockTier = 0;
    let shockAmp = 0;
    let bloodBoomTier = 0;
    let leechBonus = 0;
    let goldBonus = 0;
    let shieldPct = 0;
    let echoMult = 0;
    let hasBloodSacrifice = false;
    let forkSpec = null;
    let vortexSpec = null;
    let execCfg = null;
    let cursedSpec = null;
    let hasExplicitDelivery = false;

    // v0.9.5 Partia 3 — 12 New Support Gem accumulators
    let stepPulseDist = 0;
    let parryWrathBonus = 0;
    let homingTier = 0;
    let homingRangeMul = 1.0;
    let cascadeSpec = null;
    let mineSpec = null;
    let focusedBeamSpec = null;
    let manaOverloadPct = 0;
    let manaOverloadPerMana = 0;
    let manaSiphonPerHit = 0;
    let alchemistPlagueTier = 0;
    let alchemistSpreadRadius = 0;
    let alchemistDotBonus = 0;
    let bloodVerdictSpec = null;
    let critAmpChance = 0;
    let critAmpMult = 0;
    let catalystPerStatus = 0;
    let catalystReactionIcdMul = 1.0;

    let atkCdrSum = 0;
    let critResetSum = 0;
    let killCdrSec = 0;
    let moveCdrRateAdd = 0;
    let moveDmgBonus = 1.0;
    let hitProcBonus = 0;
    let hitProcMinCd = 99;
    let hitProcCount = 0;
    let overchargeCount = 0;

    const dupCounts = {};
    const resolvedSupports = [];

    for (const g of supportGems) {
      if (!g || !g.gemId) continue;
      const t = clamp(g.tier || 1, 1, MAX_GEM_TIER);
      const q = clamp(g.quality || 0, 0, 25);
      const qMul = 1 + (q / 5) * 0.025;
      const dupIdx = dupCounts[g.gemId] || 0;
      dupCounts[g.gemId] = dupIdx + 1;
      const dupScale = getDuplicateScale(dupIdx);
      resolvedSupports.push({ gem: g, gemId: g.gemId, tier: t, quality: q, qMul, dupIdx, dupScale });

      switch (g.gemId) {
        case "trig_overcharge":
          mult *= 1 + ((38 + t * 14) / 100) * qMul * dupScale;
          cdBase *= 1 + 0.35 * dupScale;
          aoeBonus *= 1 + 0.24 * dupScale;
          overchargeCount++;
          break;
        case "trig_atk_cdr":
          cdBase *= 1 - 0.08 * dupScale;
          atkCdrSum += ((12 + t * 4) / 100) * qMul * dupScale;
          break;
        case "trig_crit_reset":
          cdBase *= 1 - 0.08 * dupScale;
          critResetSum += ((24 + t * 8) / 100) * qMul * dupScale;
          break;
        case "trig_kill_cdr":
          cdBase *= 1 - 0.08 * dupScale;
          killCdrSec += (0.12 + t * 0.06) * qMul * dupScale;
          break;
        case "trig_move_cdr": {
          cdBase *= 1 - 0.08 * dupScale;
          moveCdrRateAdd += (0.50 + t * 0.35) * qMul * dupScale;
          const mMul = 1 + ((10 + t * 6) / 100) * qMul * dupScale;
          moveDmgBonus *= mMul;
          if (applyMoveMultLive && isMovingNow) mult *= mMul;
          break;
        }
        case "trig_hit_proc":
          hitProcCount++;
          hitProcBonus += ((15 + t * 7) / 100) * qMul * dupScale;
          hitProcMinCd = Math.min(hitProcMinCd, Math.max(1.05, 2.3 - t * 0.25));
          break;
        case "trig_echo": {
          cdBase *= 1 + 0.22 * dupScale;
          const eVal = (0.60 + t * 0.06) * qMul;
          if (echoMult <= 0) echoMult = eVal;
          else echoMult = Math.min(1.45, echoMult + eVal * 0.35 * dupScale);
          break;
        }
        case "trig_blood_sacrifice":
          hasBloodSacrifice = true;
          cdBase *= 1 - 0.18 * dupScale;
          mult *= 1 + (0.28 + t * 0.10) * qMul * dupScale;
          break;
        case "trig_step_pulse": {
          const distBase = Math.max(145, Math.round((340 - t * 32) / qMul));
          if (stepPulseDist <= 0) stepPulseDist = distBase;
          else stepPulseDist = Math.max(125, Math.round(stepPulseDist * (1 - 0.20 * dupScale)));
          break;
        }
        case "trig_parry_wrath":
          parryWrathBonus += ((30 + t * 12) / 100) * qMul * dupScale;
          break;
        case "del_single":
          mult *= 1 + (0.16 + t * 0.10) * qMul * dupScale;
          singleDelHealBonus += (0.08 + t * 0.04) * qMul * dupScale;
          hasSingleDel = true;
          hasExplicitDelivery = true;
          break;
        case "del_multi":
          multiAdd += Math.max(1, Math.round(Math.min(4, t) * dupScale));
          if (qMul > 1) mult *= 1 + (qMul - 1) * 0.6 * dupScale;
          hasExplicitDelivery = true;
          break;
        case "del_chain":
          chainAdd += Math.max(1, Math.round(Math.min(8, t * 2) * dupScale));
          if (qMul > 1) mult *= 1 + (qMul - 1) * 0.6 * dupScale;
          hasExplicitDelivery = true;
          break;
        case "del_nova":
          hasNova = true;
          novaBonus += Math.min(125, Math.round(t * 24 * qMul * dupScale));
          hasExplicitDelivery = true;
          break;
        case "del_pierce":
          hasPierce = true;
          pierceTierSum += t * dupScale;
          if (qMul > 1) mult *= 1 + (qMul - 1) * 0.6 * dupScale;
          hasExplicitDelivery = true;
          break;
        case "del_orbit":
          if (delOrbitMaxT > 0) delOrbitExtraOrbs += 1;
          delOrbitMaxT = Math.max(delOrbitMaxT, t);
          if (qMul > 1) mult *= 1 + (qMul - 1) * 0.6 * dupScale;
          hasExplicitDelivery = true;
          break;
        case "del_fork": {
          hasExplicitDelivery = true;
          const fCount = t >= 4 ? 3 : 2;
          const fRatio = (0.52 + t * 0.08) * qMul;
          const fBounce = t >= 3 ? 1 : 0;
          if (!forkSpec) {
            forkSpec = { count: fCount, dmgRatio: fRatio, ricochet: fBounce };
          } else {
            forkSpec.count = Math.min(5, Math.max(forkSpec.count, fCount) + 1);
            forkSpec.dmgRatio = Math.min(1.45, Math.max(forkSpec.dmgRatio, fRatio) + fRatio * 0.25 * dupScale);
            forkSpec.ricochet = Math.min(3, Math.max(forkSpec.ricochet, fBounce) + (dupScale >= 0.5 ? 1 : 0));
          }
          break;
        }
        case "del_vortex": {
          hasExplicitDelivery = true;
          cdBase *= 1 + 0.15 * dupScale;
          const vDur = 1.5 + t * 0.3;
          const vRad = 152 + t * 8;
          const vPulse = (0.29 + t * 0.03) * qMul;
          if (!vortexSpec) {
            vortexSpec = { duration: vDur, radius: vRad, pulseRatio: vPulse };
          } else {
            vortexSpec.duration = Math.min(4.5, Math.max(vortexSpec.duration, vDur) + 0.45 * dupScale);
            vortexSpec.radius = Math.min(260, Math.round(Math.max(vortexSpec.radius, vRad) + 24 * dupScale));
            vortexSpec.pulseRatio = Math.min(0.75, Math.max(vortexSpec.pulseRatio, vPulse) + vPulse * 0.30 * dupScale);
          }
          break;
        }
        case "del_homing":
          hasExplicitDelivery = true;
          homingTier += t * dupScale;
          homingRangeMul *= 1 + ((12 + t * 5) / 100) * qMul * dupScale;
          mult *= 1 + ((8 + t * 4) / 100) * qMul * dupScale;
          break;
        case "del_cascade": {
          hasExplicitDelivery = true;
          const cWaves = t >= 4 ? 3 : 2;
          const cRatio = (0.48 + t * 0.06) * qMul;
          if (!cascadeSpec) {
            cascadeSpec = { waves: cWaves, dmgRatio: cRatio, baseRadius: 112 + t * 6 };
          } else {
            cascadeSpec.waves = Math.min(4, Math.max(cascadeSpec.waves, cWaves) + (dupScale >= 0.5 ? 1 : 0));
            cascadeSpec.dmgRatio = Math.min(1.25, Math.max(cascadeSpec.dmgRatio, cRatio) + cRatio * 0.30 * dupScale);
            cascadeSpec.baseRadius = Math.min(185, Math.round(Math.max(cascadeSpec.baseRadius, 112 + t * 6) + 18 * dupScale));
          }
          break;
        }
        case "del_mine": {
          hasExplicitDelivery = true;
          const mCount = t >= 5 ? 3 : t >= 3 ? 2 : 1;
          const mMult = 1 + ((20 + t * 8) / 100) * qMul;
          const mRad = 155 + t * 10;
          if (!mineSpec) {
            mineSpec = { count: mCount, dmgMul: mMult, radius: mRad };
          } else {
            mineSpec.count = Math.min(4, Math.max(mineSpec.count, mCount) + (dupScale >= 0.5 ? 1 : 0));
            mineSpec.dmgMul = Math.min(2.6, mineSpec.dmgMul + (mMult - 1) * dupScale);
            mineSpec.radius = Math.min(240, Math.round(Math.max(mineSpec.radius, mRad) + 16 * dupScale));
          }
          break;
        }
        case "del_focused_beam": {
          hasExplicitDelivery = true;
          const bBonus = ((25 + (t - 1) * 5) / 100) * qMul;
          const bWidth = 28 + t * 3;
          if (!focusedBeamSpec) {
            focusedBeamSpec = { bossBonusMul: bBonus, halfWidth: bWidth };
          } else {
            focusedBeamSpec.bossBonusMul = Math.min(0.95, focusedBeamSpec.bossBonusMul + bBonus * 0.5 * dupScale);
            focusedBeamSpec.halfWidth = Math.min(54, Math.round(focusedBeamSpec.halfWidth + 6 * dupScale));
          }
          break;
        }
        case "eff_none":
          hasEffNone = true;
          mult *= 1 + (0.12 + t * 0.08) * qMul * dupScale;
          break;
        case "eff_burn_spread":
          hasBurnSpread = true;
          if (spell.element === "fire") mult *= 1 + (0.06 + t * 0.03) * qMul * dupScale;
          break;
        case "eff_ice_boom":
          iceBoomTier = iceBoomTier > 0 ? Math.min(8, iceBoomTier + Math.max(1, Math.round(t * dupScale))) : t;
          break;
        case "eff_poison_cloud":
          poisonCloudTier += t * dupScale;
          break;
        case "eff_shock": {
          shockTier += t * dupScale;
          const ampVal = (0.21 + t * 0.04) * qMul; // T1=25% .. T5=41%
          shockAmp = shockAmp <= 0 ? ampVal : Math.min(0.55, Math.max(shockAmp, ampVal) + 0.05 * dupScale);
          if (spell.element === "lightning") mult *= 1 + (0.08 + t * 0.03) * qMul * dupScale;
          break;
        }
        case "eff_blood_boom":
          bloodBoomTier = bloodBoomTier > 0 ? Math.min(8, bloodBoomTier + Math.max(1, Math.round(t * dupScale))) : t;
          break;
        case "eff_leech":
          leechBonus += (0.03 + t * 0.015) * qMul * dupScale;
          break;
        case "eff_gold":
          goldBonus += (0.20 + t * 0.12) * qMul * dupScale;
          break;
        case "eff_shield":
          shieldPct += (0.03 + t * 0.015) * qMul * dupScale;
          break;
        case "eff_executioner": {
          const exLow = (0.35 + t * 0.12) * qMul;
          const exMob = Math.min(0.30, (0.10 + t * 0.015) * qMul);
          const exBoss = Math.min(0.20, (0.06 + t * 0.01) * qMul);
          if (!execCfg) {
            execCfg = { lowHpBonus: exLow, mobCullPct: exMob, bossCullPct: exBoss };
          } else {
            execCfg.lowHpBonus = Math.min(1.60, Math.max(execCfg.lowHpBonus, exLow) + exLow * 0.30 * dupScale);
            execCfg.mobCullPct = Math.min(0.32, Math.max(execCfg.mobCullPct, exMob) + 0.02 * dupScale);
            execCfg.bossCullPct = Math.min(0.22, Math.max(execCfg.bossCullPct, exBoss) + 0.015 * dupScale);
          }
          break;
        }
        case "eff_cursed_ground": {
          const cgDur = 2.7 + t * 0.5;
          const cgAmp = (0.14 + t * 0.04) * qMul;
          if (!cursedSpec) {
            cursedSpec = { duration: cgDur, radius: 145, amp: cgAmp };
          } else {
            cursedSpec.duration = Math.min(6.5, Math.max(cursedSpec.duration, cgDur) + 0.6 * dupScale);
            cursedSpec.amp = Math.min(0.55, Math.max(cursedSpec.amp, cgAmp) + cgAmp * 0.35 * dupScale);
          }
          break;
        }
        case "eff_mana_overload": {
          const moPct = (0.10 + t * 0.02) * dupScale;
          const moPer = (1.30 + t * 0.25) * qMul;
          manaOverloadPct = Math.min(0.32, manaOverloadPct + moPct);
          manaOverloadPerMana = Math.max(manaOverloadPerMana, moPer);
          break;
        }
        case "eff_mana_siphon":
          manaSiphonPerHit += (1.5 + t * 0.7) * qMul * dupScale;
          break;
        case "eff_alchemist_plague": {
          alchemistPlagueTier += t * dupScale;
          const spRad = Math.round((165 + t * 14) * qMul);
          alchemistSpreadRadius = Math.max(alchemistSpreadRadius, spRad) + (dupIdx > 0 ? Math.round(24 * dupScale) : 0);
          alchemistDotBonus += ((8 + t * 4) / 100) * qMul * dupScale;
          break;
        }
        case "eff_blood_verdict": {
          const bvMul = (1.10 + t * 0.25) * qMul;
          if (!bloodVerdictSpec) {
            bloodVerdictSpec = { mult: bvMul, healPct: 0.025 };
          } else {
            bloodVerdictSpec.mult = Math.min(3.5, bloodVerdictSpec.mult + bvMul * 0.40 * dupScale);
            bloodVerdictSpec.healPct = Math.min(0.05, bloodVerdictSpec.healPct + 0.005 * dupScale);
          }
          break;
        }
        case "eff_crit_amp":
          critAmpChance += ((6 + t * 2) / 100) * qMul * dupScale;
          critAmpMult += ((20 + t * 10) / 100) * qMul * dupScale;
          break;
        case "eff_elemental_catalyst":
          catalystPerStatus = Math.min(0.15, catalystPerStatus + ((6 + (t - 1) * 2.2) / 100) * qMul * dupScale);
          catalystReactionIcdMul = Math.min(catalystReactionIcdMul, 0.70);
          break;
      }
    }

    // Soft-cap diminishing returns above 2.0x damage multiplier
    if (mult > 2.0) mult = 2.0 + (mult - 2.0) * 0.55;
    const echoMulApplied = opts.isEcho ? (opts.echoDmgMul || 0.72) : 1.0;
    if (opts.isEcho) mult *= echoMulApplied;

    // v0.9.5 Partia 5: PoE Skill Tree spell modifiers (Monolit, Przymierze Krwi, Przeciążenie Arcymaga, Żywioły, +pociski/+przeskoki/+orbity)
    const treeMods = SkillTreeCombat
      ? SkillTreeCombat.getSpellTreeModifiers(spell, s, engine, { liveManaAvailable: opts.liveManaAvailable, hasBloodSacrifice })
      : { dmgMul: 1, cdMul: 1, aoeMul: 1, extraProjectiles: 0, extraChains: 0, extraOrbitals: 0, extraPierce: 0, monolithActive: false, bloodCovenantActive: false, archmageOverloadCost: 0, archmageOverloadFlat: 0 };
    mult *= treeMods.dmgMul;
    aoeBonus *= treeMods.aoeMul;
    multiAdd += treeMods.extraProjectiles;
    chainAdd += treeMods.extraChains;
    delOrbitExtraOrbs += treeMods.extraOrbitals;
    if (treeMods.bloodCovenantActive) hasBloodSacrifice = true;

    const cdr = clamp((s.cdrPct || 0) / 100, 0, CDR_HARD_CAP);
    const combinedCdr = clamp(1 - (1 - cdr) * treeMods.cdMul, 0, 0.65);
    const effCd = Math.max(MIN_SPELL_CD, cdBase * (1 - combinedCdr));

    const aps = Math.max(0.5, s.aps || 1.2);
    const critPerSec = aps * clamp(Number.isFinite(s.critChance) ? s.critChance : 0.12, 0, 1.0);
    const moveUptime = 0.65;
    const hasKorisRing = Boolean(engine && typeof engine._hasEquippedUnique === "function" && engine._hasEquippedUnique("pierscien_wiecznego_korisa"));
    const moveCdrSpeed = 1 + moveCdrRateAdd;
    const effTickRate = 1 + moveCdrRateAdd * moveUptime + (hasKorisRing ? 0.20 : 0);
    const atkCutPerSec = Math.min(0.65, atkCdrSum) * aps * effCd * 0.55;
    const critCutPerSec = Math.min(0.85, critResetSum) * critPerSec * effCd * 0.55;
    const killCutPerSec = killCdrSec * 1.1;
    const realCdSingle = Math.max(MIN_SPELL_CD, effCd / Math.max(1, effTickRate + (atkCutPerSec + critCutPerSec) / Math.max(MIN_SPELL_CD, effCd)));
    const realCdAoe = Math.max(MIN_SPELL_CD, effCd / Math.max(1, effTickRate + (atkCutPerSec + critCutPerSec + killCutPerSec) / Math.max(MIN_SPELL_CD, effCd)));

    const hitProcBonusCps = hitProcCount > 0
      ? (1 / Math.max(2.4, hitProcMinCd + 2.6)) * (1 + hitProcBonus)
      : 0;
    const heroSpd = Math.max(180, Number(s.moveSpeed || s.speed) || 335);
    const stepPulseBonusCps = stepPulseDist > 0
      ? Math.min(1 / 0.65, (heroSpd * moveUptime) / Math.max(125, stepPulseDist))
      : 0;
    const parryCadence = 1 / Math.max(3.2, Number(s.guardMaxCd) || 6.0) + Math.min(0.35, Number(s.evasionPct) || 0) * 0.45;
    const parryWrathBonusCps = parryWrathBonus > 0
      ? parryCadence * 0.65
      : 0;

    const manaInfo = ManaMod
      ? ManaMod.getEffectiveSpellManaCost(spellId, skillTier, supportGems, s)
      : { cost: hasBloodSacrifice ? 0 : (spell.manaCost || 6), baseCost: spell.manaCost || 6, tierMul: 1, supportMul: 1, totalMul: hasBloodSacrifice ? 0 : 1, isBloodSacrifice: hasBloodSacrifice, breakdown: [] };
    const manaCost = manaInfo.cost;

    // v0.9.5 Partia 3: Arcymag Mana Overload (eff_mana_overload) & Wybuch Many (mana_singularity)
    const maxManaVal = Math.max(20, Number(s.maxMana) || 50);
    const refCurMana = Number.isFinite(opts.liveManaAvailable)
      ? Math.max(0, opts.liveManaAvailable)
      : maxManaVal * 0.85;
    const manaOverloadCost = (!hasBloodSacrifice && manaOverloadPct > 0)
      ? Math.min(Math.round(refCurMana), Math.round(maxManaVal * manaOverloadPct))
      : 0;
    const totalManaOverloadCost = manaOverloadCost + (treeMods.archmageOverloadCost || 0);
    const manaOverloadFlat = (manaOverloadCost > 0 ? Math.round(manaOverloadCost * manaOverloadPerMana) : 0)
      + (treeMods.archmageOverloadFlat || 0);
    const manaSingularityPerMana = 0.030 + Math.min(4, skillTier - 1) * 0.004; // 3.0%..4.6% / 1 Mana (cap 2.2x)
    const manaSingularityBurn = (spell.id === "mana_singularity" && !hasBloodSacrifice)
      ? Math.max(0, Math.round(Math.max(0, refCurMana - totalManaOverloadCost) * 0.12))
      : 0;
    const manaSingularityMul = spell.id === "mana_singularity"
      ? Math.min(2.2, 1 + manaSingularityBurn * manaSingularityPerMana)
      : 1.0;

    const totalCastMana = hasBloodSacrifice ? 0 : (manaCost + totalManaOverloadCost + manaSingularityBurn);
    const siphonRecoveryEst = manaSiphonPerHit > 0 ? Math.min(totalCastMana * 0.85, manaSiphonPerHit * 1.4) : 0;
    const netManaPerCast = Math.max(0, totalCastMana - siphonRecoveryEst);
    const manaPerSec = Math.round((netManaPerCast / Math.max(MIN_SPELL_CD, realCdSingle)) * 10) / 10;

    const pierceMul = hasPierce ? (1.10 + Math.min(5, pierceTierSum) * 0.10) : 1.0;
    const hasOffensiveEffect = Boolean(
      hasBurnSpread || iceBoomTier > 0 || poisonCloudTier > 0 || shockTier > 0
      || bloodBoomTier > 0 || execCfg || cursedSpec || goldBonus > 0 || hasEffNone
      || manaOverloadPct > 0 || alchemistPlagueTier > 0 || bloodVerdictSpec
      || critAmpChance > 0 || catalystPerStatus > 0
    );
    const healIsOffensive = spell.id === "heal" && (hasExplicitDelivery || hasOffensiveEffect || skillTier >= 5);
    const healPowerMul = 1 + Math.min(0.65, (Math.max(1, mult) - 1) * 0.45);
    const healSingleBoost = hasSingleDel ? (1 + singleDelHealBonus) : 1.0;
    const healBarrierCapPct = (s.keystones && s.keystones.glass_god_pact)
      ? 0
      : clamp((shieldPct > 0 ? 0.45 : 0.35) + (s.maxBarrierPct || 0), 0.35, 0.70);

    const duplicateGemIds = Object.keys(dupCounts).filter((id) => dupCounts[id] >= 2);

    return {
      spell,
      spellId,
      skillTier,
      skillQuality,
      skillQualMul,
      supports: resolvedSupports,
      dupCounts,
      duplicateGemIds,
      mult,
      aoeBonus,
      pierceMul,
      multiAdd,
      chainAdd,
      delOrbitMaxT,
      delOrbitExtraOrbs,
      novaBonus,
      hasSingleDel,
      singleDelHealBonus,
      hasNova,
      hasPierce,
      pierceTierSum,
      hasExplicitDelivery,
      hasOffensiveEffect,
      hasBurnSpread,
      iceBoomTier,
      poisonCloudTier,
      shockTier,
      shockAmp: shockTier > 0 ? shockAmp : 0.25,
      bloodBoomTier,
      leechBonus,
      goldBonus,
      shieldPct,
      echoMult,
      hasBloodSacrifice,
      forkSpec,
      vortexSpec,
      execCfg,
      cursedSpec,
      // Partia 3 support stats
      stepPulseDist,
      stepPulseBonusCps,
      parryWrathBonus,
      parryWrathBonusCps,
      homingTier,
      homingRangeMul,
      cascadeSpec,
      mineSpec,
      focusedBeamSpec,
      manaOverloadPct,
      manaOverloadPerMana,
      manaOverloadCost: totalManaOverloadCost,
      manaOverloadFlat,
      monolithActive: treeMods.monolithActive,
      bloodCovenantActive: treeMods.bloodCovenantActive,
      archmageOverloadCost: treeMods.archmageOverloadCost || 0,
      archmageOverloadFlat: treeMods.archmageOverloadFlat || 0,
      manaSingularityPerMana,
      manaSingularityBurn,
      manaSingularityMul,
      manaSiphonPerHit,
      alchemistPlagueTier,
      alchemistSpreadRadius,
      alchemistDotBonus,
      bloodVerdictSpec,
      critAmpChance,
      critAmpMult,
      catalystPerStatus,
      catalystReactionIcdMul,
      atkCdrSum,
      critResetSum,
      killCdrSec,
      moveCdrRateAdd,
      moveCdrSpeed,
      moveDmgBonus,
      hitProcBonus,
      hitProcMinCd,
      hitProcCount,
      hitProcBonusCps,
      overchargeCount,
      baseCd: spell.baseCd || 3.0,
      cdBase,
      cdr,
      effCd,
      realCdSingle,
      realCdAoe,
      manaInfo,
      manaCost,
      totalCastMana,
      manaPerSec,
      healIsOffensive,
      healPowerMul,
      healSingleBoost,
      healBarrierCapPct,
      hasKorisRing,
      crossBonuses: _collectCrossBonuses(spell, s, engine)
    };
  }

  function computeSpellMath(spellId, skillTier, supportGems, st, skillQuality = 0, engine = null) {
    const r = resolveSpellChainStats(
      { spellId, skillTier, skillQuality, supportGems },
      st,
      engine,
      { applyMoveMultLive: false }
    );
    if (!r) return null;
    const spell = r.spell;
    const s = st || (engine && typeof engine.getHeroStats === "function" ? engine.getHeroStats() : {
      maxHp: 130, maxMana: 50, spellPower: 12, attackDmg: 12, aps: 1.5, critChance: 0.05, critMult: 1.65, cdrPct: 0, aoeMult: 1, weaponClass: "sword"
    });
    const tSkill = r.skillTier;
    const moveUptime = 0.65;
    const movingDmgFactor = r.moveDmgBonus > 1 ? (1 + (r.moveDmgBonus - 1) * moveUptime) : 1;
    const staffEchoFactor = s.weaponClass === "staff"
      ? (s.keystones && s.keystones.staff_archmage_choir ? 1.43 : 1.18)
      : 1.0;
    const echoSupportFactor = r.echoMult > 0 ? (1 + r.echoMult) : 1.0;

    // Effective Crit Chance & Crit Damage including Wzmocnienie Krytyczne (eff_crit_amp) + active Crit Momentum stacks!
    const noCrit = Boolean((s.keystones && s.keystones.unyielding_blow) || (s.weaponClass === "warhammer" && s.keystones && s.keystones.hammer_anvil));
    const critAmpStacks = (engine && engine.hero && r.critAmpChance > 0) ? Math.min(5, engine.hero.critAmpStacks || 0) : (r.critAmpChance > 0 ? 2 : 0);
    const baseCrit = Number.isFinite(s.critChance) ? s.critChance : 0.12;
    const effCritChance = noCrit ? 0 : clamp(baseCrit + r.critAmpChance + critAmpStacks * 0.02, 0, 1.0);
    const effCritMult = (s.critMult || 1.75) + r.critAmpMult + critAmpStacks * 0.06;
    const critExpected = 1 + effCritChance * (effCritMult - 1);

    // Base Hit including Przeciążenie Many (eff_mana_overload) & Wybuch Many (mana_singularity, bez wykładniczego mnożenia flat!)
    const baseSpellRaw = s.spellPower * spell.scale * r.mult * movingDmgFactor;
    const rawBase = Math.max(2, Math.round(baseSpellRaw * r.manaSingularityMul + r.manaOverloadFlat));
    const shieldAmt = r.shieldPct > 0 ? Math.round(s.maxHp * Math.min(0.18, r.shieldPct)) : 0;

    // Statuses applied by this chain (works for BOTH damaging spells AND heal!)
    const statuses = [];
    if (spell.element === "fire" || r.hasBurnSpread) statuses.push("burn");
    if (spell.element === "cold" || r.iceBoomTier > 0) statuses.push("chill");
    if (spell.element === "poison" || r.poisonCloudTier > 0 || r.alchemistPlagueTier > 0) statuses.push("poison");
    if (spell.element === "lightning" || r.shockTier > 0) statuses.push("shock");
    if (spell.element === "blood" || spell.id === "orbit_blades" || r.bloodBoomTier > 0 || r.bloodVerdictSpec) statuses.push("bleed");
    if (spell.id === "arcane_nova") statuses.push("sunder");

    const manaBreakdown = (r.manaInfo && Array.isArray(r.manaInfo.breakdown))
      ? r.manaInfo.breakdown.map((b) => ({ name: b.name, mul: b.manaMul }))
      : [];
    const baseManaCost = (r.manaInfo && Number.isFinite(r.manaInfo.baseCost)) ? r.manaInfo.baseCost : (spell.manaCost || 6);
    const manaMulVal = (r.manaInfo && Number.isFinite(r.manaInfo.totalMul)) ? r.manaInfo.totalMul : 1;
    const extraTriggerCps = r.hitProcBonusCps + r.stepPulseBonusCps + r.parryWrathBonusCps * (1 + r.parryWrathBonus) * (effCritMult / Math.max(1, critExpected));

    const buildCommonMechanics = () => {
      const m = [];
      if (r.overchargeCount > 0) m.push(`Przeciążenie ×${r.overchargeCount}`);
      if (r.echoMult > 0) m.push(`Echo Zaklęcia (+${Math.round(r.echoMult * 100)}%)`);
      if (r.hasBloodSacrifice) m.push("Krwawa Ofiara (0 Many, -18% CD)");
      if (r.stepPulseDist > 0) m.push(`Puls Kroku (darmowy rzut co ${r.stepPulseDist}px)`);
      if (r.parryWrathBonus > 0) m.push(`Gniew Parady (Kryt +${Math.round(r.parryWrathBonus * 100)}%, -50% CD)`);
      if (r.homingTier > 0) m.push(`Poszukiwacz Celów (+${Math.round((r.homingRangeMul - 1) * 100)}% zas.)`);
      if (r.cascadeSpec) m.push(`Kaskada Fal (${r.cascadeSpec.waves}× narastające wybuchy)`);
      if (r.mineSpec) m.push(`Runiczna Mina (${r.mineSpec.count}× mina, ×${r.mineSpec.dmgMul.toFixed(2)})`);
      if (r.focusedBeamSpec) m.push(`Wiązka Skupiona (+${Math.round(r.focusedBeamSpec.bossBonusMul * 100)}% w Bossów)`);
      if (r.forkSpec) m.push(`Rozszczepienie (${r.forkSpec.count} odłamki${r.forkSpec.ricochet > 0 ? `, +${r.forkSpec.ricochet} odbicie` : ""})`);
      if (r.vortexSpec) m.push(`Wir Grawitacji (${r.vortexSpec.duration.toFixed(1)}s, -35% Ruchu)`);
      if (r.manaOverloadCost > 0) m.push(`Przeciążenie Many (-${r.manaOverloadCost} Many → +${r.manaOverloadFlat} płask. obr.)`);
      if (r.manaSiphonPerHit > 0) m.push(`Kradzież Many (-15% kosztu, +${r.manaSiphonPerHit.toFixed(1)} Many/traf.)`);
      if (r.alchemistPlagueTier > 0) m.push(`Zaraza Alchemika (2× Trucizna + Rozlew ${r.alchemistSpreadRadius}px)`);
      if (r.bloodVerdictSpec) m.push(`Krwawy Osąd (Detonacja ≥2 Krwawień +${(r.bloodVerdictSpec.healPct * 100).toFixed(1)}% HP)`);
      if (r.critAmpChance > 0) m.push(`Wzmocnienie Krytyczne (+${Math.round(r.critAmpChance * 100)}% Kryt, +${Math.round(r.critAmpMult * 100)}% Obr. Kryt)`);
      if (r.catalystPerStatus > 0) m.push(`Katalizator Żywiołów (+${Math.round(r.catalystPerStatus * 100)}%/status, -30% CD Reakcji)`);
      if (r.execCfg) m.push(`Kat Egzekutor (Dobitka ${(r.execCfg.mobCullPct * 100).toFixed(1)}% / Boss ${(r.execCfg.bossCullPct * 100).toFixed(0)}%)`);
      if (r.cursedSpec) m.push(`Przeklęta Ziemia (+${Math.round(r.cursedSpec.amp * 100)}% obr., -20% Pancerza)`);
      if (r.hasBurnSpread) m.push("Szerzenie Ognia");
      if (r.iceBoomTier > 0) m.push(`Wybuch Lodu (${(4.0 + r.iceBoomTier * 1.2).toFixed(1)}% HP)`);
      if (r.bloodBoomTier > 0) m.push(`Krwawa Eksplozja (${(4.0 + r.bloodBoomTier * 1.1).toFixed(1)}% HP)`);
      if (r.poisonCloudTier > 0) m.push(`Chmura Trucizny (${(2.5 + r.poisonCloudTier * 0.8).toFixed(1)}s)`);
      if (r.shockTier > 0) m.push(`Porażenie (+${Math.round(r.shockAmp * 100)}% DMG)`);
      if (r.leechBonus > 0 || spell.element === "blood") m.push(`Kradzież +${Math.round((r.leechBonus + (spell.element === "blood" ? 0.04 : 0)) * 100)}%`);
      if (shieldAmt > 0) m.push(`Bariera +${shieldAmt}`);
      if (r.goldBonus > 0) m.push(`Złoto +${Math.round(r.goldBonus * 100)}%`);
      if (s.weaponClass === "staff") m.push(s.keystones && s.keystones.staff_archmage_choir ? "Chór Echa (60% Echo Kostura)" : "Echo Kostura (+18% DPS)");
      if (r.monolithActive) m.push("Monolit Jednego Zaklęcia (+70% DMG, -25% CD, +25% AoE)");
      if (r.bloodCovenantActive) m.push("Przymierze Krwi (0 Many, 7% HP, +35% DMG)");
      if (r.archmageOverloadFlat > 0) m.push(`Przeciążenie Arcymaga (-${r.archmageOverloadCost} Many → +${r.archmageOverloadFlat} DMG)`);
      if (s.keystones && s.keystones.glass_god_pact) m.push("Pakt Szklanego Boga (100% Kryt!)");
      if (r.hasKorisRing) m.push("Rezonans Korisa (-1.2s CD / 6s)");
      if (r.hitProcCount > 0) m.push(`Mściwa Kontra (+${Math.round(r.hitProcBonus * 100)}%)`);
      if (r.moveDmgBonus > 1) m.push(`Ruch: +${Math.round((r.moveDmgBonus - 1) * 100)}% DMG`);
      if (r.duplicateGemIds.length > 0) m.push("Duplikat wsparcia (skalowanie 100%/60%/35%)");
      return m;
    };

    // --- SPECIAL: TARCZA ODNOWY (heal) — Full Healing + Holy Burst / Delivery / T5 Aegis! ---
    if (spell.id === "heal") {
      const healAmt = Math.round(s.maxHp * (0.14 + tSkill * 0.03 + Math.min(0.12, r.leechBonus)) * r.healPowerMul * r.healSingleBoost);
      const barrierCap = Math.round(s.maxHp * r.healBarrierCapPct);
      const barrierAmt = tSkill >= 5
        ? barrierCap
        : Math.min(barrierCap, Math.round(healAmt * (tSkill >= 2 ? 0.55 : 0.42) * r.healSingleBoost) + shieldAmt);
      const cps = (1 / r.realCdSingle) + extraTriggerCps;
      const cpsAoeH = (1 / r.realCdAoe) + extraTriggerCps;
      const aegisBaseDmg = tSkill >= 5 ? Math.round((s.spellPower * 1.80 * r.mult * movingDmgFactor) + r.manaOverloadFlat) : 0;
      let holySingleDps = tSkill >= 5 ? Math.round(aegisBaseDmg * critExpected * cps * echoSupportFactor) : 0;
      let holyAoeDps = tSkill >= 5 ? Math.round(aegisBaseDmg * critExpected * cpsAoeH * 3.2 * echoSupportFactor) : 0;
      let holyHit = aegisBaseDmg;
      const holyTags = [];

      if (r.hasExplicitDelivery) {
        const holyRaw = Math.max(2, Math.round((s.spellPower * 0.72 * r.mult * movingDmgFactor + r.manaOverloadFlat) * r.pierceMul));
        let hHitsS = 0;
        let hHitsA = 0;
        let holyUsedProj = false;
        holyHit = r.forkSpec ? Math.max(2, Math.round(holyRaw * 0.85)) : holyRaw;
        if (r.delOrbitMaxT > 0) {
          const cnt = Math.min(8, (r.delOrbitMaxT >= 3 ? 4 : 3) + r.delOrbitExtraOrbs + r.multiAdd);
          hHitsS += 2.6; hHitsA += cnt * 2.2;
          holyHit = Math.max(2, Math.round(holyRaw * 0.42));
          holyTags.push(`${cnt}× Święta Orbita`);
        }
        if (r.hasNova) {
          hHitsS += 1.0; hHitsA += 3.2;
          holyTags.push(`Święta Nowa ${190 + r.novaBonus}px`);
          if (r.multiAdd > 0 && r.delOrbitMaxT === 0) {
            const radBolts = Math.min(8, r.multiAdd * 2);
            hHitsS += 0.45; hHitsA += radBolts * 0.62;
            holyTags.push(`+${radBolts} pocisków`);
          }
        }
        if (r.delOrbitMaxT === 0 && !r.hasNova && (r.hasPierce || r.multiAdd > 0 || r.homingTier > 0 || (r.chainAdd === 0 && !r.cascadeSpec && !r.mineSpec && !r.focusedBeamSpec))) {
          const cnt = Math.min(9, 1 + r.multiAdd);
          hHitsS += cnt > 1 ? Math.min(2.2, 1 + (cnt - 1) * 0.3) : 1;
          hHitsA += r.hasPierce ? cnt * 3.0 : Math.max(1.8, cnt * 1.6);
          holyUsedProj = true;
          holyTags.push(r.hasPierce ? (cnt > 1 ? `${cnt}× Święta Włócznia` : "Święta Włócznia") : cnt > 1 ? `${cnt}× Święty Pocisk` : "Święty Cios");
        }
        if (r.chainAdd > 0 && r.delOrbitMaxT === 0) {
          hHitsS += holyUsedProj ? 0.55 : 1.0;
          hHitsA += Math.min(6, r.chainAdd + (r.hasNova || holyUsedProj ? 0 : r.multiAdd)) * 0.85;
          holyTags.push(`+Święty Łańcuch ×${r.chainAdd}`);
        } else if (r.chainAdd > 0 && r.delOrbitMaxT > 0) {
          hHitsS += 0.45; hHitsA += Math.min(4, r.chainAdd) * 0.55;
          holyTags.push(`+Łańcuch ×${r.chainAdd}`);
        }
        if (r.forkSpec) {
          hHitsS += 0.85 * (r.forkSpec.dmgRatio || 0.6);
          hHitsA += (2.4 + r.forkSpec.count * 0.9) * (r.forkSpec.dmgRatio || 0.6);
          holyTags.push(`+Krzyż ±90°`);
        }
        if (r.vortexSpec) {
          hHitsS += 3 * r.vortexSpec.pulseRatio; hHitsA += 3 * r.vortexSpec.pulseRatio * 2.5;
          holyTags.push(`+Wir Grawitacji`);
        }
        if (r.cascadeSpec) {
          hHitsS += r.cascadeSpec.waves * r.cascadeSpec.dmgRatio * 0.85;
          hHitsA += r.cascadeSpec.waves * r.cascadeSpec.dmgRatio * 2.4;
          holyTags.push(`+Kaskada ×${r.cascadeSpec.waves}`);
        }
        if (r.mineSpec) {
          hHitsS += r.mineSpec.count * r.mineSpec.dmgMul * 0.72;
          hHitsA += r.mineSpec.count * r.mineSpec.dmgMul * 2.2;
          holyTags.push(`+Mina ×${r.mineSpec.count}`);
        }
        if (r.focusedBeamSpec) {
          hHitsS += 1.0 * (1 + r.focusedBeamSpec.bossBonusMul);
          hHitsA += 3.2;
          holyTags.push(`+Wiązka (+${Math.round(r.focusedBeamSpec.bossBonusMul * 100)}% Boss)`);
        }
        let hSingle = holyHit * critExpected * hHitsS * cps * echoSupportFactor;
        let hAoe = holyHit * critExpected * hHitsA * cpsAoeH * echoSupportFactor;
        if (r.execCfg) {
          const below40Mul = 1 / (0.60 + 0.40 / (1 + r.execCfg.lowHpBonus));
          hSingle *= below40Mul / Math.max(0.5, 1 - r.execCfg.bossCullPct);
          hAoe *= below40Mul / Math.max(0.5, 1 - r.execCfg.mobCullPct);
        }
        if (r.cursedSpec) {
          hSingle *= (1 + r.cursedSpec.amp * 0.92);
          hAoe *= (1 + r.cursedSpec.amp * 0.92);
        }
        if (r.catalystPerStatus > 0) {
          const estStatuses = Math.max(1, statuses.length + (r.cursedSpec ? 1 : 0));
          hSingle *= (1 + r.catalystPerStatus * estStatuses);
          hAoe *= (1 + r.catalystPerStatus * estStatuses);
        }
        holySingleDps += Math.round(hSingle);
        holyAoeDps += Math.round(hAoe);
      } else if (r.hasOffensiveEffect) {
        // Base Święty Rozbłysk (155px, 0.55x SP * mult) for ANY offensive eff_* on heal!
        const burstRaw = Math.max(2, Math.round(s.spellPower * 0.55 * r.mult * movingDmgFactor + r.manaOverloadFlat));
        holyHit = Math.max(holyHit, burstRaw);
        let bSingle = burstRaw * critExpected * 1.0 * cps * echoSupportFactor;
        let bAoe = burstRaw * critExpected * 2.8 * cpsAoeH * echoSupportFactor;
        if (r.execCfg) {
          const below40Mul = 1 / (0.60 + 0.40 / (1 + r.execCfg.lowHpBonus));
          bSingle *= below40Mul / Math.max(0.5, 1 - r.execCfg.bossCullPct);
          bAoe *= below40Mul / Math.max(0.5, 1 - r.execCfg.mobCullPct);
        }
        if (r.cursedSpec) {
          bSingle *= (1 + r.cursedSpec.amp * 0.92);
          bAoe *= (1 + r.cursedSpec.amp * 0.92);
        }
        if (r.catalystPerStatus > 0) {
          const estStatuses = Math.max(1, statuses.length + (r.cursedSpec ? 1 : 0));
          bSingle *= (1 + r.catalystPerStatus * estStatuses);
          bAoe *= (1 + r.catalystPerStatus * estStatuses);
        }
        holySingleDps += Math.round(bSingle);
        holyAoeDps += Math.round(bAoe);
        holyTags.push("Święty Rozbłysk 155px");
      }

      const healMechanics = [
        `Leczenie: +${healAmt} HP (moc ×${r.healPowerMul.toFixed(2)})`,
        `Bariera: +${barrierAmt} (limit ${Math.round(r.healBarrierCapPct * 100)}% HP)`,
        tSkill >= 2 ? "Usuwa Ogień, Truciznę, Mróz i Porażenie" : "Usuwa Podpalenie i Truciznę",
        ...(tSkill >= 3 ? ["T3: Odrzut i ogłuszenie (165px)"] : []),
        ...(tSkill >= 4 ? ["T4: +38% Pędu (2.5s)"] : []),
        ...(tSkill >= 5 ? [`T5: Święta Aegis 220px (${aegisBaseDmg} obr.)`] : []),
        ...buildCommonMechanics()
      ];

      return {
        spellId: spell.id,
        spell,
        skillTier: tSkill,
        isSupportUtility: true,
        healIsOffensive: r.healIsOffensive,
        rawHit: holyHit,
        critHit: Math.round(holyHit * effCritMult),
        avgHit: Math.round(holyHit * critExpected),
        healAmt,
        barrierAmt,
        barrierCapPct: Math.round(r.healBarrierCapPct * 100),
        hps: Math.round(healAmt * cps * echoSupportFactor),
        baseCd: r.baseCd,
        effCd: Math.round(r.effCd * 100) / 100,
        realCdSingle: Math.round(r.realCdSingle * 100) / 100,
        realCdAoe: Math.round(r.realCdAoe * 100) / 100,
        castsPerSecSingle: Math.round(cps * 100) / 100,
        castsPerSecAoe: Math.round(cpsAoeH * 100) / 100,
        manaCost: r.manaCost,
        baseManaCost,
        manaMul: manaMulVal,
        isBloodSacrifice: r.hasBloodSacrifice,
        manaBreakdown,
        manaInfo: r.manaInfo,
        manaPerSec: r.manaPerSec,
        dpsSingle: holySingleDps,
        dpsAoe: holyAoeDps,
        deliverySummary: holyTags.length > 0
          ? `Leczy +${healAmt} HP + ${holyTags.join(" ")}`
          : (tSkill >= 5 ? `Leczy +${healAmt} HP + Święta Aegis 220px` : `Leczy +${healAmt} HP + ${barrierAmt} Bariery`),
        statuses,
        mechanics: healMechanics,
        crossBonuses: r.crossBonuses,
        staffEcho: false,
        goldBonusPct: Math.round(r.goldBonus * 100),
        leechPct: Math.round(r.leechBonus * 100),
        shieldAmt,
        shockAmpPct: Math.round(r.shockAmp * 100)
      };
    }

    // --- ALL 13 DAMAGING ACTIVE SKILLS (incl. 4 new Partia 3 skills!) ---
    let perHitRaw = rawBase;
    let hitsSingle = 1;
    let hitsAoe = 1;
    let deliverySummary = "Pojedynczy cel";
    const extraTags = [];
    let customForkHandled = false;
    let customCascadeHandled = false;
    let customMineHandled = false;
    let customFocusedBeamHandled = false;

    if (spell.id === "mana_singularity" && r.delOrbitMaxT === 0) {
      const implRad = Math.round((165 + (tSkill >= 2 ? 32 : 0) + (r.hasNova ? r.novaBonus : 0)) * (s.aoeMult || 1) * r.aoeBonus);
      perHitRaw = Math.round(rawBase * r.pierceMul);
      hitsSingle = 1.0 + (tSkill >= 5 ? 0.55 : 0) + (tSkill >= 3 ? 0.45 : 0);
      hitsAoe = Math.min(8.5, 3.6 * (implRad / 165)) + (tSkill >= 5 ? 2.4 : 0) + (tSkill >= 3 ? 1.8 : 0);
      if (r.multiAdd > 0) {
        hitsSingle += Math.min(1.6, r.multiAdd * 0.35);
        hitsAoe += r.multiAdd * 1.4;
        extraTags.push(`+${r.multiAdd} implozji`);
      }
      if (r.hasNova) {
        hitsSingle += 0.45; hitsAoe += 2.2;
        extraTags.push("+Nowa 360°");
      }
      if (r.hasPierce) {
        hitsSingle += 0.65; hitsAoe += 2.5;
        extraTags.push("+Włócznia Many");
      }
      if (r.chainAdd > 0) {
        hitsSingle += 0.55; hitsAoe += Math.min(6, r.chainAdd) * 0.72;
        extraTags.push(`+Łańcuch ×${r.chainAdd}`);
      }
      deliverySummary = `Implozja Many (${implRad}px, -${r.manaSingularityBurn} Many → ×${r.manaSingularityMul.toFixed(2)})${extraTags.length ? " " + extraTags.join(" ") : ""}`;
    } else if (spell.id === "frost_totem" && r.delOrbitMaxT === 0) {
      const maxTotems = Math.min(4, (tSkill >= 3 ? 3 : 2) + (r.multiAdd > 0 ? 1 : 0));
      const dur = tSkill >= 5 ? 10.5 : tSkill >= 2 ? 9.0 : 7.0;
      const fireInt = tSkill >= 4 ? 0.68 : tSkill >= 2 ? 0.78 : 0.95;
      const avgActive = Math.min(maxTotems, Math.max(1, dur / Math.max(0.6, r.realCdSingle)));
      const shotsPerCast = Math.max(2.0, (Math.min(dur, r.realCdSingle * maxTotems) / fireInt) * (avgActive / Math.max(1, maxTotems)));
      const projPerShot = Math.min(7, 1 + (tSkill >= 5 ? 2 : 0) + r.multiAdd);
      perHitRaw = Math.max(2, Math.round(rawBase * r.pierceMul));
      hitsSingle = shotsPerCast * (projPerShot > 1 ? Math.min(2.2, 1 + (projPerShot - 1) * 0.28) : 1) + (tSkill >= 5 ? 1.2 : 0);
      hitsAoe = shotsPerCast * (r.hasNova ? 3.2 : r.hasPierce ? projPerShot * 2.8 : projPerShot * 1.8) + (tSkill >= 5 ? 3.4 : 0);
      if (r.hasNova) extraTags.push("+Mroźna Nowa");
      if (r.hasPierce) extraTags.push("+Przebicie");
      if (r.chainAdd > 0) {
        hitsSingle += shotsPerCast * 0.35;
        hitsAoe += shotsPerCast * Math.min(5, r.chainAdd) * 0.55;
        extraTags.push(`+Łańcuch ×${r.chainAdd}`);
      }
      deliverySummary = `${maxTotems}× Totem (${dur.toFixed(1)}s, strzał/${fireInt.toFixed(2)}s)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
    } else if (spell.id === "blood_lance" && r.delOrbitMaxT === 0) {
      const tierExtra = tSkill >= 5 ? 2 : tSkill >= 3 ? 1 : 0;
      const count = Math.min(9, 1 + tierExtra + r.multiAdd);
      const rampStep = [0.15, 0.20, 0.24, 0.27, 0.30][Math.min(4, tSkill - 1)] || 0.15;
      const rampCap = tSkill >= 4 ? 1.50 : 1.20;
      perHitRaw = Math.round((count > 1 ? rawBase * 0.88 : rawBase) * r.pierceMul);
      const avgAoeRamp = 1 + Math.min(rampCap, rampStep * 2.5);
      hitsSingle = (count > 1 ? Math.min(2.2, 1 + (count - 1) * 0.28) : 1) + (tSkill >= 5 ? 0.55 : 0);
      hitsAoe = count * 3.8 * avgAoeRamp + (tSkill >= 5 ? 2.2 : 0);
      if (r.hasNova) {
        hitsSingle += 0.55; hitsAoe += 2.6;
        extraTags.push("+Salwa 360°");
      }
      if (r.chainAdd > 0) {
        hitsSingle += 0.55; hitsAoe += Math.min(6, r.chainAdd) * 0.72;
        extraTags.push(`+Łańcuch ×${r.chainAdd}`);
      }
      deliverySummary = `${count}× Krwawa Lanca (+${Math.round(rampStep * 100)}%/cel do +${Math.round(rampCap * 100)}%)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
    } else if (spell.id === "storm_cyclone" && r.delOrbitMaxT === 0) {
      const spawnedPerCast = Math.min(5, (tSkill >= 3 ? 2 : 1) + (r.multiAdd > 0 ? Math.min(2, r.multiAdd) : 0));
      const dur = tSkill >= 3 ? 5.5 : 4.2;
      const tickInt = tSkill >= 2 ? 0.28 : 0.34;
      const maxAbsorb = tSkill >= 4 ? 2 : 1;
      const absorbMul = 1 + 0.25 * maxAbsorb * 0.70;
      const rad = Math.round((118 * (tSkill >= 2 ? 1.25 : 1.0) + (r.hasNova ? r.novaBonus * 0.4 : 0)) * (s.aoeMult || 1) * r.aoeBonus);
      const ticksPerCast = Math.max(3, (Math.min(dur, r.realCdSingle * 2.2) / tickInt));
      perHitRaw = Math.max(2, Math.round(rawBase * r.pierceMul * absorbMul));
      hitsSingle = ticksPerCast * Math.min(2.2, 1 + (spawnedPerCast - 1) * 0.38) * 0.65 + (tSkill >= 5 ? 1.4 : 0);
      hitsAoe = ticksPerCast * Math.min(4.8, 1.8 + spawnedPerCast * 0.75) + (tSkill >= 5 ? 3.5 : 0);
      if (r.hasNova) extraTags.push("+Burza 360°");
      if (r.chainAdd > 0) {
        hitsSingle += 0.85; hitsAoe += Math.min(6, r.chainAdd) * 0.95;
        extraTags.push(`+Łańcuch ×${r.chainAdd}`);
      }
      deliverySummary = `${spawnedPerCast}× Tornado (${rad}px, maks. 5, wchłania ${maxAbsorb} żyw.)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
    } else if (spell.id === "orbit_blades" || r.delOrbitMaxT > 0) {
      const isOrbitBlades = spell.id === "orbit_blades";
      const baseBlades = isOrbitBlades
        ? (tSkill >= 5 ? 6 : tSkill >= 4 ? 5 : tSkill >= 2 ? 4 : 3)
        : (r.delOrbitMaxT >= 3 ? 4 : 3);
      const count = isOrbitBlades
        ? Math.min(8, baseBlades + (r.delOrbitMaxT > 0 ? 1 + r.delOrbitExtraOrbs : 0) + r.multiAdd)
        : Math.min(8, baseBlades + r.delOrbitExtraOrbs + r.multiAdd);
      const dur = isOrbitBlades ? (3.6 + (tSkill >= 3 ? 0.8 : 0)) : 3.6;
      const rad = Math.round(((isOrbitBlades ? (132 + (tSkill >= 3 ? 28 : 0)) : 152) + (r.hasNova ? r.novaBonus * 0.65 : 0)) * (s.aoeMult || 1) * r.aoeBonus);
      const hitIcd = isOrbitBlades ? 0.22 : 0.25;
      perHitRaw = Math.max(2, Math.round(rawBase * (isOrbitBlades ? 0.40 : 0.28) * r.pierceMul));
      const activeDurSingle = Math.min(dur, r.realCdSingle);
      const activeDurAoe = Math.min(dur, r.realCdAoe);
      const refreshPulseSingle = r.realCdSingle < dur ? 0.35 / (isOrbitBlades ? 0.40 : 0.28) : 0;
      const refreshPulseAoe = r.realCdAoe < dur ? 0.35 / (isOrbitBlades ? 0.40 : 0.28) : 0;
      hitsSingle = Math.max(1.2, (activeDurSingle / hitIcd) * 0.60) + refreshPulseSingle * 0.9;
      hitsAoe = Math.max(2.5, (activeDurAoe / hitIcd) * Math.min(3.8, 1.3 + count * 0.32)) + refreshPulseAoe * 2.8;
      if (spell.id === "light_beam" || spell.id === "fireball" || spell.id === "meteor_rain" || spell.id === "spark") {
        hitsSingle += 0.42;
        hitsAoe += 1.35;
      }
      if (r.hasNova || (isOrbitBlades && tSkill >= 5)) {
        hitsSingle += 0.75; hitsAoe += 2.2;
        extraTags.push("+Nowa 360°");
      }
      if (r.hasPierce) {
        hitsSingle += 0.72; hitsAoe += 2.2;
        extraTags.push("+Fala Przebijająca");
      }
      if (r.chainAdd > 0) {
        hitsSingle += 0.95; hitsAoe += Math.min(6, r.chainAdd) * 0.95;
        extraTags.push(`+Łańcuch ×${r.chainAdd}`);
      }
      deliverySummary = `${count}× orbita (${rad}px, ${dur.toFixed(1)}s, ICD ${hitIcd.toFixed(2)}s)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
    } else if (spell.id === "meteor_rain") {
      const tierExtraMeteors = (tSkill >= 2 ? 2 : 0) + (tSkill >= 4 ? 1 : 0);
      const lineTracks = r.hasPierce && r.multiAdd > 0 ? Math.min(3, 1 + Math.min(2, r.multiAdd)) : 1;
      const meteorsPerLine = r.pierceTierSum >= 3 ? 4 : 3;
      const count = r.hasPierce
        ? lineTracks * meteorsPerLine
        : r.hasNova
          ? Math.min(11, 5 + (tSkill >= 3 ? 1 : 0) + r.multiAdd * 2)
          : Math.min(11, 2 + tSkill + tierExtraMeteors + r.multiAdd);
      const impactRad = Math.round((130 + (r.hasNova ? 48 + r.novaBonus * 0.5 : 0)) * (tSkill >= 2 ? 1.18 : 1.0) * (s.aoeMult || 1) * r.aoeBonus);
      perHitRaw = Math.round(rawBase * 0.85 * r.pierceMul);
      hitsSingle = Math.min(count, 1.45 + count * 0.36) + (tSkill >= 5 ? 0.9 : 0) + (tSkill >= 3 ? 0.65 : 0);
      hitsAoe = count * (r.hasPierce ? 2.8 : r.hasNova ? 2.55 : 2.35) + (tSkill >= 5 ? 2.8 : 0) + (tSkill >= 3 ? 1.8 : 0);
      if (r.hasPierce) extraTags.push(lineTracks > 1 ? `+${lineTracks}× Linia Przebijająca` : "+Linia Przebijająca");
      else if (r.hasNova) extraTags.push(r.multiAdd > 0 ? "+Podwójny Pierścień 360°" : "+Pierścień 360°");
      else if (r.multiAdd > 0) extraTags.push("+Wachlarz");
      if (tSkill >= 5) extraTags.push("+Meteor Apokalipsy");
      if (r.chainAdd > 0) {
        hitsSingle += Math.min(2.6, count * 0.38);
        hitsAoe += count * (Math.min(4, r.chainAdd) * 0.42 + 0.85);
        extraTags.push(`+Łańcuch ×${Math.min(6, r.chainAdd)}`);
      }
      deliverySummary = `${count}× meteor (obszar ${impactRad}px)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
    } else if (spell.id === "light_beam") {
      const tierExtraBeams = tSkill >= 5 ? 2 : 0;
      const count = Math.min(9, 1 + tierExtraBeams + r.multiAdd);
      const beamW = Math.round(40 * (tSkill >= 2 ? 1.35 : 1.0) * (r.hasPierce ? 1.35 : 1.0) * (s.aoeMult || 1) * r.aoeBonus);
      perHitRaw = Math.round(rawBase * r.pierceMul * (tSkill >= 2 ? 1.15 : 1.0) * (r.hasPierce ? 1.25 : 1.0));
      hitsSingle = count > 1 ? Math.min(2.4, 1 + (count - 1) * 0.25) : 1;
      hitsAoe = (count + (tSkill >= 3 ? 1 : 0)) * (r.hasPierce ? 4.3 : 3.6);
      if (tSkill >= 3) extraTags.push("+Krzyż 180°");
      if (r.hasNova || tSkill >= 5) {
        hitsSingle += r.hasNova ? 0.97 : 0.62;
        hitsAoe += r.hasNova ? 4.0 : 2.2;
        extraTags.push(r.hasNova ? "+Nowa 360° + 6× Wiązka" : "+Nowa 360°");
      }
      if (r.chainAdd > 0) {
        hitsSingle += 0.58; hitsAoe += Math.min(6, r.chainAdd) * 0.72;
        extraTags.push(`+Łańcuch ×${r.chainAdd}`);
      }
      if (r.forkSpec) {
        customForkHandled = true;
        perHitRaw = Math.max(2, Math.round(perHitRaw * 0.85));
        const prismRatio = (r.forkSpec.dmgRatio || 0.6) * 0.95;
        const hasBackFlare = r.forkSpec.count >= 3;
        const refractCount = Math.min(4, count);
        hitsSingle += (1.15 + (hasBackFlare ? 0.45 : 0)) * prismRatio;
        hitsAoe += refractCount * (5.2 + (hasBackFlare ? 1.8 : 0) + (r.hasPierce ? 1.4 : 0)) * prismRatio;
        deliverySummary = `${count}× promień + Pryzmat ±90°${hasBackFlare ? "/180°" : ""} + Wybuch${extraTags.length ? " " + extraTags.join(" ") : ""}`;
      } else {
        deliverySummary = `${count}× promień (szer. ${beamW * 2}px)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
      }
    } else if (spell.id === "blood_magic") {
      const tierExtra = tSkill >= 5 ? 2 : tSkill >= 3 ? 1 : 0;
      const count = Math.min(9, 1 + tierExtra + r.multiAdd);
      perHitRaw = Math.round((count > 1 ? rawBase * 0.85 : rawBase) * r.pierceMul);
      const returnFactor = tSkill >= 4 ? 2.45 : 2.0;
      hitsSingle = returnFactor * (count > 1 ? 1.25 : 1);
      hitsAoe = count * (tSkill >= 4 ? 5.2 : 4.4);
      if (r.hasNova || tSkill >= 5) {
        hitsSingle += 0.65; hitsAoe += 2.4;
        extraTags.push("+Krwawa Nowa");
      }
      if (r.chainAdd > 0) {
        hitsSingle += 0.72; hitsAoe += Math.min(6, r.chainAdd) * 0.82;
        extraTags.push(`+Łańcuch ×${r.chainAdd}`);
      }
      deliverySummary = `${count}× kosa-bumerang${extraTags.length ? " " + extraTags.join(" ") : ""}`;
    } else if (r.hasNova || spell.id === "arcane_nova" || (spell.id === "splash" && !r.hasExplicitDelivery)) {
      const stackedNova = (spell.id === "arcane_nova" || spell.id === "splash") && r.hasNova;
      let tierRadMul = 1.0;
      if (spell.id === "splash") tierRadMul = tSkill >= 5 ? 1.35 : tSkill >= 2 ? 1.24 : 1.0;
      else if (spell.id === "arcane_nova" && tSkill >= 2) tierRadMul = 1.25;
      const rad = Math.round((205 + (stackedNova ? (tSkill * 20 + r.novaBonus) : (r.hasNova ? r.novaBonus : tSkill * 20))) * tierRadMul * (s.aoeMult || 1) * r.aoeBonus);
      perHitRaw = Math.round(rawBase * r.pierceMul * (stackedNova ? 1.15 : 1.0));
      const hasEchoWave = (spell.id === "arcane_nova" && tSkill >= 3) || (spell.id === "splash" && tSkill >= 4);
      hitsSingle = hasEchoWave ? 1.62 : 1;
      hitsAoe = Math.min(7.5, 3.2 * (rad / 205)) * (hasEchoWave ? 1.55 : 1.0);
      if (hasEchoWave) extraTags.push("+Wtórna Fala");
      let radCount = r.multiAdd > 0 ? Math.min(8, r.multiAdd * 2) : 0;
      if (spell.id === "splash" && tSkill >= 3) radCount = Math.max(radCount, tSkill >= 5 ? 8 : 4);
      if (spell.id === "arcane_nova" && tSkill >= 5) radCount = Math.max(radCount, 8);
      if (radCount > 0) {
        hitsSingle += Math.min(1.5, 0.55 * (1 + radCount * 0.12));
        hitsAoe += radCount * 0.65;
        extraTags.push(`+${radCount} pocisków 360°`);
      }
      if (r.hasPierce && spell.id === "arcane_nova") {
        hitsSingle += 0.65; hitsAoe += 2.4;
        extraTags.push("+3× Przebicie");
      }
      if (r.chainAdd > 0) {
        hitsSingle += 0.55; hitsAoe += Math.min(5, r.chainAdd) * 0.55;
        extraTags.push(`+Łańcuch ×${r.chainAdd}`);
      }
      deliverySummary = `Nowa 360° (${rad}px)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
    } else if (spell.id === "spark" && r.hasPierce) {
      const railCount = Math.min(5, 1 + r.multiAdd);
      perHitRaw = Math.round(rawBase * r.pierceMul);
      hitsSingle = railCount > 1 ? Math.min(2.2, 1 + (railCount - 1) * 0.25) : 1;
      hitsAoe = railCount * 3.8;
      if (r.chainAdd > 0) {
        hitsSingle += 0.58; hitsAoe += Math.min(6, r.chainAdd) * 0.72;
        extraTags.push(`+Łańcuch ×${r.chainAdd}`);
      }
      deliverySummary = `${railCount}× Wiązka Piorunów${extraTags.length ? " " + extraTags.join(" ") : ""}`;
    } else if ((r.chainAdd > 0 && (spell.id === "spark" || (!r.hasPierce && r.multiAdd === 0))) || (spell.id === "spark" && r.multiAdd === 0 && !r.hasPierce && !r.hasNova && r.delOrbitMaxT === 0)) {
      const baseJumps = spell.id === "spark" ? (tSkill * 2 + (tSkill >= 5 ? 4 : tSkill >= 2 ? 2 : 0)) : 0;
      const jumps = Math.min(18, 2 + baseJumps + r.chainAdd + r.multiAdd);
      const forks = (spell.id === "spark")
        ? Math.min(5, ((tSkill >= 3) ? 2 : 1) + (r.chainAdd > 0 ? r.multiAdd : 0))
        : 1;
      perHitRaw = Math.round(rawBase * r.pierceMul);
      hitsSingle = forks + (spell.id === "spark" && tSkill >= 4 ? 0.75 : 0);
      const effJumps = Math.min(jumps, 9);
      let chainSum = 0;
      for (let j = 0; j < effJumps; j++) chainSum += Math.pow(0.92, j);
      hitsAoe = chainSum * forks * (spell.id === "spark" && tSkill >= 5 ? 1.35 : 1.0);
      deliverySummary = `${forks > 1 ? `${forks}× ` : ""}Łańcuch ×${jumps} celów`;
    } else {
      const tierExtra = (spell.id === "fireball" || spell.id === "poison_orb") ? (tSkill >= 5 ? 2 : tSkill >= 3 ? 1 : 0) : 0;
      const count = Math.min(11, 1 + tierExtra + r.multiAdd);
      perHitRaw = r.hasPierce ? Math.round(rawBase * r.pierceMul) : (count > 1 ? Math.round(rawBase * 0.85) : rawBase);
      const fbRadMul = spell.id === "fireball" ? (tSkill >= 5 ? 1.50 : tSkill >= 2 ? 1.25 : 1.0) : 1.0;
      const poolRadMul = spell.id === "poison_orb" ? (tSkill >= 5 ? 1.45 : tSkill >= 2 ? 1.25 : 1.0) : 1.0;
      const splashRad = Math.round((spell.element === "fire" ? 105 * fbRadMul : spell.id === "poison_orb" ? 110 * poolRadMul : spell.id === "splash" ? 92 : spell.id === "spark" ? 76 : 58) * (s.aoeMult || 1) * r.aoeBonus);
      hitsSingle = (count > 1 ? Math.min(2.6, 1 + (count - 1) * 0.32) : 1) + (spell.id === "fireball" && tSkill >= 4 ? 0.7 : 0) + (spell.id === "fireball" && tSkill >= 5 ? 0.58 : 0);
      if (r.hasPierce) {
        hitsAoe = count * 3.4;
        deliverySummary = `${count}× przebijający pocisk`;
      } else if (spell.element === "fire" || spell.id === "poison_orb" || spell.id === "splash") {
        hitsAoe = count * (spell.id === "poison_orb" ? 3.2 : 2.6) + (spell.id === "fireball" && tSkill >= 4 ? 1.8 : 0);
        deliverySummary = `${count}× pocisk + wybuch ${splashRad}px`;
      } else {
        hitsAoe = Math.max(count * 1.6, 1.8);
        deliverySummary = count > 1 ? `${count}× pocisk w wachlarzu` : "Celny pocisk";
      }
      if (r.chainAdd > 0) {
        hitsSingle += 0.52; hitsAoe += Math.min(6, r.chainAdd) * 0.62;
        deliverySummary += ` +Łańcuch ×${r.chainAdd}`;
      }
    }

    if (r.forkSpec && !customForkHandled) {
      perHitRaw = Math.max(2, Math.round(perHitRaw * 0.85));
      const splinterRel = r.forkSpec.dmgRatio / 0.85;
      const effectiveRicochet = Math.max(r.forkSpec.ricochet || 0, r.chainAdd > 0 ? Math.max(1, Math.min(2, r.chainAdd)) : 0);
      const orbitForkScale = r.delOrbitMaxT > 0 ? 1.65 : 1.0;
      hitsSingle += (effectiveRicochet > 0 ? 0.55 : 0.25) * splinterRel * orbitForkScale;
      hitsAoe += r.forkSpec.count * (1 + effectiveRicochet * 0.75) * splinterRel * 0.85 * orbitForkScale;
      deliverySummary += spell.id === "spark" ? ` +Rozszczepienie Łuków ×${r.forkSpec.count}` : ` +Rozszczepienie ×${r.forkSpec.count}`;
    }
    if (r.vortexSpec) {
      const pulseRel = r.forkSpec ? (r.vortexSpec.pulseRatio / 0.85) : r.vortexSpec.pulseRatio;
      hitsSingle += 3 * pulseRel * 0.90;
      hitsAoe += 3 * pulseRel * 2.60;
      deliverySummary += ` +Wir (${r.vortexSpec.radius}px)`;
    }
    if (r.homingTier > 0) {
      hitsSingle *= 1.08;
      hitsAoe *= 1.12;
      deliverySummary += ` +Naprowadzanie`;
    }
    if (r.cascadeSpec && !customCascadeHandled) {
      const cRel = r.forkSpec ? (r.cascadeSpec.dmgRatio / 0.85) : r.cascadeSpec.dmgRatio;
      let waveSum = 0;
      for (let w = 0; w < r.cascadeSpec.waves; w++) waveSum += 1 + w * 0.15;
      hitsSingle += waveSum * cRel * 0.65;
      hitsAoe += waveSum * cRel * 2.15;
      deliverySummary += ` +Kaskada ×${r.cascadeSpec.waves}`;
    }
    if (r.mineSpec && !customMineHandled) {
      hitsSingle += r.mineSpec.count * r.mineSpec.dmgMul * 0.68;
      hitsAoe += r.mineSpec.count * r.mineSpec.dmgMul * 2.15;
      deliverySummary += ` +Mina ×${r.mineSpec.count}`;
    }
    if (r.focusedBeamSpec && !customFocusedBeamHandled) {
      hitsSingle += 1.0 * (1 + r.focusedBeamSpec.bossBonusMul);
      hitsAoe += 3.1;
      deliverySummary += ` +Wiązka (+${Math.round(r.focusedBeamSpec.bossBonusMul * 100)}% Boss)`;
    }

    const critHit = Math.round(perHitRaw * effCritMult);
    const avgHitExact = perHitRaw * critExpected;
    const avgHit = Math.round(avgHitExact);
    const cpsSingle = (1 / r.realCdSingle) + extraTriggerCps;
    const cpsAoe = (1 / r.realCdAoe) + extraTriggerCps;

    const dotMul = 1 + (r.alchemistDotBonus || 0);
    const poisonPoolDpsSingle = Math.round((spell.id === "poison_orb" ? avgHitExact * 0.36 : 0) * dotMul);
    const poisonPoolDpsAoe = Math.round(((spell.id === "poison_orb" ? avgHitExact * 0.95 : 0) + (r.poisonCloudTier > 0 ? avgHitExact * (0.28 + r.poisonCloudTier * 0.10) : 0)) * dotMul);

    let onDeathAoeBonus = 0;
    if (r.hasBurnSpread) onDeathAoeBonus += Math.round(avgHitExact * 0.30);
    if (r.iceBoomTier > 0) onDeathAoeBonus += Math.round(avgHitExact * (0.14 + r.iceBoomTier * 0.04));
    if (r.bloodBoomTier > 0) onDeathAoeBonus += Math.round(avgHitExact * (0.13 + r.bloodBoomTier * 0.04));
    if (r.alchemistPlagueTier > 0) onDeathAoeBonus += Math.round(avgHitExact * (0.26 + r.alchemistPlagueTier * 0.08) * dotMul);

    let dpsSingle = Math.round(avgHitExact * hitsSingle * cpsSingle * staffEchoFactor * echoSupportFactor + poisonPoolDpsSingle);
    let dpsAoe = Math.round(avgHitExact * hitsAoe * cpsAoe * staffEchoFactor * echoSupportFactor + poisonPoolDpsAoe + onDeathAoeBonus);

    if (r.bloodVerdictSpec) {
      const verdictMul = 1 + Math.min(0.65, 0.18 * r.bloodVerdictSpec.mult);
      dpsSingle = Math.round(dpsSingle * verdictMul);
      dpsAoe = Math.round(dpsAoe * verdictMul);
    }
    if (r.catalystPerStatus > 0) {
      const estStatuses = Math.max(1, statuses.length + (r.cursedSpec ? 1 : 0));
      const catMul = 1 + r.catalystPerStatus * estStatuses;
      dpsSingle = Math.round(dpsSingle * catMul);
      dpsAoe = Math.round(dpsAoe * catMul);
    }
    if (r.execCfg) {
      const below40Mul = 1 / (0.60 + 0.40 / (1 + r.execCfg.lowHpBonus));
      const bossCullMul = 1 / Math.max(0.5, 1 - r.execCfg.bossCullPct);
      const mobCullMul = 1 / Math.max(0.5, 1 - r.execCfg.mobCullPct);
      dpsSingle = Math.round(dpsSingle * below40Mul * bossCullMul);
      dpsAoe = Math.round(dpsAoe * below40Mul * mobCullMul);
    }
    if (r.cursedSpec) {
      const cursedAmpMul = 1 + r.cursedSpec.amp * 0.92;
      dpsSingle = Math.round(dpsSingle * cursedAmpMul);
      dpsAoe = Math.round(dpsAoe * cursedAmpMul);
    }

    return {
      spellId: spell.id,
      spell,
      skillTier: tSkill,
      isSupportUtility: false,
      healIsOffensive: false,
      rawHit: perHitRaw,
      critHit,
      avgHit,
      hitsSingle: Math.round(hitsSingle * 10) / 10,
      hitsAoe: Math.round(hitsAoe * 10) / 10,
      baseCd: r.baseCd,
      effCd: Math.round(r.effCd * 100) / 100,
      realCdSingle: Math.round(r.realCdSingle * 100) / 100,
      realCdAoe: Math.round(r.realCdAoe * 100) / 100,
      castsPerSecSingle: Math.round(cpsSingle * 100) / 100,
      castsPerSecAoe: Math.round(cpsAoe * 100) / 100,
      manaCost: r.manaCost,
      baseManaCost,
      manaMul: manaMulVal,
      isBloodSacrifice: r.hasBloodSacrifice,
      manaBreakdown,
      manaInfo: r.manaInfo,
      manaPerSec: r.manaPerSec,
      dpsSingle,
      dpsAoe,
      deliverySummary,
      statuses,
      mechanics: buildCommonMechanics(),
      crossBonuses: r.crossBonuses,
      staffEcho: s.weaponClass === "staff",
      goldBonusPct: Math.round(r.goldBonus * 100),
      leechPct: Math.round((r.leechBonus + (spell.element === "blood" ? 0.04 : 0)) * 100),
      shieldAmt,
      shockAmpPct: Math.round(r.shockAmp * 100)
    };
  }

  return {
    CDR_HARD_CAP,
    MIN_SPELL_CD,
    DUP_SCALES,
    getGemQualityMul,
    getDuplicateScale,
    resolveSpellChainStats,
    computeSpellMath
  };
});
