# PLAN_V0_9_9_MASTER.md — Master Plan Patcha `v0.9.9` („Walka 2.0, Balans Kampanii v1.0, Arcymag, Fabuła & Asset/Audio-First”)

**Data utworzenia:** `2026-12-30` *(zaktualizowano `2026-12-31` o pełny feedback z playthrough Mieczem + 4 screenshoty)*  
**Źródła audytu:** Zespół 9 wyspecjalizowanych agentów AI (Senior Combat & AI Designer `pro` + 7 audytorów/scenarzysta `flash` + Browser QA `browser`, zweryfikowane w kodzie) **ORAZ** pełny playthrough Mieczem autora gry (`2026-12-31`, zapisany bez modyfikacji jako surowe uwagi do rekonesansu i doprecyzowania).  
**Cel nadrzędny `v0.9.9` → `v1.0`:** Doprowadzić **kampanię 1→8 (koniec Aktu II)** oraz fundament pod docelową **kampanię 20 map + 3 samodzielne mapy trudnych bossów (Poz. 40 po kampanii, max Poz. 50)** do stanu, w którym walka ma ciężar, zero stackowania mobów, zero przypadkowych one-shotów, pełną czytelność wizualną bossów, uczciwy balans Range vs Melee, spójne Drzewko 2.0+ (z 4 pełnymi łańcuchami zaklęć), brak martwych bugów i pełne wsparcie **Asset-First & Audio-First** (`AGENTS.md` §2.8).

> [!IMPORTANT]
> **OBOWIĄZKOWA BRAMKA STARTOWA PRZED IMPLEMENTACJĄ `v0.9.9` (ZAPISANE NA PROŚBĘ AUTORA!):**
> 1. **NIE koduj `v0.9.9` od razu w ciemno!** Najpierw wykonaj **Fazę 0 — Dokładny Rekonesans w kodzie** (zwłaszcza obszarów z sekcji *Feedback z Playthrough Mieczem* poniżej, które NIE były jeszcze przeglądane w kodzie).
> 2. **Zawsze DOPYTAJ użytkownika przed wdrożeniem** (krótki, konkretny wywiad `/grill-me` / `ask_question`), szczególnie w sprawach:
>    - dokładnego tempa poziomów (autor osiągnął **Poz. 30** na końcu Mapy 8, a docelowo celuje w **Poz. 22–23 na końcu Mapy 8** oraz **Poz. 40 po 20 mapach + 3 osobnych mapach bossowych / max Poz. 50** — trzeba rozliczyć różnicę między grą bez zleceń vs ze zleceniami/farmą!),
>    - konkretnych procentów nerfa `Kroku Burzy` / `Pulsu Kroku` oraz decyzji co do nieśmiertelnego komba z `Tarczą Odnowy`,
>    - wizji reworku Bossów 1–2 (`Król Szkieletów`, `Magmowy Kolos`), `Flicker Strike` (Fiora/PoE) i `Sądu Riposty` (wielkie uderzenie AoE),
>    - hierarchii VFX / wygaszania efektów, progów dropu Unikatów oraz listy nowych grafik (mosty Kronosa, pociski Map 1–4, sprite'y Flickera, lasery, Sąd Riposty), które autor wygeneruje w pierwszej kolejności (Zasada `ASSET-FIRST & AUDIO-FIRST`).
> 3. **Realizuj `v0.9.9` w czystych, niezależnych Fazach (`Faza 0 → Faza 5`)** — po każdej fazie testy + krótka weryfikacja, zamiast mieszać wszystko naraz.

---

## FEEDBACK Z PLAYTHROUGH MIECZEM (2026-12-31) — Uwagi Użytkownika & 4 Screenshoty *(DO REKONESANSU I KONSULTACJI)*

> **Uwaga:** Poniższe punkty pochodzą bezpośrednio z rozgrywki Mieczem autora (`v0.9.8+`). Poza 2 pozycjami oznaczonymi `✅ NAPRAWIONE OD RAZU`, celowo NIE grzebano jeszcze w kodzie dla tych punktów — są bazą pod **Fazę 0 (Rekonesans + Wywiad)** przed wdrożeniem `v0.9.9`.

### A. Naprawione od razu (`2026-12-31`, `v0.9.8+` Hotfix)
- ✅ **Freeze / lag wymagający `F5` po dialogach przed bossem na Mapach 6, 7 i 8:** znaleziono i usunięto podwójny `this.emit("boss_spawned", ...)` w `scripts/horde_game.js` (który 2× odpalał `playDialog` i nadpisywał `prevEngineState` na `"paused"`) + dodano ochronę przed duplikatami w `scripts/modules/horde_story_ui.js` (+ Test `96.`).
- ✅ **Brakujący sprite Urządzenia do Map w Kryjówce:** podpięto gotowy 6-klatkowy `img/props/v3/map_device_pedestal_sheet.png` w `scripts/modules/horde_renderer.js` i `scripts/modules/horde_config.js` (usunięto `if (s.id === "map_device") continue;`, zachowano pełne Y-sortowanie, poświatę i etykietę).

### B. Wizualia, Czytelność Walki, UI & Bugi ze Screenshotów (`v0.9.9`)
1. **Zepsuty sprite Bloku / Parady (błękitna bańka non-stop w Kryjówce — Screenshot 1):** niebieska sześciokątna obwódka/kopuła jest aktywna bez przerwy nawet w Kryjówce (prawdopodobnie podpięta pod zwykłą Barierę zamiast aktywnego bloku). Oczekiwanie: niebieska obwódka = tylko podczas aktywnego bloku po użyciu `[SPACJA]`, pomarańczowa/złota = przy Perfekcyjnej Paradzie (całość do uporządkowania w kodzie!).
2. **Krytyczny VFX Clutter / „biała plama” zakrywająca Bossów (Screenshot 2 — *Marzanna* / *Szaman Mokradeł*):** przy pełnych łańcuchach zaklęć i reakcjach na ekranie robi się tyle nakładających się jasnych efektów, że **autor nie widział bossa Marzanny ani przez sekundę!** Wymagany system **Hierarchii i Priorytetu VFX** (limity nakładania addytywnego, przygaszanie/capping efektów gracza, gwarancja że Boss, jego sylwetka i telegrafy zagrożeń są ZAWSZE czytelne nad efektami gracza!).
3. **Mosty u Kronosa (Mapa 8) skrajnie źle połączone (Screenshot 3):** twarde prostokątne cięcia kafli i krzywe połączenia mostów z tarczą zegara — do przebudowy geometrycznej + autor może wygenerować dedykowane assety łączeń/mostów!
4. **Ściana Trofeów w Tablicy Zleceń pokazuje tylko 5 Bossów zamiast 8 (Screenshot 4):** nagłówek `ŚCIANA TROFEÓW 5 BOSSÓW` i brak 3 tarcz Aktu II (Boruta, Marzanna, Kronos — mimo że arkusz `boss_trophies_act2_sheet.png` już jest na dysku!).
5. **Trackery wszystkich stacków nad postacią / w UI:** dodać czytelne trackery dla KAŻDEJ mechaniki posiadającej stosy (stacki), aby gracz zawsze wiedział, ile ma ładunków i co aktualnie działa.
6. **Wygląd laserów („prosta tępa linia”):** nadać laserom (wrogów i gracza) bogatszy kształt, profil, ostrość/zwężenie, rozbłysk wylotowy i trafienie zamiast płaskiego prostokąta.
7. **Recykling assetów pocisków na Mapach 1–4:** bardzo dużo mobów z pierwszych 4 map strzela dokładnie tym samym sprite'em strzały/pocisku — wykonać pełny przegląd i zaplanować dedykowane nowe assety pocisków (`ASSET-FIRST`).
8. **Skala Eventów śród-mapowych:** **Rytuał Krwi** oraz **Wyłom (Breach)** są stanowczo za małe — powiększyć obszar obu eventów ok. **3–4×**.
9. **Pathing mobów na Mapie 5 (`ufo_orbit`):** ścieżkowanie potworów zachowuje się podejrzanie — do zbadania w rekonesansie.

### C. Walka, Style Miecza, Bossowie, Klejnoty & Drop Unikatów (`v0.9.9`)
10. **Mapa 1 koszmarnie wolna i nudna na startowym Mieczu (60 złota):** bicie 1. mapy na Normalnym bez afiksów trwało **~5 minut**, a gra komunikowała „wzmocnij swój build” mimo braku złota. Propozycja autora: osłabić 1. mapę (np. **`-25%` HP mobów**) i/lub wzmocnić wczesny Melee.
11. **Ekstremalne stackowanie mobów & 2-schematowy gameplay:**
    - *Melee:* bieganie w kółko + spam `[SPACJA]` i `[Q]`, moby same giną albo dostajesz one-shota.
    - *Range:* identyczne bieganie w kółko + spam `[SPACJA]` i `[Q]`, tylko bez one-shota bo jesteś na dystans.
    *(Powiązać z Partią 1: Anty-Stacking, tempo mobów, `[SPACJA]` i kontry Anty-Range!)*
12. **Pełny rework 2 pierwszych Bossów (`Król Szkieletów` i `Magmowy Kolos`):** obecnie stoją jak „klocki”, puszczają proste ataki z ~3-sekundowym, banalnym oknem uniku i brakuje im prawdziwych unikalnych mechanik — zaprojektować od nowa.
13. **Brak mechanik Anty-Range u Bossów Aktu I (Mapy 1–5):** jedynie boss z Mapy 3 (*Cień Otchłani*) ma sensowny doskok — dodać mechaniki zmuszające Range do ruchu u pozostałych Bossów 1–5.
14. **Nerf OP Klejnotów Wsparcia + Audyt Game-Breaking Combos:**
    - **`Krok Burzy` (`trig_move_cdr`)** i **`Puls Kroku` (`trig_step_pulse`)** są zdecydowanie za mocne (wstępny kierunek autora: **`Krok Burzy` ok. `-35%`**, **`Puls Kroku` ok. `-75%`**, albo dokładne wyliczenie z agenta AI przy zachowaniu fajnego konceptu).
    - **Nieśmiertelne kombo:** `Tarcza Odnowy` (gem leczący HP) + `Krok Burzy` + `Puls Kroku` + odnawiacze CD czynią gracza praktycznie nieśmiertelnym! Autor zaznacza, że może nie kasować komba całkowicie (bo wymaga konkretnych gemów), ale **przeprowadzić pełny audyt WSZYSTKICH klejnotów wsparcia pod kątem game-breaking synergii**.
15. **Za wysoki drop rate Unikatów + Podgląd Lootu w Urządzeniu do Map (`[M]`):** autor wydropił aż **3 Unikaty do Mapy 4**! Docelowo: rzadkość Unikatów zbliżona do **Legendarnych**, ORAZ dodać **tabelę/podgląd możliwych dropów (Unikatów Bossa) bezpośrednio w Urządzeniu do Map**, żeby gracz wiedział kogo farmić (np. chcesz przedmiot Marzanny → farmisz Marzannę).
16. **Potwierdzony problem `reqLevel` w połowie Aktu I:** na Mapie 4 autor nie mógł założyć wypadających przedmiotów przez zbyt wolny poziom / za wysokie wymaganie poziomu itemów.
17. **Feedback po Stylach Miecza:**
    - **`Cyklon` (`ks_sword_cyclone`):** **10/10 — ZACHOWAĆ ŚWIETNY GAMEFEEL!** *(Ważne: przy ewentualnym rebalansie liczb nie zepsuć frajdy z Cyklonu!)*
    - **`Błysk Skrytego Miecza / Flicker` (`ks_sword_flicker`):** słaby gamefeel — bohater po prostu przesuwa się z punktu A do B; przebudować na styl **ulti Fiory (LoL) / prawdziwego Flicker Strike'a z PoE** + wygenerować nowe dedykowane sprite'y!
    - **`Klinga Horyzontu` (`ks_sword_horizon`):** fala przebijająca jest za mała — powiększyć ją ok. **3×**.
    - **`Sąd Riposty` (`ks_sword_riposte`):** efekt jest tak mały, że nie wiadomo co się dzieje — przerobić na **OGROMNE, soczyste uderzenie AoE we wszystkie moby** (np. gigantyczny spadający młot / uderzenie o skali *Deszczu Strzał*).

### D. Nowa Docelowa Struktura Kampanii & Progresja Poziomów *(KLUCZOWE DO UZGODNIENIA Z AUTOREM!)*
- **Docelowa wielkość gry:** **20 Map Kampanii + 3 osobne Mapy Samych Trudnych Bossów** (czysta walka z ciężkim przeciwnikiem).
- **Maksymalny poziom postaci:** **Poz. `50`**.
- **Docelowy poziom po ukończeniu całej Kampanii (20 map + 3 trudnych bossów):** **Poz. `40`** *(Poz. 40–50 zostaje na endgame)*.
- **Docelowy poziom po ukończeniu Mapy 8 (koniec Aktu II):** **Poz. `22–23`**!
  - *Obserwacja autora z playthrough:* Po Mapie 4 (po skompletowaniu 3 pełnych łańcuchów zaklęć lub odblokowaniu stylu broni) gra staje się trywialna, a na końcu Mapy 8 autor miał **Poz. `30`** (za wysoko względem docelowego `22–23`!).
  - *Zadanie na Fazę 0 (Rekonesans + Wywiad):* Zestawić dlaczego symulator 1-pass bez zleceń dał Poz. `11`, a żywa gra autora ze zleceniami/farmą dała Poz. `30`, i wspólnie z autorem ustalić dokładną krzywą XP, poziomów mocy po Mapie 4 oraz progi 20-mapowej kampanii!

---

## PARTIA 0 — Natychmiastowe Hotfixy Krytycznych Bugów (Zweryfikowane 1:1 w Kodzie!)

| # | Bug (Plik i Linia) | Skutek obecnie | Poprawka w `v0.9.9` |
|---|---|---|---|
| **B1** | `horde_act2_bosses.js:408,505` + `horde_act2_content.js:727` (`h.attackAnimTimer`) | `h.attackAnimTimer` **nie jest nigdzie ustawiany (`undefined`)** — żadna broń melee ani Supernova/Czarna Dziura nie może rozbić Bąbli Boruty, Zębatek Kronosa ani Grzybów `spore_bloom`! | Wywoływać helper obszarowy bezpośrednio z `performBasicAttack`, `HordeWeaponStylesV2` i `updateStaffSupernovaChannel` (jak `HordeAct2Biomes.onHeroAttackArea`). |
| **B2** | `horde_act2_content.js:78,120,162` vs `horde_game.js:12561,13430,14165` (`role: "specialist"`) | `spore_spitter`, `crystal_sniper` i `debt_scribe` nie istnieją w `performEnemyAttack` → biją **nieuniknionym hitscanem z 360–470px** i stoją w pierścieniu melee! | Dodać `"specialist"` do list ranged w `performEnemyAttack`, `assignEnemyEncirclementSlots`, `isMeleeRole`, `BACKLINE_ROLES` (`horde_predator_ai.js:31`), a `"pressure"` do `ESCORT_ROLES` i `isPouncer`. |
| **B3** | `horde_game.js:9869` (`ks_staff_prism`) | Brak `opts.isBasic` → Pryzmat przycina o **`-20% MORE` WSZYSTKIE 4 łańcuchy zaklęć, Unikaty i własne Wyładowanie**! | Dodać `opts.isBasic && opts.source !== "ks_staff_prism"` oraz `isReaction: true` + `1.45× SP` w `onStaffPrismDischarge`. |
| **B4** | `horde_skill_tree_combat.js:1111` (`ks_staff_supernova`) | Wywołuje `applyTriggerEvent("hit")` zamiast `"attack"` → darmowy exploit **`trig_hit_proc` (*Mściwa Kontra*)** bez otrzymywania ciosów, a `trig_atk_cdr` jest martwy! | Zamienić na `applyTriggerEvent("attack")` co 4 tiki (`0.48s`) i podpiąć Item Powers z `performBasicAttack`. |
| **B5** | `horde_game.js:2462` & `horde_spell_math.js:530` (`maxBarrierPct`) | Dolny clamp `0.35` kasuje karę `maxBarrierPct: -0.20` na `ks_staff_black_hole`! | Zmienić dolny clamp z `0.35` na **`0.10`**. |
| **B6** | `horde_act2_bosses.js:381` (`parry_clang`) & `horde_game.js:13631,14095` (`totem_spawn`) | `"parry_clang"` **nie istnieje** w `audio_engine.js` (cichy `unknown_event`); `triggerBossSignatureAttack` nakłada `totem_spawn` na każdy signature-atak bossów (nawet na lasery!). | Dodać profil `parry_clang` (`sfx_parry_clang.wav`), usunąć ślepe `totem_spawn` z boss signature attacks. |
| **B7** | `horde_skill_tree_combat.js:666-694` (`ks_hammer_tectonic`) & `horde_game.js:5597` (`el_not_orbit`) | `if/else` kasuje `extraAftershocks: 2` na Młocie Tektonicznym; `el_not_orbit` daje `+0` ostrzy dla `orbit_blades` bez `del_orbit`. | Połączyć pętlę `extraAftershocks` z `hammer_tectonic`; dodać `+treeMods.extraOrbitals` bezpośrednio do `orbit_blades`. |
| **B8** | `horde_items.js:335-398` (`computeUniqueBaseStats`) & `horde_act2_content.js:301-303` (`kronos_eternity_note`) | Fabryka Unikatów ignoruje `u.baseStats` (zeruje staty Many na pierścieniach/kosturach); `goldBonus`/`essenceBonus` Kronosa nie są nigdzie odczytywane! | Czytać `u.baseStats` w `computeUniqueBaseStats`; podpiąć `goldBonus: 0.20, essenceBonus: 0.15` w `getMapRewardModifiers`. |
| **B9** | `horde_game.js:10253-10314` (Reakcje Żywiołów) | 4 z 5 Reakcji (`frost_shatter`, `acid_detonation`, `open_vein`, `blood_storm`) skalują się wyłącznie z `attackDmg` (5× słabsze na Kosturze!). | Przeliczać z `Math.max(st.attackDmg, st.spellPower)`. |
| **B10** | Rozjazdy tooltip ↔ kod | `eff_mana_overload` (`2×` niżej w kodzie), `mana_singularity` (`2×` niżej + ukryty cap `2.2×`), `eff_elemental_catalyst` (`10–30%` vs `6–14.8%`), `ks_single_spell_monolith` (`+70%/-25%` vs `+55%/-18%`), `ks_daggers_sanguine_tether` (`10` vs `6` ostrzy), `ks_iron_fortress` (`76%` vs `78%`), `marzanna_straw_crown` / `boruta_alchemist_cauldron` (obiecane przyzwania vs zwykły wybuch). | Zsynchronizować 1:1 liczby w kodzie, `SpellMath` i opisach PL. |

---

## PARTIA 1 — Przebudowa Walki, Anty-Stacking, Tempo Mobów, Anty-One-Shot, `[SPACJA]` & Range vs Melee

*(Projekt Senior ARPG Combat & AI Designera — 3 nowe, czyste moduły `< ~500` linii w `scripts/modules/`!)*

### 1A. `scripts/modules/horde_formation.js` (~360 linii) — Zero Zupy Mobów
- **Jeden kanoniczny promień (`getCanonicalRadius`)** zamiast 3 rozjechanych wzorów (`hero = 22px`, `swarmer 22–30`, `melee/ranged 26–36`, `bruiser 34–48`, `boss 54–72`).
- **Spatial Hash Grid `O(N)`** (`96px`, 0 alokacji GC) + **4-iteracyjny solver PBD** ważony masą (`boss = 12×`, `bruiser = 2.8×`, `attacking = 2×`) z **`resolveObstacleCollision` wewnątrz iteracji**!
- **Velocity Separation + Tangent Slide:** mob widzący przed sobą sąsiada ślizga się bokiem po łuku zamiast pchać się w plecy → naturalne otaczanie.
- **Twardy Hero↔Enemy Body-Blocking:** koniec przechodzenia jak duch przez ścianę mobów (`75/25%`, na bruiser/boss `95/5%`); obejście tylko przez Dash/Shadow Step lub radialny odrzut 2D z Perfect Parry (z `resolveObstacleCollision`!).
- **Dynamiczne Sloty Formacji po długości łuku:** Frontline (`R=96–118`, max 5–6 przed wektorem ucieczki) + Flanka (`R=135–165`, `±85..180°` z predykcją `+0.38s`) + Aktywna Rezerwa krążąca po łuku (limit **maks. `3` jednoczesnych zamachów melee w `0.25s`**) + Półkole Ranged/Specialist (`Δθ >= 0.42 rad` + `raycastObstacles`!).
- **Golden-Angle Rift Scatter** w `updateSpawnRifts` (koniec zrzucania 8 mobów w pudełko `68×44px`!).

### 1B. `scripts/modules/horde_combat_pacing.js` (~260 linii) — Tempo, Koniec One-Shotów & Range vs Melee
- **Szybsze, groźniejsze moby:** podniesienie bazowych prędkości (`bruiser 165→215`, `melee 205→260` + Lunge Step, `swarmer/assassin/pressure 250→315` + `+18%` Pack Flank, `ranged 155→195` i koniec `0.68×` ślimaka, `boss 185→235`; usunięcie natychmiastowego `580 px/s` pounce'a Bombera → `0.85s` czytelny lont; usunięcie bugu `speed >= 120` wykluczającego `crypt_guard`). Bazowe `moveSpeed` gracza `335 → 305 px/s` z soft-capem powyżej `420` (twardy `490`).
- **Naprawa zamrożonego `armorDR` (~25% od T1 do T20!):** upgrade zbroi `+6% → +12%/lvl`, nowy wzór `armor / (armor + 95 + 2.8*mapMLvl)` → uczciwa progresja **`22%` (T1) → `34%` (T5) → `46%` (T10) → `60%` (T20)**.
- **4-Warstwowy Anty-One-Shot:**
  1. `postHitBuffer = 0.16s` (kolejne trafienia innych mobów w tym oknie biją `40%`) + `volleyId` dedup `0.28s` na WSZYSTKIE wielopociskowe ataki i hazardy!
  2. **Damage Stagger Pool:** gdy cios `> 22% MaxHP`, **`35%` nadwyżki spływa równym DoT-em przez `1.8s`** (flaszka `[H]`/`[Q]` czyści `30%` puli!) → 2–4s emocjonującej walki o przeżycie zamiast zgonu w `16ms`.
  3. **One-Shot Gate („Ostatni Dech”):** gdy `HP >= 60%`, nie-`unforgiving` cios zostawia **`15% HP` + `0.45s` `invulnTimer`** (CD `18s`).
  4. **Anty-Screen-Delete po stronie gracza:** **Global Vulnerability Cap `2.50×`** (miękki sufit na `shock × curse × exposed × pinball`), **`singleHitCap`** na Bossach (`12% MaxHP`) i Czempionach (`28% MaxHP`), oraz `0.15s` ICD na łańcuchy wybuchów zwłok.
- **Zamknięcie przepaści Range vs Melee:**
  - **Stutter-Step (`-16%` ruchu na `0.22s`)** podczas strzału `bow`/`staff` + łuk move `+10% → +4%` + falloff łuku `>430px` (`100%→72%`) + zasięg Kostura `560→490px`.
  - **Wyrównanie bazowego DPS broni:** `sword atkMul 1.12→1.24` (`reach 205` + `+6%` ruchu po trafieniu), `warhammer atkMul 1.48→1.66, aps 0.68→0.74` (`reach 215`), `daggers atkMul 0.98→1.10`.
  - **Melee Fortify („Hart Walki”):** do `4` stacków (`+4.5%` DR / stack = **`18%` DR** za aktywną walkę `<230px`) + krótki **Auto Gap-Close Lunge (`55–75px`, CD `1.6s`)**.
  - **Sprawiedliwe `thorns`:** `4%` na Melee I Range (cap `3% MaxHP/s`, nie zabija).
  - **Kontry Anty-Range:** Tarczownicy (`frontProjectileShield: 0.55` od przodu `±65°`), Anty-Kite Sprint (`+22%` gdy gracz bije z `>350px`), bariera spowalniająca pociski u `commander`.

### 1C. `scripts/modules/horde_guard.js` (~240 linii) — Koniec Ignorowania Mobów pod `[SPACJA]`
- **Jawny `attackKind` we wszystkich wywołaniach `damageHero`:** `strike` / `projectile` (parowalne i blokowalne kierunkowo), `ground_aoe` (nieparowalne, max `25%` DR), `beam` & `unblockable` (**`0%` DR — tylko ruch `WASD`!**).
- **Stożek kierunkowy `±80°`:** cios w plecy = **`0%` ochrony + `+15%` DMG + `+35` Przełamania Postawy**.
- **Precyzyjna Parada (`0.18s`, `-80% DMG`, radialny odrzut 2D, twardy floor CD `3.2s`)** vs **Zwykły Blok (`-40%` / `-20%`, 0 Bariery, 0 buffa, nie zatrzymuje Rollersów ani łańcucha)** vs **Whiff (pusta Spacja = `-25%` ruchu na `0.45s` + ZERO darmowych proców!)**.
- **Pasek Postawy (`guardStagger 0..100`):** przy `100` → **PRZEŁAMANIE GARDY** (`0.55s` stagger `-65%` ruchu + `Exposed +30% DMG` na `1.8s`).
- **Usunięcie cheese'ów:** klatki `hits: 99 → 1` (Młot `2`), przeniesienie `guard_fire_wave` / `shadow_gargoyle_fangs` / `daggers` haste na realne trafienie w oknie bloku/parady.

---

## PARTIA 2 — Balans Skalowania Kampanii `v1.0` (Mapy 1→8) i Powtarzalnego Endgame'u

1. **Naprawa Krzywej XP & SP (Koniec gry w Akt II na Poz. 11 bez żadnego Keystona!):**
   - `getXpToNextLevel`: obniżyć krzywą dla Poz. `1–30` (`2400 + lvl*540 + lvl^1.85*26`) + dodać jednorazowe **`+1 SP` za pierwsze pokonanie Bossa Mapy 1–8** → **Mapa 5 (koniec Aktu I) = Poz. 15–16 (`15–17 SP`, 1. Styl Broni gotowy!)**, **Mapa 8 (Kronos, finał v1.0) = Poz. 25–28 (`26–30 SP`, 4 łańcuchy + Styl + Keystone Uniwersalny!)**.
   - `SPELL_UNLOCK_LEVELS`: `[1, 5, 10, 25]` → **`[1, 4, 9, 18]`**.
2. **Naprawa `reqLevel` na Dropach (`horde_items.js:94,420`):**
   - Zmienić `floor(baseMLvl * 0.86)` na **`floor(baseMLvl * 0.62)`** (na Mapie 5 `reqLevel 12`, na Kronosie `reqLevel 21` — gracz zawsze może założyć świeży łup!).
3. **Ekonomia Klejnotów na Kampanię 1→8:**
   - `GEM_MILESTONE_TIERS` (`horde_game.js:12362`): dodać Mapy Aktu II `[1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20]` + podbić `getGemDropMLvlMul` dla `mLvl <= 35` (`0.65..0.95`) + obniżyć cenę gemów u Zdzisława (`3.25×/2.50×` → **`1.65×/1.15×`**) → gracz dochodzi do Kronosa z pełnymi 4 łańcuchami (`14–16` gemów).
4. **Dwufazowe Co-Skalowanie HP/DMG (Kampania `mLvl 1–35` vs Endgame `mLvl 40+`):**
   - Zamienić rozjeżdżające się `1.038^d` (426× na mLvl 105) na **`(1 + d1*0.065 + d2*0.040) * 1.022^d1 * 1.0155^d2`** (`48.5×` na mLvl 105) oraz wyrównać krzywe `dmgScale` i `item scale` (`1.009^d1 * 1.007^d2`) + `HP/lvl: 14 → 20`.
   - **Przenieść soft-cap w `horde_spell_math.js:446` PO `treeMods.dmgMul`**, uczynić `elemDmgPct` addytywnym ze `spellPct`, ustawić ICD `0.35s` na cel dla `storm_cyclone`/`meteor_rain` (zamiast `26.7 hits/s`) oraz znerfić `ks_glass_god_pact` (`dmgTakenMul 3.0 → 1.65`, wyłączyć mnożenie hazardów `% maxHp`, cap `critMult <= 2.35×`).

---

## PARTIA 3 — Balans Drzewka 2.0+, Arcymaga & 20 Stylów Broni (Z 4 Łańcuchami!)

1. **Arcymag i Ekonomia Many (`horde_mana.js`, `horde_skill_tree_data.js`, `horde_spell_math.js`):**
   - **Naprawa `ks_archmage_overload` + `eff_mana_overload` (koniec `-60%` pułapki OOM):** przenieść `manaOverloadFlat` **PRZED** `spell.scale * r.mult` (lub zamienić na `+0.35% More / pkt spalonej Many`, cap `+75%`) przy koszcie `8%` Many (`-15%` regen zamiast `-25%`); dla `eff_mana_overload` obniżyć `manaMul 1.40 → 1.28`.
   - **Naprawa „Nieskończonej Many” bazowego Kostura i przepaści `7–9×` Staff vs Reszta:** obniżyć bazowy regen Many (`4.2 + 4.8%` → `3.0 + 3.2%`), zmniejszyć pasyw Kostura `spellClassMul 1.30 → 1.14`, przenieść `am_not_reservoir` (`10%→6% maxMana`) **PO** `spellPct`, zdjąć cap `manaFlat 28–35` na itemach (do `45–75`), oraz podnieść skalowanie obrażeń broni fizycznych (`~2.5×` w endgame) względem 4 łańcuchów.
   - **Rozwiązanie paradoksu `ks_single_spell_monolith` vs `mana_singularity`:** przyciąć `mana_singularity` cap z `2.2×` do `1.85×` (i ograniczyć tick-rate `del_vortex`), a `ks_single_spell_monolith` wzmocnić do **`+105% MORE` (`2.05×`), `-25% CD` (floor `0.32s`), `+30% AoE`, `+1 proj/chain`** — wtedy działa świetnie na wszystkich 14 zaklęciach bez tworzenia 1-przyciskowego potwora na `mana_singularity`.
2. **Normalizacja Triggerów i Top/Bottom Stylów Broni:**
   - **Wspólny ICD `0.25s` na `trig_crit_reset` dla broni dystansowych** (`horde_game.js:10194`) + zwracać `{ anyCrit }` z `HordeWeaponStylesV2` (naprawia `0` crit-triggerów dla `sword_flicker`, `daggers_sanguine_tether`, `hammer_orbital_throw`) + zablokować puste `trig_atk_cdr` przy braku ataku.
   - **Nerfy OP:** `ks_sword_cyclone` (`cycloneApsMul 2.2 → 1.65`, próg Rozbłysku `10 → 16`), `ks_staff_archmage_choir` (`echo 60% → 45%` + realny koszt `+15%` kosztu Many), `ks_staff_black_hole` (nie kasować pocisków gracza — ładować się przy przelocie, wybuch `3.4/4.8 → 2.6/3.6`).
   - **Buffy Martwych Stylów:** `ks_hammer_anvil` (`noCrit` **tylko na broni**, nigdy na 4 zaklęciach! + stos na każdym ciosie + `300% ATK`), `ks_sword_riposte` (kara APS `-22% → -10%`, mini-kontra co 3. cios, `-35%` CD na Paradzie), `ks_bow_ballista` (`-35% → -20%` APS, `280%` + `35%` penetracji), `ks_daggers_toxic_plague` (trucizna na każdym pchnięciu z `1.0×` bazy).
3. **Rebalans 11 Keystonów Uniwersalnych:**
   - `ks_mind_over_matter`: koszt `maxHpPct -20 → -10`, absorpcja `35% → 40%` (koniec ujemnego EHP!).
   - `ks_blood_covenant`: `dmgMul 1.35 → 1.24` + `maxBarrierPct: -0.15` (żeby Bariera nie niwelowała kosztu HP za darmo).
   - `ks_iron_fortress`: dodać realny trade-off dla casterów/łuku (`-8%` CDR lub `-10%` APS), `evasionArmor ×320 → ×1200`.
   - `ks_unyielding_blow`: `+25% MORE` + penetracja pancerza liczona po Sunderze.
   - `ks_titan_slayer`: multiplikatywne `+28%` vs Bossów + addytywne `+5%` do progu Dobicia (`eff_executioner`).
   - `ks_cataclysm_master`: pełna integracja w `horde_spell_math.js`.
   - Redukcja przesycenia `cdrPct` w `mastery` (`40% → 29%`).

---

## PARTIA 4 — Fabuła, Nowe Grafiki RGBA & Nowe Dźwięki `.wav` (Zasada `ASSET-FIRST & AUDIO-FIRST`)

1. **Fabuła i Dialogi (`docs/STORY_DIALOGUES_EDITABLE.md` — GOTOWY SZKIC 40 SCEN!):**
   - Po akceptacji/edycji tekstu przez autora: wpięcie `40` płynnych scen (Akt I Mapy 1–5 + Akt II Mapy 6–8 + 6 rotujących scen Endgame) do `scripts/modules/horde_story.js`.
   - **Wymagane nowe portrety PNG (`256×256` RGBA, `img/portraits/`):** `portrait_magma_colossus.png`, `portrait_shadow_gargoyle.png`, `portrait_forge_lord.png`, `portrait_ufo_lichwaly.png` *(+ opcjonalnie `portrait_narrator.png`)*.
2. **Brakujące Grafiki RGBA & Eliminacja Resztek Geometrii (Priorytet `v0.9.9`):**
   - **Szybkie podpięcia istniejących zasobów (0 generowania):** podpiąć `boss_trophies_act2_sheet.png` w Kontraktach (`horde_app.js:5361`), `telegraph_charge_lane_sheet.png` w `chargeTelegraph` (`horde_renderer.js:2112`) i `horde_predator_ai.js`, `telegraph_sniper_laser_sheet.png` w `aimTimer` (`horde_renderer.js:2171`), `skill_crystal_frame.png` / `support_orb_frame.png` w `drawLoot` (`horde_renderer.js:4234`), dodać render `bs.tempPrisms` Marzanny w `horde_act2_biomes.js`!
   - **Nowe grafiki PNG RGBA do wygenerowania:**
     - `6` starych zaklęć `64×64 → 256×256` (`fireball`, `spark`, `splash`, `blood_magic`, `heal`, dedykowane `arcane_nova`), `healpot.png`, `manapot.png`, nowa ikona `#btn-guard` (zamiast duplikatu `shield_3.png`), `5` ikon UI `256×256` (`attack_sword`, `attack_magic`, `heart`, `coins`, `spark_chaos`).
     - Walka VFX: `tether_line_sheet.png`, `enemy_rarity_auras_sheet.png`, `predator_slash_sheet.png`, `frost_spear_sheet.png`, `ufo_tractor_beam_sheet.png`, `hero_status_badges_sheet.png` (zastąpi emoji na Canvasie!), `frost_black_mirror.png`, `frost_brazier_warmth_sheet.png`, `loot_pillar_sheet.png`, plus nowe ikony stanów `v0.9.9` (`GUARD BREAK`, `Fortify`, `Front Shield`).
3. **Brakujące Dźwięki `.wav` (Priorytet `v0.9.9` — `29` pozycji w raporcie Audio):**
   - **Krytyczne (`13`):** `sfx_parry_clang.wav`, `sfx_shield_break.wav`, `sfx_boss_roar_phase.wav`, `sfx_boss_death_collapse.wav`, `sfx_boss_telegraph_heavy.wav`, `sfx_enemy_telegraph_charge.wav`, `sfx_bomber_fuse_tick.wav`, `sfx_brazier_ignite.wav`, `sfx_hourglass_flip.wav`, `sfx_time_gear_snap.wav`, `sfx_mire_tide_surge.wav`, `sfx_frost_gale_howl.wav`, `sfx_mirror_refract.wav`.
   - **Wysokie & UX (`16`):** `sfx_meteor_impact.wav`, `sfx_spell_nova_blast.wav`, `sfx_focused_beam_fire.wav`, `sfx_wave_cascade_pulse.wav`, `sfx_cyclone_whoosh.wav`, `sfx_dagger_fan_throw.wav`, `sfx_mine_detonate.wav`, `sfx_mana_crystal_chime.wav`, `sfx_flask_mana.wav`, `sfx_flask_speed.wav`, `sfx_wave_horn.wav`, `sfx_necro_raise.wav`, `sfx_gem_fuse.wav`, `sfx_forge_temper_hammer.wav`, `sfx_ui_modal_open.wav`, `sfx_ui_error.wav`, `sfx_story_type_tick.wav` + `sfx_story_advance.wav`.
4. **Czarna Dziura pod mobami:** wydzielić `HordeWeaponStylesV2.drawGround(...)` w `HordeRenderer.render(...)` przed Y-sortowaniem aktorów, żeby czarne jądro nigdy nie zasłaniało wciąganych mobów.

---

## PROPONOWANY PODZIAŁ REALIZACJI `v0.9.9` NA FAZY (`Faza 0 → Faza 5`)

| Faza | Zakres prac | Brama akceptacji |
|---|---|---|
| **Faza 0 — Rekonesans & Wywiad z Autorem** | Szybki, celowany audyt kodu dla wszystkich punktów z *Playthrough Mieczem* (bańka Parady/Bariery, drop rate Unikatów, XP ze zleceń vs map, mosty Kronosa, pathing Mapy 5, gemy `Krok Burzy`/`Puls Kroku`/`Tarcza Odnowy`, skale eventów, pociski Map 1–4) + **interaktywna sesja pytań z autorem** (ustalenie liczb, priorytetów i listy assetów do wygenerowania). | Zatwierdzona specyfikacja `v0.9.9` + gotowa lista assetów `ASSET-FIRST & AUDIO-FIRST` dla autora. |
| **Faza 1 — Hotfixy Krytyczne, Czytelność Walki & UI Clarity** | Wszystkie 10 bugów z **Partii 0 (`B1–B10`)** + naprawa kopuły Parady/Bloku vs Bariery + **System Hierarchii & Priorytetu VFX** (koniec „białej plamy” zakrywającej Bossów!) + **Trackery Stacków nad postacią / w HUD** + **Ściana 8 Trofeów** + podgląd dropów Bossów w Urządzeniu do Map `[M]` + powiększenie **Rytuału Krwi & Breach 3–4×** + poprawa pathingu Mapy 5 i geometrii/mostów Kronosa. | `npm test` 100% PASS + live weryfikacja w przeglądarce (czytelność Marzanny, Kronos, Kryjówka, Tablica 8 Trofeów). |
| **Faza 2 — Walka 2.0: Zero Zupy Mobów, Tempo, Anty-One-Shot, `[SPACJA]` & Range vs Melee** | 3 nowe moduły: `horde_formation.js`, `horde_combat_pacing.js`, `horde_guard.js` + osłabienie startowej Mapy 1 (`~-25%` HP lub buff wczesnego Melee) + kontry Anty-Range dla Bossów Aktu I (Mapy 1–5). | Symulacja + playtest: zero stackowania mobów, brak darmowego ignorowania pod `[SPACJA]`, zero losowych one-shotów, Mapa 1 trwa ~2 min zamiast 5 min. |
| **Faza 3 — Kampania 20-Mapowa (Skalowanie), Klejnoty, Drzewko 2.0+, Arcymag & Drop Unikatów** | Krzywa XP/SP zestrojona pod **Poz. 22–23 na Mapie 8** i **Poz. 40 po 20 mapach + 3 bossach (max Poz. 50)** + naprawa `reqLevel` + poziom trudności po Mapie 4 + nerf `Kroku Burzy` / `Pulsu Kroku` + audyt game-breaking combos (`Tarcza Odnowy`) + obniżenie drop rate Unikatów do poziomu Legend + pełny rebalans Arcymaga, 11 Keystonów i 20 Stylów Broni (z zachowaniem frajdy **Cyklonu 10/10**!). | `balance_sim.cjs` + `npm test` 100% PASS, brak trywializacji gry po Mapie 4, uczciwa rzadkość Unikatów. |
| **Faza 4 — Rework Bossów 1–2 & Rework Stylów Miecza (`Flicker`, `Riposta`, `Horyzont`) + Lasery** | Nowe, unikalne mechaniki dla **Króla Szkieletów** i **Magmowego Kolosa** + przebudowa **`Flicker Strike`** (styl Fiory/PoE + nowe sprite'y), **`Sądu Riposty`** (ogromne uderzenie AoE), **`Klingi Horyzontu`** (`3×` fala) oraz ulepszenie kształtu laserów. | Playtest każdego bossa i stylu w `?dev=1` + pełna satysfakcja gamefeel. |
| **Faza 5 — Asset-First & Audio-First + 40 Scen Fabuły (`STORY_DIALOGUES_EDITABLE.md`)** | Wpięcie wygenerowanych grafik RGBA (nowe pociski Map 1–4, mosty Kronosa, Flicker/Riposta/Lasery, 4 portrety Bossów Aktu I, upgrade 6 ikon zaklęć i VFX z Partii 4), wpięcie `29` nowych `.wav` oraz wpięcie zredagowanych przez autora `40` dialogów kampanii + końcowy audyt QA w przeglądarce. | `0` braków RGBA/WAV, `0` błędów konsoli, `npm test` 100% PASS, gotowe pod `v0.9.9` / `v1.0`! |
