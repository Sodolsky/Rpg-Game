/**
 * scripts/modules/horde_devtools.js — Narzędzia Deweloperskie i QA Bridge (v0.9.8).
 * Odpowiada za: bezinwazyjne API diagnostyczne window.__hordeDev (goMap, goHideout, spawnMob, spawnBoss, setBossPhase,
 * equipStyle, equipUnique, triggerEvent, playDialog, godMode, auditVisuals) oraz opcjonalny panel pod ?dev=1.
 * Przyjmuje: instancję HordeApp lub HordeEngine (100% niewidoczny dla zwykłego gracza, godMode nigdy się nie zapisuje).
 * Eksportuje: window.Game.DevTools, window.__hordeDev oraz module.exports w Node/CommonJS.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.DevTools = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  const ACT2_UNIQUE_IDS = Object.freeze([
    "boruta_alchemist_cauldron",
    "boruta_bone_quiver",
    "marzanna_straw_crown",
    "marzanna_jarl_skates",
    "kronos_minute_hand",
    "kronos_eternity_note"
  ]);

  const ALL_BOSS_IDS = Object.freeze([
    "bone_king",
    "abyss_lord",
    "shadow_archon",
    "soul_colossus",
    "ufo_lichwaly",
    "PrinceBoruta",
    "MarzannaNorth",
    "ArchWatchmakerKronos"
  ]);

  function safeWalkPos(eng, x, y, radius = 26) {
    const Act2 = root?.Game?.Act2Biomes || null;
    const biome = eng.getBiome ? eng.getBiome() : null;
    let p = { x, y };
    if (Act2 && biome && Act2.isAct2Biome && Act2.isAct2Biome(biome.id)) {
      p = Act2.constrainToWalkable(biome.id, p.x, p.y, radius);
    }
    if (typeof eng.resolveObstacleCollision === "function") {
      p = eng.resolveObstacleCollision(p.x, p.y, radius, { ignoreCages: true });
    }
    return p;
  }

  function attach(appOrEngine) {
    const isApp = Boolean(appOrEngine && appOrEngine.engine);
    const app = isApp ? appOrEngine : null;
    const eng = isApp ? appOrEngine.engine : appOrEngine;
    if (!eng) return null;

    const consoleErrors = [];
    let fpsSamples = [];
    let lastRafTs = 0;
    let panelEl = null;

    if (typeof root !== "undefined" && typeof root.addEventListener === "function") {
      root.addEventListener("error", (ev) => {
        consoleErrors.push(String(ev?.message || ev?.error || "window.error"));
      });
      root.addEventListener("unhandledrejection", (ev) => {
        consoleErrors.push(String(ev?.reason || "unhandledrejection"));
      });
      if (typeof root.requestAnimationFrame === "function") {
        const tickFps = (ts) => {
          if (lastRafTs > 0) {
            const dt = ts - lastRafTs;
            if (dt > 0 && dt < 500) {
              fpsSamples.push(1000 / dt);
              if (fpsSamples.length > 30) fpsSamples.shift();
            }
          }
          lastRafTs = ts;
          root.requestAnimationFrame(tickFps);
        };
        root.requestAnimationFrame(tickFps);
      }
    }

    const bridge = {
      engine: eng,
      app,

      goMap(tier = 6, opts = {}) {
        const { mods = [], difficulty = "normal", skipIntro = true } = opts || {};
        const t = Math.max(1, Math.round(Number(tier) || 1));
        if (skipIntro && eng.storyProgress) {
          eng.storyProgress.introWatched = true;
          eng.storyProgress.mapTutorialDone = true;
        }
        if (app && typeof app.closeModals === "function") app.closeModals();
        if (app && typeof app.hideMainMenu === "function") app.hideMainMenu();
        if (typeof eng.setDifficulty === "function") eng.setDifficulty(difficulty);
        eng.highestTier = Math.max(eng.highestTier || 1, t);
        eng.mapDeviceTier = t;
        eng.selectedTier = t;
        eng.activeMapMods = Array.isArray(mods) ? mods.slice() : [];
        eng.startMap(t, true);
        if (app && typeof app.updateHud === "function") app.updateHud();
        return { ok: true, tier: eng.tier, biome: eng.getBiome()?.id, mods: eng.activeMapMods };
      },

      goHideout() {
        if (app && typeof app.closeModals === "function") app.closeModals();
        eng.enterHideout(false);
        if (app && typeof app.updateHud === "function") app.updateHud();
        return { ok: true, state: eng.state };
      },

      unlockAllTrophies() {
        eng.bossTrophies = eng.bossTrophies || {};
        for (const id of ALL_BOSS_IDS) {
          eng.bossTrophies[id] = Math.max(1, eng.bossTrophies[id] || 0);
        }
        eng.highestTier = Math.max(eng.highestTier || 1, 9);
        if (app && typeof app.updateHud === "function") app.updateHud();
        return { ok: true, trophies: { ...eng.bossTrophies } };
      },

      spawnMob(mobId, count = 3, rarity = "normal") {
        const spawned = [];
        const n = Math.max(1, Math.min(20, Number(count) || 1));
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * Math.PI * 2;
          const distR = 230 + (i % 3) * 40;
          const p = safeWalkPos(eng, eng.hero.x + Math.cos(ang) * distR, eng.hero.y + Math.sin(ang) * distR, 26);
          const e = eng.spawnEnemy(mobId, rarity, p.x, p.y);
          if (e) spawned.push(e);
        }
        return { ok: spawned.length > 0, count: spawned.length, mobId };
      },

      spawnBiomeRoster() {
        const biome = eng.getBiome();
        const list = (biome && Array.isArray(biome.mobs) && biome.mobs.length) ? biome.mobs : [];
        const out = [];
        list.forEach((mobId, idx) => {
          const ang = (idx / Math.max(1, list.length)) * Math.PI * 2;
          const p = safeWalkPos(eng, eng.hero.x + Math.cos(ang) * 280, eng.hero.y + Math.sin(ang) * 240, 26);
          const e = eng.spawnEnemy(mobId, idx === list.length - 1 ? "magic" : "normal", p.x, p.y);
          if (e) out.push({ id: mobId, x: Math.round(e.x), y: Math.round(e.y) });
        });
        return { ok: out.length > 0, biome: biome?.id, spawned: out };
      },

      spawnBoss(phase = 1) {
        let boss = (eng.enemies || []).find((e) => e.rarity === "boss" && e.hp > 0);
        if (!boss) {
          eng.spawnMapBoss();
          boss = (eng.enemies || []).find((e) => e.rarity === "boss" && e.hp > 0);
        }
        if (boss && phase > 1) this.setBossPhase(phase);
        return { ok: Boolean(boss), bossId: boss?.bossData?.id || null, phase: boss?.act2Phase || phase };
      },

      setBossPhase(phase = 2) {
        const boss = (eng.enemies || []).find((e) => e.rarity === "boss" && e.hp > 0);
        if (!boss) return { ok: false, reason: "Brak aktywnego Bossa na arenie." };
        const ph = Math.max(1, Math.min(3, Math.round(Number(phase) || 1)));
        const hpFrac = ph === 1 ? 0.92 : (ph === 2 ? 0.56 : 0.24);
        boss.hp = Math.max(1, Math.round(boss.maxHp * hpFrac));
        boss.bossSigTimer = 0.05;
        if (root?.Game?.Act2Bosses && typeof root.Game.Act2Bosses.forcePhase === "function") {
          root.Game.Act2Bosses.forcePhase(eng, boss, ph);
        } else if (typeof eng.triggerBossSignatureAttack === "function") {
          eng.triggerBossSignatureAttack(boss);
        }
        return { ok: true, bossId: boss.bossData?.id, phase: ph, hp: boss.hp, maxHp: boss.maxHp };
      },

      triggerEvent(eventId) {
        if (eventId === "tide" || eventId === "whiteout" || eventId === "gong") {
          const st = eng.act2State;
          if (!st) return { ok: false, reason: "Brak stanu Aktu II na tej mapie." };
          if (eventId === "tide") { st.tideTimer = 0.01; st.tideActive = 5.0; }
          if (eventId === "whiteout") { st.whiteoutTimer = 0.01; st.whiteoutActive = 6.0; }
          if (eventId === "gong") { st.gongTimer = 0.01; }
          return { ok: true, eventId };
        }
        if (typeof eng.spawnPhysicalMapEvent === "function") {
          eng.spawnPhysicalMapEvent(eventId);
          return { ok: true, eventId };
        }
        return { ok: false, reason: "Nie znaleziono spawnPhysicalMapEvent." };
      },

      equipStyle(weaponClass, keystoneId) {
        const Items = root?.Game?.Items || null;
        const Tree = root?.Game?.SkillTree || null;
        const cls = weaponClass || "sword";
        // Ensure hero holds a weapon of requested class
        if (Items && typeof Items.generateItem === "function") {
          const w = Items.generateItem(Math.max(6, eng.tier || 6), "weapon", true, true, eng.rng, {
            forcedWeaponClass: cls,
            itemLevel: Math.max(30, (eng.level || 1) + 5)
          });
          if (w) {
            w.weaponClass = cls;
            w.isStaff = cls === "staff";
            eng.equipment.weapon = w;
            if ((cls === "warhammer" || cls === "staff" || cls === "daggers") && eng.equipment.shield && typeof eng.canEquipOffhand === "function") {
              if (!eng.canEquipOffhand(eng.equipment.shield, w).ok) eng.equipment.shield = null;
            }
          }
        }
        eng.level = Math.max(eng.level || 1, 35);
        eng.skillPoints = Math.max(eng.skillPoints || 0, 28);
        if (Tree) {
          Tree.respecAll(eng, { free: true, skipSave: true });
          eng.skillPoints = Math.max(eng.skillPoints || 0, 28);
          if (keystoneId) {
            const res = Tree.allocatePathTo(eng, keystoneId);
            if (app && typeof app.updateHud === "function") app.updateHud();
            return { ok: Boolean(res?.ok), weaponClass: cls, keystoneId, res };
          }
        }
        if (app && typeof app.updateHud === "function") app.updateHud();
        return { ok: true, weaponClass: cls, keystoneId: null };
      },

      equipUnique(uniqueId) {
        const Items = root?.Game?.Items || null;
        if (!Items || typeof Items.generateUniqueItemById !== "function") {
          return { ok: false, reason: "Brak Items.generateUniqueItemById." };
        }
        const item = Items.generateUniqueItemById(uniqueId, Math.max(6, eng.tier || 6), eng.rng);
        if (!item) return { ok: false, reason: `Nieznany unikat: ${uniqueId}` };
        eng.backpack.push(item);
        const ok = typeof eng.equipItemById === "function" ? eng.equipItemById(item.id) : false;
        if (app && typeof app.updateHud === "function") app.updateHud();
        return { ok: true, equipped: ok, uniqueId, slot: item.slot, name: item.name };
      },

      giveAct2Uniques() {
        const Items = root?.Game?.Items || null;
        if (!Items || typeof Items.generateUniqueItemById !== "function") return { ok: false, added: [] };
        const added = [];
        for (const uid of ACT2_UNIQUE_IDS) {
          const it = Items.generateUniqueItemById(uid, Math.max(6, eng.tier || 6), eng.rng);
          if (it) {
            eng.backpack.push(it);
            if (typeof eng.markUniqueDiscovered === "function") eng.markUniqueDiscovered(it);
            added.push(uid);
          }
        }
        if (app && typeof app.updateHud === "function") app.updateHud();
        return { ok: added.length > 0, added };
      },

      playDialog(dialogId) {
        if (app && typeof app.playDialog === "function") {
          const ok = app.playDialog(dialogId, { force: true });
          return { ok: Boolean(ok), dialogId };
        }
        const StoryUI = root?.Game?.StoryUI || null;
        if (StoryUI && app && typeof StoryUI.openDialog === "function") {
          const ok = StoryUI.openDialog(app, dialogId, { force: true });
          return { ok: Boolean(ok), dialogId };
        }
        return { ok: false, reason: "Brak HordeApp.playDialog." };
      },

      godMode(enabled = true) {
        eng._devGodMode = Boolean(enabled);
        if (eng._devGodMode && eng.hero) {
          eng.hero.hp = eng.hero.maxHp;
          eng.hero.mana = eng.hero.maxMana;
        }
        return { ok: true, godMode: eng._devGodMode };
      },

      fullMana() {
        if (eng.hero) eng.hero.mana = eng.hero.maxMana;
        if (app && typeof app.updateHud === "function") app.updateHud();
        return { ok: true, mana: eng.hero?.mana };
      },

      grantSkillPoints(n = 15) {
        const add = Math.max(1, Math.round(Number(n) || 1));
        eng.skillPoints = (eng.skillPoints || 0) + add;
        if (app && typeof app.updateHud === "function") app.updateHud();
        return { ok: true, skillPoints: eng.skillPoints };
      },

      triggerLevelUpFx() {
        eng.levelUpFx = { timer: 1.75, maxTimer: 1.75, x: eng.hero.x, y: eng.hero.y, level: eng.level };
        eng.levelUpFlashTimer = 0.06;
        if (typeof eng.playSound === "function") eng.playSound("levelup");
        return { ok: true };
      },

      spawnLegendaryDrop() {
        const Items = root?.Game?.Items || null;
        const pos = safeWalkPos(eng, eng.hero.x + 120, eng.hero.y, 20);
        const it = Items ? Items.generateItem(Math.max(6, eng.tier || 6), null, true, true, eng.rng, { forcedRarityKey: "legendary" }) : null;
        if (it) {
          eng.lootDrops.push({
            id: eng.nextId++, kind: "item", rarityKey: "legendary", item: it, icon: it.icon,
            x: pos.x, y: pos.y, vy: -220, z: 0, label: `★ ${it.name}`, color: "#f97316", beamHeight: 260, age: 0
          });
          eng.bolts.push({
            x1: pos.x, y1: pos.y - 460, x2: pos.x, y2: pos.y,
            color: "#fbbf24", life: 0.72, maxLife: 0.72, isSkyStrike: true
          });
          if (typeof eng.playLootDrop === "function") eng.playLootDrop("legendary");
        }
        return { ok: Boolean(it), item: it?.name || null };
      },

      auditVisuals() {
        const renderer = app?.renderer || null;
        const brokenImages = [];
        let totalImages = 0;
        let loadedImages = 0;
        if (renderer && renderer.images && typeof renderer.images.forEach === "function") {
          renderer.images.forEach((img, src) => {
            totalImages++;
            if (img && img.complete && img.naturalWidth > 0) loadedImages++;
            else brokenImages.push({ src, complete: Boolean(img?.complete), naturalWidth: img?.naturalWidth || 0 });
          });
        }
        const avgFps = fpsSamples.length ? Math.round(fpsSamples.reduce((a, b) => a + b, 0) / fpsSamples.length) : null;
        const boss = (eng.enemies || []).find((e) => e.rarity === "boss" && e.hp > 0);
        return {
          version: eng.version || root?.HordeGame?.GAME_VERSION || "v0.9.8",
          state: eng.state,
          tier: eng.tier,
          biome: eng.getBiome ? eng.getBiome()?.id : null,
          fps: avgFps,
          images: { total: totalImages, loaded: loadedImages, brokenCount: brokenImages.length, broken: brokenImages.slice(0, 20) },
          entities: {
            enemies: (eng.enemies || []).length,
            boss: boss ? { id: boss.bossData?.id, hp: Math.round(boss.hp), maxHp: Math.round(boss.maxHp), phase: boss.act2Phase || 1 } : null,
            clones: (eng.shadowClones || []).length,
            turrets: (eng.hero?.ballistaTurrets || eng.ballistaTurrets || []).length,
            tetherBlades: (eng.hero?.tetherBlades || eng.tetherBlades || []).length,
            orbitalHammers: (eng.hero?.orbitalHammers || eng.orbitalHammers || []).length,
            singularities: (eng.hero?.blackHoles || eng.blackHoles || []).length
          },
          consoleErrorCount: consoleErrors.length,
          consoleErrors: consoleErrors.slice(-10)
        };
      },

      togglePanel() {
        if (typeof document === "undefined") return false;
        if (panelEl) {
          panelEl.remove();
          panelEl = null;
          return false;
        }
        panelEl = document.createElement("div");
        panelEl.id = "horde-dev-panel";
        panelEl.style.cssText = "position:fixed;right:10px;bottom:10px;z-index:99999;background:rgba(12,15,24,0.92);border:1px solid #f59e0b;border-radius:8px;padding:8px 10px;color:#f8fafc;font:12px/1.4 monospace;display:flex;flex-wrap:wrap;gap:4px;max-width:340px;";
        const btns = [
          ["Mapa 6", () => this.goMap(6)],
          ["Mapa 7", () => this.goMap(7)],
          ["Mapa 8", () => this.goMap(8)],
          ["Kryjówka", () => this.goHideout()],
          ["Boss P1", () => this.spawnBoss(1)],
          ["Boss P2", () => this.setBossPhase(2)],
          ["Boss P3", () => this.setBossPhase(3)],
          ["God ON", () => this.godMode(true)],
          ["8 Trofeów", () => this.unlockAllTrophies()],
          ["×", () => this.togglePanel()]
        ];
        btns.forEach(([lbl, fn]) => {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = lbl;
          b.style.cssText = "background:#1e293b;color:#fde68a;border:1px solid #475569;border-radius:4px;padding:3px 6px;cursor:pointer;font:11px monospace;";
          b.addEventListener("click", fn);
          panelEl.appendChild(b);
        });
        document.body.appendChild(panelEl);
        return true;
      }
    };

    if (root) {
      root.__hordeDev = bridge;
      root.HordeDevTools = bridge;
      try {
        if (root.location && typeof root.location.search === "string" && /[?&]dev=1\b/.test(root.location.search)) {
          bridge.togglePanel();
        }
      } catch (_) {}
    }
    return bridge;
  }

  return Object.freeze({
    attach,
    ACT2_UNIQUE_IDS,
    ALL_BOSS_IDS
  });
});
