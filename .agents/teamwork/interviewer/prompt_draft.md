Użyj małego, zwartego zespołu i tańszych modeli (`flash` / `flash_lite`) wszędzie tam, gdzie nie jest potrzebne ciężkie rozumowanie — po 1 skoncentrowanym workerze na fazę (M2, M3, M4) oraz 1 lekkim weryfikatorze/audytorze (`flash`), bez nadmiarowych 5-osobowych bramek recenzentów/challengerów na każdy kamień milowy i z jedną lekką weryfikacją wizualną w `browser` (`flash`) na końcu M4. Wznów i dokończ wdrożenie wersji `v0.7.0` gry *Horda Podziemi* od miejsca przerwania (M2 → M3 → M4) z zachowaniem wszystkiego, co już gotowe na dysku (Zwiad, `PROJECT.md` i ukończony M1), zgodnie z `implementation_plan_v0_7_0.md`, `AGENTS.md` i `ROADMAP.md`.

Working directory: /home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game
Integrity mode: development

Materiały referencyjne:
- `AGENTS.md`
- `ROADMAP.md`
- `/home/sodol/.gemini/antigravity/brain/978be792-f024-494e-b021-6960fce1c08e/implementation_plan_v0_7_0.md`
- `.agents/teamwork/orchestrator_v0_7_0/PROJECT.md`
- `.agents/teamwork/orchestrator_v0_7_0/progress.md`
- `.agents/teamwork/sub_orch_m2/SCOPE.md`
- `.agents/teamwork/worker_m2/progress.md`

## Requirements

### R1. Zachowanie gotowych prac, brak ponownego zwiadu / M1 oraz brak wywołań `image-generator`
Zachować w pełni ukończony Zwiad, `PROJECT.md` oraz kamień milowy M1 (nie powtarzać zwiadu ani M1). Nie wywoływać `image-generator` (quota Nano Banana wyczerpana) — wszystkie brakujące PNG zarejestrować bezpośrednio w `ContentCatalog.V070_ASSETS` z czystym fallbackiem z istniejących sprite'ów (zero 404, zero taniej geometrii) i dopisać dokładną listę `TODO(NANO_BANANA_SWAP)` w `ROADMAP.md`.

### R2. Dokończenie kamienia milowego M2 (Faza 2)
Dokończyć pozostałe elementy M2 (Deliverables 1–7 z `.agents/teamwork/worker_m2/progress.md`, z uwzględnieniem już zmienionych `WORLD_W`/`WORLD_H` na `3420×1860`): rejestracja assetów Batch B i `OBSTACLE_TEMPLATES`, 3-warstwowe renderowanie areny `3420×1860` z frustum cullingiem, twarde przeszkody (kolizja sliding i blokowanie pocisków/laserów), konfigurowalny `aliveCap` (`30–34`) i spawn `85%`/`15%`, kuta Minimapa `[TAB]` + strzałki 360°, powiększone `2–2.5×` animowane PNG afiksów i `drawTotems` (Bug #6) oraz 2 drobne poprawki z M1 i testy M2.

### R3. Realizacja kamienia milowego M3 (Faza 3 — 25 taktycznych ról mobów)
Przełączyć 5 biomów na 25 spójnych ról taktycznych (Turlacze z Pinball Stunem, Architekci Klatek z 4-warstwową Klatką Jarvana bez soft-locka, Dowódcy ze Złamaniem Morale oraz Specjaliści i Egzekutorzy, w tym prawdziwy laser `orbital_drone` zamiast `arrow01.png`), z fallbackami assetów Batch C+D w `ContentCatalog.V070_ASSETS` i podpiętymi efektami dźwiękowymi.

### R4. Realizacja kamienia milowego M4 (Faza 4 — testy, symulacja, `ROADMAP.md`, audyt i przeglądarka)
Dodać testy regresyjne `v0.7.0`, wykonać wieloseedową symulację balansu, dopisać wpis Handoff Log oraz listę `TODO(NANO_BANANA_SWAP)` w `ROADMAP.md` i przeprowadzić końcowy audyt zgodności z `AGENTS.md` (Kontrakt DOM, zero `ctx.shadowBlur` i `ctx.filter`, brak regresji) wraz z jedną lekką weryfikacją wizualną w uruchomionej przeglądarce (`1280×720`) przez model `flash`.

## Verification Resources
- Testy jednostkowe i regresyjne: `tests/*.test.cjs` (`npm test`) oraz `node -c`
- Wieloseedowa symulacja balansu: `tests/balance_sim.cjs`
- Dokumentacja i stan na dysku: `implementation_plan_v0_7_0.md`, `AGENTS.md`, `ROADMAP.md`, `.agents/teamwork/orchestrator_v0_7_0/PROJECT.md`, `.agents/teamwork/sub_orch_m2/SCOPE.md`, `.agents/teamwork/worker_m2/progress.md`
- Uruchomiona przeglądarka Chrome (`1280×720`) do końcowej weryfikacji wizualnej

## Acceptance Criteria

### Kontynuacja, Fallbacki Assetów i Brak Regresji
- [ ] Ukończony Zwiad, `PROJECT.md` i M1 pozostają zachowane bez ponownego wykonywania; nie wywołano `image-generator`, wszystkie brakujące PNG mają czyste fallbacki sprite'ów w `ContentCatalog.V070_ASSETS` (zero 404, zero taniej geometrii) i dokładną listę `TODO(NANO_BANANA_SWAP)` w `ROADMAP.md`.

### M2 i M3 (Arena `3420×1860`, Przeszkody, Minimapa, 25 Ról)
- [ ] Zrealizowano Deliverables 1–7 z `.agents/teamwork/worker_m2/progress.md` dla M2 (arena `3420×1860`, przeszkody, `aliveCap` `30–34`, spawn `85%`/`15%`, Minimapa `[TAB]`, strzałki 360°, `2–2.5×` animowane PNG afiksów i `drawTotems`, poprawki M1).
- [ ] Wszystkie 5 biomów korzysta z 25 ról taktycznych M3 (Turlacze + Pinball Stun, Architekci Klatek + 4-warstwowa Klatka Jarvana, Dowódcy + Złamanie Morale, Specjaliści i Egzekutorzy wraz z laserem `orbital_drone`).

### M4 (Testy, Symulacja, Audyt i Przeglądarka)
- [ ] `node -c` przechodzi na skryptach JS, `npm test` (wraz z testami `v0.7.0` i zaktualizowanym testem #1 dla `3420×1860`) osiąga `100%` PASS, w `scripts/horde_game.js` jest `0` wystąpień `ctx.shadowBlur` i `ctx.filter`, Kontrakt DOM w `index.html` jest zachowany, a wieloseedowa symulacja balansu (`tests/balance_sim.cjs`) jest zweryfikowana.
- [ ] `ROADMAP.md` zawiera wpis Handoff Log dla `v0.7.0` i listę `TODO(NANO_BANANA_SWAP)`, a końcowa lekka weryfikacja w przeglądarce (`1280×720`) potwierdza poprawne działanie i brak kolizji UI.
