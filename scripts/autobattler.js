/* Path-of-Exile inspired 2.5D Horde Autobattler Engine, Canvas Renderer & UI Controller.
 * Integrates seamlessly with master's RPG systems (gear, affixes, forge, shop, 9-path astrology, flasks).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.PoeAutobattler = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const CANVAS_W = 960;
  const CANVAS_H = 540;
  const FLOOR_MIN_Y = 295;
  const FLOOR_MAX_Y = 478;
  const STORAGE_KEY = "poeAutobattlerStateV1";

  const BIOMES = [
    {
      id: "throne_of_bones",
      name: "Tron Kości",
      subtitle: "Katakumby Poległych Królów",
      bg: "img/backgrounds/prototype/stage-1-1-throne-of-bones.png",
      tint: "rgba(139, 92, 246, 0.10)",
      floorGlow: "#8b5cf6",
      mobs: ["crypt_guard", "bone_archer", "grave_hexer", "forge_hound"],
      boss: {
        id: "SkeletonKing",
        name: "Król Szkieletów",
        idle: "img/enemies/animated/boss_skeleton_king_idle.png",
        attack: "img/enemies/animated/boss_skeleton_king_attack.png",
        hurt: "img/enemies/animated/boss_skeleton_king_hurt.png",
        uniqueDrop: "OstrzeZgladzonedoKrola",
        telegraphName: "KOŚCIANA NOWA",
        color: "#a78bfa",
        summons: "bone_archer"
      }
    },
    {
      id: "burning_abyss",
      name: "Płonąca Otchłań",
      subtitle: "Wulkaniczna Przepaść Żaru",
      bg: "img/backgrounds/prototype/stage-1-2-burning-abyss.png",
      tint: "rgba(249, 115, 22, 0.11)",
      floorGlow: "#f97316",
      mobs: ["cinder_imp", "basalt_golem", "furnace_maw", "forge_hound"],
      boss: {
        id: "MagmaColossus",
        name: "Magmowy Kolos",
        idle: "img/enemies/animated/boss_magma_colossus_idle.png",
        attack: "img/enemies/animated/boss_magma_colossus_attack.png",
        hurt: "img/enemies/animated/boss_magma_colossus_hurt.png",
        uniqueDrop: "SerceWulkanu",
        telegraphName: "TRZĘSIENIE MAGMY",
        color: "#fb923c",
        summons: "cinder_imp"
      }
    },
    {
      id: "shadow_cathedral",
      name: "Katedra Cienia",
      subtitle: "Sanktuarium Dzwonów Pustki",
      bg: "img/backgrounds/prototype/stage-1-3-shadow-cathedral.png",
      tint: "rgba(168, 85, 247, 0.12)",
      floorGlow: "#c084fc",
      mobs: ["shadow_stalker", "void_bellkeeper", "grave_hexer", "crypt_guard"],
      boss: {
        id: "ShadowGargoyle",
        name: "Cień Otchłani",
        idle: "img/enemies/animated/boss_shadow_gargoyle_idle.png",
        attack: "img/enemies/animated/boss_shadow_gargoyle_attack.png",
        hurt: "img/enemies/animated/boss_shadow_gargoyle_hurt.png",
        uniqueDrop: "PlaszczPustki",
        telegraphName: "KATAKLIZM PUSTKI",
        color: "#c084fc",
        summons: "shadow_stalker"
      }
    },
    {
      id: "forge_of_souls",
      name: "Kuźnia Dusz",
      subtitle: "Piec Starożytnego Ignisa",
      bg: "img/backgrounds/prototype/stage-1-4-forge-of-souls.png",
      tint: "rgba(239, 68, 68, 0.11)",
      floorGlow: "#f59e0b",
      mobs: ["soul_automaton", "furnace_maw", "basalt_golem", "forge_hound"],
      boss: {
        id: "Ignis",
        name: "Ignis — Kuźnik Dusz",
        idle: "img/enemies/animated/boss_ignis_idle.png",
        attack: "img/enemies/animated/boss_ignis_attack.png",
        hurt: "img/enemies/animated/boss_ignis_hurt.png",
        special: "img/enemies/animated/boss_ignis_special.png",
        uniqueDrop: "EgidaIgnisa",
        telegraphName: "MŁOT KUŹNI DUSZ",
        color: "#f59e0b",
        summons: "forge_hound"
      }
    },
    {
      id: "ufo_orbit",
      name: "Orbita Lichwały",
      subtitle: "Gwiezdny Finał Biomu",
      bg: "img/UfoBackground.jpg",
      tint: "rgba(34, 211, 238, 0.10)",
      floorGlow: "#22d3ee",
      mobs: ["soul_automaton", "void_bellkeeper", "shadow_stalker", "cinder_imp"],
      boss: {
        id: "UfoLichwaly",
        name: "UFO Lichwały",
        idle: "img/UfoLichwaly.png",
        attack: "img/UfoLichwaly.png",
        hurt: "img/UfoLichwaly.png",
        uniqueDrop: "ReplikatorAtomowy",
        telegraphName: "LASER ORBITALNY",
        color: "#38bdf8",
        summons: "soul_automaton"
      }
    }
  ];

  // All 10 animated 5-frame (1280x256) enemy archetypes with distinct combat roles
  const ENEMY_ARCHETYPES = {
    crypt_guard: {
      key: "crypt_guard", name: "Strażnik Krypty", role: "melee",
      hpMul: 1.22, dmgMul: 0.95, speed: 78, range: 92, atkCd: 1.65, armor: 0.14, size: 112, xp: 18
    },
    bone_archer: {
      key: "bone_archer", name: "Kościany Łucznik", role: "ranged",
      hpMul: 0.72, dmgMul: 0.85, speed: 92, range: 430, atkCd: 2.15, armor: 0.04, size: 104, xp: 17,
      projColor: "#e2e8f0", projSpeed: 360
    },
    grave_hexer: {
      key: "grave_hexer", name: "Klątwiarz Grobowy", role: "caster",
      hpMul: 0.82, dmgMul: 0.95, speed: 72, range: 400, atkCd: 2.35, armor: 0.05, size: 108, xp: 20,
      projColor: "#c084fc", projSpeed: 290, statusOnHit: "poison"
    },
    cinder_imp: {
      key: "cinder_imp", name: "Iskrowy Imp", role: "swarmer",
      hpMul: 0.56, dmgMul: 0.72, speed: 138, range: 76, atkCd: 1.25, armor: 0, size: 92, xp: 14,
      statusOnHit: "burn"
    },
    basalt_golem: {
      key: "basalt_golem", name: "Bazaltowy Golem", role: "bruiser",
      hpMul: 1.95, dmgMul: 1.45, speed: 52, range: 105, atkCd: 2.45, armor: 0.24, size: 136, xp: 30,
      hasTelegraph: true
    },
    furnace_maw: {
      key: "furnace_maw", name: "Paszcza Pieca", role: "bruiser",
      hpMul: 1.55, dmgMul: 1.25, speed: 68, range: 120, atkCd: 2.1, armor: 0.15, size: 124, xp: 25,
      statusOnHit: "burn"
    },
    shadow_stalker: {
      key: "shadow_stalker", name: "Łowca Cienia", role: "assassin",
      hpMul: 0.78, dmgMul: 1.22, speed: 148, range: 82, atkCd: 1.15, armor: 0.04, size: 106, xp: 21
    },
    void_bellkeeper: {
      key: "void_bellkeeper", name: "Dzwonnik Pustki", role: "buffer",
      hpMul: 1.15, dmgMul: 0.9, speed: 64, range: 360, atkCd: 2.5, armor: 0.1, size: 122, xp: 26,
      projColor: "#818cf8", projSpeed: 270, allyHasteAura: true
    },
    forge_hound: {
      key: "forge_hound", name: "Ogar Kuźni", role: "swarmer",
      hpMul: 0.68, dmgMul: 0.88, speed: 146, range: 80, atkCd: 1.2, armor: 0.03, size: 98, xp: 16
    },
    soul_automaton: {
      key: "soul_automaton", name: "Automat Dusz", role: "caster",
      hpMul: 1.42, dmgMul: 1.15, speed: 62, range: 380, atkCd: 2.2, armor: 0.22, size: 120, xp: 26,
      projColor: "#38bdf8", projSpeed: 340
    }
  };

  const PACK_MODS = {
    hasted: { id: "hasted", name: "Szybcy", color: "#38bdf8", speedMul: 1.32, atkRateMul: 1.25 },
    fiery: { id: "fiery", name: "Płomienni", color: "#fb923c", statusOnHit: "burn", dmgMul: 1.14 },
    armored: { id: "armored", name: "Opancerzeni", color: "#94a3b8", armorAdd: 0.24 },
    frenzied: { id: "frenzied", name: "Rozwścieczeni", color: "#f87171", lowHpDmgMul: 1.45 }
  };

  const RARE_MODS = {
    haste_aura: { id: "haste_aura", name: "Aura Pośpiechu", color: "#38bdf8", desc: "Przyspiesza pobliskie moby o +32%" },
    energy_shield: { id: "energy_shield", name: "Tarcza ES", color: "#60a5fa", desc: "+45% Max HP jako Tarcza Energetyczna" },
    vampiric: { id: "vampiric", name: "Wampiryzm", color: "#f43f5e", desc: "Leczy się za 28% zadanych obrażeń" },
    summoner: { id: "summoner", name: "Przyzywacz", color: "#c084fc", desc: "Co 5.5s przyzywa posiłki" },
    volatile: { id: "volatile", name: "Wybuchowy", color: "#fb923c", desc: "Po śmierci eksploduje strefą ognia!" },
    thorns: { id: "thorns", name: "Ciernie", color: "#a3e635", desc: "Odbija 10% obrażeń w zwarciu" }
  };

  const MAP_MOD_POOL = [
    { id: "dense_packs", name: "Gęste Hordy", desc: "+35% wielkości paczek", packMul: 0.35, iiq: 30, iir: 15, color: "#fbbf24" },
    { id: "hasted_mobs", name: "Furia Stada", desc: "Moby +22% tempa", mobSpeed: 0.22, iiq: 25, iir: 20, color: "#38bdf8" },
    { id: "deadly_hits", name: "Ostre Kły", desc: "Moby +28% obrażeń", mobDmg: 0.28, iiq: 35, iir: 25, color: "#f87171" },
    { id: "extra_rares", name: "Czempioni Nemesis", desc: "+2 Rzadkich Czempionów", extraRares: 2, iiq: 40, iir: 45, color: "#facc15" },
    { id: "iron_horde", name: "Żelazna Skóra", desc: "Moby +30% HP", mobHp: 0.30, iiq: 30, iir: 30, color: "#94a3b8" },
    { id: "burning_ground", name: "Piekielny Żar", desc: "Moby podpalają przy trafieniu", burnHits: true, iiq: 30, iir: 35, color: "#fb923c" },
    { id: "twinned_boss", name: "Podwójna Korona", desc: "Boss przyzywa elitarną straż", bossGuard: true, iiq: 50, iir: 60, color: "#e879f9" }
  ];

  // Active Skills available for the Runic Link Engine
  const LINK_SKILLS = {
    fireball: {
      id: "fireball", name: "Kula Ognia", icon: "img/icons/spells/fireball.png",
      element: "fire", manaCost: 4, baseScale: 1.35, color: "#fb923c", anim: "cast_fire",
      desc: "Wystrzeliwuje ognistą kulę wybuchającą w AoE i podpalającą wrogów."
    },
    spark: {
      id: "spark", name: "Błyskawica", icon: "img/icons/spells/spark.png",
      element: "lightning", manaCost: 4, baseScale: 1.15, color: "#fde047", anim: "cast_lightning",
      desc: "Błyskawiczny wyładowany łuk — idealny pod Łańcuch i Krytyki."
    },
    splash: {
      id: "splash", name: "Fala Mrozu", icon: "img/icons/spells/splash.png",
      element: "cold", manaCost: 5, baseScale: 1.2, color: "#38bdf8", anim: "cast_frost",
      desc: "Lodowa fala spowalniająca (Chill) hordę i przygotowująca Pęknięcie (Shatter)."
    },
    blood_magic: {
      id: "blood_magic", name: "Krwawy Promień", icon: "img/icons/spells/blood_magic.png",
      element: "blood", manaCost: 3, baseScale: 1.55, color: "#f43f5e", anim: "cast_blood",
      desc: "Przebijający promień krwi wysysający życie i nakładający Jad."
    },
    arcane_nova: {
      id: "arcane_nova", name: "Osobliwość Tajemna", icon: "img/icons/spells/meditation.png",
      element: "arcane", manaCost: 6, baseScale: 1.45, color: "#a78bfa", anim: "cast_arcane",
      desc: "Wybuch eteryczny wokół celu przyciągający i rozrywający paczkę."
    },
    heal: {
      id: "heal", name: "Odnowa Życia", icon: "img/icons/spells/heal.png",
      element: "utility", manaCost: 6, baseScale: 0.14, color: "#4ade80", anim: "cast_barrier",
      desc: "Leczy bohatera i tworzy magiczną barierę pochłaniającą obrażenia."
    }
  };

  // PoE-style Gems using all 6 gem prototype icons
  const GEMS = {
    // TRIGGER GEMS
    trig_every3: {
      id: "trig_every3", slot: "trigger", name: "Rytm Stali",
      icon: "img/icons/gems/prototype/trigger.png", color: "#fbbf24",
      desc: (t) => `Odpala skill co ${Math.max(2, 4 - t)} ataki bronią (+${(t - 1) * 14}% DMG).`
    },
    trig_coc: {
      id: "trig_coc", slot: "trigger", name: "Cast on Crit (CoC)",
      icon: "img/icons/gems/prototype/trigger.png", color: "#f472b6",
      desc: (t) => `Odpala przy Krytyku! (CD ${(0.48 - t * 0.08).toFixed(2)}s, +${10 + t * 12}% DMG).`
    },
    trig_cwdt: {
      id: "trig_cwdt", slot: "trigger", name: "Odwet Bólu (CWDT)",
      icon: "img/icons/gems/prototype/trigger.png", color: "#ef4444",
      desc: (t) => `Odpala przy otrzymaniu ciosu lub Gardzie (CD ${(0.95 - t * 0.15).toFixed(2)}s).`
    },
    trig_onkill: {
      id: "trig_onkill", slot: "trigger", name: "Żniwo Hordy",
      icon: "img/icons/gems/prototype/trigger.png", color: "#a78bfa",
      desc: (t) => `Odpala co ${Math.max(2, 5 - t)} zabitych mobów (+${t * 15}% AoE).`
    },
    trig_guard: {
      id: "trig_guard", slot: "trigger", name: "Impuls Gardy",
      icon: "img/icons/gems/prototype/trigger.png", color: "#38bdf8",
      desc: (t) => `Zawsze odpala przy Gardzie [SPACJA] + auto co ${(4.2 - t * 0.5).toFixed(1)}s.`
    },

    // DELIVERY GEMS
    del_multishot: {
      id: "del_multishot", slot: "delivery", name: "Rozszczepienie",
      icon: "img/icons/gems/prototype/delivery.png", color: "#38bdf8",
      desc: (t) => `+${1 + t} dodatkowych pocisków w wachlarzu!`
    },
    del_chain: {
      id: "del_chain", slot: "delivery", name: "Łańcuch Błyskawic",
      icon: "img/icons/gems/prototype/delivery.png", color: "#fde047",
      desc: (t) => `Przeskakuje na +${1 + t * 2} pobliskich wrogów!`
    },
    del_nova: {
      id: "del_nova", slot: "delivery", name: "Nowa Pierścieniowa",
      icon: "img/icons/gems/prototype/delivery.png", color: "#c084fc",
      desc: (t) => `Wybuch 360° wokół bohatera i celu (promień ${145 + t * 28}px).`
    },
    del_pierce: {
      id: "del_pierce", slot: "delivery", name: "Przebicie Hordy",
      icon: "img/icons/gems/prototype/delivery.png", color: "#fb923c",
      desc: (t) => `Pocisk tnie przez całą linię mobów (+${12 + t * 12}% DMG).`
    },

    // PAYOFF / INFUSION / ECONOMY / UTILITY GEMS
    pay_prolif: {
      id: "pay_prolif", slot: "payoff", name: "Proliferacja Żaru",
      icon: "img/icons/gems/prototype/infusion.png", color: "#fb923c",
      desc: (t) => `Podpala cele; płonący trup rozlewa ogień w promieniu ${125 + t * 25}px!`
    },
    pay_shatter: {
      id: "pay_shatter", slot: "payoff", name: "Kryształowe Pęknięcie",
      icon: "img/icons/gems/prototype/payoff.png", color: "#67e8f9",
      desc: (t) => `Chłodzi cele; zamrożony trup wybucha za ${18 + t * 6}% Max HP w AoE!`
    },
    pay_venom: {
      id: "pay_venom", slot: "payoff", name: "Toksyczna Chmura",
      icon: "img/icons/gems/prototype/infusion.png", color: "#4ade80",
      desc: (t) => `Nakłada Jad; zatruty trup zostawia trującą strefę na ${(2.5 + t * 0.7).toFixed(1)}s!`
    },
    pay_leech: {
      id: "pay_leech", slot: "payoff", name: "Krwawe Wyssanie",
      icon: "img/icons/gems/prototype/utility.png", color: "#f43f5e",
      desc: (t) => `Wysysa ${4 + t * 3}% obrażeń jako HP (nadwyżka tworzy Barierę).`
    },
    pay_greed: {
      id: "pay_greed", slot: "payoff", name: "Złota Chciwość",
      icon: "img/icons/gems/prototype/economy.png", color: "#facc15",
      desc: (t) => `+${25 + t * 20}% Yangów i +${15 + t * 10}% szansy na łup z zabitych!`
    },
    pay_barrier: {
      id: "pay_barrier", slot: "payoff", name: "Runiczna Egida",
      icon: "img/icons/gems/prototype/utility.png", color: "#60a5fa",
      desc: (t) => `Każde odpalenie daje barierę ${5 + t * 3}% Max HP!`
    }
  };

  const DEFAULT_LINKS = [
    { skillId: "fireball", triggerId: "trig_every3", deliveryId: "del_multishot", payoffId: "pay_prolif", enabled: true },
    { skillId: "spark", triggerId: "trig_onkill", deliveryId: "del_chain", payoffId: "pay_shatter", enabled: true },
    { skillId: "splash", triggerId: "trig_cwdt", deliveryId: "del_nova", payoffId: "pay_barrier", enabled: true }
  ];

  const STARTER_OWNED_GEMS = {
    trig_every3: 1,
    trig_onkill: 1,
    trig_cwdt: 1,
    del_multishot: 1,
    del_chain: 1,
    del_nova: 1,
    pay_prolif: 1,
    pay_shatter: 1,
    pay_barrier: 1
  };

  const RARITY_COLORS = {
    Common: "#cbd5e1",
    Rare: "#60a5fa",
    Epic: "#c084fc",
    Legendary: "#f59e0b",
    Unique: "#fb7185",
    Gem: "#2dd4bf",
    Gold: "#facc15"
  };

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function pickRandom(arr, rng) {
    return arr[Math.floor(rng() * arr.length)];
  }

  // =========================================================================
  // PURE SIMULATION ENGINE (works headless in Node tests and live in Browser)
  // =========================================================================
  class PoeHordeEngine {
    constructor(bridge, options = {}) {
      this.bridge = bridge || null;
      this.rng = options.rng || Math.random;
      this.listeners = {};

      // Persistent meta/build state
      this.tier = 1;
      this.highestTier = 1;
      this.totalKills = 0;
      this.bestDps = 0;
      this.lootFilter = "common"; // "off" | "common" | "rare"
      this.ownedGems = { ...STARTER_OWNED_GEMS };
      this.links = DEFAULT_LINKS.map((l) => ({ ...l, cd: 0, lastProcAt: -99 }));

      // Current Map & Wave state
      this.state = "running"; // "running" | "paused" | "altar" | "portal_pause" | "map_complete" | "map_failed"
      this.speed = 1; // 1 | 1.5 | 2
      this.portals = 3;
      this.mapMods = [];
      this.corrupted = false;
      this.mapProgress = 0; // 0..100
      this.targetKillsForBoss = 38;
      this.mapKills = 0;
      this.bossSpawned = false;
      this.bossDefeated = false;
      this.altarsTriggered = { first: false, second: false };
      this.activeAltar = null;
      this.altarBonuses = { iiq: 0, iir: 0, mobDmg: 0, mobSpeed: 0, packMul: 0 };

      // Breach state
      this.breach = null; // { timeLeft, duration, x, y, kills, spawnTimer }

      // Arena entities
      this.time = 0;
      this.cameraX = 0;
      this.shakeTimer = 0;
      this.shakeMag = 0;
      this.hitstopTimer = 0;
      this.waveTimer = 0.5;
      this.rareSpawnsRemaining = 2;
      this.raresSpawned = 0;

      // Hero state
      this.hero = {
        x: 205,
        y: 388,
        targetY: 388,
        facing: 1,
        hp: 100,
        maxHp: 100,
        mana: 10,
        maxMana: 10,
        barrier: 0,
        atkCd: 0,
        attackCount: 0,
        killCounter: 0,
        anim: "idle",
        animTimer: 0,
        animDuration: 0.45,
        guardCd: 0,
        guardMaxCd: 3.8,
        guardActive: 0,
        counterBuff: 0,
        quicksilverCharges: 100,
        quicksilverActive: 0,
        lifeFlaskCharges: 100,
        berserkTimer: 0,
        stoneSkinTimer: 0,
        hourglassTimer: 0,
        reflectTimer: 0,
        invulnTimer: 0,
        burnTimer: 0,
        burnDps: 0,
        poisonTimer: 0,
        poisonDps: 0,
        focusEnemyId: null
      };

      this.nextId = 1;
      this.enemies = [];
      this.corpses = [];
      this.projectiles = [];
      this.particles = [];
      this.lightningBolts = [];
      this.hazardZones = [];
      this.poisonClouds = [];
      this.floatingTexts = [];
      this.lootDrops = [];
      this.damageWindow = []; // { t, dmg } for live DPS meter

      this.loadPersisted();
      this.syncHeroFromBridge(true);
    }

    on(event, fn) {
      if (!this.listeners[event]) this.listeners[event] = [];
      this.listeners[event].push(fn);
    }

    emit(event, payload) {
      const list = this.listeners[event];
      if (!list) return;
      for (const fn of list) {
        try { fn(payload); } catch (_) { /* keep loop alive */ }
      }
    }

    getBiome(tier = this.tier) {
      return BIOMES[(Math.max(1, tier) - 1) % BIOMES.length];
    }

    getMapTotals() {
      let packMul = 1 + (this.altarBonuses.packMul || 0);
      let iiq = (this.altarBonuses.iiq || 0);
      let iir = (this.altarBonuses.iir || 0);
      let mobHp = 1;
      let mobDmg = 1 + (this.altarBonuses.mobDmg || 0);
      let mobSpeed = 1 + (this.altarBonuses.mobSpeed || 0);
      let extraRares = 0;
      let burnHits = false;
      let bossGuard = false;
      for (const mod of this.mapMods) {
        packMul += mod.packMul || 0;
        iiq += mod.iiq || 0;
        iir += mod.iir || 0;
        mobHp += mod.mobHp || 0;
        mobDmg += mod.mobDmg || 0;
        mobSpeed += mod.mobSpeed || 0;
        extraRares += mod.extraRares || 0;
        if (mod.burnHits) burnHits = true;
        if (mod.bossGuard) bossGuard = true;
      }
      return { packMul, iiq, iir, mobHp, mobDmg, mobSpeed, extraRares, burnHits, bossGuard };
    }

    getHeroStats() {
      const b = this.bridge;
      const gracz = b?.gracz || { atak: 12, magia: 8, hp: 120, mana: 8 };
      const aff = b?.equipmentAffixes ? b.equipmentAffixes() : {};
      const astro = b?.astrologyTree;
      const rank = (id) => (astro && typeof astro.rank === "function" ? astro.rank(id) : 0);
      const weapon = b?.wearingarray?.[0]?.hasitem ? b.wearingarray[0].item : null;
      const shield = b?.wearingarray?.[1]?.hasitem ? b.wearingarray[1].item : null;
      const ring = b?.wearingarray?.[4]?.hasitem ? b.wearingarray[4].item : null;

      const isStaff = weapon?.subtype === "staff";
      const maxHp = Math.max(80, b?.liczmaxhp ? b.liczmaxhp() : (gracz.maxhp || gracz.hp || 120));
      const maxMana = Math.max(10, Math.round((gracz.magia || 6) + 6 + rank("arcaneMana")));

      const baseAtk = Math.max(6, Number(gracz.atak) || 10);
      const baseMag = Math.max(6, Number(gracz.magia) || 8);

      const ironDmgMul = 1 + rank("ironCore") * 0.014;
      const arcaneDmgMul = 1 + rank("arcaneCore") * 0.015;
      const critChance = clamp(
        0.10 + (aff.critChance || 0) / 100 + rank("shadowCore") * 0.008 +
        (this.hero.counterBuff > 0 ? 0.20 : 0) + (this.hero.berserkTimer > 0 ? 0.15 : 0),
        0.05, 0.85
      );
      const critMult = 1.65 + (aff.critDamageBonus || 0) + rank("shadowCrit") * 0.02;
      const armorPierce = clamp((aff.armorPierce || 0) + rank("ironPierce") * 0.012, 0, 0.75);
      const dmgReduction = clamp((aff.dmgReduction || 0) + rank("bastionCore") * 0.01, 0, 0.65);
      const flatReduction = aff.flatReduction || 0;
      const lifesteal = (aff.lifesteal || 0) + (weapon?.enchant?.id === "vampiric" ? 0.08 : 0);
      const shieldBlock = shield?.block || 0.15;

      let aps = isStaff ? 1.25 : 1.48;
      if (this.hero.quicksilverActive > 0) aps *= 1.5;
      if (this.hero.berserkTimer > 0) aps *= 1.35;
      aps *= 1 + Math.min(0.45, rank("ironCore") * 0.008);

      let dmgMult = 1;
      if (this.hero.counterBuff > 0) dmgMult *= 1.35;
      if (this.hero.berserkTimer > 0) dmgMult *= 1.30;

      const goldMul = 1 + (aff.goldBonus || 0) + rank("wealthCore") * 0.012;
      const burnMul = 1 + rank("flameCore") * 0.02 + (ring?.staffEnchantPowerPercent || 0) * 0.005;
      const poisonMul = 1 + rank("venomCore") * 0.02;
      const frostBonus = 1 + (rank("frostPhysical") + rank("frostMagic")) * 0.008;

      return {
        isStaff,
        weapon,
        shield,
        ring,
        maxHp,
        maxMana,
        attackDmg: Math.round(baseAtk * ironDmgMul * dmgMult * 1.45),
        spellPower: Math.round((baseMag * 1.65 + baseAtk * 0.45) * arcaneDmgMul * dmgMult),
        aps,
        critChance,
        critMult,
        armorPierce,
        dmgReduction,
        flatReduction,
        lifesteal,
        shieldBlock,
        goldMul,
        burnMul,
        poisonMul,
        frostBonus,
        manaRegen: 2.6 + baseMag * 0.12 + rank("arcaneCost") * 0.14,
        manaCostMult: Math.max(0.45, 1 - rank("arcaneCost") * 0.012),
        alchemyBarPct: 0.08 + rank("alchemyCore") * 0.006 + (rank("alchemyMastery") ? 0.15 : 0),
        bastionBarPct: 0.06 + rank("bastionBarrier") * 0.005,
        weaponEnchant: weapon?.enchant?.id || weapon?.staffEnchant?.id || null,
        hasFrostMastery: rank("frostMastery") > 0,
        hasFlameMastery: rank("flameMastery") > 0,
        hasVenomMastery: rank("venomMastery") > 0,
        hasAlchemyMastery: rank("alchemyMastery") > 0,
        affixes: aff
      };
    }

    syncHeroFromBridge(resetVitals = false) {
      const stats = this.getHeroStats();
      this.hero.maxHp = stats.maxHp;
      this.hero.maxMana = stats.maxMana;
      if (resetVitals) {
        const cur = this.bridge?.gracz?.hp;
        this.hero.hp = clamp(cur > 0 ? cur : stats.maxHp, 1, stats.maxHp);
        this.hero.mana = stats.maxMana;
      } else {
        this.hero.hp = clamp(this.hero.hp, 0, stats.maxHp);
        this.hero.mana = clamp(this.hero.mana, 0, stats.maxMana);
      }
      this.pushVitalsToBridge();
    }

    pushVitalsToBridge() {
      const b = this.bridge;
      if (!b || !b.gracz) return;
      b.gracz.hp = Math.max(0, Math.round(this.hero.hp));
      b.gracz.mana = Math.max(0, Math.round(this.hero.mana));
      if (typeof b.updatenumbers === "function") b.updatenumbers();
      if (typeof b.updateManaDisplay === "function") b.updateManaDisplay();
    }

    startMap(tier = this.tier, keepMods = true) {
      this.tier = Math.max(1, tier);
      if (this.bridge) {
        this.bridge.stage = [Math.floor((this.tier - 1) / 5) + 1, ((this.tier - 1) % 5) + 1];
        if (typeof this.bridge.updatestage === "function") this.bridge.updatestage();
      }
      if (!keepMods) {
        this.mapMods = [];
        this.corrupted = false;
      }
      const totals = this.getMapTotals();
      this.state = "running";
      this.portals = 3;
      this.mapProgress = 0;
      this.mapKills = 0;
      this.targetKillsForBoss = Math.round((34 + this.tier * 4) * Math.min(1.85, totals.packMul));
      this.bossSpawned = false;
      this.bossDefeated = false;
      this.altarsTriggered = { first: false, second: false };
      this.activeAltar = null;
      this.altarBonuses = { iiq: 0, iir: 0, mobDmg: 0, mobSpeed: 0, packMul: 0 };
      this.breach = null;
      this.enemies = [];
      this.corpses = [];
      this.projectiles = [];
      this.particles = [];
      this.lightningBolts = [];
      this.hazardZones = [];
      this.poisonClouds = [];
      this.floatingTexts = [];
      this.lootDrops = [];
      this.rareSpawnsRemaining = 2 + totals.extraRares;
      this.raresSpawned = 0;
      this.waveTimer = 0.35;

      const stats = this.getHeroStats();
      this.hero.maxHp = stats.maxHp;
      this.hero.hp = stats.maxHp;
      this.hero.maxMana = stats.maxMana;
      this.hero.mana = stats.maxMana;
      this.hero.barrier = Math.round(stats.maxHp * 0.08);
      this.hero.guardCd = 0;
      this.hero.guardActive = 0;
      this.hero.burnTimer = 0;
      this.hero.poisonTimer = 0;
      this.hero.invulnTimer = 0.6;
      this.hero.focusEnemyId = null;
      this.pushVitalsToBridge();
      this.savePersisted();
      this.emit("map_started", { tier: this.tier, biome: this.getBiome() });
    }

    // PoE "Alch & Go" Map Rolling
    alchMap() {
      const cost = 25 + this.tier * 18;
      if (this.bridge?.gold && this.bridge.gold.amount < cost) {
        return { ok: false, reason: `Potrzeba ${cost} Yangów!` };
      }
      if (this.corrupted) {
        return { ok: false, reason: "Mapa jest już Skazona (Vaal)!" };
      }
      if (this.bridge?.gold) {
        this.bridge.gold.amount -= cost;
        this.bridge.updatenumbers?.();
      }
      const pool = [...MAP_MOD_POOL];
      const count = 2 + (this.rng() < 0.45 ? 1 : 0);
      const chosen = [];
      for (let i = 0; i < count && pool.length > 0; i++) {
        const idx = Math.floor(this.rng() * pool.length);
        chosen.push({ ...pool.splice(idx, 1)[0] });
      }
      this.mapMods = chosen;
      this.playSound("coins");
      this.savePersisted();
      this.emit("mods_changed", this.mapMods);
      return { ok: true, mods: this.mapMods, cost };
    }

    // PoE Vaal Orb Corruption (High Risk / Mega Pack + Loot!)
    vaalMap() {
      const cost = 60 + this.tier * 32;
      if (this.corrupted) return { ok: false, reason: "Mapa jest już Skazona!" };
      if (this.bridge?.gold && this.bridge.gold.amount < cost) {
        return { ok: false, reason: `Potrzeba ${cost} Yangów!` };
      }
      if (this.bridge?.gold) {
        this.bridge.gold.amount -= cost;
        this.bridge.updatenumbers?.();
      }
      this.corrupted = true;
      const existing = new Set(this.mapMods.map((m) => m.id));
      const pool = MAP_MOD_POOL.filter((m) => !existing.has(m.id));
      const addCount = Math.min(pool.length, Math.max(2, 5 - this.mapMods.length));
      for (let i = 0; i < addCount; i++) {
        const idx = Math.floor(this.rng() * pool.length);
        this.mapMods.push({ ...pool.splice(idx, 1)[0] });
      }
      this.mapMods.push({
        id: "vaal_corrupted",
        name: "🩸 SKAŻENIE VAAL",
        desc: "+45% paczek, +85% IIQ/IIR, gwarantowany Gem!",
        packMul: 0.45,
        iiq: 85,
        iir: 85,
        mobDmg: 0.18,
        color: "#f43f5e"
      });
      this.playSound("electric");
      this.savePersisted();
      this.emit("mods_changed", this.mapMods);
      return { ok: true, mods: this.mapMods, cost };
    }

    // Main simulation tick (dt in seconds, clamped for stability)
    step(rawDt) {
      if (this.state === "paused" || this.state === "portal_pause" || this.state === "map_complete" || this.state === "map_failed") {
        return;
      }
      const timeScale = this.state === "altar" ? 0.16 : this.speed;
      let dt = clamp(rawDt, 0.001, 0.06) * timeScale;
      this.time += dt;

      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
        dt *= 0.18;
      }
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);
      }

      // Sync max stats in case player swapped gear/allocated astrology live!
      const stats = this.getHeroStats();
      this.hero.maxHp = stats.maxHp;
      this.hero.maxMana = stats.maxMana;
      this.hero.hp = clamp(this.hero.hp, 0, stats.maxHp);
      this.hero.mana = clamp(this.hero.mana + stats.manaRegen * dt, 0, stats.maxMana);

      // Timers
      this.hero.guardCd = Math.max(0, this.hero.guardCd - dt);
      this.hero.guardActive = Math.max(0, this.hero.guardActive - dt);
      this.hero.counterBuff = Math.max(0, this.hero.counterBuff - dt);
      this.hero.quicksilverActive = Math.max(0, this.hero.quicksilverActive - dt);
      this.hero.berserkTimer = Math.max(0, this.hero.berserkTimer - dt);
      this.hero.stoneSkinTimer = Math.max(0, this.hero.stoneSkinTimer - dt);
      this.hero.hourglassTimer = Math.max(0, this.hero.hourglassTimer - dt);
      this.hero.reflectTimer = Math.max(0, this.hero.reflectTimer - dt);
      this.hero.invulnTimer = Math.max(0, this.hero.invulnTimer - dt);
      this.hero.animTimer += dt;
      if (this.hero.animTimer >= this.hero.animDuration && this.hero.anim !== "walk" && this.hero.anim !== "idle") {
        this.hero.anim = this.enemies.length === 0 ? "walk" : "idle";
        this.hero.animTimer = 0;
      }

      // Hero DoTs (Burn / Poison)
      if (this.hero.burnTimer > 0) {
        this.hero.burnTimer -= dt;
        this.damageHero(this.hero.burnDps * dt, "fire", false, true);
      }
      if (this.hero.poisonTimer > 0) {
        this.hero.poisonTimer -= dt;
        this.damageHero(this.hero.poisonDps * dt, "poison", false, true);
      }

      // Link cooldowns
      for (const link of this.links) {
        if (link.cd > 0) link.cd = Math.max(0, link.cd - dt);
        if (link.enabled && link.triggerId === "trig_guard") {
          link._autoTimer = (link._autoTimer || 0) + dt;
          const tier = this.ownedGems[link.triggerId] || 1;
          const interval = 4.2 - tier * 0.5;
          if (link._autoTimer >= interval && this.enemies.length > 0) {
            link._autoTimer = 0;
            this.tryTriggerLink(link, stats, null);
          }
        }
      }

      // Camera march when lane is clear
      const aliveCount = this.enemies.length;
      if (aliveCount === 0 && !this.bossDefeated) {
        this.cameraX += 115 * dt;
        if (this.hero.anim === "idle") this.hero.anim = "walk";
      } else {
        this.cameraX += 14 * dt;
      }

      // Spawner logic (Packs, Breach, Altars, Boss)
      this.updateSpawner(dt);

      // Breach update
      if (this.breach) {
        this.updateBreach(dt);
      }

      // Hero AI movement & auto-attack
      this.updateHeroCombat(dt, stats);

      // Enemies AI, movement, DoTs, attacks, auras
      this.updateEnemies(dt, stats);

      // Projectiles, Hazard Zones, Poison Clouds, Loot, Particles
      this.updateProjectiles(dt, stats);
      this.updateHazardZones(dt, stats);
      this.updatePoisonClouds(dt, stats);
      this.updateLootDrops(dt);
      this.updateParticles(dt);

      // Prune DPS rolling window (last 4 seconds)
      const cutoff = this.time - 4;
      while (this.damageWindow.length > 0 && this.damageWindow[0].t < cutoff) {
        this.damageWindow.shift();
      }
      const curDps = this.getCurrentDps();
      if (curDps > this.bestDps) this.bestDps = curDps;

      // Sync lightweight HUD vitals periodically
      this._syncAccum = (this._syncAccum || 0) + rawDt;
      if (this._syncAccum >= 0.14) {
        this._syncAccum = 0;
        this.pushVitalsToBridge();
      }
    }

    getCurrentDps() {
      if (this.damageWindow.length === 0) return 0;
      const sum = this.damageWindow.reduce((acc, e) => acc + e.dmg, 0);
      const span = Math.max(1, Math.min(4, this.time - this.damageWindow[0].t + 0.25));
      return Math.round(sum / span);
    }

    setHeroAnim(anim, duration = 0.36) {
      this.hero.anim = anim;
      this.hero.animTimer = 0;
      this.hero.animDuration = duration;
    }

    updateSpawner(dt) {
      if (this.bossDefeated) return;

      // Check mid-map Altar / Breach encounters at 42% and 78%
      if (!this.breach && !this.bossSpawned && this.state === "running") {
        if (!this.altarsTriggered.first && this.mapProgress >= 42) {
          this.altarsTriggered.first = true;
          this.openMidMapAltar(1);
          return;
        }
        if (!this.altarsTriggered.second && this.mapProgress >= 78) {
          this.altarsTriggered.second = true;
          this.openMidMapAltar(2);
          return;
        }
      }

      // Boss spawn at 100% when arena settles
      if (this.mapProgress >= 100 && !this.bossSpawned && !this.breach) {
        if (this.enemies.length <= 6) {
          this.spawnMapBoss();
        }
        return;
      }

      if (this.bossSpawned || this.breach) return;

      this.waveTimer -= dt;
      if (this.waveTimer <= 0 && this.enemies.length < 28) {
        this.spawnPack();
        this.waveTimer = this.enemies.length > 14 ? 4.2 : 2.6;
      }
    }

    scaleEnemyStats(arch, rarity) {
      const totals = this.getMapTotals();
      const tierScaleHp = Math.pow(1.30, this.tier - 1);
      const tierScaleDmg = Math.pow(1.20, this.tier - 1);

      let hp = (32 + (this.tier - 1) * 14) * tierScaleHp * arch.hpMul * totals.mobHp;
      let dmg = (4.2 + (this.tier - 1) * 2.5) * tierScaleDmg * arch.dmgMul * totals.mobDmg;
      let speed = arch.speed * totals.mobSpeed;
      let armor = arch.armor;
      let size = arch.size;
      let xp = Math.round(arch.xp * (1 + (this.tier - 1) * 0.22));
      let es = 0;
      const mods = [];

      if (rarity === "magic") {
        hp *= 1.55;
        dmg *= 1.18;
        size = Math.round(size * 1.08);
        xp = Math.round(xp * 2.2);
        const mod = pickRandom(Object.values(PACK_MODS), this.rng);
        mods.push(mod);
        if (mod.speedMul) speed *= mod.speedMul;
        if (mod.dmgMul) dmg *= mod.dmgMul;
        if (mod.armorAdd) armor = Math.min(0.6, armor + mod.armorAdd);
      } else if (rarity === "rare") {
        hp *= 3.4;
        dmg *= 1.42;
        size = Math.round(size * 1.24);
        xp = Math.round(xp * 5.2);
        const pool = Object.values(RARE_MODS);
        const count = this.tier >= 3 ? 3 : 2;
        const picked = new Set();
        while (mods.length < count && picked.size < pool.length) {
          const m = pickRandom(pool, this.rng);
          if (!picked.has(m.id)) {
            picked.add(m.id);
            mods.push(m);
          }
        }
        if (mods.some((m) => m.id === "energy_shield")) {
          es = Math.round(hp * 0.45);
        }
      } else if (rarity === "boss") {
        hp = (320 + this.tier * 145) * Math.pow(1.36, this.tier - 1) * totals.mobHp;
        dmg = (16 + this.tier * 5.2) * Math.pow(1.22, this.tier - 1) * totals.mobDmg;
        speed = 54 * totals.mobSpeed;
        armor = 0.16;
        size = 210;
        xp = Math.round(180 * (1 + (this.tier - 1) * 0.35));
      }

      return {
        hp: Math.round(hp),
        maxHp: Math.round(hp),
        es,
        maxEs: es,
        dmg: Math.round(dmg),
        speed,
        armor,
        size,
        xp,
        mods
      };
    }

    spawnEnemy(archKey, rarity = "normal", x = null, y = null, extra = {}) {
      const arch = ENEMY_ARCHETYPES[archKey] || ENEMY_ARCHETYPES.crypt_guard;
      const s = this.scaleEnemyStats(arch, rarity);
      const spawnX = x !== null ? x : CANVAS_W + 45 + this.rng() * 170;
      const spawnY = y !== null ? clamp(y, FLOOR_MIN_Y, FLOOR_MAX_Y) : (FLOOR_MIN_Y + this.rng() * (FLOOR_MAX_Y - FLOOR_MIN_Y));
      const enemy = {
        id: this.nextId++,
        key: arch.key,
        name: extra.name || arch.name,
        role: arch.role,
        rarity,
        x: spawnX,
        y: spawnY,
        vx: 0,
        facing: spawnX < this.hero.x ? 1 : -1,
        hp: s.hp,
        maxHp: s.maxHp,
        es: s.es,
        maxEs: s.maxEs,
        esRegenDelay: 0,
        dmg: s.dmg,
        speed: s.speed,
        range: extra.range || arch.range,
        atkCd: extra.atkCd || arch.atkCd,
        atkTimer: 0.4 + this.rng() * 0.7,
        armor: s.armor,
        size: extra.size || s.size,
        xp: s.xp,
        mods: s.mods,
        projColor: arch.projColor || null,
        projSpeed: arch.projSpeed || 300,
        statusOnHit: arch.statusOnHit || (s.mods.find((m) => m.statusOnHit)?.statusOnHit) || null,
        allyHasteAura: Boolean(arch.allyHasteAura || s.mods.some((m) => m.id === "haste_aura")),
        hasTelegraph: Boolean(arch.hasTelegraph || rarity === "boss"),
        telegraphTimer: rarity === "boss" ? 3.5 : 4.2,
        summonTimer: 4.5,
        anim: "idle",
        animTimer: this.rng() * 0.8,
        hitFlash: 0,
        // Statuses
        burnTimer: 0,
        burnDps: 0,
        poisonStacks: 0,
        poisonTimer: 0,
        poisonDpsPerStack: 0,
        chillTimer: 0,
        stunTimer: 0,
        exposedTimer: 0,
        bossData: extra.bossData || null,
        phase2Triggered: false
      };
      this.enemies.push(enemy);
      return enemy;
    }

    spawnPack(fromBothSides = false) {
      const biome = this.getBiome();
      const totals = this.getMapTotals();
      const baseCount = Math.round((7 + Math.min(6, this.tier)) * totals.packMul);
      const count = clamp(baseCount + Math.floor(this.rng() * 4), 6, 22);

      const roll = this.rng();
      const shouldSpawnRare = this.rareSpawnsRemaining > 0 && (this.mapProgress > 18 && roll < 0.42);
      const isMagicPack = !shouldSpawnRare && roll < 0.65;

      const leadKey = pickRandom(biome.mobs, this.rng);
      const secondKey = pickRandom(biome.mobs, this.rng);

      for (let i = 0; i < count; i++) {
        const key = i % 3 === 0 ? secondKey : leadKey;
        const sideRight = !fromBothSides || this.rng() < 0.65;
        const x = sideRight ? (CANVAS_W + 30 + (i % 6) * 42 + this.rng() * 35) : (-45 - (i % 4) * 38);
        const y = FLOOR_MIN_Y + ((i + 0.5) / count) * (FLOOR_MAX_Y - FLOOR_MIN_Y) + (this.rng() - 0.5) * 28;
        const rarity = (isMagicPack && i < 5) ? "magic" : "normal";
        this.spawnEnemy(key, rarity, x, y);
      }

      if (shouldSpawnRare) {
        this.rareSpawnsRemaining--;
        this.raresSpawned++;
        const rareKey = pickRandom(biome.mobs, this.rng);
        const rare = this.spawnEnemy(rareKey, "rare", CANVAS_W + 95, 385 + (this.rng() - 0.5) * 90);
        this.addFloatingText(CANVAS_W - 180, 120, `⚡ CZEMPION: ${rare.name.toUpperCase()}`, "#facc15", 20, 2.0);
      }
    }

    spawnMapBoss() {
      this.bossSpawned = true;
      const biome = this.getBiome();
      const totals = this.getMapTotals();
      const bossCfg = biome.boss;
      const boss = this.spawnEnemy(biome.mobs[0], "boss", CANVAS_W + 80, 386, {
        name: bossCfg.name,
        range: 155,
        atkCd: 1.9,
        size: 215,
        bossData: bossCfg
      });
      this.addFloatingText(CANVAS_W / 2, 110, `☠️ BOSS MAPY: ${bossCfg.name.toUpperCase()}`, bossCfg.color, 26, 2.6);
      this.triggerShake(0.4, 8);
      this.playSound("monster");

      // Escort minions (extra if Twinned Boss map mod is active)
      const escortCount = totals.bossGuard ? 6 : 3;
      for (let i = 0; i < escortCount; i++) {
        this.spawnEnemy(bossCfg.summons, totals.bossGuard && i < 2 ? "magic" : "normal",
          CANVAS_W + 120 + i * 35, FLOOR_MIN_Y + 30 + i * 24);
      }
      this.emit("boss_spawned", boss);
    }

    openMidMapAltar(index) {
      this.state = "altar";
      const choices = [
        {
          id: "greed_altar",
          badge: "OŁTARZ CHCIWOŚCI",
          icon: "🩸",
          color: "#f43f5e",
          title: "Krwawa Chciwość",
          risk: "Moby +28% obrażeń i +18% tempa",
          reward: "+75% Ilości Łupu (IIQ) i +55% Rzadkości!",
          apply: () => {
            this.altarBonuses.mobDmg += 0.28;
            this.altarBonuses.mobSpeed += 0.18;
            this.altarBonuses.iiq += 75;
            this.altarBonuses.iir += 55;
            this.addFloatingText(CANVAS_W / 2, 165, "🩸 OŁTARZ CHCIWOŚCI: +75% ŁUPU!", "#fb7185", 22, 2.2);
          }
        },
        {
          id: "breach_rift",
          badge: "WYŁOM (BREACH!)",
          icon: "🌀",
          color: "#a855f7",
          title: "Otwórz Szczelinę Wyłomu",
          risk: "12s szaleńczej fali 35+ mobów z OBU stron!",
          reward: "Gwarantowany Klejnot Linków + Fontanna Łupu!",
          apply: () => {
            this.startBreach();
          }
        },
        {
          id: "shrine_haste",
          badge: "KAPLICZKA",
          icon: "⚡",
          color: "#38bdf8",
          title: "Kapliczka Przyspieszenia",
          risk: "Bezpieczna ścieżka (+20% rozmiaru paczek)",
          reward: "Leczy 35% HP + pełna Flaszka Szybkości!",
          apply: () => {
            this.altarBonuses.packMul += 0.20;
            this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + this.hero.maxHp * 0.35);
            this.hero.quicksilverCharges = 100;
            this.hero.quicksilverActive = 6.5;
            this.addFloatingText(this.hero.x, this.hero.y - 95, "⚡ KAPLICZKA PRZYSPIESZENIA!", "#38bdf8", 20, 2.0);
          }
        }
      ];
      this.activeAltar = { index, choices };
      this.emit("altar_opened", this.activeAltar);
    }

    chooseAltar(choiceId) {
      if (!this.activeAltar) return false;
      const choice = this.activeAltar.choices.find((c) => c.id === choiceId) || this.activeAltar.choices[2];
      this.activeAltar = null;
      this.state = "running";
      choice.apply();
      this.playSound("electric");
      this.emit("altar_closed", choice);
      return true;
    }

    startBreach() {
      this.breach = {
        timeLeft: 12.0,
        duration: 12.0,
        x: CANVAS_W * 0.52,
        y: 386,
        kills: 0,
        spawnTimer: 0.1
      };
      this.addFloatingText(CANVAS_W / 2, 130, "🌀 WYŁOM OTWARTY! PRZETRWAJ 12s!", "#d8b4fe", 26, 2.4);
      this.triggerShake(0.35, 7);
    }

    updateBreach(dt) {
      this.breach.timeLeft -= dt;
      this.breach.spawnTimer -= dt;
      if (this.breach.spawnTimer <= 0 && this.enemies.length < 36) {
        const biome = this.getBiome();
        for (let i = 0; i < 4; i++) {
          const fromLeft = i === 0;
          const x = fromLeft ? -35 - this.rng() * 45 : CANVAS_W + 35 + this.rng() * 65;
          const y = FLOOR_MIN_Y + this.rng() * (FLOOR_MAX_Y - FLOOR_MIN_Y);
          const key = pickRandom(biome.mobs, this.rng);
          const rarity = (this.breach.kills > 8 && i === 1 && this.rng() < 0.25) ? "magic" : "normal";
          this.spawnEnemy(key, rarity, x, y);
        }
        this.breach.spawnTimer = 1.05;
      }
      if (this.breach.timeLeft <= 0) {
        const kills = this.breach.kills;
        const bx = this.breach.x;
        const by = this.breach.y;
        this.breach = null;
        this.addFloatingText(bx, 150, `🌀 WYŁOM ZAMKNIĘTY! (${kills} ZABITYCH!)`, "#2dd4bf", 24, 2.4);
        // Guaranteed Support/Trigger Gem + Gold Fountain + Rare/Epic Item!
        this.spawnGemDrop(bx, by);
        this.spawnGoldDrop(bx - 35, by + 10, Math.round((35 + kills * 5) * (1 + this.tier * 0.3)));
        this.spawnEquipmentDrop(bx + 35, by - 8, true, kills >= 18);
        this.triggerShake(0.3, 6);
        this.playSound("coins");
      }
    }

    // Active Real-Time Tactical Actions
    triggerGuard() {
      if (this.state !== "running" && this.state !== "altar") return false;
      if (this.hero.guardCd > 0) return false;
      const stats = this.getHeroStats();
      this.hero.guardCd = this.hero.guardMaxCd;
      this.hero.guardActive = 0.95;
      this.hero.counterBuff = 3.2;
      this.hero.barrier = Math.min(this.hero.maxHp * 0.65, this.hero.barrier + Math.round(this.hero.maxHp * stats.bastionBarPct));
      this.setHeroAnim("guard", 0.45);
      this.playSound("block");
      this.triggerShake(0.18, 5);

      // Expanding golden shockwave knocks back & stuns nearby mobs!
      this.particles.push({
        kind: "ring", x: this.hero.x + 22, y: this.hero.y - 25,
        radius: 25, maxRadius: 215, color: "#facc15", life: 0.35, maxLife: 0.35
      });

      const shockDmg = Math.round(stats.attackDmg * 0.85);
      for (const e of [...this.enemies]) {
        const d = dist(this.hero.x, this.hero.y, e.x, e.y);
        if (d <= 220) {
          e.vx += (e.x >= this.hero.x ? 1 : -1) * 260;
          if (e.rarity !== "boss") e.stunTimer = Math.max(e.stunTimer, 1.15);
          this.damageEnemy(e, shockDmg, { element: "physical", source: "guard" }, stats);
        }
      }

      // Trigger CWDT & Guard links!
      for (const link of this.links) {
        if (link.enabled && (link.triggerId === "trig_guard" || link.triggerId === "trig_cwdt")) {
          this.tryTriggerLink(link, stats, this.pickPrimaryTarget());
        }
      }
      this.addFloatingText(this.hero.x, this.hero.y - 105, "🛡️ GARDA + KONTRA (+35% DMG)!", "#facc15", 17, 1.4);
      return true;
    }

    useLifeFlask() {
      if (this.hero.lifeFlaskCharges < 50) {
        this.addFloatingText(this.hero.x, this.hero.y - 95, "BRAK ŁADUNKÓW FLASZKI!", "#94a3b8", 14, 1.0);
        return false;
      }
      const stats = this.getHeroStats();
      this.hero.lifeFlaskCharges = Math.max(0, this.hero.lifeFlaskCharges - 50);
      const healAmt = Math.round(this.hero.maxHp * 0.72);
      const overheal = Math.max(0, (this.hero.hp + healAmt) - this.hero.maxHp);
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + healAmt);
      this.hero.barrier = Math.min(
        this.hero.maxHp * 0.65,
        this.hero.barrier + Math.round(this.hero.maxHp * stats.alchemyBarPct + overheal * 0.4)
      );
      if (stats.hasAlchemyMastery) {
        this.hero.burnTimer = 0;
        this.hero.poisonTimer = 0;
      }
      this.setHeroAnim("potion", 0.42);
      this.playSound("potion");
      this.addFloatingText(this.hero.x, this.hero.y - 100, `🧪 +${healAmt} HP!`, "#4ade80", 19, 1.3);
      this.spawnBurst(this.hero.x, this.hero.y - 35, "#4ade80", 14);
      this.pushVitalsToBridge();
      return true;
    }

    useQuicksilverFlask() {
      if (this.hero.quicksilverCharges < 50) return false;
      this.hero.quicksilverCharges = Math.max(0, this.hero.quicksilverCharges - 50);
      this.hero.quicksilverActive = 5.5;
      this.setHeroAnim("dash", 0.35);
      this.playSound("potion");
      this.addFloatingText(this.hero.x, this.hero.y - 100, "⚡ PRZYSPIESZENIE (+50% APS)!", "#38bdf8", 17, 1.4);
      this.spawnBurst(this.hero.x, this.hero.y - 30, "#38bdf8", 14);
      return true;
    }

    useBeltFlask(slotIdx) {
      const belt = this.bridge?.playerPotionBelt;
      if (!belt || !belt[slotIdx]) return false;
      const pot = belt[slotIdx];
      const id = pot.id || pot.effectKey || "";
      const stats = this.getHeroStats();

      if (id === "berserk") {
        this.hero.berserkTimer = 10;
        this.addFloatingText(this.hero.x, this.hero.y - 105, "🔥 BERSERK (+35% APS / +30% DMG)!", "#fb923c", 18, 1.5);
      } else if (id === "ether") {
        this.hero.mana = this.hero.maxMana;
        this.addFloatingText(this.hero.x, this.hero.y - 105, "🔷 PEŁNA MANA!", "#60a5fa", 18, 1.4);
      } else if (id === "panacea") {
        this.hero.burnTimer = 0;
        this.hero.poisonTimer = 0;
        this.hero.invulnTimer = 2.0;
        this.addFloatingText(this.hero.x, this.hero.y - 105, "✨ OCZYSZCZENIE + OCHRONA!", "#67e8f9", 18, 1.4);
      } else if (id === "stoneskin") {
        this.hero.stoneSkinTimer = 6.0;
        this.hero.barrier += Math.round(this.hero.maxHp * 0.45);
        this.addFloatingText(this.hero.x, this.hero.y - 105, "🪨 KAMIENNA SKÓRA (+BARIERA)!", "#cbd5e1", 18, 1.5);
      } else if (id === "liquid_fire") {
        const dmg = Math.round(stats.spellPower * 2.2);
        this.particles.push({ kind: "ring", x: this.hero.x + 200, y: this.hero.y - 20, radius: 30, maxRadius: 340, color: "#f97316", life: 0.45, maxLife: 0.45 });
        for (const e of [...this.enemies]) {
          this.damageEnemy(e, dmg, { element: "fire", applyBurn: true, source: "potion" }, stats);
        }
        this.triggerShake(0.28, 7);
        this.addFloatingText(CANVAS_W / 2, 175, "💣 PŁYNNY OGIEŃ ALCHEMIKA!", "#fb923c", 22, 1.6);
      } else if (id === "hourglass") {
        this.hero.hourglassTimer = 6.0;
        this.addFloatingText(CANVAS_W / 2, 175, "⏳ KLEPSYDRA PUSTKI (SPOWOLNIENIE HORDY)!", "#c084fc", 20, 1.6);
      } else if (id === "mirror") {
        this.hero.reflectTimer = 6.0;
        this.addFloatingText(this.hero.x, this.hero.y - 105, "🪞 LUSTRZANE ODBICIE!", "#e2e8f0", 18, 1.4);
      } else {
        // Generic heal + barrier fallback for other tactical potions
        this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.round(this.hero.maxHp * 0.45));
        this.hero.barrier += Math.round(this.hero.maxHp * 0.25);
        this.addFloatingText(this.hero.x, this.hero.y - 105, `🧪 ${pot.name || "MIKSTURA"}!`, "#4ade80", 17, 1.4);
      }

      belt[slotIdx] = null;
      this.setHeroAnim("potion", 0.35);
      this.playSound("potion");
      this.bridge?.renderAlchemyBeltUI?.();
      this.bridge?.save?.();
      return true;
    }

    handleArenaClick(canvasX, canvasY) {
      // 1. Check loot pickup click first
      for (let i = this.lootDrops.length - 1; i >= 0; i--) {
        const drop = this.lootDrops[i];
        if (Math.abs(canvasX - drop.x) < 42 && Math.abs(canvasY - drop.y) < 42) {
          this.collectLootDrop(drop);
          this.lootDrops.splice(i, 1);
          return { type: "loot", drop };
        }
      }
      // 2. Check enemy focus target click
      let best = null;
      let bestD = 75;
      for (const e of this.enemies) {
        const d = dist(canvasX, canvasY, e.x, e.y - e.size * 0.35);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (best) {
        this.hero.focusEnemyId = best.id;
        this.addFloatingText(best.x, best.y - best.size * 0.85, "🎯 FOKUS!", "#facc15", 15, 0.9);
        return { type: "focus", enemy: best };
      }
      this.hero.focusEnemyId = null;
      return { type: "clear" };
    }

    pickPrimaryTarget() {
      if (this.enemies.length === 0) return null;
      if (this.hero.focusEnemyId) {
        const focused = this.enemies.find((e) => e.id === this.hero.focusEnemyId);
        if (focused) return focused;
        this.hero.focusEnemyId = null;
      }
      // Prefer closest threatening enemy in arena
      let best = null;
      let bestScore = Infinity;
      for (const e of this.enemies) {
        const d = dist(this.hero.x, this.hero.y, e.x, e.y);
        const prio = e.rarity === "rare" ? d * 0.85 : e.rarity === "boss" ? d * 0.8 : d;
        if (prio < bestScore) {
          bestScore = prio;
          best = e;
        }
      }
      return best;
    }

    updateHeroCombat(dt, stats) {
      const target = this.pickPrimaryTarget();
      if (!target) {
        // Drift back to home marching position on left-center of arena
        this.hero.x += (205 - this.hero.x) * Math.min(1, dt * 3.2);
        this.hero.y += (388 - this.hero.y) * Math.min(1, dt * 3.2);
        this.hero.facing = 1;
        return;
      }

      const reach = stats.isStaff ? 660 : 165;
      const dx = target.x - this.hero.x;
      const dy = target.y - this.hero.y;
      const d = Math.hypot(dx, dy);
      this.hero.facing = dx >= 0 ? 1 : -1;

      // Active 2.5D movement: chase backline Archers/Rares or align Y lane!
      const moveSpeed = (this.hero.quicksilverActive > 0 ? 330 : 215);
      if (d > reach * 0.88) {
        const nx = dx / Math.max(1, d);
        const ny = dy / Math.max(1, d);
        this.hero.x = clamp(this.hero.x + nx * moveSpeed * dt, 110, CANVAS_W - 120);
        this.hero.y = clamp(this.hero.y + ny * moveSpeed * 0.72 * dt, FLOOR_MIN_Y + 10, FLOOR_MAX_Y - 10);
        if (this.hero.anim === "idle") this.hero.anim = "walk";
      } else {
        // Subtle Y alignment with engaged melee pack
        const desiredY = clamp(target.y, FLOOR_MIN_Y + 12, FLOOR_MAX_Y - 12);
        this.hero.y += (desiredY - this.hero.y) * Math.min(1, dt * 4.5);
      }

      this.hero.atkCd -= dt;
      if (this.hero.atkCd > 0) return;

      const curDist = dist(this.hero.x, this.hero.y, target.x, target.y);
      if (curDist <= reach) {
        this.performHeroBasicAttack(target, stats);
        this.hero.atkCd = 1 / Math.max(0.5, stats.aps);
      } else {
        this.hero.atkCd = 0.06;
      }
    }

    performHeroBasicAttack(primaryTarget, stats) {
      this.hero.attackCount++;
      const isCharged = this.hero.attackCount % 3 === 0;

      if (stats.isStaff) {
        this.setHeroAnim("cast_arcane", 0.34);
        this.playSound("electric");
        this.spawnHeroProjectile(primaryTarget, {
          speed: 560,
          dmg: Math.round(stats.spellPower * (isCharged ? 1.45 : 0.95)),
          color: isCharged ? "#fde047" : "#a78bfa",
          radius: isCharged ? 13 : 9,
          element: stats.weaponEnchant === "frostflame" ? "cold" : stats.weaponEnchant === "stormlord" ? "lightning" : "arcane",
          applyBurn: stats.weaponEnchant === "frostflame",
          applyChill: stats.weaponEnchant === "frostflame",
          chainLeft: stats.weaponEnchant === "stormlord" ? 3 : 0,
          aoeRadius: isCharged ? 85 : 35,
          isBasic: true
        });
      } else {
        // Juicy 2.5D Cleave Sword Arc hitting up to 6 enemies in front!
        this.setHeroAnim(isCharged ? "thrust" : "slash", 0.32);
        this.playSound("sword");
        const cleaveRange = isCharged ? 195 : 168;
        const slashColor =
          stats.weaponEnchant === "emberbrand" ? "#fb923c" :
          stats.weaponEnchant === "frostbite" ? "#67e8f9" :
          stats.weaponEnchant === "venom" ? "#4ade80" :
          isCharged ? "#fde047" : "#f8fafc";

        this.particles.push({
          kind: "slash",
          x: this.hero.x + this.hero.facing * 52,
          y: this.hero.y - 38,
          facing: this.hero.facing,
          radius: isCharged ? 88 : 72,
          color: slashColor,
          life: 0.22,
          maxLife: 0.22
        });

        let hitAnyCrit = false;
        let hitCount = 0;
        for (const e of [...this.enemies]) {
          const dx = (e.x - this.hero.x) * this.hero.facing;
          const dy = Math.abs(e.y - this.hero.y);
          if (dx >= -35 && dx <= cleaveRange && dy <= 95 && hitCount < 7) {
            hitCount++;
            const mult = isCharged ? 1.55 : 1.0;
            const res = this.damageEnemy(e, Math.round(stats.attackDmg * mult), {
              element: stats.weaponEnchant === "emberbrand" ? "fire" : stats.weaponEnchant === "frostbite" ? "cold" : "physical",
              applyBurn: stats.weaponEnchant === "emberbrand" && isCharged,
              applyChill: stats.weaponEnchant === "frostbite",
              applyPoison: stats.weaponEnchant === "venom",
              source: "basic"
            }, stats);
            e.vx += this.hero.facing * (isCharged ? 120 : 65);
            if (res.crit) hitAnyCrit = true;
          }
        }
        if (hitAnyCrit) {
          this.fireTriggerType("trig_coc", stats, primaryTarget);
        }
      }

      // Check "Every N Hits" Trigger Links
      for (const link of this.links) {
        if (!link.enabled || link.triggerId !== "trig_every3") continue;
        const tier = this.ownedGems[link.triggerId] || 1;
        const n = Math.max(2, 4 - tier);
        if (this.hero.attackCount % n === 0) {
          this.tryTriggerLink(link, stats, primaryTarget);
        }
      }
    }

    fireTriggerType(triggerId, stats, target) {
      for (const link of this.links) {
        if (link.enabled && link.triggerId === triggerId) {
          this.tryTriggerLink(link, stats, target || this.pickPrimaryTarget());
        }
      }
    }

    tryTriggerLink(link, stats, target) {
      if (!link || !link.enabled || link.cd > 0) return false;
      const skill = LINK_SKILLS[link.skillId];
      if (!skill) return false;
      const manaCost = Math.max(0, Math.round(skill.manaCost * stats.manaCostMult));
      if (this.hero.mana < manaCost) return false;

      const trigTier = this.ownedGems[link.triggerId] || 1;
      const delTier = this.ownedGems[link.deliveryId] || 1;
      const payTier = this.ownedGems[link.payoffId] || 1;

      // Cooldown per trigger type
      if (link.triggerId === "trig_coc") link.cd = Math.max(0.2, 0.48 - trigTier * 0.08);
      else if (link.triggerId === "trig_cwdt") link.cd = Math.max(0.45, 0.95 - trigTier * 0.15);
      else link.cd = 0.28;

      this.hero.mana = Math.max(0, this.hero.mana - manaCost);
      link.lastProcAt = this.time;

      const dmgBonus = 1 + (trigTier - 1) * 0.14 + (link.triggerId === "trig_coc" ? 0.12 * trigTier : 0);
      const rawDmg = Math.round(stats.spellPower * skill.baseScale * dmgBonus);

      // Utility Barrier Payoff
      if (link.payoffId === "pay_barrier") {
        this.hero.barrier = Math.min(this.hero.maxHp * 0.65, this.hero.barrier + Math.round(this.hero.maxHp * (0.05 + payTier * 0.03)));
      }

      // Heal Skill
      if (skill.id === "heal") {
        const healAmt = Math.round(this.hero.maxHp * (0.14 + payTier * 0.03));
        this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + healAmt);
        this.hero.barrier = Math.min(this.hero.maxHp * 0.65, this.hero.barrier + Math.round(healAmt * 0.45));
        this.setHeroAnim("cast_barrier", 0.35);
        this.addFloatingText(this.hero.x, this.hero.y - 95, `💚 +${healAmt}`, "#4ade80", 16, 1.1);
        this.spawnBurst(this.hero.x, this.hero.y - 35, "#4ade80", 10);
        return true;
      }

      const mainTarget = target || this.pickPrimaryTarget();
      if (!mainTarget) return false;

      this.setHeroAnim(skill.anim || "cast_arcane", 0.34);
      if (skill.element === "fire") this.playSound("fire");
      else if (skill.element === "lightning") this.playSound("electric");
      else if (skill.element === "cold") this.playSound("splash");
      else if (skill.element === "blood") this.playSound("blood");

      const opts = {
        element: skill.element,
        source: "link",
        payoffId: link.payoffId,
        payTier,
        applyBurn: skill.element === "fire" || link.payoffId === "pay_prolif",
        applyChill: skill.element === "cold" || link.payoffId === "pay_shatter",
        applyPoison: skill.element === "blood" || link.payoffId === "pay_venom",
        leechPct: link.payoffId === "pay_leech" ? (0.04 + payTier * 0.03) : 0,
        greedBonus: link.payoffId === "pay_greed" ? (0.25 + payTier * 0.20) : 0
      };

      // Delivery geometry!
      if (link.deliveryId === "del_nova") {
        const radius = 145 + delTier * 28 + (link.triggerId === "trig_onkill" ? trigTier * 18 : 0);
        const cx = skill.id === "splash" ? this.hero.x : mainTarget.x;
        const cy = skill.id === "splash" ? this.hero.y - 25 : mainTarget.y - 25;
        this.particles.push({ kind: "ring", x: cx, y: cy, radius: 18, maxRadius: radius, color: skill.color, life: 0.34, maxLife: 0.34 });
        for (const e of [...this.enemies]) {
          if (dist(cx, cy, e.x, e.y - 25) <= radius) {
            this.damageEnemy(e, rawDmg, opts, stats);
          }
        }
      } else if (link.deliveryId === "del_chain") {
        const jumps = 2 + delTier * 2;
        const hitSet = new Set();
        let curr = mainTarget;
        let prevX = this.hero.x + this.hero.facing * 26;
        let prevY = this.hero.y - 45;
        for (let j = 0; j < jumps && curr; j++) {
          hitSet.add(curr.id);
          this.lightningBolts.push({
            x1: prevX, y1: prevY, x2: curr.x, y2: curr.y - curr.size * 0.35,
            color: skill.color, life: 0.22, maxLife: 0.22
          });
          this.damageEnemy(curr, Math.round(rawDmg * Math.pow(0.92, j)), opts, stats);
          prevX = curr.x;
          prevY = curr.y - curr.size * 0.35;
          // Jump to nearest unhit enemy within 240px
          let next = null;
          let bestD = 240;
          for (const cand of this.enemies) {
            if (hitSet.has(cand.id)) continue;
            const d = dist(prevX, prevY, cand.x, cand.y - cand.size * 0.35);
            if (d < bestD) { bestD = d; next = cand; }
          }
          curr = next;
        }
      } else {
        // Multishot or Pierce projectiles!
        const isPierce = link.deliveryId === "del_pierce";
        const count = link.deliveryId === "del_multishot" ? (2 + delTier) : 1;
        const projDmg = isPierce ? Math.round(rawDmg * (1.12 + delTier * 0.12)) : Math.round(rawDmg * 0.85);
        const baseAngle = Math.atan2((mainTarget.y - 32) - (this.hero.y - 42), mainTarget.x - this.hero.x);
        for (let i = 0; i < count; i++) {
          const spread = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * 0.42;
          this.spawnHeroProjectile(mainTarget, {
            ...opts,
            angle: baseAngle + spread,
            speed: isPierce ? 640 : 520,
            dmg: projDmg,
            color: skill.color,
            radius: isPierce ? 13 : 11,
            pierce: isPierce,
            aoeRadius: skill.element === "fire" ? 72 : 34
          });
        }
      }

      this.emit("link_triggered", { link, skill });
      return true;
    }

    spawnHeroProjectile(target, cfg) {
      const startX = this.hero.x + this.hero.facing * 26;
      const startY = this.hero.y - 44;
      const angle = Number.isFinite(cfg.angle)
        ? cfg.angle
        : Math.atan2((target.y - 34) - startY, target.x - startX);
      this.projectiles.push({
        from: "hero",
        x: startX,
        y: startY,
        vx: Math.cos(angle) * (cfg.speed || 520),
        vy: Math.sin(angle) * (cfg.speed || 520),
        dmg: cfg.dmg,
        color: cfg.color || "#fb923c",
        radius: cfg.radius || 10,
        pierce: Boolean(cfg.pierce),
        hitIds: new Set(),
        aoeRadius: cfg.aoeRadius || 0,
        chainLeft: cfg.chainLeft || 0,
        life: 2.2,
        opts: cfg
      });
    }

    damageEnemy(enemy, rawDmg, opts = {}, stats = null) {
      if (!enemy || enemy.hp <= 0) return { dealt: 0, crit: false, killed: false };
      const s = stats || this.getHeroStats();

      // Crit check
      const isCrit = opts.allowCrit !== false && this.rng() < s.critChance;
      let dmg = rawDmg;
      if (isCrit) dmg *= s.critMult;
      if (enemy.chillTimer > 0) dmg *= s.frostBonus;
      if (enemy.exposedTimer > 0) dmg *= 1.25;

      // Armor mitigation
      const effArmor = Math.max(0, enemy.armor - s.armorPierce);
      dmg = Math.max(1, Math.round(dmg * (1 - effArmor)));

      // Energy Shield absorbs first (PoE Rare mod!)
      let remaining = dmg;
      if (enemy.es > 0) {
        const absorbed = Math.min(enemy.es, remaining);
        enemy.es -= absorbed;
        remaining -= absorbed;
      }
      enemy.esRegenDelay = 3.2;
      enemy.hp = Math.max(0, enemy.hp - remaining);
      enemy.hitFlash = 0.14;
      if (enemy.anim !== "attack") {
        enemy.anim = "hurt";
        enemy.animTimer = 0;
      }

      // Record DPS
      this.damageWindow.push({ t: this.time, dmg });

      // Apply statuses
      if (opts.applyBurn) {
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.2);
        enemy.burnDps = Math.max(enemy.burnDps, Math.round(dmg * 0.28 * s.burnMul));
      }
      if (opts.applyChill) {
        enemy.chillTimer = Math.max(enemy.chillTimer, 3.0);
      }
      if (opts.applyPoison) {
        enemy.poisonStacks = Math.min(7, enemy.poisonStacks + 1);
        enemy.poisonTimer = 4.0;
        enemy.poisonDpsPerStack = Math.max(enemy.poisonDpsPerStack, Math.round(dmg * 0.11 * s.poisonMul));
      }
      if (isCrit && s.hasFrostMastery && enemy.chillTimer > 0 && opts.source !== "shatter") {
        // Shatter micro-pop!
        this.spawnBurst(enemy.x, enemy.y - 35, "#67e8f9", 8);
      }

      // Leech
      const totalLeech = (s.lifesteal || 0) + (opts.leechPct || 0);
      if (totalLeech > 0 && remaining > 0) {
        const heal = remaining * totalLeech;
        const over = Math.max(0, (this.hero.hp + heal) - this.hero.maxHp);
        this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + heal);
        if (over > 0 && opts.payoffId === "pay_leech") {
          this.hero.barrier = Math.min(this.hero.maxHp * 0.65, this.hero.barrier + over * 0.6);
        }
      }

      // Thorns Rare Mod
      if (opts.source === "basic" && !s.isStaff && enemy.mods.some((m) => m.id === "thorns")) {
        this.damageHero(Math.max(1, Math.round(dmg * 0.08)), "physical", false, true);
      }

      // Floating number (throttle minor DoT numbers slightly for clean readability in huge hordes)
      if (!opts.isDot || this.rng() < 0.45) {
        const col = isCrit ? "#facc15" :
          opts.element === "fire" ? "#fb923c" :
          opts.element === "cold" ? "#67e8f9" :
          opts.element === "lightning" ? "#fde047" :
          opts.element === "poison" ? "#4ade80" :
          opts.element === "blood" ? "#fb7185" : "#f8fafc";
        this.addFloatingText(
          enemy.x + (this.rng() - 0.5) * 26,
          enemy.y - enemy.size * 0.65,
          isCrit ? `${dmg}!` : `${dmg}`,
          col,
          isCrit ? 19 : 13,
          isCrit ? 0.85 : 0.62
        );
      }
      this.spawnBurst(enemy.x, enemy.y - enemy.size * 0.38, isCrit ? "#facc15" : "#f8fafc", isCrit ? 7 : 3);

      // Cast-on-Crit from projectiles
      if (isCrit && opts.isBasic && s.isStaff) {
        this.fireTriggerType("trig_coc", s, enemy);
      }

      if (enemy.hp <= 0) {
        this.handleEnemyDeath(enemy, opts, s);
        return { dealt: dmg, crit: isCrit, killed: true };
      }
      return { dealt: dmg, crit: isCrit, killed: false };
    }

    handleEnemyDeath(enemy, lastOpts, stats) {
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) this.enemies.splice(idx, 1);

      // Push animated death corpse (plays 5-frame death strip!)
      this.corpses.push({
        key: enemy.key,
        bossData: enemy.bossData,
        x: enemy.x,
        y: enemy.y,
        size: enemy.size,
        facing: enemy.facing,
        life: 0.65,
        maxLife: 0.65
      });

      this.totalKills++;
      this.mapKills++;
      this.hero.killCounter++;
      if (this.breach) this.breach.kills++;

      // PoE Flask Charges & light Life-on-Kill sustain!
      const chargeGain = enemy.rarity === "boss" ? 60 : enemy.rarity === "rare" ? 30 : enemy.rarity === "magic" ? 14 : 6;
      this.hero.lifeFlaskCharges = Math.min(100, this.hero.lifeFlaskCharges + chargeGain);
      this.hero.quicksilverCharges = Math.min(100, this.hero.quicksilverCharges + chargeGain);
      const lok = Math.max(1, Math.round(this.hero.maxHp * (enemy.rarity === "rare" ? 0.05 : 0.015)));
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + lok);

      // Map Progress
      if (!this.bossSpawned && !this.breach) {
        const progGain = enemy.rarity === "rare" ? 8 : enemy.rarity === "magic" ? 3.5 : (100 / Math.max(15, this.targetKillsForBoss));
        this.mapProgress = Math.min(100, this.mapProgress + progGain);
      }

      // XP grant into master ProgressBar!
      this.bridge?.bar?.grantXp?.(enemy.xp);

      // --- POE CHAIN REACTIONS ON DEATH! ---
      // 1. Shatter Explosion (if chilled + Shatter gem or Frost Mastery!)
      const hasShatterLink = this.links.some((l) => l.enabled && l.payoffId === "pay_shatter");
      if (enemy.chillTimer > 0 && (hasShatterLink || stats.hasFrostMastery) && lastOpts.source !== "shatter_cascade") {
        const tier = this.ownedGems.pay_shatter || 1;
        const shatterDmg = Math.round(enemy.maxHp * (0.18 + tier * 0.06));
        this.particles.push({ kind: "ring", x: enemy.x, y: enemy.y - 25, radius: 14, maxRadius: 155, color: "#67e8f9", life: 0.32, maxLife: 0.32 });
        this.spawnBurst(enemy.x, enemy.y - 30, "#67e8f9", 14);
        this.hitstopTimer = 0.022;
        this.triggerShake(0.14, 4);
        for (const other of [...this.enemies]) {
          if (dist(enemy.x, enemy.y, other.x, other.y) <= 160) {
            this.damageEnemy(other, shatterDmg, { element: "cold", applyChill: true, source: "shatter_cascade" }, stats);
          }
        }
      }

      // 2. Burn Proliferation (if burning + Prolif gem!)
      const hasProlifLink = this.links.some((l) => l.enabled && l.payoffId === "pay_prolif");
      if (enemy.burnTimer > 0 && hasProlifLink) {
        const tier = this.ownedGems.pay_prolif || 1;
        const rad = 125 + tier * 25;
        this.particles.push({ kind: "ring", x: enemy.x, y: enemy.y - 25, radius: 12, maxRadius: rad, color: "#fb923c", life: 0.3, maxLife: 0.3 });
        for (const other of this.enemies) {
          if (dist(enemy.x, enemy.y, other.x, other.y) <= rad) {
            other.burnTimer = Math.max(other.burnTimer, 3.0);
            other.burnDps = Math.max(other.burnDps, enemy.burnDps);
          }
        }
      }

      // 3. Venom Cloud (if poisoned + Venom gem!)
      const hasVenomLink = this.links.some((l) => l.enabled && l.payoffId === "pay_venom");
      if (enemy.poisonStacks > 0 && hasVenomLink) {
        const tier = this.ownedGems.pay_venom || 1;
        this.poisonClouds.push({
          x: enemy.x, y: enemy.y - 16, radius: 95,
          dps: Math.max(8, enemy.poisonDpsPerStack * enemy.poisonStacks),
          life: 2.5 + tier * 0.7, maxLife: 2.5 + tier * 0.7, tick: 0
        });
      }

      // 4. Volatile Rare Mod (leaves glowing red floor bomb!)
      if (enemy.mods.some((m) => m.id === "volatile")) {
        this.hazardZones.push({
          x: enemy.x, y: enemy.y, radius: 125,
          charge: 0, duration: 1.25, dmg: Math.round(enemy.dmg * 1.9),
          label: "💥 WYBUCH!", color: "#f97316"
        });
      }

      // On-Kill Trigger Links!
      for (const link of this.links) {
        if (!link.enabled || link.triggerId !== "trig_onkill") continue;
        const tier = this.ownedGems[link.triggerId] || 1;
        const every = Math.max(2, 5 - tier);
        if (this.hero.killCounter % every === 0) {
          this.tryTriggerLink(link, stats, this.pickPrimaryTarget());
        }
      }

      // Loot drops!
      this.rollLootForDeath(enemy, lastOpts, stats);

      // Boss defeat!
      if (enemy.rarity === "boss") {
        this.handleBossVictory(enemy);
      }
    }

    rollLootForDeath(enemy, lastOpts, stats) {
      const totals = this.getMapTotals();
      const iiqMult = 1 + totals.iiq / 100 + (lastOpts.greedBonus || 0);

      // Gold drop
      const goldChance = enemy.rarity === "normal" ? 0.34 * iiqMult : 1.0;
      if (this.rng() < goldChance) {
        const baseGold = enemy.rarity === "boss" ? 95 : enemy.rarity === "rare" ? 36 : enemy.rarity === "magic" ? 14 : 6;
        const amount = Math.max(2, Math.round(baseGold * (1 + (this.tier - 1) * 0.38) * stats.goldMul * iiqMult));
        this.spawnGoldDrop(enemy.x, enemy.y, amount);
      }

      // Equipment drop
      const gearChance =
        enemy.rarity === "boss" ? 1.0 :
        enemy.rarity === "rare" ? 0.78 :
        enemy.rarity === "magic" ? 0.14 * iiqMult :
        0.025 * iiqMult;
      if (this.rng() < gearChance) {
        this.spawnEquipmentDrop(enemy.x, enemy.y, enemy.rarity !== "normal", enemy.rarity === "boss");
      }

      // Gem drop from Rares & Bosses!
      const gemChance = enemy.rarity === "boss" ? 1.0 : enemy.rarity === "rare" ? 0.34 : 0.012;
      if (this.rng() < gemChance) {
        this.spawnGemDrop(enemy.x + (this.rng() - 0.5) * 30, enemy.y);
      }

      // Tactical Flask drop occasionally from Rares/Bosses
      if ((enemy.rarity === "rare" && this.rng() < 0.25) || enemy.rarity === "boss") {
        this.tryGrantRandomPotion();
      }
    }

    tryGrantRandomPotion() {
      const belt = this.bridge?.playerPotionBelt;
      const Cls = this.bridge?.ConsumablePotion;
      if (!belt || !Cls) return;
      const freeIdx = belt.findIndex((s) => !s);
      if (freeIdx === -1) return;
      const types = ["berserk", "ether", "panacea", "stoneskin", "liquid_fire", "hourglass", "mirror"];
      const key = pickRandom(types, this.rng);
      try {
        belt[freeIdx] = typeof Cls.create === "function" ? Cls.create(key) : new Cls(key);
        this.bridge.renderAlchemyBeltUI?.();
      } catch (_) { /* ignore if signature differs */ }
    }

    spawnGoldDrop(x, y, amount) {
      this.lootDrops.push({
        id: this.nextId++,
        kind: "gold",
        x: clamp(x, 80, CANVAS_W - 70),
        y: clamp(y, FLOOR_MIN_Y + 10, FLOOR_MAX_Y - 6),
        vy: -140 - this.rng() * 60,
        z: 0,
        amount,
        label: `+${amount} Yang`,
        color: RARITY_COLORS.Gold,
        beamHeight: 55,
        age: 0
      });
    }

    spawnGemDrop(x, y) {
      const allGemIds = Object.keys(GEMS);
      const unowned = allGemIds.filter((id) => !this.ownedGems[id]);
      const gemId = (unowned.length > 0 && this.rng() < 0.65)
        ? pickRandom(unowned, this.rng)
        : pickRandom(allGemIds, this.rng);
      const gem = GEMS[gemId];
      const nextTier = Math.min(3, (this.ownedGems[gemId] || 0) + 1);
      this.lootDrops.push({
        id: this.nextId++,
        kind: "gem",
        gemId,
        gemTier: nextTier,
        x: clamp(x, 90, CANVAS_W - 80),
        y: clamp(y, FLOOR_MIN_Y + 10, FLOOR_MAX_Y - 6),
        vy: -185,
        z: 0,
        label: `💎 ${gem.name} [T${nextTier}]`,
        color: RARITY_COLORS.Gem,
        beamHeight: 155,
        age: 0
      });
      this.playSound("coins");
    }

    spawnEquipmentDrop(x, y, isElite, isBoss, forcedUniqueClass = null) {
      const b = this.bridge;
      let item = null;
      if (forcedUniqueClass && b?.itemClasses?.[forcedUniqueClass]) {
        item = new b.itemClasses[forcedUniqueClass]();
      } else if (b?.createRolledItem) {
        const classes = ["Miecz", "Staff", "Chestplate", "Ring", "Gauntlet", "Shield"];
        const clsName = pickRandom(classes, this.rng);
        const upMin = isBoss ? 2 : isElite ? 1 : 0;
        const upMax = isBoss ? Math.min(6, 3 + Math.floor(this.tier / 2)) : isElite ? Math.min(4, 1 + Math.floor(this.tier / 2)) : 0;
        item = b.createRolledItem(clsName, this.tier, isElite, isBoss, upMin, upMax);
      } else {
        // Headless fallback item for Node unit tests
        const r = this.rng();
        const rarity = isBoss ? "Legendary" : r > 0.85 ? "Epic" : r > 0.45 ? "Rare" : "Common";
        item = { title: `${rarity} Miecz`, rarity, price: 35 * this.tier, icon: "img/icons/weapons/swords/common/sword_1.png" };
      }

      const rarity = item.subtype === "unique" ? "Unique" : (item.rarity || "Common");
      const beamHeight = rarity === "Legendary" || rarity === "Unique" ? 210 : rarity === "Epic" ? 150 : rarity === "Rare" ? 105 : 65;

      this.lootDrops.push({
        id: this.nextId++,
        kind: "item",
        item,
        rarity,
        x: clamp(x + (this.rng() - 0.5) * 45, 90, CANVAS_W - 80),
        y: clamp(y, FLOOR_MIN_Y + 10, FLOOR_MAX_Y - 6),
        vy: -175 - this.rng() * 55,
        z: 0,
        label: `${rarity === "Legendary" || rarity === "Unique" ? "★ " : ""}${item.title || item.name || "Łup"}`,
        color: RARITY_COLORS[rarity] || "#cbd5e1",
        beamHeight,
        age: 0
      });
      if (rarity === "Legendary" || rarity === "Unique" || rarity === "Epic") {
        this.playSound("coins");
      }
    }

    shouldAutoSalvage(item) {
      if (!item) return false;
      const r = item.subtype === "unique" ? "Unique" : (item.rarity || "Common");
      if (r === "Legendary" || r === "Unique" || r === "Epic") return false;
      if (this.lootFilter === "common" && r === "Common") return true;
      if (this.lootFilter === "rare" && (r === "Common" || r === "Rare")) return true;
      return false;
    }

    collectLootDrop(drop) {
      if (drop.kind === "gold") {
        if (this.bridge?.gold) {
          this.bridge.gold.amount += drop.amount;
          this.bridge.updatenumbers?.();
        }
        this.addFloatingText(drop.x, drop.y - 25, `+${drop.amount} 🪙`, "#facc15", 14, 0.9);
        return;
      }

      if (drop.kind === "gem") {
        const cur = this.ownedGems[drop.gemId] || 0;
        const next = Math.min(3, Math.max(cur, drop.gemTier));
        this.ownedGems[drop.gemId] = next;
        const gem = GEMS[drop.gemId];
        this.addFloatingText(drop.x, drop.y - 45, `💎 ODBLOKOWANO: ${gem.name} [T${next}]!`, "#2dd4bf", 18, 1.8);
        this.savePersisted();
        this.emit("gems_changed", this.ownedGems);
        return;
      }

      if (drop.kind === "item") {
        const item = drop.item;
        const salvageVal = Math.max(8, Math.round((item.price || (20 + this.tier * 12)) * 0.55));
        const hasSpace = this.bridge?.hasFreeInventorySlot ? this.bridge.hasFreeInventorySlot() : true;

        if (this.shouldAutoSalvage(item) || !hasSpace) {
          if (this.bridge?.gold) {
            this.bridge.gold.amount += salvageVal;
            this.bridge.updatenumbers?.();
          }
          const tag = !hasSpace ? "PEŁNY PLECAK → PRZETOP" : "PRZETOP";
          this.addFloatingText(drop.x, drop.y - 30, `♻️ ${tag} +${salvageVal} 🪙`, "#94a3b8", 13, 1.1);
          return;
        }

        if (this.bridge?.addSpecificItem) {
          this.bridge.addSpecificItem(item);
        }
        this.addFloatingText(drop.x, drop.y - 38, `🎒 ${drop.label}`, drop.color, 16, 1.5);
        this.bridge?.save?.();
      }
    }

    handleBossVictory(boss) {
      this.bossDefeated = true;
      this.highestTier = Math.max(this.highestTier, this.tier + 1);
      this.setHeroAnim("cheer", 1.1);
      this.triggerShake(0.45, 9);
      this.playSound("coins");

      // Boss Loot Fountain!
      const bx = clamp(boss.x, 300, CANVAS_W - 140);
      const by = clamp(boss.y, FLOOR_MIN_Y + 25, FLOOR_MAX_Y - 25);
      const uniqueClass = boss.bossData?.uniqueDrop || null;
      this.spawnEquipmentDrop(bx, by, true, true, this.rng() < 0.45 ? uniqueClass : null);
      this.spawnEquipmentDrop(bx - 55, by + 16, true, true);
      this.spawnGemDrop(bx + 45, by - 14);
      this.spawnGoldDrop(bx, by + 22, Math.round((120 + this.tier * 55) * (1 + this.getMapTotals().iiq / 100)));

      // Grant bonus free stat point on first clear of a new tier!
      if (this.bridge) {
        this.bridge.freepoints = (this.bridge.freepoints || 0) + 1;
        this.bridge.checkforpoint?.();
        this.bridge.updatenumbers?.();
        this.bridge.save?.();
      }

      // Auto-collect loot smoothly and transition to Map Complete overlay after brief celebration
      this._victoryTimer = 1.6;
      this.savePersisted();
      this.emit("boss_defeated", { tier: this.tier, boss: boss.name });
    }

    updateEnemies(dt, stats) {
      if (this._victoryTimer > 0) {
        this._victoryTimer -= dt;
        if (this._victoryTimer <= 0 && this.bossDefeated) {
          // Vacuum remaining loot before showing Map Complete
          while (this.lootDrops.length > 0) {
            this.collectLootDrop(this.lootDrops.pop());
          }
          this.state = "map_complete";
          this.emit("map_complete", { tier: this.tier, kills: this.mapKills, bestDps: this.bestDps });
        }
      }

      const slowAll = this.hero.hourglassTimer > 0 ? 0.35 : 1.0;

      // Compute active haste aura emitters
      const auraSources = this.enemies.filter((e) => e.allyHasteAura);

      for (const e of [...this.enemies]) {
        if (e.hp <= 0) continue;

        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        e.animTimer += dt;

        // Energy Shield regen
        if (e.maxEs > 0) {
          if (e.esRegenDelay > 0) e.esRegenDelay -= dt;
          else e.es = Math.min(e.maxEs, e.es + e.maxEs * 0.14 * dt);
        }

        // DoTs on enemy (Burn / Poison)
        if (e.burnTimer > 0) {
          e.burnTimer -= dt;
          e._burnTick = (e._burnTick || 0) + dt;
          if (e._burnTick >= 0.45) {
            e._burnTick = 0;
            this.damageEnemy(e, Math.max(1, Math.round(e.burnDps * 0.45)), { element: "fire", isDot: true, allowCrit: false }, stats);
            if (e.hp <= 0) continue;
          }
        }
        if (e.poisonTimer > 0 && e.poisonStacks > 0) {
          e.poisonTimer -= dt;
          e._poisonTick = (e._poisonTick || 0) + dt;
          if (e._poisonTick >= 0.5) {
            e._poisonTick = 0;
            this.damageEnemy(e, Math.max(1, Math.round(e.poisonDpsPerStack * e.poisonStacks * 0.5)), { element: "poison", isDot: true, allowCrit: false }, stats);
            if (e.hp <= 0) continue;
          }
          if (e.poisonTimer <= 0) e.poisonStacks = 0;
        }
        if (e.chillTimer > 0) e.chillTimer = Math.max(0, e.chillTimer - dt);
        if (e.stunTimer > 0) {
          e.stunTimer = Math.max(0, e.stunTimer - dt);
          e.vx *= Math.pow(0.05, dt);
          e.x = clamp(e.x + e.vx * dt, 20, CANVAS_W + 160);
          continue;
        }

        // Speed modifiers (Chill, Hourglass, Ally Haste Aura)
        let haste = 1.0;
        for (const a of auraSources) {
          if (a.id !== e.id && dist(a.x, a.y, e.x, e.y) <= 210) {
            haste = 1.32;
            break;
          }
        }
        const chillMul = e.chillTimer > 0 ? 0.62 : 1.0;
        const effSpeed = e.speed * haste * chillMul * slowAll;

        // Knockback decay
        if (Math.abs(e.vx) > 2) {
          e.x += e.vx * dt;
          e.vx *= Math.pow(0.02, dt);
        }

        const dx = this.hero.x - e.x;
        const dy = this.hero.y - e.y;
        const d = Math.hypot(dx, dy);
        e.facing = dx >= 0 ? 1 : -1;

        // Rare Summoner mod
        if (e.mods.some((m) => m.id === "summoner")) {
          e.summonTimer -= dt * slowAll;
          if (e.summonTimer <= 0 && this.enemies.length < 34) {
            e.summonTimer = 5.6;
            const biome = this.getBiome();
            for (let k = 0; k < 2; k++) {
              this.spawnEnemy(biome.mobs[0], "normal", e.x + 35 + k * 22, e.y + (k === 0 ? -24 : 24));
            }
            this.addFloatingText(e.x, e.y - e.size * 0.8, "🔮 PRZYZWANIE!", "#c084fc", 14, 1.0);
          }
        }

        // Boss 50% phase adds
        if (e.rarity === "boss" && !e.phase2Triggered && e.hp <= e.maxHp * 0.5) {
          e.phase2Triggered = true;
          this.addFloatingText(e.x, e.y - 165, "🔥 FAZA 2: FURIA BOSSA!", "#ef4444", 22, 2.0);
          this.triggerShake(0.3, 7);
          const summonKey = e.bossData?.summons || "crypt_guard";
          for (let k = 0; k < 4; k++) {
            this.spawnEnemy(summonKey, k === 0 ? "magic" : "normal", CANVAS_W + 40 + k * 35, FLOOR_MIN_Y + 30 + k * 36);
          }
        }

        // Boss / Bruiser Red Floor Telegraph!
        if (e.hasTelegraph && d <= 360) {
          e.telegraphTimer -= dt * slowAll;
          if (e.telegraphTimer <= 0) {
            e.telegraphTimer = e.rarity === "boss" ? 4.4 : 6.2;
            e.anim = "special";
            e.animTimer = 0;
            this.hazardZones.push({
              x: this.hero.x + 10,
              y: this.hero.y,
              radius: e.rarity === "boss" ? 135 : 95,
              charge: 0,
              duration: e.rarity === "boss" ? 1.45 : 1.35,
              dmg: Math.round(e.dmg * (e.rarity === "boss" ? 2.15 : 1.75)),
              label: e.bossData?.telegraphName || "⚠️ CIĘŻKI CIOS! [SPACJA]",
              color: "#ef4444"
            });
          }
        }

        // Move toward hero if outside attack range
        if (d > e.range) {
          const nx = dx / Math.max(1, d);
          const ny = dy / Math.max(1, d);
          e.x += nx * effSpeed * dt;
          e.y = clamp(e.y + ny * effSpeed * 0.65 * dt, FLOOR_MIN_Y, FLOOR_MAX_Y);
          if (e.anim !== "hurt" && e.anim !== "special") e.anim = "idle";
        } else {
          // Attack timer
          e.atkTimer -= dt * haste * chillMul * slowAll;
          if (e.atkTimer <= 0) {
            e.atkTimer = e.atkCd;
            e.anim = "attack";
            e.animTimer = 0;
            this.performEnemyAttack(e);
          }
        }
      }

      // Soft separation so huge hordes look like a real 2.5D army instead of 1 blob
      for (let i = 0; i < this.enemies.length; i++) {
        const a = this.enemies[i];
        for (let j = i + 1; j < this.enemies.length; j++) {
          const b = this.enemies[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          const minSep = 44;
          if (d2 > 0.01 && d2 < minSep * minSep) {
            const d = Math.sqrt(d2);
            const push = (minSep - d) * 0.25 * dt * 10;
            const px = (dx / d) * push;
            const py = (dy / d) * push;
            a.x -= px;
            b.x += px;
            a.y = clamp(a.y - py, FLOOR_MIN_Y, FLOOR_MAX_Y);
            b.y = clamp(b.y + py, FLOOR_MIN_Y, FLOOR_MAX_Y);
          }
        }
      }
    }

    performEnemyAttack(e) {
      let dmg = e.dmg;
      if (e.mods.some((m) => m.id === "frenzied") && e.hp < e.maxHp * 0.5) {
        dmg = Math.round(dmg * 1.45);
      }

      if (e.role === "ranged" || e.role === "caster" || e.role === "buffer") {
        const startX = e.x + e.facing * 20;
        const startY = e.y - e.size * 0.42;
        const ang = Math.atan2((this.hero.y - 38) - startY, this.hero.x - startX);
        this.projectiles.push({
          from: "enemy",
          sourceEnemy: e,
          x: startX,
          y: startY,
          vx: Math.cos(ang) * e.projSpeed,
          vy: Math.sin(ang) * e.projSpeed,
          dmg,
          color: e.projColor || "#e2e8f0",
          radius: 7,
          statusOnHit: e.statusOnHit || (this.getMapTotals().burnHits ? "burn" : null),
          life: 3.0
        });
      } else {
        const dealt = this.damageHero(dmg, "physical", true, false, e);
        if (dealt > 0 && (e.statusOnHit === "burn" || this.getMapTotals().burnHits)) {
          this.hero.burnTimer = 3.0;
          this.hero.burnDps = Math.max(this.hero.burnDps, Math.max(2, Math.round(dmg * 0.2)));
        }
        if (dealt > 0 && e.statusOnHit === "poison") {
          this.hero.poisonTimer = 3.5;
          this.hero.poisonDps = Math.max(this.hero.poisonDps, Math.max(2, Math.round(dmg * 0.2)));
        }
        if (dealt > 0 && e.mods.some((m) => m.id === "vampiric")) {
          e.hp = Math.min(e.maxHp, e.hp + Math.round(dealt * 0.28));
        }
      }
    }

    damageHero(rawDmg, element = "physical", canTriggerCwdt = true, isDot = false, attacker = null) {
      if (this.hero.invulnTimer > 0 || rawDmg <= 0) return 0;
      const stats = this.getHeroStats();

      let dmg = rawDmg * (1 - stats.dmgReduction) - stats.flatReduction;
      if (this.hero.berserkTimer > 0) dmg *= 1.1;

      const guarded = this.hero.guardActive > 0;
      if (guarded) {
        dmg *= 0.15;
        this.addFloatingText(this.hero.x, this.hero.y - 98, "🛡️ ZABLOKOWANO!", "#38bdf8", 16, 0.9);
        this.playSound("block");
      } else if (this.hero.stoneSkinTimer > 0) {
        dmg *= 0.55;
      }

      dmg = Math.max(isDot ? 0 : 1, Math.round(dmg));
      if (dmg <= 0) return 0;

      // Mirror Flask Reflect
      if (this.hero.reflectTimer > 0 && attacker && attacker.hp > 0) {
        this.damageEnemy(attacker, Math.round(rawDmg * 0.65), { element: "arcane", source: "reflect" }, stats);
      }

      // Barrier absorbs first
      let rem = dmg;
      if (this.hero.barrier > 0) {
        const abs = Math.min(this.hero.barrier, rem);
        this.hero.barrier -= abs;
        rem -= abs;
      }

      if (rem > 0) {
        this.hero.hp = Math.max(0, this.hero.hp - rem);
        if (!isDot) {
          this.addFloatingText(this.hero.x - 10 + (this.rng() - 0.5) * 20, this.hero.y - 82, `-${rem}`, "#f87171", 15, 0.8);
          if (rem >= this.hero.maxHp * 0.08) {
            this.setHeroAnim("hurt", 0.25);
            this.triggerShake(0.14, 4);
          }
        }
      }

      if (canTriggerCwdt) {
        this.fireTriggerType("trig_cwdt", stats, attacker || this.pickPrimaryTarget());
      }

      if (this.hero.hp <= 0) {
        this.handleHeroDeath();
      }
      return rem;
    }

    handleHeroDeath() {
      this.portals = Math.max(0, this.portals - 1);
      this.setHeroAnim("death", 0.8);
      this.triggerShake(0.35, 8);
      this.playSound("gameover");

      // Clear hazards & push enemies back slightly so portal re-entry is fair
      this.hazardZones = [];
      this.projectiles = [];
      for (const e of this.enemies) {
        if (e.x < 460) e.x = 500 + this.rng() * 180;
      }

      if (this.portals > 0) {
        this.state = "portal_pause";
        this.emit("portal_lost", { portalsLeft: this.portals, tier: this.tier });
      } else {
        this.state = "map_failed";
        this.emit("map_failed", { tier: this.tier, kills: this.mapKills });
      }
      this.savePersisted();
    }

    reenterThroughPortal() {
      if (this.state !== "portal_pause" || this.portals <= 0) return false;
      const stats = this.getHeroStats();
      this.hero.maxHp = stats.maxHp;
      this.hero.hp = stats.maxHp;
      this.hero.mana = stats.maxMana;
      this.hero.barrier = Math.round(stats.maxHp * 0.20);
      this.hero.lifeFlaskCharges = 100;
      this.hero.burnTimer = 0;
      this.hero.poisonTimer = 0;
      this.hero.invulnTimer = 1.6;
      this.hero.anim = "idle";
      this.state = "running";
      this.pushVitalsToBridge();
      this.addFloatingText(this.hero.x, this.hero.y - 105, `🌀 PORTAL! POZOSTAŁO: ${this.portals}`, "#38bdf8", 20, 1.8);
      this.emit("portal_reentered", { portalsLeft: this.portals });
      return true;
    }

    updateProjectiles(dt, stats) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        if (i >= this.projectiles.length) continue;
        const p = this.projectiles[i];
        if (!p) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0 || p.x < -80 || p.x > CANVAS_W + 120 || p.y < 80 || p.y > CANVAS_H + 50) {
          this.projectiles.splice(i, 1);
          continue;
        }

        if (p.from === "hero") {
          let consumed = false;
          for (const e of [...this.enemies]) {
            if (p.hitIds.has(e.id)) continue;
            if (dist(p.x, p.y, e.x, e.y - e.size * 0.36) <= (e.size * 0.32 + p.radius)) {
              p.hitIds.add(e.id);
              this.damageEnemy(e, p.dmg, p.opts || {}, stats);

              if (p.aoeRadius > 0) {
                this.particles.push({ kind: "ring", x: p.x, y: p.y, radius: 10, maxRadius: p.aoeRadius, color: p.color, life: 0.24, maxLife: 0.24 });
                for (const other of [...this.enemies]) {
                  if (other.id !== e.id && dist(p.x, p.y, other.x, other.y - other.size * 0.36) <= p.aoeRadius) {
                    this.damageEnemy(other, Math.round(p.dmg * 0.68), p.opts || {}, stats);
                  }
                }
              }

              if (p.chainLeft > 0) {
                p.chainLeft--;
                const next = this.enemies.find((c) => !p.hitIds.has(c.id) && dist(p.x, p.y, c.x, c.y) < 250);
                if (next) {
                  const ang = Math.atan2((next.y - 34) - p.y, next.x - p.x);
                  const spd = Math.hypot(p.vx, p.vy);
                  p.vx = Math.cos(ang) * spd;
                  p.vy = Math.sin(ang) * spd;
                  continue;
                }
              }

              if (!p.pierce) {
                consumed = true;
                break;
              }
            }
          }
          if (consumed) {
            const idx = this.projectiles.indexOf(p);
            if (idx !== -1) this.projectiles.splice(idx, 1);
          }
        } else {
          // Enemy projectile hitting hero
          if (dist(p.x, p.y, this.hero.x, this.hero.y - 40) <= 32 + p.radius) {
            const idx = this.projectiles.indexOf(p);
            if (idx !== -1) this.projectiles.splice(idx, 1);
            const dealt = this.damageHero(p.dmg, "magic", true, false, p.sourceEnemy);
            if (this.state !== "running" && this.state !== "altar") return;
            if (dealt > 0 && p.statusOnHit === "burn") {
              this.hero.burnTimer = 3.0;
              this.hero.burnDps = Math.max(2, Math.round(p.dmg * 0.18));
            }
            if (dealt > 0 && p.statusOnHit === "poison") {
              this.hero.poisonTimer = 3.2;
              this.hero.poisonDps = Math.max(2, Math.round(p.dmg * 0.18));
            }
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
          this.particles.push({ kind: "ring", x: hz.x, y: hz.y, radius: 15, maxRadius: hz.radius * 1.15, color: hz.color, life: 0.35, maxLife: 0.35 });
          this.spawnBurst(hz.x, hz.y - 10, hz.color, 18);
          this.triggerShake(0.24, 6);
          const idx = this.hazardZones.indexOf(hz);
          if (idx !== -1) this.hazardZones.splice(idx, 1);
          if (dist(this.hero.x, this.hero.y, hz.x, hz.y) <= hz.radius + 24) {
            this.damageHero(hz.dmg, "fire", true, false);
            if (this.state !== "running" && this.state !== "altar") return;
          }
        }
      }
    }

    updatePoisonClouds(dt, stats) {
      for (let i = this.poisonClouds.length - 1; i >= 0; i--) {
        const c = this.poisonClouds[i];
        c.life -= dt;
        c.tick += dt;
        if (c.tick >= 0.45) {
          c.tick = 0;
          for (const e of [...this.enemies]) {
            if (dist(c.x, c.y, e.x, e.y) <= c.radius) {
              this.damageEnemy(e, Math.max(2, Math.round(c.dps * 0.45)), { element: "poison", applyPoison: true, isDot: true, allowCrit: false }, stats);
            }
          }
        }
        if (c.life <= 0) this.poisonClouds.splice(i, 1);
      }
    }

    updateLootDrops(dt) {
      for (let i = this.lootDrops.length - 1; i >= 0; i--) {
        const d = this.lootDrops[i];
        d.age += dt;
        // Bounce physics
        if (d.z > 0 || d.vy < 0) {
          d.z = Math.max(0, d.z - d.vy * dt);
          d.vy += 520 * dt;
          if (d.z === 0 && d.vy > 0) d.vy = 0;
        }
        // Auto-vacuum after 2.6 seconds so horde play stays silky smooth!
        if (d.age >= 2.6) {
          this.collectLootDrop(d);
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
        if (p.kind === "dot") {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 260 * dt;
        }
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
        this.lightningBolts[i].life -= dt;
        if (this.lightningBolts[i].life <= 0) this.lightningBolts.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const f = this.floatingTexts[i];
        f.life -= dt;
        f.y -= 36 * dt;
        if (f.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    spawnBurst(x, y, color, count = 8) {
      if (this.particles.length > 220) return;
      for (let i = 0; i < count; i++) {
        const ang = this.rng() * Math.PI * 2;
        const spd = 60 + this.rng() * 145;
        this.particles.push({
          kind: "dot",
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 65,
          size: 2.5 + this.rng() * 3.5,
          color,
          life: 0.3 + this.rng() * 0.25,
          maxLife: 0.55
        });
      }
    }

    addFloatingText(x, y, text, color = "#fff", size = 14, duration = 0.9) {
      if (this.floatingTexts.length > 55) this.floatingTexts.shift();
      this.floatingTexts.push({ x, y, text, color, size, life: duration, maxLife: duration });
    }

    triggerShake(duration, mag) {
      this.shakeTimer = Math.max(this.shakeTimer, duration);
      this.shakeMag = Math.max(this.shakeMag, mag);
    }

    playSound(name) {
      if (typeof document === "undefined") return;
      const now = Date.now();
      this._sfxLast = this._sfxLast || {};
      if (now - (this._sfxLast[name] || 0) < 75) return;
      this._sfxLast[name] = now;

      const map = {
        sword: "#knifeaudio",
        block: "#shieldblockaudio",
        fire: "#fireboltaudio",
        electric: ".Electricsound",
        splash: "#SplashAudio",
        blood: "#BloodSound",
        potion: "#potionaudio",
        coins: "#coinsaudio",
        monster: ".monstersound",
        gameover: ".gameoversound"
      };
      const el = document.querySelector(map[name]);
      if (!el || el.muted) return;
      try {
        el.currentTime = 0;
        el.play?.().catch?.(() => {});
      } catch (_) { /* ignore autoplay restrictions */ }
    }

    savePersisted() {
      if (typeof localStorage === "undefined") return;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          tier: this.tier,
          highestTier: this.highestTier,
          totalKills: this.totalKills,
          bestDps: this.bestDps,
          lootFilter: this.lootFilter,
          ownedGems: this.ownedGems,
          links: this.links.map(({ skillId, triggerId, deliveryId, payoffId, enabled }) => ({
            skillId, triggerId, deliveryId, payoffId, enabled
          }))
        }));
      } catch (_) { /* ignore storage quota errors */ }
    }

    loadPersisted() {
      if (typeof localStorage === "undefined") return;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (Number.isFinite(data.tier)) this.tier = Math.max(1, data.tier);
        if (Number.isFinite(data.highestTier)) this.highestTier = Math.max(1, data.highestTier);
        if (Number.isFinite(data.totalKills)) this.totalKills = data.totalKills;
        if (Number.isFinite(data.bestDps)) this.bestDps = data.bestDps;
        if (["off", "common", "rare"].includes(data.lootFilter)) this.lootFilter = data.lootFilter;
        if (data.ownedGems && typeof data.ownedGems === "object") {
          this.ownedGems = { ...STARTER_OWNED_GEMS, ...data.ownedGems };
        }
        if (Array.isArray(data.links) && data.links.length === 3) {
          this.links = data.links.map((l, idx) => ({
            ...DEFAULT_LINKS[idx],
            ...l,
            cd: 0,
            lastProcAt: -99
          }));
        }
      } catch (_) { /* ignore corrupt save */ }
    }
  }

  // =========================================================================
  // 60 FPS 2.5D CANVAS RENDERER (Hero 80 frames + 10 Enemy Strips + Bosses!)
  // =========================================================================
  class PoeCanvasRenderer {
    constructor(canvas, engine) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.engine = engine;
      this.images = new Map();
      this.preloadCoreAssets();
    }

    getImg(src) {
      if (!src) return null;
      if (this.images.has(src)) return this.images.get(src);
      const img = new Image();
      img.src = src;
      this.images.set(src, img);
      return img;
    }

    preloadCoreAssets() {
      const heroSheets = [
        "img/player/prototype/hero-combat-sheet.png",
        "img/player/prototype/hero-offensive-magic-sheet.png",
        "img/player/prototype/hero-utility-sheet.png",
        "img/player/prototype/hero-reactions-sheet.png"
      ];
      heroSheets.forEach((s) => this.getImg(s));
      BIOMES.forEach((b) => {
        this.getImg(b.bg);
        this.getImg(b.boss.idle);
        this.getImg(b.boss.attack);
        this.getImg(b.boss.hurt);
      });
      Object.keys(ENEMY_ARCHETYPES).forEach((k) => {
        ["idle", "attack", "hurt", "death", "special"].forEach((st) => {
          this.getImg(`img/enemies/animated/${k}_${st}.png`);
        });
      });
    }

    render() {
      const ctx = this.ctx;
      const eng = this.engine;
      const biome = eng.getBiome();

      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // Screen shake
      if (eng.shakeTimer > 0) {
        const m = eng.shakeMag * (eng.shakeTimer / 0.35);
        ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
      }

      // 1. Parallax Arena Background
      this.drawBackground(ctx, biome, eng.cameraX);

      // 2. Breach Rift Floor Glow
      if (eng.breach) {
        this.drawBreachRift(ctx, eng.breach, eng.time);
      }

      // 3. Poison Clouds on floor
      for (const c of eng.poisonClouds) {
        const alpha = Math.min(0.42, (c.life / c.maxLife) * 0.45);
        const grad = ctx.createRadialGradient(c.x, c.y, 8, c.x, c.y, c.radius);
        grad.addColorStop(0, `rgba(74, 222, 128, ${alpha})`);
        grad.addColorStop(1, "rgba(22, 163, 74, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.radius, c.radius * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Red Telegraph Hazard Zones (Boss slams / Volatile explosions)
      for (const hz of eng.hazardZones) {
        this.drawHazardZone(ctx, hz);
      }

      // 5. Depth-Sorted 2.5D Render List (Corpses + Hero + Enemies + Loot Drops)
      const renderables = [];
      for (const c of eng.corpses) renderables.push({ kind: "corpse", y: c.y, data: c });
      for (const e of eng.enemies) renderables.push({ kind: "enemy", y: e.y, data: e });
      for (const l of eng.lootDrops) renderables.push({ kind: "loot", y: l.y, data: l });
      renderables.push({ kind: "hero", y: eng.hero.y, data: eng.hero });
      renderables.sort((a, b) => a.y - b.y);

      for (const r of renderables) {
        if (r.kind === "corpse") this.drawCorpse(ctx, r.data);
        else if (r.kind === "hero") this.drawHero(ctx, r.data, eng.time);
        else if (r.kind === "enemy") this.drawEnemy(ctx, r.data, eng.time, eng.hero.focusEnemyId);
        else if (r.kind === "loot") this.drawLootDrop(ctx, r.data, eng.time);
      }

      // 6. Lightning Chains & Projectiles & Particles
      for (const bolt of eng.lightningBolts) this.drawLightningBolt(ctx, bolt);
      for (const p of eng.projectiles) this.drawProjectile(ctx, p);
      for (const pt of eng.particles) this.drawParticle(ctx, pt);

      // 7. Boss Top Health Bar (inside canvas)
      const boss = eng.enemies.find((e) => e.rarity === "boss");
      if (boss) this.drawBossBar(ctx, boss);

      // 8. Floating Combat Numbers
      for (const f of eng.floatingTexts) {
        const a = clamp(f.life / Math.min(0.35, f.maxLife), 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = `bold ${f.size}px "VT323", monospace`;
        ctx.textAlign = "center";
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "rgba(0,0,0,0.88)";
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      // 9. Atmospheric vignette
      const vig = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.38, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W * 0.68);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(0,0,0,0.45)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.restore();
    }

    drawBackground(ctx, biome, cameraX) {
      const bg = this.getImg(biome.bg);
      if (bg && bg.complete && bg.naturalWidth > 0) {
        // Seamless mirrored parallax scroll!
        const tileW = CANVAS_W;
        const offset = ((cameraX * 0.35) % (tileW * 2));
        for (let idx = -1; idx <= 2; idx++) {
          const drawX = idx * tileW - offset;
          if (drawX + tileW < 0 || drawX > CANVAS_W) continue;
          const mirrored = Math.abs(idx) % 2 === 1;
          ctx.save();
          if (mirrored) {
            ctx.translate(drawX + tileW, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(bg, 0, 0, tileW, CANVAS_H);
          } else {
            ctx.drawImage(bg, drawX, 0, tileW, CANVAS_H);
          }
          ctx.restore();
        }
      } else {
        ctx.fillStyle = "#110d1b";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
      ctx.fillStyle = biome.tint;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    drawBreachRift(ctx, breach, time) {
      const progress = 1 - (breach.timeLeft / breach.duration);
      const rad = 110 + Math.sin(time * 4) * 14 + progress * 190;
      const grad = ctx.createRadialGradient(breach.x, breach.y, 12, breach.x, breach.y, rad);
      grad.addColorStop(0, "rgba(192, 132, 252, 0.32)");
      grad.addColorStop(0.7, "rgba(139, 92, 246, 0.16)");
      grad.addColorStop(1, "rgba(139, 92, 246, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(breach.x, breach.y, rad, rad * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(216, 180, 254, 0.78)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(breach.x, breach.y, rad, rad * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Breach countdown pill at top center
      ctx.save();
      ctx.fillStyle = "rgba(24, 12, 42, 0.85)";
      ctx.strokeStyle = "#c084fc";
      ctx.lineWidth = 2;
      ctx.fillRect(CANVAS_W / 2 - 140, 14, 280, 30);
      ctx.strokeRect(CANVAS_W / 2 - 140, 14, 280, 30);
      ctx.fillStyle = "#e9d5ff";
      ctx.font = 'bold 20px "VT323", monospace';
      ctx.textAlign = "center";
      ctx.fillText(`🌀 WYŁOM: ${breach.timeLeft.toFixed(1)}s  |  ZABITYCH: ${breach.kills}`, CANVAS_W / 2, 35);
      ctx.restore();
    }

    drawHazardZone(ctx, hz) {
      const pct = clamp(hz.charge / hz.duration, 0, 1);
      ctx.save();
      ctx.fillStyle = "rgba(239, 68, 68, 0.18)";
      ctx.beginPath();
      ctx.ellipse(hz.x, hz.y, hz.radius, hz.radius * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();

      // Growing inner danger fill
      ctx.fillStyle = `rgba(239, 68, 68, ${0.28 + pct * 0.38})`;
      ctx.beginPath();
      ctx.ellipse(hz.x, hz.y, hz.radius * pct, hz.radius * 0.44 * pct, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#fca5a5";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(hz.x, hz.y, hz.radius, hz.radius * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = 'bold 17px "VT323", monospace';
      ctx.textAlign = "center";
      ctx.fillStyle = "#fef08a";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 3;
      ctx.strokeText(hz.label, hz.x, hz.y - hz.radius * 0.48 - 6);
      ctx.fillText(hz.label, hz.x, hz.y - hz.radius * 0.48 - 6);
      ctx.restore();
    }

    getHeroSheetSpec(anim) {
      switch (anim) {
        case "slash": return { src: "img/player/prototype/hero-combat-sheet.png", rows: 4, row: 1 };
        case "guard": return { src: "img/player/prototype/hero-combat-sheet.png", rows: 4, row: 2 };
        case "thrust": return { src: "img/player/prototype/hero-combat-sheet.png", rows: 4, row: 3 };
        case "cast_lightning": return { src: "img/player/prototype/hero-offensive-magic-sheet.png", rows: 4, row: 0 };
        case "cast_fire": return { src: "img/player/prototype/hero-offensive-magic-sheet.png", rows: 4, row: 1 };
        case "cast_frost": return { src: "img/player/prototype/hero-offensive-magic-sheet.png", rows: 4, row: 2 };
        case "cast_arcane": return { src: "img/player/prototype/hero-offensive-magic-sheet.png", rows: 4, row: 3 };
        case "cast_blood": return { src: "img/player/prototype/hero-utility-sheet.png", rows: 4, row: 0 };
        case "cast_barrier": return { src: "img/player/prototype/hero-utility-sheet.png", rows: 4, row: 1 };
        case "potion": return { src: "img/player/prototype/hero-utility-sheet.png", rows: 4, row: 3 };
        case "walk": return { src: "img/player/prototype/hero-reactions-sheet.png", rows: 5, row: 0 };
        case "hurt": return { src: "img/player/prototype/hero-reactions-sheet.png", rows: 5, row: 1 };
        case "dash": return { src: "img/player/prototype/hero-reactions-sheet.png", rows: 5, row: 2 };
        case "death": return { src: "img/player/prototype/hero-reactions-sheet.png", rows: 5, row: 3 };
        case "cheer": return { src: "img/player/prototype/hero-reactions-sheet.png", rows: 5, row: 4 };
        default: return { src: "img/player/prototype/hero-combat-sheet.png", rows: 4, row: 0 };
      }
    }

    drawHero(ctx, h, time) {
      // Ground shadow
      ctx.fillStyle = "rgba(0,0,0,0.48)";
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + 2, 34, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Active Guard / Barrier / Counter Aura Rings
      if (h.guardActive > 0) {
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(h.x, h.y - 48, 56 + Math.sin(time * 18) * 4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (h.barrier > 0) {
        ctx.strokeStyle = "rgba(96, 165, 250, 0.72)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(h.x, h.y - 48, 52, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (h.counterBuff > 0) {
        ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(h.x, h.y + 2, 46, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const spec = this.getHeroSheetSpec(h.anim);
      const sheet = this.getImg(spec.src);
      const drawW = 114;
      const drawH = spec.rows === 5 ? 96 : 114;
      const cols = 5;
      const fps = h.anim === "idle" ? 6 : h.anim === "walk" ? 10 : 14;
      const frame = Math.floor(h.animTimer * fps) % cols;

      if (sheet && sheet.complete && sheet.naturalWidth > 0) {
        const fw = sheet.naturalWidth / cols;
        const fh = sheet.naturalHeight / spec.rows;
        ctx.save();
        ctx.translate(h.x, h.y);
        if (h.facing < 0) ctx.scale(-1, 1);
        ctx.drawImage(sheet, frame * fw, spec.row * fh, fw, fh, -drawW / 2, -drawH + 10, drawW, drawH);
        ctx.restore();
      }

      // Hero overhead HP + Barrier + Mana compact bars
      const bw = 74;
      const bx = h.x - bw / 2;
      const by = h.y - 108;
      ctx.fillStyle = "rgba(0,0,0,0.75)";
      ctx.fillRect(bx - 1, by - 1, bw + 2, 13);
      // HP
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(bx, by, bw * clamp(h.hp / Math.max(1, h.maxHp), 0, 1), 6);
      // Barrier overlay
      if (h.barrier > 0) {
        ctx.fillStyle = "#60a5fa";
        ctx.fillRect(bx, by, bw * clamp(h.barrier / Math.max(1, h.maxHp), 0, 1), 3);
      }
      // Mana
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(bx, by + 7, bw * clamp(h.mana / Math.max(1, h.maxMana), 0, 1), 4);
    }

    drawEnemy(ctx, e, time, focusId) {
      // Ground shadow
      ctx.fillStyle = "rgba(0,0,0,0.46)";
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 3, e.size * 0.30, e.size * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Magic / Rare / Ally Haste Aura Ring
      if (e.rarity === "rare" || e.allyHasteAura) {
        ctx.save();
        ctx.strokeStyle = e.rarity === "rare" ? "#facc15" : "#818cf8";
        ctx.lineWidth = e.rarity === "rare" ? 3 : 2;
        const pulse = 1 + Math.sin(time * 6) * 0.08;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 3, e.size * 0.42 * pulse, e.size * 0.16 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.rarity === "magic") {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.78)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 3, e.size * 0.35, e.size * 0.13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Focused target crosshair!
      if (e.id === focusId) {
        ctx.save();
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(e.x, e.y - e.size * 0.42, e.size * 0.36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw sprite (Boss APNG/image vs 5-frame Enemy Strip!)
      ctx.save();
      ctx.translate(e.x, e.y);
      if (e.chillTimer > 0) ctx.filter = "hue-rotate(155deg) saturate(1.4) brightness(1.1)";
      if (e.hitFlash > 0) ctx.filter = "brightness(2.3)";

      if (e.rarity === "boss" && e.bossData) {
        const src = e.anim === "attack" ? e.bossData.attack : e.anim === "hurt" ? e.bossData.hurt : e.bossData.idle;
        const img = this.getImg(src);
        if (img && img.complete && img.naturalWidth > 0) {
          const aspect = img.naturalWidth / img.naturalHeight;
          const dh = e.size;
          const dw = dh * aspect;
          ctx.drawImage(img, -dw / 2, -dh + 14, dw, dh);
        }
      } else {
        const st = e.anim === "attack" ? "attack" : e.anim === "hurt" ? "hurt" : e.anim === "special" ? "special" : "idle";
        const strip = this.getImg(`img/enemies/animated/${e.key}_${st}.png`);
        if (strip && strip.complete && strip.naturalWidth > 0) {
          const frames = Math.max(1, Math.round(strip.naturalWidth / 256));
          const fw = strip.naturalWidth / frames;
          const fh = strip.naturalHeight;
          const fps = st === "attack" ? 13 : 8;
          const frame = Math.floor(e.animTimer * fps) % frames;
          // Enemy strips naturally face LEFT; flip if facing right!
          if (e.facing > 0) ctx.scale(-1, 1);
          ctx.drawImage(strip, frame * fw, 0, fw, fh, -e.size / 2, -e.size + 14, e.size, e.size);
        }
      }
      ctx.restore();

      // Overhead HP / ES bar & Rare Mods
      if (e.rarity !== "boss") {
        const bw = e.rarity === "rare" ? 72 : e.rarity === "magic" ? 56 : 44;
        const bx = e.x - bw / 2;
        const by = e.y - e.size * 0.86;
        ctx.fillStyle = "rgba(0,0,0,0.75)";
        ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
        ctx.fillStyle = e.rarity === "rare" ? "#facc15" : e.rarity === "magic" ? "#38bdf8" : "#ef4444";
        ctx.fillRect(bx, by, bw * clamp(e.hp / Math.max(1, e.maxHp), 0, 1), 5);
        if (e.es > 0) {
          ctx.fillStyle = "#93c5fd";
          ctx.fillRect(bx, by - 3, bw * clamp(e.es / Math.max(1, e.maxEs), 0, 1), 2.5);
        }

        // Compact status dots above HP bar
        let badgeX = bx;
        if (e.burnTimer > 0) { ctx.fillStyle = "#fb923c"; ctx.fillRect(badgeX, by - 8, 6, 4); badgeX += 8; }
        if (e.chillTimer > 0) { ctx.fillStyle = "#67e8f9"; ctx.fillRect(badgeX, by - 8, 6, 4); badgeX += 8; }
        if (e.poisonStacks > 0) { ctx.fillStyle = "#4ade80"; ctx.fillRect(badgeX, by - 8, 6, 4); badgeX += 8; }
        if (e.stunTimer > 0) { ctx.fillStyle = "#fde047"; ctx.fillRect(badgeX, by - 8, 6, 4); }

        // Rare Champion Archnemesis tags!
        if (e.rarity === "rare") {
          ctx.save();
          ctx.font = 'bold 13px "VT323", monospace';
          ctx.textAlign = "center";
          ctx.fillStyle = "#fef08a";
          ctx.strokeStyle = "#000";
          ctx.lineWidth = 3;
          const tagText = e.mods.map((m) => m.name).join(" • ");
          ctx.strokeText(tagText, e.x, by - 11);
          ctx.fillText(tagText, e.x, by - 11);
          ctx.restore();
        }
      }
    }

    drawCorpse(ctx, c) {
      const pct = 1 - clamp(c.life / c.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = clamp((c.life / c.maxLife) * 1.4, 0, 1);
      ctx.translate(c.x, c.y);
      if (c.bossData) {
        const img = this.getImg(c.bossData.hurt || c.bossData.idle);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, -c.size / 2, -c.size + 14, c.size, c.size);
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

    drawLootDrop(ctx, d, time) {
      const drawY = d.y - d.z;
      // Vertical PoE Light Beam!
      const beamGrad = ctx.createLinearGradient(d.x, drawY, d.x, drawY - d.beamHeight);
      beamGrad.addColorStop(0, d.color);
      beamGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.save();
      ctx.globalAlpha = 0.42 + Math.sin(time * 7 + d.id) * 0.14;
      ctx.fillStyle = beamGrad;
      ctx.fillRect(d.x - 7, drawY - d.beamHeight, 14, d.beamHeight);
      ctx.restore();

      // Glowing loot orb on floor
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, drawY - 4, d.kind === "gold" ? 5 : 8, 0, Math.PI * 2);
      ctx.fill();

      // PoE Floor Label Plate
      ctx.save();
      ctx.font = 'bold 14px "VT323", monospace';
      const tw = ctx.measureText(d.label).width + 12;
      ctx.fillStyle = "rgba(10, 10, 18, 0.86)";
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 1.5;
      ctx.fillRect(d.x - tw / 2, drawY - 30, tw, 18);
      ctx.strokeRect(d.x - tw / 2, drawY - 30, tw, 18);
      ctx.fillStyle = d.color;
      ctx.textAlign = "center";
      ctx.fillText(d.label, d.x, drawY - 16);
      ctx.restore();
    }

    drawBossBar(ctx, boss) {
      const w = 440;
      const x = CANVAS_W / 2 - w / 2;
      const y = 14;
      ctx.save();
      ctx.fillStyle = "rgba(12, 8, 22, 0.88)";
      ctx.strokeStyle = boss.bossData?.color || "#f59e0b";
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, w, 28);
      ctx.strokeRect(x, y, w, 28);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(x + 3, y + 3, (w - 6) * clamp(boss.hp / Math.max(1, boss.maxHp), 0, 1), 22);
      ctx.fillStyle = "#fff";
      ctx.font = 'bold 19px "VT323", monospace';
      ctx.textAlign = "center";
      ctx.fillText(`☠️ ${boss.name}  —  ${Math.round(boss.hp)} / ${boss.maxHp} HP`, CANVAS_W / 2, y + 20);
      ctx.restore();
    }

    drawProjectile(ctx, p) {
      ctx.save();
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawLightningBolt(ctx, b) {
      const alpha = clamp(b.life / b.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      const segs = 5;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const jx = b.x1 + (b.x2 - b.x1) * t + (Math.random() - 0.5) * 20;
        const jy = b.y1 + (b.y2 - b.y1) * t + (Math.random() - 0.5) * 20;
        ctx.lineTo(jx, jy);
      }
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    }

    drawParticle(ctx, pt) {
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.kind === "ring") {
        const pct = 1 - alpha;
        const r = pt.radius + (pt.maxRadius - pt.radius) * pct;
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 4 * alpha + 1;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r, r * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === "slash") {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 7 * alpha;
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        const startA = pt.facing > 0 ? -1.1 : Math.PI - 1.1;
        const endA = pt.facing > 0 ? 1.1 : Math.PI + 1.1;
        ctx.arc(pt.x, pt.y, pt.radius, startA, endA);
        ctx.stroke();
      } else if (pt.kind === "dot") {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx.restore();
    }
  }

  // =========================================================================
  // BROWSER UI CONTROLLER (Mounts inside .blok-walki + Modals + Hotkeys)
  // =========================================================================
  class PoeAutobattlerApp {
    constructor(bridge) {
      this.bridge = bridge;
      this.engine = new PoeHordeEngine(bridge);
      this.renderer = null;
      this.rafId = null;
      this.lastTs = 0;
      this.linkDrawerOpen = false;
      this.mapDeviceOpen = false;
      this.mount();
    }

    mount() {
      const main = document.querySelector(".blok-walki");
      if (!main) return;

      document.body.classList.add("poe-autobattler-active");
      // Unlock Hideout Blacksmith Crafting Bench immediately in PoE Autobattler mode!
      if (this.bridge?.unlockBlacksmith) this.bridge.unlockBlacksmith();

      // Hide legacy turn-based nodes cleanly (keep them in DOM for compatibility)
      main.querySelectorAll(".obrazki, .battlefield-enemies, #solo-enemy-intent, .combat-effect, .enemy-statuses, .ataki, .weapon-charge, #enemy-floating-dmg")
        .forEach((el) => el.classList.add("poe-legacy-hidden"));

      // Build Arena Shell
      const rootEl = document.createElement("section");
      rootEl.id = "poe-arena-shell";
      rootEl.className = "poe-arena-shell";
      rootEl.innerHTML = `
        <header class="poe-top-hud">
          <div class="poe-hud-left">
            <span id="poe-biome-badge" class="poe-biome-badge">T1 • Tron Kości</span>
            <span id="poe-portals-badge" class="poe-portals-badge" title="Pozostałe Portale Mapy">🌀🌀🌀</span>
            <span id="poe-mods-summary" class="poe-mods-summary">IIQ +0% • Paczki 100%</span>
          </div>
          <div class="poe-progress-wrap" title="Postęp oczyszczania mapy (100% = Boss Mapy)">
            <div class="poe-progress-fill" id="poe-progress-fill"></div>
            <span class="poe-progress-label" id="poe-progress-label">0% — Horda</span>
          </div>
          <div class="poe-hud-right">
            <span id="poe-dps-badge" class="poe-dps-badge" title="Obrażenia na sekundę">DPS: 0</span>
            <button type="button" id="poe-filter-btn" class="poe-mini-btn" title="Filtr Łupu (Auto-Przetop na Yangi)">♻️ Common</button>
            <button type="button" id="poe-speed-btn" class="poe-mini-btn" title="Prędkość gry">1x</button>
            <button type="button" id="poe-pause-btn" class="poe-mini-btn" title="Pauza (P)">⏸</button>
            <button type="button" id="poe-map-device-btn" class="poe-mini-btn poe-btn-gold" title="Urządzenie Mapujące: Alch & Go / Wybór Tieru">🎲 Mapy</button>
          </div>
        </header>

        <div class="poe-canvas-stage">
          <canvas id="poe-horde-canvas" width="${CANVAS_W}" height="${CANVAS_H}"></canvas>
          <div id="poe-arena-overlay" class="poe-arena-overlay hidden"></div>
        </div>

        <footer class="poe-bottom-dock">
          <div class="poe-active-levers">
            <button type="button" id="poe-btn-guard" class="poe-lever-btn poe-lever-guard" title="Aktywna Garda & Fala Kontry (SPACJA)">
              <img src="img/icons/ui/attack_block.png" alt="Garda" />
              <div class="poe-lever-meta">
                <strong>GARDA</strong>
                <span id="poe-guard-cd">GOTOWE</span>
              </div>
              <kbd>SPACJA</kbd>
            </button>
            <button type="button" id="poe-btn-lifeflask" class="poe-lever-btn poe-lever-life" title="Flaszka Życia — ładuje się zabijaniem mobów! (H)">
              <img src="img/icons/potions/healpot.png" alt="Flaszka Życia" />
              <div class="poe-flask-bar"><span id="poe-life-charge-fill"></span></div>
              <div class="poe-lever-meta">
                <strong>ŻYCIE</strong>
                <span id="poe-life-charge-txt">100%</span>
              </div>
              <kbd>H</kbd>
            </button>
            <button type="button" id="poe-btn-quicksilver" class="poe-lever-btn poe-lever-quick" title="Flaszka Szybkości (+50% APS na 5.5s — ładuje się zabijaniem! Klawisz Q)">
              <img src="img/icons/potions/manapot.png" alt="Flaszka Szybkości" />
              <div class="poe-flask-bar"><span id="poe-quick-charge-fill"></span></div>
              <div class="poe-lever-meta">
                <strong>TEMPO</strong>
                <span id="poe-quick-charge-txt">100%</span>
              </div>
              <kbd>Q</kbd>
            </button>
            <button type="button" id="poe-btn-belt1" class="poe-lever-btn poe-lever-belt" title="Pas Alchemiczny 1 (Klawisz 4)">
              <span class="poe-belt-ico" id="poe-belt1-ico">＋</span>
              <div class="poe-lever-meta">
                <strong>PAS 1</strong>
                <span id="poe-belt1-name">Pusty</span>
              </div>
              <kbd>4</kbd>
            </button>
            <button type="button" id="poe-btn-belt2" class="poe-lever-btn poe-lever-belt" title="Pas Alchemiczny 2 (Klawisz 5)">
              <span class="poe-belt-ico" id="poe-belt2-ico">＋</span>
              <div class="poe-lever-meta">
                <strong>PAS 2</strong>
                <span id="poe-belt2-name">Pusty</span>
              </div>
              <kbd>5</kbd>
            </button>
          </div>

          <div class="poe-links-strip">
            <div id="poe-links-mini" class="poe-links-mini"></div>
            <button type="button" id="poe-open-links-btn" class="poe-links-btn" title="Konfiguruj Silnik Linków i Klejnoty PoE (Klawisz L)">
              <img src="img/icons/gems/prototype/trigger.png" alt="Linki" />
              <span>LINKI [L]</span>
            </button>
          </div>
        </footer>
      `;
      main.appendChild(rootEl);

      // Build Link Engine Drawer Modal
      const linkModal = document.createElement("div");
      linkModal.id = "poe-links-modal";
      linkModal.className = "dungeon-modal hidden";
      linkModal.innerHTML = `
        <div class="dungeon-modal-overlay" data-close-links="1"></div>
        <div class="dungeon-modal-dialog poe-modal-dialog">
          <div class="dungeon-modal-header">
            <h2 class="dungeon-modal-title">💎 SILNIK LINKÓW — WYZWALACZE & KLEJNOTY</h2>
            <p class="dungeon-modal-subtitle">Programuj auto-skille jak w Path of Exile! Nowe klejnoty i wyższe Tiery (T1–T3) wypadają z Rzadkich Czempionów, Wyłomów i Bossów.</p>
            <button type="button" class="poe-modal-close" data-close-links="1">✕</button>
          </div>
          <div id="poe-links-editor" class="poe-links-editor"></div>
        </div>
      `;
      document.body.appendChild(linkModal);

      // Build Map Device Modal (Alch & Go / Vaal / Tier Select)
      const mapModal = document.createElement("div");
      mapModal.id = "poe-map-modal";
      mapModal.className = "dungeon-modal hidden";
      mapModal.innerHTML = `
        <div class="dungeon-modal-overlay" data-close-map="1"></div>
        <div class="dungeon-modal-dialog poe-modal-dialog">
          <div class="dungeon-modal-header">
            <h2 class="dungeon-modal-title">🗺️ URZĄDZENIE MAPUJĄCE — ALCH & GO</h2>
            <p class="dungeon-modal-subtitle">Wybierz Tier mapy, dorzuć modyfikatory Alchemii lub Skaz Mapę (Vaal!) dla gigantycznych paczek i łupu.</p>
            <button type="button" class="poe-modal-close" data-close-map="1">✕</button>
          </div>
          <div id="poe-map-device-body" class="poe-map-device-body"></div>
        </div>
      `;
      document.body.appendChild(mapModal);

      this.canvas = document.querySelector("#poe-horde-canvas");
      this.renderer = new PoeCanvasRenderer(this.canvas, this.engine);

      this.bindEvents();
      this.renderLinksStrip();
      this.engine.startMap(this.engine.tier, false);
      this.startLoop();
    }

    bindEvents() {
      this.canvas.addEventListener("click", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
        const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
        this.engine.handleArenaClick(cx, cy);
      });

      document.querySelector("#poe-btn-guard")?.addEventListener("click", () => this.engine.triggerGuard());
      document.querySelector("#poe-btn-lifeflask")?.addEventListener("click", () => this.engine.useLifeFlask());
      document.querySelector("#poe-btn-quicksilver")?.addEventListener("click", () => this.engine.useQuicksilverFlask());
      document.querySelector("#poe-btn-belt1")?.addEventListener("click", () => this.engine.useBeltFlask(0));
      document.querySelector("#poe-btn-belt2")?.addEventListener("click", () => this.engine.useBeltFlask(1));

      document.querySelector("#poe-speed-btn")?.addEventListener("click", () => {
        this.engine.speed = this.engine.speed === 1 ? 1.5 : this.engine.speed === 1.5 ? 2 : 1;
        this.updateTopHud();
      });
      document.querySelector("#poe-pause-btn")?.addEventListener("click", () => this.togglePause());
      document.querySelector("#poe-filter-btn")?.addEventListener("click", () => {
        const order = ["off", "common", "rare"];
        this.engine.lootFilter = order[(order.indexOf(this.engine.lootFilter) + 1) % order.length];
        this.engine.savePersisted();
        this.updateTopHud();
      });

      document.querySelector("#poe-open-links-btn")?.addEventListener("click", () => this.openLinksModal());
      document.querySelector("#poe-map-device-btn")?.addEventListener("click", () => this.openMapDevice());
      document.querySelector("#poe-links-modal")?.addEventListener("click", (e) => {
        if (e.target.dataset.closeLinks) this.closeLinksModal();
      });
      document.querySelector("#poe-map-modal")?.addEventListener("click", (e) => {
        if (e.target.dataset.closeMap) this.closeMapDevice();
      });

      // Also wire top-bar "MAPA" button to open PoE Map Device!
      const topMapBtn = document.querySelector("#dungeon-map-btn");
      if (topMapBtn) {
        topMapBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.openMapDevice();
        }, true);
      }

      // Engine Events -> Overlays
      this.engine.on("altar_opened", (altar) => this.renderAltarOverlay(altar));
      this.engine.on("altar_closed", () => this.hideOverlay());
      this.engine.on("portal_lost", (info) => this.renderPortalOverlay(info));
      this.engine.on("portal_reentered", () => this.hideOverlay());
      this.engine.on("map_complete", (info) => this.renderMapCompleteOverlay(info));
      this.engine.on("map_failed", (info) => this.renderMapFailedOverlay(info));
      this.engine.on("map_started", () => {
        this.hideOverlay();
        this.updateTopHud();
      });
      this.engine.on("gems_changed", () => {
        this.renderLinksStrip();
        if (this.linkDrawerOpen) this.renderLinksEditor();
      });
      this.engine.on("mods_changed", () => {
        this.updateTopHud();
        if (this.mapDeviceOpen) this.renderMapDeviceBody();
      });
    }

    handleKeydown(e) {
      if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        if (this.engine.state === "portal_pause") {
          this.engine.reenterThroughPortal();
        } else {
          this.engine.triggerGuard();
        }
        return true;
      }
      if (e.key === "h" || e.key === "H") {
        e.preventDefault();
        this.engine.useLifeFlask();
        return true;
      }
      if (e.key === "q" || e.key === "Q") {
        e.preventDefault();
        this.engine.useQuicksilverFlask();
        return true;
      }
      if (e.key === "4") {
        e.preventDefault();
        this.engine.useBeltFlask(0);
        return true;
      }
      if (e.key === "5") {
        e.preventDefault();
        this.engine.useBeltFlask(1);
        return true;
      }
      if (e.key === "l" || e.key === "L") {
        e.preventDefault();
        this.linkDrawerOpen ? this.closeLinksModal() : this.openLinksModal();
        return true;
      }
      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        this.mapDeviceOpen ? this.closeMapDevice() : this.openMapDevice();
        return true;
      }
      if (e.key === "p" || e.key === "P") {
        e.preventDefault();
        this.togglePause();
        return true;
      }
      if (e.key === "Escape") {
        if (this.linkDrawerOpen) { this.closeLinksModal(); return true; }
        if (this.mapDeviceOpen) { this.closeMapDevice(); return true; }
      }
      if (["1", "2", "3", "b", "B", "Tab"].includes(e.key)) {
        // Consume legacy turn-based keys cleanly so they don't trigger old walka()
        if (e.key === "b" || e.key === "B") {
          e.preventDefault();
          this.engine.triggerGuard();
        }
        return true;
      }
      return false;
    }

    togglePause() {
      if (this.engine.state === "running") {
        this.engine.state = "paused";
      } else if (this.engine.state === "paused") {
        this.engine.state = "running";
      }
      this.updateTopHud();
    }

    hideOverlay() {
      const ov = document.querySelector("#poe-arena-overlay");
      if (ov) {
        ov.classList.add("hidden");
        ov.innerHTML = "";
      }
    }

    renderAltarOverlay(altar) {
      const ov = document.querySelector("#poe-arena-overlay");
      if (!ov) return;
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="poe-overlay-card poe-altar-card">
          <div class="poe-overlay-kicker">⏳ CZAS SPOWOLNIONY — ZDARZENIE NA MAPIE</div>
          <h3>Wybierz Swoje Ryzyko</h3>
          <div class="poe-altar-grid">
            ${altar.choices.map((c) => `
              <button type="button" class="poe-altar-choice" data-choice="${c.id}" style="--accent:${c.color}">
                <span class="poe-altar-badge">${c.icon} ${c.badge}</span>
                <strong>${c.title}</strong>
                <div class="poe-altar-risk">⚠️ ${c.risk}</div>
                <div class="poe-altar-reward">✨ ${c.reward}</div>
              </button>
            `).join("")}
          </div>
        </div>
      `;
      ov.querySelectorAll("[data-choice]").forEach((btn) => {
        btn.addEventListener("click", () => this.engine.chooseAltar(btn.dataset.choice));
      });
    }

    renderPortalOverlay(info) {
      const ov = document.querySelector("#poe-arena-overlay");
      if (!ov) return;
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="poe-overlay-card poe-portal-card">
          <div class="poe-overlay-kicker">💀 POLEGŁEŚ NA MAPIE TIER ${info.tier}</div>
          <h3>Pozostało Portali: ${"🌀".repeat(info.portalsLeft)} (${info.portalsLeft}/3)</h3>
          <p>Nie tracisz postaci ani ekwipunku! Możesz teraz ulepszyć sprzęt w Kuźni, kupić mikstury, rozdać Astrologię lub zmienić Linki przed powrotem.</p>
          <div class="poe-overlay-actions">
            <button type="button" class="poe-action-primary" id="poe-reenter-btn">🌀 WRÓĆ PRZEZ PORTAL [SPACJA]</button>
            <button type="button" class="poe-action-secondary" id="poe-portal-links-btn">💎 Zmień Linki</button>
            <button type="button" class="poe-action-secondary" id="poe-portal-forge-btn">🔨 Kuźnia</button>
          </div>
        </div>
      `;
      ov.querySelector("#poe-reenter-btn")?.addEventListener("click", () => this.engine.reenterThroughPortal());
      ov.querySelector("#poe-portal-links-btn")?.addEventListener("click", () => this.openLinksModal());
      ov.querySelector("#poe-portal-forge-btn")?.addEventListener("click", () => this.bridge?.blacksmithModal?.open?.());
    }

    renderMapCompleteOverlay(info) {
      const ov = document.querySelector("#poe-arena-overlay");
      if (!ov) return;
      const nextTier = info.tier + 1;
      const nextBiome = this.engine.getBiome(nextTier);
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="poe-overlay-card poe-victory-card">
          <div class="poe-overlay-kicker">🏆 MAPA TIER ${info.tier} OCZYSZCZONA!</div>
          <h3>+1 Wolny Punkt Statystyk • Zabitych: ${info.kills} • Rekord DPS: ${info.bestDps}</h3>
          <p>Następna strefa: <strong>Tier ${nextTier} — ${nextBiome.name}</strong> (${nextBiome.subtitle})</p>
          <div class="poe-overlay-actions">
            <button type="button" class="poe-action-primary" id="poe-next-tier-btn">⚔️ NASTĘPNY TIER (T${nextTier})</button>
            <button type="button" class="poe-action-gold" id="poe-alch-next-btn">🎲 ALCH & GO (T${nextTier})</button>
            <button type="button" class="poe-action-secondary" id="poe-repeat-tier-btn">🔁 Powtórz T${info.tier}</button>
          </div>
        </div>
      `;
      ov.querySelector("#poe-next-tier-btn")?.addEventListener("click", () => this.engine.startMap(nextTier, false));
      ov.querySelector("#poe-alch-next-btn")?.addEventListener("click", () => {
        this.engine.tier = nextTier;
        this.engine.mapMods = [];
        this.engine.corrupted = false;
        this.openMapDevice();
      });
      ov.querySelector("#poe-repeat-tier-btn")?.addEventListener("click", () => this.engine.startMap(info.tier, false));
    }

    renderMapFailedOverlay(info) {
      const ov = document.querySelector("#poe-arena-overlay");
      if (!ov) return;
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="poe-overlay-card poe-portal-card">
          <div class="poe-overlay-kicker">🚫 WSZYSTKIE 3 PORTALE UTRACONE</div>
          <h3>Mapa Tier ${info.tier} Zamknięta</h3>
          <p>Zachowujesz cały ekwipunek, Yangi, Klejnoty i Astrologię! Podkręć build w Kuźni lub Sklepie i spróbuj ponownie (albo podfarm niższy Tier).</p>
          <div class="poe-overlay-actions">
            <button type="button" class="poe-action-primary" id="poe-retry-same-btn">🔁 Spróbuj ponownie T${info.tier}</button>
            ${info.tier > 1 ? `<button type="button" class="poe-action-secondary" id="poe-farm-lower-btn">⬇️ Farma T${info.tier - 1}</button>` : ""}
            <button type="button" class="poe-action-secondary" id="poe-fail-forge-btn">🔨 Kuźnia</button>
          </div>
        </div>
      `;
      ov.querySelector("#poe-retry-same-btn")?.addEventListener("click", () => this.engine.startMap(info.tier, false));
      ov.querySelector("#poe-farm-lower-btn")?.addEventListener("click", () => this.engine.startMap(info.tier - 1, false));
      ov.querySelector("#poe-fail-forge-btn")?.addEventListener("click", () => this.bridge?.blacksmithModal?.open?.());
    }

    openLinksModal() {
      this.linkDrawerOpen = true;
      if (this.engine.state === "running") {
        this._wasRunningBeforeModal = true;
        this.engine.state = "paused";
      }
      this.renderLinksEditor();
      document.querySelector("#poe-links-modal")?.classList.remove("hidden");
    }

    closeLinksModal() {
      this.linkDrawerOpen = false;
      document.querySelector("#poe-links-modal")?.classList.add("hidden");
      if (this._wasRunningBeforeModal && this.engine.state === "paused") {
        this.engine.state = "running";
      }
      this._wasRunningBeforeModal = false;
      this.renderLinksStrip();
    }

    renderLinksStrip() {
      const el = document.querySelector("#poe-links-mini");
      if (!el) return;
      el.innerHTML = this.engine.links.map((link, idx) => {
        const sk = LINK_SKILLS[link.skillId];
        const tr = GEMS[link.triggerId];
        const dl = GEMS[link.deliveryId];
        const py = GEMS[link.payoffId];
        const active = (this.engine.time - link.lastProcAt) < 0.35;
        return `
          <div class="poe-link-chip ${active ? "procced" : ""}" data-open-link="${idx}" title="${sk.name}: ${tr.name} + ${dl.name} + ${py.name}">
            <img src="${sk.icon}" alt="${sk.name}" class="poe-link-skill-ico" />
            <span class="poe-link-dots">
              <i style="background:${tr.color}"></i>
              <i style="background:${dl.color}"></i>
              <i style="background:${py.color}"></i>
            </span>
          </div>
        `;
      }).join("");
      el.querySelectorAll("[data-open-link]").forEach((chip) => {
        chip.addEventListener("click", () => this.openLinksModal());
      });
    }

    renderLinksEditor() {
      const container = document.querySelector("#poe-links-editor");
      if (!container) return;
      const ownedBySlot = (slot) => Object.values(GEMS).filter((g) => g.slot === slot && (this.engine.ownedGems[g.id] || 0) > 0);
      const allSkills = Object.values(LINK_SKILLS);

      container.innerHTML = this.engine.links.map((link, idx) => {
        const sk = LINK_SKILLS[link.skillId];
        const tr = GEMS[link.triggerId];
        const dl = GEMS[link.deliveryId];
        const py = GEMS[link.payoffId];
        const trT = this.engine.ownedGems[link.triggerId] || 1;
        const dlT = this.engine.ownedGems[link.deliveryId] || 1;
        const pyT = this.engine.ownedGems[link.payoffId] || 1;
        return `
          <div class="poe-link-row">
            <div class="poe-link-row-head">
              <img src="${sk.icon}" alt="${sk.name}" />
              <strong>Łańcuch #${idx + 1}</strong>
              <select data-link-idx="${idx}" data-field="skillId">
                ${allSkills.map((s) => `<option value="${s.id}" ${s.id === link.skillId ? "selected" : ""}>${s.name} (${s.manaCost} MP)</option>`).join("")}
              </select>
            </div>
            <div class="poe-link-sockets">
              <label class="poe-socket-box" style="--scol:${tr.color}">
                <span class="poe-socket-lbl"><img src="${tr.icon}" /> WYZWALACZ [T${trT}]</span>
                <select data-link-idx="${idx}" data-field="triggerId">
                  ${ownedBySlot("trigger").map((g) => `<option value="${g.id}" ${g.id === link.triggerId ? "selected" : ""}>${g.name} [T${this.engine.ownedGems[g.id]}]</option>`).join("")}
                </select>
                <small>${tr.desc(trT)}</small>
              </label>
              <span class="poe-socket-link">══</span>
              <label class="poe-socket-box" style="--scol:${dl.color}">
                <span class="poe-socket-lbl"><img src="${dl.icon}" /> DOSTAWA [T${dlT}]</span>
                <select data-link-idx="${idx}" data-field="deliveryId">
                  ${ownedBySlot("delivery").map((g) => `<option value="${g.id}" ${g.id === link.deliveryId ? "selected" : ""}>${g.name} [T${this.engine.ownedGems[g.id]}]</option>`).join("")}
                </select>
                <small>${dl.desc(dlT)}</small>
              </label>
              <span class="poe-socket-link">══</span>
              <label class="poe-socket-box" style="--scol:${py.color}">
                <span class="poe-socket-lbl"><img src="${py.icon}" /> REAKCJA [T${pyT}]</span>
                <select data-link-idx="${idx}" data-field="payoffId">
                  ${ownedBySlot("payoff").map((g) => `<option value="${g.id}" ${g.id === link.payoffId ? "selected" : ""}>${g.name} [T${this.engine.ownedGems[g.id]}]</option>`).join("")}
                </select>
                <small>${py.desc(pyT)}</small>
              </label>
            </div>
          </div>
        `;
      }).join("") + `
        <div class="poe-gem-collection">
          <strong>Kolekcja Klejnotów (${Object.keys(this.engine.ownedGems).length}/${Object.keys(GEMS).length}):</strong>
          <div class="poe-gem-chips">
            ${Object.values(GEMS).map((g) => {
              const t = this.engine.ownedGems[g.id] || 0;
              return `<span class="poe-gem-pill ${t ? "owned" : "locked"}" style="--gcol:${g.color}" title="${g.desc(Math.max(1, t))}">
                <img src="${g.icon}" /> ${g.name} ${t ? `[T${t}]` : "🔒"}
              </span>`;
            }).join("")}
          </div>
        </div>
      `;

      container.querySelectorAll("select[data-link-idx]").forEach((sel) => {
        sel.addEventListener("change", () => {
          const idx = Number(sel.dataset.linkIdx);
          const field = sel.dataset.field;
          this.engine.links[idx][field] = sel.value;
          this.engine.savePersisted();
          this.renderLinksEditor();
          this.renderLinksStrip();
        });
      });
    }

    openMapDevice() {
      this.mapDeviceOpen = true;
      if (this.engine.state === "running") {
        this._wasRunningBeforeMap = true;
        this.engine.state = "paused";
      }
      this.renderMapDeviceBody();
      document.querySelector("#poe-map-modal")?.classList.remove("hidden");
    }

    closeMapDevice() {
      this.mapDeviceOpen = false;
      document.querySelector("#poe-map-modal")?.classList.add("hidden");
      if (this._wasRunningBeforeMap && this.engine.state === "paused") {
        this.engine.state = "running";
      }
      this._wasRunningBeforeMap = false;
    }

    renderMapDeviceBody() {
      const body = document.querySelector("#poe-map-device-body");
      if (!body) return;
      const eng = this.engine;
      const biome = eng.getBiome();
      const totals = eng.getMapTotals();
      const alchCost = 25 + eng.tier * 18;
      const vaalCost = 60 + eng.tier * 32;
      const maxSelectable = Math.max(eng.highestTier, eng.tier);

      body.innerHTML = `
        <div class="poe-map-tiers">
          ${Array.from({ length: Math.min(12, maxSelectable) }, (_, i) => i + 1).map((t) => {
            const bm = eng.getBiome(t);
            return `<button type="button" class="poe-tier-pill ${t === eng.tier ? "active" : ""}" data-select-tier="${t}">
              T${t} • ${bm.name}
            </button>`;
          }).join("")}
        </div>
        <div class="poe-map-preview">
          <img src="${biome.bg}" alt="${biome.name}" class="poe-map-thumb" />
          <div class="poe-map-meta">
            <h3>Tier ${eng.tier} — ${biome.name} ${eng.corrupted ? '<span class="poe-corrupted-tag">SKAZONA</span>' : ""}</h3>
            <p>Boss Mapy: <strong>${biome.boss.name}</strong> • Wielkość Paczek: <strong>${Math.round(totals.packMul * 100)}%</strong> • Ilość Łupu (IIQ): <strong>+${totals.iiq}%</strong> • Rzadkość (IIR): <strong>+${totals.iir}%</strong></p>
            <div class="poe-map-mod-list">
              ${eng.mapMods.length === 0
                ? `<span class="poe-mod-empty">Czysta Biała Mapa (kliknij Alch, aby dorzucić hordy i łup!)</span>`
                : eng.mapMods.map((m) => `<span class="poe-mod-tag" style="border-color:${m.color};color:${m.color}">${m.name}: ${m.desc}</span>`).join("")}
            </div>
            <div class="poe-map-craft-btns">
              <button type="button" id="poe-alch-btn" class="poe-action-gold" ${eng.corrupted ? "disabled" : ""}>🎲 ALCH MAPY (${alchCost} 🪙)</button>
              <button type="button" id="poe-vaal-btn" class="poe-action-vaal" ${eng.corrupted ? "disabled" : ""}>🩸 SKAŹ VAAL (${vaalCost} 🪙)</button>
              <button type="button" id="poe-launch-map-btn" class="poe-action-primary">⚔️ OTWÓRZ PORTALE I WALCZ!</button>
            </div>
            <div id="poe-map-feedback" class="poe-map-feedback"></div>
          </div>
        </div>
      `;

      body.querySelectorAll("[data-select-tier]").forEach((btn) => {
        btn.addEventListener("click", () => {
          eng.tier = Number(btn.dataset.selectTier);
          eng.mapMods = [];
          eng.corrupted = false;
          this.renderMapDeviceBody();
        });
      });
      body.querySelector("#poe-alch-btn")?.addEventListener("click", () => {
        const res = eng.alchMap();
        const fb = body.querySelector("#poe-map-feedback");
        if (!res.ok && fb) fb.textContent = res.reason;
      });
      body.querySelector("#poe-vaal-btn")?.addEventListener("click", () => {
        const res = eng.vaalMap();
        const fb = body.querySelector("#poe-map-feedback");
        if (!res.ok && fb) fb.textContent = res.reason;
      });
      body.querySelector("#poe-launch-map-btn")?.addEventListener("click", () => {
        this._wasRunningBeforeMap = false;
        this.closeMapDevice();
        eng.startMap(eng.tier, true);
      });
    }

    updateTopHud() {
      const eng = this.engine;
      const biome = eng.getBiome();
      const totals = eng.getMapTotals();
      const bEl = document.querySelector("#poe-biome-badge");
      if (bEl) bEl.textContent = `T${eng.tier} • ${biome.name}`;
      const pEl = document.querySelector("#poe-portals-badge");
      if (pEl) pEl.textContent = eng.portals > 0 ? "🌀".repeat(eng.portals) : "💀 0";
      const mEl = document.querySelector("#poe-mods-summary");
      if (mEl) mEl.textContent = `IIQ +${totals.iiq}% • Paczki ${Math.round(totals.packMul * 100)}%`;

      const fill = document.querySelector("#poe-progress-fill");
      const lbl = document.querySelector("#poe-progress-label");
      const pct = Math.min(100, Math.round(eng.mapProgress));
      if (fill) fill.style.width = `${pct}%`;
      if (lbl) lbl.textContent = eng.bossSpawned ? `☠️ BOSS MAPY (${eng.enemies.length})` : `${pct}% — Horda (${eng.enemies.length})`;

      const dpsEl = document.querySelector("#poe-dps-badge");
      if (dpsEl) dpsEl.textContent = `DPS: ${eng.getCurrentDps()}`;
      const spdBtn = document.querySelector("#poe-speed-btn");
      if (spdBtn) spdBtn.textContent = `${eng.speed}x`;
      const pauseBtn = document.querySelector("#poe-pause-btn");
      if (pauseBtn) pauseBtn.textContent = eng.state === "paused" ? "▶" : "⏸";
      const fltBtn = document.querySelector("#poe-filter-btn");
      if (fltBtn) {
        fltBtn.textContent = eng.lootFilter === "off" ? "♻️ Wył." : eng.lootFilter === "common" ? "♻️ Common" : "♻️ Com+Rare";
      }

      // Bottom levers
      const guardBtn = document.querySelector("#poe-btn-guard");
      const guardTxt = document.querySelector("#poe-guard-cd");
      if (guardBtn && guardTxt) {
        const ready = eng.hero.guardCd <= 0;
        guardBtn.classList.toggle("ready", ready);
        guardTxt.textContent = eng.hero.guardActive > 0 ? "BLOK!" : ready ? "GOTOWE" : `${eng.hero.guardCd.toFixed(1)}s`;
      }

      const lifeFill = document.querySelector("#poe-life-charge-fill");
      const lifeTxt = document.querySelector("#poe-life-charge-txt");
      const lifeBtn = document.querySelector("#poe-btn-lifeflask");
      if (lifeFill && lifeTxt) {
        lifeFill.style.width = `${Math.round(eng.hero.lifeFlaskCharges)}%`;
        lifeTxt.textContent = `${Math.round(eng.hero.lifeFlaskCharges)}%`;
        lifeBtn?.classList.toggle("ready", eng.hero.lifeFlaskCharges >= 50);
      }

      const qFill = document.querySelector("#poe-quick-charge-fill");
      const qTxt = document.querySelector("#poe-quick-charge-txt");
      const qBtn = document.querySelector("#poe-btn-quicksilver");
      if (qFill && qTxt) {
        qFill.style.width = `${Math.round(eng.hero.quicksilverCharges)}%`;
        qTxt.textContent = eng.hero.quicksilverActive > 0 ? `${eng.hero.quicksilverActive.toFixed(1)}s!` : `${Math.round(eng.hero.quicksilverCharges)}%`;
        qBtn?.classList.toggle("ready", eng.hero.quicksilverCharges >= 50);
      }

      // Belt slots
      const belt = this.bridge?.playerPotionBelt || [];
      [0, 1].forEach((idx) => {
        const pot = belt[idx];
        const ico = document.querySelector(`#poe-belt${idx + 1}-ico`);
        const nm = document.querySelector(`#poe-belt${idx + 1}-name`);
        const btn = document.querySelector(`#poe-btn-belt${idx + 1}`);
        if (ico) ico.textContent = pot ? (pot.icon || "🧪") : "＋";
        if (nm) nm.textContent = pot ? (pot.shortName || pot.name || "Eliksir").slice(0, 10) : "Pusty";
        if (btn) btn.classList.toggle("ready", Boolean(pot));
      });
    }

    startLoop() {
      const tick = (ts) => {
        if (!this.lastTs) this.lastTs = ts;
        const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
        this.lastTs = ts;

        this.engine.step(dt);
        this.renderer.render();

        this._hudTick = (this._hudTick || 0) + dt;
        if (this._hudTick >= 0.1) {
          this._hudTick = 0;
          this.updateTopHud();
          this.renderLinksStrip();
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
  }

  // Auto-boot in browser when RPG_GAME_BRIDGE is present
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const boot = () => {
      if (window.poeAutobattler) return;
      if (!document.querySelector(".blok-walki")) return;
      window.poeAutobattler = new PoeAutobattlerApp(window.RPG_GAME_BRIDGE || null);
    };
    if (document.readyState === "loading") {
      window.addEventListener("DOMContentLoaded", () => setTimeout(boot, 60));
    } else {
      setTimeout(boot, 60);
    }
  }

  return {
    CANVAS_W,
    CANVAS_H,
    BIOMES,
    ENEMY_ARCHETYPES,
    PACK_MODS,
    RARE_MODS,
    MAP_MOD_POOL,
    LINK_SKILLS,
    GEMS,
    DEFAULT_LINKS,
    PoeHordeEngine,
    PoeCanvasRenderer,
    PoeAutobattlerApp
  };
});
