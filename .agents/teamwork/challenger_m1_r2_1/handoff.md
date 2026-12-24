# Handoff Report — `challenger_m1_r2_1` (M1 Iteration 2 Combat Math Challenger)

**Verdict: APPROVE**

## 1. Observation

Empirical `node -e` stress-test probes and the full test suite were executed directly against `HordeEngine` (`scripts/horde_game.js`) and `ContentCatalog` (`scripts/content_catalog.js`) with zero repository files modified.

### Probe 1 — Death Explosions (`scripts/horde_game.js:7456–7569`)
1. **`eff_ice_boom` (T5, `maxHp = 100000`):**
   - `SP = 200`, no reaction (`50px`): `dmg = 200` (`1.0× SP` cap), `hasFloat = false`, `chillOnTarget = 0`.
   - `SP = 200`, `frost_shatter` (`dt = 1.0s`): `dmg = 320` (`+60%` on `1.0× SP`), `hasFloat = true`.
   - `SP = 200`, `frozen_chains` (`dt = 1.0s`): `dmg = 320`, `hasFloat = true`.
   - `SP = 200`, non-matching `open_vein` (`dt = 1.0s`): `dmg = 200`, `hasFloat = false` (reaction-family gating enforced).
   - `SP = 50000`, no reaction: `dmg = 10000` (`10.0%` HP); `frost_shatter` (`dt = 1.0s`): `dmg = 16000` (`+60%`); expired `dt = 2.6s`: `dmg = 10000`, `hasFloat = false`.
   - Radii: `135px` no-react -> `10000`, `136px` no-react -> `0`; `160px` with `frost_shatter` -> `16000`, `161px` -> `0`.
2. **`eff_blood_boom` (T5, `maxHp = 100000`):**
   - `ATK = 200`, no reaction (`50px`): `dmg = 200` (`1.0× ATK` cap), `hasFloat = false`, `bleedOnTarget = 0`.
   - `ATK = 200`, `open_vein` (`dt = 1.0s`): `dmg = 320` (`+60%`), `hasFloat = true`.
   - `ATK = 200`, `blood_storm` (`dt = 1.0s`): `dmg = 320`, `hasFloat = true`.
   - `ATK = 200`, non-matching `frost_shatter` (`dt = 1.0s`): `dmg = 200`, `hasFloat = false`.
   - `ATK = 50000`, no reaction: `dmg = 9500` (`9.5%` HP); `open_vein` (`dt = 1.0s`): `dmg = 15200` (`+60%`); expired `dt = 2.6s`: `dmg = 9500`, `hasFloat = false`.
   - Radii: `130px` no-react -> `9500`, `131px` no-react -> `0`; `155px` with `open_vein` -> `15200`, `156px` -> `0`.
3. **`corpse_explosion_30` (`maxHp = 100000`):**
   - `0` statuses (`cap 200` / `50k`): `210` (`1.05×`) / `5500` (`5.5%`).
   - `1` status (`chill`, `50k`): `5500` (`5.5%`).
   - `2` statuses (`chill + bleed`, `cap 200` / `50k`): `300` (`1.50×`) / `9000` (`9.0%`).
   - Unaffected by `reactMul` across all reaction families: `0` statuses + `hellfire_burst` / `frost_shatter` / `open_vein` (`dt = 1.0s`) -> `5500` (`hasFloat = false`); `2` statuses + `hellfire_burst` (`dt = 1.0s`) -> `9000` (`hasFloat = false`).
   - Radius: `125px` -> `5500`, `126px` -> `0`.
4. **`death_detonation` (`maxHp = 100000`):**
   - `ATK/SP = 200`: no reaction -> `230` (`1.15×` cap), `hasFloat = false`; `hellfire_burst` (`dt = 1.0s`) -> `356` (`230 * 1.55`), `hasFloat = true`.
   - `ATK/SP = 50000`: no reaction -> `6500` (`6.5%`); `hellfire_burst` (`dt = 1.0s`) -> `10075` (`+55%`), `hasFloat = true`; `acid_detonation` (`dt = 1.0s`) -> `10075`, `hasFloat = true`; non-matching `frost_shatter` / `open_vein` -> `6500`, `hasFloat = false`; expired `dt = 2.6s` -> `6500`, `hasFloat = false`.
   - Radius: `115px` -> `6500` (`10075` with `hellfire_burst`), `116px` -> `0`.
5. **Anti-chain-loop (`isDeathExplosion`) + `critChance = 1.0`:**
   - With `eff_ice_boom` T5 + `eff_blood_boom` T5 + `corpse_explosion_30` + `death_detonation` active: `m1Hp = 0`, `m3Hp = 50000`, `totalKills = 2`, `mapKills = 2` (no secondary explosion from `m1`).

### Probe 2 — `_computeSpellMath` vs 10s Simulation at 60 FPS (`scripts/horde_game.js:6030–6058`, `critChance = 0`)
- `del_orbit_T3_0CDR` (`0%` CDR, `moveFrac = 0.65`): `casts = 5`, `actualDps = 183`, `mathDpsSingle = 178` (ratio **`0.97`**).
- `del_orbit_T5_50CDR_mov` (`50%` gear CDR + `trig_move_cdr` T5, `moveFrac = 0.65`): `casts = 22`, `realCdSingle = 0.49`, `hitsSingle = 2.3`, `actualDps = 379`, `mathDpsSingle = 468` (ratio **`1.23`**; down from `2.16×`).
- `orbit_blades_T5_50CDR_mov` (`50%` gear CDR + `trig_move_cdr` T5, `moveFrac = 0.65`): `casts = 13`, `realCdSingle = 0.85`, `hitsSingle = 3.9`, `actualDps = 452`, `mathDpsSingle = 385` (ratio **`0.85`**; down from `1.73×`).
- `orbit_blades_T5_50CDR_atk` (`50%` gear CDR + `trig_atk_cdr` T5, `aps = 2.0`): `casts = 6`, `realCdSingle = 1.43`, `hitsSingle = 5.4`, `actualDps = 371`, `mathDpsSingle = 259` (ratio **`0.70`**; down from `1.48×`).
- `del_orbit_T5_50CDR_atk` (`50%` gear CDR + `trig_atk_cdr` T5, `aps = 2.0`): `casts = 9`, `realCdSingle = 0.82`, `hitsSingle = 3.1`, `actualDps = 263`, `mathDpsSingle = 291` (ratio **`1.11`**).
- `orbit_blades_T5+del_orbit+mov_50CDR`: `casts = 13`, `actualDps = 460`, `mathDpsSingle = 385` (ratio **`0.84`**).
- `orbit_blades_T5+del_orbit+atk_50CDR`: `casts = 6`, `actualDps = 379`, `mathDpsSingle = 259` (ratio **`0.68`**).

### Probe 3 — `computeBuildDpsReport` `bossArmorPct` & Boss HP Parity (`scripts/horde_game.js:6965–6986`)
- Tier 5 Nightmare + `iron_carapace` (`effects: { enemyArmorBonus: 0.25, enemyHpMul: 1.2 }`):
  - `realBossArmorPct = 29`, `reportBossArmorPctBefore = 29`, `reportBossArmorPctAfter = 29`.
  - `realBossHp = 20100`, `reportBossHpBefore = 20100`, `reportBossHpAfter = 20100`.
- All 14 `MAP_MODS_V2` at Tier 15 Nightmare: `0` mismatches (`[]`) across both `bossHp` and `bossArmorPct`.

### Probe 4 — Syntax Checks & Full Test Suite
- Command: `node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js && node -c scripts/icon_library.js && node -c scripts/app.js && npm test`
- Result: exit `0`, `# tests 10`, `# pass 10`, `# fail 0` (`affixes`, `audio_engine`, `autobattler`, `buffs`, `content_catalog`, `elites`, `horde_game`, `phase2`, `phase3`, `shop`).

---

## 2. Logic Chain

1. In `scripts/horde_game.js:7467–7569`, `handleEnemyDeath` now gates Reactive Detonation strictly by reaction family (`hasFrostReaction`, `hasBloodReaction`, `hasFireAcidReaction`) within `<= 2.5s`, enforces `1.0×` caps, `135px/160px` (`eff_ice_boom`), `130px/155px` (`eff_blood_boom`), `+60%` multipliers, `5.5%/9.0%` unamplified `corpse_explosion_30`, and `6.5%` / `1.15×` / `115px` / `+55%` (`death_detonation`). Probe 1 confirms exact numerical, radius, reaction-isolation, and anti-chain-loop compliance across all cases.
2. In `scripts/horde_game.js:6042–6047`, `_computeSpellMath` replaces the undefined `s.cdrMult` with `realCdSingle` and `realCdAoe` for `activeDur*` and `refreshPulse*`. Probe 2 confirms that under `50%` gear CDR + `trig_move_cdr`/`trig_atk_cdr`, `_computeSpellMath` tracks 10s simulated orbital DPS within `0.68×–1.23×`, completely eliminating the `1.48×–2.16×` overestimate.
3. In `scripts/horde_game.js:6977`, `computeBuildDpsReport` reads `m.effects?.enemyArmorBonus`, matching `getMapTotals()` (`L2465`). Probe 3 confirms `bossArmorPct === 29%` on `iron_carapace` and `0` mismatches across all 14 `MAP_MODS_V2` at T15 Nightmare.
4. Probe 4 confirms all syntax checks and all `10/10` test suites pass cleanly.

---

## 3. Caveats

- Probes targeted M1 combat math (`HordeEngine` + `ContentCatalog`) in Node; UI/CSS layout and live browser rendering remain outside this challenger's scope.
- Probe 2 simulated single-target contact at `critChance = 0` with `weaponClass: "sword"` to isolate orbital cooldown/hit-rate math without RNG or `staffEcho` variance.

---

## 4. Conclusion

**Verdict: APPROVE**

All 4 combat-math defects identified by `challenger_m1_1` are empirically verified resolved with zero regressions across `npm test` (`10/10` PASS).

---

## 5. Verification Method

Run in `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game`:
1. `node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js && node -c scripts/icon_library.js && node -c scripts/app.js && npm test` (expected exit `0`, `10/10` pass).
2. Inspect `scripts/horde_game.js` at `L6042–6047`, `L6974–6978`, and `L7467–7569`, plus `tests/horde_game.test.cjs` at `L1815–2020`.
