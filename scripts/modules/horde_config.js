/* Moduł Konfiguracji, Układu Areny/Kryjówki i Matematyki Progresji (Horda Podziemi).
 * Odpowiada za: stałe globalne, wymiary świata/areny/Kryjówki, flagi funkcji oraz czyste funkcje skalowania mLvl/XP/walut/pancerza.
 * Przyjmuje: opcjonalny window.ContentCatalog (lub require("../content_catalog.js") w Node); nie modyfikuje żadnego stanu gry.
 * Eksportuje: window.Game.Config (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.Config = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const GAME_VERSION = "v0.9.8";
  const MAX_PLAYER_LEVEL = 50;
  const MAX_GEM_TIER = 5;
  const SELL_PRICE_RATIO = 0.22; // v0.7.1: 22% of vendor price — prevents Gamble > Sell infinite gold loop!
  const GLOBAL_REACTION_ICD = 1.8; // v0.7.1: max 1 Elemental Reaction per hit & 1.8s shared lockout per enemy!
  const SPELL_UNLOCK_LEVELS = [1, 5, 10, 25];

  function getItemSellValue(it) {
    if (!it) return 0;
    return Math.max(8, Math.round((it.price || 15) * SELL_PRICE_RATIO));
  }
  const CANVAS_W = 1280;
  const CANVAS_H = 720;
  // v0.7.0 Expanded 3x Floor Arena (3420x1860, ~2.94x floor area) preserving crisp CAMERA_ZOOM = 0.76
  const CAMERA_ZOOM = 0.76;
  const WORLD_W = 3420;
  const WORLD_H = 1860;
  const FLOOR_MIN_X = 90;
  const FLOOR_MAX_X = WORLD_W - 90;
  // Wall panorama occupies y = 0..380; hero & mob walkable floor spans y = 380..1760
  const FLOOR_MIN_Y = 380;
  const FLOOR_MAX_Y = 1760;
  const HERO_START_X = WORLD_W * 0.5;
  const HERO_START_Y = (FLOOR_MIN_Y + FLOOR_MAX_Y) * 0.5;
  // Invisible arena containment box: every enemy inside the arena is strictly kept inside this walkable floor box.
  const ARENA_BOX = {
    minX: FLOOR_MIN_X,
    maxX: FLOOR_MAX_X,
    minY: FLOOR_MIN_Y,
    maxY: FLOOR_MAX_Y
  };
  // v0.8.0 Smaller, stronger, zero-stacking tactical horde cap for 3420x1860 arena
  const ARENA_SPAWN_CONFIG = {
    baseAliveCap: 20,
    maxBonusAliveCap: 4,
    riftRatio: 0.85,
    riftMinDist: 320,
    riftMaxDist: 560
  };
  // v0.5.5 Living Interactive 2.5D Hideout (1280x720 Sanctuary — zero overlapping callouts, hero always visible!)
  const HIDEOUT_BOX = { minX: 115, maxX: 1165, minY: 245, maxY: 640 };
  const HIDEOUT_PORTAL_POS = { x: 640, y: 398 };
  const HIDEOUT_STATION_POS = {
    ignis_forge: { x: 215, y: 272, sprite: "img/props/ignis_forge.png", radius: 92 },
    stash: { x: 188, y: 428, sprite: "img/props/v3/stash_chest_sheet.png", radius: 88 },
    weapon_rack: { x: 258, y: 562, sprite: "img/props/weapon_rack.png", radius: 84 },
    map_device: { x: 640, y: 505, sprite: "img/props/v3/map_device_pedestal_sheet.png", radius: 105 },
    contract_board: { x: 1055, y: 268, sprite: "img/props/contract_board.png", radius: 88 },
    vendor: { x: 1085, y: 414, sprite: "img/props/vendor_cart.png", radius: 92 },
    training_dummy: { x: 985, y: 562, sprite: "img/props/v3/training_dummy_sheet.png", radius: 96 }
  };
  // v0.5.5 Clickable Hideout Wall Torches (aligned with hideout_main.png sconces)
  const HIDEOUT_TORCH_POS = [
    { x: 252, y: 140 },
    { x: 457, y: 140 },
    { x: 823, y: 140 },
    { x: 1028, y: 140 }
  ];
  // v0.5.6 / v0.9.8 Physical Wall Trophy Mounts — 5 Akt I + 3 Akt II (Boruta, Marzanna, Kronos)
  const HIDEOUT_TROPHY_MOUNTS = [
    { bossId: "bone_king", frame: 0, x: 312, y: 144, name: "Czaszka Króla Kości" },
    { bossId: "abyss_lord", frame: 1, x: 528, y: 144, name: "Róg Władcy Otchłani" },
    { bossId: "shadow_archon", frame: 2, x: 752, y: 144, name: "Maska Katedry Cienia" },
    { bossId: "soul_colossus", frame: 3, x: 968, y: 144, name: "Serce Kuźni Dusz" },
    { bossId: "ufo_lichwaly", frame: 4, x: 1100, y: 148, name: "Korona UFO Lichwały" },
    { bossId: "PrinceBoruta", frame: 0, act2: true, x: 386, y: 124, name: "Trofeum Księcia Boruty" },
    { bossId: "MarzannaNorth", frame: 1, act2: true, x: 640, y: 124, name: "Korona Marzanny" },
    { bossId: "ArchWatchmakerKronos", frame: 2, act2: true, x: 1172, y: 126, name: "Tarcza Arcyzegarmistrza Kronosa" }
  ];
  const VENDOR_BARK_LINES = [
    "Świeże relikwie z Nadarzyna — dokładnie pod Twój obecny poziom!",
    "Panie, Tadek z Firmy płakał jak ten pierścień sprzedawał!",
    "Zajrzyj do wózka, mam rzadki Klejnot Zaklęcia prosto z krypty!",
    "Złoto się samo nie wyda — kręć Tajemniczą Paczkę albo zgarnij Epik!",
    "Sprawdź trzy manekiny obok — zobaczysz jak biją Twoje moce AoE!"
  ];
  const FEATURES = {
    mapEnhancement: true,  // v0.8.0 Active in Map Device (18 rollable mods + 4 rarities + lock 1 mod)
    lobby: true,           // Interactive 2.5D Hideout Sanctuary
    forging: true          // v0.8.0 Kuźnia Ignisa — 2 crafting currencies (Żar Ignisa & Esencja Runiczna) + Map progression unlocks!
  };
  const STORAGE_KEY = "hordeArpgSaveV4_v060";

  // Load ContentCatalog cleanly in both Browser (window.ContentCatalog) and Node/CommonJS
  let ContentCatalog = (root && root.ContentCatalog) || null;
  if (!ContentCatalog && typeof require === "function") {
    try { ContentCatalog = require("../content_catalog.js"); } catch (_) {}
  }
  const SKILL_TIER_PERKS = (ContentCatalog && ContentCatalog.SKILL_TIER_PERKS) || {};

  function getMapMonsterLevel(tier, diffId = "normal") {
    if (ContentCatalog && typeof ContentCatalog.getMapMonsterLevel === "function") {
      return ContentCatalog.getMapMonsterLevel(tier, diffId);
    }
    const t = Math.max(1, Math.round(tier || 1));
    // v0.7.1: mLvl decoupled from Difficulty (Map 1 = 1, Map 2 = 5, Map 3 = 10, Map 4 = 15...)
    return t <= 1 ? 1 : (t - 1) * 5;
  }

  function getGemDropMLvlMul(mLvl) {
    if (ContentCatalog && typeof ContentCatalog.getGemDropMLvlMul === "function") {
      return ContentCatalog.getGemDropMLvlMul(mLvl);
    }
    const m = Math.max(1, Number(mLvl) || 1);
    if (m <= 25) return 0.34 + ((m - 1) / 24) * (0.42 - 0.34);
    if (m <= 50) return 0.42 + ((m - 25) / 25) * (1.00 - 0.42);
    if (m <= 75) return 1.00 + ((m - 50) / 25) * (1.18 - 1.00);
    if (m <= 100) return 1.18 + ((m - 75) / 25) * (1.35 - 1.18);
    return 1.35 + Math.min(0.65, (m - 100) * 0.008);
  }

  function getCurrencyMLvlScale(mLvl) {
    if (ContentCatalog && typeof ContentCatalog.getCurrencyMLvlScale === "function") {
      return ContentCatalog.getCurrencyMLvlScale(mLvl);
    }
    const m = Math.max(1, Number(mLvl) || 1);
    return 1 + (m - 1) * 0.032 + Math.pow(Math.max(0, m - 50), 1.12) * 0.014;
  }

  function rollStochasticInt(val, rng = Math.random) {
    const v = Math.max(0, Number(val) || 0);
    const floor = Math.floor(v);
    const rand = typeof rng === "function" ? rng : Math.random;
    return Math.max(1, floor + (rand() < (v - floor) ? 1 : 0));
  }

  function rollGemTierForMLvl(mLvl, rng = Math.random) {
    if (ContentCatalog && typeof ContentCatalog.rollGemTierForMLvl === "function") {
      return ContentCatalog.rollGemTierForMLvl(mLvl, rng);
    }
    const m = Math.max(1, Number(mLvl) || 1);
    const rand = typeof rng === "function" ? rng : Math.random;
    if (m < 60) return 1;
    if (m < 100) return 2;
    const t3Chance = 0.25 + Math.min(0.20, (m - 100) * 0.004);
    return rand() < t3Chance ? 3 : 2;
  }

  function computeScaledArmorRating(slot, offhandSubtype, itemLevel, rarMult = 1.0) {
    const baseMap = { armor: 24, helmet: 14, boots: 10 };
    let baseArm = baseMap[slot] || 0;
    if (slot === "shield" && offhandSubtype !== "quiver" && offhandSubtype !== "focus") {
      baseArm = 20;
    }
    if (baseArm <= 0) return 0;
    const lvl = Math.max(1, Math.round(itemLevel || 1));
    return Math.round(baseArm * (1 + (lvl - 1) * 0.055) * (rarMult || 1));
  }

  function getXpToNextLevel(level) {
    if (ContentCatalog && typeof ContentCatalog.getXpToNextLevel === "function") {
      return ContentCatalog.getXpToNextLevel(level);
    }
    const lvl = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.round(level || 1)));
    if (lvl >= MAX_PLAYER_LEVEL) return 0;
    return Math.round(5200 + lvl * 950 + Math.pow(lvl, 1.92) * 46);
  }


  const WEAPON_CLASS_IDS = ["sword", "staff", "bow", "daggers", "warhammer"];
  const GEAR_SLOT_KEYS = ["weapon", "shield", "helmet", "armor", "boots", "amulet", "ring", "ring2"];


  return {
    GAME_VERSION,
    MAX_PLAYER_LEVEL,
    MAX_GEM_TIER,
    SELL_PRICE_RATIO,
    GLOBAL_REACTION_ICD,
    SPELL_UNLOCK_LEVELS,
    getItemSellValue,
    CANVAS_W,
    CANVAS_H,
    CAMERA_ZOOM,
    WORLD_W,
    WORLD_H,
    FLOOR_MIN_X,
    FLOOR_MAX_X,
    FLOOR_MIN_Y,
    FLOOR_MAX_Y,
    HERO_START_X,
    HERO_START_Y,
    ARENA_BOX,
    ARENA_SPAWN_CONFIG,
    HIDEOUT_BOX,
    HIDEOUT_PORTAL_POS,
    HIDEOUT_STATION_POS,
    HIDEOUT_TORCH_POS,
    HIDEOUT_TROPHY_MOUNTS,
    VENDOR_BARK_LINES,
    FEATURES,
    STORAGE_KEY,
    ContentCatalog,
    SKILL_TIER_PERKS,
    WEAPON_CLASS_IDS,
    GEAR_SLOT_KEYS,
    getMapMonsterLevel,
    getGemDropMLvlMul,
    getCurrencyMLvlScale,
    rollStochasticInt,
    rollGemTierForMLvl,
    computeScaledArmorRating,
    getXpToNextLevel
  };
});
