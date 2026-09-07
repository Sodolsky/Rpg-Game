# Faza 3 — atlas astrologii i satysfakcjonujące inwestowanie

Status: projekt i materiały graficzne, bez integracji z grą. 2026-09-07.
Aktualne doprecyzowanie enchantów, pierścieni, łączenia statusów i synergii: [ENCHANTY_I_PIERSCIENIE.md](ENCHANTY_I_PIERSCIENIE.md). W tych zagadnieniach ten dodatek ma pierwszeństwo nad skrótami poniżej.
Dokument uzupełnia projekt mechanik fazy 3 przekazany w rozmowie oraz HANDOFF_PATCH.md. Nie oznacza wdrożenia ani potwierdzonego balansu. Nie zmieniaj istniejącej gry przy samym przygotowywaniu materiałów.

## Kierunek artystyczny

Nocny atlas nieba: granatowe tło, delikatne ryciny, srebrne linie, złoto zarezerwowane dla inwestycji i mistrzostwa. Dziewięć osobnych ilustracji PNG ma wspólny język wizualny, lecz odmienne sylwetki. Tło ilustracji jest celowo nieprzezroczyste. Nie używać blend-mode: screen na całym interfejsie. Nie usuwać tła automatycznie.

| ID | Droga | Symbol | Akcent |
|---|---|---|---|
| iron | Żelazo | Miecz z meteorytu | #DCA777 |
| shadow | Cień | Sztylet i zaćmienie | #B894F6 |
| flame | Płomień | Feniks z ognia | #FF9863 |
| venom | Żmijowy Jad | Żmija i kropla | #87DFA4 |
| arcane | Tajemna | Sfera orbitalna | #AAA0FF |
| frost | Mróz | Kryształ lodu | #98E8F5 |
| bastion | Bastion | Tarcza i brama | #9ABFF3 |
| alchemy | Alchemia | Kolba i zioło | #79DCCD |
| wealth | Bogactwo | Moneta i laur | #EDCC7D |

Ilustracje są dekoracją, nie gotowymi bitmapami całego UI. Napisy, przyciski, rangi, linie zależności i gwiazdy mają być renderowane przez HTML/SVG. Gwiazdy dekoracyjne na obrazach są drobne; prawdziwe punkty mają pierścień rangi, etykietę i duży obszar interakcji.

## Układ ekranu

Duży modal atlasu: na desktopie maks. 1320 px szerokości, maks. 90dvh wysokości. Pasek nagłówka i licznik punktów pozostają widoczne przy przewijaniu. Nagłówek: „Atlas konstelacji”, „Wolne: 42”, „Zainwestowane: 83”, „Mistrzostwa: 1/2”. To przykładowe wartości makiety, nigdy granty do zapisu.

Pierwszy widok: dziewięć kart 3 × 3. Każda karta: ilustracja, polska nazwa, jedno zdanie stylu gry, aktywne/wydane punkty i ikona aktywnego mistrzostwa. Bez dziewięciu równocześnie animowanych drzew i dziesiątek krzyżujących się linii.

Wybranie karty otwiera widok konstelacji: lewy selektor dróg 180 px, środkowa scena minimum 440 px, prawy inspektor 300 px. Poniżej 1100 px selektor przechodzi nad scenę, inspektor pod nią. Poniżej 600 px atlas ma jedną kolumnę kart, a scena, opis i przyciski układają się pionowo. Nigdy nie zmniejszać całego desktopowego UI do nieczytelnej miniatury.

Scena ma proporcje 1:1 i logiczny układ współrzędnych 100 × 100. Ilustracja wypełnia scenę z object-fit: contain. Przy aktywnym drzewie przyciemnić ją warstwą granatu, aby węzły były pierwszym planem. Bazowe pozycje: fundament (50,82), specjalizacja A (23,48), specjalizacja B (77,48), mistrzostwo (50,16). Na wszystkich drogach układ jest ten sam: łatwo porównywać i zachować nawyki kliknięć. Linie biegną po bokach centralnego symbolu.

Zależności: fundament → A; fundament → B; A → mistrzostwo; B → mistrzostwo. Mistrzostwo wymaga A LUB B na randze 25, a nie obu. Przy nim tekst „Wymaga jednej specjalizacji 25/25”. Po aktywacji podświetlić spełnione ścieżki. Nie rysować sugerującego dodatkowy wymóg połączenia pomiędzy A i B.

Inspektor: nazwa, ranga, aktualny efekt, następna ranga, wymagania, cena, przyciski „Dodaj 1” i „Dodaj maksimum”. Niżej „Łączy się z…” i dwie przykładowe synergie. Wybór synergii pokazuje opis partnera; nie wydaje punktów i nie przełącza samoczynnie aktywnych mistrzostw.

## Kontrakt interakcji

1. Klik karty tylko otwiera drzewo. Klik węzła LPM wydaje 1 punkt, zgodnie z dotychczasowym sterowaniem. Hover/focus wyświetla opis bez kosztu; dodatkowa ikona informacji pozwala otworzyć go dotykowo. Zawsze widoczna wskazówka „Klik: +1 • PPM: maksimum”.
2. PPM lub „Dodaj maksimum” wykonuje jedną transakcję: min(wolne punkty, brakujące rangi), z poszanowaniem wymagania. Nie uruchamia 25 osobnych zapisów ani dźwięków.
3. Natychmiast po udanej transakcji zaktualizować licznik i rangę. Animacja nie opóźnia obliczeń, zapisu ani następnego kliknięcia. Nieudany zakup nie emituje efektu sukcesu.
4. Nowy węzeł: rdzeń rozbłyskuje, pojawia się pierścień postępu. Kolejne rangi wypełniają 25 segmentów pierścienia; obok zawsze liczba np. 12/25.
5. Ranga 25: jeden mocniejszy rozbłysk i impuls wzdłuż linii do nowo dostępnych gwiazd. Krótki napis „Specjalizacja odblokowana”. Bez pełnoekranowego konfetti i zatrzymywania pracy.
6. Wykupienie mistrzostwa przy wolnym slocie aktywuje je automatycznie i pokazuje slot 1/2 lub 2/2. Przy pełnych slotach przed zakupem pokaż wybór, które mistrzostwo zastąpić, albo „Kup bez aktywacji”. Anulowanie nie wydaje punktów. Zakup kosztuje 5 punktów, aktywacja już wykupionego nie kosztuje punktów.
7. Zmiana przydziału, reset i zmiana mistrzostw dozwolone pomiędzy walkami. W walce atlas jest czytelnym podglądem z powodem blokady. Brak wymuszonych okien potwierdzeń dla zwykłego +1.
8. Klawiatura: Tab przechodzi po prawdziwych przyciskach, Enter/Spacja +1 na węźle, osobny przycisk maksimum. Escape zamyka widok i przywraca focus do wywołującego elementu. Pułapka fokusu tylko w otwartym modalu.

## Rytm i dźwięk

| Zdarzenie | Reakcja | Czas |
|---|---|---|
| Hover/focus | obwód + niewielkie rozjaśnienie, maks. skala 1.035 | 100–140 ms |
| Naciśnięcie | skala 0.96 bez przesunięcia sąsiadów | 60 ms |
| +1 | świetlny impuls rdzenia, nowy segment, mały napis +1 | 180–240 ms |
| Maksimum | jeden impuls, napis +N, płynne dojście pierścienia | 260–360 ms |
| 25/25 | impuls biegnący po krawędzi, odblokowanie następcy | 400–550 ms |
| Mistrzostwo | złota korona wokół gwiazdy, subtelna fala | 550–700 ms |

Dźwięk: krótki szklany ton + cichy metaliczny klik, mała zmiana wysokości wraz z rangą. Maksimum ma jeden akord. Mistrzostwo jeden dłuższy akord; bez nachodzących zapętlonych ambientów. Respektować istniejące wyciszenie gry. Ograniczyć powtarzane audio do jednego impulsu na 70 ms. Pliki audio nie są częścią tej paczki; model ma najpierw sprawdzić istniejące zasoby.

Szybkie kliknięcia: logika rozlicza każde legalne kliknięcie, warstwa efektów scala impulsy i napisy. Maks. 12 krótkich cząstek przy węźle, bez nieograniczonych timerów. CSS transform/opacity i SVG stroke; żadnego przeliczania układu na klatkę. Brak nieustannego pulsowania wszystkich kart.

prefers-reduced-motion: bez lotu cząstek, fali i skalowania; pozostaje zmiana stanu oraz krótki fade. Pole dotyku minimum 48 × 48 px. Fokus, liczba i symbol stanu niezależne od koloru. aria-live ogłasza wynik transakcji, nie każdą klatkę pierścienia.

## Stany gwiazd

Zablokowana: przygaszony obwód i kłódka, opis nadal dostępny. Dostępna: wyraźny pusty obwód. Rozwijana: rdzeń w kolorze drogi, segmenty rang. Maksymalna: pełny obwód i symbol ukończenia. Mistrzostwo aktywne: podwójny złoty obwód oraz etykieta „Aktywne”. Mistrzostwo wykupione nieaktywne: pełny srebrny obwód i etykieta „Nieaktywne”. Uśpiona ranga po zdjęciu sprzętu: kreskowany segment, oddzielny licznik aktywnych i zakupionych rang.

Nie ustawiać opacity na całej karcie zablokowanego węzła; tekst musi pozostać czytelny. Brak punktów nie oznacza zablokowania możliwości czytania efektów.

## Zachowany projekt mechanik

Dziewięć niezależnych fundamentów od startu. Fundament i dwie specjalizacje mają po 25 rang, mistrzostwo kosztuje 5 punktów po ukończeniu jednej specjalizacji; maksymalnie dwa aktywne mistrzostwa. Pierwsza specjalizacja z mistrzostwem kosztuje 55 punktów. Obie specjalizacje można rozwijać. Wszystkie liczby poniżej to założenia do weryfikacji balansu.

| Droga | Fundament do 25 | Specjalizacja A / B do 25 | Mistrzostwo |
|---|---|---|---|
| Żelazo | Impet: do 3 stosów, razem do +15% fizycznych; inna akcja usuwa 1 stos | 30% przebicia / +25% ciosu enchantu | Atak rozpoczynany z 3 stosami zużywa je; następne bezpośrednie trafienie celu +25% |
| Cień | +15 pp szansy krytyka ataku i czaru ofensywnego | +40 pp mnożnika krytyka / +20% obrażeń krytycznych wobec celu ze statusem | Pierwszy krytyk w akcji na celu ze statusem oznacza go; następne bezpośrednie trafienie ignoruje pancerz |
| Płomień | Nakładanie bazowego podpalenia, do +25% jego obrażeń | +1 tura na 10 i 25 / +20% bezpośredniego ognia wobec płonącego | Trafienie płonącego celu uruchamia dodatkowy tick, raz na akcję |
| Jad | Pierwsze trafienie akcji dodaje stos, do +25% obrażeń trucizny | +1 limitu na 10 i 25 / osłabienie ataku do 15% | Trafienie celu z 3 stosami wzmacnia następny tick o 50%, bez kumulacji |
| Tajemna | +25% czarów; różne kolejne czary ofensywne budują rezonans do 3, powtórzenie zeruje | -15% kosztu many / +25 maks. many | Następny czar po 3 stosach zużywa je: połowa kosztu, +25% obrażeń |
| Mróz | Pierwsze trafienie akcji zmraża atak na następną akcję wroga: osłabienie 5–20% | +20% fizycznych wobec zmrożonego / +20% czarów wobec zmrożonego | Krytyk lub cios enchantu rozbija wcześniejsze zmrożenie: +30% faktycznych obrażeń trafienia |
| Bastion | 1–25% redukcji obrażeń, blok przygotowuje kontrę | +25% następnego ataku po bloku / bariera z zatrzymanych obrażeń do 10% HP | Kontrę można zużyć czarem ofensywnym; potem bariera 5% HP |
| Alchemia | Zwykła potka odnawia całe HP raz na starcie; fundament dodaje do 10% HP bariery | +25% HoT / +20% do dozwolonych liczbowych parametrów potek taktycznych | Potka oczyszcza statusy i dodaje 15% HP bariery; nadleczenie z Heal również tworzy barierę |
| Bogactwo | +25% Yangów z nagród | rabat 15% / szansa 20% podniesienia zwykłego łupu o rzadkość | Zakup przedmiotu/potki przygotowuje jednorazową barierę 10% HP na następną walkę |

Bazowe podpalenie: 10% obrażeń trafienia przez 3 tury. Bazowy jad: 5% na stos, 3 tury, domyślnie 5 stosów. Efekty z enchantu i astrologii współdzielą status. Mrozu nie interpretować jako automatycznej utraty tury. Bogactwo nie zmienia gwarantowanych unikatów i nie przerzuca zapisanych łupów.

Synergie prezentowane w UI: Żelazo + Mróz (rozbijanie lodu), Jad + Cień (krytyk przeciw zatrutemu), Płomień + Tajemna (rotacja czarów i podpalenie), Bastion + Tajemna (blok → czar), Bastion + Alchemia (obrona i planowanie leczenia), Bogactwo + dowolna ofensywa (sprzęt i przygotowanie). Podgląd synergii opisuje konkretne zdarzenie, nie daje ukrytego dodatkowego bonusu za samą parę.

Przed implementacją danych doprecyzować jednostki każdej statystyki, koszt bazowy/cena po redukcji, zasady łączenia barier i limity per akcja. Nie losować tych decyzji w różnych handlerach. Dodatkowe impulsy, DoT i odbicia nie uruchamiają następnych proców. Statusy do warunków odczytać przed trafieniem, potem rozliczyć trafienie i zużycie, na końcu nakładać nowe statusy. Wspólny actionId obejmuje wszystkie cele, łańcuchy i dodatkowe trafienia. Typowy limit redukcji 75%, perfekcyjny blok osobno.

Punkty: zachować obecną pulę gracz.astrologia. Zapisywać kolejność zakupów; spadek puli usypia końcowe inwestycje z zachowaniem wymagań, nie kasuje drzew. Migracja starego przydziału jednorazowo zwalnia istniejący budżet, bez dodawania rang do statystyki i bez 1000 punktów testowych. Zapisywać wersję, rangi, kolejność, aktywne mistrzostwa i liczniki walki; F5 nie może powtarzać proców ani nagród.

## Kolejność wdrożenia fazy 3 dla kolejnego modelu

1. Przeczytaj HANDOFF_PATCH.md i ten dokument. Zachowaj cudze zmiany. Ustal bazowy wynik testów, nie przyjmuj historycznej liczby jako aktualnej.
2. Napraw/zweryfikuj Feniksa (raz na walkę, 45% HP także po F5 i śmierci od statusu), zwykłą potkę (raz na całe starcie), Heal oraz tooltipy zwykłego sklepu i łupu. Usuń obejście limitu potki przez stary affix resetujący; zachowaj wartość przedmiotu kompatybilną migracją.
3. Heal: 6 many, 3 ticki po fazie przeciwników, każdy (6 + magia × 0.15)% maks. HP; bez ponownego nakładania aktywnego. Sprawdzić skalowanie na rzeczywistych późnych statystykach. Alchemia nie zwiększa liczby odrodzeń, darmowych akcji ani gwarantowanych bloków.
4. Wydziel definicje astrologii i czyste reguły z monolitu; utrzymaj uruchamianie z index.html. Zaimplementuj kolejność zdarzeń i minimalny fragment Żelazo + Mróz: zakup, walka, synergia, zapis, F5.
5. Dopiero na stabilnym kontrakcie dołącz atlas, ilustracje z assets/, stany gwiazd i feedback opisany powyżej. Nie zastępuj HTML bitmapą interfejsu. Nie twórz nowego frameworka, pełnego silnika ani nowego serwisu.
6. Dodaj pozostałe drogi i enchanty kosturów. Osobliwość: co trzeci czar ofensywny +50% bezpośrednich obrażeń i 2 many raz na cast. Mroźny Płomień: burn + chill -20% według wspólnych reguł. Pioruny: startowo 20% stun głównego celu, łańcuch do 2 kolejnych za 40%/20%; boss dostaje osłabienie zamiast utraty tury; zakaz ponownego stunu przed akcją celu.
7. Kuźnia: usuń limit +10 w logice i UI. Koszt przejścia z bieżącego poziomu u na u+1 od u=9: round(150 × 1.38^(u-9)); sprawdź ciągłość cen i zakres liczb. Afiksy T3/T2/T1: oddzielne widełki, zapis tieru i wylosowanej wartości, bez losowania po load; stare wartości zachowane. Tooltip pokazuje wartość i zakres.
8. Testy: każda droga osobno, opisane pary przy równym budżecie, solo/grupa/boss, szybkie klikanie, maksimum z resztką punktów, utrata budżetu przez sprzęt, mistrzostwo A LUB B, maks. dwa aktywne, F5. Przegląd UI przy 1440, 1024 i 390 px, dotyk, klawiatura, wyciszenie i reduced-motion. Nie deklaruj przeglądarkowej weryfikacji bez wykonania.
9. Nie zaczynaj fazy 4 ani pełnego symulatora fazy 5. Oddzielnie raportuj działanie, testy i niezweryfikowany balans.

## Kryteria odbioru warstwy wizualnej

Każda droga rozpoznawalna po sylwetce bez odczytania nazwy. Tekst czytelny nad ilustracją. Pierwszy zakup natychmiast daje widoczny stan. 25/25 pokazuje, co odblokowano. PPM maksimum emituje jedną spójną reakcję. Animacja nigdy nie wydaje punktów ani nie jest warunkiem zakończenia transakcji. Mistrzostwo wyróżnia się od zwykłej rangi. Wszystkie informacje są dostępne bez hovera, audio i animacji. Paczka zawiera grafiki i plan; te kryteria wymagają późniejszego wdrożenia i testu w grze.
