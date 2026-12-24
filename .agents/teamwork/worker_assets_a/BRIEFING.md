# BRIEFING — 2026-12-22T13:50:00Z

## Mission
Generate and alpha-process 5 Batch A Dark Fantasy Gothic UI PNG assets into `img/ui/v3/`.

## 🔒 My Identity
- Archetype: Asset Artist & Alpha Pipeline Worker (Batch A)
- Roles: implementer, specialist
- Working directory: /home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/worker_assets_a
- Original parent: a3d6ec84-aac0-4d22-b19d-86bcf7d2e046
- Milestone: M1 (Phase 1 — Batch A PNGs)

## 🔒 Key Constraints
- Do NOT modify any `.js`, `.css`, `.html`, or `ROADMAP.md` files (only own `img/ui/v3/` Batch A PNGs and working dir files).
- Use `generate_image` + Python (`PIL`/`numpy`) post-processing for exact dimensions, aligned grid cells, and clean RGBA transparent alpha (`alpha = 0` backgrounds).
- Visually verify generated images with `view_file`.
- Quota `429 RESOURCE_EXHAUSTED`: stop calling `generate_image` immediately if hit, do not make ugly placeholders, keep clean completed PNGs, delete incomplete temps, log `TODO(NANO_BANANA_SWAP)` in `handoff.md`.
- Keep `progress.md` updated and write `handoff.md`, then `send_message` to `a3d6ec84-aac0-4d22-b19d-86bcf7d2e046`.

## Current Parent
- Conversation ID: a3d6ec84-aac0-4d22-b19d-86bcf7d2e046
- Updated: 2026-12-22T13:50:00Z

## Task Summary
- **What to build**: 5 Batch A UI PNG assets in `img/ui/v3/`:
  1. `gamble_plaque_frame.png` (384x128 RGBA)
  2. `gamble_slots_sheet.png` (896x128 RGBA, 7x1 x 128x128)
  3. `map_mods_emblems_sheet.png` (896x256 RGBA, 7x2 x 128x128)
  4. `mod_bg_treasure.png` (512x256)
  5. `minimap_frame.png` (392x224 RGBA, transparent interior + outer corners)
- **Success criteria**: Exact dimensions, clean alpha transparency, aligned sprite cells, matching `img/ui/v3/` Dark Fantasy Gothic aesthetic, visually verified via `view_file`.
- **Interface contracts**: `.agents/teamwork/sub_orch_m1/SCOPE.md`, `scripts/content_catalog.js` (`MAP_MODS_V2`).
- **Code layout**: `img/ui/v3/*.png`

## Key Decisions Made
- Inspected `hud_altar_frame.png`, `power_bg_fire.png`, `boss_bar_frame.png`, `orb_frame_hp.png` for style consistency.

## Artifact Index
- `.agents/teamwork/worker_assets_a/DISPATCH.md` — dispatch log
- `.agents/teamwork/worker_assets_a/progress.md` — heartbeat log
