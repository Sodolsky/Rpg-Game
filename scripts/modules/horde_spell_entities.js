/* Moduł Bytów Zaklęć Partii 3 i Nowych Kształtów Dostawy (Horda Podziemi).
 * Odpowiada za: Wybuch Many (Kryształy Rezonansu), Totemy Mroźnej Straży, Krwawą Lancę, Trąbę Burzową (absorpcja żywiołów), Kaskadę Fal, Runiczne Miny, Wiązkę Skupioną i Poszukiwacza Celów.
 * Przyjmuje: instancję HordeEngine, rozwiązany łańcuch z Game.SpellMath oraz renderer Canvas 60 FPS (0 shadowBlur / 0 filter).
 * Eksportuje: window.Game.SpellEntities (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.SpellEntities = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const Config = (root && root.Game && root.Game.Config)
    || (typeof require === "function" ? require("./horde_config.js") : null);
  const MathUtil = (root && root.Game && root.Game.Math)
    || (typeof require === "function" ? require("./horde_math.js") : null);
  const ContentCatalog = (root && root.ContentCatalog)
    || (typeof require === "function" ? require("../content_catalog.js") : null);

  const ARENA_BOX = (Config && Config.ARENA_BOX) || { minX: 110, maxX: 3310, minY: 220, maxY: 1750 };
  const HIDEOUT_BOX = (Config && Config.HIDEOUT_BOX) || { minX: 115, maxX: 1165, minY: 245, maxY: 640 };
  const clamp = (MathUtil && MathUtil.clamp) || ((v, lo, hi) => Math.max(lo, Math.min(hi, v)));
  const dist = (MathUtil && MathUtil.dist) || ((x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1));

  const ELEMENT_META = {
    fire: { label: "OGIEŃ", color: "#fb923c", vfx: "fire_wave" },
    cold: { label: "MRÓZ", color: "#67e8f9", vfx: "frost_nova" },
    poison: { label: "TRUCIZNA", color: "#4ade80", vfx: "acid_fissure" },
    blood: { label: "KREW", color: "#e11d48", vfx: "corpse_boom" }
  };

  function ensureArrays(eng) {
    if (!eng) return;
    if (!Array.isArray(eng.playerTotems)) eng.playerTotems = [];
    if (!Array.isArray(eng.stormCyclones)) eng.stormCyclones = [];
    if (!Array.isArray(eng.runicMines)) eng.runicMines = [];
    if (!Array.isArray(eng.manaCrystals)) eng.manaCrystals = [];
    if (!Array.isArray(eng.waveCascades)) eng.waveCascades = [];
  }

  function clearAll(eng) {
    if (!eng) return;
    eng.playerTotems = [];
    eng.stormCyclones = [];
    eng.runicMines = [];
    eng.manaCrystals = [];
    eng.waveCascades = [];
  }

  function _clampArena(x, y, padX = 48, padY = 34, eng = null) {
    const box = (eng && eng.state === "hideout") ? HIDEOUT_BOX : ARENA_BOX;
    return {
      x: clamp(x, box.minX + padX, box.maxX - padX),
      y: clamp(y, box.minY + padY, box.maxY - padY)
    };
  }

  function fireFocusedBeam(eng, ox, oy, ang, dmg, beamSpec, color, spellId, opts, st) {
    if (!eng || !beamSpec) return;
    const len = 1480;
    const halfW = Math.round((beamSpec.halfWidth || 28) * (st?.aoeMult || 1));
    const x1 = ox + Math.cos(ang) * 18;
    const y1 = oy + Math.sin(ang) * 18;
    const x2 = x1 + Math.cos(ang) * len;
    const y2 = y1 + Math.sin(ang) * len;
    eng.beams.push({ x1, y1, x2, y2, width: halfW * 1.15, color: color || "#fde047", isFocusedBeam: true, life: 0.34, maxLife: 0.34 });
    const hitOpts = { ...opts, bossBonusMul: Math.max(opts?.bossBonusMul || 0, beamSpec.bossBonusMul || 0.25) };
    for (const e of [...eng.enemies]) {
      if (!e || e.hp <= 0) continue;
      if (eng._pointToSegDist(e.x, e.y - (e.size || 60) * 0.35, x1, y1, x2, y2) <= halfW + (e.size || 60) * 0.28) {
        eng.damageEnemy(e, dmg, hitOpts, st);
      }
    }
    for (const tm of [...eng.totems]) {
      if (eng._pointToSegDist(tm.x, tm.y - 28, x1, y1, x2, y2) <= halfW + 28) eng.damageTotem(tm, dmg);
    }
    eng.spawnBurst(x1 + Math.cos(ang) * 60, y1 + Math.sin(ang) * 60, color || "#fde047", 8);
  }

  function spawnWaveCascade(eng, ox, oy, ang, cascadeSpec, baseDmg, color, spellId, opts, st) {
    ensureArrays(eng);
    if (!cascadeSpec) return;
    const waves = clamp(cascadeSpec.waves || 2, 2, 4);
    const aoeM = (st?.aoeMult || 1);
    for (let i = 0; i < waves; i++) {
      const stepDist = 110 + i * 112;
      const pt = _clampArena(ox + Math.cos(ang) * stepDist, oy + Math.sin(ang) * stepDist, 36, 26, eng);
      const rad = Math.round((cascadeSpec.baseRadius || 116) * (1 + i * 0.18) * aoeM);
      const waveDmg = Math.max(2, Math.round(baseDmg * (cascadeSpec.dmgRatio || 0.54) * (1 + i * 0.15)));
      eng.waveCascades.push({
        id: eng.nextId++,
        x: pt.x, y: pt.y,
        radius: rad,
        dmg: waveDmg,
        delay: 0.04 + i * 0.14,
        maxDelay: 0.04 + i * 0.14,
        color: color || "#a78bfa",
        spellId,
        opts: { ...opts, source: "spell" }
      });
    }
  }

  function spawnRunicMines(eng, tx, ty, mineSpec, baseDmg, color, spellId, opts, st, extra = {}) {
    ensureArrays(eng);
    if (!mineSpec) return;
    const count = clamp(mineSpec.count || 1, 1, 4);
    const blastRad = Math.round((mineSpec.radius || 165) * (st?.aoeMult || 1));
    const blastDmg = Math.max(2, Math.round(baseDmg * (mineSpec.dmgMul || 1.28)));
    for (let i = 0; i < count; i++) {
      const ang = count === 1 ? 0 : (Math.PI * 2 * i) / count;
      const spread = count === 1 ? 0 : 48;
      const pt = _clampArena(tx + Math.cos(ang) * spread, ty + Math.sin(ang) * spread * 0.72, 40, 30, eng);
      while (eng.runicMines.length >= 8) eng.runicMines.shift();
      eng.runicMines.push({
        id: eng.nextId++,
        x: pt.x, y: pt.y,
        triggerRadius: 115,
        blastRadius: blastRad,
        dmg: blastDmg,
        armTimer: 0.25,
        life: 9.0,
        maxLife: 9.0,
        color: color || "#fb923c",
        spellId,
        chainAdd: extra.chainAdd || 0,
        forkCfg: extra.forkCfg || null,
        vortexCfg: extra.vortexCfg || null,
        opts: { ...opts, source: "spell" }
      });
    }
    eng.playSound("runic_mine");
  }

  function applySecondaryDeliveries(eng, resolved, ox, oy, target, ang, rawDmg, color, spellId, opts, st, extras = {}) {
    if (!eng || !resolved) return;
    const tx = target ? target.x : (ox + Math.cos(ang) * 200);
    const ty = target ? target.y : (oy + Math.sin(ang) * 200);
    if (resolved.cascadeSpec) {
      spawnWaveCascade(eng, ox, oy, ang, resolved.cascadeSpec, rawDmg, color, spellId, opts, st);
    }
    if (resolved.mineSpec) {
      spawnRunicMines(eng, tx, ty, resolved.mineSpec, rawDmg, color, spellId, opts, st, extras);
    }
    if (resolved.focusedBeamSpec) {
      fireFocusedBeam(eng, ox, oy - 36, ang, Math.max(2, Math.round(rawDmg * (resolved.pierceMul || 1))), resolved.focusedBeamSpec, color, spellId, opts, st);
    }
  }

  function castManaSingularity(eng, resolved, target, st, opts, ctx) {
    ensureArrays(eng);
    const { rawDmg, forkCfg, vortexCfg, cursedCfg } = ctx;
    const skillT = resolved.skillTier || 1;
    const pt = _clampArena(target ? target.x : eng.hero.x + eng.hero.facing * 180, target ? target.y : eng.hero.y, 48, 34, eng);
    const rad = Math.round((165 + (skillT >= 2 ? 32 : 0) + (resolved.hasNova ? resolved.novaBonus : 0)) * (st.aoeMult || 1) * resolved.aoeBonus);
    const implDmg = Math.max(2, Math.round(rawDmg * resolved.pierceMul));
    const burned = resolved.manaSingularityBurn || 0;

    eng.spawnVfxSprite("arcane_nova", pt.x, pt.y - 20, { radius: rad * 1.15, life: 0.72 });
    eng.particles.push({ kind: "ring", x: pt.x, y: pt.y - 20, radius: rad, maxRadius: 24, color: "#38bdf8", spellId: "mana_singularity", life: 0.36, maxLife: 0.36 });
    eng.spawnBurst(pt.x, pt.y - 24, "#38bdf8", 16);
    eng.triggerShake(0.14, 4.5);
    if (burned > 0) {
      eng.addFloatingText(pt.x, pt.y - 76, `🌀 -${burned} MANY (×${resolved.manaSingularityMul.toFixed(2)})!`, "#38bdf8", 17, 1.0);
    }

    const pullForce = skillT >= 2 ? 120 : 75;
    for (const e of [...eng.enemies]) {
      if (!e || e.hp <= 0) continue;
      const d = dist(pt.x, pt.y, e.x, e.y);
      if (d <= rad) {
        if (!e.isDummy && e.rarity !== "boss" && d > 18) {
          const ang = Math.atan2(pt.y - e.y, pt.x - e.x);
          const safe = eng.resolveObstacleCollision(e.x + Math.cos(ang) * pullForce * 0.45, e.y + Math.sin(ang) * pullForce * 0.35, 20);
          e.x = safe.x; e.y = safe.y;
        }
        eng.damageEnemy(e, implDmg, opts, st);
      }
    }
    eng.damageTotemsInArea(pt.x, pt.y, rad, implDmg);

    // Spawn 1 (or 2 at T5) Resonance Crystals returning Mana on pickup/detonation!
    const crystalCount = skillT >= 5 ? 2 : 1;
    const refundRatio = skillT >= 4 ? 0.60 : 0.40;
    const manaRestore = Math.round(burned * refundRatio + 4 + skillT * 1.5);
    for (let c = 0; c < crystalCount; c++) {
      while (eng.manaCrystals.length >= 6) eng.manaCrystals.shift();
      const offX = crystalCount > 1 ? (c === 0 ? -42 : 42) : 0;
      const cpt = _clampArena(pt.x + offX, pt.y + (c === 1 ? 18 : 0), 38, 28, eng);
      eng.manaCrystals.push({
        id: eng.nextId++,
        x: cpt.x, y: cpt.y,
        manaRestore,
        explodeOnCollect: skillT >= 3,
        grantRegenBuff: skillT >= 4,
        explodeDmg: Math.max(2, Math.round(implDmg * 0.50)),
        explodeRadius: Math.round(135 * (st.aoeMult || 1)),
        life: skillT >= 4 ? 9.5 : 7.5,
        maxLife: skillT >= 4 ? 9.5 : 7.5,
        opts
      });
    }

    // T5: Echo implosion after 0.32s!
    if (skillT >= 5) {
      eng.aftershocks.push({
        x: pt.x, y: pt.y, radius: rad, dmg: Math.max(2, Math.round(implDmg * 0.55)),
        timer: 0.32, vfxKey: "arcane_nova", color: "#38bdf8", sfx: "mana_singularity", opts
      });
    }
    // Delivery synergies
    if (resolved.multiAdd > 0) {
      const extra = Math.min(4, resolved.multiAdd);
      for (let i = 0; i < extra; i++) {
        const a = (Math.PI * 2 * i) / extra;
        eng.spawnHeroProjectile(target, {
          ...opts, startX: pt.x, startY: pt.y - 24, angle: a, speed: 520,
          dmg: Math.max(2, Math.round(implDmg * 0.52)), color: "#38bdf8", radius: 12,
          pierce: resolved.hasPierce, homingTier: resolved.homingTier, aoeRadius: 68 * (st.aoeMult || 1)
        });
      }
    }
    if (resolved.hasPierce) {
      const ang = Math.atan2((pt.y - 24) - (eng.hero.y - 44), pt.x - eng.hero.x);
      eng.spawnHeroProjectile(target, {
        ...opts, angle: ang, speed: 740, dmg: Math.max(2, Math.round(implDmg * 0.65)),
        color: "#38bdf8", radius: 16, pierce: true, homingTier: resolved.homingTier, life: 1.5
      });
    }
    if (resolved.chainAdd > 0) {
      eng._castBonusChainBolts(pt.x, pt.y - 24, resolved.chainAdd, Math.max(2, Math.round(implDmg * 0.56)), "#38bdf8", opts, st, target);
    }
    if (forkCfg) {
      const ang = Math.atan2((pt.y - 24) - (eng.hero.y - 44), pt.x - eng.hero.x);
      eng._spawnForkSplinters(pt.x, pt.y - 24, ang, forkCfg, opts, st, target?.id || null);
    }
    if (vortexCfg) eng.spawnGravityVortex(pt.x, pt.y, vortexCfg, opts, st);
    if (cursedCfg) eng.spawnCursedZone(pt.x, pt.y, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, "#38bdf8");
    const castAng = Math.atan2((pt.y - 24) - (eng.hero.y - 44), pt.x - eng.hero.x);
    applySecondaryDeliveries(eng, resolved, eng.hero.x, eng.hero.y, target, castAng, implDmg, "#38bdf8", "mana_singularity", opts, st, { chainAdd: resolved.chainAdd, forkCfg, vortexCfg });
  }

  function castFrostTotem(eng, resolved, target, st, opts, ctx) {
    ensureArrays(eng);
    const { rawDmg, forkCfg, vortexCfg, cursedCfg } = ctx;
    const skillT = resolved.skillTier || 1;
    const maxTotems = Math.min(4, (skillT >= 3 ? 3 : 2) + (resolved.multiAdd > 0 ? 1 : 0));
    const dur = skillT >= 5 ? 10.5 : skillT >= 2 ? 9.0 : 7.0;
    const fireInt = skillT >= 4 ? 0.68 : skillT >= 2 ? 0.78 : 0.95;
    const rawX = target ? (eng.hero.x + (target.x - eng.hero.x) * 0.62) : (eng.hero.x + eng.hero.facing * 120);
    const rawY = target ? (eng.hero.y + (target.y - eng.hero.y) * 0.62) : eng.hero.y;
    const pt = _clampArena(rawX, rawY, 54, 42, eng);
    const safe = eng.resolveObstacleCollision(pt.x, pt.y, 28);

    while (eng.playerTotems.length >= maxTotems) eng.playerTotems.shift();
    const totem = {
      id: eng.nextId++,
      x: safe.x, y: safe.y,
      skillT,
      life: dur, maxLife: dur,
      fireCd: 0.12,
      fireInterval: fireInt,
      dmg: Math.max(2, Math.round(rawDmg * resolved.pierceMul)),
      color: "#67e8f9",
      delivery: {
        multiAdd: resolved.multiAdd + (skillT >= 5 ? 2 : 0),
        chainAdd: resolved.chainAdd,
        hasNova: resolved.hasNova,
        novaBonus: resolved.novaBonus,
        hasPierce: resolved.hasPierce,
        homingTier: resolved.homingTier,
        homingRangeMul: resolved.homingRangeMul,
        forkCfg,
        vortexCfg,
        cascadeSpec: resolved.cascadeSpec,
        mineSpec: resolved.mineSpec,
        focusedBeamSpec: resolved.focusedBeamSpec,
        cursedCfg,
        aoeBonus: resolved.aoeBonus
      },
      opts: { ...opts, source: "spell", spellId: "frost_totem", applyChill: true }
    };
    eng.playerTotems.push(totem);
    eng.spawnBurst(safe.x, safe.y - 26, "#67e8f9", 12);
    eng.particles.push({ kind: "ring", x: safe.x, y: safe.y - 12, radius: 14, maxRadius: 96, color: "#67e8f9", life: 0.34, maxLife: 0.34 });

    if (skillT >= 5) {
      _frostTotemNova(eng, totem, st, 1.0);
    }
    if (cursedCfg) eng.spawnCursedZone(safe.x, safe.y, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, "#67e8f9");
  }

  function _frostTotemNova(eng, totem, st, scale = 0.85) {
    const rad = Math.round((165 + (totem.delivery?.novaBonus || 0)) * (st.aoeMult || 1) * (totem.delivery?.aoeBonus || 1));
    const dmg = Math.max(2, Math.round(totem.dmg * scale));
    eng.spawnVfxSprite("frost_nova", totem.x, totem.y - 20, { radius: rad * 1.1, life: 0.56 });
    for (const e of [...eng.enemies]) {
      if (e && e.hp > 0 && dist(totem.x, totem.y, e.x, e.y) <= rad) eng.damageEnemy(e, dmg, totem.opts, st);
    }
    eng.damageTotemsInArea(totem.x, totem.y, rad, dmg);
  }

  function _fireFrostTotemShot(eng, totem, st) {
    let best = null, bestD = 760 * (totem.delivery.homingRangeMul || 1);
    for (const e of eng.enemies) {
      if (!e || e.hp <= 0) continue;
      const d = dist(totem.x, totem.y, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (!best) return;
    const del = totem.delivery;
    const baseAng = Math.atan2((best.y - 34) - (totem.y - 40), best.x - totem.x);
    if (del.hasNova) {
      _frostTotemNova(eng, totem, st, 0.88);
    }
    if (del.focusedBeamSpec) {
      fireFocusedBeam(eng, totem.x, totem.y - 36, baseAng, totem.dmg, del.focusedBeamSpec, "#67e8f9", "frost_totem", totem.opts, st);
    } else if (del.cascadeSpec) {
      spawnWaveCascade(eng, totem.x, totem.y, baseAng, del.cascadeSpec, totem.dmg, "#67e8f9", "frost_totem", totem.opts, st);
    } else if (del.mineSpec) {
      spawnRunicMines(eng, best.x, best.y, { ...del.mineSpec, count: 1 }, totem.dmg, "#67e8f9", "frost_totem", totem.opts, st, { chainAdd: del.chainAdd, forkCfg: del.forkCfg });
    } else {
      const count = Math.min(7, 1 + (del.multiAdd || 0));
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * 0.42;
        eng.spawnHeroProjectile(best, {
          ...totem.opts,
          startX: totem.x, startY: totem.y - 40,
          angle: baseAng + spread,
          speed: del.hasPierce ? 760 : 620,
          dmg: count > 1 ? Math.max(2, Math.round(totem.dmg * 0.86)) : totem.dmg,
          color: "#67e8f9",
          radius: del.hasPierce ? 13 : 11,
          pierce: Boolean(del.hasPierce),
          homingTier: del.homingTier || 0,
          chainOnHit: del.chainAdd || 0,
          forkConfig: del.forkCfg || null,
          vortexConfig: (i === 0 && !totem._usedVortex) ? del.vortexCfg : null,
          aoeRadius: del.hasPierce ? 0 : 48 * (st.aoeMult || 1),
          life: 1.8 * (del.homingRangeMul || 1)
        });
      }
      if (del.vortexCfg && !totem._usedVortex) totem._usedVortex = true;
    }
    if (del.chainAdd > 0 && (del.hasNova || del.focusedBeamSpec || del.cascadeSpec)) {
      eng._castBonusChainBolts(totem.x, totem.y - 38, Math.min(4, del.chainAdd), Math.max(2, Math.round(totem.dmg * 0.60)), "#67e8f9", totem.opts, st, best);
    }
    eng.spawnBurst(totem.x, totem.y - 42, "#bae6fd", 4);
  }

  function castBloodLance(eng, resolved, target, st, opts, ctx) {
    ensureArrays(eng);
    const effTarget = target || { x: eng.hero.x + (eng.hero.facing || 1) * 260, y: eng.hero.y };
    const { rawDmg, forkCfg, vortexCfg, cursedCfg } = ctx;
    const skillT = resolved.skillTier || 1;
    const tierExtra = skillT >= 5 ? 2 : skillT >= 3 ? 1 : 0;
    const count = Math.min(9, 1 + tierExtra + resolved.multiAdd);
    const baseAng = Math.atan2(effTarget.y - eng.hero.y, effTarget.x - eng.hero.x);
    const rampStep = [0.15, 0.20, 0.24, 0.27, 0.30][Math.min(4, skillT - 1)] || 0.15;
    const rampCap = skillT >= 4 ? 1.50 : 1.20;
    const lanceDmg = Math.max(2, Math.round((count > 1 ? rawDmg * 0.88 : rawDmg) * resolved.pierceMul));
    const lanceOpts = {
      ...opts,
      applyBleed: true,
      bleedStacksAdd: skillT >= 3 ? 2 : 1,
      leechPct: (opts.leechPct || 0) + (skillT >= 4 ? 0.04 : 0)
    };

    for (let i = 0; i < count; i++) {
      const spread = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * 0.34;
      eng.spawnHeroProjectile(target, {
        ...lanceOpts,
        angle: baseAng + spread,
        speed: skillT >= 2 ? 1120 : 940,
        dmg: lanceDmg,
        color: "#fb7185",
        radius: skillT >= 2 ? 17 : 14,
        pierce: true,
        maxHits: 24,
        isBloodLance: true,
        bloodLanceRampStep: rampStep + (resolved.hasPierce ? 0.05 : 0),
        bloodLanceRampCap: rampCap,
        bloodLanceFinalWave: skillT >= 5,
        homingTier: resolved.homingTier,
        chainOnHit: resolved.chainAdd,
        forkConfig: forkCfg,
        vortexConfig: i === 0 ? vortexCfg : null,
        cursedConfig: i === 0 ? cursedCfg : null,
        life: 1.55 * (resolved.homingRangeMul || 1)
      });
    }
    if (resolved.hasNova) {
      const radLances = 8;
      for (let k = 0; k < radLances; k++) {
        const a = baseAng + (Math.PI * 2 * k) / radLances;
        eng.spawnHeroProjectile(target, {
          ...lanceOpts, angle: a, speed: 920, dmg: Math.max(2, Math.round(lanceDmg * 0.58)),
          color: "#fb7185", radius: 13, pierce: true, maxHits: 12, isBloodLance: true,
          bloodLanceRampStep: rampStep, bloodLanceRampCap: rampCap, life: 1.0
        });
      }
    }
    if (cursedCfg) eng.spawnCursedZone(effTarget.x, effTarget.y, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, "#fb7185");
    applySecondaryDeliveries(eng, resolved, eng.hero.x, eng.hero.y, effTarget, baseAng, lanceDmg, "#fb7185", "blood_lance", lanceOpts, st, { chainAdd: resolved.chainAdd, forkCfg, vortexCfg });
  }

  function castStormCyclone(eng, resolved, target, st, opts, ctx) {
    ensureArrays(eng);
    const effTarget = target || { x: eng.hero.x + (eng.hero.facing || 1) * 220, y: eng.hero.y };
    const { rawDmg, forkCfg, vortexCfg, cursedCfg } = ctx;
    const skillT = resolved.skillTier || 1;
    const toSpawn = Math.min(5, (skillT >= 3 ? 2 : 1) + (resolved.multiAdd > 0 ? Math.min(2, resolved.multiAdd) : 0));
    const dur = skillT >= 3 ? 5.5 : 4.2;
    const tickInt = skillT >= 2 ? 0.28 : 0.34;
    const rad = Math.round((118 * (skillT >= 2 ? 1.25 : 1.0) + (resolved.hasNova ? resolved.novaBonus * 0.4 : 0)) * (st.aoeMult || 1) * resolved.aoeBonus);
    const tickDmg = Math.max(2, Math.round(rawDmg * resolved.pierceMul));
    const baseAng = Math.atan2((effTarget.y - 28) - (eng.hero.y - 36), effTarget.x - eng.hero.x);

    for (let i = 0; i < toSpawn; i++) {
      while (eng.stormCyclones.length >= 5) eng.stormCyclones.shift();
      const spread = toSpawn === 1 ? 0 : ((i / (toSpawn - 1)) - 0.5) * 0.65;
      const spawnPt = _clampArena(
        eng.hero.x + Math.cos(baseAng + spread) * 90,
        eng.hero.y + Math.sin(baseAng + spread) * 70, 50, 38, eng
      );
      eng.stormCyclones.push({
        id: eng.nextId++,
        x: spawnPt.x, y: spawnPt.y,
        vx: Math.cos(baseAng + spread) * 185,
        vy: Math.sin(baseAng + spread) * 185,
        radius: rad,
        dmg: tickDmg,
        tickInterval: tickInt,
        tickTimer: 0.06,
        life: dur, maxLife: dur,
        skillT,
        maxAbsorb: skillT >= 4 ? 2 : 1,
        absorbed: [],
        homingTier: resolved.homingTier,
        chainAdd: resolved.chainAdd,
        forkCfg,
        opts: { ...opts, source: "spell", spellId: "storm_cyclone", applyShock: true }
      });
    }
    if (vortexCfg) eng.spawnGravityVortex(effTarget.x, effTarget.y, vortexCfg, opts, st);
    if (cursedCfg) eng.spawnCursedZone(effTarget.x, effTarget.y, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, "#818cf8");
    applySecondaryDeliveries(eng, resolved, eng.hero.x, eng.hero.y, effTarget, baseAng, tickDmg, "#818cf8", "storm_cyclone", opts, st, { chainAdd: resolved.chainAdd, forkCfg, vortexCfg });
  }

  function _tryAbsorbElement(eng, cyc, elem) {
    if (!elem || !ELEMENT_META[elem]) return;
    if (cyc.absorbed.includes(elem) || cyc.absorbed.length >= (cyc.maxAbsorb || 1)) return;
    cyc.absorbed.push(elem);
    const meta = ELEMENT_META[elem];
    eng.addFloatingText(cyc.x, cyc.y - 78, `🌪️ WCHŁONIĘTO ${meta.label}!`, meta.color, 16, 0.95);
    eng.spawnBurst(cyc.x, cyc.y - 30, meta.color, 10);
  }

  function updateHomingProjectile(eng, p, dt) {
    if (!eng || !p || !(p.homingTier > 0) || p.from !== "hero") return;
    let best = null, bestD = 440 + p.homingTier * 30;
    for (const e of eng.enemies) {
      if (!e || e.hp <= 0 || (p.hitIds && p.hitIds.has(e.id))) continue;
      const d = dist(p.x, p.y, e.x, e.y - (e.size || 60) * 0.35);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (!best) return;
    const spd = Math.hypot(p.vx, p.vy) || 540;
    const curAng = Math.atan2(p.vy, p.vx);
    const tgtAng = Math.atan2((best.y - (best.size || 60) * 0.35) - p.y, best.x - p.x);
    let diff = tgtAng - curAng;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const maxTurn = (5.2 + p.homingTier * 1.1) * dt;
    const nextAng = curAng + clamp(diff, -maxTurn, maxTurn);
    p.vx = Math.cos(nextAng) * spd;
    p.vy = Math.sin(nextAng) * spd;
  }

  function updateAll(eng, dt, st) {
    ensureArrays(eng);
    // 1. Player Frost Totems
    for (let i = eng.playerTotems.length - 1; i >= 0; i--) {
      const t = eng.playerTotems[i];
      t.life -= dt;
      t.fireCd -= dt;
      if (t.skillT >= 4) {
        for (const e of eng.enemies) {
          if (e && e.hp > 0 && dist(t.x, t.y, e.x, e.y) <= 150) e.chillTimer = Math.max(e.chillTimer || 0, 1.5);
        }
      }
      if (t.fireCd <= 0 && eng.enemies.length > 0) {
        t.fireCd = t.fireInterval || 0.9;
        _fireFrostTotemShot(eng, t, st);
      }
      if (t.life <= 0) {
        if (t.skillT >= 5) _frostTotemNova(eng, t, st, 1.15);
        eng.playerTotems.splice(i, 1);
      }
    }

    // 2. Storm Cyclones (roam, pull, absorb elements from enemies/ground, pulse)
    for (let i = eng.stormCyclones.length - 1; i >= 0; i--) {
      const c = eng.stormCyclones[i];
      c.life -= dt;
      let steerX = c.x + c.vx * 0.4, steerY = c.y + c.vy * 0.4;
      let nearE = null, nearD = 520;
      for (const e of eng.enemies) {
        if (!e || e.hp <= 0) continue;
        const d = dist(c.x, c.y, e.x, e.y);
        if (d < nearD) { nearD = d; nearE = e; }
      }
      if (nearE) { steerX = nearE.x; steerY = nearE.y; }
      else if (eng.isCursorAimActive && eng.isCursorAimActive() && eng.aimState && eng.aimState.cursorWorld) {
        steerX = eng.aimState.cursorWorld.x; steerY = eng.aimState.cursorWorld.y;
      }
      const ang = Math.atan2(steerY - c.y, steerX - c.x);
      const spd = 175 + (c.homingTier > 0 ? 45 : 0);
      c.vx += (Math.cos(ang) * spd - c.vx) * Math.min(1, dt * 3.8);
      c.vy += (Math.sin(ang) * spd - c.vy) * Math.min(1, dt * 3.8);
      const next = _clampArena(c.x + c.vx * dt, c.y + c.vy * dt, 44, 32, eng);
      c.x = next.x; c.y = next.y;

      // Absorb ground zones (poison clouds, fire hazards)
      if (c.absorbed.length < c.maxAbsorb) {
        for (const pc of (eng.poisonClouds || [])) {
          if (dist(c.x, c.y, pc.x, pc.y) <= (pc.radius || 90) + c.radius * 0.5) {
            _tryAbsorbElement(eng, c, pc.element === "fire" ? "fire" : "poison");
            break;
          }
        }
        for (const hz of (eng.hazardZones || [])) {
          if (hz.color === "#fb923c" && dist(c.x, c.y, hz.x, hz.y) <= (hz.radius || 80) + c.radius * 0.5) {
            _tryAbsorbElement(eng, c, "fire");
            break;
          }
        }
      }

      // Pull nearby enemies gently inward
      const pullRad = c.radius * 1.35;
      for (const e of eng.enemies) {
        if (!e || e.hp <= 0 || e.isDummy) continue;
        const d = dist(c.x, c.y, e.x, e.y);
        if (d <= pullRad) {
          if (c.absorbed.length < c.maxAbsorb) {
            if ((e.burnTimer || 0) > 0) _tryAbsorbElement(eng, c, "fire");
            else if ((e.chillTimer || 0) > 0) _tryAbsorbElement(eng, c, "cold");
            else if ((e.poisonStacks || 0) > 0) _tryAbsorbElement(eng, c, "poison");
            else if ((e.bleedTimer || 0) > 0) _tryAbsorbElement(eng, c, "blood");
          }
          if (e.rarity !== "boss" && d > 22) {
            const pa = Math.atan2(c.y - e.y, c.x - e.x);
            const pull = 125 * dt;
            const safe = eng.resolveObstacleCollision(e.x + Math.cos(pa) * pull, e.y + Math.sin(pa) * pull * 0.72, 20);
            e.x = safe.x; e.y = safe.y;
          }
        }
      }

      c.tickTimer -= dt;
      if (c.tickTimer <= 0) {
        c.tickTimer = c.tickInterval || 0.32;
        const absorbMul = 1 + c.absorbed.length * 0.25;
        const hitDmg = Math.max(2, Math.round(c.dmg * absorbMul));
        const tickOpts = {
          ...c.opts,
          applyBurn: c.opts.applyBurn || c.absorbed.includes("fire"),
          applyChill: c.opts.applyChill || c.absorbed.includes("cold"),
          applyPoison: c.opts.applyPoison || c.absorbed.includes("poison"),
          applyBleed: c.opts.applyBleed || c.absorbed.includes("blood")
        };
        let firstHit = null;
        for (const e of [...eng.enemies]) {
          if (e && e.hp > 0 && dist(c.x, c.y, e.x, e.y) <= c.radius) {
            if (!firstHit) firstHit = e;
            eng.damageEnemy(e, hitDmg, tickOpts, st);
          }
        }
        eng.damageTotemsInArea(c.x, c.y, c.radius, hitDmg);
        if (firstHit && c.chainAdd > 0) {
          eng._castBonusChainBolts(c.x, c.y - 30, Math.min(3, c.chainAdd), Math.max(2, Math.round(hitDmg * 0.55)), "#818cf8", tickOpts, st, firstHit);
        }
      }

      if (c.life <= 0) {
        if (c.skillT >= 5) {
          const burstRad = Math.round(c.radius * 1.45);
          const burstDmg = Math.max(2, Math.round(c.dmg * 1.8 * (1 + c.absorbed.length * 0.25)));
          const burstOpts = {
            ...c.opts,
            applyBurn: c.opts.applyBurn || c.absorbed.includes("fire"),
            applyChill: c.opts.applyChill || c.absorbed.includes("cold"),
            applyPoison: c.opts.applyPoison || c.absorbed.includes("poison"),
            applyBleed: c.opts.applyBleed || c.absorbed.includes("blood")
          };
          eng.spawnVfxSprite("lightning_burst", c.x, c.y - 24, { radius: burstRad * 1.1, life: 0.55 });
          for (const e of [...eng.enemies]) {
            if (e && e.hp > 0 && dist(c.x, c.y, e.x, e.y) <= burstRad) eng.damageEnemy(e, burstDmg, burstOpts, st);
          }
        }
        eng.stormCyclones.splice(i, 1);
      }
    }

    // 3. Runic Mines (arm -> proximity detonation)
    for (let i = eng.runicMines.length - 1; i >= 0; i--) {
      const m = eng.runicMines[i];
      m.life -= dt;
      if (m.armTimer > 0) m.armTimer = Math.max(0, m.armTimer - dt);
      let triggered = m.life <= 0;
      if (!triggered && m.armTimer <= 0) {
        for (const e of eng.enemies) {
          if (e && e.hp > 0 && dist(m.x, m.y, e.x, e.y) <= m.triggerRadius) { triggered = true; break; }
        }
      }
      if (triggered) {
        eng.spawnVfxSprite("fire_wave", m.x, m.y - 16, { radius: m.blastRadius * 1.1, life: 0.52 });
        eng.particles.push({ kind: "ring", x: m.x, y: m.y - 12, radius: 18, maxRadius: m.blastRadius, color: m.color, life: 0.34, maxLife: 0.34 });
        eng.spawnBurst(m.x, m.y - 18, m.color, 12);
        eng.playSound("death_boom");
        for (const e of [...eng.enemies]) {
          if (e && e.hp > 0 && dist(m.x, m.y, e.x, e.y) <= m.blastRadius) eng.damageEnemy(e, m.dmg, m.opts, st);
        }
        eng.damageTotemsInArea(m.x, m.y, m.blastRadius, m.dmg);
        if (m.chainAdd > 0) eng._castBonusChainBolts(m.x, m.y - 20, m.chainAdd, Math.max(2, Math.round(m.dmg * 0.55)), m.color, m.opts, st, null);
        if (m.vortexCfg) eng.spawnGravityVortex(m.x, m.y, m.vortexCfg, m.opts, st);
        eng.runicMines.splice(i, 1);
      }
    }

    // 4. Resonance Crystals (hero pickup or expiry detonation -> Mana restore!)
    for (let i = eng.manaCrystals.length - 1; i >= 0; i--) {
      const cr = eng.manaCrystals[i];
      cr.life -= dt;
      const picked = eng.hero && dist(eng.hero.x, eng.hero.y, cr.x, cr.y) <= 86;
      if (picked || cr.life <= 0) {
        if (picked && eng.hero) {
          eng.hero.mana = Math.min(eng.hero.maxMana || st.maxMana || 50, (eng.hero.mana || 0) + cr.manaRestore);
          if (cr.grantRegenBuff) eng.hero.manaCrystalBuff = Math.max(eng.hero.manaCrystalBuff || 0, 3.0);
          eng.addFloatingText(cr.x, cr.y - 60, `💎 +${cr.manaRestore} MANY`, "#38bdf8", 16, 0.9);
          eng.spawnBurst(cr.x, cr.y - 20, "#38bdf8", 10);
          eng.playSound("gem_discover");
        }
        if (cr.explodeOnCollect) {
          eng.spawnVfxSprite("arcane_nova", cr.x, cr.y - 16, { radius: cr.explodeRadius * 1.05, life: 0.45 });
          for (const e of [...eng.enemies]) {
            if (e && e.hp > 0 && dist(cr.x, cr.y, e.x, e.y) <= cr.explodeRadius) eng.damageEnemy(e, cr.explodeDmg, cr.opts, st);
          }
        }
        eng.manaCrystals.splice(i, 1);
      }
    }

    // 5. Wave Cascades (del_cascade growing line bursts)
    for (let i = eng.waveCascades.length - 1; i >= 0; i--) {
      const wc = eng.waveCascades[i];
      wc.delay -= dt;
      if (wc.delay <= 0) {
        eng.spawnVfxSprite("arcane_nova", wc.x, wc.y - 18, { radius: wc.radius * 1.12, life: 0.48 });
        eng.particles.push({ kind: "ring", x: wc.x, y: wc.y - 14, radius: 16, maxRadius: wc.radius, color: wc.color, life: 0.30, maxLife: 0.30 });
        eng.spawnBurst(wc.x, wc.y - 18, wc.color, 9);
        for (const e of [...eng.enemies]) {
          if (e && e.hp > 0 && dist(wc.x, wc.y, e.x, e.y) <= wc.radius) eng.damageEnemy(e, wc.dmg, wc.opts, st);
        }
        eng.damageTotemsInArea(wc.x, wc.y, wc.radius, wc.dmg);
        eng.waveCascades.splice(i, 1);
      }
    }
  }

  // 60 FPS Canvas Rendering — ZERO ctx.shadowBlur / ZERO ctx.filter!
  // Uses dedicated Partia 7 NB3 sprite sheets (frost_totem_sheet, storm_cyclone_sheet, mana_singularity_sheet, runic_mine_sheet)
  function drawFloor(renderer, ctx, eng, time) {
    if (!renderer || !ctx || !eng) return;
    const novaMeta = ContentCatalog?.V055_ASSETS?.vfx?.arcane_nova;
    ctx.save();
    for (const m of (eng.runicMines || [])) {
      const armed = m.armTimer <= 0;
      const pulse = 1 + Math.sin(time * (armed ? 10 : 4) + m.id) * 0.06;
      const mineMeta = typeof renderer.getV070SheetMeta === "function"
        ? renderer.getV070SheetMeta("vfx", "runic_mine_sheet")
        : null;
      const isCustomMine = Boolean(mineMeta && !mineMeta.isFallback);
      const fIdx = isCustomMine
        ? (armed ? (1 + (Math.floor(time * 9 + m.id) % 4)) : 0)
        : (Math.floor(time * 10 + m.id) % 6);
      if (typeof renderer.drawV070Sheet === "function") {
        renderer.drawV070Sheet(
          ctx,
          "vfx",
          "runic_mine_sheet",
          fIdx,
          m.x,
          m.y,
          (isCustomMine ? 96 : 88) * pulse,
          (isCustomMine ? 96 : 52) * pulse,
          {
            anchorY: 0.54,
            additive: !isCustomMine,
            alpha: armed ? 0.96 : 0.72
          }
        );
      }
      if (!isCustomMine || armed) {
        const mg = ctx.createRadialGradient(m.x, m.y - 4, 2, m.x, m.y - 4, (isCustomMine ? 20 : 24) * pulse);
        mg.addColorStop(0, armed ? "rgba(254, 240, 138, 0.55)" : "rgba(148, 163, 184, 0.45)");
        mg.addColorStop(0.55, isCustomMine ? "rgba(56, 189, 248, 0.22)" : (m.color || "#fb923c"));
        mg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(m.x, m.y - 4, (isCustomMine ? 20 : 24) * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const wc of (eng.waveCascades || [])) {
      const p = clamp(1 - wc.delay / Math.max(0.05, wc.maxDelay), 0, 1);
      if (novaMeta) renderer.drawV055Sheet(ctx, novaMeta, Math.floor(p * 5), wc.x, wc.y, wc.radius * 1.4, wc.radius * 0.75, { anchorY: 0.5, additive: true, alpha: 0.42 });
    }
    ctx.restore();
  }

  function drawForeground(renderer, ctx, eng, time) {
    if (!renderer || !ctx || !eng) return;
    const frostMeta = ContentCatalog?.V055_ASSETS?.vfx?.frost_nova;
    const canV070 = typeof renderer.drawV070Sheet === "function";
    ctx.save();

    // 1. Allied Frost Guard Totems (dedicated 6x1 NB3 sheet: frost_totem_sheet.png)
    for (const t of (eng.playerTotems || [])) {
      const bob = Math.sin(time * 5 + t.id) * 2.5;
      const lifeRatio = clamp(t.life / Math.max(0.1, t.maxLife), 0, 1);
      if (frostMeta) {
        renderer.drawV055Sheet(ctx, frostMeta, Math.floor(time * 9 + t.id) % (frostMeta.cols || 6), t.x, t.y + 4, 114, 52, { anchorY: 0.5, additive: true, alpha: 0.36 });
      }
      if (canV070) {
        const tf = Math.floor(time * 10 + t.id) % 6;
        renderer.drawV070Sheet(ctx, "vfx", "frost_totem_sheet", tf, t.x, t.y + 6 + bob, 78, 104, {
          anchorY: 0.92,
          alpha: 0.98
        });
      }
      ctx.fillStyle = "rgba(15,23,42,0.75)";
      ctx.fillRect(t.x - 22, t.y - 98, 44, 5);
      ctx.fillStyle = "#67e8f9";
      ctx.fillRect(t.x - 22, t.y - 98, 44 * lifeRatio, 5);
    }

    // 2. Storm Cyclones (dedicated 6x1 NB3 sheet: storm_cyclone_sheet.png)
    for (const c of (eng.stormCyclones || [])) {
      const lifeRatio = clamp(c.life / Math.max(0.1, c.maxLife), 0, 1);
      const col = c.absorbed.length > 0 ? (ELEMENT_META[c.absorbed[c.absorbed.length - 1]]?.color || "#818cf8") : "#818cf8";
      const rx = c.radius || 120;
      const alpha = Math.min(0.95, lifeRatio * 1.45);
      if (canV070) {
        const cf = Math.floor(time * 14 + c.id) % 6;
        renderer.drawV070Sheet(ctx, "vfx", "storm_cyclone_sheet", cf, c.x, c.y + 12, rx * 1.48, rx * 1.48, {
          anchorY: 0.86,
          additive: true,
          alpha
        });
      }
      if (c.absorbed.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const tg = ctx.createRadialGradient(c.x, c.y - 26, 6, c.x, c.y - 26, rx * 0.65);
        tg.addColorStop(0, "rgba(255,255,255,0.45)");
        tg.addColorStop(0.5, col);
        tg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(c.x, c.y - 26, rx * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. Mana Resonance Crystals (dedicated 6x1 NB3 sheet: mana_singularity_sheet.png — ZERO bare geometry!)
    for (const cr of (eng.manaCrystals || [])) {
      const bob = Math.sin(time * 6.5 + cr.id) * 5;
      if (canV070) {
        const mf = Math.floor(time * 10 + cr.id) % 6;
        renderer.drawV070Sheet(ctx, "vfx", "mana_singularity_sheet", mf, cr.x, cr.y - 24 + bob, 84, 84, {
          anchorY: 0.5,
          additive: true,
          alpha: 0.96
        });
      }
    }
    ctx.restore();
  }

  return {
    ELEMENT_META,
    ensureArrays,
    clearAll,
    fireFocusedBeam,
    spawnWaveCascade,
    spawnRunicMines,
    applySecondaryDeliveries,
    castManaSingularity,
    castFrostTotem,
    castBloodLance,
    castStormCyclone,
    updateHomingProjectile,
    updateAll,
    drawFloor,
    drawForeground
  };
});
