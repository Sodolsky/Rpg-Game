# HANDOFF_UI.md — Klasyczny Interfejs Prototypu 3 PA (Drag & Drop + Tippy + Nowy System Socketowania)

Data aktualizacji: 2026-09-09.
Branch roboczy: `codex/prototype-atmospheric-ui` (sub-branch od `codex/new-combat-prototype`).
Status testów:
- **19/19 testów silnika zaliczonych**: `node tests/prototype/engine.test.mjs`
- **3/3 testy balansu zaliczone**: `node tests/prototype/balance-smoke.mjs`
- **2/2 testy przepływu akcji, UI oraz weryfikacji assetów zaliczone**: `node tests/prototype/ui-flow-smoke.mjs`
- **Test Chrome PASS**: mapa, walka, opóźniona odpowiedź wroga, zapis/F5, mobile i dwóch przeciwników.

## Cztery piętra Aktu I

Każdy Stage ma pięć kolejnych komnat z osiągalnymi rozgałęzieniami: walka, wydarzenie lub sklep, elita albo obóz i obowiązkowy boss. Finały to **1-1 Król Szkieletów**, **1-2 Magmowy Kolos**, **1-3 Cienisty Gargulec**, **1-4 Ignis**. Każdy boss korzysta z istniejącego animowanego sprite'a, ma własną talię jawnych intencji oraz drugą fazę poniżej 50% HP. HP, ładunki pasa, wyposażenie i zdobyte nagrody przechodzą pomiędzy wszystkimi komnatami. Po pokonaniu Ignisa pojawia się ekran końca prototypu.

Po wydaniu ostatniego PA silnik ustawia `combat.awaitingEnemies`. UI blokuje kolejne wejście, przez 650 ms pokazuje ostatnią akcję gracza, następnie przez 350 ms zapowiedź i sprite ataku przeciwnika, a dopiero potem wywołuje `endTurn`. Bezpośrednie użycie silnika może nadal rozstrzygać turę synchronicznie; opcja `{ deferEnemyTurn: true }` jest kontraktem dla prezentacji UI.

---

## 📌 1. Zakres Ostatnich Poprawek (Overflow, Tippy.js, Gniazda na Kamienie, Pixel-Art)

### 🧹 1.1. Usunięcie Overflowu i Ucinania Tekstu
- **Zmniejszono pionowy profil areny w `main`**:
  - Wysokość sprite'a potwora (`.obrazki`) dostosowana do `clamp(100px, 17vh, 180px)` (zamiast 280px).
  - Usunięto zbędny podwójny wielki pasek HP na środku (zdrowie i intencja wroga są czytelnie widoczne w `.gora2`, a pod potworem znajduje się dyskretny pasek 8px ze statusami).
  - Oczyszczono okrągłe przyciski `.akcjawalka` — usunięto wciśnięty tekst ze środka kółek, pozostawiając czyste, estetyczne ikony ze znaczkiem skrótu klawiszowego `[Spacja]`, `[1]`, `[2]`, `[B]` itd. Pełny opis akcji wyświetla się teraz w dymku Tippy.js.
  - Skrócono marginesy i paddingi w siatce `.grid` (`gap: clamp(2px, 0.6vh, 6px)`).
  - Zabezpieczono `.website` z `overflow-x: hidden; overflow-y: auto;` — nawet na małych ekranach nic nie jest ucinane.

### 💬 1.2. Bogate Dymki Tippy.js (Motyw Retro)
- Wpięto bibliotekę `@popperjs/core@2` oraz `tippy.js@6`.
- Stylizowany motyw retro `.tippy-box[data-theme~="informacja"]` z obramowaniem w kolorze starego złota i czcionką `VT323`:
  - **Przedmioty w plecaku i wyposażeniu**: Pełna nazwa, slot, opis, afiks (`✦`), osadzony kamień (`💎`) oraz podpowiedź sterowania.
  - **Kamienie Wsparcia (Gemy)**: Nazwa kamienia, lista dozwolonych slotów, pełny opis mechaniki i synergi.
  - **Przyciski walki (`.akcjawalka`)**: Nazwa akcji, klawisz skrótu, koszty PA, Many, HP oraz powód blokady (jeśli występuje).
  - **Keystone / Intencje wroga**: Przejrzyste objaśnienia reguł.
  - Dodano bezpieczny fallback na atrybut `title` w razie braku połączenia z CDN.

### 💎 1.3. Nowy, Intuicyjny System Zakładania i Wyjmowania Kamieni (Socketing)
- **Dedykowany pasek gniazda pod każdym slotem w `.Ubrane`**:
  - Jeśli slot ma osadzony kamień:
    - Wyświetla się elegancki fioletowy chip z ikoną gemu, jego nazwą oraz czerwonym przyciskiem `✕` (`.socket-remove-x`).
    - Kliknięcie w chip lub `✕` natychmiast wyjmuje kamień do plecaka (`E.unsocket(s, slot)`).
  - Jeśli slot jest pusty:
    - Wyświetla się przycisk `+ Włóż Gem`.
    - **1-Click Socketing**: Kliknięcie przycisku automatycznie wybiera pasujący kamień z plecaka i go osadza!
  - **Drag & Drop**: Przeciągnięcie gemu z półki w plecaku i upuszczenie na slot wyposażenia automatycznie osadza kamień.
  - **Kliknięcie na półce z gemami**: Kliknięcie gemu w plecaku automatycznie wyszukuje pierwszy wolny pasujący slot i umieszcza w nim kamień.

### 🎨 1.4. Pixel-Artowe Ikony na Całym Interfejsie (Zero Broken Images)
- **Poprawiono ścieżki do broni i pancerzy**:
  - `sword`: `img/icons/weapons/swords/rare/sword_1.png`
  - `axe`: `img/icons/weapons/swords/ignis_hammer.png`
  - `wand`: `img/icons/weapons/staves/rare/staff_1.png`
  - `blood`: `img/icons/spells/blood_magic.png`
  - Wszystkie 91 referencji do plików graficznych w `ui.mjs` i `data.mjs` zweryfikowano testem automatycznym — zero błędów 404 w konsoli przeglądarki!
- **Pomocnicze fallbacks**: Wprowadzono funkcje `getItemIcon()`, `getSpellIcon()`, `getGemIcon()`, `getKeystoneIcon()`, `getRoomIcon()`.
- **Pixel-art crisp rendering**: W stylach dodano `image-rendering: pixelated;` dla wszystkich ikon przedmiotów, gemów, akcji i węzłów mapy lochu, gwarantując ostrość na ekranach Retina/HiDPI.
- Węzły mapy lochu mają teraz oryginalne ikony broni, młota, eliksiru, sklepu i magii.
- Karty wyborów w Obozowisku, Krwawym Ołtarzu i Sklepie posiadają grafiki PNG (`heart.png`, `healpot.png`, `blood_magic.png`, `coins.png`).
- Przyciski nawigacyjne (Dźwięk, Nowa Gra) posiadają oryginalne grafiki (`mute.svg`, `anvil.png`).
- Chipy statusów (Pancerz, Blok, Podpalenie, Chill) oraz pasek obrony posiadają spójne ikony graficzne.

---

## 🚀 2. Jak Uruchomić i Sprawdzić w Przeglądarce

1. W katalogu projektu:
   ```bash
   python3 -m http.server 8766 --bind 127.0.0.1
   ```
2. W przeglądarce (Firefox / Chromium):
   👉 **`http://localhost:8766/prototype/`**

### Test interaktywny:
1. Sprawdź dolną krawędź ekranu — tekst kroniki („Komnata Przeklętych...”), plecak oraz dolne przyciski mieszczą się w oknie i nie są ucinane.
2. Najedź myszką na przedmioty w plecaku, przyciski walki lub potwora — zobaczysz stylizowany dymek Tippy.js.
3. Wypróbuj zakładanie kamieni:
   - Kliknij `+ Włóż Gem` pod slotem broni lub pancerza.
   - Przeciągnij kamień myszką z półki `💎 Gemy:` na slot rynsztunku.
   - Kliknij czerwony `✕` na osadzonym kamieniu, aby go wyjąć z powrotem do plecaka.
4. Sprawdź walkę na 1. piętrze — przeciwnik od razu się pojawia, a akcje działają ze skrótami `Spacja`, `1`, `2`, `B`, `H`, `3`, `Enter`.
