# HANDOFF_UI.md — Atmosferyczny Interfejs Prototypu 3 PA (Dark Fantasy)

Data aktualizacji: 2026-09-08.
Branch roboczy: `codex/prototype-atmospheric-ui` (sub-branch od `codex/new-combat-prototype`).
Status testów: **16/16 testów zaliczonych** (`node tests/prototype/engine.test.mjs`), smoke-test balansu 3/3 (`node tests/prototype/balance-smoke.mjs`).

---

## 📌 1. Zakres Wprowadzonych Ulepszeń Wizualnych i Responsywności

Zgodnie z prośbą użytkownika, surowy prototyp (tekstowo-emotkowy „wireframe”) został przekształcony w **pełnokrwistą, klimatyczną grę Dark Fantasy**, spiętą wizualnie i fabularnie ze starą wersją gry, a jednocześnie w 100% responsywną na urządzeniach mobilnych i desktopowych.

### 🎨 Zmiany Wizualne i Klimatyczne:
1. **Oryginalne Tło Gry:**
   - Wdrożono `../img/background.jpg` z klimatyczną winietą i ciemnymi gradientami (`rgba(10, 13, 20, 0.84)`).
2. **Pasek Fabuły i Narracji (`#fabulanapis`):**
   - Dodano stylizowany zwój/wstęgę z kroniką fabularną, która dynamicznie reaguje na stan gry:
     - Katakumby (topornik), Korytarz (strażnik), Sala Cieni (demon), Ołtarz Krwi, Obozowisko, Kramik Kupca.
     - Specjalne dialogi Bossa (Król Szkieletów) w Fazie 1 oraz szał w Fazie 2 (Furia Króla).
     - Epilog po pokonaniu króla lub klęsce wyprawy.
3. **Prawdziwe Pixel-Artowe Ikony:**
   - Usunięto tanie emotki (`⚔️`, `🛡️`). Podpięto oryginalne ikony Raven Fantasy z `img/icons/`:
     - Broń, pancerze, tarcze, księgi czarów, fiolki eliksirów, monety, serca, runy.
4. **Wizualizacja 3 Punktów Akcji (PA):**
   - 3 świecące, pulsujące kryształy cyjanowo-złote (`◆`), które gasną w miarę wydawania punktów akcji.
5. **Arena Walki z Animowanymi Sprite'ami:**
   - Centrowana scena z klimatycznym cieniem/podestem.
   - Prawdziwe animowane sprite'y APNG (`orc_idle.png`, `soldier_idle.png`, `demon_idle.png`, `boss_skeleton_king_idle.png`).
6. **Efekty Dźwiękowe (SFX):**
   - Podpięto audio cięcia miecza (`knifeSlice.ogg`), bloku tarczą (`shield_block.ogg`), mikstury (`potion_drink.ogg`), złota (`coins.ogg`) i ekwipunku (`equip.ogg`).
   - W nagłówku dodano przycisk wyciszenia (`🔊 Dźwięk` / `🔇 Wyciszono`).
7. **Skróty Klawiaturowe:**
   - Obsługa `Spacja` (Atak), `B` (Obrona), `1` / `2` (Czary), `3` (Medytacja), `H` (Mikstura), `Enter` (Zakończ turę).

### 📱 Responsywność (Mobile / Tablet / Desktop):
- **Desktop (1024px+):** Elegancki układ o szerokości do 1240px, czytelna arena, zbalansowany pasek akcji i karty ekwipunku z widocznymi socketami.
- **Mobile (360px–768px):** 
  - Zero poziomego scrollbara (`overflow-x: hidden`).
  - Statystyki zawijane w 2 kolumny.
  - Hotbar akcji w 2 rzędach po 3 duże kafelki (min. 44px) wygodne do tapnięcia kciukiem.
  - Skalowane sprite'y potworów (140px na telefonie, 170px na desktopie).

---

## 🚀 2. Jak Odpalić w Firefoxie

W katalogu gry:
```bash
python3 -m http.server 8766
```
W przeglądarce Firefox wejdź na:
👉 **`http://localhost:8766/prototype/`**

---

## 🛠️ 3. Zmodyfikowane Pliki
- `prototype/index.html` — dodanie fontów Google (Cinzel, MedievalSharp), kontenerów audio i responsywnego layoutu.
- `prototype/style.css` — 570+ linii nowoczesnego, responsywnego CSS Dark Fantasy (złote ramki, cienie, efekty hover, media queries).
- `prototype/ui.mjs` — podpięcie ikon pixel-art, kroniki fabularnej, animacji, dźwięków, kryształów PA i skrótów klawiszowych.
- `prototype/engine.mjs` — bezpieczny fallback dla `structuredClone` (zgodność z Node 16+).
- `prototype/HANDOFF_UI.md` — niniejsza instrukcja handoffu.

---

## 🔮 4. Rekomendacje dla Kolejnego Agenta
1. **Rozszerzenie Kampanii:** W `prototype/data.mjs` rozszerzyć `CAMPAIGN.route` z 5 do 10–25 pięter (kolejne akty).
2. **Dodanie kolejnych Bossów:** Podpiąć istniejące sprite'y Ignisa (`boss_ignis_idle.png`), Magmowego Kolosa (`boss_magma_colossus_idle.png`) i Cienia Otchłani (`boss_shadow_gargoyle_idle.png`).
3. **Więcej Gemów:** Rozszerzyć pulę `GEMS` w `prototype/data.mjs` o nowe mechaniki (np. lifesteal, piercing, poison).
