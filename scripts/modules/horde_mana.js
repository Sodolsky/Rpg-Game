/* Moduł Ekonomii Many, Mnożników Kosztu PoE i Mikstury Many [R] (Horda Podziemi).
 * Odpowiada za: wzory maxMana / manaRegen, mnożniki manaMul dla 39 Wsparć, efektywny koszt zaklęć, Mana Leech (cap 12%/s), Mana-on-Kill oraz Miksturę Many [R].
 * Przyjmuje: dane z Game.Config i Game.Data oraz instancję HordeEngine dla akcji bojowych (useManaFlask, tick, kill, leech).
 * Eksportuje: window.Game.Mana (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.Mana = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const Config = (root && root.Game && root.Game.Config)
    || (typeof require === "function" ? require("./horde_config.js") : null);
  const Data = (root && root.Game && root.Game.Data)
    || (typeof require === "function" ? require("./horde_data.js") : null);
  const MathUtil = (root && root.Game && root.Game.Math)
    || (typeof require === "function" ? require("./horde_math.js") : null);

  const MAX_GEM_TIER = (Config && Config.MAX_GEM_TIER) || 5;
  const SPELLS = (Data && Data.SPELLS) || {};
  const RUNES = (Data && Data.RUNES) || {};
  const clamp = (MathUtil && MathUtil.clamp) || ((v, lo, hi) => Math.max(lo, Math.min(hi, v)));

  // PoE-style multiplicative mana cost multipliers across all 39 Support Gems (v0.9.5 Partia 3)
  const RUNE_MANA_MUL = {
    // 0.85x oszczędność Many
    eff_mana_siphon: 0.85,
    // 1.15x lekkie
    del_single: 1.15,
    eff_none: 1.15,
    eff_leech: 1.15,
    eff_gold: 1.15,
    eff_shield: 1.15,
    trig_move_cdr: 1.15,
    // 1.22x średnie
    trig_atk_cdr: 1.22,
    trig_kill_cdr: 1.22,
    del_pierce: 1.22,
    del_orbit: 1.22,
    del_homing: 1.22,
    eff_burn_spread: 1.22,
    eff_ice_boom: 1.22,
    eff_poison_cloud: 1.22,
    eff_shock: 1.22,
    eff_blood_boom: 1.22,
    // 1.25x–1.28x taktyczne
    trig_step_pulse: 1.25,
    del_mine: 1.25,
    eff_alchemist_plague: 1.25,
    trig_parry_wrath: 1.28,
    eff_blood_verdict: 1.28,
    eff_crit_amp: 1.28,
    // 1.30x–1.32x ciężkie
    trig_crit_reset: 1.30,
    trig_hit_proc: 1.30,
    del_multi: 1.30,
    del_chain: 1.30,
    del_nova: 1.30,
    del_fork: 1.30,
    del_focused_beam: 1.30,
    eff_executioner: 1.30,
    eff_cursed_ground: 1.30,
    del_cascade: 1.32,
    eff_elemental_catalyst: 1.32,
    // 1.35x–1.40x ekstremalne
    trig_overcharge: 1.35,
    trig_echo: 1.35,
    del_vortex: 1.35,
    eff_mana_overload: 1.40,
    // 0.00x Magia Krwi
    trig_blood_sacrifice: 0.0
  };

  const BASE_MANA_ON_KILL = 1.5;
  const MANA_LEECH_RATE_CAP_PCT = 0.12;
  const MANA_FLASK_INSTANT_PCT = 0.45;
  const MANA_FLASK_REGEN_MUL = 1.45;
  const MANA_FLASK_BUFF_DUR = 5.0;
  const MANA_FLASK_CD = 2.5;
  const MANA_FLASK_BOSS_PER_SEC = 2.5;

  function getSupportManaMul(gemId) {
    if (!gemId) return 1.0;
    if (Object.prototype.hasOwnProperty.call(RUNE_MANA_MUL, gemId)) {
      return RUNE_MANA_MUL[gemId];
    }
    const r = RUNES[gemId];
    if (r && Number.isFinite(r.manaMul)) return r.manaMul;
    return 1.15;
  }

  function computeManaPoolStats(params = {}) {
    const level = Math.max(1, Number(params.level) || 1);
    const isStaff = Boolean(params.isStaff);
    const gearManaFlat = Math.max(0, Number(params.gearManaFlat) || 0);
    const gearManaRegen = Math.max(0, Number(params.gearManaRegen) || 0);
    const gearManaLeechPct = Math.max(0, Number(params.gearManaLeechPct) || 0);
    const gearManaOnKill = Math.max(0, Number(params.gearManaOnKill) || 0);
    const treeManaFlat = Number(params.treeManaFlat) || 0;
    const treeManaPct = Number(params.treeManaPct) || 0;
    const treeManaRegenPct = Number(params.treeManaRegenPct) || 0;
    const treeManaLeechPct = Math.max(0, Number(params.treeManaLeechPct) || 0);
    const treeManaOnKill = Math.max(0, Number(params.treeManaOnKill) || 0);
    const treeManaCostRedPct = clamp(Number(params.treeManaCostRedPct) || 0, -35, 50);
    const manaFlaskBuff = Math.max(0, Number(params.manaFlaskBuff) || 0);
    const manaCrystalBuff = Math.max(0, Number(params.manaCrystalBuff) || 0);

    const maxMana = Math.max(
      20,
      Math.round(
        (50 + (level - 1) * 2.6 + gearManaFlat + treeManaFlat)
        * Math.max(0.25, 1 + treeManaPct / 100)
        * (isStaff ? 1.25 : 1.0)
      )
    );
    const manaRegen =
      (4.2 + maxMana * 0.048 + gearManaRegen)
      * Math.max(0.25, 1 + treeManaRegenPct / 100)
      * (isStaff ? 1.20 : 1.0)
      * (manaFlaskBuff > 0 ? MANA_FLASK_REGEN_MUL : 1.0)
      * (manaCrystalBuff > 0 ? 1.20 : 1.0);
    const manaLeechPct = clamp((gearManaLeechPct + treeManaLeechPct) / 100, 0, 0.12);
    const manaOnKill = BASE_MANA_ON_KILL + gearManaOnKill + treeManaOnKill;

    return {
      maxMana,
      manaRegen,
      manaLeechPct,
      manaOnKill,
      manaCostRedPct: treeManaCostRedPct,
      manaFlaskBuffActive: manaFlaskBuff > 0
    };
  }

  function getEffectiveSpellManaCost(spellId, skillTier = 1, supportGems = [], st = null) {
    const sp = SPELLS[spellId];
    const baseCost = (sp && Number.isFinite(sp.manaCost)) ? sp.manaCost : 6;
    const t = clamp(Math.round(skillTier || 1), 1, MAX_GEM_TIER);
    const tierMul = 1 + (t - 1) * 0.05;
    const sups = Array.isArray(supportGems) ? supportGems.filter(Boolean) : [];
    const breakdown = [];
    let supportMul = 1.0;
    let isBloodSacrifice = false;

    for (const g of sups) {
      const id = g.gemId || g.id;
      const m = getSupportManaMul(id);
      const def = RUNES[id];
      breakdown.push({
        gemId: id,
        name: (def && def.name) || id,
        manaMul: m
      });
      if (id === "trig_blood_sacrifice" || m === 0) {
        isBloodSacrifice = true;
      } else {
        supportMul *= m;
      }
    }

    if (isBloodSacrifice || (st && st.keystones && st.keystones.blood_covenant)) {
      return {
        cost: 0,
        baseCost,
        tierMul,
        supportMul: 0,
        costRedMul: 1,
        totalMul: 0,
        isBloodSacrifice: true,
        isBloodCovenant: Boolean(st && st.keystones && st.keystones.blood_covenant),
        breakdown
      };
    }

    const costRedPct = clamp((st && Number(st.manaCostRedPct)) || 0, -35, 50);
    const costRedMul = 1 - costRedPct / 100;
    const totalMul = tierMul * supportMul * costRedMul;
    const cost = Math.max(1, Math.round(baseCost * totalMul));

    return {
      cost,
      baseCost,
      tierMul: Math.round(tierMul * 100) / 100,
      supportMul: Math.round(supportMul * 100) / 100,
      costRedMul: Math.round(costRedMul * 100) / 100,
      totalMul: Math.round(totalMul * 100) / 100,
      isBloodSacrifice: false,
      breakdown
    };
  }

  function tickManaAndFlask(engine, dt, st) {
    if (!engine || !engine.hero || !st) return;
    const hero = engine.hero;
    hero.maxMana = st.maxMana;
    const regenMul = engine.state === "hideout" ? 2.0 : 1.0;
    hero.mana = clamp((hero.mana || 0) + st.manaRegen * regenMul * dt, 0, st.maxMana);

    const maxManaLeechPerSec = st.maxMana * MANA_LEECH_RATE_CAP_PCT;
    hero.manaLeechPool = Math.min(maxManaLeechPerSec, (hero.manaLeechPool || 0) + maxManaLeechPerSec * dt);

    hero.manaFlaskCd = Math.max(0, (hero.manaFlaskCd || 0) - dt);
    hero.manaFlaskBuff = Math.max(0, (hero.manaFlaskBuff || 0) - dt);
    hero.manaCrystalBuff = Math.max(0, (hero.manaCrystalBuff || 0) - dt);
    hero.manaStarvedTimer = Math.max(0, (hero.manaStarvedTimer || 0) - dt);

    if (engine.state === "running") {
      const bossAlive = (engine.bossActive || (engine.enemies || []).some((e) => e && e.rarity === "boss" && e.hp > 0)) && !engine.bossDefeated;
      if (bossAlive) {
        const chargeMul = 1 + ((st && st.flaskChargeGainPct) || 0) / 100;
        hero.manaFlask = Math.min(100, (hero.manaFlask || 0) + MANA_FLASK_BOSS_PER_SEC * chargeMul * dt);
      }
    }
  }

  function useManaFlask(engine) {
    if (!engine || !engine.hero) return false;
    const hero = engine.hero;
    if ((hero.manaFlaskCd || 0) > 0) return false;
    if ((hero.manaFlask || 0) < 50) {
      if (typeof engine.addFloatingText === "function") {
        engine.addFloatingText(hero.x, hero.y - 105, "Zabij więcej wrogów, aby naładować Miksturę Many!", "#94a3b8", 16, 1.2);
      }
      return false;
    }
    const st = typeof engine.getHeroStats === "function" ? engine.getHeroStats() : { maxMana: hero.maxMana || 50 };
    const effectMul = 1 + ((st && st.flaskEffectPct) || 0) / 100;
    hero.manaFlask = Math.max(0, hero.manaFlask - 50);
    hero.manaFlaskCd = MANA_FLASK_CD;
    hero.manaFlaskBuff = MANA_FLASK_BUFF_DUR * effectMul;
    const maxMana = st.maxMana || hero.maxMana || 50;
    hero.maxMana = maxMana;
    const restoreAmt = Math.round(maxMana * MANA_FLASK_INSTANT_PCT * effectMul);
    hero.mana = Math.min(maxMana, (hero.mana || 0) + restoreAmt);
    hero.manaStarvedTimer = 0;
    if (root && root.Game && root.Game.SkillTreeCombat) {
      root.Game.SkillTreeCombat.onFlaskUsed(engine, st);
    }
    if (typeof engine.setHeroAnim === "function") engine.setHeroAnim("potion", 0.36);
    if (typeof engine.playSound === "function") engine.playSound("potion");
    if (typeof engine.addFloatingText === "function") {
      engine.addFloatingText(hero.x, hero.y - 110, `💧 +${restoreAmt} MANY (+45% REGEN ${(MANA_FLASK_BUFF_DUR * effectMul).toFixed(1)}s)!`, "#38bdf8", 20, 1.3);
    }
    if (typeof engine.spawnBurst === "function") engine.spawnBurst(hero.x, hero.y - 38, "#38bdf8", 14);
    return true;
  }

  function applyManaLeech(engine, dealtDmg, st) {
    if (!engine || !engine.hero || !st || dealtDmg <= 0) return 0;
    const pct = st.manaLeechPct || 0;
    if (pct <= 0) return 0;
    const pool = engine.hero.manaLeechPool || 0;
    if (pool <= 0) return 0;
    const gain = Math.min(dealtDmg * pct, pool);
    if (gain <= 0) return 0;
    engine.hero.manaLeechPool = Math.max(0, pool - gain);
    engine.hero.mana = Math.min(engine.hero.maxMana || st.maxMana, (engine.hero.mana || 0) + gain);
    return gain;
  }

  function gainManaOnKillAndFlask(engine, enemy, st) {
    if (!engine || !engine.hero || !enemy) return;
    const rarity = enemy.rarity || "normal";
    const chargeMul = 1 + ((st && st.flaskChargeGainPct) || 0) / 100;
    const flaskGain = (rarity === "boss" ? 25 : rarity === "rare" ? 25 : rarity === "magic" ? 10 : 5) * chargeMul;
    engine.hero.manaFlask = Math.min(100, (engine.hero.manaFlask || 0) + flaskGain);

    const baseMok = (st && Number.isFinite(st.manaOnKill)) ? st.manaOnKill : BASE_MANA_ON_KILL;
    const traitBonus = (typeof engine.hasTrait === "function" && engine.hasTrait("vampiric_hunger")) ? 2 : 0;
    const totalMok = baseMok + traitBonus;
    if (totalMok > 0) {
      const maxMana = (st && st.maxMana) || engine.hero.maxMana || 50;
      engine.hero.mana = Math.min(maxMana, (engine.hero.mana || 0) + totalMok);
    }
  }

  return {
    RUNE_MANA_MUL,
    BASE_MANA_ON_KILL,
    MANA_LEECH_RATE_CAP_PCT,
    MANA_FLASK_INSTANT_PCT,
    MANA_FLASK_REGEN_MUL,
    MANA_FLASK_BUFF_DUR,
    MANA_FLASK_CD,
    MANA_FLASK_BOSS_PER_SEC,
    getSupportManaMul,
    computeManaPoolStats,
    getEffectiveSpellManaCost,
    tickManaAndFlask,
    useManaFlask,
    applyManaLeech,
    gainManaOnKillAndFlask
  };
});
