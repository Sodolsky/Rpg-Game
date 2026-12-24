# Project: Horda Podziemi v0.7.0 — „Wielki Rebalans, Taktyczne Areny 3×, 25 Ról Mobów i Atlas 11+”

## Architecture
- **Frontend Stack:** Vanilla JS (ES6+ / IIFE + CommonJS dual export for Node tests), HTML5 Canvas 2.5D (`1280×720` viewport, `CAMERA_ZOOM = 0.76`), Gothic Dark Fantasy CSS (`horde.css`), Web Audio API + custom 44.1kHz 16-bit PCM `.wav` (`scripts/audio_engine.js`).
- **Module Boundaries (`AGENTS.md`):**
  - `scripts/content_catalog.js` (Role C): Declarative data catalog — `V070_ASSETS`, `V070_SWAP_LIST`, `ENEMY_ROLES`, `EXPANSION_ENEMIES` (25 tactical roles across 5 biomes), `MAP_MODS_V2` (themes, richDesc, emblems, risk/reward pills), `ELEMENTAL_REACTIONS`, `BOUNTY_CONTRACTS`, `ECONOMY_V06`/`ECONOMY_V07`, `getMapMonsterLevel`, `getXpToNextLevel`, `OBSTACLE_TEMPLATES`.
  - `scripts/audio_engine.js` (Role D): SFX profiles & aliases (`epic_chime`, `pinball_stun`, `cage_warn`, `cage_shatter`, `morale_break`, `legendary_boom`, `empowered_drop`, 6 BGM tracks). Zero legacy `.ogg`/`.mp3`.
  - `scripts/horde_game.js`:
    - `HordeEngine` (Role A): Combat math, explosions, reactions, `del_orbit`/`orbit_blades`, `recordDamage`, gem drop `mLvl` curve, Zdzisław shop/gamble/gem prices, Atlas 11+ & Seals, `3420×1860` arena, hard obstacles + sliding/raycast collision, smart spawn, 25-role tactical AI (`roller`, `cage_architect`, `commander`, `specialist`, `pressure`).
    - `HordeRenderer` & `HordeApp` (Role B): `CanvasPattern` 3-layer arena, frustum culling, Minimap `[TAB]`, 360° edge indicators, 2–2.5× animated PNG map affixes & totems (0 `ctx.shadowBlur`, 0 `ctx.filter`, Zero Geometry), Gamble UI, `iLvl` 4 views, Stash tooltip/meta, Astrolabe Atlas Circles + 14 colorful affix cards, HUD Active Affix Shield.
  - `index.html` & `horde.css` (Role B): DOM Contract (46 IDs preserved), `.btn-gamble` + `.gamble-result`, `.ilvl-chip`, `.is-locked`/`.map-mod-top`, `.stash-item-meta`, `#hideout-dock` 1280×720 padding/gap fix, `.hud-toast-layer` combat offset for minimap, Active Affix Shield, Minimap/TAB styles.
  - `tests/*.test.cjs` & `tests/balance_sim.cjs`: Unit/regression tests & multi-seed balance simulation.

## Code Layout
- `scripts/content_catalog.js` — Data definitions & asset manifests
- `scripts/audio_engine.js` — Audio SFX & BGM engine
- `scripts/horde_game.js` — Game engine, Canvas renderer, and UI app
- `index.html` — Main game page (46 DOM Contract IDs)
- `horde.css` — Dark Fantasy Gothic styles
- `img/ui/v3/`, `img/vfx/v3/`, `img/props/v3/`, `img/enemies/v2/`, `img/backgrounds/v2/` — PNG assets
- `tests/horde_game.test.cjs`, `tests/content_catalog.test.cjs`, `tests/audio_engine.test.cjs`, `tests/balance_sim.cjs` — Tests & simulation
- `ROADMAP.md` — Handoff Log & `TODO(NANO_BANANA_SWAP)` asset tracker

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---|---|---|---|
| 1 | Death Explosion Nerf & Chain Lock | Reduce `eff_ice_boom`, `eff_blood_boom`, `corpse_explosion_30`, `death_detonation` (-69% to -90%), add `isDeathExplosion: true`, `allowCrit: false`, shared chain guard, `maxSupTier`, remove status spreading from death explosions | M1 | ORIGINAL_REQUEST R1, Plan §2A |
| 2 | Elemental Reactions Buff & Reactive Detonation | Buff 6 reactions by +25%, record `enemy.lastReactionAt`, trigger Reactive Detonation (+60%/+55% in <=2.5s window; `corpse_explosion_30` >=2 statuses bonus) | M1 | ORIGINAL_REQUEST R1, Plan §2A |
| 3 | Bug #7: `recordDamage` Effective Damage | Cap `damageEnemy` logged damage at `Math.min(dmg, prevHp + prevEs)` for non-dummy targets | M1 | ORIGINAL_REQUEST R4, Plan §1 #7 |
| 4 | `del_orbit` & `orbit_blades` Rework | Per-slot ownership, Refresh-on-Recast + Renewal Pulse (`0.35× rawDmg`), global cap `12` (incl. `orbiting_blades_proc`), shared per-slot ICD (`0.25s`/`0.22s`), new multipliers (`0.28×`/`0.40×`), sync `_computeSpellMath` | M1 | ORIGINAL_REQUEST R1, Plan §2B |
| 5 | Gem Drop `mLvl` Curve & Leak Sealing | `getGemDropMLvlMul(mLvl)` (0.34× mLvl1 → 1.00× mLvl50 → 1.35× mLvl100) across mobs/breaches/events/bosses; firstClear milestones T1/T3/T5/T10/T15/T20; 1 gem slot at Zdzisław below Lv25; gem rewards on only top 3 Contracts | M1 | ORIGINAL_REQUEST R1, Plan §3B |
| 6 | High Zdzisław Gem Prices | Unify `baseMapGold` reference and price Support Gems at `~2.2–2.8× baseMapGold` and Skill Gems at `~3.0–3.5× baseMapGold` (~1 full Nightmare map or 2–3 Normal maps) | M1 | ORIGINAL_REQUEST R1 |
| 7 | New Gamble & Main Shop Rarity | Main shop `0%` Legendary; Gamble `0.60%` Legendary + silent soft-pity from roll 160 (`+0.25%/roll`, persisted), `4.20%` Epic, `52.20%` Rare, `43.00%` Common, Empowered `5%`/`14%` | M1 | ORIGINAL_REQUEST R1, Plan §3A |
| 8 | Flattened `iLvl`/`mLvl`/XP Curves & Atlas 11+ | Flatten `RARITIES.mult` (`1.00/1.18/1.38/1.65`), `iLvl` & `mLvl` HP/dmg curves, XP curve (`5200+lvl*950+lvl^1.92*46`), `diff.xpMul`; remove `Math.min(10, maxT)` & ALL 7 `55` caps; Atlas Circles (I–IV + V+ stepper) + Atlas Circle Seal (T5/10/15/20/25: +5% gem, +4% empowered, max 5) | M1 | ORIGINAL_REQUEST R1, Plan §3C |
| 9 | Bug #4: `computeBuildDpsReport` Boss HP Fix | Fix `computeBuildDpsReport` to use `scaleEnemy` `hpScale` at `mLvl(selTier, diff)+2`, `diff.hpMul`, and `MAP_MODS_V2` `effects.enemyHpMul` | M1 | ORIGINAL_REQUEST R4, Plan §1 #4 |
| 10 | Bug #1–#3, `epic_chime` & `#hideout-dock` 1280px Fix | Fix `.btn-gamble` + `.gamble-result` (PoE tooltip + `Załóż`/`Sprzedaj` + `epic_chime`), `.is-locked`/`.map-mod-top`, `renderStashModal` (`itemLevel`, `.stash-item-meta`, tooltip), and `#hideout-dock` padding/gap at 1280×720 | M1 | ORIGINAL_REQUEST R4, Follow-up |
| 11 | Batch A PNGs + `iLvl` 4 Views + Astrolabe 14 Cards + HUD Affix Shield | Generate Batch A (5 PNGs w/ clean alpha or fallback); add `iLvl` badges in `.pd-slot`, `.bag-tile` (`🔒{reqLvl}`), Vendor, Stash (`.ilvl-chip`); 14 colorful affix cards (4 themes, `.mkw-*`, Risk vs Reward); HUD Active Affix Shield under `#hud-biome` | M1 | ORIGINAL_REQUEST R4, Plan §6, §7A |
| 12 | Batch B PNGs + Arena `3420×1860` & 3-Layer Renderer | Generate Batch B (13 PNGs w/ clean alpha or fallback); `WORLD_W=3420, WORLD_H=1860, ARENA_BOX={90..3330,380..1760}`, `CAMERA_ZOOM=0.76`, hero center Y `1070`; 3-layer renderer (wall panorama, `512×512` `CanvasPattern` floor, biome medallion) + frustum culling | M2 | ORIGINAL_REQUEST R2, Plan §4, §7B |
| 13 | Hard Obstacles & Smart Spawn + `aliveCap` | 4–5 obstacle layouts/biome (`>=260px` clearance, >=1 barrel preserved), circle-sliding + tangent steering for hero/enemies, projectile/laser/solar_pylon obstacle blocking; configurable `aliveCap` (`30–34`); `85%` obstacle-safe Rifts + `15%` camera-edge spawns | M2 | ORIGINAL_REQUEST R2, Plan §4 |
| 14 | Minimap `[TAB]`, 360° Edge Arrows & Bug #6 `2–2.5×` Affix VFX | Top-right `196×112px` forged Minimap + `[TAB]` tactical overlay (`e.preventDefault()`, shift `.hud-toast-layer` in combat); 360° `drawEdgeIndicators` (incl. gems/Empowered/Uniques, `y>=184` right clamp); `2–2.5×` animated PNG map affixes & `drawTotems` (Zero Geometry) | M2 | ORIGINAL_REQUEST R2 & R4, Plan §4, §6.4 |
| 15 | Batch C & D PNGs + 25 Tactical Mob Roles across 5 Biomes | Generate Batch C+D PNGs w/ clean alpha or fallback; switch 5 biomes to 25 tactical roles: 5 Rollers (pillar ricochet + Pinball Stun `1.8s` `+50%` dmg), 5 Cage Architects (4-layer anti-softlock Jarvan cage, `75°` exit gate, destructible segments), 5 Commanders (`1.65×`, banner, aura, Morale Break `1.4s` stun + `+50%` gold/XP), 5 Specialists & 5 Executors (incl. Bug #5 `orbital_drone` true laser, `tomb_wraith` kiter, `magma_salamander` mortar, `blood_cultist` 3-fan + Commander heal, `plasma_tick` pull) + Audio SFX hooks | M3 | ORIGINAL_REQUEST R3 & R4, Plan §5, §7C-D |
| 16 | Phase 4 Audit, `v0.7.0` Tests, Balance Sim, `ROADMAP.md` & Browser Verification | Comprehensive audit of all plan items, `0` `ctx.shadowBlur`/`ctx.filter`, DOM Contract check, new `v0.7.0` tests + `npm test` 100% PASS, multi-seed `balance_sim.cjs`, `ROADMAP.md` Handoff Log + `TODO(NANO_BANANA_SWAP)` list, live browser verification at `1280×720` | M4 | ORIGINAL_REQUEST R5, Plan §8.4 |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|---|---|---|---|
| 1 | M1 — Phase 1: Balance, Economy, Atlas 11+, Bugfixes (#1–4, #7, #hideout-dock), Batch A UI | Features #1–#11 (`GAME_VERSION = "v0.7.0"`, Batch A PNGs, balance/economy/gamble/Atlas 11+ code, CSS/HTML/UI fixes, updated Phase 1 tests) | none | DONE (`npm test` 10/10 PASS, Gate Iteration 2 PASS) |
| 2 | M2 — Phase 2: Arena `3420×1860`, Obstacles, Minimap `[TAB]`, 360° Arrows, `2–2.5×` Affix VFX | Features #12–#14 (Batch B PNGs, 3-layer arena, frustum culling, obstacle layouts & collision, smart spawn, `aliveCap`, Minimap `[TAB]`, 360° arrows, Bug #6 animated affixes & `drawTotems`, updated Phase 2 tests) | M1 | IN_PROGRESS |
| 3 | M3 — Phase 3: 25 Tactical Mob Roles across 5 Biomes | Feature #15 (Batch C+D PNGs, `ENEMY_ROLES` + 25 biome mobs, Roller/Pinball Stun, Cage Architect 4-layer, Commander/Morale Break, Bug #5 `orbital_drone` laser + Wraith/Salamander/Cultist/Plasma Tick behaviors, SFX hooks, updated Phase 3 tests) | M2 | PLANNED |
| 4 | M4 — Phase 4: Full Audit, Tests, Balance Sim, `ROADMAP.md` & Live Browser Verification | Feature #16 (End-to-end audit vs `implementation_plan_v0_7_0.md`, multi-seed `balance_sim.cjs`, `node -c`, `npm test` 100% PASS, `ROADMAP.md` Handoff Log + `TODO(NANO_BANANA_SWAP)`, Chrome DevTools `1280×720` live verification) | M3 | PLANNED |

## Interface Contracts
- **Asset Registration (`scripts/content_catalog.js`):** Keep `V055_ASSETS` + `NANO_BANANA_SWAP_LIST` backwards-compatible with `tests/content_catalog.test.cjs`, and register `v0.7.0` Batch A–D PNGs cleanly in `V070_ASSETS` (with `needsNanoBanana: true` + `fallback` sprite path if quota `429` hit, and `V070_SWAP_LIST` helper) + update `tests/content_catalog.test.cjs` to validate every `V070_ASSETS` path on disk!
- **Audio Contract (`scripts/audio_engine.js`):** Every `EVENT_PROFILES` entry must have `fallbackDomId: null` and valid 44.1kHz 16-bit PCM `.wav` files in `img/audio/custom/`, or use `EVENT_ALIASES` mapping to existing profiles (`epic_chime`, `pinball_stun`, `cage_warn`, `cage_shatter`, `morale_break`).
- **DOM Contract (`index.html`):** All 46 required IDs from `AGENTS.md §4` must remain intact.
- **Zero Geometry & 60 FPS Contract (`scripts/horde_game.js`):** `0` `ctx.shadowBlur =` and `0` `ctx.filter =` assignments anywhere in `scripts/horde_game.js`.
- **Save/Load Backward Compatibility (`scripts/horde_game.js`):** New fields (`gamblePityCount`, `atlasSeals` / derived from `clearedTiers`, etc.) must serialize safely and default cleanly when loading older `localStorage` saves.
