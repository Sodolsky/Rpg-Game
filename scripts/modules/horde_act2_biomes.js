/**
 * scripts/modules/horde_act2_biomes.js — Silnik 3 pełnoprawnych lokacji Aktu II („Spadek po Lichwale”, Mapy 6–8).
 * Odpowiada za: definicje Biomów 6–8 (Topielisko Zarazy, Bastion Wiecznego Szronu, Złota Kancelaria Czasu),
 * niepłaską topologię aren (wyspy + mosty, szczeliny lodowca, tarcza zegara), nawigację po mostach, mechaniki środowiskowe,
 * renderowanie modułowych klocków PNG 60 FPS (0 shadowBlur / 0 filter) oraz manifest assetów Aktu II.
 * Eksportuje: window.Game.Act2Biomes / module.exports.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.Act2Biomes = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  const Config = (root && root.Game && root.Game.Config)
    || (typeof require === "function" ? require("./horde_config.js") : {});
  const MathMod = (root && root.Game && root.Game.Math)
    || (typeof require === "function" ? require("./horde_math.js") : {});
  const ContentCatalog = (root && root.ContentCatalog)
    || (typeof require === "function" ? require("../content_catalog.js") : null);

  const ARENA_BOX = Config.ARENA_BOX || { minX: 300, maxX: 3120, minY: 270, maxY: 1590 };
  const clamp = MathMod.clamp || ((v, lo, hi) => Math.max(lo, Math.min(hi, v)));
  const dist = MathMod.dist || ((x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1));

  // =========================================================================
  // 1. DEFINICJE 3 PEŁNOPRAWNYCH BIOMÓW AKTU II (Mapy 6, 7 i 8 w rotacji Atlasu)
  // =========================================================================
  const ACT2_BIOMES = Object.freeze([
    {
      id: "amber_plague_mire",
      act: 2,
      order: 6,
      isBlueprint: false,
      name: "Topielisko Zarazy",
      subtitle: "Wyspy i Mosty nad Bursztynowym Bagnem",
      layoutTag: "🌉 5 Wysp + 8 Mostów",
      mechanicTag: "🍄 Bulwy Zarodnikowe & Pęd Mostów",
      desc: "Zatopiona knieja z 5 okrągłymi wyspami spiętymi drewnianymi mostami nad toksyczną topielą. Rozbijaj Bulwy Zarodnikowe i wykorzystuj mosty jako gardła na hordę!",
      bg: "img/biomes/act2/mire_island_tile.png",
      targetBg: "img/biomes/act2/mire_island_tile.png",
      bgmFallback: null,
      tint: "rgba(16, 185, 129, 0.14)",
      palette: {
        abyssDeep: "#031f1a",
        abyssMid: "#064e3b",
        abyssGlow: "#10b981",
        islandFill: "#1c2b22",
        islandRim: "#4d7c0f",
        bridgeFill: "#4a321e",
        bridgeRail: "#a16207",
        accent: "#84cc16",
        secondary: "#d97706"
      },
      // Pełny dedykowany roster 5 ról taktycznych Aktu II (v0.9.8)
      mobs: ["mud_leecher", "spore_spitter", "mire_shell_roller", "root_weaver", "swamp_shaman"],
      plannedMobs: ["mud_leecher", "spore_spitter", "mire_shell_roller", "root_weaver", "swamp_shaman"],
      boss: {
        id: "PrinceBoruta",
        name: "Książę Boruta, Wielka Ropucha Moczaru",
        idle: "img/enemies/animated/boss_magma_colossus_idle.png",
        attack: "img/enemies/animated/boss_magma_colossus_attack.png",
        hurt: "img/enemies/animated/boss_magma_colossus_hurt.png",
        idleSheet: "img/enemies/sheets/boss_boruta_idle_sheet.png",
        idleFrames: 4,
        attackSheet: "img/enemies/sheets/boss_boruta_attack_sheet.png",
        attackFrames: 3,
        specialSheet: "img/enemies/sheets/boss_boruta_special_sheet.png",
        specialFrames: 3,
        facesLeft: true,
        baseSpeed: 122,
        baseRange: 170,
        telegraphName: "JĘZOR BORUTY — Paruj [SPACJA] lub uciekaj na sąsiedni most!",
        color: "#84cc16",
        summons: "mud_leecher",
        isPlaceholderArt: false,
        targetIdleSheet: "img/enemies/sheets/boss_boruta_idle_sheet.png",
        targetAttackSheet: "img/enemies/sheets/boss_boruta_attack_sheet.png",
        targetSpecialSheet: "img/enemies/sheets/boss_boruta_special_sheet.png"
      }
    },
    {
      id: "eternal_frost_bastion",
      act: 2,
      order: 7,
      isBlueprint: false,
      name: "Bastion Wiecznego Szronu",
      subtitle: "Pęknięty Lodowiec, Koksowniki Ciepła & Pryzmaty",
      layoutTag: "❄️ 3 Płyty Lodowca + 4 Mosty Lodowe",
      mechanicTag: "🔥 Koksowniki vs Biały Szkwał + 💎 Pryzmaty",
      desc: "Twierdza rozcięta dwiema przepaściami lodowca z centralnym lustrem Czarnego Lodu. Rozpalaj Koksowniki przed Białym Szkwałem i rozszczepiaj pociski o Kryształowe Pryzmaty!",
      bg: "img/biomes/act2/frost_plateau_tile.png",
      targetBg: "img/biomes/act2/frost_plateau_tile.png",
      bgmFallback: null,
      tint: "rgba(56, 189, 248, 0.14)",
      palette: {
        abyssDeep: "#071326",
        abyssMid: "#0c2d57",
        abyssGlow: "#38bdf8",
        islandFill: "#162d47",
        islandRim: "#7dd3fc",
        bridgeFill: "#1e4b75",
        bridgeRail: "#bae6fd",
        accent: "#38bdf8",
        secondary: "#f59e0b"
      },
      mobs: ["frost_shadow_wolf", "crystal_sniper", "avalanche_yeti", "frost_sculptor", "ice_guard_jarl"],
      plannedMobs: ["frost_shadow_wolf", "crystal_sniper", "avalanche_yeti", "frost_sculptor", "ice_guard_jarl"],
      boss: {
        id: "MarzannaNorth",
        name: "Marzanna, Zamarznięta Pani Północy",
        idle: "img/enemies/animated/boss_shadow_gargoyle_idle.png",
        attack: "img/enemies/animated/boss_shadow_gargoyle_attack.png",
        hurt: "img/enemies/animated/boss_shadow_gargoyle_hurt.png",
        idleSheet: "img/enemies/sheets/boss_marzanna_idle_sheet.png",
        idleFrames: 4,
        attackSheet: "img/enemies/sheets/boss_marzanna_attack_sheet.png",
        attackFrames: 3,
        specialSheet: "img/enemies/sheets/boss_marzanna_special_sheet.png",
        specialFrames: 3,
        facesLeft: true,
        baseSpeed: 132,
        baseRange: 160,
        telegraphName: "ABSOLUTNE ZERO — Schowaj się w cieple Koksownika!",
        color: "#7dd3fc",
        summons: "frost_shadow_wolf",
        isPlaceholderArt: false,
        targetIdleSheet: "img/enemies/sheets/boss_marzanna_idle_sheet.png",
        targetAttackSheet: "img/enemies/sheets/boss_marzanna_attack_sheet.png",
        targetSpecialSheet: "img/enemies/sheets/boss_marzanna_special_sheet.png"
      }
    },
    {
      id: "golden_chancery_of_time",
      act: 2,
      order: 8,
      isBlueprint: false,
      name: "Złota Kancelaria Czasu",
      subtitle: "Wielka Tarcza Zegara, Mosty-Wskazówki & Dylatacja Czasu",
      layoutTag: "🕰️ Pierścień Zegara + 4 Mosty Godzinowe",
      mechanicTag: "⏳ Bańki Czasu & Odwracalne Klepsydry",
      desc: "Monumentalna tarcza zegarowa zawieszona nad chmurami. Walcz na centralnej wyspie i zewnętrznym pierścieniu rzymskich cyfr, wykorzystując Strefy Przyspieszenia, Zatrzymania i Klepsydry!",
      bg: "img/biomes/act2/chancery_marble_tile.png",
      targetBg: "img/biomes/act2/chancery_marble_tile.png",
      bgmFallback: null,
      tint: "rgba(251, 191, 36, 0.12)",
      palette: {
        abyssDeep: "#090c18",
        abyssMid: "#1e1b2e",
        abyssGlow: "#fbbf24",
        islandFill: "#1a1726",
        islandRim: "#f59e0b",
        bridgeFill: "#422c10",
        bridgeRail: "#fde047",
        accent: "#fbbf24",
        secondary: "#60a5fa"
      },
      mobs: ["clockwork_spider", "debt_scribe", "brass_cog_roller", "hourglass_warden", "eternity_auditor"],
      plannedMobs: ["clockwork_spider", "debt_scribe", "brass_cog_roller", "hourglass_warden", "eternity_auditor"],
      boss: {
        id: "ArchWatchmakerKronos",
        name: "Arcyzegarmistrz Kronos — Prezes Czasu",
        idle: "img/enemies/animated/boss_ignis_idle.png",
        attack: "img/enemies/animated/boss_ignis_attack.png",
        hurt: "img/enemies/animated/boss_ignis_hurt.png",
        idleSheet: "img/enemies/sheets/boss_kronos_idle_sheet.png",
        idleFrames: 4,
        attackSheet: "img/enemies/sheets/boss_kronos_attack_sheet.png",
        attackFrames: 3,
        specialSheet: "img/enemies/sheets/boss_kronos_special_sheet.png",
        specialFrames: 3,
        facesLeft: true,
        baseSpeed: 128,
        baseRange: 170,
        telegraphName: "CZAS STOP! — Uciekaj ze złotych linii ostrzy-wskazówek!",
        color: "#fbbf24",
        summons: "clockwork_spider",
        isPlaceholderArt: false,
        targetIdleSheet: "img/enemies/sheets/boss_kronos_idle_sheet.png",
        targetAttackSheet: "img/enemies/sheets/boss_kronos_attack_sheet.png",
        targetSpecialSheet: "img/enemies/sheets/boss_kronos_special_sheet.png"
      }
    }
  ]);

  const ACT2_BY_ID = Object.freeze(
    ACT2_BIOMES.reduce((acc, b) => { acc[b.id] = b; return acc; }, {})
  );

  // =========================================================================
  // 2. NIEPŁASKA TOPOLOGIA AREN (Wyspy, Mosty, Szczeliny Lodowca, Tarcza Zegara)
  // =========================================================================
  const CX = 1710;
  const CY = 930;

  const TOPOLOGIES = Object.freeze({
    // Biom 6: 5 okrągłych wysp nad bagnem + 8 szerokich drewnianych mostów (4 przekątne + 4 obwodowe)
    amber_plague_mire: Object.freeze({
      kind: "islands_bridges",
      ellipses: [
        { id: "center", x: CX, y: CY, rx: 350, ry: 265 },
        { id: "nw", x: 820, y: 540, rx: 305, ry: 220 },
        { id: "ne", x: 2600, y: 540, rx: 305, ry: 220 },
        { id: "sw", x: 820, y: 1320, rx: 305, ry: 220 },
        { id: "se", x: 2600, y: 1320, rx: 305, ry: 220 }
      ],
      rects: [],
      rings: [],
      bridges: [
        // 4 mosty promieniste do wyspy centralnej
        { id: "b_c_nw", x1: CX, y1: CY, x2: 820, y2: 540, halfW: 96 },
        { id: "b_c_ne", x1: CX, y1: CY, x2: 2600, y2: 540, halfW: 96 },
        { id: "b_c_sw", x1: CX, y1: CY, x2: 820, y2: 1320, halfW: 96 },
        { id: "b_c_se", x1: CX, y1: CY, x2: 2600, y2: 1320, halfW: 96 },
        // 4 mosty obwodowe (zero ślepych zaułków!)
        { id: "b_n", x1: 820, y1: 540, x2: 2600, y2: 540, halfW: 86 },
        { id: "b_s", x1: 820, y1: 1320, x2: 2600, y2: 1320, halfW: 86 },
        { id: "b_w", x1: 820, y1: 540, x2: 820, y2: 1320, halfW: 88 },
        { id: "b_e", x1: 2600, y1: 540, x2: 2600, y2: 1320, halfW: 88 }
      ]
    }),

    // Biom 7: 3 płyty lodowca rozdzielone 2 przepaściami + 4 lodowe mosty + centralne Lustro Czarnego Lodu
    eternal_frost_bastion: Object.freeze({
      kind: "glacier_chasms",
      ellipses: [],
      rects: [
        { id: "west_plateau", x1: 320, y1: 290, x2: 1090, y2: 1570 },
        { id: "center_lake", x1: 1235, y1: 290, x2: 2185, y2: 1570 },
        { id: "east_plateau", x1: 2330, y1: 290, x2: 3100, y2: 1570 }
      ],
      rings: [],
      bridges: [
        { id: "ice_nw", x1: 1055, y1: 590, x2: 1270, y2: 590, halfW: 108 },
        { id: "ice_sw", x1: 1055, y1: 1270, x2: 1270, y2: 1270, halfW: 108 },
        { id: "ice_ne", x1: 2150, y1: 590, x2: 2365, y2: 590, halfW: 108 },
        { id: "ice_se", x1: 2150, y1: 1270, x2: 2365, y2: 1270, halfW: 108 }
      ],
      blackIceMirror: { x: CX, y: CY, rx: 310, ry: 225 }
    }),

    // Biom 8: Tarcza Zegara — wyspa centralna + pierścień zewnętrzny + 4 mosiężne mosty (12/3/6/9)
    golden_chancery_of_time: Object.freeze({
      kind: "clockface_ring",
      ellipses: [
        { id: "clock_hub", x: CX, y: CY, rx: 365, ry: 255 }
      ],
      rects: [],
      rings: [
        { id: "clock_outer_ring", x: CX, y: CY, innerRx: 645, innerRy: 405, outerRx: 1320, outerRy: 645 }
      ],
      bridges: [
        { id: "spoke_12", x1: CX, y1: CY - 230, x2: CX, y2: CY - 455, halfW: 112 },
        { id: "spoke_6", x1: CX, y1: CY + 230, x2: CX, y2: CY + 455, halfW: 112 },
        { id: "spoke_9", x1: CX - 335, y1: CY, x2: CX - 695, y2: CY, halfW: 112 },
        { id: "spoke_3", x1: CX + 335, y1: CY, x2: CX + 695, y2: CY, halfW: 112 }
      ]
    })
  });

  function getBiomeById(id) {
    return (id && ACT2_BY_ID[id]) || null;
  }

  function isAct2Biome(biomeOrId) {
    const id = typeof biomeOrId === "string" ? biomeOrId : (biomeOrId && biomeOrId.id);
    return Boolean(id && ACT2_BY_ID[id]);
  }

  function getTopology(biomeId) {
    return (biomeId && TOPOLOGIES[biomeId]) || null;
  }

  // --- Geometry helpers for smooth non-flat collision ---
  function _inEllipse(x, y, el, pad) {
    const rx = Math.max(20, el.rx - pad);
    const ry = Math.max(20, el.ry - pad);
    const nx = (x - el.x) / rx;
    const ny = (y - el.y) / ry;
    return (nx * nx + ny * ny) <= 1.0;
  }

  function _projectEllipse(x, y, el, pad) {
    const rx = Math.max(20, el.rx - pad);
    const ry = Math.max(20, el.ry - pad);
    const dx = x - el.x;
    const dy = y - el.y;
    const norm = Math.hypot(dx / rx, dy / ry);
    if (norm <= 1.0) return { x, y, d: 0 };
    const px = el.x + (dx / norm);
    const py = el.y + (dy / norm);
    return { x: px, y: py, d: Math.hypot(x - px, y - py) };
  }

  function _inRect(x, y, r, pad) {
    return x >= r.x1 + pad && x <= r.x2 - pad && y >= r.y1 + pad && y <= r.y2 - pad;
  }

  function _projectRect(x, y, r, pad) {
    const px = clamp(x, r.x1 + pad, r.x2 - pad);
    const py = clamp(y, r.y1 + pad, r.y2 - pad);
    return { x: px, y: py, d: Math.hypot(x - px, y - py) };
  }

  function _inRing(x, y, rg, pad) {
    const inRx = rg.innerRx + pad;
    const inRy = rg.innerRy + pad;
    const outRx = Math.max(inRx + 20, rg.outerRx - pad);
    const outRy = Math.max(inRy + 20, rg.outerRy - pad);
    const dx = x - rg.x;
    const dy = y - rg.y;
    const nIn = (dx * dx) / (inRx * inRx) + (dy * dy) / (inRy * inRy);
    const nOut = (dx * dx) / (outRx * outRx) + (dy * dy) / (outRy * outRy);
    return nIn >= 1.0 && nOut <= 1.0;
  }

  function _projectRing(x, y, rg, pad) {
    const inRx = rg.innerRx + pad;
    const inRy = rg.innerRy + pad;
    const outRx = Math.max(inRx + 20, rg.outerRx - pad);
    const outRy = Math.max(inRy + 20, rg.outerRy - pad);
    const dx = x - rg.x;
    const dy = y - rg.y;
    const nIn = Math.hypot(dx / inRx, dy / inRy);
    const nOut = Math.hypot(dx / outRx, dy / outRy);
    if (nIn >= 1.0 && nOut <= 1.0) return { x, y, d: 0 };
    if (nIn < 1.0) {
      const safe = Math.max(0.0001, nIn);
      const px = rg.x + dx / safe;
      const py = rg.y + dy / safe;
      return { x: px, y: py, d: Math.hypot(x - px, y - py) };
    }
    const px = rg.x + dx / nOut;
    const py = rg.y + dy / nOut;
    return { x: px, y: py, d: Math.hypot(x - px, y - py) };
  }

  function _projectBridge(x, y, br, pad) {
    const vx = br.x2 - br.x1;
    const vy = br.y2 - br.y1;
    const lenSq = Math.max(1, vx * vx + vy * vy);
    const t = clamp(((x - br.x1) * vx + (y - br.y1) * vy) / lenSq, 0, 1);
    const cx = br.x1 + vx * t;
    const cy = br.y1 + vy * t;
    const hw = Math.max(16, br.halfW - pad);
    const dCenter = Math.hypot(x - cx, y - cy);
    if (dCenter <= hw) return { x, y, d: 0, onBridge: true };
    const ratio = hw / dCenter;
    const px = cx + (x - cx) * ratio;
    const py = cy + (y - cy) * ratio;
    return { x: px, y: py, d: dCenter - hw, onBridge: false };
  }

  function isPointWalkable(biomeId, x, y, pad = 14) {
    const topo = getTopology(biomeId);
    if (!topo) return true;
    for (const el of topo.ellipses) if (_inEllipse(x, y, el, pad)) return true;
    for (const r of topo.rects) if (_inRect(x, y, r, pad)) return true;
    for (const rg of topo.rings) if (_inRing(x, y, rg, pad)) return true;
    for (const br of topo.bridges) {
      if (_projectBridge(x, y, br, pad).d === 0) return true;
    }
    return false;
  }

  function isPointOnBridge(biomeId, x, y) {
    const topo = getTopology(biomeId);
    if (!topo) return false;
    for (const br of topo.bridges) {
      if (_projectBridge(x, y, br, 8).d === 0) return true;
    }
    return false;
  }

  function constrainToWalkable(biomeId, x, y, pad = 16) {
    const topo = getTopology(biomeId);
    if (!topo) return { x, y, clamped: false };
    const cx = clamp(x, ARENA_BOX.minX + pad, ARENA_BOX.maxX - pad);
    const cy = clamp(y, ARENA_BOX.minY + pad, ARENA_BOX.maxY - pad);
    if (isPointWalkable(biomeId, cx, cy, pad)) return { x: cx, y: cy, clamped: false };

    let best = null;
    const consider = (cand) => {
      if (!best || cand.d < best.d) best = cand;
    };
    for (const el of topo.ellipses) consider(_projectEllipse(cx, cy, el, pad));
    for (const r of topo.rects) consider(_projectRect(cx, cy, r, pad));
    for (const rg of topo.rings) consider(_projectRing(cx, cy, rg, pad));
    for (const br of topo.bridges) consider(_projectBridge(cx, cy, br, pad));

    if (!best) return { x: CX, y: CY, clamped: true };
    return {
      x: clamp(best.x, ARENA_BOX.minX + pad, ARENA_BOX.maxX - pad),
      y: clamp(best.y, ARENA_BOX.minY + pad, ARENA_BOX.maxY - pad),
      clamped: true
    };
  }

  function snapSpawnPoint(biomeId, x, y, pad = 34) {
    return constrainToWalkable(biomeId, x, y, pad);
  }

  // --- Bridge-aware navigation graph (0 stuck enemies/bosses across abyss & chasms, <0.01ms!) ---
  const NAV_GRAPHS = (() => {
    // Biom 6: 5 wysp (każda krawędź jest prostym chodzalnym mostem!)
    const mireNodes = [
      { x: CX, y: CY },        // 0: center
      { x: 820, y: 540 },      // 1: nw
      { x: 2600, y: 540 },     // 2: ne
      { x: 820, y: 1320 },     // 3: sw
      { x: 2600, y: 1320 }     // 4: se
    ];
    const mireAdj = [
      [1, 2, 3, 4],
      [0, 2, 3],
      [0, 1, 4],
      [0, 1, 4],
      [0, 2, 3]
    ];

    // Biom 7: 8 wlotów mostów na 3 płytach lodowca
    const frostNodes = [
      { x: 1005, y: 590 },     // 0: west NW bridge mouth
      { x: 1320, y: 590 },     // 1: center NW bridge mouth
      { x: 1005, y: 1270 },    // 2: west SW bridge mouth
      { x: 1320, y: 1270 },    // 3: center SW bridge mouth
      { x: 2100, y: 590 },     // 4: center NE bridge mouth
      { x: 2415, y: 590 },     // 5: east NE bridge mouth
      { x: 2100, y: 1270 },    // 6: center SE bridge mouth
      { x: 2415, y: 1270 }     // 7: east SE bridge mouth
    ];
    const frostAdj = [
      [1, 2],
      [0, 3, 4, 6],
      [0, 3],
      [1, 2, 4, 6],
      [1, 3, 5, 6],
      [4, 7],
      [1, 3, 4, 7],
      [5, 6]
    ];

    // Biom 8: Centralny Hub (0) + 12 punktów godzinowych na zewnętrznym pierścieniu (1..12)
    const chanceryNodes = [{ x: CX, y: CY }];
    const chanceryAdj = [[1, 4, 7, 10]]; // 12, 3, 6, 9 o'clock spokes
    const ringRx = 980;
    const ringRy = 525;
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 12;
      chanceryNodes.push({ x: Math.round(CX + Math.cos(a) * ringRx), y: Math.round(CY + Math.sin(a) * ringRy) });
      const prev = 1 + ((i + 11) % 12);
      const next = 1 + ((i + 1) % 12);
      const edges = [prev, next];
      if (i % 3 === 0) edges.push(0); // mosty na 12, 3, 6, 9
      chanceryAdj.push(edges);
    }

    return Object.freeze({
      amber_plague_mire: { nodes: mireNodes, adj: mireAdj },
      eternal_frost_bastion: { nodes: frostNodes, adj: frostAdj },
      golden_chancery_of_time: { nodes: chanceryNodes, adj: chanceryAdj }
    });
  })();

  function _isSegmentWalkable(biomeId, x1, y1, x2, y2, pad = 10) {
    const steps = 7;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (!isPointWalkable(biomeId, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, pad)) return false;
    }
    return true;
  }

  function getNavigationTarget(biomeId, fromX, fromY, toX, toY) {
    const graph = biomeId && NAV_GRAPHS[biomeId];
    if (!graph) return { x: toX, y: toY, viaBridge: false };
    // Fast path: linia prosta w całości na chodzalnym gruncie
    if (_isSegmentWalkable(biomeId, fromX, fromY, toX, toY, 8)) {
      return { x: toX, y: toY, viaBridge: false };
    }
    const nodes = graph.nodes;
    const adj = graph.adj;
    const n = nodes.length;
    const bestDist = new Array(n).fill(Infinity);
    const firstHop = new Array(n).fill(-1);
    const visited = new Array(n).fill(false);

    // Połącz punkt startowy z osiągalnymi węzłami (lub najbliższym, jeśli na samej krawędzi)
    let anyStart = false;
    let nearestStartIdx = 0;
    let nearestStartD = Infinity;
    for (let i = 0; i < n; i++) {
      const d = dist(fromX, fromY, nodes[i].x, nodes[i].y);
      if (d < nearestStartD) { nearestStartD = d; nearestStartIdx = i; }
      if (_isSegmentWalkable(biomeId, fromX, fromY, nodes[i].x, nodes[i].y, 6)) {
        bestDist[i] = d;
        firstHop[i] = i;
        anyStart = true;
      }
    }
    if (!anyStart) {
      bestDist[nearestStartIdx] = nearestStartD;
      firstHop[nearestStartIdx] = nearestStartIdx;
    }

    // Mini-Dijkstra na 5..13 węzłach
    for (let iter = 0; iter < n; iter++) {
      let u = -1;
      let uDist = Infinity;
      for (let i = 0; i < n; i++) {
        if (!visited[i] && bestDist[i] < uDist) { u = i; uDist = bestDist[i]; }
      }
      if (u === -1) break;
      visited[u] = true;
      const neighbors = adj[u];
      for (let k = 0; k < neighbors.length; k++) {
        const v = neighbors[k];
        if (visited[v]) continue;
        const cand = uDist + dist(nodes[u].x, nodes[u].y, nodes[v].x, nodes[v].y);
        if (cand < bestDist[v]) {
          bestDist[v] = cand;
          firstHop[v] = firstHop[u];
        }
      }
    }

    // Wybierz najkrótszą ścieżkę kończącą się w węźle z linią wzroku do celu
    let bestTotal = Infinity;
    let chosenHop = -1;
    let fallbackGoal = 0;
    let fallbackGoalD = Infinity;
    for (let i = 0; i < n; i++) {
      const dg = dist(nodes[i].x, nodes[i].y, toX, toY);
      if (dg < fallbackGoalD) { fallbackGoalD = dg; fallbackGoal = i; }
      if (firstHop[i] !== -1 && _isSegmentWalkable(biomeId, nodes[i].x, nodes[i].y, toX, toY, 6)) {
        const tot = bestDist[i] + dg;
        if (tot < bestTotal) {
          bestTotal = tot;
          chosenHop = firstHop[i];
        }
      }
    }
    if (chosenHop === -1) chosenHop = firstHop[fallbackGoal] !== -1 ? firstHop[fallbackGoal] : nearestStartIdx;
    const wp = nodes[chosenHop];
    if (!wp) return { x: toX, y: toY, viaBridge: false };
    // Jeśli dotarliśmy blisko pierwszego węzła, skieruj na kolejny po drodze (gładkie przejście bez szarpania)
    if (dist(fromX, fromY, wp.x, wp.y) < 58) {
      let bestNext = null;
      let bestNextScore = Infinity;
      for (const nb of adj[chosenHop]) {
        const score = dist(nodes[nb].x, nodes[nb].y, toX, toY);
        if (score < bestNextScore) { bestNextScore = score; bestNext = nodes[nb]; }
      }
      if (bestNext && _isSegmentWalkable(biomeId, fromX, fromY, bestNext.x, bestNext.y, 6)) {
        return { x: bestNext.x, y: bestNext.y, viaBridge: true };
      }
    }
    return { x: wp.x, y: wp.y, viaBridge: true };
  }

  // =========================================================================
  // 3. STAN I MECHANIKI ŚRODOWISKOWE BIOMÓW AKTU II
  // =========================================================================
  function initBiomeState(engine) {
    if (!engine) return null;
    const biome = typeof engine.getBiome === "function" ? engine.getBiome() : null;
    const bid = biome && biome.id;
    if (!isAct2Biome(bid)) {
      engine.act2State = null;
      return null;
    }

    if (bid === "amber_plague_mire") {
      engine.act2State = {
        biomeId: bid,
        bulbs: [
          { id: 1, x: 820, y: 540, active: true, respawnTimer: 0, radius: 34 },
          { id: 2, x: 2600, y: 540, active: true, respawnTimer: 0, radius: 34 },
          { id: 3, x: 820, y: 1320, active: true, respawnTimer: 0, radius: 34 },
          { id: 4, x: 2600, y: 1320, active: true, respawnTimer: 0, radius: 34 }
        ],
        onBridgeBuff: false
      };
    } else if (bid === "eternal_frost_bastion") {
      engine.act2State = {
        biomeId: bid,
        braziers: [
          { id: 1, x: 1295, y: 590, litTimer: 16, radius: 240 },
          { id: 2, x: 1295, y: 1270, litTimer: 0, radius: 240 },
          { id: 3, x: 2125, y: 590, litTimer: 0, radius: 240 },
          { id: 4, x: 2125, y: 1270, litTimer: 16, radius: 240 }
        ],
        prisms: [
          { id: 1, x: 1515, y: 765, radius: 30, cd: 0 },
          { id: 2, x: 1905, y: 765, radius: 30, cd: 0 },
          { id: 3, x: 1515, y: 1095, radius: 30, cd: 0 },
          { id: 4, x: 1905, y: 1095, radius: 30, cd: 0 }
        ],
        squallCooldown: 16,
        squallActiveTimer: 0,
        chillStacks: 0,
        chillTick: 0,
        inWarmth: false,
        onBlackIce: false
      };
    } else if (bid === "golden_chancery_of_time") {
      engine.act2State = {
        biomeId: bid,
        handAngle: -Math.PI / 2,
        gongTimer: 7.5,
        zones: [], // { kind: "haste"|"stop", x, y, radius, life, maxLife }
        hourglasses: [
          { id: 1, x: CX - 515, y: CY, cd: 0, radius: 36 },
          { id: 2, x: CX + 515, y: CY, cd: 0, radius: 36 }
        ],
        inHasteZone: false,
        inStopZone: false
      };
    }
    return engine.act2State;
  }

  function _triggerSporeBulb(engine, bulb, st) {
    if (!bulb || !bulb.active) return;
    bulb.active = false;
    bulb.respawnTimer = 18.0;
    const rad = 190;
    const dmg = Math.max(10, Math.round(Math.max(st.attackDmg || 12, st.spellPower || 12) * 1.1));
    engine.particles.push({ kind: "vfx_sheet", vfxKey: "dagger_toxic_plague_sheet", x: bulb.x, y: bulb.y - 14, size: rad * 1.4, life: 0.45, maxLife: 0.45 });
    engine.spawnBurst(bulb.x, bulb.y - 16, "#84cc16", 16);
    engine.playSound?.("mire_bulb_pop");
    engine.addFloatingText(bulb.x, bulb.y - 68, "🍄 BURSZTYNOWA ZARAZA!", "#a3e635", 17, 1.0);
    engine.poisonClouds.push({
      x: bulb.x,
      y: bulb.y,
      element: "poison",
      radius: rad,
      dps: Math.max(8, Math.round(dmg * 0.42)),
      life: 4.0,
      maxLife: 4.0,
      tick: 0
    });
    for (const e of [...(engine.enemies || [])]) {
      if (!e || e.hp <= 0) continue;
      if (dist(bulb.x, bulb.y, e.x, e.y) <= rad) {
        engine.damageEnemy(e, dmg, { element: "poison", applyPoison: true, applySunder: 2, source: "spore_bulb" }, st);
      }
    }
  }

  function _flipHourglass(engine, hg, st) {
    if (!hg || hg.cd > 0) return;
    hg.cd = 16.0;
    const rad = 250;
    engine.particles.push({ kind: "ring", x: hg.x, y: hg.y - 16, radius: 22, maxRadius: rad, color: "#fbbf24", life: 0.52, maxLife: 0.52 });
    engine.spawnBurst(hg.x, hg.y - 18, "#fde047", 18);
    engine.addFloatingText(hg.x, hg.y - 74, "⏳ ODWRÓCENIE KLEPSYDRY (-25% CD)!", "#fde047", 17, 1.15);
    if (typeof engine.playSound === "function") engine.playSound("clock_gong");
    // Skróć cooldowny zaklęć i Tarczy [SPACJA] o 25%!
    for (const slot of (engine.spellSlots || [])) {
      if (slot && slot.cd > 0) slot.cd = Math.max(0, slot.cd * 0.75);
    }
    if (engine.hero && engine.hero.guardCd > 0) {
      engine.hero.guardCd = Math.max(0, engine.hero.guardCd * 0.75);
    }
    // Fala spowolnienia na wrogów w 250px!
    for (const e of (engine.enemies || [])) {
      if (!e || e.hp <= 0) continue;
      if (dist(hg.x, hg.y, e.x, e.y) <= rad) {
        e.chillTimer = Math.max(e.chillTimer || 0, 3.2);
      }
    }
  }

  function _igniteBrazier(engine, br) {
    if (!br || br.litTimer >= 14) return;
    const wasUnlit = br.litTimer <= 0;
    br.litTimer = 18.0;
    br.lit = true;
    if (wasUnlit) {
      engine.spawnBurst(br.x, br.y - 24, "#f59e0b", 12);
      engine.addFloatingText(br.x, br.y - 68, "🔥 ROZPALONO KOKSOWNIK!", "#fbbf24", 16, 0.95);
    }
  }

  function update(engine, dt, st) {
    const s = engine && engine.act2State;
    if (!s || !engine.hero) return;
    const h = engine.hero;

    if (s.biomeId === "amber_plague_mire") {
      s.onBridgeBuff = isPointOnBridge(s.biomeId, h.x, h.y);
      // v0.9.8 Przypływ Bagienny (co 20s na 5s — lekkie Grzęźnięcie -18% ruchu na brzegach wysp, [SPACJA] oczyszcza na 2.5s!)
      if (typeof s.tideTimer !== "number") { s.tideTimer = 16.0; s.tideActive = 0; }
      if (s.tideActive > 0) {
        s.tideActive = Math.max(0, s.tideActive - dt);
      } else {
        s.tideTimer -= dt;
        if (s.tideTimer <= 0) {
          s.tideTimer = 20.0;
          s.tideActive = 5.0;
          engine.addFloatingText(h.x, h.y - 115, "🌊 PRZYPŁYW BAGIENNY! [SPACJA] oczyszcza grzęźnięcie!", "#84cc16", 17, 1.5);
        }
      }
      const onRim = !s.onBridgeBuff && TOPOLOGIES.amber_plague_mire.ellipses.some((el) => {
        const nx = (h.x - el.x) / el.rx;
        const ny = (h.y - el.y) / el.ry;
        const r2 = nx * nx + ny * ny;
        return r2 >= 0.56 && r2 <= 1.05;
      });
      const Act2C = root?.Game?.Act2Content || null;
      const slowImmune = Act2C?.getHeroAct2UniqueFlags?.(engine)?.skates || (h.mireTideImmuneTimer || 0) > 0;
      s.inMudTide = s.tideActive > 0 && onRim && !slowImmune;
      for (const b of s.bulbs) {
        if (!b.active) {
          b.respawnTimer = Math.max(0, b.respawnTimer - dt);
          if (b.respawnTimer <= 0) b.active = true;
        }
      }
    } else if (s.biomeId === "eternal_frost_bastion") {
      const mirror = TOPOLOGIES.eternal_frost_bastion.blackIceMirror;
      s.onBlackIce = _inEllipse(h.x, h.y, mirror, 0);
      // v0.9.8 Bezwładność ślizgu na Czarnym Lodzie
      if (s.onBlackIce) {
        h.blackIceSlideX = (h.blackIceSlideX || 0) * Math.max(0, 1 - dt * 2.8) + (h.vx || 0) * dt * 0.42;
        h.blackIceSlideY = (h.blackIceSlideY || 0) * Math.max(0, 1 - dt * 2.8) + (h.vy || 0) * dt * 0.42;
      } else {
        h.blackIceSlideX = 0;
        h.blackIceSlideY = 0;
      }
      s.inWarmth = false;
      for (const br of s.braziers) {
        if (br.litTimer > 0) br.litTimer = Math.max(0, br.litTimer - dt);
        br.lit = br.litTimer > 0;
        if (dist(h.x, h.y, br.x, br.y) <= 78 && br.litTimer < 14) {
          _igniteBrazier(engine, br);
        }
        if (br.litTimer > 0 && dist(h.x, h.y, br.x, br.y) <= br.radius) {
          s.inWarmth = true;
        }
      }
      for (const pr of s.prisms) {
        if (pr.cd > 0) pr.cd = Math.max(0, pr.cd - dt);
      }
      if (s.squallActiveTimer > 0) {
        s.squallActiveTimer = Math.max(0, s.squallActiveTimer - dt);
        if (s.inWarmth) {
          s.chillStacks = 0;
          s.chillTick = 0;
        } else {
          s.chillTick += dt;
          if (s.chillTick >= 1.8) {
            s.chillTick = 0;
            s.chillStacks = Math.min(3, s.chillStacks + 1);
          }
        }
      } else {
        s.chillStacks = 0;
        s.squallCooldown -= dt;
        if (s.squallCooldown <= 0) {
          s.squallCooldown = 22.0;
          s.squallActiveTimer = 6.0;
          engine.addFloatingText(h.x, h.y - 115, "❄️ BIAŁY SZKWAŁ! Szukaj Koksownika!", "#bae6fd", 18, 1.4);
        }
      }
    } else if (s.biomeId === "golden_chancery_of_time") {
      s.handAngle = (s.handAngle + dt * ((Math.PI * 2) / 12)) % (Math.PI * 2);
      for (const hg of s.hourglasses) {
        if (hg.cd > 0) hg.cd = Math.max(0, hg.cd - dt);
        if (hg.cd <= 0 && dist(h.x, h.y, hg.x, hg.y) <= 72) {
          _flipHourglass(engine, hg, st);
        }
      }
      s.gongTimer -= dt;
      if (s.gongTimer <= 0) {
        s.gongTimer = 12.0;
        const a = s.handAngle;
        const rx = 510;
        const ry = 320;
        const p1 = constrainToWalkable(s.biomeId, CX + Math.cos(a) * rx, CY + Math.sin(a) * ry, 40);
        const p2 = constrainToWalkable(s.biomeId, CX - Math.cos(a) * rx, CY - Math.sin(a) * ry, 40);
        s.zones = [
          { kind: "haste", x: p1.x, y: p1.y, radius: 195, life: 5.5, maxLife: 5.5 },
          { kind: "stop", x: p2.x, y: p2.y, radius: 195, life: 5.5, maxLife: 5.5 }
        ];
        engine.playSound?.("clock_gong");
        engine.addFloatingText(h.x, h.y - 115, "🕰️ GONG GODZINY — Dylatacja Czasu!", "#fde047", 18, 1.25);
      }
      s.inHasteZone = false;
      s.inStopZone = false;
      for (let i = s.zones.length - 1; i >= 0; i--) {
        const z = s.zones[i];
        z.life -= dt;
        if (z.life <= 0) { s.zones.splice(i, 1); continue; }
        if (dist(h.x, h.y, z.x, z.y) <= z.radius) {
          if (z.kind === "haste") s.inHasteZone = true;
          else s.inStopZone = true;
        }
        // Obsydianowa strefa zatrzymania spowalnia wrogów; Złota strefa przyspiesza też wrogów (ryzyko vs nagroda)!
        for (const e of (engine.enemies || [])) {
          if (!e || e.hp <= 0) continue;
          if (dist(e.x, e.y, z.x, z.y) <= z.radius) {
            if (z.kind === "stop") e.chillTimer = Math.max(e.chillTimer || 0, 0.35);
            else e.hasteTimer = Math.max(e.hasteTimer || 0, 0.35);
          }
        }
      }
    }
  }

  function getHeroBiomeModifiers(engine) {
    const s = engine && engine.act2State;
    const out = { moveSpeedMul: 1, apsMul: 1, critAdd: 0, manaRegenMul: 1, cdrBonus: 0 };
    if (!s) return out;
    if (s.biomeId === "amber_plague_mire") {
      if (s.onBridgeBuff) out.moveSpeedMul *= 1.12;
      if (s.inMudTide) out.moveSpeedMul *= 0.82;
    } else if (s.biomeId === "eternal_frost_bastion") {
      if (s.onBlackIce) out.moveSpeedMul *= 1.18;
      if (s.inWarmth) {
        out.critAdd += 0.12;
        out.manaRegenMul *= 1.15;
      } else if (s.chillStacks > 0) {
        out.apsMul *= (1 - s.chillStacks * 0.05);
      }
    } else if (s.biomeId === "golden_chancery_of_time") {
      if (s.inHasteZone) {
        out.moveSpeedMul *= 1.28;
        out.apsMul *= 1.25;
        out.cdrBonus += 0.30;
      }
    }
    return out;
  }

  // Obsługa pocisków w Akt II: Pryzmaty (rozszczepienie ±32°) + Strefa Zatrzymania (spowolnienie pocisków wrogów) + Bulwy
  function onProjectileTick(engine, p, dt, st) {
    const s = engine && engine.act2State;
    if (!s || !p) return 1.0;
    const isEnemyProj = p.from === "enemy" || Boolean(p.fromEnemy);

    // 1. Topielisko Zarazy: pociski gracza detonują Bulwy Zarodnikowe
    if (s.biomeId === "amber_plague_mire" && !isEnemyProj) {
      for (const b of s.bulbs) {
        if (b.active && dist(p.x, p.y, b.x, b.y) <= (b.radius || 34) + (p.radius || 10)) {
          _triggerSporeBulb(engine, b, st);
          break;
        }
      }
    }

    // 2. Bastion Wiecznego Szronu: pociski gracza rozpalają Koksowniki + Pryzmaty rozszczepiają pociski gracza ORAZ wrogie włócznie (±32°)!
    if (s.biomeId === "eternal_frost_bastion") {
      if (!isEnemyProj) {
        for (const br of s.braziers) {
          if (br.litTimer < 14 && dist(p.x, p.y, br.x, br.y) <= 44 + (p.radius || 10)) {
            _igniteBrazier(engine, br);
          }
        }
      }
      if (!p._prismSplit && (!isEnemyProj || p.isFrostSpear || p.sourceEnemy?.archKey === "crystal_sniper")) {
        for (const pr of s.prisms) {
          if (pr.cd <= 0 && dist(p.x, p.y, pr.x, pr.y) <= (pr.radius || 30) + (p.radius || 10)) {
            pr.cd = 0.35;
            p._prismSplit = true;
            const baseAng = Math.atan2(p.vy || 0, p.vx || 1);
            const spd = Math.max(360, Math.hypot(p.vx || 0, p.vy || 0));
            const splitDmg = Math.max(4, Math.round((p.dmg || 12) * (isEnemyProj ? 0.85 : 1.15)));
            for (const off of [-0.56, 0.56]) {
              const ang = baseAng + off;
              if ((engine.projectiles || []).length < 240) {
                engine.projectiles.push({
                  ...p,
                  x: pr.x + Math.cos(ang) * 28,
                  y: pr.y + Math.sin(ang) * 28,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  dmg: splitDmg,
                  color: "#7dd3fc",
                  life: Math.min(1.6, p.life || 1.4),
                  _prismSplit: true,
                  hitIds: new Set()
                });
              }
            }
            engine.playSound?.("frost_prism_shatter");
            engine.particles?.push({ kind: "vfx_sheet", vfxKey: "fork_starburst_sheet", x: pr.x, y: pr.y - 14, size: 112, life: 0.30, maxLife: 0.30 });
            if (!isEnemyProj) engine.addFloatingText(pr.x, pr.y - 54, "💎 ROZSZCZEPIENIE!", "#bae6fd", 14, 0.75);
            break;
          }
        }
      }
    }

    // 3. Złota Kancelaria Czasu: Strefa Zatrzymania spowalnia wrogie pociski o 55% + pociski gracza odwracają Klepsydry
    if (s.biomeId === "golden_chancery_of_time") {
      if (isEnemyProj) {
        for (const z of s.zones) {
          if (z.kind === "stop" && dist(p.x, p.y, z.x, z.y) <= z.radius) {
            return 0.45;
          }
        }
      } else {
        for (const hg of s.hourglasses) {
          if (hg.cd <= 0 && dist(p.x, p.y, hg.x, hg.y) <= (hg.radius || 36) + (p.radius || 10)) {
            _flipHourglass(engine, hg, st);
          }
        }
      }
    }
    return 1.0;
  }

  function onHeroAttackArea(engine, cx, cy, rad, st) {
    const s = engine && engine.act2State;
    if (!s) return;
    if (s.biomeId === "amber_plague_mire") {
      for (const b of s.bulbs) {
        if (b.active && dist(cx, cy, b.x, b.y) <= rad + b.radius) {
          _triggerSporeBulb(engine, b, st);
        }
      }
    } else if (s.biomeId === "eternal_frost_bastion") {
      for (const br of s.braziers) {
        if (br.litTimer < 14 && dist(cx, cy, br.x, br.y) <= rad + 48) {
          _igniteBrazier(engine, br);
        }
      }
    } else if (s.biomeId === "golden_chancery_of_time") {
      for (const hg of s.hourglasses) {
        if (hg.cd <= 0 && dist(cx, cy, hg.x, hg.y) <= rad + hg.radius) {
          _flipHourglass(engine, hg, st);
        }
      }
    }
  }

  function onBeamSegment(engine, x1, y1, x2, y2, halfW, st) {
    const s = engine && engine.act2State;
    if (!s) return;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    const hitCheck = (px, py, r) => {
      const rx = px - x1, ry = py - y1;
      const proj = rx * ux + ry * uy;
      if (proj < -15 || proj > len + 15) return false;
      return Math.abs(-rx * uy + ry * ux) <= halfW + r;
    };
    if (s.biomeId === "amber_plague_mire") {
      for (const b of s.bulbs) if (b.active && hitCheck(b.x, b.y, b.radius)) _triggerSporeBulb(engine, b, st);
    } else if (s.biomeId === "eternal_frost_bastion") {
      for (const br of s.braziers) if (br.litTimer < 14 && hitCheck(br.x, br.y, 44)) _igniteBrazier(engine, br);
    } else if (s.biomeId === "golden_chancery_of_time") {
      for (const hg of s.hourglasses) if (hg.cd <= 0 && hitCheck(hg.x, hg.y, hg.radius)) _flipHourglass(engine, hg, st);
    }
  }

  // =========================================================================
  // 3B. DEDYKOWANE WZORCE ATAKÓW SPECJALNYCH 3 BOSSÓW AKTU II (delegacja do HordeAct2Bosses)
  // =========================================================================
  function spawnAct2BossSignature(engine, boss, pattern, p2) {
    if (!engine || !boss || !boss.bossData) return false;
    const id = boss.bossData.id;
    if (id !== "PrinceBoruta" && id !== "MarzannaNorth" && id !== "ArchWatchmakerKronos") return false;
    const Act2Bosses = (root && root.Game && root.Game.Act2Bosses)
      || (typeof require === "function" ? (() => { try { return require("./horde_act2_bosses.js"); } catch (_) { return null; } })() : null);
    if (Act2Bosses && typeof Act2Bosses.executeSignature === "function") {
      if (Act2Bosses.executeSignature(engine, boss, pattern)) return true;
    }
    const hero = engine.hero;
    if (!hero) return false;
    const sx = boss.x;
    const sy = boss.y - 68;
    const groundAng = Math.atan2(hero.y - boss.y, hero.x - boss.x);
    const rng = typeof engine.rng === "function" ? engine.rng : Math.random;

    if (id === "PrinceBoruta") {
      if (pattern === 0) {
        // P0: Jęzor Boruty (szeroka toksyczna linia — w Fazie 2 podwójny wachlarz z luką w środku!)
        const angles = p2 ? [groundAng - 0.24, groundAng + 0.24] : [groundAng];
        for (let k = 0; k < angles.length; k++) {
          engine.hazardZones.push({
            x: boss.x, y: boss.y,
            shape: "lane",
            angle: angles[k],
            length: 470,
            halfWidth: 38,
            charge: 0, duration: 0.88,
            dmg: Math.round(boss.dmg * 1.75),
            statusOnHit: "poison",
            vfxOnBoom: "acid_geyser",
            playBoom: true,
            sourceEnemy: boss,
            hideLabel: k > 0,
            label: "🐸 JĘZOR BORUTY!",
            color: "#84cc16"
          });
        }
        engine.addFloatingText(boss.x, boss.y - 185, "🐸 JĘZOR BORUTY!", "#a3e635", 22, 1.4);
      } else if (pattern === 1) {
        // P1: Skok-Zmiażdżenie + rozprysk błota/plazmy (bezpieczny na chodzalnej wyspie!)
        const jumpSafe = constrainToWalkable("amber_plague_mire", hero.x + (hero.vx || 0) * 0.35, hero.y + (hero.vy || 0) * 0.35, 48);
        engine.hazardZones.push({
          x: jumpSafe.x, y: jumpSafe.y,
          shape: "circle",
          radius: 145, charge: 0, duration: 1.05,
          dmg: Math.round(boss.dmg * 1.85),
          statusOnHit: "poison",
          vfxOnBoom: "acid_geyser",
          playBoom: true,
          sourceEnemy: boss,
          label: "🐸 SKOK-ZMIAŻDŻENIE!",
          color: "#84cc16"
        });
        const volleyId = `boruta_spit_${engine.nextId++}`;
        const bolts = p2 ? 8 : 6;
        for (let i = 0; i < bolts; i++) {
          const ang = (i / bolts) * Math.PI * 2 + groundAng;
          engine.projectiles.push({
            from: "enemy", sourceEnemy: boss, volleyId, x: sx, y: sy,
            vx: Math.cos(ang) * 320, vy: Math.sin(ang) * 320,
            dmg: Math.round(boss.dmg * 0.88), color: p2 ? "#22d3ee" : "#84cc16",
            radius: 12, statusOnHit: "poison", life: 3.0
          });
        }
        engine.addFloatingText(boss.x, boss.y - 185, "🐸 SKOK-ZMIAŻDŻENIE!", "#84cc16", 22, 1.4);
      } else {
        // P2: Wylęgarnia Bąbli Miazmy & Rdzeń UFO
        const count = p2 ? 7 : 5;
        const volleyId = `boruta_bubbles_${engine.nextId++}`;
        for (let i = 0; i < count; i++) {
          const ang = groundAng + ((i / Math.max(1, count - 1)) - 0.5) * 1.9;
          engine.projectiles.push({
            from: "enemy", sourceEnemy: boss, volleyId, x: sx, y: sy,
            vx: Math.cos(ang) * 185, vy: Math.sin(ang) * 185,
            dmg: Math.round(boss.dmg * 1.05), color: i % 2 === 0 ? "#84cc16" : "#22d3ee",
            radius: 16, statusOnHit: "poison", life: 4.0
          });
        }
        engine.poisonClouds.push({
          x: jumpClamp(hero.x, ARENA_BOX.minX + 60, ARENA_BOX.maxX - 60),
          y: jumpClamp(hero.y, ARENA_BOX.minY + 50, ARENA_BOX.maxY - 50),
          element: "poison", radius: 155, dps: Math.max(8, Math.round(boss.dmg * 0.35)),
          life: 4.0, maxLife: 4.0, tick: 0, fromEnemy: true
        });
        engine.addFloatingText(boss.x, boss.y - 185, "☣️ BĄBLE MIAZMY!", "#22d3ee", 22, 1.4);
      }
      return true;
    }

    if (id === "MarzannaNorth") {
      if (pattern === 0) {
        // P0: Sierp Zimy (stożek mrozu + krwawienia + odłamki rozszczepiające się o Pryzmaty!)
        engine.hazardZones.push({
          x: boss.x, y: boss.y,
          shape: "cone",
          angle: groundAng,
          halfArc: 1.12,
          radius: 235,
          charge: 0, duration: 0.85,
          dmg: Math.round(boss.dmg * 1.75),
          statusOnHit: "chill",
          vfxOnBoom: "frost_nova",
          playBoom: true,
          sourceEnemy: boss,
          label: "❄️ SIERP ZIMY!",
          color: "#7dd3fc"
        });
        const count = p2 ? 7 : 5;
        const volleyId = `marzanna_shards_${engine.nextId++}`;
        for (let i = 0; i < count; i++) {
          const ang = groundAng + ((i / Math.max(1, count - 1)) - 0.5) * 1.35;
          engine.projectiles.push({
            from: "enemy", sourceEnemy: boss, volleyId, x: sx, y: sy,
            vx: Math.cos(ang) * 380, vy: Math.sin(ang) * 380,
            dmg: Math.round(boss.dmg * 0.90), color: "#7dd3fc",
            radius: 11, statusOnHit: "chill", life: 3.1
          });
        }
        engine.addFloatingText(boss.x, boss.y - 185, "❄️ SIERP ZIMY!", "#bae6fd", 22, 1.4);
      } else if (pattern === 1) {
        // P1: Absolutne Zero — gasi Koksownik, wywołuje Biały Szkwał i pierścień zamieci!
        const s = engine.act2State;
        if (s && s.biomeId === "eternal_frost_bastion" && Array.isArray(s.braziers)) {
          const litList = s.braziers.filter((br) => br.litTimer > 0);
          if (litList.length > 1) litList[0].litTimer = 0;
          s.squallActiveTimer = Math.max(s.squallActiveTimer || 0, 5.0);
        }
        engine.hazardZones.push({
          x: boss.x, y: boss.y,
          shape: "donut",
          innerRadius: 110,
          radius: 285,
          charge: 0, duration: 1.15,
          dmg: Math.round(boss.dmg * 1.85),
          statusOnHit: "chill",
          vfxOnBoom: "frost_nova",
          playBoom: true,
          sourceEnemy: boss,
          label: "❄️ ABSOLUTNE ZERO — SZUKAJ KOKSOWNIKA!",
          color: "#38bdf8"
        });
        engine.addFloatingText(boss.x, boss.y - 185, "❄️ ABSOLUTNE ZERO!", "#e0f2fe", 23, 1.6);
      } else {
        // P2: Gejzery Lodowca podążające linią za bohaterem
        const strikes = p2 ? 6 : 4;
        for (let k = 0; k < strikes; k++) {
          const dur = 0.85 + k * 0.24;
          const rawX = hero.x + (hero.vx || 0) * (k * 0.24) + (rng() - 0.5) * 90;
          const rawY = hero.y + (hero.vy || 0) * (k * 0.24) + (rng() - 0.5) * 70;
          const safeP = constrainToWalkable("eternal_frost_bastion", rawX, rawY, 36);
          engine.hazardZones.push({
            x: safeP.x, y: safeP.y,
            shape: "circle",
            radius: 96, charge: 0, duration: dur,
            dmg: Math.round(boss.dmg * 1.55),
            statusOnHit: "chill",
            vfxOnBoom: "frost_nova",
            playBoom: true,
            sourceEnemy: boss,
            hideLabel: k > 0,
            label: "🧊 GEJZERY LODOWCA",
            color: "#7dd3fc"
          });
        }
        engine.addFloatingText(boss.x, boss.y - 185, "🧊 GEJZERY LODOWCA!", "#7dd3fc", 22, 1.4);
      }
      return true;
    }

    if (id === "ArchWatchmakerKronos") {
      if (pattern === 0) {
        // P0: Nożyce Północy (2 krzyżujące się złote linie z kieszenią w środku!)
        const offsets = p2 ? [-0.46, 0.46, 0] : [-0.46, 0.46];
        for (let k = 0; k < offsets.length; k++) {
          engine.hazardZones.push({
            x: boss.x, y: boss.y,
            shape: "lane",
            angle: groundAng + offsets[k],
            length: 460,
            halfWidth: 34,
            charge: 0, duration: 0.92,
            dmg: Math.round(boss.dmg * 1.80),
            statusOnHit: "bleed",
            vfxOnBoom: "fire_wave",
            playBoom: true,
            sourceEnemy: boss,
            hideLabel: k > 0,
            label: "✂️ NOŻYCE PÓŁNOCY!",
            color: "#fbbf24"
          });
        }
        engine.addFloatingText(boss.x, boss.y - 185, "✂️ NOŻYCE PÓŁNOCY!", "#fde047", 22, 1.4);
      } else if (pattern === 1) {
        // P1: Złota Wskazówka Laserowa (2 lub 4 obracające się złote wskazówki)
        const beams = p2 ? 4 : 2;
        const dur = 1.65;
        for (let k = 0; k < beams; k++) {
          const sAng = groundAng + (k * Math.PI * 2) / beams;
          engine.enemyLasers.push({
            sourceEnemy: boss,
            anchorToSource: true,
            anchorOffsetY: -68,
            x: sx, y: sy, x1: sx, y1: sy,
            angle: sAng,
            startAngle: sAng,
            endAngle: sAng + (p2 ? 1.75 : 1.45),
            range: 520, width: 22,
            dmg: Math.round(boss.dmg * 1.15),
            color: "#fbbf24", element: "lightning", statusOnHit: "sunder",
            life: dur, maxLife: dur, hitTick: 0
          });
        }
        engine.addFloatingText(boss.x, boss.y - 185, "🕰️ WSKAZÓWKA KRONOSA!", "#fbbf24", 22, 1.4);
      } else {
        // P2: CZAS STOP! — zawieszone złote ostrza-wskazówki z bezpiecznymi lukami!
        const blades = p2 ? 8 : 6;
        for (let k = 0; k < blades; k++) {
          const ang = (k / blades) * Math.PI * 2 + 0.25;
          const origX = hero.x + Math.cos(ang) * 260;
          const origY = hero.y + Math.sin(ang) * 190;
          engine.hazardZones.push({
            x: origX, y: origY,
            shape: "lane",
            angle: ang + Math.PI + (k % 2 === 0 ? 0.14 : -0.14),
            length: 540,
            halfWidth: 26,
            charge: 0, duration: 1.38,
            dmg: Math.round(boss.dmg * 1.75),
            statusOnHit: "sunder",
            vfxOnBoom: "arcane_nova",
            playBoom: true,
            sourceEnemy: boss,
            hideLabel: k > 0,
            label: "⏳ CZAS STOP — UCIEKAJ Z LINII!",
            color: "#fde047"
          });
        }
        engine.addFloatingText(boss.x, boss.y - 185, "⏳ CZAS STOP!", "#fde047", 24, 1.6);
      }
      return true;
    }
    return false;
  }

  function jumpClamp(v, lo, hi) {
    return clamp(v, lo, hi);
  }

  // =========================================================================
  // 4. RENDERER PLACEHOLDEROWY + MODUŁOWE KLOCKI PNG 60 FPS (0 shadowBlur / 0 filter!)
  // =========================================================================
  // Modułowy zestaw 3–4 powtarzalnych/obracalnych klocków PNG na każdy biom Aktu II.
  // Gdy wygenerujesz dany klocek PNG i zapiszesz pod targetSrc, przełącz `ready: true` —
  // silnik automatycznie zacznie go kafelkować i obracać idealnie po geometrii kolizji!
  const ACT2_MODULAR_KIT = Object.freeze({
    amber_plague_mire: Object.freeze({
      abyssTile: { src: "img/biomes/act2/mire_abyss_tile.png", ready: true },
      islandTile: { src: "img/biomes/act2/mire_island_tile.png", ready: true },
      bridgeSegment: { src: "img/biomes/act2/mire_bridge_segment.png", ready: true },
      propSheet: { src: "img/biomes/act2/mire_spore_bulb_sheet.png", cols: 6, ready: true }
    }),
    eternal_frost_bastion: Object.freeze({
      abyssTile: { src: "img/biomes/act2/frost_chasm_tile.png", ready: true },
      plateauTile: { src: "img/biomes/act2/frost_plateau_tile.png", ready: true },
      bridgeSegment: { src: "img/biomes/act2/frost_bridge_segment.png", ready: true },
      brazierSheet: { src: "img/biomes/act2/frost_brazier_sheet.png", cols: 6, ready: true },
      prismSheet: { src: "img/biomes/act2/frost_prism_sheet.png", cols: 6, ready: true }
    }),
    golden_chancery_of_time: Object.freeze({
      abyssTile: { src: "img/biomes/act2/chancery_gears_tile.png", ready: true },
      marbleTile: { src: "img/biomes/act2/chancery_marble_tile.png", ready: true },
      bridgeSegment: { src: "img/biomes/act2/chancery_bridge_segment.png", ready: true },
      hourglassSheet: { src: "img/biomes/act2/chancery_hourglass_sheet.png", cols: 6, ready: true }
    })
  });

  function _getReadyTileImg(renderer, entry) {
    if (!entry || !entry.ready || !entry.src || !renderer) return null;
    const getImgFn = typeof renderer.getImg === "function"
      ? renderer.getImg
      : (typeof renderer.getImage === "function" ? renderer.getImage : null);
    if (!getImgFn) return null;
    const img = getImgFn.call(renderer, entry.src);
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  }

  function _fillTiledRect(ctx, img, x, y, w, h, tileSize = 512) {
    if (!img) return false;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    const startX = Math.floor(x / tileSize) * tileSize;
    const startY = Math.floor(y / tileSize) * tileSize;
    for (let tx = startX; tx < x + w; tx += tileSize) {
      for (let ty = startY; ty < y + h; ty += tileSize) {
        ctx.drawImage(img, tx, ty, tileSize, tileSize);
      }
    }
    ctx.restore();
    return true;
  }

  function _drawBridgePlanks(ctx, br, fillCol, railCol, accentCol, style, segImg = null) {
    const dx = br.x2 - br.x1;
    const dy = br.y2 - br.y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const hw = br.halfW;
    ctx.save();
    ctx.translate(br.x1, br.y1);
    ctx.rotate(ang);

    // Głębia cienia pod mostem
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.fillRect(10, -hw + 14, Math.max(0, len - 20), hw * 2);

    // Modułowy, powtarzalny i obracalny klocek PNG mostu (jeśli gotowy na dysku)
    if (segImg) {
      const visHw = hw * 1.12;
      const segLen = Math.max(64, Math.round(visHw * 2 * (segImg.naturalWidth / Math.max(1, segImg.naturalHeight))));
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, -visHw, len, visHw * 2);
      ctx.clip();
      for (let sx = 0; sx < len; sx += segLen) {
        ctx.drawImage(segImg, sx, -visHw, segLen + 1, visHw * 2);
      }
      ctx.restore();
      ctx.restore();
      return;
    }

    // Korpus mostu (placeholder 60 FPS)
    ctx.fillStyle = fillCol;
    ctx.fillRect(0, -hw, len, hw * 2);

    // Deski / kafelki poprzeczne
    const step = style === "wood" ? 30 : 44;
    ctx.strokeStyle = style === "wood" ? "rgba(15, 10, 6, 0.55)" : "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = style === "wood" ? 3 : 2;
    ctx.beginPath();
    for (let x = step; x < len; x += step) {
      ctx.moveTo(x, -hw + 6);
      ctx.lineTo(x, hw - 6);
    }
    ctx.stroke();

    // Poręcze / krawędzie mostu
    ctx.fillStyle = railCol;
    ctx.fillRect(0, -hw, len, 10);
    ctx.fillRect(0, hw - 10, len, 10);

    // Dyskretne podświetlenie krawędziowe (czytelność granicy na 60 FPS)
    ctx.fillStyle = accentCol;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(0, -hw + 10, len, 4);
    ctx.fillRect(0, hw - 14, len, 4);

    ctx.restore();
  }

  function drawFloorTopology(renderer, ctx, eng, time) {
    const s = eng && eng.act2State;
    if (!s) return;
    const biome = getBiomeById(s.biomeId);
    const topo = getTopology(s.biomeId);
    if (!biome || !topo) return;
    const pal = biome.palette;
    const kit = ACT2_MODULAR_KIT[s.biomeId] || null;
    const abyssImg = kit ? _getReadyTileImg(renderer, kit.abyssTile) : null;
    const bridgeImg = kit ? _getReadyTileImg(renderer, kit.bridgeSegment) : null;
    const islandImg = kit ? _getReadyTileImg(renderer, kit.islandTile) : null;
    const plateauImg = kit ? _getReadyTileImg(renderer, kit.plateauTile || kit.marbleTile) : null;

    ctx.save();
    // 1. Otchłań / Przepaść pod całą areną (kafelkowany klocek PNG lub głęboki placeholder)
    if (abyssImg) {
      _fillTiledRect(ctx, abyssImg, 0, 0, 3420, 1860, 512);
    } else {
      ctx.fillStyle = pal.abyssDeep;
      ctx.fillRect(0, 0, 3420, 1860);
    }

    // Subtelne fale otchłani (bagno / lodowa głębia / chmury czasu)
    ctx.globalAlpha = abyssImg ? 0.12 : 0.24;
    ctx.fillStyle = pal.abyssMid;
    const waveOff = Math.sin(time * 0.9) * 28;
    for (let y = 180; y < 1740; y += 150) {
      ctx.beginPath();
      ctx.ellipse(CX + Math.sin(time * 0.6 + y * 0.01) * 140, y + waveOff, 1480, 44, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 2. Mosty (w Topielisku rysowane POD wyspami, bo biegną od środka do środka; w Bastionie/Kancelarii NAD krawędzią)
    const brStyle = s.biomeId === "amber_plague_mire" ? "wood" : s.biomeId === "eternal_frost_bastion" ? "ice" : "brass";
    const drawBridgesOver = s.biomeId === "eternal_frost_bastion" || s.biomeId === "golden_chancery_of_time";
    if (!drawBridgesOver) {
      for (const br of topo.bridges) {
        _drawBridgePlanks(ctx, br, pal.bridgeFill, pal.bridgeRail, pal.accent, brStyle, bridgeImg);
      }
    }

    // 3. Płyty / Wyspy / Pierścień Zegara
    for (const r of topo.rects) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(r.x1 + 8, r.y1 + 16, r.x2 - r.x1, r.y2 - r.y1);
      if (plateauImg) {
        _fillTiledRect(ctx, plateauImg, r.x1, r.y1, r.x2 - r.x1, r.y2 - r.y1, 512);
      } else {
        ctx.fillStyle = pal.islandFill;
        ctx.fillRect(r.x1, r.y1, r.x2 - r.x1, r.y2 - r.y1);
      }
      ctx.strokeStyle = pal.islandRim;
      ctx.lineWidth = 8;
      ctx.strokeRect(r.x1 + 4, r.y1 + 4, r.x2 - r.x1 - 8, r.y2 - r.y1 - 8);
    }

    for (const rg of topo.rings) {
      // Zewnętrzny pierścień Tarczy Zegara z wyciętym otworem przepaści zębatek
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(rg.x, rg.y, rg.outerRx, rg.outerRy, 0, 0, Math.PI * 2);
      ctx.ellipse(rg.x, rg.y, rg.innerRx, rg.innerRy, 0, 0, Math.PI * 2, true);
      if (plateauImg) {
        ctx.clip("evenodd");
        _fillTiledRect(ctx, plateauImg, rg.x - rg.outerRx, rg.y - rg.outerRy, rg.outerRx * 2, rg.outerRy * 2, 512);
      } else {
        ctx.fillStyle = pal.islandFill;
        ctx.fill("evenodd");
      }
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = pal.islandRim;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(rg.x, rg.y, rg.outerRx - 4, rg.outerRy - 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(rg.x, rg.y, rg.innerRx + 4, rg.innerRy + 4, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 12 złotych rzymskich godzin wokół tarczy zegara
      const romans = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
      ctx.fillStyle = "#fbbf24";
      ctx.globalAlpha = 0.55;
      ctx.font = "bold 40px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < 12; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 12;
        const rx = (rg.innerRx + rg.outerRx) * 0.5;
        const ry = (rg.innerRy + rg.outerRy) * 0.5;
        ctx.fillText(romans[i], rg.x + Math.cos(a) * rx, rg.y + Math.sin(a) * ry);
      }
      ctx.restore();
    }

    for (const el of topo.ellipses) {
      // Cień głębokości pod okrągłą wyspą
      ctx.fillStyle = "rgba(0, 0, 0, 0.52)";
      ctx.beginPath();
      ctx.ellipse(el.x, el.y + 20, el.rx + 8, el.ry + 8, 0, 0, Math.PI * 2);
      ctx.fill();

      if (islandImg) {
        ctx.drawImage(islandImg, el.x - el.rx * 1.05, el.y - el.ry * 1.05, el.rx * 2.1, el.ry * 2.1);
      } else if (plateauImg) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(el.x, el.y, el.rx, el.ry, 0, 0, Math.PI * 2);
        ctx.clip();
        _fillTiledRect(ctx, plateauImg, el.x - el.rx, el.y - el.ry, el.rx * 2, el.ry * 2, 512);
        ctx.restore();
        ctx.strokeStyle = pal.islandRim;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(el.x, el.y, el.rx - 4, el.ry - 4, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Powierzchnia wyspy z subtelnym gradientem (placeholder)
        const g = ctx.createRadialGradient(el.x, el.y - 20, 30, el.x, el.y, el.rx);
        g.addColorStop(0, pal.islandFill);
        g.addColorStop(0.82, pal.islandFill);
        g.addColorStop(1, pal.abyssMid);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(el.x, el.y, el.rx, el.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Obręcz krawędziowa wyspy (kamienna / mszysta / złota)
        ctx.strokeStyle = pal.islandRim;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(el.x, el.y, el.rx - 4, el.ry - 4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 3B. Mosty nad krawędziami płyt/pierścieni (Bastion Szronu i Złota Kancelaria — brak linii obrysu tnącej wejście!)
    if (drawBridgesOver) {
      for (const br of topo.bridges) {
        _drawBridgePlanks(ctx, br, pal.bridgeFill, pal.bridgeRail, pal.accent, brStyle, bridgeImg);
      }
    }

    // 4. Strefy specjalne konkretnych biomów
    if (s.biomeId === "eternal_frost_bastion") {
      const m = topo.blackIceMirror;
      const mg = ctx.createRadialGradient(m.x, m.y, 20, m.x, m.y, m.rx);
      mg.addColorStop(0, "rgba(186, 230, 253, 0.36)");
      mg.addColorStop(0.75, "rgba(56, 189, 248, 0.22)");
      mg.addColorStop(1, "rgba(14, 116, 144, 0.05)");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, m.rx, m.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(224, 242, 254, 0.55)";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Ciepłe kręgi Koksowników
      for (const br of s.braziers) {
        if (br.litTimer > 0) {
          const wg = ctx.createRadialGradient(br.x, br.y, 16, br.x, br.y, br.radius);
          wg.addColorStop(0, "rgba(251, 191, 36, 0.30)");
          wg.addColorStop(0.65, "rgba(245, 158, 11, 0.14)");
          wg.addColorStop(1, "rgba(245, 158, 11, 0)");
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.arc(br.x, br.y, br.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (s.biomeId === "golden_chancery_of_time") {
      // v0.9.8 Zero Geometrii: Obracająca się złota wskazówka sekundnika z P6.32 (act2_clock_hand_sheet.png)
      const getImgFn = renderer && (typeof renderer.getImg === "function" ? renderer.getImg : (typeof renderer.getImage === "function" ? renderer.getImage : null));
      const handImg = getImgFn ? getImgFn.call(renderer, "img/vfx/v3/act2_clock_hand_sheet.png") : null;
      const timeZoneImg = getImgFn ? getImgFn.call(renderer, "img/vfx/v3/chancery_time_zone_sheet.png") : null;
      const tSec = (eng.mapTime || 0);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      if (handImg && handImg.naturalWidth > 0) {
        const fi = Math.floor(tSec * 12) % 6;
        const fw = handImg.naturalWidth / 6;
        const fh = handImg.naturalHeight;
        const handLen = 1040;
        ctx.translate(CX, CY);
        ctx.rotate(s.handAngle);
        ctx.globalAlpha = 0.72;
        ctx.drawImage(handImg, fi * fw, 0, fw, fh, 0, -64, handLen, 128);
      } else {
        ctx.strokeStyle = "rgba(253, 224, 71, 0.34)";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(CX, CY);
        ctx.lineTo(CX + Math.cos(s.handAngle) * 1180, CY + Math.sin(s.handAngle) * 580);
        ctx.stroke();
      }
      ctx.restore();

      // Bańki Dylatacji Czasu z P2.15 (chancery_time_zone_sheet.png)
      for (const z of s.zones) {
        const a = clamp(z.life / Math.max(0.5, z.maxLife), 0.25, 1);
        const isHaste = z.kind === "haste";
        if (timeZoneImg && timeZoneImg.naturalWidth > 0) {
          const fi = Math.floor(tSec * 10 + (isHaste ? 0 : 3)) % 6;
          const fw = timeZoneImg.naturalWidth / 6;
          const fh = timeZoneImg.naturalHeight;
          const sz = z.radius * 2.15;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = (isHaste ? 0.85 : 0.72) * a;
          ctx.drawImage(timeZoneImg, fi * fw, 0, fw, fh, z.x - sz * 0.5, z.y - sz * 0.5, sz, sz);
          ctx.restore();
        } else {
          const zg = ctx.createRadialGradient(z.x, z.y, 18, z.x, z.y, z.radius);
          zg.addColorStop(0, isHaste ? `rgba(251, 191, 36, ${(0.34 * a).toFixed(2)})` : `rgba(96, 165, 250, ${(0.34 * a).toFixed(2)})`);
          zg.addColorStop(1, isHaste ? "rgba(251, 191, 36, 0)" : "rgba(30, 58, 138, 0)");
          ctx.fillStyle = zg;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  function _drawModularSheetFrame(ctx, img, cols, frameIdx, cx, cy, drawW, drawH, opts = null) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return false;
    const nCols = Math.max(1, cols || 6);
    const fi = ((frameIdx % nCols) + nCols) % nCols;
    const fw = img.naturalWidth / nCols;
    const fh = img.naturalHeight;
    const syFrac = (opts && typeof opts.syFrac === "number") ? clamp(opts.syFrac, 0, 0.9) : 0;
    const sy = fh * syFrac;
    const sh = fh - sy;
    const dh = drawH * (1 - syFrac);
    const anchorY = (opts && typeof opts.anchorY === "number") ? opts.anchorY : 0.86;
    ctx.save();
    if (opts && typeof opts.alpha === "number") ctx.globalAlpha = opts.alpha;
    if (opts && opts.additive) ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(img, fi * fw, sy, fw, sh, cx - drawW * 0.5, cy - drawH * anchorY + drawH * syFrac, drawW, dh);
    ctx.restore();
    return true;
  }

  function drawForegroundProps(renderer, ctx, eng, time) {
    const s = eng && eng.act2State;
    if (!s) return;
    const vfxMap = ContentCatalog?.V055_ASSETS?.vfx || {};
    const kit = ACT2_MODULAR_KIT[s.biomeId] || null;
    ctx.save();

    if (s.biomeId === "amber_plague_mire") {
      const bulbImg = kit ? _getReadyTileImg(renderer, kit.propSheet) : null;
      const pulseSeq = [0, 1, 2, 1];
      for (const b of s.bulbs) {
        const justBurst = !b.active && b.respawnTimer > 17.1;
        if (!b.active && !bulbImg) continue;
        const pulse = b.active ? (1 + Math.sin(time * 5 + b.id) * 0.06) : 1.0;
        if (bulbImg) {
          const cols = kit.propSheet.cols || 6;
          let fi;
          let alpha = 1.0;
          if (b.active) {
            fi = pulseSeq[Math.floor(time * 4.2 + b.id) % pulseSeq.length];
          } else if (justBurst) {
            fi = b.respawnTimer > 17.55 ? 3 : 4;
          } else {
            fi = 5;
            alpha = 0.72;
          }
          _drawModularSheetFrame(ctx, bulbImg, cols, fi, b.x, b.y + 18, 122 * pulse, 122 * pulse, { anchorY: 0.84, alpha });
        } else {
          ctx.fillStyle = "#365314";
          ctx.beginPath();
          ctx.ellipse(b.x, b.y, 32 * pulse, 24 * pulse, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#a3e635";
          ctx.beginPath();
          ctx.arc(b.x, b.y - 12, 18 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
        if (b.active) {
          ctx.fillStyle = "#fef08a";
          ctx.font = "bold 12px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("🍄 BULWA", b.x, b.y - 62);
        }
      }
    } else if (s.biomeId === "eternal_frost_bastion") {
      const brazierImg = kit ? _getReadyTileImg(renderer, kit.brazierSheet) : null;
      const prismImg = kit ? _getReadyTileImg(renderer, kit.prismSheet) : null;
      for (const br of s.braziers) {
        const lit = br.litTimer > 0;
        // Cień podłogowy 2.5D
        ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
        ctx.beginPath();
        ctx.ellipse(br.x, br.y + 8, 36, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        if (brazierImg) {
          const cols = kit.brazierSheet.cols || 6;
          if (lit) {
            const fi = Math.floor(time * 10 + br.id * 1.3) % cols;
            _drawModularSheetFrame(ctx, brazierImg, cols, fi, br.x, br.y + 16, 114, 114, { anchorY: 0.86 });
          } else {
            // Wygaszony koksownik: rysuj samą żeliwną misę (dolna połowa) lekko przygaszoną
            _drawModularSheetFrame(ctx, brazierImg, cols, 0, br.x, br.y + 16, 114, 114, { anchorY: 0.86, syFrac: 0.48, alpha: 0.78 });
          }
        } else {
          ctx.fillStyle = "#334155";
          ctx.beginPath();
          ctx.ellipse(br.x, br.y, 28, 18, 0, 0, Math.PI * 2);
          ctx.fill();
          if (lit && vfxMap.fire_ring && renderer && typeof renderer.drawV055Sheet === "function") {
            const fi = Math.floor(time * 12) % (vfxMap.fire_ring.cols || 6);
            renderer.drawV055Sheet(ctx, vfxMap.fire_ring, fi, br.x, br.y - 14, 72, 72, { anchorY: 0.5, additive: true, alpha: 0.92 });
          } else {
            ctx.fillStyle = lit ? "#fb923c" : "#64748b";
            ctx.beginPath();
            ctx.arc(br.x, br.y - 12, 14, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.fillStyle = lit ? "#fde047" : "#bae6fd";
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(lit ? `🔥 CIEPŁO ${Math.ceil(br.litTimer)}s` : "🔥 ROZPAL", br.x, br.y - 68);
      }
      for (const pr of s.prisms) {
        const hover = Math.sin(time * 3.4 + pr.id * 1.5) * 4;
        ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
        ctx.beginPath();
        ctx.ellipse(pr.x, pr.y + 8, 28, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        if (prismImg) {
          const cols = kit.prismSheet.cols || 6;
          const fi = pr.cd > 0 ? 3 : (Math.floor(time * 6 + pr.id * 1.7) % cols);
          const sc = pr.cd > 0 ? 1.12 : 1.0;
          _drawModularSheetFrame(ctx, prismImg, cols, fi, pr.x, pr.y + 14 + hover, 106 * sc, 106 * sc, { anchorY: 0.86 });
        } else {
          const glow = pr.cd > 0 ? "#ffffff" : "#7dd3fc";
          ctx.fillStyle = "#0284c7";
          ctx.beginPath();
          ctx.moveTo(pr.x, pr.y - 38);
          ctx.lineTo(pr.x + 22, pr.y);
          ctx.lineTo(pr.x, pr.y + 16);
          ctx.lineTo(pr.x - 22, pr.y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = glow;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        ctx.fillStyle = "#e0f2fe";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("💎 PRYZMAT", pr.x, pr.y - 66);
      }
    } else if (s.biomeId === "golden_chancery_of_time") {
      const hgImg = kit ? _getReadyTileImg(renderer, kit.hourglassSheet) : null;
      for (const hg of s.hourglasses) {
        const ready = hg.cd <= 0;
        const justFlipped = hg.cd > 14.5;
        ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
        ctx.beginPath();
        ctx.ellipse(hg.x, hg.y + 10, 36, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        if (hgImg) {
          const cols = kit.hourglassSheet.cols || 6;
          let fi;
          if (justFlipped) {
            fi = hg.cd > 15.25 ? 4 : 5;
          } else {
            fi = Math.floor(time * (ready ? 3.5 : 1.5) + hg.id) % 4;
          }
          _drawModularSheetFrame(ctx, hgImg, cols, fi, hg.x, hg.y + 18, 118, 118, {
            anchorY: 0.86,
            alpha: (ready || justFlipped) ? 1.0 : 0.65
          });
        } else {
          ctx.fillStyle = ready ? "#fbbf24" : "#475569";
          ctx.beginPath();
          ctx.moveTo(hg.x - 22, hg.y - 34);
          ctx.lineTo(hg.x + 22, hg.y - 34);
          ctx.lineTo(hg.x + 6, hg.y - 4);
          ctx.lineTo(hg.x + 22, hg.y + 24);
          ctx.lineTo(hg.x - 22, hg.y + 24);
          ctx.lineTo(hg.x - 6, hg.y - 4);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = ready ? "#fef08a" : "#94a3b8";
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        ctx.fillStyle = ready ? "#fde047" : "#cbd5e1";
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(ready ? "⏳ ODWRÓĆ (-25% CD)" : `⏳ ${Math.ceil(hg.cd)}s`, hg.x, hg.y - 72);
      }
    }

    // v0.9.8: Render Act II Multi-Phase Boss Objects (P2.10-P2.15 PNG sheets, 0 shadowBlur)
    const bs = eng.act2BossState;
    const getImgFn = renderer && (typeof renderer.getImg === "function" ? renderer.getImg : (typeof renderer.getImage === "function" ? renderer.getImage : null));
    if (bs && getImgFn) {
      // Boruta Miasma Bubbles
      if (bs.bubbles && bs.bubbles.length) {
        const bImg = getImgFn.call(renderer, "img/vfx/v3/boss_boruta_bubble_sheet.png");
        for (const b of bs.bubbles) {
          const fi = Math.floor(time * 12 + b.id) % 6;
          _drawModularSheetFrame(ctx, bImg, 6, fi, b.x, b.y, 118, 118, { anchorY: 0.5, additive: true, alpha: 0.95 });
        }
      }
      // Boruta Tongue Beams
      if (bs.tongues && bs.tongues.length) {
        const tImg = getImgFn.call(renderer, "img/vfx/v3/boss_boruta_tongue_sheet.png");
        const laneImg = getImgFn.call(renderer, "img/vfx/v3/telegraph_charge_lane_sheet.png");
        for (const t of bs.tongues) {
          ctx.save();
          ctx.translate(t.x, t.y - 24);
          ctx.rotate(t.angle);
          ctx.globalCompositeOperation = "lighter";
          const useImg = t.fired ? tImg : laneImg;
          if (useImg && useImg.naturalWidth > 0) {
            const fi = Math.floor(time * 18) % 6;
            const fw = useImg.naturalWidth / 6;
            ctx.globalAlpha = t.fired ? 0.96 : 0.72;
            ctx.drawImage(useImg, fi * fw, 0, fw, useImg.naturalHeight, 0, -56, t.length, 112);
          }
          ctx.restore();
        }
      }
      // Marzanna Absolute Zero Telegraph Blizzard
      if (bs.blizzardCast && bs.blizzardCast.bossRef) {
        const bzImg = getImgFn.call(renderer, "img/vfx/v3/boss_marzanna_blizzard_sheet.png");
        const br = bs.blizzardCast.bossRef;
        const fi = Math.floor(time * 14) % 6;
        _drawModularSheetFrame(ctx, bzImg, 6, fi, br.x, br.y, 380, 380, { anchorY: 0.5, additive: true, alpha: 0.85 });
      }
      // Kronos 3 Golden Gear Anchors
      if (bs.gearAnchors && bs.gearAnchors.length) {
        const gImg = getImgFn.call(renderer, "img/vfx/v3/boss_kronos_gear_anchor_sheet.png");
        for (const g of bs.gearAnchors) {
          if (g.broken) continue;
          const fi = Math.floor(time * 12 + g.id) % 6;
          _drawModularSheetFrame(ctx, gImg, 6, fi, g.x, g.y, 132, 132, { anchorY: 0.5, additive: true, alpha: 0.96 });
        }
      }
      // Kronos Phase 3 CZAS STOP! Suspended Golden Clockblades
      if (bs.timeStop && bs.timeStop.blades) {
        const cImg = getImgFn.call(renderer, "img/vfx/v3/boss_kronos_clockblade_sheet.png");
        const lasImg = getImgFn.call(renderer, "img/vfx/v3/telegraph_sniper_laser_sheet.png");
        for (const bl of bs.timeStop.blades) {
          ctx.save();
          ctx.translate(bl.x, bl.y);
          ctx.rotate(bl.angle);
          ctx.globalCompositeOperation = "lighter";
          if (lasImg && lasImg.naturalWidth > 0) {
            const fi = Math.floor(time * 16) % 6;
            const fw = lasImg.naturalWidth / 6;
            ctx.globalAlpha = 0.55;
            ctx.drawImage(lasImg, fi * fw, 0, fw, lasImg.naturalHeight, 0, -22, bl.length, 44);
          }
          if (cImg && cImg.naturalWidth > 0) {
            const fi = Math.floor(time * 16) % 6;
            const fw = cImg.naturalWidth / 6;
            ctx.globalAlpha = 0.98;
            ctx.drawImage(cImg, fi * fw, 0, fw, cImg.naturalHeight, -70, -34, 140, 68);
          }
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  // =========================================================================
  // 5. PRIORYTETOWY MANIFEST PRZYSZŁYCH GRAFIK (MODUŁOWE KLOCKI 3–4/BIOM!)
  // =========================================================================
  const ACT2_ASSET_SWAP_LIST = Object.freeze([
    // P1 — Modułowe klocki (3–4 powtarzalne i obracalne assety na każdy biom = dowolna liczba układów!)
    // Biom 6: Topielisko Zarazy (4 klocki)
    { priority: "P1", biome: "amber_plague_mire", key: "mire_abyss_tile", targetSrc: "img/biomes/act2/mire_abyss_tile.png", fallbackSrc: "img/backgrounds/v2/tile_1_throne.png", dims: "512×512 (seamless)", desc: "Bezszwowy kafelek głębokiej topieli bagiennej z bursztynową poświatą" },
    { priority: "P1", biome: "amber_plague_mire", key: "mire_island_tile", targetSrc: "img/biomes/act2/mire_island_tile.png", fallbackSrc: "img/backgrounds/v2/tile_1_throne.png", dims: "512×512 (RGBA)", desc: "Okrągła omszała wyspa z korzeniami i kamiennym rantem (skalowalny/obracalny klocek)" },
    { priority: "P1", biome: "amber_plague_mire", key: "mire_bridge_segment", targetSrc: "img/biomes/act2/mire_bridge_segment.png", fallbackSrc: "img/props/stone_pillar.png", dims: "512×256 (RGBA, seamless X)", desc: "Powtarzalny i obracalny segment drewnianego mostu z linami i latarniami" },
    { priority: "P1", biome: "amber_plague_mire", key: "mire_spore_bulb_sheet", targetSrc: "img/biomes/act2/mire_spore_bulb_sheet.png", fallbackSrc: "img/vfx/v3/acid_geyser_sheet.png", dims: "1152×192 (6×1)", desc: "Pulsująca bursztynowo-seledynowa Bulwa Zarodnikowa" },
    // Biom 7: Bastion Wiecznego Szronu (4 klocki + pryzmat)
    { priority: "P1", biome: "eternal_frost_bastion", key: "frost_chasm_tile", targetSrc: "img/biomes/act2/frost_chasm_tile.png", fallbackSrc: "img/backgrounds/v2/tile_5_orbit.png", dims: "512×512 (seamless)", desc: "Bezszwowy kafelek przepaści lodowca z zorzą i szafirowymi soplami" },
    { priority: "P1", biome: "eternal_frost_bastion", key: "frost_plateau_tile", targetSrc: "img/biomes/act2/frost_plateau_tile.png", fallbackSrc: "img/backgrounds/v2/tile_5_orbit.png", dims: "512×512 (seamless)", desc: "Bezszwowy kafelek popękanej kamienno-lodowej płyty Bastionu" },
    { priority: "P1", biome: "eternal_frost_bastion", key: "frost_bridge_segment", targetSrc: "img/biomes/act2/frost_bridge_segment.png", fallbackSrc: "img/props/stone_pillar.png", dims: "512×256 (RGBA, seamless X)", desc: "Powtarzalny i obracalny segment lodowego mostu z runicznymi poręczami" },
    { priority: "P1", biome: "eternal_frost_bastion", key: "frost_brazier_sheet", targetSrc: "img/biomes/act2/frost_brazier_sheet.png", fallbackSrc: "img/vfx/v3/eclipse_brazier_sheet.png", dims: "1152×192 (6×1)", desc: "Rozpalony Koksownik Ciepła w śnieżnej zawiei" },
    { priority: "P1", biome: "eternal_frost_bastion", key: "frost_prism_sheet", targetSrc: "img/biomes/act2/frost_prism_sheet.png", fallbackSrc: "img/vfx/v3/solar_pylon_sheet.png", dims: "1152×192 (6×1)", desc: "Kryształowy Pryzmat rozszczepiający pociski" },
    // Biom 8: Złota Kancelaria Czasu (4 klocki)
    { priority: "P1", biome: "golden_chancery_of_time", key: "chancery_gears_tile", targetSrc: "img/biomes/act2/chancery_gears_tile.png", fallbackSrc: "img/backgrounds/v2/tile_4_forge.png", dims: "512×512 (seamless)", desc: "Bezszwowy kafelek otchłani złotych kół zębatych ponad chmurami" },
    { priority: "P1", biome: "golden_chancery_of_time", key: "chancery_marble_tile", targetSrc: "img/biomes/act2/chancery_marble_tile.png", fallbackSrc: "img/backgrounds/v2/tile_4_forge.png", dims: "512×512 (seamless)", desc: "Bezszwowy kafelek obsydianowo-złotej posadzki Tarczy Zegara" },
    { priority: "P1", biome: "golden_chancery_of_time", key: "chancery_bridge_segment", targetSrc: "img/biomes/act2/chancery_bridge_segment.png", fallbackSrc: "img/props/stone_pillar.png", dims: "512×256 (RGBA, seamless X)", desc: "Powtarzalny i obracalny mosiężny most-wskazówka ze złotymi barierkami" },
    { priority: "P1", biome: "golden_chancery_of_time", key: "chancery_hourglass_sheet", targetSrc: "img/biomes/act2/chancery_hourglass_sheet.png", fallbackSrc: "img/vfx/v3/mana_singularity_sheet.png", dims: "1152×192 (6×1)", desc: "Złota Odwracalna Klepsydra Czasu z piaskiem płynącym w górę" },
    // P2 — 3 Wielofazowi Bossowie Aktu II (każdy: 3 oddzielne paski idle 4×1 + attack 3×1 + special 3×1!)
    { priority: "P2", biome: "amber_plague_mire", key: "boss_boruta_idle", targetSrc: "img/enemies/sheets/boss_boruta_idle_sheet.png", fallbackSrc: "img/enemies/sheets/boss_magma_colossus_idle_sheet.png", dims: "1536×384 (4×1)", desc: "Książę Boruta — Idle/Walk (4 klatki, facesLeft)" },
    { priority: "P2", biome: "amber_plague_mire", key: "boss_boruta_attack", targetSrc: "img/enemies/sheets/boss_boruta_attack_sheet.png", fallbackSrc: "img/enemies/sheets/boss_magma_colossus_attack_sheet.png", dims: "1152×384 (3×1)", desc: "Książę Boruta — Attack / Jęzor i Halabarda (3 klatki, facesLeft)" },
    { priority: "P2", biome: "amber_plague_mire", key: "boss_boruta_special", targetSrc: "img/enemies/sheets/boss_boruta_special_sheet.png", fallbackSrc: "img/enemies/sheets/boss_magma_colossus_attack_sheet.png", dims: "1152×384 (3×1)", desc: "Książę Boruta — Special / Bąble Miazmy i Rdzeń UFO (3 klatki, facesLeft)" },
    { priority: "P2", biome: "eternal_frost_bastion", key: "boss_marzanna_idle", targetSrc: "img/enemies/sheets/boss_marzanna_idle_sheet.png", fallbackSrc: "img/enemies/sheets/boss_shadow_gargoyle_idle_sheet.png", dims: "1536×384 (4×1)", desc: "Marzanna — Idle/Hover (4 klatki, facesLeft)" },
    { priority: "P2", biome: "eternal_frost_bastion", key: "boss_marzanna_attack", targetSrc: "img/enemies/sheets/boss_marzanna_attack_sheet.png", fallbackSrc: "img/enemies/sheets/boss_shadow_gargoyle_attack_sheet.png", dims: "1152×384 (3×1)", desc: "Marzanna — Attack / Sierp Zimy (3 klatki, facesLeft)" },
    { priority: "P2", biome: "eternal_frost_bastion", key: "boss_marzanna_special", targetSrc: "img/enemies/sheets/boss_marzanna_special_sheet.png", fallbackSrc: "img/enemies/sheets/boss_shadow_gargoyle_attack_sheet.png", dims: "1152×384 (3×1)", desc: "Marzanna — Special / Absolutne Zero (3 klatki, facesLeft)" },
    { priority: "P2", biome: "golden_chancery_of_time", key: "boss_kronos_idle", targetSrc: "img/enemies/sheets/boss_kronos_idle_sheet.png", fallbackSrc: "img/enemies/sheets/boss_ignis_idle_sheet.png", dims: "1536×384 (4×1)", desc: "Arcyzegarmistrz Kronos — Idle/Hover (4 klatki, facesLeft)" },
    { priority: "P2", biome: "golden_chancery_of_time", key: "boss_kronos_attack", targetSrc: "img/enemies/sheets/boss_kronos_attack_sheet.png", fallbackSrc: "img/enemies/sheets/boss_ignis_attack_sheet.png", dims: "1152×384 (3×1)", desc: "Arcyzegarmistrz Kronos — Attack / Nożyce Północy (3 klatki, facesLeft)" },
    { priority: "P2", biome: "golden_chancery_of_time", key: "boss_kronos_special", targetSrc: "img/enemies/sheets/boss_kronos_special_sheet.png", fallbackSrc: "img/enemies/sheets/boss_ignis_special_sheet.png", dims: "1152×384 (3×1)", desc: "Arcyzegarmistrz Kronos — Special / CZAS STOP! (3 klatki, facesLeft)" },
    // P3 — 15 animowanych mobów Aktu II (768×256, 3×1, facesLeft: true)
    { priority: "P3", biome: "amber_plague_mire", key: "mire_roster_5", targetSrc: "img/enemies/v3/{mud_leecher,spore_spitter,mire_shell_roller,root_weaver,swamp_shaman}_sheet.png", fallbackSrc: "img/enemies/v2/bone_wheeler_sheet.png", dims: "5× 768×256 (3×1)", desc: "5 mobów Topieliska (Pijawiec, Plujec, Toczek, Tkaczka Korzeni, Szaman)" },
    { priority: "P3", biome: "eternal_frost_bastion", key: "frost_roster_5", targetSrc: "img/enemies/v3/{frost_shadow_wolf,crystal_sniper,avalanche_yeti,frost_sculptor,ice_guard_jarl}_sheet.png", fallbackSrc: "img/enemies/v2/shadow_spinner_sheet.png", dims: "5× 768×256 (3×1)", desc: "5 mobów Bastionu Szronu (Wilk, Snajper, Yeti, Rzeźbiarz, Jarl)" },
    { priority: "P3", biome: "golden_chancery_of_time", key: "chancery_roster_5", targetSrc: "img/enemies/v3/{clockwork_spider,debt_scribe,brass_cog_roller,hourglass_warden,eternity_auditor}_sheet.png", fallbackSrc: "img/enemies/v2/iron_ripper_sheet.png", dims: "5× 768×256 (3×1)", desc: "5 mobów Kancelarii Czasu (Zegarkowiec, Skryba, Koło Zębate, Strażnik, Audytor)" }
  ]);

  return {
    ACT2_BIOMES,
    ACT2_BY_ID,
    TOPOLOGIES,
    ACT2_MODULAR_KIT,
    ACT2_ASSET_SWAP_LIST,
    getBiomeById,
    isAct2Biome,
    getTopology,
    isPointWalkable,
    isPointOnBridge,
    constrainToWalkable,
    snapSpawnPoint,
    getNavigationTarget,
    spawnAct2BossSignature,
    initBiomeState,
    update,
    getHeroBiomeModifiers,
    onProjectileTick,
    onHeroAttackArea,
    onBeamSegment,
    drawFloorTopology,
    drawForegroundProps
  };
});
