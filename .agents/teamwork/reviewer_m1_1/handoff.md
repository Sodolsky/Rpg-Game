# Handoff Report — `reviewer_m1_1` (M1 Balance, Economy & Atlas 11+ Review) — Hard Handoff

## Review Summary

**Verdict**: `REQUEST_CHANGES`

Deliverables 3 (`del_orbit` & `orbit_blades` rework), 4 (gem `mLvl` curve, Zdzisław slot gate & gem prices, `BOUNTY_CONTRACTS`, Gamble `0.60%` + soft-pity), 5 (flattened `RARITIES`/`iLvl`/`mLvl`/XP curves, removal of `Math.min(10, maxT)` & all 7 `55` caps, Atlas Circles & Seals, Bug #4 Boss HP fix), and Bug #7 (`effectiveDmg` in `damageEnemy`/`recordDamage`) are largely well-implemented and `npm test` passes (10/10 suites). However, **Deliverable 2 has exact numeric/radius discrepancies on `eff_ice_boom` and `eff_blood_boom`**, and **Deliverable 7 is missing several explicitly requested unit tests** (which allowed those discrepancies to go undetected).

---

## 1. Observation

### Build & Test Execution
- Command: `node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js && npm test`
- Result: exit `0`, `# tests 10, # pass 10, # fail 0`.

### Deliverable 2 Observations (`scripts/horde_game.js`, `scripts/content_catalog.js`)
- `scripts/horde_game.js:4794-4796`: `spawnEnemy` initializes `lastReactionAt: -99`, `lastReactionId: null`, `reactionTriggeredAt: {}`.
- `scripts/horde_game.js:7310-7313`: `tryTriggerElementalReactions` sets `enemy.lastReactionAt = now`, `enemy.lastReactionId = id`, `enemy.reactionTriggeredAt[id] = now`.
- `scripts/horde_game.js:7322-7392` & `scripts/content_catalog.js:3136-3235`: All 6 reactions match the +25% buff:
  - `frost_shatter`: `1.10×` ATK (`2.6s` CD)
  - `hellfire_burst`: `1.35×` SP + capped `6.25%` Max HP (`3.4s` CD)
  - `acid_detonation`: `0.28×` ATK/stack (`3.2s` CD)
  - `open_vein`: `1.05×` ATK + 3% HP heal (`3.5s` CD)
  - `blood_storm`: `0.85×` ATK × 3 (`3.4s` CD)
  - `frozen_chains`: `0.90s` stun + `1.4s` bind (`4.0s` CD)
- `scripts/horde_game.js:7446-7459`: `maxSupTier(id)` uses `Math.max(best, g.tier || 1)`; `isDeathExplosion` guards all 4 death explosions (`L7463, L7485, L7504, L7533`), all 4 pass `{ ..., isDeathExplosion: true, allowCrit: false }` with no `applyChill`/`applyBleed`/`applyBurn`.
- **Discrepancy 1 — `eff_ice_boom` (`scripts/horde_game.js:7459-7481` vs `L514` & `SCOPE.md`):**
  - `L7459`: `const reactMul = hasRecentReaction ? 1.55 : 1.0;` (`+55%`, NOT `+60%` / `1.60`).
  - `L7468`: `Math.max(12, Math.round(st.spellPower * 1.15 * reactMul))` (cap `1.15 * SP`, NOT `1.0 * SP`).
  - `L7477`: `if (dist(enemy.x, enemy.y, o.x, o.y) <= 135)` (radius stays `135px`; missing `+25px` → `160px` on Reactive Detonation).
  - Meanwhile `RUNES.eff_ice_boom.desc` (`L514`) states: `limit 1.0× Magii, +60% po reakcji Mrozu`.
- **Discrepancy 2 — `eff_blood_boom` (`scripts/horde_game.js:7484-7501` vs `L532` & `SCOPE.md`):**
  - `L7459`: `reactMul` is `1.55` (`+55%`, NOT `+60%` / `1.60`).
  - `L7490`: `Math.max(12, Math.round(st.attackDmg * 1.10 * reactMul))` (cap `1.10 * ATK`, NOT `1.0 * ATK`).
  - `L7497`: `if (dist(enemy.x, enemy.y, o.x, o.y) <= 125)` (base radius is `125px` instead of `130px`, and missing `+25px` → `155px` on Reactive Detonation).
  - Meanwhile `RUNES.eff_blood_boom.desc` (`L532`) states: `limit 1.0× Ataku, +60% po reakcji Krwi`.
- `scripts/horde_game.js:7504-7530` & `scripts/content_catalog.js:242-258`: `corpse_explosion_30` uses `5.5% HP * pScale` (cap `1.05 * max(ATK, SP) * pScale`), upgrades to `9.0% HP * pScale` (cap `1.50 * max(ATK, SP) * pScale`) when `activeStatusCount >= 2` across 6 statuses, radius `125 * (st.aoeMult || 1)`.
- `scripts/horde_game.js:7533-7548` & `scripts/content_catalog.js:1226-1245`: `death_detonation` uses `6.5% HP`, cap `1.15 * max(ATK, SP)`, radius `115px`, `reactMul = 1.55` (`+55%`).
- `scripts/horde_game.js:7123-7142` (Bug #7): `prevHp = Math.max(0, enemy.hp || 0)`, `prevEs = Math.max(0, enemy.es || 0)`, `effectiveDmg = enemy.isDummy ? dmg : Math.max(0, Math.min(dmg, prevHp + prevEs))`, passed to `this.damageWindow.push(...)` and `this.recordDamage(effectiveDmg, opts)`.

### Deliverable 3 Observations (`scripts/horde_game.js`, `scripts/content_catalog.js`)
- `scripts/horde_game.js:1044-1047, 1321-1324, 9524-9525`: `slotIdx` and `ownerSlotId` tracked on all `spellSlots`.
- `scripts/horde_game.js:3727-3764` (`orbiting_blades_proc`) and `4059-4159` (`tryCastSpellSlot`):
  - `del_orbit`: `3` orbs (`T1–T2`) / `4` orbs (`T3–T5`), capped at `5` with `del_multi` (`L4065, L4068`).
  - `orbit_blades`: `T1: 3, T2–T3: 4, T4: 5, T5: 6` (with `del_orbit`: `+1` blade & `+15%` spin speed, hard cap `6`) (`L4064, L4067, L4072`).
  - Global orbital cap `12` enforced in both `L3743` and `L4101`.
  - Refresh-on-Recast (`L4077-4138`): preserves `baseAngle`, updates duration/stats in-place when count matches, fires `Impuls Odnowienia` (`0.35 * rawDmg * pierceMul`).
  - Shared per-slot ICD (`L4500-4531`): `orbitSlotHitCd` keyed by `${ownerKey}:${e.id}` with `0.25s` (`del_orbit`) / `0.22s` (`orbit_blades`).
  - Damage & duration: `del_orbit` `0.28 * rawDmg`, `3.6s`; `orbit_blades` `0.40 * rawDmg`, `3.6s` (`+0.8s` at T3).
  - `_computeSpellMath` (`L6022-6050`) matches 1:1.
  - `RUNES.del_orbit` (`L493-494`) and `SKILL_TIER_PERKS.orbit_blades` (`content_catalog.js:3534-3539`) updated accurately.

### Deliverable 4 Observations (`scripts/horde_game.js`, `scripts/content_catalog.js`)
- `content_catalog.js:3592-3598` & `horde_game.js:97-106`: `getGemDropMLvlMul(mLvl)` returns `0.34` (1) → `0.42` (25) → `1.00` (50) → `1.18` (75) → `1.35` (100). Hooked into mob kills (`L8012`), Breaches (`L5346`), Physical Events (`L5222`), and Boss repeats (`L8371`).
- `horde_game.js:8370-8372`: Boss `firstClear` guaranteed gem restricted to `new Set([1, 3, 5, 10, 15, 20])` (Map 1 starter pity at `L8000-8009` preserved).
- `horde_game.js:2113`: Zdzisław stocks `1` gem slot below `Lv 25`, `2` slots at `Lv 25+`.
- `horde_game.js:2057-2059, 2120-2121`: `getBaseMapGold(playerLvl) = Math.round(500 * (1 + (refLvl - 1) * 0.085))`; Support Gems priced at `2.50×` (`2.80×` T2) and Skill Gems at `3.25×` (`3.50×` T2).
- `content_catalog.js:3606-3817`: Only `bounty_boss_hunter`, `bounty_flawless_modded`, and `bounty_horde_cleaner` have `gemCount: 1`; all other 7 contracts have `gemCount: 0`.
- `horde_game.js:2100, 703-705`: Main shop enforces `noLegendary: true` (`0%` Legendary).
- `horde_game.js:2162-2205, 9448, 9499`: Gamble uses `0.60%` Legendary + soft-pity starting at roll `160` (`+0.25%` per roll, persisted via `gamblePityCount`, reset on Legendary), `4.20%` Epic, `52.20%` Rare, `43.00%` Common, Empowered `5.0%` Rare/Epic and `14.0%` Legendary, `0%` Boss Uniques.
  - **Minor UI note (`L16691`):** Vendor modal prints `Pity: ${eng.gamblePityCount}/180` when `gamblePityCount >= 100`, even though soft-pity begins at 160 and doesn't reach 100% until roll 557.

### Deliverable 5 Observations (`scripts/horde_game.js`, `scripts/content_catalog.js`)
- `horde_game.js:566-569`: `RARITIES.mult` = `1.00 / 1.18 / 1.38 / 1.65`.
- `horde_game.js:661-666, 750, 891-894`: `scale = (1 + dLvl * 0.026) * Math.pow(1.0068, dLvl) * rar.mult`; `reqLevel` capped at `50`; `itemLevel` uncapped past 55.
- `horde_game.js:4678-4722`: `scaleEnemy` uses Normal HP `96`, Boss `2700`, `hpScale = (1 + d * 0.048) * Math.pow(1.0155, d)`, `dmgScale = (1 + d * 0.029) * Math.pow(1.0075, d)`.
- `content_catalog.js:3600-3604` & `horde_game.js:108-115, 128, 142, 156, 4689`: `xpToNext = Math.round(5200 + lvl * 950 + Math.pow(lvl, 1.92) * 46)`, base mob XP `16`, `DIFFICULTIES.xpMul` = `1.0 / 1.25 / 1.50`.
- Verified via grep: zero `Math.min(10, ...)` and zero `55` caps remaining in `scripts/horde_game.js` and `scripts/content_catalog.js`.
- `horde_game.js:2407-2445, 8375-8379, 16132-16217`: Atlas Circles (I–IV + V+ stepper + `.is-endgame-tier`) and Atlas Seals (T5/10/15/20/25: `+5%` gem drop, `+4%` empowered, max 5) implemented.
- `horde_game.js:6971-6974` (Bug #4): Boss HP uses `2700 * bossHpScale * (diff.hpMul || 1) * modMobHp * (hasGemSeal ? 1.35 : 1.0)`.
  - **Minor discrepancies in `computeBuildDpsReport` (`L6965, L6968, L6899`):**
    - `L6965`: `if (m.mobHp) modMobHp *= m.mobHp;` (whereas `getMapTotals` `L2454` adds `m.mobHp`, because legacy `MAP_MODS.armored_mobs` has `mobHp: 0.25` — multiplying by `0.25` would quarter Boss HP if used!).
    - `L6968`: checks `m.effects?.enemyArmorAdd` instead of `m.effects?.enemyArmorBonus` (`content_catalog.js:2850`, `horde_game.js:2465`).
    - `L6899`: `syn_corpse_chain` still estimates `procDmg: Math.round(avgMobHpRef * 0.30)`.

### Deliverable 7 Observations (`tests/horde_game.test.cjs`, `tests/content_catalog.test.cjs`)
- `tests/horde_game.test.cjs` has 7 new tests (`L1689-1916`) plus updated v0.7.0 assertions (`L15, L1358-1370, L1533, L1579-1621`).
- **Missing unit tests per `SCOPE.md` Deliverable 7:**
  1. No test asserts **Zdzisław gem prices** relative to `getBaseMapGold()` (`~2.2–2.8×` Support, `~3.0–3.5×` Skill).
  2. Test #40 (`L1740`) only checks `getGemDropMLvlMul(25) > getGemDropMLvlMul(1)` — does not verify exact checkpoints (`0.34`, `0.42`, `1.00`, `1.18`, `1.35`).
  3. Test #42 (`L1785-1835`) only checks `corpse_explosion_30` + `hellfire_burst` + `isDeathExplosion`; does not test `eff_ice_boom`, `eff_blood_boom`, `death_detonation`, `maxSupTier` (non-stacking across chains), `>=2` statuses `9%` upgrade on `corpse_explosion_30`, or `+60%`/`+25px` Reactive Detonation.
  4. Test #41 (`L1782`) only checks `_computeSpellMath` string `"ICD 0.22s"`; does not verify runtime `orbitSlotHitCd` throttling in `updateOrbitals()`.

---

## 2. Logic Chain
1. `SCOPE.md` Deliverable 2 specifies `eff_ice_boom` (`cap 1.0 * SP`, `135px`, `+60% DMG` / `+25px` radius on Reactive Detonation) and `eff_blood_boom` (`cap 1.0 * ATK`, `130px`, `+60% DMG` / `+25px` radius on Reactive Detonation), and `RUNES` descriptions (`horde_game.js:514, 532`) already promise `1.0×` caps and `+60%` reaction bonus to the player.
2. In `scripts/horde_game.js:7459-7501`, `eff_ice_boom` uses `1.15 * SP` and `reactMul = 1.55` without `+25px` radius, and `eff_blood_boom` uses `1.10 * ATK`, `125px` radius, and `reactMul = 1.55` without `+25px` radius. Thus implementation contradicts both spec and in-game tooltips.
3. `SCOPE.md` Deliverable 7 explicitly calls for unit tests covering explosions nerf/Reactive Detonation, `del_orbit` ICD, gem drop `mLvl` curve, and Zdzisław gem prices; because `tests/horde_game.test.cjs` omitted `eff_ice_boom`/`eff_blood_boom` runtime checks and Zdzisław gem price checks, the Deliverable 2 numeric bugs passed the test suite undetected.
4. Therefore, `REQUEST_CHANGES` is required to fix the `eff_ice_boom` / `eff_blood_boom` math & radii, resolve the minor `computeBuildDpsReport` / Gamble UI inconsistencies, and add the missing unit test assertions.

---

## 3. Caveats
- Review was strictly read-only on `scripts/horde_game.js`, `scripts/content_catalog.js`, `tests/horde_game.test.cjs`, and `tests/content_catalog.test.cjs`; no live browser visual inspection or multi-seed progression simulation was executed in this review.
- `tests/audio_engine.test.cjs` and Batch A PNG visuals (`horde.css`, `index.html`) were not deep-audited beyond confirming `npm test` passed and `GAME_VERSION` / `SCOPE.md` Deliverables 2, 3, 4, 5, 7 scope.

---

## 4. Conclusion
**Verdict: `REQUEST_CHANGES`**

### Required Fixes Before M1 Approval
1. **[Major] Fix `eff_ice_boom` & `eff_blood_boom` caps, radii, and Reactive Detonation bonus (`scripts/horde_game.js:7459-7501`)**:
   - `eff_ice_boom`: cap `st.spellPower * 1.0 * iceReactMul`, `iceReactMul = hasRecentReaction ? 1.60 : 1.0`, radius `hasRecentReaction ? 160 : 135`.
   - `eff_blood_boom`: cap `st.attackDmg * 1.0 * bloodReactMul`, `bloodReactMul = hasRecentReaction ? 1.60 : 1.0`, radius `hasRecentReaction ? 155 : 130`.
   - Keep `death_detonation` at `1.55` (`+55%`), cap `1.15 * max(ATK, SP)`, radius `115`.
2. **[Major] Complete Deliverable 7 test coverage (`tests/horde_game.test.cjs`)**:
   - Add assertions for Zdzisław gem prices (`2.5×`/`2.8×` Support and `3.25×`/`3.5×` Skill vs `eng.getBaseMapGold()`).
   - Add exact checkpoint assertions for `H.getGemDropMLvlMul(mLvl)` at `mLvl = 1, 25, 50, 75, 100`.
   - Add tests for `eff_ice_boom` (`1.0× SP` cap, `135→160px`, `+60%`), `eff_blood_boom` (`1.0× ATK` cap, `130→155px`, `+60%`), `death_detonation` (`6.5% HP`, `1.15×` cap, `+55%`), `maxSupTier` non-stacking across two chains, and `corpse_explosion_30` `>=2` status `9% HP` upgrade.
   - Add a runtime `updateOrbitals()` test verifying `orbitSlotHitCd` blocks simultaneous multi-orb hits within the `0.22s`/`0.25s` ICD window.
3. **[Minor] Clean up secondary sync mismatches (`scripts/horde_game.js`)**:
   - `L6965`: handle legacy `m.mobHp` additively (`modMobHp += m.mobHp`) or skip multiplying by `0.25`, and at `L6968` read `m.effects?.enemyArmorBonus` (matching `content_catalog.js:2850` & `horde_game.js:2465`).
   - `L6899`: update `syn_corpse_chain` preview `procDmg` away from stale `avgMobHpRef * 0.30`.
   - `L16691`: remove or correct the misleading `Pity: .../180` text in `renderVendorModal` (soft-pity starts silently at 160 and scales `+0.25%/roll`, not hard-pity at 180).

---

## 5. Verification Method
After applying the fixes above in `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game`:
1. Run syntax checks and full test suite:
   ```bash
   node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js && npm test
   ```
   Expected: exit `0`, `# fail 0`.
2. Inspect `scripts/horde_game.js:7455-7552` to confirm `eff_ice_boom` (`1.0× SP`, `135/160px`, `1.60`) and `eff_blood_boom` (`1.0× ATK`, `130/155px`, `1.60`) match `RUNES` descriptions (`L514, L532`) and `SCOPE.md`.
3. Inspect `tests/horde_game.test.cjs` to confirm all 4 newly added test cases execute and pass.
