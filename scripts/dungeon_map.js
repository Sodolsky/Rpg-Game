/**
 * ============================================================================
 * DUNGEON MAP PROGRESSION SYSTEM (Slay the Spire / Dark Fantasy Style)
 * Procedural DAG generation with 2-step Forward Scouting Fog of War,
 * interactive parchment SVG map, Campfire sanctuary, and RPG Event dilemmas.
 * ============================================================================
 */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    const exports = factory();
    root.DungeonMap = exports.DungeonMap;
    root.NODE_TYPES = exports.NODE_TYPES;
    root.DUNGEON_EVENTS = exports.DUNGEON_EVENTS;
    root.DungeonMapUI = exports.DungeonMapUI;
    root.CampfireUI = exports.CampfireUI;
    root.EventUI = exports.EventUI;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const NODE_TYPES = {
    combat: {
      id: "combat",
      name: "Zwykła Walka",
      icon: "⚔️",
      badge: "Walka",
      color: "#60a5fa",
      desc: "Standardowi strażnicy lochu. Zwykły loot i Yangi."
    },
    elite: {
      id: "elite",
      name: "Elitarna Walka",
      icon: "💀",
      badge: "Elita",
      color: "#c084fc",
      desc: "Potężny przeciwnik z aurą mutacji. Nagroda: Przedmiot z ulepszeniem (+2 do +4)!"
    },
    campfire: {
      id: "campfire",
      name: "Ognisko Wypoczynku",
      icon: "🔥",
      badge: "Sanktuarium",
      color: "#34d399",
      desc: "Bezpieczne miejsce. Ulecz rany, wzmocnij broń, medytuj lub przekuj ekwipunek."
    },
    merchant: {
      id: "merchant",
      name: "Wędrowny Kupiec",
      icon: "🏪",
      badge: "Kramik",
      color: "#fbbf24",
      desc: "Tajemniczy handlarz oferujący mikstury taktyczne i fabrycznie ulepszony rynsztunek!"
    },
    event: {
      id: "event",
      name: "Tajemnicze Wydarzenie",
      icon: "❓",
      badge: "Dylemat",
      color: "#94a3b8",
      desc: "Niewiadoma w lochu: starożytny ołtarz, goblini hazardzista lub mistyczne źródło."
    },
    treasure: {
      id: "treasure",
      name: "Skarbiec Lochu",
      icon: "💎",
      badge: "Skarb",
      color: "#38bdf8",
      desc: "Starożytna skrzynia skarbów z wyborem 1 z 3 cennych nagród."
    },
    boss: {
      id: "boss",
      name: "Wrota Władcy Piętra",
      icon: "👑",
      badge: "Władca",
      color: "#ef4444",
      desc: "Komnata ostatecznego bossa piętra. Zwieńczenie obecnej wyprawy!"
    }
  };

  const DUNGEON_EVENTS = [
    {
      id: "blood_altar",
      title: "Ołtarz Krwawego Przymierza",
      icon: "🩸",
      text: "Przed Tobą stoi rzeźbiony w obsydianie ołtarz, z którego sączy się pulsująca karmazynowa energia. Czuć zapach ozonu i starej krwi. Runy kuszą Cię obietnicą potęgi w zamian za ofiarę z sił witalnych.",
      options: [
        {
          label: "Złóż ofiarę z krwi (-20% HP)",
          desc: "Tracisz 20% obecnego zdrowia, ale zyskujesz na stałe +4 Ataku i +5 Magii!",
          resolve: (player) => {
            const loss = Math.max(10, Math.round(player.hp * 0.20));
            player.hp = Math.max(1, player.hp - loss);
            player.atak += 4;
            player.magia += 5;
            player.mana = player.magia;
            return {
              title: "Krwawy Pakt Zawarty!",
              message: `Ołtarz pochłonął ${loss} HP. Twoje żyły płoną nową potęgą (+4 Atak, +5 Magia)!`,
              type: "critical"
            };
          }
        },
        {
          label: "Zbadaj runy ołtarza (Wiedza Astrologiczna)",
          desc: "Jeśli posiadasz min. 1 punkt astrologii, bezpiecznie rozbrajasz runy i zdobywasz 45 Yangów.",
          resolve: (player) => {
            const astroPoints = (typeof astrologyTree !== "undefined" && astrologyTree?.unlockedNodes?.size) || 0;
            if (astroPoints >= 1) {
              if (typeof gold !== "undefined") gold.amount += 45;
              return {
                title: "Runy Rozszyfrowane!",
                message: "Twoja wiedza astrologiczna pozwoliła bezpiecznie wydobyć ze szczelin ołtarza 45 Yangów!",
                type: "enchant"
              };
            } else {
              const shock = 8;
              player.hp = Math.max(1, player.hp - shock);
              return {
                title: "Brak Zrozumienia Run!",
                message: `Nie odczytałeś ostrzeżenia run – iskra mroku poraziła Cię za ${shock} obrażeń.`,
                type: "status"
              };
            }
          }
        },
        {
          label: "Odejdź w milczeniu",
          desc: "Wycofujesz się ostrożnie, nie ryzykując gniewu mrocznych sił.",
          resolve: () => ({
            title: "Ominięto Ołtarz",
            message: "Pozostawiłeś ołtarz w spokoju i ruszasz w dalszą drogę.",
            type: "status"
          })
        }
      ]
    },
    {
      id: "goblin_merchant",
      title: "Zagubiony Goblin-Jubiler",
      icon: "👺",
      text: "W załomie korytarza mały goblin w za dużym filcowym kapeluszu próbuje otworzyć wytrychem rdzewiejącą kasetkę. Na Twój widok piszczy ze strachu, ale widząc błysk Twojej broni, szybko proponuje ubicie targu.",
      options: [
        {
          label: "Zapłać 35 Yangów za pomoc w otwarciu",
          desc: "Goblin dzieli się łupem: otrzymujesz losowy rzadki pierścień lub rękawice!",
          resolve: (player) => {
            if (typeof gold !== "undefined" && gold.amount >= 35) {
              gold.amount -= 35;
              if (typeof AddItem !== "undefined" && typeof Ring !== "undefined") {
                const itemCls = Math.random() < 0.5 ? Ring : Gauntlet;
                AddItem(itemCls);
              }
              return {
                title: "Kasetka Otwarta!",
                message: "Goblin z radością przyjmuje monety i wręcza Ci cenny klejnot!",
                type: "enchant"
              };
            } else {
              return {
                title: "Za mało Yangów!",
                message: "Goblin obwąchuje Twoją pustą sakiewkę i ucieka w szczelinę muru.",
                type: "status"
              };
            }
          }
        },
        {
          label: "Zastrasz goblina mieczem",
          desc: "Goblin upuszcza sakiewkę z 30 Yangami i ucieka, lecz uruchamia pułapkę (-10 HP).",
          resolve: (player) => {
            player.hp = Math.max(1, player.hp - 10);
            if (typeof gold !== "undefined") gold.amount += 30;
            return {
              title: "Zastraszono Goblina!",
              message: "Goblin rzucił sakiewkę z 30 Yangami, lecz uciekając przeciął linkę pułapki (-10 HP)!",
              type: "status"
            };
          }
        },
        {
          label: "Zignoruj stworka",
          desc: "Przechodzisz obok, pozwalając goblinowi męczyć się ze skoblem.",
          resolve: () => ({
            title: "Spokojne Przejście",
            message: "Goblin mruczy pod nosem i dłubie dalej drucikiem.",
            type: "status"
          })
        }
      ]
    },
    {
      id: "card_gambler",
      title: "Tajemniczy Karciany Hazardzista",
      icon: "🃏",
      text: "Pod wilgotną ścianą lochu siedzi zakapturzona postać, tasując świecące bladoniebieskim światłem karty tarota. 'Jeden rzut, wędrowcze. Podwój stawkę lub odejdź z niczym.'",
      options: [
        {
          label: "Postaw 25 Yangów w grze o podwojenie",
          desc: "55% szans na wygranie 50 Yangów (+25 czystego zysku), 45% szans na stratę 25 Yangów.",
          resolve: () => {
            if (typeof gold !== "undefined" && gold.amount >= 25) {
              if (Math.random() < 0.55) {
                gold.amount += 25;
                return {
                  title: "WYGRANA W KARTY! 💰",
                  message: "Karta Fortuny! Szczęście Ci sprzyja – zgarniasz 50 Yangów!",
                  type: "critical"
                };
              } else {
                gold.amount -= 25;
                return {
                  title: "PRZEGRANA W KARTY...",
                  message: "Karta Wieży... Hazardzista zgarnia Twoje 25 Yangów z chytrym uśmiechem.",
                  type: "status"
                };
              }
            } else {
              return {
                title: "Brak Środków!",
                message: "Hazardzista nie gra na kredyt. Wracaj, gdy zbierzesz 25 Yangów.",
                type: "status"
              };
            }
          }
        },
        {
          label: "Poproś o wróżbę (10 Yang)",
          desc: "Wróżba odsłania wszystkie zasnute mgłą komnaty na obecnym piętrze!",
          resolve: () => {
            if (typeof gold !== "undefined" && gold.amount >= 10) {
              gold.amount -= 10;
              if (typeof dungeonMap !== "undefined" && dungeonMap) {
                dungeonMap.nodes.forEach(n => {
                  if (n.status === "shrouded") n.status = "visible";
                });
              }
              return {
                title: "Wróżba Przeznaczenia! 👁️",
                message: "Gęsta mgła wojny w całym lochu rozwiewa się – znasz teraz całą mapę piętra!",
                type: "enchant"
              };
            } else {
              return {
                title: "Za mało Yangów!",
                message: "Nawet wróżby nie są za darmo w tych podziemiach.",
                type: "status"
              };
            }
          }
        },
        {
          label: "Podziękuj za grę",
          desc: "Nie wchodzisz w układ z szulerem.",
          resolve: () => ({
            title: "Odmowa Gry",
            message: "Hazardzista wzrusza ramionami i tasuje karty dalej.",
            type: "status"
          })
        }
      ]
    },
    {
      id: "holy_fountain",
      title: "Kryształowe Święte Źródło",
      icon: "⛲",
      text: "W samym sercu zapomnianej krypty bije krystalicznie czyste źródło, oświetlone promieniami przebijającymi się przez sklepienie jaskini. Woda pachnie miętą i świętym olejem.",
      options: [
        {
          label: "Napij się krystalicznej wody",
          desc: "Natychmiast uzdrawia 40% Twojego Max HP i odnawia gotowość Mikstury Leczenia.",
          resolve: (player) => {
            const maxHp = (typeof liczmaxhp === "function") ? liczmaxhp() : player.maxhp;
            const healAmt = Math.round(maxHp * 0.40);
            player.hp = Math.min(maxHp, player.hp + healAmt);
            if (typeof Healpot !== "undefined") {
              Healpot.canheal = true;
              Healpot.CheckforHeal?.();
            }
            return {
              title: "Błogosławieństwo Źródła! ✨",
              message: `Krystaliczna woda koi Twoje rany (+${healAmt} HP) i odnawia eliksir leczenia!`,
              type: "heal"
            };
          }
        },
        {
          label: "Wrzuć 15 Yangów jako ofiarę",
          desc: "Błogosławieństwo pomyślności: +20% Yangów z każdej walki do końca obecnego piętra!",
          resolve: (player) => {
            if (typeof gold !== "undefined" && gold.amount >= 15) {
              gold.amount -= 15;
              player.tempFloorGoldBonus = (player.tempFloorGoldBonus || 0) + 0.20;
              return {
                title: "Ofiara Przyjęta! 🪙",
                message: "Woda w fontannie zajaśniała złotem. Zyskujesz +20% Yangów do końca piętra!",
                type: "enchant"
              };
            } else {
              return {
                title: "Za mało Yangów!",
                message: "Nie masz wystarczająco dużo monet, by złożyć ofiarę.",
                type: "status"
              };
            }
          }
        },
        {
          label: "Obmyj oręż w świętej wodzie",
          desc: "Święty blask: Twój następny atak zada +30% dodatkowych obrażeń magicznych!",
          resolve: (player) => {
            player.holyWeaponBuff = true;
            return {
              title: "Uświęcony Oręż! ⚔️✨",
              message: "Twoja broń lśni świętym blaskiem (+30% DMG przy kolejnym ataku)!",
              type: "enchant"
            };
          }
        }
      ]
    }
  ];

  class DungeonMap {
    constructor() {
      this.nodes = [];
      this.currentDepth = 0; // 0 = start of floor (before entering depth 1)
      this.currentNodeId = null;
      this.visitedNodeIds = [];
      this.selectedNodeId = null;
      this.isInspectionMode = false;
      this.floorWorld = 1;
      this.floorStage = 1;
    }

    /**
     * Procedural DAG Graph Generator
     * 5 depths + 1 Boss depth = 6 depths total.
     */
    generateNewFloor(worldNum = 1, floorNum = 1) {
      this.floorWorld = worldNum;
      this.floorStage = floorNum;
      this.currentDepth = 0;
      this.currentNodeId = null;
      this.visitedNodeIds = [];
      this.selectedNodeId = null;
      this.nodes = [];

      // Depths structure:
      // Depth 1: 1 komnata startowa (Wrota Lochu / Przedsionek)
      // Depth 2: 3 komnaty rozgałęziające (Wybór ścieżki)
      // Depth 3: 4 komnaty skrzyżowań (Bogate opcje z elitą i ogniskiem)
      // Depth 4: 4 komnaty głębokich katakumb (Skarby, kramik, walki)
      // Depth 5: 2 komnaty przedpokoju bossa (Ognisko / Elitarny Strażnik)
      // Depth 6: 1 Arena Bossa
      const depthConfigs = [
        { depth: 1, count: 1, allowedTypes: ["combat"] },
        { depth: 2, count: 3, allowedTypes: ["combat", "event", "merchant"] },
        { depth: 3, count: 4, allowedTypes: ["combat", "elite", "event", "campfire"] },
        { depth: 4, count: 4, allowedTypes: ["combat", "merchant", "treasure", "elite"] },
        { depth: 5, count: 2, allowedTypes: ["campfire", "elite"] },
        { depth: 6, count: 1, allowedTypes: ["boss"] }
      ];

      let nodeIdCounter = 1;

      // 1. Create nodes for each depth
      depthConfigs.forEach(cfg => {
        for (let col = 0; col < cfg.count; col++) {
          let chosenType;
          if (cfg.depth === 6) {
            chosenType = "boss";
          } else if (cfg.depth === 1) {
            chosenType = "combat";
          } else if (cfg.depth === 5) {
            chosenType = col === 0 ? "campfire" : "elite";
          } else {
            const pool = cfg.allowedTypes;
            chosenType = pool[Math.floor(Math.random() * pool.length)];
          }

          const node = {
            id: `node_${cfg.depth}_${col}`,
            numericId: nodeIdCounter++,
            depth: cfg.depth,
            col: col,
            totalCols: cfg.count,
            type: chosenType,
            edges: [], // IDs of outgoing connected nodes on depth + 1
            status: "shrouded", // "visited", "current", "available", "visible", "shrouded"
            metadata: this.generateNodeMetadata(chosenType, cfg.depth, worldNum, floorNum)
          };
          this.nodes.push(node);
        }
      });

      // 2. Connect depths with directed edges (guaranteeing rich choices and cross-connectivity)
      for (let d = 1; d <= 5; d++) {
        const currentLayer = this.getNodesAtDepth(d);
        const nextLayer = this.getNodesAtDepth(d + 1);

        if (d === 1) {
          // Depth 1 (pojedynczy węzeł startowy) łączy się ze wszystkimi ścieżkami na Depth 2
          currentLayer[0].edges = nextLayer.map(nn => nn.id);
        } else if (d === 5) {
          // Oba węzły z Depth 5 prowadzą prosto do Bossa na Depth 6
          currentLayer.forEach(cn => {
            cn.edges.push(nextLayer[0].id);
          });
        } else {
          // Warstwy 2 -> 3, 3 -> 4, 4 -> 5: Każdy węzeł ma minimum 2 wyjścia i pełną możliwość przechodzenia w poprzek
          currentLayer.forEach((cn, cIdx) => {
            const ratio = currentLayer.length <= 1 ? 0.5 : cIdx / (currentLayer.length - 1);
            const idealTarget = ratio * (nextLayer.length - 1);
            const centerCol = Math.round(idealTarget);

            const candidateCols = new Set();
            candidateCols.add(centerCol);

            // Zapewnienie rozgałęzienia lewo / prawo
            if (centerCol > 0) {
              candidateCols.add(centerCol - 1);
            }
            if (centerCol < nextLayer.length - 1) {
              candidateCols.add(centerCol + 1);
            }

            // Jeśli nadal ma mniej niż 2 opcje (np. na krawędzi), rozszerz o najbliższego sąsiada
            if (candidateCols.size < 2) {
              if (centerCol + 1 < nextLayer.length) candidateCols.add(centerCol + 1);
              else if (centerCol - 1 >= 0) candidateCols.add(centerCol - 1);
            }

            candidateCols.forEach(colIdx => {
              if (nextLayer[colIdx] && !cn.edges.includes(nextLayer[colIdx].id)) {
                cn.edges.push(nextLayer[colIdx].id);
              }
            });
          });

          // Upewnij się, że żaden węzeł w warstwie docelowej nie jest odcięty
          nextLayer.forEach((nn, nIdx) => {
            const hasIncoming = currentLayer.some(cn => cn.edges.includes(nn.id));
            if (!hasIncoming) {
              // Połącz z najbliższym węzłem warstwy bieżącej
              const nRatio = nextLayer.length <= 1 ? 0.5 : nIdx / (nextLayer.length - 1);
              const bestCIdx = Math.min(currentLayer.length - 1, Math.max(0, Math.round(nRatio * (currentLayer.length - 1))));
              if (currentLayer[bestCIdx] && !currentLayer[bestCIdx].edges.includes(nn.id)) {
                currentLayer[bestCIdx].edges.push(nn.id);
              }
            }
          });
        }
      }

      // 3. Apply initial 2-step scouting fog of war
      this.updateVisibility();
      return this;
    }

    getNodesAtDepth(depth) {
      return this.nodes.filter(n => n.depth === depth);
    }

    getNodeById(id) {
      return this.nodes.find(n => n.id === id);
    }

    /**
     * 2-Step Forward Scouting Fog of War:
     * - depth <= currentDepth + 2: fully VISIBLE (icon & type revealed).
     * - depth > currentDepth + 2: SHROUDED with '?' mystery shroud.
     * - direct reachable targets: AVAILABLE (pulsing gold, clickable).
     */
    updateVisibility() {
      const current = this.currentNodeId ? this.getNodeById(this.currentNodeId) : null;
      const activeDepth = current ? current.depth : 0;
      this.currentDepth = activeDepth;

      this.nodes.forEach(node => {
        if (this.visitedNodeIds.includes(node.id)) {
          node.status = "visited";
        } else if (this.currentNodeId === node.id) {
          node.status = "current";
        } else {
          let isReachable = false;
          if (activeDepth === 0) {
            isReachable = (node.depth === 1);
          } else if (current && current.edges.includes(node.id)) {
            isReachable = true;
          }

          const maxVisibleDepth = Math.max(3, activeDepth + 2);
          if (isReachable) {
            node.status = "available";
          } else if (node.depth <= maxVisibleDepth) {
            node.status = "visible";
          } else {
            node.status = "shrouded";
          }
        }
      });
    }

    generateNodeMetadata(type, depth, worldNum, floorNum) {
      const meta = {
        title: NODE_TYPES[type].name,
        icon: NODE_TYPES[type].icon,
        desc: NODE_TYPES[type].desc
      };

      if (type === "combat") {
        const enemies = ["Zwiadowca Orków", "Szkielet Strażnik", "Bandyta z Katakumb", "Mroczny Kultysta"];
        meta.enemyTitle = enemies[Math.floor(Math.random() * enemies.length)];
        if (depth === 1) {
          meta.title = "Wrota Lochu";
          meta.threat = "Niskie (Przedsionek)";
        } else {
          meta.threat = depth <= 2 ? "Niskie" : "Średnie";
        }
      } else if (type === "elite") {
        const elites = ["Krwawy Kat", "Opętany Zbrojmistrz", "Gargulec Otchłani", "Magmowy Niszczyciel"];
        meta.enemyTitle = elites[Math.floor(Math.random() * elites.length)];
        meta.threat = "Wysokie (Miniboss)";
        // Mutations have no combat handlers yet; do not advertise fake effects.
      } else if (type === "boss") {
        if (worldNum === 1 && floorNum === 10) {
          meta.bossTitle = "UFO Lichwały";
        } else if (worldNum === 1 && floorNum === 5) {
          meta.bossTitle = "Ignis – Starożytny Kuźnik Dusz";
        } else {
          const rotation = ["Król Szkieletów", "Magmowy Kolos", "Cień Otchłani"];
          meta.bossTitle = rotation[(floorNum - 1) % rotation.length];
        }
        meta.threat = "ŚMIERTELNE (Boss Piętra)";
      }
      return meta;
    }

    travelToNode(nodeId) {
      const target = this.getNodeById(nodeId);
      if (!target || target.status !== "available") {
        return false;
      }

      if (this.currentNodeId) {
        this.visitedNodeIds.push(this.currentNodeId);
      }
      this.currentNodeId = target.id;
      this.currentDepth = target.depth;
      this.updateVisibility();
      return target;
    }

    serialize() {
      return {
        nodes: this.nodes,
        currentDepth: this.currentDepth,
        currentNodeId: this.currentNodeId,
        visitedNodeIds: this.visitedNodeIds,
        floorWorld: this.floorWorld,
        floorStage: this.floorStage
      };
    }

    deserialize(data) {
      if (!data || !Array.isArray(data.nodes)) return false;
      this.nodes = data.nodes;
      this.currentDepth = data.currentDepth || 0;
      this.currentNodeId = data.currentNodeId || null;
      this.visitedNodeIds = data.visitedNodeIds || [];
      this.floorWorld = data.floorWorld || 1;
      this.floorStage = data.floorStage || 1;
      this.updateVisibility();
      return true;
    }
  }

  class DungeonMapUI {
    constructor() {
      this.modal = null;
      this.svg = null;
      this.nodesContainer = null;
      this.detailsPanel = null;
      this.progressDisplay = null;
      this.closeBtn = null;
      this.enterBtn = null;
      this.toggleBtn = null;
      this.inspectionBadge = null;
      this.overlay = null;

      this.map = null;
      this.selectedNodeId = null;
      this.onNodeChosen = null;
      this.isInspection = false;
      this.isOpen = false;
    }

    init() {
      if (typeof document === "undefined") return;
      this.modal = document.querySelector("#dungeon-path-modal");
      this.svg = document.querySelector("#dungeon-map-svg");
      this.nodesContainer = document.querySelector("#dungeon-map-nodes");
      this.detailsPanel = document.querySelector("#dungeon-node-details");
      this.progressDisplay = document.querySelector("#dungeon-node-progress");
      this.closeBtn = document.querySelector("#close-map-btn");
      this.enterBtn = document.querySelector("#btn-enter-node");
      this.toggleBtn = document.querySelector("#dungeon-map-btn");
      this.inspectionBadge = document.querySelector("#map-inspection-badge");
      this.overlay = document.querySelector("#dungeon-map-overlay");

      this.closeBtn?.addEventListener("click", () => this.close());
      this.toggleBtn?.addEventListener("click", () => this.toggleInspection());
      this.enterBtn?.addEventListener("click", () => this.onEnterClicked());
      this.overlay?.addEventListener("click", () => {
        if (this.isInspection) this.close();
      });

      document.addEventListener("keydown", (e) => {
        if ((e.key === "m" || e.key === "M") && !e.target.matches("input, textarea")) {
          e.preventDefault();
          this.toggleInspection();
        }
      });
    }

    toggleInspection() {
      if (this.isOpen && this.isInspection) {
        this.close();
      } else {
        if (typeof dungeonMap !== "undefined" && dungeonMap) {
          this.open(dungeonMap, true);
        }
      }
    }

    open(mapInstance, isInspection = false, onNodeChosen = null) {
      this.map = mapInstance;
      this.isInspection = isInspection;
      if (onNodeChosen) {
        this.onNodeChosen = onNodeChosen;
      }
      this.selectedNodeId = null;
      this.isOpen = true;

      if (!isInspection && typeof dungeonPathManager !== "undefined" && dungeonPathManager) {
        dungeonPathManager.isChoosing = true;
      }

      if (!this.modal) this.init();
      if (!this.modal) return;

      if (this.progressDisplay && typeof stage !== "undefined") {
        const curFloor = stage[1] || 1;
        const curDepth = this.map.currentDepth || 0;
        this.progressDisplay.innerHTML = `PIĘTRO ${curFloor} • GŁĘBOKOŚĆ ${curDepth}/6`;
      }

      if (this.isInspection) {
        this.inspectionBadge?.classList.remove("hidden");
        this.closeBtn?.classList.remove("hidden");
        this.detailsPanel?.classList.add("hidden");
      } else {
        this.inspectionBadge?.classList.add("hidden");
        this.closeBtn?.classList.add("hidden");
        this.detailsPanel?.classList.add("hidden");
      }

      this.modal.classList.remove("hidden");
      this.render();
    }

    close() {
      if (this.modal) {
        this.modal.classList.add("hidden");
      }
      if (!this.isInspection && typeof dungeonPathManager !== "undefined" && dungeonPathManager) {
        dungeonPathManager.isChoosing = false;
      }
      this.isOpen = false;
      this.isInspection = false;
    }

    render() {
      if (!this.map || !this.nodesContainer || !this.svg) return;

      const container = document.querySelector("#dungeon-map-canvas-container");
      const width = (container && container.clientWidth) ? container.clientWidth : 780;
      const height = 540;

      const depthY = {
        1: height - 55,  // 485px
        2: height - 145, // 395px
        3: height - 235, // 305px
        4: height - 325, // 215px
        5: height - 415, // 125px
        6: 45           // 45px (Boss)
      };

      const positions = {};
      this.map.nodes.forEach(node => {
        const y = depthY[node.depth] || (height / 2);
        const colWidth = width / (node.totalCols + 1);
        const x = (node.col + 1) * colWidth;
        positions[node.id] = { x, y };
      });

      // 1. Draw SVG Connections
      let svgHtml = "";
      this.map.nodes.forEach(node => {
        const p1 = positions[node.id];
        if (!p1) return;

        node.edges.forEach(targetId => {
          const p2 = positions[targetId];
          if (!p2) return;

          const targetNode = this.map.getNodeById(targetId);
          let strokeColor = "#3d2e1f";
          let strokeWidth = "1.5";
          let dashArray = "none";
          let opacity = "0.5";

          const isPathVisited = this.map.visitedNodeIds.includes(node.id) && 
            (this.map.visitedNodeIds.includes(targetId) || this.map.currentNodeId === targetId);

          const isDirectChoice = (this.map.currentNodeId === node.id || (this.map.currentDepth === 0 && node.depth === 1)) &&
            targetNode?.status === "available";

          if (isPathVisited) {
            strokeColor = "#d4af37";
            strokeWidth = "3";
            opacity = "0.9";
          } else if (isDirectChoice) {
            strokeColor = "#ffd700";
            strokeWidth = "2.5";
            dashArray = "6 4";
            opacity = "1";
          } else if (targetNode?.status === "visible" || node.status === "visible") {
            strokeColor = "#785834";
            strokeWidth = "1.8";
            opacity = "0.7";
          } else {
            strokeColor = "#261d14";
            strokeWidth = "1";
            dashArray = "2 4";
            opacity = "0.35";
          }

          const midY = (p1.y + p2.y) / 2;
          svgHtml += `<path d="M ${p1.x} ${p1.y} C ${p1.x} ${midY}, ${p2.x} ${midY}, ${p2.x} ${p2.y}" 
            fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-dasharray="${dashArray}" stroke-opacity="${opacity}" />`;
        });
      });
      this.svg.innerHTML = svgHtml;

      // 2. Render Node Elements
      this.nodesContainer.innerHTML = "";
      this.map.nodes.forEach(node => {
        const pos = positions[node.id];
        if (!pos) return;

        const nodeEl = document.createElement("div");
        nodeEl.className = `map-node-item status-${node.status}`;
        nodeEl.style.left = `${pos.x}px`;
        nodeEl.style.top = `${pos.y}px`;
        nodeEl.dataset.nodeId = node.id;

        if (this.selectedNodeId === node.id) {
          nodeEl.classList.add("selected-target");
        }

        const typeDef = NODE_TYPES[node.type] || NODE_TYPES.combat;
        const icon = (node.status === "shrouded") ? "☁️" : typeDef.icon;
        const label = (node.status === "shrouded") ? "?" : typeDef.badge;

        nodeEl.innerHTML = `
          <div class="map-node-icon">${icon}</div>
          <div class="map-node-type-label">${label}</div>
        `;

        nodeEl.addEventListener("click", () => {
          this.onNodeClicked(node);
        });

        this.nodesContainer.appendChild(nodeEl);
      });
    }

    onNodeClicked(node) {
      if (this.isInspection) {
        this.selectedNodeId = node.id;
        this.showNodeDetails(node, false);
        return;
      }

      if (node.status !== "available") {
        return;
      }

      this.selectedNodeId = node.id;
      document.querySelectorAll(".map-node-item").forEach(el => {
        el.classList.toggle("selected-target", el.dataset.nodeId === node.id);
      });

      this.showNodeDetails(node, true);
    }

    showNodeDetails(node, canEnter) {
      if (!this.detailsPanel) return;

      const iconEl = document.querySelector("#node-details-icon");
      const titleEl = document.querySelector("#node-details-title");
      const descEl = document.querySelector("#node-details-desc");

      const typeDef = NODE_TYPES[node.type] || NODE_TYPES.combat;
      const meta = node.metadata || {};

      if (iconEl) iconEl.innerHTML = (node.status === "shrouded") ? "☁️" : typeDef.icon;
      if (titleEl) {
        let titleStr = typeDef.name;
        if (meta.enemyTitle) titleStr += ` – ${meta.enemyTitle}`;
        if (meta.bossTitle) titleStr += ` – ${meta.bossTitle}`;
        titleEl.innerHTML = titleStr;
      }
      if (descEl) {
        let descStr = typeDef.desc;
        // Also ignore legacy saved mutation descriptions until implemented.
        descEl.innerHTML = descStr;
      }

      if (this.enterBtn) {
        this.enterBtn.style.display = canEnter ? "block" : "none";
      }

      this.detailsPanel.classList.remove("hidden");
    }

    onEnterClicked() {
      if (!this.selectedNodeId || !this.map) return;
      const target = this.map.travelToNode(this.selectedNodeId);
      if (!target) return;

      this.close();
      if (typeof this.onNodeChosen === "function") {
        this.onNodeChosen(target);
      }
    }
  }

  class CampfireUI {
    static open(campfireNode, onComplete) {
      const modal = document.querySelector("#campfire-modal");
      const container = document.querySelector("#campfire-options-container");
      if (!modal || !container) {
        if (typeof onComplete === "function") onComplete();
        return;
      }

      container.innerHTML = "";

      const options = [
        {
          icon: "🍖",
          title: "Opatrzenie Ran",
          desc: "Odnawia 40% Twojego Maksymalnego HP, 100% Many oraz usuwa trucizny i podpalenie.",
          action: () => {
            const maxHp = (typeof liczmaxhp === "function") ? liczmaxhp() : gracz.maxhp;
            const healAmt = Math.round(maxHp * 0.40);
            gracz.hp = Math.min(maxHp, gracz.hp + healAmt);
            if (typeof refillMana === "function") refillMana();
            if (typeof combatStatus !== "undefined" && combatStatus?.clearStatuses) {
              combatStatus.clearStatuses();
            }
            if (typeof showCombatEffect === "function") {
              showCombatEffect(`UZDROWIONO +${healAmt} HP & PEŁNA MANA! 🍖✨`, "heal");
            }
            document.querySelector("#HealAudio")?.play();
            Dialog.PokazNapisMain("Odpoczynek przy ognisku uleczył Twe rany!");
          }
        },
        {
          icon: "⚔️",
          title: "Ostrzenie Oręża",
          desc: "Ostrzysz klingę w żarze węgli: zyskujesz +3 Ataku oraz +4 Magii do końca obecnego piętra!",
          action: () => {
            gracz.tempFloorAtk = (gracz.tempFloorAtk || 0) + 3;
            gracz.tempFloorMagia = (gracz.tempFloorMagia || 0) + 4;
            gracz.atak += 3;
            gracz.magia += 4;
            gracz.mana = gracz.magia;
            if (typeof updatenumbers === "function") updatenumbers();
            if (typeof showCombatEffect === "function") {
              showCombatEffect("ORĘŻ NAOSTRZONY! +3 Atak, +4 Magia! ⚔️🔥", "enchant");
            }
            document.querySelector(".swordsound")?.play();
            Dialog.PokazNapisMain("Broń została naostrzona w żarze ogniska!");
          }
        },
        {
          icon: "✨",
          title: "Gwiezdna Medytacja",
          desc: "Wyciszenie pod sklepieniem jaskini: natychmiast przyznaje +1 Wolny Punkt Wiedzy Astrologicznej!",
          action: () => {
            if (typeof freepoints !== "undefined") {
              freepoints += 1;
              if (typeof checkforpoint === "function") checkforpoint();
            }
            if (typeof showCombatEffect === "function") {
              showCombatEffect("+1 PUNKT WIEDZY GWIAZD! 🌟", "status");
            }
            document.querySelector("#MeditationAudio")?.play();
            Dialog.PokazNapisMain("Medytacja poszerzyła Twoją wiedzę astrologiczną!");
          }
        }
      ];

      if (typeof localStorage !== "undefined" && localStorage.getItem("blacksmithUnlocked") === "true") {
        options.push({
          icon: "🔨",
          title: "Polowe Przekucie",
          desc: "Używasz przenośnego kowadła: darmowa przebudowa sufiksów w założonym orężu!",
          action: () => {
            const weapon = (typeof wearingarray !== "undefined" && wearingarray[0]?.hasitem) ? wearingarray[0].item : null;
            if (weapon && typeof AffixRules !== "undefined" && typeof generateItemAffixes === "function") {
              const curStageNum = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : 1;
              AffixRules.initialize(weapon);
              const newAff = generateItemAffixes(weapon.subtype === "staff" ? "staff" : weapon.type, weapon.rarity, curStageNum);
              weapon.affixes = weapon.affixes || {};
              weapon.affixes.suffixes = newAff.suffixes;
              weapon.affixes.suffix = newAff.suffixes[0] || null;
              if (typeof refreshAffixItem === "function") refreshAffixItem(weapon);
              if (typeof showCombatEffect === "function") {
                showCombatEffect("SUFIKSY PRZEKUTE W OGNISKU! 🔨🔥", "critical");
              }
              Dialog.PokazNapisMain("Polowe przekucie nadało nowe właściwości broni!");
            } else {
              if (typeof gold !== "undefined") gold.amount += 30;
              Dialog.PokazNapisMain("Brak broni do przekucia – zebrano 30 Yang ze skrawków metalu.");
            }
          }
        });
      } else {
        options.push({
          icon: "🥘",
          title: "Ciepły Posiłek",
          desc: "Gotujesz pożywny kociołek: gotowość mikstury leczenia oraz +20 Yangów ze znalezionych racji.",
          action: () => {
            if (typeof Healpot !== "undefined") {
              Healpot.canheal = true;
              Healpot.CheckforHeal?.();
            }
            if (typeof gold !== "undefined") gold.amount += 20;
            if (typeof showCombatEffect === "function") {
              showCombatEffect("SYCĄCY POSIŁEK! Mikstura gotowa & +20 Yang 🥘", "heal");
            }
            Dialog.PokazNapisMain("Posiłek przywrócił siły i gotowość mikstury!");
          }
        });
      }

      options.forEach(opt => {
        const card = document.createElement("div");
        card.className = "campfire-card";
        card.innerHTML = `
          <div class="campfire-card-icon">${opt.icon}</div>
          <div class="campfire-card-title">${opt.title}</div>
          <div class="campfire-card-desc">${opt.desc}</div>
        `;
        card.addEventListener("click", () => {
          opt.action();
          modal.classList.add("hidden");
          if (typeof onComplete === "function") onComplete();
        });
        container.appendChild(card);
      });

      modal.classList.remove("hidden");
    }
  }

  class EventUI {
    static open(eventNode, onComplete) {
      const modal = document.querySelector("#event-modal");
      const iconEl = document.querySelector("#event-icon-badge");
      const titleEl = document.querySelector("#event-modal-title");
      const textEl = document.querySelector("#event-story-text");
      const choicesEl = document.querySelector("#event-choices-container");

      if (!modal || !choicesEl) {
        if (typeof onComplete === "function") onComplete();
        return;
      }

      const evt = DUNGEON_EVENTS[Math.floor(Math.random() * DUNGEON_EVENTS.length)];

      if (iconEl) iconEl.innerHTML = evt.icon;
      if (titleEl) titleEl.innerHTML = evt.title;
      if (textEl) textEl.innerHTML = evt.text;
      choicesEl.innerHTML = "";

      evt.options.forEach(opt => {
        const btn = document.createElement("button");
        btn.className = "event-choice-btn";
        btn.innerHTML = `
          <div class="event-choice-title">❯ ${opt.label}</div>
          <div class="event-choice-desc">${opt.desc}</div>
        `;
        btn.addEventListener("click", () => {
          const res = opt.resolve(gracz);
          modal.classList.add("hidden");
          if (res) {
            if (typeof showCombatEffect === "function") {
              showCombatEffect(res.title, res.type || "status");
            }
            if (typeof Dialog !== "undefined" && Dialog.PokazNapisMain) {
              Dialog.PokazNapisMain(res.message);
            }
          }
          if (typeof updatenumbers === "function") updatenumbers();
          if (typeof onComplete === "function") onComplete();
        });
        choicesEl.appendChild(btn);
      });

      modal.classList.remove("hidden");
    }
  }

  return {
    DungeonMap,
    NODE_TYPES,
    DUNGEON_EVENTS,
    DungeonMapUI,
    CampfireUI,
    EventUI
  };
});
