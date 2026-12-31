# Szybkie Prompty do Wklejenia (`P4.9 → P7.10` — pozostało 59 grafik)

> **Jak używać tego pliku:**
> Klikasz **Kopiuj** na bloku `text` i wklejasz **1:1** w generator (wymiary, siatka i tło są już na samej górze każdego promptu).
> Jeśli pod blokiem są punkty **Reference**, dorzuć te pliki z dysku jako *Image Reference* dla 100% spójności wyglądu!
>
> **Oznaczenia jakości modelu (oszczędność limitów):**
> - **`🔥 MOCNY MODEL`** *(26 plików)* — użyj najlepszego modelu (twarze/bohater, portrety, dłonie, gęste siatki `6×4`/`8×3`/`6×3`, główne obiekty Kryjówki i flagowe VFX).
> - **`⚡ SŁABSZY MODEL OK`** *(33 pliki)* — spokojnie wystarczy szybszy/słabszy model (szybkie smugi/błyski addytywne na `#000000`, aury, telegrafy i drobne animacje na gotowym refie).

---

## ✨ Dokończenie P4 (`6 plików`: `P4.9–P4.14`)

### P4.9 [⚡ SŁABSZY MODEL OK] — Toksyczna Plaga: Eksplozja Jadu (`dagger_toxic_plague_sheet.png`)
```text
Dimensions: 1536x256 px (6x1 horizontal strip, 6 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 6-frame explosion VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down ARPG Toxic Plague poison-spread detonation: Frame 1 pressurized bright chartreuse-green venom core; Frames 2-4 erupting circular splash of glowing acid-emerald venom droplets, caustic vapor clouds and toxic lime shockwave ring; Frames 5-6 dissipating glowing green poison mist wisps. High contrast Path of Exile VFX, centered in every cell.
```

### P4.10 [⚡ SŁABSZY MODEL OK] — Pryzmat Konwergencji: Trójkolorowa Kometa (`staff_prism_comet_sheet.png`)
```text
Dimensions: 1536x128 px (6x1 horizontal strip, 6 equal 256x128 frames, pure solid #000000 black background).
Horizontal 6-frame looping projectile VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG elemental Convergence Comet flying horizontally left-to-right: blazing diamond-white prismatic star core trailing three braided elemental comet tails simultaneously — fiery solar orange, glacial frost cyan, and electric storm violet — swirling and sparkling smoothly across 6 frames. High contrast Path of Exile VFX, centered vertically.
```

### P4.11 [🔥 MOCNY MODEL] — Królewski Kryształ Zaklęcia (`skill_crystal_frame.png`)
```text
Dimensions: 256x256 px (1:1 single icon, fully transparent PNG background).
Single dark fantasy ARPG Skill Gem base socket icon (256x256, centered, no text) on a fully transparent background. Royal octagonal faceted translucent crystal spell gem set inside an ornate hand-forged dark-gold gothic crown bezel with four tiny filigree prongs, neutral bright crystalline silver-white facets ready to be tinted any elemental color. Crisp Path of Exile hand-painted RPG UI gem art, high contrast.
```

### P4.12 [🔥 MOCNY MODEL] — Kamień Runiczny Wsparcia (`support_orb_frame.png`)
```text
Dimensions: 256x256 px (1:1 single icon, fully transparent PNG background).
Single dark fantasy ARPG Support Gem base socket icon (256x256, centered, no text) on a fully transparent background. Round polished translucent runic support orb encased in a sleek engraved antique-silver gothic ring frame with subtle arcane notches, neutral bright pearlescent crystal interior ready to be color-tinted. Crisp Path of Exile hand-painted RPG UI gem art, high contrast.
```

### P4.13 [🔥 MOCNY MODEL] — Bieg Bohatera z Młotem Dwuręcznym (`hero_run_row3_hammer.png`)
```text
Dimensions: 1680x280 px (6x1 horizontal strip, 6 equal 280x280 frames, fully transparent PNG background, facing RIGHT).
Using the exact same character design, proportions, forest-green pointed hood, bright yellow face, big pure-white glowing eyes with no pupils, dark cloak and art style from the attached reference: horizontal 6-frame seamless looping 2.5D ARPG hero RUN cycle sprite sheet (6 equal 280x280 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 6 frames face RIGHT in 3/4 top-down RPG perspective: stocky compact dark fantasy hero carrying a heavy iron-and-gold two-handed warhammer gripped across his body. Smooth energetic 6-frame running cycle (contact, down, passing, high-point, contact opposite, passing opposite) with cape fluttering behind. Crisp Diablo II / Path of Exile hand-painted dark fantasy pixel-art sprite, identical height and baseline in all 6 cells.
```
- **Reference (WAŻNE — zachowanie twarzy i stylu bohatera):** `img/player/v3/hero_run_6f.png`
- **Reference (opcjonalnie — wygląd młota):** `img/player/prototype/hero-walk-weapons-sheet.png`

### P4.14 [🔥 MOCNY MODEL] — Bieg Bohatera z Kosturem Żywiołów (`hero_run_row4_staff.png`)
```text
Dimensions: 1680x280 px (6x1 horizontal strip, 6 equal 280x280 frames, fully transparent PNG background, facing RIGHT).
Using the exact same character design, proportions, forest-green pointed hood, bright yellow face, big pure-white glowing eyes with no pupils, dark cloak and art style from the attached reference: horizontal 6-frame seamless looping 2.5D ARPG hero RUN cycle sprite sheet (6 equal 280x280 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 6 frames face RIGHT in 3/4 top-down RPG perspective: exact same stocky compact dark fantasy hero carrying a tall carved dark-wood Elemental Staff topped with a glowing cyan-and-amber arcane crystal. Smooth energetic 6-frame running cycle with cape fluttering behind and staff held ready. Crisp Diablo II / Path of Exile hand-painted dark fantasy pixel-art sprite, identical height and baseline in all 6 cells.
```
- **Reference (WAŻNE — zachowanie twarzy i stylu bohatera):** `img/player/v3/hero_run_6f.png`
- **Reference (opcjonalnie — wygląd kostura):** `img/player/prototype/hero-walk-weapons-sheet.png`

---

## 🎭 P5 — 8 Portretów Dialogowych (`P5.1–P5.8`)

### P5.1 [🔥 MOCNY MODEL] — Portret: Łowca w Kapturze (`portrait_hero.png`)
```text
Dimensions: 256x256 px (1:1 bust portrait, fully transparent PNG background).
Using the exact character design from the attached reference (weathered forest-green pointed cloth hood, bright yellow face, two large pure-white glowing eyes with no pupils): Dark fantasy ARPG character dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. The Hooded Hunter protagonist with dark leather collar and cloak shoulders, dramatic warm torchlight rim lighting. Crisp Diablo II / Path of Exile hand-painted dark fantasy portrait art, high contrast.
```
- **Reference:** `img/player/v3/hero_run_6f.png`

### P5.2 [🔥 MOCNY MODEL] — Portret: Kupiec Zdzisław z Nadarzyna (`portrait_zdzislaw.png`)
```text
Dimensions: 256x256 px (1:1 bust portrait, fully transparent PNG background).
Using the exact character look from the attached merchant reference: Dark fantasy ARPG NPC character dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. Merchant Zdzisław of Nadarzyn: shrewd jovial middle-aged Polish medieval merchant with a thick curled walrus mustache, sly grin, fur-lined burgundy noble cap tilted slightly, heavy gold rings and a bulging coin pouch slung over his dark wool coat, warm lantern rim lighting. Crisp Path of Exile / Diablo II hand-painted dark fantasy portrait art, expressive character, high contrast.
```
- **Reference:** `img/props/v3/vendor_zdzislaw_sheet.png`

### P5.3 [🔥 MOCNY MODEL] — Portret: Kowal Ignis (`portrait_ignis.png`)
```text
Dimensions: 256x256 px (1:1 bust portrait, fully transparent PNG background).
Dark fantasy ARPG NPC character dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. Blacksmith Ignis: rugged burly veteran dark-fantasy forge master with soot-streaked scarred face, fierce braided fiery-gray beard, glowing molten-orange ember reflection in his eyes, heavy leather forge apron over broad iron-pauldrons, lit dramatically from below by forge fire. Crisp Path of Exile / Diablo II hand-painted dark fantasy portrait art, high contrast.
```

### P5.4 [🔥 MOCNY MODEL] — Portret: Echo Piotrka Sodolskiego (`portrait_piotrek_echo.png`)
```text
Dimensions: 256x256 px (1:1 bust portrait, fully transparent PNG background).
Dark fantasy ARPG character dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. Echo of Piotrek Sodolski, elusive dungeon fugitive: mischievous shadowy rogue-mage silhouette partially dissolving into glowing fiery-orange and arcane-violet portal smoke, smirking dimly beneath a high tattered dark collar with blazing amber eyes and floating arcane sparks. Crisp Path of Exile / Diablo II hand-painted dark fantasy portrait art, mysterious and dynamic.
```

### P5.5 [🔥 MOCNY MODEL] — Portret: Król Szkieletów (`portrait_skeleton_king.png`)
```text
Dimensions: 256x256 px (1:1 bust portrait, fully transparent PNG background).
Using the exact boss design from the attached reference: Dark fantasy ARPG boss dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. The Skeleton King, Lord of the Throne of Bones: regal menacing bleached-bone skull wearing a jagged ancient blackened-gold iron crown, burning icy-violet soul fire inside empty eye sockets, heavy rusted royal pauldrons and tattered purple burial mantle. Crisp Diablo II / Path of Exile hand-painted dark fantasy portrait art, dramatic rim lighting.
```
- **Reference:** `img/enemies/sheets/boss_skeleton_king_idle_sheet.png`

### P5.6 [🔥 MOCNY MODEL] — Portret: Książę Boruta (`portrait_boruta.png`)
```text
Dimensions: 256x256 px (1:1 bust portrait, fully transparent PNG background).
Using the exact boss design from the attached reference: Dark fantasy ARPG boss dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. Prince Boruta, Great Swamp Toad Demon Lord: menacing bloated warty emerald-peat giant toad aristocrat wearing a crooked rusted crown and high tattered crimson Polish kontusz collar, glowing golden-amber mushrooms sprouting on his shoulders, fierce glowing yellow-green slit eyes and faint cyan plasma glow from below. Crisp Diablo II / Path of Exile hand-painted dark fantasy portrait art, high contrast.
```
- **Reference:** `img/enemies/sheets/boss_boruta_idle_sheet.png`

### P5.7 [🔥 MOCNY MODEL] — Portret: Marzanna (`portrait_marzanna.png`)
```text
Dimensions: 256x256 px (1:1 bust portrait, fully transparent PNG background).
Using the exact boss design from the attached reference: Dark fantasy ARPG boss dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. Marzanna, Frozen Slavic Goddess of Eternal Winter: haunting regal ice-queen wearing an eerie pale cracked porcelain mask with intense glowing cyan eyes, crowned with frozen braided golden straw and jagged glacial icicle spires, white arctic fur collar dusted with frost and pale turquoise aurora light. Crisp Path of Exile / Diablo II hand-painted dark fantasy portrait art, high contrast.
```
- **Reference:** `img/enemies/sheets/boss_marzanna_idle_sheet.png`

### P5.8 [🔥 MOCNY MODEL] — Portret: Arcyzegarmistrz Kronos (`portrait_kronos.png`)
```text
Dimensions: 256x256 px (1:1 bust portrait, fully transparent PNG background).
Using the exact boss design from the attached Kronos reference: Dark fantasy ARPG boss dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. Arch-Clockmaker Kronos, Grand Chairman of Time: imposing dark-baroque gilded-brass sentinel with an ornate glowing golden Roman-numeral clockface instead of a human face, hooded bronze collar, radiant spinning golden astrolabe halo behind his head and crimson wax-sealed parchment cape shoulders, illuminated by molten gold and chrono-blue light. Crisp Path of Exile / Diablo II hand-painted dark fantasy portrait art, high contrast.
```
- **Reference:** Twój świeżo wygenerowany plik Kronosa z `P2.7` (`boss_kronos_idle_sheet.png`)

---

## 🧹 P6 — Likwidacja Wszystkich Placeholderów `ctx.*` + Drzewko UI (`35 plików`: `P6.1–P6.35`)

### P6.1 [⚡ SŁABSZY MODEL OK] — Cięcie Miecza (`sword_slash_arc_sheet.png`)
```text
Dimensions: 1536x256 px (6x1 horizontal strip, 6 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 6-frame action slash VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG right-facing sword cleave arc sweep: Frame 1 sharp silver-gold glint starting at top-right; Frame 2-3 wide blazing crescent steel blade smear with hot white cutting edge, golden sparks and crimson wind-shear streaks sweeping violently across the right half; Frame 4-5 fragmented metallic light ribbons and trailing embers fading; Frame 6 thin dissipating spark wisps. Crisp Diablo II / Path of Exile hand-painted VFX, centered identically in every cell.
```

### P6.2 [⚡ SŁABSZY MODEL OK] — Krwawe X-Cięcie Sztyletów (`dagger_x_slash_sheet.png`)
```text
Dimensions: 1536x256 px (6x1 horizontal strip, 6 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 6-frame assassin slash VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG twin-dagger cross X-slash impact: Frame 1 first razor-sharp diagonal crimson-white slash streak; Frame 2 second intersecting diagonal slash completing a blazing symmetrical X with blinding white impact flash at center; Frame 3-4 violent scarlet blood-light splatters, steel sparks and violet-crimson energy arcs flaring from the X; Frame 5-6 fading jagged cross afterimage and embers. Crisp Path of Exile hand-painted VFX, centered in every cell.
```

### P6.3 [⚡ SŁABSZY MODEL OK] — Sejsmiczny Krater Młota (`hammer_seismic_slam_sheet.png`)
```text
Dimensions: 1536x256 px (6x1 horizontal strip, 6 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 6-frame seismic slam VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective two-handed warhammer ground slam crater: Frame 1 blinding white-gold hammer impact burst; Frame 2-3 violent radial jagged lava-orange ground fissure cracks tearing outward in a 45-degree oval with flying glowing rock fragments and dust shockwave ring; Frame 4-5 glowing molten earth fracture network pulsing; Frame 6 cooling amber cracks fading into ash sparks. Crisp Diablo II / Path of Exile hand-painted VFX, centered identically in every cell.
```

### P6.4 [⚡ SŁABSZY MODEL OK] — Błyskawiczna Strzała Łuku & Rykoszet (`bow_ricochet_arrow_sheet.png`)
```text
Dimensions: 1536x128 px (6x1 horizontal strip, 6 equal 256x128 frames, pure solid #000000 black background).
Horizontal 6-frame looping projectile VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG enchanted hunter arrow flying straight horizontally left-to-right: razor-sharp glowing emerald-gold wind-forged arrowhead and dark steel shaft trailing bright lime-white kinetic slipstream ribbons and electric wind sparks shimmering smoothly across all 6 frames. High contrast Path of Exile VFX, centered vertically.
```

### P6.5 [🔥 MOCNY MODEL] — Kopuła Parady `[SPACJA]` & Bariera (`hero_guard_parry_dome_sheet.png`)
```text
Dimensions: 1536x512 px (6x2 grid: 6 columns x 2 rows of equal 256x256 square frames, pure solid #000000 black background).
6x2 grid VFX sprite sheet (6 columns by 2 rows of equal 256x256 square frames, total 1536x512, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG protective hero shield domes (translucent glowing spherical energy shell with empty clear interior so the hero inside stays readable). Top row (Row 0, Frames 1-6): Golden Perfect Parry Ward — ornate gilded-gold hexagonal arcane shield barrier etched with blazing radiant holy runes and crisp golden deflection flares rotating smoothly across 6 frames. Bottom row (Row 1, Frames 1-6): Sapphire Arcane Barrier — serene translucent cyan-blue crystalline energy sphere with gentle shimmering arcane frost-glass facets pulsing smoothly across 6 frames. High contrast Path of Exile hand-painted VFX, centered identically in all 12 cells.
```

### P6.6 [⚡ SŁABSZY MODEL OK] — Promień Światła (`light_beam_sheet.png`)
```text
Dimensions: 1536x128 px (6x1 horizontal strip, 6 equal 256x128 frames, pure solid #000000 black background).
Horizontal 6-frame seamless looping beam VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Holy Solar Light Beam shooting straight horizontally left-to-right across the full width of each cell: blinding pure-white sacred core wrapped in radiant molten-gold angelic energy flares, intricate golden rune motes and warm amber sunbeam waves flowing smoothly rightward across all 6 frames. High contrast Diablo II / Path of Exile VFX, centered vertically.
```
- **Reference (opcjonalnie — spójny styl wiązki):** `img/vfx/v3/staff_supernova_beam_sheet.png`

### P6.7 [⚡ SŁABSZY MODEL OK] — Łańcuch Błyskawic (`chain_lightning_arc_sheet.png`)
```text
Dimensions: 1536x128 px (6x1 horizontal strip, 6 equal 256x128 frames, pure solid #000000 black background).
Horizontal 6-frame looping electric arc VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Chain Lightning bolt stretching horizontally left-to-right from edge to edge: razor-crisp incandescent cyan-white forked electric plasma arc crackling with smaller violet-blue static branches and tiny electric sparks snapping dynamically across 6 distinct frames. High contrast Path of Exile VFX, centered vertically.
```

### P6.8 [🔥 MOCNY MODEL] — Niebiański Piorun Legendy (`sky_legendary_strike_sheet.png`)
```text
Dimensions: 1024x512 px (8x1 horizontal strip, 8 equal 128x512 tall vertical frames, pure solid #000000 black background).
Horizontal 8-frame vertical sky-strike VFX sprite sheet (8 equal 128x512 tall vertical frames side by side in 1 horizontal row, 8x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy ARPG Legendary Loot Drop Sky Strike (Diablo III / Path of Exile iconic golden beam from heaven): Frames 1-2 blinding molten-gold and fiery-orange thunderbolt crashing straight down from top edge to bottom center; Frames 3-5 towering cathedral pillar of radiant golden light with exploding starburst flare and rising ember rings at the base; Frames 6-8 lingering majestic shimmering golden light column fading gracefully upward. High contrast hand-painted RPG VFX, bottom impact point aligned identically in every cell.
```

### P6.9 [🔥 MOCNY MODEL] — Kolumna Awansu Poziomu (`levelup_pillar_sheet.png`)
```text
Dimensions: 2048x384 px (8x1 horizontal strip, 8 equal 256x384 vertical frames, pure solid #000000 black background).
Horizontal 8-frame heroic level-up VFX sprite sheet (8 equal 256x384 vertical frames side by side in 1 horizontal row, 8x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Hero Level-Up Ascension Pillar (Diablo II / Path of Exile style): Frames 1-2 sacred golden floor rune circle igniting at bottom center; Frames 3-5 colossal triumphant golden-white column of divine light erupting skyward with swirling ornate golden arcane glyphs, expanding concentric floor shockwave rings and spiralling celestial sparks; Frames 6-8 radiant gold pillar narrowing and dissolving into ascending starlight motes. High contrast hand-painted RPG VFX, ground center anchored near bottom of every frame.
```

### P6.10 [⚡ SŁABSZY MODEL OK] — Fala Echa Zaklęcia (`spell_echo_ripple_sheet.png`)
```text
Dimensions: 1152x192 px (6x1 horizontal strip, 6 equal 192x192 square frames, pure solid #000000 black background).
Horizontal 6-frame expanding VFX sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Arcane Spell Echo Ripple: twin concentric luminous amethyst-violet and electric-cyan soundwave rune rings expanding gracefully outward across 6 frames, trailing shimmering arcane crystal chimes and faint spectral afterimages before dissolving cleanly on Frame 6. High contrast Path of Exile VFX, centered identically in every cell.
```

### P6.11 [⚡ SŁABSZY MODEL OK] — Krwawy Wyrok & Pieczęć Krwi (`blood_verdict_slash_sheet.png`)
```text
Dimensions: 1536x256 px (6x1 horizontal strip, 6 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 6-frame execution VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Blood Verdict Execution Finisher: Frame 1 glowing crimson ritual rune seal snapping onto target; Frames 2-3 colossal blazing scarlet-and-gold double guillotine X-slash tearing violently across the rune with bursting crimson blood-flame petals; Frames 4-6 shattering dark-ruby sigil shards and golden judgment sparks fading away. High contrast Path of Exile VFX, centered in every cell.
```

### P6.12 [⚡ SŁABSZY MODEL OK] — Rozszczepienie Pocisku (`fork_starburst_sheet.png`)
```text
Dimensions: 768x128 px (6x1 horizontal strip, 6 equal 128x128 square frames, pure solid #000000 black background).
Horizontal 6-frame impact flash VFX sprite sheet (6 equal 128x128 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Projectile Fork / Prism Split impact burst: Frame 1 tight blinding white-cyan diamond flash; Frames 2-4 crisp six-pointed crystalline sapphire-and-silver star burst shooting sharp prismatic refraction rays outward; Frames 5-6 delicate sparkling ice-blue refraction dust fading out. High contrast Path of Exile VFX, centered in every cell.
```

### P6.13 [⚡ SŁABSZY MODEL OK] — Aura Szału Bojowego (`hero_frenzy_aura_sheet.png`)
```text
Dimensions: 1152x192 px (6x1 horizontal strip, 6 equal 192x192 square frames, pure solid #000000 black background).
Horizontal 6-frame seamless looping ground aura VFX sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Combat Frenzy floor aura ring (empty clear center for hero): fierce blazing crimson-red and molten-gold serrated flame-rune ring with swirling hot ember streaks spinning energetically clockwise across 6 seamless frames. High contrast Path of Exile VFX, centered in every cell.
```

### P6.14 [⚡ SŁABSZY MODEL OK] — Smuga Kroku Cienia & Pędu (`hero_shadow_step_sheet.png`)
```text
Dimensions: 1536x192 px (6x1 horizontal strip, 6 equal 256x192 frames, pure solid #000000 black background).
Horizontal 6-frame seamless looping speed-trail VFX sprite sheet (6 equal 256x192 frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Phantom Dash / Wind Haste slipstream wake flowing horizontally right-to-left: sleek translucent turquoise-cyan and pale-jade wind-blade ribbons, ghostly shadow-mist wisps and sharp speed sparks streaming dynamically across 6 seamless looping frames. High contrast Path of Exile VFX, centered in every cell.
```

### P6.15 [⚡ SŁABSZY MODEL OK] — Aura Mocarza / Kastety THC (`hero_thc_aura_sheet.png`)
```text
Dimensions: 1152x192 px (6x1 horizontal strip, 6 equal 192x192 square frames, pure solid #000000 black background).
Horizontal 6-frame seamless looping buff aura VFX sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Emerald Fury / Herbal Power-Up rising aura (clear center for character): curling vibrant neon-emerald smoke ribbons intertwined with glowing golden-amber mystic sparks and shimmering green leaves rising and swirling smoothly upward across 6 seamless frames. High contrast hand-painted Path of Exile VFX, centered in every cell.
```

### P6.16 [🔥 MOCNY MODEL] — 4 Aury Uniwersalnych Keystonów Drzewka (`keystone_auras_sheet.png`)
```text
Dimensions: 1152x768 px (6x4 grid: 6 columns x 4 rows of equal 192x192 square frames, pure solid #000000 black background).
6x4 grid looping aura VFX sprite sheet (6 columns by 4 rows of equal 192x192 square frames, total 1152x768, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Hero Keystone Floor Auras (each has a clear empty center for the hero and loops seamlessly across its 6 frames):
Row 0 (Glass God Pact): orbiting jagged crimson-ruby and golden glass crystal shards crackling with high-risk radiant scarlet energy.
Row 1 (Mind Over Matter / Archmage): ornate spinning sapphire-blue and indigo celestial mana-rune astrolabe halo with electric cyan sparks.
Row 2 (Iron Fortress / Colossal Bastion): heavy forged molten-amber and dark-gold interlocking shield-crest arcs glowing with unbreakable earth magic.
Row 3 (Blood Covenant / Monolith): haunting dark-crimson and rose-violet ritual blood-rune circle dripping glowing scarlet essence wisps.
High contrast Path of Exile hand-painted VFX, identically centered in all 24 cells.
```

### P6.17 [⚡ SŁABSZY MODEL OK] — Szczelina Spawnu Fali (`spawn_rift_sheet.png`)
```text
Dimensions: 1152x192 px (6x1 horizontal strip, 6 equal 192x192 square frames, pure solid #000000 black background).
Horizontal 6-frame seamless looping ground portal VFX sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Monster Spawn Dimensional Rift on the dungeon floor: jagged tearing amethyst-violet and magenta void fissure crackling with dark purple lightning wisps and swirling summoning mist pulsing open across 6 smooth frames. High contrast Diablo II / Path of Exile VFX, centered in every cell.
```

### P6.18 [🔥 MOCNY MODEL] — Krąg Rytuału Krwi z Pentagramem i Kielichami (`event_blood_ritual_sheet.png`)
```text
Dimensions: 1536x256 px (6x1 horizontal strip, 6 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 6-frame looping dark ritual floor VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Blood Ritual Event Circle on the arena floor: intricate hand-painted glowing crimson occult pentagram ring inscribed with gothic blood runes and three ornate glowing ruby blood chalices near its inner rim, pulsing intensely with rising scarlet ritual flames and golden sacrifice sparks across 6 seamless frames. High contrast Path of Exile Ritual League aesthetic, centered in every cell.
```

### P6.19 [🔥 MOCNY MODEL] — Dłoń Wyłomu 2.0 (`event_breach_hand_sheet.png`)
```text
Dimensions: 1152x192 px (6x1 horizontal strip, 6 equal 192x192 square frames, fully transparent PNG background).
Horizontal 6-frame animated dark fantasy arena event prop sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down ARPG Clasped Breach Hand (Path of Exile Breach League iconic interactable): a terrifying gnarled obsidian-violet demonic clawed hand bursting straight up from a small glowing purple-gold rift crack in the ground, clutching a radiant golden-amethyst energy core between its fingers, flexing and beckoning ominously with drifting violet embers across 6 smooth looping frames. Crisp Path of Exile hand-painted dark fantasy style, anchored near bottom center of every cell.
```

### P6.20 [⚡ SŁABSZY MODEL OK] — Krąg Wyłomu Hordy (`event_breach_ring_sheet.png`)
```text
Dimensions: 1536x256 px (6x1 horizontal strip, 6 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 6-frame seamless looping expanding boundary VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Breach Event Expanding Boundary Ring (clear dark interior): turbulent shimmering magenta-purple and lavender void-energy wall ring rippling with jagged cosmic static flames and eldritch wisps swirling around the perimeter across 6 seamless frames. High contrast Path of Exile Breach VFX, centered in every cell.
```

### P6.21 [⚡ SŁABSZY MODEL OK] — Ognisty Korytarz Szarży & Drapieżnego Skoku (`telegraph_charge_lane_sheet.png`)
```text
Dimensions: 1536x128 px (6x1 horizontal strip, 6 equal 256x128 frames, pure solid #000000 black background).
Horizontal 6-frame looping danger telegraph VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG enemy Charge / Leap Attack Lane Telegraph pointing left-to-right: glowing crimson-red and hot-amber runic hazard runway bordered by sharp gothic warning rails, with blazing golden directional chevron arrows surging rapidly left-to-right down the center lane across 6 seamless looping frames. Ultra-readable high-contrast Path of Exile / Lost Ark boss telegraph style, fills width cleanly.
```

### P6.22 [⚡ SŁABSZY MODEL OK] — Promień & Celownik Snajpera / Cięcia Widma (`telegraph_sniper_laser_sheet.png`)
```text
Dimensions: 1536x128 px (6x1 horizontal strip, 6 equal 256x128 frames, pure solid #000000 black background).
Horizontal 6-frame looping danger sightline VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Enemy Sniper Sightline / Phantom Slash Telegraph stretching horizontally left-to-right: razor-thin blazing amber-gold and crimson targeting laser ribbon flanked by pulsing sharp lock-on tick marks and racing danger sparks flowing swiftly left-to-right across 6 crisp frames. Ultra-readable high-contrast Path of Exile combat telegraph VFX, centered vertically.
```

### P6.23 [⚡ SŁABSZY MODEL OK] — Telegraf Stożkowy & Pierścień Bezpiecznego Środka (`telegraph_cone_donut_sheet.png`)
```text
Dimensions: 1536x512 px (6x2 grid: 6 columns x 2 rows of equal 256x256 square frames, pure solid #000000 black background).
6x2 grid boss telegraph VFX sprite sheet (6 columns by 2 rows of equal 256x256 square frames, total 1536x512, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Boss Hazard Telegraphs:
Top row (Row 0, Frames 1-6): 90-degree Frontal Cone Cleave Telegraph pointing right from center-left vertex — glowing scarlet-orange runic fan sector filling outward with fiery warning glyphs and jagged golden rim arcs across 6 frames.
Bottom row (Row 1, Frames 1-6): Safe-Center Donut Ring Telegraph (top-down oval perspective) — blazing crimson-orange outer lethal shockwave ring etched with danger runes surrounding a crisp glowing emerald-green safe inner melee sanctuary ring pulsing steadily across 6 frames.
Ultra-readable high-contrast Path of Exile / Diablo IV dark fantasy combat telegraph style.
```

### P6.24 [🔥 MOCNY MODEL] — Statusy Taktyczne na Wrogach (`status_overlays_sheet.png`)
```text
Dimensions: 768x384 px (6x3 grid: 6 columns x 3 rows of equal 128x128 square frames, pure solid #000000 black background).
6x3 grid enemy combat status VFX sprite sheet (6 columns by 3 rows of equal 128x128 square frames, total 768x384, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Enemy Status Overlays (seamless 6-frame loops):
Row 0 (Exposed / Parried Vulnerability): blazing golden-amber shattered-shield target sigil ring spinning sharply to signal +50% vulnerability.
Row 1 (Stunned Halo): orbiting golden-white four-pointed dizzy stars and glowing impact sparks circling smoothly in a tight flat oval halo above an enemy's head.
Row 2 (Shocked / Cursed Crackles): jagged electric yellow-cyan lightning arcs and amethyst curse-rune wisps snapping erratically around a clear center.
Crisp Path of Exile hand-painted VFX, identically centered in all 18 cells.
```

### P6.25 [🔥 MOCNY MODEL] — Animowana Kuźnia Ignisa (`ignis_forge_sheet.png`)
```text
Dimensions: 1152x192 px (6x1 horizontal strip, 6 equal 192x192 square frames, fully transparent PNG background).
Using the exact forge silhouette, proportions and colors from the attached reference, animate it into a horizontal 6-frame dark fantasy hideout station sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down isometric ARPG Blacksmith Ignis's Gothic Runic Forge and heavy iron anvil: roaring molten-orange furnace mouth, pumping leather bellows, red-hot glowing rune sword resting on the anvil, and rising showers of bright amber sparks and warm firelight flickering across 6 seamless looping frames. Crisp Diablo II / Path of Exile hand-painted dark fantasy style, anchored near bottom center in every cell.
```
- **Reference:** `img/props/ignis_forge.png`

### P6.26 [⚡ SŁABSZY MODEL OK] — Animowana Tablica Zleceń (`contract_board_sheet.png`)
```text
Dimensions: 1152x192 px (6x1 horizontal strip, 6 equal 192x192 square frames, fully transparent PNG background).
Using the exact wooden board silhouette and style from the attached reference, animate it into a horizontal 6-frame dark fantasy hideout station sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down isometric ARPG Gothic Oak Bounty Contract Board standing on dark iron-bound posts: tattered parchment wanted posters pinned with crimson wax seals fluttering gently in the breeze, topped by a small wrought-iron sanctuary lantern swaying softly with a warm golden flickering glow across 6 seamless looping frames. Crisp Path of Exile / Diablo II hand-painted style, anchored near bottom center.
```
- **Reference:** `img/props/contract_board.png`

### P6.27 [⚡ SŁABSZY MODEL OK] — Animowany Stojak Broni (`weapon_rack_sheet.png`)
```text
Dimensions: 1152x192 px (6x1 horizontal strip, 6 equal 192x192 square frames, fully transparent PNG background).
Using the exact weapon rack silhouette and style from the attached reference, animate it into a horizontal 6-frame dark fantasy hideout station sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down isometric ARPG Gothic Armory Weapon Rack made of dark oak and wrought iron displaying five iconic hero weapons side by side (broad sword, war bow, twin daggers, heavy warhammer, crystal elemental staff): a gentle shimmering golden-cyan runic sheen glides smoothly across the weapon blades and staff crystal across 6 seamless looping frames. Crisp Diablo II / Path of Exile hand-painted style, anchored near bottom center.
```
- **Reference:** `img/props/weapon_rack.png`

### P6.28 [⚡ SŁABSZY MODEL OK] — Animowany Wóz Kupca Zdzisława (`vendor_cart_sheet.png`)
```text
Dimensions: 1152x192 px (6x1 horizontal strip, 6 equal 192x192 square frames, fully transparent PNG background).
Using the exact merchant cart silhouette and colors from the attached reference, animate it into a horizontal 6-frame dark fantasy hideout prop sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down isometric ARPG Traveling Merchant's Wooden Treasure Cart with tattered burgundy canopy, overflowing chest of gold coins, potion bottles and mysterious reliquaries: a brass lantern hanging from the front beam sways gently while tiny golden glints twinkle off the coins and potion glass across 6 seamless looping frames. Crisp Path of Exile / Diablo II hand-painted style, anchored near bottom center.
```
- **Reference:** `img/props/vendor_cart.png`

### P6.29 [🔥 MOCNY MODEL] — Fizyczny Postument Urządzenia do Map (`map_device_pedestal_sheet.png`)
```text
Dimensions: 1152x192 px (6x1 horizontal strip, 6 equal 192x192 square frames, fully transparent PNG background).
Horizontal 6-frame animated dark fantasy hideout station sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down isometric ARPG Map Device Astrolabe Pedestal (Path of Exile Atlas Map Device style): an ornate circular dark-obsidian and gilded-brass stone altar console supporting interlocking spinning golden brass astrolabe rings and a levitating glowing azure-gold atlas compass crystal turning smoothly with arcane dust motes across 6 seamless looping frames. Crisp Path of Exile hand-painted style, anchored near bottom center.
```
- **Reference (opcjonalnie — spójny styl mosiądzu Astrolabium):** `img/ui/v3/astrolabe_outer.png`, `img/ui/v3/astrolabe_inner.png`

### P6.30 [⚡ SŁABSZY MODEL OK] — Animowany Kryształ Pędu & Obelisk Burzy (`arena_shrines_sheet.png`)
```text
Dimensions: 1152x384 px (6x2 grid: 6 columns x 2 rows of equal 192x192 square frames, fully transparent PNG background).
Using the exact designs from the two attached prop references, animate them into a 6x2 grid dark fantasy arena prop sprite sheet (6 columns by 2 rows of equal 192x192 square frames, total 1152x384, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down ARPG Interactive Arena Objects (seamless 6-frame loops, anchored near bottom center):
Top row (Row 0, Frames 1-6): Haste Crystal — levitating faceted electric-cyan and white wind-crystal shard hovering above a dark mossy rune plinth, rotating and shedding swift turquoise speed sparks.
Bottom row (Row 1, Frames 1-6): Storm Obelisk — tall carved blackened-granite gothic thunder obelisk wrapped in bronze lightning coils with a blazing golden-blue ball of crackling lightning flaring brightly at its spire tip.
Crisp Diablo II / Path of Exile hand-painted dark fantasy style.
```
- **Reference:** `img/props/haste_crystal.png`
- **Reference:** `img/props/storm_obelisk.png`

### P6.31 [⚡ SŁABSZY MODEL OK] — Animowane Bliźniacze Kapliczki: Furia vs Bastion (`twin_shrine_sheet.png`)
```text
Dimensions: 1152x384 px (6x2 grid: 6 columns x 2 rows of equal 192x192 square frames, fully transparent PNG background).
Using the shrine aesthetic from the attached reference, create a 6x2 grid animated dark fantasy arena shrine sprite sheet (6 columns by 2 rows of equal 192x192 square frames, total 1152x384, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down isometric ARPG Twin Choice Shrines (seamless 6-frame loops, anchored near bottom center):
Top row (Row 0, Frames 1-6): Shrine of Fury — dark gothic stone war-altar crowned with crossed flaming crimson-gold greatswords and roaring scarlet battle-fire rising upward.
Bottom row (Row 1, Frames 1-6): Shrine of Bastion — ancient cathedral marble sanctuary shrine crowned with a glowing sapphire-and-gold angel shield sigil radiating serene protective azure light motes.
Crisp Diablo II / Path of Exile hand-painted style.
```
- **Reference:** `img/props/twin_shrine.png`

### P6.32 [⚡ SŁABSZY MODEL OK] — Złota Wskazówka Sekundnika Złotej Kancelarii (`act2_clock_hand_sheet.png`)
```text
Dimensions: 1536x128 px (6x1 horizontal strip, 6 equal 256x128 frames, pure solid #000000 black background).
Horizontal 6-frame seamless looping beam/clock-hand VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down ARPG Celestial Clockwork Second-Hand Sweeping Beam pointing horizontally left-to-right: ornate filigree molten-gold astrolabe clock-hand lance glowing with shimmering golden time-sand wisps and faint chrono-blue energy ripples flowing cleanly along its gilded shaft across 6 smooth frames. High contrast Path of Exile dark baroque style, centered vertically.
```
- **Reference (opcjonalnie — spójny złoty barok Biomu 8):** `img/biomes/act2/chancery_marble_tile.png`

### P6.33 [🔥 MOCNY MODEL] — Arkusz 24 Malowanych Ikon Węzłów Drzewka (`skill_tree_icons_sheet.png`)
```text
Dimensions: 512x192 px (8x3 grid: 8 columns x 3 rows of equal 64x64 square icons, fully transparent PNG background).
8x3 grid RPG passive skill tree icon sheet (8 columns by 3 rows of equal 64x64 square icons, total 512x192, no borders, no frames, no grid lines, no text) on a fully transparent background. Crisp high-contrast Path of Exile / Diablo II hand-painted dark fantasy gothic gold-and-jewel RPG emblem icons (each centered cleanly in its 64x64 cell):
Row 0 (left to right): 1 steel broadsword, 2 gothic kite shield, 3 hunter war bow, 4 crossed assassin daggers, 5 heavy two-handed warhammer, 6 crystal arcane staff, 7 glowing crimson critical starburst eye, 8 winged golden swift boot.
Row 1 (left to right): 9 blazing orange flame, 10 faceted cyan snowflake crystal, 11 electric yellow lightning bolt, 12 glowing emerald venom drop & fang, 13 ruby crimson blood drop, 14 iridescent elemental prism diamond, 15 glowing violet arcane grimoire rune, 16 radiant sapphire mana crystal.
Row 2 (left to right): 17 gothic ruby vitality heart, 18 forged iron plate breastplate, 19 glowing red-gold alchemist flask, 20 horned boss skull, 21 ornate royal golden keystone crown, 22 luminous eight-pointed origin rune star, 23 crimson-and-iron sealed padlock, 24 swirling elemental fusion vortex.
Consistent medieval dark-fantasy hand-painted style, bright readable silhouettes on dark backgrounds.
```
- **Reference (opcjonalnie — spójny styl z gniazdami Drzewka):** `img/ui/v3/skill_node_sockets_sheet.png`

### P6.34 [⚡ SŁABSZY MODEL OK] — Rozbłysk Odblokowania Węzła Drzewka (`skill_node_unlock_burst_sheet.png`)
```text
Dimensions: 1152x192 px (6x1 horizontal strip, 6 equal 192x192 square frames, pure solid #000000 black background).
Horizontal 6-frame UI unlock burst VFX sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy RPG Passive Skill Node Allocation Burst (Path of Exile style): Frame 1 sharp white-gold rune flash; Frames 2-4 ornate expanding filigree golden sunburst ring radiating crisp astral sparks and fiery gold flares; Frames 5-6 delicate drifting golden stardust ring fading smoothly away. High contrast hand-painted RPG UI VFX, centered identically in every cell.
```

### P6.35 [⚡ SŁABSZY MODEL OK] — Gotyckie Tło Konstelacji Drzewka (`skill_tree_constellation_bg.png`)
```text
Dimensions: 1024x1024 px (1:1 single full-opacity dark backdrop image).
1024x1024 square dark fantasy gothic astronomical parchment-and-obsidian constellation backdrop (no text, no UI buttons, no bright foreground objects). Path of Exile passive skill tree background aesthetic: deep midnight obsidian-indigo stone cosmos subtly inlaid with ultra-dark antique bronze astrolabe rings, faint celestial compass roses, ancient tarnished brass zodiac filigree arcs and very subtle deep-nebula twilight mist. Very low contrast dark value range (10%-25% brightness) specifically engineered so bright golden skill nodes and glowing path lines remain 100% crisp and readable on top.
```

---

## 🌟 P7 — 5 Nowych 4. Stylów Broni (`10 plików`: `P7.1–P7.10`)

### P7.1 [⚡ SŁABSZY MODEL OK] — Miecz #4 (Flicker Strike): Smuga Błysku Teleportu (`sword_flicker_dash_sheet.png`)
```text
Dimensions: 1536x128 px (6x1 horizontal strip, 6 equal 256x128 frames, pure solid #000000 black background).
Horizontal 6-frame dash-slash VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Sword Flicker Strike instant teleport-slash streak shooting horizontally left-to-right: razor-sharp blinding silver-white steel blade ribbon wrapped in crimson blood-lightning arcs and trailing golden afterimage sparks exploding across the full width from Frame 1 flash to Frame 6 dissipating wake. High contrast Path of Exile VFX, centered vertically.
```
- **Reference (opcjonalnie — spójna paleta stali i karmazynu):** `img/vfx/v3/sword_cyclone_sheet.png`

### P7.2 [⚡ SŁABSZY MODEL OK] — Miecz #4 (Flicker Strike): Krzyżowe Rozcięcie (`sword_flicker_cross_sheet.png`)
```text
Dimensions: 1536x256 px (6x1 horizontal strip, 6 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 6-frame finisher VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Flicker Strike 3rd-Jump Cross-Slash Finisher: colossal symmetrical blazing silver-and-crimson four-way steel cross cut tearing open at center with explosive golden-white anime-gothic sword-shockwave rings and flying sparks across 6 crisp frames. High contrast Path of Exile VFX, centered in every cell.
```

### P7.3 [🔥 MOCNY MODEL] — Łuk #4 (Balisty): Runiczna Wieżyczka Balistyczna (`bow_turret_ballista_sheet.png`)
```text
Dimensions: 1152x192 px (6x1 horizontal strip, 6 equal 192x192 square frames, fully transparent PNG background, facing RIGHT).
Horizontal 6-frame animated dark fantasy deployable turret sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 6 frames face RIGHT in 3/4 top-down 2.5D RPG perspective: Runic Siege Ballista Turret (Path of Exile Siege Ballista Totem style) built from dark oak, forged iron-and-gold limbs and a glowing emerald-amber arcane bowstring mounted on a sturdy tripod pedestal. Frames 1-2 sturdy ready stance with glowing emerald bolt loaded; Frame 3 tense full-draw charging golden rune sparks; Frame 4 explosive recoil firing forward with bright lime-gold muzzle flash; Frames 5-6 smooth mechanical reload back to ready stance. Crisp Path of Exile / Diablo II hand-painted style, anchored near bottom center.
```

### P7.4 [⚡ SŁABSZY MODEL OK] — Łuk #4 (Balisty): Bełt Salwy Zaporowej (`bow_turret_shot_sheet.png`)
```text
Dimensions: 1536x128 px (6x1 horizontal strip, 6 equal 256x128 frames, pure solid #000000 black background).
Horizontal 6-frame looping projectile VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Runic Ballista Turret Bolt flying horizontally left-to-right: heavy glowing emerald-and-gold feathered siege dart wrapped in spiralling turquoise rune rings and razor wind sparks streaking cleanly rightward across 6 smooth frames. High contrast Path of Exile VFX, centered vertically.
```

### P7.5 [⚡ SŁABSZY MODEL OK] — Sztylety #4 (Krwawa Nić): Wbity Sztylet Kotwiczący (`dagger_embedded_blade_sheet.png`)
```text
Dimensions: 768x128 px (6x1 horizontal strip, 6 equal 128x128 square frames, pure solid #000000 black background).
Horizontal 6-frame looping mark VFX sprite sheet (6 equal 128x128 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Embedded Shadow-Blood Dagger Mark: a curved razor-sharp spectral crimson-and-violet assassin dagger impaled diagonally downward, vibrating menacingly with a pulsing dark-ruby harvest rune ring and dripping glowing scarlet energy wisps across 6 seamless frames. High contrast Path of Exile VFX, centered in every cell.
```

### P7.6 [⚡ SŁABSZY MODEL OK] — Sztylety #4 (Krwawa Nić): Eksplozja Wyrwania Ostrzy (`dagger_rend_pull_sheet.png`)
```text
Dimensions: 1536x256 px (6x1 horizontal strip, 6 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 6-frame detonation VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Sanguine Rend Blade-Rip Explosion: Frame 1 violent converging scarlet-violet shadow threads snapping taut; Frames 2-4 brutal radial eruption of crimson blood-mist blades, shimmering amethyst dagger-shards and razor shockwave rings ripping outward; Frames 5-6 drifting crimson embers and fading shadow smoke. High contrast Path of Exile VFX, centered in every cell.
```

### P7.7 [🔥 MOCNY MODEL] — Młot #4 (Spirala): Wirujący Młot Grawitacji (`hammer_orbital_throw_sheet.png`)
```text
Dimensions: 1536x256 px (6x1 horizontal strip, 6 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 6-frame seamless spinning projectile VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down ARPG Thrown Orbital Forge Warhammer (Diablo II Blessed Hammer / Thor Mjolnir Spiral style): a massive white-hot molten-gold and blackened-iron warhammer spinning violently 360 degrees inside a blazing circular ring of volcanic lava fire, glowing forge sparks and gravity wind-streaks, rotating cleanly 60 degrees clockwise per frame for a seamless 360-degree spin loop. High contrast Diablo II / Path of Exile VFX, centered identically in every cell.
```

### P7.8 [⚡ SŁABSZY MODEL OK] — Młot #4 (Spirala): Eksplozja Złapania Młota (`hammer_catch_burst_sheet.png`)
```text
Dimensions: 1536x256 px (6x1 horizontal strip, 6 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 6-frame shockwave VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Titan Forge Catch Nova: Frame 1 incandescent white-gold impact flash; Frames 2-4 wide circular wave of molten-orange magma flames, forged golden rune rings and showering anvil embers expanding smoothly around a clear center; Frames 5-6 glowing heat ripples fading away. High contrast Path of Exile VFX, centered in every cell.
```

### P7.9 [🔥 MOCNY MODEL] — Kostur #4 (Czarna Dziura): Wirująca Osobliwość (`staff_singularity_loop_sheet.png`)
```text
Dimensions: 2048x256 px (8x1 horizontal strip, 8 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 8-frame seamless looping cosmic vortex VFX sprite sheet (8 equal 256x256 square frames side by side in 1 horizontal row, 8x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Arcane Black Hole Singularity (Diablo III Wizard Black Hole / Path of Exile Void Sphere style): pitch-black event horizon core ringed by a blindingly bright swirling accretion disk of deep-violet, electric-magenta and pale-cyan starlight plasma pulling inward spiralling gravity streams and cosmic stardust across 8 ultra-smooth 45-degree-rotated seamless frames. High contrast hand-painted Path of Exile VFX, centered identically in every cell.
```
- **Reference (opcjonalnie — spójna kosmiczna paleta Kostura):** `img/vfx/v3/staff_supernova_beam_sheet.png`

### P7.10 [🔥 MOCNY MODEL] — Kostur #4 (Czarna Dziura): Kolaps Kwantowy (`staff_singularity_collapse_sheet.png`)
```text
Dimensions: 2048x256 px (8x1 horizontal strip, 8 equal 256x256 square frames, pure solid #000000 black background).
Horizontal 8-frame ultimate implosion-explosion VFX sprite sheet (8 equal 256x256 square frames side by side in 1 horizontal row, 8x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down ARPG Black Hole Quantum Collapse Finisher: Frames 1-2 violent inward gravitational crush pulling neon-violet lightning into a tiny blinding white pinpoint; Frames 3-5 cataclysmic radial cosmic supernova shockwave ring of ultraviolet plasma, shattered starlight shards and electric cyan ripples exploding across the entire cell; Frames 6-8 vast fading nebula ring and drifting starlight embers. High contrast Path of Exile VFX, centered identically in every cell.
```
- **Reference (opcjonalnie):** `img/vfx/v3/staff_supernova_beam_sheet.png`
