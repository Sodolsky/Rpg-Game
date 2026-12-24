/* ============================================================================
 * IconLibrary — Scentralizowana Biblioteka Ikon SVG (Horda Podziemi)
 * Styl: Dark Fantasy Gothic RPG — spójna siatka 24×24, stroke 1.85,
 * delikatne dwutonowe wypełnienie (fill-opacity="0.18") i semantyczne kolory.
 * Wspiera przeglądarkę (window.IconLibrary) oraz Node/CommonJS (module.exports).
 * ============================================================================ */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.IconLibrary = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const DEFAULT_COLOR = "currentColor";

  // 4 logiczne kategorie: zasoby, akcje/mechaniki, statusy/buffy, UI/nawigacja
  const CATEGORIES = {
    resources: "Zasoby i waluty",
    actions: "Akcje i mechaniki",
    statuses: "Statusy i buffy",
    ui: "UI i nawigacja"
  };

  // Definicje ikon: { category, label, color, body }
  const ICONS = {
    // =========================================================================
    // 1. ZASOBY I WALUTY (resources)
    // =========================================================================
    gold: {
      category: "resources",
      label: "Złoto",
      color: "#facc15",
      body:
        '<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.18" />' +
        '<circle cx="12" cy="12" r="5.2" stroke-dasharray="2 1.8" />' +
        '<path d="M12 8.2v7.6M10 10.2c0-.9.9-1.5 2-1.5s2 .6 2 1.5c0 1.8-4 1.4-4 3.4 0 .9.9 1.6 2 1.6s2-.7 2-1.6" />'
    },
    bag_coin: {
      category: "resources",
      label: "Sakwa złota",
      color: "#f59e0b",
      body:
        '<path d="M9 5h6l-1.3 3h-3.4L9 5Z" fill="currentColor" fill-opacity="0.22" />' +
        '<path d="M10.3 8C6.8 9.2 5 12.2 5 15.3 5 18.7 7.8 20.5 12 20.5s7-1.8 7-5.2c0-3.1-1.8-6.1-5.3-7.3" fill="currentColor" fill-opacity="0.16" />' +
        '<path d="M12 11.2v5.6M10.5 12.6c0-.7.7-1.2 1.5-1.2s1.5.5 1.5 1.2c0 1.4-3 1-3 2.5 0 .7.7 1.2 1.5 1.2s1.5-.5 1.5-1.2" />'
    },
    rune: {
      category: "resources",
      label: "Runa / Klejnot",
      color: "#2dd4bf",
      body:
        '<polygon points="12 2.5 19.5 9.2 16.5 21 7.5 21 4.5 9.2" fill="currentColor" fill-opacity="0.2" />' +
        '<path d="M12 2.5v18.5M4.5 9.2h15M8.5 13.5l3.5-2.3 3.5 2.3" />'
    },
    crystal: {
      category: "resources",
      label: "Surowiec / Odłamek",
      color: "#a78bfa",
      body:
        '<polygon points="12 2.5 17 7.5 15.5 21 8.5 21 7 7.5" fill="currentColor" fill-opacity="0.2" />' +
        '<path d="M12 2.5l-1.5 18.5M12 2.5l3.5 5M7 7.5l5 3 5-3" />'
    },
    mana: {
      category: "resources",
      label: "Mana",
      color: "#38bdf8",
      body:
        '<path d="M12 2.8C12 2.8 5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.8 12 2.8Z" fill="currentColor" fill-opacity="0.22" />' +
        '<path d="M9.4 15.2a2.8 2.8 0 0 0 2.6 2.3" />'
    },
    heart: {
      category: "resources",
      label: "Życie",
      color: "#f43f5e",
      body:
        '<path d="M12 20.4s-7.5-4.6-8.8-9.3C2.3 7.8 4.6 4.5 7.9 4.5c1.8 0 3.3 1 4.1 2.4.8-1.4 2.3-2.4 4.1-2.4 3.3 0 5.6 3.3 4.7 6.6-1.3 4.7-8.8 9.3-8.8 9.3Z" fill="currentColor" fill-opacity="0.24" />'
    },
    xp: {
      category: "resources",
      label: "Doświadczenie (XP)",
      color: "#e879f9",
      body:
        '<polygon points="12 2.5 14.8 8.6 21.5 9.4 16.5 13.9 17.8 20.5 12 17.2 6.2 20.5 7.5 13.9 2.5 9.4 9.2 8.6" fill="currentColor" fill-opacity="0.22" />'
    },
    portal: {
      category: "resources",
      label: "Portal",
      color: "#38bdf8",
      body:
        '<ellipse cx="12" cy="12" rx="7.5" ry="9.2" fill="currentColor" fill-opacity="0.16" />' +
        '<path d="M12 5.4c3 0 4.6 2.8 4.6 6.6s-1.6 6.6-4.6 6.6-4.6-2.8-4.6-6.6c0-2.6 1.2-4.6 3-4.6 1.4 0 2.4 1.5 2.4 3.8 0 1.8-.8 3-1.8 3" />'
    },
    chest: {
      category: "resources",
      label: "Skrzynia skarbów",
      color: "#f59e0b",
      body:
        '<path d="M3.5 10.5V7.8A2.8 2.8 0 0 1 6.3 5h11.4a2.8 2.8 0 0 1 2.8 2.8v2.7H3.5Z" fill="currentColor" fill-opacity="0.22" />' +
        '<rect x="3.5" y="10.5" width="17" height="9" rx="1.5" fill="currentColor" fill-opacity="0.14" />' +
        '<path d="M3.5 10.5h17M8 5v14.5M16 5v14.5" />' +
        '<rect x="10.5" y="9.2" width="3" height="3.6" rx="0.6" fill="currentColor" fill-opacity="0.4" />'
    },
    soul: {
      category: "resources",
      label: "Dusza / Esencja",
      color: "#c084fc",
      body:
        '<path d="M12 3c3.5 3 5.5 6 5.5 9.5a5.5 5.5 0 1 1-11 0C6.5 9 8.5 6 12 3Z" fill="currentColor" fill-opacity="0.2" />' +
        '<circle cx="10.2" cy="12.8" r="0.9" fill="currentColor" />' +
        '<circle cx="13.8" cy="12.8" r="0.9" fill="currentColor" />'
    },

    // =========================================================================
    // 2. AKCJE I MECHANIKI (actions)
    // =========================================================================
    sword: {
      category: "actions",
      label: "Miecz / Atak",
      color: "#fb923c",
      body:
        '<path d="M19.5 4.5 14.5 5.5 6.8 13.2l4 4 7.7-7.7 1-5Z" fill="currentColor" fill-opacity="0.2" />' +
        '<path d="M5.5 11.8l6.7 6.7M7.8 16.2l-3.3 3.3M4 18.5l1.5 1.5" />'
    },
    staff: {
      category: "actions",
      label: "Kostur magiczny",
      color: "#a78bfa",
      body:
        '<path d="M5 19.5 15.2 9.3" />' +
        '<polygon points="17.5 3.5 20.5 6.5 17.5 10.2 14.2 6.8" fill="currentColor" fill-opacity="0.26" />' +
        '<path d="M12.6 8.6 15.4 11.4M17.5 1.8v1.2M22.2 6.5h-1.2" />'
    },
    bow: {
      category: "actions",
      label: "Łuk",
      color: "#a3e635",
      body:
        '<path d="M6.5 4.5c5.8 2.2 8.8 7 8.8 13.5" fill="none" />' +
        '<path d="M6.5 4.5 15.3 18" stroke-dasharray="2 2" />' +
        '<path d="M4.5 19.5 19.5 4.5M15.2 4.5h4.3v4.3" />'
    },
    dagger: {
      category: "actions",
      label: "Sztylet",
      color: "#94a3b8",
      body:
        '<path d="M18.5 5.5 13 7l-4.5 4.5 4 4L17 11l1.5-5.5Z" fill="currentColor" fill-opacity="0.22" />' +
        '<path d="M7.5 10.5l6 6M9 15l-3.5 3.5" />'
    },
    shield: {
      category: "actions",
      label: "Tarcza / Blok",
      color: "#60a5fa",
      body:
        '<path d="M12 3 4.8 6v5.8c0 4.6 3.1 8 7.2 9.4 4.1-1.4 7.2-4.8 7.2-9.4V6L12 3Z" fill="currentColor" fill-opacity="0.2" />' +
        '<path d="M12 7v9.5M8.5 10.5h7" />'
    },
    armor: {
      category: "actions",
      label: "Zbroja",
      color: "#cbd5e1",
      body:
        '<path d="M7.5 4.5 4 7.5l2.5 3 1.5-1.2V20h8V9.3l1.5 1.2 2.5-3-3.5-3-2.5 2h-4l-2.5-2Z" fill="currentColor" fill-opacity="0.2" />' +
        '<path d="M12 6.5V20" />'
    },
    ring: {
      category: "actions",
      label: "Pierścień",
      color: "#facc15",
      body:
        '<circle cx="12" cy="14" r="6" fill="currentColor" fill-opacity="0.16" />' +
        '<polygon points="12 3.5 15 6.8 12 8.5 9 6.8" fill="currentColor" fill-opacity="0.32" />'
    },
    potion_life: {
      category: "actions",
      label: "Mikstura życia",
      color: "#4ade80",
      body:
        '<path d="M9.5 3.5h5M10.5 3.5v4.2l-4.2 6.2A4.2 4.2 0 0 0 9.8 20.5h4.4a4.2 4.2 0 0 0 3.5-6.6l-4.2-6.2V3.5" fill="currentColor" fill-opacity="0.18" />' +
        '<path d="M7.2 14.5h9.6M12 12v5M9.8 14.5h4.4" />'
    },
    potion_speed: {
      category: "actions",
      label: "Mikstura szybkości",
      color: "#38bdf8",
      body:
        '<path d="M9.5 3.5h5M10.5 3.5v4.2l-4.2 6.2A4.2 4.2 0 0 0 9.8 20.5h4.4a4.2 4.2 0 0 0 3.5-6.6l-4.2-6.2V3.5" fill="currentColor" fill-opacity="0.18" />' +
        '<path d="M12.6 11.4 10.4 14.8h2.2l-.8 3.2 2.6-3.8h-2.1l.3-2.8Z" fill="currentColor" fill-opacity="0.45" />'
    },
    anvil: {
      category: "actions",
      label: "Kucie / Kowadło",
      color: "#f59e0b",
      body:
        '<path d="M3.5 8.5h15.5l2 2.5-3.5 2H15l1.5 5.5H7.5L9 13H6.5C4.5 13 3.5 11.2 3.5 8.5Z" fill="currentColor" fill-opacity="0.22" />' +
        '<path d="M5 19.5h14M10 4.5l2 2 2-2" />'
    },
    trade: {
      category: "actions",
      label: "Handel / Kupiec",
      color: "#fbbf24",
      body:
        '<path d="M12 4v16M5 8h14M7 8 4.5 13.5a2.8 2.8 0 0 0 5 0L7 8ZM17 8l-2.5 5.5a2.8 2.8 0 0 0 5 0L17 8ZM8.5 20h7" fill="currentColor" fill-opacity="0.14" />'
    },
    target: {
      category: "actions",
      label: "Celownik",
      color: "#facc15",
      body:
        '<circle cx="12" cy="12" r="7" fill="currentColor" fill-opacity="0.12" />' +
        '<circle cx="12" cy="12" r="2.2" fill="currentColor" fill-opacity="0.35" />' +
        '<path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />'
    },
    skull: {
      category: "actions",
      label: "Czaszka / Zabójstwa",
      color: "#e2e8f0",
      body:
        '<path d="M12 3.5c-4.4 0-7.5 3-7.5 7 0 2.5 1.3 4.6 3.2 5.7v2.8h8.6v-2.8c1.9-1.1 3.2-3.2 3.2-5.7 0-4-3.1-7-7.5-7Z" fill="currentColor" fill-opacity="0.18" />' +
        '<circle cx="9.2" cy="11" r="1.4" fill="currentColor" />' +
        '<circle cx="14.8" cy="11" r="1.4" fill="currentColor" />' +
        '<path d="M10.2 19v-2.2M12 19v-2.2M13.8 19v-2.2" />'
    },
    dice: {
      category: "actions",
      label: "Wzmocnienie / Losowanie",
      color: "#f59e0b",
      body:
        '<rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" fill-opacity="0.18" />' +
        '<circle cx="8.5" cy="8.5" r="1.1" fill="currentColor" />' +
        '<circle cx="15.5" cy="8.5" r="1.1" fill="currentColor" />' +
        '<circle cx="12" cy="12" r="1.1" fill="currentColor" />' +
        '<circle cx="8.5" cy="15.5" r="1.1" fill="currentColor" />' +
        '<circle cx="15.5" cy="15.5" r="1.1" fill="currentColor" />'
    },
    sparkle: {
      category: "actions",
      label: "Magia / Zaklęcie",
      color: "#d8b4fe",
      body:
        '<path d="M12 2.5 14.3 9.7 21.5 12l-7.2 2.3L12 21.5 9.7 14.3 2.5 12l7.2-2.3L12 2.5Z" fill="currentColor" fill-opacity="0.22" />' +
        '<path d="M18.5 3.5v3M17 5h3" />'
    },
    altar: {
      category: "actions",
      label: "Ołtarz / Kapliczka",
      color: "#f43f5e",
      body:
        '<path d="M6 19.5h12M7.5 16h9l-1-6.5h-7l-1 6.5Z" fill="currentColor" fill-opacity="0.18" />' +
        '<path d="M12 3.5c1.5 1.8 2.2 3.2 2.2 4.3a2.2 2.2 0 1 1-4.4 0c0-1.1.7-2.5 2.2-4.3Z" fill="currentColor" fill-opacity="0.35" />' +
        '<path d="M5 19.5 6.5 16h11l1.5 3.5" />'
    },

    // =========================================================================
    // 3. STATUSY I BUFFY (statuses)
    // =========================================================================
    fire: {
      category: "statuses",
      label: "Ogień / Podpalenie",
      color: "#fb923c",
      body:
        '<path d="M12.5 2.8c.5 3-1.8 4.8-1.8 7.1 0 1.1.8 1.9 1.8 1.9 1.3 0 2.2-1.2 2.5-2.6 2.2 1.6 3.5 4 3.5 6.4a6.5 6.5 0 1 1-13 0c0-4 2.7-7.7 7-12.8Z" fill="currentColor" fill-opacity="0.25" />'
    },
    ice: {
      category: "statuses",
      label: "Lód / Mróz",
      color: "#67e8f9",
      body:
        '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />' +
        '<path d="M9.8 5.2 12 7.2l2.2-2M9.8 18.8 12 16.8l2.2 2M5.5 10.6 8 10l-.6-2.5M18.5 13.4 16 14l.6 2.5" />'
    },
    poison: {
      category: "statuses",
      label: "Trucizna / Jad",
      color: "#4ade80",
      body:
        '<path d="M12 3c0 0-6 6.7-6 11a6 6 0 1 0 12 0c0-4.3-6-11-6-11Z" fill="currentColor" fill-opacity="0.22" />' +
        '<circle cx="10.2" cy="14" r="1" fill="currentColor" />' +
        '<circle cx="13.8" cy="14" r="1" fill="currentColor" />' +
        '<path d="M10.5 17.2h3" />'
    },
    lightning: {
      category: "statuses",
      label: "Błyskawica",
      color: "#fde047",
      body:
        '<polygon points="13.2 2.5 5.2 13.2 11.4 13.2 10.2 21.5 18.8 10.8 12.6 10.8" fill="currentColor" fill-opacity="0.28" />'
    },
    barrier: {
      category: "statuses",
      label: "Magiczna bariera",
      color: "#60a5fa",
      body:
        '<polygon points="12 2.8 19.6 7.2 19.6 16.8 12 21.2 4.4 16.8 4.4 7.2" fill="currentColor" fill-opacity="0.2" />' +
        '<polygon points="12 6.8 16.2 9.2 16.2 14.8 12 17.2 7.8 14.8 7.8 9.2" fill="none" />'
    },
    speed: {
      category: "statuses",
      label: "Prędkość / Pośpiech",
      color: "#38bdf8",
      body:
        '<path d="M3.5 9h8M5.5 13h7M3.5 17h6" />' +
        '<path d="M13 6.5 20.5 12 13 17.5V14l-3.5-2 3.5-2V6.5Z" fill="currentColor" fill-opacity="0.25" />'
    },
    crit: {
      category: "statuses",
      label: "Cios krytyczny",
      color: "#facc15",
      body:
        '<path d="M12 2.5 14 8.5 20.5 6.5 16 11.8 21.5 15 15 15.6 16 21.5 11.6 16.8 6.5 20.5 8.5 14.2 2.5 12 8.5 9.8 6.5 4.5 11.2 8.2 12 2.5Z" fill="currentColor" fill-opacity="0.24" />'
    },
    crown: {
      category: "statuses",
      label: "Korona czempiona",
      color: "#facc15",
      body:
        '<path d="M3.5 17.5 5 7.5l4.6 4.2L12 5.5l2.4 6.2L19 7.5l1.5 10H3.5Z" fill="currentColor" fill-opacity="0.24" />' +
        '<path d="M4.5 20h15" />'
    },
    stun: {
      category: "statuses",
      label: "Ogłuszenie",
      color: "#fef08a",
      body:
        '<ellipse cx="12" cy="12" rx="8.5" ry="4.2" transform="rotate(-18 12 12)" />' +
        '<circle cx="6.2" cy="8.5" r="1.5" fill="currentColor" />' +
        '<circle cx="18.2" cy="14.2" r="1.5" fill="currentColor" />' +
        '<path d="M12 5.5v3M10.5 7h3" />'
    },
    leech: {
      category: "statuses",
      label: "Kradzież życia",
      color: "#fb7185",
      body:
        '<path d="M12 3.2S6.5 9.6 6.5 14a5.5 5.5 0 1 0 11 0c0-4.4-5.5-10.8-5.5-10.8Z" fill="currentColor" fill-opacity="0.24" />' +
        '<path d="M12 11.5v5M9.5 14h5" />'
    },
    bleed: {
      category: "statuses",
      label: "Krwawienie",
      color: "#e11d48",
      body:
        '<path d="M12 3S6.2 9.8 6.2 14.3a5.8 5.8 0 1 0 11.6 0C17.8 9.8 12 3 12 3Z" fill="currentColor" fill-opacity="0.32" />' +
        '<path d="M9.5 15.2a2.7 2.7 0 0 0 2.5 2.4" />'
    },
    sunder: {
      category: "statuses",
      label: "Rozbicie Pancerza",
      color: "#f97316",
      body:
        '<path d="M12 3 4.8 6v5.8c0 4.6 3.1 8 7.2 9.4 4.1-1.4 7.2-4.8 7.2-9.4V6L12 3Z" fill="currentColor" fill-opacity="0.2" />' +
        '<path d="M13.5 5.2 10.6 10l2.8 1.5-2.6 5.5" />'
    },
    warning: {
      category: "statuses",
      label: "Ostrzeżenie",
      color: "#fca5a5",
      body:
        '<path d="M12 3.4 21 19.5H3L12 3.4Z" fill="currentColor" fill-opacity="0.2" />' +
        '<path d="M12 9.5v4.5M12 16.8h.01" />'
    },
    hourglass: {
      category: "statuses",
      label: "Spowolnienie czasu",
      color: "#facc15",
      body:
        '<path d="M6.5 3.5h11M6.5 20.5h11M7.5 3.5v3.2c0 2.3 4.5 4.2 4.5 5.3s-4.5 3-4.5 5.3v3.2h9v-3.2c0-2.3-4.5-4.2-4.5-5.3s4.5-3 4.5-5.3V3.5" fill="currentColor" fill-opacity="0.16" />'
    },

    // =========================================================================
    // 4. UI I NAWIGACJA (ui)
    // =========================================================================
    backpack: {
      category: "ui",
      label: "Ekwipunek / Plecak",
      color: "#fef08a",
      body:
        '<path d="M9 6.5V5a3 3 0 0 1 6 0v1.5" />' +
        '<rect x="5" y="6.5" width="14" height="14" rx="3" fill="currentColor" fill-opacity="0.18" />' +
        '<path d="M5 12h14M10 12v2.5h4V12" />'
    },
    shop: {
      category: "ui",
      label: "Sklep",
      color: "#fbbf24",
      body:
        '<path d="M4 9.5 5.5 4.5h13L20 9.5a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-6 0Z" fill="currentColor" fill-opacity="0.22" />' +
        '<path d="M5.5 11.5v8h13v-8M10 19.5v-5h4v5" />'
    },
    map: {
      category: "ui",
      label: "Mapa",
      color: "#fef08a",
      body:
        '<polygon points="3.5 6.2 9 4 15 6.5 20.5 4.2 20.5 17.8 15 20 9 17.5 3.5 19.8" fill="currentColor" fill-opacity="0.18" />' +
        '<path d="M9 4v13.5M15 6.5V20" />'
    },
    spells: {
      category: "ui",
      label: "Księga zaklęć",
      color: "#d8b4fe",
      body:
        '<path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v12.5H7.5A2.5 2.5 0 0 0 5 21V4.5Z" fill="currentColor" fill-opacity="0.18" />' +
        '<path d="M5 17.5h14M12 8l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1L12 8Z" />'
    },
    settings: {
      category: "ui",
      label: "Ustawienia",
      color: "#cbd5e1",
      body:
        '<circle cx="12" cy="12" r="3.2" fill="currentColor" fill-opacity="0.22" />' +
        '<path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" />' +
        '<circle cx="12" cy="12" r="6.8" stroke-dasharray="3.2 2.2" />'
    },
    sound_on: {
      category: "ui",
      label: "Dźwięk włączony",
      color: "#e2e8f0",
      body:
        '<polygon points="4 9.5 8.5 9.5 13.5 5.5 13.5 18.5 8.5 14.5 4 14.5" fill="currentColor" fill-opacity="0.2" />' +
        '<path d="M16.5 9.2a4.2 4.2 0 0 1 0 5.6M19 6.8a7.4 7.4 0 0 1 0 10.4" />'
    },
    sound_off: {
      category: "ui",
      label: "Dźwięk wyciszony",
      color: "#f87171",
      body:
        '<polygon points="4 9.5 8.5 9.5 13.5 5.5 13.5 18.5 8.5 14.5 4 14.5" fill="currentColor" fill-opacity="0.16" />' +
        '<path d="M16.5 9.5 21 14M21 9.5 16.5 14" />'
    },
    pause: {
      category: "ui",
      label: "Pauza",
      color: "#e2e8f0",
      body:
        '<rect x="6" y="5" width="4.2" height="14" rx="1" fill="currentColor" fill-opacity="0.26" />' +
        '<rect x="13.8" y="5" width="4.2" height="14" rx="1" fill="currentColor" fill-opacity="0.26" />'
    },
    play: {
      category: "ui",
      label: "Start / Wznów",
      color: "#4ade80",
      body:
        '<polygon points="6.5 4.8 19.5 12 6.5 19.2" fill="currentColor" fill-opacity="0.26" />'
    },
    fast_forward: {
      category: "ui",
      label: "Prędkość gry",
      color: "#facc15",
      body:
        '<polygon points="4 6 12 12 4 18" fill="currentColor" fill-opacity="0.22" />' +
        '<polygon points="12.5 6 20.5 12 12.5 18" fill="currentColor" fill-opacity="0.22" />'
    },
    lock: {
      category: "ui",
      label: "Zablokowane",
      color: "#94a3b8",
      body:
        '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2" fill="currentColor" fill-opacity="0.18" />' +
        '<path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7M12 14.5v2" />'
    },
    trophy: {
      category: "ui",
      label: "Trofeum / Zwycięstwo",
      color: "#facc15",
      body:
        '<path d="M7 4.5h10v5a5 5 0 0 1-10 0v-5Z" fill="currentColor" fill-opacity="0.24" />' +
        '<path d="M7 6.5H4.2a2.5 2.5 0 0 0 2.8 4.2M17 6.5h2.8A2.5 2.5 0 0 1 17 10.7M12 14.5v4M8 20h8" />'
    },
    bell: {
      category: "ui",
      label: "Powiadomienie",
      color: "#facc15",
      body:
        '<path d="M6.5 16.5h11l-1.3-2.2V10a4.2 4.2 0 1 0-8.4 0v4.3l-1.3 2.2Z" fill="currentColor" fill-opacity="0.22" />' +
        '<path d="M10.2 19.2a2 2 0 0 0 3.6 0" />'
    },
    arrow_up: {
      category: "ui",
      label: "Wzrost / Lepsze",
      color: "#4ade80",
      body:
        '<path d="M12 19V5.5M6.5 11 12 5.5 17.5 11" />'
    },
    arrow_down: {
      category: "ui",
      label: "Spadek / Gorsze",
      color: "#f87171",
      body:
        '<path d="M12 5v13.5M6.5 13 12 18.5 17.5 13" />'
    },
    arrow_right: {
      category: "ui",
      label: "Dalej",
      color: "#c99738",
      body:
        '<path d="M5 12h13.5M13 6.5 18.5 12 13 17.5" />'
    },
    chevron_down: {
      category: "ui",
      label: "Rozwiń",
      color: "#c4bdd4",
      body:
        '<path d="M6.5 9.5 12 15l5.5-5.5" />'
    },
    close: {
      category: "ui",
      label: "Zamknij",
      color: "#fca5a5",
      body:
        '<path d="M6 6l12 12M18 6 6 18" />'
    },
    reset: {
      category: "ui",
      label: "Reset / Od nowa",
      color: "#fca5a5",
      body:
        '<path d="M4.5 12a7.5 7.5 0 1 1 2.2 5.3" />' +
        '<path d="M4.5 16.5V12h4.5" />'
    },
    check: {
      category: "ui",
      label: "Potwierdź",
      color: "#4ade80",
      body:
        '<path d="M5 12.5 9.8 17.2 19.2 7.2" />'
    },
    clock: {
      category: "ui",
      label: "Czas mapy",
      color: "#cbd5e1",
      body:
        '<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.14" />' +
        '<path d="M12 7.5V12l3.2 2" />'
    },
    horde: {
      category: "ui",
      label: "Wielkość hord",
      color: "#fb923c",
      body:
        '<circle cx="8.5" cy="9" r="2.5" fill="currentColor" fill-opacity="0.2" />' +
        '<circle cx="15.5" cy="9" r="2.5" fill="currentColor" fill-opacity="0.2" />' +
        '<path d="M3.5 19c0-2.8 2.2-4.8 5-4.8s5 2 5 4.8M11.8 14.8c.9-.4 2.2-.6 3.7-.6 2.8 0 5 2 5 4.8" />'
    },
    talent: {
      category: "ui",
      label: "Drzewko talentów",
      color: "#facc15",
      body:
        '<circle cx="12" cy="5.5" r="2.2" fill="currentColor" fill-opacity="0.26" />' +
        '<circle cx="6" cy="18" r="2.2" fill="currentColor" fill-opacity="0.26" />' +
        '<circle cx="18" cy="18" r="2.2" fill="currentColor" fill-opacity="0.26" />' +
        '<path d="M12 7.7V12M12 12l-4.8 4.2M12 12l4.8 4.2" />'
    }
  };

  const FALLBACK_BODY =
    '<polygon points="12 4 20 12 12 20 4 12" fill="currentColor" fill-opacity="0.18" />';

  function escapeAttr(val) {
    return String(val)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /**
   * Renderuje ikonę jako czysty inline SVG.
   * @param {string} name - klucz z IconLibrary.ICONS
   * @param {object} [opts]
   * @param {number} [opts.size=18]
   * @param {string} [opts.color] - nadpisuje domyślny kolor ikony (np. "currentColor" lub "#facc15")
   * @param {string} [opts.className=""]
   * @param {string} [opts.title=""]
   * @param {number} [opts.strokeWidth=1.85]
   */
  function render(name, opts = {}) {
    const def = ICONS[name];
    const size = Number.isFinite(opts.size) ? opts.size : 18;
    const color = opts.color || (def && def.color) || DEFAULT_COLOR;
    const strokeWidth = Number.isFinite(opts.strokeWidth) ? opts.strokeWidth : 1.85;
    const cls = opts.className ? `gothic-ico ${opts.className}` : "gothic-ico";
    const body = def ? def.body : FALLBACK_BODY;
    const titleTag = opts.title ? `<title>${escapeAttr(opts.title)}</title>` : "";
    const aria = opts.title ? `role="img" aria-label="${escapeAttr(opts.title)}"` : 'aria-hidden="true"';

    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ` +
      `width="${size}" height="${size}" fill="none" stroke="currentColor" ` +
      `stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" ` +
      `class="${escapeAttr(cls)}" style="color:${escapeAttr(color)}" ${aria}>` +
      `${titleTag}${body}</svg>`
    );
  }

  // Cache dla Canvas (data URI + obrazy SVG)
  const _uriCache = new Map();
  const _imgCache = new Map();

  function toDataUri(name, opts = {}) {
    const def = ICONS[name];
    const size = Number.isFinite(opts.size) ? opts.size : 24;
    const color = opts.color || (def && def.color) || "#f8fafc";
    const strokeWidth = Number.isFinite(opts.strokeWidth) ? opts.strokeWidth : 2;
    const key = `${name}|${size}|${color}|${strokeWidth}`;
    if (_uriCache.has(key)) return _uriCache.get(key);

    const body = (def ? def.body : FALLBACK_BODY).replace(/currentColor/g, color);
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ` +
      `width="${size}" height="${size}" fill="none" stroke="${color}" ` +
      `stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">` +
      `${body}</svg>`;
    const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    _uriCache.set(key, uri);
    return uri;
  }

  /**
   * Rysuje ikonę bezpośrednio na 2D Canvas (wyśrodkowaną w punkcie x, y).
   * Korzysta z leniwego cache'a obiektów Image (zero alokacji w pętli gry).
   */
  function drawOnCanvas(ctx, name, x, y, size = 16, color = null) {
    if (!ctx || typeof Image === "undefined") return false;
    const def = ICONS[name];
    const resolvedColor = color || (def && def.color) || "#f8fafc";
    const cacheKey = `${name}|${resolvedColor}`;
    let img = _imgCache.get(cacheKey);
    if (!img) {
      img = new Image();
      img.src = toDataUri(name, { size: 32, color: resolvedColor, strokeWidth: 2.1 });
      _imgCache.set(cacheKey, img);
    }
    if (img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
      return true;
    }
    return false;
  }

  function has(name) {
    return Object.prototype.hasOwnProperty.call(ICONS, name);
  }

  function list(category = null) {
    const keys = Object.keys(ICONS);
    if (!category) return keys;
    return keys.filter((k) => ICONS[k].category === category);
  }

  function getMeta(name) {
    const def = ICONS[name];
    if (!def) return null;
    return { name, category: def.category, label: def.label, color: def.color };
  }

  return {
    CATEGORIES,
    ICONS,
    render,
    toDataUri,
    drawOnCanvas,
    has,
    list,
    getMeta
  };
});
