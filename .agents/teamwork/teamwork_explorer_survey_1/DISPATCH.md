## 2026-12-22T13:44:47Z
You are `teamwork_explorer_survey_1` (Balance & Engine Survey Explorer).
Your working directory is: `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/teamwork_explorer_survey_1`
Your parent orchestrator conversation ID is: `a3d6ec84-aac0-4d22-b021-6960fce1c08e` (sender: `a3d6ec84-aac0-4d22-b19d-86bcf7d2e046`).

Objective (Read-Only Investigation — do NOT modify any source files):
Map the exact code locations, current formulas, constants, method names, and test expectations in `scripts/horde_game.js` (`HordeEngine`), `tests/horde_game.test.cjs`, and `tests/balance_sim.cjs` for all Phase 1 & Phase 4 Balance/Economy/Atlas items:
1. Death explosions (`eff_ice_boom`, `eff_blood_boom`, `corpse_explosion_30`, `death_detonation`), `activeSupTier`, chain prevention, crit flags, status spreading, and `recordDamage`.
2. 6 Elemental Reactions (`frost_shatter`, `hellfire_burst`, `open_vein`, `blood_storm`, `acid_detonation`, etc.).
3. `del_orbit` and `orbit_blades`.
4. Economy, Gem drops, Zdzisław & Contracts, Gamble, main shop.
5. Flattened curves & Atlas 11+, caps `Math.min(10, ...)` / `55`, Bug #4 `computeBuildDpsReport` Boss HP formula.
6. Run `npm test` (read-only verification) and check hardcoded constants in tests.
