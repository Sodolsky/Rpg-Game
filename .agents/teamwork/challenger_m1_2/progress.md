# Progress — challenger_m1_2

Last visited: 2026-12-22T14:23:00Z

- Verified `node -c` and `npm test` (10/10 pass, 0 fail).
- Executed empirical Node probes for:
  1. `getGemDropMLvlMul` & Boss `firstClear` tier drops across T1..T25
  2. Zdzisław gem slots (`Lv 1..50`), gem prices vs `baseMapGold` & simulated map gold, `BOUNTY_CONTRACTS`
  3. 5,000 + 50,000 Gamble rolls, 1,000 Main Shop refreshes (10,000 items), soft-pity trigger/reset, `gamblePityCount` save/load round-trip, and `renderVendorModal` HTML output
  4. T1..T25 Atlas progression, `scaleEnemy`, `generateItem`, `generateBossUniqueItem`, `spawnItemDrop`, Atlas Seals, `renderMapsModal`, and physical event spawns (`treasure_goblin`, `executioner_contract`)
- Found 2 bugs (`REQUEST_CHANGES`):
  1. `treasure_goblin` (`L4937`) & `executioner_contract` (`L4978`) still use legacy `1.68^(tier-1)` / `1.75^(tier-1)` HP scaling (up to 1.90B and 8.29B HP at T25 — 15,683× and 68,576× Boss HP!).
  2. `renderVendorModal` (`L16691`) renders non-silent `Pity: ${eng.gamblePityCount}/180` which overflows past `/180` (`195/180` verified in DOM probe, `maxPityReached: 203` in 5k sim).
- Writing `BRIEFING.md` and `handoff.md`.
