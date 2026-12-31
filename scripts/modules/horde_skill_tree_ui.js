/* Interaktywny Canvas UI Wielkiego Drzewka Umiejętności PoE [T] (Horda Podziemi).
 * Odpowiada za: Pan/Zoom 60 FPS, render gniazd PNG (skill_node_sockets_sheet.png), wyszukiwarkę na żywo, podgląd ścieżki BFS i symulację delty DPS w Inspektorze.
 * Przyjmuje: kontener modala DOM, instancję HordeApp/HordeEngine oraz Game.SkillTreeData / Game.SkillTree; nie rysuje z ctx.shadowBlur ani ctx.filter.
 * Eksportuje: window.Game.SkillTreeUI (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.SkillTreeUI = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const TreeData = (root && root.Game && root.Game.SkillTreeData)
    || (typeof require === "function" ? require("./horde_skill_tree_data.js") : null);
  const Tree = (root && root.Game && root.Game.SkillTree)
    || (typeof require === "function" ? require("./horde_skill_tree.js") : null);

  const CATALOG = TreeData ? TreeData.SKILL_TREE_CATALOG : { nodes: {}, list: [], edges: [], sectors: {}, startId: "start" };
  const UI_ASSETS = (TreeData && TreeData.SKILL_TREE_UI_ASSETS) || {
    socketsSheet: "img/ui/v3/skill_node_sockets_sheet.png",
    buttonFrame: "img/ui/v3/skill_tree_btn_frame.png",
    barFrame: "img/ui/v3/skill_tree_bar_frame.png"
  };
  const BTN_FRAME_URL = UI_ASSETS.buttonFrame || UI_ASSETS.btnFrame || "img/ui/v3/skill_tree_btn_frame.png";
  const BAR_FRAME_URL = UI_ASSETS.barFrame || "img/ui/v3/skill_tree_bar_frame.png";
  const SOCKETS_SHEET_URL = UI_ASSETS.socketsSheet || "img/ui/v3/skill_node_sockets_sheet.png";

  const WEAPON_LABELS = {
    sword: "Miecz i Tarcza",
    bow: "Łuk",
    daggers: "Sztylety",
    warhammer: "Młot Dwuręczny",
    staff: "Kostur Żywiołów"
  };

  const TYPE_LABELS = {
    start: "Serce Drzewka",
    small: "Węzeł Runiczny",
    notable: "Wybitny Talent",
    keystone: "Kamień Milowy"
  };

  const NODE_RADII = {
    start: 38,
    keystone: 32,
    notable: 24,
    small: 17
  };

  const SOCKET_COL = {
    small: 0,
    notable: 1,
    keystone: 2,
    start: 3
  };

  // Mapowanie ikon węzłów na faktyczny układ arkusza PNG 8×4 (img/ui/v3/skill_tree_icons_sheet.png, 64×64/kafelek):
  // Wiersz 0: [0]Miecz [1]Tarcza [2]Łuk [3]Sztylety [4]Młot [5]Kostur [6]Oko Kryta [7]But Szybkości
  // Wiersz 1: [0]Ogień [1]Mróz [2]Błyskawica [3]Trucizna [4]Krew [5]Pryzmat [6]Księga Zaklęć [7]Kryształ Many
  // Wiersz 2: [0]Serce HP [1]Pancerz [2]Mikstura [3]Czaszka [4]Korona [5]Gwiazda [6]Kłódka [7]Wir Żywiołów
  // Wiersz 3: [0]Błysk Miecza [1]Runiczna Balista [2]Krwawa Nić [3]Czarna Dziura [4]Spirala Młota [5]Klepsydra [6]Kowadło [7]Podwójny Grom
  const ICON_SPRITE_POS = {
    sword: [0, 0],
    shield: [1, 0],
    bow: [2, 0],
    dagger: [3, 0],
    hammer: [4, 0],
    staff: [5, 0],
    crit: [6, 0],
    speed: [7, 0],
    fire: [0, 1],
    frost: [1, 1],
    lightning: [2, 1],
    poison: [3, 1],
    blood: [4, 1],
    spark: [5, 1],
    spells: [6, 1],
    mana: [7, 1],
    hp: [0, 2],
    armor: [1, 2],
    potion: [2, 2],
    skull: [3, 2],
    crown: [4, 2],
    star: [5, 2],
    lock: [6, 2],
    elements: [7, 2],
    // Gałęzie 4. Stylów Broni + rezerwa (Wiersz 3):
    wind: [0, 3],
    turret: [1, 3],
    tether: [2, 3],
    void: [3, 3],
    vortex: [4, 3],
    time: [5, 3],
    forge: [6, 3],
    twin_spark: [7, 3]
  };

  const ICON_GLYPHS = {
    crown: "♛",
    sword: "⚔",
    shield: "🛡",
    crit: "✦",
    blood: "🩸",
    bow: "🏹",
    speed: "»",
    fire: "🔥",
    lightning: "⚡",
    dagger: "🗡",
    poison: "☣",
    hammer: "🔨",
    staff: "⚚",
    spells: "✧",
    spark: "✶",
    potion: "⚗",
    mana: "◈"
  };

  const QUICK_SEARCH_CHIPS = [
    { label: "Cyclone", q: "cyclone" },
    { label: "Błysk", q: "błysk" },
    { label: "Balista", q: "balist" },
    { label: "Osobliwość", q: "osobliwość" },
    { label: "Piorun", q: "piorun" },
    { label: "Kryt", q: "kryt" },
    { label: "Mana", q: "mana" }
  ];

  const SECTOR_JUMP_ORDER = [
    "core", "sword", "bow", "daggers", "warhammer", "staff",
    "archmage", "fortress", "fury", "alchemy", "elements", "mastery"
  ];

  function renderNodeIconHtml(iconKey, size = 24) {
    const pos = ICON_SPRITE_POS[iconKey] || ICON_SPRITE_POS.star;
    const bx = (pos[0] / 7) * 100;
    const by = (pos[1] / 3) * 100;
    return `<span class="st-ico-tile" aria-hidden="true" style="display:inline-block;width:${size}px;height:${size}px;background-image:url('img/ui/v3/skill_tree_icons_sheet.png');background-size:800% 400%;background-position:${bx.toFixed(3)}% ${by.toFixed(3)}%;background-repeat:no-repeat;vertical-align:middle;flex-shrink:0;"></span>`;
  }

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function formatRichNodeDesc(desc) {
    let html = escHtml(desc || "");
    // Podświetl liczby, procenty i mnożniki
    html = html.replace(/([+-]?\d+(?:[.,]\d+)?(?:%|×|x|s|\/s|px| pkt)?)/g, '<strong class="st-kw st-kw-num">$1</strong>');
    const kwRules = [
      { re: /\b(Krwawieni[aeu]?|Krwaw\w*|Krwi[aę]?|Krwawy\w*)\b/gi, cls: "st-kw-blood" },
      { re: /\b(Podpaleni[aeu]?|Ognia|Ognist\w*|Kataklizm\w*|Supernow\w*)\b/gi, cls: "st-kw-fire" },
      { re: /\b(Mr[oó]z\w*|Lodow\w*|Zamro\w*)\b/gi, cls: "st-kw-cold" },
      { re: /\b(Porażeni[aeu]?|Błyskawic\w*|Piorun\w*)\b/gi, cls: "st-kw-shock" },
      { re: /\b(Trucizn\w*|Jadu|Toksyczn\w*|Alchemi\w*|Mikstur\w*)\b/gi, cls: "st-kw-poison" },
      { re: /\b(Man[ayę]|Arcymag\w*|Rezerwuar\w*|Przeciążeni\w*)\b/gi, cls: "st-kw-mana" },
      { re: /\b(Krytyk\w*|Krytyczn\w*|Kryt\w*|Szklanego Boga)\b/gi, cls: "st-kw-crit" },
      { re: /\b(Pancerz\w*|Barier\w*|Parad[ayę]|Twierdz\w*|Bastion\w*|Odwet\w*)\b/gi, cls: "st-kw-def" },
      { re: /\b(Boss\w*|Elit\w*|Dobicie|Monolit\w*|Reakcj\w*)\b/gi, cls: "st-kw-gold" }
    ];
    for (const r of kwRules) {
      html = html.replace(r.re, `<strong class="st-kw ${r.cls}">$1</strong>`);
    }
    html = html.replace(/\b(ZYSK:)/g, '<strong class="st-kw st-kw-poison">$1</strong>');
    html = html.replace(/\b(KOSZT:)/g, '<strong class="st-kw st-kw-blood">$1</strong>');
    html = html.replace(/\b(STYL [A-ZĄĆĘŁŃÓŚŹŻ]+ \(1 z [34]\)|PAKT ZASOBÓW|DOKTRYNA KRYTYKA)/g, '<strong class="st-kw st-kw-gold">$1</strong>');
    return html;
  }

  function getSectorAnchor(sectorId) {
    if (!sectorId || sectorId === "core") return { x: 0, y: 0, zoom: 0.48 };
    const nodes = (CATALOG.list || []).filter((n) => n.sector === sectorId);
    if (!nodes.length) return { x: 0, y: 0, zoom: 0.48 };
    let sx = 0, sy = 0;
    for (const n of nodes) { sx += n.x; sy += n.y; }
    return {
      x: Math.round(sx / nodes.length),
      y: Math.round(sy / nodes.length),
      zoom: 0.62
    };
  }

  function computeNodeDeltaPreview(engine, nodeId) {
    const node = CATALOG.nodes && CATALOG.nodes[nodeId];
    if (!engine || !node || !Tree) return null;

    const activeWeapon = engine.equipment?.weapon?.weaponClass || engine.starterWeaponClass || "sword";
    const allocatedSet = Tree.toAllocatedSet(engine.allocatedNodes);
    const isAllocated = allocatedSet.has(nodeId);
    const isStart = nodeId === CATALOG.startId;
    const inactiveWeapon = Boolean(node.weaponClass && node.weaponClass !== activeWeapon);
    const exclusiveConflict = (!isAllocated && Tree.getExclusiveConflict)
      ? Tree.getExclusiveConflict(allocatedSet, nodeId)
      : null;

    let action = "start";
    let path = [];
    let pointCost = 0;
    let goldCost = 0;
    let canExecute = false;
    let reason = null;
    let simulatedNodes = null;

    if (isStart) {
      action = "start";
      reason = "Centralny punkt początkowy całego Drzewka.";
    } else if (isAllocated) {
      const chk = Tree.canDeallocateNode(engine.allocatedNodes, nodeId);
      goldCost = inactiveWeapon ? 0 : Tree.getRespecCost(engine.level || 1, 1);
      if (!chk.ok) {
        action = "blocked";
        reason = chk.reason;
      } else {
        action = "deallocate";
        canExecute = (engine.gold || 0) >= goldCost;
        if (!canExecute) reason = `Wymagane ${goldCost} złota (masz ${engine.gold || 0}).`;
        simulatedNodes = Array.from(allocatedSet).filter((id) => id !== nodeId);
      }
    } else if (exclusiveConflict) {
      action = "blocked";
      const grpLbl = (CATALOG.exclusiveGroups && CATALOG.exclusiveGroups[exclusiveConflict.exclusiveGroup]) || "Styl";
      reason = `Wyklucza się z aktywnym: «${exclusiveConflict.name}» (${grpLbl}). Cofnij go najpierw!`;
    } else {
      const sp = Tree.findShortestPath(engine.allocatedNodes, nodeId);
      action = "allocate";
      path = sp.ok ? sp.path : [];
      pointCost = sp.ok ? sp.cost : 0;
      canExecute = Boolean(sp.ok && pointCost > 0 && (engine.skillPoints || 0) >= pointCost);
      if (!sp.ok) reason = sp.reason;
      else if ((engine.skillPoints || 0) < pointCost) {
        reason = `Brakuje ${pointCost - (engine.skillPoints || 0)} pkt (wymagane ${pointCost} pkt).`;
      }
      if (sp.ok && path.length > 0) {
        simulatedNodes = [...Array.from(allocatedSet), ...path];
      }
    }

    const deltas = [];
    let beforeDps = 0, afterDps = 0;
    if (simulatedNodes && typeof engine.getHeroStats === "function" && typeof engine.computeBuildDpsReport === "function") {
      const origNodes = engine.allocatedNodes;
      try {
        const curSt = engine.getHeroStats();
        const curRep = engine.computeBuildDpsReport();
        beforeDps = curRep?.totals?.dpsSingle || 0;

        engine.allocatedNodes = simulatedNodes;
        const nextSt = engine.getHeroStats();
        const nextRep = engine.computeBuildDpsReport();
        afterDps = nextRep?.totals?.dpsSingle || 0;

        const pushDelta = (label, cur, nxt, suffix = "", digits = 0, invertGood = false) => {
          const diff = Number((nxt - cur).toFixed(digits));
          if (Math.abs(diff) < (digits > 0 ? 0.05 : 1)) return;
          deltas.push({
            label,
            delta: diff,
            suffix,
            good: invertGood ? diff < 0 : diff > 0
          });
        };

        pushDelta("Łączny DPS (Boss)", curRep?.totals?.dpsSingle || 0, nextRep?.totals?.dpsSingle || 0, "/s", 0);
        pushDelta("Łączny DPS (Horda)", curRep?.totals?.dpsAoe || 0, nextRep?.totals?.dpsAoe || 0, "/s", 0);
        pushDelta("DPS Broni", curRep?.weapon?.dpsSingle || 0, nextRep?.weapon?.dpsSingle || 0, "/s", 0);
        pushDelta("DPS Zaklęć", curRep?.totals?.spellsSingle || 0, nextRep?.totals?.spellsSingle || 0, "/s", 0);
        pushDelta("Maks. Życie", curSt.maxHp || 0, nextSt.maxHp || 0, " HP", 0);
        pushDelta("Maks. Mana", curSt.maxMana || 0, nextSt.maxMana || 0, " MP", 0);
        pushDelta("Regen. Many", curSt.manaRegen || 0, nextSt.manaRegen || 0, "/s", 1);
        pushDelta("Szansa na Kryt", (curSt.critChance || 0) * 100, (nextSt.critChance || 0) * 100, "%", 1);
        pushDelta("Obr. Krytyczne", (curSt.critMult || 1.5) * 100, (nextSt.critMult || 1.5) * 100, "%", 0);
        pushDelta("Redukcja Pancerza", (curSt.dmgReduction || 0) * 100, (nextSt.dmgReduction || 0) * 100, "%", 1);
        pushDelta("Szybkość Ruchu", curSt.moveSpeed || 0, nextSt.moveSpeed || 0, "", 0);
        pushDelta("Otrzymywane Obr.", (curSt.dmgTakenMul || 1) * 100, (nextSt.dmgTakenMul || 1) * 100, "%", 0, true);
      } finally {
        engine.allocatedNodes = origNodes;
      }
    }

    return {
      node,
      isStart,
      isAllocated,
      inactiveWeapon,
      activeWeapon,
      action,
      path,
      pointCost,
      goldCost,
      canExecute,
      reason,
      beforeDps,
      afterDps,
      deltas
    };
  }

  let _activeInstance = null;

  function unmount() {
    if (!_activeInstance) return;
    _activeInstance.destroy();
    _activeInstance = null;
  }

  function mount(box, app) {
    unmount();
    if (!box || !app || !app.engine || !Tree) return null;

    const eng = app.engine;
    const activeWeapon = eng.equipment?.weapon?.weaponClass || eng.starterWeaponClass || "sword";

    // Zachowaj stan kamery i wyszukiwania w ramach sesji na instancji app
    if (!app._skillTreeView) {
      app._skillTreeView = {
        camX: 0,
        camY: 0,
        targetCamX: 0,
        targetCamY: 0,
        zoom: 0.46,
        targetZoom: 0.46,
        searchQuery: "",
        selectedId: "start"
      };
    }
    const view = app._skillTreeView;

    let hoveredId = null;
    let hoverPathSet = new Set();
    let hoverEdgeSet = new Set();
    let searchMatchSet = new Set();
    let searchMatchList = [];
    let isDragging = false;
    let dragMoved = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragCamStartX = 0;
    let dragCamStartY = 0;
    let rafId = null;
    let destroyed = false;
    let animTime = 0;
    const bursts = [];

    // Załaduj arkusze PNG Drzewka (gniazda + P6.33 tło konstelacji + P6.34 ikony 8×3 + P6.35 wybuch odblokowania 6×1)
    const socketsImg = typeof Image !== "undefined" ? new Image() : null;
    let socketsReady = false;
    if (socketsImg) {
      socketsImg.onload = () => { socketsReady = true; };
      socketsImg.src = SOCKETS_SHEET_URL;
    }
    const bgConstellationImg = typeof Image !== "undefined" ? new Image() : null;
    let bgConstellationReady = false;
    if (bgConstellationImg) {
      bgConstellationImg.onload = () => { bgConstellationReady = true; };
      bgConstellationImg.src = "img/ui/v3/skill_tree_constellation_bg.png";
    }
    const iconsSheetImg = typeof Image !== "undefined" ? new Image() : null;
    let iconsSheetReady = false;
    if (iconsSheetImg) {
      iconsSheetImg.onload = () => { iconsSheetReady = true; };
      iconsSheetImg.src = "img/ui/v3/skill_tree_icons_sheet.png";
    }
    const unlockBurstImg = typeof Image !== "undefined" ? new Image() : null;
    let unlockBurstReady = false;
    if (unlockBurstImg) {
      unlockBurstImg.onload = () => { unlockBurstReady = true; };
      unlockBurstImg.src = "img/ui/v3/skill_node_unlock_burst_sheet.png";
    }

    const activeBonus = eng.getSkillTreeBonuses();
    const respecCostAll = eng.getSkillRespecCost(activeBonus.allocatedCount);
    const inactiveCount = (activeBonus.inactiveWeaponNodeIds || []).length;

    const jumpBtnsHtml = SECTOR_JUMP_ORDER.map((secId) => {
      const sec = CATALOG.sectors[secId];
      if (!sec) return "";
      const isMyWeapon = sec.weaponClass && sec.weaponClass === activeWeapon;
      const cls = sec.weaponClass
        ? (isMyWeapon ? "st-jump-btn is-my-weapon" : "st-jump-btn is-other-weapon")
        : "st-jump-btn";
      return `<button type="button" class="${cls}" data-st-jump="${secId}" style="--sec-col:${sec.color}">
        <span class="st-jump-dot" style="background:${sec.color}"></span>
        <span>${escHtml(sec.shortName || sec.name)}</span>
      </button>`;
    }).join("");

    const chipsHtml = QUICK_SEARCH_CHIPS.map((c) =>
      `<button type="button" class="st-chip" data-st-chip="${escHtml(c.q)}">${escHtml(c.label)}</button>`
    ).join("");

    box.innerHTML = `
      <div class="modal-card modal-skill-tree" id="skill-tree-modal">
        <div class="st-header">
          <div class="st-header-left">
            <div class="st-title-wrap">
              <span class="st-title-icon">🌳</span>
              <div>
                <h2 class="st-title">Wielkie Drzewko Run</h2>
                <div class="st-subtitle">${(CATALOG.list || []).length} Węzłów • <span id="st-weapon-badge">${escHtml(WEAPON_LABELS[activeWeapon] || activeWeapon)}</span></div>
              </div>
            </div>
            <div class="st-counters">
              <span class="st-pill st-pill-sp" id="st-sp-count">Pkt: <strong>${eng.skillPoints || 0}</strong></span>
              <span class="st-pill" id="st-alloc-count">Węzły: <strong>${activeBonus.allocatedCount}</strong>/${Math.max(1, (CATALOG.list || []).length - 1)}</span>
              <span class="st-pill st-pill-ks" id="st-ks-count">Keystony: <strong>${activeBonus.activeKeystoneList.length}</strong></span>
            </div>
          </div>

          <div class="st-search-wrap">
            <div class="st-search-box">
              <span class="st-search-ico">🔍</span>
              <input type="text" id="st-search-input" class="st-search-input" value="${escHtml(view.searchQuery)}" placeholder="Szukaj: kryt, mana, parada, salwa, cyclone..." autocomplete="off" />
              <span class="st-search-count" id="st-search-count"></span>
              <button type="button" id="st-search-clear" class="st-search-clear" title="Wyczyść wyszukiwanie">✕</button>
            </div>
            <div class="st-chips-row">${chipsHtml}</div>
          </div>

          <div class="st-header-actions">
            <button type="button" class="st-forged-btn st-btn-refund ${inactiveCount > 0 ? "" : "hidden"}" id="st-btn-refund-weapon" style="background-image:url('${BTN_FRAME_URL}')" title="Zwróć za darmo wszystkie odblokowane węzły innych broni">
              Zwrot Broni (+${inactiveCount} • 0g)
            </button>
            <button type="button" class="st-forged-btn st-btn-respec" id="st-btn-respec" style="background-image:url('${BTN_FRAME_URL}')" title="Cofnij wszystkie węzły Drzewka (darmowe do Poz. 14!)">
              ${respecCostAll === 0 ? "Reset (DARMOWY)" : `Reset (${respecCostAll}g)`}
            </button>
            <button type="button" class="modal-close" id="st-btn-close" title="Zamknij Drzewko [ESC / T]">✕</button>
          </div>
        </div>

        <div class="st-jump-bar" id="st-jump-bar">
          <div class="st-jump-pills">
            <span class="st-jump-lbl">Skrzydła:</span>
            ${jumpBtnsHtml}
          </div>
          <div class="st-zoom-ctrls">
            <button type="button" class="st-mini-btn" id="st-zoom-out" title="Oddal">−</button>
            <span class="st-zoom-val" id="st-zoom-val">${Math.round(view.zoom * 100)}%</span>
            <button type="button" class="st-mini-btn" id="st-zoom-in" title="Przybliż">+</button>
            <button type="button" class="st-mini-btn" id="st-zoom-center" title="Wyśrodkuj na Sercu Run">⌖</button>
          </div>
        </div>

        <div class="st-body">
          <div class="st-canvas-stage" id="st-canvas-stage">
            <canvas id="skill-tree-canvas"></canvas>
            <div class="st-hover-tooltip hidden" id="st-hover-tooltip" role="tooltip" aria-hidden="true"></div>
            <div class="st-canvas-legend">
              <span><strong>LPM</strong> Odblokuj ścieżkę</span>
              <span>•</span>
              <span><strong>PPM / Shift+LPM</strong> Cofnij węzeł</span>
              <span>•</span>
              <span><strong>Przeciągnij</strong> Przesuń</span>
              <span>•</span>
              <span><strong>Kółko</strong> Przybliż</span>
            </div>
          </div>

          <aside class="st-inspector" id="st-inspector"></aside>
        </div>
      </div>
    `;

    const canvas = box.querySelector("#skill-tree-canvas");
    const stage = box.querySelector("#st-canvas-stage");
    const hoverTipEl = box.querySelector("#st-hover-tooltip");
    const ctx = canvas ? canvas.getContext("2d") : null;
    const searchInput = box.querySelector("#st-search-input");
    const searchCountEl = box.querySelector("#st-search-count");
    const inspectorEl = box.querySelector("#st-inspector");

    function updateSearchState(q) {
      view.searchQuery = String(q || "");
      searchMatchList = eng.searchSkillTree(view.searchQuery);
      searchMatchSet = new Set(searchMatchList);
      if (searchCountEl) {
        if (!view.searchQuery.trim()) {
          searchCountEl.textContent = "";
          searchCountEl.classList.remove("has-matches", "no-matches");
        } else {
          searchCountEl.textContent = `${searchMatchList.length}`;
          searchCountEl.classList.toggle("has-matches", searchMatchList.length > 0);
          searchCountEl.classList.toggle("no-matches", searchMatchList.length === 0);
        }
      }
    }

    function updateHeaderCounters() {
      const tb = eng.getSkillTreeBonuses();
      const spEl = box.querySelector("#st-sp-count");
      const alEl = box.querySelector("#st-alloc-count");
      const ksEl = box.querySelector("#st-ks-count");
      if (spEl) spEl.innerHTML = `Pkt: <strong>${eng.skillPoints || 0}</strong>`;
      if (alEl) alEl.innerHTML = `Węzły: <strong>${tb.allocatedCount}</strong>/${Math.max(1, (CATALOG.list || []).length - 1)}`;
      if (ksEl) ksEl.innerHTML = `Keystony: <strong>${tb.activeKeystoneList.length}</strong>`;

      const cost = eng.getSkillRespecCost(tb.allocatedCount);
      const respecBtn = box.querySelector("#st-btn-respec");
      if (respecBtn) {
        respecBtn.textContent = cost === 0 ? "Reset (DARMOWY)" : `Reset (${cost}g)`;
        respecBtn.disabled = tb.allocatedCount <= 0;
      }
      const inact = (tb.inactiveWeaponNodeIds || []).length;
      const refBtn = box.querySelector("#st-btn-refund-weapon");
      if (refBtn) {
        refBtn.classList.toggle("hidden", inact <= 0);
        refBtn.textContent = `Zwrot Broni (+${inact} • 0g)`;
      }
    }

    function computeHoverPath(nodeId) {
      hoverPathSet = new Set();
      hoverEdgeSet = new Set();
      if (!nodeId || !CATALOG.nodes[nodeId]) return;
      const allocSet = Tree.toAllocatedSet(eng.allocatedNodes);
      if (allocSet.has(nodeId)) return;
      const sp = Tree.findShortestPath(eng.allocatedNodes, nodeId);
      if (!sp.ok || !sp.path.length) return;
      for (const id of sp.path) hoverPathSet.add(id);

      // Odtwórz krawędzie wzdłuż najkrótszej ścieżki
      const prevSet = new Set(allocSet);
      for (const id of sp.path) {
        const nbrs = (CATALOG.adjacency && CATALOG.adjacency[id]) || [];
        const parent = nbrs.find((n) => prevSet.has(n));
        if (parent) {
          const k = parent < id ? `${parent}|${id}` : `${id}|${parent}`;
          hoverEdgeSet.add(k);
        }
        prevSet.add(id);
      }
    }

    function renderInspector() {
      if (!inspectorEl) return;
      const targetId = hoveredId || view.selectedId || "start";
      const preview = computeNodeDeltaPreview(eng, targetId);
      const tb = eng.getSkillTreeBonuses();

      let bodyHtml = "";
      if (preview) {
        const n = preview.node;
        const sec = CATALOG.sectors[n.sector] || CATALOG.sectors.core;
        const typeLbl = TYPE_LABELS[n.type] || "Węzeł";
        const badgeCls = `st-type-badge st-type-${n.type}`;
        const statusBadge = preview.isAllocated
          ? `<span class="st-status-pill is-owned">✓ Odblokowany</span>`
          : preview.action === "blocked"
            ? `<span class="st-status-pill is-bad">🔒 Wykluczony</span>`
            : (preview.pointCost === 1
              ? `<span class="st-status-pill is-reach">Dostępny (1 pkt)</span>`
              : `<span class="st-status-pill is-path">Ścieżka: ${preview.pointCost} pkt</span>`);

        const weaponWarn = preview.inactiveWeapon
          ? `<div class="st-weapon-warn">⚠ Węzeł dla klasy <strong>${escHtml(WEAPON_LABELS[n.weaponClass] || n.weaponClass)}</strong> — nieaktywny dla obecnej broni (${escHtml(WEAPON_LABELS[preview.activeWeapon] || preview.activeWeapon)}). Zwrot jest zawsze darmowy (0g)!</div>`
          : "";

        const deltasHtml = preview.deltas.length > 0
          ? `<div class="st-deltas-box">
              <div class="st-deltas-title">Podgląd zmiany builda na żywo${preview.pointCost > 1 ? ` (cała ścieżka ${preview.pointCost} pkt)` : ""}:</div>
              <div class="st-deltas-grid">
                ${preview.deltas.map((d) => {
                  const sign = d.delta > 0 ? "+" : "";
                  return `<div class="st-delta-row ${d.good ? "is-good" : "is-bad"}">
                    <span>${escHtml(d.label)}</span>
                    <strong>${sign}${d.delta}${escHtml(d.suffix)}</strong>
                  </div>`;
                }).join("")}
              </div>
            </div>`
          : (preview.isStart
            ? `<div class="st-deltas-empty">Wybierz dowolny węzeł na pajęczynie, aby zobaczyć podgląd ścieżki i zmianę DPS na żywo.</div>`
            : `<div class="st-deltas-empty">${preview.inactiveWeapon ? "Brak zmiany DPS (inna klasa broni)." : "Efekt sytuacyjny / mechaniczny aktywny w walce."}</div>`);

        let actionHtml = "";
        if (preview.action === "allocate") {
          const lbl = preview.pointCost <= 1 ? "Odblokuj węzeł (−1 pkt)" : `Odblokuj ścieżkę (−${preview.pointCost} pkt)`;
          actionHtml = `<button type="button" class="st-action-btn is-alloc" data-st-action="allocate" data-node-id="${n.id}" ${preview.canExecute ? "" : "disabled"}>${lbl}</button>`;
        } else if (preview.action === "deallocate") {
          const costTxt = preview.goldCost > 0 ? ` (${preview.goldCost}g)` : " (DARMOWE)";
          actionHtml = `<button type="button" class="st-action-btn is-dealloc" data-st-action="deallocate" data-node-id="${n.id}" ${preview.canExecute ? "" : "disabled"}>Cofnij węzeł (+1 pkt)${costTxt}</button>`;
        } else if (preview.action === "blocked") {
          actionHtml = `<div class="st-reason-warn">🔒 ${escHtml(preview.reason)}</div>`;
        }
        const reasonHtml = (preview.reason && preview.action !== "blocked" && preview.action !== "start")
          ? `<div class="st-reason-warn">${escHtml(preview.reason)}</div>`
          : "";

        bodyHtml = `
          <div class="st-insp-card st-insp-${n.type}" style="--node-col:${n.color}">
            <div class="st-insp-top">
              <span class="st-insp-glyph" style="border-color:${n.color};color:${n.color}">${renderNodeIconHtml(n.icon, 28)}</span>
              <div class="st-insp-head">
                <div class="st-insp-badges">
                  <span class="${badgeCls}">${escHtml(typeLbl)}</span>
                  ${statusBadge}
                </div>
                <h3 class="st-insp-name">${escHtml(n.name)}</h3>
                <div class="st-insp-sector" style="color:${sec.color}">${escHtml(sec.name)}</div>
              </div>
            </div>
            ${weaponWarn}
            <div class="st-insp-desc">${formatRichNodeDesc(n.desc)}</div>
            ${deltasHtml}
            <div class="st-insp-actions">
              ${actionHtml}
              ${reasonHtml}
            </div>
          </div>
        `;
      }

      const activeKsHtml = tb.activeKeystoneList.length > 0
        ? tb.activeKeystoneList.map((k) =>
            `<button type="button" class="st-ks-pill" data-st-focus="${k.id}" style="--ks-col:${k.color}">
              ${renderNodeIconHtml(k.icon, 16)}
              <span>${escHtml(k.name)}</span>
            </button>`
          ).join("")
        : `<div class="st-ks-empty">Brak aktywnych Kamieni Milowych. Wybierz 1 z 4 Stylów swojej broni lub Keystone uniwersalny na krańcach konstelacji!</div>`;

      inspectorEl.innerHTML = `
        ${bodyHtml}
        <div class="st-ks-section">
          <div class="st-ks-title">✦ Aktywne Kamienie Milowe (${tb.activeKeystoneList.length})</div>
          <div class="st-ks-list">${activeKsHtml}</div>
        </div>
      `;
    }

    function focusNode(nodeId, targetZoom = 1.02) {
      const n = CATALOG.nodes[nodeId];
      if (!n) return;
      view.selectedId = nodeId;
      view.targetCamX = n.x;
      view.targetCamY = n.y;
      view.targetZoom = clamp(targetZoom, 0.42, 1.65);
      computeHoverPath(nodeId);
      renderInspector();
    }

    function executeNodeAction(nodeId, forceDeallocate = false) {
      const n = CATALOG.nodes[nodeId];
      if (!n || nodeId === CATALOG.startId) return;
      const allocSet = Tree.toAllocatedSet(eng.allocatedNodes);
      const isOwned = allocSet.has(nodeId);

      if (isOwned || forceDeallocate) {
        if (!isOwned) return;
        const res = eng.deallocateSkillNode(nodeId);
        if (res.ok) {
          bursts.push({ x: n.x, y: n.y, color: "#94a3b8", life: 0.45, maxLife: 0.45, maxR: 54 });
          app.showToast(`Cofnięto: ${n.name} (+1 pkt${res.cost > 0 ? `, −${res.cost}g` : ""})`, "rune", "#cbd5e1");
        } else {
          app.showToast(res.reason || "Nie można cofnąć węzła.", "warning", "#fb7185");
        }
      } else {
        const res = eng.allocateSkillPathTo(nodeId);
        if (res.ok) {
          for (const id of res.path || [nodeId]) {
            const pn = CATALOG.nodes[id];
            if (pn) {
              bursts.push({
                x: pn.x,
                y: pn.y,
                color: pn.type === "keystone" ? "#fb7185" : "#facc15",
                life: pn.type === "keystone" ? 0.85 : 0.55,
                maxLife: pn.type === "keystone" ? 0.85 : 0.55,
                maxR: pn.type === "keystone" ? 95 : 58
              });
            }
          }
          const unlockedKs = (res.path || []).find((id) => CATALOG.nodes[id]?.type === "keystone");
          if (unlockedKs) {
            app.showToast(`♛ Odblokowano Kamień Milowy: ${CATALOG.nodes[unlockedKs].name}!`, "crown", "#facc15");
          } else {
            app.showToast(`Odblokowano: ${n.name} (−${res.cost} pkt)`, "xp", "#4ade80");
          }
        } else {
          app.showToast(res.reason || "Nie można odblokować węzła.", "warning", "#fb7185");
        }
      }

      view.selectedId = nodeId;
      computeHoverPath(hoveredId || view.selectedId);
      updateHeaderCounters();
      renderInspector();
      if (hoveredId) renderHoverTooltip(hoveredId, lastHoverClientSx, lastHoverClientSy);
      app.updateHud();
    }

    function resizeCanvas() {
      if (!canvas || !stage) return;
      const rect = stage.getBoundingClientRect();
      const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(260, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
      }
      canvas._cssW = w;
      canvas._cssH = h;
      canvas._dpr = dpr;
    }

    function screenToWorld(sx, sy) {
      const w = (canvas && canvas._cssW) || 800;
      const h = (canvas && canvas._cssH) || 560;
      return {
        x: (sx - w * 0.5) / view.zoom + view.camX,
        y: (sy - h * 0.5) / view.zoom + view.camY
      };
    }

    function hitTestNode(wx, wy) {
      let best = null;
      let bestD = Infinity;
      for (const n of CATALOG.list) {
        const hitR = (NODE_RADII[n.type] || 18) + 8;
        const d = Math.hypot(wx - n.x, wy - n.y);
        if (d <= hitR && d < bestD) {
          bestD = d;
          best = n;
        }
      }
      return best;
    }

    function drawFrame() {
      if (destroyed || !ctx || !canvas) return;
      animTime += 1 / 60;
      resizeCanvas();

      // Płynny lerp kamery i zoomu
      view.camX += (view.targetCamX - view.camX) * 0.18;
      view.camY += (view.targetCamY - view.camY) * 0.18;
      view.zoom += (view.targetZoom - view.zoom) * 0.18;
      const zoomLbl = box.querySelector("#st-zoom-val");
      if (zoomLbl) zoomLbl.textContent = `${Math.round(view.zoom * 100)}%`;

      const w = canvas._cssW || 800;
      const h = canvas._cssH || 560;
      const dpr = canvas._dpr || 1;
      const allocSet = Tree.toAllocatedSet(eng.allocatedNodes);
      const curWeapon = eng.equipment?.weapon?.weaponClass || eng.starterWeaponClass || "sword";
      const hasSearch = Boolean(view.searchQuery.trim());

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Głębokie gotyckie tło sanktuarium runicznego + P6.33 PNG tło konstelacji (0 shadowBlur!)
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      bg.addColorStop(0, "#191525");
      bg.addColorStop(0.55, "#0d0b16");
      bg.addColorStop(1, "#06050b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      if (bgConstellationReady && bgConstellationImg && bgConstellationImg.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = 0.42;
        const scaleBg = Math.max(w / bgConstellationImg.naturalWidth, h / bgConstellationImg.naturalHeight);
        const bw = bgConstellationImg.naturalWidth * scaleBg;
        const bh = bgConstellationImg.naturalHeight * scaleBg;
        ctx.drawImage(bgConstellationImg, (w - bw) * 0.5, (h - bh) * 0.5, bw, bh);
        ctx.restore();
      }

      // Transformacja świata Drzewka
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(view.zoom, view.zoom);
      ctx.translate(-view.camX, -view.camY);

      // 2. Organiczna mapa 3 Wielkich Magistral + Obwodnicy Środkowej + bezkolizyjne etykiety konstelacji
      ctx.save();
      // Subtelny pierścień Obwodnicy Środkowej (r = 390) + Serca Run (r = 125)
      const guideRings = [125, 390, 825];
      for (let i = 0; i < guideRings.length; i++) {
        ctx.strokeStyle = i === 1 ? "rgba(250, 204, 21, 0.11)" : "rgba(148, 163, 184, 0.055)";
        ctx.lineWidth = i === 1 ? 2.2 : 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, guideRings[i], 0, Math.PI * 2);
        ctx.stroke();
      }
      // 3 promienie Wielkich Magistral (Szlak Stali -150°, Szlak Cienia -30°, Szlak Eteru +90°)
      const mainHighways = [
        { deg: -150, col: "rgba(245, 158, 11, 0.14)" },
        { deg: -30, col: "rgba(251, 113, 133, 0.14)" },
        { deg: 90, col: "rgba(56, 189, 248, 0.14)" }
      ];
      for (const mh of mainHighways) {
        const a = (mh.deg * Math.PI) / 180;
        ctx.strokeStyle = mh.col;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 56, Math.sin(a) * 56);
        ctx.lineTo(Math.cos(a) * 420, Math.sin(a) * 420);
        ctx.stroke();
      }
      // Bezkolizyjne etykiety wszystkich konstelacji (z CATALOG.sectorLabelAnchors, >=150px od węzłów!)
      const anchors = CATALOG.sectorLabelAnchors || {};
      for (const sec of Object.values(CATALOG.sectors)) {
        const anc = anchors[sec.id];
        if (!anc) continue;
        const lx = anc.x;
        const ly = anc.y;
        const align = anc.align || "center";
        ctx.font = "700 22px Cinzel, Georgia, serif";
        ctx.textAlign = align;
        ctx.textBaseline = "middle";
        const titleTxt = sec.name.toUpperCase();
        const tw = ctx.measureText(titleTxt).width;
        const isInactiveSec = sec.weaponClass && sec.weaponClass !== curWeapon;
        const boxX = align === "left" ? lx - 12 : (align === "right" ? lx - tw - 12 : lx - tw * 0.5 - 12);
        ctx.globalAlpha = isInactiveSec ? 0.42 : 0.92;
        ctx.fillStyle = "rgba(8, 10, 18, 0.82)";
        ctx.fillRect(boxX, ly - 17, tw + 24, 34);
        ctx.strokeStyle = isInactiveSec ? "rgba(148, 163, 184, 0.24)" : (sec.color || "#facc15");
        ctx.lineWidth = 1.4;
        ctx.strokeRect(boxX, ly - 17, tw + 24, 34);
        ctx.fillStyle = sec.color || "#facc15";
        ctx.fillText(titleTxt, lx, ly + 1);
      }
      ctx.restore();

      // 3. Krawędzie grafu (233 połączenia)
      const pulse = 0.65 + Math.sin(animTime * 4.2) * 0.35;
      for (const [aId, bId] of CATALOG.edges) {
        const a = CATALOG.nodes[aId];
        const b = CATALOG.nodes[bId];
        if (!a || !b) continue;
        const k = aId < bId ? `${aId}|${bId}` : `${bId}|${aId}`;
        const bothOwned = allocSet.has(aId) && allocSet.has(bId);
        const onHoverPath = hoverEdgeSet.has(k);
        const oneOwned = allocSet.has(aId) || allocSet.has(bId);

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        if (bothOwned) {
          ctx.strokeStyle = "rgba(250, 204, 21, 0.28)";
          ctx.lineWidth = 9;
          ctx.stroke();
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 3.6;
          ctx.stroke();
        } else if (onHoverPath) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${(0.35 + pulse * 0.45).toFixed(2)})`;
          ctx.lineWidth = 8;
          ctx.stroke();
          ctx.strokeStyle = "#7dd3fc";
          ctx.lineWidth = 3.2;
          ctx.stroke();
        } else {
          ctx.strokeStyle = oneOwned ? "rgba(148, 163, 184, 0.48)" : "rgba(71, 85, 105, 0.32)";
          ctx.lineWidth = oneOwned ? 2.6 : 2.0;
          ctx.stroke();
        }
      }

      // 4. Rozbłyski alokacji (P6.35 6-klatkowy arkusz PNG!)
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life -= 1 / 60;
        if (b.life <= 0) { bursts.splice(i, 1); continue; }
        const p = 1 - b.life / b.maxLife;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        if (unlockBurstReady && unlockBurstImg && unlockBurstImg.naturalWidth > 0) {
          const fIdx = Math.min(5, Math.floor(p * 6));
          const fw = unlockBurstImg.naturalWidth / 6;
          const sz = (b.maxR || 76) * 2.1;
          ctx.globalAlpha = (1 - p * 0.35) * 0.95;
          ctx.drawImage(unlockBurstImg, fIdx * fw, 0, fw, unlockBurstImg.naturalHeight, b.x - sz * 0.5, b.y - sz * 0.5, sz, sz);
        } else {
          ctx.strokeStyle = b.color;
          ctx.globalAlpha = (1 - p) * 0.85;
          ctx.lineWidth = 4 * (1 - p) + 1;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 16 + b.maxR * p, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. Wszystkie 150 węzłów (kute gniazda PNG + glif + podświetlenie wyszukiwarki!)
      for (const n of CATALOG.list) {
        const rad = NODE_RADII[n.type] || 17;
        const owned = allocSet.has(n.id);
        const onPath = hoverPathSet.has(n.id);
        const isHover = hoveredId === n.id;
        const isSel = view.selectedId === n.id;
        const isMatch = hasSearch && searchMatchSet.has(n.id);
        const isDimmed = hasSearch && !isMatch && !isHover;
        const isInactiveWep = Boolean(n.weaponClass && n.weaponClass !== curWeapon);
        const isLockedExclusive = Boolean(!owned && Tree.getExclusiveConflict && Tree.getExclusiveConflict(allocSet, n.id));

        ctx.save();
        ctx.globalAlpha = isDimmed ? 0.22 : (isLockedExclusive && !isHover ? 0.36 : (isInactiveWep && !owned && !isHover ? 0.52 : 1.0));

        // Poświata radialna za aktywnym / podglądanym / wyszukanym węzłem (0 shadowBlur!)
        if (owned || onPath || isHover || isMatch) {
          const glowCol = isMatch
            ? "rgba(250, 204, 21, 0.48)"
            : owned
              ? (n.type === "keystone" ? "rgba(251, 113, 133, 0.44)" : "rgba(250, 204, 21, 0.34)")
              : "rgba(56, 189, 248, 0.36)";
          const gr = rad * (isMatch ? (2.0 + Math.sin(animTime * 8) * 0.25) : 1.75);
          const g = ctx.createRadialGradient(n.x, n.y, rad * 0.3, n.x, n.y, gr);
          g.addColorStop(0, glowCol);
          g.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(n.x, n.y, gr, 0, Math.PI * 2);
          ctx.fill();
        }

        // Tło wnętrza gniazda
        ctx.fillStyle = owned
          ? (n.type === "keystone" ? "#3b1020" : n.type === "start" ? "#1e293b" : "#292014")
          : onPath
            ? "#0c2538"
            : "#11131d";
        ctx.beginPath();
        ctx.arc(n.x, n.y, rad * 0.86, 0, Math.PI * 2);
        ctx.fill();

        // Wygenerowana kuta ramka PNG (4×1 sheet 512×128, każda klatka 128×128)
        if (socketsReady && socketsImg) {
          const colIdx = SOCKET_COL[n.type] !== undefined ? SOCKET_COL[n.type] : 0;
          const drawSize = rad * 2.48;
          ctx.drawImage(
            socketsImg,
            colIdx * 128, 0, 128, 128,
            n.x - drawSize * 0.5, n.y - drawSize * 0.5, drawSize, drawSize
          );
        } else {
          ctx.strokeStyle = owned ? "#facc15" : (n.color || "#94a3b8");
          ctx.lineWidth = n.type === "keystone" ? 3.5 : 2.2;
          ctx.beginPath();
          ctx.arc(n.x, n.y, rad, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Złota obwódka stanu (aktywny / wybrany / ścieżka / wyszukiwarka)
        if (isMatch) {
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 3.5 + Math.sin(animTime * 9) * 1.2;
          ctx.beginPath();
          ctx.arc(n.x, n.y, rad + 6, 0, Math.PI * 2);
          ctx.stroke();
        } else if (isHover || isSel) {
          ctx.strokeStyle = isHover ? "#38bdf8" : "#facc15";
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(n.x, n.y, rad + 4, 0, Math.PI * 2);
          ctx.stroke();
        } else if (owned && n.id !== "start") {
          ctx.strokeStyle = n.type === "keystone" ? "#fb7185" : "#facc15";
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(n.x, n.y, rad + 1.5, 0, Math.PI * 2);
          ctx.stroke();
        }

        // P6.34: Wygenerowana ikona PNG w centrum gniazda (8×3 sheet, kłódka [6,2] dla wykluczonego stylu!)
        const sprKey = isLockedExclusive ? "lock" : (n.icon || "star");
        const sprPos = ICON_SPRITE_POS[sprKey] || ICON_SPRITE_POS.star;
        if (iconsSheetReady && iconsSheetImg && iconsSheetImg.naturalWidth > 0 && sprPos) {
          const fw = iconsSheetImg.naturalWidth / 8;
          const fh = iconsSheetImg.naturalHeight / 4;
          const icoSz = rad * 1.38;
          ctx.drawImage(iconsSheetImg, sprPos[0] * fw, sprPos[1] * fh, fw, fh, n.x - icoSz * 0.5, n.y - icoSz * 0.5, icoSz, icoSz);
        } else {
          const glyph = isLockedExclusive ? "🔒" : (ICON_GLYPHS[n.icon] || "✦");
          ctx.font = `700 ${Math.round(rad * 0.92)}px Inter, system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = isLockedExclusive ? "#fb7185" : (owned ? "#fef08a" : (onPath ? "#7dd3fc" : (n.color || "#cbd5e1")));
          ctx.fillText(glyph, n.x, n.y + 1);
        }

        // Czytelne podpisy pod Keystonami (zawsze od zoom >= 0.36) i Wybitnymi (od zoom >= 0.72)
        const showLabel = (n.type === "keystone" && view.zoom >= 0.36)
          || (n.type === "notable" && view.zoom >= 0.72)
          || isHover
          || isMatch;
        if (showLabel && n.id !== "start") {
          const fs = n.type === "keystone" ? 13 : 11;
          ctx.font = `${n.type === "keystone" ? "700" : "600"} ${fs}px Inter, system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const tw = ctx.measureText(n.name).width;
          const ly = n.y + rad + 13;
          ctx.fillStyle = "rgba(8, 10, 18, 0.84)";
          ctx.fillRect(n.x - tw * 0.5 - 6, ly - 8, tw + 12, 17);
          ctx.fillStyle = isMatch ? "#fde047" : (owned ? "#fef08a" : (n.type === "keystone" ? "#fda4af" : "#e2e8f0"));
          ctx.fillText(n.name, n.x, ly + 1);
        }

        ctx.restore();
      }

      ctx.restore();
      rafId = typeof requestAnimationFrame === "function" ? requestAnimationFrame(drawFrame) : null;
    }

    let lastHoverClientSx = 0;
    let lastHoverClientSy = 0;

    function hideHoverTooltip() {
      if (!hoverTipEl) return;
      hoverTipEl.classList.add("hidden");
      hoverTipEl.setAttribute("aria-hidden", "true");
    }

    function positionHoverTooltip(sx, sy) {
      if (!hoverTipEl || !stage || hoverTipEl.classList.contains("hidden")) return;
      const sw = stage.clientWidth || 800;
      const sh = stage.clientHeight || 540;
      const tw = hoverTipEl.offsetWidth || 295;
      const th = hoverTipEl.offsetHeight || 160;
      const gap = 18;
      let left = sx + gap;
      if (left + tw > sw - 10) left = sx - tw - gap;
      left = clamp(left, 10, Math.max(10, sw - tw - 10));
      let top = sy - 16;
      if (top + th > sh - 10) top = sh - th - 10;
      top = clamp(top, 10, Math.max(10, sh - th - 10));
      hoverTipEl.style.left = `${Math.round(left)}px`;
      hoverTipEl.style.top = `${Math.round(top)}px`;
    }

    function renderHoverTooltip(nodeId, sx, sy) {
      if (!hoverTipEl) return;
      if (!nodeId || isDragging && dragMoved) {
        hideHoverTooltip();
        return;
      }
      const preview = computeNodeDeltaPreview(eng, nodeId);
      if (!preview) {
        hideHoverTooltip();
        return;
      }
      const n = preview.node;
      const sec = CATALOG.sectors[n.sector] || CATALOG.sectors.core;
      const typeLbl = TYPE_LABELS[n.type] || "Węzeł";
      const statusTxt = preview.isStart
        ? "Punkt startowy"
        : preview.isAllocated
          ? "✓ Odblokowany"
          : preview.action === "blocked"
            ? "🔒 Wykluczony"
            : preview.pointCost === 1
              ? "Dostępny (1 pkt)"
              : `Ścieżka: ${preview.pointCost} pkt`;
      const statusCls = preview.isAllocated ? "is-owned" : preview.action === "blocked" ? "is-bad" : (preview.pointCost === 1 ? "is-reach" : "is-path");

      const topDeltas = preview.deltas.slice(0, 4);
      const deltasHtml = topDeltas.length > 0
        ? `<div class="st-ht-deltas">${topDeltas.map((d) => {
            const sign = d.delta > 0 ? "+" : "";
            return `<span class="st-ht-dpill ${d.good ? "is-good" : "is-bad"}">${escHtml(d.label)}: <strong>${sign}${d.delta}${escHtml(d.suffix)}</strong></span>`;
          }).join("")}</div>`
        : "";

      const wepWarn = preview.inactiveWeapon
        ? `<div class="st-ht-warn">⚠ Wymaga broni: <strong>${escHtml(WEAPON_LABELS[n.weaponClass] || n.weaponClass)}</strong> (zwrot 0g)</div>`
        : "";

      let hintTxt = "";
      if (preview.action === "allocate") {
        hintTxt = preview.canExecute
          ? `LPM: Odblokuj${preview.pointCost > 1 ? ` ścieżkę (−${preview.pointCost} pkt)` : " (−1 pkt)"}`
          : (preview.reason || "Brak punktów");
      } else if (preview.action === "deallocate") {
        hintTxt = `PPM / Shift+LPM: Cofnij (+1 pkt${preview.goldCost > 0 ? `, ${preview.goldCost}g` : ", DARMOWE"})`;
      } else if (preview.action === "blocked") {
        hintTxt = `🔒 ${preview.reason}`;
      }

      hoverTipEl.className = `st-hover-tooltip st-ht-${n.type}`;
      hoverTipEl.setAttribute("aria-hidden", "false");
      hoverTipEl.innerHTML = `
        <div class="st-ht-head">
          <span class="st-ht-glyph" style="border-color:${n.color};color:${n.color}">${renderNodeIconHtml(n.icon, 24)}</span>
          <div class="st-ht-titles">
            <div class="st-ht-badges">
              <span class="st-type-badge st-type-${n.type}">${escHtml(typeLbl)}</span>
              <span class="st-status-pill ${statusCls}">${escHtml(statusTxt)}</span>
            </div>
            <div class="st-ht-name">${escHtml(n.name)}</div>
            <div class="st-ht-sector" style="color:${sec.color}">${escHtml(sec.name)}</div>
          </div>
        </div>
        ${wepWarn}
        <div class="st-ht-desc">${formatRichNodeDesc(n.desc)}</div>
        ${deltasHtml}
        ${hintTxt ? `<div class="st-ht-hint">${escHtml(hintTxt)}</div>` : ""}
      `;
      positionHoverTooltip(sx, sy);
    }

    // --- Zdarzenia myszy (Pan / Zoom / Hover / LPM Pathing / PPM Cofanie) ---
    const onPointerDown = (e) => {
      if (e.button === 2) return; // obsługiwane przez contextmenu
      isDragging = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragCamStartX = view.targetCamX;
      dragCamStartY = view.targetCamY;
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
    };

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      lastHoverClientSx = sx;
      lastHoverClientSy = sy;

      if (isDragging) {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        if (Math.hypot(dx, dy) > 6) dragMoved = true;
        if (dragMoved) {
          hideHoverTooltip();
          view.targetCamX = clamp(dragCamStartX - dx / view.zoom, -1950, 1950);
          view.targetCamY = clamp(dragCamStartY - dy / view.zoom, -1950, 1950);
          view.camX = view.targetCamX;
          view.camY = view.targetCamY;
          return;
        }
      }

      const world = screenToWorld(sx, sy);
      const hit = hitTestNode(world.x, world.y);
      const nextHover = hit ? hit.id : null;
      if (nextHover !== hoveredId) {
        hoveredId = nextHover;
        computeHoverPath(hoveredId || view.selectedId);
        renderInspector();
        renderHoverTooltip(hoveredId, sx, sy);
      } else if (hoveredId) {
        positionHoverTooltip(sx, sy);
      }
      canvas.style.cursor = isDragging && dragMoved ? "grabbing" : (hoveredId ? "pointer" : "grab");
    };

    const onPointerLeave = () => {
      hoveredId = null;
      hideHoverTooltip();
      computeHoverPath(view.selectedId);
      renderInspector();
    };

    const onPointerUp = (e) => {
      if (!isDragging) return;
      isDragging = false;
      if (dragMoved) return;
      const rect = canvas.getBoundingClientRect();
      const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      const hit = hitTestNode(world.x, world.y);
      if (!hit) return;
      view.selectedId = hit.id;
      if (hit.id === CATALOG.startId) {
        renderInspector();
        return;
      }
      executeNodeAction(hit.id, Boolean(e.shiftKey));
    };

    const onContextMenu = (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      const hit = hitTestNode(world.x, world.y);
      if (!hit || hit.id === CATALOG.startId) return;
      executeNodeAction(hit.id, true);
    };

    const onWheel = (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const before = screenToWorld(sx, sy);
      const factor = e.deltaY < 0 ? 1.14 : 0.88;
      const nextZoom = clamp(view.targetZoom * factor, 0.24, 1.85);
      view.targetZoom = nextZoom;
      view.zoom = nextZoom;
      const after = screenToWorld(sx, sy);
      view.targetCamX = clamp(view.camX + (before.x - after.x), -1950, 1950);
      view.targetCamY = clamp(view.camY + (before.y - after.y), -1950, 1950);
      view.camX = view.targetCamX;
      view.camY = view.targetCamY;
    };

    if (canvas) {
      canvas.addEventListener("pointerdown", onPointerDown);
      canvas.addEventListener("pointermove", onPointerMove);
      canvas.addEventListener("pointerup", onPointerUp);
      canvas.addEventListener("pointerleave", onPointerLeave);
      canvas.addEventListener("contextmenu", onContextMenu);
      canvas.addEventListener("wheel", onWheel, { passive: false });
    }

    // --- Zdarzenia nagłówka, wyszukiwarki, skoków i Inspektora ---
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        updateSearchState(searchInput.value);
      });
      searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && searchMatchList.length > 0) {
          e.preventDefault();
          focusNode(searchMatchList[0], 1.02);
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          if (searchInput.value) {
            searchInput.value = "";
            updateSearchState("");
          } else {
            app.closeModals();
          }
        }
      });
    }

    box.querySelector("#st-search-clear")?.addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      updateSearchState("");
    });

    box.querySelectorAll("[data-st-chip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const q = btn.dataset.stChip || "";
        if (searchInput) searchInput.value = q;
        updateSearchState(q);
        if (searchMatchList.length > 0) focusNode(searchMatchList[0], 0.92);
      });
    });

    box.querySelectorAll("[data-st-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const anc = getSectorAnchor(btn.dataset.stJump);
        view.targetCamX = anc.x;
        view.targetCamY = anc.y;
        view.targetZoom = anc.zoom;
      });
    });

    box.querySelector("#st-zoom-in")?.addEventListener("click", () => {
      view.targetZoom = clamp(view.targetZoom * 1.22, 0.24, 1.85);
    });
    box.querySelector("#st-zoom-out")?.addEventListener("click", () => {
      view.targetZoom = clamp(view.targetZoom * 0.82, 0.24, 1.85);
    });
    box.querySelector("#st-zoom-center")?.addEventListener("click", () => {
      view.targetCamX = 0;
      view.targetCamY = 0;
      view.targetZoom = 0.62;
    });
    box.querySelector("#st-btn-close")?.addEventListener("click", () => app.closeModals());

    const clearSelectionAndPreview = () => {
      view.selectedId = CATALOG.startId;
      hoveredId = null;
      hoverPathSet = new Set();
      hoverEdgeSet = new Set();
      hideHoverTooltip();
    };

    box.querySelector("#st-btn-respec")?.addEventListener("click", () => {
      const res = eng.respecSkillTree();
      if (res.ok) {
        clearSelectionAndPreview();
        app.showToast(`Zresetowano Drzewko (+${res.refunded} pkt${res.cost > 0 ? `, −${res.cost}g` : " • DARMOWE"})`, "rune", "#facc15");
      } else {
        app.showToast(res.reason || "Nie można zresetować Drzewka.", "warning", "#fb7185");
      }
      computeHoverPath(null);
      updateHeaderCounters();
      renderInspector();
      app.updateHud();
    });

    box.querySelector("#st-btn-refund-weapon")?.addEventListener("click", () => {
      const res = eng.refundInactiveWeaponSkillNodes();
      if (res.ok && res.refundedCount > 0) {
        clearSelectionAndPreview();
        app.showToast(`Zwrócono za darmo +${res.refundedCount} pkt nieaktywnej broni!`, "rune", "#4ade80");
      } else if (res.blockedIds && res.blockedIds.length > 0) {
        app.showToast("Część węzłów innej broni służy jako most do dalszych sektorów.", "warning", "#f59e0b");
      } else if (res.ok) {
        clearSelectionAndPreview();
      }
      computeHoverPath(null);
      updateHeaderCounters();
      renderInspector();
      app.updateHud();
    });

    inspectorEl?.addEventListener("click", (e) => {
      const actBtn = e.target.closest("[data-st-action]");
      if (actBtn) {
        const nid = actBtn.dataset.nodeId;
        executeNodeAction(nid, actBtn.dataset.stAction === "deallocate");
        return;
      }
      const focusBtn = e.target.closest("[data-st-focus]");
      if (focusBtn) {
        focusNode(focusBtn.dataset.stFocus, 1.05);
      }
    });

    updateSearchState(view.searchQuery);
    computeHoverPath(view.selectedId);
    updateHeaderCounters();
    renderInspector();
    drawFrame();

    const instance = {
      destroy() {
        destroyed = true;
        if (rafId && typeof cancelAnimationFrame === "function") {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (canvas) {
          canvas.removeEventListener("pointerdown", onPointerDown);
          canvas.removeEventListener("pointermove", onPointerMove);
          canvas.removeEventListener("pointerup", onPointerUp);
          canvas.removeEventListener("pointerleave", onPointerLeave);
          canvas.removeEventListener("contextmenu", onContextMenu);
          canvas.removeEventListener("wheel", onWheel);
        }
      }
    };

    _activeInstance = instance;
    return instance;
  }

  return {
    UI_ASSETS,
    ICON_GLYPHS,
    QUICK_SEARCH_CHIPS,
    SECTOR_JUMP_ORDER,
    formatRichNodeDesc,
    getSectorAnchor,
    computeNodeDeltaPreview,
    mount,
    unmount
  };
});
