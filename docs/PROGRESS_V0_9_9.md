# PROGRESS_V0_9_9.md — Checkpoint Log Patcha `v0.9.9`

**Aktualny etap:** `ETAP 1` — Inwentaryzacja i analiza jakości 72 grafik PNG + 26 dźwięków SFX WAV z `img/New graphics/Regenerated Assets And New Sounds/` (ZERO zmian w kodzie gry).
**Ostatnia aktualizacja:** 2026-12-30

---

## Status Etapów
- [ ] **ETAP 1:** Przegląd i inwentaryzacja wszystkich 72 PNG (skrypt PIL + wizualna inspekcja `read_file` każdego pliku) + wszystkich 26 WAV (skrypt analizy audio) + raport 4-częściowy i oczekiwanie na potwierdzenie.
- [ ] **ETAP 2:** Skalowanie `LANCZOS` 32-bit RGBA i podmiana grafik, konwersja/normalizacja 26 SFX WAV (`44.1 kHz 16-bit PCM`, `0ms` onset), podpięcie w `audio_engine.js` i modułach walki, przeniesienie Czarnej Dziury na warstwę ziemi (`drawGround`), zdjęcie zbędnych protez `additive: true`, `cols: 6 → 8` dla *Deszczu Strzał*, podpięcie ikon Zaklęć/Wsparcia/Unikatów Aktu I/4. rzędu Drzewka/`speedpot`/herbów/lasera/UFO.
- [ ] **ETAP 3:** `node -c`, pełne `npm test` (100% PASS + nowe testy), Live QA w przeglądarce (`1280×720`, `?dev=1`, `0` błędów JS/404, `auditVisuals()`, `60+ FPS`, zrzuty ekranu).
- [ ] **ETAP 4:** Audyt i usunięcie nieużywanych assetów z pełną ochroną `classic.html`/`scripts/app.js`/`style.css`, aktualizacja dokumentacji (`AGENTS.md`, `ROADMAP.md`, `ASSET_REGENERATION_PROMPTS.md`) oraz Plan na `v0.9.10` / `v1.0.0`.

---

## Bieżący Log Pracy (Etap 1)
- Zlokalizowano folder źródłowy: `img/New graphics/Regenerated Assets And New Sounds/` (**72 pliki `.png`** + **26 plików `.wav`**).
- Trwa analiza techniczna skryptem Python (PIL + wave/numpy) oraz wizualna inspekcja każdego z 72 plików PNG.
