## 2026-12-22T13:44:47Z
You are `teamwork_explorer_survey_2` (Arena, Obstacles & 25 Mobs Explorer).
Your working directory is: `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/teamwork_explorer_survey_2`
Your parent orchestrator conversation ID is: `a3d6ec84-aac0-4d22-b021-6960fce1c08e`.

MANDATORY FIRST STEP: Read the following files before starting:
1. `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/ORIGINAL_REQUEST.md`
2. `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/AGENTS.md`
3. `/home/sodol/.gemini/antigravity/brain/978be792-f024-494e-b021-6960fce1c08e/implementation_plan_v0_7_0.md`

Objective (Read-Only Investigation — do NOT modify any source files):
Map exact code locations, structures, constants, and dependencies in `scripts/horde_game.js`, `scripts/content_catalog.js`, and `tests/content_catalog.test.cjs` for Phases 2 & 3:
1. Arena, Camera, Rendering & Spawn:
   - `WORLD_W`, `WORLD_H`, `ARENA_BOX`, `CAMERA_ZOOM`, `FLOOR_MIN_Y`, `aliveCap`, wave spawn counts/rates, `drawArenaBackground`, `drawEdgeIndicators`, `drawProps`, `drawTotems`, `preload()`.
   - How backgrounds (`arena_1_throne.png`..`arena_5_orbit.png`) are currently loaded and drawn, and how frustum culling / `CanvasPattern` should integrate with `HordeRenderer`.
   - How player/enemy/projectile collision with arena bounds & props works currently, and what projectiles/beams (including enemy lasers) need obstacle collision checks.
2. Map Affixes on Canvas (Bug #6 & Section 6.4):
   - Exact lines for `meteor_shower`, `acid_fissures`, `solar_pylons`, `frost_gale`, `volatile_blood`, `blood_eclipse`, `old_stashes` / `immortal_escort` (`drawTotems`) — and all occurrences of `ctx.shadowBlur` or `ctx.filter` or `ctx.arc`/`ctx.stroke` used as main VFX.
3. 5 Biomes & 25 Tactical Mob Roles:
   - Current enemy definitions in `scripts/content_catalog.js` and `scripts/horde_game.js` (`ENEMY_ARCHETYPES` or similar, `BIOME_MAPS` / `WAVE_PLAN`, `spawnEnemy`, `updateEnemy`, `updateProjectiles`).
   - Exact bug #5 (`orbital_drone` `isLaserBeam: true` firing `arrow01.png` around L8426) and current dead/incomplete behaviors for `tomb_wraith` (kiter), `magma_salamander` (mortar), `blood_cultist` (heal commander), `iron_ripper`, `void_acolyte`, `plasma_tick`.
   - Which `img/enemies/v2/*_sheet.png` exist on disk and their dimensions/frame layouts.
4. Check `tests/content_catalog.test.cjs` and any tests in `tests/` that assert `WORLD_W`, `ARENA_BOX`, `aliveCap`, or enemy counts/types.
