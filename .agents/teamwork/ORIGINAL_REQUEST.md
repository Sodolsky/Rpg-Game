# Original User Request

## Initial Request — 2026-12-22T13:43:35Z

Implementacja pełnej wersji `v0.7.0` gry *Horda Podziemi* (2.5D WASD Action-Autobattler) zgodnie z zatwierdzonym planem `implementation_plan_v0_7_0.md` oraz zasadami `AGENTS.md` i `ROADMAP.md`, obejmująca wszystkie 4 fazy wdrożenia, naprawę 7 wykrytych bugów, pełny audyt wdrożenia oraz weryfikację na żywo w przeglądarce.

Working directory: /home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game
Integrity mode: development

Materiały referencyjne:
- `AGENTS.md`
- `ROADMAP.md`
- `/home/sodol/.gemini/antigravity/brain/978be792-f024-494e-b021-6960fce1c08e/implementation_plan_v0_7_0.md`

## Requirements

### R1. Balans walki, ekonomia, Klejnoty u Zdzisława i Atlas 11+ (Faza 1)
Wdrożyć nerf pasywnych wybuchów (`-70%` do `-82%`, wspólna blokada łańcuchów `isDeathExplosion`, brak kryta, `maxSupTier`, wzmocnienie 6 Reakcji o `+25%`, Reakcyjna Detonacja `+60%`) oraz rework `del_orbit` i `orbit_blades` (`Refresh-on-Recast`, Impuls Odnowienia, wspólny ICD, synchronizacja `_computeSpellMath`). Zastosować krzywą dropu klejnotów zależną od `mLvl` (`0.34×` na `mLvl 1` → `1.00×` na `mLvl 50` → `1.35×` na `mLvl 75+`), ograniczenie klejnotów w Kontraktach i u Zdzisława (`1` slot poniżej Poz. 25) oraz **wysokie ceny klejnotów u Kupca Zdzisława**, tak aby na 1 klejnot gracz musiał wyfarmić ~1 pełną mapę Koszmarną lub 2–3 mapy Normalne (np. `~2.2–2.8× baseMapGold` dla Supporta i `~3.0–3.5× baseMapGold` dla Skill Gema). Odblokować Atlas 11+ (zdjęcie `Math.min(10)` i 6 limitów `55`, Kręgi Atlasu z Pieczęcią Kręgu za T5/T10/T15/T20/T25, spłaszczona krzywa `iLvl`/`mLvl`/XP) oraz nowy Hazard (`0.60%` Legenda + cichy soft-pity od 160. losowania, `4.2%` Epik, `0%` Legend w głównym sklepie).

### R2. Powiększona arena `3420×1860`, gęstość mobów, przeszkody i nawigacja (Faza 2)
Powiększyć arenę do `3420×1860` (`ARENA_BOX` ~`2.94×` powierzchni podłogi przy niezmienionym `CAMERA_ZOOM = 0.76`) z 3-warstwowym renderowaniem bez rozmycia (bezszwowe kafelki podłogi `512×512` w `CanvasPattern`, frustum culling) i twardymi przeszkodami terenowymi (4–5 układów na biom, prześwit `>= 260px`, kolizja sliding/tangent blokująca ruch i wrogie pociski/lasery). Lekko podnieść `aliveCap` (np. `30–34`, z łatwym późniejszym dostrojeniem konfiguracyjnym) i spawnować blisko kamery (`85%` Szczeliny, `15%` krawędź kamery), aby na powiększonej mapie nie brakowało mobów, oraz dodać kutą Minimapę z trybem PoE `[TAB]`, 360° strzałki krawędziowe (w tym na cenny łup/klejnoty/Poświatę) i `2–2.5×` większe, w pełni animowane PNG afiksów mapy.

### R3. 25 taktycznych ról mobów na 5 biomach (Faza 3)
Przełączyć spawn wszystkich 5 biomów na 25 spójnych ról taktycznych (5 archetypów na biom): Turlacze z rykoszetem od filarów i **Pinball Stunem** (`1.8s` + `+50%` obrażeń), Architekci Klatek z 4-warstwowym zabezpieczeniem przed soft-lockiem (max 1 klatka, `0.95s` telegraf, otwarta brama `75°`, zniszczalne segmenty), Dowódcy z aurą, sztandarem i **Złamaniem Morale** (`1.4s` ogłuszenia podkomendnych + `+50%` złota/XP po zabiciu) oraz Specjaliści i Egzekutorzy biomów (prawdziwy laser Drona zamiast `arrow01.png`, prawdziwy kiter Upiora, moździerz Salamandry, leczenie Kultysty).

### R4. Naprawa 7 bugów, UX/UI oraz generacja 36 assetów PNG (z obsługą limitu Nano Banana)
Naprawić wszystkie 7 ukrytych bugów z sekcji 1 planu (`.btn-gamble`, `.is-locked`/`.map-mod-top`, Skrytka `itemLevel` + `.stash-item-meta` + tooltip, `computeBuildDpsReport` HP Bossa, laser `orbital_drone`, animowane PNG afiksów i totemów bez geometrii, `effectiveDmg` w `recordDamage`) oraz wdrożyć odznaki `iLvl` w 4 widokach, baner Hazardu z tooltipem PoE i przyciskami `Załóż`/`Sprzedaj`, kolorowe karty 14 afiksów w Astrolabium i Tarczę Aktywnych Afiksów na HUD. Wygenerować 36 spójnych PNG z czystym kanałem alpha partiami A → B → C → D przez `image-generator`; w razie wyczerpania quoty Nano Banana (`429 RESOURCE_EXHAUSTED`) nie stosować brzydkich placeholderów — dokończyć cały kod i rejestrację assetów w `ContentCatalog` z bezpiecznym fallbackiem z istniejących sprite'ów oraz zapisać dokładną listę brakujących PNG w `ROADMAP.md` (i raporcie końcowym) jako `TODO(NANO_BANANA_SWAP)` do dogrania po resecie.

### R5. Zgodność z `AGENTS.md`, pełny audyt i weryfikacja na żywo (Faza 4)
Przestrzegać `AGENTS.md` (100% naturalny polski UI bez żargonu, Kontrakt DOM w `index.html`, zero `ctx.shadowBlur` i `ctx.filter`, Zasada Animacji 60 FPS, Zasada „Zero Geometrii”, wpis w Dzienniku Zmian `ROADMAP.md`). Przeprowadzić dokładny końcowy audyt wdrożenia każdego punktu planu, dopisać testy `v0.7.0`, wykonać symulację balansu oraz uruchomić weryfikację na żywo w przeglądarce (`browser`).

## Verification Resources
- Testy jednostkowe i regresyjne w repozytorium: `tests/*.test.cjs` (`npm test`)
- Zatwierdzony plan i tabele liczbowe: `/home/sodol/.gemini/antigravity/brain/978be792-f024-494e-b021-6960fce1c08e/implementation_plan_v0_7_0.md`
- Kontrakt projektu i historia zmian: `AGENTS.md`, `ROADMAP.md`
- Weryfikacja na żywo w przeglądarce (`browser`)

## Acceptance Criteria

### Balans, Ekonomia i Atlas 11+
- [ ] Eksplozje po śmierci mają zredukowane obrażenia bazowe (`-69%` do `-90%`), `isDeathExplosion: true`, `allowCrit: false`, blokadę łańcuchów i `maxSupTier`; `recordDamage` zapisuje `Math.min(dmg, prevHp + prevEs)`, a 6 Reakcji Żywiołów ma `+25%` mocy i odpala bonusową Reakcyjną Detonację (`+60%` / `+55%` w oknie `<= 2.5s`).
- [ ] `del_orbit` i `orbit_blades` działają w trybie `Refresh-on-Recast` z Impulsem Odnowienia, globalnym limitem `12` i wspólnym ICD (`0.25s` / `0.22s`), a `_computeSpellMath` jest z nimi zsynchronizowany.
- [ ] Krzywa dropu klejnotów `getGemDropMLvlMul(mLvl)` daje `0.34×` (`mLvl 1`) → `1.00×` (`mLvl 50`) → `1.35×` (`mLvl 100`); poniżej Poz. 25 Zdzisław oferuje maksymalnie 1 slot klejnotu, a ceny klejnotów u Zdzisława odpowiadają ~1 pełnej mapie Koszmarnej lub 2–3 mapom Normalnym (~`2.2–2.8× baseMapGold` Support, ~`3.0–3.5× baseMapGold` Skill).
- [ ] Zdjęte są limity `Math.min(10)` oraz 6 limitów `55`; działają Kręgi Atlasu z Pieczęcią Kręgu (T5/T10/T15/T20/T25), spłaszczona krzywa `iLvl`/`mLvl`/XP oraz nowy Hazard (`0.60%` Legenda + soft-pity od 160. losowania, `4.2%` Epik, `0%` Legend w głównym sklepie).

### Arena `3420×1860`, Przeszkody, Moby i 7 Bugfixów
- [ ] Arena ma wymiary `3420×1860` (`ARENA_BOX: 90..3330, 380..1760`), `CAMERA_ZOOM = 0.76`, bezszwowe tło `CanvasPattern` z frustum cullingiem, twarde przeszkody (prześwit `>= 260px`) blokujące ruch i wrogie pociski/lasery, łatwo konfigurowalne podniesione `aliveCap` (np. `30–34`), spawn `85%` Szczeliny / `15%` krawędź kamery, Minimapę `[TAB]` i 360° strzałki krawędziowe.
- [ ] Wszystkie 5 biomów korzysta z 25 ról taktycznych (Turlacze z Pinball Stunem, Architekci z 4-warstwową Klatką Jarvana bez soft-locka, Dowódcy ze Złamaniem Morale, Specjaliści i Egzekutorzy).
- [ ] Naprawione są wszystkie 7 bugów z sekcji 1 planu (`.btn-gamble`, `.is-locked`/`.map-mod-top`, Skrytka `itemLevel` + tooltip, `computeBuildDpsReport` HP Bossa, laser `orbital_drone`, animowane PNG afiksów i totemów, `effectiveDmg` w `recordDamage`) oraz wdrożone wszystkie ulepszenia UX/UI z sekcji 6.

### Assety, Audyt, Testy i Przeglądarka
- [ ] Wygenerowano dostępne partie PNG (A–D) z czystym kanałem alpha; dla ewentualnych braków po przekroczeniu quoty Nano Banana (`429`) działa bezpieczny fallback ze sprite'ów z rejestracją w `ContentCatalog` i listą `TODO(NANO_BANANA_SWAP)` w `ROADMAP.md` (zero brzydkich placeholderów).
- [ ] `node -c` przechodzi na wszystkich skryptach JS, `npm test` (wraz z nowymi testami `v0.7.0`) kończy się 100% PASS, wieloseedowa symulacja balansu jest zweryfikowana, w kodzie renderowania jest `0` wystąpień `ctx.shadowBlur` i `ctx.filter`, Kontrakt DOM w `index.html` jest zachowany, a wpis Handoff Log znajduje się w `ROADMAP.md`.
- [ ] Weryfikacja na żywo w przeglądarce (`browser`) potwierdza poprawne działanie i brak kolizji UI po wdrożeniu.

## Follow-up — 2026-12-22T13:43:35Z

Przeglądarka Chrome została pomyślnie rozgrzana (1280×720, 0 błędów JS) i jest gotowa do końcowej weryfikacji wizualnej po wdrożeniu v0.7.0. Dodatkowa drobna obserwacja bazowa ze zrzutu 1280×720: prawy skrajny przycisk w pasku `#hideout-dock` (`Reset DPS`) był lekko ucięty przy prawej krawędzi ekranu — warto lekko skompresować padding/gap w `#hideout-dock` w `horde.css`, by cały dock mieścił się idealnie przy 1280px.

## Follow-up — 2026-12-22T18:34:30Z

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
- [ ] `node -c` przechodzi na wszystkich skryptach JS, `npm test` (wraz z testami `v0.7.0` i zaktualizowanym testem #1 dla `3420×1860`) osiąga `100%` PASS, w `scripts/horde_game.js` jest `0` wystąpień `ctx.shadowBlur` i `ctx.filter`, Kontrakt DOM w `index.html` jest zachowany, a wieloseedowa symulacja balansu (`tests/balance_sim.cjs`) jest zweryfikowana.
- [ ] `ROADMAP.md` zawiera wpis Handoff Log dla `v0.7.0` i listę `TODO(NANO_BANANA_SWAP)`, a końcowa lekka weryfikacja w przeglądarce (`1280×720`) potwierdza poprawne działanie i brak kolizji UI.
