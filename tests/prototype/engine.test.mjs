import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../../prototype/engine.mjs";
function fight() {
  const s = E.newRun(17);
  E.enter(s, 0);
  s.combat.enemies[0].hp = s.combat.enemies[0].maxHp = 150;
  return s;
}
test("seeded maps and offers survive exact save restore", () => {
  const a = E.newRun(123),
    b = E.newRun(123);
  assert.deepEqual(a, b);
  E.enter(a, 0);
  E.act(a, "spark", 0);
  const loaded = E.restore(E.serialize(a));
  assert.deepEqual(a, loaded);
  E.endTurn(a);
  E.endTurn(loaded);
  assert.deepEqual(a, loaded);
});
test("three AP; no counter between actions; automatic end exactly once", () => {
  const s = fight();
  E.act(s, "attack", 0);
  assert.equal(s.hp, 100);
  assert.equal(s.combat.ap, 2);
  E.act(s, "attack", 0);
  assert.equal(s.hp, 100);
  E.act(s, "attack", 0);
  assert.ok(s.hp < 100);
  assert.equal(s.combat.turn, 2);
  assert.equal(s.combat.ap, 3);
});
test("spell use is limited, meditation costs AP not Mana, Blood cannot kill payer", () => {
  const s = fight();
  E.act(s, "spark", 0);
  assert.equal(E.act(s, "spark", 0), false);
  s.mana = 0;
  E.act(s, "meditate", 0);
  assert.equal(s.mana, 2);
  assert.equal(s.combat.ap, 1);
  assert.equal(E.act(s, "meditate", 0), false);
  s.equipment.grimoire.id = "blood";
  s.hp = 12;
  s.combat.ap = 3;
  assert.equal(E.act(s, "blood", 0), false);
});
test("potion heals half, spends one persistent charge, cannot repeat or revive", () => {
  const s = fight();
  s.hp = 20;
  E.act(s, "potion");
  assert.equal(s.hp, 70);
  assert.equal(s.charges, 1);
  assert.equal(E.act(s, "potion"), false);
  s.phase = "dead";
  assert.equal(E.act(s, "potion"), false);
  assert.equal(s.charges, 1);
});
test("preview is pure and equals actual manual damage log", () => {
  const s = fight();
  s.equipment.weapon.gem = "echo";
  const before = E.serialize(s),
    p = E.preview(s, "attack", 0);
  assert.equal(E.serialize(s), before);
  E.act(s, "attack", 0);
  assert.ok(p.text.includes(s.log[0].text));
  assert.ok(p.text.includes(s.log[1].text));
});
test("fresh enemy has no fabricated status; Chill really reduces next attack", () => {
  const s = fight();
  const e = s.combat.enemies[0];
  e.kind = "raider";
  assert.equal(e.burn, null);
  assert.equal(e.chill, false);
  s.equipment.weapon.gem = "chill";
  E.act(s, "attack", 0);
  assert.equal(e.chill, true);
  const raw = E.intent(e).damage;
  E.endTurn(s);
  assert.equal(s.hp, 100 - Math.round(raw * 0.7));
  assert.equal(e.chill, false);
});
test("multi-hit applies status once; triggered casts cannot recursively trigger", () => {
  const s = fight();
  s.equipment.weapon.id = "wand";
  s.equipment.weapon.gem = "echo";
  E.act(s, "attack", 0);
  assert.equal(s.combat.enemies[0].burn.damage, 3);
  assert.equal(s.combat.enemies[0].burn.turns, 2);
  s.equipment.defense.gem = "cast";
  s.combat.block = 100;
  E.endTurn(s);
  assert.equal(
    s.log.filter((x) => x.text.includes("Zaklęcie Osłony:")).length,
    1,
  );
  assert.ok(s.log.some((x) => x.text.includes("− Blok")));
});
test("equipment and sockets are locked in combat; swapping does not duplicate gems", () => {
  const s = E.newRun();
  s.gems = ["ignite"];
  assert.equal(E.socket(s, "weapon", 0), true);
  assert.equal(s.gems.length, 0);
  assert.equal(E.unsocket(s, "weapon"), true);
  assert.deepEqual(s.gems, ["ignite"]);
  E.enter(s, 0);
  assert.equal(E.socket(s, "weapon", 0), false);
});
test("victory is a reward boundary, next encounter only after explicit map choice", () => {
  const s = fight();
  s.combat.enemies[0].hp = 1;
  E.act(s, "attack", 0);
  assert.equal(s.phase, "reward");
  assert.equal(s.floor, 0);
  assert.equal(s.room, 0);
  assert.equal(E.enter(s, 0), false);
  E.claim(s, 0);
  assert.equal(s.phase, "map");
  assert.equal(s.floor, 0);
  assert.equal(s.room, 1);
  E.enter(s, 0);
  assert.equal(s.floor, 0);
  assert.equal(s.room, 1);
});
test("each floor ends with the requested boss and Ignis ends the prototype", () => {
  const s = E.newRun(10);
  const order = [
    "boss_skeleton",
    "boss_magma",
    "boss_shadow",
    "boss_ignis",
  ];
  for (let i = 0; i < order.length; i++) {
    s.room = 4;
    s.reachable = [0];
    assert.equal(E.enter(s, 0), true);
    assert.equal(s.combat.enemies[0].kind, order[i]);
    for (const e of s.combat.enemies) e.hp = 1;
    E.act(s, "attack", 0);
    assert.equal(s.phase, "reward");
    E.claim(s, -1);
  }
  assert.equal(s.phase, "won");
  assert.equal(E.enter(s, 0), false);
});
test("every boss has a distinct visible second phase", () => {
  const s = E.newRun(19);
  const phaseIntents = [];
  for (let stage = 0; stage < 4; stage++) {
    s.room = 4;
    s.reachable = [0];
    E.enter(s, 0);
    const boss = s.combat.enemies[0];
    boss.hp = Math.floor(boss.maxHp / 2);
    s.combat.block = 999;
    E.endTurn(s);
    assert.equal(boss.enraged, true);
    phaseIntents.push(E.intent(boss).name);
    boss.hp = 1;
    E.act(s, "attack", 0);
    E.claim(s, -1);
  }
  assert.equal(new Set(phaseIntents).size, 4);
});
test("keystone enforces opportunity costs and cannot be stacked", () => {
  const s = E.newRun(7);
  assert.equal(E.chooseKeystone(s, "furnace"), true);
  assert.equal(E.chooseKeystone(s, "bastion"), false);
  E.enter(s, 0);
  const e = s.combat.enemies[0];
  e.armor = 0;
  e.hp = 100;
  E.act(s, "fireball");
  assert.equal(e.hp, 83);
  assert.equal(e.burn.damage, 7);
});
test("armor applies to each hit while Burn bypasses block and armor", () => {
  const s = fight(),
    e = s.combat.enemies[0];
  e.armor = 4;
  s.equipment.weapon.gem = "echo";
  E.act(s, "attack");
  assert.equal(e.hp, 144);
  e.block = 100;
  e.burn = { damage: 5, turns: 2 };
  e.step = 1;
  e.kind = "guard";
  E.endTurn(s);
  assert.equal(e.hp, 139);
  assert.equal(e.block, 10);
});
test("detonation consumes remaining burn and cannot repeat payout", () => {
  const s = fight(),
    e = s.combat.enemies[0];
  s.equipment.grimoire.id = "frost";
  e.armor = 0;
  e.burn = { damage: 5, turns: 2 };
  E.act(s, "detonate");
  assert.equal(e.hp, 130);
  assert.equal(e.burn, null);
  assert.equal(E.act(s, "detonate"), false);
});
test("blocked enemy hits spend shield, player armor and log actual HP loss", () => {
  const s = fight(),
    e = s.combat.enemies[0];
  e.kind = "raider";
  s.equipment.defense.id = "plate";
  s.combat.block = 3;
  E.endTurn(s);
  assert.equal(s.hp, 95);
  assert.ok(s.log.some((r) => r.text.includes("10 − pancerz 2 − Blok 3 = 5")));
});
test("boss phase changes only once and changes visible intent", () => {
  const s = E.newRun(7);
  s.room = 4;
  s.reachable = [0];
  E.enter(s, 0);
  const e = s.combat.enemies[0];
  e.hp = Math.floor(e.maxHp / 2);
  s.combat.block = 100;
  E.endTurn(s);
  assert.equal(e.enraged, true);
  assert.equal(E.intent(e).name, "Kościana furia");
});
test("camp and merchant cannot generate infinite charges", () => {
  const camp = E.newRun(3);
  camp.phase = "camp";
  camp.currentNode = { type: "camp", next: [0] };
  camp.charges = 0;
  assert.equal(E.roomAction(camp, "charge"), true);
  assert.equal(camp.charges, 1);
  assert.equal(E.roomAction(camp, "charge"), false);

  const shop = E.newRun(4);
  shop.phase = "shop";
  shop.currentNode = { type: "shop", next: [0] };
  shop.charges = 1;
  shop.gold = 100;
  E.roomAction(shop, "charge");
  assert.equal(shop.charges, 2);
  assert.equal(E.roomAction(shop, "charge"), false);
  assert.equal(shop.gold, 70);
});

test("map advances by rooms, enforces connections and keeps the floor until its boss", () => {
  const s = E.newRun(91);
  assert.equal(s.floor, 0);
  assert.equal(s.room, 0);
  assert.equal(E.enter(s, 1), false);
  E.enter(s, 0);
  for (const enemy of s.combat.enemies) enemy.hp = 1;
  E.act(s, "attack", 0);
  E.claim(s, -1);
  assert.equal(s.floor, 0);
  assert.equal(s.room, 1);
  assert.deepEqual(s.reachable, [0, 1]);
});

test("UI may defer the enemy response after the last AP", () => {
  const s = fight();
  E.act(s, "attack", 0, { deferEnemyTurn: true });
  E.act(s, "attack", 0, { deferEnemyTurn: true });
  E.act(s, "attack", 0, { deferEnemyTurn: true });
  assert.equal(s.hp, 100);
  assert.equal(s.combat.awaitingEnemies, true);
  assert.equal(E.actionInfo(s, "defend").reason, "Trwa odpowiedź przeciwników");
  E.endTurn(s);
  assert.ok(s.hp < 100);
  assert.equal(s.combat.awaitingEnemies, false);
});
