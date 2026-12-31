# Master Plan Patcha `v0.9.8` — „Akt II Pełen Krwi i Czasu, 100% Zero Geometrii & 5 Nowych 4. Stylów Broni”

> [!IMPORTANT]
> **GŁÓWNE ŹRÓDŁO PRAWDY DLA NOWEGO OKNA AGENTA AI (WERSJA DOCELOWA: `v0.9.8`)**
> Ten dokument jest kompletnym, wiążącym planem wdrożenia kolejnego dużego patcha po dostarczeniu wygenerowanych grafik z [`docs/ASSET_PROMPTS_TODO.md`](ASSET_PROMPTS_TODO.md).
>
> **ZANIM NAPISZESZ PIERWSZĄ LINIĘ KODU, PRZECZYTAJ W CAŁOŚCI:**
> 1. [`AGENTS.md`](../AGENTS.md) — architektura modułowa, podział ról, Kontrakt DOM i Złote Zasady.
> 2. [`docs/NEW_LOCATIONS_CONCEPT.md`](NEW_LOCATIONS_CONCEPT.md) — 100% źródłowy koncept fabularny, środowiskowy, mobowy, bossowy i unikatowy dla Map 6, 7 i 8!
> 3. [`docs/ASSET_PROMPTS_TODO.md`](ASSET_PROMPTS_TODO.md) — dokładne ścieżki, siatki klatek (`3×1`, `4×1`, `6×1`, `8×1`, `6×2`, `6×3`, `6×4`, `8×3`), wymiary i checkboxy wszystkich grafik `P0 → P7`.
> 4. [`docs/MECHANICS_AUDIT_V0_9_5.md`](MECHANICS_AUDIT_V0_9_5.md) — **Złoty Kontrakt Spójności** (Walka ↔ Kalkulator DPS ↔ Dymki Live ↔ Kill Log ↔ Cross-Skalowanie).

---

## 0. Nadrzędne Zasady Realizacji (Złote Zasady `AGENTS.md` — ZERO KOMPROMISÓW!)

Każdy krok tego patcha MUSI spełniać **oba filary jednocześnie — perfekcyjną warstwę wizualną I bezbłędną mechanikę w kodzie**:

1. **BEZWZGLĘDNA ZASADA „ZERO GEOMETRII” & 60 FPS:**
   - **ZERO** taniej geometrii `ctx.arc` / `ctx.ellipse` / `ctx.lineTo` / `ctx.fillRect` / tekstowych emoji (`🖐️`, `⚔`, `🔒`) jako głównej grafiki walki, aur, eventów, telegrafów i węzłów Drzewka!
   - **ZERO `ctx.shadowBlur` i ZERO `ctx.filter`** w CAŁYM projekcie (`0` wystąpień — weryfikowane testem!).
   - Wszystkie nowe i podmieniane efekty działają jako płynne, wieloklatkowe arkusze PNG (`6×1`, `8×1`, `6×2`, `6×3`, `6×4`, `8×3`) renderowane w 60 FPS (warstwy additive `"lighter"` dla tła `#000000`, czysty wycięty kanał alpha RGBA bez obwódek dla postaci/propów/ikon).
   - **Każdą obrobioną grafikę agent MUSI obejrzeć wizualnie przez `read_file`** przed podpięciem (kontrola braku artefaktów tła, równego kadrowania komórek, kierunku `facesLeft: true` dla mobów/bossów oraz zachowania żółtej twarzy i dużych białych oczu bohatera!).
2. **ZŁOTY KONTRAKT SPÓJNOŚCI (Działa WSZĘDZIE, nie tylko „na papierze”):**
   - Każda nowa mechanika (15 mobów Aktu II, 3 Bossowie, 6 Unikatów, 3 Afiksy Map, 5 nowych 4. Stylów Broni) MUSI być spójna w **4 warstwach**:
     1. **Warstwa Wizualna:** widoczna gołym okiem w walce i na Manekinie w Kryjówce (z animacjami PNG i feedbackiem audio).
     2. **Walka Live:** realne liczby, kolizje, statusy, interakcje z przeszkodami, Klatkami Jarvana, Beczki Prochu, Celowaniem Kursorem `[C]` i Idealną Paradą `[SPACJA]`.
     3. **Kalkulator DPS + Dynamiczne Dymki PoE + Kill Log:** pełne wsparcie w `getHeroStats`, `HordeSpellMath`, `computeBuildDpsReport`, dymkach sprzętu/drzewka oraz **100% mapowania każdego `source:` w Kill Logu** (`0` surowych kluczy typu `ks_*`).
     4. **Cross-Skalowanie:** pełna zgodność ze wszystkimi 5 klasami broni, 4 Łańcuchami Zaklęć, 39 Wsparciami, Ekonomią Many, 6 Reakcjami Żywiołów i niepłaskimi arenami Aktu II (Mapy 6–8).
3. **ARCHITEKTURA MODUŁOWA VANILLA JS (`file://` + CommonJS):**
   - ZERO bundlerów i zależności zewnętrznych — musi działać po otwarciu `index.html` bezpośrednio z `file://` oraz pod `node --test`.
   - **NIE rozbudowujemy dalej monolitu `scripts/horde_game.js`!** Nowe systemy tworzymy jako czyste moduły w `scripts/modules/` (`< ~500` linii każdy, obowiązkowy nagłówek 3–5 linijek, rejestracja w `index.html` i tabeli w `AGENTS.md`).
4. **100% CZYSTY JĘZYK POLSKI & 100% AUTORSKIE AUDIO:**
   - ZERO żargonu PoE w UI (`IIQ`, `IIR`, `APS`, `CWDT`, `CoC`, `Proliferacja`, `Alch & Go`). Zachowujemy kultowy polski humor (*Zdzisław z Nadarzyna*, *Kowal Ignis*, *Tadek z Firmy*, *Jarek Lichwała*, *Obszczymur*, *Koris*, *Twojego Taty*).
   - ZERO starych paczek audio Kenney / `.ogg` / `.mp3` — wyłącznie autorskie `.wav` w `img/audio/custom/` i `img/audio/bgm/`.
5. **OBOWIĄZKOWA WERYFIKACJA PRZED ODDANIEM:**
   - `node -c` na wszystkich zmodyfikowanych skryptach, `npm test` **100% PASS (0 fail)**, symulacje walki na Mapach 6–8 i wszystkich 5 nowych stylach broni, **weryfikacja na żywo w przeglądarce przez Chrome DevTools MCP** (zrzuty: Kryjówka, Walka na Mapach 6–8, nowe Style Broni, Drzewko `[T]`, Astrolabium `[M]`, Dialogi) oraz wpis w Handoff Logu `ROADMAP.md` i odhaczenie checkboxów `[x]` w `docs/ASSET_PROMPTS_TODO.md`.

---

## 0B. Stan Wyjściowy (`v0.9.7` — JUŻ ZROBIONE I PRZETESTOWANE — NIE DUBLOWAĆ!)

Poniższe elementy są **już w pełni wdrożone w kodzie i na dysku (`10/10` testów PASS)** — agent realizujący `v0.9.8` traktuje je jako gotowy fundament i **NIE pisze ich od nowa ani nie nadpisuje**:

1. **Gotowe i wpięte grafiki (`31 / 133` z `ASSET_PROMPTS_TODO.md` + `54/54 V070_ASSETS` + prolog wideo):**
   - **`P0 (3/3 ✅)`:** `runic_mine_sheet.png`, `staff_supernova_beam_sheet.png`, `sword_cyclone_sheet.png`.
   - **`P1 (22/22 ✅)`:** wszystkie `13/13` modułowych klocków terenu/mostów/propów w `ACT2_MODULAR_KIT` (`ready: true` + `preload()` w `HordeRenderer`), `6/6` przeszkód (`obstacle_{mire,frost,chancery}_{sheet,alt}.png`) z `12/12` szablonami `OBSTACLE_TEMPLATES` (`0` kolizji z przepaściami i propami), `3/3` segmentów Klatek Jarvana (`cage_{mire,frost,chancery}_sheet.png`).
   - **`P2 (6/16 ✅)`:** pełne 3-paskowe animacje PNG (`idle 4×1`, `attack 3×1`, `special 3×1`) dla **Księcia Boruty** (`isPlaceholderArt: false`) i **Marzanny** (`isPlaceholderArt: false`). *(Do wpięcia w `v0.9.8` zostały wyłącznie: Kronos `P2.7–P2.9`, 6 VFX faz `P2.10–P2.15` i Trofea `P2.16`.)*
   - **`P5` prolog wideo:** `img/cutscenes/intro_piotrek.mp4` już podpięty w `horde_story.js`.
2. **Pełnoprawne Mapy 6, 7 i 8 w Atlasie (ZERO trybu „blueprint”):**
   - Biomy 6–8 (`amber_plague_mire`, `eternal_frost_bastion`, `golden_chancery_of_time`) są już natywnymi Mapami 6–8 w `Astrolabium [M]` z automatyczną pętlą od Mapy 9+ i rosnącym `mLvl` (`highestTier` awansuje płynnie `5 → 6 → 7 → 8 → 9+`).
   - W `index.html` `horde_act2_biomes.js` jest ładowany **przed** `horde_renderer.js` (pilnowane testem regresji w `tests/horde_game.test.cjs`), `HordeRenderer` rysuje pełną topologię wysp/przepaści/mostów/tarczy zegara, animowane propy (`mire_spore_bulb_sheet`, `frost_brazier_sheet`, `frost_prism_sheet`, `chancery_hourglass_sheet`) oraz **obrys topologii i mostów na minimapie** (`drawMinimap`).
   - Działają już: fizyka rim-sliding (`constrainToWalkable`), nawigacja przez mosty (`getNavigationTarget` — `0%` blokowania), osiągalność `6/6` eventów, łupów i portali wyjściowych.
3. **Rdzeń mechanik środowiskowych, ataków Bossów, Trofeów, Audio i HUD:**
   - W `scripts/modules/horde_act2_biomes.js` działają już bazowe wersje mechanik: Bulwy Zarodnikowe + Pęd Mostów (Biom 6), Koksowniki + Biały Szkwał + Pryzmaty (dla pocisków gracza) + strefa Czarnego Lodu (Biom 7), Wskazówka + Gong Godziny + Bańki Przyspieszenia/Zatrzymania + 2 Klepsydry (Biom 8) oraz 3-wzorcowe `spawnAct2BossSignature` dla Boruty, Marzanny i Kronosa. **W `v0.9.8` te funkcje ROZBUDOWUJEMY/ZASTĘPUJEMY w miejscu (tylko brakujące delty!), zamiast tworzyć drugie równoległe timery/systemy.**
   - `eng.bossTrophies` już zlicza zabicia `PrinceBoruta`, `MarzannaNorth`, `ArchWatchmakerKronos`.
   - W `scripts/audio_engine.js` działają już aliasy `clock_gong`, `ui_click` oraz tymczasowe aliasy BGM Aktu II (`amber_plague_mire`, `eternal_frost_bastion`, `golden_chancery_of_time`, `6/7/8`) z testem w `tests/audio_engine.test.cjs`.
   - Mikstura Leczenia jest już pod `[F]` (z aliasem `[H]` i kliknięciem Kuli Krwi) — nie cofać tej zmiany!

---

## 1. Trzy Filary Patcha `v0.9.8` & Architektura Nowych Modułów

| Filar | Zakres | Nowe / Zmieniane Pliki |
|---|---|---|
| **Filar 0: Dev Tools / QA Bridge (Na Sam Początek!)** | Niewidoczny dla zwykłych graczy moduł narzędzi deweloperskich (`window.__hordeDev` + opcjonalny panel pod `?dev=1`), dzięki któremu agent AI w Chrome DevTools MCP może **w 1 sekundę przetestować każdą z 8 map, każdego z 15 mobów, każdą fazę 3 Bossów, wszystkie 20 Stylów Broni, 6 Unikatów, 3 Afiksy, Eventy i Dialogi** + automatycznie wyłapać 404/błędy assetów! | **NOWY:** `scripts/modules/horde_devtools.js` (`~220` linii). |
| **Filar 1: Pełny Akt II („Spadek po Lichwale” — Mapy 6, 7, 8)** | 100% zgodności z [`docs/NEW_LOCATIONS_CONCEPT.md`](NEW_LOCATIONS_CONCEPT.md): wszystkie mechaniki środowiskowe 3 biomów, **15 dedykowanych mobów (`3×1`)**, **3 wielofazowi Bossowie** (Boruta, Marzanna, Kronos z 3 paskami PNG + 6 VFX faz), **6 Unikatów Bossów**, **3 Afiksy Map (`18 → 21`)**, Ściana Trofeów (`5 → 8`), **Fabuła Aktu II + 8 Portretów PNG**, **3 BGM + SFX**. | **NOWE:** `scripts/modules/horde_act2_content.js` (`~440` linii), `scripts/modules/horde_act2_bosses.js` (`~440` linii).<br>**AKTUALIZACJA:** `horde_act2_biomes.js`, `content_catalog.js`, `audio_engine.js`, `horde_story.js`, `horde_story_ui.js`, `horde_renderer.js`, `horde_app.js`. |
| **Filar 2: Totalne „Zero Geometrii” (`P4` + `P6`)** | Podmiana **100% pozostałych placeholderów `ctx.*`** z audytu kodu: 10 VFX obecnych Stylów Broni (`P4.1–P4.10`, w tym Balista i Deszcz Strzał!), ramki klejnotów, rzędy 3–4 biegu bohatera (`P4.11–P4.14`), podstawowe ataki broni, Parada/Bariera, Promień/Łańcuch/Piorun/Level-Up, Aury Keystonów, Eventy Areny (zero `🖐️` i pentagramu `lineTo`!), Telegrafy, animowana Kryjówka, wskazówka zegara Aktu II oraz **24 malowane ikony PNG + rozbłysk + gotyckie tło w Drzewku `[T]`** (`P6.1–P6.35`). | **AKTUALIZACJA:** `content_catalog.js` (rejestr `V055_ASSETS` / `V070_ASSETS`), `horde_renderer.js`, `horde_predator_ai.js`, `horde_act2_biomes.js`, `horde_skill_tree_ui.js`. |
| **Filar 3: Drzewko 2.0+ — 5 Nowych Game-Changing 4. Stylów Broni (`1 z 4` + `P7`)** | Rozszerzenie 5 Komnat Broni z `3` do **`4` ekskluzywnych gałęzi Stylu** (`1 z 4` per broń) + pełna implementacja 5 radykalnie nowych rodzajów ataku z własnymi bytami, synergią z `[C]`/`[SPACJA]`/`[Q]`/Maną, pełnym DPS/Kill Logiem i 10 dedykowanymi arkuszami PNG (`P7.1–P7.10`). | **NOWY:** `scripts/modules/horde_weapon_styles_v2.js` (`~460` linii).<br>**AKTUALIZACJA:** `horde_skill_tree_data.js`, `horde_skill_tree.js`, `horde_skill_tree_combat.js`, `horde_skill_tree_ui.js`, `horde_renderer.js`, `horde_game.js` (minimalne hooki delegujące). |

### Kolejność ładowania nowych modułów w `index.html` (100% zgodna z `file://`!)
Dodać `<script defer>` w `index.html` **przed** `horde_renderer.js` i `horde_game.js`:
1. `scripts/modules/horde_act2_content.js` *(po `content_catalog.js`, przed `horde_act2_biomes.js`)*
2. `scripts/modules/horde_act2_bosses.js` *(po `horde_act2_biomes.js`, przed `horde_renderer.js`)*
3. `scripts/modules/horde_weapon_styles_v2.js` *(po `horde_skill_tree_combat.js`, przed `horde_renderer.js`)*
4. `scripts/modules/horde_devtools.js` *(po `horde_app.js`, przed `horde_game.js` — 100% pasywny dla zwykłego gracza, zero wpływu na DOM bez `?dev=1`!)*
*(I natychmiast zaktualizować tabelę plików w `AGENTS.md`!)*

---

## 2. Szczegółowy Harmonogram Wdrożenia (`Partia 0 → Partia 8`)

### Partia 0 — Narzędzia Deweloperskie & QA Bridge do Natychmiastowego Testowania w Przeglądarce (`scripts/modules/horde_devtools.js`)
**Robimy to jako PIERWSZY krok**, aby w trakcie i na końcu wdrożenia agent AI mógł w **Chrome DevTools MCP** natychmiast skoczyć w każde miejsce gry i zweryfikować na żywo 100% nowych grafik i mechanik bez ręcznego grindowania fal!
- [ ] **0.1. Czysty moduł `scripts/modules/horde_devtools.js` (`~220` linii, `window.__hordeDev` + `window.Game.DevTools`):**
  - **100% niewidoczny w normalnej grze** (nie narusza Kontraktu DOM i nie zaśmieca HUD; opcjonalny kompaktowy panel overlay pojawia się WYŁĄCZNIE przy `?dev=1` lub po wywołaniu `window.__hordeDev.togglePanel()`).
  - **Komendy nawigacji i map:**
    - `goMap(tier, { mods = [], difficulty = "normal", skipIntro = true })` — natychmiast przenosi bohatera na dowolną Mapę `1–8` (np. `6` Topielisko, `7` Bastion Szronu, `8` Złota Kancelaria) z wybranymi afiksami (`spore_bloom`, `frost_mirrors`, `time_dilation`).
    - `goHideout()` + `unlockAllTrophies()` — powrót do Kryjówki i odblokowanie wszystkich `8` tarcz na Ścianie Trofeów.
  - **Komendy walki, mobów i faz bossów:**
    - `spawnMob(mobId, count = 3)` oraz `spawnBiomeRoster()` — spawnuje konkretnego moba lub komplet 5 ról bieżącego biomu w bezpiecznej odległości przed bohaterem.
    - `spawnBoss(phase = 1)` oraz `setBossPhase(phase)` — spawnuje Bossa bieżącej mapy i ustawia HP/fazę (`1 / 2 / 3`), natychmiast odpalając jego sygnaturowe mechaniki (Jęzor / Bąble Boruty, Absolutne Zero / Sobowtór Marzanny, 3 Zębatki / `CZAS STOP!` Kronosa).
    - `triggerEvent(eventId)` — natychmiast odpala dowolny event (`blood_ritual`, `breach_v2`, `storm_obelisk`, `twin_shrines`) lub zdarzenie biomowe (Przypływ, Biały Szkwał, Gong Godziny).
  - **Komendy buildów, Drzewka i fabuły:**
    - `equipStyle(weaponClass, keystoneId)` — wyposaża broń danej klasy (`sword`, `bow`, `daggers`, `warhammer`, `staff`), przydziela punkty i automatycznie alokuje najkrótszą ścieżkę BFS do wskazanego Stylu Broni (obsługuje wszystkie `15` obecnych stylów + `5` nowych 4. Stylów z `P7`!).
    - `equipUnique(uniqueId)` / `giveAct2Uniques()` — zakłada / wrzuca do plecaka 6 Unikatów Aktu II.
    - `playDialog(dialogId)` — natychmiast wyświetla wybrany dialog fabularny Aktu II z portretami PNG `P5.1–P5.8`.
    - `godMode(enabled = true)` + `fullMana()` + `grantSkillPoints(n)` + `triggerLevelUpFx()` + `spawnLegendaryDrop()` — błyskawiczna weryfikacja VFX Level-Up, Pioruna Legendy i przeżywalności podczas robienia zrzutów.
  - **Automatyczny audytor live `auditVisuals()`:**
    - Zwraca czytelny obiekt JSON: bieżący biom/stan, zmierzone FPS, listę wszystkich obrazków w cache `HordeRenderer` o stanie `broken / naturalWidth === 0` (`0` = sukces!), aktywne byty/klony/wieżyczki/czarne dziury/fazy bossa oraz listę błędów konsoli.
- [ ] **0.2. Test jednostkowy w `tests/horde_game.test.cjs`:** potwierdzenie ładowania `horde_devtools.js`, poprawności `goMap(6/7/8)`, `spawnBoss`, `equipStyle` i zerowego wpływu na zapis `localStorage` zwykłego gracza (flaga `godMode` nigdy nie zapisuje się w slocie kampanii!).

---

### Partia 1 — Pipeline Obróbki, Walidacji & Wpięcia Pozostałych Grafik (`102` brakujące pliki; `P0`/`P1`/`Boruta`/`Marzanna` już DONE ✅)
- [ ] **1.1. Inwentaryzacja dostarczonych plików:** zeskanować paczkę grafik dostarczoną przez użytkownika i dopasować 1:1 do **brakujących** ścieżek z [`docs/ASSET_PROMPTS_TODO.md`](ASSET_PROMPTS_TODO.md) (`P2.7–P2.16` [10], `P3.1–P3.25` [25], `P4.1–P4.14` [14], `P5.1–P5.8` [8], `P6.1–P6.35` [35], `P7.1–P7.10` [10] — **NIE nadpisywać** już wpiętych `P0`, `P1` ani 6 pasków Boruty i Marzanny `P2.1–P2.6`, chyba że użytkownik wyraźnie podmienia konkretny plik!).
- [ ] **1.2. Czyszczenie i normalizacja klatek:**
  - Dla sprite'ów **RGBA** (Kronos, 15 mobów, 6 unikatów, portrety, trofea, propy Kryjówki, wieżyczka Balisty, ikony Drzewka): precyzyjne wycięcie tła (zero białych/czarnych/magentowych obwódek), wyrównanie podstawy stóp/kotwicy, kontrola kierunku (`facesLeft: true` dla mobów i bossów; `facesRight` dla bohatera i wieżyczki Balisty; symetryczna wyśrodkowana kula w klatce 3 dla 3 Turlaczy Aktu II!) i przycięcie do dokładnej siatki (`3×1`, `4×1`, `6×1`, `8×3`).
  - Dla sprite'ów **VFX addytywnych (`#000000`)**: czyste czarne tło bez szarego „kwadratu” na krawędziach, identyczne wyśrodkowanie we wszystkich komórkach (`6×1` / `8×1` / `6×2` / `6×3` / `6×4`).
  - Dla rzędów 3–4 biegu bohatera (`P4.13`, `P4.14`): sklejenie z rzędami 0–2 w jednolity arkusz `img/player/v3/hero_run_6f.png` (`1680×1400`, `6×5`, identyczna żółta twarz z dużymi białymi oczami i zielonym kapturem!).
- [ ] **1.3. Weryfikacja wzrokowa (`read_file`):** otworzyć wybrane paski/arkusze po obróbce, potwierdzić brak artefaktów i odhaczyć `[x]` w [`docs/ASSET_PROMPTS_TODO.md`](ASSET_PROMPTS_TODO.md).
- [ ] **1.4. Rejestracja w `scripts/content_catalog.js`:** dopisać wszystkie nowe arkusze z `P4`, `P6`, `P7` i `P2.10–P2.16` do `V070_ASSETS` / `V055_ASSETS` (`needsNanoBanana: false`), z pełnym `preload()` w `HordeRenderer`.

---

### Partia 2 — Totalna Eliminacja Placeholderów `ctx.*` („Zero Geometrii” 100% — `P4` + `P6`)
Każdy punkt poniżej ma dokładny hak w kodzie — zamieniamy pozostałą geometrię `ctx.*` na wieloklatkowe arkusze PNG (z bezpiecznym fallbackiem tylko na wypadek braku konkretnego pliku w paczce; **`P0.1–P0.3` i `P1.1–P1.22` są już wpięte w `v0.9.7` — nie ruszać!**):

- [ ] **2.1. 10 VFX Obecnych Stylów Broni (`P4.1–P4.10`) w `horde_renderer.js`:**
  - `drawProj`: podmienić wielokąty/łuki/romby na `bow_ballista_bolt_sheet` (`P4.3`), `sword_horizon_wave_sheet` (`P4.5`), `dagger_fan_blade_sheet` (`P4.8`), `staff_prism_comet_sheet` (`P4.10`).
  - `drawArrowRains`: podmienić elipsy i 12 kresek na `bow_arrow_rain_sheet` (`P4.2` — K1–K2 wlot strzał, K3–K4 gęsty ostrzał, K5–K6 wygaszanie).
  - `drawShadowClones`: podmienić fioletową kreskę doskoku i kółko aury na `dagger_shadow_clone_sheet` (`P4.1`).
  - `drawBolt` (`b.thick`): podmienić łamaną linię Młota Burzy na obracany/kafelkowany `hammer_storm_arc_sheet` (`P4.4`).
  - `drawParticle`: podmienić rozbłyski `riposte_judgment`, `anvil_burst`, `toxic_burst` na dedykowane `sword_riposte_judgment_sheet` (`P4.6`), `hammer_anvil_wave_sheet` (`P4.7`), `dagger_toxic_plague_sheet` (`P4.9`) — i usunąć doklejone gołe elipsy `ctx.ellipse`!
- [ ] **2.2. Podstawowe Ataki Broni & Parada/Bariera (`P6.1–P6.5`) w `horde_renderer.js`:**
  - `drawParticle`: `slash` → `sword_slash_arc_sheet` (`P6.1`), `dagger_x` → `dagger_x_slash_sheet` (`P6.2`), `hammer_slam` → `hammer_seismic_slam_sheet` (`P6.3`).
  - `drawProj`: strzały Łuku / *Łuku Rykoszetu* → `bow_ricochet_arrow_sheet` (`P6.4`).
  - `drawHero`: Parada `[SPACJA]` (sześciokąt `lineTo`) → `hero_guard_parry_dome_sheet` Rząd 0, Bariera (`arc`) → Rząd 1 (`P6.5`).
- [ ] **2.3. Zaklęcia, Promienie, Błyskawice & Level-Up (`P6.6–P6.12`) w `horde_renderer.js`:**
  - `drawBeams` → `light_beam_sheet` (`P6.6`), `drawBolt` (zwykły) → `chain_lightning_arc_sheet` (`P6.7`), `drawBolt` (`isSkyStrike`) → `sky_legendary_strike_sheet` (`P6.8`), `drawLevelUpFx` → `levelup_pillar_sheet` (`P6.9`).
  - `drawParticle`: `echo_ripple` → `spell_echo_ripple_sheet` (`P6.10`), `blood_verdict`/`blood_sigil` → `blood_verdict_slash_sheet` (`P6.11`), `fork_starburst` → `fork_starburst_sheet` (`P6.12`).
- [ ] **2.4. Aury Bohatera & Keystony (`P6.13–P6.16`) w `horde_renderer.js`:**
  - `drawHero`: `frenzyStacks` → `hero_frenzy_aura_sheet` (`P6.13`), `shadowStep`/`speedBuff` → `hero_shadow_step_sheet` (`P6.14`), `thcBuffTimer` → `hero_thc_aura_sheet` (`P6.15`).
  - `drawHeroKeystoneAuras`: wszystkie 8 Keystonów → 4 rzędy `keystone_auras_sheet` (`P6.16`).
- [ ] **2.5. Eventy Areny, Szczeliny, Telegrafy & Statusy (`P6.17–P6.24`) w `horde_renderer.js` + `horde_predator_ai.js`:**
  - `drawSpawnRifts` → `spawn_rift_sheet` (`P6.17`); `drawPhysicalMapEventFloor` (`blood_ritual`) → `event_blood_ritual_sheet` (`P6.18`, zero ręcznego pentagramu!); `breach_v2` Dłoń Wyłomu → `event_breach_hand_sheet` (`P6.19`, zero emoji `🖐️`!); `drawBreachFloor`/`breach_v2` → `event_breach_ring_sheet` (`P6.20`).
  - `drawEnemyTelegraphs` + `drawHazard` + `horde_predator_ai.js` (`drawFloorEffects`): korytarz szarży/skoku/pasa → `telegraph_charge_lane_sheet` (`P6.21`); laser snajpera/cięcia widma → `telegraph_sniper_laser_sheet` (`P6.22`); stożek/oponka → `telegraph_cone_donut_sheet` (`P6.23`).
  - `drawEnemy` + `horde_predator_ai.js`: `exposedTimer` / `stunTimer` / `shockTimer` / `cursedGround` → 3 rzędy `status_overlays_sheet` (`P6.24`).
- [ ] **2.6. Animowane Struktury Kryjówki, Areny & Zegar Aktu II (`P6.25–P6.32`):**
  - `drawHideoutStation` & `drawHideoutPortal`: wpiąć 6-klatkowe `ignis_forge_sheet`, `contract_board_sheet`, `weapon_rack_sheet`, `vendor_cart_sheet`, `map_device_pedestal_sheet` (zastępuje przerywaną elipsę pod portalem!).
  - `drawArenaProp` & `drawPhysicalMapEventFloor`: wpiąć `arena_shrines_sheet` (Kryształ Pędu + Obelisk Burzy) i `twin_shrine_sheet` (Furia vs Bastion).
  - `horde_act2_biomes.js` → `drawFloorTopology`: wskazówka sekundnika w Biomie 8 → `act2_clock_hand_sheet` (`P6.32`), bańki dylatacji czasu → `chancery_time_zone_sheet` (`P2.15`).
- [ ] **2.7. Drzewko Umiejętności UI `[T]` (`P6.33–P6.35`) + Fix Buga Wizualnego Resetu Drzewka w `horde_skill_tree_ui.js`:**
  - Podmienić wszystkie znaki tekstowe `ICON_GLYPHS` (`ctx.fillText`) na wycinanie malowanych ikon z `skill_tree_icons_sheet.png` (`8×3`, `64×64`, w tym złoto-czerwona kłódka w komórce `[2,6]` dla wykluczonych stylów!).
  - Podmienić `bursts` (`ctx.arc`) na 6-klatkowy `skill_node_unlock_burst_sheet.png` (`P6.34`).
  - Podłożyć gotyckie tło `skill_tree_constellation_bg.png` (`P6.35`) w `drawFrame` (0 `shadowBlur`, 60 FPS pan/zoom!).
  - **🐛 FIX BUGA WIZUALNEGO RESETU / ZWROTU BRONI (`horde_skill_tree_ui.js` linie `1184–1208` + `horde_game.js`):** po zdjęciu/zmianie broni pod którą był wybrany Keystone i kliknięciu **`Reset` (`#st-btn-respec`)** lub **`Zwrot Broni` (`#st-btn-refund-weapon`)**, `view.selectedId` nadal wskazywał na stary Keystone i `computeHoverPath(hoveredId || view.selectedId)` zostawiał świecącą niebieską ścieżkę na całym Canvasie (wyglądającą jakby punkty nadal były rozdane!). **Naprawa:** przy `respecSkillTree()` i `refundInactiveWeaponSkillNodes()` bezwzględnie resetować `view.selectedId = CATALOG.startId`, `hoveredId = null`, wyczyścić `hoverPathSet`/`hoverEdgeSet`, ukryć hover tooltip oraz w silniku wyzerować aktywne efekty/stany zresetowanych Keystonów (np. `shadowClones`, `cycloneActiveTimer`, `supernovaBeam`, `anvilStacks`, `ricochetWindStacks`, wieżyczki/ostrza/czarne dziury z `P7`) + dodać test regresyjny!
  - **🐛 KRYTYCZNY FIX BUGA OSADZANIA KLEJNOTÓW W `[L]` (po włożeniu 1 klejnotu nie da się już włożyć ŻADNEGO kolejnego bez F5!):** dotyczy CAŁYCH klejnotów (m.in. `Runiczna Mina`, `Skupiony Strzał` i wszystkie pozostałe wsparcia/zaklęcia). Sprawdzić dokładną przyczynę w `scripts/horde_game.js` (`socketGemUid` → synchroniczne `this.emit("state_changed")` w linii `10829` niszczące DOM w trakcie `performSocketUid`/`drop` zanim `dragend` się wykona, `getGemByUid` `String(uid)`, `syncSpellSlotRefs`) oraz `scripts/modules/horde_app.js` (`renderSpellsModal` wywoływany podwójnie przez `state_changed` + `performSocketUid`, stan `this._draggingGem` / `this._selectedGem`, błędy konsoli). Naprawić tak, aby można było swobodnie włożyć **4+ klejnoty z rzędu** (zarówno kliknięciem, jak i Drag & Drop, bez F5!) dla wszystkich 14 zaklęć × 39 wsparć + pokryć testem regresyjnym i zweryfikować na żywo w Chrome DevTools MCP!
  - Opcjonalnie podpiąć ramki klejnotów `skill_crystal_frame.png` / `support_orb_frame.png` (`P4.11–P4.12`) w `[L]`.

---

### Partia 3 — Pełny Akt II: 15 Dedykowanych Mobów (`3×1`) & 100% Mechanik Środowiskowych Map 6–8 (`docs/NEW_LOCATIONS_CONCEPT.md`)
Nowy moduł **`scripts/modules/horde_act2_content.js`** (`< ~460` linii) + dopięcie `horde_act2_biomes.js`:

- [ ] **3.1. Dopięcie brakujących delt mechanik środowiskowych z `NEW_LOCATIONS_CONCEPT.md` w `horde_act2_biomes.js` (rozbudowa istniejącego `update()` / `onProjectileTick()` — NIE dublować istniejących obiektów!):**
  - **Biom 6 (*Topielisko Zarazy*):**
    - *Już działa (`v0.9.7`):* 4 interaktywne **Bulwy Zarodnikowe** (detonacja atakiem/pociskiem/promieniem → chmura `190 px` na `4s`, `Jad` + `2× Sunder`) oraz **Pęd Mostów** (`+10%` ruchu na mostach).
    - *Dopiąć w `v0.9.8`:* wyrównać Pęd Mostów do **`+12%`** + dodać cykliczny **Przypływ Bagienny (co `20s` na `5s`)** zalewający zewnętrzne brzegi wysp (nakłada lekkie *Grzęźnięcie* **`-18%` ruchu**, nie blokuje ataków/zaklęć, **`[SPACJA]` oczyszcza je na `2.5s`**, z zachowaniem niepłaskich przepaści!).
  - **Biom 7 (*Bastion Wiecznego Szronu*):**
    - *Już działa (`v0.9.7`):* 4 **Koksowniki Ciepła** (podejście, krąg `240 px`, `+12%` Kryta, `+15%` Reg. Many) + **Biały Szkwał** (co `22s` na `6s`, 3 stosy *Wychłodzenia*) + 4 **Kryształowe Pryzmaty** rozszczepiające pociski **gracza** (`±32°`, `+15%` obr.) + strefa **Czarnego Lodu** (`+18%` ruchu).
    - *Dopiąć w `v0.9.8`:* rozpalanie Koksowników także **ciosem / zaklęciem / pociskiem** (nie tylko podejściem), odbijanie/rozszczepianie o Pryzmaty także **wrogich włóczni** (*Krystaliczny Snajper* / *Marzanna*), oraz lekką **bezwładność ślizgu** (płynny dryf `vx/vy` przy zmianie kierunku `WASD`) na Czarnym Lodzie.
  - **Biom 8 (*Złota Kancelaria Czasu*):**
    - *Już działa (`v0.9.7`):* obracająca się **Wskazówka Sekundnika** + **Gong Godziny** (co `12s`, `5.5s` trwania, `195 px`: Złota Strefa Przyspieszenia dla bohatera + Obsydianowa Strefa Zatrzymania spowalniająca wrogów i ich pociski o `-55%`) + **2 Odwracane Klepsydry Czasu** (podejście/atak/pocisk/promień → `-25%` CD zaklęć i `[SPACJI]` + fala spowolnienia `250 px` + `clock_gong`).
    - *Dopiąć w `v0.9.8`:* podmienić linię/gradient na `act2_clock_hand_sheet.png` (`P6.32`) i `chancery_time_zone_sheet.png` (`P2.15`) oraz dodać efekt Złotej Strefy Przyspieszenia także na wrogów w środku (ryzyko vs nagroda wg konceptu).
- [ ] **3.2. Rejestracja i zachowania wszystkich 15 Mobów Aktu II (`img/enemies/v3/<id>_sheet.png`, `768×256`, `3×1`, `facesLeft: true`):**
  - **Biom 6:**
    1. `mud_leecher` (*Błotny Pijawiec*, `pressure`): brak kary za grzęzawisko, krótki skok + `Jad` + leczenie za `15%` zadanych obrażeń.
    2. `spore_spitter` (*Grzybny Plujec*, `specialist`): strzał łukiem tworzący `3.5s` parujące **grzybki-miny** wybuchające przy podejściu.
    3. `mire_shell_roller` (*Kolczasty Toczek Bagienny*, `roller`): ślad śluzu `2.5s` (`-25%` ruchu); uderzenie w pień = **Pinball Stun (`1.8s`, `+50%` DMG)**.
    4. `root_weaver` (*Tkaczka Korzeni*, `cage_architect`): Krąg Wierzbowych Korzeni (`cage_mire_sheet.png`); rozbicie segmentu rani sąsiednie moby wybuchem kolców.
    5. `swamp_shaman` (*Szaman Mokradeł*, `commander`): Aura Regeneracji (`+3% HP/s`, odporność na slow) dla maks. 6 sojuszników; śmierć → Złamanie Morale + `4s` kałuża **Oczyszczającego Nektaru** leczącego bohatera!
  - **Biom 7:**
    6. `frost_shadow_wolf` (*Szronowy Wilk Cienia*, `pressure`): watahy 3–5 szt., ścinanie zakrętów (flanking), krótki `Mróz`.
    7. `crystal_sniper` (*Krystaliczny Snajper*, `specialist`): `1.1s` błękitna linia celowania (`telegraph_sniper_laser_sheet`, **widoczna razem z kątem odbicia od Pryzmatu!**) + szybka Lodowa Włócznia odbijająca się raz o Pryzmat.
    8. `avalanche_yeti` (*Lawinowy Toczek Yeti*, `roller`): w trakcie turlania rośnie promień i obrażenia; rozbicie o Koksownik/Pryzmat/filar = **Pinball Stun (`1.8s`, `+50%` DMG)**.
    9. `frost_sculptor` (*Rzeźbiarz Szronu*, `cage_architect`): Pierścień Ostrych Sopli (`cage_frost_sheet.png`); zniszczony sopel wystrzeliwuje odłamki lodu (`120 px`) raniące wrogów.
    10. `ice_guard_jarl` (*Jarl Lodowej Gwardii*, `commander`): **Tarcza Szronu** (`+20%` bariery + `12%` odbicia w zwarciu) dla 6 sojuszników; śmierć odpala Złamanie Morale + **Kruszenie Mrozu** na całej eskorcie!
  - **Biom 8:**
    11. `clockwork_spider` (*Złoty Zegarkowiec*, `pressure`): tyka coraz szybciej — po `4.5s` pościgu wykonuje **Chrono-Skok (`180 px`)** i wybucha złotym pyłem.
    12. `debt_scribe` (*Skryba Długu*, `specialist`): **Weksle Piętna** zostawiające złote pieczęcie wysysające `12%` Many i spowalniające; zabicie Skryby natychmiast zwraca bohaterowi **`+25%` Many**!
    13. `brass_cog_roller` (*Mosiężne Koło Zębate*, `roller`): po każdym odbiciu przyspiesza `+15%` i nakłada `Krwawienie`; zakleszczenie o Klepsydrę/Monolit = **Pinball Stun (`2.0s`, `+50%` DMG)**.
    14. `hourglass_warden` (*Strażnik Klepsydry*, `cage_architect`): Krąg Rzymskich Cyfr (`cage_chancery_sheet.png`); w środku CD zaklęć gracza biegnie o `20%` wolniej aż do ucieczki lub rozbicia cyfry.
    15. `eternity_auditor` (*Audytor Wieczności*, `commander`): **Aura Przyspieszenia Czasu** (`+25%` APS, `-25%` CD) dla 6 sojuszników; śmierć wywołuje Złamanie Morale + **Złote Zatrzymanie Czasu (`2.0s` unieruchomienia podwładnych)**!
- [ ] **3.3. Przełączenie `ACT2_BIOMES` z tymczasowych mobów Aktu I na 15 docelowych `plannedMobs`** + scalenie z `EXPANSION_ENEMIES` i `TACTICAL_ROSTER_BY_BIOME`.

---

### Partia 4 — Pełne Wielofazowe Walki 3 Bossów Aktu II (100% `NEW_LOCATIONS_CONCEPT.md`)
Nowy moduł **`scripts/modules/horde_act2_bosses.js`** (`< ~450` linii) — **przejmuje i rozbudowuje istniejące `HordeAct2Biomes.spawnAct2BossSignature`** (delegacja z jednego miejsca w `triggerBossSignatureAttack`, ZERO zdublowanych ataków bossa!). Paski PNG Boruty (`P2.1–P2.3`) i Marzanny (`P2.4–P2.6`) są już wpięte (`isPlaceholderArt: false`), więc podmieniamy tylko **Kronosa (`P2.7–P2.9`, `isPlaceholderArt: false`)** oraz podpinamy 6 VFX faz (`P2.10–P2.15`):

- [ ] **4.1. Książę Boruta (`PrinceBoruta`, Biom 6):**
  - **Faza 1 (`100%–65%`):** *Skok-Zmiażdżenie* (krąg + 6 pocisków błota) + *Strzał Jęzorem* (`0.85s` telegrafu, `boss_boruta_tongue_sheet.png`). **Kontra:** schowanie się za przeszkodą (raycast) LUB **Idealna Parada `[SPACJA]`** przykleja/odbija jęzor → **Ogłuszenie Boruty na `2.0s` (`+35%` otrzymywanych obrażeń)**!
  - **Faza 2 (`65%–30%`):** Eskorta *Błotnych Pijawców* + 5 fizycznych, rozbijalnych **Bąbli Miazmy** (`boss_boruta_bubble_sheet.png`, celowalne `[C]` i bronią). Nietknięty bąbel pęka po `4s` w wielką kałużę Jadu; **zniszczony zadaje Borucie `3%` Maks. HP obrażeń zwrotnych** i przerywa jego regenerację!
  - **Faza 3 (`30%–0%`):** **Potrójny Skok** zostawiający przy każdym lądowaniu krzyż toksycznej plazmy, `+20%` tempa ataków oraz podwójny wachlarz jęzora z bezpieczną luką w środku.
- [ ] **4.2. Marzanna (`MarzannaNorth`, Biom 7):**
  - **Faza 1 (`100%–65%`):** Stawia 3 tymczasowe **Kryształowe Pryzmaty** i strzela w nie wiązkami mrozu (rozszczepienie `±35°` w czytelną siatkę promieni) + szeroki **Sierp Zimy** (`Mróz` + `Krwawienie`).
  - **Faza 2 (`65%–30%`):** Przy `65%` gasi 2 Koksowniki i przyzywa watahę *Szronowych Wilków*. Co `14s` ładuje **`2.8s` Absolutne Zero** (`boss_marzanna_blizzard_sheet.png`) — śmiertelna zamieć na CAŁEJ arenie **POZA kręgami rozpalonych Koksowników**!
  - **Faza 3 (`30%–0%`):** Co `3.5s` lodowe gejzery w linii za bohaterem + przywołanie **Lodowego Sobowtóra (`35%` HP Bossa)** powtarzającego jej cięcia i strzały z opóźnieniem `0.7s`. **Rozbicie Sobowtóra ogłusza prawdziwą Marzannę na `1.5s` (`+40%` obrażeń)**!
- [ ] **4.3. Arcyzegarmistrz Kronos (`ArchWatchmakerKronos`, Biom 8 — 3 paski `P2.7–P2.9`):**
  - **Faza 1 (`100%–70%`):** *Cięcie Sekundnika (`180°`)* + *Nożyce Północy* (2 krzyżujące się tory z bezpieczną kieszenią; Idealna Parada `[SPACJA]` otwiera `1.5s` okno darmowych obrażeń).
  - **Faza 2 (`70%–35%`):** Przy `70%` krzyczy *„KOREKTA BILANSU!”* — przez `5.0s` próbuje cofnąć czas (uleczyć `18%` HP), a na arenie pojawiają się **3 rozbijalne Złote Zębatki Kotwiczące** (`boss_kronos_gear_anchor_sheet.png`) połączone z nim strumieniem piasku. Każda rozbita Zębatka ucina leczenie o `1/3` (wszystkie 3 = **`0%` leczenia + `2.5s` ogłuszenia!**). Dodatkowo podwójna **Złota Wskazówka Laserowa** + **Złote Monety-Meteory**.
  - **Faza 3 (`35%–0%`):** Co `9.5s` ***CZAS STOP!*** — arena ciemnieje do złota/obsydianu na `1.8s`, w powietrzu zawisa **10 złotych ostrzy-wskazówek** (`boss_kronos_clockblade_sheet.png`) z wyraźnymi liniami lotu i bezpiecznymi polami; po Gongu wszystkie lecą jednocześnie, po czym Kronos łapie zadyszkę (**`2.2s` status Odsłonięty: `+40%` obrażeń**)!

---

### Partia 5 — 6 Unikatów Bossów Aktu II, 3 Afiksy Map (`18 → 21`) & Ściana Trofeów (`5 → 8`)
W `scripts/modules/horde_act2_content.js` + hooki w `horde_game.js`, `horde_renderer.js`, `content_catalog.js`:

- [ ] **5.1. 6 Unikatów (`img/items/act2/unique_*.png`, `P3.16–P3.21`, pełne działanie w walce + Kalkulator DPS + Kodeks Unikatów!):**
  1. **Kociołek Szuwarowego Alchemika** *(Fokus Kostura, Boruta)*: limit Jadu `5 → 10`; śmierć wroga z `≥4` Jadu → wybuch *Bursztynowej Zarazy* (`190 px`, transfer wszystkich statusów) + wybuchowy **Grzybny Chochoł** (`145%` Mocy Zaklęć + `Jad`).
  2. **Kołczan z Ości Boruty** *(Kołczan Łuku, Boruta)*: co 5. strzał **Zatruty Harpun** przebijający i przyciągający moby w ciasne skupisko + darmowy *Kwasowy Wybuch* (CD `3.5s`, nie zużywa ładunków).
  3. **Słomiana Korona Marzanny** *(Hełm, Marzanna)*: *Kruszenie Mrozu* / *Mroźne Okowy* nie usuwają Mrozu (raz na `2.5s`), przywołują na `1.8s` **Lodowy Sobowtór** powtarzający ostatnie zaklęcie za `45%` mocy i zwracają `+12%` Maks. Many.
  4. **Łyżwy Jarla z Podhala** *(Buty, Marzanna)*: odporność na spowolnienie i grzęźnięcie; `WASD` zostawia **Ścieżkę Szronu** (`-40%` ruchu wrogów); `[SPACJA]` wykonuje dodatkowy **Ślizg Przebicia (`145 px`)** zamrażający wrogów i dający `+25%` Kryta na `2.2s`.
  5. **Wskazówka Minutowa Kronosa** *(Miecz 1H, Kronos)*: ładunki *Tykania (1–12)* → na 12. ciosie **Złoty Gong (`260 px`)** zamrażający wrogów w czasie na `1.4s` (`+35%` otrzymywanych obrażeń) i skracający bieżące CD wszystkich zaklęć o `40%`!
  6. **Złoty Weksel Wieczności** *(Amulet, Kronos)*: **Kredyt Czasu** — śmiertelny cios cofa czas do `50%` HP i `50%` Many + odpycha falą złotego piasku + `1.2s` nietykalności (CD `90s`); `+20%` Złota, `+15%` Esencji, `+1%` DMG za każde `100` Złota zebrane na bieżącej mapie (maks. `+35%`).
- [ ] **5.2. 3 Nowe Afiksy Map (`MAP_MODS_V2`: `18 → 21`, herby `P3.22` `map_mods_act2_emblems_sheet.png`):**
  - `spore_bloom` (*Wykwit Zarodników*): co `6.5s` wyrastają `3` rozbijalne Grzyby Zarodnikowe (`2.4s` czasu; rozbicie rani moby za `14%` ich Maks. HP + Rozbicie Pancerza; nierozbity wybucha trującą mgłą `145 px`).
  - `frost_mirrors` (*Lustra Szronu*): `3` rotujące Lustra Lodu łączące się promieniem co `5s`, ale rozszczepiające pociski gracza na 2 odłamki za `60%` obrażeń.
  - `time_dilation` (*Dylatacja Czasu*): co `10s` naprzemienne Złota (`+30%` ruchu, `-25%` CD) i Obsydianowa (`-45%` ruchu i pocisków) bańka na dowolnej mapie Atlasu (`chancery_time_zone_sheet.png`).
- [ ] **5.3. Ściana Trofeów w Kryjówce (`5 → 8` tarcz):** dopisać 3 pozycje renderowane na ścianie dla `PrinceBoruta`, `MarzannaNorth`, `ArchWatchmakerKronos` z `boss_trophies_act2_sheet.png` (`P2.16` — `eng.bossTrophies` już zlicza te 3 ID!) oraz opcjonalny wizualny separator **Akt I (Mapy 1–5) / Akt II (Mapy 6–8)** w Astrolabium `[M]` *(bez ruszania działającej już natywnej pętli Map 1–8 → 9+)*.

---

### Partia 6 — Fabuła Aktu II, 8 Portretów PNG (`P5.1–P5.8`) & Autorskie Audio Aktu II (`P3.23–P3.25`)
- [ ] **6.1. Fabuła & 8 Portretów (`scripts/modules/horde_story.js` + `horde_story_ui.js`):**
  - Rozszerzyć `SPEAKERS` o `ignis`, `boruta`, `marzanna`, `kronos` i wpiąć wszystkie 8 portretów `256×256` (`img/portraits/portrait_*.png`, `P5.1–P5.8`) zamiast tymczasowych ikon sprzętu!
  - Dodać pełną linię 5 dialogów fabularnych z [`docs/NEW_LOCATIONS_CONCEPT.md`](NEW_LOCATIONS_CONCEPT.md) (po pokonaniu UFO Lichwały → po Borucie → po Marzannie → wejście do Złotej Kancelarii → Epilog po Kronosie) z zapisem flag `seenDialogs` per slot kampanii.
- [ ] **6.2. Autorskie Audio Aktu II (`scripts/audio_engine.js` — ZERO legacy audio!):**
  - Podmienić istniejące tymczasowe aliasy Aktu II w `BIOME_MUSIC_ALIASES` na 3 pełnoprawne wpisy `BIOME_MUSIC_TRACKS` (`img/audio/bgm/bgm_amber_plague_mire.wav`, `bgm_eternal_frost_bastion.wav`, `bgm_golden_chancery.wav` — `P3.23–P3.25`) i wyczyścić `bgmFallback` w `ACT2_BIOMES` gdy pliki są na dysku.
  - Podmienić tymczasowy alias `clock_gong: "anvil_ping"` na dedykowany autorski profil `.wav` (Gong Północy) + dodać SFX bagna/bulwy oraz trzasku pryzmatu/lodu w `img/audio/custom/` i zaktualizować testy w `tests/audio_engine.test.cjs`.

---

### Partia 7 — Drzewko 2.0+: 5 Nowych Game-Changing 4. Stylów Broni (`1 z 4`) & VFX (`P7.1–P7.10`)
Nowy moduł **`scripts/modules/horde_weapon_styles_v2.js`** (`< ~480` linii) + aktualizacja `horde_skill_tree_data.js`, `horde_skill_tree.js`, `horde_skill_tree_combat.js`, `horde_renderer.js`, `horde_game.js`:

- [ ] **7.1. Rozszerzenie Topologii Drzewka (`horde_skill_tree_data.js` + `horde_skill_tree.js`):**
  - Każda z 5 Komnat Broni dostaje **4. ekskluzywną gałąź Stylu** (`1 z 4` w ramach `exclusiveGroup: "style_<broń>"`, kąty np. `degOff: [-18, -6, +6, +18]` lub poszerzony łuk z gwarancją `minDist >= 100px`, zero nakładających się węzłów ani etykiet sektorów!).
  - Każdy nowy 4. Styl ma własną 4-węzłową ścieżkę wspierającą (`s1 → s2 → notable → s3 → keystone`) dopasowaną tematycznie do jego mechaniki + pełne tagi wyszukiwarki PL!
  - **Bezpieczna migracja zapisów:** istniejące zapisy `v0.9.6`/`v0.9.7` NIE tracą alokacji (wszystkie stare ID węzłów pozostają bez zmian!).
- [ ] **7.2. Implementacja 5 Game-Changing Mechanik w `horde_weapon_styles_v2.js` + Render `P7.1–P7.10`:**
  1. **⚔️ MIECZ — `ks_sword_flicker` (*Błysk Skrytego Miecza / Flicker Strike*):**
     - **ZYSK:** Atak podstawowy natychmiast teleportuje bohatera za plecy celu w zasięgu `340 px` (lub w stronę kursora `[C]`), tnie wszystkich wrogów na linii przelotu (`130%` Ataku + Krwawienie) i daje `0.22s` fazy ochrony (`40%` DR); co 3. skok odpala **Krzyżowe Rozcięcie (`210%` Ataku, `170 px`)**! *(Obsługa kolizji `constrainToWalkable` na Mapach 6–8, zero teleportu w przepaść!)*
     - **KOSZT:** `-30%` Pancerza z Tarczy i każde użycie spala `4` Many (przy braku Many wykonuje zwykły powolny cios bez teleportu).
     - **VFX (`P7.1–P7.2`):** `sword_flicker_dash_sheet.png` (`6×1`) + `sword_flicker_cross_sheet.png` (`6×1`).
  2. **🏹 ŁUK — `ks_bow_ballista_totems` (*Gniazdo Runicznych Balist*):**
     - **ZYSK:** Atak podstawowy stawia (pod bohaterem lub pod kursorem `[C]`, z zachowaniem `constrainToWalkable`) do **`3` autonomicznych Runicznych Wieżyczek Balistycznych (`8s`, maks. 3 aktywne)**, które same celują i strzelają Twoimi strzałami (`68%` Ataku, `100%` APS, dziedziczą `+strzały`, Przebicie, Kryt i statusy!). Użycie `[SPACJI]` lub `[Q]` wyzwala ze wszystkich aktywnych Balist **zsynchronizowaną Salwę Zaporową**!
     - **KOSZT:** Bohater NIE zadaje obrażeń własnym łukiem (atak podstawowy tylko stawia/odświeża Balistę) i każda nowa Balista kosztuje `10` Many.
     - **VFX (`P7.3–P7.4`):** `bow_turret_ballista_sheet.png` (`6×1` RGBA) + `bow_turret_shot_sheet.png` (`6×1`).
  3. **🗡️ SZTYLETY — `ks_daggers_sanguine_tether` (*Krwawa Nić Żniwiarza*):**
     - **ZYSK:** Każde pchnięcie wbija w trafionego wroga **Sztylet Kotwiczący** (maks. `10` na arenie, `6s`, połączony cienką karmazynową nicią z bohaterem). Gdy uzbierasz **`8` ostrzy**, oddalisz się na **`>260 px`** lub użyjesz **`[SPACJA]` / `[Q]`**, **WYRYWASZ WSZYSTKIE OSTRZA NARAZ** — każdy wraca po linii prostej do bohatera (przebijając wszystko po drodze!) za **`145%` Ataku/ostrze** (`+35%` multi za każde kolejne ostrze w tym samym Bossie!) i leczy `1.5%` HP za każde wyrwane ostrze!
     - **KOSZT:** Zwykłe pchnięcia zadają **`-55%` obrażeń bazowych**.
     - **VFX (`P7.5–P7.6`):** `dagger_embedded_blade_sheet.png` (`6×1`) + `dagger_rend_pull_sheet.png` (`6×1`).
  4. **🔨 MŁOT DWURĘCZNY — `ks_hammer_orbital_throw` (*Spirala Kuźni Tytana*):**
     - **ZYSK:** Zamienia uderzenie w ziemię w **Rzut Wirującego Młota** (`520 px`, leci po spirali / bumerangiem w stronę celu lub kursora `[C]` przez `1.8s`), miażdżąc i delikatnie zgarniając wrogów do środka! Złapanie powracającego Młota odpala **Falę Lawy 360°** (`180 px`, `120%` Ataku) i ładuje *Rozżarzenie* (`+50%` obr. Ognia i `+30%` rozmiaru na kolejny rzut)! Z `+1 pocisk` lecą **2 przeciwległe spirale naraz**!
     - **KOSZT:** Podczas lotu Młota brak zwykłych ciosów w zwarciu (`1` aktywny Młot bez `+pocisków`) oraz `-20%` bazowej szybkości ataku.
     - **VFX (`P7.7–P7.8`):** `hammer_orbital_throw_sheet.png` (`6×1`) + `hammer_catch_burst_sheet.png` (`6×1`).
  5. **🔮 KOSTUR ŻYWIOŁÓW — `ks_staff_black_hole` (*Osobliwość Pustki*):**
     - **ZYSK:** Zamiast zwykłych pocisków Kostur co `1.6s` otwiera pod celem/kursorem `[C]` **Czarną Dziurę** (maks. `2` naraz, `4.0s`), która zasysa wrogów z `240 px` do centrum i **pochłania Twoje własne pociski zaklęć lecące przez nią**! Każdy pochłonięty pocisk lub zabity wróg powiększa ją (`+15%` promienia, `+25%` obr. eksplozji, do 6 ładunków). Na końcu (lub przy zderzeniu 2 Osobliwości!) następuje **Kolaps Kwantowy (`340%–650%` Mocy Zaklęć + wszystkie statusy pochłoniętych zaklęć!)**.
     - **KOSZT:** Zero bezpośrednich pocisków Kostura, `+15%` kosztu Many zaklęć oraz `-20%` Maks. Bariery.
     - **VFX (`P7.9–P7.10`):** `staff_singularity_loop_sheet.png` (`8×1`) + `staff_singularity_collapse_sheet.png` (`8×1`).
- [ ] **7.3. Złoty Kontrakt Spójności dla 5 Nowych Stylów:**
  - Wszystkie 5 stylów działają na **Manekinie Treningowym** (w tym `3× AoE` w Kryjówce!).
  - Pełna integracja w `computeBuildDpsReport` (Inspektor Drzewka pokazuje realną deltę DPS przy najechaniu na węzeł!).
  - 100% mapowanie wszystkich nowych `source:` w **Kill Logu** (`ks_sword_flicker`, `ks_bow_ballista_totems`, `ks_daggers_sanguine_tether`, `ks_hammer_orbital_throw`, `ks_staff_black_hole` — strażniczy test Kill Loga = `0` surowych kluczy!).

---

### Partia 8 — Pełny Audyt QA, Testy Regresyjne, Symulacje Balansu & Live Playtest w Chrome DevTools MCP
- [ ] **8.1. Testy Jednostkowe & Regresyjne (`tests/*.test.cjs`):**
  - `100%` istnienia wszystkich nowych plików PNG/WAV na dysku (`0` brakujących ścieżek).
  - Testy 15 mobów Aktu II (5 ról × 3 biomy + specjalne zachowania), 3 wielofazowych Bossów (Boruta parowanie jęzora + bąble `-3% HP`, Marzanna Absolutne Zero vs Koksownik + Sobowtór, Kronos 3 Zębatki = `0%` leczenia + CZAS STOP!), 6 Unikatów (w tym *Kredyt Czasu* ratujący przed śmiercią!) i 3 Afiksów Map.
  - Testy wszystkich **5 nowych 4. Stylów Broni** (exclusiveGroup `1 z 4`, brak kolizji węzłów `minDist >= 100px`, spójność BFS, bezpieczna migracja zapisów, działanie w walce + Kryjówka + bezpieczne teleporty na Mapach 6–8 + DPS + Kill Log).
  - Strażnik wydajności i stylu: **`0× ctx.shadowBlur`**, **`0× ctx.filter`**, **`0` legacy audio**, **`0` żargonu PoE**, **`100%` Kontraktu DOM**.
- [ ] **8.2. Symulacje Walki & Balansu:**
  - 60-sekundowe symulacje na Mapach 6, 7 i 8 ze wszystkimi 5 broniami i 5 nowymi Stylami (`0` zablokowanych mobów na mostach, `0` teleportów w przepaść, `0` nieosiągalnych łupów/eventów/portali).
- [ ] **8.3. Obowiązkowa Weryfikacja Wizualna na Żywo (Chrome DevTools MCP + `window.__hordeDev` z Partii 0):**
  - Otworzyć grę w przeglądarce (`1280×720`) i za pomocą `window.__hordeDev` przetestować **NA ŻYWO KAŻDĄ MAPĘ I KAŻDĄ NOWĄ MECHANIKĘ**:
    1. `auditVisuals()` → **`0` błędów konsoli, `0` błędów 404 / `naturalWidth === 0`**, płynne FPS.
    2. **Kryjówka:** `goHideout()` + `unlockAllTrophies()` → zrzut animowanych stacji i Ściany 8 Trofeów.
    3. **Mapy 6, 7 i 8 (`goMap(6)`, `goMap(7)`, `goMap(8)`):** `spawnBiomeRoster()` + `spawnBoss(1/2/3)` + nowe Afiksy (`spore_bloom`, `frost_mirrors`, `time_dilation`) → zrzuty wszystkich 15 mobów, wszystkich faz Boruty/Marzanny/Kronosa i weryfikacja 100% „Zero Geometrii”.
    4. **Drzewko `[T]` + 5 Nowych 4. Stylów Broni:** `equipStyle(...)` dla wszystkich 5 broni (Flicker Strike, Runiczne Balisty, Krwawa Nić Żniwiarza, Spirala Młota, Czarna Dziura) + zrzut Drzewka `[T]` z 24 malowanymi ikonami PNG i 4 gałęziami na broń.
    5. **Eventy, Level-Up, Drop Legendy & Dialogi:** `triggerEvent(...)`, `triggerLevelUpFx()`, `spawnLegendaryDrop()`, `playDialog(...)` → weryfikacja braku emoji `🖐️`, pentagramu `lineTo` i pełnych portretów PNG.
- [ ] **8.4. Zamknięcie Patcha:** podbić `GAME_VERSION` na `"v0.9.8"`, zaktualizować tabelę modułów w `AGENTS.md`, checkboxy w `docs/ASSET_PROMPTS_TODO.md` i dopisać pełny wpis w Handoff Logu `ROADMAP.md` (`node -c` + `npm test` **100% PASS**).

---

## 3. Gotowy Prompt Startowy (do wklejenia w Nowym Oknie Agenta AI po wygenerowaniu grafik!)

```text
Przeczytaj w całości AGENTS.md, ROADMAP.md, docs/PLAN_V0_9_8_MASTER.md, docs/NEW_LOCATIONS_CONCEPT.md, docs/ASSET_PROMPTS_TODO.md oraz docs/MECHANICS_AUDIT_V0_9_5.md.

Wygenerowałem nowe grafiki i wrzuciłem je do folderu: [TUTAJ PODAJ ŚCIEŻKĘ, np. img/New graphics/].

PRACUJEMY W 2 WYRAŹNYCH ETAPACH:

=== ETAP 1: SKATALOGOWANIE I KONTROLA JAKOŚCI ASSETÓW (ZANIM ZACZNIESZ KODOWAĆ!) ===
1. Najpierw przejrzyj wizualnie (`read_file`) WSZYSTKIE dostarczone pliki w folderze i skataloguj je 1:1 — upewnij się na 100%, który plik odpowiada któremu wpisowi z `docs/ASSET_PROMPTS_TODO.md` (P2.7–P2.16, P3.1–P3.25, P4.1–P4.14, P5.1–P5.8, P6.1–P6.35, P7.1–P7.10). Jeśli przy czymkolwiek nie masz 100% pewności — dopytaj mnie, zamiast zgadywać!
2. Oceń jakość KAŻDEGO pliku (czy się nadaje: czy ma właściwą liczbę i układ klatek, czyste tło bez obwódek/szarych kwadratów, poprawne proporcje, dobry kierunek `facesLeft` dla mobów/bossów i `facesRight` dla bohatera/balisty, żółtą twarz i duże białe oczy bohatera).
   - Pliki wadliwe lub nienadające się: wyraźnie je wypisz i **od razu przygotuj poprawiony prompt** (lub zregeneruj z nowego promptu, jeśli masz narzędzie do generowania), żebyśmy mieli 100% sprawnych assetów.
3. Po potwierdzeniu mapowania: oczyść, przytnij, wyrównaj klatki, zapisz pod docelowymi ścieżkami (NIE nadpisując już wpiętych P0/P1/Boruty/Marzanny) i zaktualizuj statusy `[x]` w `docs/ASSET_PROMPTS_TODO.md`.
4. **Zatrzymaj się po Etapie 1** i daj mi krótkie podsumowanie (co jest gotowe i wpięte, a co wymaga poprawy/regeneracji).

=== ETAP 2: WŁAŚCIWA PRACA (`v0.9.8` — odpalę wtedy `/goal` i `/browser`!) ===
Gdy dam zielone światło po skatalogowaniu assetów:
0. NA SAM POCZĄTEK podłącz się do gry w przeglądarce (Chrome DevTools MCP) i sprawdź, czy aktualna wersja działa bez błędów (konsola, 404, płynność). Zaraz potem zbuduj czysty, niewidoczny dla zwykłego gracza moduł Dev Tools / QA Bridge (`scripts/modules/horde_devtools.js` → `window.__hordeDev` + opcjonalny panel pod `?dev=1`), który pozwoli Ci od razu testować KAŻDĄ mapę 1–8 (`goMap`), każdego z 15 mobów (`spawnMob`/`spawnBiomeRoster`), każdą fazę 3 Bossów (`spawnBoss`/`setBossPhase`), wszystkie 20 Stylów Broni (`equipStyle`), 6 Unikatów (`equipUnique`), Eventy, Dialogi, Level-Up, Drop Legendy oraz uruchomić `auditVisuals()` (kontrola 0× 404 i FPS)!
1. Realizujemy cały patch v0.9.8 zgodnie z `docs/PLAN_V0_9_8_MASTER.md` (Partia 0 → Partia 8), ZACHOWUJĄC wszystko z Sekcji 0B (Stan Wyjściowy v0.9.7 — P0/P1/Boruta/Marzanna, natywne Mapy 6–8, mosty/minimapa, istniejące mechaniki/aliasy audio i Mikstura HP pod [F] są już gotowe — NIE dublować i NIE nadpisywać!).
2. Wdróż w 100% pełny Akt II (Mapy 6, 7, 8 — 15 mobów, 3 wielofazowych bossów Boruta/Marzanna/Kronos, 6 unikatów, 3 afiksy map, 8 trofeów, fabuła + portrety + audio) w pełnej zgodności z `docs/NEW_LOCATIONS_CONCEPT.md`.
3. Wyeliminuj pozostałe placeholdery `ctx.*` w całym kodzie i w Drzewku `[T]` zgodnie z Zasadą „Zero Geometrii” (`0 ctx.shadowBlur`, `0 ctx.filter`, 60 FPS).
4. Wdróż 5 nowych game-changing 4. Stylów Broni (1 z 4 w Drzewku 2.0+) wraz z pełnym DPS, dynamicznymi dymkami i Kill Logiem + NAPRAW 2 zgłoszone bugi:
   - (a) Bug wizualny Drzewka (`scripts/modules/horde_skill_tree_ui.js` linie 1184–1208): gdy wcześniej zdejmie się/zmieni broń z wybranym Keystonem i kliknie Reset / Zwrot Broni, `view.selectedId` i `hoverPathSet`/`hoverEdgeSet` nie czyszczą się i nadal świeci się niebieska ścieżka do starego Keystona jakby punkt nadal był dany (wyczyść selekcję/ścieżkę po resecie i zwrocie broni oraz wyzeruj aktywne efekty zresetowanych Keystonów w silniku + test regresyjny!).
   - (b) KRYTYCZNY bug osadzania klejnotów w `[L]` (`scripts/horde_game.js` `socketGemUid`/`getGemByUid`/`state_changed` + `scripts/modules/horde_app.js` `renderSpellsModal`): dotyczy CAŁYCH klejnotów — można włożyć tylko **1 klejnot**, a potem już ani jednego kolejnego (np. Runiczna Mina, Skupiony Strzał itp.) bez wciśnięcia **F5**! Zdiagnozuj w przeglądarce i kodzie (uwaga m.in. na synchroniczne `state_changed` → podwójny `renderSpellsModal` niszczący DOM podczas `drop`/`performSocketUid`, stan `_draggingGem`/`_selectedGem`, `String(uid)` i błędy konsoli), napraw przyczynę dla całych **14 zaklęć × 39 wsparć**, dodaj test regresyjny wkładania wielu klejnotów z rzędu i zweryfikuj na żywo w Chrome DevTools MCP (wkładanie 4+ klejnotów bez F5)!
5. Trzymaj się wszystkich Złotych Zasad z AGENTS.md (moduły < ~500 linii w `scripts/modules/`, Vanilla JS / `file://`, 100% polski język, 100% autorskie audio, `node -c` + `npm test` 100% PASS), a na koniec użyj swojego `window.__hordeDev` w Chrome DevTools MCP, żeby wizualnie przetestować na żywo WSZYSTKO na każdej mapie (Mapy 6, 7, 8, Kryjówka, Drzewko `[T]`, wszystkie 5 nowych Stylów, Bossowie, Eventy, Dialogi) i obejrzeć zrzuty ekranu!
```
