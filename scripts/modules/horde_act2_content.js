/**
 * scripts/modules/horde_act2_content.js — Pełna Zawartość Aktu II („Spadek po Lichwale”, v0.9.8).
 * Odpowiada za: 15 animowanych mobów Aktu II (3×1 PNG), 6 Unikatów Bossów (Boruta/Marzanna/Kronos),
 * 3 Afiksy Map Aktu II (Wykwit Zarodników, Lustra Szronu, Dylatacja Czasu) oraz ich logikę w walce.
 * Przyjmuje: ContentCatalog, HordeData oraz instancję HordeEngine w hookach bojowych.
 * Eksportuje: window.Game.Act2Content oraz module.exports w Node/CommonJS.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.Act2Content = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

  function mkEnemy(o) {
    const sheet = `img/enemies/v3/${o.id}_sheet.png`;
    return {
      id: o.id,
      key: o.id,
      name: o.name,
      role: o.role,
      tacticalRole: o.tacticalRole,
      roleLabel: o.roleLabel,
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: [o.biome],
      desc: o.desc,
      hpMul: o.hpMul,
      dmgMul: o.dmgMul,
      speed: o.speed,
      range: o.range,
      atkCd: o.atkCd || 1.65,
      armor: o.armor || 0.06,
      size: o.size || 116,
      xp: o.xp || 20,
      hasTelegraph: Boolean(o.hasTelegraph),
      statusOnHit: o.statusOnHit || null,
      svgIcon: o.svgIcon || "skull",
      behavior: o.behavior || {},
      sprites: {
        sheet,
        idle: sheet,
        walk: sheet,
        attack: sheet,
        frameWidth: 256,
        frameHeight: 256,
        frames: 3,
        facesLeft: true,
        tint: null,
        v070AssetKey: o.id
      }
    };
  }

  // =========================================================================
  // 1. 15 DEDYKOWANYCH MOBÓW AKTU II (5 ról taktycznych × 3 biomy)
  // =========================================================================
  const ACT2_ENEMIES = Object.freeze({
    // Biom 6: Topielisko Zarazy
    mud_leecher: mkEnemy({
      id: "mud_leecher", name: "Błotny Pijawiec", biome: "amber_plague_mire",
      role: "pressure", tacticalRole: "pressure", roleLabel: "Egzekutor Presji",
      desc: "Płazi drapieżnik ignorujący grzęzawisko. Wykonuje krótki doskok z Jadem i leczy się za 15% zadanych obrażeń.",
      hpMul: 0.72, dmgMul: 0.80, speed: 126, range: 64, atkCd: 1.3, armor: 0.04, size: 108, xp: 18,
      statusOnHit: "poison", svgIcon: "poison",
      behavior: { ignoreMud: true, leapCd: 4.2, leapDist: 145, leechPct: 0.15 }
    }),
    spore_spitter: mkEnemy({
      id: "spore_spitter", name: "Grzybny Plujec", biome: "amber_plague_mire",
      role: "specialist", tacticalRole: "specialist", roleLabel: "Specjalista Biomu",
      desc: "Pluje po łuku zarodnikami zostawiającymi parujące grzybki-miny (3.5s), które wybuchają przy podejściu.",
      hpMul: 0.84, dmgMul: 0.86, speed: 82, range: 360, atkCd: 2.35, armor: 0.05, size: 118, xp: 22,
      statusOnHit: "poison", svgIcon: "poison",
      behavior: { leavesSporeMine: true, mineDuration: 3.5, mineRadius: 72, projColor: "#84cc16" }
    }),
    mire_shell_roller: mkEnemy({
      id: "mire_shell_roller", name: "Kolczasty Toczek Bagienny", biome: "amber_plague_mire",
      role: "roller", tacticalRole: "roller", roleLabel: "Turlacz",
      desc: "Turla się przez wyspy zostawiając 2.5s ślad śluzu (-25% ruchu). Zderzenie z pniem ogłusza go na 1.8s (+50% obrażeń)!",
      hpMul: 0.96, dmgMul: 0.88, speed: 94, range: 92, atkCd: 1.8, armor: 0.10, size: 120, xp: 24,
      statusOnHit: "poison", svgIcon: "poison",
      behavior: { telegraphSec: 0.52, rollSpeed: 360, rollDurationSec: 0.85, rollCooldownSec: 4.6, spinDuringRoll: true, leavesSlimeTrail: true, telegraphColor: "#84cc16" }
    }),
    root_weaver: mkEnemy({
      id: "root_weaver", name: "Tkaczka Korzeni", biome: "amber_plague_mire",
      role: "cage_architect", tacticalRole: "cage_architect", roleLabel: "Architekt Klatki",
      desc: "Przywołuje Krąg Wierzbowych Korzeni. Rozbicie segmentu klatki wyzwala kolce raniące sąsiednich wrogów!",
      hpMul: 0.90, dmgMul: 0.78, speed: 80, range: 340, atkCd: 2.6, armor: 0.06, size: 120, xp: 26,
      statusOnHit: "poison", svgIcon: "shield",
      behavior: { cageRadius: 155, cageSegments: 7, cageCooldownSec: 7.5, cageDurationSec: 6.0, cageExplodeThorns: true }
    }),
    swamp_shaman: mkEnemy({
      id: "swamp_shaman", name: "Szaman Mokradeł", biome: "amber_plague_mire",
      role: "commander", tacticalRole: "commander", roleLabel: "Dowódca Hordy",
      desc: "Aura Regeneracji (+3% Życia/s i odporność na spowolnienie dla 6 sojuszników). Śmierć tworzy leczącą kałużę Oczyszczającego Nektaru!",
      hpMul: 1.38, dmgMul: 0.92, speed: 84, range: 145, atkCd: 1.9, armor: 0.12, size: 136, xp: 34,
      hasTelegraph: true, statusOnHit: "poison", svgIcon: "crown",
      behavior: { auraRadius: 270, maxAllies: 6, regenPctPerSec: 0.03, slowImmuneAura: true, deathNectarHeal: true }
    }),

    // Biom 7: Bastion Wiecznego Szronu
    frost_shadow_wolf: mkEnemy({
      id: "frost_shadow_wolf", name: "Szronowy Wilk Cienia", biome: "eternal_frost_bastion",
      role: "pressure", tacticalRole: "pressure", roleLabel: "Egzekutor Presji",
      desc: "Atakuje w zgranych watahach, ścina zakręty oskrzydlając bohatera i nakłada przeszywający Mróz.",
      hpMul: 0.76, dmgMul: 0.84, speed: 142, range: 64, atkCd: 1.25, armor: 0.04, size: 112, xp: 20,
      statusOnHit: "chill", svgIcon: "ice",
      behavior: { packFlank: true, chillSec: 2.2 }
    }),
    crystal_sniper: mkEnemy({
      id: "crystal_sniper", name: "Krystaliczny Snajper", biome: "eternal_frost_bastion",
      role: "specialist", tacticalRole: "specialist", roleLabel: "Specjalista Biomu",
      desc: "Celuje przez 1.1s widoczną błękitną linią i strzela Lodową Włócznią, która odbija się od Kryształowych Pryzmatów!",
      hpMul: 0.82, dmgMul: 1.12, speed: 84, range: 470, atkCd: 2.9, armor: 0.06, size: 118, xp: 25,
      hasTelegraph: true, statusOnHit: "chill", svgIcon: "target",
      behavior: { sniperAimSec: 1.1, prismBounce: true, projSpeed: 540, projColor: "#38bdf8" }
    }),
    avalanche_yeti: mkEnemy({
      id: "avalanche_yeti", name: "Lawinowy Toczek Yeti", biome: "eternal_frost_bastion",
      role: "roller", tacticalRole: "roller", roleLabel: "Turlacz",
      desc: "Podczas turlania rośnie jego promień i siła! Rozbicie o Koksownik, Pryzmat lub filar ogłusza go na 1.8s (+50% obrażeń).",
      hpMul: 1.12, dmgMul: 0.96, speed: 92, range: 96, atkCd: 1.85, armor: 0.14, size: 128, xp: 28,
      statusOnHit: "chill", svgIcon: "ice",
      behavior: { telegraphSec: 0.56, rollSpeed: 345, rollDurationSec: 0.95, rollCooldownSec: 4.8, spinDuringRoll: true, growsWhileRolling: true, telegraphColor: "#38bdf8" }
    }),
    frost_sculptor: mkEnemy({
      id: "frost_sculptor", name: "Rzeźbiarz Szronu", biome: "eternal_frost_bastion",
      role: "cage_architect", tacticalRole: "cage_architect", roleLabel: "Architekt Klatki",
      desc: "Stawia Pierścień Ostrych Sopli. Każdy rozbity sopel wystrzeliwuje odłamki lodu (120 px) raniące wrogów!",
      hpMul: 0.92, dmgMul: 0.84, speed: 82, range: 350, atkCd: 2.55, armor: 0.08, size: 122, xp: 27,
      statusOnHit: "chill", svgIcon: "ice",
      behavior: { cageRadius: 158, cageSegments: 7, cageCooldownSec: 7.4, cageDurationSec: 6.0, cageIceShards: true }
    }),
    ice_guard_jarl: mkEnemy({
      id: "ice_guard_jarl", name: "Jarl Lodowej Gwardii", biome: "eternal_frost_bastion",
      role: "commander", tacticalRole: "commander", roleLabel: "Dowódca Hordy",
      desc: "Osłania 6 sojuszników Tarczą Szronu (+20% bariery). Jego śmierć wyzwala Kruszenie Mrozu na całej eskorcie!",
      hpMul: 1.48, dmgMul: 0.98, speed: 86, range: 135, atkCd: 1.9, armor: 0.18, size: 138, xp: 36,
      hasTelegraph: true, statusOnHit: "chill", svgIcon: "shield",
      behavior: { auraRadius: 270, maxAllies: 6, frostBarrierPct: 0.20, meleeThornsPct: 0.12, deathFrostShatter: true }
    }),

    // Biom 8: Złota Kancelaria Czasu
    clockwork_spider: mkEnemy({
      id: "clockwork_spider", name: "Złoty Zegarkowiec", biome: "golden_chancery_of_time",
      role: "pressure", tacticalRole: "pressure", roleLabel: "Egzekutor Presji",
      desc: "Tyka coraz szybciej — po 4.5s pościgu wykonuje Chrono-Skok (180 px) i wybucha falą złotego pyłu.",
      hpMul: 0.80, dmgMul: 0.88, speed: 136, range: 66, atkCd: 1.25, armor: 0.10, size: 112, xp: 22,
      statusOnHit: "shock", svgIcon: "clock",
      behavior: { chronoLeapSec: 4.5, chronoLeapDist: 180, chronoBurstRadius: 92 }
    }),
    debt_scribe: mkEnemy({
      id: "debt_scribe", name: "Skryba Długu", biome: "golden_chancery_of_time",
      role: "specialist", tacticalRole: "specialist", roleLabel: "Specjalista Biomu",
      desc: "Wystrzeliwuje Weksle Piętna wysysające 12% Many. Pokonanie Skryby natychmiast zwraca bohaterowi +25% Many!",
      hpMul: 0.86, dmgMul: 0.92, speed: 84, range: 390, atkCd: 2.3, armor: 0.08, size: 120, xp: 26,
      statusOnHit: "shock", svgIcon: "mana",
      behavior: { manaDrainPct: 0.12, deathManaRefundPct: 0.25, projColor: "#fbbf24" }
    }),
    brass_cog_roller: mkEnemy({
      id: "brass_cog_roller", name: "Mosiężne Koło Zębate", biome: "golden_chancery_of_time",
      role: "roller", tacticalRole: "roller", roleLabel: "Turlacz",
      desc: "Po każdym odbiciu przyspiesza +15% i zadaje Krwawienie! Zakleszczenie o Klepsydrę lub Monolit ogłusza je na 2.0s (+50% obrażeń).",
      hpMul: 1.15, dmgMul: 0.98, speed: 98, range: 96, atkCd: 1.8, armor: 0.16, size: 126, xp: 30,
      statusOnHit: "bleed", svgIcon: "bleed",
      behavior: { telegraphSec: 0.50, rollSpeed: 375, rollDurationSec: 0.95, rollCooldownSec: 4.5, spinDuringRoll: true, bounceSpeedBonus: 0.15, stunSecOnHit: 2.0, telegraphColor: "#fbbf24" }
    }),
    hourglass_warden: mkEnemy({
      id: "hourglass_warden", name: "Strażnik Klepsydry", biome: "golden_chancery_of_time",
      role: "cage_architect", tacticalRole: "cage_architect", roleLabel: "Architekt Klatki",
      desc: "Stawia Krąg Rzymskich Cyfr — w środku odnowienie zaklęć biegnie o 20% wolniej, dopóki nie wyjdziesz lub nie rozbijesz cyfry.",
      hpMul: 1.05, dmgMul: 0.88, speed: 80, range: 350, atkCd: 2.5, armor: 0.14, size: 126, xp: 30,
      statusOnHit: "shock", svgIcon: "clock",
      behavior: { cageRadius: 162, cageSegments: 7, cageCooldownSec: 7.4, cageDurationSec: 6.2, cageSlowsCdPct: 0.20 }
    }),
    eternity_auditor: mkEnemy({
      id: "eternity_auditor", name: "Audytor Wieczności", biome: "golden_chancery_of_time",
      role: "commander", tacticalRole: "commander", roleLabel: "Dowódca Hordy",
      desc: "Aura Przyspieszenia Czasu (+25% tempa dla 6 sojuszników). Śmierć wyzwala Złote Zatrzymanie Czasu unieruchamiające podwładnych na 2.0s!",
      hpMul: 1.54, dmgMul: 1.02, speed: 88, range: 145, atkCd: 1.85, armor: 0.18, size: 140, xp: 40,
      hasTelegraph: true, statusOnHit: "shock", svgIcon: "crown",
      behavior: { auraRadius: 280, maxAllies: 6, allyHasteMul: 1.25, deathTimeFreezeSec: 2.0 }
    })
  });

  // =========================================================================
  // 2. 6 UNIKATÓW BOSSÓW AKTU II (100% wg docs/NEW_LOCATIONS_CONCEPT.md)
  // =========================================================================
  const ACT2_UNIQUES = Object.freeze([
    {
      id: "boruta_alchemist_cauldron",
      name: "Kociołek Szuwarowego Alchemika",
      flavor: "Boruta warzył w nim zacier z bursztynu i paliwa kosmicznego — kto przeżył łyk, ten rozpuszczał zbroje samym spojrzeniem.",
      rarity: "Unikat", rarityKey: "unique", color: "#f97316",
      bossId: "PrinceBoruta", bossName: "Książę Boruta, Wielka Ropucha Moczaru", biomeId: "amber_plague_mire",
      dropChance: 0.30, slot: "shield", offhandType: "focus", offhandSubtype: "focus",
      icon: "img/items/act2/unique_boruta_cauldron.png", svgIcon: "poison",
      baseStats: { atk: 12, spell: 52, hp: 90, armor: 18, crit: 8, leech: 3 },
      traitIds: ["venom_bloom", "death_detonation"],
      uniquePassive: {
        id: "amber_plague_cauldron",
        name: "Bursztynowa Zaraza",
        desc: "Podnosi limit ładunków Jadu z 5 do 10. Śmierć wroga z co najmniej 4 ładunkami Jadu wywołuje wybuch Bursztynowej Zarazy (190 px), przenosi statusy i stawia wybuchowego Grzybnego Chochoła (145% Mocy Zaklęć).",
        triggerType: "on_poison_kill",
        params: { maxPoisonStacks: 10, minStacks: 4, radius: 190, effigySpellMul: 1.45 }
      }
    },
    {
      id: "boruta_bone_quiver",
      name: "Kołczan z Ości Boruty",
      flavor: "Złapany na ość z bagiennego lewiatana nie ucieknie nawet przez trzy mosty.",
      rarity: "Unikat", rarityKey: "unique", color: "#f97316",
      bossId: "PrinceBoruta", bossName: "Książę Boruta, Wielka Ropucha Moczaru", biomeId: "amber_plague_mire",
      dropChance: 0.30, slot: "shield", offhandType: "quiver", offhandSubtype: "quiver",
      icon: "img/items/act2/unique_boruta_quiver.png", svgIcon: "bow",
      baseStats: { atk: 44, spell: 18, hp: 70, armor: 14, crit: 13, leech: 3 },
      traitIds: ["ricochet_barrage", "venom_bloom"],
      uniquePassive: {
        id: "boruta_harpoon_volley",
        name: "Zatruty Harpun",
        desc: "Co 5. strzał z Łuku staje się Zatrutym Harpunem, który przebija wrogów, przyciąga ich w ciasne skupisko i wyzwala darmowy Kwasowy Wybuch (odnowienie 3.5s).",
        triggerType: "every_5th_bow_shot",
        params: { everyNShots: 5, pullRadius: 195, acidCd: 3.5, acidMul: 1.6 }
      }
    },
    {
      id: "marzanna_straw_crown",
      name: "Słomiana Korona Marzanny",
      flavor: "Słoma nigdy nie spłonęła, bo zamarzła na wieki w sercu Bastionu.",
      rarity: "Unikat", rarityKey: "unique", color: "#f97316",
      bossId: "MarzannaNorth", bossName: "Marzanna, Zamarznięta Pani Północy", biomeId: "eternal_frost_bastion",
      dropChance: 0.30, slot: "helmet",
      icon: "img/items/act2/unique_marzanna_crown.png", svgIcon: "ice",
      baseStats: { atk: 14, spell: 46, hp: 145, armor: 34, crit: 9, leech: 0 },
      traitIds: ["frost_ring_aura", "death_detonation"],
      uniquePassive: {
        id: "marzanna_ice_echo",
        name: "Korona Wiecznego Szronu",
        desc: "Kruszenie Mrozu nie zdejmuje Mrozu z celu (raz na 2.5s), przywołuje na 1.8s Lodowy Sobowtór powtarzający ostatnie zaklęcie za 45% mocy i zwraca +12% Maks. Many.",
        triggerType: "on_frost_shatter",
        params: { icdSec: 2.5, cloneDuration: 1.8, clonePowerMul: 0.45, manaRefundPct: 0.12 }
      }
    },
    {
      id: "marzanna_jarl_skates",
      name: "Łyżwy Jarla z Podhala",
      flavor: "Na Czarnym Lodzie zwykłe buty to wyrok. Te ostrza tną szron szybciej niż wiatr halny.",
      rarity: "Unikat", rarityKey: "unique", color: "#f97316",
      bossId: "MarzannaNorth", bossName: "Marzanna, Zamarznięta Pani Północy", biomeId: "eternal_frost_bastion",
      dropChance: 0.30, slot: "boots",
      icon: "img/items/act2/unique_marzanna_skates.png", svgIcon: "speed",
      baseStats: { atk: 20, spell: 20, hp: 130, armor: 32, crit: 10, leech: 2 },
      traitIds: ["shadow_step", "frost_ring_aura"],
      uniquePassive: {
        id: "jarl_piercing_glide",
        name: "Ślizg Przebicia",
        desc: "Pełna odporność na spowolnienie i grzęźnięcie. Bieg zostawia Ścieżkę Szronu (-40% ruchu wrogów), a [SPACJA] wykonuje Ślizg Przebicia (145 px) zamrażający wrogów i dający +25% Kryta na 2.2s.",
        triggerType: "on_move_and_guard",
        params: { glideDist: 145, critBonusPct: 25, critDurSec: 2.2, slowImmune: true }
      }
    },
    {
      id: "kronos_minute_hand",
      name: "Wskazówka Minutowa Kronosa",
      flavor: "Każde dwanaście uderzeń tej klingi zamyka godzinę — dla wrogów ostatnią.",
      rarity: "Unikat", rarityKey: "unique", color: "#f97316",
      bossId: "ArchWatchmakerKronos", bossName: "Arcyzegarmistrz Kronos — Prezes Czasu", biomeId: "golden_chancery_of_time",
      dropChance: 0.30, slot: "weapon", weaponClass: "sword",
      icon: "img/items/act2/unique_kronos_sword.png", svgIcon: "sword",
      baseStats: { atk: 62, spell: 34, hp: 85, armor: 22, crit: 14, leech: 4 },
      traitIds: ["blood_edge", "lightning_pulse"],
      uniquePassive: {
        id: "kronos_golden_gong",
        name: "Złoty Gong Północy",
        desc: "Ciosy zbierają ładunki Tykania (1–12). Na 12. ciosie rozbrzmiewa Złoty Gong (260 px) zamrażający wrogów w czasie na 1.4s (+35% otrzymywanych obrażeń) i skracający bieżący czas odnowienia wszystkich zaklęć o 40%!",
        triggerType: "every_12th_hit",
        params: { hitsNeeded: 12, radius: 260, freezeSec: 1.4, vulnMul: 1.35, cdCutPct: 0.40 }
      }
    },
    {
      id: "kronos_eternity_note",
      name: "Złoty Weksel Wieczności",
      flavor: "Podpisany krwią, podbity pieczęcią Kronosa — daje Ci jedną drugą szansę z odsetkami w czystym złocie.",
      rarity: "Unikat", rarityKey: "unique", color: "#f97316",
      bossId: "ArchWatchmakerKronos", bossName: "Arcyzegarmistrz Kronos — Prezes Czasu", biomeId: "golden_chancery_of_time",
      dropChance: 0.30, slot: "amulet",
      icon: "img/items/act2/unique_kronos_promissory.png", svgIcon: "gold",
      baseStats: { atk: 28, spell: 32, hp: 140, armor: 24, crit: 11, leech: 3 },
      traitIds: ["fortune_strike", "lightning_pulse"],
      uniquePassive: {
        id: "kronos_credit_of_time",
        name: "Kredyt Czasu",
        desc: "Śmiertelny cios cofa czas do 50% Życia i 50% Many z falą złotego piasku i 1.2s nietykalności (odnowienie 90s). Daje +20% Złota, +15% Esencji i +1% obrażeń za każde 100 Złota zebrane na mapie (maks. +35%).",
        triggerType: "cheat_death_and_gold_scale",
        params: { cdSec: 90, restorePct: 0.50, invulnSec: 1.2, goldBonus: 0.20, essenceBonus: 0.15, maxGoldDmgPct: 35 }
      }
    }
  ]);

  // =========================================================================
  // 3. 3 NOWE AFIKSY MAP AKTU II (MAP_MODS_V2: 18 -> 21)
  // =========================================================================
  const ACT2_MAP_MODS = Object.freeze([
    {
      id: "spore_bloom",
      name: "Wykwit Zarodników",
      category: "environment", categoryLabel: "Środowisko",
      visualTheme: "cataclysm", themeLabel: "Kataklizm",
      emblemIdx: 0, emblemSheet: "img/ui/v3/map_mods_act2_emblems_sheet.png",
      bgArt: "img/ui/v3/power_bg_poison.png", color: "#84cc16", svgIcon: "poison",
      desc: "Co 6.5s wyrastają 3 rozbijalne Grzyby Zarodnikowe (2.4s). Rozbicie rani pobliskie moby za 14% ich Maks. Życia i rozbija pancerz; nierozbity wybucha trującą mgłą (+32% łupu).",
      richDesc: "Co <span class=\"mkw mkw-num\">6.5s</span> wyrastają <span class=\"mkw mkw-poison\">3 Grzyby</span>. Rozbicie zadaje hordzie <span class=\"mkw mkw-num\">14% Maks. HP</span> + Rozbicie Pancerza!",
      riskLabel: "3 Grzyby / 6.5s", rewardLabel: "+32% Łupu • +14% Esencji",
      lootBonus: 0.32, goldBonus: 0.12, gemBonus: 0.14, rarityBonus: 0.16,
      effects: { hazardType: "spore_bloom", intervalSec: 6.5, count: 3, fuseSec: 2.4, radius: 145, enemyHpPct: 0.14 }
    },
    {
      id: "frost_mirrors",
      name: "Lustra Szronu",
      category: "environment", categoryLabel: "Środowisko",
      visualTheme: "environment", themeLabel: "Anomalia Aktu II",
      emblemIdx: 1, emblemSheet: "img/ui/v3/map_mods_act2_emblems_sheet.png",
      bgArt: "img/ui/v3/power_bg_frost.png", color: "#38bdf8", svgIcon: "ice",
      desc: "Po arenie krążą 3 Lustra Lodu łączące się promieniem co 5s, ale Twoje pociski przelatujące przez lustro rozszczepiają się na 2 odłamki za 60% mocy (+30% łupu).",
      richDesc: "<span class=\"mkw mkw-frost\">3 Lustra Lodu</span> łączą się promieniem co <span class=\"mkw mkw-num\">5s</span>, ale <span class=\"mkw mkw-frost\">rozszczepiają Twoje pociski</span> na 2 odłamki (<span class=\"mkw mkw-num\">60%</span>)!",
      riskLabel: "Promień Luster / 5s", rewardLabel: "+30% Łupu • +16% Klejnotów",
      lootBonus: 0.30, goldBonus: 0.10, gemBonus: 0.16, rarityBonus: 0.18,
      effects: { hazardType: "frost_mirrors", count: 3, beamIntervalSec: 5.0, splitDmgMul: 0.60 }
    },
    {
      id: "time_dilation",
      name: "Dylatacja Czasu",
      category: "environment", categoryLabel: "Środowisko",
      visualTheme: "environment", themeLabel: "Anomalia Aktu II",
      emblemIdx: 2, emblemSheet: "img/ui/v3/map_mods_act2_emblems_sheet.png",
      bgArt: "img/ui/v3/mod_bg_treasure.png", color: "#fbbf24", svgIcon: "clock",
      desc: "Co 10s na mapie pojawia się Złota (+30% ruchu, -25% odnowienia) oraz Obsydianowa (-45% ruchu i pocisków) bańka dylatacji czasu (+34% łupu).",
      richDesc: "Co <span class=\"mkw mkw-num\">10s</span> pojawiają się <span class=\"mkw mkw-gold\">Złota (+30% pędu)</span> i <span class=\"mkw mkw-arcane\">Obsydianowa (-45% slow)</span> strefy czasu!",
      riskLabel: "Bańki Czasu / 10s", rewardLabel: "+34% Łupu • +18% Złota",
      lootBonus: 0.34, goldBonus: 0.18, gemBonus: 0.12, rarityBonus: 0.18,
      effects: { hazardType: "time_dilation", intervalSec: 10.0, durationSec: 6.5, radius: 190 }
    }
  ]);

  let _mergedCatalog = false;
  function registerIntoCatalog(ContentCatalog, HordeData) {
    if (ContentCatalog && !_mergedCatalog) {
      _mergedCatalog = true;
      for (const [k, v] of Object.entries(ACT2_ENEMIES)) {
        if (!ContentCatalog.EXPANSION_ENEMIES[k]) ContentCatalog.EXPANSION_ENEMIES[k] = v;
      }
      for (const u of ACT2_UNIQUES) {
        if (!ContentCatalog.BOSS_UNIQUES.some((x) => x.id === u.id)) ContentCatalog.BOSS_UNIQUES.push(u);
      }
      for (const m of ACT2_MAP_MODS) {
        if (!ContentCatalog.MAP_MODS_V2.some((x) => x.id === m.id)) ContentCatalog.MAP_MODS_V2.push(m);
      }
    }
    if (HordeData && Array.isArray(HordeData.MAP_MODS)) {
      for (const m of ACT2_MAP_MODS) {
        if (!HordeData.MAP_MODS.some((x) => x.id === m.id)) HordeData.MAP_MODS.push(m);
      }
    }
  }

  // =========================================================================
  // 4. HOOKI WALKI: UNIKATY AKTU II + 15 MOBÓW + 3 AFIKSY MAP
  // =========================================================================
  function getHeroAct2UniqueFlags(eng) {
    const eq = eng?.equipment || {};
    const ids = new Set();
    for (const it of Object.values(eq)) {
      if (it && it.uniqueId) ids.add(it.uniqueId);
      if (it && it.id && ACT2_UNIQUES.some((u) => u.id === it.id)) ids.add(it.id);
    }
    return {
      cauldron: ids.has("boruta_alchemist_cauldron"),
      quiver: ids.has("boruta_bone_quiver"),
      crown: ids.has("marzanna_straw_crown"),
      skates: ids.has("marzanna_jarl_skates"),
      minuteHand: ids.has("kronos_minute_hand"),
      eternityNote: ids.has("kronos_eternity_note")
    };
  }

  function getEternityGoldDmgMul(eng) {
    const u = getHeroAct2UniqueFlags(eng);
    if (!u.eternityNote) return 1.0;
    const collected = Math.max(0, eng?.mapLootStats?.gold || 0);
    const pct = Math.min(35, Math.floor(collected / 100));
    return 1 + pct * 0.01;
  }

  function onEnemyUpdate(eng, e, dt) {
    if (!eng || !e || e.hp <= 0) return;
    const k = e.archKey || e.key;
    const h = eng.hero;
    if (!h) return;

    // 1. Mud Leecher: periodic short leap
    if (k === "mud_leecher") {
      e._leapCd = Math.max(0, (e._leapCd ?? 2.6) - dt);
      const d = dist(e.x, e.y, h.x, h.y);
      if (e._leapCd <= 0 && d > 85 && d < 240) {
        const ang = Math.atan2(h.y - e.y, h.x - e.x);
        e.x += Math.cos(ang) * 115;
        e.y += Math.sin(ang) * 115;
        e._leapCd = 4.2;
        eng.spawnBurst?.(e.x, e.y, "#84cc16", 6);
      }
    }
    // 2. Clockwork Spider: 4.5s chase -> Chrono-Leap 180px + gold dust burst
    else if (k === "clockwork_spider") {
      e._chronoTimer = (e._chronoTimer || 0) + dt;
      if (e._chronoTimer >= 4.5) {
        e._chronoTimer = 0;
        const ang = Math.atan2(h.y - e.y, h.x - e.x);
        e.x += Math.cos(ang) * Math.min(180, Math.max(70, dist(e.x, e.y, h.x, h.y) - 36));
        e.y += Math.sin(ang) * Math.min(180, Math.max(70, dist(e.x, e.y, h.x, h.y) - 36));
        eng.spawnBurst?.(e.x, e.y, "#fbbf24", 10);
        if (dist(e.x, e.y, h.x, h.y) <= 95) eng.damageHero?.(Math.round(e.dmg * 0.9), "lightning", true, false, e);
      }
    }
    // 3. Mire Shell Roller: slime trail during roll; Avalanche Yeti: grows while rolling
    else if (k === "mire_shell_roller" && e.rollTimer > 0) {
      e._slimeCd = Math.max(0, (e._slimeCd || 0) - dt);
      if (e._slimeCd <= 0) {
        e._slimeCd = 0.24;
        eng.clouds?.push({ x: e.x, y: e.y, r: 44, timer: 2.5, maxTimer: 2.5, enemySlowZone: true, slowMul: 0.75, color: "#84cc16", dps: Math.max(3, Math.round(e.dmg * 0.16)) });
      }
    } else if (k === "avalanche_yeti" && e.rollTimer > 0) {
      e.avalancheScale = Math.min(1.55, (e.avalancheScale || 1.0) + dt * 0.55);
      e.size = Math.round(128 * e.avalancheScale);
    } else if (k === "avalanche_yeti" && e.avalancheScale && e.avalancheScale > 1.0) {
      e.avalancheScale = 1.0;
      e.size = 128;
    }
    // 4. Swamp Shaman regen aura + Ice Guard Jarl frost shield aura
    else if (k === "swamp_shaman") {
      e._auraTick = Math.max(0, (e._auraTick || 0) - dt);
      if (e._auraTick <= 0) {
        e._auraTick = 0.5;
        let buffed = 0;
        for (const al of eng.enemies || []) {
          if (al === e || al.hp <= 0 || buffed >= 6) continue;
          if (dist(e.x, e.y, al.x, al.y) <= 270) {
            al.hp = Math.min(al.maxHp, al.hp + al.maxHp * 0.015);
            al.slowImmuneTimer = 0.7;
            buffed++;
          }
        }
      }
    } else if (k === "ice_guard_jarl") {
      e._auraTick = Math.max(0, (e._auraTick || 0) - dt);
      if (e._auraTick <= 0) {
        e._auraTick = 1.2;
        let buffed = 0;
        for (const al of eng.enemies || []) {
          if (al === e || al.hp <= 0 || buffed >= 6) continue;
          if (dist(e.x, e.y, al.x, al.y) <= 270) {
            al.frostShield = Math.max(al.frostShield || 0, Math.round(al.maxHp * 0.20));
            buffed++;
          }
        }
      }
    }
  }

  function onEnemyHitHero(eng, e, dealt) {
    if (!eng || !e || dealt <= 0) return;
    const k = e.archKey || e.key;
    if (k === "mud_leecher") {
      e.hp = Math.min(e.maxHp, e.hp + Math.max(4, Math.round(dealt * 0.15)));
    } else if (k === "debt_scribe" && eng.hero) {
      const drain = Math.round((eng.hero.maxMana || 50) * 0.12);
      eng.hero.mana = Math.max(0, (eng.hero.mana || 0) - drain);
      eng.addFloatingText?.(eng.hero.x, eng.hero.y - 84, `-${drain} Many`, "#fbbf24", 15, 0.9);
    }
  }

  function onEnemyDeath(eng, e) {
    if (!eng || !e) return;
    const k = e.archKey || e.key;
    // Debt Scribe: refund +25% Max Mana on kill
    if (k === "debt_scribe" && eng.hero) {
      const gain = Math.round((eng.hero.maxMana || 50) * 0.25);
      eng.hero.mana = Math.min(eng.hero.maxMana || 50, (eng.hero.mana || 0) + gain);
      eng.addFloatingText?.(e.x, e.y - 40, `+${gain} Many!`, "#38bdf8", 17, 1.1);
    }
    // Swamp Shaman: Cleansing Nectar 4s healing puddle
    else if (k === "swamp_shaman") {
      eng.clouds?.push({ x: e.x, y: e.y, r: 120, timer: 4.0, maxTimer: 4.0, friendlyHealZone: true, healPctPerSec: 0.08, color: "#4ade80" });
      eng.addFloatingText?.(e.x, e.y - 44, "🌿 OCZYSZCZAJĄCY NEKTAR!", "#4ade80", 17, 1.4);
    }
    // Ice Guard Jarl: Frost Shatter on nearby escort
    else if (k === "ice_guard_jarl") {
      const st = eng.getHeroStats();
      for (const al of eng.enemies || []) {
        if (al === e || al.hp <= 0) continue;
        if (dist(e.x, e.y, al.x, al.y) <= 280) {
          al.frostShield = 0;
          eng.damageEnemy?.(al, Math.round(al.maxHp * 0.18), { element: "cold", allowCrit: false, source: "act2_jarl_shatter" }, st);
        }
      }
      eng.spawnBurst?.(e.x, e.y, "#38bdf8", 16);
    }
    // Eternity Auditor: 2.0s Golden Time Freeze on subordinates
    else if (k === "eternity_auditor") {
      for (const al of eng.enemies || []) {
        if (al === e || al.hp <= 0) continue;
        if (dist(e.x, e.y, al.x, al.y) <= 300) {
          al.stunTimer = Math.max(al.stunTimer || 0, 2.0);
        }
      }
      eng.addFloatingText?.(e.x, e.y - 44, "⏳ ZŁOTE ZATRZYMANIE (2s)!", "#fbbf24", 18, 1.4);
    }

    // Unique: Boruta Alchemist Cauldron (>=4 poison stacks -> 190px Amber Plague burst + Fungal Effigy)
    const u = getHeroAct2UniqueFlags(eng);
    if (u.cauldron && (e.poisonStacks || 0) >= 4) {
      const st = eng.getHeroStats();
      const burstDmg = Math.round((st.spellPower || st.attackDmg || 30) * 1.45);
      eng.particles?.push({ kind: "vfx_sheet", vfxKey: "dagger_toxic_plague_sheet", x: e.x, y: e.y, size: 220, life: 0.45, maxLife: 0.45 });
      for (const other of eng.enemies || []) {
        if (other === e || other.hp <= 0) continue;
        if (dist(e.x, e.y, other.x, other.y) <= 190) {
          other.poisonStacks = Math.min(10, (other.poisonStacks || 0) + Math.min(4, e.poisonStacks || 2));
          other.poisonTimer = Math.max(other.poisonTimer || 0, 4.0);
          eng.damageEnemy?.(other, burstDmg, { element: "poison", allowCrit: false, source: "uniq_boruta_cauldron" }, st);
        }
      }
    }
  }

  function onCageSegmentDestroyed(eng, seg) {
    if (!eng || !seg) return;
    const biomeId = eng.getBiome?.()?.id;
    if (biomeId === "amber_plague_mire" || biomeId === "eternal_frost_bastion") {
      const col = biomeId === "amber_plague_mire" ? "#84cc16" : "#38bdf8";
      const elem = biomeId === "amber_plague_mire" ? "poison" : "cold";
      const st = eng.getHeroStats();
      const dmg = Math.round(((st.attackDmg || 25) + (st.spellPower || 25)) * 0.75);
      eng.spawnBurst?.(seg.x, seg.y, col, 10);
      for (const en of eng.enemies || []) {
        if (en.hp > 0 && dist(seg.x, seg.y, en.x, en.y) <= 125) {
          eng.damageEnemy?.(en, dmg, { element: elem, allowCrit: false, source: "act2_cage_shatter" }, st);
        }
      }
    }
  }

  function onHeroAttack(eng, target, dmg, st) {
    const u = getHeroAct2UniqueFlags(eng);
    const h = eng.hero;
    if (!h) return;

    // Boruta Bone Quiver: every 5th bow shot -> Poison Harpoon pull + free Acid Burst (3.5s CD)
    if (u.quiver && st?.weaponClass === "bow" && target) {
      h._borutaBowCount = (h._borutaBowCount || 0) + 1;
      if (h._borutaBowCount >= 5) {
        h._borutaBowCount = 0;
        const now = eng.mapTime || 0;
        if (now - (h._borutaAcidLast || -99) >= 3.5) {
          h._borutaAcidLast = now;
          const acidDmg = Math.round((st.attackDmg || 30) * 1.6);
          eng.particles?.push({ kind: "vfx_sheet", vfxKey: "dagger_toxic_plague_sheet", x: target.x, y: target.y, size: 210, life: 0.42, maxLife: 0.42 });
          for (const en of eng.enemies || []) {
            if (en.hp <= 0) continue;
            const d = dist(target.x, target.y, en.x, en.y);
            if (d <= 195 && d > 18) {
              en.x += (target.x - en.x) * 0.45;
              en.y += (target.y - en.y) * 0.45;
            }
            if (d <= 195) {
              en.poisonStacks = Math.min(u.cauldron ? 10 : 5, (en.poisonStacks || 0) + 2);
              en.poisonTimer = Math.max(en.poisonTimer || 0, 4.0);
              eng.damageEnemy?.(en, acidDmg, { element: "poison", allowCrit: false, source: "uniq_boruta_quiver" }, st);
            }
          }
          eng.addFloatingText?.(target.x, target.y - 46, "🪝 ZATRUTY HARPUN!", "#84cc16", 17, 1.0);
        }
      }
    }

    // Kronos Minute Hand: 12 ticks (with 3.0s ICD to prevent Cyclone perma-stun) -> Golden Gong 260px freeze 1.4s + -40% spell CDs
    if (u.minuteHand) {
      const now = eng.mapTime || eng.time || 0;
      if (now - (h._kronosLastGong || -99) >= 3.0) {
        h._kronosTicks = (h._kronosTicks || 0) + 1;
        if (h._kronosTicks >= 12) {
          h._kronosTicks = 0;
          h._kronosLastGong = now;
          eng.playSound?.("clock_gong");
          eng.particles?.push({ kind: "vfx_sheet", vfxKey: "chancery_time_zone_sheet", x: h.x, y: h.y, size: 320, life: 0.55, maxLife: 0.55 });
          for (const en of eng.enemies || []) {
            if (en.hp > 0 && dist(h.x, h.y, en.x, en.y) <= 260) {
              en.stunTimer = Math.max(en.stunTimer || 0, 1.4);
              en.exposedTimer = Math.max(en.exposedTimer || 0, 2.2);
            }
          }
          for (const slot of eng.spellSlots || []) {
            if (slot.cd > 0) slot.cd *= 0.60;
          }
          eng.addFloatingText?.(h.x, h.y - 80, "🕰️ ZŁOTY GONG! -40% CD", "#fbbf24", 20, 1.4);
        }
      }
    }
  }

  function onHeroSpacebar(eng, st) {
    const u = getHeroAct2UniqueFlags(eng);
    const h = eng.hero;
    if (!h) return;
    // Clear Act II Mire tide slow on Spacebar for 2.5s
    h.mireTideImmuneTimer = 2.5;
    if (!u.skates) return;
    const ang = Math.atan2(h.aimY || 0, h.aimX || (h.facing || 1));
    const nx = h.x + Math.cos(ang) * 145;
    const ny = h.y + Math.sin(ang) * 145;
    const Act2 = root?.Game?.Act2Biomes || null;
    const biomeId = eng.getBiome?.()?.id;
    const clamped = (Act2 && biomeId && Act2.isAct2Biome?.(biomeId))
      ? Act2.constrainToWalkable(biomeId, nx, ny, 22)
      : { x: clamp(nx, 320, 3100), y: clamp(ny, 390, 1570) };
    h.x = clamped.x;
    h.y = clamped.y;
    h.skatesCritTimer = 2.2;
    const dmg = Math.round(((st?.attackDmg || 30) + (st?.spellPower || 20)) * 0.9);
    for (const en of eng.enemies || []) {
      if (en.hp > 0 && dist(h.x, h.y, en.x, en.y) <= 135) {
        en.chillTimer = Math.max(en.chillTimer || 0, 3.0);
        en.stunTimer = Math.max(en.stunTimer || 0, 0.9);
        eng.damageEnemy?.(en, dmg, { element: "cold", allowCrit: true, source: "uniq_marzanna_skates" }, st);
      }
    }
    eng.particles?.push({ kind: "vfx_sheet", vfxKey: "frost_nova", x: h.x, y: h.y, size: 170, life: 0.36, maxLife: 0.36 });
    eng.addFloatingText?.(h.x, h.y - 76, "⛸️ ŚLIZG PRZEBICIA (+25% KRYT)!", "#7dd3fc", 17, 1.2);
  }

  function onHeroFrostShatter(eng, x, y, st) {
    const u = getHeroAct2UniqueFlags(eng);
    if (!u.crown || !eng.hero) return false;
    const now = eng.mapTime || 0;
    if (now - (eng.hero._crownIcd || -99) < 2.5) return false;
    eng.hero._crownIcd = now;
    const manaGain = Math.round((eng.hero.maxMana || 50) * 0.12);
    eng.hero.mana = Math.min(eng.hero.maxMana || 50, (eng.hero.mana || 0) + manaGain);
    const echoDmg = Math.round((st?.spellPower || st?.attackDmg || 35) * 1.15);
    for (const en of eng.enemies || []) {
      if (en.hp > 0 && dist(x, y, en.x, en.y) <= 165) {
        en.chillTimer = Math.max(en.chillTimer || 0, 2.5);
        eng.damageEnemy?.(en, echoDmg, { element: "cold", allowCrit: true, source: "uniq_marzanna_crown" }, st);
      }
    }
    eng.addFloatingText?.(x, y - 50, `❄️ SOBOWTÓR KORONY (+${manaGain} Many)`, "#bae6fd", 16, 1.1);
    return true;
  }

  function tryCheatDeath(eng) {
    const u = getHeroAct2UniqueFlags(eng);
    const h = eng.hero;
    if (!u.eternityNote || !h) return false;
    if ((h._creditOfTimeCd || 0) > 0) return false;
    h._creditOfTimeCd = 90.0;
    h.hp = Math.max(1, Math.round(h.maxHp * 0.50));
    h.mana = Math.min(h.maxMana || 50, Math.max(h.mana || 0, Math.round((h.maxMana || 50) * 0.50)));
    h.invulnTimer = Math.max(h.invulnTimer || 0, 1.2);
    eng.playSound?.("clock_gong");
    eng.particles?.push({ kind: "vfx_sheet", vfxKey: "chancery_time_zone_sheet", x: h.x, y: h.y, size: 320, life: 0.7, maxLife: 0.7 });
    for (const en of eng.enemies || []) {
      if (en.hp <= 0) continue;
      const d = dist(h.x, h.y, en.x, en.y);
      if (d <= 280 && d > 1) {
        en.x += ((en.x - h.x) / d) * 140;
        en.y += ((en.y - h.y) / d) * 140;
      }
    }
    eng.addFloatingText?.(h.x, h.y - 92, "📜 KREDYT CZASU — COFNIĘTO ŚMIERĆ!", "#fbbf24", 22, 2.0);
    return true;
  }

  function updateAct2MapMods(eng, dt) {
    if (!eng || eng.state !== "running" || !eng.hero) return;
    const h = eng.hero;
    if ((h._creditOfTimeCd || 0) > 0) h._creditOfTimeCd = Math.max(0, h._creditOfTimeCd - dt);
    if ((h.skatesCritTimer || 0) > 0) h.skatesCritTimer = Math.max(0, h.skatesCritTimer - dt);
    if ((h.mireTideImmuneTimer || 0) > 0) h.mireTideImmuneTimer = Math.max(0, h.mireTideImmuneTimer - dt);

    // Jarl Skates frost trail while moving
    const u = getHeroAct2UniqueFlags(eng);
    if (u.skates && (Math.abs(h.vx || 0) > 25 || Math.abs(h.vy || 0) > 25)) {
      h._skateTrailCd = Math.max(0, (h._skateTrailCd || 0) - dt);
      if (h._skateTrailCd <= 0) {
        h._skateTrailCd = 0.28;
        eng.clouds?.push({ x: h.x, y: h.y, r: 52, timer: 2.2, maxTimer: 2.2, friendlySlowZone: true, slowMul: 0.60, color: "#7dd3fc" });
      }
    }

    const mods = eng.activeMapMods || [];
    if (!eng._act2ModState) eng._act2ModState = { sporeTimer: 4.5, mirrorTimer: 3.5, dilationTimer: 5.5, mushrooms: [], mirrors: [], bubbles: [] };
    const ms = eng._act2ModState;

    // Mod 1: spore_bloom
    if (mods.includes("spore_bloom")) {
      ms.sporeTimer -= dt;
      if (ms.sporeTimer <= 0) {
        ms.sporeTimer = 6.5;
        for (let i = 0; i < 3; i++) {
          const ang = (i / 3) * Math.PI * 2 + (eng.rng ? eng.rng() : Math.random()) * 1.4;
          const r = 130 + (eng.rng ? eng.rng() : Math.random()) * 140;
          ms.mushrooms.push({ x: clamp(h.x + Math.cos(ang) * r, 360, 3060), y: clamp(h.y + Math.sin(ang) * r, 410, 1550), timer: 2.4, maxTimer: 2.4, r: 34, hp: 1 });
        }
      }
      for (let i = ms.mushrooms.length - 1; i >= 0; i--) {
        const m = ms.mushrooms[i];
        m.timer -= dt;
        // Player projectiles or close melee swing breaks mushroom -> hurts nearby mobs 14% MaxHP!
        const brokenByProj = (eng.projectiles || []).some((p) => p.from !== "enemy" && dist(p.x, p.y, m.x, m.y) <= m.r + 18);
        const brokenByHero = dist(h.x, h.y, m.x, m.y) <= m.r + 42 && (h.attackAnimTimer || 0) > 0;
        if (brokenByProj || brokenByHero) {
          eng.particles?.push({ kind: "vfx_sheet", vfxKey: "dagger_toxic_plague_sheet", x: m.x, y: m.y, size: 195, life: 0.42, maxLife: 0.42 });
          for (const en of eng.enemies || []) {
            if (en.hp > 0 && dist(m.x, m.y, en.x, en.y) <= 155) {
              en.sunderTimer = Math.max(en.sunderTimer || 0, 4.0);
              eng.damageEnemy?.(en, Math.round(en.maxHp * 0.14), "#84cc16", false, "poison", "mod_spore_bloom");
            }
          }
          ms.mushrooms.splice(i, 1);
          continue;
        }
        if (m.timer <= 0) {
          eng.clouds?.push({ x: m.x, y: m.y, r: 145, timer: 3.2, maxTimer: 3.2, enemySlowZone: true, slowMul: 0.82, color: "#84cc16", dps: Math.max(6, Math.round(h.maxHp * 0.04)) });
          ms.mushrooms.splice(i, 1);
        }
      }
    }

    // Mod 2: frost_mirrors
    if (mods.includes("frost_mirrors")) {
      if (ms.mirrors.length === 0) {
        for (let i = 0; i < 3; i++) ms.mirrors.push({ angle: (i / 3) * Math.PI * 2, radius: 220, x: h.x, y: h.y });
      }
      ms.mirrorTimer -= dt;
      for (const mir of ms.mirrors) {
        mir.angle += dt * 0.45;
        mir.x = clamp(h.x + Math.cos(mir.angle) * mir.radius, 360, 3060);
        mir.y = clamp(h.y + Math.sin(mir.angle) * mir.radius * 0.72, 410, 1550);
      }
      // Split player projectiles hitting a mirror into 2 shards (60% dmg)
      for (const p of eng.projectiles || []) {
        if (p.from === "enemy" || p._mirrorSplit) continue;
        for (const mir of ms.mirrors) {
          if (dist(p.x, p.y, mir.x, mir.y) <= 36) {
            p._mirrorSplit = true;
            const baseAng = Math.atan2(p.vy || 0, p.vx || 1);
            const spd = Math.hypot(p.vx || 400, p.vy || 0);
            for (const off of [-0.45, 0.45]) {
              eng.projectiles.push({ ...p, id: eng.nextId++, _mirrorSplit: true, vx: Math.cos(baseAng + off) * spd, vy: Math.sin(baseAng + off) * spd, dmg: Math.round((p.dmg || 20) * 0.60) });
            }
            eng.particles?.push({ kind: "vfx_sheet", vfxKey: "fork_starburst_sheet", x: mir.x, y: mir.y, size: 96, life: 0.28, maxLife: 0.28 });
            break;
          }
        }
      }
      if (ms.mirrorTimer <= 0) {
        ms.mirrorTimer = 5.0;
        const m0 = ms.mirrors[0], m1 = ms.mirrors[1];
        if (m0 && m1) {
          eng.bolts?.push({ x1: m0.x, y1: m0.y, x2: m1.x, y2: m1.y, color: "#38bdf8", life: 0.45, maxLife: 0.45 });
        }
      }
    }

    // Mod 3: time_dilation
    if (mods.includes("time_dilation")) {
      ms.dilationTimer -= dt;
      if (ms.dilationTimer <= 0) {
        ms.dilationTimer = 10.0;
        ms.bubbles = [
          { kind: "haste", x: clamp(h.x - 180, 380, 3040), y: clamp(h.y, 430, 1520), r: 190, timer: 6.5, maxTimer: 6.5 },
          { kind: "slow", x: clamp(h.x + 180, 380, 3040), y: clamp(h.y, 430, 1520), r: 190, timer: 6.5, maxTimer: 6.5 }
        ];
      }
      for (let i = ms.bubbles.length - 1; i >= 0; i--) {
        const b = ms.bubbles[i];
        b.timer -= dt;
        if (b.timer <= 0) { ms.bubbles.splice(i, 1); continue; }
        if (b.kind === "haste" && dist(h.x, h.y, b.x, b.y) <= b.r) {
          for (const sl of eng.spellSlots || []) if (sl.cd > 0) sl.cd = Math.max(0, sl.cd - dt * 0.25);
        } else if (b.kind === "slow") {
          for (const en of eng.enemies || []) {
            if (en.hp > 0 && dist(en.x, en.y, b.x, b.y) <= b.r) en.timeSlowTimer = 0.25;
          }
        }
      }
    }
  }

  return Object.freeze({
    ACT2_ENEMIES,
    ACT2_UNIQUES,
    ACT2_MAP_MODS,
    registerIntoCatalog,
    getHeroAct2UniqueFlags,
    getEternityGoldDmgMul,
    onEnemyUpdate,
    onEnemyHitHero,
    onEnemyDeath,
    onCageSegmentDestroyed,
    onHeroAttack,
    onHeroSpacebar,
    onHeroFrostShatter,
    tryCheatDeath,
    updateAct2MapMods
  });
});
