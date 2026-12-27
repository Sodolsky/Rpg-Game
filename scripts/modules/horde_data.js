/* Moduł Statycznych Tabel Danych i Balansu (Horda Podziemi).
 * Odpowiada za: definicje poziomów trudności, biomów, podstawowych wrogów, fal, zaklęć (SPELLS), run/wsparć (RUNES), rzadkości i nazw przedmiotów.
 * Przyjmuje: opcjonalny window.ContentCatalog (dla EXPANSION_ENEMIES); wyłącznie dane deklaratywne bez mutacji stanu gry.
 * Eksportuje: window.Game.Data (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.Data = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  let ContentCatalog = (root && root.ContentCatalog) || null;
  if (!ContentCatalog && typeof require === "function") {
    try { ContentCatalog = require("../content_catalog.js"); } catch (_) {}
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
      desc: "Ten sam poziom mapy, silniejsze potwory (+50% HP, +18% DMG). +35% XP, +12% Złota i lepsza rzadkość!",
      hpMul: 1.50,
      dmgMul: 1.18,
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
      desc: "Ten sam poziom mapy, ekstremalna siła hordy (+135% HP, +36% DMG). +80% XP, +22% Złota i najwyższa szansa na Legendy!",
      hpMul: 2.35,
      dmgMul: 1.36,
      speedMul: 1.20,
      xpMul: 1.80,
      lootBonus: 22,
      gemBonus: 1.38,
      rarityBonus: 7
    }
  };

  // Progressive discovery gates for Gems (v0.9.5 Partia 3 — 39 Support Gems: Triggers + Delivery + Effects!)
  const RUNE_UNLOCK_GATES = {
    trig_atk_cdr: { minLevel: 1, minTier: 1 },
    trig_kill_cdr: { minLevel: 1, minTier: 1 },
    trig_move_cdr: { minLevel: 1, minTier: 1 },
    trig_crit_reset: { minLevel: 2, minTier: 1 },
    trig_hit_proc: { minLevel: 2, minTier: 1 },
    trig_overcharge: { minLevel: 3, minTier: 2 },
    trig_echo: { minLevel: 2, minTier: 1 },
    trig_blood_sacrifice: { minLevel: 3, minTier: 2 },
    trig_step_pulse: { minLevel: 2, minTier: 1 },
    trig_parry_wrath: { minLevel: 3, minTier: 2 },
    del_single: { minLevel: 1, minTier: 1 },
    del_multi: { minLevel: 1, minTier: 1 },
    del_chain: { minLevel: 1, minTier: 1 },
    del_pierce: { minLevel: 2, minTier: 1 },
    del_nova: { minLevel: 2, minTier: 1 },
    del_orbit: { minLevel: 3, minTier: 2 },
    del_fork: { minLevel: 2, minTier: 1 },
    del_vortex: { minLevel: 3, minTier: 2 },
    del_homing: { minLevel: 1, minTier: 1 },
    del_cascade: { minLevel: 2, minTier: 1 },
    del_mine: { minLevel: 2, minTier: 1 },
    del_focused_beam: { minLevel: 3, minTier: 2 },
    eff_none: { minLevel: 1, minTier: 1 },
    eff_burn_spread: { minLevel: 1, minTier: 1 },
    eff_ice_boom: { minLevel: 1, minTier: 1 },
    eff_leech: { minLevel: 1, minTier: 1 },
    eff_shock: { minLevel: 2, minTier: 1 },
    eff_shield: { minLevel: 2, minTier: 1 },
    eff_poison_cloud: { minLevel: 2, minTier: 1 },
    eff_blood_boom: { minLevel: 3, minTier: 2 },
    eff_gold: { minLevel: 3, minTier: 2 },
    eff_executioner: { minLevel: 2, minTier: 1 },
    eff_cursed_ground: { minLevel: 3, minTier: 2 },
    eff_mana_overload: { minLevel: 3, minTier: 2 },
    eff_mana_siphon: { minLevel: 1, minTier: 1 },
    eff_alchemist_plague: { minLevel: 2, minTier: 1 },
    eff_blood_verdict: { minLevel: 3, minTier: 2 },
    eff_crit_amp: { minLevel: 2, minTier: 1 },
    eff_elemental_catalyst: { minLevel: 3, minTier: 2 }
  };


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
        idleSheet: "img/enemies/sheets/boss_skeleton_king_idle_sheet.png",
        idleFrames: 4,
        attackSheet: "img/enemies/sheets/boss_skeleton_king_attack_sheet.png",
        attackFrames: 3,
        facesLeft: false,
        baseSpeed: 120,
        baseRange: 150,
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
        idleSheet: "img/enemies/sheets/boss_magma_colossus_idle_sheet.png",
        idleFrames: 4,
        attackSheet: "img/enemies/sheets/boss_magma_colossus_attack_sheet.png",
        attackFrames: 3,
        facesLeft: true,
        baseSpeed: 116,
        baseRange: 165,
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
        idleSheet: "img/enemies/sheets/boss_shadow_gargoyle_idle_sheet.png",
        idleFrames: 4,
        attackSheet: "img/enemies/sheets/boss_shadow_gargoyle_attack_sheet.png",
        attackFrames: 3,
        facesLeft: true,
        baseSpeed: 135,
        baseRange: 145,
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
        idleSheet: "img/enemies/sheets/boss_ignis_idle_sheet.png",
        idleFrames: 4,
        attackSheet: "img/enemies/sheets/boss_ignis_attack_sheet.png",
        attackFrames: 3,
        specialSheet: "img/enemies/sheets/boss_ignis_special_sheet.png",
        specialFrames: 2,
        facesLeft: true,
        baseSpeed: 118,
        baseRange: 158,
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
        idleFrames: 1,
        facesLeft: false,
        baseSpeed: 128,
        baseRange: 260,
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
      hpMul: 0.96, dmgMul: 0.86, speed: 88, range: 92, atkCd: 1.65, armor: 0.10, size: 118, xp: 6
    },
    bone_archer: {
      key: "bone_archer", name: "Kościany Łucznik", role: "ranged",
      hpMul: 0.62, dmgMul: 0.78, speed: 84, range: 430, atkCd: 2.25, armor: 0.03, size: 110, xp: 6,
      projColor: "#e2e8f0", projSpeed: 310
    },
    grave_hexer: {
      key: "grave_hexer", name: "Klątwiarz", role: "caster",
      hpMul: 0.68, dmgMul: 0.86, speed: 78, range: 400, atkCd: 2.4, armor: 0.04, size: 114, xp: 7,
      projColor: "#c084fc", projSpeed: 265, statusOnHit: "poison"
    },
    cinder_imp: {
      key: "cinder_imp", name: "Ognisty Imp", role: "swarmer",
      hpMul: 0.50, dmgMul: 0.68, speed: 124, range: 78, atkCd: 1.35, armor: 0, size: 96, xp: 5,
      statusOnHit: "burn"
    },
    basalt_golem: {
      key: "basalt_golem", name: "Kamienny Golem", role: "bruiser",
      hpMul: 1.65, dmgMul: 1.28, speed: 66, range: 108, atkCd: 2.45, armor: 0.20, size: 142, xp: 11,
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
      hpMul: 0.98, dmgMul: 0.84, speed: 74, range: 360, atkCd: 2.45, armor: 0.08, size: 126, xp: 9,
      projColor: "#818cf8", projSpeed: 260, allyHasteAura: true
    },
    forge_hound: {
      key: "forge_hound", name: "Ogar Kuźni", role: "swarmer",
      hpMul: 0.58, dmgMul: 0.78, speed: 128, range: 82, atkCd: 1.32, armor: 0.02, size: 102, xp: 6
    },
    soul_automaton: {
      key: "soul_automaton", name: "Automat Dusz", role: "caster",
      hpMul: 1.22, dmgMul: 1.02, speed: 73, range: 390, atkCd: 2.25, armor: 0.18, size: 126, xp: 9,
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
      element: "fire", baseCd: 2.4, manaCost: 6, scale: 1.55, color: "#fb923c", anim: "cast_fire",
      tag: "WYBUCH", shortDesc: "Ognista kula wybuchająca przy trafieniu i podpalająca wrogów."
    },
    spark: {
      id: "spark", name: "Łańcuch Błyskawic", icon: "img/icons/spells/spark.png",
      element: "lightning", baseCd: 2.6, manaCost: 6, scale: 1.35, color: "#fde047", anim: "cast_lightning",
      tag: "PRZESKOK", shortDesc: "Skaczący piorun porażający hordę (+25% obrażeń na Porażeniu)."
    },
    splash: {
      id: "splash", name: "Lodowy Rozbłysk", icon: "img/icons/spells/splash.png",
      element: "cold", baseCd: 3.0, manaCost: 7, scale: 1.4, color: "#38bdf8", anim: "cast_frost",
      tag: "MRÓZ", shortDesc: "Krystaliczna fala lodu zamrażająca i spowalniająca wrogów o 40%."
    },
    orbit_blades: {
      id: "orbit_blades", name: "Wirujące Ostrza", icon: "img/icons/weapons/daggers/rare.png",
      element: "physical", baseCd: 4.2, manaCost: 7, scale: 0.95, color: "#f43f5e", anim: "cast_arcane",
      tag: "ORBITA", shortDesc: "Przyzywa wirujące wokół bohatera ostrza tnące i wykrwawiające hordę."
    },
    meteor_rain: {
      id: "meteor_rain", name: "Deszcz Meteorów", icon: "img/icons/spells/fireball.png",
      element: "fire", baseCd: 5.0, manaCost: 10, scale: 2.05, color: "#f97316", anim: "cast_fire",
      tag: "METEOR", shortDesc: "Zrzuca z nieba płonące meteory miażdżące gęste grupy wrogów!"
    },
    blood_magic: {
      id: "blood_magic", name: "Krwawa Kosa", icon: "img/icons/spells/blood_magic.png",
      element: "blood", baseCd: 2.9, manaCost: 6, scale: 1.5, color: "#e11d48", anim: "cast_blood",
      tag: "BUMERANG", shortDesc: "Przebijająca kosa krwi wracająca do bohatera, krwawi i wysysa życie."
    },
    arcane_nova: {
      id: "arcane_nova", name: "Fala Tajemna", icon: "img/icons/spells/meditation.png",
      element: "arcane", baseCd: 3.5, manaCost: 8, scale: 1.6, color: "#a78bfa", anim: "cast_arcane",
      tag: "ODRZUT", shortDesc: "Fioletowy impuls 360° odpychający hordę i łamiący pancerz."
    },
    poison_orb: {
      id: "poison_orb", name: "Kula Trucizny", icon: "img/icons/gems/prototype/infusion.png",
      element: "poison", baseCd: 3.1, manaCost: 6, scale: 1.35, color: "#4ade80", anim: "cast_blood",
      tag: "KAŁUŻA", shortDesc: "Rozpryskuje się na żrące chmury jadu kumulujące Truciznę."
    },
    light_beam: {
      id: "light_beam", name: "Promień Światła", icon: "img/icons/gems/prototype/payoff.png",
      element: "lightning", baseCd: 3.9, manaCost: 9, scale: 1.9, color: "#fef08a", anim: "cast_lightning",
      tag: "WIĄZKA", shortDesc: "Potężna wiązka światła przeszywająca cały ekran i porażająca cele!"
    },
    heal: {
      id: "heal", name: "Tarcza Odnowy", icon: "img/icons/spells/heal.png",
      element: "utility", baseCd: 6.2, manaCost: 9, scale: 0.16, color: "#4ade80", anim: "cast_barrier",
      tag: "ODNOWA", shortDesc: "Odnawia 16% życia, nakłada tarczę i oczyszcza z podpalenia/jadu."
    },
    mana_singularity: {
      id: "mana_singularity", name: "Wybuch Many",
      icon: "img/icons/spells/meditation.png", // TODO(NANO_BANANA_SWAP): img/icons/spells/mana_singularity.png
      element: "arcane", baseCd: 3.4, manaCost: 8, scale: 1.45, color: "#38bdf8", anim: "cast_arcane",
      tag: "ARCYMAG", shortDesc: "Spala 12% obecnej Many (+7–9% obr. za każdy 1 pkt Many!) w implozji i zostawia Kryształ Rezonansu."
    },
    frost_totem: {
      id: "frost_totem", name: "Totem Mroźnej Straży",
      icon: "img/icons/spells/splash.png", // TODO(NANO_BANANA_SWAP): img/icons/spells/frost_totem.png
      element: "cold", baseCd: 4.6, manaCost: 9, scale: 0.78, color: "#67e8f9", anim: "cast_frost",
      tag: "TOTEM", shortDesc: "Przyzywa kryształowe Totemy (2→3), których mroźne strzały dziedziczą WSZYSTKIE wpięte Kształty i Efekty!"
    },
    blood_lance: {
      id: "blood_lance", name: "Krwawa Lanca",
      icon: "img/icons/spells/blood_magic.png", // TODO(NANO_BANANA_SWAP): img/icons/spells/blood_lance.png
      element: "blood", baseCd: 2.3, manaCost: 6, scale: 1.38, color: "#fb7185", anim: "cast_blood",
      tag: "PRZEBICIE", shortDesc: "Błyskawiczna przebijająca włócznia (+15–30% DMG za każdego przebitego wroga do +150%) nakładająca Krwawienie."
    },
    storm_cyclone: {
      id: "storm_cyclone", name: "Trąba Burzowa",
      icon: "img/icons/spells/spark.png", // TODO(NANO_BANANA_SWAP): img/icons/spells/storm_cyclone.png
      element: "lightning", baseCd: 4.1, manaCost: 9, scale: 0.72, color: "#818cf8", anim: "cast_lightning",
      tag: "TORNADO", shortDesc: "Wędrujące Tornado Błyskawic (maks. 5), które wciąga wrogów i wchłania żywioły napotkanych statusów oraz stref!"
    }
  };

  // Support Gems (v0.9.5 — Cooldown/Trigger Modifiers + Delivery + Extra Effects + PoE manaMul + Quality qMul!)
  const RUNES = {
    // 1. RYTM / WYZWALACZ (Trigger & Cooldown Modifiers!)
    trig_atk_cdr: {
      id: "trig_atk_cdr", slot: "trigger", name: "Szybkie Ciosy", manaMul: 1.22,
      icon: "img/icons/gems/prototype/trigger.png", color: "#fbbf24",
      shortStat: (t, qMul = 1) => `-${Math.round((12 + t * 4) * qMul)}% CD / cios`,
      desc: (t, qMul = 1) => `Każdy atak bronią skraca pozostały czas odnowienia zaklęcia o ${Math.round((12 + t * 4) * qMul)}%!`
    },
    trig_crit_reset: {
      id: "trig_crit_reset", slot: "trigger", name: "Krytyczny Impuls", manaMul: 1.30,
      icon: "img/icons/gems/prototype/trigger.png", color: "#f472b6",
      shortStat: (t, qMul = 1) => `-${Math.round((24 + t * 8) * qMul)}% CD / kryt`,
      desc: (t, qMul = 1) => `Cios krytyczny (broni lub zaklęcia) skraca odnowienie zaklęcia o ${Math.round((24 + t * 8) * qMul)}%.`
    },
    trig_kill_cdr: {
      id: "trig_kill_cdr", slot: "trigger", name: "Krwawy Pęd", manaMul: 1.22,
      icon: "img/icons/gems/prototype/trigger.png", color: "#a78bfa",
      shortStat: (t, qMul = 1) => `-${((0.12 + t * 0.06) * qMul).toFixed(2)}s / zabójstwo`,
      desc: (t, qMul = 1) => `Każdy zabity wróg skraca czas odnowienia zaklęcia o ${((0.12 + t * 0.06) * qMul).toFixed(2)}s!`
    },
    trig_move_cdr: {
      id: "trig_move_cdr", slot: "trigger", name: "Krok Burzy", manaMul: 1.15,
      icon: "img/icons/gems/prototype/trigger.png", color: "#38bdf8",
      shortStat: (t, qMul = 1) => `${(1 + (0.50 + t * 0.35) * qMul).toFixed(2)}× CD w biegu`,
      desc: (t, qMul = 1) => `Bieg na WASD ładuje zaklęcie ${(1 + (0.50 + t * 0.35) * qMul).toFixed(2)}× szybciej i daje +${Math.round((10 + t * 6) * qMul)}% obrażeń!`
    },
    trig_hit_proc: {
      id: "trig_hit_proc", slot: "trigger", name: "Mściwa Kontra", manaMul: 1.30,
      icon: "img/icons/gems/prototype/trigger.png", color: "#ef4444",
      shortStat: (t, qMul = 1) => `Kontra +${Math.round((15 + t * 7) * qMul)}% DMG`,
      desc: (t, qMul = 1) => `Otrzymanie ciosu lub Tarcza [SPACJA] natychmiast odpala zaklęcie (+${Math.round((15 + t * 7) * qMul)}% DMG, CD ${Math.max(1.05, 2.3 - t * 0.25).toFixed(2)}s).`
    },
    trig_overcharge: {
      id: "trig_overcharge", slot: "trigger", category: "trigger", name: "Przeciążenie", manaMul: 1.35,
      icon: "img/icons/gems/prototype/trigger.png", color: "#f97316",
      shortStat: (t, qMul = 1) => `+${Math.round((38 + t * 14) * qMul)}% DMG, +35% CD`,
      desc: (t, qMul = 1) => `Wydłuża odnowienie o +35%, ale daje potężne +${Math.round((38 + t * 14) * qMul)}% obrażeń i +24% zasięgu!`
    },
    trig_echo: {
      id: "trig_echo", slot: "trigger", category: "trigger", name: "Echo Zaklęcia", manaMul: 1.35,
      icon: "img/icons/gems/prototype/trigger.png", color: "#a78bfa",
      shortStat: (t, qMul = 1) => `Echo ${Math.round((60 + t * 6) * qMul)}% (+22% CD)`,
      desc: (t, qMul = 1) => `Każde rzucenie zaklęcia tworzy po 0.28s darmowe widmowe Echo (0 Many) za ${Math.round((60 + t * 6) * qMul)}% obrażeń! Wydłuża odnowienie o +22%.`
    },
    trig_blood_sacrifice: {
      id: "trig_blood_sacrifice", slot: "trigger", category: "trigger", name: "Krwawa Ofiara", manaMul: 0.0,
      icon: "img/icons/spells/blood_magic.png", color: "#e11d48",
      shortStat: (t, qMul = 1) => `0 Many, +${Math.round((28 + t * 10) * qMul)}% DMG, -18% CD`,
      desc: (t, qMul = 1) => `Magia Krwi: zaklęcie kosztuje 0 Many! Poświęca 6% obecnego Życia (zostawia min. 1 HP), dając +${Math.round((28 + t * 10) * qMul)}% więcej obrażeń i -18% czasu odnowienia.`
    },
    trig_step_pulse: {
      id: "trig_step_pulse", slot: "trigger", category: "trigger", name: "Puls Kroku", manaMul: 1.25,
      icon: "img/icons/gems/prototype/trigger.png", // TODO(NANO_BANANA_SWAP): img/icons/gems/trig_step_pulse.png
      color: "#38bdf8",
      shortStat: (t, qMul = 1) => `Darmowy rzut / ${Math.max(145, Math.round((340 - t * 32) / qMul))}px`,
      desc: (t, qMul = 1) => `Co ${Math.max(145, Math.round((340 - t * 32) / qMul))} px przebiegniętego dystansu na WASD wyzwala darmowy rzut zaklęcia (0 Many, limit co 0.65s)!`
    },
    trig_parry_wrath: {
      id: "trig_parry_wrath", slot: "trigger", category: "trigger", name: "Gniew Parady", manaMul: 1.28,
      icon: "img/icons/gems/prototype/trigger.png", // TODO(NANO_BANANA_SWAP): img/icons/gems/trig_parry_wrath.png
      color: "#facc15",
      shortStat: (t, qMul = 1) => `Parada/Unik: Kryt +${Math.round((30 + t * 12) * qMul)}%, -50% CD`,
      desc: (t, qMul = 1) => `Idealna Parada [SPACJA] lub Unik natychmiast odpala gwarantowanie krytyczne zaklęcie (+${Math.round((30 + t * 12) * qMul)}% DMG, 0 Many) i skraca odnowienie o -50%!`
    },

    // 2. SPOSÓB LOTU / KSZTAŁT (Delivery)
    del_single: {
      id: "del_single", slot: "delivery", name: "Skupiony Strzał", manaMul: 1.15,
      icon: "img/icons/gems/prototype/delivery.png", color: "#cbd5e1",
      shortStat: (t, qMul = 1) => `+${Math.round((16 + t * 10) * qMul)}% DMG`,
      desc: (t, qMul = 1) => `Skupia moc w pojedynczym ciosie (+${Math.round((16 + t * 10) * qMul)}% obrażeń; na Tarczy Odnowy także +${Math.round((8 + t * 4) * qMul)}% leczenia).`
    },
    del_multi: {
      id: "del_multi", slot: "delivery", name: "Wachlarz Pocisków", manaMul: 1.30,
      icon: "img/icons/gems/prototype/delivery.png", color: "#38bdf8",
      shortStat: (t) => `+${Math.min(4, t)} pocisk${Math.min(4, t) === 1 ? "" : "i"}`,
      desc: (t, qMul = 1) => `Dodaje +${Math.min(4, t)} dodatkowe pociski w szerokim wachlarzu!${qMul > 1 ? ` (+${Math.round((qMul - 1) * 60)}% mocy z Jakości)` : ""}`
    },
    del_chain: {
      id: "del_chain", slot: "delivery", name: "Przeskok na Wrogów", manaMul: 1.30,
      icon: "img/icons/gems/prototype/delivery.png", color: "#fde047",
      shortStat: (t) => {
        const n = Math.min(8, t * 2);
        return n <= 4 ? `+${n} przeskoki` : `+${n} przeskoków`;
      },
      desc: (t, qMul = 1) => `Uderzenie przeskakuje łańcuchem na +${Math.min(8, t * 2)} pobliskich wrogów!${qMul > 1 ? ` (+${Math.round((qMul - 1) * 60)}% mocy z Jakości)` : ""}`
    },
    del_nova: {
      id: "del_nova", slot: "delivery", name: "Wybuch 360°", manaMul: 1.30,
      icon: "img/icons/gems/prototype/delivery.png", color: "#c084fc",
      shortStat: (t, qMul = 1) => `Krąg ${175 + Math.min(125, Math.round(t * 24 * qMul))}px`,
      desc: (t, qMul = 1) => `Zamienia zaklęcie w falę 360° wokół bohatera (${175 + Math.min(125, Math.round(t * 24 * qMul))}px).`
    },
    del_pierce: {
      id: "del_pierce", slot: "delivery", name: "Przebijająca Linia", manaMul: 1.22,
      icon: "img/icons/gems/prototype/delivery.png", color: "#fb923c",
      shortStat: (t, qMul = 1) => `Przebija +${Math.round((10 + t * 10) * qMul)}%`,
      desc: (t, qMul = 1) => `Pocisk przelatuje przez całą linię hordy (+${Math.round((10 + t * 10) * qMul)}% obrażeń).`
    },
    del_orbit: {
      id: "del_orbit", slot: "delivery", category: "delivery", name: "Orbita Energii", manaMul: 1.22,
      icon: "img/icons/gems/prototype/delivery.png", color: "#2dd4bf",
      shortStat: (t) => `${t >= 3 ? 4 : 3} kule / 3.6s`,
      desc: (t, qMul = 1) => `Zamienia zaklęcie w ${t >= 3 ? 4 : 3} sfery (maks. 8) krążące przez 3.6s (0.28× mocy, wspólny ICD 0.25s). Ponowny rzut odświeża czas i wyzwala Impuls Odnowienia!${qMul > 1 ? ` (+${Math.round((qMul - 1) * 60)}% mocy z Jakości)` : ""}`
    },
    del_fork: {
      id: "del_fork", slot: "delivery", category: "delivery", name: "Rozszczepienie", manaMul: 1.30,
      icon: "img/icons/gems/prototype/delivery.png", color: "#38bdf8",
      shortStat: (t, qMul = 1) => `${t >= 4 ? 3 : 2} odłamki (${Math.round((52 + t * 8) * qMul)}%)${t >= 3 ? " +1 odbicie" : ""}`,
      desc: (t, qMul = 1) => `Główne trafienie zadaje -15% obrażeń, ale rozszczepia się przy trafieniu na ${t >= 4 ? "3 odłamki (0°, ±32°)" : "2 odłamki (±32°)"} za ${Math.round((52 + t * 8) * qMul)}% obrażeń${t >= 3 ? " oraz +1 rykoszet!" : "."}`
    },
    del_vortex: {
      id: "del_vortex", slot: "delivery", category: "delivery", name: "Wir Grawitacji", manaMul: 1.35,
      icon: "img/icons/gems/prototype/delivery.png", color: "#818cf8",
      shortStat: (t, qMul = 1) => `Wir ${(1.5 + t * 0.3).toFixed(1)}s (${Math.round((29 + t * 3) * qMul)}% ×3)`,
      desc: (t, qMul = 1) => `Tworzy w miejscu trafienia osobliwość (${152 + t * 8}px, ${(1.5 + t * 0.3).toFixed(1)}s, +15% CD), która wciąga wrogów, spowalnia o 35% i pulsuje 3× za ${Math.round((29 + t * 3) * qMul)}% mocy zaklęcia!`
    },
    del_homing: {
      id: "del_homing", slot: "delivery", category: "delivery", name: "Poszukiwacz Celów", manaMul: 1.22,
      icon: "img/icons/gems/prototype/delivery.png", // TODO(NANO_BANANA_SWAP): img/icons/gems/del_homing.png
      color: "#67e8f9",
      shortStat: (t, qMul = 1) => `Naprowadzanie +${Math.round((12 + t * 5) * qMul)}% zas.`,
      desc: (t, qMul = 1) => `Pociski i strzały zaklęcia samonaprowadzają się na pobliskich wrogów, zyskując +${Math.round((12 + t * 5) * qMul)}% zasięgu i +${Math.round((8 + t * 4) * qMul)}% celnych obrażeń!`
    },
    del_cascade: {
      id: "del_cascade", slot: "delivery", category: "delivery", name: "Kaskada Fal", manaMul: 1.32,
      icon: "img/icons/gems/prototype/delivery.png", // TODO(NANO_BANANA_SWAP): img/icons/gems/del_cascade.png
      color: "#a78bfa",
      shortStat: (t, qMul = 1) => `${t >= 4 ? 3 : 2}× fala (${Math.round((48 + t * 6) * qMul)}%→+)`,
      desc: (t, qMul = 1) => `Wyzwala ${t >= 4 ? 3 : 2} narastające wybuchy w linii w stronę celu/kursora (${Math.round((48 + t * 6) * qMul)}% mocy na falę, każda kolejna +18% szersza i +15% mocniejsza)!`
    },
    del_mine: {
      id: "del_mine", slot: "delivery", category: "delivery", name: "Runiczna Mina", manaMul: 1.25,
      icon: "img/icons/gems/prototype/delivery.png", // TODO(NANO_BANANA_SWAP): img/icons/gems/del_mine.png
      color: "#fb923c",
      shortStat: (t, qMul = 1) => `${t >= 5 ? 3 : t >= 3 ? 2 : 1}× mina (+${Math.round((20 + t * 8) * qMul)}% wybuch)`,
      desc: (t, qMul = 1) => `Stawia ${t >= 5 ? 3 : t >= 3 ? 2 : 1} Runiczne Miny pod kursorem/wrogiem (maks. 8 aktywnych), które detonują zaklęcie po zbliżeniu wroga z +${Math.round((20 + t * 8) * qMul)}% mocą wybuchu!`
    },
    del_focused_beam: {
      id: "del_focused_beam", slot: "delivery", category: "delivery", name: "Wiązka Skupiona", manaMul: 1.30,
      icon: "img/icons/gems/prototype/delivery.png", // TODO(NANO_BANANA_SWAP): img/icons/gems/del_focused_beam.png
      color: "#fde047",
      shortStat: (t, qMul = 1) => `Laser +${Math.round((25 + (t - 1) * 5) * qMul)}% w Bossów`,
      desc: (t, qMul = 1) => `Koncentruje zaklęcie w natychmiastowy laser przebijający linię w stronę kursora — zadaje +${Math.round((25 + (t - 1) * 5) * qMul)}% więcej obrażeń Bossom i Czempionom!`
    },

    // 3. EFEKT DODATKOWY (Effect)
    eff_none: {
      id: "eff_none", slot: "effect", name: "Czysta Moc", manaMul: 1.15,
      icon: "img/icons/gems/prototype/payoff.png", color: "#94a3b8",
      shortStat: (t, qMul = 1) => `+${Math.round((12 + t * 8) * qMul)}% DMG`,
      desc: (t, qMul = 1) => `Zwiększa obrażenia zaklęcia o +${Math.round((12 + t * 8) * qMul)}%.`
    },
    eff_burn_spread: {
      id: "eff_burn_spread", slot: "effect", name: "Rozprzestrzenianie Ognia", manaMul: 1.22,
      icon: "img/icons/gems/prototype/infusion.png", color: "#fb923c",
      shortStat: (t, qMul = 1) => `Podpalenie (+${Math.round((6 + t * 3) * qMul)}% Ogień)`,
      desc: (t, qMul = 1) => `Podpala wrogów (zaklęcia Ognia +${Math.round((6 + t * 3) * qMul)}% DMG). Po śmierci płonący wróg podpala wszystkich obok!`
    },
    eff_ice_boom: {
      id: "eff_ice_boom", slot: "effect", name: "Wybuch Lodu", manaMul: 1.22,
      icon: "img/icons/gems/prototype/payoff.png", color: "#67e8f9",
      shortStat: (t) => `Mróz + ${(4 + t * 1.2).toFixed(1)}% HP`,
      desc: (t) => `Zamraża wrogów. Po śmierci wybuchają za ${(4 + t * 1.2).toFixed(1)}% HP (limit 1.0× Magii, +60% po reakcji Mrozu)!`
    },
    eff_poison_cloud: {
      id: "eff_poison_cloud", slot: "effect", name: "Trująca Chmura", manaMul: 1.22,
      icon: "img/icons/gems/prototype/infusion.png", color: "#4ade80",
      shortStat: (t) => `Chmura ${(2.5 + t * 0.8).toFixed(1)}s`,
      desc: (t) => `Zatruwa wrogów. Po śmierci zostawiają chmurę jadu na ${(2.5 + t * 0.8).toFixed(1)}s.`
    },
    eff_shock: {
      id: "eff_shock", slot: "effect", name: "Porażenie Burzy", manaMul: 1.22,
      icon: "img/icons/gems/prototype/infusion.png", color: "#fde047",
      shortStat: (t, qMul = 1) => `Porażenie +${Math.round((21 + t * 4) * qMul)}%`,
      desc: (t, qMul = 1) => `Nakłada wzmocnione Porażenie — cel otrzymuje +${Math.round((21 + t * 4) * qMul)}% więcej obrażeń ze wszystkich źródeł (zaklęcia Błyskawic dodatkowo +${Math.round((8 + t * 3) * qMul)}% DMG)!`
    },
    eff_blood_boom: {
      id: "eff_blood_boom", slot: "effect", name: "Krwawa Eksplozja", manaMul: 1.22,
      icon: "img/icons/gems/prototype/payoff.png", color: "#e11d48",
      shortStat: (t) => `Krwaw. + ${(4 + t * 1.1).toFixed(1)}% HP`,
      desc: (t) => `Nakłada Krwawienie. Po śmierci wybuchają za ${(4 + t * 1.1).toFixed(1)}% HP (limit 1.0× Ataku, +60% po reakcji Krwi)!`
    },
    eff_leech: {
      id: "eff_leech", slot: "effect", name: "Kradzież Życia", manaMul: 1.15,
      icon: "img/icons/gems/prototype/utility.png", color: "#f43f5e",
      shortStat: (t, qMul = 1) => `${((3 + t * 1.5) * qMul).toFixed(1)}% Kradz. HP`,
      desc: (t, qMul = 1) => `Leczy Cię za ${((3 + t * 1.5) * qMul).toFixed(1)}% zadanych obrażeń zaklęciem.`
    },
    eff_gold: {
      id: "eff_gold", slot: "effect", name: "Deszcz Złota", manaMul: 1.15,
      icon: "img/icons/gems/prototype/economy.png", color: "#facc15",
      shortStat: (t, qMul = 1) => `+${Math.round((20 + t * 12) * qMul)}% Złota`,
      desc: (t, qMul = 1) => `Wrogowie zabici tym zaklęciem dają +${Math.round((20 + t * 12) * qMul)}% Złota i lepszy łup.`
    },
    eff_shield: {
      id: "eff_shield", slot: "effect", category: "effect", name: "Magiczna Tarcza", manaMul: 1.15,
      icon: "img/icons/gems/prototype/utility.png", color: "#60a5fa",
      shortStat: (t, qMul = 1) => `+${((3 + t * 1.5) * qMul).toFixed(1)}% Bariery`,
      desc: (t, qMul = 1) => `Każde rzucenie zaklęcia daje tarczę równą ${((3 + t * 1.5) * qMul).toFixed(1)}% Maks. Życia (na Tarczy Odnowy podnosi limit Bariery do 45% HP).`
    },
    eff_executioner: {
      id: "eff_executioner", slot: "effect", category: "effect", name: "Kat Egzekutor", manaMul: 1.30,
      icon: "img/icons/gems/prototype/payoff.png", color: "#f43f5e",
      shortStat: (t, qMul = 1) => `+${Math.round((35 + t * 12) * qMul)}% (<40% HP), Dobitka ${Math.min(30, (10 + t * 1.5) * qMul).toFixed(1)}%`,
      desc: (t, qMul = 1) => `Zadaje +${Math.round((35 + t * 12) * qMul)}% więcej obrażeń celom poniżej 40% Życia. Natychmiast dobija wrogów poniżej ${Math.min(30, (10 + t * 1.5) * qMul).toFixed(1)}% Życia oraz Bossów poniżej ${Math.min(20, (6 + t) * qMul).toFixed(1)}% Życia!`
    },
    eff_cursed_ground: {
      id: "eff_cursed_ground", slot: "effect", category: "effect", name: "Przeklęta Ziemia", manaMul: 1.30,
      icon: "img/icons/gems/prototype/infusion.png", color: "#c084fc",
      shortStat: (t, qMul = 1) => `Klątwa +${Math.round((14 + t * 4) * qMul)}% obr. (${(2.7 + t * 0.5).toFixed(1)}s)`,
      desc: (t, qMul = 1) => `Zostawia na ziemi runiczną pieczęć (145px, ${(2.7 + t * 0.5).toFixed(1)}s): wrogowie mają -20% Pancerza, -25% Szybkości i otrzymują +${Math.round((14 + t * 4) * qMul)}% więcej obrażeń ze WSZYSTKICH źródeł!`
    },
    eff_mana_overload: {
      id: "eff_mana_overload", slot: "effect", category: "effect", name: "Przeciążenie Many", manaMul: 1.40,
      icon: "img/icons/gems/prototype/payoff.png", // TODO(NANO_BANANA_SWAP): img/icons/gems/eff_mana_overload.png
      color: "#38bdf8",
      shortStat: (t, qMul = 1) => `Spala ${10 + t * 2}% Maks. Many (+${((2.6 + t * 0.45) * qMul).toFixed(1)}/pkt)`,
      desc: (t, qMul = 1) => `Moc Arcymaga: spala dodatkowo ${10 + t * 2}% Maks. Many przy rzuceniu, dodając aż +${((2.6 + t * 0.45) * qMul).toFixed(1)} płaskich obrażeń za każdy 1 pkt spalonej Many!`
    },
    eff_mana_siphon: {
      id: "eff_mana_siphon", slot: "effect", category: "effect", name: "Kradzież Many", manaMul: 0.85,
      icon: "img/icons/gems/prototype/utility.png", // TODO(NANO_BANANA_SWAP): img/icons/gems/eff_mana_siphon.png
      color: "#22d3ee",
      shortStat: (t, qMul = 1) => `-15% Many, +${((1.5 + t * 0.7) * qMul).toFixed(1)} Many/traf.`,
      desc: (t, qMul = 1) => `Obniża koszt Many łańcucha o -15% (mnożnik ×0.85) i natychmiast odzyskuje +${((1.5 + t * 0.7) * qMul).toFixed(1)} Many za trafienie zaklęciem!`
    },
    eff_alchemist_plague: {
      id: "eff_alchemist_plague", slot: "effect", category: "effect", name: "Zaraza Alchemika", manaMul: 1.25,
      icon: "img/icons/gems/prototype/infusion.png", // TODO(NANO_BANANA_SWAP): img/icons/gems/eff_alchemist_plague.png
      color: "#4ade80",
      shortStat: (t, qMul = 1) => `2× Trucizna + Rozlew (${Math.round((165 + t * 14) * qMul)}px)`,
      desc: (t, qMul = 1) => `Nakłada 2× stosy Trucizny (do 7 stosów, +${Math.round((8 + t * 4) * qMul)}% obrażeń DoT), a po śmierci wroga rozlewa wszystkie jego aktywne stosy Jadu i Krwawienia na sąsiadów w promieniu ${Math.round((165 + t * 14) * qMul)}px!`
    },
    eff_blood_verdict: {
      id: "eff_blood_verdict", slot: "effect", category: "effect", name: "Krwawy Osąd", manaMul: 1.28,
      icon: "img/icons/gems/prototype/payoff.png", // TODO(NANO_BANANA_SWAP): img/icons/gems/eff_blood_verdict.png
      color: "#e11d48",
      shortStat: (t, qMul = 1) => `Detonuje ≥2 Krwawienia (${Math.round((110 + t * 25) * qMul)}%) + 2.5% HP`,
      desc: (t, qMul = 1) => `Nakłada Krwawienie. Trafienie wroga z co najmniej 2 stosami Krwawienia detonuje je za natychmiastowy cios (${Math.round((110 + t * 25) * qMul)}% mocy Krwawienia) i leczy Cię o 2.5% Maks. HP!`
    },
    eff_crit_amp: {
      id: "eff_crit_amp", slot: "effect", category: "effect", name: "Wzmocnienie Krytyczne", manaMul: 1.28,
      icon: "img/icons/gems/prototype/payoff.png", // TODO(NANO_BANANA_SWAP): img/icons/gems/eff_crit_amp.png
      color: "#facc15",
      shortStat: (t, qMul = 1) => `+${Math.round((6 + t * 2) * qMul)}% Kryt, +${Math.round((20 + t * 10) * qMul)}% Obr. Kryt`,
      desc: (t, qMul = 1) => `Dodaje +${Math.round((6 + t * 2) * qMul)}% płaskiej Szansy Krytyka i +${Math.round((20 + t * 10) * qMul)}% Obrażeń Krytycznych! Każdy krytyk zaklęcia daje stos Pędu Kryta (maks. 5, +2% Kryt i +6% Obr. Kryt / stos).`
    },
    eff_elemental_catalyst: {
      id: "eff_elemental_catalyst", slot: "effect", category: "effect", name: "Katalizator Żywiołów", manaMul: 1.32,
      icon: "img/icons/gems/prototype/infusion.png", // TODO(NANO_BANANA_SWAP): img/icons/gems/eff_elemental_catalyst.png
      color: "#c084fc",
      shortStat: (t, qMul = 1) => `+${Math.round((10 + (t - 1) * 5) * qMul)}% DMG/status, -30% CD Reakcji`,
      desc: (t, qMul = 1) => `Zadaje +${Math.round((10 + (t - 1) * 5) * qMul)}% więcej obrażeń za KAŻDY aktywny status na celu i skraca wewnętrzne odnowienie Reakcji Żywiołów o -30%!`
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


  const SPELL_ENCHANT_PROFILES = {
    fireball: { color: "#fb923c", accent: "#fde047", element: "fire" },
    meteor_rain: { color: "#fb923c", accent: "#fde047", element: "fire" },
    spark: { color: "#38bdf8", accent: "#bae6fd", element: "lightning" },
    splash: { color: "#67e8f9", accent: "#e0f2fe", element: "frost" },
    blood_magic: { color: "#ef4444", accent: "#fda4af", element: "blood" },
    arcane_nova: { color: "#c084fc", accent: "#e9d5ff", element: "arcane" },
    orbit_blades: { color: "#c084fc", accent: "#e9d5ff", element: "arcane" },
    poison_orb: { color: "#4ade80", accent: "#bbf7d0", element: "poison" },
    light_beam: { color: "#fde047", accent: "#fef9c3", element: "holy" },
    heal: { color: "#fde047", accent: "#fef9c3", element: "holy" },
    mana_singularity: { color: "#38bdf8", accent: "#c084fc", element: "arcane" },
    frost_totem: { color: "#67e8f9", accent: "#e0f2fe", element: "frost" },
    blood_lance: { color: "#fb7185", accent: "#fda4af", element: "blood" },
    storm_cyclone: { color: "#818cf8", accent: "#fde047", element: "lightning" }
  };


  const EXPANSION_ENEMIES = (ContentCatalog && ContentCatalog.EXPANSION_ENEMIES) ? ContentCatalog.EXPANSION_ENEMIES : {};
  const APEX_PREDATOR_KEYS = (ContentCatalog && ContentCatalog.APEX_PREDATOR_KEYS)
    ? ContentCatalog.APEX_PREDATOR_KEYS
    : Object.freeze(["apex_bloodhound", "phantom_interceptor"]);

  return {
    DIFFICULTIES,
    RUNE_UNLOCK_GATES,
    BIOMES,
    ENEMIES,
    EXPANSION_ENEMIES,
    APEX_PREDATOR_KEYS,
    BLUE_MODS,
    CHAMPION_MODS,
    WAVE_PLAN,
    SPELLS,
    RUNES,
    MAP_MODS,
    RARITIES,
    ITEM_NAMES,
    SPELL_ENCHANT_PROFILES
  };
});
