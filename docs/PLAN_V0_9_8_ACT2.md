# Master Plan Patcha `v0.9.8` — Pełne Wdrożenie Aktu II („Spadek po Lichwale”)

> [!IMPORTANT]
> **UWAGA — ZUNIFIKOWANY MASTER PLAN `v0.9.8`:** Ten plik stanowi szczegółowy komponent Aktu II scalony teraz z likwidacją placeholderów `ctx.*` (`P4`+`P6`) oraz 5 nowymi 4. Stylami Broni (`P7`) w głównym dokumencie **[`docs/PLAN_V0_9_8_MASTER.md`](PLAN_V0_9_8_MASTER.md)**! Nowe okno Agenta AI powinno prowadzić wdrożenie według **`docs/PLAN_V0_9_8_MASTER.md`**.
>
> **Status:** Gotowy plan wdrożeniowy oczekujący na dostarczenie pozostałych grafik produkcyjnych (`P2.7–P2.16`, `P3.1–P3.25`, `P4`, `P5.1–P5.8`, `P6.1–P6.35`, `P7.1–P7.10` z [`docs/ASSET_PROMPTS_TODO.md`](ASSET_PROMPTS_TODO.md)).
> **Punkt wyjścia (`v0.9.7` — już DONE):**
> - **P0 (3/3 ✅):** `runic_mine_sheet.png`, `staff_supernova_beam_sheet.png`, `sword_cyclone_sheet.png`.
> - **P1 (22/22 ✅):** 100% modułowych klocków terenu (`13/13`), mostów, interaktywnych propów (`mire_spore_bulb_sheet`, `frost_brazier_sheet`, `frost_prism_sheet`, `chancery_hourglass_sheet`), przeszkód (`6/6`) i Klatek Jarvana (`3/3`) dla Biomów 6–8.
> - **P2 (6/16):** pełne 3-paskowe animacje PNG dla **Księcia Boruty** i **Marzanny** (`idle 4×1`, `attack 3×1`, `special 3×1`).
> - **Pełnoprawne Mapy 6, 7 i 8 w Atlasie:** Biomy 6–8 działają już jako natywne Mapy 6–8 w rotacji Astrolabium `[M]` (od Mapy 9+ pętla powtarza wszystkie 8 biomów z rosnącym `mLvl`, zero trybu „blueprint”), z pełnym renderowaniem wysp/przepaści/mostów/tarczy zegara (`horde_act2_biomes.js` przed `horde_renderer.js`), obrysem topologii na minimapie, fizyką rim-sliding, nawigacją po mostach (`getNavigationTarget`), osiągalnością łupów/eventów/portali, aliasami audio i rdzeniem 3-wzorcowych ataków specjalnych Boruty, Marzanny i Kronosa.

---

## 1. Architektura Modułowa (`AGENTS.md` — Zero Rozbudowy Monolitu!)

Aby utrzymać `scripts/horde_game.js` czystym i trzymać nowe systemy poniżej `~500` linii na moduł (100% Vanilla JS / `file://` / CommonJS fallback, `0× ctx.shadowBlur`, `0× ctx.filter`), patch `v0.9.8` wprowadza **2 nowe, wydzielone moduły** oraz rozszerza istniejące katalogi danych:

| Plik | Rola w `v0.9.8` | Szacowany rozmiar |
|---|---|---|
| `scripts/modules/horde_act2_bosses.js` *(NOWY)* | Wielofazowa logika zaawansowanych mechanik 3 Bossów Aktu II (Jęzor Boruty + przyklejenie o filar/paradę + rozbijalne Bąble Miazmy; Lodowy Sobowtór Marzanny + Absolutne Zero z bezpieczną strefą Koksownika + stawianie Pryzmatów; 3 rozbijalne Zębatki Kotwiczące Kronosa + *Korekta Bilansu* + *CZAS STOP!* z 10 ostrzami i stanem *Odsłonięty*) + render 6 arkuszy VFX faz bossów (`P2.10–P2.15`). | `~420` linii |
| `scripts/modules/horde_act2_content.js` *(NOWY)* | Deklaratywne definicje **15 mobów Aktu II** (5 ról × 3 biomy z dedykowanymi parametrami `behavior`), **6 Unikatów Bossów Aktu II** (`BOSS_UNIQUES`), **3 nowych Afiksów Map** (`spore_bloom`, `frost_mirrors`, `time_dilation`) oraz pasywek unikatowych podpinanych przez czyste hooki silnika. | `~440` linii |
| `scripts/modules/horde_act2_biomes.js` *(aktualizacja)* | Podmiana Kronosa na docelowe paski PNG (`isPlaceholderArt: false`), przełączenie `mobs` z tymczasowych składów Aktu I na 15 docelowych `plannedMobs`, dopracowanie fizyki ślizgu Czarnego Lodu + odbijania wrogich włóczni od Pryzmatów oraz podpięcie `chancery_time_zone_sheet.png`. | niewielki diff |
| `scripts/content_catalog.js` *(aktualizacja)* | Scalenie 15 mobów Aktu II z `EXPANSION_ENEMIES` i `TACTICAL_ROSTER_BY_BIOME`, 6 Unikatów z `BOSS_UNIQUES`, 3 Afiksów z `MAP_MODS_V2` (`18 → 21`), rejestracja `boss_trophies_act2_sheet.png` i `map_mods_act2_emblems_sheet.png`. | minimalny glue |
| `scripts/audio_engine.js` *(aktualizacja)* | Rejestracja 3 nowych zapętlonych ścieżek BGM (`img/audio/bgm/bgm_amber_plague_mire.wav`, `bgm_eternal_frost_bastion.wav`, `bgm_golden_chancery.wav`) w `BIOME_MUSIC_TRACKS` (zastępując tymczasowe aliasy Aktu II) oraz dedykowanych autorskich `.wav` SFX (bulgot bagna, trzask pryzmatu/lodu, tykanie zegara i Gong Północy dla `clock_gong`). | `~120` linii |
| `scripts/modules/horde_story.js` + `horde_story_ui.js` | Linia fabularna Aktu II (*Po pokonaniu UFO Lichwały → Topielisko → Bastion Szronu → Kancelaria → Epilog*), dodanie 4 mówców (`ignis`, `boruta`, `marzanna`, `kronos` do `SPEAKERS`) + wpięcie **8 portretów PNG (`img/portraits/portrait_*.png`, `P5.1–P5.8`)** w górnej belce dialogowej. | `~180` linii |
| `scripts/modules/horde_renderer.js` + `horde_app.js` | Ściana Trofeów w Kryjówce rozszerzona z `5` do `8` tarcz (`boss_trophies_act2_sheet.png`), nagłówki podziału Akt I (Mapy 1–5) / Akt II (Mapy 6–8) w Astrolabium `[M]`, wpięcie 10 VFX stylów Drzewka 2.0 (`P4`) oraz rzędów 3–4 `hero_run_6f.png` jeśli dostarczone. | celowane hooki |

---

## 2. Etapowy Harmonogram Wdrożenia (`6 Partii` w 1 czystym cyklu)

### Partia A — Pipeline Grafik (`P2.7–P5.8` z `img/New graphics/`)
1. Automatyczna identyfikacja i konwersja dostarczonej paczki grafik (identyczny rygor co w `v0.9.7`: zero ciemnych obwódek, idealne kadrowanie klatek, weryfikacja wizualna `read_file`):
   - **Kronos (`P2.7–P2.9`):** `boss_kronos_{idle,attack,special}_sheet.png` (`1536×384 4×1` + `1152×384 3×1`, `facesLeft: true`).
   - **6 VFX faz bossów (`P2.10–P2.15`):** `boss_boruta_tongue_sheet`, `boss_boruta_bubble_sheet`, `boss_marzanna_blizzard_sheet`, `boss_kronos_clockblade_sheet`, `boss_kronos_gear_anchor_sheet`, `chancery_time_zone_sheet` (`6×1`, czyste additive RGBA).
   - **Trofea Aktu II (`P2.16`):** `boss_trophies_act2_sheet.png` (`480×192`, `3×1`).
   - **15 Mobów Aktu II (`P3.1–P3.15`):** `img/enemies/v3/<id>_sheet.png` (`768×256`, `3×1`, `facesLeft: true`, w tym symetryczna kula w klatce 3 dla 3 Turlaczy: `mire_shell_roller`, `avalanche_yeti`, `brass_cog_roller`).
   - **6 Unikatów (`P3.16–P3.21`):** `img/items/act2/unique_{boruta_cauldron,boruta_quiver,marzanna_crown,marzanna_skates,kronos_sword,kronos_promissory}.png` (`256×256` RGBA).
   - **Herby 3 Afiksów Map (`P3.22`):** `img/ui/v3/map_mods_act2_emblems_sheet.png` (`384×128`, `3×1`).
   - **Opcjonalnie `P4` (10 VFX stylów Drzewka + 2 ramki klejnotów + rzędy 3–4 `hero_run_6f`) i `P5` (8 portretów dialogowych `256×256`).**
2. Natychmiastowa aktualizacja checkboxów `[x]` w `docs/ASSET_PROMPTS_TODO.md`.

---

### Partia B — 15 Dedykowanych Mobów Aktu II (`horde_act2_content.js` + `horde_game.js`)
Pełna zgodność z 5 rolami taktycznymi (`pressure`, `specialist`, `roller`, `cage_architect`, `commander`) na każdym biomie:

1. **Biom 6 — Topielisko Zarazy (`amber_plague_mire`):**
   - `mud_leecher` (*Błotny Pijawiec*, `pressure`): doskok nakładający **Jad** + kradzież życia (`15%` zadanych obrażeń).
   - `spore_spitter` (*Grzybny Plujec*, `specialist`): strzały po łuku tworzące po wylądowaniu `3.5s` parujące **grzybki-miny** wybuchające przy podejściu.
   - `mire_shell_roller` (*Kolczasty Toczek Bagienny*, `roller`): turlanie zostawiające `2.5s` ślad spowalniającego śluzu (`-25%` ruchu); uderzenie w przeszkodę = **Pinball Stun (`1.8s`, `+50%` obrażeń)**.
   - `root_weaver` (*Tkaczka Korzeni*, `cage_architect`): stawia **Krąg Wierzbowych Korzeni** (`cage_mire_sheet.png`); rozbicie segmentu rani sąsiednie moby wybuchem kolców.
   - `swamp_shaman` (*Szaman Mokradeł*, `commander`): **Aura Regeneracji (`+3% HP/s`, odporność na spowolnienie)** dla maks. 6 sojuszników; śmierć łamie morale i rozlewa `4s` kałużę **Oczyszczającego Nektaru** leczącego bohatera!
2. **Biom 7 — Bastion Wiecznego Szronu (`eternal_frost_bastion`):**
   - `frost_shadow_wolf` (*Szronowy Wilk Cienia*, `pressure`): biegnie w watahach, ścina zakręty, nakłada krótki **Mróz**.
   - `crystal_sniper` (*Krystaliczny Snajper*, `specialist`): `1.1s` niebieska linia celowania + szybka **Lodowa Włócznia**, która **raz odbija się/rozszczepia o Kryształowy Pryzmat**!
   - `avalanche_yeti` (*Lawinowy Toczek Yeti*, `roller`): w trakcie turlania rośnie promień i obrażenia; rozbicie o Koksownik/Pryzmat/filar = **Pinball Stun**.
   - `frost_sculptor` (*Rzeźbiarz Szronu*, `cage_architect`): stawia **Pierścień Ostrych Sopli** (`cage_frost_sheet.png`); zniszczony sopel strzela odłamkami lodu (`120 px`) w moby.
   - `ice_guard_jarl` (*Jarl Lodowej Gwardii*, `commander`): **Tarcza Szronu** (`+20%` bariery + `12%` odbicia w zwarciu) dla eskorty; śmierć odpala **Kruszenie Mrozu** na całej jego gwardii!
3. **Biom 8 — Złota Kancelaria Czasu (`golden_chancery_of_time`):**
   - `clockwork_spider` (*Złoty Zegarkowiec*, `pressure`): tyka coraz szybciej — po `4.5s` pościgu wykonuje **Chrono-Skok (`180 px`)** i wybucha złotym pyłem.
   - `debt_scribe` (*Skryba Długu*, `specialist`): **Weksle Piętna** zostawiające złote pieczęcie wysysające `12%` Many i spowalniające; zabicie Skryby zwraca bohaterowi `+25%` Many!
   - `brass_cog_roller` (*Mosiężne Koło Zębate*, `roller`): przyspiesza `+15%` po każdym odbiciu i nakłada **Krwawienie**; zakleszczenie o Klepsydrę/filar = **Pinball Stun (`2.0s`)**.
   - `hourglass_warden` (*Strażnik Klepsydry*, `cage_architect`): stawia **Krąg Rzymskich Cyfr** (`cage_chancery_sheet.png`); w środku odnowienia zaklęć gracza biegną o `20%` wolniej aż do ucieczki lub rozbicia cyfry.
   - `eternity_auditor` (*Audytor Wieczności*, `commander`): **Aura Przyspieszenia Czasu (`+25%` tempa ataku, `-25%` CD)** dla eskorty; śmierć wywołuje **Złote Zatrzymanie Czasu (`2.0s` unieruchomienia podwładnych)**.

---

### Partia C — Zaawansowane Wielofazowe Walki 3 Bossów Aktu II (`horde_act2_bosses.js`)
Rozwinięcie obecnych 3-wzorcowych ataków w pełne, 3-fazowe starcia z `docs/NEW_LOCATIONS_CONCEPT.md` + podpięcie 6 dedykowanych VFX (`P2.10–P2.15`):

1. **Książę Boruta (`PrinceBoruta`):**
   - **Faza 1 (`100–65%`):** *Skok-Zmiażdżenie* + *Strzał Jęzorem* (`boss_boruta_tongue_sheet.png`, `0.85s` telegraf). **Kontra:** schowanie się za filarem (raycast trafia przeszkodę) LUB **Idealna Parada `[SPACJA]`** przykleja/odbija jęzor i ogłusza Borutę na **`2.0s` (`+35%` otrzymywanych obrażeń)**!
   - **Faza 2 (`65–30%`):** *Wylęgarnia Bąbli Miazmy* — 5 **fizycznych, rozbijalnych Bąbli** (`boss_boruta_bubble_sheet.png`, trafialnych bronią/pociskami/Celowaniem Kursorem `[C]`). Zniszczenie bąbla przed upływem `4s` zadaje Borucie **`3%` Maks. HP obrażeń zwrotnych**; nietknięty pęka w wielką kałużę Jadu.
   - **Faza 3 (`30–0%`):** *Furia Plazmowego Bagna* — Potrójny Skok z krzyżem toksycznej plazmy + `+20%` tempa + podwójny wachlarz jęzora z bezpieczną luką w środku.
2. **Marzanna (`MarzannaNorth`):**
   - **Faza 1 (`100–65%`):** Stawia tymczasowe Kryształowe Pryzmaty i strzela w nie wiązkami mrozu (rozszczepienie `±32°`) + szeroki *Sierp Zimy* (`Mróz` + `Krwawienie`).
   - **Faza 2 (`65–30%`):** Gasi 2 Koksowniki, wzywa watahę Wilków i co `14s` ładuje **`2.8s` Absolutne Zero** (`boss_marzanna_blizzard_sheet.png`) — śmiertelna zamieć na CAŁEJ arenie **POZA kręgami rozpalonych Koksowników (`240 px`)**!
   - **Faza 3 (`30–0%`):** Gejzery lodu za bohaterem + przywołanie **Lodowego Sobowtóra (`35%` HP Bossa)** powtarzającego jej ataki z opóźnieniem `0.7s`. Zniszczenie Sobowtóra ogłusza prawdziwą Marzannę na **`1.5s` (`+40%` DMG)**!
3. **Arcyzegarmistrz Kronos (`ArchWatchmakerKronos`):**
   - **Faza 1 (`100–70%`):** *Cięcie Sekundnika (`180°`)* + *Nożyce Północy* (2 krzyżujące się tory z bezpieczną kieszenią; Idealna Parada `[SPACJA]` otwiera `1.5s` okno darmowych obrażeń).
   - **Faza 2 (`70–35%`):** *Korekta Bilansu* — przez `5.0s` Kronos cofa czas (próbuje uleczyć `18%` HP), a na arenie pojawiają się **3 rozbijalne Złote Zębatki Kotwiczące** (`boss_kronos_gear_anchor_sheet.png`) połączone z nim strumieniem piasku. Każda rozbita Zębatka ucina leczenie o `1/3`, a rozbicie wszystkich 3 = **`0%` leczenia + `2.5s` ogłuszenia**! Do tego podwójna Złota Wskazówka Laserowa i Złote Monety-Meteory.
   - **Faza 3 (`35–0%`):** Co `9.5s` ***CZAS STOP!*** — na `1.8s` arena ciemnieje do złota/obsydianu, zawisa **10 złotych ostrzy-wskazówek** (`boss_kronos_clockblade_sheet.png`) z wyraźnymi liniami lotu i bezpiecznymi kieszeniami; po Gongu wszystkie lecą naraz, po czym Kronos dostaje **`2.2s` statusu Odsłonięty (`+40%` obrażeń)**!

---

### Partia D — 6 Unikatów Bossów Aktu II + 3 Nowe Afiksy Map (`horde_act2_content.js`)
1. **6 Unikatów (`BOSS_UNIQUES`, uzupełniające brakujące sloty i klasy):**
   - **Boruta:** *Kociołek Szuwarowego Alchemika* (Fokus Kostura — limit Jadu `5 → 10`, śmierć z `≥4` Jadu = wybuch Bursztynowej Zarazy + wybuchowy Grzybny Chochoł) & *Kołczan z Ości Boruty* (Kołczan Łuku — co 5. strzał Zatruty Harpun skupiający moby + darmowy Kwasowy Wybuch).
   - **Marzanna:** *Słomiana Korona Marzanny* (Hełm — *Kruszenie Mrozu* / *Mroźne Okowy* nie zdejmują Mrozu raz na `2.5s`, przywołują Lodowy Sobowtór powtarzający zaklęcie za `45%` mocy + `+12%` Many) & *Łyżwy Jarla z Podhala* (Buty — odporność na spowolnienie, Ścieżka Szronu za `WASD` + `[SPACJA]` robi `145 px` Ślizg Przebicia z zamrożeniem i `+25%` Kryta na `2.2s`).
   - **Kronos:** *Wskazówka Minutowa Kronosa* (Miecz — 12 ładunków Tykania → Złoty Gong `260 px`, zamrożenie czasu `1.4s`, `+35%` DMG, `-40%` bieżącego CD zaklęć) & *Złoty Weksel Wieczności* (Amulet — *Kredyt Czasu*: cofnięcie śmiertelnego ciosu do `50%` HP/Many + `1.2s` nietykalności raz na `90s`, `+20%` Złota, `+1%` DMG za każde `100` Złota z mapy do `+35%`).
2. **3 Nowe Afiksy Map (`MAP_MODS_V2`: `18 → 21`):**
   - `spore_bloom` (*Wykwit Zarodników*): co `6.5s` wyrastają 3 rozbijalne Grzyby Zarodnikowe (`2.4s` czasu na kontrę przeciwko mobom za `14%` ich Maks. HP!).
   - `frost_mirrors` (*Lustra Szronu*): 3 rotujące Lustra Lodu łączące się promieniem co `5s`, ale rozszczepiające pociski gracza na 2 odłamki za `60%` DMG!
   - `time_dilation` (*Dylatacja Czasu*): co `10s` naprzemienne Złote (`+30%` tempa, `-25%` CD) i Obsydianowe (`-45%` tempa/pocisków) Bańki na dowolnej mapie Atlasu (`chancery_time_zone_sheet.png`).

---

### Partia E — Ściana Trofeów (8 Tarcz), Szlif Mechanik, Fabuła & Audio Aktu II
1. **Ściana Trofeów & Szlif Mechanik Biomowych:**
   - Ściana Trofeów w Kryjówce rozszerzona z `5` do **`8` tarcz** (`img/props/v3/boss_trophies_act2_sheet.png` dla `PrinceBoruta`, `MarzannaNorth`, `ArchWatchmakerKronos` — licznik `eng.bossTrophies` już zlicza te 3 ID!).
   - Dopracowanie mechanik biomowych: lekka bezwładność ślizgu na Czarnym Lodzie w Biomie 7 + odbijanie wrogich włóczni od Pryzmatów + `img/vfx/v3/chancery_time_zone_sheet.png` w Biomie 8.
2. **Fabuła & 8 Portretów (`horde_story.js` + `P5.1–P5.8`):**
   - Rozszerzenie `SPEAKERS` o `ignis`, `boruta`, `marzanna`, `kronos` i wpięcie wszystkich 8 portretów PNG `256×256` (`img/portraits/portrait_{hero,zdzislaw,ignis,piotrek_echo,skeleton_king,boruta,marzanna,kronos}.png`) w miejsce tymczasowych ikon itemów.
   - 5 nowych dialogów fabularnych z `docs/NEW_LOCATIONS_CONCEPT.md` (Zdzisław + Ignis po UFO, po Borucie, po Marzannie, wejście do Kancelarii i Epilog po Kronosie).
3. **Audio (`scripts/audio_engine.js`):**
   - Podpięcie 3 autorskich zapętlonych ścieżek BGM (`img/audio/bgm/bgm_amber_plague_mire.wav`, `bgm_eternal_frost_bastion.wav`, `bgm_golden_chancery.wav` — `P3.23–P3.25`) oraz dedykowanych SFX (bulgot bagna, trzask pryzmatu/lodu, gong zegara `clock_gong`). Zero zewnętrznych paczek audio!

---

### Partia F — Testy Regresyjne, Symulacje Balansu & Weryfikacja Live
- Rozszerzenie `tests/content_catalog.test.cjs` i `tests/horde_game.test.cjs`:
  - `100%` istnienia wszystkich nowych plików PNG/WAV na dysku (`0` 404).
  - Testy 15 mobów Aktu II (spawning, 5 ról taktycznych, specjalne zachowania, zero zakazanego żargonu PL).
  - Testy zaawansowanych faz Boruty (parada jęzora + rozbicie bąbla `-3% HP`), Marzanny (Absolutne Zero vs ciepło Koksownika + Lodowy Sobowtór) i Kronosa (rozbicie 3 Zębatek = `0%` leczenia + CZAS STOP!).
  - Testy 6 Unikatów (Kociołek, Kołczan, Korona, Łyżwy, Wskazówka, Weksel — w tym przetrwanie śmiertelnego ciosu!) oraz 3 Afiksów Map.
  - Symulacja 60s walki na wszystkich 3 biomach z nowymi składami mobów (`0%` blokowania na mostach, `0` nieosiągalnych dropów/eventów, `0× ctx.shadowBlur` / `0× ctx.filter`).
  - Pełne `node -c ...`, `npm test` (100% PASS) i wpis w Handoff Logu `ROADMAP.md`.
