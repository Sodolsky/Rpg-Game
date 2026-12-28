# ROADMAP.md — Plan Wersji, Lista Poprawek i Podział Zadań

**Projekt:** Horda Podziemi — Pełnoekranowy 2.5D WASD Action-Autobattler w duchu Path of Exile  
**Aktualna wersja w repo:** `v0.9.5` *(„Path of Horda” — **W TRAKCIE**: Partia 1 ✅ + Refaktoryzacja Modułowa Paczki 1–3 ✅)*  
**Aktualny krok do wdrożenia:** **`v0.9.5` — Partia 2** *(Celowanie Kursorem `[C]`, Ekonomia Many + Mikstura Many `[R]`, Single Source of Truth `resolveSpellChainStats()`, naprawa `heal` i Dynamiczne Dymki Live)*  
**Archiwum poprzedniej wersji:** `classic.html` (stary RPG turowy) oraz branch `backup-prototype-ui-wip`.

> [!IMPORTANT]
> **Źródła Prawdy w Repo dla `v0.9.5` (Dla Każdego Nowego Okna Czatu):**
> - **[`docs/PLAN_V0_9_5.md`](docs/PLAN_V0_9_5.md)** — pełny Master Plan wszystkich 7 Partii `v0.9.5` (Partia 1 DONE, dokładna specyfikacja i wzory Partii 2–7 oraz lista zalecanych nowych modułów `scripts/modules/`).
> - **[`docs/MECHANICS_AUDIT_V0_9_5.md`](docs/MECHANICS_AUDIT_V0_9_5.md)** — pełny Rejestr Mechanik, audyt bugów i 10 rozjazdów stałych (walka vs DPS vs dymki) oraz Złoty Kontrakt Spójności.
> - **[`AGENTS.md`](AGENTS.md)** — mapa zmodularyzowanych plików `scripts/modules/` i twarde zasady dalszej pracy (czysty Vanilla JS, `window.Game`, `file://`, nowe mechaniki w osobnych modułach `< ~500` linii).

---

## 1. Zamysł Gry (North Star)

**„Path of Exile skondensowane do soczystych, pełnych mobów map 2.5D w przeglądarce ze sterowaniem `WASD`.”**

- Najpierw szlifujemy **podstawowy gameplay loop** do perfekcji: szybki, dynamiczny ruch `WASD`, wielkie hordy mobów, zróżnicowane bronie i efekty, satysfakcjonujące dźwięki i wyczuwalny łup oraz wygodny ekwipunek.
- Cięższe systemy meta (Lobby/Kryjówka, ulepszanie map, powrót zbalansowanej Kuźni Ignisa, strojenie wysokiego poziomu trudności) dokładamy dopiero w kolejnych wersjach, gdy rdzeń rozgrywki będzie w 100% dopieszczony.

---

## 2. Mapa Wersji (Release Roadmap `v0.1.0` → `v0.6.0`)

### ✅ `v0.1.0` — Fundament Pełnoekranowy WASD + System Wizualny Dark Fantasy *(DONE)*
- [x] **[ROLA A]** Pełnoekranowa arena 2.5D (`1280×720`), sterowanie `WASD`, 6 fal + 2 zdarzenia + Boss, start z 1 zaklęciem, awans 1 z 3 kart, 3 Portale, 8/8 testów PASS.
- [x] **[ROLA B]** Biblioteka 61 ikon SVG (`scripts/icon_library.js`), styl Dark Fantasy Gothic (`horde.css`, `Cinzel`/`Inter`/`VT323`), własne kontrolki (zero `<select>`), smugi pocisków, ogon HP, czerwona winieta, strzałki krawędziowe, porównywarka sprzętu i toasty.

---

### ✅ `v0.2.0` — „Żywioł Hordy” (Poprawki z Playtestu & Czysty Basic Gameplay Loop) — *[DONE ✅]*
*Cel: przyspieszyć tempo gry, zasypać ekran potworami, wyeliminować blokowanie mobów za ścianą, dodać soczyste dźwięki łupu, prawdziwy wygląd itemów na ziemi i odchudzić pętlę z przedwczesnych systemów (Alch & Go / Kucie).*

- [x] **[ROLA A — Architekt]** **+200% mobów w każdej fali (3× gęstsza horda!) i szybsze tempo gry** (`~760+` zabitych/mapa, `aliveCap: 72`, szybsze `WASD` i cięcie do 14 celów).
- [x] **[ROLA A — Architekt]** **Niewidzialny Box Areny (`ARENA_BOX`) + Płynna Kamera:** `0` wyjść mobów poza ekran pod odrzutem Tarczy, separacją tłumu i wejściem łuczników/magów; tło płynie z ruchem `WASD`.
- [x] **[ROLA A + ROLA B]** **Odchudzenie podstawowej pętli:** tymczasowe wyłączenie Alch & Go oraz Kucia +1 (`FEATURES.mapEnhancement = false`, `FEATURES.forging = false`) do `v0.5.0`.
- [x] **[ROLA D — Sound Designer]** **Nowy moduł `scripts/audio_engine.js`:** osobne profile Web Audio API + sample Kenney `.ogg` przy dropie i podnoszeniu dla wszystkich 6 rzadkości (`gold`, `common`, `rare`, `epic`, PoE-style `legendary` TING!, `rune`), `±8%` pitch jitter, 12-głosowa polifonia priorytetowa, kompresor + `levelup`/`crit`/`shatter`.
- [x] **[ROLA B — UX / Wizualia]** **Każdy przedmiot leży na ziemi ze swoim prawdziwym wyglądem pixel-art** (`drawLoot` z `d.icon`, cieniem 2.5D, kołysaniem, podwójną aurą, słupem światła z iskrami i clampowaną etykietą), plakietka `#hud-version` (`v0.2.0`), optymalizacja renderera pod 70+ mobów.
- [x] **[ROLA E — QA Playtester]** Pełny audyt audio-wizualny, 100% weryfikacja assetów, 3-seedowy stres-test i szlif po QA (`10/10` testów PASS).

---

### ✅ `v0.3.0` — „Krew, Stal i Klejnoty” *(Połączony Mega-Patch: Ekspansja + Ekwipunek 2.0 + Skrytka na Gemy & Drag-and-Drop + Czyste Audio + Rebalans Trudności)* — *[DONE ✅]*
*Cel: wpiąć pełną ekspansję broni/efektów/mobów, wprowadzić rzadkie i niezwykle satysfakcjonujące odkrywanie Klejnotów z osobnym plecakiem na gemy i prawdziwym Drag & Drop do gniazd jak w Path of Exile, rozbudować Ekwipunek 2.0 (brak limitu + Drag & Drop + filtry), oczyścić audio ze spamu spelli oraz wykalibrować realny poziom trudności z Agentem-Testerem Balansu.*

- [x] **[ROLA C — Content Designer]** **Katalog ekspansji `scripts/content_catalog.js` + `tests/content_catalog.test.cjs` (GOTOWE ✅):**
  - 5 klas broni (`sword`, `staff`, `bow`, `daggers`, `warhammer`), 8 statusów (`burn`, `chill`, `poison`, `bleed`, `shock`, `sunder`, `frenzy`, `stun`), 12 cech broni (`WEAPON_TRAITS`), 9 wrogów ekspansji, 5 unikatów bossów — 131 zweryfikowanych ścieżek assetów!
- [x] **[ROLA A — Architekt]** **Integracja Ekspansji + Rzadki System Klejnotów + Nieskończony Plecak + Trudność:**
  - **5 klas broni z własną fizyką:** Miecz (`cleave`), Kostur (`bolt`), Łuk (`pierce_arrow` + wachlarz 3 strzał co 3. strzał), Sztylety (`rapid_flurry` + Krwawienie + Szał Bojowy), Młot Dwuręczny (`ground_slam` + Ogłuszenie + Rozbicie Pancerza).
  - **Nowe statusy i 12 cech na sprzęcie:** *Krwawienie* (2.25× obrażeń w ruchu), *Porażenie* (+25% otrzymywanych obrażeń), *Rozbicie Pancerza*, *Szał Bojowy* (1–5 ładunków), 5 Unikatów bossów.
  - **9 wrogów ekspansji z unikalnymi rolami:** *Szarżownicy*, *Wybuchowi Saperzy*, *Przyzywacze Totemów* (zniszczalne `totems`), *Ciężcy Strzelcy*.
  - **Rzadkie, progresywne Klejnoty + API gniazd (`socketRune`/`unsocketRune`):** 0% ze zwykłych i niebieskich mobów, ~8% z Czempionów, progresywne bramki (`RUNE_UNLOCK_GATES`), event `gem_discovered`, ~1–3 Klejnoty/mapę.
  - **Nieskończony plecak (brak limitu 12)** + `equipItemById`, `sellItemById`, `sellFilteredBackpack`.
  - **Rebalans Trudności + 3 Poziomy Trudności (*Normalny / Trudny / Koszmar*):** PoE-owy limit leczenia z Kradzieży Życia (`16% MaxHP/s`), rebalans Bariery/Tarczy (`guardMaxCd: 5.6s`, cap bariery `35%`), obcięcie darmowego Life-on-Kill (`0.15%`), rozdzielenie niebieskich mobów od Czempionów w dropie Legend, skalowanie Tier 2–3.
- [x] **[ROLA D — Sound Designer]** **Czyste Audio bez spamu spelli + Efekty „Wow” + Dźwięki Klejnotów i 5 Broni:**
  - Wyciszenie rutynowych dźwięków auto-rzucania zaklęć (`spellCastAudioEnabled = false` dla `fire`, `electric`, `splash`, `blood`).
  - Nowe profile wysokiej satysfakcji: `gem_discover`, `socket_snap`, `socket_remove`, `shock_burst`, `death_boom`, `totem_spawn` oraz lekkie profile 5 broni (`sword`, `staff`, `bow`, `daggers`, `warhammer`) + 5 nowych sampli `.ogg`.
- [x] **[ROLA B — UX / Wizualia & Game Feel]** **Dedykowane Sprite'y Broni + Prawdziwy Drag & Drop (Gemy + Ekwipunek 2.0) + Pełne VFX:**
  - **Nowy arkusz sprite'ów bohatera `img/player/prototype/hero-weapons-sheet.png` (5×3)** dla *Łuku*, *Podwójnych Sztyletów* i *Młota Dwuręcznego* (z weapon-aware idle!) + `img/projectiles/arrow01.png`.
  - **Skrytka na Klejnoty + PoE Socket Drag & Drop w `[L]`** z rurkami energii `═══`, rozbłyskiem osadzenia, filtrami, tajemniczymi kafelkami `???` oraz złoto-turkusowym banerem `gem_discovered`.
  - **Ekwipunek 2.0 w `[E]`** z nielimitowanym plecakiem, Drag & Drop na sloty bohatera (z różnicą statystyk) i strefę **Sprzedaj**, filtrami/sortowaniem oraz pełnymi opisami klasy broni, cech i unikatów.
  - **VFX na Canvasie:** `dagger_x`, `hammer_slam`, obracane strzały `arrow01.png`, 9 wrogów ekspansji (w tym 100×100 Tiny RPG), korytarze szarży, linie celowania, pierścienie lontu, zniszczalne Totemy, 8 statusów i wybór Poziomu Trudności w `[M]` + `v0.3.0`.
- [x] **[ROLA E — Agent-Tester Balansu & QA]** **Symulator Balansu (`tests/balance_sim.cjs`) + Pełny Audyt Audio-Wizualny:**
  - Zweryfikowano 6 profili gracza × 3 trudności × 5 klas broni × Tier 1–3, skalibrowano 3 znalezione anomalie balansu (Legendy z niebieskich mobów, nielimitowany Leech, perma-Bariera) i potwierdzono wynik końcowy (AFK ginie w 20–29s, Zwykły odpada na Fali 2–4 bez uników, Dobry WASD czyści Normal/Trudny i walczy o życie na Koszmarze z 16% MinHP / 2.3 portala!).

---

### ✅ `v0.3.5` — „Przebudzenie Wizualne, 20 Nowych Mobów i Prawdziwe PoE Gemy na Cooldownie” — *[DONE ✅]*
*Cel: pełny audyt wizualny (naprawa oczu bohatera, pełne animacje chodu ze wszystkimi 5 broniami bez powrotu do tarczy, wyrzucenie niespójnych sprite'ów Tiny RPG, 20 zupełnie nowych spójnych mobów dark-fantasy + prawdziwe kosmiczne tło Biomu 5 „Orbita Lichwały” + 28 dedykowanych ikon), czysty krystaliczny dźwięk zamrożenia (zero wody), rewolucja systemu Klejnotów PoE (0 gemów na start, wybór 1 z 5 broni z pasywkami klasowymi, 10 unikalnych zaklęć automatycznie rzucanych na własnym cooldownie + 6 Triggerów skracających/wzmacniających CD + możliwość wsadzania duplikatów tego samego zaklęcia w 4 łańcuchach), wizualny 8-slotowy Ekwipunek 2.5 z siatką ikon i pływającym dymkiem PoE oraz ultra-rzadkie Legendarki z efektem WOW.*

- [x] **[Sprite Artists + Audyt Wizualny]** **Naprawa oczu bohatera + Kompletne Sprite'y Chodu 5 Broni + 20 Nowych Mobów `v2` + Orbita Lichwały + 28 Ikon:**
  - Naprawiono znikające białe oczy w `img/player/prototype/hero-weapons-sheet.png` (flood-fill wyłącznie od krawędzi).
  - Wygenerowano `img/player/prototype/hero-walk-weapons-sheet.png` (5×4, 280×280): pełne animacje chodzenia i idle z Łukiem, Sztyletami, Młotem Dwuręcznym i Kosturem (zero powrotu do tarczy!).
  - Wygenerowano **20 zupełnie nowych, spójnych mobów dark-fantasy** (`img/enemies/v2/*_sheet.png`, 3 klatki 256×256, 4 na każdy z 5 biomów) i usunięto wszystkie stare sprite'y `Tiny RPG`.
  - Wygenerowano kosmiczno-gotyckie tło Biomu 5 `img/backgrounds/prototype/stage-1-5-orbita-lichwaly.png` + **28 dedykowanych ikon 128×128** (Łuki, Sztylety, Młoty, Kołczany, Fokusy, Hełmy, Buty, Amulety).
- [x] **[ROLA D — Sound Designer]** **Czysty krystaliczny dźwięk Zamrożenia & Roztrzaskania + Epicki Drop Legendy:**
  - Usunięto wszystkie wodne dźwięki (`waterspell.mp3` / `splash.mp3`) z `scripts/audio_engine.js`; zsyntetyzowano `img/audio/ice_freeze.wav` i `img/audio/ice_shatter.wav`.
  - Dodano `freeze_crystallize`, krystaliczny `shatter`, `legendary_boom` + profil `unique`, `spell_proc_epic` i `weapon_select` (11 subtestów PASS).
- [x] **[ROLA C — Content Designer]** **Katalog `v0.3.5` (`scripts/content_catalog.js`):**
  - 20 nowych wrogów `v2` (0 odwołań do `Tiny RPG`), 5 unikalnych pasywek klasowych broni (`classPassive`), 8 slotów sprzętu (`GEAR_SLOTS`) i katalog nowych przedmiotów (`EXTRA_GEAR_CATALOG`) z polskim humorem (10/10 PASS).
- [x] **[ROLA A — Architekt]** **Silnik PoE Auto-Cooldown Gems + Wybór Broni + 8 Slotów + Ultra-Rzadkie Legendy (`scripts/horde_game.js`):**
  - Start od **0 zaklęć i 0 klejnotów** z wyborem 1 z 5 broni (`selectStarterWeapon`) i 5 unikalnymi pasywkami klasowymi.
  - **10 unikalnych zaklęć rzucanych automatycznie na własnym cooldownie** (*Kula Ognia*, *Łańcuch Błyskawic*, *Lodowy Rozbłysk*, *Wirujące Ostrza*, *Deszcz Meteorów*, *Krwawa Kosa*, *Fala Tajemna*, *Kula Trucizny*, *Promień Światła*, *Tarcza Odnowy*).
  - **6 Triggerów modyfikujących Cooldown** (*Szybkie Ciosy*, *Krytyczny Impuls*, *Krwawy Pęd*, *Krok Burzy*, *Mściwa Kontra*, *Przeciążenie*), 4 Łańcuchy PoE (2 od Poz. 1, 3. od Poz. 3, 4. od Poz. 5), skrytka indywidualnych instancji `gemStash` (można wsadzić 3–4 kopie tego samego zaklęcia z różnymi wsparciami!) + `socketGemUid` / `unsocketGem` / `fuseDuplicateGems`.
  - **8 slotów sprzętu** (`weapon`, `shield`, `helmet`, `armor`, `boots`, `amulet`, `ring`, `ring2`) + ultra-rzadkie Legendarki (0% ze zwykłych i niebieskich mobów, 2 cechy, piorun z nieba + `legendary_dropped`).
- [x] **[ROLA B — UX / Wizualia & Game Feel]** **Nowe VFX Canvas + Wybór Broni + Prawdziwy UI PoE bez Ścian Tekstu (`index.html`, `horde.css`, `HordeRenderer`, `HordeApp`):**
  - Chód i idle 5 broni bez powrotu do tarczy, renderowanie 20 mobów `v2`, VFX nowych zaklęć (wirujące ostrza, meteory z nieba, promień światła, kosa-bumerang, kałuże jadu), kosmiczne pierścienie orbitalne Bossa 5 `UfoLichwaly` i złoty słup błyskawicy Legendarnego dropu.
  - Ekran wyboru 1 z 5 broni startowych (`[1]`–`[5]`), 4-slotowy pasek cooldownu w HUD, 4 łańcuchy PoE z fuzją w `[L]`, wizualny 8-slotowy ekwipunek na sylwetce + siatka ikon plecaka + pływający dymek PoE (`#arpg-tooltip`) w `[E]` oraz baner `legendary_dropped`.
- [x] **[ROLA E — QA Playtester & Balance Auditor]** **Audyt + Symulacja `v0.3.5` (`tests/balance_sim.cjs`):**
  - Wykryto i natychmiast naprawiono błąd `Number(uid)` w `[L]` oraz skalibrowano start Kostura (teraz wszystkie **5/5 broni startowych: 3/3 WIN** od 0 gemów!) i skalowanie Tier 2–3 + rzadkość Legend (`0.0–1.3/mapę` na Normal). Wynik końcowy: **10/10 PASS (0 fail)**, **145/145 assetów na dysku**, **46/46 ID Kontraktu DOM**, **0 żargonu PoE**.

---

### ✅ `v0.4.0` — „Rewolucja Audio-Wizualna, 60 FPS Zoom-Out 0.59×, Wolne Gniazda PoE i Log Obrażeń” — *[DONE ✅]*
*Cel: pełna wymiana audio na 100% autorskie brzmienia + 5 zapętlonych utworów BGM, eliminacja lagów (0× `ctx.shadowBlur` na Canvasie), mocne oddalenie kamery (`0.59×`), 92 spójne ikony dark-fantasy, animowane sprite'y VFX zaklęć i 8-kierunkowy bieg bohatera, prawdziwie swobodne 3 uniwersalne gniazda wsparcia PoE z przenoszeniem/zamianą, zasady kompatybilności drugiej ręki, naprawa Drag-to-Sell + PPM szybka sprzedaż, podsumowanie obrażeń po mapie oraz zaostrzenie Koszmaru i rzadkości łupu.*

- [x] **[Sprite Artists + Czyszczenie Assetów]** **92 Spójne Ikony `v2` + Animowane VFX Zaklęć + 8-Kierunkowy Bieg Bohatera + Czyste Tła:**
  - Wygenerowano **92 jednolite ikony dark-fantasy 128×128** (`img/icons/v2/`: miecze, kostury, zbroje, tarcze, pierścienie, hełmy, buty, amulety, łuki, sztylety, młoty, kołczany, fokusy).
  - Wyczyszczono białe kieszenie tła z 10/20 arkuszy mobów `img/enemies/v2/*_sheet.png` oraz ikon amuletów i łuków.
  - Wygenerowano 2 arkusze animowanych sprite'ów VFX (`img/vfx/spell_vfx_1.png`, `img/vfx/spell_vfx_2.png`, 4×5 klatek 128×128) dla zaklęć i pocisków wrogów oraz 2 arkusze 8-kierunkowego biegu bohatera dla wszystkich 5 broni (`hero-run-se-sheet.png`, `hero-run-ne-sheet.png`, 4×5 klatek 280×280, zachowane białe oczy i fioletowy kryształ kostura).
- [x] **[ROLA D — Sound Designer]** **100% Autorskie Audio + 5 Zapętlonych Ścieżek BGM + Mikser (Stała Zasada w `AGENTS.md`):**
  - Wygenerowano **37 autorskich plików `.wav` SFX** (`img/audio/custom/`) oraz **5 zapętlonych ścieżek muzycznych Biomów `.wav`** (`img/audio/bgm/`).
  - Przebudowano `scripts/audio_engine.js` (ZERO starych paczek Kenney / `.ogg` / `.mp3`!) z pełnym API miksera (`SFX`/`BGM` głośność + wyciszenia + zapis w `localStorage`) i 11/11 testów PASS (`tests/audio_engine.test.cjs`).
- [x] **[ROLA C — Content Designer]** **Katalog `v0.4.0` (`scripts/content_catalog.js`):**
  - `GEAR_ICON_POOLS` (92 ikony `v2`), `OFFHAND_RULES` / `isOffhandCompatible` / `getOffhandRuleLabel`, `VFX_SHEETS`, `HERO_DIR_SHEETS`, precyzyjne opisy liczbowe pasywek wszystkich 5 broni (`details[]`) oraz 9 statusów (13/13 testów PASS).
- [x] **[ROLA A — Architekt]** **Zoom-Out `0.59×` (`2169×1220`), 3 Uniwersalne Gniazda Wsparcia, Zasady 2. Ręki, Damage Log i Balans (`scripts/horde_game.js`):**
  - `CAMERA_ZOOM = 0.59`, `WORLD_W = 2169`, `WORLD_H = 1220`, `ARENA_BOX = { minX: 90, maxX: 2079, minY: 500, maxY: 1125 }` (~2.85× większa arena do kitingu!).
  - 3 uniwersalne gniazda wsparcia `supportUids: [null, null, null]` (można stackować 3× to samo wsparcie, limit 0.35s CD), przenoszenie i zamiana (move/swap) między gniazdami.
  - Zasady kompatybilności drugiej ręki (`canEquipOffhand` + auto-zdjęcie niezgodnej drugiej ręki + bonus `+18% ATK` dla broni 2R: Sztylety/Młot).
  - Pełny tracker obrażeń `recordDamage` / `getDamageBreakdown` per źródło (broń, każde zaklęcie, DoT, tarcza, wybuchy) + statystyki łupu mapy + brutalny Koszmar (`hpMul: 2.35, dmgMul: 2.25`) + rzadkie Epiki i ultra-rzadkie Legendy.
- [x] **[ROLA B — UX / Wizualia & Game Feel]** **60 FPS bez `shadowBlur`, Animowane VFX, 8-Kierunkowy Bieg, Naprawiony Drag-to-Sell, Mikser HUD i Ekran Obrażeń (`HordeRenderer`, `HordeApp`, `index.html`, `horde.css`):**
  - Usunięto wszystkie 63 wywołania `ctx.shadowBlur`/`shadowColor` z `HordeRenderer`, podpięto skalowanie kamery `0.59×` + mapowanie kliknięć myszy na `WORLD_W × WORLD_H`, animowane sprite'y VFX zaklęć/pocisków i 8-kierunkowy bieg bohatera.
  - Popover Miksera Audio w HUD (`#btn-mute`), zaktualizowano `#sfx-*` w `index.html` na 100% `img/audio/custom/*.wav` i `#hud-version` na `v0.4.0`.
  - Prawdziwie wolne gniazda PoE w `[L]` (osadzone gemy znikają ze skrytki, przeciąganie Gniazdo↔Gniazdo i Gniazdo→Skrytka + PPM wyjęcie).
  - Naprawiono Drag-to-Sell w `[E]` (`<div role="button">` + `draggable="false"` na `<img>` + `pointer-events: none` w strefie sprzedaży) + dodano PPM szybką sprzedaż + wizualną blokadę slotu 2R i klarowne pasywki klas.
  - Rozbudowany panel **Podsumowanie Obrażeń** (paski per źródło + DPS + łupy) na ekranach Zwycięstwa i Porażki.
- [x] **[ROLA E — QA Playtester]** **Pełny Audyt & Symulacja `v0.4.0`:**
  - `10/10` testów PASS (w tym 15/15 `horde_game`, 13/13 `content_catalog`, 11/11 `audio_engine`), `0` brakujących ID DOM, `0` legacy audio, `0` `ctx.shadowBlur`, AFK na Koszmarze ginie w `14.5s` (`map_failed` w `21s`), wszystkie `5/5` klas broni płynnie czyszczą Tier 1 Normal.

---

### ✅ `v0.5.0` — „Kryjówka 2.5D, 14 Modyfikatorów Map, 6 Fizycznych Eventów, 6 Reakcji Żywiołów i Poprawka Animacji Biegu” — *[DONE ✅]*
*Cel: pełna pętla między mapami jak w Path of Exile (chodzona Kryjówka 2.5D → Urządzenie Mapujące → Portal → Mapa → Kryjówka), naprawa animacji biegu bohatera, 14 losowanych modyfikatorów map, 6 fizycznych animowanych eventów na arenie, 6 reakcji żywiołów, Karty Przełomowe + Pakty Ryzyka, 2 wzorce ataków na każdego z 5 Bossów i 100% autorskie audio Kryjówki.*

- [x] **[Sprite Artists + ROLA B]** **Naprawa Animacji Biegu + Tło Kryjówki 2.5D + 12 Sprite'ów Propów:**
  - Nowy arkusz `img/player/prototype/hero-run-side-sheet.png` (4×5), napędzany dystansem `walkPhase`, `walkBob`, `runLean`, chmurki kurzu spod stóp i anty-moonwalk `bodyFacing` przy kitingu.
  - Nowe tło sanktuarium `img/backgrounds/v2/hideout_main.png` oraz 12 przezroczystych propów pixel-art w `img/props/` (stanowiska Kryjówki + Beczki Prochu, Filar, Kryształ Pędu, Złoty Skarbnik, Obelisk Burzy, Bliźniacze Kapliczki).
- [x] **[ROLA C — Content Designer]** **Katalog `v0.5.0` (`scripts/content_catalog.js`):** 6 `ELEMENTAL_REACTIONS`, 4 `MAP_TIERS_RARITY`, 14 `MAP_MODS_V2`, 6 `MAP_EVENTS`, 14 `BREAKTHROUGH_CARDS` (10 przełomów broni + 4 pakty ryzyka), 7 `HIDEOUT_STATIONS`, 6 `IGNIS_TEASER_LINES`, 6 `BOUNTY_CONTRACTS`.
- [x] **[ROLA D — Sound Designer]** **11 Nowych Autorskich SFX + Zapętlona Muzyka Kryjówki (`scripts/audio_engine.js`):** `img/audio/bgm/bgm_hideout.wav` + 11 `.wav` w `img/audio/custom/` (`portal_open`, `portal_enter`, `stash_open`, `anvil_ping`, `vendor_buy`, `goblin_laugh`, `ritual_complete`, `obelisk_zap`, `barrel_boom`, `combo_reaction`, `contract_complete`), zero starych paczek.
- [x] **[ROLA A — Architekt]** **Pełna Kryjówka 2.5D + Urządzenie Map + 6 Eventów + 6 Reakcji + 5 Bossów × 2 Wzorce (`scripts/horde_game.js`):**
  - Chodzona Kryjówka (`WASD` + klik-do-chodu), wirujący centralny Portal z animacją wessania `0.45s`, Skrytka + Kodeks Unikatów, Kupiec „Zdzisław z Nadarzyna” + Hazard, Tablica Kontraktów + Ściana Trofeów 5 Bossów, Stojak Broni, **Manekin Treningowy** (3 tryby + live DPS) oraz **Kuźnia Ignisa** jako animowany teaser zablokowany do `v0.6.0` (`FEATURES.forging = false`).
  - **Urządzenie Mapujące v0.5.0:** 4 rzadkości (*Zwykła / Magiczna / Rzadka / Przeklęta*), 14 modów z blokowaniem 1 moda i przerzutem za Złoto + efekty w trakcie walki (Meteory, Wichura, Szczeliny Kwasu, Pylony Słoneczne, Zaćmienie Krwi, Totemy Tarczy itp.).
  - **6 Fizycznych Eventów śród-mapowych** (zero blokujących okien), **6 Reakcji Żywiołów**, **10 Kart Przełomowych + 4 Pakty Ryzyka** z przerzutem, **3–5 Interaktywnych Propów Areny**, szybsze tempo **4 gęstych fal + Boss** z 65% Runicznymi Szczelinami i **2 unikalne wzorce ataków dla każdego z 5 Bossów**.
- [x] **[ROLA B — UX / Wizualia]** **Renderer 60 FPS (0 `shadowBlur`, 0 `ctx.filter`) + Dock Kryjówki + 5 Nowych Modali + Inteligentny Dymek Sprzętu:** `#hideout-dock` w `index.html`, pełne animacje CSS w `horde.css`, 5 modali Kryjówki, karty Przełomu/Paktu i 3 osie porównania sprzętu (*Ofensywa / Obrona / Tempo* + `SYNERGIA`).
- [x] **[ROLA E — QA]** `node -c` OK na 4 skryptach, `npm test` **10/10 PASS** (27/27 `horde_game`, 14/14 `audio_engine`, 100% `content_catalog` + archiwum), 5/5 broni startowych kończy Tier 1 w 51–74s z 479–536 killami, 0 żargonu, 0 `shadowBlur`, 46+ ID Kontraktu DOM zachowane.

---

### ✅ `v0.5.5` — „Odrodzenie Wizualne & Zero Geometrii” *(CODE COMPLETE ✅ • Nano Banana 3 Swap List Ready)*
*Zasada nadrzędna: **ZERO geometrii z HTML/Canvas/SVG jako grafiki — WSZYSTKO animowane, wygenerowane wieloklatkowe sprite'y PNG (6–8 klatek), żywe UI w układzie `ui-reborn.html` (ale z wygenerowanymi assetami PNG zamiast prymitywnej geometrii), i obowiązkowa weryfikacja wzrokowa w Chrome DevTools MCP!***

#### Etap 1 — Generowanie Assetów Wieloklatkowych (Zero Geometrii, `image-generator` + czyste alpha PNG)
- [x] **Spójny Bohater 100% (`img/player/v3/hero_run_6f.png`):** wyrzucono wadliwe `hero-run-ne-sheet.png` (różowa twarz) i `hero-run-side-sheet.png` (inna twarz) — zastąpiono je spójnym zestawem z **IDENTYCZNĄ kultową żółtą twarzą, dużymi białymi oczami i zielonym kapturem** dla wszystkich 5 broni (`sword`, `bow`, `daggers` prosto z Nano Banana 3; `warhammer`/`staff` + wariant `up` oparte o `hero-run-se-sheet.png` — oznaczone `TODO(NANO_BANANA_SWAP)` pod ewentualny upgrade po resecie quoty).
- [x] **Wieloklatkowe Sprite'y VFX & Afiksów Mapy (`img/vfx/v3/`, 6–8 klatek każdy — 10 arkuszy PNG; `TODO(NANO_BANANA_SWAP)` po resecie quoty):**
  - Mięsista, duża **eksplozja beczki prochu** (`barrel_explosion_sheet.png`, 8 klatek) i powiększony animowany sprite beczki z migoczącym lontem (`barrel_idle_sheet.png`, 6 klatek)
  - **Deszcz Meteorów** (`meteor_drop_sheet.png`, 8 klatek: spadający meteor + krater ognia)
  - **Szczelina Kwasu** (`acid_fissure_sheet.png`, 6 klatek: bulgocząca kałuża jadu)
  - **Pierścienie Żywiołów / Mocy Przedmiotów** (`frost_nova_sheet.png`, `fire_wave_sheet.png`, `corpse_boom_sheet.png`, `lightning_burst_sheet.png`, po 6 klatek)
  - **Runiczny Telegraf Ataku na ziemi** (`telegraph_sigil_sheet.png`, 6 klatek zamiast `ctx.arc`!)
  - **Wirujący Portal Mapy** (`portal_vortex_sheet.png`, 8 klatek zastępujący kółka Canvasa!)
- [x] **Żywa Kryjówka — Animowane Sprite'y Propów & NPC (`img/props/v3/`):**
  - **Kupiec „Zdzisław z Nadarzyna”** (`vendor_zdzislaw_sheet.png`, 6 klatek — prosto z Nano Banana 3 ✅)
  - **Otwierana Skrytka** (`stash_chest_sheet.png`, 6 klatek — prosto z Nano Banana 3 ✅)
  - **Płomienie Pochodni Kryjówki** (`torch_flame_sheet.png`, 6 klatek — `TODO(NANO_BANANA_SWAP)`)
  - **Manekin Treningowy** (`training_dummy_sheet.png`, 6 klatek — prosto z Nano Banana 3 ✅)
  - **5 Trofeów Bossów** (`boss_trophies_sheet.png`, 5 tarcz — prosto z Nano Banana 3 ✅)
- [x] **Wygenerowane Assety UI „Sanktuarium Kutych Relikwii” (`img/ui/v3/`, 14 plików PNG — `TODO(NANO_BANANA_SWAP)` pod ewentualny upgrade Nano Banana 3):**
  - Kute żelazno-mosiężne szpony/oprawy pod **Kulę Krwi (HP)** (`orb_frame_hp.png`) i **Kulę Many (MP)** (`orb_frame_mp.png`)
  - Kuty gotycki **Ołtarz Akcji HUD** (`hud_altar_frame.png`) i sześciokątne gniazdo zaklęć (`hud_hex_socket.png`)
  - Rzeźbione **Mosiężne Astrolabium Map** (`astrolabe_outer.png`, `astrolabe_inner.png`) + **Dębowa Tablica Listów Gończych** (`oak_bounty_board.png`) + poszarpany **Pergamin z Pieczęcią Lakową** (`parchment_contract.png`)
  - **6 Wygenerowanych Teł Kart Mocy Przedmiotów** (`power_bg_frost.png`, `power_bg_lightning.png`, `power_bg_fire.png`, `power_bg_blood.png`, `power_bg_poison.png`, `power_bg_shadow.png`) — ZERO suchego tekstu i ZERO gołych wielokątów!

#### Etap 2 — Przebudowa Silnika Walki, Pętli Kryjówki i Przedmiotów (`ROLA A + ROLA C`)
- [x] **Koniec lagów i „zupy mobów”:** zmniejszenie jednoczesnych wrogów z `72–96` do **`16–28` większych, czytelnych wrogów** (`aliveCap: 26–30`, `size ×1.18`, `HP ×1.52`, `XP ×2.35`, podbite ładowanie mikstur i szans łupu), wyraźny hit-stop na beczkach/krytykach/młocie i stałe 60 FPS.
- [x] **Przedmioty zmieniające rozgrywkę (`scripts/content_catalog.js` + `scripts/horde_game.js`):** 8 mocy bojowych `ITEM_POWERS` losowanych na każdym Rzadkim / Epickim / Legendarnym / Unikatowym przedmiocie i działających realnie w walce (*Mroźna Nowa co 3. cios*, *Łańcuch Błyskawic ×4 na krytyku*, *Fala Ognia 360° z Tarczy*, *Wybuch Zwłok 30% HP*, *Salwa +2 Pociski*, *Krążące Ostrza co 4. cios*, *Rozpadlina Jadu*, *Krwawa Fala Pędu*).
- [x] **Wszystkie mapy wyłącznie z Kryjówki:** usunięto skróty `#ov-next`, `#ov-retry` i `#map-go` — po wygranej/przegranej powrót zawsze prowadzi do Kryjówki, a każda mapa otwiera się przez Portal.
- [x] **Pełny Reset Nowej Przygody:** `resetNewAdventure()` podpięty pod Stojak Broni i Astrolabium Map zeruje **CAŁY** zapis (`highestTier`, `tier`, `clearedTiers`, `stash`, `backpack`, `gemStash`, `bossTrophies`, `discoveredUniques`, `localStorage`).
- [x] **Żywa Kryjówka:** tryb **3 Manekinów naraz (`trio` AoE)**, 4 klikane pochodnie (`toggleHideoutTorch`), otwierana skrzynia przy podejściu (`stashOpenProgress`), animowany Kupiec Zdzisław z polskimi dymkami dialogowymi oraz fizyczne trofea 5 bossów na ścianie.

#### Etap 3 — Renderer 100% Sprite-Only + Nowe UI „Sanktuarium Kutych Relikwii” (`ROLA B`)
- [x] **Canvas = 100% Sprite'y (`HordeRenderer`):** centralny `drawV055Sheet()` + preload `ContentCatalog.V055_ASSETS` — 6-klatkowy spójny bieg bohatera (`hero_run_6f.png`), animowane wieloklatkowe beczki/wybuchy/meteory/kwas/pierścienie żywiołów/telegrafy/portal oraz żywe propy Kryjówki (`0` `ctx.shadowBlur`, `0` `ctx.filter`).
- [x] **Ultrakompaktowy HUD + Wygenerowane Kute UI (`index.html`, `horde.css`, `HordeApp`):** pionowo wypełniane **Kula Krwi (HP)** i **Kula Many (MP)** w oprawach PNG, niski **Ołtarz Akcji** z sześciokątnymi gniazdami, **Karty Mocy Przedmiotów** (tło PNG + pogrubione chipy WYZWALACZ → EFEKT + SYNERGIA), obracające się **Astrolabium Map**, **Dębowa Tablica Listów Gończych** z pergaminami i przycisk `3× AoE` w docku Kryjówki (100% Kontraktu DOM zachowane).

#### Etap 4 — Weryfikacja w Chrome DevTools MCP & Testy (`ROLA E`)
- [x] `node -c` na wszystkich skryptach + `npm test` **10/10 PASS (0 fail)** — zaktualizowane i rozszerzone testy `v0.5.5` (`29/29` w `horde_game.test.cjs`, `21/21` w `content_catalog.test.cjs`, wszystkie 30 PNG zweryfikowane na dysku, zero `ctx.shadowBlur`/`ctx.filter`).
- [ ] **Audyt na żywo w przeglądarce (Chrome DevTools MCP / Firefox localhost) + podmiana assetów `TODO(NANO_BANANA_SWAP)` po resecie quoty Nano Banana 3.**

---

### 🎨 POSTĘP `v0.5.6` — „Wielka Generacja Struktur & 100% Animowanych Sprite'ów (Nano Banana 3)”
*Zasada: **ZERO placeholderów** — generujemy wyłącznie prawdziwe grafiki Nano Banana 3; przy wyczerpaniu limitu zapisujemy dokładny stan i dokańczamy w kolejnej sesji (reset limitu z 2026-12-19: ~14:11 CET).*

#### Fala 1 — Podmiana 1:1 istniejących slotów `TODO(NANO_BANANA_SWAP)` *(20/26 zrobione ✅, zostało 6!)*
- [x] **Kryjówka & Portal (2/2 ✅):** `torch_flame_sheet.png` (6×1 płomień pochodni z kutym uchwytem), `portal_vortex_sheet.png` (8×1 wirujący portal).
- [x] **Rzeźbione UI „Sanktuarium Kutych Relikwii” (15/15 ✅ — CAŁE UI GOTOWE!):** `orb_frame_hp.png`, `orb_frame_mp.png`, `hud_altar_frame.png`, `boss_bar_frame.png` *(bonus z Fali 2!)*, `hud_hex_socket.png`, `astrolabe_outer.png`, `astrolabe_inner.png`, `oak_bounty_board.png`, `parchment_contract.png`, 6× `power_bg_{frost,lightning,fire,blood,poison,shadow}.png`.
- [x] **Walka VFX & Afiksy — WYGENEROWANE (4/9 ✅):** `barrel_idle_sheet.png` (6×1), `barrel_explosion_sheet.png` (8×1), `acid_fissure_sheet.png` (6×1), `fire_wave_sheet.png` (6×1).
- [ ] **Walka VFX & Afiksy — POZOSTAŁO (5 arkuszy w `img/vfx/v3/`):** `meteor_drop_sheet.png` (8×1), `frost_nova_sheet.png` (6×1), `corpse_boom_sheet.png` (6×1), `lightning_burst_sheet.png` (6×1), `telegraph_sigil_sheet.png` (6×1).
- [ ] **Bohater (`img/player/v3/hero_run_6f.png` wiersze 3–4 — opcjonalny upgrade):** 6-klatkowy bieg dla **Młota Dwuręcznego** i **Kostura** (ta sama żółta twarz, białe oczy, zielony kaptur; drobne 1px artefakty na łuku już wyczyszczone ✅).

#### Fala 2 — Głęboki Audyt: Animacja Wszystkich Pozostałych Statycznych Struktur & Usunięcie Ostatniej Geometrii *(do generowania w kolejnej sesji — ZERO placeholderów!)*
- [ ] **Struktury Kryjówki (5 arkuszy 6×1):**
  - `ignis_forge_sheet.png` (6×1 — bijący miech, iskry z pieca, żar kowadła)
  - `contract_board_sheet.png` (6×1 — powiewające listy gończe + kołysząca latarnia)
  - `weapon_rack_sheet.png` (6×1 — runiczny połysk na 5 broniach)
  - `vendor_cart_sheet.png` (6×1 — kołysząca latarnia i błysk skarbu na wozie)
  - `map_device_pedestal_sheet.png` (6×1 — fizyczny postument Astrolabium w Kryjówce zamiast przerywanej elipsy!)
- [ ] **Struktury Areny & 6 Fizycznych Eventów (11 arkuszy):**
  - `enemy_totem_sheet.png` (6×2 — zastępuje 100% ręcznych wielokątów w `drawTotems`! Rząd 0: Totem Tarczy/Lodu, Rząd 1: Totem Burzy/Klątwy)
  - `spawn_rift_sheet.png` (6×1 — zastępuje elipsy w `drawSpawnRifts`)
  - `stone_pillar_states_sheet.png` (4×1 — fizyczne 4 etapy pękania filaru przy trafieniach)
  - `haste_crystal_sheet.png` (6×1 — wirujący Kryształ Pędu z iskrami)
  - `event_blood_altar_sheet.png` (6×1) + `event_blood_circle_sheet.png` (6×1) — zastępują ręczny pentagram i kółka kielichów w Rytuale Krwi
  - `storm_obelisk_sheet.png` (6×1) — iskrzące Obeliski Burzy
  - `breach_hand_sheet.png` (6×1) — demoniczna Dłoń Wyłomu wyrastająca z ziemi (zastępuje emoji `🖐️`!)
  - `twin_shrine_sheet.png` (6×2) — Kapliczka Furii vs Kapliczka Bastionu
  - `treasure_goblin_sheet.png` (6×1) — animowany bieg Złotego Skarbnika z workiem złota
  - `solar_pylon_sheet.png` (6×1) — centralny Pylon Słoneczny z moda mapy
- [ ] **Ataki Broni, Aury Bohatera i Telegrafy Specjalne (7 arkuszy):**
  - `slash_arc_sheet.png` (5×1 — zamaszyste cięcie miecza zamiast `ctx.arc`)
  - `dagger_slash_sheet.png` (5×1 — krwawe X-cięcie sztyletów zamiast `quadraticCurveTo`)
  - `hammer_slam_sheet.png` (6×1 — sejsmiczny krater młota zamiast ręcznych kresek pęknięć)
  - `hero_guard_dome_sheet.png` (6×1 — złota runiczna tarcza `[SPACJA]` zamiast sześciokąta `ctx.lineTo`)
  - `frenzy_aura_sheet.png` (6×1 — płomienna aura Szału Bojowego)
  - `charge_lane_sheet.png` (6×1 — ognisty korytarz szarży Chargera) + `sniper_reticle_sheet.png` (6×1 — celownik snajpera)
- [ ] **Pozostałe 2 Rzeźbione Struktury UI:** ~~`boss_bar_frame.png` ✅ (już wygenerowane i wpięte w `drawBossBar`!)~~, `paperdoll_backdrop.png` (tło sylwetki w `[E]`), `spell_chain_link.png` (kute łańcuchy między gniazdami w `[L]`).
- [x] **Szlif UI / Layoutu z audytu na żywo (`/browser` 1280×720) — WDROŻONE ✅:**
  - Usunięto ciężki prostokątny box z `.hud-bottom` (teraz Kule HP/MP + Kuty Ołtarz `hud_altar_frame.png` lewitują bezpośrednio nad grą!), a `#hideout-dock` przeniesiono do jednego smukłego paska pod `.hud-top` (`body.is-hideout`) — 100% otwarta podłoga Kryjówki!
  - Kula Krwi HP ma czysty 2-wierszowy odczyt (`150/150` + `+8` pod spodem), zero wylewania się poza kulę.
  - Podpis `Boss / ~2–3 min` przeniesiony czysto pod soczewkę `.astrolabe-stage`, a Astrolabium odchudzone pod `1280×720`.
  - Trofea Bossów w Kryjówce wyrównane do 4 drewnianych kolumn + prawej wnęki (zero nachodzenia na sztandary i zero szarych pustych ramek).
  - Ujednolicono opis karty startowej `[1] Miecz i Tarcza` (`Bariera 12% HP`).
- [ ] **Finał:** podpięcie nowych arkuszy z Fali 2 po wygenerowaniu + `npm test` 100% PASS + pełny audyt wzrokowy na żywo w `/browser` (po kliknięciu „Allow” na oknie Chrome Remote Debugging)!

---

### 💀 `v0.6.0` — „Kuźnia Ignisa (Pełny Crafting), Tablica Talentów i Endgame”
*Cel: odblokowanie prawdziwego kucia w Kuźni Ignisa (z materiałów z Bossów) oraz pogłębienie późnego endgame’u i regrywalności.*

- [ ] **[ROLA A + ROLA C]** **Kuźnia Ignisa (`FEATURES.forging = true`):** przerzucanie cech, bezpieczne hartowanie sprzętu za Rdzenie Bossów i odłamki, dodatkowe Unikaty zmieniające build.
- [ ] **[ROLA A + ROLA B]** Prosta **Tablica Talentów** (3 czytelne ścieżki: *Wojownik*, *Mag*, *Łowca Skarbów*) + Tryb Nieskończony i Osiągnięcia z ikonami trofeów.

---

## 3. Dziennik Zmian (Handoff Log)

### 2026-12-14 — `v0.1.0` — Architekt (ROLA A: Pełnoekranowy Fundament WASD)
- Przeniesiono klasyczną grę do `classic.html`; cały `index.html` to pełnoekranowy 2.5D Action-Autobattler (`scripts/horde_game.js` + `horde.css`).
- Dodano sterowanie `WASD`, 6-falowy system mapy, start z 1 zaklęciem, odblokowanie slotów na Poz. 2 i 4, 3 Portale i `tests/horde_game.test.cjs` (8/8 PASS).

### 2026-12-14 — `v0.1.0` — Ekspert UX / Wizualia (ROLA B: System Wizualny Dark Fantasy & Game Feel)
- Stworzono `scripts/icon_library.js` (61 ikon SVG), odświeżono `horde.css`, `index.html`, `HordeRenderer` i `HordeApp` (smugi pocisków, ogony HP, czerwona winieta, porównywarka sprzętu, toasty, badge powiadomień). Weryfikacja: 8/8 PASS.

### 2026-12-15 — `v0.2.0` („Żywioł Hordy”) — Zespół 5 Agentów AI (ROLA A + B + C + D + E)
- **ROLA A (Architekt / Silnik):** wdrożono +200% mobów w każdej fali (`~760` zabitych/mapa, `aliveCap: 72`), szybsze `WASD` i cięcie do 14 celów, **Niewidzialny Box Areny (`ARENA_BOX`)** z płynnym tłem i `0` wyjściami mobów poza ekran, tymczasowe wyłączenie Alch & Go i Kucia +1 (`FEATURES`), `GAME_VERSION = "v0.2.0"`, metadane `drop.icon`/`rarityKey` oraz pełne podpięcie `AudioEngine` (w tym `levelup`, `crit`, `shatter`).
- **ROLA D (Sound Designer):** stworzono `scripts/audio_engine.js` + `tests/audio_engine.test.cjs` + 7 nowych sampli `.ogg` z Kenney RPG Audio — 6 wyraźnych profili drop/pickup per rarity (z PoE-style „TING!” i katedralnym pogłosem dla Legendy), `±8%` pitch jitter, 12-głosowa polifonia priorytetowa i kompresor anty-przesterowy.
- **ROLA B (UX / Wizualia):** każdy przedmiot leży na ziemi z prawdziwym sprite’em pixel-art `d.icon` (cień 2.5D, kołysanie, podwójna aura, słup światła z iskrami, clampowana etykieta), dodano `#hud-version`, zsynchronizowano `#btn-mute`, oczyszczono UI z Alch & Go i Kucia +1, usunięto kosztowne `ctx.filter` pod płynne 60 FPS z 70+ mobami.
- **ROLA C (Content Designer):** przygotowano gotowy katalog ekspansji `scripts/content_catalog.js` + `tests/content_catalog.test.cjs` (5 klas broni, 8 statusów, 12 cech, 9 nowych wrogów, 5 unikatów bossów, 131 zweryfikowanych assetów) — gotowe do wpięcia w `v0.3.0`.
- **ROLA E (QA Playtester):** pełna weryfikacja składni, 100% assetów, 3-seedowego stres-testu i warstwy audio-wizualnej; wszystkie wykryte uwagi (breakpoint `.hud-top` na 1440px, clamp `lx` etykiet łupu, podpięcie `levelup`/`crit`/`shatter` i komunikatu pełnego plecaka) natychmiast poprawiono.
- **Weryfikacja końcowa:** `npm test` — **10/10 PASS (0 fail)**. Gotowe do ogrania przez użytkownika i wejścia w `v0.3.0`!

### 2026-12-16 — `v0.3.0` („Krew, Stal i Klejnoty”) — Zespół 5 Agentów AI (ROLA A + B + C + D + E) + Hero Weapon Artist
- **Hero Weapon Sprite Artist:** wygenerowano i wykadrowano dedykowany, przezroczysty arkusz pixel-art bohatera `img/player/prototype/hero-weapons-sheet.png` (`1400×840`, 5×3 klatek: *Łuk*, *Podwójne Sztylety*, *Młot Dwuręczny*) oraz dodano `img/projectiles/arrow01.png`.
- **ROLA D (Sound Designer):** zaktualizowano `scripts/audio_engine.js` i `tests/audio_engine.test.cjs` (+5 sampli `.ogg`) — wyciszono spam podstawowych zaklęć (`spellCastAudioEnabled = false`), dodano `gem_discover`, `socket_snap`, `socket_remove`, `shock_burst`, `death_boom`, `totem_spawn` oraz lekkie profile 5 klas broni (`sword`, `staff`, `bow`, `daggers`, `warhammer`).
- **ROLA A (Architekt / Silnik):** wpięto pełny `ContentCatalog` do `scripts/horde_game.js` (`GAME_VERSION = "v0.3.0"`): 5 klas broni, 8 statusów, 12 cech, 5 unikatów bossów, 9 wrogów ekspansji + zniszczalne `totems`, rzadkie progresywne Klejnoty (`RUNE_UNLOCK_GATES`, `gem_discovered`, `socketRune`/`unsocketRune`), nieskończony plecak (`equipItemById`/`sellItemById`/`sellFilteredBackpack`) oraz 3 Poziomy Trudności (`DIFFICULTIES`: Normalny / Trudny / Koszmar) z pełnym rebalansem po raporcie ROLI E.
- **ROLA B (UX / Wizualia & Game Feel):** zaktualizowano `index.html`, `horde.css`, `scripts/icon_library.js` (63 ikony), `HordeRenderer` i `HordeApp` — podpięto `hero-weapons-sheet.png` (z weapon-aware idle), VFX wszystkich 5 broni, 8 statusów, telegrafów szarży/celowania/lontu i Totemów, Skrytkę na Klejnoty z prawdziwym PoE Drag & Drop do gniazd (`[L]`), złoto-turkusowy baner `gem_discovered`, Ekwipunek 2.0 z Drag & Drop i filtrami (`[E]`) oraz wybór Poziomu Trudności w Mapach (`[M]`).
- **ROLA E (QA Playtester & Balance Simulator):** zbudowano `tests/balance_sim.cjs` i przeprowadzono 2 pełne przebiegi symulacji + pełny audyt audio-wizualny; wykryto i skalibrowano zalew Legend z niebieskich mobów, brak limitu Leech oraz perma-Barierę z Tarczy.
- **Weryfikacja końcowa:** `node -c` na wszystkich skryptach OK, `npm test` — **10/10 PASS (0 fail)**, `node tests/balance_sim.cjs` — wszystkie cele balansu i ekonomii Klejnotów potwierdzone! Odblokowuje to start `v0.4.0` (System Lobby/Kryjówki).

### 2026-12-16 — `v0.3.5` („Przebudzenie Wizualne, 20 Nowych Mobów i Prawdziwe PoE Gemy na Cooldownie”) — Zespół 5 Agentów AI + Sprite Artists
- **Audyt Wizualny & Assety:** naprawiono białe oczy w `hero-weapons-sheet.png`, wygenerowano `hero-walk-weapons-sheet.png` (5×4, chód wszystkich 5 broni bez powrotu do tarczy), **20 nowych spójnych mobów dark-fantasy** w `img/enemies/v2/*_sheet.png`, tło kosmicznej areny Biomu 5 `stage-1-5-orbita-lichwaly.png` oraz **28 dedykowanych ikon 128×128** (Łuki, Sztylety, Młoty, Kołczany/Fokusy, Hełmy, Buty, Amulety).
- **ROLA D (Sound Designer):** usunięto wodne `waterspell.mp3`/`splash.mp3`, wygenerowano krystaliczne `img/audio/ice_freeze.wav` i `img/audio/ice_shatter.wav`, dodano `freeze_crystallize`, `legendary_boom`, `unique`, `spell_proc_epic` i `weapon_select` (`scripts/audio_engine.js`, `tests/audio_engine.test.cjs` PASS).
- **ROLA C (Content Designer):** zaktualizowano `scripts/content_catalog.js` (`v0.3.5`) i `tests/content_catalog.test.cjs` — 20 mobów `v2` (zero `Tiny RPG`), 5 `classPassive` broni, 8 `GEAR_SLOTS` i `EXTRA_GEAR_CATALOG`.
- **ROLA A (Architekt / Silnik):** przebudowano `HordeEngine` (`GAME_VERSION = "v0.3.5"`) — start od 0 gemów i 0 zaklęć z `selectStarterWeapon(1..5)`, 10 unikalnych zaklęć na automatycznym cooldownie + 6 Triggerów skracających/wzmacniających CD, 4 Łańcuchy PoE i `gemStash` z instancjami (duplikaty zaklęć + fuzja), 8 slotów sprzętu oraz ultra-rzadkie Legendarki z 2 cechami i efektem WOW; zaktualizowano `tests/horde_game.test.cjs`.
- **ROLA B (UX / Wizualia):** zaktualizowano `index.html`, `horde.css`, `HordeRenderer` i `HordeApp` — chód 5 broni bez tarczy, render 20 mobów `v2` + pierścienie orbitalne Bossa 5, VFX nowych zaklęć i pioruna Legendy, ekran wyboru broni startowej, 4-łańcuchowy HUD i modal `[L]`, 8-slotowa wizualna sylwetka + siatka ikon plecaka + pływający dymek PoE (`#arpg-tooltip`) w `[E]`.
- **ROLA E (QA Playtester & Balance Auditor):** zaktualizowano `tests/balance_sim.cjs`, wykryto i naprawiono 1 krytyczny bug string-UID w `[L]` (ROLA B) oraz skalibrowano start Kostura i skalowanie T2–T3 + rzadkość Legend (ROLA A).
- **Weryfikacja końcowa:** `node -c` OK, `npm test` — **10/10 PASS (0 fail)**, `node tests/balance_sim.cjs` — wszystkie **5/5 broni startowych: 3/3 WIN** od 0 gemów, AFK ginie w 18–23s, Legendarki 0.0–1.3/mapę na Normal, 145/145 assetów na dysku, 46/46 ID Kontraktu DOM. Odblokowuje `v0.4.0`!

### 2026-12-17 — `v0.4.0` („Rewolucja Audio-Wizualna, 60 FPS Zoom-Out 0.59×, Wolne Gniazda PoE i Log Obrażeń”) — Zespół 5 Agentów AI (ROLA A + B + C + D + E)
- **Assety & Czyszczenie:** wygenerowano **92 jednolite ikony dark-fantasy 128×128** (`img/icons/v2/`), 2 arkusze animowanych VFX (`img/vfx/spell_vfx_1.png`, `spell_vfx_2.png`) oraz 2 arkusze 8-kierunkowego biegu bohatera dla 5 broni (`hero-run-se-sheet.png`, `hero-run-ne-sheet.png` z białymi oczami i fioletowym kryształem kostura); oczyszczono 10/20 arkuszy `img/enemies/v2/*_sheet.png` oraz ikony amuletów/łuków z białych kieszeni tła.
- **ROLA D (Sound Designer):** wprowadzono do `AGENTS.md` bezwzględną stałą zasadę 100% autorskiego audio (ZERO Kenney/`.ogg`/`.mp3`); wygenerowano **37 autorskich plików SFX `.wav`** (`img/audio/custom/`) + **5 zapętlonych ścieżek BGM biomów `.wav`** (`img/audio/bgm/`); przebudowano `scripts/audio_engine.js` i `tests/audio_engine.test.cjs` (11/11 PASS) z pełnym mikserem głośności SFX/BGM.
- **ROLA C (Content Designer):** zaktualizowano `scripts/content_catalog.js` (`v0.4.0`) i `tests/content_catalog.test.cjs` (13/13 PASS) — `GEAR_ICON_POOLS` (92 ikony `v2`), `OFFHAND_RULES` / `isOffhandCompatible` / `getOffhandRuleLabel`, `VFX_SHEETS`, `HERO_DIR_SHEETS` oraz precyzyjne opisy liczbowe `details[]` wszystkich 5 pasywek broni i 9 statusów.
- **ROLA A (Architekt / Silnik):** zaktualizowano `HordeEngine` (`GAME_VERSION = "v0.4.0"`) i `tests/horde_game.test.cjs` (15/15 PASS) — `CAMERA_ZOOM = 0.59`, `WORLD_W = 2169`, `WORLD_H = 1220`, `ARENA_BOX = { minX: 90, maxX: 2079, minY: 500, maxY: 1125 }`, 3 uniwersalne gniazda wsparcia `supportUids` z pełnym stackowaniem (limit `0.35s` CD) i zamianą (move/swap), egzekwowanie zasad drugiej ręki (`canEquipOffhand`, auto-zdejmowanie, `+18% ATK` dla 2R), `recordDamage` / `getDamageBreakdown`, zaostrzony Koszmar (`hpMul: 2.35, dmgMul: 2.25`), cap 6 totemów oraz rzadkie Epiki (~4–17%) i ultra-rzadkie Legendy (0% zwykłe, ~1.2% Czempion, ~7–13% Boss).
- **ROLA B (UX / Wizualia & Game Feel):** zaktualizowano `HordeRenderer`, `HordeApp`, `index.html` i `horde.css` — usunięto wszystkie 63 `ctx.shadowBlur`/`shadowColor`, podpięto zoom-out `0.59×` + mapowanie kliknięć myszy na `WORLD_W × WORLD_H`, animowane VFX zaklęć i pocisków wrogów, 8-kierunkowy bieg bohatera, Popover Miksera Audio w HUD (`#btn-mute`), 100% custom `.wav` w `index.html`, wolne gniazda PoE w `[L]` (znikanie osadzonych ze skrytki + przeciąganie Gniazdo↔Gniazdo i Gniazdo→Skrytka + PPM), naprawiony Drag-to-Sell + PPM szybka sprzedaż w `[E]` oraz rozbudowany ekran **Podsumowanie Obrażeń** na Zwycięstwie i Porażce.
- **ROLA E (QA Playtester):** `node -c` OK, `npm test` — **10/10 PASS (0 fail)**, `0` brakujących ID Kontraktu DOM, `0` legacy audio, `0` `ctx.shadowBlur`, Koszmar T1 AFK ginie w `14.5s` (`map_failed` w `21.0s`), wszystkie `5/5` broni startowych kończą Normal T1 z pełnym raportem obrażeń. Odblokowuje `v0.5.0` (Kryjówka/Lobby, Urządzenie Mapujące i Kuźnia Ignisa)!

### 2026-12-17 — `v0.4.1` („Szeroka Arena 2.5D, Płynna Kamera Follow-Cam, Muzyka 5 Biomów i Polish”) — ROLA A + B + D
- **Tła Areny 2.5D (`2280×1200`):** zbudowano i zweryfikowano wizualnie 5 szerokopodłogowych aren `img/backgrounds/v2/arena_1_throne.png` – `arena_5_orbit.png` z linią ściany kończącą się najpóźniej na `Y <= 340` i czystym medalionem środkowym — buty bohatera (`FLOOR_MIN_Y = 405`) nigdy nie wchodzą na ściany ani pustkę.
- **ROLA A + B (`scripts/horde_game.js`, `index.html`, `horde.css`):**
  - Płynna kamera śledząca bohatera (`CAMERA_ZOOM = 0.76`, `WORLD_W = 2280`, `WORLD_H = 1200`, `ARENA_BOX = { minX: 90, maxX: 2190, minY: 405, maxY: 1130 }`), renderowanie tła 1:1 w przestrzeni świata (zero rozciągania, zero szwów i zero ślizgania się postaci), przeliczanie kliknięć ekran→świat i wskaźniki krawędziowe `drawEdgeIndicators` względem aktywnego okna kamery, banery fal/bossa zakotwiczone nad bohaterem.
  - Zdejmowanie założonych przedmiotów (`unequipSlot(slotKey)` w silniku + LPM/PPM na slotach sylwetki w `[E]` + ochrona przed zdjęciem broni + zaktualizowane podpowiedzi dymka PoE).
  - Eksplozja łupów z Wyłomu (`queueLootFountain` / `updateLootFountain` — kaskadowa fontanna 5–8 stosów złota, 2 elitarnych przedmiotów, klejnotu i fal uderzeniowych wewnątrz `ARENA_BOX`).
  - Czytelny ekran Pauzy (`showPauseOverlay` pod `[P]` i `[ESC]` gdy brak otwartego modala) oraz subtelny błysk trafienia bohatera bez `ctx.shadowBlur` i `ctx.filter`.
- **ROLA D (`scripts/audio_engine.js`):** dodano angielskie ID wszystkich 5 biomów (`throne_of_bones`, `burning_abyss`, `shadow_cathedral`, `forge_of_souls`, `ufo_orbit`) do `BIOME_MUSIC_ALIASES` oraz naprawiono odtwarzanie muzyki na `file://` (bezpośredni synchroniczny fallback `HTMLAudioElement` bez zablokowanego przez CORS `fetch` + ponowne podpięcie auto-unlocka przy odrzuceniu autoplay).
- **Weryfikacja (`tests/horde_game.test.cjs`, `tests/audio_engine.test.cjs`):** `node -c scripts/horde_game.js`, `node -c scripts/audio_engine.js` OK, `npm test` — **10/10 PASS (0 fail)** (w tym 19/19 subtestów w `horde_game.test.cjs` i nowy test 5/5 angielskich ID biomów w `audio_engine.test.cjs`). Odblokowuje `v0.5.0`!

### 2026-12-18 — `v0.4.1` (Rebalans Ekonomii Łupów, Wyłomu, Bossów i Proporcji Klejnotów pod `v0.5.0`–`v0.6.0`) — ROLA A
- **Problem zdiagnozowany w symulacji:** Wyłom (`updateBreach`) używał `isBoss: true` + `+10/+6 rarityBonus` (dając ~18% Legend i ~18% Epików na drop), a Boss rzucał 3 przedmioty `isBoss=true` (bo dublował się `rollLoot` + `handleBossDefeated`) + płaskie `28%` na Unikat już na T1 Normal (~1.45 Epika i ~1.20 Legend/Unikatów na 1. mapie!), zaś Klejnoty wypadały w proporcji ~50/50 Skill:Support mimo 3 gniazd Wsparcia na 1 Zaklęcie.
- **Zmiany w `scripts/horde_game.js`:**
  - `generateItem()`: jawne, czytelne szanse rzadkości per źródło (`normal` / `magic` / `elite` / `boss`) + obsługa `minRare` — Epiki i Legendy nie inflacjonują się już przy sumowaniu bonusów i zostawiają przestrzeń pod **Urządzenie Mapujące**, **Kuźnię Ignisa** i **Kupca** w `v0.5.0`.
  - `updateBreach()`: usunięto fałszywy status `isBoss: true` i `+10/+6`; Wyłom daje 2 elitarne przedmioty (1 gwarantowany ≥ Rzadki, ~7–9% Epik, ~0.8–1.2% Legenda na T1 Normal) oraz Klejnot preferujący Support na 1. Wyłomie.
  - `rollLoot()` + `handleBossDefeated()`: usunięto potrójny drop sprzętu z Bossa (zawsze dokładnie **2 przedmioty** z `handleBossDefeated`: 1 główny drop Bossa + 1 elitarny ≥ Rzadki ALBO Unikat Bossa ze skalowaną szansą `6%` T1 Normal → `14%` T3 Trudny → `22%` T5 Koszmar).
  - `pickRandomGemCategory()` + pity: przestawiono proporcję klejnotów na **~22% Zaklęć : ~78% Wsparcia** (z dynamicznym bezpiecznikiem i 2. pity Supportem przy ~95 killach) — pasuje idealnie do 4 łańcuchów `1 Zaklęcie + 3 Wsparcia` i Fuzji `[T1→T3]`.
- **Weryfikacja (`tests/horde_game.test.cjs`, `tests/balance_sim.cjs`):** 50-mapowy test statystyczny potwierdził spadek na Normal T1 z `1.45E / 0.85L / 0.35U` do **`~0.70–0.94E / ~0.16L / ~0.06–0.08U`** (skalujące do `~2.0E / ~0.42L / ~0.24U` na T5 Koszmar) oraz udział Supportów **`78–80%`**; `node -c` OK, `npm test` — **10/10 PASS (0 fail)**.


### 2026-12-18 — `v0.5.0` („Kryjówka 2.5D, 14 Modyfikatorów Map, 6 Fizycznych Eventów, 6 Reakcji Żywiołów i Poprawka Animacji Biegu”) — Zespół 6 Agentów AI (ROLA F + A + B + C + D + E)
- **ROLA F (Senior ARPG Game Designer) + Sprite Artists:** zaprojektowano pełny plan `v0.5.0` i wygenerowano nowe assety: `img/player/prototype/hero-run-side-sheet.png` (4×5), `img/backgrounds/v2/hideout_main.png` oraz 12 propów pixel-art w `img/props/`.
- **ROLA C (`scripts/content_catalog.js`, `tests/content_catalog.test.cjs`):** dodano 6 `ELEMENTAL_REACTIONS`, 4 `MAP_TIERS_RARITY`, 14 `MAP_MODS_V2`, 6 `MAP_EVENTS`, 14 `BREAKTHROUGH_CARDS`, 7 `HIDEOUT_STATIONS`, 6 `IGNIS_TEASER_LINES`, 6 `BOUNTY_CONTRACTS`.
- **ROLA D (`scripts/audio_engine.js`, `tests/audio_engine.test.cjs`, `img/audio/custom/*.wav`, `img/audio/bgm/bgm_hideout.wav`):** zsyntetyzowano 11 nowych autorskich SFX + zapętloną muzykę Kryjówki `"hideout"` (zero legacy audio; 14/14 testów PASS).
- **ROLA A (`HordeEngine` w `scripts/horde_game.js`, `tests/horde_game.test.cjs`):** wdrożono naprawę biegu bohatera (`walkPhase`, `bodyFacing`, kurz spod stóp), chodzoną Kryjówkę 2.5D ze wszystkimi 7 stanowiskami (w tym Manekin Treningowy z 3 trybami i zablokowany teaser Kuźni Ignisa `FEATURES.forging = false`), Urządzenie Map z 14 modami/blokadą/przerzutem/portalem, 6 Reakcji Żywiołów, 6 Fizycznych Eventów śród-mapowych, 14 Kart Przełomowych/Paktów z przerzutem, 3–5 Propów Areny, 4 gęste fale + Boss z 65% Runicznymi Szczelinami oraz 5 Bossów × 2 wzorce ataków.
- **ROLA B (`HordeRenderer`, `HordeApp`, `index.html`, `horde.css`):** zaimplementowano renderowanie Kryjówki, Portalu, 14 modów, 6 eventów, propów i biegu bohatera (0 `ctx.shadowBlur`, 0 `ctx.filter`), dodano pasek szybkiego dostępu Kryjówki `#hideout-dock`, 5 nowych modali Kryjówki, inteligentne porównywanie sprzętu (Ofensywa / Obrona / Tempo + `SYNERGIA`) oraz animowany styl Dark Fantasy Gothic w `horde.css`.
- **ROLA E (QA & Weryfikacja):** `node -c` na wszystkich 4 skryptach OK, `npm test` — **10/10 PASS (0 fail, 27/27 w `horde_game.test.cjs`)**, symulacja 5/5 klas broni kończy Tier 1 (`map_complete`, 479–536 zabitych, 51–74s), 0 żargonu, 0 `ctx.shadowBlur`/`ctx.filter`, 100% assetów na dysku i 46+ ID Kontraktu DOM zachowane. Odblokowuje `v0.6.0` (Kuźnia Ignisa + Tablica Talentów)!


### 2026-12-18 — Przygotowanie `v0.5.5` (Handoff do nowego okna z Chrome DevTools MCP)
- **Zdiagnozowane problemy po playteście użytkownika (`v0.5.0`):**
  1. Bieg bohatera zmieniał twarz (`hero-run-ne-sheet.png` miał różową twarz z włosami, `hero-run-side-sheet.png` ciemną twarz z małymi oczkami zamiast kultowej żółtej twarzy z `hero-weapons-sheet.png`).
  2. Lagi i zupa `70–90` mobów uniemożliwiająca czytanie telegrafów → w `v0.5.5` schodzimy do **`16–28` większych, mięsistych wrogów**.
  3. Dolny HUD zasłaniał pół Kryjówki i samego bohatera, etykiety `BIJ MANEKINA` i `KUPIEC` nachodziły na siebie.
  4. Przedmioty były tylko pustymi statystykami; afiksy/beczki/UI opierały się na geometrii HTML/Canvas/SVG zamiast wygenerowanych wieloklatkowych sprite'ów PNG.
  5. *Nowa Przygoda* nie resetowała postępu map/tierów; mapy dawało się odpalać bez powrotu do Kryjówki; Tablica Zleceń była krzywą ścianą tekstu.
- **Zatwierdzone decyzje i pliki referencyjne:**
  - Zapisano **Złotą Zasadę #7 („ZERO GEOMETRII”)** w `AGENTS.md` oraz pełny, 4-etapowy plan **`v0.5.5`** z checklistą w `ROADMAP.md`.
  - Zatwierdzono układ UI z [ui-reborn.html](file:///home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/ui-reborn.html) (Kule Krwi/Many, niski Ołtarz Akcji, Astrolabium Map, Karty Mocy ze słowami kluczowymi, Dębowa Tablica Listów Gończych), **pod warunkiem zastąpienia geometrii SVG prawdziwymi wygenerowanymi assetami PNG**.
  - **UWAGA DLA NOWEGO OKNA:** w tym czacie plugin **Chrome DevTools MCP** nie był jeszcze załadowany do listy narzędzi (choć `/usr/bin/google-chrome` jest dostępny). W nowym oknie sprawdź obecność narzędzi `chrome-devtools` na starcie i używaj ich do podglądu gry na żywo; zapisuj postęp po każdym z 4 etapów w `ROADMAP.md` (oszczędność tokenów).


### 2026-12-18 — `v0.5.5` („Odrodzenie Wizualne, Walka bez Lagów & Zero Geometrii”) — ROLA A + B + C + E
- **Assety wieloklatkowe (30 PNG w `img/player/v3/`, `img/props/v3/`, `img/vfx/v3/`, `img/ui/v3/`):**
  - 6 arkuszy prosto z **Nano Banana 3** (spójny bieg `hero_run_6f.png` rzędy 0–2, `vendor_zdzislaw_sheet.png`, `stash_chest_sheet.png`, `training_dummy_sheet.png`, `boss_trophies_sheet.png`) + nadpisanie wadliwych `hero-run-side-sheet.png` i `hero-run-ne-sheet.png`.
  - Pozostałe 25 plików VFX/UI i 2 rzędy bohatera (`warhammer`/`staff`) zbudowano z istniejących zasobów i podpięto przez centralny manifest `ContentCatalog.V055_ASSETS` + `NANO_BANANA_SWAP_LIST` z komentarzami `TODO(NANO_BANANA_SWAP)` — podmiana na finalne PNG z Nano Banana 3 po resecie quoty jest 1:1 bez zmian w kodzie.
- **ROLA C (`scripts/content_catalog.js`, `tests/content_catalog.test.cjs`):** podbito `CATALOG_VERSION = "v0.5.5"`, dodano `V055_ASSETS`, `NANO_BANANA_SWAP_LIST`, `HERO_DIR_SHEETS.run6f` oraz 8 budujących buildy mocy `ITEM_POWERS` (`frost_nova_3rd`, `crit_chain_lightning`, `guard_fire_wave`, `corpse_explosion_30`, `volley_plus_2`, `orbiting_blades_proc`, `venom_fissure_hit`, `blood_nova_dash`).
- **ROLA A (`HordeEngine` w `scripts/horde_game.js`, `tests/horde_game.test.cjs`):** `GAME_VERSION = "v0.5.5"`, koniec zupy mobów (`aliveCap: 26–30`, `size ×1.18`, `HP ×1.52`, `XP ×2.35`, podbity łup i ładowanie mikstur), pełna egzekucja wszystkich 8 `ITEM_POWERS` w walce + `hitstopTimer`, czysty `resetNewAdventure()`, 3-manekinowy tryb AoE `trio`, klikane pochodnie Kryjówki, otwierana skrzynia i dymki Kupca Zdzisława.
- **ROLA B (`HordeRenderer`, `HordeApp`, `index.html`, `horde.css`):** `drawV055Sheet()` na 100% wieloklatkowych sprite'ach (zero `ctx.shadowBlur` / `ctx.filter`), kompaktowy HUD „Sanktuarium Kutych Relikwii” (Kule HP/MP + Ołtarz Akcji), Karty Mocy Przedmiotów z tłami PNG i chipami, Astrolabium Map, Dębowa Tablica Listów Gończych i 100% map uruchamianych wyłącznie przez Portal Kryjówki.
- **Weryfikacja:** `node -c scripts/content_catalog.js`, `node -c scripts/horde_game.js` OK, `npm test` — **10/10 PASS (0 fail)** (`29/29` w `horde_game.test.cjs`, `21/21` w `content_catalog.test.cjs`). Pozostaje podgląd na żywo w przeglądarce i podmiana PNG z listy `NANO_BANANA_SWAP_LIST` po odnowieniu quoty Nano Banana 3.


### 2026-12-19 — `v0.5.6` (Tura 1 Generacji Nano Banana 3 — 21 Realnych Assetów + Szlif UI) — ROLA B + C + E
- **Wygenerowano 21 prawdziwych assetów Nano Banana 3 (ZERO placeholderów!):**
  - **100% Kutego UI „Sanktuarium Kutych Relikwii” (15/15 PNG):** `orb_frame_hp.png`, `orb_frame_mp.png`, `hud_hex_socket.png`, `hud_altar_frame.png`, `boss_bar_frame.png` (bonus Fala 2 — od razu wpięty w `HordeRenderer.drawBossBar()`!), `astrolabe_outer.png`, `astrolabe_inner.png`, `oak_bounty_board.png`, `parchment_contract.png`, 6× `power_bg_{frost,fire,lightning,blood,poison,shadow}.png`.
  - **6 wieloklatkowych arkuszy animowanych PNG:** `torch_flame_sheet.png` (6×1), `portal_vortex_sheet.png` (8×1), `barrel_idle_sheet.png` (6×1), `barrel_explosion_sheet.png` (8×1), `acid_fissure_sheet.png` (6×1), `fire_wave_sheet.png` (6×1) + wyczyszczenie 1px artefaktów w `hero_run_6f.png`.
- **Wdrożono wszystkie 5 poprawek layoutu z audytu `/browser` (`horde.css`, `scripts/horde_game.js`):**
  - Usunięto ciężki prostokątny box z `.hud-bottom`, odkryto prawdziwe kute grafiki `hud_altar_frame.png` / `hud_hex_socket.png` (`.hud-spell`) / `oak_bounty_board.png` / `parchment_contract.png`, przeniesiono `#hideout-dock` do jednego smukłego paska pod `.hud-top` w Kryjówce, sformatowano 2-wierszowy napis Kuli HP, przeniesiono podpis `Boss / ~2–3 min` pod soczewkę Astrolabium, wyrównano trofea Bossów do kolumn (zero nachodzenia na sztandary) i poprawiono opis startowego Miecza (`Bariera 12% HP`).
- **Stan limitu Nano Banana 3:** limit wyczerpany (`429 RESOURCE_EXHAUSTED`, reset ~`14:11 CET`). Zero placeholderów — pozostałe **5 VFX z Fali 1 + 25 struktur/ataków z Fali 2** zapisane czysto na liście w `ROADMAP.md`.
- **Weryfikacja:** `node -c` OK, `npm test` — **10/10 PASS (0 fail)**.
- **Weryfikacja na żywo w `/browser` (Chrome DevTools, `1280×720`, 3 rundy zrzutów, `0` błędów JS, `168/168` załadowanych grafik):**
  - Wyłapano i naprawiono **6 konkretnych błędów UI/layoutu**:
    1. `#hideout-dock` przeniesiony poza `<footer class="hud-bottom">` w `index.html`, żeby `transform: translateX(-50%)` nie blokował `position: fixed` (koniec z nachodzeniem na ołtarz HUD!).
    2. Zablokowano wymiar `.vendor-top img` na `52×52px` w `horde.css` (naprawa `1254×1254` ikony klejnotu u Kupca Zdzisława).
    3. Obniżono plakietkę Manekina Treningowego (`badgeY = sy - size + 6`), żeby nie nachodziła na `"KUPIEC [V]"`.
    4. Usunięto ciemny prostokąt z tła pergaminowych zwojów `.contract-card.parchment-scroll` i zmniejszono odstępy w Astrolabium (wszystkie modale mieszczą się bez przycinania).
    5. Poprawiono kontrast tytułów na pergaminie Dębowej Tablicy (`.contract-top strong` w kolorze ciemnego średniowiecznego atramentu `#3a1506` + odsunięcie stopki od pieczęci lakowej).
    6. Naprawiono renderowanie surowego kodu `(t) => ...` w opisie klejnotu u Kupca Zdzisława (`refreshVendorStock()` + `renderVendorModal()` w `scripts/horde_game.js`).
  - **Hotfix po testach użytkownika (zweryfikowane na żywo w `/browser` — 0 błędów JS, 0 błędów CORS):**
    - Naprawiono **krytyczne zawieszanie gry przy pojawieniu się Bossa** (`this.getImage` → `this.getImg` + sprawdzenie `complete && naturalWidth > 0` w `drawBossBar()`, plus bezpieczny `try/catch` w `startLoop()` oraz obniżenie paska Bossa na `frameY = 96` poniżej `.hud-top`).
    - Wyciszono 25 błędów CORS audio na `file://` (`isFileProtocol()` w `loadSampleBuffer()` w `scripts/audio_engine.js`).
    - Naprawiono eksplozję ikony klejnotu `1254×1254` w `Skrytka Kryjówki -> Klejnoty` (`.stash-gem-list` + `.stash-gem-pill` `36×36px` + odznaki tierów `T1/T2/T3`).
    - Naprawiono **Stojak z Broniami Zakonu** (5 prawdziwych osobnych ikon broni w 1 równym 5-kolumnowym rzędzie + poprawka przycisku `[data-hd-modal="weapons"]` w docku Kryjówki).
    - Wyśrodkowano i usymetryczniono dolny ołtarz HUD (`.hud-altar-core`, 3 równe przyciski akcji, 4 wyśrodkowane heksy `72×50px`, 1-liniowa legenda klawiszy `.hud-hint` czysto poniżej ramki).
    - Dopieszczono **Dębową Tablicę Kontraktów** (karmazynowo-złoty przycisk `"Odbierz Nagrodę!"`, brak łamania `"W toku..."`, zero kolizji z pieczęcią lakową), zablokowano ucinanie bannerów na lewej krawędzi (`drawFloatingTexts`) oraz ograniczono oślepiające nakładanie addytywnych wybuchów `frost_nova` (limit 3 równoczesnych efektów na typ w `spawnVfxSprite()`).
    - **Przebudowa afiksu mapy `solar_pylons` + płynność Bossa (`60 FPS`):** usunięto płaskie `ctx.arc` + proste kreski HTML Canvas i zastąpiono je rzeźbionym obeliskiem (`storm_obelisk.png`) z płonącą koroną, obracającym się pierścieniem ognia i 2 strumieniami wieloklatkowych animowanych płomieni (`torch_flame_sheet` + `fire_wave_sheet` + `barrel_explosion_sheet`). Dodatkowo dodano pre-dekodowanie tekstur Bossa w `preload()`, łączenie kupek złota powyżej 14 dropów w `spawnGoldDrop()` i limit mobów Wyłomu 2.0 (`96 → 38`). Zweryfikowane na żywo w `/browser` (`avgFrameMs: 20ms`, `minFrameMs: 16.6ms`, `0` błędów).
  - **v0.5.5 — Zaawansowany Kalkulator Obrażeń, Klejnotów i Kombosów przed Mapą (Rola A + B):**
    - **Pliki:** `scripts/horde_game.js`, `horde.css`, `index.html`, `tests/horde_game.test.cjs`.
    - **Silnik (`HordeEngine`):** dodano dokładne, oparte na realnych wzorach walki metody `computeSpellChainReport()`, `computeGemDamagePreview()` oraz `computeBuildDpsReport()` (broń + pasywki klas, wszystkie 4 łańcuchy zaklęć ze wszystkimi wsparciami i realnym odnowieniem z rytmu, wszystkie 8 Mocy Przedmiotów + Unikaty + Cechy, wszystkie 6 Statusów/DoT, skaner 6 Reakcji Żywiołów + 5 synergii buildowych + podpowiedzi „O krok od Komba”, bilans Many, EHP i gotowość na Bossa wybranej mapy z szacowanym czasem walki). Rozbudowano też `recordDamage()` o osobne śledzenie pojedynczych Mocy Przedmiotów i Reakcji Żywiołów oraz liczbę trafień / maks. cios.
    - **UI & Animacje:** nowy pełny modal `Analiza DPS` (`renderDpsReportModal`, 4 zakładki: *Przegląd Buildu*, *Zaklęcia i Klejnoty*, *Broń i Moce*, *Kombosy i Reakcje* + animowane paski i KPI), pasek live DPS na każdym łańcuchu i każdym klejnocie w skrytce (`renderSpellsModal`), kalkulator obrażeń i symulacja `+DPS` w tooltipie każdego klejnotu (`buildGemTooltipHtml`), karta gotowości na Bossa w Urządzeniu Map (`renderMapsModal`), szybki pasek DPS w Ekwipunku (`renderGearModal`) i przycisk `Analiza DPS` w doku Kryjówki (`index.html`).
    - **Testy:** `node -c scripts/horde_game.js && npm test` → **10/10 PASS** (30/30 subtestów w `tests/horde_game.test.cjs`), zero `NaN`/`undefined` w weryfikacji wieloskładnikowego buildu.
  - **v0.5.5 — Naprawa paska HP Bossa (`drawBossBar`) + wpis TODO na epickie animacje wybuchów (Rola B):**
    - **Naprawa paska HP Bossa (`scripts/horde_game.js`):** grafika `img/ui/v3/boss_bar_frame.png` miała nieprzezroczysty czarny środek i była rysowana *na wierzchu* czerwonego paska HP, przez co zakrywała całe życie Bossa i żółty ślad obrażeń. Odwrócono kolejność warstw (najpierw kuta ramka z czaszkami w natywnych proporcjach 8:1, potem w jej dokładnym wyżłobieniu `11.6%..88.4% × 37.8%..61.3%` karmazynowy pasek HP z połyskiem, jasną krawędzią cięcia, żółtym śladem obrażeń, znacznikiem Fazy 2 na 50% oraz obrysowanym tekstem `HP / MaxHP (%)`).
    - **TODO / Planowane (po resecie Nano Banana 3 / kolejna iteracja VFX):** dodać **epickie, wieloklatkowe animacje wybuchów** (eksplozje beczek, *Wybuch Zwłok 30% HP*, *Wybuch Lodu*, *Krwawa Eksplozja*, *Rozbłysk Piekieł*, *Kwasowy Wybuch*, *Deszcz Meteorów* i śmierć Bossa z falą uderzeniową, odłamkami i ogniem w 8 klatkach PNG).
  - **v0.5.5 — ZAMKNIĘCIE PATCHA: 100% VFX Nano Banana 3 + Epickie Wybuchy + Finalny Audyt `/browser` (Rola A + B + C + E):**
    - **Wygenerowano i wgrano ostatnie 5 wieloklatkowych arkuszy VFX z Nano Banana 3 (`img/vfx/v3/`):** `meteor_drop_sheet.png` (8 klatek: spadający meteor → ognista kula → krater lawowy), `frost_nova_sheet.png` (6 klatek: wybuch kryształów lodu 360°), `corpse_boom_sheet.png` (6 klatek: krwawa eksplozja z kośćmi i fioletem), `lightning_burst_sheet.png` (6 klatek: rozbłysk burzy błyskawic) oraz `telegraph_sigil_sheet.png` (6 klatek: runiczny telegraf zagrożenia na podłodze). **100% `V055_ASSETS.vfx` (10/10), `props` (5/5) i `ui` (15/15) ma teraz `needsNanoBanana: false` ✅!**
    - **Usunięto ostatnie tępe krawędzie HTML Canvas (`scripts/horde_game.js`):** zastąpiono przerywane elipsy i proste prostokątne belki spadających meteorów (`drawSkyMeteorWarnings`, `drawSkyMeteorComets`) oraz płaskie elipsy `hammer_slam` wieloklatkowymi sprite'ami PNG (`telegraph_sigil`, `meteor_drop`, `torch_flame`, `fire_wave`, `lightning_burst`), a śmierć Bossa (`handleBossDefeated`) odpala 3-warstwową epicką eksplozję!
    - **Szlif UI z live QA `/browser` (`horde.css`, `scripts/horde_game.js`):** usunięto biały natywny pasek przewijania wewnątrz `dps_report`, ujednolicono 1-liniowy pasek fali w górnym HUD (`#hud-wave-label`), usunięto dublowanie licznika CD na dolnych gniazdach zaklęć, poprawiono odmianę `"6 przeskoków"` i skompresowano panel trudności w Astrolabium Map pod `1280×720`.
    - **Testy:** `node -c scripts/horde_game.js && npm test` → **10/10 PASS** (30/30 subtestów), 0 błędów w konsoli.
  - **v0.5.5 — Finalny Audyt Macierzy 1 050 Kombinacji (5 Broni × 10 Zaklęć × 21 Wsparć × 8 Mocy) + Kompletne Animacje Eksplozji (Rola A + B + E):**
    - **Zero martwych kombinacji klejnotów (`scripts/horde_game.js` — `tryCastSpellSlot`, `updateSkyMeteors`, `_computeSpellMath`):** wykryto i naprawiono **wszystkie 20 martwych/ignorowanych kombinacji** (16 synergii formy podania + 4 rezonanse żywiołów):
      - `spark + del_chain` teraz **sumuje** przeskoki (`2 + skillT*2 + chainAdd + multiAdd`) zamiast nadpisywać;
      - `orbit_blades + del_orbit` teraz **sumuje** ostrza (do 12) i wydłuża czas trwania (`+1.0s`);
      - `del_pierce` wzmacnia obrażenia (`×(1.12 + T*0.14)`), szerokość promienia `light_beam`, prędkość/rozmiar kos `blood_magic` i odrzut `arcane_nova`;
      - `del_nova` na `orbit_blades`, `light_beam` i `blood_magic` odpala dodatkową 360° Nowę (w tym *Krwawą Nowę* z arkuszem `corpse_boom_sheet.png` i *Słoneczną Nowę* z `lightning_burst_sheet.png`), a na `arcane_nova` / `splash` kumuluje promień i `+15%` DMG;
      - `del_chain` na `orbit_blades`, `light_beam`, `blood_magic`, `arcane_nova` oraz przy uderzeniu każdego meteoru z `meteor_rain` wyzwala widoczne przeskakujące łuki `lightningBolts` (`_castBonusChainBolts()`);
      - `arcane_nova + del_multi` wystrzeliwuje pierścień `2–8` promienistych pocisków 360° wokół fali;
      - `eff_burn_spread` na zaklęciach Ognia (`fireball`, `meteor_rain`) i `eff_shock` na zaklęciach Błyskawic (`spark`, `light_beam`) dają **Rezonans Żywiołu** (`+12%..+25%` DMG + bonus szerzenia AoE), dokładnie odzwierciedlony na żywo w kalkulatorze DPS!
    - **11. wieloklatkowy arkusz VFX + 100% mapowania wybuchów (`img/vfx/v3/arcane_nova_sheet.png`, `scripts/content_catalog.js`, `scripts/horde_game.js`):** dodano 6-klatkowy ametystowy arkusz `arcane_nova_sheet.png` (`1536×256`), podpięto go do `V055_ASSETS.vfx.arcane_nova` oraz zmapowano wszystkie pozostałe kolory wybuchów (`#a78bfa`, `#c084fc`, `#fef08a`, `#fcd34d`, `#f59e0b`, `#ef4444`) i detonację `volatile_bomber` (`barrel_explosion_sheet.png`) na wieloklatkowe sprite'y PNG (zero płaskich elips Canvas).
    - **Stały test regresyjny 1 050 kombinacji (`tests/horde_game.test.cjs`):** test nr 31 weryfikuje automatycznie wszystkie `5 broni × 10 zaklęć × 21 wsparć = 1 050` kombinacji + 8 Mocy Przedmiotów + 54 żywe rzuty VFX w walce + 11 arkuszy VFX na dysku. Wynik `node -c scripts/horde_game.js && node -c scripts/content_catalog.js && npm test` → **10/10 PASS (31/31 subtestów), 0 błędów, 0 martwych kombosów**.
  - **v0.5.5 — Rozwijane Źródła Obrażeń po Walce + Dłuższe, Soczyste Eksplozje z Basowym BOOM (Rola A + B + D):**
    - **Rozwijany akordeon w Podsumowaniu po Walce (`scripts/horde_game.js`, `horde.css`):** każdy wiersz w `SZCZEGÓŁOWE PODSUMOWANIE OBRAŻEŃ` (`_renderDamageLogHtml`) jest teraz klikalnym akordeonem (`<details class="dmglog-acc">`) pokazującym dokładne pochodzenie obrażeń (`_resolveSourceOrigin` + podźródła `children` w `recordDamage` / `getDamageBreakdown`): konkretny **Klejnot Wsparcia i Łańcuch**, konkretną **nazwę i slot przedmiotu** dla Mocy/Cech/Unikatów, rozbicie grupy `Wybuchy i Cechy Sprzętu` (np. *Wybuch Lodu*, *Krwawa Eksplozja*, *Wybuch Śmierci*, *Rozkwit Jadu*, *Beczka Prochu*, *Deszcz Meteorów*, *Obelisk Burzy*, *Kościany Kolec*, *Wstrząs Młota*), rozbicie Trucizny (DoT vs Kałuże) oraz formułę Reakcji Żywiołów. Pierwsza złożona grupa rozwija się automatycznie.
    - **Dłuższe, wyraźniejsze eksplozje + basowe BOOM (`scripts/horde_game.js`, `scripts/audio_engine.js`):** wydłużono czas trwania wszystkich wieloklatkowych wybuchów (`0.78s–0.98s`, limit nakładania `3 → 5`, dynamiczny pop rozbłysku w `drawParticle`) oraz wzmocniono profil `death_boom` w `AudioEngine` (głębszy sub-bas `132Hz → 26Hz`, dłuższy pogłos i trzask eksplozji, podpięty również pod `ice_boom`, `power_frost_nova`, `power_fire_wave`, `power_blood_nova`, `venom_bloom` i Nowy 360°).
    - **Testy:** `node -c scripts/horde_game.js && node -c scripts/audio_engine.js && npm test` → **10/10 PASS (31/31 subtestów)**.

### 2026-12-21 — `v0.6.0` („Progresja ARPG Poz. 1–50, Skalowanie mLvl, -90% Łupu & Przedmioty z Poświatą, 10-Przedmiotowy Kupiec [R] & Tablica Kontraktów”) — ROLA A + B + C + D
- **ROLA A (`HordeEngine` w `scripts/horde_game.js`, `tests/horde_game.test.cjs`):**
  - **Progresja Poz. 1–50 & Skalowanie `mLvl`:** podniesiono limit poziomu do `MAX_PLAYER_LEVEL = 50`, usunięto pauzujące OP karty na awans (płynny bezblokadowy Level-Up w walce + gromadzenie `skillPoints` pod Drzewko Talentów PoE + pełne uleczenie + złoty VFX/SFX), przeniesiono odblokowanie 4 Łańcuchów PoE na `SPELL_UNLOCK_LEVELS = [1, 5, 10, 25]`, wprowadzono `getMapMonsterLevel(tier, difficulty)` (`mLvl` 1–55) ze skalowaniem HP/DMG/XP/Złota (Normal T1 uczciwy dla bohatera Poz. 1 z 0 klejnotami; Trudny i Koszmar wyraźnie trudniejsze).
  - **Drastyczne `-90%` cięcie spamu łupu & Przedmioty z Poświatą (`isEmpowered`):** ograniczono wyrzut sprzętu do ~3–5 wartościowych przedmiotów na mapę (Wyłom: 1 gwarantowany `>= Rzadki`, Boss: 1–2 wyselekcjonowane przedmioty), dodano `itemLevel` (`iLvl`), egzekwowany `reqLevel` w `equipFromBackpack` / `equipItemById` oraz rzadkie **Przedmioty z Poświatą** (`isEmpowered`, ~9.5% na Rzadkich+, `forceEmpowered` gwarantuje `>= Rzadki` + `forgeTier`/`maxForgeTier`) — zwykłe Rzadkie/Epickie przedmioty to teraz czyste bazy statystyk, a budujące buildy Moce/Cechy trafiają wyłącznie na Przedmioty z Poświatą i Unikaty.
  - **Znormalizowana Ekonomia Złota & 10-Przedmiotowy Kupiec Zdzisław:** złoto skalowane przez `mLvl` (~500g baza na T1 Normal = ~4–5 losowań Hazardu za mapę), rozszerzono ofertę Kupca do **10 przedmiotów + 2 Klejnotów**, dodano rosnący koszt przerzutu sesyjnego (`getVendorRefreshCost()`, `vendorSessionRerolls`, resetowany darmowo po ukończeniu mapy) oraz obsługę zapisu/odczytu `skillPoints` i `vendorSessionRerolls`.
- **ROLA C (`scripts/content_catalog.js`):** rozbudowano `BOUNTY_CONTRACTS` o graficzne herby `artIcon`, odznaki `badge`, kolorowe opisy ze słowami kluczowymi `richDesc` (`.bkw-*`), ustrukturyzowane nagrody (Złoto / Klejnot / `✦ Nasycony Relikt`) oraz stałe `ECONOMY_V06`.
- **ROLA D (`scripts/audio_engine.js`):** dodano autorski, krystaliczno-niebiański profil `empowered_drop` w 100% oparty na Web Audio API (zero legacy paczek).
- **ROLA B (`HordeRenderer`, `HordeApp` w `scripts/horde_game.js`, `horde.css`):**
  - Pulsująca turkusowo-złota poświata Przedmiotów z Poświatą na Canvasie (`drawLoot`, zero `ctx.shadowBlur`/`ctx.filter`) i w UI (`.is-empowered`), baner `✦ PRZEDMIOT Z POŚWIATĄ` + `iLvl`/`Wym. Poz.` w dymkach i kafelkach plecaka, chip `🌳 +N pkt` w Ekwipunku, `mLvl` w Astrolabium Map i górnym HUD (`Mapa X (mLvl Y)`, `Poz. X/50`).
  - Nowa 10-przedmiotowa siatka Kupca 2×5 (`vendor-grid-10`) + rząd 2 Klejnotów + skrót klawiszowy **`[R]`** do błyskawicznego odświeżania towaru i podgląd dymka PoE na każdej ofercie (`attachTooltipEvents`).
  - Odświeżona Dębowa Tablica Kontraktów z czytelnym ciemnym atramentem na pergaminie, kolorowymi pigułkami słów kluczowych `.bkw-*`, pigułkami nagród i pełnymi drewnianymi tarczami 5 Trofeów Bossów z `img/props/v3/boss_trophies_sheet.png` (dokładne mapowanie `SkeletonKing` → `UfoLichwaly`).
- **Weryfikacja:** `node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js` OK, `npm test` — **10/10 PASS (0 fail, 35/35 subtestów w `tests/horde_game.test.cjs`)**, zero brakujących referencji metod w `HordeEngine`/`HordeRenderer`/`HordeApp`. *Uwaga: weryfikacja na żywo przez Chrome DevTools MCP czeka na włączenie zdalnego debugowania Chrome (`chrome://inspect/#remote-debugging`) na hoście.*
- **Hotfix Audytu Statusów Broni (`v0.6.0`):** usunięto wszystkie ukryte, darmowe statusy na bazowych atakach broni startowych (`performBasicAttack`, `computeBuildDpsReport`, `WEAPON_CLASSES.*.baseEffects`) — **Łuk** nie nakłada już sam Mrozu ani Krwawienia (koniec z fałszywym *Kruszeniem Mrozu* / *Mroźnymi Okowami* na starcie!), **Kostur** nie nakłada darmowego Porażenia, **Sztylety** i **Miecz** nie nakładają darmowego Krwawienia, **Salwa +2 Pociski** nie dokłada ukrytego Mrozu, a **Młot** nakłada Rozbicie Pancerza i Ogłuszenie wyłącznie przy co 3. ciosie / Pędzie Kolosa (zgodnie z opisem pasywki). Każdy status żywiołu wymaga teraz jawnego źródła (Klejnotu, Mocy Przedmiotu z Poświatą, Cechy, Unikatu lub Karty Przełomowej) — potwierdzone nowym testem regresyjnym nr 35.

### 2026-12-21 — `v0.6.1` („Ewolucja Klejnotów T1–T5, Surowy Kupiec Zdzisław, -80% Dropu Klejnotów & Rebalans Ekonomii/Walki”) — ROLA A + B + C
- **ROLA A (`HordeEngine` w `scripts/horde_game.js`, `tests/horde_game.test.cjs`):**
  - **Ewolucja Klejnotów Zaklęć `T1 → T5` (`MAX_GEM_TIER = 5`, `SKILL_TIER_PERKS`):** podniesiono limit fuzji klejnotów z `T3` do **`T5`** (fuzja działa także bezpośrednio na osadzonych klejnotach, zużywając wolny duplikat ze skrytki). Wszystkie **10 Klejnotów Zaklęć** otrzymało po 4 unikalne, eskalujące ulepszenia na `T2`, `T3`, `T4` i `T5` działające na żywo w walce (`tryCastSpellSlot`, `updateSkyMeteors`, `spawnHeroProjectile`, `updateProjectiles`, `updatePoisonClouds`, `updateAftershocks`) oraz dokładnie policzone w kalkulatorze DPS (`_computeSpellMath`, `computeBuildDpsReport`): m.in. potrójna Kula Ognia z odłamkami i Falą Ognia, Burza 3 Błyskawic, Podwójna Fala Lodu + 8 Sopli, Krwawa Fala Ostrzy + 20% egzekucja, Gigantyczny Meteor Apokalipsy + kratery ognia, Krwawe Kosy + kradzież życia, Echo Tajemne + 8 kul magii, Kwasowy Wybuch Jadu, Promień Słoneczny + eksplozja światła oraz Święta Aegis 220px na Tarczy Odnowy.
  - **Surowy Kupiec Zdzisław (`getVendorReferenceLevel`, `refreshVendorStock`, `gambleVendorSlot`, `grantXp`):** wszystkie 10 przedmiotów i Tajemnicza Paczka (Hazard) mają **zawsze dokładnie poziom gracza** (`itemLevel === level`, `reqLevel === level`) z automatyczną synchronizacją po awansie; wprowadzono **ZERO Legend** u Kupca (`noLegendary: true`), **5× rzadsze Epiki i Przedmioty z Poświatą** (`epicChanceMul: 0.20`, `empoweredChanceMul: 0.20`) oraz ofertę rzadkiego, wysoko wycenionego **Klejnotu Zaklęcia** obok Klejnotu Wsparcia (z pełnym podglądem dymka i drabinki T2–T5).
  - **Ekonomia Złota & `-80%+` Dropu Klejnotów:** znormalizowano przychód Złota na wszystkich poziomach trudności (Koszmar `~1.30×` vs Normal zamiast dawnej lawiny złota), ścięto bieżące dropy Klejnotów Zaklęć i Wsparcia o **>80%** (z zachowaniem sprawnego pierwszego odkrycia na starcie Poz. 1) i usunięto gwarantowany gem z 1. Wyłomu.
  - **Rebalans Walki (`v0.6.1`):** dodano miękki próg malejących zysków powyżej `2.0×` przy kumulowaniu Klejnotów Wsparcia, podłogę `0.45s` CD zaklęć, skalibrowano triggery skracające CD (`trig_atk_cdr`, `trig_crit_reset`, `trig_kill_cdr`, `trig_hit_proc`, `trig_overcharge`), wydłużono CD i stonowano mnożniki 6 Reakcji Żywiołów (w tym brak nieskończonego łańcucha zamrażania w `frost_shatter`), nałożono twarde limity na eksplozje po śmierci (`eff_ice_boom`, `eff_blood_boom`, `corpse_explosion_30`) i zsynchronizowano polskie opisy `RUNES` oraz `ITEM_POWERS`.
- **ROLA B (`HordeApp`, `HordeRenderer`, `horde.css`, `index.html`):**
  - Drabinka ewolucji **T2 → T5** (`.tt-tier-ladder`, odblokowane/następny/zablokowane progi) w pływających dymkach Klejnotów (`buildGemTooltipHtml`), odznaki `T4`/`T5` (`.tier-chip.t4/.t5`), przyciski szybkiej fuzji `⚡ T{n+1}` bezpośrednio przy osadzonych klejnotach (`renderSpellsModal`), odznaka poziomu towaru i rozróżnienie `✦ Klejnot Zaklęcia` vs `◆ Klejnot Wsparcia` z podglądem dymka u Kupca (`renderVendorModal`), wizualizacja kraterów ognia i Gigantycznego Meteoru Apokalipsy na Canvasie oraz zaktualizowana etykieta `#hud-version` na `v0.6.1`.
- **Weryfikacja (`tests/horde_game.test.cjs`):** dodano 3 nowe testy regresyjne (#36 Ewolucja i Fuzja T1–T5 + żywe efekty w walce, #37 Audyt Kupca na 1 000 towarów + 80 Hazardów + auto-sync po awansie, #38 Audyt Ekonomii Złota, `-80%` dropu gemów i Reakcji); `node -c scripts/content_catalog.js && node -c scripts/horde_game.js && node -c scripts/audio_engine.js` OK, `npm test` — **10/10 PASS (38/38 subtestów w `horde_game.test.cjs`)**, `0` `ctx.shadowBlur`/`ctx.filter`, `44/44` ID Kontraktu DOM zachowane.

### 2026-12-22 — `v0.7.0` („Wielki Rebalans, Taktyczne Areny 3×, 25 Ról Mobów i Atlas 11+”) — Zespół M1–M4 (ROLA A + B + C + D + E)
- **M1 (Faza 1 — Balans Walki, Ekonomia, Zdzisław, Atlas 11+ & Bugfixy #1–#4, #7, `#hideout-dock`):**
  - **Nerf wybuchów & Reakcje (`scripts/horde_game.js`):** zredukowano bazowe wybuchy po śmierci (`eff_ice_boom`, `eff_blood_boom`, `corpse_explosion_30`, `death_detonation`) o `-69%` do `-90%`, wprowadzono wspólną blokadę łańcuchów `isDeathExplosion`, brak kryta, `maxSupTier` bez sumowania między gniazdami, wzmocniono 6 Reakcji Żywiołów o `+25%` i dodano **Reakcyjną Detonację** (`+60%` / `+55%` w oknie `<= 2.5s`; `corpse_explosion_30` `5.5% → 9.0%` przy `≥2` statusach), naprawiono `recordDamage` (`effectiveDmg = Math.min(dmg, prevHp + prevEs)`, Bug #7).
  - **Rework `del_orbit` & `orbit_blades`:** własność per-slot, `Refresh-on-Recast` + **Impuls Odnowienia** (`0.35× rawDmg`), globalny limit `12` (w tym `orbiting_blades_proc`), wspólny ICD per-slot (`0.25s` / `0.22s`), mnożniki `0.28×` / `0.40×` oraz pełna synchronizacja `_computeSpellMath` (również pod wysoki CDR).
  - **Ekonomia Klejnotów, Kupiec Zdzisław & Hazard:** krzywa `getGemDropMLvlMul(mLvl)` (`0.34×` na `mLvl 1` → `1.00×` na `mLvl 50` → `1.35×` na `mLvl 100`) podpięta pod moby, Wyłomy, Eventy i Bossów; uszczelniono Kupca (`1` slot klejnotu `< Poz. 25`) i Kontrakty; wykalibrowano ceny klejnotów u Zdzisława (`~2.50–2.80× baseMapGold` Support, `~3.25–3.50× baseMapGold` Skill); nowy Hazard (`0.60%` Legenda + cichy soft-pity od 160. rolla `+0.25%/roll`, `4.20%` Epik, `0%` Legend w głównym sklepie) z kafelkami i banerem `.gamble-result` (tooltip PoE + `Załóż`/`Sprzedaj` + `epic_chime`).
  - **Atlas 11+ & Spłaszczone Krzywe + Bugfixy UI (`horde.css`, `index.html`, `HordeApp`):** zdjęto `Math.min(10, maxT)` i 7 limitów `55`, dodano Kręgi Atlasu (`I–IV` + stepper `V+`) i **Pieczęć Atlasu** (T5/T10/T15/T20/T25: `+5%` klejnot, `+4%` Poświata, maks. 5), spłaszczono `RARITIES.mult` (`1.00/1.18/1.38/1.65`), `iLvl` (`reqLevel` cap `50`, `iLvl` bez limitu), `mLvl` (`96`/`2700` na `mLvl 1`) oraz XP (`5200 + lvl*950 + lvl^1.92*46`, `diff.xpMul: 1.0/1.25/1.50`); naprawiono Bug #1 (`.btn-gamble`), Bug #2 (`.is-locked`/`.map-mod-top`), Bug #3 (Skrytka `itemLevel` + `.stash-item-meta` + tooltip), Bug #4 (`computeBuildDpsReport` HP/Armor Bossa + `syn_corpse_chain`), `#hideout-dock` na `1280×720`, odznaki `iLvl` w 4 widokach (`.ilvl-t1..t4`), 14 kolorowych kart afiksów z `.mkw-*` oraz `#hud-active-affixes`.
- **M2 (Faza 2 — Powiększona Arena `3420×1860`, Przeszkody, Minimapa `[TAB]` & Afiksy VFX):**
  - Powiększono arenę do `3420×1860` (`ARENA_BOX: { minX: 90, maxX: 3330, minY: 380, maxY: 1760 }`, `CAMERA_ZOOM = 0.76`), wdrożono 3-warstwowy renderer (ściana bez rozciągania, `512×512` `CanvasPattern` podłogi, frustum culling `inView`), 4–5 szablonów twardych przeszkód na biom (`OBSTACLE_TEMPLATES`, prześwit `>= 260px`, circle-sliding/tangent steering, raycast blokujący wrogie pociski i Pylony Słoneczne `1150px` bez niszczenia filarów), konfigurowalny `aliveCap` (`32–36`), spawn `85%` Runiczne Szczeliny / `15%` krawędź kamery, kutą Minimapę `196×112` + tryb taktyczny `[TAB]` + 360° strzałki krawędziowe (z clampem `y >= 184` pod minimapą i znacznikami `KLEJNOT`/`POŚWIATA`) oraz `2–2.5×` animowane PNG afiksów i sprite `drawTotems` (Bug #6, zero geometrii).
- **M3 (Faza 3 — 25 Taktycznych Ról Mobów na 5 Biomach & Audio M3):**
  - Przełączono wszystkie 5 biomów na 25 ról taktycznych (`scripts/content_catalog.js` `EXPANSION_ENEMIES` + `getBiomeTacticalRoster`): **Turlacze** z rykoszetem i **Pinball Stunem** (`1.8s` + `+50%` DMG), **Architekci Klatek** z 4-warstwową Klatką Jarvana bez soft-locka (max `1` klatka, `0.95s` telegraf, odsunięcie `>= 200px`, otwarta brama `75°`, zniszczalne segmenty w `3` ciosy / `[SPACJA]` / beczka / `4.5s` auto-wygaśnięcie), **Dowódcy** `1.65×` (max `6` powiązanych sojuszników, sztandar/aura, **Złamanie Morale** `1.4s` ogłuszenia + `+50%` XP/złota), naprawa **Bug #5** (prawdziwy zamiatający laser `orbital_drone` w `enemyLasers` zamiast `arrow01.png`, blokowany przez filary) oraz dopracowane zachowania `tomb_wraith`, `magma_salamander`, `blood_cultist`, `dread_lancer` i `plasma_tick`; w `scripts/audio_engine.js` podpięto `pinball_stun`, `cage_warn`, `cage_shatter`, `morale_break`, `epic_chime` (`0` plików `.ogg`/`.mp3`).
- **M4 (Faza 4 — Audyt Końcowy, Testy Regresyjne, Symulacja Balansu & Dokumentacja):**
  - Wykryto podczas symulacji i naprawiono błąd `NaN` DPS w `damageEnemy()` przy celowaniu przez `spark` w segment Klatki Jarvana (`isCageSegment: true` deleguje teraz bezpośrednio do `damageCageSegment` + strażnik `Number.isFinite` na `rawDmg` i `enemy.armor`).
  - Zaktualizowano `tests/balance_sim.cjs` pod arenę `3420×1860`, przeszkody, ucieczkę przez bramę Klatki Jarvana, lasery, realne ID gemów `v0.7.0`, `3` uniwersalne gniazda wsparcia, fuzję `T5` oraz nowy blok `TEST 4` (`T5 / T10 / T15 / T20` Normal i Koszmar — `3/3 WIN` przy zachowaniu odpowiedniego poziomu i ekwipunku).
  - Rozszerzono `tests/horde_game.test.cjs` do **58/58 testów** (dodano Test #58: regresja `isCageSegment` bez `NaN`, runtime ICD `0.25s` dla `del_orbit`, `0.60%` / `4.20%` Hazard + dokładny próg soft-pity na 160. losowaniu, krzywa dropu gemów `mLvl 1` vs `mLvl 101`, uncapped `iLvl` na `T20` przy `reqLevel = 50` i spłaszczone `RARITIES.mult`).
  - **Weryfikacja końcowa:** `node -c` OK na wszystkich 5 skryptach JS, `npm test` — **10/10 PASS (`0` fail)** (`58/58` w `horde_game.test.cjs`, `24/24` w `content_catalog.test.cjs`, `14/14` w `audio_engine.test.cjs`), `0` wystąpień `ctx.shadowBlur` / `ctx.filter`, `0` odwołań `.ogg`/`.mp3` w `audio_engine.js`, `46/46` ID Kontraktu DOM zachowane, wszystkie fallbacki `V070_ASSETS` i `EXPANSION_ENEMIES` zweryfikowane na dysku.

### 2026-12-22 — `v0.7.1` („Hotfix Playtestowy: Koniec Infinite Gold, Odseparowane mLvl + Catch-Up XP, Flankujące AI & Balans Reakcji / Endgame”) — ROLA A + C
- **Pliki zmienione:** `scripts/horde_game.js`, `scripts/content_catalog.js`, `index.html`, `tests/horde_game.test.cjs`, `tests/content_catalog.test.cjs`, `ROADMAP.md`.
- **1. Usunięty glitch nieskończonego złota (Hazard → Sprzedaż):** zunifikowano nachylenie ceny sprzętu (`0.12` → `0.085`, zgodne z `getBaseMapGold`), wprowadzono globalną funkcję `getItemSellValue(it)` ze wskaźnikiem `SELL_PRICE_RATIO = 0.22` we wszystkich miejscach sprzedaży (plecak, masowa sprzedaż, podnoszenie pełnego plecaka, Drag-to-Sell, tooltipy, przycisk Hazardu `#gamble-sell-btn`) oraz podniesiono koszt Hazardu (`0.22×` → `0.26× baseMapGold`). Średni zwrot ze sprzedaży z Hazardu wynosi teraz `~54%` kosztu (zamiast `+230%` zysku).
- **2. Odseparowane `mLvl` od trudności + Catch-Up XP:** `getMapMonsterLevel(tier, _difficultyId)` zależy wyłącznie od poziomu mapy (`Mapa 1 = mLvl 1, Mapa 2 = 5, Mapa 3 = 10, Mapa 4 = 15, ...` — identyczny `mLvl` i `iLvl` dropów na Normal/Trudny/Koszmar). Podniesiono mnożniki trudności (`Trudny: 1.50× HP / 1.42× DMG / +35% XP`, `Koszmar: 2.35× HP / 2.05× DMG / +80% XP`) oraz dodano **Dynamiczny Catch-Up XP** w `handleEnemyDeath`: gdy `enemy.mLvl > level`, gracz dostaje do `+150%` bonusowego XP (`+14%` za każdy poziom różnicy), dzięki czemu poziom postaci dogania mapę.
- **3. Szybsze moby + Taktyczne Flankujące AI + Separacja Tłumu:** zwiększono prędkość mobów (`1.12×` → `1.36×` do `1.74×` na wysokim `mLvl`, prędkość pionowa `0.72` → `0.85`, Boss `58` → `96–119`), wdrożono przewidywanie trajektorii gracza (`isFastIntercept`) i łuki flankujące (`flankSign`/`flankAngle`, z zachowaniem pierwszeństwa omijania przeszkód `steerAroundObstacles`), ulepszono separację opartą o realny rozmiar sprite'ów (`62–114px` zamiast `44px`) oraz naprawiono przepełnienie `blood_ritual` (limit `96` → `42` z uwzględnieniem `spawnRifts`).
- **4. Koniec „stania w miejscu” na 7 reakcjach i `mLvl 60`:** dodano globalny per-enemy cooldown reakcji **`GLOBAL_REACTION_ICD = 1.8s`**, limit **maks. 1 reakcji na trafienie** oraz **zużywanie aktywnych statusów** przy odpaleniu reakcji (koniec jednoczesnego wybuchu 6–7 reakcji z jednego ciosu!). Zrebalansowano mnożniki/CD wszystkich 6 Reakcji (`content_catalog.js` + `horde_game.js` + kalkulator DPS) i `corpse_explosion_30` (`4.5% / 7% HP`, okno maks. 3 proców / `0.15s`), oraz przywrócono strome skalowanie HP/DMG mobów i Bossów na mid/endgame (`hpScale = (1 + d*0.075) * 1.038^d`, `dmgScale = (1 + d*0.048) * 1.022^d` — Boss `mLvl 60` ma teraz `>120k HP`).
- **Weryfikacja:** `node -c` na wszystkich skryptach OK, `npm test` — **10/10 PASS (`0` fail, `62/62` subtestów w `tests/horde_game.test.cjs`)**, `node tests/balance_sim.cjs` potwierdził: AFK ginie w `0:22`, wszystkie 5 broni startowych `3/3 WIN` na T1 Normal, T10 (`mLvl 45`, Poz. 24) zajmuje `1:33` z `27%` MinHP, a T20 Koszmar pozostaje wymagającym wyzwaniem endgame; `0` `ctx.shadowBlur`/`ctx.filter`.

### 2026-12-23 — `v0.8.0` („Kuźnia Ignisa, Przejrzysta Walka & Balans Hordy”) — ROLA A + B + C + D
- **Pliki zmienione:** `scripts/content_catalog.js`, `scripts/audio_engine.js`, `scripts/horde_game.js`, `index.html`, `horde.css`, `tests/horde_game.test.cjs`, `tests/content_catalog.test.cjs`, `tests/audio_engine.test.cjs`, `ROADMAP.md`.
- **1. Kuźnia Ignisa (`FEATURES.forging = true`) + 2 Nowe Waluty Rzemieślnicze:**
  - Dodano **🔥 Żar Ignisa** (`ignisEmbers`) oraz **💎 Esencję Runiczną** (`runeEssence`) z fizycznymi dropami na arenie, magnesem, zlewaniem stosów, zapisem/odczytem `localStorage`, podsumowaniem po mapie oraz pulsującymi licznikami `#hud-embers` / `#hud-essence` w górnym HUD (zachowano 100% Kontraktu DOM).
  - Zaimplementowano 12 progresywnych receptur odblokowywanych wraz z Mapami Atlasu (`Mapy 1 / 3 / 5 / 6 / 8 / 10 / 12 / 14`) z twardymi limitami anty-OP:
    - **Kowadło Ekwipunku:** Hartowanie Stali (`+7%` głównych statystyk / poziom, maks. `+3` zwykłe / `+5` Poświata & Unikat), Przekucie Afiksów (M3), Awans Rzadkości do Epickiego (M5, stop przed Legendarkami), Nasycenie Poświatą (M8), Przekucie Mocy Reliktu (M12, limit `2/2` — *Zahartowany na Stałe*), Piec Przetopowy (odzysk Żaru).
    - **Ołtarz Klejnotów:** Szlif Jakości (`+5% → +20%`, `+3%` DMG zaklęć / `+2.5%` mocy wsparć za krok, w pełni spięty z Kalkulatorem DPS), Transmutacja Klejnotu (M3), Rezonans Tieru `T1 → T4` (M6), Wykucie Ukierunkowanego Klejnotu `T1` (M10), Korona Run `T4 → T5` i Przebudzenie `+25%` (M14, limit 1 Przebudzony na łańcuch), Moździerz Runiczny (rozkruszenie).
  - Odblokowano stanowisko `ignis_forge` w Kryjówce (`[F]` / klik) wraz z pełnym, animowanym 2-zakładkowym modalem `renderIgnisForgeModal` oraz 6 autorskimi profilami Web Audio (`ember_drop`, `essence_drop`, `forge_temper`, `forge_reforge`, `forge_empower`, `forge_salvage` — `0` plików `.ogg`/`.mp3`).
- **2. Rebalans Broni i Fix Kostura AoE:**
  - **Sztylety:** `atkMul: 0.68 → 0.98`, `attackSpeedMul: 1.55 → 1.65`, zasięg `118/172px`, stałe **`+15% Szansy na Unik`** (`💨 UNIK!`) i **`+8% Prędkości Ruchu`**.
  - **Miecz:** lekki szlif (`atkMul: 1.12`, `attackSpeedMul: 1.08`, szersze cięcie pod rozrzedzoną hordę).
  - **Kostur:** naprawiono podwójne naliczanie obrażeń przy rykoszecie + AoE (`hitIds` deduplikacja także dla splasha — dokładnie 1 trafienie na cel na strzał).
- **3. Taktyczna Horda, Czytelne Pociski Wrogów, Skalujący się Wyłom & 2× Hazard:**
  - Zmniejszono tłok o ~35% (`baseAliveCap: 32 → 20`, fale `20/24/28/32`, separacja `82–138px`) w zamian za silniejsze, bardziej opłacalne moby (`+38% HP`, `+10% DMG`, `+43% XP`, `+40%` szans dropu i flaszek) + afiks `berserk_elites` (Czempioni `<50% HP` wpadają w karmazynowy szał i dropią `+2` bonusowego Żaru).
  - Powiększono i skontrastowano wszystkie wrogie pociski o `+65–75%` z ciemnym pierścieniem + pulsującym rdzeniem zagrożenia (bez `ctx.shadowBlur`) przy uczciwym `0.80×` hitboxie gracza oraz pogrubiono wiązki celowania snajperów.
  - Przebudowano nagrody Wyłomu (`computeBreachRewards`) na 4 rangi (**Brąz / Srebro / Złoto / Otchłań**) skalujące się z `kills`, Dłońmi Wyłomu, liczbą afiksów mapy, rzadkością i trudnością (`1–3` przedmioty + fontanna Żaru i Esencji); podwojono cenę Hazardu u Zdzisława (`0.52×`, min. `200g`).
- **Weryfikacja:** `node -c` OK na wszystkich skryptach, `npm test` — **10/10 PASS (`0` fail, `67/67` w `tests/horde_game.test.cjs`, `25/25` w `tests/content_catalog.test.cjs`, `15/15` w `tests/audio_engine.test.cjs`)**, `0` `ctx.shadowBlur`/`ctx.filter`, `52/52` ID Kontraktu DOM zachowane.

### 2026-12-24 — `v0.9.0` („Showcase Edition”) — Zespół AI (Partia 1–5 + Kuźnia Ignisa QoL)
- **Partia 1 (Rework Bossów & Animacji):** czyste archetypy wszystkich 5 Bossów (bez zachowań samobójczych ani cofania się przy kontakcie), rozpakowane wieloklatkowe arkusze PNG, `animLockTimer`, 5 Bossów × 3 unikalne ataki oraz Faza 2.
- **Kuźnia Ignisa QoL & Ekonomia:** podgląd zakresów ról przy Przekuciu, podbite uzyski, hurtowe przetapianie (Bulk Salvage) i ~50% redukcja nadmiarowych dropów walut/śmieci.
- **Partia 2 (Taktyka Hordy, Ruch & Game Feel):** 3-pierścieniowe otaczanie bohatera, 2-przebiegowa separacja ważona masą, poduszka bohatera (Hero Cushion), Pursuit Surge & Anti-Kite, taktyczna Parada, flaszki oraz scalanie powtarzalnych tekstów unoszących się.
- **Partia 3 (Dwuetapowe Czyszczenie Areny, Portal & Level-Up):** fizyczny Portal Wyjścia po walce, ręczne podsumowanie łupu, bezpieczne Anuluj/Potwierdź, epicki efekt Level-Up i 0× `ctx.shadowBlur`.
- **Partia 4 (6 Nowych Klejnotów Wsparcia & Macierz 10×8):** 6 przełomowych Klejnotów Wsparcia (`trig_echo`, `trig_blood_sacrifice`, `del_fork`, `del_vortex`, `eff_executioner`, `eff_cursed_ground`) oraz pełna macierz **10 aktywnych zaklęć × 8 kształtów dostawy** z pełną integracją kalkulatora DPS.
- **Partia 5 (Dynamiczna Poświata Broni & Żywiołowe Nasycenie Zaklęć + `v0.9.0`):**
  - Dodano `getHeroWeaponGlowProfile()` dla wszystkich 5 klas broni (`sword`, `bow`, `daggers`, `warhammer`, `staff`) rozróżniający Unikaty (`1.0`), Legendy (`0.92`), Poświatę (`0.85`), Hartowanie Kuźni `+3..+5` (`0.55 / 0.72 / 0.88`), Epiki (`0.28`) i brak blasku dla zwykłych broni Common (`null`).
  - Dodano `hero.spellEnchant` (`1.85s` po rzuceniu aktywnego zaklęcia: ogień, błyskawice, mróz, krew, tajemna moc, trucizna, światło) dynamicznie barwiący aurę broni, smugę cięcia/uderzenia broni białej oraz lekkie iskry `weapon_enchant_spark` (60 FPS, ZERO `ctx.shadowBlur` / `ctx.filter`).
  - Zaktualizowano `GAME_VERSION` (`scripts/horde_game.js`), `#hud-version` (`index.html`) oraz testy jednostkowe (`tests/horde_game.test.cjs`).

### 2026-12-25 — `v0.9.1` („Rebalans Unikatów PoE, 6 Unikatów Światowych & 10 Arkuszy NB3”) — ROLA A + C + Sprite Artists (`commit 61f1932`)
- **Rebalans Unikatów w stylu Path of Exile:** Unikaty mają teraz bazowo `~92%` surowych statystyk Legendarki, `upgrade: 0` i `power: null` (ich wartością jest build-defining **Moc Unikatu**!), z bezpieczną migracją zapisów w `load()`.
- **6 Nowych Unikatów Światowych (`WORLD_UNIQUES`):** `kastety_thc` (Sztylety: co 5s 1s mocarza `+100% AS / +100% Kryt`), `miecz_tadka_z_firmy`, `helm_korony_obszczymura`, `zbroja_twojego_taty_prime`, `buty_miska_z_nadarzyna`, `pierscien_wiecznego_korisa` + pełny audyt kombosów gemów (`light_beam + del_fork` ±90° promienie + eksplozja pryzmatyczna, 2×/3× Multi-Delivery).
- **Assety Nano Banana 3 (`35/47` V070 NB3 DONE):** wygenerowano i podpięto 10 brakujących arkuszy (5/5 Dowódców, 14/14 Herbów Modów Map, 4/4 Turlaczy, 4/5 Architektów Klatki; zostało 12 pozycji na Partię 7).

### 2026-12-26 — `v0.9.5` Partia 1 („Endgame `mLvl 1–150+`, Koniec One-Shotów, Ekonomia Walut & Anty-Cheese Parady”) — ROLA A + B (`commit 9f825ea`)
- **Koniec One-Shotów:** dwufazowa krzywa `scaleEnemy` (`1.0082^d` po `mLvl 50`), `Armor Rating` skalowany z `iLvl` + premia Witalności na `iLvl > 50` oraz zbalansowane `DIFFICULTIES.dmgMul`.
- **Pełne Skalowanie Ekonomii:** `getCurrencyMLvlScale(mLvl)` bez capa `T16`, `rollStochasticInt`, przetop skalowany z `iLvl`, od `mLvl >= 60` wyłącznie klejnoty `≥ [T2]` (od `mLvl >= 100` rosnąca szansa na `[T3]`), uncap Kupca/Hazardu/Zleceń do `highestClearedMLvl` ze stepperem `iLvl` oraz blokada nabijania Zleceń na Manekinie (`isDummy` / `hideout`).
- **UX i Walka:** 2-komorowe ładowanie Mikstur (`Ładunki: 1/2 | 2/2`), ikony statusów nad głową bohatera, Anty-Cheese Parady (`0.26s` okno, `0` bariery na pudle, Guard Break `55→40→25%`, DoT przebija tarczę, presja otoczenia). Weryfikacja: `npm test` **10/10 PASS**.

### 2026-12-27 — Refaktoryzacja Modułowa Vanilla JS (Paczki 1–3) + Źródła Prawdy `docs/` — ROLA A (`commits 4f916d0`, `bafa883`, `1db0f8b`)
- **Rozbicie 1:1 bez bundlerów (`window.Game`, pełne `file://` + CommonJS):** wydzielono z `scripts/horde_game.js` (`25 990 → 14 283` linii, `-11 707` linii!) 6 modułów w `scripts/modules/`: `horde_config.js`, `horde_data.js`, `horde_math.js`, `horde_items.js`, `horde_renderer.js` (`5 398` linii) oraz `horde_app.js` (`5 084` linii). Przetestowane w przeglądarce przez użytkownika (1:1) oraz `npm test` (**10/10 PASS**, `76/76` w `tests/horde_game.test.cjs`).
- **Źródła Prawdy dla nowych okien czatu:** dodano do repo `docs/PLAN_V0_9_5.md` oraz `docs/MECHANICS_AUDIT_V0_9_5.md` i zaktualizowano wskaźniki w `AGENTS.md` i `ROADMAP.md`.

### 2026-12-27 — `v0.9.5` Partia 2 („Celowanie Kursorem `[C]`, Ekonomia Many & Mikstura Many `[R]`, Jedno Źródło Prawdy `resolveSpellChainStats`, Naprawa `heal` & 10 Rozjazdów Stałych”) — ROLA A + B + C
- **Nowe moduły (`scripts/modules/`, Vanilla JS / `file://` + CommonJS):**
  - `scripts/modules/horde_aim.js` (`window.Game.Aim`): przełącznik `aimMode` (`"auto"` / `"cursor"`, zapis w `localStorage`), re-projekcja `cursorWorld` co klatkę z kamerą `WASD`, `48px` magnetyczny lock na wrogach/manekinach/totemach/klatkach, integracja ze wszystkimi 5 broniami i 10 zaklęciami oraz ostry celownik Canvas (`0 shadowBlur`, `0 filter`, `canvas.style.cursor = "none"`), przycisk HUD `#btn-aim-mode` i klawisz `[C]`.
  - `scripts/modules/horde_mana.js` (`window.Game.Mana`): odpięta od `gearSpell` pula `maxMana` / `manaRegen` (+bonus Kostura `+25%`/`+20%`), 27 iloczynowych mnożników PoE `manaMul` na `RUNES` (`0.00×` dla `trig_blood_sacrifice`), nowe statystyki Many na sprzęcie (Fokus/Hełm/Amulet/Pierścień: `manaFlat`, `manaRegen`, `manaLeechPct` z limitem `12% MaxMana/s`, `manaOnKill`), **Mikstura Many `[R]`** (klik w `#vital-mp-wrap`, 2 ładunki po 50%, `+45% MaxMana` + `5s +45%` regeneracji, CD `2.5s`, `+5/+10/+25` ładunku za kill, `+2.5/s` na Bossie) oraz stany HUD `.is-low-mana`, `.mana-starved-pulse` i `.no-mana` (`BRAK MANY`).
  - `scripts/modules/horde_spell_math.js` (`window.Game.SpellMath`): jedno źródło prawdy `resolveSpellChainStats()` + `computeSpellMath()` napędzające walkę (`tryCastSpellSlot`), `getEffectiveSpellCd`, Kalkulator DPS oraz dynamiczne dymki (usunięto `-387` linii duplikacji z `scripts/horde_game.js`!). Reguła duplikatów `100% / 60% / 35%` z działającym skalowaniem dla `del_fork`, `del_vortex`, `del_orbit`, `trig_echo`, `eff_executioner`, `eff_cursed_ground`, `eff_ice_boom`, `eff_blood_boom`.
- **Pełna naprawa `heal` (`Tarcza Odnowy`) & 10 Rozjazdów Stałych + Dynamiczne Dymki Live:**
  - `heal`: `healPowerMul`, boost `del_single`, limit Bariery `45%` z `eff_shield`, T5 `Święta Aegis × mult`, bazowy **Święty Rozbłysk** (`155px`, `0.55×SP × mult`) dla każdego ofensywnego `eff_*` od T1, auto-cast `healIsOffensive` (także na Manekinie), T2 oczyszczanie także dla `chillTimer`/`shockTimer` oraz podwójny blok Leczenie + Święte Obrażenia w UI/dymkach.
  - Zsynchronizowano 10 rozjazdów z `docs/MECHANICS_AUDIT_V0_9_5.md`: jednolity cap CDR `60%`, min. CD `0.45s` w UI, `daggers.critBonus = 8`, Miecz `1.15×/1.50×`, `ITEM_POWERS`/`WEAPON_TRAITS`, `eff_shock` `25%→41%` (`qMul`), `qMul` w `applyTriggerEvent`/`step`/`RUNES.*.desc(t, qMul)`, krytyki zaklęć odpalające `trig_crit_reset` (throttle `0.25s`), realne formuły wszystkich 5 `BOSS_UNIQUES` w `computeBuildDpsReport`, `crossBonuses` (**✦ Bonusy z Ekwipunku i Postaci**) oraz `deltaHeal`/`deltaBarrier`/`deltaManaCost` w dymkach.
- **Zmienione pliki:** `scripts/modules/horde_aim.js`, `scripts/modules/horde_mana.js`, `scripts/modules/horde_spell_math.js`, `scripts/modules/horde_data.js`, `scripts/modules/horde_items.js`, `scripts/modules/horde_renderer.js`, `scripts/modules/horde_app.js`, `scripts/content_catalog.js`, `scripts/horde_game.js`, `index.html`, `horde.css`, `tests/horde_game.test.cjs`, `AGENTS.md`, `docs/PLAN_V0_9_5.md`, `ROADMAP.md`.
- **Weryfikacja:** `node --check` OK na wszystkich skryptach JS, `npm test` — **10/10 PASS (`77/77` w `tests/horde_game.test.cjs`)**, `0` użyć `ctx.shadowBlur`/`ctx.filter`.
- **👉 Następny krok:** `v0.9.5` **Partia 3** wg `docs/PLAN_V0_9_5.md` (`16` nowych Klejnotów: `4` Aktywne Zaklęcia + `12` Wsparć).

### 2026-12-27 — `v0.9.5` Partia 3 („16 Nowych Klejnotów: 4 Zaklęcia Aktywne + 12 Wsparć, Macierz 14×12 & Moduł Bytów Zaklęć”) — ROLA A + B + C + D
- **Nowy moduł (`scripts/modules/horde_spell_entities.js`, `window.Game.SpellEntities`, Vanilla JS / `file://` + CommonJS):**
  - Wydzielono pełną logikę fizyki, aktualizacji i renderowania Canvas 60 FPS (`0 shadowBlur` / `0 filter`) dla bytów zaklęć i kształtów dostawy: **Kryształy Rezonansu** (`manaCrystals`), **Totemy Mroźnej Straży** (`playerTotems`), **Trąby Burzowe** (`stormCyclones`), **Runiczne Miny** (`runicMines`), **Kaskady Fal** (`waveCascades`), **Wiązka Skupiona** (`fireFocusedBeam`), **Krwawa Lanca** (`castBloodLance`), **Poszukiwacz Celów** (`updateHomingProjectile`) oraz `applySecondaryDeliveries` dla wszystkich `14` zaklęć.
- **4 Nowe Zaklęcia Aktywne (`SPELLS` → `14`, pełne drabinki `T1→T5` w `SKILL_TIER_PERKS` i profile `SPELL_ENCHANT_PROFILES`):**
  1. `mana_singularity` (**Wybuch Many**): spala `12%` obecnej Many (`+7–9%` DMG/pkt), przyciągająca implozja + **Kryształ Rezonansu** oddający Manę (T3 eksplozja, T4 `60%` zwrotu + buff `+20%` regeneracji Many na `3s`, T5 echo implozji + 2 kryształy).
  2. `frost_totem` (**Totem Mroźnej Straży**): przyzywa kryształowe Totemy (`2→3` na T3, `+1` z `del_multi` do `4`), których mroźne strzały dziedziczą WSZYSTKIE wpięte Kształty (`del_*`) i Efekty (`eff_*`).
  3. `blood_lance` (**Krwawa Lanca**): szybka przebijająca włócznia z rosnącym bonusem `+15–30%` DMG za każdego przebitego wroga (do `+120–150%`) i Krwawieniem (T3: 2 stosy + druga lanca, T5: 3 lance + końcowa karmazynowa fala).
  4. `storm_cyclone` (**Trąba Burzowa**): wędrujące Tornado Błyskawic (maks. `5` aktywnych), przyciągające moby i **wchłaniające** Ogień/Mróz/Truciznę/Krwawienie z wrogów i kałuż (`+25%` DMG za żywioł, do `2` jednocześnie od T4, T5 eksplozja burzowa 360°).
- **12 Nowych Klejnotów Wsparcia (`RUNES` → `39`, 100% w `RUNE_UNLOCK_GATES`, `RUNE_MANA_MUL` i Jednym Źródle Prawdy `horde_spell_math.js`):**
  - *Rytm (2):* `trig_step_pulse` (Puls Kroku `1.25×`), `trig_parry_wrath` (Gniew Parady `1.28×`).
  - *Kształt (4):* `del_homing` (Poszukiwacz Celów `1.22×`), `del_cascade` (Kaskada Fal `1.32×`), `del_mine` (Runiczna Mina `1.25×`), `del_focused_beam` (Wiązka Skupiona `1.30×`, `+25%` w Bossów).
  - *Efekt (6):* `eff_mana_overload` (Przeciążenie Many / Arcymag `1.40×`), `eff_mana_siphon` (Kradzież Many **`0.85×`** = `-15%` kosztu Many + odzysk za trafienie), `eff_alchemist_plague` (Zaraza Alchemika `1.25×`), `eff_blood_verdict` (Krwawy Osąd `1.28×`), `eff_crit_amp` (Wzmocnienie Krytyczne `1.28×`), `eff_elemental_catalyst` (Katalizator Żywiołów `1.32×`, `-30%` ICD Reakcji).
- **Audio, UI & Spójność Kalkulatora:**
  - `scripts/audio_engine.js`: dodano 5 autorskich, dławionych profili Web Audio (`mana_singularity`, `frost_totem`, `blood_lance`, `storm_cyclone`, `runic_mine`) bez plików `.ogg`/`.mp3`.
  - `scripts/modules/horde_app.js` + `horde_spell_math.js`: zielona pigułka oszczędności Many dla `eff_mana_siphon`, poprawione renderowanie obiektów `crossBonuses`, brak strat precyzji przy zaokrąglaniu `avgHit` dla niskich trafień, pełna synchronizacja z `computeBuildDpsReport` (synergie Arcymaga i Katalizatora).
- **Zmienione / nowe pliki:** `scripts/modules/horde_spell_entities.js` *(NOWY)*, `scripts/modules/horde_data.js`, `scripts/modules/horde_mana.js`, `scripts/modules/horde_spell_math.js`, `scripts/modules/horde_renderer.js`, `scripts/modules/horde_app.js`, `scripts/content_catalog.js`, `scripts/audio_engine.js`, `scripts/horde_game.js`, `index.html`, `tests/horde_game.test.cjs`, `AGENTS.md`, `docs/PLAN_V0_9_5.md`, `ROADMAP.md`.
- **Weryfikacja:** `node --check` OK na wszystkich 9 plikach JS, `npm test` — **10/10 PASS (`78/78` w `tests/horde_game.test.cjs`, w tym 2 730 kombinacji 5×14×39 bez martwych kombosów i pełna macierz 14×12 = 168)**, `0` użyć `ctx.shadowBlur`/`ctx.filter`, `0` zakazanego żargonu.
- **👉 Następny krok:** `v0.9.5` **Partia 4** wg `docs/PLAN_V0_9_5.md` (*Drapieżne AI & 2 Łowców Szybszych od Gracza — Instynkt Drapieżcy*).

### 2026-12-27 — `v0.9.5` Partia 4 („Instynkt Drapieżcy — Predykcja Krzywoliniowa, 2 Drapieżcy Apex, Szachownica Stref & Koordynacja Paczki”) — ROLA A + B + C + D
- **Nowy moduł (`scripts/modules/horde_predator_ai.js`, `window.Game.PredatorAI`, Vanilla JS / `file://` + CommonJS):**
  - **Predykcja Krzywoliniowa (`updateHeroMotionTracker` + `predictHeroPosition`):** śledzi wygładzoną prędkość kątową bohatera (`turnRateEma`), przecinając wygodny kiting po okręgu (z bezpiecznym clampem do `ARENA_BOX`).
  - **2 Drapieżcy Apex Szybsi od Gracza (`405–540 px/s`, `APEX_PREDATOR_KEYS` w `scripts/content_catalog.js` → `36` mobów `EXPANSION_ENEMIES`; `0` na Fali 1 Mapy 1 oraz na fali Bossa, limit `1` na Mapie 1 i `1–2` na Mapach T2+):**
    1. `apex_bloodhound` (**Krwawy Ogar Pościgowy**): *Zew Pościgu* (`+18%` przyspieszenia w ucieczce), *Krwawy Skok* (`0.58s` telegrafu zablokowany `0.22s` przed skokiem), rozbicie o filar/twardą przeszkodę = `1.4s` ogłuszenia + **`3.5s` `ODSŁONIĘTY (+50% DMG)`**.
    2. `phantom_interceptor` (**Widmowy Przechwytywacz**): ścinanie zakrętów z powidokami + poprzeczne **Cięcie Odcinające** (`0.55s` telegrafu zablokowane `0.35s` przed cięciem) — nagradza gwałtowny zwrot/zmyłkę (`💨 ZMYŁKA!` + okno kary `0.32s`).
  - **Szachownica Stref Odcinających + Uczciwa Blokada `0.35s`:** moździerze przewidują trasę i przy nakładaniu strefy przesuwają się bocznie (`±110px`), Architekt Klatki prowadzi klatkę lekko przed trasą (`0.26s`), a snajperzy (`heavy_ranged`) śledzą lekko wyłącznie przy `aimTimer > 0.35s`, po czym ściśle zamrażają cel (`aimLocked = true`) przez ostatnie `0.35s` przed strzałem.
  - **Koordynacja Paczki:** przerywalny *Rozkaz Natarcia* Dowódcy (`0.85s` telegraf → `+22%` zrywu paczki, lub przerwanie stunem/śmiercią = **Złamanie Morale** `1.4s` stun + `2.5s` `ODSŁONIĘTY` + zerwanie ataków), *Osłona Tylnej Linii* (do 2 osłaniaczy między bohaterem a zagrożonym dystansowcem `<= 225px`) oraz *Ogień Krzyżowy* `±95°` dla `>= 2` zewnętrznych jednostek dystansowych.
  - **Uczciwe Kontry, VFX 60 FPS & Audio:** Idealna Parada `[SPACJA]` na Drapieżcy = **`⚡ PRZEŁAMANY! (+50% DMG)`** (`2.0s` stun + `3.5s` `ODSŁONIĘTY` + `-50%` CD Parady + `0.07s` hitstop + proc `trig_parry_wrath`); Mróz / Wir Grawitacji / Przeklęta Ziemia / Ogłuszenie przełamują pęd (`-22%` szybkości, `2.2s` blokady skoku/cięcia, stun/wir przerywają aktywny telegraf/skok); pełne VFX na Canvasie (`drawFloorEffects`, `drawAfterimages`, etykiety nad głową, ikona statusu `ODSŁONIĘTY`, romby na minimapie — `0× ctx.shadowBlur`, `0× ctx.filter`) oraz **4 autorskie profile Web Audio** (`predator_howl`, `predator_leap_warn`, `predator_break`, `commander_order` — zero plików legacy).
- **Zmienione / nowe pliki:** `scripts/modules/horde_predator_ai.js` *(NOWY)*, `scripts/content_catalog.js`, `scripts/modules/horde_data.js`, `scripts/audio_engine.js`, `scripts/horde_game.js`, `scripts/modules/horde_renderer.js`, `index.html`, `tests/horde_game.test.cjs`, `tests/content_catalog.test.cjs`, `AGENTS.md`, `docs/PLAN_V0_9_5.md`, `ROADMAP.md`.
- **Weryfikacja:** `node --check` OK na wszystkich plikach JS, `npm test` — **10/10 PASS (`79/79` subtestów w `tests/horde_game.test.cjs`, `25/25` w `tests/content_catalog.test.cjs`, `15/15` w `tests/audio_engine.test.cjs`)**, `0` użyć `ctx.shadowBlur`/`ctx.filter`, `0` legacy audio.
- **👉 Następny krok:** `v0.9.5` **Partia 5** wg `docs/PLAN_V0_9_5.md` (*Wielkie Połączone Drzewko Umiejętności PoE `~150` Węzłów — Katalog & Silnik*).

### 2026-12-27 — `v0.9.5` Partia 5 („Wielkie Połączone Drzewko Umiejętności PoE — 150 Węzłów, Graf, Pathing, Respec, Zwrot Broni & 27 Keystonów + Kute Ramki UI PNG”) — ROLA A + B + C
- **3 Nowe Moduły Vanilla JS (`scripts/modules/`, 100% `file://` + CommonJS, `0 shadowBlur/filter`):**
  1. `scripts/modules/horde_skill_tree_data.js` (`window.Game.SkillTreeData`): jednolity graf **150 węzłów** (`1` centralne *Serce Run* + `89` małych + `33` Notable + `27` Keystonów), **233 symetryczne krawędzie**, `150/150` osiągalnych z `start`, `minDist = 75.8px` (zero kolizji współrzędnych), `0` zakazanego żargonu, `0` martwych węzłów. 11 promieni (`sword`, `fortress`, `bow`, `fury`, `daggers`, `alchemy`, `warhammer`, `elements`, `staff`, `archmage`, `mastery`) spiętych pełnym pierścieniem wewnętrznym i 11 obwodowymi mostami `bridge_0..10` (przejście między sektorami po obwodzie bez wracania do `start`).
  2. `scripts/modules/horde_skill_tree.js` (`window.Game.SkillTree`): spójność grafu (`isGraphConnected`, `normalizeAllocatedNodes`), wieloźródłowy BFS (`findShortestPath`, `allocatePathTo`), blokada rozspójnienia przy cofaniu (`canDeallocateNode`), darmowy respec dla `Poz. ≤ 14` i koszt w złocie od `Poz. ≥ 15`, **ZAWSZE darmowy (`0g`)** zwrot węzłów nieaktywnej broni (`refundInactiveWeaponNodes` wywoływany automatycznie przy zmianie klasy w `equipFromBackpack`), agregacja wszystkich 37 statystyk + 27 Keystonów (`computeTreeBonuses`) i wyszukiwarka tekstowa (`searchNodes`).
  3. `scripts/modules/horde_skill_tree_combat.js` (`window.Game.SkillTreeCombat`): pełna integracja z walką, `SpellMath` i tooltipami (`getSpellTreeModifiers`, `collectTreeCrossBonuses`, `tickHeroTreeTimers`, `applyMindOverMatter` `30%` obrażeń w Manę oraz procedury wszystkich 15 Keystonów broni + 12 Keystonów uniwersalnych i Arcymaga Many, w tym ekstremalny *Pakt Szklanego Boga* `100%` Kryt + `+40%` KrytDMG / `5×` otrzymywane obrażenia).
- **Kute Gotyckie Ramki UI PNG (`img/ui/v3/`, z usuniętym czarnym tłem i przycięciem):** `skill_node_sockets_sheet.png` (`512×128`, 4 gniazda 128×128), `skill_tree_btn_frame.png` (tabliczka przycisku) oraz `skill_tree_bar_frame.png` (belka nagłówka/wyszukiwarki), podpięte w `SKILL_TREE_UI_ASSETS`.
- **Pełna Integracja & Audyt #10 (`scripts/horde_game.js`, `horde_mana.js`, `horde_spell_math.js`, `index.html`):** `allocatedNodes` w `localStorage` z bezpieczną migracją, rozszerzone `getHeroStats()`, `computeBuildDpsReport().skillTree`, `orbitals` cap `12 → 20` (z `el_not_orbit`), `projectiles` cap `180 → 240`, ujednolicony `getHeroBarrierCap(st, extraPct)` i zero podwójnego naliczania `elemDmgPct` na zaklęciach.
- **Zmienione / nowe pliki:** `scripts/modules/horde_skill_tree_data.js` *(NOWY)*, `scripts/modules/horde_skill_tree.js` *(NOWY)*, `scripts/modules/horde_skill_tree_combat.js` *(NOWY)*, `img/ui/v3/skill_node_sockets_sheet.png` *(NOWY)*, `img/ui/v3/skill_tree_btn_frame.png` *(NOWY)*, `img/ui/v3/skill_tree_bar_frame.png` *(NOWY)*, `scripts/modules/horde_mana.js`, `scripts/modules/horde_spell_math.js`, `scripts/horde_game.js`, `index.html`, `tests/horde_game.test.cjs`, `AGENTS.md`, `docs/PLAN_V0_9_5.md`, `docs/MECHANICS_AUDIT_V0_9_5.md`, `ROADMAP.md`.
- **Weryfikacja:** `node -c` OK na wszystkich plikach JS, `npm test` — **10/10 PASS (`80/80` subtestów w `tests/horde_game.test.cjs`, w tym wyczerpujący test wszystkich 149 węzłów nie-startowych, wszystkich 5 Notable broni, wszystkich 27 Keystonów i Audytu #10)**.
- **👉 Następny krok:** `v0.9.5` **Partia 6** wg `docs/PLAN_V0_9_5.md` (*Interaktywny Canvas UI Drzewka PoE `[T]` z Pan/Zoom, Wyszukiwarką na żywo, Inspektorami DPS, 3 dźwiękami Web Audio i Końcowym Audytem Spójności*).

### 2026-12-27 — `v0.9.5` Partia 6 („Interaktywny Canvas UI Drzewka PoE `[T]` — Pan/Zoom, Wyszukiwarka na żywo, Inspektor Delty DPS, 3 Dźwięki Web Audio, Aury VFX Keystonów & Końcowy Audyt Spójności”) — ROLA A + B + D
- **Nowy moduł UI (`scripts/modules/horde_skill_tree_ui.js`, `window.Game.SkillTreeUI`, Vanilla JS / `file://` + CommonJS, `0× ctx.shadowBlur`, `0× ctx.filter`):**
  - **Interaktywny Canvas 60 FPS (`#skill-tree-canvas`)**: pełny Pan (drag myszą) & Zoom (`0.34×–1.85×` kółkiem ku kursorowi + `+`/`−`/`⌖`), płynne przeloty kamery do wszystkich 12 skrzydeł (5 autostrad broni + 6 sektorów uniwersalnych + Serce Run), render wszystkich **150 węzłów** przy użyciu kutych gniazd PNG `img/ui/v3/skill_node_sockets_sheet.png` (`4×1` po `128×128`), kute ramki nagłówka (`skill_tree_bar_frame.png`) i przycisków (`skill_tree_btn_frame.png`), złote pulsujące połączenia aktywnych ścieżek oraz błękitny podgląd najkrótszej ścieżki BFS po najechaniu (LPM = odblokuj ścieżkę 1 klikiem, PPM / Shift+LPM = cofnij liść).
  - **🔍 Wyszukiwarka na żywo (`#st-search-input` + szybkie chipy + obsługa bez polskich znaków w `horde_skill_tree.js`):** natychmiast podświetla pasujące węzły pulsującą złotą obwódką, przygasza resztę, liczy trafienia i przenosi kamerę po `Enter`.
  - **Inspektor Węzła z Symulacją Delty DPS na żywo (`computeNodeDeltaPreview`):** bezinwazyjnie wylicza zmianę `Łącznego DPS (Boss/Horda)`, `DPS Broni`, `DPS Zaklęć`, `Maks. HP`, `Maks. Many`, `Regen. Many`, `Szansy na Kryt`, `Obr. Krytycznych`, `Redukcji Pancerza`, `Szybkości Ruchu` oraz `Otrzymywanych Obrażeń` (np. ostrzeżenie `+400%` dla *Paktu Szklanego Boga*), plus lista aktywnych Kamieni Milowych z klikalnym skokiem kamery i bogatym kolorowaniem słów kluczowych (`formatRichNodeDesc`).
- **HUD, Wersja `v0.9.5`, Audio & VFX Keystonów:**
  - `index.html` + `horde.css` + `scripts/modules/horde_app.js`: przycisk `#btn-talents` (*Drzewko `[T]`*) w górnym HUD, przycisk `#hd-btn-talents` w Kryjówce, klikalny `#hud-level`, skrót klawiszowy `[T]` oraz pulsujący badge z wolnymi punktami umiejętności (`has-sp`).
  - `scripts/modules/horde_config.js`: podbita wersja gry do **`GAME_VERSION = "v0.9.5"`**.
  - `scripts/audio_engine.js` + `horde_skill_tree.js`: **3 autorskie profile Web Audio** (`skill_allocate`, `keystone_unlock`, `skill_respec` — ZERO plików legacy) spięte z alokacją, odblokowaniem Keystona i resetem Drzewka.
  - `scripts/modules/horde_renderer.js` (`drawHeroKeystoneAuras`) + `horde_skill_tree_combat.js` (`momFlashTimer`): wyraźne aury VFX aktywnych Keystonów na bohaterze (*Pakt Szklanego Boga*, *Arcymag Many / Umysł Ponad Materią*, *Żelazna Twierdza*, *Przymierze Krwi*, *Kowadło Odwetu*, *Pęd Niszczyciela*, *Alchemik Pędu*, *Monolit Jednego Zaklęcia* — 60 FPS, `0 shadowBlur/filter`).
- **Zmienione / nowe pliki:** `scripts/modules/horde_skill_tree_ui.js` *(NOWY)*, `index.html`, `horde.css`, `scripts/modules/horde_config.js`, `scripts/modules/horde_app.js`, `scripts/modules/horde_renderer.js`, `scripts/modules/horde_skill_tree.js`, `scripts/modules/horde_skill_tree_combat.js`, `scripts/audio_engine.js`, `tests/audio_engine.test.cjs`, `tests/horde_game.test.cjs`, `AGENTS.md`, `docs/PLAN_V0_9_5.md`, `ROADMAP.md`.
- **Weryfikacja:** `node -c` OK na wszystkich plikach JS, `npm test` — **10/10 PASS (`81/81` subtestów w `tests/horde_game.test.cjs`, `16/16` w `tests/audio_engine.test.cjs`, `25/25` w `tests/content_catalog.test.cjs`)**, symulacja `tests/balance_sim.cjs`, `0× ctx.shadowBlur`/`ctx.filter`, `0` legacy audio.
- **👉 Następny krok:** `v0.9.5` **Partia 7** wg `docs/PLAN_V0_9_5.md` (*Grafiki Nano Banana 3 — ostatnie 12 `V070` + dedykowane VFX/ikony 4 nowych zaklęć, 12 wsparć, 2 Drapieżców Apex & Herby Keystonów*).

### 2026-12-27 — `v0.9.5` Partia 7 (Runda 1 — Audyt + 10 Nowych Arkuszy PNG z Nano Banana 3: 100% Wrogów & 7/11 VFX!) — ROLA B + C
- **Audyt i Generacja (10/10 wpiętych na żywo w `scripts/content_catalog.js` z `needsNanoBanana: false`, czyste przezroczyste RGBA PNG):**
  - **100% Wrogów w grze (`3×1`, `768×256` RGBA):** `img/enemies/v2/forge_cagesmith_sheet.png` (ostatni Architekt Klatki Biom 4!), `img/enemies/v2/apex_bloodhound_sheet.png` (Krwawy Ogar Pościgowy) i `img/enemies/v2/phantom_interceptor_sheet.png` (Widmowy Przechwytywacz).
  - **7/11 ostatnich VFX `V070` (`6×1` RGBA):** `img/vfx/v3/meteor_crater_sheet.png` (`1536×256`), `img/vfx/v3/acid_geyser_sheet.png` (`1536×256`), `img/vfx/v3/solar_pylon_sheet.png` (`1152×256`), `img/vfx/v3/solar_beam_sheet.png` (`1536×128`), `img/vfx/v3/frost_gale_sheet.png` (`1536×160`), `img/vfx/v3/volatile_blood_orb_sheet.png` (`1536×256`), `img/vfx/v3/eclipse_brazier_sheet.png` (`1152×224`).
- **Quota Nano Banana 3 wyczerpana (429 `RESOURCE_EXHAUSTED`, reset o `22:52 CET`):** do Rundy 2 Partii 7 pozostały **tylko 4 ostatnie VFX z `V070_SWAP_LIST`** (`enemy_totem_sheet`, `cage_exit_chevron_sheet`, `commander_banner_sheet`, `commander_aura_sheet`) + dedykowane VFX/ikony 4 zaklęć i 12 wsparć Partii 3 (wszystkie działają bezbłędnie na fallbackach, `0` błędów 404).
- **Weryfikacja:** `node -c scripts/content_catalog.js` OK, `npm test` — **10/10 PASS**.

### 2026-12-27 — `v0.9.5` (Pływający Dymek Drzewka `[T]` + Live Audyt `/browser` `1280×720` i Naprawa Zawijania/Przycinania UI) — ROLA B + E
- **Pływający Dymek PoE bezpośrednio na Canvasie Drzewka (`#st-hover-tooltip` w `scripts/modules/horde_skill_tree_ui.js` & `horde.css`):** najechanie kursorem na dowolny z 150 węzłów natychmiast pokazuje przy kursorze kartę z nazwą, typem (Mały / Notable / Kamień Milowy), stanem, bogatym opisem słów kluczowych, pigułkami delty (`DPS`, `HP`, `Mana`, `Kryt`, `DMG otrz.`) i podpowiedzią LPM/PPM (z pilnowaniem granic `#st-canvas-stage`).
- **6 Poprawek Layoutu & Sieci wyłapanych na żywo w `/browser` (`1280×720`, `0` błędów JS, `0` błędów 404 na 249 żądań):**
  1. `.modal-content.is-skill-tree` (`horde_app.js` + `horde.css`): modal Drzewka mieści się w 100% bez obcinania prawej/dolnej krawędzi i bez pasków przewijania.
  2. `UI_ASSETS.buttonFrame || UI_ASSETS.btnFrame` (`horde_skill_tree_ui.js`): usunięto `2× 404 /undefined` i wyświetlono kutą ramkę PNG na przycisku `Reset`.
  3. `.st-header` i `.st-chips-row` ściśle w 1 linii (`flex-wrap: nowrap`, 6 krótkich chipów) + `.st-forged-btn.hidden { display: none !important; }` (ukryty `Zwrot Broni` nie wycieka).
  4. `#btn-guard` (`horde.css`): zmniejszony padding/gap — `0px` przepełnienia poziomego.
  5. `#hud-wave-label` (`horde.css` + `horde_app.js`): poprawiony `line-height: 24px` (idealne wyśrodkowanie w pionie), `display: block; text-overflow: ellipsis` oraz skrócony napis `"Kryjówka • Portal [M]"` — mieści się w całości bez ucinania ani wielokropka.
- **Weryfikacja:** `node -c` OK, `npm test` — **10/10 PASS (0 fail)**.

### 2026-12-27 — `v0.9.5` Partia 7 (Runda 2 — 100% `V070_ASSETS` 49/49 ✅ + 4/5 Dedykowanych VFX Zaklęć Partii 3!) — ROLA B + C
- **Wygenerowano z Nano Banana 3, obrobiono do czystych RGBA PNG i wpięto na żywo 8 kolejnych arkuszy VFX (`img/vfx/v3/`):**
  - **Domknięcie 100% `V070` (`49/49 DONE`!):** `enemy_totem_sheet.png` (`1152×448`, `6×2`: Rząd 0 Mróz/Tarcza + Rząd 1 Burza/Klątwa), `cage_exit_chevron_sheet.png` (`1152×192`, `6×1`), `commander_banner_sheet.png` (`1152×672`, `6×3`: Furia / Bastion / Szał + dynamiczny wybór rzędu w `HordeRenderer.drawCommanderAuras`), `commander_aura_sheet.png` (`1536×256`, `6×1`, płynny bezszwowy obrót `15°/klatka × 6 = 90°`).
  - **4/5 Dedykowanych VFX Zaklęć Partii 3 (ZERO procedury/geometrii!):** `mana_singularity_sheet.png` (`1536×256`), `frost_totem_sheet.png` (`1152×256`), `storm_cyclone_sheet.png` (`1536×256`), `blood_lance_sheet.png` (`1536×128`) — podpięte na żywo w `scripts/content_catalog.js`, `scripts/modules/horde_spell_entities.js` i `scripts/modules/horde_renderer.js`.
- **Stan limitu Nano Banana 3:** po wygenerowaniu 9 grafik quota wyczerpała się na ostatnim arkuszu `runic_mine_sheet.png` (`429 RESOURCE_EXHAUSTED`, bezpieczny fallback `telegraph_sigil_sheet.png` działa bez 404).
- **Weryfikacja:** `node -c` OK na wszystkich zmienionych plikach, `npm test` — **10/10 PASS (0 fail)**.

### 2026-12-28 — `v0.9.6` („Drzewko 2.0 PoE, 15 Ekskluzywnych Stylów Broni, High-Vis Celownik `[C]`, Kill Log 100% & Rebalans”) — ROLA A + B + C + E
- **Etap 1 — Kill Log 100% + High-Vis Celownik `[C]` + Responsywny UI Drzewka `[T]`:**
  - `scripts/horde_game.js`: pełne mapowanie wszystkich źródeł obrażeń w `recordDamage` i `_resolveSourceOrigin` (nowa kategoria `skill_tree_keystones` + `ks_*`, `cage_shatter_aoe`, `blood_verdict`, `map_lightning`, `self_detonate` — 0 surowych kluczy i 0 `"Źródło techniczne:"`), plus zapis `cursorSettings` (`color`, `size`) i `setCursorSettings()`.
  - `img/vfx/v3/reticle_cursor_free_sheet.png` + `reticle_cursor_lock_sheet.png` (6×1 PNG), `scripts/content_catalog.js`, `scripts/modules/horde_aim.js`, `scripts/modules/horde_renderer.js`, `scripts/modules/horde_app.js`, `horde.css`: celownik screen-space 1:1 (0 `shadowBlur`/`ctx.filter`), podwójny znacznik locka + linia prowadząca, `cursor: none` nad Canvasem, popover PPM na `#btn-aim-mode` (4 kolory × 3 rozmiary) i responsywny modal Drzewka (`safe center`, `calc(100vw - 20px)`, CSS Grid `.st-header`, bezkolizyjne etykiety skrzydeł).
- **Etap 2 — Drzewko 2.0 PoE (`horde_skill_tree_data.js`, `horde_skill_tree.js`, `horde_skill_tree_ui.js`):**
  - Nowa topologia **221 węzłów / 234 symetrycznych krawędzi** (`minDist = 105.0px`, 100% BFS): 3 Główne Szlaki (*Stali / Cienia / Eteru*) + Obwodnica Środkowa + 5 Komnat Broni + 6 Konstelacji Uniwersalnych; twardy budżet (Poz. 17 = maks. **1 Keystone**, `dist >= 12`, najtańsza para = `17 pkt`).
  - Egzekucja `exclusiveGroup` + `conflictsWith` (1 z 3 Stylów na broń, `resource_pact`, `crit_doctrine`), ikona `🔒` na Canvasie i czerwona blokada w Inspektorze, formatowanie **ZYSK / KOSZT** oraz automatyczna darmowa migracja zapisów `v0.9.5 → v0.9.6` (`migrateAllocatedNodes`, toast zwrotu punktów).
- **Etap 3 — 15 Game-Changing Stylów Broni + 11 Keystonów Uniwersalnych + Rebalans (`horde_skill_tree_combat.js`, `horde_spell_math.js`, `horde_game.js`, `content_catalog.js`):**
  - Wszystkie 15 ekskluzywnych Stylów: *Wir Ostrzy (Cyclone 360°)*, *Sąd Riposty*, *Klinga Horyzontu*, *Młot Burzy (sekwencyjny Chain Lightning na każdy cios)*, *Kataklizm Tektoniczny (3 kratery w linii)*, *Kowadło Kolossa (5 stosów → fala 360°)*, *Legion Cieni (`shadowClones` — max 2 fizyczne klony)*, *Toksyczna Plaga (9 stosów + 100% transfer)*, *Taniec Wachlarza (5 sztyletów + pierścień 12 co 3. atak)*, *Balista Oblężnicza*, *Deszcz Strzał (`arrowRains`)*, *Łuk Rykoszetu*, *Pryzmat Konwergencji*, *Wiązka Supernowej (przebijający laser + wybuch co 1.2s)*, *Chór Echa (60% Echo + 2 iskry)*.
  - 11 Keystonów Uniwersalnych z trade-offami (*Pakt Szklanego Boga* = `3×` obr. + `0` Bariery, *Żelazna Twierdza* cap `78%`, *Niezłomny Cios* `25%` pen.) + rebalans strukturalny (cap 4 statusów na `eff_elemental_catalyst`, addytywne `eff_mana_overload + manaSingularityMul <= 2.2×`, Reakcje skracają timery o `30%` zamiast zerowania, `blood`/`poison` poza `ELEMENTAL_SET`, *Kastety THC* `+45% APS / +40% Kryt` na `1.5s`), 100% zsynchronizowane w `computeBuildDpsReport` i Kryjówce (`stepHideout`).
- **Etap 4 — Dedykowane VFX Stylów Broni (`horde_renderer.js`, `0× ctx.shadowBlur`, `0× ctx.filter`):**
  - `drawShadowClones`, `drawArrowRains`, wir Cyclone 360° w `drawHero`, 3-warstwowy laser `isSupernovaBeam`, rozgałęzione grube pioruny `b.thick`, pociski (`sword_horizon_wave`, `bow_ballista_bolt`, `dagger_fan_blade`, `staff_prism_bolt`) oraz rozbłyski (`cyclone_burst`, `riposte_judgment`, `anvil_burst`, `supernova_core`, `toxic_burst`).
- **Etap 5 — Weryfikacja E2E & Balans (`GAME_VERSION = "v0.9.6"`, `index.html`, `docs/PLAN_V0_9_6.md`, `AGENTS.md`):**
  - `node -c` OK na wszystkich zmienionych plikach, `npm test` — **10/10 pakietów PASS (`83/83` subtesty w `tests/horde_game.test.cjs`)**, `node tests/balance_sim.cjs` — exit 0 (`0 NaN`, wyrównane 5 broni, `T20 mLvl 96` grywalne).
  - **Live Browser QA (`1280×720`):** `#hud-version = v0.9.6`, **0 błędów konsoli**, **255/255 HTTP 200**, czysty układ Drzewka 2.0 (`221` węzłów, brak nakładania i ucinania), działająca blokada `🔒` (`ks_sword_cyclone` vs `ks_sword_horizon`) oraz zweryfikowane na żywo VFX Wiru Ostrzy Cyclone 360° i 2 fizycznych Klonów Cienia na 3× Manekinach AoE.

### 2026-12-28 — `v0.9.6` Polish & Deep Technical Audit („Sylwetki Klejnotów, Kłódki Zdzisława + Wyższe Epiki, 18 Zleceń / 5 Aktywnych & 15 Poprawek Audytu”) — ROLA A + B + C + E
- **1. Rozróżnialne Sylwetki Klejnotów Aktywnych vs Wsparcia:**
  - `horde.css`, `scripts/modules/horde_app.js`, `scripts/modules/horde_renderer.js`: Klejnoty Aktywne otrzymały fasetowaną ośmiokątną sylwetkę królewskiego kryształu (`.is-skill-gem`, odznaka `★ ZAKLĘCIE`, obracająca się złota oprawa na Canvasie w `drawLoot`), natomiast Klejnoty Wsparcia — gładki okrągły kamień runiczny (`.is-support-gem`, odznaki `⚡ RYTM` / `📐 KSZTAŁT` / `✦ EFEKT`, srebrno-turkusowy medalion na Canvasie; `0× ctx.shadowBlur` / `0× ctx.filter`). Spójne w Księdze Zaklęć, Skrytce, u Kupca Zdzisława i na podłodze areny.
- **2. Kontrola Kłódek u Kupca Zdzisława + Wyższa Szansa na Epiki:**
  - `scripts/horde_game.js`, `scripts/content_catalog.js`, `scripts/modules/horde_app.js`, `horde.css`: pełna blokada całego sklepu (`vendorLocked`, `toggleVendorLock()`, `#vendor-lock-btn`) + blokada pojedynczych ofert (`offer.locked`, `toggleVendorOfferLock(idx)`, `[data-vlock]`) zachowywane przy odświeżaniu, awansach, mapach i zapisie `localStorage`; podniesiono `VENDOR_EPIC_CHANCE_MUL` do `3.2` dla `iLvl ≥ 3` (~`6%` Epików na slot przy zachowaniu `0` Legend i czystego startu Lv 1).
- **3. Rozbudowana Tablica Zleceń 2.0 (18 Zleceń, 5 Aktywnych, Zakładki & Darmowy 1. Reroll):**
  - `scripts/content_catalog.js`, `scripts/horde_game.js`, `scripts/modules/horde_app.js`, `horde.css`: rozszerzono `BOUNTY_CONTRACTS` do **18** zróżnicowanych zleceń z `5` aktywnymi jednocześnie, nowymi trackerami (`burn`/`poison`/`shock`/`chill`, `predator_kills`, `crit_kills`, `perfect_parries`), `contractsCompletedTotal`, darmowym 1. przerzutem na mapę (`getContractRerollCost()`, `rerollContract()`) oraz 3-zakładkowym modalem (`Aktywne (5)` / `Do Odbioru` / `Wszystkie Zlecenia (18)`).
- **4. Głęboki Audyt Techniczny & 15 Poprawek Regresyjnych:**
  - Naprawiono wyciek krytów dla Keystonów `0% Kryt` (`ks_unyielding_blow`, `ks_hammer_anvil`) w `damageEnemy`, `computeBuildDpsReport` i `horde_spell_math.js`; wcześniejszy abort `tryCastSpellSlot` przed wydaniem Many/HP/CD przy braku celu; respektowanie limitu Bariery `0` dla `ks_glass_god_pact` w `heal`, `reenterThroughPortal` i `SpellMath`; widoczny VFX wstrząsów Młota (`vfxKey: null` → `hammer_slam`); sterowanie `storm_cyclone` z `aimState.cursorWorld`; klamping `HIDEOUT_BOX` i `updateSkyMeteors` w Kryjówce; toast migracji Drzewka `v0.9.5 → v0.9.6` przez `engine.on("toast")`; egzekucja `conflictsWith` w `normalizeAllocatedNodes` i `horde_skill_tree_ui.js` (`🔒 Wykluczony`); `s.moveSpeed` w `horde_spell_math.js`; blokada skrótów w Kryjówce przy otwartym modalu; trafianie totemów/beczek/klatek przez `performStaffSupernovaBeam` oraz drobne rozjazdy etykiet (`221 węzłów`, `moveSpeed / 335`, `source` pocisków łuku).
- **Zmienione pliki:** `scripts/horde_game.js`, `scripts/content_catalog.js`, `scripts/modules/horde_app.js`, `scripts/modules/horde_renderer.js`, `scripts/modules/horde_spell_math.js`, `scripts/modules/horde_spell_entities.js`, `scripts/modules/horde_skill_tree.js`, `scripts/modules/horde_skill_tree_combat.js`, `scripts/modules/horde_skill_tree_ui.js`, `horde.css`, `index.html`, `tests/horde_game.test.cjs`, `tests/content_catalog.test.cjs`, `ROADMAP.md`.
- **Weryfikacja:** `node -c` OK na wszystkich 9 zmodyfikowanych skryptach JS, `npm test` — **10/10 pakietów PASS (`85/85` w `tests/horde_game.test.cjs`, `26/26` w `tests/content_catalog.test.cjs`, `0` fail)**, `0× ctx.shadowBlur`/`ctx.filter`.

### 2026-12-28 — `v0.9.6+` („Ciągła Wiązka Supernowej Disintegrate & Grywalny Blueprint 3 Nowych Lokacji Aktu II + Priorytet Assetów P0–P4”) — ROLA A + B + C
- **1. Ciągła Wiązka Supernowej w stylu Diablo 3 Disintegrate (`ks_staff_supernova`):**
  - `scripts/modules/horde_skill_tree_combat.js`, `scripts/modules/horde_skill_tree_data.js`, `scripts/horde_game.js`, `scripts/modules/horde_renderer.js`: przebudowano `ks_staff_supernova` na ciągły strumień kanałowany (`updateStaffSupernovaChannel`) — tiki obrażeń co `0.12s` niezależnie od `atkCd` broni (skalowane `APS`), płynny obrót ku kursorowi/celowi, rampa mocy `1.0× → 1.25×` przez `1.5s`, ciągły pobór `4 Many/s` (`65%` mocy przy 0 Many), wybuch **Supernowej 185px** w punkcie ogniskowym co `1.2s`, obsługa Manekinów w Kryjówce oraz 60 FPS addytywny renderer `drawSupernovaChannelBeam` (podwójna helisa plazmy + iskry + pierścień ładowania, `0 shadowBlur`/`0 filter`).
- **2. Grywalny Blueprint 3 Niepłaskich Lokacji Aktu II (`scripts/modules/horde_act2_biomes.js`):**
  - Dodano osobny moduł `window.Game.Act2Biomes` (podpięty w `index.html`, `AGENTS.md`, `horde_game.js`, `horde_renderer.js`, `horde_app.js`, `horde.css`) z pełnym wyborem areny w **Urzadzeniu do Map (`[M]`)** bez ruszania 5 biomów Aktu I:
    - **Biom 6 — Topielisko Zarazy (`amber_plague_mire`):** 5 okrągłych wysp + 8 szerokich mostów nad bagienną przepaścią, fizyka rim-slidingu, sprint `+10%` na mostach, wybuchające Bulwy Zarodników i Boss *Książę Boruta*.
    - **Biom 7 — Bastion Wiecznego Szronu (`eternal_frost_bastion`):** 3 płyty lodowca + 2 szczeliny + 4 lodowe mosty + Lustro Czarnego Lodu (`+18%` ruchu), Koksowniki Ciepła (`+12%` kryt, `+15%` reg. Many, kontra *Białego Szkwału*), Kryształowe Pryzmaty rozszczepiające pociski gracza w 2 odłamki `±32°` (`+15%` DMG) i Boss *Marzanna*.
    - **Biom 8 — Złota Kancelaria Czasu (`golden_chancery_of_time`):** centralna wyspa + zewnętrzny pierścień rzymskich cyfr + 4 mosiężne mosty (12/3/6/9), wirująca wskazówka, *Gong Godziny* (Złota Strefa Przyspieszenia `+25% APS / -30% CD` + Obsydianowa Strefa Zatrzymania spowalniająca pociski wrogów do `0.45×`), Odwracalne Klepsydry (`-25%` CD) i Boss *Arcyzegarmistrz Kronos*.
- **3. Wspólna Kolejka Priorytetów Generowania Grafik (`docs/ASSET_PROMPTS_TODO.md`):**
  - Uporządkowano wszystkie brakujące grafiki (rdzeń `v0.9.5/v0.9.6` + cały Akt II) w czytelną ścieżkę **`P0 → P4`** z gotowymi promptami 1:1 i dokładnymi ścieżkami zgodnymi z `ACT2_ASSET_SWAP_LIST` (wszystkie placeholdery zweryfikowane na dysku — `0` błędów 404).
- **Weryfikacja:** `node -c` OK na wszystkich zmienionych plikach, `npm test` — **10/10 pakietów PASS (`87/87` w `tests/horde_game.test.cjs`, `0` fail)**, `0× ctx.shadowBlur` / `0× ctx.filter`.

---

## 4. TODO(NANO_BANANA_SWAP) — Lista Assetów do Podmiany po Resecie Quoty

> [!NOTE]
> **Status (2026-12-27, Partia 7 Runda 2):** Wygenerowano i wpięto na żywo **100% (49 / 49) oryginalnych pozycji `V070_ASSETS` + 4 / 5 dedykowanych VFX Zaklęć Partii 3 = 53 / 54 arkuszy!** Do wygenerowania po kolejnym resecie quoty pozostał już **TYLKO 1 arkusz VFX (`runic_mine_sheet.png`)** (+ opcjonalny upgrade wierszy 3–4 `hero_run_6f.png` oraz ewentualne dedykowane ikony nowych klejnotów).

### Pozostały wpis z `ContentCatalog.NANO_BANANA_SWAP_LIST` (`V055_ASSETS` — 1 pozycja opcjonalna)
| Grupa | Klucz | Plik na dysku (`src`) | Siatka / Uwaga |
|---|---|---|---|
| `hero` | `run6f` | `img/player/v3/hero_run_6f.png` | `6×5` (`280×280`) — opcjonalny upgrade wierszy 3–4 (Młot Dwuręczny, Kostur); wiersze 0–2 już wygenerowane z NB3 ✅ |

### Status listy `ContentCatalog.V070_SWAP_LIST` (`1` pozostały z Partii 3 + `53` wygenerowanych ✅)
| Partia | Grupa | Klucz | Docelowy plik (`targetSrc`) | Status / Fallback | Opis / Wymiary |
|---|---|---|---|---|---|
| **E** | `ui` | `ignis_ember` | `img/ui/v3/ignis_ember.png` | **✅ DONE (NB3)** | Ikona waluty Kuźni Ignisa — Żar Ignisa (`128×128`) |
| **E** | `ui` | `rune_essence` | `img/ui/v3/rune_essence.png` | **✅ DONE (NB3)** | Ikona waluty Kuźni Ignisa — Esencja Runiczna (`128×128`) |
| **A** | `ui` | `gamble_plaque_frame` | `img/ui/v3/gamble_plaque_frame.png` | **✅ DONE (NB3)** | Kuta gotycka tabliczka przycisku Hazardu (`384×128`) |
| **A** | `ui` | `gamble_slots_sheet` | `img/ui/v3/gamble_slots_sheet.png` | **✅ DONE (NB3)** *(+ 7× `gamble_slot_*.png`)* | Arkusz 7 tajemniczych ikon slotów Hazardu (`7×1`, `128×128`) |
| **A** | `ui` | `map_mods_emblems_sheet` | `img/ui/v3/map_mods_emblems_sheet.png` | **✅ DONE (NB3)** | Arkusz 14 herbów afiksów mapy w Astrolabium (`7×2`, `128×128`) |
| **A** | `ui` | `mod_bg_treasure` | `img/ui/v3/mod_bg_treasure.png` | **✅ DONE (NB3)** | Malowane tło kart Prawa Skarbów (`512×256`) |
| **A** | `ui` | `minimap_frame` | `img/ui/v3/minimap_frame.png` | **✅ DONE (NB3)** | Kuta gotycka ramka Minimapy / Radaru (`392×224`) |
| **B** | `tiles` | `throne_of_bones` | `img/backgrounds/v2/tile_1_throne.png` | **✅ DONE (NB3)** | Bezszwowy kafelek podłogi `512×512` — Tron Kości |
| **B** | `tiles` | `burning_abyss` | `img/backgrounds/v2/tile_2_abyss.png` | **✅ DONE (NB3)** | Bezszwowy kafelek podłogi `512×512` — Płonąca Otchłań |
| **B** | `tiles` | `shadow_cathedral` | `img/backgrounds/v2/tile_3_cathedral.png` | **✅ DONE (NB3)** | Bezszwowy kafelek podłogi `512×512` — Katedra Cienia |
| **B** | `tiles` | `forge_of_souls` | `img/backgrounds/v2/tile_4_forge.png` | **✅ DONE (NB3)** | Bezszwowy kafelek podłogi `512×512` — Kuźnia Dusz |
| **B** | `tiles` | `ufo_orbit` | `img/backgrounds/v2/tile_5_orbit.png` | **✅ DONE (NB3)** | Bezszwowy kafelek podłogi `512×512` — Orbita Lichwały |
| **B** | `vfx` | `meteor_crater_sheet` | `img/vfx/v3/meteor_crater_sheet.png` | **✅ DONE (NB3)** | Tlący krater lawowy po uderzeniu meteoru (`6×1`, `256×256`) |
| **B** | `vfx` | `acid_geyser_sheet` | `img/vfx/v3/acid_geyser_sheet.png` | **✅ DONE (NB3)** | Pionowy gejzer kwasu ze szczeliny (`6×1`, `256×256`) |
| **B** | `vfx` | `solar_pylon_sheet` | `img/vfx/v3/solar_pylon_sheet.png` | **✅ DONE (NB3)** | Centralny Pylon Słoneczny `2.1×` (`6×1`, `192×256`) |
| **B** | `vfx` | `solar_beam_sheet` | `img/vfx/v3/solar_beam_sheet.png` | **✅ DONE (NB3)** | Animowana ognista wiązka Pylonu Słonecznego (`6×1`, `256×128`) |
| **B** | `vfx` | `frost_gale_sheet` | `img/vfx/v3/frost_gale_sheet.png` | **✅ DONE (NB3)** | Szerokie pędzące wstęgi Lodowej Wichury (`6×1`, `256×160`) |
| **B** | `vfx` | `volatile_blood_orb_sheet` | `img/vfx/v3/volatile_blood_orb_sheet.png` | **✅ DONE (NB3)** | Pęczniejąca kula Wybuchowej Krwi (`6×1`, `256×256`) |
| **B** | `vfx` | `eclipse_brazier_sheet` | `img/vfx/v3/eclipse_brazier_sheet.png` | **✅ DONE (NB3)** | Płonący kandelabr Krwawego Zaćmienia (`6×1`, `192×224`) |
| **B** | `vfx` | `enemy_totem_sheet` | `img/vfx/v3/enemy_totem_sheet.png` | **✅ DONE (NB3)** | Animowany Totem wrogów (`6×2`, `192×224`: Mróz + Burza) |
| **C** | `vfx` | `cage_exit_chevron_sheet` | `img/vfx/v3/cage_exit_chevron_sheet.png` | **✅ DONE (NB3)** | Animowane strzałki otwartej bramy wyjściowej Klatki Jarvana (`6×1`, `192×192`) |
| **C** | `vfx` | `commander_banner_sheet` | `img/vfx/v3/commander_banner_sheet.png` | **✅ DONE (NB3)** | Sztandar i emblematy wsparcia Dowódcy (`6×3`, `192×224`: Furia / Bastion / Szał) |
| **C** | `vfx` | `commander_aura_sheet` | `img/vfx/v3/commander_aura_sheet.png` | **✅ DONE (NB3)** | Obrotowa aura wsparcia Dowódcy pod stopami hordy (`6×1`, `256×256`) |
| **P3** | `vfx` | `mana_singularity_sheet` | `img/vfx/v3/mana_singularity_sheet.png` | **✅ DONE (NB3)** | Kryształ Rezonansu / Osobliwość Many (`6×1`, `256×256`) |
| **P3** | `vfx` | `frost_totem_sheet` | `img/vfx/v3/frost_totem_sheet.png` | **✅ DONE (NB3)** | Sojuszniczy Lodowy Totem Strażniczy (`6×1`, `192×256`) |
| **P3** | `vfx` | `storm_cyclone_sheet` | `img/vfx/v3/storm_cyclone_sheet.png` | **✅ DONE (NB3)** | Wirujący Cyklon Burzy z błyskawicami (`6×1`, `256×256`) |
| **P3** | `vfx` | `blood_lance_sheet` | `img/vfx/v3/blood_lance_sheet.png` | **✅ DONE (NB3)** | Przebijająca Włócznia Krwi (`6×1`, `256×128`) |
| **P3** | `vfx` | `runic_mine_sheet` | `img/vfx/v3/runic_mine_sheet.png` | `TODO` (`telegraph_sigil_sheet.png`) | Uzbrojona Runiczna Mina na podłodze (`6×1`, `192×192`) |
| **C** | `obstacles` | `throne_of_bones` | `img/props/v3/obstacle_throne_sheet.png` | **✅ DONE (NB3)** *(+ `obstacle_throne_alt.png`)* | Kościana kolumna i sarkofag przeszkody — Biom 1 (`192×224`) |
| **C** | `obstacles` | `burning_abyss` | `img/props/v3/obstacle_abyss_sheet.png` | **✅ DONE (NB3)** *(+ `obstacle_abyss_brazier.png`)* | Bazaltowy monolit i koksownik przeszkody — Biom 2 (`192×224`) |
| **C** | `obstacles` | `shadow_cathedral` | `img/props/v3/obstacle_cathedral_sheet.png` | **✅ DONE (NB3)** *(+ `obstacle_cathedral_alt.png`)* | Gotycki filar i ołtarz relikwiarza — Biom 3 (`192×224`) |
| **C** | `obstacles` | `forge_of_souls` | `img/props/v3/obstacle_forge_sheet.png` | **✅ DONE (NB3)** *(+ `obstacle_forge_alt.png`)* | Żelazny filar pieca i kowadło — Biom 4 (`192×224`) |
| **C** | `obstacles` | `ufo_orbit` | `img/props/v3/obstacle_orbit_sheet.png` | **✅ DONE (NB3)** *(+ `obstacle_orbit_alt.png`)* | Astralny monolit i lewitujące astrolabium — Biom 5 (`192×224`) |
| **C** | `cages` | `throne_of_bones` | `img/props/v3/cage_throne_sheet.png` | **✅ DONE (NB3)** | Segment kościanej kolumny Klatki Jarvana — Biom 1 (`128×160`) |
| **C** | `cages` | `burning_abyss` | `img/props/v3/cage_abyss_sheet.png` | **✅ DONE (NB3)** | Segment bazaltowego kryształu Klatki Jarvana — Biom 2 (`128×160`) |
| **C** | `cages` | `shadow_cathedral` | `img/props/v3/cage_cathedral_sheet.png` | **✅ DONE (NB3)** | Segment mrocznych kutych krat Klatki Jarvana — Biom 3 (`128×160`) |
| **C** | `cages` | `forge_of_souls` | `img/props/v3/cage_forge_sheet.png` | **✅ DONE (NB3)** | Segment rozżarzonego pylona Klatki Jarvana — Biom 4 (`128×160`) |
| **C** | `cages` | `ufo_orbit` | `img/props/v3/cage_orbit_sheet.png` | **✅ DONE (NB3)** | Pylon pola siłowego Klatki Jarvana — Biom 5 (`128×160`) |
| **C** | `enemies` | `catacomb_marshal` | `img/enemies/v2/catacomb_marshal_sheet.png` | **✅ DONE (NB3)** | Dowódca Biom 1 — Marszałek Katakumb (`768×256`, `3×1`) |
| **C** | `enemies` | `abyss_warchief` | `img/enemies/v2/abyss_warchief_sheet.png` | **✅ DONE (NB3)** | Dowódca Biom 2 — Wódz Otchłani (`768×256`, `3×1`) |
| **C** | `enemies` | `blood_inquisitor` | `img/enemies/v2/blood_inquisitor_sheet.png` | **✅ DONE (NB3)** | Dowódca Biom 3 — Inkwizytor Krwi (`768×256`, `3×1`) |
| **C** | `enemies` | `furnace_overseer` | `img/enemies/v2/furnace_overseer_sheet.png` | **✅ DONE (NB3)** | Dowódca Biom 4 — Nadzorca Pieców (`768×256`, `3×1`) |
| **C** | `enemies` | `astral_commander` | `img/enemies/v2/astral_commander_sheet.png` | **✅ DONE (NB3)** | Dowódca Biom 5 — Komandor Astralny (`768×256`, `3×1`) |
| **D** | `enemies` | `bone_wheeler` | `img/enemies/v2/bone_wheeler_sheet.png` | **✅ DONE (NB3)** | Turlacz Biom 1 — Kościany Kołodziej (`768×256`, `3×1`) |
| **D** | `enemies` | `magma_roller` | `img/enemies/v2/magma_roller_sheet.png` | **✅ DONE (NB3)** | Turlacz Biom 2 — Magmowy Pancernik (`768×256`, `3×1`) |
| **D** | `enemies` | `shadow_spinner` | `img/enemies/v2/shadow_spinner_sheet.png` | **✅ DONE (NB3)** | Turlacz Biom 3 — Cieniowy Wirnik (`768×256`, `3×1`) |
| **D** | `enemies` | `plasma_gyro` | `img/enemies/v2/plasma_gyro_sheet.png` | **✅ DONE (NB3)** | Turlacz Biom 5 — Żyro-Kula Plazmy (`768×256`, `3×1`) |
| **D** | `enemies` | `bone_gravedigger` | `img/enemies/v2/bone_gravedigger_sheet.png` | **✅ DONE (NB3)** | Architekt Klatki Biom 1 — Grabarz Kości (`768×256`, `3×1`) |
| **D** | `enemies` | `lava_geomancer` | `img/enemies/v2/lava_geomancer_sheet.png` | **✅ DONE (NB3)** | Architekt Klatki Biom 2 — Geomanter Lawy (`768×256`, `3×1`) |
| **D** | `enemies` | `shadow_weaver` | `img/enemies/v2/shadow_weaver_sheet.png` | **✅ DONE (NB3)** | Architekt Klatki Biom 3 — Tkacz Mroku (`768×256`, `3×1`) |
| **D** | `enemies` | `forge_cagesmith` | `img/enemies/v2/forge_cagesmith_sheet.png` | **✅ DONE (NB3)** | Architekt Klatki Biom 4 — Kowal Zapór (`768×256`, `3×1`) |
| **D** | `enemies` | `field_custodian` | `img/enemies/v2/field_custodian_sheet.png` | **✅ DONE (NB3)** | Architekt Klatki Biom 5 — Kustosz Polowy (`768×256`, `3×1`) |
| **P4** | `enemies` | `apex_bloodhound` | `img/enemies/v2/apex_bloodhound_sheet.png` | **✅ DONE (NB3)** | Drapieżca Apex — Krwawy Ogar Pościgowy (`768×256`, `3×1`) |
| **P4** | `enemies` | `phantom_interceptor` | `img/enemies/v2/phantom_interceptor_sheet.png` | **✅ DONE (NB3)** | Drapieżca Apex — Widmowy Przechwytywacz (`768×256`, `3×1`) |

---

## 5. Planowane Funkcje Na Później (Backlog `v1.0.0+`)

- **Interaktywny Samouczek (Onboarding Tutorial):**
  - Krótkie, nieinwazyjne wprowadzenie dla nowych graczy (możliwe do pominięcia 1 klikiem lub wyłączenia w ustawieniach):
    1. Pierwsze kroki w Kryjówce (wybór broni, Manekin Treningowy, otwarcie 1. Portalu w Urządzeniu Map `[M]`).
    2. Podstawy walki (ruch `WASD`, przełączenie celowania `[C]`, Idealna Parada `[SPACJA]`, Mikstury `[H]` / `[Q]` / `[R]`).
    3. Pierwszy Klejnot i Łańcuchy Zaklęć `[L]`, Pierwszy Kamień Milowy w Drzewku `[T]` oraz pierwsze wykucie w Kuźni Kowala Ignisa `[F]`.
  - *(Zaplanowane do wdrożenia po zamknięciu patcha `v0.9.5`!)*


