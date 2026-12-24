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

  const GAME_VERSION = "v0.8.0";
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
    map_device: { x: 640, y: 505, sprite: null, radius: 105 },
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
  // v0.5.6 Physical Wall Trophy Mounts aligned cleanly on the 4 wooden pillars + right alcove (zero banner overlap!)
  const HIDEOUT_TROPHY_MOUNTS = [
    { bossId: "bone_king", frame: 0, x: 312, y: 144, name: "Czaszka Króla Kości" },
    { bossId: "abyss_lord", frame: 1, x: 528, y: 144, name: "Róg Władcy Otchłani" },
    { bossId: "shadow_archon", frame: 2, x: 752, y: 144, name: "Maska Katedry Cienia" },
    { bossId: "soul_colossus", frame: 3, x: 968, y: 144, name: "Serce Kuźni Dusz" },
    { bossId: "ufo_lichwaly", frame: 4, x: 1100, y: 148, name: "Korona UFO Lichwały" }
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
    try { ContentCatalog = require("./content_catalog.js"); } catch (_) {}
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
    const m = Math.max(1, Math.min(100, Number(mLvl) || 1));
    if (m <= 25) return 0.34 + ((m - 1) / 24) * (0.42 - 0.34);
    if (m <= 50) return 0.42 + ((m - 25) / 25) * (1.00 - 0.42);
    if (m <= 75) return 1.00 + ((m - 50) / 25) * (1.18 - 1.00);
    return 1.18 + ((m - 75) / 25) * (1.35 - 1.18);
  }

  function getXpToNextLevel(level) {
    if (ContentCatalog && typeof ContentCatalog.getXpToNextLevel === "function") {
      return ContentCatalog.getXpToNextLevel(level);
    }
    const lvl = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.round(level || 1)));
    if (lvl >= MAX_PLAYER_LEVEL) return 0;
    return Math.round(5200 + lvl * 950 + Math.pow(lvl, 1.92) * 46);
  }

  // Selectable Difficulty Modes (v0.7.1 — mLvl decoupled from Difficulty; Hard/Nightmare boost challenge + XP catch-up!)
  const DIFFICULTIES = {
    normal: {
      id: "normal",
      name: "Normalny",
      badge: "ZBALANSOWANY",
      color: "#4ade80",
      desc: "Solidne wyzwanie na WASD — wymaga uników, bloków i mądrego doboru sprzętu.",
      hpMul: 1.0,
      dmgMul: 1.0,
      speedMul: 1.0,
      xpMul: 1.0,
      lootBonus: 0,
      gemBonus: 1.0,
      rarityBonus: 0
    },
    hard: {
      id: "hard",
      name: "Trudny",
      badge: "WYMAGAJĄCY",
      color: "#f59e0b",
      desc: "Ten sam poziom mapy, silniejsze potwory (+50% HP, +42% DMG). +35% XP, +12% Złota i lepsza rzadkość!",
      hpMul: 1.50,
      dmgMul: 1.42,
      speedMul: 1.12,
      xpMul: 1.35,
      lootBonus: 12,
      gemBonus: 1.18,
      rarityBonus: 3
    },
    nightmare: {
      id: "nightmare",
      name: "Koszmar",
      badge: "EKSTREMALNY",
      color: "#ef4444",
      desc: "Ten sam poziom mapy, ekstremalna siła hordy (+135% HP, +105% DMG). +80% XP, +22% Złota i najwyższa szansa na Legendy!",
      hpMul: 2.35,
      dmgMul: 2.05,
      speedMul: 1.20,
      xpMul: 1.80,
      lootBonus: 22,
      gemBonus: 1.38,
      rarityBonus: 7
    }
  };

  // Progressive discovery gates for Gems (v0.3.5 — Auto-Cooldown Triggers + Delivery + Effects!)
  const RUNE_UNLOCK_GATES = {
    trig_atk_cdr: { minLevel: 1, minTier: 1 },
    trig_kill_cdr: { minLevel: 1, minTier: 1 },
    trig_move_cdr: { minLevel: 1, minTier: 1 },
    trig_crit_reset: { minLevel: 2, minTier: 1 },
    trig_hit_proc: { minLevel: 2, minTier: 1 },
    trig_overcharge: { minLevel: 3, minTier: 2 },
    del_single: { minLevel: 1, minTier: 1 },
    del_multi: { minLevel: 1, minTier: 1 },
    del_chain: { minLevel: 1, minTier: 1 },
    del_pierce: { minLevel: 2, minTier: 1 },
    del_nova: { minLevel: 2, minTier: 1 },
    del_orbit: { minLevel: 3, minTier: 2 },
    eff_none: { minLevel: 1, minTier: 1 },
    eff_burn_spread: { minLevel: 1, minTier: 1 },
    eff_ice_boom: { minLevel: 1, minTier: 1 },
    eff_leech: { minLevel: 1, minTier: 1 },
    eff_shock: { minLevel: 2, minTier: 1 },
    eff_shield: { minLevel: 2, minTier: 1 },
    eff_poison_cloud: { minLevel: 2, minTier: 1 },
    eff_blood_boom: { minLevel: 3, minTier: 2 },
    eff_gold: { minLevel: 3, minTier: 2 }
  };

  const WEAPON_CLASS_IDS = ["sword", "staff", "bow", "daggers", "warhammer"];
  const GEAR_SLOT_KEYS = ["weapon", "shield", "helmet", "armor", "boots", "amulet", "ring", "ring2"];

  // 5 Biomes using 25 Tactical Mob Roles (5 archetypes x 5 biomes) & animated bosses
  const BIOMES = [
    {
      id: "throne_of_bones",
      name: "Tron Kości",
      desc: "Katakumby kołodziejów, grabarzy kości i nekromantów",
      bg: "img/backgrounds/v2/arena_1_throne.png",
      tint: "rgba(139, 92, 246, 0.08)",
      mobs: ["bone_wheeler", "bone_gravedigger", "catacomb_marshal", "crypt_necromancer", "tomb_wraith"],
      boss: {
        id: "SkeletonKing",
        name: "Król Szkieletów",
        idle: "img/enemies/animated/boss_skeleton_king_idle.png",
        attack: "img/enemies/animated/boss_skeleton_king_attack.png",
        hurt: "img/enemies/animated/boss_skeleton_king_hurt.png",
        telegraphName: "KOŚCIANA FALA — Uciekaj [WASD] lub Blokuj [SPACJA]!",
        color: "#c4b5fd",
        summons: "tomb_wraith"
      }
    },
    {
      id: "burning_abyss",
      name: "Płonąca Otchłań",
      desc: "Wulkaniczna przepaść pancerników magmy i wodzów ognia",
      bg: "img/backgrounds/v2/arena_2_abyss.png",
      tint: "rgba(249, 115, 22, 0.09)",
      mobs: ["magma_roller", "lava_geomancer", "abyss_warchief", "magma_salamander", "ember_sapper"],
      boss: {
        id: "MagmaColossus",
        name: "Magmowy Kolos",
        idle: "img/enemies/animated/boss_magma_colossus_idle.png",
        attack: "img/enemies/animated/boss_magma_colossus_attack.png",
        hurt: "img/enemies/animated/boss_magma_colossus_hurt.png",
        telegraphName: "UDERZENIE MAGMY — Uciekaj lub Blokuj!",
        color: "#fb923c",
        summons: "ember_sapper"
      }
    },
    {
      id: "shadow_cathedral",
      name: "Katedra Cienia",
      desc: "Mroczna nawa wirników, tkaczy krat i inkwizytorów krwi",
      bg: "img/backgrounds/v2/arena_3_cathedral.png",
      tint: "rgba(168, 85, 247, 0.10)",
      mobs: ["shadow_spinner", "shadow_weaver", "blood_inquisitor", "blood_cultist", "dread_lancer"],
      boss: {
        id: "ShadowGargoyle",
        name: "Cień Otchłani",
        idle: "img/enemies/animated/boss_shadow_gargoyle_idle.png",
        attack: "img/enemies/animated/boss_shadow_gargoyle_attack.png",
        hurt: "img/enemies/animated/boss_shadow_gargoyle_hurt.png",
        telegraphName: "KATAKLIZM CIENIA — Uciekaj lub Blokuj!",
        color: "#d8b4fe",
        summons: "blood_cultist"
      }
    },
    {
      id: "forge_of_souls",
      name: "Kuźnia Dusz",
      desc: "Pancerne walce, kowale zapór i działa dusz",
      bg: "img/backgrounds/v2/arena_4_forge.png",
      tint: "rgba(239, 68, 68, 0.09)",
      mobs: ["iron_ripper", "forge_cagesmith", "furnace_overseer", "soul_ballista", "spark_cauldron"],
      boss: {
        id: "Ignis",
        name: "Władca Kuźni",
        idle: "img/enemies/animated/boss_ignis_idle.png",
        attack: "img/enemies/animated/boss_ignis_attack.png",
        hurt: "img/enemies/animated/boss_ignis_hurt.png",
        telegraphName: "MŁOT OGNIA — Uciekaj lub Blokuj!",
        color: "#f59e0b",
        summons: "spark_cauldron"
      }
    },
    {
      id: "ufo_orbit",
      name: "Orbita Lichwały",
      desc: "Pokład orbitalny dronów laserowych i grawitacyjnych kleszczy",
      bg: "img/backgrounds/v2/arena_5_orbit.png",
      tint: "rgba(34, 211, 238, 0.08)",
      mobs: ["plasma_gyro", "field_custodian", "astral_commander", "orbital_drone", "plasma_tick"],
      boss: {
        id: "UfoLichwaly",
        name: "UFO Lichwały",
        idle: "img/UfoLichwaly.png",
        attack: "img/UfoLichwaly.png",
        hurt: "img/UfoLichwaly.png",
        telegraphName: "PROMIEŃ ORBITALNY — Uciekaj lub Blokuj!",
        color: "#38bdf8",
        summons: "orbital_drone"
      }
    }
  ];

  // Dynamic speeds & XP tuned for 3x (+200%) dense hordes and snappy WASD action!
  const ENEMIES = {
    crypt_guard: {
      key: "crypt_guard", name: "Strażnik Krypty", role: "melee",
      hpMul: 0.96, dmgMul: 0.86, speed: 78, range: 92, atkCd: 1.65, armor: 0.10, size: 118, xp: 6
    },
    bone_archer: {
      key: "bone_archer", name: "Kościany Łucznik", role: "ranged",
      hpMul: 0.62, dmgMul: 0.78, speed: 88, range: 430, atkCd: 2.25, armor: 0.03, size: 110, xp: 6,
      projColor: "#e2e8f0", projSpeed: 310
    },
    grave_hexer: {
      key: "grave_hexer", name: "Klątwiarz", role: "caster",
      hpMul: 0.68, dmgMul: 0.86, speed: 74, range: 400, atkCd: 2.4, armor: 0.04, size: 114, xp: 7,
      projColor: "#c084fc", projSpeed: 265, statusOnHit: "poison"
    },
    cinder_imp: {
      key: "cinder_imp", name: "Ognisty Imp", role: "swarmer",
      hpMul: 0.50, dmgMul: 0.68, speed: 122, range: 78, atkCd: 1.35, armor: 0, size: 96, xp: 5,
      statusOnHit: "burn"
    },
    basalt_golem: {
      key: "basalt_golem", name: "Kamienny Golem", role: "bruiser",
      hpMul: 1.65, dmgMul: 1.28, speed: 56, range: 108, atkCd: 2.45, armor: 0.20, size: 142, xp: 11,
      hasTelegraph: true
    },
    furnace_maw: {
      key: "furnace_maw", name: "Ognista Bestia", role: "bruiser",
      hpMul: 1.32, dmgMul: 1.10, speed: 70, range: 115, atkCd: 2.1, armor: 0.12, size: 130, xp: 9,
      statusOnHit: "burn"
    },
    shadow_stalker: {
      key: "shadow_stalker", name: "Zabójca Cienia", role: "assassin",
      hpMul: 0.68, dmgMul: 1.08, speed: 132, range: 84, atkCd: 1.28, armor: 0.03, size: 112, xp: 8
    },
    void_bellkeeper: {
      key: "void_bellkeeper", name: "Dzwonnik Pustki", role: "buffer",
      hpMul: 0.98, dmgMul: 0.84, speed: 68, range: 360, atkCd: 2.45, armor: 0.08, size: 126, xp: 9,
      projColor: "#818cf8", projSpeed: 260, allyHasteAura: true
    },
    forge_hound: {
      key: "forge_hound", name: "Ogar Kuźni", role: "swarmer",
      hpMul: 0.58, dmgMul: 0.78, speed: 128, range: 82, atkCd: 1.32, armor: 0.02, size: 102, xp: 6
    },
    soul_automaton: {
      key: "soul_automaton", name: "Automat Dusz", role: "caster",
      hpMul: 1.22, dmgMul: 1.02, speed: 66, range: 390, atkCd: 2.25, armor: 0.18, size: 126, xp: 9,
      projColor: "#38bdf8", projSpeed: 300
    }
  };

  // Crystal-clear Polish pack & champion modifiers
  const BLUE_MODS = [
    { id: "fast", name: "Szybcy", color: "#38bdf8", speedMul: 1.25 },
    { id: "fire", name: "Podpalający", color: "#fb923c", statusOnHit: "burn", dmgMul: 1.12 },
    { id: "tough", name: "Opancerzeni", color: "#94a3b8", armorAdd: 0.20 },
    { id: "angry", name: "Wściekli", color: "#f87171", lowHpDmgMul: 1.38 }
  ];

  const CHAMPION_MODS = [
    { id: "haste_aura", name: "Przyspiesza Sojuszników", color: "#38bdf8" },
    { id: "shield", name: "Magiczna Tarcza", color: "#60a5fa" },
    { id: "vampiric", name: "Kradzież Życia", color: "#f43f5e" },
    { id: "summoner", name: "Przyzywa Pomocników", color: "#c084fc" },
    { id: "volatile", name: "Wybucha Po Śmierci", color: "#fb923c" },
    { id: "thorns", name: "Odbija Obrażenia", color: "#a3e635" }
  ];

  // 5 Structured Waves per Map (4 Crisp Tactical Waves + Boss) — v0.8.0: fewer, stronger, zero-stacking enemies (+38% HP, +43% XP, +40% loot/flasks!)
  const WAVE_PLAN = [
    { wave: 1, title: "Fala 1: Zwiad Hordy", quota: 20, packMin: 3, packMax: 5, interval: 2.9, magicChance: 0.34, rares: 1, bothSides: true, eventAfter: 1 },
    { wave: 2, title: "Fala 2: Przebicie Elity", quota: 24, packMin: 4, packMax: 6, interval: 2.75, magicChance: 0.50, rares: 1, bothSides: true },
    { wave: 3, title: "Fala 3: Natarcie Czempionów", quota: 28, packMin: 4, packMax: 6, interval: 2.6, magicChance: 0.58, rares: 2, bothSides: true, eventAfter: 2 },
    { wave: 4, title: "Fala 4: Gwardia Bossa", quota: 32, packMin: 5, packMax: 7, interval: 2.45, magicChance: 0.65, rares: 2, bothSides: true },
    { wave: 5, title: "Fala 5: BOSS MAPY", quota: 1, isBossWave: true }
  ];

  // 10 Unique Auto-Cooldown Skill Gems (v0.3.5 — Drop from Mobs, Socketable in Multiple Copies!)
  const SPELLS = {
    fireball: {
      id: "fireball", name: "Kula Ognia", icon: "img/icons/spells/fireball.png",
      element: "fire", baseCd: 2.4, manaCost: 4, scale: 1.55, color: "#fb923c", anim: "cast_fire",
      tag: "WYBUCH", shortDesc: "Ognista kula wybuchająca przy trafieniu i podpalająca wrogów."
    },
    spark: {
      id: "spark", name: "Łańcuch Błyskawic", icon: "img/icons/spells/spark.png",
      element: "lightning", baseCd: 2.6, manaCost: 4, scale: 1.35, color: "#fde047", anim: "cast_lightning",
      tag: "PRZESKOK", shortDesc: "Skaczący piorun porażający hordę (+25% obrażeń na Porażeniu)."
    },
    splash: {
      id: "splash", name: "Lodowy Rozbłysk", icon: "img/icons/spells/splash.png",
      element: "cold", baseCd: 3.0, manaCost: 5, scale: 1.4, color: "#38bdf8", anim: "cast_frost",
      tag: "MRÓZ", shortDesc: "Krystaliczna fala lodu zamrażająca i spowalniająca wrogów o 40%."
    },
    orbit_blades: {
      id: "orbit_blades", name: "Wirujące Ostrza", icon: "img/icons/weapons/daggers/rare.png",
      element: "physical", baseCd: 4.2, manaCost: 5, scale: 0.95, color: "#f43f5e", anim: "cast_arcane",
      tag: "ORBITA", shortDesc: "Przyzywa wirujące wokół bohatera ostrza tnące i wykrwawiające hordę."
    },
    meteor_rain: {
      id: "meteor_rain", name: "Deszcz Meteorów", icon: "img/icons/spells/fireball.png",
      element: "fire", baseCd: 5.0, manaCost: 7, scale: 2.05, color: "#f97316", anim: "cast_fire",
      tag: "METEOR", shortDesc: "Zrzuca z nieba płonące meteory miażdżące gęste grupy wrogów!"
    },
    blood_magic: {
      id: "blood_magic", name: "Krwawa Kosa", icon: "img/icons/spells/blood_magic.png",
      element: "blood", baseCd: 2.9, manaCost: 4, scale: 1.5, color: "#e11d48", anim: "cast_blood",
      tag: "BUMERANG", shortDesc: "Przebijająca kosa krwi wracająca do bohatera, krwawi i wysysa życie."
    },
    arcane_nova: {
      id: "arcane_nova", name: "Fala Tajemna", icon: "img/icons/spells/meditation.png",
      element: "arcane", baseCd: 3.5, manaCost: 5, scale: 1.6, color: "#a78bfa", anim: "cast_arcane",
      tag: "ODRZUT", shortDesc: "Fioletowy impuls 360° odpychający hordę i łamiący pancerz."
    },
    poison_orb: {
      id: "poison_orb", name: "Kula Trucizny", icon: "img/icons/gems/prototype/infusion.png",
      element: "poison", baseCd: 3.1, manaCost: 4, scale: 1.35, color: "#4ade80", anim: "cast_blood",
      tag: "KAŁUŻA", shortDesc: "Rozpryskuje się na żrące chmury jadu kumulujące Truciznę."
    },
    light_beam: {
      id: "light_beam", name: "Promień Światła", icon: "img/icons/gems/prototype/payoff.png",
      element: "lightning", baseCd: 3.9, manaCost: 6, scale: 1.9, color: "#fef08a", anim: "cast_lightning",
      tag: "WIĄZKA", shortDesc: "Potężna wiązka światła przeszywająca cały ekran i porażająca cele!"
    },
    heal: {
      id: "heal", name: "Tarcza Odnowy", icon: "img/icons/spells/heal.png",
      element: "utility", baseCd: 6.2, manaCost: 6, scale: 0.16, color: "#4ade80", anim: "cast_barrier",
      tag: "ODNOWA", shortDesc: "Odnawia 16% życia, nakłada tarczę i oczyszcza z podpalenia/jadu."
    }
  };

  // Support Gems (v0.3.5 — Cooldown/Trigger Modifiers + Delivery + Extra Effects!)
  const RUNES = {
    // 1. RYTM / WYZWALACZ (Trigger & Cooldown Modifiers!)
    trig_atk_cdr: {
      id: "trig_atk_cdr", slot: "trigger", name: "Szybkie Ciosy",
      icon: "img/icons/gems/prototype/trigger.png", color: "#fbbf24",
      shortStat: (t) => `-${12 + t * 4}% CD / cios`,
      desc: (t) => `Każdy atak bronią skraca pozostały czas odnowienia zaklęcia o ${12 + t * 4}%!`
    },
    trig_crit_reset: {
      id: "trig_crit_reset", slot: "trigger", name: "Krytyczny Impuls",
      icon: "img/icons/gems/prototype/trigger.png", color: "#f472b6",
      shortStat: (t) => `-${24 + t * 8}% CD / kryt`,
      desc: (t) => `Cios krytyczny skraca odnowienie zaklęcia o ${24 + t * 8}% (T5 aż -64%!).`
    },
    trig_kill_cdr: {
      id: "trig_kill_cdr", slot: "trigger", name: "Krwawy Pęd",
      icon: "img/icons/gems/prototype/trigger.png", color: "#a78bfa",
      shortStat: (t) => `-${(0.12 + t * 0.06).toFixed(2)}s / zabójstwo`,
      desc: (t) => `Każdy zabity wróg skraca czas odnowienia zaklęcia o ${(0.12 + t * 0.06).toFixed(2)}s!`
    },
    trig_move_cdr: {
      id: "trig_move_cdr", slot: "trigger", name: "Krok Burzy",
      icon: "img/icons/gems/prototype/trigger.png", color: "#38bdf8",
      shortStat: (t) => `${(1.5 + t * 0.35).toFixed(1)}× CD w biegu`,
      desc: (t) => `Bieg na WASD ładuje zaklęcie ${(1.5 + t * 0.35).toFixed(1)}× szybciej i daje +${10 + t * 6}% obrażeń!`
    },
    trig_hit_proc: {
      id: "trig_hit_proc", slot: "trigger", name: "Mściwa Kontra",
      icon: "img/icons/gems/prototype/trigger.png", color: "#ef4444",
      shortStat: (t) => `Kontra +${15 + t * 7}% DMG`,
      desc: (t) => `Otrzymanie ciosu lub Tarcza [SPACJA] natychmiast odpala zaklęcie (+${15 + t * 7}% DMG, CD ${Math.max(1.05, 2.3 - t * 0.25).toFixed(2)}s).`
    },
    trig_overcharge: {
      id: "trig_overcharge", slot: "trigger", name: "Przeciążenie",
      icon: "img/icons/gems/prototype/trigger.png", color: "#f97316",
      shortStat: (t) => `+${38 + t * 14}% DMG, +35% CD`,
      desc: (t) => `Wydłuża odnowienie o +35%, ale daje potężne +${38 + t * 14}% obrażeń i +24% zasięgu!`
    },

    // 2. SPOSÓB LOTU / KSZTAŁT (Delivery)
    del_single: {
      id: "del_single", slot: "delivery", name: "Skupiony Strzał",
      icon: "img/icons/gems/prototype/delivery.png", color: "#cbd5e1",
      shortStat: (t) => `+${16 + t * 10}% DMG`,
      desc: (t) => `Skupia moc w pojedynczym ciosie (+${16 + t * 10}% obrażeń).`
    },
    del_multi: {
      id: "del_multi", slot: "delivery", name: "Wachlarz Pocisków",
      icon: "img/icons/gems/prototype/delivery.png", color: "#38bdf8",
      shortStat: (t) => `+${Math.min(4, t)} pocisk${Math.min(4, t) === 1 ? "" : "i"}`,
      desc: (t) => `Dodaje +${Math.min(4, t)} dodatkowe pociski w szerokim wachlarzu!`
    },
    del_chain: {
      id: "del_chain", slot: "delivery", name: "Przeskok na Wrogów",
      icon: "img/icons/gems/prototype/delivery.png", color: "#fde047",
      shortStat: (t) => {
        const n = Math.min(8, t * 2);
        return n <= 4 ? `+${n} przeskoki` : `+${n} przeskoków`;
      },
      desc: (t) => `Uderzenie przeskakuje łańcuchem na +${Math.min(8, t * 2)} pobliskich wrogów!`
    },
    del_nova: {
      id: "del_nova", slot: "delivery", name: "Wybuch 360°",
      icon: "img/icons/gems/prototype/delivery.png", color: "#c084fc",
      shortStat: (t) => `Krąg ${175 + Math.min(110, t * 24)}px`,
      desc: (t) => `Zamienia zaklęcie w falę 360° wokół bohatera (${175 + Math.min(110, t * 24)}px).`
    },
    del_pierce: {
      id: "del_pierce", slot: "delivery", name: "Przebijająca Linia",
      icon: "img/icons/gems/prototype/delivery.png", color: "#fb923c",
      shortStat: (t) => `Przebija +${10 + t * 10}%`,
      desc: (t) => `Pocisk przelatuje przez całą linię hordy (+${10 + t * 10}% obrażeń).`
    },
    del_orbit: {
      id: "del_orbit", slot: "delivery", name: "Orbita Energii",
      icon: "img/icons/gems/prototype/delivery.png", color: "#2dd4bf",
      shortStat: (t) => `${t >= 3 ? 4 : 3} kule / 3.6s`,
      desc: (t) => `Zamienia zaklęcie w ${t >= 3 ? 4 : 3} sfery (maks. 5) krążące przez 3.6s (0.28× mocy, wspólny ICD 0.25s). Ponowny rzut odświeża czas i wyzwala Impuls Odnowienia!`
    },

    // 3. EFEKT DODATKOWY (Effect)
    eff_none: {
      id: "eff_none", slot: "effect", name: "Czysta Moc",
      icon: "img/icons/gems/prototype/payoff.png", color: "#94a3b8",
      shortStat: (t) => `+${12 + t * 8}% DMG`,
      desc: (t) => `Zwiększa obrażenia zaklęcia o +${12 + t * 8}%.`
    },
    eff_burn_spread: {
      id: "eff_burn_spread", slot: "effect", name: "Rozprzestrzenianie Ognia",
      icon: "img/icons/gems/prototype/infusion.png", color: "#fb923c",
      shortStat: () => `Podpalenie + Rozbłysk`,
      desc: () => `Podpala wrogów. Po śmierci płonący wróg podpala wszystkich obok!`
    },
    eff_ice_boom: {
      id: "eff_ice_boom", slot: "effect", name: "Wybuch Lodu",
      icon: "img/icons/gems/prototype/payoff.png", color: "#67e8f9",
      shortStat: (t) => `Mróz + ${(4 + t * 1.2).toFixed(1)}% HP`,
      desc: (t) => `Zamraża wrogów. Po śmierci wybuchają za ${(4 + t * 1.2).toFixed(1)}% HP (limit 1.0× Magii, +60% po reakcji Mrozu)!`
    },
    eff_poison_cloud: {
      id: "eff_poison_cloud", slot: "effect", name: "Trująca Chmura",
      icon: "img/icons/gems/prototype/infusion.png", color: "#4ade80",
      shortStat: (t) => `Chmura ${(2.5 + t * 0.8).toFixed(1)}s`,
      desc: (t) => `Zatruwa wrogów. Po śmierci zostawiają chmurę jadu na ${(2.5 + t * 0.8).toFixed(1)}s.`
    },
    eff_shock: {
      id: "eff_shock", slot: "effect", name: "Porażenie Burzy",
      icon: "img/icons/gems/prototype/infusion.png", color: "#fde047",
      shortStat: (t) => `Porażenie +${20 + t * 5}%`,
      desc: (t) => `Nakłada Porażenie — cel otrzymuje +25% więcej obrażeń ze wszystkich źródeł!`
    },
    eff_blood_boom: {
      id: "eff_blood_boom", slot: "effect", name: "Krwawa Eksplozja",
      icon: "img/icons/gems/prototype/payoff.png", color: "#e11d48",
      shortStat: (t) => `Krwaw. + ${(4 + t * 1.1).toFixed(1)}% HP`,
      desc: (t) => `Nakłada Krwawienie. Po śmierci wybuchają za ${(4 + t * 1.1).toFixed(1)}% HP (limit 1.0× Ataku, +60% po reakcji Krwi)!`
    },
    eff_leech: {
      id: "eff_leech", slot: "effect", name: "Kradzież Życia",
      icon: "img/icons/gems/prototype/utility.png", color: "#f43f5e",
      shortStat: (t) => `${(3 + t * 1.5).toFixed(1)}% Kradz. HP`,
      desc: (t) => `Leczy Cię za ${(3 + t * 1.5).toFixed(1)}% zadanych obrażeń zaklęciem.`
    },
    eff_gold: {
      id: "eff_gold", slot: "effect", name: "Deszcz Złota",
      icon: "img/icons/gems/prototype/economy.png", color: "#facc15",
      shortStat: (t) => `+${20 + t * 12}% Złota`,
      desc: (t) => `Wrogowie zabici tym zaklęciem dają +${20 + t * 12}% Złota i lepszy łup.`
    },
    eff_shield: {
      id: "eff_shield", slot: "effect", name: "Magiczna Tarcza",
      icon: "img/icons/gems/prototype/utility.png", color: "#60a5fa",
      shortStat: (t) => `+${(3 + t * 1.5).toFixed(1)}% Bariery`,
      desc: (t) => `Każde rzucenie zaklęcia daje tarczę równą ${(3 + t * 1.5).toFixed(1)}% Maks. Życia.`
    }
  };

  // Clear Map Modifiers (Plain Polish!)
  const MAP_MODS = [
    { id: "big_hordes", name: "Większe Hordy", desc: "+30% więcej wrogów w falach", packMul: 0.30, lootBonus: 35, color: "#fbbf24" },
    { id: "fast_mobs", name: "Szybkie Potwory", desc: "Wrogowie +18% szybsi", mobSpeed: 0.18, lootBonus: 30, color: "#38bdf8" },
    { id: "strong_hits", name: "Silne Ciosy", desc: "Wrogowie zadają +25% obrażeń", mobDmg: 0.25, lootBonus: 40, color: "#f87171" },
    { id: "extra_champs", name: "Więcej Czempionów", desc: "+2 dodatkowych Żółtych Czempionów", extraRares: 2, lootBonus: 50, color: "#facc15" },
    { id: "armored_mobs", name: "Wytrzymała Horda", desc: "Wrogowie mają +25% więcej życia", mobHp: 0.25, lootBonus: 35, color: "#94a3b8" },
    { id: "burning_mobs", name: "Ogniste Ciosy", desc: "Ataki wrogów podpalają", burnHits: true, lootBonus: 40, color: "#fb923c" }
  ];

  // Funny Polish item names (preserving the game's beloved humor!) + smooth rarity scaling (v0.7.0)
  const RARITIES = [
    { id: "Zwykły", key: "common", color: "#cbd5e1", mult: 1.00, weight: 64 },
    { id: "Rzadki", key: "rare", color: "#60a5fa", mult: 1.18, weight: 27 },
    { id: "Epicki", key: "epic", color: "#c084fc", mult: 1.38, weight: 8 },
    { id: "Legendarny", key: "legendary", color: "#f59e0b", mult: 1.65, weight: 1 }
  ];

  const ITEM_NAMES = {
    weapon: {
      common: ["Zardzewiały Miecz", "Miecz Nowicjusza", "Klinga Obszczymura", "Sękaty Kostur", "Kij Włóczęgi"],
      rare: ["Runiczny Miecz", "Ostrze Twojego Taty", "Ognisty Kostur", "Szabla Łowcy"],
      epic: ["Miecz Miśka z Nadarzyna", "Pradawny Kostur", "Klinga Piekieł", "Berło Korisa"],
      legendary: ["Ostrze Kasteta THC", "Kostur Jarka Lichwały", "Miecz Tadka z Firmy", "Astralna Klinga"]
    },
    shield: {
      common: ["Drewniana Tarcza", "Puklerz Straży", "Tarcza Denata"],
      rare: ["Stalowa Pawęż", "Tarcza Zaklinacza", "Runiczny Puklerz"],
      epic: ["Bastion Płomieni", "Tarcza Miśka", "Smocza Pawęż"],
      legendary: ["Egida Niezłomnych", "Tarcza Jarka Lichwały", "Ściana Gwiazd"]
    },
    armor: {
      common: ["Skórzana Zbroja", "Kaftan Wędrowca", "Kolczuga Obszczymura"],
      rare: ["Płytówka Rycerza", "Płaszcz Maga", "Zbroja Twojego Taty"],
      epic: ["Pancerz Cienia", "Smocza Płytówka", "Szata Arcymaga"],
      legendary: ["Zbroja Kasteta THC", "Pancerz Kuźni Dusz", "Królewska Zbroja"]
    },
    ring: {
      common: ["Miedziany Pierścień", "Sygnet Włóczęgi"],
      rare: ["Srebrny Sygnet", "Pierścień Iskry", "Pierścień Wampira"],
      epic: ["Pierścień Burzy", "Sygnet Korisa", "Pierścień Krwi"],
      legendary: ["Pierścień Tadka z Firmy", "Sygnet Gwiazd", "Krwawy Pierścień Królów"]
    }
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
  function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }

  // Segment vs circle intersection: returns smallest t in [0, 1] or null
  function segmentIntersectsCircle(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) {
      return dist(x1, y1, cx, cy) <= r ? 0 : null;
    }
    const fx = x1 - cx;
    const fy = y1 - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    if (c <= 0) return 0; // start point already inside circle
    const disc = b * b - 4 * lenSq * c;
    if (disc < 0) return null;
    const sqrtD = Math.sqrt(disc);
    const t1 = (-b - sqrtD) / (2 * lenSq);
    if (t1 >= 0 && t1 <= 1) return t1;
    const t2 = (-b + sqrtD) / (2 * lenSq);
    if (t2 >= 0 && t2 <= 1) return t2;
    return null;
  }

  function raycastObstacles(x1, y1, x2, y2, props, pad = 0) {
    if (!Array.isArray(props) || props.length === 0) return null;
    let bestT = Infinity;
    let bestObs = null;
    for (const p of props) {
      if (!p || !p.active || !p.isObstacle) continue;
      const t = segmentIntersectsCircle(x1, y1, x2, y2, p.x, p.y, (p.radius || 48) + pad);
      if (t !== null && t < bestT) {
        bestT = t;
        bestObs = p;
      }
    }
    if (!bestObs) return null;
    return {
      hit: true,
      t: bestT,
      x: x1 + (x2 - x1) * bestT,
      y: y1 + (y2 - y1) * bestT,
      obstacle: bestObs
    };
  }

  function resolveCircleObstacles(x, y, entityRadius, props, clampArena = true) {
    let rx = x;
    let ry = y;
    let collided = false;
    let hitObstacle = null;
    let nx = 0;
    let ny = 0;
    if (Array.isArray(props)) {
      for (let pass = 0; pass < 2; pass++) {
        let pushed = false;
        for (const p of props) {
          if (!p || !p.active || !p.isObstacle) continue;
          const minD = (p.radius || 48) + entityRadius;
          const dx = rx - p.x;
          const dy = ry - p.y;
          const d = Math.hypot(dx, dy);
          if (d < minD) {
            collided = true;
            pushed = true;
            hitObstacle = p;
            if (d < 0.001) {
              nx = 1;
              ny = 0;
            } else {
              nx = dx / d;
              ny = dy / d;
            }
            rx = p.x + nx * minD;
            ry = p.y + ny * minD;
          }
        }
        if (!pushed) break;
      }
    }
    if (clampArena) {
      rx = clamp(rx, ARENA_BOX.minX, ARENA_BOX.maxX);
      ry = clamp(ry, ARENA_BOX.minY, ARENA_BOX.maxY);
    }
    return { x: rx, y: ry, collided, obstacle: hitObstacle, nx, ny };
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  const EXPANSION_ENEMIES = (ContentCatalog && ContentCatalog.EXPANSION_ENEMIES) ? ContentCatalog.EXPANSION_ENEMIES : {};

  function getWeaponClassDef(id) {
    if (ContentCatalog && typeof ContentCatalog.resolveWeaponClass === "function") {
      return ContentCatalog.resolveWeaponClass(id || "sword");
    }
    return {
      id: id || "sword",
      name: id === "staff" ? "Kostur" : "Miecz",
      attackStyle: id === "staff" ? "bolt" : "cleave",
      range: id === "staff" ? 380 : 135,
      attackSpeedMul: id === "staff" ? 0.88 : 1.0,
      damageScale: { atkMul: id === "staff" ? 0.62 : 1.0, spellMul: id === "staff" ? 1.35 : 0.55, critBonus: 2, critDmgBonus: 0 },
      attackParams: { arcDeg: 125, maxTargets: 4, knockback: 26, projectileSpeed: id === "staff" ? 540 : 0, pierceCount: 0, hitsPerSwing: 1, slamRadius: id === "staff" ? 48 : 0 },
      svgIcon: id === "staff" ? "staff" : "sword",
      accentColor: id === "staff" ? "#a78bfa" : "#fb923c"
    };
  }

  function getEnemyDef(key) {
    return ENEMIES[key] || EXPANSION_ENEMIES[key] || ENEMIES.crypt_guard;
  }

  function itemIconFor(slot, rarityKey, isStaff, rng, weaponClassId, offhandSubtype) {
    if (ContentCatalog && typeof ContentCatalog.getGearIcon === "function") {
      return ContentCatalog.getGearIcon(slot, rarityKey, {
        weaponClass: weaponClassId || (isStaff ? "staff" : "sword"),
        isStaff,
        offhandSubtype
      }, rng);
    }
    const n = (max) => 1 + Math.floor(rng() * max);
    if (slot === "weapon") {
      return isStaff
        ? `img/icons/v2/staves/staff_${n(8)}.png`
        : `img/icons/v2/swords/sword_${n(8)}.png`;
    }
    if (slot === "shield") return `img/icons/v2/shields/shield_${n(8)}.png`;
    if (slot === "helmet") return `img/icons/v2/helmets/helmet_${n(8)}.png`;
    if (slot === "armor") return `img/icons/v2/armors/armor_${n(8)}.png`;
    if (slot === "boots") return `img/icons/v2/boots/boots_${n(8)}.png`;
    if (slot === "amulet") return `img/icons/v2/amulets/amulet_${n(8)}.png`;
    return `img/icons/v2/rings/ring_${n(8)}.png`;
  }

  function generateItem(tier, forcedSlot, isElite, isBoss, rng, opts = {}) {
    const slot = forcedSlot || pick(["weapon", "shield", "helmet", "armor", "boots", "amulet", "ring"], rng);
    // v0.6.0 True ARPG Economy & Rarity Rebalance:
    // -90% drop spam, Epic ~1 per 3-4 Nightmare runs, Legendary ~1 per 6-8 Nightmare runs (~50 runs Full Legendary, ~100 BiS!)
    const diffId = opts.difficulty || "normal";
    const diffRarityMul = diffId === "nightmare" ? 1.0 : diffId === "hard" ? 0.78 : 0.58;
    const baseMLvl = Number.isFinite(opts.itemLevel)
      ? Math.max(1, Math.round(opts.itemLevel))
      : Math.max(1, getMapMonsterLevel(tier || 1, diffId) + (isBoss ? 2 : isElite ? 1 : 0));
    const reqLevel = opts.isStarter
      ? 1
      : clamp(baseMLvl <= 2 ? 1 : Math.floor(baseMLvl * 0.86), 1, MAX_PLAYER_LEVEL);

    const rarBonus = Math.max(0, opts.rarityBonus || 0);
    const modFactor = 1 + Math.min(0.45, rarBonus * 0.02);
    const minRare = Boolean(opts.minRare || opts.forceEmpowered);
    let legChance = 0;
    let epicChance = 0;
    let rareChance = 0;

    if (opts.forcedRarityKey === "legendary") {
      legChance = 1; epicChance = 0; rareChance = 1;
    } else if (opts.forcedRarityKey === "epic") {
      legChance = 0; epicChance = 1; rareChance = 1;
    } else if (opts.forcedRarityKey === "rare") {
      legChance = 0; epicChance = 0; rareChance = 1;
    } else if (opts.forcedRarityKey === "common") {
      legChance = 0; epicChance = 0; rareChance = 0;
    } else if (isBoss) {
      // Boss drop: Nightmare ~7.0% Legendary, ~12.5% Epic, always >= Rare
      legChance = clamp(0.068 * diffRarityMul * modFactor, 0.015, 0.11);
      epicChance = clamp(0.125 * diffRarityMul * modFactor, 0.04, 0.20);
      rareChance = 1.0;
    } else if (isElite && !opts.isMagicOnly) {
      // Champion / Elite / Vendor: Nightmare ~2.1% Legendary, ~4.8% Epic
      legChance = clamp(0.021 * diffRarityMul * modFactor, 0.005, 0.04);
      epicChance = clamp(0.048 * diffRarityMul * modFactor, 0.015, 0.095);
      rareChance = minRare ? 1.0 : clamp(0.42 * modFactor, 0.35, 0.78);
    } else if (opts.isMagicOnly) {
      legChance = 0;
      epicChance = clamp(0.014 * diffRarityMul * modFactor, 0.004, 0.032);
      rareChance = minRare ? 1.0 : clamp(0.24 * modFactor, 0.20, 0.45);
    } else {
      legChance = 0;
      epicChance = clamp(0.007 * diffRarityMul * modFactor, 0.002, 0.018);
      rareChance = minRare ? 1.0 : clamp(0.14 * modFactor, 0.12, 0.30);
    }

    if (opts.noLegendary) {
      legChance = 0;
    }
    if (typeof opts.epicChanceMul === "number" && opts.forcedRarityKey !== "epic") {
      epicChance = Math.max(0, epicChance * opts.epicChanceMul);
    }

    const r = rng();
    let rar = RARITIES[0];
    if (r < legChance) rar = RARITIES[3];
    else if (r < legChance + epicChance) rar = RARITIES[2];
    else if (r < legChance + epicChance + rareChance || opts.minRare || (isBoss && !opts.forcedRarityKey)) rar = RARITIES[1];

    let weaponClass = null;
    let wc = null;
    let offhandSubtype = null;
    let name;

    if (slot === "weapon") {
      weaponClass = opts.forcedWeaponClass || pick(WEAPON_CLASS_IDS, rng);
      wc = getWeaponClassDef(weaponClass);
      const wcNames = (ContentCatalog && typeof ContentCatalog.getWeaponNamePool === "function")
        ? ContentCatalog.getWeaponNamePool(weaponClass, rar.key)
        : ITEM_NAMES.weapon[rar.key];
      name = pick(wcNames && wcNames.length > 0 ? wcNames : ITEM_NAMES.weapon[rar.key], rng);
    } else if (slot === "shield") {
      offhandSubtype = opts.forcedOffhandSubtype || pick(["shield", "quiver", "focus"], rng);
      if (offhandSubtype === "shield") {
        name = pick(ITEM_NAMES.shield[rar.key], rng);
      } else if (ContentCatalog && typeof ContentCatalog.getExtraGearNamePool === "function") {
        const pool = ContentCatalog.getExtraGearNamePool("offhand", rar.key, offhandSubtype);
        name = pick(pool && pool.length > 0 ? pool : ITEM_NAMES.shield[rar.key], rng);
      } else {
        name = offhandSubtype === "quiver" ? "Kołczan Łowcy" : "Fokus Tajemny";
      }
    } else if (slot === "helmet" || slot === "boots" || slot === "amulet") {
      const pool = (ContentCatalog && typeof ContentCatalog.getExtraGearNamePool === "function")
        ? ContentCatalog.getExtraGearNamePool(slot, rar.key)
        : null;
      name = pick(pool && pool.length > 0 ? pool : ITEM_NAMES.armor[rar.key], rng);
    } else {
      name = pick((ITEM_NAMES[slot] || ITEM_NAMES.ring)[rar.key], rng);
    }

    const isStaff = slot === "weapon" && weaponClass === "staff";
    // Flattened iLvl-based stat scaling (iLvl 1 -> 1.0x, iLvl 25 -> 1.91x, iLvl 50 -> 3.17x, iLvl 100 -> 6.99x)
    const dLvl = Math.max(0, baseMLvl - 1);
    const scale = (1 + dLvl * 0.026) * Math.pow(1.0068, dLvl) * rar.mult;

    // v0.6.1 ULTRA-RARE GLOWING EMPOWERED ITEMS ("Przedmioty z Poświatą" — ~1 per 2-3 runs; 5× rarer at Vendor!):
    // Normal Rare/Epic items are clean stat bases; ONLY Empowered (glowing) items roll special Item Powers & Traits!
    const eco = ContentCatalog?.ECONOMY_V06 || { EMPOWERED_CHANCE_BASE: 0.095, EMPOWERED_CHANCE_BOSS: 0.145 };
    const empBaseChance = isBoss ? eco.EMPOWERED_CHANCE_BOSS : eco.EMPOWERED_CHANCE_BASE;
    const empMul = typeof opts.empoweredChanceMul === "number" ? opts.empoweredChanceMul : 1.0;
    const empSeal = Number.isFinite(opts.sealEmpoweredBonus) ? opts.sealEmpoweredBonus : 0;
    const empChance = rar.key === "common" ? 0 : Math.min(0.65, ((rar.key === "legendary" ? Math.min(0.45, empBaseChance * 2.4) : empBaseChance) * empMul) + empSeal);
    const isEmpowered = Boolean(
      rar.key !== "common" && (opts.forceEmpowered === true || (opts.forceEmpowered !== false && rng() < empChance))
    );

    let trait = null;
    let secondTrait = null;
    const traitSlot = (slot === "amulet" || slot === "boots" || slot === "helmet") ? "ring" : slot;
    if (isEmpowered && (slot === "weapon" || slot === "ring" || slot === "amulet" || slot === "boots") && ContentCatalog && typeof ContentCatalog.getTraitsForItem === "function") {
      const candidates = ContentCatalog.getTraitsForItem(traitSlot, weaponClass, rar.key);
      if (candidates.length > 0) {
        const pickedTrait = pick(candidates, rng);
        trait = {
          id: pickedTrait.id, name: pickedTrait.name, shortDesc: pickedTrait.shortDesc,
          desc: pickedTrait.desc, color: pickedTrait.color, svgIcon: pickedTrait.svgIcon,
          statusId: pickedTrait.statusId, effect: pickedTrait.effect
        };
        if (rar.key === "legendary" && candidates.length > 1) {
          const rest = candidates.filter((c) => c.id !== pickedTrait.id);
          const t2 = pick(rest, rng);
          secondTrait = {
            id: t2.id, name: t2.name, shortDesc: t2.shortDesc, desc: t2.desc,
            color: t2.color, svgIcon: t2.svgIcon, statusId: t2.statusId, effect: t2.effect
          };
        }
      }
    }

    const power = (isEmpowered && ContentCatalog && typeof ContentCatalog.rollItemPower === "function")
      ? ContentCatalog.rollItemPower(slot, rar.key, rng)
      : null;

    const svgBySlot = {
      shield: offhandSubtype === "quiver" ? "bow" : offhandSubtype === "focus" ? "staff" : "shield",
      helmet: "crown",
      armor: "armor",
      boots: "speed",
      amulet: "star",
      ring: "ring"
    };

    const baseMapGold = Math.round(500 * (1 + (baseMLvl - 1) * 0.085));
    const rarPriceMul = rar.key === "legendary" ? 3.1 : rar.key === "epic" ? 1.85 : rar.key === "rare" ? 0.72 : 0.34;
    const price = Math.max(45, Math.round(baseMapGold * rarPriceMul * (isEmpowered ? 1.55 : 1.0)));

    const item = {
      id: `it_${Date.now()}_${Math.floor(rng() * 1e6)}`,
      slot,
      offhandSubtype,
      isStaff,
      weaponClass: weaponClass || null,
      weaponClassName: wc ? wc.name : (offhandSubtype === "quiver" ? "Kołczan" : offhandSubtype === "focus" ? "Fokus" : null),
      attackStyle: wc ? wc.attackStyle : null,
      svgIcon: wc ? wc.svgIcon : (svgBySlot[slot] || "ring"),
      accentColor: wc ? wc.accentColor : rar.color,
      name,
      rarity: rar.id,
      rarityKey: rar.key,
      color: rar.color,
      icon: itemIconFor(slot, rar.key, isStaff, rng, weaponClass, offhandSubtype),
      itemLevel: baseMLvl,
      reqLevel,
      isEmpowered,
      forgeTier: 0,
      maxForgeTier: isEmpowered ? 5 : 3,
      upgrade: isBoss ? 1 : 0,
      atk: 0,
      spell: 0,
      hp: 0,
      armor: 0,
      crit: 0,
      leech: 0,
      movePct: 0,
      cdrPct: 0,
      trait,
      secondTrait,
      power,
      price
    };

    // v0.6.0 Tightened Crit Economy: hard to reach high crit without dedicated endgame BiS rolls!
    const critRarBonus = rar.key === "legendary" ? 2 : rar.key === "epic" ? 1 : 0;
    if (slot === "weapon") {
      const ds = (wc && wc.damageScale) || { atkMul: 1, spellMul: 0.55, critBonus: 2 };
      const twoHandMul = (weaponClass === "daggers" || weaponClass === "warhammer") ? 1.18 : 1.0;
      item.atk = Math.max(4, Math.round(12 * ds.atkMul * twoHandMul * scale));
      item.spell = Math.max(3, Math.round(11 * ds.spellMul * scale));
      if (rar.key !== "common") item.crit = Math.min(7, Math.round(1.5 + (ds.critBonus || 0) * 0.22 + rng() * 2.2 + critRarBonus));
      if (rar.key === "epic" || rar.key === "legendary") item.leech = Math.round(1 + rng() * 2);
    } else if (slot === "shield") {
      if (offhandSubtype === "quiver") {
        item.atk = Math.round(6 * scale);
        item.crit = rar.key === "common" ? 1 : Math.min(6, Math.round(1.5 + rng() * 2.2 + critRarBonus));
        item.movePct = Math.round(4 + 2.2 * rar.mult);
      } else if (offhandSubtype === "focus") {
        item.spell = Math.round(10 * scale);
        item.cdrPct = Math.min(16, Math.round(3 + 2.8 * rar.mult));
        item.hp = Math.round(12 * scale);
      } else {
        item.hp = Math.round(24 * scale);
        item.armor = Math.min(22, Math.round(4 + 2.8 * rar.mult));
      }
    } else if (slot === "helmet") {
      item.hp = Math.round(26 * scale);
      item.armor = Math.min(18, Math.round(3 + 2.2 * rar.mult));
      item.spell = Math.round(4 * scale);
      if (rar.key === "epic" || rar.key === "legendary") item.crit = Math.min(4, Math.round(1 + critRarBonus + rng() * 1.2));
    } else if (slot === "armor") {
      item.hp = Math.round(44 * scale);
      item.armor = Math.min(24, Math.round(4 + 3.2 * rar.mult));
    } else if (slot === "boots") {
      item.hp = Math.round(18 * scale);
      item.armor = Math.min(14, Math.round(2 + 1.8 * rar.mult));
      item.movePct = Math.min(26, Math.round(5 + 4.2 * rar.mult));
    } else if (slot === "amulet") {
      item.spell = Math.round(7 * scale);
      item.atk = Math.round(5 * scale);
      item.cdrPct = Math.min(18, Math.round(4 + 3.2 * rar.mult));
      if (rar.key !== "common") item.crit = Math.min(6, Math.round(1.5 + rng() * 2.0 + critRarBonus));
    } else if (slot === "ring") {
      item.atk = Math.round(4 * scale);
      item.spell = Math.round(6 * scale);
      item.crit = rar.key === "common" ? 1 : Math.min(5, Math.round(1.2 + rng() * 1.8 + critRarBonus));
      if (rar.key === "epic" || rar.key === "legendary") item.leech = Math.round(1 + rng() * 1.8);
    }
    return item;
  }

  function generateBossUniqueItem(bossId, tier, rng, diffId = "normal") {
    if (!ContentCatalog || typeof ContentCatalog.getBossUniqueByBossId !== "function") return null;
    const u = ContentCatalog.getBossUniqueByBossId(bossId);
    if (!u) return null;
    const wc = u.weaponClass ? getWeaponClassDef(u.weaponClass) : null;
    const baseMLvl = Math.max(1, getMapMonsterLevel(tier || 1, diffId) + 2);
    const reqLevel = clamp(baseMLvl <= 2 ? 1 : Math.floor(baseMLvl * 0.86), 1, MAX_PLAYER_LEVEL);
    const dLvl = Math.max(0, baseMLvl - 1);
    const scale = (1 + dLvl * 0.026) * Math.pow(1.0068, dLvl) * 1.65;
    const firstTrait = (u.traitIds || []).map((id) => ContentCatalog.getWeaponTrait(id)).find(Boolean) || null;
    const baseMapGold = Math.round(500 * (1 + (baseMLvl - 1) * 0.085));
    return {
      id: `uniq_${u.id}_${Date.now()}_${Math.floor(rng() * 1e5)}`,
      uniqueId: u.id,
      slot: u.slot,
      isStaff: u.weaponClass === "staff",
      weaponClass: u.weaponClass || null,
      weaponClassName: wc ? wc.name : null,
      attackStyle: wc ? wc.attackStyle : null,
      svgIcon: u.svgIcon || (wc ? wc.svgIcon : "star"),
      accentColor: u.color || "#f97316",
      name: u.name,
      flavor: u.flavor,
      rarity: "Unikat",
      rarityKey: "legendary",
      isUnique: true,
      isEmpowered: true,
      itemLevel: baseMLvl,
      reqLevel,
      forgeTier: 0,
      maxForgeTier: 5,
      color: "#f97316",
      icon: u.icon,
      upgrade: 2,
      atk: Math.round((u.baseStats.atk || 0) * scale * 0.65),
      spell: Math.round((u.baseStats.spell || 0) * scale * 0.65),
      hp: Math.round((u.baseStats.hp || 0) * scale * 0.65),
      armor: Math.min(26, u.baseStats.armor || 0),
      crit: Math.min(8, Math.round((u.baseStats.crit || 0) * 0.6)),
      leech: u.baseStats.leech || 0,
      trait: firstTrait ? {
        id: firstTrait.id,
        name: firstTrait.name,
        shortDesc: firstTrait.shortDesc,
        desc: firstTrait.desc,
        color: firstTrait.color,
        svgIcon: firstTrait.svgIcon,
        statusId: firstTrait.statusId,
        effect: firstTrait.effect
      } : null,
      uniquePassive: u.uniquePassive || null,
      power: (ContentCatalog && typeof ContentCatalog.rollItemPower === "function")
        ? ContentCatalog.rollItemPower(u.slot, "legendary", rng)
        : null,
      price: Math.round(baseMapGold * 4.2)
    };
  }

  // =========================================================================
  // STANDALONE 2.5D WASD HORDE ENGINE
  // =========================================================================
  class HordeEngine {
    constructor(options = {}) {
      this.rng = options.rng || Math.random;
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
      this.bossDefeated = false;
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
        guardMaxCd: 5.6,
        guardActive: 0,
        counterBuff: 0,
        leechPool: 24,
        lifeFlask: 100,
        speedFlask: 100,
        speedBuff: 0,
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
        focusEnemyId: null
      };

      this.time = 0;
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
        trait: null, secondTrait: null, power: null, price: 25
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
          trait: null, secondTrait: null, power: null, price: 20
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
          trait: null, secondTrait: null, power: null, price: 20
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
        trait: null, secondTrait: null, power: null, price: 20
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
      this.floatingTexts = [];
      this.lootDrops = [];
      this.lootFountain = [];
      this.damageWindow = [];
      this.dmgLog = {};
      this.activeBreakthroughs = {};

      const st = this.getHeroStats();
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
      this.hero.speedFlask = 100;
      this.hero.burnTimer = 0;
      this.hero.poisonTimer = 0;
      this.hero.bleedTimer = 0;
      this.hero.chillTimer = 0;
      this.hero.shockTimer = 0;
      this.hero.sunderTimer = 0;
      this.hero.focusEnemyId = null;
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

      const st = this.getHeroStats();
      this.hero.maxHp = st.maxHp;
      this.hero.hp = st.maxHp;
      this.hero.maxMana = st.maxMana;
      this.hero.mana = clamp(this.hero.mana + st.manaRegen * 2 * dt, 0, st.maxMana);
      this.hero.guardCd = Math.max(0, this.hero.guardCd - dt);
      this.hero.counterBuff = Math.max(0, this.hero.counterBuff - dt);
      this.hero.speedBuff = Math.max(0, this.hero.speedBuff - dt);
      this.hero.shadowStepBuff = Math.max(0, (this.hero.shadowStepBuff || 0) - dt);
      if ((this.hero.frenzyTimer || 0) > 0) {
        this.hero.frenzyTimer -= dt;
        if (this.hero.frenzyTimer <= 0) this.hero.frenzyStacks = 0;
      }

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
      const dummies = (Array.isArray(this.hideoutDummies) && this.hideoutDummies.length > 0)
        ? this.hideoutDummies
        : (this.hideoutDummy ? [this.hideoutDummy] : []);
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
          this.enemies = dummies; // All 1 or 3 dummies active simultaneously for AoE spells, reactions & Item Powers!
          this.hero.atkCd -= dt;
          if (this.hero.atkCd <= 0 && nearestDist <= (st.reach || 185) + 18) {
            if (!this.hero.isMoving) this.hero.facing = nearestDummy.x >= this.hero.x ? 1 : -1;
            this.performBasicAttack(nearestDummy, st);
            this.hero.atkCd = 1 / Math.max(0.45, st.aps);
            nearestDummy.wobble = (this.hero.x <= nearestDummy.x ? 1 : -1) * 0.28;
            nearestDummy.hitRecoilTimer = 0.42;
          }
          for (const slot of this.spellSlots) {
            if (!slot.unlocked || !slot.spellId) continue;
            if (slot.cd > 0) slot.cd = Math.max(0, slot.cd - dt);
            if (slot.cd <= 0 && SPELLS[slot.spellId] && SPELLS[slot.spellId].id !== "heal") {
              this.tryCastSpellSlot(slot, st, nearestDummy);
            }
          }
          this.updateOrbitals(dt, st);
          this.updateSkyMeteors(dt, st);
          this.updateBeams(dt);
          this.updateProjectiles(dt, st);
          this.updatePoisonClouds(dt, st);
          for (const d of dummies) {
            if (d.hp < d.maxHp * 0.5) d.hp = d.maxHp;
          }
          this.enemies = [];
        } else {
          this.hero.atkCd = Math.max(0, this.hero.atkCd - dt);
          this.updateOrbitals(dt, st);
          this.updateProjectiles(dt, st);
          this.updatePoisonClouds(dt, st);
        }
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

    getVendorReferenceLevel() {
      return clamp(Math.round(this.level || 1), 1, MAX_PLAYER_LEVEL);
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
      const playerLvl = this.getVendorReferenceLevel();
      const eco = ContentCatalog?.ECONOMY_V06 || {};
      const itemSlots = eco.VENDOR_ITEM_SLOTS || 10;
      const epicMul = typeof eco.VENDOR_EPIC_CHANCE_MUL === "number" ? eco.VENDOR_EPIC_CHANCE_MUL : 0.18;
      const empMul = typeof eco.VENDOR_EMPOWERED_CHANCE_MUL === "number" ? eco.VENDOR_EMPOWERED_CHANCE_MUL : 0.18;
      const slotCycle = ["weapon", "weapon", "shield", "helmet", "armor", "boots", "amulet", "ring", "ring", null];
      const baseMapGold = this.getBaseMapGold(playerLvl);

      // 10 pełnych przedmiotów dokładnie na poziom gracza (ZERO Legend, min. 5× rzadsze Epiki i Poświaty!)
      for (let i = 0; i < itemSlots; i++) {
        const it = generateItem(tier, slotCycle[i] || null, i >= 5, false, this.rng, {
          difficulty: "normal",
          itemLevel: playerLvl,
          minRare: i >= 6,
          rarityBonus: i >= 8 ? 2 : 0,
          noLegendary: true,
          epicChanceMul: epicMul,
          empoweredChanceMul: empMul
        });
        it.itemLevel = playerLvl;
        it.reqLevel = clamp(playerLvl, 1, MAX_PLAYER_LEVEL);
        const rarPriceMul = it.rarityKey === "epic" ? 2.15 : it.isEmpowered ? 1.85 : 1.15;
        const price = Math.max(115, Math.round(it.price * rarPriceMul));
        stock.push({ id: `v_item_${this.nextId++}`, kind: "item", item: it, price, sold: false });
      }

      // Klejnoty u Zdzisława: poniżej Poz. 25 maks. 1 slot klejnotu; od Poz. 25 — 2 sloty!
      // Wysokie ceny (~2.5× baseMapGold Support, ~3.25× baseMapGold Skill) = ~1 Koszmarna lub 2–3 Normalne mapy!
      const maxGemSlots = playerLvl < 25 ? 1 : (eco.VENDOR_GEM_SLOTS || 2);
      for (let g = 0; g < maxGemSlots; g++) {
        const isSkillOffer = maxGemSlots === 1 ? ((this.vendorRerolls || 0) % 2 === 0) : (g === 0);
        const gemId = isSkillOffer ? this.pickDiscoverableSkill() : this.pickDiscoverableRune();
        const def = isSkillOffer ? SPELLS[gemId] : RUNES[gemId];
        if (!def) continue;
        const gTier = playerLvl >= 18 && this.rng() < 0.22 ? 2 : 1;
        const skillPrice = Math.round(baseMapGold * (gTier === 2 ? 3.50 : 3.25));
        const supPrice = Math.round(baseMapGold * (gTier === 2 ? 2.80 : 2.50));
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
      it.reqLevel = refLvl;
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
    _ensureContracts() {
      const catalog = (ContentCatalog && Array.isArray(ContentCatalog.BOUNTY_CONTRACTS)) ? ContentCatalog.BOUNTY_CONTRACTS : [];
      if (catalog.length === 0) return;
      if (!Array.isArray(this.activeContracts)) this.activeContracts = [];
      // Remove unknown IDs
      this.activeContracts = this.activeContracts.filter((c) => catalog.some((def) => def.id === c.id));
      while (this.activeContracts.length < 3) {
        const pool = catalog.filter((def) => !this.activeContracts.some((c) => c.id === def.id));
        if (pool.length === 0) break;
        const pickDef = pool[Math.floor(this.rng() * pool.length)];
        this.activeContracts.push({ id: pickDef.id, progress: 0, completed: false, claimed: false });
      }
    }

    trackContractProgress(goalType, amount = 1, meta = {}) {
      if (!Array.isArray(this.activeContracts) || this.activeContracts.length === 0) return;
      const catalog = (ContentCatalog && Array.isArray(ContentCatalog.BOUNTY_CONTRACTS)) ? ContentCatalog.BOUNTY_CONTRACTS : [];
      for (const c of this.activeContracts) {
        if (c.completed || c.claimed) continue;
        const def = catalog.find((d) => d.id === c.id);
        if (!def || def.goalType !== goalType) continue;
        const f = def.filter || null;
        if (f) {
          if (f.statusId && meta.statusId !== f.statusId) continue;
          if (f.reactionId && f.reactionId !== "any" && meta.reactionId !== f.reactionId) continue;
          if (f.eventId && meta.eventId !== f.eventId) continue;
          if (typeof f.minMods === "number" && (meta.modCount || 0) < f.minMods) continue;
          if (typeof f.maxPortalsLost === "number" && (meta.portalsLost || 0) > f.maxPortalsLost) continue;
        }
        c.progress = Math.min(def.target, (c.progress || 0) + amount);
        if (c.progress >= def.target) {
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
      const rw = def.reward || {};
      if (rw.gold) this.gold += rw.gold;
      for (let i = 0; i < (rw.gemCount || 0); i++) {
        const isSkill = this.pickRandomGemCategory() === "skill";
        const gid = isSkill ? this.pickDiscoverableSkill() : this.pickDiscoverableRune();
        this.grantGem(isSkill ? "skill" : (RUNES[gid]?.slot || "effect"), gid, true, 1);
      }
      let grantedItem = null;
      if (rw.itemMinRarity) {
        const wantEpic = rw.itemMinRarity === "epic";
        grantedItem = generateItem(this.highestTier, null, true, wantEpic, this.rng, {
          difficulty: this.difficulty,
          itemLevel: this.getVendorReferenceLevel(),
          minRare: true,
          forcedRarityKey: wantEpic ? "epic" : null,
          forceEmpowered: Boolean(rw.empowered)
        });
        grantedItem.reqLevel = Math.min(grantedItem.reqLevel || 1, this.level || 1);
        this.backpack.push(grantedItem);
        this.markUniqueDiscovered(grantedItem);
        if (grantedItem.isEmpowered) this.playSound("empowered_drop");
      }
      // Replace claimed contract with a fresh one!
      this.activeContracts.splice(idx, 1);
      this._ensureContracts();
      this.playSound("contract_complete");
      this.save();
      this.emit("state_changed");
      return { ok: true, def, item: grantedItem };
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
      const bowMoveBonus = weaponClass === "bow" ? 0.15 : 0;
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
      const guardMaxCd = Math.max(2.2, (weaponClass === "sword" ? 4.2 : 5.6) - (this.hasBreakthrough("sword_whirlwind_guard") ? 0.8 : 0));

      // v0.6.0 Clean, modest per-level growth (no free OP crit inflation — PoE Skill Tree will spend skillPoints!)
      const maxHp = Math.round((130 + (this.level - 1) * 14 + gearHp + this.bonuses.maxHpFlat) * hpClassMul * pactHpMul);
      const maxMana = Math.round(18 + (this.level - 1) * 1.5 + gearSpell * 0.45);
      const baseAtk = (12 + (this.level - 1) * 1.8 + gearAtk) * (1 + this.bonuses.atkPct / 100);
      const baseSpell = (12 + (this.level - 1) * 2.0 + gearSpell) * (1 + this.bonuses.spellPct / 100) * spellClassMul * pactSpellMul;

      const shrineFrenzyMul = (this.hero.shrineFrenzyTimer || 0) > 0 ? 1.28 : 1.0;
      const dmgMult = (this.hero.counterBuff > 0 ? 1.35 : 1.0) * (1 + frenzy * 0.06) * pactDmgMul * shrineFrenzyMul;
      const baseAps = 1.50 * (wc.attackSpeedMul || 1.0);
      const aps = baseAps
        * (1 + this.bonuses.apsPct / 100 + frenzy * 0.08 + (this.hasBreakthrough("daggers_blood_tempo") ? 0.12 : 0))
        * (this.hero.speedBuff > 0 ? 1.45 : 1.0)
        * ((this.hero.hasteCrystalBuff || 0) > 0 ? 1.25 : 1.0)
        * shrineFrenzyMul;
      const bowUniqueMove = (wpn?.uniqueId === "skeletal_sovereign_bow" && this.hero.isMoving) ? 0.18 : 0;
      const moveBonus = bowMoveBonus
        + daggerMoveBonus
        + bowUniqueMove
        + (gearMove / 100)
        + (this.hero.shadowStepBuff > 0 ? 0.35 : 0)
        + ((this.hero.critSpeedBuff || 0) > 0 ? 0.10 : 0)
        + ((this.hero.hasteCrystalBuff || 0) > 0 ? 0.28 : 0)
        + frenzy * 0.04
        - (this.hasBreakthrough("juggernaut_oath") ? 0.12 : 0);
      const chillMul = this.hero.chillTimer > 0 ? 0.72 : 1.0;
      const moveSpeed = 335 * Math.max(0.55, 1 + this.bonuses.movePct / 100 + moveBonus) * (this.hero.speedBuff > 0 ? 1.42 : 1.0) * chillMul;
      const wcCritBonus = Math.min(8, wc.damageScale?.critBonus || 0);
      const wcCritDmg = wc.damageScale?.critDmgBonus || 0;
      const torchCrit = this.hero.inTorchLight ? 8 : 0;
      const critChance = clamp((5 + gearCrit + wcCritBonus + this.bonuses.critFlat + pactCritFlat + torchCrit + (this.hero.counterBuff > 0 ? 10 : 0)) / 100, 0.05, 0.85);
      const critMult = 1.65 + (this.bonuses.critDmgPct + wcCritDmg + pactCritDmg) / 100;
      const sunderPenalty = this.hero.sunderTimer > 0 ? 0.14 : 0;
      const pactArmorMod = (this.hasBreakthrough("juggernaut_oath") ? 0.20 : 0) - (this.hasBreakthrough("arcane_frenzy") ? 0.25 : 0) + ((this.hero.shrineBastionTimer || 0) > 0 ? 0.22 : 0);
      const dmgReduction = clamp((gearArmor / 100) + pactArmorMod - sunderPenalty, -0.25, 0.72);
      const leech = clamp((gearLeech + this.bonuses.leechPct + pactLeech) / 100, 0, 0.28);
      const cdrPct = clamp(gearCdr + (this.bonuses.cdrPct || 0) + pactCdr + (totals.playerCdrBonus || 0) + ((this.hero.hasteCrystalBuff || 0) > 0 ? 20 : 0), 0, 62);

      const reach = weaponClass === "bow" ? 690
        : weaponClass === "staff" ? 650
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
        dmgReduction,
        evasionPct,
        leech,
        cdrPct,
        reactionDmgMul: this.hasBreakthrough("staff_overload_surge") ? 1.35 : 1.0,
        dmgTakenMul: this.hasBreakthrough("glass_cannon") ? 1.30 : 1.0,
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
      this.bossDefeated = false;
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

      const st = this.getHeroStats();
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
      this.hero.counterBuff = 0;
      this.hero.lifeFlask = 100;
      this.hero.speedFlask = 100;
      this.hero.speedBuff = 0;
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
      this.hero.focusEnemyId = null;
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

      const st = this.getHeroStats();
      this.hero.maxHp = st.maxHp;
      this.hero.maxMana = st.maxMana;
      this.hero.hp = clamp(this.hero.hp + st.maxHp * 0.0015 * dt, 0, st.maxHp); // light out-of-combat regen
      this.hero.mana = clamp(this.hero.mana + st.manaRegen * dt, 0, st.maxMana);
      // PoE-style Life Leech rate cap: max 16% MaxHP healed per second from Leech!
      const maxLeechPerSec = st.maxHp * 0.16;
      this.hero.leechPool = Math.min(maxLeechPerSec, (this.hero.leechPool || 0) + maxLeechPerSec * dt);

      // Cooldowns & timers
      this.hero.guardCd = Math.max(0, this.hero.guardCd - dt);
      this.hero.guardActive = Math.max(0, this.hero.guardActive - dt);
      this.hero.counterBuff = Math.max(0, this.hero.counterBuff - dt);
      this.hero.speedBuff = Math.max(0, this.hero.speedBuff - dt);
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
      this.updateLootFountain(dt);
      this.updateLootDrops(dt);
      this.updateParticles(dt);

      // Victory delay
      if (this._victoryTimer > 0) {
        this._victoryTimer -= dt;
        if (this._victoryTimer <= 0 && this.bossDefeated) {
          if (this.lootFountain.length > 0) this.updateLootFountain(99);
          while (this.lootDrops.length > 0) this.collectLoot(this.lootDrops.pop());
          // Track flawless modded map contract!
          this.trackContractProgress("map_clear_modded_flawless", 1, {
            modCount: (this.mapMods || []).length,
            portalsLost: this.portalsLostThisMap || 0
          });
          this.state = "map_complete";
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
        if (Math.abs(mx) > 0.05) {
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

      // Auto-Attack nearest enemy (or nearby destructible Totem!) in weapon reach
      this.hero.atkCd -= dt;
      if (this.hero.atkCd > 0) return;

      const target = this.pickTarget();
      if (!target) return;

      const reach = st.reach || (st.isStaff ? 650 : 185);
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
        if (lz.life <= 0) {
          this.enemyLasers.splice(i, 1);
          continue;
        }
        const prog = clamp(lz.age / Math.max(0.05, lz.maxLife), 0, 1);
        const curAngle = lz.startAngle + (lz.endAngle - lz.startAngle) * prog;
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
            const dealt = this.damageHero(lz.dmg || 16, "lightning", true, false, lz.sourceEnemy || null);
            if (this.state !== "running" && this.state !== "altar") return;
            if (dealt > 0) {
              this.hero.shockTimer = Math.max(this.hero.shockTimer || 0, 2.8);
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
      this.hero.attackCount++;
      const isHeavy = this.hero.attackCount % 3 === 0;
      const wClass = st.weaponClass || "sword";
      const hasRicochet = this.hasTrait("ricochet_barrage");
      const bounces = hasRicochet ? 2 : 0;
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
          color: isHeavy ? "#fda4af" : "#f43f5e",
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
          life: 0.34,
          maxLife: 0.34
        });
        this.spawnBurst(slamX, slamY, isMomentum ? "#f97316" : "#f59e0b", isMomentum ? 15 : isHeavy ? 11 : 7);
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
              applySunder: isMomentum ? 2 : (isHeavy ? 1 : 0),
              applyStun: isMomentum ? 1.15 : (isHeavy ? 0.95 : 0)
            }, st);
            const pushDir = e.x >= this.hero.x ? 1 : -1;
            e.vx += pushDir * (isMomentum ? 165 : isHeavy ? 135 : 95);
            if (res.crit) anyCrit = true;
          }
        }
        if (aftershockCard && (isHeavy || isMomentum)) {
          this.aftershocks.push({ x: slamX, y: slamY, radius: slamRadius * 0.95, dmg: Math.round(st.attackDmg * dmgMult * 0.85), timer: 0.45 });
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
          color: crimsonArc ? "#fb7185" : isHeavy ? "#fde047" : "#f8fafc",
          life: 0.22,
          maxLife: 0.22
        });

        let hits = 0;
        const maxTargets = crimsonArc ? 17 : 14;
        const bleedChance = crimsonArc ? 0.30 : 0;
        const swordDmgMul = isHeavy ? 1.50 : 1.15;
        for (const e of [...this.enemies]) {
          const dx = (e.x - this.hero.x) * this.hero.facing;
          const dy = Math.abs(e.y - this.hero.y);
          if (dx >= -54 && dx <= cleaveRange && dy <= (crimsonArc ? 152 : 126) && hits < maxTargets) {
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

      // 4. Rozpadlina Jadu (venom_fissure_hit): every 3rd basic attack spawns a toxic acid fissure at target!
      if (this.hasItemPower("venom_fissure_hit") && this.hero.attackCount % 3 === 0 && primary) {
        const pScale = this.getItemPowerScale("venom_fissure_hit");
        const fx = primary.x;
        const fy = primary.y;
        const rad = Math.round(125 * (st.aoeMult || 1));
        const dps = Math.max(8, Math.round(Math.max(st.attackDmg, st.spellPower) * 0.72 * pScale));
        this.spawnVfxSprite("acid_fissure", fx, fy - 12, { radius: rad * 1.15, life: 0.50 });
        this.poisonClouds.push({ x: fx, y: fy - 8, radius: rad, dps, life: 3.6, maxLife: 3.6, tick: 0 });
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
      if (!castOpts.forceFreeCast && !castOpts.isEcho && this.hero.mana < spell.manaCost) return false;

      const skGem = this.getGemByUid(slot.skillUid);
      const skillT = clamp(skGem ? (skGem.tier || 1) : 1, 1, MAX_GEM_TIER);
      const skillQual = clamp(skGem ? (skGem.quality || 0) : 0, 0, 25);
      const skillQualMul = 1 + (skillQual / 5) * 0.03; // +3% DMG per 5% quality (up to +12% at 20%, +15% Awakened)
      const sups = this.getSlotSupportGems(slot);

      // Aggregate ALL 3 universal support sockets with v0.6.1 diminishing returns soft-cap (>2.0×) + v0.8.0 Gem Quality!
      let mult = (1 + (skillT - 1) * 0.16) * skillQualMul * (castOpts.bonusDmgMul || 1.0);
      let aoeBonus = 1.0;
      let multiAdd = 0;
      let chainAdd = 0;
      let delOrbitMaxT = 0;
      let novaBonus = 0;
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
          case "del_single":
            mult *= 1 + (0.16 + t * 0.10) * qMul;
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
        }
      }
      // v0.6.1 Diminishing returns soft-cap so triple-support combos feel strong without breaking the game!
      if (mult > 2.0) mult = 2.0 + (mult - 2.0) * 0.55;
      if (castOpts.isEcho) mult *= 0.72;

      const fullCd = this.getEffectiveSpellCd(slot, st);
      if (!castOpts.forceFreeCast && !castOpts.isEcho) {
        slot.maxCd = fullCd;
        slot.cd = fullCd;
        this.hero.mana = Math.max(0, this.hero.mana - spell.manaCost);
      }
      slot.lastProcAt = this.time;

      const rawDmg = Math.max(2, Math.round(st.spellPower * spell.scale * mult));

      if (shieldPct > 0) {
        this.hero.barrier = Math.min(this.hero.maxHp * 0.35, this.hero.barrier + Math.round(this.hero.maxHp * Math.min(0.18, shieldPct)));
      }

      // Unique Skill 10: Tarcza Odnowy (heal) — T2..T5 Evolutions!
      if (spell.id === "heal") {
        const healAmt = Math.round(this.hero.maxHp * (0.14 + skillT * 0.03 + Math.min(0.12, leechBonus)));
        this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + healAmt);
        const barrierMul = skillT >= 2 ? 0.55 : 0.42;
        if (skillT >= 5) {
          this.hero.barrier = Math.round(this.hero.maxHp * 0.35);
        } else {
          this.hero.barrier = Math.min(this.hero.maxHp * 0.35, this.hero.barrier + Math.round(healAmt * barrierMul));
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
                this.damageEnemy(e, aegisDmg, { element: "lightning", source: "spell", spellId: "heal", spellName: spell.name }, st);
              }
            }
          }
        }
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

      const opts = {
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
        goldBonus
      };

      const pierceMul = hasPierce ? (1.10 + Math.min(5, pierceTierSum) * 0.10) : 1.0;

      // Delivery Override: Orbita Energii (del_orbit) OR Signature Skill: Wirujące Ostrza (orbit_blades)
      if (spell.id === "orbit_blades" || delOrbitMaxT > 0) {
        const slotIdx = Number.isInteger(slot.slotIdx) ? slot.slotIdx : Math.max(0, this.spellSlots.indexOf(slot));
        const ownerSlotId = slot.ownerSlotId || `slot_${slotIdx}`;
        const isOrbitBlades = spell.id === "orbit_blades";
        const baseBlades = isOrbitBlades
          ? (skillT >= 5 ? 6 : skillT >= 4 ? 5 : skillT >= 2 ? 4 : 3)
          : (delOrbitMaxT >= 3 ? 4 : 3);
        const count = isOrbitBlades
          ? Math.min(6, baseBlades + (delOrbitMaxT > 0 ? 1 : 0) + multiAdd)
          : Math.min(5, baseBlades + multiAdd);
        const radius = Math.round(((isOrbitBlades ? (132 + (skillT >= 3 ? 28 : 0)) : 152) + (hasNova ? novaBonus * 0.65 : 0)) * st.aoeMult * aoeBonus);
        const dur = isOrbitBlades ? (3.6 + (skillT >= 3 ? 0.8 : 0)) : 3.6;
        const angSpd = isOrbitBlades
          ? (5.2 * (skillT >= 2 ? 1.22 : 1.0) * (delOrbitMaxT > 0 ? 1.15 : 1.0))
          : 4.2;
        const bladeDmg = Math.max(2, Math.round(rawDmg * (isOrbitBlades ? 0.40 : 0.28) * pierceMul));
        const hitIcd = isOrbitBlades ? 0.22 : 0.25;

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
            orb.hitIcd = hitIcd;
            orb.life = dur;
            orb.maxLife = dur;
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
              hitIcd,
              life: dur,
              maxLife: dur,
              hitCdMap: new Map(),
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
        // Synergy: del_chain arcs lightning/blade bolts to nearby enemies on cast!
        if (chainAdd > 0) {
          this._castBonusChainBolts(this.hero.x, this.hero.y - 44, chainAdd, Math.max(2, Math.round(rawDmg * 0.55 * pierceMul)), spell.color, opts, st, mainTarget);
        }
      } else if (spell.id === "meteor_rain") {
        // Signature Skill: Deszcz Meteorów — T2 (+2 meteors, +18% rad), T3 (Fire Craters 2.6s), T4 (+1 meteor, -25% delay), T5 (Apocalypse Giant Meteor 1.65x rad / 1.9x dmg)!
        const tierExtraMeteors = (skillT >= 2 ? 2 : 0) + (skillT >= 4 ? 1 : 0);
        const count = Math.min(11, 2 + skillT + tierExtraMeteors + multiAdd);
        const radMul = skillT >= 2 ? 1.18 : 1.0;
        const impactRad = Math.round((130 + (hasNova ? 48 + novaBonus * 0.5 : 0)) * radMul * st.aoeMult * aoeBonus);
        const meteorDmg = Math.round(rawDmg * 0.85 * pierceMul);
        const delayScale = skillT >= 4 ? 0.75 : 1.0;
        for (let m = 0; m < count; m++) {
          const isApoc = (skillT >= 5 && m === count - 1);
          const picked = this.enemies.length > 0 ? this.enemies[Math.floor(this.rng() * this.enemies.length)] : mainTarget;
          const tx = clamp((picked ? picked.x : mainTarget.x) + (this.rng() - 0.5) * 120, ARENA_BOX.minX + 36, ARENA_BOX.maxX - 36);
          const ty = clamp((picked ? picked.y : mainTarget.y) + (this.rng() - 0.5) * 70, ARENA_BOX.minY + 20, ARENA_BOX.maxY - 20);
          const dly = (0.25 + m * 0.13) * delayScale + (isApoc ? 0.14 : 0);
          this.skyMeteors.push({
            x: tx, y: ty,
            delay: dly,
            maxDelay: dly,
            radius: Math.round(impactRad * (isApoc ? 1.65 : 1.0)),
            dmg: Math.round(meteorDmg * (isApoc ? 1.9 : 1.0)),
            leaveFireCrater: skillT >= 3,
            isApocalypse: isApoc,
            chainJumps: chainAdd > 0 ? Math.min(6, chainAdd) : 0,
            color: isApoc ? "#fde047" : spell.color,
            opts
          });
        }
      } else if (spell.id === "light_beam") {
        // Signature Skill: Promień Światła — T2 (+35% width, +15% dmg), T3 (reverse beam 180°), T4 (Burn), T5 (triple fan + reverse + Solar Nova)!
        const tierExtraBeams = skillT >= 5 ? 2 : 0;
        const count = Math.min(9, 1 + tierExtraBeams + multiAdd);
        const baseAng = Math.atan2((mainTarget.y - 36) - (this.hero.y - 46), mainTarget.x - this.hero.x);
        const beamLen = 1550;
        const beamHalfW = Math.round(40 * (skillT >= 2 ? 1.35 : 1.0) * (hasPierce ? 1.22 : 1.0) * st.aoeMult * aoeBonus);
        const beamDmg = Math.round(rawDmg * pierceMul * (skillT >= 2 ? 1.15 : 1.0));
        const fireBeam = (ang) => {
          const x1 = this.hero.x + Math.cos(ang) * 20;
          const y1 = this.hero.y - 44 + Math.sin(ang) * 20;
          const x2 = x1 + Math.cos(ang) * beamLen;
          const y2 = y1 + Math.sin(ang) * beamLen;
          this.beams.push({ x1, y1, x2, y2, width: beamHalfW * 1.15, color: spell.color, life: 0.36, maxLife: 0.36 });
          for (const e of [...this.enemies]) {
            const dLine = this._pointToSegDist(e.x, e.y - e.size * 0.35, x1, y1, x2, y2);
            if (dLine <= beamHalfW + e.size * 0.28) {
              this.damageEnemy(e, beamDmg, opts, st);
            }
          }
          for (const tm of [...this.totems]) {
            if (this._pointToSegDist(tm.x, tm.y - 28, x1, y1, x2, y2) <= beamHalfW + 28) {
              this.damageTotem(tm, beamDmg);
            }
          }
        };
        for (let i = 0; i < count; i++) {
          const spread = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * 0.42;
          fireBeam(baseAng + spread);
        }
        // T3: Krzyż Światła — additional reverse beam (180°)!
        if (skillT >= 3) {
          fireBeam(baseAng + Math.PI);
        }
        // T5 Sąd Niebios OR Synergy del_nova unleashes a 360° Solar Nova ring around hero!
        if (hasNova || skillT >= 5) {
          const rad = Math.round((185 + novaBonus) * st.aoeMult * aoeBonus);
          const cx = this.hero.x, cy = this.hero.y - 25;
          const novaDmg = Math.round(rawDmg * 0.62 * pierceMul);
          if (skillT >= 5) this.spawnVfxSprite("fire_wave", cx, cy, { radius: rad * 1.12, life: 0.62 });
          else this.particles.push({ kind: "ring", x: cx, y: cy, radius: 20, maxRadius: rad, color: "#fcd34d", spellId: spell.id, life: 0.36, maxLife: 0.36 });
          this.spawnBurst(cx, cy, "#fde047", 12);
          for (const e of [...this.enemies]) {
            if (dist(cx, cy, e.x, e.y - 25) <= rad) this.damageEnemy(e, novaDmg, opts, st);
          }
          this.damageTotemsInArea(cx, cy, rad, novaDmg);
        }
        // Synergy: del_chain fires jumping solar bolts across enemies!
        if (chainAdd > 0) {
          this._castBonusChainBolts(this.hero.x, this.hero.y - 44, chainAdd, Math.max(2, Math.round(rawDmg * 0.55 * pierceMul)), "#fde047", opts, st, mainTarget);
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
            life: 1.75
          });
        }
        // T5 Krwawy Żniwiarz OR Synergy del_nova unleashes a 360° Blood Nova (corpse_boom sheet) around hero!
        if (hasNova || skillT >= 5) {
          const rad = Math.round((195 + novaBonus) * st.aoeMult * aoeBonus);
          const cx = this.hero.x, cy = this.hero.y - 25;
          const novaDmg = Math.round(rawDmg * 0.65 * pierceMul);
          if (skillT >= 5) this.spawnVfxSprite("corpse_boom", cx, cy, { radius: rad * 1.12, life: 0.66 });
          else this.particles.push({ kind: "ring", x: cx, y: cy, radius: 20, maxRadius: rad, color: "#e11d48", spellId: spell.id, life: 0.38, maxLife: 0.38 });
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
        if (spell.id === "splash" && skillT >= 5) {
          this.spawnVfxSprite("frost_nova", cx, cy, { radius: radius * 1.15, life: 0.82 });
        } else {
          this.particles.push({ kind: "ring", x: cx, y: cy, radius: 22, maxRadius: radius, color: spell.color, spellId: spell.id, life: 0.72, maxLife: 0.72 });
        }
        this.spawnBurst(cx, cy, spell.color, 14);
        this.triggerShake(0.11, 3.5);
        this.playSound("death_boom");
        let novaHits = 0;
        for (const e of [...this.enemies]) {
          if (dist(cx, cy, e.x, e.y - 25) <= radius) {
            novaHits++;
            this.damageEnemy(e, novaDmg, opts, st);
            if (spell.id === "arcane_nova") e.vx += (e.x >= cx ? 1 : -1) * (hasPierce ? 240 : 185);
          }
        }
        this.damageTotemsInArea(cx, cy, radius, novaDmg);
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
              aoeRadius: radPierce ? 0 : 68 * st.aoeMult * aoeBonus
            });
          }
        }
        // Synergy: del_chain fires jumping bolts from the nova epicenter!
        if (chainAdd > 0) {
          this._castBonusChainBolts(cx, cy - 12, chainAdd, Math.max(2, Math.round(rawDmg * 0.55 * pierceMul)), spell.color, opts, st, mainTarget);
        }
      } else if (chainAdd > 0 || (spell.id === "spark" && !hasExplicitDelivery)) {
        // Chain Lightning — T2 (+2 jumps, +25% range), T3 (2 parallel forks), T4 (final target Lightning Burst 130px 75%), T5 (+4 jumps & 35% per-hit burst)!
        const baseJumps = spell.id === "spark" ? (skillT * 2 + (skillT >= 5 ? 4 : skillT >= 2 ? 2 : 0)) : 0;
        const jumps = Math.min(18, 2 + baseJumps + chainAdd + multiAdd);
        const jumpRange = (spell.id === "spark" && skillT >= 2) ? 475 : 380;
        const forks = (spell.id === "spark" && skillT >= 3) ? 2 : 1;
        const chainDmg = Math.round(rawDmg * pierceMul);
        for (let f = 0; f < forks; f++) {
          const hitSet = new Set();
          let curr = mainTarget;
          if (f === 1 && this.enemies.length > 1) {
            const alt = this.enemies.find((e) => e.id !== mainTarget.id && e.hp > 0);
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
      } else {
        // Projectile spells: Kula Ognia (T2..T5), Kula Trucizny (T2..T5), or any spell with del_single / del_multi / del_pierce!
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
            spawnPoisonPool: spell.id === "poison_orb",
            poolRadiusMul: poolRadMul,
            poolDuration: poolDur,
            poolApplySunder: spell.id === "poison_orb" && skillT >= 4,
            fireShrapnel: spell.id === "fireball" && skillT >= 4,
            aoeRadius: (spell.element === "fire" ? 105 * fbRadMul : spell.id === "poison_orb" ? 110 * poolRadMul : 52) * st.aoeMult * aoeBonus
          });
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
          // Synergy: del_chain on meteor_rain arcs magma-lightning bolts from each crater!
          if ((m.chainJumps || 0) > 0) {
            this._castBonusChainBolts(m.x, m.y - 18, m.chainJumps, Math.max(2, Math.round(m.dmg * 0.48)), m.color || "#fb923c", m.opts || {}, st, null);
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

    spawnHeroProjectile(target, cfg) {
      const sx = Number.isFinite(cfg.startX) ? cfg.startX : (this.hero.x + this.hero.facing * 26);
      const sy = Number.isFinite(cfg.startY) ? cfg.startY : (this.hero.y - 46);
      const ang = Number.isFinite(cfg.angle) ? cfg.angle : Math.atan2((target.y - 36) - sy, target.x - sx);
      this.projectiles.push({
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
        boneSpikeOnHit: Boolean(cfg.boneSpikeOnHit),
        sprite: cfg.sprite || null,
        hitIds: new Set(),
        aoeRadius: cfg.aoeRadius || 0,
        life: cfg.life || 2.8,
        opts: cfg
      });
    }

    // =========================================================================
    // v0.5.0 2-3 MINUTE DENSE WAVE DIRECTOR + RUNIC SPAWN RIFTS + 6 PHYSICAL EVENTS
    // =========================================================================
    updateWaveDirector(dt) {
      if (this.bossDefeated || this.breach) return;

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
      const dmgScale = (1 + d * 0.048) * Math.pow(1.022, d);
      const xpScale = (1 + d * 0.058) * (diff.xpMul || 1.0);
      const archXpRatio = (arch.xp || 8) / 8;

      const baseNormalDmg = 9.9 + Math.min(5.0, d * 0.99);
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
        dmg = 29 * dmgScale * totals.mobDmg;
        speed = 96 * (1 + Math.min(0.24, d * 0.005)) * totals.mobSpeed;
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
      const beh = arch.behavior || null;
      const customHp = extra.hp ? Math.round(extra.hp) : s.hp;
      const resolvedRole = extra.role || arch.role;
      const enemy = {
        id: this.nextId++,
        key: arch.key,
        name: extra.name || arch.name,
        role: resolvedRole,
        tacticalRole: extra.tacticalRole || arch.tacticalRole || resolvedRole,
        rarity,
        mLvl: extra.mLvl || s.mLvl || this.getMapMonsterLevel(this.tier, this.difficulty),
        isExpansion: Boolean(EXPANSION_ENEMIES[arch.key]),
        sprites: arch.sprites || null,
        behavior: beh,
        x: sx, y: sy, vx: 0,
        lastX: sx, lastY: sy,
        flankSign: this.rng() < 0.5 ? -1 : 1,
        flankAngle: 0.34 + this.rng() * 0.44,
        flankShiftTimer: 2.2 + this.rng() * 2.6,
        enteredArena: alreadyInside,
        facing: sx < this.hero.x ? 1 : -1,
        hp: customHp, maxHp: customHp,
        es: s.es, maxEs: s.maxEs, esRegenDelay: 0,
        dmg: extra.dmg || s.dmg, speed: extra.speed || s.speed,
        range: extra.range || arch.range,
        atkCd: extra.atkCd || arch.atkCd,
        atkTimer: 0.6 + this.rng() * 0.8,
        armor: extra.armor !== undefined ? extra.armor : s.armor,
        size: extra.size || s.size, xp: s.xp,
        mods: s.mods,
        projColor: (beh && beh.projColor) || arch.projColor || null,
        projSpeed: (beh && beh.projSpeed) || arch.projSpeed || 260,
        projSprite: (beh && beh.projectileSprite) ? "img/projectiles/arrow01.png" : null,
        statusOnHit: arch.statusOnHit || (s.mods.find((m) => m.statusOnHit)?.statusOnHit) || null,
        allyHasteAura: Boolean(arch.allyHasteAura || s.mods.some((m) => m.id === "haste_aura")),
        hasTelegraph: Boolean(arch.hasTelegraph || rarity === "boss"),
        telegraphTimer: rarity === "boss" ? 3.8 : 5.2,
        bossSigTimer: rarity === "boss" ? 5.6 : 0,
        bossSigIndex: 0,
        summonTimer: 6.0,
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
        anim: "idle", animTimer: this.rng(), hitFlash: 0,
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
      const biome = this.getBiome();
      const b = biome.boss;
      const rawBx = clamp(this.hero.x + (this.hero.x > WORLD_W * 0.5 ? -460 : 460), ARENA_BOX.minX + 180, ARENA_BOX.maxX - 180);
      const rawBy = clamp(this.hero.y, ARENA_BOX.minY + 90, ARENA_BOX.maxY - 90);
      const safeBoss = this.resolveObstacleCollision(rawBx, rawBy, 64, { ignoreCages: true });
      const bx = safeBoss.x;
      const bossSummonKey = b.summons || biome.mobs[0];
      const boss = this.spawnEnemy(bossSummonKey, "boss", bx, safeBoss.y, {
        name: b.name, range: 195, atkCd: 2.0, size: 255, bossData: b
      });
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
            this.spawnGoldDrop(h.x, h.y, Math.round(16 * (1 + (handMLvl - 1) * 0.12)));
            const forgeAmt = 1 + (this.rng() < 0.45 ? 1 : 0);
            if (this.rng() < 0.5) this.spawnEmberDrop(h.x - 16, h.y - 8, forgeAmt);
            else this.spawnEssenceDrop(h.x + 16, h.y - 8, forgeAmt);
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

    // v0.8.0 Juiced Scaling Breach Reward Calculator (shared by Breach 2.0 & Altar Breach!)
    computeBreachRewards(kills = 0, handsCollected = 0) {
      const totals = this.getMapTotals();
      const breachMLvl = this.getMapMonsterLevel(this.tier, this.difficulty);
      const activeModsCount = (this.mapMods || []).length;
      const rarityBonus = this.mapRarity === "cursed" ? 0.55 : this.mapRarity === "rare" ? 0.30 : this.mapRarity === "magic" ? 0.15 : 0;
      const diffBonus = this.difficulty === "nightmare" ? 0.40 : this.difficulty === "hard" ? 0.20 : 0;
      const juiceMul = 1 + activeModsCount * 0.18 + rarityBonus + diffBonus;
      const score = (Math.max(0, kills) + Math.max(0, handsCollected) * 6) * juiceMul;

      let rankId = "bronze";
      let rankLabel = "Brązowy Wyłom";
      let rankColor = "#d97706";
      let itemCount = 1;
      let extraRarityBonus = 3;
      let gemChance = 0.12;
      let baseEmbers = 3;
      let baseEssence = 3;

      if (score >= 55) {
        rankId = "abyss";
        rankLabel = "WYŁOM OTCHŁANI";
        rankColor = "#f59e0b";
        itemCount = 3;
        extraRarityBonus = 14;
        gemChance = 0.55;
        baseEmbers = 11;
        baseEssence = 10;
      } else if (score >= 34) {
        rankId = "gold";
        rankLabel = "Złoty Wyłom";
        rankColor = "#facc15";
        itemCount = 2;
        extraRarityBonus = 9;
        gemChance = 0.38;
        baseEmbers = 7;
        baseEssence = 7;
      } else if (score >= 18) {
        rankId = "silver";
        rankLabel = "Srebrny Wyłom";
        rankColor = "#cbd5e1";
        itemCount = 2;
        extraRarityBonus = 5;
        gemChance = 0.24;
        baseEmbers = 5;
        baseEssence = 4;
      }

      const goldMult = 1 + Math.min(0.85, ((totals.lootBonus || 0) + (totals.goldBonus || 0)) / 100 * 0.55);
      const totalGold = Math.round((42 + kills * 2.8 + handsCollected * 14) * juiceMul * (1 + (breachMLvl - 1) * 0.085) * goldMult);
      const emberBonusMul = totals.emberBonusMul || 1.0;
      const essenceBonusMul = totals.essenceBonusMul || 1.0;
      const embers = Math.max(2, Math.round(baseEmbers * (1 + (this.tier - 1) * 0.06) * Math.min(2.2, juiceMul * 0.78) * emberBonusMul));
      const essence = Math.max(2, Math.round(baseEssence * (1 + (this.tier - 1) * 0.06) * Math.min(2.2, juiceMul * 0.78) * essenceBonusMul));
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
        // v0.8.0 Forge Currencies on every Physical Event!
        const evEmbers = Math.max(2, Math.round((3 + this.tier * 0.35) * mult * (totals.emberBonusMul || 1)));
        const evEssence = Math.max(2, Math.round((2.5 + this.tier * 0.30) * mult * (totals.essenceBonusMul || 1)));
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

    // Active Tactical Controls
    triggerGuard() {
      if (this.state !== "running" && this.state !== "altar") return false;
      if (this.hero.guardCd > 0) return false;
      const st = this.getHeroStats();
      this.hero.guardMaxCd = st.guardMaxCd || 5.6;
      this.hero.guardCd = this.hero.guardMaxCd;
      this.hero.guardActive = 0.95;
      this.hero.counterBuff = 3.2;
      const swordShieldBonus = (st.weaponClass === "sword" && this.equipment.shield?.offhandSubtype === "shield") ? 0.12 : 0.08;
      this.hero.barrier = Math.min(this.hero.maxHp * 0.35, this.hero.barrier + Math.round(this.hero.maxHp * swordShieldBonus));
      // Daggers Class Passive OR shadow_step trait: Shadow Step speed burst on Guard!
      if (st.weaponClass === "daggers" || this.hasTrait("shadow_step")) {
        this.hero.shadowStepBuff = 2.5;
        this.addFloatingText(this.hero.x, this.hero.y - 135, "💨 KROK CIENIA (+35% BIEGU)!", "#38bdf8", 17, 1.3);
      }
      if (this.equipment.weapon?.uniqueId === "shadow_gargoyle_fangs") {
        this.hero.guaranteedCrits = 3;
        this.addHeroFrenzy(2, 4.0);
      }
      this.setHeroAnim("guard", 0.45);
      this.playSound("block");
      this.triggerShake(0.18, 5);

      const isMagmaShield = this.equipment.shield?.uniqueId === "magma_colossus_aegis";
      const whirlwindGuard = this.hasBreakthrough("sword_whirlwind_guard");
      const guardRad = whirlwindGuard ? 245 : 235;
      this.particles.push({ kind: "ring", x: this.hero.x, y: this.hero.y - 25, radius: 24, maxRadius: guardRad, color: whirlwindGuard ? "#fb923c" : isMagmaShield ? "#fb923c" : "#facc15", life: 0.35, maxLife: 0.35 });
      const dmg = Math.round(st.attackDmg * (whirlwindGuard ? 1.60 : 0.9));
      for (const e of [...this.enemies]) {
        if (dist(this.hero.x, this.hero.y, e.x, e.y) <= guardRad) {
          e.vx += (e.x >= this.hero.x ? 1 : -1) * 280;
          if (e.rarity !== "boss") e.stunTimer = Math.max(e.stunTimer, 1.25);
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

      this.damageTotemsInArea(this.hero.x, this.hero.y, guardRad, dmg);
      this.damageCageSegmentsInArea(this.hero.x, this.hero.y, guardRad + 60, 99, st);
      this._checkMeleeBarrels(this.hero.x, this.hero.y, guardRad, st);
      this.fireTrigger("trig_guard", st, this.pickTarget());
      this.addFloatingText(this.hero.x, this.hero.y - 115, whirlwindGuard ? "⚔️ WIRUJĄCY BASTION (360°)!" : "🛡️ TARCZA + KONTRATAK (+35% DMG)!", "#facc15", 20, 1.4);
      return true;
    }

    useLifeFlask() {
      if (this.hero.lifeFlask < 50) {
        this.addFloatingText(this.hero.x, this.hero.y - 105, "Zabij więcej wrogów, aby naładować miksturę!", "#94a3b8", 16, 1.2);
        return false;
      }
      this.hero.lifeFlask = Math.max(0, this.hero.lifeFlask - 50);
      const heal = Math.round(this.hero.maxHp * 0.60);
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + heal);
      this.hero.barrier = Math.min(this.hero.maxHp * 0.35, this.hero.barrier + Math.round(this.hero.maxHp * 0.08));
      this.hero.burnTimer = 0;
      this.hero.poisonTimer = 0;
      this.hero.bleedTimer = 0;
      this.setHeroAnim("potion", 0.42);
      this.playSound("potion");
      this.addFloatingText(this.hero.x, this.hero.y - 110, `🧪 +${heal} ŻYCIA!`, "#4ade80", 22, 1.3);
      this.spawnBurst(this.hero.x, this.hero.y - 38, "#4ade80", 14);
      return true;
    }

    useSpeedFlask() {
      if (this.hero.speedFlask < 50) return false;
      this.hero.speedFlask = Math.max(0, this.hero.speedFlask - 50);
      this.hero.speedBuff = 6.0;
      if (this.hasTrait("shadow_step")) this.hero.shadowStepBuff = 2.5;
      this.setHeroAnim("dash", 0.36);
      this.playSound("potion");
      this.addFloatingText(this.hero.x, this.hero.y - 110, "⚡ PRZYSPIESZENIE (+45% RUCH I ATAK)!", "#38bdf8", 20, 1.5);
      this.spawnBurst(this.hero.x, this.hero.y - 35, "#38bdf8", 14);
      // v0.5.5 Item Power: Krwawa Fala Pędu (blood_nova_dash)
      if (this.hasItemPower("blood_nova_dash")) {
        const st = this.getHeroStats();
        const pScale = this.getItemPowerScale("blood_nova_dash");
        const rad = Math.round(235 * (st.aoeMult || 1));
        const bDmg = Math.round(Math.max(st.attackDmg, st.spellPower) * 1.55 * pScale);
        const healAmt = Math.round(this.hero.maxHp * 0.06);
        this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + healAmt);
        this.spawnVfxSprite("corpse_boom", this.hero.x, this.hero.y - 26, { radius: rad * 1.14, life: 0.84 });
        this.spawnBurst(this.hero.x, this.hero.y - 26, "#e11d48", 16);
        this.triggerShake(0.16, 5);
        this.playSound("death_boom");
        for (const e of [...this.enemies]) {
          if (dist(this.hero.x, this.hero.y, e.x, e.y) <= rad) {
            this.damageEnemy(e, bDmg, { element: "blood", applyBleed: true, source: "power_blood_nova" }, st);
          }
        }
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
        power_chain_lightning: "chain_lightning_crit",
        power_fire_wave: "guard_fire_wave",
        power_corpse_boom: "corpse_explosion_30",
        power_volley: "bonus_volley_2",
        power_orbit_blades: "orbiting_blades_proc",
        power_blood_nova: "blood_nova_dash"
      };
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
          const it = this._findEquippedByPredicate((x) => Array.isArray(x.traits) && x.traits.some((t) => t.id === "death_detonation"));
          return `Cecha Sprzętu «Wybuch Śmierci»${it.length ? ` (${it.join(", ")})` : ""} • podpaleni wrogowie eksplodują (6.5% maks. HP)`;
        },
        venom_bloom: () => {
          const it = this._findEquippedByPredicate((x) => Array.isArray(x.traits) && x.traits.some((t) => t.id === "venom_bloom"));
          return `Cecha Sprzętu «Rozkwit Jadu»${it.length ? ` (${it.join(", ")})` : ""} • toksyczny wybuch przy 5 ładunkach Trucizny`;
        },
        trait_nova: () => {
          const it = this._findEquippedByPredicate((x) => Array.isArray(x.traits) && x.traits.some((t) => t.id === "lightning_pulse"));
          return `Cecha Sprzętu «Błyskawiczny Impuls»${it.length ? ` (${it.join(", ")})` : ""} • impuls piorunów co 4. cios bronią`;
        },
        arena_barrel: () => "Interaktywna Beczka Prochu na arenie (zdetonowana atakiem lub zaklęciem)",
        map_meteor: () => "Afiks Mapy «Deszcz Meteorów» — spadające meteory ranią również potwory",
        storm_obelisk: () => "Zdarzenie na mapie «Obelisk Burzy» — wyładowania piorunów po przejęciu",
        bone_spike: () => {
          const it = this._findEquippedByPredicate((x) => x.uniqueId === "bone_king_bow");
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
        const traits = Array.isArray(wpn?.traits) && wpn.traits.length ? ` • Cechy: ${wpn.traits.map((t) => t.name).join(", ")}` : "";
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
        warhammer_aftershock: { label: "Wstrząs Młota (Pasywka Broni)", color: "#f59e0b" }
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
          case "del_single":
            mult *= 1 + (0.16 + t * 0.10) * qMul;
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
      const effTickRate = 1 + (moveCdrSpeed - 1) * moveUptime;
      const atkCutPerSec = Math.min(0.65, atkCdrSum) * aps * effCd * 0.55;
      const critCutPerSec = Math.min(0.85, critResetSum) * critPerSec * effCd * 0.55;
      const killCutPerSec = killCdrSec * 1.1; // realistic ~1.1 kill/s in horde waves
      const realCdSingle = Math.max(0.45, effCd / Math.max(1, effTickRate + (atkCutPerSec + critCutPerSec) / Math.max(0.45, effCd)));
      const realCdAoe = Math.max(0.45, effCd / Math.max(1, effTickRate + (atkCutPerSec + critCutPerSec + killCutPerSec) / Math.max(0.45, effCd)));

      // Hit-proc adds counter-cast on taking hit / Guard [SPACJA] (modeled ~1 proc per guard/hit every ~4.5s)
      const hitProcBonusCps = hitProcTier > 0 ? (1 / Math.max(2.6, 5.2 - hitProcTier * 0.40)) * (1 + (15 + hitProcTier * 7) / 100) : 0;

      const movingDmgFactor = moveDmgBonus > 1 ? (1 + (moveDmgBonus - 1) * moveUptime) : 1;
      const staffEchoFactor = s.weaponClass === "staff" ? 1.18 : 1.0; // 25% chance for 72% power free echo!
      const critExpected = 1 + clamp(s.critChance || 0.12, 0, 0.95) * ((s.critMult || 1.75) - 1);

      const rawBase = Math.max(2, Math.round(s.spellPower * spell.scale * mult * movingDmgFactor));
      const shieldAmt = shieldPct > 0 ? Math.round(s.maxHp * Math.min(0.18, shieldPct)) : 0;

      // Healing spell (Tarcza Odnowy)
      if (spell.id === "heal") {
        const healAmt = Math.round(s.maxHp * (0.14 + tSkill * 0.03 + Math.min(0.12, leechBonus)));
        const barrierAmt = (tSkill >= 5 ? Math.round(s.maxHp * 0.35) : Math.round(healAmt * (tSkill >= 2 ? 0.55 : 0.42))) + shieldAmt;
        const cps = 1 / realCdSingle;
        const aegisDps = tSkill >= 5 ? Math.round(s.spellPower * 1.80 * critExpected * cps) : 0;
        return {
          spellId: spell.id,
          spell,
          skillTier: tSkill,
          isSupportUtility: true,
          rawHit: tSkill >= 5 ? Math.round(s.spellPower * 1.80) : 0,
          critHit: tSkill >= 5 ? Math.round(s.spellPower * 1.80 * (s.critMult || 1.75)) : 0,
          avgHit: tSkill >= 5 ? Math.round(s.spellPower * 1.80 * critExpected) : 0,
          healAmt,
          barrierAmt,
          hps: Math.round(healAmt * cps),
          baseCd: spell.baseCd || 3.0,
          effCd,
          realCdSingle,
          realCdAoe,
          castsPerSecSingle: cps,
          castsPerSecAoe: 1 / realCdAoe,
          manaPerSec: Math.round((spell.manaCost / realCdSingle) * 10) / 10,
          dpsSingle: aegisDps,
          dpsAoe: aegisDps * 3,
          deliverySummary: tSkill >= 5 ? `Leczy +${healAmt} HP + Fala Światła 220px` : `Leczy +${healAmt} HP + ${barrierAmt} Bariery`,
          statuses: [],
          mechanics: [
            `Leczenie: +${healAmt} HP`,
            `Bariera: +${barrierAmt}`,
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
      const pierceMul = hasPierce ? (1.10 + Math.min(5, pierceTierSum) * 0.10) : 1.0;
      let perHitRaw = rawBase;
      let hitsSingle = 1;
      let hitsAoe = 1;
      let deliverySummary = "Pojedynczy cel";
      const extraTags = [];

      if (spell.id === "orbit_blades" || delOrbitMaxT > 0) {
        const isOrbitBlades = spell.id === "orbit_blades";
        const baseBlades = isOrbitBlades
          ? (tSkill >= 5 ? 6 : tSkill >= 4 ? 5 : tSkill >= 2 ? 4 : 3)
          : (delOrbitMaxT >= 3 ? 4 : 3);
        const count = isOrbitBlades
          ? Math.min(6, baseBlades + (delOrbitMaxT > 0 ? 1 : 0) + multiAdd)
          : Math.min(5, baseBlades + multiAdd);
        const dur = isOrbitBlades ? (3.6 + (tSkill >= 3 ? 0.8 : 0)) : 3.6;
        const rad = Math.round(((isOrbitBlades ? (132 + (tSkill >= 3 ? 28 : 0)) : 152) + (hasNova ? novaBonus * 0.65 : 0)) * (s.aoeMult || 1) * aoeBonus);
        const hitIcd = isOrbitBlades ? 0.22 : 0.25;
        perHitRaw = Math.max(2, Math.round(rawBase * (isOrbitBlades ? 0.40 : 0.28) * pierceMul));
        const activeDurSingle = Math.min(dur, realCdSingle);
        const activeDurAoe = Math.min(dur, realCdAoe);
        const refreshPulseSingle = realCdSingle < dur ? 0.35 / (isOrbitBlades ? 0.40 : 0.28) : 0;
        const refreshPulseAoe = realCdAoe < dur ? 0.35 / (isOrbitBlades ? 0.40 : 0.28) : 0;
        hitsSingle = Math.max(1.2, (activeDurSingle / hitIcd) * 0.60) + refreshPulseSingle * 0.9;
        hitsAoe = Math.max(2.5, (activeDurAoe / hitIcd) * Math.min(3.4, 1.3 + count * 0.32)) + refreshPulseAoe * 2.8;
        if (hasNova || (isOrbitBlades && tSkill >= 5)) {
          hitsSingle += 0.75;
          hitsAoe += 2.2;
          extraTags.push(`+Nowa 360°`);
        }
        if (chainAdd > 0) {
          hitsSingle += 0.65;
          hitsAoe += Math.min(5, chainAdd) * 0.65;
          extraTags.push(`+Łańcuch ×${chainAdd}`);
        }
        deliverySummary = `${count}× orbita (${rad}px, ${dur.toFixed(1)}s, ICD ${hitIcd.toFixed(2)}s)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
      } else if (spell.id === "meteor_rain") {
        const tierExtraMeteors = (tSkill >= 2 ? 2 : 0) + (tSkill >= 4 ? 1 : 0);
        const count = Math.min(11, 2 + tSkill + tierExtraMeteors + multiAdd);
        const impactRad = Math.round((130 + (hasNova ? 48 + novaBonus * 0.5 : 0)) * (tSkill >= 2 ? 1.18 : 1.0) * (s.aoeMult || 1) * aoeBonus);
        perHitRaw = Math.round(rawBase * 0.85 * pierceMul);
        hitsSingle = Math.min(count, 1.45 + count * 0.38) + (tSkill >= 5 ? 0.9 : 0) + (tSkill >= 3 ? 0.65 : 0);
        hitsAoe = count * 2.35 + (tSkill >= 5 ? 2.8 : 0) + (tSkill >= 3 ? 1.8 : 0);
        if (tSkill >= 5) extraTags.push("+Meteor Apokalipsy");
        if (chainAdd > 0) {
          hitsSingle += Math.min(2.2, count * 0.32);
          hitsAoe += count * Math.min(4, chainAdd) * 0.42;
          extraTags.push(`+Łańcuch ×${Math.min(6, chainAdd)}`);
        }
        deliverySummary = `${count}× meteor (obszar ${impactRad}px)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
      } else if (spell.id === "light_beam") {
        const tierExtraBeams = tSkill >= 5 ? 2 : 0;
        const count = Math.min(9, 1 + tierExtraBeams + multiAdd);
        const beamW = Math.round(40 * (tSkill >= 2 ? 1.35 : 1.0) * (hasPierce ? 1.22 : 1.0) * (s.aoeMult || 1) * aoeBonus);
        perHitRaw = Math.round(rawBase * pierceMul * (tSkill >= 2 ? 1.15 : 1.0));
        hitsSingle = count > 1 ? Math.min(2.4, 1 + (count - 1) * 0.25) : 1;
        hitsAoe = (count + (tSkill >= 3 ? 1 : 0)) * (hasPierce ? 4.1 : 3.6);
        if (tSkill >= 3) extraTags.push("+Krzyż 180°");
        if (hasNova || tSkill >= 5) {
          hitsSingle += 0.62;
          hitsAoe += 2.2;
          extraTags.push(`+Nowa 360°`);
        }
        if (chainAdd > 0) {
          hitsSingle += 0.55;
          hitsAoe += Math.min(5, chainAdd) * 0.55;
          extraTags.push(`+Łańcuch ×${chainAdd}`);
        }
        deliverySummary = `${count}× promień (szer. ${beamW * 2}px)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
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
          hitsSingle += 0.55;
          hitsAoe += Math.min(5, chainAdd) * 0.55;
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
        if (chainAdd > 0) {
          hitsSingle += 0.55;
          hitsAoe += Math.min(5, chainAdd) * 0.55;
          extraTags.push(`+Łańcuch ×${chainAdd}`);
        }
        deliverySummary = `Nowa 360° (${rad}px)${extraTags.length ? " " + extraTags.join(" ") : ""}`;
      } else if (chainAdd > 0 || (spell.id === "spark" && !hasExplicitDelivery)) {
        const baseJumps = spell.id === "spark" ? (tSkill * 2 + (tSkill >= 5 ? 4 : tSkill >= 2 ? 2 : 0)) : 0;
        const jumps = Math.min(18, 2 + baseJumps + chainAdd + multiAdd);
        const forks = (spell.id === "spark" && tSkill >= 3) ? 2 : 1;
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
        const splashRad = Math.round((spell.element === "fire" ? 105 * fbRadMul : spell.id === "poison_orb" ? 110 * poolRadMul : 52) * (s.aoeMult || 1) * aoeBonus);
        hitsSingle = (count > 1 ? Math.min(2.6, 1 + (count - 1) * 0.32) : 1) + (spell.id === "fireball" && tSkill >= 4 ? 0.7 : 0) + (spell.id === "fireball" && tSkill >= 5 ? 0.58 : 0);
        if (hasPierce) {
          hitsAoe = count * 3.4;
          deliverySummary = `${count}× przebijający pocisk`;
        } else if (spell.element === "fire" || spell.id === "poison_orb") {
          hitsAoe = count * (spell.id === "poison_orb" ? 3.2 : 2.6) + (spell.id === "fireball" && tSkill >= 4 ? 1.8 : 0);
          deliverySummary = `${count}× pocisk + wybuch ${splashRad}px`;
        } else {
          hitsAoe = Math.max(count, 1.5);
          deliverySummary = count > 1 ? `${count}× pocisk w wachlarzu` : "Celny pocisk";
        }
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

      const dpsSingle = Math.round(avgHit * hitsSingle * cpsSingle * staffEchoFactor + poisonPoolDpsSingle);
      const dpsAoe = Math.round(avgHit * hitsAoe * cpsAoe * staffEchoFactor + poisonPoolDpsAoe + onDeathAoeBonus);

      const statuses = [];
      if (spell.element === "fire" || hasBurnSpread) statuses.push("burn");
      if (spell.element === "cold" || iceBoomTier > 0) statuses.push("chill");
      if (spell.element === "poison" || poisonCloudTier > 0) statuses.push("poison");
      if (spell.element === "lightning" || shockTier > 0) statuses.push("shock");
      if (spell.element === "blood" || spell.id === "orbit_blades" || bloodBoomTier > 0) statuses.push("bleed");
      if (spell.id === "arcane_nova") statuses.push("sunder");

      const mechanics = [];
      if (overchargeCount > 0) mechanics.push(`Przeciążenie ×${overchargeCount}`);
      if (hasBurnSpread) mechanics.push("Szerzenie Ognia");
      if (iceBoomTier > 0) mechanics.push(`Wybuch Lodu (${(4.0 + iceBoomTier * 1.2).toFixed(1)}% HP)`);
      if (bloodBoomTier > 0) mechanics.push(`Krwawa Eksplozja (${(4.0 + bloodBoomTier * 1.1).toFixed(1)}% HP)`);
      if (poisonCloudTier > 0) mechanics.push(`Chmura Trucizny (${(2.5 + poisonCloudTier * 0.8).toFixed(1)}s)`);
      if (shockTier > 0) mechanics.push("Porażenie (+25% DMG)");
      if (leechBonus > 0 || spell.element === "blood") mechanics.push(`Kradzież +${Math.round((leechBonus + (spell.element === "blood" ? 0.04 : 0)) * 100)}%`);
      if (shieldAmt > 0) mechanics.push(`Bariera +${shieldAmt}`);
      if (goldBonus > 0) mechanics.push(`Złoto +${Math.round(goldBonus * 100)}%`);
      if (s.weaponClass === "staff") mechanics.push("Echo Kostura (+19% DPS)");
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
        manaPerSec: Math.round((spell.manaCost / Math.max(0.35, realCdSingle)) * 10) / 10,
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
      const critChance = clamp(s.critChance || 0.12, 0, 0.95);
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
        wpnNotes.push("+15% szybkości biegu pod uniki WASD");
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
        wpnSpecialLabel = "Co 3. cięcie (1.40×) + Odrzut Tarczą co 4.2s";
        wpnNotes.push("Tarcza [SPACJA] szybciej (4.2s) + Bariera 12% Max HP");
        if (crimsonArc) {
          wpnNotes.push("Przełom: Szkarłatny Łuk (+35% zasięgu, 30% Krwawienie)");
          addStatusSource("bleed", "Miecz (Przełom: Szkarłatny Łuk 30%)");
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
          const guardCd = Math.max(2.5, s.guardMaxCd || 5.2);
          pDpsSingle = Math.round(avg / guardCd);
          pDpsAoe = Math.round((avg * 4.2) / guardCd);
          cadenceLabel = `Tarcza [SPACJA] (co ${guardCd.toFixed(1)}s)`;
          detail = `Fala ognia za ${hitDmg} obr. (Kryt: ${critHitDmg}) + Podpalenie + 10% Bariery`;
          addStatusSource("burn", `Moc: ${p.name}`);
        } else if (pid === "blood_nova_dash") {
          hitDmg = Math.round(baseStat * 1.55 * pScale);
          critHitDmg = Math.round(hitDmg * critMult);
          const avg = hitDmg * critExpected;
          pDpsSingle = Math.round(avg / 6.5);
          pDpsAoe = Math.round((avg * 4.0) / 6.5);
          cadenceLabel = `Mikstura Pędu [Q] (co ~6.5s)`;
          detail = `Fala krwi za ${hitDmg} obr. + Krwawienie + Leczenie +${Math.round(s.maxHp * 0.06)} HP`;
          addStatusSource("bleed", `Moc: ${p.name}`);
        } else if (pid === "corpse_explosion_30") {
          hitDmg = Math.min(Math.max(10, Math.round(avgMobHpRef * 0.055 * pScale)), Math.round(baseStat * 1.05 * pScale));
          const boostedDmg = Math.min(Math.max(14, Math.round(avgMobHpRef * 0.090 * pScale)), Math.round(baseStat * 1.50 * pScale));
          critHitDmg = boostedDmg;
          pDpsSingle = 0; // requires enemy kills
          pDpsAoe = Math.round(hitDmg * 1.8 * 1.1);
          cadenceLabel = `Przy zabiciu (5.5%–9% HP wroga)`;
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
      for (const it of Object.values(this.equipment || {})) {
        if (it && it.isUnique && it.uniquePassive) {
          powers.push({
            id: `unique_${it.uniqueId || it.name}`,
            name: `Unikat: ${it.uniquePassive.name}`,
            color: "#fb923c",
            count: 1,
            scale: 100,
            hitDmg: Math.round(baseStat * 1.25),
            critHitDmg: Math.round(baseStat * 1.25 * critMult),
            dpsSingle: Math.round(baseStat * 0.35),
            dpsAoe: Math.round(baseStat * 0.95),
            cadenceLabel: it.name,
            detail: it.uniquePassive.desc,
            items: [it.name]
          });
          powersDpsSingle += Math.round(baseStat * 0.35);
          powersDpsAoe += Math.round(baseStat * 0.95);
        }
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
          formula: `Tarcza co ${(s.guardMaxCd || 4.2).toFixed(1)}s wyzwala darmowe kontry i fale ognia`,
          procDmg: Math.round(baseStat * 1.65),
          dpsSingle: 0,
          dpsAoe: 0,
          sourcesText: "Miecz i Tarcza + Fala Ognia / Odbicie Ciosu",
          desc: "Krótkie odnowienie [SPACJI] pozwala traktować Tarczę jako potężną umiejętność ofensywną!"
        });
      }

      // --- 6. GLOBAL AMPLIFIERS (Shock +25%, Sunder armor break) & TOTALS ---
      // Apply realistic uptime amp: Shock (+25% at ~70% uptime = ×1.175), Sunder (~+10% effective vs armored boss)
      const ampMul = (hasShock ? 1.175 : 1.0) * (hasSunder ? 1.10 : 1.0);
      const rawTotalSingle = wpnDpsSingle + spellsDpsSingle + powersDpsSingle + dotDpsSingle + combosDpsSingle;
      const rawTotalAoe = wpnDpsAoe + spellsDpsAoe + powersDpsAoe + dotDpsAoe + combosDpsAoe;
      const ampBonusSingle = Math.round(rawTotalSingle * (ampMul - 1));
      const ampBonusAoe = Math.round(rawTotalAoe * (ampMul - 1));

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
      const ehp = Math.round(s.maxHp / Math.max(0.25, 1 - (s.dmgReduction || 0)));
      const guardBarrier = Math.round(s.maxHp * (wClass === "sword" && this.equipment.shield ? 0.12 : 0.08));
      const estLeechHps = Math.round(Math.min(s.maxHp * 0.22, totalDpsAoe * (s.leech || 0)));
      const manaRegen = Math.round((s.manaRegen || 5) * 10) / 10;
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
      const effBossArmor = Math.max(0, bossArmor - (hasSunder ? 0.16 : 0));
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
        amp: { hasShock, hasSunder, ampMul: Math.round(ampMul * 100) / 100, bonusSingle: ampBonusSingle, bonusAoe: ampBonusAoe },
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
          armorPct: Math.round((s.dmgReduction || 0) * 100),
          guardBarrier,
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

      // Status: Shock (+25% damage taken from all sources!)
      if ((enemy.shockTimer || 0) > 0) dmg *= 1.25;
      // v0.7.0 M3 Pinball Stun: Roller slammed into an obstacle takes +50% damage!
      if ((enemy.pinballStunTimer || 0) > 0) dmg *= 1.50;
      // T4 Orbit Blades (Krwawy Wir): +20% bonus damage vs bleeding targets!
      if ((opts.bleedBonusMul || 1) > 1 && (enemy.bleedTimer || 0) > 0) dmg *= opts.bleedBonusMul;

      // Trait: Rozbijacz Tarcz (+30% vs armored or shielded enemies!)
      const baseArmor = Number.isFinite(enemy.armor) ? enemy.armor : 0;
      if (this.hasTrait("shield_breaker") && (enemy.es > 0 || baseArmor >= 0.14)) {
        dmg *= 1.30;
      }

      // Status: Sunder (-8% armor per stack, up to -24%) + Commander Armor Aura
      const sunderReduction = Math.min(0.24, (enemy.sunderStacks || 0) * 0.08);
      const cmdArmorBonus = (enemy._commanderBuff && enemy._commanderBuff.armorAdd) || 0;
      const effArmor = clamp(baseArmor + cmdArmorBonus - sunderReduction, -0.08, 0.70);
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
      if (enemy.anim !== "attack") { enemy.anim = "hurt"; enemy.animTimer = 0; }
      this.damageWindow.push({ t: this.time, dmg: effectiveDmg });
      this.recordDamage(effectiveDmg, opts);

      // Apply Status Effects
      if (opts.applyBurn) {
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.6);
        enemy.burnDps = Math.max(enemy.burnDps, Math.round(dmg * 0.24 * (opts.burnBonusMul || 1.0)));
      }
      if (opts.applyChill) enemy.chillTimer = Math.max(enemy.chillTimer, opts.chillDuration || 3.0);
      if (opts.applyPoison) {
        enemy.poisonStacks = Math.min(5, (enemy.poisonStacks || 0) + 1);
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
        this.trackContractProgress("elemental_reactions", 1, { reactionId: id });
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

      // v0.8.0 Rebalanced Flask Charges & Life-on-Kill (+40% charge/kill to match ~35% smaller, stronger waves!)
      const charge = enemy.rarity === "boss" ? 75 : enemy.rarity === "rare" ? 30 : enemy.rarity === "magic" ? 12.5 : 6.4;
      this.hero.lifeFlask = Math.min(100, this.hero.lifeFlask + charge);
      this.hero.speedFlask = Math.min(100, this.hero.speedFlask + charge);
      // v0.8.0 Map Mod: Berserk Elites (+2 bonus Żar Ignisa on Rare kill!)
      if (enemy.rarity === "rare" && this.hasMapMod("berserk_elites")) {
        this.spawnEmberDrop(enemy.x + 18, enemy.y - 10, 2);
      }
      const lokPct = enemy.rarity === "boss" ? 0.14 : enemy.rarity === "rare" ? 0.025 : 0.004;
      const tempoHeal = this.hasBreakthrough("daggers_blood_tempo") ? (this.hero.frenzyStacks || 0) * 0.004 : 0;
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + this.hero.maxHp * (lokPct + tempoHeal));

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
        const st = this.getHeroStats();
        this.hero.maxHp = st.maxHp;
        this.hero.hp = st.maxHp;
        this.hero.maxMana = st.maxMana;
        this.hero.mana = st.maxMana;
        this.setHeroAnim("cheer", 0.65);
        this.playSound("levelup");
        this.spawnBurst(this.hero.x, this.hero.y - 36, "#facc15", 22);
        this.particles.push({ kind: "ring", x: this.hero.x, y: this.hero.y - 24, radius: 18, maxRadius: 175, color: "#facc15", life: 0.55, maxLife: 0.55 });
        const bp = this.getBannerPos();
        const capTag = this.level >= MAX_PLAYER_LEVEL ? " (MAKS. POZIOM!)" : " (+1 Punkt Drzewka)";
        this.addFloatingText(bp.x, bp.y - 14, `⭐ POZIOM ${this.level}!${capTag}`, "#fef08a", 32, 2.5);
        // Zawsze zaktualizuj ofertę Zdzisława pod nowy poziom gracza!
        this.refreshVendorStock(false);
        this.save();
        this.emit("level_up", { level: this.level, skillPoints: this.skillPoints });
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
      const st = this.getHeroStats();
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
        // v0.8.0 Kuźnia Ignisa Currencies (🔥 Żar Ignisa + 💎 Esencja Runiczna)
        const diffMul = this.difficulty === "nightmare" ? 1.40 : this.difficulty === "hard" ? 1.20 : 1.0;
        const emberMul = (totals.emberBonusMul || 1.0) * diffMul;
        const essenceMul = (totals.essenceBonusMul || 1.0) * diffMul;
        const emberChance = enemy.rarity === "rare" ? 0.68 : enemy.rarity === "magic" ? 0.17 : 0.042;
        if (this.rng() < Math.min(0.95, emberChance * emberMul)) {
          const baseAmt = enemy.rarity === "rare" ? (2 + (this.rng() < 0.45 ? 1 : 0)) : 1;
          const amt = Math.max(1, Math.round(baseAmt * (1 + Math.floor(this.tier / 7) * 0.25) * (totals.emberBonusMul || 1.0)));
          this.spawnEmberDrop(enemy.x - 14, enemy.y + 4, amt);
        }
        const essenceChance = enemy.rarity === "rare" ? 0.54 : enemy.rarity === "magic" ? 0.13 : 0.030;
        if (this.rng() < Math.min(0.90, essenceChance * essenceMul)) {
          const baseAmt = enemy.rarity === "rare" ? (2 + (this.rng() < 0.35 ? 1 : 0)) : 1;
          const amt = Math.max(1, Math.round(baseAmt * (1 + Math.floor(this.tier / 8) * 0.25) * (totals.essenceBonusMul || 1.0)));
          this.spawnEssenceDrop(enemy.x + 14, enemy.y + 4, amt);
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
      const tier = this.tier >= 3 && this.rng() < 0.35 ? 2 : 1;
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
      const st = this.getHeroStats();
      this.hero.hp = Math.min(st.maxHp, this.hero.hp);
      this.playSound("forge_temper");
      this.save();
      this.emit("forge_craft", { recipeId: "temper_item", item: it, newForgeTier: it.forgeTier });
      this.emit("state_changed");
      return { ok: true, item: it, forgeTier: it.forgeTier, msg: `Zahartowano ${it.name} do +${it.forgeTier}!` };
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
        forcedOffhandSubtype: it.offhandSubtype || undefined,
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
      const rec = this._getForgeRecipeDef("salvage_item") || { yields: { common: 1, rare: 2, epic: 4, empowered: 8, legendary: 8 } };
      const y = rec.yields || { common: 1, rare: 2, epic: 4, empowered: 8, legendary: 8 };
      let base = y[item.rarityKey] || 1;
      if (item.uniqueId || item.rarityKey === "legendary") base = Math.max(base, y.legendary || 8);
      if (item.isEmpowered) base = Math.max(base, y.empowered || 8);
      const forgeRefund = Math.floor((item.forgeTier || 0) * 2);
      return base + forgeRefund;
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
      const rec = this._getForgeRecipeDef("gem_crush") || { yieldPerTier: 3 };
      return (rec.yieldPerTier || 3) * clamp(gem.tier || 1, 1, MAX_GEM_TIER) + Math.floor((gem.quality || 0) / 5);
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
      const firstClear = !this.clearedTiers[this.tier];
      this.clearedTiers[this.tier] = true;
      this.highestTier = Math.max(this.highestTier, this.tier + 1);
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
        const seals = this.getAtlasSealsCount();
        this.addFloatingText(bx, by - 64, `🏅 PIECZĘĆ ATLASU (${seals}/5): +5% Klejnoty, +4% Nasycone!`, "#fbbf24", 20, 2.4);
        this.emit("atlas_seal_unlocked", { tier: this.tier, seals });
      }
      // Map Mod: Gem Seal (+1 guaranteed extra Gem on Boss defeat!)
      for (let g = 0; g < (totals.guaranteedBossExtraGems || 0); g++) {
        this.spawnRuneDrop(bx + 85 + g * 25, by + 8);
      }
      const bossGoldMult = 1 + Math.min(0.85, ((totals.lootBonus || 0) + (totals.goldBonus || 0)) / 100 * 0.55);
      this.spawnGoldDrop(bx, by + 26, Math.round(88 * (1 + (bossMLvl - 1) * 0.085) * bossGoldMult));
      // v0.8.0 Guaranteed Boss Forge Currencies (🔥 Żar Ignisa + 💎 Esencja Runiczna)
      const diffForgeMul = this.difficulty === "nightmare" ? 1.45 : this.difficulty === "hard" ? 1.22 : 1.0;
      const bossEmbers = Math.max(5, Math.round((6 + Math.min(8, Math.floor((this.tier - 1) * 0.55))) * diffForgeMul * (totals.emberBonusMul || 1.0)));
      const bossEssence = Math.max(4, Math.round((5 + Math.min(7, Math.floor((this.tier - 1) * 0.50))) * diffForgeMul * (totals.essenceBonusMul || 1.0)));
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
      this._victoryTimer = 2.0;
      this.save();
    }

    updateEnemies(dt, st) {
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

      for (const e of [...this.enemies]) {
        if (e.hp <= 0) continue;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        if (e.rollHitCd > 0) e.rollHitCd = Math.max(0, e.rollHitCd - dt);
        e.animTimer += dt;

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
        const effSpeed = e.speed * haste * chillMul;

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
          if (e.anim !== "hurt" && e.anim !== "special") e.anim = "idle";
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
        if (e.role === "volatile_bomber" && e.behavior) {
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
        if (e.role === "charger" && e.behavior) {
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
        if (e.role === "roller" && e.behavior) {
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
        if (e.role === "cage_architect") {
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
        if (e.role === "totem_summoner" && e.behavior) {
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
        if (e.role === "heavy_ranged" && e.behavior) {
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
          this.addFloatingText(e.x, e.y - 190, "🔥 FAZA 2 — BOSS PRZYZYWA STRAŻ!", "#ef4444", 26, 2.2);
          this.triggerShake(0.35, 7);
          const sKey = e.bossData?.summons || "crypt_guard";
          for (let k = 0; k < 10; k++) {
            const addPos = this._pickCameraEdgeSpawnPos(k % 2 === 0 ? "left" : "right");
            this.spawnEnemy(sKey, k < 2 ? "magic" : "normal", addPos.x, addPos.y);
          }
        }

        // v0.5.0 2 Unique Signature Attack Patterns per each of the 5 Bosses!
        if (e.rarity === "boss" && e.bossData && d <= 680) {
          e.bossSigTimer = (e.bossSigTimer || 5.2) - dt;
          if (e.bossSigTimer <= 0) {
            e.bossSigTimer = e.phase2 ? 4.4 : 5.8;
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
            this.hazardZones.push({
              x: clamp(this.hero.x, ARENA_BOX.minX, ARENA_BOX.maxX),
              y: clamp(this.hero.y, ARENA_BOX.minY, ARENA_BOX.maxY),
              radius: e.rarity === "boss" ? 150 : 105,
              charge: 0,
              duration: e.rarity === "boss" ? 1.75 : 1.55,
              dmg: Math.round(e.dmg * (e.rarity === "boss" ? 2.15 : 1.75)),
              label: e.bossData?.telegraphName || "⚠️ CIĘŻKI CIOS — UCIEKAJ [WASD]!",
              color: "#ef4444"
            });
          }
        }

        const keepDist = (e.behavior && e.behavior.keepDistance) || 0;
        if (keepDist > 0 && d < keepDist) {
          // True Kiter (e.g. tomb_wraith): retreat away from hero when closer than keepDistance while still firing!
          const steerBack = this.steerAroundObstacles(e.x, e.y, -dx, -dy, eRad, 82);
          const rawKx = clamp(e.x + steerBack.dirX * effSpeed * dt, ARENA_BOX.minX, ARENA_BOX.maxX);
          const rawKy = clamp(e.y + steerBack.dirY * effSpeed * 0.72 * dt, ARENA_BOX.minY, ARENA_BOX.maxY);
          const kSafe = this.resolveObstacleCollision(rawKx, rawKy, eRad);
          e.x = kSafe.x;
          e.y = kSafe.y;
          e.atkTimer -= dt * 0.45 * haste * chillMul;
          if (e.atkTimer <= 0) {
            e.atkTimer = e.atkCd;
            e.anim = "attack";
            e.animTimer = 0;
            this.performEnemyAttack(e);
            if (this.state !== "running" && this.state !== "altar") return;
          }
        } else if (d > e.range) {
          // v0.7.1 Tactical Flanking & Predictive Intercept AI (breaks conga-line stacking; respects obstacle tangent!)
          const directSteer = this.steerAroundObstacles(e.x, e.y, dx, dy, eRad, 108);
          let steer = directSteer;
          if (!directSteer.steered) {
            e.flankShiftTimer = (e.flankShiftTimer || 2.5) - dt;
            if (e.flankShiftTimer <= 0) {
              e.flankShiftTimer = 2.4 + this.rng() * 2.4;
              if (this.rng() < 0.35) e.flankSign = -(e.flankSign || 1);
            }
            const isFastIntercept = e.role === "swarmer" || e.role === "assassin" || e.role === "charger" || e.role === "roller" || e.role === "volatile_bomber" || e.tacticalRole === "pressure";
            const isRangedWrap = e.role === "ranged" || e.role === "caster" || e.role === "heavy_ranged" || e.role === "totem_summoner" || e.role === "cage_architect";
            let aimDx = dx;
            let aimDy = dy;
            if (isFastIntercept && d > 115) {
              const leadT = clamp((d / Math.max(120, effSpeed)) * 0.42, 0.12, 0.55);
              const predX = clamp(this.hero.x + (this.hero.vx || 0) * leadT, ARENA_BOX.minX, ARENA_BOX.maxX);
              const predY = clamp(this.hero.y + (this.hero.vy || 0) * leadT, ARENA_BOX.minY, ARENA_BOX.maxY);
              aimDx = predX - e.x;
              aimDy = predY - e.y;
            }
            const flankStrength = clamp((d - 110) / 210, 0, 1);
            const fAng = (e.flankSign || 1) * (e.flankAngle || 0.42) * (isRangedWrap ? 1.18 : 1.0) * flankStrength;
            if (Math.abs(fAng) > 0.03) {
              const ca = Math.cos(fAng), sa = Math.sin(fAng);
              const rx = aimDx * ca - aimDy * sa;
              const ry = aimDx * sa + aimDy * ca;
              aimDx = rx;
              aimDy = ry;
            }
            const flankSteer = this.steerAroundObstacles(e.x, e.y, aimDx, aimDy, eRad, 92);
            // Prevent obstacle tangent on a flanked ray from reversing progress toward the hero
            const progressDot = (flankSteer.dirX * dx + flankSteer.dirY * dy) / Math.max(1, d);
            steer = (flankSteer.steered && progressDot < 0.18) ? directSteer : flankSteer;
          }
          const rawEx = clamp(e.x + steer.dirX * effSpeed * dt, ARENA_BOX.minX, ARENA_BOX.maxX);
          const rawEy = clamp(e.y + steer.dirY * effSpeed * 0.85 * dt, ARENA_BOX.minY, ARENA_BOX.maxY);
          const eSafe = this.resolveObstacleCollision(rawEx, rawEy, eRad);
          e.x = eSafe.x;
          e.y = eSafe.y;
          if (e.anim !== "hurt" && e.anim !== "special") e.anim = "idle";
        } else {
          e.atkTimer -= dt * haste * chillMul;
          if (e.atkTimer <= 0) {
            if (e.role === "heavy_ranged" && e.behavior) {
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
            this.performEnemyAttack(e);
            if (this.state !== "running" && this.state !== "altar") return;
          }
        }
      }

      // v0.8.0 Wide Tactical Crowd Separation — prevents mob clumping so every enemy & silhouette is clearly readable!
      const hasObs = (this.arenaProps || []).some((p) => p && p.active && p.isObstacle);
      for (let i = 0; i < this.enemies.length; i++) {
        const a = this.enemies[i];
        if (!a.enteredArena) continue;
        for (let j = i + 1; j < this.enemies.length; j++) {
          const b = this.enemies[j];
          if (!b.enteredArena) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const minSep = clamp(((a.size || 116) + (b.size || 116)) * 0.42, 82, 138);
          const d2 = dx * dx + dy * dy;
          if (d2 > 0.01 && d2 < minSep * minSep) {
            const d = Math.sqrt(d2);
            const push = Math.min(34, (minSep - d) * 6.2 * dt);
            const px = (dx / d) * push, py = (dy / d) * push;
            a.x = clamp(a.x - px, ARENA_BOX.minX, ARENA_BOX.maxX);
            b.x = clamp(b.x + px, ARENA_BOX.minX, ARENA_BOX.maxX);
            a.y = clamp(a.y - py, ARENA_BOX.minY, ARENA_BOX.maxY);
            b.y = clamp(b.y + py, ARENA_BOX.minY, ARENA_BOX.maxY);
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

    triggerBossSignatureAttack(boss) {
      const id = boss.bossData?.id || "SkeletonKing";
      const pattern = (boss.bossSigIndex || 0) % 2;
      boss.bossSigIndex = (boss.bossSigIndex || 0) + 1;
      boss.anim = "special";
      boss.animTimer = 0;
      const sx = boss.x, sy = boss.y - 68;
      const baseAng = Math.atan2((this.hero.y - 42) - sy, this.hero.x - sx);

      if (id === "SkeletonKing") {
        if (pattern === 0) {
          // Pattern 1: 7-Arrow Bone Fan
          for (let i = -3; i <= 3; i++) {
            const ang = baseAng + i * 0.16;
            this.projectiles.push({
              from: "enemy", sourceEnemy: boss, x: sx, y: sy,
              vx: Math.cos(ang) * 340, vy: Math.sin(ang) * 340,
              dmg: Math.round(boss.dmg * 0.95), color: "#c4b5fd", radius: 10,
              sprite: "img/projectiles/arrow01.png", statusOnHit: "bleed", life: 3.2
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "🏹 SALWA KOŚCI!", "#c4b5fd", 22, 1.4);
        } else {
          // Pattern 2: 3 Bone Tomb Circles around Hero
          for (let k = 0; k < 3; k++) {
            const ang = (k / 3) * Math.PI * 2 + this.rng() * 0.6;
            this.hazardZones.push({
              x: clamp(this.hero.x + Math.cos(ang) * 115, ARENA_BOX.minX + 50, ARENA_BOX.maxX - 50),
              y: clamp(this.hero.y + Math.sin(ang) * 80, ARENA_BOX.minY + 40, ARENA_BOX.maxY - 40),
              radius: 96, charge: 0, duration: 1.55, dmg: Math.round(boss.dmg * 1.65),
              label: "💀 KRĄG KRYPTY", color: "#c4b5fd"
            });
          }
        }
      } else if (id === "MagmaColossus") {
        if (pattern === 0) {
          // Pattern 1: Triple Magma Fissure line toward hero
          for (let k = 1; k <= 3; k++) {
            this.hazardZones.push({
              x: clamp(boss.x + Math.cos(baseAng) * k * 145, ARENA_BOX.minX + 60, ARENA_BOX.maxX - 60),
              y: clamp(boss.y + Math.sin(baseAng) * k * 100, ARENA_BOX.minY + 50, ARENA_BOX.maxY - 50),
              radius: 95, charge: 0, duration: 1.2 + k * 0.25, dmg: Math.round(boss.dmg * 1.75),
              label: "🌋 SZCZELINA MAGMY", color: "#fb923c", playBoom: true
            });
          }
        } else {
          // Pattern 2: 8-Way Molten Orb Burst
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            this.projectiles.push({
              from: "enemy", sourceEnemy: boss, x: sx, y: sy,
              vx: Math.cos(ang) * 265, vy: Math.sin(ang) * 265,
              dmg: Math.round(boss.dmg * 0.9), color: "#fb923c", radius: 12, statusOnHit: "burn", life: 3.4
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "🔥 ERUPCJA MAGMY!", "#fb923c", 22, 1.4);
        }
      } else if (id === "ShadowGargoyle") {
        if (pattern === 0) {
          // Pattern 1: Shadow Blink near hero + delayed slam
          const bx = clamp(this.hero.x + (this.hero.facing * -110), ARENA_BOX.minX + 90, ARENA_BOX.maxX - 90);
          const by = clamp(this.hero.y, ARENA_BOX.minY + 60, ARENA_BOX.maxY - 60);
          this.spawnBurst(boss.x, boss.y - 50, "#a855f7", 14);
          boss.x = bx; boss.y = by;
          this.hazardZones.push({
            x: bx, y: by, radius: 135, charge: 0, duration: 1.25, dmg: Math.round(boss.dmg * 1.85),
            label: "🦇 SKOK CIENIA!", color: "#a855f7"
          });
        } else {
          // Pattern 2: Void Spiral (8 purple projectiles)
          for (let i = 0; i < 8; i++) {
            const ang = baseAng + (i / 8) * Math.PI * 2;
            this.projectiles.push({
              from: "enemy", sourceEnemy: boss, x: sx, y: sy,
              vx: Math.cos(ang) * 295, vy: Math.sin(ang) * 295,
              dmg: Math.round(boss.dmg * 0.95), color: "#d8b4fe", radius: 11, statusOnHit: "chill", life: 3.2
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "🌀 SPIRALA PUSTKI!", "#d8b4fe", 22, 1.4);
        }
      } else if (id === "Ignis") {
        if (pattern === 0) {
          // Pattern 1: Anvil Hammer Cross (4 directional slams)
          const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
          for (const [ox, oy] of dirs) {
            this.hazardZones.push({
              x: clamp(boss.x + ox * 170, ARENA_BOX.minX + 60, ARENA_BOX.maxX - 60),
              y: clamp(boss.y + oy * 115, ARENA_BOX.minY + 50, ARENA_BOX.maxY - 50),
              radius: 108, charge: 0, duration: 1.45, dmg: Math.round(boss.dmg * 1.85),
              label: "🔨 KRZYŻ KOWADŁA", color: "#f59e0b", playBoom: true
            });
          }
        } else {
          // Pattern 2: Molten Sparks Rain (4 burning rings near hero)
          for (let k = 0; k < 4; k++) {
            this.hazardZones.push({
              x: clamp(this.hero.x + (this.rng() - 0.5) * 320, ARENA_BOX.minX + 60, ARENA_BOX.maxX - 60),
              y: clamp(this.hero.y + (this.rng() - 0.5) * 200, ARENA_BOX.minY + 50, ARENA_BOX.maxY - 50),
              radius: 90, charge: 0, duration: 1.35, dmg: Math.round(boss.dmg * 1.55),
              label: "🔥 DESZCZ ŻARU", color: "#fb923c", playBoom: true
            });
          }
        }
      } else {
        // UfoLichwaly
        if (pattern === 0) {
          // Pattern 1: 3 Sequential Orbital Beams tracking hero path
          for (let k = 0; k < 3; k++) {
            this.hazardZones.push({
              x: clamp(this.hero.x + (k - 1) * 125, ARENA_BOX.minX + 60, ARENA_BOX.maxX - 60),
              y: clamp(this.hero.y + (this.rng() - 0.5) * 70, ARENA_BOX.minY + 50, ARENA_BOX.maxY - 50),
              radius: 98, charge: 0, duration: 1.2 + k * 0.35, dmg: Math.round(boss.dmg * 1.85),
              label: "🛰️ WIĄZKA ORBITALNA", color: "#38bdf8", playBoom: true
            });
          }
        } else {
          // Pattern 2: 6-Orb Plasma Drone Salvo
          for (let i = -2; i <= 3; i++) {
            const ang = baseAng + (i - 0.5) * 0.22;
            this.projectiles.push({
              from: "enemy", sourceEnemy: boss, x: sx, y: sy,
              vx: Math.cos(ang) * 340, vy: Math.sin(ang) * 340,
              dmg: Math.round(boss.dmg * 0.92), color: "#22d3ee", radius: 11, statusOnHit: "shock", life: 3.4
            });
          }
          this.addFloatingText(boss.x, boss.y - 185, "⚡ SALWA PLAZMOWA!", "#38bdf8", 22, 1.4);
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

      if (e.role === "ranged" || e.role === "caster" || e.role === "buffer" || e.role === "totem_summoner" || e.role === "cage_architect") {
        const sx = e.x + e.facing * 20, sy = e.y - e.size * 0.42;
        const baseAng = Math.atan2((this.hero.y - 42) - sy, this.hero.x - sx);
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
        const dealt = this.damageHero(dmg, "physical", true, false, e);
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
      const st = this.getHeroStats();
      // v0.8.0 Dagger Passive (+15% Evasion on direct hits — assassin survival compensation for no offhand!)
      if (!isDot && (st.evasionPct || 0) > 0 && this.rng() < st.evasionPct) {
        this.addFloatingText(this.hero.x, this.hero.y - 110, "💨 UNIK!", "#67e8f9", 18, 0.85);
        this.playSound("evade_whoosh");
        this.spawnBurst(this.hero.x, this.hero.y - 36, "#67e8f9", 6);
        return 0;
      }
      let dmg = rawDmg * (1 - st.dmgReduction) * (st.dmgTakenMul || 1.0);
      if ((this.hero.shockTimer || 0) > 0) dmg *= 1.22;
      if (this.hero.guardActive > 0) {
        dmg *= 0.15;
        this.addFloatingText(this.hero.x, this.hero.y - 108, "🛡️ ZABLOKOWANO!", "#38bdf8", 18, 0.9);
        this.playSound("block");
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
      const st = this.getHeroStats();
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
        p.life -= dt;
        if (p.life <= 0 || p.x < -120 || p.x > WORLD_W + 160 || p.y < 80 || p.y > WORLD_H + 100) {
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
            const dealt = this.damageHero(p.dmg, "magic", true, false, p.sourceEnemy);
            if (this.state !== "running" && this.state !== "altar") return;
            if (dealt > 0 && p.lifestealRatio > 0 && p.sourceEnemy && p.sourceEnemy.hp > 0) {
              p.sourceEnemy.hp = Math.min(p.sourceEnemy.maxHp, p.sourceEnemy.hp + Math.max(1, Math.round(dealt * p.lifestealRatio)));
            }
            if (dealt > 0 && p.statusOnHit === "burn") { this.hero.burnTimer = 3; this.hero.burnDps = Math.max(2, Math.round(p.dmg * 0.16)); }
            if (dealt > 0 && p.statusOnHit === "poison") { this.hero.poisonTimer = 3.2; this.hero.poisonDps = Math.max(2, Math.round(p.dmg * 0.16)); }
            if (dealt > 0 && p.statusOnHit === "sunder") { this.hero.sunderTimer = 3.8; }
            if (dealt > 0 && p.statusOnHit === "shock") { this.hero.shockTimer = 2.8; }
            if (dealt > 0 && p.statusOnHit === "chill") { this.hero.chillTimer = 1.35; }
            this.spawnBurst(p.x, p.y, p.color, 6);
          }
        }
      }
    }

    updateHazardZones(dt) {
      for (let i = this.hazardZones.length - 1; i >= 0; i--) {
        if (i >= this.hazardZones.length) continue;
        const hz = this.hazardZones[i];
        if (!hz) continue;
        hz.charge += dt;
        if (hz.charge >= hz.duration) {
          const vfxScale = hz.vfxScale || 1.0;
          this.spawnVfxSprite(hz.vfxKey || "barrel_explosion", hz.x, hz.y - 16, {
            radius: hz.radius * (hz.isVolatileBlood ? 1.48 : 1.25),
            scale: vfxScale,
            life: hz.isVolatileBlood ? 0.78 : 0.52
          });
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
            const st = this.getHeroStats();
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
          // Magma Salamander mortar leaves enemy fire pool on floor!
          if (hz.spawnFirePool) {
            const fDur = hz.firePoolSec || 3.2;
            this.poisonClouds.push({
              x: hz.x, y: hz.y, element: "fire", from: "enemy",
              radius: hz.radius, dmg: Math.max(3, Math.round((hz.dmg || 14) * 0.32)),
              life: fDur, maxLife: fDur, tick: 0
            });
          }
          // Walking out with WASD completely dodges the slam!
          if (dist(this.hero.x, this.hero.y, hz.x, hz.y) <= hz.radius + 14) {
            this.damageHero(hz.dmg, "fire", true, false);
            if (this.state !== "running" && this.state !== "altar") return;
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
        // Walking near loot with WASD picks it up immediately! (or auto-scoop after 5s)
        const nearHero = dist(this.hero.x, this.hero.y, d.x, d.y) <= 78;
        if (nearHero || d.age >= 5.0) {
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
      if (this.particles.length > 220) return;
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
      if (this.floatingTexts.length >= 28) {
        // Evict oldest small number first so big wave/boss banners stay readable!
        const smallIdx = this.floatingTexts.findIndex((f) => f.size <= 22);
        this.floatingTexts.splice(smallIdx >= 0 ? smallIdx : 0, 1);
      }
      this.floatingTexts.push({ x, y, text, color, size, life: duration, maxLife: duration, tag });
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
        "img/props/twin_shrine.png"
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
      if (eng.state === "hideout") {
        this.renderHideout(ctx, eng, vdt);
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

      this.drawBg(ctx, biome);

      this.drawMapModVisuals(ctx, eng, eng.time);
      this.drawSpawnRifts(ctx, eng.spawnRifts || [], eng.time);
      if (eng.breach) this.drawBreachFloor(ctx, eng.breach, eng.time);
      if (eng.activeMapEvent) this.drawPhysicalMapEventFloor(ctx, eng.activeMapEvent, eng.time);

      // Bubbling toxic poison clouds (frustum-culled!)
      const visibleClouds = (eng.poisonClouds || []).filter((c) => inView(c.x, c.y, (c.radius || 120) * 1.4 + 100));
      this.drawPoisonClouds(ctx, visibleClouds, eng.time);

      for (const hz of eng.hazardZones) {
        if (inView(hz.x, hz.y, (hz.radius || 140) * 1.5 + 140)) this.drawHazard(ctx, hz, eng.time);
      }
      this.drawCommanderAuras(ctx, eng, eng.time);
      this.drawJarvanCagesFloor(ctx, eng, eng.time);
      this.drawSkyMeteorWarnings(ctx, eng.skyMeteors, eng.time);
      this.drawEnemyTelegraphs(ctx, eng, eng.time);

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
      list.push({ kind: "hero", y: eng.hero.y, d: eng.hero });
      list.sort((a, b) => a.y - b.y);

      for (const r of list) {
        if (r.kind === "corpse") this.drawCorpse(ctx, r.d);
        else if (r.kind === "prop") this.drawArenaProp(ctx, r.d, eng.time);
        else if (r.kind === "cage_seg") this.drawCageSegment(ctx, r.d.cage, r.d.seg, eng.time);
        else if (r.kind === "hero") this.drawHero(ctx, r.d, eng.time);
        else if (r.kind === "enemy") this.drawEnemy(ctx, r.d, eng.time, eng.hero.focusEnemyId, vdt, eng.hero);
        else if (r.kind === "loot") this.drawLoot(ctx, r.d, eng.time);
      }

      this.drawTotems(ctx, eng, eng.time);
      this.drawOrbitals(ctx, eng, eng.time);
      this.drawBeams(ctx, eng.beams, eng.time);
      this.drawEnemyLasers(ctx, eng, eng.time);

      for (const b of eng.lightningBolts) this.drawBolt(ctx, b);
      for (const p of eng.projectiles) if (inView(p.x, p.y, 150)) this.drawProj(ctx, p, eng.time);
      this.drawSkyMeteorComets(ctx, eng.skyMeteors, eng.time);
      for (const pt of eng.particles) {
        if (inView(pt.x, pt.y, Math.max(160, (pt.maxRadius || pt.radius || 120) * 1.5))) this.drawParticle(ctx, pt, eng.time);
      }

      this.drawFloatingTexts(ctx, eng.floatingTexts);
      ctx.restore();

      // 2. Crisp Screen-Space Atmosphere & Overlays (Ambient Embers, Event/Breach Banner, Edge Indicators, Minimap, Boss HP Bar, Vignettes)
      this.drawAmbientMotes(ctx, biome, vdt, eng.time);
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
      this.drawOrbitals(ctx, eng, time);
      this.drawBeams(ctx, eng.beams, time);
      for (const b of eng.lightningBolts) this.drawBolt(ctx, b);
      for (const p of eng.projectiles) this.drawProj(ctx, p, time);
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
      const pct = clamp(hz.charge / hz.duration, 0, 1);
      ctx.save();

      // v0.5.5: Animated 6-frame PNG Telegraph Runic Sigil stretched in 2.5D perspective (Zero Geometry!)
      // TODO(NANO_BANANA_SWAP): telegraph_sigil_sheet.png (6x1) in ContentCatalog.V055_ASSETS.vfx
      const sigMeta = ContentCatalog?.V055_ASSETS?.vfx?.telegraph_sigil;
      const sigFrame = Math.min(5, Math.floor(pct * 6));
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

      // Readable warning badge
      const cleanLabel = stripEmojiPrefix(hz.label);
      ctx.font = '700 14px "Inter", system-ui, sans-serif';
      const tw = ctx.measureText(cleanLabel).width + 32;
      const ly = hz.y - hz.radius * 0.48 - 28;
      drawRoundedRect(ctx, hz.x - tw / 2, ly, tw, 24, 6);
      ctx.fillStyle = "rgba(24, 8, 16, 0.88)";
      ctx.fill();
      ctx.strokeStyle = pct > 0.78 ? "#facc15" : "#ef4444";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const lib = getIconLib();
      if (lib) lib.drawOnCanvas(ctx, "warning", hz.x - tw / 2 + 14, ly + 12, 14, "#fef08a");

      ctx.fillStyle = "#fef08a";
      ctx.textAlign = "center";
      ctx.fillText(cleanLabel, hz.x + 7, ly + 17);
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
        // 3. Animated commander banner floating emblem above shoulder
        this.drawV070Sheet(ctx, "vfx", "commander_banner_sheet", bannerFrame, cmd.x - cmd.facing * 22, cmd.y - cmd.size * 0.85, 44, 58, {
          anchorY: 0.8,
          alpha: 0.92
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
        const lg = ctx.createLinearGradient(0, -10, 0, 10);
        lg.addColorStop(0, "rgba(56, 189, 248, 0)");
        lg.addColorStop(0.5, ls.color || "#38bdf8");
        lg.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = lg;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(0, -(ls.width || 20) * 0.55, len, (ls.width || 20) * 1.1);
        ctx.fillStyle = "#e0f2fe";
        ctx.globalAlpha = 0.92;
        ctx.fillRect(0, -3.5, len, 7);
        ctx.restore();

        if (hitObs && sparkMeta) {
          this.drawV055Sheet(ctx, sparkMeta, Math.floor(time * 14) % Math.max(1, sparkMeta.cols || 6), endX, endY, 44, 44, {
            anchorY: 0.5,
            additive: true,
            alpha: 0.82
          });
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

          ctx.strokeStyle = pct > 0.7 ? "#fef08a" : "#fb923c";
          ctx.lineWidth = 3.2 + pct * 1.8;
          ctx.globalAlpha = 0.72 + pct * 0.28;
          ctx.setLineDash([14, 7]);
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

    drawBeams(ctx, beams, time) {
      if (!beams || beams.length === 0) return;
      ctx.save();
      for (const b of beams) {
        const a = clamp(b.life / Math.max(0.05, b.maxLife), 0, 1);
        const col = b.color || "#fef08a";
        const w = (b.width || 40) * (0.55 + a * 0.65);

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.lineCap = "round";

        // Outer golden divine aura (fast layered strokes, zero shadowBlur!)
        ctx.globalAlpha = a * 0.36;
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = w * 1.85;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Mid luminous gold-lemon beam
        ctx.globalAlpha = a * 0.85;
        ctx.strokeStyle = col;
        ctx.lineWidth = w * 0.84;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Blinding pure white hot core
        ctx.globalAlpha = a;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = Math.max(4, w * 0.32);
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();

        // Animated Solar Burst sprite at muzzle origin (Sheet 2, Row 3!)
        const frame = Math.floor(time * 16) % 4;
        this.drawVfxSprite(ctx, 2, 3, frame, b.x1, b.y1, 78 + a * 34, time * 5, a, true);

        // Crackling golden energy sparks scattered along beam length
        const dx = b.x2 - b.x1;
        const dy = b.y2 - b.y1;
        const nx = -dy / Math.max(1, Math.hypot(dx, dy));
        const ny = dx / Math.max(1, Math.hypot(dx, dy));
        ctx.fillStyle = "#fef9c3";
        ctx.globalAlpha = a;
        for (let i = 1; i <= 8; i++) {
          const t = i / 9;
          const off = Math.sin(time * 42 + i * 3.7) * (w * 0.52);
          const sx = b.x1 + dx * t + nx * off;
          const sy = b.y1 + dy * t + ny * off;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.4 + a * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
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

    drawHero(ctx, h, time) {
      const weaponClass = this.engine.equipment?.weapon?.weaponClass || null;
      const frenzyStacks = Math.min(5, h.frenzyStacks || 0);
      const hasShadowStep = (h.shadowStepBuff || 0) > 0;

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

      // Golden hexagonal ward shield while Guard [SPACJA] is active
      if (h.guardActive > 0) {
        ctx.save();
        const r = 62 + Math.sin(time * 18) * 3;
        ctx.strokeStyle = "rgba(250, 204, 21, 0.9)";
        ctx.fillStyle = "rgba(250, 204, 21, 0.1)";
        ctx.lineWidth = 3;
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
        const bCol = e.bossData?.color || "#f87171";
        const pulse = 1 + Math.sin(time * 5.2) * 0.06;
        ctx.save();
        ctx.fillStyle = "rgba(220, 38, 38, 0.16)";
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 4, e.size * 0.46 * pulse, e.size * 0.17 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = bCol;
        ctx.lineWidth = 3.2;
        ctx.stroke();

        ctx.strokeStyle = "rgba(254, 240, 138, 0.78)";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -time * 36;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 4, e.size * 0.54, e.size * 0.2, 0, 0, Math.PI * 2);
        ctx.stroke();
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

        const src = e.anim === "attack" ? e.bossData.attack : e.anim === "hurt" ? e.bossData.hurt : e.bossData.idle;
        const img = this.getImg(src);
        if (img && img.complete && img.naturalWidth > 0) {
          const dw = e.size * (img.naturalWidth / img.naturalHeight);
          ctx.drawImage(img, -dw / 2, -e.size + 16 + hoverY, dw, e.size);
          if (e.hitFlash > 0) {
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = clamp(e.hitFlash * 5, 0.28, 0.72);
            ctx.drawImage(img, -dw / 2, -e.size + 16 + hoverY, dw, e.size);
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1;
          }
        }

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
        if (isChamp || e.role === "commander" || (e.pinballStunTimer || 0) > 0) {
          ctx.save();
          const parts = [];
          if (e.role === "commander") parts.push("DOWÓDCA");
          if (isChamp && e.mods.length > 0) parts.push(e.mods.map((m) => m.name).join(" • "));
          if ((e.pinballStunTimer || 0) > 0) parts.push("PINBALL +50% DMG");
          const txt = parts.join(" • ");
          ctx.font = '700 12px "Inter", system-ui, sans-serif';
          const tw = ctx.measureText(txt).width + 26;
          drawRoundedRect(ctx, e.x - tw / 2, barY - 27, tw, 20, 5);
          ctx.fillStyle = "rgba(20, 12, 34, 0.92)";
          ctx.fill();
          ctx.strokeStyle = (e.pinballStunTimer || 0) > 0 ? "#fde047" : "rgba(250, 204, 21, 0.86)";
          ctx.lineWidth = 1.5;
          ctx.stroke();

          const lib = getIconLib();
          if (lib) lib.drawOnCanvas(ctx, (e.pinballStunTimer || 0) > 0 ? "stun" : "crown", e.x - tw / 2 + 11, barY - 17, 12, "#facc15");

          ctx.fillStyle = "#fef08a";
          ctx.textAlign = "center";
          ctx.fillText(txt, e.x + 6, barY - 12.5);
          ctx.restore();
        }
      }

      const hasOverheadBadge = isChamp || e.role === "commander" || (e.pinballStunTimer || 0) > 0;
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
        const img = this.getImg(c.bossData.hurt || c.bossData.idle);
        if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, -c.size / 2, -c.size + 14, c.size, c.size);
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
      const spriteSize = isGold ? 36 : (isRune || isForgeCurrency) ? 42 : 46;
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

      if (visibleEnemies === 0 && offscreenEnemies.length > 0 && !candidates.some((c) => c.prio >= 72)) {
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

        // Directional arrow pointer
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
        ctx.moveTo(11, 0);
        ctx.lineTo(-5, -8);
        ctx.lineTo(-5, 8);
        ctx.closePath();
        ctx.fill();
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
        } else if (e.rarity === "rare" || e.role === "commander") {
          ctx.fillStyle = "#facc15";
          ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
        } else {
          ctx.fillStyle = "rgba(248, 113, 113, 0.72)";
          ctx.fillRect(ex - 1, ey - 1, 2, 2);
        }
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
        } else if (p.element === "blood") {
          sheetIdx = 2; row = 0; rot = time * 16;
        }
        drawn = this.drawVfxSprite(ctx, sheetIdx, row, frame, p.x, p.y, sz, rot, 1, false);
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
      // Outer colored electric glow
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 6;
      strokePts();
      // White hot inner core
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.2;
      strokePts();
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
      } else if (pt.kind === "dust") {
        ctx.fillStyle = pt.color || "rgba(214, 198, 175, 0.55)";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1.5, (pt.size || 6) * (1.25 - a * 0.45)), 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === "dot" || pt.kind === "spark") {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1.5, (pt.size || 4) * 0.65 * a), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawFloatingTexts(ctx, list) {
      for (const f of list) {
        const age = Math.max(0, f.maxLife - f.life);
        const a = clamp(f.life / Math.min(0.35, f.maxLife), 0, 1);
        const isBanner = f.size >= 24;
        const isCrit = f.size >= 20 && !isBanner;
        const popScale = age < 0.14 ? 1 + (1 - age / 0.14) * (isCrit || isBanner ? 0.36 : 0.18) : 1;
        const cleanText = stripEmojiPrefix(f.text);

        ctx.save();
        ctx.globalAlpha = a;
        let drawX = f.x;
        let drawY = f.y;
        if (isBanner) {
          ctx.font = `700 ${Math.round(f.size * 0.85)}px "Cinzel", Georgia, serif`;
          const tw = ctx.measureText(cleanText).width + 32;
          const viewW = this.engine?.state === "hideout" ? CANVAS_W : (CANVAS_W / CAMERA_ZOOM);
          const camX = this.engine?.state === "hideout" ? 0 : (this.camX || 0);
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
        { key: "armor", label: "Pancerz", ico: "shield", suffix: "%" },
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

    // Effective item stats helper (mirrors HordeEngine.getHeroStats scaling for accurate visual comparison!)
    getEffectiveStats(it) {
      if (!it) return { atk: 0, spell: 0, hp: 0, armor: 0, crit: 0, leech: 0, movePct: 0, cdrPct: 0, power: 0 };
      const upMul = 1 + (it.upgrade || 0) * 0.14;
      const forgeMul = 1 + (it.forgeTier || 0) * 0.07; // v0.8.0 Kuźnia Ignisa: +7% per Poziom Kuźni!
      const statMul = upMul * forgeMul;
      const atk = Math.round((it.atk || 0) * statMul);
      const spell = Math.round((it.spell || 0) * statMul);
      const hp = Math.round((it.hp || 0) * statMul);
      const armor = Math.round((it.armor || 0) * (1 + (it.upgrade || 0) * 0.06 + (it.forgeTier || 0) * 0.07));
      const crit = it.crit || 0;
      const leech = it.leech || 0;
      const movePct = it.movePct || 0;
      const cdrPct = it.cdrPct || 0;
      const power = atk * 2.2 + spell * 2.1 + hp * 0.55 + armor * 3.0 + crit * 2.4 + leech * 4.0 + movePct * 2.2 + cdrPct * 2.6;
      const offense = Math.round(atk * 2.4 + spell * 2.3 + crit * 3.0);
      const defense = Math.round(hp * 0.7 + armor * 3.6 + leech * 4.2);
      const tempo = Math.round(movePct * 3.0 + cdrPct * 3.4);
      return { atk, spell, hp, armor, crit, leech, movePct, cdrPct, power, offense, defense, tempo };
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
        { key: "armor", label: "Pancerza", suffix: "%" },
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
          if (this._openPickerKey) {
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

      // Engine Events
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
      const ov = document.querySelector("#center-overlay");
      if (ov) { ov.classList.add("hidden"); ov.innerHTML = ""; }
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
          pills: ["Odrzut co 4.2s", "Bariera 12% HP", "Tarcza"]
        },
        {
          id: "bow",
          name: "Łuk",
          archetype: "Biegacz Wiatru",
          icon: "img/icons/v2/bows/bow_1.png",
          color: "#a3e635",
          pills: ["+15% Biegu", "Co 4. strzał: 5 strzał", "Kołczan"]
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
                ${rep.amp.ampMul > 1 ? `<span class="dpsr-amp-pill">⚡ Mnożniki aktywne: ×${rep.amp.ampMul.toFixed(2)} (${[rep.amp.hasShock ? "Porażenie +25%" : "", rep.amp.hasSunder ? "Rozbicie Pancerza" : ""].filter(Boolean).join(" + ")})</span>` : ""}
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
                    <div><span>Redukcja Obrażeń (Pancerz)</span><strong>${rep.survival.armorPct}%</strong></div>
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
      if (s.armor) tags.push(`<span class="stat-tag">${this.ico("shield", { size: 13 })} Pancerz +${s.armor}%</span>`);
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
              <div class="pd-stat"><span>${this.ico("shield", { size: 13 })} Obrona</span><strong>${Math.round(st.dmgReduction * 100)}%</strong></div>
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
                      <span class="poe-chain-mana" title="Koszt Many">${this.ico("mana", { size: 12, color: "#38bdf8" })} ${sp.manaCost}</span>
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

        let workbenchHtml = `<div class="forge-empty-bench">Wybierz przedmiot z listy po lewej, aby położyć go na Kowadle Ignisa.</div>`;
        if (selIt) {
          const eff = this.getEffectiveStats(selIt);
          const curFT = selIt.forgeTier || 0;
          const maxFT = selIt.maxForgeTier || ((selIt.isEmpowered || selIt.uniqueId) ? 5 : 3);
          const statPills = [];
          if (eff.atk) statPills.push(`⚔️ Atak +${eff.atk}`);
          if (eff.spell) statPills.push(`✨ Moc +${eff.spell}`);
          if (eff.hp) statPills.push(`❤️ Życie +${eff.hp}`);
          if (eff.armor) statPills.push(`🛡️ Pancerz +${eff.armor}%`);
          if (eff.crit) statPills.push(`🎯 Krytyk +${eff.crit}%`);
          if (eff.leech) statPills.push(`🩸 Kradzież +${eff.leech}%`);
          if (eff.movePct) statPills.push(`💨 Ruch +${eff.movePct}%`);
          if (eff.cdrPct) statPills.push(`⏱️ Odnow. -${eff.cdrPct}%`);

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
                preview = `Przelosuje wartości statystyk (90%–116%) dla iLvl ${selIt.itemLevel || 1}, zachowując Kuźnię +${curFT} i Poświatę.`;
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
                  <div class="forge-stat-strip">${statPills.map((p) => `<span>${p}</span>`).join("")}</div>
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
            <section class="forge-workbench">${workbenchHtml}</section>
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
      const refLvl = eng.getVendorReferenceLevel();
      // v0.6.1 Safety Sync: guarantee vendor stock is always strictly matched to player level and has ZERO Legendaries!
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
            <span class="vendor-lvl-badge">⭐ Towary: Poz. ${refLvl}</span>
            <span class="modal-gold-badge">${this.ico("gold", { size: 16 })} <span class="gold-txt">${eng.gold} Złota</span></span>
          </div>
          <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
        </div>

        <div class="vendor-toolbar">
          <p class="modal-desc">„10 przedmiotów dokładnie na Twój <strong>Poziom ${refLvl}</strong> (bez Legend, rzadkie Epiki i <strong style="color:#67e8f9">✦ Poświata</strong>) + <strong>${gemOffers.length === 1 ? "1 Klejnot</strong> (2 od Poz. 25)" : "2 Klejnoty</strong> (cenne Zaklęcie i Wsparcie)"}!”</p>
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
              <h3>🎲 Tajemnicza Paczka (Hazard • dokładnie Poz. ${refLvl})</h3>
              <p class="modal-desc">Losowy przedmiot na wybrany slot (Poz. ${refLvl}, 0.60% na ★ Legendę + szansa na Epik i ✦ Poświatę!) — <strong>${gambleCost} Złota</strong>.</p>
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
        if (rw.gemCount > 0) {
          pills.push(`<span class="bounty-rw-pill rw-gem"><img src="img/icons/gems/prototype/trigger.png" alt="" /> +${rw.gemCount} Klejnot</span>`);
        }
        if (rw.itemMinRarity) {
          const rarLabel = rw.itemMinRarity === "epic" ? "Epicki Relikt" : "Rzadki Relikt";
          pills.push(`<span class="bounty-rw-pill ${rw.empowered ? "rw-empowered" : "rw-item"}">${rw.empowered ? "✦ Nasycony " : "⚔️ "}${rarLabel}</span>`);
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
              const pct = clamp((c.progress / Math.max(1, def.target)) * 100, 0, 100);
              const artSrc = def.artIcon || "img/icons/ui/attack_sword.png";
              const badgeTxt = def.badge || "ZLECENIE";
              return `
                <div class="contract-card parchment-scroll ${c.completed ? "is-done" : ""}" style="--ccol:${def.color}">
                  <div class="contract-pin" aria-hidden="true"></div>
                  <div class="contract-head-v06">
                    <div class="contract-crest" style="--ccol:${def.color}">
                      <img src="${artSrc}" alt="${def.name}" />
                    </div>
                    <div class="contract-title-wrap">
                      <span class="contract-badge">${badgeTxt}</span>
                      <strong>${def.name}</strong>
                    </div>
                    <span class="contract-prog ${c.completed ? "done" : ""}">${c.progress} / ${def.target}</span>
                  </div>
                  <p class="contract-rich-desc">${def.richDesc || def.desc}</p>
                  <div class="contract-bar">
                    <div class="contract-bar-fill" style="width:${pct.toFixed(1)}%"></div>
                  </div>
                  <div class="contract-rw-strip">
                    ${renderRewardPills(def.reward)}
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
          if (res.ok) this.showToast(`Odebrano nagrodę: ${res.def.reward?.label || "Nagroda"}!`, "trophy", "#a3e635");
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
      setTxt("#cd-guard", eng.hero.guardActive > 0 ? "BLOK!" : eng.hero.counterBuff > 0 ? `+35% (${eng.hero.counterBuff.toFixed(1)}s)` : gReady ? "GOTOWE" : `${eng.hero.guardCd.toFixed(1)}s`);

      const lReady = eng.hero.lifeFlask >= 50;
      const lBtn = document.querySelector("#btn-life");
      setW("#fill-life", eng.hero.lifeFlask);
      setTxt("#cd-life", lReady ? `GOTOWE (${Math.round(eng.hero.lifeFlask)}%)` : `${Math.round(eng.hero.lifeFlask)}%`);
      if (lBtn) {
        lBtn.classList.toggle("ready", lReady);
        if (lReady && !this._prevLifeReady) this.pulseEl(lBtn, "just-ready", 680);
      }
      this._prevLifeReady = lReady;

      const sReady = eng.hero.speedFlask >= 50;
      const sBtn = document.querySelector("#btn-speed");
      setW("#fill-speed", eng.hero.speedFlask);
      setTxt("#cd-speed", eng.hero.speedBuff > 0 ? `AKTYWNE ${eng.hero.speedBuff.toFixed(1)}s` : sReady ? `GOTOWE (${Math.round(eng.hero.speedFlask)}%)` : `${Math.round(eng.hero.speedFlask)}%`);
      if (sBtn) {
        sBtn.classList.toggle("ready", sReady);
        sBtn.classList.toggle("is-active", eng.hero.speedBuff > 0);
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
    getMapMonsterLevel, getXpToNextLevel, getGemDropMLvlMul, getItemSellValue,
    generateItem, generateBossUniqueItem, HordeEngine, HordeRenderer, HordeApp
  };
});
