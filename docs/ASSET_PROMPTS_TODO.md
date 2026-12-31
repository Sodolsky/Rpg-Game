# Master Katalog i Prompty Generowania Grafik & Audio (`docs/ASSET_PROMPTS_TODO.md`)

> [!IMPORTANT]
> **Pełna kolejka produkcyjna pod duże limity generowania (`v0.9.7+` + Akt II „Spadek po Lichwale”).**
> - **Status (2026-12-28):** Pełne limity generowania dostępne! Dokument jest w **100% dopasowany do rzeczywistego silnika renderującego** (`HordeRenderer` w `scripts/modules/horde_renderer.js` oraz `ACT2_MODULAR_KIT` w `scripts/modules/horde_act2_biomes.js`).
> - **Dlaczego poprzedni boss i moby miały 1 klatkę?** Stara skrócona wersja tego pliku prosiła o pojedynczy obrazek `512×512` / `256×256`. W rzeczywistym gameplayu silnik animuje:
>   - **Każdego Bossa** z **3 oddzielnych pasków poziomych**: `idle` (`4×1`), `attack` (`3×1`) oraz `special` (`3×1`) — dokładnie tak jak Bossowie Aktu I (`img/enemies/sheets/boss_ignis_*_sheet.png`).
>   - **Każdego Moba** z **1 paska poziomego `3×1` (`768×256`)**: Klatka 1 = Krok A / Idle, Klatka 2 = Krok B (pętla biegu `1↔2`), Klatka 3 = Atak / Strzał / **dla Turlacza (`roller`): wyśrodkowana zwinięta kula obracana w locie przez `ctx.rotate()`!**
> - **Prolog Wideo:** `[x] img/cutscenes/intro_piotrek.mp4` — **GOTOWE I WPIĘTE** w `scripts/modules/horde_story.js`!

---

## 1. Kontrakt Techniczny Silnika (Przeczytaj Przed Generowaniem!)

| Typ Assetu | Dokładne Wymiary & Siatka | Tło | Kierunek / Kotwica | Jak silnik (`HordeRenderer`) to animuje? |
|---|---|---|---|---|
| **Boss — Idle** (`*_idle_sheet.png`) | **`1536×384 px` (`4×1`)** — 4 równe kwadraty `384×384` w 1 poziomym rzędzie | **Transparent PNG (RGBA)** | **Patrzy w LEWO (`facesLeft: true`)**, stopy wyrównane przy dolnej krawędzi komórki | Pętla `6 FPS` (`frame = Math.floor(time * 6) % 4`). Silnik sam odbija lustrzanie w prawo. |
| **Boss — Attack** (`*_attack_sheet.png`) | **`1152×384 px` (`3×1`)** — 3 równe kwadraty `384×384` w 1 poziomym rzędzie | **Transparent PNG (RGBA)** | **Patrzy w LEWO (`facesLeft: true`)**, identyczna skala i kotwica stóp jak `idle` | Odtwarzane liniowo przez `0.56s`: Klatka 1 = zamach, Klatka 2 = cios/wyrzut, Klatka 3 = powrót. |
| **Boss — Special** (`*_special_sheet.png`) | **`1152×384 px` (`3×1`)** — 3 równe kwadraty `384×384` w 1 poziomym rzędzie | **Transparent PNG (RGBA)** | **Patrzy w LEWO (`facesLeft: true`)**, identyczna skala jak `idle` | Odtwarzane liniowo przez `0.85s` podczas super-ataku Fazy 2/3 Bossa. |
| **Mob (`*_sheet.png`)** | **`768×256 px` (`3×1`)** — 3 równe kwadraty `256×256` w 1 poziomym rzędzie | **Transparent PNG (RGBA)** | **Patrzy w LEWO (`facesLeft: true`)**, stopy wyrównane w K1 i K2 | K1+K2: pętla marszu (`6.5 FPS`), K3: atak/szarża/czar. **Dla roli `roller`: K3 to symetryczna kula na samym środku `256×256`!** |
| **VFX Addytywne (`*_sheet.png`)** | **`1536×256`**, **`1536×128`** lub **`1152×192`** (**`6×1`**, 6 równych klatek) | **Czysta czerń `#000000`** | Wyśrodkowane identycznie w każdej z 6 komórek (wiązki: poziomo lewo→prawo) | Silnik rysuje z `globalCompositeOperation = "lighter"`, więc `#000000` znika w 100%! |
| **Kafelki Terenu** | **`512×512 px`** (kwadrat 1:1, bezszwowy *seamless tile*) | Pełne krycie (bez ramki) | Widok top-down 2.5D (~45°) | Kafelkowane w nieskończoność przez `_fillTiledRect`. |
| **Mosty Modułowe** | **`512×256 px`** (poziomy segment 2:1, bezszwowy lewo↔prawo) | **Transparent PNG (RGBA)** | Idealnie poziomy (oś X), poręcze na górnej i dolnej krawędzi | Obracane i powtarzane 1:1 po wektorze kolizji każdego mostu (`ACT2_MODULAR_KIT`). |
| **Przeszkody / Klatki Jarvana** | Przeszkoda **`192×224 px`**, Segment Klatki **`128×160 px`** | **Transparent PNG (RGBA)** | Podstawa obiektu przy dolnej krawędzi, top-down 2.5D | Stawiane na arenie jako twarde filary i kręgi klatki Architektów Klatki. |
| **Unikaty / Portrety / Herby** | Unikat/Portret **`256×256 px`**, Herb Moda **`384×128` (`3×1`)** | **Transparent PNG (RGBA)** | Wyśrodkowane, zero tekstu, zero ramek UI | Wyświetlane w Ekwipunku, Dymkach PoE, Oknach Dialogowych i Astrolabium `[M]`. |

> [!TIP]
> **PRO-TIP 1 — Masz już wygenerowany 1-klatkowy obrazek Bossa lub Moba, który wygląda świetnie?**
> Nie wyrzucaj go! Wrzuć go do generatora jako **Image Reference (Character Reference)** i wklej poniższy prompt dla `idle_sheet (4×1)`, `attack_sheet (3×1)` oraz `special_sheet (3×1)` dopisując na początku:
> `Using the attached character design with 100% consistent proportions, colors, armor, silhouette, and art style, generate a horizontal sprite sheet...`
> Dzięki temu wszystkie 3 paski Bossa będą wyglądać jak jedna, spójna postać z tej samej gry!
>
> **PRO-TIP 2 — Jeśli Twój generator nie wspiera natywnego przezroczystego tła (RGBA):**
> Zamień w prompcie `on a fully transparent background` na `on a pure flat solid bright magenta #FF00FF chroma-key background with zero cast shadows on the background` (albo `#00FF00` jeśli postać ma różowe/fioletowe akcenty) — po wrzuceniu plików do repo agent AI jednym skryptem wytnie tło bez obwódek, wyrówna stopy w każdej klatce i przytnie idealnie co do piksela!

### Wspólne Zasady Stylu (obowiązują w 100% grafik)
- **Styl:** *Dark Fantasy Gothic Hand-Painted 2.5D Action-ARPG* (klimat **Diablo II / Path of Exile**, ostre sylwetki, mocne krawędzie świetlne, bogate złoto, obsydian, wyraziste kolory żywiołów, zero rozmytego 3D i zero napisów).
- **Bohater (ZAWSZE ten sam projekt!):** niewielka krępa sylwetka w **zielonym kapturze z ciemną peleryną**, **żółta twarz z dużymi, wyrazistymi białymi oczami bez źrenic**, ciemna skórzana tunika z pasem.
- **Zero linii siatki i numerów:** w żadnym arkuszu nie może być ramek, linii dzielących komórki, cieni pod stopami ani podpisów.

---

## 2. Przegląd Pełnej Kolejki Produkcyjnej (`P0 → P7` — łącznie 133 pliki)

| Priorytet | Paczka | Liczba plików | Wpływ na gameplay (dlaczego w tej kolejności?) |
|---|---|---:|---|
| **🔥 P0** | Dokończenie Rdzenia Walki `v0.9.5 / v0.9.6` | **3 / 3 ✅** | **100% GOTOWE I WPIĘTE!** (`runic_mine_sheet`, ciągła **Wiązka Supernowej** Disintegrate i **Wir Ostrzy** Cyclone). |
| **🗺️ P1** | **Areny Aktu II: Klocki Modułowe (13) + Przeszkody & Klatki Jarvana (9)** | **22 / 22 ✅** | **100% GOTOWE I WPIĘTE!** Wszystkie 3 areny Aktu II kafelkują się z modułowych klocków PNG + wszystkie propy (Bulwy, Koksowniki, Pryzmaty, Klepsydry) + przeszkody + klatki Jarvana. |
| **👑 P2** | **3 Wielofazowi Bossowie Aktu II (3×3 paski = 9) + Boss VFX (6) + Trofea (1)** | **16 / 16 ✅** | **100% GOTOWE NA DYSKU!** Boruta (3/3) + Marzanna (3/3) wpięte, Kronos (3/3) + 6 VFX faz + Trofea Aktu II zweryfikowane i zainstalowane. |
| **👾 P3** | **15 Animowanych Mobów Aktu II (`3×1`) + 6 Unikatów + 1 Arkusz Herbów Modów + 3 BGM** | **25 / 25 ✅** | **100% GOTOWE NA DYSKU!** 15/15 mobów Aktu II (`3×1`), 6/6 unikatów bossów, herby modów i wszystkie 3 autorskie ścieżki BGM (`P3.23–P3.25`). |
| **✨ P4** | **Szlif `v0.9.6` (10 VFX Stylów Broni + 2 Ramki Klejnotów + 2 Rzędy Hero Run)** | **14 / 14 ✅** | **100% GOTOWE NA DYSKU!** Wszystkie 10 VFX Stylów Broni + obie ramki klejnotów (`P4.11–P4.12`) + rzędy 3–4 scalone w `hero_run_6f.png`. |
| **🎭 P5** | **Fabuła & Dialogi: 8 Portretów Postaci (+ Cutscenki Wideo)** | **8 / 8 ✅** | **100% GOTOWE NA DYSKU!** Wszystkie 8 portretów dialogowych (`img/portraits/portrait_*.png`) gotowe do wpięcia w `horde_story.js`. |
| **🧹 P6** | **Pełny Audyt „Zero Geometrii” (Likwidacja Wszystkich Pozostałych Placeholderów `ctx.*` + Drzewko UI)** | **35 / 35 ✅** | **100% GOTOWE NA DYSKU!** Wszystkie 35 arkuszy PNG „Zero Geometrii” (ataki broni, kopuły, promienie, telegrafy, eventy, stacje Kryjówki, Drzewko UI). |
| **🌟 P7** | **Plan: 5 Nowych Game-Changing Stylów Broni (4. Styl dla każdej z 5 broni)** | **10 / 10 ✅** | **100% GOTOWE NA DYSKU!** Wszystkie 10 arkuszy PNG (`6×1`/`8×1`) dla 5 nowych 4. Stylów Broni zweryfikowane i zainstalowane. |

---

## 🔥 PRIORYTET P0 — Dokończenie Rdzenia Walki `v0.9.5 / v0.9.6` (`3 pliki`)

### [x] P0.1 — Runiczna Mina (`img/vfx/v3/runic_mine_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary / Siatka:** `1152×192 px` (`6×1`, 6 kwadratów `192×192`, czarne tło `#000000` pod additive)
- **Podpięcie:** `ContentCatalog.V070_ASSETS.vfx.runic_mine_sheet` (`scripts/modules/horde_spell_entities.js`)
- **Prompt 1:1:**
```text
Horizontal 6-frame VFX sprite sheet (6 equal 192x192 square frames side by side in 1 single horizontal row, 6x1 grid, no borders, no grid lines, no text) on a pure solid pitch-black #000000 background for additive blending. Dark Fantasy Gothic 2.5D top-down isometric ARPG spell effect: an Armed Runic Mine floor trap seen at a 45-degree oval perspective. Frame 1: dormant dark-iron octagonal rune seal with faint cyan glyphs. Frame 2: cyan and molten-gold runes igniting brighter with tiny upward magic sparks. Frame 3: glowing turquoise-gold core pulsing with sharp outer arcane spikes. Frame 4: peak armed state, blazing cyan-amber circular rune ring radiating electric wisps. Frame 5: critical hot white-gold center flashing bright right before detonation. Frame 6: smooth rhythmic cooldown transition back toward frame 1. Crisp Diablo II / Path of Exile hand-painted dark fantasy pixel-art aesthetic, high contrast, perfectly centered identically in each of the 6 cells.
```

### [x] P0.2 — Ciągła Wiązka Supernowej / Disintegrate (`img/vfx/v3/staff_supernova_beam_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary / Siatka:** `1536×128 px` (`6×1`, 6 poziomych klatek `256×128`, czarne tło `#000000` pod additive)
- **Podpięcie:** `drawSupernovaChannelBeam` w `scripts/modules/horde_renderer.js`
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping beam VFX sprite sheet (6 equal 256x128 rectangular 2:1 frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy ARPG continuous channeling Disintegrate arcane supernova beam shooting straight horizontally left-to-right across the full width of each cell (Diablo 3 Wizard Disintegrate style): blazing white-gold incandescent laser core wrapped tightly in twin twisting magenta-violet plasma helixes, crackling starlight sparks and pulsing energy waves flowing smoothly rightward across all 6 frames. High contrast hand-painted dark fantasy RPG magic VFX, centered vertically in every frame.
```

### [x] P0.3 — Wir Ostrzy / Cyclone 360° (`img/vfx/v3/sword_cyclone_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary / Siatka:** `1536×256 px` (`6×1`, 6 kwadratów `256×256`, czarne tło `#000000` pod additive)
- **Podpięcie:** `scripts/modules/horde_renderer.js` (klasa Miecza — Styl *Wir Ostrzy*)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective whirlwind sword cyclone attack (Path of Exile Cyclone style): razor-sharp glowing white-silver steel crescent slash ribbons mixed with crimson blood streaks and golden sparks spinning violently 360 degrees in a wide flat elliptical vortex ring with an empty center for the hero. Each frame rotates smoothly 60 degrees clockwise for a seamless 360-degree spin loop. Crisp hand-painted dark fantasy RPG VFX, high contrast, perfectly centered identically in all 6 frames.
```

---

## 🗺️ PRIORYTET P1 — Modułowe Klocki, Przeszkody i Klatki 3 Lokacji Aktu II (`22 pliki`)

> [!TIP]
> **Jak działają nowe areny Aktu II (`scripts/modules/horde_act2_biomes.js` → `ACT2_MODULAR_KIT`):**
> Każdy biom używa 3–4 kafelkowanych i obracalnych klocków terenu (zero rozjeżdżania się kolizji mostów!) + 1–2 animowanych propów interaktywnych (`6×1`) + 2 przeszkód areny (`192×224`) + 1 segmentu Klatki Jarvana (`128×160`) dla lokalnego Architekta Klatki!

### Biom 6: Topielisko Zarazy (`amber_plague_mire` — 7/7 plików ✅)

#### [x] P1.1 — Bezszwowy Kafelek Otchłani Bagna (`img/biomes/act2/mire_abyss_tile.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `512×512 px` (seamless tile 1:1, top-down 2.5D)
- **Prompt 1:1:**
```text
Seamless tileable 512x512 square top-down 2.5D dark fantasy ARPG liquid swamp abyss texture (no characters, no UI, no borders). Deep toxic emerald-black bog water with submerged glowing golden-amber petrified roots, faint bioluminescent lime spore bubbles, subtle cyan plasma oil slicks from a crashed UFO, and dark murky swirls. High contrast Diablo II / Path of Exile hand-painted dark fantasy game environment tile, dark value range so mossy islands and wooden bridges pop cleanly above it.
```

#### [x] P1.2 — Okrągła Wyspa Mchu i Bursztynu (`img/biomes/act2/mire_island_tile.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `512×512 px` (transparent PNG RGBA, widok top-down 2.5D — skalowalny klocek)
- **Prompt 1:1:**
```text
Single circular elevated mossy swamp island platform seen from top-down 2.5D RPG perspective on a fully transparent background, no text, no characters, no water outside the rim. Ancient dark stone-and-peat circular bog islet covered in cracked mossy flagstones, glowing golden amber crystal veins, knotted dark willow tree roots clutching the rocky edge, subtle emerald lichens and shallow dark cliff lip underneath for 2.5D depth. Crisp Path of Exile / Diablo II hand-painted dark fantasy game environment tile, centered, clean circular silhouette.
```

#### [x] P1.3 — Obracalny Segment Drewnianego Mostu (`img/biomes/act2/mire_bridge_segment.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `512×256 px` (transparent PNG RGBA, idealnie poziomy segment bezszwowy w osi X)
- **Prompt 1:1:**
```text
Single horizontal medieval rotten-oak wooden plank bridge segment seen straight top-down 2.5D RPG perspective on a fully transparent background, no text, no water, seamlessly tileable left-to-right. Weathered dark wooden deck planks bound with rusted iron brackets, thick mossy rope railings along top and bottom edges, tiny glowing amber lantern posts at corners. Crisp hand-painted dark fantasy ARPG modular bridge tile, fills full horizontal width cleanly.
```

#### [x] P1.4 — Bulwa Zarodnikowa (`img/biomes/act2/mire_spore_bulb_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `1152×192 px` (`6×1`, czarne tło `#000000` pod additive lub RGBA)
- **Gameplay:** Interaktywna pułapka na wyspach — gracz rozbija ją atakiem/pociskiem, wywołując chmurę Bursztynowej Zarazy (`190 px`, 2× Jad + Rozbicie Pancerza).
- **Prompt 1:1:**
```text
Horizontal 6-frame animated game prop sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background. Dark Fantasy 2.5D top-down RPG interactive Toxic Spore Bulb fungal sac rooted in dark moss: Frames 1-3 swollen glowing neon-lime and golden-amber mushroom pod pulsing and breathing rhythmically with rising green spores; Frames 4-6 pressurized glowing sac swelling to peak bright emerald-gold radiance with crackling spore mist vents. High contrast hand-painted Path of Exile / Diablo II dark fantasy style, identically centered in every frame.
```

#### [x] P1.5 — Przeszkoda Główna: Dębowy Pień Topieli (`img/props/v3/obstacle_mire_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `192×224 px` (transparent PNG RGBA, top-down 2.5D)
- **Gameplay:** Osłona przed Jęzorem Boruty i ściana do Ogłuszenia Rykoszetowego Turlacza (`mire_shell_roller`).
- **Prompt 1:1:**
```text
Single dark fantasy 2.5D top-down isometric ARPG arena obstacle prop on a fully transparent background, no text, no ground shadow box. Thick gnarled ancient petrified swamp oak tree stump covered in emerald moss, glowing golden-amber shelf mushrooms, twisted bog roots gripping the base, and dripping toxic slime. Solid chunky readable silhouette for combat cover, crisp Path of Exile / Diablo II hand-painted dark fantasy style, base anchored near bottom center.
```

#### [x] P1.6 — Przeszkoda Alternatywna: Omszała Kapliczka & Wrak UFO (`img/props/v3/obstacle_mire_alt.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `192×224 px` (transparent PNG RGBA, top-down 2.5D)
- **Prompt 1:1:**
```text
Single dark fantasy 2.5D top-down isometric ARPG arena obstacle prop on a fully transparent background, no text, no ground shadow box. Half-sunken mossy Slavic stone swamp shrine stone fused with a jagged smoking shard of metallic alien UFO hull leaking faint glowing cyan-emerald plasma and overgrown with glowing amber fungi. Solid readable combat pillar silhouette, crisp Path of Exile / Diablo II hand-painted style, base anchored near bottom center.
```

#### [x] P1.7 — Segment Klatki Jarvana: Wierzbowe Korzenie (`img/props/v3/cage_mire_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `128×160 px` (transparent PNG RGBA, top-down 2.5D)
- **Gameplay:** Stawiane w kręgu z bramą przez *Tkaczkę Korzeni* (`root_weaver`) — kruszą się od ciosów lub `[SPACJI]`.
- **Prompt 1:1:**
```text
Single narrow vertical dark fantasy 2.5D top-down ARPG destructible cage barrier pillar on a fully transparent background, no text. Tangled thorny dark-willow swamp roots erupting upward from bog mud, bound with glowing sickly neon-green fungal veins and sharp amber thorns. Compact upright wall segment silhouette matching Diablo II / Path of Exile hand-painted dark fantasy style, anchored at bottom center.
```

---

### Biom 7: Bastion Wiecznego Szronu (`eternal_frost_bastion` — 8/8 plików ✅)

#### [x] P1.8 — Bezszwowy Kafelek Szczeliny Lodowca (`img/biomes/act2/frost_chasm_tile.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `512×512 px` (seamless tile 1:1, top-down 2.5D)
- **Prompt 1:1:**
```text
Seamless tileable 512x512 square top-down 2.5D dark fantasy ARPG glacier abyss texture (no characters, no UI, no borders). Deep bottomless arctic indigo-navy ice chasm with dark jagged sapphire crevasses, faint turquoise polar aurora mist drifting far below and crisp dark value range so bright icy plateaus and blazing orange fire braziers pop clearly above it. Hand-painted Diablo II / Path of Exile dark fantasy environment tile.
```

#### [x] P1.9 — Bezszwowy Kafelek Lodowej Płyty (`img/biomes/act2/frost_plateau_tile.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `512×512 px` (seamless tile 1:1, top-down 2.5D)
- **Prompt 1:1:**
```text
Seamless tileable 512x512 square top-down 2.5D dark fantasy ARPG frozen fortress floor tile (no characters, no UI, no borders). Ancient slate-blue Nordic stone flagstones glazed with cracked translucent glacial ice, subtle carved pale-cyan frost runes and wind-swept snow drifts tucked into the stone seams. Crisp Path of Exile / Diablo II hand-painted dark fantasy environment texture.
```

#### [x] P1.10 — Obracalny Segment Mostu Lodowego (`img/biomes/act2/frost_bridge_segment.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `512×256 px` (transparent PNG RGBA, idealnie poziomy segment bezszwowy w osi X)
- **Prompt 1:1:**
```text
Single horizontal ancient Nordic glacial-ice and carved dark-stone bridge segment seen straight top-down 2.5D RPG perspective on a fully transparent background, no text, seamlessly tileable left-to-right. Frosted slate-blue stone slabs bridged by glowing pale-cyan crystal ribs, jagged ice-crystal parapet rails along top and bottom edges. Crisp Path of Exile hand-painted dark fantasy modular bridge tile, fills full horizontal width cleanly.
```

#### [x] P1.11 — Płonący Koksownik Ciepła (`img/biomes/act2/frost_brazier_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `1152×192 px` (`6×1`, czarne tło `#000000` pod additive lub RGBA)
- **Gameplay:** Chroni przed *Białym Szkwałem* i *Absolutnym Zerem* Marzanny, daje `+12% Kryta` i `+15% Reg. Many`!
- **Prompt 1:1:**
```text
Horizontal 6-frame animated game prop sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background. Dark Fantasy 2.5D top-down RPG ornate wrought-iron northern sanctuary fire brazier standing on clawed iron legs: roaring golden-orange sacred fire blazing warmly upward across 6 smooth seamless looping frames with swirling amber embers and radiating warm light contrast. High contrast hand-painted Path of Exile / Diablo II style, identically centered in every frame.
```

#### [x] P1.12 — Kryształowy Pryzmat Rozszczepienia (`img/biomes/act2/frost_prism_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `1152×192 px` (`6×1`, czarne tło `#000000` pod additive)
- **Gameplay:** Pociski gracza (i Snajpera/Marzanny) trafiające w Pryzmat rozszczepiają się na 2 odłamki `±32°` (`+15% DMG`)!
- **Prompt 1:1:**
```text
Horizontal 6-frame animated game prop sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down RPG levitating tall hexagonal glacier Crystal Prism obelisk: translucent razor-faceted cyan-white ice diamond slowly pulsing and refracting bright azure-violet prismatic light glints and frosty refraction sparks across 6 seamless looping frames. High contrast Path of Exile hand-painted dark fantasy RPG VFX, identically centered in every frame.
```

#### [x] P1.13 — Przeszkoda Główna: Zamarznięty Posąg Wojownika (`img/props/v3/obstacle_frost_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `192×224 px` (transparent PNG RGBA, top-down 2.5D)
- **Prompt 1:1:**
```text
Single dark fantasy 2.5D top-down isometric ARPG arena obstacle prop on a fully transparent background, no text, no shadow box. Ancient frosted Nordic warrior monolith statue encased in thick jagged translucent glacial ice, holding a snow-crusted rune shield, with sharp icicles hanging from its shoulders. Solid chunky readable silhouette for combat cover, crisp Path of Exile / Diablo II hand-painted style, base anchored at bottom center.
```

#### [x] P1.14 — Przeszkoda Alternatywna: Runiczny Obelisk Lodowca (`img/props/v3/obstacle_frost_alt.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `192×224 px` (transparent PNG RGBA, top-down 2.5D)
- **Prompt 1:1:**
```text
Single dark fantasy 2.5D top-down isometric ARPG arena obstacle prop on a fully transparent background, no text, no shadow box. Tall jagged dark-granite Nordic glacier obelisk etched with glowing ice-blue elder runes, wrapped in frozen iron chains and snowdrifts around its rocky base. Solid combat pillar silhouette, crisp Path of Exile / Diablo II hand-painted style, base anchored at bottom center.
```

#### [x] P1.15 — Segment Klatki Jarvana: Ostre Sople Lodu (`img/props/v3/cage_frost_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `128×160 px` (transparent PNG RGBA, top-down 2.5D)
- **Gameplay:** Pierścień Ostrych Sopli stawiany przez *Rzeźbiarza Szronu* (`frost_sculptor`).
- **Prompt 1:1:**
```text
Single narrow vertical dark fantasy 2.5D top-down ARPG destructible ice cage barrier pillar on a fully transparent background, no text. Cluster of razor-sharp crystalline sapphire-and-white icicle spires bursting upward from cracked glacial frost with a bright glowing cyan core. Compact upright wall segment silhouette matching Path of Exile / Diablo II hand-painted dark fantasy style, anchored at bottom center.
```

---

### Biom 8: Złota Kancelaria Czasu (`golden_chancery_of_time` — 7/7 plików ✅)

#### [x] P1.16 — Bezszwowy Kafelek Otchłani Kół Zębatych (`img/biomes/act2/chancery_gears_tile.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `512×512 px` (seamless tile 1:1, top-down 2.5D)
- **Prompt 1:1:**
```text
Seamless tileable 512x512 square top-down 2.5D dark fantasy ARPG celestial clockwork abyss texture (no characters, no UI, no borders). Deep velvet obsidian-indigo cloud void filled with interlocking tarnished brass and antique bronze clockwork gears vanishing into shadows, faint golden stardust wisps. High contrast Path of Exile dark fantasy gothic baroque style, deep dark tones for maximum combat readability.
```

#### [x] P1.17 — Bezszwowy Kafelek Posadzki Tarczy Zegara (`img/biomes/act2/chancery_marble_tile.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `512×512 px` (seamless tile 1:1, top-down 2.5D)
- **Prompt 1:1:**
```text
Seamless tileable 512x512 square top-down 2.5D dark fantasy ARPG gilded sanctuary floor tile (no characters, no UI, no borders). Polished dark obsidian-violet marble flagstones inlaid with ornate filigree golden brass astrolabe arcs, tiny bronze rivets and subtle celestial clockwork engravings. Crisp Path of Exile hand-painted dark fantasy environment texture.
```

#### [x] P1.18 — Obracalny Mosiężny Most-Wskazówka (`img/biomes/act2/chancery_bridge_segment.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `512×256 px` (transparent PNG RGBA, idealnie poziomy segment bezszwowy w osi X)
- **Prompt 1:1:**
```text
Single horizontal ornate gilded-brass and dark-obsidian celestial clockwork bridge segment seen straight top-down 2.5D RPG perspective on a fully transparent background, no text, seamlessly tileable left-to-right. Engraved golden gear inlays along the polished obsidian deck, sculpted baroque bronze railings glowing softly with warm amber astrolabe filigree along top and bottom edges. Crisp Path of Exile dark fantasy modular bridge tile, fills full horizontal width cleanly.
```

#### [x] P1.19 — Relikwiarz Klepsydry Czasu (`img/biomes/act2/chancery_hourglass_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `1152×192 px` (`6×1`, czarne tło `#000000` pod additive lub RGBA)
- **Gameplay:** Gracz uderza lub dotyka Klepsydry, by ją odwrócić (`-25% CD` wszystkich zaklęć i `[SPACJI]` + fala spowolnienia `250 px` na wrogów!).
- **Prompt 1:1:**
```text
Horizontal 6-frame animated game prop sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background. Dark Fantasy 2.5D top-down RPG ornate gilded-brass Relic Hourglass floating above a dark obsidian marble pedestal: luminous liquid-gold time sand streaming upward against gravity between crystal bulbs across frames 1-4, then pulsing with a dazzling golden-white temporal shockwave ring in frames 5-6. High contrast hand-painted Path of Exile dark fantasy RPG VFX, identically centered in every frame.
```

#### [x] P1.20 — Przeszkoda Główna: Mosiężny Monolit-Zębatka (`img/props/v3/obstacle_chancery_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `192×224 px` (transparent PNG RGBA, top-down 2.5D)
- **Prompt 1:1:**
```text
Single dark fantasy 2.5D top-down isometric ARPG arena obstacle prop on a fully transparent background, no text, no shadow box. Monumental dark-baroque obsidian pillar jammed with massive interlocking gilded-brass clockwork gears, ornate golden astrolabe rings and crimson wax seals at its base. Solid chunky readable silhouette for combat cover, crisp Path of Exile / Diablo II hand-painted style, base anchored at bottom center.
```

#### [x] P1.21 — Przeszkoda Alternatywna: Stos Zapieczętowanych Ksiąg Długu (`img/props/v3/obstacle_chancery_alt.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `192×224 px` (transparent PNG RGBA, top-down 2.5D)
- **Prompt 1:1:**
```text
Single dark fantasy 2.5D top-down isometric ARPG arena obstacle prop on a fully transparent background, no text, no shadow box. Ornate gilded-brass archival lectern pedestal piled high with heavy leather-bound dark fantasy debt ledgers sealed with crimson wax ribbons and bound by glowing golden chains, faint chrono-blue sparks rising from the top. Solid combat obstacle silhouette, crisp Path of Exile hand-painted style, base anchored at bottom center.
```

#### [x] P1.22 — Segment Klatki Jarvana: Złota Kolumna Rzymskich Cyfr (`img/props/v3/cage_chancery_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary:** `128×160 px` (transparent PNG RGBA, top-down 2.5D)
- **Gameplay:** Krąg Rzymskich Cyfr stawiany przez *Strażnika Klepsydry* (`hourglass_warden`).
- **Prompt 1:1:**
```text
Single narrow vertical dark fantasy 2.5D top-down ARPG destructible arcane clockwork cage barrier pillar on a fully transparent background, no text. Tall ornate gilded-brass and obsidian clock-tower chime spire etched with glowing molten-gold Roman clock numerals and tiny spinning brass cogwheels along its shaft. Compact upright wall segment silhouette matching Path of Exile hand-painted dark fantasy style, anchored at bottom center.
```

---

## 👑 PRIORYTET P2 — 3 Wielofazowi Bossowie Aktu II (`3×3 paski = 9`) + Boss VFX (`6`) + Trofea (`1`) = `16 plików`

> [!IMPORTANT]
> **Każdy Boss potrzebuje 3 osobnych pasków poziomych w `img/enemies/sheets/`** (dokładnie tak jak `boss_ignis_idle_sheet.png` / `attack_sheet.png` / `special_sheet.png`):
> 1. `*_idle_sheet.png` — **`1536×384 px` (`4×1`)**, 4 równe klatki `384×384`, **patrzy w LEWO (`facesLeft: true`)**, transparent PNG RGBA.
> 2. `*_attack_sheet.png` — **`1152×384 px` (`3×1`)**, 3 równe klatki `384×384`, **patrzy w LEWO (`facesLeft: true`)**, transparent PNG RGBA.
> 3. `*_special_sheet.png` — **`1152×384 px` (`3×1`)**, 3 równe klatki `384×384`, **patrzy w LEWO (`facesLeft: true`)**, transparent PNG RGBA.
>
> **Wskazówka spójności:** Wygeneruj najpierw `idle_sheet`, a potem załącz go jako **Reference Image** przy generowaniu `attack_sheet` i `special_sheet` — dzięki temu sylwetka, kolory i zbroja Bossa będą identyczne w każdej animacji!

### 2A. Boss 6: Książę Boruta, Wielka Ropucha Moczaru (`amber_plague_mire`)
*(Lore & Gameplay: Prastara kolosalna ropucha-demon z mokradeł pod Nadarzynem w poszarpanym karmazynowym polskim kontuszu, z porożem grzybów bursztynowych i połkniętym, jarzącym się na cyjanowo rdzeniem paliwowym UFO Lichwały w rozdętym brzuchu!)*

#### [x] P2.1 — Boruta IDLE (`img/enemies/sheets/boss_boruta_idle_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary / Siatka:** `1536×384 px` (`4×1`, 4 kwadraty `384×384`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 4-frame animated 2.5D ARPG final boss IDLE/WALK sprite sheet (4 equal 384x384 square frames side by side in 1 single horizontal row, 4x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 4 frames show the exact same boss character facing LEFT in 3/4 top-down RPG perspective, feet aligned at the same baseline: Prince Boruta, Great Swamp Toad Demon Lord — a colossal bloated emerald-and-peat Slavic bog toad monster wearing a tattered royal crimson Polish noble kontusz coat and crooked rusted iron crown, glowing golden-amber shelf mushrooms sprouting from his warty back, a crackling bioluminescent cyan alien UFO fuel core glowing brightly inside his semi-translucent belly, clutching a massive moss-covered rusted halberd. Seamless 4-frame breathing and heavy waddling loop: Frame 1 heavy grounded stance, Frame 2 throat sac inflating and halberd lifting slightly, Frame 3 peak puffed throat with dripping neon-lime venom and pulsing cyan belly core, Frame 4 settling smoothly back toward frame 1. Crisp Diablo II / Path of Exile hand-painted dark fantasy boss pixel-art style, high contrast, identical scale in all 4 cells.
```

#### [x] P2.2 — Boruta ATTACK (`img/enemies/sheets/boss_boruta_attack_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary / Siatka:** `1152×384 px` (`3×1`, 3 kwadraty `384×384`, transparent PNG RGBA, **patrzy w LEWO**)
- **Gameplay:** Faza 1 — *Skok-Zmiażdżenie* i *Strzał Jęzorem* (telegraf parowalny `[SPACJĄ]`).
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG final boss ATTACK sprite sheet (3 equal 384x384 square frames side by side in 1 single horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Same character design, colors, crimson Polish kontusz shreds, rusted crown, amber back mushrooms, glowing cyan UFO core in belly, and rusted halberd as Prince Boruta Great Swamp Toad Demon Lord, facing LEFT in 3/4 top-down RPG perspective: Frame 1 windup crouch leaning back with jaws opening wide and rusted halberd raised high overhead; Frame 2 violent forward lunging strike slamming the halberd down to the left while snapping jaws forward shooting a burst of toxic neon-lime tongue and venom sparks; Frame 3 powerful follow-through slam stance with splashing emerald bog slime before recovering. Crisp Diablo II / Path of Exile hand-painted dark fantasy boss sprite, identical proportions and baseline across all 3 cells.
```

#### [x] P2.3 — Boruta SPECIAL (`img/enemies/sheets/boss_boruta_special_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary / Siatka:** `1152×384 px` (`3×1`, 3 kwadraty `384×384`, transparent PNG RGBA, **patrzy w LEWO**)
- **Gameplay:** Faza 2 (*Wylęgarnia Bąbli Miazmy*) & Faza 3 (*Furia Plazmowego Bagna* — aktywacja rdzenia UFO).
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG final boss SPECIAL PHASE sprite sheet (3 equal 384x384 square frames side by side in 1 single horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Same character design as Prince Boruta Great Swamp Toad Demon Lord (crimson tattered Polish kontusz, rusted crown, amber back mushrooms, halberd), facing LEFT in 3/4 top-down RPG perspective: Frame 1 rearing up on hind legs inhaling deeply as the alien cyan UFO core in his belly flares intensely; Frame 2 maximally bloated glowing cyan-and-lime vocal sac roaring skyward, discharging arcs of toxic plasma and swelling emerald miasma bubbles from his mouth and back pores; Frame 3 explosive release pose thrusting both arms outward as blazing lime-cyan swamp plague energy erupts around him. Crisp Diablo II / Path of Exile hand-painted dark fantasy boss sprite, identical scale across all 3 cells.
```

---

### 2B. Boss 7: Marzanna, Zamarznięta Pani Północy (`eternal_frost_bastion`)
*(Lore & Gameplay: Prastara słowiańska bogini wiecznej zimy w słomiano-lodowej koronie i rozbitej szafirowo-kryształowej sukni z białym futrem, w upiornej porcelanowej masce z błękitnymi oczami, dzierżąca krystaliczną kosę/berło lodu.)*

#### [x] P2.4 — Marzanna IDLE (`img/enemies/sheets/boss_marzanna_idle_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary / Siatka:** `1536×384 px` (`4×1`, 4 kwadraty `384×384`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 4-frame animated 2.5D ARPG final boss IDLE/HOVER sprite sheet (4 equal 384x384 square frames side by side in 1 single horizontal row, 4x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 4 frames show the exact same boss character facing LEFT in 3/4 top-down RPG perspective: Marzanna, Frozen Slavic Goddess of Eternal Winter — a regal towering ice-wraith queen levitating just above the floor in a shattered sapphire-crystal gothic gown trimmed with white arctic fur and frozen braided straw ribbons, wearing a jagged crown woven of frozen golden straw and glacial icicles over a pale porcelain mask with glowing cyan eyes, holding a towering crystalline ice scythe radiating cold mist. Seamless 4-frame hovering loop: Frame 1 serene levitation, Frame 2 rising slightly as fur trim and gown shards billow in frost wind, Frame 3 peak float with orbiting razor icicle shards gleaming around her scythe, Frame 4 drifting smoothly down toward frame 1. Crisp Path of Exile / Diablo II hand-painted dark fantasy boss sprite, identical scale in all 4 cells.
```

#### [x] P2.5 — Marzanna ATTACK (`img/enemies/sheets/boss_marzanna_attack_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary / Siatka:** `1152×384 px` (`3×1`, 3 kwadraty `384×384`, transparent PNG RGBA, **patrzy w LEWO**)
- **Gameplay:** Faza 1 — *Sierp Zimy* (szerokie cięcie nakładające Mróz + Krwawienie) oraz strzały mrozu w Pryzmaty.
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG final boss ATTACK sprite sheet (3 equal 384x384 square frames side by side in 1 single horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Same character design as Marzanna Frozen Slavic Goddess of Eternal Winter (shattered sapphire gown, white arctic fur, frozen straw-and-icicle crown, pale porcelain mask, crystalline ice scythe), facing LEFT in 3/4 top-down RPG perspective: Frame 1 graceful windup pulling her giant crystal scythe back behind her shoulder as cyan frost energy condenses on the blade; Frame 2 sweeping wide forward horizontal slash to the left leaving a razor-sharp glowing pale-blue crescent frost arc; Frame 3 poised follow-through extension pointing her free frosted claw forward releasing icy splinters. Crisp Path of Exile / Diablo II hand-painted dark fantasy boss sprite, identical proportions across all 3 cells.
```

#### [x] P2.6 — Marzanna SPECIAL (`img/enemies/sheets/boss_marzanna_special_sheet.png`) — ✅ GOTOWE I WPIĘTE
- **Wymiary / Siatka:** `1152×384 px` (`3×1`, 3 kwadraty `384×384`, transparent PNG RGBA, **patrzy w LEWO**)
- **Gameplay:** Faza 2 (*Absolutne Zero* — gaszenie Koksowników i śmiertelna zamieć) & Faza 3 (*Lodowy Sobowtór*).
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG final boss SPECIAL PHASE sprite sheet (3 equal 384x384 square frames side by side in 1 single horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Same character design as Marzanna Frozen Slavic Goddess of Eternal Winter (sapphire crystal gown, frozen straw-icicle crown, porcelain mask, ice scythe), facing LEFT in 3/4 top-down RPG perspective: Frame 1 levitating higher while planting her ice scythe vertically and raising her free hand toward the sky; Frame 2 channeling Absolute Zero with both arms outstretched, blinding white-cyan polar aurora vortex and spinning snowflake runes blazing behind her crown; Frame 3 dramatic cataclysm release shattering frost waves outward with crystalline wings of glacial ice flaring behind her back. Crisp Path of Exile / Diablo II hand-painted dark fantasy boss sprite, identical scale across all 3 cells.
```

---

### 2C. Boss 8: Arcyzegarmistrz Kronos — Wielki Prezes Czasu (`golden_chancery_of_time`)
*(Lore & Gameplay: Monumentalna barokowa istota w złoto-obsydianowej zbroi z promienistą tarczą zegara zamiast twarzy, płaszczem z pergaminowych umów z lakowymi pieczęciami i dwoma ogromnymi mieczami-wskazówkami — Godzinową i Minutową!)*

#### [x] P2.7 — Kronos IDLE (`img/enemies/sheets/boss_kronos_idle_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×384 px` (`4×1`, 4 kwadraty `384×384`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 4-frame animated 2.5D ARPG final boss IDLE/HOVER sprite sheet (4 equal 384x384 square frames side by side in 1 single horizontal row, 4x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 4 frames show the exact same boss character facing LEFT in 3/4 top-down RPG perspective: Arch-Clockmaker Kronos, Grand Chairman of Time — a colossal dark-baroque gilded-brass and obsidian-plate sentinel hovering slightly above the floor, with a radiant ornate golden Roman-numeral clockface instead of a face framed by a hooded bronze collar and spinning golden astrolabe halo, a flowing royal cape stitched from glowing parchment debt contracts with crimson wax seals, wielding two massive ornate golden clock-hand greatswords (one Hour blade, one longer Minute blade). Seamless 4-frame ominous hover loop: Frame 1 poised hover with twin clock-hand swords ready, Frame 2 floating upward as golden astrolabe gears behind his shoulders turn slightly, Frame 3 peak hover with upward-drifting gold time-sand motes and glowing blue chrono-eyes on the clock dial, Frame 4 descending smoothly back toward frame 1. Crisp Path of Exile / Diablo II hand-painted dark fantasy boss sprite, identical scale in all 4 cells.
```

#### [x] P2.8 — Kronos ATTACK (`img/enemies/sheets/boss_kronos_attack_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×384 px` (`3×1`, 3 kwadraty `384×384`, transparent PNG RGBA, **patrzy w LEWO**)
- **Gameplay:** Faza 1 — *Cięcie Sekundnika* (`180°`) i zamykające się *Nożyce Północy* (parowalne `[SPACJĄ]`).
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG final boss ATTACK sprite sheet (3 equal 384x384 square frames side by side in 1 single horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Same character design as Arch-Clockmaker Kronos (gilded brass & obsidian armor, glowing Roman clockface head, astrolabe halo, crimson-sealed parchment cape, twin golden clock-hand greatswords), facing LEFT in 3/4 top-down RPG perspective: Frame 1 dramatic windup spreading both giant golden clock-hand swords wide apart like open scissors while golden sparks charge the blades; Frame 2 ferocious forward X-shaped scissor cross-slash to the left leaving blazing molten-gold and chrono-blue blade arcs; Frame 3 locked crossed-blades impact stance with radiating golden clockwork sparks and billowing contract cloak. Crisp Path of Exile / Diablo II hand-painted dark fantasy boss sprite, identical proportions across all 3 cells.
```

#### [x] P2.9 — Kronos SPECIAL (`img/enemies/sheets/boss_kronos_special_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×384 px` (`3×1`, 3 kwadraty `384×384`, transparent PNG RGBA, **patrzy w LEWO**)
- **Gameplay:** Faza 2 (*Korekta Bilansu* — cofanie czasu) & Faza 3 (*CZAS STOP!* — 10 zawieszonych złotych ostrzy-wskazówek).
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG final boss SPECIAL PHASE sprite sheet (3 equal 384x384 square frames side by side in 1 single horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Same character design as Arch-Clockmaker Kronos (gilded brass & obsidian armor, glowing clockface head, astrolabe halo, crimson-sealed cape, twin clock-hand greatswords), facing LEFT in 3/4 top-down RPG perspective: Frame 1 crossing both clock-hand swords vertically to 12 o'clock midnight position as a huge glowing golden clock dial expands behind him; Frame 2 snapping arms wide open shouting TIME STOP, surrounding himself with a blinding golden-obsidian temporal shockwave sphere and hovering miniature golden clock-blades; Frame 3 commanding downward gesture unleashing a burst of glowing azure-and-gold temporal lightning and upward-flowing sand. Crisp Path of Exile / Diablo II hand-painted dark fantasy boss sprite, identical scale across all 3 cells.
```

---

### 2D. 6 Arkuszy VFX Faz Bossów Aktu II (`img/vfx/v3/`, `6×1`, czarne tło `#000000` pod additive)

#### [x] P2.10 — Jęzor Boruty (`img/vfx/v3/boss_boruta_tongue_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (`6×1`, 6 klatek `256×128`, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless beam/whip VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG boss projectile whip shooting straight horizontally left-to-right: colossal glowing crimson-and-toxic-lime demonic toad tongue whip coated in bubbling emerald venom droplets and crackling cyan UFO plasma arcs, undulating violently rightward across all 6 frames. High contrast hand-painted Path of Exile / Diablo II VFX.
```

#### [x] P2.11 — Bąbel Miazmy Boruty (`img/vfx/v3/boss_boruta_bubble_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (`6×1`, 6 kwadratów `192×192`, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame looping VFX sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG destructible floating Boss Hazard orb: a large wobbling iridescent toxic-lime and amber Miasma Plague Bubble filled with swirling neon-green gas, glowing cyan plasma specks and tiny skull-like fume wisps, pulsing and straining to burst across 6 smooth frames. High contrast hand-painted dark fantasy RPG VFX, centered in every cell.
```

#### [x] P2.12 — Absolutne Zero Marzanny (`img/vfx/v3/boss_marzanna_blizzard_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (`6×1`, 6 kwadratów `256×256`, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down ARPG ultimate frost storm effect: violent swirling Absolute Zero circular blizzard vortex of blinding white-cyan ice crystals, jagged sapphire frost shards, and polar aurora wind ribbons rotating 60 degrees clockwise per frame for a smooth 360-degree loop. High contrast hand-painted Path of Exile VFX, centered in every cell.
```

#### [x] P2.13 — Złote Ostrze-Wskazówka Kronosa (`img/vfx/v3/boss_kronos_clockblade_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (`6×1`, 6 klatek `256×128`, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame looping projectile VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG boss projectile flying horizontally left-to-right: ornate razor-sharp molten-gold celestial clock-hand spear-blade trailing blazing golden time-sand sparks and electric chrono-blue energy ribbons across 6 smooth frames. High contrast Path of Exile dark fantasy VFX, centered vertically.
```

#### [x] P2.14 — Złota Zębatka Kotwicząca Kronosa (`img/vfx/v3/boss_kronos_gear_anchor_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (`6×1`, 6 kwadratów `192×192`, `#000000` pod additive)
- **Gameplay:** 3 rozbijalne Zębatki Kotwiczące podczas Fazy 2 Kronosa (*Korekta Bilansu*).
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping prop VFX sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down ARPG destructible boss anchor object: a glowing floating ornate gilded-brass celestial clockwork gear surrounded by a pulsing golden rune ring and upward-streaming sand sparks, rotating smoothly clockwise 60 degrees across 6 frames. High contrast hand-painted Path of Exile VFX, centered in every cell.
```

#### [x] P2.15 — Krąg Dylatacji Czasu (`img/vfx/v3/chancery_time_zone_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (`6×1`, 6 kwadratów `256×256`, `#000000` pod additive)
- **Gameplay:** Strefy Przyspieszenia (złota) i Zatrzymania (błękitno-obsydianowa) po Gongu Godziny w Biomie 8.
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping ground zone VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective magical floor ring: an ornate glowing celestial clock-dial temporal aura featuring rotating golden-amber Roman numerals, delicate astrolabe arcs and swirling chrono-blue stardust particles around a soft transparent-dark center, rotating smoothly across 6 frames. High contrast Path of Exile VFX, centered in every cell.
```

---

### 2E. Trofea Bossów Aktu II do Kryjówki (`1 plik`)

#### [x] P2.16 — Tarcze Trofeów Aktu II (`img/props/v3/boss_trophies_act2_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `480×192 px` (`3×1`, 3 równe komórki `160×192`, transparent PNG RGBA — identyczna skala jak `img/props/v3/boss_trophies_sheet.png` `800×192` dla Aktu I!)
- **Prompt 1:1:**
```text
Horizontal 3-frame game prop icon sheet (3 equal 160x192 vertical rectangular frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text) on a fully transparent background. Dark Fantasy Gothic wall-mounted wooden-and-iron heraldic Boss Trophy Plaques for a hero's hideout: Frame 1 mounted rusted crown and glowing amber toad-horn trophy of Prince Boruta dripping green spores; Frame 2 mounted jagged sapphire ice-and-straw crown trophy of Marzanna radiating pale frost; Frame 3 mounted gilded-brass cracked clockface and crossed golden clock-hand trophy of Arch-Clockmaker Kronos. Crisp Diablo II / Path of Exile hand-painted dark fantasy style, consistent plaque size and centered in all 3 cells.
```

---

## 👾 PRIORYTET P3 — 15 Animowanych Mobów Aktu II (`3×1`) + 6 Unikatów + Herby Modów + 3 BGM (`25 plików`)

### 3A. 15 Animowanych Mobów Aktu II (`img/enemies/v3/<id>_sheet.png`)

> [!IMPORTANT]
> **Kontrakt `HordeRenderer` dla KAŻDEGO moba (`768×256 px`, `3×1`, transparent PNG RGBA, `facesLeft: true`):**
> - **Klatka 1 (lewa, `256×256`):** Idle / Krok marszu A (patrzy w **LEWO**, 3/4 top-down)
> - **Klatka 2 (środek, `256×256`):** Krok marszu B (przeciwna noga / wychylenie w biegu, patrzy w **LEWO**)
> - **Klatka 3 (prawa, `256×256`):** Poza ataku / strzału / rzucania klatki / sztandaru — **UWAGA dla Turlaczy (`roller`):** Klatka 3 MUSI być **idealnie wyśrodkowaną, okrągłą, zwiniętą kulą/kołem**, bo silnik obraca ją w locie `ctx.rotate(e.rollSpinAngle)`!
>
> *(Wszystkie 15 ID zgadzają się 1:1 z `plannedMobs` w `scripts/modules/horde_act2_biomes.js` oraz `docs/NEW_LOCATIONS_CONCEPT.md`!)*

#### Biom 6: Topielisko Zarazy (`amber_plague_mire` — 5 ról taktycznych)

##### [x] P3.1 — Błotny Pijawiec (`img/enemies/v3/mud_leecher_sheet.png`) — Rola: `pressure` (Rój / Doskok + Jad) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 3 frames face LEFT in 3/4 top-down RPG perspective: Mud Leecher — a hunched slimy amphibious swamp-dweller fiend with wet peat-emerald skin, lamprey-like glowing amber fanged maw, webbed claws dripping green poison, and dorsal bog fins. Frame 1 crouched stalking stance left foot forward; Frame 2 low rapid bounding sprint right foot forward leaning left; Frame 3 vicious forward leaping lunge with jaws wide open and glowing venom claws slashing left. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite, consistent proportions across all 3 cells.
```

##### [x] P3.2 — Grzybny Plujec (`img/enemies/v3/spore_spitter_sheet.png`) — Rola: `specialist` (Strzelec / Grzybki-Miny) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 3 frames face LEFT in 3/4 top-down RPG perspective: Spore Spitter — a bloated walking dark-fantasy fungal monster with a huge glowing mottled amber-and-toxic-lime spotted mushroom cap head, stubby mossy root legs, and pulsing glowing green spore sacs along its belly. Frame 1 lumbering stance A swaying gently; Frame 2 waddling step B leaning forward; Frame 3 puffing up and tilting cap forward to spit a bright glowing emerald-amber toxic spore glob to the left. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite, identical scale across all 3 cells.
```

##### [x] P3.3 — Kolczasty Toczek Bagienny (`img/enemies/v3/mire_shell_roller_sheet.png`) — Rola: `roller` (Turlacz — Klatka 3 obracana!) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG roller enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Frames 1-2 face LEFT in 3/4 top-down RPG perspective: Mire Shell Roller — a heavy armored mossy bog armadillo-beetle with jagged dark-chitin spiked shell plated with glowing golden-amber crystals and thick clawed legs. Frame 1 heavy crouched march step A; Frame 2 forward scuttle step B tucking head down; Frame 3 MUST BE a tight perfectly centered circular spiked armored ball curled completely into a round spiky wheel (symmetrical circular silhouette centered exactly in the middle of the 256x256 cell so the game engine can spin it 360 degrees!) with glowing amber-lime spines sticking around the circumference. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite.
```

##### [x] P3.4 — Tkaczka Korzeni (`img/enemies/v3/root_weaver_sheet.png`) — Rola: `cage_architect` (Architekt Klatki Korzeni) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG caster enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 3 frames face LEFT in 3/4 top-down RPG perspective: Root Weaver — an eerie Slavic swamp hag witch draped in rotting dark-emerald moss robes, wearing a jagged crown of twisted willow branches over a shadowed face with glowing amber eyes, clutching a gnarled thorny root staff. Frame 1 hunched gliding stance holding staff; Frame 2 creeping forward step B with flowing mossy tatters; Frame 3 dramatic spell-casting pose slamming her gnarled staff downward while raising her clawed hand glowing with bright neon-green root magic to summon a cage of roots. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite, consistent height in all 3 cells.
```

##### [x] P3.5 — Szaman Mokradeł (`img/enemies/v3/swamp_shaman_sheet.png`) — Rola: `commander` (Dowódca z Aurą Regeneracji) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG commander enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 3 frames face LEFT in 3/4 top-down RPG perspective: Swamp Shaman — a tall imposing frog-faced bog war-priest wearing dark-iron tribal shoulder pads, stag antlers draped with amber talismans, and carrying a tall skull-and-antler banner staff with a smoking emerald censer. Frame 1 commanding march step A holding staff upright; Frame 2 heavy stride B swinging the smoking green censer; Frame 3 rallying aura cast thrusting his glowing emerald-and-gold antler banner high overhead radiating vibrant healing swamp magic. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite, identical scale across all 3 cells.
```

---

#### Biom 7: Bastion Wiecznego Szronu (`eternal_frost_bastion` — 5 ról taktycznych)

##### [x] P3.6 — Szronowy Wilk Cienia (`img/enemies/v3/frost_shadow_wolf_sheet.png`) — Rola: `pressure` (Szybka Wataha + Mróz) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG beast enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 3 frames face LEFT in 3/4 top-down RPG perspective: Frost Shadow Wolf — a ferocious lean dark-navy and silver-white arctic dire wolf with razor-sharp glowing pale-cyan ice spikes bristling along its mane and spine, glowing turquoise eyes, and frosted claws. Frame 1 prowling run stride A paws extended; Frame 2 compact galloping stride B legs tucked mid-bound; Frame 3 savage pouncing bite lunge to the left with snarling frosty jaws wide open and icy mist trailing behind. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite, consistent proportions across all 3 cells.
```

##### [x] P3.7 — Krystaliczny Snajper (`img/enemies/v3/crystal_sniper_sheet.png`) — Rola: `specialist` (Snajper odbijający o Pryzmaty) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG archer enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 3 frames face LEFT in 3/4 top-down RPG perspective: Crystal Sniper — a slender frostbitten Nordic ice-hunter wraith clad in dark indigo fur-trimmed hood and silver scale cloak, wielding a tall ornate translucent sapphire-crystal longbow. Frame 1 alert hunter stance left foot forward holding ice bow lowered; Frame 2 agile stride B gliding left; Frame 3 full-draw sniping pose aiming straight left with a blazing glowing cyan crystal ice-lance arrow nocked and flaring with bright frost energy. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite, consistent height in all 3 cells.
```

##### [x] P3.8 — Lawinowy Toczek Yeti (`img/enemies/v3/avalanche_yeti_sheet.png`) — Rola: `roller` (Turlacz Śnieżno-Lodowy — Klatka 3 obracana!) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG roller enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Frames 1-2 face LEFT in 3/4 top-down RPG perspective: Avalanche Yeti — a hulking brutal white-furred arctic tundra yeti beast with slate-blue horned face, frozen jagged ice plates covering its massive shoulders and fists. Frame 1 heavy lumbering knuckle-walk step A; Frame 2 hunched charging stride B tucking shoulders; Frame 3 MUST BE a dense perfectly centered circular rolling avalanche snowball-and-ice-spike sphere (symmetrical circular silhouette centered exactly in the middle of the 256x256 cell so the game engine can spin it 360 degrees!) studded with jagged blue glacial spikes and white fur tufts. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite.
```

##### [x] P3.9 — Rzeźbiarz Szronu (`img/enemies/v3/frost_sculptor_sheet.png`) — Rola: `cage_architect` (Architekt Klatki Sopli) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG mage enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 3 frames face LEFT in 3/4 top-down RPG perspective: Frost Sculptor — an austere northern winter-mage clad in heavy deep-sapphire layered robes etched with silver frost runes, wearing a tall horned glacial mask and wielding a crystalline rune chisel-staff. Frame 1 poised hovering caster stance A; Frame 2 gliding forward step B robes sweeping back; Frame 3 conjuring cage pose raising both hands with blazing pale-cyan frost glyphs and miniature floating icicle spikes erupting around his staff. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite, consistent height in all 3 cells.
```

##### [x] P3.10 — Jarl Lodowej Gwardii (`img/enemies/v3/ice_guard_jarl_sheet.png`) — Rola: `commander` (Dowódca z Tarczą Szronu) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG commander enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 3 frames face LEFT in 3/4 top-down RPG perspective: Ice Guard Jarl — a towering armored Nordic frost warlord in frosted dark-steel plate, white wolf-pelt mantle and winged iron helm, wielding a massive glowing glacial battleaxe and a frost-encrusted runic war-banner strapped to his back. Frame 1 imposing heavy march step A; Frame 2 armored forward stride B tilting axe; Frame 3 commanding warcry pose slamming his heavy axe and projecting a bright turquoise-white frost shield aura around himself. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite, identical scale across all 3 cells.
```

---

#### Biom 8: Złota Kancelaria Czasu (`golden_chancery_of_time` — 5 ról taktycznych)

##### [x] P3.11 — Złoty Zegarkowiec (`img/enemies/v3/clockwork_spider_sheet.png`) — Rola: `pressure` (Szybki Pająk-Automat + Chrono-Skok) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG construct enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 3 frames face LEFT in 3/4 top-down RPG perspective: Clockwork Spider — a sleek razor-legged gilded-brass and dark-obsidian mechanical spider automaton with an ornate glowing golden Roman pocket-watch dial embedded on its abdomen and ruby-red optical lenses. Frame 1 poised mechanical scuttle legs alternating A; Frame 2 rapid forward skitter legs alternating B with spinning brass gears; Frame 3 coiled explosive chrono-leap lunge forward to the left flashing bright molten-gold and blue time sparks from its watch-abdomen. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite, consistent proportions across all 3 cells.
```

##### [x] P3.12 — Skryba Długu (`img/enemies/v3/debt_scribe_sheet.png`) — Rola: `specialist` (Mag z Wekslami Wysysającymi Manę) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG mage enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 3 frames face LEFT in 3/4 top-down RPG perspective: Debt Scribe — a sinister levitating faceless dark-baroque archivist wearing a polished golden blank mask, obsidian-and-crimson velvet robes, carrying an unrolled glowing parchment ledger and a long gilded golden quill spear. Frame 1 ominous hovering stance A reading scroll; Frame 2 drifting forward hover B with parchment tails streaming right; Frame 3 casting pose pointing his blazing golden quill straight left launching a crimson-sealed glowing golden promissory note bolt. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite, consistent height in all 3 cells.
```

##### [x] P3.13 — Mosiężne Koło Zębate (`img/enemies/v3/brass_cog_roller_sheet.png`) — Rola: `roller` (Turlacz Zębatka — Klatka 3 obracana!) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG roller construct sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Frames 1-2 face LEFT in 3/4 top-down RPG perspective: Brass Cog Roller — a fierce dark-fantasy clockwork construct built inside a massive razor-toothed gilded-brass gear wheel with folding obsidian steel stabilizer legs and a fiery ruby furnace core at its hub. Frame 1 upright stomping walk A with legs out; Frame 2 leaning forward revving up B sparks flying from the teeth; Frame 3 MUST BE a tight perfectly centered circular razor-sharp gilded-brass saw-toothed gear wheel with legs completely retracted (symmetrical circular cogwheel silhouette centered exactly in the middle of the 256x256 cell so the game engine can spin it 360 degrees!) glowing hot orange-gold along its razor teeth. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite.
```

##### [x] P3.14 — Strażnik Klepsydry (`img/enemies/v3/hourglass_warden_sheet.png`) — Rola: `cage_architect` (Architekt Klatki Rzymskich Cyfr) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG golem enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 3 frames face LEFT in 3/4 top-down RPG perspective: Hourglass Warden — a heavy ornate golden-brass and dark-obsidian clockwork golem whose entire torso is a glowing glass hourglass filled with luminous flowing golden time-sand, crowned with a bronze chime bell helm. Frame 1 sturdy guardian stance A; Frame 2 heavy armored step B; Frame 3 cage-summoning slam pressing both glowing golden palms forward while radiant golden Roman numerals and chrono-blue rings erupt from its hourglass chest. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite, consistent height in all 3 cells.
```

##### [x] P3.15 — Audytor Wieczności (`img/enemies/v3/eternity_auditor_sheet.png`) — Rola: `commander` (Dowódca z Aurą Przyspieszenia Czasu) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×256 px` (`3×1`, transparent PNG RGBA, **patrzy w LEWO**)
- **Prompt 1:1:**
```text
Horizontal 3-frame animated 2.5D ARPG commander enemy sprite sheet (3 equal 256x256 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 3 frames face LEFT in 3/4 top-down RPG perspective: Eternity Auditor — a haughty tall gilded-knight magistrate in ornate obsidian-and-gold baroque plate armor with a radiant miniature sunburst halo behind his visored helm, holding gilded scales of debt in one hand and a tall crimson-and-gold hourglass standard banner in the other. Frame 1 stately march step A; Frame 2 armored forward stride B banner billowing; Frame 3 commanding aura pose lifting the glowing hourglass standard high overhead unleashing bright molten-gold and blue time-haste energy waves. Crisp Path of Exile / Diablo II hand-painted dark fantasy sprite, identical scale across all 3 cells.
```

---

### 3B. 6 Unikatów Bossów Aktu II (`img/items/act2/`, `256×256 px`, transparent PNG RGBA)

*(100% zgodne z projektem i slotami w `docs/NEW_LOCATIONS_CONCEPT.md`: Fokus, Kołczan, Hełm, Buty, Miecz 1H, Amulet!)*

#### [x] P3.16 — Kociołek Szuwarowego Alchemika (`img/items/act2/unique_boruta_cauldron.png`) — ✅ GOTOWE (plik na dysku)
- **Slot / Boss:** Druga Ręka (Fokus dla Kostura) • Drop z **Księcia Boruty**
- **Prompt 1:1:**
```text
Single dark fantasy ARPG Unique RPG inventory item icon (256x256, centered, no UI frame, no text) on a fully transparent background. Swamp Alchemist's Cauldron off-hand focus: an ornate battered dark-iron Slavic witch cauldron wrapped in gnarled mossy roots and glowing golden-amber mushrooms, brimming with bubbling neon-emerald and cyan alien plague elixir emitting glowing green skulls of vapor. Crisp Path of Exile / Diablo II hand-painted legendary item icon style, rich warm metallic highlights and intense magical contrast.
```

#### [x] P3.17 — Kołczan z Ości Boruty (`img/items/act2/unique_boruta_quiver.png`) — ✅ GOTOWE (plik na dysku)
- **Slot / Boss:** Druga Ręka (Kołczan dla Łuku) • Drop z **Księcia Boruty**
- **Prompt 1:1:**
```text
Single dark fantasy ARPG Unique RPG inventory item icon (256x256, centered, no UI frame, no text) on a fully transparent background. Boruta's Bog-Bone Quiver: an ancient dark-leather and curved swamp-leviathan ribcage quiver laced with tattered crimson Polish kontusz cloth, stuffed with barbed poison-dripping emerald arrows and a harpoon-tipped glowing amber arrow protruding prominently. Crisp Path of Exile / Diablo II hand-painted legendary item icon style, high contrast, clean silhouette.
```

#### [x] P3.18 — Słomiana Korona Marzanny (`img/items/act2/unique_marzanna_crown.png`) — ✅ GOTOWE (plik na dysku)
- **Slot / Boss:** Hełm • Drop z **Marzanny**
- **Prompt 1:1:**
```text
Single dark fantasy ARPG Unique RPG inventory item icon (256x256, centered, no UI frame, no text) on a fully transparent background. Marzanna's Frozen Straw Crown helmet: an eerie regal Slavic ritual crown woven from golden frost-rimed winter straw fused seamlessly with razor-sharp glowing sapphire glacial icicle spikes and a pale silver frost-gem centerpiece radiating icy cyan mist. Crisp Path of Exile / Diablo II hand-painted legendary item icon style, high contrast.
```

#### [x] P3.19 — Łyżwy Jarla z Podhala (`img/items/act2/unique_marzanna_skates.png`) — ✅ GOTOWE (plik na dysku)
- **Slot / Boss:** Buty • Drop z **Marzanny**
- **Prompt 1:1:**
```text
Single dark fantasy ARPG Unique RPG inventory item icon (256x256, centered, no UI frame, no text) on a fully transparent background. Frost Jarl's Highland Skates armored boots: a pair of heavy dark-navy Nordic steel-plated fur-trimmed greaves fitted underneath with gleaming curved razor-sharp crystalline frost-steel skate blades trailing pale-cyan ice frost and rune engravings. Crisp Path of Exile / Diablo II hand-painted legendary item icon style, dynamic angled pair, high contrast.
```

#### [x] P3.20 — Wskazówka Minutowa Kronosa (`img/items/act2/unique_kronos_sword.png`) — ✅ GOTOWE (plik na dysku)
- **Slot / Boss:** Broń (Miecz 1-ręczny) • Drop z **Arcyzegarmistrza Kronosa**
- **Prompt 1:1:**
```text
Single dark fantasy ARPG Unique RPG inventory item icon (256x256, centered diagonally, no UI frame, no text) on a fully transparent background. Kronos's Minute-Hand Sword: an exquisite ornate gilded-brass and dark-obsidian celestial clock-hand broadsword with a filigree Roman-numeral gear crossguard, glowing chrono-blue energy pulsing down the golden fuller, and delicate golden time-sand sparks drifting off its razor tip. Crisp Path of Exile / Diablo II hand-painted legendary weapon icon style, high contrast.
```

#### [x] P3.21 — Złoty Weksel Wieczności (`img/items/act2/unique_kronos_promissory.png`) — ✅ GOTOWE (plik na dysku)
- **Slot / Boss:** Amulet • Drop z **Arcyzegarmistrza Kronosa**
- **Prompt 1:1:**
```text
Single dark fantasy ARPG Unique RPG inventory item icon (256x256, centered, no UI frame, no text) on a fully transparent background. Golden Promissory Note of Eternity amulet: a small enchanted gilded-gold scroll-pendant hanging from a heavy baroque bronze chain, stamped with a glowing crimson royal wax seal and framed by a tiny spinning golden hourglass medallion radiating warm amber and chrono-blue magic. Crisp Path of Exile / Diablo II hand-painted legendary jewelry icon style, high contrast.
```

---

### 3C. Herby 3 Nowych Afiksów Map Aktu II (`1 plik`)

#### [x] P3.22 — Arkusz Herbów Modów Aktu II (`img/ui/v3/map_mods_act2_emblems_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `384×128 px` (`3×1`, 3 kwadraty `128×128`, transparent PNG RGBA — spójny z `img/ui/v3/map_mods_emblems_sheet.png`!)
- **Prompt 1:1:**
```text
Horizontal 3-frame dark fantasy RPG map modifier emblem icon sheet (3 equal 128x128 square frames side by side in 1 horizontal row, 3x1 grid, no borders, no grid lines, no text) on a fully transparent background. Ornate dark-iron and gold Path of Exile / Diablo II gothic crest emblems: Frame 1 Spore Bloom — bursting glowing neon-lime and golden-amber toxic mushroom crest; Frame 2 Frost Mirrors — crossed glowing sapphire crystal ice-prism mirrors refracting azure beams; Frame 3 Time Dilation — split gilded-gold and obsidian-blue celestial hourglass-and-gear emblem. High contrast hand-painted RPG UI emblem style, centered in every cell.
```

---

### 3D. 3 Autorskie Zapętlone Ścieżki BGM (`img/audio/bgm/`, `.wav` — ZERO legacy audio!)

#### [x] P3.23 — BGM Topieliska Zarazy (`img/audio/bgm/bgm_amber_plague_mire.wav`) — ✅ GOTOWE (plik na dysku)
- **Prompt Audio (60–90s seamless loop, instrumental):**
```text
Dark Slavic fantasy folk-metal ambient game soundtrack, seamless loop, 92 BPM, D minor. Haunting distorted hurdy-gurdy drone, deep ritual shaman war drums, subtle bowed gusle melody, eerie distant swamp bubbling and rainfall textures. Atmospheric, ominous and driving combat rhythm inspired by The Witcher 3 Velen and Diablo II Act III Kurast. Strictly instrumental, no vocals.
```

#### [x] P3.24 — BGM Bastionu Wiecznego Szronu (`img/audio/bgm/bgm_eternal_frost_bastion.wav`) — ✅ GOTOWE (plik na dysku)
- **Prompt Audio (60–90s seamless loop, instrumental + chór bez słów):**
```text
Epic Nordic dark fantasy ARPG ice-fortress battle soundtrack, seamless loop, 108 BPM, F minor. Resonant low Viking war horns, crystalline glass harp and frozen tubular bells, sweeping majestic wordless dark choir, heavy pounding timpani drums and biting arctic wind gusts. Cold, grand and heroic combat momentum inspired by Diablo II Mount Arreat and Path of Exile.
```

#### [x] P3.25 — BGM Złotej Kancelarii Czasu (`img/audio/bgm/bgm_golden_chancery.wav`) — ✅ GOTOWE (plik na dysku)
- **Prompt Audio (60–90s seamless loop, instrumental):**
```text
Monumental dark baroque clockwork gothic metal ARPG final-act soundtrack, seamless loop, 120 BPM, C minor. Crisp heavy cathedral pendulum clock ticking driving the beat, virtuosic dark harpsichord arpeggios, towering gothic pipe organ chords, resonant brass gong strikes and dramatic orchestral strings. Urgent, grandiose and surreal timeless boss-sanctuary tension inspired by Castlevania and Path of Exile endgame. Strictly instrumental.
```

---

## ✨ PRIORYTET P4 — Szlif `v0.9.6` (10 VFX Stylów Broni + 2 Ramki Klejnotów + 2 Rzędy Hero Run = `14 plików`)

### 4A. 10 Arkuszy VFX `6×1` Stylów Broni Drzewka 2.0 (`img/vfx/v3/`, czarne tło `#000000` pod additive)

#### [x] P4.1 — Klon Cienia & Smuga Doskoku (`img/vfx/v3/dagger_shadow_clone_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (`6×1`, `#000000`)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG assassin Shadow Clone spectral burst: a ghostly hooded twin-dagger silhouette forged of violet-indigo shadow smoke and neon-magenta razor crescent slash ribbons dashing and dissolving in lethal purple energy sparks across 6 crisp action frames. High contrast Path of Exile hand-painted VFX, centered in every cell.
```

#### [x] P4.2 — Deszcz Strzał z Nieba (`img/vfx/v3/bow_arrow_rain_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (`6×1`, `#000000`)
- **Prompt 1:1:**
```text
Horizontal 6-frame VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down isometric ARPG Rain of Arrows AoE impact zone: a dense volley of blazing golden-white spectral arrows plunging diagonally down into an oval glowing amber target circle on the ground, erupting into crisp impact sparks and dust shockwaves across 6 sequential frames (Frames 1-2 incoming streaks, Frames 3-4 dense impact bursts, Frames 5-6 fading glowing arrow shafts and embers). High contrast Path of Exile VFX, centered in every cell.
```

#### [x] P4.3 — Bełt Balisty Oblężniczej (`img/vfx/v3/bow_ballista_bolt_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (`6×1`, `#000000`)
- **Prompt 1:1:**
```text
Horizontal 6-frame looping projectile VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG siege projectile flying straight horizontally left-to-right: massive armor-piercing heavy iron-and-gold Siege Ballista harpoon bolt wrapped in blazing molten-orange sonic shockwave cones and fiery embers trailing smoothly behind across 6 frames. High contrast Path of Exile VFX, centered vertically.
```

#### [x] P4.4 — Młot Burzy: Łańcuchy Błyskawic (`img/vfx/v3/hammer_storm_arc_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (`6×1`, `#000000`)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless lightning beam VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Storm Hammer chain-lightning arc stretching straight horizontally left-to-right across the full width of each cell: thick jagged incandescent white-gold and electric-cyan thunderbolt forks crackling violently with orbiting static sparks across 6 crisp frames. High contrast Diablo II / Path of Exile VFX, centered vertically.
```

#### [x] P4.5 — Fala Klingi Horyzontu (`img/vfx/v3/sword_horizon_wave_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (`6×1`, `#000000`)
- **Prompt 1:1:**
```text
Horizontal 6-frame looping projectile VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG flying sword-wave projectile moving horizontally left-to-right: giant curved blazing white-gold and radiant amber crescent energy slash wave with sharp glowing leading blade edge and trailing golden sword-wind ribbons surging rightward across 6 frames. High contrast Path of Exile VFX, centered in every cell.
```

#### [x] P4.6 — Sąd Riposty 360° (`img/vfx/v3/sword_riposte_judgment_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (`6×1`, `#000000`)
- **Prompt 1:1:**
```text
Horizontal 6-frame explosion VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective 360-degree Parry Counterattack nova: Frame 1 intense golden-white shield spark flash at center; Frames 2-4 expanding razor-sharp circular sunburst ring of golden judgment swords and radiant solar shockwave; Frames 5-6 dissipating sacred amber shockwave rings and floating sparks. High contrast Path of Exile VFX, centered in every cell.
```

#### [x] P4.7 — Kowadło Kolossa: Fala Sejsmiczna 360° (`img/vfx/v3/hammer_anvil_wave_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (`6×1`, `#000000`)
- **Prompt 1:1:**
```text
Horizontal 6-frame explosion VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective colossal warhammer Earthshatter slam wave: Frame 1 white-hot anvil impact core; Frames 2-4 violent expanding jagged circular fissure ring glowing with molten orange-gold magma cracks and flying fiery rock shards; Frames 5-6 subsiding glowing crater cracks and rising embers. High contrast Diablo II / Path of Exile VFX, centered in every cell.
```

#### [x] P4.8 — Taniec Wachlarza: Wirujący Sztylet (`img/vfx/v3/dagger_fan_blade_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×128 px` (`6×1`, 6 kwadratów `128×128`, `#000000`)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless spinning projectile VFX sprite sheet (6 equal 128x128 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG throwing dagger spinning 360 degrees: razor-sharp silver-and-crimson curved assassin throwing knife wrapped in a bright circular neon-violet and white motion blur ring, rotating cleanly 60 degrees clockwise per frame for a seamless spin loop. High contrast Path of Exile VFX, centered in every cell.
```

#### [x] P4.9 — Toksyczna Plaga: Eksplozja Jadu (`img/vfx/v3/dagger_toxic_plague_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (`6×1`, `#000000`)
- **Prompt 1:1:**
```text
Horizontal 6-frame explosion VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down ARPG Toxic Plague poison-spread detonation: Frame 1 pressurized bright chartreuse-green venom core; Frames 2-4 erupting circular splash of glowing acid-emerald venom droplets, caustic vapor clouds and toxic lime shockwave ring; Frames 5-6 dissipating glowing green poison mist wisps. High contrast Path of Exile VFX, centered in every cell.
```

#### [x] P4.10 — Pryzmat Konwergencji: Trójkolorowa Kometa (`img/vfx/v3/staff_prism_comet_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (`6×1`, `#000000`)
- **Prompt 1:1:**
```text
Horizontal 6-frame looping projectile VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG elemental Convergence Comet flying horizontally left-to-right: blazing diamond-white prismatic star core trailing three braided elemental comet tails simultaneously — fiery solar orange, glacial frost cyan, and electric storm violet — swirling and sparkling smoothly across 6 frames. High contrast Path of Exile VFX, centered vertically.
```

---

### 4B. Bazowe Ramki Klejnotów (`img/icons/gems/prototype/`, `256×256 px`, transparent PNG RGBA)

#### [x] P4.11 — Królewski Kryształ Zaklęcia (`img/icons/gems/prototype/skill_crystal_frame.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary:** `256×256 px` (transparent PNG RGBA)
- **Prompt 1:1:**
```text
Single dark fantasy ARPG Skill Gem base socket icon (256x256, centered, no text) on a fully transparent background. Royal octagonal faceted translucent crystal spell gem set inside an ornate hand-forged dark-gold gothic crown bezel with four tiny filigree prongs, neutral bright crystalline silver-white facets ready to be tinted any elemental color. Crisp Path of Exile hand-painted RPG UI gem art, high contrast.
```

#### [x] P4.12 — Kamień Runiczny Wsparcia (`img/icons/gems/prototype/support_orb_frame.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary:** `256×256 px` (transparent PNG RGBA)
- **Prompt 1:1:**
```text
Single dark fantasy ARPG Support Gem base socket icon (256x256, centered, no text) on a fully transparent background. Round polished translucent runic support orb encased in a sleek engraved antique-silver gothic ring frame with subtle arcane notches, neutral bright pearlescent crystal interior ready to be color-tinted. Crisp Path of Exile hand-painted RPG UI gem art, high contrast.
```

---

### 4C. Upgrade Rzędów 3–4 Biegu Bohatera (`img/player/v3/hero_run_6f.png`)

*(Zapisz tymczasowo jako osobne paski `1680×280` — agent złączy je w jeden arkusz `1680×1400` z istniejącymi rzędami 0–2! **ZAWSZE ten sam bohater: zielony kaptur, ciemna peleryna, żółta twarz z dużymi białymi oczami bez źrenic!**)*

#### [x] P4.13 — Bieg Bohatera z Młotem Dwuręcznym (`img/player/v3/hero_run_row3_hammer.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1680×280 px` (`6×1`, 6 kwadratów `280×280`, transparent PNG RGBA, **patrzy w PRAWO**)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping 2.5D ARPG hero RUN cycle sprite sheet (6 equal 280x280 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 6 frames face RIGHT in 3/4 top-down RPG perspective: stocky compact dark fantasy hero wearing a vibrant forest-green pointed hood, flowing dark forest cloak, dark-brown leather belted tunic and boots, with a distinctive bright yellow face and two big expressive pure-white glowing eyes with no pupils, carrying a heavy iron-and-gold two-handed warhammer gripped across his body. Smooth energetic 6-frame running cycle (contact, down, passing, high-point, contact opposite, passing opposite) with cape fluttering behind. Crisp Diablo II / Path of Exile hand-painted dark fantasy pixel-art sprite, identical height and baseline in all 6 cells.
```

#### [x] P4.14 — Bieg Bohatera z Kosturem Żywiołów (`img/player/v3/hero_run_row4_staff.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1680×280 px` (`6×1`, 6 kwadratów `280×280`, transparent PNG RGBA, **patrzy w PRAWO**)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping 2.5D ARPG hero RUN cycle sprite sheet (6 equal 280x280 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 6 frames face RIGHT in 3/4 top-down RPG perspective: exact same stocky compact dark fantasy hero wearing a vibrant forest-green pointed hood, flowing dark cloak, dark-brown leather belted tunic and boots, with a distinctive bright yellow face and two big expressive pure-white glowing eyes with no pupils, carrying a tall carved dark-wood Elemental Staff topped with a glowing cyan-and-amber arcane crystal. Smooth energetic 6-frame running cycle with cape fluttering behind and staff held ready. Crisp Diablo II / Path of Exile hand-painted dark fantasy pixel-art sprite, identical height and baseline in all 6 cells.
```

---

## 🎭 PRIORYTET P5 — Fabuła, Portrety Dialogowe & Cutscenki (`8 portretów` + Wideo)

### 5A. Cutscenki Wideo Kampanii (`img/cutscenes/`)
- `[x]` `img/cutscenes/intro_piotrek.mp4` — **GOTOWE I WPIĘTE** (`scripts/modules/horde_story.js` → `CUTSCENES.intro_piotrek_chase`).
- `[ ]` *(Opcjonalnie na później)* `img/cutscenes/act2_ufo_crash.mp4` — Cutscenka przejścia do Aktu II (płonący wrak UFO Lichwały rozbija się w Topielisku pod Starym Nadarzynem).
- `[ ]` *(Opcjonalnie na później)* `img/cutscenes/act2_kronos_epilogue.mp4` — Epilog po pokonaniu Arcyzegarmistrza Kronosa (pękająca Tarcza Zegara i powrót do Kryjówki).

### 5B. 8 Portretów Dialogowych (`img/portraits/`, `256×256 px`, transparent PNG RGBA)
*(Zastępują tymczasowe ikony itemów w `scripts/modules/horde_story.js` → `SPEAKERS`! Styl: popiersie 3/4 w ciemnogotyckim oświetleniu dramatycznym, bez ramki UI — ramkę rysuje CSS.)*

#### [x] P5.1 — Portret: Łowca w Kapturze (`img/portraits/portrait_hero.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary:** `256×256 px` (transparent PNG RGBA)
- **Prompt 1:1:**
```text
Dark fantasy ARPG character dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. The Hooded Hunter protagonist: distinctive bright yellow face peeking dramatically from beneath a weathered forest-green pointed cloth hood, two large expressive glowing pure-white eyes with no pupils, dark leather collar and cloak shoulders, dramatic warm torchlight rim lighting. Crisp Diablo II / Path of Exile hand-painted dark fantasy portrait art, high contrast.
```

#### [x] P5.2 — Portret: Kupiec Zdzisław z Nadarzyna (`img/portraits/portrait_zdzislaw.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary:** `256×256 px` (transparent PNG RGBA)
- **Prompt 1:1:**
```text
Dark fantasy ARPG NPC character dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. Merchant Zdzisław of Nadarzyn: shrewd jovial middle-aged Polish medieval merchant with a thick curled walrus mustache, sly grin, fur-lined burgundy noble cap tilted slightly, heavy gold rings and a bulging coin pouch slung over his dark wool coat, warm lantern rim lighting. Crisp Path of Exile / Diablo II hand-painted dark fantasy portrait art, expressive character, high contrast.
```

#### [x] P5.3 — Portret: Kowal Ignis (`img/portraits/portrait_ignis.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary:** `256×256 px` (transparent PNG RGBA)
- **Prompt 1:1:**
```text
Dark fantasy ARPG NPC character dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. Blacksmith Ignis: rugged burly veteran dark-fantasy forge master with soot-streaked scarred face, fierce braided fiery-gray beard, glowing molten-orange ember reflection in his eyes, heavy leather forge apron over broad iron-pauldrons, lit dramatically from below by forge fire. Crisp Path of Exile / Diablo II hand-painted dark fantasy portrait art, high contrast.
```

#### [x] P5.4 — Portret: Echo Piotrka Sodolskiego (`img/portraits/portrait_piotrek_echo.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary:** `256×256 px` (transparent PNG RGBA)
- **Prompt 1:1:**
```text
Dark fantasy ARPG character dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. Echo of Piotrek Sodolski, elusive dungeon fugitive: mischievous shadowy rogue-mage silhouette partially dissolving into glowing fiery-orange and arcane-violet portal smoke, smirking dimly beneath a high tattered dark collar with blazing amber eyes and floating arcane sparks. Crisp Path of Exile / Diablo II hand-painted dark fantasy portrait art, mysterious and dynamic.
```

#### [x] P5.5 — Portret: Król Szkieletów (`img/portraits/portrait_skeleton_king.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary:** `256×256 px` (transparent PNG RGBA)
- **Prompt 1:1:**
```text
Dark fantasy ARPG boss dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. The Skeleton King, Lord of the Throne of Bones: regal menacing bleached-bone skull wearing a jagged ancient blackened-gold iron crown, burning icy-violet soul fire inside empty eye sockets, heavy rusted royal pauldrons and tattered purple burial mantle. Crisp Diablo II / Path of Exile hand-painted dark fantasy portrait art, dramatic rim lighting.
```

#### [x] P5.6 — Portret: Książę Boruta (`img/portraits/portrait_boruta.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary:** `256×256 px` (transparent PNG RGBA)
- **Prompt 1:1:**
```text
Dark fantasy ARPG boss dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. Prince Boruta, Great Swamp Toad Demon Lord: menacing bloated warty emerald-peat giant toad aristocrat wearing a crooked rusted crown and high tattered crimson Polish kontusz collar, glowing golden-amber mushrooms sprouting on his shoulders, fierce glowing yellow-green slit eyes and faint cyan plasma glow from below. Crisp Diablo II / Path of Exile hand-painted dark fantasy portrait art, high contrast.
```

#### [x] P5.7 — Portret: Marzanna (`img/portraits/portrait_marzanna.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary:** `256×256 px` (transparent PNG RGBA)
- **Prompt 1:1:**
```text
Dark fantasy ARPG boss dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. Marzanna, Frozen Slavic Goddess of Eternal Winter: haunting regal ice-queen wearing an eerie pale cracked porcelain mask with intense glowing cyan eyes, crowned with frozen braided golden straw and jagged glacial icicle spires, white arctic fur collar dusted with frost and pale turquoise aurora light. Crisp Path of Exile / Diablo II hand-painted dark fantasy portrait art, high contrast.
```

#### [x] P5.8 — Portret: Arcyzegarmistrz Kronos (`img/portraits/portrait_kronos.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary:** `256×256 px` (transparent PNG RGBA)
- **Prompt 1:1:**
```text
Dark fantasy ARPG boss dialog bust portrait (256x256, shoulders-up 3/4 view, no UI frame, no text) on a fully transparent background. Arch-Clockmaker Kronos, Grand Chairman of Time: imposing dark-baroque gilded-brass sentinel with an ornate glowing golden Roman-numeral clockface instead of a human face, hooded bronze collar, radiant spinning golden astrolabe halo behind his head and crimson wax-sealed parchment cape shoulders, illuminated by molten gold and chrono-blue light. Crisp Path of Exile / Diablo II hand-painted dark fantasy portrait art, high contrast.
```

---

## 🧹 PRIORYTET P6 — Pełny Audyt „Zero Geometrii” (Likwidacja Wszystkich Pozostałych Placeholderów `ctx.*` + Drzewko UI = `35 plików`)

> [!IMPORTANT]
> **Wynik pełnego audytu kodu (`2026-12-29`):**
> Przeskanowano 100% aktywnego kodu renderującego (`horde_renderer.js`, `horde_predator_ai.js`, `horde_act2_biomes.js`, `horde_skill_tree_ui.js`, `horde_aim.js`, `horde_spell_entities.js`).
> - **Uwaga 1:** 10 głównych VFX Stylów Broni z Drzewka 2.0 (w tym **Bełt Balisty Oblężniczej `P4.3`** i **Deszcz Strzał `P4.2`**, które obecnie rysują się przez `ctx.lineTo`/`ctx.ellipse`!) znajduje się już wyżej w sekcji **`P4.1–P4.10`** — wystarczy je wygenerować i wpiąć.
> - **Uwaga 2:** Poniższa sekcja **`P6`** pokrywa **100% pozostałych placeholderów `ctx.*`** w całym silniku oraz w Drzewku Umiejętności `[T]` — z precyzyjnym doborem liczby klatek (`6×1`, `8×1`, `6×2`, `6×4`, `8×3`) pod 60 FPS i płynność animacji w `HordeRenderer`!
>
> **Dlaczego dokładnie taka liczba klatek?**
> - **Szybkie cięcia / rozbłyski (`0.18–0.35s`):** **`6 klatek` (`6×1` @ 18–24 FPS)** — K1: błysk inicjacji, K2–K3: szczyt cięcia/eksplozji, K4–K5: rozproszenie iskier, K6: zanik (zero „szarpania” na 60 Hz!).
> - **Pętle ciągłe (aury, wiązki, szczeliny, płomienie, stacje Kryjówki):** **`6 klatek` (`6×1` @ 10–14 FPS)** lub **`8 klatek` (`8×1` @ 12–16 FPS)** dla wielkich efektów heroicznych (Level-Up, Piorun Legendy, Czarna Dziura) — gwarantuje płynną pętlę bez zauważalnego „skoku”.
> - **Warianty tego samego obiektu (Parada vs Bariera, 4 Keystony, 3 Statusy):** **wielorzędowe arkusze `6×2` / `6×3` / `6×4`** — 1 request do generatora = 100% spójny styl i mniej plików do ładowania w `preload()`!

---

### 6A. Podstawowe Ataki Broni & Parada / Bariera Bohatera (`5 plików` — NAJWYŻSZY PRIORYTET WALKI!)

#### [x] P6.1 — Cięcie Miecza (`img/vfx/v3/sword_slash_arc_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (**`6×1`**, 6 kwadratów `256×256` @ 22 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawParticle` (`pt.kind === "slash"`, obecnie 2 łuki `ctx.arc`)
- **Prompt 1:1:**
```text
Horizontal 6-frame action slash VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG right-facing sword cleave arc sweep: Frame 1 sharp silver-gold glint starting at top-right; Frame 2-3 wide blazing crescent steel blade smear with hot white cutting edge, golden sparks and crimson wind-shear streaks sweeping violently across the right half; Frame 4-5 fragmented metallic light ribbons and trailing embers fading; Frame 6 thin dissipating spark wisps. Crisp Diablo II / Path of Exile hand-painted VFX, centered identically in every cell.
```

#### [x] P6.2 — Krwawe X-Cięcie Sztyletów (`img/vfx/v3/dagger_x_slash_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (**`6×1`**, 6 kwadratów `256×256` @ 24 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawParticle` (`pt.kind === "dagger_x"`, obecnie 2 krzywe `ctx.quadraticCurveTo` + kropka)
- **Prompt 1:1:**
```text
Horizontal 6-frame assassin slash VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG twin-dagger cross X-slash impact: Frame 1 first razor-sharp diagonal crimson-white slash streak; Frame 2 second intersecting diagonal slash completing a blazing symmetrical X with blinding white impact flash at center; Frame 3-4 violent scarlet blood-light splatters, steel sparks and violet-crimson energy arcs flaring from the X; Frame 5-6 fading jagged cross afterimage and embers. Crisp Path of Exile hand-painted VFX, centered in every cell.
```

#### [x] P6.3 — Sejsmiczny Krater Młota (`img/vfx/v3/hammer_seismic_slam_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (**`6×1`**, 6 kwadratów `256×256` @ 16 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawParticle` (`pt.kind === "hammer_slam"`, obecnie pożyczone `fire_wave` albo 7 ręcznych kresek pęknięć)
- **Prompt 1:1:**
```text
Horizontal 6-frame seismic slam VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective two-handed warhammer ground slam crater: Frame 1 blinding white-gold hammer impact burst; Frame 2-3 violent radial jagged lava-orange ground fissure cracks tearing outward in a 45-degree oval with flying glowing rock fragments and dust shockwave ring; Frame 4-5 glowing molten earth fracture network pulsing; Frame 6 cooling amber cracks fading into ash sparks. Crisp Diablo II / Path of Exile hand-painted VFX, centered identically in every cell.
```

#### [x] P6.4 — Błyskawiczna Strzała Łuku & Rykoszet (`img/vfx/v3/bow_ricochet_arrow_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (**`6×1`**, 6 prostokątów `256×128` @ 18 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawProj` (statyczny 1-klatkowy `arrow01.png` + gołe kreski smugi dla Łuku i *Łuku Rykoszetu*)
- **Prompt 1:1:**
```text
Horizontal 6-frame looping projectile VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG enchanted hunter arrow flying straight horizontally left-to-right: razor-sharp glowing emerald-gold wind-forged arrowhead and dark steel shaft trailing bright lime-white kinetic slipstream ribbons and electric wind sparks shimmering smoothly across all 6 frames. High contrast Path of Exile VFX, centered vertically.
```

#### [x] P6.5 — Kopuła Parady `[SPACJA]` & Bariera Ochronna (`img/vfx/v3/hero_guard_parry_dome_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×512 px` (**`6×2`**, 2 rzędy po 6 kwadratów `256×256` @ 14 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawHero` (sześciokąt `ctx.lineTo` dla Parady `[SPACJA]` + gołe kółko `ctx.arc` dla Bariery)
- **Prompt 1:1:**
```text
6x2 grid VFX sprite sheet (6 columns by 2 rows of equal 256x256 square frames, total 1536x512, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG protective hero shield domes (translucent glowing spherical energy shell with empty clear interior so the hero inside stays readable). Top row (Row 0, Frames 1-6): Golden Perfect Parry Ward — ornate gilded-gold hexagonal arcane shield barrier etched with blazing radiant holy runes and crisp golden deflection flares rotating smoothly across 6 frames. Bottom row (Row 1, Frames 1-6): Sapphire Arcane Barrier — serene translucent cyan-blue crystalline energy sphere with gentle shimmering arcane frost-glass facets pulsing smoothly across 6 frames. High contrast Path of Exile hand-painted VFX, centered identically in all 12 cells.
```

---

### 6B. Zaklęcia, Promienie, Błyskawice & Awans Poziomu (`7 plików`)

#### [x] P6.6 — Promień Światła (`img/vfx/v3/light_beam_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (**`6×1`**, 6 prostokątów `256×128` @ 18 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawBeams` (3 nakładające się kreski `ctx.stroke` + kropki dla zaklęcia *Promień Światła* i pod-wiązek)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping beam VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Holy Solar Light Beam shooting straight horizontally left-to-right across the full width of each cell: blinding pure-white sacred core wrapped in radiant molten-gold angelic energy flares, intricate golden rune motes and warm amber sunbeam waves flowing smoothly rightward across all 6 frames. High contrast Diablo II / Path of Exile VFX, centered vertically.
```

#### [x] P6.7 — Łańcuch Błyskawic (`img/vfx/v3/chain_lightning_arc_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (**`6×1`**, 6 prostokątów `256×128` @ 20 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawBolt` (standardowe łamane linie `ctx.lineTo` dla zaklęcia *Łańcuch Błyskawic* i wsparcia *Przeskok*)
- **Prompt 1:1:**
```text
Horizontal 6-frame looping electric arc VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Chain Lightning bolt stretching horizontally left-to-right from edge to edge: razor-crisp incandescent cyan-white forked electric plasma arc crackling with smaller violet-blue static branches and tiny electric sparks snapping dynamically across 6 distinct frames. High contrast Path of Exile VFX, centered vertically.
```

#### [x] P6.8 — Niebiański Piorun Legendy (`img/vfx/v3/sky_legendary_strike_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1024×512 px` (**`8×1`**, 8 pionowych klatek `128×512` @ 16 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawBolt` (`isSkyStrike` — pionowy `fillRect` + łamana kreska przy dropie Legendy/Unikatu!)
- **Prompt 1:1:**
```text
Horizontal 8-frame vertical sky-strike VFX sprite sheet (8 equal 128x512 tall vertical frames side by side in 1 horizontal row, 8x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy ARPG Legendary Loot Drop Sky Strike (Diablo III / Path of Exile iconic golden beam from heaven): Frames 1-2 blinding molten-gold and fiery-orange thunderbolt crashing straight down from top edge to bottom center; Frames 3-5 towering cathedral pillar of radiant golden light with exploding starburst flare and rising ember rings at the base; Frames 6-8 lingering majestic shimmering golden light column fading gracefully upward. High contrast hand-painted RPG VFX, bottom impact point aligned identically in every cell.
```

#### [x] P6.9 — Kolumna Awansu Poziomu (`img/vfx/v3/levelup_pillar_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `2048×384 px` (**`8×1`**, 8 pionowych klatek `256×384` @ 12 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawLevelUpFx` (`3× fillRect` + 2 elipsy `ctx.ellipse` + glify tekstowe `✦◈`)
- **Prompt 1:1:**
```text
Horizontal 8-frame heroic level-up VFX sprite sheet (8 equal 256x384 vertical frames side by side in 1 horizontal row, 8x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Hero Level-Up Ascension Pillar (Diablo II / Path of Exile style): Frames 1-2 sacred golden floor rune circle igniting at bottom center; Frames 3-5 colossal triumphant golden-white column of divine light erupting skyward with swirling ornate golden arcane glyphs, expanding concentric floor shockwave rings and spiralling celestial sparks; Frames 6-8 radiant gold pillar narrowing and dissolving into ascending starlight motes. High contrast hand-painted RPG VFX, ground center anchored near bottom of every frame.
```

#### [x] P6.10 — Fala Echa Zaklęcia (`img/vfx/v3/spell_echo_ripple_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (**`6×1`**, 6 kwadratów `192×192` @ 16 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawParticle` (`pt.kind === "echo_ripple"`, obecnie 2 elipsy `ctx.ellipse` + 6 kropek — używane przez Echo i *Chór Echa* Kostura)
- **Prompt 1:1:**
```text
Horizontal 6-frame expanding VFX sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Arcane Spell Echo Ripple: twin concentric luminous amethyst-violet and electric-cyan soundwave rune rings expanding gracefully outward across 6 frames, trailing shimmering arcane crystal chimes and faint spectral afterimages before dissolving cleanly on Frame 6. High contrast Path of Exile VFX, centered identically in every cell.
```

#### [x] P6.11 — Krwawy Wyrok & Pieczęć Krwi (`img/vfx/v3/blood_verdict_slash_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (**`6×1`**, 6 kwadratów `256×256` @ 18 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawParticle` (`pt.kind === "blood_verdict"` i `pt.kind === "blood_sigil"`, obecnie 2 proste kreski X i elipsa)
- **Prompt 1:1:**
```text
Horizontal 6-frame execution VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Blood Verdict Execution Finisher: Frame 1 glowing crimson ritual rune seal snapping onto target; Frames 2-3 colossal blazing scarlet-and-gold double guillotine X-slash tearing violently across the rune with bursting crimson blood-flame petals; Frames 4-6 shattering dark-ruby sigil shards and golden judgment sparks fading away. High contrast Path of Exile VFX, centered in every cell.
```

#### [x] P6.12 — Rozszczepienie Pocisku (`img/vfx/v3/fork_starburst_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×128 px` (**`6×1`**, 6 kwadratów `128×128` @ 20 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawParticle` (`pt.kind === "fork_starburst"`, obecnie 6 prostych kresek z centrum + biała kropka)
- **Prompt 1:1:**
```text
Horizontal 6-frame impact flash VFX sprite sheet (6 equal 128x128 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Projectile Fork / Prism Split impact burst: Frame 1 tight blinding white-cyan diamond flash; Frames 2-4 crisp six-pointed crystalline sapphire-and-silver star burst shooting sharp prismatic refraction rays outward; Frames 5-6 delicate sparkling ice-blue refraction dust fading out. High contrast Path of Exile VFX, centered in every cell.
```

---

### 6C. Aury Bohatera & Keystony Drzewka (`4 pliki`)

#### [x] P6.13 — Aura Szału Bojowego (`img/vfx/v3/hero_frenzy_aura_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (**`6×1`**, 6 kwadratów `192×192` @ 12 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawHero` (`frenzyStacks > 0` — przerywana elipsa + krążące kropki)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping ground aura VFX sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Combat Frenzy floor aura ring (empty clear center for hero): fierce blazing crimson-red and molten-gold serrated flame-rune ring with swirling hot ember streaks spinning energetically clockwise across 6 seamless frames. High contrast Path of Exile VFX, centered in every cell.
```

#### [x] P6.14 — Smuga Kroku Cienia & Pędu (`img/vfx/v3/hero_shadow_step_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×192 px` (**`6×1`**, 6 klatek `256×192` @ 16 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawHero` (`hasShadowStep` i `h.speedBuff > 0` — obecnie 3–4 poziome kreski `ctx.lineTo` za plecami bohatera!)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping speed-trail VFX sprite sheet (6 equal 256x192 frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Phantom Dash / Wind Haste slipstream wake flowing horizontally right-to-left: sleek translucent turquoise-cyan and pale-jade wind-blade ribbons, ghostly shadow-mist wisps and sharp speed sparks streaming dynamically across 6 seamless looping frames. High contrast Path of Exile VFX, centered in every cell.
```

#### [x] P6.15 — Aura Mocarza / Kastety THC (`img/vfx/v3/hero_thc_aura_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (**`6×1`**, 6 kwadratów `192×192` @ 10 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawHero` (`h.thcBuffTimer > 0` — obecnie 6 zwykłych kółek `ctx.arc` unoszących się do góry)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping buff aura VFX sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Emerald Fury / Herbal Power-Up rising aura (clear center for character): curling vibrant neon-emerald smoke ribbons intertwined with glowing golden-amber mystic sparks and shimmering green leaves rising and swirling smoothly upward across 6 seamless frames. High contrast hand-painted Path of Exile VFX, centered in every cell.
```

#### [x] P6.16 — 4 Aury Uniwersalnych Keystonów Drzewka (`img/vfx/v3/keystone_auras_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×768 px` (**`6×4`**, 4 rzędy po 6 kwadratów `192×192` @ 10 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawHeroKeystoneAuras` (4 ręczne romby `glass_god_pact`, kółko `mind_over_matter`, 2 półłuki `iron_fortress`, przerywana elipsa `blood_covenant` + pozostałe kółka Keystonów!)
- **Prompt 1:1:**
```text
6x4 grid looping aura VFX sprite sheet (6 columns by 4 rows of equal 192x192 square frames, total 1152x768, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Hero Keystone Floor Auras (each has a clear empty center for the hero and loops seamlessly across its 6 frames):
Row 0 (Glass God Pact): orbiting jagged crimson-ruby and golden glass crystal shards crackling with high-risk radiant scarlet energy.
Row 1 (Mind Over Matter / Archmage): ornate spinning sapphire-blue and indigo celestial mana-rune astrolabe halo with electric cyan sparks.
Row 2 (Iron Fortress / Colossal Bastion): heavy forged molten-amber and dark-gold interlocking shield-crest arcs glowing with unbreakable earth magic.
Row 3 (Blood Covenant / Monolith): haunting dark-crimson and rose-violet ritual blood-rune circle dripping glowing scarlet essence wisps.
High contrast Path of Exile hand-painted VFX, identically centered in all 24 cells.
```

---

### 6D. Zdarzenia Śród-Mapowe, Szczeliny Spawnu, Telegrafy & Statusy (`8 plików`)

#### [x] P6.17 — Szczelina Spawnu Fali (`img/vfx/v3/spawn_rift_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (**`6×1`**, 6 kwadratów `192×192` @ 12 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawSpawnRifts` (obecnie przerywane fioletowe elipsy `ctx.ellipse`!)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping ground portal VFX sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Monster Spawn Dimensional Rift on the dungeon floor: jagged tearing amethyst-violet and magenta void fissure crackling with dark purple lightning wisps and swirling summoning mist pulsing open across 6 smooth frames. High contrast Diablo II / Path of Exile VFX, centered in every cell.
```

#### [x] P6.18 — Krąg Rytuału Krwi z Pentagramem i Kielichami (`img/vfx/v3/event_blood_ritual_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (**`6×1`**, 6 kwadratów `256×256` @ 10 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawPhysicalMapEventFloor` (`ev.id === "blood_ritual"` — obecnie ręczny pentagram `ctx.lineTo` + 3 kółka kielichów!)
- **Prompt 1:1:**
```text
Horizontal 6-frame looping dark ritual floor VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Blood Ritual Event Circle on the arena floor: intricate hand-painted glowing crimson occult pentagram ring inscribed with gothic blood runes and three ornate glowing ruby blood chalices near its inner rim, pulsing intensely with rising scarlet ritual flames and golden sacrifice sparks across 6 seamless frames. High contrast Path of Exile Ritual League aesthetic, centered in every cell.
```

#### [x] P6.19 — Dłoń Wyłomu 2.0 (`img/vfx/v3/event_breach_hand_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (**`6×1`**, 6 kwadratów `192×192` @ 10 FPS, transparent PNG RGBA)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawPhysicalMapEventFloor` (`ev.id === "breach_v2"` — obecnie dosłowne emoji tekstowe `🖐️` w kółku `ctx.arc`!)
- **Prompt 1:1:**
```text
Horizontal 6-frame animated dark fantasy arena event prop sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down ARPG Clasped Breach Hand (Path of Exile Breach League iconic interactable): a terrifying gnarled obsidian-violet demonic clawed hand bursting straight up from a small glowing purple-gold rift crack in the ground, clutching a radiant golden-amethyst energy core between its fingers, flexing and beckoning ominously with drifting violet embers across 6 smooth looping frames. Crisp Path of Exile hand-painted dark fantasy style, anchored near bottom center of every cell.
```

#### [x] P6.20 — Krąg Wyłomu Hordy (`img/vfx/v3/event_breach_ring_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (**`6×1`**, 6 kwadratów `256×256` @ 10 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawBreachFloor` oraz `drawPhysicalMapEventFloor` (`breach_v2` — obecnie przerywane fioletowe elipsy `ctx.ellipse`)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping expanding boundary VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Breach Event Expanding Boundary Ring (clear dark interior): turbulent shimmering magenta-purple and lavender void-energy wall ring rippling with jagged cosmic static flames and eldritch wisps swirling around the perimeter across 6 seamless frames. High contrast Path of Exile Breach VFX, centered in every cell.
```

#### [x] P6.21 — Ognisty Korytarz Szarży & Drapieżnego Skoku (`img/vfx/v3/telegraph_charge_lane_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (**`6×1`**, 6 prostokątów `256×128` @ 16 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawEnemyTelegraphs` (`chargeTelegraph`, `rollTelegraph`), `drawHazard` (`shape === "lane"`) oraz `horde_predator_ai.js` (`leap_telegraph` — obecnie `fillRect` + ręczne strzałki `>>>`!)
- **Prompt 1:1:**
```text
Horizontal 6-frame looping danger telegraph VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG enemy Charge / Leap Attack Lane Telegraph pointing left-to-right: glowing crimson-red and hot-amber runic hazard runway bordered by sharp gothic warning rails, with blazing golden directional chevron arrows surging rapidly left-to-right down the center lane across 6 seamless looping frames. Ultra-readable high-contrast Path of Exile / Lost Ark boss telegraph style, fills width cleanly.
```

#### [x] P6.22 — Promień & Celownik Snajpera / Cięcia Widma (`img/vfx/v3/telegraph_sniper_laser_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (**`6×1`**, 6 prostokątów `256×128` @ 18 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawEnemyTelegraphs` (`aimTimer` — linia + kółko) oraz `horde_predator_ai.js` (`slash_telegraph` i `predatorSlashFx` — `fillRect` + kreska!)
- **Prompt 1:1:**
```text
Horizontal 6-frame looping danger sightline VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Enemy Sniper Sightline / Phantom Slash Telegraph stretching horizontally left-to-right: razor-thin blazing amber-gold and crimson targeting laser ribbon flanked by pulsing sharp lock-on tick marks and racing danger sparks flowing swiftly left-to-right across 6 crisp frames. Ultra-readable high-contrast Path of Exile combat telegraph VFX, centered vertically.
```

#### [x] P6.23 — Telegraf Stożkowy & Pierścień Bezpiecznego Środka (`img/vfx/v3/telegraph_cone_donut_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×512 px` (**`6×2`**, 2 rzędy po 6 kwadratów `256×256` @ 12 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawHazard` (`shape === "cone"` i `shape === "donut"` — obecnie `ctx.arc` + `fill("evenodd")`)
- **Prompt 1:1:**
```text
6x2 grid boss telegraph VFX sprite sheet (6 columns by 2 rows of equal 256x256 square frames, total 1536x512, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Boss Hazard Telegraphs:
Top row (Row 0, Frames 1-6): 90-degree Frontal Cone Cleave Telegraph pointing right from center-left vertex — glowing scarlet-orange runic fan sector filling outward with fiery warning glyphs and jagged golden rim arcs across 6 frames.
Bottom row (Row 1, Frames 1-6): Safe-Center Donut Ring Telegraph (top-down oval perspective) — blazing crimson-orange outer lethal shockwave ring etched with danger runes surrounding a crisp glowing emerald-green safe inner melee sanctuary ring pulsing steadily across 6 frames.
Ultra-readable high-contrast Path of Exile / Diablo IV dark fantasy combat telegraph style.
```

#### [x] P6.24 — Statusy Taktyczne na Wrogach: Odsłonięty / Ogłuszenie / Porażenie (`img/vfx/v3/status_overlays_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×384 px` (**`6×3`**, 3 rzędy po 6 kwadratów `128×128` @ 14 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawEnemy` (`shockTimer` zygzaki, `stunTimer` elipsa+gwiazdki, `cursedGroundTimer` elipsa) oraz `horde_predator_ai.js` (`exposedTimer` przerywana żółta elipsa)
- **Prompt 1:1:**
```text
6x3 grid enemy combat status VFX sprite sheet (6 columns by 3 rows of equal 128x128 square frames, total 768x384, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Enemy Status Overlays (seamless 6-frame loops):
Row 0 (Exposed / Parried Vulnerability): blazing golden-amber shattered-shield target sigil ring spinning sharply to signal +50% vulnerability.
Row 1 (Stunned Halo): orbiting golden-white four-pointed dizzy stars and glowing impact sparks circling smoothly in a tight flat oval halo above an enemy's head.
Row 2 (Shocked / Cursed Crackles): jagged electric yellow-cyan lightning arcs and amethyst curse-rune wisps snapping erratically around a clear center.
Crisp Path of Exile hand-painted VFX, identically centered in all 18 cells.
```

---

### 6E. Animowane Struktury Kryjówki, Areny & Zegar Aktu II (`8 plików`)

*(Podmienia ostatnie statyczne 1-klatkowe obrazki w Kryjówce/Arenie i ręczną wskazówkę zegara w Biomie 8!)*

#### [x] P6.25 — Animowana Kuźnia Ignisa (`img/props/v3/ignis_forge_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (**`6×1`**, 6 kwadratów `192×192` @ 10 FPS, transparent PNG RGBA)
- **Zastępuje placeholder:** statyczny `img/props/ignis_forge.png` w `drawHideoutStation`
- **Prompt 1:1:**
```text
Horizontal 6-frame animated dark fantasy hideout station sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down isometric ARPG Blacksmith Ignis's Gothic Runic Forge and heavy iron anvil: roaring molten-orange furnace mouth, pumping leather bellows, red-hot glowing rune sword resting on the anvil, and rising showers of bright amber sparks and warm firelight flickering across 6 seamless looping frames. Crisp Diablo II / Path of Exile hand-painted dark fantasy style, anchored near bottom center in every cell.
```

#### [x] P6.26 — Animowana Tablica Zleceń (`img/props/v3/contract_board_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (**`6×1`**, 6 kwadratów `192×192` @ 8 FPS, transparent PNG RGBA)
- **Zastępuje placeholder:** statyczny `img/props/contract_board.png` w `drawHideoutStation`
- **Prompt 1:1:**
```text
Horizontal 6-frame animated dark fantasy hideout station sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down isometric ARPG Gothic Oak Bounty Contract Board standing on dark iron-bound posts: tattered parchment wanted posters pinned with crimson wax seals fluttering gently in the breeze, topped by a small wrought-iron sanctuary lantern swaying softly with a warm golden flickering glow across 6 seamless looping frames. Crisp Path of Exile / Diablo II hand-painted style, anchored near bottom center.
```

#### [x] P6.27 — Animowany Stojak Broni (`img/props/v3/weapon_rack_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (**`6×1`**, 6 kwadratów `192×192` @ 8 FPS, transparent PNG RGBA)
- **Zastępuje placeholder:** statyczny `img/props/weapon_rack.png` w `drawHideoutStation`
- **Prompt 1:1:**
```text
Horizontal 6-frame animated dark fantasy hideout station sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down isometric ARPG Gothic Armory Weapon Rack made of dark oak and wrought iron displaying five iconic hero weapons side by side (broad sword, war bow, twin daggers, heavy warhammer, crystal elemental staff): a gentle shimmering golden-cyan runic sheen glides smoothly across the weapon blades and staff crystal across 6 seamless looping frames. Crisp Diablo II / Path of Exile hand-painted style, anchored near bottom center.
```

#### [x] P6.28 — Animowany Wóz Kupca Zdzisława (`img/props/v3/vendor_cart_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (**`6×1`**, 6 kwadratów `192×192` @ 8 FPS, transparent PNG RGBA)
- **Zastępuje placeholder:** statyczny `img/props/vendor_cart.png` w `drawHideoutStation`
- **Prompt 1:1:**
```text
Horizontal 6-frame animated dark fantasy hideout prop sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down isometric ARPG Traveling Merchant's Wooden Treasure Cart with tattered burgundy canopy, overflowing chest of gold coins, potion bottles and mysterious reliquaries: a brass lantern hanging from the front beam sways gently while tiny golden glints twinkle off the coins and potion glass across 6 seamless looping frames. Crisp Path of Exile / Diablo II hand-painted style, anchored near bottom center.
```

#### [x] P6.29 — Fizyczny Postument Urządzenia do Map (`img/props/v3/map_device_pedestal_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (**`6×1`**, 6 kwadratów `192×192` @ 10 FPS, transparent PNG RGBA)
- **Zastępuje placeholder:** `horde_renderer.js` → `drawHideoutPortal` (obecnie przerywana żółta elipsa `ctx.ellipse` pod etykietą `URZĄDZENIE DO MAP [M]`!)
- **Prompt 1:1:**
```text
Horizontal 6-frame animated dark fantasy hideout station sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down isometric ARPG Map Device Astrolabe Pedestal (Path of Exile Atlas Map Device style): an ornate circular dark-obsidian and gilded-brass stone altar console supporting interlocking spinning golden brass astrolabe rings and a levitating glowing azure-gold atlas compass crystal turning smoothly with arcane dust motes across 6 seamless looping frames. Crisp Path of Exile hand-painted style, anchored near bottom center.
```

#### [x] P6.30 — Animowany Kryształ Pędu & Obelisk Burzy (`img/props/v3/arena_shrines_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×384 px` (**`6×2`**, 2 rzędy po 6 kwadratów `192×192` @ 10 FPS, transparent PNG RGBA)
- **Zastępuje placeholder:** statyczne `haste_crystal.png` (`drawArenaProp`) i `storm_obelisk.png` (`drawPhysicalMapEventFloor` + żółte kółko `ctx.arc` na czubku!)
- **Prompt 1:1:**
```text
6x2 grid animated dark fantasy arena prop sprite sheet (6 columns by 2 rows of equal 192x192 square frames, total 1152x384, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down ARPG Interactive Arena Objects (seamless 6-frame loops, anchored near bottom center):
Top row (Row 0, Frames 1-6): Haste Crystal — levitating faceted electric-cyan and white wind-crystal shard hovering above a dark mossy rune plinth, rotating and shedding swift turquoise speed sparks.
Bottom row (Row 1, Frames 1-6): Storm Obelisk — tall carved blackened-granite gothic thunder obelisk wrapped in bronze lightning coils with a blazing golden-blue ball of crackling lightning flaring brightly at its spire tip.
Crisp Diablo II / Path of Exile hand-painted dark fantasy style.
```

#### [x] P6.31 — Animowane Bliźniacze Kapliczki: Furia vs Bastion (`img/props/v3/twin_shrine_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×384 px` (**`6×2`**, 2 rzędy po 6 kwadratów `192×192` @ 10 FPS, transparent PNG RGBA)
- **Zastępuje placeholder:** statyczny `twin_shrine.png` + kolorowa elipsa w `drawPhysicalMapEventFloor` (`ev.id === "twin_shrines"`)
- **Prompt 1:1:**
```text
6x2 grid animated dark fantasy arena shrine sprite sheet (6 columns by 2 rows of equal 192x192 square frames, total 1152x384, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. Dark Fantasy 2.5D top-down isometric ARPG Twin Choice Shrines (seamless 6-frame loops, anchored near bottom center):
Top row (Row 0, Frames 1-6): Shrine of Fury — dark gothic stone war-altar crowned with crossed flaming crimson-gold greatswords and roaring scarlet battle-fire rising upward.
Bottom row (Row 1, Frames 1-6): Shrine of Bastion — ancient cathedral marble sanctuary shrine crowned with a glowing sapphire-and-gold angel shield sigil radiating serene protective azure light motes.
Crisp Diablo II / Path of Exile hand-painted style.
```

#### [x] P6.32 — Złota Wskazówka Sekundnika Złotej Kancelarii (`img/vfx/v3/act2_clock_hand_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (**`6×1`**, 6 prostokątów `256×128` @ 12 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_act2_biomes.js` → `drawFloorTopology` (Biom 8 — ręczna żółta linia `ctx.lineTo` obracająca się jako wskazówka zegara!)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless looping beam/clock-hand VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down ARPG Celestial Clockwork Second-Hand Sweeping Beam pointing horizontally left-to-right: ornate filigree molten-gold astrolabe clock-hand lance glowing with shimmering golden time-sand wisps and faint chrono-blue energy ripples flowing cleanly along its gilded shaft across 6 smooth frames. High contrast Path of Exile dark baroque style, centered vertically.
```

---

### 6F. Drzewko Umiejętności UI `[T]` (`3 pliki` — Koniec z Unicode/Emoji i Gołym `ctx.arc`!)

#### [x] P6.33 — Arkusz 24 Malowanych Ikon Węzłów Drzewka (`img/ui/v3/skill_tree_icons_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `512×192 px` (**`8×3`**, 24 równe kwadraty `64×64`, transparent PNG RGBA)
- **Zastępuje placeholder:** `horde_skill_tree_ui.js` → `ICON_GLYPHS` (obecnie `ctx.fillText` rysujące systemowe znaki tekstowe `⚔`, `🛡`, `🏹`, `🔒` na wszystkich 221 węzłach!)
- **Dokładna kolejność 24 komórek (8 kolumn × 3 rzędy):**
  - **Rząd 0 (Bronie & Walka):** `[0] sword` (Miecz), `[1] shield` (Tarcza), `[2] bow` (Łuk), `[3] dagger` (Sztylety), `[4] hammer` (Młot 2R), `[5] staff` (Kostur), `[6] crit` (Kryt/Celownik), `[7] speed` (Skrzydło/Pęd)
  - **Rząd 1 (Żywioły & Statusy):** `[0] fire` (Ogień), `[1] ice` (Mróz), `[2] lightning` (Piorun), `[3] poison` (Trucizna/Czaszka), `[4] blood` (Krew/Kropla), `[5] spark` (Pryzmat/Reakcja), `[6] spells` (Księga/Zaklęcia), `[7] mana` (Kryształ Many)
  - **Rząd 2 (Obrona, Zasoby & Specjalne):** `[0] life` (Serce/HP), `[1] armor` (Kirys/Pancerz), `[2] potion` (Mikstura), `[3] boss` (Czaszka Tytana), `[4] crown` (Korona Keystona), `[5] star` (Serce Run — Start), `[6] lock` (Złoto-Czerwona Kłódka Wykluczenia), `[7] reaction` (Wybuch Żywiołów)
- **Prompt 1:1:**
```text
8x3 grid RPG passive skill tree icon sheet (8 columns by 3 rows of equal 64x64 square icons, total 512x192, no borders, no frames, no grid lines, no text) on a fully transparent background. Crisp high-contrast Path of Exile / Diablo II hand-painted dark fantasy gothic gold-and-jewel RPG emblem icons (each centered cleanly in its 64x64 cell):
Row 0 (left to right): 1 steel broadsword, 2 gothic kite shield, 3 hunter war bow, 4 crossed assassin daggers, 5 heavy two-handed warhammer, 6 crystal arcane staff, 7 glowing crimson critical starburst eye, 8 winged golden swift boot.
Row 1 (left to right): 9 blazing orange flame, 10 faceted cyan snowflake crystal, 11 electric yellow lightning bolt, 12 glowing emerald venom drop & fang, 13 ruby crimson blood drop, 14 iridescent elemental prism diamond, 15 glowing violet arcane grimoire rune, 16 radiant sapphire mana crystal.
Row 2 (left to right): 17 gothic ruby vitality heart, 18 forged iron plate breastplate, 19 glowing red-gold alchemist flask, 20 horned boss skull, 21 ornate royal golden keystone crown, 22 luminous eight-pointed origin rune star, 23 crimson-and-iron sealed padlock, 24 swirling elemental fusion vortex.
Consistent medieval dark-fantasy hand-painted style, bright readable silhouettes on dark backgrounds.
```

#### [x] P6.34 — Rozbłysk Odblokowania Węzła Drzewka (`img/ui/v3/skill_node_unlock_burst_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (**`6×1`**, 6 kwadratów `192×192` @ 16 FPS, `#000000` pod additive)
- **Zastępuje placeholder:** `horde_skill_tree_ui.js` → `drawFrame` (`bursts` — obecnie gołe kółko `ctx.arc`!)
- **Prompt 1:1:**
```text
Horizontal 6-frame UI unlock burst VFX sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy RPG Passive Skill Node Allocation Burst (Path of Exile style): Frame 1 sharp white-gold rune flash; Frames 2-4 ornate expanding filigree golden sunburst ring radiating crisp astral sparks and fiery gold flares; Frames 5-6 delicate drifting golden stardust ring fading smoothly away. High contrast hand-painted RPG UI VFX, centered identically in every cell.
```

#### [x] P6.35 — Gotyckie Tło Konstelacji Drzewka (`img/ui/v3/skill_tree_constellation_bg.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1024×1024 px` (pojedynczy obraz 1:1, bezszwowy / radialny ciemnogotycki background)
- **Zastępuje placeholder:** `horde_skill_tree_ui.js` → `drawFrame` (obecnie płaski radial gradient + 3 cienkie okręgi `ctx.arc` i 3 linie `ctx.lineTo`!)
- **Prompt 1:1:**
```text
1024x1024 square dark fantasy gothic astronomical parchment-and-obsidian constellation backdrop (no text, no UI buttons, no bright foreground objects). Path of Exile passive skill tree background aesthetic: deep midnight obsidian-indigo stone cosmos subtly inlaid with ultra-dark antique bronze astrolabe rings, faint celestial compass roses, ancient tarnished brass zodiac filigree arcs and very subtle deep-nebula twilight mist. Very low contrast dark value range (10%-25% brightness) specifically engineered so bright golden skill nodes and glowing path lines remain 100% crisp and readable on top.
```

---

## 🌟 PRIORYTET P7 — Plan: 5 Nowych Game-Changing Stylów Broni (4. Styl dla Każdej Broni = `10 plików`)

> [!NOTE]
> **Status:** Projekt koncepcyjny (do wygenerowania i wpięcia po zatwierdzeniu planu 4. Stylów Broni). Każdy nowy styl ma **2 dedykowane arkusze PNG (`6×1` lub `8×1`)**, dzięki czemu od pierwszego dnia wdrożenia będzie w **100% „Zero Geometrii”**!

### 7A. Miecz — Styl #4: *Błysk Skrytego Miecza (Flicker Strike)*
#### [x] P7.1 — Smuga Błysku Teleportu (`img/vfx/v3/sword_flicker_dash_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (**`6×1`**, 6 prostokątów `256×128` @ 22 FPS, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame dash-slash VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Sword Flicker Strike instant teleport-slash streak shooting horizontally left-to-right: razor-sharp blinding silver-white steel blade ribbon wrapped in crimson blood-lightning arcs and trailing golden afterimage sparks exploding across the full width from Frame 1 flash to Frame 6 dissipating wake. High contrast Path of Exile VFX, centered vertically.
```
#### [x] P7.2 — Krzyżowe Rozcięcie Błysku (`img/vfx/v3/sword_flicker_cross_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (**`6×1`**, 6 kwadratów `256×256` @ 20 FPS, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame finisher VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Flicker Strike 3rd-Jump Cross-Slash Finisher: colossal symmetrical blazing silver-and-crimson four-way steel cross cut tearing open at center with explosive golden-white anime-gothic sword-shockwave rings and flying sparks across 6 crisp frames. High contrast Path of Exile VFX, centered in every cell.
```

### 7B. Łuk — Styl #4: *Gniazdo Runicznych Balist (Ballista Totems)*
#### [x] P7.3 — Runiczna Wieżyczka Balistyczna (`img/vfx/v3/bow_turret_ballista_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1152×192 px` (**`6×1`**, 6 kwadratów `192×192` @ 12 FPS, transparent PNG RGBA, **patrzy w PRAWO**)
- **Prompt 1:1:**
```text
Horizontal 6-frame animated dark fantasy deployable turret sprite sheet (6 equal 192x192 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text, no ground shadow) on a fully transparent background. All 6 frames face RIGHT in 3/4 top-down 2.5D RPG perspective: Runic Siege Ballista Turret (Path of Exile Siege Ballista Totem style) built from dark oak, forged iron-and-gold limbs and a glowing emerald-amber arcane bowstring mounted on a sturdy tripod pedestal. Frames 1-2 sturdy ready stance with glowing emerald bolt loaded; Frame 3 tense full-draw charging golden rune sparks; Frame 4 explosive recoil firing forward with bright lime-gold muzzle flash; Frames 5-6 smooth mechanical reload back to ready stance. Crisp Path of Exile / Diablo II hand-painted style, anchored near bottom center.
```
#### [x] P7.4 — Bełt Salwy Zaporowej Balisty (`img/vfx/v3/bow_turret_shot_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×128 px` (**`6×1`**, 6 prostokątów `256×128` @ 20 FPS, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame looping projectile VFX sprite sheet (6 equal 256x128 rectangular frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Runic Ballista Turret Bolt flying horizontally left-to-right: heavy glowing emerald-and-gold feathered siege dart wrapped in spiralling turquoise rune rings and razor wind sparks streaking cleanly rightward across 6 smooth frames. High contrast Path of Exile VFX, centered vertically.
```

### 7C. Sztylety — Styl #4: *Krwawa Nić Żniwiarza (Sanguine Tether / Detonate Marks)*
#### [x] P7.5 — Wbity Sztylet Kotwiczący (`img/vfx/v3/dagger_embedded_blade_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `768×128 px` (**`6×1`**, 6 kwadratów `128×128` @ 12 FPS, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame looping mark VFX sprite sheet (6 equal 128x128 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Embedded Shadow-Blood Dagger Mark: a curved razor-sharp spectral crimson-and-violet assassin dagger impaled diagonally downward, vibrating menacingly with a pulsing dark-ruby harvest rune ring and dripping glowing scarlet energy wisps across 6 seamless frames. High contrast Path of Exile VFX, centered in every cell.
```
#### [x] P7.6 — Eksplozja Wyrwania Ostrzy (`img/vfx/v3/dagger_rend_pull_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (**`6×1`**, 6 kwadratów `256×256` @ 18 FPS, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame detonation VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D ARPG Sanguine Rend Blade-Rip Explosion: Frame 1 violent converging scarlet-violet shadow threads snapping taut; Frames 2-4 brutal radial eruption of crimson blood-mist blades, shimmering amethyst dagger-shards and razor shockwave rings ripping outward; Frames 5-6 drifting crimson embers and fading shadow smoke. High contrast Path of Exile VFX, centered in every cell.
```

### 7D. Młot Dwuręczny — Styl #4: *Spirala Kuźni Tytana (Orbital Hammer)*
#### [x] P7.7 — Wirujący Młot Grawitacji (`img/vfx/v3/hammer_orbital_throw_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (**`6×1`**, 6 kwadratów `256×256` @ 20 FPS, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame seamless spinning projectile VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down ARPG Thrown Orbital Forge Warhammer (Diablo II Blessed Hammer / Thor Mjolnir Spiral style): a massive white-hot molten-gold and blackened-iron warhammer spinning violently 360 degrees inside a blazing circular ring of volcanic lava fire, glowing forge sparks and gravity wind-streaks, rotating cleanly 60 degrees clockwise per frame for a seamless 360-degree spin loop. High contrast Diablo II / Path of Exile VFX, centered identically in every cell.
```
#### [x] P7.8 — Eksplozja Złapania Rozżarzonego Młota (`img/vfx/v3/hammer_catch_burst_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `1536×256 px` (**`6×1`**, 6 kwadratów `256×256` @ 16 FPS, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 6-frame shockwave VFX sprite sheet (6 equal 256x256 square frames side by side in 1 horizontal row, 6x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Titan Forge Catch Nova: Frame 1 incandescent white-gold impact flash; Frames 2-4 wide circular wave of molten-orange magma flames, forged golden rune rings and showering anvil embers expanding smoothly around a clear center; Frames 5-6 glowing heat ripples fading away. High contrast Path of Exile VFX, centered in every cell.
```

### 7E. Kostur Żywiołów — Styl #4: *Osobliwość Pustki (Black Hole Singularity)*
#### [x] P7.9 — Wirująca Czarna Dziura (`img/vfx/v3/staff_singularity_loop_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `2048×256 px` (**`8×1`**, 8 kwadratów `256×256` @ 14 FPS, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 8-frame seamless looping cosmic vortex VFX sprite sheet (8 equal 256x256 square frames side by side in 1 horizontal row, 8x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down oval perspective Arcane Black Hole Singularity (Diablo III Wizard Black Hole / Path of Exile Void Sphere style): pitch-black event horizon core ringed by a blindingly bright swirling accretion disk of deep-violet, electric-magenta and pale-cyan starlight plasma pulling inward spiralling gravity streams and cosmic stardust across 8 ultra-smooth 45-degree-rotated seamless frames. High contrast hand-painted Path of Exile VFX, centered identically in every cell.
```
#### [x] P7.10 — Kolaps Kwantowy Osobliwości (`img/vfx/v3/staff_singularity_collapse_sheet.png`) — ✅ GOTOWE (plik na dysku)
- **Wymiary / Siatka:** `2048×256 px` (**`8×1`**, 8 kwadratów `256×256` @ 18 FPS, `#000000` pod additive)
- **Prompt 1:1:**
```text
Horizontal 8-frame ultimate implosion-explosion VFX sprite sheet (8 equal 256x256 square frames side by side in 1 horizontal row, 8x1 grid, no borders, no grid lines, no text) on pure solid pitch-black #000000 background for additive blending. Dark Fantasy 2.5D top-down ARPG Black Hole Quantum Collapse Finisher: Frames 1-2 violent inward gravitational crush pulling neon-violet lightning into a tiny blinding white pinpoint; Frames 3-5 cataclysmic radial cosmic supernova shockwave ring of ultraviolet plasma, shattered starlight shards and electric cyan ripples exploding across the entire cell; Frames 6-8 vast fading nebula ring and drifting starlight embers. High contrast Path of Exile VFX, centered identically in every cell.
```

---

## 3. Jak wpiąć wygenerowane pliki w 1 minutę?

1. Zapisz wygenerowane pliki pod dokładnymi ścieżkami z powyższych sekcji (albo wrzuć całą paczkę do tymczasowego folderu i napisz do agenta: *„sprawdź i podepnij nowe grafiki z folderu X”*).
2. Jeśli któryś plik wygenerował się z jednolitym tłem (np. zielonym/różowym/białym) lub lekko przesuniętymi klatkami, **agent automatycznie wytnie tło, wyrówna stopy w każdej komórce i przytnie do idealnej siatki `3×1` / `4×1` / `6×1`**!
3. Agent przełączy flagi w kodzie:
   - `scripts/content_catalog.js` → `V070_ASSETS` (`needsNanoBanana: false`) + 15 mobów Aktu II w `EXPANSION_ENEMIES` + 6 unikatów w `BOSS_UNIQUES`
   - `scripts/modules/horde_act2_biomes.js` → `ACT2_MODULAR_KIT` (`ready: true`) + docelowe `idleSheet` / `attackSheet` / `specialSheet` Bossów
   - `scripts/modules/horde_story.js` → `SPEAKERS.*.portrait`
4. Na koniec odpalamy `node -c scripts/horde_game.js` oraz `npm test` — 100% PASS!
