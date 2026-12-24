# Handoff Report — `teamwork_explorer_survey_3` (UI, CSS, Audio & Assets Survey for `v0.7.0`)

**Core Summary:** All three reported UI bugs (`.btn-gamble`, `.is-locked`/`.map-mod-top`, and `renderStashModal` `tier`/`.stash-item-info`/missing tooltip) plus the `#hideout-dock` `1280×720` overflow cause are verified with exact line numbers. On-disk assets (`31` `V055_ASSETS` PNGs, `20` `enemies/v2` sheets, `92` `icons/v2` PNGs, `6` BGM `.wav` + `48` custom SFX `.wav`) and test invariants (`46` DOM Contract IDs in `index.html`, `tests/audio_engine.test.cjs` strict `.wav` regex, `tests/content_catalog.test.cjs` explicit `V055_ASSETS` group list) are mapped to prevent regressions during `v0.7.0` implementation.

---

## 1. Observation

### 1.1 UI Bugs (#1, #2, #3) & `#hideout-dock` at `1280×720`

1. **Bug #1 — Missing `.btn-gamble` CSS & bare `.gamble-result` (`renderVendorModal` / `gambleVendorSlot`)**
   - `scripts/horde_game.js:16376-16378` renders gamble buttons as:
     ```html
     <button type="button" class="btn-gamble" data-gamble-slot="${s.k}" ${eng.gold < gambleCost ? "disabled" : ""}>🎲 ${s.label} <small>(${gambleCost}🪙)</small></button>
     ```
   - `grep_search` for `btn-gamble` in `horde.css` returned **0 matches**. `horde.css:6075-6099` styles `.vendor-gamble-box`, `horde.css:6095-6099` styles `.gamble-slots`, and `horde.css:6879-6883` + `8265-8268` style `.gamble-result img` and `.gamble-result.is-empowered`, leaving `.btn-gamble` unstyled (browser default gray button).
   - `scripts/horde_game.js:2142-2170`: `gambleVendorSlot(slotKey)` deducts `cost`, generates item `it` with `noLegendary: true, epicChanceMul: 0.20, empoweredChanceMul: 0.20`, pushes `it` to `this.backpack`, and returns `{ ok: true, item: it, cost }` (or `{ ok: false, msg }`).
   - `scripts/horde_game.js:16380-16385`: `.gamble-result` only renders `<img src="${this._lastGambledItem.icon}" alt="" />` and a `<span>Wylosowano: ... — trafiło do plecaka!</span>`. No `attachTooltipEvents(...)` is bound to `.gamble-result`, and no `Załóż` (`eng.equipItemById(id)` at `L8042`) or `Sprzedaj` (`eng.sellItemById(id)` at `L8086`) action buttons exist.
   - `scripts/horde_game.js:2165` calls `this.playSound("epic_chime")`, which is **not** defined in `scripts/audio_engine.js`.

2. **Bug #2 — `.map-mod-card.locked` vs `.is-locked` and `.map-mod-head` vs `.map-mod-top`**
   - `horde.css:5670-5673` defines `.map-mod-card.locked { border-color: #facc15; box-shadow: 0 0 14px rgba(250, 204, 21, 0.22); }`.
   - `horde.css:5675-5685` defines `.map-mod-head` and `.map-mod-head strong`.
   - `scripts/horde_game.js:15980-15985` (`renderMapsModal`) outputs:
     ```html
     <div class="map-mod-card ${locked ? "is-locked" : ""}" style="--mcol:${m.color}">
       <div class="map-mod-top">
     ```
   - Neither `.is-locked` nor `.map-mod-top` exists in `horde.css` for map mod cards.

3. **Bug #3 — `renderStashModal` (`tier` vs `itemLevel`, `.stash-item-info` vs `.stash-item-meta`, no tooltip)**
   - `scripts/horde_game.js:16151-16154` (stash column) and `L16170-16173` (backpack column) output:
     ```html
     <div class="stash-item-info">
       <strong style="color:${it.color}">${it.name}</strong>
       <span>${it.rarity} • Poz.${it.tier || 1}</span>
     </div>
     ```
   - `horde.css:5826-5843` styles `.stash-item-meta`, `.stash-item-meta strong`, and `.stash-item-meta span` (`.stash-item-info` does not exist in `horde.css`).
   - `scripts/horde_game.js:16213-16228` binds click handlers on `[data-stab]`, `[data-take-stash]`, `[data-put-stash]`, `#stash-all-btn`, `#stash-open-eq`, `#stash-open-spells`, with **zero** `attachTooltipEvents(...)` calls on `.stash-item-card`.

4. **`#hideout-dock` clipping at `1280×720`**
   - `index.html:74-117`: `#hideout-dock` sits directly inside `.game-viewport` (outside `footer.hud-bottom`) and contains `.hideout-dock-stations` (7 `.hd-btn` buttons: `Urządzenie Map [M]`, `Skrytka`, `Kupiec [V]`, `Kontrakty [B]`, `Stojak Broni`, `Analiza DPS`, `Kuźnia Ignisa v0.6.0`) plus `.hideout-dummy-bar` (`Manekin:`, 4 `.hd-dummy-pill` buttons, and `.hd-dummy-reset` `"Reset DPS"`).
   - `horde.css:6297-6352` overrides `.hideout-dock` when `body.is-hideout`:
     - `position: fixed; top: 52px; left: 50%; transform: translateX(-50%); width: max-content; max-width: 97vw; padding: 4px 10px; gap: 8px; flex-wrap: nowrap;`
     - `.hideout-dock-stations`: `flex-wrap: nowrap; gap: 5px;`
     - `.hd-btn`: `padding: 4px 8px; font-size: 0.72rem; gap: 4px;`
     - `.hideout-dummy-bar`: `padding: 2px 6px; padding-left: 8px; gap: 4px; flex-wrap: nowrap;`
     - `.hd-dummy-pill, .hd-dummy-reset`: `padding: 3px 6px; font-size: 0.67rem;`
   - At `1280px` viewport width, `max-width: 97vw` equals `1241.6px`, while the 7 `.hd-btn` + `.hideout-dummy-bar` with `flex-wrap: nowrap` exceed `1241.6px`, causing the rightmost button (`Reset DPS`) to overflow/clip at the right edge. There is no `@media (max-width: 1360px)` (or tighter padding/gap) rule for `#hideout-dock`.

---

### 1.2 UI Enhancements (Section 6 & Atlas 11+)

1. **4 `iLvl` Badge Locations**
   - **8 Equipment Slots (`.pd-slot`):** `scripts/horde_game.js:14900-14917`, `horde.css:3746-3846`. Occupied corners today: top-left `.pd-badge-up` (`+${it.upgrade}`), top-right `.pd-badge-star`, bottom `.pd-slot-lbl` (`bottom: 4px; left: 3px; right: 3px`). Space at `bottom: 22px; right: 4px` is clear.
   - **Backpack (`.bag-tile`):** `scripts/horde_game.js:15050-15070`, `horde.css:3949-4015, 4878-4897`. Occupied corners today: top-left `.tile-ind` (`L15061`: `tooHighLvl ? P${reqLvl} : "🔒"`), top-right `.tile-star` (`L15067`), bottom-right `.tile-up-lvl` (`L15068`). Bottom-left (`bottom: 3px; left: 3px`) is 100% free. Changing `P${reqLvl}` → `🔒${reqLvl}` avoids ambiguity with `i{itemLevel}`.
   - **Vendor (`.vendor-item-card`):** `scripts/horde_game.js:16322-16325` renders `<span class="item-lvl-pill">iLvl ${it.itemLevel || 1}</span>` and `<span class="item-lvl-pill ${tooHigh ? "req-fail" : ""}">Poz. ${it.reqLevel || 1}</span>` inside `.vendor-lvl-row` (`horde.css:8297-8314, 8465-8469`). `buildItemTooltipHtml` (`L13214-13215`) also uses `.item-lvl-pill`.
   - **Stash (`.stash-item-card`):** `scripts/horde_game.js:16148-16176`, `horde.css:5800-5843`. Currently renders `Poz.${it.tier || 1}` inside `.stash-item-info`. Ready for unified `.ilvl-chip` color tiers (`1–19`, `20–39`, `40–54`, `55+`).

2. **Astrolabe Maps Modal (`renderMapsModal`)**
   - `scripts/horde_game.js:15931-15937`: Tier bar hardcodes `Math.min(10, maxT)` at `L15932`. CSS in `horde.css:1958-1993, 6745-6858, 6994-7000, 7501`.
   - `scripts/content_catalog.js:2498-2777`: `MAP_MODS_V2` defines 14 modifiers across 3 `category` values (`"environment"` 5, `"horde"` 6, `"treasure"` 3). Note: `tests/content_catalog.test.cjs:787` explicitly asserts: `MAP_MODS_V2 defines exactly 14 map mods across environment (5), horde (6), and treasure (3)` — preserve `category` values `"environment" | "horde" | "treasure"` (use an extra visual field e.g. `theme`/`richDesc`/`emblemIdx`/`riskLabel`/`rewardLabel` if splitting *Kataklizm* vs *Środowisko* visually!).
   - Keyword-pill styling precedent exists in `horde.css:8600-8616` (`.bkw`, `.bkw-*` for `BOUNTY_CONTRACTS`).

3. **HUD Active Affix Shield & DOM Contract**
   - `index.html:28-71`: `<header class="hud-top">` (`horde.css:184-202`, `top: 10px; left: 12px; right: 12px;`). `#hud-biome` (`index.html:30`) is updated in `syncHud` (`scripts/horde_game.js:16632-16637`).
   - `tests/horde_game.test.cjs:982-993` enforces all **46 DOM Contract IDs** from `AGENTS.md:107-115` (`game-canvas`, `hud-biome`, `hideout-dock`, etc.).
   - During combat (`!body.is-hideout`), `#hideout-dock` is `display: none` (`horde.css:5343`), leaving `top: 54px; left: 12px` directly under `#hud-biome` unoccupied. `drawBossBar` (`scripts/horde_game.js:12235-12236`) sits at `x = 280..1000, y = 92..182` and `drawBreachBanner` (`L10548`) sits at `x = 455..825, y = 74..112`. Keeping the Active Affix Shield within `x = 12..268` avoids both.

4. **Minimap / Radar (`196×112px`) & `[TAB]` Tactical Overlay**
   - Keybindings in `scripts/horde_game.js:13554-13640`: `Tab` is **unused** (currently bound: `Digit1-5`, `Arrow*`, `Space`, `KeyH`, `KeyQ`, `KeyE`, `KeyL`, `KeyM`, `KeyP`, `Escape`, `KeyR` [vendor], `KeyV/B/F` [hideout]). `e.preventDefault()` must be called on `e.code === "Tab"` to stop focus cycling across HUD buttons.
   - **Collision checks at `1280×720`:**
     - `.hud-top` spans `y = 10..~50px`. `drawBossBar` spans `x = 280..1000, y = 92..182`. Top-right (`x = 1072..1268, y = 56..168`) clears both.
     - **Collision #1 — `.hud-toast-layer` (`horde.css:144-154`):** Positioned at `top: 72px; right: 18px; z-index: 55;` — overlaps a top-right minimap unless shifted below `y = 176px` during combat (`body:not(.is-hideout) .hud-toast-layer { top: 176px; }`).
     - **Collision #2 — `drawEdgeIndicators` (`scripts/horde_game.js:12187`):** Right-side offscreen indicators clamp `y` to `[150, CANVAS_H - 180]`, which touches the bottom of a `y = 56..168` minimap (`y = 150..168`). Raising the top clamp for right-side indicators to `184` prevents overlap.

5. **Canvas Map Affix & Totem Bug #6 Locations**
   - `drawTotems` (`scripts/horde_game.js:10741-10896`): draws polygonal stone obelisk (`ctx.moveTo/lineTo`, `ctx.ellipse`, `ctx.arc`) instead of a sprite sheet.
   - `drawMapModVisuals` (`scripts/horde_game.js:10087-10247`):
     - `blood_eclipse` (`L10092-10107`): draws radial gradient + `ctx.arc` only, no physical brazier sprites.
     - `solar_pylons` (`L10110-10212`): uses `storm_obelisk.png` + `torch_flame_sheet` + `fire_wave_sheet` + `ctx.stroke` gradient beam (`L10144-10155`, `beamLength: 620`).
     - `frost_gale` (`L10215-10228`): draws 16 thin `ctx.stroke()` diagonal lines.
     - `ancient_caches` (`L10231-10246`): draws `ctx.ellipse` + static `img/props/stash_chest.png` (vs animated `stash_chest_sheet.png`).
   - `drawSkyMeteorComets` (`L10953-10984`): draws frame `0` of `meteor_drop_sheet.png` on descent; `meteor_shower` impact in `updateHazards` uses `spawnVfxSprite("meteor_drop", ...)` but leaves no smoldering crater sprite (`meteor_crater_sheet.png` needed for craters).
   - `drawBg` (`L10509-10522`): stretches single `biome.bg` (`arena_1..5`) over `WORLD_W × WORLD_H` (`ctx.drawImage(bg, 0, 0, WORLD_W, WORLD_H)`), which would blur if scaled to `3420×1860` without `512×512` tile `CanvasPattern`.
   - `orbital_drone` (`Bug #5`): `scripts/horde_game.js:8416-8439` (`role === "heavy_ranged"`) fires `img/projectiles/arrow01.png` (`L8433`) instead of a laser beam.
   - `ctx.shadowBlur` / `ctx.filter` audit: `grep_search` in `scripts/horde_game.js` confirmed **0** active calls (only comments at `L9484, 9660, 10999, 11073, 11584, 12094, 12399`).

---

### 1.3 `scripts/audio_engine.js` & `tests/audio_engine.test.cjs`

- **Already present in `scripts/audio_engine.js`:**
  - `legendary_boom` (`L1304-1332`, `samples: ["img/audio/custom/loot_legendary_ting.wav", "img/audio/custom/loot_unique_ting.wav"]`) + aliases `legendary_drop`, `unique_drop`, `lightning_strike` (`L97-99`).
  - `empowered_drop` (`L1624-1646`, `samples: ["img/audio/custom/loot_epic.wav"]`).
  - `shatter` (`L803`), `death_boom`, `totem_spawn`, `crit`, `monster`, `barrel_boom`, `combo_reaction`.
  - `BIOME_MUSIC_TRACKS` (`L135-184`): 6 tracks (`hideout` + 5 biomes).
- **Gap found:** `scripts/horde_game.js:2165` calls `this.playSound("epic_chime")` on gamble Epic, which is **missing** from `EVENT_PROFILES` and `EVENT_ALIASES` in `audio_engine.js` (returns `false`).
- **Missing hooks for `v0.7.0` mechanics (if dedicated cues are desired):** `pinball_stun`, `cage_warn`, `cage_shatter`, `morale_break`.
- **Strict test constraint (`tests/audio_engine.test.cjs:282-319`):**
  - Every entry in `EVENT_PROFILES` **must** have `fallbackDomId: null` and `samples: ["img/audio/custom/<snake_case>.wav"]`, and every referenced `.wav` **must** exist on disk as 44.1 kHz 16-bit uncompressed PCM RIFF/WAVE (`assertValidWavFile` at `L221-237, 301-310`).
  - Aliases in `EVENT_ALIASES` bypass needing new `.wav` files if mapping to existing profiles (`empowered_drop`, `shatter`, `crit`, `barrel_boom`, `combo_reaction`, etc.), or new 44.1 kHz 16-bit PCM `.wav` files can be generated in `img/audio/custom/`.

---

### 1.4 On-Disk `img/` Asset Inventory & `ContentCatalog`

- **`img/ui/v3/` (15 PNGs — all `needsNanoBanana: false` in `V055_ASSETS.ui`):**
  `astrolabe_inner.png`, `astrolabe_outer.png`, `boss_bar_frame.png`, `hud_altar_frame.png`, `hud_hex_socket.png`, `oak_bounty_board.png`, `orb_frame_hp.png`, `orb_frame_mp.png`, `parchment_contract.png`, `power_bg_blood.png`, `power_bg_fire.png`, `power_bg_frost.png`, `power_bg_lightning.png`, `power_bg_poison.png`, `power_bg_shadow.png`.
- **`img/vfx/v3/` (11 PNGs — all `needsNanoBanana: false` in `V055_ASSETS.vfx`):**
  `acid_fissure_sheet.png` (6×1, 256×160), `arcane_nova_sheet.png` (6×1, 256×256), `barrel_explosion_sheet.png` (8×1, 256×256), `barrel_idle_sheet.png` (6×1, 192×192), `corpse_boom_sheet.png` (6×1, 256×256), `fire_wave_sheet.png` (6×1, 256×256), `frost_nova_sheet.png` (6×1, 256×256), `lightning_burst_sheet.png` (6×1, 256×256), `meteor_drop_sheet.png` (8×1, 256×256), `portal_vortex_sheet.png` (8×1, 256×192), `telegraph_sigil_sheet.png` (6×1, 256×256).
  - Plus legacy `img/vfx/spell_vfx_1.png`, `spell_vfx_2.png` (4×5 grids).
- **`img/props/v3/` (5 PNGs — all `needsNanoBanana: false` in `V055_ASSETS.props`):**
  `boss_trophies_sheet.png` (5×1), `stash_chest_sheet.png` (6×1), `torch_flame_sheet.png` (6×1), `training_dummy_sheet.png` (6×1), `vendor_zdzislaw_sheet.png` (6×1).
  - Plus static `img/props/` (12 PNGs): `contract_board.png`, `explosive_barrel.png`, `haste_crystal.png`, `ignis_forge.png`, `stash_chest.png`, `stone_pillar.png`, `storm_obelisk.png`, `training_dummy.png`, `treasure_goblin.png`, `twin_shrine.png`, `vendor_cart.png`, `weapon_rack.png`.
- **`img/player/v3/` (1 PNG) & `prototype/` (9 PNGs):**
  `hero_run_6f.png` (6×5, 280×280 frames; **only entry in `NANO_BANANA_SWAP_LIST`** with `needsNanoBanana: true` at `scripts/content_catalog.js:75`).
- **`img/backgrounds/v2/` (6 PNGs):**
  `arena_1_throne.png`, `arena_2_abyss.png`, `arena_3_cathedral.png`, `arena_4_forge.png`, `arena_5_orbit.png`, `hideout_main.png` (+ 5 in `prototype/`).
- **`img/enemies/v2/` (20 PNGs, all `256×256` frames, 3×1 sheets via `makeV2Sprites` at `content_catalog.js:401-414`):**
  `abyssal_spider_sheet.png`, `blood_cultist_sheet.png`, `bone_shieldbearer_sheet.png`, `cathedral_gargoyle_sheet.png`, `cosmic_knight_sheet.png`, `crypt_necromancer_sheet.png`, `dread_lancer_sheet.png`, `ember_sapper_sheet.png`, `hellforge_smith_sheet.png`, `infernal_charger_sheet.png`, `iron_ripper_sheet.png`, `magma_salamander_sheet.png`, `obsidian_mauler_sheet.png`, `orbital_drone_sheet.png`, `plasma_tick_sheet.png`, `ripper_ghoul_sheet.png`, `soul_ballista_sheet.png`, `spark_cauldron_sheet.png`, `tomb_wraith_sheet.png`, `void_acolyte_sheet.png`.
  - Also `img/enemies/`: 5 boss idle/attack/hurt PNGs + `animated/` (legacy, to be retired from spawn).
- **`img/icons/v2/` (92 PNGs across 13 folders, mapped in `GEAR_ICON_POOLS` at `content_catalog.js:357-371`):**
  `amulets` (8), `armors` (8), `boots` (8), `bows` (6), `daggers` (6), `focuses` (5), `helmets` (8), `quivers` (5), `rings` (8), `shields` (8), `staves` (8), `swords` (8), `warhammers` (6).
  - Plus `img/icons/ui/` (15 PNGs incl. `coins.png`, `attack_block.png`), `img/icons/potions/` (`healpot.png`, `manapot.png`), `img/icons/gems/prototype/` (6 PNGs).
- **`img/audio/`:** `bgm/` (`bgm_0_hideout.wav` + `bgm_1..5`), `custom/` (48 `.wav` files). Legacy `.ogg`/`.mp3` remain in `img/` / `img/audio/` for `classic.html` only.
- **Test Coupling in `tests/content_catalog.test.cjs:1020-1036`:**
  - `allEntries` explicitly checks `V055_ASSETS.hero.run6f`, `props`, `vfx`, `ui`, and asserts `Catalog.NANO_BANANA_SWAP_LIST.length === expectedPending`. Because `NANO_BANANA_SWAP_LIST` (`content_catalog.js:282-292`) iterates *all* `Object.entries(V055_ASSETS)`, adding a new subgroup (e.g. `V055_ASSETS.tiles`) with `needsNanoBanana: true` without either putting `v0.7.0` assets in a separate `V070_ASSETS` / `V070_SWAP_LIST` OR updating `content_catalog.test.cjs:1021-1029` will fail that test!
  - **Safe Sprite Fallbacks (if `generate_image` hits `429`):**
    - Batch A (`5` UI PNGs): CSS forged frame fallback using existing `img/ui/v3/hud_hex_socket.png`, `power_bg_*.png`, `img/icons/v2/*`, `img/icons/ui/coins.png`, `scripts/icon_library.js` SVG emblems.
    - Batch B (`13` Arena/VFX PNGs): Seamless floor tile fallback by cropping center floor patch (`y >= 420`) of `img/backgrounds/v2/arena_1..5.png` into `CanvasPattern` / generated PNG; VFX fallback onto existing `V055_ASSETS.vfx` (`fire_wave`, `meteor_drop`, `acid_fissure`, `frost_nova`, `corpse_boom`, `lightning_burst`, `arcane_nova`) + `torch_flame` + `storm_obelisk.png`.
    - Batch C (`13` Obstacles/Banners/Commanders): Obstacle fallback to `img/props/stone_pillar.png` / `storm_obelisk.png` / `haste_crystal.png`; cage exit chevron to `telegraph_sigil` + directional sprite tint; Commanders to scaled (`1.65×`) `v2` elites (`bone_shieldbearer`, `obsidian_mauler`, `cathedral_gargoyle`, `hellforge_smith`, `cosmic_knight`).
    - Batch D (`8` Rollers & Cage Architects): Fallbacks to existing `enemies/v2/*_sheet.png` (`iron_ripper` rotated for rollers; `crypt_necromancer`, `void_acolyte`, `hellforge_smith`, `blood_cultist`, `dread_lancer` with distinct scale/aura tint for cage architects).

---

### 1.5 `tests/` and `package.json`

- `package.json:7`: `"test": "node --test tests/*.test.cjs"`
- **12 test/script files in `tests/`:**
  1. `tests/affixes.test.cjs` (classic archive affix rules)
  2. `tests/audio_engine.test.cjs` (SFX, rarity profiles, 6 BGM, no legacy audio)
  3. `tests/autobattler.test.cjs` (classic autobattler bridge)
  4. `tests/buffs.test.cjs` (classic buffs)
  5. `tests/content_catalog.test.cjs` (catalog schema, Polish strings, `V055_ASSETS` & `MAP_MODS_V2`)
  6. `tests/elites.test.cjs` (classic elites)
  7. `tests/horde_game.test.cjs` (`HordeEngine`, 46 DOM Contract IDs, 1,050 combo matrix, vendor/economy)
  8. `tests/phase2.test.cjs` (classic Phase 2 potions/titles)
  9. `tests/phase3.test.cjs` (classic Phase 3 paths/statuses)
  10. `tests/shop.test.cjs` (classic shop drag/click)
  11. `tests/balance_sim.cjs` (manual balance simulator, excluded from `npm test` glob)
  12. `tests/browser-buffs.cjs` (manual browser buff check, excluded from `npm test` glob)
  *(Plus directory `tests/artifacts/`)*

---

## 2. Logic Chain

1. **Bug #1, #2, #3 & `#hideout-dock`:** Because `horde.css` lacks `.btn-gamble` and defines `.map-mod-card.locked` / `.map-mod-head` / `.stash-item-meta` while `horde_game.js` renders `.is-locked` / `.map-mod-top` / `.stash-item-info` + `it.tier`, styles and tooltips silently fail without JS errors. In `#hideout-dock`, `max-width: 97vw` caps the dock at `1241.6px` while `flex-wrap: nowrap` keeps 7 stations + dummy bar wider than `1242px`, clipping `Reset DPS`.
2. **HUD & Minimap Collisions:** At `1280×720`, `.hud-top` (`y=10..50`) and `drawBossBar` (`x=280..1000, y=92..182`) leave top-left under `#hud-biome` (`x=12..268`) and top-right (`x=1072..1268, y=56..168`) open — except `.hud-toast-layer` (`top: 72px; right: 18px`) and right-side `drawEdgeIndicators` (`y >= 150`) intrude into the minimap zone unless adjusted.
3. **Asset & Audio Registration:** Because `tests/audio_engine.test.cjs` validates every `EVENT_PROFILES` entry against `img/audio/custom/*.wav` and `tests/content_catalog.test.cjs` cross-checks `NANO_BANANA_SWAP_LIST` against 4 hardcoded `V055_ASSETS` groups, any new `v0.7.0` assets or SFX profiles must either follow those exact schemas (`V070_ASSETS` + `44.1kHz PCM .wav`) or update the corresponding test enumerations.

---

## 3. Caveats

- Read-only static survey: `npm test` and live Chrome DevTools inspection were not executed in this explorer pass.
- Pixel dimensions of PNGs outside `V055_ASSETS` were not read via image headers; frame grids for `enemies/v2` (`256×256`, `3×1`) and `V055_ASSETS` are cited from `scripts/content_catalog.js`.
- `img/icons/v2` was inspected via directory listing + `GEAR_ICON_POOLS` (`content_catalog.js:357-371`), totaling 92 PNGs.

---

## 4. Conclusion

The `v0.7.0` UI/Audio/Asset implementation can proceed cleanly by targeting the exact selectors, line numbers, and guardrails above:
1. Fix Bugs #1–#3 in `horde.css` + `scripts/horde_game.js` (`renderVendorModal`, `renderMapsModal`, `renderStashModal`) and tighten `#hideout-dock` padding/gap (`horde.css:6297-6352`) so `Reset DPS` fits cleanly inside `1280px`.
2. Add `iLvl` badges in `.pd-slot` (`bottom: 22px; right: 4px`), `.bag-tile` (`bottom: 3px; left: 3px` + `🔒${reqLvl}`), Vendor, and Stash (`.ilvl-chip`), plus Atlas Circles (`renderMapsModal` removing `Math.min(10, maxT)`), 4 visual themes / `.mkw-*` chips on the 14 `MAP_MODS_V2` cards (preserving `category` `"environment"|"horde"|"treasure"` for `tests/content_catalog.test.cjs:787`), HUD Active Affix Shield under `#hud-biome` (`x <= 268`), and top-right `196×112px` Minimap + `[TAB]` (`e.preventDefault()`) while offsetting `.hud-toast-layer` (`top: 176px` in combat) and right-side `drawEdgeIndicators` (`y >= 184`).
3. Fix `epic_chime` in `scripts/audio_engine.js` (or `gambleVendorSlot` → `playLootDrop("epic")`) and wire any new `v0.7.0` SFX via `EVENT_ALIASES` or valid 44.1 kHz 16-bit PCM `.wav` files in `img/audio/custom/`.
4. Register `v0.7.0` PNG batches A–D cleanly (`V070_ASSETS` or updated `content_catalog.test.cjs`) with sprite-based fallbacks if Nano Banana hits `429`, and replace geometry in `drawTotems`, `blood_eclipse`, `frost_gale`, `ancient_caches`, and `orbital_drone`.

---

## 5. Verification Method

After implementing UI, Audio, and Asset changes:
1. Syntax & test suite:
   ```bash
   node -c scripts/content_catalog.js
   node -c scripts/audio_engine.js
   node -c scripts/horde_game.js
   npm test
   ```
2. Verify `0` active `ctx.shadowBlur` / `ctx.filter` calls in `scripts/horde_game.js`, all `46` DOM Contract IDs preserved in `index.html`, and all `V055_ASSETS` / `V070_ASSETS` PNGs + `img/audio/custom/*.wav` exist on disk.
3. Live browser check at `1280×720`: inspect Hideout (`#hideout-dock` `Reset DPS` unclipped), Vendor Gamble (`.btn-gamble`, `.gamble-result` tooltip & `Załóż`/`Sprzedaj`), Stash (`iLvl` + tooltip), Astrolabe (`is-locked`, Atlas Circles, 14 colorful cards), and Combat (`#hud-biome` Affix Shield, top-right Minimap vs toasts/edge arrows/boss bar, `[TAB]` overlay).
