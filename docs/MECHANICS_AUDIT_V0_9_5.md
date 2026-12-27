# Rejestr Mechanik, Bugów i Cross-Interakcji (`mechanics_audit_v0_9_5.md`)

> [!IMPORTANT]
> **Złoty Kontrakt Spójności (obowiązuje dla KAŻDEJ zmiany w `v0.9.5`):**
> `Zmiana` → **1. Warstwa Wizualna** (widoczna gołym okiem na Canvasie/UI, 60 FPS, `0× ctx.shadowBlur`) → **2. Liczy się WSZĘDZIE** (Walka live + Symulacja DPS `_computeSpellMath`/`computeBuildDpsReport` + Dynamiczne Dymki Live + Damage Log) → **3. Audyt Cross-Skalowania** (zgodność z 5 klasami broni, 8 Mocami Przedmiotów, 11 Unikatami, 12 Cechami, 6 Reakcjami, 14 Zaklęciami, 39 Wsparciami i 150 węzłami Drzewka!).

---

## 1. Zidentyfikowane Przyczyny Wszystkich Bugów z Playtestu (`mLvl 100–120+`) — ✅ 8/8 NAPRAWIONE (Partia 1–2)

| # | Bug zgłoszony przez gracza | Dokładna przyczyna w kodzie (`v0.9.1`) | Status naprawy (`v0.9.5`) |
|---|---|---|---|
| **1** | **One-shot fiesta od `mLvl 100+`** | `scaleEnemy` (`horde_game.js`) skalował DMG wykładniczo `1.022^d`, a `item.armor` nie skalował się z `iLvl`. | ✅ **DONE (Partia 1):** Dwufazowa krzywa `dmgScale` (`1.0160^d` do `mLvl 50`, `1.0082^d` po `mLvl 50`) + `DIFFICULTIES.dmgMul` (`1.00 / 1.18 / 1.36`) + **Armor Rating skalowany z `iLvl`** (`DR = arm / (arm + 140 + 7.5*mLvl)`) + premia Witalności sprzętu `iLvl > 50`. |
| **2** | **Płaski drop 🔥 Żaru i 💎 Esencji na `mLvl 120`** | Twardy cap Bossa `Math.min(4, ...)` od `T16` i schodki `Math.round`. | ✅ **DONE (Partia 1):** Zunifikowana krzywa bez sufitu `getCurrencyMLvlScale(mLvl)` (`1.0× → 6.44×` na `mLvl 120` → `8.20×` na `mLvl 150`) + `rollStochasticInt` + skalowanie Przetopu z `iLvl` + dropy klejnotów `T2` (`mLvl 60+`) i `T3` (`mLvl 100+`). |
| **3** | **Hazard & Sklep zablokowane na `iLvl 50`** | `getVendorReferenceLevel()` ucinał `iLvl` do `MAX_PLAYER_LEVEL = 50`. | ✅ **DONE (Partia 1):** `getVendorMaxILvl() = max(hero.level, getHighestClearedMLvl())` + stepper `iLvl` u Kupca (`[-5 / +5 / MAX]`), spójne ceny złota i klejnoty `T2–T3` na wysokim `iLvl`. |
| **4** | **Zlecenia: słabe nagrody + bug na Manekinie** | `trackContractProgress` naliczał Manekina i dawał płaskie nagrody `260–620g`. | ✅ **DONE (Partia 1):** Twarda blokada `state === "hideout" \|\| isDummy` + skalowanie celów i nagród wg `refMLvl` (`Złoto + 🔥 Żar + 💎 Esencja + Klejnoty [T2–T3] + Epik iLvl = refMLvl`) + `minMLvl` dla zleceń mistrzowskich. |
| **5** | **Potka ładuje się na `50%` i pokazuje `GOTOWE`** | `useLifeFlask` zużywał `50` z `100`, a HUD pokazywał mylące `GOTOWE (50%)`. | ✅ **DONE (Partia 1):** 2 wyraźne komory paska (`.flask-bar::after` na `50%`) + jednoznaczny tekst **`Ładunki: 2/2`**, **`Ładunki: 1/2`**, **`0/2 (68%)`**. |
| **6** | **Stanie w mobach podczas bloku `[SPACJA]`** | Brak kar przy pudle, `0.70s` pełnej odporności + AoE stun `135px` + DoT blokowany. | ✅ **DONE (Partia 1):** Okno `0.55s` (`0.26s` Idealna Parada), `0` Bariery/odrzutu przy pudle, stun tylko na atakującym, Przełamanie Gardy (`55% → 40% → 25%` DR), DoT ignoruje Gardę, presja Otoczenia (`+20%` szybkości mobów gdy stoisz >1.2s w ≥3 wrogach). |
| **7** | **Mana nie ma znaczenia (`12–24/s` regen vs `2.6/s` koszt)** | `manaRegen = 3.2 + 0.08 * maxMana`, brak `manaMul` na wsparciach. | ✅ **DONE (Partia 2 + 3):** Moduł `horde_mana.js`, odpięta pula `maxMana`, bazowe koszty `6–11` (+5%/Tier), **39 mnożników PoE `manaMul`** (`0.85×` dla *Kradzieży Many*, `0×` dla *Krwawej Ofiary*), Mikstura Many `[R]`, feedback `BRAK MANY` oraz *Wybuch Many* + *Przeciążenie Many* (Arcymag). |
| **8** | **Błędy `heal` i statyczne/rozjechane dymki** | `heal` nie odpalał powyżej `88% HP`, ignorował `mult`/`quality`/`isEcho`, 3 duplikaty `switch`. | ✅ **DONE (Partia 2 + 3):** Moduł `horde_spell_math.js` (`resolveSpellChainStats` + `computeSpellMath`) napędzający walkę, Kalkulator DPS i dynamiczne dymki (14 zaklęć × 39 wsparć, ofensywny `heal`, *Święty Rozbłysk*, `crossBonuses`, `deltaHeal`/`deltaBarrier`/`deltaManaCost`). |

---

## 2. Wykryte Rozjazdy Stałych (`content_catalog.js` vs `horde_game.js`) — Status
1. ✅ **DONE (Partia 2):** `cdr` hard-cap ujednolicony na **`60%`** (`getHeroStats`, `getEffectiveSpellCd`, `horde_spell_math.js`).
2. ✅ **DONE (Partia 2):** `daggers.critBonus` zsynchronizowane na `8`.
3. ✅ **DONE (Partia 2):** `sword` cleave zsynchronizowane na `1.15×/1.50×` w walce i `computeBuildDpsReport`.
4. ✅ **DONE (Partia 2):** `ITEM_POWERS` opisy zsynchronizowane z liczbami w walce.
5. ✅ **DONE (Partia 2):** `ITEM_TRAITS` opisy zsynchronizowane z liczbami w walce.
6. ✅ **DONE (Partia 2):** `RUNES` opisy zsynchronizowane z liczbami w walce (`eff_shock` `25%→41%`, `trig_move_cdr`, `del_orbit`, `trig_hit_proc`, min. CD `0.45s`).
7. ✅ **DONE (Partia 2):** `applyTriggerEvent`, `step()` i `RUNES.*.desc(t, qMul)` uwzględniają jakość klejnotu `qMul`.
8. ✅ **DONE (Partia 2):** `computeBuildDpsReport` liczy realne mechaniki wszystkich 5 `BOSS_UNIQUES` + synergie Arcymaga i Katalizatora (Partia 3).
9. ✅ **DONE (Partia 2):** Krytyki zaklęć odpalają `trig_crit_reset` (throttle `0.25s`).
10. ✅ **DONE (Partia 5):** `orbitals` cap podniesiony `12 → 20` (z węzłem `el_not_orbit`), `projectiles` cap podniesiony `180 → 240`, ujednolicony limit Bariery `getHeroBarrierCap(st, extraPct)` (spójny między walką, `eff_shield` i `horde_spell_math.js`), a `getHeroStats()` rozszerzone o wszystkie 37 modyfikatorów Drzewka (`+projectiles`, `+chains`, `+pierce`, `elemDmgPct`, `dotDmgPct`, `reactionDmgMul`, `reactionIcdMul`, `manaFlat/Pct/Regen/Leech/CostRed`, `maxBarrierPct`, `flaskChargeGainPct`, `flaskEffectPct`, `guardCdMul`, `parryWindowAdd`, `armorPenPct`, `bossDmgPct`, `cullPct`, `dmgTakenMul` oraz 27 flag `keystones`).

---

## 3. Pełna Mapa Cross-Skalowania (Kontrakt Weryfikacji Po Każdej Partii)
Po wdrożeniu każdej partii `v0.9.5` weryfikujemy wszystkie przecięcia:
- **5 Klas Broni** × **150 Węzłów Drzewka** × **8 Mocy Przedmiotów** (np. `volley_plus_2` + `Burza Grotów` + `del_multi` + `Kursor [C]`)
- **11 Unikatów** (`5 Boss` + `6 World` z `Kastetami THC`) × **12 Cech** × **Drzewko** (np. `Kastety THC` + `Cios Widma` / `Korona Szklanego Cesarza`!)
- **14 Aktywnych Zaklęć** × **39 Klejnotów Wsparcia** (w tym `2×/3×` duplikaty i `2×/3×` Kształty!) × **Ekonomia Many (`manaMul` / `eff_archmage` / `trig_blood_sacrifice`)**
- **6 Reakcji Żywiołów** × **Tryb Celowania Kursorem `[C]`** × **2 Drapieżcy Apex** × **Idealna Parada `[SPACJA]`** (`ODSŁONIĘTY +50% DMG`)!
