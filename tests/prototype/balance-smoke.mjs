// Deterministic, shallow turn search. A smoke test for winnable encounters,
// not an estimate of human win rate or proof of balance.
import * as E from "../../prototype/engine.mjs";
import { ITEMS } from "../../prototype/data.mjs";
function value(s) {
  if (s.phase === "dead") return -10000;
  const enemies = s.combat.enemies;
  return (
    (s.phase === "reward" ? 150 : 0) +
    s.hp * 2 +
    s.charges * 50 +
    s.mana * 0.6 -
    enemies.reduce((n, e) => n + e.hp, 0) * 1.5 +
    enemies.filter((e) => e.hp <= 0).length * 25
  );
}
function turn(s) {
  let best = null,
    bestValue = -Infinity;
  function search(state, depth) {
    const ended = E.clone(state);
    if (ended.phase === "combat") E.endTurn(ended);
    const score = value(ended);
    if (score > bestValue) {
      bestValue = score;
      best = ended;
    }
    if (depth >= 3 || state.phase !== "combat") return;
    const options = [
      "attack",
      "defend",
      "potion",
      "meditate",
      ...ITEMS[state.equipment.grimoire.id].spells,
    ];
    for (const action of options) {
      if (E.actionInfo(state, action).reason) continue;
      for (const target of state.combat.enemies.filter((e) => e.hp > 0)) {
        const next = E.clone(state),
          round = next.combat.turn;
        E.act(next, action, target.id);
        if (next.phase !== "combat" || next.combat.turn !== round) {
          const v = value(next);
          if (v > bestValue) {
            bestValue = v;
            best = next;
          }
        } else search(next, depth + 1);
        if (["defend", "meditate", "potion"].includes(action)) break;
      }
    }
  }
  search(s, 0);
  return best;
}
const setups = [
  ["furnace", "wand", "shield", "ember", "ignite", "riposte"],
  ["bastion", "sword", "cloak", "ember", "echo", "riposte"],
  ["weave", "sword", "shield", "frost", "ignite", "cast"],
];
for (const [
  keystone,
  weapon,
  defense,
  grimoire,
  weaponGem,
  defenseGem,
] of setups) {
  let s = E.newRun(42);
  E.chooseKeystone(s, keystone);
  s.equipment.weapon = { id: weapon, gem: weaponGem, affix: null };
  s.equipment.defense = { id: defense, gem: defenseGem, affix: null };
  s.equipment.grimoire.id = grimoire;
  let rounds = 0;
  while (!["won", "dead"].includes(s.phase) && rounds < 250) {
    if (s.phase === "map") {
      const row = s.map[s.room];
      const available = row
        .map((node, index) => ({ node, index }))
        .filter(({ index }) => s.reachable.includes(index));
      const preference = ["camp", "event", "shop", "fight", "elite", "boss"];
      available.sort((a, b) => preference.indexOf(a.node.type) - preference.indexOf(b.node.type));
      E.enter(s, available[0].index);
    }
    else if (s.phase === "combat") {
      s = turn(s);
      rounds++;
    } else if (s.phase === "reward") E.claim(s, -1);
    else if (s.phase === "camp")
      E.roomAction(s, s.charges < 2 ? "charge" : "heal");
    else if (s.phase === "event") E.roomAction(s, "gold");
    else if (s.phase === "shop") E.roomAction(s, "leave");
  }
  console.log(
    JSON.stringify({
      keystone,
      result: s.phase,
      hp: s.hp,
      charges: s.charges,
      rounds,
    }),
  );
  if (s.phase !== "won") process.exitCode = 1;
}
