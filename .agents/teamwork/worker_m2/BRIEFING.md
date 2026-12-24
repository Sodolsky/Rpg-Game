# BRIEFING — 2026-12-22T14:35:00Z

## Mission
Implement Milestone M2 (Phase 2) for *Horda Podziemi* (`v0.7.0`): `3420×1860` arena with 3-layer `CanvasPattern` & frustum culling, hard obstacles with circle-sliding & raycast blocking, configurable `aliveCap` & 85%/15% proximity spawn, forged Minimap + `[TAB]` tactical overlay + 360° edge arrows, `2–2.5×` animated PNG map affixes & sprite `drawTotems`, Batch B asset registration & `OBSTACLE_TEMPLATES`, M1 carryover polish, and comprehensive M2 tests.

## 🔒 My Identity
- Archetype: implementer
- Roles: implementer, qa, specialist
- Working directory: `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/worker_m2`
- Original parent: `a3d6ec84-aac0-4d22-b19d-86bcf7d2e046`
- Milestone: M2 (Phase 2)

## 🔒 Key Constraints
- File ownership: `scripts/content_catalog.js`, `scripts/horde_game.js`, `horde.css`, `tests/content_catalog.test.cjs`, `tests/horde_game.test.cjs`.
- Do NOT touch `classic.html`, `scripts/app.js`, `style.css`, or `ROADMAP.md`.
- Do NOT call `generate_image` (Nano Banana 3 quota exhausted until `2026-12-23T21:12:32Z`).
- Zero `ctx.shadowBlur` and zero `ctx.filter`; Zero Geometry rule for affixes/totems; 100% natural Polish UI without jargon; preserve DOM Contract IDs in `index.html`.
- All implementations must be genuine; verify with `node -c` and `npm test` (100% PASS).

## Current Parent
- Conversation ID: `a3d6ec84-aac0-4d22-b19d-86bcf7d2e046`
- Updated: `2026-12-22T14:35:00Z`

## Task Summary
- **What to build**: M2 deliverables 1–7 in `sub_orch_m2/SCOPE.md`.
- **Success criteria**: All 7 deliverables implemented cleanly with verified on-disk fallbacks, 0 `ctx.shadowBlur`/`ctx.filter`, `node -c` + `npm test` 100% PASS.
- **Interface contracts**: `AGENTS.md`, `sub_orch_m2/SCOPE.md`, `implementation_plan_v0_7_0.md`.
- **Code layout**: `scripts/content_catalog.js`, `scripts/horde_game.js`, `horde.css`, `tests/content_catalog.test.cjs`, `tests/horde_game.test.cjs`.

## Key Decisions Made
- Baseline `npm test` verified 10/10 PASS before starting edits.
- Inspecting current M1 state of `content_catalog.js`, `horde_game.js`, `horde.css`, and test files next.

## Change Tracker
- **Files modified**: none yet
- **Build status**: baseline 10/10 PASS
- **Pending issues**: Implementing deliverables 1–7

## Quality Status
- **Build/test result**: baseline PASS
- **Lint status**: `node -c` pending after edits
- **Tests added/modified**: pending M2 tests

## Artifact Index
- `.agents/teamwork/worker_m2/DISPATCH.md` — task dispatch record
- `.agents/teamwork/worker_m2/BRIEFING.md` — working memory
- `.agents/teamwork/worker_m2/progress.md` — liveness heartbeat
