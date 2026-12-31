/* Katalog Grafu Wielkiego Drzewka Umiejętności PoE 2.0 (~185 węzłów, Horda Podziemi v0.9.6).
 * Odpowiada za: 3 Wielkie Magistrale (Szlak Stali / Cienia / Eteru), Obwodnicę Środkową, 5 Komnat Broni (15 ekskluzywnych Stylów) i 6 Konstelacji Uniwersalnych (11 Keystonów z trade-offami).
 * Przyjmuje: brak zależności zewnętrznych (czyste dane deklaratywne); gwarantuje brak mostów obwodowych i budżet min. 12 pkt do 1. Keystona.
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

  const DEG = Math.PI / 180;

  function pol(deg, radius) {
    const a = deg * DEG;
    return {
      x: Math.round(Math.cos(a) * radius),
      y: Math.round(Math.sin(a) * radius)
    };
  }

  const EXCLUSIVE_GROUP_LABELS = {
    style_sword: "Styl Miecza (1 z 4)",
    style_warhammer: "Styl Młota (1 z 4)",
    style_bow: "Styl Łuku (1 z 4)",
    style_daggers: "Styl Sztyletów (1 z 4)",
    style_staff: "Styl Kostura (1 z 4)",
    resource_pact: "Pakt Zasobów (Krew vs Arcymag)",
    crit_doctrine: "Doktryna Krytyka (Szkło vs Niezłomność)"
  };

  const SKILL_TREE_SECTORS = {
    core: { id: "core", name: "Serce Run", shortName: "Start", color: "#facc15", weaponClass: null, angle: null },
    highways: { id: "highways", name: "Wielkie Magistrale", shortName: "Szlak", color: "#94a3b8", weaponClass: null, angle: null },
    sword: { id: "sword", name: "Komnata Miecza", shortName: "Miecz", color: "#f8fafc", weaponClass: "sword", angle: -118 },
    warhammer: { id: "warhammer", name: "Komnata Młota", shortName: "Młot", color: "#fb923c", weaponClass: "warhammer", angle: 178 },
    fortress: { id: "fortress", name: "Bastion i Przymierze Krwi", shortName: "Bastion", color: "#f59e0b", weaponClass: null, angle: -150 },
    bow: { id: "bow", name: "Komnata Łuku", shortName: "Łuk", color: "#a3e635", weaponClass: "bow", angle: -62 },
    fury: { id: "fury", name: "Szał i Krytyk", shortName: "Krytyk", color: "#fb7185", weaponClass: null, angle: -30 },
    daggers: { id: "daggers", name: "Komnata Sztyletów", shortName: "Sztylety", color: "#f43f5e", weaponClass: "daggers", angle: 2 },
    alchemy: { id: "alchemy", name: "Alchemia i Plaga", shortName: "Alchemia", color: "#4ade80", weaponClass: null, angle: 34 },
    elements: { id: "elements", name: "Żywioły i Kataklizm", shortName: "Żywioły", color: "#c084fc", weaponClass: null, angle: 64 },
    staff: { id: "staff", name: "Komnata Kostura", shortName: "Kostur", color: "#a78bfa", weaponClass: "staff", angle: 96 },
    archmage: { id: "archmage", name: "Arcymag Many", shortName: "Arcymag", color: "#38bdf8", weaponClass: null, angle: 136 },
    mastery: { id: "mastery", name: "Korona Monolitu", shortName: "Monolit", color: "#2dd4bf", weaponClass: null, angle: -90 }
  };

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
      exclusiveGroup: def.exclusiveGroup || null,
      conflictsWith: Array.isArray(def.conflictsWith) ? def.conflictsWith : null,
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
    desc: "Punkt początkowy Wielkiego Drzewka 2.0+. Rusz jedną z 3 Wielkich Magistral (Stali, Cienia lub Eteru), wykuj 1 z 4 ekskluzywnych Stylów swojej broni i łącz konstelacje przez Obwodnicę Środkową!",
    stats: {},
    tags: ["start", "serce", "runy"]
  });

  // =========================================================================
  // 1. TRZY WIELKIE MAGISTRALE (120°) + OBWODNICA ŚRODKOWA (ZERO OBWODOWYCH SKRÓTÓW!)
  // =========================================================================
  const HIGHWAYS = [
    {
      id: "steel",
      ang: -150,
      color: "#f59e0b",
      n1: { name: "Szlak Stali I", icon: "shield", desc: "+16 Maks. Życia, +5% Obrażeń Ataku.", stats: { maxHpFlat: 16, atkPct: 5 }, tags: ["szlak", "stal", "życie", "atak"] },
      n2: { name: "Szlak Stali II", icon: "sword", desc: "+18 Pancerza, +5% Obrażeń Ataku.", stats: { armorFlat: 18, atkPct: 5 }, tags: ["szlak", "stal", "pancerz", "atak"] },
      cross: { name: "Rozdroże Stali", icon: "crown", desc: "Skrzyżowanie domeny Stali (Miecz, Młot, Bastion). +28 Maks. Życia, +8% Pancerza, +6% Obrażeń Ataku.", stats: { maxHpFlat: 28, armorPct: 8, atkPct: 6 }, tags: ["rozdroże", "stal", "miecz", "młot", "bastion", "notable"] }
    },
    {
      id: "shadow",
      ang: -30,
      color: "#fb7185",
      n1: { name: "Szlak Cienia I", icon: "speed", desc: "+4% Szybkości Ataku, +3% Szybkości Ruchu.", stats: { apsPct: 4, movePct: 3 }, tags: ["szlak", "cień", "szybkość", "ruch"] },
      n2: { name: "Szlak Cienia II", icon: "crit", desc: "+3% Szansy na Krytyk, +4% Uniku.", stats: { critFlat: 3, evasionFlat: 4 }, tags: ["szlak", "cień", "kryt", "unik"] },
      cross: { name: "Rozdroże Cienia", icon: "crown", desc: "Skrzyżowanie domeny Cienia (Łuk, Sztylety, Krytyk, Alchemia). +6% Szybkości Ataku, +5% Szansy na Krytyk, +5% Ruchu.", stats: { apsPct: 6, critFlat: 5, movePct: 5 }, tags: ["rozdroże", "cień", "łuk", "sztylety", "kryt", "alchemia", "notable"] }
    },
    {
      id: "ether",
      ang: 90,
      color: "#38bdf8",
      n1: { name: "Szlak Eteru I", icon: "mana", desc: "+12 Maks. Many, +6% Mocy Zaklęć.", stats: { manaFlat: 12, spellPct: 6 }, tags: ["szlak", "eter", "mana", "zaklęcia"] },
      n2: { name: "Szlak Eteru II", icon: "spells", desc: "+10% Regeneracji Many, +4% CDR.", stats: { manaRegenPct: 10, cdrPct: 4 }, tags: ["szlak", "eter", "mana", "cdr"] },
      cross: { name: "Rozdroże Eteru", icon: "crown", desc: "Skrzyżowanie domeny Eteru (Kostur, Arcymag, Żywioły). +22 Maks. Many, +10% Mocy Zaklęć, +10% Regeneracji Many.", stats: { manaFlat: 22, spellPct: 10, manaRegenPct: 10 }, tags: ["rozdroże", "eter", "kostur", "arcymag", "żywioły", "notable"] }
    }
  ];

  for (const hw of HIGHWAYS) {
    const id1 = `hw_${hw.id}_1`;
    const id2 = `hw_${hw.id}_2`;
    const idX = `hw_${hw.id}_x`;
    addNode({ id: id1, ...hw.n1, type: "small", sector: "highways", color: hw.color, ...pol(hw.ang, 125) });
    addNode({ id: id2, ...hw.n2, type: "small", sector: "highways", color: hw.color, ...pol(hw.ang, 235) });
    addNode({ id: idX, ...hw.cross, type: "notable", sector: "highways", color: hw.color, ...pol(hw.ang, 355) });
    link("start", id1);
    link(id1, id2);
    link(id2, idX);
  }

  // Obwodnica Środkowa — 5 węzłów podróżnych między każdą parą Rozdroży (koszt przejścia domeny = 6 pkt!)
  const MID_ARCS = [
    {
      id: "north",
      from: "hw_steel_x",
      to: "hw_shadow_x",
      angles: [-130, -110, -90, -70, -50],
      radii: [375, 395, 405, 395, 375],
      defs: [
        { name: "Trakt Północy I", icon: "shield", desc: "+16 Maks. Życia, +12 Pancerza.", stats: { maxHpFlat: 16, armorFlat: 12 }, tags: ["trakt", "życie", "pancerz"] },
        { name: "Trakt Północy II", icon: "sword", desc: "+6% Ataku, +5% Szybkości Ataku.", stats: { atkPct: 6, apsPct: 5 }, tags: ["trakt", "atak", "szybkość"] },
        { name: "Brama Północy", icon: "crown", desc: "Punkt wejścia do Korony Monolitu. +20 Maks. Życia, +5% Ataku, +5% Mocy Zaklęć.", stats: { maxHpFlat: 20, atkPct: 5, spellPct: 5 }, tags: ["brama", "monolit", "północ", "notable"], type: "notable", color: "#2dd4bf" },
        { name: "Trakt Północy III", icon: "crit", desc: "+3% Szansy na Krytyk, +10% Obrażeń Krytycznych.", stats: { critFlat: 3, critDmgPct: 10 }, tags: ["trakt", "kryt"] },
        { name: "Trakt Północy IV", icon: "speed", desc: "+5% Szybkości Ruchu, +4% Uniku.", stats: { movePct: 5, evasionFlat: 4 }, tags: ["trakt", "ruch", "unik"] }
      ]
    },
    {
      id: "east",
      from: "hw_shadow_x",
      to: "hw_ether_x",
      angles: [-10, 10, 30, 50, 70],
      radii: [375, 395, 405, 395, 375],
      defs: [
        { name: "Trakt Wschodu I", icon: "speed", desc: "+5% Szybkości Ataku, +4% Szybkości Ruchu.", stats: { apsPct: 5, movePct: 4 }, tags: ["trakt", "szybkość", "ruch"] },
        { name: "Trakt Wschodu II", icon: "poison", desc: "+10% Obrażeń DoT, +10% ładowania Mikstur.", stats: { dotDmgPct: 10, flaskChargeGainPct: 10 }, tags: ["trakt", "dot", "mikstura"] },
        { name: "Węzeł Alchemii", icon: "potion", desc: "+14 Maks. Życia, +12 Maks. Many, +6% CDR.", stats: { maxHpFlat: 14, manaFlat: 12, cdrPct: 6 }, tags: ["trakt", "mana", "cdr"] },
        { name: "Trakt Wschodu III", icon: "fire", desc: "+8% Obrażeń Żywiołów, +6% Obszaru AoE.", stats: { elemDmgPct: 8, aoePct: 6 }, tags: ["trakt", "żywioły", "aoe"] },
        { name: "Trakt Wschodu IV", icon: "spells", desc: "+7% Mocy Zaklęć, +8% Regeneracji Many.", stats: { spellPct: 7, manaRegenPct: 8 }, tags: ["trakt", "zaklęcia", "mana"] }
      ]
    },
    {
      id: "west",
      from: "hw_ether_x",
      to: "hw_steel_x",
      angles: [110, 130, 150, 170, 190],
      radii: [375, 395, 405, 395, 375],
      defs: [
        { name: "Trakt Zachodu I", icon: "mana", desc: "+14 Maks. Many, +8% Regeneracji Many.", stats: { manaFlat: 14, manaRegenPct: 8 }, tags: ["trakt", "mana"] },
        { name: "Trakt Zachodu II", icon: "spells", desc: "+6% Mocy Zaklęć, +6% Obszaru AoE.", stats: { spellPct: 6, aoePct: 6 }, tags: ["trakt", "zaklęcia", "aoe"] },
        { name: "Węzeł Kuźni", icon: "hammer", desc: "+18 Maks. Życia, +14 Pancerza, +5% Ataku.", stats: { maxHpFlat: 18, armorFlat: 14, atkPct: 5 }, tags: ["trakt", "życie", "pancerz", "atak"] },
        { name: "Trakt Zachodu III", icon: "shield", desc: "+16 Pancerza, +5% Limitu Bariery.", stats: { armorFlat: 16, maxBarrierPct: 0.05 }, tags: ["trakt", "pancerz", "bariera"] },
        { name: "Trakt Zachodu IV", icon: "blood", desc: "+1.5% Kradzieży Życia, +16 Maks. Życia.", stats: { leechPct: 1.5, maxHpFlat: 16 }, tags: ["trakt", "kradzież", "życie"] }
      ]
    }
  ];

  for (const arc of MID_ARCS) {
    let prev = arc.from;
    for (let i = 0; i < arc.defs.length; i++) {
      const id = `mid_${arc.id}_${i}`;
      const d = arc.defs[i];
      addNode({
        id,
        name: d.name,
        type: d.type || "small",
        sector: "highways",
        color: d.color || "#cbd5e1",
        icon: d.icon,
        desc: d.desc,
        stats: d.stats,
        tags: d.tags,
        ...pol(arc.angles[i], arc.radii[i])
      });
      link(prev, id);
      prev = id;
    }
    link(prev, arc.to);
  }

  // =========================================================================
  // 2. PIĘĆ KOMNAT BRONI (KAŻDA = PĘTLA + 3 NIEPOŁĄCZONE GAŁĘZIE STYLU, 12 PKT DO KEYSTONA!)
  // =========================================================================
  const WEAPON_CHAMBERS = [
    {
      cls: "sword",
      prefix: "sw",
      anchor: "hw_steel_x",
      baseDeg: -118,
      exGroup: "style_sword",
      gate: { name: "Klinga Zakonu", icon: "sword", desc: "+8% Obrażeń Ataku Mieczem, +14 Maks. Życia.", stats: { atkPct: 8, maxHpFlat: 14 }, tags: ["miecz", "atak", "życie"] },
      wl1: { name: "Stalowy Chwyt", icon: "shield", desc: "+12% Pancerza, -6% Odnowienia Parady.", stats: { armorPct: 12, guardCdRedPct: 6 }, tags: ["miecz", "pancerz", "parada"] },
      wl2: { name: "Bastion Fechmistrza", icon: "shield", desc: "+14% Pancerza, +6% Limitu Bariery, +0.03s okna Parady.", stats: { armorPct: 14, maxBarrierPct: 0.06, parryWindowAdd: 0.03 }, tags: ["miecz", "parada", "bariera"] },
      wr1: { name: "Krawędź Stali", icon: "sword", desc: "+8% Obrażeń Ataku, +3% Szansy na Krytyk.", stats: { atkPct: 8, critFlat: 3 }, tags: ["miecz", "atak", "kryt"] },
      wr2: { name: "Taniec Ostrza", icon: "crit", desc: "+9% Szybkości Ataku, +14% Obrażeń Krytycznych.", stats: { apsPct: 9, critDmgPct: 14 }, tags: ["miecz", "szybkość", "kryt"] },
      coreNotable: {
        id: "sw_wide_cleave",
        name: "Szerokie Cięcie",
        icon: "sword",
        desc: "+25% Zasięgu Cięcia Miecza oraz +12% Obrażeń Ataku — fundament wszystkich Stylów Miecza!",
        stats: { swordReachPct: 25, atkPct: 12 },
        tags: ["miecz", "zasięg", "cięcie", "obszar", "notable"]
      },
      styles: [
        {
          degOff: -13.5,
          s1: { name: "Refleks Tarczy", icon: "shield", desc: "+0.04s okna Idealnej Parady, +18 Pancerza.", stats: { parryWindowAdd: 0.04, armorFlat: 18 }, tags: ["miecz", "parada", "pancerz"] },
          s2: { name: "Wola Kontrataku", icon: "sword", desc: "+9% Obrażeń Ataku, -8% Odnowienia Parady.", stats: { atkPct: 9, guardCdRedPct: 8 }, tags: ["miecz", "parada", "kontra"] },
          notable: { name: "Hartowana Riposta", icon: "shield", desc: "+16% Obrażeń Ataku, +12% Pancerza, -10% Odnowienia Parady.", stats: { atkPct: 16, armorPct: 12, guardCdRedPct: 10 }, tags: ["miecz", "parada", "riposta", "notable"] },
          s3: { name: "Ostrze Wyroku", icon: "crit", desc: "+5% Szansy na Krytyk, +15% Obrażeń Krytycznych.", stats: { critFlat: 5, critDmgPct: 15 }, tags: ["miecz", "kryt", "riposta"] },
          ks: {
            id: "ks_sword_riposte",
            name: "Sąd Riposty",
            icon: "shield",
            desc: "STYL MIECZA (1 z 4) • ZYSK: Idealna Parada [SPACJA] wyzwala Złoty Sąd 360° (260px, 320% Ataku, gwarantowany Krytyk i Krwawienie), +0.08s okna Parady oraz -50% CD Parady przy trafieniu ≥3 wrogów! • KOSZT: -22% Szybkości Ataku podstawowych cięć.",
            stats: { parryWindowAdd: 0.08, apsPct: -22 },
            keystoneId: "sword_riposte",
            tags: ["miecz", "styl", "parada", "riposta", "kryt", "krwawienie", "keystone"]
          }
        },
        {
          degOff: -4.5,
          s1: { name: "Pęd Wiru", icon: "speed", desc: "+7% Szybkości Ataku, +6% Obszaru AoE.", stats: { apsPct: 7, aoePct: 6 }, tags: ["miecz", "wir", "cyclone", "szybkość"] },
          s2: { name: "Krwawy Zamach", icon: "blood", desc: "+12% Obrażeń DoT (Krwawienie), +2% Kradzieży Życia.", stats: { dotDmgPct: 12, leechPct: 2 }, tags: ["miecz", "wir", "cyclone", "krwawienie"] },
          notable: { name: "Młyn Stali", icon: "sword", desc: "+14% Zasięgu Cięcia, +12% Szybkości Ataku, +10% Obszaru AoE.", stats: { swordReachPct: 14, apsPct: 12, aoePct: 10 }, tags: ["miecz", "wir", "cyclone", "aoe", "notable"] },
          s3: { name: "Głód Ostrza", icon: "blood", desc: "+10% Obrażeń Ataku, +20 Maks. Życia, +1.5% Kradzieży Życia.", stats: { atkPct: 10, maxHpFlat: 20, leechPct: 1.5 }, tags: ["miecz", "wir", "cyclone", "kradzież"] },
          ks: {
            id: "ks_sword_cyclone",
            name: "Wir Ostrzy (Cyclone)",
            icon: "sword",
            desc: "STYL MIECZA (1 z 4) • ZYSK: Zamienia cięcia Miecza w CIĄGŁY WIR OSTRZY 360° (165px, 2.2× tempo trafień, 56% Ataku/cios, 40% szansy na Krwawienie) działający w pełnym biegu WASD! Co 10. trafienie odpala szeroki Rozbłysk Stali! • KOSZT: -15% Szybkości Ruchu podczas wiru w kontakcie z wrogami; brak 3. ciężkiego ciosu.",
            stats: { aoePct: 12, leechPct: 2 },
            keystoneId: "sword_cyclone",
            tags: ["miecz", "styl", "wir", "cyclone", "whirlwind", "krwawienie", "aoe", "keystone"]
          }
        },
        {
          degOff: 4.5,
          s1: { name: "Rozmach Ostrza", icon: "sword", desc: "+10% Zasięgu Cięcia Miecza, +7% Obszaru AoE.", stats: { swordReachPct: 10, aoePct: 7 }, tags: ["miecz", "fala", "zasięg"] },
          s2: { name: "Fala Żelaza", icon: "sword", desc: "+9% Obrażeń Ataku, +1 Przebicie pocisków.", stats: { atkPct: 9, extraPierce: 1 }, tags: ["miecz", "fala", "przebicie"] },
          notable: { name: "Tnący Horyzont", icon: "sword", desc: "+16% Obrażeń Ataku, +10% Szybkości Ataku, +2 Przebicia.", stats: { atkPct: 16, apsPct: 10, extraPierce: 2 }, tags: ["miecz", "fala", "przebicie", "notable"] },
          s3: { name: "Błękitna Klinga", icon: "spark", desc: "+10% Obrażeń Ataku, +8% Szybkości Ruchu.", stats: { atkPct: 10, movePct: 8 }, tags: ["miecz", "fala", "ruch"] },
          ks: {
            id: "ks_sword_horizon",
            name: "Klinga Horyzontu",
            icon: "sword",
            desc: "STYL MIECZA (1 z 4) • ZYSK: KAŻDE cięcie Miecza wypuszcza szeroką, przebijającą Falę Ostrza (480px, 105% Ataku) prosto w cel lub kursor [C] i zwiększa limit trafień cięcia o +6! • KOSZT: -25% obrażeń przeciw celom w bliskim zwarciu (<120px) oraz -15% Pancerza.",
            stats: { swordReachPct: 15, armorPct: -15 },
            keystoneId: "sword_horizon",
            tags: ["miecz", "styl", "fala", "zasięg", "przebicie", "kursor", "keystone"]
          }
        },
        {
          degOff: 13.5,
          s1: { name: "Krok Błyskawicy", icon: "wind", desc: "+7% Szybkości Ruchu, +6% Szybkości Ataku.", stats: { movePct: 7, apsPct: 6 }, tags: ["miecz", "błysk", "flicker", "ruch"] },
          s2: { name: "Cień Klingi", icon: "crit", desc: "+4% Szansy na Krytyk, +14% Obrażeń Krytycznych.", stats: { critFlat: 4, critDmgPct: 14 }, tags: ["miecz", "błysk", "flicker", "kryt"] },
          notable: { name: "Mistrz Przeskoku", icon: "wind", desc: "+16% Obrażeń Ataku, +10% Szybkości Ruchu, +12% Obrażeń Krwawienia.", stats: { atkPct: 16, movePct: 10, dotDmgPct: 12 }, tags: ["miecz", "błysk", "flicker", "notable"] },
          s3: { name: "Faza Ostrza", icon: "mana", desc: "+14 Maks. Many, +10% Regeneracji Many, +8% Ataku.", stats: { manaFlat: 14, manaRegenPct: 10, atkPct: 8 }, tags: ["miecz", "błysk", "flicker", "mana"] },
          ks: {
            id: "ks_sword_flicker",
            name: "Błysk Skrytego Miecza",
            icon: "wind",
            conflictsWith: ["ks_blood_covenant"],
            desc: "STYL MIECZA (1 z 4) • ZYSK: Atak Miecza teleportuje Cię (do 340px) za cel/kursor [C], tnąc wrogów po drodze za 130% Ataku + Krwawienie z 0.22s fazą (-40% obr.). Co 3. przeskok odpala Krzyżowe Cięcie (210% Ataku, 170px)! • KOSZT: -15% Pancerza oraz 4 Many za każdy przeskok (wyklucza Przymierze Krwi).",
            stats: { movePct: 10, armorPct: -15 },
            keystoneId: "sword_flicker",
            tags: ["miecz", "styl", "błysk", "flicker", "teleport", "dash", "krwawienie", "keystone"]
          }
        }
      ]
    },
    {
      cls: "warhammer",
      prefix: "wh",
      anchor: "hw_steel_x",
      baseDeg: 178,
      exGroup: "style_warhammer",
      gate: { name: "Ciężar Tytana", icon: "hammer", desc: "+9% Obrażeń Ataku Młotem, +22 Maks. Życia.", stats: { atkPct: 9, maxHpFlat: 22 }, tags: ["młot", "atak", "życie"] },
      wl1: { name: "Wstrząs Ziemi", icon: "hammer", desc: "+10% Obszaru AoE, +8% Obrażeń Ataku.", stats: { aoePct: 10, atkPct: 8 }, tags: ["młot", "aoe", "wstrząs"] },
      wl2: { name: "Pęknięcie Skorupy", icon: "hammer", desc: "+14% Obszaru AoE, +10% Obrażeń Ataku.", stats: { aoePct: 14, atkPct: 10 }, tags: ["młot", "aoe", "wstrząs"] },
      wr1: { name: "Hartowana Stal", icon: "shield", desc: "+24 Pancerza, +5% Maks. Życia.", stats: { armorFlat: 24, maxHpPct: 5 }, tags: ["młot", "pancerz", "życie"] },
      wr2: { name: "Skóra Golema", icon: "shield", desc: "+8% Maks. Życia, +16% Pancerza, +8% Limitu Bariery.", stats: { maxHpPct: 8, armorPct: 16, maxBarrierPct: 0.08 }, tags: ["młot", "życie", "pancerz", "bariera"] },
      coreNotable: {
        id: "wh_extra_aftershock",
        name: "Sejsmiczne Echo",
        icon: "hammer",
        desc: "+1 Wstrząs Wtórny (70% obrażeń po 0.42s) na każdym ciężkim ciosie i Pędzie Kolosa Młota!",
        stats: { extraAftershocks: 1 },
        tags: ["młot", "wstrząs", "aoe", "notable"]
      },
      styles: [
        {
          degOff: -13.5,
          s1: { name: "Iskra Kowadła", icon: "lightning", desc: "+12% Obrażeń Żywiołów, +6% Szybkości Ataku.", stats: { elemDmgPct: 12, apsPct: 6 }, tags: ["młot", "piorun", "burza"] },
          s2: { name: "Burzowy Zamach", icon: "lightning", desc: "+12% Obrażeń Reakcji, +8% Obrażeń Ataku.", stats: { reactionDmgPct: 12, atkPct: 8 }, tags: ["młot", "piorun", "porażenie"] },
          notable: { name: "Serce Gromu", icon: "lightning", desc: "+1 Przeskok łańcucha błyskawic, +16% Obrażeń Żywiołów, +8% Szybkości Ataku.", stats: { extraChains: 1, elemDmgPct: 16, apsPct: 8 }, tags: ["młot", "piorun", "łańcuch", "notable"] },
          s3: { name: "Przewodnik Błyskawic", icon: "lightning", desc: "+10% Obrażeń Ataku, +10% Obszaru AoE.", stats: { atkPct: 10, aoePct: 10 }, tags: ["młot", "piorun", "aoe"] },
          ks: {
            id: "ks_hammer_thunder_wrath",
            name: "Młot Burzy",
            icon: "lightning",
            desc: "STYL MŁOTA (1 z 4) • ZYSK: KAŻDE uderzenie Młota zadaje 100% obrażeń Błyskawic, nakłada Porażenie (+30% DMG) i wypuszcza sekwencyjnie skaczący Łańcuch Piorunów po 5 wrogach (68% Ataku/skok)! Ciężki cios zostawia Burzowy Wstrząs Wtórny z drugą kaskadą piorunów! • KOSZT: 0% obrażeń fizycznych (brak Krwawienia) i -50% Kradzieży Życia.",
            stats: { elemDmgPct: 18 },
            keystoneId: "hammer_thunder_wrath",
            tags: ["młot", "styl", "piorun", "burza", "porażenie", "łańcuch", "keystone"]
          }
        },
        {
          degOff: -4.5,
          s1: { name: "Szczelina Skał", icon: "hammer", desc: "+10% Obszaru AoE, +9% Obrażeń Ataku.", stats: { aoePct: 10, atkPct: 9 }, tags: ["młot", "tektoniczny", "aoe"] },
          s2: { name: "Potężny Zamach", icon: "hammer", desc: "+10% Obrażeń Ataku, +12% Obrażeń w Bossów.", stats: { atkPct: 10, bossDmgPct: 12 }, tags: ["młot", "tektoniczny", "boss"] },
          notable: { name: "Pięść Ziemi", icon: "hammer", desc: "+18% Obszaru AoE, +16% Obrażeń Ataku, +25 Maks. Życia.", stats: { aoePct: 18, atkPct: 16, maxHpFlat: 25 }, tags: ["młot", "tektoniczny", "wstrząs", "notable"] },
          s3: { name: "Głęboki Krater", icon: "hammer", desc: "+12% Obrażeń Ataku, +10% Obszaru AoE.", stats: { atkPct: 12, aoePct: 10 }, tags: ["młot", "tektoniczny", "krater"] },
          ks: {
            id: "ks_hammer_tectonic",
            name: "Kataklizm Tektoniczny",
            icon: "hammer",
            desc: "STYL MŁOTA (1 z 4) • ZYSK: Ciężkie ciosy i Pęd Kolosa wypuszczają przed siebie KASKADĘ 3 rosnących Kraterów Tektonicznych (140→185→230px, 75/90/110% Ataku + Rozbicie Pancerza i Ogłuszenie 0.6s) oraz +25% Obszaru AoE! • KOSZT: -25% Szybkości Ataku.",
            stats: { extraAftershocks: 2, aoePct: 25, apsPct: -25 },
            keystoneId: "hammer_tectonic",
            tags: ["młot", "styl", "wstrząs", "tektoniczny", "krater", "aoe", "keystone"]
          }
        },
        {
          degOff: 4.5,
          s1: { name: "Niezłomna Postawa", icon: "shield", desc: "+28 Pancerza, +25 Maks. Życia.", stats: { armorFlat: 28, maxHpFlat: 25 }, tags: ["młot", "kolos", "pancerz"] },
          s2: { name: "Odwet Kolosa", icon: "shield", desc: "+9% Obrażeń Ataku, -8% Odnowienia Parady.", stats: { atkPct: 9, guardCdRedPct: 8 }, tags: ["młot", "kolos", "parada"] },
          notable: { name: "Pancerz Juggernauta", icon: "shield", desc: "+22% Pancerza, +12% Maks. Życia, +10% Limitu Bariery.", stats: { armorPct: 22, maxHpPct: 12, maxBarrierPct: 0.10 }, tags: ["młot", "kolos", "pancerz", "notable"] },
          s3: { name: "Ciężkie Kowadło", icon: "hammer", desc: "+12% Obrażeń Ataku, +24 Pancerza.", stats: { atkPct: 12, armorFlat: 24 }, tags: ["młot", "kolos", "atak"] },
          ks: {
            id: "ks_hammer_anvil",
            name: "Kowadło Kolosa",
            icon: "shield",
            conflictsWith: ["ks_glass_god_pact"],
            desc: "STYL MŁOTA (1 z 4) • ZYSK: Ciężkie ciosy, bloki i otrzymane trafienia ładują Furię Kowadła (do 5 stosów: +12% obr. i +5% redukcji/stos). Przy 5 stosach wybucha Fala Kolosa 360° (220px, 240% Ataku, Ogłuszenie 1.2s, +18% Bariery) + odporność na spowolnienie i +35% stałych obrażeń! • KOSZT: -15% Szybkości Ruchu i 0% Szansy na Krytyk (wyklucza Pakt Szklanego Boga).",
            stats: { maxBarrierPct: 0.12, armorPct: 20, atkPct: 35, movePct: -15 },
            keystoneId: "hammer_anvil",
            tags: ["młot", "styl", "kolos", "kowadło", "odwet", "bariera", "ogłuszenie", "keystone"]
          }
        },
        {
          degOff: 13.5,
          s1: { name: "Zamach Kuźni", icon: "vortex", desc: "+10% Obrażeń Ataku, +10% Obszaru AoE.", stats: { atkPct: 10, aoePct: 10 }, tags: ["młot", "bumerang", "spirala", "rzut"] },
          s2: { name: "Żar Tytana", icon: "fire", desc: "+12% Obrażeń Żywiołów (Ogień), +6% Szybkości Ruchu.", stats: { elemDmgPct: 12, movePct: 6 }, tags: ["młot", "bumerang", "spirala", "ogień"] },
          notable: { name: "Mistrz Spirali", icon: "vortex", desc: "+18% Obrażeń Ataku, +14% Obszaru AoE, +10% Obrażeń Ognia.", stats: { atkPct: 18, aoePct: 14, elemDmgPct: 10 }, tags: ["młot", "bumerang", "spirala", "notable"] },
          s3: { name: "Powrotny Płomień", icon: "fire", desc: "+12% Obrażeń Ataku, +22 Maks. Życia.", stats: { atkPct: 12, maxHpFlat: 22 }, tags: ["młot", "bumerang", "spirala", "ogień"] },
          ks: {
            id: "ks_hammer_orbital_throw",
            name: "Spirala Kuźni Tytana",
            icon: "vortex",
            desc: "STYL MŁOTA (1 z 4) • ZYSK: Zamienia uderzenia w rzut wirującym Młotem Bumerangowym (520px, 1.8s spirala wciągająca moby). Złapanie powracającego młota odpala 360° Falę Lawy (180px, 120% Ataku) i ładuje Żar (+50% obr. Ognia i +30% rozmiaru kolejnego rzutu)! +1 pocisk = 2 przeciwne spirale! • KOSZT: Brak ataków wręcz gdy młot leci, -20% Szybkości Ataku.",
            stats: { apsPct: -20, aoePct: 15 },
            keystoneId: "hammer_orbital_throw",
            tags: ["młot", "styl", "bumerang", "spirala", "rzut", "lawa", "ogień", "keystone"]
          }
        }
      ]
    },
    {
      cls: "bow",
      prefix: "bw",
      anchor: "hw_shadow_x",
      baseDeg: -62,
      exGroup: "style_bow",
      gate: { name: "Oko Łowcy", icon: "bow", desc: "+8% Obrażeń Ataku Łukiem, +4% Szybkości Ruchu.", stats: { atkPct: 8, movePct: 4 }, tags: ["łuk", "atak", "ruch"] },
      wl1: { name: "Napięcie Cięciwy", icon: "bow", desc: "+9% Obrażeń Ataku, +1 Przebicie pocisków.", stats: { atkPct: 9, extraPierce: 1 }, tags: ["łuk", "przebicie", "atak"] },
      wl2: { name: "Grot Przebijający", icon: "crit", desc: "+14% Obrażeń w Bossów i Elity, +4% Szansy na Krytyk.", stats: { bossDmgPct: 14, critFlat: 4 }, tags: ["łuk", "boss", "kryt"] },
      wr1: { name: "Lekki Kołczan", icon: "speed", desc: "+8% Szybkości Ataku, +5% Szybkości Ruchu.", stats: { apsPct: 8, movePct: 5 }, tags: ["łuk", "szybkość", "ruch"] },
      wr2: { name: "Wiatr w Lotkach", icon: "speed", desc: "+10% Szybkości Ataku, +7% Szybkości Ruchu, +12% Obr. Krytycznych.", stats: { apsPct: 10, movePct: 7, critDmgPct: 12 }, tags: ["łuk", "szybkość", "kryt"] },
      coreNotable: {
        id: "bw_extra_arrow",
        name: "Podwójna Cięciwa",
        icon: "bow",
        desc: "+1 Dodatkowa Strzała przy KAŻDYM strzale oraz Salwie Łuku!",
        stats: { extraArrows: 1 },
        tags: ["łuk", "strzała", "salwa", "pocisk", "notable"]
      },
      styles: [
        {
          degOff: -13.5,
          s1: { name: "Ciężki Grot", icon: "bow", desc: "+11% Obrażeń Ataku, +1 Przebicie pocisków.", stats: { atkPct: 11, extraPierce: 1 }, tags: ["łuk", "balista", "przebicie"] },
          s2: { name: "Celność Snajpera", icon: "crit", desc: "+4% Szansy na Krytyk, +15% Obrażeń Krytycznych.", stats: { critFlat: 4, critDmgPct: 15 }, tags: ["łuk", "balista", "kryt"] },
          notable: { name: "Lufa Oblężnicza", icon: "bow", desc: "+18% Obrażeń Ataku, +18% w Bossów i Elity, +2 Przebicia.", stats: { atkPct: 18, bossDmgPct: 18, extraPierce: 2 }, tags: ["łuk", "balista", "boss", "notable"] },
          s3: { name: "Grot Przełamania", icon: "crit", desc: "+12% Obrażeń Ataku, +16% Obrażeń Krytycznych.", stats: { atkPct: 12, critDmgPct: 16 }, tags: ["łuk", "balista", "kryt"] },
          ks: {
            id: "ks_bow_ballista",
            name: "Balista Oblężnicza",
            icon: "bow",
            desc: "STYL ŁUKU (1 z 4) • ZYSK: Zamienia strzały w pojedynczy, masywny Bełt Balisty (220% Ataku, nieskończone przebicie całej linii, +40% w Bossów + odrzut). Każda dodatkowa strzała z eq/drzewka daje +18% obrażeń Bełtu! • KOSZT: -35% Szybkości Ataku i zawsze dokładnie 1 pocisk (brak wachlarza Salwy).",
            stats: { apsPct: -35, extraPierce: 8, bossDmgPct: 40 },
            keystoneId: "bow_ballista",
            tags: ["łuk", "styl", "balista", "snajper", "przebicie", "boss", "keystone"]
          }
        },
        {
          degOff: -4.5,
          s1: { name: "Wybuchowe Lotki", icon: "fire", desc: "+10% Obszaru AoE, +8% Obrażeń Ataku.", stats: { aoePct: 10, atkPct: 8 }, tags: ["łuk", "deszcz", "aoe"] },
          s2: { name: "Rytm Salwy", icon: "bow", desc: "+8% Szybkości Ataku, +8% Obrażeń Żywiołów.", stats: { apsPct: 8, elemDmgPct: 8 }, tags: ["łuk", "deszcz", "salwa"] },
          notable: { name: "Artyleria Łucznika", icon: "bow", desc: "+16% Obszaru AoE, +12% Obrażeń Ataku, +10% Szybkości Ataku.", stats: { aoePct: 16, atkPct: 12, apsPct: 10 }, tags: ["łuk", "deszcz", "artyleria", "aoe", "notable"] },
          s3: { name: "Ciężki Ostrzał", icon: "fire", desc: "+12% Obrażeń Żywiołów, +10% Obrażeń Reakcji.", stats: { elemDmgPct: 12, reactionDmgPct: 10 }, tags: ["łuk", "deszcz", "żywioły"] },
          ks: {
            id: "ks_bow_arrow_rain",
            name: "Deszcz Strzał",
            icon: "fire",
            desc: "STYL ŁUKU (1 z 4) • ZYSK: Co 2. strzał (i każda Salwa) odpala z nieba Deszcz 12 Strzał (strefa 190px nad celem/kursorem [C], 155% Ataku + spowolnienie 35% i podpalenie)! • KOSZT: Zwykłe strzały mają 0 przebić i zadają -20% obrażeń.",
            stats: { aoePct: 18 },
            keystoneId: "bow_arrow_rain",
            tags: ["łuk", "styl", "deszcz", "salwa", "artyleria", "aoe", "kursor", "keystone"]
          }
        },
        {
          degOff: 4.5,
          s1: { name: "Zwinne Palce", icon: "speed", desc: "+9% Szybkości Ataku, +4% Szybkości Ruchu.", stats: { apsPct: 9, movePct: 4 }, tags: ["łuk", "rykoszet", "szybkość"] },
          s2: { name: "Kąt Odbicia", icon: "lightning", desc: "+1 Przeskok pocisków, +8% Obrażeń Ataku.", stats: { extraChains: 1, atkPct: 8 }, tags: ["łuk", "rykoszet", "przeskok"] },
          notable: { name: "Błyskawiczny Kołczan", icon: "speed", desc: "+14% Szybkości Ataku, +8% Szybkości Ruchu, +14% Obr. Krytycznych.", stats: { apsPct: 14, movePct: 8, critDmgPct: 14 }, tags: ["łuk", "rykoszet", "szybkość", "notable"] },
          s3: { name: "Pęd Wiatru", icon: "crit", desc: "+5% Szansy na Krytyk, +6% Szybkości Ruchu.", stats: { critFlat: 5, movePct: 6 }, tags: ["łuk", "rykoszet", "kryt", "ruch"] },
          ks: {
            id: "ks_bow_ricochet",
            name: "Łuk Rykoszetu",
            icon: "lightning",
            desc: "STYL ŁUKU (1 z 4) • ZYSK: Każda strzała RYKOSZETUJE między 4 wrogami (każde +1 Przebicia z eq zamienia się w +1 Rykoszet!) oraz ładuje Pęd Wiatru (+3% ruchu/trafienie, do +24%)! • KOSZT: 0 Przebić oraz -18% obrażeń przeciw samotnemu Bossowi.",
            stats: { apsPct: 12 },
            keystoneId: "bow_ricochet",
            tags: ["łuk", "styl", "rykoszet", "chain", "przeskok", "ruch", "keystone"]
          }
        },
        {
          degOff: 13.5,
          s1: { name: "Rzemiosło Inżyniera", icon: "turret", desc: "+9% Obrażeń Ataku, +14 Maks. Many.", stats: { atkPct: 9, manaFlat: 14 }, tags: ["łuk", "wieżyczka", "totem", "balista"] },
          s2: { name: "Zębaty Mechanizm", icon: "speed", desc: "+9% Szybkości Ataku, +1 Przebicie pocisków.", stats: { apsPct: 9, extraPierce: 1 }, tags: ["łuk", "wieżyczka", "balista", "szybkość"] },
          notable: { name: "Twierdza Strzelca", icon: "turret", desc: "+15% Obrażeń Ataku, +12% Regeneracji Many, +10% Szybkości Ataku.", stats: { atkPct: 15, manaRegenPct: 12, apsPct: 10 }, tags: ["łuk", "wieżyczka", "balista", "notable"] },
          s3: { name: "Synchronizacja Salwy", icon: "crit", desc: "+4% Szansy na Krytyk, +14% Obrażeń Krytycznych.", stats: { critFlat: 4, critDmgPct: 14 }, tags: ["łuk", "wieżyczka", "balista", "kryt"] },
          ks: {
            id: "ks_bow_ballista_totems",
            name: "Gniazdo Runicznych Balist",
            icon: "turret",
            conflictsWith: ["ks_blood_covenant"],
            desc: "STYL ŁUKU (1 z 4) • ZYSK: Atak Łuku rozstawia do 3 autonomicznych Wieżyczek Balist (8s), które same strzelają Twoimi strzałami (46% Ataku, 80% tempa, dziedziczą +strzały/przebicie/kryt)! [SPACJA] wyzwala wspólną Salwę Balist! • KOSZT: Brak bezpośredniego strzału z łuku, 10 Many/wieżyczka (wyklucza Przymierze Krwi).",
            stats: { extraPierce: 1, manaRegenPct: 10 },
            keystoneId: "bow_ballista_totems",
            tags: ["łuk", "styl", "wieżyczka", "totem", "balista", "salwa", "keystone"]
          }
        }
      ]
    },
    {
      cls: "daggers",
      prefix: "dg",
      anchor: "hw_shadow_x",
      baseDeg: 2,
      exGroup: "style_daggers",
      gate: { name: "Krok Skrytobójcy", icon: "dagger", desc: "+7% Szybkości Ataku Sztyletów, +4% Szansy na Krytyk.", stats: { apsPct: 7, critFlat: 4 }, tags: ["sztylety", "kryt", "szybkość"] },
      wl1: { name: "Cień Zabójcy", icon: "dagger", desc: "+5% Uniku, +6% Szybkości Ruchu.", stats: { evasionFlat: 5, movePct: 6 }, tags: ["sztylety", "unik", "ruch"] },
      wl2: { name: "Zmysł Cienia", icon: "crit", desc: "+5% Szansy na Krytyk, +16% Obrażeń Krytycznych, +4% Uniku.", stats: { critFlat: 5, critDmgPct: 16, evasionFlat: 4 }, tags: ["sztylety", "kryt", "unik"] },
      wr1: { name: "Jadowite Ostrze", icon: "poison", desc: "+12% Obrażeń DoT (Trucizna/Krwawienie), +6% Ataku.", stats: { dotDmgPct: 12, atkPct: 6 }, tags: ["sztylety", "trucizna", "krwawienie"] },
      wr2: { name: "Krew i Jad", icon: "poison", desc: "+18% Obrażeń DoT, +2% Kradzieży Życia.", stats: { dotDmgPct: 18, leechPct: 2 }, tags: ["sztylety", "trucizna", "krwawienie", "kradzież"] },
      coreNotable: {
        id: "dg_extra_stab",
        name: "Trzecie Ostrze",
        icon: "dagger",
        desc: "+1 Dodatkowe Pchnięcie przy każdym ataku Sztyletów (3 błyskawiczne ciosy na atak!).",
        stats: { extraDaggerStabs: 1 },
        tags: ["sztylety", "pchnięcie", "cios", "notable"]
      },
      styles: [
        {
          degOff: -13.5,
          s1: { name: "Powidok", icon: "speed", desc: "+5% Uniku, +12% Obrażeń Krytycznych.", stats: { evasionFlat: 5, critDmgPct: 12 }, tags: ["sztylety", "cień", "klon", "unik"] },
          s2: { name: "Mroczny Zryw", icon: "dagger", desc: "+8% Szybkości Ataku, +4% Szansy na Krytyk.", stats: { apsPct: 8, critFlat: 4 }, tags: ["sztylety", "cień", "klon", "kryt"] },
          notable: { name: "Mistrz Iluzji", icon: "dagger", desc: "+6% Szansy na Krytyk, +22% Obrażeń Krytycznych, +6% Uniku.", stats: { critFlat: 6, critDmgPct: 22, evasionFlat: 6 }, tags: ["sztylety", "cień", "klon", "kryt", "notable"] },
          s3: { name: "Echo Cienia", icon: "speed", desc: "+10% Obrażeń Ataku, +6% Szybkości Ruchu.", stats: { atkPct: 10, movePct: 6 }, tags: ["sztylety", "cień", "klon", "ruch"] },
          ks: {
            id: "ks_daggers_shadow_clone",
            name: "Legion Cieni",
            icon: "dagger",
            desc: "STYL SZTYLETÓW (1 z 4) • ZYSK: Co 2. atak krytyczny lub Krok Cienia przywołuje FIZYCZNEGO Widmowego Klona Cienia (maks. 2 naraz, 5.0s), który sam doskakuje (dash) do wrogów i tnie serią 2 ciosów za 55% Ataku (krytuje i nakłada statusy)! +20% Obr. Kryt. • KOSZT: Twoje własne cięcia zadają -25% obrażeń, a Maks. Życie spada o -15%.",
            stats: { critDmgPct: 20, evasionFlat: 8, maxHpPct: -15 },
            keystoneId: "daggers_shadow_clone",
            tags: ["sztylety", "styl", "cień", "widmo", "klon", "kryt", "keystone"]
          }
        },
        {
          degOff: -4.5,
          s1: { name: "Rzut Nożem", icon: "dagger", desc: "+8% Obrażeń Ataku, +1 Przebicie pocisków.", stats: { atkPct: 8, extraPierce: 1 }, tags: ["sztylety", "wachlarz", "przebicie"] },
          s2: { name: "Szybkie Nadgarstki", icon: "speed", desc: "+9% Szybkości Ataku, +12% Obrażeń Krytycznych.", stats: { apsPct: 9, critDmgPct: 12 }, tags: ["sztylety", "wachlarz", "szybkość"] },
          notable: { name: "Grad Ostrzy", icon: "dagger", desc: "+14% Obrażeń Ataku, +10% Szybkości Ataku, +12% Obrażeń Krwawienia.", stats: { atkPct: 14, apsPct: 10, dotDmgPct: 12 }, tags: ["sztylety", "wachlarz", "krwawienie", "notable"] },
          s3: { name: "Ząbkowany Sztylet", icon: "blood", desc: "+14% Obrażeń DoT, +4% Szansy na Krytyk.", stats: { dotDmgPct: 14, critFlat: 4 }, tags: ["sztylety", "wachlarz", "krwawienie"] },
          ks: {
            id: "ks_daggers_fan",
            name: "Taniec Wachlarza",
            icon: "dagger",
            desc: "STYL SZTYLETÓW (1 z 4) • ZYSK: Zamienia pchnięcia w wachlarz 5 przebijających sztyletów (360px, 42% Ataku, Krwawienie), a co 3. atak odpala PIERŚCIEŃ 12 SZTYLETÓW 360° wokół bohatera! • KOSZT: -18% Uniku i -25% obrażeń przeciw pojedynczemu celowi z bliska (<110px).",
            stats: { extraPierce: 1, evasionFlat: -18 },
            keystoneId: "daggers_fan",
            tags: ["sztylety", "styl", "wachlarz", "pierścień", "krwawienie", "pocisk", "keystone"]
          }
        },
        {
          degOff: 4.5,
          s1: { name: "Kwasowe Szlify", icon: "poison", desc: "+14% Obrażeń DoT, +6% Obszaru AoE.", stats: { dotDmgPct: 14, aoePct: 6 }, tags: ["sztylety", "plaga", "trucizna"] },
          s2: { name: "Śmiertelna Dawka", icon: "poison", desc: "+10% Obrażeń Ataku, +14% Obrażeń DoT.", stats: { atkPct: 10, dotDmgPct: 14 }, tags: ["sztylety", "plaga", "trucizna"] },
          notable: { name: "Alchemik Ostrzy", icon: "poison", desc: "+24% Obrażeń DoT, +12% Obszaru AoE, +2% Kradzieży Życia.", stats: { dotDmgPct: 24, aoePct: 12, leechPct: 2 }, tags: ["sztylety", "plaga", "trucizna", "notable"] },
          s3: { name: "Jad Żmii", icon: "poison", desc: "+16% Obrażeń DoT, +6% Szybkości Ataku.", stats: { dotDmgPct: 16, apsPct: 6 }, tags: ["sztylety", "plaga", "trucizna"] },
          ks: {
            id: "ks_daggers_toxic_plague",
            name: "Toksyczna Plaga",
            icon: "poison",
            desc: "STYL SZTYLETÓW (1 z 4) • ZYSK: Sztylety nakładają Truciznę (limit +4 → do 9 stosów!), +35% Obrażeń DoT, a zabicie zatrutego wroga odpala Toksyczną Detonację (150px chmura kwasu) PRZENOSZĄCĄ 100% pozostałych stosów Trucizny na okolicznych wrogów! • KOSZT: Bezpośrednie trafienia (Hit DMG) zadają -40% obrażeń.",
            stats: { dotDmgPct: 35 },
            keystoneId: "daggers_toxic_plague",
            tags: ["sztylety", "styl", "trucizna", "plaga", "dot", "chmura", "keystone"]
          }
        },
        {
          degOff: 13.5,
          s1: { name: "Haki Krwi", icon: "tether", desc: "+10% Obrażeń Ataku, +12% Obrażeń Krwawienia.", stats: { atkPct: 10, dotDmgPct: 12 }, tags: ["sztylety", "nić", "krwawa", "krwawienie"] },
          s2: { name: "Napięcie Żniw", icon: "speed", desc: "+8% Szybkości Ruchu, +2% Kradzieży Życia.", stats: { movePct: 8, leechPct: 2 }, tags: ["sztylety", "nić", "krwawa", "ruch"] },
          notable: { name: "Mistrz Pęta", icon: "tether", desc: "+16% Obrażeń Ataku, +18% w Bossów, +14% Obrażeń Krytycznych.", stats: { atkPct: 16, bossDmgPct: 18, critDmgPct: 14 }, tags: ["sztylety", "nić", "boss", "notable"] },
          s3: { name: "Szarpanie Nici", icon: "blood", desc: "+12% Obrażeń Ataku, +14% Obrażeń DoT.", stats: { atkPct: 12, dotDmgPct: 14 }, tags: ["sztylety", "nić", "wyrwanie", "krwawienie"] },
          ks: {
            id: "ks_daggers_sanguine_tether",
            name: "Krwawa Nić Żniwiarza",
            icon: "tether",
            desc: "STYL SZTYLETÓW (1 z 4) • ZYSK: Pchnięcia wbijają ostrza na Krwawej Nici (do 10, 6s). Przy 8 ostrzach, odejściu >260px lub [SPACJA] wyrywasz WSZYSTKIE ostrza przebijając wrogów za 145% Ataku/ostrze (+35% mnożnik za każde kolejne ostrze w tym samym Bossie!) + leczysz 1.5% HP/ostrze! • KOSZT: Zwykłe pchnięcia zadają -55% bazowych obrażeń.",
            stats: { leechPct: 2, movePct: 6 },
            keystoneId: "daggers_sanguine_tether",
            tags: ["sztylety", "styl", "nić", "krwawa", "wyrwanie", "boss", "krwawienie", "keystone"]
          }
        }
      ]
    },
    {
      cls: "staff",
      prefix: "st",
      anchor: "hw_ether_x",
      baseDeg: 96,
      exGroup: "style_staff",
      gate: { name: "Przewodnik Run", icon: "staff", desc: "+9% Mocy Zaklęć Kostura, +14 Maks. Many.", stats: { spellPct: 9, manaFlat: 14 }, tags: ["kostur", "zaklęcia", "mana"] },
      wl1: { name: "Splot Żywiołów", icon: "fire", desc: "+10% Obrażeń Żywiołów, +8% Obszaru AoE.", stats: { elemDmgPct: 10, aoePct: 8 }, tags: ["kostur", "żywioły", "aoe"] },
      wl2: { name: "Skupienie Kryształu", icon: "spark", desc: "+14% Obrażeń Żywiołów, +14% Obrażeń Reakcji, +8% AoE.", stats: { elemDmgPct: 14, reactionDmgPct: 14, aoePct: 8 }, tags: ["kostur", "żywioły", "reakcje"] },
      wr1: { name: "Echo Eteru", icon: "spells", desc: "+6% Skrócenia Odnowienia (CDR), +10% Regeneracji Many.", stats: { cdrPct: 6, manaRegenPct: 10 }, tags: ["kostur", "cdr", "mana"] },
      wr2: { name: "Rytm Inwokacji", icon: "spells", desc: "+8% CDR, +12% Mocy Zaklęć, -8% Kosztu Many.", stats: { cdrPct: 8, spellPct: 12, manaCostRedPct: 8 }, tags: ["kostur", "cdr", "mana", "zaklęcia"] },
      coreNotable: {
        id: "st_extra_chain",
        name: "Łańcuch Tajemny",
        icon: "lightning",
        desc: "+1 Przeskok pocisków Kostura (oraz +1 Przeskok zaklęć łańcuchowych) i +10% Mocy Zaklęć!",
        stats: { extraStaffBounces: 1, extraChains: 1, spellPct: 10 },
        tags: ["kostur", "przeskok", "łańcuch", "zaklęcia", "notable"]
      },
      styles: [
        {
          degOff: -13.5,
          s1: { name: "Załamanie Światła", icon: "spark", desc: "+12% Obrażeń Żywiołów, +12% Obrażeń Reakcji.", stats: { elemDmgPct: 12, reactionDmgPct: 12 }, tags: ["kostur", "pryzmat", "reakcje"] },
          s2: { name: "Harmonia Trzech", icon: "fire", desc: "+9% Mocy Zaklęć, +1 Przeskok Kostura.", stats: { spellPct: 9, extraStaffBounces: 1 }, tags: ["kostur", "pryzmat", "przeskok"] },
          notable: { name: "Katalizator Pryzmatu", icon: "spark", desc: "+18% Obrażeń Żywiołów, +22% Obrażeń Reakcji, +10% AoE.", stats: { elemDmgPct: 18, reactionDmgPct: 22, aoePct: 10 }, tags: ["kostur", "pryzmat", "reakcje", "notable"] },
          s3: { name: "Spektrum Mocy", icon: "lightning", desc: "+10% Mocy Zaklęć, +12% Obrażeń Żywiołów.", stats: { spellPct: 10, elemDmgPct: 12 }, tags: ["kostur", "pryzmat", "żywioły"] },
          ks: {
            id: "ks_staff_prism",
            name: "Pryzmat Konwergencji",
            icon: "spark",
            desc: "STYL KOSTURA (1 z 4) • ZYSK: Pociski Kostura rotują żywiołami (Ogień → Mróz → Błyskawica), a co 3. strzał zamykający triadę odpala Wyładowanie Pryzmatu (170px, natychmiastowa Reakcja Żywiołów) + +50% obrażeń Reakcji! • KOSZT: Obrażenia NIE-reakcyjne zadają -20%.",
            stats: { reactionDmgPct: 50 },
            keystoneId: "staff_prism",
            tags: ["kostur", "styl", "pryzmat", "żywioły", "reakcje", "keystone"]
          }
        },
        {
          degOff: -4.5,
          s1: { name: "Rozbłysk Gwiazdy", icon: "fire", desc: "+12% Obszaru AoE, +9% Mocy Zaklęć.", stats: { aoePct: 12, spellPct: 9 }, tags: ["kostur", "supernowa", "wiązka", "aoe"] },
          s2: { name: "Jądro Energii", icon: "spark", desc: "+4% Szansy na Krytyk, +16% Obrażeń Krytycznych.", stats: { critFlat: 4, critDmgPct: 16 }, tags: ["kostur", "supernowa", "wiązka", "kryt"] },
          notable: { name: "Fuzja Astralna", icon: "fire", desc: "+18% Mocy Zaklęć, +16% Obszaru AoE, +16 Maks. Many.", stats: { spellPct: 18, aoePct: 16, manaFlat: 16 }, tags: ["kostur", "supernowa", "wiązka", "notable"] },
          s3: { name: "Płomień Kosmosu", icon: "spark", desc: "+12% Obrażeń Żywiołów, +14% Regeneracji Many.", stats: { elemDmgPct: 12, manaRegenPct: 14 }, tags: ["kostur", "supernowa", "mana"] },
          ks: {
            id: "ks_staff_supernova",
            name: "Wiązka Supernowej",
            icon: "fire",
            conflictsWith: ["ks_blood_covenant"],
            desc: "STYL KOSTURA (1 z 4) • ZYSK: Zamienia zwykłe ataki Kostura w CIĄGŁY PRZEBIJAJĄCY STRUMIEŃ TAJEMNY (tiki co 0.12s bez czekania na cooldown broni, rozpędza się do +25% mocy w 1.5s i płynnie śledzi cel/kursor) + co 1.2s odpala w ognisku wybuch SUPERNOWEJ (185px, 150% Mocy Zaklęć)! +18% AoE! • KOSZT: Ciągłe spalanie 12 Many/s i -15% Szybkości Ruchu podczas kanałowania (wyklucza Przymierze Krwi).",
            stats: { aoePct: 18, manaRegenPct: 12 },
            keystoneId: "staff_supernova",
            tags: ["kostur", "styl", "supernowa", "wiązka", "laser", "aoe", "mana", "keystone"]
          }
        },
        {
          degOff: 4.5,
          s1: { name: "Rezonans Słowa", icon: "spells", desc: "+10% Mocy Zaklęć, +12% Regeneracji Many.", stats: { spellPct: 10, manaRegenPct: 12 }, tags: ["kostur", "chór", "echo", "mana"] },
          s2: { name: "Głos Arcymaga", icon: "staff", desc: "+6% CDR, +16 Maks. Many.", stats: { cdrPct: 6, manaFlat: 16 }, tags: ["kostur", "chór", "cdr", "mana"] },
          notable: { name: "Katedra Echa", icon: "spells", desc: "+10% CDR, +16% Mocy Zaklęć, -10% Kosztu Many.", stats: { cdrPct: 10, spellPct: 16, manaCostRedPct: 10 }, tags: ["kostur", "chór", "echo", "cdr", "notable"] },
          s3: { name: "Nieskończony Chór", icon: "staff", desc: "+12% Mocy Zaklęć, +14% Regeneracji Many.", stats: { spellPct: 12, manaRegenPct: 14 }, tags: ["kostur", "chór", "zaklęcia"] },
          ks: {
            id: "ks_staff_archmage_choir",
            name: "Chór Echa",
            icon: "spells",
            desc: "STYL KOSTURA (1 z 4) • ZYSK: Szansa na darmowe Echo Zaklęcia z Kostura rośnie do 60%, a każde rzucone zaklęcie posyła 2 samonaprowadzające, przeskakujące Iskry Tajemne (75% Mocy Zaklęć)! • KOSZT: Podstawowe ataki Kostura zadają -50% obrażeń.",
            stats: { spellPct: 16 },
            keystoneId: "staff_archmage_choir",
            tags: ["kostur", "styl", "chór", "echo", "zaklęcia", "keystone"]
          }
        },
        {
          degOff: 13.5,
          s1: { name: "Przyciąganie Pustki", icon: "void", desc: "+12% Obszaru AoE, +10% Mocy Zaklęć.", stats: { aoePct: 12, spellPct: 10 }, tags: ["kostur", "pustka", "czarna dziura", "aoe"] },
          s2: { name: "Horyzont Zdarzeń", icon: "mana", desc: "+18 Maks. Many, +12% Regeneracji Many.", stats: { manaFlat: 18, manaRegenPct: 12 }, tags: ["kostur", "pustka", "czarna dziura", "mana"] },
          notable: { name: "Kwantowa Grawitacja", icon: "void", desc: "+18% Mocy Zaklęć, +16% Obszaru AoE, +10% Obrażeń Reakcji.", stats: { spellPct: 18, aoePct: 16, reactionDmgPct: 10 }, tags: ["kostur", "pustka", "czarna dziura", "notable"] },
          s3: { name: "Gęstość Osobliwości", icon: "spells", desc: "+12% Mocy Zaklęć, +6% CDR.", stats: { spellPct: 12, cdrPct: 6 }, tags: ["kostur", "pustka", "czarna dziura", "cdr"] },
          ks: {
            id: "ks_staff_black_hole",
            name: "Osobliwość Pustki",
            icon: "void",
            desc: "STYL KOSTURA (1 z 4) • ZYSK: Co 1.6s otwierasz Czarną Dziurę (maks. 2, 4s) zasysającą moby (240px) i wchłaniającą pociski Twoich zaklęć (+15% zasięgu, +25% obr. za ładunek, maks. 6) → Kwantowy Kolaps (340–650% Mocy Zaklęć + statusy)! Zderzenie 2 dziur = natychmiastowy Super-Kolaps! • KOSZT: 0 bezpośrednich pocisków Kostura, +15% kosztu Many zaklęć, -20% Maks. Bariery.",
            stats: { aoePct: 14, maxBarrierPct: -0.20, manaCostRedPct: -15 },
            keystoneId: "staff_black_hole",
            tags: ["kostur", "styl", "pustka", "czarna dziura", "osobliwość", "kolaps", "aoe", "keystone"]
          }
        }
      ]
    }
  ];

  // Budujemy 5 Komnat Broni (5 × 21 = 105 węzłów — każda pętla + 3 długie, ślepe gałęzie Stylu!)
  for (const wc of WEAPON_CHAMBERS) {
    const p = wc.prefix;
    const deg = wc.baseDeg;
    const gateId = `${p}_gate`;
    const wl1Id = `${p}_wl1`;
    const wl2Id = `${p}_wl2`;
    const wr1Id = `${p}_wr1`;
    const wr2Id = `${p}_wr2`;
    const coreId = wc.coreNotable.id;

    addNode({ id: gateId, ...wc.gate, type: "small", sector: wc.cls, weaponClass: wc.cls, ...pol(deg, 505) });
    addNode({ id: wl1Id, ...wc.wl1, type: "small", sector: wc.cls, weaponClass: wc.cls, ...pol(deg - 6.5, 610) });
    addNode({ id: wr1Id, ...wc.wr1, type: "small", sector: wc.cls, weaponClass: wc.cls, ...pol(deg + 6.5, 610) });
    addNode({ id: wl2Id, ...wc.wl2, type: "small", sector: wc.cls, weaponClass: wc.cls, ...pol(deg - 5.5, 725) });
    addNode({ id: wr2Id, ...wc.wr2, type: "small", sector: wc.cls, weaponClass: wc.cls, ...pol(deg + 5.5, 725) });
    addNode({ id: coreId, ...wc.coreNotable, type: "notable", sector: wc.cls, weaponClass: wc.cls, ...pol(deg, 825) });

    link(wc.anchor, gateId);
    link(gateId, wl1Id);
    link(gateId, wr1Id);
    link(wl1Id, wl2Id);
    link(wr1Id, wr2Id);
    link(wl2Id, coreId);
    link(wr2Id, coreId);

    // 4 OSOBNE, NIEPOŁĄCZONE gałęzie Stylu po 5 węzłów (dist od start: 8, 9, 10, 11, 12!)
    wc.styles.forEach((st, idx) => {
      const bDeg = deg + st.degOff;
      const s1Id = `${p}_st${idx}_1`;
      const s2Id = `${p}_st${idx}_2`;
      const notId = `${p}_st${idx}_not`;
      const s3Id = `${p}_st${idx}_3`;
      const ksId = st.ks.id;

      addNode({ id: s1Id, ...st.s1, type: "small", sector: wc.cls, weaponClass: wc.cls, ...pol(deg + st.degOff * 0.72, 955) });
      addNode({ id: s2Id, ...st.s2, type: "small", sector: wc.cls, weaponClass: wc.cls, ...pol(deg + st.degOff * 0.88, 1070) });
      addNode({ id: notId, ...st.notable, type: "notable", sector: wc.cls, weaponClass: wc.cls, ...pol(bDeg, 1185) });
      addNode({ id: s3Id, ...st.s3, type: "small", sector: wc.cls, weaponClass: wc.cls, ...pol(bDeg, 1300) });
      addNode({
        id: ksId,
        ...st.ks,
        type: "keystone",
        sector: wc.cls,
        weaponClass: wc.cls,
        exclusiveGroup: wc.exGroup,
        ...pol(bDeg, 1420)
      });

      link(coreId, s1Id);
      link(s1Id, s2Id);
      link(s2Id, notId);
      link(notId, s3Id);
      link(s3Id, ksId);
    });
  }

  // =========================================================================
  // 3. SZEŚĆ KONSTELACJI UNIWERSALNYCH (11 KEYSTONÓW Z TWARDYM TRADE-OFFEM, ZERO MOSTKÓW!)
  // =========================================================================
  function buildUniversalConstellation(cfg) {
    const deg = cfg.baseDeg;
    const p = cfg.prefix;
    const gateId = `${p}_gate`;
    const wl1Id = `${p}_wl1`;
    const wr1Id = `${p}_wr1`;
    const wl2Id = `${p}_wl2`;
    const wr2Id = `${p}_wr2`;
    const hubId = cfg.hubNotable.id;

    addNode({ id: gateId, ...cfg.gate, type: "small", sector: cfg.sector, weaponClass: null, ...pol(deg, cfg.r0 || 505) });
    addNode({ id: wl1Id, ...cfg.wl1, type: "small", sector: cfg.sector, weaponClass: null, ...pol(deg - 6.0, (cfg.r0 || 505) + 105) });
    addNode({ id: wr1Id, ...cfg.wr1, type: "small", sector: cfg.sector, weaponClass: null, ...pol(deg + 6.0, (cfg.r0 || 505) + 105) });
    addNode({ id: wl2Id, ...cfg.wl2, type: "small", sector: cfg.sector, weaponClass: null, ...pol(deg - 5.0, (cfg.r0 || 505) + 215) });
    addNode({ id: wr2Id, ...cfg.wr2, type: "small", sector: cfg.sector, weaponClass: null, ...pol(deg + 5.0, (cfg.r0 || 505) + 215) });
    addNode({ id: hubId, ...cfg.hubNotable, type: "notable", sector: cfg.sector, weaponClass: null, ...pol(deg, (cfg.r0 || 505) + 315) });

    link(cfg.anchor, gateId);
    link(gateId, wl1Id);
    link(gateId, wr1Id);
    link(wl1Id, wl2Id);
    link(wr1Id, wr2Id);
    link(wl2Id, hubId);
    link(wr2Id, hubId);

    const baseR = (cfg.r0 || 505) + 315;
    cfg.branches.forEach((br, idx) => {
      const bDeg = deg + br.degOff;
      const b1Id = `${p}_b${idx}_1`;
      const b2Id = `${p}_b${idx}_2`;
      const bNotId = br.notable.id || `${p}_b${idx}_not`;
      const b3Id = `${p}_b${idx}_3`;
      const ksId = br.ks.id;

      addNode({ id: b1Id, ...br.s1, type: "small", sector: cfg.sector, weaponClass: null, ...pol(deg + br.degOff * 0.55, baseR + 108) });
      addNode({ id: b2Id, ...br.s2, type: "small", sector: cfg.sector, weaponClass: null, ...pol(deg + br.degOff * 0.82, baseR + 216) });
      addNode({ id: bNotId, ...br.notable, type: "notable", sector: cfg.sector, weaponClass: null, ...pol(bDeg, baseR + 324) });
      addNode({ id: b3Id, ...br.s3, type: "small", sector: cfg.sector, weaponClass: null, ...pol(bDeg, baseR + 432) });
      addNode({
        id: ksId,
        ...br.ks,
        type: "keystone",
        sector: cfg.sector,
        weaponClass: null,
        exclusiveGroup: br.ks.exclusiveGroup || null,
        conflictsWith: Array.isArray(br.ks.conflictsWith) ? br.ks.conflictsWith : null,
        ...pol(bDeg, baseR + 548)
      });

      link(hubId, b1Id);
      link(b1Id, b2Id);
      link(b2Id, bNotId);
      link(bNotId, b3Id);
      link(b3Id, ksId);
    });
  }

  // 3A. BASTION I PRZYMIERZE KRWI (Szlak Stali, -150°)
  buildUniversalConstellation({
    sector: "fortress",
    prefix: "ft",
    anchor: "hw_steel_x",
    baseDeg: -150,
    gate: { name: "Krew Bastionu", icon: "shield", desc: "+24 Maks. Życia, +18 Pancerza.", stats: { maxHpFlat: 24, armorFlat: 18 }, tags: ["bastion", "życie", "pancerz"] },
    wl1: { name: "Mury Żelaza", icon: "shield", desc: "+24 Pancerza, +8% Pancerza.", stats: { armorFlat: 24, armorPct: 8 }, tags: ["bastion", "pancerz"] },
    wl2: { name: "Egida Obrony", icon: "shield", desc: "+12% Pancerza, +8% Limitu Bariery.", stats: { armorPct: 12, maxBarrierPct: 0.08 }, tags: ["bastion", "bariera", "pancerz"] },
    wr1: { name: "Tętno Witalności", icon: "blood", desc: "+26 Maks. Życia, +4% Maks. Życia.", stats: { maxHpFlat: 26, maxHpPct: 4 }, tags: ["bastion", "życie", "krew"] },
    wr2: { name: "Żyły Żelaza", icon: "blood", desc: "+2% Kradzieży Życia, +28 Maks. Życia.", stats: { leechPct: 2, maxHpFlat: 28 }, tags: ["bastion", "kradzież", "życie"] },
    hubNotable: { id: "ft_not_vital", name: "Serce Tytana", icon: "shield", desc: "+12% Maks. Życia, +40 Maks. Życia, +16% Pancerza.", stats: { maxHpPct: 12, maxHpFlat: 40, armorPct: 16 }, tags: ["bastion", "życie", "pancerz", "notable"] },
    branches: [
      {
        degOff: -7.5,
        s1: { name: "Stalowa Łuska", icon: "shield", desc: "+28 Pancerza, +10% Pancerza.", stats: { armorFlat: 28, armorPct: 10 }, tags: ["bastion", "pancerz", "twierdza"] },
        s2: { name: "Niezłomna Garda", icon: "shield", desc: "-8% Odnowienia Parady, +0.03s okna Parady.", stats: { guardCdRedPct: 8, parryWindowAdd: 0.03 }, tags: ["bastion", "parada"] },
        notable: { id: "ft_not_aegis", name: "Kuta Cytadela", icon: "shield", desc: "+22% Pancerza, +12% Limitu Bariery, +35 Maks. Życia.", stats: { armorPct: 22, maxBarrierPct: 0.12, maxHpFlat: 35 }, tags: ["bastion", "pancerz", "bariera", "notable"] },
        s3: { name: "Płyta Bastionu", icon: "shield", desc: "+32 Pancerza, +6% Maks. Życia.", stats: { armorFlat: 32, maxHpPct: 6 }, tags: ["bastion", "pancerz", "życie"] },
        ks: {
          id: "ks_iron_fortress",
          name: "Żelazna Twierdza",
          icon: "shield",
          conflictsWith: ["ks_glass_god_pact"],
          desc: "ZYSK: +60% Pancerza, +22% Maks. Życia, +15% Limitu Bariery, podnosi limit redukcji Pancerza z 65% do 76% oraz zamienia cały Unik w Pancerz! • KOSZT: -12% Szybkości Ruchu i 0% Uniku (wyklucza Pakt Szklanego Boga).",
          stats: { armorPct: 60, maxHpPct: 22, maxBarrierPct: 0.15, movePct: -12 },
          keystoneId: "iron_fortress",
          tags: ["bastion", "twierdza", "pancerz", "życie", "bariera", "keystone"]
        }
      },
      {
        degOff: 7.5,
        s1: { name: "Pakt Krwi", icon: "blood", desc: "+2% Kradzieży Życia, +24 Maks. Życia.", stats: { leechPct: 2, maxHpFlat: 24 }, tags: ["krew", "kradzież", "życie"] },
        s2: { name: "Karmazynowy Rytuał", icon: "blood", desc: "+10% Mocy Zaklęć, +6% Maks. Życia.", stats: { spellPct: 10, maxHpPct: 6 }, tags: ["krew", "zaklęcia", "życie"] },
        notable: { id: "ft_not_blood", name: "Kielich Ofiary", icon: "blood", desc: "+3% Kradzieży Życia, +14% Mocy Zaklęć, +40 Maks. Życia.", stats: { leechPct: 3, spellPct: 14, maxHpFlat: 40 }, tags: ["krew", "kradzież", "zaklęcia", "notable"] },
        s3: { name: "Żar Żył", icon: "blood", desc: "+12% Obrażeń DoT, +6% Maks. Życia.", stats: { dotDmgPct: 12, maxHpPct: 6 }, tags: ["krew", "dot", "życie"] },
        ks: {
          id: "ks_blood_covenant",
          name: "Przymierze Krwi",
          icon: "blood",
          exclusiveGroup: "resource_pact",
          conflictsWith: ["ks_mind_over_matter", "ks_bow_ballista_totems", "ks_sword_flicker", "ks_staff_supernova"],
          desc: "PAKT ZASOBÓW (wyklucza Przeciążenie Arcymaga i style wymagające Many) • ZYSK: Wszystkie zaklęcia kosztują 0 Many (płacisz 7% bieżącego HP), zadają +35% więcej obrażeń oraz +4% Kradzieży Życia! • KOSZT: Maks. Mana = 0 (wyłącza skalowanie Many i Umysł Ponad Materią).",
          stats: { leechPct: 4 },
          keystoneId: "blood_covenant",
          tags: ["krew", "przymierze", "mana", "zaklęcia", "kradzież", "keystone"]
        }
      }
    ]
  });

  // 3B. SZAŁ I KRYTYK (Szlak Cienia, -30°)
  buildUniversalConstellation({
    sector: "fury",
    prefix: "fr",
    anchor: "hw_shadow_x",
    baseDeg: -30,
    gate: { name: "Oko Burzy", icon: "crit", desc: "+4% Szansy na Krytyk, +10% Obrażeń Krytycznych.", stats: { critFlat: 4, critDmgPct: 10 }, tags: ["kryt", "szał"] },
    wl1: { name: "Cios w Serce", icon: "crit", desc: "+4% Szansy na Krytyk, +12% Obrażeń Krytycznych.", stats: { critFlat: 4, critDmgPct: 12 }, tags: ["kryt"] },
    wl2: { name: "Ostry Instynkt", icon: "crit", desc: "+5% Szansy na Krytyk, +14% Obrażeń Krytycznych.", stats: { critFlat: 5, critDmgPct: 14 }, tags: ["kryt"] },
    wr1: { name: "Rytm Furii", icon: "speed", desc: "+7% Szybkości Ataku, +4% Szybkości Ruchu.", stats: { apsPct: 7, movePct: 4 }, tags: ["szał", "szybkość", "ruch"] },
    wr2: { name: "Pęd Łowcy", icon: "speed", desc: "+7% Szybkości Ruchu, +6% Obrażeń Ataku.", stats: { movePct: 7, atkPct: 6 }, tags: ["szał", "ruch", "atak"] },
    hubNotable: { id: "fr_not_lethal", name: "Zabójcza Precyzja", icon: "crit", desc: "+7% Szansy na Krytyk, +24% Obrażeń Krytycznych, +6% Szybkości Ataku.", stats: { critFlat: 7, critDmgPct: 24, apsPct: 6 }, tags: ["kryt", "szał", "notable"] },
    branches: [
      {
        degOff: -7.5,
        s1: { name: "Krwawa Ścieżka", icon: "speed", desc: "+6% Szybkości Ruchu, +8% Szybkości Ataku.", stats: { movePct: 6, apsPct: 8 }, tags: ["pęd", "ruch", "szybkość"] },
        s2: { name: "Rozpędzony Cios", icon: "sword", desc: "+10% Obrażeń Ataku, +5% Szybkości Ruchu.", stats: { atkPct: 10, movePct: 5 }, tags: ["pęd", "atak", "ruch"] },
        notable: { id: "fr_not_frenzy", name: "Huragan Stali", icon: "speed", desc: "+14% Szybkości Ataku, +10% Szybkości Ruchu, +12% Obrażeń Ataku.", stats: { apsPct: 14, movePct: 10, atkPct: 12 }, tags: ["pęd", "szał", "ruch", "notable"] },
        s3: { name: "Szał Zabójcy", icon: "crit", desc: "+10% Obrażeń Ataku, +15% Obrażeń Krytycznych.", stats: { atkPct: 10, critDmgPct: 15 }, tags: ["pęd", "kryt", "atak"] },
        ks: {
          id: "ks_destroyer_momentum",
          name: "Pęd Niszczyciela",
          icon: "speed",
          desc: "ZYSK: W ciągłym ruchu WASD ładujesz Pęd (do +30% obrażeń i +18% Szybkości Ruchu), a każde zabójstwo daje ładunek Szału Bojowego! • KOSZT: Postój >0.6s zeruje Pęd i zwiększa otrzymywane obrażenia o +20%.",
          stats: { movePct: 6 },
          keystoneId: "destroyer_momentum",
          tags: ["szał", "pęd", "ruch", "niszczyciel", "wasd", "keystone"]
        }
      },
      {
        degOff: 7.5,
        s1: { name: "Szklana Krawędź", icon: "crit", desc: "+22% Obrażeń Krytycznych, +3% Szansy na Krytyk.", stats: { critDmgPct: 22, critFlat: 3 }, tags: ["szklany", "kryt"] },
        s2: { name: "Krucha Doskonałość", icon: "crit", desc: "+12% Obrażeń Ataku, +12% Mocy Zaklęć.", stats: { atkPct: 12, spellPct: 12 }, tags: ["szklany", "atak", "zaklęcia"] },
        notable: { id: "fr_not_glass", name: "Ołtarz Szkła", icon: "crit", desc: "+32% Obrażeń Krytycznych, +8% Szansy na Krytyk.", stats: { critDmgPct: 32, critFlat: 8 }, tags: ["szklany", "kryt", "notable"] },
        s3: { name: "Bez Skazy", icon: "crit", desc: "+20% Obrażeń Krytycznych, +8% Szybkości Ataku.", stats: { critDmgPct: 20, apsPct: 8 }, tags: ["szklany", "kryt"] },
        ks: {
          id: "ks_glass_god_pact",
          name: "Pakt Szklanego Boga",
          icon: "crit",
          exclusiveGroup: "crit_doctrine",
          conflictsWith: ["ks_hammer_anvil", "ks_iron_fortress"],
          desc: "DOKTRYNA KRYTYKA (wyklucza Niezłomny Cios, Kowadło Kolosa i Żelazną Twierdzę) • ZYSK: 100% GWARANTOWANY KRYTYK na wszystkich atakach i zaklęciach oraz +40% Obrażeń Krytycznych! • KOSZT: Otrzymujesz 300% (3×) obrażeń i nie możesz gromadzić Bariery (0% Limitu Bariery)!",
          stats: { critDmgPct: 40 },
          keystoneId: "glass_god_pact",
          tags: ["szklany", "szklanego", "boga", "pakt", "kryt", "100%", "glass", "keystone"]
        }
      }
    ]
  });

  // 3C. ALCHEMIA I PLAGA (Szlak Cienia, +34°)
  buildUniversalConstellation({
    sector: "alchemy",
    prefix: "al",
    anchor: "hw_shadow_x",
    baseDeg: 34,
    gate: { name: "Kocioł Alchemika", icon: "potion", desc: "+15% ładowania Mikstur, +12% Obrażeń DoT.", stats: { flaskChargeGainPct: 15, dotDmgPct: 12 }, tags: ["alchemia", "mikstura", "dot"] },
    wl1: { name: "Destylacja", icon: "potion", desc: "+14% siły Mikstur, +14% ładowania Mikstur.", stats: { flaskEffectPct: 14, flaskChargeGainPct: 14 }, tags: ["alchemia", "mikstura"] },
    wl2: { name: "Eliksir Pędu", icon: "potion", desc: "+16% siły Mikstur, +5% Szybkości Ruchu.", stats: { flaskEffectPct: 16, movePct: 5 }, tags: ["alchemia", "mikstura", "ruch"] },
    wr1: { name: "Rozkład", icon: "poison", desc: "+15% Obrażeń DoT (Krwawienie/Trucizna/Ogień).", stats: { dotDmgPct: 15 }, tags: ["plaga", "dot", "trucizna"] },
    wr2: { name: "Głęboka Rana", icon: "blood", desc: "+15% Obrażeń DoT, +10% Obrażeń w Bossów.", stats: { dotDmgPct: 15, bossDmgPct: 10 }, tags: ["plaga", "dot", "krwawienie", "boss"] },
    hubNotable: { id: "al_not_plague", name: "Kwas i Mikstura", icon: "potion", desc: "+22% Obrażeń DoT, +20% ładowania Mikstur, +20 Maks. Życia.", stats: { dotDmgPct: 22, flaskChargeGainPct: 20, maxHpFlat: 20 }, tags: ["alchemia", "plaga", "dot", "mikstura", "notable"] },
    branches: [
      {
        degOff: -7.5,
        s1: { name: "Wzmocniona Fiolka", icon: "potion", desc: "+16% siły Mikstur, +14% ładowania Mikstur.", stats: { flaskEffectPct: 16, flaskChargeGainPct: 14 }, tags: ["alchemia", "mikstura"] },
        s2: { name: "Opary Pędu", icon: "speed", desc: "+7% Szybkości Ruchu, +8% Szybkości Ataku.", stats: { movePct: 7, apsPct: 8 }, tags: ["alchemia", "ruch", "szybkość"] },
        notable: { id: "al_not_brew", name: "Mistrz Destylacji", icon: "potion", desc: "+24% ładowania Mikstur, +22% siły Mikstur, +10% CDR.", stats: { flaskChargeGainPct: 24, flaskEffectPct: 22, cdrPct: 10 }, tags: ["alchemia", "mikstura", "cdr", "notable"] },
        s3: { name: "Życiodajny Wywar", icon: "potion", desc: "+26 Maks. Życia, +16 Maks. Many.", stats: { maxHpFlat: 26, manaFlat: 16 }, tags: ["alchemia", "życie", "mana"] },
        ks: {
          id: "ks_alchemist_rush",
          name: "Alchemik Pędu",
          icon: "potion",
          desc: "ZYSK: +50% ładowania i +40% siły Mikstur! Wypicie dowolnej Mikstury daje +22% obrażeń i +14% ruchu na 4s oraz uwalnia Toksyczną Falę 190px! • KOSZT: -60% Kradzieży Życia (utrzymanie z Mikstur).",
          stats: { flaskChargeGainPct: 50, flaskEffectPct: 40 },
          keystoneId: "alchemist_rush",
          tags: ["alchemia", "mikstura", "pęd", "fala", "keystone"]
        }
      },
      {
        degOff: 7.5,
        s1: { name: "Krwawa Bruzda", icon: "blood", desc: "+16% Obrażeń DoT, +8% Obrażeń Ataku.", stats: { dotDmgPct: 16, atkPct: 8 }, tags: ["plaga", "dot", "krwawienie"] },
        s2: { name: "Przełamanie Płyty", icon: "hammer", desc: "+10% Obrażeń Ataku, +12% Obrażeń w Bossów.", stats: { atkPct: 10, bossDmgPct: 12 }, tags: ["plaga", "pancerz", "boss"] },
        notable: { id: "al_not_rend", name: "Rozdzierająca Plaga", icon: "poison", desc: "+26% Obrażeń DoT, +14% Obrażeń Ataku, +14% Mocy Zaklęć.", stats: { dotDmgPct: 26, atkPct: 14, spellPct: 14 }, tags: ["plaga", "dot", "notable"] },
        s3: { name: "Ciężka Klątwa", icon: "poison", desc: "+16% Obrażeń DoT, +10% Obszaru AoE.", stats: { dotDmgPct: 16, aoePct: 10 }, tags: ["plaga", "dot", "aoe"] },
        ks: {
          id: "ks_unyielding_blow",
          name: "Niezłomny Cios",
          icon: "poison",
          exclusiveGroup: "crit_doctrine",
          desc: "DOKTRYNA KRYTYKA (wyklucza Pakt Szklanego Boga) • ZYSK: Ignorujesz 25% Pancerza wroga, zyskujesz +35% Obrażeń DoT oraz +18% stałych obrażeń Ataku i Zaklęć! • KOSZT: Twoje ataki i zaklęcia NIE mogą zadawać Krytyków (0% Kryt).",
          stats: { dotDmgPct: 35, atkPct: 18, spellPct: 18 },
          keystoneId: "unyielding_blow",
          tags: ["niezłomny", "pancerz", "dot", "krwawienie", "trucizna", "keystone"]
        }
      }
    ]
  });

  // 3D. ŻYWIOŁY I KATAKLIZM (Szlak Eteru, +64°) — z cennymi Notable +1 Orbita i +1 Pocisk!
  buildUniversalConstellation({
    sector: "elements",
    prefix: "el",
    anchor: "hw_ether_x",
    baseDeg: 64,
    gate: { name: "Iskra Żywiołów", icon: "fire", desc: "+10% Obrażeń Żywiołów, +6% Obszaru AoE.", stats: { elemDmgPct: 10, aoePct: 6 }, tags: ["żywioły", "aoe"] },
    wl1: { name: "Płomień i Mróz", icon: "fire", desc: "+12% Obrażeń Żywiołów, +10% Obrażeń Reakcji.", stats: { elemDmgPct: 12, reactionDmgPct: 10 }, tags: ["żywioły", "reakcje"] },
    wl2: { name: "Krąg Orbit", icon: "spark", desc: "+10% Obszaru AoE, +8% Mocy Zaklęć.", stats: { aoePct: 10, spellPct: 8 }, tags: ["orbita", "aoe", "zaklęcia"] },
    wr1: { name: "Błyskawica Przeskoku", icon: "lightning", desc: "+1 Przeskok zaklęć łańcuchowych, +8% Obrażeń Żywiołów.", stats: { extraChains: 1, elemDmgPct: 8 }, tags: ["łańcuch", "przeskok", "żywioły"] },
    wr2: { name: "Rozszczepienie Run", icon: "spells", desc: "+10% Mocy Zaklęć, +10% Obrażeń Reakcji.", stats: { spellPct: 10, reactionDmgPct: 10 }, tags: ["pocisk", "zaklęcia", "reakcje"] },
    hubNotable: { id: "el_not_orbit", name: "Korona Orbit", icon: "spark", desc: "+1 Dodatkowa Orbita zaklęć orbitalnych (podnosi limit Orbit do 20!) i +12% Obrażeń Żywiołów!", stats: { extraOrbitals: 1, elemDmgPct: 12 }, tags: ["orbita", "żywioły", "limit", "notable"] },
    branches: [
      {
        degOff: 0,
        s1: { name: "Fala Kataklizmu", icon: "fire", desc: "+12% Obrażeń Reakcji, +10% Obszaru AoE.", stats: { reactionDmgPct: 12, aoePct: 10 }, tags: ["kataklizm", "reakcje", "aoe"] },
        s2: { name: "Burza Żywiołów", icon: "lightning", desc: "+14% Obrażeń Żywiołów, +8% Mocy Zaklęć.", stats: { elemDmgPct: 14, spellPct: 8 }, tags: ["kataklizm", "żywioły"] },
        notable: { id: "el_not_proj", name: "Wielostrzał Eteru", icon: "spells", desc: "+1 Dodatkowy Pocisk dla WSZYSTKICH zaklęć pociskowych oraz +12% Obrażeń Żywiołów!", stats: { extraProjectiles: 1, elemDmgPct: 12 }, tags: ["pocisk", "wielostrzał", "zaklęcia", "notable"] },
        s3: { name: "Serce Reakcji", icon: "spark", desc: "+18% Obrażeń Reakcji, +10% Obszaru AoE.", stats: { reactionDmgPct: 18, aoePct: 10 }, tags: ["kataklizm", "reakcje", "aoe"] },
        ks: {
          id: "ks_cataclysm_master",
          name: "Mistrz Kataklizmu",
          icon: "fire",
          desc: "ZYSK: +55% obrażeń Reakcji Żywiołów, -30% wewnętrznego CD Reakcji, +20% Obszaru AoE oraz +18% obrażeń w cele z ≥2 statusami! • KOSZT: -20% obrażeń fizycznych i Krwawienia.",
          stats: { reactionDmgPct: 55, aoePct: 20 },
          keystoneId: "cataclysm_master",
          tags: ["kataklizm", "żywioły", "reakcje", "aoe", "statusy", "keystone"]
        }
      }
    ]
  });

  // 3E. ARCYMAG MANY (Szlak Eteru, +136°)
  buildUniversalConstellation({
    sector: "archmage",
    prefix: "am",
    anchor: "hw_ether_x",
    baseDeg: 136,
    gate: { name: "Źródło Many", icon: "mana", desc: "+18 Maks. Many, +12% Regeneracji Many.", stats: { manaFlat: 18, manaRegenPct: 12 }, tags: ["mana", "arcymag", "regen"] },
    wl1: { name: "Kryształowa Pula", icon: "mana", desc: "+22 Maks. Many, +10% Maks. Many.", stats: { manaFlat: 22, manaPct: 10 }, tags: ["mana", "pula", "arcymag"] },
    wl2: { name: "Studnia Eteru", icon: "mana", desc: "+18% Regeneracji Many, +3 Many za zabójstwo.", stats: { manaRegenPct: 18, manaOnKill: 3 }, tags: ["mana", "regen", "arcymag"] },
    wr1: { name: "Kradzież Eteru", icon: "mana", desc: "+1.5% Kradzieży Many, -6% Kosztu Many.", stats: { manaLeechPct: 1.5, manaCostRedPct: 6 }, tags: ["mana", "kradzież", "koszt"] },
    wr2: { name: "Przepływ Mocy", icon: "spells", desc: "+10% Mocy Zaklęć, +18 Maks. Many.", stats: { spellPct: 10, manaFlat: 18 }, tags: ["mana", "zaklęcia", "arcymag"] },
    hubNotable: { id: "am_not_reservoir", name: "Rezerwuar Arcymaga", icon: "mana", desc: "+32% Maks. Many, +25 Maks. Many oraz 10% Maks. Many zamienia się w płaską Moc Zaklęć!", stats: { manaPct: 32, manaFlat: 25 }, keystoneId: "archmage_reservoir", tags: ["mana", "arcymag", "rezerwuar", "zaklęcia", "notable"] },
    branches: [
      {
        degOff: -7.5,
        s1: { name: "Bariera Umysłu", icon: "shield", desc: "+22 Maks. Many, +10% Regeneracji Many.", stats: { manaFlat: 22, manaRegenPct: 10 }, tags: ["mana", "umysł", "obrona"] },
        s2: { name: "Spokój Eteru", icon: "mana", desc: "+12% Maks. Many, +2% Kradzieży Many.", stats: { manaPct: 12, manaLeechPct: 2 }, tags: ["mana", "umysł", "kradzież"] },
        notable: { id: "am_not_ward", name: "Płaszcz Eteru", icon: "shield", desc: "+18% Maks. Many, +20% Regeneracji Many, +8% Limitu Bariery.", stats: { manaPct: 18, manaRegenPct: 20, maxBarrierPct: 0.08 }, tags: ["mana", "umysł", "bariera", "notable"] },
        s3: { name: "Zbroja Myśli", icon: "mana", desc: "+24 Maks. Many, +4 Many za zabójstwo.", stats: { manaFlat: 24, manaOnKill: 4 }, tags: ["mana", "umysł"] },
        ks: {
          id: "ks_mind_over_matter",
          name: "Umysł Ponad Materią",
          icon: "shield",
          conflictsWith: ["ks_blood_covenant"],
          desc: "ZYSK: 35% otrzymywanych obrażeń trafia najpierw w Twoją Manę zamiast Życia oraz +25% Regeneracji Many! • KOSZT: -20% Maks. Życia (wymaga solidnej puli i odzysku Many!).",
          stats: { manaRegenPct: 25, maxHpPct: -20 },
          keystoneId: "mind_over_matter",
          tags: ["mana", "umysł", "materią", "obrona", "arcymag", "keystone"]
        }
      },
      {
        degOff: 7.5,
        s1: { name: "Napięcie Many", icon: "mana", desc: "+14% Maks. Many, +10% Mocy Zaklęć.", stats: { manaPct: 14, spellPct: 10 }, tags: ["mana", "przeciążenie", "arcymag"] },
        s2: { name: "Głębia Zaklęć", icon: "spells", desc: "+12% Mocy Zaklęć, +6% CDR.", stats: { spellPct: 12, cdrPct: 6 }, tags: ["mana", "przeciążenie", "cdr"] },
        notable: { id: "am_not_surge", name: "Fala Arcymaga", icon: "spells", desc: "+22% Maks. Many, +16% Mocy Zaklęć, +10% Obszaru AoE.", stats: { manaPct: 22, spellPct: 16, aoePct: 10 }, tags: ["mana", "przeciążenie", "arcymag", "notable"] },
        s3: { name: "Katalizator Many", icon: "mana", desc: "+26 Maks. Many, +12% Mocy Zaklęć.", stats: { manaFlat: 26, spellPct: 12 }, tags: ["mana", "przeciążenie"] },
        ks: {
          id: "ks_archmage_overload",
          name: "Przeciążenie Arcymaga",
          icon: "spark",
          exclusiveGroup: "resource_pact",
          desc: "PAKT ZASOBÓW (wyklucza Przymierze Krwi) • ZYSK: Zaklęcia spalają dodatkowo 12% bieżącej Many i zamieniają 135% spalonej Many w PŁASKIE obrażenia bazowe! +20% Maks. Many! • KOSZT: -25% Regeneracji Many (wymaga Kradzieży Many / Mikstury [R]!).",
          stats: { manaPct: 20, manaRegenPct: -25 },
          keystoneId: "archmage_overload",
          tags: ["mana", "arcymag", "przeciążenie", "zaklęcia", "keystone"]
        }
      }
    ]
  });

  // 3F. KORONA MONOLITU (Północny wierzchołek na Obwodnicy Północy, -90°, anchor = mid_north_2!)
  buildUniversalConstellation({
    sector: "mastery",
    prefix: "ms",
    anchor: "mid_north_2",
    baseDeg: -90,
    r0: 525,
    gate: { name: "Pieczęć Mistrza", icon: "crown", desc: "+6% CDR, +10% Obrażeń w Bossów i Elity.", stats: { cdrPct: 6, bossDmgPct: 10 }, tags: ["monolit", "cdr", "boss"] },
    wl1: { name: "Skupienie Woli", icon: "spells", desc: "+8% CDR, +10% Mocy Zaklęć.", stats: { cdrPct: 8, spellPct: 10 }, tags: ["monolit", "cdr", "zaklęcia"] },
    wl2: { name: "Czysta Forma", icon: "spells", desc: "+12% Mocy Zaklęć, -8% Kosztu Many.", stats: { spellPct: 12, manaCostRedPct: 8 }, tags: ["monolit", "zaklęcia", "mana"] },
    wr1: { name: "Oko Łowcy Bossów", icon: "crown", desc: "+14% Obrażeń w Bossów i Elity, +4% Szansy na Krytyk.", stats: { bossDmgPct: 14, critFlat: 4 }, tags: ["tytan", "boss", "kryt"] },
    wr2: { name: "Znak Egzekucji", icon: "sword", desc: "+12% Obrażeń Ataku, +14% Obrażeń w Bossów.", stats: { atkPct: 12, bossDmgPct: 14 }, tags: ["tytan", "boss", "atak"] },
    hubNotable: { id: "ms_not_archon", name: "Pieczęć Archonta", icon: "crown", desc: "+8% CDR, +12% Ataku, +12% Mocy Zaklęć, +14% w Bossów i Elity.", stats: { cdrPct: 8, atkPct: 12, spellPct: 12, bossDmgPct: 14 }, tags: ["monolit", "tytan", "archont", "notable"] },
    branches: [
      {
        degOff: -7.5,
        s1: { name: "Jeden Cel", icon: "spells", desc: "+12% Mocy Zaklęć, +10% Obszaru AoE.", stats: { spellPct: 12, aoePct: 10 }, tags: ["monolit", "zaklęcia", "aoe"] },
        s2: { name: "Skupiony Rytm", icon: "spells", desc: "+8% CDR, +12% Regeneracji Many.", stats: { cdrPct: 8, manaRegenPct: 12 }, tags: ["monolit", "cdr", "mana"] },
        notable: { id: "ms_not_mono", name: "Rdzeń Monolitu", icon: "spells", desc: "+16% Mocy Zaklęć, +10% CDR, +14% Obszaru AoE.", stats: { spellPct: 16, cdrPct: 10, aoePct: 14 }, tags: ["monolit", "zaklęcia", "notable"] },
        s3: { name: "Korona Koncentracji", icon: "spark", desc: "+14% Mocy Zaklęć, -10% Kosztu Many.", stats: { spellPct: 14, manaCostRedPct: 10 }, tags: ["monolit", "mana"] },
        ks: {
          id: "ks_single_spell_monolith",
          name: "Monolit Jednego Zaklęcia",
          icon: "spells",
          desc: "ZYSK: Gdy masz osadzone DOKŁADNIE 1 Aktywne Zaklęcie — zyskuje ono +70% obrażeń, -25% odnowienia i +25% Obszaru AoE oraz epicką aureolę Monolitu! • KOSZT: Wyłącza premię przy wpięciu ≥2 zaklęć.",
          stats: { spellPct: 12 },
          keystoneId: "single_spell_monolith",
          tags: ["monolit", "jedno", "zaklęcie", "cdr", "aoe", "keystone"]
        }
      },
      {
        degOff: 7.5,
        s1: { name: "Łowca Tytanów", icon: "crown", desc: "+16% Obrażeń w Bossów i Elity, +12% Obr. Krytycznych.", stats: { bossDmgPct: 16, critDmgPct: 12 }, tags: ["tytan", "boss", "kryt"] },
        s2: { name: "Gilotyna", icon: "sword", desc: "+12% Obrażeń Ataku, +12% Mocy Zaklęć.", stats: { atkPct: 12, spellPct: 12 }, tags: ["tytan", "boss", "dobicie"] },
        notable: { id: "ms_not_slayer", name: "Wyrok na Bossy", icon: "crown", desc: "+22% Obrażeń w Bossów i Elity, +5% Szansy na Krytyk.", stats: { bossDmgPct: 22, critFlat: 5 }, tags: ["tytan", "boss", "notable"] },
        s3: { name: "Ostateczny Cios", icon: "crit", desc: "+16% Obrażeń w Bossów, +16% Obr. Krytycznych.", stats: { bossDmgPct: 16, critDmgPct: 16 }, tags: ["tytan", "boss", "kryt"] },
        ks: {
          id: "ks_titan_slayer",
          name: "Pogromca Tytanów",
          icon: "crown",
          desc: "ZYSK: +40% więcej obrażeń przeciwko Bossom i Elitom oraz natychmiastowe DOBICIE Elit ≤12% HP i Bossów ≤8% HP! • KOSZT: -15% obrażeń przeciw zwykłym mobom.",
          stats: { bossDmgPct: 40 },
          keystoneId: "titan_slayer",
          tags: ["boss", "elity", "tytan", "dobicie", "egzekucja", "keystone"]
        }
      }
    ]
  });

  // Bezkolizyjne kotwice etykiet konstelacji na Canvasie (każda >= 150px od najbliższego węzła!)
  const SECTOR_LABEL_ANCHORS = {};
  for (const sec of Object.values(SKILL_TREE_SECTORS)) {
    if (typeof sec.angle !== "number") continue;
    const rad = sec.angle * DEG;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const labelR = sec.id === "mastery" ? 1545 : 1535;
    SECTOR_LABEL_ANCHORS[sec.id] = {
      x: Math.round(cosA * labelR),
      y: Math.round(sinA * labelR),
      align: cosA > 0.28 ? "left" : (cosA < -0.28 ? "right" : "center")
    };
  }

  // Symetryczna lista sąsiedztwa (adjacency)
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
    version: "v0.9.6",
    startId: "start",
    sectors: SKILL_TREE_SECTORS,
    sectorLabelAnchors: SECTOR_LABEL_ANCHORS,
    exclusiveGroups: EXCLUSIVE_GROUP_LABELS,
    uiAssets: SKILL_TREE_UI_ASSETS,
    nodes,
    list: nodeList,
    edges,
    adjacency
  };

  return {
    SKILL_TREE_CATALOG,
    SKILL_TREE_SECTORS,
    SECTOR_LABEL_ANCHORS,
    EXCLUSIVE_GROUP_LABELS,
    SKILL_TREE_UI_ASSETS,
    SKILL_TREE_NODES: nodes,
    SKILL_TREE_LIST: nodeList,
    SKILL_TREE_EDGES: edges,
    SKILL_TREE_ADJ: adjacency
  };
});
