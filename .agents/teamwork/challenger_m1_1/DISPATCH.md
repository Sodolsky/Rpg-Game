# Dispatch — challenger_m1_1
Working directory: `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game/.agents/teamwork/challenger_m1_1`
Scope: Empirically stress-test M1 combat math (explosions, chains, Reactive Detonation, `del_orbit`/`orbit_blades` ICD/cap/math sync, `recordDamage` overkill, `computeBuildDpsReport` Boss HP T1–T25).

## 2026-12-22T14:18:51Z
Stress-test M1 combat math directly against `HordeEngine` and `ContentCatalog`:
1. Trigger kills with `eff_ice_boom`, `eff_blood_boom`, `corpse_explosion_30`, and `death_detonation` under worst-case multi-socketed support gems (`maxSupTier` vs sum), adjacent weak mobs (NO cross-source chain ping-pong, NO crits, NO status spread), matching reactions within `<= 2.5s` vs `> 2.5s` (`+60%`/`+25px`, `>=2` statuses, `+55%`), plus 6 Elemental Reactions `+25%` multipliers.
2. Test `damageEnemy` overkill on a `10 HP` mob hit for `5000` damage — verify `dmgLog` and `damageWindow` record `10`, not `5000`.
3. Rapidly recast `del_orbit` and `orbit_blades` 10 times with high CDR + `orbiting_blades_proc` — verify Refresh-on-Recast, Impuls Odnowienia, shared per-slot ICD `<= ~4-4.5` hits/sec per target, global cap `<= 12`, `_computeSpellMath` sync.
4. Compare `computeBuildDpsReport` Boss HP vs actual `scaleEnemy` Boss HP across T1, T5, T10, T15, T20, T25 on Normal, Hard, and Nightmare (with and without `gem_seal` / HP mods).
