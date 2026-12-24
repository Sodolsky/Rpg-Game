# Dispatch Log — orchestrator_v0_7_0_resume

## 2026-12-22T18:34:46Z
Received resume directive from `be0df3da-d026-45d6-8bcc-0f391f4b5adf`:
- Resume and complete `v0.7.0` of *Horda Podziemi* from M2 → M3 → M4, preserving all completed Survey, `PROJECT.md`, and M1 work on disk.
- Use a compact, cost-efficient team: 1 focused worker per phase (M2, M3, M4), 1 lightweight verifier/auditor (`flash`), and 1 lightweight browser visual verification (`flash`, `1280×720`) at the end of M4. Do NOT spawn 5-agent review gates per milestone.
- Do NOT call `image-generator` (Nano Banana quota exhausted): register all missing PNGs in `ContentCatalog.V070_ASSETS` with clean existing sprite fallbacks (zero 404, zero cheap geometry) and record the exact `TODO(NANO_BANANA_SWAP)` list in `ROADMAP.md`.
