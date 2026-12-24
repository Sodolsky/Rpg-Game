# Handoff Report — `teamwork_explorer_survey_1` (Balance & Engine Survey Explorer)

**Summary:** Baseline `npm test` passes **10/10** (`v0.6.1`). All Phase 1 & Phase 4 Balance, Economy, `del_orbit`, Elemental Reactions, and Atlas 11+ targets have been mapped to exact lines and formulas across `scripts/horde_game.js`, `scripts/content_catalog.js`, `tests/horde_game.test.cjs`, `tests/content_catalog.test.cjs`, and `tests/balance_sim.cjs`, including **7** `55` level caps (1 more than the 6 noted in the plan) and **6** specific test assertions in `tests/horde_game.test.cjs` that will need updating when `v0.7.0` balance/economy rules land.

---

## 1. Observation

### Baseline Test Verification (`npm test`)
Command: `npm test` (`node --test tests/*.test.cjs`)
Result: **10/10 PASS, 0 FAIL** (`affixes`, `audio_engine`, `autobattler`, `buffs`, `content_catalog`, `elites`, `horde_game`, `phase2`, `phase3`, `shop`).

---

### Area 1: Death Explosions, Chain Prevention, Crit/Status Flags & `recordDamage`

1. **`handleEnemyDeath(enemy, lastOpts, st)`** (`scripts/horde_game.js:7224-7387`):
   - `activeSupTier(id)` (`L7274-7283`):
     ```js
     const activeSupTier = (id) => {
       let sum = 0;
       for (const s of this.spellSlots) {
         if (!s.unlocked || !s.spellId) continue;
         for (const g of this.getSlotSupportGems(s)) {
           if (g.gemId === id) sum += (g.tier || 1);
         }
       }
       return sum;
     };
     ```
     Currently **sums** tiers across all sockets instead of taking `Math.max(...)` (`maxSupTier`).
   - **Chain prevention:** Currently each explosion only checks its own `source` (`lastOpts.source !== "ice_boom"`, `"blood_boom"`, `"power_corpse_boom"`, `"death_detonation"`). There is NO shared `lastOpts.isDeathExplosion` flag.
   - **4 Death Explosions:**
     | ID | Trigger & Guard | Current Formula & Radius | Crit & Status Flags | Supporting / Sync Locations |
     |---|---|---|---|---|
     | `eff_ice_boom` | `L7284-7299`: `enemy.chillTimer > 0 && iceBoomT > 0 && lastOpts.source !== "ice_boom"` | `Math.min(Math.round(enemy.maxHp * Math.min(0.36, 0.12 + iceBoomT * 0.04)), Math.max(12, Math.round(st.spellPower * 3.5)))`, rad `170` (`L7286-7289, 7297`) | `allowCrit` omitted (crits **enabled**), `applyChill: true` (spreads Chill) | Gem desc `horde_game.js:500-505`; `_computeSpellMath` `L6014, 6031` (`0.35 + iceBoomTier * 0.14`, `${18 + iceBoomTier * 7}% HP`) |
     | `eff_blood_boom` | `L7302-7315`: `(enemy.bleedTimer \|\| 0) > 0 && bloodBoomT > 0 && lastOpts.source !== "blood_boom"` | `Math.min(Math.round(enemy.maxHp * Math.min(0.34, 0.11 + bloodBoomT * 0.04)), Math.max(12, Math.round(st.attackDmg * 3.5)))`, rad `155` (`L7304-7307, 7313`) | `allowCrit` omitted (crits **enabled**), `applyBleed: true` (spreads Bleed) | Gem desc `horde_game.js:518-523`; `_computeSpellMath` `L6015, 6032` (`0.32 + bloodBoomTier * 0.12`, `${16 + bloodBoomTier * 6}% HP`) |
     | `corpse_explosion_30` | `L7318-7334`: `this.hasItemPower("corpse_explosion_30") && lastOpts.source !== "power_corpse_boom"` | `Math.min(Math.max(10, Math.round(enemy.maxHp * 0.18 * pScale)), Math.max(20, Math.round(Math.max(st.attackDmg, st.spellPower) * 3.2 * pScale)))`, rad `155 * (st.aoeMult \|\| 1)` (`L7320-7324`) | `allowCrit: false`, `applyBleed: true` (spreads Bleed) | `content_catalog.js:175-191`; `computeBuildDpsReport` `L6397-6405` (`18%`, `3.2×`) |
     | `death_detonation` | `L7337-7346`: `enemy.burnTimer > 0 && this.hasTrait("death_detonation") && lastOpts.source !== "death_detonation"` | `Math.round(enemy.maxHp * 0.22)` (**NO CAP!**), rad `120` (`L7338, 7344`) | `allowCrit` omitted (crits **enabled**), `applyBurn: true` (spreads Burn) | `content_catalog.js:1147-1164` (says `115 px`, `22%`); `_resolveSourceOrigin` `L5400-5403` (says `22% maks. HP`); `computeBuildDpsReport` `L6449-6467` |
2. **Bug #7 — Overkill in `recordDamage` (`scripts/horde_game.js:6959-6975` & `5503-5634`):**
   - `damageEnemy(enemy, rawDmg, opts = {}, st = null)` at `L6959-6975` reduces `enemy.es` and `enemy.hp` without capturing `prevHp` / `prevEs` before subtraction, then calls:
     - `L6974`: `this.damageWindow.push({ t: this.time, dmg });`
     - `L6975`: `this.recordDamage(dmg, opts);`
   - Thus `dmgLog` and `damageWindow` record full `dmg` including overkill beyond `prevHp + prevEs` (for non-dummy targets).
   - `recordDamage(dmg, opts = {})` is defined at `L5503-5634`.

---

### Area 2: 6 Elemental Reactions (`tryTriggerElementalReactions`)

- **Combat execution (`scripts/horde_game.js:7133-7222`):**
  - Invoked from `damageEnemy` (`L7122-7124`): `if (!opts.isReaction && !opts.isDot && enemy.hp > 0) this.tryTriggerElementalReactions(enemy, isCrit, opts, s);`
  - `enemy.reactionCooldowns` initialized in `spawnEnemy` (`L4651`) and guarded in `tryTriggerElementalReactions` (`L7136`). `enemy.lastReactionAt` does not exist yet — can be initialized in `spawnEnemy` (`L4651`, e.g., `lastReactionAt: -99`) and set inside `triggerFx` (`L7141-7149`, e.g., `enemy.lastReactionAt = now;`).
  - Current formulas & CDs:
    1. `frost_shatter` (`L7152-7161`): `st.attackDmg * 0.85 * rMul`, rad `125`, CD `2.6s`
    2. `hellfire_burst` (`L7164-7174`): `(st.spellPower * 1.05 + Math.min(enemy.maxHp * 0.05, st.spellPower * 1.55)) * rMul`, rad `140`, CD `3.4s`
    3. `acid_detonation` (`L7177-7190`): `st.attackDmg * 0.22 * stacks * rMul`, rad `130`, CD `3.2s` (+ poisonCloud `rDmg * 0.35`, `3.0s`)
    4. `open_vein` (`L7193-7200`): `st.attackDmg * 0.82 * rMul`, CD `3.5s` (+ `bleedAmpTimer = 3.5`, heal `2.5% maxHp`)
    5. `blood_storm` (`L7203-7212`): `st.attackDmg * 0.65 * rMul` × up to `3` targets (`170px`), CD `3.4s`
    6. `frozen_chains` (`L7215-7220`): `frozenChainTimer = 1.1`, `stunTimer >= 0.70` (non-boss), CD `4.0s`
- **Sync locations:**
  - `computeBuildDpsReport` (`scripts/horde_game.js:6565-6682`) duplicates the reaction formulas and formula strings.
  - `ELEMENTAL_REACTIONS` (`scripts/content_catalog.js:2957-3055`) holds older descriptive text & `params` (`1.35`, `1.50`, `0.35`, `1.20`, `0.95`).
  - `_resolveSourceOrigin` (`scripts/horde_game.js:5427-5431`).

---

### Area 3: `del_orbit` and `orbit_blades`

- **Definitions & Perks:**
  - `SPELLS.orbit_blades` (`scripts/horde_game.js:369-373`): `baseCd: 4.2, manaCost: 5, scale: 0.95`.
  - `RUNES.del_orbit` (`scripts/horde_game.js:480-485`): `shortStat: (t) => ${Math.min(6, 2 + t)} kule / 4s`, `desc: (t) => ... ${Math.min(6, 2 + t)} sfery ... przez 4s!`.
  - `SKILL_TIER_PERKS.orbit_blades` (`scripts/content_catalog.js:3354-3359`): T2 `+2 ostrza na starcie i +22% prędkość wirowania`, T3 `+1.5s czasu trwania i +28px zasięgu orbity`, T4 `wysysają +3% HP i biją +20% w krwawiących`, T5 `Minimum 8 wirujących ostrzy + Krwawa Nowa przy rzuceniu!`.
- **Casting (`tryCastSpellSlot`, `scripts/horde_game.js:3833-3836` & `3980-4026`):**
  - `L3834`: `case "del_orbit": orbitCount += Math.min(6, 2 + t);`
  - `L3982-3989`:
    - `baseOrbit = spell.id === "orbit_blades" ? (2 + skillT + (skillT >= 2 ? 2 : 0)) : 0;`
    - `count = Math.min(12, baseOrbit + orbitCount + multiAdd);`
    - `if (spell.id === "orbit_blades" && skillT >= 5) count = Math.max(8, count);`
    - `dur = (spell.id === "orbit_blades" ? (3.8 + (skillT >= 3 ? 1.5 : 0)) : 4.4) + (spell.id === "orbit_blades" && orbitCount > 0 ? 1.0 : 0);`
    - `bladeDmg = Math.max(2, Math.round(rawDmg * 0.72 * pierceMul));`
    - `while (this.orbitals.length + count > 24) this.orbitals.shift();` (note: `orbiting_blades_proc` item power at `L3662-3687` also enforces `> 24` at `L3669`!).
  - Note: `spellSlots` (`L1025-1030`) do not currently store a `slotIdx` property, and `orbitals` (`L3991-4005`) do not store `slotIdx` / `ownerSlotId`.
- **Hit Loop & ICD (`updateOrbitals`, `scripts/horde_game.js:4367-4392`):**
  - Uses per-orbital `o.hitCdMap.get(e.id)` with `0.36s` cooldown (`L4376-4377`). No shared per-slot ICD (`orbitSlotHitCd`) exists; multiple orbs from the same cast each hit the same target independently.
- **DPS Calculator (`_computeSpellMath`, `scripts/horde_game.js:5762-5765` & `5875-5894`):**
  - Mirrors old `orbitCount += Math.min(6, 2 + t)`, `perHitRaw = Math.max(2, Math.round(rawBase * 0.72 * pierceMul))`, `hitsSingle = Math.min(count * 3.4, (dur / 0.56) * Math.min(4.0, count * 0.65))`, `hitsAoe = hitsSingle * 2.6`.

---

### Area 4: Economy, Gem Drops, Zdzisław, Contracts, Gamble & Main Shop

1. **Gem Drop Sources & Rates:**
   - **Mob Kills (`rollLoot`, `scripts/horde_game.js:7790-7812`):**
     - Map 1 starter pity (`L7794-7803`): `_firstSkillDropped` at `totalKills >= 14 || enemy.rarity === "rare"`, `_firstSupportDropped` at `_firstSkillDropped && (totalKills >= 55 || enemy.rarity === "rare")`.
     - Ongoing (`L7806-7811`): `rare`: `Math.min(0.08, 0.042 * (totals.gemBonus || 1))`, `magic`: `Math.min(0.006, 0.0028 * (totals.gemBonus || 1))`. No `mLvl` multiplier exists.
   - **Breach 1.0 (`updateBreach`, `L5200-5202`):** `0.10 * (totals.gemBonus || 1)`.
   - **Physical Events (`_completePhysicalEvent`, `L5076-5079`):** `breach_v2` `0.10`, `storm_obelisk` `0.08`, others `0.06`, multiplied by `(totals.gemBonus || 1)`.
   - **Boss (`handleBossDefeated`, `L8162-8168`):** `if (firstClear || this.rng() < 0.14 * (totals.gemBonus || 1))` (currently 100% on *every* tier's first clear) + `totals.guaranteedBossExtraGems` (`gem_seal` map mod).
2. **Zdzisław Vendor Stock & Gem Prices (`scripts/horde_game.js:2031-2122`):**
   - `getVendorReferenceLevel()` (`L2031-2033`): `clamp(Math.round(this.level || 1), 1, MAX_PLAYER_LEVEL)`.
   - `getBaseMapGold(refLvl)` (`L2035-2037`): `Math.round(500 * (1 + (Math.max(1, refLvl) - 1) * 0.085))`. (Note: `generateItem` at `L783` and `generateBossUniqueItem` at `L879` use `500 * (1 + (baseMLvl - 1) * 0.12)`).
   - `refreshVendorStock` (`L2064-2118`):
     - Gem slots (`L2093`): `eco.VENDOR_GEM_SLOTS || 2` (`ECONOMY_V06.VENDOR_GEM_SLOTS = 2` at `content_catalog.js:3323`). Slot `0` is always Skill, slot `1` is always Support (`L2095`).
     - Gem prices (`L2070-2072`, `L2099-2101`):
       `epicRefScale = (1 + (playerLvl - 1) * 0.085) * Math.pow(1.022, playerLvl - 1) * 1.58;`
       `epicRefPrice = Math.max(460, Math.round((52 + playerLvl * 14 + epicRefScale * 75) * 1.35));`
       `skillPrice = Math.round(epicRefPrice * (gTier === 2 ? 1.95 : 1.15));`
       `supPrice = Math.round(epicRefPrice * (gTier === 2 ? 1.65 : 0.90));`
       At Lv 1 (`baseMapGold = 500`): `supPrice = 414g` (`0.83×`), `skillPrice = 529g` (`1.06×`).
       At Lv 25 (`baseMapGold = 1520`): `epicRefPrice = 1094`, `supPrice = 985g` (`0.65×`), `skillPrice = 1258g` (`0.83×`).
       At Lv 50 (`baseMapGold = 2583`): `epicRefPrice = 3415`, `supPrice = 3073g` (`1.19×`), `skillPrice = 3927g` (`1.52×`).
       This is far below the requested `~2.2-2.8× baseMapGold` for Support and `~3.0-3.5× baseMapGold` for Skill Gem!
3. **Contracts (`BOUNTY_CONTRACTS`, `scripts/content_catalog.js:3424-3635`):**
   - 5 of 10 contracts currently reward `gemCount: 1`:
     1. `bounty_event_master` (`L3482`, target: 3 events)
     2. `bounty_boss_hunter` (`L3503`, target: 2 bosses)
     3. `bounty_flawless_modded` (`L3524`, target: 1 map >=3 mods, 0 portals lost)
     4. `bounty_shock_burn` (`L3566`, target: 20 reactions)
     5. `bounty_horde_cleaner` (`L3629`, target: 500 kills)
4. **Gamble (`gambleVendorSlot`, `scripts/horde_game.js:2142-2170`) & Main Shop (`L2075-2090`):**
   - `getVendorGambleCost()` (`L2045-2048`): `Math.max(95, Math.round(this.getBaseMapGold() * 0.22))`.
   - `gambleVendorSlot` (`L2148-2159`): `roll = this.rng()`, `isHighRoll = roll < 0.08`, calls `generateItem(this.highestTier, slot, true, isHighRoll, this.rng, { difficulty: "normal", itemLevel: refLvl, minRare: roll < 0.45, rarityBonus: 0, noLegendary: true, epicChanceMul: 0.20, empoweredChanceMul: 0.20 })`. No Legendary chance, no soft-pity counter (`gamblePityCount` does not exist yet in engine/save/load).
   - Main Shop (`L2075-2090`): calls `generateItem` with `noLegendary: true`, `epicChanceMul: eco.VENDOR_EPIC_CHANCE_MUL` (`0.18`), `empoweredChanceMul: eco.VENDOR_EMPOWERED_CHANCE_MUL` (`0.18`), `isElite: i >= 5`, `minRare: i >= 6`, `rarityBonus: i >= 8 ? 2 : 0`.

---

### Area 5: Flattened Curves, Atlas 11+, Caps & Bug #4

1. **Current Scaling Formulas & Constants:**
   - `RARITIES` (`scripts/horde_game.js:555-560`): `mult` = `1.0` (`common`), `1.28` (`rare`), `1.58` (`epic`), `2.02` (`legendary`).
   - `generateItem` (`L651-656, 735`): `reqLevel` capped at `MAX_PLAYER_LEVEL` (`50`), `scale = (1 + (baseMLvl - 1) * 0.085) * Math.pow(1.022, baseMLvl - 1) * rar.mult`.
   - `generateBossUniqueItem` (`L875-877`): `scale = (1 + (baseMLvl - 1) * 0.085) * Math.pow(1.022, baseMLvl - 1) * 1.85`.
   - `scaleEnemy` (`L4535-4580`):
     - `hpScale = (1 + (mLvl - 1) * 0.145) * Math.pow(1.036, mLvl - 1)`
     - `dmgScale = (1 + (mLvl - 1) * 0.085) * Math.pow(1.022, mLvl - 1)`
     - `xpScale = (1 + (mLvl - 1) * 0.068) * (diff.xpMul || 1.0)`
     - Base normal HP `112`, Boss HP `3200`, Normal XP `19`, Magic XP `38`, Rare XP `92`, Boss XP `620`.
   - `DIFFICULTIES.xpMul` (`L118, 132, 146`): Normal `1.0`, Hard `1.35`, Nightmare `1.80`.
   - `getXpToNextLevel` (`scripts/horde_game.js:97-105`, `scripts/content_catalog.js:3412-3422`):
     `lvl < 40 ? Math.round(3200 + lvl * 520 + Math.pow(lvl, 1.82) * 34) : Math.round(80000 + Math.pow(lvl - 39, 1.45) * 9500)`.

2. **ALL `Math.min(10, ...)` and `55` Caps on `tier` / `mLvl` / `iLvl`:**
   - `Math.min(10, ...)` UI cap (1 occurrence):
     - `scripts/horde_game.js:15932`: `${Array.from({ length: Math.min(10, maxT) }, (_, i) => i + 1).map((t) => ...)}` in `renderMapsModal`.
   - `55` level caps (**7 occurrences found — 1 more than the 6 listed in the plan**):
     1. `scripts/content_catalog.js:3409`: `return Math.min(55, baseOffset + (t - 1) * 5);` (`getMapMonsterLevel`)
     2. `scripts/horde_game.js:94`: `return Math.min(55, offset + (t - 1) * 5);` (`getMapMonsterLevel` fallback)
     3. `scripts/horde_game.js:652`: `? clamp(Math.round(opts.itemLevel), 1, 55)` (`generateItem`)
     4. `scripts/horde_game.js:653`: `: clamp(getMapMonsterLevel(tier || 1, diffId) + (isBoss ? 2 : isElite ? 1 : 0), 1, 55);` (`generateItem`)
     5. `scripts/horde_game.js:875`: `const baseMLvl = clamp(getMapMonsterLevel(tier || 1, diffId) + 2, 1, 55);` (`generateBossUniqueItem`)
     6. `scripts/horde_game.js:4536`: `const mLvl = clamp(baseMLvl + (rarity === "boss" ? 2 : rarity === "rare" ? 1 : 0), 1, 55);` (`scaleEnemy`)
     7. `scripts/horde_game.js:7895`: `const dropILvl = clamp(this.getMapMonsterLevel(this.tier, this.difficulty) + (isBoss ? 2 : isElite ? 1 : 0), 1, 55);` (`spawnItemDrop`)

3. **Bug #4 — `computeBuildDpsReport` Boss HP Formula (`scripts/horde_game.js:6797-6814`):**
   - `L6806`: `if (m.mobHp) modMobHp *= m.mobHp;` — ignores `m.effects?.enemyHpMul` from `MAP_MODS_V2` and treats additive `m.mobHp` (e.g. `0.25`) as a multiplicative factor!
   - `L6810`: `const bossHp = Math.round((3200 + (selTier - 1) * 2350) * Math.pow(1.86, selTier - 1) * (diff.mobHp || 1) * modMobHp * (hasGemSeal ? 1.35 : 1.0));`
     - Uses legacy `Math.pow(1.86, selTier - 1)` instead of `scaleEnemy`'s `hpScale` at `mLvl = getMapMonsterLevel(selTier, diff.id) + 2`.
     - Reads `diff.mobHp` which is `undefined` on `DIFFICULTIES` (the actual field is `diff.hpMul`!).

---

### Area 6: Tests with Hardcoded Expectations Affected by `v0.7.0`

| File & Line | Test Name | Hardcoded Assertion | Impact in `v0.7.0` |
|---|---|---|---|
| `tests/horde_game.test.cjs:15` | `"horde_game v0.6.1 starts with..."` | `assert.equal(H.GAME_VERSION, "v0.6.1")` | Update to `"v0.7.0"` |
| `tests/horde_game.test.cjs:20-21` | Same test | `assert.equal(H.WORLD_W, 2280); assert.equal(H.WORLD_H, 1200);` | Phase 2 changes to `3420×1860` |
| `tests/horde_game.test.cjs:475` | `"v0.3.5 new v2 enemies... Difficulty scaling check"` | `assert.ok(nmMob.dmg > normMob.dmg * 2.0, ...)` | **WILL FAIL** with flattened `dmgScale` (`(1 + 4*0.029) * 1.0075^4 * 1.68 = 1.93× < 2.0×`) |
| `tests/horde_game.test.cjs:1362` | `"v0.6.0 Vendor Zdzisław stocks 10 gear items + 2 Gems..."` | `assert.equal(gemOffers.length, 2, ...)` (at `eng.level === 1`) | **WILL FAIL** if `< Lv 25` stocks 1 Gem slot |
| `tests/horde_game.test.cjs:1572-1573` | `"v0.6.1 Strict Vendor Zdzisław..."` | `assert.equal(gems.length, 2, ...)` (at `eng.level = 12`) & `assert.equal(gems[0].gemKind, "skill")` | **WILL FAIL** if `< Lv 25` stocks 1 Gem slot (or if slot 0 alternates) |
| `tests/horde_game.test.cjs:1600` | Same test | `assert.equal(gambleLegendaries, 0, ...)` (80 rolls) | **WILL FAIL** (~38% chance per run) once Gamble has `0.60%` Legendary |
| `tests/content_catalog.test.cjs:967` | `"BOUNTY_CONTRACTS defines 10 varied daily contracts..."` | `assert.ok(gemRewards >= 3, ...)` | Safe **if** exactly 3 contracts retain `gemCount: 1` |
| `tests/balance_sim.cjs:115` | `autoManageGems` | `if ((g.tier \|\| 1) >= 3) continue;` | Simulator bot caps gem fusion at T3 (note for T5 endgame sims) |

---

## 2. Logic Chain

1. **Explosions & `recordDamage`**: Because `eff_ice_boom`, `eff_blood_boom`, and `death_detonation` omit `allowCrit: false` and re-apply `chill`/`bleed`/`burn` while only blocking self-source recursion (`lastOpts.source !== <self>`), a single kill chains cross-source across all 4 explosion sources (`ice_boom` ↔ `blood_boom` ↔ `power_corpse_boom` ↔ `death_detonation`) with uncapped `death_detonation` (`22% maxHp`) and summed `activeSupTier`. Meanwhile `damageEnemy` passes pre-cap `dmg` to `recordDamage` (`L6975`) instead of `Math.min(dmg, prevHp + prevEs)`, inflating explosion shares in `dmgLog`.
2. **Reactions**: `tryTriggerElementalReactions` (`L7133-7222`) has clean per-target `reactionCooldowns`; storing `enemy.lastReactionAt = now` in `triggerFx` (`L7141`) lets `handleEnemyDeath` check `(this.time - (enemy.lastReactionAt || -99)) <= 2.5` (or per-reaction timestamps if needed for specific reaction pairs — see Caveats).
3. **`del_orbit` & `orbit_blades`**: `tryCastSpellSlot` (`L3981-4006`) creates fresh orbitals on every cast up to `24` global limit with `0.72 * rawDmg`, and `updateOrbitals` (`L4376-4377`) checks per-orb `hitCdMap` (`0.36s`), causing exponential multi-cast scaling. Reworking requires tracking slot ownership on orbitals (e.g., `slotIdx`), replacing/refreshing existing orbitals for that slot + triggering Renewal Pulse, capping global orbitals at `12` (including `orbiting_blades_proc` at `L3669`!), introducing a shared per-slot per-enemy ICD (`orbitSlotHitCd`), and syncing `_computeSpellMath` (`L5875-5894`).
4. **Gems & Zdzisław**: Current Zdzisław gem prices (`414g`/`529g` at Lv 1 vs `baseMapGold = 500g`, and `3073g`/`3927g` at Lv 50 vs `baseMapGold = 2583g`) are `0.65×–1.52× baseMapGold` rather than `~2.2–2.8×` (Support) and `~3.0–3.5×` (Skill). Also `getBaseMapGold` has two divergent definitions (`L2036` using `0.085` vs `L783`/`L879` using `0.12`), so pricing against `this.getBaseMapGold(playerLvl)` (`L2035`) directly hits the target map-farming ratio.
5. **Atlas 11+ & Caps**: Removing `Math.min(10, maxT)` (`L15932`) and all **7** `55` caps (not 6!) unblocks `mLvl`/`iLvl` beyond 55 into `100+` / `120+`. Fixing `computeBuildDpsReport` (`L6806-6810`) to reuse `scaleEnemy`'s `hpScale` + `diff.hpMul` + `MAP_MODS_V2` `effects.enemyHpMul` resolves Bug #4.

---

## 3. Caveats

- **7th `55` cap discovered:** `scripts/horde_game.js:7895` (`spawnItemDrop`) also clamps `dropILvl` to `55` in addition to the 6 caps (`content_catalog.js:3409`, `horde_game.js:94, 652, 653, 875, 4536`). If missed, world-dropped items on Tier 11+ would stay stuck at `iLvl 55`!
- **`enemy.lastReactionAt` vs specific reaction window:** The plan's table notes `eff_ice_boom` gets `+60%` after *Kruszenie Mrozu / Mroźnych Okowach*, `eff_blood_boom` after *Otwartej Żyle / Burzy Krwi*, and `death_detonation` after *Rozbłysku Piekieł / Kwasowym Wybuchu*, while line 43 states `enemy.lastReactionAt = this.time`. Decide during implementation whether a single `enemy.lastReactionAt` timestamp is sufficient or whether storing `enemy.lastReactionId` / per-reaction timestamps in `enemy.reactionCooldowns[id]` (already stored!) should be used to gate each explosion's matching reactions.
- **`orbiting_blades_proc` Item Power (`L3662-3687`):** Also pushes into `this.orbitals` with `while (this.orbitals.length + count > 24) this.orbitals.shift();` (`L3669`). Should be updated to respect the new `12` global orbital cap and refresh/coexist cleanly with spell slot orbitals.
- **`tests/horde_game.test.cjs:475`:** Flattened `dmgScale` drops Nightmare vs Normal mob damage ratio at Tier 1 from `~2.15×` to `~1.93×`, which will trip `assert.ok(nmMob.dmg > normMob.dmg * 2.0)` unless the test expectation is adjusted to the flattened curve.

---

## 4. Conclusion

The codebase is healthy (`10/10` tests passing) and cleanly structured for Phase 1 & Phase 4 implementation. All target formulas, caps, bug sites, and test dependencies are localized in `scripts/horde_game.js`, `scripts/content_catalog.js`, and `tests/horde_game.test.cjs`. Implementers should explicitly address the **7th `55` cap** at `scripts/horde_game.js:7895`, the **two divergent `baseMapGold` formulas** (`L2036` vs `L783`), **`orbiting_blades_proc` global cap** (`L3669`), and the **6 test assertions** in `tests/horde_game.test.cjs` that intentionally change in `v0.7.0`.

---

## 5. Verification Method

- Inspect every referenced line directly in `scripts/horde_game.js`, `scripts/content_catalog.js`, and `tests/horde_game.test.cjs`.
- Run `npm test` (`node --test tests/*.test.cjs`) — baseline confirmed `10/10 PASS`.
- After Phase 1/4 edits, verify `grep` for `\b55\b` across `scripts/horde_game.js` and `scripts/content_catalog.js` returns zero remaining `mLvl`/`iLvl` clamps, and run `node -c scripts/horde_game.js && node -c scripts/content_catalog.js && npm test && node tests/balance_sim.cjs`.
