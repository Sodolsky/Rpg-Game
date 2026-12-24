# Handoff Report — `reviewer_m1_r2_1` (M1 Iteration 2 Combat Math & Tests Review) — Hard Handoff

## Review Summary

**Verdict**: **APPROVE**

**Overall risk assessment**: **LOW**

All fixes requested by `reviewer_m1_1`, `challenger_m1_1`, and `challenger_m1_2` across `scripts/horde_game.js` and `tests/horde_game.test.cjs` have been independently verified by source inspection, syntax checks, full test suite execution (`10/10` suites passing), and adversarial `node -e` boundary/simulation probes. No integrity violations or blocking defects remain in M1 combat math, scaling, or test coverage.

---

## 1. Observation

### Build & Test Execution
- Command: `node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js && node -c scripts/icon_library.js && node -c scripts/app.js && npm test`
- Result: exit `0`, `# tests 10, # pass 10, # fail 0, # cancelled 0, # skipped 0, # todo 0`.

### Item 1 — Death Explosions, Reaction-Family Matching & `maxSupTier` (`scripts/horde_game.js:7456-7569`)
- `maxSupTier(id)` (`L7456-7465`) takes `Math.max(best, g.tier || 1)` across unlocked spell slots.
- `isDeathExplosion` (`L7466`) guards all 4 explosions (`L7476, L7500, L7521, L7549`), and all 4 pass `{ ..., isDeathExplosion: true, allowCrit: false }`.
- Reaction matching (`L7467-7472`) checks `enemy.reactionTriggeredAt` (and `lastReactionId`/`lastReactionAt` fallback) within `(this.time - rxAt[id]) <= 2.5` per family:
  - `hasFrostReaction`: `frost_shatter` / `frozen_chains`
  - `hasBloodReaction`: `open_vein` / `blood_storm`
  - `hasFireAcidReaction`: `hellfire_burst` / `acid_detonation`
- `eff_ice_boom` (`L7475-7496`): cap `st.spellPower * 1.0 * iceReactMul`, `iceReactMul = hasFrostReaction ? 1.60 : 1.0`, radius `hasFrostReaction ? 160 : 135`. Matches `RUNES.eff_ice_boom.desc` (`L514`).
- `eff_blood_boom` (`L7499-7518`): cap `st.attackDmg * 1.0 * bloodReactMul`, `bloodReactMul = hasBloodReaction ? 1.60 : 1.0`, radius `hasBloodReaction ? 155 : 130`. Matches `RUNES.eff_blood_boom.desc` (`L532`).
- `corpse_explosion_30` (`L7521-7546`): NO `reactMul`; uses `5.5% HP * pScale` (cap `1.05 * max(ATK, SP) * pScale`) upgrading to `9.0% HP * pScale` (cap `1.50 * max(ATK, SP) * pScale`) on `>= 2` distinct active statuses across 6 statuses, radius `125 * (st.aoeMult || 1)`.
- `death_detonation` (`L7549-7565`): `6.5% HP`, cap `1.15 * max(ATK, SP)`, radius `115px`, `deathReactMul = hasFireAcidReaction ? 1.55 : 1.0`.
- `💥 REAKCYJNA DETONACJA!` (`L7567-7569`) fires strictly when `reactiveExplosionFired` is `true`.
- **Adversarial boundary probe (`node -e`):**
  - `IceBoom_2.50s`: `d160: 16000, d161: 0, hasFloat: true`
  - `IceBoom_2.51s`: `d135: 10000, d136: 0, hasFloatExp: false`
  - `BloodBoom_rx`: `d155: 15200, d156: 0, hasFloat: true`

### Item 2 — `_computeSpellMath` Orbital CDR Sync (`scripts/horde_game.js:6042-6047`)
- `grep_search` for `cdrMult` in `scripts/horde_game.js`: `No results found`.
- `L6042-6045`: uses `realCdSingle` and `realCdAoe` for `activeDurSingle`, `activeDurAoe`, `refreshPulseSingle`, and `refreshPulseAoe`.
- **Adversarial 10s simulation probe (`node -e`, `50%` gear CDR, `critChance = 0`):**
  - `del_orbit_T5_highCDR_mov`: `actualDps: 471, mathDpsSingle: 552, ratio: '1.17', realCdSingle: '0.49'` (previously `2.16×` overestimate).
  - `orbit_blades_T5_highCDR_mov`: `actualDps: 546, mathDpsSingle: 455, ratio: '0.83', realCdSingle: '0.85'` (previously `1.73×` overestimate).
  - `orbit_blades_T5_highCDR_atk`: `actualDps: 474, mathDpsSingle: 305, ratio: '0.64', realCdSingle: '1.43'` (previously `1.48×` overestimate).

### Item 3 — `computeBuildDpsReport` Sync (`scripts/horde_game.js:6908, 6974-6978`)
- `L6908` (`syn_corpse_chain`): `procDmg: Math.round(avgMobHpRef * (activeStatuses.length >= 2 ? 0.09 : 0.055))`.
- `L6974-6978` (Boss Readiness): `if (m.mobHp) modMobHp += m.mobHp;` (additive for legacy `MAP_MODS`), `if (m.effects?.enemyHpMul) modMobHp *= m.effects.enemyHpMul;`, `if (m.effects?.enemyArmorBonus) modMobArmorAdd += m.effects.enemyArmorBonus;`.
- Minor non-blocking cosmetic note (`L6571-6572`): `corpse_explosion_30` preview detail text in `computeBuildDpsReport` still appends `"+ Krwawienie"` and calls `addStatusSource("bleed", ...)` even though `handleEnemyDeath` (`L7543`) does not apply bleed. Does not affect combat math or Boss HP/DPS numbers.

### Item 4 — `spawnPhysicalMapEvent` Scaling (`scripts/horde_game.js:4932-4990`)
- `grep_search` for `1.68` and `1.75` in `scripts/horde_game.js`: zero `Math.pow(1.68/1.75, ...)` tier-scaling calls remain.
- `treasure_goblin` (`L4934-4947`) and `executioner_contract` (`L4979-4989`) compute `evHpScale = (1 + evD * 0.048) * Math.pow(1.0155, evD)` at `evMLvl = getMapMonsterLevel(this.tier, this.difficulty) + 1`, multiplied by `evTotals.mobHp` (`1120 * evHpScale * evTotals.mobHp` and `1820 * evHpScale * evTotals.mobHp`).
- **Adversarial `T1..T25` × 3 difficulties probe (`node -e`):**
  - `normal`: `T1:g=0.39x,e=0.63x | T10:g=0.40x,e=0.65x | T11:g=0.40x,e=0.65x | T15:g=0.40x,e=0.66x | T20:g=0.41x,e=0.66x | T25:g=0.41x,e=0.66x`
  - `hard`: `T1:g=0.39x,e=0.64x | T10:g=0.40x,e=0.65x | T11:g=0.40x,e=0.65x | T15:g=0.40x,e=0.66x | T20:g=0.41x,e=0.66x | T25:g=0.41x,e=0.66x`
  - `nightmare`: `T1:g=0.39x,e=0.64x | T10:g=0.40x,e=0.65x | T11:g=0.40x,e=0.66x | T15:g=0.40x,e=0.66x | T20:g=0.41x,e=0.66x | T25:g=0.41x,e=0.66x`

### Item 5 — `tests/horde_game.test.cjs` Coverage (`L1740-2083`)
- `L1740-1745`: Exact `H.getGemDropMLvlMul` checkpoints (`1, 25, 50, 75, 100` → `0.34, 0.42, 1.00, 1.18, 1.35`).
- `L1775-1824`: Runtime `updateOrbitals()` test verifying `orbitSlotHitCd` blocks simultaneous multi-orb hits within `0.22s` (passes at `+0.23s`), plus high-CDR `_computeSpellMath` ceiling check.
- `L1826-1974`: All 4 death explosions (`corpse_explosion_30` with `<2` & `>=2` statuses + no `reactMul` inflation, `eff_ice_boom` with `maxSupTier` + `1.0× SP` + `135→160px` + `+60%` only on frost reactions, `eff_blood_boom` with `1.0× ATK` + `130→155px` + `+60%` only on blood reactions, `death_detonation` with `6.5% HP` + `1.15×` cap + `115px` + `+55%` only on fire/acid reactions), plus `isDeathExplosion: true` anti-loop lock.
- `L1997-2019`: `computeBuildDpsReport` Boss HP vs `scaleEnemy` (`< 2%`), `bossArmorPct === 29` on `iron_carapace`, additive `m.mobHp`, and updated `syn_corpse_chain` `procDmg`.
- `L2022-2062`: Zdzisław gem prices (`2.50×`/`2.80×` Support and `3.25×`/`3.50×` Skill vs `eng.getBaseMapGold(lvl)` across `Lv 1, 15, 25, 50`).
- `L2064-2083`: `T1..T25` `treasure_goblin` (`0.35×–0.45×` Boss) and `executioner_contract` (`0.55×–0.75×` Boss) HP scaling.

### Verified Claims & Stress Test Summary
- `eff_ice_boom` / `eff_blood_boom` caps, radii, & reaction-family gating → verified via code inspection + `node -e` boundary probe + `tests/horde_game.test.cjs` → **PASS**
- `corpse_explosion_30` non-inflation & `death_detonation` alignment → verified via code inspection + `tests/horde_game.test.cjs` → **PASS**
- `_computeSpellMath` `realCdSingle`/`realCdAoe` & `cdrMult` removal → verified via grep + 10s high-CDR simulation + `tests/horde_game.test.cjs` → **PASS**
- `computeBuildDpsReport` `m.mobHp` additive, `enemyArmorBonus`, `syn_corpse_chain` `procDmg` → verified via code inspection + `tests/horde_game.test.cjs` → **PASS**
- `spawnPhysicalMapEvent` `T1..T25` scaling → verified via grep + `T1..T25` × 3 difficulties probe + `tests/horde_game.test.cjs` → **PASS**
- `renderVendorModal` silent soft-pity (`L16704-16710`, zero `Pity:` text) → verified via code inspection + `tests/horde_game.test.cjs:2128` → **PASS**

---

## 2. Logic Chain
1. Every M1 combat-math and scaling defect identified in Iteration 1 (`eff_ice_boom` & `eff_blood_boom` caps/radii/reaction bonus, `corpse_explosion_30` `reactMul` inflation, `_computeSpellMath` undefined `s.cdrMult`, `computeBuildDpsReport` `m.mobHp`/`enemyArmorBonus`/`syn_corpse_chain`, and `spawnPhysicalMapEvent` legacy `Math.pow(1.68/1.75)` exponential HP scaling) was verified fixed directly in `scripts/horde_game.js` and matches `SCOPE.md` and `RUNES` descriptions.
2. Independent adversarial probes confirmed boundary precision (`2.50s` vs `2.51s`, `160px` vs `161px`, `155px` vs `156px`), eliminated high-CDR orbital DPS inflation (`1.17×` / `0.83×` / `0.64×` vs `2.16×` / `1.73×` / `1.48×`), and confirmed `treasure_goblin` (`0.39×–0.41×` Boss) and `executioner_contract` (`0.63×–0.66×` Boss) remain proportional across `T1..T25` on all difficulties.
3. All missing Iteration 1 unit tests (`Zdzisław` gem prices, exact `getGemDropMLvlMul` checkpoints, all 4 death explosions + `maxSupTier`, runtime `updateOrbitals()` ICD + high-CDR `_computeSpellMath`, and `T1..T25` event HP scaling) are now implemented in `tests/horde_game.test.cjs` and pass (`10/10` suites, `0` failures).
4. Therefore, M1 Iteration 2 combat math, scaling, and test coverage satisfy all acceptance requirements with verdict **APPROVE**.

---

## 3. Caveats
- Review scope covered M1 combat math, scaling, economy formulas, and tests (`scripts/horde_game.js`, `scripts/content_catalog.js`, `tests/horde_game.test.cjs`). CSS/UI visual rendering, `#hideout-dock` `1280×720` layout, and Batch A PNG assets are reviewed separately by `reviewer_m1_r2_2`.
- Non-blocking cosmetic note at `scripts/horde_game.js:6571-6572`: `computeBuildDpsReport` `corpse_explosion_30` summary string still mentions `"+ Krwawienie"` and registers `"bleed"` in `statusSources` even though `handleEnemyDeath` does not apply bleed from `corpse_explosion_30`; this has zero effect on damage math, Boss readiness, or test assertions.

---

## 4. Conclusion
**Verdict: APPROVE**

All `reviewer_m1_1`, `challenger_m1_1`, and `challenger_m1_2` combat math, scaling, and test findings are resolved and independently verified. Ready for M1 gate sign-off (alongside `reviewer_m1_r2_2` UI/CSS verification).

---

## 5. Verification Method
Run in `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game`:
1. Syntax and test suite check:
   ```bash
   node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js && node -c scripts/icon_library.js && node -c scripts/app.js && npm test
   ```
   Expected: exit `0`, `# tests 10`, `# pass 10`, `# fail 0`.
2. Inspect `scripts/horde_game.js` at `L4932-4990` (`spawnPhysicalMapEvent`), `L6042-6047` (`_computeSpellMath`), `L6908` & `L6974-6978` (`computeBuildDpsReport`), `L7456-7569` (`handleEnemyDeath`), and `tests/horde_game.test.cjs` at `L1740-2083`.
   Invalidation condition: any test failure, reappearance of `s.cdrMult` or `Math.pow(1.68/1.75)` event scaling, or divergence between `handleEnemyDeath` explosion caps/radii and `SCOPE.md`.
