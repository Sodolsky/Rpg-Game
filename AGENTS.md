# AGENTS.md — Architektura Zespołu AI i Zasady Współpracy (Horda Podziemi)

Ten plik jest **nadrzędnym kontraktem** dla wszystkich agentów AI pracujących nad projektem `Rpg-Game` (**Horda Podziemi — 2.5D WASD Action-Autobattler w duchu Path of Exile**).

Przed rozpoczęciem JAKICHKOLWIEK zmian przeczytaj w całości **`AGENTS.md`**, **`ROADMAP.md`** oraz aktualne **Źródła Prawdy** w folderze `docs/`:
- **`docs/PLAN_V0_9_5.md`** — pełny, 7-partii Master Plan patcha `v0.9.5` („Path of Horda”), aktualny pasek postępu oraz wzory modułów `scripts/modules/`.
- **`docs/MECHANICS_AUDIT_V0_9_5.md`** — pełny rejestr mechanik, audyt bugów i 4-stopniowy Złoty Kontrakt Spójności.
- **`docs/PLAN_V0_9_8_ACT2.md`** — Master Plan patcha `v0.9.8` (pełne wdrożenie Aktu II „Spadek po Lichwale” po dostarczeniu grafik `P2.7–P5.8`).
- **`docs/ASSET_PROMPTS_TODO.md`** — zsynchronizowana kolejka i dokładne ścieżki/wymiary assetów `P0–P5`.

---

## 1. Zespół 4 Wyspecjalizowanych Agentów AI (Podział Ról Bez Konfliktów)

Każdy agent ma jasno wydzielone pliki i domenę, dzięki czemu wiele czatów może rozwijać grę równolegle bez nadpisywania sobie kodu:

### 🛠️ ROLA A: Architekt i Implementator Silnika (Core Engine / Gameplay / Balans / Testy)
- **Specjalizacja:** główna pętla gry (`HordeEngine`), sterowanie `WASD`, kamera i niewidzialny box areny (granice dla mobów), system fal i gęstości hordy, AI potworów i bossów, fizyka pocisków i stref, system zaklęć/run, ekonomia, zapis `localStorage`, system Lobby/Map, testy i symulacje balansu, zarządzanie wersjami (`v0.x.0`).
- **Własność plików:**
  - `scripts/horde_game.js` (logika `HordeEngine`, podpięcie danych z `content_catalog.js` i dźwięków z `audio_engine.js`)
  - `tests/horde_game.test.cjs` (testy silnika, kolizji/boxa, tempa fal i regresji)
  - `AGENTS.md` oraz `ROADMAP.md` (koordynacja wersji i architektury)
- **Zasady:** nie psuj klas CSS ani ID używanych przez Rolę B; nowe dane treści dodawaj we współpracy z Rolą C w `scripts/content_catalog.js`.

### 🎨 ROLA B: Ekspert UX / UI / Wizualia & „Game Feel” (HUD / Modale / CSS / Canvas VFX / Ikony)
- **Specjalizacja:** styl **Dark Fantasy Gothic Pixel-Art RPG**, HUD, modale, interakcje UI (w tym Drag & Drop ekwipunku, zakładki filtrowania, ekran Lobby), skalowalna biblioteka ikon SVG oraz efekty wizualne i „juice” na Canvasie (cząsteczki, smugi, ekrany trafień, animacje nowych broni i statusów).
- **Własność plików:**
  - `horde.css`
  - `scripts/icon_library.js` (61+ skalowalnych ikon SVG)
  - `index.html` (struktura i layout — **z bezwzględnym zachowaniem Kontraktu DOM!**)
  - Warstwa prezentacji w `scripts/horde_game.js`: **WYŁĄCZNIE** `HordeRenderer` i szablony/interakcje UI w `HordeApp`.
- **Czego ROLA B NIE RUSZA:** matematyka walki, tempo fal (`WAVE_PLAN`), kolizje/box areny, AI mobów, ekonomia i logika `HordeEngine`, archiwum `classic.html` / `scripts/app.js`.

### ⚔️ ROLA C: Projektant Treści i Ekspansji (Content Designer: Moby / Bronie / Efekty / Unikaty)
- **Specjalizacja:** projektowanie nowej zawartości pod ekspansję gry w czystym, deklaratywnym module danych — nowe archetypy broni (*Łuk*, *Sztylety*, *Młot Dwuręczny*, *Kostur Żywiołów* z unikalnymi efektami), nowe statusy i reakcje (*Krwawienie*, *Porażenie*, *Kruchość*, *Klątwa*), nowi wrogowie (wykorzystanie dodatkowych sprite'ów + nowe warianty elitarne), nowe Runy, afiksy sprzętu, Unikaty bossów oraz Zdarzenia śród-mapowe.
- **Własność plików:**
  - `scripts/content_catalog.js` *(nowy moduł danych — wspólny dla przeglądarki i Node/CommonJS)*
  - `tests/content_catalog.test.cjs` *(walidacja schematu danych, spójności polskich opisów i istnienia ścieżek do assetów)*
- **Czego ROLA C NIE RUSZA:** silnik fizyki/renderowania w `scripts/horde_game.js` oraz style `horde.css` (dostarcza czyste, udokumentowane definicje danych, które Rola A wpina do silnika, a Rola B ubiera wizualnie).

### 🔊 ROLA D: Sound Designer & Audio Engineer (Audio SFX / Dźwięki Rarity / Muzyka 5 Biomów / Mikser)
- **Specjalizacja:** 100% autorska warstwa dźwiękowa gry oparta wyłącznie o **Web Audio API + własne generowane/syntetyzowane pliki `.wav`** w `img/audio/custom/` oraz **5 autorskich, zapętlonych ścieżek muzycznych BGM** (po jednej dla każdego biomu). Zróżnicowane, natychmiast rozpoznawalne dźwięki wypadania i podnoszenia przedmiotów zależne od rzadkości (**Zwykły / Rzadki / Epicki / Legendarny / Unikat / Runa**), soczyste brzmienia 5 broni, 10 zaklęć, mobów i epicki dźwięk Level-Up w stylu PoE, pitch jitter i limity polifonii dla ogromnych hord bez przesteru.
- **BEZWZGLĘDNA ZASADA AUDIO (od v0.4.0 — obowiązuje na ZAWSZE!):**
  - **ZERO starych zewnętrznych paczek audio** (CAŁKOWITY ZAKAZ używania `Sounds and Sprites/kenney_rpg_audio/`, `doorClose_1.ogg`, `metalPot*.ogg`, `cloth*.ogg`, `chop.ogg`, `Monster1.mp3`, `Firebolt.mp3`, `zap.mp3`, `BloodSound.mp3`, `waterspell.mp3`, `wasted.mp3` itp.).
  - Każdy nowy dźwięk, broń, zaklęcie, mob i biom w przyszłych wersjach **MUSI** otrzymać własny, autorsko zaprojektowany/zsyntetyzowany dźwięk wysokiej jakości w `img/audio/custom/` + `scripts/audio_engine.js`.
- **Własność plików:**
  - `scripts/audio_engine.js` *(niezależny moduł `window.AudioEngine` + eksport CommonJS + odtwarzacz muzyki 5 biomów)*
  - `tests/audio_engine.test.cjs` *(testy mapowania rarity → profil dźwiękowy, throttlingu, BGM i zakazu starych assetów)*
  - Autorskie pliki audio w `img/audio/custom/` i `img/audio/bgm/`.
- **Czego ROLA D NIE RUSZA:** logika walki w `HordeEngine`, układ DOM, `horde.css`. Silnik wywołuje wyłącznie prosty kontrakt `AudioEngine.play(eventName, meta)` oraz `AudioEngine.setBiomeMusic(biomeId)`.

### 🧪 ROLA E: QA Playtester & Krytyk Audio-Wizualny (Weryfikacja / Regresje / Satysfakcja)
- **Specjalizacja:** uruchamiany na końcu każdej wersji (`v0.x.0`) do pełnej weryfikacji testów (`npm test`), kompletności assetów, Kontraktu DOM, symulacji wieloseedowych, audytu renderowania Canvas (`HordeRenderer`), warstwy audio (`AudioEngine`) i testów w przeglądarce (gdy środowisko pozwala).
- **Zasady:** raportuje precyzyjnie błędy (plik i linia) oraz ocenia satysfakcję audio-wizualną; nie wprowadza nieautoryzowanych zmian w logice silnika.

### 🧠 ROLA F: Senior ARPG Game Designer (Audyt Obiektywny / Pętla Gry / Głębia & Eventy)
- **Specjalizacja:** obiektywna krytyka rozgrywki, tempa map, decyzji taktycznych, synergii buildów i projektowanie nowych mechanik (Kryjówka, eventy śród-mapowe, modyfikatory map, bossowie) przed większymi wersjami.

---

## 2. Złote Zasady Projektu (Obowiązują WSZYSTKICH Agentów)

1. **Jedna gra na pierwszym planie (`index.html`) + wersjonowanie:**
   - `index.html` to w 100% pełnoekranowy **2.5D WASD Action-Autobattler**.
   - Numer aktualnej wersji (`GAME_VERSION`, np. `v0.2.0`) jest widoczny w kodzie, `ROADMAP.md` oraz dyskretnie w HUD.
   - `classic.html` oraz `scripts/app.js` zostają zamrożone jako archiwum, a testy z nimi związane muszą przechodzić.
2. **Skupienie na podstawowej pętli (Basic Gameplay Loop First):**
   - Nie dodajemy przedwcześnie ciężkich systemów pobocznych (np. ulepszanie map / kucie Ignisa) dopóki fundament walki, gęstości hordy, broni, efektów i ekwipunku nie jest zapięty na ostatni guzik — patrz harmonogram wersji w `ROADMAP.md`.
3. **100% czytelny język polski (ZERO żargonu):**
   - Zakaz niezrozumiałych skrótów w UI (`IIQ`, `IIR`, `CWDT`, `CoC`, `APS`, `Proliferacja`, `Alch & Go`).
   - Zachowujemy kultowy polski humor w nazwach przedmiotów (*Kastet THC*, *Jarek Lichwała*, *Misiek z Nadarzyna*, *Tadek z Firmy*, *Obszczymur*, *Twojego Taty*, *Denat*, *Koris*).
4. **Zero regresji przed oddaniem pracy:**
   - Każdy agent po swoich zmianach **MUSI** uruchomić:
     ```bash
     node -c scripts/horde_game.js
     npm test
     ```
   - Wszystkie testy (`tests/*.test.cjs`) muszą świecić na zielono (**100% PASS**).
5. **Protokół Przekazania Pracy (Multi-Chat Sync):**
   - Po każdej sesji agent dopisuje zwięzły wpis (wersja, rola, zmienione pliki, wynik `npm test`, co odblokowało to dla innych ról) na dole `ROADMAP.md` w sekcji **Dziennik Zmian (Handoff Log)**.
6. **BEZWZGLĘDNA ZASADA ANIMACJI I UX (obowiązuje na ZAWSZE!):**
   - **WSZYSTKO, co trafia do gry (każdy nowy obiekt, stanowisko Kryjówki, event na mapie, reakcja żywiołów, portal, przycisk, modal, karta i ruch postaci), MUSI mieć żywą, płynną animację i dopieszczony UX!**
   - Zakaz „martwych” statycznych kloców na Canvasie i topornych wyskakujących okienek bez animacji wejścia/interakcji.
   - Animacje na Canvasie realizujemy wydajnie pod **60 FPS** (**ZERO `ctx.shadowBlur` i ZERO `ctx.filter`** — używamy sprite'ów, warstw addytywnych `"lighter"`, lekkich gradientów radialnych, cząsteczek i płynnej kinetyki `walkPhase` / `walkBob` / `lean` / kurzu spod stóp).
   - Wszystkie okna UI, karty, zakładki i powiadomienia mają płynne przejścia CSS, czytelne podświetlenia hover/active, spójny styl Dark Fantasy Gothic i jasny feedback wizualny + dźwiękowy.
7. **BEZWZGLĘDNA ZASADA „ZERO GEOMETRII” (od `v0.5.5` — obowiązuje na ZAWSZE!):**
   - **ZERO taniej geometrii rysowanej kodem (`ctx.arc`, `ctx.ellipse`, `ctx.stroke`, prymitywnych wielokątów SVG `<polygon>`/`<path>`) jako głównej grafiki w walce i w UI!**
   - **Canvas służy WYŁĄCZNIE do renderowania i animowania prawdziwych, wygenerowanych wieloklatkowych sprite'ów PNG (6–8 klatek):** eksplozji beczek, afiksów mapy (meteory, kwas, pylony), pierścieni żywiołów, telegrafów ataków, portali, pocisków, propów Kryjówki oraz spójnego bohatera (ZAWSZE ta sama żółta twarz z dużymi białymi oczami i zielonym kapturem!).
   - **UI (HUD + Modale + Karty Mocy):** rzeźbiony styl „Sanktuarium Kutych Relikwii” (z zatwierdzonego układu `ui-reborn.html`), ale oparty o **prawdziwe wygenerowane grafiki/ramki/kule/tła PNG** (a nie płaską geometrię SVG/CSS).
   - **ZERO suchego tekstu na przedmiotach:** każda moc przedmiotu, słowo kluczowe i kombinacja musi mieć **pogrubione, kolorowe etykiety słów kluczowych** osadzone na **wygenerowanym tle graficznym** (żywioł/relikwia).
   - **Weryfikacja na żywo w Chrome DevTools MCP:** po wdrożeniu wizualnych zmian agent **MUSI** otworzyć grę w przeglądarce przez Chrome DevTools, obejrzeć zrzuty ekranu (Kryjówka, Walka, Ekwipunek, Zaklęcia, Astrolabium Map, Tablica Zleceń) i zweryfikować brak nakładania się UI oraz płynność FPS!

---

## 3. Mapa Plików Projektu, Przepływ Danych i Zasady Modularyzacji (Vanilla JS / `file://`)

### Mapa plików projektu (1 linijka na plik)
| Plik / Folder | Rola | Główny właściciel |
|---|---|---|
| `index.html` | Pełnoekranowy ekran gry 2D (Canvas + HUD + Modale) oraz kolejność tagów `<script>` | Wspólny (ID: Rola A, Layout/UI: Rola B) |
| `horde.css` | Stylistyka Dark Fantasy Gothic, HUD, modale, animacje UI | Rola B (UX / Wizualia) |
| `scripts/icon_library.js` | Scentralizowana biblioteka 61+ ikon SVG (`window.IconLibrary`) | Rola B (UX / Wizualia) |
| `scripts/audio_engine.js` | Silnik dźwięku Web Audio + BGM 5 biomów + dźwięki rzadkości (`window.AudioEngine`) | Rola D (Sound Designer) |
| `scripts/content_catalog.js` | Katalog ekspansji: 5 broni, moby v2, moce, 11 unikatów, afiksy map, kontrakty (`window.ContentCatalog`) | Rola C (Content Designer) |
| `scripts/modules/horde_config.js` | Stałe gry, wymiary areny/Kryjówki, flagi `FEATURES` i czyste funkcje skalowania `mLvl`/XP/walut/pancerza (`window.Game.Config`) | Rola A (Architekt) |
| `scripts/modules/horde_data.js` | Statyczne tabele danych i balansu: `DIFFICULTIES`, `BIOMES`, `ENEMIES`, `WAVE_PLAN`, `SPELLS`, `RUNES`, `RARITIES`, `ITEM_NAMES` (`window.Game.Data`) | Rola C / Rola A |
| `scripts/modules/horde_math.js` | Czyste funkcje matematyczne, kolory (`hexToRgba`), kotwice broni, raycast/kolizje przeszkód i `formatTime` (`window.Game.Math`) | Rola A (Architekt) |
| `scripts/modules/horde_items.js` | Bezstanowa fabryka sprzętu i Unikatów (`generateItem`, `generateUniqueItemById`), migracja zapisów i `getEffectiveItemStats` (`window.Game.Items`) | Rola A / Rola C |
| `scripts/modules/horde_aim.js` | Tryb Celowania Kursorem `[C]`, projekcja ekran↔świat, magnetyzm `48px`, `getAimContext`, High-Vis celownik screen-space PNG (4 kolory × 3 rozmiary, `0 shadowBlur`, `window.Game.Aim`) | Rola A / Rola B |
| `scripts/modules/horde_skill_tree_data.js` | Katalog Drzewka 2.0 PoE (`v0.9.6`): 221 połączonych węzłów (1 start + 159 małych + 35 Notable + 26 Keystonów), 234 symetryczne krawędzie, 3 Główne Szlaki + Obwodnica + 5 Komnat Broni + 6 Konstelacji Uniwersalnych, `exclusiveGroup`, `conflictsWith` i ramki UI PNG (`window.Game.SkillTreeData`) | Rola C / Rola A |
| `scripts/modules/horde_skill_tree.js` | Silnik grafu Drzewka 2.0 PoE: walidacja spójności, wieloźródłowy BFS (`allocatePathTo`), egzekucja `exclusiveGroup`/`conflictsWith`, automatyczna darmowa migracja zapisów `v0.9.5 → v0.9.6`, blokada rozspójnienia, respec (`0g` do Poz. 14), zawsze darmowy zwrot nieaktywnej broni i wyszukiwarka (`window.Game.SkillTree`) | Rola A (Architekt) |
| `scripts/modules/horde_skill_tree_combat.js` | Integracja Drzewka 2.0 z walką, SpellMath i tooltipami: 15 ekskluzywnych Stylów Broni (Cyclone 360°, Młot Burzy z sekwencyjnymi łańcuchami, fizyczne Klony Cienia, Deszcz Strzał, Rykoszet, Balista, Wiązka Supernowej, Pryzmat, Chór Echa itd.) + 11 Keystonów Uniwersalnych (`window.Game.SkillTreeCombat`) | Rola A (Architekt) |
| `scripts/modules/horde_skill_tree_ui.js` | Interaktywny Canvas UI Drzewka 2.0 `[T]` (Pan/Zoom 60 FPS, 3 magistrale + obwodnica, gniazda PNG `skill_node_sockets_sheet.png`, znacznik blokady `🔒`, wyszukiwarka PL na żywo, ścieżka BFS, symulacja delty DPS w Inspektorze, `0 shadowBlur`, `window.Game.SkillTreeUI`) | Rola B (UX / Wizualia) |
| `scripts/modules/horde_mana.js` | Ekonomia Many (`maxMana`, `manaRegen`, 39 mnożników `manaMul`), Mikstura Many `[R]`, Mana Leech (cap `12%/s`) i Mana-on-Kill (`window.Game.Mana`) | Rola A (Architekt) |
| `scripts/modules/horde_spell_math.js` | Jedno źródło prawdy łańcuchów zaklęć (`resolveSpellChainStats`, `computeSpellMath`, 14 zaklęć × 39 wsparć, duplikaty `2×/3×`, naprawa `heal`, `crossBonuses`, `window.Game.SpellMath`) | Rola A (Architekt) |
| `scripts/modules/horde_spell_entities.js` | Bytowe zaklęcia i kształty dostawy Partii 3 (`manaCrystals`, `playerTotems`, `stormCyclones`, `runicMines`, `waveCascades`, `blood_lance`, `del_homing`, `del_focused_beam`, render `0 shadowBlur`, `window.Game.SpellEntities`) | Rola A / Rola B |
| `scripts/modules/horde_predator_ai.js` | Drapieżne AI Partii 4: tracker krzywoliniowy (`turnRateEma`), 2 Drapieżcy Apex (`apex_bloodhound`, `phantom_interceptor`), Szachownica Stref (`0.35s` lock), Koordynacja Paczki, kontra Parady (`PRZEŁAMANY`) i VFX `0 shadowBlur` (`window.Game.PredatorAI`) | Rola A / Rola B |
| `scripts/modules/horde_act2_biomes.js` | Silnik 3 pełnoprawnych lokacji Aktu II (Mapy 6–8): niepłaskie areny, fizyka rim-sliding, nawigacja po mostach (`getNavigationTarget`), mechaniki interaktywne, modułowe klocki PNG (`ACT2_MODULAR_KIT` — 13/13 gotowe) i ataki specjalne bossów Aktu II (`window.Game.Act2Biomes`) | Rola A / Rola B / Rola C |
| `scripts/modules/horde_save_slots.js` | Menedżer 3 niezależnych Slotów Zapisu Kampanii w `localStorage` + bezpieczna migracja legacy zapisu na Slot 1 i podsumowania slotów dla Menu Głównego (`window.Game.SaveSlots`) | Rola A (Architekt) |
| `scripts/modules/horde_story.js` | Katalog fabuły kampanii: Cutscenki (gotowe pod wideo AI `videoSrc` MP4/WebM + fallback storyboard), Górne Dialogi freezujące rozgrywkę i 4-krokowy Samouczek Urządzenia do Map (`window.Game.Story`) | Rola C / Rola A |
| `scripts/modules/horde_story_ui.js` | Animowane UI Menu Głównego (3 sloty), Odtwarzacza Cutscenek, Górnego Dialogu Freezującego Ekran oraz Interaktywnego Samouczka Astrolabium `[M]` (`window.Game.StoryUI`) | Rola B (UX / Wizualia) |
| `scripts/modules/horde_renderer.js` | Renderer Canvas 2.5D 60 FPS (`HordeRenderer` + pomocniki rysowania bez `ctx.shadowBlur`/`ctx.filter`, `window.Game.Renderer`) | Rola B (UX / Wizualia) |
| `scripts/modules/horde_app.js` | Kontroler UI, HUD, klawiatury/myszy, dymków PoE i wszystkich modali DOM (`HordeApp`, `window.Game.App`) | Rola B (UX / Wizualia) |
| `scripts/horde_game.js` | Czysty rdzeń silnika: `HordeEngine` (pętla gry, stan, walka, zapis, boot `HordeApp`) (`window.HordeGame`) | Rola A (Architekt) |
| `tests/*.test.cjs` | Testy jednostkowe silnika, treści, audio, balansu (`tests/balance_sim.cjs`) i archiwum | Odpowiednie Role |
| `docs/PLAN_V0_9_5.md` | **Źródło prawdy `v0.9.5`:** Master Plan Partii 1–7, bieżący status i specyfikacja nowych modułów | Wspólny (Architekt: Rola A) |
| `docs/MECHANICS_AUDIT_V0_9_5.md` | **Źródło prawdy `v0.9.5`:** Rejestr mechanik, audyt bugów/rozjazdów stałych i macierz skalowania | Wspólny (Architekt: Rola A) |
| `AGENTS.md`, `ROADMAP.md` | Kontrakt ról, architektura modułów, roadmapa i Handoff Log | Wspólny (Architekt: Rola A) |
| `classic.html`, `scripts/app.js`, `style.css` | Archiwum klasycznej gry turowej (zamrożone — nie psuć!) | Zamrożone |

### Przepływ danych i gdzie żyje główny stan gry
- **Warstwa bezstanowa (czysta):** `ContentCatalog` → `window.Game.Config` → `window.Game.Data` → `window.Game.Math` → `window.Game.Items` → `window.Game.Aim` → `window.Game.SkillTreeData` / `window.Game.SkillTree` / `window.Game.SkillTreeCombat` → `window.Game.Mana` / `window.Game.SpellMath` / `window.Game.SpellEntities` / `window.Game.PredatorAI` / `window.Game.Act2Biomes`. Moduły są ładowane w tej kolejności przez `<script defer>` w `index.html` (100% zgodność z lokalnym `file://`, bez bundlerów i bez npm) oraz mają fallback CommonJS (`module.exports` / `require`) dla testów Node.
- **Jedyny właściciel stanu gry:** instancja **`HordeEngine`** (w `scripts/horde_game.js`, dostępna przez `window.hordeApp.engine`) przechowuje CAŁY żywy stan rozgrywki (bohater, HP/Mana/flaszki, ekwipunek, plecak, skrytka, klejnoty, wrogowie, pociski, strefy, fale, Boss, waluty Kuźni, postęp Atlasu i zapis `localStorage`).
- **Warstwa prezentacji (tylko odczyt + wywołania metod silnika):** `HordeRenderer` czyta stan `engine` i rysuje 60 FPS na `#game-canvas`, `HordeSkillTreeUI` renderuje interaktywny Canvas Drzewka `[T]` (Pan/Zoom + wyszukiwarka + symulator delty DPS), a `HordeApp` obsługuje zdarzenia DOM/klawiatury, HUD i modale, delegując wszystkie mutacje stanu do metod `HordeEngine`.

### Twarde zasady dalszej pracy (Architektura Modułowa)
1. **ZERO bundlerów / zależności:** Projekt to czysty Vanilla JS bez Vite/Webpack/TypeScriptu i bez zewnętrznych pakietów runtime — każdy plik musi działać bezpośrednio po otwarciu `index.html` z `file://` (przez współdzielony obiekt `window.Game`) oraz w testach Node (`module.exports`).
2. **Nowe mechaniki ZAWSZE w osobnych modułach (`scripts/modules/`):** Nowe duże systemy (np. Drzewko Umiejętności, Drapieżne AI, Kalkulator/Resolve łańcuchów zaklęć, Celowanie Kursorem) tworzymy jako osobne pliki w `scripts/modules/` — docelowo utrzymując nowe pliki **poniżej ~500 linii** i nie rozbudowując dalej monolitu `scripts/horde_game.js`.
3. **Obowiązkowy nagłówek pliku (3–5 linii):** Każdy nowo utworzony plik `.js` MUSI zaczynać się od zwięzłego komentarza 3–5 linijek: za co plik odpowiada, jakie dane przyjmuje/modyfikuje oraz co eksportuje.
4. **Aktualizacja mapy w `AGENTS.md`:** Każde dodanie, przeniesienie lub usunięcie modułu wymaga natychmiastowego zaktualizowania tabeli plików powyżej oraz tagów `<script>` w `index.html`.

---

## 4. Kontrakt DOM w `index.html` (ID wymagane przez `HordeApp`)

Zmiany w `index.html` muszą zachować poniższe ID (można je stylować, opakowywać i dodawać ikony SVG):
- Canvas i warstwy: `#game-canvas`, `#center-overlay`, `#modal-backdrop`, `#modal-content`, `#danger-vignette`, `#hud-toast-layer`
- Górny HUD: `#hud-biome`, `#hud-portals`, `#hud-timer`, `#hud-level`, `#hud-gold`, `#hud-progress-fill`, `#hud-wave-label`, `#hud-dps`, `#hud-kills`, `#hud-version` *(od v0.2.0)*
- Przyciski nawigacji: `#btn-gear`, `#btn-spells`, `#btn-maps`, `#btn-gamespeed`, `#btn-pause`, `#btn-mute`
- Paski życiowe: `#bar-hp`, `#bar-hp-trail`, `#bar-shield`, `#bar-mana`, `#bar-xp`, `#txt-hp`, `#txt-mana`, `#txt-xp`
- Pasek akcji i zaklęć: `#btn-guard`, `#cd-guard`, `#btn-life`, `#fill-life`, `#cd-life`, `#btn-speed`, `#fill-speed`, `#cd-speed`, `#hud-spell-slots`
- Audio SFX fallback: `#sfx-sword`, `#sfx-block`, `#sfx-fire`, `#sfx-electric`, `#sfx-splash`, `#sfx-blood`, `#sfx-potion`, `#sfx-coins`, `#sfx-equip`, `#sfx-monster`, `#sfx-gameover`
