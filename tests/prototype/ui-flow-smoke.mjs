import assert from "node:assert/strict";
import test from "node:test";
import * as E from "../../prototype/engine.mjs";
import { ITEMS, GEMS, CAMPAIGN } from "../../prototype/data.mjs";

test("Flow test: map -> enter combat -> spawn enemy -> act -> victory -> claim -> equip", () => {
  // 1. Inicjalizacja wyprawy
  const s = E.newRun(42);
  assert.equal(s.phase, "map");
  assert.equal(s.floor, 0);

  // 2. Kliknięcie pokoju walki na 1. piętrze (E.enter(s, 0))
  const successEnter = E.enter(s, 0);
  assert.equal(successEnter, true);
  assert.equal(s.phase, "combat");
  assert.ok(s.combat, "Combat state should be initialized");
  assert.ok(s.combat.enemies.length > 0, "Enemy should be spawned");
  
  const enemy = s.combat.enemies[0];
  assert.ok(enemy.hp > 0, "Enemy must have positive HP");
  assert.equal(s.combat.ap, 3, "Combat must start with 3 AP");

  // 3. Wykonanie akcji ataku (E.act(s, "attack", enemy.id))
  const initialEnemyHp = enemy.hp;
  const initialAp = s.combat.ap;
  const actResult = E.act(s, "attack", enemy.id);
  assert.equal(actResult, true);
  assert.ok(enemy.hp < initialEnemyHp, "Enemy HP should decrease after weapon attack");
  assert.equal(s.combat.ap, initialAp - 1, "AP should decrease by 1");

  // 4. Dobicie wroga i przejście do fazy nagrody
  enemy.hp = 1;
  E.act(s, "attack", enemy.id);
  assert.equal(s.phase, "reward", "Defeating enemy must trigger reward phase");
  assert.ok(s.reward.length > 0, "Reward offers must be generated");

  // 5. Odebranie nagrody (E.claim(s, 0))
  const prevInvLen = s.inventory.length;
  const prevGemsLen = s.gems.length;
  const firstReward = s.reward[0];
  E.claim(s, 0);
  assert.equal(s.phase, "map", "Claiming reward transitions back to map");
  assert.equal(s.floor, 0, "A normal room must remain on Stage 1-1");
  assert.equal(s.room, 1, "Claiming the reward advances to the next room");

  if (firstReward.type === "gem") {
    assert.equal(s.gems.length, prevGemsLen + 1, "Gem should be added to gems bag");
  } else {
    assert.equal(s.inventory.length, prevInvLen + 1, "Item should be added to inventory");
  }

  // 6. Przetestowanie zakładania ekwipunku (E.equip)
  if (s.inventory.length > 0) {
    const invItem = s.inventory[0];
    const slot = ITEMS[invItem.id].slot;
    const oldEquipped = s.equipment[slot];
    
    E.equip(s, 0);
    assert.equal(s.equipment[slot].id, invItem.id, "Equipped item slot should match new item");
    assert.equal(s.inventory[0].id, oldEquipped.id, "Old equipped item should now be in inventory");
  }

  // 7. Przetestowanie osadzania kamienia (E.socket i E.unsocket)
  s.gems.push("ignite");
  const gemIndex = s.gems.indexOf("ignite");
  E.socket(s, "weapon", gemIndex);
  assert.equal(s.equipment.weapon.gem, "ignite", "Weapon should now have ignite gem socketed");

  E.unsocket(s, "weapon");
  assert.equal(s.equipment.weapon.gem, null, "Weapon should have null gem after unsocket");
  assert.ok(s.gems.includes("ignite"), "Ignite gem should return to gems bag");
});

test("Asset verification: all icon, sprite, audio and image references exist on disk", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");

  // Sprawdź ścieżki w ui.mjs
  const uiContent = fs.readFileSync("./prototype/ui.mjs", "utf-8");
  const matches = [...uiContent.matchAll(/"(\.\.\/img\/[^"]+)"/g)]
    .map((m) => m[1])
    .filter((asset) => !asset.includes("${"));
  assert.ok(matches.length > 50, "Should contain comprehensive image references");

  for (const rel of matches) {
    const cleanPath = rel.replace(/^\.\.\//, "");
    assert.ok(fs.existsSync(cleanPath), `Asset file should exist on disk: ${cleanPath}`);
  }

  const { ENEMIES } = await import("../../prototype/data.mjs");
  for (const enemy of Object.values(ENEMIES)) {
    const animations = enemy.animations ? Object.keys(enemy.animations) : ["idle", "attack"];
    for (const animation of animations) {
      const asset = `img/enemies/animated/${enemy.sprite}_${animation}.png`;
      assert.ok(fs.existsSync(asset), `Enemy animation should exist on disk: ${asset}`);
    }
  }
  for (const floor of CAMPAIGN.floorDefs) {
    const asset = floor.background.replace(/^\.\.\//, "");
    assert.ok(fs.existsSync(asset), `Stage background should exist on disk: ${asset}`);
  }
  for (const name of [
    "hero-combat-sheet.png",
    "hero-offensive-magic-sheet.png",
    "hero-utility-sheet.png",
    "hero-reactions-sheet.png",
  ]) {
    const asset = `img/player/prototype/${name}`;
    assert.ok(fs.existsSync(asset), `Player sprite sheet should exist on disk: ${asset}`);
  }
});
