/* Moduł Drapieżnego AI, Predykcji Krzywoliniowej i Koordynacji Paczki (Partia 4 v0.9.5).
 * Odpowiada za: tracker ruchu bohatera (turnRateEma), 2 Drapieżców Apex (Krwawy Ogar, Widmowy Przechwytywacz),
 * Szachownicę Stref Odcinających (blokada 0.35s), Koordynację Paczki (Rozkaz Natarcia, Osłona, Ogień Krzyżowy ±95°),
 * kontrę Idealnej Parady (PRZEŁAMANY + ODSŁONIĘTY +50% DMG), przełamanie pędu CC oraz VFX 60 FPS (0 shadowBlur/filter).
 * Eksportuje: window.Game.PredatorAI (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) {
    root.Game = root.Game || {};
    root.Game.PredatorAI = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const Config = (root && root.Game && root.Game.Config) || (typeof require === "function" ? require("./horde_config.js") : null);
  const Data = (root && root.Game && root.Game.Data) || (typeof require === "function" ? require("./horde_data.js") : null);
  const MathUtil = (root && root.Game && root.Game.Math) || (typeof require === "function" ? require("./horde_math.js") : null);

  const ARENA_BOX = (Config && Config.ARENA_BOX) || { minX: 90, maxX: 3330, minY: 380, maxY: 1760 };
  const WAVE_PLAN = (Data && Data.WAVE_PLAN) || [];
  const clamp = (MathUtil && MathUtil.clamp) || ((v, lo, hi) => Math.max(lo, Math.min(hi, v)));
  const dist = (MathUtil && MathUtil.dist) || ((x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1));

  const CROSSFIRE_RAD = (95 * Math.PI) / 180;
  const SNIPER_LOCK_SEC = 0.35;
  const PREDATOR_CC_LOCK_SEC = 2.2;
  const PREDATOR_CC_SPEED_MUL = 0.78;
  const EXPOSED_DMG_MUL = 1.50;
  const BACKLINE_ROLES = new Set(["ranged", "caster", "heavy_ranged", "cage_architect", "totem_summoner", "buffer"]);
  const ESCORT_ROLES = new Set(["melee", "bruiser", "swarmer", "charger", "roller", "assassin"]);

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function pointToSegDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, lenSq = dx * dx + dy * dy;
    if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
  }

  function ensureState(eng) {
    if (!eng) return null;
    if (!eng.heroMotion) {
      eng.heroMotion = {
        prevX: eng.hero ? eng.hero.x : 1140, prevY: eng.hero ? eng.hero.y : 780,
        vx: 0, vy: 0, speed: 0, heading: 0, hasHeading: false, turnRateEma: 0, recentTurnMag: 0
      };
    }
    if (!Array.isArray(eng.predatorAfterimages)) eng.predatorAfterimages = [];
    if (!Array.isArray(eng.predatorSlashFx)) eng.predatorSlashFx = [];
    if (!Number.isFinite(eng.predatorSpawnCd)) eng.predatorSpawnCd = 5.5;
    return eng.heroMotion;
  }

  function resetState(eng) {
    if (!eng) return;
    eng.heroMotion = null;
    eng.predatorAfterimages = [];
    eng.predatorSlashFx = [];
    eng.predatorSpawnCd = 5.5;
    ensureState(eng);
  }

  function isPredator(e) {
    return Boolean(e && (e.role === "apex_predator" || e.isApexPredator || e.key === "apex_bloodhound" || e.key === "phantom_interceptor"));
  }

  function applyPredatorScaleSpeed(arch, scaledSpeed) {
    const beh = (arch && arch.behavior) || {};
    const lo = beh.minSpeed || 405;
    const hi = Math.min(540, beh.maxSpeed || 540);
    return clamp(Math.round(scaledSpeed), lo, Math.min(hi, lo + 55));
  }

  // 1. Predykcja krzywoliniowa bohatera (wygładzona prędkość kątowa turnRateEma + clamp do ARENA_BOX)
  function updateHeroMotionTracker(eng, dt) {
    if (!eng || !eng.hero || !Number.isFinite(dt) || dt <= 0) return null;
    const m = ensureState(eng), h = eng.hero;
    const dispVx = (h.x - m.prevX) / Math.max(0.001, dt);
    const dispVy = (h.y - m.prevY) / Math.max(0.001, dt);
    m.prevX = h.x; m.prevY = h.y;
    const useDisp = Math.hypot(dispVx, dispVy) > 8;
    const alpha = clamp(dt * 14, 0.22, 0.85);
    m.vx = m.vx * (1 - alpha) + (useDisp ? dispVx : (h.vx || 0)) * alpha;
    m.vy = m.vy * (1 - alpha) + (useDisp ? dispVy : (h.vy || 0)) * alpha;
    m.speed = Math.hypot(m.vx, m.vy);
    m.recentTurnMag = Math.max(0, (m.recentTurnMag || 0) - dt * 2.4);

    if (m.speed >= 18) {
      const nextH = Math.atan2(m.vy, m.vx);
      if (m.hasHeading) {
        const dAng = wrapAngle(nextH - m.heading);
        const instRate = clamp(dAng / Math.max(0.005, dt), -5.5, 5.5);
        const tAlpha = clamp(dt * 7.5, 0.10, 0.45);
        m.turnRateEma = m.turnRateEma * (1 - tAlpha) + instRate * tAlpha;
        if (Math.abs(dAng) > 0.45) m.recentTurnMag = Math.min(3.2, m.recentTurnMag + Math.abs(dAng));
      }
      m.heading = nextH; m.hasHeading = true;
    } else {
      m.turnRateEma *= Math.pow(0.04, dt);
      if (Math.abs(m.turnRateEma) < 0.02) m.turnRateEma = 0;
    }
    return m;
  }

  function predictHeroPosition(eng, leadSec, opts = {}) {
    if (!eng || !eng.hero) return { x: 0, y: 0, vx: 0, vy: 0, speed: 0, heading: 0, turnRate: 0, curved: false };
    const m = ensureState(eng), h = eng.hero;
    const padX = opts.padX !== undefined ? opts.padX : 42, padY = opts.padY !== undefined ? opts.padY : 36;
    const t = clamp(Number(leadSec) || 0, 0, opts.maxLead || 1.25);
    const vx = m.speed >= 18 ? m.vx : (h.vx || 0), vy = m.speed >= 18 ? m.vy : (h.vy || 0);
    const spd = Math.hypot(vx, vy);
    const heading = spd >= 18 ? Math.atan2(vy, vx) : (m.hasHeading ? m.heading : ((h.facing || 1) >= 0 ? 0 : Math.PI));

    if (spd < 18 || t <= 0.005) {
      return { x: clamp(h.x, ARENA_BOX.minX + padX, ARENA_BOX.maxX - padX), y: clamp(h.y, ARENA_BOX.minY + padY, ARENA_BOX.maxY - padY), vx: 0, vy: 0, speed: 0, heading, turnRate: 0, curved: false };
    }
    const omega = clamp((m.turnRateEma || 0) * (opts.curveWeight !== undefined ? opts.curveWeight : 0.92), -3.2, 3.2);
    const curved = Math.abs(omega) > 0.08;
    const endH = curved ? (heading + omega * t) : heading;
    const dx = curved ? (spd / omega) * (Math.sin(endH) - Math.sin(heading)) : vx * t;
    const dy = curved ? (spd / omega) * (Math.cos(heading) - Math.cos(endH)) : vy * t;
    return {
      x: clamp(h.x + dx, ARENA_BOX.minX + padX, ARENA_BOX.maxX - padX),
      y: clamp(h.y + dy, ARENA_BOX.minY + padY, ARENA_BOX.maxY - padY),
      vx: Math.cos(endH) * spd, vy: Math.sin(endH) * spd, speed: spd, heading: endH, turnRate: omega, curved
    };
  }

  function isHeroFleeingFrom(eng, enemy) {
    if (!eng || !eng.hero || !enemy) return false;
    const m = ensureState(eng);
    const vx = m.speed >= 18 ? m.vx : (eng.hero.vx || 0), vy = m.speed >= 18 ? m.vy : (eng.hero.vy || 0);
    const spd = Math.hypot(vx, vy), dx = eng.hero.x - enemy.x, dy = eng.hero.y - enemy.y, d = Math.hypot(dx, dy);
    return spd >= 40 && d >= 20 && ((dx * vx + dy * vy) / (d * spd)) > 0.25;
  }

  // 2. Limit i spawn 2 Drapieżców (0 na Fali 1 Mapy 1 oraz podczas Bossa; limit 1-2 żywych naraz)
  function getMaxPredatorsAlive(eng) {
    if (!eng) return 0;
    const plan = WAVE_PLAN[eng.waveIdx];
    if (eng.bossSpawned || eng.bossActive || (plan && plan.isBossWave)) return 0;
    if ((eng.tier || 1) <= 1 && (eng.waveIdx || 0) === 0) return 0;
    if ((eng.tier || 1) <= 1) return 1;
    return ((eng.tier || 1) >= 3 || (eng.waveIdx || 0) >= 2) ? 2 : 1;
  }

  function countAlivePredators(eng) {
    let n = 0;
    for (const e of (eng && eng.enemies) || []) if (e && e.hp > 0 && isPredator(e)) n++;
    return n;
  }

  function maybeSpawnPredator(eng, dt = 0) {
    if (!eng || eng.state !== "running" || eng.breach) return null;
    ensureState(eng);
    if (dt > 0) eng.predatorSpawnCd = Math.max(0, eng.predatorSpawnCd - dt);
    const maxAlive = getMaxPredatorsAlive(eng);
    if (maxAlive <= 0 || countAlivePredators(eng) >= maxAlive || eng.predatorSpawnCd > 0) return null;

    const hasHound = eng.enemies.some((e) => e && e.hp > 0 && e.key === "apex_bloodhound");
    const hasPhantom = eng.enemies.some((e) => e && e.hp > 0 && e.key === "phantom_interceptor");
    const key = (hasHound && !hasPhantom) ? "phantom_interceptor"
      : (hasPhantom && !hasHound) ? "apex_bloodhound"
      : (eng.rng() < 0.5 ? "apex_bloodhound" : "phantom_interceptor");

    const pos = typeof eng._pickCameraEdgeSpawnPos === "function"
      ? eng._pickCameraEdgeSpawnPos(eng.rng() < 0.5 ? "left" : "right")
      : { x: clamp(eng.hero.x + (eng.rng() < 0.5 ? -440 : 440), ARENA_BOX.minX + 60, ARENA_BOX.maxX - 60), y: clamp(eng.hero.y, ARENA_BOX.minY + 60, ARENA_BOX.maxY - 60) };
    const safe = typeof eng.resolveObstacleCollision === "function" ? eng.resolveObstacleCollision(pos.x, pos.y, 32, { ignoreCages: true }) : pos;
    const pred = eng.spawnEnemy(key, "normal", safe.x, safe.y);
    if (!pred) return null;
    pred.enteredArena = true;
    eng.predatorSpawnCd = (eng.tier || 1) <= 1 ? 15.0 : Math.max(8.5, 13.0 - (eng.waveIdx || 0) * 1.1);
    const isHound = key === "apex_bloodhound";
    if (typeof eng.addFloatingText === "function") {
      eng.addFloatingText(pred.x, pred.y - pred.size * 0.9, isHound ? "🐺 KRWAWY OGAR NA TROPIE!" : "👻 WIDMOWY PRZECHWYTYWACZ!", isHound ? "#fb7185" : "#c084fc", 21, 1.8);
    }
    if (typeof eng.playSound === "function") eng.playSound("predator_howl");
    return pred;
  }

  // 3. Idealna Parada [SPACJA] -> PRZEŁAMANY! + przełamanie pędu przez CC (Mróz / Wir / Przeklęta Ziemia / Stun)
  function onPredatorParried(eng, attacker) {
    if (!eng || !attacker || !isPredator(attacker)) return false;
    attacker.predatorState = "chase";
    attacker.predatorTimer = 0;
    attacker.predatorAimLocked = false;
    attacker.stunTimer = Math.max(attacker.stunTimer || 0, 2.0);
    attacker.exposedTimer = Math.max(attacker.exposedTimer || 0, 3.5);
    attacker.predatorSkillCd = Math.max(attacker.predatorSkillCd || 0, 3.2);
    attacker.vx = (attacker.x >= eng.hero.x ? 1 : -1) * 240;

    const maxCd = eng.hero.guardMaxCd || 8.5;
    eng.hero.guardCd = Math.max(1.5, Math.min(eng.hero.guardCd || maxCd, maxCd * 0.50));
    eng.hitstopTimer = Math.max(eng.hitstopTimer || 0, 0.070);
    eng.particles.push({ kind: "ring", x: attacker.x, y: attacker.y - 24, radius: 18, maxRadius: 132, color: "#fde047", life: 0.44, maxLife: 0.44 });
    eng.spawnBurst(attacker.x, attacker.y - 28, "#38bdf8", 16);
    eng.spawnBurst(attacker.x, attacker.y - 28, "#facc15", 14);
    eng.triggerShake(0.24, 7);
    eng.playSound("predator_break");
    eng.addFloatingText(attacker.x, attacker.y - (attacker.size || 120) * 0.95, "⚡ PRZEŁAMANY! (+50% DMG)", "#fde047", 24, 1.65);
    return true;
  }

  function applyPredatorMomentumBreak(eng, enemy, sourceKind = "cc") {
    if (!eng || !enemy || !isPredator(enemy) || enemy.hp <= 0) return false;
    enemy.predatorCcLockTimer = Math.max(enemy.predatorCcLockTimer || 0, PREDATOR_CC_LOCK_SEC);
    if ((sourceKind === "stun" || sourceKind === "vortex") && (enemy.predatorState === "leap_telegraph" || enemy.predatorState === "leaping" || enemy.predatorState === "slash_telegraph")) {
      enemy.predatorState = "chase";
      enemy.predatorTimer = 0;
      enemy.predatorAimLocked = false;
      enemy.predatorSkillCd = Math.max(enemy.predatorSkillCd || 0, 2.2);
    }
    const now = eng.time || 0;
    if (!enemy._lastCcBreakTextAt || (now - enemy._lastCcBreakTextAt) >= 2.1) {
      enemy._lastCcBreakTextAt = now;
      if (typeof eng.addFloatingText === "function") eng.addFloatingText(enemy.x, enemy.y - (enemy.size || 120) * 0.88, "❄️ PĘD PRZEŁAMANY!", "#67e8f9", 17, 1.15);
      if (typeof eng.spawnBurst === "function") eng.spawnBurst(enemy.x, enemy.y - 22, "#67e8f9", 7);
    }
    return true;
  }

  function _pushAfterimage(eng, e, color, alpha = 0.44) {
    ensureState(eng);
    if (eng.predatorAfterimages.length >= 28) eng.predatorAfterimages.shift();
    eng.predatorAfterimages.push({ x: e.x, y: e.y, size: e.size || 120, facing: e.facing || 1, key: e.key, sprites: e.sprites || null, color, alpha, life: 0.28, maxLife: 0.28 });
  }

  function _setSlashEndpoints(e, pred, halfLen) {
    const perp = pred.heading + Math.PI / 2;
    e.slashCenterX = pred.x; e.slashCenterY = pred.y; e.slashAngle = perp;
    e.slashX1 = clamp(pred.x - Math.cos(perp) * halfLen, ARENA_BOX.minX + 16, ARENA_BOX.maxX - 16);
    e.slashY1 = clamp(pred.y - Math.sin(perp) * halfLen, ARENA_BOX.minY + 16, ARENA_BOX.maxY - 16);
    e.slashX2 = clamp(pred.x + Math.cos(perp) * halfLen, ARENA_BOX.minX + 16, ARENA_BOX.maxX - 16);
    e.slashY2 = clamp(pred.y + Math.sin(perp) * halfLen, ARENA_BOX.minY + 16, ARENA_BOX.maxY - 16);
  }

  function _setLeapVector(eng, e, beh) {
    const pred = predictHeroPosition(eng, 0.32);
    const ldx = pred.x - e.x, ldy = pred.y - e.y, lLen = Math.max(1, Math.hypot(ldx, ldy));
    e.leapDirX = ldx / lLen; e.leapDirY = ldy / lLen;
    const leapDist = (beh.leapSpeed || 740) * (beh.leapDurationSec || 0.38);
    e.leapTargetX = clamp(e.x + e.leapDirX * leapDist, ARENA_BOX.minX + 18, ARENA_BOX.maxX - 18);
    e.leapTargetY = clamp(e.y + e.leapDirY * leapDist, ARENA_BOX.minY + 18, ARENA_BOX.maxY - 18);
    e.facing = e.leapDirX >= 0 ? 1 : -1;
  }

  // 4. AI 2 Drapieżców Apex: Krwawy Ogar Pościgowy & Widmowy Przechwytywacz
  function updatePredatorEnemy(eng, e, dt, st, info) {
    if (!eng || !e || !isPredator(e)) return false;
    ensureState(eng);
    const beh = e.behavior || {};
    const kind = beh.predatorKind || (e.key === "phantom_interceptor" ? "interceptor" : "bloodhound");
    const eRad = info.eRad || clamp((e.size || 120) * 0.22, 18, 36);
    const d = dist(e.x, e.y, eng.hero.x, eng.hero.y);
    const cmdMul = (e._commanderBuff && e._commanderBuff.dmgMul) || 1.0;

    if ((e.chillTimer || 0) > 0 || (e.vortexSlowTimer || 0) > 0 || (e.cursedGroundTimer || 0) > 0) {
      applyPredatorMomentumBreak(eng, e, (e.vortexSlowTimer || 0) > 0 ? "vortex" : "slow");
    }
    const ccLocked = (e.predatorCcLockTimer || 0) > 0;
    const ccMul = ccLocked ? PREDATOR_CC_SPEED_MUL : 1.0;
    const baseSpd = clamp(e.speed || 420, beh.minSpeed || 405, beh.maxSpeed || 540);
    e.predatorSkillCd = Math.max(0, (e.predatorSkillCd !== undefined ? e.predatorSkillCd : 1.8) - dt);
    e.predatorAfterimageTimer = Math.max(0, (e.predatorAfterimageTimer || 0) - dt);

    if (kind === "bloodhound") {
      if (e.predatorState === "leap_telegraph") {
        e.predatorTimer -= dt; e.anim = "special";
        if (e.predatorTimer > (beh.leapLockBeforeSec || 0.22)) { _setLeapVector(eng, e, beh); e.predatorAimLocked = false; }
        else e.predatorAimLocked = true;
        if (e.predatorTimer <= 0) {
          e.predatorState = "leaping"; e.predatorTimer = beh.leapDurationSec || 0.38; e.predatorHitHero = false; e.anim = "attack";
          _pushAfterimage(eng, e, "#f43f5e", 0.56);
        }
        return true;
      }
      if (e.predatorState === "leaping") {
        e.predatorTimer -= dt;
        const lSpd = (beh.leapSpeed || 740) * ccMul;
        const cSafe = eng.resolveObstacleCollision(clamp(e.x + (e.leapDirX || 1) * lSpd * dt, ARENA_BOX.minX, ARENA_BOX.maxX), clamp(e.y + (e.leapDirY || 0) * lSpd * dt, ARENA_BOX.minY, ARENA_BOX.maxY), eRad);
        e.x = cSafe.x; e.y = cSafe.y;
        if (e.predatorAfterimageTimer <= 0) { e.predatorAfterimageTimer = 0.045; _pushAfterimage(eng, e, "#fb7185", 0.50); }
        if (cSafe.collided) {
          e.predatorState = "chase"; e.predatorTimer = 0; e.predatorAimLocked = false;
          e.stunTimer = Math.max(e.stunTimer || 0, beh.pillarStunSec || 1.4);
          e.exposedTimer = Math.max(e.exposedTimer || 0, beh.pillarExposedSec || 3.5);
          e.vx = -(e.leapDirX || 1) * 220;
          eng.particles.push({ kind: "ring", x: e.x, y: e.y - 20, radius: 14, maxRadius: 108, color: "#fde047", life: 0.44, maxLife: 0.44 });
          eng.spawnBurst(e.x, e.y - 24, "#fde047", 15);
          eng.addFloatingText(e.x, e.y - e.size * 0.92, "💥 ROZBITY O FILAR — ODSŁONIĘTY!", "#fde047", 21, 1.5);
          eng.playSound("predator_break"); eng.triggerShake(0.22, 6);
          return true;
        }
        if (!e.predatorHitHero && dist(e.x, e.y, eng.hero.x, eng.hero.y) <= 54) {
          e.predatorHitHero = true;
          const dealt = eng.damageHero(Math.round(e.dmg * 1.32 * cmdMul), "physical", true, false, e);
          if (e.predatorState !== "leaping") return true;
          if (dealt > 0) { eng.hero.bleedTimer = Math.max(eng.hero.bleedTimer || 0, 3.2); eng.hero.bleedDps = Math.max(eng.hero.bleedDps || 0, Math.max(3, Math.round(e.dmg * 0.20))); }
          e.predatorState = "chase"; e.predatorTimer = 0; eng.triggerShake(0.18, 5);
          return true;
        }
        if (e.predatorTimer <= 0) { e.predatorState = "chase"; e.predatorAimLocked = false; }
        return true;
      }
      if (!ccLocked && e.predatorSkillCd <= 0 && d >= 135 && d <= 440) {
        e.predatorSkillCd = beh.leapCooldownSec || 4.2; e.predatorState = "leap_telegraph";
        e.predatorMaxTimer = beh.leapTelegraphSec || 0.58; e.predatorTimer = e.predatorMaxTimer; e.predatorAimLocked = false;
        _setLeapVector(eng, e, beh);
        eng.playSound("predator_leap_warn"); eng.addFloatingText(e.x, e.y - e.size * 0.88, "🩸 KRWAWY SKOK!", "#fb7185", 17, 0.85);
        return true;
      }
      const fleeing = !ccLocked && isHeroFleeingFrom(eng, e);
      e._zealChaseActive = fleeing;
      const chaseSpd = clamp(baseSpd * (fleeing ? (beh.fleeHasteMul || 1.18) : 1.0) * ccMul * (info.haste || 1.0), 180, 540);
      if (fleeing && e.predatorAfterimageTimer <= 0) { e.predatorAfterimageTimer = 0.08; _pushAfterimage(eng, e, "#f43f5e", 0.34); }
      if (d > e.range) {
        const pred = predictHeroPosition(eng, clamp((d / Math.max(240, chaseSpd)) * 0.45, 0.08, 0.45));
        info.moveTowardPoint(pred.x, pred.y, chaseSpd);
      } else {
        e.atkTimer -= dt * (info.haste || 1.0) * ccMul;
        if (e.atkTimer <= 0) { e.atkTimer = e.atkCd; e.anim = "attack"; e.animTimer = 0; e.animLockTimer = 0.36; eng.performEnemyAttack(e); }
      }
      return true;
    }

    // Widmowy Przechwytywacz: ścinanie zakrętów z powidokami + Cięcie Odcinające 0.55s
    if (e.predatorState === "slash_telegraph") {
      e.predatorTimer -= dt; e.anim = "special";
      const halfLen = (beh.slashLength || 230) * 0.5;
      if (e.predatorTimer > (beh.slashLockBeforeSec || 0.35)) { _setSlashEndpoints(e, predictHeroPosition(eng, Math.max(0.25, e.predatorTimer)), halfLen); e.predatorAimLocked = false; }
      else e.predatorAimLocked = true;
      if (e.predatorTimer <= 0) {
        for (let k = 0; k < 4; k++) {
          const f = k / 3;
          eng.predatorAfterimages.push({ x: e.slashX1 + (e.slashX2 - e.slashX1) * f, y: e.slashY1 + (e.slashY2 - e.slashY1) * f, size: e.size || 120, facing: e.slashX2 >= e.slashX1 ? 1 : -1, key: e.key, sprites: e.sprites || null, color: "#c084fc", alpha: 0.54, life: 0.34, maxLife: 0.34 });
        }
        eng.predatorSlashFx.push({ x1: e.slashX1, y1: e.slashY1, x2: e.slashX2, y2: e.slashY2, color: "#d8b4fe", life: 0.28, maxLife: 0.28 });
        const dest = eng.resolveObstacleCollision(e.slashX2, e.slashY2, eRad);
        e.x = dest.x; e.y = dest.y; e.facing = eng.hero.x >= e.x ? 1 : -1;
        e.predatorState = "chase"; e.predatorTimer = 0; e.predatorAimLocked = false; e.anim = "attack"; e.animLockTimer = 0.36;
        const dLine = pointToSegDist(eng.hero.x, eng.hero.y, e.slashX1, e.slashY1, e.slashX2, e.slashY2);
        if (dLine <= (beh.slashHalfWidth || 34) + 12) {
          const dealt = eng.damageHero(Math.round(e.dmg * 1.28 * cmdMul), "cold", true, false, e);
          if (dealt > 0) eng.hero.chillTimer = Math.max(eng.hero.chillTimer || 0, 2.2);
          eng.triggerShake(0.16, 5);
        } else if (dLine <= 140) {
          eng.addFloatingText(eng.hero.x, eng.hero.y - 108, "💨 ZMYŁKA!", "#67e8f9", 18, 0.9);
          e.predatorRecoverTimer = 0.32;
        }
      }
      return true;
    }
    if ((e.predatorRecoverTimer || 0) > 0) { e.predatorRecoverTimer = Math.max(0, e.predatorRecoverTimer - dt); return true; }
    if (!ccLocked && e.predatorSkillCd <= 0 && d <= 360) {
      e.predatorSkillCd = beh.slashCooldownSec || 4.0; e.predatorState = "slash_telegraph";
      e.predatorMaxTimer = beh.slashTelegraphSec || 0.55; e.predatorTimer = e.predatorMaxTimer; e.predatorAimLocked = false;
      _setSlashEndpoints(e, predictHeroPosition(eng, e.predatorMaxTimer), (beh.slashLength || 230) * 0.5);
      eng.playSound("predator_leap_warn"); eng.addFloatingText(e.x, e.y - e.size * 0.88, "✂️ CIĘCIE ODCINAJĄCE!", "#d8b4fe", 17, 0.85);
      return true;
    }
    const iSpd = clamp(baseSpd * ccMul * (info.haste || 1.0), 190, 540);
    if (e.predatorAfterimageTimer <= 0 && d > 85) { e.predatorAfterimageTimer = beh.afterimageInterval || 0.055; _pushAfterimage(eng, e, "#a855f7", 0.42); }
    if (d > e.range) {
      const pred = predictHeroPosition(eng, clamp((d / Math.max(260, iSpd)) * 0.72, 0.14, beh.interceptLeadSec || 0.68));
      info.moveTowardPoint(pred.x, pred.y, iSpd);
    } else {
      e.atkTimer -= dt * (info.haste || 1.0) * ccMul;
      if (e.atkTimer <= 0) { e.atkTimer = e.atkCd; e.anim = "attack"; e.animTimer = 0; e.animLockTimer = 0.36; eng.performEnemyAttack(e); }
    }
    return true;
  }

  // 5. Szachownica Stref Odcinających (blokada 0.35s przed strzałem/uderzeniem)
  function computeCutoffZonePosition(eng, enemy, kind = "mortar") {
    if (!eng || !eng.hero) return { x: 0, y: 0, heading: 0 };
    const lead = kind === "cage" ? 0.26 : kind === "sniper" ? 0.26 : 0.58;
    const pred = predictHeroPosition(eng, lead, { padX: 48, padY: 42 });
    let tx = pred.x, ty = pred.y;
    if (kind === "mortar" && Array.isArray(eng.hazardZones) && eng.hazardZones.some((hz) => hz && dist(hz.x, hz.y, tx, ty) < 125)) {
      const perp = pred.heading + (Math.PI / 2) * (((enemy && enemy.id ? enemy.id : 1) % 2 === 0) ? 1 : -1);
      tx = clamp(tx + Math.cos(perp) * 110, ARENA_BOX.minX + 48, ARENA_BOX.maxX - 48);
      ty = clamp(ty + Math.sin(perp) * 95, ARENA_BOX.minY + 42, ARENA_BOX.maxY - 42);
    }
    return { x: tx, y: ty, heading: pred.heading };
  }

  function updateSniperAimTracking(eng, e) {
    if (!eng || !e || (e.aimTimer || 0) <= 0) return false;
    if (e.aimTimer > SNIPER_LOCK_SEC) {
      const p = computeCutoffZonePosition(eng, e, "sniper");
      e.aimTargetX = p.x; e.aimTargetY = p.y; e.aimLocked = false;
      return false;
    }
    e.aimLocked = true;
    return true;
  }

  // 6. Koordynacja Paczki: przerywalny Rozkaz Natarcia, Osłona Tylnej Linii, Ogień Krzyżowy ±95°
  function interruptCommanderOrder(eng, cmd, fromDeath = false) {
    if (!eng || !cmd) return false;
    const wasOrdering = (cmd.cmdOrderTelegraph || 0) > 0;
    cmd.cmdOrderTelegraph = 0; cmd.cmdOrderCd = 7.5;
    if (!wasOrdering && !fromDeath) return false;
    const auraR = (cmd.behavior && cmd.behavior.auraRadius) || 260;
    let affected = 0;
    for (const sub of eng.enemies || []) {
      if (!sub || sub.hp <= 0 || sub.id === cmd.id || sub.isDummy || sub.rarity === "boss") continue;
      if (sub._commanderId !== cmd.id && dist(cmd.x, cmd.y, sub.x, sub.y) > auraR + 24) continue;
      sub.packSurgeTimer = 0; sub.stunTimer = Math.max(sub.stunTimer || 0, 1.4);
      if (wasOrdering) sub.exposedTimer = Math.max(sub.exposedTimer || 0, 2.5);
      sub.chargeTelegraph = 0; sub.chargeTimer = 0; sub.rollTelegraph = 0; sub.rollTimer = 0; sub.aimTimer = 0; sub.fuseTimer = 0;
      affected++;
    }
    if (!fromDeath && wasOrdering) {
      eng.particles.push({ kind: "ring", x: cmd.x, y: cmd.y - 24, radius: 18, maxRadius: auraR, color: "#fde047", life: 0.45, maxLife: 0.45 });
      eng.spawnBurst(cmd.x, cmd.y - 26, "#facc15", 14);
      eng.addFloatingText(cmd.x, cmd.y - (cmd.size || 150) * 0.9, "💥 PRZERWANO ROZKAZ — ZŁAMANIE MORALE!", "#fde047", 21, 1.5);
      eng.playSound("morale_break");
    }
    return affected > 0 || wasOrdering;
  }

  function updatePackCoordination(eng, dt) {
    if (!eng || !Array.isArray(eng.enemies)) return;
    ensureState(eng);
    for (let i = eng.predatorAfterimages.length - 1; i >= 0; i--) { if ((eng.predatorAfterimages[i].life -= dt) <= 0) eng.predatorAfterimages.splice(i, 1); }
    for (let i = eng.predatorSlashFx.length - 1; i >= 0; i--) { if ((eng.predatorSlashFx[i].life -= dt) <= 0) eng.predatorSlashFx.splice(i, 1); }

    const backliners = [], escorts = [];
    for (const e of eng.enemies) {
      if (!e || e.hp <= 0 || e.isDummy) continue;
      e._escortTargetX = null; e._escortTargetY = null;
      if ((e.packSurgeTimer || 0) > 0) e.packSurgeTimer = Math.max(0, e.packSurgeTimer - dt);
      if (BACKLINE_ROLES.has(e.role)) backliners.push(e);
      else if (ESCORT_ROLES.has(e.role) && !isPredator(e)) escorts.push(e);
    }
    for (const cmd of eng.enemies) {
      if (!cmd || cmd.hp <= 0 || cmd.role !== "commander") continue;
      if ((cmd.cmdOrderTelegraph || 0) > 0) {
        if ((cmd.stunTimer || 0) > 0) { interruptCommanderOrder(eng, cmd, false); continue; }
        cmd.cmdOrderTelegraph -= dt; cmd.anim = "special";
        if (cmd.cmdOrderTelegraph <= 0) {
          cmd.cmdOrderTelegraph = 0; cmd.cmdOrderCd = 7.8 + eng.rng() * 1.4;
          const auraR = (cmd.behavior && cmd.behavior.auraRadius) || 260;
          let surged = 0;
          for (const sub of eng.enemies) {
            if (!sub || sub.hp <= 0 || sub.id === cmd.id || sub.isDummy) continue;
            if (sub._commanderId === cmd.id || dist(cmd.x, cmd.y, sub.x, sub.y) <= auraR) { sub.packSurgeTimer = Math.max(sub.packSurgeTimer || 0, 2.2); surged++; }
          }
          if (surged > 0) {
            eng.particles.push({ kind: "ring", x: cmd.x, y: cmd.y - 24, radius: 22, maxRadius: auraR, color: "#f43f5e", life: 0.42, maxLife: 0.42 });
            eng.addFloatingText(cmd.x, cmd.y - (cmd.size || 150) * 0.92, "⚔️ ZRYW PACZKI!", "#fb7185", 20, 1.3);
          }
        }
      } else if ((cmd.stunTimer || 0) <= 0) {
        cmd.cmdOrderCd = Math.max(0, (cmd.cmdOrderCd !== undefined ? cmd.cmdOrderCd : 4.6) - dt);
        if (cmd.cmdOrderCd <= 0 && (cmd._linkedAllies || []).length >= 1 && dist(cmd.x, cmd.y, eng.hero.x, eng.hero.y) <= 560) {
          cmd.cmdOrderMax = 0.85; cmd.cmdOrderTelegraph = 0.85; cmd.anim = "special";
          eng.playSound("commander_order"); eng.addFloatingText(cmd.x, cmd.y - (cmd.size || 150) * 0.92, "📯 ROZKAZ NATARCIA — PRZERWIJ!", "#facc15", 19, 1.15);
        }
      }
    }
    if (backliners.length > 0 && escorts.length > 0 && eng.hero) {
      let threatened = null, bestD = 225;
      for (const b of backliners) { const dH = dist(eng.hero.x, eng.hero.y, b.x, b.y); if (dH < bestD) { bestD = dH; threatened = b; } }
      if (threatened) {
        escorts.sort((a, b) => dist(a.x, a.y, threatened.x, threatened.y) - dist(b.x, b.y, threatened.x, threatened.y));
        const cnt = Math.min(2, escorts.length), mx = (eng.hero.x + threatened.x) * 0.5, my = (eng.hero.y + threatened.y) * 0.5;
        const perp = Math.atan2(threatened.y - eng.hero.y, threatened.x - eng.hero.x) + Math.PI / 2;
        for (let i = 0; i < cnt; i++) {
          const esc = escorts[i];
          if (dist(esc.x, esc.y, threatened.x, threatened.y) > 340) continue;
          const off = cnt === 1 ? 0 : (i === 0 ? -34 : 34);
          esc._escortTargetX = clamp(mx + Math.cos(perp) * off, ARENA_BOX.minX + 24, ARENA_BOX.maxX - 24);
          esc._escortTargetY = clamp(my + Math.sin(perp) * off, ARENA_BOX.minY + 24, ARENA_BOX.maxY - 24);
        }
      }
    }
  }

  function applyCrossfireSlots(eng, outerMobs, anchorAngle, placeSlot) {
    if (!outerMobs || outerMobs.length < 2) return false;
    const t = (eng && eng.time) || 0;
    for (let k = 0; k < outerMobs.length; k++) {
      const e = outerMobs[k], side = (k % 2 === 0) ? 1 : -1, tierIdx = Math.floor(k / 2);
      const jitter = (tierIdx * 0.24) * (tierIdx % 2 === 0 ? 1 : -1);
      const ang = anchorAngle + side * CROSSFIRE_RAD + jitter + Math.sin(t * 1.25 + (e.id || k) * 1.7) * 0.14;
      placeSlot(e, "outer", ang, 325 + (k % 3) * 30);
      e._crossfireSide = side;
    }
    return true;
  }

  // 7. Renderowanie telegrafów, powidoków i statusu ODSŁONIĘTY (60 FPS, ZERO shadowBlur/filter!)
  function drawFloorEffects(renderer, ctx, eng, time) {
    if (!ctx || !eng || !Array.isArray(eng.enemies)) return;
    for (const e of eng.enemies) {
      if (!e || e.hp <= 0) continue;
      if ((e.exposedTimer || 0) > 0) {
        const rad = Math.max(38, (e.size || 110) * 0.42);
        ctx.save(); ctx.strokeStyle = "#fde047"; ctx.lineWidth = 3; ctx.globalAlpha = 0.68 + Math.sin(time * 16) * 0.22;
        ctx.setLineDash([8, 5]); ctx.lineDashOffset = -time * 55;
        ctx.beginPath(); ctx.ellipse(e.x, e.y + 4, rad, rad * 0.46, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]); ctx.restore();
      }
      if (e.role === "commander" && (e.cmdOrderTelegraph || 0) > 0) {
        const pct = clamp(1 - e.cmdOrderTelegraph / Math.max(0.1, e.cmdOrderMax || 0.85), 0, 1);
        const r = ((e.behavior && e.behavior.auraRadius) || 260) * (0.28 + pct * 0.72);
        ctx.save(); ctx.strokeStyle = pct > 0.65 ? "#f43f5e" : "#facc15"; ctx.lineWidth = 3.5; ctx.globalAlpha = 0.78;
        ctx.beginPath(); ctx.ellipse(e.x, e.y + 4, r, r * 0.44, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      if (e.predatorState === "leap_telegraph") {
        const dx = (e.leapTargetX || e.x) - e.x, dy = (e.leapTargetY || e.y) - e.y, len = Math.hypot(dx, dy);
        if (len > 14) {
          const pct = clamp(1 - e.predatorTimer / Math.max(0.05, e.predatorMaxTimer || 0.58), 0, 1), locked = Boolean(e.predatorAimLocked);
          ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(dy, dx));
          ctx.fillStyle = locked ? "rgba(253, 224, 71, 0.22)" : "rgba(244, 63, 94, 0.22)"; ctx.fillRect(0, -24, len, 48);
          ctx.fillStyle = locked ? "rgba(254, 240, 138, 0.34)" : "rgba(251, 113, 133, 0.32)"; ctx.fillRect(0, -20, len * pct, 40);
          ctx.strokeStyle = locked ? "#fde047" : "#f43f5e"; ctx.lineWidth = locked ? 3.2 : 2.2;
          ctx.setLineDash(locked ? [] : [12, 6]); ctx.lineDashOffset = -time * 110; ctx.strokeRect(0, -24, len, 48); ctx.setLineDash([]);
          ctx.strokeStyle = "#fef08a"; ctx.lineWidth = 2.4;
          for (let cx = 24 + ((time * 160) % 38); cx < len - 14; cx += 38) { ctx.beginPath(); ctx.moveTo(cx - 8, -10); ctx.lineTo(cx + 5, 0); ctx.lineTo(cx - 8, 10); ctx.stroke(); }
          ctx.restore();
        }
      }
      if (e.predatorState === "slash_telegraph") {
        const x1 = e.slashX1 || e.x, y1 = e.slashY1 || e.y, x2 = e.slashX2 || e.x, y2 = e.slashY2 || e.y;
        const len = Math.hypot(x2 - x1, y2 - y1);
        if (len > 14) {
          const pct = clamp(1 - e.predatorTimer / Math.max(0.05, e.predatorMaxTimer || 0.55), 0, 1), locked = Boolean(e.predatorAimLocked);
          const hw = ((e.behavior && e.behavior.slashHalfWidth) || 34) * (1.15 - pct * 0.25);
          ctx.save(); ctx.translate((x1 + x2) * 0.5, (y1 + y2) * 0.5); ctx.rotate(Math.atan2(y2 - y1, x2 - x1));
          ctx.fillStyle = locked ? "rgba(216, 180, 254, 0.28)" : "rgba(168, 85, 247, 0.22)"; ctx.fillRect(-len * 0.5, -hw, len, hw * 2);
          ctx.strokeStyle = locked ? "#fef08a" : "#c084fc"; ctx.lineWidth = locked ? 3.2 : 2.2;
          ctx.setLineDash(locked ? [] : [10, 6]); ctx.lineDashOffset = -time * 95; ctx.strokeRect(-len * 0.5, -hw, len, hw * 2); ctx.setLineDash([]);
          ctx.strokeStyle = "#f5d0fe"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-len * 0.48, 0); ctx.lineTo(len * 0.48, 0); ctx.stroke();
          ctx.restore();
        }
      }
    }
    for (const fx of eng.predatorSlashFx || []) {
      const a = clamp(fx.life / Math.max(0.05, fx.maxLife), 0, 1);
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = fx.color || "#e9d5ff"; ctx.lineWidth = 10 * a; ctx.globalAlpha = 0.85 * a;
      ctx.beginPath(); ctx.moveTo(fx.x1, fx.y1 - 24); ctx.lineTo(fx.x2, fx.y2 - 24); ctx.stroke(); ctx.restore();
    }
  }

  function drawAfterimages(renderer, ctx, eng) {
    if (!ctx || !eng || !Array.isArray(eng.predatorAfterimages) || eng.predatorAfterimages.length === 0) return;
    for (const img of eng.predatorAfterimages) {
      const a = (img.alpha || 0.42) * clamp(img.life / Math.max(0.05, img.maxLife), 0, 1);
      if (a <= 0.02) continue;
      const sheet = img.sprites && img.sprites.sheet && renderer && typeof renderer.getImg === "function" ? renderer.getImg(img.sprites.sheet) : null;
      const sz = img.size || 120;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      if (sheet && sheet.complete && sheet.naturalWidth > 0) {
        const fw = (img.sprites && img.sprites.frameWidth) || 256, fh = (img.sprites && img.sprites.frameHeight) || 256;
        const flip = (img.sprites && img.sprites.facesLeft) ? (img.facing > 0 ? -1 : 1) : (img.facing < 0 ? -1 : 1);
        ctx.globalAlpha = a * 0.72; ctx.translate(img.x, img.y); ctx.scale(flip, 1);
        ctx.drawImage(sheet, 0, 0, fw, fh, -sz * 0.5, -sz * 0.86, sz, sz);
      } else {
        ctx.globalAlpha = a; ctx.fillStyle = img.color || "#c084fc";
        ctx.beginPath(); ctx.ellipse(img.x, img.y - sz * 0.36, sz * 0.24, sz * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  return {
    CROSSFIRE_RAD, SNIPER_LOCK_SEC, PREDATOR_CC_LOCK_SEC, PREDATOR_CC_SPEED_MUL, EXPOSED_DMG_MUL,
    ensureState, resetState, isPredator, applyPredatorScaleSpeed, updateHeroMotionTracker, predictHeroPosition,
    isHeroFleeingFrom, getMaxPredatorsAlive, countAlivePredators, maybeSpawnPredator, onPredatorParried,
    applyPredatorMomentumBreak, updatePredatorEnemy, computeCutoffZonePosition, updateSniperAimTracking,
    interruptCommanderOrder, updatePackCoordination, applyCrossfireSlots, drawFloorEffects, drawAfterimages
  };
});
