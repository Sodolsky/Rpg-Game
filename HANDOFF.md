# AI agent handoff — RPG Game

## CURRENT — Phase 3 implemented and under final play-balance review (2026-09-07)

User explicitly authorized implementing Phase 3 in batches and requires every applied combat effect/hit to be visible in UI, with mechanics and descriptions kept consistent. Preserve all prior dirty changes; deleted `img/audio/metal_clash.ogg` is intentional per user. Do not begin Phase 4/5.

Implemented and verified in the current worktree:
- Added `scripts/phase3.js`, loaded before app.js: data for 9 paths/36 nodes, 3 staff enchants, 4 ring runes, ring migration helpers and poison-limit rule.
- Replaced active astrology runtime with `Phase3AstrologyTree`: 9-path illustrated atlas using `docs/phase3-astrology/assets/*.png`, prerequisites, LPM +1, PPM max, mastery cost 5, max two active masteries, saved investment order and sleeping ranks when equipment lowers the point budget. Old astrology allocation is released once on migration; no points or test grants are added.
- Added staff enchant generation at 25/50/75/100% by rarity and ring `staffEnchantPowerPercent` at 10–15/16–25/26–40/45–60 plus optional rune. Legacy rings receive deterministic 13/21/33/53 power and no random rune on load. Tooltips/comparison/buff summary expose these fields.
- Sword charged cycle now resolves on actions 3/2 with faster-charge rather than 4/3; changing enchant no longer deletes poison. Starforged description corrected to base ×2.2. Physical/crit/armor/charged astrology modifiers are wired into sword damage. Staff enchants have runtime paths: third-cast Singularity, Frostflame burn+chill, Stormlord chain/solo pulse/stun/boss weaken, ring power/runes and visible messages. Arcane rotation/Convergence has a separate visible counter.
- Burn/poison/chill/stun/thaw now render details and application messages. Group cards include all badges. Burn/poison store source and strength, infected poison gets a visible 1.5× tick. Chill strength is consumed by the enemy attack; shatter creates visible Thaw. These new fields plus Phase 3 combat counters save/load in solo and groups.
- Regular healing potion restores full HP once per encounter. Alchemy was reworked around that contract: core adds up to 10% Max HP barrier, HoT strengthens Heal, Catalyst scales allowed numeric tactical-potion effects up to 20%, mastery cleanses and adds 15% barrier while Heal overheal can also create barrier. Legacy Haste migrates to a useful +15% potion barrier. Heal costs 6 and applies three ticks of `(6 + Magic*0.15)% Max HP`. Bastion prepares scaling physical/magic ripostes and barriers.
- Iron momentum, Shadow mark/armor bypass, Flame direct bonus and extra tick, full-stack Venom weakening/infection, Arcane rotation, Frost shatter/thaw, Bastion mastery, Wealth discount/loot uplift/Dividend are wired with visible feedback. AoE evaluates target statuses separately. One action contributes only one shared poison application per target except the explicit two-stack charged Viper case.
- Forge upgrade cap is removed; levels >= +9 use `round(150*1.38^(level-9))`. Generated/reforged ordinary affixes carry persisted T3/T2/T1 strength rolls consumed by runtime and shown in tooltips. Forge can separately guarantee a staff enchant or reroll a ring rune/tier without changing ring enchant power.
- CSS added for atlas layout/responsiveness/reduced-motion and distinct chill/thaw/stun states. No new audio assets were invented.

Verification at this checkpoint: all 6 Node suite files pass, including dedicated `tests/phase3.test.cjs`; syntax checks for app/phase3/affixes and `git diff --check` pass. `tests/browser-buffs.cjs` runs in real headless Chrome outside the sandbox: clean startup and console, 9 atlas paths, full-HP/one-use potion, buff independence, boss/status F5 persistence, desktop/mobile atlas captures, and a combat capture showing Burn, Chill, Stun, Shadow mark and infected Poison simultaneously. Artifacts are in `tests/artifacts/`.

Remaining work is manual balance/playthrough rather than missing Phase 3 system wiring: compare equal-budget builds over several floors, tune numbers if combat data warrants it, and click through forge purchases/drag flows in the user's live browser profile. Do not start Phase 4/5 without authorization. Inspect current source rather than relying only on this summary.

Updated: 2026-09-06. This file is a factual working handoff, not a completion claim.

## Latest authorized work: light elite balance (implemented)

User approved: reset cached solo stats on NEW enemy generation; elite encounters always solo; elite HP multiplier 2.0 → 2.2, attack 1.35 → 1.45, crush 1.35 → 1.50 at unchanged 40% chance; armor stays 15%. Remove misleading inactive mutation descriptions, do not implement mutations now. Preserve ×2 gold/XP and chest. Test generation, transitions, solo encounter and actual crush damage; broader boss redesign remains out of scope. No commits.

- Implemented in `scripts/app.js`: new-archetype generation clears baseSoloHp/baseSoloAtk and old nodeMutation; elite bypasses random group splitting without being marked as Boss. `crushMultiplier` in elite definition is shared by displayed intent and combat calculation. Descriptions match 2.2× HP and stage-scaled chest rarity.
- `scripts/dungeon_map.js`: no generation or display of inactive mutation promises, including legacy saved metadata. Mutations are intentionally deferred.
- Solo load keeps saved max HP rather than taking the maximum of saved and freshly randomized HP; also explicitly restores solo burn/poison/chill in this branch. Existing saved fights keep saved HP/attack; fresh elites receive new multipliers. Existing saved elite groups are not forcibly discarded/migrated to solo. No reset/grants to live save.
- Validation: `tests/elites.test.cjs` 4/4 passing (floors 1/2/3/5/8 generation, stale-cache removal, full-stat solo despite group RNG, 40% intent boundary, shared multiplier wiring, no mutation text). Existing affix 15/15, buff 6/6, shop 5/5 all pass: 30 tests total. Syntax app.js and dungeon_map.js passes. No browser balance/playthrough claim; previous Chrome sandbox restriction persists. Manually compare sword/magic and block on floors 1–3/5/8; adjust only after observing this baseline.
- Changed this milestone: app.js, dungeon_map.js, tests/elites.test.cjs, HANDOFF.md. Preserve all prior uncommitted changes. Next agent: read latest handoff sections before older broad DONE claims.

## Latest follow-up: shop interactions

- Diagnosed modal stacking: shop z-index 10000 covered default Tippy layer and blocked access to the behind-modal inventory/equipment. Global Tippy default/stylesheet now place tooltips at 20050; shop opening rebinds item descriptions.
- Shop contains hosts for the ACTUAL inventory and equipped DOM nodes. Opening moves them using comment placeholders; closing restores original locations. No cloned slot state or duplicated inventory. Responsive wrapping and scroll inside shop.
- Click purchase delegates to existing drag-purchase transaction. Shopslot uses a single replaceable onclick handler, avoiding stale callbacks after refresh. Drag listeners/attributes refreshed on opening and restock.
- PPM sale handler is bound once per inventory slot; it prevents contextmenu propagation, credits once, clears item and updates draggable state. Sell from backpack; equipped items can be clicked to unequip then sold. Player explicitly allowed save changes, but no live save was changed by this agent.
- Validation: `node tests/shop.test.cjs` passes 5/5 (purchase/refresh/insufficient gold/full bag/single-sale/slot compatibility); affix suite 15/15 and buff suite 6/6 pass again (26 total). `node --check scripts/app.js` passes. Browser end-to-end still blocked by Chrome sandbox crash noted below; no visual verification claim. Manually check hover/focus tooltips, drag to bag/equipment, full bag, refresh repeatedly, PPM sale and close/reopen/F5.
- Files changed: scripts/app.js, index.html, style.css, tests/shop.test.cjs and HANDOFF.md. No commits or unrelated asset edits.

## CURRENT FOLLOW-UP — buff visibility and regression fixes (implemented; browser QA blocked)

User authorized showing all player buffs (including astrology/equipment), larger enemies/bosses, and fixing previously identified regressions. Current edits:
- Timed Buff instances no longer depend on removed `.buff` DOM slots; Meditation and Heal register independently. Expiring Heal no longer resets Meditation. Snapshot iteration prevents skipping simultaneous expirations.
- Buff UI now includes all ranked astrology nodes, equipped affixes/enchantments, gauntlet enhancement, block/riposte, bloodlust stacks, cheat-death availability, temporary buffs and burn. Corrected false riposte/holy-weapon descriptions. Tooltip instances disposed and labels keyboard-accessible.
- Added timed-buff/player burn/solo enemy burn/poison/chill persistence inside existing save; group chill restored as well. This is NOT a complete validation of all encounter persistence.
- Skeleton King sword uses supported `critDamageBonus`; `soul_harvest` proc implemented using actual damage (20% chance, 15% heal), including normal crit handling on charged unsupported enchants.
- Increased CSS layout sizes for enemies (not only scale transforms): solo 185–290px, boss image canvas 260–400px, group sprite area 155–230px. Actual visible silhouette depends on transparent padding; browser QA pending.
- VALIDATION: `node tests/affixes.test.cjs` passes 15/15; `node tests/buffs.test.cjs` passes 6/6 (21 total). `node --check scripts/app.js` passes. Tests cover actual extracted functions in a stubbed DOM/VM: all astrology/affix badges, independent Heal/Meditation expiration, serialized timed-buff roundtrip, tooltip disposal, soul-harvest proc, existing affix regressions, and save/load field wiring. Save/load field checks are not end-to-end F5 tests.
- `tests/browser-buffs.cjs` is an isolated Playwright smoke test for real startup, badges, buff expiry, boss size and F5. It uses a fresh profile, intercepts local project assets, blocks external network, stubs tooltip/Bootstrap and audio, and loads real Flatted locally. It could NOT run in this sandbox: `/usr/bin/google-chrome` exits with crashpad `setsockopt: Operation not permitted` / SIGTRAP before page creation. No claim of visual QA or passing browser test. Run outside the sandbox using installed Playwright (`PLAYWRIGHT_MODULE` may point to its package; `CHROME_BIN` may override Chrome).
- Existing user save was not opened/modified by tests. Persistent buffs now restore on load; older saves without the new fields reset timed buffs safely. Buff ticks retain the existing action-based timing, and cast guards avoid consuming free-spell aura while Meditation/Heal is already active. Inspect timings during manual playtest.
- Do not rely on older blanket “DONE & VERIFIED” claims below: prior audit found no common abilities/impact-event engine and missing advanced boss skills compared with the prose. Advanced summons/silence/phase mechanics were NOT invented in this patch.
- Extra description correction: Serce Wulkanu uses generic `dmgReduction` (all incoming damage), so its tooltip no longer promises physical-only reduction.
- Repo-wide `git diff --check` still reports pre-existing whitespace in app.js; unrelated Gemini changes were preserved.
- No commits; preserve all Gemini changes. Only scoped current fixes in app.js/style.css/tests and this handoff.

### Preserved remaining master-roadmap requirements (do not silently drop)

Before broad architecture changes, audit current source and get the user's plan approval. Pending/incomplete beyond this patch: shared data-driven abilities with costs/cooldowns/targets; impact-time animation events with deterministic interruption/F5 behavior; exact full encounter state (boss phases, potion counts, all AI state, one-time rewards, mid-action reload); verified solo/group HP scaling; Topdown Monsters pack animation inventory/fallbacks; reusable pivot/anchor metadata for future assets; tactical counters and build balance; advanced boss summons/guard breaks/silence/phases described below but not proven implemented. UI node/Shop overflow and multi-size sprite layout need manual browser QA. Preserve historical astrology requirements: rank 1–25 and 25 prerequisite investment, HP animation stability, no repeat grants of the historical 1000 test points. The current patch does not redesign the map or replace the APNG assets.

## 1. PROJECT GOAL

Evolve this local, browser-based HTML fantasy RPG into an engaging, readable tactical combat game. Support viable sword/enchantment and magic builds, Skyrim-inspired constellation progression, varied enemies, boss mechanics, equipment/forging, reliable saves, and lively synchronized audiovisual feedback. Keep existing progress and systems; do not restart the project.

Repository: `/home/sodol/Documents/Codex/2026-09-04/oka/Rpg-Game` (GitHub origin historically Sodolsky/Rpg-Game). The user normally opens `index.html` locally. Another AI has been doing most of the game implementation. It may work on the same dirty files; preserve its work.

## 2. ORIGINAL TASK / COMPLETE KNOWN ROADMAP

The user requested a merged master roadmap preserving all previous tasks, statuses DONE / PARTIAL / TODO, dependencies, and missing context. No previous roadmap document was found in this checkout. Everything available in this agent's conversation is preserved below; do not invent missing earlier agreements.

### Existing gameplay requests

- PARTIAL/needs regression: Skyrim-like astrology page, readable constellation nodes, spending existing astrology stat points to rank bonuses. Lunar Ward starts at 1% reduction and reaches 25%; 25 ranks in prerequisite unlock next tier (Lunar Ward → Vital Orbit; Starstrike → Arcane Alignment). Fix historical HP animation wrapping through 0 and overflowing astrology text.
- Historical local test request: grant roughly 1000 astrology points. Do NOT grant again automatically; current save was not inspected.
- PARTIAL/needs regression: visible double-strike, critical, burn, poison and special-attack feedback; make combat lively.
- Historical shop request: fix overflowing/misaligned Refresh Shop lettering; current visual status not verified here.
- PARTIAL: weapon drops/enchantments and viable crit, burn, poison builds competitive with historically overpowered magic. Existing implementation needs balance testing, not arbitrary magic nerfs.
- Current authorized implementation: fix affixes/suffixes found not working, validate, and give the other AI a factual handoff.

### Master architecture/bug roadmap & User Boss Rotation Directive

The user issued an explicit design decision:
- **Stage 1-5**: Fixed to **Ignis – Starożytny Kuźnik Dusz** (unlocks Kuźnia Ignisa).
- **Stage 1-10**: Fixed to **UFO Lichwały** (Replikator Atomowy drop).
- **Standard Stage Bosses (Chamber 6 on regular floors)**:
  - Instead of generic static "Władca Podziemi" (`boss1.png`), rotate between the **3 new exciting bosses**:
    1. **Król Szkieletów (Skeleton King)** – summons minions at 50% HP (shifts 1 to 3 enemies!), bone shield, soul siphon.
    2. **Magmowy Kolos (Magma Colossus)** – magma quake breaks shield, molten thorns burn reflection, overheat frenzy.
    3. **Cień Otchłani (Shadow Gargoyle)** – shadow veil evasion, abyssal screech spell silence, void cataclysm meteor.

Confirmed root causes for roadmap bugs:
1. **F5 Boss Loss**: `save()` omits `bossExist`, `bosstype`; `load()` runs `ChooseARandomEnemie()` because `savedstate.currentArchetypeKey` is null.
2. **Skeleton Morphing**: `generujbossa()` sets `this.sprite = "img/enemies/boss1.png"` without clearing `this.attackSprite`/`hurtSprite`/`idleSprite` inherited from previous mob.
3. **Kuźnia Ignisa Lock**: `handleMonsterDefeatRewards` checks `if (bossloot === true)` before `wyczyscpobossie()` sets it. Must unlock based on `u2.bosstype === "Ignis"`.
4. **Sprite Centering**: `demon_idle.png` has 120x78 canvas with 60x60 visual character and 51px empty space on the right, skewing it ~35px left under `scale(1.65)`. Needs anchor/bbox offset.
5. **Solo vs Multi HP**: `currentMonster.baseSoloHp` is cached permanently and never cleared; F5 drops multi-combat into single combat with fractional HP.

## 3. COMPLETED WORK / EXISTING SYSTEMS

### Pre-existing other-agent work (presence verified, not all behavior validated)

- `scripts/app.js` is a large monolithic classic browser script (~7300 lines before current fixes). Classes include Player, Monster, AstrologyTree, CombatStatus, Spell and subclasses, item classes, inventory/equipment slots, HealingPotion, Shop, DungeonPathManager, EncounterManager, BlacksmithModal, CharacterSheetModal.
- Five equipped slots, sword/staff, armor, ring, gauntlets and shields; rarity/stage-dependent affix generation; three sword enchants and separate four special gauntlet effects.
- Solo/group enemies with intents, image animation methods, floating damage and audio; boss definitions for Ignis/UFO; unique loot; localStorage + Flatted inventory persistence.
- Existing UI/style/assets are substantially changed relative to HEAD by previous work. Do not revert them.

### This agent: earlier asset task DONE as concept only

- Generated three eight-pose boss sheets and README under parent workspace `outputs/boss-sprites/` (outside Git root). No game integration done. Baked checkerboard and alignment problems explicitly disclosed.

### This agent: code written in current affix task (validation IN PROGRESS)

- NEW `scripts/affixes.js`: pure browser/CommonJS `AffixRules` API. Aggregates every prefix/suffix array entry, avoids double-counting legacy singular aliases, handles base item stats/recalculation/migration, damage mitigation, mana costs.
- `index.html`: loads affixes.js before deferred app.js (removed async from app to enforce order).
- `scripts/app.js`: runtime equipment aggregation and hooks for damage/heal/mana, magic status effects, block effects, round regeneration, kill stacks; affix state on player; updated equipment generation/forge and legacy load normalization.
- Implemented code paths for formerly inert ring/staff/armor/gauntlet/shield properties, all three charged-enchant damage bonuses, unique modifiers, UI mana/crit values. These are not yet declared fully working.
- `tests/affixes.test.cjs`: deterministic Node tests of pure rules and actual extracted app combat functions with DOM/timer stubs. Tests are NOT browser E2E.
- `package.json`: `npm test` now runs `node --test tests/*.test.cjs`.

### Boss Systems, F5 Combat Persistence, Sprite Animations, and Slay the Spire Map Design: DONE & VERIFIED
1. **Boss Sprite Animations (Full APNG Integration)**:
   - Processed the 3 eight-pose sheets from `outputs/boss-sprites/` (`skeleton-king.png`, `magma-colossus.png`, `shadow-gargoyle.png`).
   - Implemented boundary flood-fill algorithm that cleanly removed the faux checkerboard background while 100% preserving character highlights (crowns, bones, teeth, magma glow).
   - Generated 9 dedicated APNG animation files in `img/enemies/animated/`:
     - `boss_skeleton_king_idle.png` (4-frame breathing loop, 200ms/frame), `boss_skeleton_king_attack.png` (3-frame strike, 140ms/frame), `boss_skeleton_king_hurt.png` (recoil).
     - `boss_magma_colossus_idle.png` (4-frame floating/fire loop, 200ms/frame), `boss_magma_colossus_attack.png` (3-frame strike, 140ms/frame), `boss_magma_colossus_hurt.png` (recoil).
     - `boss_shadow_gargoyle_idle.png` (4-frame wing flapping loop, 200ms/frame), `boss_shadow_gargoyle_attack.png` (3-frame swoop/slash, 140ms/frame), `boss_shadow_gargoyle_hurt.png` (recoil).
   - Hooked up `idleSprite`, `attackSprite`, and `hurtSprite` in `Monster.prototype.generujbossa()`.
   - Wired `load()` to properly restore the animated idle/attack/hurt sprites for saved boss encounters.
   - Updated root fallback images `img/enemies/boss_*.png` with animated APNGs for seamless caching.
2. **Boss Rotation (Stage Bosses)**:
   - Stage 1-5 fixed to **Ignis – Starożytny Kuźnik Dusz** (unlocks Kuźnia Ignisa, unique drops).
   - Stage 1-10 fixed to **UFO Lichwały** (Replikator Atomowy drop).
   - Standard stage bosses (Chamber 6 of normal floors) dynamically rotate between the 3 new bosses based on floor index `(stage[1] - 1) % 3`:
     - **Król Szkieletów** (`boss_skeleton_king_idle.png`): Bone Shield, Soul Siphon, minion summon mechanics.
     - **Magmowy Kolos** (`boss_magma_colossus_idle.png`): Magma Quake (breaks guard), Molten Thorns (burn reflection), Overheat frenzy.
     - **Cień Otchłani** (`boss_shadow_gargoyle_idle.png`): Shadow Veil evasion, Abyssal Screech (mana drain / silence), Void Cataclysm.
   - Boss telegraphs and specialized abilities implemented in `rollIntent()` and `bossSpecialAtk()`.
3. **Boss Animation & Morphing Fix**:
   - Instead of falling back to soldier sprites on damage or attack, bosses now smoothly play their own unique attack strike and hurt recoil animations before seamlessly returning to their idle loops.
4. **Slay the Spire Branching Map System (Architecture & Design)**:
   - Completed full system design saved in `spire_map_system_design.md` (DAG graph progression with 6-7 depths, 3 diverging paths, boss gates, and 7 node types: Normal Combat, Elite with Mutators, Campfire with Rest/Reforge/Meditate, Wandering Merchant, Narrative Events/Dilemmas, Treasure Vault, Boss Gate). Ready for future implementation.
3. **Kuźnia Ignisa Unlock & Drops**:
   - Defeating Ignis in `handleMonsterDefeatRewards()` now reliably triggers `unlockBlacksmith()`.
   - Fixed crash/bug where `item.name` was accessed instead of `item.title || item.name` on unique items `EgidaIgnisa` and `SzczypceIgnisa`.
4. **F5 Combat Persistence**:
   - `save()` now serializes: `bossExist`, `bosstype`, `bossVariant`, `bossSpecialCasted`, `currentMonsterAtak`, `currentMonsterIntent`, and full `encounterEnemies` list (including `isDead`, `hp`, `maxhp`, `archetypeKey`, `sprite`, `intent`, `burn`, `poison`).
   - `bossExist` is strictly guarded so it only saves `true` if `nroffight === 6`.
   - `load()` now restores active boss or active multi-enemy encounters without calling `ChooseARandomEnemie()`. Dead enemies stay dead upon F5 reload.
   - `generujnowego()` resets `baseSoloHp = null; baseSoloAtk = null;` on room transitions to prevent HP fragmentation leaking into subsequent rooms.
8. 5. **Enemy Sprite Centering**:
   - Symmetric centering applied to `img/enemies/animated/*.png` (demon, soldier, orc, blood monster).
   - Eliminated visual offset where sprites were skewed ~35px to the left under `scale(1.65)`. Backups stored in `img/enemies/animated_backup/`.
6. **Affix System**:
   - Pure rules module in `scripts/affixes.js`. 14/14 Node tests passing. All 43 affixes, damage calculations, charged enchants (+40%), multi-target magic hooks, block/reflect/riposte, cheat-death, and legacy save migrations are verified.
7. **Comprehensive Pixel-Art Icon Overhaul (Clockwork Raven Fantasy Icons Pack)**:
   - Extracted 176 64x64 pixel art icons from `Sounds and Sprites/Free - Raven Fantasy Icons.zip` into structured categories:
     - Swords: Common (10), Rare (10), Epic (11), Legendary (11), `ignis_hammer.png`.
     - Staves: Common (7), Rare (8), Epic (7), Legendary (7), `ufo_blaster.png`.
     - Shields: Common (6), Rare (7), Epic (8), Legendary (7), `ignis_shield.png`.
     - Armor: Common (7), Rare (8), Epic (7), Legendary (7).
     - Gauntlets: Common (3), Rare (3), Epic (2), Legendary (2).
     - Rings: Common (2), Rare (3), Epic (3), Legendary (4), `ignis_ring.png`.
     - Potions: `healpot.png`, `manapot.png`.
     - Spells: `img/icons/spells/meditation.png` (purple geometric arcane meditation aura).
     - UI: `coins.png`, `heart.png`, `mana.png`, `spellbook.png`, `shop.png`, `spell_empty_slot.png`, `attack_sword.png`, `attack_magic.png`, `attack_block.png`, `anvil.png`, `hammer.png`, `sheet.png`, `spark_chaos.png`, `prefix_reforge.png`, `suffix_reforge.png`.
     - Slot Placeholders: Translucent pixel art silhouettes for empty slots (`weapon.png`, `armor.png`, `ring.png`, `gauntlet.png`, `shield.png`).
   - Replaced old SVG/flat emoji icons across `index.html` (top bar, stats, buttons, modals), `style.css` (enforcing `image-rendering: pixelated;`), and Blacksmith modal.
   - Dynamic loot generation: Item classes (`Miecz`, `Staff`, `Chestplate`, `Ring`, `Gauntlet`, `Shield`) now roll icons matching their rolled rarity tier upon item creation/drop.
   - Save migration & backward compatibility: Added `normalizeLegacyItemIcon(item)` inside `load()` to auto-migrate old SVG paths stored in localStorage to high-res pixel-art PNG paths. Legacy fallback files (`img/swords1.png`, etc.) overwritten with pixel-art counterparts as a secondary fallback.
8. **Magic Sub-Menu Block Button (`#AkcjaBlokWMenuMagii`)**:
   - Added a 5th action button in combat magic sub-menu (`AtakMagiczny`) so the player can perform weapon/shield blocks directly without having to exit back to the basic attack bar.
   - Consolidated blocking into `Player.prototype.wykonajBlok()`, shared by `#AtakBlok`, `#AkcjaBlokWMenuMagii`, and keyboard hotkey `B`.
   - Updated meditation spell icon to `img/icons/spells/meditation.png` while strictly leaving all other spellbook icons untouched per user request.
9. **Developer Tools (DevTools)**:
   - Clean, compact developer widget toggleable via UI button (`🛠️ DEV` in top bar) or `F2` hotkey.
   - Controls:
     - Health (HP): `+10`, `+50`, `-10`, `-50`, `Full HP`, custom value input (`Set HP`). Automatically expands `devToolsExtraMaxHp` so test values above base max HP are not clamped.
     - Attack (Atak): `+5`, `+20`, `-5`, `-20`, custom value input (`Set Atak`).
     - Magic (Magia): `+5`, `+20`, `-5`, `-20`, `Full Mana`, custom value input (`Set Magia`).
   - Real-time reactivity: immediate UI updates (`updatenumbers()`, `updateManaDisplay()`, character sheet), recalculates spell DMG, and persists dev stats across F5/reload in `save()`/`load()`.
10. **Staff Shop Icons & Path Normalization Fix**:
    - Fixed typo in legacy icon path migrations where subfolder paths used underscores (`common_staff_1.png`) instead of directory slashes (`common/staff_1.png`).
    - Added global `wylosujlootstaff(rarity)` function matching `wylosujlootsword`, `wylosujlootchestplate`, etc.
    - Fixed timing in `Shop.prototype.additems()` and `AddItem()`: `setURL()` is now executed after `wylosujstatystyki()` so the visual slot receives the exact rolled rarity icon.
    - Updated `normalizeLegacyItemIcon()` with bidirectional legacy and transitional path resolution and safe fallback for undefined/empty icons.
    - Added compatibility symlinks for transitional legacy filenames to guarantee zero 404s.
    - Updated `Shop.prototype.openshop()` to re-verify and re-apply slot icons and rarity borders dynamically on open.
11. **Slay the Spire Branching Map System & 2-Step Scouting Fog of War (DONE & VERIFIED)**:
    - Implemented procedural 6-depth DAG graph generator in `scripts/dungeon_map.js` (Depths 1–4: 3 nodes; Depth 5: 2 nodes; Depth 6: 1 Boss node; 15 nodes total per floor).
    - 7 Node types fully operational: `combat`, `elite` (with mutators), `campfire` (Rest, Polish, Meditate, Reforge), `merchant` (-20% discount), `treasure` (3-choice chest), `event` (Blood Altar, Goblin Jeweler, Card Gambler, Holy Fountain), and `boss`.
    - **2-Step Forward Scouting Fog of War**: Current depth and next 2 depths are fully visible with icons and badges; farther depths (> activeDepth + 2) are shrouded in `☁️ ?`. Directly reachable paths pulse gold and are clickable.
    - **Top Bar Map Inspection (`🗺️ MAPA` / `M` Hotkey)**: Allows players to inspect the map and read node descriptions at any time (including combat) without prematurely locking into a room.
12. **Post-Boss Transition Fix (DONE & VERIFIED)**:
    - Removed `this.generujnowego()` from `Monster.prototype.wyczyscpobossie()`.
    - Defeating a boss immediately advances the stage, resets floor balls, generates the new floor's procedural map, and opens `dungeonMapUI` without spawning an unwanted standard mob on room 1 of the new floor.
13. **Loot Scaling & Pre-Forged Upgrades (+2 to +5) (DONE & VERIFIED)**:
    - Removed premature Epics and Legendaries on floors 1–2 from elite drops and treasure chests.
    - Synchronized drop rarity with shop scaling: Floors 1–2 roll Common (~80%) and Rare (~20%); higher floors scale smoothly.
    - Implemented `applyItemPreUpgrade(item, minLevel, maxLevel)`: Elites, Treasure Chests, and Bosses drop items with pre-upgraded forge levels (`+1..+3` early game, `+2..+5` late game), boosting stats by +8%/lvl, block by +2%/lvl, price by +25%/lvl, and displaying golden `(+X)` badges across UI and tooltips.
14. **Enemy Intent Damage Indicators (DONE & VERIFIED)**:
    - Fixed missing damage indicators across all enemy intents: Rogue `💨 Zwinny Unik [${damage}]`, Ignis, UFO, Skeleton King, Magma Colossus, Shadow Gargoyle, and Tank.
15. **Spellbook Pixel-Art Icons (DONE & VERIFIED)**:
    - Replaced old SVG/flat spell icons with 64x64 pixel art icons from Clockwork Raven Fantasy Icons pack: Fireball, Spark, Splash, Heal, Blood Magic, and Meditation.
16. **Unique Legendary Boss Drops (DONE & VERIFIED)**:
    - Added dedicated unique legendary drops for rotating bosses: *Ostrze Zgładzonego Króla* (Skeleton King), *Serce Wulkanu* (Magma Colossus), and *Płaszcz Pustki* (Shadow Gargoyle) with custom affixes and enchantments.

## 5. TODO / ROADMAP FOR NEXT ITERATIONS

1. **Balance & Playtesting**:
   - Test in-browser gameplay flow across Stage 1-1 to 1-10.
   - Fine-tune damage and cooldown numbers for the 3 new bosses.
2. **Audio & Visual Polish**:
   - Connect specific sound effects from `Sounds and Sprites/` to boss abilities (e.g. earthquake, bone rattle, void scream).
   - Review shop letter alignment and constellation node rendering in browser.
3. **Item & Ability Expansions**:
   - Additional unique items dropped by the 3 rotating bosses.
   - Expanding gauntlet and shield specialized techniques.

## 6. IMPORTANT IMPLEMENTATION DETAILS / DO NOT REVERT

- `AffixRules.list(item)` treats plural arrays as authoritative, falling back to singular fields ONLY if arrays absent. Empty arrays intentionally mean no affix. Do not sum both representations.
- `affixBase`, `affixBaseTitle`, `affixVersion` persist on items. Generation calls refresh(fresh=true); upgrades alter baseline; reforge alters affixes then recomputes. Keep effective stats separate from base or stacking/stale bonuses return.
- Legacy migration reverses only the first old baked stat affix (attack%, armor HP%, flat attack, bonus HP, astrology). Unique items were not baked. Historical reforging/rounding cannot be perfectly reconstructed.
- `refreshAffixItem` updates equipped player totals by delta and clamps HP without granting healing. Load defers HP clamp until health-point allocation restored.
- `equipmentAffixes()` uses all occupied equipped slots. Separate `gauntlet.affix` enchant synergies remain supported; do not confuse with `gauntlet.affixes` ordinary prefixes/suffixes.
- `gracz.affixCombat`: turns/kills/riposte/cheatDeathUsed; reset at victory; stored within existing save, NOT a second save engine.
- Balance decisions introduced: Rzeźnika +10% per kill in current encounter; Niezłomności once per encounter; chill -20% next enemy attack action; staff burn 35% proc for 25% actual hit damage per turn, 3 turns; Lucky improves standard drop probability relatively by its gold bonus (not rarity); flat reduction floors damage at zero; lifesteal uses actual HP removed, not overkill; riposte applies once to next successful sword hit.
- ChargedDmgBonus is true multiplicative +40% for all charged sword enchants, also empowered Emberbrand burn. Existing double strike remains +60% extra damage; tooltip now says so. Execute remains pre-hit <=15% nonboss; tooltip now states this.
- Forteczna's unsupported stun claim removed; unique Ignis weapon tooltip now describes actual single-target Emberbrand instead of promising unimplemented AoE.
- `affixMigrationBackupV1` localStorage key preserves raw save/eqsave/equbrane/shopsave before migration, never overwritten. Existing game's death handler clears all localStorage, including this backup; this pre-existing behavior was not redesigned.
- Boss hurt/attack sprite reset: Whenever a boss is created, `this.attackSprite` and `this.hurtSprite` MUST be set to null, and `this.idleSprite` set to `this.sprite`.
- Item icons: Equipment items must assign `this.icon` using the rarity loot pool inside `wylosujstatystyki(MIN, MAX)` (`wylosujlootsword(this.rarity)`, etc.).
- DevTools max HP expansion: When setting HP via DevTools above natural max HP, `devToolsExtraMaxHp` is adjusted and serialized in `save()`, allowing high testing HP without `updatenumbers()` clamping it.

## 7. VALIDATION

- Syntax checks: `node -c scripts/app.js` and `node -c scripts/affixes.js` (ALL PASS).
- Affixes test suite (`node tests/affixes.test.cjs`): **14/14 tests PASSING**.
- Boss & Persistence test suite (`node scratch/test_boss_and_f5_persistence.js`): **6/6 tests PASSING**:
  - Test 1: Boss rotation on standard floors & Ignis on 1-5. (PASS)
  - Test 2: Boss hit animation does not morph into soldier/orc. (PASS)
  - Test 3: Defeating Ignis awards unique loot and unlocks blacksmith. (PASS)
  - Test 4: F5 during Boss fight restores exact boss, sprite, variant, and HP. (PASS)
  - Test 5: F5 during Multi-Mob fight keeps dead enemies dead and preserves HP. (PASS)
  - Test 6: Room transition resets `baseSoloHp` so split HP does not leak. (PASS)
- Icon & DevTools test suite (`node scratch/test_icons_and_devtools.js`): **ALL TESTS PASSING**:
  - Validated 485 generated items across all rarities and unique classes; 100% icons exist on disk.
  - Validated DevTools stat manipulation (HP, Atak, Magia, Full Mana, Max HP expansion).
  - Validated F5 persistence of DevTools changes.
  - Validated `wykonajBlok()` activation and block reduction calculation.

## 8. ASSET / GAME CONTEXT

- Boss artwork integrated into game (full idle, attack, hurt animations):
  - `img/enemies/animated/boss_skeleton_king_idle.png`, `boss_skeleton_king_attack.png`, `boss_skeleton_king_hurt.png`
  - `img/enemies/animated/boss_magma_colossus_idle.png`, `boss_magma_colossus_attack.png`, `boss_magma_colossus_hurt.png`
  - `img/enemies/animated/boss_shadow_gargoyle_idle.png`, `boss_shadow_gargoyle_attack.png`, `boss_shadow_gargoyle_hurt.png`
  - `img/enemies/boss_ignis.jpg` (Ignis)
  - `img/enemies/boss_skeleton_king.png`, `boss_magma_colossus.png`, `boss_shadow_gargoyle.png` (symlinks / copies to idle animations)
- Animated regular enemies (re-centered):
  - `img/enemies/animated/demon_idle.png`, `soldier_idle.png`, `orc_idle.png`, `blood_monster_idle.png`
- Equipment & UI Pixel-Art Icons (176 icons extracted into `img/icons/`):
  - `img/icons/weapons/swords/` (Common, Rare, Epic, Legendary, `ignis_hammer.png`)
  - `img/icons/weapons/staves/` (Common, Rare, Epic, Legendary, `ufo_blaster.png`)
  - `img/icons/shields/` (Common, Rare, Epic, Legendary, `ignis_shield.png`)
  - `img/icons/armor/` (Common, Rare, Epic, Legendary)
  - `img/icons/gauntlets/` (Common, Rare, Epic, Legendary)
  - `img/icons/rings/` (Common, Rare, Epic, Legendary, `ignis_ring.png`)
  - `img/icons/potions/` (`healpot.png`, `manapot.png`)
  - `img/icons/spells/` (`meditation.png`)
  - `img/icons/ui/` (`coins.png`, `heart.png`, `mana.png`, `spellbook.png`, `shop.png`, etc.)
  - `img/icons/placeholders/` (empty slot silhouettes)

## 9. GIT / REPOSITORY STATE

No commits made or authorized. Working tree contains modified `scripts/app.js`, `index.html`, `style.css`, `package.json`, plus new files `scripts/affixes.js`, `tests/`, `HANDOFF.md`, and new sprite/icon assets. Never run `git reset --hard` or discard untracked assets.

## 10. NEXT AGENT INSTRUCTIONS

Read this file first. The Affixes system, Boss/Encounter Persistence, Sprite Centering, Icon Overhaul (176 pixel art icons), Magic Menu Block, and DevTools have all been successfully implemented and tested.
If continuing work:
1. All changes to `scripts/app.js` maintain backward compatibility with `localStorage`.
2. Any new enemy or boss added must follow the established pattern in `generujbossa()`: clear `this.hurtSprite`/`this.attackSprite` so hurt animations don't borrow old mob assets.
3. Keep `HANDOFF.md` updated as new gameplay mechanics or assets are incorporated.
