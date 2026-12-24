# Dispatch — worker_m4 (M4 Phase 4 — Balance Sim, Regression Audit & ROADMAP.md)
Assigned by: orchestrator_v0_7_0_resume (`e9fd6d34-50bf-47e1-8c39-40b5bb249ef8`)
Working directory: `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/worker_m4`
Scope: Execute Milestone M4 (Phase 4) — check/fill any remaining `v0.7.0` test coverage gaps, run multi-seed `tests/balance_sim.cjs`, update `ROADMAP.md` (header version `v0.7.0`, comprehensive `v0.7.0` Handoff Log, exact `TODO(NANO_BANANA_SWAP)` list generated from `ContentCatalog.V070_SWAP_LIST`/`V070_ASSETS`), and verify `node -c` + `npm test` 100% PASS.

## 2026-12-22T19:08:26Z
You are `worker_m4` (ROLA E + A documentation/verification worker for Milestone M4 / Phase 4 of Horda Podziemi `v0.7.0`).
- Objective:
  1. Verify & supplement `v0.7.0` regression tests (`tests/horde_game.test.cjs`, currently 57 tests) covering all items from `implementation_plan_v0_7_0.md` §8.4.
  2. Run multi-seed balance simulation (`node tests/balance_sim.cjs`), adjust `tests/balance_sim.cjs` cleanly if needed for `3420×1860`/`v0.7.0` without touching game math, record verbatim simulation outputs.
  3. Update `ROADMAP.md`: top header (`Aktualna wersja w repo: v0.7.0`), comprehensive `v0.7.0` entry under `## 3. Dziennik Zmian (Handoff Log)` summarizing M1–M4, and exact `TODO(NANO_BANANA_SWAP)` section generated from `ContentCatalog.V070_SWAP_LIST` / `ContentCatalog.V070_ASSETS` (plus any remaining from `V055_ASSETS`).
  4. Run verification commands (`node -c` on all JS files, `npm test` 100% PASS, 0 `ctx.shadowBlur`/`ctx.filter`, 0 `.ogg`/`.mp3` in `audio_engine.js`).
- Hard constraints: Do NOT call `generate_image`/`image-generator`; do NOT touch `classic.html`, `scripts/app.js`, or `style.css`; do NOT cheat.
