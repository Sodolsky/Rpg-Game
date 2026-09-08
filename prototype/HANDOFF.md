# Handoff — niezależny prototyp

Branch: `codex/new-combat-prototype`.

Repo przy rozpoczęciu zawierało liczne niezacommitowane zmiany starej fazy 3.5/3.6. Nie są częścią tej implementacji. Nie resetować ani nie dodawać ich do commita prototypu.

## Ukończone

- [x] Nowy branch.
- [x] Oddzielny silnik bez starej logiki walki.
- [x] 3 PA, fazy gracza/wrogów, intencje, Blok, Chill i Podpalenie.
- [x] Cztery sloty, 3 bronie, 3 obrony, 3 grimuary / 6 czarów, pas.
- [x] 8 gemów, 8 afiksów, 3 konstelacje / 6 alternatywnych keystonów.
- [x] Pięć pięter, alternatywne komnaty, elita, obóz, kupiec, wydarzenie i boss z drugą fazą.
- [x] Wybór 1 z 3 nagród, plecak, zmiana sprzętu i gniazd poza walką.
- [x] Ograniczone leczenie i pełna Mana na początku walki.
- [x] Wspólny kalkulator podglądu i akcji, dziennik obu stron.
- [x] Autosave z RNG i pełnym stanem rozstrzygniętej tury.
- [x] 16 testów kontraktowych + smoke trzech wyposażonych buildów + Chrome desktop/mobile.

## Dalej, po ocenie prototypu

- Playthrough człowieka od pustego buildu; zmierzyć liczbę tur, użycie Bloku, koszty HP i siłę nagród.
- Rozstrzygnąć skalę piętra (jedna komnata czy kilka) przed projektowaniem pełnych 25 pięter.
- Wydzielić rejestr handlerów efektów i walidację danych przed powiększaniem puli.
- Dodać kolejkę animacji ze stanem blokującym wejście, efekty trafień i czytelne zmiany HP.
- Rozbudować graf mapy, draft nagród, akty i migracje zapisu.

Opis reguł i polecenia testów w README.md. Nie przenosić tu starych bonusów ani procentów z app.js.
