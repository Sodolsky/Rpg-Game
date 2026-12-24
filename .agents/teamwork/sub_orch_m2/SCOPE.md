# Scope: Milestone M2 — Phase 2 (Arena 3420×1860, Hard Obstacles, Minimap [TAB], 360° Arrows, 2–2.5× Animated Affixes, Batch B Asset Fallbacks)

## Authoritative Reference Files
- `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/ORIGINAL_REQUEST.md`
- `/home/sodol/.gemini/antigravity/brain/978be792-f024-494e-b021-6960fce1c08e/implementation_plan_v0_7_0.md`
- `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/AGENTS.md`
- `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/teamwork_explorer_survey_2/handoff.md`
- `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/teamwork_explorer_survey_3/handoff.md`

## Detailed Deliverables
1. **Batch B Asset Registration (`scripts/content_catalog.js`):**
   - Register all 13 Batch B PNGs in `ContentCatalog.V070_ASSETS` (5 seamless biome floor tiles + 8 VFX/totem sheets: `meteor_crater_sheet`, `acid_geyser_sheet`, `solar_pylon_sheet`, `solar_beam_sheet`, `frost_gale_sheet`, `volatile_blood_orb_sheet`, `eclipse_brazier_sheet`, `enemy_totem_sheet`) with `needsNanoBanana: true` and verified existing `fallbackSrc` paths on disk (`0` 404 requests, `0` ugly placeholders).
   - Add `OBSTACLE_TEMPLATES` (4–5 templates per biome inside `3420×1860` `ARENA_BOX`, `>= 260px` clearance, `>= 220px` from bounds, `>= 200px` from hero start `(1710, 1070)`).
   - Update `tests/content_catalog.test.cjs` to validate `V070_ASSETS.arena` / `V070_ASSETS.vfx` fallbacks and `OBSTACLE_TEMPLATES` clearance invariants!
2. **Arena `3420×1860`, 3-Layer `CanvasPattern` & Frustum Culling (`scripts/horde_game.js`):**
   - `WORLD_W = 3420`, `WORLD_H = 1860`, `FLOOR_MIN_X = 90`, `FLOOR_MAX_X = 3330`, `FLOOR_MIN_Y = 380`, `FLOOR_MAX_Y = 1760`, `CAMERA_ZOOM = 0.76`, hero start `(1710, 1070)`.
   - 3-layer `drawBg`: (1) upper wall panorama `y = 0..380` without vertical distortion; (2) cached seamless `512×512` `CanvasPattern` floor tile built from `biome.bg` floor region (or Batch B tile once swapped); (3) center biome medallion & crisp floor border trim.
   - Frustum culling in `HordeRenderer.render()` for corpses, props, enemies, loot, particles, hazardZones, poisonClouds, projectiles.
3. **Hard Obstacles, Circle Sliding & Raycast Blocking (`scripts/horde_game.js`):**
   - Spawn biome layout obstacles (`isObstacle: true`, `radius: 46..64`) + preserve >=1 `explosive_barrel` (`tests/horde_game.test.cjs:919`) and `haste_crystal`.
   - Circle-sliding & tangent steering collision for Hero and Enemies against `arenaProps` (`isObstacle`).
   - Hard obstacle blocking for enemy projectiles (`isObstacle` blocks projectile without destroying the stone pillar!), `solar_pylons` beams (via segment-circle intersection), and laser helper ready for Phase 3 (`_segmentIntersectsObstacle`). Sky meteors & player chain lightning bypass obstacles.
4. **Configurable `aliveCap` (`30–34`) & Smart Proximity Spawn (`scripts/horde_game.js`):**
   - Centralize `ARENA_SPAWN_CONFIG` (`baseAliveCap: 32`, `maxBonusAliveCap: 4`, `riftRatio: 0.85`, `riftMinDist: 320`, `riftMaxDist: 560`).
   - `spawnPack`: `85%` obstacle-safe Runic Rifts near hero + `15%` along current camera edges (not off-screen `WORLD_W` edges).
5. **Minimap (`196×112px`), `[TAB]` Overlay & 360° Edge Arrows (`scripts/horde_game.js`, `horde.css`):**
   - Top-right `196×112px` forged Minimap (`x = 1072..1268, y = 56..168`), `[TAB]` (`e.preventDefault()`) toggleable tactical map showing obstacles, Commanders, Boss, Events, Caches, Gems, Empowered/Unique loot.
   - `.hud-toast-layer` shifted to `top: 176px` during combat (`body:not(.is-hideout)`).
   - 360° `drawEdgeIndicators` (all 4 edges, right-side clamped `y >= 184` below minimap, includes valuable off-screen loot: Gems, Empowered, Uniques, Legendaries).
6. **Bug #6 & `2–2.5×` Animated PNG Map Affixes & `drawTotems` (`scripts/horde_game.js`):**
   - `meteor_shower` (`155px`, falling comet + crater sprite), `acid_fissures` (`150px`, vertical acid geyser burst + pool), `solar_pylons` (`1150px` reach, obstacle-blocked, sprite-based flame beam — ZERO `ctx.stroke`), `frost_gale` (sweeping frost-wind sprite bands + vignette — ZERO `ctx.stroke`), `volatile_blood` (`165px`, swelling blood orb + `2.2×` detonation), `blood_eclipse` (`260px`, burning braziers + `+20% KRYT` zone — ZERO bare `ctx.arc`), `ancient_caches` (`136px` animated `stash_chest_sheet` + light pillar — ZERO `ctx.ellipse`), and `drawTotems` 100% sprite-based (ZERO manual polygons/arcs/ellipses).
   - Zero `ctx.shadowBlur` / `ctx.filter`.
7. **Minor M1 Carryover Polish & Phase 2 Tests:**
   - Fix `corpse_explosion_30` preview string at `computeBuildDpsReport` (remove stale `+ Krwawienie`), fix `.stash-item-meta .ilvl-chip` color specificity in `horde.css`.
   - Update `tests/horde_game.test.cjs` (`WORLD_W=3420, WORLD_H=1860, minY>=380`, camera bounds) and add comprehensive M2 tests (obstacle clearance `>=260px`, hero/enemy circle sliding, enemy projectile & solar pylon obstacle blocking, `aliveCap` `30–34`, `85%` rift / `15%` camera-edge spawn, `[TAB]` minimap toggle, 360° edge indicators).
