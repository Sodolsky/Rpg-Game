/* Katalog Grafu Wielkiego Drzewka Umiejętności PoE (~150 węzłów, Horda Podziemi).
 * Odpowiada za: definicję 11 sektorów (5 autostrad broni + 6 sektorów uniwersalnych), 150 połączonych węzłów, współrzędnych (x, y) bez nakładania i nieskierowanych krawędzi grafu.
 * Przyjmuje: brak zależności zewnętrznych (czyste dane deklaratywne); nie modyfikuje stanu gry.
 * Eksportuje: window.Game.SkillTreeData (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.SkillTreeData = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SPOKE_COUNT = 11;
  const SPOKE_STEP = (Math.PI * 2) / SPOKE_COUNT;
  const BASE_ANGLE = -Math.PI / 2;

  const SKILL_TREE_SECTORS = {
    core: { id: "core", name: "Serce Run", shortName: "Start", color: "#facc15", weaponClass: null, spoke: -1 },
    sword: { id: "sword", name: "Autostrada Miecza i Tarczy", shortName: "Miecz", color: "#f8fafc", weaponClass: "sword", spoke: 0 },
    fortress: { id: "fortress", name: "Bastion i Przymierze Krwi", shortName: "Bastion", color: "#f59e0b", weaponClass: null, spoke: 1 },
    bow: { id: "bow", name: "Autostrada Łuku", shortName: "Łuk", color: "#a3e635", weaponClass: "bow", spoke: 2 },
    fury: { id: "fury", name: "Szał i Krytyk", shortName: "Krytyk", color: "#fb7185", weaponClass: null, spoke: 3 },
    daggers: { id: "daggers", name: "Autostrada Sztyletów", shortName: "Sztylety", color: "#f43f5e", weaponClass: "daggers", spoke: 4 },
    alchemy: { id: "alchemy", name: "Alchemia i Plaga", shortName: "Alchemia", color: "#4ade80", weaponClass: null, spoke: 5 },
    warhammer: { id: "warhammer", name: "Autostrada Młota", shortName: "Młot", color: "#fb923c", weaponClass: "warhammer", spoke: 6 },
    elements: { id: "elements", name: "Żywioły i Kataklizm", shortName: "Żywioły", color: "#c084fc", weaponClass: null, spoke: 7 },
    staff: { id: "staff", name: "Autostrada Kostura", shortName: "Kostur", color: "#a78bfa", weaponClass: "staff", spoke: 8 },
    archmage: { id: "archmage", name: "Arcymag Many", shortName: "Arcymag", color: "#38bdf8", weaponClass: null, spoke: 9 },
    mastery: { id: "mastery", name: "Monolit i Pogromcy", shortName: "Monolit", color: "#2dd4bf", weaponClass: null, spoke: 10 },
    bridges: { id: "bridges", name: "Pierścień Przesyłowy", shortName: "Mosty", color: "#cbd5e1", weaponClass: null, spoke: -1 }
  };

  function polar(spokeIdx, radius, angleOffset = 0) {
    const ang = BASE_ANGLE + spokeIdx * SPOKE_STEP + angleOffset;
    return {
      x: Math.round(Math.cos(ang) * radius),
      y: Math.round(Math.sin(ang) * radius)
    };
  }

  const nodes = {};
  const nodeList = [];
  const edgeSet = new Set();
  const edges = [];

  function addNode(def) {
    if (!def || !def.id) throw new Error("Skill tree node missing id");
    if (nodes[def.id]) throw new Error(`Duplicate skill tree node id: ${def.id}`);
    const sectorMeta = SKILL_TREE_SECTORS[def.sector] || SKILL_TREE_SECTORS.core;
    const node = {
      id: def.id,
      name: def.name,
      type: def.type || "small", // "start" | "small" | "notable" | "keystone"
      sector: def.sector || "core",
      weaponClass: def.weaponClass !== undefined ? def.weaponClass : (sectorMeta.weaponClass || null),
      x: Math.round(def.x || 0),
      y: Math.round(def.y || 0),
      icon: def.icon || "spark",
      color: def.color || sectorMeta.color || "#facc15",
      desc: def.desc || "",
      stats: def.stats ? { ...def.stats } : {},
      keystoneId: def.keystoneId || null,
      tags: Array.isArray(def.tags) ? [...def.tags] : []
    };
    nodes[node.id] = node;
    nodeList.push(node);
    return node;
  }

  function link(a, b) {
    if (!a || !b || a === b) return;
    if (!nodes[a] || !nodes[b]) throw new Error(`Invalid skill tree edge: ${a} <-> ${b}`);
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (edgeSet.has(key)) return;
    edgeSet.add(key);
    edges.push([a, b]);
  }

  // =========================================================================
  // 0. CENTRALNE SERCE RUN (START)
  // =========================================================================
  addNode({
    id: "start",
    name: "Serce Run",
    type: "start",
    sector: "core",
    weaponClass: null,
    x: 0,
    y: 0,
    icon: "crown",
    color: "#facc15",
    desc: "Punkt początkowy wielkiego drzewka umiejętności. Wybierz dowolną autostradę broni lub sektor uniwersalny — wszystkie skrzydła są połączone pierścieniami!",
    stats: {},
    tags: ["start", "serce", "runy"]
  });

  // =========================================================================
  // 1. PIĘĆ AUTOSTRAD KLASOWYCH (5 × 15 = 75 węzłów)
  // =========================================================================
  const WEAPON_SPECS = [
    {
      cls: "sword",
      prefix: "sw",
      spoke: 0,
      gate: { name: "Klinga Zakonu", icon: "sword", desc: "+8% Obrażeń Ataku Mieczem, +12 Maks. Życia.", stats: { atkPct: 8, maxHpFlat: 12 }, tags: ["miecz", "atak", "życie"] },
      trunkL: { name: "Stalowy Chwyt", icon: "shield", desc: "+10% Pancerza, -6% Odnowienia Parady.", stats: { armorPct: 10, guardCdRedPct: 6 }, tags: ["miecz", "pancerz", "parada"] },
      trunkR: { name: "Krawędź Stali", icon: "sword", desc: "+8% Obrażeń Ataku, +3% Szansy na Krytyk.", stats: { atkPct: 8, critFlat: 3 }, tags: ["miecz", "atak", "kryt"] },
      coreNotable: {
        id: "sw_wide_cleave",
        name: "Szerokie Cięcie",
        icon: "sword",
        desc: "+25% Zasięgu Cięcia Miecza oraz +12% Obrażeń Ataku.",
        stats: { swordReachPct: 25, atkPct: 12 },
        tags: ["miecz", "zasięg", "cięcie", "obszar", "notable"]
      },
      flankL: { name: "Bastion Fechmistrza", icon: "shield", desc: "+15% Pancerza, +8% Limitu Bariery, -10% Odnowienia Parady.", stats: { armorPct: 15, maxBarrierPct: 0.08, guardCdRedPct: 10 }, tags: ["miecz", "parada", "bariera", "pancerz"] },
      flankR: { name: "Taniec Ostrza", icon: "crit", desc: "+10% Szybkości Ataku, +15% Obrażeń Krytycznych.", stats: { apsPct: 10, critDmgPct: 15 }, tags: ["miecz", "szybkość", "kryt"] },
      sub: [
        [
          { name: "Refleks Tarczy", icon: "shield", desc: "+0.04s okna Idealnej Parady, +15 Pancerza.", stats: { parryWindowAdd: 0.04, armorFlat: 15 }, tags: ["miecz", "parada", "pancerz"] },
          { name: "Wola Kontrataku", icon: "sword", desc: "+9% Obrażeń Ataku, -7% Odnowienia Parady.", stats: { atkPct: 9, guardCdRedPct: 7 }, tags: ["miecz", "parada", "kontra"] }
        ],
        [
          { name: "Rozmach Ostrza", icon: "sword", desc: "+10% Zasięgu Cięcia Miecza, +7% Obszaru AoE.", stats: { swordReachPct: 10, aoePct: 7 }, tags: ["miecz", "zasięg", "aoe"] },
          { name: "Fala Żelaza", icon: "sword", desc: "+9% Obrażeń Ataku, +6% Szybkości Ataku.", stats: { atkPct: 9, apsPct: 6 }, tags: ["miecz", "atak", "fala"] }
        ],
        [
          { name: "Ząbkowana Klinga", icon: "blood", desc: "+14% Obrażeń w czasie (Krwawienie/DoT), +6% Ataku.", stats: { dotDmgPct: 14, atkPct: 6 }, tags: ["miecz", "krwawienie", "dot"] },
          { name: "Głód Ostrza", icon: "blood", desc: "+2% Kradzieży Życia, +20 Maks. Życia.", stats: { leechPct: 2, maxHpFlat: 20 }, tags: ["miecz", "kradzież", "krwawienie"] }
        ]
      ],
      keystones: [
        {
          id: "ks_sword_riposte",
          name: "Sąd Riposty",
          icon: "shield",
          desc: "Idealna Parada [SPACJA] wyzwala falę Riposty 360° (240px, 260% Ataku, gwarantowany Krytyk i Krwawienie) oraz wydłuża okno Idealnej Parady o +0.08s.",
          stats: { parryWindowAdd: 0.08 },
          keystoneId: "sword_riposte",
          tags: ["miecz", "parada", "riposta", "kryt", "krwawienie", "keystone"]
        },
        {
          id: "ks_sword_horizon",
          name: "Klinga Horyzontu",
          icon: "sword",
          desc: "Co 3. cięcie Miecza wystrzeliwuje przebijającą Falę Ostrza (460px, 125% Ataku) w stronę celu lub kursora i zwiększa limit trafionych wrogów cięcia o +6.",
          stats: { swordReachPct: 12 },
          keystoneId: "sword_horizon",
          tags: ["miecz", "fala", "zasięg", "przebicie", "keystone"]
        },
        {
          id: "ks_sword_bloodmill",
          name: "Krwawy Młyn",
          icon: "blood",
          desc: "Cięcia Miecza mają 45% szansy na Krwawienie, zadają +28% więcej obrażeń krwawiącym wrogom i dają +2.5% Kradzieży Życia.",
          stats: { leechPct: 2.5 },
          keystoneId: "sword_bloodmill",
          tags: ["miecz", "krwawienie", "kradzież", "keystone"]
        }
      ]
    },
    {
      cls: "bow",
      prefix: "bw",
      spoke: 2,
      gate: { name: "Oko Łowcy", icon: "bow", desc: "+8% Obrażeń Ataku Łukiem, +4% Szybkości Ruchu.", stats: { atkPct: 8, movePct: 4 }, tags: ["łuk", "atak", "ruch"] },
      trunkL: { name: "Napięcie Cięciwy", icon: "bow", desc: "+9% Obrażeń Ataku, +1 Przebicie pocisków.", stats: { atkPct: 9, extraPierce: 1 }, tags: ["łuk", "przebicie", "atak"] },
      trunkR: { name: "Lekki Kołczan", icon: "speed", desc: "+8% Szybkości Ataku, +5% Szybkości Ruchu.", stats: { apsPct: 8, movePct: 5 }, tags: ["łuk", "szybkość", "ruch"] },
      coreNotable: {
        id: "bw_extra_arrow",
        name: "Podwójna Cięciwa",
        icon: "bow",
        desc: "+1 Dodatkowa Strzała przy KAŻDYM strzale oraz Salwie Łuku!",
        stats: { extraArrows: 1 },
        tags: ["łuk", "strzała", "salwa", "pocisk", "notable"]
      },
      flankL: { name: "Grot Przebijający", icon: "crit", desc: "+15% Obrażeń w Bossów i Elity, +4% Szansy na Krytyk.", stats: { bossDmgPct: 15, critFlat: 4 }, tags: ["łuk", "boss", "kryt", "przebicie"] },
      flankR: { name: "Wiatr w Lotkach", icon: "speed", desc: "+10% Szybkości Ataku, +8% Szybkości Ruchu, +12% Obrażeń Krytycznych.", stats: { apsPct: 10, movePct: 8, critDmgPct: 12 }, tags: ["łuk", "salwa", "ruch", "kryt"] },
      sub: [
        [
          { name: "Ciężki Grot", icon: "bow", desc: "+11% Obrażeń Ataku, +1 Przebicie pocisków.", stats: { atkPct: 11, extraPierce: 1 }, tags: ["łuk", "balista", "przebicie"] },
          { name: "Celność Snajpera", icon: "crit", desc: "+4% Szansy na Krytyk, +14% Obrażeń Krytycznych.", stats: { critFlat: 4, critDmgPct: 14 }, tags: ["łuk", "kryt", "balista"] }
        ],
        [
          { name: "Zwinne Palce", icon: "speed", desc: "+9% Szybkości Ataku, +4% Szybkości Ruchu.", stats: { apsPct: 9, movePct: 4 }, tags: ["łuk", "szybkość", "salwa"] },
          { name: "Rytm Salwy", icon: "bow", desc: "+7% Obrażeń Ataku, +6% Szybkości Ataku.", stats: { atkPct: 7, apsPct: 6 }, tags: ["łuk", "salwa", "atak"] }
        ],
        [
          { name: "Groty Żywiołów", icon: "fire", desc: "+12% Obrażeń Żywiołów, +8% Obszaru AoE.", stats: { elemDmgPct: 12, aoePct: 8 }, tags: ["łuk", "żywioły", "aoe"] },
          { name: "Wybuchowe Lotki", icon: "lightning", desc: "+10% Obrażeń Żywiołów, +12% Obrażeń Reakcji.", stats: { elemDmgPct: 10, reactionDmgPct: 12 }, tags: ["łuk", "kataklizm", "reakcje"] }
        ]
      ],
      keystones: [
        {
          id: "ks_bow_ballista",
          name: "Strzała Balisty",
          icon: "bow",
          desc: "Strzały Łuku stają się ciężkim Bełtem Balisty (+45% obrażeń, +4 przebicia, +20% w Bossów i Elity), ale tracisz -15% Szybkości Ataku.",
          stats: { apsPct: -15, extraPierce: 4, bossDmgPct: 20 },
          keystoneId: "bow_ballista",
          tags: ["łuk", "balista", "przebicie", "boss", "keystone"]
        },
        {
          id: "ks_bow_arrowstorm",
          name: "Burza Grotów",
          icon: "bow",
          desc: "Salwa Łuku odpala się co 3. strzał (zamiast co 4.), wystrzeliwuje +2 dodatkowe strzały i daje +20% Szybkości Ataku.",
          stats: { apsPct: 20 },
          keystoneId: "bow_arrowstorm",
          tags: ["łuk", "salwa", "strzała", "burza", "keystone"]
        },
        {
          id: "ks_bow_cataclysm_volley",
          name: "Salwa Kataklizmu",
          icon: "fire",
          desc: "Strzały Salwy (oraz co 4. strzał) wywołują Wybuch Kataklizmu (135px, 110% Ataku + Podpalenie i Porażenie).",
          stats: { aoePct: 12 },
          keystoneId: "bow_cataclysm_volley",
          tags: ["łuk", "salwa", "kataklizm", "ogień", "porażenie", "keystone"]
        }
      ]
    },
    {
      cls: "daggers",
      prefix: "dg",
      spoke: 4,
      gate: { name: "Krok Skrytobójcy", icon: "dagger", desc: "+7% Szybkości Ataku Sztyletów, +4% Szansy na Krytyk.", stats: { apsPct: 7, critFlat: 4 }, tags: ["sztylety", "kryt", "szybkość"] },
      trunkL: { name: "Cień Zabójcy", icon: "dagger", desc: "+5% Uniku, +6% Szybkości Ruchu.", stats: { evasionFlat: 5, movePct: 6 }, tags: ["sztylety", "unik", "ruch"] },
      trunkR: { name: "Jadowite Ostrze", icon: "poison", desc: "+12% Obrażeń DoT (Trucizna/Krwawienie), +6% Ataku.", stats: { dotDmgPct: 12, atkPct: 6 }, tags: ["sztylety", "trucizna", "krwawienie"] },
      coreNotable: {
        id: "dg_extra_stab",
        name: "Trzecie Ostrze",
        icon: "dagger",
        desc: "+1 Dodatkowe Pchnięcie przy każdym ataku Sztyletów (3 błyskawiczne ciosy na atak!).",
        stats: { extraDaggerStabs: 1 },
        tags: ["sztylety", "pchnięcie", "cios", "notable"]
      },
      flankL: { name: "Zmysł Cienia", icon: "crit", desc: "+6% Szansy na Krytyk, +18% Obrażeń Krytycznych, +4% Uniku.", stats: { critFlat: 6, critDmgPct: 18, evasionFlat: 4 }, tags: ["sztylety", "kryt", "unik"] },
      flankR: { name: "Krew i Jad", icon: "poison", desc: "+18% Obrażeń DoT, +2% Kradzieży Życia.", stats: { dotDmgPct: 18, leechPct: 2 }, tags: ["sztylety", "trucizna", "krwawienie", "kradzież"] },
      sub: [
        [
          { name: "Powidok", icon: "speed", desc: "+5% Uniku, +12% Obrażeń Krytycznych.", stats: { evasionFlat: 5, critDmgPct: 12 }, tags: ["sztylety", "widmo", "unik"] },
          { name: "Mroczny Zryw", icon: "dagger", desc: "+8% Szybkości Ataku, +4% Szansy na Krytyk.", stats: { apsPct: 8, critFlat: 4 }, tags: ["sztylety", "widmo", "kryt"] }
        ],
        [
          { name: "Kwasowe Szlify", icon: "poison", desc: "+14% Obrażeń DoT, +6% Obrażeń Żywiołów.", stats: { dotDmgPct: 14, elemDmgPct: 6 }, tags: ["sztylety", "trucizna", "dot"] },
          { name: "Śmiertelna Dawka", icon: "poison", desc: "+9% Obrażeń Ataku, +12% Obrażeń DoT.", stats: { atkPct: 9, dotDmgPct: 12 }, tags: ["sztylety", "trucizna", "rzeź"] }
        ],
        [
          { name: "Rzut Nożem", icon: "dagger", desc: "+8% Obrażeń Ataku, +1 Przebicie pocisków.", stats: { atkPct: 8, extraPierce: 1 }, tags: ["sztylety", "wachlarz", "przebicie"] },
          { name: "Szybkie Nadgarstki", icon: "speed", desc: "+9% Szybkości Ataku, +12% Obrażeń Krytycznych.", stats: { apsPct: 9, critDmgPct: 12 }, tags: ["sztylety", "wachlarz", "szybkość"] }
        ]
      ],
      keystones: [
        {
          id: "ks_daggers_phantom",
          name: "Cios Widma",
          icon: "dagger",
          desc: "Krytyki Sztyletów i Krok Cienia przywołują Widmowy Cień powtarzający cięcie za 65% obrażeń. Dodatkowo +20% Obr. Krytycznych i +8% Uniku.",
          stats: { critDmgPct: 20, evasionFlat: 8 },
          keystoneId: "daggers_phantom",
          tags: ["sztylety", "widmo", "kryt", "unik", "keystone"]
        },
        {
          id: "ks_daggers_toxic_slaughter",
          name: "Toksyczna Rzeź",
          icon: "poison",
          desc: "Każdy atak Sztyletów nakłada Truciznę (do 7 stosów), zadajesz +30% więcej obrażeń zatrutym/krwawiącym wrogom, a zabici wybuchają chmurą jadu!",
          stats: { dotDmgPct: 20 },
          keystoneId: "daggers_toxic_slaughter",
          tags: ["sztylety", "trucizna", "krwawienie", "chmura", "keystone"]
        },
        {
          id: "ks_daggers_fan",
          name: "Wachlarz Sztyletów",
          icon: "dagger",
          desc: "Co 3. atak Sztyletów wyrzuca wachlarz 5 przebijających sztyletów (380px, 80% Ataku, Krwawienie) w stronę celu lub kursora!",
          stats: { extraPierce: 2 },
          keystoneId: "daggers_fan",
          tags: ["sztylety", "wachlarz", "krwawienie", "pocisk", "keystone"]
        }
      ]
    },
    {
      cls: "warhammer",
      prefix: "wh",
      spoke: 6,
      gate: { name: "Ciężar Tytana", icon: "hammer", desc: "+9% Obrażeń Ataku Młotem, +22 Maks. Życia.", stats: { atkPct: 9, maxHpFlat: 22 }, tags: ["młot", "atak", "życie"] },
      trunkL: { name: "Wstrząs Ziemi", icon: "hammer", desc: "+10% Obszaru AoE, +8% Obrażeń Ataku.", stats: { aoePct: 10, atkPct: 8 }, tags: ["młot", "aoe", "wstrząs"] },
      trunkR: { name: "Hartowana Stal", icon: "shield", desc: "+24 Pancerza, +5% Maks. Życia.", stats: { armorFlat: 24, maxHpPct: 5 }, tags: ["młot", "pancerz", "życie"] },
      coreNotable: {
        id: "wh_extra_aftershock",
        name: "Sejsmiczne Echo",
        icon: "hammer",
        desc: "+1 Wstrząs Wtórny (70% obrażeń po 0.42s) na każdym ciężkim ciosie i Pędzie Kolosa Młota!",
        stats: { extraAftershocks: 1 },
        tags: ["młot", "wstrząs", "aoe", "notable"]
      },
      flankL: { name: "Pęknięcie Skorupy", icon: "hammer", desc: "+15% Obszaru AoE, +12% Obrażeń Ataku.", stats: { aoePct: 15, atkPct: 12 }, tags: ["młot", "aoe", "wstrząs"] },
      flankR: { name: "Skóra Golema", icon: "shield", desc: "+10% Maks. Życia, +16% Pancerza, +8% Limitu Bariery.", stats: { maxHpPct: 10, armorPct: 16, maxBarrierPct: 0.08 }, tags: ["młot", "życie", "pancerz", "bariera"] },
      sub: [
        [
          { name: "Szczelina Skał", icon: "hammer", desc: "+10% Obszaru AoE, +9% Obrażeń Ataku.", stats: { aoePct: 10, atkPct: 9 }, tags: ["młot", "tektoniczny", "aoe"] },
          { name: "Potężny Zamach", icon: "hammer", desc: "+10% Obrażeń Ataku, +12% Obrażeń w Bossów.", stats: { atkPct: 10, bossDmgPct: 12 }, tags: ["młot", "atak", "boss"] }
        ],
        [
          { name: "Iskra Kowadła", icon: "lightning", desc: "+12% Obrażeń Żywiołów, +6% Szybkości Ataku.", stats: { elemDmgPct: 12, apsPct: 6 }, tags: ["młot", "piorun", "żywioły"] },
          { name: "Burzowy Uderz", icon: "lightning", desc: "+12% Obrażeń Reakcji, +8% Obrażeń Ataku.", stats: { reactionDmgPct: 12, atkPct: 8 }, tags: ["młot", "piorun", "porażenie"] }
        ],
        [
          { name: "Niezłomna Postawa", icon: "shield", desc: "+28 Pancerza, +25 Maks. Życia.", stats: { armorFlat: 28, maxHpFlat: 25 }, tags: ["młot", "odwet", "pancerz"] },
          { name: "Odwet Kolosa", icon: "shield", desc: "+8% Obrażeń Ataku, -8% Odnowienia Parady.", stats: { atkPct: 8, guardCdRedPct: 8 }, tags: ["młot", "odwet", "parada"] }
        ]
      ],
      keystones: [
        {
          id: "ks_hammer_tectonic",
          name: "Kataklizm Tektoniczny",
          icon: "hammer",
          desc: "Ciężkie ciosy i Pęd Kolosa Młota wywołują +2 dodatkowe, rosnące Wstrząsy Wtórne oraz +25% Obszaru AoE!",
          stats: { extraAftershocks: 2, aoePct: 25 },
          keystoneId: "hammer_tectonic",
          tags: ["młot", "wstrząs", "tektoniczny", "aoe", "keystone"]
        },
        {
          id: "ks_hammer_thunder_wrath",
          name: "Gniew Pioruna",
          icon: "lightning",
          desc: "Uderzenia Młota zadają obrażenia Błyskawic, ciężkie ciosy nakładają Porażenie (+30% DMG) i rażą 4 pobliskich wrogów łańcuchem piorunów!",
          stats: { elemDmgPct: 15 },
          keystoneId: "hammer_thunder_wrath",
          tags: ["młot", "piorun", "porażenie", "łańcuch", "keystone"]
        },
        {
          id: "ks_hammer_anvil",
          name: "Kowadło Odwetu",
          icon: "shield",
          desc: "Otrzymanie lub zablokowanie ciosu ładuje Odwet (+15% obr. Młota/stos, maks. 3). Przy 3 stosach uwalnia falę 210px (180% Ataku, Ogłuszenie 1s) i +12% Bariery!",
          stats: { maxBarrierPct: 0.10, armorPct: 15 },
          keystoneId: "hammer_anvil",
          tags: ["młot", "odwet", "parada", "bariera", "ogłuszenie", "keystone"]
        }
      ]
    },
    {
      cls: "staff",
      prefix: "st",
      spoke: 8,
      gate: { name: "Przewodnik Run", icon: "staff", desc: "+9% Mocy Zaklęć Kostura, +12 Maks. Many.", stats: { spellPct: 9, manaFlat: 12 }, tags: ["kostur", "zaklęcia", "mana"] },
      trunkL: { name: "Echo Eteru", icon: "spells", desc: "+6% Skrócenia Odnowienia (CDR), +10% Regeneracji Many.", stats: { cdrPct: 6, manaRegenPct: 10 }, tags: ["kostur", "cdr", "mana"] },
      trunkR: { name: "Splot Żywiołów", icon: "fire", desc: "+10% Obrażeń Żywiołów, +8% Obszaru AoE.", stats: { elemDmgPct: 10, aoePct: 8 }, tags: ["kostur", "żywioły", "aoe"] },
      coreNotable: {
        id: "st_extra_chain",
        name: "Łańcuch Tajemny",
        icon: "lightning",
        desc: "+1 Przeskok pocisków Kostura (oraz +1 Przeskok zaklęć łańcuchowych) i +10% Mocy Zaklęć!",
        stats: { extraStaffBounces: 1, extraChains: 1, spellPct: 10 },
        tags: ["kostur", "przeskok", "łańcuch", "zaklęcia", "notable"]
      },
      flankL: { name: "Rytm Inwokacji", icon: "spells", desc: "+8% CDR, +12% Mocy Zaklęć, -8% Kosztu Many.", stats: { cdrPct: 8, spellPct: 12, manaCostRedPct: 8 }, tags: ["kostur", "cdr", "mana", "zaklęcia"] },
      flankR: { name: "Skupienie Kryształu", icon: "spark", desc: "+14% Obrażeń Żywiołów, +16% Obrażeń Reakcji, +10% AoE.", stats: { elemDmgPct: 14, reactionDmgPct: 16, aoePct: 10 }, tags: ["kostur", "żywioły", "reakcje", "aoe"] },
      sub: [
        [
          { name: "Rezonans Słowa", icon: "spells", desc: "+10% Mocy Zaklęć, +10% Regeneracji Many.", stats: { spellPct: 10, manaRegenPct: 10 }, tags: ["kostur", "chór", "mana"] },
          { name: "Głos Arcymaga", icon: "staff", desc: "+6% CDR, +14 Maks. Many.", stats: { cdrPct: 6, manaFlat: 14 }, tags: ["kostur", "chór", "cdr"] }
        ],
        [
          { name: "Załamanie Światła", icon: "spark", desc: "+12% Obrażeń Żywiołów, +12% Obrażeń Reakcji.", stats: { elemDmgPct: 12, reactionDmgPct: 12 }, tags: ["kostur", "pryzmat", "reakcje"] },
          { name: "Harmonia Trzech", icon: "fire", desc: "+9% Mocy Zaklęć, +1 Przeskok Kostura.", stats: { spellPct: 9, extraStaffBounces: 1 }, tags: ["kostur", "pryzmat", "przeskok"] }
        ],
        [
          { name: "Rozbłysk Gwiazdy", icon: "fire", desc: "+12% Obszaru AoE, +8% Mocy Zaklęć.", stats: { aoePct: 12, spellPct: 8 }, tags: ["kostur", "supernowa", "aoe"] },
          { name: "Jądro Energii", icon: "spark", desc: "+4% Szansy na Krytyk, +15% Obrażeń Krytycznych.", stats: { critFlat: 4, critDmgPct: 15 }, tags: ["kostur", "supernowa", "kryt"] }
        ]
      ],
      keystones: [
        {
          id: "ks_staff_archmage_choir",
          name: "Chór Arcymaga",
          icon: "spells",
          desc: "Szansa na darmowe Echo Zaklęcia z Kostura rośnie do 50%, a każde rzucone zaklęcie posyła dodatkowy pocisk tajemny (90% Mocy Zaklęć)!",
          stats: { spellPct: 12 },
          keystoneId: "staff_archmage_choir",
          tags: ["kostur", "chór", "echo", "zaklęcia", "keystone"]
        },
        {
          id: "ks_staff_prism",
          name: "Pryzmat Konwergencji",
          icon: "spark",
          desc: "Pociski Kostura rotują żywiołami (Ogień → Mróz → Błyskawica), nakładając statusy żywiołów i zwiększając obrażenia Reakcji o +35%!",
          stats: { reactionDmgPct: 35 },
          keystoneId: "staff_prism",
          tags: ["kostur", "pryzmat", "żywioły", "reakcje", "keystone"]
        },
        {
          id: "ks_staff_supernova",
          name: "Rdzeń Supernowej",
          icon: "fire",
          desc: "Co 3. strzał Kostura wybucha Supernową (190px, 145% Mocy Zaklęć). Dodatkowo +18% Obszaru AoE i +12% Regeneracji Many!",
          stats: { aoePct: 18, manaRegenPct: 12 },
          keystoneId: "staff_supernova",
          tags: ["kostur", "supernowa", "aoe", "mana", "keystone"]
        }
      ]
    }
  ];

  const weaponGateIds = {};
  const weaponOuterNodes = {};

  for (const ws of WEAPON_SPECS) {
    const p = ws.prefix;
    const s = ws.spoke;
    const gateId = `${p}_gate`;
    const trunkLId = `${p}_trunk_l`;
    const trunkRId = `${p}_trunk_r`;
    const coreId = ws.coreNotable.id;
    const flankLId = `${p}_flank_l`;
    const flankRId = `${p}_flank_r`;

    weaponGateIds[s] = gateId;

    const pGate = polar(s, 200, 0);
    addNode({ id: gateId, ...ws.gate, type: "small", sector: ws.cls, weaponClass: ws.cls, x: pGate.x, y: pGate.y });
    link("start", gateId);

    const pTL = polar(s, 330, -0.115);
    const pTR = polar(s, 330, 0.115);
    addNode({ id: trunkLId, ...ws.trunkL, type: "small", sector: ws.cls, weaponClass: ws.cls, x: pTL.x, y: pTL.y });
    addNode({ id: trunkRId, ...ws.trunkR, type: "small", sector: ws.cls, weaponClass: ws.cls, x: pTR.x, y: pTR.y });
    link(gateId, trunkLId);
    link(gateId, trunkRId);

    const pCore = polar(s, 455, 0);
    addNode({ ...ws.coreNotable, type: "notable", sector: ws.cls, weaponClass: ws.cls, x: pCore.x, y: pCore.y });
    link(trunkLId, coreId);
    link(trunkRId, coreId);

    const pFL = polar(s, 480, -0.17);
    const pFR = polar(s, 480, 0.17);
    addNode({ id: flankLId, ...ws.flankL, type: "notable", sector: ws.cls, weaponClass: ws.cls, x: pFL.x, y: pFL.y });
    addNode({ id: flankRId, ...ws.flankR, type: "notable", sector: ws.cls, weaponClass: ws.cls, x: pFR.x, y: pFR.y });
    link(trunkLId, flankLId);
    link(trunkRId, flankRId);
    link(flankLId, coreId);
    link(flankRId, coreId);

    const offsets = [-0.16, 0, 0.16];
    const subMidIds = [];
    for (let b = 0; b < 3; b++) {
      const s1Id = `${p}_sub_${b}_a`;
      const s2Id = `${p}_sub_${b}_b`;
      const ksDef = ws.keystones[b];
      const p1 = polar(s, 610, offsets[b]);
      const p2 = polar(s, 745, offsets[b]);
      const pKs = polar(s, b === 1 ? 915 : 895, offsets[b]);
      addNode({ id: s1Id, ...ws.sub[b][0], type: "small", sector: ws.cls, weaponClass: ws.cls, x: p1.x, y: p1.y });
      addNode({ id: s2Id, ...ws.sub[b][1], type: "small", sector: ws.cls, weaponClass: ws.cls, x: p2.x, y: p2.y });
      addNode({ ...ksDef, type: "keystone", sector: ws.cls, weaponClass: ws.cls, x: pKs.x, y: pKs.y });

      if (b === 0) link(flankLId, s1Id);
      else if (b === 1) link(coreId, s1Id);
      else link(flankRId, s1Id);
      link(s1Id, s2Id);
      link(s2Id, ksDef.id);
      subMidIds.push(s1Id);
    }
    link(subMidIds[0], subMidIds[1]);
    link(subMidIds[1], subMidIds[2]);
    weaponOuterNodes[s] = { left: `${p}_sub_0_b`, right: `${p}_sub_2_b` };
  }

  // =========================================================================
  // 2. SZEŚĆ SEKTORÓW UNIWERSALNYCH (63 węzły, weaponClass = null)
  // =========================================================================
  const univGateIds = {};
  const univOuterNodes = {};

  // --- SEKTOR 1 (Spoke 1): Bastion i Przymierze Krwi (11 węzłów) ---
  {
    const s = 1;
    univGateIds[s] = "ft_gate";
    const p = (r, o = 0) => polar(s, r, o);
    addNode({ id: "ft_gate", name: "Żelazna Witalność", type: "small", sector: "fortress", icon: "shield", desc: "+28 Maks. Życia, +16 Pancerza.", stats: { maxHpFlat: 28, armorFlat: 16 }, tags: ["życie", "pancerz", "bastion"], ...p(200) });
    addNode({ id: "ft_hp_l", name: "Serce Olbrzyma", type: "small", sector: "fortress", icon: "shield", desc: "+6% Maks. Życia, +18 Maks. Życia.", stats: { maxHpPct: 6, maxHpFlat: 18 }, tags: ["życie", "hp"], ...p(330, -0.115) });
    addNode({ id: "ft_blood_r", name: "Żyły Krwi", type: "small", sector: "fortress", icon: "blood", desc: "+1.5% Kradzieży Życia, +24 Maks. Życia.", stats: { leechPct: 1.5, maxHpFlat: 24 }, tags: ["krew", "kradzież", "życie"], ...p(330, 0.115) });
    addNode({ id: "ft_not_bastion", name: "Mur Sanktuarium", type: "notable", sector: "fortress", icon: "shield", desc: "+18% Pancerza, +10% Limitu Bariery, +35 Maks. Życia.", stats: { armorPct: 18, maxBarrierPct: 0.10, maxHpFlat: 35 }, tags: ["pancerz", "bariera", "życie", "notable"], ...p(455, 0) });
    addNode({ id: "ft_not_parry", name: "Sztuka Parady", type: "notable", sector: "fortress", icon: "shield", desc: "-14% Odnowienia Parady [SPACJA], +0.05s okna Idealnej Parady.", stats: { guardCdRedPct: 14, parryWindowAdd: 0.05 }, tags: ["parada", "tarcza", "notable"], ...p(485, -0.17) });
    addNode({ id: "ft_not_sanguine", name: "Dar Krwi", type: "notable", sector: "fortress", icon: "blood", desc: "+8% Maks. Życia, +2.5% Kradzieży Życia, +10% Mocy Zaklęć.", stats: { maxHpPct: 8, leechPct: 2.5, spellPct: 10 }, tags: ["krew", "kradzież", "życie", "notable"], ...p(485, 0.17) });
    addNode({ id: "ft_arm_1", name: "Płyty Hartowane", type: "small", sector: "fortress", icon: "shield", desc: "+14% Pancerza, +25 Pancerza.", stats: { armorPct: 14, armorFlat: 25 }, tags: ["pancerz", "twierdza"], ...p(620, -0.14) });
    addNode({ id: "ft_arm_2", name: "Niezłomna Zbroja", type: "small", sector: "fortress", icon: "shield", desc: "+7% Maks. Życia, +6% Limitu Bariery.", stats: { maxHpPct: 7, maxBarrierPct: 0.06 }, tags: ["życie", "bariera", "twierdza"], ...p(750, -0.14) });
    addNode({ id: "ft_bld_1", name: "Rytuał Szkarłatu", type: "small", sector: "fortress", icon: "blood", desc: "+8% Mocy Zaklęć, +1.5% Kradzieży Życia.", stats: { spellPct: 8, leechPct: 1.5 }, tags: ["krew", "przymierze", "zaklęcia"], ...p(620, 0.14) });
    addNode({
      id: "ks_iron_fortress",
      name: "Żelazna Twierdza",
      type: "keystone",
      sector: "fortress",
      icon: "shield",
      desc: "+55% Pancerza, +20% Maks. Życia i +15% Limitu Bariery, ale tracisz -12% Szybkości Ruchu.",
      stats: { armorPct: 55, maxHpPct: 20, maxBarrierPct: 0.15, movePct: -12 },
      keystoneId: "iron_fortress",
      tags: ["pancerz", "życie", "bariera", "twierdza", "obrona", "keystone"],
      ...p(900, -0.14)
    });
    addNode({
      id: "ks_blood_covenant",
      name: "Przymierze Krwi",
      type: "keystone",
      sector: "fortress",
      icon: "blood",
      desc: "Zaklęcia kosztują 0 Many — zamiast tego spalają 6% bieżącego Życia (nie mogą zabić), ale zyskują +32% więcej obrażeń oraz +4% Kradzieży Życia!",
      stats: { leechPct: 4 },
      keystoneId: "blood_covenant",
      tags: ["krew", "mana", "zaklęcia", "kradzież", "przymierze", "keystone"],
      ...p(895, 0.14)
    });
    link("start", "ft_gate");
    link("ft_gate", "ft_hp_l");
    link("ft_gate", "ft_blood_r");
    link("ft_hp_l", "ft_not_bastion");
    link("ft_blood_r", "ft_not_bastion");
    link("ft_hp_l", "ft_not_parry");
    link("ft_blood_r", "ft_not_sanguine");
    link("ft_not_parry", "ft_not_bastion");
    link("ft_not_sanguine", "ft_not_bastion");
    link("ft_not_parry", "ft_arm_1");
    link("ft_not_bastion", "ft_arm_1");
    link("ft_arm_1", "ft_arm_2");
    link("ft_arm_2", "ks_iron_fortress");
    link("ft_not_sanguine", "ft_bld_1");
    link("ft_not_bastion", "ft_bld_1");
    link("ft_arm_1", "ft_bld_1");
    link("ft_bld_1", "ks_blood_covenant");
    univOuterNodes[s] = { left: "ft_arm_2", right: "ft_bld_1" };
  }

  // --- SEKTOR 2 (Spoke 3): Szał i Krytyk (11 węzłów — zawiera Pakt Szklanego Boga!) ---
  {
    const s = 3;
    univGateIds[s] = "fy_gate";
    const p = (r, o = 0) => polar(s, r, o);
    addNode({ id: "fy_gate", name: "Oko Burzy", type: "small", sector: "fury", icon: "crit", desc: "+4% Szansy na Krytyk, +5% Szybkości Ataku.", stats: { critFlat: 4, apsPct: 5 }, tags: ["kryt", "szybkość", "szał"], ...p(200) });
    addNode({ id: "fy_spd_l", name: "Krwawy Zryw", type: "small", sector: "fury", icon: "speed", desc: "+7% Szybkości Ataku, +5% Szybkości Ruchu.", stats: { apsPct: 7, movePct: 5 }, tags: ["szybkość", "ruch", "pęd"], ...p(330, -0.115) });
    addNode({ id: "fy_crt_r", name: "Precyzyjne Oko", type: "small", sector: "fury", icon: "crit", desc: "+5% Szansy na Krytyk, +12% Obrażeń Krytycznych.", stats: { critFlat: 5, critDmgPct: 12 }, tags: ["kryt", "obrażenia"], ...p(330, 0.115) });
    addNode({ id: "fy_not_deadeye", name: "Serce Krytyka", type: "notable", sector: "fury", icon: "crit", desc: "+8% Szansy na Krytyk, +24% Obrażeń Krytycznych.", stats: { critFlat: 8, critDmgPct: 24 }, tags: ["kryt", "notable"], ...p(455, 0) });
    addNode({ id: "fy_not_wind", name: "Bieg Wichru", type: "notable", sector: "fury", icon: "speed", desc: "+12% Szybkości Ruchu, +10% Szybkości Ataku, +5% Uniku.", stats: { movePct: 12, apsPct: 10, evasionFlat: 5 }, tags: ["ruch", "szybkość", "unik", "notable"], ...p(485, -0.17) });
    addNode({ id: "fy_not_glass", name: "Kruche Ostrze", type: "notable", sector: "fury", icon: "crit", desc: "+14% Obrażeń Ataku i Zaklęć, +22% Obrażeń Krytycznych.", stats: { atkPct: 14, spellPct: 14, critDmgPct: 22 }, tags: ["kryt", "atak", "zaklęcia", "szkło", "notable"], ...p(485, 0.17) });
    addNode({ id: "fy_mom_1", name: "Impuls Natarcia", type: "small", sector: "fury", icon: "speed", desc: "+7% Szybkości Ruchu, +7% Obrażeń Ataku.", stats: { movePct: 7, atkPct: 7 }, tags: ["pęd", "ruch", "atak"], ...p(620, -0.14) });
    addNode({ id: "fy_gls_1", name: "Szklana Furia", type: "small", sector: "fury", icon: "crit", desc: "+18% Obrażeń Krytycznych, +5% Szansy na Krytyk.", stats: { critDmgPct: 18, critFlat: 5 }, tags: ["szkło", "kryt"], ...p(620, 0.14) });
    addNode({ id: "fy_gls_2", name: "Krawędź Otchłani", type: "small", sector: "fury", icon: "crit", desc: "+22% Obrażeń Krytycznych, +8% Szybkości Ataku.", stats: { critDmgPct: 22, apsPct: 8 }, tags: ["szkło", "kryt", "szybkość"], ...p(755, 0.14) });
    addNode({
      id: "ks_destroyer_momentum",
      name: "Pęd Niszczyciela",
      type: "keystone",
      sector: "fury",
      icon: "speed",
      desc: "Bieg WASD ładuje Pęd: do +25% wszystkich obrażeń i +18% Szybkości Ruchu podczas ruchu, a każde zabójstwo daje +1 stos Szału Bojowego!",
      stats: { movePct: 8 },
      keystoneId: "destroyer_momentum",
      tags: ["pęd", "ruch", "szał", "obrażenia", "keystone"],
      ...p(895, -0.14)
    });
    addNode({
      id: "ks_glass_god_pact",
      name: "Pakt Szklanego Boga",
      type: "keystone",
      sector: "fury",
      icon: "crown",
      desc: "EKSTREMALNY PAKT: 100% Gwarantowany Krytyk na WSZYSTKIM (broń, zaklęcia i moce) oraz +40% Obrażeń Krytycznych, ale otrzymujesz 500% (5×) obrażeń!",
      stats: { critDmgPct: 40 },
      keystoneId: "glass_god_pact",
      tags: ["szkło", "kryt", "pakt", "hardcore", "100%", "keystone"],
      ...p(930, 0.14)
    });
    link("start", "fy_gate");
    link("fy_gate", "fy_spd_l");
    link("fy_gate", "fy_crt_r");
    link("fy_spd_l", "fy_not_deadeye");
    link("fy_crt_r", "fy_not_deadeye");
    link("fy_spd_l", "fy_not_wind");
    link("fy_crt_r", "fy_not_glass");
    link("fy_not_wind", "fy_not_deadeye");
    link("fy_not_glass", "fy_not_deadeye");
    link("ft_not_sanguine", "fy_not_wind"); // Cross bridge
    link("fy_not_wind", "fy_mom_1");
    link("fy_not_deadeye", "fy_mom_1");
    link("fy_mom_1", "ks_destroyer_momentum");
    link("fy_not_glass", "fy_gls_1");
    link("fy_not_deadeye", "fy_gls_1");
    link("fy_mom_1", "fy_gls_1");
    link("fy_gls_1", "fy_gls_2");
    link("fy_gls_2", "ks_glass_god_pact");
    univOuterNodes[s] = { left: "fy_mom_1", right: "fy_gls_2" };
  }

  // --- SEKTOR 3 (Spoke 5): Alchemia i Plaga (10 węzłów) ---
  {
    const s = 5;
    univGateIds[s] = "al_gate";
    const p = (r, o = 0) => polar(s, r, o);
    addNode({ id: "al_gate", name: "Fiolka Zielarza", type: "small", sector: "alchemy", icon: "potion", desc: "+15% Szybszego ładowania Mikstur, +10% Obrażeń DoT.", stats: { flaskChargeGainPct: 15, dotDmgPct: 10 }, tags: ["mikstura", "dot", "alchemia"], ...p(200) });
    addNode({ id: "al_flk_l", name: "Destylacja", type: "small", sector: "alchemy", icon: "potion", desc: "+16% Siły Mikstur, +12% ładowania Mikstur.", stats: { flaskEffectPct: 16, flaskChargeGainPct: 12 }, tags: ["mikstura", "alchemia"], ...p(330, -0.115) });
    addNode({ id: "al_dot_r", name: "Jad Żmii", type: "small", sector: "alchemy", icon: "poison", desc: "+16% Obrażeń DoT (Trucizna/Krwawienie/Podpalenie).", stats: { dotDmgPct: 16 }, tags: ["trucizna", "krwawienie", "podpalenie", "dot"], ...p(330, 0.115) });
    addNode({ id: "al_not_plague", name: "Mistrz Plagi", type: "notable", sector: "alchemy", icon: "poison", desc: "+24% Obrażeń DoT, +12% Obszaru AoE, +2% Kradzieży Życia.", stats: { dotDmgPct: 24, aoePct: 12, leechPct: 2 }, tags: ["trucizna", "krwawienie", "dot", "notable"], ...p(455, 0) });
    addNode({ id: "al_not_elixirs", name: "Pas Alchemika", type: "notable", sector: "alchemy", icon: "potion", desc: "+25% ładowania Mikstur, +20% Siły Mikstur, +25 Maks. Życia.", stats: { flaskChargeGainPct: 25, flaskEffectPct: 20, maxHpFlat: 25 }, tags: ["mikstura", "alchemia", "notable"], ...p(485, -0.17) });
    addNode({ id: "al_not_pierce_arm", name: "Kruszyciel Zbroi", type: "notable", sector: "alchemy", icon: "hammer", desc: "+14% Obrażeń Ataku, +14% Obrażeń w Bossów, +12% Obrażeń DoT.", stats: { atkPct: 14, bossDmgPct: 14, dotDmgPct: 12 }, tags: ["pancerz", "boss", "dot", "notable"], ...p(485, 0.17) });
    addNode({ id: "al_flk_1", name: "Błyskawiczny Łyk", type: "small", sector: "alchemy", icon: "potion", desc: "+18% ładowania Mikstur, +6% Szybkości Ruchu.", stats: { flaskChargeGainPct: 18, movePct: 6 }, tags: ["mikstura", "ruch", "alchemik"], ...p(635, -0.14) });
    addNode({ id: "al_un_1", name: "Niezłomna Siła", type: "small", sector: "alchemy", icon: "poison", desc: "+16% Obrażeń DoT, +8% Obrażeń Ataku.", stats: { dotDmgPct: 16, atkPct: 8 }, tags: ["dot", "atak", "niezłomny"], ...p(635, 0.14) });
    addNode({
      id: "ks_alchemist_rush",
      name: "Alchemik Pędu",
      type: "keystone",
      sector: "alchemy",
      icon: "potion",
      desc: "+45% Szybszego ładowania wszystkich 3 Mikstur, +35% Siły i czasu działania Mikstur, a wypicie Mikstury daje +15% obrażeń na 4s!",
      stats: { flaskChargeGainPct: 45, flaskEffectPct: 35 },
      keystoneId: "alchemist_rush",
      tags: ["mikstura", "alchemik", "pęd", "leczenie", "mana", "keystone"],
      ...p(890, -0.14)
    });
    addNode({
      id: "ks_unyielding_blow",
      name: "Niezłomny Cios",
      type: "keystone",
      sector: "alchemy",
      icon: "hammer",
      desc: "Twoje ciosy i zaklęcia ignorują 18% pancerza wrogów, zadają +30% obrażeń DoT i podnoszą limit stosów Krwawienia oraz Trucizny o +1!",
      stats: { dotDmgPct: 30 },
      keystoneId: "unyielding_blow",
      tags: ["pancerz", "dot", "krwawienie", "trucizna", "niezłomny", "keystone"],
      ...p(890, 0.14)
    });
    link("start", "al_gate");
    link("al_gate", "al_flk_l");
    link("al_gate", "al_dot_r");
    link("al_flk_l", "al_not_plague");
    link("al_dot_r", "al_not_plague");
    link("al_flk_l", "al_not_elixirs");
    link("al_dot_r", "al_not_pierce_arm");
    link("al_not_elixirs", "al_not_plague");
    link("al_not_pierce_arm", "al_not_plague");
    link("al_not_elixirs", "al_flk_1");
    link("al_not_plague", "al_flk_1");
    link("al_flk_1", "ks_alchemist_rush");
    link("al_not_pierce_arm", "al_un_1");
    link("al_not_plague", "al_un_1");
    link("al_flk_1", "al_un_1");
    link("al_un_1", "ks_unyielding_blow");
    univOuterNodes[s] = { left: "al_flk_1", right: "al_un_1" };
  }

  // --- SEKTOR 4 (Spoke 7): Żywioły i Kataklizm (9 węzłów) ---
  {
    const s = 7;
    univGateIds[s] = "el_gate";
    const p = (r, o = 0) => polar(s, r, o);
    addNode({ id: "el_gate", name: "Iskra Żywiołów", type: "small", sector: "elements", icon: "fire", desc: "+10% Obrażeń Żywiołów, +6% Obszaru AoE.", stats: { elemDmgPct: 10, aoePct: 6 }, tags: ["żywioły", "ogień", "mróz", "błyskawica"], ...p(200) });
    addNode({ id: "el_aoe_l", name: "Rozszerzona Fala", type: "small", sector: "elements", icon: "spark", desc: "+12% Obszaru AoE, +8% Mocy Zaklęć.", stats: { aoePct: 12, spellPct: 8 }, tags: ["aoe", "obszar", "zaklęcia"], ...p(330, -0.115) });
    addNode({ id: "el_rx_r", name: "Kataliza Mocy", type: "small", sector: "elements", icon: "lightning", desc: "+16% Obrażeń Reakcji Żywiołów, +8% Obrażeń Żywiołów.", stats: { reactionDmgPct: 16, elemDmgPct: 8 }, tags: ["reakcje", "żywioły"], ...p(330, 0.115) });
    addNode({ id: "el_not_triad", name: "Triada Żywiołów", type: "notable", sector: "elements", icon: "fire", desc: "+18% Obrażeń Żywiołów, +20% Obrażeń Reakcji Żywiołów.", stats: { elemDmgPct: 18, reactionDmgPct: 20 }, tags: ["żywioły", "reakcje", "notable"], ...p(455, 0) });
    addNode({ id: "el_not_orbit", name: "Wirujące Runy", type: "notable", sector: "elements", icon: "spells", desc: "+1 dodatkowy pocisk zaklęć, +1 orbitujące ostrze (podnosi limit orbitali do 20!) i +12% AoE.", stats: { extraProjectiles: 1, extraOrbitals: 1, aoePct: 12 }, tags: ["pocisk", "orbita", "aoe", "notable"], ...p(485, -0.17) });
    addNode({ id: "el_not_storm", name: "Łuk Kataklizmu", type: "notable", sector: "elements", icon: "lightning", desc: "+1 Przeskok zaklęć łańcuchowych, +15% Obrażeń Żywiołów, +12% Obrażeń DoT.", stats: { extraChains: 1, elemDmgPct: 15, dotDmgPct: 12 }, tags: ["łańcuch", "przeskok", "żywioły", "notable"], ...p(485, 0.17) });
    addNode({ id: "el_cat_1", name: "Rezonans Burzy", type: "small", sector: "elements", icon: "lightning", desc: "+16% Obrażeń Reakcji Żywiołów, +10% AoE.", stats: { reactionDmgPct: 16, aoePct: 10 }, tags: ["reakcje", "aoe", "kataklizm"], ...p(635, -0.10) });
    addNode({ id: "el_cat_2", name: "Wulkaniczna Furia", type: "small", sector: "elements", icon: "fire", desc: "+14% Obrażeń Żywiołów, +10% Mocy Zaklęć.", stats: { elemDmgPct: 14, spellPct: 10 }, tags: ["żywioły", "ogień", "kataklizm"], ...p(635, 0.10) });
    addNode({
      id: "ks_cataclysm_master",
      name: "Mistrz Kataklizmu",
      type: "keystone",
      sector: "elements",
      icon: "fire",
      desc: "+45% Obrażeń Reakcji Żywiołów, -25% odnowienia Reakcji, +20% Obszaru AoE oraz +18% więcej obrażeń przeciw wrogom z ≥2 statusami!",
      stats: { reactionDmgPct: 45, aoePct: 20 },
      keystoneId: "cataclysm_master",
      tags: ["kataklizm", "reakcje", "żywioły", "aoe", "statusy", "keystone"],
      ...p(895, 0)
    });
    link("start", "el_gate");
    link("el_gate", "el_aoe_l");
    link("el_gate", "el_rx_r");
    link("el_aoe_l", "el_not_triad");
    link("el_rx_r", "el_not_triad");
    link("el_aoe_l", "el_not_orbit");
    link("el_rx_r", "el_not_storm");
    link("el_not_orbit", "el_not_triad");
    link("el_not_storm", "el_not_triad");
    link("el_not_orbit", "el_cat_1");
    link("el_not_triad", "el_cat_1");
    link("el_not_storm", "el_cat_2");
    link("el_not_triad", "el_cat_2");
    link("el_cat_1", "el_cat_2");
    link("el_cat_1", "ks_cataclysm_master");
    link("el_cat_2", "ks_cataclysm_master");
    univOuterNodes[s] = { left: "el_cat_1", right: "el_cat_2" };
  }

  // --- SEKTOR 5 (Spoke 9): 🔵 Arcymag Many (12 węzłów — pełny sektor Many!) ---
  {
    const s = 9;
    univGateIds[s] = "am_gate";
    const p = (r, o = 0) => polar(s, r, o);
    addNode({ id: "am_gate", name: "Źródło Many", type: "small", sector: "archmage", icon: "mana", desc: "+16 Maks. Many, +12% Regeneracji Many.", stats: { manaFlat: 16, manaRegenPct: 12 }, tags: ["mana", "regen", "arcymag"], ...p(200) });
    addNode({ id: "am_pool_l", name: "Głębia Eteru", type: "small", sector: "archmage", icon: "mana", desc: "+12% Maks. Many, +14 Maks. Many.", stats: { manaPct: 12, manaFlat: 14 }, tags: ["mana", "arcymag"], ...p(330, -0.115) });
    addNode({ id: "am_flow_r", name: "Bystry Strumień", type: "small", sector: "archmage", icon: "mana", desc: "+16% Regeneracji Many, -7% Kosztu Many zaklęć.", stats: { manaRegenPct: 16, manaCostRedPct: 7 }, tags: ["mana", "regen", "koszt"], ...p(330, 0.115) });
    addNode({ id: "am_not_wellspring", name: "Studnia Arcymaga", type: "notable", sector: "archmage", icon: "mana", desc: "+28 Maks. Many, +18% Maks. Many, +20% Regeneracji Many.", stats: { manaFlat: 28, manaPct: 18, manaRegenPct: 20 }, tags: ["mana", "regen", "arcymag", "notable"], ...p(455, 0) });
    addNode({ id: "am_not_siphon", name: "Syfon Eteryczny", type: "notable", sector: "archmage", icon: "mana", desc: "+2.5% Kradzieży Many, +3 Many za zabójstwo, -10% Kosztu Many.", stats: { manaLeechPct: 2.5, manaOnKill: 3, manaCostRedPct: 10 }, tags: ["mana", "kradzież", "koszt", "notable"], ...p(485, -0.17) });
    addNode({ id: "am_not_clarity", name: "Jasność Umysłu", type: "notable", sector: "archmage", icon: "spells", desc: "+14% Mocy Zaklęć, +10% Maks. Many, +8% Limitu Bariery.", stats: { spellPct: 14, manaPct: 10, maxBarrierPct: 0.08 }, tags: ["mana", "zaklęcia", "bariera", "notable"], ...p(485, 0.17) });
    addNode({ id: "am_res_1", name: "Naczynie Mocy", type: "small", sector: "archmage", icon: "mana", desc: "+15% Maks. Many, +16 Maks. Many.", stats: { manaPct: 15, manaFlat: 16 }, tags: ["mana", "rezerwuar"], ...p(620, -0.16) });
    addNode({ id: "am_mom_1", name: "Tarcza Umysłu", type: "small", sector: "archmage", icon: "mana", desc: "+12% Maks. Many, +18% Regeneracji Many.", stats: { manaPct: 12, manaRegenPct: 18 }, tags: ["mana", "umysł", "obrona"], ...p(620, 0) });
    addNode({ id: "am_ovr_1", name: "Napięcie Eteru", type: "small", sector: "archmage", icon: "spells", desc: "+12% Mocy Zaklęć, +14 Maks. Many.", stats: { spellPct: 12, manaFlat: 14 }, tags: ["mana", "przeciążenie", "arcymag"], ...p(620, 0.16) });
    addNode({
      id: "ks_archmage_reservoir",
      name: "Rezerwuar Arcymaga",
      type: "keystone",
      sector: "archmage",
      icon: "mana",
      desc: "+35% Maks. Many, +30% Regeneracji Many oraz zyskujesz +10% swojej Maks. Many jako dodatkową płaską Moc Zaklęć!",
      stats: { manaPct: 35, manaRegenPct: 30 },
      keystoneId: "archmage_reservoir",
      tags: ["mana", "arcymag", "rezerwuar", "zaklęcia", "regen", "keystone"],
      ...p(895, -0.16)
    });
    addNode({
      id: "ks_mind_over_matter",
      name: "Umysł Ponad Materią",
      type: "keystone",
      sector: "archmage",
      icon: "shield",
      desc: "30% otrzymywanych obrażeń zostaje pochłonięte przez Manę zanim zbije Twoje Życie! Dodatkowo +15% Maks. Many.",
      stats: { manaPct: 15 },
      keystoneId: "mind_over_matter",
      tags: ["mana", "obrona", "umysł", "życie", "arcymag", "keystone"],
      ...p(920, 0)
    });
    addNode({
      id: "ks_archmage_overload",
      name: "Przeciążenie Arcymaga",
      type: "keystone",
      sector: "archmage",
      icon: "spells",
      desc: "Każde zaklęcie spala dodatkowo 10% obecnej Many, dodając +135% spalonej Many jako płaskie obrażenia bazowe zaklęcia!",
      stats: { manaFlat: 24 },
      keystoneId: "archmage_overload",
      tags: ["mana", "arcymag", "przeciążenie", "zaklęcia", "obrażenia", "keystone"],
      ...p(895, 0.16)
    });
    link("start", "am_gate");
    link("am_gate", "am_pool_l");
    link("am_gate", "am_flow_r");
    link("am_pool_l", "am_not_wellspring");
    link("am_flow_r", "am_not_wellspring");
    link("am_pool_l", "am_not_siphon");
    link("am_flow_r", "am_not_clarity");
    link("am_not_siphon", "am_not_wellspring");
    link("am_not_clarity", "am_not_wellspring");
    link("am_not_siphon", "am_res_1");
    link("am_not_wellspring", "am_mom_1");
    link("am_not_clarity", "am_ovr_1");
    link("am_res_1", "am_mom_1");
    link("am_mom_1", "am_ovr_1");
    link("am_res_1", "ks_archmage_reservoir");
    link("am_mom_1", "ks_mind_over_matter");
    link("am_ovr_1", "ks_archmage_overload");
    univOuterNodes[s] = { left: "am_res_1", right: "am_ovr_1" };
  }

  // --- SEKTOR 6 (Spoke 10): 👑 Monolit i Pogromcy (10 węzłów) ---
  {
    const s = 10;
    univGateIds[s] = "ms_gate";
    const p = (r, o = 0) => polar(s, r, o);
    addNode({ id: "ms_gate", name: "Skupienie Mistrza", type: "small", sector: "mastery", icon: "spells", desc: "+8% Mocy Zaklęć, +5% Skrócenia Odnowienia (CDR).", stats: { spellPct: 8, cdrPct: 5 }, tags: ["zaklęcia", "cdr", "monolit"], ...p(200) });
    addNode({ id: "ms_cdr_l", name: "Rytm Wieczności", type: "small", sector: "mastery", icon: "spells", desc: "+7% Skrócenia Odnowienia (CDR), +10% Regeneracji Many.", stats: { cdrPct: 7, manaRegenPct: 10 }, tags: ["cdr", "mana", "zaklęcia"], ...p(330, -0.115) });
    addNode({ id: "ms_bos_r", name: "Znak Łowcy Bossów", type: "small", sector: "mastery", icon: "crown", desc: "+12% Obrażeń w Bossów i Elity, +6% Ataku.", stats: { bossDmgPct: 12, atkPct: 6 }, tags: ["boss", "elity", "tytan"], ...p(330, 0.115) });
    addNode({ id: "ms_not_archon", name: "Pieczęć Archonta", type: "notable", sector: "mastery", icon: "spells", desc: "+16% Mocy Zaklęć, +10% CDR, +5% Szansy na Krytyk.", stats: { spellPct: 16, cdrPct: 10, critFlat: 5 }, tags: ["zaklęcia", "cdr", "kryt", "notable"], ...p(455, 0) });
    addNode({ id: "ms_not_focus", name: "Jedna Myśl", type: "notable", sector: "mastery", icon: "spells", desc: "+18% Mocy Zaklęć, -10% Kosztu Many, +10% Obszaru AoE.", stats: { spellPct: 18, manaCostRedPct: 10, aoePct: 10 }, tags: ["monolit", "zaklęcia", "mana", "notable"], ...p(485, -0.17) });
    addNode({ id: "ms_not_hunter", name: "Pogromca Elit", type: "notable", sector: "mastery", icon: "crown", desc: "+18% Obrażeń w Bossów i Elity, +16% Obrażeń Krytycznych.", stats: { bossDmgPct: 18, critDmgPct: 16 }, tags: ["boss", "elity", "kryt", "notable"], ...p(485, 0.17) });
    addNode({ id: "ms_mon_1", name: "Filar Skoncentrowany", type: "small", sector: "mastery", icon: "spells", desc: "+12% Mocy Zaklęć, +6% CDR.", stats: { spellPct: 12, cdrPct: 6 }, tags: ["monolit", "cdr", "zaklęcia"], ...p(635, -0.14) });
    addNode({ id: "ms_tit_1", name: "Cios w Kolosa", type: "small", sector: "mastery", icon: "crown", desc: "+14% Obrażeń w Bossów i Elity, +4% Szansy na Krytyk.", stats: { bossDmgPct: 14, critFlat: 4 }, tags: ["boss", "tytan", "kryt"], ...p(635, 0.14) });
    addNode({
      id: "ks_single_spell_monolith",
      name: "Monolit Jednego Zaklęcia",
      type: "keystone",
      sector: "mastery",
      icon: "spells",
      desc: "Jeśli masz obsadzony dokładnie 1 aktywny Łańcuch Zaklęć, to zaklęcie zyskuje +65% więcej obrażeń, -25% Odnowienia oraz +25% Obszaru AoE!",
      stats: { spellPct: 10 },
      keystoneId: "single_spell_monolith",
      tags: ["monolit", "zaklęcia", "cdr", "aoe", "jedno", "keystone"],
      ...p(895, -0.14)
    });
    addNode({
      id: "ks_titan_slayer",
      name: "Pogromca Tytanów",
      type: "keystone",
      sector: "mastery",
      icon: "crown",
      desc: "+35% więcej obrażeń przeciwko Bossom i Elitom oraz natychmiastowe Dobicie Elit poniżej 12% Życia i Bossów poniżej 8% Życia!",
      stats: { bossDmgPct: 35 },
      keystoneId: "titan_slayer",
      tags: ["boss", "elity", "tytan", "dobicie", "egzekucja", "keystone"],
      ...p(895, 0.14)
    });
    link("start", "ms_gate");
    link("ms_gate", "ms_cdr_l");
    link("ms_gate", "ms_bos_r");
    link("ms_cdr_l", "ms_not_archon");
    link("ms_bos_r", "ms_not_archon");
    link("ms_cdr_l", "ms_not_focus");
    link("ms_bos_r", "ms_not_hunter");
    link("ms_not_focus", "ms_not_archon");
    link("ms_not_hunter", "ms_not_archon");
    link("ms_not_focus", "ms_mon_1");
    link("ms_not_archon", "ms_mon_1");
    link("ms_mon_1", "ks_single_spell_monolith");
    link("ms_not_hunter", "ms_tit_1");
    link("ms_not_archon", "ms_tit_1");
    link("ms_mon_1", "ms_tit_1");
    link("ms_tit_1", "ks_titan_slayer");
    univOuterNodes[s] = { left: "ms_mon_1", right: "ms_tit_1" };
  }

  // =========================================================================
  // 3. PIERŚCIENIE POŁĄCZEŃ I 11 MOSTÓW OBWODOWYCH (weaponClass = null)
  // =========================================================================
  // A) Pełny Wewnętrzny Pierścień (łączy wszystkie 11 bramek w koło wokół Serca Run!)
  const allGates = [];
  for (let i = 0; i < SPOKE_COUNT; i++) {
    allGates.push(weaponGateIds[i] || univGateIds[i]);
  }
  for (let i = 0; i < SPOKE_COUNT; i++) {
    link(allGates[i], allGates[(i + 1) % SPOKE_COUNT]);
  }

  // B) 11 Mostów Obwodowych na zewnętrznym pierścieniu (r = 685, weaponClass = null)
  const BRIDGE_DEFS = [
    { name: "Most Woli", icon: "shield", desc: "+18 Maks. Życia, +6% Obrażeń Ataku.", stats: { maxHpFlat: 18, atkPct: 6 }, tags: ["most", "życie", "atak"] },
    { name: "Most Zwinności", icon: "speed", desc: "+5% Szybkości Ruchu, +5% Szybkości Ataku.", stats: { movePct: 5, apsPct: 5 }, tags: ["most", "ruch", "szybkość"] },
    { name: "Most Precyzji", icon: "crit", desc: "+4% Szansy na Krytyk, +10% Obrażeń Krytycznych.", stats: { critFlat: 4, critDmgPct: 10 }, tags: ["most", "kryt"] },
    { name: "Most Cienia", icon: "dagger", desc: "+4% Uniku, +5% Szybkości Ataku.", stats: { evasionFlat: 4, apsPct: 5 }, tags: ["most", "unik", "szybkość"] },
    { name: "Most Jadu", icon: "poison", desc: "+12% Obrażeń DoT, +10% ładowania Mikstur.", stats: { dotDmgPct: 12, flaskChargeGainPct: 10 }, tags: ["most", "dot", "mikstura"] },
    { name: "Most Siły", icon: "hammer", desc: "+20 Maks. Życia, +16 Pancerza.", stats: { maxHpFlat: 20, armorFlat: 16 }, tags: ["most", "życie", "pancerz"] },
    { name: "Most Wstrząsu", icon: "fire", desc: "+8% Obszaru AoE, +8% Obrażeń Żywiołów.", stats: { aoePct: 8, elemDmgPct: 8 }, tags: ["most", "aoe", "żywioły"] },
    { name: "Most Konwergencji", icon: "spark", desc: "+10% Obrażeń Reakcji, +7% Mocy Zaklęć.", stats: { reactionDmgPct: 10, spellPct: 7 }, tags: ["most", "reakcje", "zaklęcia"] },
    { name: "Most Eteru", icon: "mana", desc: "+14 Maks. Many, +10% Regeneracji Many.", stats: { manaFlat: 14, manaRegenPct: 10 }, tags: ["most", "mana", "regen"] },
    { name: "Most Koncentracji", icon: "spells", desc: "+5% CDR, +8% Mocy Zaklęć.", stats: { cdrPct: 5, spellPct: 8 }, tags: ["most", "cdr", "zaklęcia"] },
    { name: "Most Bohatera", icon: "crown", desc: "+6% Ataku, +6% Mocy Zaklęć, +16 Maks. Życia.", stats: { atkPct: 6, spellPct: 6, maxHpFlat: 16 }, tags: ["most", "atak", "zaklęcia", "życie"] }
  ];

  for (let i = 0; i < SPOKE_COUNT; i++) {
    const next = (i + 1) % SPOKE_COUNT;
    const bId = `bridge_${i}`;
    const pos = polar(i, 685, SPOKE_STEP * 0.5);
    addNode({
      id: bId,
      ...BRIDGE_DEFS[i],
      type: "small",
      sector: "bridges",
      weaponClass: null,
      x: pos.x,
      y: pos.y
    });
    const leftAnchor = (weaponOuterNodes[i] && weaponOuterNodes[i].right) || (univOuterNodes[i] && univOuterNodes[i].right);
    const rightAnchor = (weaponOuterNodes[next] && weaponOuterNodes[next].left) || (univOuterNodes[next] && univOuterNodes[next].left);
    if (leftAnchor) link(leftAnchor, bId);
    if (rightAnchor) link(bId, rightAnchor);
  }

  // Zbuduj symetryczną listę sąsiedztwa (adjacency)
  const adjacency = {};
  for (const n of nodeList) adjacency[n.id] = [];
  for (const [a, b] of edges) {
    adjacency[a].push(b);
    adjacency[b].push(a);
  }

  const SKILL_TREE_UI_ASSETS = {
    socketsSheet: "img/ui/v3/skill_node_sockets_sheet.png",
    buttonFrame: "img/ui/v3/skill_tree_btn_frame.png",
    barFrame: "img/ui/v3/skill_tree_bar_frame.png"
  };

  const SKILL_TREE_CATALOG = {
    version: "v0.9.5",
    startId: "start",
    sectors: SKILL_TREE_SECTORS,
    uiAssets: SKILL_TREE_UI_ASSETS,
    nodes,
    list: nodeList,
    edges,
    adjacency
  };

  return {
    SKILL_TREE_CATALOG,
    SKILL_TREE_SECTORS,
    SKILL_TREE_UI_ASSETS,
    SKILL_TREE_NODES: nodes,
    SKILL_TREE_LIST: nodeList,
    SKILL_TREE_EDGES: edges,
    SKILL_TREE_ADJ: adjacency
  };
});
