# Master Priorytet Generowania Grafik i Audio (`docs/ASSET_PROMPTS_TODO.md`)

> [!IMPORTANT]
> **Jedna wspólna kolejka priorytetów dla Ciebie i Agenta AI (Nano Banana 3 + zewnętrzne generatory).**
> - **Status Nano Banana 3 (2026-12-28):** Quota wyczerpana (`429 RESOURCE_EXHAUSTED`, automatyczny reset ok. **`2026-12-30 21:12 CET`**).
> - **Stan w grze dziś:** Wszystkie 3 nowe lokacje Aktu II (`scripts/modules/horde_act2_biomes.js`) oraz ciągła **Wiązka Supernowej** działają już w 100% grywalnie na czystych placeholderach 60 FPS (`0 shadowBlur`, `0 404`).
> - Po wygenerowaniu dowolnego pliku z poniższej listy wystarczy zapisać go pod dokładną ścieżką docelową i odhaczyć `[x]` (oraz w `scripts/modules/horde_act2_biomes.js` → `ACT2_ASSET_SWAP_LIST` / `scripts/content_catalog.js` → `V070_ASSETS` zmienić `needsNanoBanana: false`).

---

## Zasady Spójności Stylu (wspólne dla wszystkich grafik)
- **Styl gry:** *Dark Fantasy Gothic Pixel-Art / Hand-Painted 2.5D Action-ARPG* (klimat Diablo II / Path of Exile, wysoki kontrast, bogate złoto, obsydian, żywe kolory żywiołów).
- **Bohater (ZAWSZE ten sam projekt!):** niewielka krępa sylwetka w **zielonym kapturze z ciemną peleryną**, **żółta twarz z dużymi, wyrazistymi białymi oczami bez źrenic**, ciemna skórzana tunika z pasem.
- **Tło dla VFX additive (`6×1` / `8×1`):** idealnie jednolite, głębokie czarne tło **`#000000`** (silnik nakłada je z `globalCompositeOperation = "lighter"`, więc czerń staje się w 100% przezroczysta!).
- **Tło dla postaci, propów, wysp, mostów i ikon:** **przezroczyste PNG (RGBA)** bez ramek, bez napisów, bez linii siatki.
- **Tło dla panoram aren (`1920×1080`):** pełny widok **top-down 2.5D (~45°)** bez postaci i UI, ciemniejsza otchłań pod spodem, żeby platformy i mosty miały maksymalną czytelność w walce.

---

## Przegląd Kolejki Priorytetów (`P0 → P4`)

| Priorytet | Paczka | Liczba plików | Wpływ na grę (dlaczego w tej kolejności?) |
|---|---|---:|---|
| **🔥 P0** | Dokończenie Rdzenia `v0.9.5/v0.9.6` | **3** | Zamyka ostatni brak Partii 3 (`runic_mine_sheet`) + 2 flagowe efekty walki (ciągła **Wiązka Supernowej** Disintegrate i **Wir Ostrzy** Cyclone). |
| **🗺️ P1** | **Architektura 3 Nowych Lokacji Aktu II** | **9** | Największy skok „WOW”: zamienia placeholdery wysp, mostów, lodowych szczelin, pryzmatów, tarczy zegara i klepsydr w prawdziwy Dark Fantasy art! |
| **👑 P2** | **3 Wielofazowi Bossowie Aktu II** | **3** | Książę Boruta, Marzanna i Arcyzegarmistrz Kronos — ikoniczne finały nowych aren. |
| **👾 P3** | **15 Mobów + 6 Unikatów Bossów + 3 BGM** | **24** | Pełna tożsamość fauny, łupów i muzyki każdego z 3 nowych biomów. |
| **✨ P4** | **Szlif v0.9.6 (reszta VFX Stylów + Klejnoty + Hero Run)** | **14** | Reszta arkuszy VFX z Drzewka 2.0, opcjonalne ikony bazowe klejnotów i upgrade rzędów 3–4 biegu bohatera. |

---

## 🔥 PRIORYTET P0 — Szybkie Dokończenie Rdzenia (`3 pliki`, najwyższy zwrot na 1 grafikę)

### [ ] P0.1 — Runiczna Mina (`img/vfx/v3/runic_mine_sheet.png`)
- **Wymiary / Siatka:** `1152×192 px` (`6×1`, czarne tło `#000000` pod additive)
- **Podpięcie:** `ContentCatalog.V070_ASSETS.vfx.runic_mine`
- **Prompt 1:1:**
```text
Horizontal 6-frame VFX sprite sheet (6 equal square frames side by side in 1 single horizontal row, 6x1 grid, no borders, no grid lines, no text) on a pure solid pitch-black #000000 background for additive blending. Dark Fantasy Gothic 2.5D top-down isometric ARPG spell effect: an Armed Runic Mine floor trap seen at a 45-degree oval perspective. Frame 1: dormant dark-iron octagonal rune seal with faint cyan glyphs. Frame 2: cyan and molten-gold runes igniting brighter with tiny upward magic sparks. Frame 3: glowing turquoise-gold core pulsing with sharp outer arcane spikes. Frame 4: peak armed state, blazing cyan-amber circular rune ring radiating electric wisps. Frame 5: critical hot white-gold center flashing bright right before detonation. Frame 6: smooth rhythmic cooldown transition back toward frame 1. Crisp Diablo II / Path of Exile hand-painted dark fantasy pixel-art aesthetic, high contrast, perfectly centered identically in each of the 6 cells.
```

### [ ] P0.2 — Ciągła Wiązka Supernowej / Disintegrate (`img/vfx/v3/staff_supernova_beam_sheet.png`)
- **Wymiary / Siatka:** `1536×128 px` (`6×1` poziomych klatek `256×128`, czarne tło `#000000` pod additive)
- **Podpięcie:** `drawSupernovaChannelBeam` w `scripts/modules/horde_renderer.js`
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping beam VFX sprite sheet (6 equal 2:1 rectangular frames side by side in 1 row, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy ARPG continuous channeling Disintegrate arcane supernova beam shooting horizontally left-to-right (Diablo 3 Wizard Disintegrate style): blazing white-gold incandescent laser core wrapped tightly in twin twisting magenta-violet plasma helixes, crackling starlight sparks and pulsing energy waves flowing smoothly rightward across all 6 frames. High contrast hand-painted dark fantasy RPG magic VFX.
```

### [ ] P0.3 — Wir Ostrzy / Cyclone 360° (`img/vfx/v3/sword_cyclone_sheet.png`)
- **Wymiary / Siatka:** `1536×256 px` (`6×1`, czarne tło `#000000` pod additive)
- **Podpięcie:** `scripts/modules/horde_renderer.js`
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping VFX sprite sheet (6 equal square frames side by side in 1 row, no borders, no grid lines, no text) on pure solid pitch-black #000000 background. Dark Fantasy 2.5D top-down oval perspective whirlwind sword cyclone attack (Path of Exile Cyclone style): razor-sharp glowing white-silver steel crescent slash ribbons mixed with crimson blood streaks and golden sparks spinning violently 360 degrees in a wide flat elliptical vortex ring with an empty center for the hero. Each frame rotates smoothly 60 degrees clockwise for a seamless 360-degree spin loop. Crisp hand-painted dark fantasy RPG VFX, high contrast.
```

---

## 🗺️ PRIORYTET P1 — Architektura i Kafelki 3 Nowych Lokacji Aktu II (`9 plików`)

*(Każdy plik jest już zmapowany 1:1 w `scripts/modules/horde_act2_biomes.js` → `ACT2_ASSET_SWAP_LIST`!)*

### Biom 6: Topielisko Zarazy (`amber_plague_mire` — 5 Okrągłych Wysp + 8 Mostów)

#### [ ] P1.1 — Tło Otchłani Bagna (`img/biomes/act2/amber_plague_mire_bg.png`)
- **Wymiary:** `1920×1080 px` (pełne tło 2.5D top-down, bez postaci, bez UI)
- **Prompt 1:1:**
```text
Wide 16:9 top-down 2.5D isometric dark fantasy ARPG arena background (no characters, no UI, no platforms yet). Deep abyssal toxic swamp water beneath elevated islands: murky emerald-black bog liquid illuminated from below by glowing golden-amber submerged petrified tree roots, drifting bioluminescent green spore bubbles and swirling toxic lime mist wisps. High contrast Diablo II / Path of Exile hand-painted dark fantasy pixel-art aesthetic, moody dark background so bright wooden bridges and mossy islands pop cleanly on top.
```

#### [ ] P1.2 — Okrągła Wyspa Mchu i Bursztynu (`img/biomes/act2/mire_island_tile.png`)
- **Wymiary:** `1024×1024 px` (transparent PNG RGBA, widok top-down 2.5D)
- **Prompt 1:1:**
```text
Single circular elevated mossy swamp island platform seen from top-down 2.5D RPG perspective on a fully transparent background, no text, no characters. Ancient dark stone-and-mud circular bog islet covered in cracked mossy flagstones, glowing golden amber crystal veins, knotted dark tree roots clutching the rocky rim, subtle emerald lichens and shallow dark cliff edge underneath for depth. Crisp Path of Exile / Diablo II hand-painted dark fantasy game environment tile, centered, clean circular silhouette.
```

#### [ ] P1.3 — Segment Drewnianego Mostu + Kula Zarodników (`img/biomes/act2/mire_bridge_tile.png` & `img/biomes/act2/mire_spore_bulb_sheet.png`)
- **Most (`img/biomes/act2/mire_bridge_tile.png`):** `512×256 px` (transparent PNG, poziomy segment mostu do rotacji w silniku)
```text
Single horizontal medieval rotten-oak suspension wooden plank bridge segment seen from top-down 2.5D RPG perspective on a fully transparent background, no text, no water. Weathered dark wooden deck planks bound with rusted iron brackets, thick mossy rope railings along top and bottom edges, tiny glowing amber lantern posts at corners. Seamless horizontal bridge tile for dark fantasy ARPG, crisp hand-painted pixel-art style.
```
- **Kula Zarodników (`img/biomes/act2/mire_spore_bulb_sheet.png`):** `1152×192 px` (`6×1`, transparent PNG lub `#000000`)
```text
Horizontal 6-frame VFX prop sprite sheet (6 equal square frames side by side in 1 row, no borders, no text) on pure solid pitch-black #000000 background. Dark Fantasy 2.5D RPG interactive Toxic Spore Bulb mushroom sac: Frames 1-3 swollen glowing neon-lime and golden-amber fungal pod pulsing rhythmically with rising green spores; Frames 4-6 pressurized bursting spore pod erupting into a bright toxic emerald-gold cloud. High contrast hand-painted dark fantasy RPG style.
```

---

### Biom 7: Bastion Wiecznego Szronu (`eternal_frost_bastion` — 3 Płaskowyże + 2 Szczeliny + Pryzmaty)

#### [ ] P1.4 — Tło Szczelin Lodowca (`img/biomes/act2/eternal_frost_bastion_bg.png`)
- **Wymiary:** `1920×1080 px` (pełne tło 2.5D top-down, bez postaci, bez UI)
- **Prompt 1:1:**
```text
Wide 16:9 top-down 2.5D isometric dark fantasy ARPG arena background (no characters, no UI). Deep bottomless arctic glacier abyss beneath frozen stone plateaus: abyssal indigo-navy glacial chasm walls lined with colossal jagged translucent sapphire-blue ice spikes, faint turquoise aurora mist drifting through the depths, subtle snow flurries. Crisp Diablo II / Path of Exile hand-painted dark fantasy environment art, deep dark value range so bright icy plateaus and blazing warm braziers stand out clearly.
```

#### [ ] P1.5 — Płonący Koksownik Ciepła (`img/biomes/act2/frost_brazier_sheet.png`)
- **Wymiary:** `1152×192 px` (`6×1`, czarne tło `#000000` lub transparent PNG)
- **Prompt 1:1:**
```text
Horizontal 6-frame animated game prop sprite sheet (6 equal square frames side by side in 1 row, no borders, no text) on pure solid pitch-black #000000 background. Dark Fantasy 2.5D top-down RPG ornate wrought-iron northern sanctuary fire brazier standing on clawed feet: roaring golden-orange sacred fire blazing warmly upward across 6 smooth looping frames with swirling amber embers and radiating cozy warm light against icy frost. High contrast hand-painted dark fantasy RPG style.
```

#### [ ] P1.6 — Kryształowy Pryzmat Rozszczepienia (`img/biomes/act2/frost_prism_sheet.png`)
- **Wymiary:** `1152×192 px` (`6×1`, czarne tło `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame animated game prop sprite sheet (6 equal square frames side by side in 1 row, no borders, no text) on pure solid pitch-black #000000 background. Dark Fantasy 2.5D top-down RPG levitating tall hexagonal glacier Crystal Prism obelisk: translucent razor-faceted cyan-white ice diamond slowly pulsing and refracting bright rainbow-azure light glints and frosty refraction sparks across 6 seamless looping frames. High contrast Path of Exile hand-painted dark fantasy RPG VFX.
```

---

### Biom 8: Złota Kancelaria Czasu (`golden_chancery_of_time` — Tarcza Zegara + 4 Ramiona + Klepsydry)

#### [ ] P1.7 — Tło Przepaści Kół Zębatych (`img/biomes/act2/golden_chancery_bg.png`)
- **Wymiary:** `1920×1080 px` (pełne tło 2.5D top-down, bez postaci, bez UI)
- **Prompt 1:1:**
```text
Wide 16:9 top-down 2.5D isometric dark fantasy ARPG arena background (no characters, no UI). Colossal celestial Void Clockwork abyss beneath a floating clockface sanctuary: deep velvet obsidian-violet cosmic void filled with giant slowly interlocking tarnished brass and gilded bronze clockwork gears vanishing into darkness, subtle golden astrolabe star dust and warm shafts of amber light. High contrast Path of Exile / Diablo hand-painted dark fantasy gothic art, dark depths for high combat readability.
```

#### [ ] P1.8 — Grawerowana Tarcza Zegara (`img/biomes/act2/chancery_clockface_tile.png`)
- **Wymiary:** `1024×1024 px` (transparent PNG RGBA, widok top-down)
- **Prompt 1:1:**
```text
Single circular celestial gilded marble clockface sanctuary arena floor seen straight top-down 2.5D on a fully transparent background, no characters, no text UI. Dark polished obsidian-marble stone inlaid with ornate filigree golden brass astrolabe rings, twelve classic Roman numerals (I to XII) engraved cleanly around the outer perimeter rim, subtle arcane hourglass motifs and weathered bronze rivets. Crisp Path of Exile hand-painted dark fantasy environment art, clean circular edge.
```

#### [ ] P1.9 — Relikwiarz Klepsydry Czasu (`img/biomes/act2/chancery_hourglass_sheet.png`)
- **Wymiary:** `1152×192 px` (`6×1`, czarne tło `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame animated game prop sprite sheet (6 equal square frames side by side in 1 row, no borders, no text) on pure solid pitch-black #000000 background. Dark Fantasy 2.5D top-down RPG ornate gilded-brass Relic Hourglass floating on a dark marble pedestal: luminous liquid-gold time sand streaming smoothly between crystal bulbs across frames 1-4, then flipping with a dazzling golden-white temporal shockwave ring in frames 5-6. High contrast hand-painted dark fantasy RPG VFX.
```

---

## 👑 PRIORYTET P2 — 3 Wielofazowi Bossowie Aktu II (`3 pliki`)

*(Wszystkie Bossy: pojedynczy sprite high-detail `512×512 px`, transparent PNG RGBA, bez tła, bez napisów, skierowany lekko 3/4 w prawo, epicka czytelna sylwetka.)*

### [ ] P2.1 — Książę Boruta, Władca Zarodników (`img/enemies/act2/boss_boruta.png`)
- **Prompt 1:1:**
```text
Single dark fantasy 2.5D ARPG final boss character sprite on a fully transparent background, no text, no shadow box. Prince Boruta, Slavic Plague Nobleman turned Fungal Demon Lord: towering skeletal aristocrat draped in a tattered crimson-and-moss Polish kontusz coat fused with glowing golden-amber shelf mushrooms and twisted bog antlers crowned with bioluminescent lime spores, wielding a massive crooked plague-amber halberd dripping toxic venom. Crisp Diablo II / Path of Exile hand-painted dark fantasy pixel-art boss sprite, dramatic silhouette, high contrast.
```

### [ ] P2.2 — Marzanna, Królowa Bezczasowej Zimy (`img/enemies/act2/boss_marzanna.png`)
- **Prompt 1:1:**
```text
Single dark fantasy 2.5D ARPG final boss character sprite on a fully transparent background, no text, no shadow box. Marzanna, Slavic Goddess of Eternal Winter: regal towering ice-wraith queen floating slightly above the ground in a shattered sapphire-crystal gothic gown trimmed with white frost fur, wearing a jagged crown of glacial icicles and an eerie pale porcelain mask with glowing cyan eyes, holding a towering crystalline ice scythe radiating cold mist. Crisp Path of Exile / Diablo II hand-painted dark fantasy boss sprite, dramatic silhouette, high contrast.
```

### [ ] P2.3 — Arcyzegarmistrz Kronos (`img/enemies/act2/boss_kronos.png`)
- **Prompt 1:1:**
```text
Single dark fantasy 2.5D ARPG final boss character sprite on a fully transparent background, no text, no shadow box. Arch-Clockmaker Kronos, Celestial Time Sentinel: colossal four-armed gilded brass and obsidian-armor automaton magistrate with a glowing radiant golden astrolabe sun-clockface halo behind his hooded bronze helm, floating golden pendulum chains orbiting his shoulders, wielding twin massive ornate golden clock-hand greatswords. Crisp Path of Exile / Diablo II hand-painted dark fantasy boss sprite, dramatic silhouette, high contrast.
```

---

## 👾 PRIORYTET P3 — 15 Mobów + 6 Unikatów Bossów + 3 Ścieżki BGM (`24 pliki`)

### 3A. 15 Mobów Aktu II (`256×256 px`, transparent PNG, spójny styl 2.5D ARPG)
- **Topielisko Zarazy (`img/enemies/act2/`):**
  - `[ ] mire_toad.png` — *Ropucha Zarodnikowa* (wzdęta zielono-bursztynowa ropucha z pęcherzami zarodników)
  - `[ ] mire_leech.png` — *Pijawka Bagienna* (skrzydlaty krwiożerczy pasożyt z mackami)
  - `[ ] mire_alchemist.png` — *Alchemik Zarazy* (garbaty mnich w masce dziobowej z zielonym kociołkiem na plecach)
  - `[ ] mire_treant.png` — *Zgniły Drzewiec* (ciężki spróchniały golem z bursztynowym sercem w korze)
  - `[ ] mire_wisp.png` — *Błędny Ognik Torfowy* (latająca czaszka w zielono-złotej latarni bagiennej)
- **Bastion Wiecznego Szronu (`img/enemies/act2/`):**
  - `[ ] frost_hound.png` — *Ogar Szronu* (szybki krystaliczny wilk z lodowymi kolcami na grzbiecie)
  - `[ ] frost_valkyrie.png` — *Lodowa Walkiria* (uzbrojona w lodową włócznię i tarczę z szafiru)
  - `[ ] frost_golem.png` — *Kolos Lodowcowy* (masywny golem z niebieskiego lodu i runicznych łańcuchów)
  - `[ ] frost_banshee.png` — *Śnieżna Zjawa* (lewitująca upiorna płaczka otoczona wirującym śniegiem)
  - `[ ] frost_archer.png` — *Strzelec Soplowy* (szkieletowy łowca w futrze z krystalicznym łukiem)
- **Złota Kancelaria Czasu (`img/enemies/act2/`):**
  - `[ ] clock_automaton.png` — *Zębaty Wartownik* (mosiężny rycerz-automat z halabardą i kołem zębatym na plecach)
  - `[ ] clock_scribe.png` — *Skryba Chronologii* (lewitujący zakapturzony mag ze złotym zwojem i klepsydrą)
  - `[ ] clock_pendulum.png` — *Wahadłowy Zabójca* (smukły mechaniczny asasyn z ostrzami-wahadłami)
  - `[ ] clock_gargoyle.png` — *Pozłacany Gargulec* (obsydianowo-złoty posąg skrzydlaty o rubinowych oczach)
  - `[ ] clock_wraith.png` — *Widmo Minionej Godziny* (półprzezroczysty złoto-fioletowy cień z rzymskimi cyframi)

### 3B. 6 Unikatów Bossów Aktu II (`256×256 px`, transparent PNG, ikony ekwipunku)
- `[ ] img/items/act2/unique_boruta_kontusz.png` — *Kontusz Zarodników Boruty* (Zbroja)
- `[ ] img/items/act2/unique_boruta_halberd.png` — *Bursztynowy Tasak Błotny* (Broń)
- `[ ] img/items/act2/unique_marzanna_crown.png` — *Diadem Wiecznej Zimy* (Hełm)
- `[ ] img/items/act2/unique_marzanna_prism.png` — *Amulet Pryzmatu Marzanny* (Amulet)
- `[ ] img/items/act2/unique_kronos_ring.png` — *Sygnet Zatrzymanej Sekundy* (Pierścień)
- `[ ] img/items/act2/unique_kronos_blades.png` — *Wskazówki Arcyzegarmistrza* (Broń)

### 3C. 3 Autorskie Zapętlone Ścieżki BGM (`img/audio/bgm/`, `.wav` — ZERO legacy audio!)
- `[ ] img/audio/bgm/bgm_amber_plague_mire.wav` — mroczny słowiański folk-ambient (gęśle, niski bęben, bulgot bagien)
- `[ ] img/audio/bgm/bgm_eternal_frost_bastion.wav` — epicki północny chór + kryształowe dzwonki + lodowy wiatr
- `[ ] img/audio/bgm/bgm_golden_chancery.wav` — rytmiczne tykanie gigantycznego zegara + gotyckie organy + mosiężny gong

---

## ✨ PRIORYTET P4 — Szlif `v0.9.6` (Reszta Arkuszy VFX Stylów Broni + Klejnoty + Hero Run)

*(Wszystkie mają już płynny renderer 60 FPS; generować na końcu, gdy P0–P2 są gotowe!)*

### 4A. Pozostałe 10 Arkuszy VFX `6×1` Stylów Broni (`img/vfx/v3/`, czarne tło `#000000`)
- `[ ] dagger_shadow_clone_sheet.png` (`1536×256`) — Klon Cienia & Smuga Doskoku (Sztylety)
- `[ ] bow_arrow_rain_sheet.png` (`1536×256`) — Deszcz Strzał z Nieba (Łuk)
- `[ ] bow_ballista_bolt_sheet.png` (`1536×128`) — Bełt Balisty Oblężniczej (Łuk)
- `[ ] hammer_storm_arc_sheet.png` (`1536×128`) — Młot Burzy: Grube Łańcuchy Błyskawic (Młot)
- `[ ] sword_horizon_wave_sheet.png` (`1536×256`) — Fala Klingi Horyzontu (Miecz)
- `[ ] sword_riposte_judgment_sheet.png` (`1536×256`) — Sąd Riposty 360° (Miecz)
- `[ ] hammer_anvil_wave_sheet.png` (`1536×256`) — Kowadło Kolossa: Fala Sejsmiczna 360° (Młot)
- `[ ] dagger_fan_blade_sheet.png` (`768×128`) — Taniec Wachlarza: Wirujący Sztylet (Sztylety)
- `[ ] dagger_toxic_plague_sheet.png` (`1536×256`) — Toksyczna Plaga: Eksplozja Jadu (Sztylety)
- `[ ] staff_prism_comet_sheet.png` (`1536×128`) — Pryzmat Konwergencji: Trójkolorowa Kometa (Kostur)

### 4B. Opcjonalne Bazowe Ikony Klejnotów (`img/icons/gems/prototype/`, `256×256`, transparent PNG)
- `[ ] skill_crystal_frame.png` — Królewski Ośmiokątny Kryształ Zaklęcia ze złotą koroną
- `[ ] support_orb_frame.png` — Okrągły Srebrny Kamień Runiczny Wsparcia

### 4C. Upgrade Rzędów 3–4 Biegu Bohatera (`img/player/v3/hero_run_6f.png`, transparent PNG)
- `[ ]` Rząd 3 (`1680×280`, `6×1`): Bohater w zielonym kapturze z żółtą twarzą i białymi oczami biegnący z **Młotem Dwuręcznym**
- `[ ]` Rząd 4 (`1680×280`, `6×1`): Bohater w zielonym kapturze z żółtą twarzą i białymi oczami biegnący z **Kosturem Żywiołów**

---

## Jak podmienić gotowy plik w 1 minutę?
1. Zapisz plik PNG / WAV dokładnie pod ścieżką z listy powyżej (np. `img/biomes/act2/amber_plague_mire_bg.png`).
2. Odznacz `[x]` w tym pliku i napisz do agenta: *„podmień nowo wygenerowane assety z P0/P1”* — zaktualizujemy flagi `needsNanoBanana: false` w `scripts/modules/horde_act2_biomes.js` (`ACT2_ASSET_SWAP_LIST`) lub `scripts/content_catalog.js` (`V070_ASSETS`) i zweryfikujemy testami!
