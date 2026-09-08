import {
  ITEMS,
  SPELLS,
  GEMS,
  AFFIXES,
  KEYSTONES,
  ENEMIES,
  SLOT_NAMES,
  CAMPAIGN,
} from "./data.mjs";
import * as E from "./engine.mjs";
const SAVE = "rpg-prototype-v1";
let s,
  target = 0,
  selected = "attack",
  busy = false;
try {
  s = E.restore(localStorage.getItem(SAVE));
} catch {
  s = E.newRun();
}
const $ = (q) => document.querySelector(q),
  esc = (x) =>
    String(x ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const names = {
    fight: "Walka",
    elite: "Elita",
    camp: "Obóz",
    shop: "Kupiec",
    event: "Wydarzenie",
    boss: "Boss",
  },
  icons = {
    fight: "⚔️",
    elite: "👑",
    camp: "⛺",
    shop: "⚖️",
    event: "◇",
    boss: "☠",
  };
function notify(text) {
  $("#notice").textContent = text;
  setTimeout(() => ($("#notice").textContent = ""), 3500);
}
function persist() {
  try {
    localStorage.setItem(SAVE, E.serialize(s));
  } catch {
    notify("Nie udało się zapisać. Pamięć przeglądarki jest niedostępna.");
  }
}
function stats() {
  return `<div class="resources"><div><small>ŻYCIE · ZOSTAJE MIĘDZY WALKAMI</small><b class="health">♥ ${s.hp} <em>/ ${s.maxHp}</em></b></div><div><small>MANA · ODNAWIA SIĘ NA WALKĘ</small><b class="mana">◆ ${s.mana} <em>/ ${E.maxMana(s)}</em></b></div><div><small>ŁADUNKI PASA</small><b>🧪 ${s.charges} <em>/ 2</em></b></div><div><small>ZŁOTO</small><b class="gold">${s.gold}</b></div><div><small>POSTĘP AKTU</small><b>${s.floor} <em>/ ${CAMPAIGN.floors}</em></b></div></div>`;
}
function itemCard(item, extra = "") {
  const d = ITEMS[item.id];
  return `<article class="item"><div class="item-icon">${d.icon}</div><div><small>${SLOT_NAMES[d.slot]}</small><h3>${esc(d.name)}</h3><p>${esc(d.description)}</p>${item.affix ? `<p class="affix"><b>${AFFIXES[item.affix].name}</b> · ${AFFIXES[item.affix].text}</p>` : ""}${item.gem ? `<p class="gem">${GEMS[item.gem].icon} ${GEMS[item.gem].name} · ${GEMS[item.gem].text}</p>` : '<p class="muted">○ Puste gniazdo wsparcia</p>'}${extra}</div></article>`;
}
function rewardCard(r, index, shop = false) {
  if (!r) return '<article class="item muted">Wykupione</article>';
  const data = r.type === "gem" ? GEMS[r.id] : ITEMS[r.id];
  return `<article class="offer"><span class="item-icon">${data.icon}</span><small>${r.type === "gem" ? "GEM WSPARCIA" : SLOT_NAMES[data.slot]}</small><h3>${data.name}</h3><p>${data.text || data.description}</p>${r.affix ? `<p class="affix">${AFFIXES[r.affix].name}: ${AFFIXES[r.affix].text}</p>` : ""}<button data-${shop ? "buy" : "reward"}="${index}" ${shop && s.gold < 35 ? "disabled" : ""}>${shop ? "Kup · 35 złota" : "Wybierz"}</button></article>`;
}
function map() {
  return `<section class="panel"><div class="eyebrow">AKT I · DROGA DO KRÓLA</div><h1>Każde piętro kosztuje.</h1><p class="lead">Wybierz kolejną komnatę. Zachowujesz HP i ładunki pasa. Elity dają więcej złota; obóz pozwala odzyskać zasób albo zdobyć gem.</p><div class="route">${s.map.map((nodes, row) => `<div class="floor ${row === s.floor ? "current" : ""} ${row < s.floor ? "completed" : ""}"><small>PIĘTRO ${row + 1}</small><div>${nodes.map((n, i) => `<button data-room="${i}" ${row !== s.floor ? "disabled" : ""} class="node ${n}"><span>${icons[n]}</span>${names[n]}${row < s.floor && s.visited[row]?.type === n ? " ✓" : ""}</button>`).join("")}</div></div>`).join("")}</div></section>${
    !s.keystone
      ? `<section class="panel"><h2>Wybierz jedną zasadę swojego buildu</h2><p>Jeden aktywny keystone na wyprawę. Tożsamość wybierasz teraz, przedmioty i gemy pozwolą ją rozwinąć. Pozostałe sześć konstelacji jest poza zakresem prototypu.</p><div class="offers">${Object.entries(
          KEYSTONES,
        )
          .map(
            ([id, k]) =>
              `<article class="offer"><small>${k.path}</small><h3>${k.icon} ${k.name}</h3><p>${k.text}</p><button data-key="${id}">Wybierz konstelację</button></article>`,
          )
          .join("")}</div></section>`
      : ""
  }`;
}
function combat() {
  const c = s.combat;
  if (!c.enemies.some((e) => e.id === target && e.hp > 0))
    target = c.enemies.find((e) => e.hp > 0)?.id;
  const actions = [
    ["attack", "⚔️", "Atak", ITEMS[s.equipment.weapon.id].description],
    ["defend", "🛡️", "Obrona", ITEMS[s.equipment.defense.id].description],
    ...ITEMS[s.equipment.grimoire.id].spells.map((id) => [
      id,
      SPELLS[id].icon,
      SPELLS[id].name,
      SPELLS[id].text,
    ]),
    [
      "meditate",
      "☯",
      "Medytacja",
      "Odzyskaj 2 Many. 0 Many, 1 PA. Raz na turę.",
    ],
    [
      "potion",
      "🧪",
      "Mikstura",
      "Leczy 50% maks. HP; 1 PA, 1 ładunek. Raz na walkę.",
    ],
  ];
  const p = E.preview(s, selected, target);
  return `<section class="panel arena"><div class="battle-top"><div><small>TWOJA TURA ${c.turn}</small><h1>Wybierz, co poświęcisz.</h1></div><div class="ap" aria-label="Pozostałe punkty akcji">${"●".repeat(c.ap)}${"○".repeat(3 - c.ap)} <small>${c.ap}/3 PA</small></div></div><div class="enemies">${c.enemies
    .map((e) => {
      const i = E.intent(e),
        d = ENEMIES[e.kind];
      return `<button class="enemy ${e.id === target ? "target" : ""} ${e.hp <= 0 ? "dead" : ""}" data-target="${e.id}" ${e.hp <= 0 ? "disabled" : ""}><div class="intent">${i.damage ? "⚔ " + i.damage + " obrażeń" : "🛡 " + i.block + " Bloku"}${i.burn ? " · 🔥 " + i.burn : ""}<small>${i.name}${e.chill && i.damage ? " · po Chill: " + Math.round(i.damage * 0.7) : ""}</small></div><img src="../img/enemies/animated/${d.sprite}_idle.png" alt="${e.name}"><h3>${e.name}${e.enraged ? " · FURIA" : ""}</h3><div class="hp-track"><i style="width:${(100 * e.hp) / e.maxHp}%"></i></div><b>${e.hp}/${e.maxHp} HP</b><div class="status"><span>🛡 ${e.armor} pancerza · ${e.block} Bloku</span>${e.burn ? `<span class="fire">🔥 ${e.burn.damage}/turę · ${e.burn.turns} tury</span>` : ""}${e.chill ? '<span class="mana">❄ Następny atak −30%</span>' : ""}</div></button>`;
    })
    .join(
      "",
    )}</div><div class="player-state"><span>🛡 Twój Blok: <b>${c.block}</b> · znika na początku twojej tury</span>${c.burn ? `<span class="fire">🔥 Podpalenie: ${c.burn.damage}/turę · ${c.burn.turns} tury</span>` : ""}${c.riposte ? `<span>↩ Następny atak +${c.riposte}</span>` : ""}</div><div class="actions">${actions
    .map(([id, icon, name, desc]) => {
      const a = E.actionInfo(s, id);
      return `<button class="action ${selected === id ? "selected" : ""}" data-action="${id}" ${a.reason ? "disabled" : ""} title="${esc(desc)}${a.reason ? " · " + a.reason : ""}"><span>${icon}</span><b>${name}</b><small>${a.ap} PA${a.mana ? " · " + a.mana + " Many" : ""}${a.hp ? " · " + a.hp + " HP" : ""}</small><small>${a.reason || desc}</small></button>`;
    })
    .join(
      "",
    )}</div><div class="forecast"><small id="forecast-label">PODGLĄD · ${E.actionInfo(s, selected).name || selected}</small><p id="forecast-text">${esc(p.text)}</p><small>Podgląd obejmuje akcję gracza. Ostatnie PA automatycznie kończy turę; intencje wrogów widzisz powyżej.</small></div><button class="end-turn" data-end>Zakończ turę →</button></section>`;
}
function rooms() {
  if (s.phase === "reward")
    return `<section class="panel"><div class="eyebrow">ZWYCIĘSTWO · NAGRODA</div><h1>${s.floor === 5 ? "Król pokonany." : "Zbuduj przewagę."}</h1><p>Wybierz jeden przedmiot lub gem. Nowy przedmiot trafia do plecaka — możesz go założyć przed następną walką.</p><div class="offers">${s.reward.map((r, i) => rewardCard(r, i)).join("")}</div><button data-reward="-1">Pomiń nagrodę</button></section>`;
  if (s.phase === "camp")
    return `<section class="panel"><div class="eyebrow">OBÓZ</div><h1>Odpoczynek ma cenę.</h1><p>Wybierz tylko jedną korzyść.</p><div class="choices"><button data-choice="heal">♥ Odzyskaj 25 HP</button><button data-choice="charge" ${s.charges >= 2 ? "disabled" : ""}>🧪 Odnów 1 ładunek</button><button data-choice="gem">💠 Znajdź losowy gem</button></div></section>`;
  if (s.phase === "event")
    return `<section class="panel"><div class="eyebrow">WYDARZENIE · KRWAWY OŁTARZ</div><h1>Co jesteś gotów oddać?</h1><p>Ołtarz obiecuje przedmiot lub kamień wsparcia za część twojego życia.</p><div class="choices"><button data-choice="risk" ${s.hp <= 12 ? "disabled" : ""}>Oddaj 12 HP · losowy łup</button><button data-choice="gold">Przeszukaj ruiny · +15 złota</button></div></section>`;
  if (s.phase === "shop")
    return `<section class="panel"><div class="eyebrow">KUPIEC</div><h1>Siła albo zapas na później.</h1><div class="offers">${s.shop.map((r, i) => rewardCard(r, i, true)).join("")}</div><div class="choices"><button data-choice="charge" ${s.gold < 30 || s.charges >= 2 || s.shopChargeBought ? "disabled" : ""}>Ładunek · 30 złota · jedna sztuka</button><button data-choice="leave">Ruszaj dalej →</button></div></section>`;
  return `<section class="panel ending"><div class="eyebrow">${s.phase === "won" ? "AKT UKOŃCZONY" : "KONIEC WYPRAWY"}</div><h1>${s.phase === "won" ? "Korona należy do ciebie." : "Loch wygrał tę rundę."}</h1><p>${s.phase === "won" ? "Ukończyłeś pięciopiętrowy prototyp. Docelowo wyprawa obejmie około 25 pięter." : "Nowa wyprawa zmieni ofertę łupów i spotkań. Sprawdź inną konstelację lub drogę."}</p><button data-new>Nowa wyprawa</button></section>`;
}
function equipment() {
  const locked = s.phase === "combat" || s.phase === "dead";
  return `<section class="panel equipment"><h2>Rynsztunek i wsparcia</h2><p>${locked ? "Ekwipunek jest zablokowany podczas walki." : "Poza walką możesz bezpłatnie wymieniać przedmioty i przekładać gemy."}</p><div class="equipped">${Object.entries(
    s.equipment,
  )
    .map(([slot, item]) =>
      itemCard(
        item,
        `${!locked && item.gem ? `<button data-unsocket="${slot}">Wyjmij gem</button>` : ""}${!locked ? `<div class="socket-options">${s.gems.map((id, i) => (GEMS[id].slots.includes(slot) ? `<button data-socket="${slot}:${i}" title="${esc(GEMS[id].text)}">${GEMS[id].icon} Włóż: ${GEMS[id].name}</button>` : "")).join("")}</div>` : ""}`,
      ),
    )
    .join(
      "",
    )}</div><details><summary>Plecak · ${s.inventory.length} przedmiotów · ${s.gems.length} gemów</summary><div class="equipped">${s.inventory.map((it, i) => itemCard(it, `<button data-equip="${i}" ${locked ? "disabled" : ""}>Załóż</button>`)).join("")}${s.gems.map((id) => `<article class="offer"><h3>${GEMS[id].icon} ${GEMS[id].name}</h3><p>${GEMS[id].text}</p></article>`).join("")}</div></details></section>`;
}
function render() {
  const k = KEYSTONES[s.keystone];
  $("#app").innerHTML =
    `${stats()}${k ? `<div class="keystone"><b>${k.icon} ${k.name}</b><span>${k.text}</span></div>` : ""}${s.phase === "map" ? map() : s.phase === "combat" ? combat() : rooms()}${s.combat ? `<details class="panel ledger" open><summary>Dziennik obu stron · ${s.log.length} wpisów</summary><div>${s.log.map((r) => `<p class="${r.type}">${esc(r.text)}</p>`).join("")}</div></details>` : ""}${equipment()}<footer>PROTOTYP · autosave po każdej akcji · ziarno ${s.seed} · <a href="README.md">Zasady i zakres</a></footer>`;
  persist();
}
$("#app").addEventListener("mouseover", (e) => {
  const b = e.target.closest("[data-action]");
  if (b) {
    selected = b.dataset.action;
    $("#forecast-text").textContent = E.preview(s, selected, target).text;
    $("#forecast-label").textContent =
      "PODGLĄD · " + (E.actionInfo(s, selected).name || selected);
  }
});
$("#app").addEventListener("focusin", (e) => {
  const b = e.target.closest("[data-action]");
  if (b) {
    selected = b.dataset.action;
    $("#forecast-text").textContent = E.preview(s, selected, target).text;
    $("#forecast-label").textContent =
      "PODGLĄD · " + (E.actionInfo(s, selected).name || selected);
  }
});
function restart() {
  if (confirm("Rozpocząć nową wyprawę? Zastąpi to tylko zapis prototypu.")) {
    s = E.newRun();
    target = 0;
    selected = "attack";
    render();
  }
}
$("#new-run").onclick = restart;
$("#app").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || b.disabled || busy) return;
  busy = true;
  try {
    if (b.hasAttribute("data-new")) {
      restart();
      return;
    }
    if (b.dataset.target !== undefined) {
      target = Number(b.dataset.target);
      render();
      return;
    }
    let changed = false;
    if (b.dataset.room !== undefined)
      changed = E.enter(s, Number(b.dataset.room));
    else if (b.dataset.key) changed = E.chooseKeystone(s, b.dataset.key);
    else if (b.dataset.action) {
      selected = b.dataset.action;
      changed = E.act(s, selected, target);
    } else if (b.hasAttribute("data-end")) changed = E.endTurn(s);
    else if (b.dataset.reward !== undefined)
      changed = E.claim(s, Number(b.dataset.reward));
    else if (b.dataset.choice) changed = E.roomAction(s, b.dataset.choice);
    else if (b.dataset.buy !== undefined)
      changed = E.roomAction(s, Number(b.dataset.buy));
    else if (b.dataset.equip !== undefined)
      changed = E.equip(s, Number(b.dataset.equip));
    else if (b.dataset.unsocket) changed = E.unsocket(s, b.dataset.unsocket);
    else if (b.dataset.socket) {
      const [slot, index] = b.dataset.socket.split(":");
      changed = E.socket(s, slot, Number(index));
    }
    if (changed) render();
  } catch (error) {
    console.error(error);
    notify("Nie udało się wykonać akcji.");
  } finally {
    busy = false;
  }
});
render();
