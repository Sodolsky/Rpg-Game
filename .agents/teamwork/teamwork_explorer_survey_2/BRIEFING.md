# BRIEFING — 2026-12-22T13:49:00Z

## Mission
Read-only investigation of `scripts/horde_game.js`, `scripts/content_catalog.js`, `tests/`, and `img/enemies/v2/` to map exact code locations, structures, constants, and dependencies for Phases 2 & 3 (Arena/Obstacles/Camera/Affixes and 5 Biomes/25 Mobs).

## 🔒 My Identity
- Archetype: Teamwork explorer (`teamwork_explorer_survey_2`)
- Roles: Arena, Obstacles & 25 Mobs Explorer
- Working directory: `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/teamwork_explorer_survey_2`
- Original parent: `a3d6ec84-aac0-4d22-b021-6960fce1c08e` (active caller id: `a3d6ec84-aac0-4d22-b19d-86bcf7d2e046`)
- Milestone: v0.7.0 Phase 2 & Phase 3 Survey

## 🔒 Key Constraints
- Read-only investigation — do NOT modify any source files
- Write reports/metadata ONLY in own working directory

## Current Parent
- Conversation ID: `a3d6ec84-aac0-4d22-b19d-86bcf7d2e046`
- Updated: 2026-12-22T13:49:00Z

## Investigation State
- **Explored paths**:
  - `scripts/horde_game.js` (constants, camera, props, wave director, spawn, AI, projectiles, HordeRenderer, HordeApp keydown, exports)
  - `scripts/content_catalog.js` (`V055_ASSETS`, `ENEMY_ROLES`, `EXPANSION_ENEMIES`, `MAP_MODS_V2`)
  - `img/enemies/v2/*_sheet.png`, `img/backgrounds/v2/*.png`, `img/props/*.png`
  - `tests/horde_game.test.cjs`, `tests/content_catalog.test.cjs`, `tests/balance_sim.cjs`, `tests/elites.test.cjs`
- **Key findings**:
  - Arena `2280x1200` (`FLOOR_MIN_Y=405..1130`), `drawBg` stretches single PNG, zero frustum culling, `aliveCap = 26..30`, `65%` rifts / `35%` arena edges.
  - Hero/enemies only clamp to bounds (no prop collision); only enemy projectiles collide with `pillar` (4 HP), nothing blocks `solar_pylons` or enemy lasers.
  - Confirmed Bug #5 (`orbital_drone` `isLaserBeam: true` unused, `heavy_ranged` hardcodes `arrow01.png`), Bug #6 (`meteor_shower` uses `hazardZones` without falling comet, `frost_gale` 16 `ctx.stroke` lines, `blood_eclipse` bare `ctx.arc`, `drawTotems` 100% manual polygons, `solar_pylons` ribbon stroke), and dead behavior flags (`keepDistance`, `splashRadius`, `lifestealRatio` on caster, `piercing` on enemy projectiles).
  - Test constraints identified: `tests/horde_game.test.cjs:20,24,605`, `tests/content_catalog.test.cjs:595,642,651`.
- **Unexplored areas**: None within survey scope.

## Key Decisions Made
- Delivered hard handoff in `handoff.md` with exact line citations and test impact list.

## Artifact Index
- `DISPATCH.md` — dispatch log
- `progress.md` — liveness heartbeat
- `handoff.md` — complete 5-component investigation report
