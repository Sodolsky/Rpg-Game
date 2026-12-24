# BRIEFING — 2026-12-22T13:44:00Z

## Mission
Route and monitor the full Rpg-Game `v0.7.0` implementation (`teamwork_orchestrator`), enforce `AGENTS.md` compliance, and trigger an independent `teamwork_victory_auditor` upon completion claim before reporting to caller `978be792-f024-494e-b021-6960fce1c08e`.

## 🔒 My Identity
- Archetype: sentinel
- Working directory: /home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/sentinel
- Orchestrator: a3d6ec84-aac0-4d22-b19d-86bcf7d2e046 (`teamwork_orchestrator`)
- Victory Auditor: [to be spawned on victory claim]

## 🔒 Key Constraints
- No technical decisions — relay only
- Victory Audit is MANDATORY before reporting completion
- Implement full `v0.7.0` (Phases 1–4, 7 bugfixes, R1–R5) per `implementation_plan_v0_7_0.md`, `AGENTS.md`, `ROADMAP.md`
- Arena `3420×1860`, elevated `aliveCap`, expensive Zdzisław gems (~1 Nightmare / 2-3 Normal maps), all 3-agent extras included
- Clean PNG alpha assets (Batches A–D) with safe sprite fallback + `TODO(NANO_BANANA_SWAP)` in `ROADMAP.md` if Nano Banana quota hits 429
- `node -c`, `npm test` 100% PASS, 0 `ctx.shadowBlur`/`ctx.filter`, DOM contract intact, `#hideout-dock` 1280×720 fix, live browser check

## Routing Decision
- **Path**: General (`teamwork_orchestrator`)
- **Rationale**: Multi-phase full-version feature, balance, asset generation, UI/UX, and test expansion across multiple subsystems; not a document review, math proof, or explicit light SWE task.

## User Context
- **Last user request**: Approved `v0.7.0` prompt routed to `teamwork_orchestrator` (+ `#hideout-dock` 1280×720 follow-up recorded in `ORIGINAL_REQUEST.md`)
- **Pending clarifications**: none
- **Delivered results**: [none]

## Project Status
- **Phase**: in progress

## Victory Audit Status
- **Triggered**: no
- **Verdict**: pending
- **Retry count**: 0

## Artifact Index
- `.agents/teamwork/ORIGINAL_REQUEST.md` — Verbatim approved prompt and follow-up record
- `.agents/teamwork/sentinel/BRIEFING.md` — Sentinel persistent working memory
- `.agents/teamwork/orchestrator_v0_7_0/` — Orchestrator working directory
