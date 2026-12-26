/* Standalone Fullscreen 2.5D WASD Action-Autobattler (PoE-inspired, crystal-clear Polish UI)
 * - Full WASD / Arrow movement + auto-attacking hero (80 animation frames)
 * - Deliberate 3-5 minute wave-paced maps (6 Waves + 2 Events + Boss)
 * - Starts with 1 Spell, unlocks 2nd & 3rd Spells via Level-Up 3-card drafts
 * - Simple, readable Polish gear, runes, flasks, altars/breaches, and 3-portal maps
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.HordeGame = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  // Load modular pure blocks cleanly in both Browser (window.Game via <script> on file://) and Node/CommonJS
  const Game = (root && root.Game) || (root ? (root.Game = {}) : {});
  const HordeConfig = Game.Config || (typeof require === "function" ? require("./modules/horde_config.js") : null);
  const HordeData = Game.Data || (typeof require === "function" ? require("./modules/horde_data.js") : null);
  const HordeMath = Game.Math || (typeof require === "function" ? require("./modules/horde_math.js") : null);
  const HordeItems = Game.Items || (typeof require === "function" ? require("./modules/horde_items.js") : null);
  const HordeRendererMod = Game.Renderer || (typeof require === "function" ? require("./modules/horde_renderer.js") : null);

  const {
    GAME_VERSION, MAX_PLAYER_LEVEL, MAX_GEM_TIER, SELL_PRICE_RATIO, GLOBAL_REACTION_ICD, SPELL_UNLOCK_LEVELS,
    getItemSellValue, CANVAS_W, CANVAS_H, CAMERA_ZOOM, WORLD_W, WORLD_H,
    FLOOR_MIN_X, FLOOR_MAX_X, FLOOR_MIN_Y, FLOOR_MAX_Y, HERO_START_X, HERO_START_Y,
    ARENA_BOX, ARENA_SPAWN_CONFIG, HIDEOUT_BOX, HIDEOUT_PORTAL_POS, HIDEOUT_STATION_POS,
    HIDEOUT_TORCH_POS, HIDEOUT_TROPHY_MOUNTS, VENDOR_BARK_LINES, FEATURES, STORAGE_KEY,
    ContentCatalog, SKILL_TIER_PERKS, WEAPON_CLASS_IDS, GEAR_SLOT_KEYS,
    getMapMonsterLevel, getGemDropMLvlMul, getCurrencyMLvlScale, rollStochasticInt,
    rollGemTierForMLvl, computeScaledArmorRating, getXpToNextLevel
  } = HordeConfig;

  const {
    DIFFICULTIES, RUNE_UNLOCK_GATES, BIOMES, ENEMIES, EXPANSION_ENEMIES,
    BLUE_MODS, CHAMPION_MODS, WAVE_PLAN, SPELLS, RUNES, MAP_MODS,
    RARITIES, ITEM_NAMES, SPELL_ENCHANT_PROFILES
  } = HordeData;

  const {
    clamp, dist, pick, hexToRgba, getSpellEnchantProfile, getHeroWeaponAnchorOffset,
    segmentIntersectsCircle, raycastObstacles, resolveCircleObstacles, formatTime
  } = HordeMath;

  const {
    getWeaponClassDef, getEnemyDef, itemIconFor, generateItem, computeUniqueBaseStats,
    _resolveUniqueCatalogEntry, generateUniqueItemById, generateWorldUniqueItem,
    generateBossUniqueItem, normalizeLegacyUniqueItem, normalizeLegacyArmorItem, getEffectiveItemStats
  } = HordeItems;

  const {
    HordeRenderer, getIconLib, stripEmojiPrefix
  } = HordeRendererMod;

  // =========================================================================
  // STANDALONE 2.5D WASD HORDE ENGINE
  // =========================================================================
  class HordeEngine {
    constructor(options = {}) {
      this.rng = options.rng || Math.random;
      this.onExitPortalPrompt = typeof options.onExitPortalPrompt === "function" ? options.onExitPortalPrompt : null;
      this.listeners = {};
      this.keys = {};

      // Persistent Player Progression
      this.tier = 1;
      this.highestTier = 1;
      this.difficulty = "normal"; // "normal" | "hard" | "nightmare"
      this.hasChosenStarter = false;
      this.starterWeaponClass = "sword";
      this.level = 1;
      this.xp = 0;
      this.xpToNext = getXpToNextLevel(1);
      this.skillPoints = 0;
      this.gold = 60;
      this.ignisEmbers = 0;
      this.runeEssence = 0;
      this.vendorSessionRerolls = 0;
      this.vendorTargetILvl = null;
      this.totalKills = 0;
      this.bestDps = 0;
      this.autoSellCommon = true;
      this.clearedTiers = {};
      this.breachesCleared = 0;
      this.nextGemUid = 1;
      this.spellCastCount = 0;
      this.gamblePityCount = 0;
      this._firstSkillDropped = false;
      this._firstSupportDropped = false;
      this._secondSupportDropped = false;

      // Base hero upgrades (earned via Level-Up 3-card drafts!)
      this.bonuses = {
        atkPct: 0,
        spellPct: 0,
        maxHpFlat: 0,
        apsPct: 0,
        critFlat: 0,
        critDmgPct: 0,
        leechPct: 0,
        movePct: 0,
        aoePct: 0,
        cdrPct: 0
      };

      // Ekwipunek 2.5 — 8 Classic ARPG Slots + Unlimited Backpack + v0.5.0 Hideout Stash!
      this.equipment = {
        weapon: this._makeStarterWeapon("sword"),
        shield: this._makeStarterOffhand("sword"),
        helmet: null,
        armor: null,
        boots: null,
        amulet: null,
        ring: null,
        ring2: null
      };
      this.backpack = [];
      this.stash = [];
      this.discoveredUniques = {};
      this.bossTrophies = {};
      this.activeContracts = [];
      this.vendorStock = [];
      this.vendorRerolls = 0;

      // v0.5.0 Map Device Configuration (14 rollable mods + 4 rarities + lock 1 mod + live Hideout Portal)
      this.activeMapConfig = {
        tier: 1,
        rarity: "normal",
        mods: [],
        lockedModId: null,
        portalOpen: false,
        portalTier: 1,
        portalBiomeId: "throne_of_bones"
      };
      this.hideout = {
        moveTarget: null,
        nearStation: null,
        portalTransition: null,
        ignisQuoteIdx: 0,
        ignisPingTimer: 2.8,
        pendingInteract: null,
        // v0.5.5 Living Hideout: 4 clickable torches, smooth chest lid opening, Zdzisław merchant barks!
        torches: HIDEOUT_TORCH_POS.map((tp, idx) => ({ id: idx, x: tp.x, y: tp.y, lit: true })),
        stashOpenProgress: 0,
        vendorBark: VENDOR_BARK_LINES[0],
        vendorBarkTimer: 5.5,
        vendorBarkIdx: 0
      };
      this.hideoutDummies = [this._createTrainingDummy("normal", 0)];
      this.hideoutDummy = this.hideoutDummies[0];
      this.startInHideout = Boolean(options.startInHideout);

      // v0.4.0 FREE-FORM PoE GEM SYSTEM: Start with ZERO Spells & ZERO Gems!
      // 4 Chains × [1 Skill Socket + 3 UNIVERSAL Support Sockets] — stack ANY support combination!
      this.gemStash = []; // [{ uid, kind: "skill"|"trigger"|"delivery"|"effect", gemId, tier: 1..3, equippedChain: null|0..3, equippedSocket: null|"skill"|0|1|2 }]
      this.unlockedSpells = [];
      this.ownedRunes = {};
      this.spellSlots = [
        { slotIdx: 0, ownerSlotId: "slot_0", unlocked: true, unlockLevel: SPELL_UNLOCK_LEVELS[0], skillUid: null, supportUids: [null, null, null], triggerUid: null, deliveryUid: null, effectUid: null, spellId: null, triggerId: null, deliveryId: null, effectId: null, supportIds: [], cd: 0, maxCd: 1, hitProcCd: 0, lastProcAt: -99 },
        { slotIdx: 1, ownerSlotId: "slot_1", unlocked: false, unlockLevel: SPELL_UNLOCK_LEVELS[1], skillUid: null, supportUids: [null, null, null], triggerUid: null, deliveryUid: null, effectUid: null, spellId: null, triggerId: null, deliveryId: null, effectId: null, supportIds: [], cd: 0, maxCd: 1, hitProcCd: 0, lastProcAt: -99 },
        { slotIdx: 2, ownerSlotId: "slot_2", unlocked: false, unlockLevel: SPELL_UNLOCK_LEVELS[2], skillUid: null, supportUids: [null, null, null], triggerUid: null, deliveryUid: null, effectUid: null, spellId: null, triggerId: null, deliveryId: null, effectId: null, supportIds: [], cd: 0, maxCd: 1, hitProcCd: 0, lastProcAt: -99 },
        { slotIdx: 3, ownerSlotId: "slot_3", unlocked: false, unlockLevel: SPELL_UNLOCK_LEVELS[3], skillUid: null, supportUids: [null, null, null], triggerUid: null, deliveryUid: null, effectUid: null, spellId: null, triggerId: null, deliveryId: null, effectId: null, supportIds: [], cd: 0, maxCd: 1, hitProcCd: 0, lastProcAt: -99 }
      ];
      this.dmgLog = {};
      this.mapPeakDps = 0;
      this.mapLootStats = { common: 0, rare: 0, epic: 0, legendary: 0, unique: 0, gems: 0, gold: 0, embers: 0, essence: 0 };
      this.lastEquipError = null;

      // Map State
      this.state = "running"; // "hideout" | "running" | "paused" | "levelup" | "altar" | "portal_pause" | "map_complete" | "map_failed"
      this.speed = 1;
      this.portals = 3;
      this.portalsLostThisMap = 0;
      this.mapRarity = "normal";
      this.mapMods = [];
      this.riskyMap = false;
      this.mapTime = 0;
      this.waveIdx = 0; // 0..4 (WAVE_PLAN: 4 dense waves + Boss)
      this.waveKills = 0;
      this.waveSpawned = 0;
      this.waveRaresSpawned = 0;
      this.waveTimer = 0.7;
      this.mapKills = 0;
      this.bossSpawned = false;
      this.bossActive = false;
      this.bossDefeated = false;
      this.waveDone = false;
      this.arenaClearPhase = null;
      this.exitPortal = null;
      this._victoryTimer = 0;
      this.levelUpFx = null;
      this.levelUpFlashTimer = 0;
      this.slotAssignTimer = 0;
      this.altarBonuses = { lootBonus: 0, mobDmg: 0, mobSpeed: 0, packMul: 0 };
      this.activeAltar = null;
      this.pendingLevelUp = null;
      this.levelUpRerolls = 0;
      this.activeBreakthroughs = {}; // per-map Breakthrough & Pact cards
      this.breach = null;
      this.activeMapEvent = null;
      this.mapEventQueue = [];
      this.mapEventsCompleted = 0;
      this.spawnRifts = [];
      this.arenaProps = [];
      this.aftershocks = [];
      this.showTacticalMap = false;
      this.mapModState = {
        meteorTimer: 3.5,
        galeTimer: 4.5,
        galeActive: 0,
        galeDir: 1,
        acidTimer: 5.0,
        pylonAngle: 0,
        pylonHitCd: 0,
        pylonBeams: [],
        craters: [],
        eclipseTorches: [],
        bloodZoneTimer: 6.0,
        ancientCaches: [],
        lightningTimer: 3.8,
        gravityTimer: 6.2,
        gravityWells: []
      };

      // Hero Physics & Combat State
      this.hero = {
        x: HERO_START_X,
        y: HERO_START_Y,
        radius: 22,
        vx: 0,
        vy: 0,
        moveDirX: 1,
        moveDirY: 0,
        facing: 1,
        bodyFacing: 1,
        walkPhase: 0,
        footstepDist: 0,
        isMoving: false,
        orbitalMoveTimer: 0,
        critSpeedBuff: 0,
        hasteCrystalBuff: 0,
        inTorchLight: false,
        hp: 145,
        maxHp: 145,
        mana: 16,
        maxMana: 16,
        barrier: 0,
        atkCd: 0,
        attackCount: 0,
        hitCount: 0,
        killCounter: 0,
        anim: "idle",
        animTimer: 0,
        animDuration: 0.4,
        guardCd: 0,
        guardMaxCd: 8.5,
        guardActive: 0,
        guardWindowDuration: 0.55,
        guardParryWindow: 0.26,
        guardElapsed: 0,
        guardBlockedHit: false,
        guardHitsTaken: 0,
        guardGraceTimer: 0,
        stillTimer: 0,
        counterBuff: 0,
        counterDmgBonus: 0,
        counterCritBonus: 0,
        leechPool: 24,
        lifeFlask: 100,
        lifeFlaskCd: 0,
        lifeFlaskHotTimer: 0,
        lifeFlaskHotRate: 0,
        speedFlask: 100,
        speedFlaskCd: 0,
        speedBuff: 0,
        speedBurstTimer: 0,
        shadowStepBuff: 0,
        frenzyStacks: 0,
        frenzyTimer: 0,
        guaranteedCrits: 0,
        moveChargeDist: 0,
        frostAuraTick: 0,
        invulnTimer: 0,
        burnTimer: 0,
        burnDps: 0,
        poisonTimer: 0,
        poisonDps: 0,
        bleedTimer: 0,
        bleedDps: 0,
        chillTimer: 0,
        shockTimer: 0,
        sunderTimer: 0,
        spellEnchant: null,
        weaponSparkTimer: 0,
        focusEnemyId: null,
        thcCycleTimer: 0,
        thcBuffTimer: 0,
        obszczymurAuraTimer: 0,
        tataGuardCd: 0,
        misiekMoveTimer: 0,
        misiekSprintTimer: 0,
        misiekSparkTimer: 0,
        korisPulseTimer: 0
      };

      this.time = 0;
      this.dummyCombatTimer = 0;
      this.cameraX = 0;
      this.cameraY = 0;
      this.shakeTimer = 0;
      this.shakeMag = 0;
      this.hitstopTimer = 0;
      this.nextId = 1;
      this.enemies = [];
      this.totems = [];
      this.activeCages = [];
      this.cageGlobalCd = 0;
      this.enemyLasers = [];
      this.orbitals = [];
      this.orbitSlotHitCd = new Map();
      this._corpseBoomWindow = null;
      this.skyMeteors = [];
      this.beams = [];
      this.corpses = [];
      this.projectiles = [];
      this.particles = [];
      this.lightningBolts = [];
      this.hazardZones = [];
      this.poisonClouds = [];
      this.pendingSpellEchoes = [];
      this.gravityVortexes = [];
      this.cursedZones = [];
      this.floatingTexts = [];
      this.lootDrops = [];
      this.lootFountain = [];
      this.damageWindow = [];

      this.load();
      this.syncSpellSlotRefs();
      this._ensureContracts();
      if (!Array.isArray(this.vendorStock) || this.vendorStock.length === 0) this.refreshVendorStock(false);
      if (this.startInHideout) {
        this.enterHideout(false);
      } else {
        this.startMap(this.tier, false);
      }
    }

    _makeStarterWeapon(weaponClassId) {
      const cls = WEAPON_CLASS_IDS.includes(weaponClassId) ? weaponClassId : "sword";
      const wc = getWeaponClassDef(cls);
      const icons = {
        sword: "img/icons/v2/swords/sword_1.png",
        staff: "img/icons/v2/staves/staff_1.png",
        bow: "img/icons/v2/bows/bow_1.png",
        daggers: "img/icons/v2/daggers/dagger_1.png",
        warhammer: "img/icons/v2/warhammers/hammer_1.png"
      };
      const names = {
        sword: "Miecz Nowicjusza",
        staff: "Sękaty Kostur",
        bow: "Łuk Zwiadowcy",
        daggers: "Podwójne Koziki",
        warhammer: "Kowalski Młot"
      };
      const ds = wc.damageScale || { atkMul: 1, spellMul: 0.55 };
      const twoHandMul = (cls === "daggers" || cls === "warhammer") ? 1.18 : 1.0;
      return {
        id: `starter_${cls}`,
        slot: "weapon",
        isStaff: cls === "staff",
        weaponClass: cls,
        weaponClassName: wc.name,
        attackStyle: wc.attackStyle,
        svgIcon: wc.svgIcon,
        accentColor: wc.accentColor,
        name: names[cls],
        rarity: "Zwykły",
        rarityKey: "common",
        color: "#cbd5e1",
        icon: icons[cls],
        upgrade: 0,
        itemLevel: 1,
        reqLevel: 1,
        isEmpowered: false,
        forgeTier: 0,
        maxForgeTier: 3,
        atk: Math.max(7, Math.round(14 * ds.atkMul * twoHandMul)),
        spell: Math.max(5, Math.round(12 * ds.spellMul)),
        hp: cls === "warhammer" ? 24 : 0, armor: 0, crit: cls === "daggers" ? 4 : 1, leech: 0, movePct: 0, cdrPct: 0,
        trait: null, secondTrait: null, power: null, _v095ArmorRating: true, price: 25
      };
    }

    _makeStarterOffhand(weaponClassId) {
      if (weaponClassId === "bow") {
        return {
          id: "starter_quiver", slot: "shield", offhandSubtype: "quiver", isStaff: false,
          weaponClassName: "Kołczan", svgIcon: "bow", accentColor: "#a3e635",
          name: "Skórzany Kołczan", rarity: "Zwykły", rarityKey: "common", color: "#cbd5e1",
          icon: "img/icons/v2/quivers/quiver_1.png",
          upgrade: 0, itemLevel: 1, reqLevel: 1, isEmpowered: false, forgeTier: 0, maxForgeTier: 3,
          atk: 5, spell: 0, hp: 10, armor: 2, crit: 2, leech: 0, movePct: 4, cdrPct: 0,
          trait: null, secondTrait: null, power: null, _v095ArmorRating: true, price: 20
        };
      }
      if (weaponClassId === "staff") {
        return {
          id: "starter_focus", slot: "shield", offhandSubtype: "focus", isStaff: false,
          weaponClassName: "Fokus", svgIcon: "staff", accentColor: "#a78bfa",
          name: "Kula Adepta", rarity: "Zwykły", rarityKey: "common", color: "#cbd5e1",
          icon: "img/icons/v2/focuses/focus_1.png",
          upgrade: 0, itemLevel: 1, reqLevel: 1, isEmpowered: false, forgeTier: 0, maxForgeTier: 3,
          atk: 0, spell: 10, hp: 22, armor: 4, crit: 1, leech: 0, movePct: 4, cdrPct: 5,
          trait: null, secondTrait: null, power: null, _v095ArmorRating: true, price: 20
        };
      }
      if (weaponClassId === "daggers" || weaponClassId === "warhammer") {
        return null; // Two-handed / dual-wield start without clunky shield!
      }
      return {
        id: "starter_shield", slot: "shield", offhandSubtype: "shield", isStaff: false,
        weaponClassName: "Tarcza", svgIcon: "shield", accentColor: "#cbd5e1",
        name: "Drewniana Tarcza", rarity: "Zwykły", rarityKey: "common", color: "#cbd5e1",
        icon: "img/icons/v2/shields/shield_1.png",
        upgrade: 0, itemLevel: 1, reqLevel: 1, isEmpowered: false, forgeTier: 0, maxForgeTier: 3,
        atk: 0, spell: 0, hp: 25, armor: 7, crit: 0, leech: 0, movePct: 0, cdrPct: 0,
        trait: null, secondTrait: null, power: null, _v095ArmorRating: true, price: 20
      };
    }

    // v0.5.5 Full New Adventure Reset: wipes ALL progression (unlocked tiers/maps, gold, level, gems, stash, trophies, contracts & gear)!
    resetNewAdventure(weaponClassId = "sword") {
      const cls = WEAPON_CLASS_IDS.includes(weaponClassId) ? weaponClassId : "sword";
      if (typeof localStorage !== "undefined") {
        try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
      }
      this.starterWeaponClass = cls;
      this.hasChosenStarter = true;
      this.tier = 1;
      this.highestTier = 1;
      this.difficulty = "normal";
      this.clearedTiers = {};
      this.breachesCleared = 0;
      this.totalKills = 0;
      this.bestDps = 0;
      this.level = 1;
      this.xp = 0;
      this.xpToNext = getXpToNextLevel(1);
      this.skillPoints = 0;
      this.gold = 60;
      this.ignisEmbers = 0;
      this.runeEssence = 0;
      this.vendorSessionRerolls = 0;
      this.vendorTargetILvl = null;
      this.nextGemUid = 1;
      this.bonuses = { atkPct: 0, spellPct: 0, maxHpFlat: 0, apsPct: 0, critFlat: 0, critDmgPct: 0, leechPct: 0, movePct: 0, aoePct: 0, cdrPct: 0 };
      this.equipment = {
        weapon: this._makeStarterWeapon(cls),
        shield: this._makeStarterOffhand(cls),
        helmet: null, armor: null, boots: null, amulet: null, ring: null, ring2: null
      };
      this.backpack = [];
      this.stash = [];
      this.discoveredUniques = {};
      this.bossTrophies = {};
      this.activeContracts = [];
      this.vendorStock = [];
      this.vendorRerolls = 0;
      this.activeMapConfig = {
        tier: 1,
        rarity: "normal",
        mods: [],
        lockedModId: null,
        portalOpen: false,
        portalTier: 1,
        portalBiomeId: "throne_of_bones"
      };
      this.gemStash = [];
      this.gamblePityCount = 0;
      this.orbitSlotHitCd = new Map();
      this._firstSkillDropped = false;
      this._firstSupportDropped = false;
      this._secondSupportDropped = false;
      this.spellSlots = [
        { slotIdx: 0, ownerSlotId: "slot_0", unlocked: true, unlockLevel: SPELL_UNLOCK_LEVELS[0], skillUid: null, supportUids: [null, null, null], triggerUid: null, deliveryUid: null, effectUid: null, spellId: null, triggerId: null, deliveryId: null, effectId: null, supportIds: [], cd: 0, maxCd: 1, hitProcCd: 0, lastProcAt: -99 },
        { slotIdx: 1, ownerSlotId: "slot_1", unlocked: false, unlockLevel: SPELL_UNLOCK_LEVELS[1], skillUid: null, supportUids: [null, null, null], triggerUid: null, deliveryUid: null, effectUid: null, spellId: null, triggerId: null, deliveryId: null, effectId: null, supportIds: [], cd: 0, maxCd: 1, hitProcCd: 0, lastProcAt: -99 },
        { slotIdx: 2, ownerSlotId: "slot_2", unlocked: false, unlockLevel: SPELL_UNLOCK_LEVELS[2], skillUid: null, supportUids: [null, null, null], triggerUid: null, deliveryUid: null, effectUid: null, spellId: null, triggerId: null, deliveryId: null, effectId: null, supportIds: [], cd: 0, maxCd: 1, hitProcCd: 0, lastProcAt: -99 },
        { slotIdx: 3, ownerSlotId: "slot_3", unlocked: false, unlockLevel: SPELL_UNLOCK_LEVELS[3], skillUid: null, supportUids: [null, null, null], triggerUid: null, deliveryUid: null, effectUid: null, spellId: null, triggerId: null, deliveryId: null, effectId: null, supportIds: [], cd: 0, maxCd: 1, hitProcCd: 0, lastProcAt: -99 }
      ];
      this.syncSpellSlotRefs();
      this._ensureContracts();
      this.refreshVendorStock(false);
      this.playSound("weapon_select");
      if (weaponClassId === null) {
        this.hasChosenStarter = false;
        if (this.startInHideout) this.enterHideout(false);
        this.save();
        this.emit("reset_run");
        this.emit("state_changed");
        return true;
      }
      if (this.startInHideout) {
        this.enterHideout(false);
      } else {
        this.startMap(1, false);
      }
      this.save();
      this.emit("starter_selected", { weaponClass: cls, fullReset: true });
      this.emit("state_changed");
      return true;
    }

    selectStarterWeapon(weaponClassId) {
      return this.resetNewAdventure(weaponClassId);
    }

    // =========================================================================
    // v0.5.5 LIVING INTERACTIVE 2.5D HIDEOUT (KRYJÓWKA):
    // 3-Dummy AoE Mode, Clickable Wall Torches, Proximity Chest, Animated Zdzisław & Boss Trophies!
    // =========================================================================
    _createTrainingDummy(mode = "normal", idx = 0) {
      const m = ["normal", "trio", "armored", "boss"].includes(mode) ? mode : "normal";
      const pos = HIDEOUT_STATION_POS.training_dummy;
      const offsets = m === "trio"
        ? [{ dx: -44, dy: -22 }, { dx: 46, dy: -6 }, { dx: -8, dy: 44 }]
        : [{ dx: 0, dy: 0 }];
      const off = offsets[idx] || offsets[0];
      const armor = m === "armored" ? 0.25 : m === "boss" ? 0.18 : 0;
      const maxEs = m === "boss" ? 3000 : 0;
      return {
        id: 999901 + idx,
        key: "training_dummy",
        name: m === "trio" ? `Manekin AoE #${idx + 1}` : m === "armored" ? "Manekin (Opancerzony 25%)" : m === "boss" ? "Manekin (Boss)" : "Manekin Treningowy",
        role: "dummy",
        rarity: m === "boss" ? "boss" : m === "armored" ? "rare" : "normal",
        isDummy: true,
        mode: m,
        x: pos.x + off.dx,
        y: pos.y + off.dy,
        vx: 0,
        lastX: pos.x + off.dx,
        lastY: pos.y + off.dy,
        enteredArena: true,
        facing: -1,
        hp: 9999999,
        maxHp: 9999999,
        es: maxEs,
        maxEs,
        esRegenDelay: 0,
        dmg: 0,
        speed: 0,
        range: 0,
        armor,
        size: m === "trio" ? 104 : 118,
        xp: 0,
        mods: [],
        anim: "idle",
        animTimer: 0,
        hitFlash: 0,
        hitRecoilTimer: 0,
        wobble: 0,
        burnTimer: 0, burnDps: 0,
        poisonStacks: 0, poisonTimer: 0, poisonDpsPerStack: 0,
        bleedStacks: 0, bleedTimer: 0, bleedDps: 0,
        shockTimer: 0,
        sunderStacks: 0, sunderTimer: 0,
        chillTimer: 0, stunTimer: 0,
        reactionCooldowns: {},
        bleedAmpTimer: 0,
        frozenChainTimer: 0,
        totalDamageTaken: 0,
        lastHitAt: -99
      };
    }

    setDummyMode(mode) {
      const m = ["normal", "trio", "armored", "boss"].includes(mode) ? mode : "normal";
      const count = m === "trio" ? 3 : 1;
      this.hideoutDummies = [];
      for (let i = 0; i < count; i++) {
        this.hideoutDummies.push(this._createTrainingDummy(m, i));
      }
      this.hideoutDummy = this.hideoutDummies[0];
      this.resetDummyDps();
      this.emit("state_changed");
      return this.hideoutDummy;
    }

    resetDummyDps() {
      this.damageWindow = [];
      this.dmgLog = {};
      for (const d of (this.hideoutDummies || [this.hideoutDummy].filter(Boolean))) {
        d.totalDamageTaken = 0;
        d.es = d.maxEs;
      }
      this.emit("state_changed");
    }

    toggleHideoutTorch(torchIdx) {
      const t = this.hideout?.torches?.[torchIdx];
      if (!t) return false;
      t.lit = !t.lit;
      this.spawnBurst(t.x, t.y - 6, t.lit ? "#fb923c" : "#94a3b8", 12);
      this.playSound(t.lit ? "anvil_ping" : "stash_open");
      this.addFloatingText(t.x, t.y - 26, t.lit ? "🔥 POCHODNIA ZAPALONA" : "💨 POCHODNIA ZGASZONA", t.lit ? "#fde047" : "#94a3b8", 14, 1.0);
      this.emit("state_changed");
      return t.lit;
    }

    getHideoutStations() {
      const catStations = (ContentCatalog && Array.isArray(ContentCatalog.HIDEOUT_STATIONS))
        ? ContentCatalog.HIDEOUT_STATIONS
        : [];
      return catStations.map((st) => {
        const pos = HIDEOUT_STATION_POS[st.id] || { x: st.x, y: st.y, sprite: null, radius: st.interactRadius || 84 };
        return {
          ...st,
          x: pos.x,
          y: pos.y,
          sprite: pos.sprite || null,
          interactRadius: pos.radius || st.interactRadius || 86
        };
      });
    }

    enterHideout(refreshVendor = true) {
      this.state = "hideout";
      this.bossActive = false;
      this.bossDefeated = false;
      this.waveDone = false;
      this.arenaClearPhase = null;
      this.exitPortal = null;
      this._victoryTimer = 0;
      this.levelUpFx = null;
      this.levelUpFlashTimer = 0;
      this.activeAltar = null;
      this.pendingLevelUp = null;
      this.breach = null;
      this.activeMapEvent = null;
      this.spawnRifts = [];
      this.arenaProps = [];
      this.aftershocks = [];
      this.enemies = [];
      this.totems = [];
      this.activeCages = [];
      this.cageGlobalCd = 0;
      this.enemyLasers = [];
      this.orbitals = [];
      this.orbitSlotHitCd = new Map();
      this._corpseBoomWindow = null;
      this.skyMeteors = [];
      this.beams = [];
      this.corpses = [];
      this.projectiles = [];
      this.particles = [];
      this.lightningBolts = [];
      this.hazardZones = [];
      this.poisonClouds = [];
      this.pendingSpellEchoes = [];
      this.gravityVortexes = [];
      this.cursedZones = [];
      this.floatingTexts = [];
      this.lootDrops = [];
      this.lootFountain = [];
      this.damageWindow = [];
      this.dmgLog = {};
      this.activeBreakthroughs = {};

      let st = this.getHeroStats();
      this.hero.x = 640;
      this.hero.y = 532;
      this.hero.vx = 0;
      this.hero.vy = 0;
      this.hero.facing = 1;
      this.hero.bodyFacing = 1;
      this.hero.moveDirX = 1;
      this.hero.moveDirY = 0;
      this.hero.isMoving = false;
      this.hero.anim = "idle";
      this.hero.hp = st.maxHp;
      this.hero.maxHp = st.maxHp;
      this.hero.mana = st.maxMana;
      this.hero.maxMana = st.maxMana;
      this.hero.barrier = Math.round(st.maxHp * 0.05);
      this.hero.lifeFlask = 100;
      this.hero.lifeFlaskCd = 0;
      this.hero.lifeFlaskHotTimer = 0;
      this.hero.lifeFlaskHotRate = 0;
      this.hero.speedFlask = 100;
      this.hero.speedFlaskCd = 0;
      this.hero.speedBuff = 0;
      this.hero.speedBurstTimer = 0;
      this.hero.guardCd = 0;
      this.hero.guardActive = 0;
      this.hero.guardElapsed = 0;
      this.hero.guardBlockedHit = false;
      this.hero.counterBuff = 0;
      this.hero.counterDmgBonus = 0;
      this.hero.counterCritBonus = 0;
      this.hero.burnTimer = 0;
      this.hero.poisonTimer = 0;
      this.hero.bleedTimer = 0;
      this.hero.chillTimer = 0;
      this.hero.shockTimer = 0;
      this.hero.sunderTimer = 0;
      this.hero.spellEnchant = null;
      this.hero.weaponSparkTimer = 0;
      this.hero.focusEnemyId = null;
      this.hero.thcCycleTimer = 0;
      this.hero.thcBuffTimer = 0;
      this.hero.obszczymurAuraTimer = 0;
      this.hero.tataGuardCd = 0;
      this.hero.misiekMoveTimer = 0;
      this.hero.misiekSprintTimer = 0;
      this.hero.misiekSparkTimer = 0;
      this.hero.korisPulseTimer = 0;
      this.dummyCombatTimer = 0;
      for (const s of this.spellSlots) { s.cd = 0; s.hitProcCd = 0; }

      this.hideout.moveTarget = null;
      this.hideout.pendingInteract = null;
      this.hideout.portalTransition = null;
      this.hideout.nearStation = null;
      const prevDummyMode = this.hideoutDummy?.mode || "normal";
      const dCount = prevDummyMode === "trio" ? 3 : 1;
      this.hideoutDummies = [];
      for (let i = 0; i < dCount; i++) this.hideoutDummies.push(this._createTrainingDummy(prevDummyMode, i));
      this.hideoutDummy = this.hideoutDummies[0];
      if (!Array.isArray(this.hideout.torches) || this.hideout.torches.length !== HIDEOUT_TORCH_POS.length) {
        this.hideout.torches = HIDEOUT_TORCH_POS.map((tp, idx) => ({ id: idx, x: tp.x, y: tp.y, lit: true }));
      }
      this.activeMapConfig.tier = Math.min(this.activeMapConfig.tier || this.tier, this.highestTier);
      this.activeMapConfig.portalBiomeId = this.getBiome(this.activeMapConfig.tier).id;
      this._ensureContracts();
      if (refreshVendor || !this.vendorStock || this.vendorStock.length === 0) {
        this.refreshVendorStock(false);
      }

      if (root && root.AudioEngine && typeof root.AudioEngine.setBiomeMusic === "function") {
        root.AudioEngine.setBiomeMusic("hideout");
      }
      this.save();
      this.emit("hideout_entered", { tier: this.activeMapConfig.tier, portalOpen: this.activeMapConfig.portalOpen });
      this.emit("state_changed");
    }

    stepHideout(rawDt) {
      if (this.state !== "hideout") return;
      const dt = clamp(rawDt, 0.001, 0.05);
      this.time += dt;
      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

      // Portal suction transition (0.45s) -> launch configured Map!
      if (this.hideout.portalTransition) {
        const pt = this.hideout.portalTransition;
        pt.elapsed += dt;
        const t = clamp(pt.elapsed / pt.duration, 0, 1);
        this.hero.x += (HIDEOUT_PORTAL_POS.x - this.hero.x) * Math.min(1, dt * 10);
        this.hero.y += (HIDEOUT_PORTAL_POS.y - this.hero.y) * Math.min(1, dt * 10);
        if (this.rng() < 0.75) {
          const ang = this.rng() * Math.PI * 2;
          const r = 30 + (1 - t) * 75;
          this.particles.push({
            kind: "spark",
            x: HIDEOUT_PORTAL_POS.x + Math.cos(ang) * r,
            y: HIDEOUT_PORTAL_POS.y + Math.sin(ang) * r * 0.6,
            vx: -Math.cos(ang) * 140,
            vy: -Math.sin(ang) * 90,
            size: 3.5,
            color: pt.color || "#38bdf8",
            life: 0.25,
            maxLife: 0.25
          });
        }
        this.updateParticles(dt);
        if (pt.elapsed >= pt.duration) {
          const targetTier = pt.tier || this.activeMapConfig.tier || this.tier;
          this.hideout.portalTransition = null;
          this.activeMapConfig.portalOpen = false;
          this.mapRarity = this.activeMapConfig.rarity || "normal";
          this.mapMods = (this.activeMapConfig.mods || []).map((m) => ({ ...m }));
          this.riskyMap = this.mapRarity === "cursed";
          this.startMap(targetTier, true);
        }
        return;
      }

      let st = this.getHeroStats();
      this.hero.maxHp = st.maxHp;
      this.hero.hp = st.maxHp;
      this.hero.maxMana = st.maxMana;
      this.hero.mana = clamp(this.hero.mana + st.manaRegen * 2 * dt, 0, st.maxMana);
      this.hero.guardCd = Math.max(0, this.hero.guardCd - dt);
      if (this.hero.guardGraceTimer > 0) {
        this.hero.guardGraceTimer = Math.max(0, this.hero.guardGraceTimer - dt);
      }
      if (this.hero.guardActive > 0) {
        this.hero.guardActive = Math.max(0, this.hero.guardActive - dt);
        this.hero.guardElapsed = Math.min(this.hero.guardWindowDuration || 0.55, (this.hero.guardElapsed || 0) + dt);
        if (this.hero.guardActive <= 0) {
          this.hero.guardElapsed = 0;
          this.hero.guardGraceTimer = 0;
          this.hero.guardHitsTaken = 0;
        }
      }
      if (this.hero.counterBuff > 0) {
        this.hero.counterBuff = Math.max(0, this.hero.counterBuff - dt);
        if (this.hero.counterBuff <= 0) {
          this.hero.counterDmgBonus = 0;
          this.hero.counterCritBonus = 0;
        }
      }
      this.hero.speedBuff = Math.max(0, this.hero.speedBuff - dt);
      this.hero.speedBurstTimer = Math.max(0, (this.hero.speedBurstTimer || 0) - dt);
      this.hero.speedFlaskCd = Math.max(0, (this.hero.speedFlaskCd || 0) - dt);
      this.hero.lifeFlaskCd = Math.max(0, (this.hero.lifeFlaskCd || 0) - dt);
      this.hero.shadowStepBuff = Math.max(0, (this.hero.shadowStepBuff || 0) - dt);
      if ((this.hero.frenzyTimer || 0) > 0) {
        this.hero.frenzyTimer -= dt;
        if (this.hero.frenzyTimer <= 0) this.hero.frenzyStacks = 0;
      }
      this._tickHeroWeaponGlow(dt);
      this._tickUniqueTimerDecay(dt);

      // WASD overrides click-to-walk
      let mx = 0, my = 0;
      if (this.keys.KeyW || this.keys.ArrowUp) my -= 1;
      if (this.keys.KeyS || this.keys.ArrowDown) my += 1;
      if (this.keys.KeyA || this.keys.ArrowLeft) mx -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight) mx += 1;
      if (mx !== 0 || my !== 0) {
        this.hideout.moveTarget = null;
        this.hideout.pendingInteract = null;
      } else if (this.hideout.moveTarget) {
        const dx = this.hideout.moveTarget.x - this.hero.x;
        const dy = this.hideout.moveTarget.y - this.hero.y;
        const d = Math.hypot(dx, dy);
        if (d <= 14) {
          this.hideout.moveTarget = null;
          if (this.hideout.pendingInteract) {
            const targetId = this.hideout.pendingInteract;
            this.hideout.pendingInteract = null;
            if (targetId === "enter_portal") {
              this.beginPortalTransition();
              return;
            }
            if (targetId !== "training_dummy") {
              this.interactHideoutStation(targetId);
            }
          }
        } else {
          mx = dx / d;
          my = dy / d;
        }
      }

      const oldX = this.hero.x;
      const oldY = this.hero.y;
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len; my /= len;
        this.hero.moveDirX = mx;
        this.hero.moveDirY = my;
        const spd = Math.min(370, st.moveSpeed * 0.96);
        this.hero.vx = mx * spd;
        this.hero.vy = my * spd * 0.82;
        this.hero.x = clamp(this.hero.x + this.hero.vx * dt, HIDEOUT_BOX.minX, HIDEOUT_BOX.maxX);
        this.hero.y = clamp(this.hero.y + this.hero.vy * dt, HIDEOUT_BOX.minY, HIDEOUT_BOX.maxY);
        const stepDist = Math.hypot(this.hero.x - oldX, this.hero.y - oldY);
        this.hero.isMoving = stepDist > 0.25;
        this.hero.walkPhase = (this.hero.walkPhase || 0) + stepDist * 0.088;
        this.hero.footstepDist = (this.hero.footstepDist || 0) + stepDist;
        if (this.hero.footstepDist >= 34) {
          this.hero.footstepDist = 0;
          this.particles.push({
            kind: "dust",
            x: this.hero.x - mx * 8 + (this.rng() - 0.5) * 8,
            y: this.hero.y - 2,
            vx: -mx * 18 + (this.rng() - 0.5) * 14,
            vy: -14 - this.rng() * 14,
            size: 5 + this.rng() * 4,
            color: "rgba(214, 198, 175, 0.55)",
            life: 0.32,
            maxLife: 0.32
          });
        }
        if (Math.abs(mx) > 0.06) {
          this.hero.facing = mx > 0 ? 1 : -1;
          this.hero.bodyFacing = this.hero.facing;
        }
        if (this.hero.anim === "idle") this.hero.anim = "walk";
      } else {
        this.hero.vx = 0;
        this.hero.vy = 0;
        this.hero.isMoving = false;
        if (this.hero.anim === "walk") this.hero.anim = "idle";
      }

      this.hero.animTimer += dt;
      if (this.hero.animTimer >= this.hero.animDuration && !["idle", "walk"].includes(this.hero.anim)) {
        this.hero.anim = this.hero.isMoving ? "walk" : "idle";
        this.hero.animTimer = 0;
      }

      // Check proximity to Hideout Stations & Open Portal
      let near = null;
      let bestD = Infinity;
      for (const s of this.getHideoutStations()) {
        const d = dist(this.hero.x, this.hero.y, s.x, s.y);
        if (d <= s.interactRadius && d < bestD) {
          bestD = d;
          near = s.id;
        }
      }
      this.hideout.nearStation = near;

      // Walking directly into the active spinning Portal launches the Map!
      if (this.activeMapConfig.portalOpen && dist(this.hero.x, this.hero.y, HIDEOUT_PORTAL_POS.x, HIDEOUT_PORTAL_POS.y) <= 58) {
        this.beginPortalTransition();
        return;
      }

      // Live Training Dummies DPS testing in Hideout (supports 1 Target, 3 Targets AoE, Armored & Boss!)
      this.dummyCombatTimer = Math.max(0, (this.dummyCombatTimer || 0) - dt);
      const dummies = (Array.isArray(this.hideoutDummies) && this.hideoutDummies.length > 0)
        ? this.hideoutDummies
        : (this.hideoutDummy ? [this.hideoutDummy] : []);
      this._tickUniqueMovementEffects(dt, st, dummies);
      if (dummies.length > 0) {
        let nearestDummy = null;
        let nearestDist = Infinity;
        for (const d of dummies) {
          d.hitFlash = Math.max(0, (d.hitFlash || 0) - dt);
          d.hitRecoilTimer = Math.max(0, (d.hitRecoilTimer || 0) - dt);
          d.wobble = (d.wobble || 0) * Math.pow(0.015, dt);
          this._tickDummyStatuses(d, dt, st);
          const dd = dist(this.hero.x, this.hero.y, d.x, d.y);
          if (dd < nearestDist) { nearestDist = dd; nearestDummy = d; }
        }
        const focusedOnDummy = dummies.some((d) => d.id === this.hero.focusEnemyId);
        const engagingDummy = nearestDummy && (nearestDist <= Math.min(275, (st.reach || 185) + 55) || focusedOnDummy);
        if (engagingDummy) {
          this.dummyCombatTimer = 3.0;
          this.enemies = dummies; // All 1 or 3 dummies active simultaneously for AoE spells, reactions & Item Powers!
          this._tickUniqueCombatEffects(dt, st);
          const dummySt = this.getHeroStats();
          this.hero.atkCd -= dt;
          if (this.hero.atkCd <= 0 && nearestDist <= (dummySt.reach || 185) + 18) {
            if (!this.hero.isMoving) this.hero.facing = nearestDummy.x >= this.hero.x ? 1 : -1;
            this.performBasicAttack(nearestDummy, dummySt);
            this.hero.atkCd = 1 / Math.max(0.45, dummySt.aps);
            nearestDummy.wobble = (this.hero.x <= nearestDummy.x ? 1 : -1) * 0.28;
            nearestDummy.hitRecoilTimer = 0.42;
          }
          for (const slot of this.spellSlots) {
            if (!slot.unlocked || !slot.spellId) continue;
            if (slot.cd > 0) slot.cd = Math.max(0, slot.cd - dt);
            if (slot.cd <= 0 && SPELLS[slot.spellId] && SPELLS[slot.spellId].id !== "heal") {
              this.tryCastSpellSlot(slot, dummySt, nearestDummy);
            }
          }
          this.updateOrbitals(dt, dummySt);
          this.updateSkyMeteors(dt, dummySt);
          this.updateBeams(dt);
          this.updateProjectiles(dt, dummySt);
          this.updatePoisonClouds(dt, dummySt);
          this.updatePendingSpellEchoes(dt, dummySt);
          this.updateGravityVortexes(dt, dummySt);
          this.updateCursedZones(dt, dummySt);
          for (const d of dummies) {
            if (d.hp < d.maxHp * 0.5) d.hp = d.maxHp;
          }
          this.enemies = [];
        } else {
          if (this.dummyCombatTimer > 0) {
            this._tickUniqueCombatEffects(dt, st);
          }
          this.hero.atkCd = Math.max(0, this.hero.atkCd - dt);
          this.updateOrbitals(dt, st);
          this.updateProjectiles(dt, st);
          this.updatePoisonClouds(dt, st);
          this.updatePendingSpellEchoes(dt, st);
          this.updateGravityVortexes(dt, st);
          this.updateCursedZones(dt, st);
        }
      } else if (this.dummyCombatTimer > 0) {
        this._tickUniqueCombatEffects(dt, st);
      }

      // Smooth Proximity Chest Opening (stash_chest_sheet.png frames 0..5)
      const stashPos = HIDEOUT_STATION_POS.stash;
      const nearStash = dist(this.hero.x, this.hero.y, stashPos.x, stashPos.y) <= 165;
      const targetOpen = nearStash ? 1 : 0;
      const curOpen = this.hideout.stashOpenProgress || 0;
      this.hideout.stashOpenProgress = clamp(curOpen + (targetOpen > curOpen ? 1 : -1) * dt * 2.8, 0, 1);

      // Animated Merchant Zdzisław periodic Polish barks & greeting when hero approaches
      const vendorPos = HIDEOUT_STATION_POS.vendor;
      const nearVendor = dist(this.hero.x, this.hero.y, vendorPos.x, vendorPos.y) <= 170;
      this.hideout.vendorBarkTimer = (this.hideout.vendorBarkTimer || 0) - dt * (nearVendor ? 1.6 : 1.0);
      if (this.hideout.vendorBarkTimer <= 0) {
        this.hideout.vendorBarkIdx = ((this.hideout.vendorBarkIdx || 0) + 1) % VENDOR_BARK_LINES.length;
        this.hideout.vendorBark = VENDOR_BARK_LINES[this.hideout.vendorBarkIdx];
        this.hideout.vendorBarkTimer = nearVendor ? 5.2 : 8.5;
      }

      // Periodic Ignis Forge ambient ember burst
      this.hideout.ignisPingTimer -= dt;
      if (this.hideout.ignisPingTimer <= 0) {
        this.hideout.ignisPingTimer = 3.2 + this.rng() * 2.4;
        const fp = HIDEOUT_STATION_POS.ignis_forge;
        this.spawnBurst(fp.x + 8, fp.y - 36, "#fb923c", 6);
      }

      this.updateParticles(dt);
      const cutoff = this.time - 5;
      while (this.damageWindow.length > 0 && this.damageWindow[0].t < cutoff) this.damageWindow.shift();
    }

    _tickDummyStatuses(dummy, dt, st) {
      if (dummy.burnTimer > 0) {
        dummy.burnTimer -= dt;
        dummy._burnAcc = (dummy._burnAcc || 0) + dt;
        if (dummy._burnAcc >= 0.45) {
          dummy._burnAcc = 0;
          this.damageEnemy(dummy, Math.max(2, Math.round(dummy.burnDps * 0.45)), { element: "fire", isDot: true, allowCrit: false, source: "burn_dot" }, st);
        }
      }
      if (dummy.poisonTimer > 0) {
        dummy.poisonTimer -= dt;
        dummy._poisAcc = (dummy._poisAcc || 0) + dt;
        if (dummy._poisAcc >= 0.45) {
          dummy._poisAcc = 0;
          this.damageEnemy(dummy, Math.max(2, Math.round(dummy.poisonDpsPerStack * dummy.poisonStacks * 0.45)), { element: "poison", isDot: true, allowCrit: false, source: "poison_dot" }, st);
        }
        if (dummy.poisonTimer <= 0) dummy.poisonStacks = 0;
      }
      if (dummy.bleedTimer > 0) {
        dummy.bleedTimer -= dt;
        dummy._bleedAcc = (dummy._bleedAcc || 0) + dt;
        if (dummy._bleedAcc >= 0.45) {
          dummy._bleedAcc = 0;
          const amp = (dummy.bleedAmpTimer || 0) > 0 ? 1.45 : 1.0;
          const chainMul = (dummy.frozenChainTimer || 0) > 0 ? 2.25 : 1.0;
          this.damageEnemy(dummy, Math.max(2, Math.round(dummy.bleedDps * dummy.bleedStacks * 0.45 * amp * chainMul)), { element: "blood", isDot: true, allowCrit: false, source: "bleed_dot" }, st);
        }
        if (dummy.bleedTimer <= 0) dummy.bleedStacks = 0;
      }
      if (dummy.chillTimer > 0) dummy.chillTimer = Math.max(0, dummy.chillTimer - dt);
      if (dummy.shockTimer > 0) dummy.shockTimer = Math.max(0, dummy.shockTimer - dt);
      if (dummy.sunderTimer > 0) {
        dummy.sunderTimer = Math.max(0, dummy.sunderTimer - dt);
        if (dummy.sunderTimer <= 0) dummy.sunderStacks = 0;
      }
      if (dummy.bleedAmpTimer > 0) dummy.bleedAmpTimer = Math.max(0, dummy.bleedAmpTimer - dt);
      if (dummy.frozenChainTimer > 0) dummy.frozenChainTimer = Math.max(0, dummy.frozenChainTimer - dt);
      if (dummy.vortexSlowTimer > 0) dummy.vortexSlowTimer = Math.max(0, dummy.vortexSlowTimer - dt);
      if (dummy.cursedGroundTimer > 0) {
        dummy.cursedGroundTimer = Math.max(0, dummy.cursedGroundTimer - dt);
        if (dummy.cursedGroundTimer <= 0) dummy.cursedGroundAmp = 0;
      }
      if (dummy.hp < dummy.maxHp * 0.5) dummy.hp = dummy.maxHp;
      if (dummy.maxEs > 0) {
        dummy.esRegenDelay = Math.max(0, (dummy.esRegenDelay || 0) - dt);
        if (dummy.esRegenDelay <= 0) dummy.es = Math.min(dummy.maxEs, dummy.es + dummy.maxEs * 0.25 * dt);
      }
    }

    handleHideoutClick(cx, cy) {
      if (this.state !== "hideout" || this.hideout.portalTransition) return { type: "none" };
      // v0.5.5 Click any of the 4 Hideout wall torches to light / extinguish!
      if (Array.isArray(this.hideout.torches)) {
        for (let i = 0; i < this.hideout.torches.length; i++) {
          const t = this.hideout.torches[i];
          if (dist(cx, cy, t.x, t.y) <= 36) {
            const lit = this.toggleHideoutTorch(i);
            return { type: "torch", torchIdx: i, lit };
          }
        }
      }
      // Click active spinning portal -> walk straight in!
      if (this.activeMapConfig.portalOpen && dist(cx, cy, HIDEOUT_PORTAL_POS.x, HIDEOUT_PORTAL_POS.y) <= 72) {
        if (dist(this.hero.x, this.hero.y, HIDEOUT_PORTAL_POS.x, HIDEOUT_PORTAL_POS.y) <= 70) {
          this.beginPortalTransition();
        } else {
          this.hideout.moveTarget = { x: HIDEOUT_PORTAL_POS.x, y: HIDEOUT_PORTAL_POS.y };
          this.hideout.pendingInteract = "enter_portal";
        }
        return { type: "portal" };
      }
      // Click any Hideout Station -> auto-walk & open!
      for (const s of this.getHideoutStations()) {
        if (dist(cx, cy, s.x, s.y - 24) <= 68 || dist(cx, cy, s.x, s.y) <= 64) {
          if (s.id === "training_dummy") {
            this.hero.focusEnemyId = this.hideoutDummy.id;
            const d = dist(this.hero.x, this.hero.y, s.x, s.y);
            if (d > 140) {
              this.hideout.moveTarget = { x: s.x - 105, y: s.y };
              this.hideout.pendingInteract = "training_dummy";
            }
            this.addFloatingText(s.x, s.y - 95, "🎯 TEST DPS!", "#f43f5e", 18, 0.9);
            return { type: "dummy" };
          }
          if (dist(this.hero.x, this.hero.y, s.x, s.y) <= s.interactRadius + 10) {
            return this.interactHideoutStation(s.id);
          }
          const standY = clamp(s.y + 44, HIDEOUT_BOX.minY, HIDEOUT_BOX.maxY);
          this.hideout.moveTarget = { x: clamp(s.x, HIDEOUT_BOX.minX, HIDEOUT_BOX.maxX), y: standY };
          this.hideout.pendingInteract = s.id;
          return { type: "walk_to_station", stationId: s.id };
        }
      }
      // Otherwise click-to-walk across Hideout floor!
      this.hero.focusEnemyId = null;
      this.hideout.moveTarget = {
        x: clamp(cx, HIDEOUT_BOX.minX, HIDEOUT_BOX.maxX),
        y: clamp(cy, HIDEOUT_BOX.minY, HIDEOUT_BOX.maxY)
      };
      this.hideout.pendingInteract = null;
      return { type: "move", x: this.hideout.moveTarget.x, y: this.hideout.moveTarget.y };
    }

    interactHideoutStation(stationId = null) {
      const id = stationId || this.hideout.nearStation;
      if (!id) return { ok: false };
      const station = this.getHideoutStations().find((s) => s.id === id);
      if (!station) return { ok: false };
      if (id === "stash") this.playSound("stash_open");
      else if (id === "ignis_forge") this.playSound("anvil_ping");
      else if (id === "map_device") this.playSound("portal_open");
      else if (id === "training_dummy") {
        this.hero.focusEnemyId = this.hideoutDummy.id;
      }
      this.emit("hideout_station_interact", { stationId: id, station });
      return { ok: true, stationId: id, station };
    }

    getIgnisTeaser() {
      const lines = (ContentCatalog && Array.isArray(ContentCatalog.IGNIS_TEASER_LINES) && ContentCatalog.IGNIS_TEASER_LINES.length > 0)
        ? ContentCatalog.IGNIS_TEASER_LINES
        : ["Piec Ignisa rozgrzewa się na wersję v0.6.0 — wtedy odpalimy prawdziwe kucie!"];
      const idx = (this.hideout.ignisQuoteIdx || 0) % lines.length;
      this.hideout.ignisQuoteIdx = (idx + 1) % lines.length;
      this.playSound("anvil_ping");
      const fp = HIDEOUT_STATION_POS.ignis_forge;
      this.spawnBurst(fp.x + 8, fp.y - 36, "#fb923c", 14);
      return { line: lines[idx], lockedUntilVersion: "v0.6.0" };
    }

    beginPortalTransition() {
      if (!this.activeMapConfig.portalOpen || this.hideout.portalTransition) return false;
      const biome = this.getBiome(this.activeMapConfig.portalTier || this.activeMapConfig.tier);
      this.hideout.portalTransition = {
        elapsed: 0,
        duration: 0.45,
        tier: this.activeMapConfig.portalTier || this.activeMapConfig.tier,
        color: biome.boss?.color || "#38bdf8"
      };
      this.playSound("portal_enter");
      this.triggerShake(0.30, 6);
      this.emit("portal_entering", this.hideout.portalTransition);
      return true;
    }

    // --- Map Device (14 rollable mods + 4 rarities + lock 1 mod) ---
    hasMapMod(modId) {
      return Array.isArray(this.mapMods) && this.mapMods.some((m) => m.id === modId);
    }

    getMapMod(modId) {
      return Array.isArray(this.mapMods) ? (this.mapMods.find((m) => m.id === modId) || null) : null;
    }

    setMapDeviceTier(tier) {
      const t = clamp(Math.round(tier), 1, Math.max(1, this.highestTier));
      this.activeMapConfig.tier = t;
      this.activeMapConfig.portalBiomeId = this.getBiome(t).id;
      this.save();
      this.emit("state_changed");
      return t;
    }

    rollMapDevice(rarityKey = "normal", chargeGold = true) {
      const rarities = (ContentCatalog && ContentCatalog.MAP_TIERS_RARITY) ? ContentCatalog.MAP_TIERS_RARITY : {};
      const rDef = rarities[rarityKey] || { id: "normal", modCount: 0, minTreasureMods: 0, goldCost: 0 };
      const cost = chargeGold ? (rDef.goldCost || 0) : 0;
      if (cost > 0 && this.gold < cost) {
        return { ok: false, msg: `Potrzeba ${cost} Złota!` };
      }
      if (cost > 0) this.gold -= cost;
      const allMods = (ContentCatalog && Array.isArray(ContentCatalog.MAP_MODS_V2)) ? ContentCatalog.MAP_MODS_V2 : [];
      const chosen = [];
      const lockedId = this.activeMapConfig.lockedModId;
      if (lockedId && rDef.modCount > 0) {
        const lockedMod = allMods.find((m) => m.id === lockedId);
        if (lockedMod) chosen.push({ ...lockedMod });
      }
      // Guarantee at least minTreasureMods for Cursed maps!
      const minTreasure = rDef.minTreasureMods || 0;
      const treasureCount = chosen.filter((m) => m.category === "treasure").length;
      if (minTreasure > treasureCount && chosen.length < rDef.modCount) {
        const tPool = allMods.filter((m) => m.category === "treasure" && !chosen.some((c) => c.id === m.id));
        while (chosen.filter((m) => m.category === "treasure").length < minTreasure && tPool.length > 0 && chosen.length < rDef.modCount) {
          chosen.push({ ...tPool.splice(Math.floor(this.rng() * tPool.length), 1)[0] });
        }
      }
      const pool = allMods.filter((m) => !chosen.some((c) => c.id === m.id));
      while (chosen.length < (rDef.modCount || 0) && pool.length > 0) {
        chosen.push({ ...pool.splice(Math.floor(this.rng() * pool.length), 1)[0] });
      }
      this.activeMapConfig.rarity = rDef.id;
      this.activeMapConfig.mods = chosen;
      if (rDef.modCount === 0) this.activeMapConfig.lockedModId = null;
      this.playSound("coins");
      this.save();
      this.emit("state_changed");
      return { ok: true, config: this.activeMapConfig };
    }

    rerollMapDeviceMods() {
      const rarity = this.activeMapConfig.rarity || "normal";
      if (rarity === "normal") return { ok: false, msg: "Wybierz mapę Magiczną, Rzadką lub Przeklętą, aby przerzucać mody!" };
      const cost = 25 + (this.activeMapConfig.tier || 1) * 12;
      if (this.gold < cost) return { ok: false, msg: `Potrzeba ${cost} Złota na przerzut!` };
      this.gold -= cost;
      return this.rollMapDevice(rarity, false);
    }

    toggleLockMapMod(modId) {
      if (!this.activeMapConfig.mods.some((m) => m.id === modId)) return false;
      this.activeMapConfig.lockedModId = this.activeMapConfig.lockedModId === modId ? null : modId;
      this.save();
      this.emit("state_changed");
      return true;
    }

    openPortalFromHideout() {
      const t = clamp(this.activeMapConfig.tier || this.tier, 1, Math.max(1, this.highestTier));
      const biome = this.getBiome(t);
      this.activeMapConfig.tier = t;
      this.activeMapConfig.portalTier = t;
      this.activeMapConfig.portalBiomeId = biome.id;
      this.activeMapConfig.portalOpen = true;
      this.playSound("portal_open");
      this.triggerShake(0.24, 5);
      this.particles.push({ kind: "ring", x: HIDEOUT_PORTAL_POS.x, y: HIDEOUT_PORTAL_POS.y, radius: 14, maxRadius: 120, color: biome.boss?.color || "#38bdf8", life: 0.45, maxLife: 0.45 });
      this.spawnBurst(HIDEOUT_PORTAL_POS.x, HIDEOUT_PORTAL_POS.y, biome.boss?.color || "#38bdf8", 18);
      this.addFloatingText(HIDEOUT_PORTAL_POS.x, HIDEOUT_PORTAL_POS.y - 74, `🌀 PORTAL: T${t} ${biome.name.toUpperCase()}`, biome.boss?.color || "#38bdf8", 22, 2.0);
      this.save();
      this.emit("portal_opened", { tier: t, biome, config: this.activeMapConfig });
      this.emit("state_changed");
      return { ok: true, tier: t, biome };
    }

    // --- Hideout Stash (Skrytka) ---
    moveToStash(itemId) {
      const idx = this.backpack.findIndex((i) => i.id === itemId);
      if (idx === -1) return false;
      const [it] = this.backpack.splice(idx, 1);
      this.stash.push(it);
      this.playSound("stash_open");
      this.save();
      this.emit("state_changed");
      return true;
    }

    takeFromStash(itemId) {
      const idx = this.stash.findIndex((i) => i.id === itemId);
      if (idx === -1) return false;
      const [it] = this.stash.splice(idx, 1);
      this.backpack.push(it);
      this.playSound("equip");
      this.save();
      this.emit("state_changed");
      return true;
    }

    stashAllBackpack() {
      if (this.backpack.length === 0) return 0;
      const count = this.backpack.length;
      this.stash.push(...this.backpack);
      this.backpack = [];
      this.playSound("stash_open");
      this.save();
      this.emit("state_changed");
      return count;
    }

    markUniqueDiscovered(item) {
      if (item && item.isUnique && item.uniqueId) {
        this.discoveredUniques[item.uniqueId] = true;
      }
    }

    // --- Wędrowny Kupiec „Zdzisław z Nadarzyna” (v0.6.0: 10 ofert + szybki reroll [R] + zeskalowany Hazard) ---
    getMapMonsterLevel(tier = this.tier, diffId = this.difficulty) {
      return getMapMonsterLevel(tier, diffId);
    }

    getHighestClearedMLvl() {
      const maxTier = this.getMaxClearedTier();
      return maxTier > 0 ? this.getMapMonsterLevel(maxTier, this.difficulty || "normal") : 1;
    }

    getVendorMaxILvl() {
      return Math.max(clamp(Math.round(this.level || 1), 1, MAX_PLAYER_LEVEL), this.getHighestClearedMLvl());
    }

    setVendorTargetILvl(val) {
      if (val === null || val === undefined || val === "max") {
        this.vendorTargetILvl = null;
      } else {
        const maxILvl = this.getVendorMaxILvl();
        this.vendorTargetILvl = clamp(Math.round(Number(val) || 1), 1, maxILvl);
      }
      this.save();
      this.emit("state_changed");
      return this.getVendorReferenceLevel();
    }

    getVendorReferenceLevel() {
      const maxILvl = this.getVendorMaxILvl();
      return this.vendorTargetILvl ? clamp(this.vendorTargetILvl, 1, maxILvl) : maxILvl;
    }

    getBaseMapGold(refLvl = this.getVendorReferenceLevel()) {
      return Math.round(500 * (1 + (Math.max(1, refLvl) - 1) * 0.085));
    }

    getVendorRefreshCost() {
      const base = Math.round(this.getBaseMapGold() * 0.18);
      const step = Math.min(8, this.vendorSessionRerolls || 0);
      return Math.round(base * Math.pow(1.45, step));
    }

    getVendorGambleCost() {
      // v0.8.0: 2x higher Gamble cost (~1.9 rolls per full map; strict gold sink vs 22% sell value!)
      return Math.max(200, Math.round(this.getBaseMapGold() * 0.52));
    }

    refreshVendorStock(chargeGold = false) {
      const cost = this.getVendorRefreshCost();
      if (chargeGold) {
        if (this.gold < cost) return { ok: false, msg: `Potrzeba ${cost} Złota!` };
        this.gold -= cost;
        this.vendorRerolls++;
        this.vendorSessionRerolls = (this.vendorSessionRerolls || 0) + 1;
        this.playSound("vendor_refresh");
      } else {
        this.vendorSessionRerolls = 0;
      }
      const stock = [];
      const tier = Math.max(1, this.highestTier);
      const refLvl = this.getVendorReferenceLevel();
      const playerLvl = clamp(Math.round(this.level || 1), 1, MAX_PLAYER_LEVEL);
      const reqLevel = Math.min(clamp(refLvl <= 2 ? 1 : Math.floor(refLvl * 0.86), 1, MAX_PLAYER_LEVEL), playerLvl);
      const eco = ContentCatalog?.ECONOMY_V06 || {};
      const itemSlots = eco.VENDOR_ITEM_SLOTS || 10;
      const epicMul = typeof eco.VENDOR_EPIC_CHANCE_MUL === "number" ? eco.VENDOR_EPIC_CHANCE_MUL : 0.18;
      const empMul = typeof eco.VENDOR_EMPOWERED_CHANCE_MUL === "number" ? eco.VENDOR_EMPOWERED_CHANCE_MUL : 0.18;
      const slotCycle = ["weapon", "weapon", "shield", "helmet", "armor", "boots", "amulet", "ring", "ring", null];
      const baseMapGold = this.getBaseMapGold(refLvl);

      // 10 pełnych przedmiotów dokładnie na iLvl Kupca (ZERO Legend, min. 5× rzadsze Epiki i Poświaty!)
      for (let i = 0; i < itemSlots; i++) {
        const it = generateItem(tier, slotCycle[i] || null, i >= 5, false, this.rng, {
          difficulty: "normal",
          itemLevel: refLvl,
          minRare: i >= 6,
          rarityBonus: i >= 8 ? 2 : 0,
          noLegendary: true,
          epicChanceMul: epicMul,
          empoweredChanceMul: empMul
        });
        it.itemLevel = refLvl;
        it.reqLevel = reqLevel;
        const rarPriceMul = it.rarityKey === "epic" ? 2.15 : it.isEmpowered ? 1.85 : 1.15;
        const price = Math.max(115, Math.round(it.price * rarPriceMul));
        stock.push({ id: `v_item_${this.nextId++}`, kind: "item", item: it, price, sold: false });
      }

      // Klejnoty u Zdzisława: poniżej iLvl 25 maks. 1 slot klejnotu; od iLvl 25 — 2 sloty!
      // Tier klejnotu skaluje się przez rollGemTierForMLvl(refLvl) (zero śmieci T1 od mLvl 60+!)
      const maxGemSlots = refLvl < 25 ? 1 : (eco.VENDOR_GEM_SLOTS || 2);
      for (let g = 0; g < maxGemSlots; g++) {
        const isSkillOffer = maxGemSlots === 1 ? ((this.vendorRerolls || 0) % 2 === 0) : (g === 0);
        const gemId = isSkillOffer ? this.pickDiscoverableSkill() : this.pickDiscoverableRune();
        const def = isSkillOffer ? SPELLS[gemId] : RUNES[gemId];
        if (!def) continue;
        const gTier = rollGemTierForMLvl(refLvl, this.rng);
        const skillPrice = Math.round(baseMapGold * (gTier >= 3 ? 3.85 : gTier === 2 ? 3.50 : 3.25));
        const supPrice = Math.round(baseMapGold * (gTier >= 3 ? 3.15 : gTier === 2 ? 2.80 : 2.50));
        stock.push({
          id: `v_gem_${this.nextId++}`,
          kind: "gem",
          gemKind: isSkillOffer ? "skill" : (def.slot || "effect"),
          gemId,
          gemTier: gTier,
          name: def.name,
          icon: def.icon,
          color: def.color || (isSkillOffer ? "#c084fc" : "#2dd4bf"),
          desc: isSkillOffer
            ? (def.shortDesc || "")
            : (typeof def.desc === "function" ? def.desc(gTier) : (def.desc || def.shortDesc || "")),
          price: isSkillOffer ? skillPrice : supPrice,
          sold: false
        });
      }
      this.vendorStock = stock;
      this.save();
      this.emit("state_changed");
      return { ok: true, stock, cost: chargeGold ? cost : 0 };
    }

    buyVendorOffer(idx) {
      const offer = this.vendorStock[idx];
      if (!offer || offer.sold) return { ok: false, msg: "Ten towar został już wykupiony!" };
      if (this.gold < offer.price) return { ok: false, msg: `Potrzeba ${offer.price} Złota!` };
      this.gold -= offer.price;
      offer.sold = true;
      if (offer.kind === "item") {
        this.backpack.push(offer.item);
        this.markUniqueDiscovered(offer.item);
      } else if (offer.kind === "gem") {
        this.grantGem(offer.gemKind, offer.gemId, true, offer.gemTier || 1);
      }
      this.playSound("vendor_buy");
      this.save();
      this.emit("state_changed");
      return { ok: true, offer };
    }

    gambleVendorSlot(slotKey) {
      const slot = GEAR_SLOT_KEYS.includes(slotKey) ? slotKey : "weapon";
      const cost = this.getVendorGambleCost();
      if (this.gold < cost) return { ok: false, msg: `Potrzeba ${cost} Złota na Tajemniczą Paczkę!` };
      this.gold -= cost;
      const refLvl = this.getVendorReferenceLevel();
      const playerLvl = clamp(Math.round(this.level || 1), 1, MAX_PLAYER_LEVEL);
      const reqLevel = Math.min(clamp(refLvl <= 2 ? 1 : Math.floor(refLvl * 0.86), 1, MAX_PLAYER_LEVEL), playerLvl);
      this.gamblePityCount = (this.gamblePityCount || 0) + 1;
      const pityBonus = this.gamblePityCount >= 160 ? (this.gamblePityCount - 159) * 0.0025 : 0;
      const legChance = Math.min(1.0, 0.006 + pityBonus);
      const roll = this.rng();

      let forcedRarityKey = "common";
      if (roll < legChance) {
        forcedRarityKey = "legendary";
        this.gamblePityCount = 0;
      } else if (roll < legChance + 0.042) {
        forcedRarityKey = "epic";
      } else if (roll < legChance + 0.042 + 0.522) {
        forcedRarityKey = "rare";
      }

      const empChance = forcedRarityKey === "legendary"
        ? 0.14
        : (forcedRarityKey === "rare" || forcedRarityKey === "epic") ? 0.05 : 0;
      const forceEmpowered = empChance > 0 ? (this.rng() < empChance) : false;

      const it = generateItem(this.highestTier, slot, true, false, this.rng, {
        difficulty: "normal",
        itemLevel: refLvl,
        forcedRarityKey,
        forceEmpowered
      });
      it.itemLevel = refLvl;
      it.reqLevel = reqLevel;
      this.backpack.push(it);
      this.markUniqueDiscovered(it);
      this.playSound("vendor_buy");
      if (it.rarityKey === "legendary") this.playSound("legendary_boom");
      else if (it.rarityKey === "epic") this.playSound("epic_chime");
      else if (it.isEmpowered) this.playSound("empowered_drop");
      this.save();
      this.emit("state_changed");
      return { ok: true, item: it, cost };
    }

    // --- Tablica Kontraktów (Bounty Contracts) ---
    _buildScaledContract(def, refMLvlOverride = null) {
      const refMLvl = Math.max(1, Number(refMLvlOverride) || this.getVendorMaxILvl());
      const tierKind = (def.category === "mastery" || def.id === "bounty_boss_hunter")
        ? "master"
        : (def.reward && def.reward.empowered)
          ? "elite"
          : "standard";
      const weight = tierKind === "master" ? 1.75 : tierKind === "elite" ? 1.35 : 1.0;
      const curScale = getCurrencyMLvlScale(refMLvl);
      let scaledTarget = def.target;
      if (def.goalType === "gold_collected") {
        scaledTarget = Math.round(def.target * (1 + (refMLvl - 1) * 0.065));
      } else if (def.target > 1) {
        scaledTarget = Math.max(def.target, Math.round(def.target * (1 + Math.min(0.60, Math.max(0, refMLvl - 1) * 0.004))));
      }
      const minMLvl = (tierKind === "master" && refMLvl >= 50) ? Math.max(1, refMLvl - 10) : 0;
      const baseRw = def.reward || {};
      const gold = Math.round(this.getBaseMapGold(refMLvl) * 0.65 * weight);
      const embers = Math.round(10 * curScale * weight);
      const essence = Math.round(8 * curScale * weight);
      const gemCount = baseRw.gemCount || 0;
      const gemTier = gemCount > 0 ? (refMLvl >= 100 ? 3 : refMLvl >= 60 ? 2 : 1) : 0;
      const itemMinRarity = baseRw.itemMinRarity || null;
      const itemLevel = itemMinRarity ? refMLvl : 0;
      return {
        id: def.id,
        tierKind,
        weight,
        refMLvl,
        minMLvl,
        target: scaledTarget,
        progress: 0,
        completed: false,
        claimed: false,
        reward: {
          gold,
          embers,
          essence,
          gemCount,
          gemTier,
          itemMinRarity,
          empowered: Boolean(baseRw.empowered),
          itemLevel
        }
      };
    }

    rollBountyContracts(forceReset = false) {
      const catalog = (ContentCatalog && Array.isArray(ContentCatalog.BOUNTY_CONTRACTS)) ? ContentCatalog.BOUNTY_CONTRACTS : [];
      if (catalog.length === 0) return [];
      if (forceReset || !Array.isArray(this.activeContracts)) {
        this.activeContracts = [];
      } else {
        this.activeContracts = this.activeContracts
          .filter((c) => c && catalog.some((def) => def.id === c.id))
          .map((c) => {
            if (c.reward && Number.isFinite(c.target)) return c;
            const def = catalog.find((d) => d.id === c.id);
            const scaled = this._buildScaledContract(def);
            return {
              ...scaled,
              progress: Math.min(scaled.target, c.progress || 0),
              completed: Boolean(c.completed || (c.progress || 0) >= scaled.target),
              claimed: Boolean(c.claimed)
            };
          });
      }
      while (this.activeContracts.length < 3) {
        const pool = catalog.filter((def) => !this.activeContracts.some((c) => c.id === def.id));
        if (pool.length === 0) break;
        const pickDef = pool[Math.floor(this.rng() * pool.length)];
        this.activeContracts.push(this._buildScaledContract(pickDef));
      }
      return this.activeContracts;
    }

    _ensureContracts() {
      return this.rollBountyContracts(false);
    }

    trackContractProgress(goalType, amount = 1, meta = {}) {
      if (this.state === "hideout" || meta?.isDummy === true || meta?.enemy?.isDummy === true) return;
      if (!Array.isArray(this.activeContracts) || this.activeContracts.length === 0) return;
      const catalog = (ContentCatalog && Array.isArray(ContentCatalog.BOUNTY_CONTRACTS)) ? ContentCatalog.BOUNTY_CONTRACTS : [];
      for (const c of this.activeContracts) {
        if (c.completed || c.claimed) continue;
        const def = catalog.find((d) => d.id === c.id);
        if (!def || def.goalType !== goalType) continue;
        if ((c.minMLvl || 0) > 0) {
          const activeMLvl = Number.isFinite(meta.mLvl)
            ? meta.mLvl
            : (this.currentMonsterLevel || this.getMapMonsterLevel(this.tier || 1, this.difficulty || "normal"));
          if (activeMLvl < c.minMLvl) continue;
        }
        const f = def.filter || null;
        if (f) {
          if (f.statusId && meta.statusId !== f.statusId) continue;
          if (f.reactionId && f.reactionId !== "any" && meta.reactionId !== f.reactionId) continue;
          if (f.eventId && meta.eventId !== f.eventId) continue;
          if (typeof f.minMods === "number" && (meta.modCount || 0) < f.minMods) continue;
          if (typeof f.maxPortalsLost === "number" && (meta.portalsLost || 0) > f.maxPortalsLost) continue;
        }
        const target = Math.max(1, c.target || def.target || 1);
        c.progress = Math.min(target, (c.progress || 0) + amount);
        if (c.progress >= target) {
          c.completed = true;
          this.playSound("contract_complete");
          this.addFloatingText(this.hero.x, this.hero.y - 145, `📜 KONTRAKT UKOŃCZONY: ${def.name.toUpperCase()}!`, "#a3e635", 22, 2.4);
          this.emit("contract_completed", { contract: c, def });
        }
      }
    }

    claimContract(contractId) {
      const catalog = (ContentCatalog && Array.isArray(ContentCatalog.BOUNTY_CONTRACTS)) ? ContentCatalog.BOUNTY_CONTRACTS : [];
      const idx = this.activeContracts.findIndex((c) => c.id === contractId && c.completed && !c.claimed);
      if (idx === -1) return { ok: false };
      const c = this.activeContracts[idx];
      const def = catalog.find((d) => d.id === c.id);
      if (!def) return { ok: false };
      const rw = c.reward || def.reward || {};
      if (rw.gold) this.gold += rw.gold;
      if (rw.embers) this.ignisEmbers = (this.ignisEmbers || 0) + rw.embers;
      if (rw.essence) this.runeEssence = (this.runeEssence || 0) + rw.essence;
      for (let i = 0; i < (rw.gemCount || 0); i++) {
        const isSkill = this.pickRandomGemCategory() === "skill";
        const gid = isSkill ? this.pickDiscoverableSkill() : this.pickDiscoverableRune();
        this.grantGem(isSkill ? "skill" : (RUNES[gid]?.slot || "effect"), gid, true, rw.gemTier || 1);
      }
      let grantedItem = null;
      if (rw.itemMinRarity) {
        const wantEpic = rw.itemMinRarity === "epic";
        const rwILvl = rw.itemLevel || this.getVendorReferenceLevel();
        const playerLvl = clamp(Math.round(this.level || 1), 1, MAX_PLAYER_LEVEL);
        grantedItem = generateItem(this.highestTier, null, true, wantEpic, this.rng, {
          difficulty: this.difficulty,
          itemLevel: rwILvl,
          minRare: true,
          forcedRarityKey: wantEpic ? "epic" : null,
          forceEmpowered: Boolean(rw.empowered)
        });
        grantedItem.itemLevel = rwILvl;
        grantedItem.reqLevel = Math.min(clamp(rwILvl <= 2 ? 1 : Math.floor(rwILvl * 0.86), 1, MAX_PLAYER_LEVEL), playerLvl);
        this.backpack.push(grantedItem);
        this.markUniqueDiscovered(grantedItem);
        if (grantedItem.isEmpowered) this.playSound("empowered_drop");
      }
      // Replace claimed contract with a fresh scaled one!
      this.activeContracts.splice(idx, 1);
      this._ensureContracts();
      this.playSound("contract_complete");
      this.save();
      this.emit("state_changed");
      return { ok: true, def, reward: rw, item: grantedItem };
    }

    getClaimableContractsCount() {
      return (this.activeContracts || []).filter((c) => c.completed && !c.claimed).length;
    }

    getGemByUid(uid) {
      if (!uid) return null;
      return this.gemStash.find((g) => g.uid === uid) || null;
    }

    getSlotSupportGems(slot) {
      if (!slot) return [];
      const uids = Array.isArray(slot.supportUids) ? slot.supportUids : [slot.triggerUid, slot.deliveryUid, slot.effectUid];
      return uids.map((u) => this.getGemByUid(u)).filter(Boolean);
    }

    syncSpellSlotRefs() {
      const unlockedSp = new Set();
      const owned = {};
      for (const g of this.gemStash) {
        g.equippedChain = null;
        g.equippedSocket = null;
        if (g.kind === "skill") unlockedSp.add(g.gemId);
        else owned[g.gemId] = Math.max(owned[g.gemId] || 0, g.tier || 1);
      }
      this.unlockedSpells = Array.from(unlockedSp);
      this.ownedRunes = owned;

      for (let i = 0; i < this.spellSlots.length; i++) {
        const s = this.spellSlots[i];
        if (!Array.isArray(s.supportUids) || s.supportUids.length !== 3) {
          s.supportUids = [s.triggerUid || null, s.deliveryUid || null, s.effectUid || null];
        }
        const sk = this.getGemByUid(s.skillUid);
        if (sk) {
          sk.equippedChain = i;
          sk.equippedSocket = "skill";
          s.spellId = sk.gemId;
        } else {
          s.skillUid = null;
          s.spellId = null;
          s.cd = 0;
          s.maxCd = 1;
        }

        const supIds = [];
        let firstTrig = null, firstDel = null, firstEff = null;
        for (let k = 0; k < 3; k++) {
          const g = this.getGemByUid(s.supportUids[k]);
          if (g && g.kind !== "skill") {
            g.equippedChain = i;
            g.equippedSocket = k;
            supIds.push(g.gemId);
            if (!firstTrig && g.kind === "trigger") firstTrig = g;
            if (!firstDel && g.kind === "delivery") firstDel = g;
            if (!firstEff && g.kind === "effect") firstEff = g;
          } else {
            s.supportUids[k] = null;
          }
        }
        s.supportIds = supIds;
        s.triggerUid = firstTrig ? firstTrig.uid : null;
        s.deliveryUid = firstDel ? firstDel.uid : null;
        s.effectUid = firstEff ? firstEff.uid : null;
        s.triggerId = firstTrig ? firstTrig.gemId : null;
        s.deliveryId = firstDel ? firstDel.gemId : null;
        s.effectId = firstEff ? firstEff.gemId : null;
      }
    }

    on(ev, fn) {
      if (!this.listeners[ev]) this.listeners[ev] = [];
      this.listeners[ev].push(fn);
    }
    emit(ev, data) {
      (this.listeners[ev] || []).forEach((fn) => { try { fn(data); } catch (_) {} });
    }

    getDifficulty() {
      return DIFFICULTIES[this.difficulty] || DIFFICULTIES.normal;
    }

    setDifficulty(id) {
      if (!DIFFICULTIES[id]) return false;
      this.difficulty = id;
      this.save();
      this.emit("state_changed");
      return true;
    }

    getEquippedTraits() {
      const traits = [];
      for (const slot of GEAR_SLOT_KEYS) {
        const it = this.equipment[slot];
        if (!it) continue;
        if (it.trait) traits.push(it.trait);
        if (it.secondTrait) traits.push(it.secondTrait);
      }
      return traits;
    }

    hasTrait(traitId) {
      return this.getEquippedTraits().some((t) => t.id === traitId);
    }

    getTrait(traitId) {
      return this.getEquippedTraits().find((t) => t.id === traitId) || null;
    }

    addHeroFrenzy(stacks = 1, duration = 4.0) {
      const cap = this.hasBreakthrough("daggers_blood_tempo") ? 8 : 5;
      this.hero.frenzyStacks = clamp((this.hero.frenzyStacks || 0) + stacks, 0, cap);
      this.hero.frenzyTimer = Math.max(this.hero.frenzyTimer || 0, duration);
    }

    getBiome(tier = this.tier) {
      return BIOMES[(Math.max(1, tier) - 1) % BIOMES.length];
    }

    hasBreakthrough(id) {
      return Boolean(this.activeBreakthroughs && this.activeBreakthroughs[id]);
    }

    getAtlasSealsCount() {
      const milestones = [5, 10, 15, 20, 25];
      let count = 0;
      for (const t of milestones) {
        if (this.clearedTiers && this.clearedTiers[t]) count++;
      }
      return Math.min(5, count);
    }

    getAtlasSealBonuses() {
      const count = this.getAtlasSealsCount();
      return {
        count,
        max: 5,
        gemBonus: count * 0.05,
        empoweredBonus: count * 0.04
      };
    }

    getMapTotals() {
      const diff = this.getDifficulty();
      const rarDef = (ContentCatalog && ContentCatalog.MAP_TIERS_RARITY && ContentCatalog.MAP_TIERS_RARITY[this.mapRarity || "normal"]) || null;
      const sealBonuses = this.getAtlasSealBonuses();
      let packMul = 1 + (this.altarBonuses.packMul || 0);
      let lootBonus = (this.altarBonuses.lootBonus || 0) + (diff.lootBonus || 0) + Math.round((rarDef?.lootBonus || 0) * 100);
      let goldBonus = 0;
      let mobHp = diff.hpMul || 1;
      let mobDmg = (diff.dmgMul || 1) * (1 + (this.altarBonuses.mobDmg || 0));
      let mobSpeed = (diff.speedMul || 1) * (1 + (this.altarBonuses.mobSpeed || 0));
      let mobArmorAdd = 0;
      let aliveCapBonus = 0;
      let playerCdrBonus = 0;
      let extraRares = 0;
      let burnHits = false;
      let gemBonus = (diff.gemBonus || 1) + (rarDef?.gemBonus || 0) + (sealBonuses.gemBonus || 0);
      let rarityBonus = (diff.rarityBonus || 0) + Math.round((rarDef?.uniqueBonus || 0) * 20);
      let guaranteedBossExtraGems = 0;
      let emberBonusMul = 1.0;
      let essenceBonusMul = 1.0;
      let bossHpModMul = 1.0;
      const sealEmpoweredBonus = sealBonuses.empoweredBonus || 0;

      for (const m of this.mapMods) {
        packMul += m.packMul || 0;
        // Support both legacy MAP_MODS (percent numbers like 35) and v0.5.0 MAP_MODS_V2 (ratios like 0.30)
        const lb = m.lootBonus || 0;
        lootBonus += lb > 0 && lb <= 2 ? Math.round(lb * 100) : lb;
        goldBonus += (m.goldBonus || 0) > 0 && (m.goldBonus || 0) <= 2 ? Math.round(m.goldBonus * 100) : (m.goldBonus || 0);
        gemBonus += m.gemBonus || 0;
        rarityBonus += (m.rarityBonus || 0) > 0 && (m.rarityBonus || 0) <= 2 ? Math.round(m.rarityBonus * 18) : (m.rarityBonus || 0);
        mobHp += m.mobHp || 0;
        mobDmg += m.mobDmg || 0;
        mobSpeed += m.mobSpeed || 0;
        extraRares += m.extraRares || 0;
        if (m.burnHits) burnHits = true;

        const fx = m.effects || {};
        if (fx.hordeCountMul) packMul *= fx.hordeCountMul;
        if (fx.enemyHpMul) mobHp *= fx.enemyHpMul;
        if (fx.enemyDmgMul) mobDmg *= fx.enemyDmgMul;
        if (fx.enemySpeedBonus) mobSpeed *= (1 + fx.enemySpeedBonus);
        if (fx.enemyArmorBonus) mobArmorAdd += fx.enemyArmorBonus;
        if (fx.aliveCapBonus) aliveCapBonus += fx.aliveCapBonus;
        if (fx.playerSpellCdReduction) playerCdrBonus += Math.round(fx.playerSpellCdReduction * 100);
        if (fx.guaranteedBossExtraGems) guaranteedBossExtraGems += fx.guaranteedBossExtraGems;
        if (fx.emberBonusMul) emberBonusMul += fx.emberBonusMul;
        if (fx.essenceBonusMul) essenceBonusMul += fx.essenceBonusMul;
        if (fx.bossHpMul) bossHpModMul *= fx.bossHpMul;
      }

      if (this.hasBreakthrough("golden_vow")) {
        goldBonus += 55;
        rarityBonus += 8;
        mobDmg *= 1.20;
      }

      return {
        packMul, lootBonus, goldBonus, mobHp, mobDmg, mobSpeed, mobArmorAdd, aliveCapBonus,
        playerCdrBonus, extraRares, burnHits, gemBonus, rarityBonus, guaranteedBossExtraGems,
        emberBonusMul, essenceBonusMul, bossHpModMul,
        sealEmpoweredBonus, atlasSealsCount: sealBonuses.count
      };
    }

    getHeroWeaponGlowProfile() {
      const wpn = this.equipment?.weapon;
      if (!wpn) return null;
      const weaponClass = wpn.weaponClass || (wpn.isStaff ? "staff" : "sword");
      const forgeTier = Math.max(0, Number(wpn.forgeTier) || 0);
      const rarityKey = String(wpn.rarityKey || "common").toLowerCase();

      if (wpn.uniqueId || wpn.isUnique || rarityKey === "unique") {
        return { tier: "unique", weaponClass, color: "#f59e0b", accent: "#fb7185", intensity: 1.0 };
      }
      if (rarityKey === "legendary") {
        return { tier: "legendary", weaponClass, color: "#facc15", accent: "#fb923c", intensity: 0.92 };
      }
      if (wpn.isEmpowered) {
        return { tier: "empowered", weaponClass, color: "#38bdf8", accent: "#c084fc", intensity: 0.85 };
      }
      if (forgeTier >= 3) {
        const forgeIntensities = { 3: 0.55, 4: 0.72, 5: 0.88 };
        const intensity = forgeIntensities[Math.min(5, forgeTier)] || 0.88;
        return { tier: "forged", forgeTier, weaponClass, color: "#fb923c", accent: "#fde047", intensity };
      }
      if (rarityKey === "epic") {
        return { tier: "epic", weaponClass, color: "#a855f7", accent: "#d8b4fe", intensity: 0.28 };
      }
      if (rarityKey === "rare" || forgeTier >= 1) {
        return { tier: rarityKey === "rare" ? "rare" : "forged_low", weaponClass, color: "#38bdf8", accent: "#bae6fd", intensity: 0.16 };
      }
      return null;
    }

    _applySpellWeaponEnchant(spell) {
      const prof = getSpellEnchantProfile(spell);
      if (!prof || !this.hero) return null;
      this.hero.spellEnchant = {
        color: prof.color,
        accent: prof.accent,
        element: prof.element,
        spellId: spell.id,
        timer: 1.85,
        maxTimer: 1.85
      };
      if (this.particles.length < 190) {
        const wClass = this.equipment?.weapon?.weaponClass || (this.equipment?.weapon?.isStaff ? "staff" : "sword");
        const dir = this.hero.isMoving ? (this.hero.bodyFacing || this.hero.facing || 1) : (this.hero.facing || 1);
        const anchor = getHeroWeaponAnchorOffset(wClass, dir, true);
        for (let i = 0; i < 3; i++) {
          const jx = Math.cos(i * 2.1 + (this.time || 0) * 5) * 8;
          const jy = Math.sin(i * 2.7 + (this.time || 0) * 5) * 8;
          this.particles.push({
            kind: "weapon_enchant_spark",
            x: this.hero.x + anchor.x + jx,
            y: this.hero.y + anchor.y + jy,
            vx: jx * 3.5,
            vy: -38 - i * 10,
            size: 3.2 + (i % 2) * 1.1,
            color: i % 2 === 0 ? prof.color : prof.accent,
            accent: prof.accent,
            element: prof.element,
            life: 0.42 + i * 0.04,
            maxLife: 0.52
          });
        }
      }
      return this.hero.spellEnchant;
    }

    _tickHeroWeaponGlow(dt) {
      if (!this.hero) return;
      if (this.hero.spellEnchant) {
        this.hero.spellEnchant.timer = Math.max(0, (this.hero.spellEnchant.timer || 0) - dt);
        if (this.hero.spellEnchant.timer <= 0) {
          this.hero.spellEnchant = null;
        }
      }
      const enchant = (this.hero.spellEnchant && this.hero.spellEnchant.timer > 0) ? this.hero.spellEnchant : null;
      const glow = this.getHeroWeaponGlowProfile();
      if (!enchant && !glow) {
        this.hero.weaponSparkTimer = 0;
        return;
      }
      const isFighting = this.hero.anim !== "idle" || (this.enemies && this.enemies.length > 0);
      const active = Boolean(enchant) || this.hero.isMoving || isFighting;
      if (!active && (!glow || glow.intensity < 0.55)) return;

      const interval = enchant ? 0.095 : (active ? 0.13 : 0.28);
      this.hero.weaponSparkTimer = (this.hero.weaponSparkTimer || 0) + dt;
      if (this.hero.weaponSparkTimer < interval) return;
      this.hero.weaponSparkTimer = 0;

      if (this.particles.length >= 180) return;
      let activeSparks = 0;
      for (let i = 0; i < this.particles.length; i++) {
        if (this.particles[i].kind === "weapon_enchant_spark") {
          activeSparks++;
          if (activeSparks >= 14) return;
        }
      }

      const wClass = glow?.weaponClass || this.equipment?.weapon?.weaponClass || "sword";
      const dir = this.hero.isMoving ? (this.hero.bodyFacing || this.hero.facing || 1) : (this.hero.facing || 1);
      const isAttacking = ["attack_bow", "attack_daggers", "attack_warhammer", "slash", "thrust"].includes(this.hero.anim);
      const anchor = getHeroWeaponAnchorOffset(wClass, dir, isAttacking);
      const useSecondary = wClass === "daggers" && anchor.secondaryX !== undefined && Math.random() < 0.4;
      const ox = useSecondary ? anchor.secondaryX : anchor.x;
      const oy = useSecondary ? anchor.secondaryY : anchor.y;
      const mainColor = enchant ? enchant.color : glow.color;
      const accentColor = enchant ? enchant.accent : glow.accent;

      this.particles.push({
        kind: "weapon_enchant_spark",
        x: this.hero.x + ox + (Math.random() - 0.5) * 14,
        y: this.hero.y + oy + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 32 - (this.hero.vx || 0) * 0.10,
        vy: -24 - Math.random() * 34,
        size: (enchant ? 3.1 : 2.2 + (glow?.intensity || 0.3) * 1.4) + Math.random() * 1.2,
        color: Math.random() < 0.35 ? accentColor : mainColor,
        accent: accentColor,
        element: enchant ? enchant.element : glow.tier,
        life: 0.32 + Math.random() * 0.16,
        maxLife: 0.48
      });
    }

    getHeroStats() {
      let gearAtk = 0, gearSpell = 0, gearHp = 0, gearArmor = 0, gearCrit = 0, gearLeech = 0, gearMove = 0, gearCdr = 0;
      for (const slot of GEAR_SLOT_KEYS) {
        const it = this.equipment[slot];
        if (!it) continue;
        const upMul = 1 + (it.upgrade || 0) * 0.14;
        const forgeMul = 1 + (it.forgeTier || 0) * 0.07; // v0.8.0 Kuźnia Ignisa: +7% głównych statystyk za Poziom Kuźni!
        const statMul = upMul * forgeMul;
        gearAtk += (it.atk || 0) * statMul;
        gearSpell += (it.spell || 0) * statMul;
        gearHp += (it.hp || 0) * statMul;
        gearArmor += (it.armor || 0) * (1 + (it.upgrade || 0) * 0.06 + (it.forgeTier || 0) * 0.07);
        gearCrit += it.crit || 0;
        gearLeech += it.leech || 0;
        gearMove += it.movePct || 0;
        gearCdr += it.cdrPct || 0;
      }

      const wpn = this.equipment.weapon;
      const weaponClass = wpn?.weaponClass || (wpn?.isStaff ? "staff" : "sword");
      const wc = getWeaponClassDef(weaponClass);
      const isStaff = weaponClass === "staff";
      const isRanged = weaponClass === "staff" || weaponClass === "bow";
      const frenzy = this.hero.frenzyStacks || 0;
      const totals = this.getMapTotals();

      // Weapon Class Passives (distinct gameplay identity beyond basic attack!)
      const hpClassMul = weaponClass === "warhammer" ? 1.20 : 1.0;
      const spellClassMul = weaponClass === "staff" ? 1.30 : 1.0;
      const manaClassMul = weaponClass === "staff" ? 1.35 : 1.0;
      const bowMoveBonus = weaponClass === "bow" ? 0.10 : 0;
      const daggerMoveBonus = weaponClass === "daggers" ? 0.08 : 0; // v0.8.0 Rekompensata braku tarczy (Zwinność Zabójcy)
      const evasionPct = weaponClass === "daggers" ? 0.15 : 0;       // v0.8.0 +15% stałej szansy na Unik dla Sztyletów!
      // Breakthroughs & Pacts
      const pactHpMul = (this.hasBreakthrough("blood_pact") ? 0.75 : 1.0) * (this.hasBreakthrough("juggernaut_oath") ? 1.45 : 1.0);
      const pactDmgMul = this.hasBreakthrough("blood_pact") ? 1.38 : 1.0;
      const pactSpellMul = this.hasBreakthrough("arcane_frenzy") ? 1.30 : 1.0;
      const pactCritFlat = this.hasBreakthrough("glass_cannon") ? 25 : 0;
      const pactCritDmg = (this.hasBreakthrough("glass_cannon") ? 60 : 0) + (this.hasBreakthrough("bow_frost_rain") ? 30 : 0);
      const pactLeech = this.hasBreakthrough("blood_pact") ? 6 : 0;
      const pactCdr = (this.hasBreakthrough("arcane_frenzy") ? 28 : 0) + (this.hasBreakthrough("staff_overload_surge") ? 18 : 0);
      const cdrPct = clamp(gearCdr + (this.bonuses.cdrPct || 0) + pactCdr + (totals.playerCdrBonus || 0) + ((this.hero.hasteCrystalBuff || 0) > 0 ? 20 : 0), 0, 62);
      const baseGuardCd = (weaponClass === "sword" ? 7.0 : 8.5) - (this.hasBreakthrough("sword_whirlwind_guard") ? 0.8 : 0);
      const guardMaxCd = Math.max(4.5, baseGuardCd * (1 - cdrPct / 100));

      // v0.6.0 Clean, modest per-level growth (no free OP crit inflation — PoE Skill Tree will spend skillPoints!)
      const maxHp = Math.round((130 + (this.level - 1) * 14 + gearHp + this.bonuses.maxHpFlat) * hpClassMul * pactHpMul);
      const maxMana = Math.round(18 + (this.level - 1) * 1.5 + gearSpell * 0.45);
      const baseAtk = (12 + (this.level - 1) * 1.8 + gearAtk) * (1 + this.bonuses.atkPct / 100);
      const baseSpell = (12 + (this.level - 1) * 2.0 + gearSpell) * (1 + this.bonuses.spellPct / 100) * spellClassMul * pactSpellMul;

      const shrineFrenzyMul = (this.hero.shrineFrenzyTimer || 0) > 0 ? 1.28 : 1.0;
      const hasThcMocarz = (this.hero.thcBuffTimer || 0) > 0 && this._hasEquippedUnique("kastety_thc");
      const hasMisiekSprint = (this.hero.misiekSprintTimer || 0) > 0 && this._hasEquippedUnique("buty_miska_z_nadarzyna");
      const counterDmgMul = this.hero.counterBuff > 0 ? (1 + (this.hero.counterDmgBonus !== undefined ? this.hero.counterDmgBonus : 0.35)) : 1.0;
      const dmgMult = counterDmgMul * (1 + frenzy * 0.06) * pactDmgMul * shrineFrenzyMul;
      const baseAps = 1.50 * (wc.attackSpeedMul || 1.0);
      const aps = baseAps
        * (1 + this.bonuses.apsPct / 100 + frenzy * 0.08 + (this.hasBreakthrough("daggers_blood_tempo") ? 0.12 : 0) + (hasThcMocarz ? 1.0 : 0))
        * (this.hero.speedBuff > 0 ? 1.35 : 1.0)
        * ((this.hero.hasteCrystalBuff || 0) > 0 ? 1.25 : 1.0)
        * shrineFrenzyMul;
      const bowUniqueMove = (wpn?.uniqueId === "skeletal_sovereign_bow" && this.hero.isMoving) ? 0.18 : 0;
      const moveBonus = bowMoveBonus
        + daggerMoveBonus
        + bowUniqueMove
        + (hasMisiekSprint ? 0.22 : 0)
        + (gearMove / 100)
        + (this.hero.shadowStepBuff > 0 ? 0.35 : 0)
        + ((this.hero.critSpeedBuff || 0) > 0 ? 0.10 : 0)
        + ((this.hero.hasteCrystalBuff || 0) > 0 ? 0.28 : 0)
        + frenzy * 0.04
        - (this.hasBreakthrough("juggernaut_oath") ? 0.12 : 0);
      const chillMul = this.hero.chillTimer > 0 ? 0.72 : 1.0;
      const speedFlaskMoveMul = this.hero.speedBuff > 0 ? (1.38 + ((this.hero.speedBurstTimer || 0) > 0 ? 0.14 : 0)) : 1.0;
      const moveSpeed = 335 * Math.max(0.55, 1 + this.bonuses.movePct / 100 + moveBonus) * speedFlaskMoveMul * chillMul;
      const wcCritBonus = Math.min(8, wc.damageScale?.critBonus || 0);
      const wcCritDmg = wc.damageScale?.critDmgBonus || 0;
      const torchCrit = this.hero.inTorchLight ? 8 : 0;
      const counterCritAdd = this.hero.counterBuff > 0 ? (this.hero.counterCritBonus !== undefined ? this.hero.counterCritBonus : 12) : 0;
      const thcCritAdd = hasThcMocarz ? 100 : 0;
      const critCap = hasThcMocarz ? 1.0 : 0.85;
      const critChance = clamp((5 + gearCrit + wcCritBonus + this.bonuses.critFlat + pactCritFlat + torchCrit + counterCritAdd + thcCritAdd) / 100, 0.05, critCap);
      const critMult = 1.65 + (this.bonuses.critDmgPct + wcCritDmg + pactCritDmg) / 100;
      const sunderPenalty = this.hero.sunderTimer > 0 ? 0.14 : 0;
      const pactArmorMod = (this.hasBreakthrough("juggernaut_oath") ? 0.20 : 0) - (this.hasBreakthrough("arcane_frenzy") ? 0.25 : 0) + ((this.hero.shrineBastionTimer || 0) > 0 ? 0.22 : 0);
      const gearArmorRating = Math.round(gearArmor);
      const mapMLvl = Math.max(1, this.currentMonsterLevel || this.getMapMonsterLevel(this.tier || 1, this.difficulty || "normal"));
      const armorDR = clamp(gearArmorRating / (gearArmorRating + 140 + 7.5 * mapMLvl), 0, 0.65);
      const dmgReduction = clamp(armorDR + pactArmorMod - sunderPenalty, -0.25, 0.74);
      const leech = clamp((gearLeech + this.bonuses.leechPct + pactLeech) / 100, 0, 0.28);

      const reach = weaponClass === "bow" ? 600
        : weaponClass === "staff" ? 560
        : weaponClass === "warhammer" ? 195
        : weaponClass === "daggers" ? 172
        : 188;

      return {
        weaponClass,
        weaponDef: wc,
        isStaff,
        isRanged,
        reach,
        guardMaxCd,
        maxHp,
        maxMana,
        attackDmg: Math.round(baseAtk * dmgMult),
        spellPower: Math.round(baseSpell * dmgMult),
        aps,
        moveSpeed,
        critChance,
        critMult,
        armorRating: gearArmorRating,
        armorDR,
        dmgReduction,
        evasionPct,
        leech,
        cdrPct,
        reactionDmgMul: this.hasBreakthrough("staff_overload_surge") ? 1.35 : 1.0,
        dmgTakenMul: (this.hasBreakthrough("glass_cannon") ? 1.30 : 1.0)
          * (weaponClass === "warhammer" ? 0.74 : weaponClass === "sword" ? 0.80 : weaponClass === "daggers" ? 0.86 : 1.0),
        aoeMult: 1 + this.bonuses.aoePct / 100,
        manaRegen: (3.2 + maxMana * 0.08) * manaClassMul
      };
    }

    getMapProgressPercent() {
      if (this.bossDefeated) return 100;
      if (this.bossSpawned) return 96;
      const normalCount = WAVE_PLAN.filter((w) => !w.isBossWave).length;
      const totalQuota = WAVE_PLAN.slice(0, normalCount).reduce((s, w) => s + w.quota, 0);
      let done = 0;
      for (let i = 0; i < Math.min(normalCount, this.waveIdx); i++) done += WAVE_PLAN[i].quota;
      if (this.waveIdx < normalCount) done += Math.min(WAVE_PLAN[this.waveIdx].quota, this.waveKills);
      return Math.min(95, Math.round((done / Math.max(1, totalQuota)) * 95));
    }

    startMap(tier = this.tier, keepMods = true) {
      this.tier = Math.max(1, tier);
      this.vendorSessionRerolls = 0;
      this.currentMonsterLevel = this.getMapMonsterLevel(this.tier, this.difficulty);
      if (!keepMods) {
        this.mapMods = [];
        this.mapRarity = "normal";
        this.riskyMap = false;
      } else if (this.activeMapConfig && Array.isArray(this.activeMapConfig.mods) && this.activeMapConfig.mods.length > 0) {
        this.mapRarity = this.activeMapConfig.rarity || "normal";
        this.mapMods = this.activeMapConfig.mods.map((m) => ({ ...m }));
        this.riskyMap = this.mapRarity === "cursed";
      }
      this.state = "running";
      this.portals = 3;
      this.portalsLostThisMap = 0;
      this.mapTime = 0;
      this.waveIdx = 0;
      this.waveKills = 0;
      this.waveSpawned = 0;
      this.waveRaresSpawned = 0;
      this.waveTimer = 0.65;
      this.mapKills = 0;
      this.bossSpawned = false;
      this.bossActive = false;
      this.bossDefeated = false;
      this.waveDone = false;
      this.arenaClearPhase = null;
      this.exitPortal = null;
      this._victoryTimer = 0;
      this.levelUpFx = null;
      this.levelUpFlashTimer = 0;
      this.slotAssignTimer = 0;
      this.altarBonuses = { lootBonus: 0, mobDmg: 0, mobSpeed: 0, packMul: 0 };
      this.activeAltar = null;
      this.activeBreakthroughs = {};
      this.levelUpRerolls = 0;
      this.breach = null;
      this.activeMapEvent = null;
      this.mapEventsCompleted = 0;
      this.spawnRifts = [];
      this.arenaProps = [];
      this.aftershocks = [];
      this.enemies = [];
      this.totems = [];
      this.activeCages = [];
      this.cageGlobalCd = 0;
      this.enemyLasers = [];
      this.orbitals = [];
      this.orbitSlotHitCd = new Map();
      this._corpseBoomWindow = null;
      this.skyMeteors = [];
      this.beams = [];
      this.corpses = [];
      this.projectiles = [];
      this.particles = [];
      this.lightningBolts = [];
      this.hazardZones = [];
      this.poisonClouds = [];
      this.pendingSpellEchoes = [];
      this.gravityVortexes = [];
      this.cursedZones = [];
      this.floatingTexts = [];
      this.lootDrops = [];
      this.lootFountain = [];
      this.damageWindow = [];
      this.dmgLog = {};
      this.mapPeakDps = 0;
      this.mapLootStats = { common: 0, rare: 0, epic: 0, legendary: 0, unique: 0, gems: 0, gold: 0, embers: 0, essence: 0 };

      // Roll 2 distinct Physical Arena Events from the 6 v0.5.0 events!
      const eventPool = ["blood_ritual", "storm_obelisk", "treasure_goblin", "breach_v2", "twin_shrines", "executioner_contract"];
      const pickedEvents = [];
      if (this.hasMapMod("gold_rush") && this.rng() < 0.72) {
        pickedEvents.push("treasure_goblin");
        eventPool.splice(eventPool.indexOf("treasure_goblin"), 1);
      }
      while (pickedEvents.length < 2 && eventPool.length > 0) {
        pickedEvents.push(eventPool.splice(Math.floor(this.rng() * eventPool.length), 1)[0]);
      }
      this.mapEventQueue = pickedEvents;
      this.showTacticalMap = false;

      // Spawn Hard Tactical Obstacles (from ContentCatalog.OBSTACLE_TEMPLATES) + Explosive Barrels & Haste Crystal
      this._spawnArenaProps();

      // Initialize Environment / Treasure Map Mod State
      this.mapModState = {
        meteorTimer: 3.4,
        galeTimer: 4.5,
        galeActive: 0,
        galeDir: this.rng() < 0.5 ? 1 : -1,
        acidTimer: 5.0,
        pylonAngle: 0,
        pylonHitCd: 0,
        pylonBeams: [],
        craters: [],
        eclipseTorches: [],
        bloodZoneTimer: 6.5,
        ancientCaches: [],
        lightningTimer: 3.8,
        gravityTimer: 6.2,
        gravityWells: []
      };
      if (this.hasMapMod("blood_eclipse")) {
        for (let i = 0; i < 3; i++) {
          const rawX = ARENA_BOX.minX + 460 + i * 1140 + (this.rng() - 0.5) * 200;
          const rawY = ARENA_BOX.minY + 260 + this.rng() * 860;
          const safe = this.resolveObstacleCollision(rawX, rawY, 72);
          this.mapModState.eclipseTorches.push({
            x: safe.x,
            y: safe.y,
            radius: 260
          });
        }
      }
      if (this.hasMapMod("ancient_caches")) {
        for (let i = 0; i < 3; i++) {
          const rawX = ARENA_BOX.minX + 440 + i * 1160 + (this.rng() - 0.5) * 180;
          const rawY = ARENA_BOX.minY + 240 + this.rng() * 900;
          const safe = this.resolveObstacleCollision(rawX, rawY, 64);
          this.mapModState.ancientCaches.push({
            id: this.nextId++,
            x: safe.x,
            y: safe.y,
            opened: false
          });
        }
      }

      let st = this.getHeroStats();
      this.hero.x = HERO_START_X;
      this.hero.y = HERO_START_Y;
      this.updateCamera(1, true);
      this.hero.moveDirX = 1;
      this.hero.moveDirY = 0;
      this.hero.facing = 1;
      this.hero.bodyFacing = 1;
      this.hero.isMoving = false;
      this.hero.orbitalMoveTimer = 0;
      this.hero.critSpeedBuff = 0;
      this.hero.hasteCrystalBuff = 0;
      this.hero.shrineFrenzyTimer = 0;
      this.hero.shrineBastionTimer = 0;
      this.hero.inTorchLight = false;
      this.hero.maxHp = st.maxHp;
      this.hero.hp = st.maxHp;
      this.hero.maxMana = st.maxMana;
      this.hero.mana = st.maxMana;
      this.hero.barrier = Math.round(st.maxHp * 0.05);
      this.hero.guardCd = 0;
      this.hero.guardMaxCd = st.guardMaxCd;
      this.hero.guardActive = 0;
      this.hero.guardWindowDuration = 0.55;
      this.hero.guardParryWindow = 0.26;
      this.hero.guardElapsed = 0;
      this.hero.guardBlockedHit = false;
      this.hero.guardHitsTaken = 0;
      this.hero.guardGraceTimer = 0;
      this.hero.stillTimer = 0;
      this.hero.counterBuff = 0;
      this.hero.counterDmgBonus = 0;
      this.hero.counterCritBonus = 0;
      this.hero.lifeFlask = 100;
      this.hero.lifeFlaskCd = 0;
      this.hero.lifeFlaskHotTimer = 0;
      this.hero.lifeFlaskHotRate = 0;
      this.hero.speedFlask = 100;
      this.hero.speedFlaskCd = 0;
      this.hero.speedBuff = 0;
      this.hero.speedBurstTimer = 0;
      this.hero.shadowStepBuff = 0;
      this.hero.frenzyStacks = 0;
      this.hero.frenzyTimer = 0;
      this.hero.guaranteedCrits = 0;
      this.hero.moveChargeDist = 0;
      this.hero.burnTimer = 0;
      this.hero.poisonTimer = 0;
      this.hero.bleedTimer = 0;
      this.hero.chillTimer = 0;
      this.hero.shockTimer = 0;
      this.hero.sunderTimer = 0;
      this.hero.invulnTimer = 0.8;
      this.hero.spellEnchant = null;
      this.hero.weaponSparkTimer = 0;
      this.hero.focusEnemyId = null;
      this.hero.thcCycleTimer = 0;
      this.hero.thcBuffTimer = 0;
      this.hero.obszczymurAuraTimer = 0;
      this.hero.tataGuardCd = 0;
      this.hero.misiekMoveTimer = 0;
      this.hero.misiekSprintTimer = 0;
      this.hero.misiekSparkTimer = 0;
      this.hero.korisPulseTimer = 0;
      this.dummyCombatTimer = 0;
      for (const s of this.spellSlots) { s.cd = 0; s.hitProcCd = 0; }
      this.save();
      const biome = this.getBiome();
      if (root && root.AudioEngine && typeof root.AudioEngine.setBiomeMusic === "function") {
        root.AudioEngine.setBiomeMusic(biome.id);
      }
      this.emit("map_started", { tier: this.tier, biome, difficulty: this.difficulty, mods: this.mapMods, rarity: this.mapRarity });
    }

    toggleTacticalMap(force = null) {
      if (this.state === "hideout") {
        this.showTacticalMap = false;
        return false;
      }
      this.showTacticalMap = typeof force === "boolean" ? force : !this.showTacticalMap;
      return this.showTacticalMap;
    }

    resolveObstacleCollision(x, y, entityRadius = 24, opts = {}) {
      const clampArena = opts.clampArena !== false;
      const obsRes = resolveCircleObstacles(x, y, entityRadius, this.arenaProps, clampArena);
      let rx = obsRes.x;
      let ry = obsRes.y;
      let collidedCage = false;
      if (!opts.ignoreCages && Array.isArray(this.activeCages) && this.activeCages.length > 0) {
        const cageProps = [];
        for (const cage of this.activeCages) {
          if (!cage || cage.phase !== "active" || !Array.isArray(cage.segments)) continue;
          for (const seg of cage.segments) {
            if (seg && seg.active && seg.hitsLeft > 0) {
              cageProps.push({ active: true, isObstacle: true, x: seg.x, y: seg.y, radius: seg.radius || 28 });
            }
          }
        }
        if (cageProps.length > 0) {
          const cageRes = resolveCircleObstacles(rx, ry, entityRadius, cageProps, clampArena);
          rx = cageRes.x;
          ry = cageRes.y;
          collidedCage = cageRes.collided;
        }
      }
      return { ...obsRes, x: rx, y: ry, collidedCage };
    }

    raycastCageSegments(x1, y1, x2, y2, pad = 0) {
      if (!Array.isArray(this.activeCages) || this.activeCages.length === 0) return null;
      const segProps = [];
      for (const cage of this.activeCages) {
        if (!cage || cage.phase !== "active" || cage.blocksProjectiles === false) continue;
        for (const seg of (cage.segments || [])) {
          if (seg && seg.active && seg.hitsLeft > 0) {
            segProps.push({ active: true, isObstacle: true, x: seg.x, y: seg.y, radius: seg.radius || 28, _seg: seg, _cage: cage });
          }
        }
      }
      if (segProps.length === 0) return null;
      return raycastObstacles(x1, y1, x2, y2, segProps, pad);
    }

    raycastObstacles(x1, y1, x2, y2, pad = 0) {
      return raycastObstacles(x1, y1, x2, y2, this.arenaProps, pad);
    }

    _segmentIntersectsObstacle(x1, y1, x2, y2, pad = 0) {
      return raycastObstacles(x1, y1, x2, y2, this.arenaProps, pad);
    }

    getAliveCap(totals = null) {
      const t = totals || this.getMapTotals();
      const base = clamp(ARENA_SPAWN_CONFIG.baseAliveCap || 20, 16, 26);
      const bonus = Math.min(
        ARENA_SPAWN_CONFIG.maxBonusAliveCap || 4,
        Math.round((t.aliveCapBonus || 0) * 0.25)
      );
      return base + bonus;
    }

    _pickCameraEdgeSpawnPos(edgeHint = null) {
      const viewW = CANVAS_W / CAMERA_ZOOM;
      const viewH = CANVAS_H / CAMERA_ZOOM;
      const camX = Number.isFinite(this.cameraX) ? this.cameraX : clamp(this.hero.x - viewW * 0.5, 0, Math.max(0, WORLD_W - viewW));
      const camY = Number.isFinite(this.cameraY) ? this.cameraY : clamp(this.hero.y - viewH * 0.5, 0, Math.max(0, WORLD_H - viewH));
      const edge = edgeHint || ["left", "right", "top", "bottom"][Math.floor(this.rng() * 4)];
      let rx, ry;
      if (edge === "left") {
        rx = clamp(camX - 36 + (this.rng() - 0.5) * 32, ARENA_BOX.minX + 16, ARENA_BOX.maxX - 16);
        ry = clamp(camY + 60 + this.rng() * (viewH - 120), ARENA_BOX.minY + 24, ARENA_BOX.maxY - 24);
      } else if (edge === "right") {
        rx = clamp(camX + viewW + 36 + (this.rng() - 0.5) * 32, ARENA_BOX.minX + 16, ARENA_BOX.maxX - 16);
        ry = clamp(camY + 60 + this.rng() * (viewH - 120), ARENA_BOX.minY + 24, ARENA_BOX.maxY - 24);
      } else if (edge === "top") {
        rx = clamp(camX + 80 + this.rng() * (viewW - 160), ARENA_BOX.minX + 24, ARENA_BOX.maxX - 24);
        ry = clamp(camY - 28 + (this.rng() - 0.5) * 24, ARENA_BOX.minY + 20, ARENA_BOX.maxY - 20);
      } else {
        rx = clamp(camX + 80 + this.rng() * (viewW - 160), ARENA_BOX.minX + 24, ARENA_BOX.maxX - 24);
        ry = clamp(camY + viewH + 28 + (this.rng() - 0.5) * 24, ARENA_BOX.minY + 20, ARENA_BOX.maxY - 20);
      }
      const safe = this.resolveObstacleCollision(rx, ry, 28);
      return { x: safe.x, y: safe.y };
    }

    steerAroundObstacles(x, y, dirX, dirY, entityRadius = 24, lookAhead = 78) {
      const len = Math.hypot(dirX, dirY);
      if (len < 1e-4) return { dirX: 0, dirY: 0 };
      const nx = dirX / len;
      const ny = dirY / len;
      const props = this.arenaProps || [];
      let bestObs = null;
      let bestProj = Infinity;
      for (const p of props) {
        if (!p || !p.active || !p.isObstacle) continue;
        const ox = p.x - x;
        const oy = p.y - y;
        const proj = ox * nx + oy * ny;
        if (proj < -10 || proj > lookAhead + (p.radius || 48)) continue;
        const perp = Math.abs(ox * -ny + oy * nx);
        const avoidR = (p.radius || 48) + entityRadius + 14;
        if (perp < avoidR && proj < bestProj) {
          bestProj = proj;
          bestObs = p;
        }
      }
      if (!bestObs) return { dirX: nx, dirY: ny, steered: false };
      const ox = bestObs.x - x;
      const oy = bestObs.y - y;
      // Pick tangent side away from obstacle center
      const cross = nx * oy - ny * ox;
      const side = cross >= 0 ? -1 : 1;
      const tx = -ny * side;
      const ty = nx * side;
      const bx = nx * 0.35 + tx * 0.92;
      const by = ny * 0.35 + ty * 0.92;
      const bLen = Math.hypot(bx, by) || 1;
      return { dirX: bx / bLen, dirY: by / bLen, steered: true };
    }

    _spawnArenaProps() {
      const props = [];
      const biome = this.getBiome();
      const templates = (ContentCatalog && typeof ContentCatalog.getObstacleTemplatesForBiome === "function")
        ? ContentCatalog.getObstacleTemplatesForBiome(biome.id)
        : [];
      const chosenTemplate = templates.length > 0 ? pick(templates, this.rng) : null;
      this.activeObstacleTemplateId = chosenTemplate ? chosenTemplate.id : null;

      if (chosenTemplate && Array.isArray(chosenTemplate.obstacles)) {
        for (const obs of chosenTemplate.obstacles) {
          props.push({
            id: this.nextId++,
            kind: "pillar",
            isObstacle: true,
            indestructible: true,
            name: obs.name || "Kamienny Filar",
            sprite: obs.sprite || "img/props/stone_pillar.png",
            x: obs.x,
            y: obs.y,
            hp: 9999,
            maxHp: 9999,
            radius: clamp(obs.radius || 54, 46, 64),
            hitFlash: 0,
            active: true
          });
        }
      }

      const pickClearPropPos = (propRadius) => {
        for (let attempt = 0; attempt < 24; attempt++) {
          const px = clamp(ARENA_BOX.minX + 260 + this.rng() * (ARENA_BOX.maxX - ARENA_BOX.minX - 520), ARENA_BOX.minX + 160, ARENA_BOX.maxX - 160);
          const py = clamp(ARENA_BOX.minY + 120 + this.rng() * (ARENA_BOX.maxY - ARENA_BOX.minY - 240), ARENA_BOX.minY + 90, ARENA_BOX.maxY - 90);
          if (dist(px, py, HERO_START_X, HERO_START_Y) < 200) continue;
          const overlaps = props.some((existing) => dist(px, py, existing.x, existing.y) < (existing.radius + propRadius + 90));
          if (!overlaps) return { x: px, y: py };
        }
        const fallback = resolveCircleObstacles(HERO_START_X + 320, HERO_START_Y - 180, propRadius + 70, props, true);
        return { x: fallback.x, y: fallback.y };
      };

      // Always spawn 2-3 Explosive Barrels + 1 Haste Crystal clear of hard obstacles and hero start
      const barrelCount = 2 + (this.rng() < 0.5 ? 1 : 0);
      for (let i = 0; i < barrelCount; i++) {
        const pos = pickClearPropPos(38);
        props.push({
          id: this.nextId++,
          kind: "barrel",
          isObstacle: false,
          x: pos.x,
          y: pos.y,
          hp: 1,
          maxHp: 1,
          radius: 38,
          hitFlash: 0,
          active: true
        });
      }
      const crystalPos = pickClearPropPos(34);
      props.push({
        id: this.nextId++,
        kind: "crystal",
        isObstacle: false,
        x: crystalPos.x,
        y: crystalPos.y,
        hp: 1,
        maxHp: 1,
        radius: 34,
        hitFlash: 0,
        active: true
      });
      this.arenaProps = props;
    }

    enhanceMap() {
      if (!FEATURES.mapEnhancement) {
        return { ok: false, disabled: true, msg: "Ulepszanie map wróci w wersji v0.4.0 (System Lobby)!" };
      }
      const cost = 30 + this.tier * 20;
      if (this.riskyMap) return { ok: false, msg: "Mapa jest już wzmocniona na maksimum!" };
      if (this.gold < cost) return { ok: false, msg: `Potrzeba ${cost} Złota!` };
      this.gold -= cost;
      const pool = [...MAP_MODS];
      const chosen = [];
      for (let i = 0; i < 2 && pool.length > 0; i++) {
        chosen.push({ ...pool.splice(Math.floor(this.rng() * pool.length), 1)[0] });
      }
      this.mapMods = chosen;
      this.playSound("coins");
      this.save();
      this.emit("state_changed");
      return { ok: true, mods: this.mapMods };
    }

    makeRiskyMap() {
      if (!FEATURES.mapEnhancement) {
        return { ok: false, disabled: true, msg: "Ulepszanie map wróci w wersji v0.4.0 (System Lobby)!" };
      }
      const cost = 70 + this.tier * 35;
      if (this.riskyMap) return { ok: false, msg: "Mapa jest już Ryzykowna!" };
      if (this.gold < cost) return { ok: false, msg: `Potrzeba ${cost} Złota!` };
      this.gold -= cost;
      this.riskyMap = true;
      const existing = new Set(this.mapMods.map((m) => m.id));
      const pool = MAP_MODS.filter((m) => !existing.has(m.id));
      while (this.mapMods.length < 4 && pool.length > 0) {
        this.mapMods.push({ ...pool.splice(Math.floor(this.rng() * pool.length), 1)[0] });
      }
      this.mapMods.push({
        id: "risky_bonus",
        name: "🔥 Ryzykowna Horda",
        desc: "+35% większe hordy, +90% Więcej Łupu, gwarantowana Runa!",
        packMul: 0.35,
        lootBonus: 90,
        mobDmg: 0.15,
        color: "#f43f5e"
      });
      this.playSound("electric");
      this.save();
      this.emit("state_changed");
      return { ok: true };
    }

    // Main simulation tick
    step(rawDt) {
      if (this.state === "hideout") {
        this.stepHideout(rawDt);
        return;
      }
      if (this.state !== "running" && this.state !== "altar") return;
      const scale = this.state === "altar" ? 0.12 : this.speed;
      let dt = clamp(rawDt, 0.001, 0.05) * scale;
      this.time += dt;
      this.mapTime += dt;

      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
        dt *= 0.2;
      }
      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);

      let st = this.getHeroStats();
      this.hero.maxHp = st.maxHp;
      this.hero.maxMana = st.maxMana;
      this.hero.hp = clamp(this.hero.hp + st.maxHp * 0.0015 * dt, 0, st.maxHp); // light out-of-combat regen
      this.hero.mana = clamp(this.hero.mana + st.manaRegen * dt, 0, st.maxMana);
      // PoE-style Life Leech rate cap: max 16% MaxHP healed per second from Leech!
      const maxLeechPerSec = st.maxHp * 0.16;
      this.hero.leechPool = Math.min(maxLeechPerSec, (this.hero.leechPool || 0) + maxLeechPerSec * dt);

      // Cooldowns & timers
      this.hero.guardCd = Math.max(0, this.hero.guardCd - dt);
      if (this.hero.guardGraceTimer > 0) {
        this.hero.guardGraceTimer = Math.max(0, this.hero.guardGraceTimer - dt);
      }
      if (this.hero.guardActive > 0) {
        this.hero.guardActive = Math.max(0, this.hero.guardActive - dt);
        this.hero.guardElapsed = Math.min(this.hero.guardWindowDuration || 0.55, (this.hero.guardElapsed || 0) + dt);
        if (this.hero.guardActive <= 0) {
          this.hero.guardElapsed = 0;
          this.hero.guardGraceTimer = 0;
          this.hero.guardHitsTaken = 0;
        }
      }
      if (this.hero.counterBuff > 0) {
        this.hero.counterBuff = Math.max(0, this.hero.counterBuff - dt);
        if (this.hero.counterBuff <= 0) {
          this.hero.counterDmgBonus = 0;
          this.hero.counterCritBonus = 0;
        }
      }
      this.hero.speedBuff = Math.max(0, this.hero.speedBuff - dt);
      this.hero.speedBurstTimer = Math.max(0, (this.hero.speedBurstTimer || 0) - dt);
      this.hero.speedFlaskCd = Math.max(0, (this.hero.speedFlaskCd || 0) - dt);
      this.hero.lifeFlaskCd = Math.max(0, (this.hero.lifeFlaskCd || 0) - dt);
      if ((this.hero.lifeFlaskHotTimer || 0) > 0) {
        const hotDt = Math.min(dt, this.hero.lifeFlaskHotTimer);
        this.hero.hp = Math.min(st.maxHp, this.hero.hp + (this.hero.lifeFlaskHotRate || 0) * hotDt);
        this.hero.lifeFlaskHotTimer = Math.max(0, this.hero.lifeFlaskHotTimer - dt);
        if (this.hero.lifeFlaskHotTimer <= 0) this.hero.lifeFlaskHotRate = 0;
      }
      if ((this.bossActive || this.enemies.some((e) => e && e.rarity === "boss" && e.hp > 0)) && !this.bossDefeated) {
        this.hero.lifeFlask = Math.min(100, (this.hero.lifeFlask || 0) + 2.0 * dt);
      }
      this.hero.shadowStepBuff = Math.max(0, (this.hero.shadowStepBuff || 0) - dt);
      this.hero.critSpeedBuff = Math.max(0, (this.hero.critSpeedBuff || 0) - dt);
      this.hero.hasteCrystalBuff = Math.max(0, (this.hero.hasteCrystalBuff || 0) - dt);
      this.hero.shrineFrenzyTimer = Math.max(0, (this.hero.shrineFrenzyTimer || 0) - dt);
      this.hero.shrineBastionTimer = Math.max(0, (this.hero.shrineBastionTimer || 0) - dt);
      this.hero.invulnTimer = Math.max(0, this.hero.invulnTimer - dt);
      this.hero.chillTimer = Math.max(0, (this.hero.chillTimer || 0) - dt);
      this.hero.shockTimer = Math.max(0, (this.hero.shockTimer || 0) - dt);
      this.hero.sunderTimer = Math.max(0, (this.hero.sunderTimer || 0) - dt);
      if ((this.hero.frenzyTimer || 0) > 0) {
        this.hero.frenzyTimer -= dt;
        if (this.hero.frenzyTimer <= 0) this.hero.frenzyStacks = 0;
      }
      this._tickHeroWeaponGlow(dt);
      this._tickUniqueTimerDecay(dt);
      this.hero.animTimer += dt;
      if (this.hero.animTimer >= this.hero.animDuration && !["idle", "walk"].includes(this.hero.anim)) {
        this.hero.anim = this.hero.isMoving ? "walk" : "idle";
        this.hero.animTimer = 0;
      }

      // Hero DoTs
      if (this.hero.burnTimer > 0) {
        this.hero.burnTimer -= dt;
        this.damageHero(this.hero.burnDps * dt, "fire", false, true);
        if (this.state !== "running" && this.state !== "altar") return;
      }
      if (this.hero.poisonTimer > 0) {
        this.hero.poisonTimer -= dt;
        this.damageHero(this.hero.poisonDps * dt, "poison", false, true);
        if (this.state !== "running" && this.state !== "altar") return;
      }
      if ((this.hero.bleedTimer || 0) > 0) {
        this.hero.bleedTimer -= dt;
        const moving = Math.hypot(this.hero.vx, this.hero.vy) > 25;
        this.damageHero((this.hero.bleedDps || 3) * (moving ? 1.55 : 1.0) * dt, "blood", false, true);
        if (this.state !== "running" && this.state !== "altar") return;
      }

      // Trait: Aura Spowolnienia (frost_ring_aura)
      if (this.hasTrait("frost_ring_aura")) {
        this.hero.frostAuraTick = (this.hero.frostAuraTick || 0) + dt;
        if (this.hero.frostAuraTick >= 0.6) {
          this.hero.frostAuraTick = 0;
          for (const e of this.enemies) {
            if (dist(this.hero.x, this.hero.y, e.x, e.y) <= 155) {
              e.chillTimer = Math.max(e.chillTimer, 2.2);
            }
          }
          this.particles.push({ kind: "ring", x: this.hero.x, y: this.hero.y - 14, radius: 36, maxRadius: 155, color: "#67e8f9", life: 0.34, maxLife: 0.34 });
        }
      }

      // Boss Unique: Orbitalny Kostur Jarka Lichwały (Wiązka z Orbity — every 3s of continuous WASD movement!)
      if (this.equipment.weapon?.uniqueId === "lichwala_orbital_staff") {
        if (this.hero.isMoving) {
          this.hero.orbitalMoveTimer = (this.hero.orbitalMoveTimer || 0) + dt;
          if (this.hero.orbitalMoveTimer >= 3.0 && this.enemies.length > 0) {
            this.hero.orbitalMoveTimer = 0;
            // Pick strongest enemy within 650px
            let target = null, bestScore = -1;
            for (const e of this.enemies) {
              const d = dist(this.hero.x, this.hero.y, e.x, e.y);
              if (d <= 650) {
                const sc = e.maxHp + (e.rarity === "boss" ? 99999 : e.rarity === "rare" ? 5000 : 0);
                if (sc > bestScore) { bestScore = sc; target = e; }
              }
            }
            if (target) {
              const beamDmg = Math.round(st.spellPower * 1.80);
              this.beams.push({ x1: target.x, y1: 0, x2: target.x, y2: target.y - 16, width: 42, color: "#38bdf8", life: 0.42, maxLife: 0.42 });
              this.particles.push({ kind: "ring", x: target.x, y: target.y - 14, radius: 16, maxRadius: 115, color: "#38bdf8", life: 0.38, maxLife: 0.38 });
              this.triggerShake(0.18, 5);
              this.playSound("obelisk_zap");
              this.addFloatingText(target.x, target.y - 96, "🛰️ WIĄZKA Z ORBITY!", "#38bdf8", 20, 1.1);
              for (const o of [...this.enemies]) {
                if (dist(target.x, target.y, o.x, o.y) <= 115) {
                  this.damageEnemy(o, beamDmg, { element: "lightning", applyShock: true, source: "orbital_unique", spellId: "orbital_beam" }, st);
                }
              }
              // 4 radiating lightning arcs
              const nearby = this.enemies.filter((o) => o.id !== target.id && dist(target.x, target.y, o.x, o.y) <= 260).slice(0, 4);
              for (const nb of nearby) {
                this.lightningBolts.push({ x1: target.x, y1: target.y - 26, x2: nb.x, y2: nb.y - 26, color: "#7dd3fc", life: 0.28, maxLife: 0.28 });
                this.damageEnemy(nb, Math.round(beamDmg * 0.55), { element: "lightning", applyShock: true, source: "orbital_unique", allowCrit: false }, st);
              }
            }
          }
        } else {
          this.hero.orbitalMoveTimer = Math.max(0, (this.hero.orbitalMoveTimer || 0) - dt * 0.5);
        }
      }

      this._tickUniqueCombatEffects(dt, st);
      st = this.getHeroStats();

      // v0.4.0 Auto-Cooldown Spell Chains with FREE-FORM Stacking of all 3 Universal Support Gems!
      const isMoving = Math.hypot(this.hero.vx, this.hero.vy) > 25;
      for (const slot of this.spellSlots) {
        if (!slot.unlocked || !slot.spellId) continue;
        if (slot.hitProcCd > 0) slot.hitProcCd = Math.max(0, slot.hitProcCd - dt);
        if (slot.cd > 0) {
          let cdRate = 1.0;
          if (isMoving) {
            const sups = this.getSlotSupportGems(slot);
            for (const g of sups) {
              if (g.gemId === "trig_move_cdr") cdRate += (0.50 + (g.tier || 1) * 0.35);
            }
          }
          slot.cd = Math.max(0, slot.cd - dt * cdRate);
        }
        // Automatically cast when cooldown hits 0 and enemies/totems exist (or heal when HP < 88%)!
        if (slot.cd <= 0) {
          const sp = SPELLS[slot.spellId];
          if (sp && (sp.id === "heal" ? (this.hero.hp < this.hero.maxHp * 0.88 || this.hero.burnTimer > 0 || this.hero.poisonTimer > 0) : (this.enemies.length > 0 || this.totems.length > 0))) {
            this.tryCastSpellSlot(slot, st, this.pickTarget());
          }
        }
      }
      this.updatePendingSpellEchoes(dt, st);

      // WASD Movement + Auto-Attack
      this.updateHeroMovementAndAttack(dt, st);

      // Smooth clamped follow-camera tracking hero across the 2280x1200 arena
      this.updateCamera(dt, false);

      // Wave Director, Runic Spawn Rifts, 6 Physical Events & 14 Map Mods!
      this.updateWaveDirector(dt);
      this.updateSpawnRifts(dt);
      if (this.breach) this.updateBreach(dt);
      if (this.activeMapEvent) this.updatePhysicalMapEvent(dt, st);
      this.updateMapModHazards(dt, st);
      this.updateArenaProps(dt, st);
      this.updateAftershocks(dt, st);

      // Entities
      this.updateEnemies(dt, st);
      this.updateCages(dt, st);
      this.updateEnemyLasers(dt, st);
      this.updateTotems(dt, st);
      this.updateOrbitals(dt, st);
      this.updateSkyMeteors(dt, st);
      this.updateBeams(dt);
      this.updateProjectiles(dt, st);
      this.updateHazardZones(dt);
      this.updatePoisonClouds(dt, st);
      this.updateGravityVortexes(dt, st);
      this.updateCursedZones(dt, st);
      this.updateLootFountain(dt);
      this.updateLootDrops(dt);
      this.updateParticles(dt);

      // Update Epic Level-Up VFX timer & subtle screen triumph flash
      if (this.levelUpFx) {
        this.levelUpFx.x = this.hero.x;
        this.levelUpFx.y = this.hero.y;
        this.levelUpFx.timer = Math.max(0, this.levelUpFx.timer - dt);
        if (this.levelUpFx.timer <= 0) this.levelUpFx = null;
      }
      if (this.levelUpFlashTimer > 0) {
        this.levelUpFlashTimer = Math.max(0, this.levelUpFlashTimer - rawDt);
      }

      // Two-Stage Post-Boss Arena Clear: Transition from "cleanup" to Physical Exit Portal once all enemies die
      if (this.bossDefeated && this.arenaClearPhase === "cleanup") {
        const aliveCount = this.enemies.filter((e) => e && e.hp > 0).length;
        if (aliveCount === 0) {
          this.spawnExitPortal();
        }
      }

      // Physical Exit Portal proximity, pulse & prompt trigger
      if (this.exitPortal && this.state === "running") {
        const ep = this.exitPortal;
        ep.pulse = (ep.pulse || 0) + dt;
        ep.openAnim = Math.min(1, (ep.openAnim || 0) + dt * 2.4);
        if (ep.promptCooldown > 0) ep.promptCooldown = Math.max(0, ep.promptCooldown - dt);
        const dPortal = dist(this.hero.x, this.hero.y, ep.x, ep.y);
        if (dPortal > (ep.radius || 74) + 18) {
          ep.wasInside = false;
        } else if (dPortal <= (ep.radius || 74) && !ep.wasInside && ep.promptCooldown <= 0) {
          ep.wasInside = true;
          this.triggerExitPortalPrompt();
        }
      }

      // DPS window
      const cutoff = this.time - 4;
      while (this.damageWindow.length > 0 && this.damageWindow[0].t < cutoff) this.damageWindow.shift();
      const dps = this.getCurrentDps();
      if (dps > this.mapPeakDps) this.mapPeakDps = dps;
      if (dps > this.bestDps) this.bestDps = dps;
    }

    updateCamera(dt = 0.016, snap = false) {
      const viewW = CANVAS_W / CAMERA_ZOOM;
      const viewH = CANVAS_H / CAMERA_ZOOM;
      const maxX = Math.max(0, WORLD_W - viewW);
      const maxY = Math.max(0, WORLD_H - viewH);
      const targetX = clamp(this.hero.x - viewW * 0.5, 0, maxX);
      const targetY = clamp(this.hero.y - viewH * 0.5, 0, maxY);
      if (snap) {
        this.cameraX = targetX;
        this.cameraY = targetY;
      } else {
        const alpha = 1 - Math.exp(-Math.max(0.001, dt) * 7.5);
        this.cameraX = clamp(this.cameraX + (targetX - this.cameraX) * alpha, 0, maxX);
        this.cameraY = clamp(this.cameraY + (targetY - this.cameraY) * alpha, 0, maxY);
      }
    }

    getBannerPos() {
      return {
        x: clamp(this.hero.x, ARENA_BOX.minX + 260, ARENA_BOX.maxX - 260),
        y: Math.max(ARENA_BOX.minY - 50, this.hero.y - 175)
      };
    }

    getCurrentDps() {
      if (this.damageWindow.length === 0) return 0;
      const sum = this.damageWindow.reduce((a, b) => a + b.dmg, 0);
      const span = Math.max(1, Math.min(4, this.time - this.damageWindow[0].t + 0.25));
      return Math.round(sum / span);
    }

    setHeroAnim(anim, duration = 0.36) {
      // v0.5.0 Running Leg Fix: while sprinting on WASD, keep attack animations snappy or let walk legs stay visible!
      if (this.hero.isMoving && (anim.startsWith("attack_") || anim === "slash" || anim === "thrust" || anim.startsWith("cast_"))) {
        this.hero.anim = anim;
        this.hero.animTimer = 0;
        this.hero.animDuration = Math.min(0.14, duration * 0.45);
        return;
      }
      this.hero.anim = anim;
      this.hero.animTimer = 0;
      this.hero.animDuration = duration;
    }

    updateHeroMovementAndAttack(dt, st) {
      // WASD / Arrow Keys full manual control!
      let mx = 0, my = 0;
      if (this.keys.KeyW || this.keys.ArrowUp) my -= 1;
      if (this.keys.KeyS || this.keys.ArrowDown) my += 1;
      if (this.keys.KeyA || this.keys.ArrowLeft) mx -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight) mx += 1;

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        const oldX = this.hero.x;
        const oldY = this.hero.y;
        this.hero.moveDirX = mx;
        this.hero.moveDirY = my;
        this.hero.vx = mx * st.moveSpeed;
        this.hero.vy = my * st.moveSpeed * 0.82;
        const rawX = clamp(this.hero.x + this.hero.vx * dt, FLOOR_MIN_X, FLOOR_MAX_X);
        const rawY = clamp(this.hero.y + this.hero.vy * dt, FLOOR_MIN_Y, FLOOR_MAX_Y);
        const resolved = this.resolveObstacleCollision(rawX, rawY, 22);
        this.hero.x = resolved.x;
        this.hero.y = resolved.y;
        const stepDist = Math.hypot(this.hero.x - oldX, this.hero.y - oldY);
        this.hero.isMoving = stepDist > 0.2;
        this.hero.walkPhase = (this.hero.walkPhase || 0) + stepDist * 0.088;
        this.hero.footstepDist = (this.hero.footstepDist || 0) + stepDist;
        if (this.hero.footstepDist >= 32) {
          this.hero.footstepDist = 0;
          this.particles.push({
            kind: "dust",
            x: this.hero.x - mx * 10 + (this.rng() - 0.5) * 8,
            y: this.hero.y - 2,
            vx: -mx * 22 + (this.rng() - 0.5) * 16,
            vy: -14 - this.rng() * 14,
            size: 5 + this.rng() * 4,
            color: "rgba(214, 198, 175, 0.52)",
            life: 0.30,
            maxLife: 0.30
          });
        }
        this.hero.moveChargeDist = Math.min(260, (this.hero.moveChargeDist || 0) + stepDist);
        // Boss Unique: Pawęż Magmowego Kolosa (Ślad Lawy — drops burning lava trail while moving!)
        if (this.equipment.shield?.uniqueId === "magma_colossus_aegis" && stepDist > 0.2) {
          this.hero.lavaTrailDist = (this.hero.lavaTrailDist || 0) + stepDist;
          if (this.hero.lavaTrailDist >= 54) {
            this.hero.lavaTrailDist = 0;
            const trailCount = this.poisonClouds.filter((c) => c && c.isLavaTrail).length;
            if (trailCount >= 8) {
              const oldIdx = this.poisonClouds.findIndex((c) => c && c.isLavaTrail);
              if (oldIdx !== -1) this.poisonClouds.splice(oldIdx, 1);
            }
            this.poisonClouds.push({
              x: this.hero.x,
              y: this.hero.y,
              element: "fire",
              isLavaTrail: true,
              radius: 68 * (st.aoeMult || 1),
              dps: Math.max(8, Math.round(Math.max(st.attackDmg, st.spellPower) * 0.45)),
              life: 2.6,
              maxLife: 2.6,
              tick: 0
            });
            this.spawnBurst(this.hero.x, this.hero.y - 6, "#fb923c", 4);
          }
        }
        if (Math.abs(mx) > 0.05) {
          this.hero.facing = mx > 0 ? 1 : -1;
          this.hero.bodyFacing = this.hero.facing;
        }
        if (this.hero.isMoving) this.hero.stillTimer = 0;
        else this.hero.stillTimer = (this.hero.stillTimer || 0) + dt;
        if (this.hero.anim === "idle") this.hero.anim = "walk";
      } else {
        this.hero.vx = 0;
        this.hero.vy = 0;
        this.hero.isMoving = false;
        this.hero.stillTimer = (this.hero.stillTimer || 0) + dt;
        if (this.hero.anim === "walk") this.hero.anim = "idle";
      }

      this._tickUniqueMovementEffects(dt, st, this.enemies);
      st = this.getHeroStats();

      // Auto-Attack nearest enemy (or nearby destructible Totem!) in weapon reach
      this.hero.atkCd -= dt;
      if (this.hero.atkCd > 0) return;

      const target = this.pickTarget();
      if (!target) return;

      const reach = st.reach || (st.isStaff ? 560 : 185);
      const d = dist(this.hero.x, this.hero.y, target.x, target.y);
      if (d <= reach) {
        // v0.5.0 Anti-Moonwalk: only flip bodyFacing when standing still; attack direction still aims at target!
        const aimDir = target.x >= this.hero.x ? 1 : -1;
        this.hero.facing = aimDir;
        if (!this.hero.isMoving) this.hero.bodyFacing = aimDir;
        this.performBasicAttack(target, st);
        this.hero.atkCd = 1 / Math.max(0.45, st.aps);
      } else {
        this.hero.atkCd = 0.08;
      }
    }

    // --- v0.5.5 Item Powers & Multi-Frame VFX Sprite Helpers ---
    getEquippedPowers() {
      const list = [];
      for (const it of Object.values(this.equipment || {})) {
        if (it && it.power && it.power.id) list.push(it.power);
      }
      return list;
    }

    getItemPowerCount(powerId) {
      if (!powerId) return 0;
      let n = 0;
      for (const it of Object.values(this.equipment || {})) {
        if (it && it.power && it.power.id === powerId) n++;
      }
      return n;
    }

    hasItemPower(powerId) {
      return this.getItemPowerCount(powerId) > 0;
    }

    getItemPowerScale(powerId) {
      const n = this.getItemPowerCount(powerId);
      return n <= 0 ? 0 : (1 + (n - 1) * 0.4);
    }

    _findEquippedUnique(uniqueId) {
      if (!uniqueId) return null;
      for (const slot of GEAR_SLOT_KEYS) {
        const it = this.equipment?.[slot];
        if (it && it.uniqueId === uniqueId) return it;
      }
      return null;
    }

    tryDropWorldUnique(x, y, chance) {
      if (!(this.rng() < chance)) return null;
      const it = generateWorldUniqueItem(this.tier || 1, this.rng, this.difficulty || "normal");
      if (!it) return null;
      this.spawnItemDrop(x, y, true, true, 0, it);
      this.addFloatingText(x, y - 70, `✦ UNIKAT: ${it.name}!`, "#f97316", 20, 2.2);
      return it;
    }

    _hasEquippedUnique(uniqueId) {
      return Boolean(this._findEquippedUnique(uniqueId));
    }

    _tickUniqueTimerDecay(dt) {
      this.hero.thcBuffTimer = Math.max(0, (this.hero.thcBuffTimer || 0) - dt);
      this.hero.tataGuardCd = Math.max(0, (this.hero.tataGuardCd || 0) - dt);
      this.hero.misiekSprintTimer = Math.max(0, (this.hero.misiekSprintTimer || 0) - dt);
    }

    _tickUniqueCombatEffects(dt, st) {
      // 1. Kastety THC (thc_mocarz_burst): every 5.0s -> 1.0s Mocarz (+100% APS & 100% Crit)
      if (this._hasEquippedUnique("kastety_thc")) {
        const inCombat = this.state === "running" || this.state === "altar" || (this.state === "hideout" && ((this.dummyCombatTimer || 0) > 0 || (this.enemies && this.enemies.length > 0)));
        if (inCombat) {
          this.hero.thcCycleTimer = (this.hero.thcCycleTimer || 0) + dt;
          if (this.hero.thcCycleTimer >= 5.0 - 1e-5) {
            this.hero.thcCycleTimer = 0;
            this.hero.thcBuffTimer = 1.0;
            this.spawnBurst(this.hero.x, this.hero.y - 36, "#22c55e", 16);
            this.spawnBurst(this.hero.x, this.hero.y - 46, "#4ade80", 10);
            for (let i = 0; i < 8; i++) {
              const ang = (Math.PI * 2 * i) / 8 + (this.rng() - 0.5) * 0.4;
              const spd = 45 + this.rng() * 55;
              this.particles.push({
                kind: "dust",
                x: this.hero.x + Math.cos(ang) * 14,
                y: this.hero.y - 30 + Math.sin(ang) * 8,
                vx: Math.cos(ang) * spd,
                vy: -30 - this.rng() * 35,
                size: 6 + this.rng() * 5,
                color: i % 2 === 0 ? "rgba(74, 222, 128, 0.72)" : "rgba(16, 185, 129, 0.64)",
                life: 0.65,
                maxLife: 0.65
              });
            }
            this.addFloatingText(this.hero.x, this.hero.y - 135, "🌿 MOCARZ! +100% SZYBKOŚĆ & KRYT!", "#4ade80", 19, 1.35);
            this.playSound("combo_reaction");
          }
        }
      } else {
        this.hero.thcCycleTimer = 0;
        this.hero.thcBuffTimer = 0;
      }

      // 2. Korona Króla Obszczymurów (obszczymur_toxic_aura): every 2.5s -> 190px toxic wave (-25% speed + 2x Poison)
      if (this._hasEquippedUnique("helm_korony_obszczymura")) {
        this.hero.obszczymurAuraTimer = (this.hero.obszczymurAuraTimer || 0) + dt;
        if (this.hero.obszczymurAuraTimer >= 2.5 - 1e-5 && this.enemies.length > 0) {
          this.hero.obszczymurAuraTimer = 0;
          const auraDmg = Math.max(4, Math.round((st?.spellPower || 12) * 0.28));
          this.spawnVfxSprite("acid_fissure", this.hero.x, this.hero.y - 14, { radius: 190, life: 0.68 });
          this.particles.push({ kind: "ring", x: this.hero.x, y: this.hero.y - 14, radius: 22, maxRadius: 190, color: "#4ade80", life: 0.45, maxLife: 0.45 });
          this.spawnBurst(this.hero.x, this.hero.y - 24, "#4ade80", 12);
          for (const e of [...this.enemies]) {
            if (e && e.hp > 0 && dist(this.hero.x, this.hero.y, e.x, e.y) <= 190) {
              e.obszczymurSlowTimer = Math.max(e.obszczymurSlowTimer || 0, 2.5);
              this.damageEnemy(e, auraDmg, { element: "poison", applyPoison: 2, allowCrit: false, source: "obszczymur_aura" }, st);
            }
          }
        }
      } else {
        this.hero.obszczymurAuraTimer = 0;
      }

      // 3. Sygnet Wiecznego Korisa (koris_chrono_pulse): every 6.0s -> -1.2s CD on all active Spell Chains & +25% Max Mana
      if (this._hasEquippedUnique("pierscien_wiecznego_korisa")) {
        this.hero.korisPulseTimer = (this.hero.korisPulseTimer || 0) + dt;
        if (this.hero.korisPulseTimer >= 6.0 - 1e-5) {
          this.hero.korisPulseTimer = 0;
          for (const slot of (this.spellSlots || [])) {
            if (slot && slot.unlocked && slot.spellId && slot.cd > 0) {
              slot.cd = Math.max(0, slot.cd - 1.2);
            }
          }
          const maxM = this.hero.maxMana || st?.maxMana || 18;
          this.hero.maxMana = maxM;
          this.hero.mana = Math.min(maxM, (this.hero.mana || 0) + Math.round(maxM * 0.25));
          this.particles.push({ kind: "ring", x: this.hero.x, y: this.hero.y - 24, radius: 18, maxRadius: 175, color: "#38bdf8", life: 0.48, maxLife: 0.48 });
          this.spawnBurst(this.hero.x, this.hero.y - 24, "#a78bfa", 12);
          this.addFloatingText(this.hero.x, this.hero.y - 120, "⏳ REZONANS KORISA! -1.2s CD & +25% MANA", "#38bdf8", 17, 1.15);
          this.playSound("spell_proc_epic");
        }
      } else {
        this.hero.korisPulseTimer = 0;
      }
    }

    _tickUniqueMovementEffects(dt, st, targetPool = null) {
      if (!this._hasEquippedUnique("buty_miska_z_nadarzyna")) {
        this.hero.misiekMoveTimer = 0;
        this.hero.misiekSprintTimer = 0;
        this.hero.misiekSparkTimer = 0;
        return;
      }
      if (this.hero.isMoving) {
        this.hero.misiekMoveTimer = (this.hero.misiekMoveTimer || 0) + dt;
        if (this.hero.misiekMoveTimer >= 2.0 - 1e-5) {
          this.hero.misiekMoveTimer = 0;
          this.hero.misiekSprintTimer = 2.0;
          this.spawnBurst(this.hero.x, this.hero.y - 10, "#38bdf8", 8);
        }
        this.hero.misiekSparkTimer = (this.hero.misiekSparkTimer || 0) + dt;
        const pool = Array.isArray(targetPool) ? targetPool : this.enemies;
        if (this.hero.misiekSparkTimer >= 4.0 - 1e-5 && pool && pool.length > 0) {
          const nearby = pool
            .filter((e) => e && e.hp > 0 && dist(this.hero.x, this.hero.y, e.x, e.y) <= 380)
            .sort((a, b) => dist(this.hero.x, this.hero.y, a.x, a.y) - dist(this.hero.x, this.hero.y, b.x, b.y))
            .slice(0, 3);
          if (nearby.length > 0) {
            this.hero.misiekSparkTimer = 0;
            const sparkDmg = Math.max(6, Math.round(Math.max(st?.attackDmg || 12, st?.spellPower || 12) * 0.75));
            for (const nb of nearby) {
              this.lightningBolts.push({ x1: this.hero.x, y1: this.hero.y - 30, x2: nb.x, y2: nb.y - 28, color: "#fde047", life: 0.30, maxLife: 0.30 });
              this.damageEnemy(nb, sparkDmg, { element: "lightning", applyShock: true, source: "misiek_spark" }, st);
            }
            this.playSound("shock_burst");
            this.addFloatingText(this.hero.x, this.hero.y - 110, "⚡ SPRINT Z OSIEDLA!", "#fde047", 17, 1.0);
          }
        }
      } else {
        this.hero.misiekMoveTimer = Math.max(0, (this.hero.misiekMoveTimer || 0) - dt * 0.5);
      }
    }

    spawnVfxSprite(vfxKey, x, y, opts = {}) {
      // Anti-whiteout cap: max 5 simultaneous overlapping VFX bursts of the same type
      let sameCount = 0;
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        if (pt.kind === "vfx_sprite" && pt.vfxKey === vfxKey) {
          sameCount++;
          if (sameCount >= 5) return;
        }
      }
      const boomMinLife = {
        barrel_explosion: 0.92,
        meteor_drop: 0.98,
        corpse_boom: 0.84,
        frost_nova: 0.80,
        fire_wave: 0.84,
        lightning_burst: 0.78,
        arcane_nova: 0.82,
        acid_fissure: 0.86
      };
      const minDur = boomMinLife[vfxKey] || 0.62;
      const dur = Math.max(minDur, opts.life || minDur);
      this.particles.push({
        kind: "vfx_sprite",
        vfxKey,
        x,
        y,
        radius: (opts.radius || 140) * (boomMinLife[vfxKey] ? 1.12 : 1.0),
        scale: opts.scale || 1.0,
        rotation: opts.rotation || 0,
        additive: opts.additive !== false,
        life: dur,
        maxLife: dur
      });
    }

    // --- v0.5.0/v0.5.5 Interactive Arena Props (Explosive Barrels, Cracked Pillars, Haste Crystals) ---
    detonateBarrel(prop, st = null) {
      if (!prop || !prop.active) return;
      st = st || this.getHeroStats();
      prop.active = false;
      const rad = 195;
      const dmg = Math.round(Math.max(st.attackDmg, st.spellPower) * 3.1 + this.tier * 55);
      // v0.5.5: Multi-frame 8-frame explosion sprite sheet (Zero Geometry!) + crisp hit-stop
      this.spawnVfxSprite("barrel_explosion", prop.x, prop.y - 26, { radius: rad * 1.24, life: 0.94 });
      this.spawnBurst(prop.x, prop.y - 24, "#fb923c", 20);
      this.spawnBurst(prop.x, prop.y - 24, "#fef08a", 10);
      this.hitstopTimer = Math.max(this.hitstopTimer || 0, 0.042);
      this.triggerShake(0.30, 8);
      this.playSound("barrel_boom");
      this.addFloatingText(prop.x, prop.y - 72, "💥 BECZKA PROCHU!", "#fb923c", 23, 1.2);
      for (const e of [...this.enemies]) {
        if (dist(prop.x, prop.y, e.x, e.y) <= rad) {
          this.damageEnemy(e, dmg, { element: "fire", applyBurn: true, source: "arena_barrel" }, st);
          const push = e.x >= prop.x ? 1 : -1;
          e.vx += push * 145;
        }
      }
      // Barrel explosion instantly shatters any nearby/active Jarvan Cage segments!
      this.damageCageSegmentsInArea(prop.x, prop.y, rad + 45, 99, st);
      // Chain-detonate nearby barrels!
      for (const other of this.arenaProps) {
        if (other.active && other.kind === "barrel" && dist(prop.x, prop.y, other.x, other.y) <= rad) {
          this.detonateBarrel(other, st);
        }
      }
    }

    // --- v0.7.0 M3 4-Layer Anti-Softlock Jarvan Cage (Cage Architect) ---
    isHeroInsideActiveCage() {
      if (!Array.isArray(this.activeCages) || this.activeCages.length === 0) return false;
      for (const cage of this.activeCages) {
        if (!cage || cage.phase !== "active") continue;
        if (dist(this.hero.x, this.hero.y, cage.x, cage.y) <= (cage.radius || 165) + 34) {
          const hasIntact = (cage.segments || []).some((s) => s && s.active && s.hitsLeft > 0);
          if (hasIntact) return true;
        }
      }
      return false;
    }

    spawnJarvanCage(architect, targetX = null, targetY = null) {
      if (!architect || architect.hp <= 0) return null;
      if (!Array.isArray(this.activeCages)) this.activeCages = [];
      // Layer 1: Max 1 active cage globally + global cooldown 9.0s
      if (this.activeCages.length > 0 || (this.cageGlobalCd || 0) > 0) return null;

      const beh = architect.behavior || {};
      const globalCd = beh.cageCooldownSec || 9.0;
      const telegraphSec = beh.cageTelegraphSec || 0.95;
      const durationSec = beh.cageDurationSec || 4.5;
      const radius = beh.cageRadius || 165;
      const exitArcDeg = beh.exitArcDeg || 75;
      const exitArcRad = (exitArcDeg * Math.PI) / 180;

      // Layer 2: Clamp center >= 200px away from ARENA_BOX edges and >= 200px away from hard obstacles
      let cx = clamp(Number.isFinite(targetX) ? targetX : this.hero.x, ARENA_BOX.minX + 200, ARENA_BOX.maxX - 200);
      let cy = clamp(Number.isFinite(targetY) ? targetY : this.hero.y, ARENA_BOX.minY + 200, ARENA_BOX.maxY - 200);
      const obstacles = (this.arenaProps || []).filter((p) => p && p.active && p.isObstacle);
      for (let pass = 0; pass < 3; pass++) {
        let moved = false;
        for (const obs of obstacles) {
          const dx = cx - obs.x;
          const dy = cy - obs.y;
          const d = Math.hypot(dx, dy);
          if (d < 200) {
            const nx = d > 0.01 ? dx / d : 1;
            const ny = d > 0.01 ? dy / d : 0;
            cx = clamp(obs.x + nx * 204, ARENA_BOX.minX + 200, ARENA_BOX.maxX - 200);
            cy = clamp(obs.y + ny * 204, ARENA_BOX.minY + 200, ARENA_BOX.maxY - 200);
            moved = true;
          }
        }
        if (!moved) break;
      }

      // Layer 3: Always-open 75° exit gate (~200px wide), oriented toward clearest open direction
      let exitAngle = Math.atan2(HERO_START_Y - cy, HERO_START_X - cx);
      if (Math.hypot(this.hero.moveDirX || 0, this.hero.moveDirY || 0) > 0.1) {
        exitAngle = Math.atan2(this.hero.moveDirY, this.hero.moveDirX);
      }
      const segCount = 9;
      const startAng = exitAngle + exitArcRad * 0.5;
      const wallSpan = Math.PI * 2 - exitArcRad;
      const segments = [];
      for (let i = 0; i < segCount; i++) {
        const frac = (i + 0.5) / segCount;
        const ang = startAng + frac * wallSpan;
        segments.push({
          id: this.nextId++,
          isCageSegment: true,
          cageId: null,
          x: cx + Math.cos(ang) * radius,
          y: cy + Math.sin(ang) * radius,
          angle: ang,
          radius: 28,
          size: 56,
          hitsLeft: 3,
          maxHits: 3,
          hp: 3,
          maxHp: 3,
          hitFlash: 0,
          active: true
        });
      }

      const biomeId = this.getBiome()?.id || "throne_of_bones";
      const cage = {
        id: this.nextId++,
        ownerId: architect.id,
        ownerKey: architect.key,
        spriteKey: architect.key,
        biomeId,
        theme: beh.cageTheme || "bone",
        color: beh.cageColor || "#c084fc",
        x: cx,
        y: cy,
        radius,
        exitAngle,
        exitArcDeg,
        exitArcRad,
        blocksProjectiles: beh.blocksProjectiles !== false,
        shatterAoeElement: beh.shatterAoeElement || null,
        shatterAoeRadius: beh.shatterAoeRadius || 135,
        shatterAoeDmg: Math.max(10, Math.round((architect.dmg || 16) * (beh.shatterAoeDmgMul || 1.25))),
        phase: "telegraph",
        telegraphTimer: telegraphSec,
        telegraphMax: telegraphSec,
        activeTimer: durationSec,
        activeMax: durationSec,
        segments
      };
      for (const seg of segments) seg.cageId = cage.id;

      this.activeCages.push(cage);
      this.cageGlobalCd = globalCd;
      this.playSound("cage_warn");
      this.addFloatingText(cx, cy - 82, "⛓️ KLATKA — UCIEKAJ PRZEZ BRAMĘ!", cage.color, 21, 1.35);
      return cage;
    }

    damageCageSegment(seg, hits = 1, st = null) {
      if (!seg || !seg.active || seg.hitsLeft <= 0) return false;
      seg.hitsLeft = Math.max(0, seg.hitsLeft - Math.max(1, hits));
      seg.hp = seg.hitsLeft;
      seg.hitFlash = 0.16;
      const cage = (this.activeCages || []).find((c) => c.id === seg.cageId) || null;
      const col = cage?.color || "#cbd5e1";
      this.spawnBurst(seg.x, seg.y - 20, col, 6);
      if (seg.hitsLeft <= 0) {
        seg.active = false;
        this.playSound("cage_shatter");
        this.spawnBurst(seg.x, seg.y - 20, col, 14);
        this.particles.push({ kind: "ring", x: seg.x, y: seg.y - 12, radius: 10, maxRadius: 72, color: col, life: 0.30, maxLife: 0.30 });
        if (cage && cage.shatterAoeElement && (cage.shatterAoeDmg || 0) > 0) {
          const heroSt = st || this.getHeroStats();
          const aoeRad = cage.shatterAoeRadius || 135;
          const aoeDmg = Math.max(cage.shatterAoeDmg, Math.round(Math.max(heroSt.attackDmg, heroSt.spellPower) * 0.95));
          const isShock = cage.shatterAoeElement === "lightning";
          this.spawnVfxSprite(isShock ? "lightning_burst" : "fire_wave", seg.x, seg.y - 16, { radius: aoeRad, life: 0.44 });
          for (const e of [...this.enemies]) {
            if (dist(seg.x, seg.y, e.x, e.y) <= aoeRad) {
              this.damageEnemy(e, aoeDmg, {
                element: cage.shatterAoeElement,
                applyBurn: cage.shatterAoeElement === "fire",
                applyShock: isShock,
                allowCrit: false,
                source: "cage_shatter_aoe"
              }, heroSt);
            }
          }
        }
        return true;
      }
      return false;
    }

    damageCageSegmentsInArea(cx, cy, radius, hits = 1, st = null) {
      if (!Array.isArray(this.activeCages) || this.activeCages.length === 0) return 0;
      let broken = 0;
      for (const cage of [...this.activeCages]) {
        if (!cage || cage.phase !== "active") continue;
        for (const seg of (cage.segments || [])) {
          if (seg && seg.active && seg.hitsLeft > 0 && dist(cx, cy, seg.x, seg.y) <= radius + (seg.radius || 28)) {
            if (this.damageCageSegment(seg, hits, st)) broken++;
          }
        }
        const anyIntact = (cage.segments || []).some((s) => s && s.active && s.hitsLeft > 0);
        if (!anyIntact) this.shatterCage(cage, st, true);
      }
      return broken;
    }

    shatterCage(cage, st = null, playSfx = true) {
      if (!cage) return;
      const idx = this.activeCages.indexOf(cage);
      if (idx !== -1) this.activeCages.splice(idx, 1);
      for (const seg of (cage.segments || [])) {
        if (seg && seg.active) {
          seg.active = false;
          seg.hitsLeft = 0;
          seg.hp = 0;
          this.spawnBurst(seg.x, seg.y - 18, cage.color || "#cbd5e1", 5);
        }
      }
      if (playSfx) this.playSound("cage_shatter");
    }

    updateCages(dt, st) {
      if (this.cageGlobalCd > 0) this.cageGlobalCd = Math.max(0, this.cageGlobalCd - dt);
      if (!Array.isArray(this.activeCages) || this.activeCages.length === 0) return;

      for (let i = this.activeCages.length - 1; i >= 0; i--) {
        const cage = this.activeCages[i];
        if (!cage) { this.activeCages.splice(i, 1); continue; }
        if (cage.phase === "telegraph") {
          cage.telegraphTimer -= dt;
          if (cage.telegraphTimer <= 0) {
            cage.phase = "active";
            this.triggerShake(0.16, 4);
            this.playSound("cage_warn");
            // Gently push hero inside or outside any segment circumference so hero never embeds inside a segment
            const safeH = this.resolveObstacleCollision(this.hero.x, this.hero.y, 22);
            this.hero.x = safeH.x;
            this.hero.y = safeH.y;
          }
        } else {
          cage.activeTimer -= dt;
          for (const seg of (cage.segments || [])) {
            if (seg.hitFlash > 0) seg.hitFlash = Math.max(0, seg.hitFlash - dt);
          }
          const anyIntact = (cage.segments || []).some((s) => s && s.active && s.hitsLeft > 0);
          if (!anyIntact || cage.activeTimer <= 0) {
            this.shatterCage(cage, st, true);
          }
        }
      }
    }

    updateEnemyLasers(dt, st) {
      if (!Array.isArray(this.enemyLasers) || this.enemyLasers.length === 0) return;
      for (let i = this.enemyLasers.length - 1; i >= 0; i--) {
        const lz = this.enemyLasers[i];
        lz.age = (lz.age || 0) + dt;
        lz.life -= dt;
        if (lz.life <= 0 || (lz.anchorToSource && (!lz.sourceEnemy || lz.sourceEnemy.hp <= 0))) {
          this.enemyLasers.splice(i, 1);
          continue;
        }
        if (lz.anchorToSource && lz.sourceEnemy) {
          lz.x = lz.sourceEnemy.x;
          lz.y = lz.sourceEnemy.y + (lz.anchorOffsetY !== undefined ? lz.anchorOffsetY : -68);
          lz.x1 = lz.x;
          lz.y1 = lz.y;
        } else {
          if (lz.x1 === undefined) lz.x1 = lz.x;
          if (lz.y1 === undefined) lz.y1 = lz.y;
        }
        const prog = clamp(lz.age / Math.max(0.05, lz.maxLife), 0, 1);
        const curAngle = lz.startAngle + (lz.endAngle - lz.startAngle) * prog;
        lz.angle = curAngle;
        const range = lz.range || 560;
        const rawX2 = lz.x1 + Math.cos(curAngle) * range;
        const rawY2 = lz.y1 + Math.sin(curAngle) * range;
        const hitObs = this._segmentIntersectsObstacle(lz.x1, lz.y1, rawX2, rawY2, 4);
        const hitCage = !hitObs ? this.raycastCageSegments(lz.x1, lz.y1, rawX2, rawY2, 4) : null;
        const hit = hitObs || hitCage;
        lz.x2 = hit ? hit.x : rawX2;
        lz.y2 = hit ? hit.y : rawY2;
        lz.blocked = Boolean(hit);
        if (hit && hit.obstacle) hit.obstacle.hitFlash = 0.10;

        if (!lz.hitHero) {
          const dHero = this._pointToSegDist(this.hero.x, this.hero.y - 36, lz.x1, lz.y1, lz.x2, lz.y2);
          if (dHero <= (lz.width || 22)) {
            lz.hitHero = true;
            const elem = lz.element || "lightning";
            const dealt = this.damageHero(lz.dmg || 16, elem, true, false, lz.sourceEnemy || null);
            if (this.state !== "running" && this.state !== "altar") return;
            if (dealt > 0) {
              if (elem === "fire" || lz.statusOnHit === "burn") {
                this.hero.burnTimer = Math.max(this.hero.burnTimer || 0, 3.0);
                this.hero.burnDps = Math.max(this.hero.burnDps || 0, Math.max(3, Math.round((lz.dmg || 16) * 0.2)));
              } else {
                this.hero.shockTimer = Math.max(this.hero.shockTimer || 0, 2.8);
              }
            }
          }
        }
      }
    }

    updateArenaProps(dt, st) {
      for (let i = this.arenaProps.length - 1; i >= 0; i--) {
        const p = this.arenaProps[i];
        if (!p.active) { this.arenaProps.splice(i, 1); continue; }
        if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
        if (p.kind === "crystal" && dist(this.hero.x, this.hero.y, p.x, p.y) <= 52) {
          p.active = false;
          this.hero.hasteCrystalBuff = 5.0;
          this.playSound("obelisk_zap");
          this.particles.push({ kind: "ring", x: p.x, y: p.y - 14, radius: 14, maxRadius: 110, color: "#22d3ee", life: 0.36, maxLife: 0.36 });
          this.spawnBurst(p.x, p.y - 20, "#67e8f9", 14);
          this.addFloatingText(this.hero.x, this.hero.y - 115, "💎 KRYSZTAŁ PĘDU (+28% RUCH, -20% CD)!", "#22d3ee", 19, 1.6);
          this.arenaProps.splice(i, 1);
        }
      }
    }

    updateAftershocks(dt, st) {
      for (let i = this.aftershocks.length - 1; i >= 0; i--) {
        const a = this.aftershocks[i];
        a.timer -= dt;
        if (a.timer <= 0) {
          this.aftershocks.splice(i, 1);
          if (a.vfxKey) {
            this.spawnVfxSprite(a.vfxKey, a.x, a.y - 24, { radius: a.radius * 1.16, life: 0.72 });
          } else {
            this.particles.push({ kind: "hammer_slam", x: a.x, y: a.y, radius: 18, maxRadius: a.radius, color: a.color || "#fbbf24", life: 0.32, maxLife: 0.32 });
          }
          this.spawnBurst(a.x, a.y - 12, a.color || "#fbbf24", 12);
          this.triggerShake(0.14, 4);
          this.playSound(a.sfx || "warhammer");
          const hitOpts = a.opts || { element: "physical", source: "warhammer_aftershock", applySunder: 1 };
          for (const e of [...this.enemies]) {
            if (dist(a.x, a.y, e.x, e.y) <= a.radius) {
              this.damageEnemy(e, a.dmg, hitOpts, st);
            }
          }
          this.damageTotemsInArea(a.x, a.y, a.radius, a.dmg);
        }
      }
    }

    // --- v0.5.0 Runic Spawn Rifts (65% of packs spawn near camera view with 0.8s telegraph!) ---
    spawnRunicRift(x, y, entries, color = "#a855f7") {
      this.spawnRifts.push({
        x: clamp(x, ARENA_BOX.minX + 60, ARENA_BOX.maxX - 60),
        y: clamp(y, ARENA_BOX.minY + 45, ARENA_BOX.maxY - 45),
        entries,
        color,
        elapsed: 0,
        duration: 0.80
      });
    }

    updateSpawnRifts(dt) {
      for (let i = this.spawnRifts.length - 1; i >= 0; i--) {
        const r = this.spawnRifts[i];
        r.elapsed += dt;
        if (r.elapsed >= r.duration) {
          this.spawnRifts.splice(i, 1);
          this.particles.push({ kind: "ring", x: r.x, y: r.y, radius: 14, maxRadius: 72, color: r.color, life: 0.32, maxLife: 0.32 });
          this.spawnBurst(r.x, r.y - 16, r.color, 10);
          for (const ent of r.entries) {
            const ox = clamp(r.x + (this.rng() - 0.5) * 68, ARENA_BOX.minX + 20, ARENA_BOX.maxX - 20);
            const oy = clamp(r.y + (this.rng() - 0.5) * 44, ARENA_BOX.minY + 15, ARENA_BOX.maxY - 15);
            const safe = this.resolveObstacleCollision(ox, oy, 26);
            this.spawnEnemy(ent.archKey, ent.rarity || "normal", safe.x, safe.y, ent.extra || {});
          }
        }
      }
    }

    // --- v0.5.0 / v0.7.0 14 Map Mods Active Runtime (2-2.5x Scale + Obstacle Raycast!) ---
    updateMapModHazards(dt, st) {
      const ms = this.mapModState;
      if (!ms) return;

      // Update lingering meteor craters
      if (Array.isArray(ms.craters) && ms.craters.length > 0) {
        for (let i = ms.craters.length - 1; i >= 0; i--) {
          ms.craters[i].life -= dt;
          if (ms.craters[i].life <= 0) ms.craters.splice(i, 1);
        }
      }

      // 1. Meteor Shower (155px radius, falling comet + smoldering crater, friendly-fire & burns mobs!)
      if (this.hasMapMod("meteor_shower")) {
        ms.meteorTimer -= dt;
        if (ms.meteorTimer <= 0) {
          ms.meteorTimer = 5.0;
          const baseDmg = Math.round(this.hero.maxHp * 0.22);
          for (let k = 0; k < 3; k++) {
            const mx = clamp(this.hero.x + (this.rng() - 0.5) * 540, ARENA_BOX.minX + 80, ARENA_BOX.maxX - 80);
            const my = clamp(this.hero.y + (this.rng() - 0.5) * 320, ARENA_BOX.minY + 60, ARENA_BOX.maxY - 60);
            this.hazardZones.push({
              x: mx, y: my, radius: 155, charge: 0, duration: 1.35,
              dmg: baseDmg, friendlyDmg: Math.round(Math.max(st.attackDmg, st.spellPower) * 1.65),
              applyBurnFriendly: true,
              cometDrop: true,
              leaveCrater: true,
              vfxKey: "meteor_drop",
              label: "☄️ METEOR", color: "#fb923c", playBoom: true
            });
          }
        }
      }

      // 2. Frost Gale (periodic side wind pushing hero & mobs + light chill, obstacle-safe!)
      if (this.hasMapMod("frost_gale")) {
        if (ms.galeActive > 0) {
          ms.galeActive -= dt;
          const push = ms.galeDir * 145 * dt;
          if (!this.hasBreakthrough("juggernaut_oath")) {
            const hSafe = this.resolveObstacleCollision(
              clamp(this.hero.x + push * 0.65, FLOOR_MIN_X, FLOOR_MAX_X),
              this.hero.y,
              22
            );
            this.hero.x = hSafe.x;
            this.hero.y = hSafe.y;
          }
          for (const e of this.enemies) {
            if (e.enteredArena && e.rarity !== "boss") {
              const eSafe = this.resolveObstacleCollision(
                clamp(e.x + push * 1.15, ARENA_BOX.minX, ARENA_BOX.maxX),
                e.y,
                clamp((e.size || 110) * 0.22, 18, 34)
              );
              e.x = eSafe.x;
              e.y = eSafe.y;
              e.chillTimer = Math.max(e.chillTimer || 0, 0.8);
            }
          }
        } else {
          ms.galeTimer -= dt;
          if (ms.galeTimer <= 0) {
            ms.galeTimer = 6.0;
            ms.galeActive = 2.6;
            ms.galeDir = this.rng() < 0.5 ? 1 : -1;
            const bp = this.getBannerPos();
            this.addFloatingText(bp.x, bp.y, ms.galeDir > 0 ? "❄️ LODOWA WICHURA →" : "❄️ ← LODOWA WICHURA", "#67e8f9", 24, 1.5);
          }
        }
      }

      // 3. Acid Fissures (150px radius, vertical acid geyser burst + bubbling pool)
      if (this.hasMapMod("acid_fissures")) {
        ms.acidTimer -= dt;
        if (ms.acidTimer <= 0) {
          ms.acidTimer = 7.0;
          for (let k = 0; k < 3; k++) {
            const ax = clamp(this.hero.x + (this.rng() - 0.5) * 580, ARENA_BOX.minX + 90, ARENA_BOX.maxX - 90);
            const ay = clamp(this.hero.y + (this.rng() - 0.5) * 340, ARENA_BOX.minY + 70, ARENA_BOX.maxY - 70);
            this.hazardZones.push({
              x: ax, y: ay, radius: 150, charge: 0, duration: 1.1,
              dmg: Math.round(this.hero.maxHp * 0.14),
              spawnAcidPool: true,
              isAcidGeyser: true,
              vfxKey: "acid_fissure",
              label: "☣️ KWAS", color: "#4ade80"
            });
          }
        }
      }

      // 4. Solar Pylons (1150px reach rotating solar beams clipped at hard obstacles!)
      if (this.hasMapMod("solar_pylons")) {
        ms.pylonAngle = (ms.pylonAngle || 0) + 0.48 * dt;
        ms.pylonHitCd = Math.max(0, (ms.pylonHitCd || 0) - dt);
        const cx = WORLD_W * 0.5;
        const cy = (ARENA_BOX.minY + ARENA_BOX.maxY) * 0.5;
        const reach = 1150;
        const beams = [];
        for (let b = 0; b < 2; b++) {
          const ang = ms.pylonAngle + b * Math.PI;
          const rawX2 = cx + Math.cos(ang) * reach;
          const rawY2 = cy + Math.sin(ang) * reach;
          const hit = this.raycastObstacles(cx, cy, rawX2, rawY2, 6);
          const x2 = hit ? hit.x : rawX2;
          const y2 = hit ? hit.y : rawY2;
          beams.push({ x1: cx, y1: cy, x2, y2, blocked: Boolean(hit) });
        }
        ms.pylonBeams = beams;
        const dCenter = dist(this.hero.x, this.hero.y, cx, cy);
        if (dCenter > 75 && dCenter <= reach && ms.pylonHitCd <= 0) {
          for (const beam of beams) {
            if (this._pointToSegDist(this.hero.x, this.hero.y - 24, beam.x1, beam.y1, beam.x2, beam.y2) <= 26) {
              ms.pylonHitCd = 0.45;
              this.damageHero(Math.max(4, Math.round(this.hero.maxHp * 0.08)), "fire", true, false);
              if (this.state !== "running" && this.state !== "altar") return;
              break;
            }
          }
        }
      } else {
        ms.pylonBeams = [];
      }

      // 5. Blood Eclipse (standing in torchlight grants +20% Crit!)
      if (this.hasMapMod("blood_eclipse")) {
        let lit = false;
        for (const t of (ms.eclipseTorches || [])) {
          if (dist(this.hero.x, this.hero.y, t.x, t.y) <= t.radius) { lit = true; break; }
        }
        this.hero.inTorchLight = lit;
      } else {
        this.hero.inTorchLight = false;
      }

      // 6. Ancient Caches (walk near chest -> ambush wave + guaranteed Rare+!)
      if (this.hasMapMod("ancient_caches") && Array.isArray(ms.ancientCaches)) {
        for (const c of ms.ancientCaches) {
          if (c.opened) continue;
          if (dist(this.hero.x, this.hero.y, c.x, c.y) <= 68) {
            c.opened = true;
            this.playSound("stash_open");
            this.particles.push({ kind: "ring", x: c.x, y: c.y, radius: 14, maxRadius: 120, color: "#facc15", life: 0.4, maxLife: 0.4 });
            this.addFloatingText(c.x, c.y - 68, "📦 STARA SKRYTKA — ZASADZKA!", "#facc15", 22, 1.8);
            const biome = this.getBiome();
            const ambushPool = biome.mobs.filter((m) => getEnemyDef(m).role !== "commander");
            const ambush = [];
            for (let k = 0; k < 8; k++) ambush.push({ archKey: pick(ambushPool.length ? ambushPool : biome.mobs, this.rng), rarity: k < 2 ? "magic" : "normal" });
            this.spawnRunicRift(c.x, c.y, ambush, "#facc15");
            if (this.rng() < 0.35) this.spawnItemDrop(c.x, c.y, true, false, 4, null, false, true);
            const cacheMLvl = this.getMapMonsterLevel(this.tier, this.difficulty);
            this.spawnGoldDrop(c.x + 25, c.y + 10, Math.round(28 * (1 + (cacheMLvl - 1) * 0.12)));
          }
        }
      }

      // 7. v0.8.0 Lightning Conduits (Burza Przewodników — 3 sky-lightning zones that also shock & damage mobs!)
      if (this.hasMapMod("lightning_conduits")) {
        ms.lightningTimer = (ms.lightningTimer !== undefined ? ms.lightningTimer : 3.8) - dt;
        if (ms.lightningTimer <= 0) {
          ms.lightningTimer = 5.5;
          const baseDmg = Math.round(this.hero.maxHp * 0.21);
          const friendlyDmg = Math.round(Math.max(st.attackDmg, st.spellPower) * 1.80);
          for (let k = 0; k < 3; k++) {
            const lx = clamp(this.hero.x + (this.rng() - 0.5) * 560, ARENA_BOX.minX + 85, ARENA_BOX.maxX - 85);
            const ly = clamp(this.hero.y + (this.rng() - 0.5) * 320, ARENA_BOX.minY + 65, ARENA_BOX.maxY - 65);
            this.hazardZones.push({
              x: lx, y: ly, radius: 115, charge: 0, duration: 1.2,
              dmg: baseDmg, friendlyDmg,
              applyShockFriendly: true,
              isLightningStrike: true,
              vfxKey: "lightning_burst",
              label: "⚡ PIORUN", color: "#38bdf8", playBoom: true
            });
          }
        }
      }

      // 8. v0.8.0 Gravity Wells (Wir Grawitacji — 2 pulsing arcane singularities pulling hero & mobs inward!)
      if (this.hasMapMod("gravity_wells")) {
        if (!Array.isArray(ms.gravityWells)) ms.gravityWells = [];
        ms.gravityTimer = (ms.gravityTimer !== undefined ? ms.gravityTimer : 6.2) - dt;
        if (ms.gravityTimer <= 0) {
          ms.gravityTimer = 8.0;
          for (let k = 0; k < 2; k++) {
            const gx = clamp(this.hero.x + (this.rng() - 0.5) * 620, ARENA_BOX.minX + 120, ARENA_BOX.maxX - 120);
            const gy = clamp(this.hero.y + (this.rng() - 0.5) * 320, ARENA_BOX.minY + 85, ARENA_BOX.maxY - 85);
            const safe = this.resolveObstacleCollision(gx, gy, 42);
            ms.gravityWells.push({
              x: safe.x, y: safe.y, radius: 230, pull: 175, life: 3.5, maxLife: 3.5
            });
          }
          const bp = this.getBannerPos();
          this.addFloatingText(bp.x, bp.y, "🌀 WIRY GRAWITACJI!", "#c084fc", 24, 1.5);
        }
        for (let i = ms.gravityWells.length - 1; i >= 0; i--) {
          const w = ms.gravityWells[i];
          w.life -= dt;
          if (w.life <= 0) {
            ms.gravityWells.splice(i, 1);
            continue;
          }
          // Pull hero cleanly through obstacle collision (unless Juggernaut Oath)
          if (!this.hasBreakthrough("juggernaut_oath")) {
            const hdx = w.x - this.hero.x;
            const hdy = w.y - this.hero.y;
            const hd = Math.hypot(hdx, hdy);
            if (hd > 18 && hd <= w.radius) {
              const strength = (1 - hd / w.radius) * 0.55 + 0.45;
              const pullStep = w.pull * 0.72 * strength * dt;
              const hSafe = this.resolveObstacleCollision(
                clamp(this.hero.x + (hdx / hd) * pullStep, FLOOR_MIN_X, FLOOR_MAX_X),
                clamp(this.hero.y + (hdy / hd) * pullStep * 0.85, FLOOR_MIN_Y, FLOOR_MAX_Y),
                22
              );
              this.hero.x = hSafe.x;
              this.hero.y = hSafe.y;
            }
          }
          // Pull non-boss mobs inward too (tactical AoE grouping!)
          for (const e of this.enemies) {
            if (!e.enteredArena || e.rarity === "boss" || e.isDummy) continue;
            const edx = w.x - e.x;
            const edy = w.y - e.y;
            const ed = Math.hypot(edx, edy);
            if (ed > 22 && ed <= w.radius) {
              const strength = (1 - ed / w.radius) * 0.6 + 0.4;
              const eStep = w.pull * 1.05 * strength * dt;
              const eSafe = this.resolveObstacleCollision(
                clamp(e.x + (edx / ed) * eStep, ARENA_BOX.minX, ARENA_BOX.maxX),
                clamp(e.y + (edy / ed) * eStep * 0.85, ARENA_BOX.minY, ARENA_BOX.maxY),
                clamp((e.size || 110) * 0.22, 18, 34)
              );
              e.x = eSafe.x;
              e.y = eSafe.y;
            }
          }
        }
      } else if (Array.isArray(ms.gravityWells) && ms.gravityWells.length > 0) {
        ms.gravityWells = [];
      }
    }

    pickTarget() {
      const hasActiveCage = this.isHeroInsideActiveCage();
      if (this.enemies.length === 0 && this.totems.length === 0 && !hasActiveCage) return null;
      if (this.hero.focusEnemyId) {
        const f = this.enemies.find((e) => e.id === this.hero.focusEnemyId) || this.totems.find((t) => t.id === this.hero.focusEnemyId);
        if (f) return f;
        this.hero.focusEnemyId = null;
      }
      if (hasActiveCage) {
        let bestSeg = null;
        let bestSegD = Infinity;
        for (const cage of this.activeCages) {
          if (!cage || cage.phase !== "active") continue;
          for (const seg of (cage.segments || [])) {
            if (!seg || !seg.active || seg.hitsLeft <= 0) continue;
            const d = dist(this.hero.x, this.hero.y, seg.x, seg.y);
            if (d < bestSegD) { bestSegD = d; bestSeg = seg; }
          }
        }
        if (bestSeg) return bestSeg;
      }
      let best = null, bestD = Infinity;
      for (const e of this.enemies) {
        const d = dist(this.hero.x, this.hero.y, e.x, e.y);
        if (d < bestD) { bestD = d; best = e; }
      }
      for (const t of this.totems) {
        const d = dist(this.hero.x, this.hero.y, t.x, t.y) * 0.88; // Slight priority to smash Totems!
        if (d < bestD) { bestD = d; best = t; }
      }
      return best;
    }

    damageTotemsInArea(cx, cy, radius, dmg) {
      for (let i = this.totems.length - 1; i >= 0; i--) {
        const tm = this.totems[i];
        if (dist(cx, cy, tm.x, tm.y) <= radius + 24) {
          this.damageTotem(tm, dmg);
        }
      }
    }

    damageTotem(totem, dmg) {
      if (!totem || totem.hp <= 0) return false;
      totem.hp = Math.max(0, totem.hp - Math.max(1, Math.round(dmg)));
      totem.hitFlash = 0.14;
      this.spawnBurst(totem.x, totem.y - 34, totem.color || "#2dd4bf", 5);
      this.addFloatingText(totem.x, totem.y - 68, `${Math.round(dmg)}`, "#99f6e4", 15, 0.65);
      if (totem.hp <= 0) {
        const idx = this.totems.indexOf(totem);
        if (idx !== -1) this.totems.splice(idx, 1);
        this.particles.push({ kind: "ring", x: totem.x, y: totem.y - 20, radius: 12, maxRadius: 88, color: totem.color || "#2dd4bf", life: 0.3, maxLife: 0.3 });
        this.spawnBurst(totem.x, totem.y - 30, totem.color || "#2dd4bf", 14);
        this.addFloatingText(totem.x, totem.y - 82, "💥 TOTEM ZNISZCZONY!", "#2dd4bf", 18, 1.3);
        this.playSound("shatter");
        this.spawnGoldDrop(totem.x, totem.y, Math.max(8, Math.round(14 * (1 + (this.tier - 1) * 0.3))));
        return true;
      }
      return false;
    }

    performBasicAttack(primary, st) {
      if (primary && primary.isDummy) this.dummyCombatTimer = 3.0;
      this.hero.attackCount++;
      const isHeavy = this.hero.attackCount % 3 === 0;
      const wClass = st.weaponClass || "sword";
      const hasRicochet = this.hasTrait("ricochet_barrage");
      const bounces = hasRicochet ? 2 : 0;
      const activeEnchant = (this.hero.spellEnchant && this.hero.spellEnchant.timer > 0) ? this.hero.spellEnchant : null;
      let anyCrit = false;

      if (wClass === "staff") {
        this.setHeroAnim("cast_arcane", 0.34);
        this.playSound("staff");
        const extraBounces = this.hasBreakthrough("staff_prismatic_split") ? 2 : 0;
        const projCfg = {
          speed: 560,
          dmg: Math.round(st.spellPower * (isHeavy ? 1.54 : 1.14)),
          color: isHeavy ? "#fde047" : "#a78bfa",
          radius: isHeavy ? 14 : 10,
          element: "arcane",
          aoeRadius: (isHeavy ? 124 : 80) * st.aoeMult,
          applyShock: false,
          bounces: bounces + 1 + extraBounces,
          isBasic: true
        };
        this.spawnHeroProjectile(primary, projCfg);
        if (this.hasBreakthrough("staff_prismatic_split") && this.rng() < 0.24) {
          this.spawnHeroProjectile(primary, { ...projCfg, dmg: Math.round(projCfg.dmg * 0.72), color: "#38bdf8" });
        }
      } else if (wClass === "bow") {
        this.setHeroAnim("attack_bow", 0.30);
        this.playSound("bow");
        const baseAng = Math.atan2((primary.y - 36) - (this.hero.y - 46), primary.x - this.hero.x);
        // Bow Class Passive (windrunner_volley): every 4th shot fires a 5-arrow piercing fan (+2 with Frost Rain breakthrough)!
        const isVolley = this.hero.attackCount % 4 === 0;
        const frostRain = this.hasBreakthrough("bow_frost_rain");
        const arrowCount = isVolley ? (frostRain ? 7 : 5) : 1;
        const dmgPerArrow = Math.round(st.attackDmg * (isVolley ? 0.92 : 1.08));
        const bonusPierce = this.hasBreakthrough("bow_ricochet_wind") ? 2 : 0;
        const isBoneSpikeShot = (this.equipment.weapon?.uniqueId === "skeletal_sovereign_bow") && (this.hero.attackCount % 3 === 0);
        for (let i = 0; i < arrowCount; i++) {
          const spread = arrowCount === 1 ? 0 : ((i / (arrowCount - 1)) - 0.5) * (frostRain ? 0.54 : 0.44);
          this.spawnHeroProjectile(primary, {
            angle: baseAng + spread,
            speed: 750,
            dmg: dmgPerArrow,
            color: frostRain && isVolley ? "#67e8f9" : isVolley ? "#bef264" : "#a3e635",
            radius: 10,
            element: frostRain && isVolley ? "cold" : "physical",
            pierce: true,
            maxHits: (isVolley ? 5 : 4) + bonusPierce,
            bounces,
            sprite: "img/projectiles/arrow01.png",
            applyChill: Boolean(frostRain && isVolley),
            applyBleed: Boolean(isBoneSpikeShot),
            boneSpikeOnHit: isBoneSpikeShot,
            isBasic: true
          });
        }
      } else if (wClass === "daggers") {
        this.setHeroAnim("attack_daggers", 0.26);
        this.playSound("daggers");
        const stabRange = isHeavy ? 188 : 172;
        this.particles.push({
          kind: "dagger_x",
          x: this.hero.x + this.hero.facing * 54,
          y: this.hero.y - 40,
          facing: this.hero.facing,
          radius: isHeavy ? 84 : 70,
          color: activeEnchant ? activeEnchant.color : (isHeavy ? "#fda4af" : "#f43f5e"),
          enchantColor: activeEnchant ? activeEnchant.color : null,
          enchantAccent: activeEnchant ? activeEnchant.accent : null,
          life: 0.20,
          maxLife: 0.20
        });

        const phantomCrit = this.hasBreakthrough("daggers_phantom_bleed") && (this.hero.shadowStepBuff || 0) > 0;
        let hitTargets = 0;
        for (const e of [...this.enemies]) {
          const dx = (e.x - this.hero.x) * this.hero.facing;
          const dy = Math.abs(e.y - this.hero.y);
          if (dx >= -50 && dx <= stabRange && dy <= 108 && hitTargets < 9) {
            hitTargets++;
            for (let s = 0; s < 2; s++) {
              if (e.hp <= 0) break;
              const res = this.damageEnemy(e, Math.round(st.attackDmg * (isHeavy ? 0.66 : 0.56)), {
                element: "physical",
                source: "basic",
                isBasic: true,
                forceCrit: phantomCrit,
                applyBleed: Boolean(phantomCrit)
              }, st);
              if (phantomCrit && e.hp > 0) {
                e.bleedStacks = Math.min(3, (e.bleedStacks || 0) + 1);
                e.bleedTimer = Math.max(e.bleedTimer || 0, 4.0);
              }
              if (res.crit) {
                anyCrit = true;
                this.addHeroFrenzy(1, 4.2);
              }
            }
            e.vx += this.hero.facing * 24;
          }
        }
        this.damageTotemsInArea(this.hero.x + this.hero.facing * 65, this.hero.y, stabRange * 0.75, st.attackDmg * 1.15);
        this._checkMeleeBarrels(this.hero.x + this.hero.facing * 65, this.hero.y, stabRange * 0.78, st);
      } else if (wClass === "warhammer") {
        this.setHeroAnim("attack_warhammer", 0.42);
        this.playSound("warhammer");
        // Warhammer Class Passive (juggernaut_momentum): moving 220px charges seismic slam!
        const isMomentum = (this.hero.moveChargeDist || 0) >= 220;
        const isUniqueCharged = (this.equipment.weapon?.uniqueId === "ignis_worldbreaker_hammer" && isMomentum);
        if (isMomentum) this.hero.moveChargeDist = 0;
        const aftershockCard = this.hasBreakthrough("warhammer_seismic_aftershock");
        const thunderCard = this.hasBreakthrough("warhammer_thunder_crush");
        const slamRadius = Math.round(((isUniqueCharged ? 195 : isMomentum ? 174 : isHeavy ? 156 : 134)) * st.aoeMult * (aftershockCard ? 1.30 : 1.0));
        const slamX = clamp(this.hero.x + this.hero.facing * 82, ARENA_BOX.minX + 12, ARENA_BOX.maxX - 12);
        const slamY = this.hero.y - 10;

        this.particles.push({
          kind: "hammer_slam",
          x: slamX,
          y: slamY,
          radius: 18,
          maxRadius: slamRadius,
          color: thunderCard && isHeavy ? "#fde047" : isMomentum ? "#f97316" : isHeavy ? "#fde047" : "#f59e0b",
          enchantColor: activeEnchant ? activeEnchant.color : null,
          enchantAccent: activeEnchant ? activeEnchant.accent : null,
          enchantElement: activeEnchant ? activeEnchant.element : null,
          life: 0.34,
          maxLife: 0.34
        });
        this.spawnBurst(slamX, slamY, activeEnchant ? activeEnchant.color : (isMomentum ? "#f97316" : "#f59e0b"), isMomentum ? 15 : isHeavy ? 11 : 7);
        this.triggerShake(isMomentum ? 0.20 : isHeavy ? 0.15 : 0.10, isMomentum ? 6 : isHeavy ? 5 : 3);
        if (isMomentum || isHeavy) this.hitstopTimer = Math.max(this.hitstopTimer || 0, 0.032);
        if (isMomentum) this.addFloatingText(slamX, slamY - 82, "⚡ FURIA MŁOTA!", "#fb923c", 18, 0.9);

        let hits = 0;
        const dmgMult = isUniqueCharged ? 2.0 : isMomentum ? 1.75 : isHeavy ? 1.55 : 1.32;
        for (const e of [...this.enemies]) {
          if (dist(slamX, slamY, e.x, e.y) <= slamRadius && hits < 15) {
            hits++;
            const res = this.damageEnemy(e, Math.round(st.attackDmg * dmgMult), {
              element: thunderCard ? "lightning" : "physical",
              source: "basic",
              isBasic: true,
              isHammer: true,
              applyShock: Boolean(thunderCard && (isHeavy || isMomentum)),
              applySunder: isUniqueCharged ? 3 : isMomentum ? 2 : (isHeavy ? 1 : 0),
              applyStun: isUniqueCharged ? 1.25 : isMomentum ? 1.15 : (isHeavy ? 0.95 : 0)
            }, st);
            const pushDir = e.x >= this.hero.x ? 1 : -1;
            e.vx += pushDir * (isMomentum ? 165 : isHeavy ? 135 : 95);
            if (res.crit) anyCrit = true;
          }
        }
        if (isUniqueCharged) {
          this.aftershocks.push({
            x: slamX,
            y: slamY,
            radius: slamRadius * 0.96,
            dmg: Math.round(st.attackDmg * dmgMult * 0.85),
            timer: 0.42,
            vfxKey: "fire_wave",
            color: "#f97316",
            opts: { element: "fire", applySunder: 3, applyStun: 1.2, source: "warhammer_aftershock" }
          });
        }
        if (aftershockCard && (isHeavy || isMomentum)) {
          this.aftershocks.push({ x: slamX, y: slamY, radius: slamRadius * 0.95, dmg: Math.round(st.attackDmg * dmgMult * 0.85), timer: isUniqueCharged ? 0.72 : 0.45 });
        }
        this.damageTotemsInArea(slamX, slamY, slamRadius, st.attackDmg * dmgMult);
        this._checkMeleeBarrels(slamX, slamY, slamRadius, st);
      } else {
        // Classic Sword: Wide Cleave + Bleed (+ Crimson Arc breakthrough!)
        this.setHeroAnim(isHeavy ? "thrust" : "slash", 0.32);
        this.playSound("sword");
        const crimsonArc = this.hasBreakthrough("sword_crimson_arc");
        const cleaveRange = Math.round((isHeavy ? 225 : 200) * (crimsonArc ? 1.35 : 1.0));
        this.particles.push({
          kind: "slash",
          x: this.hero.x + this.hero.facing * 56,
          y: this.hero.y - 42,
          facing: this.hero.facing,
          radius: Math.round((isHeavy ? 96 : 78) * (crimsonArc ? 1.28 : 1.0)),
          color: crimsonArc ? "#fb7185" : activeEnchant ? activeEnchant.color : isHeavy ? "#fde047" : "#f8fafc",
          enchantColor: activeEnchant ? activeEnchant.color : null,
          enchantAccent: activeEnchant ? activeEnchant.accent : null,
          life: 0.22,
          maxLife: 0.22
        });

        let hits = 0;
        const maxTargets = crimsonArc ? 17 : 14;
        const bleedChance = crimsonArc ? 0.30 : 0;
        const swordDmgMul = isHeavy ? 1.50 : 1.15;
        const backReach = isHeavy ? -125 : -78;
        for (const e of [...this.enemies]) {
          const dx = (e.x - this.hero.x) * this.hero.facing;
          const dy = Math.abs(e.y - this.hero.y);
          if (dx >= backReach && dx <= cleaveRange && dy <= (crimsonArc ? 152 : 134) && hits < maxTargets) {
            hits++;
            const res = this.damageEnemy(e, Math.round(st.attackDmg * swordDmgMul), {
              element: "physical",
              source: "basic",
              isBasic: true,
              applyBleed: this.rng() < bleedChance
            }, st);
            e.vx += this.hero.facing * (isHeavy ? 105 : 55);
            if (res.crit) anyCrit = true;
          }
        }
        this.damageTotemsInArea(this.hero.x + this.hero.facing * 75, this.hero.y, cleaveRange * 0.72, st.attackDmg * swordDmgMul);
        this._checkMeleeBarrels(this.hero.x + this.hero.facing * 75, this.hero.y, cleaveRange * 0.78, st);

        // World Unique: Klinga Tadka z Firmy (tadek_overtime_wave) — every 4th Sword swing!
        if (this.equipment.weapon?.uniqueId === "miecz_tadka_z_firmy" && (this.hero.attackCount % 4 === 0)) {
          const waveTarget = primary || { x: this.hero.x + this.hero.facing * 200, y: this.hero.y };
          const waveAng = Math.atan2((waveTarget.y - 36) - (this.hero.y - 46), waveTarget.x - this.hero.x);
          const waveDmg = Math.max(4, Math.round(st.attackDmg * 1.35));
          this.spawnHeroProjectile(waveTarget, {
            angle: waveAng,
            speed: 640,
            maxDist: 380,
            life: 0.75,
            dmg: waveDmg,
            color: "#fb923c",
            radius: 34,
            element: "fire",
            pierce: true,
            maxHits: 24,
            applyBurn: true,
            isOvertimeWave: true,
            source: "tadek_wave"
          });
          const barrierAdd = Math.round((this.hero.maxHp || st.maxHp) * 0.10);
          this.hero.barrier = Math.min((this.hero.maxHp || st.maxHp) * 0.35, (this.hero.barrier || 0) + barrierAdd);
          this.spawnVfxSprite("fire_wave", this.hero.x + this.hero.facing * 56, this.hero.y - 36, { radius: 135, life: 0.45 });
          this.spawnBurst(this.hero.x + this.hero.facing * 56, this.hero.y - 36, "#fb923c", 10);
          this.addFloatingText(this.hero.x, this.hero.y - 118, "🔥 NADGODZINY! +10% BARIERY", "#fb923c", 17, 1.0);
        }
      }

      // --- v0.5.5 / v0.6.1 Rebalanced Item Powers triggered on Basic Attack ---
      // 1. Salwa Rozszczepienia (volley_plus_2): +2 piercing projectiles in a fan on every basic attack!
      if (this.hasItemPower("volley_plus_2") && primary) {
        const pScale = this.getItemPowerScale("volley_plus_2");
        const baseAng = Math.atan2((primary.y - 36) - (this.hero.y - 46), primary.x - this.hero.x);
        const extraDmg = Math.round(Math.max(st.attackDmg, st.spellPower) * 0.50 * pScale);
        for (const spread of [-0.22, 0.22]) {
          this.spawnHeroProjectile(primary, {
            angle: baseAng + spread,
            speed: 700,
            dmg: extraDmg,
            color: "#38bdf8",
            radius: 10,
            element: wClass === "staff" ? "arcane" : "physical",
            pierce: true,
            maxHits: 4,
            bounces,
            source: "power_volley"
          });
        }
      }

      // 2. Mroźna Nowa (frost_nova_3rd): every 3rd basic attack erupts in a 360° Frost Nova!
      if (this.hasItemPower("frost_nova_3rd") && this.hero.attackCount % 3 === 0) {
        const pScale = this.getItemPowerScale("frost_nova_3rd");
        const rad = Math.round(205 * (st.aoeMult || 1));
        const novaDmg = Math.round(Math.max(st.attackDmg, st.spellPower) * 0.92 * pScale);
        this.spawnVfxSprite("frost_nova", this.hero.x, this.hero.y - 26, { radius: rad * 1.15, life: 0.82 });
        this.spawnBurst(this.hero.x, this.hero.y - 26, "#67e8f9", 14);
        this.triggerShake(0.14, 4);
        this.playSound("shatter");
        this.playSound("death_boom");
        for (const e of [...this.enemies]) {
          if (dist(this.hero.x, this.hero.y, e.x, e.y) <= rad) {
            this.damageEnemy(e, novaDmg, { element: "cold", applyChill: true, source: "power_frost_nova" }, st);
          }
        }
        this.damageTotemsInArea(this.hero.x, this.hero.y, rad, novaDmg);
        this._checkMeleeBarrels(this.hero.x, this.hero.y, rad, st);
      }

      // 3. Taniec Ostrzy (orbiting_blades_proc): every 4th basic attack summons/refreshes 3 orbiting blades (global cap 12)!
      if (this.hasItemPower("orbiting_blades_proc") && this.hero.attackCount % 4 === 0) {
        const pScale = this.getItemPowerScale("orbiting_blades_proc");
        const count = 3;
        const radius = Math.round(136 * (st.aoeMult || 1));
        const dur = 4.0;
        const bladeDmg = Math.max(4, Math.round(Math.max(st.attackDmg, st.spellPower) * 0.62 * pScale));
        const ownerSlotId = "power_orbit_blades";
        const existing = this.orbitals.filter((o) => o.ownerSlotId === ownerSlotId);
        if (existing.length === count) {
          const baseAngle = existing[0].angle;
          for (let k = 0; k < count; k++) {
            const orb = existing[k];
            orb.angle = baseAngle + (Math.PI * 2 * k) / count;
            orb.radius = radius;
            orb.dmg = bladeDmg;
            orb.life = dur;
            orb.maxLife = dur;
          }
        } else {
          if (existing.length > 0) {
            this.orbitals = this.orbitals.filter((o) => o.ownerSlotId !== ownerSlotId);
          }
          while (this.orbitals.length + count > 12) this.orbitals.shift();
          for (let k = 0; k < count; k++) {
            this.orbitals.push({
              id: this.nextId++,
              ownerSlotId,
              slotIdx: -1,
              spellId: "orbit_blades",
              element: "blood",
              angle: (Math.PI * 2 * k) / count,
              angularSpeed: 5.4,
              radius,
              dmg: bladeDmg,
              color: "#c084fc",
              isBlade: true,
              hitIcd: 0.22,
              life: dur,
              maxLife: dur,
              hitCdMap: new Map(),
              opts: { element: "blood", applyBleed: true, source: "power_orbit_blades" }
            });
          }
        }
      }

      // 4. Rozpadlina Jadu (venom_fissure_hit): every 3rd basic attack spawns a toxic acid fissure at target (+2x Poison)!
      if (this.hasItemPower("venom_fissure_hit") && this.hero.attackCount % 3 === 0 && primary) {
        const pScale = this.getItemPowerScale("venom_fissure_hit");
        const fx = primary.x;
        const fy = primary.y;
        const rad = Math.round(125 * (st.aoeMult || 1));
        const dps = Math.max(8, Math.round(Math.max(st.attackDmg, st.spellPower) * 0.72 * pScale));
        this.spawnVfxSprite("acid_fissure", fx, fy - 12, { radius: rad * 1.15, life: 0.50 });
        this.poisonClouds.push({ x: fx, y: fy - 8, radius: rad, dps, life: 3.6, maxLife: 3.6, tick: 0 });
        for (const e of [...this.enemies]) {
          if (dist(fx, fy, e.x, e.y) <= rad) {
            e.poisonStacks = Math.min(5, (e.poisonStacks || 0) + 2);
            e.poisonTimer = Math.max(e.poisonTimer || 0, 4.5);
            e.poisonDpsPerStack = Math.max(e.poisonDpsPerStack || 0, Math.max(2, Math.round(dps * 0.20)));
          }
        }
      }

      // Trigger Gem: Szybkie Ciosy (trig_atk_cdr) — basic attacks reduce remaining spell cooldown by 22-34%!
      this.applyTriggerEvent("attack", st, primary);
      if (anyCrit) {
        this.applyTriggerEvent("crit", st, primary);
        if (this.hasBreakthrough("bow_ricochet_wind")) this.hero.critSpeedBuff = 2.0;
      }
    }

    _checkMeleeBarrels(cx, cy, radius, st) {
      for (const p of [...this.arenaProps]) {
        if (p.active && p.kind === "barrel" && dist(cx, cy, p.x, p.y) <= radius + p.radius) {
          this.detonateBarrel(p, st);
        }
      }
      this.damageCageSegmentsInArea(cx, cy, radius + 24, 1, st);
    }

    // Cooldown-Modifying Trigger Dispatcher (v0.4.0 — stacks ALL 3 universal support sockets!)
    applyTriggerEvent(evType, st, target) {
      for (const slot of this.spellSlots) {
        if (!slot.unlocked || !slot.spellId) continue;
        const sups = this.getSlotSupportGems(slot);
        let hitProcTriggered = false;
        let hitProcBonus = 0;
        let hitProcMinCd = 99;
        for (const g of sups) {
          const t = g.tier || 1;
          if (evType === "attack" && g.gemId === "trig_atk_cdr" && slot.cd > 0) {
            const pct = (12 + t * 4) / 100; // v0.6.1 balanced: 16% / 20% / 24% / 28% / 32%
            slot.cd = Math.max(0, slot.cd * (1 - pct));
          } else if (evType === "crit" && g.gemId === "trig_crit_reset" && slot.cd > 0) {
            const pct = (24 + t * 8) / 100; // v0.6.1 balanced: 32% / 40% / 48% / 56% / 64%
            slot.cd = Math.max(0, slot.cd * (1 - pct));
          } else if (evType === "kill" && g.gemId === "trig_kill_cdr" && slot.cd > 0) {
            const sec = 0.12 + t * 0.06; // v0.6.1 balanced: 0.18s -> 0.42s
            slot.cd = Math.max(0, slot.cd - sec);
          } else if (evType === "hit" && g.gemId === "trig_hit_proc") {
            hitProcTriggered = true;
            hitProcBonus += (15 + t * 7) / 100;
            hitProcMinCd = Math.min(hitProcMinCd, Math.max(1.05, 2.3 - t * 0.25));
          }
        }
        if (hitProcTriggered && (slot.hitProcCd || 0) <= 0) {
          slot.hitProcCd = hitProcMinCd;
          this.tryCastSpellSlot(slot, st, target || this.pickTarget(), { forceFreeCast: true, bonusDmgMul: 1 + hitProcBonus });
        }
      }
    }

    fireTrigger(triggerId, st, target) {
      if (triggerId === "trig_crit") this.applyTriggerEvent("crit", st, target);
      else if (triggerId === "trig_hit" || triggerId === "trig_guard") this.applyTriggerEvent("hit", st, target);
    }

    getEffectiveSpellCd(slot, st) {
      const spell = SPELLS[slot.spellId];
      if (!spell) return 3.0;
      let cd = spell.baseCd || 3.0;
      const sups = this.getSlotSupportGems(slot);
      for (const g of sups) {
        if (g.gemId === "trig_overcharge") cd *= 1.35;
        else if (g.gemId === "trig_echo") cd *= 1.22;
        else if (g.gemId === "trig_blood_sacrifice") cd *= 0.82;
        else if (g.gemId === "del_vortex") cd *= 1.15;
        else if (g.gemId === "trig_atk_cdr" || g.gemId === "trig_kill_cdr" || g.gemId === "trig_crit_reset" || g.gemId === "trig_move_cdr") {
          cd *= 0.92;
        }
      }
      const cdr = clamp((st?.cdrPct || 0) / 100, 0, 0.50);
      // v0.6.1: 0.45s minimum CD floor prevents infinite spell-spam combos while staying snappy at 60 FPS!
      return Math.max(0.45, cd * (1 - cdr));
    }

    tryCastSpellSlot(slot, st, target, castOpts = {}) {
      if (!slot || !slot.unlocked || !slot.spellId) return false;
      if (!castOpts.forceFreeCast && slot.cd > 0) return false;
      const spell = SPELLS[slot.spellId];
      if (!spell) return false;

      const skGem = this.getGemByUid(slot.skillUid);
      const skillT = clamp(skGem ? (skGem.tier || 1) : 1, 1, MAX_GEM_TIER);
      const skillQual = clamp(skGem ? (skGem.quality || 0) : 0, 0, 25);
      const skillQualMul = 1 + (skillQual / 5) * 0.03; // +3% DMG per 5% quality (up to +12% at 20%, +15% Awakened)
      const sups = this.getSlotSupportGems(slot);
      const hasBloodSacrifice = sups.some((g) => g.gemId === "trig_blood_sacrifice");
      if (!castOpts.forceFreeCast && !castOpts.isEcho && !hasBloodSacrifice && this.hero.mana < spell.manaCost) return false;

      // Aggregate ALL 3 universal support sockets with v0.6.1 diminishing returns soft-cap (>2.0×) + v0.8.0 Gem Quality!
      let mult = (1 + (skillT - 1) * 0.16) * skillQualMul * (castOpts.bonusDmgMul || 1.0);
      let aoeBonus = 1.0;
      let multiAdd = 0;
      let chainAdd = 0;
      let delOrbitMaxT = 0;
      let novaBonus = 0;
      let hasSingleDel = false;
      let hasNova = false;
      let hasPierce = false;
      let pierceTierSum = 0;
      let hasBurnSpread = false;
      let iceBoomTier = 0;
      let poisonCloudTier = 0;
      let shockTier = 0;
      let bloodBoomTier = 0;
      let leechBonus = 0;
      let goldBonus = 0;
      let shieldPct = 0;
      let echoMult = 0;
      let forkSpec = null;
      let vortexSpec = null;
      let execCfg = null;
      let cursedSpec = null;
      let hasExplicitDelivery = false;
      const isMovingNow = Math.hypot(this.hero.vx, this.hero.vy) > 25;

      for (const g of sups) {
        const t = clamp(g.tier || 1, 1, MAX_GEM_TIER);
        const qMul = 1 + (clamp(g.quality || 0, 0, 25) / 5) * 0.025; // +2.5% support potency per 5% quality
        switch (g.gemId) {
          case "trig_overcharge":
            mult *= 1 + ((38 + t * 14) / 100) * qMul;
            aoeBonus *= 1.24;
            break;
          case "trig_move_cdr":
            if (isMovingNow) mult *= 1 + ((10 + t * 6) / 100) * qMul;
            break;
          case "trig_echo":
            echoMult = Math.max(echoMult, (0.60 + t * 0.06) * qMul);
            break;
          case "trig_blood_sacrifice":
            mult *= 1 + (0.28 + t * 0.10) * qMul;
            break;
          case "del_single":
            mult *= 1 + (0.16 + t * 0.10) * qMul;
            hasSingleDel = true;
            hasExplicitDelivery = true;
            break;
          case "del_multi":
            multiAdd += Math.min(4, t);
            if (qMul > 1) mult *= 1 + (qMul - 1) * 0.6;
            hasExplicitDelivery = true;
            break;
          case "del_chain":
            chainAdd += Math.min(8, t * 2);
            if (qMul > 1) mult *= 1 + (qMul - 1) * 0.6;
            hasExplicitDelivery = true;
            break;
          case "del_nova":
            hasNova = true;
            novaBonus += Math.min(125, Math.round(t * 24 * qMul));
            hasExplicitDelivery = true;
            break;
          case "del_pierce":
            hasPierce = true;
            pierceTierSum += t;
            if (qMul > 1) mult *= 1 + (qMul - 1) * 0.6;
            hasExplicitDelivery = true;
            break;
          case "del_orbit":
            delOrbitMaxT = Math.max(delOrbitMaxT, t);
            if (qMul > 1) mult *= 1 + (qMul - 1) * 0.6;
            hasExplicitDelivery = true;
            break;
          case "del_fork": {
            hasExplicitDelivery = true;
            const fCount = t >= 4 ? 3 : 2;
            const fRatio = (0.52 + t * 0.08) * qMul;
            const fBounce = t >= 3 ? 1 : 0;
            if (!forkSpec) forkSpec = { count: fCount, dmgRatio: fRatio, ricochet: fBounce };
            else {
              forkSpec.count = Math.max(forkSpec.count, fCount);
              forkSpec.dmgRatio = Math.max(forkSpec.dmgRatio, fRatio);
              forkSpec.ricochet = Math.max(forkSpec.ricochet, fBounce);
            }
            break;
          }
          case "del_vortex": {
            hasExplicitDelivery = true;
            const vDur = 1.5 + t * 0.3;
            const vRad = 152 + t * 8;
            const vPulse = (0.29 + t * 0.03) * qMul;
            if (!vortexSpec) vortexSpec = { duration: vDur, radius: vRad, pulseRatio: vPulse };
            else {
              vortexSpec.duration = Math.max(vortexSpec.duration, vDur);
              vortexSpec.radius = Math.max(vortexSpec.radius, vRad);
              vortexSpec.pulseRatio = Math.max(vortexSpec.pulseRatio, vPulse);
            }
            break;
          }
          case "eff_none":
            mult *= 1 + (0.12 + t * 0.08) * qMul;
            break;
          case "eff_burn_spread":
            hasBurnSpread = true;
            if (spell.element === "fire") mult *= 1 + (0.06 + t * 0.03) * qMul;
            break;
          case "eff_ice_boom":
            iceBoomTier += t;
            break;
          case "eff_poison_cloud":
            poisonCloudTier += t;
            break;
          case "eff_shock":
            shockTier += t;
            if (spell.element === "lightning") mult *= 1 + (0.08 + t * 0.03) * qMul;
            break;
          case "eff_blood_boom":
            bloodBoomTier += t;
            break;
          case "eff_leech":
            leechBonus += (0.03 + t * 0.015) * qMul;
            break;
          case "eff_gold":
            goldBonus += (0.20 + t * 0.12) * qMul;
            break;
          case "eff_shield":
            shieldPct += (0.03 + t * 0.015) * qMul;
            break;
          case "eff_executioner": {
            const exLow = (0.35 + t * 0.12) * qMul;
            const exMob = Math.min(0.30, (0.10 + t * 0.015) * qMul);
            const exBoss = Math.min(0.20, (0.06 + t * 0.01) * qMul);
            if (!execCfg) execCfg = { lowHpBonus: exLow, mobCullPct: exMob, bossCullPct: exBoss };
            else {
              execCfg.lowHpBonus = Math.max(execCfg.lowHpBonus, exLow);
              execCfg.mobCullPct = Math.max(execCfg.mobCullPct, exMob);
              execCfg.bossCullPct = Math.max(execCfg.bossCullPct, exBoss);
            }
            break;
          }
          case "eff_cursed_ground": {
            const cgDur = 2.7 + t * 0.5;
            const cgAmp = (0.14 + t * 0.04) * qMul;
            if (!cursedSpec) cursedSpec = { duration: cgDur, radius: 145, amp: cgAmp };
            else {
              cursedSpec.duration = Math.max(cursedSpec.duration, cgDur);
              cursedSpec.amp = Math.max(cursedSpec.amp, cgAmp);
            }
            break;
          }
        }
      }
      // v0.6.1 Diminishing returns soft-cap so triple-support combos feel strong without breaking the game!
      if (mult > 2.0) mult = 2.0 + (mult - 2.0) * 0.55;
      if (castOpts.isEcho) mult *= (castOpts.echoDmgMul || 0.72);

      const fullCd = this.getEffectiveSpellCd(slot, st);
      if (!castOpts.forceFreeCast && !castOpts.isEcho) {
        slot.maxCd = fullCd;
        slot.cd = fullCd;
        if (hasBloodSacrifice) {
          const sacHp = Math.min(Math.max(0, Math.floor(this.hero.hp - 1)), Math.max(0, Math.round(this.hero.hp * 0.06)));
          if (sacHp > 0) this.hero.hp = Math.max(1, this.hero.hp - sacHp);
          this.particles.push({ kind: "blood_sigil", x: this.hero.x, y: this.hero.y - 20, radius: 22, maxRadius: 86, color: "#e11d48", life: 0.42, maxLife: 0.42 });
          this.spawnBurst(this.hero.x, this.hero.y - 34, "#e11d48", 12);
          if (sacHp > 0) this.addFloatingText(this.hero.x, this.hero.y - 98, `-${sacHp} 🩸`, "#fb7185", 14, 0.75);
        } else {
          this.hero.mana = Math.max(0, this.hero.mana - spell.manaCost);
        }
      }
      slot.lastProcAt = this.time;

      if (castOpts.isEchoRune) {
        this.particles.push({ kind: "echo_ripple", x: this.hero.x, y: this.hero.y - 28, radius: 18, maxRadius: 112, color: "#a78bfa", accent: "#22d3ee", life: 0.46, maxLife: 0.46 });
        this.spawnBurst(this.hero.x, this.hero.y - 34, "#22d3ee", 10);
      }

      if (!castOpts.isEcho && echoMult > 0) {
        this.pendingSpellEchoes.push({
          slotIdx: Number.isInteger(slot.slotIdx) ? slot.slotIdx : this.spellSlots.indexOf(slot),
          slotRef: slot,
          spellId: spell.id,
          delay: 0.28,
          echoMult,
          targetId: target ? target.id : null
        });
      }

      const preForkRaw = Math.max(2, Math.round(st.spellPower * spell.scale * mult));
      const rawDmg = forkSpec ? Math.max(2, Math.round(preForkRaw * 0.85)) : preForkRaw;
      const forkCfg = forkSpec ? {
        count: forkSpec.count,
        dmgRatio: forkSpec.dmgRatio,
        dmgMul: forkSpec.dmgRatio,
        splinterDmg: Math.max(2, Math.round(preForkRaw * forkSpec.dmgRatio)),
        ricochet: Math.max(forkSpec.ricochet, chainAdd > 0 ? Math.max(1, Math.min(2, chainAdd)) : 0),
        color: spell.color
      } : null;
      const vortexCfg = vortexSpec ? {
        duration: vortexSpec.duration,
        radius: Math.round(vortexSpec.radius * st.aoeMult * aoeBonus),
        pulseDmg: Math.max(2, Math.round(preForkRaw * vortexSpec.pulseRatio)),
        color: spell.color
      } : null;
      const cursedCfg = cursedSpec ? {
        duration: cursedSpec.duration,
        radius: Math.round(cursedSpec.radius * st.aoeMult * aoeBonus),
        amp: cursedSpec.amp
      } : null;

      if (shieldPct > 0) {
        this.hero.barrier = Math.min(this.hero.maxHp * 0.35, this.hero.barrier + Math.round(this.hero.maxHp * Math.min(0.18, shieldPct)));
      }

      const baseOpts = {
        element: spell.element,
        source: "spell",
        spellId: spell.id,
        spellName: spell.name,
        spellColor: spell.color,
        spellIcon: spell.icon,
        effectId: slot.effectId,
        effT: Math.max(1, iceBoomTier || poisonCloudTier || bloodBoomTier || shockTier || 1),
        hasBurnSpread,
        iceBoomTier,
        poisonCloudTier,
        bloodBoomTier,
        applyBurn: spell.element === "fire" || hasBurnSpread || (spell.id === "light_beam" && skillT >= 4),
        burnBonusMul: (spell.id === "fireball" && skillT >= 2) ? 1.35 : 1.0,
        applyChill: spell.element === "cold" || iceBoomTier > 0,
        chillDuration: (spell.id === "splash" && skillT >= 2) ? 4.2 : 3.0,
        applyPoison: spell.element === "poison" || poisonCloudTier > 0,
        applyShock: spell.element === "lightning" || shockTier > 0,
        applyBleed: spell.element === "blood" || spell.id === "orbit_blades" || bloodBoomTier > 0,
        bleedBonusMul: (spell.id === "orbit_blades" && skillT >= 4) ? 1.20 : 1.0,
        applySunder: spell.id === "arcane_nova" ? (skillT >= 2 ? 3 : 2) : 0,
        leechPct: leechBonus
          + (spell.element === "blood" ? 0.04 : 0)
          + (spell.id === "blood_magic" && skillT >= 2 ? 0.03 : 0)
          + (spell.id === "orbit_blades" && skillT >= 4 ? 0.03 : 0),
        goldBonus,
        execCfg,
        cursedGroundAmp: cursedCfg ? cursedCfg.amp : 0,
        cursedGroundDuration: cursedCfg ? cursedCfg.duration : 0
      };

      const pierceMul = hasPierce ? (1.10 + Math.min(5, pierceTierSum) * 0.10) : 1.0;

      // Unique Skill 10: Tarcza Odnowy (heal) — T2..T5 Evolutions + Full Delivery Matrix Support!
      if (spell.id === "heal") {
        const singleBoost = hasSingleDel ? 1.15 : 1.0;
        const healAmt = Math.round(this.hero.maxHp * (0.14 + skillT * 0.03 + Math.min(0.12, leechBonus)) * singleBoost);
        this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + healAmt);
        const barrierMul = skillT >= 2 ? 0.55 : 0.42;
        if (skillT >= 5) {
          this.hero.barrier = Math.round(this.hero.maxHp * 0.35);
        } else {
          this.hero.barrier = Math.min(this.hero.maxHp * 0.35, this.hero.barrier + Math.round(healAmt * barrierMul * singleBoost));
        }
        this.hero.burnTimer = 0;
        this.hero.poisonTimer = 0;
        if (skillT >= 2) {
          this.hero.chillTimer = 0;
          this.hero.shockTimer = 0;
        }
        if (skillT >= 4) {
          this.hero.speedBuff = Math.max(this.hero.speedBuff || 0, 2.5);
        }
        this.setHeroAnim("cast_barrier", 0.35);
        this.playSound("heal");
        this.addFloatingText(this.hero.x, this.hero.y - 105, `+${healAmt} HP`, "#4ade80", 18, 1.1);
        this.spawnBurst(this.hero.x, this.hero.y - 40, "#4ade80", 14);

        const holyDmgBase = Math.max(2, Math.round(st.spellPower * 0.72 * mult * pierceMul));
        const holyOpts = { ...baseOpts, element: "lightning", spellColor: "#fef08a" };
        // T3: Impuls Odrodzenia — knockback & stun nearby enemies (165px)
        if (skillT >= 3) {
          const pushRad = skillT >= 5 ? 220 : 165;
          const aegisDmg = skillT >= 5 ? Math.round(st.spellPower * 1.80) : 0;
          this.particles.push({ kind: "ring", x: this.hero.x, y: this.hero.y - 24, radius: 18, maxRadius: pushRad, color: skillT >= 5 ? "#fde047" : "#4ade80", life: 0.42, maxLife: 0.42 });
          if (skillT >= 5) {
            this.spawnVfxSprite("lightning_burst", this.hero.x, this.hero.y - 26, { radius: pushRad * 1.12, life: 0.68 });
            this.addFloatingText(this.hero.x, this.hero.y - 130, "✨ ŚWIĘTA AEGIS!", "#fde047", 20, 1.1);
            this.triggerShake(0.14, 4);
          }
          for (const e of [...this.enemies]) {
            if (dist(this.hero.x, this.hero.y, e.x, e.y) <= pushRad) {
              e.vx += (e.x >= this.hero.x ? 1 : -1) * 240;
              if (e.rarity !== "boss") e.stunTimer = Math.max(e.stunTimer || 0, 0.9);
              if (aegisDmg > 0) {
                this.damageEnemy(e, aegisDmg, holyOpts, st);
              }
            }
          }
        }
        // Offensive Holy Delivery Matrix when heal is paired with any del_* rune!
        const hTarget = target || this.pickTarget();
        if (hasExplicitDelivery && (hTarget || this.enemies.length > 0 || this.totems.length > 0)) {
          const tx = hTarget ? hTarget.x : this.hero.x + this.hero.facing * 120;
          const ty = hTarget ? hTarget.y : this.hero.y;
          const baseAng = Math.atan2((ty - 36) - (this.hero.y - 46), tx - this.hero.x);
          let holyVortexSpawned = false;
          if (delOrbitMaxT > 0) {
            const slotIdx = Number.isInteger(slot.slotIdx) ? slot.slotIdx : Math.max(0, this.spellSlots.indexOf(slot));
            const ownerSlotId = slot.ownerSlotId || `slot_${slotIdx}`;
            const count = Math.min(8, (delOrbitMaxT >= 3 ? 4 : 3) + multiAdd);
            const radius = Math.round((150 + (hasNova ? novaBonus * 0.5 : 0)) * st.aoeMult * aoeBonus);
            const orbDmg = Math.max(2, Math.round(holyDmgBase * 0.42));
            this.orbitals = this.orbitals.filter((o) => o.ownerSlotId !== ownerSlotId);
            while (this.orbitals.length + count > 12) this.orbitals.shift();
            for (let k = 0; k < count; k++) {
              this.orbitals.push({
                id: this.nextId++, ownerSlotId, slotIdx, spellId: spell.id, element: "lightning",
                angle: (Math.PI * 2 * k) / count, angularSpeed: 4.2, radius, dmg: orbDmg,
                color: "#86efac", isBlade: false, hitIcd: 0.25, life: 3.6, maxLife: 3.6,
                hitCdMap: new Map(), forkCfg, chainAdd: chainAdd > 0 ? Math.min(3, chainAdd) : 0, opts: holyOpts
              });
            }
          }
          if (hasNova) {
            const rad = Math.round((190 + novaBonus) * st.aoeMult * aoeBonus);
            const cx = this.hero.x, cy = this.hero.y - 25;
            this.spawnVfxSprite("lightning_burst", cx, cy, { radius: rad * 1.12, life: 0.58 });
            this.particles.push({ kind: "ring", x: cx, y: cy, radius: 18, maxRadius: rad, color: "#86efac", spellId: spell.id, life: 0.55, maxLife: 0.55 });
            for (const e of [...this.enemies]) {
              if (dist(cx, cy, e.x, e.y - 25) <= rad) this.damageEnemy(e, holyDmgBase, holyOpts, st);
            }
            this.damageTotemsInArea(cx, cy, rad, holyDmgBase);
            if (multiAdd > 0 && delOrbitMaxT === 0) {
              const radBolts = Math.min(8, multiAdd * 2);
              for (let i = 0; i < radBolts; i++) {
                const ang = (Math.PI * 2 * i) / radBolts;
                this.spawnHeroProjectile(hTarget || { x: cx + Math.cos(ang) * 120, y: cy + Math.sin(ang) * 120 }, {
                  ...holyOpts,
                  angle: ang,
                  speed: hasPierce ? 640 : 520,
                  dmg: Math.max(2, Math.round(holyDmgBase * 0.62)),
                  color: "#86efac",
                  radius: 12,
                  pierce: hasPierce,
                  chainOnHit: chainAdd,
                  forkConfig: forkCfg,
                  aoeRadius: hasPierce ? 0 : 56 * st.aoeMult * aoeBonus
                });
              }
            }
          }
          if (delOrbitMaxT === 0 && !hasNova && (hasPierce || multiAdd > 0 || (chainAdd === 0 && hTarget))) {
            const count = Math.min(9, 1 + multiAdd);
            for (let i = 0; i < count; i++) {
              const spread = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * 0.44;
              this.spawnHeroProjectile(hTarget || { x: tx, y: ty }, {
                ...holyOpts,
                angle: baseAng + spread,
                speed: hasPierce ? 680 : 540,
                dmg: holyDmgBase,
                color: hasPierce ? "#fef08a" : "#86efac",
                radius: hasPierce ? 15 : 13,
                pierce: hasPierce,
                chainOnHit: chainAdd,
                aoeRadius: hasPierce ? 0 : 62 * st.aoeMult * aoeBonus,
                forkConfig: forkCfg,
                vortexConfig: i === 0 ? vortexCfg : null,
                cursedConfig: i === 0 ? cursedCfg : null
              });
              if (i === 0 && vortexCfg) holyVortexSpawned = true;
            }
          }
          if (chainAdd > 0 && delOrbitMaxT === 0) {
            this._castBonusChainBolts(this.hero.x, this.hero.y - 44, chainAdd + (hasNova ? 0 : multiAdd), holyDmgBase, "#86efac", holyOpts, st, hTarget);
          }
          // Holy ±90° Cross-Beams when heal is paired with del_fork!
          if (forkCfg) {
            const hx = hTarget ? hTarget.x : clamp(this.hero.x + Math.cos(baseAng) * 240, ARENA_BOX.minX + 40, ARENA_BOX.maxX - 40);
            const hy = (hTarget ? hTarget.y : this.hero.y) - 28;
            const crossLen = hasPierce ? 560 : 420;
            const crossDmg = Math.max(2, Math.round(holyDmgBase * (forkCfg.dmgRatio || 0.6) * 0.95));
            const crossAngles = forkCfg.count >= 3 ? [baseAng + Math.PI / 2, baseAng - Math.PI / 2, baseAng + Math.PI] : [baseAng + Math.PI / 2, baseAng - Math.PI / 2];
            for (const cAng of crossAngles) {
              const x2 = hx + Math.cos(cAng) * crossLen;
              const y2 = hy + Math.sin(cAng) * crossLen;
              this.beams.push({ x1: hx, y1: hy, x2, y2, width: 28, color: "#fef08a", isSubBeam: true, life: 0.30, maxLife: 0.30 });
              for (const e of [...this.enemies]) {
                if (this._pointToSegDist(e.x, e.y - e.size * 0.35, hx, hy, x2, y2) <= 28 + e.size * 0.25) {
                  this.damageEnemy(e, crossDmg, holyOpts, st);
                }
              }
              for (const tm of [...this.totems]) {
                if (this._pointToSegDist(tm.x, tm.y - 28, hx, hy, x2, y2) <= 44) this.damageTotem(tm, crossDmg);
              }
            }
            this.spawnVfxSprite("lightning_burst", hx, hy, { radius: 130, life: 0.48 });
            this._spawnForkSplinters(this.hero.x, this.hero.y - 40, baseAng, forkCfg, holyOpts, st, hTarget?.id || null);
          }
          if (vortexCfg && !holyVortexSpawned) {
            this.spawnGravityVortex(tx, ty, vortexCfg, holyOpts, st);
          }
        }
        if (cursedCfg) {
          const cx = hTarget ? hTarget.x : this.hero.x;
          const cy = hTarget ? hTarget.y : this.hero.y;
          this.spawnCursedZone(cx, cy, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, "#86efac");
        }
        this._applySpellWeaponEnchant(spell);
        return true;
      }

      const mainTarget = target || this.pickTarget();
      if (!mainTarget) return false;

      // Bespoke v0.4.0 Custom Spell SFX (all strictly throttled in AudioEngine!)
      const spellSfxMap = {
        fireball: "fire",
        spark: "electric",
        splash: "freeze_crystallize",
        orbit_blades: "blades",
        meteor_rain: "meteor",
        blood_magic: "blood",
        arcane_nova: "arcane",
        poison_orb: "poison",
        light_beam: "light_beam"
      };
      this.playSound(spellSfxMap[spell.id] || "arcane");
      this._applySpellWeaponEnchant(spell);

      const opts = baseOpts;

      // Delivery Override: Orbita Energii (del_orbit) OR Signature Skill: Wirujące Ostrza (orbit_blades)
      if (spell.id === "orbit_blades" || delOrbitMaxT > 0) {
        const slotIdx = Number.isInteger(slot.slotIdx) ? slot.slotIdx : Math.max(0, this.spellSlots.indexOf(slot));
        const ownerSlotId = slot.ownerSlotId || `slot_${slotIdx}`;
        const isOrbitBlades = spell.id === "orbit_blades";
        const baseBlades = isOrbitBlades
          ? (skillT >= 5 ? 6 : skillT >= 4 ? 5 : skillT >= 2 ? 4 : 3)
          : (delOrbitMaxT >= 3 ? 4 : 3);
        const count = isOrbitBlades
          ? Math.min(8, baseBlades + (delOrbitMaxT > 0 ? 1 : 0) + multiAdd)
          : Math.min(8, baseBlades + multiAdd);
        const radius = Math.round(((isOrbitBlades ? (132 + (skillT >= 3 ? 28 : 0)) : 152) + (hasNova ? novaBonus * 0.65 : 0)) * st.aoeMult * aoeBonus);
        const dur = isOrbitBlades ? (3.6 + (skillT >= 3 ? 0.8 : 0)) : 3.6;
        const angSpd = isOrbitBlades
          ? (5.2 * (skillT >= 2 ? 1.22 : 1.0) * (delOrbitMaxT > 0 ? 1.15 : 1.0))
          : 4.2;
        const bladeDmg = Math.max(2, Math.round(rawDmg * (isOrbitBlades ? 0.40 : 0.28) * pierceMul));
        const hitIcd = isOrbitBlades ? 0.22 : 0.25;
        const orbChainAdd = chainAdd > 0 ? Math.min(4, chainAdd) : 0;

        const existing = this.orbitals.filter((o) => o.ownerSlotId === ownerSlotId);
        const wasRefreshed = existing.length > 0;
        const baseAngle = wasRefreshed ? existing[0].angle : 0;

        if (wasRefreshed && existing.length === count) {
          for (let k = 0; k < count; k++) {
            const orb = existing[k];
            orb.spellId = spell.id;
            orb.element = spell.element;
            orb.angle = baseAngle + (Math.PI * 2 * k) / count;
            orb.angularSpeed = angSpd;
            orb.radius = radius;
            orb.dmg = bladeDmg;
            orb.color = spell.color;
            orb.isBlade = isOrbitBlades;
            orb.isMeteorOrb = spell.id === "meteor_rain";
            orb.hitIcd = hitIcd;
            orb.life = dur;
            orb.maxLife = dur;
            orb.forkCfg = forkCfg;
            orb.chainAdd = orbChainAdd;
            orb.opts = opts;
          }
        } else {
          if (wasRefreshed) {
            this.orbitals = this.orbitals.filter((o) => o.ownerSlotId !== ownerSlotId);
          }
          while (this.orbitals.length + count > 12) this.orbitals.shift();
          for (let k = 0; k < count; k++) {
            this.orbitals.push({
              id: this.nextId++,
              ownerSlotId,
              slotIdx,
              spellId: spell.id,
              element: spell.element,
              angle: baseAngle + (Math.PI * 2 * k) / count,
              angularSpeed: angSpd,
              radius,
              dmg: bladeDmg,
              color: spell.color,
              isBlade: isOrbitBlades,
              isMeteorOrb: spell.id === "meteor_rain",
              hitIcd,
              life: dur,
              maxLife: dur,
              hitCdMap: new Map(),
              forkCfg,
              chainAdd: orbChainAdd,
              opts
            });
          }
        }

        // Refresh-on-Recast: Impuls Odnowienia (0.35x rawDmg AoE around hero)!
        if (wasRefreshed) {
          const cx = this.hero.x, cy = this.hero.y - 25;
          const pulseRad = Math.max(radius, 155);
          const pulseDmg = Math.max(2, Math.round(rawDmg * 0.35 * pierceMul));
          this.particles.push({ kind: "ring", x: cx, y: cy, radius: 18, maxRadius: pulseRad, color: spell.color, spellId: spell.id, life: 0.32, maxLife: 0.32 });
          this.spawnBurst(cx, cy, spell.color, 10);
          this.addFloatingText(cx, cy - 58, "✨ IMPULS ODNOWIENIA!", spell.color || "#2dd4bf", 16, 0.9);
          for (const e of [...this.enemies]) {
            if (dist(cx, cy, e.x, e.y - 25) <= pulseRad) {
              this.damageEnemy(e, pulseDmg, { ...opts, source: "spell", isRenewalPulse: true }, st);
            }
          }
          this.damageTotemsInArea(cx, cy, pulseRad, pulseDmg);
        }

        // T5 Orbit Blades (Tornado 6 Ostrzy) OR Synergy del_nova unleashes an immediate 360° Shockwave!
        if (hasNova || (spell.id === "orbit_blades" && skillT >= 5)) {
          const cx = this.hero.x, cy = this.hero.y - 25;
          const novaRad = Math.max(radius, 185);
          const novaDmg = Math.max(2, Math.round(rawDmg * 0.62 * pierceMul));
          if (spell.id === "orbit_blades" && skillT >= 5) {
            this.spawnVfxSprite("corpse_boom", cx, cy, { radius: novaRad * 1.1, life: 0.62 });
          } else {
            this.particles.push({ kind: "ring", x: cx, y: cy, radius: 20, maxRadius: novaRad, color: spell.color, spellId: spell.id, life: 0.34, maxLife: 0.34 });
          }
          this.spawnBurst(cx, cy, spell.color, 12);
          for (const e of [...this.enemies]) {
            if (dist(cx, cy, e.x, e.y - 25) <= novaRad) this.damageEnemy(e, novaDmg, opts, st);
          }
          this.damageTotemsInArea(cx, cy, novaRad, novaDmg);
        }
        // Synergy: del_pierce on orbit_blades OR del_orbit unleashes a piercing elemental wave forward!
        if (hasPierce) {
          const baseAng = Math.atan2((mainTarget.y - 36) - (this.hero.y - 46), mainTarget.x - this.hero.x);
          this.spawnHeroProjectile(mainTarget, {
            ...opts,
            angle: baseAng,
            speed: 680,
            dmg: Math.max(2, Math.round(rawDmg * 0.72 * pierceMul)),
            color: spell.color,
            radius: 17,
            pierce: true,
            chainOnHit: chainAdd,
            forkConfig: forkCfg,
            life: 1.4
          });
        }
        // Synergy: del_chain arcs lightning/blade bolts to nearby enemies on cast!
        if (chainAdd > 0) {
          this._castBonusChainBolts(this.hero.x, this.hero.y - 44, chainAdd, Math.max(2, Math.round(rawDmg * 0.55 * pierceMul)), spell.color, opts, st, mainTarget);
        }
        // Synergy: del_fork fires ±32° splinters (or ±90° Solar Cross-Beams for light_beam!) toward target!
        if (forkCfg) {
          const baseAng = Math.atan2((mainTarget.y - 36) - (this.hero.y - 46), mainTarget.x - this.hero.x);
          this._spawnForkSplinters(this.hero.x + this.hero.facing * 20, this.hero.y - 40, baseAng, forkCfg, opts, st, null);
          if (spell.id === "light_beam") {
            const rx = mainTarget.x;
            const ry = mainTarget.y - (mainTarget.size || 60) * 0.35;
            for (const cAng of [baseAng + Math.PI / 2, baseAng - Math.PI / 2]) {
              this.beams.push({ x1: rx, y1: ry, x2: rx + Math.cos(cAng) * 420, y2: ry + Math.sin(cAng) * 420, width: 28, color: "#fef08a", isSubBeam: true, life: 0.30, maxLife: 0.30 });
            }
            this.spawnVfxSprite("fire_wave", rx, ry, { radius: 125, life: 0.54 });
          }
        }
        // Synergy: del_vortex opens a Gravity Singularity pulling mobs into the orbit!
        if (vortexCfg) {
          this.spawnGravityVortex(mainTarget.x, mainTarget.y, vortexCfg, opts, st);
        }
        if (cursedCfg) {
          this.spawnCursedZone(mainTarget.x, mainTarget.y, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, spell.color);
        }
      } else if (spell.id === "meteor_rain") {
        // Signature Skill: Deszcz Meteorów — Full 8-Delivery Shape Matrix!
        const tierExtraMeteors = (skillT >= 2 ? 2 : 0) + (skillT >= 4 ? 1 : 0);
        const count = Math.min(11, 2 + skillT + tierExtraMeteors + multiAdd);
        const radMul = skillT >= 2 ? 1.18 : 1.0;
        const impactRad = Math.round((130 + (hasNova ? 48 + novaBonus * 0.5 : 0)) * radMul * st.aoeMult * aoeBonus);
        const meteorDmg = Math.round(rawDmg * 0.85 * pierceMul);
        const delayScale = skillT >= 4 ? 0.75 : 1.0;
        const baseAng = Math.atan2((mainTarget.y - 36) - (this.hero.y - 46), mainTarget.x - this.hero.x);

        if (hasPierce) {
          // Linia Przebijających Meteorów (+ fanned multi-lines when combined with del_multi!):
          const lineTracks = multiAdd > 0 ? Math.min(3, 1 + Math.min(2, multiAdd)) : 1;
          const meteorsPerLine = pierceTierSum >= 3 ? 4 : 3;
          let idxM = 0;
          for (let lt = 0; lt < lineTracks; lt++) {
            const lineSpread = lineTracks === 1 ? 0 : ((lt / (lineTracks - 1)) - 0.5) * 0.54;
            const lineAng = baseAng + lineSpread;
            for (let m = 0; m < meteorsPerLine; m++) {
              const isApoc = (skillT >= 5 && lt === Math.floor(lineTracks / 2) && m === meteorsPerLine - 1);
              const distAhead = 115 + m * 138;
              const tx = clamp(this.hero.x + Math.cos(lineAng) * distAhead, ARENA_BOX.minX + 36, ARENA_BOX.maxX - 36);
              const ty = clamp(this.hero.y + Math.sin(lineAng) * distAhead, ARENA_BOX.minY + 20, ARENA_BOX.maxY - 20);
              const dly = (0.18 + m * 0.11 + lt * 0.04) * delayScale;
              this.skyMeteors.push({
                x: tx, y: ty, delay: dly, maxDelay: dly,
                radius: Math.round(impactRad * (isApoc ? 1.55 : 1.08)),
                dmg: Math.round(meteorDmg * (isApoc ? 1.75 : 1.0)),
                leaveFireCrater: skillT >= 3, isApocalypse: isApoc,
                chainJumps: chainAdd > 0 ? Math.min(6, chainAdd) : 0,
                forkCfg, vortexCfg: idxM === 0 ? vortexCfg : null,
                color: isApoc ? "#fde047" : spell.color, opts
              });
              idxM++;
            }
          }
        } else if (hasNova) {
          // Wybuch 360° (+ concentric double ring when combined with del_multi!):
          const ringCount = Math.min(11, 5 + (skillT >= 3 ? 1 : 0) + multiAdd * 2);
          const baseRingDist = Math.round((195 + novaBonus * 0.35) * st.aoeMult);
          for (let m = 0; m < ringCount; m++) {
            const ang = (Math.PI * 2 * m) / ringCount;
            const isApoc = (skillT >= 5 && m === ringCount - 1);
            const ringDist = (multiAdd > 0 && m % 2 === 1) ? Math.round(baseRingDist * 1.42) : baseRingDist;
            const tx = clamp(this.hero.x + Math.cos(ang) * ringDist, ARENA_BOX.minX + 36, ARENA_BOX.maxX - 36);
            const ty = clamp(this.hero.y + Math.sin(ang) * ringDist * 0.72, ARENA_BOX.minY + 20, ARENA_BOX.maxY - 20);
            const dly = (0.22 + m * 0.07) * delayScale;
            this.skyMeteors.push({
              x: tx, y: ty, delay: dly, maxDelay: dly,
              radius: Math.round(impactRad * (isApoc ? 1.55 : 1.0)),
              dmg: Math.round(meteorDmg * (isApoc ? 1.75 : 1.0)),
              leaveFireCrater: skillT >= 3, isApocalypse: isApoc,
              chainJumps: chainAdd > 0 ? Math.min(6, chainAdd) : 0,
              forkCfg, vortexCfg: m === 0 ? vortexCfg : null,
              color: isApoc ? "#fde047" : spell.color, opts
            });
          }
        } else if (multiAdd > 0) {
          // Wachlarz Meteorów: tight forward fan of meteors!
          const aimDist = clamp(dist(this.hero.x, this.hero.y, mainTarget.x, mainTarget.y), 140, 360);
          for (let m = 0; m < count; m++) {
            const isApoc = (skillT >= 5 && m === count - 1);
            const spread = count === 1 ? 0 : ((m / (count - 1)) - 0.5) * 0.96;
            const distM = aimDist + ((m % 2 === 0) ? -35 : 55);
            const tx = clamp(this.hero.x + Math.cos(baseAng + spread) * distM, ARENA_BOX.minX + 36, ARENA_BOX.maxX - 36);
            const ty = clamp(this.hero.y + Math.sin(baseAng + spread) * distM, ARENA_BOX.minY + 20, ARENA_BOX.maxY - 20);
            const dly = (0.22 + m * 0.10) * delayScale + (isApoc ? 0.12 : 0);
            this.skyMeteors.push({
              x: tx, y: ty, delay: dly, maxDelay: dly,
              radius: Math.round(impactRad * (isApoc ? 1.65 : 1.0)),
              dmg: Math.round(meteorDmg * (isApoc ? 1.9 : 1.0)),
              leaveFireCrater: skillT >= 3, isApocalypse: isApoc,
              chainJumps: chainAdd > 0 ? Math.min(6, chainAdd) : 0,
              forkCfg, vortexCfg: m === 0 ? vortexCfg : null,
              color: isApoc ? "#fde047" : spell.color, opts
            });
          }
        } else {
          for (let m = 0; m < count; m++) {
            const isApoc = (skillT >= 5 && m === count - 1);
            const picked = m === 0 ? mainTarget : (this.enemies.length > 0 ? this.enemies[Math.floor(this.rng() * this.enemies.length)] : mainTarget);
            const tx = clamp((picked ? picked.x : mainTarget.x) + (m === 0 ? 0 : (this.rng() - 0.5) * 120), ARENA_BOX.minX + 36, ARENA_BOX.maxX - 36);
            const ty = clamp((picked ? picked.y : mainTarget.y) + (m === 0 ? 0 : (this.rng() - 0.5) * 70), ARENA_BOX.minY + 20, ARENA_BOX.maxY - 20);
            const dly = (0.25 + m * 0.13) * delayScale + (isApoc ? 0.14 : 0);
            this.skyMeteors.push({
              x: tx, y: ty, delay: dly, maxDelay: dly,
              radius: Math.round(impactRad * (isApoc ? 1.65 : 1.0)),
              dmg: Math.round(meteorDmg * (isApoc ? 1.9 : 1.0)),
              leaveFireCrater: skillT >= 3, isApocalypse: isApoc,
              chainJumps: chainAdd > 0 ? Math.min(6, chainAdd) : 0,
              forkCfg, vortexCfg: m === 0 ? vortexCfg : null,
              color: isApoc ? "#fde047" : spell.color, opts
            });
          }
        }
        if (cursedCfg) {
          this.spawnCursedZone(mainTarget.x, mainTarget.y, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, spell.color);
        }
      } else if (spell.id === "light_beam") {
        // Signature Skill: Promień Światła — EPIC ±90° Solar Prism Refraction + Full 8-Delivery Matrix!
        const tierExtraBeams = skillT >= 5 ? 2 : 0;
        const count = Math.min(9, 1 + tierExtraBeams + multiAdd);
        const baseAng = Math.atan2((mainTarget.y - 36) - (this.hero.y - 46), mainTarget.x - this.hero.x);
        const beamLen = hasPierce ? 1750 : 1550;
        const beamHalfW = Math.round(40 * (skillT >= 2 ? 1.35 : 1.0) * (hasPierce ? 1.35 : 1.0) * st.aoeMult * aoeBonus);
        const beamDmg = Math.round(rawDmg * pierceMul * (skillT >= 2 ? 1.15 : 1.0) * (hasPierce ? 1.25 : 1.0));
        const beamHits = [];
        const firedBeams = [];
        const fireBeam = (ang, recordForRefract = true) => {
          const x1 = this.hero.x + Math.cos(ang) * 20;
          const y1 = this.hero.y - 44 + Math.sin(ang) * 20;
          const x2 = x1 + Math.cos(ang) * beamLen;
          const y2 = y1 + Math.sin(ang) * beamLen;
          this.beams.push({ x1, y1, x2, y2, width: beamHalfW * 1.15, color: spell.color, life: 0.36, maxLife: 0.36 });
          let firstHit = null;
          let firstDist = Infinity;
          for (const e of [...this.enemies]) {
            const dLine = this._pointToSegDist(e.x, e.y - e.size * 0.35, x1, y1, x2, y2);
            if (dLine <= beamHalfW + e.size * 0.28) {
              this.damageEnemy(e, beamDmg, opts, st);
              if (beamHits.length < 4) beamHits.push({ e, ang });
              const dOrigin = Math.hypot(e.x - x1, (e.y - e.size * 0.35) - y1);
              if (dOrigin < firstDist) { firstDist = dOrigin; firstHit = e; }
            }
          }
          for (const tm of [...this.totems]) {
            if (this._pointToSegDist(tm.x, tm.y - 28, x1, y1, x2, y2) <= beamHalfW + 28) {
              this.damageTotem(tm, beamDmg);
            }
          }
          if (recordForRefract) firedBeams.push({ ang, x1, y1, firstHit });
        };
        for (let i = 0; i < count; i++) {
          const spread = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * 0.42;
          fireBeam(baseAng + spread, true);
        }
        // T3: Krzyż Światła — additional reverse beam (180°)!
        if (skillT >= 3) {
          fireBeam(baseAng + Math.PI, false);
        }
        // Synergy: del_fork — EACH beam (up to 4 refractions) splits at ±90° into massive Solar Sub-Beams + Solar Prism Explosion!
        let firstRefractPos = null;
        if (forkCfg) {
          const maxRefract = Math.min(4, firedBeams.length);
          const subLen = hasPierce ? 760 : 540;
          const backLen = hasPierce ? 520 : 380;
          const subHalfW = Math.round(beamHalfW * (hasPierce ? 0.92 : 0.76));
          const prismDmg = Math.max(2, Math.round(beamDmg * (forkCfg.dmgRatio || 0.6) * 0.95));
          const prismRad = Math.round(145 * st.aoeMult * aoeBonus);
          for (let bi = 0; bi < maxRefract; bi++) {
            const fb = firedBeams[bi];
            const rx = fb.firstHit
              ? fb.firstHit.x
              : clamp(fb.x1 + Math.cos(fb.ang) * 340, ARENA_BOX.minX + 45, ARENA_BOX.maxX - 45);
            const ry = fb.firstHit
              ? (fb.firstHit.y - (fb.firstHit.size || 60) * 0.35)
              : clamp(fb.y1 + Math.sin(fb.ang) * 340, ARENA_BOX.minY + 40, ARENA_BOX.maxY - 40);
            if (!firstRefractPos) firstRefractPos = { x: rx, y: ry };

            const subSpecs = [
              { ang: fb.ang + Math.PI / 2, len: subLen },
              { ang: fb.ang - Math.PI / 2, len: subLen }
            ];
            if (forkCfg.count >= 3) {
              subSpecs.push({ ang: fb.ang + Math.PI, len: backLen });
            }
            for (const sub of subSpecs) {
              const sx2 = rx + Math.cos(sub.ang) * sub.len;
              const sy2 = ry + Math.sin(sub.ang) * sub.len;
              this.beams.push({ x1: rx, y1: ry, x2: sx2, y2: sy2, width: subHalfW * 1.15, color: "#fef08a", isSubBeam: true, life: 0.34, maxLife: 0.34 });
              for (const e of [...this.enemies]) {
                if (this._pointToSegDist(e.x, e.y - e.size * 0.35, rx, ry, sx2, sy2) <= subHalfW + e.size * 0.28) {
                  this.damageEnemy(e, prismDmg, opts, st);
                }
              }
              for (const tm of [...this.totems]) {
                if (this._pointToSegDist(tm.x, tm.y - 28, rx, ry, sx2, sy2) <= subHalfW + 28) {
                  this.damageTotem(tm, prismDmg);
                }
              }
            }
            // Solar Prism Explosion at refraction epicenter!
            this.spawnVfxSprite("fire_wave", rx, ry, { radius: prismRad * 1.18, life: 0.72 });
            this.particles.push({ kind: "ring", x: rx, y: ry, radius: 18, maxRadius: prismRad, color: "#fef08a", spellId: spell.id, life: 0.38, maxLife: 0.38 });
            this.spawnBurst(rx, ry, "#fef08a", 12);
            for (const e of [...this.enemies]) {
              if (dist(rx, ry, e.x, e.y - e.size * 0.35) <= prismRad) {
                this.damageEnemy(e, prismDmg, opts, st);
              }
            }
            this.damageTotemsInArea(rx, ry, prismRad, prismDmg);
          }
          this.triggerShake(0.14, 4.5);
        }
        // T5 Sąd Niebios OR Synergy del_nova unleashes a 360° Solar Nova + 6 radial mini-beams around hero!
        if (hasNova || skillT >= 5) {
          const rad = Math.round((185 + novaBonus) * st.aoeMult * aoeBonus);
          const cx = this.hero.x, cy = this.hero.y - 25;
          const novaDmg = Math.round(rawDmg * 0.62 * pierceMul);
          this.spawnVfxSprite("fire_wave", cx, cy, { radius: rad * 1.15, life: 0.66 });
          this.particles.push({ kind: "ring", x: cx, y: cy, radius: 20, maxRadius: rad, color: "#fcd34d", spellId: spell.id, life: 0.36, maxLife: 0.36 });
          this.spawnBurst(cx, cy, "#fde047", 12);
          for (const e of [...this.enemies]) {
            if (dist(cx, cy, e.x, e.y - 25) <= rad) this.damageEnemy(e, novaDmg, opts, st);
          }
          this.damageTotemsInArea(cx, cy, rad, novaDmg);
          if (hasNova) {
            const miniLen = Math.round((380 + novaBonus) * st.aoeMult);
            const miniDmg = Math.max(2, Math.round(beamDmg * 0.55));
            for (let k = 0; k < 6; k++) {
              const rAng = baseAng + (Math.PI * 2 * k) / 6;
              const rx2 = cx + Math.cos(rAng) * miniLen;
              const ry2 = cy + Math.sin(rAng) * miniLen;
              this.beams.push({ x1: cx, y1: cy, x2: rx2, y2: ry2, width: 24, color: "#fef08a", isSubBeam: true, life: 0.30, maxLife: 0.30 });
              for (const e of [...this.enemies]) {
                if (this._pointToSegDist(e.x, e.y - e.size * 0.35, cx, cy, rx2, ry2) <= 24 + e.size * 0.25) {
                  this.damageEnemy(e, miniDmg, opts, st);
                }
              }
            }
          }
        }
        // Synergy: del_chain fires visible golden Laser Prism Reflections jumping across enemies!
        if (chainAdd > 0) {
          const hitSet = new Set();
          let curr = beamHits[0]?.e || mainTarget;
          let px = curr ? curr.x : (this.hero.x + this.hero.facing * 24);
          let py = curr ? (curr.y - (curr.size || 60) * 0.35) : (this.hero.y - 44);
          if (curr) hitSet.add(curr.id);
          let next = null, bestD = 420;
          for (const cand of this.enemies) {
            if (hitSet.has(cand.id) || cand.hp <= 0) continue;
            const d = dist(px, py, cand.x, cand.y - (cand.size || 60) * 0.35);
            if (d < bestD) { bestD = d; next = cand; }
          }
          curr = next;
          const reflBase = Math.max(2, Math.round(beamDmg * 0.62));
          for (let j = 0; j < chainAdd && curr; j++) {
            hitSet.add(curr.id);
            const cy = curr.y - (curr.size || 60) * 0.35;
            this.beams.push({ x1: px, y1: py, x2: curr.x, y2: cy, width: 22, color: "#fef08a", isSubBeam: true, life: 0.28, maxLife: 0.28 });
            this.lightningBolts.push({ x1: px, y1: py, x2: curr.x, y2: cy, color: "#fde047", life: 0.22, maxLife: 0.22 });
            this.spawnBurst(curr.x, cy, "#fef08a", 7);
            const reflDmg = Math.max(2, Math.round(reflBase * Math.pow(0.9, j)));
            if (curr.isTotem) this.damageTotem(curr, reflDmg);
            else this.damageEnemy(curr, reflDmg, opts, st);
            px = curr.x; py = cy;
            next = null; bestD = 420;
            for (const cand of this.enemies) {
              if (hitSet.has(cand.id) || cand.hp <= 0) continue;
              const d = dist(px, py, cand.x, cand.y - (cand.size || 60) * 0.35);
              if (d < bestD) { bestD = d; next = cand; }
            }
            curr = next;
          }
        }
        // Synergy: del_vortex opens a Solar Gravity Singularity at impact/refraction point!
        if (vortexCfg) {
          const vx = firstRefractPos ? firstRefractPos.x : (beamHits[0]?.e ? beamHits[0].e.x : mainTarget.x);
          const vy = firstRefractPos ? firstRefractPos.y : (beamHits[0]?.e ? beamHits[0].e.y : mainTarget.y);
          this.spawnGravityVortex(vx, vy, vortexCfg, opts, st);
        }
        if (cursedCfg) {
          this.spawnCursedZone(mainTarget.x, mainTarget.y, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, spell.color);
        }
      } else if (spell.id === "blood_magic") {
        // Signature Skill: Krwawa Kosa — T2 (+25% size, +3% leech), T3 (2 scythes), T4 (returning +45% dmg & 2× Bleed), T5 (3 scythes + Blood Nova 360°)!
        const tierExtra = skillT >= 5 ? 2 : skillT >= 3 ? 1 : 0;
        const count = Math.min(9, 1 + tierExtra + multiAdd);
        const baseAng = Math.atan2((mainTarget.y - 36) - (this.hero.y - 46), mainTarget.x - this.hero.x);
        const scytheDmg = Math.round((count > 1 ? rawDmg * 0.85 : rawDmg) * pierceMul);
        const scytheRad = Math.round((hasPierce ? 22 : 19) * (skillT >= 2 ? 1.25 : 1.0));
        for (let i = 0; i < count; i++) {
          const spread = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * 0.46;
          this.spawnHeroProjectile(mainTarget, {
            ...opts,
            angle: baseAng + spread,
            speed: hasPierce ? 700 : 620,
            dmg: scytheDmg,
            color: spell.color,
            radius: scytheRad,
            pierce: true,
            maxHits: 20,
            boomerang: true,
            returnDmgMul: skillT >= 4 ? 1.45 : 1.0,
            returnDoubleBleed: skillT >= 4,
            chainOnHit: chainAdd,
            forkConfig: forkCfg,
            vortexConfig: i === 0 ? vortexCfg : null,
            cursedConfig: i === 0 ? cursedCfg : null,
            life: 1.75
          });
        }
        // T5 Krwawy Żniwiarz OR Synergy del_nova unleashes a 360° Blood Nova (corpse_boom sheet) around hero!
        if (hasNova || skillT >= 5) {
          const rad = Math.round((195 + novaBonus) * st.aoeMult * aoeBonus);
          const cx = this.hero.x, cy = this.hero.y - 25;
          const novaDmg = Math.round(rawDmg * 0.65 * pierceMul);
          this.spawnVfxSprite("corpse_boom", cx, cy, { radius: rad * 1.12, life: 0.66 });
          this.particles.push({ kind: "ring", x: cx, y: cy, radius: 20, maxRadius: rad, color: "#e11d48", spellId: spell.id, life: 0.38, maxLife: 0.38 });
          this.spawnBurst(cx, cy, "#f43f5e", 14);
          for (const e of [...this.enemies]) {
            if (dist(cx, cy, e.x, e.y - 25) <= rad) this.damageEnemy(e, novaDmg, opts, st);
          }
          this.damageTotemsInArea(cx, cy, rad, novaDmg);
        }
        // Synergy: del_chain fires jumping crimson blood-lightning bolts!
        if (chainAdd > 0) {
          this._castBonusChainBolts(this.hero.x, this.hero.y - 44, chainAdd, Math.max(2, Math.round(rawDmg * 0.55 * pierceMul)), "#f43f5e", opts, st, mainTarget);
        }
        if (cursedCfg) {
          this.spawnCursedZone(mainTarget.x, mainTarget.y, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, spell.color);
        }
      } else if (hasNova || spell.id === "arcane_nova" || (spell.id === "splash" && !hasExplicitDelivery)) {
        // Nova / Shockwave 360° (default for Fala Tajemna & Lodowy Rozbłysk!)
        const stackedNova = (spell.id === "arcane_nova" || spell.id === "splash") && hasNova;
        let tierRadMul = 1.0;
        if (spell.id === "splash") tierRadMul = skillT >= 5 ? 1.35 : skillT >= 2 ? 1.24 : 1.0;
        else if (spell.id === "arcane_nova" && skillT >= 2) tierRadMul = 1.25;
        const radius = Math.round((205 + (stackedNova ? (skillT * 20 + novaBonus) : (hasNova ? novaBonus : skillT * 20))) * tierRadMul * st.aoeMult * aoeBonus);
        const novaDmg = Math.round(rawDmg * pierceMul * (stackedNova ? 1.15 : 1.0));
        const cx = this.hero.x;
        const cy = this.hero.y - 25;
        if (spell.id === "splash" && (skillT >= 5 || hasNova)) {
          this.spawnVfxSprite("frost_nova", cx, cy, { radius: radius * 1.15, life: 0.82 });
          if (stackedNova && multiAdd > 0) {
            this.particles.push({ kind: "ring", x: cx, y: cy, radius: 14, maxRadius: Math.round(radius * 0.72), color: "#67e8f9", spellId: spell.id, life: 0.45, maxLife: 0.45 });
          }
        } else if (spell.id === "fireball") {
          this.spawnVfxSprite("fire_wave", cx, cy, { radius: radius * 1.12, life: 0.68 });
        } else {
          if (spell.id === "arcane_nova") {
            this.spawnVfxSprite("arcane_nova", cx, cy, { radius: radius * 1.12, life: 0.68 });
            if (stackedNova && multiAdd > 0) {
              this.particles.push({ kind: "ring", x: cx, y: cy, radius: 16, maxRadius: Math.round(radius * 0.70), color: "#c084fc", spellId: spell.id, life: 0.45, maxLife: 0.45 });
            }
          } else {
            this.particles.push({ kind: "ring", x: cx, y: cy, radius: 22, maxRadius: radius, color: spell.color, spellId: spell.id, life: 0.72, maxLife: 0.72 });
          }
        }
        this.spawnBurst(cx, cy, spell.color, 14);
        this.triggerShake(0.11, 3.5);
        this.playSound("death_boom");
        let novaHits = 0;
        const hitTargets = [];
        for (const e of [...this.enemies]) {
          if (dist(cx, cy, e.x, e.y - 25) <= radius) {
            novaHits++;
            if (hitTargets.length < 3) hitTargets.push(e);
            this.damageEnemy(e, novaDmg, opts, st);
            if (spell.id === "arcane_nova") e.vx += (e.x >= cx ? 1 : -1) * (hasPierce ? 240 : 185);
          }
        }
        this.damageTotemsInArea(cx, cy, radius, novaDmg);
        // Poison Orb + del_nova also drops 3 toxic puddles around the nova!
        if (spell.id === "poison_orb") {
          for (let k = 0; k < 3; k++) {
            const pa = (Math.PI * 2 * k) / 3;
            this.poisonClouds.push({
              x: clamp(cx + Math.cos(pa) * 95, ARENA_BOX.minX + 30, ARENA_BOX.maxX - 30),
              y: clamp(cy + 20 + Math.sin(pa) * 65, ARENA_BOX.minY + 20, ARENA_BOX.maxY - 20),
              element: "poison", radius: 88 * st.aoeMult, dps: Math.max(8, Math.round(novaDmg * 0.4)), life: 3.2, maxLife: 3.2, tick: 0
            });
          }
        }
        // T4 Arcane Nova: Kradzież Mocy — hitting >= 3 foes restores +4 Mana!
        if (spell.id === "arcane_nova" && skillT >= 4 && novaHits >= 3) {
          this.hero.mana = Math.min(this.hero.maxMana, this.hero.mana + 4);
          this.addFloatingText(this.hero.x, this.hero.y - 118, "+4 MANA", "#a78bfa", 15, 0.85);
        }
        // T3 Arcane Nova: Echo Tajemne (0.35s delayed 2nd wave at 60% dmg)
        if (spell.id === "arcane_nova" && skillT >= 3) {
          this.aftershocks.push({
            x: cx, y: cy + 25, radius, dmg: Math.max(2, Math.round(novaDmg * 0.60)), timer: 0.35,
            vfxKey: "arcane_nova", color: "#c084fc", sfx: "arcane", opts
          });
        }
        // T4 Splash: Wtórna Fala Zimy (0.35s delayed 2nd wave at 65% dmg)
        if (spell.id === "splash" && skillT >= 4) {
          this.aftershocks.push({
            x: cx, y: cy + 25, radius, dmg: Math.max(2, Math.round(novaDmg * 0.65)), timer: 0.35,
            vfxKey: "frost_nova", color: "#67e8f9", sfx: "freeze_crystallize", opts
          });
        }
        // T3/T5 Splash (4 or 8 piercing ice spikes) & T5 Arcane Nova (8 radial arcane orbs) & Synergy del_multi!
        let radCount = multiAdd > 0 ? Math.min(8, multiAdd * 2) : 0;
        let radPierce = hasPierce;
        if (spell.id === "splash" && skillT >= 3) {
          radCount = Math.max(radCount, skillT >= 5 ? 8 : 4);
          radPierce = true;
        }
        if (spell.id === "arcane_nova" && skillT >= 5) {
          radCount = Math.max(radCount, 8);
        }
        if (radCount > 0) {
          const radDmg = Math.max(2, Math.round(rawDmg * 0.55 * pierceMul));
          for (let i = 0; i < radCount; i++) {
            const ang = (Math.PI * 2 * i) / radCount;
            this.spawnHeroProjectile(mainTarget, {
              ...opts,
              angle: ang,
              speed: radPierce ? 620 : 520,
              dmg: radDmg,
              color: spell.color,
              radius: 13,
              pierce: radPierce,
              chainOnHit: chainAdd,
              forkConfig: forkCfg,
              aoeRadius: radPierce ? 0 : 68 * st.aoeMult * aoeBonus
            });
          }
        }
        // Synergy: del_pierce on arcane_nova unleashes 3 piercing arcane lances toward mainTarget!
        if (hasPierce && spell.id === "arcane_nova") {
          const baseAng = Math.atan2((mainTarget.y - 36) - (this.hero.y - 46), mainTarget.x - this.hero.x);
          for (const off of [-0.18, 0, 0.18]) {
            this.spawnHeroProjectile(mainTarget, {
              ...opts, angle: baseAng + off, speed: 680, dmg: Math.max(2, Math.round(rawDmg * 0.52 * pierceMul)),
              color: spell.color, radius: 14, pierce: true, chainOnHit: chainAdd, forkConfig: forkCfg, life: 1.4
            });
          }
        }
        // Synergy: del_chain fires jumping bolts from the nova epicenter!
        if (chainAdd > 0) {
          this._castBonusChainBolts(cx, cy - 12, chainAdd, Math.max(2, Math.round(rawDmg * 0.55 * pierceMul)), spell.color, opts, st, mainTarget);
        }
        // Synergy: del_fork erupts ±32° splinters outward from hit targets (or toward mainTarget)!
        if (forkCfg) {
          if (hitTargets.length > 0) {
            for (const ht of hitTargets) {
              const ang = Math.atan2((ht.y - 36) - cy, ht.x - cx);
              this._spawnForkSplinters(ht.x, ht.y - ht.size * 0.35, ang, forkCfg, opts, st, ht.id);
            }
          } else {
            const ang = Math.atan2((mainTarget.y - 36) - cy, mainTarget.x - cx);
            this._spawnForkSplinters(cx, cy, ang, forkCfg, opts, st, null);
          }
        }
        // Synergy: del_vortex opens a Gravity Singularity at mainTarget!
        if (vortexCfg) {
          this.spawnGravityVortex(mainTarget.x, mainTarget.y, vortexCfg, opts, st);
        }
        if (cursedCfg) {
          this.spawnCursedZone(mainTarget.x, mainTarget.y, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, spell.color);
        }
      } else if (spell.id === "spark" && hasPierce) {
        // Signature Skill: Błyskawica + Przebijająca Linia — Piercing Railgun Lightning Beam (+ Chain + Fork + Multi)!
        const railCount = Math.min(5, 1 + multiAdd);
        const baseAng = Math.atan2((mainTarget.y - 36) - (this.hero.y - 46), mainTarget.x - this.hero.x);
        const beamLen = 1380;
        const beamHalfW = Math.round(32 * (st.aoeMult || 1) * aoeBonus);
        const railDmg = Math.round(rawDmg * pierceMul);
        const railHits = [];
        for (let i = 0; i < railCount; i++) {
          const spread = railCount === 1 ? 0 : ((i / (railCount - 1)) - 0.5) * 0.42;
          const ang = baseAng + spread;
          const x1 = this.hero.x + Math.cos(ang) * 20;
          const y1 = this.hero.y - 44 + Math.sin(ang) * 20;
          const x2 = x1 + Math.cos(ang) * beamLen;
          const y2 = y1 + Math.sin(ang) * beamLen;
          this.beams.push({ x1, y1, x2, y2, width: beamHalfW * 1.1, color: "#38bdf8", isSubBeam: true, life: 0.30, maxLife: 0.30 });
          this.lightningBolts.push({ x1, y1, x2: mainTarget.x, y2: mainTarget.y - 26, color: "#fde047", life: 0.24, maxLife: 0.24 });
          for (const e of [...this.enemies]) {
            if (this._pointToSegDist(e.x, e.y - e.size * 0.35, x1, y1, x2, y2) <= beamHalfW + e.size * 0.28) {
              this.damageEnemy(e, railDmg, opts, st);
              if (railHits.length < 3) railHits.push({ e, ang });
            }
          }
          for (const tm of [...this.totems]) {
            if (this._pointToSegDist(tm.x, tm.y - 28, x1, y1, x2, y2) <= beamHalfW + 28) {
              this.damageTotem(tm, railDmg);
            }
          }
        }
        if (chainAdd > 0) {
          const anchor = railHits[0]?.e || mainTarget;
          this._castBonusChainBolts(anchor.x, anchor.y - 28, chainAdd, Math.max(2, Math.round(railDmg * 0.58)), "#fde047", opts, st, anchor);
        }
        if (forkCfg) {
          if (railHits.length > 0) {
            for (const rh of railHits.slice(0, 2)) {
              this._spawnSparkForkArcs(rh.e.x, rh.e.y - (rh.e.size || 60) * 0.35, rh.ang, forkCfg, opts, st, rh.e.id);
            }
          } else {
            this._spawnSparkForkArcs(mainTarget.x, mainTarget.y - 28, baseAng, forkCfg, opts, st, mainTarget.id);
          }
        }
        if (vortexCfg) {
          this.spawnGravityVortex(mainTarget.x, mainTarget.y, vortexCfg, opts, st);
        }
        if (cursedCfg) {
          this.spawnCursedZone(mainTarget.x, mainTarget.y, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, spell.color);
        }
      } else if ((chainAdd > 0 && (spell.id === "spark" || (!hasPierce && multiAdd === 0))) || (spell.id === "spark" && multiAdd === 0 && !hasPierce && !hasNova && delOrbitMaxT === 0)) {
        // Chain Lightning — T2 (+2 jumps, +25% range), T3 (2 parallel forks), T4 (final target Lightning Burst 130px 75%), T5 (+4 jumps & 35% per-hit burst)!
        const baseJumps = spell.id === "spark" ? (skillT * 2 + (skillT >= 5 ? 4 : skillT >= 2 ? 2 : 0)) : 0;
        const jumps = Math.min(18, 2 + baseJumps + chainAdd + multiAdd);
        const jumpRange = (spell.id === "spark" && skillT >= 2) ? 475 : 380;
        const forks = (spell.id === "spark")
          ? Math.min(5, ((skillT >= 3) ? 2 : 1) + (chainAdd > 0 ? multiAdd : 0))
          : 1;
        const chainDmg = Math.round(rawDmg * pierceMul);
        const forkTargets = [];
        for (let f = 0; f < forks; f++) {
          const hitSet = new Set();
          let curr = mainTarget;
          if (f > 0 && this.enemies.length > f) {
            const alt = this.enemies.filter((e) => e.id !== mainTarget.id && e.hp > 0)[f - 1];
            if (alt) curr = alt;
          }
          let lastTarget = curr;
          let px = this.hero.x + this.hero.facing * 24;
          let py = this.hero.y - 48;
          for (let j = 0; j < jumps && curr; j++) {
            hitSet.add(curr.id);
            lastTarget = curr;
            const cy = curr.y - (curr.size || 70) * 0.35;
            this.lightningBolts.push({ x1: px, y1: py, x2: curr.x, y2: cy, color: spell.color, life: 0.26, maxLife: 0.26 });
            const hitDmg = Math.round(chainDmg * Math.pow(0.92, j));
            if (curr.isTotem) this.damageTotem(curr, hitDmg);
            else this.damageEnemy(curr, hitDmg, opts, st);
            if (forkCfg && forkTargets.length < 3 && !curr.isTotem) {
              forkTargets.push({ x: curr.x, y: cy, ang: Math.atan2(cy - py, curr.x - px), id: curr.id });
            }
            if (j === 0 && spell.id === "poison_orb" && !curr.isTotem) {
              this.poisonClouds.push({ x: curr.x, y: curr.y, element: "poison", radius: 85 * st.aoeMult, dps: Math.max(8, Math.round(hitDmg * 0.42)), life: 3.0, maxLife: 3.0, tick: 0 });
            } else if (j === 0 && spell.id === "fireball" && !curr.isTotem) {
              this.spawnVfxSprite("fire_wave", curr.x, cy, { radius: 88, life: 0.45 });
              for (const o of [...this.enemies]) {
                if (o.id !== curr.id && dist(curr.x, curr.y, o.x, o.y) <= 85) this.damageEnemy(o, Math.round(hitDmg * 0.52), { ...opts, allowCrit: false }, st);
              }
            }
            // T5 Władca Gromów: 35% chance on every hit for mini Lightning Burst!
            if (spell.id === "spark" && skillT >= 5 && !curr.isTotem && this.rng() < 0.35) {
              this.spawnVfxSprite("lightning_burst", curr.x, cy, { radius: 115, life: 0.45 });
              const bDmg = Math.max(2, Math.round(chainDmg * 0.55));
              for (const o of [...this.enemies]) {
                if (o.id !== curr.id && dist(curr.x, curr.y, o.x, o.y) <= 115) {
                  this.damageEnemy(o, bDmg, { ...opts, allowCrit: false }, st);
                }
              }
            }
            px = curr.x;
            py = cy;
            let next = null, bestD = jumpRange;
            for (const cand of this.enemies) {
              if (hitSet.has(cand.id)) continue;
              const d = dist(px, py, cand.x, cand.y - cand.size * 0.35);
              if (d < bestD) { bestD = d; next = cand; }
            }
            curr = next;
          }
          // T4 Przeciążenie Burzy: final chain target erupts in a 130px Lightning Burst (75% DMG)!
          if (spell.id === "spark" && skillT >= 4 && lastTarget && !lastTarget.isTotem) {
            this.spawnVfxSprite("lightning_burst", lastTarget.x, lastTarget.y - 24, { radius: 135, life: 0.54 });
            const burstDmg = Math.max(2, Math.round(chainDmg * 0.75));
            for (const o of [...this.enemies]) {
              if (dist(lastTarget.x, lastTarget.y, o.x, o.y) <= 130) {
                this.damageEnemy(o, burstDmg, { ...opts, allowCrit: false }, st);
              }
            }
          }
        }
        if (forkCfg) {
          for (const ft of forkTargets) {
            if (spell.id === "spark") this._spawnSparkForkArcs(ft.x, ft.y, ft.ang, forkCfg, opts, st, ft.id);
            else this._spawnForkSplinters(ft.x, ft.y, ft.ang, forkCfg, opts, st, ft.id);
          }
        }
        if (vortexCfg) {
          this.spawnGravityVortex(mainTarget.x, mainTarget.y, vortexCfg, opts, st);
        }
        if (cursedCfg) {
          this.spawnCursedZone(mainTarget.x, mainTarget.y, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, spell.color);
        }
      } else {
        // Projectile spells: Kula Ognia (T2..T5), Kula Trucizny (T2..T5), or any spell with del_single / del_multi / del_pierce / del_fork / del_vortex (+ del_chain)!
        let tierExtra = 0;
        if (spell.id === "fireball" || spell.id === "poison_orb") {
          tierExtra = skillT >= 5 ? 2 : skillT >= 3 ? 1 : 0;
        }
        const count = Math.min(11, 1 + tierExtra + multiAdd);
        const projDmg = hasPierce ? Math.round(rawDmg * pierceMul) : (count > 1 ? Math.round(rawDmg * 0.85) : rawDmg);
        const baseAng = Math.atan2((mainTarget.y - 36) - (this.hero.y - 46), mainTarget.x - this.hero.x);
        const fbRadMul = (spell.id === "fireball") ? (skillT >= 5 ? 1.50 : skillT >= 2 ? 1.25 : 1.0) : 1.0;
        const poolRadMul = (spell.id === "poison_orb") ? (skillT >= 5 ? 1.45 : skillT >= 2 ? 1.25 : 1.0) : 1.0;
        const poolDur = (spell.id === "poison_orb" && skillT >= 2) ? 5.0 : 3.4;
        const defaultAoe = spell.element === "fire"
          ? 105 * fbRadMul
          : spell.id === "poison_orb"
            ? 110 * poolRadMul
            : spell.id === "splash"
              ? 92
              : spell.id === "spark"
                ? 76
                : 58;
        for (let i = 0; i < count; i++) {
          const spread = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * 0.46;
          this.spawnHeroProjectile(mainTarget, {
            ...opts,
            angle: baseAng + spread,
            speed: hasPierce ? 680 : spell.id === "poison_orb" ? 440 : 560,
            dmg: projDmg,
            color: spell.color,
            radius: hasPierce ? 16 : spell.id === "poison_orb" ? 17 : 14,
            pierce: hasPierce,
            chainOnHit: chainAdd,
            spawnPoisonPool: spell.id === "poison_orb",
            poolRadiusMul: poolRadMul,
            poolDuration: poolDur,
            poolApplySunder: spell.id === "poison_orb" && skillT >= 4,
            fireShrapnel: spell.id === "fireball" && skillT >= 4,
            forkConfig: forkCfg,
            vortexConfig: i === 0 ? vortexCfg : null,
            cursedConfig: i === 0 ? cursedCfg : null,
            aoeRadius: defaultAoe * st.aoeMult * aoeBonus
          });
        }
        if (cursedCfg) {
          this.spawnCursedZone(mainTarget.x, mainTarget.y, cursedCfg.radius, cursedCfg.duration, cursedCfg.amp, spell.color);
        }
        // T5 Fireball: Supernowa Piekieł — erupts a 360° Fire Wave around hero!
        if (spell.id === "fireball" && skillT >= 5) {
          const rad = Math.round(180 * st.aoeMult * aoeBonus);
          const cx = this.hero.x, cy = this.hero.y - 25;
          const waveDmg = Math.max(2, Math.round(rawDmg * 0.58 * pierceMul));
          this.spawnVfxSprite("fire_wave", cx, cy, { radius: rad * 1.15, life: 0.66 });
          this.spawnBurst(cx, cy, "#fb923c", 14);
          for (const e of [...this.enemies]) {
            if (dist(cx, cy, e.x, e.y - 25) <= rad) this.damageEnemy(e, waveDmg, opts, st);
          }
          this.damageTotemsInArea(cx, cy, rad, waveDmg);
        }
      }

      // Staff Class Passive (arcane_echo): 25% chance to immediately echo every spell cast (at 72% power, 0 mana)!
      if (!castOpts.isEcho && st.weaponClass === "staff" && this.rng() < 0.25) {
        this.addFloatingText(this.hero.x, this.hero.y - 122, "✨ ECHO MAGII!", "#c084fc", 17, 0.9);
        this.tryCastSpellSlot(slot, st, this.pickTarget(), { isEcho: true, forceFreeCast: true });
      }
      return true;
    }

    _castBonusChainBolts(originX, originY, jumps, baseDmg, color, opts, st, preferredTarget) {
      const hitSet = new Set();
      let curr = preferredTarget || null;
      if (!curr || curr.hp <= 0) {
        let bestD = 420;
        for (const cand of this.enemies) {
          const d = dist(originX, originY, cand.x, cand.y - cand.size * 0.35);
          if (d < bestD) { bestD = d; curr = cand; }
        }
      }
      let px = originX, py = originY;
      for (let j = 0; j < jumps && curr; j++) {
        hitSet.add(curr.id);
        const cy = curr.y - (curr.size || 70) * 0.35;
        this.lightningBolts.push({ x1: px, y1: py, x2: curr.x, y2: cy, color: color || "#fde047", life: 0.26, maxLife: 0.26 });
        if (curr.isTotem) this.damageTotem(curr, Math.round(baseDmg * Math.pow(0.9, j)));
        else this.damageEnemy(curr, Math.round(baseDmg * Math.pow(0.9, j)), opts, st);
        px = curr.x;
        py = cy;
        let next = null, bestD = 360;
        for (const cand of this.enemies) {
          if (hitSet.has(cand.id)) continue;
          const d = dist(px, py, cand.x, cand.y - cand.size * 0.35);
          if (d < bestD) { bestD = d; next = cand; }
        }
        curr = next;
      }
    }

    _pointToSegDist(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1, dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      if (len2 < 1e-6) return Math.hypot(px - x1, py - y1);
      const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }

    updateOrbitals(dt, st) {
      if (!this.orbitSlotHitCd) this.orbitSlotHitCd = new Map();
      for (let i = this.orbitals.length - 1; i >= 0; i--) {
        const o = this.orbitals[i];
        o.life -= dt;
        o.angle += o.angularSpeed * dt;
        o.x = this.hero.x + Math.cos(o.angle) * o.radius;
        o.y = this.hero.y - 34 + Math.sin(o.angle) * o.radius * 0.58;
        if (o.life <= 0) { this.orbitals.splice(i, 1); continue; }
        const ownerKey = o.ownerSlotId || (Number.isInteger(o.slotIdx) ? `slot_${o.slotIdx}` : (o.spellId || "orb"));
        const hitIcd = Number.isFinite(o.hitIcd) ? o.hitIcd : (o.isBlade ? 0.22 : 0.25);
        for (const e of [...this.enemies]) {
          const slotEnemyKey = `${ownerKey}:${e.id}`;
          const lastSlotHit = this.orbitSlotHitCd.get(slotEnemyKey);
          if (lastSlotHit !== undefined && (this.time - lastSlotHit) < hitIcd) continue;
          if (dist(o.x, o.y, e.x, e.y - e.size * 0.35) <= e.size * 0.34 + 22) {
            this.orbitSlotHitCd.set(slotEnemyKey, this.time);
            if (o.hitCdMap) o.hitCdMap.set(e.id, this.time);
            this.damageEnemy(e, o.dmg, o.opts || {}, st);
            if (!o._contactFxAt || (this.time - o._contactFxAt) >= 0.35) {
              o._contactFxAt = this.time;
              if (o.spellId === "light_beam") {
                const beamTarget = this.enemies.find((nb) => nb.id !== e.id && nb.hp > 0 && dist(o.x, o.y, nb.x, nb.y) <= 260) || e;
                const bx2 = beamTarget.x;
                const by2 = beamTarget.y - (beamTarget.size || 60) * 0.35;
                this.beams.push({ x1: o.x, y1: o.y, x2: bx2, y2: by2, width: 18, color: "#fef08a", isSubBeam: true, life: 0.22, maxLife: 0.22 });
                this.spawnBurst(bx2, by2, "#fef08a", 6);
                if (beamTarget.id !== e.id) {
                  this.damageEnemy(beamTarget, Math.max(2, Math.round(o.dmg * 0.45)), { ...(o.opts || {}), allowCrit: false }, st);
                }
              } else if (o.isMeteorOrb || o.spellId === "fireball") {
                this.spawnVfxSprite("fire_wave", o.x, o.y, { radius: 66, life: 0.36 });
                for (const nb of [...this.enemies]) {
                  if (nb.id !== e.id && dist(o.x, o.y, nb.x, nb.y) <= 64) {
                    this.damageEnemy(nb, Math.max(2, Math.round(o.dmg * 0.48)), { ...(o.opts || {}), allowCrit: false }, st);
                  }
                }
              } else if (o.spellId === "spark") {
                const nb = this.enemies.find((c) => c.id !== e.id && c.hp > 0 && dist(o.x, o.y, c.x, c.y) <= 240);
                if (nb) {
                  this.lightningBolts.push({ x1: o.x, y1: o.y, x2: nb.x, y2: nb.y - (nb.size || 60) * 0.35, color: "#fde047", life: 0.24, maxLife: 0.24 });
                  this.damageEnemy(nb, Math.max(2, Math.round(o.dmg * 0.48)), { ...(o.opts || {}), allowCrit: false }, st);
                }
              } else if (o.spellId === "splash") {
                this.particles.push({ kind: "ring", x: o.x, y: o.y, radius: 10, maxRadius: 78, color: "#67e8f9", life: 0.26, maxLife: 0.26 });
                for (const nb of [...this.enemies]) {
                  if (dist(o.x, o.y, nb.x, nb.y) <= 80) nb.chillTimer = Math.max(nb.chillTimer || 0, 2.5);
                }
              } else if (o.spellId === "poison_orb") {
                const orbClouds = this.poisonClouds.filter((c) => c && c.isOrbitalPuddle).length;
                if (orbClouds < 6) {
                  this.poisonClouds.push({ x: o.x, y: o.y + 10, element: "poison", isOrbitalPuddle: true, radius: 66, dps: Math.max(6, Math.round(o.dmg * 0.45)), life: 2.2, maxLife: 2.2, tick: 0 });
                }
              } else if (o.spellId === "arcane_nova") {
                this.spawnBurst(o.x, o.y, "#c084fc", 5);
                if (!e.isDummy) e.vx += (e.x >= this.hero.x ? 1 : -1) * 70;
              } else if (o.spellId === "heal") {
                this.hero.barrier = Math.min(this.hero.maxHp * 0.35, this.hero.barrier + 1);
                this.spawnBurst(o.x, o.y, "#86efac", 4);
              }
            }
            if ((o.chainAdd || 0) > 0 && (!o._lastChainAt || (this.time - o._lastChainAt) >= 0.45)) {
              o._lastChainAt = this.time;
              this._castBonusChainBolts(o.x, o.y, Math.min(3, o.chainAdd), Math.max(2, Math.round(o.dmg * 0.52)), o.color, o.opts || {}, st, e);
            }
            if (o.forkCfg && (!o._lastForkAt || (this.time - o._lastForkAt) >= 0.35)) {
              o._lastForkAt = this.time;
              const tangentAng = o.angle + Math.PI * 0.5;
              this._spawnForkSplinters(o.x, o.y, tangentAng, o.forkCfg, o.opts || {}, st, e.id);
            }
          }
        }
        for (const tm of [...this.totems]) {
          const slotTotemKey = `${ownerKey}:totem_${tm.id}`;
          const lastTotemHit = this.orbitSlotHitCd.get(slotTotemKey);
          if (lastTotemHit !== undefined && (this.time - lastTotemHit) < Math.max(hitIcd, 0.30)) continue;
          if (dist(o.x, o.y, tm.x, tm.y - 28) <= 44) {
            this.orbitSlotHitCd.set(slotTotemKey, this.time);
            if (o.hitCdMap) o.hitCdMap.set(tm.id, this.time);
            this.damageTotem(tm, o.dmg);
          }
        }
      }
    }

    updateSkyMeteors(dt, st) {
      for (let i = this.skyMeteors.length - 1; i >= 0; i--) {
        const m = this.skyMeteors[i];
        m.delay -= dt;
        if (m.delay <= 0) {
          this.skyMeteors.splice(i, 1);
          this.spawnVfxSprite("meteor_drop", m.x, m.y - 22, { radius: m.radius * (m.isApocalypse ? 1.42 : 1.28), life: m.isApocalypse ? 0.78 : 0.58 });
          this.spawnBurst(m.x, m.y - 12, m.color, m.isApocalypse ? 24 : 16);
          this.triggerShake(m.isApocalypse ? 0.28 : 0.16, m.isApocalypse ? 8 : 5);
          this.playSound("death_boom");
          if (m.isApocalypse) {
            this.addFloatingText(m.x, m.y - 82, "☄️ METEOR APOKALIPSY!", "#fde047", 21, 1.15);
          }
          for (const e of [...this.enemies]) {
            if (dist(m.x, m.y, e.x, e.y) <= m.radius) {
              this.damageEnemy(e, m.dmg, m.opts || {}, st);
            }
          }
          this.damageTotemsInArea(m.x, m.y, m.radius, m.dmg);
          // T3+ Meteor Rain (Ogniste Kratery): leaves burning fire crater on floor for 2.6s!
          if (m.leaveFireCrater) {
            this.poisonClouds.push({
              x: m.x, y: m.y,
              element: "fire",
              radius: Math.round(m.radius * 0.72),
              dps: Math.max(8, Math.round(m.dmg * 0.35)),
              life: 2.6, maxLife: 2.6, tick: 0
            });
          }
          // Synergy: del_chain on meteor_rain bounces secondary mini-meteor + arcs magma-lightning bolts!
          if ((m.chainJumps || 0) > 0 && !m.isMiniBounce) {
            const bounceTarget = this.enemies.find((e) => e.hp > 0 && dist(m.x, m.y, e.x, e.y) <= 340);
            if (bounceTarget) {
              this.skyMeteors.push({
                x: bounceTarget.x,
                y: bounceTarget.y,
                delay: 0.22,
                maxDelay: 0.22,
                radius: Math.max(70, Math.round(m.radius * 0.72)),
                dmg: Math.max(2, Math.round(m.dmg * 0.62)),
                leaveFireCrater: false,
                isApocalypse: false,
                isMiniBounce: true,
                chainJumps: 0,
                color: "#fb923c",
                opts: m.opts
              });
            }
            this._castBonusChainBolts(m.x, m.y - 18, m.chainJumps, Math.max(2, Math.round(m.dmg * 0.48)), m.color || "#fb923c", m.opts || {}, st, null);
          }
          // Synergy: del_fork erupts ±32° blazing lava boulders + fiery blast from meteor crater!
          if (m.forkCfg && !m.isMiniBounce) {
            const outAng = Math.atan2(m.y - this.hero.y, m.x - this.hero.x);
            this.spawnVfxSprite("fire_wave", m.x, m.y - 16, { radius: Math.round(m.radius * 0.95), life: 0.46 });
            this._spawnForkSplinters(m.x, m.y - 14, outAng, { ...m.forkCfg, color: "#fb923c" }, m.opts || {}, st, null);
          }
          // Synergy: del_vortex opens a Gravity Singularity sucking mobs into the crater!
          if (m.vortexCfg) {
            this.spawnGravityVortex(m.x, m.y, m.vortexCfg, m.opts || {}, st);
          }
        }
      }
    }

    updateBeams(dt) {
      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) this.beams.splice(i, 1);
      }
    }

    _spawnSparkForkArcs(originX, originY, baseAngle, forkCfg, opts, st, excludeEnemyId = null) {
      if (!forkCfg) return;
      const deg32 = (32 * Math.PI) / 180;
      const deg90 = Math.PI / 2;
      const arcOffsets = forkCfg.count >= 3 ? [-deg90, 0, deg90] : [-deg32, deg32];
      const arcDmg = Math.max(2, Math.round(forkCfg.splinterDmg * 0.85));
      for (const off of arcOffsets) {
        const ang = baseAngle + off;
        let hitTarget = null;
        let bestScore = Infinity;
        for (const cand of this.enemies) {
          if (!cand || cand.hp <= 0 || cand.id === excludeEnemyId) continue;
          const cy = cand.y - (cand.size || 60) * 0.35;
          const d = dist(originX, originY, cand.x, cy);
          if (d <= 280) {
            const cAng = Math.atan2(cy - originY, cand.x - originX);
            const diff = Math.abs(Math.atan2(Math.sin(cAng - ang), Math.cos(cAng - ang)));
            if (diff <= 0.85 && d < bestScore) { bestScore = d; hitTarget = cand; }
          }
        }
        const tx = hitTarget ? hitTarget.x : originX + Math.cos(ang) * 210;
        const ty = hitTarget ? (hitTarget.y - (hitTarget.size || 60) * 0.35) : originY + Math.sin(ang) * 210;
        this.lightningBolts.push({ x1: originX, y1: originY, x2: tx, y2: ty, color: "#fde047", life: 0.28, maxLife: 0.28 });
        if (hitTarget) {
          this.damageEnemy(hitTarget, arcDmg, opts, st);
        }
      }
      this._spawnForkSplinters(originX, originY, baseAngle, { ...forkCfg, color: "#fde047" }, { ...opts, element: "lightning" }, st, excludeEnemyId);
    }

    _spawnForkSplinters(originX, originY, baseAngle, forkCfg, opts, st, excludeEnemyId = null) {
      if (!forkCfg) return;
      const deg32 = (32 * Math.PI) / 180;
      const offsets = forkCfg.count >= 3 ? [-deg32, 0, deg32] : [-deg32, deg32];
      this.particles.push({ kind: "fork_starburst", x: originX, y: originY, radius: 14, maxRadius: 46, color: forkCfg.color || opts.spellColor || "#38bdf8", life: 0.30, maxLife: 0.30 });
      for (const off of offsets) {
        const proj = this.spawnHeroProjectile(null, {
          ...opts,
          startX: originX,
          startY: originY,
          angle: baseAngle + off,
          speed: 690,
          dmg: forkCfg.splinterDmg,
          color: forkCfg.color || opts.spellColor || "#38bdf8",
          radius: 10,
          pierce: false,
          bounces: forkCfg.ricochet || 0,
          isForkSplinter: true,
          aoeRadius: 42,
          life: 0.72
        });
        if (proj && excludeEnemyId !== null && excludeEnemyId !== undefined) {
          proj.hitIds.add(excludeEnemyId);
        }
      }
    }

    spawnGravityVortex(x, y, vortexCfg, opts, st) {
      if (!vortexCfg) return;
      if (!Array.isArray(this.gravityVortexes)) this.gravityVortexes = [];
      while (this.gravityVortexes.length >= 3) this.gravityVortexes.shift();
      const vx = clamp(x, ARENA_BOX.minX + 32, ARENA_BOX.maxX - 32);
      const vy = clamp(y, ARENA_BOX.minY + 24, ARENA_BOX.maxY - 24);
      const dur = vortexCfg.duration || 1.8;
      this.gravityVortexes.push({
        id: this.nextId++,
        x: vx,
        y: vy,
        radius: vortexCfg.radius || 160,
        pulseDmg: vortexCfg.pulseDmg || 10,
        color: vortexCfg.color || "#818cf8",
        life: dur,
        maxLife: dur,
        elapsed: 0,
        pulsesDone: 0,
        opts: opts || {}
      });
      this.spawnBurst(vx, vy - 12, "#a78bfa", 10);
    }

    spawnCursedZone(x, y, radius, duration, amp, color = "#c084fc") {
      if (!Array.isArray(this.cursedZones)) this.cursedZones = [];
      const cx = clamp(x, ARENA_BOX.minX + 24, ARENA_BOX.maxX - 24);
      const cy = clamp(y, ARENA_BOX.minY + 20, ARENA_BOX.maxY - 20);
      const existing = this.cursedZones.find((z) => dist(z.x, z.y, cx, cy) <= 70);
      if (existing) {
        existing.life = Math.max(existing.life, duration);
        existing.maxLife = Math.max(existing.maxLife, duration);
        existing.amp = Math.max(existing.amp, amp);
        existing.radius = Math.max(existing.radius, radius);
        return;
      }
      while (this.cursedZones.length >= 6) this.cursedZones.shift();
      this.cursedZones.push({
        id: this.nextId++,
        x: cx,
        y: cy,
        radius: radius || 145,
        amp: amp || 0.18,
        life: duration || 3.2,
        maxLife: duration || 3.2,
        color
      });
    }

    updatePendingSpellEchoes(dt, st) {
      if (!Array.isArray(this.pendingSpellEchoes) || this.pendingSpellEchoes.length === 0) return;
      for (let i = this.pendingSpellEchoes.length - 1; i >= 0; i--) {
        const eq = this.pendingSpellEchoes[i];
        eq.delay -= dt;
        if (eq.delay <= 0) {
          this.pendingSpellEchoes.splice(i, 1);
          const slot = (Number.isInteger(eq.slotIdx) && this.spellSlots[eq.slotIdx]) || eq.slotRef;
          if (!slot || !slot.unlocked || slot.spellId !== eq.spellId) continue;
          const target = (eq.targetId && this.enemies.find((e) => e.id === eq.targetId && e.hp > 0)) || this.pickTarget();
          if (eq.spellId !== "heal" && !target && this.enemies.length === 0 && this.totems.length === 0) continue;
          this.tryCastSpellSlot(slot, st, target, {
            isEcho: true,
            isEchoRune: true,
            forceFreeCast: true,
            echoDmgMul: eq.echoMult
          });
        }
      }
    }

    updateGravityVortexes(dt, st) {
      if (!Array.isArray(this.gravityVortexes) || this.gravityVortexes.length === 0) return;
      for (let i = this.gravityVortexes.length - 1; i >= 0; i--) {
        const v = this.gravityVortexes[i];
        v.elapsed += dt;
        v.life -= dt;
        const pullRad = v.radius * 1.15;
        for (const e of this.enemies) {
          if (!e || e.hp <= 0) continue;
          const dx = v.x - e.x;
          const dy = v.y - e.y;
          const d = Math.hypot(dx, dy);
          if (d <= pullRad) {
            e.vortexSlowTimer = Math.max(e.vortexSlowTimer || 0, 0.35);
            if (!e.isDummy && d > 18) {
              const pullSpd = e.rarity === "boss" ? 42 : 165;
              const stepPull = Math.min(d - 14, pullSpd * dt);
              const inv = 1 / d;
              const nx = clamp(e.x + dx * inv * stepPull, ARENA_BOX.minX + 12, ARENA_BOX.maxX - 12);
              const ny = clamp(e.y + dy * inv * stepPull, ARENA_BOX.minY + 12, ARENA_BOX.maxY - 12);
              const safe = this.resolveObstacleCollision(nx, ny, clamp((e.size || 100) * 0.22, 18, 36));
              e.x = clamp(safe.x, ARENA_BOX.minX, ARENA_BOX.maxX);
              e.y = clamp(safe.y, ARENA_BOX.minY, ARENA_BOX.maxY);
            }
          }
        }
        const pulseInterval = v.maxLife / 3.2;
        if (v.pulsesDone < 3 && v.elapsed >= (v.pulsesDone + 1) * pulseInterval) {
          v.pulsesDone++;
          this.particles.push({ kind: "ring", x: v.x, y: v.y - 10, radius: 18, maxRadius: v.radius, color: "#a78bfa", life: 0.32, maxLife: 0.32 });
          this.spawnBurst(v.x, v.y - 12, "#818cf8", 8);
          for (const e of [...this.enemies]) {
            if (dist(v.x, v.y, e.x, e.y) <= v.radius) {
              this.damageEnemy(e, v.pulseDmg, { ...(v.opts || {}), source: "spell", isVortexPulse: true }, st);
            }
          }
          this.damageTotemsInArea(v.x, v.y, v.radius, v.pulseDmg);
        }
        if (v.life <= 0) this.gravityVortexes.splice(i, 1);
      }
    }

    updateCursedZones(dt, st) {
      if (!Array.isArray(this.cursedZones) || this.cursedZones.length === 0) return;
      for (let i = this.cursedZones.length - 1; i >= 0; i--) {
        const z = this.cursedZones[i];
        z.life -= dt;
        for (const e of this.enemies) {
          if (!e || e.hp <= 0) continue;
          if (dist(z.x, z.y, e.x, e.y) <= z.radius) {
            e.cursedGroundTimer = Math.max(e.cursedGroundTimer || 0, 0.35);
            e.cursedGroundAmp = Math.max(e.cursedGroundAmp || 0, z.amp);
          }
        }
        if (z.life <= 0) this.cursedZones.splice(i, 1);
      }
    }

    spawnHeroProjectile(target, cfg) {
      if (this.projectiles.length >= 180) {
        if (cfg.isForkSplinter || cfg.isShrapnel) return null;
        const dropIdx = this.projectiles.findIndex((x) => x && (x.isForkSplinter || x.isShrapnel));
        if (dropIdx !== -1) this.projectiles.splice(dropIdx, 1);
        else this.projectiles.shift();
      }
      const sx = Number.isFinite(cfg.startX) ? cfg.startX : (this.hero.x + this.hero.facing * 26);
      const sy = Number.isFinite(cfg.startY) ? cfg.startY : (this.hero.y - 46);
      const ang = Number.isFinite(cfg.angle) ? cfg.angle : Math.atan2((target.y - 36) - sy, target.x - sx);
      const proj = {
        from: "hero",
        x: sx, y: sy,
        vx: Math.cos(ang) * (cfg.speed || 480),
        vy: Math.sin(ang) * (cfg.speed || 480),
        dmg: cfg.dmg,
        color: cfg.color || "#fb923c",
        spellId: cfg.spellId || null,
        element: cfg.element || null,
        radius: cfg.radius || 11,
        pierce: Boolean(cfg.pierce),
        maxHits: cfg.maxHits || (cfg.pierce ? 99 : 1),
        bouncesLeft: cfg.bounces || 0,
        chainOnHit: cfg.chainOnHit || 0,
        boomerang: Boolean(cfg.boomerang),
        returnDmgMul: cfg.returnDmgMul || 1.0,
        returnDoubleBleed: Boolean(cfg.returnDoubleBleed),
        returning: false,
        age: 0,
        spawnPoisonPool: Boolean(cfg.spawnPoisonPool),
        poolRadiusMul: cfg.poolRadiusMul || 1.0,
        poolDuration: cfg.poolDuration || 3.4,
        poolApplySunder: Boolean(cfg.poolApplySunder),
        fireShrapnel: Boolean(cfg.fireShrapnel),
        isShrapnel: Boolean(cfg.isShrapnel),
        forkConfig: cfg.forkConfig || null,
        isForkSplinter: Boolean(cfg.isForkSplinter),
        vortexConfig: cfg.vortexConfig || null,
        cursedConfig: cfg.cursedConfig || null,
        boneSpikeOnHit: Boolean(cfg.boneSpikeOnHit),
        isOvertimeWave: Boolean(cfg.isOvertimeWave),
        maxDist: cfg.maxDist || 0,
        distTraveled: 0,
        sprite: cfg.sprite || null,
        hitIds: new Set(),
        aoeRadius: cfg.aoeRadius || 0,
        life: cfg.life || 2.8,
        opts: cfg
      };
      this.projectiles.push(proj);
      return proj;
    }

    // =========================================================================
    // v0.5.0 2-3 MINUTE DENSE WAVE DIRECTOR + RUNIC SPAWN RIFTS + 6 PHYSICAL EVENTS
    // =========================================================================
    updateWaveDirector(dt) {
      if (this.bossDefeated || this.waveDone || this.breach) return;

      const plan = WAVE_PLAN[this.waveIdx];
      if (!plan) return;

      if (plan.isBossWave) {
        if (!this.bossSpawned && this.enemies.length <= 12) {
          this.spawnMapBoss();
        }
        return;
      }

      const totals = this.getMapTotals();
      const targetQuota = Math.round(plan.quota * totals.packMul);
      const targetRares = plan.rares + (this.waveIdx >= 1 ? Math.ceil(totals.extraRares / 3) : 0);

      // Wave complete?
      if (this.waveKills >= targetQuota) {
        const eventIdx = plan.eventAfter;
        this.waveIdx++;
        this.waveKills = 0;
        this.waveSpawned = 0;
        this.waveRaresSpawned = 0;
        this.waveTimer = 1.0;

        const nextPlan = WAVE_PLAN[this.waveIdx];
        if (nextPlan) {
          const bp = this.getBannerPos();
          this.addFloatingText(bp.x, bp.y, `⚔️ ${nextPlan.title.toUpperCase()}`, "#fef08a", 34, 2.4);
        }
        if (eventIdx && !this.activeMapEvent) {
          const evId = this.mapEventQueue.shift() || "blood_ritual";
          this.spawnPhysicalMapEvent(evId);
        }
        return;
      }

      // v0.7.0 Configurable aliveCap (30-34 base + up to +4 bonus) for 3420x1860 tactical arena
      this.waveTimer -= dt;
      const aliveCap = this.getAliveCap(totals);
      const pendingRiftMobs = (this.spawnRifts || []).reduce((sum, r) => sum + (r.entries ? r.entries.length : 0), 0);
      const effectiveAlive = this.enemies.length + pendingRiftMobs;
      if (this.waveTimer <= 0 && effectiveAlive < aliveCap) {
        const basePack = plan.packMin + Math.floor(this.rng() * (plan.packMax - plan.packMin + 1));
        const room = Math.max(4, aliveCap - effectiveAlive);
        const count = Math.min(room, clamp(Math.round(basePack * totals.packMul), 4, 12));
        const needRare = this.waveRaresSpawned < targetRares && this.waveSpawned >= Math.floor(targetQuota * 0.25);
        this.spawnPack(count, plan.magicChance, needRare, plan.bothSides);
        if (needRare) this.waveRaresSpawned++;
        this.waveSpawned += count;
        this.waveTimer = this.enemies.length < 10 ? Math.min(1.3, plan.interval * 0.55) : plan.interval;
      }
    }

    scaleEnemy(arch, rarity) {
      const totals = this.getMapTotals();
      const diff = this.getDifficulty();
      // v0.7.1 Rebalanced mLvl Scaling:
      // Keeps flat item iLvl curve, while making mid/endgame mLvl 25–60–100 genuinely dangerous & un-stompable by underleveled heroes!
      const baseMLvl = this.getMapMonsterLevel(this.tier, this.difficulty);
      const mLvl = Math.max(1, baseMLvl + (rarity === "boss" ? 2 : rarity === "rare" ? 1 : 0));
      const d = Math.max(0, mLvl - 1);
      const hpScale = (1 + d * 0.075) * Math.pow(1.038, d);
      const dEarly = Math.min(d, 49);
      const dLate = Math.max(0, d - 49);
      const dmgScale = (1 + dEarly * 0.072 + dLate * 0.028) * Math.pow(1.0160, dEarly) * Math.pow(1.0082, dLate);
      const xpScale = (1 + d * 0.058) * (diff.xpMul || 1.0);
      const archXpRatio = (arch.xp || 8) / 8;

      const baseNormalDmg = 16 + Math.min(18, d * 0.55);
      const baseBossDmg = 36 + Math.min(20, d * 0.62);
      // v0.8.0 Fewer, stronger tactical mobs (~35% fewer per wave, +38% HP, +10% DMG, +43% XP)
      let hp = 132 * hpScale * arch.hpMul * totals.mobHp * (1 + this.waveIdx * 0.13);
      let dmg = baseNormalDmg * dmgScale * arch.dmgMul * totals.mobDmg;
      // v0.7.1: Faster mobs (1.36× base -> up to 1.74× at endgame mLvl) so kiting requires real WASD movement!
      let speed = arch.speed * 1.36 * (1 + Math.min(0.28, d * 0.006)) * totals.mobSpeed;
      let armor = Math.min(0.60, (arch.armor || 0) + (totals.mobArmorAdd || 0));
      let size = Math.round((arch.size || 116) * 1.18);
      let xp = Math.max(10, Math.round(23 * archXpRatio * xpScale));
      let es = 0;
      const mods = [];

      if (rarity === "magic") {
        hp *= 1.72;
        dmg *= 1.22;
        size = Math.round(size * 1.10);
        xp = Math.max(22, Math.round(46 * archXpRatio * xpScale));
        const mod = pick(BLUE_MODS, this.rng);
        mods.push(mod);
        if (mod.speedMul) speed *= mod.speedMul;
        if (mod.dmgMul) dmg *= mod.dmgMul;
        if (mod.armorAdd) armor = Math.min(0.60, armor + mod.armorAdd);
      } else if (rarity === "rare") {
        hp *= 4.1;
        dmg *= 1.44;
        size = arch.role === "commander" ? Math.min(222, Math.round(size * 1.12)) : Math.round(size * 1.26);
        xp = Math.max(54, Math.round(110 * archXpRatio * xpScale));
        const count = this.tier >= 3 ? 2 : (this.rng() < 0.48 ? 2 : 1);
        const pool = [...CHAMPION_MODS];
        for (let i = 0; i < count && pool.length > 0; i++) {
          mods.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
        }
        if (mods.some((m) => m.id === "shield")) es = Math.round(hp * 0.42);
      } else if (rarity === "boss") {
        const gemSealMul = this.hasMapMod("gem_seal") ? 1.35 : 1.0;
        const bossHpModMul = totals.bossHpModMul || 1.0;
        hp = 2700 * hpScale * totals.mobHp * gemSealMul * bossHpModMul;
        dmg = baseBossDmg * dmgScale * totals.mobDmg;
        speed = 122 * (1 + Math.min(0.24, d * 0.005)) * totals.mobSpeed;
        armor = Math.min(0.45, 0.16 + (totals.mobArmorAdd || 0) * 0.5);
        size = 264;
        xp = Math.round(520 * xpScale);
      }

      return { hp: Math.round(hp), maxHp: Math.round(hp), es, maxEs: es, dmg: Math.round(dmg), speed, armor, size, xp, mLvl, mods };
    }

    spawnEnemy(archKey, rarity = "normal", x = null, y = null, extra = {}) {
      const arch = getEnemyDef(archKey);
      const s = this.scaleEnemy(arch, rarity);
      const sx = x !== null ? x : (WORLD_W + 40 + this.rng() * 120);
      const sy = y !== null ? clamp(y, ARENA_BOX.minY, ARENA_BOX.maxY) : (ARENA_BOX.minY + this.rng() * (ARENA_BOX.maxY - ARENA_BOX.minY));
      const alreadyInside = sx >= ARENA_BOX.minX && sx <= ARENA_BOX.maxX;
      const isBossRarity = rarity === "boss";
      const beh = isBossRarity ? null : (arch.behavior || null);
      const customHp = extra.hp ? Math.round(extra.hp) : s.hp;
      const resolvedRole = isBossRarity ? "boss" : (extra.role || arch.role);
      const enemySize = extra.size || s.size;
      const enemySpeed = extra.speed || s.speed;
      const enemyRadius = clamp(Math.round((enemySize || 110) * 0.30), 26, 62);
      const enemyMass = isBossRarity ? 6 : (resolvedRole === "commander" || rarity === "rare" || resolvedRole === "bruiser") ? 2.5 : 1.0;
      const isPressureFlanker = !isBossRarity && (["swarmer", "assassin", "charger", "roller", "volatile_bomber"].includes(resolvedRole) || arch.tacticalRole === "pressure");
      const isPouncer = !isBossRarity && (resolvedRole === "assassin" || resolvedRole === "swarmer" || resolvedRole === "volatile_bomber" || (resolvedRole === "melee" && enemySpeed >= 120));
      const enemy = {
        id: this.nextId++,
        key: arch.key,
        name: extra.name || arch.name,
        role: resolvedRole,
        tacticalRole: isBossRarity ? "boss" : (extra.tacticalRole || arch.tacticalRole || resolvedRole),
        rarity,
        mLvl: extra.mLvl || s.mLvl || this.getMapMonsterLevel(this.tier, this.difficulty),
        isExpansion: Boolean(EXPANSION_ENEMIES[arch.key]),
        sprites: arch.sprites || null,
        behavior: beh,
        x: sx, y: sy, vx: 0,
        lastX: sx, lastY: sy,
        radius: enemyRadius,
        mass: enemyMass,
        slotX: sx,
        slotY: sy,
        slotRing: "inner",
        isPincerInterceptor: isPressureFlanker && this.rng() < 0.60,
        flankSign: this.rng() < 0.5 ? -1 : 1,
        flankAngle: 0.34 + this.rng() * 0.44,
        flankShiftTimer: 2.2 + this.rng() * 2.6,
        enteredArena: alreadyInside,
        facing: sx < this.hero.x ? 1 : -1,
        hp: customHp, maxHp: customHp,
        es: s.es, maxEs: s.maxEs, esRegenDelay: 0,
        dmg: extra.dmg || s.dmg, speed: enemySpeed,
        range: extra.range || arch.range,
        atkCd: extra.atkCd || arch.atkCd,
        atkTimer: 0.6 + this.rng() * 0.8,
        armor: extra.armor !== undefined ? extra.armor : s.armor,
        size: enemySize, xp: s.xp,
        mods: s.mods,
        projColor: (beh && beh.projColor) || arch.projColor || null,
        projSpeed: (beh && beh.projSpeed) || arch.projSpeed || 260,
        projSprite: (beh && beh.projectileSprite) ? "img/projectiles/arrow01.png" : null,
        statusOnHit: isBossRarity ? (extra.statusOnHit || null) : (arch.statusOnHit || (s.mods.find((m) => m.statusOnHit)?.statusOnHit) || null),
        allyHasteAura: isBossRarity ? false : Boolean(arch.allyHasteAura || s.mods.some((m) => m.id === "haste_aura")),
        hasTelegraph: isBossRarity ? false : Boolean(arch.hasTelegraph),
        telegraphTimer: isBossRarity ? 0 : 5.2,
        bossSigTimer: isBossRarity ? 3.0 : 0,
        bossSigIndex: 0,
        summonTimer: 6.0,
        // Anti-kite pounce for assassins / swarmers / fast melee
        pounceCd: isPouncer ? (1.8 + this.rng() * 1.8) : 0,
        pounceWindup: 0,
        pounceTimer: 0,
        pounceDirX: 0,
        pounceDirY: 0,
        pounceTargetX: sx,
        pounceTargetY: sy,
        pounceHitHero: false,
        // Expansion tactical role timers (charger / volatile_bomber / totem_summoner / heavy_ranged / roller / cage_architect / commander)
        chargeCd: beh && resolvedRole === "charger" ? (1.8 + this.rng() * 1.6) : 0,
        chargeTelegraph: 0,
        chargeTimer: 0,
        chargeDirX: 0,
        chargeDirY: 0,
        chargeTargetX: sx,
        chargeTargetY: sy,
        chargeHitHero: false,
        rollCd: beh && resolvedRole === "roller" ? (1.4 + this.rng() * 1.5) : 0,
        rollTelegraph: 0,
        rollTimer: 0,
        rollDirX: 0,
        rollDirY: 0,
        rollTargetX: sx,
        rollTargetY: sy,
        rollSpinAngle: 0,
        rollHitCd: 0,
        rollBouncesLeft: (beh && beh.doubleBounce) ? 2 : 1,
        pinballStunTimer: 0,
        cageCd: beh && resolvedRole === "cage_architect" ? (2.6 + this.rng() * 1.8) : 0,
        _linkedAllies: [],
        _commanderId: null,
        _commanderBuff: null,
        _cmdBarrier: 0,
        _cmdBarrierGranted: false,
        _cmdEsGranted: false,
        raiseCd: (beh && beh.raiseSkeletons) ? (3.5 + this.rng() * 1.8) : 0,
        fuseTimer: 0,
        fuseMax: (beh && beh.fuseSec) || 0.65,
        totemCd: beh && resolvedRole === "totem_summoner" ? (2.2 + this.rng() * 1.4) : 0,
        aimTimer: 0,
        aimMax: (beh && beh.aimSec) || 0.75,
        aimTargetX: sx,
        aimTargetY: sy,
        anim: "idle", animTimer: this.rng(), animLockTimer: 0, walkPhase: 0, hitFlash: 0,
        burnTimer: 0, burnDps: 0,
        poisonStacks: 0, poisonTimer: 0, poisonDpsPerStack: 0,
        bleedStacks: 0, bleedTimer: 0, bleedDps: 0,
        shockTimer: 0,
        sunderStacks: 0, sunderTimer: 0,
        chillTimer: 0, stunTimer: 0,
        bleedAmpTimer: 0,
        frozenChainTimer: 0,
        reactionCooldowns: {},
        lastReactionAt: -99,
        lastReactionId: null,
        reactionTriggeredAt: {},
        isTreasureGoblin: Boolean(extra.isTreasureGoblin),
        isExecutionerTarget: Boolean(extra.isExecutionerTarget),
        goblinTrailTimer: 0.5,
        bossData: extra.bossData || null,
        phase2: false
      };
      this.enemies.push(enemy);
      // Map Mod: Immortal Escort — elites spawn with a protective Shield Totem!
      if (rarity === "rare" && this.hasMapMod("immortal_escort") && this.totems.length < 7) {
        const tx = clamp(sx + 60, ARENA_BOX.minX + 50, ARENA_BOX.maxX - 50);
        const ty = clamp(sy, ARENA_BOX.minY + 30, ARENA_BOX.maxY - 30);
        const tHp = Math.max(45, Math.round(enemy.maxHp * 0.45));
        this.totems.push({
          id: this.nextId++, isTotem: true, ownerId: enemy.id, isShieldTotem: true,
          name: "Totem Tarczy", x: tx, y: ty, size: 80, hp: tHp, maxHp: tHp,
          dmg: 0, radius: 230, pulseInterval: 3.0, pulseTimer: 1.5,
          status: null, allyHasteMul: 1.0, damageReduction: 0.55,
          color: "#60a5fa", life: 24.0, hitFlash: 0
        });
      }
      return enemy;
    }

    spawnPack(count, magicChance, spawnChampion, bothSides) {
      const biome = this.getBiome();
      const isMagic = this.rng() < magicChance;

      const tacticalRoster = (ContentCatalog && typeof ContentCatalog.getBiomeTacticalRoster === "function")
        ? ContentCatalog.getBiomeTacticalRoster(biome.id)
        : biome.mobs.map((k) => getEnemyDef(k));
      const cmdUnits = tacticalRoster.filter((e) => e && (e.role === "commander" || e.tacticalRole === "commander"));
      const cageUnits = tacticalRoster.filter((e) => e && (e.role === "cage_architect" || e.tacticalRole === "cage_architect"));
      const rollerUnits = tacticalRoster.filter((e) => e && (e.role === "roller" || e.tacticalRole === "roller"));
      const specialistUnits = tacticalRoster.filter((e) => e && e.tacticalRole === "specialist");
      const pressureUnits = tacticalRoster.filter((e) => e && e.tacticalRole === "pressure");
      const frontlineUnits = rollerUnits.length > 0 ? rollerUnits : pressureUnits;

      const shadowHunters = this.hasMapMod("shadow_hunters");
      const commandersAlive = this.enemies.filter((e) => e.role === "commander").length;
      const maxCmdAlive = this.tier <= 1 ? 1 : 2;
      let cagesAlive = this.enemies.filter((e) => e.role === "cage_architect").length;
      let specialistsAlive = this.enemies.filter((e) => e.tacticalRole === "specialist").length;
      let kitersAlive = this.enemies.filter((e) => e.behavior && e.behavior.keepDistance > 0).length;
      let cageSpawnedInPack = 0;
      let specSpawnedInPack = 0;
      let commanderSpawnedInPack = false;

      const pickTacticalUnit = (idx) => {
        if (shadowHunters && (rollerUnits.length > 0 || pressureUnits.length > 0) && this.rng() < 0.35) {
          const fastPool = [...rollerUnits, ...pressureUnits];
          return pick(fastPool, this.rng).key;
        }
        if (cageUnits.length > 0 && cageSpawnedInPack === 0 && cagesAlive < 2 && idx === 1 && this.rng() < (this.waveIdx >= 1 ? 0.55 : 0.35)) {
          cageSpawnedInPack++;
          cagesAlive++;
          return pick(cageUnits, this.rng).key;
        }
        if (specialistUnits.length > 0 && specSpawnedInPack < 2 && specialistsAlive < 3 && (idx === 2 || idx === 6)) {
          specSpawnedInPack++;
          specialistsAlive++;
          return pick(specialistUnits, this.rng).key;
        }
        if (pressureUnits.length > 0 && (idx % 4 === 1 || idx % 4 === 3)) {
          const chosenP = pick(pressureUnits, this.rng);
          const isKiter = Boolean(chosenP.behavior && chosenP.behavior.keepDistance > 0);
          if (!isKiter || kitersAlive < (this.tier <= 1 ? 4 : 6)) {
            if (isKiter) kitersAlive++;
            return chosenP.key;
          }
        }
        if (frontlineUnits.length > 0) return pick(frontlineUnits, this.rng).key;
        return pick(biome.mobs, this.rng);
      };

      // v0.7.0: 85% of mobs materialize from obstacle-safe Runic Spawn Rifts (320-560px around hero), 15% from current camera edges!
      const riftRatio = clamp(ARENA_SPAWN_CONFIG.riftRatio ?? 0.85, 0, 1);
      const riftCount = Math.round(count * riftRatio);
      const edgeCount = count - riftCount;
      const numRifts = riftCount > 0 ? Math.min(3, Math.max(1, Math.ceil(riftCount / 8))) : 0;
      const perRift = numRifts > 0 ? Math.ceil(riftCount / numRifts) : 0;
      const biomeColor = biome.boss?.color || "#a855f7";
      const minRiftD = ARENA_SPAWN_CONFIG.riftMinDist || 320;
      const maxRiftD = Math.max(minRiftD + 40, ARENA_SPAWN_CONFIG.riftMaxDist || 560);

      for (let r = 0; r < numRifts; r++) {
        const ang = this.rng() * Math.PI * 2;
        const rad = minRiftD + this.rng() * (maxRiftD - minRiftD);
        const rawRx = clamp(this.hero.x + Math.cos(ang) * rad, ARENA_BOX.minX + 80, ARENA_BOX.maxX - 80);
        const rawRy = clamp(this.hero.y + Math.sin(ang) * rad * 0.72, ARENA_BOX.minY + 55, ARENA_BOX.maxY - 55);
        const safeRift = this.resolveObstacleCollision(rawRx, rawRy, 56, { ignoreCages: true });
        const entries = [];
        const batch = Math.min(perRift, riftCount - r * perRift);
        for (let i = 0; i < batch; i++) {
          let archKey = pickTacticalUnit(i + r * perRift);
          if (!spawnChampion && !commanderSpawnedInPack && cmdUnits.length > 0 && commandersAlive < maxCmdAlive && this.waveIdx >= 1 && r === 0 && i === 0 && this.rng() < 0.34) {
            archKey = pick(cmdUnits, this.rng).key;
            commanderSpawnedInPack = true;
          }
          entries.push({ archKey, rarity: isMagic && r === 0 && i < 3 ? "magic" : "normal" });
        }
        if (entries.length > 0) this.spawnRunicRift(safeRift.x, safeRift.y, entries, biomeColor);
      }

      // Remaining 15% flank from current camera viewport edges (never off-screen world boundaries!)
      for (let i = 0; i < edgeCount; i++) {
        const edgeHint = bothSides ? (i % 2 === 0 ? "left" : "right") : null;
        const pos = this._pickCameraEdgeSpawnPos(edgeHint);
        const archKey = pickTacticalUnit(i + 10);
        this.spawnEnemy(archKey, isMagic && i < 2 ? "magic" : "normal", pos.x, pos.y);
      }
      if (spawnChampion) {
        const champPool = (cmdUnits.length > 0 && commandersAlive < maxCmdAlive)
          ? cmdUnits.map((e) => e.key)
          : (specialistUnits.length > 0 ? specialistUnits.map((e) => e.key) : biome.mobs);
        const rawCx = clamp(this.hero.x + (this.rng() < 0.5 ? 390 : -390), ARENA_BOX.minX + 100, ARENA_BOX.maxX - 100);
        const rawCy = clamp(this.hero.y + (this.rng() - 0.5) * 180, ARENA_BOX.minY + 60, ARENA_BOX.maxY - 60);
        const safeChamp = this.resolveObstacleCollision(rawCx, rawCy, 36, { ignoreCages: true });
        const ch = this.spawnEnemy(pick(champPool, this.rng), "rare", safeChamp.x, safeChamp.y);
        const bp = this.getBannerPos();
        this.addFloatingText(bp.x, bp.y, `⚡ CZEMPION: ${ch.name.toUpperCase()}`, "#facc15", 30, 2.2);
      }
    }

    spawnMapBoss() {
      this.bossSpawned = true;
      this.bossActive = true;
      const biome = this.getBiome();
      const b = biome.boss;
      const rawBx = clamp(this.hero.x + (this.hero.x > WORLD_W * 0.5 ? -460 : 460), ARENA_BOX.minX + 180, ARENA_BOX.maxX - 180);
      const rawBy = clamp(this.hero.y, ARENA_BOX.minY + 90, ARENA_BOX.maxY - 90);
      const safeBoss = this.resolveObstacleCollision(rawBx, rawBy, 64, { ignoreCages: true });
      const bx = safeBoss.x;
      const bossSummonKey = b.summons || biome.mobs[0];
      const boss = this.spawnEnemy(bossSummonKey, "boss", bx, safeBoss.y, {
        name: b.name,
        role: "boss",
        tacticalRole: "boss",
        speed: b.baseSpeed || 115,
        range: b.baseRange || 160,
        atkCd: 1.85,
        size: 248,
        bossData: b
      });
      boss.role = "boss";
      boss.tacticalRole = "boss";
      boss.behavior = null;
      boss.speed = b.baseSpeed || 115;
      boss.range = b.baseRange || 160;
      boss.atkCd = 1.85;
      boss.size = 248;
      boss.anim = "idle";
      boss.animTimer = 0;
      boss.animLockTimer = 0;
      boss.bossSigTimer = 3.0;
      boss.bossSigIndex = 0;
      boss.hasTelegraph = false;
      boss.walkPhase = 0;
      const bp = this.getBannerPos();
      this.addFloatingText(bp.x, bp.y, `☠️ BOSS MAPY: ${b.name.toUpperCase()}!`, b.color, 38, 2.8);
      this.triggerShake(0.4, 8);
      this.playSound("monster");
      this.spawnRunicRift(bx, clamp(boss.y - 60, ARENA_BOX.minY + 40, ARENA_BOX.maxY - 40), [
        { archKey: b.summons, rarity: "magic" },
        { archKey: b.summons, rarity: "normal" },
        { archKey: b.summons, rarity: "normal" },
        { archKey: b.summons, rarity: "normal" }
      ], b.color);
      this.emit("boss_spawned", boss);
    }

    // =========================================================================
    // v0.5.0 6 PHYSICAL ANIMATED MID-MAP ARENA EVENTS (ZERO PAUSING POP-UPS!)
    // =========================================================================
    spawnPhysicalMapEvent(eventId) {
      const cat = (ContentCatalog && ContentCatalog.MAP_EVENTS) ? ContentCatalog.MAP_EVENTS : {};
      const def = cat[eventId] || cat.blood_ritual || { id: eventId, name: "Zdarzenie na Arenie", color: "#f43f5e", durationSec: 18 };
      const cx = clamp(this.hero.x + (this.rng() < 0.5 ? 210 : -210), ARENA_BOX.minX + 240, ARENA_BOX.maxX - 240);
      const cy = clamp(this.hero.y, ARENA_BOX.minY + 140, ARENA_BOX.maxY - 140);
      const bp = this.getBannerPos();

      if (eventId === "blood_ritual") {
        this.activeMapEvent = {
          id: "blood_ritual", name: def.name, color: "#e11d48",
          x: cx, y: cy, radius: 185,
          killsNeeded: 14, killsDone: 0, wave: 1,
          decisionPending: false, decisionTimer: 7.0,
          timeLeft: 26.0, duration: 26.0, spawnTimer: 0.4, bloodStreams: []
        };
        this.addFloatingText(bp.x, bp.y, "🩸 KRĄG RYTUAŁU KRWI — ZABIJAJ W ŚRODKU!", "#fb7185", 30, 2.5);
        this.playSound("totem_spawn");
      } else if (eventId === "storm_obelisk") {
        const pylons = [
          { x: clamp(cx, ARENA_BOX.minX + 140, ARENA_BOX.maxX - 140), y: clamp(cy - 135, ARENA_BOX.minY + 60, ARENA_BOX.maxY - 60), lit: false },
          { x: clamp(cx - 195, ARENA_BOX.minX + 140, ARENA_BOX.maxX - 140), y: clamp(cy + 110, ARENA_BOX.minY + 60, ARENA_BOX.maxY - 60), lit: false },
          { x: clamp(cx + 195, ARENA_BOX.minX + 140, ARENA_BOX.maxX - 140), y: clamp(cy + 110, ARENA_BOX.minY + 60, ARENA_BOX.maxY - 60), lit: false }
        ];
        this.activeMapEvent = {
          id: "storm_obelisk", name: def.name, color: "#38bdf8",
          x: cx, y: cy, pylons, timeLeft: 18.0, duration: 18.0, orbTimer: 1.4
        };
        this.addFloatingText(bp.x, bp.y, "⚡ OBELISK BURZY — DOTKNIJ 3 PYLONY W 18s!", "#38bdf8", 30, 2.5);
        this.playSound("obelisk_zap");
      } else if (eventId === "treasure_goblin") {
        const biome = this.getBiome();
        const evTotals = this.getMapTotals();
        const evMLvl = Math.max(1, this.getMapMonsterLevel(this.tier, this.difficulty) + 1);
        const evD = Math.max(0, evMLvl - 1);
        const evHpScale = (1 + evD * 0.075) * Math.pow(1.038, evD);
        const goblin = this.spawnEnemy(biome.mobs[0], "rare", cx, cy, {
          name: "Złoty Skarbnik",
          role: "goblin",
          hp: Math.round(1120 * evHpScale * evTotals.mobHp),
          dmg: 1,
          speed: 190,
          armor: 0.05,
          size: 98,
          isTreasureGoblin: true
        });
        this.activeMapEvent = {
          id: "treasure_goblin", name: def.name, color: "#facc15",
          x: cx, y: cy, goblinId: goblin.id, timeLeft: 18.0, duration: 18.0
        };
        this.addFloatingText(bp.x, bp.y, "💰 ZŁOTY SKARBNIK — ZŁAP GO ZANIM UCIEKNIE!", "#facc15", 32, 2.5);
        this.playSound("goblin_laugh");
      } else if (eventId === "breach_v2") {
        this.activeMapEvent = {
          id: "breach_v2", name: def.name, color: "#a855f7",
          x: cx, y: cy, radius: 95, maxRadius: 390,
          kills: 0, handsCollected: 0, hands: [],
          timeLeft: 15.0, duration: 15.0, spawnTimer: 0.3, handTimer: 1.5
        };
        this.addFloatingText(bp.x, bp.y, "🌀 WYŁOM OTCHŁANI 2.0 — ZBIERAJ DŁONIE WYŁOMU!", "#d8b4fe", 30, 2.5);
        this.playSound("portal_open");
        this.triggerShake(0.32, 6);
      } else if (eventId === "twin_shrines") {
        const leftX = clamp(cx - 210, ARENA_BOX.minX + 120, ARENA_BOX.maxX - 120);
        const rightX = clamp(cx + 210, ARENA_BOX.minX + 120, ARENA_BOX.maxX - 120);
        this.activeMapEvent = {
          id: "twin_shrines", name: def.name, color: "#2dd4bf",
          x: cx, y: cy, timeLeft: 20.0, duration: 20.0,
          shrines: [
            { id: "frenzy_shrine", name: "Kapliczka Furii (+28% DMG & Tempo 18s)", x: leftX, y: cy, color: "#f97316", claimed: false },
            { id: "bastion_shrine", name: "Kapliczka Bastionu (+45% HP +22% Pancerz 18s)", x: rightX, y: cy, color: "#38bdf8", claimed: false }
          ]
        };
        this.addFloatingText(bp.x, bp.y, "⛩️ BLIŹNIACZE KAPLICZKI — WYBIERZ JEDNĄ BIEGIEM!", "#2dd4bf", 30, 2.5);
        this.playSound("totem_spawn");
      } else {
        // executioner_contract
        const biome = this.getBiome();
        const evTotals = this.getMapTotals();
        const evMLvl = Math.max(1, this.getMapMonsterLevel(this.tier, this.difficulty) + 1);
        const evD = Math.max(0, evMLvl - 1);
        const evHpScale = (1 + evD * 0.075) * Math.pow(1.038, evD);
        const target = this.spawnEnemy(biome.mobs[0], "rare", cx, cy, {
          name: "Cel Egzekutora",
          hp: Math.round(1820 * evHpScale * evTotals.mobHp),
          size: 154,
          isExecutionerTarget: true
        });
        this.activeMapEvent = {
          id: "executioner_contract", name: def.name, color: "#ef4444",
          x: cx, y: cy, targetId: target.id, timeLeft: 15.0, duration: 15.0
        };
        this.addFloatingText(bp.x, bp.y, "🎯 KONTRAKT EGZEKUTORA — ZABIJ CEL W 15s!", "#f87171", 32, 2.5);
        this.playSound("monster");
      }
      this.emit("map_event_started", this.activeMapEvent);
    }

    chooseBloodRitualDecision(pushWave2 = false) {
      const ev = this.activeMapEvent;
      if (!ev || ev.id !== "blood_ritual" || !ev.decisionPending) return false;
      if (pushWave2 && ev.wave === 1) {
        ev.wave = 2;
        ev.decisionPending = false;
        ev.killsDone = 0;
        ev.killsNeeded = 18;
        ev.timeLeft = 22.0;
        ev.spawnTimer = 0.2;
        this.playSound("totem_spawn");
        this.triggerShake(0.28, 6);
        this.addFloatingText(ev.x, ev.y - 95, "🩸 FALA 2 RYTUAŁU — PODWÓJNA NAGRODA!", "#f43f5e", 26, 2.0);
        this.emit("state_changed");
        return true;
      }
      this._completePhysicalEvent(ev, true);
      return true;
    }

    updatePhysicalMapEvent(dt, st) {
      const ev = this.activeMapEvent;
      if (!ev) return;
      ev.timeLeft -= dt;

      if (ev.id === "blood_ritual") {
        // Update blood stream VFX
        for (let i = ev.bloodStreams.length - 1; i >= 0; i--) {
          ev.bloodStreams[i].t += dt * 2.4;
          if (ev.bloodStreams[i].t >= 1) ev.bloodStreams.splice(i, 1);
        }
        if (ev.decisionPending) {
          ev.decisionTimer -= dt;
          if (ev.decisionTimer <= 0) this._completePhysicalEvent(ev, true);
          return;
        }
        ev.spawnTimer -= dt;
        const ritualPending = (this.spawnRifts || []).reduce((sum, r) => sum + (r.entries ? r.entries.length : 0), 0);
        if (ev.spawnTimer <= 0 && (this.enemies.length + ritualPending) < 28) {
          ev.spawnTimer = 1.85;
          const biome = this.getBiome();
          const entries = [];
          for (let k = 0; k < 4; k++) entries.push({ archKey: pick(biome.mobs, this.rng), rarity: k === 0 && ev.wave === 2 ? "magic" : "normal" });
          this.spawnRunicRift(ev.x + (this.rng() - 0.5) * 240, ev.y + (this.rng() - 0.5) * 140, entries, "#e11d48");
        }
        if (ev.killsDone >= ev.killsNeeded) {
          if (ev.wave === 1) {
            ev.decisionPending = true;
            ev.decisionTimer = 7.0;
            this.playSound("ritual_complete");
            this.addFloatingText(ev.x, ev.y - 100, "🍷 KIELICHY PEŁNE! KLIKNIJ [ODBIERZ] LUB [WLEJ WIĘCEJ KRWI]", "#fb7185", 22, 2.5);
            this.emit("ritual_decision", ev);
          } else {
            this._completePhysicalEvent(ev, true);
          }
          return;
        }
        if (ev.timeLeft <= 0) this._completePhysicalEvent(ev, false);
      } else if (ev.id === "storm_obelisk") {
        let litCount = 0;
        for (const p of ev.pylons) {
          if (!p.lit && dist(this.hero.x, this.hero.y, p.x, p.y) <= 58) {
            p.lit = true;
            this.playSound("obelisk_zap");
            this.particles.push({ kind: "ring", x: p.x, y: p.y - 18, radius: 14, maxRadius: 110, color: "#38bdf8", life: 0.35, maxLife: 0.35 });
            this.spawnBurst(p.x, p.y - 24, "#7dd3fc", 14);
            this.addFloatingText(p.x, p.y - 68, "⚡ PYLON AKTYWNY!", "#38bdf8", 20, 1.1);
          }
          if (p.lit) litCount++;
        }
        // Periodic storm lightning orbs from unlit pylons
        ev.orbTimer -= dt;
        if (ev.orbTimer <= 0) {
          ev.orbTimer = 1.9;
          const src = ev.pylons.find((p) => !p.lit) || ev.pylons[0];
          const ang = Math.atan2((this.hero.y - 36) - (src.y - 30), this.hero.x - src.x);
          this.projectiles.push({
            from: "enemy", x: src.x, y: src.y - 30,
            vx: Math.cos(ang) * 240, vy: Math.sin(ang) * 240,
            dmg: Math.max(8, Math.round(this.hero.maxHp * 0.11)),
            color: "#38bdf8", radius: 11, statusOnHit: "shock", life: 3.0
          });
        }
        if (litCount >= 3) {
          // Massive storm detonation inside the triangle!
          this.playSound("obelisk_zap");
          this.triggerShake(0.38, 8);
          this.particles.push({ kind: "ring", x: ev.x, y: ev.y, radius: 24, maxRadius: 340, color: "#38bdf8", life: 0.55, maxLife: 0.55 });
          for (const e of [...this.enemies]) {
            if (dist(ev.x, ev.y, e.x, e.y) <= 340) {
              this.damageEnemy(e, Math.round(e.maxHp * 0.55 + st.spellPower * 3.5), { element: "lightning", applyShock: true, source: "storm_obelisk" }, st);
            }
          }
          this._completePhysicalEvent(ev, true);
          return;
        }
        if (ev.timeLeft <= 0) this._completePhysicalEvent(ev, false);
      } else if (ev.id === "treasure_goblin") {
        const gob = this.enemies.find((e) => e.id === ev.goblinId);
        if (!gob) {
          this._completePhysicalEvent(ev, true);
          return;
        }
        ev.x = gob.x;
        ev.y = gob.y;
        gob.goblinTrailTimer = (gob.goblinTrailTimer || 0.6) - dt;
        if (gob.goblinTrailTimer <= 0) {
          gob.goblinTrailTimer = 0.75;
          this.spawnGoldDrop(gob.x, gob.y, Math.max(4, Math.round(6 + this.tier * 3)));
          if (this.rng() < 0.35) this.playSound("goblin_laugh");
        }
        if (ev.timeLeft <= 0) {
          // Goblin escapes through a golden portal!
          const idx = this.enemies.indexOf(gob);
          if (idx !== -1) this.enemies.splice(idx, 1);
          this.particles.push({ kind: "ring", x: gob.x, y: gob.y - 20, radius: 14, maxRadius: 95, color: "#facc15", life: 0.45, maxLife: 0.45 });
          this.addFloatingText(gob.x, gob.y - 75, "💨 SKARBNIK UCIEKŁ W PORTAL!", "#facc15", 24, 2.0);
          this._completePhysicalEvent(ev, false);
        }
      } else if (ev.id === "breach_v2") {
        const prog = 1 - clamp(ev.timeLeft / ev.duration, 0, 1);
        ev.radius = 95 + Math.sin(prog * Math.PI) * (ev.maxRadius - 95);
        ev.spawnTimer -= dt;
        if (ev.spawnTimer <= 0 && this.enemies.length < 26) {
          ev.spawnTimer = 1.45;
          const biome = this.getBiome();
          const ang = this.rng() * Math.PI * 2;
          const rx = clamp(ev.x + Math.cos(ang) * ev.radius * 0.85, ARENA_BOX.minX + 60, ARENA_BOX.maxX - 60);
          const ry = clamp(ev.y + Math.sin(ang) * ev.radius * 0.55, ARENA_BOX.minY + 50, ARENA_BOX.maxY - 50);
          const entries = [];
          for (let k = 0; k < 4; k++) entries.push({ archKey: pick(biome.mobs, this.rng), rarity: k === 0 && this.rng() < 0.32 ? "magic" : "normal" });
          this.spawnRunicRift(rx, ry, entries, "#a855f7");
        }
        // Spawn Clasped Breach Hands (running over them pops extra loot, Forge Currency & adds +3s!)
        ev.handTimer -= dt;
        if (ev.handTimer <= 0 && ev.hands.length < 3) {
          ev.handTimer = 3.2;
          const ang = this.rng() * Math.PI * 2;
          const r = 70 + this.rng() * Math.max(80, ev.radius * 0.65);
          ev.hands.push({
            id: this.nextId++,
            x: clamp(ev.x + Math.cos(ang) * r, ARENA_BOX.minX + 80, ARENA_BOX.maxX - 80),
            y: clamp(ev.y + Math.sin(ang) * r * 0.58, ARENA_BOX.minY + 60, ARENA_BOX.maxY - 60),
            age: 0
          });
        }
        for (let i = ev.hands.length - 1; i >= 0; i--) {
          const h = ev.hands[i];
          h.age += dt;
          if (dist(this.hero.x, this.hero.y, h.x, h.y) <= 56) {
            ev.hands.splice(i, 1);
            ev.handsCollected++;
            ev.timeLeft = Math.min(ev.duration + 6, ev.timeLeft + 3.0);
            this.playSound("stash_open");
            this.spawnBurst(h.x, h.y - 16, "#d8b4fe", 14);
            const handMLvl = this.getMapMonsterLevel(this.tier, this.difficulty);
            const { s: handS, diffCurMul: handDiffMul } = this._getForgeCurrencyMultipliers(handMLvl);
            const handAmt = rollStochasticInt(0.65 * handS * handDiffMul, this.rng);
            this.spawnGoldDrop(h.x, h.y, Math.round(16 * (1 + (handMLvl - 1) * 0.12)));
            if (this.rng() < 0.72) {
              if (this.rng() < 0.5) this.spawnEmberDrop(h.x - 16, h.y - 8, handAmt);
              else this.spawnEssenceDrop(h.x + 16, h.y - 8, handAmt);
            }
            if (this.rng() < 0.16) this.spawnItemDrop(h.x, h.y, true, false, 3, null, false, true);
            this.addFloatingText(h.x, h.y - 58, "🖐️ DŁOŃ WYŁOMU (+3s + KUŹNIA)!", "#d8b4fe", 20, 1.4);
          }
        }
        if (ev.timeLeft <= 0) this._completePhysicalEvent(ev, true);
      } else if (ev.id === "twin_shrines") {
        for (const sh of ev.shrines) {
          if (dist(this.hero.x, this.hero.y, sh.x, sh.y) <= 60) {
            sh.claimed = true;
            if (sh.id === "frenzy_shrine") {
              this.hero.shrineFrenzyTimer = 18.0;
              this.hero.speedBuff = Math.max(this.hero.speedBuff, 6.0);
              this.addFloatingText(sh.x, sh.y - 80, "🔥 KAPLICZKA FURII (+28% DMG & TEMPO 18s)!", "#f97316", 24, 2.2);
            } else {
              this.hero.shrineBastionTimer = 18.0;
              this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.round(this.hero.maxHp * 0.45));
              this.hero.lifeFlask = 100;
              this.hero.speedFlask = 100;
              this.addFloatingText(sh.x, sh.y - 80, "🛡️ KAPLICZKA BASTIONU (+45% HP +22% PANCERZ)!", "#38bdf8", 24, 2.2);
            }
            const other = ev.shrines.find((o) => o.id !== sh.id);
            if (other) {
              this.spawnBurst(other.x, other.y - 25, "#94a3b8", 16);
              this.addFloatingText(other.x, other.y - 60, "💥 ROZPADŁA SIĘ!", "#94a3b8", 18, 1.4);
            }
            this.playSound("ritual_complete");
            this.triggerShake(0.24, 5);
            this._completePhysicalEvent(ev, true);
            return;
          }
        }
        if (ev.timeLeft <= 0) this._completePhysicalEvent(ev, false);
      } else if (ev.id === "executioner_contract") {
        const target = this.enemies.find((e) => e.id === ev.targetId);
        if (!target) {
          this._completePhysicalEvent(ev, true);
          return;
        }
        ev.x = target.x;
        ev.y = target.y;
        if (ev.timeLeft <= 0) {
          target.isExecutionerTarget = false;
          this.addFloatingText(target.x, target.y - 95, "⏱️ CZAS KONTRAKTU MINĄŁ!", "#94a3b8", 22, 1.8);
          this._completePhysicalEvent(ev, false);
        }
      }
    }

    _getForgeCurrencyMultipliers(mLvlOverride = null) {
      const mLvl = Math.max(1, Number(mLvlOverride) || this.currentMonsterLevel || this.getMapMonsterLevel(this.tier || 1, this.difficulty || "normal"));
      const s = getCurrencyMLvlScale(mLvl);
      const diffCurMul = this.difficulty === "nightmare" ? 1.55 : this.difficulty === "hard" ? 1.25 : 1.0;
      const rarityBonus = this.mapRarity === "cursed" ? 0.55 : this.mapRarity === "rare" ? 0.30 : this.mapRarity === "magic" ? 0.15 : 0;
      const modsLen = Array.isArray(this.mapMods) ? this.mapMods.length : 0;
      const juiceCurMul = 1 + modsLen * 0.14 + rarityBonus;
      return { mLvl, s, diffCurMul, juiceCurMul, rarityBonus };
    }

    // v0.8.0 Juiced Scaling Breach Reward Calculator (shared by Breach 2.0 & Altar Breach!)
    computeBreachRewards(kills = 0, handsCollected = 0) {
      const totals = this.getMapTotals();
      const breachMLvl = this.getMapMonsterLevel(this.tier, this.difficulty);
      const activeModsCount = (this.mapMods || []).length;
      const { s, diffCurMul, juiceCurMul, rarityBonus } = this._getForgeCurrencyMultipliers(breachMLvl);
      const diffBonus = this.difficulty === "nightmare" ? 0.40 : this.difficulty === "hard" ? 0.20 : 0;
      const juiceMul = 1 + activeModsCount * 0.18 + rarityBonus + diffBonus;
      const score = (Math.max(0, kills) + Math.max(0, handsCollected) * 6) * juiceMul;

      let rankId = "bronze";
      let rankLabel = "Brązowy Wyłom";
      let rankColor = "#d97706";
      let itemCount = 1;
      let extraRarityBonus = 3;
      let gemChance = 0.12;
      let rankMul = 0.75;

      if (score >= 55) {
        rankId = "abyss";
        rankLabel = "WYŁOM OTCHŁANI";
        rankColor = "#f59e0b";
        itemCount = 3;
        extraRarityBonus = 14;
        gemChance = 0.55;
        rankMul = 2.2;
      } else if (score >= 34) {
        rankId = "gold";
        rankLabel = "Złoty Wyłom";
        rankColor = "#facc15";
        itemCount = 2;
        extraRarityBonus = 9;
        gemChance = 0.38;
        rankMul = 1.55;
      } else if (score >= 18) {
        rankId = "silver";
        rankLabel = "Srebrny Wyłom";
        rankColor = "#cbd5e1";
        itemCount = 2;
        extraRarityBonus = 5;
        gemChance = 0.24;
        rankMul = 1.15;
      }

      const goldMult = 1 + Math.min(0.85, ((totals.lootBonus || 0) + (totals.goldBonus || 0)) / 100 * 0.55);
      const totalGold = Math.round((42 + kills * 2.8 + handsCollected * 14) * juiceMul * (1 + (breachMLvl - 1) * 0.085) * goldMult);
      const emberBonusMul = totals.emberBonusMul || 1.0;
      const essenceBonusMul = totals.essenceBonusMul || 1.0;
      const embers = Math.max(1, Math.round(2.2 * s * diffCurMul * juiceCurMul * rankMul * emberBonusMul));
      const essence = Math.max(1, Math.round(2.0 * s * diffCurMul * juiceCurMul * rankMul * essenceBonusMul));
      const finalGemChance = Math.min(0.85, gemChance * (totals.gemBonus || 1) * getGemDropMLvlMul(breachMLvl));

      return {
        rankId,
        rankLabel,
        rankColor,
        juiceMul: Math.round(juiceMul * 100) / 100,
        score: Math.round(score),
        totalGold,
        itemCount,
        extraRarityBonus,
        gemChance: finalGemChance,
        embers,
        essence
      };
    }

    _completePhysicalEvent(ev, success) {
      this.activeMapEvent = null;
      if (!success) {
        this.emit("map_event_ended", { id: ev.id, success: false });
        return;
      }
      this.mapEventsCompleted = (this.mapEventsCompleted || 0) + 1;
      if (ev.id === "breach_v2") this.breachesCleared = (this.breachesCleared || 0) + 1;
      this.trackContractProgress("events_completed", 1, { eventId: ev.id });
      this.trackContractProgress("event_specific_completed", 1, { eventId: ev.id });

      const totals = this.getMapTotals();
      const mult = ev.id === "blood_ritual" && ev.wave === 2 ? 2 : 1;
      const evMLvl = this.getMapMonsterLevel(this.tier, this.difficulty);
      const drops = [];
      let bannerText = `✨ ZDARZENIE UKOŃCZONE: ${ev.name.toUpperCase()}!`;
      let bannerColor = ev.color || "#facc15";

      if (ev.id === "breach_v2") {
        // v0.8.0 Juiced Scaling Breach 2.0 Payout!
        const br = this.computeBreachRewards(ev.kills || 0, ev.handsCollected || 0);
        const goldPiles = Math.min(6, 3 + Math.floor((ev.kills || 0) / 10));
        const perPile = Math.max(10, Math.round(br.totalGold / goldPiles));
        for (let i = 0; i < goldPiles; i++) drops.push({ kind: "gold", amount: perPile });
        // v0.9.1 World Unique chance from Gold / Abyss Breach!
        if (br.rankId === "gold" || br.rankId === "abyss") this.tryDropWorldUnique(ev.x || this.hero.x, (ev.y || this.hero.y) + 20, 0.18);
        for (let i = 0; i < br.itemCount; i++) {
          drops.push({ kind: "item", isElite: true, isBoss: br.rankId === "abyss" && i === 0, extraRarityBonus: br.extraRarityBonus, minRare: true });
        }
        if (this.rng() < br.gemChance) drops.push({ kind: "rune", forceCategory: null });
        if (br.rankId === "abyss" && this.rng() < 0.35) drops.push({ kind: "rune", forceCategory: null });
        drops.push({ kind: "ember", amount: br.embers });
        drops.push({ kind: "essence", amount: br.essence });
        bannerText = `🌀 ${br.rankLabel.toUpperCase()} (${ev.kills || 0} zabitych, ${ev.handsCollected || 0} dłoni) • +${br.embers}🔥 +${br.essence}💎!`;
        bannerColor = br.rankColor;
      } else {
        const goldBase = (ev.id === "treasure_goblin" ? 52 : ev.id === "executioner_contract" ? 42 : 32) * mult;
        const evGoldMult = 1 + Math.min(0.85, ((totals.lootBonus || 0) + (totals.goldBonus || 0)) / 100 * 0.55);
        const totalGold = Math.round(goldBase * (1 + (evMLvl - 1) * 0.085) * evGoldMult);
        for (let i = 0; i < 3 * mult; i++) drops.push({ kind: "gold", amount: Math.max(8, Math.round(totalGold / (3 * mult))) });
        const itemChance = (mult === 2 || ev.id === "treasure_goblin" || ev.id === "executioner_contract") ? 1.0 : 0.65;
        if (this.rng() < itemChance) {
          drops.push({ kind: "item", isElite: true, isBoss: false, extraRarityBonus: ev.id === "executioner_contract" ? 6 : 2, minRare: true });
        }
        const gemRoll = ev.id === "storm_obelisk" ? 0.12 : 0.08;
        const evGemMLvlMul = getGemDropMLvlMul(evMLvl);
        if (this.rng() < gemRoll * (totals.gemBonus || 1) * evGemMLvlMul) {
          drops.push({ kind: "rune", forceCategory: null });
        }
        // v0.9.5 Endgame-scaled Forge Currencies on every Physical Event
        const { s: evS, diffCurMul: evDiffMul, juiceCurMul: evJuiceMul } = this._getForgeCurrencyMultipliers(evMLvl);
        const evEmbers = Math.max(1, Math.round(1.4 * evS * evDiffMul * evJuiceMul * mult * (totals.emberBonusMul || 1)));
        const evEssence = Math.max(1, Math.round(1.2 * evS * evDiffMul * evJuiceMul * mult * (totals.essenceBonusMul || 1)));
        drops.push({ kind: "ember", amount: evEmbers });
        drops.push({ kind: "essence", amount: evEssence });
      }
      this.queueLootFountain(ev.x, ev.y, drops);
      this.playSound(ev.id === "blood_ritual" ? "ritual_complete" : "contract_complete");
      this.particles.push({ kind: "ring", x: ev.x, y: ev.y - 16, radius: 22, maxRadius: 240, color: bannerColor, life: 0.48, maxLife: 0.48 });
      const bp = this.getBannerPos();
      this.addFloatingText(bp.x, bp.y, bannerText, bannerColor, 26, 2.6);
      this.emit("map_event_ended", { id: ev.id, success: true, mult });
    }

    // Mid-map Event (Plain Polish!)
    openMidMapEvent(index) {
      this.state = "altar";
      const choices = [
        {
          id: "greed",
          badge: "OŁTARZ CHCIWOŚCI",
          icon: "🩸",
          color: "#f43f5e",
          title: "Większe Ryzyko, Większy Łup",
          risk: "Wrogowie biją +22% mocniej i są +12% szybsi",
          reward: "+65% Więcej Złota i Sprzętu do końca mapy!",
          apply: () => {
            this.altarBonuses.mobDmg += 0.22;
            this.altarBonuses.mobSpeed += 0.12;
            this.altarBonuses.lootBonus += 65;
            const bp = this.getBannerPos();
            this.addFloatingText(bp.x, bp.y, "🩸 +65% WIĘCEJ ŁUPU!", "#fb7185", 32, 2.2);
          }
        },
        {
          id: "breach",
          badge: "WYŁOM HORDY",
          icon: "🌀",
          color: "#a855f7",
          title: "Otwórz Portal Wyłomu (16s)",
          risk: "Przez 16 sekund z obu stron nadbiega wielka fala potworów!",
          reward: "Szansa na Rzadki Klejnot + Skrzynia Sprzętu + Złoto!",
          apply: () => this.startBreach()
        },
        {
          id: "shrine",
          badge: "BEZPIECZNA KAPLICZKA",
          icon: "✨",
          color: "#38bdf8",
          title: "Błogosławieństwo Kapliczki",
          risk: "Brak dodatkowego ryzyka",
          reward: "Odnawia 45% Życia + pełne Mikstury + Przyspieszenie na 7s!",
          apply: () => {
            this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.round(this.hero.maxHp * 0.45));
            this.hero.lifeFlask = 100;
            this.hero.speedFlask = 100;
            this.hero.speedBuff = 7.0;
            this.addFloatingText(this.hero.x, this.hero.y - 110, "✨ KAPLICZKA: +45% HP I PRZYSPIESZENIE!", "#38bdf8", 22, 2.0);
          }
        }
      ];
      this.activeAltar = { index, choices };
      this.emit("altar_opened", this.activeAltar);
    }

    chooseAltar(id) {
      if (!this.activeAltar) return false;
      const ch = this.activeAltar.choices.find((c) => c.id === id) || this.activeAltar.choices[2];
      this.activeAltar = null;
      this.state = "running";
      ch.apply();
      this.playSound("totem_spawn");
      this.emit("altar_closed", ch);
      return true;
    }

    startBreach() {
      const bx = clamp(this.hero.x, ARENA_BOX.minX + 240, ARENA_BOX.maxX - 240);
      const by = clamp(this.hero.y, ARENA_BOX.minY + 110, ARENA_BOX.maxY - 110);
      this.breach = { timeLeft: 16.0, duration: 16.0, x: bx, y: by, kills: 0, spawnTimer: 0.2 };
      const bp = this.getBannerPos();
      this.addFloatingText(bp.x, bp.y, "🌀 WYŁOM OTWARTY! PRZETRWAJ 16 SEKUND!", "#d8b4fe", 34, 2.5);
      this.triggerShake(0.35, 7);
    }

    updateBreach(dt) {
      this.breach.timeLeft -= dt;
      this.breach.spawnTimer -= dt;
      if (this.breach.spawnTimer <= 0 && this.enemies.length < 28) {
        const biome = this.getBiome();
        const breachPool = biome.mobs.filter((m) => getEnemyDef(m).role !== "commander");
        for (let i = 0; i < 6; i++) {
          const edge = i % 2 === 0 ? "left" : "right";
          const pos = this._pickCameraEdgeSpawnPos(edge);
          this.spawnEnemy(pick(breachPool.length ? breachPool : biome.mobs, this.rng), i === 1 && this.rng() < 0.35 ? "magic" : "normal", pos.x, pos.y);
        }
        this.breach.spawnTimer = 1.35;
      }
      if (this.breach.timeLeft <= 0) {
        const { kills, x, y } = this.breach;
        this.breach = null;
        this.breachesCleared = (this.breachesCleared || 0) + 1;

        // v0.8.0 Juiced Scaling Breach Loot Explosion (4 ranks: Brąz / Srebro / Złoto / Otchłań!)
        const br = this.computeBreachRewards(kills, 0);
        if (br.rankId === "gold" || br.rankId === "abyss") this.tryDropWorldUnique(x, y + 20, 0.18);
        const bp = this.getBannerPos();
        this.addFloatingText(bp.x, bp.y, `🌀 ${br.rankLabel.toUpperCase()} (${kills} zabitych) • +${br.embers}🔥 +${br.essence}💎!`, br.rankColor, 26, 2.8);

        this.particles.push({ kind: "ring", x, y: y - 16, radius: 24, maxRadius: 280, color: "#c084fc", life: 0.55, maxLife: 0.55 });
        this.particles.push({ kind: "ring", x, y: y - 16, radius: 14, maxRadius: 205, color: br.rankColor, life: 0.45, maxLife: 0.45 });
        this.spawnBurst(x, y - 24, "#d8b4fe", 20);
        this.spawnBurst(x, y - 24, br.rankColor, 16);
        this.triggerShake(0.42, 8);
        this.playSound("coins");

        const goldPiles = Math.min(6, 4 + Math.floor(kills / 10));
        const perPile = Math.max(10, Math.round(br.totalGold / goldPiles));
        const drops = [];
        for (let i = 0; i < goldPiles; i++) drops.push({ kind: "gold", amount: perPile });
        for (let i = 0; i < br.itemCount; i++) {
          drops.push({ kind: "item", isElite: true, isBoss: br.rankId === "abyss" && i === 0, extraRarityBonus: br.extraRarityBonus, minRare: true });
        }
        if (this.rng() < br.gemChance) drops.push({ kind: "rune", forceCategory: null });
        if (br.rankId === "abyss" && this.rng() < 0.35) drops.push({ kind: "rune", forceCategory: null });
        drops.push({ kind: "ember", amount: br.embers });
        drops.push({ kind: "essence", amount: br.essence });
        this.queueLootFountain(x, y, drops);
      }
    }

    // Active Tactical Controls (v0.9.5 Anti-Cheese Guard + Rebalanced Flasks!)
    triggerGuard() {
      if (this.state !== "running" && this.state !== "altar") return false;
      if (this.hero.guardCd > 0) return false;
      let st = this.getHeroStats();
      this.hero.guardMaxCd = st.guardMaxCd || 8.5;
      this.hero.guardCd = this.hero.guardMaxCd;
      this.hero.guardWindowDuration = 0.55;
      this.hero.guardParryWindow = 0.26;
      this.hero.guardActive = 0.55;
      this.hero.guardElapsed = 0;
      this.hero.guardBlockedHit = false;
      this.hero.guardHitsTaken = 0;
      this.hero.guardGraceTimer = 0;
      // Whiffed guard grants 0 initial Barrier & 0 mob knockback!
      // Daggers Class Passive OR shadow_step trait: Shadow Step speed burst on Guard!
      if (st.weaponClass === "daggers" || this.hasTrait("shadow_step")) {
        this.hero.shadowStepBuff = 2.5;
        this.addFloatingText(this.hero.x, this.hero.y - 135, "💨 KROK CIENIA (+35% BIEGU)!", "#38bdf8", 17, 1.3);
      }
      if (this.equipment.weapon?.uniqueId === "shadow_gargoyle_fangs") {
        this.hero.guaranteedCrits = 3;
        this.addHeroFrenzy(2, 4.0);
      }
      this.setHeroAnim("guard", 0.42);
      this.playSound("block");
      this.triggerShake(0.14, 4);

      const isMagmaShield = this.equipment.shield?.uniqueId === "magma_colossus_aegis";
      const whirlwindGuard = this.hasBreakthrough("sword_whirlwind_guard");
      const guardRad = 120;
      this.particles.push({ kind: "ring", x: this.hero.x, y: this.hero.y - 25, radius: 18, maxRadius: guardRad, color: whirlwindGuard ? "#fb923c" : isMagmaShield ? "#fb923c" : "#facc15", life: 0.30, maxLife: 0.30 });
      if (isMagmaShield) {
        this.spawnVfxSprite("fire_wave", this.hero.x, this.hero.y - 24, { radius: guardRad * 1.15, life: 0.56 });
      }
      const dmg = Math.round(st.attackDmg * (whirlwindGuard ? 0.90 : 0.45));
      for (const e of [...this.enemies]) {
        if (dist(this.hero.x, this.hero.y, e.x, e.y) <= guardRad) {
          this.damageEnemy(e, dmg, { element: isMagmaShield ? "fire" : "physical", source: "guard", applyBurn: isMagmaShield, applyBleed: whirlwindGuard }, st);
        }
      }
      // v0.5.5 / v0.6.1 Rebalanced Item Power: Fala Płomieni Tarczy (guard_fire_wave)
      if (this.hasItemPower("guard_fire_wave")) {
        const pScale = this.getItemPowerScale("guard_fire_wave");
        const waveRad = Math.round(240 * (st.aoeMult || 1));
        const waveDmg = Math.round(Math.max(st.attackDmg, st.spellPower) * 1.05 * pScale);
        this.hero.barrier = Math.min(this.hero.maxHp * 0.45, this.hero.barrier + Math.round(this.hero.maxHp * 0.10));
        this.spawnVfxSprite("fire_wave", this.hero.x, this.hero.y - 26, { radius: waveRad * 1.16, life: 0.86 });
        this.spawnBurst(this.hero.x, this.hero.y - 26, "#fb923c", 16);
        this.triggerShake(0.16, 5);
        this.playSound("death_boom");
        for (const e of [...this.enemies]) {
          if (dist(this.hero.x, this.hero.y, e.x, e.y) <= waveRad) {
            this.damageEnemy(e, waveDmg, { element: "fire", applyBurn: true, source: "power_fire_wave" }, st);
          }
        }
      }
      // v0.5.5 Item Power: Krwawa Fala Pędu (blood_nova_dash) — triggers on [SPACJA] OR [Q]!
      if (this.hasItemPower("blood_nova_dash")) {
        this._triggerBloodNovaDash(st);
      }

      this.damageTotemsInArea(this.hero.x, this.hero.y, guardRad, dmg);
      this.damageCageSegmentsInArea(this.hero.x, this.hero.y, guardRad + 60, 99, st);
      this._checkMeleeBarrels(this.hero.x, this.hero.y, guardRad, st);
      this.fireTrigger("trig_guard", st, this.pickTarget());
      this.addFloatingText(this.hero.x, this.hero.y - 115, whirlwindGuard ? "⚔️ WIRUJĄCA PARADA (360°)!" : "🛡️ PARADA GOTOWA!", "#facc15", 19, 0.9);
      return true;
    }

    _triggerBloodNovaDash(st) {
      const s = st || this.getHeroStats();
      const pScale = this.getItemPowerScale("blood_nova_dash");
      const rad = Math.round(220 * (s.aoeMult || 1));
      const bDmg = Math.round(Math.max(s.attackDmg, s.spellPower) * 1.55 * pScale);
      const healAmt = Math.round(this.hero.maxHp * 0.06);
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + healAmt);
      this.spawnVfxSprite("corpse_boom", this.hero.x, this.hero.y - 26, { radius: rad * 1.14, life: 0.84 });
      this.spawnBurst(this.hero.x, this.hero.y - 26, "#e11d48", 16);
      this.triggerShake(0.16, 5);
      this.playSound("death_boom");
      for (const e of [...this.enemies]) {
        if (dist(this.hero.x, this.hero.y, e.x, e.y) <= rad) {
          this.damageEnemy(e, bDmg, { element: "blood", applyBleed: true, source: "power_blood_nova" }, s);
        }
      }
    }

    useLifeFlask() {
      if ((this.hero.lifeFlaskCd || 0) > 0) return false;
      if (this.hero.lifeFlask < 50) {
        this.addFloatingText(this.hero.x, this.hero.y - 105, "Zabij więcej wrogów, aby naładować miksturę!", "#94a3b8", 16, 1.2);
        return false;
      }
      this.hero.lifeFlask = Math.max(0, this.hero.lifeFlask - 50);
      this.hero.lifeFlaskCd = 1.5;
      const maxHp = this.hero.maxHp || 130;
      const instantHeal = Math.round(maxHp * 0.30);
      this.hero.hp = Math.min(maxHp, this.hero.hp + instantHeal);
      this.hero.lifeFlaskHotTimer = 2.0;
      this.hero.lifeFlaskHotRate = (maxHp * 0.20) / 2.0;
      this.hero.burnTimer = 0;
      this.hero.poisonTimer = 0;
      this.hero.bleedTimer = 0;
      this.setHeroAnim("potion", 0.42);
      this.playSound("potion");
      this.addFloatingText(this.hero.x, this.hero.y - 110, `🧪 +${instantHeal} ŻYCIA (+20% HoT)!`, "#4ade80", 21, 1.3);
      this.spawnBurst(this.hero.x, this.hero.y - 38, "#4ade80", 14);
      return true;
    }

    useSpeedFlask() {
      if ((this.hero.speedFlaskCd || 0) > 0) return false;
      if (this.hero.speedFlask < 50) return false;
      this.hero.speedFlask = Math.max(0, this.hero.speedFlask - 50);
      this.hero.speedBuff = 3.5;
      this.hero.speedBurstTimer = 0.5;
      this.hero.speedFlaskCd = 6.5;
      if (this.hasTrait("shadow_step")) this.hero.shadowStepBuff = 2.5;
      this.setHeroAnim("dash", 0.36);
      this.playSound("potion");
      this.addFloatingText(this.hero.x, this.hero.y - 110, "⚡ PRZYSPIESZENIE (+38% RUCH / +35% ATAK)!", "#38bdf8", 19, 1.3);
      this.spawnBurst(this.hero.x, this.hero.y - 35, "#38bdf8", 14);
      // v0.5.5 Item Power: Krwawa Fala Pędu (blood_nova_dash)
      if (this.hasItemPower("blood_nova_dash")) {
        this._triggerBloodNovaDash(this.getHeroStats());
      }
      return true;
    }

    handleArenaClick(cx, cy) {
      for (let i = this.lootDrops.length - 1; i >= 0; i--) {
        const d = this.lootDrops[i];
        if (Math.abs(cx - d.x) < 48 && Math.abs(cy - d.y) < 48) {
          this.collectLoot(d);
          this.lootDrops.splice(i, 1);
          return { type: "loot" };
        }
      }
      if (this.exitPortal && (dist(cx, cy, this.exitPortal.x, this.exitPortal.y - 42) <= 84 || dist(cx, cy, this.exitPortal.x, this.exitPortal.y) <= 84)) {
        this.triggerExitPortalPrompt();
        return { type: "exit_portal" };
      }
      let best = null, bestD = 85;
      for (const e of this.enemies) {
        const d = dist(cx, cy, e.x, e.y - e.size * 0.35);
        if (d < bestD) { bestD = d; best = e; }
      }
      for (const tm of this.totems) {
        const d = dist(cx, cy, tm.x, tm.y - 30);
        if (d < bestD) { bestD = d; best = tm; }
      }
      if (best) {
        this.hero.focusEnemyId = best.id;
        this.addFloatingText(best.x, best.y - (best.size || 80) * 0.85, "🎯 CEL", "#facc15", 17, 0.9);
        return { type: "focus", enemy: best };
      }
      this.hero.focusEnemyId = null;
      return { type: "clear" };
    }

    _findEquippedByPredicate(fn) {
      const slotNames = {
        weapon: "Broń", offhand: "Druga Ręka", helmet: "Hełm", armor: "Zbroja",
        boots: "Buty", amulet: "Amulet", ring: "Pierścień I", ring2: "Pierścień II"
      };
      const out = [];
      for (const [sk, item] of Object.entries(this.equipment || {})) {
        if (!item) continue;
        if (fn(item, sk)) out.push(`${slotNames[sk] || sk}: «${item.name}»`);
      }
      return out;
    }

    _findChainsWithSupport(supId) {
      const out = [];
      for (let i = 0; i < (this.spellSlots || []).length; i++) {
        const s = this.spellSlots[i];
        if (!s || !s.unlocked || !s.spellId) continue;
        const matched = this.getSlotSupportGems(s).filter((g) => g.gemId === supId);
        if (matched.length > 0) {
          const spName = SPELLS[s.spellId]?.name || s.spellId;
          const tiers = matched.map((g) => `T${g.tier || 1}`).join("+");
          out.push(`Łańcuch #${i + 1} (${spName} • ${tiers})`);
        }
      }
      return out;
    }

    _resolveSourceOrigin(key, subKey) {
      const powerKeyMap = {
        power_frost_nova: "frost_nova_3rd",
        power_chain_lightning: "crit_chain_lightning",
        power_fire_wave: "guard_fire_wave",
        power_corpse_boom: "corpse_explosion_30",
        power_volley: "volley_plus_2",
        power_orbit_blades: "orbiting_blades_proc",
        power_venom_fissure: "venom_fissure_hit",
        power_blood_nova: "blood_nova_dash"
      };
      const hasTraitOnItem = (x, tid) => Boolean(
        x && (
          x.trait?.id === tid ||
          x.secondTrait?.id === tid ||
          (Array.isArray(x.traits) && x.traits.some((t) => t.id === tid))
        )
      );
      const pId = powerKeyMap[key] || powerKeyMap[subKey];
      if (pId) {
        const items = this._findEquippedByPredicate((it) => it.power?.id === pId);
        const pDef = ContentCatalog?.getItemPower?.(pId);
        const desc = pDef?.shortDesc || pDef?.desc || "";
        return items.length > 0
          ? `Przedmiot: ${items.join(", ")}${desc ? ` • ${desc}` : ""}`
          : (desc || "Moc wyposażonego przedmiotu");
      }

      const subOrigins = {
        ice_boom: () => {
          const ch = this._findChainsWithSupport("eff_ice_boom");
          return `Klejnot Wsparcia «Wybuch Lodu»${ch.length ? ` z: ${ch.join(", ")}` : ""} • zamrożeni wrogowie wybuchają przy śmierci`;
        },
        blood_boom: () => {
          const ch = this._findChainsWithSupport("eff_blood_boom");
          return `Klejnot Wsparcia «Krwawa Eksplozja»${ch.length ? ` z: ${ch.join(", ")}` : ""} • krwawiący wrogowie wybuchają przy śmierci`;
        },
        death_detonation: () => {
          const it = this._findEquippedByPredicate((x) => hasTraitOnItem(x, "death_detonation"));
          return `Cecha Sprzętu «Wybuch Śmierci»${it.length ? ` (${it.join(", ")})` : ""} • podpaleni wrogowie eksplodują (6.5% maks. HP)`;
        },
        venom_bloom: () => {
          const it = this._findEquippedByPredicate((x) => hasTraitOnItem(x, "venom_bloom"));
          return `Cecha Sprzętu «Rozkwit Jadu»${it.length ? ` (${it.join(", ")})` : ""} • toksyczny wybuch przy 5 ładunkach Trucizny`;
        },
        trait_nova: () => {
          const it = this._findEquippedByPredicate((x) => hasTraitOnItem(x, "lightning_pulse"));
          return `Cecha Sprzętu «Błyskawiczny Impuls»${it.length ? ` (${it.join(", ")})` : ""} • impuls piorunów co 4. cios bronią`;
        },
        arena_barrel: () => "Interaktywna Beczka Prochu na arenie (zdetonowana atakiem lub zaklęciem)",
        map_meteor: () => "Afiks Mapy «Deszcz Meteorów» — spadające meteory ranią również potwory",
        storm_obelisk: () => "Zdarzenie na mapie «Obelisk Burzy» — wyładowania piorunów po przejęciu",
        bone_spike: () => {
          const it = this._findEquippedByPredicate((x) => x.uniqueId === "skeletal_sovereign_bow");
          return `Unikat Bossa «Taniec Strzał»${it.length ? ` (${it.join(", ")})` : ""} • kościane kolce AoE za trafionym celem`;
        },
        orbital_unique: () => {
          const it = this._findEquippedByPredicate((x) => x.uniqueId);
          return `Moc Unikatu Bossa${it.length ? ` (${it.join(", ")})` : ""} • krążące żywiołowe orbity`;
        },
        warhammer_aftershock: () => {
          const wpn = this.equipment?.weapon;
          return `Pasywka Broni «Wstrząs Sejsmiczny»${wpn ? ` (${wpn.name})` : ""} • fala uderzeniowa Młota Dwuręcznego`;
        },
        tadek_wave: () => {
          const it = this._findEquippedByPredicate((x) => x.uniqueId === "miecz_tadka_z_firmy");
          return `Unikat «Nadgodziny na Fali»${it.length ? ` (${it.join(", ")})` : ""} • ognista fala co 4. cięcie Miecza`;
        },
        obszczymur_aura: () => {
          const it = this._findEquippedByPredicate((x) => x.uniqueId === "helm_korony_obszczymura");
          return `Unikat «Aura Zgrozy»${it.length ? ` (${it.join(", ")})` : ""} • trująca fala 190px co 2.5s`;
        },
        misiek_spark: () => {
          const it = this._findEquippedByPredicate((x) => x.uniqueId === "buty_miska_z_nadarzyna");
          return `Unikat «Sprint z Osiedla»${it.length ? ` (${it.join(", ")})` : ""} • iskry Porażenia w biegu WASD`;
        },
        tata_shockwave: () => {
          const it = this._findEquippedByPredicate((x) => x.uniqueId === "zbroja_twojego_taty_prime");
          return `Unikat «Twardy jak Tata»${it.length ? ` (${it.join(", ")})` : ""} • fala odrzutu poniżej 45% Życia`;
        },
        reaction_frost_shatter: () => "Reakcja Żywiołów: Wyziębienie + Trafienie Krytyczne → lodowa detonacja (+110% ATK)",
        reaction_hellfire_burst: () => "Reakcja Żywiołów: Podpalenie + Porażenie → eksplozja Piekieł AoE",
        reaction_acid_detonation: () => "Reakcja Żywiołów: Trucizna + Ogień → kwasowa detonacja AoE",
        reaction_open_vein: () => "Reakcja Żywiołów: Krwawienie + Rozbicie Pancerza → rozerwanie pancerza",
        reaction_blood_storm: () => "Reakcja Żywiołów: Krwawienie + Porażenie → krwawy wyładowany łańcuch",
        guard_shield: () => "Umiejętność obronna [SPACJA] Tarcza — odrzut i kontratak (skalowany pancerzem i mocą broni)"
      };
      if (subKey && subOrigins[subKey]) return subOrigins[subKey]();
      if (subOrigins[key]) return subOrigins[key]();

      if (key.startsWith("spell_")) {
        const spId = key.slice(6);
        const chains = [];
        for (let i = 0; i < (this.spellSlots || []).length; i++) {
          const s = this.spellSlots[i];
          if (s && s.unlocked && s.spellId === spId) {
            const sups = this.getSlotSupportGems(s).map((g) => `${RUNES[g.gemId]?.name || g.gemId} [T${g.tier || 1}]`);
            chains.push(`Łańcuch #${i + 1}${sups.length ? `: ${sups.join(" + ")}` : " (bez wsparć)"}`);
          }
        }
        return chains.length > 0 ? `Aktywne w: ${chains.join(" | ")}` : "Zaklęcie rzucone w trakcie mapy";
      }

      if (key === "basic_weapon") {
        const wpn = this.equipment?.weapon;
        const wc = getWeaponClassDef(wpn?.weaponClass || (wpn?.isStaff ? "staff" : "sword"));
        const wpnTraitNames = [wpn?.trait?.name, wpn?.secondTrait?.name, ...(Array.isArray(wpn?.traits) ? wpn.traits.map((t) => t.name) : [])].filter(Boolean);
        const traits = wpnTraitNames.length ? ` • Cechy: ${wpnTraitNames.join(", ")}` : "";
        return wpn ? `Broń: «${wpn.name}» (${wc.name})${traits}` : `Podstawowy atak (${wc.name})`;
      }

      if (key === "dot_bleed" || key === "dot_poison" || key === "dot_burn") {
        const srcs = [];
        const wpn = this.equipment?.weapon;
        if (key === "dot_bleed") {
          if (wpn && (wpn.weaponClass === "sword" || wpn.weaponClass === "daggers" || wpn.weaponClass === "bow")) srcs.push(`Broń (${wpn.name})`);
          if (this.hasTrait("blood_edge")) srcs.push("Cecha: Krwawe Ostrze");
          for (const s of (this.spellSlots || [])) {
            if (!s.unlocked || !s.spellId) continue;
            const sp = SPELLS[s.spellId];
            if (sp?.element === "blood" || sp?.id === "orbit_blades" || this.getSlotSupportGems(s).some((g) => g.gemId === "eff_blood_boom")) {
              srcs.push(`Zaklęcie: ${sp.name}`);
            }
          }
          if (this.hasItemPower("orbiting_blades_proc")) srcs.push("Moc: Taniec Ostrzy");
          if (this.hasItemPower("corpse_explosion_30")) srcs.push("Moc: Wybuch Zwłok");
          if (this.hasItemPower("blood_nova_dash")) srcs.push("Moc: Krwawa Fala Pędu");
          return srcs.length ? `Nakładane przez: ${[...new Set(srcs)].join(" • ")}` : "Obrażenia od krwawienia w czasie (DoT)";
        }
        if (key === "dot_poison") {
          for (const s of (this.spellSlots || [])) {
            if (!s.unlocked || !s.spellId) continue;
            const sp = SPELLS[s.spellId];
            if (sp?.element === "poison" || this.getSlotSupportGems(s).some((g) => g.gemId === "eff_poison_cloud")) {
              srcs.push(`Zaklęcie: ${sp.name}`);
            }
          }
          if (this.hasItemPower("venom_fissure_hit")) srcs.push("Moc: Rozpadlina Jadu");
          if (this.hasTrait("venom_bloom")) srcs.push("Cecha: Rozkwit Jadu");
          return srcs.length ? `Nakładane przez: ${[...new Set(srcs)].join(" • ")}` : "Trucizna oraz kałuże jadu (DoT)";
        }
        if (key === "dot_burn") {
          for (const s of (this.spellSlots || [])) {
            if (!s.unlocked || !s.spellId) continue;
            const sp = SPELLS[s.spellId];
            if (sp?.element === "fire" || this.getSlotSupportGems(s).some((g) => g.gemId === "eff_burn_spread")) {
              srcs.push(`Zaklęcie: ${sp.name}`);
            }
          }
          if (this.hasItemPower("guard_fire_wave")) srcs.push("Moc: Fala Płomieni Tarczy");
          return srcs.length ? `Nakładane przez: ${[...new Set(srcs)].join(" • ")}` : "Obrażenia od podpalenia w czasie (DoT)";
        }
      }
      return subKey ? `Źródło techniczne: ${subKey}` : "Zarejestrowane obrażenia z walki";
    }

    // Post-Map Damage Log Tracker (v0.4.0 → v0.5.5 detailed reactions, item powers & expandable sub-sources!)
    recordDamage(dmg, opts = {}) {
      if (!dmg || dmg <= 0) return;
      if (!this.dmgLog) this.dmgLog = {};
      let key = "other";
      let label = "Inne Obrażenia";
      let color = "#cbd5e1";
      let icon = null;
      let subKey = null;
      let subLabel = null;
      let subColor = null;

      const src = String(opts.source || "");
      const reactionMeta = {
        reaction_frost_shatter: { label: "Reakcja: Kruszenie Mrozu", color: "#67e8f9" },
        reaction_hellfire_burst: { label: "Reakcja: Rozbłysk Piekieł", color: "#fb923c" },
        reaction_acid_detonation: { label: "Reakcja: Kwasowy Wybuch", color: "#4ade80" },
        reaction_open_vein: { label: "Reakcja: Otwarta Żyła", color: "#e11d48" },
        reaction_blood_storm: { label: "Reakcja: Burza Krwi", color: "#f43f5e" }
      };
      const powerMeta = {
        power_frost_nova: { label: "Moc: Lodowa Nowa 360°", color: "#38bdf8" },
        power_chain_lightning: { label: "Moc: Łańcuch Piorunów ×4", color: "#fde047" },
        power_fire_wave: { label: "Moc: Fala Ognia 360°", color: "#fb923c" },
        power_corpse_boom: { label: "Moc: Wybuch Zwłok 5.5%–9% HP", color: "#c084fc" },
        power_volley: { label: "Moc: Salwa +2 Pociski", color: "#67e8f9" },
        power_orbit_blades: { label: "Moc: Krążące Ostrza ×3", color: "#f43f5e" },
        power_blood_nova: { label: "Moc: Krwawa Fala Pędu", color: "#fb7185" }
      };
      const explosionSubMeta = {
        ice_boom: { label: "Wybuch Lodu (Klejnot Wsparcia)", color: "#67e8f9" },
        blood_boom: { label: "Krwawa Eksplozja (Klejnot Wsparcia)", color: "#f43f5e" },
        death_detonation: { label: "Wybuch Śmierci (Cecha Sprzętu)", color: "#fb923c" },
        venom_bloom: { label: "Rozkwit Jadu (Cecha Sprzętu)", color: "#4ade80" },
        trait_nova: { label: "Błyskawiczny Impuls (Cecha Sprzętu)", color: "#fde047" },
        arena_barrel: { label: "Beczka Prochu (Arena)", color: "#f97316" },
        map_meteor: { label: "Deszcz Meteorów (Afiks Mapy)", color: "#fb7185" },
        storm_obelisk: { label: "Obelisk Burzy (Zdarzenie)", color: "#38bdf8" },
        bone_spike: { label: "Kościany Kolec (Unikat Bossa)", color: "#e11d48" },
        orbital_unique: { label: "Orbity Unikatu Bossa", color: "#c084fc" },
        warhammer_aftershock: { label: "Wstrząs Młota (Pasywka Broni)", color: "#f59e0b" },
        tadek_wave: { label: "Nadgodziny na Fali (Unikat)", color: "#fb923c" },
        obszczymur_aura: { label: "Aura Zgrozy (Unikat)", color: "#4ade80" },
        misiek_spark: { label: "Iskry Miśka z Nadarzyna (Unikat)", color: "#fde047" },
        tata_shockwave: { label: "Twardy jak Tata (Unikat)", color: "#facc15" }
      };

      if (opts.spellId && SPELLS[opts.spellId]) {
        const sp = SPELLS[opts.spellId];
        key = `spell_${sp.id}`;
        label = sp.name;
        color = sp.color || "#c084fc";
        icon = sp.icon;
      } else if (reactionMeta[src]) {
        key = src;
        label = reactionMeta[src].label;
        color = reactionMeta[src].color;
      } else if (powerMeta[src]) {
        key = src;
        label = powerMeta[src].label;
        color = powerMeta[src].color;
      } else if (opts.isDot) {
        if (opts.element === "fire") {
          key = "dot_burn"; label = "Podpalenie (Ogień)"; color = "#fb923c";
          subKey = src || "burn_dot"; subLabel = "Ogień na wrogach (DoT)"; subColor = "#fb923c";
        } else if (opts.element === "poison") {
          key = "dot_poison"; label = "Trucizna & Jady"; color = "#4ade80";
          subKey = src === "poison_dot" ? "poison_dot" : "poison_pool";
          subLabel = src === "poison_dot" ? "Ładunki Trucizny na wrogach (DoT)" : "Kałuże Trucizny / Rozpadlina Jadu";
          subColor = src === "poison_dot" ? "#4ade80" : "#22c55e";
        } else if (opts.element === "blood") {
          key = "dot_bleed"; label = "Krwawienie"; color = "#e11d48";
          subKey = src || "bleed_dot"; subLabel = "Krwawienie w czasie (DoT)"; subColor = "#e11d48";
        } else {
          key = "dot_other"; label = "Efekty Okresowe"; color = "#a78bfa";
        }
      } else if (opts.isBasic || src === "basic") {
        const wpn = this.equipment?.weapon;
        const wc = getWeaponClassDef(wpn?.weaponClass || (wpn?.isStaff ? "staff" : "sword"));
        key = "basic_weapon";
        label = `Atak Bronią (${wc.name})`;
        color = wc.accentColor || "#f8fafc";
        icon = wpn?.icon || null;
      } else if (src === "guard") {
        key = "guard_shield";
        label = "Odrzut Tarczą [SPACJA]";
        color = "#facc15";
      } else if (src.startsWith("power_")) {
        key = "item_powers";
        label = "Moce Przedmiotów (Build)";
        color = "#f59e0b";
        subKey = src;
        subLabel = src;
        subColor = "#f59e0b";
      } else if (explosionSubMeta[src]) {
        key = "chain_explosions";
        label = "Wybuchy i Cechy Sprzętu";
        color = "#38bdf8";
        subKey = src;
        subLabel = explosionSubMeta[src].label;
        subColor = explosionSubMeta[src].color;
      } else if (src === "spell") {
        key = "spell_generic";
        label = "Zaklęcia";
        color = "#c084fc";
      } else if (src) {
        subKey = src;
        subLabel = `Źródło: ${src}`;
        subColor = "#cbd5e1";
      }

      if (!this.dmgLog[key]) {
        this.dmgLog[key] = { key, label, color, icon, total: 0, hits: 0, maxHit: 0, children: {} };
      }
      const entry = this.dmgLog[key];
      entry.total += dmg;
      entry.hits += 1;
      if (dmg > (entry.maxHit || 0)) entry.maxHit = dmg;

      if (subKey) {
        if (!entry.children) entry.children = {};
        if (!entry.children[subKey]) {
          entry.children[subKey] = {
            key: subKey,
            label: subLabel || subKey,
            color: subColor || color,
            total: 0,
            hits: 0,
            maxHit: 0
          };
        }
        const ch = entry.children[subKey];
        ch.total += dmg;
        ch.hits += 1;
        if (dmg > (ch.maxHit || 0)) ch.maxHit = dmg;
      }
    }

    getDamageBreakdown() {
      const entries = Object.values(this.dmgLog || {});
      const totalDmg = entries.reduce((sum, e) => sum + e.total, 0);
      const sec = Math.max(1, this.mapTime || 1);
      const rows = entries
        .sort((a, b) => b.total - a.total)
        .map((e) => {
          const childEntries = Object.values(e.children || {})
            .sort((a, b) => b.total - a.total)
            .map((ch) => ({
              ...ch,
              pctOfParent: e.total > 0 ? Math.round((ch.total / e.total) * 1000) / 10 : 0,
              pctOfTotal: totalDmg > 0 ? Math.round((ch.total / totalDmg) * 1000) / 10 : 0,
              dps: Math.round(ch.total / sec),
              avgHit: ch.hits > 0 ? Math.round(ch.total / ch.hits) : 0,
              origin: this._resolveSourceOrigin(e.key, ch.key)
            }));
          const origin = this._resolveSourceOrigin(e.key, null);
          return {
            ...e,
            pct: totalDmg > 0 ? Math.round((e.total / totalDmg) * 1000) / 10 : 0,
            dps: Math.round(e.total / sec),
            avgHit: e.hits > 0 ? Math.round(e.total / e.hits) : 0,
            origin,
            children: childEntries
          };
        });
      return {
        totalDmg,
        avgDps: Math.round(totalDmg / sec),
        peakDps: this.mapPeakDps || 0,
        mapTime: this.mapTime || 0,
        mapKills: this.mapKills || 0,
        rows
      };
    }

    // =========================================================================
    // v0.5.5 ADVANCED PRE-MAP BUILD, GEM & COMBO DAMAGE CALCULATOR (EXACT MATH)
    // =========================================================================
    _computeSpellMath(spellId, skillTier, supportGems, st, skillQuality = 0) {
      const spell = SPELLS[spellId];
      if (!spell) return null;
      const s = st || this.getHeroStats();
      const sups = Array.isArray(supportGems) ? supportGems.filter(Boolean) : [];
      const tSkill = Math.max(1, skillTier || 1);
      const qSkill = clamp(skillQuality || 0, 0, 25);
      const skillQualMul = 1 + (qSkill / 5) * 0.03;

      let mult = (1 + (tSkill - 1) * 0.16) * skillQualMul;
      let cdBase = spell.baseCd || 3.0;
      let aoeBonus = 1.0;
      let multiAdd = 0;
      let chainAdd = 0;
      let delOrbitMaxT = 0;
      let novaBonus = 0;
      let hasSingleDel = false;
      let hasNova = false;
      let hasPierce = false;
      let pierceTierSum = 0;
      let hasBurnSpread = false;
      let iceBoomTier = 0;
      let poisonCloudTier = 0;
      let shockTier = 0;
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

      let atkCdrSum = 0;
      let critResetSum = 0;
      let killCdrSec = 0;
      let moveCdrSpeed = 1.0;
      let moveDmgBonus = 1.0;
      let hitProcTier = 0;
      let overchargeCount = 0;

      for (const g of sups) {
        const t = clamp(g.tier || 1, 1, MAX_GEM_TIER);
        const qMul = 1 + (clamp(g.quality || 0, 0, 25) / 5) * 0.025;
        switch (g.gemId) {
          case "trig_overcharge":
            mult *= 1 + ((38 + t * 14) / 100) * qMul;
            cdBase *= 1.35;
            aoeBonus *= 1.24;
            overchargeCount++;
            break;
          case "trig_atk_cdr":
            cdBase *= 0.92;
            atkCdrSum += ((12 + t * 4) / 100) * qMul;
            break;
          case "trig_crit_reset":
            cdBase *= 0.92;
            critResetSum += ((24 + t * 8) / 100) * qMul;
            break;
          case "trig_kill_cdr":
            cdBase *= 0.92;
            killCdrSec += (0.12 + t * 0.06) * qMul;
            break;
          case "trig_move_cdr":
            cdBase *= 0.92;
            moveCdrSpeed = Math.max(moveCdrSpeed, 1.45 + t * 0.30);
            moveDmgBonus *= 1 + ((10 + t * 6) / 100) * qMul;
            break;
          case "trig_hit_proc":
            hitProcTier += t;
            break;
          case "trig_echo":
            cdBase *= 1.22;
            echoMult = Math.max(echoMult, (0.60 + t * 0.06) * qMul);
            break;
          case "trig_blood_sacrifice":
            hasBloodSacrifice = true;
            cdBase *= 0.82;
            mult *= 1 + (0.28 + t * 0.10) * qMul;
            break;
          case "del_single":
            mult *= 1 + (0.16 + t * 0.10) * qMul;
            hasSingleDel = true;
            hasExplicitDelivery = true;
            break;
          case "del_multi":
            multiAdd += Math.min(4, t);
            if (qMul > 1) mult *= 1 + (qMul - 1) * 0.6;
            hasExplicitDelivery = true;
            break;
          case "del_chain":
            chainAdd += Math.min(8, t * 2);
            if (qMul > 1) mult *= 1 + (qMul - 1) * 0.6;
            hasExplicitDelivery = true;
            break;
          case "del_nova":
            hasNova = true;
            novaBonus += Math.min(125, Math.round(t * 24 * qMul));
            hasExplicitDelivery = true;
            break;
          case "del_pierce":
            hasPierce = true;
            pierceTierSum += t;
            if (qMul > 1) mult *= 1 + (qMul - 1) * 0.6;
            hasExplicitDelivery = true;
            break;
          case "del_orbit":
            delOrbitMaxT = Math.max(delOrbitMaxT, t);
            if (qMul > 1) mult *= 1 + (qMul - 1) * 0.6;
            hasExplicitDelivery = true;
            break;
          case "del_fork": {
            hasExplicitDelivery = true;
            const fCount = t >= 4 ? 3 : 2;
            const fRatio = (0.52 + t * 0.08) * qMul;
            const fBounce = t >= 3 ? 1 : 0;
            if (!forkSpec) forkSpec = { count: fCount, dmgRatio: fRatio, ricochet: fBounce };
            else {
              forkSpec.count = Math.max(forkSpec.count, fCount);
              forkSpec.dmgRatio = Math.max(forkSpec.dmgRatio, fRatio);
              forkSpec.ricochet = Math.max(forkSpec.ricochet, fBounce);
            }
            break;
          }
          case "del_vortex": {
            hasExplicitDelivery = true;
            cdBase *= 1.15;
            const vDur = 1.5 + t * 0.3;
            const vRad = 152 + t * 8;
            const vPulse = (0.29 + t * 0.03) * qMul;
            if (!vortexSpec) vortexSpec = { duration: vDur, radius: vRad, pulseRatio: vPulse };
            else {
              vortexSpec.duration = Math.max(vortexSpec.duration, vDur);
              vortexSpec.radius = Math.max(vortexSpec.radius, vRad);
              vortexSpec.pulseRatio = Math.max(vortexSpec.pulseRatio, vPulse);
            }
            break;
          }
          case "eff_none":
            mult *= 1 + (0.12 + t * 0.08) * qMul;
            break;
          case "eff_burn_spread":
            hasBurnSpread = true;
            if (spell.element === "fire") mult *= 1 + (0.06 + t * 0.03) * qMul;
            break;
          case "eff_ice_boom":
            iceBoomTier = Math.max(iceBoomTier, t);
            break;
          case "eff_poison_cloud":
            poisonCloudTier += t;
            break;
          case "eff_shock":
            shockTier += t;
            if (spell.element === "lightning") mult *= 1 + (0.08 + t * 0.03) * qMul;
            break;
          case "eff_blood_boom":
            bloodBoomTier = Math.max(bloodBoomTier, t);
            break;
          case "eff_leech":
            leechBonus += (0.03 + t * 0.015) * qMul;
            break;
          case "eff_gold":
            goldBonus += (0.20 + t * 0.12) * qMul;
            break;
          case "eff_shield":
            shieldPct += (0.03 + t * 0.015) * qMul;
            break;
          case "eff_executioner": {
            const exLow = (0.35 + t * 0.12) * qMul;
            const exMob = Math.min(0.30, (0.10 + t * 0.015) * qMul);
            const exBoss = Math.min(0.20, (0.06 + t * 0.01) * qMul);
            if (!execCfg) execCfg = { lowHpBonus: exLow, mobCullPct: exMob, bossCullPct: exBoss };
            else {
              execCfg.lowHpBonus = Math.max(execCfg.lowHpBonus, exLow);
              execCfg.mobCullPct = Math.max(execCfg.mobCullPct, exMob);
              execCfg.bossCullPct = Math.max(execCfg.bossCullPct, exBoss);
            }
            break;
          }
          case "eff_cursed_ground": {
            const cgDur = 2.7 + t * 0.5;
            const cgAmp = (0.14 + t * 0.04) * qMul;
            if (!cursedSpec) cursedSpec = { duration: cgDur, radius: 145, amp: cgAmp };
            else {
              cursedSpec.duration = Math.max(cursedSpec.duration, cgDur);
              cursedSpec.amp = Math.max(cursedSpec.amp, cgAmp);
            }
            break;
          }
        }
      }
      if (mult > 2.0) mult = 2.0 + (mult - 2.0) * 0.55;

      const cdr = clamp((s.cdrPct || 0) / 100, 0, 0.50);
      const effCd = Math.max(0.45, cdBase * (1 - cdr));

      // Estimate realistic active cooldown in combat including Trigger Support Gems!
      const aps = Math.max(0.5, s.aps || 1.2);
      const critPerSec = aps * clamp(s.critChance || 0.12, 0, 0.95);
      // Assume player moves ~65% of time while kiting with WASD -> partial move speed bonus + move dmg bonus
      const moveUptime = 0.65;
      const hasKorisRing = this._hasEquippedUnique("pierscien_wiecznego_korisa");
      const effTickRate = 1 + (moveCdrSpeed - 1) * moveUptime + (hasKorisRing ? 0.20 : 0);
      const atkCutPerSec = Math.min(0.65, atkCdrSum) * aps * effCd * 0.55;
      const critCutPerSec = Math.min(0.85, critResetSum) * critPerSec * effCd * 0.55;
      const killCutPerSec = killCdrSec * 1.1; // realistic ~1.1 kill/s in horde waves
      const realCdSingle = Math.max(0.45, effCd / Math.max(1, effTickRate + (atkCutPerSec + critCutPerSec) / Math.max(0.45, effCd)));
      const realCdAoe = Math.max(0.45, effCd / Math.max(1, effTickRate + (atkCutPerSec + critCutPerSec + killCutPerSec) / Math.max(0.45, effCd)));

      // Hit-proc adds counter-cast on taking hit / Guard [SPACJA] (modeled ~1 proc per guard/hit every ~4.5s)
      const hitProcBonusCps = hitProcTier > 0 ? (1 / Math.max(2.6, 5.2 - hitProcTier * 0.40)) * (1 + (15 + hitProcTier * 7) / 100) : 0;

      const movingDmgFactor = moveDmgBonus > 1 ? (1 + (moveDmgBonus - 1) * moveUptime) : 1;
      const staffEchoFactor = s.weaponClass === "staff" ? 1.18 : 1.0; // 25% chance for 72% power free echo!
      const echoSupportFactor = echoMult > 0 ? (1 + echoMult) : 1.0;
      const critExpected = 1 + clamp(s.critChance || 0.12, 0, 0.95) * ((s.critMult || 1.75) - 1);

      const rawBase = Math.max(2, Math.round(s.spellPower * spell.scale * mult * movingDmgFactor));
      const shieldAmt = shieldPct > 0 ? Math.round(s.maxHp * Math.min(0.18, shieldPct)) : 0;
      const effManaCost = hasBloodSacrifice ? 0 : spell.manaCost;
      const pierceMul = hasPierce ? (1.10 + Math.min(5, pierceTierSum) * 0.10) : 1.0;

      // Healing spell (Tarcza Odnowy)
      if (spell.id === "heal") {
        const singleBoost = hasSingleDel ? 1.15 : 1.0;
        const healAmt = Math.round(s.maxHp * (0.14 + tSkill * 0.03 + Math.min(0.12, leechBonus)) * singleBoost);
        const barrierAmt = (tSkill >= 5 ? Math.round(s.maxHp * 0.35) : Math.round(healAmt * (tSkill >= 2 ? 0.55 : 0.42) * singleBoost)) + shieldAmt;
        const cps = 1 / realCdSingle;
        const cpsAoeH = 1 / realCdAoe;
        let holySingleDps = tSkill >= 5 ? Math.round(s.spellPower * 1.80 * critExpected * cps) : 0;
        let holyAoeDps = tSkill >= 5 ? Math.round(s.spellPower * 1.80 * critExpected * cps * 3) : 0;
        let holyHit = tSkill >= 5 ? Math.round(s.spellPower * 1.80) : 0;
        const holyTags = [];
        if (hasExplicitDelivery) {
          const holyRaw = Math.max(2, Math.round(s.spellPower * 0.72 * mult * movingDmgFactor * pierceMul));
          let hHitsS = 0;
          let hHitsA = 0;
          let holyUsedProj = false;
          holyHit = forkSpec ? Math.max(2, Math.round(holyRaw * 0.85)) : holyRaw;
          if (delOrbitMaxT > 0) {
            const cnt = Math.min(8, (delOrbitMaxT >= 3 ? 4 : 3) + multiAdd);
            hHitsS += 2.6; hHitsA += cnt * 2.2;
            holyHit = Math.max(2, Math.round(holyRaw * 0.42));
            holyTags.push(`${cnt}× Święta Orbita`);
          }
          if (hasNova) {
            hHitsS += 1.0; hHitsA += 3.2;
            holyTags.push(`Święta Nowa ${190 + novaBonus}px`);
            if (multiAdd > 0 && delOrbitMaxT === 0) {
              const radBolts = Math.min(8, multiAdd * 2);
              hHitsS += 0.45; hHitsA += radBolts * 0.62;
              holyTags.push(`+${radBolts} pocisków`);
            }
          }
          if (delOrbitMaxT === 0 && !hasNova && (hasPierce || multiAdd > 0 || chainAdd === 0)) {
            const cnt = Math.min(9, 1 + multiAdd);
            hHitsS += cnt > 1 ? Math.min(2.2, 1 + (cnt - 1) * 0.3) : 1;
            hHitsA += hasPierce ? cnt * 3.0 : Math.max(1.8, cnt * 1.6);
            holyUsedProj = true;
            holyTags.push(hasPierce ? (cnt > 1 ? `${cnt}× Święta Włócznia` : "Święta Włócznia") : cnt > 1 ? `${cnt}× Święty Pocisk` : "Święty Cios");
          }
          if (chainAdd > 0 && delOrbitMaxT === 0) {
            hHitsS += holyUsedProj ? 0.55 : 1.0;
            hHitsA += Math.min(6, chainAdd + (hasNova || holyUsedProj ? 0 : multiAdd)) * 0.85;
            holyTags.push(`+Święty Łańcuch ×${chainAdd}`);
          } else if (chainAdd > 0 && delOrbitMaxT > 0) {
            hHitsS += 0.45; hHitsA += Math.min(4, chainAdd) * 0.55;
            holyTags.push(`+Łańcuch ×${chainAdd}`);
          }
          if (forkSpec) {
            hHitsS += 0.85 * (forkSpec.dmgRatio || 0.6);
            hHitsA += (2.4 + forkSpec.count * 0.9) * (forkSpec.dmgRatio || 0.6);
            holyTags.push(`+Krzyż ±90°`);
          }
          if (vortexSpec) {
            hHitsS += 3 * vortexSpec.pulseRatio; hHitsA += 3 * vortexSpec.pulseRatio * 2.5;
            holyTags.push(`+Wir Grawitacji`);
          }
          let hSingle = holyHit * critExpected * hHitsS * cps * echoSupportFactor;
          let hAoe = holyHit * critExpected * hHitsA * cpsAoeH * echoSupportFactor;
          if (execCfg) {
            const below40Mul = 1 / (0.60 + 0.40 / (1 + execCfg.lowHpBonus));
            hSingle *= below40Mul / Math.max(0.5, 1 - execCfg.bossCullPct);
            hAoe *= below40Mul / Math.max(0.5, 1 - execCfg.mobCullPct);
          }
          if (cursedSpec) {
            hSingle *= (1 + cursedSpec.amp * 0.92);
            hAoe *= (1 + cursedSpec.amp * 0.92);
          }
          holySingleDps += Math.round(hSingle);
          holyAoeDps += Math.round(hAoe);
        }
        return {
          spellId: spell.id,
          spell,
          skillTier: tSkill,
          isSupportUtility: true,
          rawHit: holyHit,
          critHit: Math.round(holyHit * (s.critMult || 1.75)),
          avgHit: Math.round(holyHit * critExpected),
          healAmt,
          barrierAmt,
          hps: Math.round(healAmt * cps * echoSupportFactor),
          baseCd: spell.baseCd || 3.0,
          effCd: Math.round(effCd * 100) / 100,
          realCdSingle: Math.round(realCdSingle * 100) / 100,
          realCdAoe: Math.round(realCdAoe * 100) / 100,
          castsPerSecSingle: cps,
          castsPerSecAoe: cpsAoeH,
          manaPerSec: Math.round((effManaCost / realCdSingle) * 10) / 10,
          dpsSingle: holySingleDps,
          dpsAoe: holyAoeDps,
          deliverySummary: holyTags.length > 0
            ? `Leczy +${healAmt} HP + ${holyTags.join(" ")}`
            : (tSkill >= 5 ? `Leczy +${healAmt} HP + Fala Światła 220px` : `Leczy +${healAmt} HP + ${barrierAmt} Bariery`),
          statuses: [],
          mechanics: [
            `Leczenie: +${healAmt} HP`,
            `Bariera: +${barrierAmt}`,
            ...(hasBloodSacrifice ? ["Krwawa Ofiara (0 Many, -18% CD)"] : []),
            ...(echoMult > 0 ? [`Echo Zaklęcia (+${Math.round(echoMult * 100)}%)`] : []),
            tSkill >= 2 ? "Usuwa Ogień, Truciznę, Mróz i Porażenie" : "Usuwa Podpalenie i Truciznę",
            ...(tSkill >= 3 ? ["T3: Odrzut i ogłuszenie (165px)"] : []),
            ...(tSkill >= 4 ? ["T4: +20% prędkości biegu (2.5s)"] : []),
            ...(tSkill >= 5 ? ["T5: Święta Aegis 220px (180% Magii)"] : [])
          ],
          staffEcho: false,
          goldBonusPct: Math.round(goldBonus * 100),
          leechPct: Math.round(leechBonus * 100),
          shieldAmt
        };
      }

      // Compute exact per-hit damage & hit multiplicity matching tryCastSpellSlot() (including T2-T5 evolutions!)
      let perHitRaw = rawBase;
      let hitsSingle = 1;
      let hitsAoe = 1;
      let deliverySummary = "Pojedynczy cel";
      const extraTags = [];

      let customForkHandled = false;
      if (spell.id === "orbit_blades" || delOrbitMaxT > 0) {
        const isOrbitBlades = spell.id === "orbit_blades";
        const baseBlades = isOrbitBlades
          ? (tSkill >= 5 ? 6 : tSkill >= 4 ? 5 : tSkill >= 2 ? 4 : 3)
          : (delOrbitMaxT >= 3 ? 4 : 3);
        const count = isOrbitBlades
          ? Math.min(8, baseBlades + (delOrbitMaxT > 0 ? 1 : 0) + multiAdd)
          : Math.min(8, baseBlades + multiAdd);
        const dur = isOrbitBlades ? (3.6 + (tSkill >= 3 ? 0.8 : 0)) : 3.6;
        const rad = Math.round(((isOrbitBlades ? (132 + (tSkill >= 3 ? 28 : 0)) : 152) + (hasNova ? novaBonus * 0.65 : 0)) * (s.aoeMult || 1) * aoeBonus);
        const hitIcd = isOrbitBlades ? 0.22 : 0.25;
        perHitRaw = Math.max(2, Math.round(rawBase * (isOrbitBlades ? 0.40 : 0.28) * pierceMul));
        const activeDurSingle = Math.min(dur, realCdSingle);
        const activeDurAoe = Math.min(dur, realCdAoe);
        const refreshPulseSingle = realCdSingle < dur ? 0.35 / (isOrbitBlades ? 0.40 : 0.28) : 0;
        const refreshPulseAoe = realCdAoe < dur ? 0.35 / (isOrbitBlades ? 0.40 : 0.28) : 0;
        hitsSingle = Math.max(1.2, (activeDurSingle / hitIcd) * 0.60) + refreshPulseSingle * 0.9;
        hitsAoe = Math.max(2.5, (activeDurAoe / hitIcd) * Math.min(3.8, 1.3 + count * 0.32)) + refreshPulseAoe * 2.8;
        if (spell.id === "light_beam" || spell.id === "fireball" || spell.id === "meteor_rain" || spell.id === "spark") {
          hitsSingle += 0.42;
          hitsAoe += 1.35;
        }
        if (hasNova || (isOrbitBlades && tSkill >= 5)) {
          hitsSingle += 0.75;
          hitsAoe += 2.2;
          extraTags.push(`+Nowa 360°`);
        }
        if (hasPierce) {
          hitsSingle += 0.72;
          hitsAoe += 2.2;
          extraTags.push(`+Fala Przebijająca`);
        }
        if (chainAdd > 0) {
          hitsSingle += 0.95;
          hitsAoe += Math.min(6, chainAdd) * 0.95;
          extraTags.push(`+Łańcuch ×${chainAdd}`);
        }
        deliverySummary = `${count}× orbita (${rad}px, ${dur.toFixed(1)}s, ICD ${hitIcd.toFixed(2)}s)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
      } else if (spell.id === "meteor_rain") {
        const tierExtraMeteors = (tSkill >= 2 ? 2 : 0) + (tSkill >= 4 ? 1 : 0);
        const lineTracks = hasPierce && multiAdd > 0 ? Math.min(3, 1 + Math.min(2, multiAdd)) : 1;
        const meteorsPerLine = pierceTierSum >= 3 ? 4 : 3;
        const count = hasPierce
          ? lineTracks * meteorsPerLine
          : hasNova
            ? Math.min(11, 5 + (tSkill >= 3 ? 1 : 0) + multiAdd * 2)
            : Math.min(11, 2 + tSkill + tierExtraMeteors + multiAdd);
        const impactRad = Math.round((130 + (hasNova ? 48 + novaBonus * 0.5 : 0)) * (tSkill >= 2 ? 1.18 : 1.0) * (s.aoeMult || 1) * aoeBonus);
        perHitRaw = Math.round(rawBase * 0.85 * pierceMul);
        hitsSingle = Math.min(count, 1.45 + count * 0.36) + (tSkill >= 5 ? 0.9 : 0) + (tSkill >= 3 ? 0.65 : 0);
        hitsAoe = count * (hasPierce ? 2.8 : hasNova ? 2.55 : 2.35) + (tSkill >= 5 ? 2.8 : 0) + (tSkill >= 3 ? 1.8 : 0);
        if (hasPierce) extraTags.push(lineTracks > 1 ? `+${lineTracks}× Linia Przebijająca` : "+Linia Przebijająca");
        else if (hasNova) extraTags.push(multiAdd > 0 ? "+Podwójny Pierścień 360°" : "+Pierścień 360°");
        else if (multiAdd > 0) extraTags.push("+Wachlarz");
        if (tSkill >= 5) extraTags.push("+Meteor Apokalipsy");
        if (chainAdd > 0) {
          hitsSingle += Math.min(2.6, count * 0.38);
          hitsAoe += count * (Math.min(4, chainAdd) * 0.42 + 0.85);
          extraTags.push(`+Łańcuch ×${Math.min(6, chainAdd)}`);
        }
        deliverySummary = `${count}× meteor (obszar ${impactRad}px)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
      } else if (spell.id === "light_beam") {
        const tierExtraBeams = tSkill >= 5 ? 2 : 0;
        const count = Math.min(9, 1 + tierExtraBeams + multiAdd);
        const beamW = Math.round(40 * (tSkill >= 2 ? 1.35 : 1.0) * (hasPierce ? 1.35 : 1.0) * (s.aoeMult || 1) * aoeBonus);
        perHitRaw = Math.round(rawBase * pierceMul * (tSkill >= 2 ? 1.15 : 1.0) * (hasPierce ? 1.25 : 1.0));
        hitsSingle = count > 1 ? Math.min(2.4, 1 + (count - 1) * 0.25) : 1;
        hitsAoe = (count + (tSkill >= 3 ? 1 : 0)) * (hasPierce ? 4.3 : 3.6);
        if (tSkill >= 3) extraTags.push("+Krzyż 180°");
        if (hasNova || tSkill >= 5) {
          hitsSingle += hasNova ? 0.97 : 0.62;
          hitsAoe += hasNova ? 4.0 : 2.2;
          extraTags.push(hasNova ? `+Nowa 360° + 6× Wiązka` : `+Nowa 360°`);
        }
        if (chainAdd > 0) {
          hitsSingle += 0.58;
          hitsAoe += Math.min(6, chainAdd) * 0.72;
          extraTags.push(`+Łańcuch ×${chainAdd}`);
        }
        if (forkSpec) {
          customForkHandled = true;
          perHitRaw = Math.max(2, Math.round(perHitRaw * 0.85));
          const prismRatio = (forkSpec.dmgRatio || 0.6) * 0.95;
          const hasBackFlare = forkSpec.count >= 3;
          const refractCount = Math.min(4, count);
          hitsSingle += (1.15 + (hasBackFlare ? 0.45 : 0)) * prismRatio;
          hitsAoe += refractCount * (5.2 + (hasBackFlare ? 1.8 : 0) + (hasPierce ? 1.4 : 0)) * prismRatio;
          const prismTag = `+ Pryzmat ±90°${hasBackFlare ? "/180°" : ""} + Wybuch`;
          deliverySummary = `${count}× promień ${prismTag}${extraTags.length ? " " + extraTags.join(" ") : ""}`;
        } else {
          deliverySummary = `${count}× promień (szer. ${beamW * 2}px)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
        }
      } else if (spell.id === "blood_magic") {
        const tierExtra = tSkill >= 5 ? 2 : tSkill >= 3 ? 1 : 0;
        const count = Math.min(9, 1 + tierExtra + multiAdd);
        perHitRaw = Math.round((count > 1 ? rawBase * 0.85 : rawBase) * pierceMul);
        const returnFactor = tSkill >= 4 ? 2.45 : 2.0;
        hitsSingle = returnFactor * (count > 1 ? 1.25 : 1);
        hitsAoe = count * (tSkill >= 4 ? 5.2 : 4.4);
        if (hasNova || tSkill >= 5) {
          hitsSingle += 0.65;
          hitsAoe += 2.4;
          extraTags.push(`+Krwawa Nowa`);
        }
        if (chainAdd > 0) {
          hitsSingle += 0.72;
          hitsAoe += Math.min(6, chainAdd) * 0.82;
          extraTags.push(`+Łańcuch ×${chainAdd}`);
        }
        deliverySummary = `${count}× kosa-bumerang${extraTags.length ? " " + extraTags.join(" ") : ""}`;
      } else if (hasNova || spell.id === "arcane_nova" || (spell.id === "splash" && !hasExplicitDelivery)) {
        const stackedNova = (spell.id === "arcane_nova" || spell.id === "splash") && hasNova;
        let tierRadMul = 1.0;
        if (spell.id === "splash") tierRadMul = tSkill >= 5 ? 1.35 : tSkill >= 2 ? 1.24 : 1.0;
        else if (spell.id === "arcane_nova" && tSkill >= 2) tierRadMul = 1.25;
        const rad = Math.round((205 + (stackedNova ? (tSkill * 20 + novaBonus) : (hasNova ? novaBonus : tSkill * 20))) * tierRadMul * (s.aoeMult || 1) * aoeBonus);
        perHitRaw = Math.round(rawBase * pierceMul * (stackedNova ? 1.15 : 1.0));
        const hasEchoWave = (spell.id === "arcane_nova" && tSkill >= 3) || (spell.id === "splash" && tSkill >= 4);
        hitsSingle = hasEchoWave ? 1.62 : 1;
        hitsAoe = Math.min(7.5, 3.2 * (rad / 205)) * (hasEchoWave ? 1.55 : 1.0);
        if (hasEchoWave) extraTags.push("+Wtórna Fala");
        let radCount = multiAdd > 0 ? Math.min(8, multiAdd * 2) : 0;
        if (spell.id === "splash" && tSkill >= 3) radCount = Math.max(radCount, tSkill >= 5 ? 8 : 4);
        if (spell.id === "arcane_nova" && tSkill >= 5) radCount = Math.max(radCount, 8);
        if (radCount > 0) {
          hitsSingle += Math.min(1.5, 0.55 * (1 + radCount * 0.12));
          hitsAoe += radCount * 0.65;
          extraTags.push(`+${radCount} pocisków 360°`);
        }
        if (hasPierce && spell.id === "arcane_nova") {
          hitsSingle += 0.65;
          hitsAoe += 2.4;
          extraTags.push("+3× Przebicie");
        }
        if (chainAdd > 0) {
          hitsSingle += 0.55;
          hitsAoe += Math.min(5, chainAdd) * 0.55;
          extraTags.push(`+Łańcuch ×${chainAdd}`);
        }
        deliverySummary = `Nowa 360° (${rad}px)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
      } else if (spell.id === "spark" && hasPierce) {
        const railCount = Math.min(5, 1 + multiAdd);
        perHitRaw = Math.round(rawBase * pierceMul);
        hitsSingle = railCount > 1 ? Math.min(2.2, 1 + (railCount - 1) * 0.25) : 1;
        hitsAoe = railCount * 3.8;
        if (chainAdd > 0) {
          hitsSingle += 0.58;
          hitsAoe += Math.min(6, chainAdd) * 0.72;
          extraTags.push(`+Łańcuch ×${chainAdd}`);
        }
        deliverySummary = `${railCount}× Wiązka Piorunów${extraTags.length ? " " + extraTags.join(" ") : ""}`;
      } else if ((chainAdd > 0 && (spell.id === "spark" || (!hasPierce && multiAdd === 0))) || (spell.id === "spark" && multiAdd === 0 && !hasPierce && !hasNova && delOrbitMaxT === 0)) {
        const baseJumps = spell.id === "spark" ? (tSkill * 2 + (tSkill >= 5 ? 4 : tSkill >= 2 ? 2 : 0)) : 0;
        const jumps = Math.min(18, 2 + baseJumps + chainAdd + multiAdd);
        const forks = (spell.id === "spark")
          ? Math.min(5, ((tSkill >= 3) ? 2 : 1) + (chainAdd > 0 ? multiAdd : 0))
          : 1;
        perHitRaw = Math.round(rawBase * pierceMul);
        hitsSingle = forks + (spell.id === "spark" && tSkill >= 4 ? 0.75 : 0);
        const effJumps = Math.min(jumps, 9);
        let chainSum = 0;
        for (let j = 0; j < effJumps; j++) chainSum += Math.pow(0.92, j);
        hitsAoe = chainSum * forks * (spell.id === "spark" && tSkill >= 5 ? 1.35 : 1.0);
        deliverySummary = `${forks > 1 ? `${forks}× ` : ""}Łańcuch ×${jumps} celów`;
      } else {
        const tierExtra = (spell.id === "fireball" || spell.id === "poison_orb") ? (tSkill >= 5 ? 2 : tSkill >= 3 ? 1 : 0) : 0;
        const count = Math.min(11, 1 + tierExtra + multiAdd);
        perHitRaw = hasPierce ? Math.round(rawBase * pierceMul) : (count > 1 ? Math.round(rawBase * 0.85) : rawBase);
        const fbRadMul = spell.id === "fireball" ? (tSkill >= 5 ? 1.50 : tSkill >= 2 ? 1.25 : 1.0) : 1.0;
        const poolRadMul = spell.id === "poison_orb" ? (tSkill >= 5 ? 1.45 : tSkill >= 2 ? 1.25 : 1.0) : 1.0;
        const splashRad = Math.round((spell.element === "fire" ? 105 * fbRadMul : spell.id === "poison_orb" ? 110 * poolRadMul : spell.id === "splash" ? 92 : spell.id === "spark" ? 76 : 58) * (s.aoeMult || 1) * aoeBonus);
        hitsSingle = (count > 1 ? Math.min(2.6, 1 + (count - 1) * 0.32) : 1) + (spell.id === "fireball" && tSkill >= 4 ? 0.7 : 0) + (spell.id === "fireball" && tSkill >= 5 ? 0.58 : 0);
        if (hasPierce) {
          hitsAoe = count * 3.4;
          deliverySummary = `${count}× przebijający pocisk`;
        } else if (spell.element === "fire" || spell.id === "poison_orb" || spell.id === "splash") {
          hitsAoe = count * (spell.id === "poison_orb" ? 3.2 : 2.6) + (spell.id === "fireball" && tSkill >= 4 ? 1.8 : 0);
          deliverySummary = `${count}× pocisk + wybuch ${splashRad}px`;
        } else {
          hitsAoe = Math.max(count * 1.6, 1.8);
          deliverySummary = count > 1 ? `${count}× pocisk w wachlarzu` : "Celny pocisk";
        }
        if (chainAdd > 0) {
          hitsSingle += 0.52;
          hitsAoe += Math.min(6, chainAdd) * 0.62;
          deliverySummary += ` +Łańcuch ×${chainAdd}`;
        }
      }

      // Unified Delivery Extensions: del_fork & del_vortex across ALL 10 Active Skills!
      if (forkSpec && !customForkHandled) {
        perHitRaw = Math.max(2, Math.round(perHitRaw * 0.85));
        const splinterRel = forkSpec.dmgRatio / 0.85;
        const effectiveRicochet = Math.max(forkSpec.ricochet || 0, chainAdd > 0 ? Math.max(1, Math.min(2, chainAdd)) : 0);
        const orbitForkScale = delOrbitMaxT > 0 ? 1.65 : 1.0; // 0.35s ICD on orbitals triggers splinters frequently!
        hitsSingle += (effectiveRicochet > 0 ? 0.55 : 0.25) * splinterRel * orbitForkScale;
        hitsAoe += forkSpec.count * (1 + effectiveRicochet * 0.75) * splinterRel * 0.85 * orbitForkScale;
        deliverySummary += spell.id === "spark" ? ` +Rozszczepienie Łuków ×${forkSpec.count}` : ` +Rozszczepienie ×${forkSpec.count}`;
      }
      if (vortexSpec) {
        const pulseRel = forkSpec ? (vortexSpec.pulseRatio / 0.85) : vortexSpec.pulseRatio;
        hitsSingle += 3 * pulseRel * 0.90;
        hitsAoe += 3 * pulseRel * 2.60;
        deliverySummary += ` +Wir (${vortexSpec.radius}px)`;
      }

      const critHit = Math.round(perHitRaw * (s.critMult || 1.75));
      const avgHit = Math.round(perHitRaw * critExpected);
      const cpsSingle = (1 / realCdSingle) + hitProcBonusCps;
      const cpsAoe = (1 / realCdAoe) + hitProcBonusCps;

      // Extra poison pool DoT for poison_orb or eff_poison_cloud
      const poisonPoolDpsSingle = spell.id === "poison_orb" ? Math.round(avgHit * 0.36) : 0;
      const poisonPoolDpsAoe = (spell.id === "poison_orb" ? Math.round(avgHit * 0.95) : 0) + (poisonCloudTier > 0 ? Math.round(avgHit * (0.28 + poisonCloudTier * 0.10)) : 0);

      // Explosion / spread on death bonuses (AoE estimate assuming ~1.1 kills/s)
      let onDeathAoeBonus = 0;
      if (hasBurnSpread) onDeathAoeBonus += Math.round(avgHit * 0.30);
      if (iceBoomTier > 0) onDeathAoeBonus += Math.round(avgHit * (0.14 + iceBoomTier * 0.04));
      if (bloodBoomTier > 0) onDeathAoeBonus += Math.round(avgHit * (0.13 + bloodBoomTier * 0.04));

      let dpsSingle = Math.round(avgHit * hitsSingle * cpsSingle * staffEchoFactor * echoSupportFactor + poisonPoolDpsSingle);
      let dpsAoe = Math.round(avgHit * hitsAoe * cpsAoe * staffEchoFactor * echoSupportFactor + poisonPoolDpsAoe + onDeathAoeBonus);

      if (execCfg) {
        const below40Mul = 1 / (0.60 + 0.40 / (1 + execCfg.lowHpBonus));
        const bossCullMul = 1 / Math.max(0.5, 1 - execCfg.bossCullPct);
        const mobCullMul = 1 / Math.max(0.5, 1 - execCfg.mobCullPct);
        dpsSingle = Math.round(dpsSingle * below40Mul * bossCullMul);
        dpsAoe = Math.round(dpsAoe * below40Mul * mobCullMul);
      }
      if (cursedSpec) {
        const cursedAmpMul = 1 + cursedSpec.amp * 0.92;
        dpsSingle = Math.round(dpsSingle * cursedAmpMul);
        dpsAoe = Math.round(dpsAoe * cursedAmpMul);
      }

      const statuses = [];
      if (spell.element === "fire" || hasBurnSpread) statuses.push("burn");
      if (spell.element === "cold" || iceBoomTier > 0) statuses.push("chill");
      if (spell.element === "poison" || poisonCloudTier > 0) statuses.push("poison");
      if (spell.element === "lightning" || shockTier > 0) statuses.push("shock");
      if (spell.element === "blood" || spell.id === "orbit_blades" || bloodBoomTier > 0) statuses.push("bleed");
      if (spell.id === "arcane_nova") statuses.push("sunder");

      const mechanics = [];
      if (overchargeCount > 0) mechanics.push(`Przeciążenie ×${overchargeCount}`);
      if (echoMult > 0) mechanics.push(`Echo Zaklęcia (+${Math.round(echoMult * 100)}%)`);
      if (hasBloodSacrifice) mechanics.push("Krwawa Ofiara (0 Many, -18% CD)");
      if (forkSpec) mechanics.push(`Rozszczepienie (${forkSpec.count} odłamki${forkSpec.ricochet > 0 ? ", +1 odbicie" : ""})`);
      if (vortexSpec) mechanics.push(`Wir Grawitacji (${vortexSpec.duration.toFixed(1)}s, -35% Ruchu)`);
      if (execCfg) mechanics.push(`Kat Egzekutor (Dobitka ${(execCfg.mobCullPct * 100).toFixed(1)}% / Boss ${(execCfg.bossCullPct * 100).toFixed(0)}%)`);
      if (cursedSpec) mechanics.push(`Przeklęta Ziemia (+${Math.round(cursedSpec.amp * 100)}% obr., -20% Pancerza)`);
      if (hasBurnSpread) mechanics.push("Szerzenie Ognia");
      if (iceBoomTier > 0) mechanics.push(`Wybuch Lodu (${(4.0 + iceBoomTier * 1.2).toFixed(1)}% HP)`);
      if (bloodBoomTier > 0) mechanics.push(`Krwawa Eksplozja (${(4.0 + bloodBoomTier * 1.1).toFixed(1)}% HP)`);
      if (poisonCloudTier > 0) mechanics.push(`Chmura Trucizny (${(2.5 + poisonCloudTier * 0.8).toFixed(1)}s)`);
      if (shockTier > 0) mechanics.push("Porażenie (+25% DMG)");
      if (leechBonus > 0 || spell.element === "blood") mechanics.push(`Kradzież +${Math.round((leechBonus + (spell.element === "blood" ? 0.04 : 0)) * 100)}%`);
      if (shieldAmt > 0) mechanics.push(`Bariera +${shieldAmt}`);
      if (goldBonus > 0) mechanics.push(`Złoto +${Math.round(goldBonus * 100)}%`);
      if (s.weaponClass === "staff") mechanics.push("Echo Kostura (+19% DPS)");
      if (hasKorisRing) mechanics.push("Rezonans Korisa (-1.2s CD / 6s)");
      if (hitProcTier > 0) mechanics.push(`Kontra przy Tarczowaniu (+${20 + hitProcTier * 10}%)`);
      if (moveDmgBonus > 1) mechanics.push(`Ruch: +${Math.round((moveDmgBonus - 1) * 100)}% DMG`);

      return {
        spellId: spell.id,
        spell,
        skillTier: tSkill,
        isSupportUtility: false,
        rawHit: perHitRaw,
        critHit,
        avgHit,
        hitsSingle: Math.round(hitsSingle * 10) / 10,
        hitsAoe: Math.round(hitsAoe * 10) / 10,
        baseCd: spell.baseCd || 3.0,
        effCd: Math.round(effCd * 100) / 100,
        realCdSingle: Math.round(realCdSingle * 100) / 100,
        realCdAoe: Math.round(realCdAoe * 100) / 100,
        castsPerSecSingle: Math.round(cpsSingle * 100) / 100,
        castsPerSecAoe: Math.round(cpsAoe * 100) / 100,
        manaPerSec: Math.round((effManaCost / Math.max(0.35, realCdSingle)) * 10) / 10,
        dpsSingle,
        dpsAoe,
        deliverySummary,
        statuses,
        mechanics,
        staffEcho: s.weaponClass === "staff",
        goldBonusPct: Math.round(goldBonus * 100),
        leechPct: Math.round((leechBonus + (spell.element === "blood" ? 0.04 : 0)) * 100),
        shieldAmt
      };
    }

    computeSpellChainReport(chainIdx, st = null) {
      const slot = this.spellSlots?.[chainIdx];
      if (!slot) return null;
      const s = st || this.getHeroStats();
      if (!slot.unlocked || !slot.spellId) {
        return { chainIdx, unlocked: Boolean(slot.unlocked), unlockLevel: slot.unlockLevel || 1, empty: true, dpsSingle: 0, dpsAoe: 0, manaPerSec: 0, statuses: [], mechanics: [] };
      }
      const skGem = this.getGemByUid(slot.skillUid);
      const sups = this.getSlotSupportGems(slot);
      const skQual = skGem ? (skGem.quality || 0) : 0;
      const linked = this._computeSpellMath(slot.spellId, skGem ? skGem.tier : 1, sups, s, skQual);
      const unlinked = this._computeSpellMath(slot.spellId, skGem ? skGem.tier : 1, [], s, skQual);
      const supportGainPct = unlinked && unlinked.dpsSingle > 0
        ? Math.round(((linked.dpsSingle - unlinked.dpsSingle) / unlinked.dpsSingle) * 100)
        : 0;
      const supportGainAoePct = unlinked && unlinked.dpsAoe > 0
        ? Math.round(((linked.dpsAoe - unlinked.dpsAoe) / unlinked.dpsAoe) * 100)
        : 0;
      return {
        chainIdx,
        unlocked: true,
        empty: false,
        skillGem: skGem,
        supportGems: sups,
        supportCount: sups.length,
        baseRawHit: unlinked ? unlinked.rawHit : linked.rawHit,
        baseDpsSingle: unlinked ? unlinked.dpsSingle : linked.dpsSingle,
        supportGainPct,
        supportGainAoePct,
        ...linked
      };
    }

    computeGemDamagePreview(gem, st = null) {
      if (!gem) return null;
      const s = st || this.getHeroStats();
      const tier = gem.tier || 1;

      if (gem.kind === "skill") {
        const standalone = this._computeSpellMath(gem.gemId, tier, [], s, gem.quality || 0);
        if (!standalone) return null;
        let linked = null;
        if (gem.equippedChain !== null && gem.equippedChain !== undefined) {
          linked = this.computeSpellChainReport(gem.equippedChain, s);
        }
        return {
          kind: "skill",
          tier,
          standalone,
          linked,
          isEquipped: Boolean(linked && !linked.empty)
        };
      }

      // Support Gem: simulate its exact impact on every active equipped spell chain!
      const def = RUNES[gem.gemId];
      if (!def) return null;
      const chainImpacts = [];
      for (let i = 0; i < (this.spellSlots || []).length; i++) {
        const slot = this.spellSlots[i];
        if (!slot || !slot.unlocked || !slot.spellId) continue;
        const skGem = this.getGemByUid(slot.skillUid);
        const skQual = skGem ? (skGem.quality || 0) : 0;
        const currentSups = this.getSlotSupportGems(slot);
        const alreadyInside = currentSups.some((g) => g.uid === gem.uid);
        const baseMath = this._computeSpellMath(slot.spellId, skGem ? skGem.tier : 1, alreadyInside ? currentSups.filter((g) => g.uid !== gem.uid) : currentSups, s, skQual);
        const withMath = this._computeSpellMath(slot.spellId, skGem ? skGem.tier : 1, alreadyInside ? currentSups : [...currentSups, gem], s, skQual);
        if (!baseMath || !withMath) continue;
        const deltaSingle = withMath.dpsSingle - baseMath.dpsSingle;
        const deltaAoe = withMath.dpsAoe - baseMath.dpsAoe;
        const pctSingle = baseMath.dpsSingle > 0 ? Math.round((deltaSingle / baseMath.dpsSingle) * 100) : 0;
        const pctAoe = baseMath.dpsAoe > 0 ? Math.round((deltaAoe / baseMath.dpsAoe) * 100) : 0;
        chainImpacts.push({
          chainIdx: i,
          spellId: slot.spellId,
          spellName: SPELLS[slot.spellId]?.name || slot.spellId,
          spellColor: SPELLS[slot.spellId]?.color || "#c084fc",
          alreadyInside,
          deltaSingle,
          deltaAoe,
          pctSingle,
          pctAoe,
          newDpsSingle: withMath.dpsSingle,
          newDpsAoe: withMath.dpsAoe,
          newRawHit: withMath.rawHit,
          newEffCd: withMath.realCdSingle
        });
      }

      // Best chain recommendation (highest AoE/Single combined gain)
      const bestImpact = [...chainImpacts].sort((a, b) => (b.deltaSingle + b.deltaAoe * 0.5) - (a.deltaSingle + a.deltaAoe * 0.5))[0] || null;
      const grantedStatuses = [];
      if (gem.gemId === "eff_burn_spread") grantedStatuses.push("burn");
      if (gem.gemId === "eff_ice_boom") grantedStatuses.push("chill");
      if (gem.gemId === "eff_poison_cloud") grantedStatuses.push("poison");
      if (gem.gemId === "eff_shock") grantedStatuses.push("shock");
      if (gem.gemId === "eff_blood_boom") grantedStatuses.push("bleed");

      return {
        kind: gem.kind,
        tier,
        def,
        shortStat: typeof def.shortStat === "function" ? def.shortStat(tier) : "",
        chainImpacts,
        bestImpact,
        grantedStatuses
      };
    }

    computeBuildDpsReport(targetTier = null) {
      const s = this.getHeroStats();
      const wc = s.weaponDef || getWeaponClassDef(s.weaponClass);
      const critChance = clamp(s.critChance || 0.12, 0, 1.0);
      const critMult = s.critMult || 1.75;
      const critExpected = 1 + critChance * (critMult - 1);
      const aps = Math.max(0.5, s.aps || 1.2);
      const statusSources = { burn: [], chill: [], poison: [], shock: [], bleed: [], sunder: [] };
      const addStatusSource = (key, label) => {
        if (statusSources[key] && !statusSources[key].includes(label)) statusSources[key].push(label);
      };

      // --- 1. WEAPON & CLASS PASSIVE BREAKDOWN ---
      const wClass = s.weaponClass || "sword";
      const wpnItem = this.equipment?.weapon || null;
      let wpnNormalRaw = s.attackDmg;
      let wpnSpecialRaw = Math.round(s.attackDmg * 1.4);
      let wpnSpecialLabel = "Co 3. cios (Ciężki)";
      let wpnDpsSingle = 0;
      let wpnDpsAoe = 0;
      const wpnNotes = [];

      if (wClass === "staff") {
        const extraBounces = this.hasBreakthrough("staff_prismatic_split") ? 2 : 0;
        const totalBounces = 1 + (this.hasTrait("ricochet_barrage") ? 2 : 0) + extraBounces;
        const splitFactor = this.hasBreakthrough("staff_prismatic_split") ? (1 + 0.24 * 0.72) : 1;
        wpnNormalRaw = Math.round(s.spellPower * 1.14);
        wpnSpecialRaw = Math.round(s.spellPower * 1.54);
        const avgPerShot = (wpnNormalRaw * 2 + wpnSpecialRaw) / 3 * critExpected * splitFactor;
        wpnDpsSingle = Math.round(avgPerShot * aps);
        wpnDpsAoe = Math.round(avgPerShot * (1 + Math.min(3, totalBounces) * 0.82) * aps);
        wpnSpecialLabel = "Co 3. strzał (1.54× Magii + obszar)";
        wpnNotes.push(`+${Math.round(30)}% Magii i +35% reg. Many (Pasywka Kostura)`);
        wpnNotes.push(`Odbicia pocisku: +${totalBounces} celów • 25% szansa na Echo Zaklęcia (0 Many)`);
      } else if (wClass === "bow") {
        const frostRain = this.hasBreakthrough("bow_frost_rain");
        const arrowCount = frostRain ? 7 : 5;
        wpnNormalRaw = Math.round(s.attackDmg * 1.08);
        wpnSpecialRaw = Math.round(s.attackDmg * 0.92);
        const avgSingleCycle = (wpnNormalRaw * 3 + wpnSpecialRaw * 1.65) / 4 * critExpected;
        const avgAoeCycle = (wpnNormalRaw * 2.5 * 3 + wpnSpecialRaw * arrowCount * 2.1) / 4 * critExpected;
        wpnDpsSingle = Math.round(avgSingleCycle * aps);
        wpnDpsAoe = Math.round(avgAoeCycle * aps);
        wpnSpecialLabel = `Co 4. strzał: Salwa ${arrowCount} przebijających strzał`;
        wpnNotes.push("+10% szybkości biegu pod uniki WASD");
        if (frostRain) {
          wpnNotes.push("Przełom: Lodowy Deszcz (+2 strzały, gwarantowany Mróz!)");
          addStatusSource("chill", "Łuk (Lodowy Deszcz)");
        }
        if (wpnItem && wpnItem.uniqueId === "skeletal_sovereign_bow") {
          addStatusSource("bleed", "Unikat: Łuk Kościanego Władcy (Krwawienie)");
        }
      } else if (wClass === "daggers") {
        // v0.8.0 Rebalanced Daggers: Double-strike + +15% Evasion + +8% Move + Frenzy ramp!
        wpnNormalRaw = Math.round(s.attackDmg * 0.56) * 2;
        wpnSpecialRaw = Math.round(s.attackDmg * 0.66) * 2;
        const frenzyFactor = 1 + Math.min(5, Math.round(critChance * 10)) * 0.05;
        const avgCycle = (wpnNormalRaw * 2 + wpnSpecialRaw) / 3 * critExpected * frenzyFactor;
        wpnDpsSingle = Math.round(avgCycle * aps);
        wpnDpsAoe = Math.round(avgCycle * 3.0 * aps);
        wpnSpecialLabel = "Podwójne pchnięcie (2× cios/atak) + Szał na Krytyk";
        wpnNotes.push("Każdy atak to 2 błyskawiczne ciosy (podwójna szansa na Krytyk)");
        wpnNotes.push("+15% Unik obrażeń & +8% Bieg • Krok Cienia [SPACJA] + Szał Bojowy");
        if (this.hasBreakthrough("daggers_phantom_bleed")) {
          addStatusSource("bleed", "Sztylety (Przełom: Krwawy Krok Cienia)");
        }
        if (this._hasEquippedUnique("kastety_thc")) {
          wpnNotes.push("Unikat: Kastety THC — co 5s Mocarz (+100% Szybkości Ataku i 100% Krytyk na 1s)");
        }
      } else if (wClass === "warhammer") {
        const aftershock = this.hasBreakthrough("warhammer_seismic_aftershock");
        const thunder = this.hasBreakthrough("warhammer_thunder_crush");
        wpnNormalRaw = Math.round(s.attackDmg * 1.32);
        wpnSpecialRaw = Math.round(s.attackDmg * 1.75);
        const aftershockMul = aftershock ? 1.28 : 1.0;
        const avgCycle = (wpnNormalRaw * 2 + Math.round(s.attackDmg * 1.55) + wpnSpecialRaw * 0.5) / 3.5 * critExpected * aftershockMul;
        wpnDpsSingle = Math.round(avgCycle * aps);
        wpnDpsAoe = Math.round(avgCycle * 3.8 * aps);
        wpnSpecialLabel = "Co 3. cios / Pęd Kolosa: Fala uderzeniowa + Rozbicie Pancerza";
        wpnNotes.push("+20% Max HP na stałe • Co 3. cios: ogłuszająca fala uderzeniowa 360°");
        if (aftershock) wpnNotes.push("Przełom: Wstrząs Wtórny (+85% DMG po 0.45s)");
        if (thunder) {
          wpnNotes.push("Przełom: Piorunujący Młot (Porażenie +25% DMG!)");
          addStatusSource("shock", "Młot (Piorunujący Młot)");
        }
        addStatusSource("sunder", "Młot (co 3. cios / Pęd Kolosa — Rozbicie Pancerza)");
      } else {
        // Sword
        const crimsonArc = this.hasBreakthrough("sword_crimson_arc");
        wpnNormalRaw = Math.round(s.attackDmg * 1.02);
        wpnSpecialRaw = Math.round(s.attackDmg * 1.40);
        const avgCycle = (wpnNormalRaw * 2 + wpnSpecialRaw) / 3 * critExpected;
        wpnDpsSingle = Math.round(avgCycle * aps);
        wpnDpsAoe = Math.round(avgCycle * (crimsonArc ? 3.5 : 2.9) * aps);
        wpnSpecialLabel = "Co 3. cięcie (1.40×) + Parada Tarczą co 6.5s";
        wpnNotes.push("Parada / Tarcza [SPACJA] szybciej (6.5s) + Bariera 12% Max HP przy paradzie");
        if (crimsonArc) {
          wpnNotes.push("Przełom: Szkarłatny Łuk (+35% zasięgu, 30% Krwawienie)");
          addStatusSource("bleed", "Miecz (Przełom: Szkarłatny Łuk 30%)");
        }
        if (wpnItem && wpnItem.uniqueId === "miecz_tadka_z_firmy") {
          wpnNotes.push("Unikat: Klinga Tadka — co 4. cięcie ognista fala (135% Ataku, Podpalenie) + 10% Bariery");
        }
      }

      if (this.hasTrait("blood_edge")) addStatusSource("bleed", "Cecha: Krwawe Ostrze");
      if (this.hasTrait("shield_breaker")) addStatusSource("sunder", "Cecha: Rozbijacz Tarcz");
      if (this.hasTrait("lightning_pulse")) addStatusSource("shock", "Cecha: Błyskawiczny Impuls");

      // --- 2. ALL 4 SPELL CHAINS ---
      const chains = [];
      let spellsDpsSingle = 0;
      let spellsDpsAoe = 0;
      let totalManaPerSec = 0;
      for (let i = 0; i < (this.spellSlots || []).length; i++) {
        const rep = this.computeSpellChainReport(i, s);
        chains.push(rep);
        if (rep && !rep.empty) {
          spellsDpsSingle += rep.dpsSingle || 0;
          spellsDpsAoe += rep.dpsAoe || 0;
          totalManaPerSec += rep.manaPerSec || 0;
          for (const stKey of (rep.statuses || [])) {
            addStatusSource(stKey, `Łańcuch #${i + 1}: ${rep.spell.name}`);
          }
        }
      }

      // --- 3. EQUIPPED ITEM POWERS, BOSS UNIQUES & WEAPON TRAITS ---
      const baseStat = Math.max(s.attackDmg, s.spellPower);
      const powerGroups = new Map();
      for (const [slotKey, it] of Object.entries(this.equipment || {})) {
        if (!it || !it.power || !it.power.id) continue;
        const pid = it.power.id;
        if (!powerGroups.has(pid)) {
          powerGroups.set(pid, { power: it.power, count: 0, slots: [], items: [] });
        }
        const g = powerGroups.get(pid);
        g.count++;
        g.slots.push(slotKey);
        g.items.push(it.name);
      }

      const powers = [];
      let powersDpsSingle = 0;
      let powersDpsAoe = 0;
      const tierRef = targetTier || this.activeMapConfig?.tier || this.tier || 1;
      const baseMLvlRef = this.getMapMonsterLevel(tierRef, this.difficulty);
      const dRef = Math.max(0, baseMLvlRef - 1);
      const hpScaleRef = (1 + dRef * 0.075) * Math.pow(1.038, dRef);
      const avgMobHpRef = Math.round(96 * hpScaleRef);

      for (const [pid, grp] of powerGroups.entries()) {
        const p = grp.power;
        const pScale = this.getItemPowerScale(pid);
        let hitDmg = 0;
        let critHitDmg = 0;
        let pDpsSingle = 0;
        let pDpsAoe = 0;
        let cadenceLabel = p.triggerChip || "Pasywna";
        let detail = "";

        if (pid === "volley_plus_2") {
          hitDmg = Math.round(baseStat * 0.50 * pScale);
          critHitDmg = Math.round(hitDmg * critMult);
          const avg = hitDmg * critExpected;
          pDpsSingle = Math.round(avg * 1.15 * aps);
          pDpsAoe = Math.round(avg * 2 * 2.4 * aps);
          cadenceLabel = `Każdy atak (${aps.toFixed(2)}/s)`;
          detail = `2× przebijający pocisk po ${hitDmg} obr. (Kryt: ${critHitDmg})`;
        } else if (pid === "frost_nova_3rd") {
          hitDmg = Math.round(baseStat * 0.92 * pScale);
          critHitDmg = Math.round(hitDmg * critMult);
          const avg = hitDmg * critExpected;
          const procsPerSec = aps / 3;
          pDpsSingle = Math.round(avg * procsPerSec);
          pDpsAoe = Math.round(avg * 3.4 * procsPerSec);
          cadenceLabel = `Co 3. cios (${procsPerSec.toFixed(2)}/s)`;
          detail = `Nowa 360° za ${hitDmg} obr. (Kryt: ${critHitDmg}) + Zamrożenie`;
          addStatusSource("chill", `Moc: ${p.name}`);
        } else if (pid === "crit_chain_lightning") {
          const avgBasicHit = Math.round(baseStat * 1.15 * critMult);
          hitDmg = Math.round(avgBasicHit * 0.42 * pScale);
          critHitDmg = hitDmg; // allowCrit: false
          const procsPerSec = Math.min(1 / 0.85, aps * critChance * 1.25);
          pDpsSingle = Math.round(hitDmg * 0.35 * procsPerSec); // jumps to nearby foes, low on solo boss
          pDpsAoe = Math.round(hitDmg * 3.4 * procsPerSec);
          cadenceLabel = `Na Krytyk (CD 0.85s • ~${procsPerSec.toFixed(2)}/s)`;
          detail = `Przeskakuje 4 cele po ${hitDmg} obr. + Porażenie (+25% DMG!)`;
          addStatusSource("shock", `Moc: ${p.name}`);
        } else if (pid === "orbiting_blades_proc") {
          hitDmg = Math.max(4, Math.round(baseStat * 0.62 * pScale));
          critHitDmg = Math.round(hitDmg * critMult);
          const avg = hitDmg * critExpected;
          const procsPerSec = aps / 4;
          pDpsSingle = Math.round(avg * 4.5 * procsPerSec);
          pDpsAoe = Math.round(avg * 11.5 * procsPerSec);
          cadenceLabel = `Co 4. cios (${procsPerSec.toFixed(2)}/s)`;
          detail = `3 ostrza po ${hitDmg} obr. (4.0s) + Krwawienie`;
          addStatusSource("bleed", `Moc: ${p.name}`);
        } else if (pid === "venom_fissure_hit") {
          hitDmg = Math.max(8, Math.round(baseStat * 0.72 * pScale)); // DPS per puddle
          critHitDmg = hitDmg;
          const procsPerSec = aps / 3;
          const activePuddles = Math.min(2.2, procsPerSec * 3.6);
          pDpsSingle = Math.round(hitDmg * Math.min(1.6, activePuddles));
          pDpsAoe = Math.round(hitDmg * activePuddles * 3.2);
          cadenceLabel = `Co 3. cios (plama 3.6s)`;
          detail = `Kałuża kwasu ${hitDmg} DPS/plamę + 2× Trucizna`;
          addStatusSource("poison", `Moc: ${p.name}`);
        } else if (pid === "guard_fire_wave") {
          hitDmg = Math.round(baseStat * 1.05 * pScale);
          critHitDmg = Math.round(hitDmg * critMult);
          const avg = hitDmg * critExpected;
          const guardCd = Math.max(3.2, s.guardMaxCd || 6.5);
          pDpsSingle = Math.round(avg / guardCd);
          pDpsAoe = Math.round((avg * 4.2) / guardCd);
          cadenceLabel = `Tarcza [SPACJA] (co ${guardCd.toFixed(1)}s)`;
          detail = `Fala ognia za ${hitDmg} obr. (Kryt: ${critHitDmg}) + Podpalenie + 10% Bariery`;
          addStatusSource("burn", `Moc: ${p.name}`);
        } else if (pid === "blood_nova_dash") {
          hitDmg = Math.round(baseStat * 1.55 * pScale);
          critHitDmg = Math.round(hitDmg * critMult);
          const avg = hitDmg * critExpected;
          const guardCd = Math.max(3.2, s.guardMaxCd || 6.5);
          const freq = (1 / guardCd) + (1 / 6.5);
          pDpsSingle = Math.round(avg * freq);
          pDpsAoe = Math.round(avg * 4.0 * freq);
          cadenceLabel = `Tarcza [SPACJA] / Pęd [Q]`;
          detail = `Fala krwi 220px za ${hitDmg} obr. + Krwawienie + Leczenie +${Math.round(s.maxHp * 0.06)} HP`;
          addStatusSource("bleed", `Moc: ${p.name}`);
        } else if (pid === "corpse_explosion_30") {
          hitDmg = Math.min(Math.max(10, Math.round(avgMobHpRef * 0.045 * pScale)), Math.max(18, Math.round(baseStat * 0.85 * pScale)));
          const boostedDmg = Math.min(Math.max(14, Math.round(avgMobHpRef * 0.070 * pScale)), Math.max(24, Math.round(baseStat * 1.15 * pScale)));
          critHitDmg = boostedDmg;
          pDpsSingle = 0; // requires enemy kills
          pDpsAoe = Math.round(hitDmg * 1.8 * 1.1);
          cadenceLabel = `Przy zabiciu (4.5%–7% HP wroga)`;
          detail = `Wybuch zwłok za ~${hitDmg} obr. (do ${boostedDmg} przy ≥2 statusach, ×${pScale.toFixed(1)})`;
        }

        powersDpsSingle += pDpsSingle;
        powersDpsAoe += pDpsAoe;
        powers.push({
          id: pid,
          name: p.name,
          color: p.color || "#f59e0b",
          bgArt: p.bgArt || null,
          count: grp.count,
          scale: Math.round(pScale * 100),
          hitDmg,
          critHitDmg,
          dpsSingle: pDpsSingle,
          dpsAoe: pDpsAoe,
          cadenceLabel,
          detail,
          items: grp.items
        });
      }

      // Add significant Weapon Traits & Boss Uniques to powers list
      if (this.hasTrait("lightning_pulse")) {
        const hit = Math.max(2, Math.round(s.attackDmg * 0.45));
        const pps = aps / 4;
        const dS = Math.round(hit * pps);
        const dA = Math.round(hit * 3.0 * pps);
        powersDpsSingle += dS;
        powersDpsAoe += dA;
        powers.push({
          id: "trait_lightning_pulse",
          name: "Cecha: Błyskawiczny Impuls",
          color: "#fde047",
          count: 1,
          scale: 100,
          hitDmg: hit,
          critHitDmg: hit,
          dpsSingle: dS,
          dpsAoe: dA,
          cadenceLabel: "Co 4. trafienie bronią",
          detail: `Impuls elektryczny 140px za ${hit} obr. + Porażenie (+25% DMG)`,
          items: [wpnItem?.name || "Broń"]
        });
      }
      if (this.hasTrait("death_detonation") && statusSources.burn.length > 0) {
        const hit = Math.min(Math.max(10, Math.round(avgMobHpRef * 0.065)), Math.round(baseStat * 1.15));
        const dA = Math.round(hit * 1.6);
        powersDpsAoe += dA;
        powers.push({
          id: "trait_death_detonation",
          name: "Cecha: Wybuch Śmierci",
          color: "#fb923c",
          count: 1,
          scale: 100,
          hitDmg: hit,
          critHitDmg: hit,
          dpsSingle: 0,
          dpsAoe: dA,
          cadenceLabel: "Zabity podpalony wróg",
          detail: `Podpalone zwłoki wybuchają za 6.5% HP (~${hit} obr.)`,
          items: [wpnItem?.name || "Broń"]
        });
      }
      let tataBarrier = 0;
      let tataWaveDmg = 0;
      let korisManaPerSec = 0;
      for (const it of Object.values(this.equipment || {})) {
        if (!it || !it.isUnique || !it.uniquePassive) continue;
        const uid = it.uniqueId || "";
        let uHit = Math.round(baseStat * 1.25);
        let uCrit = Math.round(uHit * critMult);
        let uDpsSingle = Math.round(baseStat * 0.35);
        let uDpsAoe = Math.round(baseStat * 0.95);
        let uCadence = it.name;
        let uDetail = it.uniquePassive.desc;
        let uColor = "#fb923c";

        if (uid === "magma_colossus_aegis") {
          addStatusSource("burn", `Unikat: ${it.name} (Ślad Lawy)`);
        } else if (uid === "ignis_worldbreaker_hammer") {
          addStatusSource("sunder", `Unikat: ${it.name} (Kowadło Rozbicia)`);
        } else if (uid === "lichwala_orbital_staff") {
          addStatusSource("shock", `Unikat: ${it.name} (Wiązka z Orbity)`);
        } else if (uid === "kastety_thc") {
          const frenzy = this.hero?.frenzyStacks || 0;
          const apsBracket = 1 + (this.bonuses?.apsPct || 0) / 100 + frenzy * 0.08 + (this.hasBreakthrough("daggers_blood_tempo") ? 0.12 : 0);
          const mocarzActiveNow = (this.hero?.thcBuffTimer || 0) > 0;
          const mocarzApsMul = mocarzActiveNow ? 1.0 : ((apsBracket + 1.0) / Math.max(0.5, apsBracket));
          const mocarzGainRatio = mocarzActiveNow ? 0 : Math.max(0, (mocarzApsMul * (critMult / Math.max(1, critExpected)) - 1) * 0.20);
          uHit = wpnNormalRaw;
          uCrit = Math.round(wpnNormalRaw * critMult);
          uDpsSingle = Math.round(wpnDpsSingle * mocarzGainRatio);
          uDpsAoe = Math.round(wpnDpsAoe * mocarzGainRatio);
          uCadence = "Co 5.0s na 1.0s (20% czasu)";
          uDetail = `${it.uniquePassive.desc} (+${Math.round(mocarzGainRatio * 100)}% średniego DPS broni)`;
          uColor = "#4ade80";
        } else if (uid === "miecz_tadka_z_firmy") {
          addStatusSource("burn", `Unikat: ${it.name} (Nadgodziny na Fali)`);
          uHit = Math.max(4, Math.round(s.attackDmg * 1.35));
          uCrit = Math.round(uHit * critMult);
          const procsPerSec = aps / 4;
          uDpsSingle = Math.round(uHit * critExpected * procsPerSec);
          uDpsAoe = Math.round(uHit * critExpected * 3.4 * procsPerSec);
          uCadence = "Co 4. cięcie Miecza (380px)";
        } else if (uid === "helm_korony_obszczymura") {
          addStatusSource("poison", `Unikat: ${it.name} (Aura Zgrozy — 2× Trucizna)`);
          uHit = Math.max(4, Math.round(s.spellPower * 0.28));
          uCrit = uHit;
          const procsPerSec = 1 / 2.5;
          uDpsSingle = Math.round(uHit * procsPerSec);
          uDpsAoe = Math.round(uHit * 4.5 * procsPerSec);
          uCadence = "Aura co 2.5s (190px)";
          uColor = "#4ade80";
        } else if (uid === "buty_miska_z_nadarzyna") {
          addStatusSource("shock", `Unikat: ${it.name} (Iskry Porażenia)`);
          uHit = Math.max(6, Math.round(baseStat * 0.75));
          uCrit = Math.round(uHit * critMult);
          const procsPerSec = 0.65 / 4.0;
          uDpsSingle = Math.round(uHit * critExpected * procsPerSec);
          uDpsAoe = Math.round(uHit * critExpected * 3 * procsPerSec);
          uCadence = "Bieg WASD co 4.0s (3 iskry)";
          uColor = "#fde047";
        } else if (uid === "pierscien_wiecznego_korisa") {
          korisManaPerSec = Math.round((s.maxMana * 0.25 / 6.0) * 10) / 10;
          uHit = 0;
          uCrit = 0;
          uDpsSingle = 0; // Already factored directly into Spell Chains (-1.2s CD / 6s)
          uDpsAoe = 0;
          uCadence = "Co 6.0s (-1.2s CD + 25% Many)";
          uDetail = `${it.uniquePassive.desc} (+${korisManaPerSec.toFixed(1)} Many/s w bilansie)`;
          uColor = "#38bdf8";
        } else if (uid === "zbroja_twojego_taty_prime") {
          tataBarrier = Math.round(s.maxHp * 0.35);
          tataWaveDmg = Math.max(8, Math.round(s.maxHp * 0.14));
          uHit = tataWaveDmg;
          uCrit = tataWaveDmg;
          uDpsSingle = Math.round(tataWaveDmg / 10.0);
          uDpsAoe = Math.round((tataWaveDmg * 3.5) / 10.0);
          uCadence = "Poniżej 45% HP (CD 10s)";
          uDetail = `${it.uniquePassive.desc} (+${tataBarrier} Bariery)`;
          uColor = "#facc15";
        }

        powers.push({
          id: `unique_${uid || it.name}`,
          name: `Unikat: ${it.uniquePassive.name}`,
          color: uColor,
          count: 1,
          scale: 100,
          hitDmg: uHit,
          critHitDmg: uCrit,
          dpsSingle: uDpsSingle,
          dpsAoe: uDpsAoe,
          cadenceLabel: uCadence,
          detail: uDetail,
          items: [it.name]
        });
        powersDpsSingle += uDpsSingle;
        powersDpsAoe += uDpsAoe;
      }

      // --- 4. STATUS EFFECTS & DoT DAMAGE ---
      const activeStatuses = [];
      let dotDpsSingle = 0;
      let dotDpsAoe = 0;
      const refHit = Math.max(s.attackDmg, s.spellPower) * critExpected;

      if (statusSources.burn.length > 0) {
        const burnDps = Math.round(refHit * 0.24);
        dotDpsSingle += burnDps;
        dotDpsAoe += Math.round(burnDps * 2.6);
        activeStatuses.push({ id: "burn", name: "Podpalenie", color: "#fb923c", dpsSingle: burnDps, dpsAoe: Math.round(burnDps * 2.6), desc: `~${burnDps} obr./s (24% ciosu przez 3.6s)`, sources: statusSources.burn });
      }
      if (statusSources.bleed.length > 0) {
        const bleedMul = this.hasTrait("blood_edge") ? 1.25 : 1.0;
        const bleedDps = Math.round(refHit * 0.16 * bleedMul * 2.4); // ~2.4 avg stacks (max 3)
        dotDpsSingle += bleedDps;
        dotDpsAoe += Math.round(bleedDps * 2.2);
        activeStatuses.push({ id: "bleed", name: "Krwawienie", color: "#e11d48", dpsSingle: bleedDps, dpsAoe: Math.round(bleedDps * 2.2), desc: `~${bleedDps} obr./s (do 3 ładunków przez 4s)`, sources: statusSources.bleed });
      }
      if (statusSources.poison.length > 0) {
        const poisDps = Math.round(refHit * 0.14 * 3.4); // ~3.4 avg stacks (max 5)
        dotDpsSingle += poisDps;
        dotDpsAoe += Math.round(poisDps * 2.8);
        activeStatuses.push({ id: "poison", name: "Trucizna", color: "#4ade80", dpsSingle: poisDps, dpsAoe: Math.round(poisDps * 2.8), desc: `~${poisDps} obr./s (do 5 ładunków przez 4.5s)`, sources: statusSources.poison });
      }
      const hasShock = statusSources.shock.length > 0;
      if (hasShock) {
        activeStatuses.push({ id: "shock", name: "Porażenie", color: "#fde047", dpsSingle: 0, dpsAoe: 0, desc: "+25% WSZYSTKICH obrażeń w porażony cel (3.5s)", sources: statusSources.shock });
      }
      const hasChill = statusSources.chill.length > 0;
      if (hasChill) {
        activeStatuses.push({ id: "chill", name: "Mróz / Spowolnienie", color: "#67e8f9", dpsSingle: 0, dpsAoe: 0, desc: "Spowalnia wrogów o 35% i otwiera Kruszenie Mrozu", sources: statusSources.chill });
      }
      const hasSunder = statusSources.sunder.length > 0;
      if (hasSunder) {
        activeStatuses.push({ id: "sunder", name: "Rozbicie Pancerza", color: "#f59e0b", dpsSingle: 0, dpsAoe: 0, desc: "-8% do -24% pancerza wroga (3 ładunki)", sources: statusSources.sunder });
      }

      // --- 5. COMBO & ELEMENTAL REACTION SCANNER (ALL 6 REACTIONS + GEM×GEAR SYNERGIES) ---
      const rMul = s.reactionDmgMul || 1.0;
      const activeCombos = [];
      const nearCombos = [];
      let combosDpsSingle = 0;
      let combosDpsAoe = 0;

      const checkReaction = (cfg) => {
        const okA = cfg.hasA;
        const okB = cfg.hasB;
        if (okA && okB) {
          combosDpsSingle += cfg.dpsSingle;
          combosDpsAoe += cfg.dpsAoe;
          activeCombos.push({
            id: cfg.id,
            category: "Reakcja Żywiołów",
            name: cfg.name,
            color: cfg.color,
            formula: cfg.formula,
            procDmg: cfg.procDmg,
            dpsSingle: cfg.dpsSingle,
            dpsAoe: cfg.dpsAoe,
            sourcesText: cfg.sourcesText,
            desc: cfg.desc
          });
        } else if (okA || okB) {
          nearCombos.push({
            id: cfg.id,
            name: cfg.name,
            color: cfg.color,
            have: okA ? cfg.labelA : cfg.labelB,
            missing: okA ? cfg.hintB : cfg.hintA,
            potentialDmg: cfg.procDmg,
            desc: cfg.desc
          });
        }
      };

      // 1. Kruszenie Mrozu (Chill + Crit >= 12% or Warhammer) — v0.7.1 rebalanced (consumes Chill, 4.2s CD)
      const shatterDmg = Math.round(s.attackDmg * 0.72 * rMul);
      checkReaction({
        id: "frost_shatter",
        name: "❄️ Kruszenie Mrozu",
        color: "#67e8f9",
        hasA: hasChill,
        hasB: critChance >= 0.12 || wClass === "warhammer",
        labelA: `Mróz (${statusSources.chill[0] || ""})`,
        labelB: wClass === "warhammer" ? "Młot Dwuręczny" : `Krytyk ${Math.round(critChance * 100)}%`,
        hintA: "Dodaj klejnot Lodowy Rozbłysk / Wybuch Lodu lub Moc Lodowej Nowy",
        hintB: "Zwiększ Szansę na Krytyk (min. 12%) lub użyj Młota",
        procDmg: shatterDmg,
        dpsSingle: Math.round(shatterDmg / 4.4),
        dpsAoe: Math.round((shatterDmg * 2.3) / 4.2),
        formula: `72% Ataku × ${rMul.toFixed(2)} = ${shatterDmg} obr. (110px, zużywa Mróz, co 4.2s)`,
        sourcesText: `${statusSources.chill[0] || "Mróz"} + ${wClass === "warhammer" ? "Młot" : `Krytyk ${Math.round(critChance * 100)}%`}`,
        desc: "Trafienie krytyczne lub Młot w zamrożony cel zużywa Mróz i rozrywa go falą 110px!"
      });

      // 2. Rozbłysk Piekieł (Burn + Shock) — v0.7.1 rebalanced (consumes Burn+Shock, 4.8s CD)
      const hellfireDmg = Math.round((s.spellPower * 0.78 + Math.min(avgMobHpRef * 0.03 * 4, s.spellPower * 0.90)) * rMul);
      checkReaction({
        id: "hellfire_burst",
        name: "🔥 Rozbłysk Piekieł",
        color: "#fb923c",
        hasA: statusSources.burn.length > 0,
        hasB: hasShock,
        labelA: `Podpalenie (${statusSources.burn[0] || ""})`,
        labelB: `Porażenie (${statusSources.shock[0] || ""})`,
        hintA: "Dodaj Kulę Ognia / Deszcz Meteorów / Szerzenie Ognia / Falę Ognia",
        hintB: "Dodaj Łańcuch Błyskawic / Porażenie / cechę Błyskawiczny Impuls / Łańcuch Piorunów z itemu",
        procDmg: hellfireDmg,
        dpsSingle: Math.round(hellfireDmg / 5.0),
        dpsAoe: Math.round((hellfireDmg * 2.4) / 4.8),
        formula: `78% Magii + 3% Max HP = ~${hellfireDmg} obr. (120px, zużywa Ogień+Porażenie, co 4.8s)`,
        sourcesText: `${statusSources.burn[0] || "Ogień"} + ${statusSources.shock[0] || "Porażenie"}`,
        desc: "Połączenie Podpalenia i Porażenia zużywa oba statusy i wywołuje piekielny wybuch 120px!"
      });

      // 3. Kwasowy Wybuch (Poison + Burn) — v0.7.1 rebalanced (4.5s CD)
      const acidDmg = Math.round(s.attackDmg * 0.18 * 4 * rMul);
      checkReaction({
        id: "acid_detonation",
        name: "☣️ Kwasowy Wybuch",
        color: "#4ade80",
        hasA: statusSources.poison.length > 0,
        hasB: statusSources.burn.length > 0,
        labelA: `Trucizna (${statusSources.poison[0] || ""})`,
        labelB: `Podpalenie (${statusSources.burn[0] || ""})`,
        hintA: "Dodaj Kulę Trucizny / Chmurę Trucizny / Kwaśną Szczelinę z itemu",
        hintB: "Dodaj Kulę Ognia / Deszcz Meteorów / Szerzenie Ognia",
        procDmg: acidDmg,
        dpsSingle: Math.round(acidDmg / 4.7),
        dpsAoe: Math.round((acidDmg * 2.4) / 4.5),
        formula: `18% Ataku × ładunki Trucizny = ~${acidDmg} obr. + Rozbicie (co 4.5s)`,
        sourcesText: `${statusSources.poison[0] || "Trucizna"} + ${statusSources.burn[0] || "Ogień"}`,
        desc: "Podpalenie zatrutego celu (≥3 ładunki) detonuje kwas, zużywa Ogień i połowę jadu!"
      });

      // 4. Otwarta Żyła (Bleed + Sunder) — v0.7.1 rebalanced (4.5s CD)
      const veinDmg = Math.round(s.attackDmg * 0.72 * rMul);
      checkReaction({
        id: "open_vein",
        name: "🩸 Otwarta Żyła",
        color: "#e11d48",
        hasA: statusSources.bleed.length > 0,
        hasB: hasSunder,
        labelA: `Krwawienie (${statusSources.bleed[0] || ""})`,
        labelB: `Rozbicie Pancerza (${statusSources.sunder[0] || ""})`,
        hintA: "Dodaj Krwawą Kosę / Wirujące Ostrza / Krwawą Eksplozję / cechę Krwawe Ostrze",
        hintB: "Dodaj Falę Tajemną / Młot Dwuręczny / cechę Rozbijacz Tarcz",
        procDmg: veinDmg,
        dpsSingle: Math.round(veinDmg / 4.5),
        dpsAoe: Math.round((veinDmg * 1.4) / 4.5),
        formula: `72% Ataku = ${veinDmg} obr. + Leczenie +${Math.round(s.maxHp * 0.02)} HP (co 4.5s)`,
        sourcesText: `${statusSources.bleed[0] || "Krwawienie"} + ${statusSources.sunder[0] || "Rozbicie"}`,
        desc: "Rozbity pancerz + Krwawienie rozrywa ranę, zużywa 1 ładunek Rozbicia i leczy Cię o 2% Życia!"
      });

      // 5. Burza Krwi (Shock + Bleed) — v0.7.1 rebalanced (4.6s CD)
      const bStormDmg = Math.round(s.attackDmg * 0.55 * rMul);
      checkReaction({
        id: "blood_storm",
        name: "⚡ Burza Krwi",
        color: "#f43f5e",
        hasA: hasShock,
        hasB: statusSources.bleed.length > 0,
        labelA: `Porażenie (${statusSources.shock[0] || ""})`,
        labelB: `Krwawienie (${statusSources.bleed[0] || ""})`,
        hintA: "Dodaj Łańcuch Błyskawic / Porażenie / Łańcuch Piorunów z itemu",
        hintB: "Dodaj Krwawą Kosę / Wirujące Ostrza / Krwawą Eksplozję / cechę Krwawe Ostrze",
        procDmg: bStormDmg,
        dpsSingle: Math.round(bStormDmg * 0.45 / 4.6),
        dpsAoe: Math.round((bStormDmg * 3) / 4.6),
        formula: `55% Ataku × 3 przeskoki = ${bStormDmg * 3} obr. (155px, zużywa Porażenie, co 4.6s)`,
        sourcesText: `${statusSources.shock[0] || "Porażenie"} + ${statusSources.bleed[0] || "Krwawienie"}`,
        desc: "Krwawiący i porażony wróg zużywa Porażenie i razi 3 sąsiadów krwawymi piorunami!"
      });

      // 6. Mroźne Okowy (Chill + Bleed) — v0.7.1 rebalanced (5.2s CD)
      checkReaction({
        id: "frozen_chains",
        name: "⛓️ Mroźne Okowy",
        color: "#38bdf8",
        hasA: hasChill,
        hasB: statusSources.bleed.length > 0,
        labelA: `Mróz (${statusSources.chill[0] || ""})`,
        labelB: `Krwawienie (${statusSources.bleed[0] || ""})`,
        hintA: "Dodaj Lodowy Rozbłysk / Wybuch Lodu / Moc Lodowej Nowy",
        hintB: "Dodaj Krwawą Kosę / Wirujące Ostrza / Krwawą Eksplozję / cechę Krwawe Ostrze",
        procDmg: 0,
        dpsSingle: 0,
        dpsAoe: 0,
        formula: "Ogłuszenie 0.65s + blokada ruchu 1.1s (zużywa Mróz, co 5.2s)",
        sourcesText: `${statusSources.chill[0] || "Mróz"} + ${statusSources.bleed[0] || "Krwawienie"}`,
        desc: "Zamrożeni krwawiący wrogowie zostają skuci lodem — silna kontrola hordy!"
      });

      // Additional Build-Level Gem × Gear × Class Synergies!
      const equippedSupIds = new Set();
      for (const ch of chains) {
        if (!ch || ch.empty) continue;
        for (const g of (ch.supportGems || [])) equippedSupIds.add(g.gemId);
      }

      if (wClass === "staff" && chains.some((c) => !c.empty && !c.isSupportUtility)) {
        activeCombos.push({
          id: "syn_staff_echo",
          category: "Synergia Klasy",
          name: "🔮 Rezonans Kostura (Echo Magii)",
          color: "#c084fc",
          formula: "+30% Magii • 25% szansa na darmowe powtórzenie zaklęcia (75% mocy)",
          procDmg: Math.round(spellsDpsSingle * 0.16),
          dpsSingle: 0, // already included in spell chain math
          dpsAoe: 0,
          sourcesText: "Kostur + Aktywne Łańcuchy Zaklęć",
          desc: "Każdy aktywny łańcuch zaklęć korzysta z +30% Mocy Zaklęć i +18.8% średniego DPS z Echa!"
        });
      }
      if ((wClass === "daggers" || wClass === "bow") && equippedSupIds.has("trig_atk_cdr")) {
        activeCombos.push({
          id: "syn_fast_trigger",
          category: "Kombo Klejnotów",
          name: "⚡ Karabin Zaklęć (Szybkie Ciosy)",
          color: "#fbbf24",
          formula: `${aps.toFixed(2)} ataków/s skraca odnowienie zaklęć non-stop!`,
          procDmg: 0,
          dpsSingle: 0,
          dpsAoe: 0,
          sourcesText: `${wc.name} + Klejnot: Szybkie Ciosy`,
          desc: "Wysoka szybkość ataku zamienia Twój Łańcuch Zaklęć w maszynę automatycznego ognia!"
        });
      }
      if (critChance >= 0.25 && (equippedSupIds.has("trig_crit_reset") || this.hasItemPower("crit_chain_lightning"))) {
        activeCombos.push({
          id: "syn_crit_engine",
          category: "Kombo Krytyczne",
          name: "💥 Silnik Krytyków",
          color: "#facc15",
          formula: `${Math.round(critChance * 100)}% Krytyk (${critMult.toFixed(2)}×) napędza resety i pioruny`,
          procDmg: 0,
          dpsSingle: 0,
          dpsAoe: 0,
          sourcesText: `Krytyk ${Math.round(critChance * 100)}% + ${equippedSupIds.has("trig_crit_reset") ? "Krytyczny Reset" : "Łańcuch Piorunów"}`,
          desc: "Częste trafienia krytyczne błyskawicznie zerują odnowienia i sieją zniszczenie w hordzie!"
        });
      }
      if (this.hasItemPower("corpse_explosion_30") || equippedSupIds.has("eff_ice_boom") || equippedSupIds.has("eff_blood_boom")) {
        activeCombos.push({
          id: "syn_corpse_chain",
          category: "Kombo Eksplozji",
          name: "💣 Reakcja Łańcuchowa Zgonów",
          color: "#e879f9",
          formula: "Każdy zabity wróg detonuje sąsiadów za % Max HP!",
          procDmg: Math.round(avgMobHpRef * (activeStatuses.length >= 2 ? 0.09 : 0.055)),
          dpsSingle: 0,
          dpsAoe: 0,
          sourcesText: "Wybuch Zwłok / Lodu / Krwi",
          desc: "Im gęstsza horda i wyższy poziom mapy, tym silniejsze są Twoje eksplozje łańcuchowe!"
        });
      }
      if (wClass === "sword" && (this.hasItemPower("guard_fire_wave") || equippedSupIds.has("trig_hit_proc"))) {
        activeCombos.push({
          id: "syn_bastion_counter",
          category: "Kombo Bastionu",
          name: "🛡️ Kontratak Bastionu",
          color: "#f59e0b",
          formula: `Tarcza co ${(s.guardMaxCd || 6.5).toFixed(1)}s wyzwala darmowe kontry i fale ognia`,
          procDmg: Math.round(baseStat * 1.65),
          dpsSingle: 0,
          dpsAoe: 0,
          sourcesText: "Miecz i Tarcza + Fala Ognia / Odbicie Ciosu",
          desc: "Krótkie odnowienie [SPACJI] pozwala traktować Tarczę jako potężną umiejętność ofensywną!"
        });
      }

      if (equippedSupIds.has("eff_cursed_ground")) {
        let maxCursed = 0;
        for (const ch of chains) {
          if (!ch || ch.empty) continue;
          for (const g of (ch.supportGems || [])) {
            if (g.gemId === "eff_cursed_ground") {
              const t = clamp(g.tier || 1, 1, MAX_GEM_TIER);
              const qMul = 1 + (clamp(g.quality || 0, 0, 25) / 5) * 0.025;
              maxCursed = Math.max(maxCursed, (0.14 + t * 0.04) * qMul);
            }
          }
        }
        activeCombos.push({
          id: "syn_cursed_ground",
          category: "Kombo Klątwy",
          name: "💀 Przeklęta Ziemia (Wrażliwość)",
          color: "#c084fc",
          formula: `+${Math.round(maxCursed * 100)}% obrażeń ze WSZYSTKICH źródeł • -20% Pancerza • -25% Ruchu`,
          procDmg: 0,
          dpsSingle: 0,
          dpsAoe: 0,
          sourcesText: "Klejnot: Przeklęta Ziemia",
          desc: "Wszystkie Twoje ataki bronią, łańcuchy zaklęć i obrażenia czasowe zadają znacznie więcej wrogom na pieczęci!"
        });
      }

      // --- 6. GLOBAL AMPLIFIERS (Shock +25%, Sunder armor break, Cursed Ground vulnerability) & TOTALS ---
      let maxCursedAmp = 0;
      let nonCursedSpellsSingle = 0;
      let nonCursedSpellsAoe = 0;
      for (const ch of chains) {
        if (!ch || ch.empty) continue;
        let chHasCurse = false;
        for (const g of (ch.supportGems || [])) {
          if (g.gemId === "eff_cursed_ground") {
            chHasCurse = true;
            const t = clamp(g.tier || 1, 1, MAX_GEM_TIER);
            const qMul = 1 + (clamp(g.quality || 0, 0, 25) / 5) * 0.025;
            maxCursedAmp = Math.max(maxCursedAmp, (0.14 + t * 0.04) * qMul);
          }
        }
        if (!chHasCurse) {
          nonCursedSpellsSingle += ch.dpsSingle || 0;
          nonCursedSpellsAoe += ch.dpsAoe || 0;
        }
      }
      const hasCursedGround = maxCursedAmp > 0;
      const cursedUptimeMul = hasCursedGround ? (1 + maxCursedAmp * 0.85) : 1.0;

      // Apply realistic uptime amp: Shock (+25% at ~70% uptime = ×1.175), Sunder (~+10% effective vs armored boss), plus Cursed Ground vulnerability!
      const baseAmpMul = (hasShock ? 1.175 : 1.0) * (hasSunder ? 1.10 : 1.0);
      const ampMul = baseAmpMul * cursedUptimeMul;
      const rawTotalSingle = wpnDpsSingle + spellsDpsSingle + powersDpsSingle + dotDpsSingle + combosDpsSingle;
      const rawTotalAoe = wpnDpsAoe + spellsDpsAoe + powersDpsAoe + dotDpsAoe + combosDpsAoe;
      const curseTargetSingle = wpnDpsSingle + nonCursedSpellsSingle + powersDpsSingle + dotDpsSingle + combosDpsSingle;
      const curseTargetAoe = wpnDpsAoe + nonCursedSpellsAoe + powersDpsAoe + dotDpsAoe + combosDpsAoe;
      const ampBonusSingle = Math.round(rawTotalSingle * (baseAmpMul - 1) + curseTargetSingle * baseAmpMul * (cursedUptimeMul - 1));
      const ampBonusAoe = Math.round(rawTotalAoe * (baseAmpMul - 1) + curseTargetAoe * baseAmpMul * (cursedUptimeMul - 1));

      const totalDpsSingle = rawTotalSingle + ampBonusSingle;
      const totalDpsAoe = rawTotalAoe + ampBonusAoe;

      const catSingle = [
        { id: "weapon", label: `Broń (${wc.name})`, color: wClass === "staff" ? "#f59e0b" : (wc.accentColor || "#fb923c"), dpsSingle: wpnDpsSingle, dpsAoe: wpnDpsAoe },
        { id: "spells", label: "Łańcuchy Zaklęć", color: "#c084fc", dpsSingle: spellsDpsSingle, dpsAoe: spellsDpsAoe },
        { id: "powers", label: "Moce Przedmiotów i Unikaty", color: "#fb923c", dpsSingle: powersDpsSingle, dpsAoe: powersDpsAoe },
        { id: "combos", label: "Statusy, DoT i Reakcje", color: "#38bdf8", dpsSingle: dotDpsSingle + combosDpsSingle + ampBonusSingle, dpsAoe: dotDpsAoe + combosDpsAoe + ampBonusAoe }
      ].map((c) => ({
        ...c,
        pctSingle: totalDpsSingle > 0 ? Math.round((c.dpsSingle / totalDpsSingle) * 1000) / 10 : 0,
        pctAoe: totalDpsAoe > 0 ? Math.round((c.dpsAoe / totalDpsAoe) * 1000) / 10 : 0
      }));

      // --- 7. SURVIVABILITY & MANA BALANCE ---
      if (tataBarrier > 0) {
        activeCombos.push({
          id: "syn_tata_iron_will",
          category: "Synergia Obrony",
          name: "🛡️ Żelazna Wola (Pancerz Twojego Taty)",
          color: "#facc15",
          formula: `Bariera +${tataBarrier} (35% Max HP) + fala odrzutu ${tataWaveDmg} obr. co 10s`,
          procDmg: tataWaveDmg,
          dpsSingle: 0,
          dpsAoe: 0,
          sourcesText: "Unikat: Pancerz Twojego Taty (Rocznik '98)",
          desc: "Awaryjna tarcza ochronna i fala ogłuszenia aktywowana automatycznie przy spadku Życia poniżej 45%!"
        });
      }
      const ehp = Math.round(s.maxHp / Math.max(0.25, 1 - (s.dmgReduction || 0)));
      const tadekBarrier = this._hasEquippedUnique("miecz_tadka_z_firmy") ? Math.round(s.maxHp * 0.10) : 0;
      const guardBarrier = Math.round(s.maxHp * 0.10) + tadekBarrier;
      const estLeechHps = Math.round(Math.min(s.maxHp * 0.22, totalDpsAoe * (s.leech || 0)));
      const manaRegen = Math.round(((s.manaRegen || 5) + korisManaPerSec) * 10) / 10;
      const manaNet = Math.round((manaRegen - totalManaPerSec) * 10) / 10;
      const manaStatus = totalManaPerSec <= manaRegen * 0.85 ? "stable" : totalManaPerSec <= manaRegen * 1.15 ? "tight" : "starved";
      const manaLabel = manaStatus === "stable"
        ? "Stabilna (pełna ciągłość zaklęć)"
        : manaStatus === "tight"
          ? "Na styku (przy długiej walce lekki spadek)"
          : "Niedobór Many! (część zaklęć poczeka na regenerację)";

      // --- 8. PRE-MAP BOSS READINESS FOR SELECTED MAP CONFIG ---
      const cfg = this.activeMapConfig || { tier: this.tier || 1, mods: [] };
      const selTier = targetTier || cfg.tier || this.tier || 1;
      const biome = this.getBiome(selTier);
      const diff = this.getDifficulty();
      let modMobHp = 1.0;
      let modMobArmorAdd = 0;
      let hasGemSeal = false;
      for (const m of (cfg.mods || [])) {
        if (m.mobHp) modMobHp += m.mobHp;
        if (m.effects?.enemyHpMul) modMobHp *= m.effects.enemyHpMul;
        if (m.mobArmorAdd) modMobArmorAdd += m.mobArmorAdd;
        if (m.effects?.enemyArmorBonus) modMobArmorAdd += m.effects.enemyArmorBonus;
        if (m.effects?.enemyArmorAdd) modMobArmorAdd += m.effects.enemyArmorAdd;
        if (m.id === "gem_seal") hasGemSeal = true;
      }
      const bossMLvl = Math.max(1, this.getMapMonsterLevel(selTier, this.difficulty) + 2);
      const bossD = Math.max(0, bossMLvl - 1);
      const bossHpScale = (1 + bossD * 0.075) * Math.pow(1.038, bossD);
      const bossHp = Math.round(2700 * bossHpScale * (diff.hpMul || 1) * modMobHp * (hasGemSeal ? 1.35 : 1.0));
      const bossArmor = Math.min(0.45, 0.16 + modMobArmorAdd * 0.5);
      const effBossArmor = Math.max(0, bossArmor - (hasSunder ? 0.16 : 0) - (hasCursedGround ? 0.20 : 0));
      const effBossDps = Math.max(1, Math.round(totalDpsSingle * (1 - effBossArmor)));
      const estBossTtk = Math.round((bossHp / effBossDps) * 10) / 10;

      let readinessLevel = "ready";
      let readinessLabel = "Gotowy do Boju";
      let readinessColor = "#4ade80";
      let readinessTip = "Twój build ma świetny balans obrażeń na ten poziom mapy.";
      if (estBossTtk <= 12) {
        readinessLevel = "dominance";
        readinessLabel = "Dominacja!";
        readinessColor = "#facc15";
        readinessTip = "Rozniesiesz Bossa w pył — rozważ wyższy poziom lub Rzadką/Przeklętą mapę!";
      } else if (estBossTtk <= 26) {
        readinessLevel = "ready";
        readinessLabel = "Gotowy do Boju";
        readinessColor = "#4ade80";
        readinessTip = "Solidne tempo czyszczenia fal i pewna walka z Bossem.";
      } else if (estBossTtk <= 45) {
        readinessLevel = "challenging";
        readinessLabel = "Wymagające Starcie";
        readinessColor = "#fb923c";
        readinessTip = "Dasz radę, ale warto osadzić brakujące klejnoty wsparcia lub połączyć kombo żywiołów.";
      } else {
        readinessLevel = "risky";
        readinessLabel = "Ryzykowne — Wzmocnij Build";
        readinessColor = "#fb7185";
        readinessTip = "Walka z Bossem będzie długa. Sprawdź Skrytkę, Kupca lub zmień kombinację klejnotów!";
      }

      return {
        stats: s,
        weapon: {
          weaponClass: wClass,
          className: wc.name,
          accentColor: wc.accentColor || "#fb923c",
          svgIcon: wc.svgIcon || "sword",
          itemName: wpnItem?.name || wc.name,
          itemIcon: wpnItem?.icon || null,
          aps: Math.round(aps * 100) / 100,
          normalRaw: wpnNormalRaw,
          normalCrit: Math.round(wpnNormalRaw * critMult),
          specialRaw: wpnSpecialRaw,
          specialCrit: Math.round(wpnSpecialRaw * critMult),
          specialLabel: wpnSpecialLabel,
          dpsSingle: wpnDpsSingle,
          dpsAoe: wpnDpsAoe,
          notes: wpnNotes
        },
        chains,
        powers,
        activeStatuses,
        activeCombos,
        nearCombos: nearCombos.slice(0, 3),
        amp: { hasShock, hasSunder, hasCursedGround, cursedGroundPct: Math.round(maxCursedAmp * 100), ampMul: Math.round(ampMul * 100) / 100, bonusSingle: ampBonusSingle, bonusAoe: ampBonusAoe },
        categories: catSingle,
        totals: {
          dpsSingle: totalDpsSingle,
          dpsAoe: totalDpsAoe,
          weaponDpsSingle: wpnDpsSingle,
          spellsDpsSingle,
          powersDpsSingle,
          statusesCombosDpsSingle: dotDpsSingle + combosDpsSingle + ampBonusSingle,
          activeChainsCount: chains.filter((c) => !c.empty).length,
          activePowersCount: powers.length,
          activeCombosCount: activeCombos.length
        },
        survival: {
          maxHp: s.maxHp,
          ehp,
          armorRating: Math.round(s.armorRating || 0),
          armorPct: Math.round((s.dmgReduction || 0) * 100),
          guardBarrier,
          emergencyBarrier: tataBarrier,
          leechPct: Math.round((s.leech || 0) * 100),
          estLeechHps
        },
        mana: {
          maxMana: s.maxMana,
          regen: manaRegen,
          costPerSec: Math.round(totalManaPerSec * 10) / 10,
          net: manaNet,
          status: manaStatus,
          label: manaLabel
        },
        readiness: {
          tier: selTier,
          biomeName: biome.name,
          bossName: biome.boss.name,
          bossColor: biome.boss.color || "#fb923c",
          difficultyName: diff.name,
          difficultyColor: diff.color || "#cbd5e1",
          modsCount: (cfg.mods || []).length,
          bossHp,
          bossArmorPct: Math.round(effBossArmor * 100),
          effBossDps,
          estBossTtk,
          level: readinessLevel,
          label: readinessLabel,
          color: readinessColor,
          tip: readinessTip
        }
      };
    }

    // Damage & Death (with all 8 Status Effects + 12 Weapon Traits!)
    damageEnemy(enemy, rawDmg, opts = {}, st = null) {
      if (!enemy || enemy.hp <= 0) return { dealt: 0, crit: false, killed: false };
      const s = st || this.getHeroStats();
      if (enemy.isCageSegment) {
        const broken = this.damageCageSegment(enemy, 1, s);
        if (broken) {
          const cage = (this.activeCages || []).find((c) => c && c.id === enemy.cageId);
          if (cage && !(cage.segments || []).some((sg) => sg && sg.active && sg.hitsLeft > 0)) {
            this.shatterCage(cage, s, true);
          }
        }
        return { dealt: 0, crit: false, killed: broken };
      }

      let isCrit = false;
      if (opts.allowCrit !== false) {
        if (opts.forceCrit) {
          isCrit = true;
        } else if ((this.hero.guaranteedCrits || 0) > 0 && opts.isBasic) {
          isCrit = true;
          this.hero.guaranteedCrits--;
        } else {
          isCrit = this.rng() < s.critChance;
        }
      }

      let dmg = (Number.isFinite(rawDmg) ? rawDmg : 0) * (isCrit ? s.critMult : 1);

      // Map Mod: Immortal Escort Shield Totem reduces incoming damage by 55% while alive!
      if (!enemy.isDummy && this.totems.length > 0) {
        for (const tm of this.totems) {
          if (tm.isShieldTotem && dist(tm.x, tm.y, enemy.x, enemy.y) <= (tm.radius || 230)) {
            dmg *= (1 - (tm.damageReduction || 0.55));
            break;
          }
        }
      }

      // Effect: Przeklęta Ziemia (cursedGroundAmp) — apply/refresh cursed ground vulnerability & -20% armor immediately on spell hit!
      if ((opts.cursedGroundAmp || 0) > 0) {
        enemy.cursedGroundTimer = Math.max(enemy.cursedGroundTimer || 0, opts.cursedGroundDuration || 3.2);
        enemy.cursedGroundAmp = Math.max(enemy.cursedGroundAmp || 0, opts.cursedGroundAmp);
      }

      // Status: Shock (+25% damage taken from all sources!)
      if ((enemy.shockTimer || 0) > 0) dmg *= 1.25;
      // Effect: Przeklęta Ziemia (+18% -> +34% MORE damage taken from ALL sources!)
      if ((enemy.cursedGroundTimer || 0) > 0 && (enemy.cursedGroundAmp || 0) > 0) {
        dmg *= (1 + enemy.cursedGroundAmp);
      }
      // v0.7.0 M3 Pinball Stun: Roller slammed into an obstacle takes +50% damage!
      if ((enemy.pinballStunTimer || 0) > 0) dmg *= 1.50;
      // T4 Orbit Blades (Krwawy Wir): +20% bonus damage vs bleeding targets!
      if ((opts.bleedBonusMul || 1) > 1 && (enemy.bleedTimer || 0) > 0) dmg *= opts.bleedBonusMul;
      // Effect: Kat Egzekutor (+47% -> +95% MORE damage vs enemies below 40% HP!)
      if (opts.execCfg && opts.execCfg.lowHpBonus > 0 && enemy.maxHp > 0 && (enemy.hp / enemy.maxHp) < 0.40) {
        dmg *= (1 + opts.execCfg.lowHpBonus);
      }

      // Trait: Rozbijacz Tarcz (+30% vs armored or shielded enemies!)
      const baseArmor = Number.isFinite(enemy.armor) ? enemy.armor : 0;
      if (this.hasTrait("shield_breaker") && (enemy.es > 0 || baseArmor >= 0.14)) {
        dmg *= 1.30;
      }

      // Status: Sunder (-8% armor per stack, up to -24%) + Cursed Ground (-20% armor) + Commander Armor Aura
      const sunderReduction = Math.min(0.24, (enemy.sunderStacks || 0) * 0.08);
      const curseArmorRed = (enemy.cursedGroundTimer || 0) > 0 ? 0.20 : 0;
      const cmdArmorBonus = (enemy._commanderBuff && enemy._commanderBuff.armorAdd) || 0;
      const effArmor = clamp(baseArmor + cmdArmorBonus - sunderReduction - curseArmorRed, -0.28, 0.70);
      dmg = Math.max(1, Math.round(dmg * (1 - effArmor)));

      const prevHp = Math.max(0, enemy.hp || 0);
      const prevEs = Math.max(0, enemy.es || 0);
      const effectiveDmg = enemy.isDummy ? dmg : Math.max(0, Math.min(dmg, prevHp + prevEs));
      let rem = dmg;
      if (enemy.es > 0) {
        const abs = Math.min(enemy.es, rem);
        enemy.es -= abs;
        rem -= abs;
      }
      enemy.esRegenDelay = 3.5;
      enemy.hp = enemy.isDummy ? Math.max(1, enemy.hp - rem) : Math.max(0, enemy.hp - rem);
      if (enemy.isDummy) {
        enemy.totalDamageTaken = (enemy.totalDamageTaken || 0) + dmg;
        enemy.lastHitAt = this.time;
        enemy.hitRecoilTimer = 0.42;
      }
      enemy.hitFlash = 0.14;
      if (enemy.rarity !== "boss" && enemy.anim !== "attack" && enemy.anim !== "special") {
        enemy.anim = "hurt";
        enemy.animTimer = 0;
        enemy.animLockTimer = 0.22;
      }
      this.damageWindow.push({ t: this.time, dmg: effectiveDmg });
      this.recordDamage(effectiveDmg, opts);

      // Effect: Kat Egzekutor — Instant Execution (Dobitka) below threshold!
      if (!enemy.isDummy && enemy.hp > 0 && enemy.maxHp > 0 && opts.execCfg) {
        const cullThreshold = enemy.rarity === "boss" ? (opts.execCfg.bossCullPct || 0.07) : (opts.execCfg.mobCullPct || 0.115);
        if ((enemy.hp / enemy.maxHp) <= cullThreshold) {
          const cullDmg = enemy.hp;
          enemy.hp = 0;
          enemy.es = 0;
          this.damageWindow.push({ t: this.time, dmg: cullDmg });
          this.recordDamage(cullDmg, { ...opts, isExecute: true });
          this.particles.push({ kind: "execution_slash", x: enemy.x, y: enemy.y - enemy.size * 0.4, radius: Math.max(54, enemy.size * 0.72), life: 0.44, maxLife: 0.44 });
          this.spawnVfxSprite("corpse_boom", enemy.x, enemy.y - 26, { radius: 112, life: 0.45 });
          this.spawnBurst(enemy.x, enemy.y - 30, "#facc15", 12);
          this.addFloatingText(enemy.x, enemy.y - enemy.size * 0.92, "☠️ EGZEKUCJA!", "#facc15", 22, 1.15);
          this.playSound("crit");
        }
      }

      // Apply Status Effects
      if (opts.applyBurn) {
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.6);
        enemy.burnDps = Math.max(enemy.burnDps, Math.round(dmg * 0.24 * (opts.burnBonusMul || 1.0)));
      }
      if (opts.applyChill) enemy.chillTimer = Math.max(enemy.chillTimer, opts.chillDuration || 3.0);
      if (opts.applyPoison) {
        const poisonAdd = typeof opts.applyPoison === "number" ? Math.max(1, Math.round(opts.applyPoison)) : 1;
        enemy.poisonStacks = Math.min(5, (enemy.poisonStacks || 0) + poisonAdd);
        enemy.poisonTimer = 4.5;
        enemy.poisonDpsPerStack = Math.max(enemy.poisonDpsPerStack, Math.round(dmg * 0.14));
        // Trait: Rozkwit Jadu (at 5 stacks, toxic burst!)
        if (enemy.poisonStacks >= 5 && this.hasTrait("venom_bloom") && opts.source !== "venom_bloom") {
          enemy.poisonStacks = 2;
          this.particles.push({ kind: "ring", x: enemy.x, y: enemy.y - 24, radius: 14, maxRadius: 140, color: "#4ade80", life: 0.68, maxLife: 0.68 });
          this.spawnBurst(enemy.x, enemy.y - 24, "#4ade80", 14);
          this.triggerShake(0.12, 4);
          this.playSound("death_boom");
          for (const o of [...this.enemies]) {
            if (o.id !== enemy.id && dist(enemy.x, enemy.y, o.x, o.y) <= 125) {
              this.damageEnemy(o, Math.round(dmg * 0.75), { element: "poison", applyPoison: true, source: "venom_bloom" }, s);
            }
          }
        }
      }

      // Status: Bleed (from Sword, Daggers, Bow Heavy, or blood_edge trait)
      const shouldBleed = opts.applyBleed || (opts.isBasic && this.hasTrait("blood_edge") && this.rng() < 0.35);
      if (shouldBleed) {
        const bleedMul = this.hasTrait("blood_edge") ? 1.25 : 1.0;
        enemy.bleedStacks = Math.min(3, (enemy.bleedStacks || 0) + 1);
        enemy.bleedTimer = Math.max(enemy.bleedTimer || 0, 4.0);
        enemy.bleedDps = Math.max(enemy.bleedDps || 0, Math.max(2, Math.round(dmg * 0.16 * bleedMul)));
      }

      // Status: Shock (+25% dmg taken + electric sparks + shock_burst SFX!)
      if (opts.applyShock) {
        const wasShocked = (enemy.shockTimer || 0) > 0;
        enemy.shockTimer = Math.max(enemy.shockTimer || 0, 3.5);
        this.spawnBurst(enemy.x, enemy.y - enemy.size * 0.4, "#fde047", 6);
        if (!wasShocked) this.playSound("shock_burst");
      }

      // Status: Sunder (armor break)
      const sunderAdd = (typeof opts.applySunder === "number" ? opts.applySunder : (opts.applySunder ? 1 : 0))
        + (opts.isBasic && this.hasTrait("shield_breaker") && this.rng() < 0.45 ? 1 : 0);
      if (sunderAdd > 0) {
        enemy.sunderStacks = Math.min(3, (enemy.sunderStacks || 0) + sunderAdd);
        enemy.sunderTimer = 5.0;
      }

      // Status: Stun (immobilizes + interrupts charger/aim/fuse!)
      if (opts.applyStun && opts.applyStun > 0) {
        const dur = enemy.rarity === "boss" ? opts.applyStun * 0.35 : opts.applyStun;
        enemy.stunTimer = Math.max(enemy.stunTimer || 0, dur);
        enemy.chargeTelegraph = 0;
        enemy.chargeTimer = 0;
        enemy.aimTimer = 0;
      }

      // On-hit weapon traits (Basic attacks)
      if (opts.isBasic && !opts.isDot) {
        this.hero.hitCount = (this.hero.hitCount || 0) + 1;
        // Trait: Błyskawiczny Impuls (every 4th hit shock nova!)
        if (this.hasTrait("lightning_pulse") && this.hero.hitCount % 4 === 0 && opts.source !== "trait_nova") {
          this.particles.push({ kind: "ring", x: enemy.x, y: enemy.y - 20, radius: 14, maxRadius: 140, color: "#fde047", life: 0.28, maxLife: 0.28 });
          this.playSound("shock_burst");
          for (const o of [...this.enemies]) {
            if (dist(enemy.x, enemy.y, o.x, o.y) <= 140) {
              this.damageEnemy(o, Math.max(2, Math.round(dmg * 0.45)), { element: "lightning", applyShock: true, source: "trait_nova", allowCrit: false }, s);
            }
          }
        }
        // Trait: Wstrząs Burzy (30% on crit -> mini stun slam!)
        if (isCrit && this.hasTrait("thunder_concussion") && this.rng() < 0.30 && opts.source !== "trait_slam") {
          this.particles.push({ kind: "ring", x: enemy.x, y: enemy.y - 18, radius: 12, maxRadius: 105, color: "#fef08a", life: 0.28, maxLife: 0.28 });
          for (const o of [...this.enemies]) {
            if (dist(enemy.x, enemy.y, o.x, o.y) <= 105) {
              o.stunTimer = Math.max(o.stunTimer || 0, o.rarity === "boss" ? 0.3 : 0.8);
              o.vx += (o.x >= this.hero.x ? 1 : -1) * 55;
            }
          }
        }
      }

      // Life Leech (+ Trait: Głód Krwi vs bleeding enemies!) with PoE-style rate cap!
      const bleedLeech = ((enemy.bleedTimer || 0) > 0 && this.hasTrait("vampiric_hunger")) ? 0.04 : 0;
      const leech = s.leech + (opts.leechPct || 0) + bleedLeech;
      if (leech > 0 && rem > 0 && (this.hero.leechPool || 0) > 0) {
        const healAmt = Math.min(rem * leech, this.hero.leechPool);
        this.hero.leechPool = Math.max(0, this.hero.leechPool - healAmt);
        this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + healAmt);
      }

      if (opts.source === "basic" && !s.isRanged && enemy.mods.some((m) => m.id === "thorns")) {
        this.damageHero(Math.max(1, Math.round(dmg * 0.08)), "physical", false, true);
      }

      if (!opts.isDot || this.rng() < 0.4) {
        const col = isCrit ? "#facc15" :
          opts.element === "fire" ? "#fb923c" :
          opts.element === "cold" ? "#67e8f9" :
          opts.element === "lightning" ? "#fde047" :
          opts.element === "poison" ? "#4ade80" :
          opts.element === "blood" ? "#e11d48" : "#f8fafc";
        this.addFloatingText(enemy.x + (this.rng() - 0.5) * 28, enemy.y - enemy.size * 0.65, isCrit ? `${dmg}!` : `${dmg}`, col, isCrit ? 22 : 15, isCrit ? 0.9 : 0.65);
      }
      this.spawnBurst(enemy.x, enemy.y - enemy.size * 0.35, isCrit ? "#facc15" : (opts.element === "blood" ? "#e11d48" : "#f8fafc"), isCrit ? 7 : 3);
      if (isCrit) {
        this.playSound("crit");
        // Crisp micro hit-stop on heavy non-DoT crits (throttled every 0.35s so 60 FPS feels punchy!)
        if (!opts.isDot && (this.time - (this._lastCritHitstopAt || -9)) >= 0.35) {
          this._lastCritHitstopAt = this.time;
          this.hitstopTimer = Math.max(this.hitstopTimer || 0, 0.022);
        }
        // v0.5.5 / v0.6.1 Rebalanced Item Power: Łańcuch Burzy Krytyka (crit_chain_lightning) — jumps 4 targets with 0.85s cd!
        if (!opts.isDot && opts.source !== "power_chain_lightning" && this.hasItemPower("crit_chain_lightning") && (this.time - (this._powerChainAt || -9)) >= 0.85) {
          this._powerChainAt = this.time;
          const pScale = this.getItemPowerScale("crit_chain_lightning");
          const chainDmg = Math.max(4, Math.round(dmg * 0.42 * pScale));
          this.spawnVfxSprite("lightning_burst", enemy.x, enemy.y - 32, { radius: 135, life: 0.42 });
          this.playSound("shock_burst");
          let curr = enemy;
          const visited = new Set([enemy.id]);
          for (let j = 0; j < 4; j++) {
            let best = null, bestD = 250;
            for (const o of this.enemies) {
              if (visited.has(o.id) || o.hp <= 0) continue;
              const d = dist(curr.x, curr.y, o.x, o.y);
              if (d < bestD) { bestD = d; best = o; }
            }
            if (!best) break;
            visited.add(best.id);
            this.lightningBolts.push({ x1: curr.x, y1: curr.y - 30, x2: best.x, y2: best.y - 30, color: "#fde047", life: 0.28, maxLife: 0.28 });
            this.damageEnemy(best, chainDmg, { element: "lightning", applyShock: true, allowCrit: false, source: "power_chain_lightning" }, s);
            curr = best;
          }
        }
      }

      if (isCrit && opts.isBasic && s.isRanged) {
        this.fireTrigger("trig_crit", s, enemy);
        if (this.hasBreakthrough("bow_ricochet_wind")) this.hero.critSpeedBuff = 2.0;
      }

      // v0.5.0 6 Elemental / Status Reactions (work in combat AND on the Hideout DPS Dummy!)
      if (!opts.isReaction && !opts.isDot && enemy.hp > 0) {
        this.tryTriggerElementalReactions(enemy, isCrit, opts, s);
      }

      if (enemy.hp <= 0 && !enemy.isDummy) {
        this.handleEnemyDeath(enemy, opts, s);
        return { dealt: dmg, crit: isCrit, killed: true };
      }
      return { dealt: dmg, crit: isCrit, killed: false };
    }

    tryTriggerElementalReactions(enemy, isCrit, opts = {}, st = null) {
      st = st || this.getHeroStats();
      const triggered = [];
      if (!enemy.reactionCooldowns) enemy.reactionCooldowns = {};
      const now = this.time;
      // v0.7.1 Anti-Stomp: shared per-enemy Global Reaction Lockout (1.8s) + max 1 reaction per hit + status consumption!
      if (enemy.lastReactionAt !== undefined && (now - enemy.lastReactionAt) < GLOBAL_REACTION_ICD) {
        return triggered;
      }
      const canTrigger = (id, cd) => (now - (enemy.reactionCooldowns[id] || -99)) >= cd;
      const rMul = st.reactionDmgMul || 1.0;

      const triggerFx = (id, label, color, radius) => {
        triggered.push(id);
        enemy.lastReactionAt = now;
        enemy.lastReactionId = id;
        if (!enemy.reactionTriggeredAt) enemy.reactionTriggeredAt = {};
        enemy.reactionTriggeredAt[id] = now;
        this.playSound("combo_reaction");
        this.particles.push({ kind: "ring", x: enemy.x, y: enemy.y - 24, radius: 14, maxRadius: radius, color, life: 0.36, maxLife: 0.36 });
        this.spawnBurst(enemy.x, enemy.y - 28, color, 14);
        this.addFloatingText(enemy.x, enemy.y - enemy.size * 0.85, label, color, 20, 1.15);
        if (!enemy.isDummy) {
          this.trackContractProgress("elemental_reactions", 1, { reactionId: id, enemy });
        }
        this.emit("elemental_reaction", { id, x: enemy.x, y: enemy.y, color });
      };

      // 1. Kruszenie Mrozu (Chill + Crit or Warhammer) — v0.7.1: 0.72x ATK, 110px, 4.2s CD, consumes Chill!
      if ((enemy.chillTimer || 0) > 0 && (isCrit || opts.isHammer) && canTrigger("frost_shatter", 4.2)) {
        enemy.reactionCooldowns.frost_shatter = now;
        enemy.chillTimer = 0;
        const rDmg = Math.round(st.attackDmg * 0.72 * rMul);
        triggerFx("frost_shatter", "❄️ KRUSZENIE MROZU!", "#67e8f9", 110);
        for (const o of [...this.enemies]) {
          if (dist(enemy.x, enemy.y, o.x, o.y) <= 110) {
            this.damageEnemy(o, rDmg, { element: "cold", isReaction: true, allowCrit: false, source: "reaction_frost_shatter" }, st);
          }
        }
        return triggered;
      }

      // 2. Rozbłysk Piekieł (Burn + Shock) — v0.7.1: 0.78x Spell + capped 3% Max HP, 120px, 4.8s CD, consumes Burn+Shock!
      if ((enemy.burnTimer || 0) > 0 && (enemy.shockTimer || 0) > 0 && canTrigger("hellfire_burst", 4.8)) {
        enemy.reactionCooldowns.hellfire_burst = now;
        enemy.burnTimer = 0;
        enemy.shockTimer = 0;
        const rDmg = Math.round((st.spellPower * 0.78 + Math.min(enemy.maxHp * 0.03, st.spellPower * 0.90)) * rMul);
        triggerFx("hellfire_burst", "🔥 ROZBŁYSK PIEKIEŁ!", "#fb923c", 120);
        for (const o of [...this.enemies]) {
          if (dist(enemy.x, enemy.y, o.x, o.y) <= 120) {
            if (!o.isDummy) o.vx += (o.x >= enemy.x ? 1 : -1) * 42;
            this.damageEnemy(o, rDmg, { element: "fire", isReaction: true, allowCrit: false, source: "reaction_hellfire_burst" }, st);
          }
        }
        return triggered;
      }

      // 3. Kwasowy Wybuch (Poison >= 3 + Burn) — v0.7.1: 0.18x ATK * stacks, 115px, 4.5s CD, consumes Burn & half Poison!
      if ((enemy.poisonStacks || 0) >= 3 && (enemy.burnTimer || 0) > 0 && canTrigger("acid_detonation", 4.5)) {
        enemy.reactionCooldowns.acid_detonation = now;
        const stacks = enemy.poisonStacks;
        enemy.burnTimer = 0;
        enemy.poisonStacks = Math.floor(stacks / 2);
        const rDmg = Math.round(st.attackDmg * 0.18 * stacks * rMul);
        triggerFx("acid_detonation", "☣️ KWASOWY WYBUCH!", "#4ade80", 115);
        for (const o of [...this.enemies]) {
          if (dist(enemy.x, enemy.y, o.x, o.y) <= 115) {
            o.sunderStacks = Math.min(3, (o.sunderStacks || 0) + 1);
            o.sunderTimer = Math.max(o.sunderTimer || 0, 4.0);
            this.damageEnemy(o, rDmg, { element: "poison", isReaction: true, allowCrit: false, source: "reaction_acid_detonation" }, st);
          }
        }
        this.poisonClouds.push({ x: enemy.x, y: enemy.y - 12, radius: 105, dps: Math.max(8, Math.round(rDmg * 0.30)), life: 2.6, maxLife: 2.6, tick: 0 });
        return triggered;
      }

      // 4. Otwarta Żyła (Bleed + Sunder) — v0.7.1: 0.72x ATK + 2% HP heal, 4.5s CD, consumes 1 Sunder stack!
      if ((enemy.bleedTimer || 0) > 0 && (enemy.sunderStacks || 0) > 0 && canTrigger("open_vein", 4.5)) {
        enemy.reactionCooldowns.open_vein = now;
        enemy.sunderStacks = Math.max(0, (enemy.sunderStacks || 0) - 1);
        enemy.bleedTimer = (enemy.bleedTimer || 0) * 0.4;
        enemy.bleedAmpTimer = 3.0;
        const rDmg = Math.round(st.attackDmg * 0.72 * rMul);
        triggerFx("open_vein", "🩸 OTWARTA ŻYŁA!", "#e11d48", 95);
        this.damageEnemy(enemy, rDmg, { element: "blood", isReaction: true, allowCrit: false, source: "reaction_open_vein" }, st);
        this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.round(this.hero.maxHp * 0.02));
        return triggered;
      }

      // 5. Burza Krwi (Shock + Bleed) — v0.7.1: 0.55x ATK x3, 155px, 4.6s CD, consumes Shock!
      if ((enemy.shockTimer || 0) > 0 && (enemy.bleedTimer || 0) > 0 && canTrigger("blood_storm", 4.6)) {
        enemy.reactionCooldowns.blood_storm = now;
        enemy.shockTimer = 0;
        const rDmg = Math.round(st.attackDmg * 0.55 * rMul);
        triggerFx("blood_storm", "⚡ BURZA KRWI!", "#f43f5e", 155);
        const chained = this.enemies.filter((o) => o.id !== enemy.id && dist(enemy.x, enemy.y, o.x, o.y) <= 155).slice(0, 3);
        for (const o of chained) {
          this.lightningBolts.push({ x1: enemy.x, y1: enemy.y - 26, x2: o.x, y2: o.y - 26, color: "#f43f5e", life: 0.28, maxLife: 0.28 });
          this.damageEnemy(o, rDmg, { element: "blood", applyBleed: true, isReaction: true, allowCrit: false, source: "reaction_blood_storm" }, st);
        }
        return triggered;
      }

      // 6. Mroźne Okowy (Chill + Bleed) — v0.7.1: 0.65s stun + 1.1s bind, 5.2s CD, consumes Chill!
      if ((enemy.chillTimer || 0) > 0 && (enemy.bleedTimer || 0) > 0 && canTrigger("frozen_chains", 5.2)) {
        enemy.reactionCooldowns.frozen_chains = now;
        enemy.chillTimer = 0;
        enemy.frozenChainTimer = 1.1;
        if (!enemy.isDummy && enemy.rarity !== "boss") enemy.stunTimer = Math.max(enemy.stunTimer || 0, 0.65);
        triggerFx("frozen_chains", "⛓️ MROŹNE OKOWY!", "#38bdf8", 105);
        return triggered;
      }
      return triggered;
    }

    handleEnemyDeath(enemy, lastOpts = {}, st = null) {
      if (!enemy || enemy.isDummy) return;
      st = st || this.getHeroStats();
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) this.enemies.splice(idx, 1);

      this.corpses.push({
        key: enemy.key, bossData: enemy.bossData, sprites: enemy.sprites,
        x: enemy.x, y: enemy.y, size: enemy.size, facing: enemy.facing,
        life: 0.65, maxLife: 0.65
      });

      this.totalKills++;
      this.mapKills++;
      this.hero.killCounter++;
      if (!this.breach && !this.bossSpawned) this.waveKills++;
      if (this.breach) this.breach.kills++;

      // v0.5.0 Track Bounty Contracts on kill!
      this.trackContractProgress("total_kills", 1);
      if ((enemy.bleedTimer || 0) > 0) this.trackContractProgress("kills_with_status", 1, { statusId: "bleed" });
      if (enemy.rarity === "rare") this.trackContractProgress("elite_kills", 1);

      // v0.5.0 Feed Physical Events (Blood Ritual pentagram + Breach 2.0 kills)
      if (this.activeMapEvent) {
        const ev = this.activeMapEvent;
        if (ev.id === "blood_ritual" && !ev.decisionPending && dist(enemy.x, enemy.y, ev.x, ev.y) <= ev.radius + 20) {
          ev.killsDone++;
          ev.bloodStreams.push({ x0: enemy.x, y0: enemy.y - 24, x1: ev.x, y1: ev.y - 20, t: 0 });
        } else if (ev.id === "breach_v2") {
          ev.kills++;
        }
      }

      // v0.9.0 Partia 2 Rebalanced Flask Charges per kill
      const lifeCharge = enemy.rarity === "boss" ? 50 : enemy.rarity === "rare" ? 20 : enemy.rarity === "magic" ? 8 : 4;
      const speedCharge = enemy.rarity === "boss" ? 40 : enemy.rarity === "rare" ? 16 : enemy.rarity === "magic" ? 6 : 3;
      this.hero.lifeFlask = Math.min(100, this.hero.lifeFlask + lifeCharge);
      this.hero.speedFlask = Math.min(100, this.hero.speedFlask + speedCharge);
      // Map Mod: Berserk Elites (+1 bonus Żar Ignisa on Rare kill!)
      if (enemy.rarity === "rare" && this.hasMapMod("berserk_elites")) {
        this.spawnEmberDrop(enemy.x + 18, enemy.y - 10, 1);
      }
      const lokPct = enemy.rarity === "boss" ? 0.14 : enemy.rarity === "rare" ? 0.025 : 0.004;
      const wcId = this.equipment?.weapon?.weaponClass || "sword";
      const meleeLokBonus = (wcId === "sword" || wcId === "warhammer" || wcId === "daggers") ? 0.016 : 0;
      const tempoHeal = this.hasBreakthrough("daggers_blood_tempo") ? (this.hero.frenzyStacks || 0) * 0.004 : 0;
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + this.hero.maxHp * (lokPct + meleeLokBonus + tempoHeal));

      // Trait: Żniwiarz Hordy (Frenzy stack on kill!)
      if (this.hasTrait("horde_reaper")) {
        this.addHeroFrenzy(1, 4.0);
      }
      // Trait: Głód Krwi (+2 mana on kill!)
      if (this.hasTrait("vampiric_hunger")) {
        this.hero.mana = Math.min(this.hero.maxMana, this.hero.mana + 2);
      }

      // v0.7.0 Rebalanced Chain Reactions on Death! (Single maxSupTier + shared isDeathExplosion lock + Reactive Detonation <= 2.5s!)
      const maxSupTier = (id) => {
        let best = 0;
        for (const s of this.spellSlots) {
          if (!s.unlocked || !s.spellId) continue;
          for (const g of this.getSlotSupportGems(s)) {
            if (g.gemId === id) best = Math.max(best, g.tier || 1);
          }
        }
        return best;
      };
      const isDeathExplosion = Boolean(lastOpts && lastOpts.isDeathExplosion);
      const rxAt = enemy.reactionTriggeredAt || {};
      const hasRecentRx = (id) => (Number.isFinite(rxAt[id]) && (this.time - rxAt[id]) <= 2.5)
        || (Number.isFinite(enemy.lastReactionAt) && (this.time - enemy.lastReactionAt) <= 2.5 && enemy.lastReactionId === id);
      const hasFrostReaction = hasRecentRx("frost_shatter") || hasRecentRx("frozen_chains");
      const hasBloodReaction = hasRecentRx("open_vein") || hasRecentRx("blood_storm");
      const hasFireAcidReaction = hasRecentRx("hellfire_burst") || hasRecentRx("acid_detonation");
      let reactiveExplosionFired = false;

      const iceBoomT = maxSupTier("eff_ice_boom");
      if (enemy.chillTimer > 0 && iceBoomT > 0 && !isDeathExplosion) {
        const iceReactMul = hasFrostReaction ? 1.60 : 1.0;
        const iceRad = hasFrostReaction ? 160 : 135;
        if (hasFrostReaction) reactiveExplosionFired = true;
        const pct = 0.04 + iceBoomT * 0.012;
        const dmg = Math.min(
          Math.round(enemy.maxHp * pct * iceReactMul),
          Math.max(12, Math.round(st.spellPower * 1.0 * iceReactMul))
        );
        this.spawnVfxSprite("frost_nova", enemy.x, enemy.y - 25, { radius: hasFrostReaction ? 175 : 155, life: 0.65 });
        this.spawnBurst(enemy.x, enemy.y - 30, "#67e8f9", 12);
        this.hitstopTimer = Math.max(this.hitstopTimer || 0, 0.020);
        this.triggerShake(0.14, 4);
        this.playSound("shatter");
        this.playSound("death_boom");
        for (const o of [...this.enemies]) {
          if (dist(enemy.x, enemy.y, o.x, o.y) <= iceRad) {
            this.damageEnemy(o, dmg, { element: "cold", isDeathExplosion: true, allowCrit: false, source: "ice_boom" }, st);
          }
        }
      }

      // Krwawa Eksplozja (eff_blood_boom): bleeding enemies explode in crimson shockwave!
      const bloodBoomT = maxSupTier("eff_blood_boom");
      if ((enemy.bleedTimer || 0) > 0 && bloodBoomT > 0 && !isDeathExplosion) {
        const bloodReactMul = hasBloodReaction ? 1.60 : 1.0;
        const bloodRad = hasBloodReaction ? 155 : 130;
        if (hasBloodReaction) reactiveExplosionFired = true;
        const pct = 0.04 + bloodBoomT * 0.011;
        const dmg = Math.min(
          Math.round(enemy.maxHp * pct * bloodReactMul),
          Math.max(12, Math.round(st.attackDmg * 1.0 * bloodReactMul))
        );
        this.spawnVfxSprite("corpse_boom", enemy.x, enemy.y - 25, { radius: hasBloodReaction ? 170 : 145, life: 0.44 });
        this.spawnBurst(enemy.x, enemy.y - 28, "#e11d48", 12);
        this.triggerShake(0.12, 4);
        this.playSound("death_boom");
        for (const o of [...this.enemies]) {
          if (dist(enemy.x, enemy.y, o.x, o.y) <= bloodRad) {
            this.damageEnemy(o, dmg, { element: "blood", isDeathExplosion: true, allowCrit: false, source: "blood_boom" }, st);
          }
        }
      }

      // v0.7.1 Rebalanced Item Power: Krwawy Rozpad Zwłok (corpse_explosion_30) — 4.5% HP (7% with >=2 active statuses), max 3 procs / 0.15s window
      if (!this._corpseBoomWindow || (this.time - this._corpseBoomWindow.t) >= 0.15) {
        this._corpseBoomWindow = { t: this.time, count: 0 };
      }
      const corpseReady = this._corpseBoomWindow.count < 3;
      if (this.hasItemPower("corpse_explosion_30") && !isDeathExplosion && corpseReady) {
        this._corpseBoomWindow.count++;
        const pScale = this.getItemPowerScale("corpse_explosion_30");
        const activeStatusCount =
          ((enemy.burnTimer || 0) > 0 ? 1 : 0) +
          ((enemy.chillTimer || 0) > 0 ? 1 : 0) +
          ((enemy.poisonStacks || 0) > 0 && (enemy.poisonTimer || 0) > 0 ? 1 : 0) +
          ((enemy.shockTimer || 0) > 0 ? 1 : 0) +
          ((enemy.bleedTimer || 0) > 0 ? 1 : 0) +
          ((enemy.sunderStacks || 0) > 0 && (enemy.sunderTimer || 0) > 0 ? 1 : 0);
        const hpPct = activeStatusCount >= 2 ? 0.070 : 0.045;
        const statCapMul = activeStatusCount >= 2 ? 1.15 : 0.85;
        const rad = Math.round(120 * (st.aoeMult || 1));
        const boomDmg = Math.min(
          Math.max(10, Math.round(enemy.maxHp * hpPct * pScale)),
          Math.max(18, Math.round(Math.max(st.attackDmg, st.spellPower) * statCapMul * pScale))
        );
        this.spawnVfxSprite("corpse_boom", enemy.x, enemy.y - 26, { radius: rad * 1.12, life: 0.46 });
        this.spawnBurst(enemy.x, enemy.y - 26, "#e11d48", 12);
        this.triggerShake(0.14, 4);
        this.playSound("death_boom");
        for (const o of [...this.enemies]) {
          if (dist(enemy.x, enemy.y, o.x, o.y) <= rad) {
            this.damageEnemy(o, boomDmg, { element: "blood", isDeathExplosion: true, allowCrit: false, source: "power_corpse_boom" }, st);
          }
        }
      }

      // Trait: Wybuch Śmierci (burning enemies explode on death!)
      if (enemy.burnTimer > 0 && this.hasTrait("death_detonation") && !isDeathExplosion) {
        const deathReactMul = hasFireAcidReaction ? 1.55 : 1.0;
        if (hasFireAcidReaction) reactiveExplosionFired = true;
        const dmg = Math.min(
          Math.max(10, Math.round(enemy.maxHp * 0.065 * deathReactMul)),
          Math.max(18, Math.round(Math.max(st.attackDmg, st.spellPower) * 1.15 * deathReactMul))
        );
        this.spawnVfxSprite("fire_wave", enemy.x, enemy.y - 24, { radius: 125, life: 0.42 });
        this.spawnBurst(enemy.x, enemy.y - 24, "#fb923c", 12);
        this.triggerShake(0.12, 4);
        this.playSound("death_boom");
        for (const o of [...this.enemies]) {
          if (dist(enemy.x, enemy.y, o.x, o.y) <= 115) {
            this.damageEnemy(o, dmg, { element: "fire", isDeathExplosion: true, allowCrit: false, source: "death_detonation" }, st);
          }
        }
      }

      if (reactiveExplosionFired) {
        this.addFloatingText(enemy.x, enemy.y - enemy.size * 0.95, "💥 REAKCYJNA DETONACJA!", "#facc15", 20, 1.15);
      }

      const burnSpreadT = maxSupTier("eff_burn_spread");
      if (enemy.burnTimer > 0 && burnSpreadT > 0) {
        this.particles.push({ kind: "ring", x: enemy.x, y: enemy.y - 25, radius: 12, maxRadius: 155, color: "#fb923c", life: 0.32, maxLife: 0.32 });
        for (const o of this.enemies) {
          if (dist(enemy.x, enemy.y, o.x, o.y) <= 155) {
            o.burnTimer = Math.max(o.burnTimer, 3.0);
            o.burnDps = Math.max(o.burnDps, enemy.burnDps);
          }
        }
      }

      const poisonCloudT = maxSupTier("eff_poison_cloud");
      if (enemy.poisonStacks > 0 && poisonCloudT > 0) {
        const dur = 2.5 + Math.min(5, poisonCloudT) * 0.8;
        this.poisonClouds.push({ x: enemy.x, y: enemy.y - 14, radius: 112, dps: Math.max(8, enemy.poisonDpsPerStack * enemy.poisonStacks), life: dur, maxLife: dur, tick: 0 });
      }

      // Volatile Champion mod OR Expansion Volatile Bomber OR Map Mod volatile_blood!
      const mapModVolatile = enemy.rarity === "magic" && this.hasMapMod("volatile_blood");
      if (mapModVolatile || enemy.mods.some((m) => m.id === "volatile") || (enemy.role === "volatile_bomber" && enemy.behavior?.explodeOnDeath)) {
        const rad = mapModVolatile ? 165 : (enemy.behavior?.detonateRadius || 130);
        const mult = enemy.behavior?.detonateDmgMul || 1.75;
        this.hazardZones.push({
          x: enemy.x, y: enemy.y, radius: rad, charge: 0, duration: mapModVolatile ? 1.25 : (enemy.role === "volatile_bomber" ? 0.95 : 1.45),
          dmg: mapModVolatile ? Math.round(this.hero.maxHp * 0.24) : Math.round(enemy.dmg * mult),
          isVolatileBlood: mapModVolatile,
          vfxKey: mapModVolatile ? "corpse_boom" : "barrel_explosion",
          vfxScale: mapModVolatile ? 2.2 : 1.0,
          label: mapModVolatile ? "🩸 WYBUCHOWA KREW — UCIEKAJ!" : "💥 WYBUCH — UCIEKAJ!",
          color: mapModVolatile ? "#e11d48" : "#f97316",
          playBoom: true
        });
      }

      // v0.7.0 M3 Commander Morale Break (Złamanie Morale): strip ally buffs, stun subordinates 1.4s, +50% Gold/XP!
      let moraleXpBonusMul = 1.0;
      if (enemy.role === "commander") {
        moraleXpBonusMul = 1.50;
        enemy._moraleBreakBonus = true;
        const auraR = (enemy.behavior && enemy.behavior.auraRadius) || 260;
        for (const sub of this.enemies) {
          if (!sub || sub.hp <= 0 || sub.isDummy) continue;
          const isLinked = sub._commanderId === enemy.id || dist(enemy.x, enemy.y, sub.x, sub.y) <= auraR + 20;
          if (!isLinked) continue;
          sub._commanderId = null;
          sub._commanderBuff = null;
          if (sub._cmdEsAdded > 0) {
            sub.es = Math.max(0, (sub.es || 0) - sub._cmdEsAdded);
            sub.maxEs = Math.max(0, (sub.maxEs || 0) - sub._cmdEsAdded);
            sub._cmdEsAdded = 0;
          }
          sub._cmdBarrierGranted = false;
          sub._cmdEsGranted = false;
          if (sub.rarity !== "boss") {
            sub.stunTimer = Math.max(sub.stunTimer || 0, 1.4);
            sub.chargeTelegraph = 0;
            sub.chargeTimer = 0;
            sub.rollTelegraph = 0;
            sub.rollTimer = 0;
            sub.aimTimer = 0;
            sub.fuseTimer = 0;
          }
        }
        this.particles.push({ kind: "ring", x: enemy.x, y: enemy.y - 24, radius: 22, maxRadius: auraR, color: "#facc15", life: 0.48, maxLife: 0.48 });
        this.spawnBurst(enemy.x, enemy.y - 28, "#facc15", 16);
        this.addFloatingText(enemy.x, enemy.y - enemy.size * 0.85, "💥 ZŁAMANIE MORALE!", "#facc15", 23, 1.5);
        this.playSound("morale_break");
      }

      // Trigger Gem: Krwawy Pęd (trig_kill_cdr) — every kill shortens spell cooldown!
      this.applyTriggerEvent("kill", st, this.pickTarget());

      // XP & Level-Up! (v0.7.1: Dynamic Underlevel Catch-Up XP when fighting monsters above hero's level!)
      const enemyMLvl = enemy.mLvl || this.getMapMonsterLevel(this.tier, this.difficulty);
      const lvlGap = Math.max(0, enemyMLvl - (this.level || 1));
      const catchupXpMul = lvlGap > 0 ? (1 + Math.min(1.50, lvlGap * 0.14)) : 1.0;
      this.grantXp(Math.round(enemy.xp * moraleXpBonusMul * catchupXpMul));

      // Loot drops!
      this.rollLoot(enemy, lastOpts);

      if (enemy.rarity === "boss") this.handleBossDefeated(enemy);
    }

    grantXp(amount) {
      if (this.level >= MAX_PLAYER_LEVEL) {
        this.xp = 0;
        this.xpToNext = 0;
        return;
      }
      this.xp += Math.max(1, Math.round(amount));
      let leveled = false;
      while (this.level < MAX_PLAYER_LEVEL && this.xpToNext > 0 && this.xp >= this.xpToNext) {
        this.xp -= this.xpToNext;
        this.level++;
        this.skillPoints = (this.skillPoints || 0) + 1;
        this.xpToNext = this.level >= MAX_PLAYER_LEVEL ? 0 : getXpToNextLevel(this.level);
        if (this.level >= MAX_PLAYER_LEVEL) this.xp = 0;
        leveled = true;

        // v0.6.0 Spell Chain Unlocks at Lv 5 / Lv 10 / Lv 25!
        for (let i = 1; i < this.spellSlots.length; i++) {
          const req = SPELL_UNLOCK_LEVELS[i] || (this.spellSlots[i]?.unlockLevel || 25);
          if (this.level >= req && this.spellSlots[i] && !this.spellSlots[i].unlocked) {
            this.spellSlots[i].unlocked = true;
            this.spellSlots[i].unlockLevel = req;
            const col = i === 1 ? "#38bdf8" : i === 2 ? "#2dd4bf" : "#facc15";
            this.addFloatingText(this.hero.x, this.hero.y - 150 - i * 14, `🔓 ODBLOKOWANO ŁAŃCUCH ZAKLĘĆ #${i + 1}!`, col, 24, 2.8);
          }
        }
      }

      if (leveled) {
        // Seamless ARPG Level-Up (ZERO OP crit draft interruption — saved skillPoints ready for PoE Skill Tree!)
        let st = this.getHeroStats();
        this.hero.maxHp = st.maxHp;
        this.hero.hp = st.maxHp;
        this.hero.maxMana = st.maxMana;
        this.hero.mana = st.maxMana;
        this.setHeroAnim("cheer", 0.65);
        this.playSound("levelup");
        this.levelUpFx = {
          timer: 1.75,
          maxTimer: 1.75,
          x: this.hero.x,
          y: this.hero.y,
          level: this.level
        };
        this.levelUpFlashTimer = 0.06;
        this.spawnBurst(this.hero.x, this.hero.y - 36, "#facc15", 22);
        for (let i = 0; i < 36; i++) {
          const ang = (i / 36) * Math.PI * 2 + (this.rng() - 0.5) * 0.25;
          const rad = 16 + this.rng() * 54;
          this.particles.push({
            kind: "levelup_rune",
            x: this.hero.x + Math.cos(ang) * rad,
            y: this.hero.y - 10 + Math.sin(ang) * rad * 0.35,
            vx: Math.cos(ang) * (14 + this.rng() * 24),
            vy: -95 - this.rng() * 145,
            swirlPhase: this.rng() * Math.PI * 2,
            swirlAmp: 8 + this.rng() * 14,
            size: 3.5 + this.rng() * 3.5,
            color: i % 3 === 0 ? "#ffffff" : i % 3 === 1 ? "#fef08a" : "#f59e0b",
            life: 0.95 + this.rng() * 0.75,
            maxLife: 1.70
          });
        }
        this.particles.push({ kind: "ring", x: this.hero.x, y: this.hero.y - 24, radius: 18, maxRadius: 175, color: "#facc15", life: 0.55, maxLife: 0.55 });
        // Zawsze zaktualizuj ofertę Zdzisława pod nowy poziom gracza!
        this.refreshVendorStock(false);
        this.save();
        this.emit("level_up", { level: this.level, skillPoints: this.skillPoints, isMaxLevel: this.level >= MAX_PLAYER_LEVEL });
        this.emit("state_changed");
      }
    }

    _buildLevelUpCards() {
      const cards = [];
      const wClass = this.getHeroStats().weaponClass || "sword";

      // 1. Try to include 1 Weapon-Class Breakthrough Synergy Card (if not already taken this map!)
      const catCards = (ContentCatalog && typeof ContentCatalog.getBreakthroughCardsForWeapon === "function")
        ? ContentCatalog.getBreakthroughCardsForWeapon(wClass, true)
        : [];
      const classCards = catCards.filter((c) => c.rarity === "breakthrough" && !this.hasBreakthrough(c.id));
      const pactCards = catCards.filter((c) => c.rarity === "pact" && !this.hasBreakthrough(c.id));

      if (classCards.length > 0) {
        const picked = classCards[Math.floor(this.rng() * classCards.length)];
        cards.push({
          id: picked.id,
          svgIcon: picked.svgIcon,
          badge: "PRZEŁOM KLASY",
          color: picked.color || "#facc15",
          title: picked.name,
          desc: picked.bonusDesc,
          riskDesc: null,
          isBreakthrough: true,
          apply: () => { this.activeBreakthroughs[picked.id] = true; }
        });
      }
      if (pactCards.length > 0 && this.rng() < 0.72) {
        const picked = pactCards[Math.floor(this.rng() * pactCards.length)];
        cards.push({
          id: picked.id,
          svgIcon: picked.svgIcon,
          badge: "PAKT RYZYKA",
          color: picked.color || "#e11d48",
          title: picked.name,
          desc: picked.bonusDesc,
          riskDesc: picked.riskDesc,
          isPact: true,
          apply: () => { this.activeBreakthroughs[picked.id] = true; }
        });
      }

      // Fill remaining slots from classic core upgrades
      const pool = [
        {
          id: "up_atk", icon: "img/icons/ui/attack_sword.png", badge: "SIŁA BRONI", color: "#fb923c",
          title: "Ostre Ostrze", desc: "+22% Obrażeń broni i +10% szybkości ataku.",
          apply: () => { this.bonuses.atkPct += 22; this.bonuses.apsPct += 10; }
        },
        {
          id: "up_spell", icon: "img/icons/ui/attack_magic.png", badge: "MOC KLEJNOTÓW", color: "#a78bfa",
          title: "Potęga Zaklęć", desc: "+26% Obrażeń wszystkich Klejnotów i +15% zasięgu.",
          apply: () => { this.bonuses.spellPct += 26; this.bonuses.aoePct += 15; }
        },
        {
          id: "up_cdr", icon: "img/icons/gems/prototype/trigger.png", badge: "RYTM ZAKLĘĆ", color: "#2dd4bf",
          title: "Szybkie Ładowanie", desc: "-12% Czasu odnowienia wszystkich zaklęć i +12% szybkości ataku.",
          apply: () => { this.bonuses.cdrPct = (this.bonuses.cdrPct || 0) + 12; this.bonuses.apsPct += 12; }
        },
        {
          id: "up_hp", icon: "img/icons/ui/heart.png", badge: "WYTRZYMAŁOŚĆ", color: "#4ade80",
          title: "Żelazne Zdrowie", desc: "+50 Maksymalnego Życia oraz pełne uleczenie!",
          apply: () => { this.bonuses.maxHpFlat += 50; this.hero.hp = this.getHeroStats().maxHp; }
        },
        {
          id: "up_crit", icon: "img/icons/gems/prototype/payoff.png", badge: "KRYTYK", color: "#facc15",
          title: "Zabójcza Precyzja", desc: "+10% Szansy na krytyk oraz +25% obrażeń krytycznych.",
          apply: () => { this.bonuses.critFlat += 10; this.bonuses.critDmgPct += 25; }
        },
        {
          id: "up_speed", icon: "img/icons/potions/manapot.png", badge: "ZWINNOŚĆ", color: "#38bdf8",
          title: "Wiatr w Żaglach", desc: "+15% Szybkości ruchu [WASD] oraz +18% Szybkości ataku.",
          apply: () => { this.bonuses.movePct += 15; this.bonuses.apsPct += 18; }
        },
        {
          id: "up_leech", icon: "img/icons/spells/blood_magic.png", badge: "PRZETRWANIE", color: "#f43f5e",
          title: "Krwawa Regeneracja", desc: "+4% Kradzieży Życia i +25 Maks. Życia.",
          apply: () => { this.bonuses.leechPct += 4; this.bonuses.maxHpFlat += 25; }
        }
      ];
      while (cards.length < 3 && pool.length > 0) {
        cards.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
      }
      return cards;
    }

    openLevelUpDraft() {
      const cards = this._buildLevelUpCards();
      const rerollCost = 20 + (this.levelUpRerolls || 0) * 15;
      this.pendingLevelUp = { level: this.level, cards, rerollCost };
      this.state = "levelup";
      this.setHeroAnim("cheer", 0.9);
      this.playSound("levelup");
      this.emit("levelup_opened", this.pendingLevelUp);
    }

    rerollLevelUpCards() {
      if (!this.pendingLevelUp) return { ok: false };
      const cost = this.pendingLevelUp.rerollCost || 20;
      if (this.gold < cost) return { ok: false, msg: `Potrzeba ${cost} Złota!` };
      this.gold -= cost;
      this.levelUpRerolls = (this.levelUpRerolls || 0) + 1;
      this.pendingLevelUp.cards = this._buildLevelUpCards();
      this.pendingLevelUp.rerollCost = 20 + this.levelUpRerolls * 15;
      this.playSound("coins");
      this.emit("levelup_opened", this.pendingLevelUp);
      return { ok: true, pending: this.pendingLevelUp };
    }

    chooseLevelUp(cardId) {
      if (!this.pendingLevelUp) return false;
      const card = this.pendingLevelUp.cards.find((c) => c.id === cardId) || this.pendingLevelUp.cards[0];
      card.apply();
      this.pendingLevelUp = null;
      this.state = "running";
      let st = this.getHeroStats();
      this.hero.maxHp = st.maxHp;
      this.hero.hp = Math.min(st.maxHp, this.hero.hp + Math.round(st.maxHp * 0.2));
      this.save();
      this.emit("levelup_closed", card);
      return true;
    }

    // Progressive Gem Discovery Pool gated by Level & Tier!
    getDiscoverableRunePool() {
      const all = Object.keys(RUNES);
      const unlocked = all.filter((id) => {
        const g = RUNE_UNLOCK_GATES[id];
        if (!g) return true;
        return this.level >= g.minLevel || this.tier >= g.minTier;
      });
      return unlocked.length > 0 ? unlocked : all;
    }

    pickDiscoverableSkill() {
      const all = Object.keys(SPELLS);
      // Allow duplicates freely (so player can build 3x Fireball!), with slight preference for variety early on
      const unowned = all.filter((id) => !this.gemStash.some((g) => g.kind === "skill" && g.gemId === id));
      if (unowned.length > 0 && this.rng() < 0.68) return pick(unowned, this.rng);
      return pick(all, this.rng);
    }

    pickDiscoverableRune() {
      const pool = this.getDiscoverableRunePool();
      const unowned = pool.filter((k) => !this.gemStash.some((g) => g.kind !== "skill" && g.gemId === k));
      if (unowned.length > 0 && this.rng() < 0.72) return pick(unowned, this.rng);
      return pick(pool, this.rng);
    }

    // Add a real individual Gem instance (Skill Gem OR Support Gem) to gemStash!
    grantGem(kind, gemId, notifyBanner = true, forcedTier = null) {
      const isSkill = kind === "skill";
      const def = isSkill ? SPELLS[gemId] : RUNES[gemId];
      if (!def) return null;
      const realKind = isSkill ? "skill" : def.slot;
      const tier = clamp(forcedTier || (this.tier >= 3 && this.rng() < 0.35 ? 2 : 1), 1, MAX_GEM_TIER);
      const isNew = !this.gemStash.some((g) => g.kind === realKind && g.gemId === gemId);

      const inst = {
        uid: `gem_${this.nextGemUid++}`,
        kind: realKind,
        gemId,
        tier,
        quality: 0,
        awakened: false,
        equippedChain: null
      };
      this.gemStash.push(inst);

      // Auto-socket the VERY FIRST Skill Gem into empty Chain 0 so a brand-new player feels immediate magic!
      if (realKind === "skill" && this.spellSlots[0] && this.spellSlots[0].unlocked && !this.spellSlots[0].skillUid && this.gemStash.filter((g) => g.kind === "skill").length === 1) {
        this.spellSlots[0].skillUid = inst.uid;
        inst.equippedChain = 0;
      }

      this.syncSpellSlotRefs();
      if (notifyBanner) {
        this.playSound("gem_discover");
        const label = isSkill ? `🔮 KLEJNOT ZAKLĘCIA: ${def.name}` : `💎 KLEJNOT: ${def.name}`;
        this.addFloatingText(this.hero.x, this.hero.y - 125, `${label} [T${tier}]!`, def.color || "#2dd4bf", 23, 2.4);
        this.emit("gem_discovered", {
          uid: inst.uid,
          kind: realKind,
          gemId,
          runeId: gemId,
          rune: def,
          tier,
          isSkill,
          isNew,
          isUpgrade: !isNew
        });
      }
      this.save();
      this.emit("state_changed");
      return { uid: inst.uid, kind: realKind, gemId, tier, isNew, isSkill };
    }

    // Backwards-compatible wrapper
    grantRune(runeId, notifyBanner = true, forcedTier = null) {
      if (SPELLS[runeId]) return this.grantGem("skill", runeId, notifyBanner, forcedTier);
      if (RUNES[runeId]) return this.grantGem(RUNES[runeId].slot, runeId, notifyBanner, forcedTier);
      return null;
    }

    // v0.4.0 FREE-FORM PoE Socket Move & Swap API!
    // socketSlot: "skill" | 0 | 1 | 2 (also accepts legacy "trigger"->0, "delivery"->1, "effect"->2 or "support"->first empty!)
    _resolveSocketSlot(slot, socketSlot, gemKind = null) {
      if (socketSlot === "skill" || socketSlot === "spellId") return "skill";
      if (typeof socketSlot === "number" && socketSlot >= 0 && socketSlot <= 2) return socketSlot;
      if (socketSlot === "0" || socketSlot === "1" || socketSlot === "2") return Number(socketSlot);
      if (socketSlot === "trigger" || socketSlot === "triggerId") return 0;
      if (socketSlot === "delivery" || socketSlot === "deliveryId") return 1;
      if (socketSlot === "effect" || socketSlot === "effectId") return 2;
      if (socketSlot === "support" && slot) {
        const uids = slot.supportUids || [null, null, null];
        const emptyIdx = uids.findIndex((u) => !u);
        return emptyIdx >= 0 ? emptyIdx : 0;
      }
      return null;
    }

    socketGemUid(chainIdx, socketSlot, gemUid) {
      const slot = this.spellSlots[chainIdx];
      if (!slot || !slot.unlocked) return { ok: false, msg: "Ten łańcuch zaklęć jest jeszcze zablokowany!" };
      const gem = this.getGemByUid(gemUid);
      if (!gem) return { ok: false, msg: "Nie znaleziono tego klejnotu w skrytce!" };

      const targetKey = this._resolveSocketSlot(slot, socketSlot, gem.kind);
      if (targetKey === null) return { ok: false, msg: "Nieznany typ gniazda!" };
      if (targetKey === "skill" && gem.kind !== "skill") return { ok: false, msg: "Gniazdo Zaklęcia przyjmuje tylko Klejnoty Zaklęć!" };
      if (targetKey !== "skill" && gem.kind === "skill") return { ok: false, msg: "Gniazda Wsparcia przyjmują tylko Klejnoty Wsparcia!" };

      const prevChain = gem.equippedChain;
      const prevSocket = gem.equippedSocket;
      if (prevChain === chainIdx && prevSocket === targetKey) {
        return { ok: true, slotIdx: chainIdx, socketSlot: targetKey, gemUid: gem.uid };
      }

      if (!Array.isArray(slot.supportUids) || slot.supportUids.length !== 3) {
        slot.supportUids = [slot.triggerUid || null, slot.deliveryUid || null, slot.effectUid || null];
      }

      const oldUid = targetKey === "skill" ? slot.skillUid : slot.supportUids[targetKey];
      const oldGem = this.getGemByUid(oldUid);

      // v0.8.0 Korona Run: max 1 Awakened gem per Spell Chain (unless replacing another Awakened gem in the same socket)
      if (gem.awakened) {
        const otherUids = [slot.skillUid, ...(slot.supportUids || [])].filter((u) => u && u !== oldUid && u !== gem.uid);
        const alreadyHasAwakened = otherUids.some((u) => this.getGemByUid(u)?.awakened);
        if (alreadyHasAwakened) {
          return { ok: false, msg: "W jednym łańcuchu zaklęć może być osadzony tylko 1 Przebudzony Klejnot (+25%)!" };
        }
      }

      // True PoE Swap: if dragged from another socket and both gems fit swapped sockets, SWAP them!
      if (prevChain !== null && prevChain !== undefined && prevSocket !== null && prevSocket !== undefined) {
        const prevSlot = this.spellSlots[prevChain];
        if (prevSlot) {
          const canSwap = oldGem && ((prevSocket === "skill" && oldGem.kind === "skill") || (prevSocket !== "skill" && oldGem.kind !== "skill"));
          if (prevSocket === "skill") prevSlot.skillUid = canSwap ? oldGem.uid : null;
          else prevSlot.supportUids[prevSocket] = canSwap ? oldGem.uid : null;
        }
      }

      if (targetKey === "skill") {
        slot.skillUid = gem.uid;
        slot.cd = 0;
        slot.maxCd = this.getEffectiveSpellCd(slot, this.getHeroStats());
      } else {
        slot.supportUids[targetKey] = gem.uid;
      }

      this.syncSpellSlotRefs();
      this.playSound("socket_snap");
      this.save();
      this.emit("rune_socketed", { slotIdx: chainIdx, socketKind: targetKey === "skill" ? "skill" : gem.kind, socketSlot: targetKey, gemUid: gem.uid, gemId: gem.gemId, tier: gem.tier });
      this.emit("state_changed");
      return { ok: true, slotIdx: chainIdx, socketSlot: targetKey, gemUid: gem.uid };
    }

    unsocketGem(chainIdx, socketSlot) {
      const slot = this.spellSlots[chainIdx];
      if (!slot || !slot.unlocked) return { ok: false };
      const targetKey = this._resolveSocketSlot(slot, socketSlot);
      if (targetKey === null) return { ok: false };
      if (!Array.isArray(slot.supportUids) || slot.supportUids.length !== 3) {
        slot.supportUids = [slot.triggerUid || null, slot.deliveryUid || null, slot.effectUid || null];
      }

      if (targetKey === "skill") {
        if (!slot.skillUid) return { ok: false };
        slot.skillUid = null;
      } else {
        if (!slot.supportUids[targetKey]) return { ok: false };
        slot.supportUids[targetKey] = null;
      }
      this.syncSpellSlotRefs();
      this.playSound("socket_remove");
      this.save();
      this.emit("state_changed");
      return { ok: true, slotIdx: chainIdx, socketSlot: targetKey };
    }

    // v0.6.1 Fusion up to T5: combine 2 identical gems (consumes a free duplicate in stash!) into a stronger evolved Tier!
    fuseDuplicateGems(gemUid) {
      const base = this.getGemByUid(gemUid);
      if (!base || base.tier >= MAX_GEM_TIER) return { ok: false, msg: `Ten klejnot ma już maksymalny Poziom [T${MAX_GEM_TIER}]!` };
      const mate = this.gemStash.find((g) => g.uid !== base.uid && g.kind === base.kind && g.gemId === base.gemId && g.tier === base.tier && g.equippedChain === null);
      if (!mate) return { ok: false, msg: "Potrzebujesz drugiego takiego samego wolnego klejnotu w skrytce!" };
      const idx = this.gemStash.indexOf(mate);
      if (idx !== -1) this.gemStash.splice(idx, 1);
      base.tier = Math.min(MAX_GEM_TIER, base.tier + 1);
      this.syncSpellSlotRefs();
      this.playSound("gem_discover");
      this.save();
      this.emit("state_changed");
      return { ok: true, gem: base };
    }

    // Backwards-compatible aliases for legacy callers/tests
    socketRune(slotIdx, field, runeId) {
      const kind = field === "spellId" ? "skill" : field === "triggerId" ? "trigger" : field === "deliveryId" ? "delivery" : field === "effectId" ? "effect" : null;
      if (!kind) return { ok: false, msg: "Nieznany typ gniazda!" };
      const gem = this.gemStash.find((g) => g.kind === kind && g.gemId === runeId && g.equippedChain === null)
        || this.gemStash.find((g) => g.kind === kind && g.gemId === runeId);
      if (!gem) return { ok: false, msg: "Nie posiadasz tego klejnotu w skrytce!" };
      return this.socketGemUid(slotIdx, field, gem.uid);
    }

    unsocketRune(slotIdx, field) {
      return this.unsocketGem(slotIdx, field);
    }

    rollLoot(enemy, lastOpts) {
      const totals = this.getMapTotals();
      const fortune = (enemy.rarity === "rare" || enemy.rarity === "magic") && this.hasTrait("fortune_strike");
      const mult = 1 + totals.lootBonus / 100 + (lastOpts.goldBonus || 0) + (fortune ? 0.35 : 0);
      // v0.6.1 Normalized Gold Economy (prevents Nightmare/mod runaway gold inflation!)
      const goldBonusRaw = ((totals.lootBonus || 0) + (totals.goldBonus || 0)) / 100 + (lastOpts.goldBonus || 0) * 0.55 + (fortune ? 0.25 : 0);
      const goldMult = 1 + Math.min(0.85, goldBonusRaw * 0.55);
      const eliteGoldRush = (enemy.rarity === "rare" && this.hasMapMod("gold_rush")) ? 1.35 : 1.0;
      const mLvl = enemy.mLvl || this.getMapMonsterLevel(this.tier, this.difficulty);
      const goldScale = 1 + (mLvl - 1) * 0.085;

      const moraleGoldBonus = (enemy.role === "commander" || enemy._moraleBreakBonus) ? 1.50 : 1.0;
      if (moraleGoldBonus > 1 || this.rng() < (enemy.rarity === "normal" ? 0.46 : 1.0)) {
        const base = enemy.rarity === "boss" ? 88 : enemy.rarity === "rare" ? 21 : enemy.rarity === "magic" ? 4.4 : 4.8;
        this.spawnGoldDrop(enemy.x, enemy.y, Math.max(2, Math.round(base * goldScale * goldMult * eliteGoldRush * moraleGoldBonus)));
      }
      // v0.8.0 Rebalanced Loot Density (+40% per-mob chance to compensate for ~35% smaller, stronger waves!)
      if (enemy.rarity !== "boss") {
        const gearChance = enemy.rarity === "rare" ? 0.18 : enemy.rarity === "magic" ? 0.011 * Math.min(1.8, mult) : 0.0017 * Math.min(1.8, mult);
        if (this.rng() < gearChance) {
          this.spawnItemDrop(
            enemy.x,
            enemy.y,
            enemy.rarity === "rare",
            false,
            fortune ? 3 : 0,
            null,
            enemy.rarity === "magic"
          );
        }
        // Kuźnia Ignisa Currencies (v0.9.5 Endgame mLvl + Difficulty + Juice scaling!)
        const { s: curS, diffCurMul, juiceCurMul } = this._getForgeCurrencyMultipliers(mLvl);
        const emberBonusMul = totals.emberBonusMul || 1.0;
        const essenceBonusMul = totals.essenceBonusMul || 1.0;
        const emberChance = enemy.rarity === "rare"
          ? Math.min(1, 0.58 * diffCurMul)
          : enemy.rarity === "magic"
            ? Math.min(0.65, 0.095 * diffCurMul * emberBonusMul)
            : Math.min(0.35, 0.024 * diffCurMul * emberBonusMul);
        if (this.rng() < emberChance) {
          const emberRaw = enemy.rarity === "rare"
            ? (1.50 * curS * diffCurMul * juiceCurMul * 0.65 * emberBonusMul)
            : enemy.rarity === "magic"
              ? (0.65 * curS * juiceCurMul * emberBonusMul)
              : (0.55 * curS * juiceCurMul * emberBonusMul);
          const amt = rollStochasticInt(emberRaw, this.rng);
          this.spawnEmberDrop(enemy.x - 14, enemy.y + 4, amt);
        }
        const essenceChance = enemy.rarity === "rare"
          ? Math.min(1, 0.48 * diffCurMul)
          : enemy.rarity === "magic"
            ? Math.min(0.60, 0.075 * diffCurMul * essenceBonusMul)
            : Math.min(0.30, 0.018 * diffCurMul * essenceBonusMul);
        if (this.rng() < essenceChance) {
          const essenceRaw = enemy.rarity === "rare"
            ? (1.30 * curS * diffCurMul * juiceCurMul * 0.65 * essenceBonusMul)
            : enemy.rarity === "magic"
              ? (0.65 * curS * juiceCurMul * essenceBonusMul)
              : (0.55 * curS * juiceCurMul * essenceBonusMul);
          const amt = rollStochasticInt(essenceRaw, this.rng);
          this.spawnEssenceDrop(enemy.x + 14, enemy.y + 4, amt);
        }
        // v0.9.1 World Unique drops: 15% from Treasure Goblin, 3.5% from Rare Elites!
        if (enemy.isTreasureGoblin) {
          this.tryDropWorldUnique(enemy.x, enemy.y, 0.15);
        } else if (enemy.rarity === "rare") {
          this.tryDropWorldUnique(enemy.x, enemy.y, 0.035);
        }
      }

      // v0.6.1 Drastic -80%+ Gem Scarcity:
      // Gentle starter discovery pity on Map 1 (1st Skill ~14 kills, 1st Support ~55 kills), then ultra-rare chase drops!
      const skillCount = this.gemStash.filter((g) => g.kind === "skill").length;
      const supportCount = this.gemStash.length - skillCount;
      if (!this._firstSkillDropped && skillCount === 0 && (this.totalKills >= 14 || enemy.rarity === "rare")) {
        this._firstSkillDropped = true;
        this.spawnGemDrop(enemy.x, enemy.y, "skill");
        return;
      }
      if (!this._firstSupportDropped && this._firstSkillDropped && supportCount === 0 && (this.totalKills >= 55 || enemy.rarity === "rare")) {
        this._firstSupportDropped = true;
        this.spawnGemDrop(enemy.x, enemy.y, "support");
        return;
      }

      // Ongoing Rare Gem Drops — v0.7.0 mLvl curve so early drops stay scarce and endgame T11+ scales cleanly!
      const gemMLvlMul = getGemDropMLvlMul(mLvl);
      let gemChance = 0;
      if (enemy.rarity === "rare") gemChance = Math.min(0.08, 0.042 * (totals.gemBonus || 1) * gemMLvlMul);
      else if (enemy.rarity === "magic") gemChance = Math.min(0.006, 0.0028 * (totals.gemBonus || 1) * gemMLvlMul);
      if (gemChance > 0 && this.rng() < gemChance) {
        this.spawnGemDrop(enemy.x + (this.rng() - 0.5) * 35, enemy.y, this.pickRandomGemCategory());
      }
    }

    pickRandomGemCategory() {
      // Target ratio: ~22% Skill Gems / ~78% Support Gems (matching 1 Skill + 3 Support sockets per chain!)
      const skillCount = this.gemStash.filter((g) => g.kind === "skill").length;
      const supportCount = this.gemStash.length - skillCount;
      let skillWeight = 0.22;
      if (skillCount >= 4 && supportCount < skillCount * 2.5) {
        skillWeight = 0.15;
      } else if (skillCount < 2 && supportCount >= 2) {
        skillWeight = 0.34;
      }
      return this.rng() < skillWeight ? "skill" : "support";
    }

    spawnGoldDrop(x, y, amount) {
      const gx = clamp(x, ARENA_BOX.minX + 20, ARENA_BOX.maxX - 20);
      const gy = clamp(y, ARENA_BOX.minY + 15, ARENA_BOX.maxY - 10);
      // Coalesce nearby gold piles once 14+ drops are on screen so huge waves stay clean and 60 FPS!
      if (this.lootDrops.length >= 14) {
        for (let i = this.lootDrops.length - 1; i >= 0; i--) {
          const d = this.lootDrops[i];
          if (d.kind === "gold" && dist(d.x, d.y, gx, gy) <= 92) {
            d.amount += amount;
            d.label = `+${d.amount} Złota`;
            d.age = Math.min(d.age, 1.2);
            d.vy = -85;
            this.playLootDrop("gold");
            return;
          }
        }
      }
      this.lootDrops.push({
        id: this.nextId++, kind: "gold", rarityKey: "gold",
        icon: "img/icons/ui/coins.png",
        x: gx,
        y: gy,
        vy: -145 - this.rng() * 55, z: 0,
        amount, label: `+${amount} Złota`, color: "#facc15", beamHeight: 55, age: 0
      });
      this.playLootDrop("gold");
    }

    spawnEmberDrop(x, y, amount = 1) {
      const amt = Math.max(1, Math.round(amount || 1));
      const gx = clamp(x, ARENA_BOX.minX + 20, ARENA_BOX.maxX - 20);
      const gy = clamp(y, ARENA_BOX.minY + 15, ARENA_BOX.maxY - 10);
      if (this.lootDrops.length >= 12) {
        for (let i = this.lootDrops.length - 1; i >= 0; i--) {
          const d = this.lootDrops[i];
          if (d.kind === "ember" && dist(d.x, d.y, gx, gy) <= 100) {
            d.amount += amt;
            d.label = `+${d.amount} 🔥 Żar Ignisa`;
            d.age = Math.min(d.age, 1.2);
            d.vy = -95;
            this.playSound("ember_drop");
            return;
          }
        }
      }
      const embAsset = ContentCatalog?.V070_ASSETS?.ui?.ignis_ember;
      const emberIcon = (embAsset && !embAsset.needsNanoBanana && embAsset.targetSrc) ? embAsset.targetSrc : (embAsset?.fallbackSrc || "img/icons/v2/focuses/focus_2.png");
      this.lootDrops.push({
        id: this.nextId++, kind: "ember", rarityKey: "ember",
        icon: emberIcon,
        x: gx, y: gy,
        vy: -165 - this.rng() * 55, z: 0,
        amount: amt, label: `+${amt} 🔥 Żar Ignisa`, color: "#fb923c", beamHeight: 92, age: 0
      });
      this.playSound("ember_drop");
    }

    spawnEssenceDrop(x, y, amount = 1) {
      const amt = Math.max(1, Math.round(amount || 1));
      const gx = clamp(x, ARENA_BOX.minX + 20, ARENA_BOX.maxX - 20);
      const gy = clamp(y, ARENA_BOX.minY + 15, ARENA_BOX.maxY - 10);
      if (this.lootDrops.length >= 12) {
        for (let i = this.lootDrops.length - 1; i >= 0; i--) {
          const d = this.lootDrops[i];
          if (d.kind === "essence" && dist(d.x, d.y, gx, gy) <= 100) {
            d.amount += amt;
            d.label = `+${d.amount} 💎 Esencja`;
            d.age = Math.min(d.age, 1.2);
            d.vy = -95;
            this.playSound("essence_drop");
            return;
          }
        }
      }
      const essAsset = ContentCatalog?.V070_ASSETS?.ui?.rune_essence;
      const essenceIcon = (essAsset && !essAsset.needsNanoBanana && essAsset.targetSrc) ? essAsset.targetSrc : (essAsset?.fallbackSrc || "img/icons/v2/focuses/focus_4.png");
      this.lootDrops.push({
        id: this.nextId++, kind: "essence", rarityKey: "essence",
        icon: essenceIcon,
        x: gx, y: gy,
        vy: -175 - this.rng() * 55, z: 0,
        amount: amt, label: `+${amt} 💎 Esencja`, color: "#38bdf8", beamHeight: 102, age: 0
      });
      this.playSound("essence_drop");
    }

    spawnGemDrop(x, y, forceCategory = null, forcedId = null) {
      let isSkill;
      if (forceCategory === "skill" || (forcedId && Boolean(SPELLS[forcedId]))) {
        isSkill = true;
      } else if (forceCategory === "support" || (forcedId && Boolean(RUNES[forcedId]))) {
        isSkill = false;
      } else {
        isSkill = this.pickRandomGemCategory() === "skill";
      }
      const id = isSkill
        ? (forcedId && SPELLS[forcedId] ? forcedId : this.pickDiscoverableSkill())
        : (forcedId && RUNES[forcedId] ? forcedId : this.pickDiscoverableRune());
      const def = isSkill ? SPELLS[id] : RUNES[id];
      const dropMLvl = this.getMapMonsterLevel(this.tier, this.difficulty);
      const tier = rollGemTierForMLvl(dropMLvl, this.rng);
      this.lootDrops.push({
        id: this.nextId++,
        kind: "rune",
        gemKind: isSkill ? "skill" : def.slot,
        rarityKey: "rune",
        runeId: id,
        runeTier: tier,
        icon: def.icon,
        x: clamp(x, ARENA_BOX.minX + 20, ARENA_BOX.maxX - 20),
        y: clamp(y, ARENA_BOX.minY + 15, ARENA_BOX.maxY - 10),
        vy: -210, z: 0,
        label: isSkill ? `🔮 ZAKLĘCIE: ${def.name}` : `💎 KLEJNOT: ${def.name} [T${tier}]`,
        color: isSkill ? (def.color || "#c084fc") : "#2dd4bf",
        beamHeight: isSkill ? 215 : 195,
        age: 0
      });
      this.playLootDrop("rune");
    }

    spawnRuneDrop(x, y, forcedRuneId = null, forceCategory = null) {
      const cat = forceCategory || (forcedRuneId && SPELLS[forcedRuneId] ? "skill" : forcedRuneId && RUNES[forcedRuneId] ? "support" : null);
      this.spawnGemDrop(x, y, cat, forcedRuneId);
    }

    spawnItemDrop(x, y, isElite, isBoss, extraRarityBonus = 0, prebuiltItem = null, isMagicOnly = false, minRare = false) {
      const totals = this.getMapTotals();
      const dropILvl = Math.max(1, this.getMapMonsterLevel(this.tier, this.difficulty) + (isBoss ? 2 : isElite ? 1 : 0));
      const item = prebuiltItem || generateItem(this.tier, null, isElite, isBoss, this.rng, {
        difficulty: this.difficulty,
        itemLevel: dropILvl,
        rarityBonus: (totals.rarityBonus || 0) + extraRarityBonus,
        sealEmpoweredBonus: totals.sealEmpoweredBonus || 0,
        isMagicOnly,
        minRare
      });
      const dx = clamp(x + (this.rng() - 0.5) * 45, ARENA_BOX.minX + 20, ARENA_BOX.maxX - 20);
      const dy = clamp(y, ARENA_BOX.minY + 15, ARENA_BOX.maxY - 10);
      const isEmp = Boolean(item.isEmpowered && !item.isUnique);
      const beamHeight = item.isUnique ? 295 : item.rarityKey === "legendary" ? 270 : isEmp ? 235 : item.rarityKey === "epic" ? 175 : item.rarityKey === "rare" ? 120 : 68;
      const prefix = item.isUnique ? "🔥 " : item.rarityKey === "legendary" ? (isEmp ? "★✦ " : "★ ") : isEmp ? "✦ " : "";
      this.lootDrops.push({
        id: this.nextId++, kind: "item", rarityKey: item.isUnique ? "unique" : item.rarityKey, item,
        isEmpowered: Boolean(item.isEmpowered),
        icon: item.icon,
        x: dx, y: dy,
        vy: -180 - this.rng() * 50, z: 0,
        label: `${prefix}${item.name}${item.upgrade ? ` +${item.upgrade}` : ""}`,
        color: item.color, beamHeight, age: 0
      });

      // Ultra-Rare Legendary / Unique WOW Effect: Sky Lightning + Shockwave + Booming PoE TING!
      if (item.rarityKey === "legendary" || item.isUnique) {
        this.lightningBolts.push({ x1: dx, y1: 0, x2: dx, y2: dy - 14, color: item.isUnique ? "#f97316" : "#facc15", life: 0.55, maxLife: 0.55 });
        this.particles.push({ kind: "ring", x: dx, y: dy - 8, radius: 16, maxRadius: 145, color: item.color, life: 0.5, maxLife: 0.5 });
        this.spawnBurst(dx, dy - 16, "#fef08a", 22);
        this.triggerShake(0.32, 7);
        this.playSound("legendary_boom");
        this.playLootDrop(item.isUnique ? "unique" : "legendary", { isUnique: Boolean(item.isUnique) });
        this.emit("legendary_dropped", { item });
      } else if (isEmp) {
        // v0.6.0 Glowing Empowered Item Drop ("Przedmiot z Poświatą") — distinct radiant ring & celestial chime!
        this.particles.push({ kind: "ring", x: dx, y: dy - 8, radius: 14, maxRadius: 120, color: "#38bdf8", life: 0.48, maxLife: 0.48 });
        this.spawnBurst(dx, dy - 14, "#67e8f9", 16);
        this.playSound("empowered_drop");
        this.emit("empowered_dropped", { item });
      } else {
        this.playLootDrop(item.rarityKey);
      }
    }

    collectLoot(drop) {
      if (drop.kind === "gold") {
        this.gold += drop.amount;
        if (this.mapLootStats) this.mapLootStats.gold += drop.amount;
        this.trackContractProgress("gold_collected", drop.amount);
        this.playLootPickup("gold");
        this.addFloatingText(drop.x, drop.y - 24, `+${drop.amount} 🪙`, "#facc15", 16, 0.85, "gold");
        return;
      }
      if (drop.kind === "ember") {
        const amt = Math.max(1, drop.amount || 1);
        this.ignisEmbers = (this.ignisEmbers || 0) + amt;
        if (this.mapLootStats) this.mapLootStats.embers = (this.mapLootStats.embers || 0) + amt;
        this.playSound("ember_drop");
        this.addFloatingText(drop.x, drop.y - 28, `+${amt} 🔥`, "#fb923c", 17, 1.0);
        this.save();
        this.emit("state_changed");
        return;
      }
      if (drop.kind === "essence") {
        const amt = Math.max(1, drop.amount || 1);
        this.runeEssence = (this.runeEssence || 0) + amt;
        if (this.mapLootStats) this.mapLootStats.essence = (this.mapLootStats.essence || 0) + amt;
        this.playSound("essence_drop");
        this.addFloatingText(drop.x, drop.y - 28, `+${amt} 💎`, "#38bdf8", 17, 1.0);
        this.save();
        this.emit("state_changed");
        return;
      }
      if (drop.kind === "rune") {
        if (this.mapLootStats) this.mapLootStats.gems += 1;
        const kind = drop.gemKind || (SPELLS[drop.runeId] ? "skill" : (RUNES[drop.runeId]?.slot || "effect"));
        this.grantGem(kind, drop.runeId, true, drop.runeTier || 1);
        return;
      }
      if (drop.kind === "item") {
        const it = drop.item;
        this.markUniqueDiscovered(it);
        if (this.mapLootStats) {
          if (it.isUnique) this.mapLootStats.unique += 1;
          else if (this.mapLootStats[it.rarityKey] !== undefined) this.mapLootStats[it.rarityKey] += 1;
        }
        const sellVal = getItemSellValue(it);
        if (this.autoSellCommon && it.rarityKey === "common") {
          this.gold += sellVal;
          this.playLootPickup("common");
          this.addFloatingText(drop.x, drop.y - 28, `♻️ +${sellVal} 🪙`, "#94a3b8", 15, 0.9, "gold");
          return;
        }
        this.backpack.push(it);
        this.playLootPickup(it.isUnique ? "unique" : (it.rarityKey || "common"));
        this.addFloatingText(drop.x, drop.y - 38, `🎒 ${drop.label}`, drop.color, 18, 1.5);
        this.save();
        this.emit("state_changed");
      }
    }

    // Offhand Compatibility Rules (v0.4.0: Sword->Shield, Staff->Focus|Shield, Bow->Quiver, Daggers/Warhammer->2H!)
    canEquipOffhand(offhandItem, weaponOverride = null) {
      const wpn = weaponOverride || this.equipment.weapon;
      const wClass = wpn?.weaponClass || (wpn?.isStaff ? "staff" : "sword");
      const sub = offhandItem?.offhandSubtype || "shield";
      if (ContentCatalog && typeof ContentCatalog.isOffhandCompatible === "function") {
        const ok = ContentCatalog.isOffhandCompatible(wClass, sub);
        if (!ok) {
          const ruleLabel = ContentCatalog.getOffhandRuleLabel ? ContentCatalog.getOffhandRuleLabel(wClass) : "Ta broń nie pasuje do tej drugiej ręki!";
          return { ok: false, reason: ruleLabel };
        }
        return { ok: true, reason: null };
      }
      if (wClass === "daggers" || wClass === "warhammer") return { ok: false, reason: "Broń dwuręczna/podwójna zajmuje obie ręce!" };
      if (wClass === "sword" && sub !== "shield") return { ok: false, reason: "Miecz pasuje tylko do Tarczy!" };
      if (wClass === "bow" && sub !== "quiver") return { ok: false, reason: "Łuk pasuje tylko do Kołczanu!" };
      if (wClass === "staff" && sub !== "focus" && sub !== "shield") return { ok: false, reason: "Kostur pasuje do Fokusa lub Tarczy!" };
      return { ok: true, reason: null };
    }

    equipFromBackpack(index, targetSlotOverride = null) {
      const it = this.backpack[index];
      if (!it) return false;
      this.lastEquipError = null;
      let targetSlot = targetSlotOverride || it.slot;
      if (it.slot === "ring" && !targetSlotOverride) {
        targetSlot = !this.equipment.ring ? "ring" : (!this.equipment.ring2 ? "ring2" : "ring");
      }
      if (targetSlot === "ring2" && it.slot !== "ring") return false;
      if (targetSlot !== "ring2" && targetSlot !== it.slot) return false;

      // v0.6.0 Enforce Player Required Level on Gear!
      const reqLvl = Number.isFinite(it.reqLevel) ? it.reqLevel : 1;
      if (reqLvl > (this.level || 1)) {
        this.lastEquipError = `Wymagany poziom ${reqLvl} (masz Poz. ${this.level})!`;
        return false;
      }

      // Enforce Offhand Compatibility!
      if (targetSlot === "shield") {
        const chk = this.canEquipOffhand(it);
        if (!chk.ok) {
          this.lastEquipError = chk.reason;
          return false;
        }
      }

      const old = this.equipment[targetSlot];
      this.equipment[targetSlot] = it;
      this.backpack.splice(index, 1);
      if (old) this.backpack.push(old);

      // If switching weapon makes currently equipped offhand incompatible, safely return offhand to backpack!
      if (targetSlot === "weapon" && this.equipment.shield) {
        const chk = this.canEquipOffhand(this.equipment.shield, it);
        if (!chk.ok) {
          this.backpack.push(this.equipment.shield);
          this.equipment.shield = null;
        }
      }

      this.playSound("equip");
      this.save();
      this.emit("state_changed");
      return true;
    }

    equipItemById(itemId, expectedSlot = null) {
      const idx = this.backpack.findIndex((x) => x.id === itemId);
      if (idx === -1) return false;
      const it = this.backpack[idx];
      if (expectedSlot) {
        const validRing = it.slot === "ring" && (expectedSlot === "ring" || expectedSlot === "ring2");
        if (!validRing && it.slot !== expectedSlot) return false;
        return this.equipFromBackpack(idx, expectedSlot);
      }
      return this.equipFromBackpack(idx);
    }

    unequipSlot(slotKey) {
      this.lastEquipError = null;
      if (!GEAR_SLOT_KEYS.includes(slotKey)) {
        this.lastEquipError = "Nieznany slot ekwipunku.";
        return false;
      }
      if (slotKey === "weapon") {
        this.lastEquipError = "Nie możesz zdjąć broni — bohater musi czymś walczyć!";
        return false;
      }
      const it = this.equipment[slotKey];
      if (!it) return false;
      this.equipment[slotKey] = null;
      this.backpack.push(it);
      this.playSound("equip");
      this.save();
      this.emit("state_changed");
      return true;
    }

    sellFromBackpack(index) {
      const it = this.backpack[index];
      if (!it) return false;
      const val = getItemSellValue(it);
      this.gold += val;
      this.backpack.splice(index, 1);
      this.playSound("sell");
      this.save();
      this.emit("state_changed");
      return true;
    }

    sellItemById(itemId) {
      const idx = this.backpack.findIndex((x) => x.id === itemId);
      if (idx === -1) return false;
      return this.sellFromBackpack(idx);
    }

    sellFilteredBackpack(rarityKey = "common") {
      let count = 0;
      let gold = 0;
      const keep = [];
      for (const it of this.backpack) {
        if (!it.isUnique && (rarityKey === "all_non_epic" ? (it.rarityKey === "common" || it.rarityKey === "rare") : it.rarityKey === rarityKey)) {
          gold += getItemSellValue(it);
          count++;
        } else {
          keep.push(it);
        }
      }
      if (count > 0) {
        this.backpack = keep;
        this.gold += gold;
        this.playSound("coins");
        this.save();
        this.emit("state_changed");
      }
      return { count, gold };
    }

    upgradeEquipped(slot) {
      if (!FEATURES.forging) {
        return { ok: false, disabled: true, msg: "Kuźnia Ignisa jest obecnie wyłączona." };
      }
      const it = this.equipment[slot];
      if (!it) return { ok: false, msg: "Brak przedmiotu w tym slocie!" };
      return this.forgeTemperItem(it.id);
    }

    // =========================================================================
    // v0.8.0 KUŹNIA IGNISA — 2 WALUTY RZEMIEŚLNICZE + PROGRESJA ODBLOKOWAŃ MAP
    // =========================================================================
    getMaxClearedTier() {
      let maxCleared = Math.max(0, (this.highestTier || 1) - 1);
      if (this.clearedTiers && typeof this.clearedTiers === "object") {
        for (const [k, v] of Object.entries(this.clearedTiers)) {
          if (v) {
            const n = Number(k);
            if (Number.isFinite(n) && n > maxCleared) maxCleared = n;
          }
        }
      }
      return maxCleared;
    }

    _getForgeRecipeDef(recipeId) {
      const cat = ContentCatalog?.IGNIS_FORGE_RECIPES;
      if (!cat) return null;
      const all = [...(cat.equipment || []), ...(cat.gems || [])];
      return all.find((r) => r.id === recipeId) || null;
    }

    getForgeUnlocks() {
      const cleared = this.getMaxClearedTier();
      const cat = ContentCatalog?.IGNIS_FORGE_RECIPES || { equipment: [], gems: [] };
      const mapEntry = (rec) => ({
        ...rec,
        unlocked: (rec.unlockTier || 1) <= 1 || cleared >= rec.unlockTier,
        remainingTiers: Math.max(0, (rec.unlockTier || 1) - cleared)
      });
      const equipment = (cat.equipment || []).map(mapEntry);
      const gems = (cat.gems || []).map(mapEntry);
      const byId = {};
      for (const r of [...equipment, ...gems]) byId[r.id] = r;
      return { clearedTier: cleared, equipment, gems, byId };
    }

    isForgeRecipeUnlocked(recipeId) {
      const rec = this._getForgeRecipeDef(recipeId);
      if (!rec) return false;
      if ((rec.unlockTier || 1) <= 1) return true;
      return this.getMaxClearedTier() >= rec.unlockTier;
    }

    findItemRef(itemId) {
      if (!itemId) return null;
      for (const slotKey of GEAR_SLOT_KEYS) {
        const it = this.equipment[slotKey];
        if (it && it.id === itemId) return { location: "equipment", slotKey, index: -1, item: it };
      }
      const bpIdx = (this.backpack || []).findIndex((i) => i && i.id === itemId);
      if (bpIdx !== -1) return { location: "backpack", slotKey: null, index: bpIdx, item: this.backpack[bpIdx] };
      const stIdx = (this.stash || []).findIndex((i) => i && i.id === itemId);
      if (stIdx !== -1) return { location: "stash", slotKey: null, index: stIdx, item: this.stash[stIdx] };
      return null;
    }

    getForgeTemperCost(item) {
      if (!item) return null;
      const rec = this._getForgeRecipeDef("temper_item") || { emberCosts: [6, 12, 22, 36, 55], goldMul: 0.16 };
      const maxFT = item.maxForgeTier || ((item.isEmpowered || item.uniqueId) ? 5 : 3);
      const curFT = clamp(item.forgeTier || 0, 0, maxFT);
      if (curFT >= maxFT) return { maxed: true, curFT, maxFT, embers: 0, gold: 0 };
      const embers = (rec.emberCosts && rec.emberCosts[curFT]) || (6 + curFT * 12);
      const gold = Math.max(40, Math.round(this.getBaseMapGold() * (rec.goldMul || 0.16) * (1 + curFT * 0.45)));
      return { maxed: false, curFT, maxFT, embers, gold };
    }

    forgeTemperItem(itemId) {
      if (!FEATURES.forging) return { ok: false, msg: "Kuźnia Ignisa jest wyłączona." };
      const ref = this.findItemRef(itemId);
      if (!ref) return { ok: false, msg: "Nie znaleziono wybranego przedmiotu!" };
      const it = ref.item;
      const cost = this.getForgeTemperCost(it);
      if (cost.maxed) return { ok: false, msg: `Ten przedmiot ma już maksymalny Poziom Kuźni (+${cost.maxFT})!` };
      if (this.ignisEmbers < cost.embers) return { ok: false, msg: `Potrzeba ${cost.embers} Żaru Ignisa (masz ${this.ignisEmbers})!` };
      if (this.gold < cost.gold) return { ok: false, msg: `Potrzeba ${cost.gold} Złota!` };
      this.ignisEmbers -= cost.embers;
      this.gold -= cost.gold;
      it.maxForgeTier = cost.maxFT;
      it.forgeTier = cost.curFT + 1;
      let st = this.getHeroStats();
      this.hero.hp = Math.min(st.maxHp, this.hero.hp);
      this.playSound("forge_temper");
      this.save();
      this.emit("forge_craft", { recipeId: "temper_item", item: it, newForgeTier: it.forgeTier });
      this.emit("state_changed");
      return { ok: true, item: it, forgeTier: it.forgeTier, msg: `Zahartowano ${it.name} do +${it.forgeTier}!` };
    }

    getEffectiveStats(item) {
      return getEffectiveItemStats(item);
    }

    getForgeReforgeRanges(item) {
      if (!item || item.uniqueId || item.isUnique || item.uniqueKey) return null;
      const slot = item.slot || "ring";
      const itemLevel = Math.max(1, Math.round(item.itemLevel || 1));
      const rar = RARITIES.find((r) => r.key === (item.rarityKey || "rare")) || RARITIES[0];
      const dLvl = Math.max(0, itemLevel - 1);
      const scale = (1 + dLvl * 0.026) * Math.pow(1.0068, dLvl) * rar.mult;
      const endgameVit = 1 + Math.max(0, itemLevel - 50) * 0.0045;
      const critRarBonus = rar.key === "legendary" ? 2 : rar.key === "epic" ? 1 : 0;

      const base = {
        atk: 0,
        spell: 0,
        hp: 0,
        armor: 0,
        crit: [0, 0],
        leech: [0, 0],
        movePct: 0,
        cdrPct: 0
      };
      const rngMax = 1 - 1e-9;

      if (slot === "weapon") {
        const weaponClass = item.weaponClass || "sword";
        const wc = getWeaponClassDef(weaponClass);
        const ds = (wc && wc.damageScale) || { atkMul: 1, spellMul: 0.55, critBonus: 2 };
        const twoHandMul = (weaponClass === "daggers" || weaponClass === "warhammer") ? 1.18 : 1.0;
        base.atk = Math.max(4, Math.round(12 * ds.atkMul * twoHandMul * scale));
        base.spell = Math.max(3, Math.round(11 * ds.spellMul * scale));
        if (rar.key !== "common") {
          const cBase = 1.5 + (ds.critBonus || 0) * 0.22 + critRarBonus;
          base.crit = [Math.min(7, Math.round(cBase)), Math.min(7, Math.round(cBase + rngMax * 2.2))];
        }
        if (rar.key === "epic" || rar.key === "legendary") {
          base.leech = [1, Math.round(1 + rngMax * 2)];
        }
      } else if (slot === "shield") {
        const sub = item.offhandSubtype || "shield";
        if (sub === "quiver") {
          base.atk = Math.round(6 * scale);
          base.crit = rar.key === "common"
            ? [1, 1]
            : [Math.min(6, Math.round(1.5 + critRarBonus)), Math.min(6, Math.round(1.5 + rngMax * 2.2 + critRarBonus))];
          base.movePct = Math.round(4 + 2.2 * rar.mult);
        } else if (sub === "focus") {
          base.spell = Math.round(10 * scale);
          base.cdrPct = Math.min(16, Math.round(3 + 2.8 * rar.mult));
          base.hp = Math.round(12 * scale * endgameVit);
        } else {
          base.hp = Math.round(24 * scale * endgameVit);
          base.armor = computeScaledArmorRating("shield", sub, itemLevel, rar.mult);
        }
      } else if (slot === "helmet") {
        base.hp = Math.round(26 * scale * endgameVit);
        base.armor = computeScaledArmorRating("helmet", null, itemLevel, rar.mult);
        base.spell = Math.round(4 * scale);
        if (rar.key === "epic" || rar.key === "legendary") {
          base.crit = [Math.min(4, Math.round(1 + critRarBonus)), Math.min(4, Math.round(1 + critRarBonus + rngMax * 1.2))];
        }
      } else if (slot === "armor") {
        base.hp = Math.round(44 * scale * endgameVit);
        base.armor = computeScaledArmorRating("armor", null, itemLevel, rar.mult);
      } else if (slot === "boots") {
        base.hp = Math.round(18 * scale * endgameVit);
        base.armor = computeScaledArmorRating("boots", null, itemLevel, rar.mult);
        base.movePct = Math.min(26, Math.round(5 + 4.2 * rar.mult));
      } else if (slot === "amulet") {
        base.spell = Math.round(7 * scale);
        base.atk = Math.round(5 * scale);
        base.cdrPct = Math.min(18, Math.round(4 + 3.2 * rar.mult));
        if (rar.key !== "common") {
          base.crit = [Math.min(6, Math.round(1.5 + critRarBonus)), Math.min(6, Math.round(1.5 + rngMax * 2.0 + critRarBonus))];
        }
      } else if (slot === "ring") {
        base.atk = Math.round(4 * scale);
        base.spell = Math.round(6 * scale);
        base.crit = rar.key === "common"
          ? [1, 1]
          : [Math.min(5, Math.round(1.2 + critRarBonus)), Math.min(5, Math.round(1.2 + rngMax * 1.8 + critRarBonus))];
        if (rar.key === "epic" || rar.key === "legendary") {
          base.leech = [1, Math.round(1 + rngMax * 1.8)];
        }
      }

      const upMul = 1 + (item.upgrade || 0) * 0.14;
      const forgeMul = 1 + (item.forgeTier || 0) * 0.07;
      const statMul = upMul * forgeMul;
      const armorMul = 1 + (item.upgrade || 0) * 0.06 + (item.forgeTier || 0) * 0.07;
      const eff = getEffectiveItemStats(item);
      const result = {};

      const addScaled = (key, rawBase, minVar, spanVar, mul) => {
        if (rawBase > 0 || eff[key] > 0) {
          const rawMin = rawBase > 0 ? Math.max(1, Math.round(rawBase * minVar)) : 0;
          const rawMax = rawBase > 0 ? Math.max(1, Math.round(rawBase * (minVar + spanVar * rngMax))) : 0;
          const min = rawMin > 0 ? Math.round(rawMin * mul) : 0;
          const max = rawMax > 0 ? Math.round(rawMax * mul) : 0;
          result[key] = { min, max, current: eff[key] };
        }
      };
      const addTuple = (key, tuple) => {
        const [min, max] = tuple;
        if (max > 0 || eff[key] > 0) {
          result[key] = { min, max, current: eff[key] };
        }
      };

      addScaled("atk", base.atk, 0.90, 0.26, statMul);
      addScaled("spell", base.spell, 0.90, 0.26, statMul);
      addScaled("hp", base.hp, 0.90, 0.26, statMul);
      addScaled("armor", base.armor, 0.92, 0.20, armorMul);
      addTuple("crit", base.crit);
      addTuple("leech", base.leech);
      addScaled("movePct", base.movePct, 0.90, 0.22, 1);
      addScaled("cdrPct", base.cdrPct, 0.90, 0.22, 1);
      return result;
    }

    getForgeReforgeCost() {
      const rec = this._getForgeRecipeDef("reforge_affixes") || { emberCost: 10, goldMul: 0.22 };
      return {
        embers: rec.emberCost || 10,
        gold: Math.max(60, Math.round(this.getBaseMapGold() * (rec.goldMul || 0.22)))
      };
    }

    forgeReforgeItem(itemId) {
      if (!FEATURES.forging) return { ok: false, msg: "Kuźnia Ignisa jest wyłączona." };
      if (!this.isForgeRecipeUnlocked("reforge_affixes")) {
        return { ok: false, msg: "Odblokujesz Przekucie Afiksów po ukończeniu Mapy 3!" };
      }
      const ref = this.findItemRef(itemId);
      if (!ref) return { ok: false, msg: "Nie znaleziono wybranego przedmiotu!" };
      const it = ref.item;
      if (it.uniqueId) return { ok: false, msg: "Unikatów Bossów nie można przekuwać — ich statystyki są wykute na stałe!" };
      const cost = this.getForgeReforgeCost();
      if (this.ignisEmbers < cost.embers) return { ok: false, msg: `Potrzeba ${cost.embers} Żaru Ignisa (masz ${this.ignisEmbers})!` };
      if (this.gold < cost.gold) return { ok: false, msg: `Potrzeba ${cost.gold} Złota!` };

      this.ignisEmbers -= cost.embers;
      this.gold -= cost.gold;

      const fresh = generateItem(this.tier, it.slot, false, false, this.rng, {
        itemLevel: Math.max(1, it.itemLevel || 1),
        forcedRarityKey: it.rarityKey || "rare",
        forcedWeaponClass: it.weaponClass || undefined,
        forcedOffhandSubtype: it.offhandSubtype || (it.slot === "shield" ? "shield" : undefined),
        forceEmpowered: false
      });
      const rollVar = () => 0.90 + this.rng() * 0.26; // 0.90x .. 1.16x real crafting variance!
      it.atk = fresh.atk ? Math.max(1, Math.round(fresh.atk * rollVar())) : 0;
      it.spell = fresh.spell ? Math.max(1, Math.round(fresh.spell * rollVar())) : 0;
      it.hp = fresh.hp ? Math.max(1, Math.round(fresh.hp * rollVar())) : 0;
      it.armor = fresh.armor ? Math.max(1, Math.round(fresh.armor * (0.92 + this.rng() * 0.20))) : 0;
      it.crit = fresh.crit || 0;
      it.leech = fresh.leech || 0;
      it.movePct = fresh.movePct ? Math.max(1, Math.round(fresh.movePct * (0.90 + this.rng() * 0.22))) : 0;
      it.cdrPct = fresh.cdrPct ? Math.max(1, Math.round(fresh.cdrPct * (0.90 + this.rng() * 0.22))) : 0;
      it._v095ArmorRating = true;

      this.playSound("forge_reforge");
      this.save();
      this.emit("forge_craft", { recipeId: "reforge_affixes", item: it });
      this.emit("state_changed");
      return { ok: true, item: it, msg: `Przekuto statystyki przedmiotu ${it.name}!` };
    }

    getForgeUpgradeRarityCost(item) {
      if (!item) return null;
      const rec = this._getForgeRecipeDef("upgrade_rarity") || { emberCostsByRarity: { common: 18, rare: 42 }, goldMul: 0.45 };
      const nextMap = { common: "rare", rare: "epic" };
      const nextKey = nextMap[item.rarityKey];
      if (!nextKey || item.uniqueId) return { blocked: true, nextKey: null, embers: 0, gold: 0 };
      const embers = (rec.emberCostsByRarity && rec.emberCostsByRarity[item.rarityKey]) || (item.rarityKey === "common" ? 18 : 42);
      const gold = Math.max(120, Math.round(this.getBaseMapGold() * (rec.goldMul || 0.45) * (item.rarityKey === "rare" ? 1.5 : 1.0)));
      return { blocked: false, nextKey, embers, gold };
    }

    forgeUpgradeRarity(itemId) {
      if (!FEATURES.forging) return { ok: false, msg: "Kuźnia Ignisa jest wyłączona." };
      if (!this.isForgeRecipeUnlocked("upgrade_rarity")) {
        return { ok: false, msg: "Odblokujesz Awans Rzadkości po ukończeniu Mapy 5!" };
      }
      const ref = this.findItemRef(itemId);
      if (!ref) return { ok: false, msg: "Nie znaleziono wybranego przedmiotu!" };
      const it = ref.item;
      const cost = this.getForgeUpgradeRarityCost(it);
      if (cost.blocked) {
        return { ok: false, msg: "Awans Rzadkości działa tylko do Epickiego (Legendarki i Unikaty pozostają łupem z walki)!" };
      }
      if (this.ignisEmbers < cost.embers) return { ok: false, msg: `Potrzeba ${cost.embers} Żaru Ignisa (masz ${this.ignisEmbers})!` };
      if (this.gold < cost.gold) return { ok: false, msg: `Potrzeba ${cost.gold} Złota!` };

      this.ignisEmbers -= cost.embers;
      this.gold -= cost.gold;

      const rarObj = RARITIES.find((r) => r.key === cost.nextKey) || RARITIES[2];
      const fresh = generateItem(this.tier, it.slot, false, false, this.rng, {
        itemLevel: Math.max(1, it.itemLevel || 1),
        forcedRarityKey: cost.nextKey,
        forcedWeaponClass: it.weaponClass || undefined,
        forcedOffhandSubtype: it.offhandSubtype || undefined,
        forceEmpowered: false
      });

      it.rarity = rarObj.id;
      it.rarityKey = rarObj.key;
      it.color = rarObj.color;
      it.atk = Math.max(it.atk || 0, fresh.atk || 0);
      it.spell = Math.max(it.spell || 0, fresh.spell || 0);
      it.hp = Math.max(it.hp || 0, fresh.hp || 0);
      it.armor = Math.max(it.armor || 0, fresh.armor || 0);
      it.crit = Math.max(it.crit || 0, fresh.crit || 0);
      it.leech = Math.max(it.leech || 0, fresh.leech || 0);
      it.movePct = Math.max(it.movePct || 0, fresh.movePct || 0);
      it.cdrPct = Math.max(it.cdrPct || 0, fresh.cdrPct || 0);
      it.price = Math.max(it.price || 45, Math.round(fresh.price * (it.isEmpowered ? 1.55 : 1.0)));
      it._v095ArmorRating = true;

      this.playSound("forge_temper");
      this.save();
      this.emit("forge_craft", { recipeId: "upgrade_rarity", item: it, newRarity: rarObj.key });
      this.emit("state_changed");
      return { ok: true, item: it, msg: `Awansowano ${it.name} do rangi ${rarObj.id}!` };
    }

    getForgeEmpowerCost() {
      const rec = this._getForgeRecipeDef("empower_item") || { emberCost: 140, essenceCost: 40, goldMul: 2.8 };
      return {
        embers: rec.emberCost || 140,
        essence: rec.essenceCost || 40,
        gold: Math.max(400, Math.round(this.getBaseMapGold() * (rec.goldMul || 2.8)))
      };
    }

    forgeEmpowerItem(itemId) {
      if (!FEATURES.forging) return { ok: false, msg: "Kuźnia Ignisa jest wyłączona." };
      if (!this.isForgeRecipeUnlocked("empower_item")) {
        return { ok: false, msg: "Odblokujesz Nasycenie Poświatą po ukończeniu Mapy 8!" };
      }
      const ref = this.findItemRef(itemId);
      if (!ref) return { ok: false, msg: "Nie znaleziono wybranego przedmiotu!" };
      const it = ref.item;
      if (it.uniqueId) return { ok: false, msg: "Unikat Bossa ma już własną legendarną moc!" };
      if (it.isEmpowered) return { ok: false, msg: "Ten przedmiot posiada już ✦ Poświatę!" };
      if (it.rarityKey !== "rare" && it.rarityKey !== "epic") {
        return { ok: false, msg: "Nasycić Poświatą można wyłącznie Rzadki lub Epicki przedmiot!" };
      }
      const cost = this.getForgeEmpowerCost();
      if (this.ignisEmbers < cost.embers) return { ok: false, msg: `Potrzeba ${cost.embers} Żaru Ignisa (masz ${this.ignisEmbers})!` };
      if (this.runeEssence < cost.essence) return { ok: false, msg: `Potrzeba ${cost.essence} Esencji Runicznej (masz ${this.runeEssence})!` };
      if (this.gold < cost.gold) return { ok: false, msg: `Potrzeba ${cost.gold} Złota!` };

      this.ignisEmbers -= cost.embers;
      this.runeEssence -= cost.essence;
      this.gold -= cost.gold;

      it.isEmpowered = true;
      it.maxForgeTier = 5;
      it.powerRerolls = it.powerRerolls || 0;
      if (ContentCatalog && typeof ContentCatalog.rollItemPower === "function") {
        it.power = ContentCatalog.rollItemPower(it.slot, it.rarityKey, this.rng);
      }
      const traitSlot = (it.slot === "amulet" || it.slot === "boots" || it.slot === "helmet") ? "ring" : it.slot;
      if ((it.slot === "weapon" || it.slot === "ring" || it.slot === "amulet" || it.slot === "boots")
        && ContentCatalog && typeof ContentCatalog.getTraitsForItem === "function") {
        const candidates = ContentCatalog.getTraitsForItem(traitSlot, it.weaponClass, it.rarityKey);
        if (candidates.length > 0) {
          const t = pick(candidates, this.rng);
          it.trait = {
            id: t.id, name: t.name, shortDesc: t.shortDesc, desc: t.desc,
            color: t.color, svgIcon: t.svgIcon, statusId: t.statusId, effect: t.effect
          };
        }
      }
      it.price = Math.round((it.price || 100) * 1.55);

      this.playSound("forge_empower");
      this.save();
      this.emit("forge_craft", { recipeId: "empower_item", item: it });
      this.emit("state_changed");
      return { ok: true, item: it, msg: `✦ Nasycono ${it.name} Poświatą! Limit Hartowania wzrósł do +5!` };
    }

    getForgeRerollPowerCost(item) {
      if (!item) return null;
      const rec = this._getForgeRecipeDef("reroll_power") || {
        emberCosts: [65, 120], essenceCosts: [25, 45], goldMuls: [1.6, 2.6], maxRerollsPerItem: 2
      };
      const maxR = rec.maxRerollsPerItem || 2;
      const used = item.powerRerolls || 0;
      if (!item.isEmpowered || item.uniqueId) return { blocked: true, reason: "not_empowered", used, maxR, embers: 0, essence: 0, gold: 0 };
      if (used >= maxR) return { blocked: true, reason: "maxed", used, maxR, embers: 0, essence: 0, gold: 0 };
      const embers = (rec.emberCosts && rec.emberCosts[used]) || 65;
      const essence = (rec.essenceCosts && rec.essenceCosts[used]) || 25;
      const gMul = (rec.goldMuls && rec.goldMuls[used]) || 1.6;
      const gold = Math.max(300, Math.round(this.getBaseMapGold() * gMul));
      return { blocked: false, used, maxR, embers, essence, gold };
    }

    forgeRerollPower(itemId) {
      if (!FEATURES.forging) return { ok: false, msg: "Kuźnia Ignisa jest wyłączona." };
      if (!this.isForgeRecipeUnlocked("reroll_power")) {
        return { ok: false, msg: "Odblokujesz Przekucie Mocy Reliktu po ukończeniu Mapy 12!" };
      }
      const ref = this.findItemRef(itemId);
      if (!ref) return { ok: false, msg: "Nie znaleziono wybranego przedmiotu!" };
      const it = ref.item;
      const cost = this.getForgeRerollPowerCost(it);
      if (cost.blocked) {
        if (cost.reason === "maxed") {
          return { ok: false, msg: `Ten przedmiot jest Zahartowany na Stałe (limit ${cost.maxR}/${cost.maxR} przekuć Mocy)!` };
        }
        return { ok: false, msg: "Przekuć Moc można wyłącznie na Przedmiocie z ✦ Poświatą (nie na Unikacie)!" };
      }
      if (this.ignisEmbers < cost.embers) return { ok: false, msg: `Potrzeba ${cost.embers} Żaru Ignisa (masz ${this.ignisEmbers})!` };
      if (this.runeEssence < cost.essence) return { ok: false, msg: `Potrzeba ${cost.essence} Esencji Runicznej (masz ${this.runeEssence})!` };
      if (this.gold < cost.gold) return { ok: false, msg: `Potrzeba ${cost.gold} Złota!` };

      this.ignisEmbers -= cost.embers;
      this.runeEssence -= cost.essence;
      this.gold -= cost.gold;

      const prevPowerId = it.power?.id || null;
      if (ContentCatalog && typeof ContentCatalog.rollItemPower === "function") {
        let nextPow = null;
        for (let attempt = 0; attempt < 12; attempt++) {
          const cand = ContentCatalog.rollItemPower(it.slot, it.rarityKey || "epic", this.rng);
          if (cand && cand.id !== prevPowerId) { nextPow = cand; break; }
          if (!nextPow) nextPow = cand;
        }
        if (nextPow) it.power = nextPow;
      }
      const traitSlot = (it.slot === "amulet" || it.slot === "boots" || it.slot === "helmet") ? "ring" : it.slot;
      if (it.trait && ContentCatalog && typeof ContentCatalog.getTraitsForItem === "function") {
        const cands = ContentCatalog.getTraitsForItem(traitSlot, it.weaponClass, it.rarityKey || "epic")
          .filter((c) => c.id !== it.trait.id);
        if (cands.length > 0) {
          const t = pick(cands, this.rng);
          it.trait = {
            id: t.id, name: t.name, shortDesc: t.shortDesc, desc: t.desc,
            color: t.color, svgIcon: t.svgIcon, statusId: t.statusId, effect: t.effect
          };
        }
      }
      it.powerRerolls = cost.used + 1;

      this.playSound("forge_empower");
      this.save();
      this.emit("forge_craft", { recipeId: "reroll_power", item: it, rerollsUsed: it.powerRerolls });
      this.emit("state_changed");
      return { ok: true, item: it, powerRerolls: it.powerRerolls, msg: `Przekuto Moc Reliktu (${it.powerRerolls}/${cost.maxR})!` };
    }

    getForgeSalvageYield(item) {
      if (!item) return 0;
      const rec = this._getForgeRecipeDef("salvage_item") || { yields: { common: 2, rare: 4, epic: 7, empowered: 14, legendary: 14, unique: 18 } };
      const y = rec.yields || { common: 2, rare: 4, epic: 7, empowered: 14, legendary: 14, unique: 18 };
      let base = y[item.rarityKey] || 2;
      if (item.uniqueId || item.isUnique || item.uniqueKey) base = Math.max(base, y.unique || 18);
      else if (item.rarityKey === "legendary") base = Math.max(base, y.legendary || 14);
      if ((item.isEmpowered || item.empowered) && !item.uniqueId && !item.isUnique && !item.uniqueKey) {
        base = Math.max(base, y.empowered || 14);
      }
      const forgeRefund = Math.floor((item.forgeTier || 0) * 2);
      const ilvlBonus = Math.floor(Math.max(0, (item.itemLevel || 1) - 25) / 25);
      return base + forgeRefund + ilvlBonus;
    }

    _getForgeBulkSalvageTargets(mode) {
      const bp = Array.isArray(this.backpack) ? this.backpack : [];
      if (mode === "common_rare") {
        return bp.filter((it) => it
          && (it.rarityKey === "common" || it.rarityKey === "rare")
          && !(it.isEmpowered || it.empowered)
          && !(it.uniqueId || it.isUnique || it.uniqueKey));
      }
      if (mode === "all") {
        return bp.filter((it) => Boolean(it));
      }
      return [];
    }

    getForgeBulkSalvagePreview(mode) {
      const targets = this._getForgeBulkSalvageTargets(mode);
      let embersTotal = 0;
      for (const it of targets) embersTotal += this.getForgeSalvageYield(it);
      return { count: targets.length, embersTotal };
    }

    forgeSalvageBulk(mode) {
      if (!FEATURES.forging) return { ok: false, count: 0, embersGained: 0, msg: "Kuźnia Ignisa jest wyłączona." };
      const targets = this._getForgeBulkSalvageTargets(mode);
      if (targets.length === 0) {
        return { ok: false, count: 0, embersGained: 0, msg: "Brak pasujących przedmiotów w plecaku do przetopienia." };
      }
      let embersGained = 0;
      const targetIds = new Set();
      for (const it of targets) {
        embersGained += this.getForgeSalvageYield(it);
        if (it.id !== undefined) targetIds.add(it.id);
      }
      const targetSet = new Set(targets);
      this.backpack = (this.backpack || []).filter((it) => it && !targetSet.has(it) && !targetIds.has(it.id));
      this.ignisEmbers = (this.ignisEmbers || 0) + embersGained;
      this.playSound("forge_salvage");
      this.save();
      this.emit("forge_craft", { recipeId: "salvage_bulk", mode, count: targets.length, embersGained });
      this.emit("state_changed");
      const modeLabel = mode === "common_rare" ? "zwykłe/rzadkie" : "niezałożone";
      return {
        ok: true,
        count: targets.length,
        embersGained,
        msg: `Przetopiono ${targets.length} ${modeLabel} przedm. → +${embersGained} 🔥 Żaru Ignisa!`
      };
    }

    forgeSalvageItem(itemId) {
      if (!FEATURES.forging) return { ok: false, msg: "Kuźnia Ignisa jest wyłączona." };
      const ref = this.findItemRef(itemId);
      if (!ref) return { ok: false, msg: "Nie znaleziono wybranego przedmiotu!" };
      if (ref.location === "equipment") {
        return { ok: false, msg: "Zdejmij przedmiot z bohatera zanim wrzucisz go do Pieca Przetopowego!" };
      }
      const it = ref.item;
      const embersGained = this.getForgeSalvageYield(it);
      if (ref.location === "backpack") this.backpack.splice(ref.index, 1);
      else if (ref.location === "stash") this.stash.splice(ref.index, 1);
      this.ignisEmbers += embersGained;
      this.playSound("forge_salvage");
      this.save();
      this.emit("forge_craft", { recipeId: "salvage_item", item: it, embersGained });
      this.emit("state_changed");
      return { ok: true, embersGained, msg: `Przetopiono ${it.name} → +${embersGained} 🔥 Żaru Ignisa!` };
    }

    // --- ZAKŁADKA II: OŁTARZ KLEJNOTÓW (💎 Esencja Runiczna) ---
    getForgeGemQualityCost(gem) {
      if (!gem) return null;
      const rec = this._getForgeRecipeDef("gem_quality") || { essenceCosts: [5, 10, 18, 30], goldMul: 0.14, maxQuality: 20 };
      const maxQ = rec.maxQuality || 20;
      const curQ = clamp(gem.quality || 0, 0, 25);
      if (curQ >= maxQ) return { maxed: true, curQ, maxQ, essence: 0, gold: 0 };
      const stepIdx = clamp(Math.floor(curQ / 5), 0, (rec.essenceCosts?.length || 4) - 1);
      const essence = (rec.essenceCosts && rec.essenceCosts[stepIdx]) || 10;
      const gold = Math.max(35, Math.round(this.getBaseMapGold() * (rec.goldMul || 0.14) * (1 + stepIdx * 0.4)));
      return { maxed: false, curQ, nextQ: Math.min(maxQ, curQ + 5), maxQ, essence, gold };
    }

    forgeQualityGem(gemUid) {
      if (!FEATURES.forging) return { ok: false, msg: "Kuźnia Ignisa jest wyłączona." };
      const gem = this.getGemByUid(gemUid);
      if (!gem) return { ok: false, msg: "Nie znaleziono wybranego klejnotu!" };
      const cost = this.getForgeGemQualityCost(gem);
      if (cost.maxed) {
        return { ok: false, msg: "Ten klejnot ma już +20% Jakości (Przebudzenie do +25% odblokowuje Korona Run od Mapy 14)!" };
      }
      if (this.runeEssence < cost.essence) return { ok: false, msg: `Potrzeba ${cost.essence} Esencji Runicznej (masz ${this.runeEssence})!` };
      if (this.gold < cost.gold) return { ok: false, msg: `Potrzeba ${cost.gold} Złota!` };
      this.runeEssence -= cost.essence;
      this.gold -= cost.gold;
      gem.quality = cost.nextQ;
      this.syncSpellSlotRefs();
      this.playSound("forge_temper");
      this.save();
      this.emit("forge_craft", { recipeId: "gem_quality", gem, quality: gem.quality });
      this.emit("state_changed");
      return { ok: true, gem, quality: gem.quality, msg: `Wyszlifowano klejnot do +${gem.quality}% Jakości!` };
    }

    getForgeTransmuteGemCost(gem) {
      if (!gem) return null;
      const rec = this._getForgeRecipeDef("gem_transmute") || { essenceCostPerTier: 12, goldMul: 0.25 };
      const tier = clamp(gem.tier || 1, 1, MAX_GEM_TIER);
      return {
        essence: (rec.essenceCostPerTier || 12) * tier,
        gold: Math.max(60, Math.round(this.getBaseMapGold() * (rec.goldMul || 0.25) * tier * 0.65))
      };
    }

    forgeTransmuteGem(gemUid) {
      if (!FEATURES.forging) return { ok: false, msg: "Kuźnia Ignisa jest wyłączona." };
      if (!this.isForgeRecipeUnlocked("gem_transmute")) {
        return { ok: false, msg: "Odblokujesz Transmutację Klejnotu po ukończeniu Mapy 3!" };
      }
      const gem = this.getGemByUid(gemUid);
      if (!gem) return { ok: false, msg: "Nie znaleziono wybranego klejnotu!" };
      const cost = this.getForgeTransmuteGemCost(gem);
      if (this.runeEssence < cost.essence) return { ok: false, msg: `Potrzeba ${cost.essence} Esencji Runicznej (masz ${this.runeEssence})!` };
      if (this.gold < cost.gold) return { ok: false, msg: `Potrzeba ${cost.gold} Złota!` };

      const isSkill = gem.kind === "skill";
      const pool = isSkill
        ? Object.keys(SPELLS).filter((id) => id !== gem.gemId)
        : Object.keys(RUNES).filter((id) => id !== gem.gemId);
      if (pool.length === 0) return { ok: false, msg: "Brak alternatywnych klejnotów do transmutacji!" };

      this.runeEssence -= cost.essence;
      this.gold -= cost.gold;
      const newId = pick(pool, this.rng);
      gem.gemId = newId;
      if (!isSkill && RUNES[newId]) gem.kind = RUNES[newId].slot;
      this.syncSpellSlotRefs();
      const newDef = isSkill ? SPELLS[newId] : RUNES[newId];
      this.playSound("forge_reforge");
      this.save();
      this.emit("forge_craft", { recipeId: "gem_transmute", gem, newGemId: newId });
      this.emit("state_changed");
      return { ok: true, gem, msg: `Transmutowano klejnot → ${newDef?.name || newId} [T${gem.tier}]!` };
    }

    getForgeUpgradeGemTierCost(gem) {
      if (!gem) return null;
      const curT = clamp(gem.tier || 1, 1, MAX_GEM_TIER);
      if (curT >= MAX_GEM_TIER) return { maxed: true, curT, nextT: curT, requiresCrown: false, essence: 0, embers: 0, gold: 0 };
      if (curT === 4) {
        const crown = this._getForgeRecipeDef("gem_crown") || { t5EssenceCost: 160, t5EmberCost: 40, goldMul: 1.8 };
        return {
          maxed: false,
          curT,
          nextT: 5,
          requiresCrown: true,
          essence: crown.t5EssenceCost || 160,
          embers: crown.t5EmberCost || 40,
          gold: Math.max(400, Math.round(this.getBaseMapGold() * (crown.goldMul || 1.8)))
        };
      }
      const rec = this._getForgeRecipeDef("gem_resonance") || { essenceCostsByTier: { 1: 24, 2: 52, 3: 95 }, goldMul: 0.55 };
      const essence = (rec.essenceCostsByTier && rec.essenceCostsByTier[curT]) || (24 * curT);
      const gold = Math.max(120, Math.round(this.getBaseMapGold() * (rec.goldMul || 0.55) * curT));
      return { maxed: false, curT, nextT: curT + 1, requiresCrown: false, essence, embers: 0, gold };
    }

    forgeUpgradeGemTier(gemUid) {
      if (!FEATURES.forging) return { ok: false, msg: "Kuźnia Ignisa jest wyłączona." };
      const gem = this.getGemByUid(gemUid);
      if (!gem) return { ok: false, msg: "Nie znaleziono wybranego klejnotu!" };
      const cost = this.getForgeUpgradeGemTierCost(gem);
      if (cost.maxed) return { ok: false, msg: `Ten klejnot ma już maksymalny Tier [T${MAX_GEM_TIER}]!` };
      if (cost.requiresCrown) {
        if (!this.isForgeRecipeUnlocked("gem_crown")) {
          return { ok: false, msg: "Kucie finałowego T4 → T5 odblokuje Korona Run po ukończeniu Mapy 14!" };
        }
      } else if (!this.isForgeRecipeUnlocked("gem_resonance")) {
        return { ok: false, msg: "Odblokujesz Rezonans Tieru (T1 → T4) po ukończeniu Mapy 6!" };
      }
      if (this.runeEssence < cost.essence) return { ok: false, msg: `Potrzeba ${cost.essence} Esencji Runicznej (masz ${this.runeEssence})!` };
      if (cost.embers > 0 && this.ignisEmbers < cost.embers) return { ok: false, msg: `Potrzeba ${cost.embers} Żaru Ignisa (masz ${this.ignisEmbers})!` };
      if (this.gold < cost.gold) return { ok: false, msg: `Potrzeba ${cost.gold} Złota!` };

      this.runeEssence -= cost.essence;
      this.ignisEmbers -= cost.embers;
      this.gold -= cost.gold;
      gem.tier = cost.nextT;
      this.syncSpellSlotRefs();
      this.playSound("forge_empower");
      this.save();
      this.emit("forge_craft", { recipeId: cost.requiresCrown ? "gem_crown" : "gem_resonance", gem, newTier: gem.tier });
      this.emit("state_changed");
      return { ok: true, gem, tier: gem.tier, msg: `Rezonans udany! Klejnot awansował do [T${gem.tier}]!` };
    }

    getForgeTargetedGemCategories() {
      const rec = this._getForgeRecipeDef("gem_craft_targeted") || { essenceCostSupport: 40, essenceCostSkill: 65, goldMul: 0.65 };
      const gold = Math.max(180, Math.round(this.getBaseMapGold() * (rec.goldMul || 0.65)));
      return [
        { id: "skill_fire", label: "Zaklęcie: Ogień", kind: "skill", elements: ["fire"], essence: rec.essenceCostSkill || 65, gold, color: "#fb923c" },
        { id: "skill_cold_utility", label: "Zaklęcie: Mróz i Ochrona", kind: "skill", elements: ["cold", "utility"], essence: rec.essenceCostSkill || 65, gold, color: "#38bdf8" },
        { id: "skill_lightning", label: "Zaklęcie: Błyskawice", kind: "skill", elements: ["lightning"], essence: rec.essenceCostSkill || 65, gold, color: "#fde047" },
        { id: "skill_blood_shadow", label: "Zaklęcie: Krew, Jad i Tajemna", kind: "skill", elements: ["blood", "poison", "arcane", "physical"], essence: rec.essenceCostSkill || 65, gold, color: "#f43f5e" },
        { id: "support_trigger", label: "Wsparcie: Rytm", kind: "support", slot: "trigger", essence: rec.essenceCostSupport || 40, gold, color: "#2dd4bf" },
        { id: "support_delivery", label: "Wsparcie: Forma", kind: "support", slot: "delivery", essence: rec.essenceCostSupport || 40, gold, color: "#a78bfa" },
        { id: "support_effect", label: "Wsparcie: Efekt", kind: "support", slot: "effect", essence: rec.essenceCostSupport || 40, gold, color: "#fbbf24" }
      ];
    }

    forgeCraftTargetedGem(categoryId) {
      if (!FEATURES.forging) return { ok: false, msg: "Kuźnia Ignisa jest wyłączona." };
      if (!this.isForgeRecipeUnlocked("gem_craft_targeted")) {
        return { ok: false, msg: "Odblokujesz Wykucie Klejnotu po ukończeniu Mapy 10!" };
      }
      const cat = this.getForgeTargetedGemCategories().find((c) => c.id === categoryId);
      if (!cat) return { ok: false, msg: "Nieznana kategoria klejnotu!" };
      if (this.runeEssence < cat.essence) return { ok: false, msg: `Potrzeba ${cat.essence} Esencji Runicznej (masz ${this.runeEssence})!` };
      if (this.gold < cat.gold) return { ok: false, msg: `Potrzeba ${cat.gold} Złota!` };

      let pool = [];
      if (cat.kind === "skill") {
        pool = Object.keys(SPELLS).filter((id) => cat.elements.includes(SPELLS[id].element));
      } else {
        pool = Object.keys(RUNES).filter((id) => RUNES[id].slot === cat.slot);
      }
      if (pool.length === 0) return { ok: false, msg: "Brak klejnotów w tej kategorii!" };

      this.runeEssence -= cat.essence;
      this.gold -= cat.gold;

      const unowned = pool.filter((id) => !this.gemStash.some((g) => g.gemId === id));
      const pickedId = (unowned.length > 0 && this.rng() < 0.70) ? pick(unowned, this.rng) : pick(pool, this.rng);
      const granted = this.grantGem(cat.kind === "skill" ? "skill" : RUNES[pickedId].slot, pickedId, false, 1);
      const def = cat.kind === "skill" ? SPELLS[pickedId] : RUNES[pickedId];
      this.playSound("forge_empower");
      this.save();
      this.emit("forge_craft", { recipeId: "gem_craft_targeted", categoryId, gemUid: granted?.uid, gemId: pickedId });
      this.emit("state_changed");
      return { ok: true, gemUid: granted?.uid, gemId: pickedId, msg: `Wykuto nowy klejnot: ${def?.name || pickedId} [T1]!` };
    }

    getForgeAwakenGemCost(gem) {
      if (!gem) return null;
      const rec = this._getForgeRecipeDef("gem_crown") || { awakenEssenceCost: 120, awakenQuality: 25, goldMul: 1.8 };
      const gold = Math.max(350, Math.round(this.getBaseMapGold() * (rec.goldMul || 1.8)));
      return {
        alreadyAwakened: Boolean(gem.awakened),
        needsQuality20: (gem.quality || 0) < 20,
        essence: rec.awakenEssenceCost || 120,
        targetQuality: rec.awakenQuality || 25,
        gold
      };
    }

    forgeAwakenGem(gemUid) {
      if (!FEATURES.forging) return { ok: false, msg: "Kuźnia Ignisa jest wyłączona." };
      if (!this.isForgeRecipeUnlocked("gem_crown")) {
        return { ok: false, msg: "Odblokujesz Koronę Run (Przebudzenie +25%) po ukończeniu Mapy 14!" };
      }
      const gem = this.getGemByUid(gemUid);
      if (!gem) return { ok: false, msg: "Nie znaleziono wybranego klejnotu!" };
      const cost = this.getForgeAwakenGemCost(gem);
      if (cost.alreadyAwakened) return { ok: false, msg: "Ten klejnot jest już ✦ PRZEBUDZONY (+25% Jakości)!" };
      if (cost.needsQuality20) return { ok: false, msg: "Najpierw wyszlifuj klejnot do +20% Jakości!" };
      if (gem.equippedChain !== null && gem.equippedChain !== undefined) {
        const slot = this.spellSlots[gem.equippedChain];
        if (slot) {
          const otherUids = [slot.skillUid, ...(slot.supportUids || [])].filter((u) => u && u !== gem.uid);
          if (otherUids.some((u) => this.getGemByUid(u)?.awakened)) {
            return { ok: false, msg: "W tym łańcuchu jest już 1 Przebudzony Klejnot — limit 1 na łańcuch!" };
          }
        }
      }
      if (this.runeEssence < cost.essence) return { ok: false, msg: `Potrzeba ${cost.essence} Esencji Runicznej (masz ${this.runeEssence})!` };
      if (this.gold < cost.gold) return { ok: false, msg: `Potrzeba ${cost.gold} Złota!` };

      this.runeEssence -= cost.essence;
      this.gold -= cost.gold;
      gem.awakened = true;
      gem.quality = cost.targetQuality;
      this.syncSpellSlotRefs();
      this.playSound("forge_empower");
      this.save();
      this.emit("forge_craft", { recipeId: "gem_crown", gem, awakened: true });
      this.emit("state_changed");
      return { ok: true, gem, msg: `✦ PRZEBUDZONO KLEJNOT do +${gem.quality}% Jakości!` };
    }

    getForgeCrushGemYield(gem) {
      if (!gem) return 0;
      const rec = this._getForgeRecipeDef("gem_crush") || { yieldPerTier: 5 };
      return (rec.yieldPerTier || 5) * clamp(gem.tier || 1, 1, MAX_GEM_TIER) + Math.floor((gem.quality || 0) / 5);
    }

    forgeCrushGem(gemUid) {
      if (!FEATURES.forging) return { ok: false, msg: "Kuźnia Ignisa jest wyłączona." };
      const gem = this.getGemByUid(gemUid);
      if (!gem) return { ok: false, msg: "Nie znaleziono wybranego klejnotu!" };
      if (gem.equippedChain !== null && gem.equippedChain !== undefined) {
        return { ok: false, msg: "Wyjmij klejnot z łańcucha zaklęć zanim wrzucisz go do Moździerza!" };
      }
      const idx = this.gemStash.indexOf(gem);
      if (idx === -1) return { ok: false, msg: "Nie znaleziono klejnotu w skrytce!" };
      const essenceGained = this.getForgeCrushGemYield(gem);
      const def = gem.kind === "skill" ? SPELLS[gem.gemId] : RUNES[gem.gemId];
      this.gemStash.splice(idx, 1);
      this.runeEssence += essenceGained;
      this.syncSpellSlotRefs();
      this.playSound("forge_salvage");
      this.save();
      this.emit("forge_craft", { recipeId: "gem_crush", gemId: gem.gemId, essenceGained });
      this.emit("state_changed");
      return { ok: true, essenceGained, msg: `Rozkruszono ${def?.name || gem.gemId} → +${essenceGained} 💎 Esencji Runicznej!` };
    }

    handleBossDefeated(boss) {
      this.bossDefeated = true;
      this.bossActive = false;
      this.waveDone = true;
      this.spawnRifts = [];
      const firstClear = !this.clearedTiers[this.tier];
      if (boss.bossData && boss.bossData.id) {
        this.bossTrophies[boss.bossData.id] = (this.bossTrophies[boss.bossData.id] || 0) + 1;
      }
      this.trackContractProgress("boss_kills", 1);
      this.setHeroAnim("cheer", 1.2);
      this.triggerShake(0.45, 9);
      this.playSound("death_boom");
      this.playSound("coins");
      this.spawnVfxSprite("meteor_drop", boss.x, boss.y - 44, { radius: 220, life: 0.72 });
      this.spawnVfxSprite("corpse_boom", boss.x, boss.y - 36, { radius: 190, life: 0.60 });
      this.spawnVfxSprite("lightning_burst", boss.x, boss.y - 54, { radius: 205, life: 0.54 });

      const bx = clamp(boss.x, 260, WORLD_W - 220);
      const by = clamp(boss.y, FLOOR_MIN_Y + 30, FLOOR_MAX_Y - 30);
      const totals = this.getMapTotals();
      const bossMLvl = this.getMapMonsterLevel(this.tier, this.difficulty);
      // v0.6.0 Boss Drops: 1 guaranteed Boss item (>= Rare) + rare chance for Signature Boss Unique OR 30% bonus drop!
      this.spawnItemDrop(bx, by, true, true);
      const diffUniqueChance = this.difficulty === "nightmare" ? 0.065 : this.difficulty === "hard" ? 0.045 : 0.03;
      const uniqueChance = clamp(diffUniqueChance + Math.max(0, this.tier - 1) * 0.005 + (totals.rarityBonus || 0) * 0.001, 0.03, 0.11);
      const uniqueDrop = (boss.bossData && this.rng() < uniqueChance) ? generateBossUniqueItem(boss.bossData.id, this.tier, this.rng, this.difficulty) : null;
      if (uniqueDrop) {
        this.spawnItemDrop(bx - 65, by + 18, true, true, 0, uniqueDrop);
      } else if (this.tryDropWorldUnique(bx - 65, by + 18, 0.14)) {
        // v0.9.1 World Unique (Kastety THC, Klinga Tadka, ...) dropped from the Boss!
      } else if (this.rng() < 0.30) {
        this.spawnItemDrop(bx - 65, by + 18, true, false, 0, null, false, true);
      }
      // v0.7.0 Boss Gems: Milestone first-clears [1, 3, 5, 10, 15, 20] + repeat chance scaled by mLvl curve & Atlas Seals!
      const GEM_MILESTONE_TIERS = new Set([1, 3, 5, 10, 15, 20]);
      const bossGemMul = getGemDropMLvlMul(bossMLvl);
      if ((firstClear && GEM_MILESTONE_TIERS.has(this.tier)) || this.rng() < 0.14 * (totals.gemBonus || 1) * bossGemMul) {
        this.spawnRuneDrop(bx + 55, by - 14);
      }
      if (firstClear && [5, 10, 15, 20, 25].includes(this.tier)) {
        const seals = this.getAtlasSealsCount() + 1;
        this.addFloatingText(bx, by - 64, `🏅 PIECZĘĆ ATLASU (${seals}/5): +5% Klejnoty, +4% Nasycone!`, "#fbbf24", 20, 2.4);
        this.emit("atlas_seal_unlocked", { tier: this.tier, seals });
      }
      // Map Mod: Gem Seal (+1 guaranteed extra Gem on Boss defeat!)
      for (let g = 0; g < (totals.guaranteedBossExtraGems || 0); g++) {
        this.spawnRuneDrop(bx + 85 + g * 25, by + 8);
      }
      const bossGoldMult = 1 + Math.min(0.85, ((totals.lootBonus || 0) + (totals.goldBonus || 0)) / 100 * 0.55);
      this.spawnGoldDrop(bx, by + 26, Math.round(88 * (1 + (bossMLvl - 1) * 0.085) * bossGoldMult));
      // Guaranteed Boss Forge Currencies (v0.9.5 Uncapped Endgame mLvl + Difficulty + Juice scaling!)
      const { s: bossCurScale, diffCurMul, juiceCurMul } = this._getForgeCurrencyMultipliers(bossMLvl);
      const emberBonusMul = totals.emberBonusMul || 1.0;
      const essenceBonusMul = totals.essenceBonusMul || 1.0;
      const bossEmbers = Math.max(2, Math.round(4.5 * bossCurScale * diffCurMul * juiceCurMul * emberBonusMul));
      const bossEssence = Math.max(2, Math.round(3.8 * bossCurScale * diffCurMul * juiceCurMul * essenceBonusMul));
      this.spawnEmberDrop(bx - 38, by + 28, bossEmbers);
      this.spawnEssenceDrop(bx + 38, by + 28, bossEssence);
      // Announce newly unlocked Kuźnia Ignisa recipes on first clear of milestone tiers!
      if (firstClear && ContentCatalog?.IGNIS_FORGE_RECIPES) {
        const allRec = [
          ...(ContentCatalog.IGNIS_FORGE_RECIPES.equipment || []),
          ...(ContentCatalog.IGNIS_FORGE_RECIPES.gems || [])
        ];
        const unlockedNow = allRec.filter((r) => r.unlockTier === this.tier);
        if (unlockedNow.length > 0) {
          const names = unlockedNow.map((r) => r.name).join(" & ");
          this.addFloatingText(bx, by - 96, `🔨 KUŹNIA IGNISA ODBLOKOWANA: ${names}!`, "#fb923c", 21, 2.8);
          this.emit("forge_recipe_unlocked", { tier: this.tier, recipes: unlockedNow });
        }
      }

      // Two-Stage Post-Boss Flow: Check remaining alive mobs before spawning Exit Portal (NO auto-victory, NO loot vacuum!)
      const rem = this.enemies.filter((e) => e && e.hp > 0).length;
      if (rem > 0) {
        this.arenaClearPhase = "cleanup";
        this.emit("arena_cleanup_started", { remaining: rem });
        const bp = this.getBannerPos();
        this.addFloatingText(bp.x, bp.y, `⚔️ Boss pokonany! Wybij pozostałych wrogów (${rem}), aby otworzyć Portal Wyjścia!`, "#fef08a", 24, 3.0);
      } else {
        this.spawnExitPortal();
      }
      this.save();
    }

    spawnExitPortal() {
      if (this.exitPortal) return this.exitPortal;
      this.arenaClearPhase = "portal_ready";
      const rawX = ARENA_BOX.minX + (ARENA_BOX.maxX - ARENA_BOX.minX) * 0.5;
      const rawY = ARENA_BOX.minY + 135;
      const safePos = this.resolveObstacleCollision(rawX, rawY, 48, { ignoreCages: true });
      this.exitPortal = {
        x: safePos.x,
        y: safePos.y,
        radius: 74,
        pulse: 0,
        openAnim: 0,
        promptCooldown: 0,
        wasInside: false
      };
      this.playSound("portal_open");
      this.spawnBurst(safePos.x, safePos.y - 34, "#38bdf8", 24);
      this.spawnBurst(safePos.x, safePos.y - 34, "#facc15", 16);
      this.particles.push({ kind: "ring", x: safePos.x, y: safePos.y - 12, radius: 18, maxRadius: 155, color: "#67e8f9", life: 0.55, maxLife: 0.55 });
      const bp = this.getBannerPos();
      this.addFloatingText(bp.x, bp.y, "✦ PORTAL WYJŚCIA OTWARTY U GÓRY ARENY!", "#67e8f9", 26, 3.0);
      this.emit("exit_portal_opened", this.exitPortal);
      this.emit("state_changed");
      return this.exitPortal;
    }

    isNearExitPortal(maxDist = 130) {
      return Boolean(this.exitPortal && dist(this.hero.x, this.hero.y, this.exitPortal.x, this.exitPortal.y) <= maxDist);
    }

    getUncollectedValuableLootSummary() {
      let rarePlusGear = 0;
      let gems = 0;
      let forgeCurrency = 0;
      let goldCount = 0;
      for (const d of (this.lootDrops || [])) {
        if (!d) continue;
        if (d.kind === "gold") {
          goldCount++;
        } else if (d.kind === "ember" || d.kind === "essence") {
          forgeCurrency++;
        } else if (d.kind === "rune" || d.kind === "gem" || d.isGem || d.isRune) {
          gems++;
        } else if (d.kind === "item") {
          const rk = d.item?.rarityKey || d.rarityKey || "common";
          if (rk !== "common" || d.item?.isUnique) {
            rarePlusGear++;
          }
        }
      }
      return {
        rarePlusGear,
        gems,
        forgeCurrency,
        goldCount,
        total: rarePlusGear + gems + forgeCurrency
      };
    }

    triggerExitPortalPrompt() {
      if (!this.exitPortal || this.state !== "running") return false;
      const summary = this.getUncollectedValuableLootSummary();
      this.state = "paused";
      if (typeof this.onExitPortalPrompt === "function") {
        this.onExitPortalPrompt(summary);
      }
      this.emit("exit_portal_prompt", summary);
      this.emit("state_changed");
      return true;
    }

    cancelExitPortal() {
      if (this.exitPortal) {
        this.exitPortal.promptCooldown = 2.5;
        this.exitPortal.wasInside = true;
      }
      if (this.state === "paused") this.state = "running";
      this.emit("exit_portal_cancelled");
      this.emit("state_changed");
      return true;
    }

    confirmExitPortal() {
      if (!this.bossDefeated) return false;
      this.playSound("portal_enter");
      return this.completeMapVictory();
    }

    completeMapVictory() {
      if (this.state === "map_complete") return false;
      this.bossDefeated = true;
      this.bossActive = false;
      this.waveDone = true;
      this.clearedTiers[this.tier] = true;
      this.highestTier = Math.max(this.highestTier, this.tier + 1);
      // Track flawless modded map contract (NEVER vacuum uncollected ground loot!)
      this.trackContractProgress("map_clear_modded_flawless", 1, {
        modCount: (this.mapMods || []).length,
        portalsLost: this.portalsLostThisMap || 0
      });
      this.state = "map_complete";
      this.save();
      this.emit("map_complete", {
        tier: this.tier,
        kills: this.mapKills,
        time: this.mapTime,
        bestDps: this.bestDps,
        peakDps: this.mapPeakDps,
        damageLog: this.getDamageBreakdown(),
        lootStats: { ...this.mapLootStats },
        eventsCompleted: this.mapEventsCompleted || 0
      });
      return true;
    }

    getEnemyPursuitSpeedMult(e, distToHero) {
      const d = Number.isFinite(distToHero) ? distToHero : (e ? dist(this.hero.x, this.hero.y, e.x, e.y) : 0);
      if (d <= 240) return 1.0;
      return 1 + clamp((d - 240) / 360, 0, 1) * 0.55;
    }

    getEnemySeparationMass(e) {
      if (!e) return 1.0;
      if (Number.isFinite(e.mass)) return e.mass;
      if (e.rarity === "boss") return 6;
      if (e.role === "commander" || e.rarity === "rare" || e.role === "bruiser") return 2.5;
      return 1.0;
    }

    assignEnemyEncirclementSlots() {
      const innerMobs = [];
      const midMobs = [];
      const outerMobs = [];
      for (const e of this.enemies) {
        if (!e || e.hp <= 0 || e.isDummy || e.isTreasureGoblin) continue;
        if (e.rarity === "boss" || e.role === "commander" || (e.role === "charger" && (e.chargeCd || 0) > 0 && (e.chargeTimer || 0) <= 0 && (e.chargeTelegraph || 0) <= 0)) {
          midMobs.push(e);
        } else if (["ranged", "caster", "heavy_ranged", "buffer", "totem_summoner", "cage_architect"].includes(e.role)) {
          outerMobs.push(e);
        } else {
          innerMobs.push(e);
        }
      }

      const hx = this.hero.x;
      const hy = this.hero.y;
      const heroMoving = Math.hypot(this.hero.vx || 0, this.hero.vy || 0) > 15;
      const anchorAngle = heroMoving
        ? Math.atan2(this.hero.vy, this.hero.vx)
        : ((this.hero.facing || 1) >= 0 ? 0 : Math.PI);

      const normRelAngle = (ang, ref) => {
        let a = (ang - ref) % (Math.PI * 2);
        if (a < 0) a += Math.PI * 2;
        return a;
      };
      const placeSlot = (e, ring, ang, rad) => {
        const rawX = clamp(hx + Math.cos(ang) * rad, ARENA_BOX.minX + 20, ARENA_BOX.maxX - 20);
        const rawY = clamp(hy + Math.sin(ang) * rad, ARENA_BOX.minY + 20, ARENA_BOX.maxY - 20);
        const eRad = clamp((e.size || 110) * 0.22, 18, 36);
        const safe = this.resolveObstacleCollision(rawX, rawY, eRad, { ignoreCages: true });
        e.slotRing = ring;
        e.slotX = safe.x;
        e.slotY = safe.y;
      };

      // 1. Inner Ring (R = 92-112px, max 8 slots, slot #0 anchored ahead of hero velocity/facing)
      innerMobs.sort((a, b) => dist(a.x, a.y, hx, hy) - dist(b.x, b.y, hx, hy));
      const innerClaimers = innerMobs.slice(0, 8);
      if (innerClaimers.length > 0) {
        innerClaimers.sort((a, b) => {
          const aa = normRelAngle(Math.atan2(a.y - hy, a.x - hx), anchorAngle);
          const ab = normRelAngle(Math.atan2(b.y - hy, b.x - hx), anchorAngle);
          return aa - ab;
        });
        const n = innerClaimers.length;
        for (let k = 0; k < n; k++) {
          const ang = anchorAngle + (k / n) * Math.PI * 2;
          const r = 92 + (k % 3) * 10; // 92, 102, 112px
          placeSlot(innerClaimers[k], "inner", ang, r);
        }
      }

      // 1b. Staging Ring (R = 170px) for overflow melee mobs (> 8)
      const stagingMobs = innerMobs.slice(8);
      if (stagingMobs.length > 0) {
        const stageAnchor = anchorAngle + Math.PI / 8;
        stagingMobs.sort((a, b) => {
          const aa = normRelAngle(Math.atan2(a.y - hy, a.x - hx), stageAnchor);
          const ab = normRelAngle(Math.atan2(b.y - hy, b.x - hx), stageAnchor);
          return aa - ab;
        });
        const ns = stagingMobs.length;
        for (let k = 0; k < ns; k++) {
          const ang = stageAnchor + (k / ns) * Math.PI * 2;
          placeSlot(stagingMobs[k], "staging", ang, 170);
        }
      }

      // 2. Mid Ring (R = 180-225px): Commanders, Chargers on CD, and Bosses
      if (midMobs.length > 0) {
        const midAnchor = anchorAngle + Math.PI / 6;
        midMobs.sort((a, b) => {
          const aa = normRelAngle(Math.atan2(a.y - hy, a.x - hx), midAnchor);
          const ab = normRelAngle(Math.atan2(b.y - hy, b.x - hx), midAnchor);
          return aa - ab;
        });
        const nm = midMobs.length;
        for (let k = 0; k < nm; k++) {
          const ang = midAnchor + (k / nm) * Math.PI * 2;
          const r = 180 + (k % 3) * 22; // 180, 202, 224px
          placeSlot(midMobs[k], "mid", ang, r);
        }
      }

      // 3. Outer Firing Arc (R = 295-385px) with gentle lateral strafing
      if (outerMobs.length > 0) {
        let sumCos = 0, sumSin = 0;
        for (const e of outerMobs) {
          const a = Math.atan2(e.y - hy, e.x - hx);
          sumCos += Math.cos(a);
          sumSin += Math.sin(a);
        }
        const arcCenter = (Math.abs(sumCos) + Math.abs(sumSin) > 0.05) ? Math.atan2(sumSin, sumCos) : anchorAngle;
        outerMobs.sort((a, b) => {
          let da = Math.atan2(a.y - hy, a.x - hx) - arcCenter;
          let db = Math.atan2(b.y - hy, b.x - hx) - arcCenter;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          while (db > Math.PI) db -= Math.PI * 2;
          while (db < -Math.PI) db += Math.PI * 2;
          return da - db;
        });
        const no = outerMobs.length;
        const arcSpan = Math.min(Math.PI * 1.65, Math.max(Math.PI * 0.72, no * 0.45));
        for (let k = 0; k < no; k++) {
          const e = outerMobs[k];
          const baseAng = no > 1 ? arcCenter + ((k / (no - 1)) - 0.5) * arcSpan : arcCenter;
          const strafe = Math.sin((this.time || 0) * 1.35 + (e.id || 0) * 1.7) * 0.22;
          const r = 295 + (k % 4) * 30; // 295, 325, 355, 385px
          placeSlot(e, "outer", baseAng + strafe, r);
        }
      }
    }

    updateEnemies(dt, st) {
      this.slotAssignTimer = (this.slotAssignTimer || 0) - dt;
      if (this.slotAssignTimer <= 0) {
        this.slotAssignTimer = 0.15;
        this.assignEnemyEncirclementSlots();
      }
      const auraSources = this.enemies.filter((e) => e.allyHasteAura);
      const hasteTotems = this.totems.filter((t) => (t.allyHasteMul || 1) > 1);

      // v0.7.0 M3 Commander Aura Allocation (max 6 allies within auraRadius)
      for (const e of this.enemies) {
        if (!e) continue;
        e._commanderId = null;
        e._commanderBuff = null;
        if (e.role === "commander") e._linkedAllies = [];
      }
      for (const cmd of this.enemies) {
        if (!cmd || cmd.hp <= 0 || cmd.role !== "commander" || (cmd.stunTimer || 0) > 0) continue;
        const beh = cmd.behavior || {};
        const auraR = beh.auraRadius || 260;
        const maxAllies = beh.maxAllies || 6;
        const candidates = [];
        for (const sub of this.enemies) {
          if (!sub || sub.hp <= 0 || sub.id === cmd.id || sub.isDummy || sub.role === "commander") continue;
          const dSub = dist(cmd.x, cmd.y, sub.x, sub.y);
          if (dSub <= auraR) candidates.push({ sub, d: dSub });
        }
        candidates.sort((a, b) => a.d - b.d);
        const linked = candidates.slice(0, maxAllies);
        cmd._linkedAllies = linked.map((c) => c.sub.id);
        for (const { sub } of linked) {
          sub._commanderId = cmd.id;
          sub._commanderBuff = beh;
          const barPct = beh.allyBarrierPct || beh.barrierPct || 0;
          if (barPct > 0 && !sub._cmdBarrierGranted) {
            const shieldAdd = Math.max(8, Math.round(sub.maxHp * barPct));
            sub.es = (sub.es || 0) + shieldAdd;
            sub.maxEs = (sub.maxEs || 0) + shieldAdd;
            sub._cmdEsAdded = (sub._cmdEsAdded || 0) + shieldAdd;
            sub._cmdBarrierGranted = true;
          }
          const esPct = beh.allyEsPct || beh.esPct || 0;
          if (esPct > 0 && !sub._cmdEsGranted) {
            const shieldAdd = Math.max(8, Math.round(sub.maxHp * esPct));
            sub.es = (sub.es || 0) + shieldAdd;
            sub.maxEs = (sub.maxEs || 0) + shieldAdd;
            sub._cmdEsAdded = (sub._cmdEsAdded || 0) + shieldAdd;
            sub._cmdEsGranted = true;
          }
        }
      }

      const surroundedNearbyCount = (this.hero.stillTimer || 0) >= 1.2
        ? this.enemies.filter((o) => o && o.hp > 0 && !o.isDummy && dist(this.hero.x, this.hero.y, o.x, o.y) <= 100).length
        : 0;
      const surroundedActive = surroundedNearbyCount >= 3;

      for (const e of [...this.enemies]) {
        if (e.hp <= 0) continue;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        if (e.rollHitCd > 0) e.rollHitCd = Math.max(0, e.rollHitCd - dt);
        e.animTimer += dt;
        e.animLockTimer = Math.max(0, (e.animLockTimer || 0) - dt);
        if (e.animLockTimer <= 0 && (e.anim === "hurt" || e.anim === "attack" || e.anim === "special")) {
          e.anim = "idle";
        }

        // Track enemy movement speed for Bleed's 2.25x moving damage multiplier!
        const prevX = e.lastX !== undefined ? e.lastX : e.x;
        const prevY = e.lastY !== undefined ? e.lastY : e.y;
        const movedSpd = Math.hypot(e.x - prevX, e.y - prevY) / Math.max(0.001, dt);
        e.lastX = e.x;
        e.lastY = e.y;

        if (e.maxEs > 0) {
          if (e.esRegenDelay > 0) e.esRegenDelay -= dt;
          else e.es = Math.min(e.maxEs, e.es + e.maxEs * 0.12 * dt);
        }

        if (e.burnTimer > 0) {
          e.burnTimer -= dt;
          e._bt = (e._bt || 0) + dt;
          if (e._bt >= 0.45) {
            e._bt = 0;
            this.damageEnemy(e, Math.max(1, Math.round(e.burnDps * 0.45)), { element: "fire", isDot: true, allowCrit: false }, st);
            if (e.hp <= 0) continue;
          }
        }
        if (e.poisonTimer > 0 && e.poisonStacks > 0) {
          e.poisonTimer -= dt;
          e._pt = (e._pt || 0) + dt;
          if (e._pt >= 0.5) {
            e._pt = 0;
            this.damageEnemy(e, Math.max(1, Math.round(e.poisonDpsPerStack * e.poisonStacks * 0.5)), { element: "poison", isDot: true, allowCrit: false }, st);
            if (e.hp <= 0) continue;
          }
          if (e.poisonTimer <= 0) e.poisonStacks = 0;
        }
        // Status: Bleed (2.25x DPS while moving + crimson blood droplets!)
        if ((e.bleedTimer || 0) > 0 && (e.bleedStacks || 0) > 0) {
          e.bleedTimer -= dt;
          e._blt = (e._blt || 0) + dt;
          if (e._blt >= 0.5) {
            e._blt = 0;
            const moveMul = movedSpd > 18 ? 2.25 : 1.0;
            const bleedTick = Math.max(1, Math.round((e.bleedDps || 2) * e.bleedStacks * 0.5 * moveMul));
            if (moveMul > 1) this.spawnBurst(e.x, e.y - e.size * 0.3, "#e11d48", 3);
            this.damageEnemy(e, bleedTick, { element: "blood", isDot: true, allowCrit: false }, st);
            if (e.hp <= 0) continue;
          }
          if (e.bleedTimer <= 0) e.bleedStacks = 0;
        }
        if ((e.shockTimer || 0) > 0) e.shockTimer = Math.max(0, e.shockTimer - dt);
        if ((e.sunderTimer || 0) > 0) {
          e.sunderTimer = Math.max(0, e.sunderTimer - dt);
          if (e.sunderTimer <= 0) e.sunderStacks = 0;
        }
        if (e.chillTimer > 0) e.chillTimer = Math.max(0, e.chillTimer - dt);
        if ((e.staggerTimer || 0) > 0) e.staggerTimer = Math.max(0, e.staggerTimer - dt);
        if ((e.vortexSlowTimer || 0) > 0) e.vortexSlowTimer = Math.max(0, e.vortexSlowTimer - dt);
        if ((e.obszczymurSlowTimer || 0) > 0) e.obszczymurSlowTimer = Math.max(0, e.obszczymurSlowTimer - dt);
        if ((e.cursedGroundTimer || 0) > 0) {
          e.cursedGroundTimer = Math.max(0, e.cursedGroundTimer - dt);
          if (e.cursedGroundTimer <= 0) e.cursedGroundAmp = 0;
        }
        if ((e.pinballStunTimer || 0) > 0) e.pinballStunTimer = Math.max(0, e.pinballStunTimer - dt);
        const eRad = clamp((e.size || 110) * 0.22, 18, 36);
        if (e.stunTimer > 0) {
          e.stunTimer = Math.max(0, e.stunTimer - dt);
          e.vx *= Math.pow(0.05, dt);
          e.x += e.vx * dt;
          if (e.enteredArena) {
            if (e.x < ARENA_BOX.minX) { e.x = ARENA_BOX.minX; e.vx = Math.abs(e.vx) * 0.35; }
            else if (e.x > ARENA_BOX.maxX) { e.x = ARENA_BOX.maxX; e.vx = -Math.abs(e.vx) * 0.35; }
            const sSafe = this.resolveObstacleCollision(e.x, e.y, eRad);
            e.x = sSafe.x;
            e.y = sSafe.y;
          }
          continue;
        }

        let haste = 1.0;
        for (const a of auraSources) {
          if (a.id !== e.id && dist(a.x, a.y, e.x, e.y) <= 240) { haste = Math.max(haste, 1.28); break; }
        }
        for (const tm of hasteTotems) {
          if (dist(tm.x, tm.y, e.x, e.y) <= (tm.radius || 190)) { haste = Math.max(haste, tm.allyHasteMul || 1.2); break; }
        }
        if (e._commanderBuff && e._commanderBuff.hasteMul) {
          haste = Math.max(haste, e._commanderBuff.hasteMul);
        }
        // v0.8.0 Map Mod: Berserk Elites (Szał Czempionów — below 50% HP: +35% speed, +25% DMG, crimson aura!)
        if (e.rarity === "rare" && this.hasMapMod("berserk_elites") && e.hp < e.maxHp * 0.50) {
          if (!e._isBerserk) {
            e._isBerserk = true;
            this.addFloatingText(e.x, e.y - e.size * 0.85, "💢 SZAŁ CZEMPIONA!", "#ef4444", 19, 1.4);
            this.spawnBurst(e.x, e.y - 24, "#ef4444", 12);
          }
          haste = Math.max(haste, 1.35);
        }
        const chillMul = e.chillTimer > 0 ? 0.60 : 1.0;
        const staggerMul = (e.staggerTimer || 0) > 0 ? 0.85 : 1.0;
        const vortexMul = (e.vortexSlowTimer || 0) > 0 ? 0.65 : 1.0;
        const obszczymurMul = (e.obszczymurSlowTimer || 0) > 0 ? 0.75 : 1.0;
        const curseMul = (e.cursedGroundTimer || 0) > 0 ? 0.75 : 1.0;
        const effSpeed = e.speed * haste * chillMul * staggerMul * vortexMul * obszczymurMul * curseMul;

        if (Math.abs(e.vx) > 2) {
          e.x += e.vx * dt;
          e.vx *= Math.pow(0.02, dt);
          if (e.enteredArena) {
            if (e.x < ARENA_BOX.minX) { e.x = ARENA_BOX.minX; e.vx = Math.abs(e.vx) * 0.35; }
            else if (e.x > ARENA_BOX.maxX) { e.x = ARENA_BOX.maxX; e.vx = -Math.abs(e.vx) * 0.35; }
            const kSafe = this.resolveObstacleCollision(e.x, e.y, eRad);
            e.x = kSafe.x;
            e.y = kSafe.y;
          }
        }

        // Invisible Arena Box Entry: newly spawned mobs always walk cleanly into the visible arena before stopping!
        if (!e.enteredArena) {
          const entryTargetX = e.x < ARENA_BOX.minX ? (ARENA_BOX.minX + 26) : (ARENA_BOX.maxX - 26);
          const dirX = entryTargetX >= e.x ? 1 : -1;
          e.facing = dirX;
          e.x += dirX * Math.max(125, effSpeed * 1.45) * dt;
          if ((dirX > 0 && e.x >= ARENA_BOX.minX + 8) || (dirX < 0 && e.x <= ARENA_BOX.maxX - 8)) {
            e.enteredArena = true;
            e.x = clamp(e.x, ARENA_BOX.minX, ARENA_BOX.maxX);
          }
          e.y = clamp(e.y, ARENA_BOX.minY, ARENA_BOX.maxY);
          if ((e.animLockTimer || 0) <= 0) e.anim = "idle";
          continue;
        }

        const dx = this.hero.x - e.x;
        const dy = this.hero.y - e.y;
        const d = Math.hypot(dx, dy);
        e.facing = dx >= 0 ? 1 : -1;

        // v0.5.0 Treasure Goblin Fleeing AI (runs away from hero inside ARENA_BOX!)
        if (e.isTreasureGoblin) {
          const inv = 1 / Math.max(1, d);
          let fx = -dx * inv;
          let fy = -dy * inv;
          // Bounce off edges smoothly so goblin darts across the arena
          if (e.x < ARENA_BOX.minX + 120) fx = Math.abs(fx) + 0.5;
          if (e.x > ARENA_BOX.maxX - 120) fx = -Math.abs(fx) - 0.5;
          if (e.y < ARENA_BOX.minY + 90) fy = Math.abs(fy) + 0.4;
          if (e.y > ARENA_BOX.maxY - 90) fy = -Math.abs(fy) - 0.4;
          const steerG = this.steerAroundObstacles(e.x, e.y, fx, fy, eRad, 84);
          e.facing = steerG.dirX >= 0 ? 1 : -1;
          const rawGx = clamp(e.x + steerG.dirX * effSpeed * dt, ARENA_BOX.minX + 20, ARENA_BOX.maxX - 20);
          const rawGy = clamp(e.y + steerG.dirY * effSpeed * 0.78 * dt, ARENA_BOX.minY + 20, ARENA_BOX.maxY - 20);
          const gSafe = this.resolveObstacleCollision(rawGx, rawGy, eRad);
          e.x = gSafe.x;
          e.y = gSafe.y;
          continue;
        }

        // Tactical Role 1: Volatile Bomber (pulsing fuse ring -> fiery detonation!)
        if (e.rarity !== "boss" && e.role === "volatile_bomber" && e.behavior) {
          if (e.fuseTimer > 0) {
            e.fuseTimer -= dt;
            e.anim = "special";
            // v0.7.0 M3 Plasma Tick gentle gravity pull before detonation
            if ((e.behavior.gravityPullStrength || 0) > 0) {
              const gRad = e.behavior.gravityPullRadius || 250;
              if (d > 24 && d <= gRad) {
                const pull = e.behavior.gravityPullStrength * dt;
                const invG = 1 / Math.max(1, d);
                const pSafe = this.resolveObstacleCollision(
                  clamp(this.hero.x - dx * invG * pull, ARENA_BOX.minX, ARENA_BOX.maxX),
                  clamp(this.hero.y - dy * invG * pull, ARENA_BOX.minY, ARENA_BOX.maxY),
                  20
                );
                this.hero.x = pSafe.x;
                this.hero.y = pSafe.y;
              }
            }
            if (e.fuseTimer <= 0) {
              const rad = e.behavior.detonateRadius || 125;
              const detDmg = Math.round(e.dmg * (e.behavior.detonateDmgMul || 1.65) * ((e._commanderBuff && e._commanderBuff.dmgMul) || 1.0));
              const isShock = e.statusOnHit === "shock";
              this.spawnVfxSprite(isShock ? "lightning_burst" : "barrel_explosion", e.x, e.y - 18, { radius: rad * 1.25, life: 0.52 });
              this.spawnBurst(e.x, e.y - 20, isShock ? "#38bdf8" : "#fb923c", 18);
              this.triggerShake(0.24, 6);
              this.playSound(isShock ? "electric" : "death_boom");
              if (dist(this.hero.x, this.hero.y, e.x, e.y) <= rad + 12) {
                const dealt = this.damageHero(detDmg, isShock ? "lightning" : "fire", true, false, e);
                if (dealt > 0) {
                  if (isShock) {
                    this.hero.shockTimer = Math.max(this.hero.shockTimer || 0, 3.0);
                    this.addFloatingText(this.hero.x, this.hero.y - 95, "⚡ PORAŻENIE!", "#38bdf8", 17, 0.85);
                  } else {
                    this.hero.burnTimer = 3.2;
                    this.hero.burnDps = Math.max(3, Math.round(detDmg * 0.16));
                  }
                }
              } else {
                this.addFloatingText(this.hero.x, this.hero.y - 105, "💨 UNIK!", "#67e8f9", 18, 0.9);
              }
              // Self-destruct without double-spawning a second death hazard
              e.behavior = { ...e.behavior, explodeOnDeath: false };
              e.hp = 0;
              this.handleEnemyDeath(e, { source: "self_detonate" }, st);
              continue;
            }
            continue;
          } else if (d <= (e.behavior.triggerDist || 94)) {
            e.fuseMax = e.behavior.fuseSec || 0.65;
            e.fuseTimer = e.fuseMax;
            e.anim = "special";
            this.addFloatingText(e.x, e.y - e.size * 0.8, e.behavior.gravityPullStrength ? "🧲 POLE GRAWITACJI!" : "💣 WYBUCH!", e.behavior.gravityPullStrength ? "#38bdf8" : "#fb923c", 16, 0.7);
            continue;
          }
        }

        // Tactical Role 2: Charger (red line telegraph -> high-speed dash!)
        if (e.rarity !== "boss" && e.role === "charger" && e.behavior) {
          if (e.chargeTelegraph > 0) {
            e.chargeTelegraph -= dt;
            e.anim = "special";
            if (e.chargeTelegraph <= 0) {
              e.chargeTimer = e.behavior.chargeDurationSec || 0.5;
              e.chargeHitHero = false;
              e.anim = "attack";
            }
            continue;
          }
          if (e.chargeTimer > 0) {
            e.chargeTimer -= dt;
            const cSpd = (e.behavior.chargeSpeed || 300) * chillMul;
            const rawCx = clamp(e.x + e.chargeDirX * cSpd * dt, ARENA_BOX.minX, ARENA_BOX.maxX);
            const rawCy = clamp(e.y + e.chargeDirY * cSpd * dt, ARENA_BOX.minY, ARENA_BOX.maxY);
            const cSafe = this.resolveObstacleCollision(rawCx, rawCy, eRad);
            e.x = cSafe.x;
            e.y = cSafe.y;
            if (cSafe.collided && e.behavior.stopOnObstacle) {
              e.chargeTimer = 0;
              e.stunTimer = Math.max(e.stunTimer || 0, 1.0);
              this.spawnBurst(e.x, e.y - 24, "#fbbf24", 12);
              this.addFloatingText(e.x, e.y - e.size * 0.85, "💥 ZATRZYMANY!", "#fbbf24", 18, 1.1);
              this.playSound("block");
              continue;
            }
            if (!e.chargeHitHero && dist(e.x, e.y, this.hero.x, this.hero.y) <= 52) {
              e.chargeHitHero = true;
              const cmdMul = (e._commanderBuff && e._commanderBuff.dmgMul) || 1.0;
              const dealt = this.damageHero(Math.round(e.dmg * 1.35 * cmdMul), "physical", true, false, e);
              if (dealt > 0 && e.statusOnHit === "bleed") {
                this.hero.bleedTimer = 3.2; this.hero.bleedDps = Math.max(3, Math.round(e.dmg * 0.22));
              }
              if (dealt > 0 && e.behavior.lifestealRatio) {
                e.hp = Math.min(e.maxHp, e.hp + Math.round(dealt * e.behavior.lifestealRatio));
              }
              this.triggerShake(0.16, 5);
            }
            continue;
          }
          e.chargeCd = Math.max(0, (e.chargeCd || 0) - dt);
          if (e.chargeCd <= 0 && d >= 110 && d <= 360) {
            e.chargeCd = e.behavior.chargeCooldownSec || 4.5;
            e.chargeTelegraph = e.behavior.telegraphSec || 0.72;
            const inv = 1 / Math.max(1, d);
            e.chargeDirX = dx * inv;
            e.chargeDirY = dy * inv;
            const chargeDist = (e.behavior.chargeSpeed || 300) * (e.behavior.chargeDurationSec || 0.5);
            e.chargeTargetX = clamp(e.x + e.chargeDirX * chargeDist, ARENA_BOX.minX, ARENA_BOX.maxX);
            e.chargeTargetY = clamp(e.y + e.chargeDirY * chargeDist, ARENA_BOX.minY, ARENA_BOX.maxY);
            e.anim = "special";
            continue;
          }
        }

        // Tactical Role M3-A: Roller (fast ricochet + Pinball Stun on hitting hard obstacles!)
        if (e.rarity !== "boss" && e.role === "roller" && e.behavior) {
          const triggerBounceEffect = () => {
            if (e.behavior.fireTrailOnBounce) {
              this.poisonClouds.push({
                x: e.x, y: e.y, element: "fire", from: "enemy",
                radius: 68, dmg: Math.max(3, Math.round(e.dmg * 0.35)),
                life: e.behavior.trailSec || 2.5, maxLife: e.behavior.trailSec || 2.5, tick: 0
              });
            }
            if (e.behavior.shockDischargeOnBounce) {
              this.particles.push({ kind: "ring", x: e.x, y: e.y - 18, radius: 14, maxRadius: 128, color: "#38bdf8", life: 0.34, maxLife: 0.34 });
              this.spawnBurst(e.x, e.y - 20, "#38bdf8", 10);
              if (dist(e.x, e.y, this.hero.x, this.hero.y) <= 128) {
                const sd = this.damageHero(Math.round(e.dmg * 0.85), "lightning", true, false, e);
                if (sd > 0) this.hero.shockTimer = Math.max(this.hero.shockTimer || 0, 2.5);
              }
            }
          };
          if (e.rollTelegraph > 0) {
            e.rollTelegraph -= dt;
            e.anim = "special";
            if (e.rollTelegraph <= 0) {
              e.rollTimer = e.behavior.rollDurationSec || 1.45;
              e.rollBouncesLeft = e.behavior.doubleBounce ? 2 : 1;
              e.rollHitHero = false;
              e.anim = "attack";
            }
            continue;
          }
          if (e.rollTimer > 0) {
            e.rollTimer -= dt;
            e.rollSpinAngle = (e.rollSpinAngle || 0) + dt * 16;
            const rSpd = (e.behavior.rollSpeed || 355) * chillMul;
            let rawRx = e.x + e.rollDirX * rSpd * dt;
            let rawRy = e.y + e.rollDirY * rSpd * dt;
            let bouncedWall = false;
            if (rawRx <= ARENA_BOX.minX) { rawRx = ARENA_BOX.minX; e.rollDirX = Math.abs(e.rollDirX); bouncedWall = true; }
            else if (rawRx >= ARENA_BOX.maxX) { rawRx = ARENA_BOX.maxX; e.rollDirX = -Math.abs(e.rollDirX); bouncedWall = true; }
            if (rawRy <= ARENA_BOX.minY) { rawRy = ARENA_BOX.minY; e.rollDirY = Math.abs(e.rollDirY); bouncedWall = true; }
            else if (rawRy >= ARENA_BOX.maxY) { rawRy = ARENA_BOX.maxY; e.rollDirY = -Math.abs(e.rollDirY); bouncedWall = true; }
            if (bouncedWall) {
              triggerBounceEffect();
              this.spawnBurst(rawRx, rawRy - 18, "#fbbf24", 6);
            }
            const rSafe = this.resolveObstacleCollision(rawRx, rawRy, eRad);
            e.x = rSafe.x;
            e.y = rSafe.y;
            if (rSafe.collided) {
              // PINBALL STUN: hitting a hard arena pillar stuns Roller for 1.8s & grants +50% vulnerability!
              e.rollTimer = 0;
              e.rollTelegraph = 0;
              e.stunTimer = Math.max(e.stunTimer || 0, 1.8);
              e.pinballStunTimer = Math.max(e.pinballStunTimer || 0, 1.8);
              e.vx = -e.rollDirX * 210;
              triggerBounceEffect();
              this.particles.push({ kind: "ring", x: e.x, y: e.y - 20, radius: 14, maxRadius: 96, color: "#facc15", life: 0.42, maxLife: 0.42 });
              this.spawnBurst(e.x, e.y - 24, "#facc15", 14);
              this.addFloatingText(e.x, e.y - e.size * 0.9, "📌 PINBALL STUN!", "#facc15", 21, 1.4);
              this.playSound("pinball_stun");
              this.triggerShake(0.20, 5);
              continue;
            }
            if (rSafe.collidedCage) {
              e.rollDirX = -e.rollDirX;
              e.rollDirY = -e.rollDirY;
            }
            if (!e.rollHitHero && dist(e.x, e.y, this.hero.x, this.hero.y) <= 50) {
              e.rollHitHero = true;
              const cmdMul = (e._commanderBuff && e._commanderBuff.dmgMul) || 1.0;
              const dealt = this.damageHero(Math.round(e.dmg * (this.tier <= 1 ? 0.82 : 1.05) * cmdMul), "physical", true, false, e);
              if (this.hero.guardActive > 0) {
                e.rollTimer = 0;
                e.stunTimer = Math.max(e.stunTimer || 0, 0.8);
                e.vx = -e.rollDirX * 160;
              } else if (dealt > 0) {
                if (e.statusOnHit === "bleed") { this.hero.bleedTimer = 3.2; this.hero.bleedDps = Math.max(3, Math.round(e.dmg * 0.22)); }
                else if (e.statusOnHit === "burn") { this.hero.burnTimer = 3.0; this.hero.burnDps = Math.max(3, Math.round(e.dmg * 0.18)); }
                else if (e.statusOnHit === "poison") { this.hero.poisonTimer = 3.2; this.hero.poisonDps = Math.max(3, Math.round(e.dmg * 0.18)); }
                else if (e.statusOnHit === "shock") { this.hero.shockTimer = Math.max(this.hero.shockTimer || 0, 2.6); }
              }
              this.triggerShake(0.14, 4);
            }
            if (e.rollTimer <= 0 && e.rollBouncesLeft > 1) {
              e.rollBouncesLeft--;
              e.rollTimer = (e.behavior.rollDurationSec || 1.45) * 0.6;
              e.rollHitHero = false;
              const inv2 = 1 / Math.max(1, d);
              e.rollDirX = dx * inv2;
              e.rollDirY = dy * inv2;
              triggerBounceEffect();
            }
            continue;
          }
          e.rollCd = Math.max(0, (e.rollCd || 0) - dt);
          const rollingNow = this.enemies.filter((o) => o && (o.rollTimer > 0 || o.rollTelegraph > 0)).length;
          if (e.rollCd <= 0 && d >= 90 && d <= 440 && rollingNow < (this.tier <= 1 ? 3 : 5)) {
            e.rollCd = e.behavior.rollCooldownSec || 4.0;
            e.rollTelegraph = e.behavior.telegraphSec || 0.6;
            const invR = 1 / Math.max(1, d);
            e.rollDirX = dx * invR;
            e.rollDirY = dy * invR;
            const rDist = (e.behavior.rollSpeed || 355) * (e.behavior.rollDurationSec || 1.45);
            e.rollTargetX = clamp(e.x + e.rollDirX * rDist, ARENA_BOX.minX, ARENA_BOX.maxX);
            e.rollTargetY = clamp(e.y + e.rollDirY * rDist, ARENA_BOX.minY, ARENA_BOX.maxY);
            e.anim = "special";
            continue;
          }
        }

        // Tactical Role M3-B: Cage Architect (4-layer anti-softlock Jarvan Cage!)
        if (e.rarity !== "boss" && e.role === "cage_architect") {
          e.cageCd = Math.max(0, (e.cageCd || 0) - dt);
          if (e.cageCd <= 0 && d <= 440 && (this.activeCages || []).length === 0 && (this.cageGlobalCd || 0) <= 0) {
            const spawned = this.spawnJarvanCage(e);
            if (spawned) {
              e.cageCd = (e.behavior && e.behavior.cageCooldownSec) || 9.0;
              e.anim = "special";
              e.animTimer = 0;
            }
          }
        }

        // Tactical Role 3: Totem Summoner (plants destructible buffing/zapping Totems on floor!)
        if (e.rarity !== "boss" && e.role === "totem_summoner" && e.behavior) {
          e.totemCd = Math.max(0, (e.totemCd || 0) - dt);
          const myTotems = this.totems.filter((tm) => tm.ownerId === e.id).length;
          if (e.totemCd <= 0 && myTotems < (e.behavior.maxTotems || 2) && this.totems.length < 6) {
            e.totemCd = e.behavior.totemCooldownSec || 6.5;
            e.anim = "special";
            e.animTimer = 0;
            const tx = clamp(e.x + (this.rng() - 0.5) * 140, ARENA_BOX.minX + 40, ARENA_BOX.maxX - 40);
            const ty = clamp(e.y + (this.rng() - 0.5) * 90, ARENA_BOX.minY + 25, ARENA_BOX.maxY - 25);
            const tHp = Math.max(35, Math.round(e.maxHp * (e.behavior.totemHpMul || 0.45)));
            this.totems.push({
              id: this.nextId++,
              isTotem: true,
              ownerId: e.id,
              name: e.behavior.totemStatus === "chill" ? "Totem Pustki" : "Totem Burzy",
              x: tx, y: ty, size: 78,
              hp: tHp, maxHp: tHp,
              dmg: Math.max(4, Math.round(e.dmg * 0.72)),
              radius: e.behavior.totemRadius || 175,
              pulseInterval: e.behavior.totemPulseSec || 2.2,
              pulseTimer: 1.0,
              status: e.behavior.totemStatus || "shock",
              allyHasteMul: e.behavior.allyHasteMul || 1.0,
              color: e.behavior.totemColor || "#2dd4bf",
              life: 18.0,
              hitFlash: 0
            });
            this.playSound("totem_spawn");
            this.particles.push({ kind: "ring", x: tx, y: ty - 16, radius: 10, maxRadius: 72, color: e.behavior.totemColor || "#2dd4bf", life: 0.35, maxLife: 0.35 });
            this.addFloatingText(tx, ty - 78, "🗿 TOTEM — ZNISZCZ GO!", e.behavior.totemColor || "#2dd4bf", 17, 1.5);
          }
          // Crypt Necromancer: raise fallen corpses into fast skeletons
          if (e.behavior.raiseSkeletons) {
            e.raiseCd = Math.max(0, (e.raiseCd || 0) - dt);
            if (e.raiseCd <= 0 && this.corpses.length > 0 && this.enemies.length < 72) {
              let raised = 0;
              const maxRaise = e.behavior.raiseCount || 2;
              for (let ci = this.corpses.length - 1; ci >= 0 && raised < maxRaise; ci--) {
                const cp = this.corpses[ci];
                if (!cp || dist(e.x, e.y, cp.x, cp.y) > 460) continue;
                this.corpses.splice(ci, 1);
                const raisedKey = EXPANSION_ENEMIES.crypt_skeleton ? "crypt_skeleton" : (this.getBiome().mobs[0] || "crypt_guard");
                const sk = this.spawnEnemy(raisedKey, "normal", clamp(cp.x, ARENA_BOX.minX + 16, ARENA_BOX.maxX - 16), clamp(cp.y, ARENA_BOX.minY + 16, ARENA_BOX.maxY - 16), {
                  name: "Wskrzeszony Szkielet",
                  hp: Math.max(22, Math.round(e.maxHp * 0.24))
                });
                if (sk) {
                  sk.enteredArena = true;
                  this.particles.push({ kind: "ring", x: sk.x, y: sk.y - 16, radius: 10, maxRadius: 56, color: "#a855f7", life: 0.35, maxLife: 0.35 });
                  raised++;
                }
              }
              if (raised > 0) {
                e.raiseCd = e.behavior.raiseCooldownSec || 6.0;
                this.addFloatingText(e.x, e.y - e.size * 0.85, "💀 WSKRZESZENIE!", "#c084fc", 17, 1.1);
                this.playSound("totem_spawn");
              }
            }
          }
        }

        // Tactical Role 4: Heavy Ranged (Bug #5 Orbital Drone sweeping laser / Soul Ballista piercing bolt!)
        if (e.rarity !== "boss" && e.role === "heavy_ranged" && e.behavior) {
          if (e.aimTimer > 0) {
            e.aimTimer -= dt;
            e.anim = "special";
            if (e.aimTimer <= 0) {
              e.atkTimer = e.atkCd;
              e.anim = "attack";
              e.animTimer = 0;
              const sx = e.x + e.facing * 20, sy = e.y - e.size * 0.42;
              const ang = Math.atan2((e.aimTargetY - 42) - sy, e.aimTargetX - sx);
              const cmdMul = (e._commanderBuff && e._commanderBuff.dmgMul) || 1.0;
              if (e.behavior.isLaserBeam) {
                const sweep = e.behavior.laserSweepRad || 0.55;
                const dur = e.behavior.laserDurationSec || 1.1;
                const startAng = ang - sweep * 0.5;
                this.enemyLasers.push({
                  sourceEnemy: e,
                  x: sx, y: sy,
                  angle: startAng,
                  startAngle: startAng,
                  endAngle: ang + sweep * 0.5,
                  range: e.behavior.laserRange || 520,
                  width: e.behavior.laserWidth || 20,
                  dmg: Math.round(e.dmg * 0.9 * cmdMul),
                  color: e.behavior.laserColor || "#38bdf8",
                  life: dur,
                  maxLife: dur,
                  hitTick: 0,
                  statusOnHit: e.statusOnHit || "shock"
                });
                this.playSound("electric");
              } else {
                this.projectiles.push({
                  from: "enemy", sourceEnemy: e, x: sx, y: sy,
                  vx: Math.cos(ang) * (e.behavior.projSpeed || 400),
                  vy: Math.sin(ang) * (e.behavior.projSpeed || 400),
                  dmg: Math.round(e.dmg * 1.25 * cmdMul * (e._isBerserk ? 1.25 : 1.0)),
                  color: e.behavior.projColor || "#fbbf24",
                  radius: 13,
                  pierce: Boolean(e.behavior.piercing),
                  hitHero: false,
                  sprite: (e.behavior.projectileSprite && e.behavior.projectileSprite !== "arrow01.png") ? null : "img/projectiles/arrow01.png",
                  statusOnHit: e.statusOnHit || "sunder",
                  life: 3.4
                });
              }
            }
            continue;
          }
        }

        if (e.mods.some((m) => m.id === "summoner")) {
          e.summonTimer -= dt;
          if (e.summonTimer <= 0 && this.enemies.length < 72) {
            e.summonTimer = 6.5;
            const sx1 = clamp(e.x + 40, ARENA_BOX.minX + 10, ARENA_BOX.maxX - 10);
            this.spawnEnemy(this.getBiome().mobs[0], "normal", sx1, clamp(e.y - 25, ARENA_BOX.minY, ARENA_BOX.maxY));
            this.spawnEnemy(this.getBiome().mobs[0], "normal", sx1, clamp(e.y + 25, ARENA_BOX.minY, ARENA_BOX.maxY));
            this.addFloatingText(e.x, e.y - e.size * 0.85, "🔮 PRZYZYWA POMOC!", "#c084fc", 16, 1.1);
          }
        }

        if (e.rarity === "boss" && !e.phase2 && e.hp <= e.maxHp * 0.5) {
          e.phase2 = true;
          e.speed = Math.round(e.speed * 1.20);
          e.bossSigTimer = Math.min(e.bossSigTimer !== undefined ? e.bossSigTimer : 1.2, 1.2);
          this.addFloatingText(e.x, e.y - 190, "🔥 FAZA 2 — BOSS WPADA W SZAŁ!", "#ef4444", 28, 2.4);
          this.triggerShake(0.38, 8);
          this.playSound("monster");
          this.particles.push({ kind: "ring", x: e.x, y: e.y - 20, radius: 24, maxRadius: 260, color: "#ef4444", life: 0.45, maxLife: 0.45 });
          this.spawnBurst(e.x, e.y - 40, "#facc15", 16);
          if (d <= 260) {
            const invK = 1 / Math.max(1, d);
            const pushDist = 268 - d;
            const rawKx = clamp(this.hero.x + dx * invK * pushDist, ARENA_BOX.minX + 30, ARENA_BOX.maxX - 30);
            const rawKy = clamp(this.hero.y + dy * invK * pushDist, ARENA_BOX.minY + 30, ARENA_BOX.maxY - 30);
            const kSafe = this.resolveObstacleCollision(rawKx, rawKy, 20);
            this.hero.x = kSafe.x;
            this.hero.y = kSafe.y;
          }
          const liveAdds = this.enemies.filter((o) => o && o.hp > 0 && o.rarity !== "boss").length;
          const addCount = Math.min(4, Math.max(0, 6 - liveAdds));
          const sKey = e.bossData?.summons || "crypt_guard";
          for (let k = 0; k < addCount; k++) {
            const addPos = this._pickCameraEdgeSpawnPos(k % 2 === 0 ? "left" : "right");
            this.spawnEnemy(sKey, k < 1 ? "magic" : "normal", addPos.x, addPos.y);
          }
        }

        // v0.9.0 3 Unique Telegraphed Signature Attack Patterns per each of the 5 Bosses!
        if (e.rarity === "boss" && e.bossData && d <= 760) {
          e.bossSigTimer = (e.bossSigTimer !== undefined ? e.bossSigTimer : 3.0) - dt;
          if (e.bossSigTimer <= 0) {
            e.bossSigTimer = e.phase2 ? 3.3 : 4.6;
            this.triggerBossSignatureAttack(e);
          }
        }

        // Readable Red Floor Telegraph (dodgeable with WASD OR blockable with SPACJA!)
        if (e.hasTelegraph && d <= 440) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            e.telegraphTimer = e.rarity === "boss" ? 4.8 : 6.4;
            e.anim = "special";
            e.animTimer = 0;
            e.animLockTimer = 0.65;
            this.hazardZones.push({
              x: clamp(this.hero.x, ARENA_BOX.minX, ARENA_BOX.maxX),
              y: clamp(this.hero.y, ARENA_BOX.minY, ARENA_BOX.maxY),
              radius: e.rarity === "boss" ? 150 : 105,
              charge: 0,
              duration: e.rarity === "boss" ? 1.75 : 1.55,
              dmg: Math.round(e.dmg * 1.75),
              label: e.bossData?.telegraphName || "⚠️ CIĘŻKI CIOS — UCIEKAJ [WASD]!",
              color: "#ef4444"
            });
          }
        }

        // Anti-Kite Pounce for fast melee / assassins / swarmers (d in 260..520px)
        const isPouncer = e.rarity !== "boss" && (e.role === "assassin" || e.role === "swarmer" || e.role === "volatile_bomber" || (e.role === "melee" && (e.speed || 0) >= 120));
        if (isPouncer) {
          if ((e.pounceWindup || 0) > 0) {
            e.pounceWindup -= dt;
            e.anim = "special";
            if (e.pounceWindup <= 0) {
              e.pounceTimer = 0.34;
              e.pounceHitHero = false;
              e.anim = "attack";
            }
            continue;
          }
          if ((e.pounceTimer || 0) > 0) {
            e.pounceTimer -= dt;
            const pSpd = 580 * chillMul;
            const rawPx = clamp(e.x + e.pounceDirX * pSpd * dt, ARENA_BOX.minX, ARENA_BOX.maxX);
            const rawPy = clamp(e.y + e.pounceDirY * pSpd * dt, ARENA_BOX.minY, ARENA_BOX.maxY);
            const pSafe = this.resolveObstacleCollision(rawPx, rawPy, eRad);
            e.x = pSafe.x;
            e.y = pSafe.y;
            if (pSafe.collided) {
              e.pounceTimer = 0;
              continue;
            }
            if (!e.pounceHitHero && dist(e.x, e.y, this.hero.x, this.hero.y) <= 46) {
              e.pounceHitHero = true;
              const cmdMul = (e._commanderBuff && e._commanderBuff.dmgMul) || 1.0;
              this.damageHero(Math.round(e.dmg * cmdMul), "physical", true, false, e);
              e.pounceTimer = 0;
            }
            continue;
          }
          e.pounceCd = Math.max(0, (e.pounceCd || 0) - dt);
          if (e.pounceCd <= 0 && d >= 260 && d <= 520 && (e.fuseTimer || 0) <= 0) {
            e.pounceCd = 5.5 + this.rng() * 1.5;
            e.pounceWindup = 0.45;
            const tx = clamp(this.hero.x + (this.hero.vx || 0) * 0.40, ARENA_BOX.minX + 20, ARENA_BOX.maxX - 20);
            const ty = clamp(this.hero.y + (this.hero.vy || 0) * 0.40, ARENA_BOX.minY + 20, ARENA_BOX.maxY - 20);
            const pdx = tx - e.x, pdy = ty - e.y;
            const pLen = Math.max(1, Math.hypot(pdx, pdy));
            e.pounceDirX = pdx / pLen;
            e.pounceDirY = pdy / pLen;
            e.pounceTargetX = tx;
            e.pounceTargetY = ty;
            e.anim = "special";
            continue;
          }
        }

        const pursuitEffSpeed = effSpeed * this.getEnemyPursuitSpeedMult(e, d);
        const moveTowardPoint = (tx, ty, spd) => {
          const tdx = tx - e.x;
          const tdy = ty - e.y;
          const directSteer = this.steerAroundObstacles(e.x, e.y, tdx, tdy, eRad, 104);
          let steer = directSteer;
          if (!directSteer.steered) {
            e.flankShiftTimer = (e.flankShiftTimer || 2.5) - dt;
            if (e.flankShiftTimer <= 0) {
              e.flankShiftTimer = 2.4 + this.rng() * 2.4;
              if (this.rng() < 0.35) e.flankSign = -(e.flankSign || 1);
            }
            const flankStrength = clamp((d - 140) / 220, 0, 0.55);
            const fAng = (e.flankSign || 1) * (e.flankAngle || 0.35) * 0.45 * flankStrength;
            let aimDx = tdx, aimDy = tdy;
            if (Math.abs(fAng) > 0.03) {
              const ca = Math.cos(fAng), sa = Math.sin(fAng);
              aimDx = tdx * ca - tdy * sa;
              aimDy = tdx * sa + tdy * ca;
            }
            const flankSteer = this.steerAroundObstacles(e.x, e.y, aimDx, aimDy, eRad, 88);
            const progressDot = (flankSteer.dirX * tdx + flankSteer.dirY * tdy) / Math.max(1, Math.hypot(tdx, tdy));
            steer = (flankSteer.steered && progressDot < 0.18) ? directSteer : flankSteer;
          }
          const rawEx = clamp(e.x + steer.dirX * spd * dt, ARENA_BOX.minX, ARENA_BOX.maxX);
          const rawEy = clamp(e.y + steer.dirY * spd * 0.85 * dt, ARENA_BOX.minY, ARENA_BOX.maxY);
          const eSafe = this.resolveObstacleCollision(rawEx, rawEy, eRad);
          const stepDist = Math.hypot(eSafe.x - e.x, eSafe.y - e.y);
          e.x = eSafe.x;
          e.y = eSafe.y;
          if (stepDist > 0.2) e.walkPhase = (e.walkPhase || 0) + stepDist * 0.085;
          if ((e.animLockTimer || 0) <= 0) e.anim = "idle";
        };

        const keepDist = (e.rarity !== "boss" && e.behavior && e.behavior.keepDistance) || 0;
        const slotX = e.slotX !== undefined ? e.slotX : this.hero.x;
        const slotY = e.slotY !== undefined ? e.slotY : this.hero.y;
        const distToSlot = Math.hypot(slotX - e.x, slotY - e.y);
        const isMeleeRole = !["ranged", "caster", "heavy_ranged", "buffer", "totem_summoner", "cage_architect"].includes(e.role);
        const surroundedHaste = (surroundedActive && isMeleeRole && d <= 100) ? 1.20 : 1.0;

        if (keepDist > 0 && d < keepDist) {
          // True Kiter (e.g. tomb_wraith): retreat away from hero when closer than keepDistance while still firing!
          const steerBack = this.steerAroundObstacles(e.x, e.y, -dx, -dy, eRad, 82);
          const rawKx = clamp(e.x + steerBack.dirX * effSpeed * dt, ARENA_BOX.minX, ARENA_BOX.maxX);
          const rawKy = clamp(e.y + steerBack.dirY * effSpeed * 0.72 * dt, ARENA_BOX.minY, ARENA_BOX.maxY);
          const kSafe = this.resolveObstacleCollision(rawKx, rawKy, eRad);
          e.x = kSafe.x;
          e.y = kSafe.y;
          e.atkTimer -= dt * 0.45 * haste * surroundedHaste * chillMul;
          if (e.atkTimer <= 0) {
            e.atkTimer = e.atkCd;
            e.anim = "attack";
            e.animTimer = 0;
            this.performEnemyAttack(e);
            if (this.state !== "running" && this.state !== "altar") return;
          }
        } else if (e.slotRing === "outer") {
          if (d > e.range) {
            moveTowardPoint(slotX, slotY, pursuitEffSpeed);
          } else {
            if (distToSlot > 18) {
              moveTowardPoint(slotX, slotY, effSpeed * 0.68);
            }
            e.atkTimer -= dt * haste * surroundedHaste * chillMul;
            if (e.atkTimer <= 0) {
              if (e.rarity !== "boss" && e.role === "heavy_ranged" && e.behavior) {
                e.aimMax = e.behavior.aimSec || 0.75;
                e.aimTimer = e.aimMax;
                e.aimTargetX = this.hero.x;
                e.aimTargetY = this.hero.y;
                e.anim = "special";
                continue;
              }
              e.atkTimer = e.atkCd;
              e.anim = "attack";
              e.animTimer = 0;
              e.animLockTimer = 0.42;
              this.performEnemyAttack(e);
              if (this.state !== "running" && this.state !== "altar") return;
            }
          }
        } else if (e.slotRing === "staging") {
          if (distToSlot > 14) {
            moveTowardPoint(slotX, slotY, pursuitEffSpeed);
          } else if (d <= e.range) {
            e.atkTimer -= dt * haste * surroundedHaste * chillMul;
            if (e.atkTimer <= 0) {
              e.atkTimer = e.atkCd;
              e.anim = "attack";
              e.animTimer = 0;
              e.animLockTimer = 0.42;
              this.performEnemyAttack(e);
              if (this.state !== "running" && this.state !== "altar") return;
            }
          }
        } else if (e.slotRing === "mid") {
          const isChargerOnCd = e.rarity !== "boss" && e.role === "charger" && (e.chargeCd || 0) > 0;
          if (isChargerOnCd) {
            if (distToSlot > 16) moveTowardPoint(slotX, slotY, pursuitEffSpeed);
          } else if (d > Math.max(e.range, 195)) {
            moveTowardPoint(slotX, slotY, pursuitEffSpeed);
          } else if (d > e.range) {
            moveTowardPoint(this.hero.x, this.hero.y, pursuitEffSpeed);
          } else {
            e.atkTimer -= dt * haste * surroundedHaste * chillMul;
            if (e.atkTimer <= 0) {
              e.atkTimer = e.atkCd;
              e.anim = "attack";
              e.animTimer = 0;
              e.animLockTimer = e.rarity === "boss" ? 0.56 : 0.42;
              this.performEnemyAttack(e);
              if (this.state !== "running" && this.state !== "altar") return;
            }
          }
        } else if (d > e.range) {
          // Inner Ring / Pincer Interception steering
          let targetX = slotX;
          let targetY = slotY;
          if (e.isPincerInterceptor && d > 145) {
            targetX = clamp(this.hero.x + (this.hero.vx || 0) * 0.55, ARENA_BOX.minX, ARENA_BOX.maxX);
            targetY = clamp(this.hero.y + (this.hero.vy || 0) * 0.55, ARENA_BOX.minY, ARENA_BOX.maxY);
          } else if (distToSlot <= 28 || d <= e.range + 16) {
            targetX = this.hero.x;
            targetY = this.hero.y;
          }
          moveTowardPoint(targetX, targetY, pursuitEffSpeed);
        } else {
          e.atkTimer -= dt * haste * surroundedHaste * chillMul;
          if (e.atkTimer <= 0) {
            if (e.rarity !== "boss" && e.role === "heavy_ranged" && e.behavior) {
              e.aimMax = e.behavior.aimSec || 0.75;
              e.aimTimer = e.aimMax;
              e.aimTargetX = this.hero.x;
              e.aimTargetY = this.hero.y;
              e.anim = "special";
              continue;
            }
            e.atkTimer = e.atkCd;
            e.anim = "attack";
            e.animTimer = 0;
            e.animLockTimer = e.rarity === "boss" ? 0.56 : 0.42;
            this.performEnemyAttack(e);
            if (this.state !== "running" && this.state !== "altar") return;
          }
        }
      }

      // 2-Pass Mass-Weighted Separation + 42px Hero Cushion
      const hasObs = (this.arenaProps || []).some((p) => p && p.active && p.isObstacle);
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < this.enemies.length; i++) {
          const a = this.enemies[i];
          if (!a || a.hp <= 0 || !a.enteredArena) continue;
          const rA = a.radius || clamp(Math.round((a.size || 110) * 0.30), 26, 62);
          const mA = this.getEnemySeparationMass(a);
          const invA = 1 / mA;
          for (let j = i + 1; j < this.enemies.length; j++) {
            const b = this.enemies[j];
            if (!b || b.hp <= 0 || !b.enteredArena) continue;
            const rB = b.radius || clamp(Math.round((b.size || 110) * 0.30), 26, 62);
            const mB = this.getEnemySeparationMass(b);
            const invB = 1 / mB;
            const minDist = (rA + rB) * 1.08;
            let sdx = b.x - a.x;
            let sdy = b.y - a.y;
            const d2 = sdx * sdx + sdy * sdy;
            if (d2 < minDist * minDist) {
              let sd = Math.sqrt(d2);
              if (sd < 0.01) {
                const ang = ((a.id || i) * 1.7 + (b.id || j) * 2.3) % (Math.PI * 2);
                sdx = Math.cos(ang);
                sdy = Math.sin(ang);
                sd = 1;
              }
              const overlap = minDist - sd;
              const push = Math.min(overlap * 0.56, 38);
              const invSum = invA + invB;
              const wA = invA / invSum;
              const wB = invB / invSum;
              const nx = sdx / sd;
              const ny = sdy / sd;
              a.x = clamp(a.x - nx * push * wA, ARENA_BOX.minX, ARENA_BOX.maxX);
              a.y = clamp(a.y - ny * push * wA, ARENA_BOX.minY, ARENA_BOX.maxY);
              b.x = clamp(b.x + nx * push * wB, ARENA_BOX.minX, ARENA_BOX.maxX);
              b.y = clamp(b.y + ny * push * wB, ARENA_BOX.minY, ARENA_BOX.maxY);
            }
          }
        }
      }
      const heroRad = this.hero.radius || 22;
      for (let i = 0; i < this.enemies.length; i++) {
        const a = this.enemies[i];
        if (!a || a.hp <= 0 || !a.enteredArena || a.isDummy) continue;
        if ((a.chargeTimer || 0) <= 0 && (a.rollTimer || 0) <= 0 && (a.pounceTimer || 0) <= 0) {
          const aR = a.radius || clamp(Math.round((a.size || 110) * 0.30), 26, 62);
          const cushion = Math.max(42, heroRad + aR * 0.72);
          const hdx = a.x - this.hero.x;
          const hdy = a.y - this.hero.y;
          const hd = Math.hypot(hdx, hdy);
          if (hd < cushion) {
            const push = Math.min(cushion - hd, Math.max(240 * dt, (cushion - hd) * 0.75));
            const ang = hd > 0.01 ? Math.atan2(hdy, hdx) : ((a.id || i) * 1.3);
            a.x = clamp(a.x + Math.cos(ang) * push, ARENA_BOX.minX, ARENA_BOX.maxX);
            a.y = clamp(a.y + Math.sin(ang) * push, ARENA_BOX.minY, ARENA_BOX.maxY);
          }
        }
        if (hasObs) {
          const aRad = clamp((a.size || 110) * 0.22, 18, 36);
          const aSafe = this.resolveObstacleCollision(a.x, a.y, aRad);
          a.x = aSafe.x;
          a.y = aSafe.y;
        }
      }
    }

    triggerBossSignatureAttack(boss, forcedPattern = null) {
      const id = boss.bossData?.id || "SkeletonKing";
      const pattern = typeof forcedPattern === "number"
        ? (((forcedPattern % 3) + 3) % 3)
        : ((boss.bossSigIndex || 0) % 3);
      boss.bossSigIndex = (boss.bossSigIndex || 0) + 1;
      boss.anim = "special";
      boss.animTimer = 0;
      boss.animLockTimer = 0.85;
      const sx = boss.x;
      const sy = boss.y - 68;
      const baseAng = Math.atan2((this.hero.y - 42) - sy, this.hero.x - sx);
      const groundAng = Math.atan2(this.hero.y - boss.y, this.hero.x - boss.x);
      const p2 = Boolean(boss.phase2);

      if (id === "SkeletonKing") {
        if (pattern === 0) {
          // P0: Rozległe Cięcie (Cone + Phase 2 delayed 2nd sweep)
          this.hazardZones.push({
            x: boss.x, y: boss.y,
            shape: "cone",
            angle: groundAng,
            halfArc: 1.25,
            radius: 255,
            charge: 0,
            duration: 0.90,
            dmg: Math.round(boss.dmg * 1.75),
            statusOnHit: "bleed",
            vfxOnBoom: "corpse_boom",
            playBoom: true,
            sourceEnemy: boss,
            label: "⚔️ ROZLEGŁE CIĘCIE",
            color: "#c4b5fd"
          });
          if (p2) {
            this.hazardZones.push({
              x: boss.x, y: boss.y,
              shape: "cone",
              angle: groundAng + 0.36,
              halfArc: 1.25,
              radius: 255,
              charge: 0,
              duration: 1.45,
              dmg: Math.round(boss.dmg * 1.65),
              statusOnHit: "bleed",
              vfxOnBoom: "corpse_boom",
              playBoom: true,
              sourceEnemy: boss,
              hideLabel: true,
              label: "⚔️ PODWÓJNE CIĘCIE KRÓLA!",
              color: "#e879f9"
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "⚔️ ROZLEGŁE CIĘCIE!", "#c4b5fd", 22, 1.4);
        } else if (pattern === 1) {
          // P1: Kościana Nowa (10 piercing bone spears 360°, 14 in Phase 2)
          const count = p2 ? 14 : 10;
          const volleyId = `sk_nova_${this.nextId++}`;
          for (let i = 0; i < count; i++) {
            const ang = baseAng + (i / count) * Math.PI * 2;
            this.projectiles.push({
              from: "enemy", sourceEnemy: boss, volleyId, x: sx, y: sy,
              vx: Math.cos(ang) * 335, vy: Math.sin(ang) * 335,
              dmg: Math.round(boss.dmg * 0.95), color: "#c4b5fd", radius: 12,
              pierce: true,
              sprite: "img/projectiles/arrow01.png", statusOnHit: "bleed", life: 3.2
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "💀 KOŚCIANA NOWA!", "#c4b5fd", 22, 1.4);
        } else {
          // P2: Falanga Krypty (summon up to 3 adds respecting max 6 live non-boss cap + 2 Bone Tomb circles)
          const liveAdds = this.enemies.filter((o) => o && o.hp > 0 && o.rarity !== "boss").length;
          const room = Math.max(0, 6 - liveAdds);
          const toSpawn = Math.min(3, room);
          for (let k = 0; k < toSpawn; k++) {
            const ang = (k / Math.max(1, toSpawn)) * Math.PI * 2 + this.rng() * 0.6;
            const rawAx = clamp(boss.x + Math.cos(ang) * 145, ARENA_BOX.minX + 50, ARENA_BOX.maxX - 50);
            const rawAy = clamp(boss.y + Math.sin(ang) * 95, ARENA_BOX.minY + 40, ARENA_BOX.maxY - 40);
            const safeAdd = this.resolveObstacleCollision(rawAx, rawAy, 28, { ignoreCages: true });
            const archKey = k === 0 ? "tomb_wraith" : "crypt_guard";
            const add = this.spawnEnemy(archKey, k === 0 && p2 ? "magic" : "normal", safeAdd.x, safeAdd.y);
            if (add) add.enteredArena = true;
          }
          for (let k = 0; k < 2; k++) {
            const leadX = this.hero.x + (this.hero.vx || 0) * 0.45 + (k === 0 ? -75 : 75);
            const leadY = this.hero.y + (this.hero.vy || 0) * 0.45 + (k === 0 ? -35 : 35);
            this.hazardZones.push({
              x: clamp(leadX, ARENA_BOX.minX + 50, ARENA_BOX.maxX - 50),
              y: clamp(leadY, ARENA_BOX.minY + 40, ARENA_BOX.maxY - 40),
              shape: "circle",
              radius: 95, charge: 0, duration: 1.45,
              dmg: Math.round(boss.dmg * 1.65),
              statusOnHit: "bleed",
              vfxOnBoom: "arcane_nova",
              playBoom: true,
              sourceEnemy: boss,
              hideLabel: k > 0,
              label: "💀 FALANGA KRYPTY",
              color: "#c4b5fd"
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "🛡️ FALANGA KRYPTY!", "#c4b5fd", 22, 1.4);
        }
      } else if (id === "MagmaColossus") {
        if (pattern === 0) {
          // P0: Skok Magmowy (predictive slam ring, magma pool, boss leaps onto impact spot; Phase 2 spawns 2 staggered slams)
          const rawJx = clamp(this.hero.x + (this.hero.vx || 0) * 0.35, ARENA_BOX.minX + 75, ARENA_BOX.maxX - 75);
          const rawJy = clamp(this.hero.y + (this.hero.vy || 0) * 0.35, ARENA_BOX.minY + 65, ARENA_BOX.maxY - 65);
          const safeJump = this.resolveObstacleCollision(rawJx, rawJy, 44, { ignoreCages: true });
          this.spawnBurst(boss.x, boss.y - 45, "#fb923c", 14);
          boss.x = safeJump.x;
          boss.y = safeJump.y;
          boss.facing = this.hero.x >= boss.x ? 1 : -1;
          this.hazardZones.push({
            x: safeJump.x, y: safeJump.y,
            shape: "circle",
            radius: 145, charge: 0, duration: 0.95,
            dmg: Math.round(boss.dmg * 1.75),
            statusOnHit: "burn",
            leaveMagmaPool: true,
            vfxOnBoom: "meteor_drop",
            playBoom: true,
            sourceEnemy: boss,
            label: "🌋 SKOK MAGMOWY",
            color: "#fb923c"
          });
          if (p2) {
            const rawJx2 = clamp(this.hero.x + (this.hero.vx || 0) * 0.55 + (this.rng() - 0.5) * 90, ARENA_BOX.minX + 75, ARENA_BOX.maxX - 75);
            const rawJy2 = clamp(this.hero.y + (this.hero.vy || 0) * 0.55 + (this.rng() - 0.5) * 60, ARENA_BOX.minY + 65, ARENA_BOX.maxY - 65);
            const safeJump2 = this.resolveObstacleCollision(rawJx2, rawJy2, 44, { ignoreCages: true });
            this.hazardZones.push({
              x: safeJump2.x, y: safeJump2.y,
              shape: "circle",
              radius: 145, charge: 0, duration: 1.50,
              dmg: Math.round(boss.dmg * 1.75),
              statusOnHit: "burn",
              leaveMagmaPool: true,
              vfxOnBoom: "meteor_drop",
              playBoom: true,
              sourceEnemy: boss,
              hideLabel: true,
              label: "🌋 PODWÓJNY SKOK MAGMOWY",
              color: "#fb923c"
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "🌋 SKOK MAGMOWY!", "#fb923c", 22, 1.4);
        } else if (pattern === 1) {
          // P1: Fala Magmy (donut ring — safe inside d < 112 OR outside d > 265!)
          this.hazardZones.push({
            x: boss.x, y: boss.y,
            shape: "donut",
            innerRadius: 112,
            radius: 265,
            charge: 0, duration: 1.0,
            dmg: Math.round(boss.dmg * 1.75),
            statusOnHit: "burn",
            vfxOnBoom: "fire_wave",
            playBoom: true,
            sourceEnemy: boss,
            label: "🔥 FALA MAGMY — WEJDŹ DO ŚRODKA!",
            color: "#fb923c"
          });
          this.addFloatingText(boss.x, boss.y - 185, "🔥 FALA MAGMY!", "#fb923c", 22, 1.4);
        } else {
          // P2: Erupcja Szczeliny (4 staggered blasts along hero vector; Phase 2 adds ±28° side prongs)
          const dirs = p2 ? [groundAng, groundAng - 0.49, groundAng + 0.49] : [groundAng];
          for (let dIdx = 0; dIdx < dirs.length; dIdx++) {
            const ang = dirs[dIdx];
            for (let k = 1; k <= 4; k++) {
              this.hazardZones.push({
                x: clamp(boss.x + Math.cos(ang) * k * 125, ARENA_BOX.minX + 60, ARENA_BOX.maxX - 60),
                y: clamp(boss.y + Math.sin(ang) * k * 95, ARENA_BOX.minY + 50, ARENA_BOX.maxY - 50),
                shape: "circle",
                radius: 90, charge: 0, duration: 0.90 + k * 0.22,
                dmg: Math.round(boss.dmg * 1.65),
                statusOnHit: "burn",
                vfxOnBoom: "barrel_explosion",
                playBoom: true,
                sourceEnemy: boss,
                hideLabel: !(dIdx === 0 && k === 2),
                label: "🌋 ERUPCJA SZCZELINY",
                color: "#fb923c"
              });
            }
          }
          this.addFloatingText(boss.x, boss.y - 185, "🌋 ERUPCJA SZCZELINY!", "#fb923c", 22, 1.4);
        }
      } else if (id === "ShadowGargoyle") {
        if (pattern === 0) {
          // P0: Skok-Cięcie Cienia (blink to hero flank + telegraphed cone slash; Phase 2 adds circular follow-up slam)
          const flankAng = groundAng + (this.rng() < 0.5 ? 1.45 : -1.45);
          const rawBx = clamp(this.hero.x + Math.cos(flankAng) * 125, ARENA_BOX.minX + 90, ARENA_BOX.maxX - 90);
          const rawBy = clamp(this.hero.y + Math.sin(flankAng) * 90, ARENA_BOX.minY + 60, ARENA_BOX.maxY - 60);
          const safeBlink = this.resolveObstacleCollision(rawBx, rawBy, 44, { ignoreCages: true });
          this.spawnBurst(boss.x, boss.y - 50, "#a855f7", 14);
          boss.x = safeBlink.x;
          boss.y = safeBlink.y;
          boss.facing = this.hero.x >= boss.x ? 1 : -1;
          const slashAng = Math.atan2(this.hero.y - boss.y, this.hero.x - boss.x);
          this.hazardZones.push({
            x: boss.x, y: boss.y,
            shape: "cone",
            angle: slashAng,
            halfArc: 1.05,
            radius: 215,
            charge: 0, duration: 0.78,
            dmg: Math.round(boss.dmg * 1.75),
            statusOnHit: "bleed",
            vfxOnBoom: "corpse_boom",
            playBoom: true,
            sourceEnemy: boss,
            label: "🦇 SKOK-CIĘCIE CIENIA",
            color: "#d8b4fe"
          });
          if (p2) {
            this.hazardZones.push({
              x: boss.x, y: boss.y,
              shape: "circle",
              radius: 135, charge: 0, duration: 1.28,
              dmg: Math.round(boss.dmg * 1.60),
              statusOnHit: "chill",
              vfxOnBoom: "arcane_nova",
              playBoom: true,
              sourceEnemy: boss,
              hideLabel: true,
              label: "🌑 UDERZENIE CIENIA",
              color: "#a855f7"
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "🦇 SKOK-CIĘCIE CIENIA!", "#d8b4fe", 22, 1.4);
        } else if (pattern === 1) {
          // P1: Krwawe Pierścienie (3 pulsing blood circles around hero with boss lifesteal; 4 in Phase 2)
          const count = p2 ? 4 : 3;
          for (let k = 0; k < count; k++) {
            const ang = (k / count) * Math.PI * 2 + this.rng() * 0.5;
            const distOff = k === 0 ? 30 : 120;
            this.hazardZones.push({
              x: clamp(this.hero.x + Math.cos(ang) * distOff, ARENA_BOX.minX + 60, ARENA_BOX.maxX - 60),
              y: clamp(this.hero.y + Math.sin(ang) * distOff * 0.78, ARENA_BOX.minY + 50, ARENA_BOX.maxY - 50),
              shape: "circle",
              radius: 105, charge: 0, duration: 1.20 + k * 0.14,
              dmg: Math.round(boss.dmg * 1.55),
              statusOnHit: "bleed",
              lifestealBoss: true,
              vfxOnBoom: "corpse_boom",
              playBoom: true,
              sourceEnemy: boss,
              hideLabel: k > 0,
              label: "🩸 KRWAWE PIERŚCIENIE",
              color: "#e11d48"
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "🩸 KRWAWE PIERŚCIENIE!", "#fb7185", 22, 1.4);
        } else {
          // P2: Rój Nietoperzy (fan of 7 fast shadow bolts across 110° cone with velocity lead; 10 in Phase 2)
          const count = p2 ? 10 : 7;
          const volleyId = `sg_bats_${this.nextId++}`;
          const totalCone = (110 * Math.PI) / 180;
          const spd = 415;
          const leadT = clamp(dist(boss.x, boss.y, this.hero.x, this.hero.y) / spd * 0.55, 0.08, 0.42);
          const aimX = this.hero.x + (this.hero.vx || 0) * leadT;
          const aimY = (this.hero.y - 42) + (this.hero.vy || 0) * leadT;
          const leadAng = Math.atan2(aimY - sy, aimX - sx);
          for (let i = 0; i < count; i++) {
            const frac = count > 1 ? (i / (count - 1) - 0.5) : 0;
            const ang = leadAng + frac * totalCone;
            this.projectiles.push({
              from: "enemy", sourceEnemy: boss, volleyId, x: sx, y: sy,
              vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
              dmg: Math.round(boss.dmg * 0.92), color: "#d8b4fe", radius: 11,
              statusOnHit: "chill", life: 3.0
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "🦇 RÓJ NIETOPERZY!", "#d8b4fe", 22, 1.4);
        }
      } else if (id === "Ignis") {
        if (pattern === 0) {
          // P0: Fala Kowadła (4 seismic lane beams in + cross; Phase 2 adds diagonal × lanes)
          const plusAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
          for (let k = 0; k < plusAngles.length; k++) {
            this.hazardZones.push({
              x: boss.x, y: boss.y,
              shape: "lane",
              angle: plusAngles[k],
              length: 360,
              halfWidth: 38,
              charge: 0, duration: 0.95,
              dmg: Math.round(boss.dmg * 1.75),
              statusOnHit: "sunder",
              vfxOnBoom: "fire_wave",
              playBoom: true,
              sourceEnemy: boss,
              hideLabel: k > 0,
              label: "🔨 FALA KOWADŁA",
              color: "#f59e0b"
            });
          }
          if (p2) {
            const diagAngles = [Math.PI / 4, (3 * Math.PI) / 4, (-3 * Math.PI) / 4, -Math.PI / 4];
            for (let k = 0; k < diagAngles.length; k++) {
              this.hazardZones.push({
                x: boss.x, y: boss.y,
                shape: "lane",
                angle: diagAngles[k],
                length: 360,
                halfWidth: 38,
                charge: 0, duration: 1.55,
                dmg: Math.round(boss.dmg * 1.70),
                statusOnHit: "sunder",
                vfxOnBoom: "fire_wave",
                playBoom: true,
                sourceEnemy: boss,
                hideLabel: true,
                label: "🔨 KRZYŻOWY WSTRZĄS",
                color: "#ef4444"
              });
            }
          }
          this.addFloatingText(boss.x, boss.y - 185, "🔨 FALA KOWADŁA!", "#f59e0b", 22, 1.4);
        } else if (pattern === 1) {
          // P1: Łańcuch Kuźni (fast glowing chain projectile speed 540, pullHeroToBoss on unguarded hit -> Anvil Smash)
          const offsets = p2 ? [-0.24, 0, 0.24] : [0];
          const volleyId = `ig_chain_${this.nextId++}`;
          for (const off of offsets) {
            const ang = baseAng + off;
            this.projectiles.push({
              from: "enemy", sourceEnemy: boss, volleyId, x: sx, y: sy,
              vx: Math.cos(ang) * 540, vy: Math.sin(ang) * 540,
              dmg: Math.round(boss.dmg * 1.05),
              color: "#fbbf24", radius: 15,
              pullHeroToBoss: true,
              anvilFollowup: true,
              statusOnHit: "burn",
              life: 2.4
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "⛓️ ŁAŃCUCH KUŹNI!", "#fbbf24", 22, 1.4);
        } else {
          // P2: Dysze Pieca (2 opposite sweeping flame enemyLasers anchored to Ignis; Phase 2 spawns 3 jets 120° apart)
          const count = p2 ? 3 : 2;
          const sweepRad = (155 * Math.PI) / 180;
          const dur = 2.1;
          for (let k = 0; k < count; k++) {
            const sAng = baseAng + (k * Math.PI * 2) / count;
            this.enemyLasers.push({
              sourceEnemy: boss,
              anchorToSource: true,
              anchorOffsetY: -68,
              x: sx, y: sy,
              x1: sx, y1: sy,
              angle: sAng,
              startAngle: sAng,
              endAngle: sAng + sweepRad,
              range: 330,
              width: 24,
              dmg: Math.round(boss.dmg * 1.15),
              color: "#fb923c",
              element: "fire",
              statusOnHit: "burn",
              life: dur,
              maxLife: dur,
              hitTick: 0
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "🔥 DYSZE PIECA!", "#fb923c", 22, 1.4);
        }
      } else {
        // UfoLichwaly
        if (pattern === 0) {
          // P0: Siatka Laserowa (2 scissor-sweeping cyan enemyLasers, range 520, 1.5s; Phase 2 spawns 4 rotating pulsar beams)
          const dur = 1.5;
          if (!p2) {
            this.enemyLasers.push({
              sourceEnemy: boss,
              anchorToSource: true,
              anchorOffsetY: -68,
              x: sx, y: sy, x1: sx, y1: sy,
              angle: baseAng - 0.85,
              startAngle: baseAng - 0.85,
              endAngle: baseAng + 0.45,
              range: 520, width: 22,
              dmg: Math.round(boss.dmg * 1.15),
              color: "#38bdf8", element: "lightning", statusOnHit: "shock",
              life: dur, maxLife: dur, hitTick: 0
            });
            this.enemyLasers.push({
              sourceEnemy: boss,
              anchorToSource: true,
              anchorOffsetY: -68,
              x: sx, y: sy, x1: sx, y1: sy,
              angle: baseAng + 0.85,
              startAngle: baseAng + 0.85,
              endAngle: baseAng - 0.45,
              range: 520, width: 22,
              dmg: Math.round(boss.dmg * 1.15),
              color: "#22d3ee", element: "lightning", statusOnHit: "shock",
              life: dur, maxLife: dur, hitTick: 0
            });
          } else {
            for (let k = 0; k < 4; k++) {
              const sAng = baseAng + (k * Math.PI) / 2;
              this.enemyLasers.push({
                sourceEnemy: boss,
                anchorToSource: true,
                anchorOffsetY: -68,
                x: sx, y: sy, x1: sx, y1: sy,
                angle: sAng,
                startAngle: sAng,
                endAngle: sAng + 1.85,
                range: 520, width: 22,
                dmg: Math.round(boss.dmg * 1.15),
                color: k % 2 === 0 ? "#38bdf8" : "#22d3ee", element: "lightning", statusOnHit: "shock",
                life: dur, maxLife: dur, hitTick: 0
              });
            }
          }
          this.addFloatingText(boss.x, boss.y - 185, "🛰️ SIATKA LASEROWA!", "#38bdf8", 22, 1.4);
        } else if (pattern === 1) {
          // P1: Studnia Grawitacji (circle hazard at boss r:175, pullHero during charge, shock + arcane_nova)
          this.hazardZones.push({
            x: boss.x, y: boss.y,
            shape: "circle",
            radius: 175, charge: 0, duration: 1.35,
            pullHero: true,
            pullStrength: p2 ? 195 : 155,
            dmg: Math.round(boss.dmg * 1.75),
            statusOnHit: "shock",
            vfxOnBoom: "arcane_nova",
            playBoom: true,
            sourceEnemy: boss,
            label: "🌀 STUDNIA GRAWITACJI",
            color: "#38bdf8"
          });
          this.addFloatingText(boss.x, boss.y - 185, "🌀 STUDNIA GRAWITACJI!", "#38bdf8", 22, 1.4);
        } else {
          // P2: Deszcz Meteorów (6 velocity-led orbital strikes r:92; Phase 2 fires 8 strikes + 8-orb Plasma Ring)
          const strikes = p2 ? 8 : 6;
          for (let k = 0; k < strikes; k++) {
            const dur = 1.0 + k * 0.22;
            const leadT = Math.min(0.65, dur * 0.38);
            const tx = clamp(this.hero.x + (this.hero.vx || 0) * leadT + (this.rng() - 0.5) * 140, ARENA_BOX.minX + 60, ARENA_BOX.maxX - 60);
            const ty = clamp(this.hero.y + (this.hero.vy || 0) * leadT + (this.rng() - 0.5) * 95, ARENA_BOX.minY + 50, ARENA_BOX.maxY - 50);
            this.hazardZones.push({
              x: tx, y: ty,
              shape: "circle",
              radius: 92, charge: 0, duration: dur,
              dmg: Math.round(boss.dmg * 1.55),
              statusOnHit: "burn",
              cometDrop: true,
              vfxOnBoom: "meteor_drop",
              playBoom: true,
              sourceEnemy: boss,
              hideLabel: k > 0,
              label: "☄️ DESZCZ METEORÓW",
              color: "#38bdf8"
            });
          }
          if (p2) {
            const volleyId = `ufo_ring_${this.nextId++}`;
            for (let i = 0; i < 8; i++) {
              const ang = (i / 8) * Math.PI * 2;
              this.projectiles.push({
                from: "enemy", sourceEnemy: boss, volleyId, x: sx, y: sy,
                vx: Math.cos(ang) * 315, vy: Math.sin(ang) * 315,
                dmg: Math.round(boss.dmg * 0.92), color: "#22d3ee", radius: 12,
                statusOnHit: "shock", life: 3.4
              });
            }
          }
          this.addFloatingText(boss.x, boss.y - 185, "☄️ DESZCZ METEORÓW!", "#38bdf8", 22, 1.4);
        }
      }
      this.playSound("totem_spawn");
    }

    updateTotems(dt, st) {
      for (let i = this.totems.length - 1; i >= 0; i--) {
        const tm = this.totems[i];
        tm.life -= dt;
        if (tm.hitFlash > 0) tm.hitFlash = Math.max(0, tm.hitFlash - dt);
        if (tm.life <= 0 || tm.hp <= 0) {
          this.totems.splice(i, 1);
          continue;
        }
        tm.pulseTimer -= dt;
        if (tm.pulseTimer <= 0) {
          tm.pulseTimer = tm.pulseInterval || 2.2;
          this.particles.push({ kind: "ring", x: tm.x, y: tm.y - 16, radius: 14, maxRadius: tm.radius, color: tm.color, life: 0.4, maxLife: 0.4 });
          if (dist(this.hero.x, this.hero.y, tm.x, tm.y) <= tm.radius) {
            this.lightningBolts.push({ x1: tm.x, y1: tm.y - 48, x2: this.hero.x, y2: this.hero.y - 44, color: tm.color, life: 0.25, maxLife: 0.25 });
            const dealt = this.damageHero(tm.dmg, tm.status === "chill" ? "cold" : "lightning", true, false, tm);
            if (this.state !== "running" && this.state !== "altar") return;
            if (dealt > 0 && tm.status === "shock") this.hero.shockTimer = Math.max(this.hero.shockTimer || 0, 2.5);
            if (dealt > 0 && tm.status === "chill") this.hero.chillTimer = Math.max(this.hero.chillTimer || 0, 2.2);
          }
        }
      }
    }

    performEnemyAttack(e) {
      let dmg = e.dmg;
      if (e._commanderBuff && e._commanderBuff.dmgMul) dmg = Math.round(dmg * e._commanderBuff.dmgMul);
      if (e.mods.some((m) => m.id === "angry") && e.hp < e.maxHp * 0.5) dmg = Math.round(dmg * 1.38);
      if (e._isBerserk) dmg = Math.round(dmg * 1.25);

      // Magma Salamander: lob lava mortar hazardZone with splash fire pool
      if (e.behavior && e.behavior.isMortar) {
        const tx = clamp(this.hero.x, ARENA_BOX.minX + 35, ARENA_BOX.maxX - 35);
        const ty = clamp(this.hero.y, ARENA_BOX.minY + 35, ARENA_BOX.maxY - 35);
        this.hazardZones.push({
          x: tx, y: ty,
          radius: e.behavior.splashRadius || 72,
          charge: 0,
          duration: e.behavior.mortarDurationSec || 1.0,
          dmg: Math.round(dmg * 1.25),
          vfxKey: "fire_wave",
          spawnFirePool: true,
          firePoolSec: e.behavior.firePoolSec || 3.2,
          label: "🌋 MOŹDZIERZ LAWY!",
          color: "#fb923c"
        });
        return;
      }

      // UfoLichwaly basic ranged plasma bolt (matches baseRange 260!) with 60% Velocity-Lead
      if (e.rarity === "boss" && e.bossData && e.bossData.id === "UfoLichwaly") {
        const sx = e.x, sy = e.y - e.size * 0.44;
        const pSpd = 375;
        const dHero = Math.hypot(this.hero.x - sx, (this.hero.y - 42) - sy);
        const tLead = clamp(dHero / pSpd, 0, 0.85) * 0.60;
        const aimX = clamp(this.hero.x + (this.hero.vx || 0) * tLead, ARENA_BOX.minX, ARENA_BOX.maxX);
        const aimY = clamp(this.hero.y + (this.hero.vy || 0) * tLead, ARENA_BOX.minY, ARENA_BOX.maxY);
        const ang = Math.atan2((aimY - 42) - sy, aimX - sx);
        this.projectiles.push({
          from: "enemy", sourceEnemy: e, x: sx, y: sy,
          vx: Math.cos(ang) * pSpd, vy: Math.sin(ang) * pSpd,
          dmg, color: "#38bdf8", radius: 12, statusOnHit: "shock", life: 3.4
        });
        return;
      }

      if (e.role === "ranged" || e.role === "caster" || e.role === "buffer" || e.role === "totem_summoner" || e.role === "cage_architect") {
        const sx = e.x + e.facing * 20, sy = e.y - e.size * 0.42;
        const pSpd = Math.max(80, e.projSpeed || 260);
        const dHero = Math.hypot(this.hero.x - sx, (this.hero.y - 42) - sy);
        const tLead = clamp(dHero / pSpd, 0, 0.85) * 0.60;
        const aimX = clamp(this.hero.x + (this.hero.vx || 0) * tLead, ARENA_BOX.minX, ARENA_BOX.maxX);
        const aimY = clamp(this.hero.y + (this.hero.vy || 0) * tLead, ARENA_BOX.minY, ARENA_BOX.maxY);
        const baseAng = Math.atan2((aimY - 42) - sy, aimX - sx);
        const fanCount = (e.behavior && e.behavior.fanCount) || 1;
        const fanSpread = (e.behavior && e.behavior.fanSpreadRad) || 0.48;
        const projLifesteal = (e.behavior && e.behavior.lifestealRatio) || ((e._commanderBuff && e._commanderBuff.lifestealRatio) || 0);
        for (let fi = 0; fi < fanCount; fi++) {
          const offset = fanCount > 1 ? ((fi / (fanCount - 1)) - 0.5) * fanSpread : 0;
          const ang = baseAng + offset;
          this.projectiles.push({
            from: "enemy", sourceEnemy: e, x: sx, y: sy,
            vx: Math.cos(ang) * e.projSpeed, vy: Math.sin(ang) * e.projSpeed,
            dmg: fanCount > 1 ? Math.max(2, Math.round(dmg * 0.72)) : dmg,
            color: e.projColor || "#e2e8f0", radius: 12,
            sprite: e.projSprite || null,
            lifestealRatio: projLifesteal,
            statusOnHit: e.statusOnHit || (this.getMapTotals().burnHits ? "burn" : null),
            life: 3.6
          });
        }
        // Blood Cultist: heal an active Commander in blood aura!
        if (e.behavior && e.behavior.healCommanderPct > 0) {
          let hurtCmd = null;
          for (const c of this.enemies) {
            if (c && c.hp > 0 && c.role === "commander" && c.hp < c.maxHp) {
              if (!hurtCmd || (c.hp / c.maxHp) < (hurtCmd.hp / hurtCmd.maxHp)) hurtCmd = c;
            }
          }
          if (hurtCmd) {
            const healAmt = Math.max(5, Math.round(hurtCmd.maxHp * e.behavior.healCommanderPct));
            hurtCmd.hp = Math.min(hurtCmd.maxHp, hurtCmd.hp + healAmt);
            this.spawnBurst(hurtCmd.x, hurtCmd.y - 28, "#f43f5e", 6);
            this.addFloatingText(hurtCmd.x, hurtCmd.y - hurtCmd.size * 0.75, `+${healAmt} ❤️`, "#fda4af", 15, 0.9);
          }
        }
      } else {
        const hitDmg = e.rarity === "boss" ? Math.max(1, Math.round(dmg * 0.72)) : dmg;
        const dealt = this.damageHero(hitDmg, "physical", true, false, e);
        if (dealt > 0 && (e.statusOnHit === "burn" || this.getMapTotals().burnHits)) {
          this.hero.burnTimer = 3.0; this.hero.burnDps = Math.max(2, Math.round(dmg * 0.18));
        }
        if (dealt > 0 && e.statusOnHit === "poison") {
          this.hero.poisonTimer = 3.2; this.hero.poisonDps = Math.max(2, Math.round(dmg * 0.18));
        }
        if (dealt > 0 && e.statusOnHit === "bleed") {
          this.hero.bleedTimer = 3.2; this.hero.bleedDps = Math.max(2, Math.round(dmg * 0.20));
        }
        if (dealt > 0 && e.statusOnHit === "sunder") {
          this.hero.sunderTimer = 3.5;
        }
        if (dealt > 0 && e.statusOnHit === "chill") {
          this.hero.chillTimer = Math.max(this.hero.chillTimer || 0, 2.2);
        }
        if (dealt > 0 && e.statusOnHit === "shock") {
          this.hero.shockTimer = Math.max(this.hero.shockTimer || 0, 2.4);
        }
        const cmdLs = (e._commanderBuff && e._commanderBuff.lifestealRatio) || 0;
        if (dealt > 0 && (e.mods.some((m) => m.id === "vampiric") || cmdLs > 0)) {
          const healMul = e.poisonStacks > 0 ? 0.65 : 1.0;
          const lsRatio = Math.max(e.mods.some((m) => m.id === "vampiric") ? 0.3 : 0, cmdLs);
          e.hp = Math.min(e.maxHp, e.hp + Math.round(dealt * lsRatio * healMul));
        }
      }
    }

    damageHero(rawDmg, element = "physical", canTriggerHit = true, isDot = false, attacker = null) {
      if (this.hero.invulnTimer > 0 || rawDmg <= 0) return 0;
      let st = this.getHeroStats();
      // v0.8.0 Dagger Passive (+15% Evasion on direct hits — assassin survival compensation for no offhand!)
      if (!isDot && (st.evasionPct || 0) > 0 && this.rng() < st.evasionPct) {
        this.addFloatingText(this.hero.x, this.hero.y - 110, "💨 UNIK!", "#67e8f9", 18, 0.85);
        this.playSound("evade_whoosh");
        this.spawnBurst(this.hero.x, this.hero.y - 36, "#67e8f9", 6);
        return 0;
      }
      let dmg = rawDmg * (1 - st.dmgReduction) * (st.dmgTakenMul || 1.0);
      if ((this.hero.shockTimer || 0) > 0) dmg *= 1.22;
      if (!isDot && this.hero.guardActive > 0) {
        const windowDur = this.hero.guardWindowDuration || 0.55;
        const parryWin = this.hero.guardParryWindow || 0.26;
        const elapsed = Number.isFinite(this.hero.guardElapsed)
          ? this.hero.guardElapsed
          : Math.max(0, windowDur - this.hero.guardActive);
        const canPerfectParry = elapsed <= parryWin && (!this.hero.guardBlockedHit || (this.hero.guardGraceTimer || 0) > 0);
        if (canPerfectParry) {
          dmg *= 0.10; // 90% damage reduction on Perfect Parry
          if (!this.hero.guardBlockedHit) {
            this.hero.guardBlockedHit = true;
            this.hero.guardGraceTimer = 0.12;
            this.hero.guardCd = Math.max(3.0, (this.hero.guardCd || 0) * 0.65);
            this.hero.counterBuff = 3.5;
            this.hero.counterDmgBonus = 0.35;
            this.hero.counterCritBonus = 12;
            this.hero.barrier = Math.min(this.hero.maxHp * 0.35, this.hero.barrier + Math.round(this.hero.maxHp * 0.10));
            if (attacker && attacker.rarity !== "boss") {
              attacker.stunTimer = Math.max(attacker.stunTimer || 0, 0.9);
            } else if (attacker && attacker.rarity === "boss") {
              attacker.staggerTimer = Math.max(attacker.staggerTimer || 0, 0.4);
            }
            for (const e of this.enemies) {
              if (!e || e.hp <= 0 || e.rarity === "boss") continue;
              if (dist(this.hero.x, this.hero.y, e.x, e.y) <= 105) {
                const pushDir = e.x >= this.hero.x ? 1 : -1;
                e.x = clamp(e.x + pushDir * 85, ARENA_BOX.minX + 10, ARENA_BOX.maxX - 10);
              }
            }
            this.hitstopTimer = Math.max(this.hitstopTimer || 0, 0.045);
            this.particles.push({ kind: "ring", x: this.hero.x, y: this.hero.y - 25, radius: 18, maxRadius: 105, color: "#facc15", life: 0.36, maxLife: 0.36 });
            this.spawnBurst(this.hero.x, this.hero.y - 28, "#fef08a", 14);
            this.triggerShake(0.18, 5);
            this.playSound("block");
            this.playSound("crit");
            this.addFloatingText(this.hero.x, this.hero.y - 120, "⚡ IDEALNA PARADA!", "#facc15", 21, 1.25);
          } else {
            this.addFloatingText(this.hero.x, this.hero.y - 108, "🛡️ ZABLOKOWANO!", "#facc15", 18, 0.9);
            this.playSound("block");
          }
        } else {
          this.hero.guardHitsTaken = (this.hero.guardHitsTaken || 0) + 1;
          const stdDr = Math.max(0.25, 0.55 - (this.hero.guardHitsTaken - 1) * 0.15);
          dmg *= (1 - stdDr); // Standard Guard & Overwhelmed Break: 55% -> 40% -> 25% DR!
          if (!this.hero.guardBlockedHit) {
            this.hero.guardBlockedHit = true;
            this.hero.barrier = Math.min(this.hero.maxHp * 0.35, this.hero.barrier + Math.round(this.hero.maxHp * 0.04));
            this.hero.counterBuff = 2.0;
            this.hero.counterDmgBonus = 0.15;
            this.hero.counterCritBonus = 0;
          }
          const breakMsg = this.hero.guardHitsTaken >= 3 ? "🛡️ PRZECIĄŻONY BLOK!" : "🛡️ ZABLOKOWANO!";
          this.addFloatingText(this.hero.x, this.hero.y - 108, breakMsg, this.hero.guardHitsTaken >= 3 ? "#fb923c" : "#38bdf8", 18, 0.9);
          this.playSound("block");
        }
      }
      dmg = Math.max(isDot ? 0 : 1, Math.round(dmg));
      if (dmg <= 0) return 0;

      let rem = dmg;
      if (this.hero.barrier > 0) {
        const abs = Math.min(this.hero.barrier, rem);
        this.hero.barrier -= abs;
        rem -= abs;
      }
      if (rem > 0) {
        this.hero.hp = Math.max(0, this.hero.hp - rem);
        if (!isDot) {
          this.addFloatingText(this.hero.x + (this.rng() - 0.5) * 24, this.hero.y - 90, `-${rem}`, "#f87171", 17, 0.85);
          if (rem >= this.hero.maxHp * 0.08) {
            this.setHeroAnim("hurt", 0.24);
            this.triggerShake(0.14, 4);
          }
        }
        // World Unique: Pancerz Twojego Taty (tata_iron_will) — < 45% HP emergency barrier + knockback wave (10s CD)
        if (this.hero.hp > 0 && this.hero.hp < this.hero.maxHp * 0.45 && (this.hero.tataGuardCd || 0) <= 0 && this._hasEquippedUnique("zbroja_twojego_taty_prime")) {
          this.hero.tataGuardCd = 10.0;
          const barGain = Math.round(this.hero.maxHp * 0.35);
          this.hero.barrier = Math.min(this.hero.maxHp * 0.35, Math.max(this.hero.barrier || 0, barGain));
          const waveDmg = Math.max(8, Math.round(this.hero.maxHp * 0.14));
          for (const e of [...this.enemies]) {
            if (!e || e.hp <= 0) continue;
            const d = dist(this.hero.x, this.hero.y, e.x, e.y);
            if (d <= 220) {
              const pushDir = e.x >= this.hero.x ? 1 : -1;
              e.vx += pushDir * 240;
              e.stunTimer = Math.max(e.stunTimer || 0, e.rarity === "boss" ? 0.35 : 0.75);
              this.damageEnemy(e, waveDmg, { element: "physical", allowCrit: false, source: "tata_shockwave" }, st);
            }
          }
          this.particles.push({ kind: "ring", x: this.hero.x, y: this.hero.y - 24, radius: 22, maxRadius: 220, color: "#facc15", life: 0.45, maxLife: 0.45 });
          this.spawnBurst(this.hero.x, this.hero.y - 24, "#fde047", 16);
          this.playSound("block");
          this.addFloatingText(this.hero.x, this.hero.y - 125, "🛡️ TWARDY JAK TATA!", "#facc15", 20, 1.35);
        }
      }

      if (canTriggerHit) this.fireTrigger("trig_hit", st, attacker || this.pickTarget());
      if (this.hero.hp <= 0) this.handleHeroDeath();
      return rem;
    }

    handleHeroDeath() {
      this.portals = Math.max(0, this.portals - 1);
      this.portalsLostThisMap = (this.portalsLostThisMap || 0) + 1;
      this.setHeroAnim("death", 0.8);
      this.triggerShake(0.35, 8);
      this.playSound("gameover");
      this.hazardZones = [];
      this.projectiles = [];
      for (const e of this.enemies) {
        if (dist(e.x, e.y, this.hero.x, this.hero.y) < 320) {
          const awayDir = e.x >= this.hero.x ? 1 : -1;
          e.x = clamp(e.x + awayDir * 280, ARENA_BOX.minX + 10, ARENA_BOX.maxX - 10);
          e.enteredArena = true;
        }
      }
      if (this.portals > 0) {
        this.state = "portal_pause";
        this.emit("portal_lost", { portalsLeft: this.portals, tier: this.tier });
      } else {
        this.state = "map_failed";
        this.emit("map_failed", {
          tier: this.tier,
          kills: this.mapKills,
          time: this.mapTime,
          peakDps: this.mapPeakDps,
          damageLog: this.getDamageBreakdown(),
          lootStats: { ...this.mapLootStats }
        });
      }
      this.save();
    }

    reenterThroughPortal() {
      if (this.state !== "portal_pause" || this.portals <= 0) return false;
      let st = this.getHeroStats();
      this.hero.maxHp = st.maxHp;
      this.hero.hp = st.maxHp;
      this.hero.mana = st.maxMana;
      this.hero.barrier = Math.round(st.maxHp * 0.22);
      this.hero.lifeFlask = 100;
      this.hero.burnTimer = 0;
      this.hero.poisonTimer = 0;
      this.hero.bleedTimer = 0;
      this.hero.chillTimer = 0;
      this.hero.shockTimer = 0;
      this.hero.sunderTimer = 0;
      this.hero.invulnTimer = 2.0;
      this.hero.anim = "idle";
      this.state = "running";
      this.addFloatingText(this.hero.x, this.hero.y - 115, `🌀 POWRÓT PRZEZ PORTAL! (${this.portals} ZOST.)`, "#38bdf8", 22, 1.8);
      this.emit("portal_reentered");
      return true;
    }

    updateProjectiles(dt, st) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        if (i >= this.projectiles.length) continue;
        const p = this.projectiles[i];
        if (!p) continue;
        p.age = (p.age || 0) + dt;
        // Boomerang return curve (Krwawa Kosa!)
        if (p.boomerang) {
          if (!p.returning && p.age >= 0.58) {
            p.returning = true;
            p.hitIds.clear(); // Can slice enemies again on return!
          }
          if (p.returning) {
            const ang = Math.atan2((this.hero.y - 44) - p.y, this.hero.x - p.x);
            const spd = 640;
            p.vx = Math.cos(ang) * spd;
            p.vy = Math.sin(ang) * spd;
            if (dist(p.x, p.y, this.hero.x, this.hero.y - 44) <= 34) {
              this.projectiles.splice(i, 1);
              continue;
            }
          }
        }
        const prevX = p.x;
        const prevY = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.distTraveled = (p.distTraveled || 0) + Math.hypot(p.x - prevX, p.y - prevY);
        p.life -= dt;
        if (p.life <= 0 || (p.maxDist > 0 && p.distTraveled >= p.maxDist) || p.x < -120 || p.x > WORLD_W + 160 || p.y < 80 || p.y > WORLD_H + 100) {
          if (p.from === "hero" && p.vortexConfig && !p._spawnedVortex && p.x >= 0 && p.x <= WORLD_W && p.y >= 100 && p.y <= WORLD_H) {
            p._spawnedVortex = true;
            this.spawnGravityVortex(p.x, p.y, p.vortexConfig, p.opts || {}, st);
          }
          this.projectiles.splice(i, 1);
          continue;
        }
        if (p.from === "hero") {
          let consumed = false;
          // Check explosive arena barrels first!
          for (const prop of [...this.arenaProps]) {
            if (prop.active && prop.kind === "barrel" && dist(p.x, p.y, prop.x, prop.y - 16) <= prop.radius + p.radius) {
              this.detonateBarrel(prop, st);
              if (!p.pierce) { consumed = true; break; }
            }
          }
          // Check destructible Totems
          if (!consumed) {
            for (const tm of [...this.totems]) {
              if (p.hitIds.has(tm.id)) continue;
              if (dist(p.x, p.y, tm.x, tm.y - 28) <= 32 + p.radius) {
                p.hitIds.add(tm.id);
                this.damageTotem(tm, p.dmg);
                if (!p.pierce) { consumed = true; break; }
              }
            }
          }
          // Check destructible Jarvan Cage segments (Layer 4 anti-softlock)
          if (!consumed && this.activeCages && this.activeCages.length > 0) {
            for (const cage of [...this.activeCages]) {
              if (!cage || cage.phase !== "active") continue;
              for (const seg of (cage.segments || [])) {
                if (!seg || !seg.active || seg.hitsLeft <= 0 || p.hitIds.has(seg.id)) continue;
                if (dist(p.x, p.y, seg.x, seg.y - 16) <= 26 + (p.radius || 8)) {
                  p.hitIds.add(seg.id);
                  this.damageCageSegment(seg, 1, st);
                  if (!p.pierce) { consumed = true; break; }
                }
              }
              if (consumed) break;
            }
          }
          if (!consumed) {
            for (const e of [...this.enemies]) {
              if (p.hitIds.has(e.id)) continue;
              if (dist(p.x, p.y, e.x, e.y - e.size * 0.36) <= (e.size * 0.34 + p.radius)) {
                p.hitIds.add(e.id);
                const hitDmg = (p.boomerang && p.returning && p.returnDmgMul > 1) ? Math.round(p.dmg * p.returnDmgMul) : p.dmg;
                this.damageEnemy(e, hitDmg, p.opts || {}, st);
                // Delivery: Rozszczepienie (del_fork) — splits into 2-3 ±32° glowing splinters on first impact!
                if (p.forkConfig && !p.isForkSplinter && !p._hasForked) {
                  p._hasForked = true;
                  const forkOriginX = p.x;
                  const forkOriginY = p.y;
                  const forkAng = Math.atan2(p.vy, p.vx);
                  if (p.spellId === "spark") {
                    this._spawnSparkForkArcs(forkOriginX, forkOriginY, forkAng, p.forkConfig, p.opts || {}, st, e.id);
                  } else {
                    this._spawnForkSplinters(forkOriginX, forkOriginY, forkAng, p.forkConfig, p.opts || {}, st, e.id);
                  }
                }
                // Delivery: Przeskok (del_chain) composed with Pierce/Multi projectiles — arcs jumping bolts on first hit!
                if (p.chainOnHit > 0 && !p._hasChained) {
                  p._hasChained = true;
                  this._castBonusChainBolts(
                    e.x,
                    e.y - (e.size || 60) * 0.35,
                    p.chainOnHit,
                    Math.max(2, Math.round(hitDmg * 0.58)),
                    p.color,
                    p.opts || {},
                    st,
                    e
                  );
                }
                if (p.isForkSplinter) {
                  this.particles.push({ kind: "fork_starburst", x: p.x, y: p.y, radius: 12, maxRadius: 40, color: p.color || "#38bdf8", life: 0.26, maxLife: 0.26 });
                }
                // Delivery: Wir Grawitacji (del_vortex) — impact opens a Gravitational Singularity!
                if (p.vortexConfig && !p._spawnedVortex) {
                  p._spawnedVortex = true;
                  this.spawnGravityVortex(e.x, e.y, p.vortexConfig, p.opts || {}, st);
                }
                // Effect: Przeklęta Ziemia (eff_cursed_ground) — refreshes seal right under hit enemy!
                if (p.cursedConfig && !p._spawnedCurse) {
                  p._spawnedCurse = true;
                  this.spawnCursedZone(e.x, e.y, p.cursedConfig.radius, p.cursedConfig.duration, p.cursedConfig.amp, p.color);
                }
                // T4+ Blood Magic (Żniwa Powrotu): double Bleed stack on returning scythe!
                if (p.boomerang && p.returning && p.returnDoubleBleed && e.hp > 0) {
                  e.bleedStacks = Math.min(3, (e.bleedStacks || 0) + 1);
                  e.bleedTimer = Math.max(e.bleedTimer || 0, 4.2);
                }
                // T4+ Fireball (Ogniste Odłamki): splits into 3 fiery shrapnel shards (45% DMG)!
                if (p.fireShrapnel && !p.isShrapnel) {
                  const baseShardAng = Math.atan2(p.vy, p.vx);
                  const shardDmg = Math.max(2, Math.round(p.dmg * 0.45));
                  for (const off of [-0.55, 0, 0.55]) {
                    this.spawnHeroProjectile(e, {
                      ...(p.opts || {}),
                      startX: p.x,
                      startY: p.y,
                      angle: baseShardAng + off + (this.rng() - 0.5) * 0.16,
                      speed: 620,
                      dmg: shardDmg,
                      color: "#fb923c",
                      radius: 9,
                      pierce: false,
                      aoeRadius: 48,
                      fireShrapnel: false,
                      isShrapnel: true,
                      life: 0.75
                    });
                  }
                }
                // Boss Unique: Kościany Łuk Denata Królów (Taniec Strzał — bone spike Bleed AoE behind hit target!)
                if (p.boneSpikeOnHit) {
                  this.particles.push({ kind: "ring", x: e.x, y: e.y - 12, radius: 10, maxRadius: 72, color: "#e11d48", life: 0.30, maxLife: 0.30 });
                  this.spawnBurst(e.x, e.y - 16, "#f8fafc", 8);
                  for (const o of [...this.enemies]) {
                    if (o.id !== e.id && dist(e.x, e.y, o.x, o.y) <= 72) {
                      this.damageEnemy(o, Math.round(p.dmg * 0.65), { element: "blood", applyBleed: true, source: "bone_spike", allowCrit: false }, st);
                    }
                  }
                }
                if (p.spawnPoisonPool) {
                  const pDur = p.poolDuration || 3.4;
                  const pRad = 105 * (p.poolRadiusMul || 1.0) * st.aoeMult;
                  this.poisonClouds.push({
                    x: p.x, y: p.y + 10,
                    element: "poison",
                    applySunder: Boolean(p.poolApplySunder),
                    radius: pRad,
                    dps: Math.max(8, Math.round(p.dmg * 0.45)),
                    life: pDur, maxLife: pDur, tick: 0
                  });
                }
                if (p.aoeRadius > 0) {
                  // v0.8.0 Fix: never double-hit the same target via bounce + AoE splash (fixes Staff 2x damage on AoE dummies!)
                  const splashRad = p._hasBounced ? Math.round(p.aoeRadius * 0.65) : p.aoeRadius;
                  this.particles.push({ kind: "ring", x: p.x, y: p.y, radius: 10, maxRadius: splashRad, color: p.color, life: 0.24, maxLife: 0.24 });
                  for (const o of [...this.enemies]) {
                    if (o.id !== e.id && !p.hitIds.has(o.id) && dist(p.x, p.y, o.x, o.y - o.size * 0.36) <= splashRad) {
                      p.hitIds.add(o.id);
                      this.damageEnemy(o, Math.round(p.dmg * 0.68), p.opts || {}, st);
                    }
                  }
                  this.damageTotemsInArea(p.x, p.y, splashRad, Math.round(p.dmg * 0.68));
                  this.damageCageSegmentsInArea(p.x, p.y, splashRad, 1);
                }
                // Trait: Rykoszet Łowcy (bounce projectile to nearest unhit enemy!)
                if ((p.bouncesLeft || 0) > 0 && !p.pierce) {
                  let next = null, bestD = 230;
                  for (const cand of this.enemies) {
                    if (p.hitIds.has(cand.id)) continue;
                    const dd = dist(p.x, p.y, cand.x, cand.y - cand.size * 0.36);
                    if (dd < bestD) { bestD = dd; next = cand; }
                  }
                  if (next) {
                    p.bouncesLeft--;
                    p._hasBounced = true;
                    p.dmg = Math.max(1, Math.round(p.dmg * 0.82));
                    const spd = Math.hypot(p.vx, p.vy) || 540;
                    const ang = Math.atan2((next.y - next.size * 0.36) - p.y, next.x - p.x);
                    p.vx = Math.cos(ang) * spd;
                    p.vy = Math.sin(ang) * spd;
                    break;
                  }
                }
                if (!p.pierce || p.hitIds.size >= (p.maxHits || 99)) { consumed = true; break; }
              }
            }
          }
          if (consumed) {
            const idx = this.projectiles.indexOf(p);
            if (idx !== -1) this.projectiles.splice(idx, 1);
          }
        } else {
          // Hard Obstacles (isObstacle) block enemy projectiles cleanly via segment-circle raycast WITHOUT destroying stone pillars!
          let blockedByObstacle = false;
          const rayHit = this.raycastObstacles(prevX, prevY, p.x, p.y, p.radius || 8);
          if (rayHit && rayHit.obstacle) {
            rayHit.obstacle.hitFlash = 0.14;
            this.spawnBurst(rayHit.x, rayHit.y, "#cbd5e1", 7);
            const idx = this.projectiles.indexOf(p);
            if (idx !== -1) this.projectiles.splice(idx, 1);
            blockedByObstacle = true;
          } else {
            const cageRay = this.raycastCageSegments(prevX, prevY, p.x, p.y);
            if (cageRay && cageRay.segment) {
              this.spawnBurst(cageRay.x, cageRay.y, "#94a3b8", 6);
              const idx = this.projectiles.indexOf(p);
              if (idx !== -1) this.projectiles.splice(idx, 1);
              blockedByObstacle = true;
            }
          }
          if (!blockedByObstacle) {
            for (const prop of this.arenaProps) {
              if (!prop || !prop.active || (!prop.isObstacle && prop.kind !== "pillar")) continue;
              const hitBase = dist(p.x, p.y, prop.x, prop.y) <= (prop.radius || 48) + (p.radius || 8);
              const hitBody = dist(p.x, p.y, prop.x, prop.y - 24) <= (prop.radius || 48) + (p.radius || 8);
              if (hitBase || hitBody) {
                prop.hitFlash = 0.14;
                if (!prop.indestructible && !prop.isObstacle) {
                  prop.hp -= 1;
                  if (prop.hp <= 0) prop.active = false;
                }
                this.spawnBurst(p.x, p.y, "#cbd5e1", 7);
                const idx = this.projectiles.indexOf(p);
                if (idx !== -1) this.projectiles.splice(idx, 1);
                blockedByObstacle = true;
                break;
              }
            }
          }
          if (blockedByObstacle) continue;
          // Player can DODGE enemy projectiles with WASD! (v0.8.0: large readable visuals with fair 0.80x collision hitbox!)
          const fairProjHitRad = Math.max(8, (p.radius || 12) * 0.80);
          if (!p.hitHero && dist(p.x, p.y, this.hero.x, this.hero.y - 44) <= 26 + fairProjHitRad) {
            p.hitHero = true;
            if (!p.pierce) {
              const idx = this.projectiles.indexOf(p);
              if (idx !== -1) this.projectiles.splice(idx, 1);
            }
            if (p.volleyId) {
              this._bossVolleyHitAt = this._bossVolleyHitAt || {};
              const lastVolleyHit = this._bossVolleyHitAt[p.volleyId];
              if (lastVolleyHit !== undefined && (this.time - lastVolleyHit) < 0.28) {
                continue;
              }
              this._bossVolleyHitAt[p.volleyId] = this.time;
            }
            const wasGuarded = this.hero.guardActive > 0;
            const dealt = this.damageHero(p.dmg, "magic", true, false, p.sourceEnemy);
            if (this.state !== "running" && this.state !== "altar") return;
            if (dealt > 0 && p.lifestealRatio > 0 && p.sourceEnemy && p.sourceEnemy.hp > 0) {
              p.sourceEnemy.hp = Math.min(p.sourceEnemy.maxHp, p.sourceEnemy.hp + Math.max(1, Math.round(dealt * p.lifestealRatio)));
            }
            if (dealt > 0 && p.pullHeroToBoss && !wasGuarded && p.sourceEnemy && p.sourceEnemy.hp > 0) {
              const b = p.sourceEnemy;
              const hdx = this.hero.x - b.x;
              const hdy = this.hero.y - b.y;
              const hd = Math.max(1, Math.hypot(hdx, hdy));
              const targetDist = Math.min(hd, 95);
              const rawPx = clamp(b.x + (hdx / hd) * targetDist, ARENA_BOX.minX + 30, ARENA_BOX.maxX - 30);
              const rawPy = clamp(b.y + (hdy / hd) * targetDist, ARENA_BOX.minY + 30, ARENA_BOX.maxY - 30);
              const safePull = this.resolveObstacleCollision(rawPx, rawPy, 20);
              this.hero.x = safePull.x;
              this.hero.y = safePull.y;
              this.addFloatingText(this.hero.x, this.hero.y - 108, "⛓️ PRZYCIĄGNIĘTY!", "#fbbf24", 20, 1.1);
              this.triggerShake(0.18, 5);
              if (p.anvilFollowup) {
                this.hazardZones.push({
                  x: clamp(b.x, ARENA_BOX.minX + 60, ARENA_BOX.maxX - 60),
                  y: clamp(b.y, ARENA_BOX.minY + 50, ARENA_BOX.maxY - 50),
                  shape: "circle",
                  radius: 150,
                  charge: 0,
                  duration: 0.95,
                  dmg: Math.round(b.dmg * 1.75),
                  statusOnHit: "sunder",
                  vfxOnBoom: "fire_wave",
                  playBoom: true,
                  sourceEnemy: b,
                  label: "🔨 MIAŻDŻENIE KOWADŁA — BLOKUJ [SPACJA]!",
                  color: "#f59e0b"
                });
              }
            }
            if (dealt > 0 && p.statusOnHit === "burn") { this.hero.burnTimer = 3; this.hero.burnDps = Math.max(2, Math.round(p.dmg * 0.16)); }
            if (dealt > 0 && p.statusOnHit === "poison") { this.hero.poisonTimer = 3.2; this.hero.poisonDps = Math.max(2, Math.round(p.dmg * 0.16)); }
            if (dealt > 0 && p.statusOnHit === "bleed") { this.hero.bleedTimer = Math.max(this.hero.bleedTimer || 0, 3.2); this.hero.bleedDps = Math.max(this.hero.bleedDps || 0, Math.max(3, Math.round(p.dmg * 0.20))); }
            if (dealt > 0 && p.statusOnHit === "sunder") { this.hero.sunderTimer = 3.8; }
            if (dealt > 0 && p.statusOnHit === "shock") { this.hero.shockTimer = 2.8; }
            if (dealt > 0 && p.statusOnHit === "chill") { this.hero.chillTimer = 1.35; }
            this.spawnBurst(p.x, p.y, p.color, 6);
          }
        }
      }
    }

    _isPointInHazard(px, py, hz) {
      const shape = hz.shape || "circle";
      if (shape === "donut") {
        const d = dist(px, py, hz.x, hz.y);
        return d >= (hz.innerRadius || 0) && d <= (hz.radius || 260) + 10;
      }
      if (shape === "cone") {
        const dx = px - hz.x;
        const dy = py - hz.y;
        const d = Math.hypot(dx, dy);
        if (d > (hz.radius || 240) + 12) return false;
        if (d < 18) return true;
        const ang = Math.atan2(dy, dx);
        const diff = Math.abs(Math.atan2(Math.sin(ang - (hz.angle || 0)), Math.cos(ang - (hz.angle || 0))));
        return diff <= (hz.halfArc || 1.0) + 0.06;
      }
      if (shape === "lane") {
        const ang = hz.angle || 0;
        const len = hz.length || hz.radius || 340;
        const ex = hz.x + Math.cos(ang) * len;
        const ey = hz.y + Math.sin(ang) * len;
        return this._pointToSegDist(px, py, hz.x, hz.y, ex, ey) <= (hz.halfWidth || 38) + 8;
      }
      return dist(px, py, hz.x, hz.y) <= (hz.radius || 100) + 14;
    }

    updateHazardZones(dt) {
      for (let i = this.hazardZones.length - 1; i >= 0; i--) {
        if (i >= this.hazardZones.length) continue;
        const hz = this.hazardZones[i];
        if (!hz) continue;
        hz.charge += dt;
        // Gravity Well / pullHero pulls player toward zone center while charging!
        if (hz.pullHero && hz.charge < hz.duration && this.hero) {
          const pdx = hz.x - this.hero.x;
          const pdy = hz.y - this.hero.y;
          const pd = Math.hypot(pdx, pdy);
          const maxPullR = (hz.radius || 175) * 1.65;
          if (pd > 18 && pd <= maxPullR) {
            const pullSpd = (hz.pullStrength || 155) * dt;
            const invP = 1 / pd;
            const nx = clamp(this.hero.x + pdx * invP * pullSpd, ARENA_BOX.minX, ARENA_BOX.maxX);
            const ny = clamp(this.hero.y + pdy * invP * pullSpd, ARENA_BOX.minY, ARENA_BOX.maxY);
            const safeP = this.resolveObstacleCollision(nx, ny, 20);
            this.hero.x = safeP.x;
            this.hero.y = safeP.y;
          }
        }
        if (hz.charge >= hz.duration) {
          const vfxScale = hz.vfxScale || 1.0;
          const vfxKey = hz.vfxOnBoom || hz.vfxKey || "barrel_explosion";
          const shape = hz.shape || "circle";
          if (shape === "lane") {
            const ang = hz.angle || 0;
            const len = hz.length || 340;
            for (const frac of [0.3, 0.65, 0.95]) {
              this.spawnVfxSprite(vfxKey, hz.x + Math.cos(ang) * len * frac, hz.y + Math.sin(ang) * len * frac - 14, {
                radius: Math.max(75, (hz.halfWidth || 38) * 2.1),
                scale: vfxScale,
                life: 0.56
              });
            }
          } else if (shape === "cone") {
            const ang = hz.angle || 0;
            const rad = hz.radius || 220;
            this.spawnVfxSprite(vfxKey, hz.x + Math.cos(ang) * rad * 0.45, hz.y + Math.sin(ang) * rad * 0.45 - 16, {
              radius: rad * 0.95,
              scale: vfxScale,
              life: 0.58
            });
          } else {
            this.spawnVfxSprite(vfxKey, hz.x, hz.y - 16, {
              radius: (hz.radius || 100) * (hz.isVolatileBlood ? 1.48 : 1.25),
              scale: vfxScale,
              life: hz.isVolatileBlood ? 0.78 : 0.54
            });
          }
          if (hz.isAcidGeyser) {
            this.spawnVfxSprite("acid_geyser_sheet", hz.x, hz.y - 54, {
              radius: hz.radius * 1.15,
              life: 0.68
            });
          }
          if (hz.leaveCrater && this.mapModState) {
            if (!Array.isArray(this.mapModState.craters)) this.mapModState.craters = [];
            this.mapModState.craters.push({ x: hz.x, y: hz.y, radius: hz.radius, life: 4.5, maxLife: 4.5 });
          }
          this.spawnBurst(hz.x, hz.y - 10, hz.color, hz.isVolatileBlood ? 24 : 18);
          this.triggerShake(hz.isVolatileBlood ? 0.30 : 0.24, hz.isVolatileBlood ? 8 : 6);
          if (hz.playBoom) this.playSound("death_boom");
          const idx = this.hazardZones.indexOf(hz);
          if (idx !== -1) this.hazardZones.splice(idx, 1);
          // Map Mod: Meteor Shower / Lightning Conduits friendly fire damages & statuses mobs inside!
          if (hz.isLightningStrike) {
            this.lightningBolts.push({ x1: hz.x + (this.rng() - 0.5) * 40, y1: 0, x2: hz.x, y2: hz.y - 14, color: "#38bdf8", life: 0.42, maxLife: 0.42 });
            this.playSound("electric");
          }
          if (hz.friendlyDmg > 0) {
            let st = this.getHeroStats();
            for (const e of [...this.enemies]) {
              if (dist(hz.x, hz.y, e.x, e.y) <= hz.radius + 10) {
                this.damageEnemy(e, hz.friendlyDmg, {
                  element: hz.isLightningStrike ? "lightning" : "fire",
                  applyBurn: Boolean(hz.applyBurnFriendly),
                  applyShock: Boolean(hz.applyShockFriendly),
                  source: hz.isLightningStrike ? "map_lightning" : "map_meteor",
                  allowCrit: false
                }, st);
              }
            }
          }
          // Map Mod: Acid Fissures leaves poison pool on floor!
          if (hz.spawnAcidPool) {
            this.poisonClouds.push({ x: hz.x, y: hz.y, radius: hz.radius, dps: Math.max(8, Math.round(this.tier * 12)), life: 5.0, maxLife: 5.0, tick: 0 });
          }
          // Magma Salamander mortar & MagmaColossus leap leave fiery burn pool on floor!
          if (hz.spawnFirePool || hz.leaveMagmaPool) {
            const fDur = hz.firePoolSec || 3.6;
            this.poisonClouds.push({
              x: hz.x, y: hz.y, element: "fire", from: "enemy",
              radius: hz.magmaPoolRadius || Math.min(130, hz.radius || 110),
              dmg: Math.max(4, Math.round((hz.dmg || 14) * 0.34)),
              life: fDur, maxLife: fDur, tick: 0
            });
          }
          // Walking out (or stepping inside a donut safe center!) with WASD completely dodges the slam!
          if (this._isPointInHazard(this.hero.x, this.hero.y, hz)) {
            const elem = hz.element || (hz.statusOnHit === "shock" ? "lightning" : hz.statusOnHit === "bleed" ? "physical" : hz.statusOnHit === "chill" ? "cold" : "fire");
            const dealt = this.damageHero(hz.dmg, elem, true, false, hz.sourceEnemy || null);
            if (this.state !== "running" && this.state !== "altar") return;
            if (dealt > 0) {
              if (hz.lifestealBoss && hz.sourceEnemy && hz.sourceEnemy.hp > 0) {
                const heal = Math.max(5, Math.round(dealt * 0.12));
                hz.sourceEnemy.hp = Math.min(hz.sourceEnemy.maxHp, hz.sourceEnemy.hp + heal);
                this.spawnBurst(hz.sourceEnemy.x, hz.sourceEnemy.y - 60, "#f43f5e", 8);
                this.addFloatingText(hz.sourceEnemy.x, hz.sourceEnemy.y - 170, `+${heal} ❤️`, "#fb7185", 16, 0.9);
              }
              if (hz.statusOnHit === "bleed") {
                this.hero.bleedTimer = Math.max(this.hero.bleedTimer || 0, 3.4);
                this.hero.bleedDps = Math.max(this.hero.bleedDps || 0, Math.max(3, Math.round((hz.dmg || 14) * 0.20)));
              } else if (hz.statusOnHit === "burn") {
                this.hero.burnTimer = Math.max(this.hero.burnTimer || 0, 3.2);
                this.hero.burnDps = Math.max(this.hero.burnDps || 0, Math.max(3, Math.round((hz.dmg || 14) * 0.18)));
              } else if (hz.statusOnHit === "sunder") {
                this.hero.sunderTimer = Math.max(this.hero.sunderTimer || 0, 3.8);
              } else if (hz.statusOnHit === "shock") {
                this.hero.shockTimer = Math.max(this.hero.shockTimer || 0, 3.0);
              } else if (hz.statusOnHit === "chill") {
                this.hero.chillTimer = Math.max(this.hero.chillTimer || 0, 2.5);
              } else if (hz.statusOnHit === "poison") {
                this.hero.poisonTimer = Math.max(this.hero.poisonTimer || 0, 3.2);
                this.hero.poisonDps = Math.max(this.hero.poisonDps || 0, Math.max(3, Math.round((hz.dmg || 14) * 0.18)));
              }
            }
          } else {
            this.addFloatingText(this.hero.x, this.hero.y - 105, "💨 UNIK!", "#67e8f9", 18, 0.9);
            if (this.equipment.weapon?.weaponClass === "daggers") {
              this.hero.shadowStepBuff = Math.max(this.hero.shadowStepBuff || 0, 2.0);
              this.addHeroFrenzy(1, 4.0);
            }
            if (this.equipment.weapon?.uniqueId === "shadow_gargoyle_fangs") {
              this.hero.guaranteedCrits = 3;
              this.addHeroFrenzy(2, 4.0);
            }
          }
        }
      }
    }

    updatePoisonClouds(dt, st) {
      for (let i = this.poisonClouds.length - 1; i >= 0; i--) {
        const c = this.poisonClouds[i];
        c.life -= dt; c.tick += dt;
        if (c.tick >= 0.45) {
          c.tick = 0;
          const isFire = c.element === "fire";
          if (c.from === "enemy") {
            if (dist(this.hero.x, this.hero.y, c.x, c.y) <= c.radius) {
              const dealt = this.damageHero(Math.max(2, Math.round((c.dmg || c.dps || 10) * 0.45)), isFire ? "fire" : "poison", false, true);
              if (this.state !== "running" && this.state !== "altar") return;
              if (dealt > 0 && isFire) {
                this.hero.burnTimer = Math.max(this.hero.burnTimer || 0, 2.2);
                this.hero.burnDps = Math.max(2, Math.round((c.dmg || 10) * 0.2));
              }
            }
          } else {
            for (const e of [...this.enemies]) {
              if (dist(c.x, c.y, e.x, e.y) <= c.radius) {
                this.damageEnemy(e, Math.max(2, Math.round(c.dps * 0.45)), {
                  element: isFire ? "fire" : "poison",
                  applyBurn: isFire,
                  applyPoison: !isFire,
                  applySunder: c.applySunder ? 1 : 0,
                  isDot: true,
                  allowCrit: false
                }, st);
              }
            }
          }
        }
        if (c.life <= 0) this.poisonClouds.splice(i, 1);
      }
    }

    queueLootFountain(x, y, entries = []) {
      if (!Array.isArray(entries) || entries.length === 0) return;
      const total = entries.length;
      for (let i = 0; i < total; i++) {
        const ang = (Math.PI * 2 * i) / total + (this.rng() - 0.5) * 0.45;
        const rad = 52 + (i % 3) * 38 + this.rng() * 34;
        const tx = clamp(x + Math.cos(ang) * rad, ARENA_BOX.minX + 34, ARENA_BOX.maxX - 34);
        const ty = clamp(y + Math.sin(ang) * rad * 0.55, ARENA_BOX.minY + 24, ARENA_BOX.maxY - 24);
        this.lootFountain.push({
          ...entries[i],
          x: tx,
          y: ty,
          delay: 0.06 + i * 0.085
        });
      }
    }

    updateLootFountain(dt) {
      if (!this.lootFountain || this.lootFountain.length === 0) return;
      for (let i = this.lootFountain.length - 1; i >= 0; i--) {
        const entry = this.lootFountain[i];
        entry.delay -= dt;
        if (entry.delay <= 0) {
          this.lootFountain.splice(i, 1);
          if (entry.kind === "gold") {
            this.spawnGoldDrop(entry.x, entry.y, entry.amount || 12);
            this.spawnBurst(entry.x, entry.y - 12, "#facc15", 5);
          } else if (entry.kind === "ember") {
            this.spawnEmberDrop(entry.x, entry.y, entry.amount || 2);
            this.spawnBurst(entry.x, entry.y - 14, "#fb923c", 8);
          } else if (entry.kind === "essence") {
            this.spawnEssenceDrop(entry.x, entry.y, entry.amount || 2);
            this.spawnBurst(entry.x, entry.y - 14, "#38bdf8", 8);
          } else if (entry.kind === "item") {
            this.spawnItemDrop(entry.x, entry.y, Boolean(entry.isElite), Boolean(entry.isBoss), entry.extraRarityBonus || 0, null, false, Boolean(entry.minRare));
            this.spawnBurst(entry.x, entry.y - 16, "#c084fc", 9);
          } else if (entry.kind === "rune") {
            this.spawnRuneDrop(entry.x, entry.y, entry.forcedRuneId || null, entry.forceCategory || null);
            this.spawnBurst(entry.x, entry.y - 16, "#2dd4bf", 10);
          }
        }
      }
    }

    updateLootDrops(dt) {
      for (let i = this.lootDrops.length - 1; i >= 0; i--) {
        const d = this.lootDrops[i];
        d.age += dt;
        if (d.z > 0 || d.vy < 0) {
          d.z = Math.max(0, d.z - d.vy * dt);
          d.vy += 520 * dt;
          if (d.z === 0 && d.vy > 0) d.vy = 0;
        }
        // Normal magnet radius for gold & Forge currencies; manual walk-over / click for items & gems!
        const isCurrency = d.kind === "gold" || d.kind === "ember" || d.kind === "essence";
        const dHero = dist(this.hero.x, this.hero.y, d.x, d.y);
        if (isCurrency && dHero > 78 && dHero <= 185) {
          const pull = Math.min(dHero, 420 * dt);
          d.x += ((this.hero.x - d.x) / dHero) * pull;
          d.y += ((this.hero.y - d.y) / dHero) * pull;
        }
        if (dist(this.hero.x, this.hero.y, d.x, d.y) <= 78) {
          this.collectLoot(d);
          this.lootDrops.splice(i, 1);
        }
      }
    }

    updateParticles(dt) {
      for (let i = this.corpses.length - 1; i >= 0; i--) {
        this.corpses[i].life -= dt;
        if (this.corpses[i].life <= 0) this.corpses.splice(i, 1);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.kind === "dot") { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
        else if (p.kind === "weapon_enchant_spark") {
          p.x += (p.vx || 0) * dt;
          p.y += (p.vy || 0) * dt;
          p.vy = (p.vy || 0) - 18 * dt;
        }
        else if (p.kind === "levelup_rune") {
          p.x += (p.vx + Math.cos(this.time * 6 + (p.swirlPhase || 0)) * (p.swirlAmp || 10)) * dt;
          p.y += p.vy * dt;
          p.vy *= Math.max(0.2, 1 - 0.55 * dt);
        }
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
        this.lightningBolts[i].life -= dt;
        if (this.lightningBolts[i].life <= 0) this.lightningBolts.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const f = this.floatingTexts[i];
        f.life -= dt; f.y -= 34 * dt;
        if (f.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    spawnBurst(x, y, color, count = 8) {
      let burstPoolCount = 0;
      for (let i = 0; i < this.particles.length; i++) {
        if (this.particles[i].kind !== "weapon_enchant_spark") {
          burstPoolCount++;
          if (burstPoolCount > 220) return;
        }
      }
      for (let i = 0; i < count; i++) {
        const ang = this.rng() * Math.PI * 2;
        const spd = 55 + this.rng() * 140;
        this.particles.push({ kind: "dot", x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 65, size: 3 + this.rng() * 3, color, life: 0.3 + this.rng() * 0.25, maxLife: 0.55 });
      }
    }

    addFloatingText(x, y, text, color = "#fff", size = 16, duration = 0.9, tag = null) {
      // Coalesce rapid gold popups & cap max floating texts (28) for clean visuals and steady 60 FPS!
      if (tag === "gold") {
        const recent = this.floatingTexts.find((f) => f.tag === "gold" && dist(f.x, f.y, x, y) < 110 && f.life > f.maxLife * 0.45);
        if (recent) {
          const prevVal = parseInt(String(recent.text).replace(/[^0-9]/g, ""), 10) || 0;
          const addVal = parseInt(String(text).replace(/[^0-9]/g, ""), 10) || 0;
          if (addVal > 0) {
            recent.text = `+${prevVal + addVal} 🪙`;
            recent.life = duration;
            recent.maxLife = duration;
            return;
          }
        }
      }
      const baseText = String(text || "");
      const stripped = stripEmojiPrefix(baseText).trim();
      const isDamageNumber = /^[-+]?\d+!?(\s*(HP|MANA))?$/i.test(stripped);
      const nowT = this.time || 0;
      if (tag !== "gold" && !isDamageNumber && size < 24) {
        const existing = this.floatingTexts.find((f) => {
          if (!f || f.baseText !== baseText) return false;
          const age = Math.abs(nowT - (f.lastCoalesceAt !== undefined ? f.lastCoalesceAt : (f.spawnAt || 0)));
          return age <= 0.45 && dist(f.x, f.y, x, y) <= 75;
        });
        if (existing) {
          existing.count = (existing.count || 1) + 1;
          existing.text = `${existing.baseText} ×${existing.count}`;
          existing.lastCoalesceAt = nowT;
          existing.life = Math.max(existing.life, Math.min(duration * 1.15, existing.life + duration * 0.45));
          existing.maxLife = Math.max(existing.maxLife, existing.life);
          existing.bumpScale = Math.min(1.42, (existing.bumpScale || 1.0) + 0.08);
          return existing;
        }
      }
      let spawnY = y;
      if (size >= 24) {
        // Stagger simultaneous top/center combat announcements vertically so banners never overlap
        let guard = 0;
        while (guard < 5 && this.floatingTexts.some((f) => f && f.size >= 24 && Math.abs(f.x - x) < 280 && Math.abs(f.y - spawnY) < 42)) {
          spawnY -= 44;
          guard++;
        }
      }
      if (this.floatingTexts.length >= 28) {
        // Evict oldest small number first so big wave/boss banners stay readable!
        const smallIdx = this.floatingTexts.findIndex((f) => f.size <= 22);
        this.floatingTexts.splice(smallIdx >= 0 ? smallIdx : 0, 1);
      }
      const entry = {
        x, y: spawnY, text: baseText, baseText, count: 1,
        color, size, life: duration, maxLife: duration, tag,
        spawnAt: nowT, lastCoalesceAt: nowT, bumpScale: 1.0
      };
      this.floatingTexts.push(entry);
      return entry;
    }

    triggerShake(dur, mag) {
      this.shakeTimer = Math.max(this.shakeTimer, dur);
      this.shakeMag = Math.max(this.shakeMag, mag);
    }

    playSound(name, meta) {
      if (this.muted) return;
      if (root && root.AudioEngine && typeof root.AudioEngine.play === "function") {
        root.AudioEngine.play(name, meta);
        return;
      }
      if (typeof document === "undefined") return;
      const now = Date.now();
      this._sfx = this._sfx || {};
      if (now - (this._sfx[name] || 0) < 75) return;
      this._sfx[name] = now;
      const el = document.querySelector(`#sfx-${name}`);
      if (!el) return;
      try { el.currentTime = 0; el.play?.().catch?.(() => {}); } catch (_) {}
    }

    playLootDrop(rarityKey, meta) {
      if (this.muted) return;
      if (root && root.AudioEngine && typeof root.AudioEngine.playLootDrop === "function") {
        root.AudioEngine.playLootDrop(rarityKey, meta);
        return;
      }
      if (["legendary", "unique", "epic", "rune"].includes(rarityKey)) this.playSound("coins");
    }

    playLootPickup(rarityKey, meta) {
      if (this.muted) return;
      if (root && root.AudioEngine && typeof root.AudioEngine.playLootPickup === "function") {
        root.AudioEngine.playLootPickup(rarityKey, meta);
        return;
      }
      this.playSound("coins");
    }

    resetRun() {
      if (typeof localStorage !== "undefined") localStorage.removeItem(STORAGE_KEY);
      if (typeof window !== "undefined") window.location.reload();
    }

    save() {
      if (typeof localStorage === "undefined") return;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          tier: this.tier,
          highestTier: this.highestTier,
          difficulty: this.difficulty,
          hasChosenStarter: this.hasChosenStarter,
          starterWeaponClass: this.starterWeaponClass,
          level: this.level,
          xp: this.xp,
          xpToNext: this.xpToNext,
          skillPoints: this.skillPoints || 0,
          gold: this.gold,
          ignisEmbers: this.ignisEmbers || 0,
          runeEssence: this.runeEssence || 0,
          vendorSessionRerolls: this.vendorSessionRerolls || 0,
          vendorTargetILvl: Number.isFinite(this.vendorTargetILvl) ? this.vendorTargetILvl : null,
          gamblePityCount: this.gamblePityCount || 0,
          totalKills: this.totalKills,
          bestDps: this.bestDps,
          autoSellCommon: this.autoSellCommon,
          clearedTiers: this.clearedTiers,
          breachesCleared: this.breachesCleared,
          nextGemUid: this.nextGemUid,
          _firstSkillDropped: this._firstSkillDropped,
          _firstSupportDropped: this._firstSupportDropped,
          _secondSupportDropped: this._secondSupportDropped,
          bonuses: this.bonuses,
          equipment: this.equipment,
          backpack: this.backpack,
          stash: this.stash,
          discoveredUniques: this.discoveredUniques,
          bossTrophies: this.bossTrophies,
          activeContracts: this.activeContracts,
          activeMapConfig: {
            tier: this.activeMapConfig?.tier || this.tier,
            rarity: this.activeMapConfig?.rarity || "normal",
            mods: this.activeMapConfig?.mods || [],
            lockedModId: this.activeMapConfig?.lockedModId || null,
            portalOpen: false,
            portalTier: this.activeMapConfig?.portalTier || this.tier,
            portalBiomeId: this.activeMapConfig?.portalBiomeId || this.getBiome(this.tier).id
          },
          gemStash: this.gemStash,
          spellSlots: this.spellSlots.map(({ unlocked, unlockLevel, skillUid, supportUids, triggerUid, deliveryUid, effectUid }) => ({
            unlocked, unlockLevel, skillUid, supportUids: Array.isArray(supportUids) ? [...supportUids] : [triggerUid || null, deliveryUid || null, effectUid || null]
          }))
        }));
      } catch (_) {}
    }

    load() {
      if (typeof localStorage === "undefined") return;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const d = JSON.parse(raw);
        if (Number.isFinite(d.tier)) this.tier = Math.max(1, d.tier);
        if (Number.isFinite(d.highestTier)) this.highestTier = Math.max(1, d.highestTier);
        if (d.difficulty && DIFFICULTIES[d.difficulty]) this.difficulty = d.difficulty;
        if (typeof d.hasChosenStarter === "boolean") this.hasChosenStarter = d.hasChosenStarter;
        if (d.starterWeaponClass && WEAPON_CLASS_IDS.includes(d.starterWeaponClass)) this.starterWeaponClass = d.starterWeaponClass;
        if (Number.isFinite(d.level)) this.level = clamp(Math.round(d.level), 1, MAX_PLAYER_LEVEL);
        if (Number.isFinite(d.xp)) this.xp = this.level >= MAX_PLAYER_LEVEL ? 0 : Math.max(0, d.xp);
        this.xpToNext = this.level >= MAX_PLAYER_LEVEL ? 0 : (Number.isFinite(d.xpToNext) && d.xpToNext > 0 ? d.xpToNext : getXpToNextLevel(this.level));
        if (Number.isFinite(d.skillPoints)) this.skillPoints = Math.max(0, Math.round(d.skillPoints));
        if (Number.isFinite(d.gold)) this.gold = Math.max(0, d.gold);
        if (Number.isFinite(d.ignisEmbers)) this.ignisEmbers = Math.max(0, Math.round(d.ignisEmbers));
        if (Number.isFinite(d.runeEssence)) this.runeEssence = Math.max(0, Math.round(d.runeEssence));
        if (Number.isFinite(d.vendorSessionRerolls)) this.vendorSessionRerolls = Math.max(0, Math.round(d.vendorSessionRerolls));
        if (Number.isFinite(d.vendorTargetILvl)) this.vendorTargetILvl = Math.max(1, Math.round(d.vendorTargetILvl));
        else this.vendorTargetILvl = null;
        if (Number.isFinite(d.gamblePityCount)) this.gamblePityCount = Math.max(0, Math.round(d.gamblePityCount));
        if (Number.isFinite(d.totalKills)) this.totalKills = d.totalKills;
        if (Number.isFinite(d.bestDps)) this.bestDps = d.bestDps;
        if (typeof d.autoSellCommon === "boolean") this.autoSellCommon = d.autoSellCommon;
        if (d.clearedTiers && typeof d.clearedTiers === "object") this.clearedTiers = d.clearedTiers;
        if (Number.isFinite(d.breachesCleared)) this.breachesCleared = d.breachesCleared;
        if (Number.isFinite(d.nextGemUid)) this.nextGemUid = Math.max(1, d.nextGemUid);
        if (typeof d._firstSkillDropped === "boolean") this._firstSkillDropped = d._firstSkillDropped;
        if (typeof d._firstSupportDropped === "boolean") this._firstSupportDropped = d._firstSupportDropped;
        if (typeof d._secondSupportDropped === "boolean") this._secondSupportDropped = d._secondSupportDropped;
        if (d.bonuses) this.bonuses = { ...this.bonuses, ...d.bonuses };
        if (d.equipment) this.equipment = { ...this.equipment, ...d.equipment };
        if (Array.isArray(d.backpack)) this.backpack = d.backpack;
        if (Array.isArray(d.stash)) this.stash = d.stash;
        // v0.9.1 PoE Unique Rebalance + v0.9.5 Armor Rating migration for legacy saved items
        for (const k of Object.keys(this.equipment || {})) {
          normalizeLegacyUniqueItem(this.equipment[k]);
          normalizeLegacyArmorItem(this.equipment[k]);
        }
        (this.backpack || []).forEach((it) => { normalizeLegacyUniqueItem(it); normalizeLegacyArmorItem(it); });
        (this.stash || []).forEach((it) => { normalizeLegacyUniqueItem(it); normalizeLegacyArmorItem(it); });
        if (d.discoveredUniques && typeof d.discoveredUniques === "object") this.discoveredUniques = d.discoveredUniques;
        if (d.bossTrophies && typeof d.bossTrophies === "object") this.bossTrophies = d.bossTrophies;
        if (Array.isArray(d.activeContracts)) this.activeContracts = d.activeContracts;
        if (d.activeMapConfig && typeof d.activeMapConfig === "object") {
          this.activeMapConfig = { ...this.activeMapConfig, ...d.activeMapConfig, portalOpen: false };
        }
        if (Array.isArray(d.gemStash)) this.gemStash = d.gemStash;
        if (Array.isArray(d.spellSlots) && d.spellSlots.length === 4) {
          this.spellSlots = d.spellSlots.map((s, i) => ({
            ...this.spellSlots[i],
            ...s,
            slotIdx: i,
            ownerSlotId: `slot_${i}`,
            supportUids: Array.isArray(s.supportUids) && s.supportUids.length === 3
              ? [...s.supportUids]
              : [s.triggerUid || null, s.deliveryUid || null, s.effectUid || null],
            cd: 0, maxCd: 1, hitProcCd: 0, lastProcAt: -99
          }));
        }
        this.syncSpellSlotRefs();
      } catch (_) {}
    }
  }

  // =========================================================================
  // FULLSCREEN UI CONTROLLER (ROLA B — UX, Icons, Comparison & Juice)
  // =========================================================================
  class HordeApp {
    constructor() {
      this.engine = new HordeEngine({ startInHideout: true });
      this.canvas = document.querySelector("#game-canvas");
      this.renderer = new HordeRenderer(this.canvas, this.engine);
      this.openModal = null; // "gear" | "spells" | "maps" | "stash" | "ignis" | "vendor" | "contracts" | "weapons" | null
      this._stashTab = "gear"; // "gear" | "gems" | "uniques"
      this._ignisQuote = null;
      this._lastGambledItem = null;

      // UX / Juice tracking state (purely UI, zero engine logic changes)
      this._lastGold = this.engine.gold;
      this._prevGuardReady = true;
      this._prevLifeReady = true;
      this._prevSpeedReady = true;
      this._seenBackpackIds = new Set(this.engine.backpack.map((it) => it.id));
      this._seenRuneSnap = this._snapshotRunes();
      this._seenSpellUnlockCount = this.engine.spellSlots.filter((s) => s.unlocked).length;
      this._newGearCount = 0;
      this._newSpellNotif = false;
      this._lastForgedSlot = null;
      this._gearFeedback = null;
      this._confirmReset = false;
      this._confirmNewAdventure = false;
      this._openPickerKey = null;

      // v0.3.5 UI state for PoE Gem Link-Chains & Equipment 2.5 Visual Grid
      this._gemFilter = "all"; // "all" | "skill" | "trigger" | "delivery" | "effect"
      this._draggingGem = null; // { uid, kind, gemId }
      this._selectedGem = null; // { uid, kind, gemId } (click fallback)
      this._justSocketed = null; // { chainIdx, socketKind }
      this._bagFilterTab = "all"; // "all" | "weapon" | "armor_group" | "jewelry_group" | "rare_plus"
      this._bagSort = "power"; // "power" | "rarity" | "newest"
      this._draggingItem = null; // item object during drag
      this._justEquippedSlot = null;

      // Floating PoE-style hover tooltip element
      this._tooltipEl = document.querySelector("#arpg-tooltip");
      if (!this._tooltipEl && typeof document !== "undefined") {
        this._tooltipEl = document.createElement("div");
        this._tooltipEl.id = "arpg-tooltip";
        this._tooltipEl.className = "arpg-tooltip hidden";
        this._tooltipEl.setAttribute("role", "tooltip");
        (document.querySelector(".game-viewport") || document.body).appendChild(this._tooltipEl);
      }

      if (typeof window !== "undefined" && window.AudioEngine?.isMuted) {
        this.engine.muted = Boolean(window.AudioEngine.isMuted());
      }
      this.hydrateStaticIcons();
      this.bindEvents();
      this.updateHud();

      // v0.3.5: First-time / fresh adventure — show 1-of-5 Starter Weapon Picker & pause until chosen!
      if (!this.engine.hasChosenStarter) {
        this.engine.state = "paused";
        this.showStarterWeaponOverlay();
      }
      this.startLoop();
    }

    ico(name, opts = {}) {
      const lib = getIconLib();
      return lib ? lib.render(name, opts) : "";
    }

    _snapshotRunes() {
      return (this.engine.gemStash || [])
        .map((g) => `${g.uid}:${g.gemId}:${g.tier}`)
        .join("|");
    }

    hydrateStaticIcons() {
      document.querySelectorAll("[data-ico]").forEach((el) => {
        el.innerHTML = this.ico(el.dataset.ico, { size: 16 });
      });
      this.syncMuteButton();
    }

    syncMuteButton() {
      const btn = document.querySelector("#btn-mute");
      if (!btn) return;
      const ae = typeof window !== "undefined" ? window.AudioEngine : null;
      const allMuted = Boolean(this.engine.muted) && (!ae || ae.isMusicMuted?.());
      const anyMuted = Boolean(this.engine.muted);
      btn.classList.toggle("is-muted", anyMuted);
      btn.innerHTML = this.ico(allMuted || anyMuted ? "sound_off" : "sound_on", {
        size: 16,
        color: anyMuted ? "#f87171" : "#e2e8f0"
      });
      btn.title = "Mikser Dźwięku i Muzyki (Klik: Mikser • Prawoklik: Szybkie Wyciszenie)";
    }

    toggleAudioMixer(forceState = null) {
      let pop = document.querySelector("#audio-mixer-popover");
      if (!pop) {
        pop = document.createElement("div");
        pop.id = "audio-mixer-popover";
        pop.className = "audio-mixer-popover hidden";
        document.body.appendChild(pop);
      }
      const nextOpen = forceState !== null ? forceState : pop.classList.contains("hidden");
      if (!nextOpen) {
        pop.classList.add("hidden");
        return;
      }
      this.renderAudioMixer(pop);
      pop.classList.remove("hidden");
    }

    renderAudioMixer(pop) {
      const ae = typeof window !== "undefined" ? window.AudioEngine : null;
      const sfxVol = Math.round(((ae?.getSfxVolume?.() ?? 0.65)) * 100);
      const musVol = Math.round(((ae?.getMusicVolume?.() ?? 0.32)) * 100);
      const sfxMuted = Boolean(ae?.isMuted?.() ?? this.engine.muted);
      const musMuted = Boolean(ae?.isMusicMuted?.() ?? false);
      const spellAudio = Boolean(ae?.isSpellCastAudioEnabled?.() ?? true);
      const curBiome = this.engine.getBiome();

      pop.innerHTML = `
        <div class="mixer-head">
          <strong>${this.ico("sound_on", { size: 14, color: "#fef08a" })} Mikser Audio</strong>
          <button type="button" class="mixer-close" id="mixer-close-btn">${this.ico("close", { size: 13 })}</button>
        </div>
        <div class="mixer-track-pill">
          ${this.ico("sparkle", { size: 12, color: "#c084fc" })}
          <span>Muzyka Biomu: <strong>${curBiome.name}</strong></span>
        </div>
        <div class="mixer-row">
          <div class="mixer-row-top">
            <span>Efekty (SFX)</span>
            <div class="mixer-row-right">
              <strong id="mixer-sfx-val">${sfxVol}%</strong>
              <button type="button" class="mixer-mute-chip ${sfxMuted ? "muted" : ""}" id="mixer-sfx-mute">${sfxMuted ? "Wyciszono" : "Wł."}</button>
            </div>
          </div>
          <input type="range" id="mixer-sfx-slider" min="0" max="100" value="${sfxVol}" />
        </div>
        <div class="mixer-row">
          <div class="mixer-row-top">
            <span>Muzyka (BGM)</span>
            <div class="mixer-row-right">
              <strong id="mixer-mus-val">${musVol}%</strong>
              <button type="button" class="mixer-mute-chip ${musMuted ? "muted" : ""}" id="mixer-mus-mute">${musMuted ? "Wyciszono" : "Wł."}</button>
            </div>
          </div>
          <input type="range" id="mixer-mus-slider" min="0" max="100" value="${musVol}" />
        </div>
        <label class="mixer-check">
          <input type="checkbox" id="mixer-spell-audio" ${spellAudio ? "checked" : ""} />
          <span>Dźwięki rzucania zaklęć</span>
        </label>
      `;

      pop.querySelector("#mixer-close-btn")?.addEventListener("click", () => this.toggleAudioMixer(false));
      pop.querySelector("#mixer-sfx-slider")?.addEventListener("input", (e) => {
        const v = Number(e.target.value);
        const lbl = pop.querySelector("#mixer-sfx-val");
        if (lbl) lbl.textContent = `${v}%`;
        if (ae?.setSfxVolume) ae.setSfxVolume(v / 100);
        if (v > 0 && this.engine.muted) {
          this.engine.muted = false;
          ae?.setMuted?.(false);
          this.syncMuteButton();
        }
      });
      pop.querySelector("#mixer-mus-slider")?.addEventListener("input", (e) => {
        const v = Number(e.target.value);
        const lbl = pop.querySelector("#mixer-mus-val");
        if (lbl) lbl.textContent = `${v}%`;
        if (ae?.setMusicVolume) ae.setMusicVolume(v / 100);
        if (v > 0 && ae?.isMusicMuted?.()) {
          ae.setMusicMuted(false);
          this.renderAudioMixer(pop);
        }
      });
      pop.querySelector("#mixer-sfx-mute")?.addEventListener("click", () => {
        this.engine.muted = !this.engine.muted;
        ae?.setMuted?.(this.engine.muted);
        this.syncMuteButton();
        this.renderAudioMixer(pop);
      });
      pop.querySelector("#mixer-mus-mute")?.addEventListener("click", () => {
        if (ae?.toggleMusicMute) ae.toggleMusicMute();
        this.syncMuteButton();
        this.renderAudioMixer(pop);
      });
      pop.querySelector("#mixer-spell-audio")?.addEventListener("change", (e) => {
        ae?.setSpellCastAudioEnabled?.(e.target.checked);
      });
    }

    pulseEl(el, cls, ms = 420) {
      if (!el) return;
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
      window.setTimeout(() => el.classList.remove(cls), ms);
    }

    showToast(text, iconName = "sparkle", color = "#facc15") {
      const layer = document.querySelector("#hud-toast-layer");
      if (!layer) return;
      const div = document.createElement("div");
      div.className = "hud-toast";
      div.style.setProperty("--toast-col", color);
      div.innerHTML = `${this.ico(iconName, { size: 16, color })}<span>${text}</span>`;
      layer.appendChild(div);
      window.setTimeout(() => div.remove(), 2550);
    }

    // =========================================================================
    // FLOATING PoE-STYLE HOVER TOOLTIP (#arpg-tooltip)
    // =========================================================================
    showTooltip(html, evt) {
      const el = this._tooltipEl;
      if (!el || !html) return;
      el.innerHTML = html;
      el.classList.remove("hidden");
      el.setAttribute("aria-hidden", "false");
      if (evt) this.positionTooltip(evt);
    }

    positionTooltip(evt) {
      const el = this._tooltipEl;
      if (!el || el.classList.contains("hidden") || !evt) return;
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const pad = 14;
      const offset = 16;
      const rect = el.getBoundingClientRect();
      const tw = rect.width || 300;
      const th = rect.height || 180;

      let x = evt.clientX + offset;
      let y = evt.clientY + offset;
      if (x + tw + pad > vw) x = Math.max(pad, evt.clientX - tw - offset);
      if (y + th + pad > vh) y = Math.max(pad, vh - th - pad);
      if (y < pad) y = pad;

      el.style.left = `${Math.round(x)}px`;
      el.style.top = `${Math.round(y)}px`;
    }

    hideTooltip() {
      const el = this._tooltipEl;
      if (!el) return;
      el.classList.add("hidden");
      el.setAttribute("aria-hidden", "true");
    }

    _getSlotDisplayName(it, slotOverride = null) {
      const sl = slotOverride || it?.slot;
      if (sl === "shield") {
        if (it?.offhandSubtype === "quiver") return "Kołczan (Druga Ręka)";
        if (it?.offhandSubtype === "focus") return "Fokus (Druga Ręka)";
        return "Tarcza (Druga Ręka)";
      }
      const map = {
        helmet: "Hełm",
        amulet: "Amulet",
        weapon: "Broń",
        armor: "Zbroja",
        boots: "Buty",
        ring: "Pierścień",
        ring2: "Pierścień II"
      };
      return map[sl] || "Przedmiot";
    }

    buildItemTooltipHtml(it, opts = {}) {
      if (!it) return "";
      const isEquipped = Boolean(opts.isEquipped);
      const cmp = isEquipped ? null : this.compareToEquipped(it, opts.compareSlot || null);
      const s = this.getEffectiveStats(it);
      const diffMap = {};
      if (cmp) {
        for (const d of cmp.diffs) diffMap[d.key] = d;
      }

      const rarityCol = it.color || "#cbd5e1";
      const slotLabel = this._getSlotDisplayName(it);
      const sellVal = getItemSellValue(it);
      const iLvl = Number.isFinite(it.itemLevel) ? it.itemLevel : 1;
      const reqLvl = Number.isFinite(it.reqLevel) ? it.reqLevel : 1;
      const tooHighLvl = reqLvl > (this.engine?.level || 1);
      const isEmp = Boolean(it.isEmpowered);

      let classPassiveHtml = "";
      if (tooHighLvl && !isEquipped) {
        classPassiveHtml += `
          <div class="tt-passive-box tt-warn-box" style="--pcol:#f87171">
            <div class="tt-box-hdr">
              ${this.ico("lock", { size: 13, color: "#f87171" })}
              <strong>Wymagany Poziom ${reqLvl}</strong>
            </div>
            <p>Masz obecnie Poziom ${this.engine?.level || 1}. Zdobądź wyższy poziom, aby założyć ten przedmiot.</p>
          </div>
        `;
      }
      if (isEmp) {
        const rerollUsed = it.powerRerolls || 0;
        const rerollLabel = it.uniqueId ? "" : (rerollUsed >= 2 ? " • Zahartowany na Stałe" : ` • Przekucia Mocy: ${rerollUsed}/2`);
        classPassiveHtml += `
          <div class="tt-empowered-banner">
            <span>✦ PRZEDMIOT Z POŚWIATĄ</span>
            <small>Kuźnia Ignisa: +${it.forgeTier || 0}/${it.maxForgeTier || 5}${rerollLabel}</small>
          </div>
        `;
      } else if ((it.forgeTier || 0) > 0) {
        const maxFT = it.maxForgeTier || (it.uniqueId ? 5 : 3);
        classPassiveHtml += `
          <div class="tt-empowered-banner" style="border-color:rgba(251,146,60,0.45);background:rgba(124,45,18,0.28);">
            <span>🔨 HARTOWANIE KUŹNI IGNISA</span>
            <small>Poziom +${it.forgeTier}/${maxFT} (+${it.forgeTier * 7}% statystyk)</small>
          </div>
        `;
      }
      if (it.slot === "weapon") {
        const wc = getWeaponClassDef(it.weaponClass || (it.isStaff ? "staff" : "sword"));
        if (wc && wc.classPassive) {
          const detailsHtml = Array.isArray(wc.classPassive.details) && wc.classPassive.details.length > 0
            ? `<ul class="tt-passive-list">${wc.classPassive.details.map((d) => `<li>${d}</li>`).join("")}</ul>`
            : `<p>${wc.classPassive.desc || wc.classPassive.shortDesc || ""}</p>`;
          const ohRule = ContentCatalog?.getOffhandRuleLabel ? ContentCatalog.getOffhandRuleLabel(wc.id) : "";
          classPassiveHtml += `
            <div class="tt-passive-box" style="--pcol:${wc.accentColor || "#fb923c"}">
              <div class="tt-box-hdr">
                ${this.ico(wc.classPassive.svgIcon || wc.svgIcon || "sword", { size: 13, color: wc.accentColor || "#fb923c" })}
                <strong>Pasywka Klasy: ${wc.classPassive.name}</strong>
              </div>
              ${detailsHtml}
              ${ohRule ? `<div class="tt-offhand-rule">${ohRule}</div>` : ""}
            </div>
          `;
        }
      } else if (it.slot === "shield" && !isEquipped) {
        const chk = this.engine.canEquipOffhand(it);
        if (!chk.ok) {
          classPassiveHtml += `
            <div class="tt-passive-box tt-warn-box" style="--pcol:#f87171">
              <div class="tt-box-hdr">
                ${this.ico("warning", { size: 13, color: "#f87171" })}
                <strong>Niezgodne z obecną bronią</strong>
              </div>
              <p>${chk.reason}</p>
            </div>
          `;
        }
      }

      const statDefs = [
        { key: "atk", label: "Atak", ico: "sword", suffix: "" },
        { key: "spell", label: "Moc Zaklęć", ico: "sparkle", suffix: "" },
        { key: "hp", label: "Życie", ico: "heart", suffix: "" },
        { key: "armor", label: "Pancerz", ico: "shield", suffix: "" },
        { key: "crit", label: "Szansa Krytyka", ico: "target", suffix: "%" },
        { key: "leech", label: "Kradzież Życia", ico: "leech", suffix: "%" },
        { key: "movePct", label: "Prędkość Biegu", ico: "speed", suffix: "%" },
        { key: "cdrPct", label: "Skrócenie Odnowienia", ico: "clock", suffix: "%" }
      ];

      const statRows = [];
      for (const def of statDefs) {
        const val = s[def.key] || 0;
        const diff = diffMap[def.key];
        if (val === 0 && !diff) continue;
        let deltaHtml = "";
        if (diff && diff.delta !== 0) {
          const pos = diff.delta > 0;
          deltaHtml = `<span class="tt-delta ${pos ? "pos" : "neg"}">${pos ? "+" : ""}${diff.delta}${def.suffix} ${pos ? "▲" : "▼"}</span>`;
        }
        statRows.push(`
          <div class="tt-stat-row">
            <span class="tt-stat-lbl">${this.ico(def.ico, { size: 13 })} ${def.label}</span>
            <span class="tt-stat-val">+${val}${def.suffix} ${deltaHtml}</span>
          </div>
        `);
      }

      const renderTraitBox = (tr, badgeLabel = null) => {
        if (!tr) return "";
        const col = tr.color || "#c084fc";
        return `
          <div class="tt-trait-box" style="--tcol:${col}">
            <div class="tt-box-hdr">
              ${this.ico(tr.svgIcon || "sparkle", { size: 13, color: col })}
              <strong>${tr.name}</strong>
              ${badgeLabel ? `<span class="tt-trait-tag">${badgeLabel}</span>` : ""}
            </div>
            <p>${tr.shortDesc || tr.desc || ""}</p>
          </div>
        `;
      };

      const uniqueHtml = it.isUnique && it.uniquePassive ? `
        <div class="tt-unique-box">
          <div class="tt-box-hdr">
            ${this.ico("fire", { size: 13, color: "#fb923c" })}
            <strong>Moc Unikatu: ${it.uniquePassive.name}</strong>
          </div>
          <p>${it.uniquePassive.desc}</p>
        </div>
      ` : "";

      const flavorHtml = it.isUnique && it.flavor
        ? `<div class="tt-flavor">„${it.flavor}”</div>`
        : "";

      const cmpBadge = !isEquipped && cmp
        ? (cmp.isEmptySlot
          ? `<span class="tt-cmp-badge empty">Pusty slot</span>`
          : cmp.isUpgrade
            ? `<span class="tt-cmp-badge up">▲ Lepsze od założonego</span>`
            : `<span class="tt-cmp-badge down">▼ Słabsze od założonego</span>`)
        : `<span class="tt-cmp-badge eq">Założony przedmiot</span>`;

      return `
        <div class="tt-card ${it.isUnique ? "is-unique" : ""} ${isEmp ? "is-empowered" : ""}" style="--rcol:${rarityCol}">
          <div class="tt-head">
            <div class="tt-ico-frame ${isEmp ? "is-empowered" : ""}"><img src="${it.icon}" alt="" /></div>
            <div class="tt-head-meta">
              <div class="tt-kicker">
                <span>${it.isUnique ? "UNIKAT" : it.rarity}</span>
                <span>•</span>
                <span>${slotLabel}</span>
                <span class="item-lvl-pill">iLvl ${iLvl}</span>
                <span class="item-lvl-pill ${tooHighLvl ? "req-fail" : ""}">Wym. Poz. ${reqLvl}</span>
                ${this._weaponClassPill(it)}
              </div>
              <strong class="tt-name" style="color:${rarityCol}">${isEmp && !it.isUnique ? "✦ " : ""}${it.name}${it.upgrade ? ` +${it.upgrade}` : ""}</strong>
              ${cmpBadge}
            </div>
          </div>
          ${classPassiveHtml}
          <div class="tt-stats">
            ${statRows.length > 0 ? statRows.join("") : `<div class="tt-stat-empty">Brak bazowych statystyk</div>`}
          </div>
          ${this._renderItemPowerCard(it.power, false)}
          ${renderTraitBox(it.trait, it.secondTrait ? "Cecha I" : null)}
          ${renderTraitBox(it.secondTrait, "Cecha II")}
          ${uniqueHtml}
          ${flavorHtml}
          <div class="tt-foot">
            <span class="tt-price">${this.ico("gold", { size: 12, color: "#facc15" })} Sprzedaż: +${sellVal} Złota</span>
            <span class="tt-hint">${isEquipped ? (it.slot === "weapon" ? "Założona broń (podmień z plecaka)" : "LPM / PPM: Zdejmij do plecaka") : "LPM: Załóż • PPM: Sprzedaj • Przeciągnij"}</span>
          </div>
        </div>
      `;
    }

    buildGemTooltipHtml(gem) {
      if (!gem) return "";
      const isSkill = gem.kind === "skill";
      const def = isSkill ? SPELLS[gem.gemId] : RUNES[gem.gemId];
      if (!def) return "";
      const tier = gem.tier || 1;
      const catMeta = isSkill
        ? { label: "Klejnot Zaklęcia", col: "#c084fc", ico: "spells" }
        : gem.kind === "trigger"
          ? { label: "Rytm / Odnowienie", col: "#fbbf24", ico: "clock" }
          : gem.kind === "delivery"
            ? { label: "Kształt Zaklęcia", col: "#38bdf8", ico: "sparkle" }
            : { label: "Efekt Dodatkowy", col: "#2dd4bf", ico: "fire" };
      const col = def.color || catMeta.col;
      const desc = isSkill ? (def.shortDesc || "") : (typeof def.desc === "function" ? def.desc(tier) : (def.shortDesc || ""));
      const shortStat = !isSkill && typeof def.shortStat === "function" ? def.shortStat(tier) : null;
      const hasDup = !gem._isVendorPreview && tier < MAX_GEM_TIER && this.engine.gemStash.some(
        (g) => g.uid !== gem.uid && g.kind === gem.kind && g.gemId === gem.gemId && g.tier === tier && g.equippedChain === null
      );
      const eqLabel = gem._isVendorPreview
        ? "Towar u Kupca Zdzisława"
        : (gem.equippedChain !== null && gem.equippedChain !== undefined
          ? `Osadzony w Łańcuchu #${gem.equippedChain + 1}`
          : "Wolny w Skrytce");

      // v0.6.1 Skill Gem T2 -> T5 Evolution Ladder
      const tierPerks = isSkill && Array.isArray(SKILL_TIER_PERKS[gem.gemId]) ? SKILL_TIER_PERKS[gem.gemId] : [];
      const tierLadderHtml = tierPerks.length > 0 ? `
        <div class="tt-tier-ladder">
          <div class="tt-tier-ladder-hdr">✦ EWOLUCJA ZAKLĘCIA (FUZJA T1 → T${MAX_GEM_TIER})</div>
          ${tierPerks.map((p) => {
            const unlocked = tier >= p.tier;
            const isNext = tier + 1 === p.tier;
            const cls = unlocked ? "is-unlocked" : isNext ? "is-next" : "is-locked";
            const mark = unlocked ? "✦" : isNext ? "▸" : "○";
            return `
              <div class="tt-tier-row ${cls}">
                <span class="tt-tier-tag t${p.tier}">${mark} T${p.tier}</span>
                <div class="tt-tier-txt">
                  <strong>${p.title}:</strong> <span>${p.desc}</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      ` : "";

      // Live Exact Gem Damage & Synergy Calculator (v0.5.5!)
      const preview = this.engine.computeGemDamagePreview(gem);
      let calcBlockHtml = "";
      if (isSkill && preview?.standalone) {
        const m = preview.isEquipped && preview.linked ? preview.linked : preview.standalone;
        const statusNames = { burn: "🔥 Podpalenie", chill: "❄️ Mróz", poison: "☣️ Trucizna", shock: "⚡ Porażenie", bleed: "🩸 Krwawienie", sunder: "🛡️ Rozbicie" };
        const statusChips = (m.statuses || []).map((k) => `<span class="tt-dmg-chip">${statusNames[k] || k}</span>`).join("");
        if (m.isSupportUtility) {
          calcBlockHtml = `
            <div class="tt-dmg-calc">
              <div class="tt-dmg-calc-hdr"><span>💚 KALKULATOR LECZENIA (TWOJE STATYSTYKI)</span></div>
              <div class="tt-dmg-grid">
                <div class="tt-dmg-cell"><span>Leczenie / użycie</span><strong style="color:#4ade80">+${m.healAmt} HP</strong></div>
                <div class="tt-dmg-cell"><span>Bariera / użycie</span><strong style="color:#38bdf8">+${m.barrierAmt}</strong></div>
                <div class="tt-dmg-cell"><span>Efektywne odnowienie</span><strong>${m.realCdSingle.toFixed(2)}s</strong></div>
                <div class="tt-dmg-cell"><span>Śr. Leczenie / s</span><strong style="color:#86efac">+${m.hps} HP/s</strong></div>
              </div>
            </div>
          `;
        } else {
          const boostNote = preview.isEquipped && preview.linked && preview.linked.supportCount > 0
            ? `<span class="tt-dmg-boost ${preview.linked.supportGainPct >= 0 ? "pos" : "neg"}">Wsparcia (${preview.linked.supportCount}): ${preview.linked.supportGainPct >= 0 ? "+" : ""}${preview.linked.supportGainPct}% DPS</span>`
            : `<span class="tt-dmg-boost">Bazowo (bez wsparć)</span>`;
          calcBlockHtml = `
            <div class="tt-dmg-calc">
              <div class="tt-dmg-calc-hdr">
                <span>⚔️ KALKULATOR OBRAŻEŃ</span>
                ${boostNote}
              </div>
              <div class="tt-dmg-grid">
                <div class="tt-dmg-cell"><span>Zwykły cios</span><strong>${this._formatBigNum(m.rawHit)}</strong></div>
                <div class="tt-dmg-cell"><span>Cios Krytyczny</span><strong style="color:#facc15">${this._formatBigNum(m.critHit)}!</strong></div>
                <div class="tt-dmg-cell"><span>DPS w Bossa (1 cel)</span><strong style="color:#fb923c">${this._formatBigNum(m.dpsSingle)}/s</strong></div>
                <div class="tt-dmg-cell"><span>DPS w Hordę (AoE)</span><strong style="color:#c084fc">${this._formatBigNum(m.dpsAoe)}/s</strong></div>
              </div>
              <div class="tt-dmg-meta-row">
                <span>${m.deliverySummary}</span>
                <span>CD: <strong>${m.realCdSingle.toFixed(2)}s</strong> • Mana: <strong>${m.manaPerSec}/s</strong></span>
              </div>
              ${statusChips ? `<div class="tt-dmg-chips">${statusChips}</div>` : ""}
            </div>
          `;
        }
      } else if (!isSkill && preview) {
        const impacts = (preview.chainImpacts || []).slice(0, 4);
        calcBlockHtml = `
          <div class="tt-dmg-calc">
            <div class="tt-dmg-calc-hdr"><span>🔗 WPŁYW NA TWOJE ŁAŃCUCHY ZAKLĘĆ</span></div>
            ${impacts.length === 0
              ? `<div class="tt-dmg-empty">Osadź Klejnot Zaklęcia w Łańcuchu, aby zobaczyć dokładny przyrost DPS tego wsparcia!</div>`
              : `<div class="tt-impact-list">
                  ${impacts.map((imp) => {
                    const sSign = imp.deltaSingle >= 0 ? "+" : "";
                    const aSign = imp.deltaAoe >= 0 ? "+" : "";
                    return `
                      <div class="tt-impact-row ${imp.alreadyInside ? "is-active" : ""}">
                        <span class="tt-imp-name" style="color:${imp.spellColor}">#${imp.chainIdx + 1} ${imp.spellName}${imp.alreadyInside ? " (wsadzone)" : ""}</span>
                        <span class="tt-imp-vals">
                          <strong class="${imp.deltaSingle >= 0 ? "pos" : "neg"}">Boss: ${sSign}${this._formatBigNum(imp.deltaSingle)}/s (${sSign}${imp.pctSingle}%)</strong>
                          <span class="tt-imp-aoe">Horda: ${aSign}${this._formatBigNum(imp.deltaAoe)}/s</span>
                        </span>
                      </div>
                    `;
                  }).join("")}
                </div>`}
          </div>
        `;
      }

      const gemQual = gem.quality || 0;
      const qualSteps = Math.floor(gemQual / 5);
      const qualPillHtml = gemQual > 0
        ? (gem.awakened
          ? `<span class="tt-pill pos" style="border-color:#facc15;color:#fef08a;background:rgba(120,53,15,0.45);">✦ PRZEBUDZONY +${gemQual}% (+${isSkill ? (qualSteps * 3) : (qualSteps * 2.5)}% mocy)</span>`
          : `<span class="tt-pill pos" style="border-color:#38bdf8;color:#bae6fd;">💎 Jakość +${gemQual}% (+${isSkill ? (qualSteps * 3) : (qualSteps * 2.5)}% mocy)</span>`)
        : "";

      return `
        <div class="tt-card tt-gem-card ${gem.awakened ? "is-awakened" : ""}" style="--rcol:${col}">
          <div class="tt-head">
            <div class="tt-ico-frame"><img src="${def.icon}" alt="" /></div>
            <div class="tt-head-meta">
              <div class="tt-kicker">
                <span style="color:${catMeta.col}">${catMeta.label}</span>
                ${isSkill && def.tag ? `<span>• ${def.tag}</span>` : ""}
              </div>
              <strong class="tt-name" style="color:${col}">${gem.awakened ? "✦ " : ""}${def.name} <span class="tt-tier-badge">[T${tier}]</span></strong>
              <span class="tt-cmp-badge ${gem.equippedChain !== null && gem.equippedChain !== undefined ? "eq" : "empty"}">${eqLabel}</span>
            </div>
          </div>
          ${isSkill ? `
            <div class="tt-gem-pills">
              <span class="tt-pill">${this.ico("clock", { size: 12, color: "#fef08a" })} Bazowe CD: <strong>${(def.baseCd || 3).toFixed(1)}s</strong></span>
              <span class="tt-pill">${this.ico("mana", { size: 12, color: "#38bdf8" })} Koszt: <strong>${def.manaCost} Many</strong></span>
              ${tier > 1 ? `<span class="tt-pill pos">+${(tier - 1) * 16}% Bazowej Mocy (T${tier})</span>` : ""}
              ${qualPillHtml}
            </div>
          ` : (shortStat || qualPillHtml) ? `
            <div class="tt-gem-pills">
              ${shortStat ? `<span class="tt-pill" style="border-color:${col};color:${col}">${shortStat}</span>` : ""}
              ${qualPillHtml}
            </div>
          ` : ""}
          ${calcBlockHtml}
          <p class="tt-gem-desc">${desc}</p>
          ${tierLadderHtml}
          ${hasDup ? `<div class="tt-fuse-note">${this.ico("sparkle", { size: 13, color: "#fef08a" })} Masz duplikat! Możesz połączyć 2× [T${tier}] → [T${tier + 1}]!</div>` : ""}
          <div class="tt-foot">
            <span class="tt-hint">${gem._isVendorPreview ? "Kup, aby dodać do Skrytki Klejnotów i łączyć do T5" : "Przeciągnij do pasującego gniazda lub kliknij"}</span>
          </div>
        </div>
      `;
    }

    attachTooltipEvents(el, getHtmlFn) {
      if (!el) return;
      el.addEventListener("mouseenter", (e) => {
        if (this._draggingItem || this._draggingGem) return;
        const html = getHtmlFn();
        if (html) this.showTooltip(html, e);
      });
      el.addEventListener("mousemove", (e) => {
        if (this._draggingItem || this._draggingGem) { this.hideTooltip(); return; }
        this.positionTooltip(e);
      });
      el.addEventListener("mouseleave", () => this.hideTooltip());
    }

    showGemDiscoveryBanner(ev) {
      const layer = document.querySelector("#hud-toast-layer");
      if (!layer || !ev || !ev.rune) return;
      const rune = ev.rune;
      const tier = ev.tier || 1;
      const isSkill = Boolean(ev.isSkill || ev.kind === "skill");
      const slotMeta = isSkill
        ? { label: "Zaklęcie • Fioletowe Gniazdo", col: "#c084fc" }
        : rune.slot === "trigger"
          ? { label: "Rytm / Odnowienie • Złote Gniazdo", col: "#fbbf24" }
          : rune.slot === "delivery"
            ? { label: "Kształt • Błękitne Gniazdo", col: "#38bdf8" }
            : { label: "Efekt • Szmaragdowe Gniazdo", col: "#2dd4bf" };
      const titleText = isSkill
        ? (ev.isNew ? "NOWY KLEJNOT ZAKLĘCIA!" : "ZDOBYTO KLEJNOT ZAKLĘCIA!")
        : (ev.isNew ? "ODKRYTO NOWY KLEJNOT WSPARCIA!" : "ZDOBYTO KLEJNOT WSPARCIA!");
      const descText = isSkill
        ? `${rune.shortDesc || ""} (Bazowe odnowienie: ${(rune.baseCd || 3).toFixed(1)}s)`
        : (typeof rune.desc === "function" ? rune.desc(tier) : (rune.shortDesc || ""));

      layer.querySelectorAll(".gem-discovery-banner").forEach((el) => el.remove());

      const banner = document.createElement("div");
      banner.className = `gem-discovery-banner ${isSkill ? "is-skill" : ""} ${ev.isNew ? "is-new" : "is-upgrade"}`;
      banner.style.setProperty("--gem-col", rune.color || slotMeta.col);
      banner.innerHTML = `
        <div class="gem-banner-sheen" aria-hidden="true"></div>
        <div class="gem-banner-ico-wrap">
          <img src="${rune.icon}" alt="${rune.name}" />
          <span class="gem-banner-tier">T${tier}</span>
        </div>
        <div class="gem-banner-body">
          <div class="gem-banner-kicker">
            ${this.ico(isSkill ? "spells" : "rune", { size: 14, color: "#fef08a" })}
            <span>${titleText}</span>
            <span class="gem-banner-slot-tag" style="--sc:${slotMeta.col}">${slotMeta.label}</span>
          </div>
          <div class="gem-banner-name" style="color:${rune.color || slotMeta.col}">${rune.name} <span class="gem-tier-inline">[T${tier}]</span></div>
          <div class="gem-banner-desc">${descText}</div>
          <div class="gem-banner-hint">${this.ico("spells", { size: 13, color: "#fef08a" })} Otwórz <kbd>L</kbd> i wepnij w łańcuch zaklęć!</div>
        </div>
      `;
      layer.appendChild(banner);
      window.setTimeout(() => banner.remove(), 4850);
    }

    showLegendaryDropBanner(ev) {
      const layer = document.querySelector("#hud-toast-layer");
      if (!layer || !ev || !ev.item) return;
      const it = ev.item;
      const isUnique = Boolean(it.isUnique);
      const col = it.color || (isUnique ? "#f97316" : "#facc15");
      const kicker = isUnique ? "UNIKATOWY ŁUP BOSSA!" : "LEGENDARNY ŁUP!";
      const slotName = this._getSlotDisplayName(it);
      const traitsLine = [it.trait?.name, it.secondTrait?.name, it.uniquePassive?.name].filter(Boolean).join(" • ");

      layer.querySelectorAll(".legendary-drop-banner").forEach((el) => el.remove());

      const banner = document.createElement("div");
      banner.className = `legendary-drop-banner ${isUnique ? "is-unique" : ""}`;
      banner.style.setProperty("--leg-col", col);
      banner.innerHTML = `
        <div class="leg-banner-sheen" aria-hidden="true"></div>
        <div class="leg-banner-ico-wrap">
          <img src="${it.icon}" alt="${it.name}" />
        </div>
        <div class="leg-banner-body">
          <div class="leg-banner-kicker">
            ${this.ico(isUnique ? "fire" : "crown", { size: 15, color: "#fef08a" })}
            <span>${kicker}</span>
            <span class="leg-banner-slot">${slotName}</span>
          </div>
          <div class="leg-banner-name" style="color:${col}">${it.name}</div>
          ${traitsLine ? `<div class="leg-banner-traits">${this.ico("sparkle", { size: 13, color: "#fef08a" })} ${traitsLine}</div>` : ""}
          <div class="leg-banner-hint">Podejdź lub kliknij łup na arenie, aby podnieść!</div>
        </div>
      `;
      layer.appendChild(banner);
      window.setTimeout(() => banner.remove(), 5200);
    }

    showLevelUpBanner(ev) {
      const layer = document.querySelector("#hud-toast-layer");
      if (!layer || !ev) return;
      const lvl = ev.level || this.engine.level || 1;
      const isMax = Boolean(ev.isMaxLevel || lvl >= MAX_PLAYER_LEVEL);
      const subTxt = isMax ? "MAKSYMALNY POZIOM!" : "+1 Punkt Drzewka";
      layer.querySelectorAll(".levelup-hud-banner").forEach((el) => el.remove());

      const banner = document.createElement("div");
      banner.className = "levelup-hud-banner";
      banner.innerHTML = `
        <div class="levelup-banner-sheen" aria-hidden="true"></div>
        <span class="levelup-banner-ico">${this.ico("xp", { size: 17, color: "#fef08a" })}</span>
        <strong class="levelup-banner-title">POZIOM ${lvl}!</strong>
        <span class="levelup-banner-sep" aria-hidden="true">•</span>
        <span class="levelup-banner-sub">${subTxt}</span>
      `;
      layer.appendChild(banner);
      window.setTimeout(() => banner.remove(), 2650);
    }

    // Effective item stats helper (mirrors HordeEngine.getHeroStats scaling for accurate visual comparison!)
    getEffectiveStats(it) {
      return getEffectiveItemStats(it);
    }

    compareToEquipped(it, targetSlotOverride = null) {
      let slotToCompare = targetSlotOverride || it.slot;
      if (it.slot === "ring" && !targetSlotOverride) {
        const r1 = this.engine.equipment.ring;
        const r2 = this.engine.equipment.ring2;
        if (!r1) slotToCompare = "ring";
        else if (!r2) slotToCompare = "ring2";
        else slotToCompare = this.getEffectiveStats(r1).power <= this.getEffectiveStats(r2).power ? "ring" : "ring2";
      }
      const eq = this.engine.equipment[slotToCompare];
      const next = this.getEffectiveStats(it);
      const curr = this.getEffectiveStats(eq);
      const defs = [
        { key: "atk", label: "Ataku", suffix: "" },
        { key: "spell", label: "Magii", suffix: "" },
        { key: "hp", label: "Życia", suffix: "" },
        { key: "armor", label: "Pancerza", suffix: "" },
        { key: "crit", label: "Krytyka", suffix: "%" },
        { key: "leech", label: "Kradzieży", suffix: "%" },
        { key: "movePct", label: "Biegu", suffix: "%" },
        { key: "cdrPct", label: "Szybsze Czary", suffix: "%" }
      ];
      const diffs = [];
      for (const d of defs) {
        const delta = next[d.key] - curr[d.key];
        if (delta !== 0) diffs.push({ key: d.key, label: d.label, delta, suffix: d.suffix });
      }
      // v0.5.0 Build Synergy check (matches hero's weapon class strengths!)
      const wClass = this.engine.getHeroStats().weaponClass || "sword";
      const hasSynergy = Boolean(
        (wClass === "staff" && (next.spell > 0 || next.cdrPct > 0)) ||
        (wClass === "bow" && (next.crit > 0 || next.movePct > 0 || it.weaponClass === "bow")) ||
        (wClass === "daggers" && (next.crit > 0 || next.leech > 0 || it.weaponClass === "daggers")) ||
        (wClass === "warhammer" && (next.hp > 0 || next.atk > 0 || it.weaponClass === "warhammer")) ||
        (wClass === "sword" && (next.armor > 0 || next.atk > 0 || it.weaponClass === "sword")) ||
        it.isUnique
      );
      return {
        isEmptySlot: !eq,
        isUpgrade: !eq || next.power > curr.power + 0.5,
        offDelta: next.offense - curr.offense,
        defDelta: next.defense - curr.defense,
        tempoDelta: next.tempo - curr.tempo,
        hasSynergy,
        diffs
      };
    }

    bindEvents() {
      // WASD + Arrow keys + Quick choice hotkeys
      window.addEventListener("keydown", (e) => {
        if (["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;

        // Starter weapon hotkeys 1-5 while choosing initial weapon
        if (!this.engine.hasChosenStarter) {
          if (["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"].includes(e.code)) {
            const starterOrder = ["sword", "bow", "daggers", "warhammer", "staff"];
            const cls = starterOrder[Number(e.code.slice(-1)) - 1];
            if (cls) {
              if (typeof window !== "undefined") window.AudioEngine?.unlock?.();
              this.engine.selectStarterWeapon(cls);
            }
          }
          return;
        }

        this.engine.keys[e.code] = true;

        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) {
          e.preventDefault();
        }
        if (e.code === "Tab") {
          this.engine.toggleTacticalMap();
        } else if (e.code === "Space") {
          if (this.engine.state === "portal_pause") {
            this.engine.reenterThroughPortal();
          } else {
            const ok = this.engine.triggerGuard();
            this.pulseEl(document.querySelector("#btn-guard"), ok ? "just-used" : "btn-denied", 340);
          }
        } else if (e.code === "KeyH") {
          const ok = this.engine.useLifeFlask();
          this.pulseEl(document.querySelector("#btn-life"), ok ? "just-used" : "btn-denied", 340);
        } else if (e.code === "KeyQ") {
          const ok = this.engine.useSpeedFlask();
          this.pulseEl(document.querySelector("#btn-speed"), ok ? "just-used" : "btn-denied", 340);
        } else if (e.code === "KeyE") {
          if (this.engine.state === "hideout" && !this.openModal && this.engine.hideout?.nearStation) {
            e.preventDefault();
            this.engine.interactHideoutStation();
          } else if (this.engine.state === "running" && !this.openModal && this.engine.isNearExitPortal(130)) {
            e.preventDefault();
            this.engine.triggerExitPortalPrompt();
          } else {
            this.toggleModal("gear");
          }
        } else if (e.code === "KeyL") {
          this.toggleModal("spells");
        } else if (e.code === "KeyM") {
          this.toggleModal("maps");
        } else if (e.code === "KeyP") {
          this.togglePause();
        } else if (e.code === "Escape") {
          this.hideTooltip();
          if (this._exitPortalConfirmOpen) {
            this._exitPortalConfirmOpen = false;
            this.hideOverlay();
            this.engine.cancelExitPortal();
          } else if (this._openPickerKey) {
            this._openPickerKey = null;
            this.renderActiveModal();
          } else if (this._selectedGem) {
            this._selectedGem = null;
            this.renderActiveModal();
          } else if (this.openModal) {
            this.closeModals();
          } else if (this.engine.state === "running" || this.engine.state === "paused") {
            this.togglePause();
          }
        } else if (e.code === "KeyR" && this.openModal === "vendor") {
          e.preventDefault();
          const res = this.engine.refreshVendorStock(true);
          if (res.ok) {
            this.showToast(`Odświeżono towar Zdzisława (-${res.cost} Złota)!`, "dice", "#facc15");
          } else {
            this.showToast(res.msg || "Za mało Złota na odświeżenie!", "warning", "#fb7185");
          }
          this.renderActiveModal();
        } else if (e.code === "KeyV" && this.engine.state === "hideout") {
          this.toggleModal("vendor");
        } else if (e.code === "KeyB" && this.engine.state === "hideout") {
          this.toggleModal("contracts");
        } else if (e.code === "KeyF" && this.engine.state === "hideout") {
          this.toggleModal("ignis");
        } else if (["Digit1", "Digit2", "Digit3"].includes(e.code)) {
          const idx = Number(e.code.slice(-1)) - 1;
          if (this.engine.state === "levelup" && this.engine.pendingLevelUp?.cards[idx]) {
            this.engine.chooseLevelUp(this.engine.pendingLevelUp.cards[idx].id);
          } else if (this.engine.state === "altar" && this.engine.activeAltar?.choices[idx]) {
            this.engine.chooseAltar(this.engine.activeAltar.choices[idx].id);
          } else if (this.engine.activeMapEvent?.id === "blood_ritual" && this.engine.activeMapEvent.decisionPending) {
            if (idx === 0) this.engine.chooseBloodRitualDecision(false);
            else if (idx === 1) this.engine.chooseBloodRitualDecision(true);
          }
        }
      });

      window.addEventListener("keyup", (e) => {
        this.engine.keys[e.code] = false;
      });
      window.addEventListener("blur", () => {
        this.engine.keys = {};
        this.hideTooltip();
      });

      this.canvas.addEventListener("click", (e) => {
        if (!this.engine.hasChosenStarter) return;
        if (typeof window !== "undefined") window.AudioEngine?.unlock?.();
        this.toggleAudioMixer(false);
        const rect = this.canvas.getBoundingClientRect();
        const sx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
        const sy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
        if (this.engine.state === "hideout") {
          this.engine.handleHideoutClick(sx, sy);
          return;
        }
        const wx = (sx / CAMERA_ZOOM) + (this.renderer ? this.renderer.camX : 0);
        const wy = (sy / CAMERA_ZOOM) + (this.renderer ? this.renderer.camY : 0);
        this.engine.handleArenaClick(wx, wy);
      });

      document.addEventListener("click", (e) => {
        const pop = document.querySelector("#audio-mixer-popover");
        if (pop && !pop.classList.contains("hidden") && !pop.contains(e.target) && !e.target.closest("#btn-mute")) {
          this.toggleAudioMixer(false);
        }
      });

      document.querySelector("#btn-guard")?.addEventListener("click", () => {
        const ok = this.engine.triggerGuard();
        this.pulseEl(document.querySelector("#btn-guard"), ok ? "just-used" : "btn-denied", 340);
      });
      document.querySelector("#btn-life")?.addEventListener("click", () => {
        const ok = this.engine.useLifeFlask();
        this.pulseEl(document.querySelector("#btn-life"), ok ? "just-used" : "btn-denied", 340);
      });
      document.querySelector("#btn-speed")?.addEventListener("click", () => {
        const ok = this.engine.useSpeedFlask();
        this.pulseEl(document.querySelector("#btn-speed"), ok ? "just-used" : "btn-denied", 340);
      });
      document.querySelector("#btn-gear")?.addEventListener("click", () => this.toggleModal("gear"));
      document.querySelector("#btn-spells")?.addEventListener("click", () => this.toggleModal("spells"));
      document.querySelector("#btn-maps")?.addEventListener("click", () => this.toggleModal("maps"));
      document.querySelector("#btn-pause")?.addEventListener("click", () => this.togglePause());
      document.querySelector("#btn-gamespeed")?.addEventListener("click", () => {
        this.engine.speed = this.engine.speed === 1 ? 1.5 : 1;
        this.updateHud();
      });
      document.querySelector("#btn-mute")?.addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleAudioMixer();
      });
      document.querySelector("#btn-mute")?.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        this.engine.muted = !this.engine.muted;
        if (typeof window !== "undefined" && window.AudioEngine) {
          window.AudioEngine.setMuted?.(this.engine.muted);
          window.AudioEngine.setMusicMuted?.(this.engine.muted);
        }
        this.syncMuteButton();
      });
      // Event delegation: clicking ANY of the 4 bottom HUD spell slots opens Spells & Gems modal [L]
      document.querySelector("#hud-spell-slots")?.addEventListener("click", (e) => {
        if (e.target.closest(".hud-spell")) {
          this.toggleModal("spells");
        }
      });
      // v0.5.0 Hideout Quick-Action Dock delegation
      document.querySelector("#hideout-dock")?.addEventListener("click", (e) => {
        const modalBtn = e.target.closest("[data-hd-modal]");
        if (modalBtn) {
          const target = modalBtn.dataset.hdModal;
          if (target === "ignis") {
            const t = this.engine.getIgnisTeaser();
            this.showToast(t.line, "fire", "#fb923c");
          }
          this.toggleModal(target);
          return;
        }
        const dummyBtn = e.target.closest("[data-dummy-mode]");
        if (dummyBtn) {
          this.engine.setDummyMode(dummyBtn.dataset.dummyMode);
          this.updateHud();
          return;
        }
        if (e.target.closest("[data-dummy-reset]")) {
          this.engine.resetDummyDps();
          this.updateHud();
        }
      });
      document.querySelector("#modal-backdrop")?.addEventListener("click", (e) => {
        if (e.target.id === "modal-backdrop" || e.target.closest("[data-close]")) {
          this.closeModals();
        } else if (this._openPickerKey && !e.target.closest(".gothic-picker")) {
          this._openPickerKey = null;
          this.renderActiveModal();
        }
      });

      // Engine Events & Exit Portal Prompt Callback
      this.engine.onExitPortalPrompt = (summary) => this.showExitPortalConfirm(summary);
      this.engine.on("arena_cleanup_started", ({ remaining }) => {
        this.showToast(`⚔️ Boss pokonany! Wybij pozostałych wrogów (${remaining}), aby otworzyć Portal Wyjścia!`, "sword", "#fef08a");
        this.updateHud();
      });
      this.engine.on("exit_portal_opened", () => {
        this.showToast("✦ Portal Wyjścia otwarty u góry areny! Zbierz łupy i wejdź w Portal.", "portal", "#67e8f9");
        this.updateHud();
      });
      this.engine.on("level_up", (ev) => this.showLevelUpBanner(ev));
      this.engine.on("levelup_opened", (info) => this.showLevelUp(info));
      this.engine.on("levelup_closed", () => {
        this.hideOverlay();
        this._syncNotifications();
        this.updateHud();
      });
      this.engine.on("altar_opened", (altar) => this.showAltar(altar));
      this.engine.on("altar_closed", () => this.hideOverlay());
      this.engine.on("portal_lost", (info) => this.showPortalPause(info));
      this.engine.on("portal_reentered", () => this.hideOverlay());
      this.engine.on("map_complete", (info) => this.showMapComplete(info));
      this.engine.on("map_failed", (info) => this.showMapFailed(info));
      this.engine.on("map_started", () => {
        this._manualPause = false;
        if (this.renderer) this.renderer.snapCamera();
        if (this.engine.hasChosenStarter) this.hideOverlay();
        this.updateHud();
      });
      this.engine.on("starter_selected", () => {
        this._manualPause = false;
        this.hideOverlay();
        this._syncNotifications();
        this.updateHud();
      });
      this.engine.on("gem_discovered", (ev) => this.showGemDiscoveryBanner(ev));
      this.engine.on("legendary_dropped", (ev) => this.showLegendaryDropBanner(ev));
      this.engine.on("hideout_entered", () => {
        this._manualPause = false;
        this.hideOverlay();
        this.updateHud();
      });
      this.engine.on("hideout_station_interact", ({ stationId }) => {
        if (stationId === "map_device") this.toggleModal("maps");
        else if (stationId === "stash") this.toggleModal("stash");
        else if (stationId === "ignis_forge") {
          this._ignisQuote = this.engine.getIgnisTeaser().line;
          this.toggleModal("ignis");
        } else if (stationId === "vendor") this.toggleModal("vendor");
        else if (stationId === "contract_board") this.toggleModal("contracts");
        else if (stationId === "weapon_rack") this.toggleModal("weapons");
      });
      this.engine.on("portal_opened", ({ tier, biome }) => {
        this.showToast(`Portal otwarty: T${tier} ${biome.name}! Wejdź w krąg!`, "portal", biome.boss?.color || "#38bdf8");
      });
      this.engine.on("contract_completed", ({ def }) => {
        this.showToast(`Kontrakt ukończony: ${def.name}! Odbierz w Kryjówce!`, "trophy", "#a3e635");
      });
      this.engine.on("forge_recipe_unlocked", ({ tier, recipes }) => {
        const names = (recipes || []).map((r) => r.name).join(" • ");
        if (names) {
          this.showToast(`Kuźnia Ignisa (Mapa ${tier}): Odblokowano ${names}!`, "anvil", "#fb923c");
        }
      });
      this.engine.on("state_changed", () => {
        this._syncNotifications();
        this.updateHud();
        if (this.openModal) this.renderActiveModal();
      });
    }

    _syncNotifications() {
      const eng = this.engine;
      if (this.openModal === "gear") {
        this._seenBackpackIds = new Set(eng.backpack.map((it) => it.id));
        this._newGearCount = 0;
      } else {
        let unseen = 0;
        for (const it of eng.backpack) {
          if (!this._seenBackpackIds.has(it.id)) unseen++;
        }
        this._newGearCount = unseen;
      }

      const runeSnap = this._snapshotRunes();
      const unlockedCnt = eng.spellSlots.filter((s) => s.unlocked).length;
      if (this.openModal === "spells") {
        this._seenRuneSnap = runeSnap;
        this._seenSpellUnlockCount = unlockedCnt;
        this._newSpellNotif = false;
      } else if (runeSnap !== this._seenRuneSnap || unlockedCnt !== this._seenSpellUnlockCount) {
        this._newSpellNotif = true;
      }
    }

    togglePause() {
      if (!this.engine.hasChosenStarter) return;
      if (this.openModal) {
        this.closeModals();
        return;
      }
      if (this.engine.state === "running") {
        this.engine.state = "paused";
        this._manualPause = true;
        this.showPauseOverlay();
      } else if (this.engine.state === "paused") {
        this.engine.state = "running";
        this._manualPause = false;
        this.hideOverlay();
      }
      this.updateHud();
    }

    showPauseOverlay() {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const biome = this.engine.getBiome();
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card pause-overlay-card">
          <div class="overlay-kicker">${this.ico("pause", { size: 15, color: "#fef08a" })} Gra Wstrzymana • ${biome.name} (Mapa T${this.engine.tier})</div>
          <h2>PAUZA</h2>
          <p class="pause-sub">Odpocznij, przejrzyj ekwipunek lub dostosuj łańcuchy zaklęć.</p>
          <div class="pause-actions">
            <button type="button" class="btn-primary pause-resume-btn" id="ov-pause-resume">${this.ico("play", { size: 15, color: "#0b0812" })} Wznów Walkę [P / ESC]</button>
            <div class="pause-quick-row">
              <button type="button" class="btn-secondary" id="ov-pause-gear">${this.ico("bag", { size: 14, color: "#fef08a" })} Ekwipunek [E]</button>
              <button type="button" class="btn-secondary" id="ov-pause-spells">${this.ico("spellbook", { size: 14, color: "#c084fc" })} Zaklęcia [L]</button>
              <button type="button" class="btn-secondary" id="ov-pause-maps">${this.ico("map", { size: 14, color: "#38bdf8" })} Mapy [M]</button>
            </div>
            <button type="button" class="btn-gold" id="ov-pause-hideout">${this.ico("portal", { size: 15, color: "#fef08a" })} Wróć do Kryjówki</button>
          </div>
        </div>
      `;
      ov.querySelector("#ov-pause-resume")?.addEventListener("click", () => this.togglePause());
      ov.querySelector("#ov-pause-gear")?.addEventListener("click", () => this.toggleModal("gear"));
      ov.querySelector("#ov-pause-spells")?.addEventListener("click", () => this.toggleModal("spells"));
      ov.querySelector("#ov-pause-maps")?.addEventListener("click", () => this.toggleModal("maps"));
      ov.querySelector("#ov-pause-hideout")?.addEventListener("click", () => {
        this._manualPause = false;
        this.hideOverlay();
        this.engine.enterHideout(false);
      });
    }

    toggleModal(name) {
      if (!this.engine.hasChosenStarter) return;
      if (this.openModal === name) { this.closeModals(); return; }
      this.hideTooltip();
      if (this._manualPause) {
        this._manualPause = false;
        this.hideOverlay();
        this._resumeAfterModal = true;
      } else if (this.engine.state === "running") {
        this._resumeAfterModal = true;
        this.engine.state = "paused";
      }
      this.openModal = name;
      this._openPickerKey = null;
      this._confirmReset = false;
      this._confirmNewAdventure = false;
      this._gearFeedback = null;
      this._selectedGem = null;
      this._draggingGem = null;
      this._draggingItem = null;
      this._syncNotifications();
      this.renderActiveModal();
      document.querySelector("#modal-backdrop")?.classList.remove("hidden");
      this.updateHud();
    }

    closeModals() {
      this.hideTooltip();
      this.openModal = null;
      this._openPickerKey = null;
      this._confirmReset = false;
      this._confirmNewAdventure = false;
      this._lastForgedSlot = null;
      this._selectedGem = null;
      this._draggingGem = null;
      this._draggingItem = null;
      this._justSocketed = null;
      this._justEquippedSlot = null;
      document.querySelector("#modal-backdrop")?.classList.add("hidden");
      if (this._resumeAfterModal && this.engine.state === "paused") {
        this.engine.state = "running";
      }
      this._resumeAfterModal = false;
      this.updateHud();
    }

    hideOverlay() {
      this._exitPortalConfirmOpen = false;
      const ov = document.querySelector("#center-overlay");
      if (ov) { ov.classList.add("hidden"); ov.innerHTML = ""; }
    }

    showExitPortalConfirm(summaryArg = null) {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const summary = summaryArg || this.engine.getUncollectedValuableLootSummary();
      const hasValuable = summary.rarePlusGear > 0 || summary.gems > 0 || summary.forgeCurrency > 0;
      const parts = [];
      if (summary.rarePlusGear > 0) parts.push(`${summary.rarePlusGear} cennych przedmiotów`);
      if (summary.gems > 0) parts.push(`${summary.gems} klejnotów`);
      if (summary.forgeCurrency > 0) parts.push(`${summary.forgeCurrency} walut Kuźni`);
      const lootBannerHtml = hasValuable
        ? `<div class="portal-loot-banner is-warn">${this.ico("warning", { size: 16, color: "#fbbf24" })}<span>⚠️ Na ziemi wciąż leży: <strong>${parts.join(" • ")}</strong>!</span></div>`
        : `<div class="portal-loot-banner is-clear">${this.ico("check", { size: 16, color: "#4ade80" })}<span>✓ Cały cenny łup został zebrany!</span></div>`;

      this._exitPortalConfirmOpen = true;
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card narrow exit-portal-card">
          <div class="overlay-kicker">${this.ico("portal", { size: 15, color: "#67e8f9" })} Arena Oczyszczona • Mapa Poziom ${this.engine.tier}</div>
          <h2>✦ Portal Powrotu do Kryjówki</h2>
          ${lootBannerHtml}
          <p class="overlay-text">Po przejściu przez Portal Mapa zostanie zakończona i wrócisz do podsumowania wyprawy. Niewykorzystane łupy pozostaną na arenie.</p>
          <div class="overlay-actions exit-portal-actions">
            <button type="button" class="btn-primary" id="ov-exit-confirm">${this.ico("portal", { size: 16, color: "#fff" })} ✦ Wróć do Kryjówki (Podsumowanie Mapy)</button>
            <button type="button" class="btn-secondary" id="ov-exit-stay">${this.ico("sword", { size: 16, color: "#fef08a" })} ⚔️ Zostań na Arenie (Zbierz łupy)</button>
          </div>
        </div>
      `;
      ov.querySelector("#ov-exit-confirm")?.addEventListener("click", () => {
        this._exitPortalConfirmOpen = false;
        this.engine.confirmExitPortal();
      });
      ov.querySelector("#ov-exit-stay")?.addEventListener("click", () => {
        this.hideOverlay();
        this.engine.cancelExitPortal();
      });
    }

    showStarterWeaponOverlay() {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const starters = [
        {
          id: "sword",
          name: "Miecz i Tarcza",
          archetype: "Bastion",
          icon: "img/icons/v2/swords/sword_1.png",
          color: "#fb923c",
          pills: ["Parada co 6.5s", "Bariera 12% HP", "Tarcza"]
        },
        {
          id: "bow",
          name: "Łuk",
          archetype: "Biegacz Wiatru",
          icon: "img/icons/v2/bows/bow_1.png",
          color: "#a3e635",
          pills: ["+10% Biegu", "Co 4. strzał: 5 strzał", "Kołczan"]
        },
        {
          id: "daggers",
          name: "Podwójne Sztylety",
          archetype: "Krok Cienia (2R)",
          icon: "img/icons/v2/daggers/dagger_1.png",
          color: "#f43f5e",
          pills: ["+18% ATK (2R)", "Odrzut: +35% Biegu & Kryt", "Krwawienie"]
        },
        {
          id: "warhammer",
          name: "Młot Dwuręczny",
          archetype: "Kolos (2R)",
          icon: "img/icons/v2/warhammers/hammer_1.png",
          color: "#f59e0b",
          pills: ["+18% ATK (2R)", "+20% Życia", "Bieg 220px → Wstrząs 175%"]
        },
        {
          id: "staff",
          name: "Kostur Żywiołów",
          archetype: "Echo Mocy",
          icon: "img/icons/v2/staves/staff_1.png",
          color: "#a78bfa",
          pills: ["+30% Mocy Zaklęć", "25% Podwójny Czar", "Fokus / Tarcza"]
        }
      ];

      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card starter-overlay-card">
          <div class="overlay-kicker">${this.ico("sword", { size: 15, color: "#fef08a" })} Nowa Przygoda • Horda Podziemi ${GAME_VERSION}</div>
          <h2>Wybierz Broń Startową</h2>
          <div class="starter-weapon-grid">
            ${starters.map((w, idx) => {
              const wc = getWeaponClassDef(w.id);
              const pDesc = wc?.classPassive?.desc || "";
              return `
                <button type="button" class="starter-card" data-starter-cls="${w.id}" style="--wcol:${w.color};--card-idx:${idx}">
                  <span class="starter-key-badge">[${idx + 1}]</span>
                  <div class="starter-ico-stage">
                    <div class="starter-ico-glow"></div>
                    <img src="${w.icon}" alt="${w.name}" />
                  </div>
                  <strong class="starter-name">${w.name}</strong>
                  <span class="starter-archetype" style="color:${w.color}">${w.archetype}</span>
                  <div class="starter-pills">
                    ${w.pills.map((p) => `<span class="starter-pill">${p}</span>`).join("")}
                  </div>
                  ${pDesc ? `<p class="starter-passive-desc">${pDesc}</p>` : ""}
                  <span class="starter-cta">Wybierz ${this.ico("arrow_right", { size: 13, color: w.color })}</span>
                </button>
              `;
            }).join("")}
          </div>
          <p class="starter-foot-hint">Klejnoty Zaklęć i sprzęt zdobędziesz już z pierwszych wrogów na arenie!</p>
        </div>
      `;

      ov.querySelectorAll("[data-starter-cls]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cls = btn.dataset.starterCls;
          if (typeof window !== "undefined") window.AudioEngine?.unlock?.();
          this.engine.selectStarterWeapon(cls);
        });
      });
    }

    showLevelUp(info) {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const rerollCost = info.rerollCost || 20;
      const canReroll = this.engine.gold >= rerollCost;
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card">
          <div class="overlay-kicker">${this.ico("xp", { size: 15, color: "#fef08a" })} Awans na Poziom ${info.level} • Złoto: ${this.engine.gold}</div>
          <h2>Wybierz Kartę Rozwoju</h2>
          <div class="choice-grid">
            ${info.cards.map((c, idx) => `
              <button type="button" class="choice-card ${c.isBreakthrough ? "is-breakthrough" : ""} ${c.isPact ? "is-pact" : ""}" data-lvl-card="${c.id}" style="--accent:${c.color};--card-idx:${idx}">
                <div class="choice-top">
                  <div class="choice-ico-box">${c.icon ? `<img src="${c.icon}" alt="" />` : this.ico(c.svgIcon || "sparkle", { size: 22, color: c.color })}</div>
                  <span>${c.badge}</span>
                </div>
                <strong>${c.title}</strong>
                <p>${c.desc}</p>
                ${c.riskDesc ? `<div class="risk-line">${this.ico("warning", { size: 14, color: "#fca5a5" })}<span>${c.riskDesc}</span></div>` : ""}
                <div class="choice-cta">
                  <span>Wybierz kartę</span>
                  <span>[${idx + 1}] ${this.ico("arrow_right", { size: 13, color: c.color })}</span>
                </div>
              </button>
            `).join("")}
          </div>
          <div class="overlay-actions" style="margin-top:14px">
            <button type="button" class="btn-gold" id="ov-lvl-reroll" ${canReroll ? "" : "disabled"}>
              ${this.ico("dice", { size: 15, color: "#fef08a" })} Przerzuć Karty (${rerollCost} Złota)
            </button>
          </div>
        </div>
      `;
      ov.querySelectorAll("[data-lvl-card]").forEach((btn) => {
        btn.addEventListener("click", () => this.engine.chooseLevelUp(btn.dataset.lvlCard));
      });
      ov.querySelector("#ov-lvl-reroll")?.addEventListener("click", (e) => {
        const res = this.engine.rerollLevelUpCards();
        if (!res.ok) this.pulseEl(e.currentTarget, "btn-denied", 340);
      });
    }

    showAltar(altar) {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const altarIconMap = { greed: "altar", breach: "portal", shrine: "sparkle" };
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card">
          <div class="overlay-kicker">${this.ico("hourglass", { size: 15, color: "#fef08a" })} Zdarzenie na Mapie • Czas Spowolniony</div>
          <h2>Wybierz Swoją Ścieżkę</h2>
          <div class="choice-grid">
            ${altar.choices.map((c, idx) => `
              <button type="button" class="choice-card" data-altar="${c.id}" style="--accent:${c.color};--card-idx:${idx}">
                <div class="choice-top">
                  <div class="choice-ico-box">${this.ico(altarIconMap[c.id] || "sparkle", { size: 22, color: c.color })}</div>
                  <span>${c.badge}</span>
                </div>
                <strong>${c.title}</strong>
                <div class="risk-line">${this.ico("warning", { size: 15, color: "#fca5a5" })}<span>${c.risk}</span></div>
                <div class="reward-line">${this.ico("sparkle", { size: 15, color: "#86efac" })}<span>${c.reward}</span></div>
                <div class="choice-cta">
                  <span>Aktywuj</span>
                  <span>[${idx + 1}] ${this.ico("arrow_right", { size: 13, color: c.color })}</span>
                </div>
              </button>
            `).join("")}
          </div>
        </div>
      `;
      ov.querySelectorAll("[data-altar]").forEach((btn) => {
        btn.addEventListener("click", () => this.engine.chooseAltar(btn.dataset.altar));
      });
    }

    showPortalPause(info) {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const portalsHtml = [0, 1, 2].map((i) =>
        this.ico("portal", {
          size: 20,
          color: i < info.portalsLeft ? "#67e8f9" : "#475569",
          className: i < info.portalsLeft ? "" : "portal-dot-spent"
        })
      ).join("");
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card narrow danger-theme">
          <div class="overlay-kicker danger">${this.ico("skull", { size: 15, color: "#fb7185" })} Poległeś na Mapie Poziom ${info.tier}</div>
          <h2>Otwórz Portal Powrotny</h2>
          <div class="portal-row-large">${portalsHtml}<span>Pozostało Portali: ${info.portalsLeft} / 3</span></div>
          <p class="overlay-text">${FEATURES.forging
            ? "Nie tracisz postaci ani sprzętu! Możesz wzmocnić broń w Ekwipunku lub dopasować Runy w Zaklęciach, a następnie wrócić na arenę z pełnym zdrowiem."
            : "Nie tracisz postaci ani sprzętu! Możesz założyć lepszy łup w Ekwipunku lub dopasować Runy w Zaklęciach, a następnie wrócić na arenę z pełnym zdrowiem."}</p>
          <div class="overlay-actions">
            <button type="button" class="btn-primary" id="ov-reenter">${this.ico("portal", { size: 17, color: "#fff" })} Wróć do Walki [SPACJA]</button>
            <button type="button" class="btn-secondary" id="ov-gear">${this.ico("backpack", { size: 16 })} Ekwipunek</button>
            <button type="button" class="btn-secondary" id="ov-spells">${this.ico("spells", { size: 16 })} Zaklęcia</button>
          </div>
        </div>
      `;
      ov.querySelector("#ov-reenter")?.addEventListener("click", () => this.engine.reenterThroughPortal());
      ov.querySelector("#ov-gear")?.addEventListener("click", () => this.toggleModal("gear"));
      ov.querySelector("#ov-spells")?.addEventListener("click", () => this.toggleModal("spells"));
    }

    _formatBigNum(n) {
      const v = Math.round(n || 0);
      if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
      if (v >= 10_000) return `${(v / 1_000).toFixed(1)}k`;
      return v.toLocaleString("pl-PL");
    }

    _renderDamageLogHtml(info) {
      const log = info?.damageLog || this.engine.getDamageBreakdown();
      const loot = info?.lootStats || this.engine.mapLootStats || {};
      const rows = (log?.rows || []).slice(0, 10);
      const maxRowDmg = rows.length > 0 ? Math.max(1, rows[0].total) : 1;

      const lootPills = [];
      if (loot.gold > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#facc15">🪙 +${this._formatBigNum(loot.gold)} Złota</span>`);
      if (loot.embers > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#fb923c">🔥 +${loot.embers} Żaru</span>`);
      if (loot.essence > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#38bdf8">💎 +${loot.essence} Esencji</span>`);
      if (loot.gems > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#2dd4bf">🔮 ${loot.gems} Klejn.</span>`);
      if (loot.rare > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#60a5fa">Rzadkie: ${loot.rare}</span>`);
      if (loot.epic > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#c084fc">Epickie: ${loot.epic}</span>`);
      if (loot.legendary > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#f97316">★ Legend.: ${loot.legendary}</span>`);

      return `
        <div class="dmglog-panel">
          <div class="dmglog-head">
            <div class="dmglog-head-title">
              <strong>${this.ico("crit", { size: 15, color: "#fef08a" })} Szczegółowe Podsumowanie Obrażeń</strong>
              <span class="dmglog-hint">Kliknij dowolny wiersz, aby rozwinąć dokładne źródła</span>
            </div>
            <div class="dmglog-kpis">
              <span>Suma: <strong>${this._formatBigNum(log?.totalDmg || 0)}</strong></span>
              <span>Śr. DPS: <strong>${this._formatBigNum(log?.avgDps || 0)}</strong></span>
              <span>Szczyt: <strong style="color:#facc15">${this._formatBigNum(log?.peakDps || info?.bestDps || 0)}</strong></span>
            </div>
          </div>
          ${rows.length === 0 ? `<div class="dmglog-empty">Brak zarejestrowanych obrażeń na tej mapie.</div>` : `
            <div class="dmglog-bars">
              ${rows.map((r, idx) => {
                const wPct = clamp((r.total / maxRowDmg) * 100, 4, 100);
                const avgTxt = r.hits > 0 ? `${r.hits} traf. • śr. ${this._formatBigNum(r.avgHit || Math.round(r.total / r.hits))}${r.maxHit > 0 ? ` • maks ${this._formatBigNum(r.maxHit)}` : ""}` : "";
                const kids = Array.isArray(r.children) ? r.children : [];
                const multiBadge = kids.length > 1 ? `<span class="dmglog-subcount">${kids.length} źródeł</span>` : "";
                const originBanner = r.origin && kids.length <= 1
                  ? `<div class="dmglog-origin-pill">🔎 ${r.origin}</div>`
                  : "";
                const kidsHtml = kids.length > 0 ? `
                  <div class="dmglog-sublist">
                    ${kids.map((ch) => {
                      const chPct = clamp(ch.pctOfParent || 0, 4, 100);
                      const chMeta = `${ch.hits} traf. • śr. ${this._formatBigNum(ch.avgHit)} • maks ${this._formatBigNum(ch.maxHit)}`;
                      return `
                        <div class="dmglog-subrow" style="--scol:${ch.color || r.color || "#38bdf8"}">
                          <div class="dmglog-subrow-top">
                            <span class="dmglog-subdot"></span>
                            <div class="dmglog-subrow-info">
                              <strong class="dmglog-subrow-name">${ch.label}</strong>
                              <span class="dmglog-subrow-origin">${ch.origin || ""}</span>
                            </div>
                            <div class="dmglog-subrow-vals">
                              <strong>${this._formatBigNum(ch.total)}</strong>
                              <span class="dmglog-subrow-pct">${ch.pctOfParent.toFixed(1)}%</span>
                              <span class="dmglog-subrow-dps">${this._formatBigNum(ch.dps)}/s</span>
                            </div>
                          </div>
                          <div class="dmglog-subrow-bar-row">
                            <div class="dmglog-subrow-track"><div class="dmglog-subrow-fill" style="width:${chPct.toFixed(1)}%"></div></div>
                            <span class="dmglog-subrow-meta">${chMeta}</span>
                          </div>
                        </div>
                      `;
                    }).join("")}
                  </div>
                ` : "";
                return `
                  <details class="dmglog-acc dmglog-row-anim" style="--rcol:${r.color || "#c084fc"};--stagger:${idx * 42}ms"${idx === 0 && kids.length > 1 ? " open" : ""}>
                    <summary class="dmglog-row">
                      <div class="dmglog-row-left">
                        <span class="dmglog-chevron" aria-hidden="true">▸</span>
                        ${r.icon ? `<img class="dmglog-ico" src="${r.icon}" alt="" />` : `<span class="dmglog-dot"></span>`}
                        <div class="dmglog-lbl-col">
                          <span class="dmglog-label">${r.label} ${multiBadge}</span>
                          ${avgTxt ? `<span class="dmglog-sub">${avgTxt}</span>` : ""}
                        </div>
                      </div>
                      <div class="dmglog-bar-track">
                        <div class="dmglog-bar-fill" style="width:${wPct.toFixed(1)}%"></div>
                      </div>
                      <div class="dmglog-row-vals">
                        <strong>${this._formatBigNum(r.total)}</strong>
                        <span class="dmglog-pct">${r.pct.toFixed(1)}%</span>
                        <span class="dmglog-dps">${this._formatBigNum(r.dps)}/s</span>
                      </div>
                    </summary>
                    <div class="dmglog-drawer">
                      ${originBanner}
                      ${kidsHtml}
                    </div>
                  </details>
                `;
              }).join("")}
            </div>
          `}
          ${lootPills.length > 0 ? `<div class="dmglog-loot-strip">${lootPills.join("")}</div>` : ""}
        </div>
      `;
    }

    showMapComplete(info) {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const nextTier = info.tier + 1;
      const nextBiome = this.engine.getBiome(nextTier);
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card dmglog-overlay-card victory-theme">
          <div class="overlay-kicker">${this.ico("trophy", { size: 16, color: "#fef08a" })} Mapa Poziom ${info.tier} Ukończona!</div>
          <h2>Zwycięstwo nad Hordą</h2>
          <div class="victory-stats-strip">
            <span class="victory-stat-pill">${this.ico("clock", { size: 15, color: "#cbd5e1" })} Czas: <strong>${formatTime(info.time)}</strong></span>
            <span class="victory-stat-pill">${this.ico("skull", { size: 15, color: "#fb923c" })} Zabitych: <strong>${info.kills}</strong></span>
            <span class="victory-stat-pill">${this.ico("crit", { size: 15, color: "#facc15" })} Rekord DPS: <strong>${info.bestDps}</strong></span>
          </div>
          ${this._renderDamageLogHtml(info)}
          <p class="overlay-text">Odblokowano kolejną planszę: <strong>Poziom ${nextTier} — ${nextBiome.name}</strong> (${nextBiome.desc}). Wróć do Kryjówki, aby odwiedzić Kupca, ulepszyć build i otworzyć kolejny Portal!</p>
          <div class="overlay-actions">
            <button type="button" class="btn-primary" id="ov-hideout-win">${this.ico("portal", { size: 16, color: "#fff" })} Wróć do Kryjówki (Sanktuarium)</button>
            <button type="button" class="btn-secondary" id="ov-gear2">${this.ico("backpack", { size: 16 })} Sprawdź Łupy</button>
          </div>
        </div>
      `;
      ov.querySelector("#ov-hideout-win")?.addEventListener("click", () => {
        this.engine.activeMapConfig.tier = nextTier;
        this.engine.enterHideout(true);
      });
      ov.querySelector("#ov-gear2")?.addEventListener("click", () => this.toggleModal("gear"));
    }

    showMapFailed(info) {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card dmglog-overlay-card danger-theme">
          <div class="overlay-kicker danger">${this.ico("skull", { size: 16, color: "#fb7185" })} Utracono Wszystkie 3 Portale</div>
          <h2>Mapa Poziom ${info.tier} Zamknięta</h2>
          <div class="victory-stats-strip">
            <span class="victory-stat-pill">${this.ico("clock", { size: 15, color: "#cbd5e1" })} Czas: <strong>${formatTime(info.time || this.engine.mapTime)}</strong></span>
            <span class="victory-stat-pill">${this.ico("skull", { size: 15, color: "#fb923c" })} Zabitych: <strong>${info.kills ?? this.engine.mapKills}</strong></span>
          </div>
          ${this._renderDamageLogHtml(info)}
          <p class="overlay-text">Zachowujesz cały poziom, złoto, sprzęt oraz znalezione Klejnoty! Wróć do Kryjówki, aby wzmocnić postać, przetestować DPS na 3 Manekinach i otworzyć Portal.</p>
          <div class="overlay-actions">
            <button type="button" class="btn-primary" id="ov-hideout-fail">${this.ico("portal", { size: 16, color: "#fff" })} Wróć do Kryjówki (Sanktuarium)</button>
            <button type="button" class="btn-secondary" id="ov-gear3">${this.ico("backpack", { size: 16 })} Ekwipunek</button>
          </div>
        </div>
      `;
      ov.querySelector("#ov-hideout-fail")?.addEventListener("click", () => this.engine.enterHideout(true));
      ov.querySelector("#ov-gear3")?.addEventListener("click", () => this.toggleModal("gear"));
    }

    renderActiveModal() {
      const box = document.querySelector("#modal-content");
      if (!box) return;
      if (this.openModal === "gear") this.renderGearModal(box);
      else if (this.openModal === "spells") this.renderSpellsModal(box);
      else if (this.openModal === "maps") this.renderMapsModal(box);
      else if (this.openModal === "stash") this.renderStashModal(box);
      else if (this.openModal === "ignis") this.renderIgnisForgeModal(box);
      else if (this.openModal === "vendor") this.renderVendorModal(box);
      else if (this.openModal === "contracts") this.renderContractsModal(box);
      else if (this.openModal === "weapons" || this.openModal === "weapon_rack") this.renderWeaponRackModal(box);
      else if (this.openModal === "dps_report") this.renderDpsReportModal(box);
    }

    renderDpsReportModal(box) {
      const eng = this.engine;
      const rep = eng.computeBuildDpsReport();
      const tab = this._dpsReportTab || "overview";
      const r = rep.readiness;
      const st = rep.stats;
      const statusLabels = {
        burn: { lbl: "🔥 Podpalenie", col: "#fb923c" },
        chill: { lbl: "❄️ Mróz", col: "#67e8f9" },
        poison: { lbl: "☣️ Trucizna", col: "#4ade80" },
        shock: { lbl: "⚡ Porażenie (+25%)", col: "#fde047" },
        bleed: { lbl: "🩸 Krwawienie", col: "#e11d48" },
        sunder: { lbl: "🛡️ Rozbicie Pancerza", col: "#f59e0b" }
      };

      const renderOverviewTab = () => {
        // Combine all concrete DPS sources sorted by Boss DPS + AoE DPS
        const sources = [];
        sources.push({
          label: `Broń: ${rep.weapon.itemName} (${rep.weapon.className})`,
          sub: `${rep.weapon.aps} cios./s • Cios: ${rep.weapon.normalRaw} • Kryt: ${rep.weapon.normalCrit}`,
          color: rep.weapon.accentColor,
          icon: rep.weapon.itemIcon,
          dpsSingle: rep.weapon.dpsSingle,
          dpsAoe: rep.weapon.dpsAoe
        });
        for (const ch of rep.chains) {
          if (!ch || ch.empty) continue;
          sources.push({
            label: `Łańcuch #${ch.chainIdx + 1}: ${ch.spell.name} [T${ch.skillTier}]`,
            sub: ch.isSupportUtility
              ? `Leczenie +${ch.healAmt} HP • Bariera +${ch.barrierAmt} • CD ${ch.realCdSingle.toFixed(2)}s`
              : `${ch.deliverySummary} • Cios: ${this._formatBigNum(ch.rawHit)} (Kryt: ${this._formatBigNum(ch.critHit)}) • CD: ${ch.realCdSingle.toFixed(2)}s`,
            color: ch.spell.color || "#c084fc",
            icon: ch.spell.icon,
            dpsSingle: ch.dpsSingle,
            dpsAoe: ch.dpsAoe
          });
        }
        for (const p of rep.powers) {
          sources.push({
            label: `${p.name}${p.count > 1 ? ` ×${p.count} (${p.scale}%)` : ""}`,
            sub: p.detail,
            color: p.color,
            icon: null,
            dpsSingle: p.dpsSingle,
            dpsAoe: p.dpsAoe
          });
        }
        for (const stRow of rep.activeStatuses) {
          if (stRow.dpsSingle > 0 || stRow.dpsAoe > 0) {
            sources.push({
              label: `Status: ${stRow.name}`,
              sub: `${stRow.desc} • Źródła: ${stRow.sources.slice(0, 2).join(", ")}`,
              color: stRow.color,
              icon: null,
              dpsSingle: stRow.dpsSingle,
              dpsAoe: stRow.dpsAoe
            });
          }
        }
        for (const cb of rep.activeCombos) {
          if (cb.dpsSingle > 0 || cb.dpsAoe > 0) {
            sources.push({
              label: `Reakcja: ${cb.name}`,
              sub: cb.formula,
              color: cb.color,
              icon: null,
              dpsSingle: cb.dpsSingle,
              dpsAoe: cb.dpsAoe
            });
          }
        }
        sources.sort((a, b) => (b.dpsSingle + b.dpsAoe * 0.35) - (a.dpsSingle + a.dpsAoe * 0.35));
        const maxSrc = Math.max(1, ...sources.map((x) => Math.max(x.dpsSingle, x.dpsAoe)));

        return `
          <div class="dpsr-section-anim">
            <div class="dpsr-prop-card">
              <div class="dpsr-prop-head">
                <strong>Podział Obrażeń Buildu (w Bossa / 1 cel)</strong>
                ${rep.amp.ampMul > 1 ? `<span class="dpsr-amp-pill">⚡ Mnożniki aktywne: ×${rep.amp.ampMul.toFixed(2)} (${[rep.amp.hasShock ? "Porażenie +25%" : "", rep.amp.hasSunder ? "Rozbicie Pancerza" : "", rep.amp.hasCursedGround ? `Przeklęta Ziemia +${rep.amp.cursedGroundPct}%` : ""].filter(Boolean).join(" + ")})</span>` : ""}
              </div>
              <div class="dpsr-stacked-bar">
                ${rep.categories.filter((c) => c.pctSingle > 0).map((c) => `
                  <div class="dpsr-seg" style="width:${Math.max(4, c.pctSingle)}%;--scol:${c.color}" title="${c.label}: ${this._formatBigNum(c.dpsSingle)}/s (${c.pctSingle}%)"></div>
                `).join("")}
              </div>
              <div class="dpsr-prop-legend">
                ${rep.categories.map((c) => `
                  <div class="dpsr-leg-item" style="--scol:${c.color}">
                    <span class="dpsr-leg-dot"></span>
                    <span>${c.label}</span>
                    <strong>${this._formatBigNum(c.dpsSingle)}/s</strong>
                    <em>(${c.pctSingle}%)</em>
                  </div>
                `).join("")}
              </div>
            </div>

            <div class="dpsr-overview-grid">
              <div class="dpsr-card">
                <h3 class="dpsr-card-title">${this.ico("crit", { size: 15, color: "#facc15" })} Ranking Źródeł Obrażeń (${sources.length})</h3>
                <div class="dpsr-src-list">
                  ${sources.slice(0, 9).map((src, idx) => {
                    const pctS = clamp((src.dpsSingle / maxSrc) * 100, src.dpsSingle > 0 ? 5 : 0, 100);
                    const pctA = clamp((src.dpsAoe / maxSrc) * 100, src.dpsAoe > 0 ? 5 : 0, 100);
                    return `
                      <div class="dpsr-src-row" style="--rcol:${src.color};--stagger:${idx * 38}ms">
                        <div class="dpsr-src-top">
                          <div class="dpsr-src-name">
                            ${src.icon ? `<img class="dpsr-src-ico" src="${src.icon}" alt="" />` : `<span class="dpsr-src-dot"></span>`}
                            <strong>${src.label}</strong>
                          </div>
                          <div class="dpsr-src-nums">
                            <span class="dpsr-num-boss" title="DPS w 1 cel (Bossa)">Boss: <strong>${this._formatBigNum(src.dpsSingle)}/s</strong></span>
                            <span class="dpsr-num-aoe" title="DPS w grupę potworów (Horda)">Horda: <strong>${this._formatBigNum(src.dpsAoe)}/s</strong></span>
                          </div>
                        </div>
                        <div class="dpsr-src-sub">${src.sub}</div>
                        <div class="dpsr-dual-bar">
                          <div class="dpsr-bar-aoe" style="width:${pctA.toFixed(1)}%"></div>
                          <div class="dpsr-bar-boss" style="width:${pctS.toFixed(1)}%"></div>
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>

              <div class="dpsr-side-col">
                <div class="dpsr-card dpsr-boss-card" style="--bcol:${r.color}">
                  <h3 class="dpsr-card-title">${this.ico("skull", { size: 15, color: r.bossColor })} Gotowość na Wybraną Mapę</h3>
                  <div class="dpsr-boss-badge" style="--bcol:${r.color}">${r.label}</div>
                  <div class="dpsr-boss-meta">
                    <div><span>Mapa</span><strong>Poz. ${r.tier} • ${r.biomeName}</strong></div>
                    <div><span>Trudność</span><strong style="color:${r.difficultyColor}">${r.difficultyName}${r.modsCount > 0 ? ` (${r.modsCount} modów)` : ""}</strong></div>
                    <div><span>Boss: ${r.bossName}</span><strong>${this._formatBigNum(r.bossHp)} HP (${r.bossArmorPct}% pancerza)</strong></div>
                    <div><span>Twój DPS po pancerzu</span><strong style="color:#fb923c">${this._formatBigNum(r.effBossDps)}/s</strong></div>
                    <div><span>Szac. czas zabicia Bossa</span><strong style="color:${r.color}">~${r.estBossTtk.toFixed(1)} s</strong></div>
                  </div>
                  <p class="dpsr-boss-tip">${r.tip}</p>
                </div>

                <div class="dpsr-card">
                  <h3 class="dpsr-card-title">${this.ico("shield", { size: 15, color: "#38bdf8" })} Przeżywalność i Bilans Many</h3>
                  <div class="dpsr-mini-stats">
                    <div><span>Życie / Efektywne HP</span><strong>${rep.survival.maxHp} / <span style="color:#4ade80">${rep.survival.ehp}</span></strong></div>
                    <div><span>Pancerz (Redukcja Obrażeń)</span><strong>${rep.survival.armorRating} (${rep.survival.armorPct}%)</strong></div>
                    <div><span>Bariera Tarczy [SPACJA]</span><strong style="color:#38bdf8">+${rep.survival.guardBarrier}</strong></div>
                    <div><span>Kradzież Życia (${rep.survival.leechPct}%)</span><strong style="color:#fb7185">~${rep.survival.estLeechHps} HP/s</strong></div>
                    <div><span>Krytyk (Szansa × Mnożnik)</span><strong style="color:#facc15">${Math.round((st.critChance || 0) * 100)}% × ${(st.critMult || 1.75).toFixed(2)}×</strong></div>
                    <div><span>Regen. Many vs Koszt Zaklęć</span><strong class="dpsr-mana-${rep.mana.status}">${rep.mana.regen}/s vs ${rep.mana.costPerSec}/s</strong></div>
                  </div>
                  <div class="dpsr-mana-verdict is-${rep.mana.status}">${rep.mana.label}</div>
                </div>
              </div>
            </div>
          </div>
        `;
      };

      const renderSpellsTab = () => {
        const freeSkills = (eng.gemStash || []).filter((g) => g.kind === "skill" && (g.equippedChain === null || g.equippedChain === undefined));
        return `
          <div class="dpsr-section-anim">
            <div class="dpsr-chains-grid">
              ${rep.chains.map((ch, idx) => {
                if (!ch.unlocked) {
                  return `
                    <div class="dpsr-chain-card is-locked" style="--stagger:${idx * 45}ms">
                      <div class="dpsr-ch-head"><strong>🔒 Łańcuch #${idx + 1}</strong><span>Odblokuje się na Poziomie ${ch.unlockLevel}</span></div>
                    </div>
                  `;
                }
                if (ch.empty) {
                  return `
                    <div class="dpsr-chain-card is-empty" style="--stagger:${idx * 45}ms">
                      <div class="dpsr-ch-head"><strong>Łańcuch #${idx + 1} — Pusty</strong><span>Wstaw Klejnot Zaklęcia w oknie [L]</span></div>
                    </div>
                  `;
                }
                const sp = ch.spell;
                return `
                  <div class="dpsr-chain-card" style="--spcol:${sp.color || "#c084fc"};--stagger:${idx * 45}ms">
                    <div class="dpsr-ch-head">
                      <div class="dpsr-ch-title">
                        <img class="dpsr-ch-ico" src="${sp.icon}" alt="${sp.name}" />
                        <div>
                          <span class="dpsr-ch-num">ŁAŃCUCH #${idx + 1} • ${sp.tag || "Zaklęcie"}</span>
                          <strong style="color:${sp.color}">${sp.name} [T${ch.skillTier}]</strong>
                        </div>
                      </div>
                      <div class="dpsr-ch-dps-box">
                        ${ch.isSupportUtility
                          ? `<strong style="color:#4ade80">+${ch.hps} HP/s</strong><span>Leczenie + Bariera</span>`
                          : `<strong style="color:#fb923c">${this._formatBigNum(ch.dpsSingle)}/s Boss</strong><span style="color:#c084fc">${this._formatBigNum(ch.dpsAoe)}/s Horda</span>`}
                      </div>
                    </div>
                    <div class="dpsr-ch-metrics">
                      ${ch.isSupportUtility ? `
                        <span>Leczenie: <strong>+${ch.healAmt} HP</strong></span>
                        <span>Bariera: <strong>+${ch.barrierAmt}</strong></span>
                      ` : `
                        <span>Zwykły cios: <strong>${this._formatBigNum(ch.rawHit)}</strong></span>
                        <span>Krytyk: <strong style="color:#facc15">${this._formatBigNum(ch.critHit)}!</strong></span>
                        <span>Trafień/rzut: <strong>${ch.hitsSingle} (Boss) / ${ch.hitsAoe} (Horda)</strong></span>
                      `}
                      <span>Efektywne CD: <strong>${ch.realCdSingle.toFixed(2)}s</strong> <small>(bazowo ${ch.baseCd.toFixed(1)}s)</small></span>
                      <span>Mana: <strong>${ch.manaPerSec}/s</strong></span>
                      ${!ch.isSupportUtility && ch.supportCount > 0 ? `<span class="dpsr-gain-chip">Wsparcia (${ch.supportCount}): <strong>${ch.supportGainPct >= 0 ? "+" : ""}${ch.supportGainPct}% Boss</strong> / <strong>${ch.supportGainAoePct >= 0 ? "+" : ""}${ch.supportGainAoePct}% Horda</strong></span>` : ""}
                    </div>
                    <div class="dpsr-ch-sups">
                      <span class="dpsr-ch-deliv">${ch.deliverySummary}</span>
                      ${(ch.supportGems || []).length === 0
                        ? `<span class="dpsr-ch-nosup">Brak Klejnotów Wsparcia — wstaw w [L], aby podbić obrażenia!</span>`
                        : ch.supportGems.map((g) => {
                            const rd = RUNES[g.gemId];
                            return `<span class="dpsr-sup-pill" style="--gcol:${rd?.color || "#38bdf8"}"><img src="${rd?.icon || ""}" alt="" /> ${rd?.name || g.gemId} [T${g.tier || 1}]</span>`;
                          }).join("")}
                    </div>
                    ${ch.mechanics.length > 0 ? `<div class="dpsr-ch-tags">${ch.mechanics.map((m) => `<span>${m}</span>`).join("")}</div>` : ""}
                  </div>
                `;
              }).join("")}
            </div>

            ${freeSkills.length > 0 ? `
              <div class="dpsr-card dpsr-stash-compare">
                <h3 class="dpsr-card-title">${this.ico("rune", { size: 15, color: "#2dd4bf" })} Wolne Klejnoty Zaklęć w Skrytce — Szybkie Porównanie (${freeSkills.length})</h3>
                <div class="dpsr-stash-skill-grid">
                  ${freeSkills.slice(0, 8).map((g) => {
                    const pr = eng.computeGemDamagePreview(g, st);
                    const m = pr?.standalone;
                    if (!m) return "";
                    return `
                      <div class="dpsr-stash-skill-pill" style="--spcol:${m.spell.color}">
                        <img src="${m.spell.icon}" alt="" />
                        <div>
                          <strong style="color:${m.spell.color}">${m.spell.name} [T${g.tier || 1}]</strong>
                          <span>${m.isSupportUtility ? `Leczy +${m.healAmt} HP (${m.hps} HP/s)` : `Cios: ${this._formatBigNum(m.rawHit)} • Boss: ${this._formatBigNum(m.dpsSingle)}/s • Horda: ${this._formatBigNum(m.dpsAoe)}/s`}</span>
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>
            ` : ""}
          </div>
        `;
      };

      const renderGearPowersTab = () => `
        <div class="dpsr-section-anim">
          <div class="dpsr-card dpsr-weapon-detail" style="--wcol:${rep.weapon.accentColor}">
            <div class="dpsr-wpn-head">
              ${rep.weapon.itemIcon ? `<img class="dpsr-wpn-ico" src="${rep.weapon.itemIcon}" alt="" />` : ""}
              <div>
                <span class="dpsr-ch-num">KLASA BRONI: ${rep.weapon.className.toUpperCase()}</span>
                <strong style="color:${rep.weapon.accentColor}">${rep.weapon.itemName}</strong>
              </div>
              <div class="dpsr-ch-dps-box">
                <strong style="color:#fb923c">${this._formatBigNum(rep.weapon.dpsSingle)}/s Boss</strong>
                <span style="color:#c084fc">${this._formatBigNum(rep.weapon.dpsAoe)}/s Horda</span>
              </div>
            </div>
            <div class="dpsr-ch-metrics">
              <span>Szybkość ataku: <strong>${rep.weapon.aps} ciosów/s</strong></span>
              <span>Zwykły cios: <strong>${rep.weapon.normalRaw}</strong> (Kryt: <strong style="color:#facc15">${rep.weapon.normalCrit}!</strong>)</span>
              <span>Specjalny cios: <strong>${rep.weapon.specialRaw}</strong> (Kryt: <strong style="color:#facc15">${rep.weapon.specialCrit}!</strong>)</span>
              <span>Kadencja: <strong>${rep.weapon.specialLabel}</strong></span>
            </div>
            <ul class="dpsr-wpn-notes">
              ${rep.weapon.notes.map((n) => `<li>${n}</li>`).join("")}
            </ul>
          </div>

          <div class="dpsr-card">
            <h3 class="dpsr-card-title">${this.ico("sparkle", { size: 15, color: "#f59e0b" })} Aktywne Moce Przedmiotów, Cechy i Unikaty (${rep.powers.length})</h3>
            ${rep.powers.length === 0
              ? `<div class="dpsr-empty-box">Nie masz jeszcze założonych przedmiotów z Mocami Budującymi Build (Rzadki+). Zdobywaj lepszy sprzęt z hord, skrzyń i u Kupca!</div>`
              : `<div class="dpsr-powers-grid">
                  ${rep.powers.map((p, idx) => `
                    <div class="dpsr-power-card" style="--pcol:${p.color};--stagger:${idx * 45}ms;${p.bgArt ? `background-image:linear-gradient(100deg,rgba(10,7,18,0.92) 0%,rgba(16,11,28,0.78) 60%,rgba(10,7,18,0.90) 100%),url('${p.bgArt}');` : ""}">
                      <div class="dpsr-pwr-top">
                        <div>
                          <strong style="color:${p.color}">${p.name}</strong>
                          <span class="dpsr-pwr-cadence">${p.cadenceLabel}${p.count > 1 ? ` • Skumulowane ×${p.count} (${p.scale}% mocy!)` : ""}</span>
                        </div>
                        <div class="dpsr-pwr-dps">
                          <strong>${this._formatBigNum(p.dpsSingle)}/s Boss</strong>
                          <span>${this._formatBigNum(p.dpsAoe)}/s Horda</span>
                        </div>
                      </div>
                      <p class="dpsr-pwr-desc">${p.detail}</p>
                      <div class="dpsr-pwr-items">Założono na: ${p.items.join(" • ")}</div>
                    </div>
                  `).join("")}
                </div>`}
          </div>
        </div>
      `;

      const renderCombosTab = () => `
        <div class="dpsr-section-anim">
          <div class="dpsr-card">
            <h3 class="dpsr-card-title">${this.ico("fire", { size: 15, color: "#fb923c" })} Aktywne Statusy w Twoim Buildzie (${rep.activeStatuses.length}/6)</h3>
            <div class="dpsr-status-strip">
              ${Object.entries(statusLabels).map(([k, meta]) => {
                const found = rep.activeStatuses.find((x) => x.id === k);
                return `
                  <div class="dpsr-status-pill ${found ? "is-on" : "is-off"}" style="--stcol:${meta.col}">
                    <strong>${meta.lbl}</strong>
                    <span>${found ? found.desc : "Brak źródła w buildzie"}</span>
                    ${found ? `<em>Źródła: ${found.sources.slice(0, 2).join(", ")}</em>` : ""}
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="dpsr-card">
            <h3 class="dpsr-card-title">${this.ico("sparkle", { size: 15, color: "#facc15" })} Aktywne Kombosy i Reakcje Żywiołów (${rep.activeCombos.length})</h3>
            ${rep.activeCombos.length === 0
              ? `<div class="dpsr-empty-box">Brak aktywnych reakcji żywiołów — połącz 2 różne żywioły w broni, klejnotach lub mocach sprzętu, aby odblokować ogromne wybuchy kombo!</div>`
              : `<div class="dpsr-combos-grid">
                  ${rep.activeCombos.map((cb, idx) => `
                    <div class="dpsr-combo-card" style="--ccol:${cb.color};--stagger:${idx * 50}ms">
                      <div class="dpsr-cb-head">
                        <span class="dpsr-cb-cat">${cb.category}</span>
                        ${cb.dpsAoe > 0 ? `<span class="dpsr-cb-dps">+${this._formatBigNum(cb.dpsSingle)}/s Boss • +${this._formatBigNum(cb.dpsAoe)}/s Horda</span>` : `<span class="dpsr-cb-dps">Aktywna Synergia</span>`}
                      </div>
                      <strong class="dpsr-cb-name" style="color:${cb.color}">${cb.name}</strong>
                      <div class="dpsr-cb-formula">${cb.formula}</div>
                      <p class="dpsr-cb-desc">${cb.desc}</p>
                      <div class="dpsr-cb-src">Połączenie: <strong>${cb.sourcesText}</strong></div>
                    </div>
                  `).join("")}
                </div>`}
          </div>

          ${rep.nearCombos.length > 0 ? `
            <div class="dpsr-card dpsr-near-card">
              <h3 class="dpsr-card-title">${this.ico("target", { size: 15, color: "#38bdf8" })} O Krok od Kolejnego Komba (Brakuje 1 Elementu!)</h3>
              <div class="dpsr-near-list">
                ${rep.nearCombos.map((nc) => `
                  <div class="dpsr-near-row" style="--ccol:${nc.color}">
                    <div>
                      <strong style="color:${nc.color}">${nc.name}</strong> ${nc.potentialDmg > 0 ? `<span class="dpsr-near-pot">(~${this._formatBigNum(nc.potentialDmg)} obr./wybuch!)</span>` : ""}
                      <div class="dpsr-near-have">✔ Masz już: <strong>${nc.have}</strong></div>
                      <div class="dpsr-near-miss">➕ Brakuje: <strong>${nc.missing}</strong></div>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}
        </div>
      `;

      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("crit", { size: 22, color: "#facc15" })} Raport Obrażeń, Klejnotów i Kombosów</h2>
            <span class="modal-gem-counter" style="color:${r.color}">Gotowość na Poz. ${r.tier}: <strong>${r.label}</strong> (~${r.estBossTtk.toFixed(1)}s Boss)</span>
          </div>
          <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
        </div>

        <div class="dpsr-kpi-strip">
          <div class="dpsr-kpi-card" style="--kcol:#fb923c">
            <span class="dpsr-kpi-lbl">DPS w Bossa (1 cel)</span>
            <strong class="dpsr-kpi-val">${this._formatBigNum(rep.totals.dpsSingle)}/s</strong>
            <span class="dpsr-kpi-sub">Po pancerzu Bossa: ${this._formatBigNum(r.effBossDps)}/s</span>
          </div>
          <div class="dpsr-kpi-card" style="--kcol:#c084fc">
            <span class="dpsr-kpi-lbl">DPS w Hordę (AoE)</span>
            <strong class="dpsr-kpi-val">${this._formatBigNum(rep.totals.dpsAoe)}/s</strong>
            <span class="dpsr-kpi-sub">Łańcuchy: ${rep.totals.activeChainsCount} • Moce: ${rep.totals.activePowersCount}</span>
          </div>
          <div class="dpsr-kpi-card" style="--kcol:#facc15">
            <span class="dpsr-kpi-lbl">Aktywne Kombosy</span>
            <strong class="dpsr-kpi-val">${rep.totals.activeCombosCount}</strong>
            <span class="dpsr-kpi-sub">Statusy: ${rep.activeStatuses.length}/6 • O krok: ${rep.nearCombos.length}</span>
          </div>
          <div class="dpsr-kpi-card" style="--kcol:${rep.mana.status === "starved" ? "#fb7185" : rep.mana.status === "tight" ? "#fbbf24" : "#4ade80"}">
            <span class="dpsr-kpi-lbl">Przeżywalność & Mana</span>
            <strong class="dpsr-kpi-val">${this._formatBigNum(rep.survival.ehp)} EHP</strong>
            <span class="dpsr-kpi-sub">Mana: ${rep.mana.regen}/s vs ${rep.mana.costPerSec}/s</span>
          </div>
        </div>

        <div class="dpsr-tabs-bar">
          ${[
            { id: "overview", label: "📊 Przegląd Buildu" },
            { id: "spells", label: `✨ Zaklęcia i Klejnoty (${rep.totals.activeChainsCount})` },
            { id: "gear", label: `⚔️ Broń i Moce (${rep.totals.activePowersCount})` },
            { id: "combos", label: `🔥 Kombosy i Reakcje (${rep.totals.activeCombosCount})` }
          ].map((t) => `
            <button type="button" class="dpsr-tab-btn ${tab === t.id ? "active" : ""}" data-dpsr-tab="${t.id}">${t.label}</button>
          `).join("")}
          <div class="dpsr-quick-nav">
            <button type="button" class="dpsr-nav-btn" data-open-modal="spells">Edytuj Zaklęcia [L]</button>
            <button type="button" class="dpsr-nav-btn" data-open-modal="gear">Ekwipunek [E]</button>
            <button type="button" class="dpsr-nav-btn primary" data-open-modal="maps">Urządzenie Map [M]</button>
          </div>
        </div>

        <div class="dpsr-body-scroll">
          ${tab === "spells" ? renderSpellsTab()
            : tab === "gear" ? renderGearPowersTab()
            : tab === "combos" ? renderCombosTab()
            : renderOverviewTab()}
        </div>
      `;

      box.querySelectorAll("[data-dpsr-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._dpsReportTab = btn.dataset.dpsrTab;
          this.renderDpsReportModal(box);
        });
      });
      box.querySelectorAll("[data-open-modal]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.openModal = btn.dataset.openModal;
          this.renderActiveModal();
        });
      });
    }

    formatItemStats(it) {
      if (!it) return `<span class="stat-tag" style="color:var(--text-muted)">Pusty slot</span>`;
      const s = this.getEffectiveStats(it);
      const tags = [];
      if (s.atk) tags.push(`<span class="stat-tag">${this.ico("sword", { size: 13 })} Atak +${s.atk}</span>`);
      if (s.spell) tags.push(`<span class="stat-tag">${this.ico("sparkle", { size: 13 })} Magia +${s.spell}</span>`);
      if (s.hp) tags.push(`<span class="stat-tag">${this.ico("heart", { size: 13 })} Życie +${s.hp}</span>`);
      if (s.armor) tags.push(`<span class="stat-tag">${this.ico("shield", { size: 13 })} Pancerz +${s.armor}</span>`);
      if (s.crit) tags.push(`<span class="stat-tag">${this.ico("target", { size: 13 })} Krytyk +${s.crit}%</span>`);
      if (s.leech) tags.push(`<span class="stat-tag">${this.ico("leech", { size: 13 })} Kradzież +${s.leech}%</span>`);
      return tags.join("");
    }

    renderComparisonStrip(cmp) {
      const axis = (label, delta) => {
        if (!delta) return "";
        const pos = delta > 0;
        return `<span class="fit-axis-pill ${pos ? "pos" : "neg"}">${label}: ${pos ? "▲" : "▼"}</span>`;
      };
      const axesHtml = [
        axis("Ofensywa", cmp.offDelta),
        axis("Obrona", cmp.defDelta),
        axis("Tempo", cmp.tempoDelta),
        cmp.hasSynergy ? `<span class="fit-synergy-badge">★ SYNERGIA</span>` : ""
      ].filter(Boolean).join("");
      if (cmp.diffs.length === 0) {
        return `<div class="gear-diff-strip">${axesHtml || `<span class="diff-pill eq">Identyczne statystyki</span>`}</div>`;
      }
      return `
        <div class="gear-diff-strip">
          ${axesHtml ? `<div class="gear-fit-row">${axesHtml}</div>` : ""}
          ${cmp.diffs.map((d) => {
            const pos = d.delta > 0;
            return `<span class="diff-pill ${pos ? "pos" : "neg"}">${this.ico(pos ? "arrow_up" : "arrow_down", { size: 11, color: pos ? "#86efac" : "#fca5a5" })}${pos ? "+" : ""}${d.delta}${d.suffix} ${d.label}</span>`;
          }).join("")}
        </div>
      `;
    }

    // v0.5.5 Visual Item Power Card (ZERO DRY TEXT — elemental PNG backdrop + bold keyword chips!)
    // TODO(NANO_BANANA_SWAP): power.bgArt uses img/ui/v3/power_bg_*.png from ContentCatalog.ITEM_POWERS
    _renderItemPowerCard(power, compact = false) {
      if (!power || !power.name) return "";
      const col = power.color || "#f59e0b";
      const bgStyle = power.bgArt ? `background-image: linear-gradient(96deg, rgba(10, 7, 18, 0.88) 0%, rgba(16, 11, 28, 0.72) 55%, rgba(10, 7, 18, 0.86) 100%), url('${power.bgArt}');` : "";
      return `
        <div class="item-power-card ${compact ? "is-compact" : ""}" style="--pcol:${col};${bgStyle}">
          <div class="ipc-head">
            <span class="ipc-badge">MOC PRZEDMIOTU</span>
            <strong class="ipc-title">${this.ico(power.svgIcon || "sparkle", { size: 13, color: col })} ${power.name}</strong>
          </div>
          <div class="ipc-chips">
            <span class="ipc-chip ipc-chip-trigger">${power.triggerChip || "WYZWALACZ"}</span>
            <span class="ipc-arrow">→</span>
            <span class="ipc-chip ipc-chip-effect">${power.effectChip || "EFEKT"}</span>
            ${power.synergyChip ? `<span class="ipc-chip ipc-chip-synergy">★ ${power.synergyChip}</span>` : ""}
          </div>
          <p class="ipc-desc">${power.richDesc || ""}</p>
        </div>
      `;
    }

    _renderItemMetaBlocks(it) {
      if (!it) return "";
      const blocks = [];
      if (it.power) {
        blocks.push(this._renderItemPowerCard(it.power, true));
      }
      if (it.trait) {
        const tCol = it.trait.color || "#c084fc";
        blocks.push(`
          <div class="gear-trait-box" style="--tcol:${tCol}">
            <div class="gear-trait-hdr">
              ${this.ico(it.trait.svgIcon || "sparkle", { size: 13, color: tCol })}
              <strong>${it.trait.name}</strong>
            </div>
            <p>${it.trait.shortDesc || it.trait.desc || ""}</p>
          </div>
        `);
      }
      if (it.isUnique && it.uniquePassive) {
        blocks.push(`
          <div class="gear-unique-box">
            <div class="gear-unique-hdr">
              ${this.ico("fire", { size: 13, color: "#fb923c" })}
              <strong>Moc Unikatu: ${it.uniquePassive.name}</strong>
            </div>
            <p>${it.uniquePassive.desc}</p>
          </div>
        `);
      }
      if (it.isUnique && it.flavor) {
        blocks.push(`<div class="gear-flavor-quote">${it.flavor}</div>`);
      }
      return blocks.join("");
    }

    _weaponClassPill(it) {
      if (!it || it.slot !== "weapon") return "";
      const wc = getWeaponClassDef(it.weaponClass || (it.isStaff ? "staff" : "sword"));
      const name = it.weaponClassName || wc.name || "Miecz";
      const col = it.accentColor || wc.accentColor || "#fb923c";
      const iconName = it.svgIcon || wc.svgIcon || "sword";
      return `<span class="weapon-class-pill" style="--wcol:${col}">${this.ico(iconName, { size: 11, color: col })}${name}</span>`;
    }

    _formatShortDiffHtml(cmp) {
      if (!cmp) return "";
      if (cmp.diffs.length === 0) return `<span class="diff-pill eq">Identyczne statystyki</span>`;
      return cmp.diffs.map((d) => {
        const pos = d.delta > 0;
        return `<span class="diff-pill ${pos ? "pos" : "neg"}">${pos ? "+" : ""}${d.delta}${d.suffix} ${d.label}</span>`;
      }).join("");
    }

    getIlvlTierClass(iLvl) {
      const n = Number(iLvl) || 1;
      if (n >= 55) return "ilvl-t4";
      if (n >= 40) return "ilvl-t3";
      if (n >= 20) return "ilvl-t2";
      return "ilvl-t1";
    }

    renderGearModal(box) {
      const eng = this.engine;
      const st = eng.getHeroStats();
      const wc = st.weaponDef || getWeaponClassDef(st.weaponClass);
      const rarityRank = { common: 0, rare: 1, epic: 2, legendary: 3 };
      const equippedSlot = this._justEquippedSlot;
      this._justEquippedSlot = null;
      this.hideTooltip();

      const slotDefs = {
        helmet: { label: "Hełm", ico: "crown" },
        amulet: { label: "Amulet", ico: "crystal" },
        weapon: { label: "Broń", ico: "sword" },
        armor: { label: "Zbroja", ico: "armor" },
        shield: { label: "Druga Ręka", ico: "shield" },
        ring: { label: "Pierścień I", ico: "ring" },
        boots: { label: "Buty", ico: "speed" },
        ring2: { label: "Pierścień II", ico: "ring" }
      };

      const commonCount = eng.backpack.filter((it) => !it.isUnique && it.rarityKey === "common").length;

      // Filter & sort backpack by clean v0.3.5 categories
      const indexedBag = eng.backpack.map((item, origIdx) => ({ item, origIdx }));
      const filteredBag = indexedBag.filter(({ item }) => {
        if (this._bagFilterTab === "weapon") return item.slot === "weapon";
        if (this._bagFilterTab === "armor_group") return ["helmet", "armor", "boots", "shield"].includes(item.slot);
        if (this._bagFilterTab === "jewelry_group") return ["amulet", "ring"].includes(item.slot);
        if (this._bagFilterTab === "rare_plus") return item.isUnique || ["rare", "epic", "legendary"].includes(item.rarityKey);
        return true;
      });

      filteredBag.sort((a, b) => {
        if (this._bagSort === "newest") return b.origIdx - a.origIdx;
        if (this._bagSort === "rarity") {
          const ra = a.item.isUnique ? 4 : (rarityRank[a.item.rarityKey] || 0);
          const rb = b.item.isUnique ? 4 : (rarityRank[b.item.rarityKey] || 0);
          if (rb !== ra) return rb - ra;
          return this.getEffectiveStats(b.item).power - this.getEffectiveStats(a.item).power;
        }
        return this.getEffectiveStats(b.item).power - this.getEffectiveStats(a.item).power;
      });

      const isTwoHanded = st.weaponClass === "daggers" || st.weaponClass === "warhammer";
      const offhandHintLabel = isTwoHanded
        ? "Zablokowane (2R)"
        : st.weaponClass === "bow"
          ? "Kołczan"
          : st.weaponClass === "staff"
            ? "Fokus / Tarcza"
            : "Tarcza";

      const renderPaperdollSlot = (slotKey) => {
        const meta = slotDefs[slotKey];
        const it = eng.equipment[slotKey];
        const lockedOffhand = slotKey === "shield" && isTwoHanded && !it;
        const rcol = it ? it.color : (lockedOffhand ? "#f43f5e" : "#475569");
        const isJust = equippedSlot === slotKey;
        const hasTraits = Boolean(it?.isEmpowered || it?.power || it?.trait || it?.secondTrait || it?.isUnique);
        const subBadge = it?.slot === "weapon"
          ? (it.weaponClassName || wc.name)
          : (slotKey === "shield")
            ? (it?.weaponClassName || offhandHintLabel)
            : meta.label;
        const iLvlVal = it ? (it.itemLevel || 1) : 1;

        return `
          <div
            class="pd-slot equip-dropzone pd-${slotKey} ${it ? "has-item" : "is-empty"} ${lockedOffhand ? "is-locked-offhand" : ""} ${isJust ? "just-equipped" : ""} ${it?.isUnique ? "is-unique" : ""} ${it?.isEmpowered ? "is-empowered" : ""}"
            data-equip-drop="${slotKey}"
            data-tt-equipped="${slotKey}"
            style="--rcol:${rcol}"
            ${lockedOffhand ? `title="Twoja broń (${wc.name}) zajmuje obie ręce i zyskuje +18% obrażeń bazowych!"` : ""}
          >
            ${it ? `
              <img class="pd-item-img" src="${it.icon}" alt="${it.name}" draggable="false" />
              ${it.upgrade ? `<span class="pd-badge-up">+${it.upgrade}</span>` : ""}
              ${hasTraits ? `<span class="pd-badge-star">${it.isUnique ? "★" : it.isEmpowered ? "✦" : "◆"}</span>` : ""}
              <span class="pd-badge-ilvl ilvl-chip ${this.getIlvlTierClass(iLvlVal)}" title="Poziom Przedmiotu (iLvl ${iLvlVal})">i${iLvlVal}</span>
            ` : `
              <div class="pd-empty-ico">${this.ico(lockedOffhand ? "lock" : meta.ico, { size: 22, color: lockedOffhand ? "#fb7185" : "#64748b" })}</div>
            `}
            <span class="pd-slot-lbl">${subBadge}</span>
          </div>
        `;
      };

      const bagCountLabel = this._bagFilterTab !== "all"
        ? `${filteredBag.length} / ${eng.backpack.length}`
        : `${eng.backpack.length}`;

      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("backpack", { size: 22 })} Ekwipunek Bohatera</h2>
            <span class="modal-gold-badge">${this.ico("gold", { size: 16 })} <span class="gold-txt">${eng.gold} Złota</span></span>
          </div>
          <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
        </div>

        <div class="gear25-layout">
          <!-- LEFT COLUMN: 8-Slot Visual Hero Silhouette + Stats -->
          <div class="gear25-left">
            <div class="paperdoll-stage">
              <div class="paperdoll-silhouette-bg" aria-hidden="true">
                <div class="pd-crest-ring"></div>
                ${this.ico(wc.svgIcon || "sword", { size: 52, color: wc.accentColor || "#c99738" })}
                <span class="pd-class-tag" style="color:${wc.accentColor || "#fef08a"}">${wc.name}</span>
              </div>

              <div class="paperdoll-grid">
                <div class="pd-spacer-cell">
                  <span class="pd-lvl-chip">${this.ico("xp", { size: 12, color: "#e879f9" })} Poz. ${eng.level}/${MAX_PLAYER_LEVEL}</span>
                  ${(eng.skillPoints || 0) > 0 ? `<span class="pd-sp-chip" title="Zebrane Punkty pod nadchodzące Drzewko Umiejętności PoE">🌳 +${eng.skillPoints} pkt</span>` : ""}
                </div>
                ${renderPaperdollSlot("helmet")}
                ${renderPaperdollSlot("amulet")}

                ${renderPaperdollSlot("weapon")}
                ${renderPaperdollSlot("armor")}
                ${renderPaperdollSlot("shield")}

                ${renderPaperdollSlot("ring")}
                ${renderPaperdollSlot("boots")}
                ${renderPaperdollSlot("ring2")}
              </div>
            </div>

            ${wc && wc.classPassive ? `
              <div class="pd-passive-bar" style="--wcol:${wc.accentColor || "#fb923c"}">
                ${this.ico(wc.classPassive.svgIcon || wc.svgIcon || "sword", { size: 15, color: wc.accentColor || "#fb923c" })}
                <div>
                  <strong>${wc.classPassive.name}</strong>
                  ${Array.isArray(wc.classPassive.details) && wc.classPassive.details.length > 0
                    ? `<ul class="pd-passive-list">${wc.classPassive.details.map((d) => `<li>${d}</li>`).join("")}</ul>`
                    : `<span>${wc.classPassive.desc || wc.classPassive.shortDesc}</span>`}
                </div>
              </div>
            ` : ""}

            <div class="pd-stats-grid">
              <div class="pd-stat"><span>${this.ico("sword", { size: 13 })} Atak</span><strong>${st.attackDmg}</strong></div>
              <div class="pd-stat"><span>${this.ico("sparkle", { size: 13 })} Magia</span><strong>${st.spellPower}</strong></div>
              <div class="pd-stat"><span>${this.ico("heart", { size: 13 })} Życie</span><strong>${st.maxHp}</strong></div>
              <div class="pd-stat" title="Łączny Pancerz: ${st.armorRating} (Redukcja obrażeń: ${Math.round(st.dmgReduction * 100)}%)"><span>${this.ico("shield", { size: 13 })} Pancerz</span><strong>${st.armorRating} (${Math.round(st.dmgReduction * 100)}%)</strong></div>
              <div class="pd-stat"><span>${this.ico("target", { size: 13 })} Krytyk</span><strong>${Math.round(st.critChance * 100)}%</strong></div>
              <div class="pd-stat"><span>${this.ico("leech", { size: 13 })} Kradzież</span><strong>${Math.round(st.leech * 100)}%</strong></div>
              <div class="pd-stat"><span>${this.ico("speed", { size: 13 })} Bieg</span><strong>${Math.round((st.moveSpeed / 288) * 100)}%</strong></div>
              <div class="pd-stat"><span>${this.ico("clock", { size: 13 })} Szybsze Czary</span><strong>-${Math.round(st.cdrPct || 0)}%</strong></div>
            </div>
            ${(() => {
              const rep = eng.computeBuildDpsReport();
              return `
                <div class="gear-dps-strip">
                  <div class="gear-dps-nums">
                    <div><span>DPS w Bossa</span><strong style="color:#fb923c">${this._formatBigNum(rep.totals.dpsSingle)}/s</strong></div>
                    <div><span>DPS w Hordę</span><strong style="color:#c084fc">${this._formatBigNum(rep.totals.dpsAoe)}/s</strong></div>
                    <div><span>Kombosy</span><strong style="color:#facc15">${rep.totals.activeCombosCount}</strong></div>
                  </div>
                  <button type="button" class="btn-dps-report-open" id="btn-gear-dps-report">
                    ${this.ico("crit", { size: 14, color: "#facc15" })} Pełny Raport Obrażeń i Kombosów
                  </button>
                </div>
              `;
            })()}
          </div>

          <!-- RIGHT COLUMN: Visual Icon Grid Backpack -->
          <div class="gear25-right">
            <div class="bag25-top-row">
              <h3 class="section-title">${this.ico("chest", { size: 16 })} Plecak (${bagCountLabel})</h3>
              <div class="bag-head-controls">
                <button type="button" class="btn-quick-sell" id="btn-sell-common" ${commonCount === 0 ? "disabled" : ""}>
                  ${this.ico("gold", { size: 13, color: "#cbd5e1" })} Sprzedaj Zwykłe (${commonCount})
                </button>
                <label class="autosell-toggle">
                  <input type="checkbox" class="sr-only" id="chk-autosell" ${eng.autoSellCommon ? "checked" : ""} />
                  <span class="gothic-switch" aria-hidden="true"></span>
                  <span>Auto-sprzedaż</span>
                </label>
              </div>
            </div>

            <div class="bag25-toolbar">
              <div class="filter-group">
                ${[
                  { id: "all", label: "Wszystkie" },
                  { id: "weapon", label: "Broń" },
                  { id: "armor_group", label: "Pancerz" },
                  { id: "jewelry_group", label: "Biżuteria" },
                  { id: "rare_plus", label: "Rzadkie+", col: "#60a5fa" }
                ].map((f) => `<button type="button" class="filter-pill ${this._bagFilterTab === f.id ? "active" : ""}" ${f.col ? `style="--fcol:${f.col}"` : ""} data-filter-tab="${f.id}">${f.label}</button>`).join("")}
              </div>
              <div class="filter-group">
                ${[
                  { id: "power", label: "Moc" },
                  { id: "rarity", label: "Rzadkość" },
                  { id: "newest", label: "Nowe" }
                ].map((s) => `<button type="button" class="filter-pill ${this._bagSort === s.id ? "active" : ""}" data-bag-sort="${s.id}">${s.label}</button>`).join("")}
              </div>
            </div>

            <div class="bag25-scroll-box">
              ${eng.backpack.length === 0
                ? `<div class="empty-msg">Plecak jest pusty — pokonuj hordy, Czempionów i Bossów, aby zdobyć łupy!</div>`
                : filteredBag.length === 0
                  ? `<div class="empty-msg">Brak przedmiotów w wybranej zakładce.</div>`
                  : `<div class="bag-icon-grid">
                      ${filteredBag.map(({ item: it }) => {
                        const cmp = this.compareToEquipped(it);
                        const hasTraits = Boolean(it.isEmpowered || it.power || it.trait || it.secondTrait || it.isUnique);
                        const offhandChk = it.slot === "shield" ? eng.canEquipOffhand(it) : { ok: true };
                        const reqLvl = Number.isFinite(it.reqLevel) ? it.reqLevel : 1;
                        const tooHighLvl = reqLvl > (eng.level || 1);
                        const incompatible = !offhandChk.ok || tooHighLvl;
                        const lockReason = tooHighLvl ? `Wymagany poziom ${reqLvl}` : offhandChk.reason;
                        const iLvlVal = it.itemLevel || 1;
                        return `
                          <div
                            role="button"
                            tabindex="0"
                            class="bag-tile bag-draggable ${cmp.isUpgrade && !incompatible ? "is-upgrade" : ""} ${incompatible ? "is-incompatible" : ""} ${it.isUnique ? "is-unique" : ""} ${it.isEmpowered ? "is-empowered" : ""} rarity-${it.isUnique ? "unique" : it.rarityKey}"
                            draggable="true"
                            data-drag-item="${it.id}"
                            data-drag-slot="${it.slot}"
                            style="--rcol:${it.color}"
                          >
                            <img src="${it.icon}" alt="${it.name}" draggable="false" />
                            ${incompatible
                              ? `<span class="tile-ind tile-locked" title="${lockReason}">${tooHighLvl ? `🔒${reqLvl}` : "🔒"}</span>`
                              : cmp.isEmptySlot
                                ? `<span class="tile-ind tile-empty" title="Pusty slot">+</span>`
                                : cmp.isUpgrade
                                  ? `<span class="tile-ind tile-up" title="Lepsze od założonego">▲</span>`
                                  : ""}
                            ${hasTraits ? `<span class="tile-star">${it.isUnique ? "★" : "✦"}</span>` : ""}
                            <span class="tile-ilvl ilvl-chip ${this.getIlvlTierClass(iLvlVal)}" title="Poziom Przedmiotu (iLvl ${iLvlVal})">i${iLvlVal}</span>
                            ${it.upgrade ? `<span class="tile-up-lvl">+${it.upgrade}</span>` : ""}
                          </div>
                        `;
                      }).join("")}
                    </div>`}
            </div>

            <div id="gear-sell-dropzone" class="sell-dropzone compact-sell">
              ${this.ico("bag_coin", { size: 18, color: "#facc15" })}
              <div class="sell-dropzone-text">
                <strong>Strefa Sprzedaży</strong>
                <span id="sell-dropzone-sub">LPM: Załóż • PPM (prawoklik): Szybka sprzedaż • Przeciągnij tutaj aby sprzedać</span>
              </div>
            </div>

            <div id="gear-feedback" class="modal-feedback-bar ${this._gearFeedback ? (this._gearFeedback.ok ? "is-success" : "is-error") : ""}">
              ${this._gearFeedback ? `${this.ico(this._gearFeedback.ok ? "check" : "warning", { size: 14, color: this._gearFeedback.ok ? "#86efac" : "#fb7185" })}<span>${this._gearFeedback.msg}</span>` : ""}
            </div>
          </div>
        </div>

        <div class="modal-footer-row">
          <div class="modal-roadmap-note">${this.ico("sparkle", { size: 14, color: "#c99738" })}<span>Najedź po porównanie • LPM zakłada / zdejmuje • PPM sprzedaje z plecaka</span></div>
          <button type="button" class="btn-danger-outline ${this._confirmReset ? "confirming" : ""}" id="btn-reset-run">
            ${this.ico("reset", { size: 15, color: this._confirmReset ? "#fff" : "#fca5a5" })}
            ${this._confirmReset ? "Kliknij ponownie, aby zacząć od nowa!" : "Nowa Przygoda (Wybierz Broń)"}
          </button>
        </div>
      `;

      // Attach PoE floating hover tooltips + LPM/PPM unequip to all 8 equipped slots
      const doUnequipSlot = (slotKey) => {
        const it = eng.equipment[slotKey];
        if (!it) return;
        this.hideTooltip();
        if (eng.unequipSlot(slotKey)) {
          this._gearFeedback = { ok: true, msg: `Zdjęto do plecaka: ${it.name}` };
          this.showToast(`Zdjęto do plecaka: ${it.name}`, "bag", "#93c5fd");
        } else {
          const err = eng.lastEquipError || "Nie można zdjąć tego przedmiotu.";
          this._gearFeedback = { ok: false, msg: err };
          this.showToast(err, "warning", "#fb7185");
          this.renderGearModal(box);
        }
      };

      box.querySelectorAll("[data-tt-equipped]").forEach((el) => {
        const slotKey = el.dataset.ttEquipped;
        this.attachTooltipEvents(el, () => {
          const it = eng.equipment[slotKey];
          return it ? this.buildItemTooltipHtml(it, { isEquipped: true }) : "";
        });
        el.addEventListener("click", () => {
          if (eng.equipment[slotKey]) doUnequipSlot(slotKey);
        });
        el.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          if (eng.equipment[slotKey]) doUnequipSlot(slotKey);
        });
      });

      // Drag & Drop Helpers for Equipment 2.5 (8-slot silhouette + Sell Zone)
      const sellZone = box.querySelector("#gear-sell-dropzone");
      const sellSub = box.querySelector("#sell-dropzone-sub");
      const canDropInSlot = (itemSlot, targetSlot, itemObj = null) => {
        if (itemSlot === "ring") return targetSlot === "ring" || targetSlot === "ring2";
        if (itemSlot === "shield" && targetSlot === "shield" && itemObj) {
          return eng.canEquipOffhand(itemObj).ok;
        }
        return itemSlot === targetSlot;
      };
      const clearGearDragVisuals = () => {
        this._draggingItem = null;
        box.querySelectorAll(".bag-draggable.is-dragging").forEach((el) => el.classList.remove("is-dragging"));
        box.querySelectorAll(".equip-dropzone").forEach((el) => el.classList.remove("drop-ready", "drop-hover"));
        if (sellZone) sellZone.classList.remove("drop-ready", "drop-hover");
        if (sellSub) sellSub.textContent = "LPM: Załóż • PPM (prawoklik): Szybka sprzedaż • Przeciągnij tutaj aby sprzedać";
      };

      const doEquipItem = (it, explicitSlot = null) => {
        if (!it) return;
        this.hideTooltip();
        const targetSlot = explicitSlot || (it.slot === "ring" ? (!eng.equipment.ring ? "ring" : (!eng.equipment.ring2 ? "ring2" : "ring")) : it.slot);
        if (eng.equipItemById(it.id, explicitSlot)) {
          this._justEquippedSlot = targetSlot;
          this._gearFeedback = { ok: true, msg: `Założono: ${it.name}` };
          this.showToast(`Założono: ${it.name}`, "check", "#86efac");
        } else {
          const err = eng.lastEquipError || "Nie można założyć tego przedmiotu z obecną bronią.";
          this._gearFeedback = { ok: false, msg: err };
          this.showToast(err, "warning", "#fb7185");
          this.renderGearModal(box);
        }
      };

      const doSellItem = (it) => {
        if (!it) return;
        this.hideTooltip();
        const val = getItemSellValue(it);
        this._gearFeedback = { ok: true, msg: `Sprzedano ${it.name} za +${val} Złota.` };
        if (eng.sellItemById(it.id)) {
          this.showToast(`Sprzedano za +${val} Złota`, "gold", "#facc15");
        }
      };

      box.querySelectorAll(".bag-draggable").forEach((tile) => {
        const itemId = tile.dataset.dragItem;
        const getItem = () => eng.backpack.find((x) => x.id === itemId);

        this.attachTooltipEvents(tile, () => {
          const it = getItem();
          return it ? this.buildItemTooltipHtml(it, { isEquipped: false }) : "";
        });

        // 1-click quick equip!
        tile.addEventListener("click", () => doEquipItem(getItem()));

        // Right-click (contextmenu) instant quick-sell!
        tile.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          doSellItem(getItem());
        });

        tile.addEventListener("dragstart", (e) => {
          const it = getItem();
          if (!it) return;
          this.hideTooltip();
          this._draggingItem = it;
          tile.classList.add("is-dragging");
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", JSON.stringify({ kind: "item", itemId: it.id, slot: it.slot }));
          }
          box.querySelectorAll("[data-equip-drop]").forEach((z) => {
            if (canDropInSlot(it.slot, z.dataset.equipDrop, it)) z.classList.add("drop-ready");
          });
          if (sellZone) {
            const sellVal = getItemSellValue(it);
            sellZone.classList.add("drop-ready");
            if (sellSub) sellSub.innerHTML = `Upuść <strong>${it.name}</strong>, aby sprzedać za <strong>+${sellVal} Złota</strong>`;
          }
        });

        tile.addEventListener("dragend", () => clearGearDragVisuals());
      });

      box.querySelectorAll("[data-equip-drop]").forEach((zone) => {
        const slot = zone.dataset.equipDrop;
        zone.addEventListener("dragenter", (e) => {
          if (this._draggingItem && canDropInSlot(this._draggingItem.slot, slot, this._draggingItem)) {
            e.preventDefault();
            zone.classList.add("drop-hover");
          }
        });
        zone.addEventListener("dragover", (e) => {
          if (this._draggingItem && canDropInSlot(this._draggingItem.slot, slot, this._draggingItem)) {
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
            zone.classList.add("drop-hover");
          }
        });
        zone.addEventListener("dragleave", (e) => {
          if (!zone.contains(e.relatedTarget)) zone.classList.remove("drop-hover");
        });
        zone.addEventListener("drop", (e) => {
          e.preventDefault();
          let itemId = this._draggingItem?.id;
          if (!itemId && e.dataTransfer) {
            try {
              const parsed = JSON.parse(e.dataTransfer.getData("text/plain"));
              if (parsed.kind === "item") itemId = parsed.itemId;
            } catch (_) {}
          }
          const it = eng.backpack.find((x) => x.id === itemId);
          clearGearDragVisuals();
          if (!it) return;
          if (it.slot !== slot && !(it.slot === "ring" && (slot === "ring" || slot === "ring2"))) return;
          doEquipItem(it, slot);
        });
      });

      if (sellZone) {
        sellZone.addEventListener("dragenter", (e) => {
          if (this._draggingItem) {
            e.preventDefault();
            sellZone.classList.add("drop-hover");
          }
        });
        sellZone.addEventListener("dragover", (e) => {
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
          sellZone.classList.add("drop-hover");
        });
        sellZone.addEventListener("dragleave", (e) => {
          if (!sellZone.contains(e.relatedTarget)) sellZone.classList.remove("drop-hover");
        });
        sellZone.addEventListener("drop", (e) => {
          e.preventDefault();
          let itemId = this._draggingItem?.id;
          if (!itemId && e.dataTransfer) {
            try {
              const parsed = JSON.parse(e.dataTransfer.getData("text/plain"));
              if (parsed.kind === "item") itemId = parsed.itemId;
            } catch (_) {}
          }
          const it = eng.backpack.find((x) => x.id === itemId);
          clearGearDragVisuals();
          doSellItem(it);
        });
      }

      // Filter & Sort buttons
      box.querySelectorAll("[data-filter-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._bagFilterTab = btn.dataset.filterTab;
          this.renderGearModal(box);
        });
      });
      box.querySelectorAll("[data-bag-sort]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._bagSort = btn.dataset.bagSort;
          this.renderGearModal(box);
        });
      });

      box.querySelector("#btn-gear-dps-report")?.addEventListener("click", () => {
        this._dpsReportTab = "overview";
        this.openModal = "dps_report";
        this.renderActiveModal();
      });

      box.querySelector("#btn-sell-common")?.addEventListener("click", () => {
        const res = eng.sellFilteredBackpack("common");
        if (res.count > 0) {
          this._gearFeedback = { ok: true, msg: `Sprzedano ${res.count} Zwykłych przedmiotów za +${res.gold} Złota!` };
          this.showToast(`Sprzedano ${res.count} Zwykłych (+${res.gold} Złota)`, "gold", "#facc15");
        }
      });

      box.querySelector("#chk-autosell")?.addEventListener("change", (e) => {
        eng.autoSellCommon = e.target.checked;
        eng.save();
        this.showToast(
          eng.autoSellCommon ? "Włączono auto-sprzedaż Zwykłych przedmiotów" : "Wyłączono auto-sprzedaż Zwykłych przedmiotów",
          "gold",
          "#facc15"
        );
      });

      box.querySelector("#btn-reset-run")?.addEventListener("click", () => {
        if (!this._confirmReset) {
          this._confirmReset = true;
          this.renderGearModal(box);
          return;
        }
        eng.resetRun();
      });
    }

    renderGothicPicker({ key, value, options, accentColor }) {
      const active = options.find((o) => o.value === value) || options[0];
      const isOpen = this._openPickerKey === key;
      return `
        <div class="gothic-picker ${isOpen ? "is-open" : ""}" style="--rc:${accentColor || "#c99738"}">
          <button type="button" class="gothic-picker-trigger" data-picker-toggle="${key}" aria-expanded="${isOpen}">
            <span class="gothic-picker-val">
              ${active?.icon ? `<img src="${active.icon}" alt="" />` : ""}
              <span>${active ? active.label : "Wybierz"}</span>
            </span>
            <span class="picker-chev">${this.ico("chevron_down", { size: 15, color: "#c4bdd4" })}</span>
          </button>
          <div class="gothic-picker-menu" role="listbox">
            ${options.map((o) => `
              <button
                type="button"
                class="gothic-picker-opt ${o.value === value ? "selected" : ""}"
                data-picker-key="${key}"
                data-picker-val="${o.value}"
              >
                <div class="opt-top">
                  <span class="opt-top-left">
                    ${o.icon ? `<img src="${o.icon}" alt="" />` : ""}
                    <span style="color:${o.color || "#f6f2ea"}">${o.label}</span>
                  </span>
                  ${o.badge ? `<span class="tier-chip" style="--rc:${o.color || "#facc15"}">${o.badge}</span>` : ""}
                </div>
                ${o.sub ? `<span class="opt-sub">${o.sub}</span>` : ""}
              </button>
            `).join("")}
          </div>
        </div>
      `;
    }

    renderSpellsModal(box) {
      const eng = this.engine;
      const st = eng.getHeroStats();
      const justSocketed = this._justSocketed;
      this._justSocketed = null;
      this.hideTooltip();

      const socketMeta = [
        { slotKey: "skill", accepts: "skill", label: "ZAKLĘCIE", emptyLbl: "Wstaw Zaklęcie", themeClass: "sock-violet", themeColor: "#c084fc", ico: "spells" },
        { slotKey: 0, accepts: "support", label: "WSPARCIE 1", emptyLbl: "Dowolne Wsparcie", themeClass: "sock-universal", themeColor: "#38bdf8", ico: "rune" },
        { slotKey: 1, accepts: "support", label: "WSPARCIE 2", emptyLbl: "Dowolne Wsparcie", themeClass: "sock-universal", themeColor: "#2dd4bf", ico: "rune" },
        { slotKey: 2, accepts: "support", label: "WSPARCIE 3", emptyLbl: "Dowolne Wsparcie", themeClass: "sock-universal", themeColor: "#fbbf24", ico: "rune" }
      ];

      const getGemDef = (g) => (g.kind === "skill" ? SPELLS[g.gemId] : RUNES[g.gemId]);
      const gemFitsAccepts = (gemKind, accepts) => (accepts === "skill" ? gemKind === "skill" : gemKind !== "skill");
      const canFuseGem = (g) => {
        if (!g || (g.tier || 1) >= MAX_GEM_TIER) return false;
        return eng.gemStash.some(
          (m) => m.uid !== g.uid && m.kind === g.kind && m.gemId === g.gemId && m.tier === g.tier && m.equippedChain === null
        );
      };

      // True PoE Stash: ONLY free (unequipped) gems live in Stash! Equipped gems live physically in their sockets!
      const freeGems = (eng.gemStash || []).filter((g) => g.equippedChain === null || g.equippedChain === undefined);
      const stashList = freeGems.filter((g) => this._gemFilter === "all" || g.kind === this._gemFilter);
      const kindOrder = { skill: 0, trigger: 1, delivery: 2, effect: 3 };
      const sortedStash = [...stashList].sort((a, b) => {
        const ka = kindOrder[a.kind] ?? 9;
        const kb = kindOrder[b.kind] ?? 9;
        if (ka !== kb) return ka - kb;
        if ((b.tier || 1) !== (a.tier || 1)) return (b.tier || 1) - (a.tier || 1);
        return String(a.uid).localeCompare(String(b.uid));
      });

      const activeSelected = this._selectedGem;
      const selectedGemObj = activeSelected ? eng.getGemByUid(activeSelected.uid) : null;
      const selectedDef = selectedGemObj ? getGemDef(selectedGemObj) : null;

      const totalSkills = (eng.gemStash || []).filter((g) => g.kind === "skill").length;
      const totalSupports = (eng.gemStash || []).length - totalSkills;
      const buildRep = eng.computeBuildDpsReport();

      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("spells", { size: 22 })} Łańcuchy Zaklęć i Klejnoty</h2>
            <span class="modal-gem-counter">${this.ico("spells", { size: 14, color: "#c084fc" })} Zaklęcia: ${totalSkills} • ${this.ico("rune", { size: 14, color: "#2dd4bf" })} Wsparcia: ${totalSupports} • Wolne: ${freeGems.length}</span>
          </div>
          <div class="modal-head-actions">
            <button type="button" class="btn-dps-report-mini" id="btn-spells-dps-report" title="Otwórz pełny raport obrażeń, ekwipunku i kombosów">
              ${this.ico("crit", { size: 14, color: "#facc15" })} Raport DPS (${this._formatBigNum(buildRep.totals.dpsSingle)}/s)
            </button>
            <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
          </div>
        </div>

        <div class="spells-live-summary-bar">
          <span class="sls-pill"><strong>DPS Zaklęć:</strong> <span style="color:#fb923c">${this._formatBigNum(buildRep.totals.spellsDpsSingle)}/s Boss</span> • <span style="color:#c084fc">${this._formatBigNum(buildRep.chains.reduce((a, c) => a + (c?.dpsAoe || 0), 0))}/s Horda</span></span>
          <span class="sls-pill sls-mana-${buildRep.mana.status}"><strong>Mana:</strong> ${buildRep.mana.costPerSec}/s zużycia vs ${buildRep.mana.regen}/s regeneracji</span>
          <span class="sls-pill"><strong>Aktywne Kombosy:</strong> <span style="color:#facc15">${buildRep.totals.activeCombosCount}</span></span>
        </div>

        <p class="modal-desc">
          Każde z <strong>3 Gniazd Wsparcia</strong> jest uniwersalne — łącz <strong>2 identyczne klejnoty aż do [T${MAX_GEM_TIER}]</strong>!
          Każdy poziom Klejnotu Zaklęcia (<strong>T2 → T5</strong>) odblokowuje unikalną ewolucję (najedź myszką, aby zobaczyć pełną drabinkę). Prawoklik lub <strong>×</strong> zwraca klejnot do skrytki.
        </p>

        <div class="poe-chains-list">
          ${eng.spellSlots.map((slot, chainIdx) => {
            if (!slot.unlocked) {
              return `
                <div class="poe-chain-row locked">
                  ${this.ico("lock", { size: 18, color: "#94a3b8" })}
                  <strong>Łańcuch #${chainIdx + 1}</strong>
                  <span>Odblokujesz automatycznie na <strong>Poziomie ${slot.unlockLevel}</strong> (masz Poz. ${eng.level})</span>
                </div>
              `;
            }

            const sp = slot.spellId ? SPELLS[slot.spellId] : null;
            const chRep = buildRep.chains[chainIdx];
            const effCd = chRep && !chRep.empty ? chRep.realCdSingle.toFixed(2) : (sp ? eng.getEffectiveSpellCd(slot, st).toFixed(2) : null);
            const rowSurged = justSocketed && justSocketed.chainIdx === chainIdx;
            const supUids = Array.isArray(slot.supportUids) ? slot.supportUids : [slot.triggerUid, slot.deliveryUid, slot.effectUid];

            const renderSocket = (m) => {
              const uid = m.slotKey === "skill" ? slot.skillUid : supUids[m.slotKey];
              const gem = uid ? eng.getGemByUid(uid) : null;
              const def = gem ? getGemDef(gem) : null;
              const isJust = rowSurged && String(justSocketed.socketSlot) === String(m.slotKey);
              const isSelectTarget = selectedGemObj && gemFitsAccepts(selectedGemObj.kind, m.accepts) && selectedGemObj.uid !== uid;
              const isSelectedSelf = selectedGemObj && selectedGemObj.uid === uid;
              const gemCatCol = gem ? (gem.kind === "skill" ? "#c084fc" : gem.kind === "trigger" ? "#fbbf24" : gem.kind === "delivery" ? "#38bdf8" : "#2dd4bf") : m.themeColor;
              const gemCol = def?.color || gemCatCol;
              const gemTag = gem ? (gem.kind === "skill" ? "ZAKLĘCIE" : gem.kind === "trigger" ? "RYTM" : gem.kind === "delivery" ? "KSZTAŁT" : "EFEKT") : m.label;

              return `
                <div
                  class="poe-socket socket-dropzone ${m.themeClass} ${gem ? "is-filled" : "is-empty"} ${isJust ? "just-socketed" : ""} ${isSelectTarget ? "drop-ready click-target" : ""} ${isSelectedSelf ? "is-selected" : ""}"
                  ${gem ? `draggable="true" data-socket-gem-uid="${gem.uid}" data-socket-gem-kind="${gem.kind}"` : ""}
                  data-drop-chain="${chainIdx}"
                  data-drop-slot="${m.slotKey}"
                  data-accepts="${m.accepts}"
                  ${gem ? `data-tt-gem-uid="${gem.uid}"` : ""}
                  style="--sock-col:${gem ? gemCatCol : m.themeColor};--gem-col:${gemCol}"
                >
                  <div class="poe-sock-top">
                    <span class="poe-sock-lbl">${gemTag}</span>
                    ${gem ? `
                      <div class="poe-sock-actions">
                        ${canFuseGem(gem) ? `<button type="button" class="socket-fuse-mini" data-fuse-uid="${gem.uid}" title="Połącz z duplikatem w Skrytce → T${(gem.tier || 1) + 1}">⚡ T${(gem.tier || 1) + 1}</button>` : ""}
                        <span class="tier-chip t${gem.tier || 1}" style="--rc:${gemCol}">T${gem.tier || 1}</span>
                        <button type="button" class="socket-unsocket-btn" data-unsocket-chain="${chainIdx}" data-unsocket-slot="${m.slotKey}" title="Zwróć do skrytki">×</button>
                      </div>
                    ` : ""}
                  </div>
                  ${gem && def ? `
                    <div class="poe-sock-body">
                      <div class="poe-sock-orb" style="--orb-col:${gemCol}">
                        <img src="${def.icon}" alt="${def.name}" draggable="false" />
                      </div>
                      <strong class="poe-sock-name" style="color:${gemCol}">${def.name}</strong>
                    </div>
                  ` : `
                    <div class="poe-sock-empty-body">
                      ${this.ico(m.ico, { size: 18, color: m.themeColor })}
                      <span>${m.emptyLbl}</span>
                    </div>
                  `}
                </div>
              `;
            };

            const chainCalcStrip = chRep && !chRep.empty ? (
              chRep.isSupportUtility ? `
                <div class="poe-chain-dps-strip">
                  <span class="pcd-chip pcd-heal">💚 Leczenie: <strong>+${chRep.healAmt} HP</strong> (+${chRep.hps}/s)</span>
                  <span class="pcd-chip">🛡️ Bariera: <strong>+${chRep.barrierAmt}</strong></span>
                  <span class="pcd-chip">💧 Mana: <strong>${chRep.manaPerSec}/s</strong></span>
                </div>
              ` : `
                <div class="poe-chain-dps-strip">
                  <span class="pcd-chip">⚔️ Cios: <strong>${this._formatBigNum(chRep.rawHit)}</strong> <em style="color:#facc15">(Kryt ${this._formatBigNum(chRep.critHit)}!)</em></span>
                  <span class="pcd-chip pcd-boss">🎯 Boss: <strong>${this._formatBigNum(chRep.dpsSingle)}/s</strong></span>
                  <span class="pcd-chip pcd-aoe">💥 Horda: <strong>${this._formatBigNum(chRep.dpsAoe)}/s</strong></span>
                  <span class="pcd-chip pcd-deliv">${chRep.deliverySummary}</span>
                  ${chRep.supportCount > 0 ? `<span class="pcd-chip pcd-boost">✨ Wsparcia: <strong>${chRep.supportGainPct >= 0 ? "+" : ""}${chRep.supportGainPct}%</strong></span>` : ""}
                </div>
              `
            ) : "";

            return `
              <div class="poe-chain-row ${rowSurged ? "row-surged" : ""} ${sp ? "has-skill" : "no-skill"}" style="--sp-col:${sp ? sp.color : "#64748b"}">
                <div class="poe-chain-main">
                  <div class="poe-chain-meta">
                    <span class="poe-chain-num">#${chainIdx + 1}</span>
                    ${sp ? `
                      <span class="poe-chain-cd" title="Realny czas odnowienia z rytmem i skróceniem (min. 0.35s)">${this.ico("clock", { size: 12, color: "#fef08a" })} <strong>${effCd}s</strong></span>
                      <span class="poe-chain-mana" title="Koszt Many">${this.ico("mana", { size: 12, color: "#38bdf8" })} ${chRep && !chRep.empty && chRep.manaPerSec === 0 ? 0 : sp.manaCost}</span>
                    ` : `<span class="poe-chain-empty-tag">Brak Zaklęcia</span>`}
                  </div>

                  <div class="poe-socket-strip ${rowSurged ? "energy-surge" : ""}">
                    ${renderSocket(socketMeta[0])}
                    <div class="poe-link-bar ${slot.skillUid && supUids[0] ? "is-lit" : ""}" aria-hidden="true"><span></span></div>
                    ${renderSocket(socketMeta[1])}
                    <div class="poe-link-bar ${slot.skillUid && supUids[1] ? "is-lit" : ""}" aria-hidden="true"><span></span></div>
                    ${renderSocket(socketMeta[2])}
                    <div class="poe-link-bar ${slot.skillUid && supUids[2] ? "is-lit" : ""}" aria-hidden="true"><span></span></div>
                    ${renderSocket(socketMeta[3])}
                  </div>
                </div>
                ${chainCalcStrip}
              </div>
            `;
          }).join("")}
        </div>

        <div class="gem-stash-panel" id="gem-stash-dropzone">
          <div class="gem-stash-head">
            <h3 class="section-title">${this.ico("rune", { size: 16, color: "#2dd4bf" })} Skrytka Wolnych Klejnotów (${sortedStash.length})</h3>
            <div class="gem-filter-tabs">
              ${[
                { id: "all", label: "Wszystkie", col: "#fef08a" },
                { id: "skill", label: "Zaklęcia", col: "#c084fc" },
                { id: "trigger", label: "Rytm", col: "#fbbf24" },
                { id: "delivery", label: "Kształt", col: "#38bdf8" },
                { id: "effect", label: "Efekty", col: "#2dd4bf" }
              ].map((t) => `
                <button type="button" class="gem-tab-btn ${this._gemFilter === t.id ? "active" : ""}" style="--tcol:${t.col}" data-gem-filter="${t.id}">
                  ${t.label}
                </button>
              `).join("")}
            </div>
          </div>

          ${selectedGemObj && selectedDef ? `
            <div class="gem-select-banner">
              ${this.ico("sparkle", { size: 14, color: "#fef08a" })}
              <span>Wybrano <strong>${selectedDef.name} [T${selectedGemObj.tier}]</strong> — kliknij podświetlone gniazdo powyżej, aby wsadzić lub zamienić!</span>
              <button type="button" class="gem-cancel-sel" id="btn-cancel-gem-sel">Anuluj</button>
            </div>
          ` : ""}

          <div class="gem-stash-compact-scroll">
            ${freeGems.length === 0
              ? `<div class="empty-msg">${(eng.gemStash || []).length === 0
                  ? "Skrytka jest pusta — pokonuj hordy, Czempionów i Bossów, aby zdobyć pierwsze Klejnoty Zaklęć i Wsparcia!"
                  : "Wszystkie Twoje klejnoty są obecnie osadzone w łańcuchach! Przeciągnij klejnot z gniazda tutaj (lub prawokliknij), aby go wyjąć."}</div>`
              : sortedStash.length === 0
                ? `<div class="empty-msg">Brak wolnych klejnotów w tej kategorii.</div>`
                : `<div class="gem-instance-grid">
                    ${sortedStash.map((g) => {
                      const def = getGemDef(g);
                      if (!def) return "";
                      const tier = g.tier || 1;
                      const catCol = g.kind === "skill" ? "#c084fc" : g.kind === "trigger" ? "#fbbf24" : g.kind === "delivery" ? "#38bdf8" : "#2dd4bf";
                      const catShort = g.kind === "skill" ? "ZAKLĘCIE" : g.kind === "trigger" ? "RYTM" : g.kind === "delivery" ? "KSZTAŁT" : "EFEKT";
                      const isSelected = selectedGemObj && selectedGemObj.uid === g.uid;
                      const fusable = canFuseGem(g);
                      const gPrev = eng.computeGemDamagePreview(g, st);
                      let gemDmgBadge = "";
                      if (g.kind === "skill" && gPrev?.standalone) {
                        const m = gPrev.standalone;
                        gemDmgBadge = m.isSupportUtility
                          ? `<div class="gem-inst-dmg is-heal">💚 +${m.healAmt} HP • ${m.hps}/s</div>`
                          : `<div class="gem-inst-dmg">⚔️ <strong>${this._formatBigNum(m.rawHit)}</strong> obr. • <span>${this._formatBigNum(m.dpsSingle)}/s</span></div>`;
                      } else if (gPrev) {
                        const best = gPrev.bestImpact;
                        if (best && (best.deltaSingle !== 0 || best.deltaAoe !== 0)) {
                          const sSign = best.deltaSingle >= 0 ? "+" : "";
                          gemDmgBadge = `<div class="gem-inst-dmg is-sup">🔗 #${best.chainIdx + 1}: <strong>${sSign}${this._formatBigNum(best.deltaSingle)}/s</strong>${best.deltaAoe > best.deltaSingle ? ` • AoE +${this._formatBigNum(best.deltaAoe)}/s` : ""}</div>`;
                        } else if (gPrev.shortStat) {
                          gemDmgBadge = `<div class="gem-inst-dmg is-sup">${gPrev.shortStat}</div>`;
                        }
                      }

                      return `
                        <div
                          class="gem-inst-tile ${isSelected ? "is-selected" : ""}"
                          draggable="true"
                          data-gem-uid="${g.uid}"
                          data-gem-kind="${g.kind}"
                          data-tt-gem-uid="${g.uid}"
                          style="--gcol:${def.color || catCol};--sc:${catCol}"
                        >
                          <div class="gem-inst-top">
                            <div class="gem-inst-ico">
                              <img src="${def.icon}" alt="${def.name}" draggable="false" />
                            </div>
                            <div class="gem-inst-info">
                              <div class="gem-inst-badges">
                                <span class="gem-cat-mini" style="--sc:${catCol}">${catShort}</span>
                                <span class="tier-chip t${tier}" style="--rc:${def.color || catCol}">T${tier}</span>
                              </div>
                              <strong class="gem-inst-name" style="color:${def.color || catCol}">${def.name}</strong>
                            </div>
                          </div>
                          ${gemDmgBadge}
                          ${fusable ? `
                            <button type="button" class="btn-fuse-gem" data-fuse-uid="${g.uid}">
                              ${this.ico("sparkle", { size: 12, color: "#fef08a" })} Połącz 2× [T${tier}] → [T${tier + 1}]
                            </button>
                          ` : ""}
                        </div>
                      `;
                    }).join("")}
                  </div>`}
          </div>
        </div>
      `;

      box.querySelector("#btn-spells-dps-report")?.addEventListener("click", () => {
        this._dpsReportTab = "spells";
        this.openModal = "dps_report";
        this.renderActiveModal();
      });

      // Floating PoE tooltips on every socketed gem AND every stash gem
      box.querySelectorAll("[data-tt-gem-uid]").forEach((el) => {
        const uid = el.dataset.ttGemUid;
        this.attachTooltipEvents(el, () => {
          const g = eng.getGemByUid(uid);
          return g ? this.buildGemTooltipHtml(g) : "";
        });
      });

      // Filter tabs
      box.querySelectorAll("[data-gem-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._gemFilter = btn.dataset.gemFilter;
          this.renderSpellsModal(box);
        });
      });

      box.querySelector("#btn-cancel-gem-sel")?.addEventListener("click", () => {
        this._selectedGem = null;
        this.renderSpellsModal(box);
      });

      // Fuse duplicate gems buttons
      box.querySelectorAll("[data-fuse-uid]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.hideTooltip();
          const uid = btn.dataset.fuseUid;
          const res = eng.fuseDuplicateGems(uid);
          if (res.ok && res.gem) {
            const def = getGemDef(res.gem);
            this._selectedGem = null;
            this.showToast(`Połączono: ${def ? def.name : "Klejnot"} [T${res.gem.tier}]!`, "sparkle", "#fef08a");
            this.renderSpellsModal(box);
            this.updateHud();
          } else if (res.msg) {
            this.showToast(res.msg, "warning", "#fb7185");
          }
        });
      });

      const stashDrop = box.querySelector("#gem-stash-dropzone");
      const clearGemDragVisuals = () => {
        this._draggingGem = null;
        box.querySelectorAll(".is-dragging").forEach((el) => el.classList.remove("is-dragging"));
        box.querySelectorAll(".socket-dropzone").forEach((el) => {
          if (!el.classList.contains("click-target")) el.classList.remove("drop-ready");
          el.classList.remove("drop-hover");
        });
        if (stashDrop) stashDrop.classList.remove("drop-ready", "drop-hover");
      };

      const parseSocketSlot = (raw) => (raw === "skill" ? "skill" : Number(raw));

      const performSocketUid = (chainIdx, socketSlot, gemUid) => {
        const gem = eng.getGemByUid(gemUid);
        const def = gem ? getGemDef(gem) : null;
        const res = eng.socketGemUid(chainIdx, socketSlot, gemUid);
        if (res.ok) {
          this._selectedGem = null;
          this._justSocketed = { chainIdx, socketSlot };
          this.hideTooltip();
          if (def) this.showToast(`Osadzono: ${def.name} [T${gem.tier || 1}] w Łańcuchu #${chainIdx + 1}`, "rune", def.color || "#2dd4bf");
          this.renderSpellsModal(box);
          this.updateHud();
        } else if (res.msg) {
          this.showToast(res.msg, "warning", "#fb7185");
        }
      };

      // Stash gem Drag & Drop + Click-to-select
      box.querySelectorAll(".gem-inst-tile").forEach((tile) => {
        const uid = tile.dataset.gemUid;
        const kind = tile.dataset.gemKind;

        tile.addEventListener("dragstart", (e) => {
          this.hideTooltip();
          this._draggingGem = { uid, kind, fromSocket: false };
          this._selectedGem = null;
          tile.classList.add("is-dragging");
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", JSON.stringify({ kind: "gem_uid", uid, gemKind: kind, fromSocket: false }));
          }
          const acceptAttr = kind === "skill" ? "skill" : "support";
          box.querySelectorAll(`.socket-dropzone[data-accepts="${acceptAttr}"]`).forEach((z) => z.classList.add("drop-ready"));
        });

        tile.addEventListener("dragend", () => clearGemDragVisuals());

        tile.addEventListener("click", (e) => {
          if (e.target.closest(".btn-fuse-gem")) return;
          if (this._selectedGem && this._selectedGem.uid === uid) {
            this._selectedGem = null;
          } else {
            this._selectedGem = { uid, kind };
          }
          this.renderSpellsModal(box);
        });
      });

      // Socket Drop Zones (dragstart for Socket->Socket & Socket->Stash, dragover, drop, click-to-socket/swap, right-click unsocket)
      box.querySelectorAll(".socket-dropzone").forEach((zone) => {
        const chainIdx = Number(zone.dataset.dropChain);
        const socketSlot = parseSocketSlot(zone.dataset.dropSlot);
        const accepts = zone.dataset.accepts;

        if (zone.dataset.socketGemUid) {
          const srcUid = zone.dataset.socketGemUid;
          const srcKind = zone.dataset.socketGemKind;
          zone.addEventListener("dragstart", (e) => {
            if (e.target.closest(".socket-unsocket-btn")) { e.preventDefault(); return; }
            this.hideTooltip();
            this._draggingGem = { uid: srcUid, kind: srcKind, fromSocket: true, srcChain: chainIdx, srcSlot: socketSlot };
            this._selectedGem = null;
            zone.classList.add("is-dragging");
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", JSON.stringify({ kind: "gem_uid", uid: srcUid, gemKind: srcKind, fromSocket: true, srcChain: chainIdx, srcSlot: socketSlot }));
            }
            const acceptAttr = srcKind === "skill" ? "skill" : "support";
            box.querySelectorAll(`.socket-dropzone[data-accepts="${acceptAttr}"]`).forEach((z) => {
              if (z !== zone) z.classList.add("drop-ready");
            });
            if (stashDrop) stashDrop.classList.add("drop-ready");
          });
          zone.addEventListener("dragend", () => clearGemDragVisuals());
        }

        zone.addEventListener("dragenter", (e) => {
          if (this._draggingGem && gemFitsAccepts(this._draggingGem.kind, accepts)) {
            e.preventDefault();
            zone.classList.add("drop-hover");
          }
        });

        zone.addEventListener("dragover", (e) => {
          if (this._draggingGem && gemFitsAccepts(this._draggingGem.kind, accepts)) {
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
            zone.classList.add("drop-hover");
          }
        });

        zone.addEventListener("dragleave", (e) => {
          if (!zone.contains(e.relatedTarget)) zone.classList.remove("drop-hover");
        });

        zone.addEventListener("drop", (e) => {
          e.preventDefault();
          let uid = this._draggingGem?.uid;
          let gemKind = this._draggingGem?.kind;
          if (!uid && e.dataTransfer) {
            try {
              const parsed = JSON.parse(e.dataTransfer.getData("text/plain"));
              if (parsed.kind === "gem_uid") {
                uid = parsed.uid;
                gemKind = parsed.gemKind;
              }
            } catch (_) {}
          }
          clearGemDragVisuals();
          if (!uid || !gemFitsAccepts(gemKind, accepts)) return;
          performSocketUid(chainIdx, socketSlot, uid);
        });

        zone.addEventListener("click", (e) => {
          if (e.target.closest(".socket-unsocket-btn")) return;
          if (this._selectedGem && gemFitsAccepts(this._selectedGem.kind, accepts)) {
            performSocketUid(chainIdx, socketSlot, this._selectedGem.uid);
          } else if (zone.dataset.socketGemUid) {
            const uid = zone.dataset.socketGemUid;
            const kind = zone.dataset.socketGemKind;
            this._selectedGem = (this._selectedGem && this._selectedGem.uid === uid) ? null : { uid, kind };
            this.renderSpellsModal(box);
          }
        });

        zone.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          this.hideTooltip();
          const res = eng.unsocketGem(chainIdx, socketSlot);
          if (res.ok) {
            this.showToast("Zwrócono klejnot do skrytki", "rune", "#94a3b8");
            this.renderSpellsModal(box);
            this.updateHud();
          }
        });
      });

      // Drag from Socket -> Stash Dropzone returns gem cleanly to Stash!
      if (stashDrop) {
        stashDrop.addEventListener("dragenter", (e) => {
          if (this._draggingGem?.fromSocket) {
            e.preventDefault();
            stashDrop.classList.add("drop-hover");
          }
        });
        stashDrop.addEventListener("dragover", (e) => {
          if (this._draggingGem?.fromSocket) {
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
            stashDrop.classList.add("drop-hover");
          }
        });
        stashDrop.addEventListener("dragleave", (e) => {
          if (!stashDrop.contains(e.relatedTarget)) stashDrop.classList.remove("drop-hover");
        });
        stashDrop.addEventListener("drop", (e) => {
          e.preventDefault();
          const drag = this._draggingGem;
          clearGemDragVisuals();
          if (!drag || !drag.fromSocket) return;
          const res = eng.unsocketGem(drag.srcChain, drag.srcSlot);
          if (res.ok) {
            this.showToast("Zwrócono klejnot do skrytki", "rune", "#94a3b8");
            this.renderSpellsModal(box);
            this.updateHud();
          }
        });
      }

      // Small × unsocket buttons
      box.querySelectorAll(".socket-unsocket-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.hideTooltip();
          const chainIdx = Number(btn.dataset.unsocketChain);
          const socketSlot = parseSocketSlot(btn.dataset.unsocketSlot);
          const res = eng.unsocketGem(chainIdx, socketSlot);
          if (res.ok) {
            this.showToast("Zwrócono klejnot do skrytki", "rune", "#94a3b8");
            this.renderSpellsModal(box);
            this.updateHud();
          }
        });
      });
    }

    renderMapsModal(box) {
      const eng = this.engine;
      const cfg = eng.activeMapConfig;
      const selTier = cfg.tier || eng.tier || 1;
      const biome = eng.getBiome(selTier);
      const maxT = Math.max(eng.highestTier, selTier);
      const diffIcons = { normal: "shield", hard: "sword", nightmare: "skull" };
      const curDiff = eng.getDifficulty();
      const rarities = (ContentCatalog && ContentCatalog.MAP_TIERS_RARITY) ? ContentCatalog.MAP_TIERS_RARITY : {};
      const selRar = rarities[cfg.rarity || "normal"] || { id: "normal", name: "Zwykła Mapa", color: "#cbd5e1", lootBonus: 0, gemBonus: 0 };
      const rerollCost = 25 + selTier * 12;

      let totalLoot = (curDiff.lootBonus || 0) + Math.round((selRar.lootBonus || 0) * 100);
      let totalGold = 0;
      let totalGem = (curDiff.gemBonus || 1) + (selRar.gemBonus || 0);
      for (const m of (cfg.mods || [])) {
        totalLoot += Math.round((m.lootBonus || 0) * 100);
        totalGold += Math.round((m.goldBonus || 0) * 100);
        totalGem += (m.gemBonus || 0);
      }

      const seals = typeof eng.getAtlasSealsCount === "function" ? eng.getAtlasSealsCount() : 0;
      const sealMilestones = [5, 10, 15, 20, 25];
      const atlasCircles = [
        { title: "Krąg I (1–5)", from: 1, to: 5, endgame: false },
        { title: "Krąg II (6–10)", from: 6, to: 10, endgame: false },
        { title: "Krąg III (11–15)", from: 11, to: 15, endgame: true },
        { title: "Krąg IV (16–20)", from: 16, to: 20, endgame: true }
      ].filter((c) => maxT >= c.from);

      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("portal", { size: 22, color: "#38bdf8" })} Urządzenie do Map</h2>
            <span class="modal-gold-badge">${this.ico("gold", { size: 16 })} <span class="gold-txt">${eng.gold} Złota</span></span>
          </div>
          <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
        </div>

        <div class="diff-section">
          <div class="diff-section-hdr">
            <h3 class="section-title">${this.ico("skull", { size: 16, color: curDiff.color })} Poziom Trudności</h3>
            <span class="diff-active-note">Aktywny: <strong style="color:${curDiff.color}">${curDiff.name}</strong></span>
          </div>
          <div class="diff-grid">
            ${Object.values(DIFFICULTIES).map((d) => {
              const active = eng.difficulty === d.id;
              return `
                <button type="button" class="diff-card ${active ? "active" : ""}" data-diff="${d.id}" style="--dcol:${d.color}">
                  <div class="diff-card-top">
                    <span class="diff-card-title">${this.ico(diffIcons[d.id] || "shield", { size: 16, color: d.color })} <strong>${d.name}</strong></span>
                    <span class="diff-badge" style="--dcol:${d.color}">${d.badge}</span>
                  </div>
                  <p class="diff-card-desc">${d.desc}</p>
                </button>
              `;
            }).join("")}
          </div>
        </div>

        <div class="atlas-seals-bar">
          <div class="atlas-seals-title">
            ${this.ico("crown", { size: 15, color: "#fbbf24" })}
            <span>Pieczęć Atlasu: <strong>${seals}/5</strong></span>
            <small class="atlas-seals-bonus">+${seals * 5}% Klejnoty • +${seals * 4}% Nasycone</small>
          </div>
          <div class="atlas-seals-pills">
            ${sealMilestones.map((m) => {
              const unlockedSeal = Boolean(eng.clearedTiers && eng.clearedTiers[m]);
              return `<span class="atlas-seal-pill ${unlockedSeal ? "is-unlocked" : ""}" title="${unlockedSeal ? `Ukończono Krąg Mapy ${m}` : `Ukończ Mapę ${m}, aby zdobyć Pieczęć Atlasu`}">${unlockedSeal ? "🏅" : "🔒"} T${m}</span>`;
            }).join("")}
          </div>
        </div>

        <div class="atlas-circles-wrap">
          ${atlasCircles.map((c) => {
            const end = Math.min(c.to, maxT);
            const tiers = Array.from({ length: end - c.from + 1 }, (_, i) => c.from + i);
            return `
              <div class="atlas-circle-group ${c.endgame ? "is-endgame-circle" : ""}">
                <span class="atlas-circle-lbl">${c.title}</span>
                <div class="tier-bar">
                  ${tiers.map((t) => {
                    const bm = eng.getBiome(t);
                    const tMLvl = eng.getMapMonsterLevel(t, eng.difficulty);
                    return `<button type="button" class="tier-btn ${t >= 11 ? "is-endgame-tier" : ""} ${t === selTier ? "active" : ""}" data-tier="${t}">${this.ico("map", { size: 14, color: t === selTier ? "#fef08a" : "#94a3b8" })} Mapa ${t} <small class="tier-mlvl">mLvl ${tMLvl}</small> • ${bm.name}</button>`;
                  }).join("")}
                </div>
              </div>
            `;
          }).join("")}
          ${maxT >= 21 ? (() => {
            const vTier = selTier >= 21 ? selTier : 21;
            const vBm = eng.getBiome(vTier);
            const vMLvl = eng.getMapMonsterLevel(vTier, eng.difficulty);
            return `
              <div class="atlas-circle-group is-endgame-circle">
                <span class="atlas-circle-lbl">Krąg V+ (21–${maxT})</span>
                <div class="tier-bar atlas-stepper">
                  <button type="button" class="tier-step-btn" data-tier-step="-1" ${vTier <= 21 ? "disabled" : ""} title="Poprzedni Poziom Mapy">−</button>
                  <button type="button" class="tier-btn is-endgame-tier ${selTier >= 21 ? "active" : ""}" data-tier="${vTier}">${this.ico("crown", { size: 14, color: selTier >= 21 ? "#fde047" : "#c084fc" })} Mapa ${vTier} <small class="tier-mlvl">mLvl ${vMLvl}</small> • ${vBm.name}</button>
                  <button type="button" class="tier-step-btn" data-tier-step="1" ${vTier >= maxT ? "disabled" : ""} title="Następny Poziom Mapy">+</button>
                </div>
              </div>
            `;
          })() : ""}
        </div>

        <div class="map-preview astrolabe-preview">
          <div class="astrolabe-column">
            <div class="astrolabe-stage">
              <div class="astrolabe-ring astrolabe-ring-outer" aria-hidden="true"></div>
              <div class="astrolabe-ring astrolabe-ring-inner" aria-hidden="true"></div>
              <div class="map-art-frame astrolabe-core">
                <img src="${biome.bg}" alt="${biome.name}" />
              </div>
            </div>
            <div class="astrolabe-caption">
              <span class="astrolabe-boss-tag">${this.ico("skull", { size: 13, color: biome.boss.color })} Boss: <strong>${biome.boss.name}</strong></span>
              <span class="astrolabe-time-tag">mLvl ${eng.getMapMonsterLevel(selTier, eng.difficulty)}</span>
            </div>
          </div>

          <div>
            <h3>Astrolabium • Mapa ${selTier} (mLvl ${eng.getMapMonsterLevel(selTier, eng.difficulty)}): ${biome.name} <span style="color:${selRar.color};font-size:0.8em">(${selRar.shortName || selRar.name})</span></h3>
            <p class="modal-desc">${biome.desc}. 4 soczyste fale + 2 fizyczne zdarzenia + Boss <strong>${biome.boss.name}</strong>.</p>

            <div class="map-rarity-strip">
              ${Object.values(rarities).map((r) => `
                <button type="button" class="map-rar-btn ${cfg.rarity === r.id ? "active" : ""}" data-map-rar="${r.id}" style="--rcol:${r.color}">
                  <strong>${r.shortName}</strong>
                  <span>${r.modCount} modów • ${r.goldCost > 0 ? `${r.goldCost} 🪙` : "Darmo"}</span>
                </button>
              `).join("")}
            </div>

            <div class="map-stats-line">
              <span class="map-stat-pill">${this.ico("chest", { size: 15 })} Łup: <strong>+${totalLoot}%</strong></span>
              ${totalGold > 0 ? `<span class="map-stat-pill">${this.ico("gold", { size: 15 })} Złoto: <strong>+${totalGold}%</strong></span>` : ""}
              <span class="map-stat-pill">${this.ico("rune", { size: 15 })} Klejnoty: <strong>×${totalGem.toFixed(2).replace(/\.00$/, "")}</strong></span>
              <span class="map-stat-pill">${this.ico("portal", { size: 15 })} Portale: <strong>3</strong></span>
            </div>

            <div class="map-mods-wrap v5-mods-list">
              ${(cfg.mods || []).length === 0
                ? `<span class="mod-empty">Zwykła mapa (0 modyfikatorów) — kliknij Magiczną, Rzadką lub Przeklętą powyżej, aby wylosować mody i wielkie nagrody!</span>`
                : cfg.mods.map((m) => {
                  const locked = cfg.lockedModId === m.id;
                  const vTheme = m.visualTheme || m.category || "environment";
                  const themeLabel = m.themeLabel || m.categoryLabel || "Mod";
                  const trBg = ContentCatalog?.V070_ASSETS?.ui?.mod_bg_treasure;
                  const cardArt = m.bgArt || ((trBg && !trBg.needsNanoBanana && trBg.targetSrc) ? trBg.targetSrc : trBg?.fallbackSrc) || "img/ui/v3/power_bg_shadow.png";
                  const socketImg = (ContentCatalog?.V070_ASSETS?.ui?.map_mods_emblems_sheet?.fallbackSrc) || "img/ui/v3/hud_hex_socket.png";
                  return `
                    <div class="map-mod-card theme-${vTheme} ${locked ? "is-locked" : ""}" style="--mcol:${m.color};--mbg:url('${cardArt}')">
                      <div class="map-mod-top">
                        <span class="map-mod-emblem" aria-hidden="true"><img src="${socketImg}" alt="" /><span class="map-mod-emblem-ico">${this.ico(m.svgIcon || "warning", { size: 13, color: m.color })}</span></span>
                        <span class="map-mod-cat">${themeLabel}</span>
                        <strong>${m.name}</strong>
                        <button type="button" class="btn-lock-mod ${locked ? "locked" : ""}" data-lock-mod="${m.id}" title="Zablokuj ten mod przy przerzucaniu">${locked ? "🔒 Zablokowany" : "🔓 Zablokuj"}</button>
                      </div>
                      <div class="map-mod-rich-desc">${m.richDesc || m.desc}</div>
                      ${(m.riskLabel || m.rewardLabel) ? `
                        <div class="map-mod-pills">
                          ${m.riskLabel ? `<span class="affix-pill is-risk">${m.riskLabel}</span>` : ""}
                          ${m.rewardLabel ? `<span class="affix-pill is-reward">${m.rewardLabel}</span>` : ""}
                        </div>
                      ` : ""}
                    </div>
                  `;
                }).join("")}
            </div>

            ${(() => {
              const mRep = eng.computeBuildDpsReport(selTier);
              const rd = mRep.readiness;
              return `
                <div class="map-readiness-card" style="--bcol:${rd.color}">
                  <div class="mrc-top">
                    <span class="mrc-title">${this.ico("crit", { size: 14, color: "#facc15" })} <strong>Gotowość Twojego Buildu</strong></span>
                    <span class="mrc-verdict" style="--bcol:${rd.color}">${rd.label}</span>
                  </div>
                  <div class="mrc-grid">
                    <div class="mrc-stat"><span>DPS w Bossa</span><strong style="color:#fb923c">${this._formatBigNum(mRep.totals.dpsSingle)}/s</strong></div>
                    <div class="mrc-stat"><span>DPS w Hordę</span><strong style="color:#c084fc">${this._formatBigNum(mRep.totals.dpsAoe)}/s</strong></div>
                    <div class="mrc-stat"><span>Kombosy</span><strong style="color:#facc15">${mRep.totals.activeCombosCount}</strong></div>
                    <div class="mrc-stat"><span>Boss (${this._formatBigNum(rd.bossHp)} HP)</span><strong style="color:${rd.color}">~${rd.estBossTtk.toFixed(1)}s</strong></div>
                  </div>
                  <div class="mrc-foot">
                    <span class="mrc-tip ${mRep.mana.status === "starved" ? "is-warn" : ""}">
                      ${mRep.mana.status === "starved" ? "⚠️ Uwaga: zużycie Many przekracza regenerację! " : ""}${rd.tip}
                    </span>
                    <button type="button" class="btn-dps-report-mini" id="btn-map-dps-report">📊 Pełny Raport DPS</button>
                  </div>
                </div>
              `;
            })()}

            <div class="map-btns">
              ${cfg.rarity !== "normal" ? `
                <button type="button" class="btn-gold" id="map-reroll">
                  ${this.ico("dice", { size: 16, color: "#fef08a" })} Przerzuć Mody (${rerollCost} 🪙)
                </button>
              ` : ""}
              ${eng.state === "hideout" ? `
                <button type="button" class="btn-primary" id="map-open-portal">
                  ${this.ico("portal", { size: 16, color: "#fff" })} Otwórz Portal w Kryjówce!
                </button>
              ` : `
                <button type="button" class="btn-primary" id="map-return-hideout">
                  ${this.ico("home", { size: 16, color: "#fff" })} Wróć do Kryjówki (Otwórz Portal)
                </button>
              `}
            </div>
            <div id="map-msg" class="map-msg"></div>
          </div>
        </div>

        <div class="modal-footer-row map-footer-row">
          <span class="modal-roadmap-note">${this.ico("sword", { size: 14, color: "#94a3b8" })}<span>Pełny reset zapisu (od Poziomu 1, pusta skrytka, wybór broni):</span></span>
          <button type="button" class="btn-danger-outline ${this._confirmNewAdventure ? "confirming" : ""}" id="btn-map-new-adventure">
            ${this._confirmNewAdventure ? "⚠️ Kliknij ponownie — WYCZYŚĆ ZAPIS I ZACZNIJ OD NOWA!" : "⚔️ Nowa Przygoda (Pełny Reset)"}
          </button>
        </div>
      `;

      box.querySelector("#btn-map-dps-report")?.addEventListener("click", () => {
        this._dpsReportTab = "overview";
        this.openModal = "dps_report";
        this.renderActiveModal();
      });
      box.querySelectorAll("[data-diff]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (eng.setDifficulty(btn.dataset.diff)) {
            const d = DIFFICULTIES[btn.dataset.diff];
            this.showToast(`Poziom trudności: ${d.name}`, diffIcons[d.id] || "skull", d.color);
            this.renderMapsModal(box);
          }
        });
      });
      box.querySelectorAll("[data-tier]").forEach((btn) => {
        btn.addEventListener("click", () => {
          eng.setMapDeviceTier(Number(btn.dataset.tier));
          this.renderMapsModal(box);
        });
      });
      box.querySelectorAll("[data-tier-step]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const step = Number(btn.dataset.tierStep) || 0;
          const baseT = selTier >= 21 ? selTier : 21;
          const nextT = clamp(baseT + step, 21, maxT);
          eng.setMapDeviceTier(nextT);
          this.renderMapsModal(box);
        });
      });
      box.querySelectorAll("[data-map-rar]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          const res = eng.rollMapDevice(btn.dataset.mapRar, true);
          if (!res.ok) {
            this.pulseEl(e.currentTarget, "btn-denied", 340);
            const msg = box.querySelector("#map-msg");
            if (msg) msg.innerHTML = `${this.ico("warning", { size: 14, color: "#fb7185" })} <span>${res.msg}</span>`;
          } else {
            this.renderMapsModal(box);
          }
        });
      });
      box.querySelectorAll("[data-lock-mod]").forEach((btn) => {
        btn.addEventListener("click", () => {
          eng.toggleLockMapMod(btn.dataset.lockMod);
          this.renderMapsModal(box);
        });
      });
      box.querySelector("#map-reroll")?.addEventListener("click", (e) => {
        const res = eng.rerollMapDeviceMods();
        if (!res.ok) {
          this.pulseEl(e.currentTarget, "btn-denied", 340);
          const msg = box.querySelector("#map-msg");
          if (msg) msg.innerHTML = `${this.ico("warning", { size: 14, color: "#fb7185" })} <span>${res.msg}</span>`;
        } else {
          this.renderMapsModal(box);
        }
      });
      box.querySelector("#map-open-portal")?.addEventListener("click", () => {
        eng.openPortalFromHideout();
        this.closeModals();
      });
      box.querySelector("#map-return-hideout")?.addEventListener("click", () => {
        this._resumeAfterModal = false;
        this.closeModals();
        eng.enterHideout(false);
      });
      box.querySelector("#btn-map-new-adventure")?.addEventListener("click", () => {
        if (!this._confirmNewAdventure) {
          this._confirmNewAdventure = true;
          this.renderMapsModal(box);
          return;
        }
        this._confirmNewAdventure = false;
        this.closeModals();
        eng.resetNewAdventure(null);
      });
    }

    // =========================================================================
    // v0.5.0 HIDEOUT STATION MODALS (Stash, Ignis Teaser, Vendor, Contracts, Weapons)
    // =========================================================================
    renderStashModal(box) {
      const eng = this.engine;
      const tab = this._stashTab || "gear";
      const allUniques = (ContentCatalog && ContentCatalog.BOSS_UNIQUES) ? Object.values(ContentCatalog.BOSS_UNIQUES) : [];
      const foundCount = allUniques.filter((u) => eng.discoveredUniques?.[u.id]).length;

      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("chest", { size: 22, color: "#f59e0b" })} Skrytka Kryjówki</h2>
            <span class="modal-gold-badge">${this.ico("gold", { size: 16 })} <span class="gold-txt">${eng.gold} Złota</span></span>
          </div>
          <button type="button" class="modal-close" data-close="1">${this.ico("close", { size: 18 })}</button>
        </div>

        <div class="hideout-tabs">
          <button type="button" class="htab ${tab === "gear" ? "active" : ""}" data-stab="gear">🎒 Sprzęt (${eng.stash.length})</button>
          <button type="button" class="htab ${tab === "gems" ? "active" : ""}" data-stab="gems">💎 Klejnoty (${eng.gemStash.length})</button>
          <button type="button" class="htab ${tab === "uniques" ? "active" : ""}" data-stab="uniques">🔥 Kolekcja Unikatów (${foundCount}/${allUniques.length})</button>
          <button type="button" class="btn-secondary" id="stash-open-eq" style="margin-left:auto">Otwórz Ekwipunek [E]</button>
        </div>

        ${tab === "gear" ? `
          <div class="stash-split">
            <div class="stash-col">
              <div class="stash-col-head">
                <strong>Skrytka (${eng.stash.length})</strong>
                <span class="muted">Kliknij, aby zabrać do plecaka</span>
              </div>
              <div class="stash-grid">
                ${eng.stash.length === 0 ? `<div class="empty-msg">Skrytka jest pusta. Odkładaj tu rzadkie przedmioty i alternatywne bronie!</div>` :
                  eng.stash.map((it) => `
                    <button type="button" class="stash-item-card" data-take-stash="${it.id}" style="--rcol:${it.color}">
                      <img src="${it.icon}" alt="" />
                      <div class="stash-item-meta">
                        <strong style="color:${it.color}">${it.isEmpowered ? "✦ " : ""}${it.name}</strong>
                        <span><span class="ilvl-chip ${this.getIlvlTierClass(it.itemLevel || 1)}">i${it.itemLevel || 1}</span> ${it.rarity} • Wym. Poz. ${it.reqLevel || 1}</span>
                      </div>
                      <span class="stash-act">← Zabierz</span>
                    </button>
                  `).join("")}
              </div>
            </div>
            <div class="stash-col">
              <div class="stash-col-head">
                <strong>Plecak (${eng.backpack.length})</strong>
                <button type="button" class="btn-gold btn-sm" id="stash-all-btn" ${eng.backpack.length === 0 ? "disabled" : ""}>Odłóż cały plecak →</button>
              </div>
              <div class="stash-grid">
                ${eng.backpack.length === 0 ? `<div class="empty-msg">Plecak jest pusty.</div>` :
                  eng.backpack.map((it) => `
                    <button type="button" class="stash-item-card" data-put-stash="${it.id}" style="--rcol:${it.color}">
                      <img src="${it.icon}" alt="" />
                      <div class="stash-item-meta">
                        <strong style="color:${it.color}">${it.isEmpowered ? "✦ " : ""}${it.name}</strong>
                        <span><span class="ilvl-chip ${this.getIlvlTierClass(it.itemLevel || 1)}">i${it.itemLevel || 1}</span> ${it.rarity} • Wym. Poz. ${it.reqLevel || 1}</span>
                      </div>
                      <span class="stash-act">Odłóż →</span>
                    </button>
                  `).join("")}
              </div>
            </div>
          </div>
        ` : tab === "gems" ? `
          <div class="stash-gems-panel">
            <p class="modal-desc">Wszystkie Twoje Klejnoty Zaklęć i Wsparcia są bezpiecznie przechowywane w Kryjówce. Możesz je dowolnie osadzać i łączyć (Fuzja 2→T2, T3) w oknie Zaklęć!</p>
            <div class="stash-gem-list">
              ${eng.gemStash.length === 0 ? `<div class="empty-msg">Nie zdobyłeś jeszcze żadnych Klejnotów — pokonaj pierwsze hordy na mapie!</div>` :
                eng.gemStash.map((g) => {
                  const def = g.kind === "skill" ? SPELLS[g.gemId] : RUNES[g.gemId];
                  const col = def?.color || (g.kind === "skill" ? "#38bdf8" : "#2dd4bf");
                  const kindLabel = g.kind === "skill" ? "Zaklęcie" : "Wsparcie";
                  return `<div class="stash-gem-pill" style="--gcol:${col}"><img src="${def?.icon || ""}" alt="" /><div class="stash-gem-meta"><strong>${def?.name || g.gemId}</strong><small>${kindLabel}</small></div><span class="stash-gem-tier">T${g.tier || 1}</span></div>`;
                }).join("")}
            </div>
            <button type="button" class="btn-primary" id="stash-open-spells" style="margin-top:12px">💎 Otwórz Łańcuchy Zaklęć i Fuzję [L]</button>
          </div>
        ` : `
          <div class="uniques-gallery">
            ${allUniques.map((u) => {
              const found = Boolean(eng.discoveredUniques?.[u.id]);
              return `
                <div class="unique-codex-card ${found ? "found" : "locked"}">
                  <div class="unique-codex-ico"><img src="${u.icon}" alt="" /></div>
                  <div class="unique-codex-body">
                    <strong>${found ? u.name : "??? (Nieodkryty Unikat)"}</strong>
                    <span class="unique-boss-src">Boss: ${u.bossName}</span>
                    <p>${found ? (u.uniquePassive?.desc || u.flavor) : "Pokonaj tego Bossa na mapach, aby zdobyć i odblokować wpis w kolekcji."}</p>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        `}
      `;

      box.querySelectorAll("[data-stab]").forEach((btn) => {
        btn.addEventListener("click", () => { this._stashTab = btn.dataset.stab; this.renderStashModal(box); });
      });
      box.querySelectorAll("[data-take-stash]").forEach((btn) => {
        const itId = Number(btn.dataset.takeStash) || btn.dataset.takeStash;
        this.attachTooltipEvents(btn, () => {
          const it = eng.stash.find((x) => x && x.id == itId);
          return it ? this.buildItemTooltipHtml(it, { isEquipped: false }) : "";
        });
        btn.addEventListener("click", () => {
          this.hideTooltip();
          eng.takeFromStash(itId);
          this.renderStashModal(box);
        });
      });
      box.querySelectorAll("[data-put-stash]").forEach((btn) => {
        const itId = Number(btn.dataset.putStash) || btn.dataset.putStash;
        this.attachTooltipEvents(btn, () => {
          const it = eng.backpack.find((x) => x && x.id == itId);
          return it ? this.buildItemTooltipHtml(it, { isEquipped: false }) : "";
        });
        btn.addEventListener("click", () => {
          this.hideTooltip();
          eng.moveToStash(itId);
          this.renderStashModal(box);
        });
      });
      box.querySelector("#stash-all-btn")?.addEventListener("click", () => {
        const n = eng.stashAllBackpack();
        if (n > 0) this.showToast(`Odłożono ${n} przedmiotów do Skrytki!`, "chest", "#f59e0b");
        this.renderStashModal(box);
      });
      box.querySelector("#stash-open-eq")?.addEventListener("click", () => this.toggleModal("gear"));
      box.querySelector("#stash-open-spells")?.addEventListener("click", () => this.toggleModal("spells"));
    }

    renderIgnisTeaserModal(box) {
      return this.renderIgnisForgeModal(box);
    }

    renderIgnisForgeModal(box) {
      const eng = this.engine;
      this.hideTooltip();
      const unlocks = eng.getForgeUnlocks();
      const tab = this._forgeTab === "gems" ? "gems" : "equipment";
      const embers = eng.ignisEmbers || 0;
      const essence = eng.runeEssence || 0;
      const gold = eng.gold || 0;
      const flashClass = this._forgeCraftFlash ? "forge-flash-hit" : "";
      this._forgeCraftFlash = false;

      // Gather all craftable equipment items (Equipped first, then Backpack, then Stash)
      const eqItems = [];
      for (const slotKey of GEAR_SLOT_KEYS) {
        const it = eng.equipment[slotKey];
        if (it) eqItems.push({ item: it, loc: "equipment", slotKey, locLabel: "Założony" });
      }
      for (const it of (eng.backpack || [])) {
        if (it) eqItems.push({ item: it, loc: "backpack", slotKey: null, locLabel: "Plecak" });
      }
      for (const it of (eng.stash || [])) {
        if (it) eqItems.push({ item: it, loc: "stash", slotKey: null, locLabel: "Skrytka" });
      }

      let selEqEntry = eqItems.find((e) => e.item.id === this._forgeSelectedItemId) || eqItems[0] || null;
      this._forgeSelectedItemId = selEqEntry ? selEqEntry.item.id : null;

      // Gather all owned gems (Socketed first, then Free in Stash)
      const allGems = [...(eng.gemStash || [])].sort((a, b) => {
        const aEq = a.equippedChain !== null && a.equippedChain !== undefined ? 0 : 1;
        const bEq = b.equippedChain !== null && b.equippedChain !== undefined ? 0 : 1;
        if (aEq !== bEq) return aEq - bEq;
        if (a.kind === "skill" && b.kind !== "skill") return -1;
        if (a.kind !== "skill" && b.kind === "skill") return 1;
        return (b.tier || 1) - (a.tier || 1) || (b.quality || 0) - (a.quality || 0);
      });
      let selGem = allGems.find((g) => g.uid === this._forgeSelectedGemUid) || allGems[0] || null;
      this._forgeSelectedGemUid = selGem ? selGem.uid : null;

      const costChip = (icoName, val, have, col, label) => {
        const ok = have >= val;
        return `<span class="forge-cost-chip ${ok ? "ok" : "lack"}" style="--ccol:${col}">${this.ico(icoName, { size: 12, color: col })} <strong>${val}</strong> ${label}</span>`;
      };

      const renderEquipTab = () => {
        const selIt = selEqEntry ? selEqEntry.item : null;
        const listHtml = eqItems.length === 0
          ? `<div class="forge-empty">Brak przedmiotów do wykucia.</div>`
          : eqItems.map((entry) => {
              const it = entry.item;
              const isSel = selIt && it.id === selIt.id;
              const ft = it.forgeTier || 0;
              const maxFt = it.maxForgeTier || ((it.isEmpowered || it.uniqueId) ? 5 : 3);
              return `
                <button type="button" class="forge-pick-card ${isSel ? "active" : ""} ${it.isEmpowered ? "is-empowered" : ""}" data-forge-item="${it.id}" style="--rcol:${it.color || "#94a3b8"}">
                  <div class="forge-pick-ico"><img src="${it.icon}" alt="" /></div>
                  <div class="forge-pick-info">
                    <strong style="color:${it.color || "#e2e8f0"}">${it.isEmpowered && !it.uniqueId ? "✦ " : ""}${it.name}</strong>
                    <div class="forge-pick-tags">
                      <span class="forge-loc-tag ${entry.loc}">${entry.locLabel}</span>
                      <span>iLvl ${it.itemLevel || 1}</span>
                      ${ft > 0 ? `<span class="forge-tier-pill">+${ft}/${maxFt}</span>` : ""}
                    </div>
                  </div>
                </button>
              `;
            }).join("");

        const bulkCommonRare = eng.getForgeBulkSalvagePreview("common_rare");
        const bulkAll = eng.getForgeBulkSalvagePreview("all");
        const bulkBarHtml = `
          <div class="forge-bulk-bar">
            <div class="forge-bulk-head">
              <span class="forge-bulk-title">🔥 Masowy Odzysk (Plecak)</span>
              <span class="forge-bulk-note">Chroni założony sprzęt, Skrytkę oraz Poświatę/Epiki/Unikaty przy szybkim odzysku</span>
            </div>
            <div class="forge-bulk-actions">
              <button type="button" class="forge-bulk-btn" data-forge-action="salvage_bulk_common_rare" ${bulkCommonRare.count === 0 ? "disabled" : ""} title="Przetapia wyłącznie niezałożone Zwykłe i Rzadkie przedmioty bez Poświaty i Unikatów z plecaka">
                🔥 Odzyskaj Zwykłe i Rzadkie (${bulkCommonRare.count}) · +${bulkCommonRare.embersTotal} 🔥
              </button>
              <button type="button" class="forge-bulk-btn danger" data-forge-action="salvage_bulk_all" ${bulkAll.count === 0 ? "disabled" : ""} title="Przetapia wszystkie niezałożone przedmioty z plecaka (nie rusza założonych ani Skrytki)">
                🔥 Odzyskaj Wszystkie Niezałożone (${bulkAll.count}) · +${bulkAll.embersTotal} 🔥
              </button>
            </div>
          </div>
        `;

        let workbenchHtml = `<div class="forge-empty-bench">Wybierz przedmiot z listy po lewej, aby położyć go na Kowadle Ignisa.</div>`;
        if (selIt) {
          const eff = this.getEffectiveStats(selIt);
          const ranges = !selIt.uniqueId ? eng.getForgeReforgeRanges(selIt) : null;
          const curFT = selIt.forgeTier || 0;
          const maxFT = selIt.maxForgeTier || ((selIt.isEmpowered || selIt.uniqueId) ? 5 : 3);
          const fmtStatPill = (key, icon, label, val, suffix = "", prefixSign = "+") => {
            const r = ranges && ranges[key];
            let rangeHtml = "";
            if (r && r.max > 0) {
              const span = r.max - r.min;
              const isMax = span > 0 && val >= r.max;
              const isNearMax = !isMax && span > 0 && val >= r.min + Math.ceil(span * 0.8);
              const cls = isMax ? "is-max" : isNearMax ? "is-near-max" : "";
              const rangeTxt = r.min === r.max ? `${r.min}${suffix}` : `${r.min}–${r.max}${suffix}`;
              const titleTxt = isMax
                ? "Maksymalny rzut dla tego poziomu przedmiotu!"
                : isNearMax
                  ? "Blisko maksymalnego rzutu dla tego poziomu przedmiotu"
                  : `Zakres przekucia dla iLvl ${selIt.itemLevel || 1}: ${rangeTxt}`;
              rangeHtml = ` <em class="forge-roll-range ${cls}" title="${titleTxt}">(${rangeTxt}${isMax ? " ★" : ""})</em>`;
            }
            return `<span>${icon} ${label} ${prefixSign}${val}${suffix}${rangeHtml}</span>`;
          };
          const statPills = [];
          if (eff.atk) statPills.push(fmtStatPill("atk", "⚔️", "Atak", eff.atk));
          if (eff.spell) statPills.push(fmtStatPill("spell", "✨", "Moc", eff.spell));
          if (eff.hp) statPills.push(fmtStatPill("hp", "❤️", "Życie", eff.hp));
          if (eff.armor) statPills.push(fmtStatPill("armor", "🛡️", "Pancerz", eff.armor, ""));
          if (eff.crit) statPills.push(fmtStatPill("crit", "🎯", "Krytyk", eff.crit, "%"));
          if (eff.leech) statPills.push(fmtStatPill("leech", "🩸", "Kradzież", eff.leech, "%"));
          if (eff.movePct) statPills.push(fmtStatPill("movePct", "💨", "Ruch", eff.movePct, "%"));
          if (eff.cdrPct) statPills.push(fmtStatPill("cdrPct", "⏱️", "Odnow.", eff.cdrPct, "%", "-"));

          const temperCost = eng.getForgeTemperCost(selIt);
          const reforgeCost = eng.getForgeReforgeCost();
          const upgCost = eng.getForgeUpgradeRarityCost(selIt);
          const empCost = eng.getForgeEmpowerCost();
          const rerollCost = eng.getForgeRerollPowerCost(selIt);
          const salvageYield = eng.getForgeSalvageYield(selIt);
          const rarPl = { common: "Zwykły", rare: "Rzadki", epic: "Epicki", legendary: "Legendarny" };

          const recipesHtml = (unlocks.equipment || []).map((rec) => {
            const unlocked = rec.unlocked;
            let preview = rec.desc;
            let costsHtml = "";
            let btnLabel = "Wykonaj";
            let canRun = unlocked;
            let statusNote = "";

            if (rec.id === "temper_item") {
              btnLabel = temperCost.maxed ? "MAKSYMALNE (+)" : `Hartuj → +${curFT + 1}`;
              preview = temperCost.maxed
                ? `Osiągnięto limit Hartowania (+${maxFT}/${maxFT}, +${maxFT * 7}% głównych statystyk).`
                : `Poziom Kuźni: <strong>+${curFT} → +${curFT + 1}</strong> (+${(curFT + 1) * 7}% do ATK/Mocy/Życia/Pancerza).`;
              if (temperCost.maxed) canRun = false;
              else {
                costsHtml = costChip("fire", temperCost.embers, embers, "#fb923c", "Żaru") + costChip("gold", temperCost.gold, gold, "#facc15", "Złota");
                if (embers < temperCost.embers || gold < temperCost.gold) canRun = false;
              }
            } else if (rec.id === "reforge_affixes") {
              btnLabel = "Przekuj Statystyki";
              if (selIt.uniqueId) {
                canRun = false;
                statusNote = "Unikaty Bossów mają stałe statystyki.";
              } else {
                const rangeDefs = [
                  { key: "atk", label: "Atak", suf: "" },
                  { key: "spell", label: "Moc", suf: "" },
                  { key: "hp", label: "Życie", suf: "" },
                  { key: "armor", label: "Pancerz", suf: "" },
                  { key: "crit", label: "Krytyk", suf: "%" },
                  { key: "leech", label: "Kradzież", suf: "%" },
                  { key: "movePct", label: "Bieg", suf: "%" },
                  { key: "cdrPct", label: "Odnow.", suf: "%" }
                ];
                const rangeChips = ranges
                  ? rangeDefs
                      .filter((m) => ranges[m.key] && ranges[m.key].max > 0)
                      .map((m) => {
                        const r = ranges[m.key];
                        const canUp = r.max > r.min && r.current < r.max;
                        const isMax = r.max > r.min && r.current >= r.max;
                        const col = isMax ? "#facc15" : canUp ? "#86efac" : "#cbd5e1";
                        const txt = r.min === r.max ? `${r.max}${m.suf}` : `${r.min}–${r.max}${m.suf}`;
                        return `<span class="forge-reforge-chip ${isMax ? "is-max" : canUp ? "can-up" : ""}">${m.label}: <strong style="color:${col}">${txt}</strong></span>`;
                      })
                  : [];
                const upgradableCount = ranges
                  ? Object.values(ranges).filter((r) => r && r.max > r.min && r.current < r.max).length
                  : 0;
                const upHint = upgradableCount > 0
                  ? `<span class="forge-reforge-hint up">↑ ${upgradableCount} ${upgradableCount === 1 ? "statystyka może" : upgradableCount < 5 ? "statystyki mogą" : "statystyk może"} wzrosnąć</span>`
                  : `<span class="forge-reforge-hint maxed">★ Wszystkie rzuty na maksimum</span>`;
                preview = `Przelosuje wartości statystyk (zachowując Kuźnię +${curFT}${selIt.isEmpowered ? " i Poświatę" : ""}).`
                  + (rangeChips.length > 0
                    ? `<div class="forge-reforge-summary"><div class="forge-reforge-hdr">Zakres przekucia dla iLvl ${selIt.itemLevel || 1} ${upHint}</div><div class="forge-reforge-chips">${rangeChips.join("")}</div></div>`
                    : "");
                costsHtml = costChip("fire", reforgeCost.embers, embers, "#fb923c", "Żaru") + costChip("gold", reforgeCost.gold, gold, "#facc15", "Złota");
                if (embers < reforgeCost.embers || gold < reforgeCost.gold) canRun = false;
              }
            } else if (rec.id === "upgrade_rarity") {
              btnLabel = upgCost.blocked ? "Limit: Epicki" : `Awansuj → ${rarPl[upgCost.nextKey] || upgCost.nextKey}`;
              if (upgCost.blocked) {
                canRun = false;
                statusNote = selIt.uniqueId ? "Unikat ma najwyższą rangę." : "Działa tylko dla Zwykłych i Rzadkich (maks. Epicki).";
              } else {
                preview = `Rzadkość: <strong>${rarPl[selIt.rarityKey] || selIt.rarity} → ${rarPl[upgCost.nextKey]}</strong> (podbija bazę i statystyki poboczne!).`;
                costsHtml = costChip("fire", upgCost.embers, embers, "#fb923c", "Żaru") + costChip("gold", upgCost.gold, gold, "#facc15", "Złota");
                if (embers < upgCost.embers || gold < upgCost.gold) canRun = false;
              }
            } else if (rec.id === "empower_item") {
              btnLabel = selIt.isEmpowered ? "Ma już Poświatę" : "✦ Nasyć Poświatą";
              if (selIt.uniqueId || selIt.isEmpowered || (selIt.rarityKey !== "rare" && selIt.rarityKey !== "epic")) {
                canRun = false;
                statusNote = selIt.isEmpowered ? "Ten przedmiot posiada już ✦ Poświatę!" : "Wymaga Rzadkiego lub Epickiego przedmiotu bez Poświaty.";
              } else {
                preview = `Dodaje <strong>✦ Poświatę</strong>, losuje Moc Przedmiotu i podnosi limit Hartowania <strong>+3 → +5</strong>!`;
                costsHtml = costChip("fire", empCost.embers, embers, "#fb923c", "Żaru")
                  + costChip("rune", empCost.essence, essence, "#38bdf8", "Esencji")
                  + costChip("gold", empCost.gold, gold, "#facc15", "Złota");
                if (embers < empCost.embers || essence < empCost.essence || gold < empCost.gold) canRun = false;
              }
            } else if (rec.id === "reroll_power") {
              btnLabel = rerollCost.blocked ? (rerollCost.reason === "maxed" ? "Zahartowany (2/2)" : "Wymaga Poświaty") : `Przekuj Moc (${rerollCost.used + 1}/${rerollCost.maxR})`;
              if (rerollCost.blocked) {
                canRun = false;
                statusNote = rerollCost.reason === "maxed"
                  ? "Osiągnięto limit 2/2 przekuć Mocy — przedmiot Zahartowany na Stałe!"
                  : "Dostępne tylko dla Przedmiotów z ✦ Poświatą.";
              } else {
                preview = `Przelosowuje Moc Reliktu na inną pasującą do slotu (pozostało <strong>${rerollCost.maxR - rerollCost.used}</strong> przekuć).`;
                costsHtml = costChip("fire", rerollCost.embers, embers, "#fb923c", "Żaru")
                  + costChip("rune", rerollCost.essence, essence, "#38bdf8", "Esencji")
                  + costChip("gold", rerollCost.gold, gold, "#facc15", "Złota");
                if (embers < rerollCost.embers || essence < rerollCost.essence || gold < rerollCost.gold) canRun = false;
              }
            } else if (rec.id === "salvage_item") {
              btnLabel = `🔥 Przetop (+${salvageYield} Żaru)`;
              if (selEqEntry.loc === "equipment") {
                canRun = false;
                statusNote = "Najpierw zdejmij przedmiot z bohatera do plecaka.";
              } else {
                preview = `Niszczy przedmiot z ${selEqEntry.locLabel === "Plecak" ? "plecaka" : "skrytki"} i odzyskuje <strong style="color:#fb923c">+${salvageYield} 🔥 Żaru Ignisa</strong>.`;
                costsHtml = `<span class="forge-cost-chip ok" style="--ccol:#fb923c">+${salvageYield} 🔥 Odzysku</span>`;
              }
            }

            return `
              <div class="forge-recipe-card ${unlocked ? "" : "is-locked"}">
                <div class="forge-recipe-top">
                  <div class="forge-recipe-title">
                    <strong>${rec.name}</strong>
                    ${unlocked
                      ? `<span class="forge-unlock-pill unlocked">✓ Odblokowane</span>`
                      : `<span class="forge-unlock-pill locked">🔒 Od Mapy ${rec.unlockTier}</span>`}
                  </div>
                  <p class="forge-recipe-desc">${statusNote || preview}</p>
                </div>
                <div class="forge-recipe-foot">
                  <div class="forge-cost-row">${unlocked ? costsHtml : `<span class="forge-lock-hint">Ukończ Mapę ${rec.unlockTier}, aby odblokować tę recepturę</span>`}</div>
                  <button type="button" class="forge-act-btn ${rec.id === "salvage_item" ? "danger" : ""}" data-forge-eq-act="${rec.id}" ${canRun ? "" : "disabled"}>${btnLabel}</button>
                </div>
              </div>
            `;
          }).join("");

          workbenchHtml = `
            <div class="forge-showcase ${flashClass}" style="--rcol:${selIt.color || "#fb923c"}">
              <div class="forge-showcase-head">
                <div class="forge-showcase-ico ${selIt.isEmpowered ? "is-empowered" : ""}"><img src="${selIt.icon}" alt="" /></div>
                <div class="forge-showcase-meta">
                  <div class="forge-showcase-kicker">
                    <span style="color:${selIt.color || "#cbd5e1"}">${selIt.uniqueId ? "UNIKAT" : selIt.rarity}</span>
                    <span>• iLvl ${selIt.itemLevel || 1}</span>
                    <span class="forge-loc-tag ${selEqEntry.loc}">${selEqEntry.locLabel}</span>
                    <span class="forge-tier-pill">🔨 Kuźnia +${curFT}/${maxFT}</span>
                    ${selIt.isEmpowered && !selIt.uniqueId ? `<span class="forge-emp-pill">✦ POŚWIATA (${selIt.powerRerolls || 0}/2 przekuć)</span>` : ""}
                  </div>
                  <h3 style="color:${selIt.color || "#f8fafc"}">${selIt.isEmpowered && !selIt.uniqueId ? "✦ " : ""}${selIt.name}</h3>
                  <div class="forge-stat-strip">${statPills.join("")}</div>
                  ${selIt.power ? `<div class="forge-power-line">✦ <strong>${selIt.power.name}:</strong> ${selIt.power.shortDesc || selIt.power.desc || ""}</div>` : ""}
                  ${selIt.trait ? `<div class="forge-trait-line">⚡ <strong>${selIt.trait.name}:</strong> ${selIt.trait.shortDesc || ""}</div>` : ""}
                </div>
              </div>
            </div>
            <div class="forge-recipes-grid">${recipesHtml}</div>
          `;
        }

        return `
          <div class="forge-layout">
            <aside class="forge-sidebar">
              <div class="forge-side-hdr">Wybierz Przedmiot (${eqItems.length})</div>
              <div class="forge-pick-list">${listHtml}</div>
            </aside>
            <section class="forge-workbench">${bulkBarHtml}${workbenchHtml}</section>
          </div>
        `;
      };

      const renderGemsTab = () => {
        const listHtml = allGems.length === 0
          ? `<div class="forge-empty">Brak klejnotów. Zdobywaj je z mobów, Bossów i Wyłomów!</div>`
          : allGems.map((g) => {
              const isSkill = g.kind === "skill";
              const def = isSkill ? SPELLS[g.gemId] : RUNES[g.gemId];
              if (!def) return "";
              const isSel = selGem && g.uid === selGem.uid;
              const eqTxt = g.equippedChain !== null && g.equippedChain !== undefined ? `Łańcuch #${g.equippedChain + 1}` : "Skrytka";
              return `
                <button type="button" class="forge-pick-card ${isSel ? "active" : ""} ${g.awakened ? "is-awakened" : ""}" data-forge-gem="${g.uid}" style="--rcol:${def.color || "#38bdf8"}">
                  <div class="forge-pick-ico"><img src="${def.icon}" alt="" /></div>
                  <div class="forge-pick-info">
                    <strong style="color:${def.color || "#e2e8f0"}">${g.awakened ? "✦ " : ""}${def.name} <span class="forge-gem-t">[T${g.tier || 1}]</span></strong>
                    <div class="forge-pick-tags">
                      <span class="forge-loc-tag ${g.equippedChain !== null && g.equippedChain !== undefined ? "equipment" : "backpack"}">${eqTxt}</span>
                      <span>${isSkill ? "Zaklęcie" : "Wsparcie"}</span>
                      ${(g.quality || 0) > 0 ? `<span class="forge-qual-pill ${g.awakened ? "awakened" : ""}">+${g.quality}%</span>` : ""}
                    </div>
                  </div>
                </button>
              `;
            }).join("");

        let workbenchHtml = `<div class="forge-empty-bench">Wybierz Klejnot z listy po lewej lub wykuj nowy w sekcji poniżej.</div>`;
        const targetedUnlocked = eng.isForgeRecipeUnlocked("gem_craft_targeted");
        const targetedCats = eng.getForgeTargetedGemCategories();
        const targetedSectionHtml = `
          <div class="forge-targeted-box ${targetedUnlocked ? "" : "is-locked"}">
            <div class="forge-recipe-title">
              <strong>🔮 Wykucie Ukierunkowanego Klejnotu [T1]</strong>
              ${targetedUnlocked
                ? `<span class="forge-unlock-pill unlocked">✓ Odblokowane</span>`
                : `<span class="forge-unlock-pill locked">🔒 Od Mapy 10</span>`}
            </div>
            <p class="forge-recipe-desc">Wykuwa nowy Klejnot [T1] z wybranej puli (preferuje jeszcze nieposiadane klejnoty!).</p>
            <div class="forge-targeted-grid">
              ${targetedCats.map((cat) => {
                const ok = targetedUnlocked && essence >= cat.essence && gold >= cat.gold;
                return `
                  <button type="button" class="forge-target-btn" data-forge-craft-cat="${cat.id}" style="--tcol:${cat.color}" ${ok ? "" : "disabled"}>
                    <strong>${cat.label}</strong>
                    <span>💎 ${cat.essence} • 🪙 ${cat.gold}</span>
                  </button>
                `;
              }).join("")}
            </div>
          </div>
        `;

        if (selGem) {
          const isSkill = selGem.kind === "skill";
          const def = isSkill ? SPELLS[selGem.gemId] : RUNES[selGem.gemId];
          const curQ = selGem.quality || 0;
          const qSteps = Math.floor(curQ / 5);
          const qBonusTxt = isSkill ? `+${qSteps * 3}% obrażeń zaklęcia` : `+${qSteps * 2.5}% siły efektu wsparcia`;
          const eqTxt = selGem.equippedChain !== null && selGem.equippedChain !== undefined ? `Osadzony w Łańcuchu #${selGem.equippedChain + 1}` : "Wolny w Skrytce";

          const qualCost = eng.getForgeGemQualityCost(selGem);
          const transCost = eng.getForgeTransmuteGemCost(selGem);
          const tierCost = eng.getForgeUpgradeGemTierCost(selGem);
          const awakeCost = eng.getForgeAwakenGemCost(selGem);
          const crushYield = eng.getForgeCrushGemYield(selGem);

          const gemRecList = (unlocks.gems || []).filter((r) => r.id !== "gem_craft_targeted");
          const gemCardsHtml = gemRecList.map((rec) => {
            let unlocked = rec.unlocked;
            let preview = rec.desc;
            let costsHtml = "";
            let btnLabel = "Wykonaj";
            let canRun = unlocked;
            let statusNote = "";

            if (rec.id === "gem_quality") {
              btnLabel = qualCost.maxed ? "Jakość +20% (MAKS)" : `Szlifuj → +${qualCost.nextQ}%`;
              preview = qualCost.maxed
                ? `Osiągnięto limit zwykłego szlifu (+20%). Przebudzenie do +25% odblokuje Korona Run (Mapa 14).`
                : `Jakość: <strong>+${curQ}% → +${qualCost.nextQ}%</strong> (${isSkill ? "+3% obrażeń" : "+2.5% mocy wsparcia"}).`;
              if (qualCost.maxed) canRun = false;
              else {
                costsHtml = costChip("rune", qualCost.essence, essence, "#38bdf8", "Esencji") + costChip("gold", qualCost.gold, gold, "#facc15", "Złota");
                if (essence < qualCost.essence || gold < qualCost.gold) canRun = false;
              }
            } else if (rec.id === "gem_transmute") {
              btnLabel = `Transmutuj [T${selGem.tier || 1}]`;
              preview = `Zamienia na inny losowy klejnot typu <strong>${isSkill ? "Zaklęcie" : "Wsparcie"}</strong>, zachowując Tier [T${selGem.tier || 1}] i Jakość +${curQ}%!`;
              costsHtml = costChip("rune", transCost.essence, essence, "#38bdf8", "Esencji") + costChip("gold", transCost.gold, gold, "#facc15", "Złota");
              if (essence < transCost.essence || gold < transCost.gold) canRun = false;
            } else if (rec.id === "gem_resonance") {
              if (tierCost.maxed) {
                btnLabel = `MAKS [T${MAX_GEM_TIER}]`;
                canRun = false;
                statusNote = `Ten klejnot osiągnął już maksymalny Tier [T${MAX_GEM_TIER}]!`;
              } else if (tierCost.requiresCrown) {
                unlocked = eng.isForgeRecipeUnlocked("gem_crown");
                canRun = unlocked;
                btnLabel = "Korona: T4 → T5";
                preview = `Finałowy awans <strong>[T4] → [T5]</strong> bez duplikatu (wymaga Korony Run — Mapa 14)!`;
                costsHtml = costChip("rune", tierCost.essence, essence, "#38bdf8", "Esencji")
                  + costChip("fire", tierCost.embers, embers, "#fb923c", "Żaru")
                  + costChip("gold", tierCost.gold, gold, "#facc15", "Złota");
                if (essence < tierCost.essence || embers < tierCost.embers || gold < tierCost.gold) canRun = false;
              } else {
                btnLabel = `Awansuj → [T${tierCost.nextT}]`;
                preview = `Podnosi Tier: <strong>[T${tierCost.curT}] → [T${tierCost.nextT}]</strong> bez potrzeby duplikatu!`;
                costsHtml = costChip("rune", tierCost.essence, essence, "#38bdf8", "Esencji") + costChip("gold", tierCost.gold, gold, "#facc15", "Złota");
                if (essence < tierCost.essence || gold < tierCost.gold) canRun = false;
              }
            } else if (rec.id === "gem_crown") {
              btnLabel = awakeCost.alreadyAwakened ? "✦ PRZEBUDZONY" : "✦ Przebudź (+25%)";
              if (awakeCost.alreadyAwakened) {
                canRun = false;
                statusNote = "Ten klejnot jest już ✦ PRZEBUDZONY (+25% Jakości)!";
              } else if (awakeCost.needsQuality20) {
                canRun = false;
                statusNote = `Najpierw wyszlifuj klejnot do +20% Jakości (obecnie +${curQ}%).`;
              } else {
                preview = `Przebudza klejnot do <strong>+25% Jakości</strong> i złotej korony (maks. 1 Przebudzony na łańcuch zaklęć!).`;
                costsHtml = costChip("rune", awakeCost.essence, essence, "#38bdf8", "Esencji") + costChip("gold", awakeCost.gold, gold, "#facc15", "Złota");
                if (essence < awakeCost.essence || gold < awakeCost.gold) canRun = false;
              }
            } else if (rec.id === "gem_crush") {
              btnLabel = `💎 Rozkrusz (+${crushYield} Esencji)`;
              if (selGem.equippedChain !== null && selGem.equippedChain !== undefined) {
                canRun = false;
                statusNote = "Najpierw wyjmij klejnot z łańcucha zaklęć.";
              } else {
                preview = `Rozkrusza klejnot ze skrytki na <strong style="color:#38bdf8">+${crushYield} 💎 Esencji Runicznej</strong>.`;
                costsHtml = `<span class="forge-cost-chip ok" style="--ccol:#38bdf8">+${crushYield} 💎 Odzysku</span>`;
              }
            }

            const lockTierLabel = (rec.id === "gem_resonance" && tierCost.requiresCrown) ? 14 : rec.unlockTier;
            return `
              <div class="forge-recipe-card ${unlocked ? "" : "is-locked"}">
                <div class="forge-recipe-top">
                  <div class="forge-recipe-title">
                    <strong>${rec.name}</strong>
                    ${unlocked
                      ? `<span class="forge-unlock-pill unlocked">✓ Odblokowane</span>`
                      : `<span class="forge-unlock-pill locked">🔒 Od Mapy ${lockTierLabel}</span>`}
                  </div>
                  <p class="forge-recipe-desc">${statusNote || preview}</p>
                </div>
                <div class="forge-recipe-foot">
                  <div class="forge-cost-row">${unlocked ? costsHtml : `<span class="forge-lock-hint">Ukończ Mapę ${lockTierLabel}, aby odblokować</span>`}</div>
                  <button type="button" class="forge-act-btn ${rec.id === "gem_crush" ? "danger" : ""}" data-forge-gem-act="${rec.id}" ${canRun ? "" : "disabled"}>${btnLabel}</button>
                </div>
              </div>
            `;
          }).join("");

          const qBarPct = clamp((curQ / 25) * 100, 0, 100);
          workbenchHtml = `
            <div class="forge-showcase ${flashClass} ${selGem.awakened ? "is-awakened" : ""}" style="--rcol:${def?.color || "#38bdf8"}">
              <div class="forge-showcase-head">
                <div class="forge-showcase-ico"><img src="${def?.icon || ""}" alt="" /></div>
                <div class="forge-showcase-meta">
                  <div class="forge-showcase-kicker">
                    <span style="color:${def?.color || "#38bdf8"}">${isSkill ? "Klejnot Zaklęcia" : "Klejnot Wsparcia"}</span>
                    <span class="forge-tier-pill">[T${selGem.tier || 1} / T${MAX_GEM_TIER}]</span>
                    <span class="forge-loc-tag ${selGem.equippedChain !== null && selGem.equippedChain !== undefined ? "equipment" : "backpack"}">${eqTxt}</span>
                    ${selGem.awakened ? `<span class="forge-emp-pill">✦ PRZEBUDZONY +25%</span>` : ""}
                  </div>
                  <h3 style="color:${def?.color || "#f8fafc"}">${selGem.awakened ? "✦ " : ""}${def?.name || selGem.gemId}</h3>
                  <div class="forge-qual-bar-wrap">
                    <div class="forge-qual-bar"><i style="width:${qBarPct}%"></i></div>
                    <span>Jakość: <strong>+${curQ}%</strong> (${qBonusTxt})</span>
                  </div>
                </div>
              </div>
            </div>
            <div class="forge-recipes-grid">${gemCardsHtml}</div>
            ${targetedSectionHtml}
          `;
        } else {
          workbenchHtml += targetedSectionHtml;
        }

        return `
          <div class="forge-layout">
            <aside class="forge-sidebar">
              <div class="forge-side-hdr">Twoje Klejnoty (${allGems.length})</div>
              <div class="forge-pick-list">${listHtml}</div>
            </aside>
            <section class="forge-workbench">${workbenchHtml}</section>
          </div>
        `;
      };

      box.innerHTML = `
        <div class="modal-head forge-modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("anvil", { size: 22, color: "#fb923c" })} Kuźnia Kowala Ignisa</h2>
            <span class="forge-progress-pill">Postęp Atlasu: Ukończona Mapa ${unlocks.clearedTier}</span>
          </div>
          <div class="forge-currency-bar">
            <span class="forge-cur-pill embers" title="Żar Ignisa — Kucie Ekwipunku">${this.ico("fire", { size: 14, color: "#fb923c" })} <strong>${embers}</strong> Żaru</span>
            <span class="forge-cur-pill essence" title="Esencja Runiczna — Szlif Klejnotów">${this.ico("rune", { size: 14, color: "#38bdf8" })} <strong>${essence}</strong> Esencji</span>
            <span class="forge-cur-pill gold" title="Złoto">${this.ico("gold", { size: 14, color: "#facc15" })} <strong>${gold}</strong></span>
          </div>
          <button type="button" class="modal-close" data-close="1">${this.ico("close", { size: 18 })}</button>
        </div>

        <div class="forge-tabs">
          <button type="button" class="forge-tab-btn ${tab === "equipment" ? "active" : ""}" data-forge-tab="equipment">
            ${this.ico("anvil", { size: 15, color: "#fb923c" })} Kowadło Ekwipunku <small>(🔥 Żar Ignisa)</small>
          </button>
          <button type="button" class="forge-tab-btn ${tab === "gems" ? "active" : ""}" data-forge-tab="gems">
            ${this.ico("rune", { size: 15, color: "#38bdf8" })} Ołtarz Klejnotów <small>(💎 Esencja Runiczna)</small>
          </button>
        </div>

        <div class="forge-body">
          ${tab === "equipment" ? renderEquipTab() : renderGemsTab()}
        </div>
      `;

      // Tab switch handlers
      box.querySelectorAll("[data-forge-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._forgeTab = btn.dataset.forgeTab;
          this.renderIgnisForgeModal(box);
        });
      });

      // Equipment item picker + PoE hover tooltips
      box.querySelectorAll("[data-forge-item]").forEach((btn) => {
        const itemId = btn.dataset.forgeItem;
        btn.addEventListener("click", () => {
          this._forgeSelectedItemId = itemId;
          this.renderIgnisForgeModal(box);
        });
        this.attachTooltipEvents(btn, () => {
          const ref = eng.findItemRef(itemId);
          return ref ? this.buildItemTooltipHtml(ref.item, { isEquipped: ref.location === "equipment" }) : "";
        });
      });

      // Gem picker + PoE hover tooltips
      box.querySelectorAll("[data-forge-gem]").forEach((btn) => {
        const gemUid = btn.dataset.forgeGem;
        btn.addEventListener("click", () => {
          this._forgeSelectedGemUid = gemUid;
          this.renderIgnisForgeModal(box);
        });
        this.attachTooltipEvents(btn, () => {
          const g = eng.getGemByUid(gemUid);
          return g ? this.buildGemTooltipHtml(g) : "";
        });
      });

      // Equipment Forge recipe actions
      box.querySelectorAll("[data-forge-eq-act]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.dataset.forgeEqAct;
          const id = this._forgeSelectedItemId;
          if (!id) return;
          let res = { ok: false, msg: "Nieznana akcja Kuźni." };
          if (act === "temper_item") res = eng.forgeTemperItem(id);
          else if (act === "reforge_affixes") res = eng.forgeReforgeItem(id);
          else if (act === "upgrade_rarity") res = eng.forgeUpgradeRarity(id);
          else if (act === "empower_item") res = eng.forgeEmpowerItem(id);
          else if (act === "reroll_power") res = eng.forgeRerollPower(id);
          else if (act === "salvage_item") res = eng.forgeSalvageItem(id);

          if (res.ok) {
            this._forgeCraftFlash = true;
            this.showToast(res.msg, "anvil", "#fb923c");
          } else {
            this.showToast(res.msg || "Nie można wykonać operacji.", "warning", "#fb7185");
          }
          this.updateHud();
          this.renderIgnisForgeModal(box);
        });
      });

      // Bulk Salvage (Equipment Tab — Backpack)
      box.querySelectorAll("[data-forge-action]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.dataset.forgeAction;
          let res = null;
          if (act === "salvage_bulk_common_rare") res = eng.forgeSalvageBulk("common_rare");
          else if (act === "salvage_bulk_all") res = eng.forgeSalvageBulk("all");
          if (!res) return;
          if (res.ok) {
            this._forgeCraftFlash = true;
            if (this._forgeSelectedItemId && !eng.findItemRef(this._forgeSelectedItemId)) {
              this._forgeSelectedItemId = null;
            }
            this.showToast(res.msg, "anvil", "#fb923c");
          } else {
            this.showToast(res.msg || "Brak pasujących przedmiotów w plecaku.", "warning", "#fb7185");
          }
          this.updateHud();
          this.renderIgnisForgeModal(box);
        });
      });

      // Gem Forge recipe actions
      box.querySelectorAll("[data-forge-gem-act]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.dataset.forgeGemAct;
          const uid = this._forgeSelectedGemUid;
          if (!uid) return;
          let res = { ok: false, msg: "Nieznana akcja Ołtarza Klejnotów." };
          if (act === "gem_quality") res = eng.forgeQualityGem(uid);
          else if (act === "gem_transmute") res = eng.forgeTransmuteGem(uid);
          else if (act === "gem_resonance") res = eng.forgeUpgradeGemTier(uid);
          else if (act === "gem_crown") res = eng.forgeAwakenGem(uid);
          else if (act === "gem_crush") res = eng.forgeCrushGem(uid);

          if (res.ok) {
            this._forgeCraftFlash = true;
            this.showToast(res.msg, "rune", "#38bdf8");
          } else {
            this.showToast(res.msg || "Nie można wykonać operacji.", "warning", "#fb7185");
          }
          this.updateHud();
          this.renderIgnisForgeModal(box);
        });
      });

      // Targeted Gem crafting
      box.querySelectorAll("[data-forge-craft-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const res = eng.forgeCraftTargetedGem(btn.dataset.forgeCraftCat);
          if (res.ok) {
            this._forgeSelectedGemUid = res.gemUid || this._forgeSelectedGemUid;
            this._forgeCraftFlash = true;
            this.showToast(res.msg, "rune", "#38bdf8");
          } else {
            this.showToast(res.msg || "Nie można wykuć klejnotu.", "warning", "#fb7185");
          }
          this.updateHud();
          this.renderIgnisForgeModal(box);
        });
      });
    }

    renderVendorModal(box) {
      const eng = this.engine;
      this.hideTooltip();
      const maxILvl = eng.getVendorMaxILvl ? eng.getVendorMaxILvl() : eng.getVendorReferenceLevel();
      const refLvl = eng.getVendorReferenceLevel();
      // v0.6.1 Safety Sync: guarantee vendor stock is always strictly matched to selected iLvl and has ZERO Legendaries!
      const staleStock = !Array.isArray(eng.vendorStock)
        || eng.vendorStock.length === 0
        || eng.vendorStock.some((o) => o.kind === "item" && o.item && (o.item.itemLevel !== refLvl || o.item.rarityKey === "legendary"));
      if (staleStock) {
        eng.refreshVendorStock(false);
      }
      const refreshCost = eng.getVendorRefreshCost();
      const gambleCost = eng.getVendorGambleCost();
      const stock = Array.isArray(eng.vendorStock) ? eng.vendorStock : [];
      const itemOffers = stock.map((o, idx) => ({ o, idx })).filter((x) => x.o.kind === "item");
      const gemOffers = stock.map((o, idx) => ({ o, idx })).filter((x) => x.o.kind !== "item");
      const gambleSlots = [
        { k: "weapon", label: "Broń" },
        { k: "shield", label: "Druga Ręka" },
        { k: "helmet", label: "Hełm" },
        { k: "armor", label: "Zbroja" },
        { k: "boots", label: "Buty" },
        { k: "amulet", label: "Amulet" },
        { k: "ring", label: "Pierścień" }
      ];

      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("trade", { size: 22, color: "#facc15" })} Zdzisław z Nadarzyna — Kupiec Relikwii</h2>
            <span class="vendor-lvl-badge">⭐ Towary: iLvl ${refLvl}</span>
            <div class="vendor-ilvl-stepper" title="Ustaw docelowy iLvl oferty Kupca i Hazardu (maks. Twój Poziom lub najwyższy ukończony mLvl)">
              <button type="button" class="vendor-step-btn" data-vendor-ilvl-step="-5" ${refLvl <= 1 ? "disabled" : ""}>-5</button>
              <span class="vendor-ilvl-readout">iLvl <strong>${refLvl}</strong> / Maks ${maxILvl}</span>
              <button type="button" class="vendor-step-btn" data-vendor-ilvl-step="5" ${refLvl >= maxILvl ? "disabled" : ""}>+5</button>
              <button type="button" class="vendor-step-btn is-max ${refLvl >= maxILvl ? "active" : ""}" data-vendor-ilvl-max="1" ${refLvl >= maxILvl ? "disabled" : ""}>MAX</button>
            </div>
            <span class="modal-gold-badge">${this.ico("gold", { size: 16 })} <span class="gold-txt">${eng.gold} Złota</span></span>
          </div>
          <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
        </div>

        <div class="vendor-toolbar">
          <p class="modal-desc">„10 przedmiotów na <strong>iLvl ${refLvl}</strong> (bez Legend, rzadkie Epiki i <strong style="color:#67e8f9">✦ Poświata</strong>) + <strong>${gemOffers.length === 1 ? "1 Klejnot</strong> (2 od iLvl 25)" : "2 Klejnoty</strong> (cenne Zaklęcie i Wsparcie)"}!”</p>
          <button type="button" class="btn-gold vendor-refresh-hot" id="vendor-refresh-btn" ${eng.gold < refreshCost ? "disabled" : ""} title="Szybkie odświeżenie klawiszem [R] — koszt rośnie do następnej mapy">
            <span>🔄 Odśwież Towar</span>
            <kbd class="vendor-keycap">R</kbd>
            <strong class="vendor-ref-cost">${refreshCost} 🪙</strong>
          </button>
        </div>

        <div class="vendor-grid-10">
          ${itemOffers.map(({ o, idx }) => {
            const it = o.item;
            const col = it.color || "#cbd5e1";
            const isEmp = Boolean(it.isEmpowered);
            const tooHigh = (it.reqLevel || 1) > (eng.level || 1);
            const iLvlVal = it.itemLevel || 1;
            return `
              <div class="vendor-card vendor-item-card ${o.sold ? "is-sold" : ""} ${isEmp ? "is-empowered" : ""}" data-vendor-tt="${idx}" style="--vcol:${col}">
                <div class="vendor-item-top">
                  <div class="vendor-ico-wrap ${isEmp ? "is-empowered" : ""}">
                    <img src="${it.icon}" alt="${it.name}" />
                    ${isEmp ? `<span class="vendor-emp-star" title="Przedmiot z Poświatą (specjalna Moc)">✦</span>` : ""}
                  </div>
                  <div class="vendor-item-meta">
                    <div class="vendor-lvl-row">
                      <span class="item-lvl-pill ilvl-chip ${this.getIlvlTierClass(iLvlVal)}">iLvl ${iLvlVal}</span>
                      <span class="item-lvl-pill ${tooHigh ? "req-fail" : ""}">Poz. ${it.reqLevel || 1}</span>
                    </div>
                    <strong class="vendor-item-name" style="color:${col}">${isEmp ? "✦ " : ""}${it.name}</strong>
                    <div class="vendor-sub">${this.formatItemStats(it)}</div>
                  </div>
                </div>
                ${isEmp && it.power ? `<div class="vendor-power-chip">✦ ${it.power.name}</div>` : isEmp && it.trait ? `<div class="vendor-power-chip">✦ ${it.trait.name}</div>` : ""}
                <button type="button" class="btn-gold vendor-buy-btn" data-vbuy="${idx}" ${o.sold || eng.gold < o.price ? "disabled" : ""}>
                  ${o.sold ? "WYKUPIONO" : `Kup • ${o.price} 🪙`}
                </button>
              </div>
            `;
          }).join("")}
        </div>

        ${gemOffers.length > 0 ? `
          <div class="vendor-gems-row">
            ${gemOffers.map(({ o, idx }) => {
              const isSkill = o.gemKind === "skill";
              const spDef = isSkill && o.gemId ? SPELLS[o.gemId] : null;
              const runeDef = !isSkill && o.gemId ? RUNES[o.gemId] : null;
              const accentCol = isSkill ? (spDef?.color || "#c084fc") : "#2dd4bf";
              const gemDesc = typeof o.desc === "function"
                ? o.desc(o.gemTier || 1)
                : (o.desc || (spDef ? (spDef.shortDesc || "") : runeDef ? (typeof runeDef.desc === "function" ? runeDef.desc(o.gemTier || 1) : (runeDef.shortDesc || "")) : ""));
              return `
                <div class="vendor-card vendor-gem-card ${o.sold ? "is-sold" : ""}" data-vendor-gem-tt="${idx}" style="--vcol:${accentCol}">
                  <div class="vendor-top">
                    <img src="${o.icon}" alt="" />
                    <div>
                      <span class="vendor-gem-kind-badge ${isSkill ? "is-skill" : "is-support"}">${isSkill ? "✦ Klejnot Zaklęcia" : "◆ Klejnot Wsparcia"}</span>
                      <div><strong style="color:${accentCol}">${o.name} [T${o.gemTier || 1}]</strong></div>
                      <div class="vendor-sub">${gemDesc}</div>
                    </div>
                  </div>
                  <button type="button" class="btn-gold vendor-buy-btn" data-vbuy="${idx}" ${o.sold || eng.gold < o.price ? "disabled" : ""}>
                    ${o.sold ? "WYKUPIONO" : `Kup • ${o.price} 🪙`}
                  </button>
                </div>
              `;
            }).join("")}
          </div>
        ` : ""}

        <div class="vendor-gamble-box">
          <div class="vendor-gamble-head">
            <div>
              <h3>🎲 Tajemnicza Paczka (Hazard • iLvl ${refLvl})</h3>
              <p class="modal-desc">Losowy przedmiot na wybrany slot (iLvl ${refLvl}, 0.60% na ★ Legendę + szansa na Epik i ✦ Poświatę!) — <strong>${gambleCost} Złota</strong>.</p>
            </div>
          </div>
          <div class="gamble-slots">
            ${(() => {
              const slotSprites = (ContentCatalog && ContentCatalog.V070_ASSETS && ContentCatalog.V070_ASSETS.ui && ContentCatalog.V070_ASSETS.ui.gamble_slots_sheet && ContentCatalog.V070_ASSETS.ui.gamble_slots_sheet.slotFallbacks) || {};
              return gambleSlots.map((s) => {
                const slotArt = slotSprites[s.k] || "img/icons/v2/swords/sword_1.png";
                const isRolling = this._gambleRollingSlot === s.k;
                return `
                  <button type="button" class="btn-gamble ${isRolling ? "is-rolling" : ""}" data-gamble-slot="${s.k}" ${eng.gold < gambleCost ? "disabled" : ""}>
                    <span class="gamble-ico-wrap"><img class="gamble-slot-ico" src="${slotArt}" alt="" /></span>
                    <span class="gamble-slot-meta">
                      <strong>${s.label}</strong>
                      <span class="gamble-price"><img src="img/icons/ui/coins.png" alt="" />${gambleCost}</span>
                    </span>
                  </button>
                `;
              }).join("");
            })()}
          </div>
          ${this._lastGambledItem ? (() => {
            const gIt = this._lastGambledItem;
            const gIlvl = gIt.itemLevel || 1;
            const inBag = eng.backpack.some((x) => x && x.id === gIt.id);
            return `
              <div class="gamble-result ${gIt.isEmpowered ? "is-empowered" : ""} rarity-${gIt.rarityKey || "common"}" data-gamble-result-tt="1" style="--vcol:${gIt.color};border-color:${gIt.color}">
                <img class="gamble-res-ico" src="${gIt.icon}" alt="${gIt.name}" />
                <div class="gamble-res-body">
                  <div class="gamble-res-top">
                    <span class="ilvl-chip ${this.getIlvlTierClass(gIlvl)}">i${gIlvl}</span>
                    <strong style="color:${gIt.color}">${gIt.isEmpowered ? "✦ " : ""}${gIt.name}</strong>
                    <small>(${gIt.rarity} • Wym. Poz. ${gIt.reqLevel || 1})</small>
                  </div>
                  <div class="gamble-res-stats">${this.formatItemStats(gIt)}</div>
                </div>
                ${inBag ? `
                  <div class="gamble-res-actions">
                    <button type="button" class="btn-primary btn-sm" id="gamble-equip-btn">Załóż</button>
                    <button type="button" class="btn-gold btn-sm" id="gamble-sell-btn">Sprzedaj</button>
                  </div>
                ` : ""}
              </div>
            `;
          })() : ""}
        </div>
      `;

      box.querySelectorAll("[data-vendor-tt]").forEach((card) => {
        this.attachTooltipEvents(card, () => {
          const offer = stock[Number(card.dataset.vendorTt)];
          return offer && offer.item ? this.buildItemTooltipHtml(offer.item, { isEquipped: false }) : "";
        });
      });

      const resCard = box.querySelector("[data-gamble-result-tt]");
      if (resCard && this._lastGambledItem) {
        const gIt = this._lastGambledItem;
        this.attachTooltipEvents(resCard, () => this.buildItemTooltipHtml(gIt, { isEquipped: false }));
      }
      box.querySelector("#gamble-equip-btn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!this._lastGambledItem) return;
        this.hideTooltip();
        const gIt = this._lastGambledItem;
        if (eng.equipItemById(gIt.id)) {
          this.showToast(`Założono: ${gIt.name}`, "shield", gIt.color);
          this._lastGambledItem = null;
        } else {
          this.showToast(eng.lastEquipError || "Nie można założyć przedmiotu!", "warning", "#fb7185");
        }
        this.renderVendorModal(box);
        this.updateHud();
      });
      box.querySelector("#gamble-sell-btn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!this._lastGambledItem) return;
        this.hideTooltip();
        const gIt = this._lastGambledItem;
        if (eng.sellItemById(gIt.id)) {
          this.showToast(`Sprzedano: ${gIt.name} (+${getItemSellValue(gIt)} Złota)`, "gold", "#facc15");
          this._lastGambledItem = null;
        }
        this.renderVendorModal(box);
        this.updateHud();
      });

      box.querySelectorAll("[data-vendor-gem-tt]").forEach((card) => {
        this.attachTooltipEvents(card, () => {
          const offer = stock[Number(card.dataset.vendorGemTt)];
          if (!offer || !offer.gemId) return "";
          return this.buildGemTooltipHtml({
            uid: `vendor_preview_${offer.gemId}`,
            kind: offer.gemKind || "effect",
            gemId: offer.gemId,
            tier: offer.gemTier || 1,
            equippedChain: null,
            _isVendorPreview: true
          });
        });
      });

      box.querySelectorAll("[data-vbuy]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const res = eng.buyVendorOffer(Number(btn.dataset.vbuy));
          if (res.ok) this.showToast("Zakupiono towar od Zdzisława!", "gold", "#facc15");
          this.renderVendorModal(box);
        });
      });
      box.querySelector("#vendor-refresh-btn")?.addEventListener("click", () => {
        const res = eng.refreshVendorStock(true);
        if (res.ok) this.showToast(`Zdzisław wyłożył 10 nowych przedmiotów (-${res.cost} Złota)!`, "dice", "#facc15");
        else this.showToast(res.msg || "Za mało Złota!", "warning", "#fb7185");
        this.renderVendorModal(box);
      });
      box.querySelectorAll("[data-vendor-ilvl-step]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const step = Number(btn.dataset.vendorIlvlStep) || 0;
          eng.setVendorTargetILvl(refLvl + step);
          this.renderVendorModal(box);
          this.updateHud();
        });
      });
      box.querySelector("[data-vendor-ilvl-max]")?.addEventListener("click", () => {
        eng.setVendorTargetILvl(null);
        this.renderVendorModal(box);
        this.updateHud();
      });
      box.querySelectorAll("[data-gamble-slot]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const slotKey = btn.dataset.gambleSlot;
          const res = eng.gambleVendorSlot(slotKey);
          if (res.ok) {
            this._lastGambledItem = res.item;
            this._gambleRollingSlot = slotKey;
            clearTimeout(this._gambleRollTimer);
            this._gambleRollTimer = setTimeout(() => { this._gambleRollingSlot = null; }, 420);
            this.showToast(`Hazard: ${res.item.isEmpowered ? "✦ " : ""}${res.item.name}!`, "sparkle", res.item.color);
          } else {
            this.showToast(res.msg || "Za mało Złota!", "warning", "#fb7185");
          }
          this.renderVendorModal(box);
        });
      });
    }

    renderContractsModal(box) {
      const eng = this.engine;
      const catalog = (ContentCatalog && Array.isArray(ContentCatalog.BOUNTY_CONTRACTS)) ? ContentCatalog.BOUNTY_CONTRACTS : [];
      const trophyOrder = {
        SkeletonKing: 0,
        MagmaColossus: 1,
        ShadowGargoyle: 2,
        Ignis: 3,
        UfoLichwaly: 4
      };

      const renderRewardPills = (rw) => {
        if (!rw) return `<span class="bounty-rw-pill rw-gold">🎁 Nagroda</span>`;
        const pills = [];
        if (rw.gold > 0) {
          pills.push(`<span class="bounty-rw-pill rw-gold"><img src="img/icons/ui/coins.png" alt="" /> +${rw.gold} Złota</span>`);
        }
        if (rw.embers > 0) {
          pills.push(`<span class="bounty-rw-pill rw-ember">🔥 +${rw.embers} Żaru</span>`);
        }
        if (rw.essence > 0) {
          pills.push(`<span class="bounty-rw-pill rw-essence">💎 +${rw.essence} Esencji</span>`);
        }
        if (rw.gemCount > 0) {
          pills.push(`<span class="bounty-rw-pill rw-gem"><img src="img/icons/gems/prototype/trigger.png" alt="" /> +${rw.gemCount} Klejnot [T${rw.gemTier || 1}]</span>`);
        }
        if (rw.itemMinRarity) {
          const rarLabel = rw.itemMinRarity === "epic" ? "Epicki Relikt" : "Rzadki Relikt";
          const iLvlTag = rw.itemLevel ? ` (iLvl ${rw.itemLevel})` : "";
          pills.push(`<span class="bounty-rw-pill ${rw.empowered ? "rw-empowered" : "rw-item"}">${rw.empowered ? "✦ Nasycony " : "⚔️ "}${rarLabel}${iLvlTag}</span>`);
        }
        return pills.join("");
      };

      box.innerHTML = `
        <div class="bounty-board-shell">
          <div class="modal-head">
            <div class="modal-head-title">
              <h2>${this.ico("trophy", { size: 22, color: "#facc15" })} Dębowa Tablica Kontraktów & Trofea</h2>
              <span class="modal-gold-badge">${this.ico("gold", { size: 16 })} <span class="gold-txt">${eng.gold} Złota</span></span>
            </div>
            <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
          </div>

          <h3 class="section-title">${this.ico("scroll", { size: 16, color: "#facc15" })} Aktywne Listy Gończe (3)</h3>
          <div class="contracts-grid">
            ${(eng.activeContracts || []).map((c) => {
              const def = catalog.find((d) => d.id === c.id);
              if (!def) return "";
              const cTarget = Math.max(1, c.target || def.target || 1);
              const cRw = c.reward || def.reward;
              const pct = clamp((c.progress / cTarget) * 100, 0, 100);
              const artSrc = def.artIcon || "img/icons/ui/attack_sword.png";
              const badgeTxt = def.badge || "ZLECENIE";
              const minMLvlBadge = (c.minMLvl || 0) > 0
                ? `<span class="contract-min-mlvl" title="Postęp liczy się na mapach o poziomie co najmniej mLvl ${c.minMLvl}">Min. mLvl ${c.minMLvl}</span>`
                : "";
              const descHtml = cTarget !== def.target
                ? `${def.desc} <strong>(Cel: ${cTarget})</strong>`
                : (def.richDesc || def.desc);
              return `
                <div class="contract-card parchment-scroll ${c.completed ? "is-done" : ""}" style="--ccol:${def.color}">
                  <div class="contract-pin" aria-hidden="true"></div>
                  <div class="contract-head-v06">
                    <div class="contract-crest" style="--ccol:${def.color}">
                      <img src="${artSrc}" alt="${def.name}" />
                    </div>
                    <div class="contract-title-wrap">
                      <span class="contract-badge">${badgeTxt}${minMLvlBadge}</span>
                      <strong>${def.name}</strong>
                    </div>
                    <span class="contract-prog ${c.completed ? "done" : ""}">${c.progress} / ${cTarget}</span>
                  </div>
                  <p class="contract-rich-desc">${descHtml}</p>
                  <div class="contract-bar">
                    <div class="contract-bar-fill" style="width:${pct.toFixed(1)}%"></div>
                  </div>
                  <div class="contract-rw-strip">
                    ${renderRewardPills(cRw)}
                  </div>
                  <div class="contract-foot">
                    ${c.completed
                      ? `<button type="button" class="btn-primary btn-sm contract-claim-btn" data-claim-contract="${c.id}">✨ Odbierz Nagrodę!</button>`
                      : `<span class="contract-status-pill">${Math.round(pct)}% ukończono</span>`}
                  </div>
                </div>
              `;
            }).join("")}
          </div>

          <h3 class="section-title" style="margin-top:18px">${this.ico("crown", { size: 16, color: "#facc15" })} Ściana Trofeów 5 Bossów</h3>
          <div class="trophy-wall">
            ${BIOMES.map((b, idx) => {
              const kills = eng.bossTrophies?.[b.boss.id] || 0;
              const sliceIdx = trophyOrder[b.boss.id] !== undefined ? trophyOrder[b.boss.id] : (idx % 5);
              const bgPosPct = (sliceIdx / 4) * 100;
              return `
                <div class="trophy-hook ${kills > 0 ? "unlocked" : "locked"}" style="--tcol:${b.boss.color}">
                  <div class="trophy-medallion">
                    <div class="trophy-sprite" style="background-position:${bgPosPct}% 50%" aria-hidden="true"></div>
                    <span class="trophy-count-pill">${kills > 0 ? `${kills}×` : "🔒"}</span>
                  </div>
                  <strong>${b.boss.name}</strong>
                  <span class="trophy-biome-sub">${b.name}</span>
                  <small>${kills > 0 ? "Trofeum zdobyte" : "Niepokonany"}</small>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;

      box.querySelectorAll("[data-claim-contract]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const res = eng.claimContract(btn.dataset.claimContract);
          if (res.ok) {
            const rw = res.reward || res.def?.reward || {};
            const summary = rw.embers
              ? `+${rw.gold || 0} 🪙 • +${rw.embers} 🔥 • +${rw.essence || 0} 💎`
              : (rw.label || "Nagroda");
            this.showToast(`Odebrano nagrodę: ${summary}!`, "trophy", "#a3e635");
          }
          this.renderContractsModal(box);
        });
      });
    }

    renderWeaponRackModal(box) {
      const eng = this.engine;
      const curClass = eng.getHeroStats().weaponClass || "sword";
      const weaponIcons = {
        sword: "img/icons/v2/swords/sword_1.png",
        staff: "img/icons/v2/staves/staff_1.png",
        bow: "img/icons/v2/bows/bow_1.png",
        daggers: "img/icons/v2/daggers/dagger_1.png",
        warhammer: "img/icons/v2/warhammers/hammer_1.png"
      };
      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("sword", { size: 22, color: "#c084fc" })} Stojak z Broniami Zakonu</h2>
          </div>
          <button type="button" class="modal-close" data-close="1">${this.ico("close", { size: 18 })}</button>
        </div>
        <p class="modal-desc">Każda klasa broni ma własną pasywkę i zestaw Kart Przełomowych na awans. Wybranie nowej przygody na stojaku uruchamia <strong>czysty start od Poziomu 1</strong> (zeruje zapis, mapy i skrytkę).</p>
        <div class="weapon-rack-grid">
          ${WEAPON_CLASS_IDS.map((cls) => {
            const wc = getWeaponClassDef(cls);
            const active = cls === curClass;
            const iconSrc = wc.icon || weaponIcons[cls] || "img/icons/v2/swords/sword_1.png";
            return `
              <div class="weapon-rack-card ${active ? "active" : ""}">
                <div class="wr-head">
                  <img src="${iconSrc}" alt="${wc.name}" />
                  <div>
                    <strong>${wc.name}</strong>
                    ${active ? `<span class="wr-active-tag">AKTYWNA</span>` : ""}
                  </div>
                </div>
                <p class="wr-passive">${wc.classPassive?.desc || wc.desc || ""}</p>
                <button type="button" class="btn-secondary btn-sm" data-rack-start="${cls}">Rozpocznij Nową Przygodę tą Bronią</button>
              </div>
            `;
          }).join("")}
        </div>
      `;
      box.querySelectorAll("[data-rack-start]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.closeModals();
          eng.selectStarterWeapon(btn.dataset.rackStart);
        });
      });
    }

    _updateNavBadge(btnSelector, countOrBool) {
      const btn = document.querySelector(btnSelector);
      if (!btn) return;
      let badge = btn.querySelector(".nav-badge");
      const show = typeof countOrBool === "number" ? countOrBool > 0 : Boolean(countOrBool);
      if (!show) {
        if (badge) badge.remove();
        return;
      }
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "nav-badge";
        btn.appendChild(badge);
      }
      badge.textContent = typeof countOrBool === "number" ? String(countOrBool) : "!";
    }

    updateHud() {
      const eng = this.engine;
      const isHideout = eng.state === "hideout";
      document.body?.classList.toggle("is-hideout", isHideout);
      const biome = eng.getBiome();
      const plan = WAVE_PLAN[eng.waveIdx] || WAVE_PLAN[WAVE_PLAN.length - 1];
      const pct = eng.getMapProgressPercent();

      const setHtml = (sel, html) => {
        const el = document.querySelector(sel);
        if (el && el.dataset.lastHtml !== html) {
          el.innerHTML = html;
          el.dataset.lastHtml = html;
        }
      };
      const setTxt = (sel, txt) => {
        const el = document.querySelector(sel);
        if (el && el.textContent !== txt) el.textContent = txt;
      };

      const diff = eng.getDifficulty();
      const diffBadge = diff && diff.id !== "normal"
        ? ` <span class="hud-diff-tag diff-${diff.id}" style="--dcol:${diff.color}">${diff.name}</span>`
        : "";
      if (isHideout) {
        setHtml("#hud-biome", `${this.ico("home", { size: 14, color: "#fef08a" })}<span>Kryjówka • Przygotowanie</span>${diffBadge}`);
      } else {
        const mLvl = eng.getMapMonsterLevel(eng.tier, eng.difficulty);
        setHtml("#hud-biome", `${this.ico("crown", { size: 14, color: "#fef08a" })}<span>Mapa ${eng.tier} (mLvl ${mLvl}) • ${biome.name}</span>${diffBadge}`);
      }

      const affixBox = document.querySelector("#hud-active-affixes");
      if (affixBox) {
        const mods = (!isHideout && Array.isArray(eng.mapMods)) ? eng.mapMods : [];
        const sig = mods.map((m) => m.id).join("|");
        if (this._lastHudAffixSig !== sig) {
          this._lastHudAffixSig = sig;
          if (mods.length === 0) {
            affixBox.innerHTML = "";
            affixBox.classList.add("is-empty");
          } else {
            affixBox.classList.remove("is-empty");
            const socketImg = (ContentCatalog?.V070_ASSETS?.ui?.map_mods_emblems_sheet?.fallbackSrc) || "img/ui/v3/hud_hex_socket.png";
            affixBox.innerHTML = mods.map((m) => `
              <span class="hud-affix-chip theme-${m.visualTheme || m.category || "environment"}" style="--mcol:${m.color || "#94a3b8"}" title="${m.name}: ${m.desc || ""}">
                <span class="hud-affix-emblem" aria-hidden="true"><img src="${socketImg}" alt="" /><span class="hud-affix-emblem-ico">${this.ico(m.svgIcon || "warning", { size: 13, color: m.color })}</span></span>
                <span class="hud-affix-txt">${m.name}</span>
              </span>
            `).join("");
          }
        }
      }

      const portalsHtml = [0, 1, 2].map((i) =>
        this.ico("portal", {
          size: 15,
          color: i < eng.portals ? "#67e8f9" : "#475569",
          className: i < eng.portals ? "" : "portal-dot-spent"
        })
      ).join("");
      setHtml("#hud-portals", portalsHtml);

      setHtml("#hud-timer", `${this.ico("clock", { size: 14, color: "#cbd5e1" })}<span>${formatTime(eng.mapTime)}</span>`);
      const spSuffix = (eng.skillPoints || 0) > 0 ? ` <small class="hud-sp-tag">+${eng.skillPoints}🌳</small>` : "";
      setHtml("#hud-level", `${this.ico("xp", { size: 14, color: "#e879f9" })}<span>Poz. ${eng.level}/${MAX_PLAYER_LEVEL}</span>${spSuffix}`);
      setHtml("#hud-gold", `${this.ico("gold", { size: 14, color: "#facc15" })}<span>${eng.gold}</span>`);
      setHtml("#hud-embers", `${this.ico("fire", { size: 14, color: "#fb923c" })}<span>${eng.ignisEmbers || 0}</span>`);
      setHtml("#hud-essence", `${this.ico("rune", { size: 14, color: "#38bdf8" })}<span>${eng.runeEssence || 0}</span>`);

      // Gold / Embers / Essence tactile pulse
      if (eng.gold !== this._lastGold) {
        const goldEl = document.querySelector("#hud-gold");
        this.pulseEl(goldEl, eng.gold > this._lastGold ? "gold-gain" : "gold-spend", 340);
        this._lastGold = eng.gold;
      }
      if ((eng.ignisEmbers || 0) !== this._lastEmbers) {
        const embEl = document.querySelector("#hud-embers");
        if (this._lastEmbers !== undefined) {
          this.pulseEl(embEl, (eng.ignisEmbers || 0) > this._lastEmbers ? "gold-gain" : "gold-spend", 340);
        }
        this._lastEmbers = eng.ignisEmbers || 0;
      }
      if ((eng.runeEssence || 0) !== this._lastEssence) {
        const essEl = document.querySelector("#hud-essence");
        if (this._lastEssence !== undefined) {
          this.pulseEl(essEl, (eng.runeEssence || 0) > this._lastEssence ? "gold-gain" : "gold-spend", 340);
        }
        this._lastEssence = eng.runeEssence || 0;
      }

      const displayDps = eng.getCurrentDps();
      setHtml("#hud-dps", `${this.ico("sword", { size: 14, color: "#fb923c" })}<span>DPS: ${displayDps}</span>`);
      setHtml("#hud-kills", `${this.ico("skull", { size: 14, color: "#e2e8f0" })}<span>${eng.mapKills}</span>`);
      setTxt("#hud-version", GAME_VERSION);
      if (isHideout) {
        const pCfg = eng.activeMapConfig;
        const pBiome = BIOMES[(pCfg.tier - 1) % BIOMES.length];
        setTxt("#hud-wave-label", pCfg.portalOpen
          ? `Portal Aktywny: P${pCfg.tier} ${pBiome.name} — wejdź w środek!`
          : `Kryjówka • Podejdź do stanowiska lub otwórz Portal [M]`);
      } else if (eng.arenaClearPhase === "cleanup") {
        const rem = (eng.enemies || []).filter((e) => e && e.hp > 0).length;
        setTxt("#hud-wave-label", `⚔️ Wybij pozostałych wrogów: ${rem}`);
      } else if (eng.arenaClearPhase === "portal_ready") {
        setTxt("#hud-wave-label", "✦ Portal Wyjścia otwarty u góry areny! Zbierz łupy i wejdź w Portal.");
      } else {
        setTxt("#hud-wave-label", `${plan.title} (${pct}%) • Wrogów: ${eng.enemies.length}`);
      }

      // Sync v0.5.0 Hideout Quick-Action Dock states & badges
      if (isHideout) {
        const dock = document.querySelector("#hideout-dock");
        if (dock) {
          const claimable = eng.getClaimableContractsCount ? eng.getClaimableContractsCount() : 0;
          this._updateNavBadge("#hd-btn-contracts", claimable);
          dock.querySelectorAll("[data-hd-modal]").forEach((btn) => {
            btn.classList.toggle("is-open", this.openModal === btn.dataset.hdModal);
          });
          const curDummyMode = eng.hideoutDummy?.mode || "normal";
          dock.querySelectorAll("[data-dummy-mode]").forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.dummyMode === curDummyMode);
          });
        }
      }

      const speedBtn = document.querySelector("#btn-gamespeed");
      if (speedBtn) {
        speedBtn.classList.toggle("speed-fast", eng.speed > 1);
        setHtml("#btn-gamespeed", `${eng.speed > 1 ? this.ico("fast_forward", { size: 14, color: "#fef08a" }) : ""}<span>${eng.speed}x</span>`);
      }

      const pauseBtn = document.querySelector("#btn-pause");
      if (pauseBtn) {
        const isPaused = eng.state === "paused";
        pauseBtn.classList.toggle("is-paused", isPaused);
        setHtml("#btn-pause", this.ico(isPaused ? "play" : "pause", { size: 15, color: isPaused ? "#4ade80" : "#e2e8f0" }));
      }

      // Highlight open modal button + badges
      document.querySelector("#btn-gear")?.classList.toggle("is-open", this.openModal === "gear");
      document.querySelector("#btn-spells")?.classList.toggle("is-open", this.openModal === "spells");
      document.querySelector("#btn-maps")?.classList.toggle("is-open", this.openModal === "maps");
      this._updateNavBadge("#btn-gear", this._newGearCount);
      this._updateNavBadge("#btn-spells", this._newSpellNotif);

      const prog = document.querySelector("#hud-progress-fill");
      if (prog) prog.style.width = `${pct}%`;

      // Vitals + Animated Damage Trail + Low-HP Danger Vignette
      const hpPct = clamp((eng.hero.hp / Math.max(1, eng.hero.maxHp)) * 100, 0, 100);
      const barPct = clamp((eng.hero.barrier / Math.max(1, eng.hero.maxHp)) * 100, 0, 100);
      const mpPct = clamp((eng.hero.mana / Math.max(1, eng.hero.maxMana)) * 100, 0, 100);
      const isMaxLvl = eng.level >= MAX_PLAYER_LEVEL;
      const xpPct = isMaxLvl ? 100 : clamp((eng.xp / Math.max(1, eng.xpToNext)) * 100, 0, 100);

      const setW = (sel, p) => { const el = document.querySelector(sel); if (el) el.style.width = `${p}%`; };
      const setH = (sel, p) => { const el = document.querySelector(sel); if (el) el.style.height = `${p}%`; };
      // v0.5.5 Sculpted Blood & Mana Orbs fill vertically; XP Ribbon fills horizontally!
      setH("#bar-hp", hpPct);
      setH("#bar-hp-trail", hpPct);
      setH("#bar-shield", barPct);
      setH("#bar-mana", mpPct);
      setW("#bar-xp", xpPct);

      const lowHp = hpPct < 32 && eng.hero.hp > 0;
      document.querySelector("#vital-hp-wrap")?.classList.toggle("is-low-hp", lowHp);
      document.querySelector("#danger-vignette")?.classList.toggle("is-low-hp", lowHp);

      const shieldHtml = eng.hero.barrier > 0
        ? `<span class="orb-shield-sub">+${Math.round(eng.hero.barrier)} ${this.ico("barrier", { size: 10, color: "#93c5fd" })}</span>`
        : "";
      setHtml("#txt-hp", `<span class="orb-val-main">${Math.round(eng.hero.hp)}/${eng.hero.maxHp}</span>${shieldHtml}`);
      setHtml("#txt-mana", `<span class="orb-val-main">${Math.round(eng.hero.mana)}/${eng.hero.maxMana}</span>`);
      setHtml("#txt-xp", isMaxLvl
        ? `${this.ico("xp", { size: 13, color: "#facc15" })}<span>MAKS. POZIOM ${MAX_PLAYER_LEVEL}</span>`
        : `${this.ico("xp", { size: 13, color: "#f0abfc" })}<span>XP ${eng.xp} / ${eng.xpToNext}</span>`);

      // Active Levers + Readiness Shimmer & Active Buff Glow
      const gReady = eng.hero.guardCd <= 0;
      const gBtn = document.querySelector("#btn-guard");
      if (gBtn) {
        gBtn.classList.toggle("ready", gReady);
        gBtn.classList.toggle("is-active", eng.hero.guardActive > 0 || eng.hero.counterBuff > 0);
        if (gReady && !this._prevGuardReady) this.pulseEl(gBtn, "just-ready", 680);
      }
      this._prevGuardReady = gReady;
      const parryActive = eng.hero.guardActive > 0 && (eng.hero.guardElapsed || 0) <= (eng.hero.guardParryWindow || 0.26);
      const counterPctTxt = Math.round((eng.hero.counterDmgBonus || 0.35) * 100);
      setTxt("#cd-guard", eng.hero.guardActive > 0 ? (parryActive ? "PARADA!" : "BLOK!") : eng.hero.counterBuff > 0 ? `+${counterPctTxt}% (${eng.hero.counterBuff.toFixed(1)}s)` : gReady ? "GOTOWE" : `${eng.hero.guardCd.toFixed(1)}s`);

      const formatFlaskText = (val, cd, activeSec = 0) => {
        const v = clamp(Number(val) || 0, 0, 100);
        const charges = Math.floor(v / 50);
        const nextPct = Math.floor((v % 50) * 2);
        if (activeSec > 0) return `AKTYWNE ${activeSec.toFixed(1)}s (${charges}/2)`;
        if (cd > 0) return `CD ${cd.toFixed(1)}s (${charges}/2)`;
        if (charges >= 1) return `Ładunki: ${charges}/2`;
        return `0/2 (${nextPct}%)`;
      };

      const lVal = clamp(Number(eng.hero.lifeFlask) || 0, 0, 100);
      const lCharges = Math.floor(lVal / 50);
      const lCd = eng.hero.lifeFlaskCd || 0;
      const lReady = lCharges >= 1 && lCd <= 0;
      const lBtn = document.querySelector("#btn-life");
      setW("#fill-life", lVal);
      setTxt("#cd-life", formatFlaskText(lVal, lCd, 0));
      if (lBtn) {
        lBtn.classList.toggle("ready", lReady);
        lBtn.classList.toggle("charges-0", lCharges === 0);
        lBtn.classList.toggle("charges-1", lCharges === 1);
        lBtn.classList.toggle("charges-2", lCharges >= 2);
        if (lReady && !this._prevLifeReady) this.pulseEl(lBtn, "just-ready", 680);
      }
      this._prevLifeReady = lReady;

      const sVal = clamp(Number(eng.hero.speedFlask) || 0, 0, 100);
      const sCharges = Math.floor(sVal / 50);
      const sCd = eng.hero.speedFlaskCd || 0;
      const sReady = sCharges >= 1 && sCd <= 0;
      const sBtn = document.querySelector("#btn-speed");
      setW("#fill-speed", sVal);
      setTxt("#cd-speed", formatFlaskText(sVal, sCd, eng.hero.speedBuff || 0));
      if (sBtn) {
        sBtn.classList.toggle("ready", sReady);
        sBtn.classList.toggle("is-active", eng.hero.speedBuff > 0);
        sBtn.classList.toggle("charges-0", sCharges === 0);
        sBtn.classList.toggle("charges-1", sCharges === 1);
        sBtn.classList.toggle("charges-2", sCharges >= 2);
        if (sReady && !this._prevSpeedReady) this.pulseEl(sBtn, "just-ready", 680);
      }
      this._prevSpeedReady = sReady;

      // Spell slots bar — All 4 PoE Spell Chains with live Cooldown Overlay & Support Dots!
      const slotsEl = document.querySelector("#hud-spell-slots");
      if (slotsEl) {
        const html = eng.spellSlots.map((slot, idx) => {
          if (!slot.unlocked) {
            return `
              <button type="button" class="hud-spell locked" title="Łańcuch #${idx + 1} — odblokujesz na Poziomie ${slot.unlockLevel} (kliknij [L])">
                ${this.ico("lock", { size: 15, color: "#94a3b8" })}
                <span>Poz. ${slot.unlockLevel}</span>
              </button>
            `;
          }
          const sp = slot.spellId ? SPELLS[slot.spellId] : null;
          if (!sp) {
            return `
              <button type="button" class="hud-spell empty" title="Puste gniazdo zaklęcia #${idx + 1} — kliknij, aby wstawić Klejnot Zaklęcia [L]">
                <span class="hud-spell-empty-ico">${this.ico("spells", { size: 16, color: "#64748b" })}</span>
                <span>Puste [L]</span>
              </button>
            `;
          }
          const maxCd = Math.max(0.1, slot.maxCd || sp.baseCd || 3);
          const cd = Math.max(0, slot.cd || 0);
          const cdPct = clamp((cd / maxCd) * 100, 0, 100);
          const isReady = cd <= 0.05;
          const procced = (eng.time - slot.lastProcAt) < 0.35;
          const supUids = Array.isArray(slot.supportUids) ? slot.supportUids : [slot.triggerUid, slot.deliveryUid, slot.effectUid];
          const dotsHtml = [0, 1, 2].map((k) => {
            const g = supUids[k] ? eng.getGemByUid(supUids[k]) : null;
            if (!g) return `<i class="sdot"></i>`;
            const cls = g.kind === "trigger" ? "sdot-gold" : g.kind === "delivery" ? "sdot-cyan" : "sdot-em";
            return `<i class="sdot ${cls} lit"></i>`;
          }).join("");

          return `
            <button
              type="button"
              class="hud-spell has-skill ${isReady ? "is-ready" : "on-cd"} ${procced ? "procced" : ""}"
              style="--sp-col:${sp.color};--cd-pct:${cdPct.toFixed(1)}%"
              title="${sp.name} — kliknij, aby otworzyć Łańcuchy Zaklęć [L]"
            >
              <div class="hud-spell-ico-wrap">
                <img src="${sp.icon}" alt="${sp.name}" />
                <div class="hud-spell-cd-veil"></div>
              </div>
              <div class="hud-spell-dots" aria-hidden="true">${dotsHtml}</div>
              <span class="hud-spell-status">${isReady ? "GOTOWE!" : `${cd.toFixed(1)}s`}</span>
            </button>
          `;
        }).join("");
        if (slotsEl.dataset.lastHtml !== html) {
          slotsEl.innerHTML = html;
          slotsEl.dataset.lastHtml = html;
        }
      }
    }

    startLoop() {
      const tick = (ts) => {
        if (!this.lastTs) this.lastTs = ts;
        const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
        this.lastTs = ts;

        try {
          this.engine.step(dt);
          this.renderer.render();
        } catch (err) {
          console.error("HordeApp tick error:", err);
        }

        this._hudT = (this._hudT || 0) + dt;
        if (this._hudT >= 0.1) {
          this._hudT = 0;
          this.updateHud();
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const boot = () => {
      if (document.querySelector("#game-canvas") && !window.hordeApp) {
        window.hordeApp = new HordeApp();
      }
    };
    if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", boot);
    else boot();
  }

  return {
    GAME_VERSION, MAX_PLAYER_LEVEL, MAX_GEM_TIER, SELL_PRICE_RATIO, GLOBAL_REACTION_ICD, SPELL_UNLOCK_LEVELS, SKILL_TIER_PERKS,
    CANVAS_W, CANVAS_H, WORLD_W, WORLD_H, CAMERA_ZOOM, ARENA_BOX, ARENA_SPAWN_CONFIG, FEATURES,
    HIDEOUT_BOX, HIDEOUT_PORTAL_POS, HIDEOUT_STATION_POS,
    DIFFICULTIES, RUNE_UNLOCK_GATES, WEAPON_CLASS_IDS, GEAR_SLOT_KEYS,
    BIOMES, ENEMIES, EXPANSION_ENEMIES, WAVE_PLAN, SPELLS, RUNES, MAP_MODS,
    getMapMonsterLevel, getXpToNextLevel, getGemDropMLvlMul, getCurrencyMLvlScale, rollGemTierForMLvl, getItemSellValue,
    generateItem, generateBossUniqueItem, generateUniqueItemById, generateWorldUniqueItem, normalizeLegacyUniqueItem, HordeEngine, HordeRenderer, HordeApp
  };
});
