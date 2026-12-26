# Rejestr Mechanik, Bugów i Cross-Interakcji (`mechanics_audit_v0_9_5.md`)

> [!IMPORTANT]
> **Złoty Kontrakt Spójności (obowiązuje dla KAŻDEJ zmiany w `v0.9.5`):**
> `Zmiana` → **1. Warstwa Wizualna** (widoczna gołym okiem na Canvasie/UI, 60 FPS, `0× ctx.shadowBlur`) → **2. Liczy się WSZĘDZIE** (Walka live + Symulacja DPS `_computeSpellMath`/`computeBuildDpsReport` + Dynamiczne Dymki Live + Damage Log) → **3. Audyt Cross-Skalowania** (zgodność z 5 klasami broni, 8 Mocami Przedmiotów, 11 Unikatami, 12 Cechami, 6 Reakcjami, 14 Zaklęciami, 39 Wsparciami i 150 węzłami Drzewka!).

---

## 1. Zidentyfikowane Przyczyny Wszystkich Bugów z Playtestu (`mLvl 100–120+`)

| # | Bug zgłoszony przez gracza | Dokładna przyczyna w kodzie (`v0.9.1`) | Planowana naprawa (`v0.9.5`) |
|---|---|---|---|
| **1** | **One-shot fiesta od `mLvl 100+`** | `scaleEnemy` (`horde_game.js:7142`) skaluje DMG wrogów wykładniczo `1.022^d`, podczas gdy HP sprzętu rośnie `1.0068^d` (`:992`), a **`item.armor` (`:1100–1112`) W OGÓLE nie skaluje się z `iLvl`** (zatrzymany na `28–41%` od `iLvl 1` do `150`!). Na `mLvl 120` Normal Boss Telegraph bije `5 908` vs `3 648` EHP Łuku/Kostura! | Dwufazowa krzywa `dmgScale` (`1.0160^d` do `mLvl 50`, `1.0082^d` po `mLvl 50`) + `DIFFICULTIES.dmgMul` (`1.00 / 1.18 / 1.36`) + **Armor Rating skalowany z `iLvl`** (`DR = arm / (arm + 140 + 7.5*mLvl)`) + premia Witalności sprzętu `iLvl > 50` → Boss Slam `58–83%` HP (śmiertelny, ale przeżywalny / parowalny!). |
| **2** | **Płaski drop 🔥 Żaru i 💎 Esencji na `mLvl 120`** | `handleBossDefeated` (`:12553`) ma twardy cap `Math.min(4, ...)` (zamraża Bossa od `T16 / mLvl 75` na `7🔥/6💎`), `rollLoot` (`:11296`) przez schodki `Math.round` daje 1–2, a dłonie Wyłomu (`:7736`) zawsze `1`. | Zunifikowana krzywa bez sufitu `getCurrencyMLvlScale(mLvl)` (`1.0× → 6.44×` na `mLvl 120` → `8.20×` na `mLvl 150`) + `rollStochasticInt` + skalowanie Przetopu z `iLvl` + dropy klejnotów `T2` (`mLvl 60+`) i `T3` (`mLvl 100+`). |
| **3** | **Hazard & Sklep zablokowane na `iLvl 50`** | `getVendorReferenceLevel()` (`:2572`) ucina `iLvl` do `MAX_PLAYER_LEVEL = 50`, ignorując najwyższą oczyszczoną mapę. | `getVendorMaxILvl() = max(hero.level, getHighestClearedMLvl())` + stepper `iLvl` u Kupca (`[-5 / +5 / MAX]`), spójne ceny złota i klejnoty `T2–T3` na wysokim `iLvl`. |
| **4** | **Zlecenia: słabe nagrody + bug na Manekinie** | `tryTriggerElementalReactions` (`:10502`) woła `trackContractProgress` bez `!enemy.isDummy`, `trackContractProgress` (`:2741`) nie sprawdza `state === "hideout"`, a nagrody to stałe `260–620g`, `0🔥`, `0💎`, `T1`. | Twarda blokada `state === "hideout" \|\| isDummy` + skalowanie celów i nagród wg `refMLvl` (`Złoto + 🔥 Żar + 💎 Esencja + Klejnoty [T2–T3] + Epik iLvl = refMLvl`) + `minMLvl` dla zleceń mistrzowskich. |
| **5** | **Potka ładuje się na `50%` i pokazuje `GOTOWE`** | `useLifeFlask` (`:8127`) zużywa `50` z `100` (2 ładunki), a `updateHud` (`:25499`) wyświetla mylące `GOTOWE (50%)`. | 2 wyraźne komory paska (`.flask-bar::after` na `50%`) + jednoznaczny tekst **`Ładunki: 2/2`**, **`Ładunki: 1/2`**, **`0/2 (68%)`**. |
| **6** | **Stanie w mobach podczas bloku `[SPACJA]`** | Brak obrażeń kontaktowych + `guardActive` (`0.70s`) nie zużywa się przy trafieniu (wszystkie ciosy biorą `95%` DR, nawet DoT!) + AoE stun `135px` na `1.1s` + odrzut nawet przy pudle + podłoga CD `3.2s` → efektywny perma-stun. | Okno `0.55s` (`0.26s` Idealna Parada), `0` Bariery/odrzutu przy pudle, stun tylko na atakującym (nie AoE `135px`), Przełamanie Gardy (`55% → 40% → 25%` DR na kolejne ciosy), DoT ignoruje Gardę, presja Otoczenia (`+20%` APS mobów gdy stoisz >1.2s w ≥3 wrogach). |
| **7** | **Mana nie ma znaczenia (`12–24/s` regen vs `2.6/s` koszt)** | `manaRegen = 3.2 + 0.08 * maxMana`, bazowe koszty `4–7`, a klejnoty wsparcia mają `0` mnożnika kosztu Many. | Nowa pula `maxMana` (niezależna od `gearSpell`), bazowe koszty `6–10` (+5%/Tier), mnożniki PoE `manaMul` (`1.15–1.35×` na wsparcie, `0.85×` dla *Kradzieży Many*, `0×` dla *Krwawej Ofiary*), Mikstura Many `[R]`, feedback `BRAK MANY`, oraz pełny build **Arcymag Many**! |
| **8** | **Błędy `heal` i statyczne/rozjechane dymki** | `heal` nie odpala się powyżej `88% HP` nawet z `del_*`, ignoruje `mult`/`quality`/`isEcho`, ukrywa DPS (`isSupportUtility: true`) i zwraca `statuses: []`. Logika wsparć zduplikowana w 3 `switch (g.gemId)`! | Jedno źródło prawdy **`resolveSpellChainStats(slot, st)`** dla walki, DPS i dymków! Ofensywny `heal` strzela po CD, bazowy *Święty Rozbłysk* dla `eff_*`, `healPowerMul`, dynamiczne dymki na żywo (CD, Koszt Many, Jakość `qMul`, Bonusy Ekwipunku/Drzewka!). |

---

## 2. Wykryte Rozjazdy Stałych (`content_catalog.js` vs `horde_game.js`) — Do Zsynchronizowania!
1. `cdr` hard-cap: `getHeroStats:3174` ma `62%`, a `getEffectiveSpellCd:5409` i `_computeSpellMath:8758` mają `50%` → ujednolicić na **`60%`**.
2. `daggers.critBonus`: `14` w katalogu (`:1256`) vs clamp `8` w silniku (`:3209`).
3. `sword` cleave: `1.15×/1.50×` w walce (`:5187`) vs `1.02×/1.40×` w `computeBuildDpsReport:9399`.
4. `ITEM_POWERS` opisy vs liczby w walce: `crit_chain_lightning` (`0.68` vs `0.42`), `venom_fissure_hit` (`0.55/112px/3.5s` vs `0.72/125px/3.6s`), `blood_nova_dash` (`1.25` vs `1.55`), `frost_nova_3rd` (`185px` vs `205px`), `orbiting_blades_proc` (`3.2s` vs `4.0s`).
5. `ITEM_TRAITS` opisy vs liczby: `shield_breaker` (`-6%` vs `-8%`), `fortune_strike` (`+40%/+12` 5s vs `+25%/+3` zawsze).
6. `RUNES` opisy vs liczby: `eff_shock` (`+25%..+45%` vs stałe `+25%`), `trig_move_cdr` (`1.50+0.35t` vs `1.45+0.30t`), `del_orbit` (`maks. 5` vs cap `8`), `trig_hit_proc` (`+20+10t%` vs `+15+7t%`), `renderSpellsModal` (`min. 0.35s` vs podłoga `0.45s`).
7. `applyTriggerEvent` (`:5368`) i `step()` (`:3877`) ignorują jakość klejnotu `qMul`.
8. `computeBuildDpsReport` (`:9617`) używa placeholdera `0.35 / 0.95` dla 5 `BOSS_UNIQUES` zamiast ich realnych mechanik.
9. Asymetria `trig_crit`: melee odpala `trig_crit` 1×/zamach, dystans 1×/trafiony cel, a **krytyki zaklęć w ogóle nie odpalają `trig_crit`**.
10. Limity globalne do uwzględnienia przy 150-węzłowym Drzewku + 16 nowych Gemach:
    - `orbitals` cap (`12` → `20` z węzłami Drzewka), `projectiles` cap (`180` → `240` z priorytetem głównych strzałów nad odłamkami), `barrierCap` (ujednolicić z modyfikatorem z Drzewka i `eff_shield`), `getHeroStats()` rozszerzyć o wszystkie modyfikatory Drzewka (`+projectiles`, `+chains`, `+pierce`, `elemDmgPct`, `dotDmgPct`, `reactionDmgPct`, `manaFlat/Pct/Regen/Leech/CostRed`, `maxBarrierPct`, `flaskChargeGain`, `guardCdMul`).

---

## 3. Pełna Mapa Cross-Skalowania (Kontrakt Weryfikacji Po Każdej Partii)
Po wdrożeniu każdej partii `v0.9.5` weryfikujemy wszystkie przecięcia:
- **5 Klas Broni** × **150 Węzłów Drzewka** × **8 Mocy Przedmiotów** (np. `volley_plus_2` + `Burza Grotów` + `del_multi` + `Kursor [C]`)
- **11 Unikatów** (`5 Boss` + `6 World` z `Kastetami THC`) × **12 Cech** × **Drzewko** (np. `Kastety THC` + `Cios Widma` / `Korona Szklanego Cesarza`!)
- **14 Aktywnych Zaklęć** × **39 Klejnotów Wsparcia** (w tym `2×/3×` duplikaty i `2×/3×` Kształty!) × **Ekonomia Many (`manaMul` / `eff_archmage` / `trig_blood_sacrifice`)**
- **6 Reakcji Żywiołów** × **Tryb Celowania Kursorem `[C]`** × **2 Drapieżcy Apex** × **Idealna Parada `[SPACJA]`** (`ODSŁONIĘTY +50% DMG`)!
