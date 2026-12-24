# Handoff Report — challenger_m1_2 (M1 Economy & Atlas 11+ Adversarial Challenger)

**Verdict: REQUEST_CHANGES**

---

## 1. Observation

### Test Suite & Syntax Check
- `node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js && npm test`:
  - Exit code `0`
  - `# tests 10`, `# pass 10`, `# fail 0`, `# cancelled 0`, `# skipped 0`

### Probe 1 — Gem Drop `mLvl` Curve & Boss `firstClear` Milestones
- `getGemDropMLvlMul(mLvl)` (`scripts/content_catalog.js:3592-3598`, `scripts/horde_game.js:97-106`):
  - `mLvl = 1` → `0.3400`
  - `mLvl = 25` → `0.4200`
  - `mLvl = 50` → `1.0000`
  - `mLvl = 75` → `1.1800`
  - `mLvl = 100` → `1.3500`
  - `mLvl = 125` → `1.3500` (clamped at 100)
- Boss `firstClear` guaranteed gem drop (`scripts/horde_game.js:8370-8374`) tested across `T1..T25` with `rng = () => 0.999` (disabling random repeat rolls):
  - Dropped 1 gem ONLY on tiers `[1, 3, 5, 10, 15, 20]`; `0` on `T2, T4, T6..T9, T11..T14, T16..T19, T21..T25`.
- Clean repeat-clear full-map simulation (`N = 500` runs each, `clearedTiers[tier] = true`, 4 waves + 2 physical events + Boss):
  - `T1 normal (mLvl=1, seals=0)`: `avgGems/map = 0.256`
  - `T5 nightmare (mLvl=25, seals=0)`: `avgGems/map = 0.428`
  - `T10 nightmare (mLvl=50, seals=0)`: `avgGems/map = 0.982`
  - `T15 nightmare (mLvl=75, seals=0)`: `avgGems/map = 1.258`
  - `T20 nightmare (mLvl=100, seals=0)`: `avgGems/map = 1.478`
  - `T21 nightmare (mLvl=105, seals=0)`: `avgGems/map = 1.362`, `empRate = 11.25%`
  - `T21 nightmare (mLvl=105, seals=5)`: `avgGems/map = 1.520`, `empRate = 27.75%`

### Probe 2 — Zdzisław Slots, Gem Prices vs Map Gold & `BOUNTY_CONTRACTS`
- Zdzisław gem slots (`scripts/horde_game.js:2113-2137`) at `rng = () => 0.5`:
  - `Lv 1`: `itemSlots=10`, `gemSlots=1`, `baseMapGold=500`, `skill[T1]=1625g (3.25×)`
  - `Lv 12`: `itemSlots=10`, `gemSlots=1`, `baseMapGold=968`, `skill[T1]=3146g (3.25×)`
  - `Lv 24`: `itemSlots=10`, `gemSlots=1`, `baseMapGold=1478`, `skill[T1]=4804g (3.25×)`
  - `Lv 25`: `itemSlots=10`, `gemSlots=2`, `baseMapGold=1520`, `skill[T1]=4940g (3.25×)`, `delivery[T1]=3800g (2.50×)`
  - `Lv 50`: `itemSlots=10`, `gemSlots=2`, `baseMapGold=2583`, `skill[T1]=8395g (3.25×)`, `delivery[T1]=6458g (2.50×)`
  - T2 roll (`Lv 25`, `rng=0.1`): `skill[T2]=5320g (3.50×)`, `trigger[T2]=4256g (2.80×)`
- Simulated 30-run full maps (Normal map rarity, waves + 2 events + Boss, raw dropped gold vs raw + selling all dropped gear):
  - `T1 normal (Lv1)`: `avgRaw = 585g`, `avgSell = 968g`, `avgTotal = 1553g` → SupT1 = `2.14` raw maps (`0.80` total), SkillT1 = `2.78` raw maps (`1.05` total)
  - `T3 normal (Lv12)`: `avgRaw = 1093g`, `avgSell = 2141g`, `avgTotal = 3234g` → SupT1 = `2.22` raw maps (`0.75` total), SkillT1 = `2.88` raw maps (`0.97` total)
  - `T5 normal (Lv25)`: `avgRaw = 1619g`, `avgSell = 3541g`, `avgTotal = 5160g` → SupT1 = `2.35` raw maps (`0.74` total), SkillT1 = `3.05` raw maps (`0.96` total)
  - `T10 normal (Lv45)`: `avgRaw = 2808g`, `avgSell = 6562g`, `avgTotal = 9370g` → SupT1 = `2.11` raw maps (`0.63` total), SkillT1 = `2.74` raw maps (`0.82` total)
  - `T10 nightmare (Lv50)`: `avgRaw = 3419g`, `avgSell = 7751g`, `avgTotal = 11170g` → SupT1 = `1.89` raw maps (`0.58` total), SkillT1 = `2.46` raw maps (`0.75` total)
- `BOUNTY_CONTRACTS` (`scripts/content_catalog.js:3606-3817`):
  - `10` total contracts; `3` with `gemCount > 0`: `bounty_boss_hunter` (`gemCount=1`), `bounty_flawless_modded` (`gemCount=1`), `bounty_horde_cleaner` (`gemCount=1`). All other 7 have `gemCount: 0`.

### Probe 3 — Main Shop (1,000 Refreshes) & Gamble (5,000 + 50,000 Rolls)
- **Main Shop** (1,000 refreshes = 10,000 item offers + 2,000 gem offers at `Lv 50`):
  - `common: 4838`, `rare: 5135`, `epic: 27` (`0.27%`), `legendary: 0` (`0.00%`), `unique: 0` (`0.00%`), `empowered: 97` (`0.97%`).
- **Gamble** (5,000 rolls across all 7 slots):
  - `common: 2162` (`43.240%`), `rare: 2590` (`51.800%`), `epic: 209` (`4.180%`), `legendary: 39` (`0.780%` effective incl. soft-pity), `unique: 0` (`0.000%`), `empRareEpic: 149/2799` (`5.32%`), `empLeg: 3/39` (`7.69%`), `maxPityReached: 203`.
- **Gamble** (50,000 rolls):
  - `common: 42.732%`, `rare: 52.142%`, `epic: 4.268%`, `legendary: 0.858%` (base `0.60%` + soft-pity), `uniqueCount: 0`, `empRareEpicPct: 5.06%`, `empLegPct: 13.29%`.
- **Soft-pity trigger/reset** (`rng = () => 0.008`, `gamblePityCount = 158`):
  - Roll 159 (`gamblePityCount` becomes `159`): `pityBonus = 0`, `legChance = 0.006` → `epic`, `gamblePityCount` remains `159`.
  - Roll 160 (`gamblePityCount` becomes `160`): `pityBonus = 0.0025`, `legChance = 0.0085` → `legendary`, `gamblePityCount` resets to `0`.
- **Save/load round-trip**: `gamblePityCount = 137` → `save()` → `load()` → `137`.
- **BUG FOUND — Gamble UI non-silent & overflowing `/180` counter** (`scripts/horde_game.js:16691`):
  - Line 16691 renders: `${(eng.gamblePityCount || 0) >= 100 ? \` • Pity: ${eng.gamblePityCount}/180\` : ""}`
  - Rendering `eng.gamblePityCount = 195` via `app.renderVendorModal` outputs literally: `Pity: 195/180`.

### Probe 4 — Atlas T11..T25, Caps, Seals & Physical Map Events
- Standalone `55` scan across `scripts/horde_game.js` and `scripts/content_catalog.js`: **0** remaining `55` level/iLvl/mLvl caps.
- `Math.min(10` scan across `scripts/`: **0** matches.
- `scaleEnemy`, `generateItem`, `generateBossUniqueItem`, `spawnItemDrop` (`T1..T25` across `normal`, `hard`, `nightmare`):
  - `normal`: `mLvlNorm` `1 → 51 (T11) → 71 (T15) → 96 (T20) → 121 (T25)`; `bossHp` `3052 → 21003 (T11) → 36414 (T15) → 67893 (T20) → 120889 (T25)`; `itemILvl / uniqILvl / dropILvl` `3 → 53 (T11) → 73 (T15) → 98 (T20) → 123 (T25)`; `reqLevel` capped at `50`.
  - `nightmare`: `mLvlNorm` `5 → 55 (T11) → 75 (T15) → 100 (T20) → 125 (T25)`; `bossHp` `7056 → 43592 (T11) → 74727 (T15) → 138107 (T20) → 244496 (T25)`; `itemILvl / uniqILvl / dropILvl` `7 → 57 (T11) → 77 (T15) → 102 (T20) → 127 (T25)`; `reqLevel` capped at `50`.
- `computeBuildDpsReport(tier)` Boss HP vs `scaleEnemy(..., "boss")` HP across `T1, T5, T10, T11, T15, T20, T25` × `normal/hard/nightmare`: max mismatch `0.0000%` (at T25 Normal: both `120889`).
- Atlas Seals (`getAtlasSealBonuses()`): `0` at T1–T4, `1` at T5 (`+5%` gem / `+4%` empowered), `2` at T10, `3` at T15, `4` at T20, `5` (max) at T25–T30 (`+25%` gem / `+20%` empowered).
- `renderMapsModal` at `highestTier = 25`, `clearedTiers = {5,10,15,20,25}`: renders `Krąg I (1–5)`, `Krąg II (6–10)`, `Krąg III (11–15)`, `Krąg IV (16–20)`, `Krąg V+ (21–25)`, `.is-endgame-tier`, `Pieczęć Atlasu: 5/5`, and `Mapa 25`.
- **BUG FOUND — Legacy exponential `Math.pow(1.68/1.75, tier - 1)` on Atlas 11+ Timed Events** (`scripts/horde_game.js:4937, 4978`):
  - `treasure_goblin` (`L4937`): `hp: Math.round((420 + this.tier * 280) * Math.pow(1.68, this.tier - 1))`
  - `executioner_contract` (`L4978`): `hp: Math.round((680 + this.tier * 460) * Math.pow(1.75, this.tier - 1))`
  - Empirical HP vs `scaleEnemy` Normal Boss HP:
    - `T1`: Boss `3,052` | Goblin `700` | Executioner `1,140` (`0.37×` Boss)
    - `T5`: Boss `7,787` | Goblin `14,498` | Executioner `27,949` (`3.59×` Boss)
    - `T10`: Boss `18,114` | Goblin `343,273` | Executioner `812,786` (`44.87×` Boss)
    - `T11`: Boss `21,003` | Goblin `626,846` | Executioner `1,546,295` (`73.62×` Boss)
    - `T15`: Boss `36,414` | Goblin `6,591,313` | Executioner `19,151,460` (`525.94×` Boss)
    - `T20`: Boss `67,893` | Goblin `114,940,437` | Executioner `409,713,118` (`6,034.69×` Boss)
    - `T25`: Boss `120,889` | Goblin `1,895,949,069` | Executioner `8,290,113,123` (`68,576.24×` Boss)

---

## 2. Logic Chain

1. **Atlas 11+ Physical Events Breakage (HIGH):** While `scaleEnemy` (`L4678`) and `computeBuildDpsReport` (`L6973`) were flattened to `(1 + d*0.048) * 1.0155^d` and `Math.min(10)` / `55` caps were removed so players can enter `T11..T25`, `spawnPhysicalMapEvent` still hardcodes `Math.pow(1.68, this.tier - 1)` for `treasure_goblin` (`L4937`) and `Math.pow(1.75, this.tier - 1)` for `executioner_contract` (`L4978`). On `T11` (`mLvl 51`) the 15-second Executioner target already has `1.55M` HP (`73.6×` Boss HP), and on `T25` it reaches `8.29 billion` HP (`68,576×` Boss HP), making both timed physical events uncompletable across Atlas 11+.
2. **Gamble Soft-Pity UI Contradiction (MEDIUM):** `SCOPE.md` (`L47`) and `ORIGINAL_REQUEST.md` (`L18, L44`) require a **silent** soft-pity starting at roll 160 (`+0.25%` per roll). However, `renderVendorModal` (`L16691`) explicitly prints `• Pity: ${eng.gamblePityCount}/180` starting at roll 100. Furthermore, at roll 180 `legChance` is only `0.006 + (180 - 159) * 0.0025 = 5.85%` (not 100% until roll 557), so players routinely exceed 180 rolls (`maxPityReached = 203` in 5k sim) and see broken strings like `Pity: 195/180`.
3. **Other M1 Economy & Gem Systems:** `getGemDropMLvlMul`, Boss `firstClear` milestones, Zdzisław `< Lv 25` 1-slot / `>= Lv 25` 2-slot rule, `BOUNTY_CONTRACTS` (3 gem contracts), Main Shop `0%` Legendary, Gamble RNG math (`0.60%` base + `4.2%` Epic + `0%` Uniques + soft-pity reset + save/load), Atlas `T11..T25` core `mLvl`/`iLvl`/`reqLevel` caps, and Atlas Seals (`0..5`) all passed empirical probes. (Note: selling all dropped gear in addition to raw gold increases effective gold/map by ~2.6–3.2× because `generateItem` prices items with `1 + (baseMLvl - 1) * 0.12`; against raw map gold, Zdzisław gem prices match `~2.1–3.0` Normal maps and `~1.4–2.5` unmodded Nightmare maps as specified in `SCOPE.md`.)

---

## 3. Caveats

- Live browser visual verification (Chrome DevTools at `1280×720`) was not executed in this Node-only challenger session.
- `renderMapsModal` and `renderVendorModal` were verified via Node DOM-stub invocation rather than a full browser DOM.

---

## 4. Conclusion

**Verdict: REQUEST_CHANGES**

Required fixes before M1 approval:
1. **Replace legacy exponential HP overrides in `spawnPhysicalMapEvent` (`scripts/horde_game.js:4937, 4978`)**: Scale `treasure_goblin` and `executioner_contract` HP off `scaleEnemy` / `hpScale` (e.g., `scaleEnemy` base rare HP or proportional Boss HP multiplier such as `0.45×` / `0.75×` Boss HP) so timed events remain killable on `T10..T25+`.
2. **Remove the non-silent, inaccurate `Pity: X/180` text in `renderVendorModal` (`scripts/horde_game.js:16691`)**: Restore silent soft-pity behavior as required by `SCOPE.md` (and never display a false `/180` cap when roll 180 is only `5.85%`).

---

## 5. Verification Method

Run in `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game`:
1. `node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js && npm test` (must exit `0` with `# fail 0`).
2. Verify event HP scaling across `T1..T25`:
   ```bash
   node -e '
   const H = require("./scripts/horde_game.js");
   for (const t of [1, 10, 11, 15, 20, 25]) {
     const eng = new H.HordeEngine({ rng: () => 0.5, startInHideout: true });
     eng.tier = t;
     const boss = eng.scaleEnemy({ key: "crypt_guard", hpMul: 1, dmgMul: 1, speed: 70, armor: 0.05, size: 110, xp: 8 }, "boss");
     eng.enemies = [];
     eng.spawnPhysicalMapEvent("executioner_contract");
     const exec = eng.enemies.find(e => e.isExecutionerTarget);
     eng.enemies = [];
     eng.spawnPhysicalMapEvent("treasure_goblin");
     const gob = eng.enemies.find(e => e.isTreasureGoblin);
     console.log(`T${t}: boss=${boss.hp}, exec=${exec.hp} (${(exec.hp/boss.hp).toFixed(2)}x), gob=${gob.hp} (${(gob.hp/boss.hp).toFixed(2)}x)`);
   }
   '
   ```
   Invalidation condition: fail if `exec.hp` or `gob.hp` exceeds ~`2×` Boss HP or uses `Math.pow(1.68/1.75, ...)`.
3. Verify `renderVendorModal` no longer displays `Pity: .../180` when `gamblePityCount = 195`.
