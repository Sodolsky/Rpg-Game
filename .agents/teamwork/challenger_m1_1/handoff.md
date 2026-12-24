# Handoff Report — `challenger_m1_1` (M1 Combat Math Adversarial Challenger)

**Verdict: REQUEST_CHANGES**

## 1. Observation

Empirical `node -e` stress-test probes were executed directly against `HordeEngine` (`scripts/horde_game.js`) and `ContentCatalog` (`scripts/content_catalog.js`) with zero repository files modified.

### Probe 1 — Death Explosions, `maxSupTier`, Chain Lock, Reactive Detonation & 6 Elemental Reactions
1. **`maxSupTier` vs sum (`scripts/horde_game.js:7446–7455`):**
   - With `eff_ice_boom` T2, T4, and T3 socketed simultaneously across slots 0–2 (`maxHp = 10000`, `SP = 10000`): bystander took **`880`** damage (`8.8%` = T4 `4% + 1.2% * 4`), not `1480` (sum `T9`), and `chilledBystander === 0`.
2. **Chain lock / No-crit / No-status-spread (`scripts/horde_game.js:7456–7548`):**
   - Simultaneous `eff_ice_boom` T5 + `eff_blood_boom` T5 + `corpse_explosion_30` + `death_detonation` (`trait`) with `critChance = 1.0`, adjacent `1 HP` mob `m1` at `80px`, and tanky `m3` (`50000 HP`) at `160px` from `m0` (`80px` from `m1`):
     - `m1Hp = 0`, `totalKills = 2`, **`m3HpAfter = 50000`** (no secondary explosion from `m1`).
     - Tanky `m4` at `80px` took `1850` non-crit damage and kept `chillTimer = 0`, `bleedTimer = 0`, `burnTimer = 0`.
   - Separate `death_detonation` chain-lock probe: `m1Hp = 0`, **`m3Hp = 50000`**, `m3Burn = 0`.
3. **Explosion caps, radii & Reactive Detonation (`scripts/horde_game.js:7457–7552` vs `SCOPE.md:21–24` & `RUNES:514,532`):**
   - `eff_ice_boom` T5 (`maxHp = 100000`):
     - `SP = 200`, no reaction: **`230`** damage (`1.15 * 200`), expected **`200`** (`1.0 * 200`).
     - `SP = 200`, `frost_shatter` at `dt = 1.0s`: **`356`** (`230 * 1.55`), `hasFloat: true`; at `dt = 2.6s`: **`230`**, `hasFloat: false`.
     - `SP = 200`, non-matching `open_vein` at `dt = 1.0s`: **`356`**, `hasFloat: true` (triggers on any recent reaction).
     - `SP = 50000`, no reaction: **`10000`** (`10.0%`). With `frost_shatter` at `dt = 1.0s`: **`15500`** (**`+55%`**, expected **`16000` / `+60%`**).
     - Radius: `135px` no-react -> `10000`; **`150px` with `frost_shatter` -> `0` damage** (expected hit up to `135 + 25 = 160px`).
   - `eff_blood_boom` T5 (`maxHp = 100000`):
     - `ATK = 200`, no reaction: **`220`** damage (`1.10 * 200`), expected **`200`** (`1.0 * 200`).
     - `ATK = 200`, `open_vein` at `dt = 1.0s`: **`341`** (`220 * 1.55`), `hasFloat: true`; at `dt = 2.6s`: **`220`**, `hasFloat: false`.
     - `ATK = 50000`, no reaction: **`9500`** (`9.5%`). With `open_vein` at `dt = 1.0s`: **`14725`** (**`+55%`**, expected **`15200` / `+60%`**).
     - Radius: **`128px` no-react -> `0` damage** (code uses `125px`, expected `130px`); **`145px` with `open_vein` -> `0` damage** (expected hit up to `130 + 25 = 155px`).
   - `corpse_explosion_30` (`maxHp = 100000`):
     - `0` statuses (`cap 200` / `50k`): `210` (`1.05 * 200`) / `5500` (`5.5%`).
     - `2` statuses (`chill + bleed`, `cap 200` / `50k`): `300` (`1.50 * 200`) / `9000` (`9.0%`).
     - `0` statuses + `hellfire_burst` at `dt = 1.0s` (`50k`): **`8525`** (`5500 * 1.55`, `hasFloat: true`) — unintended `+55%` amplification on `corpse_explosion_30`.
   - `death_detonation` (`maxHp = 100000`):
     - `ATK/SP = 200`, no reaction: `230` (`1.15 * 200`); `hellfire_burst` at `dt = 1.0s`: `356`.
     - `ATK/SP = 50000`, no reaction: `6500` (`6.5%`); `hellfire_burst` at `dt = 1.0s`: `10075` (`+55%`); at `dt = 2.6s`: `6500`.
     - Radius: `115px` -> `6500`; `116px` -> `0`.
4. **6 Elemental Reactions (`scripts/horde_game.js:7300–7393`, `ATK = 1000, SP = 1000, armor = 0`):**
   - `frost_shatter`: `1100` (`1.10× ATK`).
   - `hellfire_burst`: `4125` (`(1.35× SP + 1.95× SP) × 1.25` from Shock).
   - `acid_detonation` (4 poison stacks): `1210` (`0.28× ATK × 4 × 1.08` from applied Sunder).
   - `open_vein` (1 sunder stack): `1134` (`1.05× ATK × 1.08` from Sunder).
   - `blood_storm`: `[850, 850, 850, 0]` (`0.85× ATK` × 3 neighbors).
   - `frozen_chains`: `stun = 0.9s`, `bind = 1.4s`.

### Probe 2 — `damageEnemy` Overkill Clamping (`scripts/horde_game.js:7123–7142`)
- `10 HP, 0 ES` mob hit for `5000` raw damage (`allowCrit: false`):
  - `res = { dealt: 5000, killed: true }`
  - `dmgLog` total = **`10`**
  - `damageWindow[0]` = **`{ t: 0, dmg: 10 }`**

### Probe 3 — `del_orbit` & `orbit_blades` Recast, ICD, Global Cap 12 & `_computeSpellMath` Sync
1. **10× rapid recast across 3 orbital slots + `orbiting_blades_proc` (`scripts/horde_game.js:3721–3765, 4059–4138`):**
   - `maxGlobalOrbs = 12` (never exceeded 12; final distribution `slot_1: 5, slot_2: 4, power_orbit_blades: 3` after FIFO eviction of `slot_0`).
   - `orbit_blades` capped `<= 6`, `del_orbit` capped `<= 4` (`5` with `del_multi`), `power_orbit_blades` capped at `3`.
   - Impuls Odnowienia fired on slot refreshes (`renewalPulses = 3` in the multi-slot eviction test; `9–34` pulses in single-slot 10s high-CDR tests).
2. **Shared per-slot ICD (`scripts/horde_game.js:4500–4532`) & `_computeSpellMath` (`L6022–6050`) over 10s at 60 FPS (`critChance = 0`):**
   - `del_orbit_T3_fireball` (0% gear CDR): `3.90 hits/sec` (ICD `0.25s`), `actualDps = 355`, `mathDpsSingle = 353` (ratio `1.01`).
   - `del_orbit_T5_multi` (0% gear CDR): `3.90 hits/sec`, `actualDps = 441`, `mathDpsSingle = 438` (ratio `1.01`).
   - `orbit_blades_T1` (0% gear CDR): `3.90 hits/sec` (ICD `0.22s`), `actualDps = 223`, `mathDpsSingle = 189` (ratio `1.18`).
   - `orbit_blades_T5_delOrbit` (0% gear CDR): `4.30 hits/sec` (ICD `0.22s`), `actualDps = 564`, `mathDpsSingle = 415` (ratio `1.36`).
   - **High CDR (`50%` gear CDR -> `st.cdrPct = 55`, `st.cdrMult = undefined`):**
     - `del_orbit_T5_highCDR_mov` (`+ trig_move_cdr`): `actualDps = 1125`, `mathDpsSingle = 2429` (**`2.16×` overestimate**, `realCdSingle = 0.49`, `mathHitsSingle = 6.4`).
     - `orbit_blades_T5_highCDR_mov` (`+ trig_move_cdr`): `actualDps = 1318`, `mathDpsSingle = 2274` (**`1.73×` overestimate**, `realCdSingle = 0.85`, `mathHitsSingle = 12.1`).
     - `orbit_blades_T5_highCDR_atk` (`+ trig_atk_cdr`): `actualDps = 662`, `mathDpsSingle = 982` (**`1.48×` overestimate**, `realCdSingle = 1.57`, `mathHitsSingle = 12.1`).
   - Root cause verified via grep & runtime inspection: `cdrMult` exists ONLY at `scripts/horde_game.js:6034` (`st.cdrMult === undefined`).

### Probe 4 — `computeBuildDpsReport` Boss HP vs `scaleEnemy` Boss HP (`scripts/horde_game.js:6956–6978` vs `4670–4725`)
- **36/36 tier × difficulty × mod combinations (`T1, T5, T10, T15, T20, T25` × `normal, hard, nightmare` × `plain` and `gem_seal + iron_carapace`):**
  - **0.00% diff (`hpDiff === 0`) across every single cell:**
    - Normal plain: `3052, 7787, 18114, 36414, 67893, 120889` (`gem_seal+iron`: `4944, 12614, 29344, 58990, 109987, 195840`)
    - Hard plain: `4963, 12187, 27884, 55622, 103244, 183296` (`gem_seal+iron`: `8040, 19743, 45172, 90108, 167255, 296939`)
    - Nightmare plain: `7056, 16750, 37738, 74727, 138107, 244496` (`gem_seal+iron`: `11430, 27135, 61136, 121057, 223733, 396084`)
- **All 14 `MAP_MODS_V2` mods at T15 Nightmare:** `hpDiff === 0` for all 14 mods (including `dense_swarms`: `67254`, `iron_carapace`: `89672`, `gem_seal`: `100881`).
- Minor mismatch observed in `bossArmorPct`: `iron_carapace` reports `16%` vs actual `29%` because `L6968` checks `m.effects?.enemyArmorAdd` instead of `enemyArmorBonus` (`L2465`).

---

## 2. Logic Chain

1. In `scripts/horde_game.js:6034`, `_computeSpellMath` computes `realCdEst = Math.max(0.28, cdBase / Math.max(0.25, s.cdrMult || 1))`. Because `getHeroStats()` exports `cdrPct` and never defines `cdrMult`, `s.cdrMult || 1` always evaluates to `1`, freezing `realCdEst` at `cdBase` (`2.8s`–`5.0s`). Thus `activeDur = Math.min(dur, realCdEst)` computes full-duration hits (`6.4`–`12.1` hits/cast) while line `6172` multiplies by `cpsSingle = 1 / realCdSingle` (`1.18`–`2.04` casts/s), double-counting orbital uptime by up to **`2.16×`** and hiding `refreshPulse` whenever `cdBase >= dur` while `realCdSingle < dur`.
2. In `scripts/horde_game.js:7457–7520`, `handleEnemyDeath` shares a single `reactMul = hasRecentReaction ? 1.55 : 1.0` across all four explosions and applies `1.15 * SP` / `1.10 * ATK` caps and `135px` / `125px` fixed radii. This violates `SCOPE.md:21–23`, `implementation_plan_v0_7_0.md:39–41`, and the in-game Polish descriptions in `RUNES.eff_ice_boom.desc` (`L514`) and `RUNES.eff_blood_boom.desc` (`L532`), which specify `1.0×` caps, `135px`/`130px` base radii, `+60%` DMG and `+25px` radius on Reactive Detonation for `eff_ice_boom`/`eff_blood_boom`, and no `reactMul` on `corpse_explosion_30`.
3. Overkill clamping (`L7125`), `isDeathExplosion` chain lock (`L7456`), `maxSupTier` (`L7446`), 6 Elemental Reactions `+25%` (`L7323–7391`), orbital global cap `12` (`L3743, L4101`), shared per-slot ICD (`L4512–4516`), and `computeBuildDpsReport` Boss HP (`L6971–6974`) are all empirically verified accurate.

---

## 3. Caveats

- Probes targeted M1 combat math (`HordeEngine` + `ContentCatalog`) via deterministic `node -e` simulations; UI rendering, Zdzisław shop economy, and browser layout were not probed by `challenger_m1_1`.
- Probe 3b/3c ran 10s fixed-step (`1/60s`) orbital simulations with `critChance = 0` to isolate hit-rate/ICD and CD math without RNG variance.

---

## 4. Conclusion

**Verdict: REQUEST_CHANGES**

Three concrete combat-math defects require fixes before M1 sign-off:

1. **[High] Fix `_computeSpellMath` orbital CDR double-counting (`scripts/horde_game.js:6034–6038`):** Replace `s.cdrMult` (`undefined`) with `realCdSingle` (and `realCdAoe` for `hitsAoe`) so `activeDur` and `refreshPulse` reflect actual gear CDR and trigger gems instead of over-reporting orbital DPS by `1.48×–2.16×`.
2. **[Medium] Align `eff_ice_boom` & `eff_blood_boom` (`scripts/horde_game.js:7462–7501`) with spec & Polish tooltips:**
   - Use `1.0 * st.spellPower` cap for `eff_ice_boom` and `1.0 * st.attackDmg` cap for `eff_blood_boom` (currently `1.15` / `1.10`).
   - Use base radius `130px` for `eff_blood_boom` (currently `125px`).
   - Apply `+60%` (`1.60`) multiplier and `+25px` radius (`160px` / `155px`) when Reactive Detonation triggers on `eff_ice_boom` / `eff_blood_boom` (currently `+55%` and `+0px`).
3. **[Medium] Remove unintended `reactMul` from `corpse_explosion_30` (`scripts/horde_game.js:7518–7519`):** `corpse_explosion_30` already scales from `5.5%` to `9.0%` HP at `>= 2` statuses; multiplying it by `1.55` pushes it to `13.95%` HP.
4. **[Low] Fix `bossArmorPct` mod key in `computeBuildDpsReport` (`scripts/horde_game.js:6968`):** Read `m.effects?.enemyArmorBonus || m.effects?.enemyArmorAdd || 0` so `iron_carapace` previews `29%` instead of `16%`.

---

## 5. Verification Method

Run in `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game`:
1. Re-run `node -e` probes against `HordeEngine` after fixes:
   - Probe 1c: verify `eff_ice_boom` (`SP=200` cap `200`, `SP=50k` react `16000` at `<= 160px`) and `eff_blood_boom` (`ATK=200` cap `200`, base `130px`, react `15200` at `<= 155px`), and `corpse_explosion_30` (`5500` / `9000` unaffected by `reactMul`).
   - Probe 3c: verify `_computeSpellMath` `dpsSingle` aligns within ~`±20%` of 10s simulated orbital DPS under `50%` gear CDR + `trig_move_cdr` / `trig_atk_cdr` (eliminating `1.48×–2.16×` overestimate).
2. Run full project check: `node -c scripts/horde_game.js && npm test` (must exit `0`).
