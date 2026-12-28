/* Moduł Renderera Canvas 2.5D 60 FPS (Horda Podziemi — Warstwa Prezentacji ROLI B).
 * Odpowiada za: rysowanie Kryjówki, Areny, kamery, bohatera, mobów/Bossów, VFX, telegrafów, łupów, Minimapy i wskaźników krawędziowych (ZERO ctx.shadowBlur/filter).
 * Przyjmuje: instancję canvas oraz stan HordeEngine tylko do odczytu (nigdy nie mutuje logiki gry) + stałe/dane z Game.Config, Game.Data i Game.Math.
 * Eksportuje: window.Game.Renderer ({ HordeRenderer, getIconLib, stripEmojiPrefix, drawRoundedRect, _collectHeroStatusBadges, _drawHeroStatusBadgesOnCtx }) oraz module.exports w Node.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.Renderer = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const Config = (root && root.Game && root.Game.Config)
    || (typeof require === "function" ? require("./horde_config.js") : null);
  const Data = (root && root.Game && root.Game.Data)
    || (typeof require === "function" ? require("./horde_data.js") : null);
  const MathUtil = (root && root.Game && root.Game.Math)
    || (typeof require === "function" ? require("./horde_math.js") : null);
  const HordeAim = (root && root.Game && root.Game.Aim)
    || (typeof require === "function" ? require("./horde_aim.js") : null);
  const HordeSpellEntities = (root && root.Game && root.Game.SpellEntities)
    || (typeof require === "function" ? require("./horde_spell_entities.js") : null);
  const HordePredatorAI = (root && root.Game && root.Game.PredatorAI)
    || (typeof require === "function" ? require("./horde_predator_ai.js") : null);
  const HordeAct2Biomes = (root && root.Game && root.Game.Act2Biomes)
    || (typeof require === "function" ? require("./horde_act2_biomes.js") : null);
  const getAct2Biomes = () => (root && root.Game && root.Game.Act2Biomes) || HordeAct2Biomes;

  const {
    CANVAS_W, CANVAS_H, CAMERA_ZOOM, WORLD_W, WORLD_H, FLOOR_MIN_Y,
    HERO_START_X, HERO_START_Y, ARENA_BOX,
    HIDEOUT_PORTAL_POS, HIDEOUT_STATION_POS, HIDEOUT_TORCH_POS, HIDEOUT_TROPHY_MOUNTS,
    ContentCatalog
  } = Config;

  const {
    BIOMES, ENEMIES, EXPANSION_ENEMIES, SPELLS, RUNES
  } = Data;

  const {
    clamp, dist, hexToRgba, getHeroWeaponAnchorOffset, raycastObstacles
  } = MathUtil;

  // =========================================================================
  // FULLSCREEN 1280x720 2.5D CANVAS RENDERER (ROLA B — Visuals & Game Feel)
  // =========================================================================
  function getIconLib() {
    return root && root.IconLibrary ? root.IconLibrary : null;
  }

  function stripEmojiPrefix(text) {
    return String(text || "").replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]+\s*/u, "");
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function _collectHeroStatusBadges(h) {
    if (!h) return [];
    const badges = [];
    if ((h.bleedTimer || 0) > 0) badges.push({ key: "bleed", icon: "🩸", sec: h.bleedTimer, col: "#fb7185" });
    if ((h.burnTimer || 0) > 0) badges.push({ key: "burn", icon: "🔥", sec: h.burnTimer, col: "#fb923c" });
    if ((h.poisonTimer || 0) > 0) badges.push({ key: "poison", icon: "☣️", sec: h.poisonTimer, col: "#4ade80" });
    if ((h.chillTimer || 0) > 0) badges.push({ key: "chill", icon: "❄️", sec: h.chillTimer, col: "#38bdf8" });
    if ((h.shockTimer || 0) > 0) badges.push({ key: "shock", icon: "⚡", sec: h.shockTimer, col: "#facc15" });
    if ((h.sunderTimer || 0) > 0) badges.push({ key: "sunder", icon: "🛡️", sec: h.sunderTimer, col: "#f59e0b" });
    if ((h.thcBuffTimer || 0) > 0) badges.push({ key: "thc", icon: "🌿", sec: h.thcBuffTimer, col: "#4ade80" });
    if ((h.counterBuff || 0) > 0) badges.push({ key: "counter", icon: "⚔️", sec: h.counterBuff, col: "#fde047" });
    return badges;
  }

  function _drawHeroStatusBadgesOnCtx(ctx, h, hpBarY) {
    if (!ctx || typeof ctx.fillText !== "function") return;
    const badges = _collectHeroStatusBadges(h);
    if (badges.length === 0) return;
    const pillW = 46;
    const pillH = 16;
    const gap = 4;
    const totalW = badges.length * pillW + (badges.length - 1) * gap;
    const startX = h.x - totalW / 2;
    const badgeY = hpBarY - 21;

    ctx.save();
    ctx.font = "bold 10px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < badges.length; i++) {
      const b = badges[i];
      const px = startX + i * (pillW + gap);
      drawRoundedRect(ctx, px, badgeY, pillW, pillH, 4);
      ctx.fillStyle = "rgba(10, 8, 20, 0.88)";
      ctx.fill();
      ctx.strokeStyle = b.col;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = b.col;
      ctx.fillText(`${b.icon} ${b.sec.toFixed(1)}s`, px + pillW / 2, badgeY + pillH / 2 + 0.5);
    }
    ctx.restore();
  }

  class HordeRenderer {
    constructor(canvas, engine) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.engine = engine;
      this.images = new Map();

      // Purely visual renderer-side caches (never mutate HordeEngine!)
      this._projTrails = new WeakMap();
      this._enemyHpTrail = new WeakMap();
      this._heroHpTrail = engine.hero.hp;
      this._lastHeroHp = engine.hero.hp;
      this._bossHpTrail = 0;
      this._bossTrailId = null;
      this._damageFlash = 0;
      this._lastPerf = typeof performance !== "undefined" ? performance.now() : 0;
      this._embers = this._initAmbientMotes();
      this.camX = 0;
      this.camY = 0;
      this._camInited = false;
      this._floorPatternCache = new Map();

      this.preload();
      this.snapCamera();
    }

    snapCamera() {
      const eng = this.engine;
      const viewW = CANVAS_W / CAMERA_ZOOM;
      const viewH = CANVAS_H / CAMERA_ZOOM;
      const maxX = Math.max(0, WORLD_W - viewW);
      const maxY = Math.max(0, WORLD_H - viewH);
      this.camX = clamp(eng.hero.x - viewW * 0.5, 0, maxX);
      this.camY = clamp(eng.hero.y - viewH * 0.5, 0, maxY);
      this._camInited = true;
      eng.cameraX = this.camX;
      eng.cameraY = this.camY;
    }

    _initAmbientMotes() {
      const arr = [];
      for (let i = 0; i < 28; i++) {
        arr.push({
          x: Math.random() * CANVAS_W,
          y: Math.random() * CANVAS_H,
          r: 1.3 + Math.random() * 2.4,
          vx: -10 + Math.random() * 20,
          vy: -14 - Math.random() * 24,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.22 + Math.random() * 0.45
        });
      }
      return arr;
    }

    _biomeAmbientColor(biomeId) {
      switch (biomeId) {
        case "burning_abyss": return "#fb923c";
        case "forge_of_souls": return "#facc15";
        case "shadow_cathedral": return "#c084fc";
        case "ufo_orbit": return "#38bdf8";
        default: return "#a78bfa";
      }
    }

    getImg(src) {
      if (!src) return null;
      if (this.images.has(src)) return this.images.get(src);
      const img = new Image();
      img.src = src;
      this.images.set(src, img);
      return img;
    }

    preload() {
      [
        "img/player/prototype/hero-combat-sheet.png",
        "img/player/prototype/hero-offensive-magic-sheet.png",
        "img/player/prototype/hero-utility-sheet.png",
        "img/player/prototype/hero-reactions-sheet.png",
        "img/player/prototype/hero-weapons-sheet.png",
        "img/player/prototype/hero-walk-weapons-sheet.png",
        "img/player/prototype/hero-run-side-sheet.png",
        "img/player/prototype/hero-run-se-sheet.png",
        "img/player/prototype/hero-run-ne-sheet.png",
        "img/vfx/spell_vfx_1.png",
        "img/vfx/spell_vfx_2.png",
        "img/vfx/v3/portal_vortex_sheet.png",
        "img/projectiles/arrow01.png",
        "img/backgrounds/v2/arena_5_orbit.png",
        "img/backgrounds/v2/hideout_main.png",
        "img/props/stash_chest.png",
        "img/props/ignis_forge.png",
        "img/props/vendor_cart.png",
        "img/props/training_dummy.png",
        "img/props/contract_board.png",
        "img/props/weapon_rack.png",
        "img/props/explosive_barrel.png",
        "img/props/stone_pillar.png",
        "img/props/haste_crystal.png",
        "img/props/treasure_goblin.png",
        "img/props/storm_obelisk.png",
        "img/props/twin_shrine.png",
        "img/enemies/sheets/boss_skeleton_king_idle_sheet.png",
        "img/enemies/sheets/boss_skeleton_king_attack_sheet.png",
        "img/enemies/sheets/boss_magma_colossus_idle_sheet.png",
        "img/enemies/sheets/boss_magma_colossus_attack_sheet.png",
        "img/enemies/sheets/boss_shadow_gargoyle_idle_sheet.png",
        "img/enemies/sheets/boss_shadow_gargoyle_attack_sheet.png",
        "img/enemies/sheets/boss_ignis_idle_sheet.png",
        "img/enemies/sheets/boss_ignis_attack_sheet.png",
        "img/enemies/sheets/boss_ignis_special_sheet.png"
      ].forEach((s) => this.getImg(s));
      const warmDecode = (src) => {
        const im = this.getImg(src);
        if (im && typeof im.decode === "function") im.decode().catch(() => {});
        return im;
      };
      BIOMES.forEach((b) => {
        this.getImg(b.bg);
        warmDecode(b.boss.idle);
        warmDecode(b.boss.attack);
        warmDecode(b.boss.hurt);
        if (b.boss.idleSheet) warmDecode(b.boss.idleSheet);
        if (b.boss.attackSheet) warmDecode(b.boss.attackSheet);
        if (b.boss.specialSheet) warmDecode(b.boss.specialSheet);
      });
      Object.keys(ENEMIES).forEach((k) => {
        ["idle", "attack", "hurt", "death", "special"].forEach((st) => this.getImg(`img/enemies/animated/${k}_${st}.png`));
      });
      Object.values(EXPANSION_ENEMIES || {}).forEach((ex) => {
        const sp = ex && ex.sprites;
        if (!sp) return;
        ["sheet", "idle", "walk", "attack", "special", "hurt", "death"].forEach((st) => {
          if (sp[st]) this.getImg(sp[st]);
        });
      });
      // v0.5.5 Multi-Frame Assets (Hero 6f, Living Hideout Props, Combat VFX Sheets & Sculpted UI)
      // TODO(NANO_BANANA_SWAP): Paths come from ContentCatalog.V055_ASSETS — swapping any PNG on disk updates visuals automatically with 0 code edits!
      const v055 = ContentCatalog && ContentCatalog.V055_ASSETS;
      if (v055) {
        if (v055.hero && v055.hero.run6f) this.getImg(v055.hero.run6f.src);
        for (const group of [v055.props, v055.vfx, v055.ui]) {
          if (!group) continue;
          Object.values(group).forEach((entry) => {
            if (entry && entry.src) warmDecode(entry.src);
          });
        }
      }
      const v070 = ContentCatalog && ContentCatalog.V070_ASSETS;
      if (v070) {
        for (const group of Object.values(v070)) {
          if (!group || typeof group !== "object") continue;
          Object.values(group).forEach((entry) => {
            if (!entry) return;
            const src = (!entry.needsNanoBanana && entry.targetSrc) ? entry.targetSrc : entry.fallbackSrc;
            if (src) warmDecode(src);
          });
        }
      }
      // Akt II: pre-dekoduj modułowe klocki PNG (ready: true), bossów Aktu II oraz warianty alt przeszkód
      const act2Pre = getAct2Biomes();
      if (act2Pre) {
        const kitMap = act2Pre.ACT2_MODULAR_KIT || {};
        for (const kit of Object.values(kitMap)) {
          if (!kit) continue;
          for (const entry of Object.values(kit)) {
            if (entry && entry.ready && entry.src) warmDecode(entry.src);
          }
        }
        (act2Pre.ACT2_BIOMES || []).forEach((b) => {
          if (b.bg) this.getImg(b.bg);
          if (b.boss) {
            if (b.boss.idleSheet) warmDecode(b.boss.idleSheet);
            if (b.boss.attackSheet) warmDecode(b.boss.attackSheet);
            if (b.boss.specialSheet) warmDecode(b.boss.specialSheet);
          }
        });
      }
      [
        "img/props/v3/obstacle_mire_alt.png",
        "img/props/v3/obstacle_frost_alt.png",
        "img/props/v3/obstacle_chancery_alt.png"
      ].forEach((s) => warmDecode(s));
      this.getImg("img/icons/ui/coins.png");
      Object.values(SPELLS).forEach((s) => this.getImg(s.icon));
      Object.values(RUNES).forEach((r) => this.getImg(r.icon));
    }

    getV070SheetMeta(group, key) {
      const entry = ContentCatalog?.V070_ASSETS?.[group]?.[key];
      if (!entry) return null;
      const useTarget = !entry.needsNanoBanana && Boolean(entry.targetSrc);
      return {
        src: useTarget ? entry.targetSrc : entry.fallbackSrc,
        cols: useTarget ? (entry.cols || 1) : (entry.fallbackCols || 1),
        rows: useTarget ? (entry.rows || 1) : (entry.fallbackRows || 1),
        fps: entry.fps || 10,
        isFallback: !useTarget
      };
    }

    drawV070Sheet(ctx, group, key, frameIdx, x, y, drawW, drawH, opts = {}) {
      const meta = this.getV070SheetMeta(group, key);
      if (!meta) return false;
      const row = meta.isFallback ? Math.min(opts.row || 0, Math.max(0, (meta.rows || 1) - 1)) : (opts.row || 0);
      return this.drawV055Sheet(ctx, meta, frameIdx, x, y, drawW, drawH, { ...opts, row });
    }

    // v0.5.5 Drop-in Multi-Frame PNG Sheet Renderer (Zero Geometry, 60 FPS, 0 shadowBlur!)
    drawV055Sheet(ctx, meta, frameIdx, x, y, drawW, drawH, opts = {}) {
      if (!meta || !meta.src) return false;
      const img = this.getImg(meta.src);
      if (!img || !img.complete || img.naturalWidth <= 0) return false;
      const cols = Math.max(1, meta.cols || 1);
      const rows = Math.max(1, meta.rows || 1);
      const col = ((Math.floor(frameIdx) % cols) + cols) % cols;
      const row = clamp(opts.row || 0, 0, rows - 1);
      const fw = img.naturalWidth / cols;
      const fh = img.naturalHeight / rows;
      const anchorY = opts.anchorY !== undefined ? opts.anchorY : 0.5;
      ctx.save();
      if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
      if (opts.additive) ctx.globalCompositeOperation = "lighter";
      ctx.translate(x, y);
      if (opts.rotation) ctx.rotate(opts.rotation);
      if (opts.flipX) ctx.scale(-1, 1);
      ctx.imageSmoothingEnabled = opts.smooth === true;
      ctx.drawImage(img, col * fw, row * fh, fw, fh, -drawW / 2, -drawH * anchorY, drawW, drawH);
      ctx.restore();
      return true;
    }

    // Fast GPU-friendly pixel-art VFX sprite drawer (4 cols x 5 rows of 128x128 in spell_vfx_1/2.png)
    drawVfxSprite(ctx, sheetIdx, row, col, x, y, drawSize, rotation = 0, alpha = 1, additive = false) {
      const src = sheetIdx === 2 ? "img/vfx/spell_vfx_2.png" : "img/vfx/spell_vfx_1.png";
      const img = this.getImg(src);
      if (!img || !img.complete || img.naturalWidth <= 0) return false;
      const cellW = img.naturalWidth / 4;
      const cellH = img.naturalHeight / 5;
      const sx = ((col % 4) + 4) % 4 * cellW;
      const sy = clamp(row, 0, 4) * cellH;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (additive) ctx.globalCompositeOperation = "lighter";
      ctx.translate(x, y);
      if (rotation) ctx.rotate(rotation);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, sx, sy, cellW, cellH, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
      return true;
    }

    render() {
      const ctx = this.ctx;
      const eng = this.engine;
      const biome = eng.getBiome();

      const now = typeof performance !== "undefined" ? performance.now() : this._lastPerf + 16;
      const vdt = clamp((now - this._lastPerf) / 1000, 0.001, 0.05);
      this._lastPerf = now;

      // v0.5.0 Dedicated 16:9 2.5D Interactive Hideout Sanctuary Renderer!
      if (eng.state === "hideout" || (eng.state === "paused" && eng.inHideout)) {
        this.renderHideout(ctx, eng, eng.state === "paused" ? 0 : vdt);
        return;
      }

      // Track hero damage flash & smooth HP trail
      if (eng.hero.hp < this._lastHeroHp - 0.5) {
        const dropPct = (this._lastHeroHp - eng.hero.hp) / Math.max(1, eng.hero.maxHp);
        this._damageFlash = Math.min(1, this._damageFlash + clamp(dropPct * 3.2, 0.25, 0.85));
      }
      this._lastHeroHp = eng.hero.hp;
      if (this._heroHpTrail < eng.hero.hp) {
        this._heroHpTrail = eng.hero.hp;
      } else {
        this._heroHpTrail += (eng.hero.hp - this._heroHpTrail) * Math.min(1, vdt * 5.2);
      }
      if (this._damageFlash > 0) this._damageFlash = Math.max(0, this._damageFlash - vdt * 2.8);

      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // Smooth follow-camera tracking hero across the 3420x1860 arena (clamped to world bounds)
      const viewW = CANVAS_W / CAMERA_ZOOM;
      const viewH = CANVAS_H / CAMERA_ZOOM;
      const maxCamX = Math.max(0, WORLD_W - viewW);
      const maxCamY = Math.max(0, WORLD_H - viewH);
      const targetCamX = clamp(eng.hero.x - viewW * 0.5, 0, maxCamX);
      const targetCamY = clamp(eng.hero.y - viewH * 0.5, 0, maxCamY);
      if (!this._camInited || Math.hypot(targetCamX - this.camX, targetCamY - this.camY) > 480) {
        this.camX = targetCamX;
        this.camY = targetCamY;
        this._camInited = true;
      } else {
        const camAlpha = 1 - Math.exp(-vdt * 7.5);
        this.camX = clamp(this.camX + (targetCamX - this.camX) * camAlpha, 0, maxCamX);
        this.camY = clamp(this.camY + (targetCamY - this.camY) * camAlpha, 0, maxCamY);
      }
      eng.cameraX = this.camX;
      eng.cameraY = this.camY;

      const inView = (x, y, pad = 220) => (
        x >= this.camX - pad &&
        x <= this.camX + viewW + pad &&
        y >= this.camY - pad &&
        y <= this.camY + viewH + pad
      );

      if (eng.shakeTimer > 0) {
        const m = eng.shakeMag * clamp(eng.shakeTimer / 0.35, 0.2, 1.3);
        ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
      }

      // 1. World-space 2.5D Arena (3420x1860 3-layer background + frustum-culled entities)
      ctx.save();
      ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM);
      ctx.translate(-this.camX, -this.camY);

      const act2Mod = getAct2Biomes();
      if (act2Mod && eng.act2State) {
        act2Mod.drawFloorTopology(this, ctx, eng, eng.time);
      } else {
        this.drawBg(ctx, biome);
      }

      this.drawMapModVisuals(ctx, eng, eng.time);
      this.drawSpawnRifts(ctx, eng.spawnRifts || [], eng.time);
      if (eng.breach) this.drawBreachFloor(ctx, eng.breach, eng.time);
      if (eng.activeMapEvent) this.drawPhysicalMapEventFloor(ctx, eng.activeMapEvent, eng.time);

      // Cursed Ground Runic Seals & Gravitational Singularity Vortexes (frustum-culled!)
      const visibleCursed = (eng.cursedZones || []).filter((z) => inView(z.x, z.y, (z.radius || 145) * 1.4 + 80));
      this.drawCursedZones(ctx, visibleCursed, eng.time);
      const visibleVortexes = (eng.gravityVortexes || []).filter((v) => inView(v.x, v.y, (v.radius || 170) * 1.4 + 80));
      this.drawGravityVortexes(ctx, visibleVortexes, eng.time);
      if (HordeSpellEntities) HordeSpellEntities.drawFloor(this, ctx, eng, eng.time);

      // Bubbling toxic poison clouds (frustum-culled!)
      const visibleClouds = (eng.poisonClouds || []).filter((c) => inView(c.x, c.y, (c.radius || 120) * 1.4 + 100));
      this.drawPoisonClouds(ctx, visibleClouds, eng.time);

      for (const hz of eng.hazardZones) {
        if (inView(hz.x, hz.y, Math.max(hz.radius || 140, hz.length || 0) * 1.5 + 140)) this.drawHazard(ctx, hz, eng.time);
      }
      this.drawCommanderAuras(ctx, eng, eng.time);
      this.drawJarvanCagesFloor(ctx, eng, eng.time);
      this.drawSkyMeteorWarnings(ctx, eng.skyMeteors, eng.time);
      this.drawEnemyTelegraphs(ctx, eng, eng.time);
      if (HordePredatorAI) HordePredatorAI.drawFloorEffects(this, ctx, eng, eng.time);
      if (HordePredatorAI) HordePredatorAI.drawAfterimages(this, ctx, eng, eng.time);

      const list = [];
      for (const c of eng.corpses) if (inView(c.x, c.y, 160)) list.push({ kind: "corpse", y: c.y, d: c });
      for (const pr of (eng.arenaProps || [])) if (pr.active && inView(pr.x, pr.y, 190)) list.push({ kind: "prop", y: pr.y, d: pr });
      for (const cage of (eng.activeCages || [])) {
        if (!cage || cage.phase !== "active") continue;
        for (const seg of (cage.segments || [])) {
          if (seg && seg.active && seg.hitsLeft > 0 && inView(seg.x, seg.y, 150)) list.push({ kind: "cage_seg", y: seg.y, d: { cage, seg } });
        }
      }
      for (const e of eng.enemies) if (inView(e.x, e.y, Math.max(180, (e.size || 110) * 1.15))) list.push({ kind: "enemy", y: e.y, d: e });
      for (const l of eng.lootDrops) if (inView(l.x, l.y, 150)) list.push({ kind: "loot", y: l.y, d: l });
      if (eng.exitPortal && inView(eng.exitPortal.x, eng.exitPortal.y, 280)) {
        list.push({ kind: "exit_portal", y: eng.exitPortal.y, d: eng.exitPortal });
      }
      list.push({ kind: "hero", y: eng.hero.y, d: eng.hero });
      list.sort((a, b) => a.y - b.y);

      for (const r of list) {
        if (r.kind === "corpse") this.drawCorpse(ctx, r.d);
        else if (r.kind === "prop") this.drawArenaProp(ctx, r.d, eng.time);
        else if (r.kind === "cage_seg") this.drawCageSegment(ctx, r.d.cage, r.d.seg, eng.time);
        else if (r.kind === "hero") this.drawHero(ctx, r.d, eng.time);
        else if (r.kind === "enemy") this.drawEnemy(ctx, r.d, eng.time, eng.hero.focusEnemyId, vdt, eng.hero);
        else if (r.kind === "loot") this.drawLoot(ctx, r.d, eng.time);
        else if (r.kind === "exit_portal") this.drawExitPortal(ctx, r.d, eng.time, eng);
      }

      if (act2Mod && eng.act2State) {
        act2Mod.drawForegroundProps(this, ctx, eng, eng.time);
      }
      this.drawTotems(ctx, eng, eng.time);
      this.drawShadowClones(ctx, eng, eng.time);
      if (HordeSpellEntities) HordeSpellEntities.drawForeground(this, ctx, eng, eng.time);
      this.drawOrbitals(ctx, eng, eng.time);
      this.drawBeams(ctx, eng.beams, eng.time);
      this.drawSupernovaChannelBeam(ctx, eng, eng.time);
      this.drawEnemyLasers(ctx, eng, eng.time);

      for (const b of eng.lightningBolts) this.drawBolt(ctx, b);
      for (const p of eng.projectiles) if (inView(p.x, p.y, 150)) this.drawProj(ctx, p, eng.time);
      this.drawArrowRains(ctx, eng, eng.time);
      this.drawSkyMeteorComets(ctx, eng.skyMeteors, eng.time);
      for (const pt of eng.particles) {
        if (inView(pt.x, pt.y, Math.max(160, (pt.maxRadius || pt.radius || 120) * 1.5))) this.drawParticle(ctx, pt, eng.time);
      }
      if (eng.levelUpFx && eng.levelUpFx.timer > 0) {
        this.drawLevelUpFx(ctx, eng.levelUpFx, eng.time);
      }

      this.drawFloatingTexts(ctx, eng.floatingTexts);
      ctx.restore();

      // 2. Crisp Screen-Space Atmosphere & Overlays (Ambient Embers, Event/Breach Banner, Edge Indicators, Minimap, Boss HP Bar, Vignettes)
      this.drawAmbientMotes(ctx, biome, vdt, eng.time);
      if (eng.levelUpFlashTimer > 0) {
        const flashA = clamp(eng.levelUpFlashTimer / 0.06, 0, 1) * 0.22;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const lg = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, 40, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W * 0.65);
        lg.addColorStop(0, `rgba(254, 240, 138, ${flashA.toFixed(3)})`);
        lg.addColorStop(0.55, `rgba(250, 204, 21, ${(flashA * 0.65).toFixed(3)})`);
        lg.addColorStop(1, "rgba(245, 158, 11, 0)");
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.restore();
      }
      if (eng.hasMapMod("frost_gale") && eng.mapModState?.galeActive > 0) {
        const galeVig = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.32, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W * 0.65);
        galeVig.addColorStop(0, "rgba(186, 230, 253, 0)");
        galeVig.addColorStop(1, "rgba(56, 189, 248, 0.24)");
        ctx.fillStyle = galeVig;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
      if (eng.breach) this.drawBreachBanner(ctx, eng.breach);
      else if (eng.activeMapEvent) this.drawPhysicalMapEventBanner(ctx, eng.activeMapEvent, eng.time);
      this.drawEdgeIndicators(ctx, eng, eng.time);
      this.drawMinimap(ctx, eng, eng.time);

      const boss = eng.enemies.find((e) => e.rarity === "boss");
      if (boss) this.drawBossBar(ctx, boss, vdt);
      else this._bossTrailId = null;

      // Soft cinematic obsidian vignette
      const vig = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.4, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W * 0.68);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(4,2,10,0.48)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Hit-damage crimson edge flash
      if (this._damageFlash > 0.01) {
        const hitVig = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.28, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W * 0.65);
        hitVig.addColorStop(0, "rgba(220, 38, 38, 0)");
        hitVig.addColorStop(1, `rgba(220, 38, 38, ${(this._damageFlash * 0.46).toFixed(3)})`);
        ctx.fillStyle = hitVig;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      if (eng.showTacticalMap) {
        this.drawTacticalMapOverlay(ctx, eng, eng.time);
      }

      // Crisp Screen-Space High-Vis Cursor Reticle (always 1:1 pixels above vignette & combat!)
      if (HordeAim && typeof HordeAim.drawCursorReticle === "function") {
        HordeAim.drawCursorReticle(ctx, eng, eng.time);
      }

      ctx.restore();
    }

    // =========================================================================
    // v0.5.0 2.5D INTERACTIVE HIDEOUT RENDERER (1280x720, 60 FPS, ZERO shadowBlur!)
    // =========================================================================
    renderHideout(ctx, eng, vdt) {
      const time = eng.time;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (eng.shakeTimer > 0) {
        const m = eng.shakeMag * clamp(eng.shakeTimer / 0.35, 0.2, 1.3);
        ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
      }

      // 1. Hideout Background (1600x900 -> crisp 1280x720 Sanctuary)
      const bg = this.getImg("img/backgrounds/v2/hideout_main.png");
      if (bg && bg.complete && bg.naturalWidth > 0) {
        ctx.drawImage(bg, 0, 0, CANVAS_W, CANVAS_H);
      } else {
        ctx.fillStyle = "#18121f";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // 2. v0.5.6 Interactive Clickable Wall Torches (Nano Banana 3 6-frame torch_flame_sheet.png ✅) + Boss Trophies!
      const v055Props = ContentCatalog?.V055_ASSETS?.props || {};
      const torches = eng.hideout?.torches || HIDEOUT_TORCH_POS.map((p, idx) => ({ idx, x: p.x, y: p.y, lit: true }));
      for (let i = 0; i < torches.length; i++) {
        const t = torches[i];
        if (t.lit) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const flick = 0.88 + Math.sin(time * 9.5 + i * 2.1) * 0.12 + Math.sin(time * 17.3 + i) * 0.05;
          const r = 116 * flick;
          const g = ctx.createRadialGradient(t.x, t.y - 10, 6, t.x, t.y - 10, r);
          g.addColorStop(0, "rgba(255, 196, 96, 0.36)");
          g.addColorStop(0.5, "rgba(249, 115, 22, 0.16)");
          g.addColorStop(1, "rgba(249, 115, 22, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(t.x, t.y - 10, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          const fIdx = Math.floor(time * 10 + i * 1.7) % 6;
          this.drawV055Sheet(ctx, v055Props.torch_flame, fIdx, t.x, t.y + 4, 62, 78, { anchorY: 0.56, additive: false });
        } else {
          // Unlit torch ember wisp
          ctx.save();
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = "#334155";
          ctx.beginPath();
          ctx.arc(t.x, t.y - 6 - ((time * 16 + i * 5) % 14), 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 2b. Physical Boss Trophies mounted cleanly on the Sanctuary Pillars (5-frame Nano Banana 3 sheet!)
      if (v055Props.boss_trophies) {
        const trophies = eng.bossTrophies || {};
        for (const m of HIDEOUT_TROPHY_MOUNTS) {
          const kills = trophies[m.bossId] || 0;
          if (kills > 0) {
            this.drawV055Sheet(ctx, v055Props.boss_trophies, m.frame, m.x, m.y, 64, 64, { anchorY: 0.5 });
            ctx.save();
            ctx.font = "800 9.5px Cinzel, serif";
            ctx.textAlign = "center";
            ctx.fillStyle = "#facc15";
            ctx.fillText(`×${kills}`, m.x, m.y + 34);
            ctx.restore();
          }
        }
      }

      // Warm central stained-glass sunbeam
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const sg = ctx.createRadialGradient(640, 260, 20, 640, 390, 290);
      sg.addColorStop(0, `rgba(250, 204, 21, ${(0.10 + Math.sin(time * 1.4) * 0.025).toFixed(3)})`);
      sg.addColorStop(1, "rgba(250, 204, 21, 0)");
      ctx.fillStyle = sg;
      ctx.fillRect(340, 70, 600, 480);
      ctx.restore();

      // 3. Central Runic Portal Circle & Active 3-Layer Counter-Rotating Portal!
      this.drawHideoutPortal(ctx, eng, time);

      // Click-to-walk destination pulse ring on floor
      if (eng.hideout?.moveTarget) {
        const mt = eng.hideout.moveTarget;
        const pulse = 1 + Math.sin(time * 9) * 0.15;
        ctx.save();
        ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(mt.x, mt.y, 18 * pulse, 7 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Depth-sorted Stations + Hero + Training Dummy!
      const stations = eng.getHideoutStations();
      const drawables = [];
      for (const s of stations) {
        if (s.id === "map_device") continue; // Drawn as central runic circle / console
        drawables.push({ kind: "station", y: s.y, d: s });
      }
      drawables.push({ kind: "hero", y: eng.hero.y, d: eng.hero });
      drawables.sort((a, b) => a.y - b.y);

      for (const item of drawables) {
        if (item.kind === "station") {
          this.drawHideoutStation(ctx, eng, item.d, time);
        } else {
          // Portal suction scaling if entering portal!
          const pt = eng.hideout?.portalTransition;
          if (pt) {
            const p = clamp(pt.elapsed / pt.duration, 0, 1);
            ctx.save();
            ctx.translate(eng.hero.x, eng.hero.y - 40);
            ctx.rotate(p * Math.PI * 2.2);
            ctx.scale(Math.max(0.05, 1 - p * 0.92), Math.max(0.05, 1 - p * 0.92));
            ctx.globalAlpha = Math.max(0, 1 - p * 0.85);
            ctx.translate(-eng.hero.x, -(eng.hero.y - 40));
            this.drawHero(ctx, item.d, time);
            ctx.restore();
          } else {
            this.drawHero(ctx, item.d, time);
          }
        }
      }

      // Projectiles, orbitals, beams, lightning, particles & floating DPS numbers in Hideout (for Training Dummy!)
      this.drawCursedZones(ctx, eng.cursedZones || [], time);
      this.drawGravityVortexes(ctx, eng.gravityVortexes || [], time);
      if (HordeSpellEntities) {
        HordeSpellEntities.drawFloor(this, ctx, eng, time);
        HordeSpellEntities.drawForeground(this, ctx, eng, time);
      }
      this.drawShadowClones(ctx, eng, time);
      this.drawOrbitals(ctx, eng, time);
      this.drawBeams(ctx, eng.beams, time);
      this.drawSupernovaChannelBeam(ctx, eng, time);
      for (const b of eng.lightningBolts) this.drawBolt(ctx, b);
      for (const p of eng.projectiles) this.drawProj(ctx, p, time);
      this.drawArrowRains(ctx, eng, time);
      for (const pt of eng.particles) this.drawParticle(ctx, pt, time);
      this.drawFloatingTexts(ctx, eng.floatingTexts);

      // Warm sanctuary dust motes
      this.drawAmbientMotes(ctx, { id: "forge_of_souls" }, vdt, time);

      // Subtle vignette + portal flash when entering
      const vig = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.44, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W * 0.72);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(5,3,10,0.44)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      if (eng.hideout?.portalTransition) {
        const p = clamp(eng.hideout.portalTransition.elapsed / eng.hideout.portalTransition.duration, 0, 1);
        ctx.fillStyle = `rgba(220, 240, 255, ${(p * p * 0.78).toFixed(3)})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
      // Crisp Screen-Space High-Vis Cursor Reticle (always above vignette & hideout floor!)
      if (HordeAim && typeof HordeAim.drawCursorReticle === "function") {
        HordeAim.drawCursorReticle(ctx, eng, time);
      }

      ctx.restore();
    }

    drawHideoutPortal(ctx, eng, time) {
      const px = HIDEOUT_PORTAL_POS.x;
      const py = HIDEOUT_PORTAL_POS.y;
      const cfg = eng.activeMapConfig || {};
      const biome = eng.getBiome(cfg.portalTier || cfg.tier || 1);
      const col = biome.boss?.color || "#38bdf8";
      const isNearMapDevice = eng.hideout?.nearStation === "map_device";

      ctx.save();
      // Subtle floor rune glow around the Map Device circle
      const ringAlpha = cfg.portalOpen ? 0.55 : (isNearMapDevice ? 0.45 : 0.22);
      const rg = ctx.createRadialGradient(px, py, 14, px, py, cfg.portalOpen ? 128 : 96);
      rg.addColorStop(0, cfg.portalOpen ? col : "rgba(250, 204, 21, 0.35)");
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = ringAlpha;
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(px, py, cfg.portalOpen ? 128 : 96, cfg.portalOpen ? 56 : 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      if (cfg.portalOpen) {
        // v0.5.5: Animated 8-frame PNG Swirling Portal Vortex (Zero Geometry!)
        // TODO(NANO_BANANA_SWAP): portal_vortex_sheet.png (8x1) in ContentCatalog.V055_ASSETS.vfx
        const vMeta = ContentCatalog?.V055_ASSETS?.vfx?.portal_vortex;
        const pFrame = Math.floor(time * 12) % 8;
        const drawnPortal = this.drawV055Sheet(ctx, vMeta, pFrame, px, py - 44, 178, 178, { anchorY: 0.5, additive: true });
        if (!drawnPortal) {
          const core = ctx.createRadialGradient(px, py - 42, 6, px, py - 42, 66);
          core.addColorStop(0, "rgba(255,255,255,0.92)");
          core.addColorStop(0.45, col);
          core.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = core;
          ctx.beginPath();
          ctx.ellipse(px, py - 42, 62, 74, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Floating Portal Entry Label
        ctx.font = "900 13px Cinzel, serif";
        ctx.textAlign = "center";
        const label = `🌀 WEJDŹ W PORTAL: T${cfg.portalTier || cfg.tier} ${biome.name.toUpperCase()}`;
        const tw = ctx.measureText(label).width + 26;
        drawRoundedRect(ctx, px - tw / 2, py - 142 + Math.sin(time * 4) * 3, tw, 24, 6);
        ctx.fillStyle = "rgba(8, 6, 18, 0.90)";
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = "#fef08a";
        ctx.fillText(label, px, py - 126 + Math.sin(time * 4) * 3);
      }

      // Map Device Pedestal Interaction Prompt below circle
      const mdPos = HIDEOUT_STATION_POS.map_device;
      ctx.strokeStyle = isNearMapDevice ? "#facc15" : "rgba(250, 204, 21, 0.45)";
      ctx.lineWidth = isNearMapDevice ? 2.6 : 1.5;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -time * 24;
      ctx.beginPath();
      ctx.ellipse(mdPos.x, mdPos.y, 44, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const mdLbl = isNearMapDevice ? "[E / KLIK] URZĄDZENIE DO MAP" : "URZĄDZENIE DO MAP [M]";
      ctx.font = "800 12px Cinzel, serif";
      ctx.textAlign = "center";
      const mw = ctx.measureText(mdLbl).width + 20;
      drawRoundedRect(ctx, mdPos.x - mw / 2, mdPos.y + 12, mw, 22, 5);
      ctx.fillStyle = isNearMapDevice ? "rgba(28, 20, 12, 0.94)" : "rgba(10, 8, 18, 0.78)";
      ctx.fill();
      ctx.strokeStyle = isNearMapDevice ? "#facc15" : "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = isNearMapDevice ? "#fef08a" : "#cbd5e1";
      ctx.fillText(mdLbl, mdPos.x, mdPos.y + 27);
      ctx.restore();
    }

    drawHideoutStation(ctx, eng, station, time) {
      const isNear = eng.hideout?.nearStation === station.id;
      const sx = station.x;
      const sy = station.y;
      const col = station.color || "#facc15";

      ctx.save();
      // Ground shadow + animated proximity glow ring
      ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
      ctx.beginPath();
      ctx.ellipse(sx, sy + 6, 48, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isNear) {
        const pulse = 1 + Math.sin(time * 7) * 0.08;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([8, 5]);
        ctx.lineDashOffset = -time * 28;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 6, 56 * pulse, 20 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Station-specific live background aura (Ignis furnace heat, Vendor lantern, Stash sheen)
      if (station.id === "ignis_forge") {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const flick = 0.85 + Math.sin(time * 11) * 0.15;
        const fg = ctx.createRadialGradient(sx, sy - 38, 6, sx, sy - 38, 76 * flick);
        fg.addColorStop(0, "rgba(255, 165, 50, 0.48)");
        fg.addColorStop(0.55, "rgba(239, 68, 68, 0.22)");
        fg.addColorStop(1, "rgba(239, 68, 68, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(sx, sy - 38, 76 * flick, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (station.id === "vendor") {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const sway = Math.sin(time * 2.6) * 5;
        const lg = ctx.createRadialGradient(sx + sway, sy - 56, 4, sx + sway, sy - 56, 58);
        lg.addColorStop(0, "rgba(250, 204, 21, 0.34)");
        lg.addColorStop(1, "rgba(250, 204, 21, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(sx + sway, sy - 56, 58, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // v0.5.5 Living Hideout Props (Nano Banana 3 6-frame sheets for Stash Chest, Zdzisław Merchant, and 3 Training Dummies!)
      const v055Props = ContentCatalog?.V055_ASSETS?.props || {};
      const img = this.getImg(station.sprite);
      const size = station.id === "ignis_forge" || station.id === "vendor" ? 132 : 114;

      if (station.id === "stash" && v055Props.stash_chest) {
        const openProg = clamp(eng.hideout?.stashOpenProgress || 0, 0, 1);
        const chestFrame = Math.min(5, Math.round(openProg * 5));
        const drawn = this.drawV055Sheet(ctx, v055Props.stash_chest, chestFrame, sx, sy + 12, 126, 126, { anchorY: 0.92 });
        if (!drawn && img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, sx - size / 2, sy - size + 16, size, size);
        }
      } else if (station.id === "vendor") {
        // Draw vendor cart + animated 6-frame Merchant Zdzisław standing beside it + speech bubble!
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, sx - size / 2 - 14, sy - size + 16, size, size);
        }
        if (v055Props.vendor_zdzislaw) {
          const zFrame = Math.floor(time * 5.5) % 6;
          this.drawV055Sheet(ctx, v055Props.vendor_zdzislaw, zFrame, sx + 48, sy + 10, 112, 112, { anchorY: 0.92 });
        }
        const bark = eng.hideout?.vendorBark;
        if (bark && bark.text && (bark.timer || 0) > 0) {
          const fade = clamp(bark.timer / 0.6, 0, 1);
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.font = '700 11.5px "Inter", system-ui, sans-serif';
          ctx.textAlign = "center";
          const bw = Math.min(265, ctx.measureText(bark.text).width + 22);
          const bx = sx + 22;
          const by = sy - 122 + Math.sin(time * 3) * 2;
          drawRoundedRect(ctx, bx - bw / 2, by, bw, 26, 8);
          ctx.fillStyle = "rgba(18, 12, 26, 0.94)";
          ctx.fill();
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = "#fef9c3";
          ctx.fillText(bark.text, bx, by + 17);
          ctx.restore();
        }
      } else if (station.id === "training_dummy") {
        // Render 1 OR 3 Training Dummies (AoE Trio Mode!) with 6-frame Nano Banana 3 recoil sheet!
        const dummies = (Array.isArray(eng.hideoutDummies) && eng.hideoutDummies.length > 0)
          ? eng.hideoutDummies
          : (eng.hideoutDummy ? [eng.hideoutDummy] : []);
        for (const d of dummies) {
          const dx = d.x || sx;
          const dy = d.y || sy;
          ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
          ctx.beginPath();
          ctx.ellipse(dx, dy + 6, 36, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          const recoil = clamp(d.hitRecoilTimer || 0, 0, 0.42);
          const dFrame = recoil > 0 ? Math.min(5, 1 + Math.floor((1 - recoil / 0.42) * 5)) : 0;
          const drawn = this.drawV055Sheet(ctx, v055Props.training_dummy, dFrame, dx, dy + 12, 118, 118, { anchorY: 0.92 });
          if (!drawn && img && img.complete && img.naturalWidth > 0) {
            ctx.drawImage(img, dx - 54, dy - 102, 108, 108);
          }
          if ((d.hitFlash || 0) > 0 && v055Props.training_dummy) {
            this.drawV055Sheet(ctx, v055Props.training_dummy, dFrame, dx, dy + 12, 118, 118, { anchorY: 0.92, additive: true, alpha: 0.45 });
          }
          this.drawEnemyStatuses(ctx, d, time, dy - 104);
        }
      } else if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.translate(sx, sy + 6);
        ctx.drawImage(img, -size / 2, -size + 10, size, size);
        ctx.restore();
      }

      // Training Dummy: live DPS readout & mode badge!
      if (station.id === "training_dummy" && eng.hideoutDummy) {
        const d = eng.hideoutDummy;
        const dps = eng.getCurrentDps();
        const modeTxt = d.mode === "trio" ? "3× AoE" : d.mode === "armored" ? "PANCERZ 25%" : d.mode === "boss" ? "BOSS" : "ZWYKŁY";
        const dpsTxt = dps > 0 ? `DPS: ${dps.toLocaleString("pl-PL")} [${modeTxt}]` : `BIJ MANEKINA [${modeTxt}]`;
        ctx.font = "900 12px Cinzel, serif";
        ctx.textAlign = "center";
        const dw = ctx.measureText(dpsTxt).width + 18;
        const badgeY = sy - size + 6;
        drawRoundedRect(ctx, sx - dw / 2, badgeY, dw, 21, 5);
        ctx.fillStyle = "rgba(10, 6, 18, 0.90)";
        ctx.fill();
        ctx.strokeStyle = dps > 0 ? "#f43f5e" : "rgba(244, 63, 94, 0.45)";
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = dps > 0 ? "#fef08a" : "#fda4af";
        ctx.fillText(dpsTxt, sx, badgeY + 14.5);
      }

      // Contract Board: pulsing "!" notification badge when a contract is claimable!
      if (station.id === "contract_board" && eng.getClaimableContractsCount() > 0) {
        const bounce = Math.abs(Math.sin(time * 5.5)) * 6;
        ctx.fillStyle = "#a3e635";
        ctx.beginPath();
        ctx.arc(sx + 34, sy - size + 18 - bounce, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#090d07";
        ctx.font = "900 16px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", sx + 34, sy - size + 24 - bounce);
      }

      // Ignis Forge v0.8.0: active glowing badge with live currency count!
      if (station.id === "ignis_forge") {
        ctx.font = "800 10.5px Cinzel, serif";
        ctx.textAlign = "center";
        const emb = eng.ignisEmbers || 0;
        const ess = eng.runeEssence || 0;
        const badge = `🔥 ${emb} ŻAR  •  💎 ${ess} ESENCJA`;
        const bw = ctx.measureText(badge).width + 16;
        drawRoundedRect(ctx, sx - bw / 2, sy - size - 10, bw, 19, 5);
        ctx.fillStyle = "rgba(38, 14, 6, 0.94)";
        ctx.fill();
        ctx.strokeStyle = "#fb923c";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = "#fde68a";
        ctx.fillText(badge, sx, sy - size + 3);
      }

      // Clean floating Station Label (brightens & shows [E] when hero is near!)
      const lbl = isNear
        ? (station.id === "training_dummy" ? "KLIKNIJ BY TESTOWAĆ" : `[E / KLIK] ${station.name.toUpperCase()}`)
        : station.shortLabel.toUpperCase();
      ctx.font = "800 11.5px Cinzel, serif";
      ctx.textAlign = "center";
      const lw = ctx.measureText(lbl).width + 18;
      const ly = sy + 14;
      drawRoundedRect(ctx, sx - lw / 2, ly, lw, 21, 5);
      ctx.fillStyle = isNear ? "rgba(24, 18, 12, 0.94)" : "rgba(10, 8, 18, 0.80)";
      ctx.fill();
      ctx.strokeStyle = isNear ? col : "rgba(148, 163, 184, 0.32)";
      ctx.lineWidth = isNear ? 1.6 : 1;
      ctx.stroke();
      ctx.fillStyle = isNear ? "#fef08a" : "#e2e8f0";
      ctx.fillText(lbl, sx, ly + 14);
      ctx.restore();
    }

    // --- v0.7.0 Arena Visuals: 2-2.5x Animated PNG Map Mods (ZERO Geometry!) ---
    drawMapModVisuals(ctx, eng, time) {
      const ms = eng.mapModState;
      if (!ms) return;
      const fireWaveMeta = ContentCatalog?.V055_ASSETS?.vfx?.fire_wave;
      const torchMeta = ContentCatalog?.V055_ASSETS?.props?.torch_flame;
      const burstMeta = ContentCatalog?.V055_ASSETS?.vfx?.barrel_explosion;
      const sigilMeta = ContentCatalog?.V055_ASSETS?.vfx?.telegraph_sigil;
      const stashMeta = ContentCatalog?.V055_ASSETS?.props?.stash_chest;

      // 0. Lingering Meteor Craters (Meteor Shower)
      if (Array.isArray(ms.craters) && ms.craters.length > 0) {
        for (const cr of ms.craters) {
          const alpha = clamp(cr.life / Math.max(0.2, cr.maxLife || 4.5), 0, 1) * 0.72;
          const fIdx = Math.floor(time * 8 + cr.x * 0.02) % 6;
          this.drawV070Sheet(ctx, "vfx", "meteor_crater_sheet", fIdx, cr.x, cr.y, cr.radius * 1.9, cr.radius * 0.92, {
            anchorY: 0.5,
            additive: true,
            alpha
          });
        }
      }

      // 1. Blood Eclipse: 260px burning braziers + floor aura + '+20% KRYT' badge (ZERO ctx.arc!)
      if (eng.hasMapMod("blood_eclipse") && ms.eclipseTorches?.length) {
        for (const t of ms.eclipseTorches) {
          const pulse = 1 + Math.sin(time * 4.5 + t.x) * 0.04;
          if (fireWaveMeta) {
            const wIdx = Math.floor(time * 8 + t.x * 0.02) % (fireWaveMeta.cols || 6);
            this.drawV055Sheet(ctx, fireWaveMeta, wIdx, t.x, t.y, t.radius * 2.0 * pulse, t.radius * 1.02 * pulse, {
              anchorY: 0.5,
              additive: true,
              alpha: 0.34
            });
          }
          const bIdx = Math.floor(time * 11 + t.x * 0.03) % 6;
          this.drawV070Sheet(ctx, "vfx", "eclipse_brazier_sheet", bIdx, t.x, t.y + 8, 88, 114, {
            anchorY: 0.85,
            alpha: 0.96
          });
          if (torchMeta) {
            this.drawV055Sheet(ctx, torchMeta, bIdx, t.x, t.y - 34, 62, 82, {
              anchorY: 0.7,
              additive: true,
              alpha: 0.78
            });
          }
          ctx.save();
          ctx.font = '800 11px "Inter", system-ui, sans-serif';
          const lbl = "+20% KRYT";
          const tw = ctx.measureText(lbl).width + 16;
          drawRoundedRect(ctx, t.x - tw / 2, t.y - 98, tw, 19, 5);
          ctx.fillStyle = "rgba(24, 14, 10, 0.88)";
          ctx.fill();
          ctx.fillStyle = "#fef08a";
          ctx.textAlign = "center";
          ctx.fillText(lbl, t.x, t.y - 84.5);
          ctx.restore();
        }
      }

      // 2. Solar Pylons: 2.1x Central Pylon + 1150px Obstacle-Clipped Sprite Flame Beams (ZERO ctx.stroke!)
      if (eng.hasMapMod("solar_pylons")) {
        const cx = WORLD_W * 0.5;
        const cy = (ARENA_BOX.minY + ARENA_BOX.maxY) * 0.5;
        const beams = (Array.isArray(ms.pylonBeams) && ms.pylonBeams.length > 0)
          ? ms.pylonBeams
          : [0, 1].map((b) => {
              const ang = (ms.pylonAngle || 0) + b * Math.PI;
              const rx2 = cx + Math.cos(ang) * 1150;
              const ry2 = cy + Math.sin(ang) * 1150;
              const hit = eng.raycastObstacles(cx, cy, rx2, ry2, 6);
              return { x1: cx, y1: cy, x2: hit ? hit.x : rx2, y2: hit ? hit.y : ry2, blocked: Boolean(hit) };
            });

        ctx.save();
        if (fireWaveMeta) {
          this.drawV055Sheet(ctx, fireWaveMeta, Math.floor(time * 9) % (fireWaveMeta.cols || 6), cx, cy + 6, 260, 136, {
            anchorY: 0.5,
            additive: true,
            rotation: (ms.pylonAngle || 0) * 0.65,
            alpha: 0.72
          });
        }

        for (let b = 0; b < beams.length; b++) {
          const beam = beams[b];
          const dx = beam.x2 - beam.x1;
          const dy = beam.y2 - beam.y1;
          const rayAng = Math.atan2(dy, dx);
          const rayLen = Math.hypot(dx, dy);
          const nx = -dy / Math.max(1, rayLen);
          const ny = dx / Math.max(1, rayLen);
          const segs = Math.max(6, Math.min(18, Math.round(rayLen / 68)));

          for (let s = 0; s < segs; s++) {
            const flowT = ((s / segs) + (time * 0.72)) % 1;
            const distFrac = 0.05 + flowT * 0.92;
            const sway = Math.sin(time * 14 - s * 1.15 + b * 3) * (6 * distFrac);
            const sx = beam.x1 + dx * distFrac + nx * sway;
            const sy = (beam.y1 - 12) + (dy + 6) * distFrac + ny * sway;
            const segAlpha = Math.sin(flowT * Math.PI) * 0.92;
            const beamScale = 58 + (1 - Math.abs(flowT - 0.45)) * 34;

            const bIdx = Math.floor(time * 14 + s * 2 + b * 3) % 6;
            this.drawV070Sheet(ctx, "vfx", "solar_beam_sheet", bIdx, sx, sy, beamScale * 1.65, beamScale * 0.86, {
              anchorY: 0.5,
              additive: true,
              rotation: rayAng,
              alpha: segAlpha * 0.82
            });
            if (torchMeta) {
              this.drawV055Sheet(ctx, torchMeta, bIdx, sx, sy, beamScale * 0.85, beamScale * 1.35, {
                anchorY: 0.55,
                additive: true,
                rotation: rayAng + Math.PI * 0.5,
                alpha: segAlpha * 0.78
              });
            }
          }

          if (burstMeta) {
            const tipIdx = Math.floor(time * 12 + b * 4) % (burstMeta.cols || 8);
            const tipSize = beam.blocked ? 102 : 80;
            this.drawV055Sheet(ctx, burstMeta, tipIdx, beam.x2, beam.y2 - 4, tipSize, tipSize, {
              anchorY: 0.5,
              additive: true,
              rotation: time * 2.2 + b,
              alpha: beam.blocked ? 0.92 : 0.74
            });
          }
        }

        // 2.1x Central Solar Pylon Sprite + Flame Crown
        this.drawV070Sheet(ctx, "vfx", "solar_pylon_sheet", Math.floor(time * 10) % 6, cx, cy + 12, 138, 184, {
          anchorY: 0.88
        });
        if (torchMeta) {
          this.drawV055Sheet(ctx, torchMeta, Math.floor(time * 13) % (torchMeta.cols || 6), cx, cy - 116, 94, 126, {
            anchorY: 0.6,
            additive: true,
            alpha: 0.95
          });
        }
        ctx.restore();
      }

      // 3. Frost Gale: sweeping multi-frame frost-wind sprite bands (ZERO ctx.stroke!)
      if (eng.hasMapMod("frost_gale") && ms.galeActive > 0) {
        const viewW = CANVAS_W / CAMERA_ZOOM;
        const viewH = CANVAS_H / CAMERA_ZOOM;
        const dir = ms.galeDir >= 0 ? 1 : -1;
        for (let i = 0; i < 10; i++) {
          const span = viewW + 440;
          const rawOffset = ((time * 680 * dir + i * (span / 10)) % span + span) % span;
          const wx = this.camX - 220 + rawOffset;
          const wy = clamp(this.camY + 80 + ((i * 157) % Math.max(240, viewH - 120)), ARENA_BOX.minY + 30, ARENA_BOX.maxY - 30);
          const fIdx = Math.floor(time * 12 + i) % 6;
          this.drawV070Sheet(ctx, "vfx", "frost_gale_sheet", fIdx, wx, wy, 250, 120, {
            anchorY: 0.5,
            additive: true,
            flipX: dir < 0,
            alpha: 0.44
          });
        }
      }

      // 4. Ancient Caches: 136px animated Stash Chest + Light Pillar (ZERO ctx.ellipse!)
      if (eng.hasMapMod("ancient_caches") && ms.ancientCaches?.length) {
        for (const c of ms.ancientCaches) {
          if (c.opened) continue;
          const pulse = 1 + Math.sin(time * 4.5 + c.x) * 0.06;
          if (sigilMeta) {
            const sIdx = Math.floor(time * 8 + c.x * 0.02) % (sigilMeta.cols || 6);
            this.drawV055Sheet(ctx, sigilMeta, sIdx, c.x, c.y + 4, 150 * pulse, 74 * pulse, {
              anchorY: 0.5,
              additive: true,
              alpha: 0.72
            });
          }
          // Vertical golden loot pillar above unopened cache
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const colGrad = ctx.createLinearGradient(c.x, c.y - 10, c.x, c.y - 230);
          colGrad.addColorStop(0, "rgba(250, 204, 21, 0.52)");
          colGrad.addColorStop(0.55, "rgba(245, 158, 11, 0.22)");
          colGrad.addColorStop(1, "rgba(250, 204, 21, 0)");
          ctx.fillStyle = colGrad;
          ctx.fillRect(c.x - 16, c.y - 230, 32, 220);
          ctx.restore();

          if (stashMeta) {
            const chIdx = Math.floor(time * 9 + c.x * 0.02) % (stashMeta.cols || 6);
            this.drawV055Sheet(ctx, stashMeta, chIdx, c.x, c.y + 12, 136, 136, { anchorY: 0.86 });
          } else {
            const chestImg = this.getImg("img/props/stash_chest.png");
            if (chestImg && chestImg.complete && chestImg.naturalWidth > 0) {
              ctx.drawImage(chestImg, c.x - 68, c.y - 122, 136, 136);
            }
          }
        }
      }
    }

    drawSpawnRifts(ctx, rifts, time) {
      if (!rifts || rifts.length === 0) return;
      ctx.save();
      for (const r of rifts) {
        const p = clamp(r.elapsed / r.duration, 0, 1);
        const rad = 22 + p * 44;
        ctx.strokeStyle = r.color || "#a855f7";
        ctx.lineWidth = 2.5 + p * 2;
        ctx.setLineDash([10, 6]);
        ctx.lineDashOffset = -time * 55;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, rad, rad * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.25 + p * 0.35;
        ctx.fillStyle = r.color || "#a855f7";
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, rad * p, rad * 0.45 * p, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    drawArenaProp(ctx, p, time) {
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.42)";
      ctx.beginPath();
      const shadowRx = p.isObstacle ? Math.round((p.radius || 52) * 0.92) : 30;
      ctx.ellipse(p.x, p.y + 4, shadowRx, Math.round(shadowRx * 0.36), 0, 0, Math.PI * 2);
      ctx.fill();

      const src = p.kind === "barrel" ? "img/props/explosive_barrel.png"
        : p.kind === "pillar" ? (p.sprite || "img/props/stone_pillar.png")
        : "img/props/haste_crystal.png";
      const img = this.getImg(src);
      const sz = p.kind === "pillar" ? Math.round((p.radius || 54) * 2.15) : 74;
      const bob = p.kind === "crystal" ? Math.sin(time * 4.5 + p.x) * 6 : 0;

      if (p.kind === "crystal") {
        const novaMeta = ContentCatalog?.V055_ASSETS?.vfx?.frost_nova;
        if (novaMeta) {
          this.drawV055Sheet(ctx, novaMeta, Math.floor(time * 8 + p.x * 0.02) % (novaMeta.cols || 6), p.x, p.y - 30 + bob, 92, 92, {
            anchorY: 0.5,
            additive: true,
            alpha: 0.38
          });
        }
      } else if (p.kind === "barrel") {
        // v0.5.5: Chunky animated 6-frame burning-fuse Explosive Barrel (Zero Geometry!)
        // TODO(NANO_BANANA_SWAP): barrel_idle_sheet.png (6x1) in ContentCatalog.V055_ASSETS.vfx
        const bMeta = ContentCatalog?.V055_ASSETS?.vfx?.barrel_idle;
        const bFrame = Math.floor(time * 9 + p.x * 0.05) % 6;
        const bSize = 98;
        const drawn = this.drawV055Sheet(ctx, bMeta, bFrame, p.x, p.y + 10, bSize, bSize, { anchorY: 0.88 });
        if (drawn && p.hitFlash > 0) {
          this.drawV055Sheet(ctx, bMeta, bFrame, p.x, p.y + 10, bSize, bSize, { anchorY: 0.88, additive: true, alpha: 0.5 });
        }
        if (drawn) { ctx.restore(); return; }
      }

      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, p.x - sz / 2, p.y - sz + 14 + bob, sz, sz);
        if (p.hitFlash > 0) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.42;
          ctx.drawImage(img, p.x - sz / 2, p.y - sz + 14 + bob, sz, sz);
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
    }

    drawPhysicalMapEventFloor(ctx, ev, time) {
      if (!ev) return;
      ctx.save();
      if (ev.id === "blood_ritual") {
        const prog = clamp(ev.killsDone / Math.max(1, ev.killsNeeded), 0, 1);
        // Crimson ritual ring + rotating star pentagram!
        const g = ctx.createRadialGradient(ev.x, ev.y, 16, ev.x, ev.y, ev.radius);
        g.addColorStop(0, "rgba(225, 29, 72, 0.28)");
        g.addColorStop(0.85, "rgba(159, 18, 57, 0.14)");
        g.addColorStop(1, "rgba(159, 18, 57, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(ev.x, ev.y, ev.radius, ev.radius * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = ev.decisionPending ? "#facc15" : "#fb7185";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(ev.x, ev.y, ev.radius, ev.radius * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Pentagram lines
        ctx.strokeStyle = "rgba(244, 63, 94, 0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 5; i++) {
          const ang = time * 0.35 + ((i * 2) % 5) * ((Math.PI * 2) / 5);
          const px = ev.x + Math.cos(ang) * ev.radius * 0.86;
          const py = ev.y + Math.sin(ang) * ev.radius * 0.48;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // 3 Filling Blood Chalices in center!
        for (let c = 0; c < 3; c++) {
          const cx = ev.x + (c - 1) * 28;
          const cy = ev.y - 12;
          const filled = prog >= (c + 1) / 3;
          ctx.fillStyle = filled ? "#e11d48" : "rgba(30, 10, 22, 0.85)";
          ctx.strokeStyle = filled ? "#fef08a" : "#fb7185";
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        // Bezier Blood Streams from killed mobs to center!
        for (const bs of (ev.bloodStreams || [])) {
          const t = clamp(bs.t, 0, 1);
          const bx = bs.x0 + (bs.x1 - bs.x0) * t;
          const by = bs.y0 + (bs.y1 - bs.y0) * t - Math.sin(t * Math.PI) * 58;
          ctx.fillStyle = "#f43f5e";
          ctx.beginPath(); ctx.arc(bx, by, 6 * (1 - t * 0.4), 0, Math.PI * 2); ctx.fill();
        }
      } else if (ev.id === "storm_obelisk") {
        const img = this.getImg("img/props/storm_obelisk.png");
        // Triangle lightning conduits between lit pylons!
        ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ev.pylons.forEach((p, idx) => { if (idx === 0) ctx.moveTo(p.x, p.y - 26); else ctx.lineTo(p.x, p.y - 26); });
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);

        for (const p of ev.pylons) {
          ctx.strokeStyle = p.lit ? "#fde047" : "#38bdf8";
          ctx.lineWidth = p.lit ? 3.5 : 2;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 4, 42 + Math.sin(time * 7) * 4, 15, 0, 0, Math.PI * 2);
          ctx.stroke();
          if (img && img.complete && img.naturalWidth > 0) {
            ctx.drawImage(img, p.x - 46, p.y - 86, 92, 92);
          }
          if (p.lit) {
            ctx.fillStyle = "#fde047";
            ctx.beginPath(); ctx.arc(p.x, p.y - 68, 9 + Math.sin(time * 12) * 3, 0, Math.PI * 2); ctx.fill();
          }
        }
      } else if (ev.id === "breach_v2") {
        const g = ctx.createRadialGradient(ev.x, ev.y, 18, ev.x, ev.y, ev.radius);
        g.addColorStop(0, "rgba(168, 85, 247, 0.34)");
        g.addColorStop(0.85, "rgba(107, 33, 168, 0.16)");
        g.addColorStop(1, "rgba(107, 33, 168, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(ev.x, ev.y, ev.radius, ev.radius * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#d8b4fe";
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -time * 42;
        ctx.beginPath();
        ctx.ellipse(ev.x, ev.y, ev.radius, ev.radius * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Clasped Breach Hands!
        for (const h of (ev.hands || [])) {
          const pulse = 1 + Math.sin(time * 9 + h.id) * 0.18;
          ctx.fillStyle = "rgba(192, 132, 252, 0.32)";
          ctx.beginPath(); ctx.arc(h.x, h.y - 12, 26 * pulse, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(h.x, h.y - 12, 22 * pulse, 0, Math.PI * 2); ctx.stroke();
          ctx.font = "22px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("🖐️", h.x, h.y - 5);
        }
      } else if (ev.id === "twin_shrines") {
        const img = this.getImg("img/props/twin_shrine.png");
        for (const sh of (ev.shrines || [])) {
          ctx.strokeStyle = sh.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(sh.x, sh.y + 4, 48 + Math.sin(time * 6) * 4, 18, 0, 0, Math.PI * 2);
          ctx.stroke();
          if (img && img.complete && img.naturalWidth > 0) {
            ctx.drawImage(img, sh.x - 48, sh.y - 88, 96, 96);
          }
          ctx.font = "800 12px Cinzel, serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#fef08a";
          ctx.fillText(sh.id === "frenzy_shrine" ? "🔥 FURIA (+28% DMG)" : "🛡️ BASTION (+45% HP)", sh.x, sh.y - 96);
        }
      }
      ctx.restore();
    }

    drawPhysicalMapEventBanner(ctx, ev, time) {
      if (!ev) return;
      ctx.save();
      const bw = 460, bh = 38;
      const bx = (CANVAS_W - bw) / 2, by = 68;
      drawRoundedRect(ctx, bx, by, bw, bh, 9);
      ctx.fillStyle = "rgba(12, 8, 22, 0.90)";
      ctx.fill();
      ctx.strokeStyle = ev.color || "#facc15";
      ctx.lineWidth = 2;
      ctx.stroke();

      let text = `${ev.name.toUpperCase()} — ${Math.max(0, ev.timeLeft).toFixed(1)}s`;
      if (ev.id === "blood_ritual") {
        text = ev.decisionPending
          ? `🩸 RYTUAŁ PEŁNY! [1] ODBIERZ 1×  |  [2] FALA 2 (2× ŁUP!)`
          : `🩸 RYTUAŁ KRWI (Fala ${ev.wave}): ${ev.killsDone}/${ev.killsNeeded} • ${Math.max(0, ev.timeLeft).toFixed(1)}s`;
      } else if (ev.id === "storm_obelisk") {
        const lit = ev.pylons.filter((p) => p.lit).length;
        text = `⚡ OBELISK BURZY: ${lit}/3 PYLONY • ${Math.max(0, ev.timeLeft).toFixed(1)}s`;
      } else if (ev.id === "breach_v2") {
        text = `🌀 WYŁOM 2.0: ${ev.kills} ZABITYCH • ${ev.handsCollected} DŁONI • ${Math.max(0, ev.timeLeft).toFixed(1)}s`;
      } else if (ev.id === "treasure_goblin") {
        text = `💰 ZŁOTY SKARBNIK UCIEKA! • ${Math.max(0, ev.timeLeft).toFixed(1)}s`;
      } else if (ev.id === "executioner_contract") {
        text = `🎯 ZABIJ CEL EGZEKUTORA! • ${Math.max(0, ev.timeLeft).toFixed(1)}s`;
      }
      ctx.font = "800 13px Cinzel, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fef08a";
      ctx.fillText(text, CANVAS_W / 2, by + 23);
      ctx.restore();
    }

    drawAmbientMotes(ctx, biome, vdt, time) {
      const col = this._biomeAmbientColor(biome.id);
      ctx.save();
      for (const m of this._embers) {
        m.x += (m.vx + Math.sin(time * 1.4 + m.phase) * 12) * vdt;
        m.y += m.vy * vdt;
        if (m.y < -10) { m.y = CANVAS_H + 10; m.x = Math.random() * CANVAS_W; }
        if (m.x < -10) m.x = CANVAS_W + 10;
        if (m.x > CANVAS_W + 10) m.x = -10;
        const flicker = m.alpha * (0.65 + Math.sin(time * 3.5 + m.phase) * 0.35);
        ctx.globalAlpha = flicker;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _getFloorPattern(ctx, biome) {
      if (!this._floorPatternCache) this._floorPatternCache = new Map();
      const tileMeta = ContentCatalog?.V070_ASSETS?.tiles?.[biome.id];
      const useTarget = tileMeta && !tileMeta.needsNanoBanana && tileMeta.targetSrc;
      const src = useTarget ? tileMeta.targetSrc : ((tileMeta && tileMeta.fallbackSrc) || biome.bg);
      const img = this.getImg(src);
      if (!img || !img.complete || img.naturalWidth <= 0) return null;

      const cacheKey = `${biome.id}:${src}:${img.naturalWidth}x${img.naturalHeight}`;
      if (this._floorPatternCache.has(cacheKey)) return this._floorPatternCache.get(cacheKey);
      if (typeof document === "undefined" || typeof document.createElement !== "function") return null;

      const tileCanvas = document.createElement("canvas");
      tileCanvas.width = 512;
      tileCanvas.height = 512;
      const tctx = tileCanvas.getContext("2d");
      if (!tctx) return null;
      tctx.imageSmoothingEnabled = false;

      if (useTarget) {
        tctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 0, 0, 512, 512);
      } else {
        // Safe seamless 512x512 floor tile built from central walkable floor region (y >= 42%) using 2x2 mirrored quadrants so edges tile seamlessly!
        const patchW = Math.min(256, Math.floor(img.naturalWidth * 0.25));
        const patchH = Math.min(256, Math.floor(img.naturalHeight * 0.36));
        const sx = Math.max(0, Math.floor((img.naturalWidth - patchW) * 0.5));
        const sy = Math.max(0, Math.min(img.naturalHeight - patchH, Math.floor(img.naturalHeight * 0.48)));
        // Top-left (normal)
        tctx.drawImage(img, sx, sy, patchW, patchH, 0, 0, 256, 256);
        // Top-right (horizontally mirrored)
        tctx.save();
        tctx.translate(512, 0);
        tctx.scale(-1, 1);
        tctx.drawImage(img, sx, sy, patchW, patchH, 0, 0, 256, 256);
        tctx.restore();
        // Bottom-left (vertically mirrored)
        tctx.save();
        tctx.translate(0, 512);
        tctx.scale(1, -1);
        tctx.drawImage(img, sx, sy, patchW, patchH, 0, 0, 256, 256);
        tctx.restore();
        // Bottom-right (both mirrored)
        tctx.save();
        tctx.translate(512, 512);
        tctx.scale(-1, -1);
        tctx.drawImage(img, sx, sy, patchW, patchH, 0, 0, 256, 256);
        tctx.restore();
      }
      const pat = ctx.createPattern(tileCanvas, "repeat");
      if (pat) this._floorPatternCache.set(cacheKey, pat);
      return pat;
    }

    drawBg(ctx, biome) {
      const bg = this.getImg(biome.bg);
      const hasBg = Boolean(bg && bg.complete && bg.naturalWidth > 0);

      // Layer 1: Upper Wall Panorama (y = 0..FLOOR_MIN_Y) without vertical stretch distortion
      if (hasBg) {
        const wallSrcH = Math.max(120, Math.round(bg.naturalHeight * 0.34));
        const tileW = Math.round(bg.naturalWidth * (FLOOR_MIN_Y / wallSrcH));
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        let idx = 0;
        for (let wx = 0; wx < WORLD_W; wx += tileW) {
          ctx.save();
          if (idx % 2 === 1) {
            ctx.translate(wx + tileW, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(bg, 0, 0, bg.naturalWidth, wallSrcH, 0, 0, tileW, FLOOR_MIN_Y);
          } else {
            ctx.drawImage(bg, 0, 0, bg.naturalWidth, wallSrcH, wx, 0, tileW, FLOOR_MIN_Y);
          }
          ctx.restore();
          idx++;
        }
        ctx.restore();
      } else {
        ctx.fillStyle = "#110d1b";
        ctx.fillRect(0, 0, WORLD_W, FLOOR_MIN_Y);
      }

      // Layer 2: Cached Seamless 512x512 CanvasPattern Floor (y = FLOOR_MIN_Y..WORLD_H)
      const floorPat = this._getFloorPattern(ctx, biome);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (floorPat) {
        ctx.fillStyle = floorPat;
        ctx.fillRect(0, FLOOR_MIN_Y, WORLD_W, WORLD_H - FLOOR_MIN_Y);
      } else if (hasBg) {
        ctx.drawImage(bg, 0, Math.round(bg.naturalHeight * 0.35), bg.naturalWidth, Math.round(bg.naturalHeight * 0.65), 0, FLOOR_MIN_Y, WORLD_W, WORLD_H - FLOOR_MIN_Y);
      } else {
        ctx.fillStyle = "#161124";
        ctx.fillRect(0, FLOOR_MIN_Y, WORLD_W, WORLD_H - FLOOR_MIN_Y);
      }
      ctx.restore();

      // Layer 3: Center Biome Medallion + Crisp Arena Floor Border Trim + Biome Tint
      ctx.save();
      ctx.fillStyle = biome.tint;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      const sigMeta = ContentCatalog?.V055_ASSETS?.vfx?.telegraph_sigil;
      if (sigMeta) {
        this.drawV055Sheet(ctx, sigMeta, 0, HERO_START_X, HERO_START_Y, 440, 220, {
          anchorY: 0.5,
          additive: true,
          alpha: 0.16
        });
      }

      // Wall-to-floor horizon shadow & crisp walkable arena trim
      const hGrad = ctx.createLinearGradient(0, FLOOR_MIN_Y - 12, 0, FLOOR_MIN_Y + 38);
      hGrad.addColorStop(0, "rgba(0, 0, 0, 0.55)");
      hGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, FLOOR_MIN_Y - 12, WORLD_W, 50);

      ctx.strokeStyle = "rgba(250, 204, 21, 0.16)";
      ctx.lineWidth = 3;
      ctx.strokeRect(
        ARENA_BOX.minX,
        ARENA_BOX.minY,
        ARENA_BOX.maxX - ARENA_BOX.minX,
        ARENA_BOX.maxY - ARENA_BOX.minY
      );
      ctx.restore();
    }

    drawBreachFloor(ctx, br, time) {
      const p = 1 - br.timeLeft / br.duration;
      const rad = 180 + Math.sin(time * 4) * 20 + p * 320;
      const g = ctx.createRadialGradient(br.x, br.y, 18, br.x, br.y, rad);
      g.addColorStop(0, "rgba(192, 132, 252, 0.38)");
      g.addColorStop(0.65, "rgba(139, 92, 246, 0.14)");
      g.addColorStop(1, "rgba(139, 92, 246, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(br.x, br.y, rad, rad * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = "rgba(216, 180, 254, 0.85)";
      ctx.lineWidth = 3.5;
      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = -time * 48;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    drawBreachBanner(ctx, br) {
      ctx.save();
      const bw = 370, bh = 38, bx = CANVAS_W / 2 - bw / 2, by = 74;
      drawRoundedRect(ctx, bx, by, bw, bh, 10);
      ctx.fillStyle = "rgba(18, 9, 36, 0.92)";
      ctx.fill();
      ctx.strokeStyle = "#c084fc";
      ctx.lineWidth = 2;
      ctx.stroke();

      const lib = getIconLib();
      if (lib) lib.drawOnCanvas(ctx, "portal", bx + 22, by + bh / 2, 20, "#d8b4fe");

      ctx.fillStyle = "#f5f3ff";
      ctx.font = '700 18px "Cinzel", Georgia, serif';
      ctx.textAlign = "center";
      ctx.fillText(`WYŁOM HORDY: ${br.timeLeft.toFixed(1)}s  •  ZABITYCH: ${br.kills}`, CANVAS_W / 2 + 10, by + 25);
      ctx.restore();
    }

    drawHazard(ctx, hz, time) {
      const pct = clamp(hz.charge / Math.max(0.05, hz.duration), 0, 1);
      const shape = hz.shape || "circle";
      const col = hz.color || "#ef4444";
      const sigMeta = ContentCatalog?.V055_ASSETS?.vfx?.telegraph_sigil;
      const sigFrame = Math.min(5, Math.floor(pct * 6));
      ctx.save();

      let labelX = hz.x;
      let labelY = hz.y - (hz.radius || 100) * 0.48 - 28;

      if (shape === "cone") {
        const ang = hz.angle || 0;
        const halfArc = hz.halfArc || 1.0;
        const rad = hz.radius || 240;
        const pulse = 0.78 + Math.sin(time * 20) * 0.22;

        ctx.fillStyle = "rgba(185, 28, 28, 0.22)";
        ctx.beginPath();
        ctx.moveTo(hz.x, hz.y);
        ctx.arc(hz.x, hz.y, rad, ang - halfArc, ang + halfArc);
        ctx.closePath();
        ctx.fill();

        const cg = ctx.createRadialGradient(hz.x, hz.y, 12, hz.x, hz.y, Math.max(20, rad * pct));
        cg.addColorStop(0, "rgba(250, 204, 21, 0.28)");
        cg.addColorStop(0.75, "rgba(220, 38, 38, 0.42)");
        cg.addColorStop(1, "rgba(248, 113, 113, 0.56)");
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(hz.x, hz.y);
        ctx.arc(hz.x, hz.y, Math.max(12, rad * pct), ang - halfArc, ang + halfArc);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = pct > 0.78 ? "#fef08a" : col;
        ctx.lineWidth = pct > 0.78 ? 3.2 : 2.2;
        ctx.globalAlpha = 0.85 * pulse;
        ctx.beginPath();
        ctx.moveTo(hz.x, hz.y);
        ctx.arc(hz.x, hz.y, rad, ang - halfArc, ang + halfArc);
        ctx.closePath();
        ctx.stroke();

        if (sigMeta) {
          this.drawV055Sheet(ctx, sigMeta, sigFrame, hz.x + Math.cos(ang) * rad * 0.52, hz.y + Math.sin(ang) * rad * 0.52, rad * 0.95, rad * 0.5, {
            anchorY: 0.5, additive: true, alpha: 0.45 + pct * 0.42
          });
        }
        labelX = hz.x + Math.cos(ang) * rad * 0.45;
        labelY = hz.y + Math.sin(ang) * rad * 0.45 - 32;
      } else if (shape === "donut") {
        const innerR = hz.innerRadius || 105;
        const outerR = hz.radius || 260;
        const pulse = 0.82 + Math.sin(time * 20) * 0.18;

        ctx.save();
        ctx.translate(hz.x, hz.y);
        ctx.scale(1, 0.54);

        // Outer danger ring with safe inner hole
        ctx.fillStyle = "rgba(220, 38, 38, 0.24)";
        ctx.beginPath();
        ctx.arc(0, 0, outerR, 0, Math.PI * 2, false);
        ctx.arc(0, 0, innerR, 0, Math.PI * 2, true);
        ctx.fill("evenodd");

        // Advancing shock ring from innerR -> outerR
        const waveR = innerR + (outerR - innerR) * pct;
        ctx.fillStyle = "rgba(251, 146, 60, 0.34)";
        ctx.beginPath();
        ctx.arc(0, 0, waveR, 0, Math.PI * 2, false);
        ctx.arc(0, 0, innerR, 0, Math.PI * 2, true);
        ctx.fill("evenodd");

        // Safe melee center indicator
        ctx.fillStyle = "rgba(34, 197, 94, 0.16)";
        ctx.beginPath();
        ctx.arc(0, 0, innerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#4ade80";
        ctx.lineWidth = 3.2;
        ctx.setLineDash([10, 6]);
        ctx.lineDashOffset = -time * 48;
        ctx.stroke();

        // Danger outer boundary
        ctx.strokeStyle = pct > 0.78 ? "#fef08a" : col;
        ctx.lineWidth = 4;
        ctx.globalAlpha = pulse;
        ctx.setLineDash([14, 8]);
        ctx.lineDashOffset = time * 55;
        ctx.beginPath();
        ctx.arc(0, 0, outerR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        if (sigMeta) {
          const midR = (innerR + outerR) * 0.5;
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2 + time * 0.7;
            this.drawV055Sheet(ctx, sigMeta, sigFrame, hz.x + Math.cos(a) * midR, hz.y + Math.sin(a) * midR * 0.54, 120, 64, {
              anchorY: 0.5, additive: true, alpha: 0.45 + pct * 0.4
            });
          }
        }
        labelY = hz.y - outerR * 0.54 - 28;
      } else if (shape === "lane") {
        const ang = hz.angle || 0;
        const len = hz.length || hz.radius || 340;
        const hw = hz.halfWidth || 38;
        const pulse = 0.78 + Math.sin(time * 22) * 0.22;

        ctx.save();
        ctx.translate(hz.x, hz.y);
        ctx.rotate(ang);
        drawRoundedRect(ctx, 0, -hw, len, hw * 2, hw * 0.45);
        ctx.fillStyle = col;
        ctx.globalAlpha = (0.18 + pct * 0.20) * pulse;
        ctx.fill();

        drawRoundedRect(ctx, 4, -hw + 4, Math.max(16, (len - 8) * pct), hw * 2 - 8, hw * 0.35);
        ctx.globalAlpha = 0.28 + pct * 0.24;
        ctx.fill();

        drawRoundedRect(ctx, 0, -hw, len, hw * 2, hw * 0.45);
        ctx.globalAlpha = 0.88 * pulse;
        ctx.strokeStyle = pct > 0.78 ? "#fef08a" : col;
        ctx.lineWidth = pct > 0.78 ? 3.2 : 2.2;
        ctx.setLineDash([12, 6]);
        ctx.lineDashOffset = -time * 80;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        const step = 48;
        const shift = (time * 130) % step;
        for (let cx = shift + 24; cx < len - 18; cx += step) {
          ctx.globalAlpha = 0.5 + 0.45 * (cx / len);
          ctx.beginPath();
          ctx.moveTo(cx - 8, -10);
          ctx.lineTo(cx + 4, 0);
          ctx.lineTo(cx - 8, 10);
          ctx.stroke();
        }
        ctx.restore();

        if (sigMeta) {
          for (const frac of [0.35, 0.75]) {
            this.drawV055Sheet(ctx, sigMeta, sigFrame, hz.x + Math.cos(ang) * len * frac, hz.y + Math.sin(ang) * len * frac, hw * 2.2, hw * 1.4, {
              anchorY: 0.5, additive: true, alpha: 0.4 + pct * 0.42
            });
          }
        }
        labelX = hz.x + Math.cos(ang) * len * 0.42;
        labelY = hz.y + Math.sin(ang) * len * 0.42 - 34;
      } else {
        // Default circle telegraph (v0.5.5 Runic Sigil PNG)
        const drawnSig = this.drawV055Sheet(ctx, sigMeta, sigFrame, hz.x, hz.y, hz.radius * 2.15, hz.radius * 1.05, {
          anchorY: 0.5,
          additive: true,
          alpha: 0.55 + pct * 0.42
        });
        if (!drawnSig) {
          ctx.fillStyle = "rgba(185, 28, 28, 0.2)";
          ctx.beginPath();
          ctx.ellipse(hz.x, hz.y, hz.radius, hz.radius * 0.44, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Gravity Well inward vortex motes when pullHero is active
        if (hz.pullHero) {
          ctx.save();
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 2.5;
          ctx.setLineDash([12, 8]);
          ctx.lineDashOffset = time * 95;
          ctx.beginPath();
          ctx.ellipse(hz.x, hz.y, hz.radius * (1.15 - pct * 0.35), hz.radius * 0.54 * (1.15 - pct * 0.35), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          for (let m = 0; m < 8; m++) {
            const ph = (time * 1.6 + m * 0.125) % 1;
            const ang = m * (Math.PI / 4) + time * 3.5;
            const rr = hz.radius * 1.2 * (1 - ph);
            ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
            ctx.fillStyle = m % 2 === 0 ? "#38bdf8" : "#c084fc";
            ctx.beginPath();
            ctx.arc(hz.x + Math.cos(ang) * rr, hz.y + Math.sin(ang) * rr * 0.52, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Meteor Shower: animated falling comet descending toward impact point!
      if (hz.cometDrop) {
        const metMeta = ContentCatalog?.V055_ASSETS?.vfx?.meteor_drop;
        const flameMeta = ContentCatalog?.V055_ASSETS?.props?.torch_flame;
        const offX = -220;
        const offY = -500;
        const cx = hz.x + offX * (1 - pct);
        const cy = hz.y - 12 + offY * (1 - pct);
        if (flameMeta) {
          for (let k = 2; k >= 1; k--) {
            const fx = cx + offX * (k * 0.085);
            const fy = cy + offY * (k * 0.085);
            const fIdx = Math.floor(time * 16 + k * 2 + hz.x * 0.03) % (flameMeta.cols || 6);
            this.drawV055Sheet(ctx, flameMeta, fIdx, fx, fy, 84 - k * 14, 104 - k * 16, { anchorY: 0.5, additive: true, alpha: 0.58 - k * 0.14 });
          }
        }
        if (metMeta) {
          const sz = Math.round(156 + pct * 44);
          this.drawV055Sheet(ctx, metMeta, 0, cx, cy, sz, sz, { anchorY: 0.55, additive: true, alpha: 0.96 });
        }
      }

      // Volatile Blood: swelling pulsing blood orb rising over the sigil before 2.2x detonation!
      if (hz.isVolatileBlood) {
        const orbSize = Math.round(78 + pct * 116 + Math.sin(time * 22) * 8);
        const orbFrame = Math.floor(time * 12) % 6;
        this.drawV070Sheet(ctx, "vfx", "volatile_blood_orb_sheet", orbFrame, hz.x, hz.y - 26 - pct * 14, orbSize, orbSize, {
          anchorY: 0.55,
          additive: true,
          alpha: 0.72 + pct * 0.25
        });
      }

      // Readable warning badge (skip duplicate badges when hideLabel is set on multi-hit patterns)
      if (!hz.hideLabel && hz.label) {
        const cleanLabel = stripEmojiPrefix(hz.label);
        ctx.font = '700 14px "Inter", system-ui, sans-serif';
        const tw = ctx.measureText(cleanLabel).width + 32;
        drawRoundedRect(ctx, labelX - tw / 2, labelY, tw, 24, 6);
        ctx.fillStyle = "rgba(24, 8, 16, 0.88)";
        ctx.fill();
        ctx.strokeStyle = pct > 0.78 ? "#facc15" : "#ef4444";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const lib = getIconLib();
        if (lib) lib.drawOnCanvas(ctx, "warning", labelX - tw / 2 + 14, labelY + 12, 14, "#fef08a");

        ctx.fillStyle = "#fef08a";
        ctx.textAlign = "center";
        ctx.fillText(cleanLabel, labelX + 7, labelY + 17);
      }
      ctx.restore();
    }

    drawCommanderAuras(ctx, eng, time) {
      if (!eng.enemies || eng.enemies.length === 0) return;
      const byId = new Map();
      for (const e of eng.enemies) if (e && e.hp > 0) byId.set(e.id, e);
      const auraFrame = Math.floor(time * 8) % 6;
      const bannerFrame = Math.floor(time * 7) % 6;
      for (const cmd of eng.enemies) {
        if (!cmd || cmd.hp <= 0 || cmd.role !== "commander") continue;
        const auraR = (cmd.behavior && cmd.behavior.auraRadius) || 260;
        // 1. Sprite-based floor command aura (zero bare geometry!)
        this.drawV070Sheet(ctx, "vfx", "commander_aura_sheet", auraFrame, cmd.x, cmd.y + 4, auraR * 1.38, auraR * 0.62, {
          anchorY: 0.5,
          additive: true,
          alpha: 0.34
        });
        // 2. Support links to max 6 buff-linked subordinates
        if (Array.isArray(cmd._linkedAllies) && cmd._linkedAllies.length > 0) {
          ctx.save();
          ctx.strokeStyle = cmd.behavior?.auraColor || "#facc15";
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.42;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -time * 42;
          for (const sid of cmd._linkedAllies) {
            const sub = byId.get(sid);
            if (!sub) continue;
            ctx.beginPath();
            ctx.moveTo(cmd.x, cmd.y - cmd.size * 0.36);
            ctx.lineTo(sub.x, sub.y - sub.size * 0.36);
            ctx.stroke();
          }
          ctx.setLineDash([]);
          ctx.restore();
        }
        // 3. Animated commander banner floating emblem above shoulder (Row 0: Fury, Row 1: Bastion, Row 2: Haste)
        const auraType = String(cmd.behavior?.auraType || cmd.behavior?.buffType || "").toLowerCase();
        const bannerRow = (auraType.includes("armor") || auraType.includes("shield") || auraType.includes("def") || auraType.includes("bastion"))
          ? 1
          : ((auraType.includes("haste") || auraType.includes("speed") || auraType.includes("frenzy")) ? 2 : (Math.abs(cmd.id || 0) % 3));
        this.drawV070Sheet(ctx, "vfx", "commander_banner_sheet", bannerFrame, cmd.x - cmd.facing * 22, cmd.y - cmd.size * 0.85, 48, 62, {
          anchorY: 0.8,
          row: bannerRow,
          alpha: 0.94
        });
      }
    }

    drawJarvanCagesFloor(ctx, eng, time) {
      if (!eng.activeCages || eng.activeCages.length === 0) return;
      const vfxMap = ContentCatalog?.V055_ASSETS?.vfx || {};
      const sigMeta = vfxMap.telegraph_sigil;
      const chevFrame = Math.floor(time * 9) % 6;

      for (const cage of eng.activeCages) {
        if (!cage) continue;
        const isTele = cage.phase === "telegraph";
        const pct = isTele ? clamp(1 - cage.telegraphTimer / Math.max(0.05, cage.telegraphMax || 0.95), 0, 1) : 1;

        // Ground warning sigils at each segment during 0.95s telegraph (Layer 1)
        if (isTele && sigMeta) {
          const sigFrame = Math.floor(time * 10) % Math.max(1, sigMeta.cols || 6);
          for (const seg of (cage.segments || [])) {
            if (!seg || !seg.active) continue;
            this.drawV055Sheet(ctx, sigMeta, sigFrame, seg.x, seg.y, 64, 34, {
              anchorY: 0.5,
              additive: true,
              alpha: 0.35 + pct * 0.55
            });
          }
        }

        // Animated 75-degree Open Exit Gate Chevrons pointing outward (Layer 3 Anti-Softlock!)
        const gateAng = cage.exitAngle || 0;
        for (let k = -1; k <= 1; k++) {
          const a = gateAng + k * 0.24;
          const rDist = cage.radius + 10 + Math.sin(time * 7 + k) * 6;
          const gx = cage.x + Math.cos(a) * rDist;
          const gy = cage.y + Math.sin(a) * rDist * 0.62;
          this.drawV070Sheet(ctx, "vfx", "cage_exit_chevron_sheet", (chevFrame + Math.abs(k)) % 6, gx, gy, 42, 42, {
            anchorY: 0.5,
            rotation: a,
            additive: true,
            alpha: isTele ? 0.58 : 0.92
          });
        }
      }
    }

    drawCageSegment(ctx, cage, seg, time) {
      const spriteKey = (cage && cage.biomeId) || "throne_of_bones";
      const fadeAlpha = (cage && cage.activeTimer < 0.6) ? clamp(cage.activeTimer / 0.6, 0.2, 1) : 1.0;
      const frameIdx = seg.hitsLeft < seg.maxHits ? 1 : 0;
      this.drawV070Sheet(ctx, "cages", spriteKey, frameIdx, seg.x, seg.y + 6, 78, 88, {
        anchorY: 0.80,
        alpha: fadeAlpha
      });
      if ((seg.hitFlash || 0) > 0) {
        this.drawV070Sheet(ctx, "cages", spriteKey, frameIdx, seg.x, seg.y + 6, 78, 88, {
          anchorY: 0.80,
          additive: true,
          alpha: 0.55
        });
      }
      if (seg.hitsLeft < seg.maxHits) {
        const bw = 34;
        const ratio = clamp(seg.hitsLeft / Math.max(1, seg.maxHits), 0, 1);
        ctx.fillStyle = "rgba(8, 6, 18, 0.88)";
        ctx.fillRect(seg.x - bw / 2 - 1, seg.y - 68, bw + 2, 5);
        ctx.fillStyle = "#facc15";
        ctx.fillRect(seg.x - bw / 2, seg.y - 67, bw * ratio, 3);
      }
    }

    drawEnemyLasers(ctx, eng, time) {
      if (!eng.enemyLasers || eng.enemyLasers.length === 0) return;
      const beamMeta = ContentCatalog?.V055_ASSETS?.vfx?.fire_beam;
      const sparkMeta = this.getV070SheetMeta("vfx", "lightning_burst");
      for (const ls of eng.enemyLasers) {
        const endRawX = ls.x + Math.cos(ls.angle) * ls.range;
        const endRawY = ls.y + Math.sin(ls.angle) * ls.range;
        const hitObs = eng.raycastObstacles ? eng.raycastObstacles(ls.x, ls.y, endRawX, endRawY, 6) : null;
        const endX = hitObs ? hitObs.x : endRawX;
        const endY = hitObs ? hitObs.y : endRawY;
        const len = Math.max(24, Math.hypot(endX - ls.x, endY - ls.y));
        const pulse = 0.8 + Math.sin(time * 34) * 0.2;

        ctx.save();
        ctx.translate(ls.x, ls.y);
        ctx.rotate(ls.angle);
        ctx.globalCompositeOperation = "lighter";
        if (beamMeta && beamMeta.src) {
          const bImg = this.getImg(beamMeta.src);
          if (bImg && bImg.complete && bImg.naturalWidth > 0) {
            const cols = Math.max(1, beamMeta.cols || 6);
            const col = Math.floor(time * 18) % cols;
            const fw = bImg.naturalWidth / cols;
            ctx.globalAlpha = 0.85 * pulse;
            ctx.drawImage(bImg, col * fw, 0, fw, bImg.naturalHeight, 0, -(ls.width || 20) * 1.15, len, (ls.width || 20) * 2.3);
          }
        }
        // Crisp luminous laser core (0 shadowBlur / 0 filter)
        const isFireLaser = ls.element === "fire";
        const edgeCol = isFireLaser ? "rgba(251, 146, 60, 0)" : "rgba(56, 189, 248, 0)";
        const lg = ctx.createLinearGradient(0, -10, 0, 10);
        lg.addColorStop(0, edgeCol);
        lg.addColorStop(0.5, ls.color || (isFireLaser ? "#fb923c" : "#38bdf8"));
        lg.addColorStop(1, edgeCol);
        ctx.fillStyle = lg;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(0, -(ls.width || 20) * 0.55, len, (ls.width || 20) * 1.1);
        ctx.fillStyle = isFireLaser ? "#fef08a" : "#e0f2fe";
        ctx.globalAlpha = 0.92;
        ctx.fillRect(0, -3.5, len, 7);
        ctx.restore();

        if (hitObs) {
          const hitMeta = isFireLaser ? ContentCatalog?.V055_ASSETS?.vfx?.fire_wave : sparkMeta;
          if (hitMeta) {
            this.drawV055Sheet(ctx, hitMeta, Math.floor(time * 14) % Math.max(1, hitMeta.cols || 6), endX, endY, 44, 44, {
              anchorY: 0.5,
              additive: true,
              alpha: 0.82
            });
          }
        }
      }
    }

    drawEnemyTelegraphs(ctx, eng, time) {
      if (!eng.enemies || eng.enemies.length === 0) return;

      for (const e of eng.enemies) {
        // 1. Charger Telegraph: pulsing crimson assault corridor with marching directional chevrons
        if ((e.chargeTelegraph || 0) > 0) {
          const tx = e.chargeTargetX;
          const ty = e.chargeTargetY;
          const dx = tx - e.x;
          const dy = ty - e.y;
          const len = Math.hypot(dx, dy);
          if (len > 12) {
            const ang = Math.atan2(dy, dx);
            const col = (e.behavior && e.behavior.telegraphColor) || "#f43f5e";
            const maxSec = (e.behavior && e.behavior.telegraphSec) || 0.75;
            const pct = clamp(1 - e.chargeTelegraph / Math.max(0.05, maxSec), 0, 1);
            const pulse = 0.72 + Math.sin(time * 22) * 0.28;
            const laneH = 44;

            ctx.save();
            ctx.translate(e.x, e.y);
            ctx.rotate(ang);

            // Soft danger corridor body
            drawRoundedRect(ctx, -6, -laneH / 2, len + 12, laneH, laneH / 2);
            ctx.fillStyle = col;
            ctx.globalAlpha = (0.16 + pct * 0.22) * pulse;
            ctx.fill();

            // Progress fill sweeping along corridor
            drawRoundedRect(ctx, -4, -laneH / 2 + 3, Math.max(18, (len + 8) * pct), laneH - 6, (laneH - 6) / 2);
            ctx.globalAlpha = 0.24 + pct * 0.2;
            ctx.fill();

            // Pulsing outline
            drawRoundedRect(ctx, -6, -laneH / 2, len + 12, laneH, laneH / 2);
            ctx.globalAlpha = 0.85 * pulse;
            ctx.strokeStyle = pct > 0.72 ? "#fef08a" : col;
            ctx.lineWidth = pct > 0.72 ? 2.8 : 2;
            ctx.setLineDash([10, 6]);
            ctx.lineDashOffset = -time * 72;
            ctx.stroke();
            ctx.setLineDash([]);

            // Marching directional arrows (>>>) along the charge path
            ctx.strokeStyle = "#fef08a";
            ctx.lineWidth = 2.4;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            const step = 36;
            const shift = (time * 120) % step;
            for (let cx = shift + 16; cx < len - 12; cx += step) {
              ctx.globalAlpha = 0.5 + 0.45 * (cx / len);
              ctx.beginPath();
              ctx.moveTo(cx - 8, -9);
              ctx.lineTo(cx + 3, 0);
              ctx.lineTo(cx - 8, 9);
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        // 2. Heavy Ranged Aim Telegraph: sharp amber dashed sniper laser + tightening reticle
        if ((e.aimTimer || 0) > 0) {
          const sx = e.x + e.facing * 20;
          const sy = e.y - e.size * 0.42;
          const tx = e.aimTargetX;
          const ty = e.aimTargetY - 42;
          const pct = clamp(1 - e.aimTimer / Math.max(0.05, e.aimMax || 0.75), 0, 1);

          ctx.save();
          // High-contrast dark back-beam + bright amber/gold sniper laser (v0.8.0 readability!)
          ctx.strokeStyle = "rgba(12, 4, 16, 0.78)";
          ctx.lineWidth = 6.2 + pct * 2.2;
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tx, ty);
          ctx.stroke();

          ctx.strokeStyle = (e.aimLocked || pct > 0.7) ? "#fef08a" : "#fb923c";
          ctx.lineWidth = e.aimLocked ? 4.8 : (3.2 + pct * 1.8);
          ctx.globalAlpha = 0.72 + pct * 0.28;
          ctx.setLineDash(e.aimLocked ? [] : [14, 7]);
          ctx.lineDashOffset = -time * 105;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.setLineDash([]);

          // Tightening target reticle at aim endpoint
          const r = Math.max(8, 26 * (1 - pct * 0.65));
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx, ty, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(tx - r - 5, ty);
          ctx.lineTo(tx + r + 5, ty);
          ctx.moveTo(tx, ty - r - 5);
          ctx.lineTo(tx, ty + r + 5);
          ctx.stroke();
          ctx.restore();
        }

        // 3. Volatile Bomber Fuse Telegraph: rapidly expanding fiery ring around self-destructing bomber
        if ((e.fuseTimer || 0) > 0) {
          const rad = (e.behavior && e.behavior.detonateRadius) || 125;
          const pct = clamp(1 - e.fuseTimer / Math.max(0.05, e.fuseMax || 0.65), 0, 1);
          const col = (e.behavior && e.behavior.telegraphColor) || "#fb923c";
          const flash = 0.75 + Math.sin(time * 28) * 0.25;

          ctx.save();
          ctx.fillStyle = "rgba(234, 88, 12, 0.18)";
          ctx.beginPath();
          ctx.ellipse(e.x, e.y, rad, rad * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();

          const grad = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, Math.max(10, rad * pct));
          grad.addColorStop(0, `rgba(254, 240, 138, ${(0.55 * flash).toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(249, 115, 22, ${(0.42 * flash).toFixed(3)})`);
          grad.addColorStop(1, "rgba(220, 38, 38, 0.08)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(e.x, e.y, rad * pct, rad * 0.45 * pct, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = pct > 0.68 ? "#fef08a" : col;
          ctx.lineWidth = pct > 0.68 ? 3.5 : 2.4;
          ctx.setLineDash([8, 5]);
          ctx.lineDashOffset = -time * 65;
          ctx.beginPath();
          ctx.ellipse(e.x, e.y, rad, rad * 0.45, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // 4. Roller Roll Telegraph: amber kinetic ricochet lane
        if ((e.rollTelegraph || 0) > 0) {
          const tx = e.rollTargetX;
          const ty = e.rollTargetY;
          const dx = tx - e.x;
          const dy = ty - e.y;
          const len = Math.hypot(dx, dy);
          if (len > 12) {
            const ang = Math.atan2(dy, dx);
            const maxSec = (e.behavior && e.behavior.telegraphSec) || 0.6;
            const pct = clamp(1 - e.rollTelegraph / Math.max(0.05, maxSec), 0, 1);
            ctx.save();
            ctx.translate(e.x, e.y);
            ctx.rotate(ang);
            ctx.strokeStyle = pct > 0.7 ? "#fde047" : "#fb923c";
            ctx.lineWidth = 4;
            ctx.globalAlpha = 0.55 + pct * 0.4;
            ctx.setLineDash([12, 6]);
            ctx.lineDashOffset = -time * 110;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(len, 0);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }
        }

        // 5. Anti-Kite Pounce Telegraph: subtle crouch sigil & dashed leap arc (zero shadowBlur)
        if ((e.pounceWindup || 0) > 0) {
          const pct = clamp(1 - e.pounceWindup / 0.45, 0, 1);
          const vfxMap = ContentCatalog?.V055_ASSETS?.vfx || {};
          const sigMeta = vfxMap.telegraph_sigil;
          if (sigMeta) {
            const sigFrame = Math.floor(time * 14) % Math.max(1, sigMeta.cols || 6);
            this.drawV055Sheet(ctx, sigMeta, sigFrame, e.pounceTargetX, e.pounceTargetY, 68, 34, {
              anchorY: 0.5,
              additive: true,
              alpha: 0.35 + pct * 0.45
            });
          }
          ctx.save();
          ctx.strokeStyle = pct > 0.65 ? "#facc15" : "#fb7185";
          ctx.lineWidth = 2.0;
          ctx.globalAlpha = 0.45 + pct * 0.35;
          ctx.setLineDash([7, 6]);
          ctx.lineDashOffset = -time * 90;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y - 12);
          ctx.lineTo(e.pounceTargetX, e.pounceTargetY - 8);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }
    }

    drawTotems(ctx, eng, time) {
      if (!eng.totems || eng.totems.length === 0) return;
      const sorted = [...eng.totems].sort((a, b) => a.y - b.y);
      const lib = getIconLib();
      const vfxMap = ContentCatalog?.V055_ASSETS?.vfx || {};
      const sigMeta = vfxMap.telegraph_sigil;

      for (const tm of sorted) {
        const col = tm.color || "#2dd4bf";
        const pulseInterval = Math.max(0.2, tm.pulseInterval || 2.2);
        const pulseProgress = clamp(1 - (tm.pulseTimer || 0) / pulseInterval, 0, 1);
        const isFocused = tm.id === eng.hero.focusEnemyId;
        const vibAmp = 0.8 + pulseProgress * 1.4;
        const vibX = Math.sin(time * 34 + tm.id * 3) * vibAmp;

        ctx.save();
        // 1. Sprite-based floor range aura & expanding charge pulse (ZERO ctx.ellipse/arc!)
        const auraMeta = tm.status === "chill"
          ? vfxMap.frost_nova
          : tm.status === "shock"
            ? vfxMap.lightning_burst
            : vfxMap.arcane_nova;
        if (auraMeta) {
          const aIdx = Math.floor(time * 9 + tm.id) % (auraMeta.cols || 6);
          this.drawV055Sheet(ctx, auraMeta, aIdx, tm.x, tm.y, tm.radius * 2.05, tm.radius * 0.92, {
            anchorY: 0.5,
            additive: true,
            alpha: 0.22 + pulseProgress * 0.16
          });
          this.drawV055Sheet(ctx, auraMeta, aIdx, tm.x, tm.y, tm.radius * 2.0 * (0.25 + pulseProgress * 0.75), tm.radius * 0.88 * (0.25 + pulseProgress * 0.75), {
            anchorY: 0.5,
            additive: true,
            alpha: 0.18 + pulseProgress * 0.34
          });
        }

        // Focus reticle if targeted (animated sigil sprite)
        if (isFocused && sigMeta) {
          const sIdx = Math.floor(time * 10) % (sigMeta.cols || 6);
          this.drawV055Sheet(ctx, sigMeta, sIdx, tm.x, tm.y, 118, 56, {
            anchorY: 0.5,
            additive: true,
            rotation: time * 1.4,
            alpha: 0.88
          });
        }

        // 2. Sculpted Multi-Frame Sprite Totem (enemy_totem_sheet + additive hit/crystal glow)
        const ox = tm.x + vibX;
        const oy = tm.y;
        const tFrame = Math.floor(time * 10 + tm.id) % 6;
        const tRow = tm.isShieldTotem || tm.status === "chill" ? 0 : 1;
        this.drawV070Sheet(ctx, "vfx", "enemy_totem_sheet", tFrame, ox, oy + 8, 92, 110, {
          anchorY: 0.88,
          row: tRow
        });
        if (tm.hitFlash > 0) {
          this.drawV070Sheet(ctx, "vfx", "enemy_totem_sheet", tFrame, ox, oy + 8, 92, 110, {
            anchorY: 0.88,
            row: tRow,
            additive: true,
            alpha: 0.6
          });
        }

        // 3. Pulsing elemental energy crown above totem sprite
        const crownMeta = tm.status === "chill" ? vfxMap.frost_nova : vfxMap.lightning_burst;
        if (crownMeta) {
          const cryY = oy - 76 + Math.sin(time * 5.5 + tm.id) * 3.5;
          this.drawV055Sheet(ctx, crownMeta, Math.floor(time * 12 + tm.id) % (crownMeta.cols || 6), ox, cryY, 54, 54, {
            anchorY: 0.5,
            additive: true,
            alpha: 0.55 + pulseProgress * 0.35
          });
        }

        // 4. HP Bar + crisp TOTEM label
        const bw = 62;
        const bh = 6;
        const bx = tm.x - bw / 2;
        const by = oy - 104;
        const hpRatio = clamp(tm.hp / Math.max(1, tm.maxHp), 0, 1);

        ctx.fillStyle = "rgba(8, 6, 16, 0.9)";
        ctx.fillRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.1;
        ctx.strokeRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
        ctx.fillStyle = col;
        ctx.fillRect(bx, by, bw * hpRatio, bh);

        const label = tm.isShieldTotem ? "TOTEM TARCZY" : "TOTEM";
        ctx.font = '800 11px "Inter", system-ui, sans-serif';
        const tw = ctx.measureText(label).width + 24;
        const ly = by - 22;
        drawRoundedRect(ctx, tm.x - tw / 2, ly, tw, 18, 5);
        ctx.fillStyle = "rgba(12, 9, 24, 0.92)";
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.3;
        ctx.stroke();

        if (lib) lib.drawOnCanvas(ctx, "altar", tm.x - tw / 2 + 10, ly + 9, 11, col);
        ctx.fillStyle = "#fef08a";
        ctx.textAlign = "left";
        ctx.fillText(label, tm.x - tw / 2 + 18, ly + 13);
        ctx.restore();
      }
    }

    drawPoisonClouds(ctx, clouds, time) {
      if (!clouds || clouds.length === 0) return;
      // v0.5.5: Animated 6-frame PNG Acid Fissure sprite pool (Zero Geometry!)
      // TODO(NANO_BANANA_SWAP): acid_fissure_sheet.png (6x1) in ContentCatalog.V055_ASSETS.vfx
      const acidMeta = ContentCatalog?.V055_ASSETS?.vfx?.acid_fissure;
      const fireMeta = ContentCatalog?.V055_ASSETS?.vfx?.fire_wave;
      ctx.save();
      for (const c of clouds) {
        const lifeRatio = clamp(c.life / Math.max(0.1, c.maxLife), 0, 1);
        const a = Math.min(0.86, lifeRatio * 1.1);
        const isFire = c.element === "fire";
        const sheetMeta = isFire ? fireMeta : acidMeta;
        const fIdx = Math.floor(time * 9 + c.x * 0.03) % (sheetMeta?.cols || 6);
        const drawn = this.drawV055Sheet(ctx, sheetMeta, fIdx, c.x, c.y, c.radius * 2.15, c.radius * 1.08, {
          anchorY: 0.5,
          additive: true,
          alpha: a
        });
        if (!drawn) {
          const rx = c.radius;
          const ry = rx * 0.46;
          ctx.fillStyle = isFire ? `rgba(251, 146, 60, ${(a * 0.45).toFixed(3)})` : `rgba(74, 222, 128, ${(a * 0.45).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    drawCursedZones(ctx, zones, time) {
      if (!zones || zones.length === 0) return;
      const sigMeta = ContentCatalog?.V055_ASSETS?.vfx?.telegraph_sigil;
      const novaMeta = ContentCatalog?.V055_ASSETS?.vfx?.arcane_nova;
      ctx.save();
      for (const z of zones) {
        const lifeRatio = clamp(z.life / Math.max(0.1, z.maxLife || 3.2), 0, 1);
        const a = Math.min(0.88, lifeRatio * 1.25);
        const rx = z.radius || 145;
        const ry = rx * 0.48;
        const pulse = 1 + Math.sin(time * 5.2 + z.x * 0.02) * 0.04;
        const fIdx = Math.floor(time * 9 + z.x * 0.02) % (sigMeta?.cols || 6);
        const drawnSig = sigMeta && this.drawV055Sheet(ctx, sigMeta, fIdx, z.x, z.y, rx * 2.15 * pulse, ry * 2.15 * pulse, {
          anchorY: 0.5,
          additive: true,
          alpha: a * 0.72
        });
        if (novaMeta) {
          const nIdx = Math.floor(time * 10 + z.x * 0.03) % (novaMeta.cols || 6);
          this.drawV055Sheet(ctx, novaMeta, nIdx, z.x, z.y, rx * 1.9 * pulse, ry * 1.9 * pulse, {
            anchorY: 0.5,
            additive: true,
            alpha: a * 0.48
          });
        }
        if (!drawnSig) {
          const grad = ctx.createRadialGradient(z.x, z.y, 8, z.x, z.y, rx);
          grad.addColorStop(0, `rgba(192, 132, 252, ${(a * 0.28).toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(168, 85, 247, ${(a * 0.20).toFixed(3)})`);
          grad.addColorStop(0.88, `rgba(225, 29, 72, ${(a * 0.16).toFixed(3)})`);
          grad.addColorStop(1, "rgba(88, 28, 135, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(z.x, z.y, rx * pulse, ry * pulse, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    drawGravityVortexes(ctx, vortexes, time) {
      if (!vortexes || vortexes.length === 0) return;
      const portalMeta = ContentCatalog?.V055_ASSETS?.vfx?.portal_vortex;
      const novaMeta = ContentCatalog?.V055_ASSETS?.vfx?.arcane_nova;
      ctx.save();
      for (const v of vortexes) {
        const lifeRatio = clamp(v.life / Math.max(0.1, v.maxLife || 1.8), 0, 1);
        const a = Math.min(0.95, lifeRatio * 1.4);
        const rx = v.radius || 160;
        const ry = rx * 0.48;
        const pulse = 1 + Math.sin(time * 9 + v.x * 0.03) * 0.05;

        const og = ctx.createRadialGradient(v.x, v.y, 4, v.x, v.y, rx);
        og.addColorStop(0, `rgba(15, 10, 45, ${(a * 0.85).toFixed(3)})`);
        og.addColorStop(0.30, `rgba(79, 70, 229, ${(a * 0.45).toFixed(3)})`);
        og.addColorStop(0.68, `rgba(139, 92, 246, ${(a * 0.22).toFixed(3)})`);
        og.addColorStop(1, "rgba(99, 102, 241, 0)");
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.ellipse(v.x, v.y, rx * pulse, ry * pulse, 0, 0, Math.PI * 2);
        ctx.fill();

        const pIdx = Math.floor(time * 14 + v.x * 0.02) % (portalMeta?.cols || 8);
        const drawnPortal = portalMeta && this.drawV055Sheet(ctx, portalMeta, pIdx, v.x, v.y, rx * 1.75 * pulse, ry * 2.2 * pulse, {
          anchorY: 0.5,
          additive: true,
          alpha: a * 0.88
        });
        if (novaMeta) {
          const nIdx = Math.floor(time * 12 + v.x * 0.04) % (novaMeta.cols || 6);
          this.drawV055Sheet(ctx, novaMeta, nIdx, v.x, v.y, rx * 2.0 * pulse, ry * 2.0 * pulse, {
            anchorY: 0.5,
            additive: true,
            alpha: a * 0.52
          });
        }
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        if (!drawnPortal) {
          ctx.strokeStyle = `rgba(196, 181, 253, ${(a * 0.85).toFixed(3)})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(v.x, v.y, rx * 0.72 * pulse, ry * 0.72 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let k = 0; k < 8; k++) {
          const ph = ((time * 1.65 + k * 0.125) % 1);
          const distFrac = 1 - ph;
          const ang = time * 5.2 + k * 0.785 + ph * 2.4;
          const px = v.x + Math.cos(ang) * rx * 0.92 * distFrac;
          const py = v.y + Math.sin(ang) * ry * 0.92 * distFrac;
          ctx.globalAlpha = Math.sin(ph * Math.PI) * a;
          ctx.fillStyle = k % 2 === 0 ? "#c4b5fd" : "#38bdf8";
          ctx.beginPath();
          ctx.arc(px, py, 3.2 * (0.5 + distFrac * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    drawSkyMeteorWarnings(ctx, meteors, time) {
      if (!meteors || meteors.length === 0) return;
      const sigMeta = ContentCatalog?.V055_ASSETS?.vfx?.telegraph_sigil;
      ctx.save();
      for (const m of meteors) {
        const p = clamp(1 - m.delay / Math.max(0.05, m.maxDelay), 0, 1);
        const rx = m.radius;
        const ry = m.radius * 0.48;
        const fIdx = Math.min((sigMeta?.cols || 6) - 1, Math.floor(p * (sigMeta?.cols || 6)));
        // v0.5.5 Zero Geometry: sculpted 6-frame Runic Danger Telegraph PNG instead of dashed ctx.ellipse!
        if (sigMeta && this.drawV055Sheet(ctx, sigMeta, fIdx, m.x, m.y, rx * 2.15, ry * 2.15, { anchorY: 0.5, additive: true, alpha: 0.55 + p * 0.42 })) {
          continue;
        }
        const col = m.color || "#f97316";
        ctx.fillStyle = `rgba(234, 88, 12, ${(0.16 + p * 0.22).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(m.x, m.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p > 0.72 ? "#fef08a" : col;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.restore();
    }

    drawSkyMeteorComets(ctx, meteors, time) {
      if (!meteors || meteors.length === 0) return;
      const metMeta = ContentCatalog?.V055_ASSETS?.vfx?.meteor_drop;
      const flameMeta = ContentCatalog?.V055_ASSETS?.props?.torch_flame;
      ctx.save();
      for (const m of meteors) {
        const p = clamp(1 - m.delay / Math.max(0.05, m.maxDelay), 0, 1);
        const offX = -220;
        const offY = -500;
        const cx = m.x + offX * (1 - p);
        const cy = m.y - 12 + offY * (1 - p);

        // Soft trailing flame plume using multi-frame painted fire sprites (ZERO blunt straight bars!)
        if (flameMeta) {
          for (let k = 2; k >= 1; k--) {
            const fx = cx + offX * (k * 0.085);
            const fy = cy + offY * (k * 0.085);
            const fIdx = Math.floor(time * 16 + k * 2 + m.x * 0.03) % (flameMeta.cols || 6);
            this.drawV055Sheet(ctx, flameMeta, fIdx, fx, fy, 74 - k * 14, 92 - k * 16, { anchorY: 0.5, additive: true, alpha: 0.55 - k * 0.14 });
          }
        }

        // Blazing hand-painted volcanic meteor (Frame 0 of Nano Banana meteor_drop_sheet.png!)
        const sz = Math.round((138 + p * 36) * (m.isApocalypse ? 1.55 : 1.0));
        if (!(metMeta && this.drawV055Sheet(ctx, metMeta, 0, cx, cy, sz, sz, { anchorY: 0.55, additive: true, alpha: 0.96 }))) {
          const frame = Math.floor(time * 14 + m.x * 0.05) % 4;
          const ang = Math.atan2(-offY, -offX);
          this.drawVfxSprite(ctx, 1, 4, frame, cx, cy, 86 + p * 18, ang, 1, false);
        }
      }
      ctx.restore();
    }

    drawOrbitals(ctx, eng, time) {
      if (!eng.orbitals || eng.orbitals.length === 0) return;
      const hx = eng.hero.x;
      const hy = eng.hero.y - 34;

      ctx.save();
      for (const o of eng.orbitals) {
        const lifeRatio = clamp(o.life / Math.max(0.1, o.maxLife), 0, 1);
        const fade = Math.min(1, lifeRatio * 4, (o.maxLife - o.life + 0.08) * 6);
        const ox = Number.isFinite(o.x) ? o.x : hx + Math.cos(o.angle) * o.radius;
        const oy = Number.isFinite(o.y) ? o.y : hy + Math.sin(o.angle) * o.radius * 0.62;
        const col = o.color || (o.isBlade ? "#f43f5e" : "#2dd4bf");

        // Fast 3-segment orbital ribbon trail (no shadowBlur!)
        ctx.save();
        const trailSteps = 4;
        for (let s = 1; s <= trailSteps; s++) {
          const prevAng = o.angle - s * 0.11;
          const nextAng = o.angle - (s - 1) * 0.11;
          const px = hx + Math.cos(prevAng) * o.radius;
          const py = hy + Math.sin(prevAng) * o.radius * 0.58;
          const nx = hx + Math.cos(nextAng) * o.radius;
          const ny = hy + Math.sin(nextAng) * o.radius * 0.58;
          const frac = 1 - s / (trailSteps + 1);
          ctx.strokeStyle = col;
          ctx.globalAlpha = fade * frac * 0.48;
          ctx.lineWidth = (o.isBlade ? 9 : 11) * frac;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(nx, ny);
          ctx.stroke();
        }
        ctx.restore();

        // Pick animated pixel-art VFX sprite (Sheet 1 / Sheet 2)
        const frame = Math.floor(time * 14 + (o.id || 0)) % 4;
        let sheetIdx = 1, row = 1, drawSz = 60, rot = 0;
        if (o.isBlade || o.spellId === "orbit_blades") {
          sheetIdx = 1; row = 3; drawSz = 66; rot = time * 14 + o.angle;
        } else if (o.spellId === "fireball" || o.element === "fire") {
          sheetIdx = 1; row = 0; drawSz = 56; rot = o.angle + Math.PI * 0.5;
        } else if (o.spellId === "splash" || o.element === "frost") {
          sheetIdx = 1; row = 2; drawSz = 56; rot = time * 8 + o.angle;
        } else if (o.spellId === "poison_orb" || o.element === "poison") {
          sheetIdx = 2; row = 2; drawSz = 58; rot = time * 4;
        } else if (o.spellId === "blood_magic" || o.element === "blood") {
          sheetIdx = 2; row = 0; drawSz = 62; rot = time * 15;
        } else if (o.spellId === "arcane_nova" || o.element === "arcane") {
          sheetIdx = 2; row = 1; drawSz = 58; rot = time * 5;
        } else if (o.spellId === "light_beam" || o.element === "light") {
          sheetIdx = 2; row = 3; drawSz = 58; rot = time * 6;
        } else {
          // Crackling Electric Lightning Orb (Sheet 1, Row 1!)
          sheetIdx = 1; row = 1; drawSz = 60; rot = time * 4;
        }

        const drawn = this.drawVfxSprite(ctx, sheetIdx, row, frame, ox, oy, drawSz, rot, fade, false);
        if (!drawn) {
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(ox, oy, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(ox, oy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    drawShadowClones(ctx, eng, time) {
      const clones = eng && eng.shadowClones;
      if (!Array.isArray(clones) || clones.length === 0) return;
      const spec = this.heroSpec("attack_daggers", "daggers", 0);
      const img = spec && spec.src ? this.getImg(spec.src) : null;
      const ready = Boolean(img && img.complete && img.naturalWidth > 0);

      for (const c of clones) {
        const lifeAlpha = clamp(c.life / 0.55, 0.25, 1.0);
        // 1. Violet dash afterimage trail when clone dashes to a target
        if (c.dashTrailTimer > 0 && Math.hypot(c.x - c.prevX, c.y - c.prevY) > 12) {
          const ta = clamp(c.dashTrailTimer / 0.28, 0, 1) * lifeAlpha;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.lineCap = "round";
          ctx.strokeStyle = "#a855f7";
          ctx.globalAlpha = ta * 0.45;
          ctx.lineWidth = 24 * ta;
          ctx.beginPath();
          ctx.moveTo(c.prevX, c.prevY - 34);
          ctx.lineTo(c.x, c.y - 34);
          ctx.stroke();

          ctx.strokeStyle = "#f5d0fe";
          ctx.globalAlpha = ta * 0.78;
          ctx.lineWidth = 7 * ta;
          ctx.beginPath();
          ctx.moveTo(c.prevX, c.prevY - 34);
          ctx.lineTo(c.x, c.y - 34);
          ctx.stroke();
          ctx.restore();
        }

        // 2. Ground violet shadow aura ring
        ctx.save();
        const pulse = 1 + Math.sin(time * 12 + c.id) * 0.10;
        const ag = ctx.createRadialGradient(c.x, c.y + 2, 4, c.x, c.y + 2, 34 * pulse);
        ag.addColorStop(0, `rgba(192, 132, 252, ${(0.55 * lifeAlpha).toFixed(3)})`);
        ag.addColorStop(0.55, `rgba(126, 34, 206, ${(0.30 * lifeAlpha).toFixed(3)})`);
        ag.addColorStop(1, "rgba(88, 28, 135, 0)");
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 2, 34 * pulse, 14 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();

        // 3. Translucent violet clone hero silhouette
        const bob = Math.sin(time * 11 + c.id * 2) * 3;
        ctx.translate(c.x, c.y + bob);
        if ((c.facing || 1) < 0) ctx.scale(-1, 1);

        if (ready && spec) {
          const cols = spec.cols || 6;
          const rows = spec.rows || 1;
          const cw = img.naturalWidth / cols;
          const ch = img.naturalHeight / rows;
          const fIdx = Math.floor(time * 14 + c.id * 3) % cols;
          const drawH = 84;
          const drawW = (cw / Math.max(1, ch)) * drawH;
          ctx.globalAlpha = 0.62 * lifeAlpha;
          ctx.drawImage(img, fIdx * cw, 0, cw, ch, -drawW / 2, -drawH + 10, drawW, drawH);
          // Additive violet phantom aura over silhouette
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.42 * lifeAlpha;
          const pg = ctx.createRadialGradient(0, -34, 6, 0, -34, 42);
          pg.addColorStop(0, "rgba(245, 208, 254, 0.92)");
          pg.addColorStop(0.45, "rgba(168, 85, 247, 0.55)");
          pg.addColorStop(1, "rgba(126, 34, 206, 0)");
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(0, -34, 42, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = 0.72 * lifeAlpha;
          ctx.fillStyle = "#9333ea";
          ctx.beginPath();
          ctx.ellipse(0, -34, 18, 30, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Bright glowing phantom eyes & dagger glint
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.95 * lifeAlpha;
        ctx.fillStyle = "#f5d0fe";
        ctx.beginPath();
        ctx.arc(6, -50, 2.6, 0, Math.PI * 2);
        ctx.arc(13, -50, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawArrowRains(ctx, eng, time) {
      const rains = eng && eng.arrowRains;
      if (!Array.isArray(rains) || rains.length === 0) return;
      const vfxMap = ContentCatalog?.V055_ASSETS?.vfx || {};
      for (const ar of rains) {
        if (!ar.detonated) {
          const prog = clamp(1 - ar.delay / Math.max(0.05, ar.maxDelay || 0.35), 0, 1);
          const r = ar.radius || 190;
          ctx.save();
          // Ground targeting zone ellipse
          ctx.globalAlpha = 0.25 + prog * 0.45;
          ctx.strokeStyle = "#a3e635";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(ar.x, ar.y, r, r * 0.48, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "rgba(163, 230, 53, 0.11)";
          ctx.fill();

          // Converging inner ring
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(ar.x, ar.y, r * (1 - prog * 0.65), r * 0.48 * (1 - prog * 0.65), 0, 0, Math.PI * 2);
          ctx.stroke();

          // Early incoming sky streaks
          ctx.globalCompositeOperation = "lighter";
          ctx.lineCap = "round";
          for (let i = 0; i < 8; i++) {
            const ang = i * 2.39996;
            const rr = r * (0.25 + ((i * 37) % 70) / 100);
            const tx = ar.x + Math.cos(ang) * rr;
            const ty = ar.y + Math.sin(ang) * rr * 0.45;
            const dropY = ty - (1 - prog) * 360 - 40;
            ctx.strokeStyle = i % 2 === 0 ? "#bef264" : "#67e8f9";
            ctx.lineWidth = 2.6;
            ctx.globalAlpha = 0.55 + prog * 0.35;
            ctx.beginPath();
            ctx.moveTo(tx - 24, dropY - 68);
            ctx.lineTo(tx, dropY);
            ctx.stroke();
          }
          ctx.restore();
        } else {
          const a = clamp(ar.impactLife / Math.max(0.05, ar.maxImpactLife || 0.52), 0, 1);
          const prog = 1 - a;
          const r = ar.radius || 190;
          // Multi-frame impact wave if available
          const waveMeta = vfxMap.fire_wave || vfxMap.frost_nova;
          if (waveMeta) {
            const fIdx = Math.min((waveMeta.cols || 6) - 1, Math.floor(prog * (waveMeta.cols || 6)));
            this.drawV055Sheet(ctx, waveMeta, fIdx, ar.x, ar.y, r * 1.9, r * 1.1, { anchorY: 0.5, additive: true, alpha: a * 0.62 });
          }
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.lineCap = "round";
          // 12 crisp diagonal arrows impaling the target zone!
          for (let i = 0; i < 12; i++) {
            const ang = i * 2.39996 + 0.4;
            const rr = r * (0.18 + ((i * 53) % 78) / 100);
            const ix = ar.x + Math.cos(ang) * rr;
            const iy = ar.y + Math.sin(ang) * rr * 0.45;
            const localP = clamp(prog * 1.5 - (i % 4) * 0.08, 0, 1);
            const headY = iy - (1 - localP) * 210;
            const headX = ix - (1 - localP) * 58;
            ctx.globalAlpha = a * 0.92;
            ctx.strokeStyle = i % 3 === 0 ? "#fb923c" : i % 3 === 1 ? "#67e8f9" : "#bef264";
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(headX - 20, headY - 58);
            ctx.lineTo(headX, headY);
            ctx.stroke();

            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(headX - 8, headY - 22);
            ctx.lineTo(headX, headY);
            ctx.stroke();

            if (localP > 0.72) {
              ctx.globalAlpha = a * 0.75;
              ctx.fillStyle = "#fef08a";
              ctx.beginPath();
              ctx.ellipse(ix, iy, 9 * a + 3, 4 * a + 1.5, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }
      }
    }

    drawBeams(ctx, beams, time) {
      if (!beams || beams.length === 0) return;
      ctx.save();
      for (const b of beams) {
        const a = clamp(b.life / Math.max(0.05, b.maxLife), 0, 1);
        const isSupernova = Boolean(b.isSupernovaBeam);
        const col = b.color || (isSupernova ? "#c084fc" : "#fef08a");
        const outerCol = isSupernova ? "#7e22ce" : "#f59e0b";
        const coreCol = b.coreColor || "#ffffff";
        const w = (b.width || 40) * (isSupernova ? (0.72 + a * 0.55) : (0.55 + a * 0.65));

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.lineCap = "round";

        // Outer divine/cosmic aura (fast layered strokes, zero shadowBlur!)
        ctx.globalAlpha = a * (isSupernova ? 0.50 : 0.36);
        ctx.strokeStyle = outerCol;
        ctx.lineWidth = w * (isSupernova ? 2.2 : 1.85);
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Mid luminous beam
        ctx.globalAlpha = a * 0.88;
        ctx.strokeStyle = col;
        ctx.lineWidth = w * (isSupernova ? 1.02 : 0.84);
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Blinding pure hot core
        ctx.globalAlpha = a;
        ctx.strokeStyle = coreCol;
        ctx.lineWidth = Math.max(4, w * (isSupernova ? 0.42 : 0.32));
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();

        // Animated muzzle burst (arcane_nova for Supernova beam, solar burst otherwise)
        const vfxMap = ContentCatalog?.V055_ASSETS?.vfx || {};
        if (isSupernova && vfxMap.arcane_nova) {
          const nfIdx = Math.floor(time * 18) % (vfxMap.arcane_nova.cols || 6);
          this.drawV055Sheet(ctx, vfxMap.arcane_nova, nfIdx, b.x1, b.y1, 96 + a * 34, 96 + a * 34, { anchorY: 0.5, additive: true, alpha: a * 0.92 });
        } else {
          const frame = Math.floor(time * 16) % 4;
          this.drawVfxSprite(ctx, 2, 3, frame, b.x1, b.y1, (b.isSubBeam ? 64 : 78) + a * 34, time * 5, a, true);
        }
        if (b.isSubBeam) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = a * 0.9;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(b.x1, b.y1, 7 + a * 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Crackling energy sparks / cosmic flares scattered along beam length
        const dx = b.x2 - b.x1;
        const dy = b.y2 - b.y1;
        const nx = -dy / Math.max(1, Math.hypot(dx, dy));
        const ny = dx / Math.max(1, Math.hypot(dx, dy));
        ctx.fillStyle = isSupernova ? "#f5d0fe" : "#fef9c3";
        ctx.globalAlpha = a;
        const sparkCnt = isSupernova ? 12 : 8;
        for (let i = 1; i <= sparkCnt; i++) {
          const t = i / (sparkCnt + 1);
          const off = Math.sin(time * 42 + i * 3.7) * (w * 0.52);
          const sx = b.x1 + dx * t + nx * off;
          const sy = b.y1 + dy * t + ny * off;
          ctx.beginPath();
          ctx.arc(sx, sy, (isSupernova ? 3.2 : 2.4) + a * 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // v0.9.6+ Ciągły strumień Disintegrate (Wiązka Supernowej Kostura — 60 FPS, 0 shadowBlur / 0 filter!)
    drawSupernovaChannelBeam(ctx, eng, time) {
      const b = eng && eng.hero && eng.hero.supernovaBeam;
      if (!b || !b.active) return;
      const dx = b.x2 - b.x1;
      const dy = b.y2 - b.y1;
      const len = Math.max(1, Math.hypot(dx, dy));
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      const pulse = 0.88 + Math.sin(time * 34) * 0.12;
      const intensity = clamp(b.intensity || 0, 0, 1);
      const charge = clamp(b.chargePct || 0, 0, 1);
      const alphaMul = b.lowMana ? 0.62 : 1.0;
      const w = (b.width || 30) * pulse;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // 1. Główny wieloklatkowy arkusz PNG Wiązki Supernowej (1536×128, 6×1, 0 shadowBlur!)
      const beamMeta = typeof this.getV070SheetMeta === "function"
        ? this.getV070SheetMeta("vfx", "staff_supernova_beam_sheet")
        : null;
      const beamImg = (beamMeta && !beamMeta.isFallback && typeof this.getImg === "function") ? this.getImg(beamMeta.src) : null;
      const beamReady = Boolean(beamImg && beamImg.complete && beamImg.naturalWidth > 0);
      if (beamReady) {
        const cols = Math.max(1, beamMeta.cols || 6);
        const fi = Math.floor(time * (beamMeta.fps || 18)) % cols;
        const fw = beamImg.naturalWidth / cols;
        const fh = beamImg.naturalHeight;
        const ang = Math.atan2(dy, dx);
        const beamH = Math.max(68, w * (2.65 + intensity * 0.65));
        const segLen = Math.max(150, beamH * 1.9);
        ctx.save();
        ctx.translate(b.x1, b.y1);
        ctx.rotate(ang);
        ctx.globalAlpha = (0.86 + intensity * 0.14) * alphaMul;
        if (len <= segLen * 1.15) {
          ctx.drawImage(beamImg, fi * fw, 0, fw, fh, 0, -beamH * 0.5, len, beamH);
        } else {
          // Płynne kafelkowanie z lekkim przesunięciem klatki wzdłuż wiązki
          const steps = Math.max(2, Math.ceil(len / segLen));
          const stepW = len / steps;
          for (let s = 0; s < steps; s++) {
            const sfi = (fi + s) % cols;
            ctx.drawImage(beamImg, sfi * fw, 0, fw, fh, s * stepW - 6, -beamH * 0.5, stepW + 12, beamH);
          }
        }
        // Dodatkowa druga warstwa oślepiającego rdzenia przy wysokim naładowaniu
        if (intensity > 0.25) {
          const coreFi = (fi + 3) % cols;
          ctx.globalAlpha = (0.38 + intensity * 0.32) * alphaMul;
          ctx.drawImage(beamImg, coreFi * fw, 0, fw, fh, 0, -beamH * 0.30, len, beamH * 0.60);
        }
        ctx.restore();
      } else {
        ctx.lineCap = "round";
        ctx.globalAlpha = (0.34 + intensity * 0.16) * alphaMul;
        ctx.strokeStyle = b.lowMana ? "#6366f1" : "#9333ea";
        ctx.lineWidth = w * 2.15;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        ctx.globalAlpha = (0.78 + intensity * 0.14) * alphaMul;
        ctx.strokeStyle = b.lowMana ? "#a5b4fc" : "#e879f9";
        ctx.lineWidth = w * 0.96;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        ctx.globalAlpha = 0.96 * alphaMul;
        ctx.strokeStyle = "#fef9c3";
        ctx.lineWidth = Math.max(5, w * (0.36 + intensity * 0.10));
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      }

      // 2. Pędzące wzdłuż promienia iskry pędu
      ctx.fillStyle = "#ffffff";
      for (let i = 0; i < 8; i++) {
        const t = ((time * 2.4 + i / 8) % 1);
        const distAlong = t * len;
        const jitter = Math.sin(time * 38 + i * 2.9) * (w * 0.34);
        const sx = b.x1 + ux * distAlong + nx * jitter;
        const sy = b.y1 + uy * distAlong + ny * jitter;
        ctx.globalAlpha = (1 - t * 0.45) * 0.85 * alphaMul;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.8 + intensity * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 6. Wir u wylotu Kostura (multi-frame PNG arcane_nova)
      const vfxMap = ContentCatalog?.V055_ASSETS?.vfx || {};
      if (vfxMap.arcane_nova) {
        const nfIdx = Math.floor(time * 20) % (vfxMap.arcane_nova.cols || 6);
        this.drawV055Sheet(ctx, vfxMap.arcane_nova, nfIdx, b.x1, b.y1, 78 + intensity * 24, 78 + intensity * 24, { anchorY: 0.5, additive: true, alpha: 0.9 * alphaMul });
      }

      // 7. Rozbłysk ogniskowy + pulsujący pierścień ładowania Supernowej (co 1.2s)
      const fx = Number.isFinite(b.focalX) ? b.focalX : b.x2;
      const fy = Number.isFinite(b.focalY) ? b.focalY : b.y2;
      const flareR = 20 + charge * 26 + intensity * 10;
      const fg = ctx.createRadialGradient(fx, fy, 4, fx, fy, flareR * 1.55);
      fg.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * alphaMul).toFixed(2)})`);
      fg.addColorStop(0.4, `rgba(253, 224, 71, ${(0.70 * alphaMul).toFixed(2)})`);
      fg.addColorStop(0.75, `rgba(192, 132, 252, ${(0.35 * alphaMul).toFixed(2)})`);
      fg.addColorStop(1, "rgba(192, 132, 252, 0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(fx, fy, flareR * 1.55, 0, Math.PI * 2);
      ctx.fill();

      // Pierścień postępu wybuchu Supernowej wokół ogniska
      ctx.globalAlpha = (0.45 + charge * 0.5) * alphaMul;
      ctx.strokeStyle = charge > 0.78 ? "#fef08a" : "#e879f9";
      ctx.lineWidth = 2.5 + charge * 2.5;
      ctx.beginPath();
      ctx.arc(fx, fy, 16 + charge * 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
      ctx.stroke();

      ctx.restore();
    }

    heroSpec(anim, weaponClass = null, moveDirY = 0) {
      switch (anim) {
        case "attack_bow": return { src: "img/player/prototype/hero-weapons-sheet.png", cols: 5, rows: 3, row: 0 };
        case "attack_daggers": return { src: "img/player/prototype/hero-weapons-sheet.png", cols: 5, rows: 3, row: 1 };
        case "attack_warhammer": return { src: "img/player/prototype/hero-weapons-sheet.png", cols: 5, rows: 3, row: 2 };
        case "slash": return { src: "img/player/prototype/hero-combat-sheet.png", cols: 5, rows: 4, row: 1 };
        case "guard": return { src: "img/player/prototype/hero-combat-sheet.png", cols: 5, rows: 4, row: 2 };
        case "thrust": return { src: "img/player/prototype/hero-combat-sheet.png", cols: 5, rows: 4, row: 3 };
        case "cast_lightning": return { src: "img/player/prototype/hero-offensive-magic-sheet.png", cols: 5, rows: 4, row: 0 };
        case "cast_fire": return { src: "img/player/prototype/hero-offensive-magic-sheet.png", cols: 5, rows: 4, row: 1 };
        case "cast_frost": return { src: "img/player/prototype/hero-offensive-magic-sheet.png", cols: 5, rows: 4, row: 2 };
        case "cast_arcane": return { src: "img/player/prototype/hero-offensive-magic-sheet.png", cols: 5, rows: 4, row: 3 };
        case "cast_blood": return { src: "img/player/prototype/hero-utility-sheet.png", cols: 5, rows: 4, row: 0 };
        case "cast_barrier": return { src: "img/player/prototype/hero-utility-sheet.png", cols: 5, rows: 4, row: 1 };
        case "potion": return { src: "img/player/prototype/hero-utility-sheet.png", cols: 5, rows: 4, row: 3 };
        case "walk": {
          // v0.5.5 6-Frame Smooth Run Cycle (100% Consistent Iconic Yellow Face + Big White Eyes + Green Hood!)
          // TODO(NANO_BANANA_SWAP): Rows 0-2 (sword/bow/daggers) are Nano Banana 3 ✅; rows 3-4 (warhammer/staff) await NB3 6f regen
          const dirRowMap = { sword: 0, bow: 1, daggers: 2, warhammer: 3, staff: 4 };
          const dirRow = dirRowMap[weaponClass] !== undefined ? dirRowMap[weaponClass] : 0;
          if (moveDirY > 0.45) {
            return { src: "img/player/prototype/hero-run-se-sheet.png", cols: 4, rows: 5, row: dirRow, walkFps: 12, squareCell: true, isRunCycle: true };
          }
          return { src: "img/player/v3/hero_run_6f.png", cols: 6, rows: 5, row: dirRow, walkFps: 14, squareCell: true, isRunCycle: true };
        }
        case "hurt": return { src: "img/player/prototype/hero-reactions-sheet.png", cols: 5, rows: 5, row: 1 };
        case "dash": return { src: "img/player/prototype/hero-reactions-sheet.png", cols: 5, rows: 5, row: 2 };
        case "death": return { src: "img/player/prototype/hero-reactions-sheet.png", cols: 5, rows: 5, row: 3 };
        case "cheer": return { src: "img/player/prototype/hero-reactions-sheet.png", cols: 5, rows: 5, row: 4 };
        default: {
          if (weaponClass === "bow") return { src: "img/player/prototype/hero-walk-weapons-sheet.png", cols: 5, rows: 4, row: 0, staticFrame: 0, breathe: true };
          if (weaponClass === "daggers") return { src: "img/player/prototype/hero-walk-weapons-sheet.png", cols: 5, rows: 4, row: 1, staticFrame: 0, breathe: true };
          if (weaponClass === "warhammer") return { src: "img/player/prototype/hero-walk-weapons-sheet.png", cols: 5, rows: 4, row: 2, staticFrame: 0, breathe: true };
          if (weaponClass === "staff") return { src: "img/player/prototype/hero-walk-weapons-sheet.png", cols: 5, rows: 4, row: 3, staticFrame: 0, breathe: true };
          return { src: "img/player/prototype/hero-combat-sheet.png", cols: 5, rows: 4, row: 0 };
        }
      }
    }

    _drawWeaponGlowLayer(ctx, wx, wy, radius, mainColor, accentColor, intensity, time, phaseOffset = 0, subColor = null) {
      const pulse = 1 + Math.sin(time * 5.2 + phaseOffset) * 0.12;
      const outerR = Math.max(14, radius * pulse);
      const innerR = Math.max(7, radius * 0.42 * pulse);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      if (subColor) {
        const subR = outerR * 1.15;
        const sg = ctx.createRadialGradient(wx, wy, 2, wx, wy, subR);
        sg.addColorStop(0, hexToRgba(subColor, 0.24 * intensity));
        sg.addColorStop(0.65, hexToRgba(subColor, 0.10 * intensity));
        sg.addColorStop(1, hexToRgba(subColor, 0));
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(wx, wy, subR, 0, Math.PI * 2);
        ctx.fill();
      }

      const og = ctx.createRadialGradient(wx, wy, 2, wx, wy, outerR);
      og.addColorStop(0, hexToRgba(mainColor, 0.44 * intensity));
      og.addColorStop(0.55, hexToRgba(accentColor || mainColor, 0.18 * intensity));
      og.addColorStop(1, hexToRgba(mainColor, 0));
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(wx, wy, outerR, 0, Math.PI * 2);
      ctx.fill();

      const ig = ctx.createRadialGradient(wx, wy, 1, wx, wy, innerR);
      ig.addColorStop(0, hexToRgba(accentColor || "#ffffff", 0.58 * intensity));
      ig.addColorStop(0.65, hexToRgba(mainColor, 0.22 * intensity));
      ig.addColorStop(1, hexToRgba(mainColor, 0));
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(wx, wy, innerR, 0, Math.PI * 2);
      ctx.fill();

      if (intensity >= 0.5) {
        const moteCount = intensity >= 0.85 ? 3 : 2;
        for (let i = 0; i < moteCount; i++) {
          const ang = time * 4.4 + phaseOffset + (i * Math.PI * 2) / moteCount;
          const distR = radius * (0.48 + Math.sin(time * 5.2 + i * 1.7) * 0.12);
          const mx = wx + Math.cos(ang) * distR;
          const my = wy + Math.sin(ang) * distR * 0.78;
          ctx.fillStyle = hexToRgba(i % 2 === 0 ? (accentColor || mainColor) : mainColor, 0.75 * intensity);
          ctx.beginPath();
          ctx.arc(mx, my, 1.8 + intensity * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // v0.9.5 Partia 6: Widoczne gołym okiem sygnatury VFX aktywnych Keystonów Drzewka (60 FPS, 0 shadowBlur/filter!)
    drawHeroKeystoneAuras(ctx, h, time) {
      const eng = this.engine;
      if (!eng || typeof eng.getSkillTreeBonuses !== "function") return;
      const tb = eng.getSkillTreeBonuses();
      const ks = tb && tb.keystones ? tb.keystones : null;
      if (!ks) return;

      // 1. Pakt Szklanego Boga: karmazynowo-złoty pryzmat 4 wirujących odłamków + korona ryzyka
      if (ks.glass_god_pact) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const pulse = 1 + Math.sin(time * 9) * 0.08;
        const gg = ctx.createRadialGradient(h.x, h.y - 44, 6, h.x, h.y - 44, 62 * pulse);
        gg.addColorStop(0, "rgba(251, 113, 133, 0.28)");
        gg.addColorStop(0.55, "rgba(250, 204, 21, 0.16)");
        gg.addColorStop(1, "rgba(225, 29, 72, 0)");
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(h.x, h.y - 44, 62 * pulse, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 4; i++) {
          const ang = time * 2.6 + (i * Math.PI) / 2;
          const sx = h.x + Math.cos(ang) * 48;
          const sy = h.y - 46 + Math.sin(ang) * 20;
          ctx.fillStyle = i % 2 === 0 ? "rgba(251, 113, 133, 0.88)" : "rgba(254, 240, 138, 0.90)";
          ctx.beginPath();
          ctx.moveTo(sx, sy - 7);
          ctx.lineTo(sx + 5, sy);
          ctx.lineTo(sx, sy + 7);
          ctx.lineTo(sx - 5, sy);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Sektor Arcymaga Many (Rezerwuar / Przeciążenie / Umysł Ponad Materią): szafirowy pierścień Many + błysk absorpcji!
      if (ks.mind_over_matter || ks.archmage_reservoir || ks.archmage_overload) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const flash = clamp((h.momFlashTimer || 0) / 0.45, 0, 1);
        const rad = 54 + flash * 14 + Math.sin(time * 5.5) * 2;
        const mg = ctx.createRadialGradient(h.x, h.y - 42, 10, h.x, h.y - 42, rad);
        mg.addColorStop(0, `rgba(56, 189, 248, ${(0.12 + flash * 0.34).toFixed(3)})`);
        mg.addColorStop(0.7, `rgba(99, 102, 241, ${(0.08 + flash * 0.22).toFixed(3)})`);
        mg.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(h.x, h.y - 42, rad, 0, Math.PI * 2);
        ctx.fill();
        if (flash > 0.05) {
          ctx.strokeStyle = `rgba(125, 211, 252, ${(0.45 + flash * 0.5).toFixed(3)})`;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(h.x, h.y - 42, 56 + (1 - flash) * 18, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Żelazna Twierdza: kute półłuki bastionu u stóp
      if (ks.iron_fortress) {
        ctx.save();
        ctx.strokeStyle = "rgba(245, 158, 11, 0.58)";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(h.x, h.y + 4, 52, 19, 0, 0.25, Math.PI - 0.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(h.x, h.y + 4, 52, 19, 0, Math.PI + 0.25, Math.PI * 2 - 0.25);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Przymierze Krwi: karmazynowy krąg ofiary u stóp
      if (ks.blood_covenant) {
        ctx.save();
        ctx.strokeStyle = "rgba(225, 29, 72, 0.65)";
        ctx.lineWidth = 2.0;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = time * 18;
        ctx.beginPath();
        ctx.ellipse(h.x, h.y + 3, 49, 17.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 5. Kowadło Odwetu: żarzące stosy kowadła (1..3 orbitalnych iskierek żaru)
      if (ks.hammer_anvil && (h.anvilStacks || 0) > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const stacks = Math.min(5, h.anvilStacks || 0);
        for (let i = 0; i < stacks; i++) {
          const ang = -time * 3.8 + (i * Math.PI * 2) / stacks;
          const ax = h.x + Math.cos(ang) * 40;
          const ay = h.y - 34 + Math.sin(ang) * 15;
          ctx.fillStyle = "#fb923c";
          ctx.beginPath();
          ctx.arc(ax, ay, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fef08a";
          ctx.beginPath();
          ctx.arc(ax, ay, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 6. Pęd Niszczyciela: kinetyczne łuki pędu w biegu
      if (ks.destroyer_momentum && (h.momentumCharge || 0) >= 0.25) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const ch = clamp(h.momentumCharge || 0, 0, 1);
        const dir = h.vx !== 0 ? (h.vx > 0 ? -1 : 1) : -h.facing;
        ctx.strokeStyle = `rgba(251, 146, 60, ${(0.32 + ch * 0.52).toFixed(3)})`;
        ctx.lineWidth = 2.2;
        for (let i = 0; i < 3; i++) {
          const sy = h.y - 18 - i * 20;
          ctx.beginPath();
          ctx.moveTo(h.x + dir * 22, sy);
          ctx.lineTo(h.x + dir * (44 + ch * 26 + i * 6), sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 7. Alchemik Pędu: szmaragdowo-złota poświata po wypiciu mikstury
      if (ks.alchemist_rush && (h.alchemistRushTimer || 0) > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const fade = clamp((h.alchemistRushTimer || 0) / 0.5, 0.3, 1);
        const ag = ctx.createRadialGradient(h.x, h.y - 40, 8, h.x, h.y - 40, 56);
        ag.addColorStop(0, `rgba(74, 222, 128, ${(0.26 * fade).toFixed(3)})`);
        ag.addColorStop(1, "rgba(74, 222, 128, 0)");
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(h.x, h.y - 40, 56, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 8. Monolit Jednego Zaklęcia: turkusowy krąg skupienia
      if (ks.single_spell_monolith) {
        ctx.save();
        ctx.strokeStyle = "rgba(45, 212, 191, 0.58)";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(h.x, h.y + 4, 56, 20, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawHero(ctx, h, time) {
      const weaponClass = this.engine?.equipment?.weapon?.weaponClass || (this.engine?.equipment?.weapon?.isStaff ? "staff" : null);
      const frenzyStacks = Math.min(5, h.frenzyStacks || 0);
      const hasShadowStep = (h.shadowStepBuff || 0) > 0;
      const glowProfile = typeof this.engine?.getHeroWeaponGlowProfile === "function"
        ? this.engine.getHeroWeaponGlowProfile()
        : null;
      const spellEnchant = (h.spellEnchant && h.spellEnchant.timer > 0) ? h.spellEnchant : null;

      // Soft ambient ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.54)";
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + 4, 40, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Clear player tracking ring (always visible inside massive hordes!)
      ctx.save();
      const ringColor = h.guardActive > 0
        ? "#facc15"
        : hasShadowStep
          ? "#2dd4bf"
          : h.speedBuff > 0
            ? "#38bdf8"
            : frenzyStacks > 0
              ? "#f97316"
              : h.counterBuff > 0
                ? "rgba(250, 204, 21, 0.85)"
                : "rgba(74, 222, 128, 0.62)";
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = h.guardActive > 0 ? 4 : (hasShadowStep || frenzyStacks > 0 ? 3 : 2.5);
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + 3, 45, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Aura Szału Bojowego (Frenzy Stacks 1-5): gold-crimson energy ring + orbiting hot sparks
      if (frenzyStacks > 0) {
        ctx.save();
        const intensity = 0.45 + frenzyStacks * 0.11;
        const pulse = 1 + Math.sin(time * (7 + frenzyStacks * 1.4)) * 0.06;
        const fg = ctx.createRadialGradient(h.x, h.y + 2, 12, h.x, h.y + 2, 58 * pulse);
        fg.addColorStop(0, `rgba(250, 204, 21, ${(intensity * 0.24).toFixed(3)})`);
        fg.addColorStop(0.65, `rgba(239, 68, 68, ${(intensity * 0.32).toFixed(3)})`);
        fg.addColorStop(1, "rgba(239, 68, 68, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(h.x, h.y + 2, 58 * pulse, 21 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = frenzyStacks >= 4 ? "#facc15" : "#ef4444";
        ctx.lineWidth = 1.8 + frenzyStacks * 0.25;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -time * (32 + frenzyStacks * 10);
        ctx.beginPath();
        ctx.ellipse(h.x, h.y + 2, 53 * pulse, 19 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Orbiting crimson-gold frenzy sparks
        const sparkCount = frenzyStacks + 2;
        for (let i = 0; i < sparkCount; i++) {
          const ang = time * (3.2 + frenzyStacks * 0.45) + (i * Math.PI * 2) / sparkCount;
          const sx = h.x + Math.cos(ang) * 46;
          const sy = h.y - 36 + Math.sin(ang) * 16 - Math.sin(time * 5 + i) * 8;
          ctx.fillStyle = i % 2 === 0 ? "#fef08a" : "#fb7185";
          ctx.beginPath();
          ctx.arc(sx, sy, 2.3 + (i % 2) * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Krok Cienia (Shadow Step): cool turquoise phasing aura & speed streaks
      if (hasShadowStep) {
        ctx.save();
        const sg = ctx.createRadialGradient(h.x, h.y - 44, 6, h.x, h.y - 44, 62);
        sg.addColorStop(0, "rgba(45, 212, 191, 0.28)");
        sg.addColorStop(0.65, "rgba(56, 189, 248, 0.14)");
        sg.addColorStop(1, "rgba(45, 212, 191, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(h.x, h.y - 44, 62, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(94, 234, 212, 0.72)";
        ctx.lineWidth = 2.4;
        const dir = h.vx !== 0 ? (h.vx > 0 ? -1 : 1) : -h.facing;
        for (let i = 0; i < 4; i++) {
          const sy = h.y - 16 - i * 20 + Math.sin(time * 20 + i * 1.4) * 3;
          ctx.beginPath();
          ctx.moveTo(h.x + dir * 20, sy);
          ctx.lineTo(h.x + dir * (58 + (i % 2) * 16), sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Speed flask cyan wind streaks when moving
      if (h.speedBuff > 0 && (Math.abs(h.vx) > 10 || Math.abs(h.vy) > 10)) {
        ctx.save();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.58)";
        ctx.lineWidth = 2.5;
        const dir = h.vx >= 0 ? -1 : 1;
        for (let i = 0; i < 3; i++) {
          const sy = h.y - 24 - i * 22 + Math.sin(time * 18 + i) * 3;
          ctx.beginPath();
          ctx.moveTo(h.x + dir * 24, sy);
          ctx.lineTo(h.x + dir * (56 + i * 10), sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Kastety THC (Mocarz): pulsing emerald-gold "lighter" smoke & energy aura while thcBuffTimer > 0 (zero shadowBlur!)
      if ((h.thcBuffTimer || 0) > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const pulse = 1 + Math.sin(time * 14) * 0.10;
        const fade = clamp((h.thcBuffTimer || 0) / 0.25, 0.35, 1.0);
        const auraR = 66 * pulse;
        const mg = ctx.createRadialGradient(h.x, h.y - 42, 8, h.x, h.y - 42, auraR);
        mg.addColorStop(0, `rgba(74, 222, 128, ${(0.34 * fade).toFixed(3)})`);
        mg.addColorStop(0.55, `rgba(250, 204, 21, ${(0.22 * fade).toFixed(3)})`);
        mg.addColorStop(1, "rgba(16, 185, 129, 0)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(h.x, h.y - 42, auraR, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < 6; i++) {
          const ang = time * 4.2 + (i * Math.PI * 2) / 6;
          const rise = (time * 28 + i * 11) % 36;
          const wx = h.x + Math.cos(ang) * (24 + (i % 2) * 10);
          const wy = h.y - 18 - rise;
          const wr = 7 + Math.sin(time * 8 + i) * 2.5;
          ctx.fillStyle = i % 2 === 0
            ? `rgba(74, 222, 128, ${(0.28 * fade).toFixed(3)})`
            : `rgba(250, 204, 21, ${(0.24 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(wx, wy, wr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Golden hexagonal ward shield while Guard / Parry [SPACJA] is active
      if (typeof this.drawHeroKeystoneAuras === "function") this.drawHeroKeystoneAuras(ctx, h, time);
      if (h.guardActive > 0) {
        ctx.save();
        const isParryWindow = (h.guardElapsed !== undefined ? h.guardElapsed : ((h.guardWindowDuration || 0.55) - h.guardActive)) <= (h.guardParryWindow || 0.26);
        const r = (isParryWindow ? 64 : 58) + Math.sin(time * 18) * 3;
        ctx.strokeStyle = isParryWindow ? "rgba(250, 204, 21, 0.96)" : "rgba(56, 189, 248, 0.85)";
        ctx.fillStyle = isParryWindow ? "rgba(250, 204, 21, 0.14)" : "rgba(56, 189, 248, 0.08)";
        ctx.lineWidth = isParryWindow ? 3.6 : 2.6;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3 + time * 1.4;
          const px = h.x + Math.cos(ang) * r;
          const py = h.y - 48 + Math.sin(ang) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (h.barrier > 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(96, 165, 250, 0.72)";
        ctx.fillStyle = "rgba(56, 189, 248, 0.06)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(h.x, h.y - 50, 56 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // v0.5.0 Running Leg Fix: while sprinting, keep legs striding continuously via distance-driven walkPhase, uniform 128px height, walkBob & lean!
      const effectiveAnim = (h.isMoving && h.anim === "idle") ? "walk" : h.anim;
      const spec = this.heroSpec(effectiveAnim, weaponClass, h.moveDirY || 0);
      const sheet = this.getImg(spec.src);
      const cols = spec.cols || 5;
      const dw = 128;
      const dh = 128;
      const fps = spec.walkFps || (effectiveAnim === "idle" ? 6 : effectiveAnim === "walk" ? 12 : effectiveAnim === "attack_daggers" ? 18 : 14);
      const frame = spec.staticFrame !== undefined
        ? spec.staticFrame
        : (spec.isRunCycle || effectiveAnim === "walk")
          ? (Math.floor(h.walkPhase || 0) % cols)
          : (Math.floor(h.animTimer * fps) % cols);
      const breatheWave = spec.breathe ? Math.sin(time * 3.4) : 0;
      const scaleY = spec.breathe ? (1 + breatheWave * 0.026) : 1;
      const scaleX = spec.breathe ? (1 - breatheWave * 0.012) : 1;
      const drawFacing = h.isMoving ? (h.bodyFacing || h.facing || 1) : (h.facing || 1);
      const walkBob = h.isMoving ? (-Math.abs(Math.sin((h.walkPhase || 0) * Math.PI * 0.5)) * 7.5) : 0;
      const runLean = h.isMoving ? clamp((h.vx || 0) / 340, -1, 1) * 0.085 : 0;
      const isAttackAnim = ["attack_bow", "attack_daggers", "attack_warhammer", "slash", "thrust"].includes(h.anim);
      const weaponGlowAnchor = (glowProfile || spellEnchant)
        ? getHeroWeaponAnchorOffset(weaponClass, drawFacing, isAttackAnim)
        : null;
      const enchantAlpha = spellEnchant
        ? clamp(spellEnchant.timer / Math.max(0.1, spellEnchant.maxTimer || 1.85), 0.30, 1.0)
        : 0;
      const glowMainColor = spellEnchant ? spellEnchant.color : glowProfile?.color;
      const glowAccentColor = spellEnchant ? spellEnchant.accent : glowProfile?.accent;
      const glowIntensity = Math.max(
        glowProfile ? glowProfile.intensity : 0,
        spellEnchant ? (0.68 + 0.32 * enchantAlpha) : 0
      );

      if (weaponGlowAnchor && glowIntensity > 0) {
        const pulse = 1 + Math.sin(time * 5.2) * 0.11;
        const haloX = h.x + weaponGlowAnchor.x * 0.65;
        const haloY = h.y + walkBob + weaponGlowAnchor.y;
        const haloR = weaponGlowAnchor.radius * 1.48 * pulse;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const hg = ctx.createRadialGradient(haloX, haloY, 4, haloX, haloY, haloR);
        hg.addColorStop(0, hexToRgba(glowMainColor, 0.25 * glowIntensity));
        hg.addColorStop(0.55, hexToRgba(glowAccentColor || glowMainColor, 0.11 * glowIntensity));
        hg.addColorStop(1, hexToRgba(glowMainColor, 0));
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(haloX, haloY, haloR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (sheet && sheet.complete && sheet.naturalWidth > 0) {
        const fw = sheet.naturalWidth / cols;
        const fh = sheet.naturalHeight / spec.rows;

        // Ghostly turquoise afterimage during Shadow Step
        if (hasShadowStep) {
          ctx.save();
          ctx.translate(h.x - clamp(h.vx * 0.045, -20, 20), h.y - clamp(h.vy * 0.03, -10, 10) + walkBob);
          ctx.globalAlpha = 0.32;
          ctx.scale((drawFacing < 0 ? -1 : 1) * scaleX, scaleY);
          ctx.drawImage(sheet, frame * fw, spec.row * fh, fw, fh, -dw / 2, -dh + 12, dw, dh);
          ctx.restore();
        }

        ctx.save();
        ctx.translate(h.x, h.y + walkBob);
        if (runLean) ctx.rotate(runLean);
        if (h.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) {
          ctx.globalAlpha = 0.78;
        }
        ctx.scale((drawFacing < 0 ? -1 : 1) * scaleX, scaleY);
        ctx.drawImage(sheet, frame * fw, spec.row * fh, fw, fh, -dw / 2, -dh + 12, dw, dh);
        if (this._damageFlash > 0.22) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = clamp((this._damageFlash - 0.2) * 0.85, 0.12, 0.55);
          ctx.drawImage(sheet, frame * fw, spec.row * fh, fw, fh, -dw / 2, -dh + 12, dw, dh);
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      if (weaponGlowAnchor && glowIntensity > 0) {
        const subCol = (spellEnchant && glowProfile && glowProfile.color !== glowMainColor) ? glowProfile.color : null;
        this._drawWeaponGlowLayer(
          ctx,
          h.x + weaponGlowAnchor.x,
          h.y + walkBob + weaponGlowAnchor.y,
          weaponGlowAnchor.radius,
          glowMainColor,
          glowAccentColor,
          glowIntensity,
          time,
          0,
          subCol
        );
        if (weaponGlowAnchor.secondaryX !== undefined) {
          this._drawWeaponGlowLayer(
            ctx,
            h.x + weaponGlowAnchor.secondaryX,
            h.y + walkBob + weaponGlowAnchor.secondaryY,
            weaponGlowAnchor.radius * 0.82,
            glowMainColor,
            glowAccentColor,
            glowIntensity * 0.85,
            time,
            1.9,
            subCol
          );
        }
      }

      // Clean overhead HP + Animated Damage Trail + Barrier bar
      const bw = 86, bx = h.x - bw / 2, by = h.y - 122;
      const hpRatio = clamp(h.hp / Math.max(1, h.maxHp), 0, 1);
      const trailRatio = clamp(this._heroHpTrail / Math.max(1, h.maxHp), hpRatio, 1);

      ctx.save();
      drawRoundedRect(ctx, bx - 1.5, by - 1.5, bw + 3, 11, 4);
      ctx.fillStyle = "rgba(8, 6, 16, 0.88)";
      ctx.fill();
      ctx.strokeStyle = hpRatio < 0.32 ? "#fb7185" : "rgba(250, 204, 21, 0.5)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      if (trailRatio > hpRatio + 0.005) {
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(bx, by, bw * trailRatio, 8);
      }
      ctx.fillStyle = hpRatio < 0.32 ? "#ef4444" : "#22c55e";
      ctx.fillRect(bx, by, bw * hpRatio, 8);
      if (h.barrier > 0) {
        ctx.fillStyle = "#93c5fd";
        ctx.fillRect(bx, by, bw * clamp(h.barrier / Math.max(1, h.maxHp), 0, 1), 3.2);
      }

      // Frenzy stack markers (1-5 glowing crimson-gold diamonds beneath HP bar)
      if (frenzyStacks > 0) {
        const pipSpacing = 12;
        const startX = h.x - ((5 - 1) * pipSpacing) / 2;
        const pipY = by + 15;
        for (let i = 0; i < 5; i++) {
          const active = i < frenzyStacks;
          const px = startX + i * pipSpacing;
          ctx.beginPath();
          ctx.moveTo(px, pipY - 4);
          ctx.lineTo(px + 4, pipY);
          ctx.lineTo(px, pipY + 4);
          ctx.lineTo(px - 4, pipY);
          ctx.closePath();
          ctx.fillStyle = active ? (i >= 3 ? "#facc15" : "#ef4444") : "rgba(15, 11, 28, 0.72)";
          ctx.strokeStyle = active ? "#fef08a" : "rgba(148, 163, 184, 0.35)";
          ctx.lineWidth = 1.1;
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();

      // v0.9.6 STYL MIECZA: WIR OSTRZY (Cyclone 360°!) — wieloklatkowy arkusz PNG 6×1 (0 shadowBlur!)
      if ((h.cycloneActiveTimer || 0) > 0) {
        const cycAlpha = clamp((h.cycloneActiveTimer || 0) / 0.25, 0.2, 1.0);
        const cycRad = Math.max(105, Math.min(260, h.cycloneRadius || 165));
        const spin = h.cycloneSpinAngle || (time * 16.5);
        const cy = h.y - 26;
        const cycMeta = typeof this.getV070SheetMeta === "function"
          ? this.getV070SheetMeta("vfx", "sword_cyclone_sheet")
          : null;
        const cycImg = (cycMeta && !cycMeta.isFallback && typeof this.getImg === "function") ? this.getImg(cycMeta.src) : null;
        const cycReady = Boolean(cycImg && cycImg.complete && cycImg.naturalWidth > 0);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        if (cycReady) {
          const cols = Math.max(1, cycMeta.cols || 6);
          const fi = Math.floor(time * (cycMeta.fps || 18)) % cols;
          const fw = cycImg.naturalWidth / cols;
          const fh = cycImg.naturalHeight;
          const drawD = cycRad * 2.22;
          ctx.translate(h.x, cy);
          ctx.scale(1, 0.66); // Perspektywa 2.5D areny
          ctx.rotate(spin * 0.55);
          ctx.globalAlpha = 0.94 * cycAlpha;
          ctx.drawImage(cycImg, fi * fw, 0, fw, fh, -drawD * 0.5, -drawD * 0.5, drawD, drawD);
          // Lekka kontrująca druga warstwa dla soczystej głębi wiru ostrzy
          const fi2 = (fi + 3) % cols;
          ctx.rotate(1.05);
          ctx.globalAlpha = 0.42 * cycAlpha;
          ctx.drawImage(cycImg, fi2 * fw, 0, fw, fh, -drawD * 0.44, -drawD * 0.44, drawD * 0.88, drawD * 0.88);
        } else {
          // Fallback proceduralny wyłącznie przed załadowaniem arkusza
          const cg = ctx.createRadialGradient(h.x, cy, cycRad * 0.22, h.x, cy, cycRad);
          cg.addColorStop(0, "rgba(251, 113, 133, 0)");
          cg.addColorStop(0.68, `rgba(251, 113, 133, ${(0.18 * cycAlpha).toFixed(3)})`);
          cg.addColorStop(0.92, `rgba(248, 250, 252, ${(0.32 * cycAlpha).toFixed(3)})`);
          cg.addColorStop(1, "rgba(248, 250, 252, 0)");
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.ellipse(h.x, cy, cycRad, cycRad * 0.50, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.lineCap = "round";
          for (let k = 0; k < 3; k++) {
            const a0 = spin + (k * Math.PI * 2) / 3;
            const a1 = a0 + 1.45;
            const rx = cycRad * (0.94 - k * 0.12);
            const ry = rx * 0.48;
            ctx.strokeStyle = k === 0 ? "#fb7185" : k === 1 ? "#f8fafc" : "#fef08a";
            ctx.globalAlpha = cycAlpha * (0.82 - k * 0.14);
            ctx.lineWidth = 10 - k * 2.2;
            ctx.beginPath();
            ctx.ellipse(h.x, cy, rx, ry, 0, a0, a1);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // v0.9.5 Compact Hero Overhead Status Badges directly above HP bar (ZERO shadowBlur!)
      if (typeof this.drawHeroStatusBadges === "function") {
        this.drawHeroStatusBadges(ctx, h, by);
      } else {
        _drawHeroStatusBadgesOnCtx(ctx, h, by);
      }
    }

    _collectHeroStatusBadges(h) {
      return _collectHeroStatusBadges(h);
    }

    drawHeroStatusBadges(ctx, h, hpBarY) {
      return _drawHeroStatusBadgesOnCtx(ctx, h, hpBarY);
    }

    drawEnemy(ctx, e, time, focusId, vdt, hero) {
      const isBoss = e.rarity === "boss";
      const isChamp = e.rarity === "rare";
      const isMagic = e.rarity === "magic";
      const isDamaged = e.hp < e.maxHp - 0.5;
      const isFocused = e.id === focusId;
      const distToHero = hero ? Math.hypot(e.x - hero.x, e.y - hero.y) : 0;
      const showBar = !isBoss && (
        isChamp ||
        isDamaged ||
        isFocused ||
        e.es > 0 ||
        (isMagic ? distToHero < 280 : distToHero < 185)
      );

      // Smooth enemy HP damage trail (only tracked when bar is shown or enemy took damage)
      let trailHp = this._enemyHpTrail.get(e);
      if (trailHp === undefined || trailHp < e.hp) {
        trailHp = e.hp;
      } else if (trailHp > e.hp) {
        trailHp += (e.hp - trailHp) * Math.min(1, vdt * 6.5);
      }
      if (isDamaged || trailHp > e.hp + 0.5) {
        this._enemyHpTrail.set(e, trailHp);
      }

      // Ground shadow
      ctx.fillStyle = isBoss ? "rgba(0,0,0,0.62)" : "rgba(0,0,0,0.46)";
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 3, e.size * 0.31, e.size * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();

      // v0.5.0 Dedicated Treasure Goblin Sprite + Golden Sparkle Ring!
      if (e.isTreasureGoblin) {
        ctx.save();
        const hop = -Math.abs(Math.sin(time * 14)) * 10;
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 3, 42, 15, 0, 0, Math.PI * 2);
        ctx.stroke();
        const gImg = this.getImg("img/props/treasure_goblin.png");
        if (gImg && gImg.complete && gImg.naturalWidth > 0) {
          ctx.translate(e.x, e.y + hop);
          ctx.scale(e.facing < 0 ? -1 : 1, 1);
          ctx.drawImage(gImg, -48, -88, 96, 96);
          if (e.hitFlash > 0) {
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = 0.55;
            ctx.drawImage(gImg, -48, -88, 96, 96);
          }
        }
        ctx.restore();
        const gRatio = clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
        ctx.fillStyle = "rgba(8,6,18,0.9)";
        ctx.fillRect(e.x - 36, e.y - 98, 72, 7);
        ctx.fillStyle = "#facc15";
        ctx.fillRect(e.x - 35, e.y - 97, 70 * gRatio, 5);
        return;
      }

      // v0.5.0 Executioner Contract crimson-gold countdown ring!
      if (e.isExecutionerTarget) {
        ctx.save();
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 3.5;
        ctx.setLineDash([10, 6]);
        ctx.lineDashOffset = -time * 48;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 4, e.size * 0.56, e.size * 0.21, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Distinct ground auras so Boss & Champions pop immediately inside 60–75 mob hordes
      if (isBoss) {
        const bCol = e.phase2 ? "#ef4444" : (e.bossData?.color || "#f87171");
        const pulse = 1 + Math.sin(time * (e.phase2 ? 9.5 : 5.2)) * (e.phase2 ? 0.09 : 0.06);
        ctx.save();
        ctx.fillStyle = e.phase2 ? "rgba(220, 38, 38, 0.28)" : "rgba(220, 38, 38, 0.16)";
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 4, e.size * 0.46 * pulse, e.size * 0.17 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = bCol;
        ctx.lineWidth = e.phase2 ? 4.2 : 3.2;
        ctx.stroke();

        ctx.strokeStyle = e.phase2 ? "rgba(250, 204, 21, 0.96)" : "rgba(254, 240, 138, 0.78)";
        ctx.lineWidth = e.phase2 ? 2.6 : 1.8;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -time * (e.phase2 ? 64 : 36);
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 4, e.size * (e.phase2 ? 0.58 : 0.54), e.size * (e.phase2 ? 0.22 : 0.2), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (e.phase2) {
          ctx.globalCompositeOperation = "lighter";
          const p2g = ctx.createRadialGradient(e.x, e.y - e.size * 0.42, 12, e.x, e.y - e.size * 0.42, e.size * 0.56 * pulse);
          p2g.addColorStop(0, "rgba(250, 204, 21, 0.28)");
          p2g.addColorStop(0.55, "rgba(239, 68, 68, 0.20)");
          p2g.addColorStop(1, "rgba(220, 38, 38, 0)");
          ctx.fillStyle = p2g;
          ctx.beginPath();
          ctx.arc(e.x, e.y - e.size * 0.42, e.size * 0.56 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (isChamp) {
        const isBerserk = Boolean(e._isBerserk);
        const pulse = 1 + Math.sin(time * (isBerserk ? 12 : 6)) * (isBerserk ? 0.11 : 0.07);
        ctx.save();
        ctx.fillStyle = isBerserk ? "rgba(220, 38, 38, 0.28)" : "rgba(250, 204, 21, 0.16)";
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 3, e.size * (isBerserk ? 0.50 : 0.44) * pulse, e.size * (isBerserk ? 0.19 : 0.16) * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isBerserk ? "#ef4444" : "#facc15";
        ctx.lineWidth = isBerserk ? 3.8 : 3;
        ctx.stroke();

        ctx.strokeStyle = isBerserk ? "rgba(252, 165, 165, 0.90)" : "rgba(254, 240, 138, 0.72)";
        ctx.lineWidth = isBerserk ? 2.2 : 1.5;
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = -time * (isBerserk ? 54 : 28);
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 3, e.size * (isBerserk ? 0.58 : 0.52), e.size * (isBerserk ? 0.22 : 0.19), 0, 0, Math.PI * 2);
        ctx.stroke();
        if (isBerserk) {
          // Rising crimson rage halo behind enraged champion (zero shadowBlur)
          ctx.globalCompositeOperation = "lighter";
          const rg = ctx.createRadialGradient(e.x, e.y - e.size * 0.42, 6, e.x, e.y - e.size * 0.42, e.size * 0.56 * pulse);
          rg.addColorStop(0, "rgba(239, 68, 68, 0.36)");
          rg.addColorStop(0.6, "rgba(220, 38, 38, 0.16)");
          rg.addColorStop(1, "rgba(220, 38, 38, 0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(e.x, e.y - e.size * 0.42, e.size * 0.56 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (e.allyHasteAura) {
        ctx.save();
        ctx.strokeStyle = "#818cf8";
        ctx.lineWidth = 2;
        const pulse = 1 + Math.sin(time * 6) * 0.06;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 3, e.size * 0.4 * pulse, e.size * 0.15 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (isMagic) {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.78)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 3, e.size * 0.35, e.size * 0.13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Subtle colored elite-variant aura at feet when e.sprites.tint is set
      if (e.sprites && e.sprites.tint && !isBoss && !isChamp) {
        ctx.save();
        const tintCol = e.sprites.tint;
        const tintPulse = 1 + Math.sin(time * 5.2 + e.id) * 0.05;
        const tg = ctx.createRadialGradient(e.x, e.y + 3, 4, e.x, e.y + 3, e.size * 0.42 * tintPulse);
        tg.addColorStop(0, tintCol);
        tg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 3, e.size * 0.42 * tintPulse, e.size * 0.15 * tintPulse, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = tintCol;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 3, e.size * 0.36 * tintPulse, e.size * 0.13 * tintPulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Fast, filter-free chill frost ring at enemy feet
      if (e.chillTimer > 0) {
        ctx.strokeStyle = "rgba(103, 232, 249, 0.65)";
        ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 3, e.size * 0.34, e.size * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Animated rotating Focus Target Reticle
      if (isFocused) {
        ctx.save();
        ctx.translate(e.x, e.y - e.size * 0.42);
        ctx.rotate(time * 1.6);
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, e.size * 0.37, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Sprite draw (zero expensive ctx.filter — uses fast additive flash for hit feedback!)
      ctx.save();
      ctx.translate(e.x, e.y);

      if (isBoss && e.bossData) {
        const isUfo = e.bossData.id === "UfoLichwaly";
        const hoverY = isUfo ? Math.sin(time * 3.2) * 7 - 12 : 0;
        const walkBob = !isUfo ? (-Math.abs(Math.sin(e.walkPhase || 0)) * 7) : 0;
        const lungeMag = (!isUfo && e.anim === "attack") ? Math.sin(clamp((e.animTimer || 0) / 0.56, 0, 1) * Math.PI) * 18 : 0;

        // Boss 5: Orbitalne UFO Lichwały — Pulsing Tractor Beam & Back Orbital Rings
        if (isUfo) {
          const beamPulse = 0.75 + Math.sin(time * 6.5) * 0.25;
          const beamTopY = -e.size * 0.42 + hoverY;
          const beamGrad = ctx.createLinearGradient(0, beamTopY, 0, 14);
          beamGrad.addColorStop(0, `rgba(56, 189, 248, ${(0.55 * beamPulse).toFixed(3)})`);
          beamGrad.addColorStop(0.55, `rgba(34, 211, 238, ${(0.24 * beamPulse).toFixed(3)})`);
          beamGrad.addColorStop(1, "rgba(250, 204, 21, 0.04)");
          ctx.save();
          ctx.fillStyle = beamGrad;
          ctx.beginPath();
          ctx.moveTo(-26, beamTopY);
          ctx.lineTo(26, beamTopY);
          ctx.lineTo(82, 10);
          ctx.lineTo(-82, 10);
          ctx.closePath();
          ctx.fill();

          // Rising gravitational light motes inside tractor beam
          for (let i = 0; i < 6; i++) {
            const ph = (time * 0.9 + i * 0.17) % 1;
            const my = 6 - ph * (e.size * 0.46);
            const mx = Math.sin(time * 4 + i * 2.2) * (52 * (1 - ph * 0.6));
            ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
            ctx.fillStyle = i % 2 === 0 ? "#67e8f9" : "#fef08a";
            ctx.beginPath();
            ctx.arc(mx, my, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }

          // Back half of gold-cyan orbital rings
          ctx.globalAlpha = 0.72;
          ctx.save();
          ctx.translate(0, -e.size * 0.52 + hoverY);
          ctx.rotate(-0.22);
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, 0, e.size * 0.64, e.size * 0.18, 0, Math.PI, Math.PI * 2);
          ctx.stroke();

          ctx.rotate(0.42);
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, e.size * 0.58, e.size * 0.16, 0, Math.PI, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          ctx.restore();
        }

        ctx.save();
        if (lungeMag) ctx.translate((e.facing < 0 ? -1 : 1) * lungeMag, 0);
        const shouldFlip = e.bossData.facesLeft ? (e.facing > 0) : (e.facing < 0);
        if (!isUfo && shouldFlip) ctx.scale(-1, 1);
        if (!isUfo && e.anim === "special") {
          const crouch = Math.sin(clamp((e.animTimer || 0) / 0.85, 0, 1) * Math.PI);
          ctx.scale(1 + crouch * 0.08, 1 - crouch * 0.07);
        }

        let sheetSrc = e.bossData.idleSheet || e.bossData.idle;
        let frames = e.bossData.idleFrames || 1;
        if (e.anim === "special") {
          if (e.bossData.specialSheet) {
            sheetSrc = e.bossData.specialSheet;
            frames = e.bossData.specialFrames || 2;
          } else if (e.bossData.attackSheet) {
            sheetSrc = e.bossData.attackSheet;
            frames = e.bossData.attackFrames || 3;
          }
        } else if (e.anim === "attack" && e.bossData.attackSheet) {
          sheetSrc = e.bossData.attackSheet;
          frames = e.bossData.attackFrames || 3;
        }
        let img = this.getImg(sheetSrc);
        if ((!img || !img.complete || img.naturalWidth <= 0) && e.bossData.idle && sheetSrc !== e.bossData.idle) {
          sheetSrc = e.bossData.idle;
          frames = 1;
          img = this.getImg(sheetSrc);
        }
        if (img && img.complete && img.naturalWidth > 0) {
          frames = Math.max(1, frames);
          const fw = img.naturalWidth / frames;
          const fh = img.naturalHeight;
          let frame = 0;
          if (frames > 1) {
            if (e.anim === "attack" || e.anim === "special") {
              const dur = e.anim === "special" ? 0.85 : 0.56;
              const prog = clamp((e.animTimer || 0) / dur, 0, 0.999);
              frame = Math.min(frames - 1, Math.floor(prog * frames));
            } else {
              frame = Math.floor(time * 6) % frames;
            }
          }
          const dw = e.size * (fw / Math.max(1, fh));
          const bobY = isUfo ? hoverY : walkBob;
          const drawX = -dw / 2;
          const drawY = -e.size + 16 + bobY;
          ctx.drawImage(img, frame * fw, 0, fw, fh, drawX, drawY, dw, e.size);
          if (e.hitFlash > 0) {
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = clamp(e.hitFlash * 5, 0.28, 0.72);
            ctx.drawImage(img, frame * fw, 0, fw, fh, drawX, drawY, dw, e.size);
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1;
          }
        }
        ctx.restore();

        // Boss 5: Front Orbital Rings & Orbiting Cosmic Energy Stars!
        if (isUfo) {
          ctx.save();
          ctx.translate(0, -e.size * 0.52 + hoverY);

          ctx.save();
          ctx.rotate(-0.22);
          ctx.strokeStyle = "#67e8f9";
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, e.size * 0.64, e.size * 0.18, 0, 0, Math.PI);
          ctx.stroke();

          ctx.rotate(0.42);
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, e.size * 0.58, e.size * 0.16, 0, 0, Math.PI);
          ctx.stroke();
          ctx.restore();

          // Orbiting cosmic energy stars circling the UFO
          for (let i = 0; i < 4; i++) {
            const ang = time * 2.9 + (i * Math.PI) / 2;
            const sx = Math.cos(ang) * e.size * 0.62;
            const sy = Math.sin(ang) * e.size * 0.24;
            const col = i % 2 === 0 ? "#fef08a" : "#67e8f9";
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(sx, sy - 7);
            ctx.lineTo(sx + 2.2, sy - 2.2);
            ctx.lineTo(sx + 7, sy);
            ctx.lineTo(sx + 2.2, sy + 2.2);
            ctx.lineTo(sx, sy + 7);
            ctx.lineTo(sx - 2.2, sy + 2.2);
            ctx.lineTo(sx - 7, sy);
            ctx.lineTo(sx - 2.2, sy - 2.2);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      } else if (e.sprites) {
        const sp = e.sprites;
        const sheetSrc = sp.sheet || sp.idle;
        const strip = this.getImg(sheetSrc);
        if (strip && strip.complete && strip.naturalWidth > 0) {
          const fw = sp.frameWidth || 256;
          const fh = sp.frameHeight || 256;
          const totalFrames = sp.frames || Math.max(1, Math.floor(strip.naturalWidth / fw));
          const isAttackPose = e.anim === "attack" || e.anim === "special" || (e.chargeTimer || 0) > 0 || (e.aimTimer || 0) > 0 || (e.fuseTimer || 0) > 0;
          const isMoving = distToHero > (e.range || 90) * 0.9 && (e.stunTimer || 0) <= 0 && (e.aimTimer || 0) <= 0 && (e.chargeTelegraph || 0) <= 0 && (e.fuseTimer || 0) <= 0;

          let frame = 0;
          let walkBob = 0;
          if (totalFrames >= 3 && isAttackPose) {
            frame = 2; // Attack / Charge / Special frame (sx = 512)
          } else if (totalFrames >= 2 && isMoving) {
            frame = Math.floor(e.animTimer * 6.5) % 2; // Smooth 0 <-> 1 march cycle
            walkBob = -Math.abs(Math.sin(e.animTimer * 10)) * 3;
          } else {
            frame = 0; // Idle / Stance frame (sx = 0)
          }

          // v2 sheets have facesLeft: true -> flip horizontally ONLY when facing right (e.facing > 0)!
          const facesLeft = sp.facesLeft !== false;
          const shouldFlip = facesLeft ? (e.facing > 0) : (e.facing < 0);
          if (shouldFlip) ctx.scale(-1, 1);

          const drawSz = e.size;
          if ((e.rollTimer || 0) > 0 && e.role === "roller") {
            ctx.translate(0, -drawSz * 0.44);
            ctx.rotate(e.rollSpinAngle || 0);
            ctx.translate(0, drawSz * 0.44);
          }
          const dx = -drawSz / 2;
          const dy = -drawSz + 14 + walkBob;
          ctx.drawImage(strip, frame * fw, 0, fw, fh, dx, dy, drawSz, drawSz);

          const flashAlpha = e.hitFlash > 0
            ? clamp(e.hitFlash * 5, 0.25, 0.68)
            : (e.fuseTimer || 0) > 0
              ? (0.28 + Math.abs(Math.sin(time * 24)) * 0.42)
              : 0;
          if (flashAlpha > 0) {
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = flashAlpha;
            ctx.drawImage(strip, frame * fw, 0, fw, fh, dx, dy, drawSz, drawSz);
          }
        }
      } else {
        const st = ["attack", "hurt", "special"].includes(e.anim) ? e.anim : "idle";
        const strip = this.getImg(`img/enemies/animated/${e.key}_${st}.png`);
        if (strip && strip.complete && strip.naturalWidth > 0) {
          const frames = Math.max(1, Math.round(strip.naturalWidth / 256));
          const fw = strip.naturalWidth / frames;
          const frame = Math.floor(e.animTimer * (st === "attack" ? 12 : 7)) % frames;
          if (e.facing > 0) ctx.scale(-1, 1);
          ctx.drawImage(strip, frame * fw, 0, fw, strip.naturalHeight, -e.size / 2, -e.size + 14, e.size, e.size);
          if (e.hitFlash > 0) {
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = clamp(e.hitFlash * 5, 0.25, 0.68);
            ctx.drawImage(strip, frame * fw, 0, fw, strip.naturalHeight, -e.size / 2, -e.size + 14, e.size, e.size);
          }
        }
      }
      ctx.restore();

      // In-world visual overlays for new v0.3.0 statuses (Bleed / Shock / Sunder / Stun)
      const bodyMidY = e.y - e.size * 0.42;
      if ((e.bleedStacks || 0) > 0) {
        ctx.save();
        const drops = Math.min(4, 1 + e.bleedStacks);
        for (let i = 0; i < drops; i++) {
          const ph = (time * 1.9 + e.id * 0.37 + i * 0.31) % 1;
          const bx = e.x + Math.sin(e.id + i * 2.4) * (e.size * 0.2);
          const by = bodyMidY - 8 + ph * (e.size * 0.46);
          ctx.globalAlpha = (1 - ph) * 0.92;
          ctx.fillStyle = i % 2 === 0 ? "#e11d48" : "#fb7185";
          ctx.beginPath();
          ctx.moveTo(bx, by - 4.5);
          ctx.quadraticCurveTo(bx + 3.2, by + 1, bx, by + 4.2);
          ctx.quadraticCurveTo(bx - 3.2, by + 1, bx, by - 4.5);
          ctx.fill();
        }
        ctx.restore();
      }
      if ((e.shockTimer || 0) > 0) {
        ctx.save();
        const r = e.size * 0.28;
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        for (let i = 0; i < 2; i++) {
          const seed = Math.floor(time * 16) + e.id * 7 + i * 13;
          const a1 = ((seed * 1.7) % 6.28);
          const a2 = a1 + 1.8 + ((seed % 3) * 0.4);
          const x1 = e.x + Math.cos(a1) * r;
          const y1 = bodyMidY + Math.sin(a1) * r * 0.85;
          const x2 = e.x + Math.cos(a2) * r;
          const y2 = bodyMidY + Math.sin(a2) * r * 0.85;
          const mx = (x1 + x2) * 0.5 + (((seed % 5) - 2) * 5);
          const my = (y1 + y2) * 0.5 + ((((seed >> 1) % 5) - 2) * 5);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(mx, my);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.restore();
      }
      if ((e.sunderStacks || 0) > 0) {
        const lib = getIconLib();
        const sx = e.x + e.size * 0.26;
        const sy = bodyMidY - 8 + Math.sin(time * 6 + e.id) * 2;
        ctx.save();
        ctx.fillStyle = "rgba(124, 45, 18, 0.86)";
        ctx.strokeStyle = "#f97316";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sx, sy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (lib) lib.drawOnCanvas(ctx, "sunder", sx, sy, 13, "#fb923c");
        ctx.restore();
      }
      if ((e.stunTimer || 0) > 0) {
        ctx.save();
        const headY = e.y - e.size * 0.76;
        ctx.strokeStyle = "rgba(254, 240, 138, 0.55)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(e.x, headY, 20, 6.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 3; i++) {
          const ang = time * 6.5 + (i * Math.PI * 2) / 3;
          const sx = e.x + Math.cos(ang) * 20;
          const sy = headY + Math.sin(ang) * 6.5;
          ctx.fillStyle = i === 0 ? "#ffffff" : "#fde047";
          ctx.beginPath();
          ctx.moveTo(sx, sy - 4.2);
          ctx.lineTo(sx + 1.4, sy - 1.2);
          ctx.lineTo(sx + 4.2, sy);
          ctx.lineTo(sx + 1.4, sy + 1.2);
          ctx.lineTo(sx, sy + 4.2);
          ctx.lineTo(sx - 1.4, sy + 1.2);
          ctx.lineTo(sx - 4.2, sy);
          ctx.lineTo(sx - 1.4, sy - 1.2);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      if ((e.cursedGroundTimer || 0) > 0) {
        ctx.save();
        const pulse = 1 + Math.sin(time * 7 + e.id) * 0.08;
        ctx.strokeStyle = "rgba(192, 132, 252, 0.72)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 2, e.size * 0.28 * pulse, e.size * 0.12 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 2; k++) {
          const ph = (time * 1.4 + e.id * 0.2 + k * 0.5) % 1;
          ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
          ctx.fillStyle = "#e879f9";
          ctx.beginPath();
          ctx.arc(e.x + (k === 0 ? -12 : 12), bodyMidY + 14 - ph * 34, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Overhead HP Bar + Damage Trail + Status Badges (clutter-free for 60–75 mob hordes!)
      const barY = e.y - e.size * 0.86;
      if (showBar) {
        const bw = isChamp ? 88 : isMagic ? 62 : 44;
        const bh = isChamp ? 8 : 5;
        const bx = e.x - bw / 2;
        const hpRatio = clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
        const trRatio = clamp(trailHp / Math.max(1, e.maxHp), hpRatio, 1);

        ctx.fillStyle = "rgba(6, 4, 14, 0.86)";
        ctx.fillRect(bx - 1, barY - 1, bw + 2, bh + 2);
        if (isChamp) {
          ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(bx - 1.5, barY - 1.5, bw + 3, bh + 3);
        }
        if (trRatio > hpRatio + 0.01) {
          ctx.fillStyle = "#fef08a";
          ctx.fillRect(bx, barY, bw * trRatio, bh);
        }
        ctx.fillStyle = isChamp ? "#facc15" : isMagic ? "#38bdf8" : "#ef4444";
        ctx.fillRect(bx, barY, bw * hpRatio, bh);

        if (e.es > 0) {
          ctx.fillStyle = "#93c5fd";
          ctx.fillRect(bx, barY - 4, bw * clamp(e.es / Math.max(1, e.maxEs), 0, 1), 3);
        }
        const isPred = Boolean(e.isApexPredator || e.role === "apex_predator");
        const isExposed = (e.exposedTimer || 0) > 0;
        const isCcBroken = isPred && (e.predatorCcLockTimer || 0) > 0;
        if (isChamp || e.role === "commander" || isPred || isExposed || (e.pinballStunTimer || 0) > 0) {
          ctx.save();
          const parts = [];
          if (e.role === "commander") parts.push((e.cmdOrderTelegraph || 0) > 0 ? "ROZKAZ — PRZERWIJ!" : "DOWÓDCA");
          if (isPred) parts.push(e.key === "phantom_interceptor" ? "ŁOWCA WIDMO" : "DRAPIEŻCA");
          if (isChamp && e.mods.length > 0) parts.push(e.mods.map((m) => m.name).join(" • "));
          if (isExposed) parts.push("ODSŁONIĘTY +50% DMG");
          else if ((e.pinballStunTimer || 0) > 0) parts.push("PINBALL +50% DMG");
          else if (isCcBroken) parts.push("PĘD ZŁAMANY");
          const txt = parts.join(" • ");
          ctx.font = '700 12px "Inter", system-ui, sans-serif';
          const tw = ctx.measureText(txt).width + 26;
          drawRoundedRect(ctx, e.x - tw / 2, barY - 27, tw, 20, 5);
          ctx.fillStyle = "rgba(20, 12, 34, 0.92)";
          ctx.fill();
          ctx.strokeStyle = (isExposed || (e.pinballStunTimer || 0) > 0)
            ? "#fde047"
            : isPred ? (e.key === "phantom_interceptor" ? "#c084fc" : "#fb7185") : "rgba(250, 204, 21, 0.86)";
          ctx.lineWidth = 1.5;
          ctx.stroke();

          const lib = getIconLib();
          const badgeIcon = (isExposed || (e.pinballStunTimer || 0) > 0) ? "stun" : isPred ? "speed" : "crown";
          if (lib) lib.drawOnCanvas(ctx, badgeIcon, e.x - tw / 2 + 11, barY - 17, 12, isPred && !isExposed ? "#fb7185" : "#facc15");

          ctx.fillStyle = isExposed ? "#fef08a" : isPred ? "#fda4af" : "#fef08a";
          ctx.textAlign = "center";
          ctx.fillText(txt, e.x + 6, barY - 12.5);
          ctx.restore();
        }
      }

      const hasOverheadBadge = isChamp || e.role === "commander" || Boolean(e.isApexPredator || e.role === "apex_predator") || (e.exposedTimer || 0) > 0 || (e.pinballStunTimer || 0) > 0;
      const statusY = hasOverheadBadge ? barY - 38 : showBar ? barY - 13 : barY - 4;
      this.drawEnemyStatuses(ctx, e, time, statusY);
    }

    drawEnemyStatuses(ctx, e, time, y) {
      const statuses = [];
      if (e.burnTimer > 0) statuses.push({ icon: "fire", color: "#fb923c", bg: "rgba(154, 52, 18, 0.88)" });
      if (e.chillTimer > 0) statuses.push({ icon: "ice", color: "#67e8f9", bg: "rgba(12, 74, 110, 0.88)" });
      if (e.poisonStacks > 0) statuses.push({ icon: "poison", color: "#4ade80", bg: "rgba(20, 83, 45, 0.88)", count: e.poisonStacks });
      if ((e.bleedStacks || 0) > 0) statuses.push({ icon: "bleed", color: "#fb7185", bg: "rgba(136, 19, 55, 0.9)", count: e.bleedStacks });
      if ((e.shockTimer || 0) > 0) statuses.push({ icon: "lightning", color: "#fde047", bg: "rgba(113, 63, 18, 0.9)" });
      if ((e.sunderStacks || 0) > 0) statuses.push({ icon: "sunder", color: "#fb923c", bg: "rgba(124, 45, 18, 0.9)", count: e.sunderStacks });
      if ((e.exposedTimer || 0) > 0) statuses.push({ icon: "target", color: "#fde047", bg: "rgba(161, 98, 7, 0.94)" });
      if (e.stunTimer > 0) statuses.push({ icon: "stun", color: "#fef08a", bg: "rgba(113, 63, 18, 0.9)" });

      if (statuses.length === 0) return;

      const lib = getIconLib();
      const spacing = 22;
      const startX = e.x - ((statuses.length - 1) * spacing) / 2;

      ctx.save();
      statuses.forEach((st, idx) => {
        const sx = startX + idx * spacing;
        const bob = Math.sin(time * 7 + idx) * 1.4;
        ctx.fillStyle = st.bg;
        ctx.strokeStyle = st.color;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(sx, y + bob, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const drawn = lib && lib.drawOnCanvas(ctx, st.icon, sx, y + bob, 13, st.color);
        if (!drawn) {
          ctx.fillStyle = st.color;
          ctx.beginPath();
          ctx.arc(sx, y + bob, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (st.count && st.count > 1) {
          ctx.fillStyle = "#fff";
          ctx.font = '700 10px "Inter", sans-serif';
          ctx.textAlign = "center";
          ctx.fillText(String(st.count), sx + 7, y + bob + 8);
        }
      });
      ctx.restore();
    }

    drawCorpse(ctx, c) {
      const pct = 1 - clamp(c.life / c.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = clamp((c.life / c.maxLife) * 1.4, 0, 1);
      ctx.translate(c.x, c.y);
      if (c.bossData) {
        if (c.bossData.idleSheet && c.bossData.isPlaceholderArt === false) {
          const strip = this.getImg(c.bossData.idleSheet);
          if (strip && strip.complete && strip.naturalWidth > 0) {
            const frames = Math.max(1, c.bossData.idleFrames || 4);
            const fw = strip.naturalWidth / frames;
            const fh = strip.naturalHeight;
            const facesLeft = c.bossData.facesLeft !== false;
            const shouldFlip = facesLeft ? (c.facing > 0) : (c.facing < 0);
            if (shouldFlip) ctx.scale(-1, 1);
            const fall = Math.min(1, pct * 2.2);
            ctx.rotate(fall * 0.45);
            ctx.scale(1, Math.max(0.48, 1 - fall * 0.42));
            ctx.drawImage(strip, 0, 0, fw, fh, -c.size / 2, -c.size + 14, c.size, c.size);
          }
        } else {
          const img = this.getImg(c.bossData.hurt || c.bossData.idle);
          if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, -c.size / 2, -c.size + 14, c.size, c.size);
        }
      } else if (c.sprites) {
        const sp = c.sprites;
        const strip = this.getImg(sp.sheet || sp.idle);
        if (strip && strip.complete && strip.naturalWidth > 0) {
          const fw = sp.frameWidth || 256;
          const fh = sp.frameHeight || 256;
          const facesLeft = sp.facesLeft !== false;
          const shouldFlip = facesLeft ? (c.facing > 0) : (c.facing < 0);
          if (shouldFlip) ctx.scale(-1, 1);
          // Smooth collapse & flatten onto stone floor
          const fall = Math.min(1, pct * 2.2);
          ctx.rotate(fall * 0.48);
          ctx.scale(1, Math.max(0.45, 1 - fall * 0.45));
          ctx.drawImage(strip, 0, 0, fw, fh, -c.size / 2, -c.size + 14, c.size, c.size);
        }
      } else {
        const strip = this.getImg(`img/enemies/animated/${c.key}_death.png`);
        if (strip && strip.complete && strip.naturalWidth > 0) {
          const frames = Math.max(1, Math.round(strip.naturalWidth / 256));
          const frame = Math.min(frames - 1, Math.floor(pct * frames));
          if (c.facing > 0) ctx.scale(-1, 1);
          ctx.drawImage(strip, frame * 256, 0, 256, strip.naturalHeight, -c.size / 2, -c.size + 14, c.size, c.size);
        }
      }
      ctx.restore();
    }

    drawLoot(ctx, d, time) {
      const rarityKey = d.rarityKey || (d.kind === "gold" ? "gold" : d.kind === "rune" ? "rune" : d.kind === "ember" ? "ember" : d.kind === "essence" ? "essence" : d.item?.rarityKey || "common");
      const isGold = d.kind === "gold" || rarityKey === "gold";
      const isRune = d.kind === "rune" || rarityKey === "rune";
      const isSkillGem = isRune && d.gemKind === "skill";
      const isSupportGem = isRune && !isSkillGem;
      const isEmber = d.kind === "ember" || rarityKey === "ember";
      const isEssence = d.kind === "essence" || rarityKey === "essence";
      const isForgeCurrency = isEmber || isEssence;
      const isUnique = rarityKey === "unique" || Boolean(d.item?.isUnique);
      const isEmpowered = Boolean(d.isEmpowered || d.item?.isEmpowered);
      const isLegendary = rarityKey === "legendary" || isUnique;
      const isBeamTier = rarityKey === "rare" || rarityKey === "epic" || isLegendary || isRune || isEmpowered || isForgeCurrency;
      const isDualAura = rarityKey === "epic" || isLegendary || isRune || isEmpowered;

      const dy = d.y - d.z;
      const heightRatio = clamp(1 - d.z / 150, 0.38, 1);
      const bob = d.z <= 1 ? Math.sin(time * 4.2 + d.id * 1.7) * (isGold ? 1.8 : 2.8) : 0;
      const spriteSize = isGold ? 36 : isSkillGem ? 46 : isSupportGem ? 38 : isForgeCurrency ? 42 : 46;
      const spriteCenterY = dy - spriteSize * 0.44 + bob;
      const spriteTopY = spriteCenterY - spriteSize * 0.5;

      // 1. Soft 2.5D oval floor shadow scaling with bounce height d.z
      ctx.save();
      const shadowRx = (isGold ? 15 : 21) * heightRatio;
      const shadowRy = (isGold ? 5.5 : 7.5) * heightRatio;
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.52 * heightRatio).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y + 3, shadowRx, shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Pulsing rarity aura ring on the stone floor (stronger & dual-layered for epic / legendary / rune)
      ctx.save();
      const auraPulse = 1 + Math.sin(time * (isLegendary ? 7 : 5) + d.id) * 0.08;
      const baseRx = isDualAura ? 26 : isBeamTier ? 21 : isGold ? 15 : 18;
      const baseRy = baseRx * 0.38;

      const floorGlow = ctx.createRadialGradient(d.x, d.y + 2, 2, d.x, d.y + 2, baseRx * 1.25 * auraPulse);
      floorGlow.addColorStop(0, d.color);
      floorGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.globalAlpha = (isDualAura ? 0.36 : isBeamTier ? 0.24 : 0.14) * heightRatio;
      ctx.fillStyle = floorGlow;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y + 2, baseRx * 1.25 * auraPulse, baseRy * 1.25 * auraPulse, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = (isDualAura ? 0.88 : isBeamTier ? 0.68 : 0.42) * heightRatio;
      ctx.strokeStyle = d.color;
      ctx.lineWidth = isDualAura ? 2.1 : 1.5;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y + 2, baseRx * auraPulse, baseRy * auraPulse, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (isDualAura) {
        const waveP = (time * (isLegendary ? 0.95 : 0.72) + (d.id % 11) * 0.17) % 1;
        const outerRx = baseRx * (0.95 + waveP * 0.75);
        const outerRy = outerRx * 0.38;
        ctx.globalAlpha = (1 - waveP) * (isLegendary ? 0.8 : 0.58) * heightRatio;
        ctx.lineWidth = isLegendary ? 2.2 : 1.6;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y + 2, outerRx, outerRy, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = 0.62 * heightRatio;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y + 2, baseRx * 0.62 * auraPulse, baseRy * 0.62 * auraPulse, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Slim, juicy PoE light pillar with rising sparkles for rare / epic / legendary / rune
      ctx.save();
      const beamH = d.beamHeight || (isLegendary ? 235 : isDualAura ? 175 : isBeamTier ? 120 : 48);
      const beamPulse = 0.72 + Math.sin(time * 5.5 + d.id) * 0.18;
      if (isBeamTier) {
        const outerW = isLegendary ? 34 : isDualAura ? 26 : 19;
        const innerW = isLegendary ? 7.5 : isDualAura ? 5.5 : 3.8;

        const outerG = ctx.createLinearGradient(d.x, dy, d.x, dy - beamH);
        outerG.addColorStop(0, d.color);
        outerG.addColorStop(0.55, d.color);
        outerG.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = (isLegendary ? 0.42 : isDualAura ? 0.34 : 0.25) * beamPulse;
        ctx.fillStyle = outerG;
        ctx.fillRect(d.x - outerW / 2, dy - beamH, outerW, beamH);

        const coreG = ctx.createLinearGradient(d.x, dy, d.x, dy - beamH * 0.94);
        coreG.addColorStop(0, "#ffffff");
        coreG.addColorStop(0.22, d.color);
        coreG.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = (isLegendary ? 0.92 : isDualAura ? 0.78 : 0.64) * beamPulse;
        ctx.fillStyle = coreG;
        ctx.fillRect(d.x - innerW / 2, dy - beamH * 0.94, innerW, beamH * 0.94);

        const sparkCount = isLegendary ? 7 : isDualAura ? 5 : 3;
        for (let i = 0; i < sparkCount; i++) {
          const phase = (time * (0.55 + (i % 3) * 0.14) + d.id * 0.31 + i * (1 / sparkCount)) % 1;
          const sy = dy - 10 - phase * (beamH * 0.88);
          const sx = d.x + Math.sin(time * 3.4 + d.id + i * 2.1) * (outerW * 0.42);
          const sr = (isLegendary ? 2.4 : 1.9) * (1 - phase * 0.55);
          ctx.globalAlpha = Math.sin(phase * Math.PI) * (isLegendary ? 0.95 : 0.8);
          ctx.fillStyle = i % 2 === 0 ? "#ffffff" : d.color;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const softH = Math.min(beamH, 46);
        const softG = ctx.createLinearGradient(d.x, dy, d.x, dy - softH);
        softG.addColorStop(0, d.color);
        softG.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = 0.2 * beamPulse;
        ctx.fillStyle = softG;
        ctx.fillRect(d.x - 8, dy - softH, 16, softH);
      }
      ctx.restore();

      // 4. Crisp Pixel-Art Ground Sprite with rarity glow/outline (no ctx.filter)
      const iconSrc = d.icon || d.item?.icon || (isGold ? "img/icons/ui/coins.png" : null);
      const spriteImg = this.getImg(iconSrc);

      ctx.save();
      ctx.imageSmoothingEnabled = false;

      const backGlowR = spriteSize * (isDualAura ? 0.72 : 0.58);
      const backGlow = ctx.createRadialGradient(d.x, spriteCenterY, 3, d.x, spriteCenterY, backGlowR);
      backGlow.addColorStop(0, isDualAura ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.26)");
      backGlow.addColorStop(0.45, d.color);
      backGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.globalAlpha = isLegendary ? 0.72 : isDualAura ? 0.56 : isBeamTier ? 0.44 : 0.28;
      ctx.fillStyle = backGlow;
      ctx.beginPath();
      ctx.arc(d.x, spriteCenterY, backGlowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Distinct silhouette bezel for Skill Gems (octagonal gold-crowned crystal) vs Support Gems (round silver-teal medallion)
      if (isSkillGem) {
        const octR = spriteSize * 0.54;
        const rot = Math.sin(time * 1.6 + d.id) * 0.14;
        ctx.save();
        ctx.translate(d.x, spriteCenterY);
        ctx.rotate(rot);
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
          const px = Math.cos(ang) * octR;
          const py = Math.sin(ang) * octR;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = "rgba(18, 10, 34, 0.82)";
        ctx.fill();
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.strokeStyle = d.color || "#c084fc";
        ctx.lineWidth = 1.1;
        ctx.scale(0.84, 0.84);
        ctx.stroke();
        ctx.restore();
      } else if (isSupportGem) {
        const orbR = spriteSize * 0.50;
        ctx.save();
        ctx.beginPath();
        ctx.arc(d.x, spriteCenterY, orbR, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(8, 22, 28, 0.78)";
        ctx.fill();
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.strokeStyle = d.color || "#2dd4bf";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(d.x, spriteCenterY, orbR * 0.82, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (spriteImg && spriteImg.complete && spriteImg.naturalWidth > 0) {
        const aspect = spriteImg.naturalWidth / Math.max(1, spriteImg.naturalHeight);
        let drawW = spriteSize;
        let drawH = spriteSize;
        if (aspect > 1) drawH = spriteSize / aspect;
        else if (aspect < 1) drawW = spriteSize * aspect;

        const dx = Math.round(d.x - drawW / 2);
        const dTop = Math.round(spriteCenterY - drawH / 2);
        ctx.drawImage(spriteImg, dx, dTop, Math.round(drawW), Math.round(drawH));
      } else {
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, spriteCenterY, isGold ? 6 : 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(d.x, spriteCenterY, isGold ? 2.4 : 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 5. Clean rounded loot nameplate safely above the ground sprite (never obscures item!)
      const cleanLabel = stripEmojiPrefix(d.label);
      ctx.save();
      ctx.font = isDualAura ? '700 15px "Inter", system-ui, sans-serif' : '600 14px "Inter", system-ui, sans-serif';
      const labelH = isGold ? 23 : 26;
      const padLeft = 26;
      const padRight = 10;
      const tw = ctx.measureText(cleanLabel).width + padLeft + padRight;
      const lx = clamp(d.x - tw / 2, 12, WORLD_W - tw - 12);
      const ly = spriteTopY - labelH - 8;

      drawRoundedRect(ctx, lx, ly, tw, labelH, 6);
      ctx.fillStyle = isLegendary ? "rgba(26, 14, 6, 0.94)" : "rgba(10, 8, 20, 0.92)";
      ctx.fill();
      ctx.strokeStyle = d.color;
      ctx.lineWidth = isLegendary ? 2.4 : isDualAura ? 2.0 : 1.4;
      ctx.stroke();

      const lib = getIconLib();
      const lootIco = isGold ? "gold" : isEmber ? "fire" : (isRune || isEssence) ? "rune" : isLegendary ? "crown" : "chest";
      if (lib) lib.drawOnCanvas(ctx, lootIco, lx + 13, ly + labelH / 2, 14, d.color);

      ctx.fillStyle = isLegendary ? "#fef08a" : d.color;
      ctx.textAlign = "left";
      ctx.fillText(cleanLabel, lx + padLeft - 2, ly + (isGold ? 16 : 18));
      ctx.restore();
    }

    computeEdgeIndicators(eng) {
      const viewW = CANVAS_W / CAMERA_ZOOM;
      const viewH = CANVAS_H / CAMERA_ZOOM;
      const leftEdge = this.camX + 24;
      const rightEdge = this.camX + viewW - 24;
      const topEdge = this.camY + 24;
      const botEdge = this.camY + viewH - 24;
      const isOffscreen = (x, y) => (x < leftEdge || x > rightEdge || y < topEdge || y > botEdge);

      const candidates = [];
      let visibleEnemies = 0;
      const offscreenEnemies = [];
      for (const e of (eng.enemies || [])) {
        if (isOffscreen(e.x, e.y)) {
          offscreenEnemies.push(e);
          if (e.rarity === "boss") {
            candidates.push({ prio: 100, wx: e.x, wy: e.y, label: "BOSS", color: "#f87171", icon: "skull" });
          } else if (e.rarity === "rare" || e.role === "commander") {
            candidates.push({
              prio: 72,
              wx: e.x,
              wy: e.y,
              label: e.role === "commander" ? "DOWÓDCA" : "CZEMPION",
              color: "#facc15",
              icon: "crown"
            });
          }
        } else {
          visibleEnemies++;
        }
      }

      if (eng.exitPortal && isOffscreen(eng.exitPortal.x, eng.exitPortal.y)) {
        candidates.push({
          prio: 98,
          wx: eng.exitPortal.x,
          wy: eng.exitPortal.y,
          label: "PORTAL WYJŚCIA",
          color: "#38bdf8",
          icon: "portal"
        });
      }

      if (eng.arenaClearPhase === "cleanup") {
        let addedCleanup = 0;
        for (const e of offscreenEnemies) {
          if (!e || e.hp <= 0) continue;
          if (e.rarity === "boss" || e.rarity === "rare" || e.role === "commander") continue;
          candidates.push({
            prio: 86,
            wx: e.x,
            wy: e.y,
            label: "WRÓG",
            color: addedCleanup % 2 === 0 ? "#fb7185" : "#f59e0b",
            icon: "sword",
            isCleanupArrow: true
          });
          addedCleanup++;
        }
      } else if (visibleEnemies === 0 && offscreenEnemies.length > 0 && !candidates.some((c) => c.prio >= 72)) {
        let nearest = offscreenEnemies[0];
        let bestD = Infinity;
        for (const e of offscreenEnemies) {
          const dd = dist(eng.hero.x, eng.hero.y, e.x, e.y);
          if (dd < bestD) { bestD = dd; nearest = e; }
        }
        candidates.push({
          prio: 50,
          wx: nearest.x,
          wy: nearest.y,
          label: `HORDA (${offscreenEnemies.length})`,
          color: "#c4b5fd",
          icon: "horde"
        });
      }

      if (eng.activeMapEvent && isOffscreen(eng.activeMapEvent.x, eng.activeMapEvent.y)) {
        candidates.push({
          prio: 84,
          wx: eng.activeMapEvent.x,
          wy: eng.activeMapEvent.y,
          label: "ZDARZENIE",
          color: eng.activeMapEvent.color || "#38bdf8",
          icon: "portal"
        });
      }
      if (eng.breach && isOffscreen(eng.breach.x, eng.breach.y)) {
        candidates.push({
          prio: 82,
          wx: eng.breach.x,
          wy: eng.breach.y,
          label: "WYŁOM",
          color: "#c084fc",
          icon: "portal"
        });
      }
      if (eng.hasMapMod("ancient_caches") && Array.isArray(eng.mapModState?.ancientCaches)) {
        for (const c of eng.mapModState.ancientCaches) {
          if (!c.opened && isOffscreen(c.x, c.y)) {
            candidates.push({ prio: 66, wx: c.x, wy: c.y, label: "SKRYTKA", color: "#facc15", icon: "chest" });
          }
        }
      }
      for (const l of (eng.lootDrops || [])) {
        const rk = l.rarityKey || l.item?.rarityKey;
        const isValuable = Boolean(l.isGem || l.isRune || l.isEmpowered || l.item?.isEmpowered || rk === "unique" || rk === "legendary");
        if (!isValuable || !isOffscreen(l.x, l.y)) continue;
        let label = "POŚWIATA";
        let color = "#facc15";
        let icon = "sparkle";
        let prio = 78;
        if (rk === "unique") { label = "UNIKAT"; color = "#f97316"; icon = "crown"; prio = 96; }
        else if (rk === "legendary") { label = "LEGENDA"; color = "#facc15"; icon = "crown"; prio = 92; }
        else if (l.isGem || l.isRune) { label = "KLEJNOT"; color = "#2dd4bf"; icon = "rune"; prio = 88; }
        candidates.push({ prio, wx: l.x, wy: l.y, label, color, icon });
      }

      candidates.sort((a, b) => b.prio - a.prio);
      const picked = candidates.slice(0, 5);
      const cx = CANVAS_W * 0.5;
      const cy = CANVAS_H * 0.5;
      const minX = 28;
      const maxX = CANVAS_W - 28;
      const minY = 76;
      const maxY = CANVAS_H - 122;

      return picked.map((c, idx) => {
        const sx = (c.wx - this.camX) * CAMERA_ZOOM;
        const sy = (c.wy - this.camY) * CAMERA_ZOOM;
        let dx = sx - cx;
        let dy = sy - cy;
        if (Math.hypot(dx, dy) < 1) dx = 1;
        const tx = dx > 0 ? (maxX - cx) / dx : dx < 0 ? (minX - cx) / dx : Infinity;
        const ty = dy > 0 ? (maxY - cy) / dy : dy < 0 ? (minY - cy) / dy : Infinity;
        const t = Math.min(tx, ty);
        const edge = tx <= ty ? (dx > 0 ? "right" : "left") : (dy > 0 ? "bottom" : "top");
        let px = clamp(cx + dx * t, minX, maxX);
        let py = clamp(cy + dy * t, minY, maxY);
        // Never collide with top-right 196x112 minimap (x=1072..1268, y=56..168)
        if (edge === "right" || (px >= CANVAS_W - 236 && py < 184)) {
          py = Math.max(py, 184 + (idx % 3) * 30);
          py = Math.min(py, maxY);
        }
        return { ...c, edge, screenX: px, screenY: py };
      });
    }

    drawEdgeIndicators(ctx, eng, time) {
      const indicators = this.computeEdgeIndicators(eng);
      if (!indicators || indicators.length === 0) return;
      const lib = getIconLib();

      for (const info of indicators) {
        const pulse = Math.sin(time * 8) * 3.5;
        let x = info.screenX;
        let y = info.screenY;
        if (info.edge === "left") x += pulse;
        else if (info.edge === "right") x -= pulse;
        else if (info.edge === "top") y += pulse;
        else y -= pulse;

        ctx.save();
        ctx.font = '700 12px "Inter", system-ui, sans-serif';
        const tw = ctx.measureText(info.label).width + 28;
        let bx = x - tw / 2;
        let by = y - 13;
        if (info.edge === "left") bx = x + 14;
        else if (info.edge === "right") bx = x - 14 - tw;
        else if (info.edge === "top") by = y + 14;
        else if (info.edge === "bottom") by = y - 40;
        bx = clamp(bx, 18, CANVAS_W - tw - 18);
        by = clamp(by, 66, CANVAS_H - 132);
        if (bx + tw > 1064 && by < 184) by = 184;

        // Directional chevron arrow pointer (zero shadowBlur!)
        const dirAng = Math.atan2(
          (info.wy - this.camY) * CAMERA_ZOOM - (by + 13),
          (info.wx - this.camX) * CAMERA_ZOOM - (bx + tw / 2)
        );
        const arrowX = clamp(x, 16, CANVAS_W - 16);
        const arrowY = clamp(y, 64, CANVAS_H - 114);
        ctx.save();
        ctx.translate(arrowX, arrowY);
        ctx.rotate(dirAng);
        ctx.fillStyle = info.color;
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-4, -8);
        ctx.lineTo(0, 0);
        ctx.lineTo(-4, 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        drawRoundedRect(ctx, bx, by, tw, 26, 7);
        ctx.fillStyle = "rgba(14, 10, 26, 0.92)";
        ctx.fill();
        ctx.strokeStyle = info.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        if (lib) lib.drawOnCanvas(ctx, info.icon, bx + 13, by + 13, 14, info.color);

        ctx.fillStyle = info.color;
        ctx.textAlign = "left";
        ctx.fillText(info.label, bx + 23, by + 17.5);
        ctx.restore();
      }
    }

    drawMinimap(ctx, eng, time) {
      const mx = 1072;
      const my = 56;
      const mw = 196;
      const mh = 112;
      const pad = 8;
      const ix = mx + pad;
      const iy = my + pad;
      const iw = mw - pad * 2;
      const ih = mh - pad * 2;
      const mapW = Math.max(1, ARENA_BOX.maxX - ARENA_BOX.minX);
      const mapH = Math.max(1, ARENA_BOX.maxY - ARENA_BOX.minY);
      const toMiniX = (wx) => ix + clamp((wx - ARENA_BOX.minX) / mapW, 0, 1) * iw;
      const toMiniY = (wy) => iy + clamp((wy - ARENA_BOX.minY) / mapH, 0, 1) * ih;

      ctx.save();
      drawRoundedRect(ctx, mx, my, mw, mh, 9);
      ctx.fillStyle = "rgba(8, 6, 18, 0.86)";
      ctx.fill();

      // Forged top/bottom minimap accent from V070_ASSETS.ui.minimap_frame
      const frameEntry = ContentCatalog?.V070_ASSETS?.ui?.minimap_frame;
      const frameSrc = frameEntry ? ((!frameEntry.needsNanoBanana && frameEntry.targetSrc) ? frameEntry.targetSrc : frameEntry.fallbackSrc) : null;
      const frameImg = frameSrc ? this.getImg(frameSrc) : null;
      if (frameImg && frameImg.complete && frameImg.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.drawImage(frameImg, mx - 4, my - 4, mw + 8, 14);
        ctx.drawImage(frameImg, mx - 4, my + mh - 10, mw + 8, 14);
        ctx.restore();
      }
      ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Act II Topology silhouette on minimap (islands, plateaus, clock ring & bridges)
      const act2Mini = getAct2Biomes();
      if (act2Mini && eng.act2State) {
        const topo = act2Mini.getTopology(eng.act2State.biomeId);
        if (topo) {
          const sxScale = iw / mapW;
          const syScale = ih / mapH;
          ctx.save();
          ctx.beginPath();
          ctx.rect(ix, iy, iw, ih);
          ctx.clip();
          // Bridges
          ctx.strokeStyle = "rgba(250, 204, 21, 0.42)";
          ctx.lineCap = "round";
          for (const br of (topo.bridges || [])) {
            ctx.lineWidth = Math.max(3, br.halfW * 2 * Math.min(sxScale, syScale));
            ctx.beginPath();
            ctx.moveTo(toMiniX(br.x1), toMiniY(br.y1));
            ctx.lineTo(toMiniX(br.x2), toMiniY(br.y2));
            ctx.stroke();
          }
          // Walkable platforms (rects, rings, ellipses)
          ctx.fillStyle = "rgba(148, 163, 184, 0.24)";
          for (const r of (topo.rects || [])) {
            ctx.fillRect(toMiniX(r.x1), toMiniY(r.y1), (r.x2 - r.x1) * sxScale, (r.y2 - r.y1) * syScale);
          }
          for (const rg of (topo.rings || [])) {
            ctx.beginPath();
            ctx.ellipse(toMiniX(rg.x), toMiniY(rg.y), rg.outerRx * sxScale, rg.outerRy * syScale, 0, 0, Math.PI * 2);
            ctx.ellipse(toMiniX(rg.x), toMiniY(rg.y), rg.innerRx * sxScale, rg.innerRy * syScale, 0, 0, Math.PI * 2, true);
            ctx.fill("evenodd");
          }
          for (const el of (topo.ellipses || [])) {
            ctx.beginPath();
            ctx.ellipse(toMiniX(el.x), toMiniY(el.y), el.rx * sxScale, el.ry * syScale, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Camera viewport indicator
      const viewW = CANVAS_W / CAMERA_ZOOM;
      const viewH = CANVAS_H / CAMERA_ZOOM;
      const vx1 = toMiniX(this.camX);
      const vy1 = toMiniY(this.camY);
      const vx2 = toMiniX(this.camX + viewW);
      const vy2 = toMiniY(this.camY + viewH);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = 1;
      ctx.strokeRect(vx1, vy1, Math.max(8, vx2 - vx1), Math.max(6, vy2 - vy1));

      // Hard obstacles
      ctx.fillStyle = "rgba(148, 163, 184, 0.72)";
      for (const pr of (eng.arenaProps || [])) {
        if (!pr || !pr.active || !pr.isObstacle) continue;
        ctx.fillRect(toMiniX(pr.x) - 2, toMiniY(pr.y) - 2, 4, 4);
      }

      // Caches & Active Events
      if (eng.hasMapMod("ancient_caches") && Array.isArray(eng.mapModState?.ancientCaches)) {
        ctx.fillStyle = "#facc15";
        for (const c of eng.mapModState.ancientCaches) {
          if (!c.opened) ctx.fillRect(toMiniX(c.x) - 2.5, toMiniY(c.y) - 2.5, 5, 5);
        }
      }
      if (eng.activeMapEvent) {
        ctx.fillStyle = eng.activeMapEvent.color || "#38bdf8";
        ctx.fillRect(toMiniX(eng.activeMapEvent.x) - 3, toMiniY(eng.activeMapEvent.y) - 3, 6, 6);
      }

      // Valuable loot
      for (const l of (eng.lootDrops || [])) {
        const rk = l.rarityKey || l.item?.rarityKey;
        const isVal = Boolean(l.isGem || l.isRune || l.isEmpowered || l.item?.isEmpowered || rk === "unique" || rk === "legendary");
        if (!isVal) continue;
        ctx.fillStyle = rk === "unique" ? "#f97316" : (l.isGem || l.isRune) ? "#2dd4bf" : "#facc15";
        ctx.fillRect(toMiniX(l.x) - 2, toMiniY(l.y) - 2, 4, 4);
      }

      // Enemies (Boss > Commander/Rare > Normal)
      for (const e of (eng.enemies || [])) {
        const ex = toMiniX(e.x);
        const ey = toMiniY(e.y);
        if (e.rarity === "boss") {
          ctx.fillStyle = "#ef4444";
          ctx.fillRect(ex - 4, ey - 4, 8, 8);
        } else if (e.isApexPredator || e.role === "apex_predator") {
          ctx.fillStyle = e.key === "phantom_interceptor" ? "#d946ef" : "#fb7185";
          ctx.beginPath();
          ctx.moveTo(ex, ey - 4);
          ctx.lineTo(ex + 4, ey);
          ctx.lineTo(ex, ey + 4);
          ctx.lineTo(ex - 4, ey);
          ctx.closePath();
          ctx.fill();
        } else if (e.rarity === "rare" || e.role === "commander") {
          ctx.fillStyle = "#facc15";
          ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
        } else {
          ctx.fillStyle = "rgba(248, 113, 113, 0.72)";
          ctx.fillRect(ex - 1, ey - 1, 2, 2);
        }
      }

      // Exit Portal glowing marker on Minimap
      if (eng.exitPortal) {
        const px = toMiniX(eng.exitPortal.x);
        const py = toMiniY(eng.exitPortal.y);
        const pPulse = 6.5 + Math.sin(time * 7) * 2;
        const pGlow = ctx.createRadialGradient(px, py, 1, px, py, pPulse * 1.4);
        pGlow.addColorStop(0, "rgba(103, 232, 249, 0.95)");
        pGlow.addColorStop(0.55, "rgba(250, 204, 21, 0.55)");
        pGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = pGlow;
        ctx.beginPath();
        ctx.arc(px, py, pPulse * 1.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#67e8f9";
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px, py - 5);
        ctx.lineTo(px + 5, py);
        ctx.lineTo(px, py + 5);
        ctx.lineTo(px - 5, py);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Hero dot
      const hx = toMiniX(eng.hero.x);
      const hy = toMiniY(eng.hero.y);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(hx - 2.5, hy - 2.5, 5, 5);

      ctx.font = '800 9px "Inter", system-ui, sans-serif';
      ctx.fillStyle = "rgba(254, 240, 138, 0.85)";
      ctx.textAlign = "right";
      ctx.fillText("[TAB]", mx + mw - 7, my + mh - 6);
      ctx.restore();
    }

    drawTacticalMapOverlay(ctx, eng, time) {
      const ow = 760;
      const oh = 360;
      const ox = (CANVAS_W - ow) / 2;
      const oy = 170;
      const ix = ox + 22;
      const iy = oy + 38;
      const iw = ow - 44;
      const ih = oh - 76;
      const mapW = Math.max(1, ARENA_BOX.maxX - ARENA_BOX.minX);
      const mapH = Math.max(1, ARENA_BOX.maxY - ARENA_BOX.minY);
      const toX = (wx) => ix + clamp((wx - ARENA_BOX.minX) / mapW, 0, 1) * iw;
      const toY = (wy) => iy + clamp((wy - ARENA_BOX.minY) / mapH, 0, 1) * ih;

      ctx.save();
      drawRoundedRect(ctx, ox, oy, ow, oh, 14);
      ctx.fillStyle = "rgba(9, 7, 19, 0.82)";
      ctx.fill();
      ctx.strokeStyle = "rgba(250, 204, 21, 0.65)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = '800 14px "Cinzel", Georgia, serif';
      ctx.fillStyle = "#fef08a";
      ctx.textAlign = "center";
      ctx.fillText("MAPA TAKTYCZNA — ARENA 3420×1860   [TAB ZAMKNIJ]", CANVAS_W / 2, oy + 24);

      ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(ix, iy, iw, ih);

      // Camera box
      const viewW = CANVAS_W / CAMERA_ZOOM;
      const viewH = CANVAS_H / CAMERA_ZOOM;
      const cx1 = toX(this.camX);
      const cy1 = toY(this.camY);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
      ctx.strokeRect(cx1, cy1, toX(this.camX + viewW) - cx1, toY(this.camY + viewH) - cy1);

      // Obstacles
      ctx.fillStyle = "rgba(148, 163, 184, 0.82)";
      for (const pr of (eng.arenaProps || [])) {
        if (!pr || !pr.active || !pr.isObstacle) continue;
        ctx.fillRect(toX(pr.x) - 5, toY(pr.y) - 5, 10, 10);
      }

      // Caches & Events
      if (eng.hasMapMod("ancient_caches") && Array.isArray(eng.mapModState?.ancientCaches)) {
        ctx.fillStyle = "#facc15";
        for (const c of eng.mapModState.ancientCaches) {
          if (!c.opened) ctx.fillRect(toX(c.x) - 4, toY(c.y) - 4, 8, 8);
        }
      }
      if (eng.activeMapEvent) {
        ctx.fillStyle = eng.activeMapEvent.color || "#38bdf8";
        ctx.fillRect(toX(eng.activeMapEvent.x) - 6, toY(eng.activeMapEvent.y) - 6, 12, 12);
      }

      // Valuable loot
      for (const l of (eng.lootDrops || [])) {
        const rk = l.rarityKey || l.item?.rarityKey;
        const isVal = Boolean(l.isGem || l.isRune || l.isEmpowered || l.item?.isEmpowered || rk === "unique" || rk === "legendary");
        if (!isVal) continue;
        ctx.fillStyle = rk === "unique" ? "#f97316" : (l.isGem || l.isRune) ? "#2dd4bf" : "#facc15";
        ctx.fillRect(toX(l.x) - 4, toY(l.y) - 4, 8, 8);
      }

      // Enemies
      for (const e of (eng.enemies || [])) {
        const ex = toX(e.x);
        const ey = toY(e.y);
        if (e.rarity === "boss") {
          ctx.fillStyle = "#ef4444";
          ctx.fillRect(ex - 7, ey - 7, 14, 14);
        } else if (e.rarity === "rare" || e.role === "commander") {
          ctx.fillStyle = "#facc15";
          ctx.fillRect(ex - 4, ey - 4, 8, 8);
        } else {
          ctx.fillStyle = "rgba(248, 113, 113, 0.78)";
          ctx.fillRect(ex - 2, ey - 2, 4, 4);
        }
      }

      // Exit Portal on Tactical Map
      if (eng.exitPortal) {
        const px = toX(eng.exitPortal.x);
        const py = toY(eng.exitPortal.y);
        ctx.fillStyle = "#67e8f9";
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, py - 8);
        ctx.lineTo(px + 8, py);
        ctx.lineTo(px, py + 8);
        ctx.lineTo(px - 8, py);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Hero
      const hx = toX(eng.hero.x);
      const hy = toY(eng.hero.y);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(hx - 5, hy - 5, 10, 10);

      // Legend
      ctx.font = '700 11px "Inter", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText("⬜ Gracz   🟥 Boss   🟨 Czempion / Skrytka   🟦 Zdarzenie   🟩 Klejnot / Poświata   ▫️ Przeszkoda", CANVAS_W / 2, oy + oh - 14);
      ctx.restore();
    }

    drawBossBar(ctx, boss, vdt) {
      if (this._bossTrailId !== boss.id) {
        this._bossTrailId = boss.id;
        this._bossHpTrail = boss.hp;
      } else if (this._bossHpTrail < boss.hp) {
        this._bossHpTrail = boss.hp;
      } else {
        this._bossHpTrail += (boss.hp - this._bossHpTrail) * Math.min(1, vdt * 4.5);
      }

      // Exact 8:1 aspect ratio matching img/ui/v3/boss_bar_frame.png (768x96)
      const frameW = 720, frameH = 90;
      const frameX = CANVAS_W / 2 - frameW / 2, frameY = 92;
      // Inner recessed slot inside the forged steel bevels (x: 11.6%..88.4%, y: 37.8%..61.3%)
      const innerX = Math.round(frameX + frameW * 0.116);
      const innerY = Math.round(frameY + frameH * 0.378);
      const innerW = Math.round(frameW * 0.768);
      const innerH = Math.round(frameH * 0.235);
      const accent = boss.bossData?.color || "#f59e0b";
      const hpRatio = clamp(boss.hp / Math.max(1, boss.maxHp), 0, 1);
      const trRatio = clamp(this._bossHpTrail / Math.max(1, boss.maxHp), hpRatio, 1);

      const bossFrameSrc = ContentCatalog?.V055_ASSETS?.ui?.boss_bar_frame?.src;
      const bossFrameImg = bossFrameSrc ? this.getImg(bossFrameSrc) : null;

      ctx.save();
      // 1. Draw the sculpted forged skull frame FIRST (its center is opaque dark iron!)
      if (bossFrameImg && bossFrameImg.complete && bossFrameImg.naturalWidth > 0) {
        ctx.drawImage(bossFrameImg, frameX, frameY, frameW, frameH);
      } else {
        drawRoundedRect(ctx, innerX - 4, innerY - 4, innerW + 8, innerH + 8, 8);
        ctx.fillStyle = "rgba(10, 7, 18, 0.94)";
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      // 2. Recessed dark obsidian track inside the steel slot
      drawRoundedRect(ctx, innerX, innerY, innerW, innerH, 4);
      ctx.fillStyle = "rgba(10, 6, 16, 0.95)";
      ctx.fill();

      // 3. Smooth golden-white damage-trail chunk draining behind each hit
      if (trRatio > hpRatio + 0.003) {
        const trailW = Math.max(4, Math.round((innerW - 2) * trRatio));
        drawRoundedRect(ctx, innerX + 1, innerY + 1, trailW, innerH - 2, 3);
        ctx.fillStyle = "#fde68a";
        ctx.fill();
      }

      // 4. Main glowing crimson-to-molten Boss HP fill (shrinks smoothly left-to-right!)
      if (hpRatio > 0) {
        const fillW = Math.max(4, Math.round((innerW - 2) * hpRatio));
        const bgGrad = ctx.createLinearGradient(innerX, innerY, innerX + innerW, innerY);
        bgGrad.addColorStop(0, "#7f1d1d");
        bgGrad.addColorStop(0.5, "#dc2626");
        bgGrad.addColorStop(0.85, "#ef4444");
        bgGrad.addColorStop(1, "#f97316");
        drawRoundedRect(ctx, innerX + 1, innerY + 1, fillW, innerH - 2, 3);
        ctx.fillStyle = bgGrad;
        ctx.fill();

        // Subtle molten glass specular highlight along top edge of HP bar
        ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
        ctx.fillRect(innerX + 2, innerY + 2, Math.max(0, fillW - 2), Math.max(3, Math.floor((innerH - 4) * 0.34)));

        // Bright cutting-edge spark at current HP tip when damaged
        if (hpRatio < 0.995) {
          ctx.fillStyle = "#fef08a";
          ctx.fillRect(innerX + fillW - 1, innerY + 1, 2, innerH - 2);
        }
      }

      // 5. Crisp inner rim + 50% Phase 2 threshold tick
      drawRoundedRect(ctx, innerX, innerY, innerW, innerH, 4);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.strokeStyle = "rgba(254, 240, 138, 0.72)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(innerX + innerW / 2, innerY + 1);
      ctx.lineTo(innerX + innerW / 2, innerY + innerH - 1);
      ctx.stroke();

      // 6. Boss Name + exact HP + % cleanly readable above & inside bar
      const pct = Math.max(0, Math.ceil(hpRatio * 100));
      const label = `${boss.name}  —  ${Math.round(boss.hp)} / ${boss.maxHp} HP (${pct}%)`;
      ctx.font = '800 14px "Cinzel", Georgia, serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(8, 4, 14, 0.92)";
      ctx.strokeText(label, CANVAS_W / 2, innerY + innerH / 2 + 0.5);
      ctx.fillStyle = "#fef9c3";
      ctx.fillText(label, CANVAS_W / 2, innerY + innerH / 2 + 0.5);
      ctx.restore();
    }

    drawProj(ctx, p, time = 0) {
      let trail = this._projTrails.get(p);
      if (!trail) {
        trail = [];
        this._projTrails.set(p, trail);
      }
      const last = trail[trail.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 5) {
        trail.push({ x: p.x, y: p.y });
        if (trail.length > 6) trail.shift();
      }

      const ang = Math.atan2(p.vy || 0, p.vx || 1);
      const frame = Math.floor(time * 14 + (p.age || 0) * 14) % 4;

      ctx.save();
      if (p.boomerang) {
        // Signature Skill: Krwawa Kosa — Animated Spinning Blood Scythe (Sheet 2, Row 0) + blood ribbon!
        const col = p.color || "#e11d48";
        if (trail.length >= 2) {
          for (let i = 1; i < trail.length; i++) {
            const frac = i / trail.length;
            ctx.strokeStyle = col;
            ctx.globalAlpha = frac * 0.52;
            ctx.lineWidth = Math.max(3, 18 * frac);
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
            ctx.lineTo(trail[i].x, trail[i].y);
            ctx.stroke();
          }
        }
        const sz = Math.max(66, (p.radius || 17) * 3.8);
        const drawn = this.drawVfxSprite(ctx, 2, 0, frame, p.x, p.y, sz, (p.age || 0) * 18, 1, false);
        if (!drawn) {
          ctx.globalAlpha = 1;
          ctx.translate(p.x, p.y);
          ctx.rotate((p.age || 0) * 19);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 1.4);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      if (p.spriteKey === "sword_horizon_wave") {
        // v0.9.6 Klinga Horyzontu: szeroka, świetlista błękitno-biała fala ostrza!
        const r = Math.max(28, p.radius || 36);
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.globalCompositeOperation = "lighter";
        ctx.lineCap = "round";
        ctx.strokeStyle = "#0284c7";
        ctx.globalAlpha = 0.52;
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.arc(-r * 0.35, 0, r * 1.15, -0.95, 0.95);
        ctx.stroke();

        ctx.strokeStyle = p.color || "#38bdf8";
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(-r * 0.35, 0, r * 1.15, -0.90, 0.90);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = 1;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(-r * 0.32, 0, r * 1.18, -0.78, 0.78);
        ctx.stroke();
        ctx.restore();
        return;
      }

      if (p.spriteKey === "bow_ballista_bolt") {
        // v0.9.6 Balista Oblężnicza: gigantyczny złoto-stalowy bełt oblężniczy z falą uderzeniową!
        if (trail.length >= 2) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.lineCap = "round";
          for (let i = 1; i < trail.length; i++) {
            const frac = i / trail.length;
            ctx.strokeStyle = "#f59e0b";
            ctx.globalAlpha = frac * 0.55;
            ctx.lineWidth = Math.max(4, 18 * frac);
            ctx.beginPath();
            ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
            ctx.lineTo(trail[i].x, trail[i].y);
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.globalCompositeOperation = "lighter";
        // Golden shock-cone at tip
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 3.2;
        ctx.globalAlpha = 0.80;
        ctx.beginPath();
        ctx.moveTo(6, -18);
        ctx.lineTo(30, 0);
        ctx.lineTo(6, 18);
        ctx.stroke();
        // Heavy glowing siege shaft & arrowhead
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.moveTo(30, 0);
        ctx.lineTo(6, -9);
        ctx.lineTo(10, -4);
        ctx.lineTo(-28, -4);
        ctx.lineTo(-34, -9);
        ctx.lineTo(-24, 0);
        ctx.lineTo(-34, 9);
        ctx.lineTo(-28, 4);
        ctx.lineTo(10, 4);
        ctx.lineTo(6, 9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(-22, -2);
        ctx.lineTo(-22, 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        return;
      }

      if (p.spriteKey === "dagger_fan_blade") {
        // v0.9.6 Taniec Wachlarza: wirujący karmazynowy sztylet rzucany!
        if (trail.length >= 2) {
          for (let i = 1; i < trail.length; i++) {
            const frac = i / trail.length;
            ctx.strokeStyle = p.color || "#fb7185";
            ctx.globalAlpha = frac * 0.55;
            ctx.lineWidth = Math.max(2, 7 * frac);
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
            ctx.lineTo(trail[i].x, trail[i].y);
            ctx.stroke();
          }
        }
        ctx.translate(p.x, p.y);
        ctx.rotate((p.age || 0) * 26 + ang);
        ctx.globalAlpha = 1;
        ctx.fillStyle = p.color || "#fb7185";
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(0, -5);
        ctx.lineTo(-12, 0);
        ctx.lineTo(0, 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(-4, -1.8);
        ctx.lineTo(-4, 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        return;
      }

      if (p.spriteKey === "staff_prism_bolt") {
        // v0.9.6 Pryzmat Konwergencji: krystaliczny pocisk żywiołów z potrójnym śladem!
        const col = p.color || "#c084fc";
        if (trail.length >= 2) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.lineCap = "round";
          for (let i = 1; i < trail.length; i++) {
            const frac = i / trail.length;
            ctx.strokeStyle = col;
            ctx.globalAlpha = frac * 0.72;
            ctx.lineWidth = Math.max(3, 14 * frac);
            ctx.beginPath();
            ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
            ctx.lineTo(trail[i].x, trail[i].y);
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.globalCompositeOperation = "lighter";
        const r = Math.max(12, p.radius || 12);
        const pg = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.9);
        pg.addColorStop(0, "#ffffff");
        pg.addColorStop(0.42, col);
        pg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(r * 1.25, 0);
        ctx.lineTo(0, -r * 0.55);
        ctx.lineTo(-r * 0.95, 0);
        ctx.lineTo(0, r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        return;
      }

      if (p.sprite) {
        const isEnemySprite = p.from === "enemy";
        if (trail.length >= 2) {
          for (let i = 1; i < trail.length; i++) {
            const frac = i / trail.length;
            if (isEnemySprite) {
              ctx.strokeStyle = "rgba(10, 2, 14, 0.78)";
              ctx.globalAlpha = frac * 0.65;
              ctx.lineWidth = Math.max(4, 11 * frac);
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
              ctx.lineTo(trail[i].x, trail[i].y);
              ctx.stroke();
            }
            ctx.strokeStyle = isEnemySprite ? (p.color || "#fb7185") : (p.color || "#a3e635");
            ctx.globalAlpha = frac * (isEnemySprite ? 0.72 : 0.42);
            ctx.lineWidth = Math.max(isEnemySprite ? 2.5 : 1.5, (isEnemySprite ? 6.8 : 4.2) * frac);
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
            ctx.lineTo(trail[i].x, trail[i].y);
            ctx.stroke();
          }
        }
        if (isEnemySprite) {
          // v0.8.0 High-contrast danger halo behind enemy arrows/spears (zero shadowBlur!)
          const pulse = 1 + Math.sin(time * 18 + (p.age || 0) * 14) * 0.12;
          const haloR = 24 * pulse;
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = "rgba(8, 2, 12, 0.72)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, haloR * 0.82, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, haloR * 0.76, 0, Math.PI * 2);
          ctx.stroke();
          const hg = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, haloR * 1.15);
          hg.addColorStop(0, "rgba(255, 245, 190, 0.72)");
          hg.addColorStop(0.5, "rgba(239, 68, 68, 0.45)");
          hg.addColorStop(1, "rgba(239, 68, 68, 0)");
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(p.x, p.y, haloR * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
        const spr = this.getImg(p.sprite);
        if (spr && spr.complete && spr.naturalWidth > 0) {
          ctx.globalAlpha = 1;
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.imageSmoothingEnabled = false;
          const sz = isEnemySprite ? 68 : 44;
          ctx.drawImage(spr, -sz / 2, -sz / 2, sz, sz);
          ctx.restore();
          return;
        }
      }

      // Tapered luminous light trail (fast, zero shadowBlur; v0.8.0 dual-contrast for enemy projectiles!)
      const isEnemyProj = p.from === "enemy";
      if (trail.length >= 2) {
        for (let i = 1; i < trail.length; i++) {
          const frac = i / trail.length;
          if (isEnemyProj) {
            ctx.strokeStyle = "rgba(10, 2, 14, 0.75)";
            ctx.globalAlpha = frac * 0.62;
            ctx.lineWidth = Math.max(5, (p.radius || 12) * 2.1 * frac);
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
            ctx.lineTo(trail[i].x, trail[i].y);
            ctx.stroke();
          }
          ctx.strokeStyle = p.color || (isEnemyProj ? "#fb7185" : "#f97316");
          ctx.globalAlpha = frac * (isEnemyProj ? 0.75 : 0.45);
          ctx.lineWidth = Math.max(2, (p.radius || 10) * (isEnemyProj ? 1.55 : 1.4) * frac);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
          ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
      }

      // Animated Pixel-Art Sprite Mapping for Enemy & Player Spell Projectiles!
      let drawn = false;
      if (isEnemyProj) {
        // v0.8.0 Unmistakable high-contrast 2-layer danger halo (dark obsidian rim + glowing crimson/amber core, zero shadowBlur!)
        const pulse = 1 + Math.sin(time * 20 + (p.age || 0) * 16) * 0.10;
        const haloR = Math.max(22, (p.radius || 12) * 1.95) * pulse;
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = "rgba(8, 2, 14, 0.78)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, haloR * 0.92, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, haloR * 0.86, 0, Math.PI * 2);
        ctx.stroke();

        const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, haloR * 1.35);
        glow.addColorStop(0, "rgba(255, 250, 210, 0.85)");
        glow.addColorStop(0.42, p.color || "#ef4444");
        glow.addColorStop(1, "rgba(220, 38, 38, 0)");
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, haloR * 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Sheet 2, Row 4: Col 0 Ghostly Skull Bolt, Col 1 Magma Fireball, Col 2 Shadow Bolt, Col 3 Cosmic Plasma Bolt
        const c = String(p.color || "").toLowerCase();
        let eCol = 0;
        if (c.includes("f973") || c.includes("fb92") || c.includes("ef44") || c.includes("dc26") || c.includes("f59e") || c.includes("fbbf")) eCol = 1;
        else if (c.includes("c084") || c.includes("a855") || c.includes("8b5c") || c.includes("a78b") || c.includes("e879")) eCol = 2;
        else if (c.includes("38bd") || c.includes("22d3") || c.includes("67e8") || c.includes("2dd4") || c.includes("60a5")) eCol = 3;
        const sz = Math.max(76, (p.radius || 12) * 6.4);
        drawn = this.drawVfxSprite(ctx, 2, 4, eCol, p.x, p.y, sz, ang, 1, false);
      } else {
        let sheetIdx = 1, row = 0, rot = ang, sz = Math.max(52, (p.radius || 11) * 4.4);
        if (p.spellId === "fireball" || p.element === "fire") {
          sheetIdx = 1; row = 0; rot = ang;
        } else if (p.spellId === "spark" || p.element === "lightning") {
          sheetIdx = 1; row = 1; rot = time * 5;
        } else if (p.spellId === "splash" || p.element === "frost") {
          sheetIdx = 1; row = 2; rot = ang;
        } else if (p.spellId === "poison_orb" || p.spawnPoisonPool || p.element === "poison") {
          sheetIdx = 2; row = 2; rot = time * 4; sz = Math.max(58, (p.radius || 14) * 4.0);
        } else if (p.spellId === "arcane_nova" || p.element === "arcane" || p.isStaffBolt) {
          sheetIdx = 2; row = 1; rot = time * 6; sz = p.isStaffBolt ? 42 : 56;
        } else if (p.spellId === "light_beam" || p.element === "light") {
          sheetIdx = 2; row = 3; rot = time * 6;
        } else if (p.isBloodLance) {
          const blFrame = Math.floor(time * 14 + (p.id || 0)) % 6;
          const blW = Math.max(96, (p.radius || 15) * 6.8);
          const blH = Math.round(blW * 0.5);
          drawn = this.drawV070Sheet(ctx, "vfx", "blood_lance_sheet", blFrame, p.x, p.y, blW, blH, {
            anchorY: 0.5,
            rotation: ang,
            additive: true,
            alpha: 0.98
          });
        } else if (p.element === "blood") {
          sheetIdx = 2; row = 0; rot = time * 16;
        }
        if (!drawn) {
          drawn = this.drawVfxSprite(ctx, sheetIdx, row, frame, p.x, p.y, sz, rot, 1, false);
        }
      }

      if (p.isForkSplinter) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.78;
        const sg = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, (p.radius || 10) * 2.1);
        sg.addColorStop(0, "#ffffff");
        sg.addColorStop(0.42, p.color || "#38bdf8");
        sg.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (p.radius || 10) * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (!drawn) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawBolt(ctx, b) {
      const isSkyStrike = b.y1 <= 8 && (b.maxLife || 0) >= 0.45;
      const a = clamp(b.life / Math.max(0.05, b.maxLife), 0, 1);

      if (isSkyStrike) {
        // EPIC Legendary / Unique Drop Sky Pillar + Blazing Lightning Strike from Heaven!
        const col = b.color || "#facc15";
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        // Towering golden-orange light pillar from top of screen to drop point
        const pillarW = 54 * (0.65 + a * 0.65);
        const pg = ctx.createLinearGradient(b.x2 - pillarW, 0, b.x2 + pillarW, 0);
        pg.addColorStop(0, "rgba(0,0,0,0)");
        pg.addColorStop(0.32, col);
        pg.addColorStop(0.5, "#ffffff");
        pg.addColorStop(0.68, col);
        pg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = a * 0.68;
        ctx.fillStyle = pg;
        ctx.fillRect(b.x2 - pillarW, 0, pillarW * 2, b.y2 + 18);

        // Jagged main sky lightning core
        const pts = [{ x: b.x1, y: 0 }];
        for (let i = 1; i < 8; i++) {
          const t = i / 8;
          pts.push({
            x: b.x1 + (b.x2 - b.x1) * t + (Math.random() - 0.5) * 32,
            y: b.y2 * t
          });
        }
        pts.push({ x: b.x2, y: b.y2 });

        ctx.globalAlpha = a;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = col;
        ctx.lineWidth = 11 * a + 3;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 4 * a + 1;
        ctx.stroke();

        // Ground starburst impact flash at loot drop
        const flashR = 52 + (1 - a) * 36;
        const fg = ctx.createRadialGradient(b.x2, b.y2, 4, b.x2, b.y2, flashR);
        fg.addColorStop(0, "#ffffff");
        fg.addColorStop(0.35, "#fef08a");
        fg.addColorStop(0.7, col);
        fg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(b.x2, b.y2, flashR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      const pts = [{ x: b.x1, y: b.y1 }];
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        pts.push({
          x: b.x1 + (b.x2 - b.x1) * t + (Math.random() - 0.5) * 24,
          y: b.y1 + (b.y2 - b.y1) * t + (Math.random() - 0.5) * 24
        });
      }
      pts.push({ x: b.x2, y: b.y2 });

      const strokePts = () => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      };

      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (b.thick) {
        // v0.9.6 Młot Burzy: gruby, rozgałęziony łuk pioruna Thora!
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#f59e0b";
        ctx.globalAlpha = a * 0.55;
        ctx.lineWidth = 14;
        strokePts();
        ctx.strokeStyle = b.color || "#fde047";
        ctx.globalAlpha = a * 0.95;
        ctx.lineWidth = 6.5;
        strokePts();
        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = a;
        ctx.lineWidth = 2.8;
        strokePts();
        // 2 jagged mini-branches shooting off mid-bolt
        if (pts.length >= 4) {
          ctx.strokeStyle = b.color || "#fde047";
          ctx.globalAlpha = a * 0.72;
          ctx.lineWidth = 2.4;
          for (const idx of [2, 4]) {
            const p0 = pts[idx];
            if (!p0) continue;
            const bx = p0.x + (idx === 2 ? 22 : -22);
            const by = p0.y + (idx === 2 ? -18 : 16);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(bx, by);
            ctx.stroke();
          }
        }
      } else {
        // Outer colored electric glow
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 6;
        strokePts();
        // White hot inner core
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.2;
        strokePts();
      }
      ctx.restore();
    }

    drawParticle(ctx, pt, time = 0) {
      const a = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      if (pt.kind === "vfx_sprite") {
        // v0.5.5 / v0.7.0: Multi-frame 6/8-frame PNG combat VFX sheet (Zero Geometry!)
        const vMeta = ContentCatalog?.V055_ASSETS?.vfx?.[pt.vfxKey] || this.getV070SheetMeta("vfx", pt.vfxKey);
        if (vMeta) {
          const cols = vMeta.cols || 6;
          const progress = clamp(1 - a, 0, 0.999);
          // Ease frame progression slightly so peak impact frames stay clearly visible longer
          const easedProg = Math.pow(progress, 0.88);
          const fIdx = Math.min(cols - 1, Math.floor(easedProg * cols));
          const blastPop = progress < 0.32 ? (0.82 + (progress / 0.32) * 0.30) : (1.12 - (progress - 0.32) * 0.08);
          const drawSize = (pt.radius || 140) * (pt.vfxKey === "frost_nova" ? 1.72 : 2.02) * (pt.scale || 1.0) * blastPop;
          const maxAlpha = pt.vfxKey === "frost_nova" ? 0.68 : 0.92;
          const fadeAlpha = (a < 0.28 ? (a / 0.28) : 1.0) * maxAlpha;
          this.drawV055Sheet(ctx, vMeta, fIdx, pt.x, pt.y, drawSize, drawSize * 0.86, {
            anchorY: 0.5,
            additive: pt.additive !== false,
            rotation: pt.rotation || 0,
            alpha: fadeAlpha
          });
        }
        ctx.restore();
        return;
      }
      if (pt.kind === "ring") {
        const ease = 1 - Math.pow(a, 2);
        const r = pt.radius + (pt.maxRadius - pt.radius) * ease;
        // v0.5.5 Zero Geometry: route elemental rings to multi-frame PNG sheets from V055_ASSETS!
        const col = String(pt.color || "").toLowerCase();
        const vfxMap = ContentCatalog?.V055_ASSETS?.vfx || {};
        let mappedKey = null;
        if (col === "#67e8f9" || col === "#38bdf8" || col === "#22d3ee") mappedKey = "frost_nova";
        else if (col === "#fb923c" || col === "#f97316" || col === "#f59e0b" || col === "#ef4444") mappedKey = "fire_wave";
        else if (col === "#e11d48" || col === "#f43f5e") mappedKey = "corpse_boom";
        else if (col === "#fde047" || col === "#facc15" || col === "#fef08a" || col === "#fcd34d") mappedKey = "lightning_burst";
        else if (col === "#4ade80" || col === "#22c55e") mappedKey = "acid_fissure";
        else if (col === "#c084fc" || col === "#a855f7" || col === "#a78bfa" || col === "#d8b4fe") mappedKey = "arcane_nova";
        if (mappedKey && vfxMap[mappedKey]) {
          const vMeta = vfxMap[mappedKey];
          const progress = clamp(1 - a, 0, 0.999);
          const fIdx = Math.min((vMeta.cols || 6) - 1, Math.floor(Math.pow(progress, 0.88) * (vMeta.cols || 6)));
          const blastPop = progress < 0.3 ? (0.84 + (progress / 0.3) * 0.28) : 1.12;
          const sz = Math.max(96, (pt.maxRadius || r) * (mappedKey === "frost_nova" ? 1.72 : 1.98) * blastPop);
          const ringAlpha = (a < 0.32 ? (a / 0.32) : 1.0) * (mappedKey === "frost_nova" ? 0.64 : 0.86);
          if (this.drawV055Sheet(ctx, vMeta, fIdx, pt.x, pt.y, sz, sz * 0.78, { anchorY: 0.5, additive: true, alpha: ringAlpha })) {
            ctx.restore();
            return;
          }
        }
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 5 * a + 1.2;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r, r * 0.46, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === "dagger_x") {
        // Twin razor-sharp crossing crimson-white X-slash arcs!
        const ease = 1 - a;
        const r = (pt.radius || 64) * (0.86 + ease * 0.24);
        const col = pt.color || "#f43f5e";
        ctx.translate(pt.x, pt.y);
        ctx.lineCap = "round";
        const drawArcSlash = (flipY) => {
          ctx.save();
          if (flipY) ctx.scale(1, -1);
          const x0 = -r * 0.76;
          const y0 = -r * 0.56;
          const x1 = r * 0.78;
          const y1 = r * 0.56;
          const cx = (pt.facing || 1) * r * 0.22;
          const cy = -r * 0.12;

          if (pt.enchantColor) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = a * 0.45;
            ctx.strokeStyle = pt.enchantColor;
            ctx.lineWidth = 16 * a + 3;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.quadraticCurveTo(cx, cy, x1, y1);
            ctx.stroke();
            ctx.restore();
          }

          ctx.strokeStyle = col;
          ctx.lineWidth = 10 * a + 2;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo(cx, cy, x1, y1);
          ctx.stroke();

          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 3.6 * a + 0.6;
          ctx.beginPath();
          ctx.moveTo(x0 * 0.85, y0 * 0.85);
          ctx.quadraticCurveTo(cx, cy, x1 * 0.88, y1 * 0.88);
          ctx.stroke();
          ctx.restore();
        };
        drawArcSlash(false);
        drawArcSlash(true);

        // Bright center cross flash
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, 6.5 * a, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === "hammer_slam") {
        // v0.5.5 Zero Geometry: route Warhammer seismic slams to sculpted Nano Banana multi-frame VFX!
        const ease = 1 - Math.pow(a, 2);
        const r = (pt.radius || 18) + ((pt.maxRadius || 132) - (pt.radius || 18)) * ease;
        const col = String(pt.color || "#f59e0b").toLowerCase();
        const vfxMap = ContentCatalog?.V055_ASSETS?.vfx || {};
        const slamMeta = col === "#fde047" ? vfxMap.lightning_burst : vfxMap.fire_wave;
        if (slamMeta) {
          const fIdx = Math.min((slamMeta.cols || 6) - 1, Math.floor((1 - a) * (slamMeta.cols || 6)));
          const sz = Math.max(120, (pt.maxRadius || r) * 2.15);
          if (this.drawV055Sheet(ctx, slamMeta, fIdx, pt.x, pt.y, sz, sz * 0.78, { anchorY: 0.5, additive: true, alpha: a * 0.88 })) {
            if (pt.enchantColor) {
              ctx.save();
              ctx.globalCompositeOperation = "lighter";
              const eg = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, Math.max(20, r));
              eg.addColorStop(0, hexToRgba(pt.enchantColor, 0.36 * a));
              eg.addColorStop(0.6, hexToRgba(pt.enchantAccent || pt.enchantColor, 0.16 * a));
              eg.addColorStop(1, hexToRgba(pt.enchantColor, 0));
              ctx.fillStyle = eg;
              ctx.beginPath();
              ctx.ellipse(pt.x, pt.y, r, r * 0.46, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
            ctx.restore();
            return;
          }
        }
        // Fallback radial molten shockwave
        const g = ctx.createRadialGradient(pt.x, pt.y, 6, pt.x, pt.y, Math.max(12, r));
        g.addColorStop(0, "rgba(254, 240, 138, 0.55)");
        g.addColorStop(0.45, "rgba(245, 158, 11, 0.34)");
        g.addColorStop(0.85, "rgba(234, 88, 12, 0.14)");
        g.addColorStop(1, "rgba(234, 88, 12, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r, r * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();

        // Radial jagged fissure cracks bursting from slam center
        const crackCount = 7;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 0; i < crackCount; i++) {
          const ang = (i * Math.PI * 2) / crackCount + 0.25;
          const midLen = r * 0.52;
          const endLen = r * 0.94;
          const mx = pt.x + Math.cos(ang + 0.14) * midLen;
          const my = pt.y + Math.sin(ang + 0.14) * midLen * 0.46;
          const ex = pt.x + Math.cos(ang - 0.06) * endLen;
          const ey = pt.y + Math.sin(ang - 0.06) * endLen * 0.46;

          ctx.strokeStyle = col;
          ctx.lineWidth = 3.8 * a + 0.8;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(mx, my);
          ctx.lineTo(ex, ey);
          ctx.stroke();

          ctx.strokeStyle = "#fef9c3";
          ctx.lineWidth = 1.6 * a;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(mx, my);
          ctx.stroke();
        }

        // Expanding outer golden-orange shockwave rim + crisp white inner rim
        ctx.strokeStyle = col;
        ctx.lineWidth = 7 * a + 1.5;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r, r * 0.46, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2.6 * a;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r * 0.86, r * 0.39, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === "slash") {
        const sa = pt.facing > 0 ? -1.18 : Math.PI - 1.18;
        const ea = pt.facing > 0 ? 1.18 : Math.PI + 1.18;
        ctx.lineCap = "round";
        if (pt.enchantColor) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = a * 0.50;
          ctx.strokeStyle = pt.enchantColor;
          ctx.lineWidth = 17 * a + 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.radius, sa, ea);
          ctx.stroke();
          ctx.restore();
        }
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 11 * a;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, sa, ea);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3.5 * a;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius - 2, sa + 0.15, ea - 0.15);
        ctx.stroke();
      } else if (pt.kind === "echo_ripple") {
        const ease = 1 - Math.pow(a, 2);
        const r = (pt.radius || 18) + ((pt.maxRadius || 112) - (pt.radius || 18)) * ease;
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = pt.color || "#a78bfa";
        ctx.lineWidth = 4.5 * a + 1;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r, r * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = pt.accent || "#22d3ee";
        ctx.lineWidth = 2.4 * a + 0.6;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r * 0.72, r * 0.40, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 6; k++) {
          const ang = time * 6 + (k * Math.PI * 2) / 6;
          const sx = pt.x + Math.cos(ang) * r * 0.85;
          const sy = pt.y + Math.sin(ang) * r * 0.48;
          ctx.fillStyle = k % 2 === 0 ? "#22d3ee" : "#e9d5ff";
          ctx.beginPath();
          ctx.arc(sx, sy, 3.2 * a, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pt.kind === "blood_sigil") {
        const ease = 1 - Math.pow(a, 2);
        const r = (pt.radius || 22) + ((pt.maxRadius || 86) - (pt.radius || 22)) * ease;
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = pt.color || "#e11d48";
        ctx.lineWidth = 5 * a + 1.2;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r, r * 0.50, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const ang = time * 3.5 + (k * Math.PI) / 2;
          ctx.strokeStyle = "#fda4af";
          ctx.lineWidth = 2.2 * a;
          ctx.beginPath();
          ctx.moveTo(pt.x + Math.cos(ang) * r * 0.35, pt.y + Math.sin(ang) * r * 0.18);
          ctx.lineTo(pt.x + Math.cos(ang) * r * 0.96, pt.y + Math.sin(ang) * r * 0.48);
          ctx.stroke();
        }
      } else if (pt.kind === "fork_starburst") {
        const ease = 1 - a;
        const r = (pt.radius || 14) + ((pt.maxRadius || 46) - (pt.radius || 14)) * ease;
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = pt.color || "#38bdf8";
        ctx.lineWidth = 3.2 * a + 0.8;
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI) / 3 + ease * 0.6;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(pt.x + Math.cos(ang) * r, pt.y + Math.sin(ang) * r);
          ctx.stroke();
        }
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5.5 * a, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === "execution_slash") {
        const ease = 1 - a;
        const r = (pt.radius || 64) * (0.85 + ease * 0.32);
        ctx.translate(pt.x, pt.y);
        ctx.lineCap = "round";
        ctx.globalCompositeOperation = "lighter";
        for (const sign of [-1, 1]) {
          ctx.strokeStyle = "#f43f5e";
          ctx.lineWidth = 11 * a + 2;
          ctx.beginPath();
          ctx.moveTo(-r * 0.85, sign * -r * 0.65);
          ctx.lineTo(r * 0.85, sign * r * 0.65);
          ctx.stroke();
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 4.2 * a + 1;
          ctx.beginPath();
          ctx.moveTo(-r * 0.72, sign * -r * 0.55);
          ctx.lineTo(r * 0.72, sign * r * 0.55);
          ctx.stroke();
        }
      } else if (pt.kind === "dust") {
        ctx.fillStyle = pt.color || "rgba(214, 198, 175, 0.55)";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1.5, (pt.size || 6) * (1.25 - a * 0.45)), 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === "levelup_rune") {
        const sz = Math.max(2, (pt.size || 4) * (0.45 + 0.55 * a));
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = pt.color || "#fef08a";
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - sz * 1.6);
        ctx.lineTo(pt.x + sz, pt.y);
        ctx.lineTo(pt.x, pt.y + sz * 1.6);
        ctx.lineTo(pt.x - sz, pt.y);
        ctx.closePath();
        ctx.fill();
      } else if (pt.kind === "weapon_enchant_spark") {
        const sz = Math.max(1.5, (pt.size || 3.2) * (0.4 + 0.6 * a));
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = pt.color || "#fde047";
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - sz * 1.45);
        ctx.lineTo(pt.x + sz * 0.9, pt.y);
        ctx.lineTo(pt.x, pt.y + sz * 1.45);
        ctx.lineTo(pt.x - sz * 0.9, pt.y);
        ctx.closePath();
        ctx.fill();
        if (pt.accent) {
          ctx.fillStyle = pt.accent;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, sz * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pt.kind === "cyclone_burst" || pt.kind === "riposte_judgment" || pt.kind === "anvil_burst" || pt.kind === "supernova_core" || pt.kind === "toxic_burst") {
        // v0.9.6 Spektakularne rozbłyski Stylów Broni (multi-frame PNG + addytywny pierścień, 0 shadowBlur!)
        const ease = 1 - Math.pow(a, 2);
        const r = (pt.radius || 24) + ((pt.maxRadius || 180) - (pt.radius || 24)) * ease;
        const vfxMap = ContentCatalog?.V055_ASSETS?.vfx || {};
        const keyMap = {
          cyclone_burst: "corpse_boom",
          riposte_judgment: "lightning_burst",
          anvil_burst: "fire_wave",
          supernova_core: "arcane_nova",
          toxic_burst: "acid_fissure"
        };
        const vMeta = vfxMap[keyMap[pt.kind]];
        if (vMeta) {
          const cols = vMeta.cols || 6;
          const fIdx = Math.min(cols - 1, Math.floor((1 - a) * cols));
          const sz = Math.max(130, (pt.maxRadius || r) * 2.1);
          this.drawV055Sheet(ctx, vMeta, fIdx, pt.x, pt.y, sz, sz * 0.82, { anchorY: 0.5, additive: true, alpha: a * 0.92 });
        }
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = pt.color || "#fef08a";
        ctx.lineWidth = 7 * a + 1.5;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r, r * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.2 * a;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r * 0.88, r * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === "dot" || pt.kind === "spark") {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1.5, (pt.size || 4) * 0.65 * a), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawExitPortal(ctx, p, time) {
      if (!p) return;
      const openScale = clamp(p.openAnim !== undefined ? p.openAnim : 1, 0.15, 1);
      const pulse = 1 + Math.sin(time * 4.5) * 0.06;

      ctx.save();
      // 1. Soft floor cyan-gold rune glow
      const fg = ctx.createRadialGradient(p.x, p.y + 4, 12, p.x, p.y + 4, 125 * pulse * openScale);
      fg.addColorStop(0, "rgba(103, 232, 249, 0.48)");
      fg.addColorStop(0.5, "rgba(250, 204, 21, 0.22)");
      fg.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 4, 125 * pulse * openScale, 48 * pulse * openScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Additive golden-cyan vertical light beacon rising from portal
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const beaconH = 340 * openScale;
      const outerBeacon = ctx.createLinearGradient(p.x, p.y + 8, p.x, p.y - beaconH);
      outerBeacon.addColorStop(0, "rgba(103, 232, 249, 0.36)");
      outerBeacon.addColorStop(0.45, "rgba(250, 204, 21, 0.18)");
      outerBeacon.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = outerBeacon;
      ctx.fillRect(p.x - 44 * pulse, p.y - beaconH, 88 * pulse, beaconH);

      const coreBeacon = ctx.createLinearGradient(p.x, p.y + 8, p.x, p.y - beaconH * 0.92);
      coreBeacon.addColorStop(0, "rgba(255, 255, 255, 0.72)");
      coreBeacon.addColorStop(0.35, "rgba(103, 232, 249, 0.42)");
      coreBeacon.addColorStop(1, "rgba(250, 204, 21, 0)");
      ctx.fillStyle = coreBeacon;
      ctx.fillRect(p.x - 11, p.y - beaconH * 0.92, 22, beaconH * 0.92);
      ctx.restore();

      // 3. Multi-frame sprite img/vfx/v3/portal_vortex_sheet.png (8x1)
      const vMeta = ContentCatalog?.V055_ASSETS?.vfx?.portal_vortex || {
        src: "img/vfx/v3/portal_vortex_sheet.png",
        cols: 8,
        rows: 1,
        fps: 12
      };
      const frameIdx = Math.floor(time * (vMeta.fps || 12)) % (vMeta.cols || 8);
      const drawSz = 212 * openScale * pulse;
      const drawn = this.drawV055Sheet(ctx, vMeta, frameIdx, p.x, p.y - 54, drawSz, drawSz, { anchorY: 0.5, additive: true, alpha: 0.96 });
      if (!drawn) {
        const fb = ctx.createRadialGradient(p.x, p.y - 52, 8, p.x, p.y - 52, 74 * openScale);
        fb.addColorStop(0, "rgba(255, 255, 255, 0.92)");
        fb.addColorStop(0.5, "rgba(56, 189, 248, 0.65)");
        fb.addColorStop(1, "rgba(250, 204, 21, 0)");
        ctx.fillStyle = fb;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 52, 70 * openScale, 84 * openScale, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Rotating additive shimmer motes around the vortex
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 8; i++) {
        const ang = time * 2.4 + (i * Math.PI * 2) / 8;
        const mx = p.x + Math.cos(ang) * 74 * openScale;
        const my = (p.y - 52) + Math.sin(ang) * 58 * openScale;
        ctx.globalAlpha = 0.62 + Math.sin(time * 7 + i) * 0.25;
        ctx.fillStyle = i % 2 === 0 ? "#67e8f9" : "#fef08a";
        ctx.beginPath();
        ctx.arc(mx, my, i % 2 === 0 ? 3.5 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 5. Floating gilded label "[E / KLIK] PORTAL WYJŚCIA"
      const lbl = "[E / KLIK] PORTAL WYJŚCIA";
      const bobY = p.y - 168 + Math.sin(time * 4) * 3.5;
      ctx.font = '800 13px "Cinzel", Georgia, serif';
      ctx.textAlign = "center";
      const tw = ctx.measureText(lbl).width + 26;
      drawRoundedRect(ctx, p.x - tw / 2, bobY, tw, 25, 6);
      ctx.fillStyle = "rgba(8, 10, 22, 0.92)";
      ctx.fill();
      ctx.strokeStyle = "#67e8f9";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = "#fef08a";
      ctx.fillText(lbl, p.x, bobY + 17);
      ctx.restore();
    }

    drawLevelUpFx(ctx, fx, time) {
      if (!fx || fx.timer <= 0) return;
      const p = clamp(1 - fx.timer / Math.max(0.01, fx.maxTimer), 0, 1);
      const fadeIn = p < 0.12 ? (p / 0.12) : 1;
      const fadeOut = 1 - Math.pow(p, 1.35);
      const intensity = fadeIn * fadeOut;
      if (intensity <= 0.01) return;

      const x = fx.x;
      const y = fx.y;
      const topY = Math.min(y - 980, (this.camY || 0) - 60);
      const pillarH = Math.max(600, (y + 12) - topY);
      const widthScale = p < 0.22 ? (0.45 + (p / 0.22) * 0.75) : (1.2 - ((p - 0.22) / 0.78) * 0.85);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // 1. Vertical golden sky light pillar descending onto the hero (layered additive gradients)
      const outerW = 195 * widthScale;
      const outerG = ctx.createLinearGradient(x, y + 10, x, topY);
      outerG.addColorStop(0, `rgba(250, 204, 21, ${(0.50 * intensity).toFixed(3)})`);
      outerG.addColorStop(0.45, `rgba(245, 158, 11, ${(0.24 * intensity).toFixed(3)})`);
      outerG.addColorStop(1, "rgba(245, 158, 11, 0)");
      ctx.fillStyle = outerG;
      ctx.fillRect(x - outerW / 2, topY, outerW, pillarH);

      const midW = 92 * widthScale;
      const midG = ctx.createLinearGradient(x, y + 10, x, topY);
      midG.addColorStop(0, `rgba(254, 240, 138, ${(0.75 * intensity).toFixed(3)})`);
      midG.addColorStop(0.55, `rgba(250, 204, 21, ${(0.32 * intensity).toFixed(3)})`);
      midG.addColorStop(1, "rgba(250, 204, 21, 0)");
      ctx.fillStyle = midG;
      ctx.fillRect(x - midW / 2, topY, midW, pillarH);

      const coreW = 28 * Math.max(0.25, widthScale);
      const coreG = ctx.createLinearGradient(x, y + 10, x, topY);
      coreG.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * intensity).toFixed(3)})`);
      coreG.addColorStop(0.35, `rgba(254, 249, 195, ${(0.62 * intensity).toFixed(3)})`);
      coreG.addColorStop(1, "rgba(254, 240, 138, 0)");
      ctx.fillStyle = coreG;
      ctx.fillRect(x - coreW / 2, topY, coreW, pillarH);

      // Ground golden impact pool
      const poolR = 140 * (0.7 + p * 0.55);
      const poolG = ctx.createRadialGradient(x, y + 4, 8, x, y + 4, poolR);
      poolG.addColorStop(0, `rgba(255, 255, 255, ${(0.75 * intensity).toFixed(3)})`);
      poolG.addColorStop(0.42, `rgba(250, 204, 21, ${(0.45 * intensity).toFixed(3)})`);
      poolG.addColorStop(1, "rgba(245, 158, 11, 0)");
      ctx.fillStyle = poolG;
      ctx.beginPath();
      ctx.ellipse(x, y + 4, poolR, poolR * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Dual 360-degree expanding shockwave rings
      const waveEase = 1 - Math.pow(1 - p, 2.2);
      const outerR = 28 + waveEase * 245;
      const innerR = 18 + waveEase * 170;
      ctx.globalAlpha = clamp(intensity * 0.9, 0, 1);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = Math.max(1.5, 6 * (1 - p));
      ctx.beginPath();
      ctx.ellipse(x, y + 2, outerR, outerR * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#fef9c3";
      ctx.lineWidth = Math.max(1, 3.6 * (1 - p));
      ctx.beginPath();
      ctx.ellipse(x, y + 2, innerR, innerR * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 3. Swirling golden rune glyphs rising around hero
      const glyphs = ["✦", "◈", "✧", "❖"];
      ctx.font = '800 14px "Cinzel", Georgia, serif';
      ctx.textAlign = "center";
      for (let i = 0; i < 8; i++) {
        const gPhase = (p * 1.4 + i * 0.125) % 1;
        const gAng = time * 3.8 + (i * Math.PI * 2) / 8;
        const gx = x + Math.cos(gAng) * (42 + gPhase * 28);
        const gy = (y + 4) - gPhase * 165 + Math.sin(gAng) * 14;
        ctx.globalAlpha = Math.sin(gPhase * Math.PI) * intensity;
        ctx.fillStyle = i % 2 === 0 ? "#fef08a" : "#ffffff";
        ctx.fillText(glyphs[i % glyphs.length], gx, gy);
      }

      ctx.restore();
    }

    drawFloatingTexts(ctx, list) {
      for (const f of list) {
        const age = Math.max(0, f.maxLife - f.life);
        const a = clamp(f.life / Math.min(0.35, f.maxLife), 0, 1);
        const isBanner = f.size >= 24;
        const isCrit = f.size >= 20 && !isBanner;
        const basePop = age < 0.14 ? 1 + (1 - age / 0.14) * (isCrit || isBanner ? 0.36 : 0.18) : 1;
        const popScale = basePop * (f.bumpScale || 1.0);
        const cleanText = stripEmojiPrefix(f.text);

        ctx.save();
        ctx.globalAlpha = a;
        let drawX = f.x;
        let drawY = f.y;
        if (isBanner) {
          ctx.font = `700 ${Math.round(f.size * 0.85)}px "Cinzel", Georgia, serif`;
          const tw = ctx.measureText(cleanText).width + 32;
          const isHideoutView = this.engine?.state === "hideout" || (this.engine?.state === "paused" && this.engine?.inHideout);
          const viewW = isHideoutView ? CANVAS_W : (CANVAS_W / CAMERA_ZOOM);
          const camX = isHideoutView ? 0 : (this.camX || 0);
          const minX = camX + (tw * popScale) * 0.5 + 24;
          const maxX = camX + viewW - (tw * popScale) * 0.5 - 24;
          drawX = minX <= maxX ? clamp(f.x, minX, maxX) : (camX + viewW * 0.5);
          ctx.translate(drawX, drawY);
          ctx.scale(popScale, popScale);
          ctx.textAlign = "center";
          drawRoundedRect(ctx, -tw / 2, -f.size * 0.78, tw, f.size * 1.15, 9);
          ctx.fillStyle = "rgba(12, 8, 24, 0.86)";
          ctx.fill();
          ctx.strokeStyle = f.color;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = f.color;
          ctx.fillText(cleanText, 0, 2);
        } else {
          ctx.translate(drawX, drawY);
          ctx.scale(popScale, popScale);
          ctx.textAlign = "center";
          ctx.font = `bold ${Math.round(f.size * 1.15)}px "VT323", monospace`;
          ctx.lineWidth = isCrit ? 4.5 : 3.5;
          ctx.strokeStyle = "rgba(6, 4, 14, 0.92)";
          ctx.strokeText(cleanText, 0, 0);
          ctx.fillStyle = f.color;
          ctx.fillText(cleanText, 0, 0);
        }
        ctx.restore();
      }
    }
  }


  return {
    HordeRenderer,
    getIconLib,
    stripEmojiPrefix,
    drawRoundedRect,
    _collectHeroStatusBadges,
    _drawHeroStatusBadgesOnCtx
  };
});
