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

- [x] Ogar Kuźni.
- [x] Automat Dusz.
- [x] Sprite'y, piętno, adaptacja obrażeń i testy wszystkich par.

## Integracja końcowa

- [x] Każdy z 10 przeciwników jest przypisany do właściwego piętra.
- [x] Każdy ma pięć stanów animacji i istniejące assety dla każdego stanu.
- [x] Grupy wykonują działania kolejno: osobna zapowiedź, animacja i moment trafienia każdego wroga.
- [x] Natychmiastowe rozliczenie silnika oraz prezentacja etapowa dają ten sam wynik walki.

## Wspólny kontrakt

Definicja przeciwnika przechowuje rolę, tagi piętra, zestaw intencji i animacje.
Każda animacja ma czas oraz moment kontaktu `impactAt`, aby stan DOM zmieniał się
dopiero w chwili widocznego trafienia. Silnik rozpoznaje efekty z danych, a UI nie
posiada wyjątków zależnych od nazwy przeciwnika.
