# Scope: Milestone M1 — Phase 1 (Balance, Economy, Atlas 11+, Bugfixes #1–4, #7, `#hideout-dock`, Batch A PNGs)

## Authoritative Reference Files (MUST PASS TO EVERY SUBAGENT)
- `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/ORIGINAL_REQUEST.md`
- `/home/sodol/.gemini/antigravity/brain/978be792-f024-494e-b021-6960fce1c08e/implementation_plan_v0_7_0.md`
- `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/AGENTS.md`
- `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/teamwork_explorer_survey_1/handoff.md`
- `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/teamwork_explorer_survey_3/handoff.md`

## Detailed Deliverables

### 1. Versioning & Audio Fix
- Set `GAME_VERSION = "v0.7.0"` in `scripts/horde_game.js` and update `#hud-version` in `index.html` to `v0.7.0`.
- Fix `epic_chime` in `scripts/audio_engine.js` (map via `EVENT_ALIASES` to an existing valid `.wav`-backed profile like `empowered_drop` or `spell_proc_epic` so `tests/audio_engine.test.cjs` strict `.wav` checks pass 100%).

### 2. Death Explosions Nerf, Chain Lock, Reactions Buff & Bug #7 (`recordDamage`)
- In `handleEnemyDeath` (`scripts/horde_game.js:7224+`):
  - Replace `activeSupTier` sum with `maxSupTier` (`Math.max(...)` across socketed support gems).
  - Add shared chain guard: all 4 death explosions pass `{ ..., isDeathExplosion: true, allowCrit: false }`; return early if `lastOpts.isDeathExplosion` is true; remove `applyChill`, `applyBleed`, `applyBurn` from death explosions.
  - Record `enemy.lastReactionAt = this.time` (initialized to `-99` in `spawnEnemy`) and `enemy.lastReactionId` in `tryTriggerElementalReactions` when a reaction fires.
  - `eff_ice_boom`: `4% + 1.2% * T` HP (5.2%–10%), cap `1.0 * SP`, radius `135px`, no crit. If `enemy` suffered *frost_shatter* or *frozen_chains* (or `lastReactionAt <= 2.5s`), `+60% DMG`, `+25px` radius, floating text `💥 REAKCYJNA DETONACJA!`.
  - `eff_blood_boom`: `4% + 1.1% * T` HP (5.1%–9.5%), cap `1.0 * ATK`, radius `130px`, no crit. If `enemy` suffered *open_vein* or *blood_storm* (or `lastReactionAt <= 2.5s`), `+60% DMG`, `+25px` radius, floating text `💥 REAKCYJNA DETONACJA!`.
  - `corpse_explosion_30`: `5.5% HP * pScale`, cap `1.05 * max(ATK, SP) * pScale`, radius `125px * (st.aoeMult || 1)`, no crit. If enemy had `>= 2` distinct active statuses at death, upgrade to `9% HP * pScale`, cap `1.5 * max(ATK, SP) * pScale`.
  - `death_detonation`: `6.5% HP`, cap `1.15 * max(ATK, SP)`, radius `115px`, no crit. If `enemy` suffered *hellfire_burst* or *acid_detonation* (or `lastReactionAt <= 2.5s`), `+55% DMG`.
  - Buff 6 Elemental Reactions by `+25%` (`frost_shatter` `1.10×`, `hellfire_burst` `1.35×`, `open_vein` `1.05×`, `blood_storm` `0.85× ×3`, `acid_detonation` `0.28×/stack`, `frozen_chains` +25% potency/duration). Sync `ELEMENTAL_REACTIONS` in `content_catalog.js` and `computeBuildDpsReport` in `horde_game.js`.
  - Sync all Polish descriptions (`RUNES`, `ITEM_POWERS`, `WEAPON_TRAITS`, `_resolveSourceOrigin`, `_computeSpellMath`, `computeBuildDpsReport`).
- **Bug #7:** In `damageEnemy`, capture `prevHp = enemy.hp` and `prevEs = enemy.es || 0` before applying damage; for non-dummy enemies pass `effectiveDmg = Math.max(0, Math.min(dmg, prevHp + prevEs))` to `this.damageWindow.push(...)` and `this.recordDamage(effectiveDmg, opts)`.

### 3. `del_orbit` & `orbit_blades` Rework
- Track `slotIdx` / `ownerSlotId` on `spellSlots` and `this.orbitals`.
- `del_orbit`: `3` orbs (`T1–T2`) / `4` orbs (`T3–T5`), with `del_multi` capped at `5` orbs.
- `orbit_blades`: `T1: 3`, `T2–T3: 4`, `T4: 5`, `T5: 6` (with `del_orbit`: `+1` blade & `+15%` spin speed, hard cap `6`).
- Global orbital cap across `tryCastSpellSlot` AND `orbiting_blades_proc` (`L3669`): **`12`** (down from `24`).
- Refresh-on-Recast: recasting the same slot refreshes duration & stats of that slot's active orbitals (keeping smooth angle phase) and triggers a one-time **Impuls Odnowienia** (`0.35 * rawDmg` AoE around hero).
- Shared per-slot ICD (`orbitSlotHitCd` per slot→enemy): `0.25s` (`del_orbit`) / `0.22s` (`orbit_blades`).
- Damage & duration: `del_orbit` `0.28 * rawDmg`, `3.6s`; `orbit_blades` `0.40 * rawDmg`, `3.6s` (`+0.8s` at T3).
- Synchronize `_computeSpellMath` 1:1 and update `RUNES.del_orbit` & `SKILL_TIER_PERKS.orbit_blades` descriptions.

### 4. Economy, Gem Drop `mLvl` Curve, Zdzisław Prices, Contracts & Gamble
- Implement `getGemDropMLvlMul(mLvl)` (`0.34×` at `mLvl 1` → `0.42×` at `mLvl 25` → `1.00×` at `mLvl 50` → `1.18×` at `mLvl 75` → `1.35×` at `mLvl 100`) and apply it to mob kills, Breaches, Physical Events, and Boss repeat drops.
- Boss `firstClear` guaranteed gem ONLY on milestone tiers `1, 3, 5, 10, 15, 20` (Map 1 starter pity preserved).
- Zdzisław below `Lv 25`: max **1** Gem slot (`>= Lv 25`: 2 slots).
- **Zdzisław Gem Prices:** Unify `getBaseMapGold` reference (`this.getBaseMapGold(playerLvl)`) and price Support Gems at `~2.2–2.8× baseMapGold` (e.g. `2.5×`, slightly higher for T2) and Skill Gems at `~3.0–3.5× baseMapGold` (e.g. `3.25×`, slightly higher for T2) — so 1 gem requires ~1 full Nightmare map or 2–3 Normal maps.
- **Contracts (`BOUNTY_CONTRACTS`):** Keep `gemCount: 1` ONLY on the 3 hardest contracts (`bounty_boss_hunter`, `bounty_flawless_modded`, `bounty_horde_cleaner` — keeping `gemRewards >= 3` for `content_catalog.test.cjs:967`); replace the other 2 gem rewards (`bounty_event_master`, `bounty_shock_burn`) with Gold/Empowered relic rewards.
- **Main Shop & Gamble:**
  - Main Shop: `0%` Legendary (`noLegendary: true`).
  - Gamble (`gambleVendorSlot`): `0.60%` Legendary (`0.006`) + silent soft-pity starting at roll `160` (`+0.25%` per roll, persisted as `gamblePityCount` in save/load and reset on Legendary), `4.20%` Epic (`0.042`), `52.20%` Rare (`0.522`), `43.00%` Common; Empowered `5.0%` on Rare/Epic, `14.0%` on Legendary; `0%` Boss Uniques.

### 5. Flattened Curves, Atlas 11+ & Bug #4
- `RARITIES.mult`: `1.00 / 1.18 / 1.38 / 1.65`.
- `generateItem` & `generateBossUniqueItem`: `scale = (1 + d * 0.026) * Math.pow(1.0068, d) * rar.mult`; `reqLevel` capped at `50`, `itemLevel` uncapped past 55 (e.g. up to 150+).
- `scaleEnemy`: Base Normal HP `96`, Boss `2700`, `hpScale = (1 + d * 0.048) * Math.pow(1.0155, d)`, `dmgScale = (1 + d * 0.029) * Math.pow(1.0075, d)`.
- XP curve: `xpToNext = Math.round(5200 + lvl * 950 + Math.pow(lvl, 1.92) * 46)` (synced in `content_catalog.js` & `horde_game.js`), base mob XP `16` (scaled proportionally for magic/rare/boss), `DIFFICULTIES.xpMul`: `1.0 / 1.25 / 1.50`.
- Remove `Math.min(10, maxT)` (`L15932`) and ALL **7** `55` caps (`content_catalog.js:3409`, `horde_game.js:94, 652, 653, 875, 4536, 7895`).
- **Atlas Circles & Atlas Seals:** Group tiers in `renderMapsModal` into Circles (I: 1–5, II: 6–10, III: 11–15, IV: 16–20, V+: stepper + `.is-endgame-tier`). Completing T5, T10, T15, T20, T25 awards permanent **Pieczęć Atlasu** (`+5%` gem drop chance, `+4%` Empowered chance per seal, max 5 seals).
- **Bug #4 (`computeBuildDpsReport`):** Fix Boss HP formula to use `scaleEnemy`'s `hpScale` at `mLvl(selTier, diff.id) + 2`, `diff.hpMul`, and `MAP_MODS_V2` `effects.enemyHpMul`.

### 6. Batch A PNGs + Bugs #1, #2, #3 + `#hideout-dock` 1280px + UI Enhancements
- **Batch A PNGs (5 files in `img/ui/v3/`):**
  1. `gamble_plaque_frame.png` (gothic forged plaque frame, clean alpha)
  2. `gamble_slots_sheet.png` (7×1 horizontal sprite sheet of 7 mysterious slot icons, clean alpha)
  3. `map_mods_emblems_sheet.png` (7×2 grid of 14 distinct map modifier emblems, clean alpha)
  4. `mod_bg_treasure.png` (rich hand-painted background for Treasure law cards)
  5. `minimap_frame.png` (gothic forged radar frame for top-right minimap, clean alpha)
  - Register cleanly in `ContentCatalog.V070_ASSETS` (do NOT break `tests/content_catalog.test.cjs` `V055_ASSETS` / `NANO_BANANA_SWAP_LIST` assertions; add test coverage for `V070_ASSETS`). If `generate_image` hits `429 RESOURCE_EXHAUSTED`, use safe sprite fallback from existing `img/` assets and log exact `TODO(NANO_BANANA_SWAP)` entries!
- **Bug #1 & Gamble UI:** Style `.btn-gamble` using `gamble_plaque_frame.png` + `gamble_slots_sheet.png` + `coins.png`, roll shake animation, `.gamble-result` banner with `attachTooltipEvents` PoE tooltip + `Załóż` & `Sprzedaj` buttons.
- **Bug #2 & Astrolabe 14 Affix Cards:** Fix `.is-locked`/`.map-mod-top` mismatch in `horde.css` & `renderMapsModal`; render 14 colorful cards across 4 visual themes (*Kataklizm*, *Środowisko*, *Klątwa Hordy*, *Prawo Skarbów* — preserving `category: "environment"|"horde"|"treasure"` for tests!) with `map_mods_emblems_sheet.png`, `.mkw-*` keyword pills, and Risk vs Reward pills.
- **Bug #3 & `iLvl` in 4 Views:** Fix `renderStashModal` (`itemLevel`, `.stash-item-meta`, `attachTooltipEvents`); add unified `.ilvl-chip` color tiers (`1–19`, `20–39`, `40–54`, `55+`) and `iLvl` badges in `.pd-slot` (`bottom: 22px; right: 4px`), `.bag-tile` (`bottom: 3px; left: 3px` + `🔒${reqLvl}`), Vendor, and Stash.
- **HUD Active Affix Shield:** Render miniature active affix emblems under `#hud-biome` (`x <= 268` so zero overlap with Boss bar or Breach banner), preserving all 46 DOM Contract IDs in `index.html`.
- **`#hideout-dock` 1280×720 Fix:** Compress padding/gap in `horde.css` for `#hideout-dock` so `Reset DPS` fits completely inside `1280px` without right-edge clipping.

### 7. Test Updates for Phase 1
- Update affected Phase 1 assertions in `tests/horde_game.test.cjs` (`GAME_VERSION = "v0.7.0"`, `L475` flattened `dmgScale`, `L1362`/`L1572` `<Lv 25` 1 gem slot, `L1600` gamble Legendary soft-pity/0.60%) and add new unit tests covering explosions nerf/Reactive Detonation, `recordDamage` effectiveDmg, `del_orbit` Refresh-on-Recast + ICD + cap 12, gem drop `mLvl` curve, Zdzisław gem prices, Atlas 11+ & Seals, and `computeBuildDpsReport` Boss HP!
- Verify `node -c` on all edited `.js` files and `npm test` 100% PASS.
