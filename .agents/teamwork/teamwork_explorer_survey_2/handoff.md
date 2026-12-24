# Handoff Report — `teamwork_explorer_survey_2` (Phase 2 & Phase 3 Survey)

**Summary:** Mapped all Phase 2 (Arena `3420×1860`, Camera, Rendering/Frustum Culling, Obstacles, Map Affixes VFX, Minimap/Indicators) and Phase 3 (5 Biomes, 25 Tactical Mob Roles, `v2` sprite sheets, dead/broken mob behaviors, and test assertions) across `scripts/horde_game.js`, `scripts/content_catalog.js`, `img/`, and `tests/`. Key blockers/gotchas found: `tests/horde_game.test.cjs:24` asserts `ARENA_BOX.minY >= 400` (while `implementation_plan_v0_7_0.md` specifies `minY: 380`), `tests/content_catalog.test.cjs:595,642` strictly asserts `20` `EXPANSION_ENEMIES` (`4` per biome), and four existing `v2` behavior fields (`isLaserBeam`, `keepDistance`, `splashRadius`, `lifestealRatio` on casters, `piercing` on enemy projectiles) are defined in `content_catalog.js` but ignored or overwritten in `horde_game.js`.

---

## 1. Observation

### Area 1 — Arena, Camera, Rendering, Collisions & Spawn (`scripts/horde_game.js`)

- **Arena & Camera Constants (`scripts/horde_game.js:22-39`):**
  ```js
  const CANVAS_W = 1280;
  const CANVAS_H = 720;
  const CAMERA_ZOOM = 0.76;
  const WORLD_W = 2280;
  const WORLD_H = 1200;
  const FLOOR_MIN_X = 90;
  const FLOOR_MAX_X = WORLD_W - 90;
  const FLOOR_MIN_Y = 405;
  const FLOOR_MAX_Y = 1130;
  const ARENA_BOX = { minX: FLOOR_MIN_X, maxX: FLOOR_MAX_X, minY: FLOOR_MIN_Y, maxY: FLOOR_MAX_Y };
  ```
- **Hardcoded `770` Hero Start Y & Prop Center Exclusion:**
  - `scripts/horde_game.js:1080-1081`: `hero: { x: WORLD_W * 0.5, y: 770, ... }`
  - `scripts/horde_game.js:2647-2648`: `this.hero.x = WORLD_W * 0.5; this.hero.y = 770;` (at `1200` height `(405+1130)/2 = 767.5`; for `3420×1860` with `380..1760`, center Y is `1070`).
  - `scripts/horde_game.js:2704`: `_spawnArenaProps()` checks `dist(px, py, WORLD_W * 0.5, 770) < 160` (`px += 220`).
- **Camera Update & Renderer Camera:**
  - `HordeEngine.updateCamera(dt, snap)` (`scripts/horde_game.js:2977-2992`): uses `viewW = CANVAS_W / CAMERA_ZOOM`, `viewH = CANVAS_H / CAMERA_ZOOM`, clamps `targetX` in `[0, WORLD_W - viewW]` and `targetY` in `[0, WORLD_H - viewH]`.
  - `HordeRenderer.snapCamera()` (`scripts/horde_game.js:9369-9380`) & `HordeRenderer.render()` (`scripts/horde_game.js:9560-9576`): duplicates camera math into `this.camX`, `this.camY`, syncs `eng.cameraX`/`eng.cameraY`, then at `9585-9586` calls `ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM); ctx.translate(-this.camX, -this.camY);`.
- **Background Loading & Rendering (`preload` & `drawBg`):**
  - Note: Method is named `drawBg(ctx, biome)` (there is no `drawArenaBackground` or `drawProps`; props use `drawArenaProp`).
  - `HordeRenderer.preload()` (`scripts/horde_game.js:9417-9482`): loads `img/backgrounds/v2/arena_5_orbit.png` (L9431), `BIOMES.forEach(b => this.getImg(b.bg))` (L9451-9452), `ENEMIES` (`img/enemies/animated/${k}_${st}.png`, L9457-9459), `EXPANSION_ENEMIES` (`sp.sheet`, `idle`, `walk`, etc., L9460-9466), `ContentCatalog.V055_ASSETS` (`hero`, `props`, `vfx`, `ui`, L9469-9478).
  - `HordeRenderer.drawBg(ctx, biome)` (`scripts/horde_game.js:10509-10522`):
    ```js
    const bg = this.getImg(biome.bg);
    if (bg && bg.complete && bg.naturalWidth > 0) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bg, 0, 0, WORLD_W, WORLD_H);
      ctx.restore();
    } ...
    ctx.fillStyle = biome.tint;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ```
  - On disk, `img/backgrounds/v2/arena_1_throne.png` .. `arena_5_orbit.png` are all `2280 x 1200` RGB PNGs. Stretching them to `3420 x 1860` causes blur/aspect distortion; `HordeRenderer` currently has **no `CanvasPattern` cache** and **no frustum culling** in `render()` (`scripts/horde_game.js:9588-9627` iterates and draws all corpses, props, enemies, loot, particles, hazardZones, poisonClouds unconditionally).
- **Minimap / `[TAB]` Keybind Status:**
  - `HordeApp.bindEvents()` (`scripts/horde_game.js:13554-13640`) has NO `Tab` handler (`KeyW/A/S/D`, `Space`, `KeyH`, `KeyQ`, `KeyE`, `KeyL`, `KeyM`, `KeyP`, `Escape`, `KeyR`, `KeyV`, `KeyB`, `KeyF`, `Digit1-3`). No minimap renderer exists in `HordeRenderer`.
- **Edge Indicators (`drawEdgeIndicators`, `scripts/horde_game.js:12163-12222`):**
  - Only checks horizontal bounds (`e.x < leftEdge` / `e.x > rightEdge`, L12169-12172) and clamps `y` to `[150, CANVAS_H - 180]` (L12187). Enemies directly above or below the camera inside `[leftEdge, rightEdge]` are NEVER indicated (`top`/`bottom` edges missing; loot/gems/Empowered items are NEVER indicated).
- **Props & Obstacle Collision:**
  - `_spawnArenaProps()` (`scripts/horde_game.js:2695-2718`): spawns 4-5 random `"barrel" | "pillar" | "crystal"` props (`radius: 38 / 42 / 34`) with no minimum clearance guarantee (`>= 260px` not enforced).
  - Hero movement (`updateHeroMovementAndAttack`, `scripts/horde_game.js:3039-3040`): only clamps `FLOOR_MIN_X..FLOOR_MAX_X`, `FLOOR_MIN_Y..FLOOR_MAX_Y` — **zero collision** with `pillar` or other obstacles.
  - Enemy movement (`updateEnemies`, `scripts/horde_game.js:8239-8535`): only clamps `ARENA_BOX.minX..maxX`, `minY..maxY` — **zero collision** with `arenaProps`.
  - Hero projectiles (`updateProjectiles`, `scripts/horde_game.js:8850-8855`): only check `prop.kind === "barrel"` (detonates barrel). Do not collide with `pillar`.
  - Enemy projectiles (`updateProjectiles`, `scripts/horde_game.js:8960-8977`): check `prop.kind === "pillar"` (`dist(p.x, p.y, prop.x, prop.y - 28) <= prop.radius + p.radius`), decrementing `prop.hp -= 1` (from `4` to `0`, then `prop.active = false`).
  - `solar_pylons` (`scripts/horde_game.js:3328-3347`): ray-segment check (`_pointToSegDist` at L3339) ignores obstacles/pillars. No enemy laser beam system exists yet.
  - `drawArenaProp` (`scripts/horde_game.js:10273-10327`): draws shadow ellipse, `explosive_barrel` (`V055_ASSETS.vfx.barrel_idle`), `stone_pillar.png` (`96×96`), `haste_crystal.png` (`74×74`) + radial glow.
- **Wave Spawning, `aliveCap` & Rift/Edge Ratios:**
  - `WAVE_PLAN` (`scripts/horde_game.js:344-350`):
    - W1: `quota: 30, packMin: 5, packMax: 8, interval: 2.7, magicChance: 0.30, rares: 1, eventAfter: 1`
    - W2: `quota: 36, packMin: 6, packMax: 9, interval: 2.5, magicChance: 0.48, rares: 1`
    - W3: `quota: 42, packMin: 7, packMax: 10, interval: 2.4, magicChance: 0.56, rares: 2, eventAfter: 2`
    - W4: `quota: 46, packMin: 7, packMax: 11, interval: 2.2, magicChance: 0.62, rares: 2`
    - W5: `quota: 1, isBossWave: true`
  - `updateWaveDirector` (`scripts/horde_game.js:4478-4528`):
    - L4518: `const aliveCap = 26 + Math.min(4, Math.round((totals.aliveCapBonus || 0) * 0.25));` (currently `26..30`). Note `dense_swarms` in `content_catalog.js:2627` grants `aliveCapBonus: 18` (`Math.min(4, ...)` caps it at `+4`).
  - `spawnPack` (`scripts/horde_game.js:4675-4732`):
    - L4692: `const riftCount = Math.round(count * 0.65);` (currently 65% rifts / 35% edges; `rad = 280 + this.rng() * 240` with NO obstacle collision check).
    - L4716-4723: remaining `35%` spawn at `x = -45..` or `WORLD_W + 45..` (world edges, NOT current camera edges!).
    - L4859 (`boss` phase 2 adds in `updateEnemies:8459`) & `spawnEnemy` default (`L4588`) & `spawnBreachPack` (`L5166`) also use `WORLD_W + 40`.

---

### Area 2 — Map Affixes on Canvas, `drawTotems`, `shadowBlur`/`filter`/`arc`/`stroke`

- **`ctx.shadowBlur` & `ctx.filter` (`scripts/horde_game.js`):**
  - `grep_search` for `ctx\.(shadowBlur|filter)\s*=` in `scripts/horde_game.js` returned **0 matches** (verified by `tests/horde_game.test.cjs:677-681`). Comments only at L9484, 9660, 10999, 11073, 11584, 12094, 12399. (Legacy `scripts/autobattler.js` has `ctx.shadowBlur` / `ctx.filter`, untouched).
- **Exact Map Affix Locations (Engine + Renderer):**

| Map Mod ID | Engine Init / Runtime Lines | Renderer Lines & Current Implementation / Geometry Debt |
|---|---|---|
| `meteor_shower` | `L3263-3280` (`radius: 92`, `duration: 1.35`, pushes to `hazardZones` with `vfxKey: "meteor_drop"`), impact `L9001-9016` (`spawnVfxSprite("meteor_drop")`) | `drawHazard` (`L10566-10605`) draws ONLY `telegraph_sigil` on floor while charging — **Bug #6:** no falling meteor comet during telegraph (unlike `skyMeteors` at `L10953-10984`), no lingering crater sheet. |
| `acid_fissures` | `L3309-3325` (`radius: 78`, `duration: 1.1`, `vfxKey: "acid_fissure"`), pool spawn `L9018-9020` (`poisonClouds`) | `drawHazard` (`L10566`) during telegraph; `drawPoisonClouds` (`L10898-10926`) draws `acid_fissure` (`256×160`) scaled to `radius * 2.15 × radius * 1.08` (78px pool is small; no vertical acid geyser sheet on burst). |
| `solar_pylons` | `L3328-3347` (`beamLength` hardcoded `620` in X / `340` in Y ellipse-like `cos*620, sin*340`, `safeCenter: 75`, `_pointToSegDist <= 24`, no obstacle check) | `drawMapModVisuals` (`L10110-10212`): `storm_obelisk.png` + `fire_wave` + `torch_flame` + **manual `ctx.stroke()` lineWidth `28±4` linearGradient ribbon** at `L10144-10156`, plus `620` reach too short for `3420×1860`. |
| `frost_gale` | `L3283-3306` (`push = galeDir * 145 * dt`, `hero.x` `0.65×`, enemies `1.15×`) | `drawMapModVisuals` (`L10215-10228`): **Bug #6:** draws **16 bare `ctx.stroke()` diagonal lines** (`lineWidth = 2.2`, `wx + ms.galeDir * 75, wy + 8`) — zero sprite sheet or vignette! |
| `volatile_blood` | `handleEnemyDeath` (`L7366-7375`): `enemy.rarity === "magic"` pushes generic `hazardZones` (`radius: 105`, `duration: 1.2`, no `vfxKey`) | `drawHazard` (`L10566-10605`): uses generic red `telegraph_sigil` + `barrel_explosion` fallback at `L9002` instead of a swelling blood orb + `corpse_boom`. |
| `blood_eclipse` | Init `L2626-2634` (3 torches, `x: minX+380+i*680`, `y: minY+180+rng*340`, `radius: 155`); runtime `L3350-3358` | `drawMapModVisuals` (`L10092-10107`): **Bug #6:** draws **bare `ctx.arc()` radial gradients** (`L10103`), no physical candelabra/brazier sprites or `+20% KRYT` zone marker. |
| `ancient_caches` *(plan: `old_stashes`)* | Init `L2635-2644` (3 caches, `x: minX+320+i*740`, `y: minY+140+rng*440`); runtime `L3361-3378` (radius `68`, 8-mob rift) | `drawMapModVisuals` (`L10231-10246`): draws **`ctx.ellipse` ring (`L10239-10240`)** + static `76×76` `img/props/stash_chest.png` (no animated chest sheet or light pillar). |
| `immortal_escort` | `spawnEnemy` (`L4660-4671`): `rarity === "rare"`, `isShieldTotem: true`, `radius: 230`; `damageEnemy` (`L6935-6942`): `55%` DR | `drawTotems` (`L10741-10896`): **Bug #6:** **100% manual geometry** — 3 `ctx.ellipse` rings (`L10762, 10772, 10780`), `ctx.arc` focus reticle (`L10799`), polygon stepped base (`L10812-10819`), polygon tapered pillar (`L10822-10830`), stroked runes (`L10835-10842`), diamond crystal polygons (`L10847-10862`). |

- **Other Notable `ctx.arc`/`ctx.stroke` Main VFX in `HordeRenderer`:**
  - `drawSpawnRifts` (`L10249-10271`): dashed `ctx.ellipse` + filled `ctx.ellipse` (no portal sprite sheet).
  - `drawPhysicalMapEventFloor` (`L10329-10454`): `blood_ritual` (pentagram `ctx.stroke`, chalice `ctx.arc`, blood stream `ctx.arc`), `storm_obelisk` (triangle `ctx.stroke`, `ctx.ellipse`, `ctx.arc`), `breach_v2` (dashed `ctx.ellipse`, `ctx.arc` + emoji `"🖐️"`), `twin_shrines` (`ctx.ellipse`).
  - `drawBreachFloor` (`L10524-10544`): dashed `ctx.ellipse`.
  - `drawEnemyTelegraphs` (`L10607-10739`): charger rounded-rect corridor + chevrons, heavy_ranged dashed line + `ctx.arc` reticle, bomber `ctx.ellipse` fuse ring.
  - `drawParticle` (`L12553-12745`): `dagger_x` (`L12611-12650` quadratic arcs), `slash` (`L12718-12732` `ctx.arc`), `ring` fallback (`L12606-12610`).
  - `drawBeams` (`L11061-11100`): layered `ctx.stroke()` lines (`lineCap="round"`).
  - `drawOrbitals` (`L10999-11019`): 4-segment `ctx.stroke()` ribbon trail.

---

### Area 3 — 5 Biomes, 25 Tactical Mob Roles & `v2` Sprite Sheets

- **Current Biome Roster (`BIOMES`, `scripts/horde_game.js:182-273`):**
  1. `throne_of_bones`: `mobs: ["crypt_guard", "bone_archer", "grave_hexer", "forge_hound"]`, boss `SkeletonKing` (`summons: "bone_archer"`).
  2. `burning_abyss`: `mobs: ["cinder_imp", "basalt_golem", "furnace_maw", "forge_hound"]`, boss `MagmaColossus` (`summons: "cinder_imp"`).
  3. `shadow_cathedral`: `mobs: ["shadow_stalker", "void_bellkeeper", "grave_hexer", "crypt_guard"]`, boss `ShadowGargoyle` (`summons: "shadow_stalker"`).
  4. `forge_of_souls`: `mobs: ["soul_automaton", "furnace_maw", "basalt_golem", "forge_hound"]`, boss `Ignis` (`summons: "forge_hound"`).
  5. `ufo_orbit`: `mobs: ["orbital_drone", "cosmic_knight", "void_acolyte", "plasma_tick"]`, boss `UfoLichwaly` (`summons: "orbital_drone"`).
- **How `spawnPack` (`scripts/horde_game.js:4675-4732`) Currently Mixes Old & New Mobs:**
  - `lead` and `alt` are picked from `biome.mobs` (old `ENEMIES` in Biomes 1–4!).
  - `baseExp` and `eliteExp` come from `ContentCatalog.getExpansionEnemiesForBiome(biome.id)` (`4` `EXPANSION_ENEMIES` per biome).
  - In rift packs (`L4705-4710`): `i % 3 === 2` spawns `baseExp`, `i === 1` (`waveIdx >= 1`, `55%` chance) spawns `eliteExp`, otherwise spawns `lead`/`alt` (`ENEMIES`!). In edge packs (`L4720-4722`): `2/3` are `ENEMIES`, `1/3` are `baseExp`. Thus Biomes 1–4 spawn mostly legacy `ENEMIES`, while Biome 5 `ufo_orbit` already lists `EXPANSION_ENEMIES` in `biome.mobs`.
- **Legacy `ENEMIES` (`scripts/horde_game.js:276-324`):**
  - 10 entries (`crypt_guard`, `bone_archer`, `grave_hexer`, `cinder_imp`, `basalt_golem`, `furnace_maw`, `shadow_stalker`, `void_bellkeeper`, `forge_hound`, `soul_automaton`) using `img/enemies/animated/${k}_${st}.png`.
- **Expansion Enemies (`scripts/content_catalog.js:1600-2293`):**
  - `ENEMY_ROLES` (`L1600-1657`): 8 roles (`bruiser`, `charger`, `volatile_bomber`, `totem_summoner`, `heavy_ranged`, `ranged`, `caster`, `swarmer`). Does NOT yet have `roller`, `cage_architect`, `commander`, `specialist`, `pressure` (or mapped role tags).
  - `EXPANSION_ENEMIES` (`L1659-2293`): 20 `v2` mobs (`4` per biome).
- **Bug #5 & Dead/Incomplete Mob Behaviors (Verified Across Both Files):**
  1. **`orbital_drone` (`content_catalog.js:2162-2192`):** `role: "heavy_ranged"`, `behavior.isLaserBeam: true`, `behavior.piercing: true`.
     - **Bug #5 (`horde_game.js:8416-8439`):** In `updateEnemies`, when `e.role === "heavy_ranged"` finishes `aimTimer`, line `8433` unconditionally pushes `{ ..., sprite: "img/projectiles/arrow01.png", ... }`. `isLaserBeam` is NEVER referenced anywhere in `horde_game.js`! Also `p.pierce` is NOT set on enemy projectiles (`L8426-8436`), and `updateProjectiles` (`L8958-8991`) always splices enemy projectiles on first hero hit (so `piercing: true` on `soul_ballista` and `orbital_drone` is also dead).
     - Note `spawnEnemy` (`L4618`) sets `e.projSprite = (beh && beh.projectileSprite) ? "img/projectiles/arrow01.png" : null;`, which is unused for `heavy_ranged` anyway.
  2. **`tomb_wraith` (`content_catalog.js:1759-1787`):** `role: "ranged"`, `behavior.keepDistance: 250`.
     - `keepDistance` is NEVER read in `horde_game.js`. In `updateEnemies` (`L8492-8496`), enemies only move closer when `d > e.range` (`430`) and stand completely still once `d <= e.range` — it never backs away when `d < 250`.
  3. **`magma_salamander` (`content_catalog.js:1854-1882`):** `role: "caster"`, `behavior.splashRadius: 56`.
     - `splashRadius` is NEVER read in `horde_game.js`. `performEnemyAttack` (`L8696-8706`) fires a normal straight single-target projectile with no mortar lob, no AoE splash, and no fire pool.
  4. **`blood_cultist` (`content_catalog.js:1916-1944`):** `role: "caster"`, `behavior.lifestealRatio: 0.2`.
     - `lifestealRatio` is ONLY checked inside `if (e.role === "charger" && e.behavior)` (`horde_game.js:8359-8360`). In `performEnemyAttack` (`L8696-8706`) and `updateProjectiles` (`L8982`), `p.sourceEnemy` is saved, but `lifestealRatio` is never applied on projectile hit, and no 3-shot fan or Commander-healing behavior exists.
  5. **`iron_ripper` (`content_catalog.js:2129-2157`):** Currently `role: "charger"` (Forge of Souls). Planned in `v0.7.0` Section 5 to become Forge's `roller` (with rotation + bounce + Pinball Stun).
  6. **`void_acolyte` (`content_catalog.js:2225-2261`):** Currently `role: "totem_summoner"` (Orbita Lichwały). Planned in `v0.7.0` Section 5 to either serve as Orbit's `cage_architect` (Kustosz Polowy) or be replaced/adapted.
  7. **`plasma_tick` (`content_catalog.js:2263-2292`):** Currently `role: "volatile_bomber"` (Orbita Lichwały). Planned in `v0.7.0` Section 5 to apply a gentle pull on hero (`1.0s`) before detonation.
- **On-Disk `img/enemies/v2/*_sheet.png` Audit (`file` output):**
  - All **20** sheets exist on disk:
    `abyssal_spider_sheet.png`, `blood_cultist_sheet.png`, `bone_shieldbearer_sheet.png`, `cathedral_gargoyle_sheet.png`, `cosmic_knight_sheet.png`, `crypt_necromancer_sheet.png`, `dread_lancer_sheet.png`, `ember_sapper_sheet.png`, `hellforge_smith_sheet.png`, `infernal_charger_sheet.png`, `iron_ripper_sheet.png`, `magma_salamander_sheet.png`, `obsidian_mauler_sheet.png`, `orbital_drone_sheet.png`, `plasma_tick_sheet.png`, `ripper_ghoul_sheet.png`, `soul_ballista_sheet.png`, `spark_cauldron_sheet.png`, `tomb_wraith_sheet.png`, `void_acolyte_sheet.png`.
  - **Dimensions:** Every single file is `768 x 256, 8-bit/color RGBA, non-interlaced` (`3` horizontal frames of `256 x 256`, `facesLeft: true`).
  - How `drawEnemy` renders them (`scripts/horde_game.js:11699-11741`): frame `0` = idle, `0 <-> 1` = walk/march cycle (`walkBob`), `2` = attack/special/charge/aim/fuse. Flips X when `e.facing > 0` (`facesLeft: true`).

---

### Area 4 — Existing Tests That Will Be Affected (`tests/`)

1. **`tests/horde_game.test.cjs`:**
   - `L20`: `assert.equal(H.WORLD_W, 2280);` → will fail when `WORLD_W = 3420`.
   - `L21`: `assert.equal(H.WORLD_H, 1200);` → will fail when `WORLD_H = 1860`.
   - `L24`: `assert.ok(H.ARENA_BOX.minY >= 400 && H.ARENA_BOX.maxY < H.WORLD_H, "Hero floor must stay strictly below wall horizon");` → **CRITICAL:** `implementation_plan_v0_7_0.md` sets `ARENA_BOX.minY = 380` (with wall panorama `0..380`), which would fail `>= 400` unless this assertion is updated to `>= 380`!
   - `L354-359`: asserts all keys in `H.ENEMIES` still have `img/enemies/animated/${k}_${st}.png` on disk (keep `ENEMIES` exported and files intact as planned).
   - `L452-476`: tests `crypt_necromancer` (`totem_summoner`), `ripper_ghoul`, `orbital_drone` (`drone.isExpansion === true`).
   - `L605-631`: tests camera clamping inside `2280×1200` bounds (uses `H.WORLD_W`, `H.WORLD_H`, `H.ARENA_BOX` dynamically, except test title string).
   - `L917-928`: tests `eng.arenaProps.length >= 3` and `detonateBarrel(barrel)` (expects at least one `barrel` in `arenaProps`!).
2. **`tests/content_catalog.test.cjs`:**
   - `L584-658`: `test("EXPANSION_ENEMIES defines exactly 20 new v2 Dark Fantasy mobs (4 per biome), ZERO Tiny RPG paths", ...)`:
     - `L595`: `assert.equal(keys.length, 20)` → will fail if new `v0.7.0` mobs are added directly to `EXPANSION_ENEMIES` without updating this test.
     - `L596`: `assert.deepEqual(keys.slice().sort(), allExpectedKeys.slice().sort())` → hardcoded 20 keys!
     - `L604`: `assert.ok(Catalog.ENEMY_ROLES[enemy.role])` → requires any new roles (`roller`, `cage_architect`, `commander`, etc.) to be registered in `Catalog.ENEMY_ROLES` with valid `name`, `desc`, `svgIcon`, `color`.
     - `L621-631`: strictly enforces `img/enemies/v2/${key}_sheet.png`, `256×256`, `3` frames, `facesLeft: true`, `tint: null` for every entry in `EXPANSION_ENEMIES`.
     - `L635-637`: requires `EXPANSION_ENEMIES` to cover all 8 legacy roles (`bruiser`, `charger`, `volatile_bomber`, `totem_summoner`, `heavy_ranged`, `ranged`, `caster`, `swarmer`). Watch out if replacing `iron_ripper` (`charger`), `void_acolyte` (`totem_summoner`), or `plasma_tick` (`volatile_bomber`)!
     - `L640-644`: `assert.equal(list.length, 4)` per biome!
     - `L647-657`: hardcoded checks on `bone_shieldbearer`, `crypt_necromancer`, `soul_ballista`, `void_acolyte` (`totemStatus === "chill"`, `allyHasteMul === 1.2`), and the 4 `bruiser` keys!
3. **`tests/balance_sim.cjs`:**
   - `L284-287`, `L321-324`: uses `H.ARENA_BOX.minX/maxX/minY/maxY` dynamically (compatible with `3420×1860`, though bot steering does not yet steer around obstacles).
4. **`tests/audio_engine.test.cjs`:**
   - `L800-806`: checks `H.BIOMES` IDs map to 5 BGM tracks (`throne_of_bones`, `burning_abyss`, `shadow_cathedral`, `forge_of_souls`, `ufo_orbit`). Must keep these 5 biome IDs unchanged.

---

## 2. Logic Chain

1. **Why Arena Expansion Needs `CanvasPattern` + Frustum Culling + Camera-Edge Spawning:**
   - Current `drawBg` (`horde_game.js:10514`) stretches a single `2280×1200` image to `WORLD_W × WORLD_H`. Scaling to `3420×1860` (`2.94×` floor area) without tiled `512×512` `CanvasPattern` floors would blur pixel art and break the upper wall horizon (`y = 0..380`).
   - Current `render()` (`horde_game.js:9588-9627`) draws every entity regardless of viewport bounds (`this.camX .. this.camX + viewW`, `this.camY .. this.camY + viewH`). Adding frustum culling keeps 60 FPS on a `3×` larger arena.
   - Current `spawnPack` (`horde_game.js:4716-4723`) spawns 35% of mobs at `x < 0` or `x > WORLD_W`. On `WORLD_W = 3420`, mobs would walk up to `~2000px` off-screen; switching to `85%` obstacle-safe Runic Rifts near hero + `15%` at current camera edges solves travel delay.
2. **Why Obstacle & Beam Collision Must Be Unified:**
   - Currently hero (`L3039`) and enemies (`L8239-8535`) ignore `arenaProps`, and `solar_pylons` (`L3339`) + enemy lasers (`heavy_ranged`) have no obstacle/pillar raycast. Adding a shared obstacle circle-sliding helper (for hero, enemies, and `roller` bounce detection) plus line-circle intersection for enemy projectiles/lasers/pylons ensures pillars/obstacles provide real tactical cover and drive Pinball Stun.
3. **Why Map Affix Visuals & `drawTotems` Violate `AGENTS.md` Zero-Geometry Rule:**
   - `frost_gale` (`L10215`), `blood_eclipse` (`L10092`), `ancient_caches` (`L10231`), `solar_pylons` ribbon (`L10144`), `meteor_shower` telegraph (`L3275`/`L10566`), `volatile_blood` (`L7366`), and `drawTotems` (`L10741`) rely on `ctx.stroke`, `ctx.arc`, `ctx.ellipse`, or manual polygons instead of multi-frame PNG sprite sheets.
4. **Why `EXPANSION_ENEMIES` Migration Requires Careful Role Mapping & Test Updates:**
   - `tests/content_catalog.test.cjs:584-658` encodes the `v0.5.0` 20-mob/8-role contract (`length === 20`, `4 per biome`, exact keys, `void_acolyte.behavior.totemStatus === "chill"`, all 8 roles covered). Adding the new `v0.7.0` mobs/roles requires updating `ENEMY_ROLES` and `tests/content_catalog.test.cjs` together (and keeping `H.ENEMIES` + `img/enemies/animated/*` intact for `tests/horde_game.test.cjs:354`).

---

## 3. Caveats

- Only Phase 2 & Phase 3 areas (`scripts/horde_game.js` arena/camera/rendering/spawn/AI/projectiles/affixes, `scripts/content_catalog.js` roles/enemies/map mods/V055_ASSETS, `img/` v2 enemies & backgrounds/props, `tests/`) were investigated. Phase 1 balance/gem/Atlas math and HTML/CSS UI modals were out of scope for this survey (`teamwork_explorer_survey_1` / `survey_3`).
- `scripts/horde_game.js` line numbers reflect the current pre-Phase-1 codebase (`v0.6.1`); if Phase 1 edits `scripts/horde_game.js` first, line numbers in `horde_game.js` will shift slightly downward.
- Did not inspect `index.html` or `horde.css` since Minimap/HUD canvas overlays are rendered on `#game-canvas` (though check `horde.css` if any DOM wrapper is added for Minimap).

---

## 4. Conclusion

1. **Phase 2 Ready Targets:**
   - Update constants at `scripts/horde_game.js:26-39` (`WORLD_W = 3420`, `WORLD_H = 1860`, `FLOOR_MIN_Y = 380`, `FLOOR_MAX_Y = 1760`) and hero center Y (`1081, 2648, 2704` from `770` to `1070`).
   - Refactor `HordeRenderer.preload` (`L9417`), `drawBg` (`L10509` → 3-layer wall + `512×512` `CanvasPattern` floor + biome medallion), and `render()` (`L9588-9627` → frustum culling).
   - Upgrade `_spawnArenaProps` (`L2695`) to 4–5 biome obstacle templates (`>= 260px` clearance, preserving at least 1 `barrel` for `tests/horde_game.test.cjs:919`), add circle-sliding collision in `updateHeroMovementAndAttack` (`L3039`) and `updateEnemies` (`L8239-8535`), and add ray/circle obstacle blocking for enemy projectiles (`L8961`), enemy lasers, and `solar_pylons` (`L3339`).
   - Raise `aliveCap` (`L4518`, e.g. configurable base `30–34`), shift `spawnPack` (`L4692-4723`) to `85%` obstacle-safe rifts + `15%` camera-edge spawns, extend `drawEdgeIndicators` (`L12163`) to 360° + valuable loot, and add Minimap + `[TAB]` toggle in `HordeRenderer` and `HordeApp.bindEvents` (`L13554`).
   - Replace Bug #6 geometry in `drawMapModVisuals` (`L10092-10247`), `meteor_shower` (`L3263` / `skyMeteors` or `drawHazard`), `volatile_blood` (`L7366`), `acid_fissures` (`L3309` / `L10898`), and `drawTotems` (`L10741`) with `v0.7.0` multi-frame PNG sheets.
2. **Phase 3 Ready Targets:**
   - Implement `roller` (+ pillar bounce + Pinball Stun), `cage_architect` (4-layer anti-softlock Jarvan cage + destructible segments + `75°` exit gate), `commander` (banner + aura + Morale Break), and wire the 4 broken/missing `v2` behaviors: `orbital_drone` `isLaserBeam` (`L8426-8436`) + enemy `piercing` (`L8979`), `tomb_wraith` `keepDistance` (`L8492`), `magma_salamander` mortar `splashRadius` (`L8696`), and `blood_cultist` 3-fan + Commander heal (`L8696`).
   - Switch `BIOMES[*].mobs` (`L182-273`) and `spawnPack` (`L4675`) to spawn the 25 tactical roles cleanly while keeping `H.ENEMIES` + `img/enemies/animated/*` intact for legacy test compatibility.
   - Update affected assertions in `tests/horde_game.test.cjs` (`L20-24, 605`) and `tests/content_catalog.test.cjs` (`L584-658`).

---

## 5. Verification Method

- Run syntax and test suites after Phase 2 & Phase 3 changes:
  ```bash
  node -c scripts/content_catalog.js && node -c scripts/horde_game.js && npm test
  ```
- Verify zero `ctx.shadowBlur` / `ctx.filter` assignments:
  ```bash
  rg -n "ctx\.(shadowBlur|filter)\s*=" scripts/horde_game.js
  ```
- Verify all `v2` and new `v3` PNG assets exist and match expected dimensions:
  ```bash
  file img/enemies/v2/*_sheet.png
  ```
- **Invalidation Conditions:** Any Phase 1 edits to `scripts/horde_game.js` will shift line numbers cited above (re-verify via `rg -n` on function names like `updateWaveDirector`, `spawnPack`, `drawMapModVisuals`, `drawTotems`, `drawEdgeIndicators`).
