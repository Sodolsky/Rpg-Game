# HANDOFF_PATCH.md — Instrukcja Techniczna Mega-Patcha RPG Game

Data utworzenia: 2026-09-07.
Status realizacji: Fazy 1 i 2 ukończone; pełny zestaw 44/44 testów przechodzi pomyślnie (`npm test`).

---

## 📌 1. Informacje Wstępne i Kontekst dla Nowego Agenta

Użytkownik zlecił realizację największego dotychczasowego patcha w grze. Prace mają być wykonywane **FAZAMI**, a niniejszy dokument stanowi precyzyjną, modularną specyfikację techniczną.

### Główne Pliki Projektu:
- `scripts/app.js`: Monolityczny rdzeń gry (Player, Monster, Walka, Kuźnia, Sklep, Astrologia, Czary).
- `scripts/affixes.js`: Moduł czystych reguł afiksów (CommonJS / Browser).
- `scripts/dungeon_map.js`: Proceduralna mapa w stylu Slay the Spire, eventy, obozowiska, kramik.
- `index.html`: Struktura DOM gry, modale, paski akcji, kontenery walki.
- `style.css`: Style interfejsu, animacje CSS, flyouty obrażeń, responsywność.
- `tests/*.test.cjs`: Zestawy testów jednostkowych Node.js (`npm test`).

### Zasady Nienaruszalne (Critical Constraints):
1. **Zero regresji**: Po każdej fazie `npm test` musi raportować 100% zielonych testów (30/30).
2. **Zachowanie humoru**: Wszystkie customowe tytuły gracza ("Kasteta THC", "Jarka Lichwały", "Tadka z Firmy", "Miśka z Nadarzyna", "Korisa Starego", "Twojego taty", "Obszczymura", "Denata" itd.) muszą bezwzględnie pozostać w kodzie.
3. **Kompatybilność zapisu**: Wszystkie zmiany w `save()` i `load()` w `scripts/app.js` muszą bezpiecznie obsługiwać starsze stany z `localStorage` bez rzucania wyjątków.

---

## 🛠️ 2. Specyfikacja Fazy po Fazie

---

### 🟢 FAZA 1: Pasek Walki, UI, Blok i Audio — [STATUS: UKOŃCZONE & PRZETESTOWANE]

#### 1.1. Jeden Zunifikowany Pasek Walki (Koniec z Podmenu Magii!)
- **Lokalizacja**: `index.html` (sekcja `.ataki` wokół linii 135-185), `scripts/app.js` (`Player.prototype.AtakMagiczny`, `BackArrow`, `keydown`).
- **Implementacja**:
  - Całkowicie usuwamy logikę przełączania trybów `MagicOrAstrologySelected`, animacje `FadeOutandIn`, przycisk `#Back` oraz dynamiczne pokazywanie/ukrywanie `#AkcjaBlokWMenuMagii`.
  - Pasek walki `.ataki` ma stałe, niezmienne 6 przycisków w jednej poziomej linii:
    1. `#AtakMieczem`: Atak Bronią (`Spacja`).
    2. `#SlotCzar1`: Czar Przypięty 1 (Klawisz `1`).
    3. `#SlotCzar2`: Czar Przypięty 2 (Klawisz `2`).
    4. `#SlotCzar3`: Czar Przypięty 3 (Klawisz `3`).
    5. `#AtakBlok`: Blok Tarczą (Klawisz `B`).
    6. `#AtakPotka`: Mikstura Zdrowia (Klawisz `H`).
  - **Sloty czarów**:
    - Odczytują przypięte zaklęcia z `Spell.PinnedSpells[0..2]`.
    - Posiadają plakietkę z kosztem many w rogu (np. `12 🔷`).
    - Jeśli gracz ma mniej many niż koszt czaru: ikona dostaje klasę `.no-mana` (`filter: grayscale(0.85) opacity(0.6)`), a kliknięcie wywołuje `showCombatEffect("BRAK MANY!", "status")`.
    - Przypięcie i odpięcie w modalu czarów natychmiast odświeża te 3 sloty.
  - **Klawisze**:
    - W `window.addEventListener("keydown")` klawisze `1`, `2`, `3` wywołują rzucenie odpowiednio Czaru 1, 2, 3. Przełączanie celu wroga (w walkach z wieloma mobami) przenieść na `Tab` lub bezpośrednie kliknięcie w kartę potwora.

#### 1.2. Blok Tarczą i Poprawka Flyoutu
- **Lokalizacja**: `scripts/app.js` (linie 6860-6872, 7054-7060), `style.css` (`.player-floating`, `@keyframes FloatDmgBurst`).
- **Implementacja**:
  - W `walka()` wyliczamy dokładnie: `const blockedDmg = beforeBlock - incomingDamage`.
  - Komunikat flyoutu gracza: `spawnDamageNumber("player", "🛡️ ZABLOKOWANO " + blockedDmg + " DMG (Otrzymano: " + incomingDamage + ")", "crit")`.
  - W `style.css`: zmieniamy pozycjonowanie `.player-floating` tak, aby animacja nie wychodziła poza górną krawędź ekranu i nie wywoływała scrollbara (`overflow: hidden` na sekcjach nadrzędnych, pozycjonowanie wewnątrz ramki awatara).

#### 1.3. Podmiana Dźwięku Cięcia Miecza
- **Lokalizacja**: `index.html:848`, `scripts/app.js:6655`.
- **Implementacja**:
  - Usuwamy `img/audio/metal_clash.ogg`.
  - Podpinamy `Sounds and Sprites/kenney_rpg_audio/Audio/knifeSlice.ogg` (lub kopiujemy do `img/audio/sword_slice.ogg`).
  - Dźwięk w `walka()` ma być czystym, miękkim cięciem stali, a nie metalicznym brzękiem.

#### 1.4. Generator Nazw Kosturów
- **Lokalizacja**: `scripts/app.js` (dodanie `const tytułystaff = [...]`, linie 3090-3111).
- **Implementacja**:
  - Odpinamy `Staff` od `tytułymiecz`.
  - Dodajemy `tytułystaff` z polską odmianą i zachowaniem stylu humoru:
    - Common: "Sękaty", "Nowicjusza", "Włóczęgi", "Zjeba", "Obszczymura", "Denata", "Guślarza".
    - Rare: "Mistyczny", "Zaklinacza", "Ognisty", "Twojego taty", "Runiczny", "Adepta".
    - Epic: "Pradawny", "Arcymaga", "Piekielny", "Miśka z Nadarzyna", "Korisa", "Dusz".
    - Legendary: "Astralny", "Kasteta THC", "Jarka Lichwały", "Tadka z Firmy", "Gwiazd".

#### 1.5. Licznik Yangów w Sklepie
- **Lokalizacja**: `index.html` (`#shop-modal .dungeon-modal-header`), `scripts/app.js` (`Shop.prototype.openshop`, `RefreshShopForGold`, `handleDropAction`).
- **Implementacja**:
  - Dodanie stałego elementu `#shop-modal-gold` z ikoną monet.
  - Automatyczna aktualizacja stanu złota przy otwarciu, odświeżeniu, zakupie i sprzedaży PPM.

---

### 🟢 FAZA 2: System Consumables, Skrzynie Skarbów i Kramik

**[STATUS: UKOŃCZONE & PRZETESTOWANE]**

#### 2.1. Dedykowany Pas Alchemiczny i 10 Mikstur Taktycznych
- **Lokalizacja**: `index.html`, `scripts/app.js`, `style.css`.
- **Implementacja**:
  - Dodanie obiektu `playerPotionBelt = [slot1, slot2]` (rozszerzalne do 3–4).
  - Wyświetlenie 2 slotów pasa w ekwipunku oraz 2 slotów na pasku walki (skróty klawiszowe `4` i `5`).
  - Implementacja klasy `ConsumablePotion`:
    1. *Eliksir Berserka*: +30% Ataku, +15% Krytyka na tę walkę, +10% otrzymywanego DMG.
    2. *Mikstura Czystego Eteru*: 100% Many, -50% kosztu czarów na 3 tury.
    3. *Oczyszczające Panaceum*: Zdejmuje Podpalenie, Truciznę, Klątwy, +2 tury niewrażliwości.
    4. *Wyciąg z Kamiennej Skóry*: Tarcza 45–90 DMG + Perfekcyjny Blok (0 DMG) na 1 cios.
    5. *Płynny Ogień Alchemika*: Granat 40 DMG wszystkim wrogom + podpalenie na 3 tury (18 DMG/t).
    6. *Ekstrakt z Wilczego Jadu*: 3 kolejne ciosy nakładają max 5 stosów trucizny i -15% ataku wroga.
    7. *Klepsydra Pustki*: Daje natychmiast 1 dodatkową turę akcji bez kontry wroga.
    8. *Fiolka Złotej Fortuny*: +75% Yangów z walki, podwójna szansa na rzadki drop.
    9. *Eliksir Lustrzanego Odbicia*: Odbija 50% otrzymanych obrażeń przez 2 tury.
    10. *Krople Życia Feniksa*: Jednorazowy cheat-death w walce – ożywia z 45% Max HP.

#### 2.2. Prawdziwy Drop ze Skrzyni Skarbów
- **Lokalizacja**: `scripts/app.js` (`TreasureChestModal`).
- **Implementacja**:
  - Rezygnacja z wyboru 3 kart.
  - Kliknięcie skrzyni generuje jednoczesny zestaw łupów: Sakiewka Yangów + Wykuty Rynsztunek (z pre-ulepszeniem i pełnym tooltipem Tippy z porównaniem) + Fiolka Taktyczna / Relikt.
  - Przycisk *"ZGÓRNIJ ŁUPY ➜"* zamyka modal i transferuje wszystko do ekwipunku.

#### 2.3. Kramik Wędrownego Kupca
- **Lokalizacja**: `scripts/app.js` (`node.type === "merchant"`), `scripts/dungeon_map.js`.
- **Implementacja**:
  - Modularne pre-ulepszenia towaru: `+1..+2` (piętra 1-2), `+2..+3` (3-5), `+3..+5` (6+).
  - Półka z nowymi miksturami taktycznymi.
  - Zbalansowana dostępność rzadkości (Common+, Rare+, Epiki).

#### 2.4. Żniwo Dusz & Obrażenia Naładowania
- **Lokalizacja**: `scripts/app.js`, `scripts/affixes.js`.
- **Implementacja**:
  - *Żniwo Dusz*: Odpięcie od paska `weaponCharge` – czysty proc 20% szansy na 15% wyssania życia przy ciosie.
  - *Obrażenia Naładowania*: Przemianowanie na `Obrażenia Ciosu Enchantu (co 3. uderzenie miecza)`.

---

### 🟠 FAZA 3: Rework Rozwoju (Potki, Magia, Astrologia, Kuźnia, Afiksy)

**[STATUS: OCZEKUJE NA ZATWIERDZENIE]**

#### 3.0. Poprawka Błędu Kropli Życia Feniksa
- **Lokalizacja**: `scripts/app.js` (`ConsumablePotion`, `affixPlayerDamage`, reset i zapis stanu walki).
- **Implementacja**:
  - Naprawić zgłoszony błąd, przez który efekt *Kropli Życia Feniksa* nie uruchamia się poprawnie podczas rzeczywistej walki.
  - Potwierdzić, że fatalny cios zużywa efekt dokładnie raz i przywraca `45% Max HP`, także po zapisie/odczycie aktywnej walki.
  - Dodać test regresyjny obejmujący pełną ścieżkę: wypicie mikstury → otrzymanie śmiertelnych obrażeń → odrodzenie → brak drugiego odrodzenia.

#### 3.0.1. Poprawka Rozjechanych Tooltipów Tippy Przedmiotów
- **Lokalizacja**: `scripts/app.js` (zwykły sklep, tooltipy przedmiotów i łup po walce), `style.css` (motywy Tippy, szerokość, pozycjonowanie i warstwy).
- **Implementacja**:
  - Naprawić rozjechane opisy Tippy w **zwykłym sklepie** otwieranym z głównego interfejsu — poprawka ma nie dotyczyć wyłącznie Kramiku Wędrownego Kupca.
  - Naprawić ten sam problem podczas oglądania przedmiotu otrzymanego po walce, w szczególności tooltip porównania nowego łupu z aktualnie założonym przedmiotem.
  - Ujednolicić maksymalną szerokość, zawijanie tekstu, kolumny porównania, pozycjonowanie i `z-index`, aby tooltip mieścił się w ekranie i nie nachodził chaotycznie na modal ani sąsiednie elementy.
  - Sprawdzić zwykły sklep i łup po walce na różnych typach oraz rzadkościach przedmiotów, także z wieloma afiksami, sufiksami i długimi customowymi tytułami.
  - Dodać test regresyjny struktury tooltipu oraz wykonać kontrolę wizualną obu przepływów w przeglądarce.

#### 3.1. Rework Mikstury Zdrowia i Zaklęcia Heal
- **Lokalizacja**: `scripts/app.js` (`HealingPotion`, `Heal`).
- **Implementacja**:
  - Mikstura zdrowia: **1 użycie na całą walkę** (reset po walce).
  - Zaklęcie Heal: Zmiana na HoT – regeneruje **6% Max HP na turę przez 3 tury** + `(magia * 0.15)%`. Koszt: 6 Many.

#### 3.2. Aż 9 Niezależnych Konstelacji w Astrologii + Enchanty na Kostury
- **Projekt integracji ekwipunku (bez implementacji)**: [Enchanty mieczy/kosturów, Moc Pieczęci pierścieni, runy i synergie](docs/phase3-astrology/ENCHANTY_I_PIERSCIENIE.md). Zawiera audyt obecnego kodu, doprecyzowanie cykli, wspólne statusy oraz migrację i testy. Pierwszeństwo nad skróconymi opisami enchantów poniżej.
- **Uzupełnienie projektu (2026-09-07, bez wdrożenia)**: [Projekt mechanik, atlasu i reakcji na kliknięcia](docs/phase3-astrology/PLAN_WIZUALNY.md), [galeria dziewięciu ilustracji](docs/phase3-astrology/GALERIA.md). Gotowe PNG znajdują się w `docs/phase3-astrology/assets/`, prompty w `PROMPTS.json`. Model wdrażający ma używać osobnej warstwy HTML/SVG dla gwiazd, rang i połączeń. Dokument opisuje kolejność prac, migrację, synergie, animacje, dostępność i kryteria odbioru; wartości mechanik są założeniami do sprawdzenia balansu.
- **Lokalizacja**: `scripts/app.js` (`AstrologyTree`), `index.html` (modal astrologii).
- **Implementacja**:
  - Całkowite odpięcie magii od węzła miecza!
  - 9 niezależnych konstelacji:
    1. *Droga Żelaza* (Atak fizyczny broni białej).
    2. *Droga Cienia* (Krytyki i mnożnik krytyczny).
    3. *Droga Płomienia* (Podpalenia i czary ognia).
    4. *Droga Żmijowego Jadu* (Trucizny i osłabienia).
    5. *Droga Tajemna* (Moc czarów, obniżanie kosztu many).
    6. *Droga Mrozu* (Kontrola, zmrażanie, redukcja ataku wroga).
    7. *Droga Bastionu* (Blok, pancerz, riposta).
    8. *Droga Alchemii* (Efekt mikstur, regeneracja).
    9. *Droga Bogactwa* (Yangi, rabaty, szczęście do łupów).
  - 3 Enchanty na Kostury:
    - *Osobliwość Tajemna*: 3. czar wyzwala wybuch eteryczny (+50% DMG, +2 many).
    - *Mroźny Płomień*: Czary nakładają podpalenie i zmrożenie (-20% ataku wroga).
    - *Władca Piorunów*: Szansa na ogłuszenie i łańcuch błyskawic.

#### 3.3. Kuźnia w Nieskończoność
- **Lokalizacja**: `scripts/app.js` (`BlacksmithModal`).
- **Implementacja**:
  - Usunięcie limitu `upLevel >= 10`.
  - Wykładnicza formuła kosztu Yangów powyżej +9: `Math.round(150 * Math.pow(1.38, upLevel - 9))`.

#### 3.4. 3 Tiery Afiksów z Widełkami Losowania
- **Lokalizacja**: `scripts/affixes.js`, `scripts/app.js`.
- **Implementacja**:
  - Każdy afiks ma Tier 3 (Podstawowy), Tier 2 (Zaawansowany), Tier 1 (Mistrzowski).
  - Losowanie wartości `[min, max]` wewnątrz tieru przy generowaniu i reforgowaniu.
  - Wyświetlanie w tooltipie: np. `+18% Kradzieży Życia [T1: 14-20%]`.

---

### 🔴 FAZA 4: Eventy (?), Bossowie 1-6 do 8-6, UFO i Biom 2

#### 4.1. Rozbudowa Eventów (6 Nowych) + Ekran Rezultatu
- **Lokalizacja**: `scripts/dungeon_map.js` (`EventUI`).
- **Implementacja**:
  - Zmniejszenie częstotliwości występowania węzłów `event` na mapie.
  - Wybór opcji otwiera ekran rezultatu z przyciskiem `[ KONTYNUUJ ➜ ]` (brak automatycznego zamykania po 1s).
  - 6 nowych eventów skalowanych procentowo (Kowal Widmo, Sanktuarium Żywiołów, Szalony Alchemik, Lustro Zniekształceń, Krypta Przodków, Pakt z Cieniem).

#### 4.2. Kinowa Cutscenka UFO i Replikator Atomowy
- **Lokalizacja**: `scripts/app.js` (`generujUFO`, `wyczyscpobossie`).
- **Implementacja**:
  - Ukrycie całego UI podczas dialogu UFO (ciemny ekran, napisy na środku, blokada przycisków walki).
  - Walka startuje dopiero po cutscence z pełnym HP bossa (~4500 HP).
  - Pasywka Replikatora Atomowego: *Rozszczepienie Atomowe* (podwójny promień ignorujący 50% pancerza + 25% szansy na skopiowanie buffa gracza).

#### 4.3. Drabinka Bossów 1-6 do 8-6 i Przejście do Biomu 2
- **Lokalizacja**: `scripts/app.js` (`Monster.prototype.generujbossa`).
- **Implementacja**:
  - 1-6: Król Szkieletów (~480 HP)
  - 2-6: Magmowy Kolos (~800 HP)
  - 3-6: Cień Otchłani (~1150 HP)
  - 4-6: Ignis Kuźnik (~1700 HP)
  - 5-6: Pradawny Lisz (~2200 HP)
  - 6-6: Żelazny Golem (~2700 HP)
  - 7-6: Rycerz Pustki (~3300 HP)
  - 8-6: UFO Lichwały (~4500 HP, Finał Biom 1)
  - Pokonanie UFO odpala przejście do **Biomu 2** (nowe tło `img/Controlroom.jpg` -> baza obcych, reset piętra na 2-1).

#### 4.4. Nowe Sprite’y i Rework Tempa Animacji
- **Lokalizacja**: `img/enemies/`, `scripts/app.js` (wybór sprite’ów oraz animacje stanów przeciwnika), `style.css` (czasy i pętle animacji).
- **Implementacja**:
  - Stworzyć nowe, spójne stylistycznie sprite’y przeciwników i bossów przygotowywanych w Fazie 4, zamiast opierać całą drabinkę na zbyt często powtarzanych obecnych grafikach.
  - Przygotować wymagane warianty stanów, zależnie od postaci: `idle`, `attack`, `hurt` oraz — tam, gdzie będzie to używane — `death` i animację zdolności specjalnej.
  - Zmienić rotację obecnych sprite’ów między archetypami i komnatami, aby ta sama postać lub animacja nie pojawiała się zbyt często w krótkim odstępie.
  - Spowolnić zbyt szybko zapętlające się animacje bez pogarszania responsywności ataku i trafienia; czasy `idle`, `attack` i `hurt` mają być konfigurowane osobno zamiast korzystać z jednego wspólnego tempa.
  - Zapobiec niepotrzebnemu restartowaniu animacji `idle` przy każdym odświeżeniu statystyk lub renderze wielu przeciwników.
  - Przetestować płynność, częstotliwość powtórzeń i poprawne przejścia stanów w walce solo, grupowej, z elitą i każdym bossem Fazy 4.

#### 4.5. Czytelność obrażeń i statusów w walce z wieloma przeciwnikami
- **Lokalizacja**: `scripts/app.js` (`EncounterManager.render`, `combatStatus`, `spawnDamageNumber`), `style.css` (karty przeciwników, statusy i liczby obrażeń).
- **Problem z playthrough (2026-09-07)**: na kartach wielu przeciwników znaczniki Jadu, Podpalenia, Chill i pozostałych efektów nachodzą na intencję, licznik celu oraz sąsiednie karty. Liczby obrażeń okresowych nie wskazują wystarczająco jasno, którego wroga dotyczą.
- **Plan poprawy**:
  - Wydzielić w każdej karcie stałe strefy na intencję, statusy, sprite oraz pasek HP, aby żaden element nie nakładał się na pozostałe.
  - Statusy zawijać wewnątrz szerokości swojej karty i przy większej liczbie efektów przełączać na zwarty układ ikon; pełne wartości pozostawić w czytelnym tooltipie.
  - Kotwiczyć liczby obrażeń oraz leczenia do konkretnej karty przeciwnika, zamiast wspólnego punktu pola walki.
  - Rozróżnić typ obrażeń kolorem i ikoną: zwykłe, krytyczne, Jad, Podpalenie, obrażenia od Chill/Pęknięcia oraz pozostałe efekty specjalne.
  - Kolejkować jednoczesne liczby albo scalać tick tego samego efektu, aby wartości nie zasłaniały się podczas obrażeń obszarowych i początku/końca tury.
  - Zachować widoczną informację o liczbie stosów, obrażeniach na stos/turę i pozostałym czasie, ale skrócić zapis bez utraty znaczenia.
  - Sprawdzić układ dla 2 i 3 przeciwników, różnych proporcji sprite’ów, kompletu jednoczesnych statusów oraz w wąskim oknie.
- **Kryterium odbioru**: po każdym trafieniu i ticku gracz bez otwierania dodatkowego panelu potrafi wskazać cel, rodzaj oraz wartość obrażeń; żadna etykieta nie wychodzi poza kartę ani nie zasłania nazwy, intencji lub HP.
- **Status**: zaplanowane na Fazę 4; nie wdrażać w ramach poprawek Fazy 3.

---

### 🔵 FAZA 5: Symulator Balansu w Node.js

#### 5.1. Skrypt `tests/balance-simulator.cjs`
- **Lokalizacja**: `tests/balance-simulator.cjs`, `package.json`.
- **Implementacja**:
  - 10–15 botów o zróżnicowanych profilach (Pure Tank, Glass Cannon, Burn Mage, Viper, Balanced itd.).
  - Symulacja 100 przejść od 1-1 do 8-6 headless (w pamięci maszynowej bez przeglądarki).
  - Raport w konsoli z tabelą: Winrate, Średnia komnata zgonu, Wykryte anomalie (zbyt łatwe/zbyt trudne potwory).

---

## 🚦 3. Jak Nowy Agent Powinien Pracować:
1. Pracować **wyłącznie fazami** – nie zaczynać kolejnej fazy przed zakończeniem i przetestowaniem poprzedniej.
2. Po każdej fazie uruchamiać `npm test` oraz sprawdzać błędy składniowe (`node -c scripts/app.js` itd.).
3. Prezentować użytkownikowi raport z wykonania danej fazy i czekać na zielone światło przed przejściem dalej.

---

## 📝 4. Wymóg Dokumentacyjny: Aktualizacja HANDOFF_PATCH.md po Każdej Fazie
**BARDZO WAŻNE DLA AGENTA:**
Po zakończeniu implementacji i pomyślnym przejściu testów w danej fazie, agent ma **obowiązek zaktualizować ten plik (`HANDOFF_PATCH.md`)**:
1. Oznaczyć daną fazę jako `[STATUS: UKOŃCZONE & PRZETESTOWANE]`.
2. Dodać sekcję zwięzłego podsumowania zmian (zmienione pliki, wprowadzone funkcje, wyniki `npm test`).
3. Zaktualizować status kolejnej fazy jako `[STATUS: OCZEKUJE NA ZATWIERDZENIE]`.
4. Przedstawić użytkownikowi raport i zatrzymać się, czekając na zielone światło przed rozpoczęciem kolejnego etapu.

---

## ✅ 5. Handoff po Fazie 1 (2026-09-07)

### Zakres wykonanych zmian
- `index.html`: zastąpiono podmenu magii stałym paskiem sześciu akcji (`AtakMieczem`, `SlotCzar1..3`, `AtakBlok`, `AtakPotka`), usunięto przycisk powrotu i dodatkowy blok z podmenu, dodano plakietki kosztu czarów oraz stały licznik `#shop-modal-gold`.
- `scripts/app.js`: usunięto stan i animacje przełączania podmenu; dodano obsługę przypiętych czarów, natychmiastowe odświeżanie slotów, stan braku many i skróty `1/2/3`; wybór celu pozostawiono pod `Tab` i kliknięciem karty przeciwnika. Flyout bloku pokazuje dokładną wartość zablokowanych i otrzymanych obrażeń. Licznik Yangów synchronizuje się przy otwarciu i odświeżeniu sklepu, zakupie oraz sprzedaży PPM.
- `scripts/app.js`: kostury korzystają z osobnej tablicy `tytułystaff` dla czterech rzadkości. Wszystkie wcześniejsze customowe tytuły gracza i przedmiotów pozostały w kodzie.
- `index.html`, `scripts/app.js`, `img/audio/metal_clash.ogg`: atak bronią korzysta teraz z `img/audio/knifeSlice.ogg` (zgodnego binarnie z assetem Kenney); usunięto element, referencje i plik `metal_clash.ogg`.
- `style.css`: pasek pozostaje jednowierszowy, sloty mają plakietki kosztu i klasę `.no-mana`; flyout gracza jest pozycjonowany wewnątrz sekcji z `overflow: hidden`, aby nie generował scrollbara; dodano wygląd licznika Yangów w sklepie.

### Weryfikacja
- `npm test`: **30/30 testów zaliczonych** (4/4 pliki testowe, 0 błędów i 0 regresji).
- Kontrola składni: `node -c scripts/app.js`, `node -c scripts/affixes.js`, `node -c scripts/dungeon_map.js` — bez błędów.
- `git diff --check` — bez błędów whitespace.
- Kontrola w przeglądarce: sześć akcji w jednym rzędzie; przypięcie/odpięcie odświeża slot; koszt many i `.no-mana` reagują na stan many; skrót czaru pokazuje `BRAK MANY!`; licznik Yangów jest widoczny w sklepie; dokładny flyout bloku nie zwiększa wysokości dokumentu.

### Następny etap
Faza 2 została następnie zatwierdzona przez użytkownika i wdrożona w kolejnym etapie.

---

## ✅ 6. Handoff po Fazie 2 (2026-09-07)

### Zakres wykonanych zmian
- `index.html`, `style.css`, `scripts/app.js`: dodano rozszerzalny, dwuslotowy Pas Alchemiczny w ekwipunku i na pasku walki, obsługę klawiszy `4`/`5`, zapis w `localStorage` oraz półkę kupca. Panel DEV zawiera przyciski wszystkich mikstur do powtarzalnych testów walki.
- `scripts/app.js`: zaimplementowano klasę `ConsumablePotion` i wszystkie 10 efektów taktycznych wraz z ich rzeczywistymi punktami integracji: obrażenia, krytyk, mana, oczyszczanie, tarcza i perfekcyjny blok, AoE/podpalenie, trucizna/osłabienie, dodatkowa akcja, mnożnik Yangów/rzuty rzadkości, odbicie oraz cheat-death Feniksa. Efekty czasowe zaczynają odliczanie od następnej akcji gracza, a nie od rundy wypicia.
- `scripts/app.js`, `style.css`: pasywne konstelacje oraz afiksy, sufiksy i enchanty ekwipunku są zwinięte do dwóch zbiorczych badge’y z pełnym wykazem po najechaniu lub fokusie. Aktywne efekty taktyczne pozostają osobnymi badge’ami; Kamienna Skóra pokazuje pozostałą wartość tarczy i gotowość perfekcyjnego bloku.
- `scripts/app.js`, `index.html`: skrzynia generuje jednocześnie Yangi, pre-ulepszony przedmiot z pełnym tooltipem porównawczym oraz miksturę taktyczną (albo relikt `+2` punktów, jeśli pas jest pełny); `ZGARNIJ ŁUPY` przenosi komplet bez wyboru jednej z trzech nagród.
- `scripts/app.js`, `scripts/dungeon_map.js`: towary kupca otrzymują poziomy `+1..+2`, `+2..+3`, `+3..+5` zależnie od piętra i odpowiednio skalowane rzadkości; dodano trzy losowe mikstury, zakup do wolnego slotu pasa i aktualny licznik Yangów. Opis komnaty nie obiecuje już nieistniejącej zniżki 20%.
- `scripts/app.js`: Żniwo Dusz jest pasywnym, niezależnym od `weaponCharge` procem 20% na leczenie 15% faktycznie zadanych obrażeń. Nazwę bonusu naładowania zmieniono na `Obrażenia Ciosu Enchantu (co 3. uderzenie miecza)`.
- `tests/buffs.test.cjs`, `tests/phase2.test.cjs`: zaktualizowano kontrakt zgrupowanych buffów i dodano osobny test każdej z 10 mikstur, integracji mechanik, skrzyni, kupca, Soul Harvest, zapisu pasa i zachowania wszystkich customowych tytułów.

### Weryfikacja
- `npm test`: **44/44 testy zaliczone** (5/5 plików testowych, 0 błędów, wszystkie wcześniejsze testy bez regresji).
- Kontrola składni: `node -c scripts/app.js`, `node -c scripts/affixes.js`, `node -c scripts/dungeon_map.js` — bez błędów.
- `git diff --check` — bez błędów whitespace.
- Test przeglądarkowy: wszystkie 10 mikstur zużyto w rzeczywistej walce. Potwierdzono m.in. widoczną tarczę Kamiennej Skóry (`68 🛡️`), zużycie perfekcyjnego bloku, stos Wilczego Jadu, brak kontry po Klepsydrze, Feniksa odtwarzającego 45% Max HP oraz AoE Płynnego Ognia na dwóch celach.
- Test przepływów UI: skrzynia pokazała trzy jednoczesne łupy i przeniosła komplet jednym przyciskiem; kupiec pokazał bieżące Yangi, trzy mikstury i poprawnie zaksięgował zakup; pas i złoto zachowały stan po przeładowaniu. Konsola przeglądarki: brak błędów i ostrzeżeń.

### Następny etap
Faza 3 pozostaje niewdrożona i ma status **[OCZEKUJE NA ZATWIERDZENIE]**. Nie rozpoczynać jej bez wyraźnego polecenia użytkownika.
