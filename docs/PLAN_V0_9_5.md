# Master Plan Implementacji `v0.9.5` — „Path of Horda” (7 Czystych Partii)

> [!NOTE]
> **Aktualny Status (Źródło Prawdy w Repo):**
> - **Partia 1 (`v0.9.5`):** ✅ **ZROBIONE** (commit `9f825ea` — Anti-One-Shot `Armor Rating` + dwufazowa krzywa `mLvl 1–150+`, pełne skalowanie 🔥 Żaru / 💎 Esencji / Klejnotów `≥ [T2]` od `mLvl 60+`, uncap Kupca/Hazardu/Zleceń + blokada Manekina, 2-komorowe UI Mikstur `Ładunki: 1/2 | 2/2`, statusy nad głową bohatera, Anty-Cheese Parady `[SPACJA]`).
> - **Refaktoryzacja Modułowa (Paczki 1–3):** ✅ **ZROBIONE** (commity `4f916d0`, `bafa883`, `1db0f8b` — wydzielone `scripts/modules/horde_{config,data,math,items,renderer,app}.js` pod `window.Game`, `scripts/horde_game.js` zredukowany z `25 990` do `14 283` linii!).
> - **Partia 2 (`v0.9.5`):** ✅ **ZROBIONE** (nowe moduły `horde_aim.js`, `horde_mana.js`, `horde_spell_math.js` — Celowanie Kursorem `[C]` + magnetyzm `48px`, nowa Ekonomia Many + Mikstura Many `[R]` + 27 mnożników PoE `manaMul`, jedno źródło prawdy `resolveSpellChainStats` + pełna naprawa `heal` + synchronizacja 10 rozjazdów stałych + dynamiczne dymki live; `scripts/horde_game.js` dodatkowo odchudzony o `-387` linii!).
> - **Partia 3 (`v0.9.5`):** ✅ **ZROBIONE** (nowy moduł `scripts/modules/horde_spell_entities.js` + rozszerzenie `horde_data.js`, `horde_mana.js`, `horde_spell_math.js`, `horde_renderer.js`, `horde_app.js`, `content_catalog.js`, `audio_engine.js` — **4 nowe zaklęcia aktywne** `mana_singularity` / `frost_totem` / `blood_lance` / `storm_cyclone` z drabinkami T1→T5 i **12 nowych Klejnotów Wsparcia** = **14 zaklęć × 39 wsparć** i pełna macierz **14×12 = 168** kształtów dostawy, 5 autorskich profili Web Audio, `0 shadowBlur/filter`, `npm test` 10/10 PASS / 78/78 subtestów!).
> - **Partia 4 (`v0.9.5`):** ✅ **ZROBIONE** (nowy moduł `scripts/modules/horde_predator_ai.js` (`window.Game.PredatorAI`) + integracja w `content_catalog.js`, `horde_data.js`, `horde_game.js`, `horde_renderer.js`, `audio_engine.js`, `index.html` — Predykcja Krzywoliniowa `turnRateEma`, 2 Drapieżcy Apex szybsi od gracza `405–540 px/s` (`apex_bloodhound`, `phantom_interceptor`; limit 1–2 żywych, 0 na Fali 1 Mapy 1 i na Bossie), Szachownica Stref Odcinających + uczciwa blokada `0.35s` snajpera, Koordynacja Paczki: przerywalny *Rozkaz Natarcia*, *Osłona Tylnej Linii*, *Ogień Krzyżowy* `±95°`, kontry Idealnej Parady `⚡ PRZEŁAMANY! (+50% DMG)` i Przełamania Pędu CC, 4 autorskie dźwięki Web Audio, `0 shadowBlur/filter`, `npm test` 10/10 PASS / 79/79 subtestów!).
> - **Partia 5 (`v0.9.5`):** ✅ **ZROBIONE** (3 nowe moduły `horde_skill_tree_data.js`, `horde_skill_tree.js`, `horde_skill_tree_combat.js` + 3 wygenerowane kute ramki PNG w `img/ui/v3/` (`skill_node_sockets_sheet.png`, `skill_tree_btn_frame.png`, `skill_tree_bar_frame.png`) + integracja w `horde_mana.js`, `horde_spell_math.js`, `horde_game.js`, `index.html` — **150 połączonych węzłów** `1 start + 89 małych + 33 Notable + 27 Keystonów`, **233 symetryczne krawędzie**, `minDist = 75.8px`, 11 sektorów spiętych pierścieniem wewnętrznym i 11 mostami obwodowymi, 5 transformujących Notable broni, wszystkie 15 Keystonów broni + 12 Keystonów uniwersalnych / Arcymaga Many + *Pakt Szklanego Boga* (`100%` Kryt / `5×` otrzymywane DMG), wieloźródłowy BFS `allocateSkillPathTo`, darmowy Respec `≤14` + zawsze darmowy zwrot nieaktywnej broni przy zmianie klasy, zapis `localStorage`, domknięty Audyt #10 (`orbitals` `20`, `projectiles` `240`, ujednolicony `getHeroBarrierCap`), `0` martwych węzłów, `npm test` 10/10 PASS / 80/80 subtestów!).
> - **Partia 6 (`v0.9.5`):** ✅ **ZROBIONE** (nowy moduł `scripts/modules/horde_skill_tree_ui.js` (`window.Game.SkillTreeUI`) + integracja w `index.html`, `horde.css`, `horde_config.js` (`GAME_VERSION = "v0.9.5"`), `horde_app.js`, `horde_renderer.js`, `audio_engine.js`, `horde_skill_tree.js`, `horde_skill_tree_combat.js` — pełny interaktywny Canvas UI Drzewka `[T]` (Pan/Zoom `0.34×–1.85×`, 60 FPS, kute gniazda PNG `skill_node_sockets_sheet.png` + ramki `bar`/`btn`, skoki do 12 skrzydeł, podgląd ścieżki BFS, **🔍 Wyszukiwarka na żywo** z obsługą bez polskich znaków i szybkimi chipami, Inspektor z bezinwazyjną symulacją delty DPS/HP/Many/Kryta na żywo), przyciski `#btn-talents` / `#hd-btn-talents` / klikalny `#hud-level` z pulsującym licznikiem punktów, 3 autorskie dźwięki Web Audio (`skill_allocate`, `keystone_unlock`, `skill_respec`), widoczne aury VFX Keystonów w `drawHeroKeystoneAuras` (`0 shadowBlur/filter`), końcowy audyt cross-skalowania `5 broni × Keystony × 14 zaklęć × 39 wsparć`, `npm test` 10/10 PASS / 81/81 subtestów!).
> - **Partia 7 (`v0.9.5` — Runda 1):** ✅ **10/10 NOWYCH ARKUSZY PNG WPIĘTYCH NA ŻYWO** (`100%` wrogów gry: `forge_cagesmith`, `apex_bloodhound`, `phantom_interceptor` + `7/11` ostatnich VFX `V070`: `meteor_crater`, `acid_geyser`, `solar_pylon`, `solar_beam`, `frost_gale`, `volatile_blood_orb`, `eclipse_brazier`).
> - **👉 POZOSTAŁO DO RUNDY 2 PARTII 7 (po resecie quoty Nano Banana 3 o `22:52 CET`):** 4 ostatnie VFX `V070` (`enemy_totem_sheet`, `cage_exit_chevron_sheet`, `commander_banner_sheet`, `commander_aura_sheet`) + dedykowane VFX/ikony 4 nowych zaklęć i 12 wsparć Partii 3.

> [!IMPORTANT]
> **Złota Zasada Spójności (obowiązuje w KAŻDEJ Partii przed commitem):**
> 1. **Warstwa Wizualna:** Każda zmiana / Keystone / Gem / Mechanika ma wyraźny efekt na Canvasie lub w UI (**60 FPS, `0× ctx.shadowBlur`, `0× ctx.filter`**).
> 2. **Liczy się WSZĘDZIE:** Walka na żywo = Kalkulator DPS (`_computeSpellMath` / `computeBuildDpsReport`) = Dynamiczne Dymki Live (`buildGemTooltipHtml`) = Log Obrażeń!
> 3. **Audyt Cross-Skalowania:** Sprawdzamy każdą zmianę z `docs/MECHANICS_AUDIT_V0_9_5.md` (5 klas broni × 8 Mocy × 11 Unikatów × 12 Cech × 14 Zaklęć × 39 Wsparć × ~150 węzłów Drzewka).
> 4. **Architektura Modułowa (`AGENTS.md`):** Nowe systemy tworzymy jako osobne moduły w `scripts/modules/` (czysty Vanilla JS, `window.Game.*`, `<script defer>` w `index.html`, fallback CommonJS dla testów, nagłówek 3–5 linii, aktualizacja mapy w `AGENTS.md`!).
> 5. **Zero Regresji:** `node --check` na wszystkich zmienionych/nowych plikach + `npm test` (**100% PASS**) + `git commit` po każdej partii.  
> *(Samouczek dla nowych graczy został zapisany w `ROADMAP.md` jako backlog na `v1.0.0+`.)*

---

## PARTIA 1 — ✅ UKOŃCZONA (`commit 9f825ea`) — Naprawy Bugów, Skalowanie Endgame (`mLvl 1–150+`) & Koniec One-Shotów
*Cel: Naprawić wszystkie błędy wykryte w playteście na `mLvl 100–120+` i urealnić walkę w zwarciu.*

1. **Koniec „One-Shot Fiesty” na `mLvl 100–150+`:**
   - Dwufazowa krzywa obrażeń wrogów w `scaleEnemy` (`1.0160^d` do `mLvl 50`, potem **`1.0082^d`**) + `DIFFICULTIES.dmgMul` (`1.00 / 1.18 / 1.36`, przy zachowaniu wysokiego HP/szybkości Koszmaru!).
   - **Pancerz jako `Armor Rating` skalujący się z `iLvl`** (`DR = armorRating / (armorRating + 140 + 7.5 * mapMLvl)`) + premia Witalności HP na sprzęcie `iLvl > 50` (`+22.5%` na `iLvl 100`, `+45%` na `iLvl 150`).
   - *Efekt:* na `mLvl 120` Koszmar zwykły mob bije **`28%` HP**, a wielki telegrafowany Boss Slam **`~81%` HP** (przeżywalny lub zbijany Idealną Paradą do `8%` HP; wejście ze starym sprzętem `iLvl 50` nadal surowo karze!).
2. **Pełne Skalowanie 🔥 Żaru Ignisa, 💎 Esencji Runicznej & Klejnotów (`mLvl 1–150+`):**
   - Usunięcie twardego capa Bossa na `T16` (`Math.min(4, ...)`). Jedna funkcja `getCurrencyMLvlScale(mLvl)` (`1.0×` → `2.57×` na `mLvl 50` → **`6.44×` na `mLvl 120`** → **`8.20×` na `mLvl 150`**) + `rollStochasticInt` (koniec schodków `1→2`).
   - *Oczekiwany uzysk na mapę:* `mLvl 10` = `21🔥/17💎` → `mLvl 50` = `42🔥/34💎` → **`mLvl 120` = `104🔥/82💎` (Normal) / `372🔥/297💎` (Koszmar Przeklęta Otchłań)**!
   - Przetop (`salvage`) skaluje się z `iLvl` (`+1🔥` co 25 `iLvl`); **od `mLvl 60+` wypadają i pojawiają się u Kupca WYŁĄCZNIE klejnoty `≥ [T2]`** (zero śmieciowych `[T1]` w endgame!), a od `mLvl 100+` dodatkowo rosnąca szansa na **`[T3]`** (`25% → 45%`)!
3. **Zdjęcie Sufitu `iLvl 50` u Kupca, w Hazardzie i Zleceniach + Blokada Manekina:**
   - Kupiec Zdzisław i Hazard oferują sprzęt do **`max(Poziom, najwyższy oczyszczony mLvl)`** (ze stepperem `[-5 / +5 / MAX]` w oknie Kupca, uczciwym skalowaniem cen złota i klejnotami `≥ [T2]` od `refLvl >= 60`, `[T3]` od `refLvl >= 100`!).
   - **Blokada Manekina (`isDummy`):** `trackContractProgress` odrzuca `state === "hideout"` oraz `enemy.isDummy` (koniec farmienia Zleceń na Manekinie!).
   - **Zlecenia Endgame:** skalowane cele + `minMLvl` dla zleceń mistrzowskich + godne nagrody (`Złoto + 🔥 Żar + 💎 Esencja + Klejnoty [T2–T3] + Epik iLvl = maxClearedMLvl`).
4. **Czytelne UI Mikstur (`[H]` / `[Q]`) + Statusy Bezpośrednio Nad Głową Bohatera:**
   - Pasek `.flask-bar` podzielony wyraźnie na **2 komory** (`50%` separator) + tekst **`Ładunki: 2/2`**, **`Ładunki: 1/2`**, **`0/2 (68%)`** zamiast mylącego `GOTOWE (50%)`.
   - **Statusy nad bohaterem (`HordeRenderer.drawHero`, 60 FPS, `0 shadowBlur`):** bezpośrednie, czytelne kolorowe ikony z czasem trwania nad paskiem HP postaci dla aktywnych debuffów (**🩸 Krwawienie**, **🔥 Podpalenie**, **☣️ Trucizna**, **❄️ Mróz**, **⚡ Porażenie**, **🛡️ Rozbicie**) + kluczowych krótkich buffów (🌿 Mocarz, ⚔️ Kontra)!
5. **Anty-Cheese Parady `[SPACJA]` (koniec bezkarnego stania w tłumie):**
   - Okno `0.55s` (`0.26s` Idealna Parada), `0` darmowej Bariery/odrzutu przy pudle, stun tylko na atakującym (nie `135px` AoE stunlock!), **Przełamanie Gardy** (`55% → 40% → 25%` DR przy wielu ciosach naraz), **DoT ignoruje Gardę**, **Presja Otoczenia** (`+20%` szybkości ataku mobów gdy stoisz nieruchomo `>1.2s` w `>=3` wrogach!).

---

## PARTIA 2 — ✅ UKOŃCZONA — Tryb Celowania Kursorem `[C]`, Nowa Ekonomia Many & Refaktor `resolveSpellChainStats` + Naprawa `heal`/Dymków
*Cel: Myszka ma realne znaczenie w walce, Mana staje się zasobem taktycznym, a system gemów i tooltipów zyskuje JEDNO źródło prawdy. Nowe systemy piszemy jako czyste moduły w `scripts/modules/` (< ~500 linii każdy)!*

### Sugerowane nowe moduły (`scripts/modules/`, podpięte w `index.html` i `AGENTS.md`):
- `scripts/modules/horde_aim.js` (`window.Game.Aim`) — logika `aimMode ("auto"|"cursor")`, projekcja kursora ekran→świat co klatkę, magnetyczne wykrywanie wroga pod kursorem (`48px`), `isCursorAimActive()`, `getAimContext()` oraz rysowanie celownika `drawCursorReticle()` (`0 shadowBlur`).
- `scripts/modules/horde_mana.js` (`window.Game.Mana`) — formuły `maxMana`, `manaRegen`, mnożniki PoE `manaMul`, `getEffectiveSpellManaCost()`, obsługa Mikstury Many `[R]` i Mana Leech / Mana-on-Kill.
- `scripts/modules/horde_spell_math.js` (`window.Game.SpellMath`) — jedno źródło prawdy `resolveSpellChainStats(slot, st, engine)` napędzające walkę (`tryCastSpellSlot`), Kalkulator DPS (`_computeSpellMath` / `computeBuildDpsReport`) oraz Dynamiczne Dymki Live (`buildGemTooltipHtml`).

### Dokładna specyfikacja techniczna Partii 2:
1. **Tryb Celowania Kursorem (`Auto` vs `🎯 Kursor [C]`):**
   - Przełącznik `[C]` (`e.code === "KeyC"`) + pigułka `#btn-aim-mode` w `.hud-util-group` (domyślnie `"auto"`, zapisywane w `localStorage` = 0 regresji w testach).
   - Śledzenie myszy na `window` (`pointerScreen`) + re-projekcja `cursorWorld` co klatkę podczas ruchu kamery `WASD`, z automatycznym fallbackiem do `"auto"` gdy kursor jest nad HUD/modalem (`overUi`) lub poza canvasem.
   - `getAimContext(fallbackTarget)` kieruje Łuk/Kostur, cięcia/uderzenia Miecza/Sztyletów/Młota (wektor ku kursorowi!) oraz wszystkie zaklęcia (pociski, wiązki, meteory, wiry, totemy, miny) prosto w **kursor / wroga pod kursorem (`48px` magnetyzm)**.
   - Ostry celownik na Canvasie (`drawCursorReticle`, `0 shadowBlur`): błękitne nawiasy `#38bdf8` + delikatna linia kierunkowa w locie, karmazynowo-złoty obracający się lock `#fb7185/#facc15` na wrogu pod kursorem (`canvas.style.cursor = "none"` gdy aktywny).
2. **Prawdziwa Ekonomia Many (`scripts/modules/horde_mana.js`):**
   - Odpięcie `maxMana` od `gearSpell`:
     - `maxMana = Math.round((50 + (level - 1) * 2.6 + gearManaFlat + treeManaFlat) * (1 + treeManaPct/100) * (staff ? 1.25 : 1.0))`
     - `manaRegen = (4.2 + maxMana * 0.048 + gearManaRegen) * (1 + treeManaRegenPct/100) * (staff ? 1.20 : 1.0) * (manaFlaskBuff > 0 ? 1.45 : 1.0)`
   - Nowe statystyki na sprzęcie (Fokus, Hełm, Amulet, Pierścień): `manaFlat` (`8–35` skalowane z `iLvl`) oraz afiksy `manaLeechPct` (`1–4%`, limit odzysku `12% MaxMana/s`) / `manaOnKill`. Bazowo każdy bohater ma `+1.5` Many za zabójstwo.
   - Bazowe koszty zaklęć (`SPELLS.*.manaCost`): `fireball/spark/blood_magic/poison_orb: 6`, `splash/orbit_blades: 7`, `arcane_nova: 8`, `light_beam/heal: 9`, `meteor_rain: 10`, skalowane `+5%` za Tier (`T2..T5`).
   - **Mnożniki PoE `manaMul` na każdym z 27 Klejnotów Wsparcia (`RUNES.*.manaMul`, iloczynowo!):** `1.15×` lekkie (`del_single`, `eff_none`, `eff_leech`, `eff_gold`, `eff_shield`, `trig_move_cdr`), `1.22×` średnie (`trig_atk_cdr`, `trig_kill_cdr`, `del_pierce`, `del_orbit`, `eff_burn_spread`, `eff_ice_boom`, `eff_poison_cloud`, `eff_shock`, `eff_blood_boom`), `1.30×` ciężkie (`trig_crit_reset`, `trig_hit_proc`, `del_multi`, `del_chain`, `del_nova`, `del_fork`, `eff_executioner`, `eff_cursed_ground`), `1.35×` ekstremalne (`trig_overcharge`, `trig_echo`, `del_vortex`), `0.00×` dla `trig_blood_sacrifice`!
   - **Mikstura Many (`[R]` w walce / klik w Kulę Many `#vital-mp-wrap`):** `2` ładunki (`0..100`, `+5/+10/+25` za kill i `+2.5/s` na Bossie), odnawia natychmiast **`45% MaxMana`** + **`+45%` regeneracji Many przez `5s`** (`CD 2.5s`). *(W Kryjówce przy otwartym Kupcu `[R]` nadal odświeża sklep!)*
   - Feedback HUD: Kula Many `.is-low-mana` (`<22%`) + `.mana-starved-pulse`, a na gotowych kafelkach zaklęć bez Many stan `.no-mana` i napis `BRAK MANY`.
3. **Jedno Źródło Prawdy `resolveSpellChainStats(slot, st)` + Naprawa `heal` & Dynamiczne Dymki Live:**
   - Zastąpienie 3 zduplikowanych bloków `switch (g.gemId)` jedną wspólną funkcją napędzającą **walkę + Kalkulator DPS + dynamiczne dymki**!
   - **Pełna naprawa `Tarczy Odnowy` (`heal`):**
     - Flaga `healIsOffensive = hasExplicitDelivery || hasOffensiveEffect || skillT >= 5` → auto-cast po CD (także na Manekinie Treningowym!); w trybie ochronnym sprawdza też `chillTimer`/`shockTimer` dla T2.
     - `healPowerMul = 1 + Math.min(0.65, (mult - 1) * 0.45)` (uwzględnia `mult`, `quality`, `echoDmgMul`, `del_single` `+8+4t%`).
     - Bazowy **Święty Rozbłysk** (`155px`, `0.55×SP × mult`) dla każdego ofensywnego `eff_*` na `heal` (przenosi statusy, wybuchy, klątwy, egzekucję, złoto od T1!).
     - Limit Bariery `0.45 × maxHp` gdy `heal` ma `eff_shield` (spójnie w walce i `_computeSpellMath`), `T5 Święta Aegis` skalowane przez `mult`, pełne raportowanie `statuses` oraz **OBA bloki** (Leczenie + Święte Obrażenia) w dymku i modalu `[L]`!
   - **Dynamiczne Dymki Live (`buildGemTooltipHtml` & `renderSpellsModal`):** pokazują realny `CD` (min. `0.45s`), realny `Koszt Many` z rozpisem mnożników, Jakość `qMul` w opisach `RUNES`, sekcję **✦ Bonusy z Ekwipunku i Postaci** (`crossBonuses`), przyrost `deltaHeal`/`deltaBarrier` w `computeGemDamagePreview` oraz **synchronizują wszystkie 10 rozjazdów stałych** z `docs/MECHANICS_AUDIT_V0_9_5.md` (`cdr` cap `60%`, `eff_shock` `25%→41%`, `qMul` w `applyTriggerEvent`/`step`, `Boss Uniques` w `computeBuildDpsReport`, Reguła Duplikatów `2×/3×`!).

---

## PARTIA 3 — ✅ UKOŃCZONA — 16 Nowych Klejnotów (`4` Aktywne Zaklęcia + `12` Wsparć)
*Cel: Ogromna głębia buildów — w tym Czysty Arcymag Many, Totemy, Miny, Tornada i Snajper Kursora!*

- **4 Nowe Zaklęcia Aktywne (`SPELLS` → łącznie `14`, każde z pełną drabinką `T1→T5`, VFX 60 FPS i pełną matrycą z 12 Kształtami):**
  1. **`mana_singularity` — Wybuch Many:** spala `12%` obecnej Many (`+7–9%` obr. za każdy 1 pkt wydanej Many!), implozja + Kryształ Rezonansu oddający Manę!
  2. **`frost_totem` — Totem Mroźnej Straży:** przyzwane kryształowe Totemy (`2→3`), których strzały dziedziczą WSZYSTKIE wpięte Kształty i Efekty!
  3. **`blood_lance` — Krwawa Lanca:** błyskawiczna przebijająca włócznia pod Kursor (`+15–30%` więcej DMG za każdego przebitego wroga do `+120–150%`!).
  4. **`storm_cyclone` — Trąba Burzowa:** wędrujące Tornado Błyskawic (`max 5`), które wciąga moby i wchłania żywioły napotkanych statusów/kałuż!
- **12 Nowych Klejnotów Wsparcia (`RUNES` → łącznie `39`):**
  - *Rytm (2):* **`Puls Kroku`** (darmowy rzut co X px biegu `WASD`), **`Gniew Parady`** (Idealna Parada/Unik odpala krytyczne, wzmocnione zaklęcie + `-50%` CD!).
  - *Kształt (4):* **`Poszukiwacz Celów`** (samonaprowadzanie), **`Kaskada Fal`** (`2–3` narastające wybuchy w linii), **`Runiczna Mina`** (miny detonacyjne), **`Wiązka Skupiona`** (natychmiastowy laser `+25%` w Bossów!).
  - *Efekt (6):* **`Przeciążenie Many`** (*Arcymag* — spala `12–20%` Maks. Many na ogromny płaski DMG!), **`Kradzież Many`** (`-15%` kosztu Many + odzysk za trafienie!), **`Zaraza Alchemika`** (`2×` Trucizna + rozlew wszystkich stosów Jadu/Krwawienia przy śmierci!), **`Krwawy Osąd`** (detonuje `≥2` Krwawienia + leczy `2.5%` HP!), **`Wzmocnienie Krytyczne`** (płaski Kryt + obr. kryt. + stosy Kryta!), **`Katalizator Żywiołów`** (`+10–30%` DMG za każdy aktywny status na celu + `-30%` ICD Reakcji!).

---

## PARTIA 4 — ✅ UKOŃCZONA — Drapieżne AI & 2 Łowców Szybszych od Gracza (*Instynkt Drapieżcy*)
*Cel: Moby przestają być bezmyślnymi piniatami — zmuszają do przewidywania, parowania i priorytetyzacji celów.*

- **Predykcja Krzywoliniowa (`updateHeroMotionTracker` + `predictHeroPosition`):** śledzi prędkość kątową skrętu (`turnRateEma`), przecinając kiting po okręgu.
- **2 Drapieżcy Szybsi od Gracza (`405–540 px/s`, limit 1–2 żywych naraz, 0 na Fali 1 Mapy 1 i na Bossie):**
  1. **`apex_bloodhound` — Krwawy Ogar Pościgowy:** Zew Pościgu (`+18%` w ucieczce), Krwawy Skok (`0.58s` telegrafu, zablokowany wektor `0.22s` przed skokiem), rozbicie o filar = `1.4s` stun + **`ODSŁONIĘTY +50% DMG`**!
  2. **`phantom_interceptor` — Widmowy Przechwytywacz:** ścina zakręty z powidokami i stawia poprzeczne **Cięcie Odcinające** (`0.55s` telegrafu) — kontra nagłym zwrotem/zmyłką!
- **Szachownica Stref Odcinających** (moździerze/snajperzy z blokadą `0.35s` przed strzałem/klatki przed trasą) + **Koordynacja Paczki** (przerywalny *Rozkaz Natarcia* Dowódcy, *Osłona Tylnej Linii*, *Ogień Krzyżowy* `±95°`).
- **Spektakularna Kontra:** Idealna Parada na Drapieżcy = **`⚡ PRZEŁAMANY!`** (`2.0s` stun + **`3.5s` Odsłonięty `+50% DMG`** + `-50%` CD Parady), a Mróz / Wir Grawitacji / Przeklęta Ziemia / Ogłuszenie Młota przełamują jego pęd (`-22%` szybkości, blokada skoku `2.2s`)! + 4 autorskie dźwięki Web Audio.

---

## PARTIA 5 — ✅ UKOŃCZONA — Wielkie Połączone Drzewko Umiejętności PoE (`150` Węzłów z Prawdziwym Pathingiem!) — Katalog & Silnik
*Cel: Jedna gigantyczna, w pełni POŁĄCZONA pajęczyna w stylu Path of Exile (NIE oddzielne zakładki jak w Skyrim!) — ~50 pkt na Poz. 50 → ~100 węzłów nieodblokowanych + ekstremalne Keystony i build Arcymaga Many!*

- **Jedna Połączona Sieć `SKILL_TREE_CATALOG` (~150 węzłów, prawdziwy graf z drogami, pierścieniami i mostami między sektorami!):**
  - **Centralne Serce Run (`start`)** → rozchodzi się na **5 głównych autostrad klasowych i 6 połączonych sektorów uniwersalnych** spiętych obwodowymi pierścieniami przesyłowymi (możesz zacząć od Miecza i fizycznie *przejść ścieżką* po obwodzie do *Arcymaga Many* albo *Paktu Szkła*!).
  - **Konkretne, ekscytujące Notable & Ekstremalne Keystony PoE:**
    - Notable zmieniające broń: np. **`+1 Dodatkowa Strzała`** dla Łuku (każdy strzał i Salwa!), **`+1 Przeskok`** Kostura, **`+1 Dodatkowe Pchnięcie`** Sztyletów, **`+25% Zasięgu Cięcia`** Miecza, **`+1 Wstrząs Wtórny`** Młota!
    - **Ekstremalny Glass Cannon — `Pakt Szklanego Boga` (Keystone na zewnętrznej krawędzi):** **`100%` Gwarantowany Krytyk na WSZYSTKIM (`critChance = 1.0`) + `+40%` obrażeń krytycznych**, ale otrzymujesz **`500%` (`5×`) obrażeń** — prawdziwy hardcore „nie daj się dotknąć”!
    - **15 transformujących Kamieni Milowych Broni** (*Sąd Riposty*, *Klinga Horyzontu*, *Krwawy Młyn*, *Strzała Balisty*, *Burza Grotów*, *Salwa Kataklizmu*, *Cios Widma*, *Toksyczna Rzeź*, *Wachlarz Sztyletów*, *Kataklizm Tektoniczny*, *Gniew Pioruna*, *Kowadło Odwetu*, *Chór Arcymaga*, *Pryzmat Konwergencji*, *Rdzeń Supernowej*).
    - **Pełny sektor 🔵 Arcymag Many** (*Rezerwuar Arcymaga*, *Umysł Ponad Materią* `30%` obrażeń w Manę, *Przeciążenie Arcymaga*!) + *Przymierze Krwi*, *Żelazna Twierdza*, *Niezłomny Cios*, *Monolit Jednego Zaklęcia*, *Alchemik Pędu*, *Pęd Niszczyciela*, *Mistrz Kataklizmu*, *Pogromca Tytanów*!
- **Darmowy Respec** do Poz. 14 + **ZAWSZE darmowy zwrot punktów nieaktywnych broni** przy zmianie klasy + `allocatedNodes` w `localStorage` + 100% integracja w `getHeroStats`, walce, `_computeSpellMath` i `computeBuildDpsReport`!

---

## PARTIA 6 — ✅ UKOŃCZONA — UI Drzewka PoE `[T]` (Pan/Zoom + WYSZUKIWARKA + Ikony/VFX Wszystkich Keystonów) & Końcowy Audyt Spójności
*Cel: Efekt „wow, ile tu jest możliwości!” przy otwarciu `[T]` + zero niespójności między mechanikami.*

- **Rzeźbiony Modal Drzewka `[T]` (klikalny z `#hud-level` i `#btn-talents`):**
  - **Pełny Pan & Zoom** (przeciąganie myszką + kółko + przyciski szybkiego skoku do skrzydeł i broni) z wyraźną skalą wszystkich **~150 węzłów** i pulsującymi złotymi połączeniami!
  - **🔍 WYSZUKIWARKA NA ŻYWO (jak w Path of Exile!):** wpisanie np. `"kryt"`, `"mana"`, `"parada"`, `"krwawienie"`, `"salwa"`, `"totem"` natychmiast podświetla wszystkie pasujące węzły i Keystony pulsującą złotą obwódką, przygaszając resztę!
  - **Każdy Keystone ma swoją ikonę ORAZ widoczny gołym okiem efekt na Canvasie** (Fala Ostrza, Bełt Balisty, Widmowy Cień, 3× Wstrząsy Wtórne, Aura Supernowej, Tarcza Many, Fala Kinetyczna — 60 FPS, `0 shadowBlur`) + 3 dźwięki Web Audio (`skill_allocate`, `keystone_unlock`, `skill_respec`) + podgląd zmiany DPS na żywo w Inspektorze!
- **Końcowy Audyt Cross-Skalowania & Testy:**
  - Pełny test E2E wszystkich modali, test macierzy `14 Zaklęć × 39 Wsparć`, test wszystkich 27+ Keystonów w walce + Kalkulatorze DPS, symulacja `balance_sim.cjs` dla 5 broni na `mLvl 1 → 120` + wpis `v0.9.5` w `ROADMAP.md`!

---

## PARTIA 7 — 👉 NASTĘPNY KROK: Grafiki Nano Banana 3 (Ostatnie 12 `V070` + Nowe Zaklęcia, Supporty, Drapieżcy & Herby Keystonów!)
*Po resecie quoty Nano Banana 3 (`~04:04 CET`) — realizowane seriami:*
1. **Domknięcie 100% `V070_SWAP_LIST` (12 arkuszy):** `forge_cagesmith_sheet.png` (100% wrogów!) + 11 arkuszy VFX (`meteor_crater`, `acid_geyser`, `solar_pylon`, `solar_beam`, `frost_gale`, `volatile_blood_orb`, `eclipse_brazier`, `enemy_totem`, `cage_exit_chevron`, `commander_banner`, `commander_aura`).
2. **Dedykowane VFX & Ikony dla 4 Nowych Zaklęć + 12 Nowych Wsparć:** `mana_singularity_sheet`, `frost_totem_sheet`, `blood_lance_sheet`, `storm_cyclone_sheet`, `runic_mine_sheet` + spójny arkusz ikon nowych Klejnotów (`4×4` lub `4×1` + `6×2`).
3. **Drapieżcy Apex & Herby Keystonów Drzewka:** `apex_bloodhound_sheet.png`, `phantom_interceptor_sheet.png` + dedykowane medale dla najważniejszych Keystonów (tam gdzie istniejące ikony nie wystarczają).
