# Handoff Report — `reviewer_m1_2` (M1 UI, CSS, HTML, Audio & Assets Review)

**Handoff Type:** Hard
**Verdict:** **REQUEST_CHANGES**
**Overall Risk Assessment:** **HIGH** (UI/CSS defects silently break `#hideout-dock` 1280×720 compaction, Astrolabe keyword styling, Backpack `iLvl` tier colors, and affix emblem differentiation despite `npm test` passing 10/10)

---

## Review Summary

**Verdict**: **REQUEST_CHANGES**

While versioning (`v0.7.0`), `epic_chime` WAV audio aliasing, `V070_ASSETS` disk fallbacks, DOM Contract ID preservation, zero `ctx.shadowBlur`/`ctx.filter`, Polish anti-jargon rules, and automated tests (`node -c` + `npm test` 10/10) pass, independent inspection of `horde.css`, `index.html`, `scripts/content_catalog.js`, and `scripts/horde_game.js` uncovered **4 Major** and **3 Minor** UI/CSS/asset bugs that must be fixed before M1 UI sign-off.

---

## Findings

### [Major] Finding 1 — `#hideout-dock` 1280×720 fix targets non-existent CSS classes (`Reset DPS` still uncompacted)
- **Where**: `horde.css:8916–8935` vs `index.html:77–120` (and `horde.css:6297–6352`)
- **What**: The new compaction block at `horde.css:8922–8935` styles `.dock-btn`, `.dummy-mode-wrap`, and `.dummy-mode-btn`:
  ```css
  body.is-hideout .hideout-dock .dock-btn { ... }
  body.is-hideout .hideout-dock .dummy-mode-wrap { ... }
  body.is-hideout .hideout-dock .dummy-mode-btn { ... }
  ```
  None of those three class names exist anywhere in `index.html` or `scripts/horde_game.js`. `index.html:78–119` uses `.hideout-dock-stations`, `.hd-btn`, `.hideout-dummy-bar`, `.hd-dummy-pill`, and `.hd-dummy-reset`. Furthermore, `horde.css:8919` actually *increased* `#hideout-dock` vertical padding (`4px 10px` at `L6306` → `6px 10px` at `L8919`) and tightened `max-width` to `min(1240px, 97vw)` with `flex-wrap: nowrap` (`L6308, L6323, L6340`), while leaving `.hd-btn`, `.hd-dummy-pill`, and `.hd-dummy-reset` untouched.
- **Why**: The baseline `Reset DPS` right-edge clipping at `1280×720` (`ORIGINAL_REQUEST.md` Follow-up) is NOT fixed by `horde.css:8916–8935`.
- **Suggestion**: Replace lines `8916–8935` with selectors targeting the real classes (`body.is-hideout .hideout-dock`, `.hideout-dock-stations`, `.hd-btn`, `.hd-btn kbd`, `.hideout-dummy-bar`, `.hd-dummy-pill`, `.hd-dummy-reset`) with tighter padding/font-size/gap (e.g., `padding: 4px 8px`, `.hd-btn { padding: 3px 6px; font-size: 0.69rem; gap: 3px; }`, `.hd-dummy-pill, .hd-dummy-reset { padding: 2px 5px; font-size: 0.64rem; }`) so the entire bar stays well under `1240px` at `1280×720`.

### [Major] Finding 2 — 6 of 8 `.mkw-*` keyword classes used in `MAP_MODS_V2.richDesc` are undefined in `horde.css`
- **Where**: `scripts/content_catalog.js:2593–2944` vs `horde.css:9179–9185`
- **What**: `MAP_MODS_V2` `richDesc` uses `.mkw-num`, `.mkw-fire`, `.mkw-ice`, `.mkw-poison`, `.mkw-blood`, `.mkw-horde`, `.mkw-gold`, `.mkw-gem`. However, `horde.css:9179–9185` only defines `.mkw-dmg`, `.mkw-warn`, `.mkw-boss`, `.mkw-loot`, `.mkw-gem`, `.mkw-xp`, `.mkw-gold` (and defines no base `.mkw` style).
- **Why**: 11 of 14 Astrolabe affix cards render keyword spans (`.mkw-num`, `.mkw-fire`, `.mkw-ice`, `.mkw-poison`, `.mkw-blood`, `.mkw-horde`) as unstyled plain text, violating the rich colored keyword card requirement (`SCOPE.md` Deliverable 6).
- **Suggestion**: Add `.mkw`, `.mkw-num`, `.mkw-fire`, `.mkw-ice`, `.mkw-poison`, `.mkw-blood`, and `.mkw-horde` rules to `horde.css:9179+`.

### [Major] Finding 3 — `.tile-ilvl` CSS cascade overrides `.ilvl-t1..t4` tier backgrounds & borders on Backpack tiles
- **Where**: `scripts/horde_game.js:15298` and `horde.css:8953–8999`
- **What**: In `renderGearModal`, `.bag-tile` renders `<span class="tile-ilvl ${this.getIlvlTierClass(iLvlVal)}">` (`L15298`). In `horde.css`, `.ilvl-t1..t4` are defined at `L8953–8976` (specificity `(0,1,0)`), and `.tile-ilvl` is defined *after* them at `L8986–8999` (also `(0,1,0)`) with shorthand `border: 1px solid rgba(148, 163, 184, 0.5);` and `background: rgba(9, 12, 20, 0.92);`.
- **Why**: In CSS, shorthand `background:` and `border:` in `.tile-ilvl` reset the tier-specific `background`, `background-image` (`.ilvl-t4` gold gradient), and `border-color` for all 4 `iLvl` tiers in the Backpack view.
- **Suggestion**: Move `.tile-ilvl` above `.ilvl-t1..t4` (or only set positioning/font properties in `.tile-ilvl` and add `ilvl-chip` class on `L15298` before `getIlvlTierClass`).

### [Major] Finding 4 — Astrolabe affix cards & `#hud-active-affixes` render an empty generic socket frame instead of per-modifier emblems
- **Where**: `scripts/horde_game.js:16261–16266` (`renderMapsModal`) and `scripts/horde_game.js:17036–17039` (`updateHud`)
- **What**: Both locations compute:
  ```js
  const socketImg = (ContentCatalog?.V070_ASSETS?.hud?.active_affixes_frame?.fallbackSrc) || "img/ui/v3/hud_hex_socket.png";
  ```
  and render `<img src="${socketImg}" alt="" />` with NO `m.svgIcon` (`IconLibrary` SVG) or `emblemIdx` overlay. Moreover, `V070_ASSETS.map` and `V070_ASSETS.hud` do not exist (`content_catalog.js:122` uses `V070_ASSETS.ui.map_mods_emblems_sheet`).
- **Why**: Every single one of the 14 affix cards in Astrolabe and every chip in `#hud-active-affixes` displays the exact same empty `hud_hex_socket.png` ring, giving zero visual differentiation per modifier (contrary to `SCOPE.md` Deliverable 6 and `worker_assets_a/handoff.md:105` recommending `IconLibrary` `m.svgIcon` inside `hud_hex_socket.png` until `map_mods_emblems_sheet.png` is generated).
- **Suggestion**: Reference `ContentCatalog.V070_ASSETS.ui.map_mods_emblems_sheet.fallbackSrc` and overlay `${this.ico(m.svgIcon || "warning", { size: 13, color: m.color })}` inside `.map-mod-emblem` and `.hud-affix-emblem` (with `position: relative` / centered SVG over the socket frame).

### [Minor] Finding 5 — Dead non-existent fallback paths in `scripts/horde_game.js`
- **Where**: `scripts/horde_game.js:16261` (`"img/ui/v3/hud_panel_frame.png"`) and `scripts/horde_game.js:16698` (`"img/icons/v2/weapons/sword.png"`)
- **What**: Neither `img/ui/v3/hud_panel_frame.png` nor `img/icons/v2/weapons/sword.png` exists on disk. While `m.bgArt` and `slotFallbacks` currently mask them, any future mod without `bgArt` or missing slot key would trigger a 404. Also `L16261` reads non-existent `V070_ASSETS?.map?.affix_bg_cards`.
- **Suggestion**: Replace with `"img/ui/v3/power_bg_shadow.png"` (or `V070_ASSETS?.ui?.mod_bg_treasure?.fallbackSrc`) and `"img/icons/v2/swords/sword_1.png"`.

### [Minor] Finding 6 — Gamble header leaks English `"Pity: X/180"` despite `"cichy soft-pity"` spec
- **Where**: `scripts/horde_game.js:16691`
- **What**: `renderVendorModal` displays `Pity: ${eng.gamblePityCount}/180` when `gamblePityCount >= 100`.
- **Why**: `SCOPE.md` Deliverable 4 specifies "**silent** soft-pity starting at roll `160`", and `"Pity"` is unlocalized English jargon (`AGENTS.md` Rule 3).
- **Suggestion**: Remove the visible `Pity: .../180` counter from the Gamble subtitle (keep it silent in engine state).

### [Minor] Finding 7 — `.map-mod-top` missing `justify-content: space-between` / title styling
- **Where**: `horde.css:9147–9154` vs `horde.css:5675–5685`
- **What**: `.map-mod-head` (`L5675`) had `justify-content: space-between` and `.map-mod-head strong { font-size: 0.84rem; color: var(--mcol, #f8fafc); }`. The new `.map-mod-top` (`L9147`) omitted `justify-content: space-between` and `strong` / `.map-mod-cat` styling, so `.btn-lock-mod` sits right next to the title unless pushed right (`margin-left: auto`), and `.map-mod-top strong` lacks `color: var(--mcol)`.
- **Suggestion**: Add `margin-left: auto` on `.map-mod-top .btn-lock-mod`, style `.map-mod-cat` as a compact theme pill, and add `.map-mod-top strong { font-size: 0.84rem; color: var(--mcol, #f8fafc); }`.

---

## Verified Claims

| Claim / Requirement | Verification Method | Result |
|---|---|---|
| `GAME_VERSION = "v0.7.0"` & `#hud-version` | `view_file` (`horde_game.js:18, 17071`, `index.html:69`) + Node DOM check | **PASS** |
| `epic_chime` in `scripts/audio_engine.js` + strict `.wav` checks | `view_file` (`audio_engine.js:101, 1625–1647`), `node -e` `play("epic_chime")`, `npm test` | **PASS** |
| Batch A `V070_ASSETS` (5 UI entries, safe existing fallbacks, 0 404s) | `view_file` (`content_catalog.js:122–183`) + `node -e` `fs.existsSync` on all 12 fallback paths | **PASS** |
| Bug #1 & Gamble UI (`.btn-gamble`, shake, `.gamble-result`, PoE tooltip, `Załóż`/`Sprzedaj`) | `view_file` (`horde_game.js:16687–16821`, `horde.css:9214–9361`) | **PASS** (Minor Finding 6 on `"Pity"` text) |
| Bug #2 & Astrolabe (`.is-locked`, `.map-mod-top`, Atlas Circles I–IV + V+, Atlas Seals, 14 cards) | `view_file` (`horde_game.js:16111–16412`, `content_catalog.js:2579–2956`, `horde.css:9002–9211`) | **FAIL** (Major Findings 2 & 4, Minor Finding 7) |
| Bug #3 & `iLvl` 4 views (`renderStashModal` `itemLevel`/`.stash-item-meta`/tooltip, `.pd-slot`, `.bag-tile`, Vendor) | `view_file` (`horde_game.js:15054–15301, 16417–16725`, `horde.css:8938–8999, 5826–5843`) | **FAIL** (Major Finding 3 on `.tile-ilvl` cascade) |
| `#hud-active-affixes` (`x <= 268`, no overlap with Boss bar `x=280` / Breach `x=455`) & 50 DOM Contract IDs | `view_file` (`horde_game.js:10767, 12455, 17025–17045`, `horde.css:8863–8913`) + Node check (`50/50` IDs) | **PASS** (layout geometry verified; shares Major Finding 4 for blank socket icon) |
| `#hideout-dock` 1280×720 fix in `horde.css` | `view_file` (`horde.css:6297–6352, 8916–8935`, `index.html:77–120`) | **FAIL** (Major Finding 1 — dead selectors) |
| 100% Polish UI without PoE jargon, `0` `ctx.shadowBlur`/`ctx.filter`, `node -c` + `npm test` | `grep_search` + `run_command` (`node -c` + `npm test` -> 10/10 pass, 0 fail) | **PASS** |

---

## 1. Observation
- `node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js && npm test` exited `0`: `# tests 10, # pass 10, # fail 0`.
- `node -e` checking `index.html` confirmed `50/50` required DOM IDs present (`Missing: []`) and `#hud-version` text `v0.7.0`.
- `node -e` checking `V070_ASSETS.ui` confirmed all 5 `fallbackSrc` and all 7 `slotFallbacks` PNGs exist on disk (`true` for all 12).
- `node -e` static path scan across `horde.css`, `index.html`, `scripts/horde_game.js`, `scripts/content_catalog.js` found `0` missing paths in `horde.css` and `index.html`, and 2 dead fallback paths in `scripts/horde_game.js`: `img/ui/v3/hud_panel_frame.png` (`L16261`) and `img/icons/v2/weapons/sword.png` (`L16698`).
- `grep_search` for `shadowBlur|ctx\.filter` in `scripts/` returned `0` active assignments in `scripts/horde_game.js` (comments only).
- `grep_search` for `dock-btn|dummy-mode-wrap|dummy-mode-btn` matched ONLY `horde.css:8922, 8928, 8932` and `0` matches in `index.html` or `scripts/horde_game.js`.
- `grep_search` for `mkw-` returned 8 distinct classes in `scripts/content_catalog.js` (`mkw-num`, `mkw-fire`, `mkw-ice`, `mkw-poison`, `mkw-blood`, `mkw-horde`, `mkw-gold`, `mkw-gem`) vs 7 classes in `horde.css:9179–9185` (`mkw-dmg`, `mkw-warn`, `mkw-boss`, `mkw-loot`, `mkw-gem`, `mkw-xp`, `mkw-gold`).

## 2. Logic Chain
1. Because `horde.css:8922–8935` targets `.dock-btn`, `.dummy-mode-wrap`, and `.dummy-mode-btn` which do not exist in `index.html:77–120` (`.hd-btn`, `.hideout-dummy-bar`, `.hd-dummy-pill`, `.hd-dummy-reset`), and `horde.css:8916–8920` narrows `max-width` to `min(1240px, 97vw)` with `flex-wrap: nowrap`, the `#hideout-dock` compaction fix is a no-op on buttons/pills and `Reset DPS` remains uncompacted at `1280×720`.
2. Because `horde.css:9179–9185` omits 6 of the 8 `.mkw-*` classes emitted by `MAP_MODS_V2.richDesc` (`scripts/content_catalog.js:2593–2944`), keyword highlights on 11 of 14 Astrolabe cards fail to render colored emphasis.
3. Because `.tile-ilvl` (`horde.css:8986–8999`) follows `.ilvl-t1..t4` (`L8953–8976`) at equal `(0,1,0)` specificity and declares `border:` and `background:` shorthands without `.ilvl-chip` or higher specificity, all 4 `iLvl` color tiers lose their tier backgrounds and borders in `.bag-tile` (`scripts/horde_game.js:15298`).
4. Because `renderMapsModal` (`L16262, L16266`) and `updateHud` (`L17036, L17039`) render only `hud_hex_socket.png` with no `m.svgIcon` icon overlay and query non-existent `V070_ASSETS.map` / `V070_ASSETS.hud`, all 14 Astrolabe cards and `#hud-active-affixes` badges show identical blank sockets.

## 3. Caveats
- No Chromium/Chrome binary is installed in the local shell (`which google-chrome chromium chromium-browser` exited `1`), so live `1280×720` computed bounding-box measurement in a browser was not performed; layout claims are proven via direct CSS/DOM selector inspection and coordinate math (`CANVAS_W = 1280`, Boss bar `frameX = 280`, Breach banner `bx = 455`, `#hud-active-affixes` `left: 12px; max-width: 256px` → `x <= 268`).
- Scope of this review was Deliverables 1 & 6 (`worker_m1` UI/CSS/HTML/Audio/Assets); combat math/engine logic (`Deliverables 2–5`) was outside `reviewer_m1_2`'s scope.

## 4. Conclusion
**Verdict: REQUEST_CHANGES.**
Fix the 4 Major issues (`horde.css:8916–8935` real `#hideout-dock` selectors; `horde.css:9179–9185` missing `.mkw-*` classes; `horde.css:8986–8999` `.tile-ilvl` cascade over `.ilvl-t1..t4`; `scripts/horde_game.js:16261–16266, 17036–17039` per-mod `m.svgIcon` emblem + `V070_ASSETS.ui` references) and 3 Minor issues (`hud_panel_frame.png` / `weapons/sword.png` dead fallbacks at `L16261, L16698`; silent soft-pity text `Pity:` at `L16691`; `.map-mod-top` alignment/header styling at `horde.css:9147`).

## 5. Verification Method
After applying fixes, independently verify with:
1. Syntax & test suite:
   ```bash
   node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js && npm test
   ```
2. CSS/DOM selector & keyword parity check:
   ```bash
   node -e '
   const fs = require("fs");
   const css = fs.readFileSync("horde.css", "utf8");
   const C = require("./scripts/content_catalog.js");
   for (const cls of ["mkw-num","mkw-fire","mkw-ice","mkw-poison","mkw-blood","mkw-horde","mkw-gold","mkw-gem"]) {
     if (!css.includes("." + cls)) throw new Error("Missing CSS ." + cls);
   }
   for (const sel of [".hd-btn", ".hd-dummy-pill", ".hd-dummy-reset"]) {
     if (!css.includes(sel)) throw new Error("Missing dock selector " + sel);
   }
   console.log("CSS & mkw parity OK");
   '
   ```
3. Inspect `#hideout-dock` bounding rect (`right <= 1280` and `Reset DPS` visible without clipping) in Chrome DevTools at `1280×720`.
