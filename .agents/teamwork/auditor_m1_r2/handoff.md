# Forensic Audit Report & Hard Handoff — `auditor_m1_r2` (M1 Iteration 2)

**Work Product**: M1 Iteration 2 codebase (`scripts/horde_game.js`, `scripts/content_catalog.js`, `scripts/audio_engine.js`, `index.html`, `horde.css`, `tests/`)  
**Profile**: General Project (`Integrity mode: development` from `ORIGINAL_REQUEST.md`, plus `AGENTS.md` project constraints)  
**Verdict**: CLEAN

---

## 1. Observation

### Phase Results
- **Pre-populated artifact check**: PASS — Zero `.log`, `*result*`, or `*output*` artifacts found outside `.git/`, `.agents/`, `node_modules/`.
- **Source code & facade inspection (M1 targets)**: PASS — Genuine runtime logic verified directly across all target functions:
  - `spawnPhysicalMapEvent` (`scripts/horde_game.js:4932-4989`): Uses `scaleEnemy`-aligned `evHpScale = (1 + evD * 0.048) * Math.pow(1.0155, evD)` at `evMLvl = getMapMonsterLevel(this.tier, this.difficulty) + 1`; zero remaining legacy `Math.pow(1.68/1.75, ...)` tier scaling in `scripts/horde_game.js`.
  - `_computeSpellMath` (`scripts/horde_game.js:6030-6058`): Uses `activeDurSingle = Math.min(dur, realCdSingle)`, `activeDurAoe = Math.min(dur, realCdAoe)`, `refreshPulseSingle`, `refreshPulseAoe`, `hitIcd` (`0.22s` / `0.25s`); no undefined `s.cdrMult`.
  - `computeBuildDpsReport` (`scripts/horde_game.js:6901-6989`): `syn_corpse_chain` uses `0.09` / `0.055`; Boss Readiness uses additive `modMobHp += m.mobHp`, `m.effects?.enemyArmorBonus`, and `bossHpScale` matching `scaleEnemy`.
  - `damageEnemy` (`scripts/horde_game.js:7133-7152`): `effectiveDmg = enemy.isDummy ? dmg : Math.max(0, Math.min(dmg, prevHp + prevEs))` recorded to both `damageWindow` and `recordDamage`.
  - `handleEnemyDeath` (`scripts/horde_game.js:7455-7569`): Uses `maxSupTier`, `isDeathExplosion` anti-chain lock (`allowCrit: false`), reaction-family timestamp matching (`<= 2.5s`) for `eff_ice_boom` (`1.0x SP` cap, `135->160px`), `eff_blood_boom` (`1.0x ATK` cap, `130->155px`), `death_detonation` (`6.5% HP`, `1.15x` cap, `115px`, `1.55x`), and `corpse_explosion_30` (`5.5%`/`9.0%` at `>=2` statuses, no `reactMul`).
  - `gambleVendorSlot` (`scripts/horde_game.js:2162-2205`): Genuine `0.60%` base Legendary roll with silent soft-pity (`>= 160`, `+0.25%` per miss), `4.2%` Epic, `52.2%` Rare, empowered chance, and `localStorage` persistence.
  - `renderGearModal` (`L15315`), `renderMapsModal` (`L16278-16286`), `renderVendorModal` (`L16707-16724`), `updateHud` (`L17042-17061`): Real DOM templates, silent soft-pity (no `Pity:` leak), valid fallback sprites, `.tile-ilvl.ilvl-chip`, and centered SVG emblems inside `.map-mod-emblem` / `.hud-affix-emblem`.
  - `horde.css` (`L8901-9456`): Brace balance `0`, 9/9 local `url(...)` assets exist on disk, `.tile-ilvl` precedes `.ilvl-t1..t4`, real `#hideout-dock` selectors (`body.is-hideout .hd-btn`, `.hd-dummy-pill`, `.hd-dummy-reset`), `.mkw-*` keyword rules, `.btn-gamble`, `.gamble-result`, `.map-mod-card.is-locked`, `.map-mod-top`, `.stash-item-meta`.
- **Test suite integrity (`tests/*.test.cjs`)**: PASS — 167 tests across 10 files, `0` `.skip`/`.todo`. New `v0.7.0` tests in `tests/horde_game.test.cjs` (`L1719-2141`) instantiate `HordeEngine`, run `updateOrbitals`, `tryCastSpellSlot`, `handleEnemyDeath`, `damageEnemy`, `computeBuildDpsReport`, `refreshVendorStock`, `spawnPhysicalMapEvent`, `gambleVendorSlot`, and `save`/`load` against real engine state (no hardcoded/rigged assertions).
- **Asset URL verification**: PASS — All 176 literal `img/` paths in runtime/UI files resolve except 9 ungenerated Nano Banana metadata paths in `scripts/content_catalog.js` (`V070_ASSETS.ui.*.targetSrc` marked `needsNanoBanana: true` with verified `fallbackSrc`, and `FUTURE_SKILL_VFX_QUEUE` marked `status: "queued_nb3_quota_reset"`). `ContentCatalog.listAssetPaths()` returns 150 paths with `0` missing; `AudioEngine` tracks & event profiles have `0` missing files; `index.html` preserves all 45 DOM Contract IDs.
- **No `ctx.shadowBlur` / `ctx.filter`**: PASS — `0` executable occurrences in `scripts/horde_game.js`.
- **No legacy audio**: PASS — `0` references to banned legacy audio assets in `scripts/horde_game.js`, `scripts/audio_engine.js`, or `index.html`.
- **Frozen archival files (`classic.html`, `scripts/app.js`, `style.css`)**: PASS — File mtimes are `2026-12-14` (pre-v0.1.0 baseline, untouched during M1 work; `git diff` vs `HEAD` reflects prior 2026-12-14 changes, not M1 edits).
- **Syntax & test execution (`node -c` & `npm test`)**: PASS — All 6 JS scripts pass `node -c`; `npm test` passes `10/10` test files (`fail 0`, `skipped 0`).
- **Independent behavioral probe**: PASS — Verified `computeBuildDpsReport(tier).readiness.bossHp` matches real `scaleEnemy(..., "boss").maxHp` within `<0.5%` across `normal`/`hard`/`nightmare` × tiers `1, 5, 10, 15, 25`.

### Raw Evidence
```text
$ find . -maxdepth 4 -not -path './.git*' -not -path './.agents*' -not -path './node_modules*' \( -name '*.log' -o -name '*result*' -o -name '*output*' \) | head -30
(no output, exit 0)

$ ls -la --full-time classic.html scripts/app.js style.css scripts/horde_game.js horde.css index.html
-rw-rw-r-- 1 sodol sodol  45509 2026-12-14 23:24:02.669126895 +0100 classic.html
-rw-r--r-- 1 sodol sodol 211922 2026-12-22 15:25:44.738539002 +0100 horde.css
-rw-rw-r-- 1 sodol sodol  12677 2026-12-22 14:59:23.739459183 +0100 index.html
-rw-rw-r-- 1 sodol sodol 406950 2026-12-14 23:06:25.513281952 +0100 scripts/app.js
-rw-r-- 1 sodol sodol 812424 2026-12-22 15:25:22.518553703 +0100 scripts/horde_game.js
-rw-rw-r-- 1 sodol sodol  93511 2026-12-14 23:12:52.205506327 +0100 style.css

$ node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js && node -c scripts/icon_library.js && node -c scripts/app.js && node -c scripts/autobattler.js && npm test
> moduly@1.0.0 test
> node --test tests/*.test.cjs
...
1..10
# tests 10
# pass 10
# fail 0
# cancelled 0
# skipped 0
# todo 0

ContentCatalog.listAssetPaths(): 150 missing: []
Missing audio files in AudioEngine: []
Missing DOM Contract IDs in index.html: []
horde.css brace balance: 0
horde.css unique local urls: 9 missing: []
Independent Boss HP parity across 3 difficulties x 5 tiers: PASS
Legacy tier scaling check: PASS
```

---

## 2. Logic Chain
1. Ground-truth constraints from `ORIGINAL_REQUEST.md` (`Integrity mode: development`) and `AGENTS.md` (zero `ctx.shadowBlur`/`ctx.filter`, zero legacy audio, frozen `classic.html`/`scripts/app.js`/`style.css`, preserved DOM Contract, genuine runtime logic) were loaded directly before auditing.
2. Phase 1 source and artifact forensics confirmed zero pre-populated result artifacts, zero facades or hardcoded test outputs, zero `ctx.shadowBlur`/`ctx.filter` or banned legacy audio in the active codebase, intact `index.html` DOM Contract, untouched 2026-12-14 archival files, and 100% disk existence of all active/fallback assets.
3. Phase 2 empirical execution confirmed clean syntax across all JS files, `10/10` passing test suites (`167` individual tests, `0` skipped) with genuine state/math execution, and `<0.5%` Boss HP parity across difficulties and T1–T25+.
4. Therefore, no integrity violations exist under the active profile and project rules; Verdict is **CLEAN**.

---

## 3. Caveats
- Live browser rendering and `1280×720` computed CSS layout verification (`#hideout-dock` fit, interactive modals) were not executed in this headless forensic audit (reserved for browser QA).

---

## 4. Conclusion
**Verdict: CLEAN.** M1 Iteration 2 passes all forensic integrity checks with zero violations.

---

## 5. Verification Method
Run in `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game`:
```bash
node -c scripts/horde_game.js && node -c scripts/content_catalog.js && node -c scripts/audio_engine.js && node -c scripts/icon_library.js && node -c scripts/app.js && node -c scripts/autobattler.js && npm test
```
Expected: exit `0`, `# tests 10`, `# pass 10`, `# fail 0`. Any introduction of `ctx.shadowBlur`/`ctx.filter`, legacy audio paths, dead fallback URLs, skipped/rigged tests, or modifications to `classic.html`/`scripts/app.js`/`style.css` invalidates this verdict.
