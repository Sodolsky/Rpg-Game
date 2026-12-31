/**
 * scripts/modules/horde_act2_bosses.js — Pełne Wielofazowe Walki 3 Bossów Aktu II (v0.9.8).
 * Odpowiada za: 3-fazową logikę Księcia Boruty (Jęzor + Bąble Miazmy + Potrójny Skok), Marzanny (Pryzmaty +
 * Absolutne Zero vs Koksowniki + Lodowy Sobowtór) i Arcyzegarmistrza Kronosa (Nożyce + 3 Zębatki Kotwiczące + CZAS STOP!).
 * Przyjmuje: instancję HordeEngine i obiekt bossa; współpracuje z HordeAct2Biomes i HordeRenderer.
 * Eksportuje: window.Game.Act2Bosses oraz module.exports w Node/CommonJS.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.Act2Bosses = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

  function getPhase(boss) {
    if (!boss || !boss.maxHp) return 1;
    const id = boss.bossData?.id;
    const pct = boss.hp / Math.max(1, boss.maxHp);
    if (id === "ArchWatchmakerKronos") {
      return pct > 0.70 ? 1 : (pct > 0.35 ? 2 : 3);
    }
    return pct > 0.65 ? 1 : (pct > 0.30 ? 2 : 3);
  }

  function ensureBossState(eng) {
    if (!eng.act2BossState) {
      eng.act2BossState = {
        bubbles: [],        // Boruta destructible Miasma Bubbles
        tongues: [],        // Boruta active tongue beams
        tempPrisms: [],     // Marzanna Phase 1 temporary prisms
        blizzardCast: null, // Marzanna Phase 2 Absolute Zero channel
        gearAnchors: [],    // Kronos Phase 2 3 Golden Gear Anchors
        rewindCast: null,   // Kronos Phase 2 Korekta Bilansu channel
        timeStop: null,     // Kronos Phase 3 CZAS STOP! suspended clockblades
        tripleLeapQueue: 0, // Boruta Phase 3 triple leap counter
        tripleLeapCd: 0,
        geyserTimer: 3.5,   // Marzanna Phase 3 trailing ice geysers
        blizzardCd: 8.0,
        timeStopCd: 5.5
      };
    }
    return eng.act2BossState;
  }

  function resetBossState(eng) {
    eng.act2BossState = null;
  }

  function safePos(eng, x, y, r = 28) {
    const Act2 = root?.Game?.Act2Biomes || null;
    const bId = eng.getBiome?.()?.id;
    let p = { x, y };
    if (Act2 && bId && Act2.isAct2Biome?.(bId)) p = Act2.constrainToWalkable(bId, p.x, p.y, r);
    if (typeof eng.resolveObstacleCollision === "function") p = eng.resolveObstacleCollision(p.x, p.y, r, { ignoreCages: true });
    return p;
  }

  function spawnBorutaBubbles(eng, boss, count = 5) {
    const st = ensureBossState(eng);
    const maxHp = Math.max(45, Math.round(boss.maxHp * 0.032));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.3;
      const p = safePos(eng, boss.x + Math.cos(ang) * 210, boss.y + Math.sin(ang) * 165, 28);
      st.bubbles.push({
        id: eng.nextId++, x: p.x, y: p.y, r: 36, hp: maxHp, maxHp,
        timer: 4.0, maxTimer: 4.0, bossRef: boss
      });
    }
    // Boruta pozostawia przy stopach kałużę żrącej miazmy (hazardZone)
    eng.hazardZones.push({
      x: boss.x, y: boss.y, shape: "circle", radius: 155,
      charge: 0, duration: 0.95, dmg: Math.max(8, Math.round((boss.dmg || 16) * 0.95)),
      statusOnHit: "poison", vfxOnBoom: "corpse_boom", playBoom: true,
      sourceEnemy: boss, label: "🫧 WYBUCH MIAZMY", color: "#84cc16"
    });
    eng.addFloatingText?.(boss.x, boss.y - 120, "🫧 WYLĘGARNIA BĄBLI MIAZMY — ROZBIJAJ BĄBLE!", "#84cc16", 20, 2.2);
  }

  function spawnBorutaTongue(eng, boss, dualFan = false) {
    const st = ensureBossState(eng);
    const h = eng.hero;
    const baseAng = Math.atan2(h.y - boss.y, h.x - boss.x);
    const angles = dualFan ? [baseAng - 0.32, baseAng + 0.32] : [baseAng];
    for (const ang of angles) {
      st.tongues.push({
        id: eng.nextId++, x: boss.x, y: boss.y, angle: ang, length: 540, width: 46,
        telegraph: 0.85, maxTelegraph: 0.85, active: 0.36, fired: false, bossRef: boss
      });
      const tip = safePos(eng, boss.x + Math.cos(ang) * 260, boss.y + Math.sin(ang) * 260, 24);
      eng.hazardZones.push({
        x: tip.x, y: tip.y, shape: "circle", radius: 115,
        charge: 0, duration: 0.88, dmg: Math.max(8, Math.round((boss.dmg || 16) * 0.90)),
        statusOnHit: "poison", vfxOnBoom: "corpse_boom", playBoom: true,
        sourceEnemy: boss, label: "👅 ROZPRYSK JADU", color: "#a3e635"
      });
    }
    boss.anim = "attack";
    boss.animTimer = 0.6;
    eng.addFloatingText?.(boss.x, boss.y - 110, dualFan ? "👅 PODWÓJNY JĘZOR — LUKA W ŚRODKU!" : "👅 STRZAŁ JĘZOREM — PARUJ [SPACJĄ] LUB ZA PIEŃ!", "#a3e635", 19, 1.5);
  }

  function spawnKronosRewind(eng, boss) {
    const st = ensureBossState(eng);
    st.gearAnchors = [];
    const anchorHp = Math.max(80, Math.round(boss.maxHp * 0.055));
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 - Math.PI / 2;
      const p = safePos(eng, boss.x + Math.cos(ang) * 235, boss.y + Math.sin(ang) * 185, 30);
      st.gearAnchors.push({
        id: eng.nextId++, x: p.x, y: p.y, r: 40, hp: anchorHp, maxHp: anchorHp, broken: false
      });
    }
    st.rewindCast = { timer: 5.0, maxTimer: 5.0, bossRef: boss, totalAnchors: 3, brokenCount: 0 };
    boss.anim = "special";
    boss.animTimer = 1.2;
    eng.playSound?.("clock_gong");
    eng.addFloatingText?.(boss.x, boss.y - 125, "⏳ KOREKTA BILANSU! ROZBIJ 3 ZŁOTE ZĘBATKI!", "#fbbf24", 22, 2.5);
  }

  function spawnKronosTimeStop(eng, boss) {
    const st = ensureBossState(eng);
    const h = eng.hero;
    const blades = [];
    // 10 suspended golden clockblades around hero with guaranteed safe gaps!
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const bx = clamp(h.x + Math.cos(ang) * 340, 380, 3040);
      const by = clamp(h.y + Math.sin(ang) * 270, 420, 1540);
      // Offset aim slightly on alternating blades to create readable safe pockets
      const aimAng = Math.atan2(h.y - by, h.x - bx) + (i % 2 === 0 ? 0.14 : -0.14);
      blades.push({ x: bx, y: by, angle: aimAng, length: 580 });
    }
    st.timeStop = { timer: 1.8, maxTimer: 1.8, blades, bossRef: boss };
    boss.anim = "special";
    boss.animTimer = 1.5;
    eng.playSound?.("kronos_time_stop");
    eng.addFloatingText?.(h.x, h.y - 120, "🕰️ CZAS STOP! SZUKAJ BEZPIECZNEJ KIESZENI!", "#fde047", 24, 2.0);
  }

  function triggerPhaseTransition(eng, boss, newPhase) {
    const id = boss.bossData?.id;
    boss.act2Phase = newPhase;
    boss.anim = "special";
    boss.animTimer = 0.9;
    eng.triggerShake?.(0.35, 8);

    if (id === "PrinceBoruta") {
      if (newPhase === 2) {
        eng.addFloatingText?.(boss.x, boss.y - 130, "☠️ BORUTA FAZA 2 — WYLĘGARNIA BĄBLI!", "#84cc16", 24, 2.4);
        for (let i = 0; i < 3; i++) {
          const p = safePos(eng, boss.x + (i - 1) * 110, boss.y + 90, 22);
          eng.spawnEnemy?.("mud_leecher", "normal", p.x, p.y);
        }
        spawnBorutaBubbles(eng, boss, 5);
      } else if (newPhase === 3) {
        eng.addFloatingText?.(boss.x, boss.y - 130, "☢️ BORUTA FAZA 3 — FURIA PLAZMOWEGO BAGNA!", "#22d3ee", 24, 2.5);
        boss.atkCd = Math.max(1.2, (boss.atkCd || 1.85) * 0.80);
        const st = ensureBossState(eng);
        st.tripleLeapQueue = 3;
        st.tripleLeapCd = 0.25;
      }
    } else if (id === "MarzannaNorth") {
      if (newPhase === 2) {
        eng.addFloatingText?.(boss.x, boss.y - 130, "❄️ MARZANNA FAZA 2 — ABSOLUTNE ZERO!", "#38bdf8", 24, 2.5);
        // Extinguish 2 braziers + summon wolf pack
        const braziers = eng.act2State?.braziers || [];
        let ext = 0;
        for (const br of braziers) {
          if (br.lit && ext < 2) { br.lit = false; br.litTimer = 0; ext++; }
        }
        for (let i = 0; i < 3; i++) {
          const p = safePos(eng, boss.x + (i - 1) * 110, boss.y + 95, 22);
          eng.spawnEnemy?.("frost_shadow_wolf", "normal", p.x, p.y);
        }
        const st = ensureBossState(eng);
        st.blizzardCast = { timer: 2.8, maxTimer: 2.8, bossRef: boss };
        st.blizzardCd = 14.0;
        eng.playSound?.("marzanna_blizzard_loop");
      } else if (newPhase === 3) {
        eng.addFloatingText?.(boss.x, boss.y - 130, "🪞 MARZANNA FAZA 3 — LODOWY SOBOWTÓR!", "#bae6fd", 24, 2.5);
        const p = safePos(eng, boss.x + (boss.x > 1700 ? -210 : 210), boss.y, 34);
        const clone = eng.spawnEnemy?.("frost_sculptor", "rare", p.x, p.y, {
          name: "Lodowy Sobowtór Marzanny",
          isMarzannaDouble: true,
          ownerBoss: boss,
          size: 210,
          bossData: boss.bossData
        });
        if (clone) {
          clone.maxHp = Math.max(200, Math.round(boss.maxHp * 0.35));
          clone.hp = clone.maxHp;
          clone.isMarzannaDouble = true;
          clone.ownerBoss = boss;
        }
      }
    } else if (id === "ArchWatchmakerKronos") {
      if (newPhase === 2) {
        spawnKronosRewind(eng, boss);
      } else if (newPhase === 3) {
        eng.addFloatingText?.(boss.x, boss.y - 130, "🕰️ KRONOS FAZA 3 — SĄD PÓŁNOCY!", "#fbbf24", 24, 2.5);
        spawnKronosTimeStop(eng, boss);
        ensureBossState(eng).timeStopCd = 9.5;
      }
    }
  }

  function forcePhase(eng, boss, targetPhase) {
    if (!eng || !boss) return;
    triggerPhaseTransition(eng, boss, clamp(targetPhase, 1, 3));
  }

  function executeSignature(eng, boss, patternIdx) {
    const id = boss?.bossData?.id;
    const phase = getPhase(boss);
    if ((boss.act2Phase || 1) < phase) {
      triggerPhaseTransition(eng, boss, phase);
      return true;
    }
    const h = eng.hero;
    if (!h) return false;
    const pat = patternIdx % 3;

    if (id === "PrinceBoruta") {
      if (phase === 3 && pat === 0) {
        const st = ensureBossState(eng);
        st.tripleLeapQueue = 3;
        st.tripleLeapCd = 0.2;
      } else if (pat === 1) {
        spawnBorutaTongue(eng, boss, phase === 3);
      } else if (phase >= 2 && pat === 2) {
        spawnBorutaBubbles(eng, boss, 5);
      } else {
        // Leap Slam + 6 mud projectiles
        const p = safePos(eng, h.x, h.y, 44);
        eng.hazardZones?.push({
          x: p.x, y: p.y, shape: "circle", radius: 145, charge: 0, duration: 0.95,
          dmg: Math.round(boss.dmg * 1.45), statusOnHit: "poison", vfxOnBoom: "corpse_boom",
          playBoom: true, color: "#84cc16", label: "🐸 SKOK BORUTY", sourceEnemy: boss
        });
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          eng.projectiles?.push({
            id: eng.nextId++, from: "enemy", x: boss.x, y: boss.y - 45,
            vx: Math.cos(a) * 290, vy: Math.sin(a) * 290, radius: 13,
            dmg: Math.round(boss.dmg * 0.72), color: "#84cc16", statusOnHit: "poison",
            life: 2.2, sourceEnemy: boss
          });
        }
      }
      return true;
    }

    if (id === "MarzannaNorth") {
      const st = ensureBossState(eng);
      if (pat === 0) {
        // Spawn 3 temp Crystal Prisms & fire frost beams into them (+-35 deg split)
        st.tempPrisms = [];
        for (let i = 0; i < 3; i++) {
          const ang = (i / 3) * Math.PI * 2 + 0.4;
          const p = safePos(eng, boss.x + Math.cos(ang) * 200, boss.y + Math.sin(ang) * 155, 24);
          st.tempPrisms.push({ x: p.x, y: p.y, timer: 5.5, maxTimer: 5.5 });
          const bAng = Math.atan2(p.y - boss.y, p.x - boss.x);
          for (const split of [-0.61, 0.61]) {
            eng.projectiles?.push({
              id: eng.nextId++, from: "enemy", isFrostSpear: true, x: p.x, y: p.y,
              vx: Math.cos(bAng + split) * 340, vy: Math.sin(bAng + split) * 340, radius: 13,
              dmg: Math.round(boss.dmg * 0.78), color: "#38bdf8", statusOnHit: "chill",
              life: 2.2, sourceEnemy: boss
            });
          }
        }
        eng.hazardZones?.push({
          x: boss.x, y: boss.y, shape: "donut", radius: 225, innerRadius: 92, charge: 0, duration: 1.0,
          dmg: Math.round(boss.dmg * 1.25), statusOnHit: "chill", vfxOnBoom: "frost_nova",
          playBoom: true, color: "#38bdf8", label: "❄️ PRYZMATY SZRONU", sourceEnemy: boss
        });
      } else if (pat === 1) {
        // Winter Scythe frontal cone (Chill + Bleed)
        const ang = Math.atan2(h.y - boss.y, h.x - boss.x);
        eng.playSound?.("marzanna_ice_glide");
        eng.hazardZones?.push({
          shape: "cone", x: boss.x, y: boss.y, angle: ang, halfArc: Math.PI * 0.28, radius: 245,
          charge: 0, duration: 0.9, dmg: Math.round(boss.dmg * 1.35),
          statusOnHit: "chill", vfxOnBoom: "frost_nova", playBoom: true,
          color: "#7dd3fc", label: "❄️ KOSA ZIMY", sourceEnemy: boss
        });
      } else {
        st.blizzardCast = { timer: 2.8, maxTimer: 2.8, bossRef: boss };
        eng.playSound?.("marzanna_blizzard_loop");
        eng.hazardZones?.push({
          x: h.x, y: h.y, shape: "circle", radius: 135, charge: 0, duration: 1.05,
          dmg: Math.round(boss.dmg * 1.3), statusOnHit: "chill", vfxOnBoom: "frost_nova",
          playBoom: true, color: "#38bdf8", label: "❄️ ZAMIEĆ PÓŁNOCY", sourceEnemy: boss
        });
        eng.addFloatingText?.(boss.x, boss.y - 120, "❄️ ABSOLUTNE ZERO (2.8s) — DO KOKSOWNIKA!", "#38bdf8", 22, 2.5);
      }
      return true;
    }

    if (id === "ArchWatchmakerKronos") {
      if (pat === 0) {
        // 180-deg Second-Hand Cleave
        const ang = Math.atan2(h.y - boss.y, h.x - boss.x);
        eng.hazardZones?.push({
          shape: "cone", x: boss.x, y: boss.y, angle: ang, halfArc: Math.PI * 0.5, radius: 255,
          charge: 0, duration: 0.95, dmg: Math.round(boss.dmg * 1.4),
          statusOnHit: "shock", vfxOnBoom: "lightning_burst", playBoom: true,
          color: "#fbbf24", label: "🕰️ CIĘCIE SEKUNDNIKA", sourceEnemy: boss
        });
      } else if (pat === 1) {
        // Midnight Scissors (2 crossing lanes with safe pocket; parryable!)
        const ang = Math.atan2(h.y - boss.y, h.x - boss.x);
        for (const off of [-0.36, 0.36]) {
          eng.hazardZones?.push({
            shape: "cone", x: boss.x, y: boss.y, angle: ang + off, halfArc: 0.16, radius: 460,
            charge: 0, duration: 0.95, dmg: Math.round(boss.dmg * 1.25),
            statusOnHit: "shock", vfxOnBoom: "lightning_burst", playBoom: true,
            color: "#fde047", label: "✂️ NOŻYCE PÓŁNOCY", parryableScissors: true, sourceEnemy: boss
          });
        }
      } else if (phase === 3) {
        spawnKronosTimeStop(eng, boss);
      } else {
        // Dual Golden Laser Hands + Gold Coin Meteors
        for (let k = 0; k < 4; k++) {
          const mx = clamp(h.x + (k - 1.5) * 115, 380, 3040);
          const my = clamp(h.y + ((k % 2) * 2 - 1) * 85, 420, 1540);
          eng.hazardZones?.push({
            x: mx, y: my, shape: "circle", radius: 96, charge: 0, duration: 1.05,
            dmg: Math.round(boss.dmg * 1.15), statusOnHit: "shock", vfxOnBoom: "lightning_burst",
            playBoom: true, color: "#fbbf24", label: "🪙 ZŁOTY METEOR", sourceEnemy: boss
          });
        }
      }
      return true;
    }
    return false;
  }

  function update(eng, dt) {
    if (!eng || eng.state !== "running") return;
    const boss = (eng.enemies || []).find((e) => e.rarity === "boss" && e.hp > 0);
    if (!boss || !boss.bossData) return;
    const id = boss.bossData.id;
    if (id !== "PrinceBoruta" && id !== "MarzannaNorth" && id !== "ArchWatchmakerKronos") return;

    const st = ensureBossState(eng);
    const h = eng.hero;
    const phase = getPhase(boss);
    if ((boss.act2Phase || 1) < phase) {
      triggerPhaseTransition(eng, boss, phase);
    }

    // 1. Boruta Tongue Beams (cover raycast OR Perfect Parry -> 2.0s stun +35% vuln!)
    for (let i = st.tongues.length - 1; i >= 0; i--) {
      const t = st.tongues[i];
      if (!t.fired) {
        t.telegraph -= dt;
        if (t.telegraph <= 0) {
          t.fired = true;
          eng.playSound?.("boruta_tongue_lash");
          // Check hero hit along tongue beam
          const dx = h.x - t.x, dy = h.y - t.y;
          const proj = dx * Math.cos(t.angle) + dy * Math.sin(t.angle);
          const perp = Math.abs(-dx * Math.sin(t.angle) + dy * Math.cos(t.angle));
          const blockedByCover = typeof eng.lineIntersectsObstacle === "function" && eng.lineIntersectsObstacle(t.x, t.y, h.x, h.y);
          if (proj > 0 && proj <= t.length && perp <= t.width && !blockedByCover) {
            if ((h.guardActive || 0) > 0) {
              // Perfect Parry counter!
              boss.stunTimer = Math.max(boss.stunTimer || 0, 2.0);
              boss.exposedTimer = Math.max(boss.exposedTimer || 0, 3.0);
              eng.addFloatingText?.(boss.x, boss.y - 115, "🛡️ ODBITY JĘZOR! BORUTA OGŁUSZONY (2.0s, +35% DMG)!", "#facc15", 21, 2.0);
              eng.playSound?.("parry_clang");
            } else {
              eng.damageHero?.(Math.round(boss.dmg * 1.4), "poison", true, false, boss);
            }
          } else if (blockedByCover) {
            boss.stunTimer = Math.max(boss.stunTimer || 0, 1.8);
            boss.exposedTimer = Math.max(boss.exposedTimer || 0, 2.6);
            eng.addFloatingText?.(boss.x, boss.y - 115, "🪵 JĘZOR PRZYKLEJONY DO PNIA! OGŁUSZONY!", "#a3e635", 20, 1.8);
          }
        }
      } else {
        t.active -= dt;
        if (t.active <= 0) st.tongues.splice(i, 1);
      }
    }

    // 2. Boruta Destructible Miasma Bubbles (hitting deals 3% MaxHP feedback to Boruta!)
    for (let i = st.bubbles.length - 1; i >= 0; i--) {
      const b = st.bubbles[i];
      b.timer -= dt;
      // Check player projectile or hero melee hit
      for (const p of eng.projectiles || []) {
        if (p.from !== "enemy" && dist(p.x, p.y, b.x, b.y) <= b.r + (p.radius || p.r || 12)) {
          b.hp -= Math.max(25, p.dmg || 40);
          p.life = 0;
        }
      }
      if (dist(h.x, h.y, b.x, b.y) <= b.r + 58 && (h.attackAnimTimer || 0) > 0) {
        b.hp -= Math.max(40, (eng.getHeroStats?.()?.atk || 40) * 1.4);
      }
      if (b.hp <= 0) {
        const fbDmg = Math.max(15, Math.round(boss.maxHp * 0.03));
        eng.damageEnemy?.(boss, fbDmg, "#22d3ee", true, "poison", "boss_boruta_bubble_pop");
        eng.particles?.push({ kind: "vfx_sheet", vfxKey: "dagger_toxic_plague_sheet", x: b.x, y: b.y, size: 150, life: 0.35, maxLife: 0.35 });
        eng.playSound?.("boruta_bubble_burst");
        eng.addFloatingText?.(b.x, b.y - 36, `💥 -${fbDmg} HP ZWROTNE BORUCIE!`, "#22d3ee", 17, 1.2);
        st.bubbles.splice(i, 1);
        continue;
      }
      if (b.timer <= 0) {
        eng.playSound?.("boruta_bubble_burst");
        eng.clouds?.push({ x: b.x, y: b.y, r: 135, timer: 4.0, maxTimer: 4.0, enemySlowZone: true, slowMul: 0.80, color: "#84cc16", dps: Math.max(8, Math.round(boss.dmg * 0.25)) });
        st.bubbles.splice(i, 1);
      }
    }

    // 3. Boruta Phase 3 Triple Leap
    if (st.tripleLeapQueue > 0) {
      st.tripleLeapCd -= dt;
      if (st.tripleLeapCd <= 0) {
        st.tripleLeapQueue--;
        st.tripleLeapCd = 0.85;
        const p = safePos(eng, h.x, h.y, 48);
        boss.x = p.x;
        boss.y = p.y;
        // Toxic plasma cross on landing
        for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
          eng.hazardZones?.push({
            shape: "cone", x: boss.x, y: boss.y, angle: a, halfArc: 0.20, radius: 240,
            charge: 0, duration: 0.65, dmg: Math.round(boss.dmg * 1.1),
            statusOnHit: "poison", vfxOnBoom: "corpse_boom", playBoom: true,
            color: "#22d3ee", label: "☢️ KRZYŻ PLAZMY", sourceEnemy: boss
          });
        }
      }
    }

    // 4. Marzanna Temp Prisms + Phase 2 Absolute Zero + Phase 3 Trailing Ice Geysers
    for (let i = st.tempPrisms.length - 1; i >= 0; i--) {
      st.tempPrisms[i].timer -= dt;
      if (st.tempPrisms[i].timer <= 0) st.tempPrisms.splice(i, 1);
    }
    if (id === "MarzannaNorth" && phase >= 2) {
      st.blizzardCd -= dt;
      if (st.blizzardCd <= 0 && !st.blizzardCast) {
        st.blizzardCd = 14.0;
        st.blizzardCast = { timer: 2.8, maxTimer: 2.8, bossRef: boss };
        eng.playSound?.("marzanna_blizzard_loop");
        eng.addFloatingText?.(boss.x, boss.y - 120, "❄️ ABSOLUTNE ZERO (2.8s) — SCHOWAJ SIĘ PRZY KOKSOWNIKU!", "#38bdf8", 21, 2.5);
      }
    }
    if (st.blizzardCast) {
      st.blizzardCast.timer -= dt;
      if (st.blizzardCast.timer <= 0) {
        const braziers = eng.act2State?.braziers || [];
        const inWarmth = braziers.some((br) => br.lit && dist(h.x, h.y, br.x, br.y) <= (br.radius || 240));
        eng.particles?.push({ kind: "vfx_sheet", vfxKey: "boss_marzanna_blizzard_sheet", x: boss.x, y: boss.y, size: 520, life: 0.75, maxLife: 0.75 });
        if (!inWarmth) {
          eng.damageHero?.(Math.round(h.maxHp * 0.42), "cold", true, false, boss);
          eng.addFloatingText?.(h.x, h.y - 95, "❄️ ABSOLUTNE ZERO — ZAMROŻONY!", "#38bdf8", 22, 1.8);
        } else {
          eng.addFloatingText?.(h.x, h.y - 95, "🔥 CIEPŁO KOKSOWNIKA OCHRONIŁO CIĘ!", "#fb923c", 20, 1.6);
        }
        st.blizzardCast = null;
      }
    }
    if (id === "MarzannaNorth" && phase === 3) {
      st.geyserTimer -= dt;
      if (st.geyserTimer <= 0) {
        st.geyserTimer = 3.5;
        for (let k = 0; k < 3; k++) {
          eng.hazardZones?.push({
            x: clamp(h.x - (h.vx || 0) * 0.12 * k, 360, 3060),
            y: clamp(h.y - (h.vy || 0) * 0.12 * k, 410, 1550),
            shape: "circle", radius: 78, charge: 0, duration: 0.8 + k * 0.25,
            dmg: Math.round(boss.dmg * 0.95), statusOnHit: "chill", vfxOnBoom: "frost_nova",
            playBoom: true, color: "#7dd3fc", label: "❄️ GEJZER LODU", sourceEnemy: boss
          });
        }
      }
    }

    // 5. Kronos Phase 2 Gear Anchors & Korekta Bilansu Rewind
    if (st.rewindCast) {
      st.rewindCast.timer -= dt;
      let brokenCount = 0;
      for (const g of st.gearAnchors) {
        if (g.broken) { brokenCount++; continue; }
        for (const p of eng.projectiles || []) {
          if (p.from !== "enemy" && dist(p.x, p.y, g.x, g.y) <= g.r + (p.radius || p.r || 12)) {
            g.hp -= Math.max(30, p.dmg || 45);
            p.life = 0;
          }
        }
        if (dist(h.x, h.y, g.x, g.y) <= g.r + 62 && (h.attackAnimTimer || 0) > 0) {
          g.hp -= Math.max(45, (eng.getHeroStats?.()?.atk || 45) * 1.45);
        }
        if (g.hp <= 0) {
          g.broken = true;
          brokenCount++;
          eng.playSound?.("clock_gong");
          eng.spawnBurst?.(g.x, g.y, "#fbbf24", 16);
          eng.addFloatingText?.(g.x, g.y - 40, `⚙️ ZĘBATKA ZNISZCZONA (${brokenCount}/3)!`, "#fde047", 18, 1.3);
        }
      }
      st.rewindCast.brokenCount = brokenCount;
      if (brokenCount >= 3 || st.rewindCast.timer <= 0) {
        const remainingRatio = Math.max(0, (3 - brokenCount) / 3);
        if (remainingRatio <= 0) {
          boss.stunTimer = Math.max(boss.stunTimer || 0, 2.5);
          boss.exposedTimer = Math.max(boss.exposedTimer || 0, 3.0);
          eng.addFloatingText?.(boss.x, boss.y - 120, "⚙️ 0% LECZENIA! KRONOS OGŁUSZONY NA 2.5s!", "#4ade80", 22, 2.2);
        } else {
          const heal = Math.round(boss.maxHp * 0.18 * remainingRatio);
          boss.hp = Math.min(boss.maxHp, boss.hp + heal);
          eng.addFloatingText?.(boss.x, boss.y - 120, `⏳ KOREKTA BILANSU (+${heal} HP)`, "#fbbf24", 20, 1.8);
        }
        st.rewindCast = null;
        st.gearAnchors = [];
      }
    }

    // 6. Kronos Phase 3 CZAS STOP! (10 suspended clockblades -> launch on gong -> 2.2s Exposed)
    if (id === "ArchWatchmakerKronos" && phase === 3) {
      st.timeStopCd -= dt;
      if (st.timeStopCd <= 0 && !st.timeStop) {
        st.timeStopCd = 9.5;
        spawnKronosTimeStop(eng, boss);
      }
    }
    if (st.timeStop) {
      st.timeStop.timer -= dt;
      if (st.timeStop.timer <= 0) {
        eng.playSound?.("kronos_clockblade");
        for (const bl of st.timeStop.blades) {
          eng.projectiles?.push({
            id: eng.nextId++, from: "enemy", isClockblade: true,
            x: bl.x, y: bl.y, vx: Math.cos(bl.angle) * 560, vy: Math.sin(bl.angle) * 560,
            radius: 18, dmg: Math.round(boss.dmg * 1.15), color: "#fbbf24", statusOnHit: "shock",
            life: 1.8, sourceEnemy: boss
          });
        }
        boss.exposedTimer = Math.max(boss.exposedTimer || 0, 2.2);
        eng.addFloatingText?.(boss.x, boss.y - 120, "⚡ KRONOS ODSŁONIĘTY (+40% DMG przez 2.2s)!", "#fde047", 21, 2.0);
        st.timeStop = null;
      }
    }
  }

  function onDoubleDestroyed(eng, doubleEnemy) {
    if (!doubleEnemy?.isMarzannaDouble) return;
    const boss = doubleEnemy.ownerBoss || (eng.enemies || []).find((e) => e.rarity === "boss" && e.bossData?.id === "MarzannaNorth" && e.hp > 0);
    if (boss) {
      boss.stunTimer = Math.max(boss.stunTimer || 0, 1.5);
      boss.exposedTimer = Math.max(boss.exposedTimer || 0, 2.5);
      eng.addFloatingText?.(boss.x, boss.y - 115, "🪞 SOBOWTÓR ROZBITY! MARZANNA OGŁUSZONA (1.5s, +40% DMG)!", "#7dd3fc", 21, 2.0);
    }
  }

  return Object.freeze({
    getPhase,
    ensureBossState,
    resetBossState,
    forcePhase,
    executeSignature,
    update,
    onDoubleDestroyed
  });
});
