/* ============================================================================
 * ContentCatalog — Deklaratywny Katalog Ekspansji (Horda Podziemi v0.5.0)
 * Właściciel: ROLA C (Projektant Treści i Ekspansji)
 *
 * Zawiera czyste definicje danych gotowe do integracji z HordeEngine (ROLA A),
 * HordeRenderer/UI (ROLA B) oraz AudioEngine (ROLA D):
 *  - GEAR_ICON_POOLS      (92 jednolite ikony Dark Fantasy 128x128 w img/icons/v2/)
 *  - OFFHAND_RULES        (deklaratywna kompatybilność Drugiej Ręki dla 5 klas broni)
 *  - VFX_SHEETS           (arkusze efektów wizualnych zaklęć)
 *  - HERO_DIR_SHEETS      (arkusze 8-kierunkowego biegu bohatera)
 *  - WEAPON_CLASSES       (5 klas broni pod ruch WASD z ikonami v2 i liczbowym classPassive)
 *  - STATUS_EFFECTS       (9 efektów broni, bohatera i wrogów z konkretnymi liczbami)
 *  - WEAPON_TRAITS        (12 właściwości specjalnych pod Ekwipunek 2.5)
 *  - GEAR_SLOTS           (8-slotowy układ Ekwipunku 2.5)
 *  - EXTRA_GEAR_CATALOG   (nowe sloty: Hełm, Buty, Amulet, Druga Ręka — Tarcza/Kołczan/Fokus)
 *  - ENEMY_ROLES          (8 ról taktycznych przeciwników)
 *  - EXPANSION_ENEMIES    (20 nowych, spójnych mobów Dark Fantasy 768x256, 4 na każdy z 5 biomów)
 *  - BOSS_UNIQUES         (5 kultowych unikatów z bossów zmieniających grę na WASD)
 *  - MAP_MODS_V2          (14 modyfikatorów map w 3 kategoriach: Środowisko, Horda, Skarby)
 *  - MAP_TIERS_RARITY     (4 poziomy losowania mapy w Urządzeniu do Map)
 *  - MAP_EVENTS           (6 fizycznych, animowanych zdarzeń na arenie)
 *  - ELEMENTAL_REACTIONS  (6 reakcji żywiołów i statusów)
 *  - BREAKTHROUGH_CARDS   (10 kart synergii klas broni + 5 Paktów Ryzyka vs Mocy)
 *  - BOUNTY_CONTRACTS     (10 Zleceń Dnia na Tablicę Kontraktów w Kryjówce)
 *  - HIDEOUT_STATIONS     (7 stanowisk 2.5D w Kryjówce 1280x720)
 *  - IGNIS_TEASER_LINES   (5 kwestii Kowala Ignisa zapowiadających Kuźnię w v0.6.0)
 *
 * Wspiera przeglądarkę (window.ContentCatalog) oraz Node/CommonJS (module.exports).
 * ============================================================================ */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ContentCatalog = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const CATALOG_VERSION = "v0.5.5";

  const RARITY_ORDER = ["common", "rare", "epic", "legendary", "unique"];

  const ARROW_PROJECTILE_SPRITE = "img/projectiles/arrow01.png";

  // ===========================================================================
  // 0. JEDNOLITE IKONY DARK FANTASY v2 (92 ikony), REGUŁY DRUGIEJ RĘKI, VFX I BIEG
  //    + v0.5.5 CENTRALNY MANIFEST ASSETÓW WIELOKLATKOWYCH (DROP-IN POD NANO BANANA 3)
  // ===========================================================================
  const VFX_SHEETS = {
    primary: "img/vfx/spell_vfx_1.png",
    secondary: "img/vfx/spell_vfx_2.png"
  };

  const HERO_DIR_SHEETS = {
    se: "img/player/prototype/hero-run-se-sheet.png",
    ne: "img/player/prototype/hero-run-ne-sheet.png",
    side: "img/player/prototype/hero-walk-weapons-sheet.png",
    run6f: "img/player/v3/hero_run_6f.png"
  };

  /**
   * Centralny manifest wieloklatkowych assetów v0.5.5 („Zero Geometrii”).
   * Każdy wpis ma `src`, siatkę `cols`×`rows`, `fps` oraz flagę `needsNanoBanana`:
   *   - false = już wygenerowane bezpośrednio przez Nano Banana 3 ✅
   *   - true  = TODO(NANO_BANANA_SWAP): tymczasowy kompozyt z naszych pixel-artów;
   *             podmiana samego pliku PNG pod ścieżką `src` (z tą samą siatką cols×rows)
   *             automatycznie zaktualizuje całą grę BEZ zmian w kodzie!
   */
  const V055_ASSETS = {
    hero: {
      // TODO(NANO_BANANA_SWAP): Wiersze 0..2 (sword/bow/daggers) są z Nano Banana 3 ✅;
      // wiersze 3..4 (warhammer/staff) można opcjonalnie podmienić natywnymi 6-klatkowymi z Nano Banana 3.
      run6f: { src: "img/player/v3/hero_run_6f.png", cols: 6, rows: 5, frameW: 280, frameH: 280, fps: 12, needsNanoBanana: true, note: "Wiersze 3-4 (Młot Dwuręczny, Kostur) do ewentualnego upgrade 6-klatkowego z Nano Banana 3; wiersze 0-2 już wygenerowane z NB3." }
    },
    vfx: {
      // v0.5.6: 100% efektów VFX (wszystkie 10 arkuszy wieloklatkowych!) wygenerowane z Nano Banana 3 ✅!
      barrel_idle:      { src: "img/vfx/v3/barrel_idle_sheet.png",      cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 10, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (6-klatkowa beczka z lontem i pulsującą runą)" },
      barrel_explosion: { src: "img/vfx/v3/barrel_explosion_sheet.png", cols: 8, rows: 1, frameW: 256, frameH: 256, fps: 16, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (8-klatkowa eksplozja beczki prochu z odłamkami i dymem)" },
      meteor_drop:      { src: "img/vfx/v3/meteor_drop_sheet.png",      cols: 8, rows: 1, frameW: 256, frameH: 256, fps: 14, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (8-klatkowy spadający meteor + ognisty krater lawowy)" },
      acid_fissure:     { src: "img/vfx/v3/acid_fissure_sheet.png",     cols: 6, rows: 1, frameW: 256, frameH: 160, fps: 8,  needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (6-klatkowa bulgocząca kałuża kwasu)" },
      frost_nova:       { src: "img/vfx/v3/frost_nova_sheet.png",       cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 15, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (6-klatkowa Lodowa Nowa 360° — wybuch kryształów lodu)" },
      fire_wave:        { src: "img/vfx/v3/fire_wave_sheet.png",        cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 15, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (6-klatkowa Fala Ognia 360°)" },
      corpse_boom:      { src: "img/vfx/v3/corpse_boom_sheet.png",      cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 15, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (6-klatkowy epicki Wybuch Zwłok — krew, kości i fiolet)" },
      lightning_burst:  { src: "img/vfx/v3/lightning_burst_sheet.png",  cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 16, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (6-klatkowy impuls Łańcucha Błyskawic / Porażenia)" },
      arcane_nova:      { src: "img/vfx/v3/arcane_nova_sheet.png",      cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 15, needsNanoBanana: false, note: "Wygenerowane na bazie Nano Banana 3 ✅ (6-klatkowa Fala Tajemna / Ametystowa Nowa 360°)" },
      telegraph_sigil:  { src: "img/vfx/v3/telegraph_sigil_sheet.png",  cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 10, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (6-klatkowy runiczny telegraf ataku na podłodze)" },
      portal_vortex:    { src: "img/vfx/v3/portal_vortex_sheet.png",    cols: 8, rows: 1, frameW: 256, frameH: 192, fps: 12, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (8-klatkowy wirujący Portal Mapy w Kryjówce)" }
    },
    props: {
      vendor_zdzislaw:  { src: "img/props/v3/vendor_zdzislaw_sheet.png",  cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 5,  needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅" },
      stash_chest:      { src: "img/props/v3/stash_chest_sheet.png",      cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 10, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅" },
      training_dummy:   { src: "img/props/v3/training_dummy_sheet.png",   cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 14, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅" },
      boss_trophies:    { src: "img/props/v3/boss_trophies_sheet.png",    cols: 5, rows: 1, frameW: 160, frameH: 192, fps: 1,  needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅" },
      torch_flame:      { src: "img/props/v3/torch_flame_sheet.png",      cols: 6, rows: 1, frameW: 128, frameH: 160, fps: 12, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (6-klatkowy płomień ściennej pochodni Kryjówki)" }
    },
    ui: {
      // v0.5.6: 100% Kutych Elementów UI „Sanktuarium Kutych Relikwii” + Ramka Bossa wygenerowane z Nano Banana 3 ✅!
      orb_frame_hp:       { src: "img/ui/v3/orb_frame_hp.png",       width: 256,  height: 256, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Kuta oprawa Kuli Krwi HP z rubinami)" },
      orb_frame_mp:       { src: "img/ui/v3/orb_frame_mp.png",       width: 256,  height: 256, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Kuta oprawa Kuli Many MP z szafirami)" },
      hud_altar_frame:    { src: "img/ui/v3/hud_altar_frame.png",    width: 960,  height: 136, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Niski kuty gotycki Ołtarz Akcji dolnego HUD)" },
      boss_bar_frame:     { src: "img/ui/v3/boss_bar_frame.png",     width: 768,  height: 96,  needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Kuta gotycka ramka Paska Bossa z czaszkami)" },
      hud_hex_socket:     { src: "img/ui/v3/hud_hex_socket.png",     width: 128,  height: 128, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Kute sześciokątne gniazdo zaklęcia/akcji HUD)" },
      astrolabe_outer:    { src: "img/ui/v3/astrolabe_outer.png",    width: 512,  height: 512, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Zewnętrzny mosiężny pierścień Astrolabium)" },
      astrolabe_inner:    { src: "img/ui/v3/astrolabe_inner.png",    width: 512,  height: 512, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Wewnętrzny runiczny pierścień Astrolabium z klejnotami)" },
      oak_bounty_board:   { src: "img/ui/v3/oak_bounty_board.png",   width: 1024, height: 512, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Dębowa tablica listów gończych z kutymi narożnikami)" },
      parchment_contract: { src: "img/ui/v3/parchment_contract.png", width: 384,  height: 512, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Poszarpany pergamin z gwoździem i pieczęcią lakową)" },
      power_bg_frost:     { src: "img/ui/v3/power_bg_frost.png",     width: 512,  height: 160, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Malowane tło Karty Mocy — Mróz)" },
      power_bg_lightning: { src: "img/ui/v3/power_bg_lightning.png", width: 512,  height: 160, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Malowane tło Karty Mocy — Błyskawice)" },
      power_bg_fire:      { src: "img/ui/v3/power_bg_fire.png",      width: 512,  height: 160, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Malowane tło Karty Mocy — Ogień)" },
      power_bg_blood:     { src: "img/ui/v3/power_bg_blood.png",     width: 512,  height: 160, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Malowane tło Karty Mocy — Krew)" },
      power_bg_poison:    { src: "img/ui/v3/power_bg_poison.png",    width: 512,  height: 160, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Malowane tło Karty Mocy — Jad/Kwas)" },
      power_bg_shadow:    { src: "img/ui/v3/power_bg_shadow.png",    width: 512,  height: 160, needsNanoBanana: false, note: "Wygenerowane z Nano Banana 3 ✅ (Malowane tło Karty Mocy — Cień)" }
    }
  };

  /**
   * Manifest Batch A / v0.7.0 z bezpiecznymi fallbackami sprite'owymi (gdy Nano Banana 3 ma limit 429).
   * TODO(NANO_BANANA_SWAP): Po resecie quoty wygenerować targetSrc i przełączyć needsNanoBanana -> false.
   */
  const V070_ASSETS = {
    ui: {
      gamble_plaque_frame: {
        batch: "A",
        targetSrc: "img/ui/v3/gamble_plaque_frame.png",
        fallbackSrc: "img/ui/v3/hud_altar_frame.png",
        width: 384,
        height: 128,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Kuta gotycka tabliczka przycisku Hazardu 384x128)"
      },
      gamble_slots_sheet: {
        batch: "A",
        targetSrc: "img/ui/v3/gamble_slots_sheet.png",
        fallbackSrc: "img/ui/v3/hud_hex_socket.png",
        slotFallbacks: {
          weapon: "img/ui/v3/gamble_slot_weapon.png",
          shield: "img/ui/v3/gamble_slot_shield.png",
          helmet: "img/ui/v3/gamble_slot_helmet.png",
          armor: "img/ui/v3/gamble_slot_armor.png",
          boots: "img/ui/v3/gamble_slot_boots.png",
          amulet: "img/ui/v3/gamble_slot_amulet.png",
          ring: "img/ui/v3/gamble_slot_ring.png"
        },
        cols: 7,
        rows: 1,
        frameW: 128,
        frameH: 128,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Arkusz 7 tajemniczych ikon slotów Hazardu 7x1 + ikony indywidualne)"
      },
      map_mods_emblems_sheet: {
        batch: "A",
        targetSrc: "img/ui/v3/map_mods_emblems_sheet.png",
        fallbackSrc: "img/ui/v3/hud_hex_socket.png",
        cols: 7,
        rows: 2,
        frameW: 128,
        frameH: 128,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Arkusz 14 herbów afiksów mapy 7x2 w Astrolabium)"
      },
      mod_bg_treasure: {
        batch: "A",
        targetSrc: "img/ui/v3/mod_bg_treasure.png",
        fallbackSrc: "img/ui/v3/power_bg_fire.png",
        width: 512,
        height: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Malowane tło kart Prawa Skarbów 512x256)"
      },
      minimap_frame: {
        batch: "A",
        targetSrc: "img/ui/v3/minimap_frame.png",
        fallbackSrc: "img/ui/v3/boss_bar_frame.png",
        width: 392,
        height: 224,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Kuta gotycka ramka Minimapy / Radaru 392x224)"
      },
      ignis_ember: {
        batch: "E",
        targetSrc: "img/ui/v3/ignis_ember.png",
        fallbackSrc: "img/icons/v2/focuses/focus_2.png",
        width: 128,
        height: 128,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Ikona waluty Kuźni Ignisa — Żar Ignisa 128x128)"
      },
      rune_essence: {
        batch: "E",
        targetSrc: "img/ui/v3/rune_essence.png",
        fallbackSrc: "img/icons/v2/focuses/focus_4.png",
        width: 128,
        height: 128,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Ikona waluty Kuźni Ignisa — Esencja Runiczna 128x128)"
      },
      map_mods_act2_emblems_sheet: {
        batch: "P3",
        targetSrc: "img/ui/v3/map_mods_act2_emblems_sheet.png",
        fallbackSrc: "img/ui/v3/map_mods_emblems_sheet.png",
        cols: 3, rows: 1, frameW: 128, frameH: 128,
        needsNanoBanana: false,
        note: "v0.9.8 Herby 3 afiksów map Aktu II (384x128, 3x1)"
      },
      skill_tree_icons_sheet: {
        batch: "P6",
        targetSrc: "img/ui/v3/skill_tree_icons_sheet.png",
        fallbackSrc: "img/ui/v3/skill_tree_icons_sheet.png",
        cols: 8, rows: 4, frameW: 64, frameH: 64,
        needsNanoBanana: false,
        note: "v0.9.8 32 malowane ikony węzłów Drzewka [T] (512x256, 8x4 — w tym 4. rząd nowych 4. Stylów Broni)"
      },
      map_mods_extra_emblems_sheet: {
        batch: "P6",
        targetSrc: "img/ui/v3/map_mods_extra_emblems_sheet.png",
        fallbackSrc: "img/ui/v3/map_mods_emblems_sheet.png",
        cols: 4, rows: 1, frameW: 128, frameH: 128,
        needsNanoBanana: false,
        note: "v0.9.8 Herby 4 dodatkowych afiksów map Aktu I (512x128, 4x1)"
      },
      skill_node_unlock_burst_sheet: {
        batch: "P6",
        targetSrc: "img/ui/v3/skill_node_unlock_burst_sheet.png",
        fallbackSrc: "img/ui/v3/skill_node_unlock_burst_sheet.png",
        cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 16,
        needsNanoBanana: false,
        note: "v0.9.8 Rozbłysk odblokowania węzła Drzewka [T] (1152x192, 6x1)"
      },
      skill_tree_constellation_bg: {
        batch: "P6",
        targetSrc: "img/ui/v3/skill_tree_constellation_bg.png",
        fallbackSrc: "img/ui/v3/skill_tree_constellation_bg.png",
        width: 1024, height: 1024,
        needsNanoBanana: false,
        note: "v0.9.8 Gotyckie tło konstelacji Drzewka [T] (1024x1024)"
      },
      skill_crystal_frame: {
        batch: "P4",
        targetSrc: "img/icons/gems/prototype/skill_crystal_frame.png",
        fallbackSrc: "img/icons/gems/prototype/skill_crystal_frame.png",
        width: 256, height: 256,
        needsNanoBanana: false,
        note: "v0.9.8 Ośmiokątna kryształowa ramka Klejnotu Zaklęcia (256x256)"
      },
      support_orb_frame: {
        batch: "P4",
        targetSrc: "img/icons/gems/prototype/support_orb_frame.png",
        fallbackSrc: "img/icons/gems/prototype/support_orb_frame.png",
        width: 256, height: 256,
        needsNanoBanana: false,
        note: "v0.9.8 Okrągła runiczna ramka Klejnotu Wsparcia (256x256)"
      }
    },
    tiles: {
      throne_of_bones: {
        batch: "B",
        targetSrc: "img/backgrounds/v2/tile_1_throne.png",
        fallbackSrc: "img/backgrounds/v2/arena_1_throne.png",
        width: 512,
        height: 512,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Bezszwowy kafelek podłogi 512x512 — Tron Kości)"
      },
      burning_abyss: {
        batch: "B",
        targetSrc: "img/backgrounds/v2/tile_2_abyss.png",
        fallbackSrc: "img/backgrounds/v2/arena_2_abyss.png",
        width: 512,
        height: 512,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Bezszwowy kafelek podłogi 512x512 — Płonąca Otchłań)"
      },
      shadow_cathedral: {
        batch: "B",
        targetSrc: "img/backgrounds/v2/tile_3_cathedral.png",
        fallbackSrc: "img/backgrounds/v2/arena_3_cathedral.png",
        width: 512,
        height: 512,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Bezszwowy kafelek podłogi 512x512 — Katedra Cienia)"
      },
      forge_of_souls: {
        batch: "B",
        targetSrc: "img/backgrounds/v2/tile_4_forge.png",
        fallbackSrc: "img/backgrounds/v2/arena_4_forge.png",
        width: 512,
        height: 512,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Bezszwowy kafelek podłogi 512x512 — Kuźnia Dusz)"
      },
      ufo_orbit: {
        batch: "B",
        targetSrc: "img/backgrounds/v2/tile_5_orbit.png",
        fallbackSrc: "img/backgrounds/v2/arena_5_orbit.png",
        width: 512,
        height: 512,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Bezszwowy kafelek podłogi 512x512 — Orbita Lichwały)"
      }
    },
    vfx: {
      meteor_crater_sheet: {
        batch: "B",
        targetSrc: "img/vfx/v3/meteor_crater_sheet.png",
        fallbackSrc: "img/vfx/v3/meteor_drop_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 8,
        fallbackRows: 1,
        frameW: 256,
        frameH: 256,
        fps: 8,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Tlący krater lawowy po uderzeniu meteoru 1536x256, 6x1)"
      },
      acid_geyser_sheet: {
        batch: "B",
        targetSrc: "img/vfx/v3/acid_geyser_sheet.png",
        fallbackSrc: "img/vfx/v3/acid_fissure_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 256,
        frameH: 256,
        fps: 12,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Pionowy gejzer kwasu ze szczeliny 1536x256, 6x1)"
      },
      solar_pylon_sheet: {
        batch: "B",
        targetSrc: "img/vfx/v3/solar_pylon_sheet.png",
        fallbackSrc: "img/props/storm_obelisk.png",
        cols: 6,
        rows: 1,
        fallbackCols: 1,
        fallbackRows: 1,
        frameW: 192,
        frameH: 256,
        fps: 10,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Centralny Pylon Słoneczny 2.1x 1152x256, 6x1)"
      },
      solar_beam_sheet: {
        batch: "B",
        targetSrc: "img/vfx/v3/solar_beam_sheet.png",
        fallbackSrc: "img/vfx/v3/fire_wave_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 256,
        frameH: 128,
        fps: 14,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Animowana ognista wiązka Pylonu Słonecznego 1536x128, 6x1)"
      },
      frost_gale_sheet: {
        batch: "B",
        targetSrc: "img/vfx/v3/frost_gale_sheet.png",
        fallbackSrc: "img/vfx/v3/frost_nova_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 256,
        frameH: 160,
        fps: 12,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Szerokie pędzące wstęgi Lodowej Wichury 1536x160, 6x1)"
      },
      volatile_blood_orb_sheet: {
        batch: "B",
        targetSrc: "img/vfx/v3/volatile_blood_orb_sheet.png",
        fallbackSrc: "img/vfx/v3/corpse_boom_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 256,
        frameH: 256,
        fps: 12,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Pęczniejąca kula Wybuchowej Krwi 1536x256, 6x1)"
      },
      eclipse_brazier_sheet: {
        batch: "B",
        targetSrc: "img/vfx/v3/eclipse_brazier_sheet.png",
        fallbackSrc: "img/props/v3/torch_flame_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 192,
        frameH: 224,
        fps: 11,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Płonący kandelabr Krwawego Zaćmienia 1152x224, 6x1)"
      },
      enemy_totem_sheet: {
        batch: "B",
        targetSrc: "img/vfx/v3/enemy_totem_sheet.png",
        fallbackSrc: "img/props/storm_obelisk.png",
        cols: 6,
        rows: 2,
        fallbackCols: 1,
        fallbackRows: 1,
        frameW: 192,
        frameH: 224,
        fps: 10,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Animowany Totem wrogów 1152x448, 6x2: Rząd 0 Tarcza/Lód, Rząd 1 Burza/Klątwa)"
      },
      cage_exit_chevron_sheet: {
        batch: "C",
        targetSrc: "img/vfx/v3/cage_exit_chevron_sheet.png",
        fallbackSrc: "img/vfx/v3/telegraph_sigil_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 192,
        frameH: 192,
        fps: 12,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Animowane strzałki otwartej bramy wyjściowej Klatki Jarvana 1152x192, 6x1)"
      },
      commander_banner_sheet: {
        batch: "C",
        targetSrc: "img/vfx/v3/commander_banner_sheet.png",
        fallbackSrc: "img/props/v3/torch_flame_sheet.png",
        cols: 6,
        rows: 3,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 192,
        frameH: 224,
        fps: 10,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Sztandar i emblematy wsparcia Dowódcy 1152x672, 6x3: Furia / Bastion / Szał)"
      },
      commander_aura_sheet: {
        batch: "C",
        targetSrc: "img/vfx/v3/commander_aura_sheet.png",
        fallbackSrc: "img/vfx/v3/arcane_nova_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 256,
        frameH: 256,
        fps: 10,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Obrotowa aura wsparcia Dowódcy pod stopami hordy 1536x256, 6x1)"
      },
      mana_singularity_sheet: {
        batch: "P3",
        targetSrc: "img/vfx/v3/mana_singularity_sheet.png",
        fallbackSrc: "img/vfx/v3/arcane_nova_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 256,
        frameH: 256,
        fps: 10,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Kryształ Rezonansu / Osobliwość Many 1536x256, 6x1)"
      },
      frost_totem_sheet: {
        batch: "P3",
        targetSrc: "img/vfx/v3/frost_totem_sheet.png",
        fallbackSrc: "img/props/storm_obelisk.png",
        cols: 6,
        rows: 1,
        fallbackCols: 1,
        fallbackRows: 1,
        frameW: 192,
        frameH: 256,
        fps: 10,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Sojuszniczy Lodowy Totem Strażniczy 1152x256, 6x1)"
      },
      storm_cyclone_sheet: {
        batch: "P3",
        targetSrc: "img/vfx/v3/storm_cyclone_sheet.png",
        fallbackSrc: "img/vfx/v3/portal_vortex_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 8,
        fallbackRows: 1,
        frameW: 256,
        frameH: 256,
        fps: 14,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Wirujący Cyklon Burzy z błyskawicami 1536x256, 6x1)"
      },
      blood_lance_sheet: {
        batch: "P3",
        targetSrc: "img/vfx/v3/blood_lance_sheet.png",
        fallbackSrc: "img/vfx/v3/fire_wave_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 256,
        frameH: 128,
        fps: 14,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Przebijająca Włócznia Krwi 1536x128, 6x1)"
      },
      runic_mine_sheet: {
        batch: "P3",
        targetSrc: "img/vfx/v3/runic_mine_sheet.png",
        fallbackSrc: "img/vfx/v3/telegraph_sigil_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 192,
        frameH: 192,
        fps: 10,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Uzbrojona Runiczna Mina na podłodze 1152x192, 6x1)"
      },
      staff_supernova_beam_sheet: {
        batch: "P0",
        targetSrc: "img/vfx/v3/staff_supernova_beam_sheet.png",
        fallbackSrc: "img/vfx/v3/arcane_nova_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 256,
        frameH: 128,
        fps: 18,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Wiązka Supernowej Kostura — kanałowany promień plazmy 1536x128, 6x1)"
      },
      sword_cyclone_sheet: {
        batch: "P0",
        targetSrc: "img/vfx/v3/sword_cyclone_sheet.png",
        fallbackSrc: "img/vfx/v3/storm_cyclone_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 256,
        frameH: 256,
        fps: 18,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Ostrze Cyklonu 360° Miecza — stalowo-karmazynowy wir 1536x256, 6x1)"
      },
      reticle_cursor_free_sheet: {
        batch: "V096",
        targetSrc: "img/vfx/v3/reticle_cursor_free_sheet.png",
        fallbackSrc: "img/vfx/v3/reticle_cursor_free_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 128,
        frameH: 128,
        fps: 12,
        needsNanoBanana: false,
        note: "v0.9.6 High-Vis Celownik Kursora [C] z grubą obsydianową obwódką (768x128, 6x1)"
      },
      reticle_cursor_lock_sheet: {
        batch: "V096",
        targetSrc: "img/vfx/v3/reticle_cursor_lock_sheet.png",
        fallbackSrc: "img/vfx/v3/reticle_cursor_lock_sheet.png",
        cols: 6,
        rows: 1,
        fallbackCols: 6,
        fallbackRows: 1,
        frameW: 128,
        frameH: 128,
        fps: 12,
        needsNanoBanana: false,
        note: "v0.9.6 High-Vis Celownik Magnetycznego Locka [C] (768x128, 6x1)"
      },
      // v0.9.8 P2 Boss Act II VFX (6)
      boss_boruta_tongue_sheet: { batch: "P2", targetSrc: "img/vfx/v3/boss_boruta_tongue_sheet.png", fallbackSrc: "img/vfx/v3/boss_boruta_tongue_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 18, needsNanoBanana: false },
      boss_boruta_bubble_sheet: { batch: "P2", targetSrc: "img/vfx/v3/boss_boruta_bubble_sheet.png", fallbackSrc: "img/vfx/v3/boss_boruta_bubble_sheet.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 12, needsNanoBanana: false },
      boss_marzanna_blizzard_sheet: { batch: "P2", targetSrc: "img/vfx/v3/boss_marzanna_blizzard_sheet.png", fallbackSrc: "img/vfx/v3/boss_marzanna_blizzard_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 14, needsNanoBanana: false },
      boss_kronos_clockblade_sheet: { batch: "P2", targetSrc: "img/vfx/v3/boss_kronos_clockblade_sheet.png", fallbackSrc: "img/vfx/v3/boss_kronos_clockblade_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 18, needsNanoBanana: false },
      boss_kronos_gear_anchor_sheet: { batch: "P2", targetSrc: "img/vfx/v3/boss_kronos_gear_anchor_sheet.png", fallbackSrc: "img/vfx/v3/boss_kronos_gear_anchor_sheet.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 12, needsNanoBanana: false },
      chancery_time_zone_sheet: { batch: "P2", targetSrc: "img/vfx/v3/chancery_time_zone_sheet.png", fallbackSrc: "img/vfx/v3/chancery_time_zone_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 10, needsNanoBanana: false },
      // v0.9.8 P4 Weapon Styles VFX (10)
      dagger_shadow_clone_sheet: { batch: "P4", targetSrc: "img/vfx/v3/dagger_shadow_clone_sheet.png", fallbackSrc: "img/vfx/v3/dagger_shadow_clone_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 16, needsNanoBanana: false },
      bow_arrow_rain_sheet: { batch: "P4", targetSrc: "img/vfx/v3/bow_arrow_rain_sheet.png", fallbackSrc: "img/vfx/v3/bow_arrow_rain_sheet.png", cols: 8, rows: 1, frameW: 256, frameH: 256, fps: 16, needsNanoBanana: false },
      bow_ballista_bolt_sheet: { batch: "P4", targetSrc: "img/vfx/v3/bow_ballista_bolt_sheet.png", fallbackSrc: "img/vfx/v3/bow_ballista_bolt_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 18, needsNanoBanana: false },
      hammer_storm_arc_sheet: { batch: "P4", targetSrc: "img/vfx/v3/hammer_storm_arc_sheet.png", fallbackSrc: "img/vfx/v3/hammer_storm_arc_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 20, needsNanoBanana: false },
      sword_horizon_wave_sheet: { batch: "P4", targetSrc: "img/vfx/v3/sword_horizon_wave_sheet.png", fallbackSrc: "img/vfx/v3/sword_horizon_wave_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 18, needsNanoBanana: false },
      sword_riposte_judgment_sheet: { batch: "P4", targetSrc: "img/vfx/v3/sword_riposte_judgment_sheet.png", fallbackSrc: "img/vfx/v3/sword_riposte_judgment_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 18, needsNanoBanana: false },
      hammer_anvil_wave_sheet: { batch: "P4", targetSrc: "img/vfx/v3/hammer_anvil_wave_sheet.png", fallbackSrc: "img/vfx/v3/hammer_anvil_wave_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 16, needsNanoBanana: false },
      dagger_fan_blade_sheet: { batch: "P4", targetSrc: "img/vfx/v3/dagger_fan_blade_sheet.png", fallbackSrc: "img/vfx/v3/dagger_fan_blade_sheet.png", cols: 6, rows: 1, frameW: 128, frameH: 128, fps: 22, needsNanoBanana: false },
      dagger_toxic_plague_sheet: { batch: "P4", targetSrc: "img/vfx/v3/dagger_toxic_plague_sheet.png", fallbackSrc: "img/vfx/v3/dagger_toxic_plague_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 16, needsNanoBanana: false },
      staff_prism_comet_sheet: { batch: "P4", targetSrc: "img/vfx/v3/staff_prism_comet_sheet.png", fallbackSrc: "img/vfx/v3/staff_prism_comet_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 18, needsNanoBanana: false },
      // v0.9.8 P6 Zero Geometry Combat/Telegraphs/Events/Auras VFX (25)
      sword_slash_arc_sheet: { batch: "P6", targetSrc: "img/vfx/v3/sword_slash_arc_sheet.png", fallbackSrc: "img/vfx/v3/sword_slash_arc_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 22, needsNanoBanana: false },
      dagger_x_slash_sheet: { batch: "P6", targetSrc: "img/vfx/v3/dagger_x_slash_sheet.png", fallbackSrc: "img/vfx/v3/dagger_x_slash_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 24, needsNanoBanana: false },
      hammer_seismic_slam_sheet: { batch: "P6", targetSrc: "img/vfx/v3/hammer_seismic_slam_sheet.png", fallbackSrc: "img/vfx/v3/hammer_seismic_slam_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 16, needsNanoBanana: false },
      bow_ricochet_arrow_sheet: { batch: "P6", targetSrc: "img/vfx/v3/bow_ricochet_arrow_sheet.png", fallbackSrc: "img/vfx/v3/bow_ricochet_arrow_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 18, needsNanoBanana: false },
      hero_guard_parry_dome_sheet: { batch: "P6", targetSrc: "img/vfx/v3/hero_guard_parry_dome_sheet.png", fallbackSrc: "img/vfx/v3/hero_guard_parry_dome_sheet.png", cols: 6, rows: 2, frameW: 256, frameH: 256, fps: 14, needsNanoBanana: false },
      light_beam_sheet: { batch: "P6", targetSrc: "img/vfx/v3/light_beam_sheet.png", fallbackSrc: "img/vfx/v3/light_beam_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 18, needsNanoBanana: false },
      chain_lightning_arc_sheet: { batch: "P6", targetSrc: "img/vfx/v3/chain_lightning_arc_sheet.png", fallbackSrc: "img/vfx/v3/chain_lightning_arc_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 20, needsNanoBanana: false },
      sky_legendary_strike_sheet: { batch: "P6", targetSrc: "img/vfx/v3/sky_legendary_strike_sheet.png", fallbackSrc: "img/vfx/v3/sky_legendary_strike_sheet.png", cols: 8, rows: 1, frameW: 128, frameH: 512, fps: 16, needsNanoBanana: false },
      levelup_pillar_sheet: { batch: "P6", targetSrc: "img/vfx/v3/levelup_pillar_sheet.png", fallbackSrc: "img/vfx/v3/levelup_pillar_sheet.png", cols: 8, rows: 1, frameW: 256, frameH: 384, fps: 12, needsNanoBanana: false },
      spell_echo_ripple_sheet: { batch: "P6", targetSrc: "img/vfx/v3/spell_echo_ripple_sheet.png", fallbackSrc: "img/vfx/v3/spell_echo_ripple_sheet.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 16, needsNanoBanana: false },
      blood_verdict_slash_sheet: { batch: "P6", targetSrc: "img/vfx/v3/blood_verdict_slash_sheet.png", fallbackSrc: "img/vfx/v3/blood_verdict_slash_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 18, needsNanoBanana: false },
      fork_starburst_sheet: { batch: "P6", targetSrc: "img/vfx/v3/fork_starburst_sheet.png", fallbackSrc: "img/vfx/v3/fork_starburst_sheet.png", cols: 6, rows: 1, frameW: 128, frameH: 128, fps: 20, needsNanoBanana: false },
      hero_frenzy_aura_sheet: { batch: "P6", targetSrc: "img/vfx/v3/hero_frenzy_aura_sheet.png", fallbackSrc: "img/vfx/v3/hero_frenzy_aura_sheet.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 12, needsNanoBanana: false },
      hero_shadow_step_sheet: { batch: "P6", targetSrc: "img/vfx/v3/hero_shadow_step_sheet.png", fallbackSrc: "img/vfx/v3/hero_shadow_step_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 192, fps: 16, needsNanoBanana: false },
      hero_thc_aura_sheet: { batch: "P6", targetSrc: "img/vfx/v3/hero_thc_aura_sheet.png", fallbackSrc: "img/vfx/v3/hero_thc_aura_sheet.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 10, needsNanoBanana: false },
      keystone_auras_sheet: { batch: "P6", targetSrc: "img/vfx/v3/keystone_auras_sheet.png", fallbackSrc: "img/vfx/v3/keystone_auras_sheet.png", cols: 6, rows: 4, frameW: 192, frameH: 192, fps: 10, needsNanoBanana: false },
      spawn_rift_sheet: { batch: "P6", targetSrc: "img/vfx/v3/spawn_rift_sheet.png", fallbackSrc: "img/vfx/v3/spawn_rift_sheet.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 12, needsNanoBanana: false },
      event_blood_ritual_sheet: { batch: "P6", targetSrc: "img/vfx/v3/event_blood_ritual_sheet.png", fallbackSrc: "img/vfx/v3/event_blood_ritual_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 10, needsNanoBanana: false },
      event_breach_hand_sheet: { batch: "P6", targetSrc: "img/vfx/v3/event_breach_hand_sheet.png", fallbackSrc: "img/vfx/v3/event_breach_hand_sheet.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 10, needsNanoBanana: false },
      event_breach_ring_sheet: { batch: "P6", targetSrc: "img/vfx/v3/event_breach_ring_sheet.png", fallbackSrc: "img/vfx/v3/event_breach_ring_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 10, needsNanoBanana: false },
      telegraph_charge_lane_sheet: { batch: "P6", targetSrc: "img/vfx/v3/telegraph_charge_lane_sheet.png", fallbackSrc: "img/vfx/v3/telegraph_charge_lane_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 16, needsNanoBanana: false },
      telegraph_sniper_laser_sheet: { batch: "P6", targetSrc: "img/vfx/v3/telegraph_sniper_laser_sheet.png", fallbackSrc: "img/vfx/v3/telegraph_sniper_laser_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 18, needsNanoBanana: false },
      enemy_plasma_laser_sheet: { batch: "P6", targetSrc: "img/vfx/v3/enemy_plasma_laser_sheet.png", fallbackSrc: "img/vfx/v3/enemy_plasma_laser_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 18, needsNanoBanana: false },
      telegraph_cone_donut_sheet: { batch: "P6", targetSrc: "img/vfx/v3/telegraph_cone_donut_sheet.png", fallbackSrc: "img/vfx/v3/telegraph_cone_donut_sheet.png", cols: 6, rows: 2, frameW: 256, frameH: 256, fps: 12, needsNanoBanana: false },
      status_overlays_sheet: { batch: "P6", targetSrc: "img/vfx/v3/status_overlays_sheet.png", fallbackSrc: "img/vfx/v3/status_overlays_sheet.png", cols: 6, rows: 3, frameW: 128, frameH: 128, fps: 14, needsNanoBanana: false },
      act2_clock_hand_sheet: { batch: "P6", targetSrc: "img/vfx/v3/act2_clock_hand_sheet.png", fallbackSrc: "img/vfx/v3/act2_clock_hand_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 12, needsNanoBanana: false },
      // v0.9.8 P7 4th Weapon Styles VFX (10)
      sword_flicker_dash_sheet: { batch: "P7", targetSrc: "img/vfx/v3/sword_flicker_dash_sheet.png", fallbackSrc: "img/vfx/v3/sword_flicker_dash_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 22, needsNanoBanana: false },
      sword_flicker_cross_sheet: { batch: "P7", targetSrc: "img/vfx/v3/sword_flicker_cross_sheet.png", fallbackSrc: "img/vfx/v3/sword_flicker_cross_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 20, needsNanoBanana: false },
      bow_turret_ballista_sheet: { batch: "P7", targetSrc: "img/vfx/v3/bow_turret_ballista_sheet.png", fallbackSrc: "img/vfx/v3/bow_turret_ballista_sheet.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 12, needsNanoBanana: false },
      bow_turret_shot_sheet: { batch: "P7", targetSrc: "img/vfx/v3/bow_turret_shot_sheet.png", fallbackSrc: "img/vfx/v3/bow_turret_shot_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 128, fps: 20, needsNanoBanana: false },
      dagger_embedded_blade_sheet: { batch: "P7", targetSrc: "img/vfx/v3/dagger_embedded_blade_sheet.png", fallbackSrc: "img/vfx/v3/dagger_embedded_blade_sheet.png", cols: 6, rows: 1, frameW: 128, frameH: 128, fps: 12, needsNanoBanana: false },
      dagger_rend_pull_sheet: { batch: "P7", targetSrc: "img/vfx/v3/dagger_rend_pull_sheet.png", fallbackSrc: "img/vfx/v3/dagger_rend_pull_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 18, needsNanoBanana: false },
      hammer_orbital_throw_sheet: { batch: "P7", targetSrc: "img/vfx/v3/hammer_orbital_throw_sheet.png", fallbackSrc: "img/vfx/v3/hammer_orbital_throw_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 20, needsNanoBanana: false },
      hammer_catch_burst_sheet: { batch: "P7", targetSrc: "img/vfx/v3/hammer_catch_burst_sheet.png", fallbackSrc: "img/vfx/v3/hammer_catch_burst_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, fps: 16, needsNanoBanana: false },
      staff_singularity_loop_sheet: { batch: "P7", targetSrc: "img/vfx/v3/staff_singularity_loop_sheet.png", fallbackSrc: "img/vfx/v3/staff_singularity_loop_sheet.png", cols: 8, rows: 1, frameW: 256, frameH: 256, fps: 14, needsNanoBanana: false },
      staff_singularity_collapse_sheet: { batch: "P7", targetSrc: "img/vfx/v3/staff_singularity_collapse_sheet.png", fallbackSrc: "img/vfx/v3/staff_singularity_collapse_sheet.png", cols: 8, rows: 1, frameW: 256, frameH: 256, fps: 18, needsNanoBanana: false }
    },
    obstacles: {
      throne_of_bones: {
        batch: "C",
        targetSrc: "img/props/v3/obstacle_throne_sheet.png",
        fallbackSrc: "img/props/stone_pillar.png",
        width: 192,
        height: 224,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Kościana kolumna + sarkofag przeszkody Biom 1)"
      },
      burning_abyss: {
        batch: "C",
        targetSrc: "img/props/v3/obstacle_abyss_sheet.png",
        fallbackSrc: "img/props/stone_pillar.png",
        width: 192,
        height: 224,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Bazaltowy monolit przeszkody + koksownik Biom 2)"
      },
      shadow_cathedral: {
        batch: "C",
        targetSrc: "img/props/v3/obstacle_cathedral_sheet.png",
        fallbackSrc: "img/props/stone_pillar.png",
        width: 192,
        height: 224,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Gotycki filar + ołtarz relikwiarza Biom 3)"
      },
      forge_of_souls: {
        batch: "C",
        targetSrc: "img/props/v3/obstacle_forge_sheet.png",
        fallbackSrc: "img/props/ignis_forge.png",
        width: 192,
        height: 224,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Żelazny filar pieca + kowadło przeszkody Biom 4)"
      },
      ufo_orbit: {
        batch: "C",
        targetSrc: "img/props/v3/obstacle_orbit_sheet.png",
        fallbackSrc: "img/props/storm_obelisk.png",
        width: 192,
        height: 224,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Astralny monolit + lewitujące astrolabium Biom 5)"
      },
      amber_plague_mire: {
        batch: "P1",
        targetSrc: "img/props/v3/obstacle_mire_sheet.png",
        fallbackSrc: "img/props/stone_pillar.png",
        width: 192,
        height: 224,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Bursztynowy pień grzybowy + omszały totem przeszkody Biom 6)"
      },
      eternal_frost_bastion: {
        batch: "P1",
        targetSrc: "img/props/v3/obstacle_frost_sheet.png",
        fallbackSrc: "img/props/stone_pillar.png",
        width: 192,
        height: 224,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Szafirowy monolit szronu + zamarznięty posąg przeszkody Biom 7)"
      },
      golden_chancery_of_time: {
        batch: "P1",
        targetSrc: "img/props/v3/obstacle_chancery_sheet.png",
        fallbackSrc: "img/props/stone_pillar.png",
        width: 192,
        height: 224,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Obsydianowy filar zegarowy + kolumna klepsydr przeszkody Biom 8)"
      }
    },
    cages: {
      throne_of_bones: {
        batch: "C",
        targetSrc: "img/props/v3/cage_throne_sheet.png",
        fallbackSrc: "img/props/stone_pillar.png",
        cols: 1,
        rows: 1,
        fallbackCols: 1,
        fallbackRows: 1,
        width: 128,
        height: 160,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Segment kościanej kolumny Klatki Jarvana Biom 1)"
      },
      burning_abyss: {
        batch: "C",
        targetSrc: "img/props/v3/cage_abyss_sheet.png",
        fallbackSrc: "img/props/haste_crystal.png",
        cols: 1,
        rows: 1,
        fallbackCols: 1,
        fallbackRows: 1,
        width: 128,
        height: 160,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Segment bazaltowego kryształu Klatki Jarvana Biom 2)"
      },
      shadow_cathedral: {
        batch: "C",
        targetSrc: "img/props/v3/cage_cathedral_sheet.png",
        fallbackSrc: "img/props/stone_pillar.png",
        cols: 1,
        rows: 1,
        fallbackCols: 1,
        fallbackRows: 1,
        width: 128,
        height: 160,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Segment mrocznych kutych krat Klatki Jarvana Biom 3)"
      },
      forge_of_souls: {
        batch: "C",
        targetSrc: "img/props/v3/cage_forge_sheet.png",
        fallbackSrc: "img/props/ignis_forge.png",
        cols: 1,
        rows: 1,
        fallbackCols: 1,
        fallbackRows: 1,
        width: 128,
        height: 160,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Segment rozżarzonego pylona Klatki Jarvana Biom 4)"
      },
      ufo_orbit: {
        batch: "C",
        targetSrc: "img/props/v3/cage_orbit_sheet.png",
        fallbackSrc: "img/props/storm_obelisk.png",
        cols: 1,
        rows: 1,
        fallbackCols: 1,
        fallbackRows: 1,
        width: 128,
        height: 160,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Pylon pola siłowego Klatki Jarvana Biom 5)"
      },
      amber_plague_mire: {
        batch: "P1",
        targetSrc: "img/props/v3/cage_mire_sheet.png",
        fallbackSrc: "img/props/stone_pillar.png",
        cols: 1,
        rows: 1,
        fallbackCols: 1,
        fallbackRows: 1,
        width: 128,
        height: 160,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Splot ciernistych korzeni Klatki Jarvana Biom 6)"
      },
      eternal_frost_bastion: {
        batch: "P1",
        targetSrc: "img/props/v3/cage_frost_sheet.png",
        fallbackSrc: "img/props/stone_pillar.png",
        cols: 1,
        rows: 1,
        fallbackCols: 1,
        fallbackRows: 1,
        width: 128,
        height: 160,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Kolec czarnego lodu Klatki Jarvana Biom 7)"
      },
      golden_chancery_of_time: {
        batch: "P1",
        targetSrc: "img/props/v3/cage_chancery_sheet.png",
        fallbackSrc: "img/props/stone_pillar.png",
        cols: 1,
        rows: 1,
        fallbackCols: 1,
        fallbackRows: 1,
        width: 128,
        height: 160,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Mosiężny słupek łańcuchowy Klatki Jarvana Biom 8)"
      }
    },
    enemies: {
      catacomb_marshal: {
        batch: "C",
        targetSrc: "img/enemies/v2/catacomb_marshal_sheet.png",
        fallbackSrc: "img/enemies/v2/bone_shieldbearer_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Dowódca Biom 1 — Marszałek Katakumb 768x256, 3x1)"
      },
      abyss_warchief: {
        batch: "C",
        targetSrc: "img/enemies/v2/abyss_warchief_sheet.png",
        fallbackSrc: "img/enemies/v2/obsidian_mauler_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Dowódca Biom 2 — Wódz Otchłani 768x256, 3x1)"
      },
      blood_inquisitor: {
        batch: "C",
        targetSrc: "img/enemies/v2/blood_inquisitor_sheet.png",
        fallbackSrc: "img/enemies/v2/cathedral_gargoyle_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Dowódca Biom 3 — Inkwizytor Krwi 768x256, 3x1)"
      },
      furnace_overseer: {
        batch: "C",
        targetSrc: "img/enemies/v2/furnace_overseer_sheet.png",
        fallbackSrc: "img/enemies/v2/hellforge_smith_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Dowódca Biom 4 — Nadzorca Pieców 768x256, 3x1)"
      },
      astral_commander: {
        batch: "C",
        targetSrc: "img/enemies/v2/astral_commander_sheet.png",
        fallbackSrc: "img/enemies/v2/cosmic_knight_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Dowódca Biom 5 — Komandor Astralny 768x256, 3x1)"
      },
      bone_wheeler: {
        batch: "D",
        targetSrc: "img/enemies/v2/bone_wheeler_sheet.png",
        fallbackSrc: "img/enemies/v2/ripper_ghoul_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Turlacz Biom 1 — Kościany Kołodziej 768x256, 3x1)"
      },
      magma_roller: {
        batch: "D",
        targetSrc: "img/enemies/v2/magma_roller_sheet.png",
        fallbackSrc: "img/enemies/v2/infernal_charger_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Turlacz Biom 2 — Magmowy Pancernik 768x256, 3x1)"
      },
      shadow_spinner: {
        batch: "D",
        targetSrc: "img/enemies/v2/shadow_spinner_sheet.png",
        fallbackSrc: "img/enemies/v2/abyssal_spider_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Turlacz Biom 3 — Cieniowy Wirnik 768x256, 3x1)"
      },
      plasma_gyro: {
        batch: "D",
        targetSrc: "img/enemies/v2/plasma_gyro_sheet.png",
        fallbackSrc: "img/enemies/v2/orbital_drone_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Turlacz Biom 5 — Żyro-Kula Plazmy 768x256, 3x1)"
      },
      bone_gravedigger: {
        batch: "D",
        targetSrc: "img/enemies/v2/bone_gravedigger_sheet.png",
        fallbackSrc: "img/enemies/v2/crypt_necromancer_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Architekt Klatki Biom 1 — Grabarz Kości 768x256, 3x1)"
      },
      lava_geomancer: {
        batch: "D",
        targetSrc: "img/enemies/v2/lava_geomancer_sheet.png",
        fallbackSrc: "img/enemies/v2/magma_salamander_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Architekt Klatki Biom 2 — Geomanter Lawy 768x256, 3x1)"
      },
      shadow_weaver: {
        batch: "D",
        targetSrc: "img/enemies/v2/shadow_weaver_sheet.png",
        fallbackSrc: "img/enemies/v2/blood_cultist_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Architekt Klatki Biom 3 — Tkacz Mroku 768x256, 3x1)"
      },
      forge_cagesmith: {
        batch: "D",
        targetSrc: "img/enemies/v2/forge_cagesmith_sheet.png",
        fallbackSrc: "img/enemies/v2/hellforge_smith_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Architekt Klatki Biom 4 — Kowal Zapór 768x256, 3x1)"
      },
      field_custodian: {
        batch: "D",
        targetSrc: "img/enemies/v2/field_custodian_sheet.png",
        fallbackSrc: "img/enemies/v2/void_acolyte_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Architekt Klatki Biom 5 — Kustosz Polowy 768x256, 3x1)"
      },
      apex_bloodhound: {
        batch: "P4",
        targetSrc: "img/enemies/v2/apex_bloodhound_sheet.png",
        fallbackSrc: "img/enemies/v2/ripper_ghoul_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Drapieżca Apex — Krwawy Ogar Pościgowy 768x256, 3x1)"
      },
      phantom_interceptor: {
        batch: "P4",
        targetSrc: "img/enemies/v2/phantom_interceptor_sheet.png",
        fallbackSrc: "img/enemies/v2/tomb_wraith_sheet.png",
        cols: 3, rows: 1, frameW: 256, frameH: 256,
        needsNanoBanana: false,
        note: "Wygenerowane z Nano Banana 3 ✅ (Drapieżca Apex — Widmowy Przechwytywacz 768x256, 3x1)"
      },
      // v0.9.8 P3 Act II 15 Dedicated Enemies (3x1)
      mud_leecher: { batch: "P3", targetSrc: "img/enemies/v3/mud_leecher_sheet.png", fallbackSrc: "img/enemies/v3/mud_leecher_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      spore_spitter: { batch: "P3", targetSrc: "img/enemies/v3/spore_spitter_sheet.png", fallbackSrc: "img/enemies/v3/spore_spitter_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      mire_shell_roller: { batch: "P3", targetSrc: "img/enemies/v3/mire_shell_roller_sheet.png", fallbackSrc: "img/enemies/v3/mire_shell_roller_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      root_weaver: { batch: "P3", targetSrc: "img/enemies/v3/root_weaver_sheet.png", fallbackSrc: "img/enemies/v3/root_weaver_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      swamp_shaman: { batch: "P3", targetSrc: "img/enemies/v3/swamp_shaman_sheet.png", fallbackSrc: "img/enemies/v3/swamp_shaman_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      frost_shadow_wolf: { batch: "P3", targetSrc: "img/enemies/v3/frost_shadow_wolf_sheet.png", fallbackSrc: "img/enemies/v3/frost_shadow_wolf_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      crystal_sniper: { batch: "P3", targetSrc: "img/enemies/v3/crystal_sniper_sheet.png", fallbackSrc: "img/enemies/v3/crystal_sniper_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      avalanche_yeti: { batch: "P3", targetSrc: "img/enemies/v3/avalanche_yeti_sheet.png", fallbackSrc: "img/enemies/v3/avalanche_yeti_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      frost_sculptor: { batch: "P3", targetSrc: "img/enemies/v3/frost_sculptor_sheet.png", fallbackSrc: "img/enemies/v3/frost_sculptor_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      ice_guard_jarl: { batch: "P3", targetSrc: "img/enemies/v3/ice_guard_jarl_sheet.png", fallbackSrc: "img/enemies/v3/ice_guard_jarl_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      clockwork_spider: { batch: "P3", targetSrc: "img/enemies/v3/clockwork_spider_sheet.png", fallbackSrc: "img/enemies/v3/clockwork_spider_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      debt_scribe: { batch: "P3", targetSrc: "img/enemies/v3/debt_scribe_sheet.png", fallbackSrc: "img/enemies/v3/debt_scribe_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      brass_cog_roller: { batch: "P3", targetSrc: "img/enemies/v3/brass_cog_roller_sheet.png", fallbackSrc: "img/enemies/v3/brass_cog_roller_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      hourglass_warden: { batch: "P3", targetSrc: "img/enemies/v3/hourglass_warden_sheet.png", fallbackSrc: "img/enemies/v3/hourglass_warden_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false },
      eternity_auditor: { batch: "P3", targetSrc: "img/enemies/v3/eternity_auditor_sheet.png", fallbackSrc: "img/enemies/v3/eternity_auditor_sheet.png", cols: 3, rows: 1, frameW: 256, frameH: 256, needsNanoBanana: false }
    },
    props: {
      boss_trophies_act2_sheet: { batch: "P2", targetSrc: "img/props/v3/boss_trophies_act2_sheet.png", fallbackSrc: "img/props/v3/boss_trophies_act2_sheet.png", cols: 3, rows: 1, frameW: 160, frameH: 192, needsNanoBanana: false },
      ignis_forge_sheet: { batch: "P6", targetSrc: "img/props/v3/ignis_forge_sheet.png", fallbackSrc: "img/props/ignis_forge.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 10, needsNanoBanana: false },
      contract_board_sheet: { batch: "P6", targetSrc: "img/props/v3/contract_board_sheet.png", fallbackSrc: "img/props/contract_board.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 8, needsNanoBanana: false },
      weapon_rack_sheet: { batch: "P6", targetSrc: "img/props/v3/weapon_rack_sheet.png", fallbackSrc: "img/props/weapon_rack.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 8, needsNanoBanana: false },
      vendor_cart_sheet: { batch: "P6", targetSrc: "img/props/v3/vendor_cart_sheet.png", fallbackSrc: "img/props/vendor_cart.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 8, needsNanoBanana: false },
      map_device_pedestal_sheet: { batch: "P6", targetSrc: "img/props/v3/map_device_pedestal_sheet.png", fallbackSrc: "img/props/v3/map_device_pedestal_sheet.png", cols: 6, rows: 1, frameW: 192, frameH: 192, fps: 10, needsNanoBanana: false },
      arena_shrines_sheet: { batch: "P6", targetSrc: "img/props/v3/arena_shrines_sheet.png", fallbackSrc: "img/props/v3/arena_shrines_sheet.png", cols: 6, rows: 2, frameW: 192, frameH: 192, fps: 10, needsNanoBanana: false },
      twin_shrine_sheet: { batch: "P6", targetSrc: "img/props/v3/twin_shrine_sheet.png", fallbackSrc: "img/props/v3/twin_shrine_sheet.png", cols: 6, rows: 2, frameW: 192, frameH: 192, fps: 10, needsNanoBanana: false }
    }
  };

  /**
   * 8 Mocy Bojowych Przedmiotów (v0.5.5) — losowanych na KAŻDYM przedmiocie Rzadkim, Epickim i Legendarnym!
   * ZERO pustych cyferek i ZERO suchego tekstu: każda moc ma własne tło PNG (`bgArt`),
   * kolorowe etykiety słów kluczowych (`triggerChip` → `effectChip`) oraz realny, widowiskowy efekt w walce!
   */
  const ITEM_POWERS = {
    frost_nova_3rd: {
      id: "frost_nova_3rd",
      name: "Lodowa Nowa 360°",
      element: "frost",
      bgArt: "img/ui/v3/power_bg_frost.png",
      vfxKey: "frost_nova",
      color: "#38bdf8",
      triggerChip: "CO 3. CIOS",
      triggerColor: "#f5d27a",
      effectChip: "LODOWA NOWA 360°",
      effectColor: "#38bdf8",
      synergyChip: "ZAMROŻENIE",
      synergyColor: "#a5f3fc",
      slots: ["weapon", "helmet", "amulet", "ring", "shield"],
      richDesc: "Wypuszczasz pierścień lodu na <b>205px</b> (<b>92% ATK</b>). Z <b>KRYTYKIEM</b> odpala <b>KRUSZENIE MROZU</b>!",
      params: { everyHits: 3, radius: 205, dmgMul: 0.92 }
    },
    crit_chain_lightning: {
      id: "crit_chain_lightning",
      name: "Łańcuch Piorunów ×4",
      element: "lightning",
      bgArt: "img/ui/v3/power_bg_lightning.png",
      vfxKey: "lightning_burst",
      color: "#fde047",
      triggerChip: "CIOS KRYTYCZNY",
      triggerColor: "#fb7185",
      effectChip: "ŁAŃCUCH PIORUNÓW ×4",
      effectColor: "#fde047",
      synergyChip: "PORAŻENIE +25%",
      synergyColor: "#38bdf8",
      slots: ["weapon", "ring", "amulet", "helmet", "shield"],
      richDesc: "Przeskakuje między <b>4 wrogami</b> (<b>42% DMG</b>), nakładając <b>PORAŻENIE (+25% DMG)</b>. Z <b>KRWAWIENIEM</b> tworzy <b>BURZĘ KRWI</b>!",
      params: { jumps: 4, range: 250, dmgMul: 0.42, cd: 0.85 }
    },
    guard_fire_wave: {
      id: "guard_fire_wave",
      name: "Fala Ognia 360°",
      element: "fire",
      bgArt: "img/ui/v3/power_bg_fire.png",
      vfxKey: "fire_wave",
      color: "#fb923c",
      triggerChip: "UŻYCIE TARCZY",
      triggerColor: "#f5d27a",
      effectChip: "FALA OGNIA 360°",
      effectColor: "#fb923c",
      synergyChip: "+10% BARIERY",
      synergyColor: "#fde047",
      slots: ["armor", "shield", "helmet", "boots", "amulet"],
      richDesc: "Odrzucenie <b>[SPACJĄ]</b> odpala falę ognia na <b>240px</b> (<b>105% DMG</b>), <b>PODPALA</b> wrogów i wzmacnia <b>BARIERĘ</b>!",
      params: { radius: 240, dmgMul: 1.05, barrierPct: 0.10 }
    },
    corpse_explosion_30: {
      id: "corpse_explosion_30",
      name: "Wybuch Zwłok (4.5%–7% HP)",
      element: "shadow",
      bgArt: "img/ui/v3/power_bg_shadow.png",
      vfxKey: "corpse_boom",
      color: "#c084fc",
      triggerChip: "ZABITY WRÓG",
      triggerColor: "#c084fc",
      effectChip: "WYBUCH ZWŁOK 4.5% / 7% HP",
      effectColor: "#f43f5e",
      synergyChip: "SYNERGIA ≥2 STATUSÓW",
      synergyColor: "#e879f9",
      slots: ["helmet", "weapon", "armor", "ring", "amulet"],
      richDesc: "Pokonani wrogowie wybuchają na <b>120px</b> za <b>4.5% Max HP</b> (limit 0.85× mocy). Przy <b>≥2 statusach</b>: aż <b>7% HP</b> (limit 1.15×)!",
      params: { hpPct: 0.045, synergyHpPct: 0.07, capMul: 0.85, synergyCapMul: 1.15, radius: 120 }
    },
    volley_plus_2: {
      id: "volley_plus_2",
      name: "Salwa +2 Pociski",
      element: "lightning",
      bgArt: "img/ui/v3/power_bg_lightning.png",
      vfxKey: "lightning_burst",
      color: "#67e8f9",
      triggerChip: "KAŻDY ATAK",
      triggerColor: "#f5d27a",
      effectChip: "SALWA +2 POCISKI",
      effectColor: "#67e8f9",
      synergyChip: "PRZEBICIE",
      synergyColor: "#fde047",
      slots: ["weapon", "shield", "ring", "amulet"],
      richDesc: "Każdy cios bronią wypuszcza <b>+2 przebijające pociski</b> w wachlarzu za <b>50% ATK</b>!",
      params: { extraProjectiles: 2, dmgMul: 0.50 }
    },
    orbiting_blades_proc: {
      id: "orbiting_blades_proc",
      name: "Krążące Ostrza ×3",
      element: "blood",
      bgArt: "img/ui/v3/power_bg_blood.png",
      vfxKey: "corpse_boom",
      color: "#f43f5e",
      triggerChip: "CO 4. CIOS",
      triggerColor: "#f5d27a",
      effectChip: "KRĄŻĄCE OSTRZA ×3",
      effectColor: "#f43f5e",
      synergyChip: "KRWAWIENIE",
      synergyColor: "#fda4af",
      slots: ["weapon", "armor", "boots", "ring"],
      richDesc: "Przyzywa <b>3 wirujące ostrza</b> na <b>4.0s</b> (<b>62% DMG</b>), które tną hordę wokół Ciebie i nakładają <b>KRWAWIENIE</b>!",
      params: { everyHits: 4, count: 3, duration: 4.0, dmgMul: 0.62 }
    },
    venom_fissure_hit: {
      id: "venom_fissure_hit",
      name: "Kwaśna Szczelina",
      element: "poison",
      bgArt: "img/ui/v3/power_bg_poison.png",
      vfxKey: "acid_fissure",
      color: "#4ade80",
      triggerChip: "CO 3. CIOS",
      triggerColor: "#f5d27a",
      effectChip: "KWAŚNA SZCZELINA",
      effectColor: "#4ade80",
      synergyChip: "2× TRUCIZNA",
      synergyColor: "#a3e635",
      slots: ["weapon", "boots", "ring", "amulet", "shield"],
      richDesc: "Rozlewa pod celem bulgoczącą <b>KAŁUŻĘ KWASU</b> (<b>125px</b>, <b>72% DMG/s</b>) na <b>3.6s</b>. Z <b>PODPALENIEM</b> wywołuje <b>DETONACJĘ KWASU</b>!",
      params: { everyHits: 3, radius: 125, duration: 3.6, dpsMul: 0.72 }
    },
    blood_nova_dash: {
      id: "blood_nova_dash",
      name: "Krwawa Fala Pędu",
      element: "blood",
      bgArt: "img/ui/v3/power_bg_blood.png",
      vfxKey: "fire_wave",
      color: "#fb7185",
      triggerChip: "TARCZA / PĘD [Q]",
      triggerColor: "#38bdf8",
      effectChip: "KRWAWA FALA 360°",
      effectColor: "#fb7185",
      synergyChip: "+6% LECZENIA",
      synergyColor: "#4ade80",
      slots: ["boots", "armor", "helmet", "amulet"],
      richDesc: "Aktywacja <b>[SPACJI]</b> lub <b>[Q]</b> uwalnia falę krwi (<b>220px</b>, <b>155% DMG</b>), nakłada <b>KRWAWIENIE</b> i leczy <b>+6% Życia</b>!",
      params: { radius: 220, dmgMul: 1.55, healPct: 0.06 }
    }
  };

  function getItemPower(id) {
    return Object.prototype.hasOwnProperty.call(ITEM_POWERS, id) ? ITEM_POWERS[id] : null;
  }

  function rollItemPower(slot, rarityKey, rng = Math.random) {
    if (!rarityKey || rarityKey === "common") return null;
    const normSlot = slot === "ring2" ? "ring" : slot;
    const all = Object.values(ITEM_POWERS);
    const matching = all.filter((p) => Array.isArray(p.slots) && p.slots.includes(normSlot));
    const pool = matching.length > 0 ? matching : all;
    const base = pool[Math.floor(rng() * pool.length) % pool.length];
    const powerScale = rarityKey === "legendary" || rarityKey === "unique" ? 1.32 : rarityKey === "epic" ? 1.15 : 1.0;
    return {
      ...base,
      powerScale,
      rarityKey,
      params: { ...base.params }
    };
  }

  const NANO_BANANA_SWAP_LIST = (() => {
    const out = [];
    for (const [group, entries] of Object.entries(V055_ASSETS)) {
      for (const [key, entry] of Object.entries(entries)) {
        if (entry && entry.needsNanoBanana) {
          out.push({ group, key, ...entry });
        }
      }
    }
    return out;
  })();

  const V070_SWAP_LIST = (() => {
    const out = [];
    for (const [group, entries] of Object.entries(V070_ASSETS)) {
      for (const [key, entry] of Object.entries(entries)) {
        if (entry && entry.needsNanoBanana) {
          out.push({ group, key, ...entry });
        }
      }
    }
    return out;
  })();

  function makeV2Pool8(folder, prefix) {
    return {
      common: [
        `img/icons/v2/${folder}/${prefix}_1.png`,
        `img/icons/v2/${folder}/${prefix}_5.png`
      ],
      rare: [
        `img/icons/v2/${folder}/${prefix}_2.png`,
        `img/icons/v2/${folder}/${prefix}_6.png`
      ],
      epic: [
        `img/icons/v2/${folder}/${prefix}_3.png`,
        `img/icons/v2/${folder}/${prefix}_7.png`
      ],
      legendary: [
        `img/icons/v2/${folder}/${prefix}_4.png`,
        `img/icons/v2/${folder}/${prefix}_8.png`
      ]
    };
  }

  function makeV2Pool6(folder, prefix) {
    return {
      common: [
        `img/icons/v2/${folder}/${prefix}_1.png`,
        `img/icons/v2/${folder}/${prefix}_2.png`
      ],
      rare: [
        `img/icons/v2/${folder}/${prefix}_2.png`,
        `img/icons/v2/${folder}/${prefix}_3.png`
      ],
      epic: [
        `img/icons/v2/${folder}/${prefix}_4.png`,
        `img/icons/v2/${folder}/${prefix}_5.png`
      ],
      legendary: [
        `img/icons/v2/${folder}/${prefix}_5.png`,
        `img/icons/v2/${folder}/${prefix}_6.png`
      ]
    };
  }

  function makeV2Pool5(folder, prefix) {
    return {
      common: [
        `img/icons/v2/${folder}/${prefix}_1.png`,
        `img/icons/v2/${folder}/${prefix}_2.png`
      ],
      rare: [
        `img/icons/v2/${folder}/${prefix}_2.png`,
        `img/icons/v2/${folder}/${prefix}_3.png`
      ],
      epic: [
        `img/icons/v2/${folder}/${prefix}_3.png`,
        `img/icons/v2/${folder}/${prefix}_4.png`
      ],
      legendary: [
        `img/icons/v2/${folder}/${prefix}_4.png`,
        `img/icons/v2/${folder}/${prefix}_5.png`
      ]
    };
  }

  const GEAR_ICON_POOLS = {
    sword: makeV2Pool8("swords", "sword"),
    staff: makeV2Pool8("staves", "staff"),
    bow: makeV2Pool6("bows", "bow"),
    daggers: makeV2Pool6("daggers", "dagger"),
    warhammer: makeV2Pool6("warhammers", "hammer"),
    armor: makeV2Pool8("armors", "armor"),
    shield: makeV2Pool8("shields", "shield"),
    quiver: makeV2Pool5("quivers", "quiver"),
    focus: makeV2Pool5("focuses", "focus"),
    ring: makeV2Pool8("rings", "ring"),
    helmet: makeV2Pool8("helmets", "helmet"),
    boots: makeV2Pool8("boots", "boots"),
    amulet: makeV2Pool8("amulets", "amulet")
  };

  const OFFHAND_RULES = {
    sword: {
      allowed: ["shield"],
      twoHanded: false,
      label: "Wymaga Tarczy (blokuje Kołczan i Fokus)"
    },
    staff: {
      allowed: ["focus", "shield"],
      twoHanded: false,
      label: "Pasuje Fokus lub Tarcza"
    },
    bow: {
      allowed: ["quiver"],
      twoHanded: false,
      label: "Wymaga Kołczanu (blokuje Tarczę i Fokus)"
    },
    daggers: {
      allowed: [],
      twoHanded: true,
      label: "Broń Podwójna (obie ręce — +15% Unik, +8% Ruch i błyskawiczne serie!)"
    },
    warhammer: {
      allowed: [],
      twoHanded: true,
      label: "Broń Dwuręczna (zajmuje obie ręce — +20% Życia i miażdżący Atak!)"
    }
  };

  function makeV2Sprites(key) {
    const sheetPath = `img/enemies/v2/${key}_sheet.png`;
    return {
      sheet: sheetPath,
      idle: sheetPath,
      walk: sheetPath,
      attack: sheetPath,
      frameWidth: 256,
      frameHeight: 256,
      frames: 3,
      facesLeft: true,
      tint: null
    };
  }

  function makeV070EnemySprites(key, tint = null) {
    const entry = V070_ASSETS?.enemies?.[key];
    const sheetPath = entry
      ? ((!entry.needsNanoBanana && entry.targetSrc) ? entry.targetSrc : entry.fallbackSrc)
      : `img/enemies/v2/${key}_sheet.png`;
    const usingFallback = Boolean(entry && entry.needsNanoBanana);
    return {
      sheet: sheetPath,
      idle: sheetPath,
      walk: sheetPath,
      attack: sheetPath,
      frameWidth: (entry && entry.frameW) || 256,
      frameHeight: (entry && entry.frameH) || 256,
      frames: (entry && entry.cols) || 3,
      facesLeft: true,
      tint: usingFallback ? tint : null,
      v070AssetKey: key
    };
  }

  // ===========================================================================
  // 1. KLASY BRONI POD WASD (5 archetypów z dedykowanymi ikonami i pasywkami)
  // ===========================================================================
  const WEAPON_CLASSES = {
    sword: {
      id: "sword",
      name: "Miecz",
      tagline: "Szerokie cięcie, pewny balans i mistrzostwo tarczy",
      desc: "Uniwersalna broń do walki w zwarciu. Tnie szerokim łukiem kilku wrogów naraz, skraca czas odnowienia Tarczy i pozwala wykorzystać pełną moc tarczy ochronnej.",
      attackStyle: "cleave",
      range: 145,
      attackSpeedMul: 1.08,
      damageScale: {
        atkMul: 1.12,
        spellMul: 0.55,
        critBonus: 2,
        critDmgBonus: 0
      },
      attackParams: {
        arcDeg: 125,
        maxTargets: 4,
        knockback: 26,
        projectileSpeed: 0,
        pierceCount: 0,
        hitsPerSwing: 1,
        slamRadius: 0
      },
      classPassive: {
        id: "blade_bulwark",
        name: "Bastion Tarczy",
        shortDesc: "Parada / Tarcza [SPACJA] co 7.0s (zamiast 8.5s) i pełna skuteczność tarczy przy paradzie (10% Maks. Życia Bariery).",
        desc: "Parada / Tarcza [SPACJA] ładuje się szybciej (7.0s zamiast 8.5s) i z założoną Tarczą daje solidną Barierę przy idealnej paradzie (10% Maksymalnego Życia) oraz pełną skuteczność bloku.",
        details: [
          "Parada / Tarcza [SPACJA] ładuje się co 7.0s (zamiast bazowych 8.5s)",
          "Idealna Parada daje Barierę (10% Maks. Życia), zwrot 35% CD (min. 3.0s) i +35% DMG / +12% Kryta",
          "Pełna (100%) skuteczność bloku z Tarczy — w Drugiej Ręce pasuje tylko Tarcza"
        ],
        svgIcon: "shield",
        params: {
          guardCdSec: 7.0,
          baseGuardCdSec: 8.5,
          guardCdMul: 7.0 / 8.5,
          barrierMaxHpPct: 10,
          fullShieldBonus: true,
          shieldBlockBonusMul: 1.0
        }
      },
      baseEffects: [
        {
          id: "wide_cleave",
          statusId: null,
          chance: 1.0,
          name: "Szerokie Cięcie",
          desc: "Każdy zamach sięga do 14 wrogów w szerokim łuku (125°) przed bohaterem."
        },
        {
          id: "sword_heavy_cleave",
          statusId: null,
          chance: 1.0,
          name: "Potężne Pchnięcie",
          desc: "Co 3. cięcie zadaje 140% obrażeń i silniej odrzuca nacierającą hordę."
        }
      ],
      svgIcon: "sword",
      accentColor: "#fb923c",
      audioProfile: "sword_slash",
      icons: GEAR_ICON_POOLS.sword,
      iconPools: GEAR_ICON_POOLS.sword,
      namePools: {
        common: [
          "Zardzewiały Miecz",
          "Miecz Nowicjusza",
          "Klinga Obszczymura",
          "Tępa Szabla Denata"
        ],
        rare: [
          "Runiczny Miecz",
          "Ostrze Twojego Taty",
          "Szabla Łowcy",
          "Stalowy Brzeszczot"
        ],
        epic: [
          "Miecz Miśka z Nadarzyna",
          "Klinga Piekieł",
          "Półtorak Korisa",
          "Ostrze Północy"
        ],
        legendary: [
          "Ostrze Kasteta THC",
          "Miecz Tadka z Firmy",
          "Astralna Klinga",
          "Królewska Klinga Lichwały"
        ]
      }
    },

    staff: {
      id: "staff",
      name: "Kostur",
      tagline: "Dalekosiężne pociski, szybka mana i Echo Mocy",
      desc: "Wysyła magiczne pociski odbijające się na dodatkowy cel, daje +30% Mocy Zaklęć oraz 25% szansy na darmowe powtórzenie każdego zaklęcia (75% mocy za 0 Many).",
      attackStyle: "bolt",
      range: 380,
      attackSpeedMul: 0.88,
      damageScale: {
        atkMul: 0.62,
        spellMul: 1.35,
        critBonus: 3,
        critDmgBonus: 10
      },
      attackParams: {
        arcDeg: 0,
        maxTargets: 1,
        knockback: 14,
        projectileSpeed: 540,
        pierceCount: 0,
        hitsPerSwing: 1,
        slamRadius: 48
      },
      classPassive: {
        id: "arcane_echo",
        name: "Echo Mocy",
        shortDesc: "+30% Mocy Zaklęć, odbicie pocisku i 25% szansy na powtórzenie zaklęcia (75% mocy za 0 Many).",
        desc: "Zyskujesz +30% Mocy Zaklęć i +35% regeneracji many na stałe, bazowy pocisk odbija się na dodatkowego wroga, a każde rzucone zaklęcie ma 25% szansy na natychmiastowe powtórzenie za 0 Many (75% mocy).",
        details: [
          "+30% Mocy Zaklęć oraz +35% regeneracji many na stałe",
          "Bazowy pocisk Kostura odbija się na 1 dodatkowego wroga w pobliżu",
          "25% szansy na natychmiastowe powtórzenie każdego zaklęcia (75% mocy za 0 Many)"
        ],
        svgIcon: "sparkle",
        params: {
          manaRegenBonus: 0.35,
          spellPowerBonus: 0.30,
          basicBoltBounceCount: 1,
          echoChance: 0.25,
          echoEveryNCasts: 3,
          echoDmgMul: 0.75,
          echoManaCost: 0
        }
      },
      baseEffects: [
        {
          id: "arcane_bolt",
          statusId: null,
          chance: 1.0,
          name: "Pocisk Żywiołów",
          desc: "Z daleka (380 px) razi wroga magicznym pociskiem odbijającym się na dodatkowy cel."
        },
        {
          id: "staff_heavy_orb",
          statusId: null,
          chance: 1.0,
          name: "Rozbłysk Mocy",
          desc: "Co 3. strzał wzmacnia pocisk do 154% Mocy Zaklęć z szerszym wybuchem obszarowym."
        }
      ],
      svgIcon: "staff",
      accentColor: "#a78bfa",
      audioProfile: "staff_cast",
      icons: GEAR_ICON_POOLS.staff,
      iconPools: GEAR_ICON_POOLS.staff,
      namePools: {
        common: [
          "Sękaty Kostur",
          "Kij Włóczęgi",
          "Laska Denata",
          "Badyl Obszczymura"
        ],
        rare: [
          "Ognisty Kostur",
          "Laska Twojego Taty",
          "Różdżka Iskier",
          "Kostur Przepowiedni"
        ],
        epic: [
          "Pradawny Kostur",
          "Berło Korisa",
          "Laska Miśka z Nadarzyna",
          "Kostur Krwawej Pełni"
        ],
        legendary: [
          "Kostur Jarka Lichwały",
          "Berło Tadka z Firmy",
          "Astralne Berło Gwiazd",
          "Kostur Kasteta THC"
        ]
      }
    },

    bow: {
      id: "bow",
      name: "Łuk",
      tagline: "Przebijające strzały, zwinny bieg i Salwa 5 strzał",
      desc: "Wystrzeliwuje szybkie strzały przebijające całą linię wrogów. Nagradza ciągły ruch na WASD premią +10% prędkości i Salwą 5 strzał co czwarty wystrzał.",
      attackStyle: "pierce_arrow",
      range: 470,
      attackSpeedMul: 1.12,
      damageScale: {
        atkMul: 0.92,
        spellMul: 0.5,
        critBonus: 6,
        critDmgBonus: 15
      },
      attackParams: {
        arcDeg: 0,
        maxTargets: 3,
        knockback: 18,
        projectileSpeed: 740,
        pierceCount: 3,
        hitsPerSwing: 1,
        slamRadius: 0,
        moveWhileFiringBonus: 0.10,
        projectileSprite: ARROW_PROJECTILE_SPRITE
      },
      classPassive: {
        id: "windrunner_volley",
        name: "Biegacz Wiatru i Salwa",
        shortDesc: "+10% szybkości biegu na stałe; co 4. strzał — wachlarz 5 przebijających strzał.",
        desc: "Zyskujesz +10% szybkości biegu na stałe pod uniki na WASD, a co 4. strzał wystrzeliwuje szeroki wachlarz 5 przebijających strzał.",
        details: [
          "+10% szybkości biegu na stałe podczas walki i uników WASD",
          "Co 4. strzał wystrzeliwuje wachlarz 5 przebijających strzał (rozrzut 38°)",
          "Każda strzała przebija do 3 wrogów w jednej linii"
        ],
        svgIcon: "bow",
        params: {
          moveSpeedBonus: 0.10,
          volleyEveryN: 4,
          volleyArrowCount: 5,
          volleySpreadDeg: 38
        }
      },
      baseEffects: [
        {
          id: "piercing_arrows",
          statusId: null,
          chance: 1.0,
          name: "Przebijająca Strzała",
          desc: "Każda strzała przelatuje przez 4 kolejnych wrogów stojących w jednej linii (zasięg 470 px)."
        },
        {
          id: "bow_volley_fan",
          statusId: null,
          chance: 1.0,
          name: "Salwa 5 Strzał",
          desc: "Co 4. wystrzał wypuszcza szeroki wachlarz 5 przebijających strzał."
        }
      ],
      svgIcon: "bow",
      accentColor: "#a3e635",
      audioProfile: "bow_twang",
      icons: GEAR_ICON_POOLS.bow,
      iconPools: GEAR_ICON_POOLS.bow,
      namePools: {
        common: [
          "Krzywy Łuk Kłusownika",
          "Łuk Obszczymura",
          "Cisowy Łuk Denata",
          "Proca Zwiadowcy"
        ],
        rare: [
          "Cięciwa Twojego Taty",
          "Łuk Leśnego Zwiadu",
          "Refleksyjny Łuk Łowcy",
          "Strzelec z Pogranicza"
        ],
        epic: [
          "Łuk Miśka z Nadarzyna",
          "Długi Łuk Korisa",
          "Łuk Krwawych Grotów",
          "Wichrowa Cięciwa"
        ],
        legendary: [
          "Gwiezdny Łuk Lichwały",
          "Łuk Tadka z Firmy",
          "Łuk Kasteta THC",
          "Złoty Łuk Łowcy Hord"
        ]
      }
    },

    daggers: {
      id: "daggers",
      name: "Sztylety",
      tagline: "Błyskawiczne serie, +15% Unik, Krok Cienia i Szał",
      desc: "Błyskawiczna para ostrzy dająca na stałe +15% Szansy na Unik i +8% Prędkości Ruchu w zamian za brak tarczy. Łączy Krok Cienia z lawiną krytyków napędzających Szał Bojowy.",
      attackStyle: "rapid_flurry",
      range: 118,
      attackSpeedMul: 1.65,
      damageScale: {
        atkMul: 0.98,
        spellMul: 0.48,
        critBonus: 8,
        critDmgBonus: 30
      },
      attackParams: {
        arcDeg: 95,
        maxTargets: 9,
        knockback: 10,
        projectileSpeed: 0,
        pierceCount: 0,
        hitsPerSwing: 2,
        slamRadius: 0
      },
      classPassive: {
        id: "shadow_frenzy",
        name: "Krok Cienia i Szał",
        shortDesc: "+15% Uniku i +8% Ruchu na stałe; Odrzut [SPACJA] daje Krok Cienia (+35% biegu na 2.5s); każdy krytyk daje Szał (+8% szybkości ataku i +6% obr., maks. 5).",
        desc: "Zyskujesz na stałe +15% Szansy na Unik i +8% Prędkości Ruchu jako rekompensatę braku tarczy. Użycie Odrzutu [SPACJA] włącza Krok Cienia (+35% szybkości biegu na 2.5s i przenikanie przez wrogów), a każde trafienie krytyczne daje ładunek Szału Bojowego (+8% szybkości ataku i +6% obrażeń na 4s, maks. 5 ładunków).",
        details: [
          "+15% Szansy na Unik i +8% Prędkości Ruchu na stałe (rekompensata braku tarczy)",
          "Odrzut [SPACJA] włącza Krok Cienia: +35% szybkości biegu na 2.5s i przenikanie przez potwory",
          "Każde trafienie krytyczne daje ładunek Szału Bojowego na 4s (maks. 5 ładunków)",
          "Każdy ładunek Szału Bojowego zapewnia +8% szybkości ataku i +6% obrażeń (do +40% / +30%)"
        ],
        svgIcon: "dagger",
        params: {
          evasionBonus: 0.15,
          moveSpeedBonus: 0.08,
          shadowStepOnGuard: true,
          shadowStepSpeedBonus: 0.35,
          shadowStepDurationSec: 2.5,
          phaseThroughMobs: true,
          frenzyOnCrit: true,
          frenzyStacksOnCrit: 1,
          frenzyAttackSpeedPerStack: 0.08,
          frenzyDmgPerStack: 0.06,
          frenzyDurationSec: 4.0,
          frenzyMaxStacks: 5
        }
      },
      baseEffects: [
        {
          id: "double_flurry",
          statusId: null,
          chance: 1.0,
          name: "Podwójna Seria",
          desc: "Każdy atak wyprowadza 2 błyskawiczne cięcia (+14% szansy na krytyk, +30% obrażeń krytycznych)."
        },
        {
          id: "dagger_frenzy",
          statusId: null,
          chance: 1.0,
          name: "Zwinność Zabójcy",
          desc: "+15% Szansy na Unik i +8% Ruchu na stałe; każdy krytyk daje ładunek Szału Bojowego (maks. 5)."
        }
      ],
      svgIcon: "dagger",
      accentColor: "#f43f5e",
      audioProfile: "dagger_flurry",
      icons: GEAR_ICON_POOLS.daggers,
      iconPools: GEAR_ICON_POOLS.daggers,
      namePools: {
        common: [
          "Koziki Denata",
          "Nożyki Obszczymura",
          "Rdzawe Sztylety",
          "Kieszonkowe Ostrza"
        ],
        rare: [
          "Sztylety Twojego Taty",
          "Zęby Żmii",
          "Podwójne Ostrza Cienia",
          "Sztylety Rzezimieszka"
        ],
        epic: [
          "Kły Miśka z Nadarzyna",
          "Sztylety Korisa",
          "Bliźniacze Żądła",
          "Krwawi Kosiarze"
        ],
        legendary: [
          "Kastetowe Sztylety THC",
          "Żądła Tadka z Firmy",
          "Sztylety Jarka Lichwały",
          "Nocne Kły Otchłani"
        ]
      }
    },

    warhammer: {
      id: "warhammer",
      name: "Młot Dwuręczny",
      tagline: "Wstrząs ziemi, Pęd Kolosa i +20% Maks. Życia",
      desc: "Dwuręczna, miażdżąca broń (+20% Maksymalnego Życia na stałe). Co 3. cios wywołuje falę uderzeniową (1.45× Ataku) z ogłuszeniem i Rozbiciem Pancerza.",
      attackStyle: "ground_slam",
      range: 155,
      attackSpeedMul: 0.68,
      damageScale: {
        atkMul: 1.48,
        spellMul: 0.4,
        critBonus: 4,
        critDmgBonus: 20
      },
      attackParams: {
        arcDeg: 360,
        maxTargets: 8,
        knockback: 58,
        projectileSpeed: 0,
        pierceCount: 0,
        hitsPerSwing: 1,
        slamRadius: 128
      },
      classPassive: {
        id: "juggernaut_momentum",
        name: "Pęd Kolosa",
        shortDesc: "+20% Maks. Życia na stałe; co 3. cios — fala uderzeniowa (1.45× Ataku, ogłuszenie i Rozbicie Pancerza).",
        desc: "Zyskujesz +20% Maksymalnego Życia na stałe jako rekompensatę braku tarczy, a co 3. cios wywołuje falę uderzeniową raniącą i ogłuszającą wrogów dookoła za 1.45× Ataku z Rozbiciem Pancerza.",
        details: [
          "+20% Maksymalnego Życia na stałe (rekompensata zajęcia obu rąk)",
          "Co 3. cios wyzwala falę uderzeniową dookoła za 1.45× Ataku",
          "Fala uderzeniowa ogłusza wrogów (1.0s) i nakłada Rozbicie Pancerza (-6% pancerza/ładunek)"
        ],
        svgIcon: "anvil",
        params: {
          maxHpBonus: 0.20,
          slamEveryNHits: 3,
          slamAtkMul: 1.45,
          slamStunSec: 1.0,
          slamAppliesSunder: true,
          momentumDistancePx: 220,
          momentumDmgBonus: 0.35,
          momentumRadiusBonus: 42
        }
      },
      baseEffects: [
        {
          id: "earth_slam",
          statusId: "stun",
          chance: 1.0,
          name: "Wstrząs Ziemi (co 3. cios)",
          desc: "Co 3. cios lub naładowany Pęd Kolosa wyzwala falę uderzeniową z Ogłuszeniem (0.95–1.15s)."
        },
        {
          id: "armor_crush",
          statusId: "sunder",
          chance: 1.0,
          name: "Zmiażdżenie Pancerza (co 3. cios)",
          desc: "Co 3. cios lub naładowany Pęd Kolosa nakłada Rozbicie Pancerza (-8% pancerza/ładunek, maks. 3)."
        }
      ],
      svgIcon: "anvil",
      accentColor: "#f59e0b",
      audioProfile: "hammer_slam",
      icons: GEAR_ICON_POOLS.warhammer,
      iconPools: GEAR_ICON_POOLS.warhammer,
      namePools: {
        common: [
          "Ciężki Kilof Denata",
          "Kowalski Młot Obszczymura",
          "Kamienna Pała",
          "Żelazny Młot"
        ],
        rare: [
          "Młot Budowlany Twojego Taty",
          "Łamacz Kości",
          "Stalowy Kafar",
          "Młot Oblężniczy"
        ],
        epic: [
          "Kafarek Miśka z Nadarzyna",
          "Młot Kuźni Korisa",
          "Rozbijacz Skał",
          "Płomienny Młot Wojny"
        ],
        legendary: [
          "Wielki Młot Kasteta THC",
          "Młot Sądowy Jarka Lichwały",
          "Młot Tadka z Firmy",
          "Gromowładny Młot Tytanów"
        ]
      }
    }
  };

  // ===========================================================================
  // 2. ROZSZERZONE STATUSY I EFEKTY (9 efektów broni, bohatera i mobów)
  // ===========================================================================
  const STATUS_EFFECTS = {
    burn: {
      id: "burn",
      name: "Podpalenie",
      kind: "debuff",
      category: "damage_over_time",
      shortDesc: "Zadaje 22% Ataku/s od ognia przez 4s (do 3 ładunków) i rozprzestrzenia się w 95 px po śmierci.",
      desc: "Cel płonie przez 4s, otrzymując 22% Ataku obrażeń od ognia na sekundę (maks. 3 ładunki), a po śmierci podpala wrogów w promieniu 95 px.",
      color: "#fb923c",
      svgIcon: "fire",
      maxStacks: 3,
      duration: 4.0,
      params: {
        dpsRatio: 0.22,
        tickInterval: 0.5,
        spreadRadius: 95
      }
    },

    chill: {
      id: "chill",
      name: "Mróz",
      kind: "debuff",
      category: "control",
      shortDesc: "Spowalnia bieg celu o 40% i szybkość ataków o 22% przez 3s.",
      desc: "Pokrywa cel lodem na 3s, spowalniając jego prędkość biegu o 40% i szybkość ataków o 22%.",
      color: "#67e8f9",
      svgIcon: "ice",
      maxStacks: 1,
      duration: 3.0,
      params: {
        moveSpeedMul: 0.6,
        attackSpeedMul: 0.78
      }
    },

    poison: {
      id: "poison",
      name: "Jad",
      kind: "debuff",
      category: "damage_over_time",
      shortDesc: "Zadaje 14% Ataku/s przez 4.5s (do 5 ładunków) i zmniejsza leczenie celu o 35%.",
      desc: "Zatruwa cel na 4.5s za 14% Ataku obrażeń na sekundę za ładunek (maks. 5 ładunków) i osłabia skuteczność jego leczenia o 35%.",
      color: "#4ade80",
      svgIcon: "poison",
      maxStacks: 5,
      duration: 4.5,
      params: {
        dpsRatio: 0.14,
        tickInterval: 0.5,
        healReduction: 0.35
      }
    },

    bleed: {
      id: "bleed",
      name: "Krwawienie",
      kind: "debuff",
      category: "damage_over_time",
      shortDesc: "Zadaje 16% Ataku/s przez 4s (do 3 ładunków) — aż 2.25× mocniej w ruchu!",
      desc: "Otwiera głęboką ranę na 4s (16% Ataku/s, maks. 3 ładunki), zadając aż 2.25× większe obrażenia, gdy krwawiący wróg się porusza.",
      color: "#e11d48",
      svgIcon: "leech",
      maxStacks: 3,
      duration: 4.0,
      params: {
        dpsRatio: 0.16,
        movingDpsMul: 2.25,
        moveThresholdPxPerSec: 18,
        tickInterval: 0.5
      }
    },

    shock: {
      id: "shock",
      name: "Porażenie",
      kind: "debuff",
      category: "amplify",
      shortDesc: "Porażony cel otrzymuje +25% obrażeń ze wszystkich źródeł przez 3.5s.",
      desc: "Przez 3.5s wyładowania elektryczne sprawiają, że wróg otrzymuje +25% większe obrażenia od wszystkich ataków bronią i zaklęć.",
      color: "#fde047",
      svgIcon: "lightning",
      maxStacks: 1,
      duration: 3.5,
      params: {
        damageTakenBonus: 0.25
      }
    },

    sunder: {
      id: "sunder",
      name: "Rozbicie Pancerza",
      kind: "debuff",
      category: "amplify",
      shortDesc: "Obniża pancerz celu o -6% za ładunek przez 5s (do 3 ładunków = -18%).",
      desc: "Rozbija pancerz celu przez 5s, obniżając jego ochronę o -6% za każdy ładunek (maks. 3 ładunki, łącznie -18% pancerza).",
      color: "#f97316",
      svgIcon: "armor",
      maxStacks: 3,
      duration: 5.0,
      params: {
        armorReductionPerStack: 0.06,
        maxArmorReduction: 0.18
      }
    },

    frenzy: {
      id: "frenzy",
      name: "Szał Bojowy",
      kind: "buff",
      category: "buff",
      shortDesc: "Każdy ładunek daje +8% szybkości ataku, +6% obrażeń i +4% biegu na 4s (maks. 5).",
      desc: "Każdy ładunek Szału Bojowego przez 4s przyznaje +8% szybkości ataku, +6% obrażeń i +4% prędkości ruchu (maks. 5 ładunków: do +40% szybkości ataku i +30% obrażeń).",
      color: "#ef4444",
      svgIcon: "speed",
      maxStacks: 5,
      duration: 4.0,
      params: {
        attackSpeedPerStack: 0.08,
        moveSpeedPerStack: 0.04,
        damagePerStack: 0.06
      }
    },

    shadow_step: {
      id: "shadow_step",
      name: "Krok Cienia",
      kind: "buff",
      category: "buff",
      shortDesc: "Daje +35% szybkości biegu i przenikanie przez wrogów przez 2.5s.",
      desc: "Przez 2.5s przyspiesza bieg bohatera o +35% i pozwala swobodnie przenikać przez otaczających wrogów bez blokowania.",
      color: "#38bdf8",
      svgIcon: "speed",
      maxStacks: 1,
      duration: 2.5,
      params: {
        moveSpeedBonus: 0.35,
        phaseThroughMobs: true
      }
    },

    stun: {
      id: "stun",
      name: "Ogłuszenie",
      kind: "debuff",
      category: "control",
      shortDesc: "Unieruchamia wroga na 1.0s i przerywa jego atak (na bossów działa 0.35s).",
      desc: "Całkowicie zatrzymuje wroga na 1.0s i przerywa jego ładowany atak lub zaklęcie (na bossów działa przez 35% czasu, czyli 0.35s).",
      color: "#fef08a",
      svgIcon: "stun",
      maxStacks: 1,
      duration: 1.0,
      params: {
        immobilize: true,
        interruptCast: true,
        bossDurationMul: 0.35
      }
    }
  };

  // ===========================================================================
  // 3. WŁAŚCIWOŚCI SPECJALNE SPRZĘTU (12 efektów pod Ekwipunek 2.5)
  // ===========================================================================
  const WEAPON_TRAITS = [
    {
      id: "blood_edge",
      name: "Krwawa Krawędź",
      slots: ["weapon"],
      weaponClasses: ["sword", "daggers", "bow"],
      minRarity: "rare",
      svgIcon: "leech",
      color: "#e11d48",
      statusId: "bleed",
      shortDesc: "35% szansy na Krwawienie (2.25× obrażeń w ruchu) wzmocnione o +25%.",
      desc: "Każde trafienie bronią ma 35% szansy na wywołanie Krwawienia (2.25× obrażeń w ruchu przez 4s) wzmocnionego o dodatkowe +25%.",
      effect: {
        type: "on_hit_status",
        statusId: "bleed",
        chance: 0.35,
        bleedBonusMul: 1.25
      }
    },
    {
      id: "lightning_pulse",
      name: "Błyskawiczny Impuls",
      slots: ["weapon", "ring", "amulet"],
      weaponClasses: ["all"],
      minRarity: "rare",
      svgIcon: "lightning",
      color: "#fde047",
      statusId: "shock",
      shortDesc: "Co 4. trafienie wysyła falę iskier (140 px, 45% obr.) nakładającą Porażenie (+25% obr.).",
      desc: "Co 4. trafienie wyzwala pierścień iskier w promieniu 140 px za 45% obrażeń i nakłada Porażenie (+25% otrzymywanych obrażeń przez 3.5s).",
      effect: {
        type: "every_nth_hit_nova",
        everyN: 4,
        radius: 140,
        statusId: "shock",
        dmgRatio: 0.45
      }
    },
    {
      id: "shield_breaker",
      name: "Rozbijacz Tarcz",
      slots: ["weapon", "offhand"],
      weaponClasses: ["warhammer", "sword", "bow"],
      minRarity: "rare",
      svgIcon: "armor",
      color: "#f97316",
      statusId: "sunder",
      shortDesc: "45% szansy na Rozbicie Pancerza (-8% pancerza/ładunek) i +30% obr. w cele opancerzone.",
      desc: "Trafienia mają 45% szansy na Rozbicie Pancerza (-8% pancerza za ładunek przez 5s, maks. 3) oraz zadają +30% obrażeń opancerzonym celom.",
      effect: {
        type: "armor_shred",
        statusId: "sunder",
        chance: 0.45,
        bonusVsArmoredPct: 30
      }
    },
    {
      id: "horde_reaper",
      name: "Żniwiarz Hordy",
      slots: ["weapon", "ring", "amulet"],
      weaponClasses: ["all"],
      minRarity: "epic",
      svgIcon: "skull",
      color: "#ef4444",
      statusId: "frenzy",
      shortDesc: "Każde zabójstwo daje ładunek Szału Bojowego (+8% szybkości ataku, +6% obr. na 4s, maks. 5).",
      desc: "Każdy pokonany wróg przyznaje na 4s ładunek Szału Bojowego (+8% szybkości ataku, +6% obrażeń i +4% biegu, maks. 5 ładunków).",
      effect: {
        type: "on_kill_buff",
        statusId: "frenzy",
        stacks: 1,
        duration: 4.0
      }
    },
    {
      id: "shadow_step",
      name: "Krok Cienia",
      slots: ["ring", "weapon", "boots"],
      weaponClasses: ["daggers", "bow", "sword"],
      minRarity: "epic",
      svgIcon: "speed",
      color: "#38bdf8",
      statusId: "shadow_step",
      shortDesc: "Odrzut [SPACJA] lub Mikstura Szybkości daje +35% biegu i przenikanie przez wrogów na 2.5s.",
      desc: "Użycie Odrzutu [SPACJA] lub Mikstury Szybkości włącza Krok Cienia na 2.5s, dając +35% szybkości biegu i swobodne przenikanie przez wrogów.",
      effect: {
        type: "on_guard_or_speed_flask",
        moveSpeedBonus: 0.35,
        phaseThroughMobs: true,
        duration: 2.5
      }
    },
    {
      id: "death_detonation",
      name: "Wybuch Śmierci",
      slots: ["weapon"],
      weaponClasses: ["all"],
      minRarity: "epic",
      svgIcon: "fire",
      color: "#fb923c",
      statusId: "burn",
      shortDesc: "Podpaleni wrogowie po śmierci wybuchają (115 px) za 6.5% Maks. HP (limit 1.15× mocy, +55% po reakcji Ognia/Kwasu).",
      desc: "Gdy zginie podpalony wróg, wybucha w promieniu 115 px za 6.5% Maks. Życia (limit 1.15× Ataku/Magii, bez kryta). Jeśli wróg doznał Rozbłysku Piekieł lub Kwasowego Wybuchu (≤2.5s), eksplozja zadaje +55% obrażeń!",
      effect: {
        type: "on_kill_explode",
        requiredStatus: "burn",
        radius: 115,
        maxHpRatio: 0.065,
        powerCapMul: 1.15,
        reactionBonusMul: 1.55,
        spreadStatus: null
      }
    },
    {
      id: "frost_ring_aura",
      name: "Aura Spowolnienia",
      slots: ["ring", "offhand", "helmet"],
      weaponClasses: ["all"],
      minRarity: "rare",
      svgIcon: "ice",
      color: "#67e8f9",
      statusId: "chill",
      shortDesc: "Mroźna aura (150 px) co 0.6s nakłada Mróz (-40% biegu i -22% szybkości ataku na 3s).",
      desc: "Co 0.6s mroźny krąg o promieniu 150 px wokół bohatera nakłada na wrogów Mróz (-40% szybkości biegu i -22% szybkości ataków przez 3s).",
      effect: {
        type: "periodic_aura",
        radius: 150,
        interval: 0.6,
        statusId: "chill"
      }
    },
    {
      id: "vampiric_hunger",
      name: "Głód Krwi",
      slots: ["weapon", "ring", "amulet"],
      weaponClasses: ["sword", "daggers", "warhammer"],
      minRarity: "rare",
      svgIcon: "heart",
      color: "#fb7185",
      statusId: "bleed",
      shortDesc: "Leczy za 4% obrażeń zadanych krwawiącym celom i daje +2 Many za zabójstwo.",
      desc: "Trafienia w krwawiących wrogów leczą bohatera za 4% zadanych obrażeń, a każde ich zabójstwo przywraca +2 Many.",
      effect: {
        type: "leech_vs_status",
        requiredStatus: "bleed",
        leechPct: 4,
        manaOnKill: 2
      }
    },
    {
      id: "thunder_concussion",
      name: "Wstrząs Burzy",
      slots: ["weapon"],
      weaponClasses: ["warhammer", "staff", "sword"],
      minRarity: "epic",
      svgIcon: "stun",
      color: "#fef08a",
      statusId: "stun",
      shortDesc: "Ciosy krytyczne mają 30% szansy na falę (105 px) ogłuszającą wrogów na 0.8s z odrzutem.",
      desc: "Trafienia krytyczne mają 30% szansy na falę uderzeniową w promieniu 105 px, ogłuszającą wrogów na 0.8s i odpychającą hordę.",
      effect: {
        type: "on_crit_slam",
        chance: 0.3,
        statusId: "stun",
        duration: 0.8,
        radius: 105,
        knockback: 45
      }
    },
    {
      id: "ricochet_barrage",
      name: "Rykoszet Łowcy",
      slots: ["weapon", "offhand"],
      weaponClasses: ["bow", "staff"],
      minRarity: "rare",
      svgIcon: "bow",
      color: "#a3e635",
      statusId: null,
      shortDesc: "Strzały i pociski odbijają się do 2 razy w promieniu 220 px za 82% obrażeń.",
      desc: "Po trafieniu celu strzała z łuku lub pocisk z kostura przeskakuje do 2 razy na pobliskich wrogów w promieniu 220 px za 82% obrażeń.",
      effect: {
        type: "projectile_bounce",
        bounces: 2,
        searchRadius: 220,
        bounceDmgMul: 0.82
      }
    },
    {
      id: "venom_bloom",
      name: "Rozkwit Jadu",
      slots: ["weapon", "ring"],
      weaponClasses: ["daggers", "bow", "staff"],
      minRarity: "epic",
      svgIcon: "poison",
      color: "#4ade80",
      statusId: "poison",
      shortDesc: "Przy 5 ładunkach Jadu wróg wybucha (125 px, 75% obr.) i nakłada 2 ładunki Jadu obok.",
      desc: "Nałożenie pełnych 5 ładunków Jadu wyzwala wybuch w promieniu 125 px za 75% obrażeń i nakłada po 2 ładunki Jadu sąsiednim wrogom.",
      effect: {
        type: "on_max_stacks",
        statusId: "poison",
        triggerStacks: 5,
        radius: 125,
        spreadStacks: 2,
        burstDmgRatio: 0.75
      }
    },
    {
      id: "fortune_strike",
      name: "Ręka Szczęściarza",
      slots: ["ring", "amulet"],
      weaponClasses: ["all"],
      minRarity: "legendary",
      svgIcon: "gold",
      color: "#facc15",
      statusId: null,
      shortDesc: "Pokonanie Elity lub Czempiona daje +25% złota i +3 premii do rzadkości łupu.",
      desc: "Zabicie Elity lub Czempiona zawsze nagradza +25% większą ilością złota i +3 punktami premii do szansy na rzadszy sprzęt.",
      effect: {
        type: "elite_loot_bonus",
        goldBonusPct: 25,
        rarityRollBonus: 3
      }
    }
  ];

  // ===========================================================================
  // 4. EKWIPUNEK 2.5 — 8 SLOTÓW POSTACI I KATALOG NOWEGO SPRZĘTU
  // ===========================================================================
  const GEAR_SLOTS = {
    helmet: {
      id: "helmet",
      name: "Hełm",
      shortName: "Hełm",
      order: 1,
      svgIcon: "crown",
      isNewSlot: true,
      legacySlot: null,
      primaryStats: ["hp", "armor", "spell", "manaRegen"],
      desc: "Chroni głowę bohatera, zwiększając życie, pancerz oraz skupienie magiczne."
    },
    amulet: {
      id: "amulet",
      name: "Amulet",
      shortName: "Amulet",
      order: 2,
      svgIcon: "crystal",
      isNewSlot: true,
      legacySlot: null,
      primaryStats: ["atk", "spell", "crit", "leech"],
      desc: "Biżuteria bitewna wzmacniająca obrażenia, ciosy krytyczne oraz wysysanie życia."
    },
    weapon: {
      id: "weapon",
      name: "Broń",
      shortName: "Broń",
      order: 3,
      svgIcon: "sword",
      isNewSlot: false,
      legacySlot: null,
      primaryStats: ["atk", "spell", "crit", "leech"],
      desc: "Główna broń określająca styl ataku na WASD oraz unikalną pasywkę klasową."
    },
    armor: {
      id: "armor",
      name: "Zbroja",
      shortName: "Zbroja",
      order: 4,
      svgIcon: "armor",
      isNewSlot: false,
      legacySlot: null,
      primaryStats: ["hp", "armor"],
      desc: "Podstawowa ochrona tułowia zapewniająca dużą pulę życia i redukcję obrażeń."
    },
    offhand: {
      id: "offhand",
      name: "Druga Ręka",
      shortName: "Poboczna",
      order: 5,
      svgIcon: "shield",
      isNewSlot: true,
      legacySlot: "shield",
      subtypes: ["shield", "quiver", "focus"],
      primaryStats: ["hp", "armor", "atk", "spell", "crit"],
      desc: "Tarcza dla Miecza/Kostura, Kołczan dla Łuku oraz Fokus dla Kostura (Sztylety i Młot zajmują obie ręce)."
    },
    ring: {
      id: "ring",
      name: "Pierścień Lewy",
      shortName: "Pierścień I",
      order: 6,
      svgIcon: "ring",
      isNewSlot: false,
      legacySlot: null,
      primaryStats: ["atk", "spell", "crit", "leech"],
      desc: "Pierwszy pierścień wzmacniający obrażenia, krytyki i efekty specjalne."
    },
    ring2: {
      id: "ring2",
      name: "Pierścień Prawy",
      shortName: "Pierścień II",
      order: 7,
      svgIcon: "ring",
      isNewSlot: true,
      legacySlot: "ring",
      primaryStats: ["atk", "spell", "crit", "leech"],
      desc: "Drugi pierścień pozwalający łączyć potężne premie i właściwości specjalne."
    },
    boots: {
      id: "boots",
      name: "Buty",
      shortName: "Buty",
      order: 8,
      svgIcon: "speed",
      isNewSlot: true,
      legacySlot: null,
      primaryStats: ["moveSpeedPct", "armor", "hp"],
      desc: "Kluczowe dla uników na WASD — zwiększają prędkość biegu, pancerz i przeżywalność."
    }
  };

  const EXTRA_GEAR_CATALOG = {
    helmet: {
      slot: "helmet",
      name: "Hełm",
      svgIcon: "crown",
      desc: "Nakrycie głowy podbijające życie, pancerz oraz regenerację many.",
      statFormula: {
        hpBase: 26,
        armorBase: 3,
        armorPerRarity: 2.5,
        spellBase: 4,
        manaRegenPctPerRarity: 5
      },
      iconPools: GEAR_ICON_POOLS.helmet,
      namePools: {
        common: [
          "Dziurawy Garnek Denata",
          "Kask Obszczymura",
          "Skórzany Kaptur",
          "Zardzewiały Szyszak"
        ],
        rare: [
          "Hełm Twojego Taty",
          "Stalowa Przyłbica",
          "Szyszak Zwiadowcy",
          "Hełm Cichej Krypty"
        ],
        epic: [
          "Korona Miśka z Nadarzyna",
          "Hełm Kuźni Korisa",
          "Przyłbica Katedry",
          "Płomienny Czerep"
        ],
        legendary: [
          "Korona Jarka Lichwały",
          "Hełm Tadka z Firmy",
          "Kask Bojowy Kasteta THC",
          "Królewski Diadem Otchłani"
        ]
      }
    },

    boots: {
      slot: "boots",
      name: "Buty",
      svgIcon: "speed",
      desc: "Obuwie bitewne dające premię do prędkości biegu na WASD, pancerza i życia.",
      statFormula: {
        moveSpeedPctBase: 6,
        moveSpeedPctPerRarity: 4,
        hpBase: 18,
        armorBase: 2,
        armorPerRarity: 2
      },
      iconPools: GEAR_ICON_POOLS.boots,
      namePools: {
        common: [
          "Klapki Obszczymura",
          "Dziurawe Trepy Denata",
          "Skórzane Chodaki",
          "Znoszone Kamasze"
        ],
        rare: [
          "Klapki Twojego Taty",
          "Buty Nocnego Zwiadu",
          "Kute Nagolenniki",
          "Trzewiki Łowcy"
        ],
        epic: [
          "Szybkie Adidasy Miśka z Nadarzyna",
          "Buty Korisa",
          "Ostrogi Cienia",
          "Skorupy Wulkanu"
        ],
        legendary: [
          "Siedmiomilowe Klapki Lichwały",
          "Kamasze Tadka z Firmy",
          "Turbobuty Kasteta THC",
          "Astralne Trzewiki Wiatru"
        ]
      }
    },

    amulet: {
      slot: "amulet",
      name: "Amulet",
      svgIcon: "crystal",
      desc: "Talizman na szyję mocno zwiększający atak, moc zaklęć i ciosy krytyczne.",
      statFormula: {
        atkBase: 5,
        spellBase: 7,
        critBase: 4,
        critPerRarity: 3,
        leechFromRarity: "rare"
      },
      iconPools: GEAR_ICON_POOLS.amulet,
      namePools: {
        common: [
          "Sznurek Denata",
          "Kapsel Obszczymura",
          "Kościany Wisior",
          "Miedziany Medalion"
        ],
        rare: [
          "Łańcuch Twojego Taty",
          "Talizman Iskier",
          "Wisiorek Krwi",
          "Srebrny Medalion"
        ],
        epic: [
          "Kajdan Miśka z Nadarzyna",
          "Amulet Korisa",
          "Serce Katakumb",
          "Relikwia Płomienia"
        ],
        legendary: [
          "Amulet Jarka Lichwały",
          "Złoty Łańcuch Tadka z Firmy",
          "Talizman Kasteta THC",
          "Oko Gwiazd Otchłani"
        ]
      }
    },

    offhand: {
      slot: "offhand",
      name: "Druga Ręka",
      svgIcon: "shield",
      desc: "Tarcze dla Miecza i Kostura, Kołczany dla Łuku oraz Fokusy dla Kostura.",
      iconPools: {
        common: [
          ...GEAR_ICON_POOLS.shield.common,
          ...GEAR_ICON_POOLS.quiver.common,
          ...GEAR_ICON_POOLS.focus.common
        ],
        rare: [
          ...GEAR_ICON_POOLS.shield.rare,
          ...GEAR_ICON_POOLS.quiver.rare,
          ...GEAR_ICON_POOLS.focus.rare
        ],
        epic: [
          ...GEAR_ICON_POOLS.shield.epic,
          ...GEAR_ICON_POOLS.quiver.epic,
          ...GEAR_ICON_POOLS.focus.epic
        ],
        legendary: [
          ...GEAR_ICON_POOLS.shield.legendary,
          ...GEAR_ICON_POOLS.quiver.legendary,
          ...GEAR_ICON_POOLS.focus.legendary
        ]
      },
      namePools: {
        common: [
          "Kołczan Denata",
          "Tarcza Obszczymura",
          "Drewniany Puklerz"
        ],
        rare: [
          "Fokus Twojego Taty",
          "Pawęż Twojego Taty",
          "Kołczan Zwiadowcy"
        ],
        epic: [
          "Kołczan Miśka z Nadarzyna",
          "Bastion Korisa",
          "Fokus Cienia"
        ],
        legendary: [
          "Fokus Tadka z Firmy",
          "Egida Jarka Lichwały",
          "Kołczan Kasteta THC"
        ]
      },
      subtypes: {
        shield: {
          id: "shield",
          name: "Tarcza",
          svgIcon: "shield",
          preferredWeapons: ["sword", "staff"],
          desc: "Solidna osłona dająca dużo życia i pancerza. Pasuje do Miecza (100% skuteczności i Bariera 12% Maks. Życia) oraz Kostura.",
          statFormula: { hpBase: 26, armorBase: 5, armorPerRarity: 3 },
          iconPools: GEAR_ICON_POOLS.shield,
          namePools: {
            common: ["Stara Pokrywka Denata", "Tarcza Obszczymura", "Drewniany Puklerz"],
            rare: ["Pawęż Twojego Taty", "Stalowy Puklerz", "Runiczna Tarcza"],
            epic: ["Brama Miśka z Nadarzyna", "Bastion Korisa", "Tarcza Kuźni"],
            legendary: ["Egida Tadka z Firmy", "Tarcza Jarka Lichwały", "Pancerz Kasteta THC"]
          }
        },
        quiver: {
          id: "quiver",
          name: "Kołczan",
          svgIcon: "bow",
          preferredWeapons: ["bow"],
          desc: "Lekki kołczan z hartowanymi grotami dla Łuku — podbija atak, szansę na krytyk i szybkość strzałów.",
          statFormula: { atkBase: 7, critBase: 5, critPerRarity: 3, attackSpeedPctBase: 6 },
          iconPools: GEAR_ICON_POOLS.quiver,
          namePools: {
            common: ["Dziurawy Kołczan Denata", "Tuba Obszczymura", "Skórzany Kołczan"],
            rare: ["Kołczan Twojego Taty", "Kołczan Ostrych Grotów", "Zapas Zwiadowcy"],
            epic: ["Kołczan Miśka z Nadarzyna", "Kołczan Korisa", "Kołczan Krwawych Strzał"],
            legendary: ["Kołczan Kasteta THC", "Astralny Kołczan Lichwały", "Złoty Kołczan Tadka z Firmy"]
          }
        },
        focus: {
          id: "focus",
          name: "Fokus Magiczny",
          svgIcon: "sparkle",
          preferredWeapons: ["staff"],
          desc: "Kryształowy przekaźnik magii dla Kostura wzmacniający moc zaklęć, regenerację many i trafienia krytyczne.",
          statFormula: { spellBase: 10, critBase: 4, critPerRarity: 2.5, manaRegenPctBase: 12 },
          iconPools: GEAR_ICON_POOLS.focus,
          namePools: {
            common: ["Pęknięta Kula Denata", "Słoik Iskier Obszczymura", "Szklany Fokus"],
            rare: ["Fokus Twojego Taty", "Księga Błyskawic", "Kryształ Żywiołów"],
            epic: ["Fokus Miśka z Nadarzyna", "Księga Korisa", "Sfera Cienia"],
            legendary: ["Fokus Tadka z Firmy", "Sfera Jarka Lichwały", "Księga Kasteta THC"]
          }
        }
      }
    }
  };

  // ===========================================================================
  // 5. ROLE TAKTYCZNE I 20 NOWYCH MOBÓW DARK FANTASY (768x256, 3 klatki, lewo)
  // ===========================================================================
  const TACTICAL_ROLE_KEYS = Object.freeze(["roller", "cage_architect", "commander", "specialist", "pressure"]);

  const ENEMY_ROLES = {
    roller: {
      id: "roller",
      name: "Turlacz",
      desc: "Pędzi w szybkim obrocie, odbija się od ścian i kolumn. Wprowadź go na kamienny filar, by wywołać Ogłuszenie Rykoszetowe (+50% obrażeń)!",
      svgIcon: "speed",
      color: "#f59e0b"
    },
    cage_architect: {
      id: "cage_architect",
      name: "Architekt Klatki",
      desc: "Po czytelnym ostrzeżeniu zamyka teren kruchem kręgiem z zawsze otwartą bramą wyjściową. Wybiegnij przez strzałki lub rozbij ścianę ciosem albo [SPACJĄ]!",
      svgIcon: "barrier",
      color: "#c084fc"
    },
    commander: {
      id: "commander",
      name: "Dowódca Hordy",
      desc: "Potężny oficer ze sztandarem wzmacniający do 6 sojuszników. Zabicie go wywołuje Złamanie Morale: ogłusza podkomendnych i daje +50% Złota oraz Doświadczenia!",
      svgIcon: "crown",
      color: "#facc15"
    },
    specialist: {
      id: "specialist",
      name: "Specjalista Biomu",
      desc: "Elitarny przeciwnik używający unikalnych ataków danego biomu: laserów, moździerzy, totemów lub leczenia Dowódcy. Chroń się za filarami!",
      svgIcon: "target",
      color: "#38bdf8"
    },
    pressure: {
      id: "pressure",
      name: "Egzekutor Presji",
      desc: "Wymusza ciągły ruch na WASD poprzez uciekający ostrzał, szarże, wybuchy z lontem lub pole grawitacyjne.",
      svgIcon: "warning",
      color: "#fb7185"
    },
    bruiser: {
      id: "bruiser",
      name: "Ciężki Wojownik",
      desc: "Potężnie opancerzony przeciwnik wyprowadzający sygnalizowane ciosy obszarowe. Wypatruj czerwonego ostrzeżenia i odskocz na WASD!",
      svgIcon: "shield",
      color: "#f97316"
    },
    charger: {
      id: "charger",
      name: "Szarżujący",
      desc: "Zatrzymuje się na chwilę, wyznacza tor natarcia i pędzi w stronę bohatera. Unikaj bokiem na WASD lub zasłoń się filarem!",
      svgIcon: "speed",
      color: "#f43f5e"
    },
    volatile_bomber: {
      id: "volatile_bomber",
      name: "Wybuchowy Saper",
      desc: "Biegnie prosto w gracza i detonuje się po zbliżeniu lub śmierci. Trzymaj dystans albo wycofaj się w porę!",
      svgIcon: "fire",
      color: "#fb923c"
    },
    totem_summoner: {
      id: "totem_summoner",
      name: "Przyzywacz Totemów",
      desc: "Stawia na arenie niebezpieczne totemy wzmacniające hordę lub rażące z daleka. Niszcz totemy w pierwszej kolejności!",
      svgIcon: "altar",
      color: "#2dd4bf"
    },
    heavy_ranged: {
      id: "heavy_ranged",
      name: "Strzelec Ciężki",
      desc: "Mierzy przez chwilę, po czym posyła szybki, przebijający strzał lub wiązkę lasera. Kryj się za przeszkodami!",
      svgIcon: "target",
      color: "#facc15"
    },
    ranged: {
      id: "ranged",
      name: "Strzelec Dystansowy",
      desc: "Utrzymuje bezpieczną odległość i prowadzi regularny ostrzał pociskami. Zbliż się po skosie albo zlikwiduj go z dystansu.",
      svgIcon: "bow",
      color: "#67e8f9"
    },
    caster: {
      id: "caster",
      name: "Mag Bitewny",
      desc: "Ciska żywiołowymi zaklęciami nakładającymi groźne statusy. Pozostawaj w ruchu na WASD, by unikać jego pocisków.",
      svgIcon: "sparkle",
      color: "#c084fc"
    },
    swarmer: {
      id: "swarmer",
      name: "Szybki Rój",
      desc: "Bardzo szybki, agresywny przeciwnik próbujący otoczyć bohatera. Zatrzymuj go kontrolą tłumu lub szerokim cięciem.",
      svgIcon: "skull",
      color: "#4ade80"
    },
    apex_predator: {
      id: "apex_predator",
      name: "Drapieżca Apex",
      desc: "Elitarny łowca szybszy od bohatera, ścinający zakręty i wymuszający taktykę. Idealna Parada [SPACJA], filar lub kontrola tłumu przełamuje jego pęd i nakłada status Odsłonięty (+50% obrażeń)!",
      svgIcon: "speed",
      color: "#f43f5e"
    }
  };

  const EXPANSION_ENEMIES = {
    // =========================================================================
    // BIOM 1: TRON KOŚCI (throne_of_bones) — 5 Ról Taktycznych + v2 legacy
    // =========================================================================
    bone_wheeler: {
      id: "bone_wheeler",
      key: "bone_wheeler",
      name: "Kościany Kołodziej",
      role: "roller",
      tacticalRole: "roller",
      roleLabel: "Turlacz",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["throne_of_bones"],
      desc: "Kolczaste koło z kości mknące przez kryptę i odbijające się od ścian. Zderzenie z kamiennym filarem ogłusza go na 1.8s (+50% obrażeń)!",
      hpMul: 0.78,
      dmgMul: 0.72,
      speed: 94,
      range: 92,
      atkCd: 1.8,
      armor: 0.05,
      size: 118,
      xp: 15,
      hasTelegraph: false,
      statusOnHit: "bleed",
      svgIcon: "bleed",
      behavior: {
        telegraphSec: 0.52,
        rollSpeed: 350,
        rollDurationSec: 0.80,
        rollCooldownSec: 4.8,
        spinDuringRoll: true,
        applyBleed: true,
        telegraphColor: "#e11d48"
      },
      sprites: makeV070EnemySprites("bone_wheeler", "#e2e8f0")
    },

    bone_gravedigger: {
      id: "bone_gravedigger",
      key: "bone_gravedigger",
      name: "Grabarz Kości",
      role: "cage_architect",
      tacticalRole: "cage_architect",
      roleLabel: "Architekt Klatki",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["throne_of_bones"],
      desc: "Stawia Pierścień Kościanych Kolumn z szeroką bramą wyjściową. Każda kolumna kruszy się od 2–3 ciosów lub natychmiast od [SPACJI].",
      hpMul: 1.02,
      dmgMul: 0.92,
      speed: 74,
      range: 360,
      atkCd: 2.35,
      armor: 0.08,
      size: 124,
      xp: 18,
      hasTelegraph: false,
      statusOnHit: null,
      projColor: "#cbd5e1",
      projSpeed: 270,
      svgIcon: "barrier",
      behavior: {
        cageCooldownSec: 9.0,
        cageTelegraphSec: 0.95,
        cageDurationSec: 4.5,
        cageRadius: 165,
        exitArcDeg: 75,
        blocksProjectiles: true,
        cageTheme: "bone",
        cageColor: "#cbd5e1",
        projColor: "#cbd5e1",
        projSpeed: 270
      },
      sprites: makeV070EnemySprites("bone_gravedigger", "#cbd5e1")
    },

    catacomb_marshal: {
      id: "catacomb_marshal",
      key: "catacomb_marshal",
      name: "Marszałek Katakumb",
      role: "commander",
      tacticalRole: "commander",
      roleLabel: "Dowódca Hordy",
      isEliteVariant: true,
      inTacticalRoster: true,
      biomes: ["throne_of_bones"],
      desc: "Wielki dowódca krypty ze sztandarem dającym sojusznikom +25% pancerza i barierę. Zabicie go wywołuje Złamanie Morale i +50% łupu!",
      hpMul: 1.72,
      dmgMul: 1.12,
      speed: 68,
      range: 122,
      atkCd: 2.15,
      armor: 0.18,
      size: 166,
      xp: 30,
      hasTelegraph: true,
      statusOnHit: "sunder",
      svgIcon: "crown",
      behavior: {
        auraRadius: 260,
        maxAllies: 6,
        armorAdd: 0.22,
        barrierPct: 0.14,
        auraColor: "#c4b5fd",
        bannerColor: "#a78bfa",
        telegraphSec: 0.85,
        slamRadius: 120,
        telegraphColor: "#c4b5fd"
      },
      sprites: makeV070EnemySprites("catacomb_marshal", "#a78bfa")
    },

    bone_shieldbearer: {
      id: "bone_shieldbearer",
      key: "bone_shieldbearer",
      name: "Kościany Tarczownik",
      role: "bruiser",
      roleLabel: "Ciężki Wojownik",
      isEliteVariant: true,
      inTacticalRoster: false,
      biomes: ["throne_of_bones"],
      desc: "Ciężkozbrojny szkielet kryjący się za ogromną pawężą z kości. Wyprowadza sygnalizowane uderzenie tarczą odrzucające napastników.",
      hpMul: 1.55,
      dmgMul: 1.12,
      speed: 68,
      range: 102,
      atkCd: 2.25,
      armor: 0.24,
      size: 132,
      xp: 16,
      hasTelegraph: true,
      statusOnHit: null,
      svgIcon: "shield",
      behavior: {
        telegraphSec: 0.85,
        slamRadius: 112,
        knockback: 58,
        telegraphColor: "#cbd5e1"
      },
      sprites: makeV2Sprites("bone_shieldbearer")
    },

    crypt_necromancer: {
      id: "crypt_necromancer",
      key: "crypt_necromancer",
      name: "Nekromanta Krypty",
      role: "totem_summoner",
      tacticalRole: "specialist",
      roleLabel: "Przyzywacz Totemów",
      isEliteVariant: true,
      inTacticalRoster: true,
      biomes: ["throne_of_bones"],
      desc: "Mroczny kapłan katakumb wbijający w posadzkę Totem Burzy i wskrzeszający posiłki z ciał poległych. Niszcz jego totemy!",
      hpMul: 1.05,
      dmgMul: 0.90,
      speed: 72,
      range: 390,
      atkCd: 2.65,
      armor: 0.06,
      size: 126,
      xp: 20,
      hasTelegraph: false,
      statusOnHit: "shock",
      projColor: "#2dd4bf",
      projSpeed: 280,
      svgIcon: "altar",
      behavior: {
        totemCooldownSec: 6.5,
        maxTotems: 2,
        totemHpMul: 0.45,
        totemRadius: 175,
        totemPulseSec: 2.1,
        totemStatus: "shock",
        totemName: "Totem Burzy",
        totemColor: "#2dd4bf",
        raiseSkeletons: true,
        raiseCooldownSec: 7.5,
        projColor: "#2dd4bf",
        projSpeed: 280
      },
      sprites: makeV2Sprites("crypt_necromancer")
    },

    ripper_ghoul: {
      id: "ripper_ghoul",
      key: "ripper_ghoul",
      name: "Ghul Rozpruwacz",
      role: "charger",
      roleLabel: "Szarżujący",
      isEliteVariant: false,
      inTacticalRoster: false,
      biomes: ["throne_of_bones"],
      desc: "Wychudzony, ale błyskawiczny drapieżnik z krypty. Po krótkim przycupnięciu rzuca się w szybką szarżę i rozrywa ciało, wywołując Krwawienie.",
      hpMul: 1.05,
      dmgMul: 1.12,
      speed: 96,
      range: 90,
      atkCd: 1.55,
      armor: 0.05,
      size: 114,
      xp: 14,
      hasTelegraph: false,
      statusOnHit: "bleed",
      svgIcon: "speed",
      behavior: {
        telegraphSec: 0.62,
        chargeSpeed: 325,
        chargeDurationSec: 0.48,
        chargeCooldownSec: 3.9,
        telegraphColor: "#e11d48"
      },
      sprites: makeV2Sprites("ripper_ghoul")
    },

    tomb_wraith: {
      id: "tomb_wraith",
      key: "tomb_wraith",
      name: "Upiór Grobowca",
      role: "ranged",
      tacticalRole: "pressure",
      roleLabel: "Strzelec Dystansowy",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["throne_of_bones"],
      desc: "Zwinna zjawa utrzymująca ~260px dystansu i uciekająca przy zbliżeniu. Posyła mrożące pociski blokowane przez kamienne filary.",
      hpMul: 0.72,
      dmgMul: 0.68,
      speed: 86,
      range: 430,
      atkCd: 2.35,
      armor: 0.04,
      size: 118,
      xp: 14,
      hasTelegraph: false,
      statusOnHit: "chill",
      projColor: "#67e8f9",
      projSpeed: 265,
      svgIcon: "ice",
      behavior: {
        projColor: "#67e8f9",
        projSpeed: 265,
        keepDistance: 250,
        preferredDistance: 265
      },
      sprites: makeV2Sprites("tomb_wraith")
    },

    // =========================================================================
    // BIOM 2: PŁONĄCA OTCHŁAŃ (burning_abyss) — 5 Ról Taktycznych + v2 legacy
    // =========================================================================
    magma_roller: {
      id: "magma_roller",
      key: "magma_roller",
      name: "Magmowy Pancernik",
      role: "roller",
      tacticalRole: "roller",
      roleLabel: "Turlacz",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["burning_abyss"],
      desc: "Płonąca kula lawy pędząca po arenie. Po każdym odbiciu zostawia na ziemi 2.5s ślad ognia — naprowadź ją na filar, by ogłuszyć!",
      hpMul: 1.24,
      dmgMul: 1.22,
      speed: 92,
      range: 94,
      atkCd: 1.65,
      armor: 0.12,
      size: 122,
      xp: 16,
      hasTelegraph: false,
      statusOnHit: "burn",
      svgIcon: "fire",
      behavior: {
        telegraphSec: 0.48,
        rollSpeed: 375,
        rollDurationSec: 0.92,
        rollCooldownSec: 3.5,
        spinDuringRoll: true,
        fireTrailOnBounce: true,
        fireTrailSec: 2.5,
        telegraphColor: "#fb923c"
      },
      sprites: makeV070EnemySprites("magma_roller", "#fb923c")
    },

    lava_geomancer: {
      id: "lava_geomancer",
      key: "lava_geomancer",
      name: "Geomanter Lawy",
      role: "cage_architect",
      tacticalRole: "cage_architect",
      roleLabel: "Architekt Klatki",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["burning_abyss"],
      desc: "Wznosi Krąg Bazaltowych Kryształów z otwartą bramą ucieczki. Rozbicie kryształu zasypuje pobliskich wrogów odłamkami lawy!",
      hpMul: 1.28,
      dmgMul: 1.08,
      speed: 73,
      range: 365,
      atkCd: 2.4,
      armor: 0.12,
      size: 126,
      xp: 19,
      hasTelegraph: false,
      statusOnHit: "burn",
      projColor: "#fb923c",
      projSpeed: 280,
      svgIcon: "barrier",
      behavior: {
        cageCooldownSec: 9.0,
        cageTelegraphSec: 0.95,
        cageDurationSec: 4.5,
        cageRadius: 165,
        exitArcDeg: 75,
        blocksProjectiles: true,
        shatterAoeElement: "fire",
        shatterAoeRadius: 135,
        shatterAoeDmgMul: 1.25,
        cageTheme: "basalt",
        cageColor: "#fb923c",
        projColor: "#fb923c",
        projSpeed: 280
      },
      sprites: makeV070EnemySprites("lava_geomancer", "#f97316")
    },

    abyss_warchief: {
      id: "abyss_warchief",
      key: "abyss_warchief",
      name: "Wódz Otchłani",
      role: "commander",
      tacticalRole: "commander",
      roleLabel: "Dowódca Hordy",
      isEliteVariant: true,
      inTacticalRoster: true,
      biomes: ["burning_abyss"],
      desc: "Wojenny wódz Otchłani bijący w bęben Szału (+30% prędkości i +25% obrażeń sojuszników). Zabij go dla Złamania Morale!",
      hpMul: 2.25,
      dmgMul: 1.38,
      speed: 69,
      range: 124,
      atkCd: 2.05,
      armor: 0.22,
      size: 168,
      xp: 32,
      hasTelegraph: true,
      statusOnHit: "burn",
      svgIcon: "crown",
      behavior: {
        auraRadius: 260,
        maxAllies: 6,
        hasteMul: 1.30,
        dmgMul: 1.25,
        auraColor: "#fb923c",
        bannerColor: "#ef4444",
        telegraphSec: 0.85,
        slamRadius: 128,
        telegraphColor: "#fb923c"
      },
      sprites: makeV070EnemySprites("abyss_warchief", "#fb923c")
    },

    infernal_charger: {
      id: "infernal_charger",
      key: "infernal_charger",
      name: "Piekielny Szarżownik",
      role: "charger",
      roleLabel: "Szarżujący",
      isEliteVariant: true,
      inTacticalRoster: false,
      biomes: ["burning_abyss"],
      desc: "Rogaty wojownik otoczony płomieniami otchłani. Wyznacza płonący korytarz i taranuje bohatera potężną szarżą ognia.",
      hpMul: 1.48,
      dmgMul: 1.26,
      speed: 91,
      range: 100,
      atkCd: 1.85,
      armor: 0.14,
      size: 130,
      xp: 18,
      hasTelegraph: false,
      statusOnHit: "burn",
      svgIcon: "fire",
      behavior: {
        telegraphSec: 0.72,
        chargeSpeed: 330,
        chargeDurationSec: 0.56,
        chargeCooldownSec: 4.2,
        knockback: 65,
        telegraphColor: "#fb923c"
      },
      sprites: makeV2Sprites("infernal_charger")
    },

    ember_sapper: {
      id: "ember_sapper",
      key: "ember_sapper",
      name: "Żarowy Saper",
      role: "volatile_bomber",
      tacticalRole: "pressure",
      roleLabel: "Wybuchowy Saper",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["burning_abyss"],
      desc: "Rozgrzany do białości sługus wulkanu dźwigający ładunek magmy. Pędzi w stronę bohatera i detonuje się ogniem po 0.65s lub po śmierci.",
      hpMul: 0.84,
      dmgMul: 1.38,
      speed: 118,
      range: 84,
      atkCd: 1.5,
      armor: 0.04,
      size: 108,
      xp: 15,
      hasTelegraph: false,
      statusOnHit: "burn",
      svgIcon: "warning",
      behavior: {
        triggerDist: 94,
        fuseSec: 0.65,
        detonateRadius: 128,
        detonateDmgMul: 1.7,
        explodeOnDeath: true,
        telegraphColor: "#fb923c"
      },
      sprites: makeV2Sprites("ember_sapper")
    },

    magma_salamander: {
      id: "magma_salamander",
      key: "magma_salamander",
      name: "Salamandra Magmy",
      role: "caster",
      tacticalRole: "specialist",
      roleLabel: "Mag Bitewny",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["burning_abyss"],
      desc: "Jaszczur z roztopionej lawy strzelający moździerzem ognia. Każde trafienie tworzy gorącą kałużę lawy zmuszającą do ruchu na WASD!",
      hpMul: 1.08,
      dmgMul: 1.1,
      speed: 78,
      range: 425,
      atkCd: 2.35,
      armor: 0.09,
      size: 120,
      xp: 15,
      hasTelegraph: false,
      statusOnHit: "burn",
      projColor: "#f97316",
      projSpeed: 295,
      svgIcon: "fire",
      behavior: {
        projColor: "#f97316",
        projSpeed: 295,
        splashRadius: 72,
        isMortar: true,
        mortarDurationSec: 1.0,
        firePoolSec: 3.2
      },
      sprites: makeV2Sprites("magma_salamander")
    },

    obsidian_mauler: {
      id: "obsidian_mauler",
      key: "obsidian_mauler",
      name: "Obsydianowy Kolos",
      role: "bruiser",
      roleLabel: "Ciężki Wojownik",
      isEliteVariant: true,
      inTacticalRoster: false,
      biomes: ["burning_abyss"],
      desc: "Masywny olbrzym wykuty z wulkanicznego obsydianu. Po wyraźnym zamachu miażdży ziemię, krusząc pancerz bohatera ciężkim ciosem.",
      hpMul: 1.85,
      dmgMul: 1.34,
      speed: 65,
      range: 112,
      atkCd: 2.45,
      armor: 0.22,
      size: 142,
      xp: 21,
      hasTelegraph: true,
      statusOnHit: "sunder",
      svgIcon: "sunder",
      behavior: {
        telegraphSec: 0.9,
        slamRadius: 132,
        knockback: 72,
        telegraphColor: "#f97316"
      },
      sprites: makeV2Sprites("obsidian_mauler")
    },

    // =========================================================================
    // BIOM 3: KATEDRA CIENIA (shadow_cathedral) — 5 Ról Taktycznych + v2 legacy
    // =========================================================================
    shadow_spinner: {
      id: "shadow_spinner",
      key: "shadow_spinner",
      name: "Cieniowy Wirnik",
      role: "roller",
      tacticalRole: "roller",
      roleLabel: "Turlacz",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["shadow_cathedral"],
      desc: "Mroczny wir odbijający się od filarów katedry i zatruwający jadem. Rozbij jego pęd o kamienną kolumnę dla Ogłuszenia Rykoszetowego!",
      hpMul: 1.16,
      dmgMul: 1.2,
      speed: 96,
      range: 92,
      atkCd: 1.55,
      armor: 0.08,
      size: 118,
      xp: 16,
      hasTelegraph: false,
      statusOnHit: "poison",
      svgIcon: "poison",
      behavior: {
        telegraphSec: 0.44,
        rollSpeed: 390,
        rollDurationSec: 0.9,
        rollCooldownSec: 3.3,
        spinDuringRoll: true,
        applyPoison: true,
        telegraphColor: "#a855f7"
      },
      sprites: makeV070EnemySprites("shadow_spinner", "#c084fc")
    },

    shadow_weaver: {
      id: "shadow_weaver",
      key: "shadow_weaver",
      name: "Tkacz Mroku",
      role: "cage_architect",
      tacticalRole: "cage_architect",
      roleLabel: "Architekt Klatki",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["shadow_cathedral"],
      desc: "Splata Barierę Mrocznych Krat z 1 wyraźną bramą ucieczki. Kraty zatrzymują ruch, ale przepuszczają pociski — uciekaj bramą lub rozbij je!",
      hpMul: 1.24,
      dmgMul: 1.06,
      speed: 75,
      range: 365,
      atkCd: 2.3,
      armor: 0.09,
      size: 124,
      xp: 19,
      hasTelegraph: false,
      statusOnHit: "poison",
      projColor: "#c084fc",
      projSpeed: 290,
      svgIcon: "barrier",
      behavior: {
        cageCooldownSec: 9.0,
        cageTelegraphSec: 0.95,
        cageDurationSec: 4.5,
        cageRadius: 165,
        exitArcDeg: 75,
        blocksProjectiles: false,
        cageTheme: "grate",
        cageColor: "#c084fc",
        projColor: "#c084fc",
        projSpeed: 290
      },
      sprites: makeV070EnemySprites("shadow_weaver", "#c084fc")
    },

    blood_inquisitor: {
      id: "blood_inquisitor",
      key: "blood_inquisitor",
      name: "Inkwizytor Krwi",
      role: "commander",
      tacticalRole: "commander",
      roleLabel: "Dowódca Hordy",
      isEliteVariant: true,
      inTacticalRoster: true,
      biomes: ["shadow_cathedral"],
      desc: "Krwawy dowódca katedry obdarzający hordę Wampiryzmem. Zlikwiduj go, by wywołać Złamanie Morale i ogłuszyć sługusów!",
      hpMul: 2.2,
      dmgMul: 1.36,
      speed: 70,
      range: 124,
      atkCd: 2.0,
      armor: 0.20,
      size: 168,
      xp: 33,
      hasTelegraph: true,
      statusOnHit: "bleed",
      svgIcon: "crown",
      behavior: {
        auraRadius: 260,
        maxAllies: 6,
        lifestealRatio: 0.25,
        auraColor: "#e11d48",
        bannerColor: "#fb7185",
        telegraphSec: 0.85,
        slamRadius: 126,
        telegraphColor: "#e11d48"
      },
      sprites: makeV070EnemySprites("blood_inquisitor", "#f43f5e")
    },

    blood_cultist: {
      id: "blood_cultist",
      key: "blood_cultist",
      name: "Kultysta Krwi",
      role: "caster",
      tacticalRole: "specialist",
      roleLabel: "Mag Bitewny",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["shadow_cathedral"],
      desc: "Fanatyk rytuałów ciskający 3-strzałowy wachlarz krwi wysysający życie oraz leczący aktywnego Dowódcę, dopóki żyje!",
      hpMul: 0.98,
      dmgMul: 1.12,
      speed: 78,
      range: 410,
      atkCd: 2.25,
      armor: 0.06,
      size: 118,
      xp: 16,
      hasTelegraph: false,
      statusOnHit: "bleed",
      projColor: "#e11d48",
      projSpeed: 305,
      svgIcon: "bleed",
      behavior: {
        projColor: "#e11d48",
        projSpeed: 305,
        fanCount: 3,
        fanSpreadRad: 0.24,
        lifestealRatio: 0.25,
        healCommanderPct: 0.08
      },
      sprites: makeV2Sprites("blood_cultist")
    },

    dread_lancer: {
      id: "dread_lancer",
      key: "dread_lancer",
      name: "Mroczny Rycerz Szarży",
      role: "charger",
      tacticalRole: "pressure",
      roleLabel: "Szarżujący",
      isEliteVariant: true,
      inTacticalRoster: true,
      biomes: ["shadow_cathedral"],
      desc: "Upadły paladyn katedry wykonujący długą szarżę z ogłuszeniem. Chowaj się za filarami, by przerwać i ogłuszyć jego natarcie!",
      hpMul: 1.65,
      dmgMul: 1.32,
      speed: 88,
      range: 108,
      atkCd: 2.0,
      armor: 0.2,
      size: 134,
      xp: 22,
      hasTelegraph: false,
      statusOnHit: "stun",
      svgIcon: "stun",
      behavior: {
        telegraphSec: 0.8,
        chargeSpeed: 345,
        chargeDurationSec: 0.65,
        chargeCooldownSec: 4.5,
        knockback: 75,
        stopOnObstacle: true,
        telegraphColor: "#a855f7"
      },
      sprites: makeV2Sprites("dread_lancer")
    },

    abyssal_spider: {
      id: "abyssal_spider",
      key: "abyssal_spider",
      name: "Pająk Otchłani",
      role: "swarmer",
      roleLabel: "Szybki Rój",
      isEliteVariant: false,
      inTacticalRoster: false,
      biomes: ["shadow_cathedral"],
      desc: "Zwinny pajęczak z mrocznych sklepienia katedry. Biegnie w stadzie w zawrotnym tempie i kąsa jadem kumulującym się na ofierze.",
      hpMul: 0.66,
      dmgMul: 0.88,
      speed: 128,
      range: 82,
      atkCd: 1.3,
      armor: 0.03,
      size: 104,
      xp: 11,
      hasTelegraph: false,
      statusOnHit: "poison",
      svgIcon: "poison",
      behavior: {
        lungeSpeed: 175,
        poisonStacksOnHit: 1
      },
      sprites: makeV2Sprites("abyssal_spider")
    },

    cathedral_gargoyle: {
      id: "cathedral_gargoyle",
      key: "cathedral_gargoyle",
      name: "Gargulec Katedry",
      role: "bruiser",
      roleLabel: "Ciężki Wojownik",
      isEliteVariant: true,
      inTacticalRoster: false,
      biomes: ["shadow_cathedral"],
      desc: "Kamienny strażnik ożywiony mroczną magią. Wybija się w powietrze i spada z sygnalizowanym tąpnięciem rozbijającym pancerz.",
      hpMul: 1.72,
      dmgMul: 1.28,
      speed: 68,
      range: 114,
      atkCd: 2.35,
      armor: 0.2,
      size: 138,
      xp: 20,
      hasTelegraph: true,
      statusOnHit: "sunder",
      svgIcon: "armor",
      behavior: {
        telegraphSec: 0.85,
        leapRange: 210,
        slamRadius: 126,
        knockback: 68,
        telegraphColor: "#c084fc"
      },
      sprites: makeV2Sprites("cathedral_gargoyle")
    },

    // =========================================================================
    // BIOM 4: KUŹNIA DUSZ (forge_of_souls) — 5 Ról Taktycznych + v2 legacy
    // =========================================================================
    forge_cagesmith: {
      id: "forge_cagesmith",
      key: "forge_cagesmith",
      name: "Kowal Zapór",
      role: "cage_architect",
      tacticalRole: "cage_architect",
      roleLabel: "Architekt Klatki",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["forge_of_souls"],
      desc: "Stawia Pierścień Rozżarzonych Kowadeł z otwartą bramą ucieczki. Rozbicie kowadła sypie falą iskier raniącą pobliskie potwory!",
      hpMul: 1.36,
      dmgMul: 1.12,
      speed: 72,
      range: 360,
      atkCd: 2.45,
      armor: 0.16,
      size: 128,
      xp: 20,
      hasTelegraph: false,
      statusOnHit: "shock",
      projColor: "#fbbf24",
      projSpeed: 285,
      svgIcon: "barrier",
      behavior: {
        cageCooldownSec: 9.0,
        cageTelegraphSec: 0.95,
        cageDurationSec: 4.5,
        cageRadius: 165,
        exitArcDeg: 75,
        blocksProjectiles: true,
        shatterAoeElement: "lightning",
        shatterAoeRadius: 140,
        shatterAoeDmgMul: 1.25,
        cageTheme: "anvil",
        cageColor: "#fbbf24",
        projColor: "#fbbf24",
        projSpeed: 285
      },
      sprites: makeV070EnemySprites("forge_cagesmith", "#f59e0b")
    },

    furnace_overseer: {
      id: "furnace_overseer",
      key: "furnace_overseer",
      name: "Nadzorca Pieców",
      role: "commander",
      tacticalRole: "commander",
      roleLabel: "Dowódca Hordy",
      isEliteVariant: true,
      inTacticalRoster: true,
      biomes: ["forge_of_souls"],
      desc: "Kolos z piecem kuźni zapewniający hordzie aurę Hartowania (odporność na odrzut i tarczę ochronną). Pokonanie go wywołuje Złamanie Morale!",
      hpMul: 2.35,
      dmgMul: 1.4,
      speed: 66,
      range: 128,
      atkCd: 2.15,
      armor: 0.26,
      size: 170,
      xp: 34,
      hasTelegraph: true,
      statusOnHit: "sunder",
      svgIcon: "crown",
      behavior: {
        auraRadius: 260,
        maxAllies: 6,
        knockbackResist: 0.85,
        esPct: 0.35,
        auraColor: "#f59e0b",
        bannerColor: "#fbbf24",
        telegraphSec: 0.88,
        slamRadius: 132,
        telegraphColor: "#f59e0b"
      },
      sprites: makeV070EnemySprites("furnace_overseer", "#f59e0b")
    },

    hellforge_smith: {
      id: "hellforge_smith",
      key: "hellforge_smith",
      name: "Kowal Piekieł",
      role: "bruiser",
      roleLabel: "Ciężki Wojownik",
      isEliteVariant: true,
      inTacticalRoster: false,
      biomes: ["forge_of_souls"],
      desc: "Rozgrzany olbrzym z wielkim kowalskim młotem. Po widocznym zamachu wali z całą siłą w posadzkę, rozbijając pancerz każdego w zasięgu.",
      hpMul: 1.9,
      dmgMul: 1.38,
      speed: 67,
      range: 116,
      atkCd: 2.4,
      armor: 0.24,
      size: 142,
      xp: 23,
      hasTelegraph: true,
      statusOnHit: "sunder",
      svgIcon: "anvil",
      behavior: {
        telegraphSec: 0.88,
        slamRadius: 138,
        knockback: 78,
        telegraphColor: "#f59e0b"
      },
      sprites: makeV2Sprites("hellforge_smith")
    },

    soul_ballista: {
      id: "soul_ballista",
      key: "soul_ballista",
      name: "Pancerne Działko Dusz",
      role: "heavy_ranged",
      tacticalRole: "specialist",
      roleLabel: "Strzelec Ciężki",
      isEliteVariant: true,
      inTacticalRoster: true,
      biomes: ["forge_of_souls"],
      desc: "Opancerzona machina oblężnicza wystrzeliwująca snajperski, przebijający bełt. Kryj się za przeszkodami na arenie!",
      hpMul: 1.32,
      dmgMul: 1.36,
      speed: 70,
      range: 500,
      atkCd: 2.9,
      armor: 0.2,
      size: 128,
      xp: 21,
      hasTelegraph: false,
      statusOnHit: "sunder",
      projColor: "#fbbf24",
      projSpeed: 460,
      svgIcon: "target",
      behavior: {
        aimSec: 0.8,
        projSpeed: 460,
        projColor: "#fbbf24",
        piercing: true,
        projectileSprite: ARROW_PROJECTILE_SPRITE
      },
      sprites: makeV2Sprites("soul_ballista")
    },

    spark_cauldron: {
      id: "spark_cauldron",
      key: "spark_cauldron",
      name: "Kocioł Iskier",
      role: "volatile_bomber",
      tacticalRole: "pressure",
      roleLabel: "Wybuchowy Saper",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["forge_of_souls"],
      desc: "Niestabilny żeliwny konstrukt przeładowany prądem z kuźni. Pędzi prosto na bohatera i eksploduje wyładowaniem nakładającym Porażenie.",
      hpMul: 1.02,
      dmgMul: 1.42,
      speed: 116,
      range: 86,
      atkCd: 1.55,
      armor: 0.12,
      size: 116,
      xp: 17,
      hasTelegraph: false,
      statusOnHit: "shock",
      svgIcon: "lightning",
      behavior: {
        triggerDist: 96,
        fuseSec: 0.58,
        detonateRadius: 136,
        detonateDmgMul: 1.75,
        explodeOnDeath: true,
        telegraphColor: "#fde047"
      },
      sprites: makeV2Sprites("spark_cauldron")
    },

    iron_ripper: {
      id: "iron_ripper",
      key: "iron_ripper",
      name: "Piłowy Walec Kuźni",
      role: "roller",
      tacticalRole: "roller",
      roleLabel: "Turlacz",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["forge_of_souls"],
      desc: "Zębate koło kuźni wykonujące szybkie natarcia z podwójnym rykoszetem i Krwawieniem. Zderzenie z filarem wywołuje Ogłuszenie Rykoszetowe!",
      hpMul: 1.42,
      dmgMul: 1.24,
      speed: 92,
      range: 96,
      atkCd: 1.7,
      armor: 0.16,
      size: 126,
      xp: 18,
      hasTelegraph: false,
      statusOnHit: "bleed",
      svgIcon: "speed",
      behavior: {
        telegraphSec: 0.48,
        rollSpeed: 385,
        rollDurationSec: 0.92,
        rollCooldownSec: 3.2,
        spinDuringRoll: true,
        doubleBounce: true,
        applyBleed: true,
        telegraphColor: "#ef4444"
      },
      sprites: makeV2Sprites("iron_ripper")
    },

    // =========================================================================
    // BIOM 5: ORBITA LICHWAŁY (ufo_orbit) — 5 Ról Taktycznych + v2 legacy
    // =========================================================================
    plasma_gyro: {
      id: "plasma_gyro",
      key: "plasma_gyro",
      name: "Żyro-Kula Plazmy",
      role: "roller",
      tacticalRole: "roller",
      roleLabel: "Turlacz",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["ufo_orbit"],
      desc: "Energetyczna sfera plazmowa generująca wyładowanie przy każdym rykoszecie. Odbij ją o pylon orbitalny, by ją ogłuszyć!",
      hpMul: 1.26,
      dmgMul: 1.26,
      speed: 96,
      range: 94,
      atkCd: 1.6,
      armor: 0.14,
      size: 122,
      xp: 19,
      hasTelegraph: false,
      statusOnHit: "shock",
      svgIcon: "lightning",
      behavior: {
        telegraphSec: 0.44,
        rollSpeed: 400,
        rollDurationSec: 0.9,
        rollCooldownSec: 3.2,
        spinDuringRoll: true,
        shockDischargeOnBounce: true,
        shockDischargeRadius: 135,
        telegraphColor: "#22d3ee"
      },
      sprites: makeV070EnemySprites("plasma_gyro", "#22d3ee")
    },

    field_custodian: {
      id: "field_custodian",
      key: "field_custodian",
      name: "Kustosz Polowy",
      role: "cage_architect",
      tacticalRole: "cage_architect",
      roleLabel: "Architekt Klatki",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["ufo_orbit"],
      desc: "Rozstawia Pylony Pola Siłowego z 1 wyłączoną bramką wyjściową. Rozbij dowolny pylon albo wybiegnij przez świetlne strzałki!",
      hpMul: 1.38,
      dmgMul: 1.14,
      speed: 74,
      range: 380,
      atkCd: 2.5,
      armor: 0.14,
      size: 128,
      xp: 22,
      hasTelegraph: false,
      statusOnHit: "chill",
      projColor: "#38bdf8",
      projSpeed: 300,
      svgIcon: "barrier",
      behavior: {
        cageCooldownSec: 9.0,
        cageTelegraphSec: 0.95,
        cageDurationSec: 4.5,
        cageRadius: 165,
        exitArcDeg: 75,
        blocksProjectiles: true,
        cageTheme: "forcefield",
        cageColor: "#38bdf8",
        projColor: "#38bdf8",
        projSpeed: 300
      },
      sprites: makeV070EnemySprites("field_custodian", "#38bdf8")
    },

    astral_commander: {
      id: "astral_commander",
      key: "astral_commander",
      name: "Komandor Astralny",
      role: "commander",
      tacticalRole: "commander",
      roleLabel: "Dowódca Hordy",
      isEliteVariant: true,
      inTacticalRoster: true,
      biomes: ["ufo_orbit"],
      desc: "Kosmiczny oficer otaczający hordę Tarczą Energetyczną. Zabicie go rozbija tarcze i wywołuje Złamanie Morale!",
      hpMul: 2.3,
      dmgMul: 1.4,
      speed: 71,
      range: 126,
      atkCd: 2.05,
      armor: 0.22,
      size: 170,
      xp: 35,
      hasTelegraph: true,
      statusOnHit: "sunder",
      svgIcon: "crown",
      behavior: {
        auraRadius: 260,
        maxAllies: 6,
        esPct: 0.45,
        auraColor: "#38bdf8",
        bannerColor: "#22d3ee",
        telegraphSec: 0.85,
        slamRadius: 130,
        telegraphColor: "#38bdf8"
      },
      sprites: makeV070EnemySprites("astral_commander", "#38bdf8")
    },

    orbital_drone: {
      id: "orbital_drone",
      key: "orbital_drone",
      name: "Dron Laserowy",
      role: "heavy_ranged",
      tacticalRole: "specialist",
      roleLabel: "Strzelec Ciężki",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["ufo_orbit"],
      desc: "Zwiadowczy dron ze stacji na Orbicie Lichwały. Namierza cel, po czym zamiata arenę prawdziwym promieniem lasera blokowanym przez filary!",
      hpMul: 1.22,
      dmgMul: 1.34,
      speed: 82,
      range: 495,
      atkCd: 2.75,
      armor: 0.14,
      size: 122,
      xp: 21,
      hasTelegraph: false,
      statusOnHit: "shock",
      projColor: "#38bdf8",
      projSpeed: 470,
      svgIcon: "target",
      behavior: {
        aimSec: 0.78,
        projSpeed: 470,
        projColor: "#38bdf8",
        piercing: true,
        isLaserBeam: true,
        laserRange: 560,
        laserSweepRad: 0.28,
        laserDurationSec: 0.42
      },
      sprites: makeV2Sprites("orbital_drone")
    },

    cosmic_knight: {
      id: "cosmic_knight",
      key: "cosmic_knight",
      name: "Rycerz Kosmosu",
      role: "charger",
      roleLabel: "Szarżujący",
      isEliteVariant: true,
      inTacticalRoster: false,
      biomes: ["ufo_orbit"],
      desc: "Elitarny strażnik astralny dzierżący świetlną halabardę. Po rozbłysku energii wykonuje potężną astralną szarżę rozbijającą pancerz.",
      hpMul: 1.82,
      dmgMul: 1.36,
      speed: 93,
      range: 112,
      atkCd: 1.95,
      armor: 0.22,
      size: 138,
      xp: 24,
      hasTelegraph: false,
      statusOnHit: "sunder",
      svgIcon: "sword",
      behavior: {
        telegraphSec: 0.78,
        chargeSpeed: 350,
        chargeDurationSec: 0.58,
        chargeCooldownSec: 4.3,
        knockback: 80,
        telegraphColor: "#38bdf8"
      },
      sprites: makeV2Sprites("cosmic_knight")
    },

    void_acolyte: {
      id: "void_acolyte",
      key: "void_acolyte",
      name: "Akolita Próżni",
      role: "totem_summoner",
      roleLabel: "Przyzywacz Totemów",
      isEliteVariant: true,
      inTacticalRoster: false,
      biomes: ["ufo_orbit"],
      desc: "Kapłan kosmicznej pustki przyzywający Pylon Próżni. Pylon spowalnia bohatera Mrozem i przyspiesza wszystkich pobliskich sojuszników o 20%.",
      hpMul: 1.48,
      dmgMul: 1.14,
      speed: 72,
      range: 395,
      atkCd: 2.65,
      armor: 0.12,
      size: 128,
      xp: 23,
      hasTelegraph: false,
      statusOnHit: "chill",
      projColor: "#818cf8",
      projSpeed: 290,
      svgIcon: "altar",
      behavior: {
        totemCooldownSec: 6.8,
        maxTotems: 2,
        totemHpMul: 0.5,
        totemRadius: 190,
        totemPulseSec: 2.3,
        totemStatus: "chill",
        allyHasteMul: 1.2,
        totemName: "Pylon Próżni",
        totemColor: "#38bdf8",
        projColor: "#818cf8",
        projSpeed: 290
      },
      sprites: makeV2Sprites("void_acolyte")
    },

    plasma_tick: {
      id: "plasma_tick",
      key: "plasma_tick",
      name: "Grawitacyjny Kleszcz",
      role: "volatile_bomber",
      tacticalRole: "pressure",
      roleLabel: "Wybuchowy Saper",
      isEliteVariant: false,
      inTacticalRoster: true,
      biomes: ["ufo_orbit"],
      desc: "Pasożyt plazmowy, który przed wybuchem lekko przyciąga bohatera przez 1.0s i razi falą prądu nakładającą Porażenie.",
      hpMul: 0.9,
      dmgMul: 1.44,
      speed: 124,
      range: 84,
      atkCd: 1.4,
      armor: 0.06,
      size: 108,
      xp: 17,
      hasTelegraph: false,
      statusOnHit: "shock",
      svgIcon: "lightning",
      behavior: {
        triggerDist: 102,
        fuseSec: 1.0,
        detonateRadius: 132,
        detonateDmgMul: 1.8,
        explodeOnDeath: true,
        gravityPullSec: 1.0,
        gravityPullRadius: 250,
        gravityPullStrength: 95,
        telegraphColor: "#22d3ee"
      },
      sprites: makeV2Sprites("plasma_tick")
    },

    // =========================================================================
    // PARTIA 4 (v0.9.5): 2 DRAPIEŻCY APEX SZYBSI OD GRACZA (405-540 px/s)
    // =========================================================================
    apex_bloodhound: {
      id: "apex_bloodhound",
      key: "apex_bloodhound",
      name: "Krwawy Ogar Pościgowy",
      role: "apex_predator",
      tacticalRole: "apex_predator",
      roleLabel: "Drapieżca Apex",
      isEliteVariant: true,
      isApexPredator: true,
      inTacticalRoster: false,
      biomes: ["throne_of_bones", "burning_abyss", "shadow_cathedral", "forge_of_souls", "ufo_orbit"],
      desc: "Błyskawiczny łowca szybszy od bohatera. Zyskuje +18% szybkości w pościgu za uciekającym celem i wykonuje sygnalizowany Krwawy Skok — sparuj go [SPACJĄ] lub wpuść w filar, by go ogłuszyć i odsłonić (+50% obrażeń)!",
      hpMul: 1.48,
      dmgMul: 1.12,
      speed: 312,
      range: 92,
      atkCd: 1.32,
      armor: 0.12,
      size: 124,
      xp: 32,
      hasTelegraph: false,
      statusOnHit: "bleed",
      svgIcon: "bleed",
      behavior: {
        isApexPredator: true,
        predatorKind: "bloodhound",
        minSpeed: 405,
        maxSpeed: 540,
        fleeHasteMul: 1.18,
        leapTelegraphSec: 0.58,
        leapLockBeforeSec: 0.22,
        leapDurationSec: 0.38,
        leapSpeed: 740,
        leapCooldownSec: 4.2,
        pillarStunSec: 1.4,
        pillarExposedSec: 3.5,
        telegraphColor: "#f43f5e"
      },
      // TODO(NANO_BANANA_SWAP): tymczasowo ripper_ghoul_sheet.png -> docelowo apex_bloodhound_sheet.png w Partii 7
      sprites: makeV070EnemySprites("apex_bloodhound", "#e11d48")
    },

    phantom_interceptor: {
      id: "phantom_interceptor",
      key: "phantom_interceptor",
      name: "Widmowy Przechwytywacz",
      role: "apex_predator",
      tacticalRole: "apex_predator",
      roleLabel: "Drapieżca Apex",
      isEliteVariant: true,
      isApexPredator: true,
      inTacticalRoster: false,
      biomes: ["throne_of_bones", "burning_abyss", "shadow_cathedral", "forge_of_souls", "ufo_orbit"],
      desc: "Widmowy myśliwy z powidokami, który ścina zakręty przewidując tor ruchu gracza i przecina drogę ucieczki poprzecznym Cięciem Odcinającym. Zmyłka kierunkowa, Idealna Parada [SPACJA] lub Mróz przełamują jego pęd!",
      hpMul: 1.36,
      dmgMul: 1.10,
      speed: 332,
      range: 94,
      atkCd: 1.36,
      armor: 0.10,
      size: 120,
      xp: 32,
      hasTelegraph: false,
      statusOnHit: "chill",
      svgIcon: "speed",
      behavior: {
        isApexPredator: true,
        predatorKind: "interceptor",
        minSpeed: 420,
        maxSpeed: 540,
        interceptLeadSec: 0.68,
        slashTelegraphSec: 0.55,
        slashLockBeforeSec: 0.35,
        slashLength: 230,
        slashHalfWidth: 34,
        slashCooldownSec: 4.0,
        afterimageInterval: 0.055,
        telegraphColor: "#a855f7"
      },
      // TODO(NANO_BANANA_SWAP): tymczasowo tomb_wraith_sheet.png -> docelowo phantom_interceptor_sheet.png w Partii 7
      sprites: makeV070EnemySprites("phantom_interceptor", "#a855f7")
    }
  };

  const APEX_PREDATOR_KEYS = Object.freeze(["apex_bloodhound", "phantom_interceptor"]);

  const TACTICAL_ROSTER_BY_BIOME = Object.freeze({
    throne_of_bones: Object.freeze(["bone_wheeler", "bone_gravedigger", "catacomb_marshal", "crypt_necromancer", "tomb_wraith"]),
    burning_abyss: Object.freeze(["magma_roller", "lava_geomancer", "abyss_warchief", "magma_salamander", "ember_sapper"]),
    shadow_cathedral: Object.freeze(["shadow_spinner", "shadow_weaver", "blood_inquisitor", "blood_cultist", "dread_lancer"]),
    forge_of_souls: Object.freeze(["iron_ripper", "forge_cagesmith", "furnace_overseer", "soul_ballista", "spark_cauldron"]),
    ufo_orbit: Object.freeze(["plasma_gyro", "field_custodian", "astral_commander", "orbital_drone", "plasma_tick"]),
    amber_plague_mire: Object.freeze(["mire_shell_roller", "root_weaver", "swamp_shaman", "spore_spitter", "mud_leecher"]),
    eternal_frost_bastion: Object.freeze(["avalanche_yeti", "frost_sculptor", "ice_guard_jarl", "crystal_sniper", "frost_shadow_wolf"]),
    golden_chancery_of_time: Object.freeze(["brass_cog_roller", "hourglass_warden", "eternity_auditor", "debt_scribe", "clockwork_spider"])
  });

  // ===========================================================================
  // 6. KULTOWE UNIKATY BOSSÓW (5 przedmiotów zmieniających styl gry na WASD)
  // ===========================================================================
  const BOSS_UNIQUES = [
    {
      id: "skeletal_sovereign_bow",
      name: "Kościany Łuk Denata Królów",
      flavor: "„Król Szkieletów nigdy nie stał w miejscu — dlatego żył tak długo po śmierci.”",
      rarity: "Unikat",
      rarityKey: "unique",
      color: "#f97316",
      bossId: "SkeletonKing",
      bossName: "Król Szkieletów",
      biomeId: "throne_of_bones",
      dropChance: 0.28,
      slot: "weapon",
      weaponClass: "bow",
      icon: "img/items/act1/unique_skeletal_bow.png",
      svgIcon: "bow",
      baseStats: {
        atk: 32,
        spell: 16,
        hp: 0,
        armor: 0,
        crit: 14,
        leech: 3
      },
      traitIds: ["blood_edge", "ricochet_barrage"],
      uniquePassive: {
        id: "bone_stride_volley",
        name: "Taniec Strzał",
        desc: "Bieg klawiszami WASD podczas ostrzału daje +18% prędkości ruchu, a co 3. przebijająca strzała zostawia za celem kościany kolec wywołujący Krwawienie.",
        triggerType: "while_moving_attack",
        params: {
          moveSpeedBonus: 0.18,
          everyNShots: 3,
          spikeRadius: 72,
          statusId: "bleed"
        }
      }
    },

    {
      id: "magma_colossus_aegis",
      name: "Pawęż Magmowego Kolosa",
      flavor: "„Zimna stal jest dla mięczaków. Prawdziwa tarcza parzy nawet przez rękawice.”",
      rarity: "Unikat",
      rarityKey: "unique",
      color: "#f97316",
      bossId: "MagmaColossus",
      bossName: "Magmowy Kolos",
      biomeId: "burning_abyss",
      dropChance: 0.28,
      slot: "shield",
      gearSlot: "offhand",
      offhandSubtype: "shield",
      weaponClass: null,
      icon: "img/items/act1/unique_magma_aegis.png",
      svgIcon: "shield",
      baseStats: {
        atk: 8,
        spell: 12,
        hp: 115,
        armor: 18,
        crit: 0,
        leech: 0
      },
      traitIds: ["death_detonation"],
      uniquePassive: {
        id: "molten_trail_guard",
        name: "Ślad Lawy",
        desc: "Poruszanie się po arenie zostawia płonący ślad lawy podpalający ścigającą Cię hordę, a użycie Tarczy [SPACJA] wyrzuca pierścień ognia odpychający wrogów.",
        triggerType: "movement_trail_and_guard",
        params: {
          trailStepPx: 54,
          trailDurationSec: 2.6,
          trailStatus: "burn",
          guardWaveRadius: 165,
          guardKnockback: 85
        }
      }
    },

    {
      id: "shadow_gargoyle_fangs",
      name: "Sztylety Cienia z Nadarzyna",
      flavor: "„Misiek przysięgał, że tylko mignęły w ciemności i już nie było komu oddawać złota.”",
      rarity: "Unikat",
      rarityKey: "unique",
      color: "#f97316",
      bossId: "ShadowGargoyle",
      bossName: "Cień Otchłani",
      biomeId: "shadow_cathedral",
      dropChance: 0.28,
      slot: "weapon",
      weaponClass: "daggers",
      icon: "img/items/act1/unique_gargoyle_fangs.png",
      svgIcon: "dagger",
      baseStats: {
        atk: 28,
        spell: 14,
        hp: 0,
        armor: 0,
        crit: 22,
        leech: 5
      },
      traitIds: ["blood_edge", "shadow_step"],
      uniquePassive: {
        id: "phantom_feint",
        name: "Krok Widma",
        desc: "Uniknięcie strefy zagrożenia lub szybka zmiana kierunku na WASD po użyciu Tarczy [SPACJA] sprawia, że 3 kolejne ciosy są pewne jako ciosy krytyczne i dają Szał Bojowy.",
        triggerType: "on_dodge_or_guard",
        params: {
          guaranteedCrits: 3,
          windowSec: 2.2,
          buffStatus: "frenzy",
          buffStacks: 2
        }
      }
    },

    {
      id: "ignis_worldbreaker_hammer",
      name: "Młot Kuźni Kasteta THC",
      flavor: "„Tadek z Firmy podnosił go oburącz — a ziemia i tak pękała pod samymi butami.”",
      rarity: "Unikat",
      rarityKey: "unique",
      color: "#f97316",
      bossId: "Ignis",
      bossName: "Władca Kuźni",
      biomeId: "forge_of_souls",
      dropChance: 0.28,
      slot: "weapon",
      weaponClass: "warhammer",
      icon: "img/items/act1/unique_ignis_hammer.png",
      svgIcon: "anvil",
      baseStats: {
        atk: 44,
        spell: 18,
        hp: 45,
        armor: 6,
        crit: 10,
        leech: 3
      },
      traitIds: ["shield_breaker", "thunder_concussion"],
      uniquePassive: {
        id: "kinetic_anvil_slam",
        name: "Kowadło Rozbicia",
        desc: "Przebiegnięcie 240 px klawiszami WASD ładuje młot żarem: następne uderzenie tworzy podwójny wstrząs ziemi, maksymalnie rozbija pancerz i ogłusza całą hordę.",
        triggerType: "distance_charged_slam",
        params: {
          chargeDistancePx: 240,
          slamRadius: 185,
          sunderStacks: 3,
          stunDurationSec: 1.2,
          bonusDmgMul: 1.55
        }
      }
    },

    {
      id: "lichwala_orbital_staff",
      name: "Orbitalny Kostur Jarka Lichwały",
      flavor: "„Nie wiadomo, czy to magia, czy satelita z Nadarzyna — ważne, że smaży równo.”",
      rarity: "Unikat",
      rarityKey: "unique",
      color: "#f97316",
      bossId: "UfoLichwaly",
      bossName: "UFO Lichwały",
      biomeId: "ufo_orbit",
      dropChance: 0.32,
      slot: "weapon",
      weaponClass: "staff",
      icon: "img/items/act1/unique_lichwala_staff.png",
      svgIcon: "staff",
      baseStats: {
        atk: 20,
        spell: 48,
        hp: 25,
        armor: 0,
        crit: 15,
        leech: 4
      },
      traitIds: ["lightning_pulse", "ricochet_barrage"],
      uniquePassive: {
        id: "orbital_beam_call",
        name: "Wiązka z Orbity",
        desc: "Co 3 sekundy ciągłego ruchu WASD z nieba spada promień orbitalny na najgroźniejszego wroga w zasięgu, porażając go (+25% obrażeń) i rozsiewając 4 błyskawice.",
        triggerType: "continuous_movement_timer",
        params: {
          moveSecondsRequired: 3.0,
          beamRadius: 115,
          statusId: "shock",
          sparkCount: 4,
          spellScale: 1.8
        }
      }
    }
  ];

  // ===========================================================================
  // 6B. KULTOWE POLSKIE UNIKATY ZE ŚWIATA (6 unikatów z Elit / Wyłomów / Skarbników / Bossów)
  // ===========================================================================
  const WORLD_UNIQUES = [
    {
      id: "kastety_thc",
      name: "Kastety THC",
      flavor: "„Legenda głosi, że po jednym buchu nawet Król Szkieletów zwalnia do 15 klatek na sekundę.”",
      rarity: "Unikat",
      rarityKey: "unique",
      color: "#f97316",
      slot: "weapon",
      weaponClass: "daggers",
      icon: "img/items/act1/unique_kastety_thc.png",
      svgIcon: "dagger",
      baseStats: {
        atk: 28,
        spell: 14,
        hp: 0,
        armor: 0,
        crit: 20,
        leech: 3
      },
      traitIds: ["blood_edge"],
      uniquePassive: {
        id: "thc_mocarz_burst",
        name: "Mocarz (Co 5s)",
        desc: "Bohater pali co 5 sekund mocarza dającego na 1.5 sekundy +45% do szybkości ataku i +40% Szansy na Krytyk!",
        triggerType: "periodic_burst",
        params: {
          intervalSec: 5.0,
          durationSec: 1.0,
          apsBonus: 1.0,
          critBonusPct: 100
        }
      }
    },

    {
      id: "miecz_tadka_z_firmy",
      name: "Klinga Tadka z Firmy",
      flavor: "„Tadek nigdy nie brał nadgodzin, bo wszystkie potwory padały przed 15:59.”",
      rarity: "Unikat",
      rarityKey: "unique",
      color: "#f97316",
      slot: "weapon",
      weaponClass: "sword",
      icon: "img/items/act1/unique_tadek_sword.png",
      svgIcon: "sword",
      baseStats: {
        atk: 32,
        spell: 16,
        hp: 0,
        armor: 0,
        crit: 12,
        leech: 2
      },
      traitIds: ["death_detonation"],
      uniquePassive: {
        id: "tadek_overtime_wave",
        name: "Nadgodziny na Fali",
        desc: "Co 4. cięcie Miecza wyzwala przebijającą falę ognistej stali (380 px, 135% Ataku, Podpalenie) i daje +10% Bariery Maks. Życia.",
        triggerType: "every_nth_attack",
        params: {
          everyNAttacks: 4,
          rangePx: 380,
          atkScale: 1.35,
          barrierPct: 0.10
        }
      }
    },

    {
      id: "helm_korony_obszczymura",
      name: "Korona Króla Obszczymurów",
      flavor: "„Śmierdzi starym browarem i czystą potęgą — wrogowie sami tracą wolę walki.”",
      rarity: "Unikat",
      rarityKey: "unique",
      color: "#f97316",
      slot: "helmet",
      weaponClass: null,
      icon: "img/items/act1/unique_obszczymur_crown.png",
      svgIcon: "crown",
      baseStats: {
        atk: 0,
        spell: 14,
        hp: 68,
        armor: 8,
        crit: 3,
        leech: 0
      },
      traitIds: [],
      uniquePassive: {
        id: "obszczymur_toxic_aura",
        name: "Aura Zgrozy",
        desc: "Co 2.5 sekundy uwalnia trującą falę wokół bohatera (190 px), spowalniając wrogów o 25% i nakładając 2× Truciznę.",
        triggerType: "periodic_aura",
        params: {
          intervalSec: 2.5,
          radiusPx: 190,
          poisonStacks: 2,
          slowSec: 2.5
        }
      }
    },

    {
      id: "zbroja_twojego_taty_prime",
      name: "Pancerz Twojego Taty (Rocznik '98)",
      flavor: "„Kiedyś to były pancerze — nie to co teraz, z tektury i mikrotransakcji.”",
      rarity: "Unikat",
      rarityKey: "unique",
      color: "#f97316",
      slot: "armor",
      weaponClass: null,
      icon: "img/items/act1/unique_tata_armor.png",
      svgIcon: "armor",
      baseStats: {
        atk: 0,
        spell: 0,
        hp: 115,
        armor: 12,
        crit: 0,
        leech: 0
      },
      traitIds: [],
      uniquePassive: {
        id: "tata_iron_will",
        name: "Twardy jak Tata",
        desc: "Gdy Twoje Życie spadnie poniżej 45%, natychmiast zyskujesz 35% Bariery Maks. Życia i odpychasz hordę falą uderzeniową (raz na 10s).",
        triggerType: "low_hp_emergency",
        params: {
          hpThreshold: 0.45,
          barrierPct: 0.35,
          radiusPx: 220,
          cooldownSec: 10.0
        }
      }
    },

    {
      id: "buty_miska_z_nadarzyna",
      name: "Trampki Miśka z Nadarzyna",
      flavor: "„Najszybsze na osiedlu — goniły go już trzy patrole i dwa bossy.”",
      rarity: "Unikat",
      rarityKey: "unique",
      color: "#f97316",
      slot: "boots",
      weaponClass: null,
      icon: "img/items/act1/unique_misiek_boots.png",
      svgIcon: "speed",
      baseStats: {
        atk: 0,
        spell: 0,
        hp: 48,
        armor: 6,
        crit: 0,
        leech: 0
      },
      traitIds: [],
      uniquePassive: {
        id: "misiek_osiedle_sprint",
        name: "Sprint z Osiedla",
        desc: "Bieg klawiszami WASD przez 2s daje na 2s zryw +22% prędkości ruchu i co 4s strzela iskrami Porażenia w pobliskich wrogów.",
        triggerType: "continuous_movement_buff",
        params: {
          moveReqSec: 2.0,
          buffSec: 2.0,
          moveBonus: 0.22,
          sparkCdSec: 4.0,
          sparkCount: 3
        }
      }
    },

    {
      id: "pierscien_wiecznego_korisa",
      name: "Sygnet Wiecznego Korisa",
      flavor: "„Koris zaklinał w nim wszystkie cztery żywioły naraz — bo nie umiał się zdecydować.”",
      rarity: "Unikat",
      rarityKey: "unique",
      color: "#f97316",
      slot: "ring",
      weaponClass: null,
      icon: "img/items/act1/unique_koris_ring.png",
      svgIcon: "ring",
      baseStats: {
        atk: 10,
        spell: 15,
        hp: 0,
        armor: 0,
        crit: 4,
        leech: 2
      },
      traitIds: [],
      uniquePassive: {
        id: "koris_chrono_pulse",
        name: "Rezonans Korisa",
        desc: "Co 6 sekund automatycznie skraca odnowienie wszystkich aktywnych Łańcuchów Zaklęć o 1.2s i odnawia 25% Many.",
        triggerType: "periodic_cdr_mana",
        params: {
          intervalSec: 6.0,
          cdrCutSec: 1.2,
          manaRestorePct: 0.25
        }
      }
    }
  ];

  // ===========================================================================
  // 8. MODYFIKATORY MAP v2 (14 modów: 5 Środowisko, 6 Horda, 3 Prawa Skarbów)
  // ===========================================================================
  const MAP_MODS_V2 = [
    // --- ŚRODOWISKO (5: w tym Kataklizm + Środowisko wizualnie) ---
    {
      id: "meteor_shower",
      name: "Deszcz Meteorów",
      category: "environment",
      categoryLabel: "Środowisko",
      visualTheme: "cataclysm",
      themeLabel: "Kataklizm",
      emblemIdx: 0,
      bgArt: "img/ui/v3/power_bg_fire.png",
      color: "#fb923c",
      svgIcon: "fire",
      desc: "Co 5s z nieba spadają 3 ogniste kręgi meteorów. Ranią bohatera, ale przypalają też wrogów w zasięgu za 25% obrażeń (+30% łupu).",
      richDesc: `Co <span class="mkw mkw-num">5s</span> z nieba spadają <span class="mkw mkw-fire">3 meteory</span>. Ranią bohatera, ale <span class="mkw mkw-fire">podpalają hordę</span> za <span class="mkw mkw-num">25%</span> mocy.`,
      riskLabel: "3 meteory / 5s",
      rewardLabel: "+30% Łupu • +10% Złota",
      lootBonus: 0.30,
      goldBonus: 0.10,
      gemBonus: 0,
      rarityBonus: 0.15,
      effects: {
        hazardType: "meteor_shower",
        intervalSec: 5.0,
        count: 3,
        telegraphSec: 1.35,
        radius: 92,
        playerDmgPct: 0.22,
        friendlyFireMul: 0.25,
        appliesStatus: "burn"
      }
    },
    {
      id: "frost_gale",
      name: "Lodowa Wichura",
      category: "environment",
      categoryLabel: "Środowisko",
      visualTheme: "environment",
      themeLabel: "Środowisko",
      emblemIdx: 1,
      bgArt: "img/ui/v3/power_bg_frost.png",
      color: "#38bdf8",
      svgIcon: "ice",
      desc: "Co 6s przez arenę przetacza się lodowaty podmuch wiatru, znosząc bohatera oraz potwory w bok (+25% łupu).",
      richDesc: `Co <span class="mkw mkw-num">6s</span> przetacza się <span class="mkw mkw-ice">lodowy podmuch</span>, spychając bohatera i moby w bok.`,
      riskLabel: "Spychający wiatr / 6s",
      rewardLabel: "+25% Łupu • +10% Złota",
      lootBonus: 0.25,
      goldBonus: 0.10,
      gemBonus: 0,
      rarityBonus: 0.10,
      effects: {
        hazardType: "frost_gale",
        intervalSec: 6.0,
        durationSec: 2.6,
        pushForcePxPerSec: 145,
        mobPushMul: 1.15,
        chillOnGust: true
      }
    },
    {
      id: "acid_fissures",
      name: "Kwasowe Szczeliny",
      category: "environment",
      categoryLabel: "Środowisko",
      visualTheme: "cataclysm",
      themeLabel: "Kataklizm",
      emblemIdx: 2,
      bgArt: "img/ui/v3/power_bg_poison.png",
      color: "#4ade80",
      svgIcon: "poison",
      desc: "Co 7s podłoga pęka, wyrzucając gejzery jadu, które zostawiają żrące kałuże na 5s (+30% łupu).",
      richDesc: `Co <span class="mkw mkw-num">7s</span> wyrzucają <span class="mkw mkw-poison">gejzery jadu</span>, zostawiając żrące kałuże na <span class="mkw mkw-num">5s</span>.`,
      riskLabel: "3 gejzery kwasu / 7s",
      rewardLabel: "+30% Łupu • +12% Złota",
      lootBonus: 0.30,
      goldBonus: 0.12,
      gemBonus: 0,
      rarityBonus: 0.15,
      effects: {
        hazardType: "acid_fissures",
        intervalSec: 7.0,
        count: 3,
        telegraphSec: 1.1,
        poolRadius: 78,
        poolDurationSec: 5.0,
        poolDpsPct: 0.08,
        appliesStatus: "poison"
      }
    },
    {
      id: "solar_pylons",
      name: "Słoneczne Pylony",
      category: "environment",
      categoryLabel: "Środowisko",
      visualTheme: "cataclysm",
      themeLabel: "Kataklizm",
      emblemIdx: 3,
      bgArt: "img/ui/v3/power_bg_lightning.png",
      color: "#facc15",
      svgIcon: "lightning",
      desc: "Wokół środka areny obracają się 2 palące promienie światła, wymuszając ciągły ruch i uniki (+35% łupu).",
      richDesc: `Wokół środka krążą <span class="mkw mkw-gold">2 palące promienie</span>, wymuszając ciągłe uniki.`,
      riskLabel: "2 wirujące lasery",
      rewardLabel: "+35% Łupu • +5% Klejnot",
      lootBonus: 0.35,
      goldBonus: 0.15,
      gemBonus: 0.05,
      rarityBonus: 0.20,
      effects: {
        hazardType: "solar_pylons",
        beamCount: 2,
        angularSpeedRad: 0.48,
        beamLength: 620,
        beamWidth: 26,
        dpsPct: 0.16,
        safeCenterRadius: 75
      }
    },
    {
      id: "blood_eclipse",
      name: "Krwawe Zaćmienie",
      category: "environment",
      categoryLabel: "Środowisko",
      visualTheme: "environment",
      themeLabel: "Środowisko",
      emblemIdx: 4,
      bgArt: "img/ui/v3/power_bg_blood.png",
      color: "#e11d48",
      svgIcon: "altar",
      desc: "Potwory są o 15% szybsze i tworzą krwawe strefy, ale walka w świetle pochodni daje +20% szansy na Krytyk (+40% łupu, +12% szansy na Klejnot).",
      richDesc: `Wrogowie <span class="mkw mkw-blood">+15% szybkości</span>, lecz pochodnie dają <span class="mkw mkw-gold">+20% Krytyka</span> w kręgu światła!`,
      riskLabel: "Wrogowie +15% Biegu",
      rewardLabel: "+40% Łupu • +12% Klejnot",
      lootBonus: 0.40,
      goldBonus: 0.15,
      gemBonus: 0.12,
      rarityBonus: 0.25,
      effects: {
        hazardType: "blood_eclipse",
        enemySpeedBonus: 0.15,
        bloodZoneIntervalSec: 8.0,
        torchCount: 3,
        torchRadius: 155,
        torchCritBonus: 20
      }
    },

    // --- PRZEKLEŃSTWA HORDY (6) ---
    {
      id: "dense_swarms",
      name: "Gęste Chmary",
      category: "horde",
      categoryLabel: "Przekleństwa Hordy",
      visualTheme: "horde",
      themeLabel: "Klątwa Hordy",
      emblemIdx: 5,
      bgArt: "img/ui/v3/power_bg_shadow.png",
      color: "#fb923c",
      svgIcon: "horde",
      desc: "W falach nadciąga o +40% więcej potworów, lecz każdy wróg ma o 10% mniej Życia (+35% łupu).",
      richDesc: `Fale są o <span class="mkw mkw-horde">+40% liczniejsze</span>, ale wrogowie mają <span class="mkw mkw-num">-10% Życia</span>.`,
      riskLabel: "+40% Rozmiar Hordy",
      rewardLabel: "+35% Łupu • +20% Złota",
      lootBonus: 0.35,
      goldBonus: 0.20,
      gemBonus: 0.05,
      rarityBonus: 0.15,
      effects: {
        hordeCountMul: 1.40,
        enemyHpMul: 0.90,
        aliveCapBonus: 18
      }
    },
    {
      id: "immortal_escort",
      name: "Nieśmiertelna Eskorta",
      category: "horde",
      categoryLabel: "Przekleństwa Hordy",
      visualTheme: "horde",
      themeLabel: "Klątwa Hordy",
      emblemIdx: 6,
      bgArt: "img/ui/v3/power_bg_shadow.png",
      color: "#60a5fa",
      svgIcon: "barrier",
      desc: "Czempioni pojawiają się w eskorcie Totemu Tarczy, który zmniejsza ich otrzymywane obrażenia o 55% dopóki go nie rozbijesz (+35% łupu).",
      richDesc: `Czempionów chroni <span class="mkw mkw-ice">Totem Tarczy</span> (<span class="mkw mkw-num">-55%</span> obrażeń, dopóki go nie rozbijesz).`,
      riskLabel: "Totem -55% DMG Elit",
      rewardLabel: "+35% Łupu • +8% Klejnot",
      lootBonus: 0.35,
      goldBonus: 0.15,
      gemBonus: 0.08,
      rarityBonus: 0.22,
      effects: {
        spawnShieldTotemOnElite: true,
        totemDamageReduction: 0.55,
        totemRadius: 230,
        totemHpMul: 0.45
      }
    },
    {
      id: "volatile_blood",
      name: "Wybuchowa Krew",
      category: "horde",
      categoryLabel: "Przekleństwa Hordy",
      visualTheme: "horde",
      themeLabel: "Klątwa Hordy",
      emblemIdx: 7,
      bgArt: "img/ui/v3/power_bg_blood.png",
      color: "#f43f5e",
      svgIcon: "skull",
      desc: "Niebiescy wrogowie zostawiają po śmierci pulsującą bombę krwi wybuchającą po 1.2s — odskocz z kręgu rażenia (+40% łupu).",
      richDesc: `Niebieskie moby zostawiają <span class="mkw mkw-blood">bombę krwi</span> (wybuch po <span class="mkw mkw-num">1.2s</span>).`,
      riskLabel: "Wybuch po Niebieskich",
      rewardLabel: "+40% Łupu • +6% Klejnot",
      lootBonus: 0.40,
      goldBonus: 0.18,
      gemBonus: 0.06,
      rarityBonus: 0.20,
      effects: {
        volatileOnMagicDeath: true,
        fuseSec: 1.2,
        blastRadius: 105,
        blastDmgPct: 0.24
      }
    },
    {
      id: "shadow_hunters",
      name: "Łowcy w Cieniu",
      category: "horde",
      categoryLabel: "Przekleństwa Hordy",
      visualTheme: "horde",
      themeLabel: "Klątwa Hordy",
      emblemIdx: 8,
      bgArt: "img/ui/v3/power_bg_shadow.png",
      color: "#c084fc",
      svgIcon: "dagger",
      desc: "W falach pojawia się o +25% więcej Szarżowników i Zabójców Cienia, polujących na nieostrożnych wędrowców (+30% łupu).",
      richDesc: `O <span class="mkw mkw-horde">+25% więcej</span> szybkich <span class="mkw mkw-horde">Szarżowników i Zabójców</span> poluje w falach.`,
      riskLabel: "+25% Zasadzki Elit",
      rewardLabel: "+30% Łupu • +6% Klejnot",
      lootBonus: 0.30,
      goldBonus: 0.15,
      gemBonus: 0.06,
      rarityBonus: 0.18,
      effects: {
        chargerWeightBonus: 0.25,
        assassinWeightBonus: 0.25,
        ambushFrequencyBonus: 0.20
      }
    },
    {
      id: "iron_carapace",
      name: "Pancerne Żelastwo",
      category: "horde",
      categoryLabel: "Przekleństwa Hordy",
      visualTheme: "horde",
      themeLabel: "Klątwa Hordy",
      emblemIdx: 9,
      bgArt: "img/ui/v3/power_bg_shadow.png",
      color: "#cbd5e1",
      svgIcon: "armor",
      desc: "Wrogowie noszą ciężkie płyty: zyskują +25% Pancerza i +20% Życia. Rozbicie Pancerza i żywioły są tu bezcenne (+35% łupu).",
      richDesc: `Wrogowie zyskują <span class="mkw mkw-num">+25% Pancerza</span> i <span class="mkw mkw-num">+20% Życia</span> — użyj Rozbicia!`,
      riskLabel: "+25% Pancerza • +20% HP",
      rewardLabel: "+35% Łupu • +8% Klejnot",
      lootBonus: 0.35,
      goldBonus: 0.15,
      gemBonus: 0.08,
      rarityBonus: 0.22,
      effects: {
        enemyArmorBonus: 0.25,
        enemyHpMul: 1.20
      }
    },
    {
      id: "cursed_haste",
      name: "Przeklęty Pośpiech",
      category: "horde",
      categoryLabel: "Przekleństwa Hordy",
      visualTheme: "horde",
      themeLabel: "Klątwa Hordy",
      emblemIdx: 10,
      bgArt: "img/ui/v3/power_bg_lightning.png",
      color: "#fde047",
      svgIcon: "speed",
      desc: "Potwory poruszają się o +20% szybciej, ale adrenalina skraca czas odnowienia Twoich zaklęć o 15% (+45% łupu).",
      richDesc: `Moby <span class="mkw mkw-fire">+20% szybsze</span>, lecz Twoje zaklęcia ładują się o <span class="mkw mkw-ice">15% szybciej</span>!`,
      riskLabel: "+20% Biegu • +12% Ataku",
      rewardLabel: "+45% Łupu • -15% CD",
      lootBonus: 0.45,
      goldBonus: 0.20,
      gemBonus: 0.10,
      rarityBonus: 0.25,
      effects: {
        enemySpeedBonus: 0.20,
        enemyAtkSpeedBonus: 0.12,
        playerSpellCdReduction: 0.15
      }
    },

    // --- PRAWA SKARBÓW (3) ---
    {
      id: "ancient_caches",
      name: "Stare Skrytki",
      category: "treasure",
      categoryLabel: "Prawa Skarbów",
      visualTheme: "treasure",
      themeLabel: "Prawo Skarbów",
      emblemIdx: 11,
      bgArt: (!V070_ASSETS.ui.mod_bg_treasure.needsNanoBanana && V070_ASSETS.ui.mod_bg_treasure.targetSrc) ? V070_ASSETS.ui.mod_bg_treasure.targetSrc : V070_ASSETS.ui.mod_bg_treasure.fallbackSrc,
      color: "#f59e0b",
      svgIcon: "chest",
      desc: "Na arenie pojawiają się 3 zamknięte skrzynie. Otwarcie budzi zasadzkę, ale gwarantuje co najmniej Rzadki łup (+20% łupu).",
      richDesc: `<span class="mkw mkw-gold">3 skrytki</span> na arenie — otwarcie budzi zasadzkę, lecz daje <span class="mkw mkw-gold">Rzadki+ łup</span>!`,
      riskLabel: "3 zasadzki po 8 mobów",
      rewardLabel: "+20% Łupu • +25% Złota",
      lootBonus: 0.20,
      goldBonus: 0.25,
      gemBonus: 0.08,
      rarityBonus: 0.25,
      effects: {
        cacheCount: 3,
        ambushWaveSize: 8,
        guaranteedMinRarity: "rare",
        cacheGoldBonus: 25
      }
    },
    {
      id: "gold_rush",
      name: "Złota Gorączka",
      category: "treasure",
      categoryLabel: "Prawa Skarbów",
      visualTheme: "treasure",
      themeLabel: "Prawo Skarbów",
      emblemIdx: 12,
      bgArt: (!V070_ASSETS.ui.mod_bg_treasure.needsNanoBanana && V070_ASSETS.ui.mod_bg_treasure.targetSrc) ? V070_ASSETS.ui.mod_bg_treasure.targetSrc : V070_ASSETS.ui.mod_bg_treasure.fallbackSrc,
      color: "#facc15",
      svgIcon: "gold",
      desc: "Wrogowie są o +25% silniejsi, lecz Czempioni sypią 2× więcej złota i rośnie szansa na spotkanie Złotego Skarbnika (+60% złota).",
      richDesc: `Wrogowie <span class="mkw mkw-blood">+25% DMG</span>, lecz Czempioni dają <span class="mkw mkw-gold">2× Złota</span> + częstszy Skarbnik!`,
      riskLabel: "Wrogowie +25% Obrażeń",
      rewardLabel: "+60% Złota • 2× Elity",
      lootBonus: 0.15,
      goldBonus: 0.60,
      gemBonus: 0.05,
      rarityBonus: 0.15,
      effects: {
        enemyDmgMul: 1.25,
        eliteGoldMul: 2.0,
        treasureGoblinChanceBonus: 0.45
      }
    },
    {
      id: "gem_seal",
      name: "Pieczęć Klejnotu",
      category: "treasure",
      categoryLabel: "Prawa Skarbów",
      visualTheme: "treasure",
      themeLabel: "Prawo Skarbów",
      emblemIdx: 13,
      bgArt: (!V070_ASSETS.ui.mod_bg_treasure.needsNanoBanana && V070_ASSETS.ui.mod_bg_treasure.targetSrc) ? V070_ASSETS.ui.mod_bg_treasure.targetSrc : V070_ASSETS.ui.mod_bg_treasure.fallbackSrc,
      color: "#2dd4bf",
      svgIcon: "rune",
      desc: "Boss mapy otrzymuje +35% Życia, ale jego pokonanie gwarantuje +1 dodatkowy Klejnot prosto do Twojej Skrytki.",
      richDesc: `Boss ma <span class="mkw mkw-blood">+35% Życia</span>, lecz jego pokonanie gwarantuje <span class="mkw mkw-gem">+1 Klejnot</span>!`,
      riskLabel: "Boss +35% Życia",
      rewardLabel: "+1 Gwarantowany Klejnot",
      lootBonus: 0.20,
      goldBonus: 0.10,
      gemBonus: 0.20,
      rarityBonus: 0.15,
      effects: {
        bossHpMul: 1.35,
        guaranteedBossExtraGems: 1
      }
    },

    // --- NOWE AFIKSY MAPY v0.8.0 (4 dodatkowe: łącznie 18 modów!) ---
    {
      id: "lightning_conduits",
      name: "Burza Piorunów",
      category: "environment",
      categoryLabel: "Środowisko",
      visualTheme: "cataclysm",
      themeLabel: "Kataklizm",
      emblemIdx: 14,
      bgArt: "img/ui/v3/power_bg_lightning.png",
      color: "#38bdf8",
      svgIcon: "lightning",
      desc: "Co 5.5s na arenie zapalają się 3 punkty burzowe, w które biją pioruny porażające bohatera i wrogów (+35% łupu, +25% Esencji Runicznej).",
      richDesc: `Co <span class="mkw mkw-num">5.5s</span> uderzają <span class="mkw mkw-ice">3 gromy z nieba</span> — porażają bohatera i hordę (<span class="mkw mkw-gem">+25% Esencji</span>)!`,
      riskLabel: "3 uderzenia gromu / 5.5s",
      rewardLabel: "+35% Łupu • +25% Esencji",
      lootBonus: 0.35,
      goldBonus: 0.12,
      gemBonus: 0.08,
      rarityBonus: 0.18,
      effects: {
        hazardType: "lightning_conduits",
        intervalSec: 5.5,
        count: 3,
        telegraphSec: 1.2,
        radius: 96,
        playerDmgPct: 0.21,
        friendlyFireMul: 0.30,
        essenceBonusMul: 0.25,
        appliesStatus: "shock"
      }
    },
    {
      id: "gravity_wells",
      name: "Studnie Grawitacji",
      category: "environment",
      categoryLabel: "Środowisko",
      visualTheme: "environment",
      themeLabel: "Środowisko",
      emblemIdx: 15,
      bgArt: "img/ui/v3/power_bg_shadow.png",
      color: "#a855f7",
      svgIcon: "altar",
      desc: "Co 8s otwierają się 2 wiry próżni zasysające bohatera i potwory do środka na 3.5s (+32% łupu, +25% Żaru Ignisa).",
      richDesc: `Co <span class="mkw mkw-num">8s</span> pojawiają się <span class="mkw mkw-horde">2 wiry próżni</span> zasysające wszystko do środka (<span class="mkw mkw-fire">+25% Żaru</span>)!`,
      riskLabel: "2 wiry próżni / 8s",
      rewardLabel: "+32% Łupu • +25% Żaru",
      lootBonus: 0.32,
      goldBonus: 0.14,
      gemBonus: 0.06,
      rarityBonus: 0.18,
      effects: {
        hazardType: "gravity_wells",
        intervalSec: 8.0,
        count: 2,
        durationSec: 3.5,
        radius: 230,
        pullStrength: 175,
        emberBonusMul: 0.25
      }
    },
    {
      id: "berserk_elites",
      name: "Szał Czempionów",
      category: "horde",
      categoryLabel: "Przekleństwa Hordy",
      visualTheme: "horde",
      themeLabel: "Klątwa Hordy",
      emblemIdx: 16,
      bgArt: "img/ui/v3/power_bg_blood.png",
      color: "#ef4444",
      svgIcon: "skull",
      desc: "Ranni Czempioni (poniżej 50% Życia) wpadają w szał (+35% biegu i +25% obrażeń), ale rzucają gwarantowany Żar Ignisa (+40% łupu).",
      richDesc: `Czempioni poniżej <span class="mkw mkw-num">50% HP</span> zyskują <span class="mkw mkw-blood">+35% Biegu i +25% DMG</span>, lecz sypią <span class="mkw mkw-fire">Żar Ignisa</span>!`,
      riskLabel: "Furia Elit <50% HP",
      rewardLabel: "+40% Łupu • +Żar z Elit",
      lootBonus: 0.40,
      goldBonus: 0.18,
      gemBonus: 0.10,
      rarityBonus: 0.22,
      effects: {
        eliteBerserkHpThreshold: 0.50,
        eliteBerserkSpeedBonus: 0.35,
        eliteBerserkDmgBonus: 0.25,
        eliteBonusEmbers: 1
      }
    },
    {
      id: "forge_bounty",
      name: "Dar Kuźni Ignisa",
      category: "treasure",
      categoryLabel: "Prawa Skarbów",
      visualTheme: "treasure",
      themeLabel: "Prawo Skarbów",
      emblemIdx: 17,
      bgArt: (!V070_ASSETS.ui.mod_bg_treasure.needsNanoBanana && V070_ASSETS.ui.mod_bg_treasure.targetSrc) ? V070_ASSETS.ui.mod_bg_treasure.targetSrc : V070_ASSETS.ui.mod_bg_treasure.fallbackSrc,
      color: "#fb923c",
      svgIcon: "fire",
      desc: "Boss mapy zyskuje +25% Życia i ognisty pancerz, ale wszystkie potwory i Boss rzucają +75% więcej Żaru Ignisa i Esencji Runicznej.",
      richDesc: `Boss ma <span class="mkw mkw-blood">+25% Życia</span>, lecz mapa daje <span class="mkw mkw-fire">+75% Żaru Ignisa</span> i <span class="mkw mkw-gem">+75% Esencji</span>!`,
      riskLabel: "Boss +25% Życia",
      rewardLabel: "+75% Walut Kuźni",
      lootBonus: 0.25,
      goldBonus: 0.15,
      gemBonus: 0.10,
      rarityBonus: 0.15,
      effects: {
        bossHpMul: 1.25,
        emberBonusMul: 0.75,
        essenceBonusMul: 0.75
      }
    }
  ];

  // ===========================================================================
  // 9. POZIOMY LOSOWANIA MAPY (Urządzenie do Map w Kryjówce — 4 poziomy)
  // ===========================================================================
  const MAP_TIERS_RARITY = {
    normal: {
      id: "normal",
      name: "Zwykła Mapa",
      shortName: "Zwykła",
      color: "#cbd5e1",
      svgIcon: "map",
      modCount: 0,
      minTreasureMods: 0,
      goldCost: 0,
      lootBonus: 0,
      gemBonus: 0,
      uniqueBonus: 0,
      guaranteedBossMinRarity: null,
      desc: "Czysta wyprawa bez dodatkowych modyfikatorów (0 modów, koszt 0 złota). Idealna na rozgrzewkę lub test nowej broni."
    },
    magic: {
      id: "magic",
      name: "Magiczna Mapa",
      shortName: "Magiczna",
      color: "#60a5fa",
      svgIcon: "sparkle",
      modCount: 2,
      minTreasureMods: 0,
      goldCost: 35,
      lootBonus: 0.15,
      gemBonus: 0.05,
      uniqueBonus: 0.05,
      guaranteedBossMinRarity: null,
      desc: "Losuje 2 modyfikatory mapy za 35 złota i zapewnia dodatkowe +15% bonusu łupu."
    },
    rare: {
      id: "rare",
      name: "Rzadka Mapa",
      shortName: "Rzadka",
      color: "#facc15",
      svgIcon: "crown",
      modCount: 4,
      minTreasureMods: 0,
      goldCost: 85,
      lootBonus: 0.35,
      gemBonus: 0.12,
      uniqueBonus: 0.15,
      guaranteedBossMinRarity: "rare",
      desc: "Losuje 4 modyfikatory mapy za 85 złota, daje +35% bonusu łupu oraz gwarantowany co najmniej Rzadki przedmiot z Bossa."
    },
    cursed: {
      id: "cursed",
      name: "Przeklęta Mapa",
      shortName: "Przeklęta",
      color: "#f43f5e",
      svgIcon: "skull",
      modCount: 5,
      minTreasureMods: 1,
      goldCost: 160,
      lootBonus: 0.60,
      gemBonus: 0.25,
      uniqueBonus: 0.35,
      guaranteedBossMinRarity: "rare",
      desc: "Losuje 5 modyfikatorów (w tym min. 1 Prawo Skarbu) za 160 złota. Daje +60% łupu, +25% szansy na Klejnot i wyraźnie wyższą szansę na Unikat!"
    }
  };

  // ===========================================================================
  // 10. ZDARZENIA ŚRÓD-MAPOWE (6 fizycznych, animowanych zdarzeń na arenie)
  // ===========================================================================
  const MAP_EVENTS = {
    blood_ritual: {
      id: "blood_ritual",
      name: "Krąg Rytuału Krwi",
      badge: "RYTUAŁ",
      color: "#e11d48",
      svgIcon: "altar",
      shortDesc: "Utrzymaj się w pulsującym kręgu przez 12s, by naładować ołtarz i zgarnąć skarb.",
      desc: "Wejdź do krwawego kręgu i odpieraj fale demonów przez 12s. Ukończony rytuał zasypuje arenę złotem oraz gwarantowanym Rzadkim łupem.",
      durationSec: 12,
      params: {
        ringRadius: 175,
        spawnIntervalSec: 1.6,
        rewardMinRarity: "rare",
        goldReward: 45,
        gemChance: 0.25
      }
    },
    storm_obelisk: {
      id: "storm_obelisk",
      name: "Obelisk Burzy",
      badge: "OBELISK",
      color: "#fde047",
      svgIcon: "lightning",
      shortDesc: "Rozbij naładowany obelisk w 15s, unikając rozchodzących się fal piorunów.",
      desc: "Starożytny obelisk co 2.5s wysyła pierścień błyskawic przez pole bitwy. Zniszcz go przed upływem 15s, aby porazić okoliczne potwory i zdobyć szansę na Klejnot.",
      durationSec: 15,
      params: {
        obeliskHpMul: 14,
        pulseIntervalSec: 2.5,
        pulseRadius: 290,
        rewardGemChance: 0.40,
        goldReward: 38
      }
    },
    treasure_goblin: {
      id: "treasure_goblin",
      name: "Złoty Skarbnik",
      badge: "SKARBNIK",
      color: "#facc15",
      svgIcon: "bag_coin",
      shortDesc: "Dopadnij uciekającego Skarbnika w 14s zanim otworzy portal ucieczki!",
      desc: "Chciwy skarbnik z ciężkim workiem ucieka przez całą arenę, sypiąc za sobą złote monety. Pokonaj go w 14s, zanim zniknie w portalu, by zgarnąć jego wór z 2 przedmiotami.",
      durationSec: 14,
      params: {
        speed: 195,
        hpMul: 11,
        trailGoldIntervalSec: 0.7,
        dropItemsCount: 2,
        guaranteedMinRarity: "rare",
        goldReward: 75
      }
    },
    breach_v2: {
      id: "breach_v2",
      name: "Wyłom Otchłani",
      badge: "WYŁOM",
      color: "#c084fc",
      svgIcon: "portal",
      shortDesc: "Powiększająca się szczelina przyzywa hordę elit przez 16s — im więcej zabijesz, tym większy łup!",
      desc: "Dotknij fioletowej szczeliny, by otworzyć rosnący krąg Otchłani na 16s. Ze środka wylewają się elitarni wrogowie, a po zamknięciu Wyłom wybucha fontanną złota i Klejnotów.",
      durationSec: 16,
      params: {
        startRadius: 90,
        maxRadius: 380,
        eliteChance: 0.22,
        rewardItemsCount: 2,
        guaranteedMinRarity: "rare",
        gemChance: 0.55
      }
    },
    twin_shrines: {
      id: "twin_shrines",
      name: "Bliźniacze Kapliczki",
      badge: "KAPLICZKI",
      color: "#38bdf8",
      svgIcon: "crown",
      shortDesc: "Wybierz 1 z 2 kapliczek mocy (Szał lub Bastion) na 18s — druga natychmiast znika!",
      desc: "Na arenie wyrastają dwie bliźniacze kapliczki. Dotknięcie jednej daje potężne błogosławieństwo na 18s, ale natychmiast niszczy drugą i przyzywa jej strażników.",
      durationSec: 18,
      params: {
        buffDurationSec: 18,
        shrineOptions: ["frenzy_shrine", "bastion_shrine"],
        guardianCount: 5,
        goldReward: 30
      }
    },
    executioner_contract: {
      id: "executioner_contract",
      name: "Kontrakt Egzekutora",
      badge: "KONTRAKT",
      color: "#f97316",
      svgIcon: "target",
      shortDesc: "Zlikwiduj naznaczonego Czempiona w 18s, by odebrać premię łowcy głów.",
      desc: "Na polu bitwy pojawia się groźny Czempion z czerwoną pieczęcią celu. Pokonaj go w 18s zanim ucieknie, a otrzymasz 65 złota, Rzadki sprzęt i wysoką szansę na Klejnot.",
      durationSec: 18,
      params: {
        targetHpMul: 16,
        targetDmgMul: 1.3,
        goldReward: 65,
        guaranteedMinRarity: "rare",
        gemChance: 0.35
      }
    }
  };

  // ===========================================================================
  // 11. REAKCJE ŻYWIOŁÓW I STATUSÓW (6 kombinacji synergii)
  // ===========================================================================
  const ELEMENTAL_REACTIONS = {
    frost_shatter: {
      id: "frost_shatter",
      name: "Kruszenie Mrozu",
      statuses: ["chill", "crit_or_hammer"],
      color: "#67e8f9",
      svgIcon: "ice",
      shortTag: "KRUSZENIE",
      triggerDesc: "Trafienie krytyczne lub cios Młotem Dwuręcznym w zamrożonego wroga (zużywa Mróz, współdzieli 1.8s CD reakcji).",
      effectDesc: "Roztrzaskuje lód falą odłamków w promieniu 125 px za 72% Ataku (zasilając Reakcyjną Detonację).",
      params: {
        radius: 125,
        dmgAtkMul: 0.72,
        chillSplashSec: 0,
        cooldownPerTargetSec: 4.2
      }
    },
    hellfire_burst: {
      id: "hellfire_burst",
      name: "Rozbłysk Piekieł",
      statuses: ["burn", "shock"],
      color: "#fb923c",
      svgIcon: "fire",
      shortTag: "ROZBŁYSK",
      triggerDesc: "Połączenie Podpalenia oraz Porażenia na tym samym wrogu (zużywa oba statusy, współdzieli 1.8s CD reakcji).",
      effectDesc: "Wywołuje piekielną eksplozję w promieniu 135 px za 78% Mocy Zaklęć + 3% Max HP (limit 90% Mocy) i odrzuca hordę.",
      params: {
        radius: 135,
        dmgSpellMul: 0.78,
        knockback: 46,
        cooldownPerTargetSec: 4.8
      }
    },
    acid_detonation: {
      id: "acid_detonation",
      name: "Kwasowy Wybuch",
      statuses: ["poison", "burn"],
      color: "#4ade80",
      svgIcon: "poison",
      shortTag: "KWASOWY WYBUCH",
      triggerDesc: "Połączenie Jadu (≥3 ładunki) oraz Podpalenia na tym samym celu (zużywa Podpalenie i połowę Jadu).",
      effectDesc: "Spala ładunki Jadu i wybucha w promieniu 125 px za 18% Ataku na ładunek, łamiąc pancerz i zostawiając chmurę na 2.8s.",
      params: {
        radius: 125,
        dmgPerPoisonStackAtkMul: 0.18,
        cloudDurationSec: 2.8,
        cooldownPerTargetSec: 4.5
      }
    },
    open_vein: {
      id: "open_vein",
      name: "Otwarta Żyła",
      statuses: ["bleed", "sunder"],
      color: "#e11d48",
      svgIcon: "bleed",
      shortTag: "OTWARTA ŻYŁA",
      triggerDesc: "Połączenie Krwawienia oraz Rozbicia Pancerza na tym samym wrogu (zużywa 1 ładunek Rozbicia).",
      effectDesc: "Natychmiast zadaje 72% Ataku ignorując część pancerza, wzmacnia Krwawienie i leczy 2% Życia przez 3s.",
      params: {
        burstAtkMul: 0.72,
        bleedAmpBonus: 0.35,
        durationSec: 3.0,
        cooldownPerTargetSec: 4.5
      }
    },
    blood_storm: {
      id: "blood_storm",
      name: "Burza Krwi",
      statuses: ["shock", "bleed"],
      color: "#f43f5e",
      svgIcon: "lightning",
      shortTag: "BURZA KRWI",
      triggerDesc: "Połączenie Porażenia oraz Krwawienia na jednym przeciwniku (zużywa Porażenie).",
      effectDesc: "Wystrzeliwuje krwawy łańcuch błyskawic w 3 pobliskich wrogów (165 px) za 55% Ataku i przenosi na nich Krwawienie.",
      params: {
        chainTargets: 3,
        chainRadius: 165,
        dmgAtkMul: 0.55,
        spreadBleed: true,
        cooldownPerTargetSec: 4.6
      }
    },
    frozen_chains: {
      id: "frozen_chains",
      name: "Mroźne Okowy",
      statuses: ["chill", "bleed"],
      color: "#38bdf8",
      svgIcon: "hourglass",
      shortTag: "OKOWY",
      triggerDesc: "Połączenie Mrozu oraz Krwawienia na jednym wrogu (zużywa Mróz).",
      effectDesc: "Skuwa cel lodowymi okowami na 1.2s (0.65s ogłuszenia) i wymusza pełne obrażenia Krwawienia jak w biegu (2.0×) mimo unieruchomienia.",
      params: {
        rootDurationSec: 1.2,
        stunDurationSec: 0.65,
        forceMovingBleedMul: 2.0,
        shatterBonusDmg: 0.20,
        cooldownPerTargetSec: 5.2
      }
    }
  };

  // ===========================================================================
  // 12. KARTY PRZEŁOMOWE NA AWANS (10 synergii klas broni + 5 Paktów Ryzyka)
  // ===========================================================================
  const BREAKTHROUGH_CARDS = [
    // --- MIECZ (2) ---
    {
      id: "sword_whirlwind_guard",
      name: "Wirujący Bastion",
      rarity: "breakthrough",
      weaponClass: "sword",
      color: "#fb923c",
      svgIcon: "shield",
      bonusDesc: "Odrzut [SPACJA] wyzwala falę wirujących ostrzy 360° (160% Ataku) i skraca własne odnowienie o 0.8s.",
      riskDesc: null,
      effect: {
        type: "guard_nova_blade",
        atkMul: 1.60,
        guardCdFlatReduction: 0.8,
        radius: 195
      }
    },
    {
      id: "sword_crimson_arc",
      name: "Szkarłatny Łuk",
      rarity: "breakthrough",
      weaponClass: "sword",
      color: "#f43f5e",
      svgIcon: "sword",
      bonusDesc: "Cięcie Miecza sięga o +35% dalej, trafia +3 dodatkowe cele i daje +30% szansy na Krwawienie.",
      riskDesc: null,
      effect: {
        type: "cleave_upgrade",
        rangeMul: 1.35,
        bonusTargets: 3,
        bleedChanceBonus: 0.30
      }
    },

    // --- ŁUK (2) ---
    {
      id: "bow_frost_rain",
      name: "Grad Lodowych Strzał",
      rarity: "breakthrough",
      weaponClass: "bow",
      color: "#67e8f9",
      svgIcon: "ice",
      bonusDesc: "Co 4. Salwa wystrzeliwuje +2 dodatkowe strzały, nakłada Mróz na cele i daje +30% obrażeń krytycznych.",
      riskDesc: null,
      effect: {
        type: "volley_frost",
        volleyAppliesChill: true,
        critDmgBonus: 30,
        bonusVolleyArrows: 2
      }
    },
    {
      id: "bow_ricochet_wind",
      name: "Wichrowy Rykoszet",
      rarity: "breakthrough",
      weaponClass: "bow",
      color: "#a3e635",
      svgIcon: "bow",
      bonusDesc: "Przebijające strzały przelatują przez +2 kolejnych wrogów, a każdy Krytyk daje +10% szybkości biegu na 2s.",
      riskDesc: null,
      effect: {
        type: "arrow_pierce_haste",
        bonusPierce: 2,
        onCritSpeedBonus: 0.10,
        onCritSpeedSec: 2.0
      }
    },

    // --- SZTYLETY (2) ---
    {
      id: "daggers_phantom_bleed",
      name: "Widmowe Rozcięcie",
      rarity: "breakthrough",
      weaponClass: "daggers",
      color: "#e11d48",
      svgIcon: "dagger",
      bonusDesc: "Podczas Kroku Cienia każdy cios Sztyletów jest gwarantowanym Krytykiem i nakłada 2 ładunki Krwawienia.",
      riskDesc: null,
      effect: {
        type: "shadow_step_crit",
        guaranteedCritInShadowStep: true,
        bonusBleedStacks: 2
      }
    },
    {
      id: "daggers_blood_tempo",
      name: "Krwawe Tempo",
      rarity: "breakthrough",
      weaponClass: "daggers",
      color: "#f43f5e",
      svgIcon: "speed",
      bonusDesc: "Limit Szału Bojowego rośnie do 8 ładunków (+12% bazowej szybkości ataku), a zabicia w Szale odnawiają 1.5% Życia.",
      riskDesc: null,
      effect: {
        type: "frenzy_cap_upgrade",
        maxFrenzyStacks: 8,
        healPctOnKillPerStack: 0.003,
        attackSpeedBonus: 0.12
      }
    },

    // --- MŁOT DWURĘCZNY (2) ---
    {
      id: "warhammer_seismic_aftershock",
      name: "Wtórny Wstrząs",
      rarity: "breakthrough",
      weaponClass: "warhammer",
      color: "#f59e0b",
      svgIcon: "anvil",
      bonusDesc: "Fala uderzeniowa Pędu Kolosa uderza dwa razy (drugi wstrząs za 85% mocy po 0.45s) na +30% większym obszarze.",
      riskDesc: null,
      effect: {
        type: "double_slam",
        aftershockDelaySec: 0.45,
        aftershockDmgMul: 0.85,
        slamRadiusMul: 1.30
      }
    },
    {
      id: "warhammer_thunder_crush",
      name: "Gromowe Zmiażdżenie",
      rarity: "breakthrough",
      weaponClass: "warhammer",
      color: "#fde047",
      svgIcon: "lightning",
      bonusDesc: "Każdy cios Młota w ogłuszonego lub rozbitego wroga przyzywa grom za 110% Ataku i nakłada Porażenie.",
      riskDesc: null,
      effect: {
        type: "slam_lightning",
        bonusAtkMul: 1.10,
        appliesShock: true,
        radius: 130
      }
    },

    // --- KOSTUR (2) ---
    {
      id: "staff_prismatic_split",
      name: "Pryzmatyczne Rozszczepienie",
      rarity: "breakthrough",
      weaponClass: "staff",
      color: "#a78bfa",
      svgIcon: "staff",
      bonusDesc: "Bazowy pocisk Kostura odbija się na +2 dodatkowe cele i zwiększa szansę na Echo Mocy o +20%.",
      riskDesc: null,
      effect: {
        type: "bolt_bounce_echo",
        bonusBounces: 2,
        echoChanceBonus: 0.20
      }
    },
    {
      id: "staff_overload_surge",
      name: "Fala Przeciążenia",
      rarity: "breakthrough",
      weaponClass: "staff",
      color: "#d8b4fe",
      svgIcon: "sparkle",
      bonusDesc: "Skraca czas odnowienia wszystkich zaklęć o 18% i wzmacnia obrażenia Reakcji Żywiołów o +35%.",
      riskDesc: null,
      effect: {
        type: "spell_cd_reaction",
        spellCdReduction: 0.18,
        reactionDmgBonus: 0.35
      }
    },

    // --- UNIWERSALNE PAKTY RYZYKA VS MOCY (5) ---
    {
      id: "blood_pact",
      name: "Krwawy Pakt",
      rarity: "pact",
      weaponClass: null,
      color: "#e11d48",
      svgIcon: "leech",
      bonusDesc: "+38% do wszystkich obrażeń oraz +6% Kradzieży Życia do końca mapy.",
      riskDesc: "Twoje Maksymalne Życie spada o 25% na czas tej mapy.",
      effect: {
        type: "pact_blood",
        damageBonus: 0.38,
        leechBonus: 0.06,
        maxHpPenalty: 0.25
      }
    },
    {
      id: "golden_vow",
      name: "Złota Przysięga",
      rarity: "pact",
      weaponClass: null,
      color: "#facc15",
      svgIcon: "gold",
      bonusDesc: "+55% więcej złota i +30% lepszej rzadkości łupu z całej mapy.",
      riskDesc: "Potwory na mapie zadają o 20% większe obrażenia.",
      effect: {
        type: "pact_gold",
        goldBonus: 0.55,
        rarityBonus: 0.30,
        enemyDmgTakenPenalty: 0.20
      }
    },
    {
      id: "arcane_frenzy",
      name: "Tajemna Gorączka",
      rarity: "pact",
      weaponClass: null,
      color: "#a78bfa",
      svgIcon: "mana",
      bonusDesc: "-28% czasu odnowienia zaklęć i +30% Mocy Zaklęć.",
      riskDesc: "Twój Pancerz oraz siła Bariery spadają o 25%.",
      effect: {
        type: "pact_arcane",
        spellCdReduction: 0.28,
        spellPowerBonus: 0.30,
        armorPenalty: 0.25
      }
    },
    {
      id: "glass_cannon",
      name: "Szklane Działo",
      rarity: "pact",
      weaponClass: null,
      color: "#fb923c",
      svgIcon: "crit",
      bonusDesc: "+25% szansy na Krytyk oraz +60% obrażeń krytycznych.",
      riskDesc: "Otrzymujesz o 30% większe obrażenia ze wszystkich źródeł.",
      effect: {
        type: "pact_glass",
        critChanceBonus: 25,
        critDmgBonus: 60,
        damageTakenPenalty: 0.30
      }
    },
    {
      id: "juggernaut_oath",
      name: "Przysięga Kolosa",
      rarity: "pact",
      weaponClass: null,
      color: "#60a5fa",
      svgIcon: "barrier",
      bonusDesc: "+45% Maksymalnego Życia, +20% Pancerza i pełna odporność na odrzut.",
      riskDesc: "Twoja prędkość biegu spada o 12% na czas tej mapy.",
      effect: {
        type: "pact_juggernaut",
        maxHpBonus: 0.45,
        armorBonus: 0.20,
        knockbackImmune: true,
        moveSpeedPenalty: 0.12
      }
    }
  ];

  // ===========================================================================
  // 13. ZLECENIA DNIA (10 kontraktów pod Tablicę Kontraktów w Kryjówce)
  // ===========================================================================
  // ===========================================================================
  // 13.5 EKONOMIA, KRZYWA POZIOMÓW 1–50, FUZJA KLEJNOTÓW T1–T5 I SKLEP (v0.6.1)
  // ===========================================================================
  const ECONOMY_V06 = Object.freeze({
    MAX_PLAYER_LEVEL: 50,
    MAX_GEM_TIER: 5,
    SPELL_UNLOCK_LEVELS: Object.freeze([1, 5, 10, 25]),
    VENDOR_ITEM_SLOTS: 10,
    VENDOR_GEM_SLOTS: 2,
    VENDOR_NO_LEGENDARY: true,          // ZERO Legend u Kupca Zdzisława!
    VENDOR_EPIC_CHANCE_MUL: 3.2,        // v0.9.6+: wyraźnie wyższa szansa na Epiki u Kupca (~1 Epik na 1-2 oferty od iLvl 3+, z zachowaniem 0 Legend)
    VENDOR_EMPOWERED_CHANCE_MUL: 0.28,  // v0.9.6+: częstsze Przedmioty z Poświatą u Kupca
    EMPOWERED_CHANCE_BASE: 0.095,       // ~1 przedmiot z poświatą co 2–3 mapy (z puli Rzadkich/Epickich/Legend)
    EMPOWERED_CHANCE_BOSS: 0.145,       // Nieco wyższa szansa z Bossa mapy
    GAMBLE_GOLD_RATIO: 0.22,            // ~4.5 losowań Hazardu za 1 ukończoną mapę
    VENDOR_REFRESH_RATIO: 0.18,         // ~18% zarobku mapy za 1. odświeżenie [R] (+45% za kolejne przed następną mapą)
    BASE_MAP_GOLD_L1: 500
  });

  // Ewoluujące perki Klejnotów Zaklęć na każdym poziomie fuzji T2 -> T5 (v0.6.1)
  const SKILL_TIER_PERKS = Object.freeze({
    fireball: Object.freeze([
      { tier: 2, title: "Szeroki Wybuch", desc: "+25% promień eksplozji i silniejsze Podpalenie" },
      { tier: 3, title: "Podwójna Salwa", desc: "+1 dodatkowa Kula Ognia w stożku przy każdym rzucie" },
      { tier: 4, title: "Ogniste Odłamki", desc: "Trafienie rozrzuca 3 płonące odłamki ognia (45% DMG)" },
      { tier: 5, title: "Supernowa Piekieł", desc: "+2 Kule łącznie + wybuch Fali Ognia 360° i +25% zasięgu!" }
    ]),
    spark: Object.freeze([
      { tier: 2, title: "Daleki Łuk", desc: "+2 dodatkowe przeskoki i +25% zasięg szukania celów" },
      { tier: 3, title: "Podwójne Rozwidlenie", desc: "Startuje 2 równoległe łańcuchy błyskawic jednocześnie" },
      { tier: 4, title: "Przeciążenie Burzy", desc: "Ostatni cel łańcucha wybucha Burzą Błyskawic (130px, 75% DMG)" },
      { tier: 5, title: "Władca Gromów", desc: "+4 przeskoki + każde trafienie ma 35% szansy na wybuch pioruna!" }
    ]),
    splash: Object.freeze([
      { tier: 2, title: "Głęboki Szron", desc: "+24% promień fali mrozu i wydłużony Mróz (4.2s)" },
      { tier: 3, title: "Kolce Lodu", desc: "Fala wyrzuca 4 przebijające kolce lodu w 360° (55% DMG)" },
      { tier: 4, title: "Wtórna Fala Zimy", desc: "Po 0.35s druga fala mrozu rani ponownie za 65% DMG" },
      { tier: 5, title: "Lawina Absolutnego Zera", desc: "8 przebijających kolców lodu + ogromna Lodowa Nowa!" }
    ]),
    orbit_blades: Object.freeze([
      { tier: 2, title: "Szybka Spirala", desc: "4 wirujące ostrza i +22% prędkość wirowania" },
      { tier: 3, title: "Szeroki Krąg", desc: "+0.8s czasu trwania (4.4s) i +28px zasięgu orbity" },
      { tier: 4, title: "Krwawy Wir", desc: "5 ostrzy, wysysają +3% HP i biją +20% w krwawiących" },
      { tier: 5, title: "Tornado 6 Ostrzy", desc: "6 wirujących ostrzy + Krwawa Nowa i Impuls Odnowienia!" }
    ]),
    meteor_rain: Object.freeze([
      { tier: 2, title: "Gęsta Ulewa", desc: "+2 dodatkowe meteory i +18% promień krateru" },
      { tier: 3, title: "Ogniste Kratery", desc: "Każdy meteor zostawia płonącą strefę ognia na 2.6s" },
      { tier: 4, title: "Kaskada Zagłady", desc: "+1 meteor dodatkowo i -25% czasu opadania" },
      { tier: 5, title: "Wielki Meteor Apokalipsy", desc: "Ostatni meteor to kolos: 1.65× promień i 1.9× obrażeń!" }
    ]),
    blood_magic: Object.freeze([
      { tier: 2, title: "Szerokie Ostrze", desc: "+25% rozmiar kosy i +3% Kradzieży Życia" },
      { tier: 3, title: "Podwójne Kosy", desc: "Rzuca jednocześnie 2 wirujące kosy w wachlarzu" },
      { tier: 4, title: "Żniwa Powrotu", desc: "Wracająca kosa zadaje +45% obrażeń i podwójne Krwawienie" },
      { tier: 5, title: "Krwawy Żniwiarz", desc: "3 kosy w wachlarzu + Krwawa Nowa 360° wokół bohatera!" }
    ]),
    arcane_nova: Object.freeze([
      { tier: 2, title: "Fala Zmiażdżenia", desc: "+25% promień fali i pełne 3 ładunki Rozbicia Pancerza" },
      { tier: 3, title: "Echo Tajemne", desc: "Po 0.35s druga wtórna Fala Tajemna za 60% obrażeń" },
      { tier: 4, title: "Kradzież Mocy", desc: "Trafienie min. 3 wrogów przywraca natychmiast +4 Many" },
      { tier: 5, title: "Kataklizm Pustki", desc: "Wypuszcza 8 promienistych kul tajemnych 360° + Echo!" }
    ]),
    poison_orb: Object.freeze([
      { tier: 2, title: "Rozległe Bagno", desc: "+25% promień kałuży kwasu i +1.6s czasu trwania" },
      { tier: 3, title: "Rozszczepienie Jadu", desc: "+1 dodatkowa Kula Trucizny w stożku" },
      { tier: 4, title: "Żrący Kwas", desc: "Kałuża kwasu nakłada dodatkowo Rozbicie Pancerza" },
      { tier: 5, title: "Plaga Otchłani", desc: "3 kule jadu + ogromna żrąca kałuża kwasu!" }
    ]),
    light_beam: Object.freeze([
      { tier: 2, title: "Szeroka Wiązka", desc: "+35% szerokość promienia i +15% obrażeń" },
      { tier: 3, title: "Krzyż Światła", desc: "Wypuszcza dodatkowy promień w przeciwną stronę (180°)" },
      { tier: 4, title: "Słoneczne Piętno", desc: "Promień dodatkowo Podpala cele (sam otwiera kombo!)" },
      { tier: 5, title: "Sąd Niebios", desc: "Potrójny wachlarz + promień wsteczny + Słoneczna Fala!" }
    ]),
    heal: Object.freeze([
      { tier: 2, title: "Święta Powłoka", desc: "+30% silniejsza Bariera i oczyszcza też Mróz oraz Porażenie" },
      { tier: 3, title: "Impuls Odrodzenia", desc: "Rzucenie odrzuca i ogłusza bliskich wrogów (165px)" },
      { tier: 4, title: "Błogosławieństwo Pędu", desc: "Daje +20% szybkości biegu na 2.5s" },
      { tier: 5, title: "Święta Aegis", desc: "Wybucha falą światła 220px za 180% Mocy Zaklęć + pełna Bariera!" }
    ]),
    mana_singularity: Object.freeze([
      { tier: 2, title: "Głęboka Implozja", desc: "+7.5% obr./pkt spalonej Many, +32px promień implozji i silniejsze wciąganie" },
      { tier: 3, title: "Rezonujący Wybuch", desc: "Kryształ Rezonansu po podniesieniu lub wygaśnięciu wybucha za 50% mocy" },
      { tier: 4, title: "Kryształowe Źródło", desc: "Kryształ zwraca 60% spalonej Many i daje +20% regeneracji Many na 3s" },
      { tier: 5, title: "Supernowa Arcymaga", desc: "+9% obr./pkt Many, wtórna implozja (55% DMG po 0.32s) i 2 Kryształy Rezonansu!" }
    ]),
    frost_totem: Object.freeze([
      { tier: 2, title: "Kryształowe Przyspieszenie", desc: "+2s czasu trwania Totemu (9s) i +20% szybsze strzały" },
      { tier: 3, title: "Trzecia Wieża", desc: "Limit aktywnych Totemów Mroźnej Straży rośnie z 2 do 3!" },
      { tier: 4, title: "Mroźna Aura", desc: "Totem stale mrozi i spowalnia wrogów w 150px oraz strzela co 0.68s" },
      { tier: 5, title: "Bastion Zimy", desc: "Wybuch Mroźnej Nowy przy przyzwaniu i zniknięciu Totemu +2 pociski!" }
    ]),
    blood_lance: Object.freeze([
      { tier: 2, title: "Rozpęd Krwi", desc: "Bonus za przebicie rośnie do +20%/cel oraz +25% szybkości lancy" },
      { tier: 3, title: "Podwójne Przebicie", desc: "Wystrzeliwuje +1 dodatkową Krwawą Lancę i nakłada 2 stosy Krwawienia" },
      { tier: 4, title: "Głód Ostrza", desc: "Limit bonusu przebicia rośnie do +150% (+27%/cel) i +4% Kradzieży Życia" },
      { tier: 5, title: "Karmazynowa Salwa", desc: "3 Krwawe Lance (+30%/cel do +150%) + Krwawa Fala przy ostatnim trafieniu!" }
    ]),
    storm_cyclone: Object.freeze([
      { tier: 2, title: "Oko Cyklonu", desc: "+25% promień wciągania Tornada i +20% szybsze tiki błyskawic" },
      { tier: 3, title: "Bliźniacza Trąba", desc: "Przyzywa 2 Tornada naraz (maks. 5 aktywnych) na 5.5s" },
      { tier: 4, title: "Podwójna Absorpcja", desc: "Tornado wchłania do 2 żywiołów naraz (+25% DMG za każdy wchłonięty!)" },
      { tier: 5, title: "Superburza Żywiołów", desc: "Przy zniknięciu wybucha Burzą 360° ze wszystkimi wchłoniętymi żywiołami!" }
    ])
  });

  // Kolejka przyszłych wieloklatkowych arkuszy VFX Nano Banana 3 (v0.7.0 — nowe Skill Gemy; reset quoty NB3: 2026-12-23)
  const FUTURE_SKILL_VFX_QUEUE = Object.freeze([
    { id: "void_vortex", futureSkill: "Osobliwość Pustki", targetPath: "img/vfx/v3/void_vortex_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, status: "queued_nb3_quota_reset" },
    { id: "solar_lance", futureSkill: "Włócznia Słońca", targetPath: "img/vfx/v3/solar_lance_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, status: "queued_nb3_quota_reset" },
    { id: "blood_whirlwind", futureSkill: "Tornado Ostrzy", targetPath: "img/vfx/v3/blood_whirlwind_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, status: "queued_nb3_quota_reset" },
    { id: "glacial_avalanche", futureSkill: "Lawina Zimy", targetPath: "img/vfx/v3/glacial_avalanche_sheet.png", cols: 6, rows: 1, frameW: 256, frameH: 256, status: "queued_nb3_quota_reset" }
  ]);

  function getMapMonsterLevel(tier, _difficultyId) {
    const t = Math.max(1, Math.round(tier || 1));
    // v0.7.1: mLvl decoupled from Difficulty! Map 1 = mLvl 1, Map 2 = 5, Map 3 = 10, Map 4 = 15, ...
    return t <= 1 ? 1 : (t - 1) * 5;
  }

  function getGemDropMLvlMul(mLvl) {
    const m = Math.max(1, Number(mLvl) || 1);
    if (m <= 25) return 0.34 + ((m - 1) / 24) * (0.42 - 0.34);
    if (m <= 50) return 0.42 + ((m - 25) / 25) * (1.00 - 0.42);
    if (m <= 75) return 1.00 + ((m - 50) / 25) * (1.18 - 1.00);
    if (m <= 100) return 1.18 + ((m - 75) / 25) * (1.35 - 1.18);
    return 1.35 + Math.min(0.65, (m - 100) * 0.008);
  }

  function getCurrencyMLvlScale(mLvl) {
    const m = Math.max(1, Number(mLvl) || 1);
    return 1 + (m - 1) * 0.032 + Math.pow(Math.max(0, m - 50), 1.12) * 0.014;
  }

  function rollGemTierForMLvl(mLvl, rng = Math.random) {
    const m = Math.max(1, Number(mLvl) || 1);
    const rand = typeof rng === "function" ? rng : Math.random;
    if (m < 60) return 1;
    if (m < 100) return 2;
    const t3Chance = 0.25 + Math.min(0.20, (m - 100) * 0.004);
    return rand() < t3Chance ? 3 : 2;
  }

  function getXpToNextLevel(level) {
    const lvl = Math.max(1, Math.min(ECONOMY_V06.MAX_PLAYER_LEVEL, Math.round(level || 1)));
    if (lvl >= ECONOMY_V06.MAX_PLAYER_LEVEL) return 0;
    return Math.round(5200 + lvl * 950 + Math.pow(lvl, 1.92) * 46);
  }

  const BOUNTY_CONTRACTS = [
    {
      id: "bounty_bleed_slayer",
      name: "Rzeźnik Krwawienia",
      badge: "STATUS KRWI",
      category: "status",
      color: "#e11d48",
      svgIcon: "bleed",
      artIcon: "img/icons/spells/blood_magic.png",
      desc: "Pokonaj 60 wrogów dotkniętych Krwawieniem podczas wypraw na mapy.",
      richDesc: `Pokonaj <span class="bkw bkw-num">60 wrogów</span> dotkniętych <span class="bkw bkw-blood">Krwawieniem</span> podczas wypraw na mapy.`,
      goalType: "kills_with_status",
      target: 60,
      filter: { statusId: "bleed" },
      reward: {
        gold: 260,
        gemCount: 0,
        itemMinRarity: null,
        empowered: false,
        label: "260 Złota"
      }
    },
    {
      id: "bounty_frost_breaker",
      name: "Łamacz Lodu",
      badge: "REAKCJA MROZU",
      category: "reaction",
      color: "#67e8f9",
      svgIcon: "ice",
      artIcon: "img/icons/spells/splash.png",
      desc: "Wywołaj 15 razy reakcję Kruszenie Mrozu na zamrożonych przeciwnikach.",
      richDesc: `Wywołaj <span class="bkw bkw-num">15 razy</span> reakcję <span class="bkw bkw-ice">Kruszenie Mrozu</span> na wyziębionych wrogach.`,
      goalType: "elemental_reactions",
      target: 15,
      filter: { reactionId: "frost_shatter" },
      reward: {
        gold: 340,
        gemCount: 0,
        itemMinRarity: "rare",
        empowered: false,
        label: "340 Złota + Rzadki Relikt"
      }
    },
    {
      id: "bounty_event_master",
      name: "Pogromca Zdarzeń",
      badge: "ZDARZENIA MAPY",
      category: "event",
      color: "#c084fc",
      svgIcon: "portal",
      artIcon: "img/icons/spells/meditation.png",
      desc: "Ukończ z sukcesem 3 zdarzenia śród-mapowe (Rytuał, Obelisk, Wyłom lub Kontrakt).",
      richDesc: `Ukończ <span class="bkw bkw-num">3 zdarzenia</span> śród-mapowe (<span class="bkw bkw-arcane">Rytuał, Obelisk, Wyłom</span>).`,
      goalType: "events_completed",
      target: 3,
      filter: null,
      reward: {
        gold: 420,
        gemCount: 0,
        itemMinRarity: "rare",
        empowered: true,
        label: "420 Złota + ✦ Nasycony Relikt"
      }
    },
    {
      id: "bounty_boss_hunter",
      name: "Głowa Władcy Podziemi",
      badge: "POLOWANIE NA BOSSA",
      category: "boss",
      color: "#f43f5e",
      svgIcon: "skull",
      artIcon: "img/icons/ui/attack_sword.png",
      desc: "Zgładź 2 Bossów na końcu dowolnych map podziemi.",
      richDesc: `Zgładź <span class="bkw bkw-num">2 Bossów</span> strzegących finału dowolnych <span class="bkw bkw-boss">Map Podziemi</span>.`,
      goalType: "boss_kills",
      target: 2,
      filter: null,
      reward: {
        gold: 460,
        gemCount: 1,
        itemMinRarity: "rare",
        empowered: true,
        label: "460 Złota + Klejnot + ✦ Nasycony Relikt"
      }
    },
    {
      id: "bounty_flawless_modded",
      name: "Bez Skazy na Przeklętej Ziemi",
      badge: "MISTRZOSTWO",
      category: "mastery",
      color: "#facc15",
      svgIcon: "trophy",
      artIcon: "img/icons/v2/helmets/helmet_1.png",
      desc: "Ukończ 1 mapę z co najmniej 3 modyfikatorami bez utraty ani jednego Portalu.",
      richDesc: `Ukończ <span class="bkw bkw-num">1 mapę</span> z min. <span class="bkw bkw-gold">3 modyfikatorami</span> bez utraty <span class="bkw bkw-ice">ani jednego Portalu</span>.`,
      goalType: "map_clear_modded_flawless",
      target: 1,
      filter: { minMods: 3, maxPortalsLost: 0 },
      reward: {
        gold: 620,
        gemCount: 1,
        itemMinRarity: "epic",
        empowered: true,
        label: "620 Złota + Klejnot + ✦ Nasycony Epik"
      }
    },
    {
      id: "bounty_gold_collector",
      name: "Sakwa Tadka z Firmy",
      badge: "BOGACTWO",
      category: "wealth",
      color: "#f59e0b",
      svgIcon: "bag_coin",
      artIcon: "img/icons/ui/coins.png",
      desc: "Zbierz łącznie 1 200 sztuk złota z pokonanych potworów i skrzyń na mapach.",
      richDesc: `Zbierz <span class="bkw bkw-gold">1 200 Złota</span> z pokonanych potworów i skrzyń na mapach.`,
      goalType: "gold_collected",
      target: 1200,
      filter: null,
      reward: {
        gold: 420,
        gemCount: 0,
        itemMinRarity: "rare",
        empowered: false,
        label: "420 Złota + Rzadki Relikt"
      }
    },
    {
      id: "bounty_shock_burn",
      name: "Alchemia Żywiołów",
      badge: "REAKCJE",
      category: "reaction",
      color: "#fb923c",
      svgIcon: "fire",
      artIcon: "img/icons/spells/fireball.png",
      desc: "Wywołaj łącznie 20 dowolnych Reakcji Żywiołów lub Statusów w walce.",
      richDesc: `Wywołaj <span class="bkw bkw-num">20 dowolnych</span> <span class="bkw bkw-fire">Reakcji Żywiołów</span> w trakcie walki.`,
      goalType: "elemental_reactions",
      target: 20,
      filter: { reactionId: "any" },
      reward: {
        gold: 450,
        gemCount: 0,
        itemMinRarity: "rare",
        empowered: true,
        label: "450 Złota + ✦ Nasycony Relikt"
      }
    },
    {
      id: "bounty_elite_cull",
      name: "Polowanie na Czempionów",
      badge: "ELITY",
      category: "combat",
      color: "#fbbf24",
      svgIcon: "crown",
      artIcon: "img/icons/v2/swords/sword_1.png",
      desc: "Pokonaj 12 elitarnych Czempionów strzegących podziemi.",
      richDesc: `Pokonaj <span class="bkw bkw-num">12 elitarnych</span> <span class="bkw bkw-gold">Czempionów</span> strzegących podziemi.`,
      goalType: "elite_kills",
      target: 12,
      filter: null,
      reward: {
        gold: 380,
        gemCount: 0,
        itemMinRarity: "rare",
        empowered: true,
        label: "380 Złota + ✦ Nasycony Relikt"
      }
    },
    {
      id: "bounty_goblin_catch",
      name: "Złap Skarbnika za Ogonek",
      badge: "SKARBNIK",
      category: "event",
      color: "#facc15",
      svgIcon: "gold",
      artIcon: "img/props/treasure_goblin.png",
      desc: "Dopadnij i pokonaj 1 Złotego Skarbnika zanim ucieknie przez portal.",
      richDesc: `Dopadnij <span class="bkw bkw-gold">Złotego Skarbnika</span> zanim zdąży uciec przez <span class="bkw bkw-arcane">Portal</span>.`,
      goalType: "event_specific_completed",
      target: 1,
      filter: { eventId: "treasure_goblin" },
      reward: {
        gold: 520,
        gemCount: 0,
        itemMinRarity: "rare",
        empowered: true,
        label: "520 Złota + ✦ Nasycony Relikt"
      }
    },
    {
      id: "bounty_horde_cleaner",
      name: "Wielkie Sprzątanie Krypty",
      badge: "RZEŹ HORDY",
      category: "combat",
      color: "#a3e635",
      svgIcon: "horde",
      artIcon: "img/icons/weapons/daggers/rare.png",
      desc: "Zgładź 500 potworów w dowolnych biomach, żeby odetchnąć od hordy.",
      richDesc: `Zgładź <span class="bkw bkw-num">500 potworów</span> w dowolnych <span class="bkw bkw-poison">Biomach Podziemi</span>.`,
      goalType: "total_kills",
      target: 500,
      filter: null,
      reward: {
        gold: 350,
        gemCount: 1,
        itemMinRarity: null,
        empowered: false,
        label: "350 Złota + 1 Klejnot"
      }
    },
    {
      id: "bounty_perfect_parry",
      name: "Żelazny Refleks",
      badge: "TAKTYKA PARADY",
      category: "tactical",
      color: "#facc15",
      svgIcon: "shield",
      artIcon: "img/icons/v2/shields/shield_1.png",
      desc: "Wykonaj 4 Idealne Parady [SPACJA] tuż przed uderzeniem przeciwnika.",
      richDesc: `Wykonaj <span class="bkw bkw-num">4 Idealne Parady</span> <span class="bkw bkw-gold">[SPACJA]</span> tuż przed ciosem wroga.`,
      goalType: "perfect_parries",
      target: 4,
      filter: null,
      reward: {
        gold: 400,
        gemCount: 0,
        itemMinRarity: "rare",
        empowered: true,
        label: "400 Złota + ✦ Nasycony Relikt"
      }
    },
    {
      id: "bounty_barrel_sapper",
      name: "Saper Podziemi",
      badge: "WYBUCHY BECZEK",
      category: "tactical",
      color: "#fb923c",
      svgIcon: "fire",
      artIcon: "img/props/explosive_barrel.png",
      desc: "Zdetonuj 6 Wybuchowych Beczek na arenie, siejąc zamęt w szeregach hordy.",
      richDesc: `Zdetonuj <span class="bkw bkw-num">6 Wybuchowych Beczek</span> pośród szeregów <span class="bkw bkw-fire">Hordy</span>.`,
      goalType: "barrel_detonations",
      target: 6,
      filter: null,
      reward: {
        gold: 340,
        gemCount: 0,
        itemMinRarity: "rare",
        empowered: false,
        label: "340 Złota + Rzadki Relikt"
      }
    },
    {
      id: "bounty_cage_breaker",
      name: "Kraty Nie Dla Mnie",
      badge: "KLATKI JARVANA",
      category: "tactical",
      color: "#38bdf8",
      svgIcon: "sunder",
      artIcon: "img/icons/v2/warhammers/hammer_1.png",
      desc: "Rozbij 2 Klatki Jarvana stawiane przez Architektów Klatek.",
      richDesc: `Rozbij <span class="bkw bkw-num">2 Klatki Jarvana</span> wzniesione przez <span class="bkw bkw-ice">Architektów</span>.`,
      goalType: "cages_broken",
      target: 2,
      filter: null,
      reward: {
        gold: 390,
        gemCount: 1,
        itemMinRarity: null,
        empowered: false,
        label: "390 Złota + 1 Klejnot"
      }
    },
    {
      id: "bounty_predator_hunter",
      name: "Pogromca Drapieżców i Dowódców",
      badge: "POLOWANIE APEX",
      category: "boss",
      color: "#f43f5e",
      svgIcon: "skull",
      artIcon: "img/icons/v2/daggers/dagger_3.png",
      desc: "Zgładź 6 Drapieżców Apex lub Dowódców wspierających hordę na mapach.",
      richDesc: `Zgładź <span class="bkw bkw-num">6 Drapieżców Apex</span> lub <span class="bkw bkw-boss">Dowódców Hordy</span> na mapach.`,
      goalType: "predator_kills",
      target: 6,
      filter: null,
      reward: {
        gold: 480,
        gemCount: 1,
        itemMinRarity: "epic",
        empowered: false,
        label: "480 Złota + Klejnot + Epicki Relikt"
      }
    },
    {
      id: "bounty_crit_reaper",
      name: "Żniwiarz Krytyków",
      badge: "KRYTYKI",
      category: "combat",
      color: "#fde047",
      svgIcon: "sparkle",
      artIcon: "img/icons/v2/bows/bow_2.png",
      desc: "Dobij 75 potworów soczystym Trafieniem Krytycznym.",
      richDesc: `Dobij <span class="bkw bkw-num">75 potworów</span> potężnym <span class="bkw bkw-gold">Trafieniem Krytycznym</span>.`,
      goalType: "crit_kills",
      target: 75,
      filter: null,
      reward: {
        gold: 370,
        gemCount: 0,
        itemMinRarity: "rare",
        empowered: true,
        label: "370 Złota + ✦ Nasycony Relikt"
      }
    },
    {
      id: "bounty_burn_inferno",
      name: "Krematorium Ignisa",
      badge: "STATUS OGNIA",
      category: "status",
      color: "#f97316",
      svgIcon: "fire",
      artIcon: "img/icons/spells/fireball.png",
      desc: "Pokonaj 60 wrogów trawionych przez Podpalenie podczas wypraw.",
      richDesc: `Pokonaj <span class="bkw bkw-num">60 wrogów</span> płonących od <span class="bkw bkw-fire">Podpalenia</span>.`,
      goalType: "kills_with_status",
      target: 60,
      filter: { statusId: "burn" },
      reward: {
        gold: 320,
        gemCount: 0,
        itemMinRarity: "rare",
        empowered: false,
        label: "320 Złota + Rzadki Relikt"
      }
    },
    {
      id: "bounty_poison_plague",
      name: "Kocioł Obszczymura",
      badge: "STATUS JADU",
      category: "status",
      color: "#4ade80",
      svgIcon: "poison",
      artIcon: "img/icons/v2/focuses/focus_3.png",
      desc: "Pokonaj 60 przeciwników pod wpływem śmiertelnej Trucizny.",
      richDesc: `Pokonaj <span class="bkw bkw-num">60 wrogów</span> zatrutych <span class="bkw bkw-poison">Trucizną</span>.`,
      goalType: "kills_with_status",
      target: 60,
      filter: { statusId: "poison" },
      reward: {
        gold: 320,
        gemCount: 0,
        itemMinRarity: "rare",
        empowered: false,
        label: "320 Złota + Rzadki Relikt"
      }
    },
    {
      id: "bounty_breach_survivor",
      name: "Strażnik Fioletowego Wyłomu",
      badge: "WYŁOM",
      category: "mastery",
      color: "#c084fc",
      svgIcon: "portal",
      artIcon: "img/icons/ui/spark_chaos.png",
      desc: "Przeżyj i domknij 2 Fioletowe Wyłomy na dowolnych mapach podziemi.",
      richDesc: `Przeżyj i ukończ <span class="bkw bkw-num">2 Fioletowe Wyłomy</span> na mapach <span class="bkw bkw-arcane">Podziemi</span>.`,
      goalType: "breach_completed",
      target: 2,
      filter: null,
      reward: {
        gold: 540,
        gemCount: 1,
        itemMinRarity: "epic",
        empowered: true,
        label: "540 Złota + Klejnot + ✦ Nasycony Epik"
      }
    }
  ];

  // ===========================================================================
  // 14. STANOWISKA KRYJÓWKI 2.5D (1280×720) I KWESTIE KOWALA IGNISA (v0.6.0)
  // ===========================================================================
  const HIDEOUT_STATIONS = [
    {
      id: "map_device",
      name: "Urządzenie do Map",
      shortLabel: "Mapy [M]",
      role: "portal_hub",
      action: "open_map_device",
      x: 640,
      y: 295,
      interactRadius: 92,
      color: "#38bdf8",
      svgIcon: "portal",
      hotkey: "M",
      lockedUntilVersion: null,
      animStyle: "portal_rings",
      desc: "Wybierz biom, poziom trudności oraz losuj modyfikatory mapy, by otworzyć portal w głąb podziemi."
    },
    {
      id: "vendor",
      name: "Wędrowny Kupiec",
      shortLabel: "Kupiec [V]",
      role: "merchant",
      action: "open_vendor",
      x: 255,
      y: 345,
      interactRadius: 82,
      color: "#facc15",
      svgIcon: "trade",
      hotkey: "V",
      lockedUntilVersion: null,
      animStyle: "merchant_lantern",
      desc: "Przejrzyj zmieniającą się ofertę rzadkiego sprzętu, broni i Klejnotów za zdobyte złoto."
    },
    {
      id: "ignis_forge",
      name: "Kuźnia Kowala Ignisa",
      shortLabel: "Kuźnia Ignisa [F]",
      role: "forge",
      action: "open_ignis",
      x: 1025,
      y: 345,
      interactRadius: 88,
      color: "#fb923c",
      svgIcon: "anvil",
      hotkey: "F",
      lockedUntilVersion: null,
      animStyle: "forge_embers",
      desc: "Piec Ignisa płonie pełnym ogniem! Hartuj i przekuwaj ekwipunek za Żar Ignisa oraz szlifuj i przebudzaj Klejnoty za Esencję Runiczną."
    },
    {
      id: "stash",
      name: "Skrzynia Ekwipunku",
      shortLabel: "Ekwipunek [E]",
      role: "inventory",
      action: "open_gear",
      x: 215,
      y: 535,
      interactRadius: 78,
      color: "#f59e0b",
      svgIcon: "chest",
      hotkey: "E",
      lockedUntilVersion: null,
      animStyle: "glow_chest",
      desc: "Zarządzaj 8 slotami uzbrojenia, porównuj łupy z wypraw i osadzaj Klejnoty w łańcuchach zaklęć."
    },
    {
      id: "contract_board",
      name: "Tablica Kontraktów",
      shortLabel: "Zlecenia [B]",
      role: "bounties",
      action: "open_contracts",
      x: 430,
      y: 595,
      interactRadius: 78,
      color: "#a3e635",
      svgIcon: "map",
      hotkey: "B",
      lockedUntilVersion: null,
      animStyle: "flutter_scrolls",
      desc: "Odbieraj codzienne zlecenia łowieckie za złoto, Klejnoty i gwarantowane Rzadkie oraz Epickie przedmioty."
    },
    {
      id: "weapon_rack",
      name: "Stojak z Broniami",
      shortLabel: "Klasa Broni [W]",
      role: "armory",
      action: "open_weapon_select",
      x: 850,
      y: 595,
      interactRadius: 78,
      color: "#c084fc",
      svgIcon: "sword",
      hotkey: "W",
      lockedUntilVersion: null,
      animStyle: "gleam_weapons",
      desc: "Zmień styl walki między Mieczem, Łukiem, Sztyletami, Młotem Dwuręcznym i Kosturem wraz z ich pasywkami."
    },
    {
      id: "training_dummy",
      name: "Kukła Treningowa",
      shortLabel: "Trening DPS",
      role: "combat_dummy",
      action: "attack_dummy",
      x: 1065,
      y: 535,
      interactRadius: 84,
      color: "#f43f5e",
      svgIcon: "target",
      hotkey: null,
      lockedUntilVersion: null,
      animStyle: "wobble_dummy",
      desc: "Przetestuj na żywo swoją broń, łańcuchy zaklęć oraz Reakcje Żywiołów i sprawdź obrażenia na sekundę przed wyprawą."
    }
  ];

  const IGNIS_TEASER_LINES = [
    "Spokojnie, wędrowcze! Piec dopiero łapie tysiąc stopni — w v0.6.0 wykujemy Ci taki młot, że sam Misiek z Nadarzyna zzielenieje.",
    "Kowadło jeszcze stygnie po ostatnim zamówieniu Tadka z Firmy. Wróć w v0.6.0, a przekujemy Twoje unikaty w czystą furię!",
    "Nie pchaj palców do paleniska! Żar się rozkręca na v0.6.0 — wtedy odpalimy prawdziwe kucie i przerzucanie mocy.",
    "Znalazłeś już Kastet THC? Jak nie, leć na mapy! Do v0.6.0 muszę jeszcze podkuć ten przeklęty miech i wygonić chochliki z komina.",
    "Kowal Ignis nie klepie byle szrotu na zimno. Daj piecowi dojrzeć do v0.6.0 — szykuję kucie godne samego Jarka Lichwały!"
  ];

  // ===========================================================================
  // FUNKCJE POMOCNICZE (czyste, deterministyczne API dla silnika i UI)
  // ===========================================================================
  function getWeaponClass(id) {
    return Object.prototype.hasOwnProperty.call(WEAPON_CLASSES, id)
      ? WEAPON_CLASSES[id]
      : null;
  }

  function resolveWeaponClass(id) {
    return getWeaponClass(id) || WEAPON_CLASSES.sword;
  }

  function getStatusEffect(id) {
    return Object.prototype.hasOwnProperty.call(STATUS_EFFECTS, id)
      ? STATUS_EFFECTS[id]
      : null;
  }

  function getWeaponTrait(id) {
    return WEAPON_TRAITS.find((t) => t.id === id) || null;
  }

  function getExpansionEnemy(id) {
    return Object.prototype.hasOwnProperty.call(EXPANSION_ENEMIES, id)
      ? EXPANSION_ENEMIES[id]
      : null;
  }

  function getBossUniqueByBossId(bossId, rng = null) {
    const matches = BOSS_UNIQUES.filter((u) => u.bossId === bossId);
    if (!matches.length) return null;
    if (matches.length === 1 || typeof rng !== "function") return matches[0];
    return matches[Math.floor(rng() * matches.length) % matches.length];
  }

  function getAllUniques() {
    return [...BOSS_UNIQUES, ...WORLD_UNIQUES];
  }

  function getUniqueById(id) {
    if (!id) return null;
    return BOSS_UNIQUES.find((u) => u.id === id) || WORLD_UNIQUES.find((u) => u.id === id) || null;
  }

  function getGearSlot(slotId) {
    if (Object.prototype.hasOwnProperty.call(GEAR_SLOTS, slotId)) {
      return GEAR_SLOTS[slotId];
    }
    if (slotId === "shield") {
      return GEAR_SLOTS.offhand;
    }
    return null;
  }

  function getExtraGearDef(slotId) {
    const resolved = slotId === "shield" ? "offhand" : slotId;
    return Object.prototype.hasOwnProperty.call(EXTRA_GEAR_CATALOG, resolved)
      ? EXTRA_GEAR_CATALOG[resolved]
      : null;
  }

  function normalizeIconRarity(rarityKey) {
    if (rarityKey === "unique") return "legendary";
    if (rarityKey === "common" || rarityKey === "rare" || rarityKey === "epic" || rarityKey === "legendary") {
      return rarityKey;
    }
    return "common";
  }

  /**
   * Dobiera spójną ikonę z kolekcji 92 ikon Dark Fantasy img/icons/v2/...
   * Wspiera zarówno sloty ekwipunku ("weapon", "offhand"/"shield", "armor", "helmet",
   * "boots", "amulet", "ring", "ring2"), jak i bezpośrednie kategorie ("bow", "quiver", "focus"...).
   */
  function getGearIcon(slot, rarityKey, opts = {}, rng = Math.random) {
    const safeOpts = opts && typeof opts === "object" ? opts : {};
    const randomFn = typeof rng === "function" ? rng : Math.random;
    let poolKey = slot;

    if (slot === "weapon") {
      const wcId = safeOpts.weaponClass || safeOpts.weaponClassId || (safeOpts.isStaff ? "staff" : "sword");
      poolKey = Object.prototype.hasOwnProperty.call(GEAR_ICON_POOLS, wcId) ? wcId : "sword";
    } else if (slot === "offhand" || slot === "shield") {
      const sub = safeOpts.offhandSubtype || safeOpts.subtype || "shield";
      poolKey = Object.prototype.hasOwnProperty.call(GEAR_ICON_POOLS, sub) ? sub : "shield";
    } else if (slot === "ring2") {
      poolKey = "ring";
    } else if (!Object.prototype.hasOwnProperty.call(GEAR_ICON_POOLS, poolKey)) {
      poolKey = "ring";
    }

    const rarity = normalizeIconRarity(rarityKey);
    const pool = (GEAR_ICON_POOLS[poolKey] && GEAR_ICON_POOLS[poolKey][rarity]) || GEAR_ICON_POOLS.sword.common;
    const raw = Number(randomFn());
    const clamped = Number.isFinite(raw) ? Math.min(0.999999999, Math.max(0, raw)) : 0;
    const idx = Math.floor(clamped * pool.length);
    return pool[idx];
  }

  /**
   * Sprawdza, czy podtyp przedmiotu Drugiej Ręki ("shield" | "quiver" | "focus")
   * jest kompatybilny z wybraną klasą broni.
   */
  function isOffhandCompatible(weaponClass, offhandSubtype) {
    if (!Object.prototype.hasOwnProperty.call(OFFHAND_RULES, weaponClass)) {
      return false;
    }
    const rule = OFFHAND_RULES[weaponClass];
    if (rule.twoHanded || !offhandSubtype) {
      return false;
    }
    return rule.allowed.includes(offhandSubtype);
  }

  /**
   * Zwraca czytelną polską etykietę zasady Drugiej Ręki dla danej klasy broni.
   */
  function getOffhandRuleLabel(weaponClass) {
    const rule = Object.prototype.hasOwnProperty.call(OFFHAND_RULES, weaponClass)
      ? OFFHAND_RULES[weaponClass]
      : OFFHAND_RULES.sword;
    return rule.label;
  }

  function getExtraGearIconPool(slotId, rarityKey, subtype) {
    const def = getExtraGearDef(slotId);
    if (!def) return [];
    const target = (subtype && def.subtypes && def.subtypes[subtype]) ? def.subtypes[subtype] : def;
    const normalized = normalizeIconRarity(rarityKey);
    const key = target.iconPools && target.iconPools[normalized] ? normalized : "common";
    return (target.iconPools && target.iconPools[key]) ? target.iconPools[key].slice() : [];
  }

  function getExtraGearNamePool(slotId, rarityKey, subtype) {
    const def = getExtraGearDef(slotId);
    if (!def) return [];
    const target = (subtype && def.subtypes && def.subtypes[subtype]) ? def.subtypes[subtype] : def;
    const normalized = normalizeIconRarity(rarityKey);
    const key = target.namePools && target.namePools[normalized] ? normalized : "common";
    return (target.namePools && target.namePools[key]) ? target.namePools[key].slice() : [];
  }

  function getWeaponIconPool(weaponClassId, rarityKey) {
    const wc = resolveWeaponClass(weaponClassId);
    const normalized = normalizeIconRarity(rarityKey);
    const key = wc.iconPools[normalized] ? normalized : "common";
    return wc.iconPools[key].slice();
  }

  function getWeaponNamePool(weaponClassId, rarityKey) {
    const wc = resolveWeaponClass(weaponClassId);
    const normalized = normalizeIconRarity(rarityKey);
    const key = wc.namePools[normalized] ? normalized : "common";
    return wc.namePools[key].slice();
  }

  function getTraitsForItem(slot, weaponClassId, rarityKey) {
    const rarIdx = RARITY_ORDER.indexOf(rarityKey);
    const effectiveRarIdx = rarIdx === -1 ? 0 : rarIdx;
    const normalizedSlot = slot === "ring2" ? "ring" : (slot === "shield" ? "offhand" : slot);
    return WEAPON_TRAITS.filter((trait) => {
      if (!trait.slots.includes(slot) && !trait.slots.includes(normalizedSlot)) return false;
      const minIdx = RARITY_ORDER.indexOf(trait.minRarity);
      if (effectiveRarIdx < minIdx) return false;
      if (slot === "weapon" && weaponClassId) {
        if (!trait.weaponClasses.includes("all") && !trait.weaponClasses.includes(weaponClassId)) {
          return false;
        }
      }
      return true;
    });
  }

  function getExpansionEnemiesForBiome(biomeId) {
    return Object.values(EXPANSION_ENEMIES).filter(
      (enemy) => Array.isArray(enemy.biomes) && enemy.biomes.includes(biomeId)
    );
  }

  function getBiomeTacticalRoster(biomeId) {
    const keys = TACTICAL_ROSTER_BY_BIOME[biomeId] || TACTICAL_ROSTER_BY_BIOME.throne_of_bones;
    return keys.map((k) => EXPANSION_ENEMIES[k]).filter(Boolean);
  }

  /**
   * Zwraca pełną, zdeduplikowaną listę względnych ścieżek do assetów (ikony v2, sprite'y, VFX, pociski),
   * gotową do wstępnego ładowania w przeglądarce oraz automatycznej walidacji w testach.
   */
  function listAssetPaths() {
    const set = new Set();

    for (const category of Object.values(GEAR_ICON_POOLS)) {
      for (const pool of Object.values(category)) {
        for (const p of pool) set.add(p);
      }
    }

    for (const p of Object.values(VFX_SHEETS)) {
      if (p) set.add(p);
    }

    for (const p of Object.values(HERO_DIR_SHEETS)) {
      if (p) set.add(p);
    }

    for (const wc of Object.values(WEAPON_CLASSES)) {
      for (const pool of Object.values(wc.iconPools)) {
        for (const p of pool) set.add(p);
      }
      if (wc.attackParams && wc.attackParams.projectileSprite) {
        set.add(wc.attackParams.projectileSprite);
      }
    }

    for (const gear of Object.values(EXTRA_GEAR_CATALOG)) {
      if (gear.iconPools) {
        for (const pool of Object.values(gear.iconPools)) {
          for (const p of pool) set.add(p);
        }
      }
      if (gear.subtypes) {
        for (const sub of Object.values(gear.subtypes)) {
          if (sub.iconPools) {
            for (const pool of Object.values(sub.iconPools)) {
              for (const p of pool) set.add(p);
            }
          }
        }
      }
    }

    for (const enemy of Object.values(EXPANSION_ENEMIES)) {
      const sp = enemy.sprites || {};
      for (const key of ["sheet", "idle", "walk", "attack", "special", "hurt", "death", "portrait"]) {
        if (sp[key]) set.add(sp[key]);
      }
      if (enemy.behavior && enemy.behavior.projectileSprite) {
        set.add(enemy.behavior.projectileSprite);
      }
    }

    for (const uniq of BOSS_UNIQUES) {
      if (uniq.icon) set.add(uniq.icon);
    }

    for (const uniq of WORLD_UNIQUES) {
      if (uniq.icon) set.add(uniq.icon);
    }

    for (const group of Object.values(V055_ASSETS)) {
      for (const entry of Object.values(group)) {
        if (entry && entry.src) set.add(entry.src);
      }
    }

    for (const group of Object.values(V070_ASSETS)) {
      for (const entry of Object.values(group)) {
        if (!entry) continue;
        if (!entry.needsNanoBanana && entry.targetSrc) set.add(entry.targetSrc);
        if (entry.fallbackSrc) set.add(entry.fallbackSrc);
        if (entry.slotFallbacks && typeof entry.slotFallbacks === "object") {
          for (const sp of Object.values(entry.slotFallbacks)) {
            if (sp) set.add(sp);
          }
        }
      }
    }

    return Array.from(set);
  }

  function getMapMod(id) {
    return MAP_MODS_V2.find((m) => m.id === id) || null;
  }

  function getMapModsByCategory(cat) {
    if (!cat) return [];
    return MAP_MODS_V2.filter((m) => m.category === cat);
  }

  function getMapEvent(id) {
    return Object.prototype.hasOwnProperty.call(MAP_EVENTS, id)
      ? MAP_EVENTS[id]
      : null;
  }

  function getElementalReaction(id) {
    return Object.prototype.hasOwnProperty.call(ELEMENTAL_REACTIONS, id)
      ? ELEMENTAL_REACTIONS[id]
      : null;
  }

  function getBreakthroughCardsForWeapon(weaponClass, includePacts = true) {
    return BREAKTHROUGH_CARDS.filter((card) => {
      if (card.weaponClass === weaponClass) return true;
      if (includePacts && card.weaponClass === null && card.rarity === "pact") return true;
      return false;
    });
  }

  function getHideoutStation(id) {
    return HIDEOUT_STATIONS.find((s) => s.id === id) || null;
  }

  // ===========================================================================
  // 14. v0.7.0 SZABLONY TWARDYCH PRZESZKÓD ARENY 3420×1860 (4 UKŁADY NA BIOM)
  //     ARENA_BOX: X 90..3330, Y 380..1760 | Hero Start: (1710, 1070)
  //     Gwarantowany prześwit: >= 260px między przeszkodami, >= 220px od krawędzi,
  //     >= 200px wokół pozycji startowej bohatera!
  // ===========================================================================
  // ===========================================================================
  // 14. KUŹNIA IGNISA v0.8.0 — 2 WALUTY RZEMIEŚLNICZE I PROGRESYWNE RECEPTURY
  //     (Odblokowywane wraz z postępem Map Atlasu; twarde limity anty-OP!)
  // ===========================================================================
  const FORGE_CURRENCIES = {
    ignis_ember: {
      id: "ignis_ember",
      field: "ignisEmbers",
      name: "Żar Ignisa",
      shortName: "Żar",
      color: "#fb923c",
      icon: (!V070_ASSETS.ui.ignis_ember.needsNanoBanana && V070_ASSETS.ui.ignis_ember.targetSrc) ? V070_ASSETS.ui.ignis_ember.targetSrc : V070_ASSETS.ui.ignis_ember.fallbackSrc,
      svgIcon: "fire",
      desc: "Płomienny okruch wykuty w piecach podziemi. Służy w Kuźni Ignisa do hartowania, przekuwania i nasycania Ekwipunku."
    },
    rune_essence: {
      id: "rune_essence",
      field: "runeEssence",
      name: "Esencja Runiczna",
      shortName: "Esencja",
      color: "#38bdf8",
      icon: (!V070_ASSETS.ui.rune_essence.needsNanoBanana && V070_ASSETS.ui.rune_essence.targetSrc) ? V070_ASSETS.ui.rune_essence.targetSrc : V070_ASSETS.ui.rune_essence.fallbackSrc,
      svgIcon: "rune",
      desc: "Skondensowana energia runiczna ze skruszonych klejnotów i Wyłomów. Służy do szlifowania, transmutacji i wzmacniania Klejnotów."
    }
  };

  const IGNIS_FORGE_RECIPES = {
    equipment: [
      {
        id: "temper_item",
        name: "Hartowanie Stali (+1 Kuźnia)",
        unlockTier: 1,
        currency: "ignis_ember",
        emberCosts: [6, 12, 22, 36, 55],
        goldMul: 0.16,
        statPctPerTier: 7,
        desc: "Podnosi poziom Kuźni przedmiotu (+7% głównych statystyk za poziom; limit +3 zwykłe, +5 Poświata/Unikat)."
      },
      {
        id: "reforge_affixes",
        name: "Przekucie Afiksów",
        unlockTier: 3,
        currency: "ignis_ember",
        emberCost: 10,
        goldMul: 0.22,
        desc: "Przelosowuje wartości i statystyki poboczne przedmiotu w ramach jego poziomu, zachowując Poziom Kuźni i Poświatę."
      },
      {
        id: "upgrade_rarity",
        name: "Awans Rzadkości (→ Epicki)",
        unlockTier: 5,
        currency: "ignis_ember",
        emberCostsByRarity: { common: 18, rare: 42 },
        goldMul: 0.45,
        desc: "Podnosi Zwykły przedmiot do Rzadkiego lub Rzadki do Epickiego. Legendarki i Unikaty pozostają wyłącznie rzadkim łupem."
      },
      {
        id: "empower_item",
        name: "Nasycenie Poświatą",
        unlockTier: 8,
        currency: "ignis_ember",
        emberCost: 140,
        essenceCost: 40,
        goldMul: 2.8,
        desc: "Bardzo kosztowny rytuał: zamienia Rzadki lub Epicki przedmiot w ✦ Przedmiot z Poświatą (losuje Moc i podnosi limit Hartowania do +5)."
      },
      {
        id: "reroll_power",
        name: "Przekucie Mocy Reliktu",
        unlockTier: 12,
        currency: "ignis_ember",
        emberCosts: [65, 120],
        essenceCosts: [25, 45],
        goldMuls: [1.6, 2.6],
        maxRerollsPerItem: 2,
        desc: "Przelosowuje Moc Przedmiotu z Poświatą lub Cechę na inną pasującą do slotu (maks. 2 razy na ten sam przedmiot — potem Zahartowany na Stałe!)."
      },
      {
        id: "salvage_item",
        name: "Piec Przetopowy (Odzysk)",
        unlockTier: 1,
        currency: "ignis_ember",
        yields: { common: 2, rare: 4, epic: 7, empowered: 14, legendary: 14, unique: 18 },
        desc: "Przetapia wybrany niezałożony przedmiot z plecaka na czysty Żar Ignisa."
      }
    ],
    gems: [
      {
        id: "gem_quality",
        name: "Szlif Jakości (+5% → +20%)",
        unlockTier: 1,
        currency: "rune_essence",
        essenceCosts: [5, 10, 18, 30],
        goldMul: 0.14,
        maxQuality: 20,
        skillDmgPctPerStep: 3,
        supportEffectPctPerStep: 2.5,
        desc: "Szlifuje Klejnot w 4 krokach do +20% Jakości (Zaklęcie: do +12% obrażeń; Wsparcie: do +10% siły efektu)."
      },
      {
        id: "gem_transmute",
        name: "Transmutacja Klejnotu",
        unlockTier: 3,
        currency: "rune_essence",
        essenceCostPerTier: 12,
        goldMul: 0.25,
        desc: "Zamienia niechciany Klejnot na inny losowy tego samego typu, zachowując jego Tier (T1–T5) i Jakość."
      },
      {
        id: "gem_resonance",
        name: "Rezonans Tieru (T1 → T4)",
        unlockTier: 6,
        currency: "rune_essence",
        essenceCostsByTier: { 1: 24, 2: 52, 3: 95 },
        maxTargetTier: 4,
        goldMul: 0.55,
        desc: "Podnosi Tier Klejnotu o +1 (maks. do T4) bez czekania na duplikat z dropu."
      },
      {
        id: "gem_craft_targeted",
        name: "Wykucie Klejnotu (Kategoria)",
        unlockTier: 10,
        currency: "rune_essence",
        essenceCostSupport: 40,
        essenceCostSkill: 65,
        goldMul: 0.65,
        desc: "Wykuwa nowy Klejnot T1 z wybranej przez Ciebie kategorii (żywioł Zaklęcia lub typ Wsparcia)."
      },
      {
        id: "gem_crown",
        name: "Korona Run (T5 / Przebudzenie)",
        unlockTier: 14,
        currency: "rune_essence",
        t5EssenceCost: 160,
        t5EmberCost: 40,
        awakenEssenceCost: 120,
        awakenQuality: 25,
        goldMul: 1.8,
        desc: "Kucie finałowego T4 → T5 bez duplikatu ORAZ Przebudzenie Klejnotu do +25% Jakości (maks. 1 Przebudzony na łańcuch)."
      },
      {
        id: "gem_crush",
        name: "Moździerz Runiczny (Rozkruszenie)",
        unlockTier: 1,
        currency: "rune_essence",
        yieldPerTier: 5,
        desc: "Rozkrusza wolny Klejnot ze skrytki na Esencję Runiczną (5 × Tier + bonus za Jakość)."
      }
    ]
  };

  // ===========================================================================
  // 15. SZABLONY TWARDYCH PRZESZKÓD ARENY v0.8.0 (5 układów × 10–12 przeszkód / biom!)
  //     ARENA_BOX: X 90..3330, Y 380..1760 | Hero Start: (1710, 1070)
  //     Gwarantowany prześwit: >= 260px między przeszkodami, >= 220px od krawędzi,
  //     >= 200px wokół pozycji startowej bohatera!
  // ===========================================================================
  function _makeBiomeTemplates(prefix, labels, sprites) {
    const [spMain, spAlt, spAccent] = sprites;
    const [n1, n2, n3, n4, n5] = labels;
    return [
      {
        id: `${prefix}_fortress_columns`,
        name: n1,
        obstacles: [
          { x: 520, y: 690, radius: 52, name: n1, sprite: spMain },
          { x: 1120, y: 690, radius: 54, name: n1, sprite: spMain },
          { x: 1710, y: 690, radius: 54, name: n2, sprite: spAlt },
          { x: 2300, y: 690, radius: 54, name: n1, sprite: spMain },
          { x: 2900, y: 690, radius: 52, name: n1, sprite: spMain },
          { x: 520, y: 1450, radius: 52, name: n1, sprite: spMain },
          { x: 1120, y: 1450, radius: 54, name: n1, sprite: spMain },
          { x: 1710, y: 1450, radius: 54, name: n2, sprite: spAlt },
          { x: 2300, y: 1450, radius: 54, name: n1, sprite: spMain },
          { x: 2900, y: 1450, radius: 52, name: n1, sprite: spMain },
          { x: 820, y: 1070, radius: 50, name: n3, sprite: spAccent },
          { x: 2600, y: 1070, radius: 50, name: n3, sprite: spAccent }
        ]
      },
      {
        id: `${prefix}_sanctum_cross`,
        name: n2,
        obstacles: [
          { x: 1710, y: 690, radius: 54, name: n2, sprite: spAlt },
          { x: 1710, y: 1450, radius: 54, name: n2, sprite: spAlt },
          { x: 1160, y: 1070, radius: 52, name: n1, sprite: spMain },
          { x: 2260, y: 1070, radius: 52, name: n1, sprite: spMain },
          { x: 820, y: 700, radius: 50, name: n1, sprite: spMain },
          { x: 820, y: 1440, radius: 50, name: n1, sprite: spMain },
          { x: 2600, y: 700, radius: 50, name: n1, sprite: spMain },
          { x: 2600, y: 1440, radius: 50, name: n1, sprite: spMain },
          { x: 460, y: 1070, radius: 50, name: n3, sprite: spAccent },
          { x: 2960, y: 1070, radius: 50, name: n3, sprite: spAccent }
        ]
      },
      {
        id: `${prefix}_grand_checkerboard`,
        name: n3,
        obstacles: [
          { x: 520, y: 690, radius: 50, name: n1, sprite: spMain },
          { x: 1110, y: 690, radius: 50, name: n1, sprite: spMain },
          { x: 1710, y: 690, radius: 52, name: n2, sprite: spAlt },
          { x: 2310, y: 690, radius: 50, name: n1, sprite: spMain },
          { x: 2900, y: 690, radius: 50, name: n1, sprite: spMain },
          { x: 820, y: 1070, radius: 48, name: n3, sprite: spAccent },
          { x: 1310, y: 1070, radius: 48, name: n3, sprite: spMain },
          { x: 2110, y: 1070, radius: 48, name: n3, sprite: spMain },
          { x: 2600, y: 1070, radius: 48, name: n3, sprite: spAccent },
          { x: 520, y: 1450, radius: 50, name: n1, sprite: spMain },
          { x: 2900, y: 1450, radius: 50, name: n1, sprite: spMain }
        ]
      },
      {
        id: `${prefix}_twin_corridors`,
        name: n4,
        obstacles: [
          { x: 500, y: 690, radius: 52, name: n4, sprite: spMain },
          { x: 500, y: 1450, radius: 52, name: n4, sprite: spMain },
          { x: 960, y: 820, radius: 50, name: n1, sprite: spAlt },
          { x: 960, y: 1320, radius: 50, name: n1, sprite: spAlt },
          { x: 1340, y: 1070, radius: 50, name: n3, sprite: spAccent },
          { x: 2080, y: 1070, radius: 50, name: n3, sprite: spAccent },
          { x: 2460, y: 820, radius: 50, name: n1, sprite: spAlt },
          { x: 2460, y: 1320, radius: 50, name: n1, sprite: spAlt },
          { x: 2920, y: 690, radius: 52, name: n4, sprite: spMain },
          { x: 2920, y: 1450, radius: 52, name: n4, sprite: spMain }
        ]
      },
      {
        id: `${prefix}_zigzag_gauntlet`,
        name: n5,
        obstacles: [
          { x: 520, y: 700, radius: 52, name: n5, sprite: spMain },
          { x: 960, y: 1070, radius: 52, name: n3, sprite: spAccent },
          { x: 520, y: 1440, radius: 52, name: n5, sprite: spMain },
          { x: 1420, y: 700, radius: 52, name: n2, sprite: spAlt },
          { x: 1420, y: 1440, radius: 52, name: n2, sprite: spAlt },
          { x: 2000, y: 700, radius: 52, name: n2, sprite: spAlt },
          { x: 2000, y: 1440, radius: 52, name: n2, sprite: spAlt },
          { x: 2460, y: 1070, radius: 52, name: n3, sprite: spAccent },
          { x: 2900, y: 700, radius: 52, name: n5, sprite: spMain },
          { x: 2900, y: 1440, radius: 52, name: n5, sprite: spMain }
        ]
      }
    ];
  }

  const OBSTACLE_TEMPLATES = {
    throne_of_bones: _makeBiomeTemplates(
      "throne",
      ["Kościane Kolumny Katakumb", "Krzyż Ossuarium", "Aleja Grobowców", "Dwa Skrzydła Krypty", "Labirynt Czaszek"],
      ["img/props/v3/obstacle_throne_sheet.png", "img/props/v3/obstacle_throne_alt.png", "img/props/v3/cage_throne_sheet.png"]
    ),
    burning_abyss: _makeBiomeTemplates(
      "abyss",
      ["Bazaltowy Pierścień Lawy", "Krzyż Płomieni", "Szachownica Otchłani", "Wrota Kaldery", "Wąwóz Magmy"],
      ["img/props/v3/obstacle_abyss_sheet.png", "img/props/v3/obstacle_abyss_brazier.png", "img/props/v3/cage_abyss_sheet.png"]
    ),
    shadow_cathedral: _makeBiomeTemplates(
      "cathedral",
      ["Nawa Główna Katedry", "Transept Gargulców", "Krużganek Cienia", "Łuki Chóru Mroku", "Zaułek Inkwizycji"],
      ["img/props/v3/obstacle_cathedral_sheet.png", "img/props/v3/obstacle_cathedral_alt.png", "img/props/v3/cage_cathedral_sheet.png"]
    ),
    forge_of_souls: _makeBiomeTemplates(
      "forge",
      ["Hala Wielkich Kowadeł", "Żelazny Krzyż Hartowania", "Linia Pieców Dusz", "Skrzydła Odlewni", "Korytarz Żużlu"],
      ["img/props/v3/obstacle_forge_sheet.png", "img/props/v3/obstacle_forge_alt.png", "img/props/v3/cage_forge_sheet.png"]
    ),
    ufo_orbit: _makeBiomeTemplates(
      "orbit",
      ["Matryca Pylonów Orbitalnych", "Krzyż Nawigacyjny Lichwały", "Siatka Pokładu Kosmicznego", "Skrzydła Reaktora", "Tor Grawitacyjny"],
      ["img/props/v3/obstacle_orbit_sheet.png", "img/props/v3/obstacle_orbit_alt.png", "img/props/v3/cage_orbit_sheet.png"]
    ),
    // Akt II — szablony przeszkód dopasowane ściśle do chodzalnych wysp, płyt lodowca i pierścienia zegara
    amber_plague_mire: [
      {
        id: "mire_island_sentinels",
        name: "Strażnicze Pnie Moczaru",
        obstacles: [
          { x: 660, y: 615, radius: 52, name: "Bursztynowy Pień", sprite: "img/props/v3/obstacle_mire_sheet.png" },
          { x: 2760, y: 615, radius: 52, name: "Bursztynowy Pień", sprite: "img/props/v3/obstacle_mire_sheet.png" },
          { x: 660, y: 1265, radius: 52, name: "Omszały Totem Moczaru", sprite: "img/props/v3/obstacle_mire_alt.png" },
          { x: 2760, y: 1265, radius: 52, name: "Omszały Totem Moczaru", sprite: "img/props/v3/obstacle_mire_alt.png" },
          { x: 1490, y: 880, radius: 50, name: "Bursztynowy Pień", sprite: "img/props/v3/obstacle_mire_sheet.png" },
          { x: 1930, y: 880, radius: 50, name: "Omszały Totem Moczaru", sprite: "img/props/v3/obstacle_mire_alt.png" }
        ]
      },
      {
        id: "mire_inner_totems",
        name: "Krąg Totemów Topieliska",
        obstacles: [
          { x: 960, y: 615, radius: 52, name: "Omszały Totem Moczaru", sprite: "img/props/v3/obstacle_mire_alt.png" },
          { x: 2460, y: 615, radius: 52, name: "Omszały Totem Moczaru", sprite: "img/props/v3/obstacle_mire_alt.png" },
          { x: 960, y: 1375, radius: 52, name: "Bursztynowy Pień", sprite: "img/props/v3/obstacle_mire_sheet.png" },
          { x: 2460, y: 1375, radius: 52, name: "Bursztynowy Pień", sprite: "img/props/v3/obstacle_mire_sheet.png" }
        ]
      },
      {
        id: "mire_diagonal_roots",
        name: "Przekątna Korzeni Zarazy",
        obstacles: [
          { x: 660, y: 615, radius: 52, name: "Bursztynowy Pień", sprite: "img/props/v3/obstacle_mire_sheet.png" },
          { x: 2460, y: 615, radius: 52, name: "Omszały Totem Moczaru", sprite: "img/props/v3/obstacle_mire_alt.png" },
          { x: 960, y: 1375, radius: 52, name: "Omszały Totem Moczaru", sprite: "img/props/v3/obstacle_mire_alt.png" },
          { x: 2760, y: 1265, radius: 52, name: "Bursztynowy Pień", sprite: "img/props/v3/obstacle_mire_sheet.png" },
          { x: 1490, y: 880, radius: 50, name: "Korzenie Klatki", sprite: "img/props/v3/cage_mire_sheet.png" }
        ]
      },
      {
        id: "mire_swamp_bastion",
        name: "Ostoja Grzybowych Pni",
        obstacles: [
          { x: 960, y: 615, radius: 52, name: "Bursztynowy Pień", sprite: "img/props/v3/obstacle_mire_sheet.png" },
          { x: 2760, y: 615, radius: 52, name: "Omszały Totem Moczaru", sprite: "img/props/v3/obstacle_mire_alt.png" },
          { x: 660, y: 1265, radius: 52, name: "Omszały Totem Moczaru", sprite: "img/props/v3/obstacle_mire_alt.png" },
          { x: 2460, y: 1375, radius: 52, name: "Bursztynowy Pień", sprite: "img/props/v3/obstacle_mire_sheet.png" },
          { x: 1930, y: 880, radius: 50, name: "Bursztynowy Pień", sprite: "img/props/v3/obstacle_mire_sheet.png" }
        ]
      }
    ],
    eternal_frost_bastion: [
      {
        id: "frost_glacier_monoliths",
        name: "Szafirowe Monolity Lodowca",
        obstacles: [
          { x: 560, y: 660, radius: 52, name: "Szafirowy Monolit", sprite: "img/props/v3/obstacle_frost_sheet.png" },
          { x: 560, y: 1280, radius: 52, name: "Zamarznięty Posąg", sprite: "img/props/v3/obstacle_frost_alt.png" },
          { x: 1710, y: 620, radius: 52, name: "Szafirowy Monolit", sprite: "img/props/v3/obstacle_frost_sheet.png" },
          { x: 1710, y: 1440, radius: 52, name: "Zamarznięty Posąg", sprite: "img/props/v3/obstacle_frost_alt.png" },
          { x: 2860, y: 660, radius: 52, name: "Zamarznięty Posąg", sprite: "img/props/v3/obstacle_frost_alt.png" },
          { x: 2860, y: 1280, radius: 52, name: "Szafirowy Monolit", sprite: "img/props/v3/obstacle_frost_sheet.png" }
        ]
      },
      {
        id: "frost_flank_statues",
        name: "Skrzydła Posągów Północy",
        obstacles: [
          { x: 760, y: 930, radius: 52, name: "Zamarznięty Posąg", sprite: "img/props/v3/obstacle_frost_alt.png" },
          { x: 560, y: 1440, radius: 52, name: "Szafirowy Monolit", sprite: "img/props/v3/obstacle_frost_sheet.png" },
          { x: 1710, y: 620, radius: 52, name: "Zamarznięty Posąg", sprite: "img/props/v3/obstacle_frost_alt.png" },
          { x: 2660, y: 930, radius: 52, name: "Zamarznięty Posąg", sprite: "img/props/v3/obstacle_frost_alt.png" },
          { x: 2860, y: 1440, radius: 52, name: "Szafirowy Monolit", sprite: "img/props/v3/obstacle_frost_sheet.png" }
        ]
      },
      {
        id: "frost_ice_spires",
        name: "Igły Czarnego Lodu",
        obstacles: [
          { x: 640, y: 640, radius: 52, name: "Szafirowy Monolit", sprite: "img/props/v3/obstacle_frost_sheet.png" },
          { x: 860, y: 1120, radius: 52, name: "Kolec Lodu", sprite: "img/props/v3/cage_frost_sheet.png" },
          { x: 1710, y: 1440, radius: 52, name: "Szafirowy Monolit", sprite: "img/props/v3/obstacle_frost_sheet.png" },
          { x: 2560, y: 1120, radius: 52, name: "Kolec Lodu", sprite: "img/props/v3/cage_frost_sheet.png" },
          { x: 2780, y: 640, radius: 52, name: "Zamarznięty Posąg", sprite: "img/props/v3/obstacle_frost_alt.png" }
        ]
      },
      {
        id: "frost_bastion_guard",
        name: "Warta Bastionu Szronu",
        obstacles: [
          { x: 560, y: 820, radius: 52, name: "Zamarznięty Posąg", sprite: "img/props/v3/obstacle_frost_alt.png" },
          { x: 860, y: 1440, radius: 52, name: "Szafirowy Monolit", sprite: "img/props/v3/obstacle_frost_sheet.png" },
          { x: 1710, y: 620, radius: 52, name: "Szafirowy Monolit", sprite: "img/props/v3/obstacle_frost_sheet.png" },
          { x: 2560, y: 1440, radius: 52, name: "Szafirowy Monolit", sprite: "img/props/v3/obstacle_frost_sheet.png" },
          { x: 2860, y: 820, radius: 52, name: "Zamarznięty Posąg", sprite: "img/props/v3/obstacle_frost_alt.png" }
        ]
      }
    ],
    golden_chancery_of_time: [
      {
        id: "chancery_clock_pillars",
        name: "Filary Czterech Kwadransów",
        obstacles: [
          { x: 924, y: 629, radius: 52, name: "Filar Zegarowy", sprite: "img/props/v3/obstacle_chancery_sheet.png" },
          { x: 2496, y: 629, radius: 52, name: "Filar Zegarowy", sprite: "img/props/v3/obstacle_chancery_sheet.png" },
          { x: 924, y: 1231, radius: 52, name: "Kolumna Klepsydr", sprite: "img/props/v3/obstacle_chancery_alt.png" },
          { x: 2496, y: 1231, radius: 52, name: "Kolumna Klepsydr", sprite: "img/props/v3/obstacle_chancery_alt.png" },
          { x: 1485, y: 880, radius: 50, name: "Filar Zegarowy", sprite: "img/props/v3/obstacle_chancery_sheet.png" },
          { x: 1935, y: 880, radius: 50, name: "Kolumna Klepsydr", sprite: "img/props/v3/obstacle_chancery_alt.png" }
        ]
      },
      {
        id: "chancery_equinox_ring",
        name: "Pierścień Równonocy",
        obstacles: [
          { x: 720, y: 930, radius: 52, name: "Kolumna Klepsydr", sprite: "img/props/v3/obstacle_chancery_alt.png" },
          { x: 2700, y: 930, radius: 52, name: "Kolumna Klepsydr", sprite: "img/props/v3/obstacle_chancery_alt.png" },
          { x: 1160, y: 1360, radius: 52, name: "Filar Zegarowy", sprite: "img/props/v3/obstacle_chancery_sheet.png" },
          { x: 2260, y: 1360, radius: 52, name: "Filar Zegarowy", sprite: "img/props/v3/obstacle_chancery_sheet.png" }
        ]
      },
      {
        id: "chancery_pendulum_court",
        name: "Dziedziniec Wahadeł",
        obstacles: [
          { x: 924, y: 629, radius: 52, name: "Kolumna Klepsydr", sprite: "img/props/v3/obstacle_chancery_alt.png" },
          { x: 2725, y: 930, radius: 52, name: "Filar Zegarowy", sprite: "img/props/v3/obstacle_chancery_sheet.png" },
          { x: 695, y: 930, radius: 52, name: "Filar Zegarowy", sprite: "img/props/v3/obstacle_chancery_sheet.png" },
          { x: 2496, y: 629, radius: 52, name: "Kolumna Klepsydr", sprite: "img/props/v3/obstacle_chancery_alt.png" },
          { x: 1160, y: 1360, radius: 50, name: "Słupek Kancelarii", sprite: "img/props/v3/cage_chancery_sheet.png" },
          { x: 2260, y: 1360, radius: 50, name: "Słupek Kancelarii", sprite: "img/props/v3/cage_chancery_sheet.png" }
        ]
      },
      {
        id: "chancery_golden_archive",
        name: "Archiwum Złotych Godzin",
        obstacles: [
          { x: 924, y: 1231, radius: 52, name: "Filar Zegarowy", sprite: "img/props/v3/obstacle_chancery_sheet.png" },
          { x: 2496, y: 1231, radius: 52, name: "Filar Zegarowy", sprite: "img/props/v3/obstacle_chancery_sheet.png" },
          { x: 2496, y: 629, radius: 52, name: "Kolumna Klepsydr", sprite: "img/props/v3/obstacle_chancery_alt.png" },
          { x: 924, y: 629, radius: 52, name: "Kolumna Klepsydr", sprite: "img/props/v3/obstacle_chancery_alt.png" }
        ]
      }
    ]
  };

  function getObstacleTemplatesForBiome(biomeId) {
    return OBSTACLE_TEMPLATES[biomeId] || OBSTACLE_TEMPLATES.throne_of_bones;
  }

  return {
    CATALOG_VERSION,
    RARITY_ORDER,
    GEAR_ICON_POOLS,
    OFFHAND_RULES,
    VFX_SHEETS,
    HERO_DIR_SHEETS,
    V055_ASSETS,
    NANO_BANANA_SWAP_LIST,
    V070_ASSETS,
    V070_SWAP_LIST,
    OBSTACLE_TEMPLATES,
    ITEM_POWERS,
    WEAPON_CLASSES,
    STATUS_EFFECTS,
    WEAPON_TRAITS,
    GEAR_SLOTS,
    EXTRA_GEAR_CATALOG,
    ENEMY_ROLES,
    TACTICAL_ROLE_KEYS,
    TACTICAL_ROSTER_BY_BIOME,
    EXPANSION_ENEMIES,
    APEX_PREDATOR_KEYS,
    BOSS_UNIQUES,
    WORLD_UNIQUES,
    MAP_MODS_V2,
    MAP_TIERS_RARITY,
    MAP_EVENTS,
    ELEMENTAL_REACTIONS,
    BREAKTHROUGH_CARDS,
    ECONOMY_V06,
    SKILL_TIER_PERKS,
    FUTURE_SKILL_VFX_QUEUE,
    BOUNTY_CONTRACTS,
    HIDEOUT_STATIONS,
    IGNIS_TEASER_LINES,
    FORGE_CURRENCIES,
    IGNIS_FORGE_RECIPES,
    getMapMonsterLevel,
    getGemDropMLvlMul,
    getCurrencyMLvlScale,
    rollGemTierForMLvl,
    getXpToNextLevel,
    getGearIcon,
    isOffhandCompatible,
    getOffhandRuleLabel,
    getWeaponClass,
    resolveWeaponClass,
    getStatusEffect,
    getWeaponTrait,
    getGearSlot,
    getExtraGearDef,
    getExtraGearIconPool,
    getExtraGearNamePool,
    getExpansionEnemy,
    getBossUniqueByBossId,
    getAllUniques,
    getUniqueById,
    getWeaponIconPool,
    getWeaponNamePool,
    getTraitsForItem,
    getExpansionEnemiesForBiome,
    getBiomeTacticalRoster,
    getObstacleTemplatesForBiome,
    listAssetPaths,
    getMapMod,
    getMapModsByCategory,
    getMapEvent,
    getElementalReaction,
    getBreakthroughCardsForWeapon,
    getHideoutStation,
    getItemPower,
    rollItemPower
  };
});
