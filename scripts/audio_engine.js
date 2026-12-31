/* ============================================================================
 * AudioEngine — 100% Autorski Silnik Dźwięku Web Audio API + 6 BGM (v0.5.0)
 * Autor: Sound Designer & Audio Engineer (ROLA D)
 *
 * Architektura v0.5.0 („Żywa Kryjówka & Niepowtarzalne Mapy”):
 * - 100% autorskich sampli .wav w img/audio/custom/ (44.1 kHz, 16-bit PCM)
 *   oraz 6 bezszwowo zapętlonych ścieżek muzycznych BGM w img/audio/bgm/
 *   (Kryjówka `bgm_0_hideout.wav` + 5 biomów `bgm_1..5`).
 * - ZERO zewnętrznych starych paczek audio — wyłącznie czyste autorskie .wav
 *   + wielowarstwowa synteza Web Audio API (ADSR, biquad, pogłos katedralny,
 *   kompresor anty-przesterowy).
 * - Osobne magistrale miksera: sfxGain (domyślnie 0.78) + musicGain (0.32)
 *   + masterGain (globalny mute) + płynny crossfade muzyki między Kryjówką
 *   a 5 biomami (zarówno pod http:// jak i file://).
 * - Wszystkie 5 klas broni (sword, bow, daggers, warhammer, staff), wszystkie
 *   10 zaklęć z eleganckim, stłumionym miksem i ścisłym throttlingiem
 *   (380–520 ms — ZERO spamu w 3× hordzie!), epicki PoE Level-Up, 7 poziomów
 *   rzadkości drop/pickup (gold, common, rare, epic, legendary, unique, rune),
 *   11 nowych dźwięków Kryjówki i zdarzeń mapy (portale, Kuźnia Ignisa,
 *   skrytka, kupiec, zlecenia, Złoty Skarbnik, Pylon Burzy, Rytuał Krwi,
 *   beczki prochu, reakcje żywiołów) oraz pełny zestaw dźwięków walki i UI.
 * - Bezpieczne działanie w Node.js (bez window / AudioContext) oraz automatyczne
 *   odblokowanie Web Audio i start muzyki po pierwszym kliknięciu/klawiszu.
 * - Eksport: window.AudioEngine (przeglądarka) oraz module.exports (CommonJS).
 * ============================================================================ */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.AudioEngine = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const STORAGE_KEY = "horde_audio_prefs_v2";
  const LEGACY_STORAGE_KEY = "horde_audio_prefs_v1";
  const DEFAULT_SFX_VOLUME = 0.78;
  const DEFAULT_MUSIC_VOLUME = 0.32;
  const DEFAULT_MAX_POLYPHONY = 12;
  const DEFAULT_PITCH_JITTER = 0.08; // ±8% losowej wysokości
  const DEFAULT_CROSSFADE_SEC = 1.2;

  const ROUTINE_SPELL_EVENTS = Object.freeze([
    "fire",
    "electric",
    "splash",
    "freeze_crystallize",
    "blades",
    "meteor",
    "blood",
    "arcane",
    "poison",
    "light_beam",
    "heal"
  ]);
  const ROUTINE_SPELL_SET = new Set(ROUTINE_SPELL_EVENTS);

  const EVENT_ALIASES = Object.freeze({
    // Aliasy broni z ContentCatalog
    sword_slash: "sword",
    staff_cast: "staff",
    bow_twang: "bow",
    dagger_flurry: "daggers",
    dagger: "daggers",
    hammer_slam: "warhammer",
    hammer: "warhammer",
    // Aliasy zaklęć
    fireball: "fire",
    chain_lightning: "electric",
    lightning: "electric",
    freeze: "freeze_crystallize",
    ice_cast: "freeze_crystallize",
    frost: "freeze_crystallize",
    ice_freeze: "freeze_crystallize",
    ice_shatter: "shatter",
    whirling_blades: "blades",
    meteor_rain: "meteor",
    blood_scythe: "blood",
    arcane_wave: "arcane",
    poison_orb: "poison",
    holy_beam: "light_beam",
    renewal: "heal",
    // Aliasy walki / bossów / UI / dropu
    guard: "block",
    shield_guard: "block",
    mob_hit: "hit",
    mob_death: "death_boom",
    boss_roar: "monster",
    boss_spawn: "monster",
    totem_plant: "totem_spawn",
    crit_strike: "crit",
    potion_sip: "potion",
    poe_levelup: "levelup",
    gem_discovered: "gem_discover",
    legendary_drop: "legendary_boom",
    unique_drop: "legendary_boom",
    lightning_strike: "legendary_boom",
    epic_spell: "spell_proc_epic",
    epic_chime: "empowered_drop",
    meteor_proc: "spell_proc_epic",
    starter_select: "weapon_select",
    ui_sell: "sell",
    ui_equip: "equip",
    // Aliasy Kryjówki, Portali i Zdarzeń Map (v0.5.0)
    map_portal_open: "portal_open",
    portal: "portal_open",
    portal_spawn: "portal_open",
    portal_warp: "portal_enter",
    shrine: "ritual_complete",
    map_enter: "portal_enter",
    forge_anvil: "anvil_ping",
    forge_craft: "anvil_ping",
    ignis_forge: "anvil_ping",
    anvil: "anvil_ping",
    chest_open: "stash_open",
    stash_unlock: "stash_open",
    merchant_buy: "vendor_buy",
    shop_buy: "vendor_buy",
    bounty_complete: "contract_complete",
    quest_complete: "contract_complete",
    treasure_goblin: "goblin_laugh",
    goblin_spawn: "goblin_laugh",
    pylon_zap: "obelisk_zap",
    storm_pylon: "obelisk_zap",
    blood_ritual: "ritual_complete",
    altar_complete: "ritual_complete",
    barrel_explode: "barrel_boom",
    powder_barrel: "barrel_boom",
    elemental_combo: "combo_reaction",
    reaction_burst: "combo_reaction",
    // Aliasy taktyczne M3 (v0.7.0)
    pinball_stun: "shatter",
    cage_warn: "totem_spawn",
    cage_shatter: "shatter",
    morale_break: "combo_reaction",
    // Aliasy Partii 4 (v0.9.5 — Instynkt Drapieżcy)
    predator_slash_warn: "predator_leap_warn",
    predator_cc_break: "predator_break",
    // Aliasy Aktu II i UI (v0.9.8)
    gong_clock: "clock_gong",
    bulb_pop: "mire_bulb_pop",
    prism_shatter: "frost_prism_shatter",
    ui_click: "socket_snap"
  });

  // =========================================================================
  // 0. ŚCIEŻKI MUZYCZNE KRYJÓWKI + 8 BIOMÓW (9 SEAMLESS LOOPING BGM .WAV)
  // =========================================================================
  const BIOME_MUSIC_TRACKS = Object.freeze({
    hideout: {
      id: "hideout",
      biomeIndex: 0,
      label: "Kryjówka",
      src: "img/audio/bgm/bgm_0_hideout.wav",
      gain: 0.96,
      mood: "Ciemne gotyckie sanktuarium — delikatna lutnia/harfa D-moll, ciepły dron i trzask kominka"
    },
    tron_kosci: {
      id: "tron_kosci",
      biomeIndex: 1,
      label: "Tron Kości",
      src: "img/audio/bgm/bgm_1_tron_kosci.wav",
      gain: 1.0,
      mood: "Mroczny dark-fantasy ambient D-moll, gotycki chór i dzwony katakumb"
    },
    krater_ognia: {
      id: "krater_ognia",
      biomeIndex: 2,
      label: "Krater Ognia",
      src: "img/audio/bgm/bgm_2_krater_ognia.wav",
      gain: 0.96,
      mood: "Wulkaniczne dudnienie, wojenne bębny taiko i płonące akordy E-Phrygian"
    },
    katedra_cienia: {
      id: "katedra_cienia",
      biomeIndex: 3,
      label: "Katedra Cienia",
      src: "img/audio/bgm/bgm_3_katedra_cienia.wav",
      gain: 0.98,
      mood: "Mroczne gotyckie organy kościelne i napięte minorowe arpeggia C-moll"
    },
    kuznia_dusz: {
      id: "kuznia_dusz",
      biomeIndex: 4,
      label: "Kuźnia Dusz",
      src: "img/audio/bgm/bgm_4_kuznia_dusz.wav",
      gain: 0.96,
      mood: "Rytmiczny puls kowadła, ciężkie syntetyczno-metaliczne basy A-moll"
    },
    orbita_lichwaly: {
      id: "orbita_lichwaly",
      biomeIndex: 5,
      label: "Orbita Lichwały",
      src: "img/audio/bgm/bgm_5_orbita_lichwaly.wav",
      gain: 0.98,
      mood: "Epicki kosmiczny dark-synthwave i krystaliczne arpeggia F#-moll"
    },
    amber_plague_mire: {
      id: "amber_plague_mire",
      biomeIndex: 6,
      label: "Topielisko Zarazy",
      src: "img/audio/bgm/bgm_amber_plague_mire.wav",
      gain: 0.94,
      mood: "Mroczne słowiańskie moczary — rytmiczny bęben bagienny, gęsty niski bas i tajemnicze flety"
    },
    eternal_frost_bastion: {
      id: "eternal_frost_bastion",
      biomeIndex: 7,
      label: "Bastion Wiecznego Szronu",
      src: "img/audio/bgm/bgm_eternal_frost_bastion.wav",
      gain: 0.94,
      mood: "Mroźna forteca Północy — epicki chór lodowy, rogi wojenne i kryształowy wiatr"
    },
    golden_chancery_of_time: {
      id: "golden_chancery_of_time",
      biomeIndex: 8,
      label: "Złota Kancelaria Czasu",
      src: "img/audio/bgm/bgm_golden_chancery.wav",
      gain: 0.94,
      mood: "Monumentalny mechanizm zegarowy — tykające wahadła, majestatyczne smyczki i złote dzwony Kronosa"
    }
  });

  const BIOME_MUSIC_ALIASES = Object.freeze({
    "0": "hideout",
    biome_0: "hideout",
    stage_0: "hideout",
    hideout: "hideout",
    kryjowka: "hideout",
    "kryjówka": "hideout",
    lobby: "hideout",
    sanctuary: "hideout",
    sanktuarium: "hideout",

    "1": "tron_kosci",
    biome_1: "tron_kosci",
    stage_1: "tron_kosci",
    tron: "tron_kosci",
    tron_kosci: "tron_kosci",
    "tron kości": "tron_kosci",
    "tron kosci": "tron_kosci",
    throne_of_bones: "tron_kosci",
    bone_throne: "tron_kosci",
    crypt: "tron_kosci",

    "2": "krater_ognia",
    biome_2: "krater_ognia",
    stage_2: "krater_ognia",
    krater: "krater_ognia",
    krater_ognia: "krater_ognia",
    "krater ognia": "krater_ognia",
    burning_abyss: "krater_ognia",
    "płonąca otchłań": "krater_ognia",
    "plonaca otchlan": "krater_ognia",
    abyss: "krater_ognia",
    volcano: "krater_ognia",

    "3": "katedra_cienia",
    biome_3: "katedra_cienia",
    stage_3: "katedra_cienia",
    katedra: "katedra_cienia",
    katedra_cienia: "katedra_cienia",
    "katedra cienia": "katedra_cienia",
    shadow_cathedral: "katedra_cienia",
    cathedral: "katedra_cienia",

    "4": "kuznia_dusz",
    biome_4: "kuznia_dusz",
    stage_4: "kuznia_dusz",
    kuznia: "kuznia_dusz",
    "kuźnia": "kuznia_dusz",
    kuznia_dusz: "kuznia_dusz",
    "kuźnia dusz": "kuznia_dusz",
    "kuznia dusz": "kuznia_dusz",
    forge_of_souls: "kuznia_dusz",
    forge: "kuznia_dusz",

    "5": "orbita_lichwaly",
    biome_5: "orbita_lichwaly",
    stage_5: "orbita_lichwaly",
    orbita: "orbita_lichwaly",
    orbita_lichwaly: "orbita_lichwaly",
    "orbita lichwały": "orbita_lichwaly",
    "orbita lichwaly": "orbita_lichwaly",
    ufo_orbit: "orbita_lichwaly",
    orbit: "orbita_lichwaly",
    space: "orbita_lichwaly",

    // Akt II — dedykowane bezszwowe ścieżki BGM (v0.9.8: P3.23–P3.25)
    "6": "amber_plague_mire",
    biome_6: "amber_plague_mire",
    stage_6: "amber_plague_mire",
    amber_plague_mire: "amber_plague_mire",
    topielisko: "amber_plague_mire",

    "7": "eternal_frost_bastion",
    biome_7: "eternal_frost_bastion",
    stage_7: "eternal_frost_bastion",
    eternal_frost_bastion: "eternal_frost_bastion",
    bastion: "eternal_frost_bastion",

    "8": "golden_chancery_of_time",
    biome_8: "golden_chancery_of_time",
    stage_8: "golden_chancery_of_time",
    golden_chancery_of_time: "golden_chancery_of_time",
    kancelaria: "golden_chancery_of_time"
  });

  // =========================================================================
  // 1. PROFILE RZADKOŚCI ŁUPU (DROP vs PICKUP) — 100% AUTORSKIE .WAV
  // =========================================================================
  const RARITY_PROFILES = Object.freeze({
    gold: {
      key: "gold",
      label: "Złoto",
      color: "#facc15",
      tier: 0,
      priority: 4,
      description: "Czysty, delikatny brzęk złotych monet (autorski loot_coin.wav + lekki dwudźwięk)",
      drop: {
        id: "loot_drop_gold",
        sample: "img/audio/custom/loot_coin.wav",
        fallbackDomId: null,
        sampleGain: 0.44,
        sampleRate: 1.0,
        throttleMs: 45,
        maxConcurrent: 3,
        pitchJitter: 0.08,
        reverb: 0.08,
        durationMs: 220,
        notes: [
          { freq: 1318.51, type: "sine", delay: 0.0, duration: 0.1, attack: 0.003, gain: 0.11 },
          { freq: 1760.0, type: "triangle", delay: 0.04, duration: 0.13, attack: 0.003, gain: 0.09 }
        ]
      },
      pickup: {
        id: "loot_pickup_gold",
        sample: "img/audio/custom/loot_coin.wav",
        fallbackDomId: null,
        sampleGain: 0.5,
        sampleRate: 1.12,
        throttleMs: 35,
        maxConcurrent: 3,
        pitchJitter: 0.08,
        reverb: 0.12,
        durationMs: 250,
        notes: [
          { freq: 1567.98, type: "sine", delay: 0.0, duration: 0.09, attack: 0.003, gain: 0.13 },
          { freq: 1975.53, type: "sine", delay: 0.036, duration: 0.1, attack: 0.003, gain: 0.12 },
          { freq: 2637.02, type: "triangle", delay: 0.072, duration: 0.15, attack: 0.003, gain: 0.1 }
        ]
      }
    },

    common: {
      key: "common",
      label: "Zwykły",
      color: "#cbd5e1",
      tier: 1,
      priority: 2,
      description: "Subtelny, krótki stuk/szelest — lekki i niemęczący przy dużych hordach",
      drop: {
        id: "loot_drop_common",
        sample: "img/audio/custom/loot_common.wav",
        fallbackDomId: null,
        sampleGain: 0.36,
        sampleRate: 1.0,
        throttleMs: 65,
        maxConcurrent: 2,
        pitchJitter: 0.08,
        reverb: 0.02,
        durationMs: 120,
        notes: [
          { freq: 210, freqEnd: 118, type: "triangle", delay: 0.0, duration: 0.08, attack: 0.004, gain: 0.09, filter: { type: "lowpass", freq: 720, q: 0.8 } }
        ],
        noise: { duration: 0.04, gain: 0.035, filter: { type: "bandpass", freq: 950, q: 1.1 } }
      },
      pickup: {
        id: "loot_pickup_common",
        sample: "img/audio/custom/loot_common.wav",
        fallbackDomId: null,
        sampleGain: 0.4,
        sampleRate: 1.18,
        throttleMs: 50,
        maxConcurrent: 2,
        pitchJitter: 0.08,
        reverb: 0.03,
        durationMs: 110,
        notes: [
          { freq: 310, freqEnd: 430, type: "triangle", delay: 0.0, duration: 0.075, attack: 0.004, gain: 0.08, filter: { type: "lowpass", freq: 1450, q: 0.7 } }
        ]
      }
    },

    rare: {
      key: "rare",
      label: "Rzadki",
      color: "#60a5fa",
      tier: 2,
      priority: 6,
      description: "Wyraźny, czysty metaliczny dzwonek (podwójny harmoniczny ton niebieski)",
      drop: {
        id: "loot_drop_rare",
        sample: "img/audio/custom/loot_rare.wav",
        fallbackDomId: null,
        sampleGain: 0.56,
        sampleRate: 1.0,
        throttleMs: 60,
        maxConcurrent: 3,
        pitchJitter: 0.05,
        reverb: 0.24,
        durationMs: 460,
        notes: [
          { freq: 1174.66, type: "sine", delay: 0.0, duration: 0.38, attack: 0.002, gain: 0.16 },
          { freq: 1760.0, type: "triangle", delay: 0.018, duration: 0.34, attack: 0.002, gain: 0.12 },
          { freq: 2349.32, type: "sine", delay: 0.018, duration: 0.22, attack: 0.002, detune: 5, gain: 0.07 }
        ]
      },
      pickup: {
        id: "loot_pickup_rare",
        sample: "img/audio/custom/loot_rare.wav",
        fallbackDomId: null,
        sampleGain: 0.48,
        sampleRate: 1.14,
        throttleMs: 45,
        maxConcurrent: 3,
        pitchJitter: 0.04,
        reverb: 0.22,
        durationMs: 400,
        notes: [
          { freq: 880.0, type: "sine", delay: 0.0, duration: 0.16, attack: 0.002, gain: 0.14 },
          { freq: 1174.66, type: "triangle", delay: 0.045, duration: 0.22, attack: 0.002, gain: 0.16 },
          { freq: 1479.98, type: "sine", delay: 0.09, duration: 0.28, attack: 0.002, gain: 0.13 }
        ]
      }
    },

    epic: {
      key: "epic",
      label: "Epicki",
      color: "#c084fc",
      tier: 3,
      priority: 8,
      description: "Głęboki, mistyczny akord runiczny z rezonansem (fioletowa aura)",
      drop: {
        id: "loot_drop_epic",
        sample: "img/audio/custom/loot_epic.wav",
        fallbackDomId: null,
        sampleGain: 0.62,
        sampleRate: 1.0,
        throttleMs: 80,
        maxConcurrent: 2,
        pitchJitter: 0.03,
        reverb: 0.42,
        durationMs: 820,
        notes: [
          { freq: 110.0, type: "sine", delay: 0.0, duration: 0.58, attack: 0.008, gain: 0.18 },
          { freq: 220.0, type: "triangle", delay: 0.0, duration: 0.68, attack: 0.01, gain: 0.14, filter: { type: "lowpass", freq: 1800, q: 1.0 } },
          { freq: 329.63, type: "sine", delay: 0.025, duration: 0.64, attack: 0.008, detune: -6, gain: 0.13 },
          { freq: 523.25, type: "triangle", delay: 0.05, duration: 0.6, attack: 0.008, detune: 7, gain: 0.11 },
          { freq: 987.77, type: "sine", delay: 0.065, duration: 0.55, attack: 0.006, detune: 4, gain: 0.09 }
        ]
      },
      pickup: {
        id: "loot_pickup_epic",
        sample: "img/audio/custom/ui_equip.wav",
        fallbackDomId: null,
        sampleGain: 0.42,
        sampleRate: 1.08,
        throttleMs: 60,
        maxConcurrent: 2,
        pitchJitter: 0.03,
        reverb: 0.4,
        durationMs: 700,
        notes: [
          { freq: 329.63, type: "triangle", delay: 0.0, duration: 0.24, attack: 0.005, gain: 0.15 },
          { freq: 440.0, type: "sine", delay: 0.045, duration: 0.28, attack: 0.005, gain: 0.16 },
          { freq: 523.25, type: "triangle", delay: 0.09, duration: 0.34, attack: 0.005, gain: 0.14 },
          { freq: 659.25, type: "sine", delay: 0.135, duration: 0.44, attack: 0.005, detune: 5, gain: 0.16 },
          { freq: 987.77, type: "sine", delay: 0.175, duration: 0.5, attack: 0.005, gain: 0.11 }
        ]
      }
    },

    legendary: {
      key: "legendary",
      label: "Legendarny",
      color: "#f59e0b",
      tier: 4,
      priority: 10,
      description: "IKONICZNY PoE SHWING / TING! — kinowe uderzenie sub-błyskawicy + majestatyczny dzwon katedralny i złoty pogłos",
      drop: {
        id: "loot_drop_legendary",
        sample: "img/audio/custom/loot_legendary_ting.wav",
        fallbackDomId: null,
        sampleGain: 0.78,
        sampleRate: 1.0,
        throttleMs: 40,
        maxConcurrent: 3,
        pitchJitter: 0.012,
        reverb: 0.88,
        durationMs: 1680,
        hasSubBass: true,
        hasLightningStrike: true,
        notes: [
          { freq: 82.41, freqEnd: 36.0, type: "sine", delay: 0.0, duration: 0.68, attack: 0.003, gain: 0.28, reverb: 0.22 },
          { freq: 293.66, type: "triangle", delay: 0.014, duration: 1.2, attack: 0.006, gain: 0.14, filter: { type: "lowpass", freq: 2400, q: 0.9 }, reverb: 0.62 },
          { freq: 440.0, type: "sine", delay: 0.022, duration: 1.15, attack: 0.006, detune: -5, gain: 0.13, reverb: 0.68 },
          { freq: 739.99, type: "triangle", delay: 0.03, duration: 1.1, attack: 0.006, detune: 6, gain: 0.11, reverb: 0.74 },
          { freq: 1174.66, type: "sine", delay: 0.0, duration: 1.5, attack: 0.0015, gain: 0.26, reverb: 0.84 },
          { freq: 2349.32, type: "sine", delay: 0.0, duration: 1.3, attack: 0.0015, detune: 4, gain: 0.18, reverb: 0.9 },
          { freq: 3520.0, type: "sine", delay: 0.004, duration: 0.92, attack: 0.002, detune: -3, gain: 0.11, reverb: 0.92 }
        ],
        noise: { delay: 0.0, duration: 0.13, gain: 0.1, filter: { type: "bandpass", freq: 4200, freqEnd: 1600, q: 1.1 }, reverb: 0.64 },
        extraNoises: [
          { delay: 0.02, duration: 0.34, gain: 0.05, filter: { type: "highpass", freq: 6200, q: 0.8 }, reverb: 0.82 }
        ]
      },
      pickup: {
        id: "loot_pickup_legendary",
        sample: "img/audio/custom/loot_coin.wav",
        fallbackDomId: null,
        sampleGain: 0.42,
        sampleRate: 1.2,
        throttleMs: 40,
        maxConcurrent: 3,
        pitchJitter: 0.015,
        reverb: 0.74,
        durationMs: 1120,
        hasSubBass: true,
        notes: [
          { freq: 146.83, type: "sine", delay: 0.0, duration: 0.65, attack: 0.005, gain: 0.2, reverb: 0.38 },
          { freq: 587.33, type: "triangle", delay: 0.0, duration: 0.35, attack: 0.003, gain: 0.16, reverb: 0.48 },
          { freq: 739.99, type: "sine", delay: 0.055, duration: 0.42, attack: 0.003, gain: 0.17, reverb: 0.56 },
          { freq: 880.0, type: "triangle", delay: 0.11, duration: 0.48, attack: 0.003, gain: 0.18, reverb: 0.62 },
          { freq: 1174.66, type: "sine", delay: 0.165, duration: 0.85, attack: 0.002, detune: 4, gain: 0.24, reverb: 0.78 },
          { freq: 1479.98, type: "sine", delay: 0.215, duration: 0.78, attack: 0.002, gain: 0.15, reverb: 0.84 }
        ]
      }
    },

    unique: {
      key: "unique",
      label: "Unikat",
      color: "#fb923c",
      tier: 5,
      priority: 10,
      description: "MITYCZNY EFEKT WOW — głęboki kinowy grzmot błyskawicy + podwójny katedralny dzwon PoE TING! z ogonem pogłosu",
      drop: {
        id: "loot_drop_unique",
        sample: "img/audio/custom/loot_unique_ting.wav",
        fallbackDomId: null,
        sampleGain: 0.82,
        sampleRate: 1.0,
        throttleMs: 40,
        maxConcurrent: 3,
        pitchJitter: 0.01,
        reverb: 0.94,
        durationMs: 1950,
        hasSubBass: true,
        hasLightningStrike: true,
        notes: [
          { freq: 65.41, freqEnd: 30.0, type: "sine", delay: 0.0, duration: 0.85, attack: 0.003, gain: 0.3, reverb: 0.26 },
          { freq: 329.63, type: "triangle", delay: 0.016, duration: 1.4, attack: 0.006, gain: 0.15, filter: { type: "lowpass", freq: 2600, q: 0.9 }, reverb: 0.72 },
          { freq: 493.88, type: "sine", delay: 0.026, duration: 1.35, attack: 0.006, detune: -5, gain: 0.14, reverb: 0.76 },
          { freq: 830.61, type: "triangle", delay: 0.036, duration: 1.3, attack: 0.006, detune: 6, gain: 0.12, reverb: 0.8 },
          { freq: 1318.51, type: "sine", delay: 0.0, duration: 1.75, attack: 0.0015, gain: 0.28, reverb: 0.9 },
          { freq: 1975.53, type: "sine", delay: 0.02, duration: 1.6, attack: 0.0015, detune: -4, gain: 0.18, reverb: 0.92 },
          { freq: 2637.02, type: "sine", delay: 0.0, duration: 1.5, attack: 0.0015, detune: 5, gain: 0.2, reverb: 0.94 },
          { freq: 3951.07, type: "sine", delay: 0.012, duration: 1.05, attack: 0.002, gain: 0.12, reverb: 0.95 }
        ],
        noise: { delay: 0.0, duration: 0.16, gain: 0.11, filter: { type: "bandpass", freq: 3800, freqEnd: 1200, q: 1.0 }, reverb: 0.7 },
        extraNoises: [
          { delay: 0.025, duration: 0.42, gain: 0.06, filter: { type: "highpass", freq: 6400, q: 0.8 }, reverb: 0.88 }
        ]
      },
      pickup: {
        id: "loot_pickup_unique",
        sample: "img/audio/custom/loot_coin.wav",
        fallbackDomId: null,
        sampleGain: 0.44,
        sampleRate: 1.26,
        throttleMs: 40,
        maxConcurrent: 3,
        pitchJitter: 0.012,
        reverb: 0.82,
        durationMs: 1280,
        hasSubBass: true,
        notes: [
          { freq: 164.81, type: "sine", delay: 0.0, duration: 0.75, attack: 0.005, gain: 0.22, reverb: 0.42 },
          { freq: 659.25, type: "triangle", delay: 0.0, duration: 0.36, attack: 0.003, gain: 0.17, reverb: 0.52 },
          { freq: 830.61, type: "sine", delay: 0.05, duration: 0.42, attack: 0.003, gain: 0.18, reverb: 0.6 },
          { freq: 987.77, type: "triangle", delay: 0.1, duration: 0.5, attack: 0.003, gain: 0.19, reverb: 0.68 },
          { freq: 1318.51, type: "sine", delay: 0.15, duration: 0.92, attack: 0.002, detune: 4, gain: 0.25, reverb: 0.84 },
          { freq: 1975.53, type: "sine", delay: 0.2, duration: 0.86, attack: 0.002, detune: -3, gain: 0.17, reverb: 0.88 },
          { freq: 2637.02, type: "sine", delay: 0.245, duration: 0.82, attack: 0.002, gain: 0.13, reverb: 0.9 }
        ]
      }
    },

    rune: {
      key: "rune",
      label: "Runa",
      color: "#2dd4bf",
      tier: 3,
      priority: 9,
      description: "Krystaliczny, skrzący arpeggio klejnotu (autorski loot_gem.wav + 3 czyste tony)",
      drop: {
        id: "loot_drop_rune",
        sample: "img/audio/custom/loot_gem.wav",
        fallbackDomId: null,
        sampleGain: 0.62,
        sampleRate: 1.0,
        throttleMs: 55,
        maxConcurrent: 3,
        pitchJitter: 0.03,
        reverb: 0.48,
        durationMs: 760,
        notes: [
          { freq: 1046.5, type: "sine", delay: 0.0, duration: 0.3, attack: 0.002, gain: 0.16, reverb: 0.4 },
          { freq: 1567.98, type: "sine", delay: 0.052, duration: 0.36, attack: 0.002, gain: 0.17, reverb: 0.46 },
          { freq: 2349.32, type: "triangle", delay: 0.104, duration: 0.5, attack: 0.002, detune: 3, gain: 0.14, reverb: 0.54 }
        ]
      },
      pickup: {
        id: "loot_pickup_rune",
        sample: "img/audio/custom/loot_gem.wav",
        fallbackDomId: null,
        sampleGain: 0.54,
        sampleRate: 1.14,
        throttleMs: 45,
        maxConcurrent: 3,
        pitchJitter: 0.03,
        reverb: 0.52,
        durationMs: 660,
        notes: [
          { freq: 1567.98, type: "sine", delay: 0.0, duration: 0.22, attack: 0.002, gain: 0.16, reverb: 0.4 },
          { freq: 1975.53, type: "sine", delay: 0.04, duration: 0.28, attack: 0.002, gain: 0.17, reverb: 0.46 },
          { freq: 2637.02, type: "sine", delay: 0.08, duration: 0.48, attack: 0.002, gain: 0.18, reverb: 0.58 }
        ]
      }
    }
  });

  // Polskie aliasy i normalizacja kluczy rzadkości
  const RARITY_ALIASES = Object.freeze({
    gold: "gold",
    zloto: "gold",
    "złoto": "gold",
    coin: "gold",
    coins: "gold",
    common: "common",
    zwykly: "common",
    "zwykły": "common",
    rare: "rare",
    rzadki: "rare",
    epic: "epic",
    epicki: "epic",
    legendary: "legendary",
    legendarny: "legendary",
    unique: "unique",
    unikat: "unique",
    unikatowy: "unique",
    boss_unique: "unique",
    mythic: "unique",
    rune: "rune",
    runa: "rune",
    gem: "rune"
  });

  // =========================================================================
  // 2. PROFILE ZDARZEŃ WALKI, 5 BRONI, 10 ZAKLĘĆ I UI (100% AUTORSKIE .WAV)
  // =========================================================================
  const EVENT_PROFILES = Object.freeze({
    // --- 5 KLAS BRONI ---
    sword: {
      name: "sword",
      description: "Ostry metaliczny świst klingi + stalowy podźwięk",
      samples: ["img/audio/custom/weapon_sword.wav"],
      fallbackDomId: null,
      sampleGain: 0.56,
      sampleRate: 1.0,
      throttleMs: 55,
      maxConcurrent: 3,
      priority: 3,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 240,
      reverb: 0.06,
      noise: { duration: 0.055, gain: 0.045, filter: { type: "bandpass", freq: 2600, freqEnd: 950, q: 1.5 } },
      notes: [
        { freq: 520, freqEnd: 195, type: "triangle", delay: 0.0, duration: 0.055, attack: 0.002, gain: 0.045 }
      ]
    },

    bow: {
      name: "bow",
      description: "Sprężyste napięcie/puszczenie cięciwy + szybki świst lotki strzały",
      samples: ["img/audio/custom/weapon_bow.wav"],
      fallbackDomId: null,
      sampleGain: 0.56,
      sampleRate: 1.0,
      throttleMs: 60,
      maxConcurrent: 3,
      priority: 3,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 250,
      reverb: 0.06,
      notes: [
        { freq: 235, freqEnd: 165, type: "triangle", delay: 0.0, duration: 0.07, attack: 0.002, gain: 0.07 }
      ],
      noise: { delay: 0.015, duration: 0.085, gain: 0.045, filter: { type: "bandpass", freq: 3400, freqEnd: 1450, q: 2.0 } }
    },

    daggers: {
      name: "daggers",
      description: "Błyskawiczne podwójne cięcie ostrymi sztyletami",
      samples: ["img/audio/custom/weapon_daggers.wav"],
      fallbackDomId: null,
      sampleGain: 0.52,
      sampleRate: 1.0,
      throttleMs: 55,
      maxConcurrent: 3,
      priority: 3,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 220,
      reverb: 0.04,
      notes: [
        { freq: 1480, freqEnd: 620, type: "triangle", delay: 0.0, duration: 0.04, attack: 0.0015, gain: 0.055, filter: { type: "highpass", freq: 720, q: 0.9 } },
        { freq: 1840, freqEnd: 780, type: "triangle", delay: 0.065, duration: 0.042, attack: 0.0015, gain: 0.06, filter: { type: "highpass", freq: 820, q: 0.9 } }
      ],
      noise: { delay: 0.0, duration: 0.045, gain: 0.04, filter: { type: "bandpass", freq: 4200, freqEnd: 1900, q: 1.8 } }
    },

    warhammer: {
      name: "warhammer",
      description: "Głęboki, potężny sub-bassowy grzmot Młota Dwuręcznego i kruszenie kamienia",
      samples: ["img/audio/custom/weapon_warhammer.wav"],
      fallbackDomId: null,
      sampleGain: 0.68,
      sampleRate: 1.0,
      throttleMs: 95,
      maxConcurrent: 2,
      priority: 4,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 460,
      reverb: 0.16,
      hasSubBass: true,
      notes: [
        { freq: 118, freqEnd: 36, type: "sine", delay: 0.015, duration: 0.22, attack: 0.002, gain: 0.18, reverb: 0.12 },
        { freq: 240, freqEnd: 76, type: "triangle", delay: 0.015, duration: 0.14, attack: 0.002, gain: 0.1, filter: { type: "lowpass", freq: 620, q: 1.1 }, reverb: 0.14 }
      ],
      noise: { delay: 0.015, duration: 0.12, gain: 0.06, filter: { type: "lowpass", freq: 950, freqEnd: 220, q: 1.0 }, reverb: 0.16 }
    },

    staff: {
      name: "staff",
      description: "Eteryczny, krystaliczno-arkanyczny rezonans Kostura Żywiołów",
      samples: ["img/audio/custom/weapon_staff.wav"],
      fallbackDomId: null,
      sampleGain: 0.52,
      sampleRate: 1.0,
      throttleMs: 75,
      maxConcurrent: 3,
      priority: 3,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 300,
      reverb: 0.22,
      notes: [
        { freq: 523.25, freqEnd: 659.25, type: "sine", delay: 0.0, duration: 0.13, attack: 0.008, gain: 0.075, reverb: 0.22 },
        { freq: 1046.5, freqEnd: 1318.51, type: "sine", delay: 0.012, duration: 0.14, attack: 0.01, gain: 0.045, reverb: 0.28 }
      ]
    },

    // --- 10 ZAKLĘĆ & EFEKTÓW WOW (ELEGANCKIE, STŁUMIONE, THROTTLE 380–520 ms!) ---
    fire: {
      name: "fire",
      description: "Ciepły ognisty wybuch + trzask płomienia (stłumiony, limit 420 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_fire.wav"],
      fallbackDomId: null,
      sampleGain: 0.36,
      sampleRate: 1.0,
      throttleMs: 420,
      maxConcurrent: 2,
      priority: 4,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 380,
      reverb: 0.14,
      noise: { duration: 0.14, gain: 0.05, filter: { type: "lowpass", freq: 1350, freqEnd: 280, q: 1.1 } },
      notes: [
        { freq: 155, freqEnd: 56, type: "sine", delay: 0.0, duration: 0.13, attack: 0.004, gain: 0.07 }
      ]
    },

    electric: {
      name: "electric",
      description: "Ostry, soczysty trzask elektrycznego łuku (stłumiony, limit 420 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_lightning.wav"],
      fallbackDomId: null,
      sampleGain: 0.34,
      sampleRate: 1.0,
      throttleMs: 420,
      maxConcurrent: 2,
      priority: 4,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 300,
      reverb: 0.14,
      notes: [
        { freq: 1680, freqEnd: 460, type: "sawtooth", delay: 0.0, duration: 0.075, attack: 0.002, gain: 0.055, filter: { type: "bandpass", freq: 2400, q: 2.0 } },
        { freq: 2400, freqEnd: 920, type: "square", delay: 0.025, duration: 0.055, attack: 0.002, gain: 0.035, filter: { type: "highpass", freq: 1700, q: 1.0 } }
      ]
    },

    splash: {
      name: "splash",
      description: "Czysty, suchy krystaliczny mróz (ZERO wody, limit 420 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_ice_freeze.wav"],
      fallbackDomId: null,
      sampleGain: 0.36,
      sampleRate: 1.04,
      throttleMs: 420,
      maxConcurrent: 2,
      priority: 4,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 380,
      reverb: 0.32,
      noise: { delay: 0.0, duration: 0.14, gain: 0.045, filter: { type: "bandpass", freq: 5000, freqEnd: 7600, q: 2.2 }, reverb: 0.32 },
      notes: [
        { freq: 1480.0, type: "sine", delay: 0.0, duration: 0.18, attack: 0.003, detune: -4, gain: 0.08, reverb: 0.32 },
        { freq: 2960.0, type: "sine", delay: 0.024, duration: 0.2, attack: 0.003, detune: 5, gain: 0.07, reverb: 0.38 },
        { freq: 4186.01, type: "triangle", delay: 0.048, duration: 0.18, attack: 0.002, gain: 0.05, reverb: 0.42 }
      ]
    },

    freeze_crystallize: {
      name: "freeze_crystallize",
      description: "Czysty, suchy krystaliczny mróz — wysokie szklane harmoniczne (1480→2960→4186 Hz) + szmer krystalizacji (4800–7600 Hz), ZERO wody",
      routineSpell: true,
      samples: ["img/audio/custom/spell_ice_freeze.wav"],
      fallbackDomId: null,
      sampleGain: 0.38,
      sampleRate: 1.0,
      throttleMs: 380,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.07,
      durationMs: 420,
      reverb: 0.38,
      noise: { delay: 0.0, duration: 0.16, gain: 0.055, filter: { type: "bandpass", freq: 4800, freqEnd: 7600, q: 2.2 }, reverb: 0.38 },
      notes: [
        { freq: 1480.0, type: "sine", delay: 0.0, duration: 0.22, attack: 0.003, detune: -5, gain: 0.1, reverb: 0.38 },
        { freq: 2217.46, type: "sine", delay: 0.016, duration: 0.22, attack: 0.003, detune: 4, gain: 0.085, reverb: 0.42 },
        { freq: 2960.0, type: "sine", delay: 0.032, duration: 0.24, attack: 0.003, detune: 6, gain: 0.095, reverb: 0.46 },
        { freq: 4186.01, type: "triangle", delay: 0.052, duration: 0.22, attack: 0.002, detune: -4, gain: 0.065, filter: { type: "highpass", freq: 2400, q: 0.8 }, reverb: 0.5 }
      ]
    },

    shatter: {
      name: "shatter",
      description: "Ostre, suche roztrzaskanie kryształu lodu/szkła — impuls 2600–6200 Hz + kaskada odłamków, ZERO wody",
      samples: ["img/audio/custom/spell_ice_shatter.wav"],
      fallbackDomId: null,
      sampleGain: 0.52,
      sampleRate: 1.0,
      throttleMs: 110,
      maxConcurrent: 3,
      priority: 7,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 360,
      reverb: 0.32,
      noise: { delay: 0.0, duration: 0.08, gain: 0.09, filter: { type: "bandpass", freq: 5600, freqEnd: 2800, q: 1.6 }, reverb: 0.26 },
      notes: [
        { freq: 2793.83, type: "triangle", delay: 0.0, duration: 0.08, attack: 0.001, gain: 0.11, pitchJitter: 0.05, reverb: 0.3 },
        { freq: 3520.0, type: "sine", delay: 0.018, duration: 0.09, attack: 0.001, detune: 5, gain: 0.1, pitchJitter: 0.05, reverb: 0.34 },
        { freq: 4434.92, type: "triangle", delay: 0.04, duration: 0.095, attack: 0.001, detune: -6, gain: 0.085, pitchJitter: 0.06, reverb: 0.38 },
        { freq: 5274.04, type: "sine", delay: 0.066, duration: 0.1, attack: 0.001, detune: 7, gain: 0.07, pitchJitter: 0.06, reverb: 0.4 },
        { freq: 3135.96, type: "sine", delay: 0.094, duration: 0.11, attack: 0.001, detune: -4, gain: 0.06, pitchJitter: 0.05, reverb: 0.38 }
      ]
    },

    blades: {
      name: "blades",
      description: "Wirujące stalowe ostrza z efektem Dopplera (stłumione, limit 440 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_blades.wav"],
      fallbackDomId: null,
      sampleGain: 0.36,
      sampleRate: 1.0,
      throttleMs: 440,
      maxConcurrent: 2,
      priority: 4,
      pitchJitter: 0.07,
      durationMs: 380,
      reverb: 0.18,
      notes: [
        { freq: 1680, freqEnd: 1240, type: "sine", delay: 0.0, duration: 0.12, attack: 0.004, gain: 0.06 },
        { freq: 2240, freqEnd: 1620, type: "triangle", delay: 0.1, duration: 0.12, attack: 0.004, gain: 0.05 }
      ],
      noise: { delay: 0.0, duration: 0.18, gain: 0.045, filter: { type: "bandpass", freq: 2400, freqEnd: 3800, q: 2.2 } }
    },

    meteor: {
      name: "meteor",
      description: "Świst spadającego meteoru + głęboki kinowy wybuch (limit 520 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_meteor.wav"],
      fallbackDomId: null,
      sampleGain: 0.44,
      sampleRate: 1.0,
      throttleMs: 520,
      maxConcurrent: 2,
      priority: 7,
      pitchJitter: 0.05,
      durationMs: 780,
      reverb: 0.36,
      hasSubBass: true,
      notes: [
        { freq: 720, freqEnd: 190, type: "sine", delay: 0.0, duration: 0.2, attack: 0.04, gain: 0.06, reverb: 0.24 },
        { freq: 112, freqEnd: 32, type: "sine", delay: 0.22, duration: 0.42, attack: 0.003, gain: 0.18, reverb: 0.22 }
      ],
      noise: { delay: 0.22, duration: 0.36, gain: 0.08, filter: { type: "lowpass", freq: 1600, freqEnd: 220, q: 1.1 }, reverb: 0.34 }
    },

    blood: {
      name: "blood",
      description: "Mroczny, wibrujący świst kosy krwi (stłumiony, limit 440 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_blood.wav"],
      fallbackDomId: null,
      sampleGain: 0.36,
      sampleRate: 1.0,
      throttleMs: 440,
      maxConcurrent: 2,
      priority: 4,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 360,
      reverb: 0.18,
      notes: [
        { freq: 145, freqEnd: 62, type: "sine", delay: 0.0, duration: 0.15, attack: 0.005, gain: 0.09 },
        { freq: 207.65, freqEnd: 138.59, type: "triangle", delay: 0.02, duration: 0.14, attack: 0.006, gain: 0.055, filter: { type: "lowpass", freq: 720, q: 1.4 } }
      ]
    },

    arcane: {
      name: "arcane",
      description: "Pulsująca fioletowa fala tajemna (stłumiona, limit 420 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_arcane.wav"],
      fallbackDomId: null,
      sampleGain: 0.36,
      sampleRate: 1.0,
      throttleMs: 420,
      maxConcurrent: 2,
      priority: 5,
      pitchJitter: 0.06,
      durationMs: 400,
      reverb: 0.34,
      notes: [
        { freq: 293.66, type: "sine", delay: 0.0, duration: 0.24, attack: 0.014, gain: 0.075, reverb: 0.32 },
        { freq: 440.0, type: "sine", delay: 0.015, duration: 0.26, attack: 0.014, detune: -4, gain: 0.07, reverb: 0.36 },
        { freq: 880.0, type: "triangle", delay: 0.03, duration: 0.26, attack: 0.012, detune: 5, gain: 0.05, reverb: 0.42 }
      ]
    },

    poison: {
      name: "poison",
      description: "Syczący, kwaśny rozprysk jadu (stłumiony, limit 440 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_poison.wav"],
      fallbackDomId: null,
      sampleGain: 0.34,
      sampleRate: 1.0,
      throttleMs: 440,
      maxConcurrent: 2,
      priority: 4,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 360,
      reverb: 0.16,
      noise: { delay: 0.0, duration: 0.2, gain: 0.06, filter: { type: "bandpass", freq: 4600, freqEnd: 2400, q: 1.8 } },
      notes: [
        { freq: 340, freqEnd: 150, type: "sawtooth", delay: 0.0, duration: 0.12, attack: 0.006, gain: 0.045, filter: { type: "bandpass", freq: 950, q: 1.5 } }
      ]
    },

    light_beam: {
      name: "light_beam",
      description: "Świetlisty, anielski promień energii (limit 520 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_light_beam.wav"],
      fallbackDomId: null,
      sampleGain: 0.4,
      sampleRate: 1.0,
      throttleMs: 520,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.03,
      durationMs: 580,
      reverb: 0.48,
      notes: [
        { freq: 587.33, type: "sine", delay: 0.0, duration: 0.38, attack: 0.02, gain: 0.08, reverb: 0.46 },
        { freq: 1174.66, type: "sine", delay: 0.015, duration: 0.42, attack: 0.02, detune: 4, gain: 0.075, reverb: 0.52 },
        { freq: 1760.0, type: "triangle", delay: 0.03, duration: 0.4, attack: 0.018, detune: -4, gain: 0.055, reverb: 0.56 }
      ]
    },

    heal: {
      name: "heal",
      description: "Kojący harmoniczny akord odnowy (limit 500 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_heal.wav"],
      fallbackDomId: null,
      sampleGain: 0.42,
      sampleRate: 1.0,
      throttleMs: 500,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.025,
      durationMs: 560,
      reverb: 0.44,
      notes: [
        { freq: 329.63, type: "sine", delay: 0.0, duration: 0.3, attack: 0.012, gain: 0.08, reverb: 0.4 },
        { freq: 493.88, type: "sine", delay: 0.05, duration: 0.34, attack: 0.012, gain: 0.08, reverb: 0.44 },
        { freq: 783.99, type: "sine", delay: 0.1, duration: 0.4, attack: 0.012, gain: 0.075, reverb: 0.5 }
      ]
    },

    // --- PARTIA 3 (v0.9.5): 4 NOWE ZAKLĘCIA + RUNICZNA MINA (100% AUTORSKIE WEB AUDIO + CUSTOM WAV) ---
    mana_singularity: {
      name: "mana_singularity",
      description: "Implozja Wybuchu Many z krystalicznym pogłosem Arcymaga (limit 460 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_arcane.wav"],
      fallbackDomId: null,
      sampleGain: 0.40,
      sampleRate: 0.92,
      throttleMs: 460,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.04,
      durationMs: 520,
      reverb: 0.46,
      notes: [
        { freq: 220.0, freqEnd: 82.41, type: "sine", delay: 0.0, duration: 0.26, attack: 0.01, gain: 0.12, reverb: 0.35 },
        { freq: 659.25, freqEnd: 1318.51, type: "triangle", delay: 0.06, duration: 0.28, attack: 0.008, gain: 0.08, reverb: 0.52 },
        { freq: 1567.98, type: "sine", delay: 0.11, duration: 0.24, attack: 0.005, gain: 0.055, reverb: 0.58 }
      ]
    },

    frost_totem: {
      name: "frost_totem",
      description: "Krystaliczny rezonans przyzwania Totemu Mroźnej Straży (limit 460 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_ice_freeze.wav"],
      fallbackDomId: null,
      sampleGain: 0.38,
      sampleRate: 1.08,
      throttleMs: 460,
      maxConcurrent: 2,
      priority: 5,
      pitchJitter: 0.05,
      durationMs: 440,
      reverb: 0.38,
      notes: [
        { freq: 523.25, type: "triangle", delay: 0.0, duration: 0.22, attack: 0.004, gain: 0.08, reverb: 0.35 },
        { freq: 1046.5, type: "sine", delay: 0.04, duration: 0.28, attack: 0.004, gain: 0.075, reverb: 0.46 },
        { freq: 1567.98, type: "sine", delay: 0.08, duration: 0.24, attack: 0.004, gain: 0.05, reverb: 0.50 }
      ]
    },

    blood_lance: {
      name: "blood_lance",
      description: "Ostry, przebijający świst Krwawej Lancy (limit 380 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_blood.wav"],
      fallbackDomId: null,
      sampleGain: 0.38,
      sampleRate: 1.18,
      throttleMs: 380,
      maxConcurrent: 2,
      priority: 5,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 320,
      reverb: 0.18,
      noise: { delay: 0.0, duration: 0.16, gain: 0.065, filter: { type: "bandpass", freq: 3200, freqEnd: 1100, q: 2.2 } },
      notes: [
        { freq: 440.0, freqEnd: 130.81, type: "sawtooth", delay: 0.0, duration: 0.14, attack: 0.003, gain: 0.07, filter: { type: "lowpass", freq: 1800, q: 1.2 } }
      ]
    },

    storm_cyclone: {
      name: "storm_cyclone",
      description: "Wirujący grzmot i świst wiatru Trąby Burzowej (limit 480 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/spell_lightning.wav"],
      fallbackDomId: null,
      sampleGain: 0.36,
      sampleRate: 0.96,
      throttleMs: 480,
      maxConcurrent: 2,
      priority: 5,
      pitchJitter: 0.06,
      durationMs: 500,
      reverb: 0.34,
      noise: { delay: 0.0, duration: 0.34, gain: 0.075, filter: { type: "bandpass", freq: 950, freqEnd: 2600, q: 1.6 }, reverb: 0.3 },
      notes: [
        { freq: 146.83, freqEnd: 293.66, type: "triangle", delay: 0.0, duration: 0.28, attack: 0.015, gain: 0.085, reverb: 0.3 },
        { freq: 587.33, freqEnd: 440.0, type: "sine", delay: 0.06, duration: 0.24, attack: 0.008, gain: 0.055, reverb: 0.4 }
      ]
    },

    runic_mine: {
      name: "runic_mine",
      description: "Metaliczny klik uzbrojenia Runicznej Miny (limit 260 ms)",
      routineSpell: true,
      samples: ["img/audio/custom/sfx_anvil_ping.wav"],
      fallbackDomId: null,
      sampleGain: 0.34,
      sampleRate: 1.32,
      throttleMs: 260,
      maxConcurrent: 2,
      priority: 4,
      pitchJitter: 0.05,
      durationMs: 220,
      reverb: 0.20,
      notes: [
        { freq: 740.0, type: "triangle", delay: 0.0, duration: 0.08, attack: 0.002, gain: 0.07 },
        { freq: 1108.73, type: "sine", delay: 0.05, duration: 0.11, attack: 0.002, gain: 0.065 }
      ]
    },

    // --- PARTIA 4 (v0.9.5): 4 AUTORSKIE DŹWIĘKI DRAPIEŻNEGO AI (100% WEB AUDIO + CUSTOM WAV) ---
    predator_howl: {
      name: "predator_howl",
      description: "Mroczny zew pościgu przy pojawieniu się Drapieżcy Apex (limit 800 ms)",
      samples: ["img/audio/custom/boss_roar.wav"],
      fallbackDomId: null,
      sampleGain: 0.36,
      sampleRate: 1.38,
      throttleMs: 800,
      maxConcurrent: 1,
      priority: 7,
      pitchJitter: 0.04,
      durationMs: 620,
      reverb: 0.48,
      noise: { delay: 0.02, duration: 0.34, gain: 0.055, filter: { type: "bandpass", freq: 620, freqEnd: 1480, q: 2.6 }, reverb: 0.42 },
      notes: [
        { freq: 174.61, freqEnd: 349.23, type: "sawtooth", delay: 0.0, duration: 0.28, attack: 0.03, gain: 0.085, filter: { type: "lowpass", freq: 1400, q: 1.6 }, reverb: 0.44 },
        { freq: 349.23, freqEnd: 233.08, type: "triangle", delay: 0.24, duration: 0.32, attack: 0.02, gain: 0.075, reverb: 0.52 }
      ]
    },

    predator_leap_warn: {
      name: "predator_leap_warn",
      description: "Ostry sygnał przygotowania Krwawego Skoku lub Cięcia Odcinającego (limit 320 ms)",
      samples: ["img/audio/custom/spell_blades.wav"],
      fallbackDomId: null,
      sampleGain: 0.38,
      sampleRate: 1.24,
      throttleMs: 320,
      maxConcurrent: 2,
      priority: 7,
      pitchJitter: 0.05,
      durationMs: 360,
      reverb: 0.24,
      noise: { delay: 0.0, duration: 0.16, gain: 0.06, filter: { type: "bandpass", freq: 2400, freqEnd: 4200, q: 2.1 } },
      notes: [
        { freq: 329.63, freqEnd: 659.25, type: "sawtooth", delay: 0.0, duration: 0.16, attack: 0.006, gain: 0.08, filter: { type: "lowpass", freq: 2200, q: 1.4 } },
        { freq: 987.77, type: "triangle", delay: 0.14, duration: 0.12, attack: 0.003, gain: 0.075 }
      ]
    },

    predator_break: {
      name: "predator_break",
      description: "Spektakularne przełamanie pędu Drapieżcy (Idealna Parada lub rozbicie o filar — limit 300 ms)",
      samples: ["img/audio/custom/spell_ice_shatter.wav", "img/audio/custom/crit_strike.wav"],
      fallbackDomId: null,
      sampleGain: 0.52,
      sampleRate: 1.04,
      throttleMs: 300,
      maxConcurrent: 2,
      priority: 9,
      pitchJitter: 0.03,
      durationMs: 560,
      reverb: 0.44,
      noise: { delay: 0.0, duration: 0.18, gain: 0.09, filter: { type: "highpass", freq: 1800, q: 1.1 } },
      notes: [
        { freq: 146.83, freqEnd: 55.0, type: "sine", delay: 0.0, duration: 0.26, attack: 0.004, gain: 0.14 },
        { freq: 587.33, type: "triangle", delay: 0.02, duration: 0.30, attack: 0.003, gain: 0.095, reverb: 0.45 },
        { freq: 1174.66, type: "sine", delay: 0.05, duration: 0.36, attack: 0.003, gain: 0.085, reverb: 0.52 }
      ]
    },

    commander_order: {
      name: "commander_order",
      description: "Róg bojowy przerywalnego Rozkazu Natarcia Dowódcy (limit 750 ms)",
      samples: ["img/audio/custom/sfx_anvil_ping.wav"],
      fallbackDomId: null,
      sampleGain: 0.32,
      sampleRate: 0.72,
      throttleMs: 750,
      maxConcurrent: 1,
      priority: 7,
      pitchJitter: 0.03,
      durationMs: 580,
      reverb: 0.46,
      notes: [
        { freq: 196.0, type: "sawtooth", delay: 0.0, duration: 0.24, attack: 0.02, gain: 0.095, filter: { type: "lowpass", freq: 1100, q: 1.4 }, reverb: 0.42 },
        { freq: 293.66, type: "sawtooth", delay: 0.16, duration: 0.34, attack: 0.02, gain: 0.105, filter: { type: "lowpass", freq: 1450, q: 1.3 }, reverb: 0.48 },
        { freq: 392.0, type: "triangle", delay: 0.24, duration: 0.28, attack: 0.015, gain: 0.075, reverb: 0.50 }
      ]
    },

    skill_allocate: {
      name: "skill_allocate",
      description: "Krystaliczno-metaliczny klik wpięcia węzła w Wielkim Drzewku Umiejętności (v0.9.5)",
      samples: ["img/audio/custom/ui_socket_snap.wav", "img/audio/custom/loot_gem.wav"],
      fallbackDomId: null,
      sampleGain: 0.46,
      sampleRate: 1.08,
      throttleMs: 55,
      maxConcurrent: 3,
      priority: 7,
      pitchJitter: 0.04,
      durationMs: 320,
      reverb: 0.38,
      notes: [
        { freq: 523.25, type: "triangle", delay: 0.0, duration: 0.14, attack: 0.004, gain: 0.11, reverb: 0.34 },
        { freq: 783.99, type: "sine", delay: 0.035, duration: 0.22, attack: 0.004, gain: 0.095, reverb: 0.44 },
        { freq: 1046.5, type: "sine", delay: 0.065, duration: 0.24, attack: 0.005, gain: 0.065, reverb: 0.50 }
      ]
    },

    keystone_unlock: {
      name: "keystone_unlock",
      description: "Monumentalny dzwon i chór runiczny odblokowania Kamienia Milowego Drzewka (v0.9.5)",
      samples: ["img/audio/custom/loot_unique_ting.wav", "img/audio/custom/sfx_anvil_ping.wav"],
      fallbackDomId: null,
      sampleGain: 0.58,
      sampleRate: 0.96,
      throttleMs: 220,
      maxConcurrent: 2,
      priority: 10,
      pitchJitter: 0.02,
      durationMs: 920,
      reverb: 0.68,
      notes: [
        { freq: 146.83, type: "sine", delay: 0.0, duration: 0.52, attack: 0.008, gain: 0.13, reverb: 0.52 },
        { freq: 440.0, type: "triangle", delay: 0.02, duration: 0.56, attack: 0.006, detune: -5, gain: 0.105, reverb: 0.62 },
        { freq: 554.37, type: "sine", delay: 0.06, duration: 0.60, attack: 0.008, detune: 5, gain: 0.095, reverb: 0.66 },
        { freq: 880.0, type: "sine", delay: 0.11, duration: 0.72, attack: 0.01, gain: 0.085, reverb: 0.74 },
        { freq: 1318.51, type: "triangle", delay: 0.16, duration: 0.64, attack: 0.01, gain: 0.055, filter: { type: "lowpass", freq: 3800, q: 0.7 }, reverb: 0.78 }
      ],
      noise: { delay: 0.0, duration: 0.18, gain: 0.045, filter: { type: "bandpass", freq: 2200, freqEnd: 4200, q: 1.6 }, reverb: 0.55 }
    },

    skill_respec: {
      name: "skill_respec",
      description: "Opadający krystaliczny szmer cofnięcia węzła lub resetu Drzewka Umiejętności (v0.9.5)",
      samples: ["img/audio/custom/ui_socket_remove.wav"],
      fallbackDomId: null,
      sampleGain: 0.48,
      sampleRate: 0.95,
      throttleMs: 80,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.03,
      durationMs: 420,
      reverb: 0.40,
      notes: [
        { freq: 880.0, freqEnd: 659.25, type: "sine", delay: 0.0, duration: 0.16, attack: 0.005, gain: 0.095, reverb: 0.36 },
        { freq: 659.25, freqEnd: 440.0, type: "triangle", delay: 0.06, duration: 0.22, attack: 0.005, gain: 0.085, reverb: 0.42 },
        { freq: 440.0, freqEnd: 293.66, type: "sine", delay: 0.13, duration: 0.26, attack: 0.006, gain: 0.075, reverb: 0.46 }
      ]
    },

    clock_gong: {
      name: "clock_gong",
      description: "Głęboki, złoty gong zegara Kronosa w Złotej Kancelarii Czasu (v0.9.8)",
      samples: ["img/audio/custom/clock_gong.wav"],
      fallbackDomId: null,
      sampleGain: 0.62,
      sampleRate: 1.0,
      throttleMs: 320,
      maxConcurrent: 2,
      priority: 10,
      pitchJitter: 0.02,
      durationMs: 1350,
      reverb: 0.68,
      notes: [
        { freq: 146.83, type: "sine", delay: 0.0, duration: 0.85, attack: 0.008, gain: 0.12, reverb: 0.62 },
        { freq: 415.30, type: "triangle", delay: 0.01, duration: 0.55, attack: 0.006, gain: 0.075, reverb: 0.66 }
      ]
    },

    mire_bulb_pop: {
      name: "mire_bulb_pop",
      description: "Pęknięcie bursztynowej Bulwy Zarodnikowej i syk kwasu w Topielisku Zarazy (v0.9.8)",
      samples: ["img/audio/custom/mire_bulb_pop.wav"],
      fallbackDomId: null,
      sampleGain: 0.54,
      sampleRate: 1.0,
      throttleMs: 160,
      maxConcurrent: 3,
      priority: 7,
      pitchJitter: 0.06,
      durationMs: 580,
      reverb: 0.30,
      notes: [
        { freq: 220, freqEnd: 78, type: "sine", delay: 0.0, duration: 0.16, attack: 0.004, gain: 0.11 }
      ]
    },

    frost_prism_shatter: {
      name: "frost_prism_shatter",
      description: "Krystaliczny dźwięk odbicia i rozszczepienia pocisku o Pryzmat Szronu (v0.9.8)",
      samples: ["img/audio/custom/frost_prism_shatter.wav"],
      fallbackDomId: null,
      sampleGain: 0.50,
      sampleRate: 1.0,
      throttleMs: 150,
      maxConcurrent: 3,
      priority: 7,
      pitchJitter: 0.07,
      durationMs: 650,
      reverb: 0.52,
      notes: [
        { freq: 2093.0, type: "sine", delay: 0.0, duration: 0.22, attack: 0.003, gain: 0.08, reverb: 0.55 },
        { freq: 3135.9, type: "triangle", delay: 0.03, duration: 0.25, attack: 0.003, gain: 0.065, reverb: 0.58 }
      ]
    },

    spell_proc_epic: {
      name: "spell_proc_epic",
      description: "Kinowy akcent wielkich zaklęć na długim cooldownie (Deszcz Meteorów / Promień Światła — limit 450 ms)",
      samples: ["img/audio/custom/spell_meteor.wav", "img/audio/custom/spell_light_beam.wav"],
      fallbackDomId: null,
      sampleGain: 0.42,
      sampleRate: 1.0,
      throttleMs: 450,
      maxConcurrent: 2,
      priority: 7,
      pitchJitter: 0.04,
      durationMs: 620,
      reverb: 0.52,
      notes: [
        { freq: 196.0, freqEnd: 146.83, type: "sine", delay: 0.0, duration: 0.34, attack: 0.015, gain: 0.1, reverb: 0.36 },
        { freq: 783.99, type: "sine", delay: 0.015, duration: 0.38, attack: 0.012, detune: -4, gain: 0.085, reverb: 0.52 },
        { freq: 1174.66, type: "triangle", delay: 0.045, duration: 0.42, attack: 0.012, detune: 4, gain: 0.08, filter: { type: "lowpass", freq: 3400, q: 0.8 }, reverb: 0.58 },
        { freq: 1567.98, type: "sine", delay: 0.085, duration: 0.44, attack: 0.01, gain: 0.06, reverb: 0.64 }
      ],
      noise: { delay: 0.0, duration: 0.2, gain: 0.045, filter: { type: "bandpass", freq: 1800, freqEnd: 3600, q: 1.5 }, reverb: 0.46 }
    },

    // --- WALKA, MOBY, ODRZUT, STATUSY, LEVEL-UP, DROP & UI ---
    block: {
      name: "block",
      description: "Potężny stalowy rezonans tarczy + fala odrzutu",
      samples: ["img/audio/custom/guard_shield.wav"],
      fallbackDomId: null,
      sampleGain: 0.68,
      sampleRate: 1.0,
      throttleMs: 80,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 380,
      reverb: 0.18,
      notes: [
        { freq: 165, freqEnd: 62, type: "triangle", delay: 0.0, duration: 0.15, attack: 0.002, gain: 0.14 },
        { freq: 680, freqEnd: 560, type: "sine", delay: 0.0, duration: 0.18, attack: 0.002, gain: 0.09 }
      ]
    },

    hit: {
      name: "hit",
      description: "Krótki, mięsisty cios trafienia (nieinwazyjny dla 70+ mobów)",
      samples: ["img/audio/custom/mob_hit.wav"],
      fallbackDomId: null,
      sampleGain: 0.36,
      sampleRate: 1.0,
      throttleMs: 65,
      maxConcurrent: 3,
      priority: 2,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 130,
      reverb: 0.03,
      notes: [
        { freq: 180, freqEnd: 68, type: "sine", delay: 0.0, duration: 0.075, attack: 0.0015, gain: 0.08 }
      ]
    },

    death_boom: {
      name: "death_boom",
      description: "Głębokie, soczyste basowe BOOM eksplozji i pokonania wroga / Sapera (limit 165 ms)",
      samples: ["img/audio/custom/sfx_barrel_boom.wav", "img/audio/custom/mob_death.wav"],
      fallbackDomId: null,
      sampleGain: 0.76,
      sampleRate: 0.96,
      throttleMs: 165,
      maxConcurrent: 3,
      priority: 8,
      pitchJitter: 0.07,
      durationMs: 640,
      reverb: 0.34,
      hasSubBass: true,
      notes: [
        { freq: 132, freqEnd: 26, type: "sine", delay: 0.0, duration: 0.48, attack: 0.002, gain: 0.30, reverb: 0.22 },
        { freq: 220, freqEnd: 48, type: "triangle", delay: 0.0, duration: 0.28, attack: 0.002, gain: 0.16, filter: { type: "lowpass", freq: 620, q: 1.1 }, reverb: 0.26 }
      ],
      noise: { delay: 0.0, duration: 0.38, gain: 0.13, filter: { type: "lowpass", freq: 1650, freqEnd: 160, q: 1.0 }, reverb: 0.32 }
    },

    monster: {
      name: "monster",
      description: "Mroczny, niski, złowrogi ryk/róg pojawienia się Bossa",
      samples: ["img/audio/custom/boss_roar.wav"],
      fallbackDomId: null,
      sampleGain: 0.72,
      sampleRate: 1.0,
      throttleMs: 260,
      maxConcurrent: 2,
      priority: 8,
      pitchJitter: 0.05,
      durationMs: 1100,
      reverb: 0.42,
      hasSubBass: true,
      notes: [
        { freq: 73.42, freqEnd: 58.0, type: "sawtooth", delay: 0.0, duration: 0.65, attack: 0.03, gain: 0.16, filter: { type: "lowpass", freq: 380, q: 1.8 } },
        { freq: 110.0, freqEnd: 92.5, type: "triangle", delay: 0.02, duration: 0.6, attack: 0.03, gain: 0.1, filter: { type: "lowpass", freq: 440, q: 1.2 } }
      ]
    },

    totem_spawn: {
      name: "totem_spawn",
      description: "Głęboki mistyczny dzwon/puls kamiennego obelisku (ZERO trzasku drzwi!)",
      samples: ["img/audio/custom/totem_plant.wav"],
      fallbackDomId: null,
      sampleGain: 0.62,
      sampleRate: 1.0,
      throttleMs: 320,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.04,
      durationMs: 680,
      reverb: 0.52,
      notes: [
        { freq: 130.81, type: "sine", delay: 0.0, duration: 0.58, attack: 0.006, gain: 0.16, reverb: 0.44 },
        { freq: 261.63, type: "triangle", delay: 0.0, duration: 0.54, attack: 0.004, gain: 0.12, filter: { type: "lowpass", freq: 1400, q: 1.4 }, reverb: 0.5 },
        { freq: 311.13, type: "sine", delay: 0.012, duration: 0.46, attack: 0.004, detune: -6, gain: 0.09, reverb: 0.56 }
      ]
    },

    crit: {
      name: "crit",
      description: "Ostry, satysfakcjonujący błysk trafienia krytycznego",
      samples: ["img/audio/custom/crit_strike.wav"],
      fallbackDomId: null,
      sampleGain: 0.58,
      sampleRate: 1.0,
      throttleMs: 60,
      maxConcurrent: 3,
      priority: 7,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 260,
      reverb: 0.16,
      noise: { duration: 0.04, gain: 0.06, filter: { type: "highpass", freq: 3400, q: 0.9 } },
      notes: [
        { freq: 145, freqEnd: 56, type: "sine", delay: 0.0, duration: 0.1, attack: 0.002, gain: 0.15 },
        { freq: 1760, freqEnd: 2637, type: "triangle", delay: 0.0, duration: 0.12, attack: 0.002, gain: 0.11 }
      ]
    },

    shock_burst: {
      name: "shock_burst",
      description: "Ostry, krótki, selektywny przeskok iskry Porażenia (silny throttling 260 ms)",
      samples: ["img/audio/custom/spell_lightning.wav"],
      fallbackDomId: null,
      sampleGain: 0.34,
      sampleRate: 1.28,
      throttleMs: 260,
      maxConcurrent: 2,
      priority: 7,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 190,
      reverb: 0.18,
      notes: [
        { freq: 2600, freqEnd: 640, type: "sawtooth", delay: 0.0, duration: 0.055, attack: 0.002, gain: 0.1, filter: { type: "bandpass", freq: 3000, q: 2.2 } },
        { freq: 3400, freqEnd: 1480, type: "square", delay: 0.028, duration: 0.045, attack: 0.002, gain: 0.065, filter: { type: "highpass", freq: 2200, q: 1.2 } },
        { freq: 1850, freqEnd: 920, type: "triangle", delay: 0.062, duration: 0.06, attack: 0.002, gain: 0.06 }
      ],
      noise: { delay: 0.0, duration: 0.07, gain: 0.09, filter: { type: "highpass", freq: 4200, freqEnd: 1800, q: 1.4 }, reverb: 0.18 }
    },

    potion: {
      name: "potion",
      description: "Krystaliczny, odświeżający łyk mikstury",
      samples: ["img/audio/custom/potion_sip.wav"],
      fallbackDomId: null,
      sampleGain: 0.64,
      sampleRate: 1.0,
      throttleMs: 120,
      maxConcurrent: 2,
      priority: 7,
      pitchJitter: 0.06,
      durationMs: 340,
      reverb: 0.16,
      notes: [
        { freq: 440, freqEnd: 740, type: "sine", delay: 0.01, duration: 0.11, attack: 0.006, gain: 0.08 },
        { freq: 660, freqEnd: 1020, type: "sine", delay: 0.095, duration: 0.13, attack: 0.006, gain: 0.08 }
      ]
    },

    levelup: {
      name: "levelup",
      description: "EPICKI DŹWIĘK LEVEL-UP W STYLU PATH OF EXILE — głęboki sub-gong + wznoszący chóralno-dzwonowy akord Cmaj9 (C4→E4→G4→B4→D5→G5) + katedralny połysk",
      samples: ["img/audio/custom/poe_levelup.wav"],
      fallbackDomId: null,
      sampleGain: 0.86,
      sampleRate: 1.0,
      throttleMs: 250,
      maxConcurrent: 1,
      priority: 10,
      pitchJitter: 0.015,
      durationMs: 2150,
      reverb: 0.78,
      hasSubBass: true,
      notes: [
        // Deep warm sub-gong impact
        { freq: 65.41, freqEnd: 32.70, type: "sine", delay: 0.0, duration: 0.95, attack: 0.005, gain: 0.25, reverb: 0.42 },
        { freq: 130.81, type: "triangle", delay: 0.0, duration: 0.85, attack: 0.008, gain: 0.14, reverb: 0.55 },
        // Ascending crystalline bell / choral major-9th arpeggio (C4 -> E4 -> G4 -> B4 -> D5 -> G5)
        { freq: 261.63, type: "triangle", delay: 0.01, duration: 0.80, attack: 0.012, gain: 0.12, reverb: 0.62 },
        { freq: 329.63, type: "triangle", delay: 0.075, duration: 0.82, attack: 0.012, gain: 0.12, reverb: 0.66 },
        { freq: 392.00, type: "sine", delay: 0.14, duration: 0.88, attack: 0.010, gain: 0.14, reverb: 0.70 },
        { freq: 493.88, type: "sine", delay: 0.205, duration: 0.95, attack: 0.010, gain: 0.13, reverb: 0.74 },
        { freq: 587.33, type: "sine", delay: 0.27, duration: 1.05, attack: 0.008, gain: 0.15, reverb: 0.78 },
        { freq: 783.99, type: "sine", delay: 0.34, duration: 1.25, attack: 0.006, gain: 0.17, reverb: 0.82 },
        // Gentle detuned choral/bell shimmer tail
        { freq: 1046.50, type: "sine", delay: 0.36, duration: 1.35, attack: 0.015, detune: 5, gain: 0.10, reverb: 0.86 },
        { freq: 1567.98, type: "sine", delay: 0.42, duration: 1.30, attack: 0.018, detune: -6, gain: 0.08, reverb: 0.88 }
      ]
    },

    coins: {
      name: "coins",
      description: "Czysty, delikatny brzęk złotych monet",
      samples: ["img/audio/custom/loot_coin.wav"],
      fallbackDomId: null,
      sampleGain: 0.52,
      sampleRate: 1.0,
      throttleMs: 55,
      maxConcurrent: 3,
      priority: 4,
      pitchJitter: DEFAULT_PITCH_JITTER,
      durationMs: 240,
      reverb: 0.09,
      notes: [
        { freq: 1396.91, type: "sine", delay: 0.0, duration: 0.09, attack: 0.002, gain: 0.08 },
        { freq: 1864.66, type: "triangle", delay: 0.038, duration: 0.11, attack: 0.002, gain: 0.065 }
      ]
    },

    equip: {
      name: "equip",
      description: "Skórzano-stalowe zapięcie przy założeniu sprzętu",
      samples: ["img/audio/custom/ui_equip.wav"],
      fallbackDomId: null,
      sampleGain: 0.66,
      sampleRate: 1.0,
      throttleMs: 100,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.05,
      durationMs: 240,
      reverb: 0.08,
      notes: [
        { freq: 230, freqEnd: 145, type: "triangle", delay: 0.0, duration: 0.08, attack: 0.003, gain: 0.08 },
        { freq: 880, type: "sine", delay: 0.034, duration: 0.09, attack: 0.002, gain: 0.05 }
      ]
    },

    sell: {
      name: "sell",
      description: "Przyjemna kaskada złotych monet przy sprzedaży przedmiotu",
      samples: ["img/audio/custom/ui_sell.wav"],
      fallbackDomId: null,
      sampleGain: 0.62,
      sampleRate: 1.0,
      throttleMs: 90,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.05,
      durationMs: 320,
      reverb: 0.14,
      notes: [
        { freq: 1318.51, type: "sine", delay: 0.0, duration: 0.09, attack: 0.002, gain: 0.08 },
        { freq: 1760.0, type: "sine", delay: 0.045, duration: 0.11, attack: 0.002, gain: 0.08 },
        { freq: 2349.32, type: "triangle", delay: 0.09, duration: 0.15, attack: 0.002, gain: 0.07 }
      ]
    },

    gem_discover: {
      name: "gem_discover",
      description: "Majestatyczne krystaliczne arpeggio odkrycia Klejnotu + złoty pogłos katedralny",
      samples: ["img/audio/custom/loot_gem.wav"],
      fallbackDomId: null,
      sampleGain: 0.66,
      sampleRate: 1.0,
      throttleMs: 300,
      maxConcurrent: 2,
      priority: 10,
      pitchJitter: 0.015,
      durationMs: 1450,
      reverb: 0.86,
      hasSubBass: true,
      notes: [
        { freq: 146.83, type: "sine", delay: 0.0, duration: 0.9, attack: 0.012, gain: 0.2, reverb: 0.44 },
        { freq: 587.33, type: "sine", delay: 0.0, duration: 0.52, attack: 0.002, gain: 0.15, reverb: 0.62 },
        { freq: 739.99, type: "triangle", delay: 0.055, duration: 0.58, attack: 0.002, gain: 0.16, reverb: 0.7 },
        { freq: 880.0, type: "sine", delay: 0.11, duration: 0.68, attack: 0.002, gain: 0.17, reverb: 0.76 },
        { freq: 1174.66, type: "sine", delay: 0.165, duration: 1.0, attack: 0.002, detune: -4, gain: 0.21, reverb: 0.84 },
        { freq: 1479.98, type: "sine", delay: 0.22, duration: 1.1, attack: 0.002, detune: 5, gain: 0.18, reverb: 0.88 },
        { freq: 1760.0, type: "triangle", delay: 0.27, duration: 1.05, attack: 0.003, detune: 3, gain: 0.12, reverb: 0.9 },
        { freq: 2349.32, type: "sine", delay: 0.28, duration: 1.1, attack: 0.003, gain: 0.11, reverb: 0.92 }
      ],
      noise: { delay: 0.16, duration: 0.22, gain: 0.06, filter: { type: "highpass", freq: 5200, freqEnd: 8200, q: 0.8 }, reverb: 0.72 }
    },

    socket_snap: {
      name: "socket_snap",
      description: "Soczyste metalowo-krystaliczne KLIK-DZWON osadzenia Klejnotu w gnieździe",
      samples: ["img/audio/custom/ui_socket_snap.wav"],
      fallbackDomId: null,
      sampleGain: 0.68,
      sampleRate: 1.0,
      throttleMs: 60,
      maxConcurrent: 2,
      priority: 9,
      pitchJitter: 0.03,
      durationMs: 480,
      reverb: 0.38,
      notes: [
        { freq: 220.0, freqEnd: 115.0, type: "triangle", delay: 0.0, duration: 0.055, attack: 0.002, gain: 0.15, reverb: 0.08 },
        { freq: 1567.98, type: "sine", delay: 0.012, duration: 0.32, attack: 0.002, gain: 0.16, reverb: 0.42 },
        { freq: 2349.32, type: "sine", delay: 0.022, duration: 0.36, attack: 0.002, detune: 4, gain: 0.11, reverb: 0.48 },
        { freq: 392.0, freqEnd: 587.33, type: "sine", delay: 0.035, duration: 0.3, attack: 0.014, gain: 0.12, filter: { type: "bandpass", freq: 1100, q: 1.2 }, reverb: 0.44 }
      ],
      noise: { delay: 0.0, duration: 0.026, gain: 0.055, filter: { type: "bandpass", freq: 3800, q: 1.6 }, reverb: 0.14 }
    },

    socket_remove: {
      name: "socket_remove",
      description: "Lekki, czysty odskok kryształu (opadający dwudźwięk)",
      samples: ["img/audio/custom/ui_socket_remove.wav"],
      fallbackDomId: null,
      sampleGain: 0.6,
      sampleRate: 1.0,
      throttleMs: 60,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.04,
      durationMs: 260,
      reverb: 0.2,
      notes: [
        { freq: 1174.66, type: "sine", delay: 0.0, duration: 0.11, attack: 0.002, gain: 0.12, reverb: 0.2 },
        { freq: 783.99, type: "triangle", delay: 0.048, duration: 0.17, attack: 0.002, gain: 0.1, reverb: 0.26 }
      ],
      noise: { delay: 0.0, duration: 0.02, gain: 0.035, filter: { type: "highpass", freq: 2800, q: 1.0 }, reverb: 0.1 }
    },

    legendary_boom: {
      name: "legendary_boom",
      description: "Kinowy sub-cios błyskawicy + majestatyczny katedralny dzwon PoE TING! i złoty pogłos",
      samples: ["img/audio/custom/loot_legendary_ting.wav", "img/audio/custom/loot_unique_ting.wav"],
      fallbackDomId: null,
      sampleGain: 0.8,
      sampleRate: 1.0,
      throttleMs: 80,
      maxConcurrent: 3,
      priority: 10,
      pitchJitter: 0.012,
      durationMs: 1750,
      reverb: 0.9,
      hasSubBass: true,
      hasLightningStrike: true,
      notes: [
        { freq: 73.42, freqEnd: 32.0, type: "sine", delay: 0.0, duration: 0.78, attack: 0.003, gain: 0.3, reverb: 0.24 },
        { freq: 293.66, type: "triangle", delay: 0.015, duration: 1.3, attack: 0.006, gain: 0.15, filter: { type: "lowpass", freq: 2400, q: 0.9 }, reverb: 0.68 },
        { freq: 440.0, type: "sine", delay: 0.024, duration: 1.25, attack: 0.006, detune: -5, gain: 0.13, reverb: 0.72 },
        { freq: 739.99, type: "triangle", delay: 0.032, duration: 1.2, attack: 0.006, detune: 6, gain: 0.12, reverb: 0.78 },
        { freq: 1174.66, type: "sine", delay: 0.0, duration: 1.6, attack: 0.0015, gain: 0.28, reverb: 0.88 },
        { freq: 2349.32, type: "sine", delay: 0.0, duration: 1.4, attack: 0.0015, detune: 4, gain: 0.2, reverb: 0.92 },
        { freq: 3520.0, type: "sine", delay: 0.006, duration: 0.95, attack: 0.002, detune: -3, gain: 0.11, reverb: 0.94 }
      ],
      noise: { delay: 0.0, duration: 0.15, gain: 0.1, filter: { type: "bandpass", freq: 4000, freqEnd: 1400, q: 1.0 }, reverb: 0.68 },
      extraNoises: [
        { delay: 0.02, duration: 0.38, gain: 0.055, filter: { type: "highpass", freq: 6200, q: 0.8 }, reverb: 0.85 }
      ]
    },

    weapon_select: {
      name: "weapon_select",
      description: "Satysfakcjonujący stalowy dźwięk wyboru broni startowej",
      samples: ["img/audio/custom/ui_weapon_select.wav"],
      fallbackDomId: null,
      sampleGain: 0.68,
      sampleRate: 1.0,
      throttleMs: 80,
      maxConcurrent: 2,
      priority: 8,
      pitchJitter: 0.03,
      durationMs: 360,
      reverb: 0.24,
      notes: [
        { freq: 280.0, freqEnd: 160.0, type: "triangle", delay: 0.0, duration: 0.05, attack: 0.002, gain: 0.13, reverb: 0.08 },
        { freq: 880.0, type: "sine", delay: 0.015, duration: 0.16, attack: 0.002, gain: 0.11, reverb: 0.24 },
        { freq: 1318.51, type: "triangle", delay: 0.045, duration: 0.24, attack: 0.002, detune: 3, gain: 0.12, reverb: 0.32 },
        { freq: 2637.02, type: "sine", delay: 0.05, duration: 0.18, attack: 0.002, gain: 0.05, reverb: 0.36 }
      ],
      noise: { delay: 0.0, duration: 0.026, gain: 0.045, filter: { type: "bandpass", freq: 3400, q: 1.5 }, reverb: 0.12 }
    },

    gameover: {
      name: "gameover",
      description: "Ponury, ciężki dzwon pogrzebowy przegranej",
      samples: ["img/audio/custom/gameover_toll.wav"],
      fallbackDomId: null,
      sampleGain: 0.78,
      sampleRate: 1.0,
      throttleMs: 500,
      maxConcurrent: 1,
      priority: 10,
      pitchJitter: 0.02,
      durationMs: 1750,
      reverb: 0.64,
      notes: [
        { freq: 146.83, freqEnd: 110.0, type: "sawtooth", delay: 0.0, duration: 1.1, attack: 0.02, gain: 0.14, filter: { type: "lowpass", freq: 480, q: 1.2 } },
        { freq: 73.42, freqEnd: 55.0, type: "sine", delay: 0.0, duration: 1.25, attack: 0.02, gain: 0.2 },
        { freq: 220.0, freqEnd: 174.61, type: "triangle", delay: 0.12, duration: 0.95, attack: 0.02, gain: 0.09 }
      ]
    },

    // --- KRYJÓWKA, PORTALE, KUŹNIA IGNISA, SKRYTKA, KUPIEC & ZDARZENIA MAP (v0.5.0) ---
    portal_open: {
      name: "portal_open",
      description: "Głęboki runiczny rozbłysk otwierania portalu z narastającym wirującym chórkiem",
      samples: ["img/audio/custom/sfx_portal_open.wav"],
      fallbackDomId: null,
      sampleGain: 0.76,
      sampleRate: 1.0,
      throttleMs: 280,
      maxConcurrent: 2,
      priority: 9,
      pitchJitter: 0.02,
      durationMs: 1480,
      reverb: 0.62,
      hasSubBass: true,
      notes: [
        { freq: 92.0, freqEnd: 38.0, type: "sine", delay: 0.0, duration: 0.62, attack: 0.01, gain: 0.2, reverb: 0.28 },
        { freq: 293.66, freqEnd: 329.63, type: "triangle", delay: 0.08, duration: 0.85, attack: 0.12, gain: 0.1, reverb: 0.56 },
        { freq: 440.0, freqEnd: 493.88, type: "sine", delay: 0.12, duration: 0.92, attack: 0.14, detune: -5, gain: 0.09, reverb: 0.64 },
        { freq: 587.33, freqEnd: 659.25, type: "sine", delay: 0.16, duration: 0.98, attack: 0.14, detune: 5, gain: 0.08, reverb: 0.68 }
      ],
      noise: { delay: 0.05, duration: 0.65, gain: 0.055, filter: { type: "bandpass", freq: 900, freqEnd: 2600, q: 1.4 }, reverb: 0.52 }
    },

    portal_enter: {
      name: "portal_enter",
      description: "Dramatyczne 0.45s wsysanie w portal — opadająco-wznoszący sweep + basowy thump",
      samples: ["img/audio/custom/sfx_portal_enter.wav"],
      fallbackDomId: null,
      sampleGain: 0.78,
      sampleRate: 1.0,
      throttleMs: 240,
      maxConcurrent: 2,
      priority: 9,
      pitchJitter: 0.025,
      durationMs: 560,
      reverb: 0.34,
      hasSubBass: true,
      notes: [
        { freq: 1280.0, freqEnd: 220.0, type: "sine", delay: 0.0, duration: 0.21, attack: 0.01, gain: 0.11, reverb: 0.26 },
        { freq: 220.0, freqEnd: 2200.0, type: "triangle", delay: 0.2, duration: 0.24, attack: 0.015, gain: 0.12, reverb: 0.36 },
        { freq: 124.0, freqEnd: 36.0, type: "sine", delay: 0.3, duration: 0.22, attack: 0.004, gain: 0.22, reverb: 0.2 }
      ],
      noise: { delay: 0.0, duration: 0.42, gain: 0.065, filter: { type: "bandpass", freq: 1800, freqEnd: 600, q: 1.2 }, reverb: 0.28 }
    },

    anvil_ping: {
      name: "anvil_ping",
      description: "Donośne, metaliczne uderzenie młota kowalskiego Ignisa w kowadło + syk pary",
      samples: ["img/audio/custom/sfx_anvil_ping.wav"],
      fallbackDomId: null,
      sampleGain: 0.78,
      sampleRate: 1.0,
      throttleMs: 140,
      maxConcurrent: 2,
      priority: 8,
      pitchJitter: 0.04,
      durationMs: 1180,
      reverb: 0.42,
      notes: [
        { freq: 190.0, freqEnd: 78.0, type: "triangle", delay: 0.0, duration: 0.1, attack: 0.002, gain: 0.14, reverb: 0.12 },
        { freq: 682.0, type: "sine", delay: 0.0, duration: 0.72, attack: 0.002, gain: 0.14, reverb: 0.38 },
        { freq: 1618.0, type: "sine", delay: 0.002, duration: 0.54, attack: 0.002, detune: 4, gain: 0.1, reverb: 0.44 },
        { freq: 2955.0, type: "triangle", delay: 0.002, duration: 0.36, attack: 0.002, gain: 0.06, reverb: 0.48 }
      ],
      noise: { delay: 0.075, duration: 0.56, gain: 0.065, filter: { type: "bandpass", freq: 4400, freqEnd: 2600, q: 1.1 }, reverb: 0.3 }
    },

    stash_open: {
      name: "stash_open",
      description: "Ciężki rygiel żelaznej skrzyni + drewniane skrzypnięcie",
      samples: ["img/audio/custom/sfx_stash_open.wav"],
      fallbackDomId: null,
      sampleGain: 0.72,
      sampleRate: 1.0,
      throttleMs: 180,
      maxConcurrent: 2,
      priority: 7,
      pitchJitter: 0.04,
      durationMs: 760,
      reverb: 0.24,
      notes: [
        { freq: 145.0, freqEnd: 88.0, type: "triangle", delay: 0.0, duration: 0.07, attack: 0.002, gain: 0.13 },
        { freq: 1120.0, type: "sine", delay: 0.07, duration: 0.08, attack: 0.002, gain: 0.08 },
        { freq: 360.0, freqEnd: 480.0, type: "sawtooth", delay: 0.16, duration: 0.38, attack: 0.05, gain: 0.055, filter: { type: "bandpass", freq: 720, q: 3.2 } }
      ],
      noise: { delay: 0.0, duration: 0.09, gain: 0.04, filter: { type: "bandpass", freq: 2200, q: 1.6 } }
    },

    vendor_buy: {
      name: "vendor_buy",
      description: "Zadowolone brzęknięcie sakiewki monet + klik transakcji",
      samples: ["img/audio/custom/sfx_vendor_buy.wav"],
      fallbackDomId: null,
      sampleGain: 0.7,
      sampleRate: 1.0,
      throttleMs: 110,
      maxConcurrent: 2,
      priority: 7,
      pitchJitter: 0.04,
      durationMs: 640,
      reverb: 0.22,
      notes: [
        { freq: 980.0, type: "triangle", delay: 0.0, duration: 0.04, attack: 0.002, gain: 0.09 },
        { freq: 2637.0, type: "sine", delay: 0.035, duration: 0.14, attack: 0.002, gain: 0.09 },
        { freq: 3136.0, type: "sine", delay: 0.085, duration: 0.16, attack: 0.002, gain: 0.095 },
        { freq: 3951.0, type: "triangle", delay: 0.15, duration: 0.2, attack: 0.002, gain: 0.08 }
      ],
      noise: { delay: 0.02, duration: 0.16, gain: 0.03, filter: { type: "bandpass", freq: 1200, q: 1.2 } }
    },

    contract_complete: {
      name: "contract_complete",
      description: "Krótka heroiczna fanfara ukończenia zlecenia",
      samples: ["img/audio/custom/sfx_contract_complete.wav"],
      fallbackDomId: null,
      sampleGain: 0.8,
      sampleRate: 1.0,
      throttleMs: 320,
      maxConcurrent: 1,
      priority: 10,
      pitchJitter: 0.015,
      durationMs: 1560,
      reverb: 0.56,
      notes: [
        { freq: 293.66, type: "triangle", delay: 0.0, duration: 0.18, attack: 0.01, gain: 0.12, reverb: 0.4 },
        { freq: 369.99, type: "triangle", delay: 0.13, duration: 0.18, attack: 0.01, gain: 0.13, reverb: 0.44 },
        { freq: 440.0, type: "triangle", delay: 0.26, duration: 0.2, attack: 0.01, gain: 0.14, reverb: 0.48 },
        { freq: 587.33, type: "sine", delay: 0.4, duration: 0.92, attack: 0.012, gain: 0.18, reverb: 0.6 },
        { freq: 1174.66, type: "sine", delay: 0.41, duration: 0.82, attack: 0.004, detune: 4, gain: 0.1, reverb: 0.68 }
      ]
    },

    goblin_laugh: {
      name: "goblin_laugh",
      description: "Psotny, szybki złośliwy chichot i brzdęk worka monet Złotego Skarbnika",
      samples: ["img/audio/custom/sfx_goblin_laugh.wav"],
      fallbackDomId: null,
      sampleGain: 0.74,
      sampleRate: 1.0,
      throttleMs: 320,
      maxConcurrent: 2,
      priority: 8,
      pitchJitter: 0.06,
      durationMs: 920,
      reverb: 0.24,
      notes: [
        { freq: 520.0, freqEnd: 660.0, type: "sawtooth", delay: 0.02, duration: 0.09, attack: 0.008, gain: 0.07, filter: { type: "bandpass", freq: 1250, q: 3.0 } },
        { freq: 610.0, freqEnd: 780.0, type: "sawtooth", delay: 0.15, duration: 0.09, attack: 0.008, gain: 0.075, filter: { type: "bandpass", freq: 1450, q: 3.0 } },
        { freq: 720.0, freqEnd: 880.0, type: "sawtooth", delay: 0.28, duration: 0.11, attack: 0.008, gain: 0.08, filter: { type: "bandpass", freq: 1650, q: 3.0 } },
        { freq: 3520.0, type: "sine", delay: 0.12, duration: 0.12, attack: 0.002, gain: 0.06 },
        { freq: 4186.0, type: "sine", delay: 0.3, duration: 0.14, attack: 0.002, gain: 0.06 }
      ]
    },

    obelisk_zap: {
      name: "obelisk_zap",
      description: "Wysokoenergetyczny łuk elektryczny aktywacji Pylonu Burzy",
      samples: ["img/audio/custom/sfx_obelisk_zap.wav"],
      fallbackDomId: null,
      sampleGain: 0.74,
      sampleRate: 1.0,
      throttleMs: 220,
      maxConcurrent: 2,
      priority: 8,
      pitchJitter: 0.05,
      durationMs: 880,
      reverb: 0.32,
      hasSubBass: true,
      notes: [
        { freq: 300.0, freqEnd: 2100.0, type: "sine", delay: 0.0, duration: 0.11, attack: 0.01, gain: 0.1 },
        { freq: 112.0, freqEnd: 40.0, type: "sine", delay: 0.095, duration: 0.28, attack: 0.003, gain: 0.18, reverb: 0.18 },
        { freq: 2400.0, freqEnd: 680.0, type: "sawtooth", delay: 0.1, duration: 0.24, attack: 0.002, gain: 0.09, filter: { type: "bandpass", freq: 3200, q: 2.0 }, reverb: 0.3 }
      ],
      noise: { delay: 0.095, duration: 0.42, gain: 0.09, filter: { type: "highpass", freq: 3800, freqEnd: 1600, q: 1.2 }, reverb: 0.3 }
    },

    ritual_complete: {
      name: "ritual_complete",
      description: "Mroczny, rezonujący dzwon rytuału krwi + basowy puls",
      samples: ["img/audio/custom/sfx_ritual_complete.wav"],
      fallbackDomId: null,
      sampleGain: 0.82,
      sampleRate: 1.0,
      throttleMs: 360,
      maxConcurrent: 1,
      priority: 10,
      pitchJitter: 0.015,
      durationMs: 1780,
      reverb: 0.72,
      hasSubBass: true,
      notes: [
        { freq: 68.0, freqEnd: 34.0, type: "sine", delay: 0.0, duration: 0.5, attack: 0.008, gain: 0.24, reverb: 0.25 },
        { freq: 62.0, freqEnd: 32.0, type: "sine", delay: 0.28, duration: 0.58, attack: 0.008, gain: 0.2, reverb: 0.28 },
        { freq: 146.83, type: "triangle", delay: 0.0, duration: 1.25, attack: 0.008, gain: 0.15, reverb: 0.64 },
        { freq: 174.61, type: "sine", delay: 0.01, duration: 1.15, attack: 0.008, detune: -5, gain: 0.12, reverb: 0.68 },
        { freq: 293.66, type: "sine", delay: 0.012, duration: 1.05, attack: 0.006, detune: 4, gain: 0.1, reverb: 0.72 }
      ]
    },

    barrel_boom: {
      name: "barrel_boom",
      description: "Soczysta eksplozja beczki prochu z głębokim sub-basem i trzaskiem drewna",
      samples: ["img/audio/custom/sfx_barrel_boom.wav"],
      fallbackDomId: null,
      sampleGain: 0.8,
      sampleRate: 1.0,
      throttleMs: 160,
      maxConcurrent: 3,
      priority: 8,
      pitchJitter: 0.06,
      durationMs: 1180,
      reverb: 0.34,
      hasSubBass: true,
      notes: [
        { freq: 132.0, freqEnd: 28.0, type: "sine", delay: 0.0, duration: 0.52, attack: 0.003, gain: 0.26, reverb: 0.2 },
        { freq: 240.0, freqEnd: 62.0, type: "triangle", delay: 0.0, duration: 0.22, attack: 0.002, gain: 0.12, filter: { type: "lowpass", freq: 680, q: 1.0 } }
      ],
      noise: { delay: 0.0, duration: 0.55, gain: 0.11, filter: { type: "lowpass", freq: 1800, freqEnd: 180, q: 1.0 }, reverb: 0.32 },
      extraNoises: [
        { delay: 0.03, duration: 0.22, gain: 0.075, filter: { type: "bandpass", freq: 2400, freqEnd: 1100, q: 1.8 }, reverb: 0.22 }
      ]
    },

    combo_reaction: {
      name: "combo_reaction",
      description: "Błyskotliwy krystaliczno-energetyczny akord wybuchu reakcji żywiołów",
      samples: ["img/audio/custom/sfx_combo_reaction.wav"],
      fallbackDomId: null,
      sampleGain: 0.74,
      sampleRate: 1.0,
      throttleMs: 180,
      maxConcurrent: 3,
      priority: 9,
      pitchJitter: 0.04,
      durationMs: 980,
      reverb: 0.54,
      hasSubBass: true,
      notes: [
        { freq: 148.0, freqEnd: 48.0, type: "sine", delay: 0.0, duration: 0.24, attack: 0.003, gain: 0.18, reverb: 0.2 },
        { freq: 587.33, type: "sine", delay: 0.0, duration: 0.42, attack: 0.003, gain: 0.13, reverb: 0.48 },
        { freq: 880.0, type: "triangle", delay: 0.03, duration: 0.46, attack: 0.003, gain: 0.12, reverb: 0.52 },
        { freq: 1108.73, type: "sine", delay: 0.06, duration: 0.52, attack: 0.003, detune: 4, gain: 0.12, reverb: 0.58 },
        { freq: 1661.22, type: "sine", delay: 0.095, duration: 0.55, attack: 0.003, detune: -4, gain: 0.09, reverb: 0.64 }
      ],
      noise: { delay: 0.01, duration: 0.26, gain: 0.055, filter: { type: "highpass", freq: 4800, q: 0.9 }, reverb: 0.48 }
    },

    empowered_drop: {
      name: "empowered_drop",
      description: "Niebiański, krystaliczny gong i akord dla ultrarzadkiego Przedmiotu z Poświatą (Nasyconego)",
      samples: ["img/audio/custom/loot_epic.wav"],
      fallbackDomId: null,
      sampleGain: 0.72,
      sampleRate: 1.08,
      throttleMs: 220,
      maxConcurrent: 2,
      priority: 10,
      pitchJitter: 0.02,
      durationMs: 1450,
      reverb: 0.68,
      hasSubBass: true,
      notes: [
        { freq: 110.0, freqEnd: 55.0, type: "sine", delay: 0.0, duration: 0.42, attack: 0.004, gain: 0.22, reverb: 0.30 },
        { freq: 523.25, type: "sine", delay: 0.0, duration: 0.72, attack: 0.004, gain: 0.16, reverb: 0.62 },
        { freq: 783.99, type: "triangle", delay: 0.05, duration: 0.78, attack: 0.004, gain: 0.15, reverb: 0.66 },
        { freq: 1046.5, type: "sine", delay: 0.10, duration: 0.85, attack: 0.004, detune: 5, gain: 0.14, reverb: 0.72 },
        { freq: 1567.98, type: "sine", delay: 0.16, duration: 0.92, attack: 0.005, detune: -5, gain: 0.11, reverb: 0.78 }
      ],
      noise: { delay: 0.02, duration: 0.35, gain: 0.04, filter: { type: "highpass", freq: 5200, q: 1.0 }, reverb: 0.55 }
    },

    vendor_refresh: {
      name: "vendor_refresh",
      description: "Szybki, satysfakcjonujący szelest pergaminu i brzęk monet przy odświeżaniu towaru Zdzisława [R]",
      samples: ["img/audio/custom/sfx_vendor_buy.wav"],
      fallbackDomId: null,
      sampleGain: 0.56,
      sampleRate: 1.15,
      throttleMs: 120,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.06,
      durationMs: 360,
      reverb: 0.18,
      notes: [
        { freq: 440, freqEnd: 660, type: "triangle", delay: 0.0, duration: 0.12, attack: 0.003, gain: 0.11 },
        { freq: 880, type: "sine", delay: 0.07, duration: 0.18, attack: 0.003, gain: 0.10 }
      ],
      noise: { delay: 0.0, duration: 0.16, gain: 0.06, filter: { type: "bandpass", freq: 2600, q: 1.2 }, reverb: 0.15 }
    },

    ember_drop: {
      name: "ember_drop",
      description: "Ciepły, żarzący się brzęk okruchu Żaru Ignisa spadającego na kamień",
      samples: ["img/audio/custom/sfx_anvil_ping.wav"],
      fallbackDomId: null,
      sampleGain: 0.44,
      sampleRate: 1.32,
      throttleMs: 110,
      maxConcurrent: 3,
      priority: 7,
      pitchJitter: 0.07,
      durationMs: 520,
      reverb: 0.34,
      notes: [
        { freq: 587.33, freqEnd: 783.99, type: "triangle", delay: 0.0, duration: 0.22, attack: 0.003, gain: 0.14, reverb: 0.32 },
        { freq: 1174.66, type: "sine", delay: 0.04, duration: 0.34, attack: 0.003, gain: 0.11, reverb: 0.42 }
      ],
      noise: { delay: 0.0, duration: 0.18, gain: 0.045, filter: { type: "bandpass", freq: 2200, q: 1.5 }, reverb: 0.25 }
    },

    essence_drop: {
      name: "essence_drop",
      description: "Krystaliczny, runiczny dzwonek Esencji Runicznej",
      samples: ["img/audio/custom/loot_rare.wav"],
      fallbackDomId: null,
      sampleGain: 0.48,
      sampleRate: 1.22,
      throttleMs: 110,
      maxConcurrent: 3,
      priority: 7,
      pitchJitter: 0.06,
      durationMs: 620,
      reverb: 0.48,
      notes: [
        { freq: 659.25, type: "sine", delay: 0.0, duration: 0.28, attack: 0.003, gain: 0.13, reverb: 0.44 },
        { freq: 987.77, type: "sine", delay: 0.045, duration: 0.38, attack: 0.003, gain: 0.12, reverb: 0.52 },
        { freq: 1318.51, type: "triangle", delay: 0.09, duration: 0.44, attack: 0.004, gain: 0.09, reverb: 0.58 }
      ],
      noise: { delay: 0.01, duration: 0.16, gain: 0.03, filter: { type: "highpass", freq: 4400, q: 1.0 }, reverb: 0.35 }
    },

    forge_temper: {
      name: "forge_temper",
      description: "Potężne uderzenie młota w Kowadło Ignisa i syk hartowanej stali",
      samples: ["img/audio/custom/sfx_anvil_ping.wav"],
      fallbackDomId: null,
      sampleGain: 0.88,
      sampleRate: 0.94,
      throttleMs: 140,
      maxConcurrent: 2,
      priority: 9,
      pitchJitter: 0.04,
      durationMs: 920,
      reverb: 0.46,
      hasSubBass: true,
      notes: [
        { freq: 146.83, freqEnd: 65.41, type: "sine", delay: 0.0, duration: 0.32, attack: 0.003, gain: 0.24, reverb: 0.22 },
        { freq: 587.33, type: "triangle", delay: 0.0, duration: 0.52, attack: 0.002, gain: 0.18, reverb: 0.48 },
        { freq: 880.0, type: "sine", delay: 0.03, duration: 0.62, attack: 0.002, gain: 0.14, reverb: 0.55 },
        { freq: 1760.0, type: "sine", delay: 0.06, duration: 0.45, attack: 0.003, gain: 0.09, reverb: 0.58 }
      ],
      noise: { delay: 0.08, duration: 0.38, gain: 0.08, filter: { type: "bandpass", freq: 3400, q: 0.9 }, reverb: 0.32 }
    },

    forge_reforge: {
      name: "forge_reforge",
      description: "Podwójne kucie i runiczny przeskok przy przekuwaniu afiksów lub transmutacji klejnotu",
      samples: ["img/audio/custom/sfx_anvil_ping.wav"],
      fallbackDomId: null,
      sampleGain: 0.72,
      sampleRate: 1.12,
      throttleMs: 140,
      maxConcurrent: 2,
      priority: 8,
      pitchJitter: 0.05,
      durationMs: 780,
      reverb: 0.44,
      notes: [
        { freq: 440.0, freqEnd: 659.25, type: "triangle", delay: 0.0, duration: 0.26, attack: 0.003, gain: 0.16, reverb: 0.40 },
        { freq: 659.25, freqEnd: 987.77, type: "sine", delay: 0.08, duration: 0.42, attack: 0.003, gain: 0.15, reverb: 0.48 },
        { freq: 1318.51, type: "sine", delay: 0.16, duration: 0.46, attack: 0.004, gain: 0.11, reverb: 0.54 }
      ],
      noise: { delay: 0.04, duration: 0.24, gain: 0.06, filter: { type: "bandpass", freq: 2900, q: 1.1 }, reverb: 0.30 }
    },

    forge_empower: {
      name: "forge_empower",
      description: "Epicki akord Nasycenia Poświatą i Korony Run w Kuźni Ignisa",
      samples: ["img/audio/custom/loot_epic.wav"],
      fallbackDomId: null,
      sampleGain: 0.85,
      sampleRate: 0.98,
      throttleMs: 220,
      maxConcurrent: 2,
      priority: 10,
      pitchJitter: 0.02,
      durationMs: 1450,
      reverb: 0.68,
      hasSubBass: true,
      notes: [
        { freq: 110.0, freqEnd: 55.0, type: "sine", delay: 0.0, duration: 0.50, attack: 0.004, gain: 0.26, reverb: 0.35 },
        { freq: 440.0, type: "triangle", delay: 0.0, duration: 0.72, attack: 0.003, gain: 0.17, reverb: 0.62 },
        { freq: 659.25, type: "sine", delay: 0.06, duration: 0.82, attack: 0.003, gain: 0.16, reverb: 0.68 },
        { freq: 880.0, type: "sine", delay: 0.12, duration: 0.95, attack: 0.004, detune: 5, gain: 0.15, reverb: 0.74 },
        { freq: 1318.51, type: "sine", delay: 0.18, duration: 1.05, attack: 0.005, detune: -5, gain: 0.12, reverb: 0.78 }
      ],
      noise: { delay: 0.04, duration: 0.42, gain: 0.06, filter: { type: "highpass", freq: 4200, q: 0.9 }, reverb: 0.55 }
    },

    forge_salvage: {
      name: "forge_salvage",
      description: "Chrzęst przetapianego żelaza / rozkruszanego klejnotu w Piecu Kuźni",
      samples: ["img/audio/custom/sfx_anvil_ping.wav"],
      fallbackDomId: null,
      sampleGain: 0.54,
      sampleRate: 0.82,
      throttleMs: 100,
      maxConcurrent: 3,
      priority: 6,
      pitchJitter: 0.07,
      durationMs: 420,
      reverb: 0.24,
      notes: [
        { freq: 320, freqEnd: 160, type: "sawtooth", delay: 0.0, duration: 0.16, attack: 0.002, gain: 0.12, filter: { type: "lowpass", freq: 1400 } },
        { freq: 720, freqEnd: 960, type: "sine", delay: 0.09, duration: 0.22, attack: 0.003, gain: 0.11, reverb: 0.28 }
      ],
      noise: { delay: 0.0, duration: 0.20, gain: 0.075, filter: { type: "bandpass", freq: 1900, q: 1.1 }, reverb: 0.20 }
    },

    evade_whoosh: {
      name: "evade_whoosh",
      description: "Błyskawiczny świst uniku Zabójcy (Sztylety +15% Unik)",
      samples: ["img/audio/custom/weapon_daggers.wav"],
      fallbackDomId: null,
      sampleGain: 0.42,
      sampleRate: 1.38,
      throttleMs: 140,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.08,
      durationMs: 240,
      reverb: 0.16,
      notes: [
        { freq: 520, freqEnd: 240, type: "sine", delay: 0.0, duration: 0.14, attack: 0.002, gain: 0.10 }
      ],
      noise: { delay: 0.0, duration: 0.16, gain: 0.08, filter: { type: "highpass", freq: 2400, q: 0.8 }, reverb: 0.14 }
    },

    // =========================================================================
    // 2B. DEDYKOWANE AUTORSKIE SFX v0.9.8 (26 plików .wav: 4. Style Broni,
    //     Style v0.9.6, Bossowie Aktu II & Lasery Bossów Aktu I)
    // =========================================================================
    sword_flicker_dash: {
      name: "sword_flicker_dash",
      description: "Błysk Skrytego Miecza — błyskawiczny przeskok za cel",
      samples: ["img/audio/custom/sfx_sword_flicker_dash.wav"],
      fallbackDomId: null,
      sampleGain: 0.72,
      sampleRate: 1.0,
      throttleMs: 90,
      maxConcurrent: 3,
      priority: 7,
      pitchJitter: 0.06,
      durationMs: 420,
      reverb: 0.12,
      notes: [{ freq: 780, freqEnd: 310, type: "triangle", delay: 0.0, duration: 0.16, attack: 0.002, gain: 0.06 }]
    },
    sword_flicker_cross: {
      name: "sword_flicker_cross",
      description: "Błysk Skrytego Miecza — podwójne krzyżowe cięcie X",
      samples: ["img/audio/custom/sfx_sword_flicker_cross.wav"],
      fallbackDomId: null,
      sampleGain: 0.82,
      sampleRate: 1.0,
      throttleMs: 120,
      maxConcurrent: 2,
      priority: 8,
      pitchJitter: 0.04,
      durationMs: 480,
      reverb: 0.18,
      notes: [{ freq: 1120, freqEnd: 460, type: "sawtooth", delay: 0.0, duration: 0.18, attack: 0.002, gain: 0.06 }]
    },
    ballista_deploy: {
      name: "ballista_deploy",
      description: "Gniazdo Runicznych Balist — rozstawienie wieżyczki",
      samples: ["img/audio/custom/sfx_ballista_deploy.wav"],
      fallbackDomId: null,
      sampleGain: 0.76,
      sampleRate: 1.0,
      throttleMs: 160,
      maxConcurrent: 2,
      priority: 7,
      pitchJitter: 0.05,
      durationMs: 520,
      reverb: 0.16,
      notes: [{ freq: 240, freqEnd: 480, type: "triangle", delay: 0.0, duration: 0.18, attack: 0.003, gain: 0.06 }]
    },
    ballista_shot: {
      name: "ballista_shot",
      description: "Gniazdo Runicznych Balist — strzał wieżyczki",
      samples: ["img/audio/custom/sfx_ballista_shot.wav"],
      fallbackDomId: null,
      sampleGain: 0.46,
      sampleRate: 1.0,
      throttleMs: 95,
      maxConcurrent: 3,
      priority: 4,
      pitchJitter: 0.09,
      durationMs: 320,
      reverb: 0.06,
      notes: [{ freq: 520, freqEnd: 260, type: "triangle", delay: 0.0, duration: 0.10, attack: 0.002, gain: 0.04 }]
    },
    tether_embed: {
      name: "tether_embed",
      description: "Krwawa Nić Żniwiarza — wbicie ostrza i zaczepienie nici",
      samples: ["img/audio/custom/sfx_tether_embed.wav"],
      fallbackDomId: null,
      sampleGain: 0.62,
      sampleRate: 1.0,
      throttleMs: 75,
      maxConcurrent: 3,
      priority: 6,
      pitchJitter: 0.08,
      durationMs: 320,
      reverb: 0.08,
      notes: [{ freq: 620, freqEnd: 340, type: "triangle", delay: 0.0, duration: 0.12, attack: 0.002, gain: 0.05 }]
    },
    tether_rip: {
      name: "tether_rip",
      description: "Krwawa Nić Żniwiarza — gwałtowne wyrwanie wbitych sztyletów",
      samples: ["img/audio/custom/sfx_tether_rip.wav"],
      fallbackDomId: null,
      sampleGain: 0.84,
      sampleRate: 1.0,
      throttleMs: 140,
      maxConcurrent: 2,
      priority: 9,
      pitchJitter: 0.04,
      durationMs: 580,
      reverb: 0.22,
      hasSubBass: true,
      notes: [{ freq: 140, freqEnd: 58, type: "sine", delay: 0.0, duration: 0.28, attack: 0.003, gain: 0.08 }]
    },
    hammer_orbital_throw: {
      name: "hammer_orbital_throw",
      description: "Spirala Kuźni Tytana — ciężki rzut bumerangowego młota",
      samples: ["img/audio/custom/sfx_hammer_orbital_throw.wav"],
      fallbackDomId: null,
      sampleGain: 0.78,
      sampleRate: 1.0,
      throttleMs: 180,
      maxConcurrent: 2,
      priority: 7,
      pitchJitter: 0.05,
      durationMs: 650,
      reverb: 0.16,
      notes: [{ freq: 180, freqEnd: 95, type: "triangle", delay: 0.0, duration: 0.22, attack: 0.004, gain: 0.06 }]
    },
    hammer_orbital_whoosh: {
      name: "hammer_orbital_whoosh",
      description: "Spirala Kuźni Tytana — wirujący świst młota w locie",
      samples: ["img/audio/custom/sfx_hammer_orbital_whoosh.wav"],
      fallbackDomId: null,
      sampleGain: 0.42,
      sampleRate: 1.0,
      throttleMs: 900,
      maxConcurrent: 1,
      priority: 4,
      pitchJitter: 0.03,
      durationMs: 1150,
      reverb: 0.08,
      notes: [{ freq: 210, freqEnd: 170, type: "sine", delay: 0.0, duration: 0.24, attack: 0.01, gain: 0.03 }]
    },
    hammer_catch_lava: {
      name: "hammer_catch_lava",
      description: "Spirala Kuźni Tytana — złapanie młota i 360° fala lawy",
      samples: ["img/audio/custom/sfx_hammer_catch_lava.wav"],
      fallbackDomId: null,
      sampleGain: 0.84,
      sampleRate: 1.0,
      throttleMs: 180,
      maxConcurrent: 2,
      priority: 8,
      pitchJitter: 0.04,
      durationMs: 680,
      reverb: 0.24,
      hasSubBass: true,
      notes: [{ freq: 150, freqEnd: 62, type: "sine", delay: 0.0, duration: 0.30, attack: 0.003, gain: 0.08 }]
    },
    black_hole_cast: {
      name: "black_hole_cast",
      description: "Osobliwość Pustki — otwarcie czarnej dziury",
      samples: ["img/audio/custom/sfx_black_hole_cast.wav"],
      fallbackDomId: null,
      sampleGain: 0.78,
      sampleRate: 1.0,
      throttleMs: 240,
      maxConcurrent: 2,
      priority: 8,
      pitchJitter: 0.04,
      durationMs: 850,
      reverb: 0.28,
      hasSubBass: true,
      notes: [{ freq: 95, freqEnd: 48, type: "sine", delay: 0.0, duration: 0.34, attack: 0.006, gain: 0.08 }]
    },
    black_hole_pull_loop: {
      name: "black_hole_pull_loop",
      description: "Osobliwość Pustki — grawitacyjny szum wsysania",
      samples: ["img/audio/custom/sfx_black_hole_pull_loop.wav"],
      fallbackDomId: null,
      sampleGain: 0.34,
      sampleRate: 1.0,
      throttleMs: 1650,
      maxConcurrent: 1,
      priority: 4,
      pitchJitter: 0.02,
      durationMs: 1900,
      reverb: 0.14,
      notes: [{ freq: 72, freqEnd: 64, type: "sine", delay: 0.0, duration: 0.30, attack: 0.02, gain: 0.03 }]
    },
    black_hole_collapse: {
      name: "black_hole_collapse",
      description: "Osobliwość Pustki — kwantowy kolaps i implozja",
      samples: ["img/audio/custom/sfx_black_hole_collapse.wav"],
      fallbackDomId: null,
      sampleGain: 0.88,
      sampleRate: 1.0,
      throttleMs: 180,
      maxConcurrent: 2,
      priority: 9,
      pitchJitter: 0.03,
      durationMs: 880,
      reverb: 0.32,
      hasSubBass: true,
      notes: [{ freq: 110, freqEnd: 38, type: "sine", delay: 0.0, duration: 0.40, attack: 0.003, gain: 0.10 }]
    },
    arrow_rain_descent: {
      name: "arrow_rain_descent",
      description: "Deszcz Strzał — świst opadającej salwy z nieba",
      samples: ["img/audio/custom/sfx_arrow_rain_descent.wav"],
      fallbackDomId: null,
      sampleGain: 0.62,
      sampleRate: 1.0,
      throttleMs: 160,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.06,
      durationMs: 320,
      reverb: 0.10,
      notes: [{ freq: 920, freqEnd: 340, type: "sine", delay: 0.0, duration: 0.16, attack: 0.004, gain: 0.04 }]
    },
    arrow_rain_impact: {
      name: "arrow_rain_impact",
      description: "Deszcz Strzał — grad uderzeń salwy w ziemię",
      samples: ["img/audio/custom/sfx_arrow_rain_impact.wav"],
      fallbackDomId: null,
      sampleGain: 0.78,
      sampleRate: 1.0,
      throttleMs: 160,
      maxConcurrent: 2,
      priority: 7,
      pitchJitter: 0.05,
      durationMs: 500,
      reverb: 0.16,
      notes: [{ freq: 260, freqEnd: 110, type: "triangle", delay: 0.0, duration: 0.20, attack: 0.003, gain: 0.06 }]
    },
    shadow_clone_spawn: {
      name: "shadow_clone_spawn",
      description: "Legion Cieni — pojawienie się widmowego klona zabójcy",
      samples: ["img/audio/custom/sfx_shadow_clone_spawn.wav"],
      fallbackDomId: null,
      sampleGain: 0.68,
      sampleRate: 1.0,
      throttleMs: 180,
      maxConcurrent: 2,
      priority: 6,
      pitchJitter: 0.06,
      durationMs: 580,
      reverb: 0.18,
      notes: [{ freq: 440, freqEnd: 660, type: "sine", delay: 0.0, duration: 0.18, attack: 0.004, gain: 0.05 }]
    },
    supernova_beam_loop: {
      name: "supernova_beam_loop",
      description: "Wiązka Supernowej — ciągły strumień plazmy Disintegrate",
      samples: ["img/audio/custom/sfx_supernova_beam_loop.wav"],
      fallbackDomId: null,
      sampleGain: 0.42,
      sampleRate: 1.0,
      throttleMs: 1650,
      maxConcurrent: 1,
      priority: 5,
      pitchJitter: 0.02,
      durationMs: 1900,
      reverb: 0.10,
      notes: [{ freq: 310, freqEnd: 340, type: "sine", delay: 0.0, duration: 0.26, attack: 0.01, gain: 0.03 }]
    },
    supernova_boom: {
      name: "supernova_boom",
      description: "Wiązka Supernowej — okresowa detonacja rdzenia co 1.2s",
      samples: ["img/audio/custom/sfx_supernova_boom.wav"],
      fallbackDomId: null,
      sampleGain: 0.80,
      sampleRate: 1.0,
      throttleMs: 220,
      maxConcurrent: 2,
      priority: 8,
      pitchJitter: 0.04,
      durationMs: 820,
      reverb: 0.26,
      hasSubBass: true,
      notes: [{ freq: 130, freqEnd: 52, type: "sine", delay: 0.0, duration: 0.30, attack: 0.003, gain: 0.08 }]
    },
    hammer_anvil_wave: {
      name: "hammer_anvil_wave",
      description: "Kowadło Kolossa — monumentalna metaliczna fala 360°",
      samples: ["img/audio/custom/sfx_hammer_anvil_wave.wav"],
      fallbackDomId: null,
      sampleGain: 0.86,
      sampleRate: 1.0,
      throttleMs: 240,
      maxConcurrent: 2,
      priority: 9,
      pitchJitter: 0.03,
      durationMs: 850,
      reverb: 0.30,
      hasSubBass: true,
      notes: [{ freq: 120, freqEnd: 46, type: "triangle", delay: 0.0, duration: 0.34, attack: 0.003, gain: 0.09 }]
    },
    boruta_tongue_lash: {
      name: "boruta_tongue_lash",
      description: "Książę Boruta — bicz języka bagiennej ropuchy",
      samples: ["img/audio/custom/sfx_boruta_tongue_lash.wav"],
      fallbackDomId: null,
      sampleGain: 0.82,
      sampleRate: 1.0,
      throttleMs: 180,
      maxConcurrent: 2,
      priority: 8,
      pitchJitter: 0.05,
      durationMs: 600,
      reverb: 0.14,
      notes: [{ freq: 280, freqEnd: 110, type: "sawtooth", delay: 0.0, duration: 0.18, attack: 0.003, gain: 0.06 }]
    },
    boruta_bubble_burst: {
      name: "boruta_bubble_burst",
      description: "Książę Boruta — detonacja bąbla bagiennego gazu",
      samples: ["img/audio/custom/sfx_boruta_bubble_burst.wav"],
      fallbackDomId: null,
      sampleGain: 0.78,
      sampleRate: 1.0,
      throttleMs: 120,
      maxConcurrent: 3,
      priority: 7,
      pitchJitter: 0.07,
      durationMs: 600,
      reverb: 0.16,
      notes: [{ freq: 190, freqEnd: 420, type: "sine", delay: 0.0, duration: 0.18, attack: 0.003, gain: 0.06 }]
    },
    marzanna_blizzard_loop: {
      name: "marzanna_blizzard_loop",
      description: "Marzanna — wycie lodowej zamieci Absolutnego Zera",
      samples: ["img/audio/custom/sfx_marzanna_blizzard_loop.wav"],
      fallbackDomId: null,
      sampleGain: 0.72,
      sampleRate: 1.0,
      throttleMs: 1800,
      maxConcurrent: 1,
      priority: 8,
      pitchJitter: 0.02,
      durationMs: 2400,
      reverb: 0.24,
      notes: [{ freq: 520, freqEnd: 380, type: "sine", delay: 0.0, duration: 0.35, attack: 0.02, gain: 0.04 }]
    },
    marzanna_ice_glide: {
      name: "marzanna_ice_glide",
      description: "Marzanna — lodowy poślizg i cięcie ostrzem lodu",
      samples: ["img/audio/custom/sfx_marzanna_ice_glide.wav"],
      fallbackDomId: null,
      sampleGain: 0.78,
      sampleRate: 1.0,
      throttleMs: 200,
      maxConcurrent: 2,
      priority: 8,
      pitchJitter: 0.05,
      durationMs: 600,
      reverb: 0.20,
      notes: [{ freq: 880, freqEnd: 520, type: "triangle", delay: 0.0, duration: 0.20, attack: 0.003, gain: 0.05 }]
    },
    kronos_clockblade: {
      name: "kronos_clockblade",
      description: "Arcyzegarmistrz Kronos — świst złotych ostrzy-wskazówek",
      samples: ["img/audio/custom/sfx_kronos_clockblade.wav"],
      fallbackDomId: null,
      sampleGain: 0.76,
      sampleRate: 1.0,
      throttleMs: 140,
      maxConcurrent: 3,
      priority: 8,
      pitchJitter: 0.06,
      durationMs: 600,
      reverb: 0.18,
      notes: [{ freq: 960, freqEnd: 480, type: "triangle", delay: 0.0, duration: 0.18, attack: 0.002, gain: 0.06 }]
    },
    kronos_time_stop: {
      name: "kronos_time_stop",
      description: "Arcyzegarmistrz Kronos — epickie Zatrzymanie Czasu",
      samples: ["img/audio/custom/sfx_kronos_time_stop.wav"],
      fallbackDomId: null,
      sampleGain: 0.90,
      sampleRate: 1.0,
      throttleMs: 500,
      maxConcurrent: 1,
      priority: 10,
      pitchJitter: 0.01,
      durationMs: 1200,
      reverb: 0.34,
      hasSubBass: true,
      notes: [{ freq: 110, freqEnd: 36, type: "sine", delay: 0.0, duration: 0.45, attack: 0.004, gain: 0.10 }]
    },
    forge_furnace_jet_loop: {
      name: "forge_furnace_jet_loop",
      description: "Władca Kuźni — ryk ognistych Dysz Pieca",
      samples: ["img/audio/custom/sfx_forge_furnace_jet_loop.wav"],
      fallbackDomId: null,
      sampleGain: 0.72,
      sampleRate: 1.0,
      throttleMs: 1500,
      maxConcurrent: 1,
      priority: 8,
      pitchJitter: 0.02,
      durationMs: 1900,
      reverb: 0.16,
      notes: [{ freq: 140, freqEnd: 110, type: "sawtooth", delay: 0.0, duration: 0.30, attack: 0.01, gain: 0.04 }]
    },
    ufo_laser_grid_loop: {
      name: "ufo_laser_grid_loop",
      description: "UFO Lichwały — szum plazmowej Siatki Laserowej",
      samples: ["img/audio/custom/sfx_ufo_laser_grid_loop.wav"],
      fallbackDomId: null,
      sampleGain: 0.68,
      sampleRate: 1.0,
      throttleMs: 1400,
      maxConcurrent: 1,
      priority: 8,
      pitchJitter: 0.02,
      durationMs: 1900,
      reverb: 0.16,
      notes: [{ freq: 420, freqEnd: 510, type: "sine", delay: 0.0, duration: 0.30, attack: 0.01, gain: 0.04 }]
    }
  });

  // =========================================================================
  // 3. POMOCNICY
  // =========================================================================
  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function deepClone(obj) {
    if (obj === null || typeof obj !== "object") return obj;
    if (Array.isArray(obj)) return obj.map(deepClone);
    const out = {};
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
      out[keys[i]] = deepClone(obj[keys[i]]);
    }
    return out;
  }

  function normalizeRarityKey(rarityKey) {
    if (typeof rarityKey !== "string") return null;
    const cleaned = rarityKey.trim().toLowerCase();
    return RARITY_ALIASES[cleaned] || null;
  }

  function getRarityProfile(rarityKey) {
    const key = normalizeRarityKey(rarityKey);
    if (!key || !RARITY_PROFILES[key]) return null;
    return deepClone(RARITY_PROFILES[key]);
  }

  function normalizeEventName(eventName) {
    if (typeof eventName !== "string") return "";
    const cleaned = eventName.trim().toLowerCase();
    return EVENT_ALIASES[cleaned] || cleaned;
  }

  function getEventProfile(eventName) {
    const key = normalizeEventName(eventName);
    if (!key || !EVENT_PROFILES[key]) return null;
    return deepClone(EVENT_PROFILES[key]);
  }

  function normalizeBiomeMusicKey(biomeId) {
    if (biomeId && typeof biomeId === "object") {
      biomeId = biomeId.id || biomeId.biomeId || biomeId.stage || biomeId.index || biomeId.name;
    }
    if (typeof biomeId === "number" && Number.isFinite(biomeId)) {
      const idx = Math.floor(biomeId);
      return BIOME_MUSIC_ALIASES[String(idx)] || null;
    }
    if (typeof biomeId !== "string") return null;
    const cleaned = biomeId.trim().toLowerCase().replace(/[\s-]+/g, "_");
    return BIOME_MUSIC_ALIASES[cleaned] || BIOME_MUSIC_ALIASES[biomeId.trim().toLowerCase()] || null;
  }

  function getBiomeMusicTrack(biomeId) {
    const key = normalizeBiomeMusicKey(biomeId);
    if (!key || !BIOME_MUSIC_TRACKS[key]) return null;
    return deepClone(BIOME_MUSIC_TRACKS[key]);
  }

  function computePitchFactor(jitter, rng) {
    if (!jitter || jitter <= 0) return 1.0;
    const rand = typeof rng === "function" ? rng() : Math.random();
    return 1 + (rand * 2 - 1) * jitter;
  }

  // =========================================================================
  // 4. FABRYKA INSTANCJI SILNIKA AUDIO (SFX + 5 BIOME BGM)
  // =========================================================================
  function createAudioEngine(options) {
    const opts = options || {};
    const nowFn = typeof opts.now === "function" ? opts.now : () => Date.now();
    const rngFn = typeof opts.rng === "function" ? opts.rng : () => Math.random();
    const maxPolyphony = Number.isFinite(opts.maxPolyphony) && opts.maxPolyphony > 0
      ? Math.floor(opts.maxPolyphony)
      : DEFAULT_MAX_POLYPHONY;
    const persistPrefs = opts.persist !== false;

    let muted = Boolean(opts.muted);
    let sfxVolume = Number.isFinite(opts.sfxVolume)
      ? clamp(opts.sfxVolume, 0, 1)
      : (Number.isFinite(opts.volume) ? clamp(opts.volume, 0, 1) : DEFAULT_SFX_VOLUME);
    let musicVolume = Number.isFinite(opts.musicVolume)
      ? clamp(opts.musicVolume, 0, 1)
      : DEFAULT_MUSIC_VOLUME;
    let musicMuted = Boolean(opts.musicMuted);
    // Od v0.4.0 domyślnie true: wszystkie 10 zaklęć ma elegancki, stłumiony i mocno limitowany dźwięk (380–520 ms)
    let spellCastAudioEnabled = opts.spellCastAudioEnabled !== undefined ? Boolean(opts.spellCastAudioEnabled) : true;

    // Wczytaj zapisane preferencje w przeglądarce (z bezpieczną migracją mute z v1)
    if (persistPrefs && typeof localStorage !== "undefined") {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (opts.muted === undefined && typeof parsed.muted === "boolean") muted = parsed.muted;
          if (opts.sfxVolume === undefined && opts.volume === undefined && Number.isFinite(parsed.sfxVolume)) {
            sfxVolume = clamp(parsed.sfxVolume, 0, 1);
          }
          if (opts.musicVolume === undefined && Number.isFinite(parsed.musicVolume)) {
            musicVolume = clamp(parsed.musicVolume, 0, 1);
          }
          if (opts.musicMuted === undefined && typeof parsed.musicMuted === "boolean") {
            musicMuted = parsed.musicMuted;
          }
          if (opts.spellCastAudioEnabled === undefined && typeof parsed.spellCastAudioEnabled === "boolean") {
            spellCastAudioEnabled = parsed.spellCastAudioEnabled;
          }
        } else {
          const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
          if (legacyRaw) {
            const legacy = JSON.parse(legacyRaw);
            if (opts.muted === undefined && typeof legacy.muted === "boolean") muted = legacy.muted;
          }
        }
      } catch (_) {
        // Ignoruj błędy localStorage (np. tryb prywatny)
      }
    }

    // Stan Web Audio API (leniwa inicjalizacja)
    let audioCtx = null;
    let masterGain = null;
    let sfxGain = null;
    let musicGain = null;
    let compressor = null;
    let reverbNode = null;
    let reverbReturn = null;
    let noiseBuffer = null;
    let unlockBound = false;

    const sampleCache = new Map(); // path -> AudioBuffer | "loading" | "failed"
    const sampleCallbacks = new Map(); // path -> Array<fn(AudioBuffer | null)>
    const lastEventTime = new Map(); // throttleKey -> ms timestamp
    let activeVoices = []; // { id, key, priority, startedAt, endsAt, stopFn }
    let nextVoiceId = 1;
    let lastPlayback = null;

    // Stan odtwarzacza muzyki (5 biomów z crossfade)
    let currentMusicKey = null;
    let pendingMusicKey = null;
    let activeMusicHandle = null; // { key, srcPath, kind: "webaudio"|"html", gainNode, source, htmlAudio, fadeTimer, stop(fadeSec) }
    let musicTransitionCount = 0;

    function savePrefs() {
      if (!persistPrefs || typeof localStorage === "undefined") return;
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            muted,
            sfxVolume,
            musicVolume,
            musicMuted,
            spellCastAudioEnabled
          })
        );
      } catch (_) {}
    }

    function getAudioContextCtor() {
      if (typeof opts.AudioContext === "function") return opts.AudioContext;
      if (!root) return null;
      return root.AudioContext || root.webkitAudioContext || null;
    }

    function createReverbImpulse(ctx, seconds, decay) {
      const sampleRate = ctx.sampleRate || 44100;
      const length = Math.max(1, Math.floor(sampleRate * seconds));
      const impulse = ctx.createBuffer(2, length, sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < length; i++) {
          const t = i / length;
          const env = Math.pow(1 - t, decay);
          const white = Math.random() * 2 - 1;
          lp = lp * 0.55 + white * 0.45;
          data[i] = lp * env;
        }
      }
      return impulse;
    }

    function createNoiseBuffer(ctx) {
      const sampleRate = ctx.sampleRate || 44100;
      const length = Math.floor(sampleRate * 1.0);
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    function updateMixGains() {
      const effMaster = muted ? 0 : 1;
      const effSfx = muted ? 0 : sfxVolume;
      const effMusic = (muted || musicMuted) ? 0 : musicVolume;

      if (audioCtx) {
        const t = audioCtx.currentTime || 0;
        if (masterGain) {
          try { masterGain.gain.setTargetAtTime(effMaster, t, 0.015); } catch (_) { masterGain.gain.value = effMaster; }
        }
        if (sfxGain) {
          try { sfxGain.gain.setTargetAtTime(effSfx, t, 0.015); } catch (_) { sfxGain.gain.value = effSfx; }
        }
        if (musicGain) {
          try { musicGain.gain.setTargetAtTime(effMusic, t, 0.03); } catch (_) { musicGain.gain.value = effMusic; }
        }
      }

      if (activeMusicHandle && activeMusicHandle.kind === "html" && activeMusicHandle.htmlAudio) {
        const trackGain = activeMusicHandle.trackGain || 1.0;
        activeMusicHandle.htmlAudio.volume = clamp(effMusic * trackGain, 0, 1);
      }
    }

    function ensureContext() {
      if (audioCtx) {
        if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
          try {
            const p = audioCtx.resume();
            if (p && typeof p.catch === "function") p.catch(() => {});
          } catch (_) {}
        }
        return audioCtx;
      }

      const Ctx = getAudioContextCtor();
      if (!Ctx) return null;

      try {
        audioCtx = new Ctx();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = muted ? 0 : 1;

        sfxGain = audioCtx.createGain();
        sfxGain.gain.value = muted ? 0 : sfxVolume;
        sfxGain.connect(masterGain);

        musicGain = audioCtx.createGain();
        musicGain.gain.value = (muted || musicMuted) ? 0 : musicVolume;
        musicGain.connect(masterGain);

        // Kompresor anty-przesterowy dla 3× gęstszych hord + BGM + Level-Up
        if (typeof audioCtx.createDynamicsCompressor === "function") {
          compressor = audioCtx.createDynamicsCompressor();
          compressor.threshold.value = -14;
          compressor.knee.value = 18;
          compressor.ratio.value = 8;
          compressor.attack.value = 0.003;
          compressor.release.value = 0.15;
          masterGain.connect(compressor);
          compressor.connect(audioCtx.destination);
        } else {
          masterGain.connect(audioCtx.destination);
        }

        // Proceduralny pogłos katedralny wyłącznie na szynie SFX (BGM ma własny pogłos!)
        if (typeof audioCtx.createConvolver === "function") {
          try {
            reverbNode = audioCtx.createConvolver();
            reverbNode.buffer = createReverbImpulse(audioCtx, 1.65, 2.5);
            const revFilter = audioCtx.createBiquadFilter();
            revFilter.type = "lowpass";
            revFilter.frequency.value = 6800;
            reverbReturn = audioCtx.createGain();
            reverbReturn.gain.value = 0.44;
            reverbNode.connect(revFilter);
            revFilter.connect(reverbReturn);
            reverbReturn.connect(sfxGain);
          } catch (_) {
            reverbNode = null;
          }
        }

        noiseBuffer = createNoiseBuffer(audioCtx);
      } catch (_) {
        audioCtx = null;
      }
      return audioCtx;
    }

    function isFileProtocol() {
      try {
        return Boolean(typeof root !== "undefined" && root && root.location && root.location.protocol === "file:");
      } catch (_) {
        return false;
      }
    }

    function unlock() {
      const ctx = ensureContext();
      if (!ctx) {
        if (pendingMusicKey) {
          const key = pendingMusicKey;
          pendingMusicKey = null;
          startBiomeMusicInternal(key, DEFAULT_CROSSFADE_SEC);
        }
        return false;
      }
      if (ctx.state === "suspended" && typeof ctx.resume === "function") {
        try {
          const p = ctx.resume();
          if (isFileProtocol() && pendingMusicKey) {
            const key = pendingMusicKey;
            pendingMusicKey = null;
            startBiomeMusicInternal(key, DEFAULT_CROSSFADE_SEC);
          } else if (p && typeof p.then === "function") {
            p.then(() => {
              if (pendingMusicKey) {
                const key = pendingMusicKey;
                pendingMusicKey = null;
                startBiomeMusicInternal(key, DEFAULT_CROSSFADE_SEC);
              }
            }).catch(() => {});
          }
        } catch (_) {}
      } else if (pendingMusicKey) {
        const key = pendingMusicKey;
        pendingMusicKey = null;
        startBiomeMusicInternal(key, DEFAULT_CROSSFADE_SEC);
      }
      return true;
    }

    function bindAutoUnlock() {
      if (unlockBound || typeof root === "undefined" || !root || typeof root.addEventListener !== "function") {
        return;
      }
      unlockBound = true;
      const events = ["pointerdown", "mousedown", "keydown", "touchstart"];
      const onFirstGesture = () => {
        unlock();
        if (pendingMusicKey) {
          const key = pendingMusicKey;
          pendingMusicKey = null;
          startBiomeMusicInternal(key, DEFAULT_CROSSFADE_SEC);
        }
        const musicReady = !pendingMusicKey && (!currentMusicKey || Boolean(activeMusicHandle));
        if (musicReady && (!audioCtx || audioCtx.state === "running")) {
          for (let i = 0; i < events.length; i++) {
            root.removeEventListener(events[i], onFirstGesture, true);
          }
          unlockBound = false;
        }
      };
      for (let i = 0; i < events.length; i++) {
        root.addEventListener(events[i], onFirstGesture, true);
      }
    }

    function pruneVoices(now) {
      if (activeVoices.length === 0) return;
      activeVoices = activeVoices.filter((v) => v.endsAt > now);
    }

    function reserveVoiceSlot(throttleKey, throttleMs, maxConcurrent, priority, durationMs, now) {
      pruneVoices(now);

      // 1. Throttling czasowy per zdarzenie
      const last = lastEventTime.get(throttleKey);
      if (last !== undefined && throttleMs > 0 && now - last < throttleMs) {
        return { allowed: false, reason: "throttle" };
      }

      // 2. Limit jednoczesnych głosów per typ zdarzenia
      if (maxConcurrent > 0) {
        const sameKeyCount = activeVoices.reduce((acc, v) => acc + (v.key === throttleKey ? 1 : 0), 0);
        if (sameKeyCount >= maxConcurrent) {
          return { allowed: false, reason: "event_polyphony" };
        }
      }

      // 3. Globalny limit polifonii z inteligentnym priorytetem (Legendary / LevelUp / Gem nigdy nie znikają!)
      if (activeVoices.length >= maxPolyphony) {
        let victimIdx = -1;
        for (let i = 0; i < activeVoices.length; i++) {
          const v = activeVoices[i];
          if (v.priority < priority) {
            if (
              victimIdx === -1 ||
              v.priority < activeVoices[victimIdx].priority ||
              (v.priority === activeVoices[victimIdx].priority && v.startedAt < activeVoices[victimIdx].startedAt)
            ) {
              victimIdx = i;
            }
          }
        }
        if (victimIdx === -1) {
          return { allowed: false, reason: "global_polyphony" };
        }
        const stolen = activeVoices.splice(victimIdx, 1)[0];
        if (stolen && typeof stolen.stopFn === "function") {
          try { stolen.stopFn(); } catch (_) {}
        }
      }

      const voice = {
        id: nextVoiceId++,
        key: throttleKey,
        priority,
        startedAt: now,
        endsAt: now + Math.max(40, durationMs || 160),
        stopFn: null
      };
      activeVoices.push(voice);
      lastEventTime.set(throttleKey, now);
      return { allowed: true, voice };
    }

    // Leniwe pobieranie i dekodowanie sampla .wav do Web Audio AudioBuffer (z obsługą callbacku dla BGM)
    function loadSampleBuffer(ctx, samplePath, onReady) {
      if (!samplePath || !ctx || typeof fetch !== "function") {
        if (typeof onReady === "function") onReady(null);
        return null;
      }
      const cached = sampleCache.get(samplePath);
      if (cached && cached !== "loading" && cached !== "failed") {
        if (typeof onReady === "function") onReady(cached);
        return cached;
      }
      if (cached === "failed") {
        if (typeof onReady === "function") onReady(null);
        return null;
      }
      if (isFileProtocol()) {
        sampleCache.set(samplePath, "failed");
        if (typeof onReady === "function") onReady(null);
        return null;
      }
      if (typeof onReady === "function") {
        const list = sampleCallbacks.get(samplePath) || [];
        list.push(onReady);
        sampleCallbacks.set(samplePath, list);
      }
      if (cached === "loading") return null;

      sampleCache.set(samplePath, "loading");
      const notify = (result) => {
        const cbs = sampleCallbacks.get(samplePath);
        sampleCallbacks.delete(samplePath);
        if (cbs) {
          for (let i = 0; i < cbs.length; i++) {
            try { cbs[i](result); } catch (_) {}
          }
        }
      };

      try {
        fetch(samplePath)
          .then((res) => {
            if (!res.ok) throw new Error("HTTP " + res.status);
            return res.arrayBuffer();
          })
          .then((buf) => ctx.decodeAudioData(buf))
          .then((decoded) => {
            sampleCache.set(samplePath, decoded);
            notify(decoded);
          })
          .catch(() => {
            sampleCache.set(samplePath, "failed");
            notify(null);
          });
      } catch (_) {
        sampleCache.set(samplePath, "failed");
        notify(null);
      }
      return null;
    }

    function playHtmlAudioSample(samplePath, sampleGain, rate) {
      if (!samplePath || typeof Audio !== "function") return;
      try {
        const el = new Audio(samplePath);
        el.volume = clamp(sfxVolume * (sampleGain || 0.5), 0, 1);
        if ("playbackRate" in el) {
          el.playbackRate = clamp(rate || 1, 0.5, 2.0);
        }
        const p = el.play && el.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      } catch (_) {}
    }

    function scheduleTone(ctx, note, baseTime, pitchMult, gainScale, defaultReverb, stopHandles) {
      try {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        const start = baseTime + (note.delay || 0);
        const dur = Math.max(0.025, note.duration || 0.15);
        const attack = Math.min(dur * 0.45, Math.max(0.002, note.attack || 0.004));
        const peakGain = Math.max(0.001, (note.gain || 0.15) * gainScale);

        osc.type = note.type || "sine";
        const notePitchMult = note.pitchJitter
          ? pitchMult * computePitchFactor(note.pitchJitter, rngFn)
          : pitchMult;
        const fStart = Math.max(20, (note.freq || 440) * notePitchMult);
        osc.frequency.setValueAtTime(fStart, start);
        if (note.freqEnd) {
          const fEnd = Math.max(20, note.freqEnd * notePitchMult);
          osc.frequency.exponentialRampToValueAtTime(fEnd, start + dur);
        }
        if (note.detune) {
          osc.detune.setValueAtTime(note.detune, start);
        }

        // Obwiednia ADSR bez trzasków
        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(peakGain, start + attack);
        env.gain.exponentialRampToValueAtTime(0.0008, start + dur);
        env.gain.linearRampToValueAtTime(0.00001, start + dur + 0.015);

        let lastNode = osc;
        if (note.filter && typeof ctx.createBiquadFilter === "function") {
          const flt = ctx.createBiquadFilter();
          flt.type = note.filter.type || "lowpass";
          flt.frequency.setValueAtTime(note.filter.freq || 1600, start);
          if (note.filter.q) flt.Q.setValueAtTime(note.filter.q, start);
          lastNode.connect(flt);
          lastNode = flt;
        }

        lastNode.connect(env);
        env.connect(sfxGain || masterGain);

        const revAmt = note.reverb !== undefined ? note.reverb : (defaultReverb || 0);
        if (reverbNode && revAmt > 0.01) {
          const send = ctx.createGain();
          send.gain.setValueAtTime(revAmt, start);
          env.connect(send);
          send.connect(reverbNode);
        }

        osc.start(start);
        osc.stop(start + dur + 0.025);
        stopHandles.push(() => {
          try {
            env.gain.cancelScheduledValues(ctx.currentTime);
            env.gain.setTargetAtTime(0.00001, ctx.currentTime, 0.01);
            osc.stop(ctx.currentTime + 0.03);
          } catch (_) {}
        });
      } catch (_) {}
    }

    function scheduleNoise(ctx, noiseCfg, baseTime, pitchMult, gainScale, defaultReverb, stopHandles) {
      if (!noiseCfg || !noiseBuffer) return;
      try {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const env = ctx.createGain();
        const start = baseTime + (noiseCfg.delay || 0);
        const dur = Math.max(0.02, noiseCfg.duration || 0.08);
        const peak = Math.max(0.001, (noiseCfg.gain || 0.08) * gainScale);

        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(peak, start + 0.004);
        env.gain.exponentialRampToValueAtTime(0.0005, start + dur);

        let lastNode = src;
        if (noiseCfg.filter && typeof ctx.createBiquadFilter === "function") {
          const flt = ctx.createBiquadFilter();
          flt.type = noiseCfg.filter.type || "bandpass";
          const fStart = Math.max(60, (noiseCfg.filter.freq || 1200) * pitchMult);
          flt.frequency.setValueAtTime(fStart, start);
          if (noiseCfg.filter.freqEnd) {
            flt.frequency.exponentialRampToValueAtTime(Math.max(60, noiseCfg.filter.freqEnd * pitchMult), start + dur);
          }
          if (noiseCfg.filter.q) flt.Q.setValueAtTime(noiseCfg.filter.q, start);
          lastNode.connect(flt);
          lastNode = flt;
        }

        lastNode.connect(env);
        env.connect(sfxGain || masterGain);

        const revAmt = noiseCfg.reverb !== undefined ? noiseCfg.reverb : (defaultReverb || 0);
        if (reverbNode && revAmt > 0.01) {
          const send = ctx.createGain();
          send.gain.setValueAtTime(revAmt, start);
          env.connect(send);
          send.connect(reverbNode);
        }

        src.start(start);
        src.stop(start + dur + 0.02);
        stopHandles.push(() => {
          try { src.stop(ctx.currentTime + 0.02); } catch (_) {}
        });
      } catch (_) {}
    }

    function renderSound(cfg, meta, voice, pitchFactor) {
      const ctx = ensureContext();
      const gainScale = clamp(meta && Number.isFinite(meta.volume) ? meta.volume : 1.0, 0, 1.5);
      const samplePath = cfg.sample || (Array.isArray(cfg.samples) && cfg.samples.length > 0
        ? cfg.samples[Math.floor(rngFn() * cfg.samples.length) % cfg.samples.length]
        : null);
      const sampleRate = clamp((cfg.sampleRate || 1.0) * pitchFactor, 0.5, 2.0);

      if (!ctx) {
        if (samplePath) {
          playHtmlAudioSample(samplePath, (cfg.sampleGain || 0.5) * gainScale, sampleRate);
        }
        return samplePath;
      }

      const stopHandles = [];
      const baseTime = ctx.currentTime + 0.002;

      // 1. Warstwa autorskiego sampla .wav przez Web Audio AudioBuffer (lub łagodny fallback Audio(wav))
      if (samplePath) {
        const buf = loadSampleBuffer(ctx, samplePath);
        if (buf) {
          try {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.playbackRate.setValueAtTime(sampleRate, baseTime);
            const g = ctx.createGain();
            g.gain.setValueAtTime((cfg.sampleGain || 0.5) * gainScale, baseTime);
            src.connect(g);
            g.connect(sfxGain || masterGain);
            if (reverbNode && cfg.reverb > 0.15) {
              const send = ctx.createGain();
              send.gain.setValueAtTime(cfg.reverb * 0.4, baseTime);
              g.connect(send);
              send.connect(reverbNode);
            }
            src.start(baseTime);
            stopHandles.push(() => {
              try { src.stop(ctx.currentTime + 0.02); } catch (_) {}
            });
          } catch (_) {}
        } else {
          playHtmlAudioSample(samplePath, (cfg.sampleGain || 0.5) * gainScale, sampleRate);
        }
      }

      // 2. Warstwy syntetyzowane Web Audio (czyste harmoniczne ADSR)
      if (Array.isArray(cfg.notes)) {
        for (let i = 0; i < cfg.notes.length; i++) {
          scheduleTone(ctx, cfg.notes[i], baseTime, pitchFactor, gainScale, cfg.reverb || 0, stopHandles);
        }
      }

      // 3. Warstwa szumu filtrowanego
      if (cfg.noise) {
        scheduleNoise(ctx, cfg.noise, baseTime, pitchFactor, gainScale, cfg.reverb || 0, stopHandles);
      }
      if (Array.isArray(cfg.extraNoises)) {
        for (let i = 0; i < cfg.extraNoises.length; i++) {
          scheduleNoise(ctx, cfg.extraNoises[i], baseTime, pitchFactor, gainScale, cfg.reverb || 0, stopHandles);
        }
      }

      if (voice) {
        voice.stopFn = () => {
          for (let i = 0; i < stopHandles.length; i++) stopHandles[i]();
        };
      }
      return samplePath;
    }

    // =========================================================================
    // 4B. SILNIK MUZYKI 5 BIOMÓW Z PŁYNNYM CROSSFADE
    // =========================================================================
    function fadeOutMusicHandle(handle, fadeSec) {
      if (!handle) return;
      const dur = Math.max(0.05, Number.isFinite(fadeSec) ? fadeSec : DEFAULT_CROSSFADE_SEC);
      try {
        if (handle.kind === "webaudio" && handle.gainNode && handle.ctx) {
          const t = handle.ctx.currentTime || 0;
          handle.gainNode.gain.cancelScheduledValues(t);
          handle.gainNode.gain.setValueAtTime(Math.max(0.0001, handle.gainNode.gain.value || 0.0001), t);
          handle.gainNode.gain.linearRampToValueAtTime(0.0001, t + dur);
          if (handle.source && typeof handle.source.stop === "function") {
            handle.source.stop(t + dur + 0.05);
          }
        } else if (handle.kind === "html" && handle.htmlAudio) {
          if (handle.fadeTimer) clearInterval(handle.fadeTimer);
          const el = handle.htmlAudio;
          const startVol = el.volume || 0;
          const steps = 12;
          let step = 0;
          handle.fadeTimer = setInterval(() => {
            step++;
            if (step >= steps) {
              clearInterval(handle.fadeTimer);
              handle.fadeTimer = null;
              try {
                el.pause();
                el.currentTime = 0;
              } catch (_) {}
            } else {
              el.volume = clamp(startVol * (1 - step / steps), 0, 1);
            }
          }, Math.max(15, Math.floor((dur * 1000) / steps)));
        }
      } catch (_) {}
    }

    function startHtmlMusicFallback(track, fadeSec) {
      if (typeof Audio !== "function") return null;
      try {
        const el = new Audio(track.src);
        el.loop = true;
        const targetVol = (muted || musicMuted) ? 0 : clamp(musicVolume * (track.gain || 1.0), 0, 1);
        el.volume = Math.min(0.05, targetVol);
        const handle = {
          key: track.id,
          srcPath: track.src,
          kind: "html",
          trackGain: track.gain || 1.0,
          htmlAudio: el,
          fadeTimer: null
        };
        const p = el.play && el.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            if (handle.fadeTimer) {
              clearInterval(handle.fadeTimer);
              handle.fadeTimer = null;
            }
            if (activeMusicHandle === handle) {
              activeMusicHandle = null;
            }
            pendingMusicKey = track.id;
            bindAutoUnlock();
          });
        }
        const steps = 14;
        let step = 0;
        const durMs = Math.max(100, (Number.isFinite(fadeSec) ? fadeSec : DEFAULT_CROSSFADE_SEC) * 1000);
        handle.fadeTimer = setInterval(() => {
          step++;
          const curTarget = (muted || musicMuted) ? 0 : clamp(musicVolume * handle.trackGain, 0, 1);
          if (step >= steps) {
            clearInterval(handle.fadeTimer);
            handle.fadeTimer = null;
            el.volume = curTarget;
          } else {
            el.volume = clamp(curTarget * (step / steps), 0, 1);
          }
        }, Math.max(15, Math.floor(durMs / steps)));
        return handle;
      } catch (_) {
        return null;
      }
    }

    function startBiomeMusicInternal(key, fadeSec) {
      const track = BIOME_MUSIC_TRACKS[key];
      if (!track) return false;

      const dur = Number.isFinite(fadeSec) ? Math.max(0.05, fadeSec) : DEFAULT_CROSSFADE_SEC;
      const ctx = ensureContext();

      // Tryb file:// — fetch() jest zablokowane przez CORS, więc odtwarzamy synchronicznie przez HTML Audio (bez utraty gestu użytkownika!)
      if (!ctx || isFileProtocol()) {
        if (activeMusicHandle && activeMusicHandle.key === key && activeMusicHandle.kind === "html") {
          try {
            if (activeMusicHandle.htmlAudio && activeMusicHandle.htmlAudio.paused) {
              const p = activeMusicHandle.htmlAudio.play && activeMusicHandle.htmlAudio.play();
              if (p && typeof p.catch === "function") p.catch(() => { pendingMusicKey = key; bindAutoUnlock(); });
            }
          } catch (_) {}
          return true;
        }
        if (activeMusicHandle) {
          fadeOutMusicHandle(activeMusicHandle, dur);
        }
        activeMusicHandle = startHtmlMusicFallback(track, dur);
        return true;
      }

      // Jeśli przeglądarka zablokowała Web Audio przed pierwszą interakcją -> zapamiętaj i pre-ładuj bufor, wystartuj po unlock()
      if (ctx.state === "suspended") {
        pendingMusicKey = key;
        bindAutoUnlock();
        loadSampleBuffer(ctx, track.src);
        return true;
      }

      const startWithBuffer = (decoded) => {
        // Upewnij się, że gracz w międzyczasie nie przełączył już biomu!
        if (currentMusicKey !== key) return;
        if (!decoded) {
          if (activeMusicHandle) fadeOutMusicHandle(activeMusicHandle, dur);
          activeMusicHandle = startHtmlMusicFallback(track, dur);
          return;
        }
        try {
          const prev = activeMusicHandle;
          const src = ctx.createBufferSource();
          src.buffer = decoded;
          src.loop = true;

          const g = ctx.createGain();
          const t = ctx.currentTime || 0;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(track.gain || 1.0, t + dur);

          src.connect(g);
          g.connect(musicGain || masterGain);
          src.start(t);

          activeMusicHandle = {
            key,
            srcPath: track.src,
            kind: "webaudio",
            ctx,
            source: src,
            gainNode: g,
            trackGain: track.gain || 1.0
          };
          if (prev) {
            fadeOutMusicHandle(prev, dur);
          }
        } catch (_) {}
      };

      loadSampleBuffer(ctx, track.src, startWithBuffer);
      return true;
    }

    function setBiomeMusic(biomeId, meta) {
      const m = meta || {};
      const key = normalizeBiomeMusicKey(biomeId);
      if (!key || !BIOME_MUSIC_TRACKS[key]) {
        return false;
      }
      const fadeSec = Number.isFinite(m.crossfadeSec) ? m.crossfadeSec : DEFAULT_CROSSFADE_SEC;
      if (currentMusicKey === key && !m.force) {
        // Jeśli muzyka czekała na unlock i teraz jest już odblokowana (lub w trybie file://) -> uruchom
        if (pendingMusicKey === key && (isFileProtocol() || (audioCtx && audioCtx.state === "running"))) {
          pendingMusicKey = null;
          startBiomeMusicInternal(key, fadeSec);
        }
        return true;
      }

      currentMusicKey = key;
      musicTransitionCount++;
      startBiomeMusicInternal(key, fadeSec);
      return true;
    }

    function stopMusic(fadeSec) {
      const dur = Number.isFinite(fadeSec) ? fadeSec : 0.4;
      currentMusicKey = null;
      pendingMusicKey = null;
      if (activeMusicHandle) {
        fadeOutMusicHandle(activeMusicHandle, dur);
        activeMusicHandle = null;
      }
      return true;
    }

    function getCurrentBiomeMusic() {
      return currentMusicKey;
    }

    function getCurrentMusicTrack() {
      return currentMusicKey ? deepClone(BIOME_MUSIC_TRACKS[currentMusicKey]) : null;
    }

    function getMusicTransitionCount() {
      return musicTransitionCount;
    }

    // =========================================================================
    // 5. PUBLICZNE METODY API
    // =========================================================================
    function play(eventName, meta) {
      const m = meta || {};
      const key = normalizeEventName(eventName);
      const profile = EVENT_PROFILES[key];
      const now = nowFn();

      if (!profile) {
        lastPlayback = { played: false, reason: "unknown_event", event: key, timestamp: now };
        return false;
      }
      if (muted || sfxVolume <= 0) {
        lastPlayback = { played: false, reason: "muted", event: key, timestamp: now };
        return false;
      }
      if ((profile.routineSpell || ROUTINE_SPELL_SET.has(key)) && !spellCastAudioEnabled && !m.force) {
        lastPlayback = { played: false, reason: "routine_spell_muted", event: key, timestamp: now };
        return false;
      }

      const priority = Number.isFinite(m.priority) ? m.priority : profile.priority;
      const throttleMs = Number.isFinite(m.throttleMs) ? m.throttleMs : profile.throttleMs;
      const reservation = reserveVoiceSlot(
        "evt:" + key,
        throttleMs,
        profile.maxConcurrent,
        priority,
        profile.durationMs,
        now
      );

      if (!reservation.allowed) {
        lastPlayback = { played: false, reason: reservation.reason, event: key, timestamp: now };
        return false;
      }

      const jitter = Number.isFinite(m.pitchJitter) ? m.pitchJitter : profile.pitchJitter;
      const pitchFactor = Number.isFinite(m.pitch)
        ? clamp(m.pitch, 0.5, 2.0)
        : computePitchFactor(jitter, rngFn);

      const usedSample = renderSound(profile, m, reservation.voice, pitchFactor);
      lastPlayback = {
        played: true,
        reason: null,
        kind: "event",
        event: key,
        priority,
        pitchFactor,
        sample: usedSample,
        timestamp: now
      };
      return true;
    }

    function playLootCue(rarityKey, mode, meta) {
      const m = meta || {};
      let normalized = normalizeRarityKey(rarityKey) || "common";
      if (normalized === "legendary" && m.isUnique) {
        normalized = "unique";
      }
      const rarity = RARITY_PROFILES[normalized];
      const cue = rarity[mode];
      const now = nowFn();

      if (muted || sfxVolume <= 0) {
        lastPlayback = { played: false, reason: "muted", kind: mode, rarityKey: normalized, timestamp: now };
        return false;
      }

      const throttleKey = "loot:" + mode + ":" + normalized;
      const reservation = reserveVoiceSlot(
        throttleKey,
        cue.throttleMs,
        cue.maxConcurrent,
        rarity.priority,
        cue.durationMs,
        now
      );

      if (!reservation.allowed) {
        lastPlayback = { played: false, reason: reservation.reason, kind: mode, rarityKey: normalized, timestamp: now };
        return false;
      }

      const pitchFactor = computePitchFactor(cue.pitchJitter, rngFn);
      const usedSample = renderSound(cue, m, reservation.voice, pitchFactor);
      lastPlayback = {
        played: true,
        reason: null,
        kind: mode,
        id: cue.id,
        rarityKey: normalized,
        priority: rarity.priority,
        pitchFactor,
        sample: usedSample,
        noteCount: cue.notes ? cue.notes.length : 0,
        reverb: cue.reverb,
        timestamp: now
      };
      return true;
    }

    function playLootDrop(rarityKey, meta) {
      return playLootCue(rarityKey, "drop", meta);
    }

    function playLootPickup(rarityKey, meta) {
      return playLootCue(rarityKey, "pickup", meta);
    }

    function setMuted(flag) {
      muted = Boolean(flag);
      updateMixGains();
      savePrefs();
      return muted;
    }

    function toggleMute() {
      return setMuted(!muted);
    }

    function isMuted() {
      return muted;
    }

    function setSfxVolume(vol) {
      if (!Number.isFinite(vol)) return sfxVolume;
      sfxVolume = clamp(vol, 0, 1);
      updateMixGains();
      savePrefs();
      return sfxVolume;
    }

    function getSfxVolume() {
      return sfxVolume;
    }

    function setVolume(vol) {
      return setSfxVolume(vol);
    }

    function getVolume() {
      return getSfxVolume();
    }

    function setMusicVolume(vol) {
      if (!Number.isFinite(vol)) return musicVolume;
      musicVolume = clamp(vol, 0, 1);
      updateMixGains();
      savePrefs();
      return musicVolume;
    }

    function getMusicVolume() {
      return musicVolume;
    }

    function setMusicMuted(flag) {
      musicMuted = Boolean(flag);
      updateMixGains();
      savePrefs();
      return musicMuted;
    }

    function toggleMusicMute() {
      return setMusicMuted(!musicMuted);
    }

    function isMusicMuted() {
      return musicMuted;
    }

    function setSpellCastAudioEnabled(flag) {
      spellCastAudioEnabled = Boolean(flag);
      savePrefs();
      return spellCastAudioEnabled;
    }

    function isSpellCastAudioEnabled() {
      return spellCastAudioEnabled;
    }

    function getActiveVoiceCount() {
      pruneVoices(nowFn());
      return activeVoices.length;
    }

    function getLastPlayback() {
      return lastPlayback ? deepClone(lastPlayback) : null;
    }

    function resetState() {
      activeVoices = [];
      lastEventTime.clear();
      lastPlayback = null;
      stopMusic(0.05);
      musicTransitionCount = 0;
    }

    // Automatyczne odblokowanie AudioContext + BGM po pierwszej interakcji użytkownika
    bindAutoUnlock();

    return {
      // Główny kontrakt SFX
      play,
      playLootDrop,
      playLootPickup,
      setMuted,
      toggleMute,
      isMuted,
      setVolume,
      getVolume,
      setSfxVolume,
      getSfxVolume,
      setSpellCastAudioEnabled,
      isSpellCastAudioEnabled,
      get spellCastAudioEnabled() {
        return spellCastAudioEnabled;
      },
      set spellCastAudioEnabled(flag) {
        setSpellCastAudioEnabled(flag);
      },

      // Kontrakt Muzyki 5 Biomów (v0.4.0)
      setBiomeMusic,
      playMusic: setBiomeMusic,
      stopMusic,
      getCurrentBiomeMusic,
      getCurrentMusicTrack,
      getBiomeMusicTrack,
      setMusicVolume,
      getMusicVolume,
      setMusicMuted,
      toggleMusicMute,
      isMusicMuted,
      BIOME_MUSIC_TRACKS,
      BIOME_MUSIC_ALIASES,
      DEFAULT_MUSIC_VOLUME,
      DEFAULT_SFX_VOLUME,

      // Profile & Metadane
      getRarityProfile,
      getEventProfile,
      RARITY_PROFILES,
      EVENT_PROFILES,
      EVENT_ALIASES,
      ROUTINE_SPELL_EVENTS,
      DEFAULT_PITCH_JITTER,
      MAX_POLYPHONY: maxPolyphony,
      unlock,
      getActiveVoiceCount,
      getLastPlayback,
      getMusicTransitionCount,
      resetState,
      createAudioEngine
    };
  }

  // Domyślna globalna instancja gotowa do użycia z poziomu HordeEngine i testów
  return createAudioEngine();
});
