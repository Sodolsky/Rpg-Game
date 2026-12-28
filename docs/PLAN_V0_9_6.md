# Master Plan Implementacji `v0.9.6` — „Drzewko 2.0 PoE, Przebudzenie Archetypów & Eksplozja VFX”

> [!IMPORTANT]
> **WAŻNY CEL GRACZA (North Star dla całego `v0.9.6` — obowiązuje w każdym etapie!):**
> - **Wszystko ma być DUŻE, WIDOCZNE i MAKSYMALNIE SATYSFAKCJONUJĄCE („dopamine feedback loop”):** każdy atak i każdy Styl Broni ma realnie zmieniać to, co dzieje się na ekranie!
> - **Cyclone (Wir Ostrzy) ma być PRAWDZIWYM CYCLONE’EM z PoE** — ogromny, płynny, soczysty wir stali 360° podczas pełnego ruchu WASD, tnący hordę na plasterki!
> - **Wiązka Supernowej Kostura ma wyglądać ZAJEBISCIE** — gruby, energetyczny, animowany promień kanałowy z wybuchającą na czubku gwiezdną Supernową!
> - **Młot Burzy** — sekwencyjnie przeskakujące z moba na moba grube łańcuchy błyskawic na KAŻDYM uderzeniu + burzowy wstrząs wtórny!
> - **Legion Cieni Sztyletów** — fizyczne, animowane widmowe klony bohatera samodzielnie dashujące i tnące wrogów ze smugą cienia!
> - **100% „Zero Geometrii” (PNG multi-frame sprite'y 6–8 klatek, `0× ctx.shadowBlur`, `0× ctx.filter`, 60 FPS)** — generujemy pełną bibliotekę dedykowanych arkuszy (~40 sztuk), zero półśrodków i zero błędnych kul ognia/kos!

---

## Status Realizacji (5 Etapów — ✅ UKOŃCZONE `v0.9.6`)

- [x] **ETAP 1 — UI Drzewka `[T]` + Kill Log (100% mapowania) + Wysokokontrastowy Celownik `[C]`** *(✅ DONE + Browser QA)*
  - Naprawa kontenera modala Drzewka (`calc(100vw - 20px)`, `safe center`), responsywny CSS Grid `.st-header`, rozdzielony `.st-jump-bar`, bezkolizyjne etykiety skrzydeł na Canvasie.
  - Kill Log: kategoria `skill_tree_keystones` + mapowanie wszystkich `ks_*`, `cage_shatter_aoe`, `blood_verdict`, `map_lightning`, `self_detonate` + test strażniczy skanujący wszystkie `source:` w kodzie (`0` surowych kluczy).
  - High-Vis Celownik `[C]`: screen-space 1:1, 2 nowe wieloklatkowe sprite'y PNG (`reticle_cursor_free_sheet.png`, `reticle_cursor_lock_sheet.png`), podwójny znacznik na locku, dwuwarstwowa linia prowadząca, `cursor: none` nad Canvasem, popover PPM z wyborem 4 kolorów × 3 rozmiarów.
- [x] **ETAP 2 — DRZEWKO 2.0 (PoE-Inspired): 3 Magistrale + Obwodnica + Konstelacje + Budżet + `exclusiveGroup`** *(✅ DONE)*
  - Nowa topologia: **221 węzłów / 234 krawędzie**, 100% spójne BFS, `minDist = 105.0px`, 3 Główne Szlaki (*Stali / Cienia / Eteru*) + Obwodnica Środkowa + 5 Komnat Broni + 6 Konstelacji Uniwersalnych.
  - Twardy budżet: Poz. 8 = 1. Wybitny Talent Broni (`dist = 7`); Poz. 14–17 = **MAX 1 Keystone** (`dist >= 12`, najtańsze 2 Keystony = `17 pkt`); Poz. 50 = 3–4 Keystony.
  - Silnik `exclusiveGroup` + `conflictsWith` (1 z 3 Stylów na każdą broń + `resource_pact` + `crit_doctrine`), ikona `🔒` na Canvasie i w Inspektorze, formatowanie **ZYSK / KOSZT**, automatyczna darmowa migracja zapisów `v0.9.5 → v0.9.6`.
- [x] **ETAP 3 — 15 Game-Changing Stylów Broni + 11 Keystonów Uniwersalnych + Rebalans Strukturalny** *(✅ DONE)*
  - Pełna implementacja mechanik bojowych: *Wir Ostrzy (Cyclone 360°)*, *Sąd Riposty*, *Klinga Horyzontu*, *Młot Burzy (sekwencyjny Chain Lightning)*, *Kataklizm Tektoniczny (kaskada 3 kraterów)*, *Kowadło Kolosa*, *Legion Cieni (`engine.shadowClones`)*, *Toksyczna Plaga (9 stosów + 100% transfer)*, *Taniec Wachlarza (5 sztyletów + pierścień 12 co 3. atak)*, *Balista Oblężnicza*, *Deszcz Strzał (`engine.arrowRains`)*, *Łuk Rykoszetu*, *Pryzmat Konwergencji*, *Wiązka Supernowej*, *Chór Echa*.
  - Integracja w `getHeroStats`, `resolveSpellChainStats`, `computeBuildDpsReport` i dymkach live.
  - Strukturalny rebalans: `ks_daggers_fan`, cap 4 statusów na `eff_elemental_catalyst`, addytywne `eff_mana_overload + manaSingularityMul (cap 2.2×)`, Reakcje Żywiołów (`-30%` czasu zamiast zerowania), `ks_iron_fortress` cap `78%`, *Pakt Szklanego Boga* (`3×` obr. + `0` Bariery), `kastety_thc` (`+45% APS / +40% Kryt` na `1.5s`), wyłączenie `blood`/`poison` z `ELEMENTAL_SET`.
- [x] **ETAP 4 — Dedykowane VFX Stylów Broni w `HordeRenderer` (`0× ctx.shadowBlur`, `0× ctx.filter`, 60 FPS)** *(✅ DONE)*
  - Nowe renderery na Arenie i w Kryjówce: `drawShadowClones` (klony + fioletowe smugi doskoku), `drawArrowRains` (telegraf + 12 spadających strzał + wybuch), wir 360° Cyclone w `drawHero`, 3-warstwowy laser `isSupernovaBeam`, rozgałęzione grube pioruny `b.thick` Młota Burzy, własne pociski (`sword_horizon_wave`, `bow_ballista_bolt`, `dagger_fan_blade`, `staff_prism_bolt`) oraz rozbłyski (`cyclone_burst`, `riposte_judgment`, `anvil_burst`, `supernova_core`, `toxic_burst`).
- [x] **ETAP 5 — Testy Regresyjne (`10/10` / `83/83` PASS), Symulacja Balansu, Live Browser QA & Wpis `v0.9.6` w `ROADMAP.md`** *(✅ DONE)*
