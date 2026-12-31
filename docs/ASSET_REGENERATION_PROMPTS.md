# ASSET_REGENERATION_PROMPTS.md — Pełne Prompty 1:1 Do Skopiowania (`v0.9.8+`)

> **✅ STATUS POSTĘPU (2026-12-30): `103 / 103 (100%)` UKOŃCZONE I WPIĘTE DO GRY (`77/77` grafik 32-bit RGBA + `26/26` autorskich dźwięków `.wav`)!**
> - **Sekcja 1 (Krytyczne VFX):** ✅ **8/8 DONE** (`dagger_shadow_clone`, `staff_singularity_loop` + `collapse`, `bow_arrow_rain` `8×1`, `levelup_pillar` `8×1`, `hero_guard_parry_dome` `6×2`, `enemy_plasma_laser` `6×1`, `telegraph_sniper_laser` `6×1`).
> - **Sekcja 2 (Drzewko, Zaklęcia, Klejnoty Wsparcia, Unikaty Aktu I, UI, UFO Lichwały):** ✅ **26/26 DONE** (`skill_tree_icons_sheet` `8×4`, 8 unikalnych ikon Zaklęć, arkusz `8×5` + 39 unikalnych ikon Wsparcia, 11 Unikatów Aktu I w `img/items/act1/`, `speedpot.png`, 4 herby map `map_mods_extra_emblems_sheet.png`, `boss_ufo_lichwaly_idle_sheet.png` `4×1` + `attack_sheet.png` `3×1`).
> - **Sekcja 3 (Pozostałe arkusze RGBA):** ✅ **43/43 DONE (`0` plików `MODE: RGB` w całym `img/vfx/v3/`!)** — w tym ostatnie 3 pliki z `Missing items/` (`chancery_time_zone_sheet.png`, `dagger_fan_blade_sheet.png`, `telegraph_cone_donut_sheet.png`).
> - **Sekcja 4 (Dźwięki SFX `.wav`):** ✅ **26/26 DONE** (przycięte, znormalizowane `44.1 kHz 16-bit PCM` z płynnymi pętlami w `img/audio/custom/sfx_*.wav`, wpięte do `scripts/audio_engine.js` i logiki walki).

> **Jak używać tego pliku:**
> Każdy blok `text` poniżej jest w **100% kompletny i gotowy do wklejenia 1:1** — klikasz **Kopiuj** i wklejasz w generator bez dopisywania żadnych prefiksów ani negative promptów!
>
> **Oznaczenia modelu:**
> - **`🔥 MOCNY MODEL`** — postacie, siatki wielorzędowe (`6×2`, `6×3`, `6×4`, `8×5`), ikony Unikatów/Zaklęć i flagowe efekty (wymagana precyzja siatki i anatomii).
> - **`⚡ SŁABSZY MODEL OK`** — prostsze pojedyncze paski VFX (`6×1`) i smugi pocisków.
>
> **⚠️ Ważne o starych plikach:** Stare pliki oznaczone jako `⚠️ DO PODMIANY` **NIE zostały usunięte z repo**, żeby gra nie rzucała błędów `404`. Po wygenerowaniu nowych plików RGBA nadpisujesz je pod dokładnie tą samą ścieżką (lub usuwasz stare kopie z `img/New graphics/`).

---

## 🚨 Dlaczego stare pliki były zepsute (i jak nowe prompty to blokują)

1. **Wypalone czarne tło (`MODE: RGB`, `0%` alfy) w 50 plikach VFX:** poprzednie prompty prosiły o `pure solid #000000 black background`, więc generator robił nieprzezroczyste czarne prostokąty (np. **Legion Cieni**, **Czarna Dziura**, **Parada**). **W każdym nowym prompcie twardo wymuszamy prawdziwe przezroczyste tło `RGBA alpha=0` + jawny zakaz czarnego tła i udawanej szachownicy.**
   - *PRO-TIP:* Jeśli Twój generator **nie potrafi** zapisać prawdziwego przezroczystego PNG (zawsze daje tło), zamień w prompcie frazę `on a fully transparent PNG background (true RGBA alpha=0)` na `on a pure flat solid bright magenta #FF00FF chroma-key background with zero cast shadows` (dla efektów fioletowych/różowych użyj `#00FF00` neon green) — potem jednym czystym skryptem wytniemy tło do 32-bit RGBA bez hackowania silnika!
2. **Przebijanie sąsiednich klatek (bleed) i ucięte krawędzie (np. Czarna Dziura):** efekt dotykał brzegów komórki `256×256`, przez co w grze było widać twardą prostą krawędź przycięcia. **Każdy prompt wymusza bezpieczny pusty margines `12–16%` (min. 20 px) ze wszystkich 4 stron każdej komórki.**
3. **Skaczący środek / skacząca wysokość (np. Deszcz Strzał, Czarna Dziura):** obiekt przesuwał się między klatkami. **Każdy prompt blokuje stały punkt obrotu `(50%, 50%)` albo stałą linię ziemi (`y = 75%` / `y = 88%`) we wszystkich klatkach.**
4. **Klatkowanie (zbyt duże przeskoki między klatkami):** dla kluczowych animacji (*Deszcz Strzał*, *Czarna Dziura*, *Level Up*) używamy **8 płynnych klatek (`8×1`)** z opisaną ciągłością ruchu klatka po klatce.

---

# SEKCJA 1 — PRIORYTET KRYTYCZNY (8 plików do natychmiastowej podmiany / dodania)

---

### 1.1 [🔥 MOCNY MODEL] ✅ ZROBIONE I ZWERYFIKOWANE — Legion Cieni (`dagger_shadow_clone_sheet.png`)
- **Kategoria:** Sprite / VFX (`ks_daggers_shadow_clone`)
- **Status:** ✅ PODMIENIONE (`1536×256`, czysty 32-bit RGBA z `img/New graphics/Samples/Gemini_Generated_Image_5bc76f1587646d03.png`, `0` bleedu na szwach, `73.3%` czystej alfy + `12.7%` półprzezroczystego dymu!)
- **Docelowy plik:** `img/vfx/v3/dagger_shadow_clone_sheet.png` (`1536×256 px`, `6×1`, 32-bit RGBA)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down ARPG character VFX sprite sheet (Path of Exile / Diablo II hand-painted gothic style): a hooded spectral Shadow Assassin Clone facing RIGHT, wielding dual glowing amethyst-violet curved daggers, wearing a dark smoky cloak with crisp violet-magenta rim lighting and two bright glowing violet eyes under the hood.
Strict animation sequence across the 6 equal 256x256 cells (identical character height and feet aligned at exact baseline y=88% in cells 1-5):
- Frame 1: dynamic lunging run forward holding twin glowing violet daggers.
- Frame 2: low crouched assassin dash forward with trailing translucent purple shadow wisps.
- Frame 3: wide forward right-dagger crescent slash arc in bright magenta-violet energy.
- Frame 4: explosive dual-dagger X-cross slash burst with violet sparks around the assassin.
- Frame 5: shadow clone body breaking apart into rising semi-transparent dark-violet smoke ribbons.
- Frame 6: swirling translucent amethyst smoke puff and tiny fading violet embers dissolving cleanly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background, NEVER draw a dark box/rectangle behind the figure, NEVER draw a fake gray-white checkerboard pattern.
- Smoke and magical glow MUST fade smoothly via real semi-transparent alpha to 0% before touching cell edges.
- Keep at least 20px of completely empty transparent margin on all 4 sides of every 256x256 cell so nothing clips or bleeds into neighboring frames.
- NO grid lines, NO borders, NO frames, NO ground drop shadow box, NO text, NO numbers, NO watermarks.
```

---

### 1.2 [🔥 MOCNY MODEL] ✅ ZROBIONE I ZWERYFIKOWANE — Osobliwość Pustki: Czarna Dziura (`staff_singularity_loop_sheet.png`)
- **Kategoria:** Sprite / VFX (`ks_staff_black_hole`)
- **Status:** ✅ PODMIENIONE (`2048×256`, czysty 32-bit RGBA z `img/New graphics/Samples/Gemini_Generated_Image_acbfcb86c6283f47.png`, środek zablokowany w `±1px`, `0` bleedu na szwach, renderowane czysto z `additive: false` — prawdziwe czarne jądro osobliwości!)
- **Docelowy plik:** `img/vfx/v3/staff_singularity_loop_sheet.png` (`2048×256 px`, `8×1`, 32-bit RGBA)
```text
Dimensions: 2048x256 px (exact 8x1 horizontal sprite sheet, 8 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down ARPG magic VFX sprite sheet (Path of Exile / Diablo II hand-painted style): a seamlessly looping Arcane Black Hole Singularity vortex.
Visual design: a crisp pitch-black circular event horizon core in the exact center (radius ~26px), ringed by a blazing white-violet photon ring and swirling spiral accretion arms of royal purple, indigo, and electric cyan energy with tiny orbiting star-dust motes.
Strict seamless 8-frame rotation across the 8 equal 256x256 cells:
- Exact center of the black hole MUST stay locked at pixel (128, 128) in every single cell (zero drifting or wobbling!).
- Across Frames 1 to 8, the spiral vortex arms rotate smoothly clockwise by exactly 45 degrees per frame (0°, 45°, 90°, 135°, 180°, 225°, 270°, 315°) so Frame 8 loops seamlessly back to Frame 1.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background outside the swirling vortex MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black square background, NEVER draw a fake checkerboard pattern. Only the tiny round event horizon hole in the center is pitch black.
- Maximum outer radius of all glowing tendrils and dust MUST stay under 104px from cell center, leaving at least 24px of 100% empty transparent padding on all 4 edges of every 256x256 cell so NO edge ever clips into a straight line or bleeds into adjacent frames.
- NO grid lines, NO borders, NO frames, NO text, NO numbers, NO second offset swirl.
```

---

### 1.3 [🔥 MOCNY MODEL] Osobliwość Pustki — Czarna Dziura: Kolaps (`staff_singularity_collapse_sheet.png`)
- **Kategoria:** Sprite / VFX (`ks_staff_black_hole`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/staff_singularity_collapse_sheet.png` *(było `MODE: RGB`, `0%` alfy)*
- **Docelowy plik:** `img/vfx/v3/staff_singularity_collapse_sheet.png` (`2048×256 px`, `8×1`, 32-bit RGBA)
```text
Dimensions: 2048x256 px (exact 8x1 horizontal sprite sheet, 8 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down ARPG one-shot explosion VFX sprite sheet (Path of Exile / Diablo II hand-painted style): Arcane Black Hole gravitational collapse and cosmic shockwave detonation, centered at exact (128, 128) in every cell.
Strict 8-frame one-shot sequence:
- Frame 1: destabilized violet-cyan singularity compressing sharply inward with stretched light streaks.
- Frame 2: maximum inward implosion — blinding white-purple pinpoint star surrounded by tense collapsing gravity rings.
- Frame 3: violent outward cosmic burst — bright white-violet core erupting with radial indigo-cyan plasma spikes.
- Frame 4: peak shockwave — crisp expanding concentric purple and cyan gravitational energy ring with flying star shards.
- Frame 5: shockwave expanding wider, breaking into glowing arcane arcs and floating glowing dust.
- Frame 6: fractured translucent violet ring fragments and cyan sparkles dispersing outward.
- Frame 7: faint semi-transparent purple nebula wisps and scattered starlight specks fading.
- Frame 8: final delicate translucent violet dust dissolving cleanly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER use solid black #000000 backdrop or fake checkerboard.
- Keep at least 20px of completely empty transparent margin on all 4 sides of every 256x256 cell so the blast never gets cropped flat at cell borders or bleeds into neighboring cells.
- NO grid lines, NO borders, NO frames, NO text, NO numbers.
```

---

### 1.4 [🔥 MOCNY MODEL] Deszcz Strzał — Salwa Łuku (`bow_arrow_rain_sheet.png`)
- **Kategoria:** Sprite / VFX (`ks_bow_arrow_rain`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/bow_arrow_rain_sheet.png` *(było `MODE: RGB`, `0%` alfy + tylko 6 skokowych klatek powodujących klatkowanie)*
- **Docelowy plik:** `img/vfx/v3/bow_arrow_rain_sheet.png` (`2048×256 px`, `8×1`, 32-bit RGBA — *po podmianie zmienimy `cols: 6 → 8` w `horde_renderer.js` i `content_catalog.js`*)
```text
Dimensions: 2048x256 px (exact 8x1 horizontal sprite sheet, 8 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D isometric ARPG artillery arrow volley VFX sprite sheet (Path of Exile / Diablo II hand-painted style): Enchanted Golden-Emerald Arrow Rain impacting a circular ground zone.
CRITICAL CONTINUITY RULE: The 2.5D elliptical ground impact zone MUST stay at the EXACT SAME horizontal center (x=50%) and EXACT SAME vertical position (y=74%) and EXACT SAME size across ALL 8 frames (ZERO vertical jumping!).
Strict smooth 8-frame sequence:
- Frame 1: faint glowing golden-lime target rune ellipse on the ground (y=74%) with the first 4 glowing arrows entering diagonally from top-left at high altitude.
- Frame 2: dense diagonal wave of 10 glowing golden-lime arrows descending smoothly halfway down toward the ground ellipse with soft wind streaks.
- Frame 3: first arrows slamming into the ground ellipse with bright golden impact spark rings while a second dense wave descends right behind them.
- Frame 4: peak volley impact — overlapping bright gold-and-emerald arrow strikes, crackling impact rings and glowing earth fractures across the full ellipse.
- Frame 5: final falling arrows embedding cleanly into the ground ellipse as bright impact sparks radiate outward.
- Frame 6: cluster of glowing golden arrows embedded upright/angled in the cracked ellipse with soft translucent dust puffs rising.
- Frame 7: embedded arrows dimming and turning translucent as wispy golden embers and soft alpha-blended dust drift upward.
- Frame 8: faint glowing dust and tiny fading arrow silhouettes dissolving smoothly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Every arrow trail, dust puff and ground glow MUST stay at least 14px inside all 4 borders of each 256x256 cell (zero clipped corners, zero frame-to-frame bleed).
- NO grid lines, NO borders, NO frames, NO text, NO numbers.
```

---

### 1.5 [🔥 MOCNY MODEL] Animacja Level Upu — Złoty Filar Awansu (`levelup_pillar_sheet.png`)
- **Kategoria:** Level Up (`drawLevelUpFx`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/levelup_pillar_sheet.png` *(było `MODE: RGB`, `0%` alfy, `56.7%` czarnego tła)*
- **Docelowy plik:** `img/vfx/v3/levelup_pillar_sheet.png` (`2048×384 px`, `8×1`, 32-bit RGBA)
```text
Dimensions: 2048x384 px (exact 8x1 horizontal sprite sheet, 8 equal 256x384 vertical rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG celestial Level-Up Pillar VFX sprite sheet (Diablo II / Path of Exile iconic golden level-up burst).
CRITICAL CONTINUITY RULE: The ornate gothic golden rune circle on the ground MUST stay locked at the exact same position (centered x=50%, baseline y=90%) across all 8 cells, and the top of the light beam MUST feather smoothly to 0% alpha at least 24px BEFORE the top edge of every cell (never chopped flat at the top!).
Strict smooth 8-frame one-shot sequence:
- Frame 1: ornate gothic golden rune sigil igniting softly on the ground (y=90%) with tiny rising gold sparks.
- Frame 2: bright golden-white light swirling upward from the rune circle into a forming translucent spiral column.
- Frame 3: radiant golden-ivory light pillar erupting skyward with twin spiraling ancient golden rune ribbons and expanding halo ring at the base.
- Frame 4: peak celestial brilliance — blazing white-gold holy pillar with orbiting golden light ribbons, twinkling star motes and radiant base burst.
- Frame 5: graceful sustained golden pillar thinning slightly as spiraling rune ribbons ascend higher.
- Frame 6: soft translucent golden energy strands twisting upward while ground rune dims gently.
- Frame 7: delicate shimmering golden stardust wisps floating upward above a faint rune glow.
- Frame 8: final ethereal golden motes and translucent shimmer fading completely to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER use solid black #000000 backdrop or fake checkerboard.
- Keep at least 18px of empty transparent margin on left, right, top and bottom edges of every 256x384 cell (zero hard flat cut edges, zero bleed between frames).
- NO grid lines, NO borders, NO frames, NO text, NO numbers, NO hero silhouette inside the pillar.
```

---

### 1.6 [🔥 MOCNY MODEL] Parada i Tarcza pod `[SPACJA]` (`hero_guard_parry_dome_sheet.png`)
- **Kategoria:** Parada / Tarcza (`drawHero` — `[SPACJA]` + Bariera)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/hero_guard_parry_dome_sheet.png` *(było `MODE: RGB`, `0%` alfy, słaba czytelność bez hacka `lighter`)*
- **Docelowy plik:** `img/vfx/v3/hero_guard_parry_dome_sheet.png` (`1536×512 px`, `6×2`, 32-bit RGBA)
```text
Dimensions: 1536x512 px (exact 6x2 sprite sheet grid: 6 columns by 2 rows, 12 equal 256x256 square cells, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG high-visibility defensive energy shield dome sprite sheet (Path of Exile / Diablo II hand-painted style), centered identically at (128, 128) in every single 256x256 cell with sphere radius ~100px (leaving 28px empty transparent padding on all 4 sides of every cell).
- TOP ROW (Row 0, Frames 1-6, seamless loop): ACTIVE PARRY DOME — bold, unmistakably readable radiant golden-amber gothic runic shield sphere. Crisp bright white-gold luminous outer rim (high opacity ~90% so it pops clearly on both dark stone and bright fire floors), translucent hexagonal energy lattice interior (semi-transparent ~25-35% alpha so the hero remains clearly visible inside!) adorned with glowing forged gold runes shimmering smoothly across all 6 frames.
- BOTTOM ROW (Row 1, Frames 1-6, seamless loop): GUARD & BARRIER DOME — crisp sapphire-cyan crystalline arcane protective sphere. Bright electric sky-blue glowing outer rim (~85% opacity) with translucent faceted ice-blue glass interior (~25-35% alpha) and gentle pulsing arcane energy lines circulating smoothly across all 6 frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background outside each sphere MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Center interior of every dome MUST be semi-transparent (so the character behind the dome is clearly readable), while the outer rim MUST be bold, sharp and luminous.
- NO grid lines, NO borders, NO frames, NO text, NO numbers, NO bleed between cells.
```

---

### 1.7 [🔥 MOCNY MODEL] NOWY: Laser Plazmowy / Elektryczny Bossów (`enemy_plasma_laser_sheet.png`)
- **Kategoria:** Sprite / VFX (`drawEnemyLasers` — UFO Lichwały *Siatka Laserowa* & Dron Orbitalny)
- **Status:** 🆕 NOWY PLIK *(Władca Kuźni używa już czystego RGBA `solar_beam_sheet.png`; brakowało odpowiednika RGBA dla cyjanowego lasera UFO Lichwały i Dronów)*
- **Docelowy plik:** `img/vfx/v3/enemy_plasma_laser_sheet.png` (`1536×128 px`, `6×1`, 32-bit RGBA)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Sci-Fantasy ARPG continuous plasma laser beam VFX sprite sheet (Path of Exile / Diablo II painterly style): a horizontal electric cyan-and-sapphire plasma laser beam spanning straight left-to-right along the exact vertical center y=64 of every 256x128 cell.
Visual design: blazing ice-white incandescent laser core wrapped in crackling electric-cyan and deep-blue plasma lightning tendrils, swirling energy rings and ionized sparks flowing smoothly left-to-right across all 6 seamless looping frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black #000000 backdrop or fake checkerboard.
- Beam connects cleanly left-to-right across each cell for stretching along laser length, while top and bottom glow MUST feather softly to 0% alpha at least 16px BEFORE top (y=0) and bottom (y=128) edges so the beam never has hard rectangular edges.
- NO sniper chevrons, NO UI crosshairs, NO grid lines, NO borders, NO text.
```

---

### 1.8 [⚡ SŁABSZY MODEL OK] Telegraf Lasera Snajpera (`telegraph_sniper_laser_sheet.png`)
- **Kategoria:** Sprite / VFX (`drawEnemyTelegraphs` — snajperzy i kryształowe lustra)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/telegraph_sniper_laser_sheet.png` *(było `MODE: RGB`, `0%` alfy, `61.1%` czarnego tła)*
- **Docelowy plik:** `img/vfx/v3/telegraph_sniper_laser_sheet.png` (`1536×128 px`, `6×1`, 32-bit RGBA)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy ARPG enemy sniper aim telegraph VFX sprite sheet: a razor-sharp glowing crimson-red and hot-orange targeting beam running horizontally along the exact vertical center y=64 of each 256x128 cell, flanked by delicate glowing gothic directional warning chevrons (>>) pulsing smoothly forward left-to-right across all 6 seamless looping frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER use solid black #000000 backdrop or fake checkerboard.
- Vertical glow MUST fade completely to 0% alpha at least 18px before top and bottom cell edges (no hard clipped edges).
- NO grid lines, NO borders, NO frames, NO text.
```

---

# SEKCJA 2 — DRZEWKO SKILLI, SKILLGEMY, UNIKATY AKTU I & INNE UI/BOSS (25 plików)

---

## 2A. Drzewko Skilli — 4. Rząd Ikon Nowych Stylów Broni (1 plik)

### 2.1 [🔥 MOCNY MODEL] Brakujące Ikony 4. Stylów Drzewka (`skill_tree_icons_row4.png` → do doklejenia pod `skill_tree_icons_sheet.png` jako `8×4`)
- **Kategoria:** Skill Tree (`wind`, `turret`, `tether`, `void`, `vortex` + 3 ikony rezerwowe)
- **Docelowy plik:** `img/ui/v3/skill_tree_icons_row4.png` (`512×64 px`, `8×1`, 32-bit RGBA — po wygenerowaniu doklejamy go jako 4. rząd pod `img/ui/v3/skill_tree_icons_sheet.png` → `512×256 px`, `8×4`)
- **Reference (WAŻNE dla 100% spójności stylu):** `img/ui/v3/skill_tree_icons_sheet.png`
```text
Dimensions: 512x64 px (exact 8x1 horizontal icon strip, 8 equal 64x64 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Using the exact same hand-painted Dark Fantasy Gothic RPG icon art style, warm dark-gold/steel outline weight, shading and crisp silhouette readability as the attached skill_tree_icons_sheet.png reference, draw 8 centered 64x64 passive skill tree icons (each with at least 6px empty transparent margin on all 4 sides, NO outer circular/square frames, NO backgrounds, NO text):
- Cell 1 [0,0] (wind / Flicker Blade): blazing cyan-white spectral sword blade streaking diagonally with sharp wind-blink afterimages.
- Cell 2 [1,0] (turret / Runic Ballista): compact dark-wood and gilded-brass runic siege ballista crossbow turret mounted on a tripod.
- Cell 3 [2,0] (tether / Sanguine Tether): wicked curved silver assassin dagger bound with a glowing taut crimson blood-energy thread.
- Cell 4 [3,0] (void / Black Hole Singularity): swirling deep-violet and indigo cosmic black hole singularity orb with bright cyan-purple accretion ring.
- Cell 5 [4,0] (vortex / Orbital Forge Hammer): glowing molten-orange forged warhammer spinning inside a fiery circular trail.
- Cell 6 [5,0] (time / Chrono Hourglass): ornate antique brass hourglass filled with glowing golden sand and blue chrono sparks.
- Cell 7 [6,0] (forge / Ignis Anvil): heavy forged dark-iron blacksmith anvil glowing with molten orange cracks and golden sparks.
- Cell 8 [7,0] (twin_spark / Dual Mastery): twin crossed radiant electric-gold lightning bolts.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw black boxes, dark backgrounds, circular badges, borders, grid lines or fake checkerboard.
- Every icon MUST be centered inside its exact 64x64 cell and readable down to 28x28 px.
```

---

## 2B. Skillgemy — 8 Brakujących Unikalnych Ikon Zaklęć Aktywnych (`img/icons/spells/`)

> Wszystkie 8 poniższych zaklęć obecnie dzieli stare ikony (np. *Wybuch Many* używa tej samej ikony co *Fala Tajemna*). Każda ma format `256×256 px`, **32-bit RGBA z prawdziwym przezroczystym tłem**, bez zewnętrznej ramki (ponieważ gra nakłada na nie ramkę `skill_crystal_frame.png`).

### 2.2 [🔥 MOCNY MODEL] Wybuch Many (`img/icons/spells/mana_singularity.png`)
- **Zastępuje duplikat:** `img/icons/spells/meditation.png` *(dzielone z `arcane_nova`)*
```text
Dimensions: 256x256 px (1:1 single centered RPG spell icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG spell gem icon (Path of Exile / Diablo II hand-painted painterly style, high contrast, readable at 48x48 px): "Mana Singularity" — a radiant faceted sapphire-blue arcane mana crystal fracturing open at the center of an imploding violet-cyan gravitational energy vortex with bright white-blue concentric shock rings and swirling mana sparks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square frame, border, dark box, solid black background or fake checkerboard.
- Keep at least 20px of clean transparent margin on all 4 sides. NO text, NO numbers, NO UI socket frame.
```

### 2.3 [🔥 MOCNY MODEL] Deszcz Meteorów (`img/icons/spells/meteor_rain.png`)
- **Zastępuje duplikat:** `img/icons/spells/fireball.png` *(dzielone z `fireball`)*
```text
Dimensions: 256x256 px (1:1 single centered RPG spell icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG spell gem icon (Path of Exile / Diablo II hand-painted painterly style, high contrast, readable at 48x48 px): "Meteor Rain" — three jagged molten volcanic rock meteors with glowing orange-white magma cracks plummeting diagonally from upper-left to lower-right, trailing blazing crimson-gold fire plumes and glowing ember sparks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square frame, border, dark box, solid black background or fake checkerboard.
- Keep at least 20px of clean transparent margin on all 4 sides. NO text, NO numbers, NO UI socket frame.
```

### 2.4 [🔥 MOCNY MODEL] Trąba Burzowa (`img/icons/spells/storm_cyclone.png`)
- **Zastępuje duplikat:** `img/icons/spells/spark.png` *(dzielone z `spark`)*
```text
Dimensions: 256x256 px (1:1 single centered RPG spell icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG spell gem icon (Path of Exile / Diablo II hand-painted painterly style, high contrast, readable at 48x48 px): "Storm Cyclone" — a dramatic swirling funnel tornado of dark indigo storm clouds and silver wind ribbons tightly wrapped in blazing electric-cyan and bright yellow-white lightning arcs crackling around the vortex.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square frame, border, dark box, solid black background or fake checkerboard.
- Keep at least 20px of clean transparent margin on all 4 sides. NO text, NO numbers, NO UI socket frame.
```

### 2.5 [🔥 MOCNY MODEL] Totem Mroźnej Straży (`img/icons/spells/frost_totem.png`)
- **Zastępuje duplikat:** `img/icons/spells/splash.png` *(dzielone z `splash`)*
```text
Dimensions: 256x256 px (1:1 single centered RPG spell icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG spell gem icon (Path of Exile / Diablo II hand-painted painterly style, high contrast, readable at 48x48 px): "Frost Guardian Totem" — an ornate jagged glacial ice-crystal guardian pillar carved with glowing cyan Slavic-gothic runes, crowned with floating frozen diamond shards and shimmering turquoise frost mist.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square frame, border, dark box, solid black background or fake checkerboard.
- Keep at least 20px of clean transparent margin on all 4 sides. NO text, NO numbers, NO UI socket frame.
```

### 2.6 [🔥 MOCNY MODEL] Krwawa Lanca (`img/icons/spells/blood_lance.png`)
- **Zastępuje duplikat:** `img/icons/spells/blood_magic.png` *(dzielone z `blood_magic` i `trig_blood_sacrifice`)*
```text
Dimensions: 256x256 px (1:1 single centered RPG spell icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG spell gem icon (Path of Exile / Diablo II hand-painted painterly style, high contrast, readable at 48x48 px): "Blood Lance" — a razor-sharp crystallized crimson blood-magic spear thrusting diagonally upward-right, forged of glowing ruby blood with swirling scarlet liquid ribbons, dark-iron gothic barbs and bright crimson energy sparks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square frame, border, dark box, solid black background or fake checkerboard.
- Keep at least 20px of clean transparent margin on all 4 sides. NO text, NO numbers, NO UI socket frame.
```

### 2.7 [🔥 MOCNY MODEL] Wirujące Ostrza (`img/icons/spells/orbit_blades.png`)
- **Zastępuje duplikat:** `img/icons/weapons/daggers/rare.png` *(zwykła ikona sztyletu!)*
```text
Dimensions: 256x256 px (1:1 single centered RPG spell icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG spell gem icon (Path of Exile / Diablo II hand-painted painterly style, high contrast, readable at 48x48 px): "Orbiting Blades" — three gleaming spectral silver-and-amethyst curved phantom blades orbiting rapidly in a luminous circular ring with crisp violet-white crescent motion smears and arcane sparks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square frame, border, dark box, solid black background or fake checkerboard.
- Keep at least 20px of clean transparent margin on all 4 sides. NO text, NO numbers, NO UI socket frame.
```

### 2.8 [🔥 MOCNY MODEL] Kula Trucizny (`img/icons/spells/poison_orb.png`)
- **Zastępuje duplikat:** `img/icons/gems/prototype/infusion.png` *(ikona klejnotu wsparcia!)*
```text
Dimensions: 256x256 px (1:1 single centered RPG spell icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG spell gem icon (Path of Exile / Diablo II hand-painted painterly style, high contrast, readable at 48x48 px): "Poison Orb" — a volatile bubbling sphere of glowing toxic emerald and acid-chartreuse venom dripping heavy corrosive liquid droplets, wreathed in translucent luminous green alchemical poison vapor.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square frame, border, dark box, solid black background or fake checkerboard.
- Keep at least 20px of clean transparent margin on all 4 sides. NO text, NO numbers, NO UI socket frame.
```

### 2.9 [🔥 MOCNY MODEL] Promień Światła (`img/icons/spells/light_beam.png`)
- **Zastępuje duplikat:** `img/icons/gems/prototype/payoff.png` *(ikona klejnotu wsparcia!)*
```text
Dimensions: 256x256 px (1:1 single centered RPG spell icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG spell gem icon (Path of Exile / Diablo II hand-painted painterly style, high contrast, readable at 48x48 px): "Holy Light Beam" — a focused blinding golden-white solar beam lancing diagonally through a carved angelic golden sunburst halo with crisp prismatic starlight flares and sacred radiant sparks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square frame, border, dark box, solid black background or fake checkerboard.
- Keep at least 20px of clean transparent margin on all 4 sides. NO text, NO numbers, NO UI socket frame.
```

---

## 2C. Skillgemy — Klejnoty Wsparcia (`RUNES` — 1 zbiorczy arkusz `8×5` + 1 pilna ikona)

### 2.10 [🔥 MOCNY MODEL] Zbiorczy Arkusz 40 Unikalnych Ikon Klejnotów Wsparcia (`img/icons/gems/support_gems_sheet.png`)
- **Zastępuje duplikaty:** 38 run współdzielących 6 prototypowych ikon (`trigger.png`, `delivery.png`, `payoff.png`, `infusion.png`, `utility.png`, `blood_magic.png`)
- **Docelowy plik:** `img/icons/gems/support_gems_sheet.png` (`1024×640 px`, `8×5` po `128×128 px`, 32-bit RGBA)
```text
Dimensions: 1024x640 px (exact 8x5 icon sprite sheet grid: 8 columns by 5 rows, 40 equal 128x128 square cells, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Support Gem icons sprite sheet (Path of Exile hand-painted gem symbol style, bold high-contrast magical emblems with NO outer frames, NO square boxes, NO grid lines, NO text, centered inside every 128x128 cell with at least 14px transparent margin on all 4 sides):
- Row 1 (Amber/Crimson Rhythm Triggers): [1] sword crossing a golden gear-clock (atk_cdr), [2] blazing red crit-eye with circular reset arrow (crit_reset), [3] glowing skull with hourglass sand (kill_cdr), [4] winged golden boot with speed ring (move_cdr), [5] bright amber impact spark burst (hit_proc), [6] overcharged golden lightning coil (overcharge), [7] twin overlapping amethyst echo waves (echo), [8] ruby gothic chalice overflowing with glowing crimson blood (blood_sacrifice).
- Row 2 (Triggers + Cyan Delivery Shapes): [1] glowing golden footprint shockwave (step_pulse), [2] radiant golden parry shield emitting wrathful sparks (parry_wrath), [3] focused cyan sniper target crystal (single), [4] three parallel glowing cyan arrows in formation (multi), [5] jagged turquoise chain-lightning arc bridging three crystal nodes (chain), [6] 360-degree expanding azure nova starburst (nova), [7] long piercing ice-blue arcane lance breaking a shield (pierce), [8] three glowing sapphire rings orbiting a central star (orbit).
- Row 3 (Delivery Shapes + Gold Payoffs): [1] single cyan arrow splitting into a glowing Y-fork twin trail (fork), [2] swirling purple-cyan gravity vortex spiral (vortex), [3] glowing cyan homing eye-missile curving toward target (homing), [4] three cascading cyan energy crescent waves stepping forward (cascade), [5] forged iron octagonal runic floor landmine glowing turquoise (mine), [6] bright focused plasma laser passing through a crystal lens (focused_beam), [7] radiant golden 8-pointed power star (eff_none/power), [8] exploding frozen diamond ice-shatter crystal (ice_boom).
- Row 4 (Payoffs + Emerald Infusions): [1] violent crimson blood-drop explosion burst (blood_boom), [2] bloody dark-steel executioner axe cleaving a skull (executioner), [3] overloaded crackling white-blue archmage mana crystal (mana_overload), [4] diagonal crimson verdict guillotine slash mark (blood_verdict), [5] gleaming faceted golden-red critical diamond prism (crit_amp), [6] spreading fiery orange flame embers (burn_spread), [7] toxic green bubbling poison gas cloud (poison_cloud), [8] crackling yellow-blue electric shock bolt (shock).
- Row 5 (Infusions + Utility + Economy): [1] cursed violet gothic floor sigil with dark flames (cursed_ground), [2] glowing emerald alchemist plague vial with skull fumes (alchemist_plague), [3] elemental triad orb uniting fire, frost and lightning (elemental_catalyst), [4] vampire crimson fangs draining life essence (leech), [5] translucent glowing blue arcane aegis shield (shield), [6] swirling sapphire mana siphon orb pulling blue motes (mana_siphon), [7] gleaming stack of embossed golden dungeon coins (gold), [8] ornate royal golden mastery crown gem (bonus).
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw black squares, grid lines, cell borders, labels, numbers or fake checkerboard.
- Every single emblem MUST stay cleanly centered inside its 128x128 cell with zero overlap across cell boundaries.
```

### 2.10b [🔥 MOCNY MODEL] (Opcjonalnie osobno — najpilniejszy duplikat) Krwawa Ofiara (`img/icons/gems/trig_blood_sacrifice.png`)
- **Zastępuje duplikat:** `img/icons/spells/blood_magic.png`
```text
Dimensions: 256x256 px (1:1 single centered RPG support gem icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Support Gem emblem (Path of Exile painterly style, no outer socket frame, high contrast): "Blood Sacrifice" — an ornate blackened-silver gothic sacrificial chalice overflowing with glowing crimson blood magic and a bright ruby runic heartbeat pulse rising above the rim.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background, border, frame, text or fake checkerboard. Keep at least 20px transparent padding on all 4 sides.
```

---

## 2D. 11 Unikatów Aktu I i Świata (`img/items/act1/` — spójne z `img/items/act2/unique_*.png`)

> **Reference (zalecane dla 100% spójności stylu z Aktem II):** dołącz dowolny gotowy plik z `img/items/act2/unique_kronos_sword.png` lub `img/items/act2/unique_boruta_cauldron.png`.

### 2.11 [🔥 MOCNY MODEL] Kościany Łuk Denata Królów (`img/items/act1/unique_skeletal_bow.png`)
- **Zastępuje duplikat:** `img/icons/v2/bows/bow_6.png`
```text
Dimensions: 256x256 px (1:1 single centered unique RPG item icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Unique Weapon inventory icon (Path of Exile / Diablo II hand-painted style, rich warm-copper and dark-gold lighting): "Skeletal Sovereign Bow" — an ornate menacing recurve bow sculpted from bleached dragon-bone spine ribs and blackened iron, with a tiny jagged gilded skull crown at the grip and a taut glowing spectral teal-cyan ghost bowstring.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square slot box, frame, dark backdrop, drop-shadow rectangle, text or fake checkerboard. Keep at least 18px transparent margin on all 4 sides.
```

### 2.12 [🔥 MOCNY MODEL] Pawęż Magmowego Kolosa (`img/items/act1/unique_magma_aegis.png`)
- **Zastępuje duplikat:** `img/icons/v2/shields/shield_8.png`
```text
Dimensions: 256x256 px (1:1 single centered unique RPG item icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Unique Shield inventory icon (Path of Exile / Diablo II hand-painted style): "Magma Colossus Aegis" — a colossal spiked volcanic obsidian tower shield cracked across its heavy dark-iron face with blazing molten orange-gold lava veins and a fierce forged demonic bronze boss emblem glowing in the center.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square slot box, frame, solid black backdrop, text or fake checkerboard. Keep at least 18px transparent margin on all 4 sides.
```

### 2.13 [🔥 MOCNY MODEL] Sztylety Cienia z Nadarzyna (`img/items/act1/unique_gargoyle_fangs.png`)
- **Zastępuje duplikat:** `img/icons/v2/daggers/dagger_6.png`
```text
Dimensions: 256x256 px (1:1 single centered unique RPG item icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Unique Weapon inventory icon (Path of Exile / Diablo II hand-painted style): "Shadow Gargoyle Fangs" — a crossed pair of wicked curved obsidian-and-carved-stone gargoyle fang daggers weeping translucent dark-violet shadow smoke, with sculpted winged stone gargoyle crossguards and glowing amethyst eyes in the pommels.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square slot box, frame, solid black backdrop, text or fake checkerboard. Keep at least 18px transparent margin on all 4 sides.
```

### 2.14 [🔥 MOCNY MODEL] Młot Kuźni Kasteta THC (`img/items/act1/unique_ignis_hammer.png`)
- **Zastępuje duplikat:** `img/icons/v2/warhammers/hammer_6.png`
```text
Dimensions: 256x256 px (1:1 single centered unique RPG item icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Unique Weapon inventory icon (Path of Exile / Diablo II hand-painted style): "Ignis Worldbreaker Hammer" — a massive forged dark-iron two-handed warhammer whose head is shaped like a glowing furnace anvil with roaring orange magma vents, blackened iron chains wrapped around the haft and bright golden forge sparks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square slot box, frame, solid black backdrop, text or fake checkerboard. Keep at least 18px transparent margin on all 4 sides.
```

### 2.15 [🔥 MOCNY MODEL] Orbitalny Kostur Jarka Lichwały (`img/items/act1/unique_lichwala_staff.png`)
- **Zastępuje duplikat:** `img/icons/v2/staves/staff_8.png`
```text
Dimensions: 256x256 px (1:1 single centered unique RPG item icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Sci-Fantasy ARPG Unique Weapon inventory icon (Path of Exile / Diablo II hand-painted style): "Lichwala Orbital Staff" — an eldritch gilded-brass and dark-ebony gothic warstaff topped with three tilting floating golden astrolabe orbital rings revolving around a crackling electric-cyan cosmic plasma core.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square slot box, frame, solid black backdrop, text or fake checkerboard. Keep at least 18px transparent margin on all 4 sides.
```

### 2.16 [🔥 MOCNY MODEL] Kastety THC (`img/items/act1/unique_kastety_thc.png`)
- **Zastępuje duplikat:** `img/icons/v2/daggers/dagger_5.png`
```text
Dimensions: 256x256 px (1:1 single centered unique RPG item icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Unique Weapon inventory icon (Path of Exile / Diablo II hand-painted style): "Kastety THC" — a wicked ornate pair of gilded antique-brass and blackened-steel spiked knuckle dusters inlaid with blazing vibrant emerald-green crystal shards and crackling golden-green overdrive sparks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square slot box, frame, solid black backdrop, text or fake checkerboard. Keep at least 18px transparent margin on all 4 sides.
```

### 2.17 [🔥 MOCNY MODEL] Klinga Tadka z Firmy (`img/items/act1/unique_tadek_sword.png`)
- **Zastępuje duplikat:** `img/icons/v2/swords/sword_8.png`
```text
Dimensions: 256x256 px (1:1 single centered unique RPG item icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Unique Weapon inventory icon (Path of Exile / Diablo II hand-painted style): "Klinga Tadka z Firmy" — a prestigious razor-sharp dark-steel gothic greatsword featuring an ornate gilded-brass merchant seal crossguard, glowing golden contract runes etched along the fuller, crimson leather-wrapped grip and gleaming mirror-bright blade edge.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square slot box, frame, solid black backdrop, text or fake checkerboard. Keep at least 18px transparent margin on all 4 sides.
```

### 2.18 [🔥 MOCNY MODEL] Korona Króla Obszczymurów (`img/items/act1/unique_obszczymur_crown.png`)
- **Zastępuje duplikat:** `img/icons/v2/helmets/helmet_8.png`
```text
Dimensions: 256x256 px (1:1 single centered unique RPG item icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Unique Helmet inventory icon (Path of Exile / Diablo II hand-painted style): "Crown of the Alleyway King" — a battered crooked dark-iron and tarnished-gold jagged gothic crown studded with glowing amber-emerald tavern gemstones, bent iron spikes and subtle emerald alchemical sheen.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square slot box, frame, solid black backdrop, text or fake checkerboard. Keep at least 18px transparent margin on all 4 sides.
```

### 2.19 [🔥 MOCNY MODEL] Pancerz Twojego Taty (Rocznik '98) (`img/items/act1/unique_tata_armor.png`)
- **Zastępuje duplikat:** `img/icons/v2/armors/armor_8.png`
```text
Dimensions: 256x256 px (1:1 single centered unique RPG item icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Unique Chest Armor inventory icon (Path of Exile / Diablo II hand-painted style): "Father's Vintage Plate '98" — an iconic heavy battle-scarred forged steel and antique-brass gothic plate cuirass with proud gilded lion-head pauldrons, warm glowing amber protective runes along the chestplate and thick crimson leather straps.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square slot box, frame, solid black backdrop, text or fake checkerboard. Keep at least 18px transparent margin on all 4 sides.
```

### 2.20 [🔥 MOCNY MODEL] Trampki Miśka z Nadarzyna (`img/items/act1/unique_misiek_boots.png`)
- **Zastępuje duplikat:** `img/icons/v2/boots/boots_8.png`
```text
Dimensions: 256x256 px (1:1 single centered unique RPG item icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Unique Boots inventory icon (Path of Exile / Diablo II hand-painted style): "Misiek's Winged Speed Boots" — a sleek pair of enchanted dark-leather and gilded-iron gothic adventurer boots adorned with glowing antique-gold feather wings at the ankles and crackling electric-cyan wind speed streaks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square slot box, frame, solid black backdrop, text or fake checkerboard. Keep at least 18px transparent margin on all 4 sides.
```

### 2.21 [🔥 MOCNY MODEL] Sygnet Wiecznego Korisa (`img/items/act1/unique_koris_ring.png`)
- **Zastępuje duplikat:** `img/icons/v2/rings/ring_8.png`
```text
Dimensions: 256x256 px (1:1 single centered unique RPG item icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Unique Ring inventory icon (Path of Exile / Diablo II hand-painted style): "Signet of Eternal Koris" — an ancient blackened-gold gothic band carved with arcane infinity filigree, cradling a radiant faceted violet-and-gold hourglass gemstone pulsing with mystical light.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square slot box, frame, solid black backdrop, text or fake checkerboard. Keep at least 18px transparent margin on all 4 sides.
```

---

## 2E. Inne Brakujące / Niepasujące Assety UI i Bossa Biomu 5 (4 pliki)

### 2.22 [🔥 MOCNY MODEL] Mikstura Pędu (`img/icons/potions/speedpot.png`)
- **Zastępuje niepasujący asset:** `img/icons/potions/manapot.png` *(niebieska mikstura many udawała miksturę szybkości `[Q]`!)*
```text
Dimensions: 256x256 px (1:1 single centered RPG potion icon, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic ARPG Quicksilver Speed Flask icon (Path of Exile / Diablo II hand-painted style): a sleek curved antique glass alchemical flask filled with glowing luminous emerald-gold swirling quicksilver wind elixir, corked with waxed twine and adorned with two small sculpted brass wings strapped around the bottleneck, faint cyan-gold wind wisps curling around the glass.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a square slot box, frame, solid black backdrop, text or fake checkerboard. Keep at least 20px transparent margin on all 4 sides.
```

### 2.23 [🔥 MOCNY MODEL] 4 Brakujące Herby Modów Map Aktu I (`img/ui/v3/map_mods_extra_emblems_sheet.png`)
- **Zastępuje fallback SVG:** `immortal_escort`, `ancient_caches`, `lightning_conduits`, `gravity_wells`
- **Reference (WAŻNE dla identycznej metalowej ramki):** `img/ui/v3/map_mods_emblems_sheet.png`
```text
Dimensions: 512x128 px (exact 4x1 horizontal strip, 4 equal 128x128 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Using the exact same circular forged gothic iron-and-gemstone medallion frame style as the attached map_mods_emblems_sheet.png reference, create 4 circular Dark Fantasy ARPG Map Modifier emblems (centered in each 128x128 cell with 8px empty transparent margin on all 4 sides, NO grid lines, NO text):
- Cell 1 [0,0] (Immortal Escort): glowing golden-white armored tower shield wall encircling a regal crown inside a gilded iron medallion rim.
- Cell 2 [1,0] (Ancient Caches): ornate overflowing dark-wood and gold ancient relic treasure chest radiating warm amber light inside a golden-studded medallion rim.
- Cell 3 [2,0] (Lightning Conduits): twin crackling electric-cyan tesla rune obelisks arcing bright blue lightning between them inside a sapphire-studded iron medallion rim.
- Cell 4 [3,0] (Gravity Wells): deep swirling indigo-violet cosmic gravity well pulling bright purple star motes inward inside an amethyst-studded iron medallion rim.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background outside the 4 circular medallions MUST be 100% truly transparent (RGBA alpha=0). NEVER use solid black background, square borders, grid lines or fake checkerboard.
```

### 2.24 [🔥 MOCNY MODEL] Boss Biomu 5 — UFO Lichwały: Idle (`img/enemies/sheets/boss_ufo_lichwaly_idle_sheet.png`)
- **Zastępuje statyczny 1-klatkowy obrazek:** `img/UfoLichwaly.png`
- **Reference:** `img/UfoLichwaly.png`
```text
Dimensions: 1536x384 px (exact 4x1 horizontal boss sprite sheet, 4 equal 384x384 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Using the iconic Dark Fantasy Sci-Fantasy aesthetic of the attached UfoLichwaly.png reference (upgraded to crisp Diablo II / Path of Exile painterly boss quality, facing LEFT): a menacing dark-iron and gilded-brass gothic alien flying saucer Boss hovering smoothly across 4 seamless looping idle frames. Features a glowing cyan-emerald glass command dome with a sinister shadowy silhouette inside, ornate rotating golden astrolabe rings around the hull, glowing turquoise plasma thrusters underneath and ancient arcane runes etched into the dark hull plating.
Smooth 4-frame idle loop (identical scale and center across all 4 cells): gentle vertical hover bobbing, rotating hull lights and pulsing cyan core glow from Frame 1 to Frame 4.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background, ground shadow box, grid lines, borders, text or fake checkerboard.
- Keep at least 24px of empty transparent margin on all 4 sides of every 384x384 cell so no wing/ring ever clips or bleeds into neighboring frames.
```

### 2.25 [🔥 MOCNY MODEL] Boss Biomu 5 — UFO Lichwały: Attack (`img/enemies/sheets/boss_ufo_lichwaly_attack_sheet.png`)
- **Reference (WAŻNE):** Twój świeżo wygenerowany `boss_ufo_lichwaly_idle_sheet.png`
```text
Dimensions: 1152x384 px (exact 3x1 horizontal boss sprite sheet, 3 equal 384x384 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Using the EXACT SAME ship design, proportions, colors, facing LEFT, and art style as the attached boss_ufo_lichwaly_idle_sheet.png reference: 3-frame attack animation sequence of UFO Lichwały firing its plasma laser array:
- Frame 1 (Wind-up): saucer tilts slightly forward-left, lower weapon ports open wide and charge blinding cyan-white energy orbs with crackling electric arcs.
- Frame 2 (Fire Peak): massive bright turquoise-white plasma energy flash erupting from the forward cannon emitters with recoiling gilded astrolabe rings flaring bright cyan.
- Frame 3 (Recovery): glowing residual electric steam venting from the hull ports as the saucer levels back into its idle hover stance.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER use solid black background, grid lines, borders, text or fake checkerboard.
- Identical ship scale and center alignment as idle_sheet, minimum 24px empty transparent margin on all 4 sides of every 384x384 cell.
```

---

# SEKCJA 3 — POZOSTAŁE 43 ARKUSZE VFX/UI Z WYPALONYM CZARNYM TŁEM (`MODE: RGB` → `32-bit RGBA`)

> Wszystkie 43 pliki poniżej istnieją obecnie na dysku w trybie **`MODE: RGB` (`0%` przezroczystości, wypalone czarne tło)**. Każdy blok `text` poniżej jest w **100% kompletny do wklejenia 1:1** i jednoznacznie blokuje powtórzenie starych błędów (wymusza prawdziwe `RGBA alpha=0`, brak czarnego tła, brak szachownicy, brak linii siatki i bezpieczny margines w każdej klatce).

---

### 3.1 [⚡ SŁABSZY MODEL OK] Błysk Odblokowania Węzła Drzewka (`img/ui/v3/skill_node_unlock_burst_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/ui/v3/skill_node_unlock_burst_sheet.png` (`MODE: RGB`, `68.5%` czarnego tła)
```text
Dimensions: 1152x192 px (exact 6x1 horizontal sprite sheet, 6 equal 192x192 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy Gothic RPG UI VFX one-shot burst sprite sheet: radiant golden-and-cyan arcane rune star burst triggered when unlocking a passive Skill Tree node, centered identically at (96, 96) in every cell.
- Frame 1: bright white-gold pinpoint ignition spark at center.
- Frame 2: crisp 8-pointed golden star burst expanding rapidly with turquoise rune sparkles.
- Frame 3: peak radial golden-cyan shock ring with shimmering starlight rays.
- Frame 4: expanding thin golden ring breaking into glowing cyan-gold stardust particles.
- Frame 5: dispersing translucent golden sparks and fading rune glints.
- Frame 6: last few delicate stardust motes fading cleanly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER use solid black #000000 backdrop or fake checkerboard.
- Keep at least 16px empty transparent margin on all 4 sides of every 192x192 cell (zero clipped rays, zero bleed between frames). NO grid lines, NO borders, NO text.
```

---

### 3.2 [⚡ SŁABSZY MODEL OK] Boss Boruta — Bąbel Zarazy (`img/vfx/v3/boss_boruta_bubble_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/boss_boruta_bubble_sheet.png` (`MODE: RGB`, `50.8%` czarnego tła)
```text
Dimensions: 1152x192 px (exact 6x1 horizontal sprite sheet, 6 equal 192x192 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down ARPG Boss VFX sprite sheet (Path of Exile painterly style): Prince Boruta's toxic amber-green swamp gas bubble swelling and bursting, centered identically at (96, 96) in every cell.
- Frame 1: small glossy translucent emerald-amber swamp gas bubble forming.
- Frame 2: swelling pressurized chartreuse bubble with glowing toxic veins inside.
- Frame 3: taut over-inflated luminous acid-gold bubble about to rupture.
- Frame 4: violent pop — bright lime-amber droplet splash ring and caustic gas burst.
- Frame 5: flying glowing acid droplets and expanding translucent toxic vapor ring.
- Frame 6: fading wispy emerald-yellow spore mist dissolving cleanly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent padding on all 4 sides of every 192x192 cell. NO grid lines, NO borders, NO text.
```

---

### 3.3 [⚡ SŁABSZY MODEL OK] Boss Boruta — Bicz / Język Ropuchy (`img/vfx/v3/boss_boruta_tongue_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/boss_boruta_tongue_sheet.png` (`MODE: RGB`, `70.8%` czarnego tła)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG Boss attack VFX sprite sheet: Prince Boruta's grotesque slimy amber-green swamp toad tongue / thorny toxic vine lash whipping horizontally left-to-right along y=64 across every cell.
- Frames 1-2: sticky luminous chartreuse-crimson whip extending rapidly left-to-right with dripping venom droplets.
- Frames 3-4: taut snapping whip lash glowing with toxic emerald-gold slime and thorny swamp barbs at peak impact.
- Frames 5-6: recoiling whip trailing glowing acid droplets and translucent green mist.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 14px empty transparent margin at top and bottom of every 256x128 cell so venom splash never clips flat. NO grid lines, NO borders, NO text.
```

---

### 3.4 [⚡ SŁABSZY MODEL OK] Boss Kronos — Ostrze-Wskazówka (`img/vfx/v3/boss_kronos_clockblade_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/boss_kronos_clockblade_sheet.png` (`MODE: RGB`, `75.4%` czarnego tła)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG Boss projectile VFX sprite sheet: Arch-Clockmaker Kronos's ornate razor-sharp gilded-brass cathedral clock-hand blade flying straight horizontally left-to-right along y=64 across 6 seamless looping frames. Gleaming sharpened golden spear-tip clock hand trailing bright chrono-gold sparks, tiny blue time motes and crisp aerodynamic light streaks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent padding on all 4 sides of every 256x128 cell (zero cropped tip or trail). NO grid lines, NO borders, NO text.
```

---

### 3.5 [🔥 MOCNY MODEL] Boss Kronos — Zębatka Kotwicy Czasu (`img/vfx/v3/boss_kronos_gear_anchor_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/boss_kronos_gear_anchor_sheet.png` (`MODE: RGB`, `46.3%` czarnego tła)
```text
Dimensions: 1152x192 px (exact 6x1 horizontal sprite sheet, 6 equal 192x192 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG Boss prop/VFX sprite sheet: Arch-Clockmaker Kronos's levitating ornate antique-brass gothic clockwork cogwheel anchor seen top-down 2.5D, centered identically at (96, 96) in every cell. Across Frames 1 to 6, the intricate gilded brass gear teeth rotate smoothly clockwise by 60 degrees per frame while crackling with pale chrono-cyan lightning arcs and glowing golden Roman numerals around the hub.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Exact center (96, 96) locked in every cell; keep at least 18px empty transparent padding on all 4 sides. NO grid lines, NO borders, NO text.
```

---

### 3.6 [🔥 MOCNY MODEL] Boss Marzanna — Zamieć Północy (`img/vfx/v3/boss_marzanna_blizzard_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/boss_marzanna_blizzard_sheet.png` (`MODE: RGB`, `39.7%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down ARPG Boss AoE VFX sprite sheet: Marzanna's swirling Eternal Winter Blizzard vortex, centered identically at (128, 128) in every cell. Translucent icy-white wind ribbons, sharp spinning cyan glacial icicle shards and frost snow sparkles rotating smoothly clockwise by 60 degrees per frame across 6 seamless looping frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Outer snow mist MUST feather cleanly to 0% alpha at least 20px before all 4 edges of every 256x256 cell (zero hard square cutoffs). NO grid lines, NO borders, NO text.
```

---

### 3.7 [⚡ SŁABSZY MODEL OK] Akt II — Wielka Wskazówka Zegara Areny (`img/vfx/v3/act2_clock_hand_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/act2_clock_hand_sheet.png` (`MODE: RGB`, `71.1%` czarnego tła)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG arena hazard VFX sprite sheet: colossal gilded-brass gothic cathedral clock hand sweeping horizontally along y=64 across 6 seamless looping frames. Ornate carved gold filigree shaft with blazing white-gold cutting edge, pulsing arcane blue chrono-runes and trailing golden time sparks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent margin at top and bottom of every 256x128 cell. NO grid lines, NO borders, NO text.
```

---

### 3.8 [🔥 MOCNY MODEL] Akt II — Strefa Dylatacji Czasu (`img/vfx/v3/chancery_time_zone_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/chancery_time_zone_sheet.png` (`MODE: RGB`, `61.3%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down isometric ARPG floor aura VFX sprite sheet: Golden Chancery Chrono Time-Dilation floor circle seen in 2.5D elliptical perspective, centered identically at (128, 128) in every cell. Translucent golden-and-cyan ornate clockface ring with subtle glowing Roman numerals and delicate rotating arcane gears ticking smoothly across 6 seamless looping frames, open translucent center so ground tiles remain clearly visible.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.9 [⚡ SŁABSZY MODEL OK] Styl Łuku — Bełt Balisty Oblężniczej (`img/vfx/v3/bow_ballista_bolt_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/bow_ballista_bolt_sheet.png` (`MODE: RGB`, `52.0%` czarnego tła)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG projectile VFX sprite sheet: heavy enchanted siege Ballista Bolt flying horizontally left-to-right along y=64 across 6 seamless looping frames. Massive forged steel-and-gold armor-piercing warhead breaking through a bright white-gold supersonic shockwave cone with blazing amber sparks and sharp wind streaks trailing behind.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent margin on all 4 sides of every 256x128 cell. NO grid lines, NO borders, NO text.
```

---

### 3.10 [⚡ SŁABSZY MODEL OK] Styl Łuku — Strzała Rykoszetu (`img/vfx/v3/bow_ricochet_arrow_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/bow_ricochet_arrow_sheet.png` (`MODE: RGB`, `73.2%` czarnego tła)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG projectile VFX sprite sheet: sleek enchanted emerald-lime Ricochet Arrow flying horizontally left-to-right along y=64 across 6 seamless looping frames. Razor-sharp glowing chartreuse arrowhead trailing a bright twisting jade-green aerodynamic ribbon and crisp electric-lime sparks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent padding on all 4 sides of every 256x128 cell. NO grid lines, NO borders, NO text.
```

---

### 3.11 [⚡ SŁABSZY MODEL OK] Styl Łuku — Pocisk Runicznej Balisty (`img/vfx/v3/bow_turret_shot_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/bow_turret_shot_sheet.png` (`MODE: RGB`, `62.6%` czarnego tła)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG projectile VFX sprite sheet: rapid arcane-turquoise Runic Ballista Turret bolt flying horizontally left-to-right along y=64 across 6 seamless looping frames. Crisp glowing cyan-gold crystal-tipped crossbow bolt leaving a slim shimmering turquoise energy tail and tiny golden sparks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent padding on all 4 sides of every 256x128 cell. NO grid lines, NO borders, NO text.
```

---

### 3.12 [⚡ SŁABSZY MODEL OK] Styl Sztyletów — Wbity Sztylet Nici (`img/vfx/v3/dagger_embedded_blade_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/dagger_embedded_blade_sheet.png` (`MODE: RGB`, `79.0%` czarnego tła)
```text
Dimensions: 768x128 px (exact 6x1 horizontal sprite sheet, 6 equal 128x128 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG marker VFX sprite sheet: Sanguine Tether embedded assassin dagger stuck diagonally at exact center (64, 64) of every 128x128 cell. Dark-steel curved dagger blade pulsing rhythmically with glowing ruby-crimson blood runes and tiny rising scarlet sparks across 6 seamless looping frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 12px empty transparent padding on all 4 sides of every 128x128 cell. NO grid lines, NO borders, NO text.
```

---

### 3.13 [⚡ SŁABSZY MODEL OK] Styl Sztyletów — Wirujący Sztylet Wachlarza (`img/vfx/v3/dagger_fan_blade_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/dagger_fan_blade_sheet.png` (`MODE: RGB`, `54.7%` czarnego tła)
```text
Dimensions: 768x128 px (exact 6x1 horizontal sprite sheet, 6 equal 128x128 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG spinning projectile sprite sheet: Fan of Knives throwing dagger rotating smoothly clockwise by 60 degrees per frame around exact center (64, 64) across 6 seamless looping frames. Gleaming silver-violet assassin knife with crisp circular purple-white motion blur smear around its spinning arc.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 14px empty transparent margin on all 4 sides of every 128x128 cell. NO grid lines, NO borders, NO text.
```

---

### 3.14 [⚡ SŁABSZY MODEL OK] Styl Sztyletów — Wyrwanie Krwawej Nici (`img/vfx/v3/dagger_rend_pull_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/dagger_rend_pull_sheet.png` (`MODE: RGB`, `65.4%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG one-shot explosion VFX sprite sheet: Sanguine Tether violent blood-thread rip burst, centered identically at (128, 128) in every cell.
- Frame 1: taut glowing crimson blood threads snapping inward to a blinding ruby flash.
- Frames 2-3: explosive scarlet slash arcs and violent radial crimson blood-energy burst with razor white-red sparks.
- Frames 4-5: expanding torn crimson ribbons and glowing ruby droplets dispersing outward.
- Frame 6: faint translucent scarlet mist and tiny red embers dissolving cleanly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.15 [⚡ SŁABSZY MODEL OK] Styl Sztyletów — Eksplozja Toksycznej Plagi (`img/vfx/v3/dagger_toxic_plague_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/dagger_toxic_plague_sheet.png` (`MODE: RGB`, `68.1%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down ARPG one-shot explosion VFX sprite sheet: Toxic Plague poison-spread detonation centered identically at (128, 128) in every cell.
- Frame 1: pressurized glowing chartreuse-green venom core igniting.
- Frames 2-4: erupting circular splash of glowing acid-emerald droplets, toxic lime shockwave ring and translucent caustic vapor clouds.
- Frames 5-6: dispersing luminous green poison wisps dissolving cleanly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.16 [⚡ SŁABSZY MODEL OK] Sztylety — Podwójne Cięcie X (`img/vfx/v3/dagger_x_slash_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/dagger_x_slash_sheet.png` (`MODE: RGB`, `73.6%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG one-shot melee VFX sprite sheet: razor-sharp Assassin X-Cross twin dagger slash centered identically at (128, 128) in every cell.
- Frame 1: first diagonal silver-crimson slash streaking top-left to bottom-right.
- Frame 2-3: second crossing diagonal slash completing a blazing white-silver and ruby-violet X-shape with sharp metallic impact sparks at the intersection.
- Frame 4-5: glowing X-slash streaks thinning and fragmenting into delicate sparks.
- Frame 6: faint fading silver-crimson wisps dissolving to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.17 [⚡ SŁABSZY MODEL OK] Styl Miecza — Krzyż Błysku Skrytego Miecza (`img/vfx/v3/sword_flicker_cross_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/sword_flicker_cross_sheet.png` (`MODE: RGB`, `56.3%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG one-shot impact VFX sprite sheet: Flicker Strike sword teleport X-cross impact burst centered identically at (128, 128) in every cell.
- Frame 1: blinding ice-white pinpoint flash with razor cyan needle lines.
- Frames 2-3: dramatic diagonal X-cross sword cut in radiant white-cyan and pale gold steel light with crackling electric-blue impact sparks.
- Frames 4-5: fractured cyan light ribbons and steel sparks dispersing cleanly.
- Frame 6: faint ice-blue glints fading smoothly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.18 [⚡ SŁABSZY MODEL OK] Styl Miecza — Smuga Przeskoku Błysku (`img/vfx/v3/sword_flicker_dash_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/sword_flicker_dash_sheet.png` (`MODE: RGB`, `74.4%` czarnego tła)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG dash trail VFX sprite sheet: high-speed Flicker Strike spectral blade dash ribbon stretching horizontally left-to-right along y=64 across 6 one-shot frames. Razor-thin white-cyan kinetic speed streaks, faint ghostly afterimage slash lines and bright silver-blue sparks dissipating cleanly by Frame 6.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent margin at top and bottom of every 256x128 cell. NO grid lines, NO borders, NO text.
```

---

### 3.19 [⚡ SŁABSZY MODEL OK] Styl Miecza — Fala Horyzontu (`img/vfx/v3/sword_horizon_wave_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/sword_horizon_wave_sheet.png` (`MODE: RGB`, `68.2%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG projectile VFX sprite sheet: Horizon Blade glowing crescent sword energy wave flying horizontally RIGHT, centered identically at (128, 128) in every cell across 6 seamless looping frames. Sharp gleaming white-gold crescent blade front edge trailing fiery amber-gold energy ribbons and flying steel sparks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.20 [⚡ SŁABSZY MODEL OK] Styl Miecza — Sąd Riposty 360° (`img/vfx/v3/sword_riposte_judgment_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/sword_riposte_judgment_sheet.png` (`MODE: RGB`, `61.3%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG one-shot counter-attack VFX sprite sheet: Judgment Riposte 360-degree circular golden-crimson counter-slash burst centered identically at (128, 128) in every cell.
- Frame 1: blinding golden parry flash igniting at center.
- Frames 2-3: wide razor-sharp 360-degree circular ring of molten gold and crimson steel slash arcs radiating outward with sparks.
- Frames 4-5: shattered gilded slash streaks and embers expanding and thinning.
- Frame 6: subtle golden dust fading cleanly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.21 [⚡ SŁABSZY MODEL OK] Miecz — Zwykłe Cięcie Łukowe (`img/vfx/v3/sword_slash_arc_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/sword_slash_arc_sheet.png` (`MODE: RGB`, `81.0%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG one-shot melee slash VFX sprite sheet: right-facing broadsword cleave arc centered identically at (128, 128) in every cell.
- Frame 1: sharp bright silver-gold glint starting at upper-right.
- Frames 2-3: wide sweeping steel crescent blade smear with hot white cutting edge, golden sparks and light crimson wind streaks sweeping across the right half.
- Frames 4-5: fragmented metallic light ribbons and trailing embers thinning.
- Frame 6: thin dissipating spark wisps fading cleanly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.22 [⚡ SŁABSZY MODEL OK] Styl Młota — Fala Kowadła Kolossa (`img/vfx/v3/hammer_anvil_wave_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/hammer_anvil_wave_sheet.png` (`MODE: RGB`, `71.7%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down ARPG one-shot shockwave VFX sprite sheet: Colossus Anvil 360-degree forged metallic ground shockwave centered identically at (128, 128) in every cell.
- Frame 1: blinding golden anvil impact spark at center.
- Frames 2-3: heavy expanding circular ring of forged molten-gold shockwaves, dark iron shards and runic forge sparks in 2.5D floor perspective.
- Frames 4-5: widening fractured golden shock ring with flying amber embers.
- Frame 6: faint golden dust and smoke dissolving cleanly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.23 [⚡ SŁABSZY MODEL OK] Styl Młota — Wybuch Chwytu Lawy (`img/vfx/v3/hammer_catch_burst_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/hammer_catch_burst_sheet.png` (`MODE: RGB`, `51.5%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down ARPG one-shot fire shockwave VFX sprite sheet: Titan's Forge Orbital Hammer Catch 360-degree molten lava wave explosion, centered identically at (128, 128) in every cell.
- Frame 1: bright white-orange magma flare igniting at center.
- Frames 2-3: roaring circular wave of molten orange-gold lava fire, dark basalt embers and blazing heat sparks expanding outward.
- Frames 4-5: thinning fiery crimson-gold flame ring breaking into rising sparks and translucent warm smoke.
- Frame 6: last floating orange embers fading cleanly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.24 [🔥 MOCNY MODEL] Styl Młota — Wirujący Młot Orbitalny (`img/vfx/v3/hammer_orbital_throw_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/hammer_orbital_throw_sheet.png` (`MODE: RGB`, `52.9%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down ARPG spinning boomerang weapon sprite sheet: Titan's Forge molten-iron runic warhammer spinning smoothly clockwise by 60 degrees per frame around exact center (128, 128) across 6 seamless looping frames. Heavy glowing forged hammerhead with blazing orange-gold magma cracks trailing a bright circular fiery spin smear and flying forge sparks.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Center of spin MUST stay locked at (128, 128) in every cell; keep at least 20px empty transparent margin on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.25 [⚡ SŁABSZY MODEL OK] Młot — Wstrząs Sejsmiczny (`img/vfx/v3/hammer_seismic_slam_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/hammer_seismic_slam_sheet.png` (`MODE: RGB`, `76.1%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down ARPG one-shot impact VFX sprite sheet: heavy warhammer Seismic Slam fissure burst centered identically at (128, 128) in every cell.
- Frame 1: bright amber-white impact flash cracking the floor radially.
- Frames 2-3: erupting jagged glowing molten-amber ground fissures with flying dark rock splinters and translucent dust shock ring in 2.5D perspective.
- Frames 4-5: settling earth cracks dimming to warm ember-orange with rising dust puffs.
- Frame 6: faint glowing cracks and dust fading cleanly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.26 [⚡ SŁABSZY MODEL OK] Styl Młota — Łuk Gromu Młota Burzy (`img/vfx/v3/hammer_storm_arc_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/hammer_storm_arc_sheet.png` (`MODE: RGB`, `52.2%` czarnego tła)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG chain-lightning VFX sprite sheet: heavy roaring Storm Hammer thunderbolt arc bridging horizontally left-to-right along y=64 across 6 frames. Thick blazing white-gold and electric-sapphire jagged lightning bolt with crackling secondary storm branches and bright sparks spanning the width of each cell.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Vertical glow and branches MUST fade cleanly to 0% alpha at least 16px before top and bottom cell edges. NO grid lines, NO borders, NO text.
```

---

### 3.27 [⚡ SŁABSZY MODEL OK] Styl Kostura — Trójkolorowa Kometa Pryzmatu (`img/vfx/v3/staff_prism_comet_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/staff_prism_comet_sheet.png` (`MODE: RGB`, `58.7%` czarnego tła)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG projectile VFX sprite sheet: Convergence Prism elemental comet flying straight horizontally left-to-right along y=64 across 6 seamless looping frames. Blazing diamond-white prismatic crystal star core trailing three tightly braided glowing elemental comet tails simultaneously — fiery solar orange, glacial frost cyan, and electric storm violet — sparkling smoothly across all 6 frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent padding on all 4 sides of every 256x128 cell. NO grid lines, NO borders, NO text.
```

---

### 3.28 [⚡ SŁABSZY MODEL OK] Zaklęcie / Wsparcie — Krwawy Osąd (`img/vfx/v3/blood_verdict_slash_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/blood_verdict_slash_sheet.png` (`MODE: RGB`, `59.9%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG one-shot execution VFX sprite sheet: Blood Verdict crimson guillotine slash centered identically at (128, 128) in every cell.
- Frame 1: dark-crimson glowing sigil glint flashing overhead.
- Frames 2-3: brutal diagonal scarlet-and-black blood-energy crescent slash cutting cleanly across center with bright ruby sparks and flying crimson droplets.
- Frames 4-5: tearing red energy ribbons and blood mist scattering cleanly.
- Frame 6: faint scarlet wisps fading smoothly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.29 [⚡ SŁABSZY MODEL OK] Zaklęcie — Łańcuch Błyskawic (`img/vfx/v3/chain_lightning_arc_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/chain_lightning_arc_sheet.png` (`MODE: RGB`, `63.6%` czarnego tła)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG lightning VFX sprite sheet: crisp crackling Chain Lightning arc bridging horizontally left-to-right along y=64 across 6 animated frames. Razor-bright ice-white lightning core wrapped in vivid electric-cyan and violet-blue jagged discharge forks shifting dynamically across each frame.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent margin at top and bottom of every 256x128 cell. NO grid lines, NO borders, NO text.
```

---

### 3.30 [⚡ SŁABSZY MODEL OK] Wsparcie — Rozbłysk Rozwidlenia (`img/vfx/v3/fork_starburst_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/fork_starburst_sheet.png` (`MODE: RGB`, `77.8%` czarnego tła)
```text
Dimensions: 768x128 px (exact 6x1 horizontal sprite sheet, 6 equal 128x128 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG one-shot split VFX sprite sheet: Projectile Fork arcane starburst flash centered identically at (64, 64) in every cell.
- Frames 1-2: crisp blinding white-gold and turquoise 4-point star flare igniting as a projectile splits.
- Frames 3-4: sharp prismatic spark ring expanding outward with tiny diamond shards.
- Frames 5-6: delicate glittering cyan-gold specks fading cleanly to 0% alpha.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 12px empty transparent padding on all 4 sides of every 128x128 cell. NO grid lines, NO borders, NO text.
```

---

### 3.31 [⚡ SŁABSZY MODEL OK] Zaklęcie — Promień Światła (`img/vfx/v3/light_beam_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/light_beam_sheet.png` (`MODE: RGB`, `37.4%` czarnego tła)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG holy laser VFX sprite sheet: Radiant Solar Light Beam shooting horizontally left-to-right along y=64 across 6 seamless looping frames. Blinding pure-white angelic core encased in warm golden-ivory light ribbons, tiny shimmering holy star motes and soft radiant beams flowing smoothly left-to-right.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Top and bottom glow MUST feather softly to 0% alpha at least 16px before top and bottom cell edges (zero hard rectangular edge). NO grid lines, NO borders, NO text.
```

---

### 3.32 [⚡ SŁABSZY MODEL OK] Wsparcie — Fala Echa Zaklęcia (`img/vfx/v3/spell_echo_ripple_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/spell_echo_ripple_sheet.png` (`MODE: RGB`, `78.7%` czarnego tła)
```text
Dimensions: 1152x192 px (exact 6x1 horizontal sprite sheet, 6 equal 192x192 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down isometric ARPG one-shot ripple VFX sprite sheet: Spell Echo double-cast magical floor ripple centered identically at (96, 96) in every cell. Expanding twin concentric amethyst-violet and electric-cyan arcane energy rings with faint rune glints in 2.5D elliptical floor perspective, growing smoothly from Frame 1 to Frame 4 and fading cleanly to 0% alpha in Frames 5-6.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent padding on all 4 sides of every 192x192 cell. NO grid lines, NO borders, NO text.
```

---

### 3.33 [🔥 MOCNY MODEL] Event — Krąg Krwawego Rytuału (`img/vfx/v3/event_blood_ritual_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/event_blood_ritual_sheet.png` (`MODE: RGB`, `50.5%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down isometric ARPG floor event VFX sprite sheet: Blood Ritual Arena Altar magic circle seen in 2.5D elliptical perspective, centered identically at (128, 128) in every cell. Ornate gothic crimson ritual perimeter ring inscribed with glowing scarlet occult runes, subtle rising ruby-red blood flame wisps along the outer rim and a cleanly open transparent center so players and enemies remain clearly visible inside. Smooth rhythmic pulsing across 6 seamless looping frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.34 [🔥 MOCNY MODEL] Event — Pierścień Wyłomu (`img/vfx/v3/event_breach_ring_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/event_breach_ring_sheet.png` (`MODE: RGB`, `69.1%` czarnego tła)
```text
Dimensions: 1536x256 px (exact 6x1 horizontal sprite sheet, 6 equal 256x256 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down isometric ARPG floor event VFX sprite sheet (Path of Exile Breach style): expanding eldritch purple-magenta dimensional Breach boundary ring seen in 2.5D elliptical perspective, centered identically at (128, 128) in every cell. Crackling royal-purple and hot-magenta reality rifts, dark violet plasma flame tendrils and floating eldritch sparks pulsing smoothly along the outer ring across 6 seamless looping frames, with a 100% open transparent interior.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x256 cell. NO grid lines, NO borders, NO text.
```

---

### 3.35 [⚡ SŁABSZY MODEL OK] Arena — Runiczna Szczelina Spawnu (`img/vfx/v3/spawn_rift_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/spawn_rift_sheet.png` (`MODE: RGB`, `69.1%` czarnego tła)
```text
Dimensions: 1152x192 px (exact 6x1 horizontal sprite sheet, 6 equal 192x192 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down isometric ARPG enemy summoning VFX sprite sheet: demonic dimensional Spawn Rift portal on the dungeon floor, centered identically at (96, 96) in every cell. Glowing jagged violet-crimson reality tear radiating dark purple energy wisps, scarlet runes and summoning sparks swirling smoothly across 6 seamless looping frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent padding on all 4 sides of every 192x192 cell. NO grid lines, NO borders, NO text.
```

---

### 3.36 [⚡ SŁABSZY MODEL OK] Bohater — Aura Furii / Szału (`img/vfx/v3/hero_frenzy_aura_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/hero_frenzy_aura_sheet.png` (`MODE: RGB`, `63.1%` czarnego tła)
```text
Dimensions: 1152x192 px (exact 6x1 horizontal sprite sheet, 6 equal 192x192 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG character buff aura VFX sprite sheet: Berserker Frenzy fiery-crimson wind aura swirling around an empty center (for the hero sprite), centered identically at (96, 96) in every cell. Translucent blazing orange-red flame ribbons and hot golden battle sparks rising spirally across 6 seamless looping frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background, hero silhouette or fake checkerboard.
- Keep at least 16px empty transparent padding on all 4 sides of every 192x192 cell. NO grid lines, NO borders, NO text.
```

---

### 3.37 [⚡ SŁABSZY MODEL OK] Bohater — Smuga Kroku Cienia (`img/vfx/v3/hero_shadow_step_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/hero_shadow_step_sheet.png` (`MODE: RGB`, `75.5%` czarnego tła)
```text
Dimensions: 1536x192 px (exact 6x1 horizontal sprite sheet, 6 equal 256x192 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG speed-buff trail VFX sprite sheet: Shadow Step sleek teal-jade wind and ethereal speed ribbons flowing smoothly horizontally right-to-left behind a sprinting hero across 6 seamless looping frames. Translucent glowing turquoise air streams and tiny aqua speed motes fading cleanly toward both ends.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 18px empty transparent padding on all 4 sides of every 256x192 cell so wind tails never clip flat. NO grid lines, NO borders, NO text.
```

---

### 3.38 [⚡ SŁABSZY MODEL OK] Bohater — Aura Kastetów THC (`img/vfx/v3/hero_thc_aura_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/hero_thc_aura_sheet.png` (`MODE: RGB`, `62.9%` czarnego tła)
```text
Dimensions: 1152x192 px (exact 6x1 horizontal sprite sheet, 6 equal 192x192 square cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG character overdrive buff VFX sprite sheet: radiant emerald-and-gold overdrive aura swirling around an empty center (for the hero sprite), centered identically at (96, 96) in every cell. Vibrant neon-emerald energy rings, sparkling golden lightning crackles and buoyant luminous green stardust motes orbiting smoothly across 6 seamless looping frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background, hero silhouette or fake checkerboard.
- Keep at least 16px empty transparent padding on all 4 sides of every 192x192 cell. NO grid lines, NO borders, NO text.
```

---

### 3.39 [🔥 MOCNY MODEL] Keystony Drzewka — 4 Aury Pierścieniowe (`img/vfx/v3/keystone_auras_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/keystone_auras_sheet.png` (`MODE: RGB`, `68.0%` czarnego tła)
```text
Dimensions: 1152x768 px (exact 6x4 sprite sheet grid: 6 columns by 4 rows, 24 equal 192x192 square cells, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D top-down isometric ARPG hero Keystone ground aura rings (all drawn in 2.5D elliptical floor perspective with an open transparent center for the hero, centered identically at (96, 96) in every cell, 6 seamless looping frames per row):
- Row 0 (Glass God Pact): ring of hovering jagged glowing crimson-amber glass crystal shards crackling with sharp red lightning arcs rotating smoothly across 6 frames.
- Row 1 (Mind Over Matter / Archmage): crisp glowing sapphire-cyan ornate arcane mana rune ring pulsing with bright turquoise magic motes across 6 frames.
- Row 2 (Iron Fortress): heavy forged antique-gold and dark-iron interlocking shield bastion ring glowing with molten amber forge lines across 6 frames.
- Row 3 (Blood Covenant): dark occult crimson blood-rune ring wreathed in rising translucent ruby blood flames across 6 frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent margin on all 4 sides of every 192x192 cell so rings never clip or bleed across rows/columns. NO grid lines, NO borders, NO text.
```

---

### 3.40 [🔥 MOCNY MODEL] Łup Legendarny / Unikatowy — Filar z Nieba (`img/vfx/v3/sky_legendary_strike_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/sky_legendary_strike_sheet.png` (`MODE: RGB`, `40.6%` czarnego tła)
```text
Dimensions: 1024x512 px (exact 8x1 horizontal sprite sheet, 8 equal 128x512 tall vertical cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG iconic Legendary/Unique Loot Drop sky beam VFX (Diablo III / Path of Exile orange-gold loot pillar), centered horizontally x=64 with ground impact locked at y=92% in every cell:
- Frames 1-2: blinding golden-orange celestial lightning bolt striking vertically downward onto the ground impact point with bright sparks.
- Frames 3-5: blazing warm amber-gold sky light pillar radiating upward with ascending luminous rings and starry flare at the base.
- Frames 6-8: tall golden light ribbons thinning into delicate rising ember motes and fading smoothly to 0% alpha by Frame 8.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Top edge MUST feather gently to 0% alpha before y=0; keep at least 12px empty transparent margin on left and right sides of every 128x512 cell (zero vertical bleed between frames). NO grid lines, NO borders, NO text.
```

---

### 3.41 [🔥 MOCNY MODEL] Statusy Wrogów — 3 Nakładki (`img/vfx/v3/status_overlays_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/status_overlays_sheet.png` (`MODE: RGB`, `68.8%` czarnego tła)
```text
Dimensions: 768x384 px (exact 6x3 sprite sheet grid: 6 columns by 3 rows, 18 equal 128x128 square cells, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG enemy status effect VFX overlays, centered identically at (64, 64) in every cell with an open transparent center (so the monster sprite stays clearly visible behind them), 6 seamless looping frames per row:
- Row 0 (Sunder / Armor Break): glowing cracked golden-amber shattered-armor ring with sharp radiating metallic fracture sparks pulsing across 6 frames.
- Row 1 (Stun): 2.5D horizontal elliptical ring of 3 bright glowing golden 4-pointed cartoon-gothic stars orbiting smoothly clockwise across 6 frames.
- Row 2 (Curse / Hex): menacing ring of crackling dark-violet and electric-indigo occult hex runes and purple lightning wisps pulsing across 6 frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 12px empty transparent margin on all 4 sides of every 128x128 cell (zero bleed across cells). NO grid lines, NO borders, NO text.
```

---

### 3.42 [⚡ SŁABSZY MODEL OK] Telegraf Szarży Wroga (`img/vfx/v3/telegraph_charge_lane_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/telegraph_charge_lane_sheet.png` (`MODE: RGB`, `21.9%` czarnego tła)
```text
Dimensions: 1536x128 px (exact 6x1 horizontal sprite sheet, 6 equal 256x128 rectangular cells side by side in 1 row, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG enemy charge corridor danger telegraph VFX sprite sheet: translucent crimson-orange magical assault lane running horizontally left-to-right across each 256x128 cell. Semi-transparent red-amber danger floor glow (~35% alpha) framed by crisp glowing crimson side rails and bright golden-yellow directional warning chevrons (>>>) marching smoothly forward left-to-right across 6 seamless looping frames.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background outside the lane MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 14px empty transparent padding at top and bottom of every 256x128 cell. NO grid lines, NO borders, NO text.
```

---

### 3.43 [🔥 MOCNY MODEL] Telegraf Stożka i Pierścienia Bossa (`img/vfx/v3/telegraph_cone_donut_sheet.png`)
- **Status starego pliku:** ⚠️ DO PODMIANY — `img/vfx/v3/telegraph_cone_donut_sheet.png` (`MODE: RGB`, `64.2%` czarnego tła)
```text
Dimensions: 1536x512 px (exact 6x2 sprite sheet grid: 6 columns by 2 rows, 12 equal 256x256 square cells, true 32-bit transparent PNG background with RGBA alpha=0).
Dark Fantasy 2.5D ARPG Boss attack danger telegraph VFX sprite sheet (Path of Exile crisp ground telegraph style):
- TOP ROW (Row 0, Frames 1-6, charging buildup): CONE TELEGRAPH — glowing crimson-orange gothic runic 90-degree danger cone fan opening rightward from its sharp apex locked at left-center (x=24, y=128) in every cell. Semi-transparent red danger fill (~30-45% alpha) with ornate fiery runes charging progressively brighter and larger from Frame 1 to a blazing white-gold perimeter warning flash on Frame 6.
- BOTTOM ROW (Row 1, Frames 1-6, charging buildup): DONUT RING TELEGRAPH — 2.5D elliptical outer danger ring centered identically at (128, 128) in every cell: blazing fiery crimson-orange outer rune ring (danger zone) surrounding a soft translucent emerald-green safe inner eye (safe zone, open transparent center), intensifying smoothly across Frames 1 to 6.
CRITICAL TECHNICAL REQUIREMENTS (DO NOT VIOLATE):
- Background outside the cone/donut shapes MUST be 100% truly transparent (RGBA alpha=0). NEVER draw a solid black background or fake checkerboard.
- Keep at least 16px empty transparent margin on all 4 sides of every 256x256 cell so nothing clips flat or bleeds between cells. NO grid lines, NO borders, NO text.
```

---

# SEKCJA 4 — DŹWIĘKI (SFX) DO WYGENEROWANIA (`26` plików `.wav` w `img/audio/custom/`)

> **Dlaczego te dźwięki są potrzebne:** nowe ataki z `v0.9.6–v0.9.8` (5 nowych 4. Stylów Broni, Deszcz Strzał, Legion Cieni, Wiązka Supernowej, Bossowie Aktu II i lasery Władcy Kuźni / UFO Lichwały) obecnie albo nie mają własnego brzmienia, albo pożyczają generyczne `"sword"` / `"bow"` / `"arcane"` / `"clock_gong"`.
>
> **🚨 Zasady techniczne Audio (wpisane już w każdy prompt poniżej, żeby generator nie robił głupich błędów):**
> - **Format docelowy:** **`44.1 kHz`, 16-bit PCM `.wav`** (mono lub wąskie stereo), folder **`img/audio/custom/`** (100% autorskie audio — ZERO starych paczek `.ogg`/`.mp3`!).
> - **ZERO ciszy na początku (`0ms` attack onset):** dźwięk musi zaczynać się natychmiast od pierwszej milisekundy, inaczej atak w grze wydaje się opóźniony!
> - **ZERO muzyki w tle, ZERO głosu/mowy, ZERO długiego 5-sekundowego pogłosu** (w dużych hordach długi reverb robi błoto i przester; dźwięki muszą być zwarte, suche/krótki punchy reverb i bezpieczne dla polifonii).
> - **Pętle (`*_loop.wav`):** bezszwowa pętla o stałej głośności od początku do końca (zero kliku na łączeniu i zero fade-in/fade-out).
> - **One-shoty:** czyste wyciszenie ogona do ciszy bez trzasku/clippingu na końcu.

---

## 4A. 5 Nowych 4. Stylów Broni (`v0.9.8` — `12` plików SFX)

### 4.1 [🔊 SFX — ONE-SHOT] Błysk Skrytego Miecza: Dash / Teleport (`img/audio/custom/sfx_sword_flicker_dash.wav`)
- **Akcja w grze:** `ks_sword_flicker` — odpalenie błyskawicznego przeskoku za cel (`0.35–0.45s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.4 seconds, one-shot SFX, WAV 44.1kHz). High-speed anime-gothic sword blink-dash whoosh: razor-sharp instantaneous wind slice combined with a crisp metallic steel unsheathe shimmer and subtle cyan arcane teleport snap. Immediate 0ms transient attack with zero leading silence, clean rapid tail fade-out, dry punchy combat mix. STRICTLY sound effect only: NO background music, NO vocals, NO footsteps, NO long hall reverb, NO clipping.
```

### 4.2 [🔊 SFX — ONE-SHOT] Błysk Skrytego Miecza: Podwójne Cięcie X (`img/audio/custom/sfx_sword_flicker_cross.wav`)
- **Akcja w grze:** `ks_sword_flicker` — uderzenie podwójnym krzyżowym cięciem X-cross (`0.4–0.5s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.45 seconds, one-shot SFX, WAV 44.1kHz). Rapid twin cross-slash sword impact: two lightning-fast razor steel blade cuts spaced 70ms apart with bright crystalline metallic ring, crisp flesh/armor cleave crunch and sharp electric-cyan spark snap. Immediate 0ms onset, zero leading silence, clean decay, Diablo II / Path of Exile melee impact punch. STRICTLY sound effect only: NO background music, NO vocals, NO long reverb, NO distortion clipping.
```

### 4.3 [🔊 SFX — ONE-SHOT] Gniazdo Runicznych Balist: Rozstawienie Wieżyczki (`img/audio/custom/sfx_ballista_deploy.wav`)
- **Akcja w grze:** `ks_bow_ballista_totems` — postawienie runicznej balisty na ziemi (`0.5–0.6s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.55 seconds, one-shot SFX, WAV 44.1kHz). Heavy mechanical runic siege ballista turret deploying onto stone ground: solid wooden thud followed immediately by crisp ratcheting iron gears locking into place, taut bowstring tension creak and a subtle bright turquoise arcane activation chime. Immediate 0ms onset, zero leading silence, crisp tactile mechanical layers. STRICTLY sound effect only: NO background music, NO vocals, NO long reverb, NO clipping.
```

### 4.4 [🔊 SFX — ONE-SHOT] Gniazdo Runicznych Balist: Strzał Wieżyczki (`img/audio/custom/sfx_ballista_shot.wav`)
- **Akcja w grze:** `ks_bow_ballista_totems` — szybki, powtarzalny strzał balisty (`0.3–0.35s`, bezpieczny przy 3 wieżyczkach naraz!)
```text
Short punchy dark fantasy ARPG game sound effect (0.32 seconds, one-shot SFX, WAV 44.1kHz). Compact heavy runic crossbow ballista bolt firing: crisp woody snap, tight bowstring twang and brief piercing cyan-magic whistle. Very short clean tail designed for rapid polyphonic firing from multiple turrets without muddying the mix, immediate 0ms onset, zero leading silence. STRICTLY sound effect only: NO background music, NO vocals, NO long reverb, NO clipping.
```

### 4.5 [🔊 SFX — ONE-SHOT] Krwawa Nić Żniwiarza: Wbicie Ostrza (`img/audio/custom/sfx_tether_embed.wav`)
- **Akcja w grze:** `ks_daggers_sanguine_tether` — wbicie sztyletu i zaczepienie karmazynowej nici (`0.28–0.35s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.3 seconds, one-shot SFX, WAV 44.1kHz). Assassin blood-tether dagger embedding into target: sharp fast dagger stab with metallic click, wet crimson magic latch sound and a brief taut harp-string blood-thread tension twang. Immediate 0ms onset, zero leading silence, clean rapid fade for frequent dagger attacks. STRICTLY sound effect only: NO background music, NO vocals, NO long reverb, NO clipping.
```

### 4.6 [🔊 SFX — ONE-SHOT] Krwawa Nić Żniwiarza: Wyrwanie Nici (`img/audio/custom/sfx_tether_rip.wav`)
- **Akcja w grze:** `ks_daggers_sanguine_tether` — gwałtowne wyrwanie wszystkich wbitych sztyletów i eksplozja krwi (`0.55–0.65s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.6 seconds, one-shot SFX, WAV 44.1kHz). Visceral blood-magic tether rip detonation: violently snapping taut crimson energy cords pulling inward, sharp metallic dagger extraction yank and a juicy heavy dark-crimson blood burst impact with deep low-end thump. Immediate 0ms onset, zero leading silence, satisfying Path of Exile payoff sound. STRICTLY sound effect only: NO background music, NO vocals, NO long reverb, NO clipping.
```

### 4.7 [🔊 SFX — ONE-SHOT] Spirala Kuźni Tytana: Rzut Młota (`img/audio/custom/sfx_hammer_orbital_throw.wav`)
- **Akcja w grze:** `ks_hammer_orbital_throw` — ciężki rzut bumerangowego młota (`0.45–0.55s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.5 seconds, one-shot SFX, WAV 44.1kHz). Massive molten-iron warhammer hurled into spinning flight: deep heavy low-end air whoosh, fierce blazing forge flame ignition swoosh and resonant metallic weight momentum. Immediate 0ms onset, zero leading silence, weighty dark fantasy combat feel. STRICTLY sound effect only: NO background music, NO vocals, NO long reverb, NO clipping.
```

### 4.8 [🔊 SFX — SEAMLESS LOOP] Spirala Kuźni Tytana: Wirujący Lot Młota (`img/audio/custom/sfx_hammer_orbital_whoosh.wav`)
- **Akcja w grze:** `ks_hammer_orbital_throw` — zapętlony świst wirującego ognistego młota podczas lotu (`1.2s` seamless loop)
```text
Seamless looping dark fantasy ARPG weapon flight sound effect (1.2 seconds, exact seamless loop, WAV 44.1kHz). Rhythmic heavy spinning fiery warhammer cutting through air: cyclical low-mid metallic whoosh-whoosh-whoosh rotating at ~4 rotations per second layered with subtle roaring forge fire crackle. Constant even volume from start to finish with zero fade-in, zero fade-out and zero click at loop point. STRICTLY sound effect only: NO background music, NO vocals, NO percussion beat, NO clipping.
```

### 4.9 [🔊 SFX — ONE-SHOT] Spirala Kuźni Tytana: Chwyt i Fala Lawy (`img/audio/custom/sfx_hammer_catch_lava.wav`)
- **Akcja w grze:** `ks_hammer_orbital_throw` — złapanie wracającego młota + 360° eksplozja fali lawy (`0.75–0.85s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.8 seconds, one-shot SFX, WAV 44.1kHz). Heavy forged warhammer catch triggering a 360-degree molten lava wave: crisp weighty metallic iron catch clank immediately bursting into a deep roaring forge fire shockwave, sizzling magma splash and warm glowing ember crackle. Immediate 0ms onset, zero leading silence, rich punchy bass without clipping. STRICTLY sound effect only: NO background music, NO vocals, NO long cavern echo.
```

### 4.10 [🔊 SFX — ONE-SHOT] Osobliwość Pustki: Otwarcie Czarnej Dziury (`img/audio/custom/sfx_black_hole_cast.wav`)
- **Akcja w grze:** `ks_staff_black_hole` — przywołanie czarnej dziury (`0.65–0.75s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.7 seconds, one-shot SFX, WAV 44.1kHz). Arcane Black Hole Singularity opening: dramatic inward reverse-suction vacuum whoosh dropping into a deep resonant cosmic sub-bass gravity pulse with shimmering violet-arcane crystalline overtones. Immediate 0ms onset, zero leading silence, crisp clean fade. STRICTLY sound effect only: NO background music, NO vocals, NO long reverb, NO clipping.
```

### 4.11 [🔊 SFX — SEAMLESS LOOP] Osobliwość Pustki: Szum Zasysania Grawitacji (`img/audio/custom/sfx_black_hole_pull_loop.wav`)
- **Akcja w grze:** `ks_staff_black_hole` — cichy, zapętlony szum aktywnej czarnej dziury wsysającej moby i pociski (`2.0s` seamless loop)
```text
Seamless looping dark fantasy ARPG magic aura sound effect (2.0 seconds, exact seamless loop, WAV 44.1kHz). Continuous ominous arcane black hole gravitational hum: deep pulsing sub-bass void rumble swirling smoothly with airy inward vacuum wind and faint ethereal cosmic shimmer. Steady controlled volume from start to finish with zero fade-in, zero fade-out and zero seam click. STRICTLY sound effect only: NO background music, NO melody, NO vocals, NO clipping.
```

### 4.12 [🔊 SFX — ONE-SHOT] Osobliwość Pustki: Kolaps / Implozja (`img/audio/custom/sfx_black_hole_collapse.wav`)
- **Akcja w grze:** `ks_staff_black_hole` — końcowa detonacja czarnej dziury (`0.9–1.05s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.95 seconds, one-shot SFX, WAV 44.1kHz). Cosmic Black Hole Singularity collapse detonation: ultra-brief 120ms sharp inward vacuum silence-suck snapping into an earth-shaking deep sub-bass gravitational implosion boom, shattering arcane crystal shockwave and shimmering violet starlight debris tail. Immediate 0ms onset, zero leading silence, huge epic Path of Exile impact without distortion clipping. STRICTLY sound effect only: NO background music, NO vocals.
```

---

## 4B. Pozostałe Style Broni z `v0.9.6` (`6` plików SFX)

### 4.13 [🔊 SFX — ONE-SHOT] Deszcz Strzał: Świst Opadającej Salwy (`img/audio/custom/sfx_arrow_rain_descent.wav`)
- **Akcja w grze:** `ks_bow_arrow_rain` — faza 1 (`0.35s` opadu strzał z nieba)
```text
Short punchy dark fantasy ARPG game sound effect (0.4 seconds, one-shot SFX, WAV 44.1kHz). Volley of fifteen enchanted arrows plummeting rapidly from the sky: cascading high-to-mid falling air whistle swoosh with light emerald-gold magic wind shimmer building tension right into impact. Immediate 0ms onset, zero leading silence, clean dry finish. STRICTLY sound effect only: NO background music, NO vocals, NO clipping.
```

### 4.14 [🔊 SFX — ONE-SHOT] Deszcz Strzał: Grad Uderzeń w Ziemię (`img/audio/custom/sfx_arrow_rain_impact.wav`)
- **Akcja w grze:** `ks_bow_arrow_rain` — faza 2 (detonacja salwy w ziemię, `0.6–0.7s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.65 seconds, one-shot SFX, WAV 44.1kHz). Dense artillery arrow rain impacting stone and earth: rapid-fire staggered cluster of a dozen heavy wooden arrow thuds and stone-spark ricochets hitting over 350ms, accented by a crisp bright golden magical burst punch. Immediate 0ms onset, zero leading silence, crisp non-muddy mix. STRICTLY sound effect only: NO background music, NO vocals, NO long reverb, NO clipping.
```

### 4.15 [🔊 SFX — ONE-SHOT] Legion Cieni: Przywołanie Klona (`img/audio/custom/sfx_shadow_clone_spawn.wav`)
- **Akcja w grze:** `ks_daggers_shadow_clone` — pojawienie się widmowego klona (`0.4–0.5s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.45 seconds, one-shot SFX, WAV 44.1kHz). Spectral Shadow Assassin Clone materializing out of purple smoke: soft eerie ghostly shadow-poof whoosh layered with a crisp metallic twin-dagger draw whisper and brief dark-arcane chime. Immediate 0ms onset, zero leading silence, subtle enough for repeated triggers. STRICTLY sound effect only: NO background music, NO vocals, NO human voice, NO clipping.
```

### 4.16 [🔊 SFX — SEAMLESS LOOP] Wiązka Supernowej: Ciągły Strumień Plazmy (`img/audio/custom/sfx_supernova_beam_loop.wav`)
- **Akcja w grze:** `ks_staff_supernova` — ciągły dźwięk kanałowanej wiązki Disintegrate (`2.0s` seamless loop)
```text
Seamless looping dark fantasy ARPG channeled spell sound effect (2.0 seconds, exact seamless loop, WAV 44.1kHz). Continuous Diablo III Disintegrate arcane supernova laser beam: intense crackling magenta-gold plasma stream hum, steady mid-high crystalline beam resonance and rapid subtle electric starlight fizz. Completely even volume with zero fade-in, zero fade-out and seamless zero-click loop boundary. STRICTLY sound effect only: NO background music, NO vocals, NO harsh ear-piercing sine whistle, NO clipping.
```

### 4.17 [🔊 SFX — ONE-SHOT] Wiązka Supernowej: Wybuch Rdzenia (`img/audio/custom/sfx_supernova_boom.wav`)
- **Akcja w grze:** `ks_staff_supernova` — okresowa eksplozja Supernowej co `1.2s` (`0.85–0.95s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.85 seconds, one-shot SFX, WAV 44.1kHz). Concentrated arcane Supernova burst explosion: sharp plasma snap cracking into a warm resonant star-fire boom with sparkling crystalline violet-gold shimmer tail. Immediate 0ms onset, zero leading silence, punchy low-end without overwhelming rapid combat. STRICTLY sound effect only: NO background music, NO vocals, NO clipping.
```

### 4.18 [🔊 SFX — ONE-SHOT] Kowadło Kolossa: Fala 360° (`img/audio/custom/sfx_hammer_anvil_wave.wav`)
- **Akcja w grze:** `ks_hammer_anvil` — uwolnienie 5 stosów w metaliczną falę 360° (`0.8–0.9s`)
```text
Short punchy dark fantasy ARPG game sound effect (0.85 seconds, one-shot SFX, WAV 44.1kHz). Colossal Blacksmith Anvil shockwave strike: monumental ringing heavy iron anvil clang fused with an earth-shaking deep bass seismic thump and metallic golden shockwave reverberation. Immediate 0ms onset, zero leading silence, iconic dark fantasy heavy melee payoff. STRICTLY sound effect only: NO background music, NO vocals, NO clipping.
```

---

## 4C. Bossowie Aktu II & Lasery Bossów Aktu I (`8` plików SFX)

### 4.19 [🔊 SFX — ONE-SHOT] Książę Boruta: Bicz / Język Ropuchy (`img/audio/custom/sfx_boruta_tongue_lash.wav`)
- **Akcja w grze:** Boss `PrinceBoruta` — atak biczem języka (`0.45–0.55s`)
```text
Short punchy dark fantasy ARPG Boss attack sound effect (0.5 seconds, one-shot SFX, WAV 44.1kHz). Giant swamp toad demon fleshy tongue whip lash: fast wet organic whip crack snapping violently through damp air with heavy slimy venom splatter accent. Immediate 0ms onset, zero leading silence, clean punchy game SFX. STRICTLY sound effect only: NO background music, NO speech, NO clipping.
```

### 4.20 [🔊 SFX — ONE-SHOT] Książę Boruta: Pękający Bąbel Gazu (`img/audio/custom/sfx_boruta_bubble_burst.wav`)
- **Akcja w grze:** Boss `PrinceBoruta` — detonacja bąbli bagiennego gazu (`0.5–0.6s`)
```text
Short punchy dark fantasy ARPG Boss hazard sound effect (0.55 seconds, one-shot SFX, WAV 44.1kHz). Large pressurized swamp plague gas bubble bursting: thick resonant bloop-pop erupting into a brief pressurized toxic acid hiss and wet corrosive liquid splash. Immediate 0ms onset, zero leading silence, clean tail fade. STRICTLY sound effect only: NO background music, NO vocals, NO clipping.
```

### 4.21 [🔊 SFX — SEAMLESS LOOP] Marzanna: Wycie Lodowej Zamieci (`img/audio/custom/sfx_marzanna_blizzard_loop.wav`)
- **Akcja w grze:** Boss `MarzannaNorth` — *Biały Szkwał* / zamieć na arenie (`2.5s` seamless loop)
```text
Seamless looping dark fantasy ARPG Boss weather spell sound effect (2.5 seconds, exact seamless loop, WAV 44.1kHz). Fierce arctic goddess blizzard gale: howling biting winter wind rushing steadily around the arena layered with delicate tinkling flying ice crystal shards and shimmering glacial frost resonance. Even level from start to finish, seamless zero-click loop. STRICTLY sound effect only: NO background music, NO vocals, NO clipping.
```

### 4.22 [🔊 SFX — ONE-SHOT] Marzanna: Poślizg i Szarża na Łyżwach (`img/audio/custom/sfx_marzanna_ice_glide.wav`)
- **Akcja w grze:** Boss `MarzannaNorth` & Unikat *Łyżwy Jarla* — szarża po czarnym lodzie (`0.55–0.65s`)
```text
Short punchy dark fantasy ARPG combat sound effect (0.6 seconds, one-shot SFX, WAV 44.1kHz). Razor steel ice-skate blade carving violently across frozen black ice: crisp high-definition ice-scrape swoosh accelerating into a cold glacial wind dash with sparkling frost crystals spraying off the blade. Immediate 0ms onset, zero leading silence, clean crisp decay. STRICTLY sound effect only: NO background music, NO vocals, NO clipping.
```

### 4.23 [🔊 SFX — ONE-SHOT] Arcyzegarmistrz Kronos: Świst Ostrza-Wskazówki (`img/audio/custom/sfx_kronos_clockblade.wav`)
- **Akcja w grze:** Boss `ArchWatchmakerKronos` — wystrzał złotych ostrzy-wskazówek (`0.35–0.45s`)
```text
Short punchy dark fantasy ARPG Boss projectile sound effect (0.4 seconds, one-shot SFX, WAV 44.1kHz). Sharp brass clockwork blade flung rapidly through air: crisp mechanical watch-spring release click immediately followed by a sleek metallic golden blade spin-whistle and subtle chrono shimmer. Immediate 0ms onset, zero leading silence, clean dry finish. STRICTLY sound effect only: NO background music, NO vocals, NO clipping.
```

### 4.24 [🔊 SFX — ONE-SHOT] Arcyzegarmistrz Kronos: Zatrzymanie Czasu (`img/audio/custom/sfx_kronos_time_stop.wav`)
- **Akcja w grze:** Boss `ArchWatchmakerKronos` — Faza 2/3 *CZAS STOP!* (`1.1–1.3s`)
```text
Epic dark fantasy ARPG Boss ultimate sound effect (1.2 seconds, one-shot SFX, WAV 44.1kHz). Iconic Time-Stop chrono freeze drop: loud brass clock tick slowing down rapidly in pitch (tape-stop / pitch-drop effect) plunging into a massive deep sub-bass temporal pressure drop and shimmering frozen-air crystalline hum. Immediate 0ms onset, zero leading silence, ultra-clean dramatic Path of Exile Boss telegraph. STRICTLY sound effect only: NO background music, NO vocals, NO clipping.
```

### 4.25 [🔊 SFX — SEAMLESS LOOP] Władca Kuźni (Mapa 4): Ryk Dysz Pieca (`img/audio/custom/sfx_forge_furnace_jet_loop.wav`)
- **Akcja w grze:** Boss `ForgeLord` (Mapa 4) — *🔥 DYSZE PIECA!* podczas zamiatania ognistymi wiązkami (`2.0s` seamless loop)
```text
Seamless looping dark fantasy ARPG Boss flame-beam sound effect (2.0 seconds, exact seamless loop, WAV 44.1kHz). Continuous pressurized industrial forge furnace fire jet: deep roaring blast-furnace flamethrower combustion rumble layered with fierce crackling molten fire gusts and subtle glowing metallic furnace heat resonance. Steady level from start to finish, seamless zero-click loop. STRICTLY sound effect only: NO background music, NO vocals, NO clipping.
```

### 4.26 [🔊 SFX — SEAMLESS LOOP] UFO Lichwały (Mapa 5): Szum Siatki Laserowej (`img/audio/custom/sfx_ufo_laser_grid_loop.wav`)
- **Akcja w grze:** Boss `UfoLichwaly` (Mapa 5) & Dron Orbitalny — *🛰️ SIATKA LASEROWA!* (`2.0s` seamless loop)
```text
Seamless looping dark sci-fantasy ARPG Boss plasma laser beam sound effect (2.0 seconds, exact seamless loop, WAV 44.1kHz). Continuous sweeping cyan-electric alien plasma laser grid: pulsing high-tech sci-fantasy energy beam hum, crisp crackling ionized plasma electricity and subtle sweeping Doppler shimmer. Steady volume from start to finish, seamless zero-click loop, non-fatiguing frequency balance. STRICTLY sound effect only: NO background music, NO vocals, NO clipping.
```

---

## Podsumowanie Liczbowe Wszystkich Gotowych Promptów 1:1 (Łącznie: 103 bloki)

| Sekcja | Zakres | Liczba pełnych promptów | Priorytet |
|---|---|---:|---|
| **Sekcja 1** | Krytyczne VFX z audytu (`Legion Cieni`, `Czarna Dziura ×2`, `Deszcz Strzał`, `Level Up`, `Parada`, `Laser Plazmowy`, `Telegraf Snajpera`) | **8** | 🔴 **NAJPIERW** |
| **Sekcja 2A–2B** | 4. rząd ikon Drzewka (`8×1`) + 8 brakujących ikon Zaklęć | **9** | 🟠 **WYSOKI** |
| **Sekcja 2C–2E** | Arkusz 40 Wsparcia + osobna `trig_blood_sacrifice` + 11 Unikatów Aktu I + `speedpot` + 4 herby map + 2 arkusze `UFO Lichwały` | **17** | 🟠 **WYSOKI** |
| **Sekcja 3** | Pozostałe 43 arkusze VFX/UI z wypalonym czarnym tłem (`MODE: RGB` → `32-bit RGBA`) | **43** | 🟡 **PORZĄDKI RGBA** |
| **Sekcja 4** | **Dźwięki (SFX) `.wav` do nowych ataków, 4. Stylów Broni i Bossów (`img/audio/custom/`)** | **26** | 🔊 **WYSOKI (GAME FEEL)** |
| **RAZEM** | **100% kompletnych promptów 1:1 do skopiowania (77 grafik + 26 dźwięków)** | **103** | — |
