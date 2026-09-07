# Faza 3 — enchanty, pierścienie i astrologia

Projekt, bez implementacji. Audyt źródeł 2026-09-07. Ten dokument doprecyzowuje i w razie rozbieżności zastępuje wcześniejsze ogólne opisy enchantów w PLAN_WIZUALNY.md i HANDOFF_PATCH.md. Liczby są startowymi założeniami do balansu.

## Co faktycznie jest w kodzie

- scripts/app.js: swordEnchantments zawiera Starforged, Emberbrand, Viper Fang. Piekielne Szczypce Ignisa używają Emberbrand, nie czwartego niezależnego systemu. Ostrze Zgładzonego Króla ma osobne pasywne Żniwo Dusz: 20% szansy na leczenie 15% faktycznie zadanych obrażeń.
- Starforged opisuje ×3 naładowanego ciosu, ale jego ścieżka obrażeń używa 2.2 + bonus rękawic. To rozbieżność, nie potwierdzenie działającego ×3. Zwykłe ciosy otrzymują +10 pp krytyka i +0.5 mnożnika.
- prepareSwordAttack sprawdza weaponCharge >= 3 PRZED zwiększeniem licznika. Od zera specjalny cios wypada na czwartym ataku; z fasterCharge na trzecim. Opisy obiecują odpowiednio trzeci i drugi.
- Staff losuje afiksy, ale nie przypisuje enchantment. Występują afiksy Arcymaga, Płomienny, Kriomantyczny, Eteryczny i bonusy do Astrologii/many. Nie mylić ich z trzema zaplanowanymi enchantami kosturów.
- Ring daje Magię i Astrologię oraz zwykłe afiksy: złoto, lifesteal, unik, krytyk, regenerację many, płaską redukcję, EXP. Brak dedykowanej mocy enchantu kostura i run modyfikujących jego działanie.
- Gauntlet ma enchantBonusPercent 10–15/16–25/26–40/45–60% według rzadkości oraz cztery specjalne afiksy: krytyk, burn, jad, szybsze ładowanie. Kod obrażeń miecza czyta te pola bezpośrednio; nie wszystkie są częścią zwykłego agregatora afiksów.
- updateWeaponCharge usuwa truciznę wybranego celu po zmianie enchantu na inny niż viperfang. Nowa astrologia jadu wymaga usunięcia tej zależności; renderowanie paska nie może kasować statusów walki.
- Replikator Atomowy ma subtype Special, choć ikonę kostura. Nie nadawać mu losowego enchantu kostura na podstawie grafiki ani samego type=sword.

To audyt kodu, nie wykonany test aktualnej walki.

## Podział ról

Broń określa enchant i jego podstawową mechanikę. Rękawice wzmacniają enchant miecza. Pierścień wzmacnia enchant kostura. Astrologia zmienia sposób wykorzystania statusów, krytyków, rotacji i blokowania. Afiksy zapewniają uzupełniające statystyki.

Jeden slot broni oznacza jeden aktywny enchant broni. Czar rzucony z mieczem może korzystać z astrologii i ogólnych statystyk, ale nie uruchamia niezałożonego kostura. Premia pierścienia do enchantu nie jest globalną premią do wszystkich czarów. Rękawice nie wzmacniają enchantu kostura. Ogólne afiksy nadal mogą działać na oba style, zgodnie z jawnymi tagami efektu.

## Pierścienie: Moc Pieczęci i jedna runa

Nowa wrodzona statystyka: staffEnchantPowerPercent, UI „Moc enchantu kostura”. Przedziały rzadkości identyczne z mocą rękawic: Common 10–15%, Rare 16–25%, Epic 26–40%, Legendary 45–60%. Nie jest to tier afiksu. W fazie 3 kuźnia nie zwiększa tej statystyki; pozostaje wylosowaną wartością przedmiotu. Analogicznie nie dodawać niejawnego wzrostu mocy rękawic od poziomu ulepszenia.

Oprócz istniejących prefiksów/sufiksów pierścień może mieć jedną specjalną runę. To odpowiednik specjalnego affix rękawic, nie dodatkowe zajęcie zwykłego slotu sufiksu. Szanse obecności: 35/65/90/100% według rzadkości, a przy sukcesie równy wybór spośród czterech run. Losowanie niezależne od aktualnie założonej broni. T3/T2/T1 korzystają ze wspólnego planowanego losowania tierów fazy 3; nie tworzyć drugiej sprzecznej tabeli progów pięter.

| Runa | T3 | T2 | T1 | Zakres działania |
|---|---|---|---|---|
| Głębokiego Rezonansu | 6–10% | 11–17% | 18–25% | Dodatkowa moc ofensywnego komponentu enchantu kostura; sumuje się z Mocą Pieczęci, nie mnoży |
| Żarzącego Szronu | 10–15% | 16–23% | 24–30% | Bonus do podpalenia pochodzącego z enchantu kostura; nie wzmacnia zwykłego ognia ani jego szansy nałożenia |
| Przewodnika Burzy | 3–5 pp | 6–8 pp | 9–12 pp | Dodaje do współczynnika każdego przeskoku Piorunów, bazowo 40% i 20%; nie zwiększa szansy stunu |
| Zachowanej Iskry | 10–15% | 16–23% | 24–30% | Szansa na zwrot 1 faktycznie wydanej many po udanym rzuceniu ofensywnym z enchantowanym kosturem; maks. raz na cast |

Runy tematyczne mogą być nieaktywne przy innym enchancie; pokaż dokładny powód. Dwie uniwersalne opcje zapewniają użyteczne alternatywy. Bez szybszego ładowania kostura w tym etapie: skracanie Osobliwości mnożyłoby równocześnie obrażenia, zwroty many i częstość aktywacji. Nie dodawać pierścieni zwiększających liczbę odrodzeń, liczbę darmowych czarów ani czas stunu.

Stare pierścienie: zachować statystyki, tytuł i afiksy. Jednorazowa migracja dodaje środek zakresu mocy ich rzadkości: 13/21/33/53%. Nie losuje runy przy load. Nieznana rzadkość daje 0 i oznaczenie legacy; unikaty wymagają jawnej decyzji w definicji, bez nadpisania ich efektów. Przekucie zwykłego pierścienia w kuźni po odblokowaniu Ignisa może osobno losować runę i jej tier; koszt jak istniejące przekucie danej klasy przedmiotu. Podgląd kosztu i zakresu przed operacją. Moc bazowa nie jest przy okazji przerzucana. Nowe przedmioty zapisują wartość i runę przy generowaniu.

## Enchanty kosturów — kontrakt docelowy

Wyzwalają się tylko od skutecznie zatwierdzonego czaru ofensywnego z założonym kosturem. Heal, Medytacja, nieudany cast, tick statusu i odbicie nie ładują ani nie uruchamiają enchantu. Koszt zdrowia również nie kwalifikuje się do zwrotu wydanej many. Darmowy ofensywny cast może zwiększyć licznik, ale nie daje zwrotu many. Mana z enchantu ma wspólny limit 2 na cast, łącznie z runą; zwykłe efekty zabójstwa są rozliczane osobno i nie rekurencyjnie.

### Osobliwość Tajemna

Każdy trzeci skuteczny ofensywny cast emituje na główny cel bonus eteryczny 50% bazowych obrażeń tego czaru po jego zwykłych modyfikatorach, ale przed krytykiem i obroną celu. Premia pierścienia wzmacnia WYŁĄCZNIE ten bonus. Nie jest to dodatkowy cast ani AoE. Zwrot do 2 wydanej many po rozliczeniu, bez przepełniania maksymalnej many. Licznik 0→1→2→wyzwolenie i 0, a nie czwarte rzucenie.

Przykład: bazowy czar 100, pierścień +40%, brak innych bonusów i obrony: czar 100 + bonus 70 = 170. Nie 210. Bonus nie krytykuje i nie uruchamia proców; sam czar może krytykować przez Cień.

Synergie: Tajemna (rotacja, ekonomia many), Cień (krytyki czaru głównego), Bastion (blok → wzmocniony czar). Konwergencja i Osobliwość mają osobne, jawne liczniki. Mogą spotkać się na jednym rzuceniu, ale żadna nie zwiększa licznika drugiej. Rozminięcie cykli pozwala planować kolejność zaklęć.

### Mroźny Płomień

Po bezpośrednim trafieniu nakłada na główny cel burn 10% bazowych obrażeń czaru na tick przez 3 tury oraz chill -20% ataku na następną akcję wroga. Bazę liczyć przed krytykiem i obroną, bez bonusowych impulsów. Moc Pieczęci zwiększa obrażenia burn, nie siłę chill, czas działania ani obrażenia całego czaru.

Synergie: Płomień (czas i dodatkowy tick), Mróz (obrażenia przeciw zmrożonemu i Pęknięcie), Cień (krytyk rozbija wcześniej nałożony lód). Pierwszy cios zakłada statusy, dopiero następny może wykorzystać ich warunki.

Ważne doprecyzowanie Pęknięcia: po zużyciu chill cel otrzymuje „Odwilż” do końca swojej następnej akcji. W tym okresie żadne źródło nie nakłada mu chill ponownie. W przeciwnym razie ten sam cios natychmiast odnawiałby rozbity status i znikałby wybór między osłabieniem a obrażeniami. Odwilż zapisywać i pokazywać w UI. Burn można nadal odnawiać.

### Władca Piorunów

Każdy skuteczny czar ofensywny wywołuje przeskok na maks. dwa INNE żywe cele za 40% i 20% bazowych obrażeń czaru. Moc Pieczęci skaluje te komponenty. Kolejność według stabilnego porządku encounteru, bez powrotu na już trafiony cel. Przeskoki nie krytykują i nie nakładają dodatkowych statusów/proców. Dla czaru AoE bazą jest komponent głównego celu, nigdy suma trafień.

Przeciw samotnemu przeciwnikowi zamiast przeskoków wywołuje jeden bonus piorunowy 25% tej bazy, skalowany Mocą Pieczęci. Gdy istnieje jeden dodatkowy cel, otrzymuje tylko pierwszy przeskok; niewykorzystana druga gałąź nie wraca do głównego. Runa Przewodnika wzmacnia również samotny bonus o tę samą liczbę pp.

Osobno jedno losowanie 20% stunu głównego celu. Stun pomija następną akcję zwykłego wroga; kolejny stun dozwolony dopiero po późniejszej wykonanej akcji tego wroga. Boss zamiast stunu otrzymuje -20% obrażeń następnej akcji. Moc pierścienia nie skaluje kontroli. Rozstrzygnięty wynik losowania zachować po F5.

Synergie: Tajemna (moc i liczba dostępnych czarów), Cień (pierwotne trafienie krytyczne i status stunu dla następnej akcji), Bastion (przygotowanie mocnego rzucenia). Mróz pomaga głównemu czarowi, lecz nie daje nieskończonej kontroli. Nie wymuszać sztucznej synergii każdej pary.

## Enchanty mieczy — zachowanie tożsamości

Wspólny cykl docelowy: zwykły, zwykły, specjalny; fasterCharge: zwykły, specjalny. Liczy się ręczna zatwierdzona akcja miecza, nie bonusowe cięcie. Wymaga testu balansu, bo naprawa z czwartego na trzeci cios jest realnym wzmocnieniem.

- Starforged: zwykły atak +10 pp crit i +0.5 mnożnika. Specjalny cios jest gwarantowanym krytykiem bazowo ×2.2; jego mnożnik otrzymuje bonusy obrażeń krytycznych Cienia, rękawic i zwykłych afiksów dokładnie raz, bez doliczania pasywnego +0.5 Starforged drugi raz. Moc rękawic oraz premie do naładowanego ciosu działają raz na całość specjalnego ciosu. Poprawić opis ×3. Ten gwarantowany krytyk może uruchomić Wyrok i Pęknięcie, raz na akcję. Synergie Żelazo + Cień, Cień + Mróz.
- Emberbrand: zwykły atak pozostawia burn 25% bazy ataku; specjalny 1.5× ataku i burn 35% bazy, 3 tury. Moc rękawic wzmacnia burn oraz specjalny cios, a nie zwykłe fizyczne trafienie. Płomień wzmacnia burn niezależnie od jego źródła; Żelazo wzmacnia fizyczny cios. Podsycanie działa na bezpośredni komponent oznaczony fire, nie na fizyczny cios tylko dlatego, że zakłada burn. Nie przemianowywać cichaczem całego miecza na obrażenia ognia. Szczypce Ignisa używają tych samych reguł i dodatkowych zapisanych afiksów.
- Viper Fang: zwykły atak daje 1 stos po 15% bazy ataku/tick, maks. bazowo 5. Specjalny zużywa istniejące stosy i zadaje bazowy atak + 60% bazy za stos; przy braku stosów 1.5× i zakłada 2 stosy. Zakażona Rana z astrologii zostaje zużyta przez detonację i daje +50% wyłącznie komponentu trucizny detonacji. Nie ginie bez efektu wraz ze stosami. Nowa Zakażona Rana nie powstaje na już opróżnionym statusie; wymaga pozostających co najmniej 3 stosów. Synergie Jad + Cień, Jad + Żelazo.
- Żniwo Dusz: pozostaje pasywne, 20% szansy, bez ładowania. Moc rękawic wzmacnia współczynnik leczenia: 15% × (1 + moc), np. 21% faktycznie zadanych obrażeń przy +40%. Nie wzmacnia szansy ani samego trafienia. Cień i Żelazo zwiększają leczenie przez większe trafienie; Bastion wspiera przetrwanie. Alchemia nie zamienia lifestealu w barierę — Druga Skóra pozostaje ograniczona do Heal i potki. Rękawice szybszego ładowania pokazują tu „Nie dotyczy pasywnego enchantu”.

Specjalne rękawice zachowują zakres miecza: bonus krytyczny do jego trafień, bonus burn do burn z enchantu miecza, bonus jadu do jadu/detonacji tego enchantu. Zwykłe ogólne afiksy burn/crit zachowują szersze tagi. Przekształcić maxPoisonStacks=7 na jawne +2 do limitu (migracja), aby nie zastępować bonusu astrologii. Docelowy limit: 5 + 2 z rękawic + 2 z Jadu = 9. Nałożenie słabszej trucizny z potki nie obcina istniejących stosów do 5.

## Wspólne statusy i mnożniki

Burn: jeden status na cel. Każde źródło liczy własną kandydaturę obrażeń z własnej bazy, mocy właściwego akcesorium i wspólnych bonusów astrologii/afiksów. Silniejsza wartość wygrywa; słabsza nie nadpisuje jej pochodzenia. Czas przy nałożeniu = max(pozostały, czas nowej kandydatury), nie suma. Mroźny Płomień 10% oraz Płomienny affix 25% nie dodają się do 35%; udany proc silniejszego affixu daje silniejszy burn, ale bez bonusu mocy enchantu, bo pochodzi z afiksu.

Jad: zachować model wspólnej mocy stosu (najsilniejsza kandydatura) i liczby stosów, ze snapshotem źródła. Jedna akcja generuje jedną aplikację jadu na cel: astrologia, mikstura i zwykły Viper dają max ich kandydatów, a nie +3 stosy; specjalny Viper bez jadu ma jawny wyjątek 2 stosów. Dzięki temu źródło enchantu jest silniejsze od taniego fundamentu, a astrologia rozwija limit i interakcje.

Chill: najsilniejsze osłabienie wygrywa, nie sumować -20% enchantu, -20% afiksu i -20% astrologii. Uwzględnić Odwilż. Jad, chill i redukcje obrony pozostają różnymi kategoriami, liczone jawnie.

Jedna kandydatura komponentu: baza × (1 + suma właściwych bonusów obrażeń) × (1 + moc właściwego enchantu). Runa Głębokiego Rezonansu wchodzi do mocy, Żarzący Szron do sumy bonusów burn. Nie dokładać ponownie premii całego czaru do bonusu już wyliczonego z jego zmodyfikowanej bazy. Obrona raz na rzeczywisty komponent zgodnie z jego typem; zaokrąglenie na końcu. Krytyk nie skaluje bazę statusu ani przeskoków. Wspólne premie stanu celu do głównego trafienia nie są ponownie naliczane dodatkowym impulsom.

Rozgorzenie bierze gotowy tick burn ze snapshotu — nie mnoży go ponownie pierścieniem. Pęknięcie bierze faktyczne obrażenia głównego trafienia, bez sumy łańcucha/Osobliwości, i nie jest ponownie redukowane pancerzem. Detonacja nie wywołuje drugiej detonacji. Dodatkowe komponenty nie generują lifestealu, many on-hit, krytyków ani nowych enchantów; nagroda za faktyczne zabójstwo wciąż występuje dokładnie raz.

Zmiana broni/akcesorium resetuje odpowiedni licznik enchantu, nie status przeciwnika. Zapisane już DoT zachowują moc do końca/nowej aplikacji; zdjęcie pierścienia ich nie przelicza. Blok, leczenie i zmiana celu nie zwiększają licznika, ale go nie zerują. Start nowej walki zeruje licznik. Stan zapisu obejmuje stabilne ID itemu, licznik, źródła statusów, Odwilż, odporność na ponowny stun i rozliczone actionId.

## UI i wdrożenie

Tooltip pierścienia: „Moc enchantu kostura +33%”, runa z tierem i zakresem, konkretna zmiana aktualnego enchantu oraz zgodne drogi astrologii. Przykład Osobliwości: „Bonus trzeciego czaru: 50% → 66.5% jego bazy. Zwrot many: do 2, bez zmiany”. Runa niedopasowana ma powód nieaktywności. Porównanie pierścieni pokazuje również różnicę mocy i runy. Zachować customowy tytuł przedmiotu.

Pasek walki: nazwa aktywnego enchantu, źródło broni, 0/3–2/3 dla Osobliwości, „Następny czar: Osobliwość” przy 2/3; dla pasywnych „Pasywne”, bez sztucznego paska ładowania. Rezonans astrologii ma osobną ikonę/licznik. Mały rozbłysk runy przy aktywacji, jeden efekt audio na cast. Tooltip konstelacji odsyła do pasujących enchantów, bez ukrytego bonusu za zestaw.

Kolejność: wspólny kontrakt/tagi → naprawa cyklu miecza i tekstów → Osobliwość + Moc Pieczęci jako pionowy fragment → migracja i runy pierścienia → pozostałe enchanty i statusy → integracja atlasu. Nie wdrażać tylko opisów bez konsumentów bonusów. Staff ma jawne subtype staff mimo wspólnego slotu; Special pozostaje poza automatycznym losowaniem. Szansa nowego enchantu kostura jak miecza: 25/50/75/100%, równe trzy warianty, zapis przy generacji; stare kostury bez enchantu pozostają poprawne, z możliwością osobnego enchantowania w kuźni. Nie przerzucać ani nie przyznawać enchantu przy każdym load.

Testy odbioru: rzeczywiste akcje nr 1/2/3 i fasterCharge; Starforged zgodny z tooltipem i Cieniem; licznik raz na AoE; 100→170 dla Osobliwości +40%; runa many bez zwrotu przy darmowym/HP-cast; Mroźny Płomień kontra silniejszy affix burn; Pęknięcie/Odwilż; Jad 5+2+2 i brak obcięcia przez potkę; Zakażona Rana zużyta detonacją; Pioruny solo/grupa/boss; Żniwo leczenie z actualDamage bez overkill; zmiana itemu/F5; migracja pierścienia raz; zero wpływu rękawic na kostur i pierścienia na miecz. Następnie porównać buildy przy równych punktach i rzadkości ekwipunku. Pełny symulator pozostaje fazą 5.
