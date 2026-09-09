# Rozbudowa bestiariusza prototypu

Branch: `codex/prototype-atmospheric-ui`

## Partia 1 — Tron Kości

- [x] Wspólny kontrakt animacji i efektów intencji.
- [x] Kościany Łucznik: szybki strzał, celowanie, strzała przebijająca Blok.
- [x] Strażnik Krypty: pchnięcie, osłona sojusznika, tarczowe rozbicie.
- [x] Grobowy Zaklinacz: pocisk, wzmocnienie sojusznika, klątwa obrony.
- [x] Sprite'y: idle, attack, special, hurt i death.
- [x] Testy jednostkowe i assetów oraz kontrola wizualna w przeglądarce.

## Partia 2 — Rozpalone Otchłanie

- [x] Żarłoczny Chochlik.
- [x] Bazaltowy Golem.
- [x] Paszcza Pieca.
- [x] Sprite'y, efekty ognia i testy.

## Partia 3 — Katedra Cienia

- [x] Cienisty Prześladowca.
- [x] Dzwonnik Pustki.
- [x] Sprite'y, unik, odliczanie i testy.

## Partia 4 — Kuźnia Dusz

- [ ] Ogar Kuźni.
- [ ] Automat Dusz.
- [ ] Sprite'y, piętno, adaptacja obrażeń i testy wszystkich par.

## Wspólny kontrakt

Definicja przeciwnika przechowuje rolę, tagi piętra, zestaw intencji i animacje.
Każda animacja ma czas oraz moment kontaktu `impactAt`, aby stan DOM zmieniał się
dopiero w chwili widocznego trafienia. Silnik rozpoznaje efekty z danych, a UI nie
posiada wyjątków zależnych od nazwy przeciwnika.
