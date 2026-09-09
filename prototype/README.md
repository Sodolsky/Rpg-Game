# Konstelacje — nowy prototyp

Niezależna gra na branchu `codex/prototype-atmospheric-ui`. Nie importuje starego `scripts/app.js`, astrologii ani kalkulatorów starej gry. Współdzieli wyłącznie assety i klasyczny język wizualny. Akt I ma cztery piętra po pięć komnat: Stage 1-1 kończy Król Szkieletów, 1-2 Magmowy Kolos, 1-3 Cienisty Gargulec, a 1-4 Ignis. Pełne 25 pięter pozostaje celem dalszej wersji.

## Uruchomienie

Z katalogu głównego repozytorium:

```sh
python3 -m http.server 8766 --bind 127.0.0.1
```

Otwórz `http://127.0.0.1:8766/prototype/`. Moduły ES wymagają serwera HTTP; samo `file://` nie jest obsługiwane. Brak zależności sieciowych, CDN i procesu bundlowania.

## Zasady

- 3 PA. Atak/Obrona zwykle 1 PA, cięższe akcje 2. Po ostatnim PA automatyczna tura wrogów. Możesz zakończyć wcześniej.
- UI rozdziela fazy tury: każda akcja gracza dostaje komunikat, po ostatnim PA wejście jest blokowane, następnie pojawia się zapowiedź intencji i animacja ataku wroga. Obrażenia przeciwników są rozliczane po około sekundzie, a stan oczekującej tury przeżywa odświeżenie strony.
- Dwa czary z grimuaru, każdy raz na turę. Medytacja: 0 Many, 1 PA, +2 Many, raz na turę.
- Pełna Mana na początku walki, +1 na początku kolejnych tur. HP pozostaje między pokojami.
- Podpalenie tyka po akcji właściciela statusu, omija pancerz i Blok. Nie kumuluje się: silniejsza aplikacja wygrywa, czas odnawia się do 2 tur. Podpalenie gracza tyka po turze przeciwników.
- Chill osłabia następny atak wroga o 30%, nie jego akcję obronną.
- Blok absorbuje obrażenia, sumuje się i znika przed twoją kolejną turą. Pancerz redukuje każde bezpośrednie trafienie osobno.
- Mikstura: 50% Max HP, 1 PA, 1 ładunek, najwyżej raz na walkę. Dwa ładunki początkowe; zwycięstwo ich nie odnawia. Obóz: 25 HP ALBO ładunek ALBO gem. Kupiec ma jeden ładunek do kupienia.
- 4 sloty, każdy jedno gniazdo. Ekwipunek i gemy można zmieniać bezpłatnie poza walką. Kupiony/zdobyty przedmiot trafia do plecaka.
- 3 konstelacje, po 2 alternatywne keystony. Jeden aktywny na wyprawę. Można wybrać na mapie; wybór jest nieodwracalny do nowej wyprawy.
- Obronne triggery: najwyżej raz na źródło na rundę, wspólny limit 2. Uruchamia je tylko rzeczywiste pochłonięcie obrażeń przeciwnika. Wyzwolony czar zużywa limit czaru i Manę, działa z 50% siły; nie emituje następnych triggerów. Magia Krwi nie jest automatycznie rzucana.
- Każdy z czterech bossów ma własne statystyki, intencje, tekst wejścia i drugą fazę poniżej połowy HP. Po śmierci zawsze następuje ekran nagrody; kolejna walka wymaga świadomego wejścia z mapy.

## Kod i dodawanie zawartości

- `data.mjs`: przedmioty, czary, gemy, afiksy, keystony, wrogowie, cztery definicje pięter oraz szablon grafu mapy. Każde piętro ma pulę wrogów, motyw i bossa. Węzły przechowują dozwolone połączenia do następnej komnaty.
- `engine.mjs`: czysty stan wyprawy i komendy. Brak DOM, timerów oraz importów ze starej gry. `preview()` wykonuje akcję na kopii stanu tym samym kalkulatorem. PRNG, nagrody, intencje, limity i zasoby są zapisywane.
- `ui.mjs`: renderuje stan i wysyła komendy; nie oblicza własnych obrażeń. Podgląd obejmuje ręczną akcję, a nie całą następującą po niej turę wrogów.
- `style.css`: niezależny, przewijalny interfejs desktop/mobile.

Nowa broń o istniejącym zachowaniu, czar z istniejącymi polami, przeciwnik albo piętro wymaga danych. Zupełnie nowy typ mechaniki wymaga rozszerzenia silnika i testu. Ten prototyp nie udaje jeszcze uniwersalnego edytora efektów: osiem afiksów i sześć keystonów ma jawne handlery w silniku. Przed dużą pulą contentu należy wyodrębnić ich rejestr oraz walidator zgodności.

## Zapis

Klucz `rpg-prototype-v3`, `version: 3`. Zapis obejmuje seed, cztery wygenerowane mapy, bieżące piętro, komnatę, osiągalne węzły oraz oczekującą turę przeciwników. Stare zapisy nie są odczytywane, migrowane ani kasowane.

## Sprawdzenie

Node 20+:

```sh
node tests/prototype/engine.test.mjs
node tests/prototype/balance-smoke.mjs
PLAYWRIGHT_MODULE=/path/to/playwright CHROME_BIN=/path/to/chrome node tests/prototype/browser.cjs
```

Testy pokrywają PA, brak przedwczesnej kontry, limity czarów, koszt HP, mikstury, niezależność zapisu, rzeczywisty Chill, Blok/pancerz, detonację, triggery, podgląd, gniazda, nagrody, bossów i granice komnat. Test Chrome obejmuje UI, F5, hover podglądu, mobile bez poziomego overflow i dwóch wrogów.

`balance-smoke.mjs` to płytkie przeszukiwanie tur dla trzech z góry wyposażonych buildów na jednym ziarnie. Potwierdza możliwość ukończenia, NIE mierzy ludzkiego win-rate ani balansu losowo zdobywanego ekwipunku.

## Świadome granice tej wersji

Mapa oferuje alternatywne komnaty na kolejnym piętrze, bez ograniczeń połączeń między kolumnami. Brakuje jeszcze draftu startowego, ofert ważonych pod build, dużej liczby wydarzeń, 25 pięter, rozbudowanych animacji trafień, audio oraz fabularnych dialogów. Tura wrogów rozstrzyga się synchronicznie: wynik i kolejność są w dzienniku. Przed dodaniem animacji trzeba wprowadzić odtwarzacz zdarzeń i zablokować wejście na czas odtwarzania.
