# Horda Podziemi — Pełny Scenariusz Dialogów Kampanii (Plik do Edycji)

**Wersja dokumentu:** `v1.0` (Kampania: **Prolog + Akt I + Akt II + Endgame po Mapie 8 + Zapowiedź Aktów III–V**)  
**Oś fabularna:** Pościg za nieuchwytnym **Piotrkiem Sodolskim** — od zakurzonych katakumb Starego Podziemia, przez kosmiczny przekręt **Jarka Lichwały**, aż po **Wyłom Czasu** za **Arcyzegarmistrzem Kronosem**.  
**Status kodu:** Dokument projektowy do recenzji i swobodnej edycji przez autora (**bez modyfikacji `scripts/modules/horde_story.js`**).

> [!TIP]
> **Jak edytować ten plik?**  
> Każda scena ma stały blok metadanych:
> - **`ID`** — unikalny identyfikator sceny pod silnik (`horde_story.js`).
> - **`Trigger`** — dokładny moment odpalenia dialogu w grze (Kryjówka / Wejście na mapę / Przed Bossem / Po Bossie).
> - **`Cel (nextObjective)`** — tekst przypinany na pasku celu po zamknięciu dialogu (jeśli scena zmienia cel).
> - **`Kwestie`** — krótkie, dynamiczne linijki do górnej belki dialogowej (1–2 zdania na kwestię, żeby nie wybijać gracza z rytmu WASD!).
>
> Możesz śmiało zmieniać dowolny tekst w sekcjach **`Tekst`**, dopisywać żarty albo skracać kwestie — układ ID i Triggerów pozostanie gotowy do wpięcia 1:1 w kod!

---

## 1. Obsada i Status Portretów PNG (`Asset-First`)

Zgodnie z zasadą **Asset-First** każdy mówca ma przypisaną ścieżkę do portretu `256×256 PNG` (`img/portraits/`).  
Pozycje oznaczone **[GOTOWE]** leżą już na dysku; pozycje oznaczone **[BRAK PNG — DO WYGENEROWANIA]** wymagają dogenerowania przed wpięciem nowych scen w kodzie (zero zastępowania ikonami przedmiotów!).

| ID Mówcy | Nazwa w Grze | Tytuł / Rola | Kolor | Ścieżka Portretu (`256×256`) | Status Assetu |
|---|---|---|---|---|---|
| `hero` | **Łowca w Kapturze** | Ścigający Piotrka | `#4ade80` | `img/portraits/portrait_hero.png` | ✅ **GOTOWE** |
| `zdzislaw` | **Zdzisław z Nadarzyna** | Kupiec z Kryjówki | `#facc15` | `img/portraits/portrait_zdzislaw.png` | ✅ **GOTOWE** |
| `ignis` | **Kowal Ignis** | Mistrz Kuźni Dusz | `#f97316` | `img/portraits/portrait_ignis.png` | ✅ **GOTOWE** |
| `piotrek_echo` | **Echo Piotrka Sodolskiego** | Zbieg z Podziemi | `#fb923c` | `img/portraits/portrait_piotrek_echo.png` | ✅ **GOTOWE** |
| `narrator` | **Kronika Pościgu** | Narrator | `#c084fc` | `img/portraits/portrait_narrator.png` *(tymcz. `portrait_piotrek_echo.png`)* | ⏳ **OPCJONALNY NOWY PNG** |
| `skeleton_king` | **Król Szkieletów** | Władca Tronu Kości (Boss 1) | `#38bdf8` | `img/portraits/portrait_skeleton_king.png` | ✅ **GOTOWE** |
| `magma_colossus` | **Magmowy Kolos** | Strażnik Płonącej Otchłani (Boss 2) | `#fb923c` | `img/portraits/portrait_magma_colossus.png` | ❌ **BRAK PNG — DO WYGENEROWANIA** |
| `shadow_gargoyle` | **Cień Otchłani** | Gargulec Katedry Cienia (Boss 3) | `#d8b4fe` | `img/portraits/portrait_shadow_gargoyle.png` | ❌ **BRAK PNG — DO WYGENEROWANIA** |
| `forge_lord` | **Władca Kuźni** | Upadły Nadzorca Pieca (Boss 4) | `#f59e0b` | `img/portraits/portrait_forge_lord.png` | ❌ **BRAK PNG — DO WYGENEROWANIA** |
| `jarek_lichwala` | **Jarek Lichwała** | Kierownik UFO Lichwały (Boss 5) | `#22d3ee` | `img/portraits/portrait_ufo_lichwaly.png` | ❌ **BRAK PNG — DO WYGENEROWANIA** |
| `boruta` | **Książę Boruta** | Wielka Ropucha Moczaru (Boss 6) | `#84cc16` | `img/portraits/portrait_boruta.png` | ✅ **GOTOWE** |
| `marzanna` | **Marzanna** | Zamarznięta Pani Północy (Boss 7) | `#38bdf8` | `img/portraits/portrait_marzanna.png` | ✅ **GOTOWE** |
| `kronos` | **Arcyzegarmistrz Kronos** | Prezes Złotej Kancelarii Czasu (Boss 8) | `#fbbf24` | `img/portraits/portrait_kronos.png` | ✅ **GOTOWE** |

---

## 2. PROLOG I PRZYBYCIE DO KRYJÓWKI

### Scena P.1 — Cutscenka Prologu
- **ID:** `intro_piotrek_chase`
- **Trigger:** Pierwsze uruchomienie nowej kampanii / kliknięcie `🎬 Prolog` (`img/cutscenes/intro_piotrek.mp4` + fallback 3 slajdy)
- **Cel (`nextObjective`):** `Wybierz broń startową i zbadaj Kryjówkę Piotrka`

1. **Slajd 1 — `narrator` (Kronika Pościgu) — *I. Nieuchwytny Zbieg***  
   > Przez trzy dni i trzy noce goniłeś Piotrka Sodolskiego przez mroczne trakty i zapomniane ruiny. Za każdym razem znikał w kłębach dziwnego dymu, zostawiając po sobie jedynie kpiący śmiech i pusty kufel.
2. **Slajd 2 — `narrator` (Kronika Pościgu) — *II. Tajemnicza Kryjówka***  
   > Ostatni ślad zaprowadził Cię prosto do jego ukrytej Kryjówki. Piotrka już tu nie było, ale wokół wciąż żarzyły się dziwaczne urządzenia: mosiężne Astrolabium otwierające portale, rozpalona Kuźnia oraz podejrzany kupiec z Nadarzyna.
3. **Slajd 3 — `narrator` (Kronika Pościgu) — *III. Trop do Krainy Szkieletów***  
   > Na środku posadzki wciąż dymił krąg świeżego portalu, a wskazówka Astrolabium biła prosto na Tron Kości. Zgarnij broń ze stojaka i ruszaj za nim, zanim przeskoczy dalej!

---

### Scena P.2 — Pierwsze Słowa w Kryjówce
- **ID:** `hideout_arrival`
- **Trigger:** Kryjówka — natychmiast po wybraniu broni startowej (`starter_selected`)
- **Cel (`nextObjective`):** `Podejdź do Urządzenia do Map [M] i otwórz Portal do Tronu Kości`

1. **`hero` (Łowca w Kapturze):**  
   > Spóźniłem się o pół kroku... To na pewno melina Piotrka Sodolskiego. Tyle broni, skrzyń i run — przed czym on właściwie ucieka?
2. **`zdzislaw` (Zdzisław z Nadarzyna):**  
   > O, nowy klient! Jak gonisz Piotrka, to minutę temu wyleciał przez to mosiężne ustrojstwo na środku. Krzyczał coś o kościotrupach i nawet za wózek z towarem nie zapłacił!
3. **`ignis` (Kowal Ignis):**  
   > Jak chcesz go dopaść, najpierw zrób przegląd żelastwa przy mojej Kuźni. Zardzewiałym kijem nawet obsłudze parkingu w Nadarzynie nie podskoczysz.
4. **`hero` (Łowca w Kapturze):**  
   > Mosiężne Astrolabium wciąż trzyma jego koordynaty. Uruchamiam Urządzenie do Map `[M]` i lecę do Krainy Szkieletów!

---

## 3. AKT I — POŚCIG PRZEZ STARE PODZIEMIA (Mapy 1–5)

### 🦴 Mapa 1: Tron Kości (`Król Szkieletów`)

#### Scena 1.1 — Wejście na Mapę 1
- **ID:** `throne_of_bones_entry`
- **Trigger:** Wejście na Mapę 1 (`map_started`, `tier === 1`)
- **Cel (`nextObjective`):** `Przebij się przez hordę szkieletów i pokonaj Króla Szkieletów`

1. **`hero` (Łowca w Kapturze):**  
   > Wszędzie kości, kurz i świeże ślady buciorów. Piotrek przebiegł tędy pędem i rozbudził całą kryptę.
2. **`piotrek_echo` (Echo Piotrka Sodolskiego):**  
   > *„Zostawiłem Ci mały komitet powitalny, kolego! Jak przeżyjesz Króla Szkieletów, wpadnij na grilla w Płonącej Otchłani!”*

#### Scena 1.2 — Przed Bossem Mapy 1
- **ID:** `throne_of_bones_boss`
- **Trigger:** Pojawienie się Bossa Mapy 1 (`boss_spawned`, `SkeletonKing`)

1. **`skeleton_king` (Król Szkieletów):**  
   > Kolejny śmiertelnik depcze po moim tronie?! Tamten w płaszczu zwiał z moją najlepszą cięciwą — teraz zapłacisz za Was obu!
2. **`hero` (Łowca w Kapturze):**  
   > Więc Piotrek naprawdę tu był. Odsuń się, kupo gnatów, bo potrzebuję tego przejścia!

#### Scena 1.3 — Po Pokonaniu Bossa Mapy 1 (Arena / Wypadnięcie Tropu)
- **ID:** `throne_of_bones_boss_defeated`
- **Trigger:** Pokonanie `SkeletonKing` na Mapie 1 (`map_complete`, pierwsza wygrana T1)

1. **`hero` (Łowca w Kapturze):**  
   > Król posypał się jak domek z piszczeli. A pod koroną leży nadpalony bilet do Płonącej Otchłani...

#### Scena 1.4 — Kryjówka po Mapie 1
- **ID:** `throne_of_bones_cleared`
- **Trigger:** Powrót do Kryjówki po Mapie 1 (`hideout_entered`, `cleared[1]` i brak `cleared[2]`)
- **Cel (`nextObjective`):** `Otwórz Portal na Mapę 2: Płonąca Otchłań [M]`

1. **`zdzislaw` (Zdzisław z Nadarzyna):**  
   > Wróciłeś cały! Słyszałem, że zrobiłeś z Króla Szkieletów zupę na kościach. Astrolabium aż zagwizdało i złapało nowy trop Piotrka!
2. **`ignis` (Kowal Ignis):**  
   > Ślad bucha siarką i lawą — Twój zbieg wlazł do Płonącej Otchłani. Przekuj łupy z krypty, bo tamtejsze kamienie potrafią oddać.
3. **`hero` (Łowca w Kapturze):**  
   > Gorąco czy nie, nie dam mu ostygnąć. Otwieram portal na Mapę 2!

---

### 🔥 Mapa 2: Płonąca Otchłań (`Magmowy Kolos`)

#### Scena 2.1 — Wejście na Mapę 2
- **ID:** `burning_abyss_entry`
- **Trigger:** Wejście na Mapę 2 (`map_started`, `burning_abyss`)
- **Cel (`nextObjective`):** `Przetrwaj lawę i pokonaj Magmowego Kolosa`

1. **`hero` (Łowca w Kapturze):**  
   > Powietrze parzy w płuca, ale na bazalcie wciąż widać osmalony ślad podeszwy Piotrka.
2. **`piotrek_echo` (Echo Piotrka Sodolskiego):**  
   > *„Ciepło tu jak w piątek po wypłacie! Uważaj na wielkiego kamieniarza — trochę się zdenerwował, jak mu zgasiłem fajkę wodą z Nadarzyna.”*

#### Scena 2.2 — Przed Bossem Mapy 2
- **ID:** `burning_abyss_boss`
- **Trigger:** Pojawienie się Bossa Mapy 2 (`boss_spawned`, `MagmaColossus`) *(Wymaga `portrait_magma_colossus.png`)*

1. **`magma_colossus` (Magmowy Kolos):**  
   > TEN MAŁY ZŁODZIEJ ZABRAŁ MÓJ ŻAR I POWIEDZIAŁ, ŻE TO TY PODPISAŁEŚ ODBIÓR! ZGNIOTĘ CIĘ NA POPIÓŁ!
2. **`hero` (Łowca w Kapturze):**  
   > Znowu wystawił mnie na rachunek... Dobrze, to załatwimy tę reklamację po mojemu!

#### Scena 2.3 — Po Pokonaniu Bossa Mapy 2 (Arena)
- **ID:** `burning_abyss_boss_defeated`
- **Trigger:** Pokonanie `MagmaColossus` na Mapie 2 (`map_complete`, pierwsza wygrana T2)

1. **`hero` (Łowca w Kapturze):**  
   > Kolos pękł na pół, a z popiołu wystaje fioletowy strzęp habitu z Katedry Cienia. Piotrek leci coraz głębiej!

#### Scena 2.4 — Kryjówka po Mapie 2
- **ID:** `burning_abyss_cleared`
- **Trigger:** Powrót do Kryjówki po Mapie 2 (`hideout_entered`, `cleared[2]` i brak `cleared[3]`)
- **Cel (`nextObjective`):** `Otwórz Portal na Mapę 3: Katedra Cienia [M]`

1. **`ignis` (Kowal Ignis):**  
   > Ha! Rozbiłeś bazaltowego bydlaka, a żar z jego serca aż rozgrzał mój miech! Ale nie ciesz się za szybko — Piotrek wlazł do Katedry Cienia.
2. **`zdzislaw` (Zdzisław z Nadarzyna):**  
   > Tam grasują inkwizytorzy krwi i wariaci z cienia. Podobno nawet Misiek z Nadarzyna zostawił tam po ciemku pół utargu! Bierz mikstury i pilnuj pleców.
3. **`hero` (Łowca w Kapturze):**  
   > Jak Misiek tam wszedł i wyszedł, to ja też przejdę. Katedra Cienia jest następna!

---

### 🕯️ Mapa 3: Katedra Cienia (`Cień Otchłani`)

#### Scena 3.1 — Wejście na Mapę 3
- **ID:** `shadow_cathedral_entry`
- **Trigger:** Wejście na Mapę 3 (`map_started`, `shadow_cathedral`)
- **Cel (`nextObjective`):** `Rozbij kultystów krwi i pokonaj Cień Otchłani`

1. **`hero` (Łowca w Kapturze):**  
   > Fioletowy mrok i krwawe ołtarze... A na podłodze wciąż walają się puste zawiniątka po jakimś zielu z Nadarzyna.
2. **`piotrek_echo` (Echo Piotrka Sodolskiego):**  
   > *„Kultyści myśleli, że przyszedłem na mszę, a ja im tylko pożyczyłem klucz do Kuźni Dusz! Pobaw się z moim nowym pupilem z dzwonnicy!”*

#### Scena 3.2 — Przed Bossem Mapy 3
- **ID:** `shadow_cathedral_boss`
- **Trigger:** Pojawienie się Bossa Mapy 3 (`boss_spawned`, `ShadowGargoyle`) *(Wymaga `portrait_shadow_gargoyle.png`)*

1. **`shadow_gargoyle` (Cień Otchłani):**  
   > Kto śmie przerywać rytuał krwi?! Twój przyjaciel ukradł pieczęć z mojego ołtarza — Twoja dusza wyrówna stratę!
2. **`hero` (Łowca w Kapturze):**  
   > Piotrek nie jest moim przyjacielem, tylko moim celem. Złaź z tego cokołu, kamienny nietoperzu!

#### Scena 3.3 — Po Pokonaniu Bossa Mapy 3 (Arena)
- **ID:** `shadow_cathedral_boss_defeated`
- **Trigger:** Pokonanie `ShadowGargoyle` na Mapie 3 (`map_complete`, pierwsza wygrana T3)

1. **`hero` (Łowca w Kapturze):**  
   > Cień rozwiał się w pył. W pazurach gargulca został mosiężny klucz z wybitym napisem „KUŹNIA DUSZ — ZMIANA NOCNA”.

#### Scena 3.4 — Kryjówka po Mapie 3
- **ID:** `shadow_cathedral_cleared`
- **Trigger:** Powrót do Kryjówki po Mapie 3 (`hideout_entered`, `cleared[3]` i brak `cleared[4]`)
- **Cel (`nextObjective`):** `Otwórz Portal na Mapę 4: Kuźnia Dusz [M]`

1. **`ignis` (Kowal Ignis):**  
   > Czekaj... skąd masz ten stary klucz?! To pieczęć **Kuźni Dusz** — mojego dawnego pieca, zanim uciekłem tutaj przed korporacją piekielną!
2. **`zdzislaw` (Zdzisław z Nadarzyna):**  
   > Podobno teraz rządzi tam Twój stary brygadzista, Władca Kuźni, co nawet Tadka z Firmy zajeździł na nadgodzinach! A Piotrek właśnie tam pobiegł!
3. **`ignis` (Kowal Ignis):**  
   > Ten bezduszny golem z żelaza i ognia nikogo nie przepuści. Wyrównaj z nim rachunki, Łowco — i wyciągnij z niego, po co Piotrek tam polazł!

---

### ⚒️ Mapa 4: Kuźnia Dusz (`Władca Kuźni`)

#### Scena 4.1 — Wejście na Mapę 4
- **ID:** `forge_of_souls_entry`
- **Trigger:** Wejście na Mapę 4 (`map_started`, `forge_of_souls`)
- **Cel (`nextObjective`):** `Przebij się przez automaty dusz i pokonaj Władcę Kuźni`

1. **`hero` (Łowca w Kapturze):**  
   > Wielkie piece, kowadła i stalowy szczęk. Po co uciekinier pchałby się prosto do piekielnej huty?
2. **`piotrek_echo` (Echo Piotrka Sodolskiego):**  
   > *„Jak nie wiesz po co tu wpadłem, spójrz w górę! Władca Kuźni właśnie wykuł napęd pod mój prywatny transport na orbitę!”*

#### Scena 4.2 — Przed Bossem Mapy 4
- **ID:** `forge_of_souls_boss`
- **Trigger:** Pojawienie się Bossa Mapy 4 (`boss_spawned`, `Ignis` / Władca Kuźni) *(Wymaga `portrait_forge_lord.png`)*

1. **`forge_lord` (Władca Kuźni):**  
   > DEZERTER IGNIS PRZYSŁAŁ ZASTĘPSTWO?! TAMTEN PRZEBIEGŁY SZCZUR JUŻ WSIADŁ DO KAPSUŁY LICHWAŁY — TY SKOŃCZYSZ W PALENISKU!
2. **`hero` (Łowca w Kapturze):**  
   > Kapsuła Lichwały?! Zanim mnie stopisz, powiesz mi wszystko o tym transporcie na orbitę!

#### Scena 4.3 — Po Pokonaniu Bossa Mapy 4 (Arena)
- **ID:** `forge_of_souls_boss_defeated`
- **Trigger:** Pokonanie Władcy Kuźni na Mapie 4 (`map_complete`, pierwsza wygrana T4)

1. **`hero` (Łowca w Kapturze):**  
   > Piec zgasł! Na kowadle wciąż dymi karta pokładowa z podpisem: *„VIP Pass — Piotrek Sodolski, Kierunek: Orbita Lichwały”*!

#### Scena 4.4 — Kryjówka po Mapie 4
- **ID:** `forge_of_souls_cleared`
- **Trigger:** Powrót do Kryjówki po Mapie 4 (`hideout_entered`, `cleared[4]` i brak `cleared[5]`)
- **Cel (`nextObjective`):** `Otwórz Portal na Mapę 5: Orbita Lichwały [M] i zestrzel UFO!`

1. **`zdzislaw` (Zdzisław z Nadarzyna):**  
   > Panie Łowco, jaja jak berety! Piotrek nie uciekał na piechotę — on zamówił podwózkę **UFO Jarka Lichwały**!
2. **`ignis` (Kowal Ignis):**  
   > Mój dawny nadzorca gryzie żużel, a ten cwaniak próbuje zwiać w kosmos? Nie ma takiej opcji! Astrolabium wycelowało już prosto w pokład spodka.
3. **`hero` (Łowca w Kapturze):**  
   > Kosmiczny spodek, lasery i Jarek Lichwała... Czego jeszcze ten człowiek użyje, żeby nie oddać kasy? Lecę na Orbitę!

---

### 🛸 Mapa 5: Orbita Lichwały (`UFO Lichwały` / `Jarek Lichwała`)

#### Scena 5.1 — Wejście na Mapę 5
- **ID:** `ufo_orbit_entry`
- **Trigger:** Wejście na Mapę 5 (`map_started`, `ufo_orbit`)
- **Cel (`nextObjective`):** `Przetrwaj laserowe drony i zestrzel UFO Jarka Lichwały`

1. **`hero` (Łowca w Kapturze):**  
   > Stoję na pokładzie latającego spodka nad chmurami. Z tej puszki Piotrek już nigdzie dalej nie ucieknie!
2. **`piotrek_echo` (Echo Piotrka Sodolskiego):**  
   > *„Serio wlazłeś nawet tutaj?! Jarek, dawaj na pełny gaz i odpalaj lasery — dopłacę Ci w przyszłym kwartale!”*

#### Scena 5.2 — Przed Bossem Mapy 5 (Finał Aktu I)
- **ID:** `ufo_orbit_boss`
- **Trigger:** Pojawienie się Bossa Mapy 5 (`boss_spawned`, `UfoLichwaly`) *(Wymaga `portrait_ufo_lichwaly.png`)*

1. **`jarek_lichwala` (Jarek Lichwała):**  
   > Uwaga, pasażer na gapę! Ten spodek ma leasing premium, a Piotrek Sodolski wykupił kurs bez zwrotów — czas na dezintegrację orbitalną!
2. **`hero` (Łowca w Kapturze):**  
   > Zaraz zobaczymy, czy Twój leasing obejmuje gwarancję po zderzeniu z moją bronią, Jarku!

#### Scena 5.3 — Po Pokonaniu Bossa Mapy 5 (Katastrofa UFO!)
- **ID:** `ufo_orbit_boss_defeated`
- **Trigger:** Pokonanie `UfoLichwaly` na Mapie 5 (`map_complete`, pierwsza wygrana T5)

1. **`jarek_lichwala` (Jarek Lichwała):**  
   > MAYDAY, MAYDAY! Płoną silniki! Piotrek, Ty oszuście, wyrzuciłeś mnie z kapsuły i zabrałeś Czarną Skrzynkę!!
2. **`hero` (Łowca w Kapturze):**  
   > Spodek spada prosto w południowe mokradła... a Piotrek znowu katapultował się sekundę przede mną!

---

## 4. AKT II — „SPADEK PO LICHWALE” (Mapy 6–8)

### 🐸 Mapa 6: Topielisko Zarazy (`Książę Boruta`)

#### Scena 6.1 — Kryjówka po Mapie 5 (Otwarcie Aktu II)
- **ID:** `act2_intro_after_ufo`
- **Trigger:** Powrót do Kryjówki po pokonaniu UFO Lichwały (`hideout_entered`, `cleared[5]` i brak `PrinceBoruta`)
- **Cel (`nextObjective`):** `Otwórz Portal na Mapę 6: Topielisko Zarazy [M] i dopadnij Księcia Borutę`

1. **`zdzislaw` (Zdzisław z Nadarzyna):**  
   > Panie kochany, katastrofa i interes życia! Spodek Jarka Lichwały rąbnął w Topielisko za Nadarzynem — a Piotrek Sodolski skoczył na spadochronie prosto w szuwary z jego Czarną Skrzynką!
2. **`ignis` (Kowal Ignis):**  
   > Gorzej: kosmiczne paliwo wyciekło do bajora i obudziło **Księcia Borutę**. Ropucha pędzi już na nim bursztynowy zacier, a na wraku wiszą złote pieczęcie jakiegoś Syndykatu!
3. **`hero` (Łowca w Kapturze):**  
   > Jeśli Piotrek szuka czegoś w tej Czarnej Skrzynce, to muszę ją mieć pierwszy. Ruszam na pomosty Topieliska!

#### Scena 6.2 — Wejście na Mapę 6
- **ID:** `act2_mire_entry`
- **Trigger:** Wejście na Mapę 6 (`map_started`, `amber_plague_mire`)
- **Cel (`nextObjective`):** `Trzymaj się pomostów, rozbijaj bulwy i pokonaj Księcia Borutę`

1. **`hero` (Łowca w Kapturze):**  
   > Smród zgniłego torfu, kwaśnego paliwa i dymiący wrak UFO w krzakach. Błotne ślady Piotrka biegną prosto przez stare pomosty.
2. **`piotrek_echo` (Echo Piotrka Sodolskiego):**  
   > *„Cześć, Łowco! Wyciągnąłem już z Czarnej Skrzynki, kto tak naprawdę ciągnie za sznurki — resztę danych zostawiłem w brzuchu tej wielkiej żaby. Smacznego!”*

#### Scena 6.3 — Przed Bossem Mapy 6
- **ID:** `act2_mire_boss`
- **Trigger:** Pojawienie się Bossa Mapy 6 (`boss_spawned`, `PrinceBoruta`)

1. **`boruta` (Książę Boruta):**  
   > Kum-kum, śmiertelniku! Spodek spadł na moje błoto, a ten Twój uciekinier zostawił w zastaw mój reaktor i zniknął na Północ! Spłacisz za niego w mięsie!
2. **`hero` (Łowca w Kapturze):**  
   > Paskudna ropucha z halabardą... Zostaw ten reaktor i wypluj prawdę o Piotrku!

#### Scena 6.4 — Po Pokonaniu Bossa Mapy 6 (Arena)
- **ID:** `act2_mire_boss_defeated`
- **Trigger:** Pokonanie `PrinceBoruta` na Mapie 6 (`map_complete`, pierwsza wygrana T6)

1. **`hero` (Łowca w Kapturze):**  
   > Boruta padł, a z błota wyciągam osmoloną Czarną Skrzynkę UFO. Zaraz zobaczymy, przed kim tak naprawdę ucieka Piotrek Sodolski...

---

### ❄️ Mapa 7: Bastion Wiecznego Szronu (`Marzanna`)

#### Scena 7.1 — Kryjówka po Mapie 6
- **ID:** `act2_after_boruta`
- **Trigger:** Powrót do Kryjówki po pokonaniu Księcia Boruty (`hideout_entered`, `PrinceBoruta > 0` i brak `MarzannaNorth`)
- **Cel (`nextObjective`):** `Otwórz Portal na Mapę 7: Bastion Wiecznego Szronu [M] i pokonaj Marzannę`

1. **`zdzislaw` (Zdzisław z Nadarzyna):**  
   > O żesz w mordę... Jarek Lichwała był na leasingu za 4000 dusz miesięcznie, a gwarantem kredytu była **Marzanna**! I zgadnij kto podrobił na tej umowie swój podpis i przejął dług?!
2. **`ignis` (Kowal Ignis):**  
   > Piotrek Sodolski! Ten wariat zwiał do Bastionu Wiecznego Szronu, żeby wyzerować swój rejestr u Pani Północy. Przynieś mi stamtąd Odłamek Wiecznego Szronu — i pamiętaj o rozpalaniu koksowników!
3. **`hero` (Łowca w Kapturze):**  
   > Wszystko zaczyna składać się w jedną bezczelną całość. Czas stopić lód Marzanny i dopaść Piotrka na gorącym uczynku!

#### Scena 7.2 — Wejście na Mapę 7
- **ID:** `act2_frost_entry`
- **Trigger:** Wejście na Mapę 7 (`map_started`, `eternal_frost_bastion`)
- **Cel (`nextObjective`):** `Rozpalaj koksowniki ciepła, używaj pryzmatów i pokonaj Marzannę`

1. **`hero` (Łowca w Kapturze):**  
   > Mróz ścina oddech, a lód aż dzwoni pod butem. Kto normalny chowa się w lodowcu bez czapki?
2. **`piotrek_echo` (Echo Piotrka Sodolskiego):**  
   > *„Brrr! Obiecałem Marzannie, że załatwię jej zakaz topienia słomianych kukieł w marcu, a ona wpuściła mnie wyżej! Rozpalaj koksowniki, bo zamarzniesz jak wódka w locie!”*

#### Scena 7.3 — Przed Bossem Mapy 7
- **ID:** `act2_frost_boss`
- **Trigger:** Pojawienie się Bossa Mapy 7 (`boss_spawned`, `MarzannaNorth`)

1. **`marzanna` (Marzanna):**  
   > Ludzie topili mnie przez wieki, aż Wasz zbieg przyniósł mi wieczny 20 marca w księdze czasu. Zgaście koksowniki — niech nadejdzie Absolutne Zero!
2. **`hero` (Łowca w Kapturze):**  
   > Wiosna i tak przyjdzie, Marzanno — razem z moją bronią na Twoich pryzmatach!

#### Scena 7.4 — Po Pokonaniu Bossa Mapy 7 (Arena)
- **ID:** `act2_frost_boss_defeated`
- **Trigger:** Pokonanie `MarzannaNorth` na Mapie 7 (`map_complete`, pierwsza wygrana T7)

1. **`hero` (Łowca w Kapturze):**  
   > Lód pękł! W rozbitej koronie Marzanny tkwi ciężki Złoty Klucz Zegarowy... a z drugiej strony brzęczy głos samego Piotrka!

---

### ⏳ Mapa 8: Złota Kancelaria Czasu (`Arcyzegarmistrz Kronos` — Finał v1.0)

#### Scena 8.1 — Kryjówka po Mapie 7
- **ID:** `act2_after_marzanna`
- **Trigger:** Powrót do Kryjówki po pokonaniu Marzanny (`hideout_entered`, `MarzannaNorth > 0` i brak `ArchWatchmakerKronos`)
- **Cel (`nextObjective`):** `Otwórz Portal na Mapę 8: Złota Kancelaria Czasu [M] i stań przed Kronosem`

1. **`zdzislaw` (Zdzisław z Nadarzyna):**  
   > O MATKO BOSKA NADARZYŃSKA! Ten klucz ma lakową pieczęć **Złotej Kancelarii Czasu**! Tam urzęduje sam **Arcyzegarmistrz Kronos** — gość cofa zegar wszystkich map i wciąż trzyma mój zaległy rachunek z 1410 roku!
2. **`ignis` (Kowal Ignis):**  
   > To stamtąd Tadek z Firmy rzucił posadę przez nadgodziny! A nasz Piotrek najwyraźniej wlazł prosto do gabinetu Prezesa Czasu, żeby skasować własną kartotekę!
3. **`piotrek_echo` (Echo Piotrka Sodolskiego):**  
   > *„No dobra, przyznam się! Ja tylko nie zapłaciłem raty u Prezesa Czasu, a teraz Kronos chce zamknąć cały wszechświat na inwentaryzację! Powodzenia z Audytorami, Łowco!”*
4. **`hero` (Łowca w Kapturze):**  
   > Koniec żartów. Rozliczę Złotą Kancelarię co do ostatniej sekundy i wreszcie wyciągnę Piotrka za kołnierz!

#### Scena 8.2 — Wejście na Mapę 8
- **ID:** `act2_chancery_entry`
- **Trigger:** Wejście na Mapę 8 (`map_started`, `golden_chancery_of_time`)
- **Cel (`nextObjective`):** `Przebij się przez Zębatki, używaj Klepsydr i pokonaj Arcyzegarmistrza Kronosa`

1. **`kronos` (Arcyzegarmistrz Kronos):**  
   > Witamy w Złotej Kancelarii Czasu, Panie Łowco. Pański bilans godzin dobiegł końca, a dłużnik Piotrek Sodolski znajduje się pod ścisłą ochroną egzekucyjną.
2. **`hero` (Łowca w Kapturze):**  
   > Złoty marmur, obracające się koła i piasek lecący w górę... Zaraz poprzestawiam Ci ten zegarek, Prezesie!

#### Scena 8.3 — Przed Bossem Mapy 8
- **ID:** `act2_chancery_boss`
- **Trigger:** Pojawienie się Bossa Mapy 8 (`boss_spawned`, `ArchWatchmakerKronos`)

1. **`kronos` (Arcyzegarmistrz Kronos):**  
   > Nikt nie zabiera mojego najlepszego dłużnika bez spłaty odsetek! Złote Zębatki cofną moje rany, a gdy wybije północ — CZAS STANIE W MIEJSCU!
2. **`hero` (Łowca w Kapturze):**  
   > Czas na ostateczny audyt, Kronosie — oddawaj Piotrka!

#### Scena 8.4 — Finałowy Cliffhanger na Arenie po Pokonaniu Kronosa!
- **ID:** `act2_kronos_defeated_cliffhanger`
- **Trigger:** Pierwsze pokonanie `ArchWatchmakerKronos` na Mapie 8 (`map_complete`, pierwsza wygrana T8)

1. **`kronos` (Arcyzegarmistrz Kronos):**  
   > Niemożliwe... Moje zębatki... bilans się nie spina! Strzeż się, Łowco — ten zegar trzymał w ryzach coś znacznie gorszego niż moje długi!
2. **`piotrek_echo` (Echo Piotrka Sodolskiego):**  
   > *„Dzięki za rozwalenie sejfu, kolego!! Właśnie na to czekałem — Wyłom Czasu jest mój! Jak chcesz mnie złapać, szukaj sygnału w głębszych erach!”*
3. **`hero` (Łowca w Kapturze):**  
   > NIE! Piotrek wskoczył prosto w rozrywający się Wyłom Czasu — a wir wciągnął resztki zegara głębiej w nieznane akty podziemi!

#### Scena 8.5 — Epilog w Kryjówce po Mapie 8 (Koniec Kampanii v1.0 & Start Endgame)
- **ID:** `act2_epilogue_after_kronos`
- **Trigger:** Powrót do Kryjówki po pokonaniu Kronosa (`hideout_entered`, `ArchWatchmakerKronos > 0`)
- **Cel (`nextObjective`):** `Kampania Akt I–II ukończona! Śledź sygnał Piotrka na wyższych Poziomach Map i szykuj się na Akt III!`

1. **`zdzislaw` (Zdzisław z Nadarzyna):**  
   > NIEMOŻLIWE!! Zegar stanął, a Ty wróciłeś z trofeum samego Kronosa! Nawet Tadek z Firmy i Misiek z Nadarzyna klaskali jak szaleni — a Twoje złoto... bezpiecznie przechowałem w moim wózku!
2. **`ignis` (Kowal Ignis):**  
   > Wszystkie osiem tarcz wisi na filarach Kryjówki! Ale patrz na Astrolabium — pęknięty Wyłom Czasu wypluł trzy nowe, dalekie współrzędne. Piotrek uciekł jeszcze głębiej, tam gdzie nie sięgała nawet Kancelaria.
3. **`hero` (Łowca w Kapturze):**  
   > Dopadnę go choćby na końcu wszystkich aktów. Do czasu otwarcia drogi do Aktu III szlifuję ekwipunek, Style Broni i wyższe Poziomy Map — zegar Piotrka wciąż tyka!

---

## 5. ENDGAME PO MAPIE 8 — ROTUJĄCE DIALOGI PĘTLI EXPEDYCJI (Przed Aktem III)

Krótkie, losowo rotujące wstawki po pokonaniu Kronosa, aby powtarzalne farmienie Map T8+, Przeklętych Modyfikatorów, Klejnotów i 4. Stylów Broni miało żywy klimat pościgu za Piotrkiem.

### 5A. Rotacja w Kryjówce (4 sceny, odpalane losowo/cyklicznie przy powrocie z mapy w Endgame)

#### Endgame Kryjówka #1
- **ID:** `endgame_hideout_rot_1`
- **Trigger:** Powrót do Kryjówki po wygranej mapie (`ArchWatchmakerKronos > 0`, rotacja 1/4)
1. **`zdzislaw` (Zdzisław z Nadarzyna):**  
   > Astrolabium znowu piknęło! Słaby sygnał Piotrka przeleciał przez jakąś starą fakturę z Aktu III — na pewno zostawił tam długi i parę Unikatów!
2. **`hero` (Łowca w Kapturze):**  
   > Niech gromadzi skarby, ile wlezie. Wszystko i tak wróci do mojej skrzyni.

#### Endgame Kryjówka #2
- **ID:** `endgame_hideout_rot_2`
- **Trigger:** Powrót do Kryjówki po wygranej mapie (`ArchWatchmakerKronos > 0`, rotacja 2/4)
1. **`ignis` (Kowal Ignis):**  
   > Tadek z Firmy podrzuca mi coraz dziwniejszy złom z Wyłomu Czasu. Przetop go na Żar Ignisa i wypróbuj czwarty Styl Broni — w Akcie III zwykłe cięcia nie wystarczą!
2. **`hero` (Łowca w Kapturze):**  
   > Piec płonie, a Drzewko aż prosi się o testy. Daj mi jeszcze parę map!

#### Endgame Kryjówka #3
- **ID:** `endgame_hideout_rot_3`
- **Trigger:** Powrót do Kryjówki po wygranej mapie (`ArchWatchmakerKronos > 0`, rotacja 3/4)
1. **`zdzislaw` (Zdzisław z Nadarzyna):**  
   > Misiek z Nadarzyna zarzeka się, że widział cień Piotrka na Przeklętej Mapie, jak pakował do plecaka Kastety THC i sygnet Korisa. Przeklęte modyfikatory przyciągają jego echo jak magnes!
2. **`hero` (Łowca w Kapturze):**  
   > Czyli im cięższe mody wrzucę do Astrolabium, tym szybciej namierzymy Wyłom. Pasuje mi taki układ.

#### Endgame Kryjówka #4
- **ID:** `endgame_hideout_rot_4`
- **Trigger:** Powrót do Kryjówki po wygranej mapie (`ArchWatchmakerKronos > 0`, rotacja 4/4)
1. **`ignis` (Kowal Ignis):**  
   > Pamiętasz jak Król Obszczymurów przegrał własną koronę o zakład z Piotrkiem? Ponoć dalej po drugiej stronie Wyłomu siedzi jeszcze większa banda dłużników!
2. **`zdzislaw` (Zdzisław z Nadarzyna):**  
   > Dopóki nie otworzymy bramy do Aktu III, trzaskaj Pieczęcie Atlasu i kręć Hazard u mnie — złoto w podziemiach samo się nie wyda!

### 5B. Rotacja na Powtarzalnych Mapach (2 szybkie sceny przy starcie mapy w Endgame)

#### Endgame Mapa #1
- **ID:** `endgame_map_rot_1`
- **Trigger:** Wejście na powtarzalną mapę w Endgame (`ArchWatchmakerKronos > 0`, co kilka map, rotacja 1/2)
1. **`piotrek_echo` (Echo Piotrka Sodolskiego):**  
   > *„Słyszysz ten szum w Wyłomie, Łowco? Podbijaj Poziom Mapy wyżej — może wtedy w końcu złapiesz mój sygnał z Aktu III!”*
2. **`hero` (Łowca w Kapturze):**  
   > Złapię nie tylko sygnał, ale i Ciebie, Sodolski. Do roboty!

#### Endgame Mapa #2
- **ID:** `endgame_map_rot_2`
- **Trigger:** Wejście na powtarzalną mapę w Endgame (`ArchWatchmakerKronos > 0`, co kilka map, rotacja 2/2)
1. **`hero` (Łowca w Kapturze):**  
   > Kolejna pętla w ruinach, ale rezonans Wyłomu jest tu silniejszy niż przed chwilą. Każdy boss przybliża mnie do przejścia za Piotrkiem!

---

## 6. ZARYS FABULARNY AKTÓW III, IV i V (Dalszy Pościg za Piotrkiem Sodolskim)

> [!NOTE]
> Poniższe 3 akapity to kanoniczna mapa drogowa dla przyszłych ekspansji po `v1.0` — utrzymująca ton dark-fantasy pomieszany z kultową polską satyrą projektu.

### Akt III — „Księga Długów z Nadarzyna” *(Biomy 9–11)*
Wyłom Czasu otwarty po upadku Kronosa przerzuca Łowcę do **Starego Archiwum Podziemi i Zalanego Miasta Cegielni** — miejsca, w którym narodziły się wszystkie weksle, korporacyjne klątwy i legendy o **Tadku z Firmy** oraz **Królu Obszczymurów**. Okazuje się, że **Piotrek Sodolski** nie uciekał bez celu: z pomocą wykradzionej Czarnej Skrzynki wykupuje stare długi najgroźniejszych bossów podziemi, budując własną armię niewypłacalnych dłużników. W finale Aktu III Łowca przebija się przez **Piekielny Urząd Skarbowy Podziemi**, pokonuje **Wielkiego Komornika Otchłani**, a Piotrek — z plecakiem pełnym starożytnych pieczęci — wymyka się o włos w stronę pradawnych puszcz i kurhanów.

### Akt IV — „Echa Pierwszej Kuźni” *(Biomy 12–14)*
Trop prowadzi głębiej w **Krainę Przodków i Rozbitej Stali**, gdzie czas płynie wstecz, a bohaterowie sprzed lat — młody **Kowal Ignis**, szalony alchemik **Koris** oraz nieuchwytny **Misiek z Nadarzyna** — niegdyś sami szukali serca podziemi. Piotrek Sodolski próbuje przekuć rozbity mechanizm Kronosa w klucz do **Pierwotnego Astrolabium**, budząc pradawnych Tytanów Żywiołów i zmuszając Łowcę do stanięcia twarzą w twarz z mrocznymi odbiciami własnych sojuszników. Po zwycięstwie nad **Pierwotnym Koryfeuszem Żaru** okazuje się, dlaczego Piotrek był tak szybki i nieuchwytny: od początku dysponował drugim, pękniętym **Sercem Astrolabium**, które kawałek po kawałku wysysa moc z kolejnych krain.

### Akt V — „Rdzeń Wiecznego Astrolabium” *(Biomy 15–16 — Wielki Finał Pościgu)*
Ostatnia pogoń wkracza do **Sanktuarium Zero** — wirującego wymiaru pomiędzy wszystkimi mapami, w którym zbiegają się nici każdej zbadanej krainy od Tronu Kości po Złotą Kancelarię. Zdeterminowany **Piotrek Sodolski** próbuje zresetować cały Atlas Podziemi, by wymazać swój dług, zyskać nieśmiertelność i przejąć władzę nad każdą hordą. W dwuetapowym finale Łowca dogania wreszcie samego **Piotrka Sodolskiego (Prawdziwą Formę)** — pojedynek to dynamiczny wyścig przez zmieniające się areny wszystkich poprzednich biomów, aż prawda wychodzi na jaw: Piotrka od początku ścigał nie tylko Łowca, lecz sam **Pierwotny Cień Atlasu**, a pokonanie obu zamyka wielką pogoń... albo zamienia Kryjówkę w prawdziwe centrum wolnego Atlasu z samym Piotrkiem siedzącym potulnie przy ognisku obok Zdzisława!

---

## 7. Audyt Asset-First — Nowe Portrety do Wygenerowania (Przed Wpięciem w JS)

Aby w 100% utrzymać zasadę **Zero Geometrii & Asset-First** (i nie zastępować twarzy bossów ikonami przedmiotów!), poniższe brakujące portrety `256×256 PNG (RGBA)` warto dogenerować przed rozszerzeniem `scripts/modules/horde_story.js`:

1. **`img/portraits/portrait_magma_colossus.png`** *(Priorytet Akt I)*  
   Popiersie 3/4 **Magmowego Kolosa** (pęknięta bazaltowa głowa z płynącą magmą w szczelinach, żarzące się oczy lawy, naramienniki z wulkanicznej skały).
2. **`img/portraits/portrait_shadow_gargoyle.png`** *(Priorytet Akt I)*  
   Popiersie 3/4 **Cienia Otchłani** (mroczny gotycki gargulec z pękniętymi rogami, ametystowo-szkarłatne oczy, strzęp purpurowego sztandaru Katedry Cienia).
3. **`img/portraits/portrait_forge_lord.png`** *(Priorytet Akt I)*  
   Popiersie 3/4 **Władcy Kuźni** (monumentalny hełm hutniczy z kratą zamiast wizjera, za którą bucha biały żar pieca, ciężkie zębate naramienniki ze spalonej stali — wyraźnie różny od przyjaznego Kowala Ignisa!).
4. **`img/portraits/portrait_ufo_lichwaly.png`** *(Priorytet Akt I)*  
   Popiersie 3/4 **Jarka Lichwały** (kosmiczny cwaniak/kierownik regionalny w hełmie/goglach pilota UFO z cyjanowym wizjerem, złoty łańcuch i cyniczny uśmiech na tle neonowego kokpitu).
5. **`img/portraits/portrait_narrator.png`** *(Opcjonalny — ulepszenie Prologu)*  
   Otwarta gotycka księga kronik w okuciu z mosiądzu i fioletową pieczęcią lakową, żeby narrator nie dzielił portretu z `piotrek_echo`.
6. *(Przyszłość: Akt III–V)* **`portrait_tadek.png`**, **`portrait_misiek.png`**, **`portrait_piotrek_real.png`** (prawdziwa twarz Piotrka Sodolskiego bez dymu iluzji!).
