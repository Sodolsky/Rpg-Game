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
  audioMuted = localStorage.getItem("rpg-sound-muted") === "true";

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

const ITEM_ICONS = {
  sword: "../img/icons/swords/rare/sword_1.png",
  axe: "../img/icons/swords/legendary/ignis_hammer.png",
  wand: "../img/icons/staves/rare/staff_1.png",
  shield: "../img/icons/shields/rare/shield_1.png",
  cloak: "../img/icons/armor/rare/armor_1.png",
  plate: "../img/icons/shields/epic/shield_1.png",
  ember: "../img/icons/ui/spellbook.png",
  frost: "../img/icons/ui/spellbook.png",
  blood: "../img/icons/ui/spellbook.png",
  belt: "../img/icons/potions/healpot.png",
};

const SPELL_ICONS = {
  spark: "../img/icons/ui/spark_chaos.png",
  fireball: "../img/icons/ui/attack_magic.png",
  frostbolt: "../img/icons/ui/mana.png",
  detonate: "../img/icons/ui/spark_chaos.png",
  blood: "../img/icons/ui/heart.png",
  ward: "../img/icons/shields/rare/shield_1.png",
};

const GEM_ICONS = {
  ignite: "../img/icons/ui/attack_magic.png",
  echo: "../img/icons/ui/attack_sword.png",
  chain: "../img/icons/ui/spark_chaos.png",
  chill: "../img/icons/ui/mana.png",
  riposte: "../img/icons/ui/attack_block.png",
  cast: "../img/icons/ui/spellbook.png",
  focus: "../img/icons/ui/mana.png",
  cleanse: "../img/icons/potions/healpot.png",
};

const ROOM_NAMES = {
  fight: "Walka",
  elite: "Elita",
  camp: "Obozowisko",
  shop: "Kupiec",
  event: "Wydarzenie",
  boss: "Boss (Król Szkieletów)",
};

const ROOM_ICONS = {
  fight: "⚔️",
  elite: "👑",
  camp: "⛺",
  shop: "⚖️",
  event: "◇",
  boss: "☠️",
};

function playSound(type) {
  if (audioMuted) return;
  const map = {
    attack: "#snd-attack",
    defend: "#snd-shield",
    potion: "#snd-potion",
    coins: "#snd-coins",
    equip: "#snd-equip",
  };
  const selector = map[type] || "#snd-attack";
  const el = $(selector);
  if (el) {
    el.currentTime = 0;
    el.play().catch(() => {});
  }
}

function notify(text) {
  const el = $("#notice");
  if (!el) return;
  el.textContent = text;
  el.classList.add("visible");
  setTimeout(() => el.classList.remove("visible"), 3200);
}

function persist() {
  try {
    localStorage.setItem(SAVE, E.serialize(s));
  } catch {
    notify("Nie udało się zapisać stanu w pamięci podręcznej.");
  }
}

function getStoryLore() {
  if (s.phase === "won") {
    return "„Król Szkieletów obraca się w proch. Pradawne wrota pieczętujące niższe poziomy otwierają się z głuchym łomotem. Odniosłeś wielkie zwycięstwo!”";
  }
  if (s.phase === "dead") {
    return "„Mrok katakumb pochłonął twoje ciało. Zgasła ostatnia iskra nadziei... lecz loch nigdy nie zapomina poległych.”";
  }
  if (s.phase === "reward") {
    return "„Po zaciekłej walce kurz opada na kamienną posadzkę. Wśród zgliszcz odnajdujesz cenne trofeum — wybierz to, co dopełni twoją strategię!”";
  }
  if (s.phase === "camp") {
    return "„Ukryte Obozowisko. Blask ogniska rozświetla wilgotne mury. Usiądź, opatrz rany lub zgłębiaj tajemnice kamieni wsparcia.”";
  }
  if (s.phase === "shop") {
    return "„Kramik Wędrownego Kupca. 'Witaj śmiertelniku... Złoto jest bezużyteczne w grobie, ale u mnie kupisz za nie przetrwanie i potęgę.' ”";
  }
  if (s.phase === "event") {
    return "„Krwawy Ołtarz Pradawnych. Pradawne runy płoną szkarłatnym ogniem, domagając się ofiary w zamian za zapomniany relikt.”";
  }
  if (s.phase === "combat" && s.combat) {
    const isBoss = s.combat.enemies.some((e) => e.kind === "boss");
    const boss = s.combat.enemies.find((e) => e.kind === "boss");
    if (isBoss && boss) {
      if (boss.enraged) {
        return "„'MOJA FURIA ROZSZARPIE TWE KOŚCI!' — Król Szkieletów wpada w morderczy szał, a jego ostrze płonie piekielnym żarem!”";
      }
      return "„Tron Kości. 'Kolejny robak przekroczył próg mojego królestwa!' — grzmi Król Szkieletów, unosząc przeklęty oręż!”";
    }
    const isElite = s.combat.enemies.some((e) => e.kind === "elite");
    if (isElite) {
      return "„Komnata Przeklętych. Ziemia drży pod kopytami potężnego Egzekutora. W powietrzu unosi się zapach spalenizny i krwi!”";
    }
    return `„Piętro ${s.floor} Katakumb. Z ciemności korytarza wyłaniają się wrodzy wojownicy. Gotuj broń i przygotuj obronę!”`;
  }
  return `„Wkraczasz na Piętro ${s.floor + 1} Katakumb. Spójrz na mapę i wybierz drogę. Pamiętaj: każdy punkt zdrowia i ładunek mikstury decyduje o przetrwaniu.”`;
}

function renderStoryBanner() {
  return `
    <div class="rpg-story-banner" aria-label="Kronika fabuły">
      <div class="story-ribbon">⚔ KRONIKA WYPRAWY ⚔</div>
      <h2 class="story-narrative" id="fabulanapis">${esc(getStoryLore())}</h2>
    </div>
  `;
}

function stats() {
  return `
    <div class="rpg-stats-bar">
      <div class="stat-box hp-box" title="Punkty Życia (nie odnawiają się po walce)">
        <img src="../img/icons/ui/heart.png" class="stat-icon" alt="HP" />
        <div>
          <span class="stat-label">ZDROWIE</span>
          <b class="stat-val stat-hp">${s.hp} <em>/ ${s.maxHp}</em></b>
        </div>
      </div>

      <div class="stat-box mana-box" title="Mana (odnawia się na początku każdej walki)">
        <img src="../img/icons/ui/mana.png" class="stat-icon" alt="Mana" />
        <div>
          <span class="stat-label">MANA</span>
          <b class="stat-val stat-mana">${s.mana} <em>/ ${E.maxMana(s)}</em></b>
        </div>
      </div>

      <div class="stat-box potion-box" title="Ładunki Pasa (Odnawiane tylko w Obozie i u Kupca)">
        <img src="../img/icons/potions/healpot.png" class="stat-icon" alt="Pas" />
        <div>
          <span class="stat-label">ŁADUNKI PASA</span>
          <b class="stat-val stat-pot">${s.charges} <em>/ 2</em></b>
        </div>
      </div>

      <div class="stat-box gold-box" title="Zgromadzone Yangi / Złoto">
        <img src="../img/icons/ui/coins.png" class="stat-icon" alt="Złoto" />
        <div>
          <span class="stat-label">ZŁOTO</span>
          <b class="stat-val stat-gold">${s.gold}</b>
        </div>
      </div>

      <div class="stat-box floor-box" title="Bieżące piętro wyprawy">
        <span class="dungeon-roman">🏰</span>
        <div>
          <span class="stat-label">PIĘTRO</span>
          <b class="stat-val stat-floor">${s.floor} <em>/ ${CAMPAIGN.floors}</em></b>
        </div>
      </div>
    </div>
  `;
}

function itemCard(item, extra = "") {
  const d = ITEMS[item.id];
  const iconSrc = ITEM_ICONS[item.id] || "../img/icons/ui/attack_sword.png";
  const hasGem = Boolean(item.gem);
  const gemData = hasGem ? GEMS[item.gem] : null;

  return `
    <article class="rpg-card item-card slot-${d.slot}">
      <div class="item-header">
        <div class="item-icon-frame">
          <img src="${iconSrc}" class="item-pixel-icon" alt="${esc(d.name)}" />
        </div>
        <div class="item-titles">
          <span class="slot-badge">${SLOT_NAMES[d.slot]}</span>
          <h3 class="item-name">${esc(d.name)}</h3>
        </div>
      </div>
      <p class="item-desc">${esc(d.description)}</p>
      ${
        item.affix
          ? `<div class="affix-badge">
               <span class="affix-title">✦ ${esc(AFFIXES[item.affix].name)}</span>
               <span class="affix-text">${esc(AFFIXES[item.affix].text)}</span>
             </div>`
          : ""
      }
      <div class="gem-socket ${hasGem ? "socket-filled" : "socket-empty"}">
        ${
          hasGem
            ? `<div class="gem-content">
                 <img src="${GEM_ICONS[item.gem] || "../img/icons/ui/spark_chaos.png"}" class="gem-pixel-icon" alt="Gem" />
                 <div>
                   <b>${esc(gemData.name)}</b>
                   <small>${esc(gemData.text)}</small>
                 </div>
               </div>`
            : `<div class="empty-socket-label">○ Puste gniazdo wsparcia</div>`
        }
      </div>
      ${extra}
    </article>
  `;
}

function rewardCard(r, index, shop = false) {
  if (!r) return '<article class="rpg-card reward-card empty">Wykupione</article>';
  const isGem = r.type === "gem";
  const data = isGem ? GEMS[r.id] : ITEMS[r.id];
  const iconSrc = isGem
    ? GEM_ICONS[r.id] || "../img/icons/ui/spark_chaos.png"
    : ITEM_ICONS[r.id] || "../img/icons/ui/attack_sword.png";

  return `
    <article class="rpg-card reward-card ${isGem ? "gem-reward" : "gear-reward"}">
      <div class="reward-header">
        <div class="reward-icon-frame">
          <img src="${iconSrc}" class="reward-pixel-icon" alt="${esc(data.name)}" />
        </div>
        <div>
          <span class="slot-badge">${isGem ? "KAMIEŃ WSPARCIA" : SLOT_NAMES[data.slot]}</span>
          <h3 class="reward-name">${esc(data.name)}</h3>
        </div>
      </div>
      <p class="reward-desc">${esc(data.text || data.description)}</p>
      ${r.affix ? `<div class="affix-badge"><span class="affix-title">✦ ${esc(AFFIXES[r.affix].name)}</span><span class="affix-text">${esc(AFFIXES[r.affix].text)}</span></div>` : ""}
      <button type="button" class="rpg-btn btn-gold ${shop && s.gold < 35 ? "disabled" : ""}" data-${shop ? "buy" : "reward"}="${index}" ${shop && s.gold < 35 ? "disabled" : ""}>
        ${shop ? "Kup (35 Yangów)" : "Wybierz nagrodę"}
      </button>
    </article>
  `;
}

function renderApOrbs(ap) {
  const orbs = [];
  for (let i = 0; i < 3; i++) {
    const active = i < ap;
    orbs.push(
      `<span class="ap-orb ${active ? "active" : "spent"}" title="${active ? "Gotowy punkt akcji" : "Wykorzystany punkt akcji"}">◆</span>`
    );
  }
  return orbs.join("");
}

function map() {
  return `
    <section class="rpg-panel map-panel">
      <div class="panel-header">
        <span class="panel-eyebrow">AKT I · DROGA DO TRONU</span>
        <h1 class="panel-title">Wybierz kolejną komnatę</h1>
      </div>
      <p class="panel-subtitle">Zdrowie i ładunki pasa przenoszą się między piętrami. Elity dają sowite nagrody, a w Obozie zregenerujesz siły.</p>
      
      <div class="dungeon-map-route">
        ${s.map
          .map((nodes, row) => `
            <div class="floor-row ${row === s.floor ? "floor-current" : ""} ${row < s.floor ? "floor-completed" : ""}">
              <div class="floor-badge">PIĘTRO ${row + 1}</div>
              <div class="floor-nodes">
                ${nodes
                  .map((n, i) => `
                    <button type="button" data-room="${i}" ${row !== s.floor ? "disabled" : ""} class="rpg-node node-${n}">
                      <span class="node-icon">${ROOM_ICONS[n] || "⚔"}</span>
                      <span class="node-name">${ROOM_NAMES[n] || n}</span>
                      ${row < s.floor && s.visited[row]?.type === n ? ' <span class="node-checked">✓</span>' : ""}
                    </button>
                  `)
                  .join("")}
              </div>
            </div>
          `)
          .join("")}
      </div>
    </section>

    ${
      !s.keystone
        ? `
        <section class="rpg-panel keystone-selection">
          <div class="panel-header">
            <span class="panel-eyebrow">MISTRZOSTWO ASTROLOGII</span>
            <h2 class="panel-title">Wybierz jeden Keystone swojego buildu</h2>
          </div>
          <p class="panel-subtitle">Jeden aktywny keystone na wyprawę. Kształtuje reguły ekonomii PA i synergie gemów.</p>
          <div class="keystones-grid">
            ${Object.entries(KEYSTONES)
              .map(
                ([id, k]) => `
                <article class="rpg-card keystone-card">
                  <div class="keystone-header">
                    <span class="keystone-path">${esc(k.path)}</span>
                    <h3 class="keystone-name">${k.icon} ${esc(k.name)}</h3>
                  </div>
                  <p class="keystone-desc">${esc(k.text)}</p>
                  <button type="button" class="rpg-btn btn-gold" data-key="${id}">Przyjmij konstelację</button>
                </article>
              `
              )
              .join("")}
          </div>
        </section>
      `
        : ""
    }
  `;
}

function combat() {
  const c = s.combat;
  if (!c.enemies.some((e) => e.id === target && e.hp > 0)) {
    target = c.enemies.find((e) => e.hp > 0)?.id;
  }

  const actions = [
    ["attack", ITEM_ICONS[s.equipment.weapon.id] || "../img/icons/ui/attack_sword.png", "Atak", ITEMS[s.equipment.weapon.id].description, "Spacja"],
    ["defend", ITEM_ICONS[s.equipment.defense.id] || "../img/icons/ui/attack_block.png", "Obrona", ITEMS[s.equipment.defense.id].description, "B"],
    ...ITEMS[s.equipment.grimoire.id].spells.map((id, idx) => [
      id,
      SPELL_ICONS[id] || "../img/icons/ui/spellbook.png",
      SPELLS[id].name,
      SPELLS[id].text,
      String(idx + 1),
    ]),
    ["meditate", "../img/icons/spells/meditation.png", "Medytacja", "Odzyskaj 2 Many. Koszt: 1 PA, 0 Many. Raz na turę.", "3"],
    ["potion", "../img/icons/potions/healpot.png", "Mikstura", "Leczy 50% Max HP. Koszt: 1 PA, 1 ładunek. Raz na walkę.", "H"],
  ];

  const p = E.preview(s, selected, target);

  return `
    <section class="rpg-panel arena-panel">
      <!-- Pasek stanu tury i AP -->
      <div class="arena-turn-header">
        <div class="turn-indicator">
          <span class="turn-eyebrow">TURA GRACZA #${c.turn}</span>
          <h1 class="turn-title">Twoja kolej na działanie</h1>
        </div>

        <div class="ap-display-wrapper">
          <span class="ap-title">PUNKTY AKCJI</span>
          <div class="ap-orbs-container">
            ${renderApOrbs(c.ap)}
          </div>
          <span class="ap-digits">${c.ap} / 3 PA</span>
        </div>
      </div>

      <!-- Scena z potworami -->
      <div class="battle-stage">
        <div class="enemies-row">
          ${c.enemies
            .map((e) => {
              const i = E.intent(e);
              const d = ENEMIES[e.kind];
              const isTarget = e.id === target;
              const isDead = e.hp <= 0;
              const spriteSrc = `../img/enemies/animated/${d.sprite}_idle.png`;

              return `
                <button type="button" class="rpg-enemy-card ${isTarget ? "is-target" : ""} ${isDead ? "is-dead" : ""}" data-target="${e.id}" ${isDead ? "disabled" : ""}>
                  <div class="enemy-intent-bubble">
                    <span class="intent-dmg">${i.damage ? "⚔ " + i.damage : "🛡 " + i.block}${i.burn ? " 🔥" + i.burn : ""}</span>
                    <span class="intent-label">${esc(i.name)}${e.chill && i.damage ? ` (Chill: ${Math.round(i.damage * 0.7)})` : ""}</span>
                  </div>

                  <div class="enemy-pedestal">
                    <img src="${spriteSrc}" class="enemy-sprite-img" alt="${esc(e.name)}" />
                  </div>

                  <h3 class="enemy-name">${esc(e.name)}${e.enraged ? ' <span class="enrage-tag">FURIA</span>' : ""}</h3>
                  
                  <div class="enemy-hp-bar">
                    <div class="hp-fill" style="width: ${Math.max(0, Math.min(100, (100 * e.hp) / e.maxHp))}%"></div>
                  </div>
                  <div class="enemy-hp-text">${e.hp} / ${e.maxHp} HP</div>

                  <div class="enemy-defense-pills">
                    <span class="pill pill-armor">🛡 ${e.armor} Pancerza</span>
                    <span class="pill pill-block">🧱 ${e.block} Bloku</span>
                    ${e.burn ? `<span class="pill pill-burn">🔥 ${e.burn.damage}/t (${e.burn.turns}t)</span>` : ""}
                    ${e.chill ? '<span class="pill pill-chill">❄ Chill −30%</span>' : ""}
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>
      </div>

      <!-- Wskaźnik obrony gracza w tej turze -->
      <div class="player-active-defense">
        <span class="defense-badge">🛡️ Twój Aktywny Blok: <b>${c.block}</b> (zanika na początku twojej kolejnej tury)</span>
        ${c.burn ? `<span class="defense-badge badge-burn">🔥 Podpalenie na tobie: ${c.burn.damage}/turę (${c.burn.turns}t)</span>` : ""}
        ${c.riposte ? `<span class="defense-badge badge-riposte">↩ Przygotowany Kontratak: +${c.riposte} DMG</span>` : ""}
      </div>

      <!-- Pasek Akcji (Hotbar) -->
      <div class="rpg-action-hotbar">
        ${actions
          .map(([id, iconSrc, name, desc, hotkey]) => {
            const a = E.actionInfo(s, id);
            const isSelected = selected === id;
            const isDisabled = Boolean(a.reason);

            return `
              <button type="button" class="hotbar-action-btn ${isSelected ? "is-selected" : ""} ${isDisabled ? "is-disabled" : ""}" data-action="${id}" ${isDisabled ? "disabled" : ""} title="${esc(desc)}${a.reason ? " · " + a.reason : ""}">
                <div class="btn-top-info">
                  <span class="hotkey-hint">[${hotkey}]</span>
                  <span class="ap-cost-pill">${a.ap} PA</span>
                </div>
                <div class="action-icon-wrapper">
                  <img src="${iconSrc}" class="action-pixel-icon" alt="${esc(name)}" />
                </div>
                <b class="action-btn-name">${esc(name)}</b>
                <div class="cost-badges">
                  ${a.mana ? `<span class="cost-mana">🔷 ${a.mana} M</span>` : ""}
                  ${a.hp ? `<span class="cost-hp">♥ ${a.hp} HP</span>` : ""}
                </div>
                ${a.reason ? `<span class="action-disabled-reason">${esc(a.reason)}</span>` : ""}
              </button>
            `;
          })
          .join("")}
      </div>

      <!-- Pasek prognozy / Tactical Forecast -->
      <div class="rpg-forecast-box">
        <div class="forecast-header">
          <span class="forecast-title" id="forecast-label">🎯 PODGLĄD AKCJI: ${esc(E.actionInfo(s, selected).name || selected)}</span>
          <span class="forecast-hint">Wskazówka: Ostatni wydany punkt PA automatycznie zakończy turę.</span>
        </div>
        <p class="forecast-body" id="forecast-text">${esc(p.text)}</p>
      </div>

      <div class="arena-footer-controls">
        <button type="button" class="rpg-btn btn-end-turn" data-end>Zakończ turę teraz ➔</button>
      </div>
    </section>
  `;
}

function rooms() {
  if (s.phase === "reward") {
    return `
      <section class="rpg-panel reward-panel">
        <div class="panel-header">
          <span class="panel-eyebrow">ZWYCIĘSTWO W WALCE</span>
          <h1 class="panel-title">${s.floor === 5 ? "Król Szkieletów Poległ!" : "Zbierz nagrodę z pola bitwy"}</h1>
        </div>
        <p class="panel-subtitle">Wybierz jeden przedmiot lub gem wsparcia. Nowe przedmioty trafiają do twojego ekwipunku.</p>
        <div class="rewards-grid">
          ${s.reward.map((r, i) => rewardCard(r, i)).join("")}
        </div>
        <div class="panel-footer-actions">
          <button type="button" class="rpg-btn btn-small" data-reward="-1">Pomiń nagrodę</button>
        </div>
      </section>
    `;
  }

  if (s.phase === "camp") {
    return `
      <section class="rpg-panel camp-panel">
        <div class="panel-header">
          <span class="panel-eyebrow">OBÓZ W GŁĘBINACH</span>
          <h1 class="panel-title">Odpoczynek ma swoją cenę</h1>
        </div>
        <p class="panel-subtitle">Zasoby są ściśle ograniczone. Możesz wybrać dokładnie jedną korzyść z poniższych:</p>
        <div class="camp-choices-grid">
          <button type="button" class="camp-choice-card" data-choice="heal">
            <span class="choice-icon">❤️</span>
            <h3>Opatrz rany</h3>
            <p>Odzyskaj <b>+25 HP</b>, zabezpieczając się przed kolejną potyczką.</p>
          </button>
          <button type="button" class="camp-choice-card ${s.charges >= 2 ? "disabled" : ""}" data-choice="charge" ${s.charges >= 2 ? "disabled" : ""}>
            <span class="choice-icon">🧪</span>
            <h3>Napełnij miksturę</h3>
            <p>Odnów <b>1 ładunek</b> mikstury zdrowia (maks. 2 ładunki).</p>
          </button>
          <button type="button" class="camp-choice-card" data-choice="gem">
            <span class="choice-icon">💠</span>
            <h3>Przeszukaj ruiny</h3>
            <p>Wydobądź <b>losowy Kamień Wsparcia</b> do włożenia w gniazdo.</p>
          </button>
        </div>
      </section>
    `;
  }

  if (s.phase === "event") {
    return `
      <section class="rpg-panel event-panel">
        <div class="panel-header">
          <span class="panel-eyebrow">WYDARZENIE · KRWAWY OŁTARZ</span>
          <h1 class="panel-title">Co jesteś gotów zaryzykować?</h1>
        </div>
        <p class="panel-subtitle">Mroczny monolit żąda ofiary z twojej krwi w zamian za pradawną potęgę.</p>
        <div class="event-choices-grid">
          <button type="button" class="event-choice-card ${s.hp <= 12 ? "disabled" : ""}" data-choice="risk" ${s.hp <= 12 ? "disabled" : ""}>
            <span class="choice-icon">🩸</span>
            <h3>Złóż ofiarę z krwi</h3>
            <p>Oddaj <b>12 HP</b> w zamian za losowy ekwipunek lub rzadki gem.</p>
          </button>
          <button type="button" class="event-choice-card" data-choice="gold">
            <span class="choice-icon">🪙</span>
            <h3>Przeszukaj otoczenie</h3>
            <p>Zachowaj zdrowie i zbierz bezpiecznie <b>+15 Yangów</b> ze skrzyń.</p>
          </button>
        </div>
      </section>
    `;
  }

  if (s.phase === "shop") {
    return `
      <section class="rpg-panel shop-panel">
        <div class="panel-header">
          <span class="panel-eyebrow">KRAMIK WĘDROWNEGO KUPCA</span>
          <h1 class="panel-title">Wzmocnij swój rynsztunek</h1>
        </div>
        <div class="shop-grid">
          ${s.shop.map((r, i) => rewardCard(r, i, true)).join("")}
        </div>
        <div class="shop-footer">
          <button type="button" class="rpg-btn btn-gold ${s.gold < 30 || s.charges >= 2 || s.shopChargeBought ? "disabled" : ""}" data-choice="charge" ${s.gold < 30 || s.charges >= 2 || s.shopChargeBought ? "disabled" : ""}>
            Kup 1 ładunek eliksiru (30 Yangów)
          </button>
          <button type="button" class="rpg-btn" data-choice="leave">Ruszaj w dalszą drogę ➔</button>
        </div>
      </section>
    `;
  }

  return `
    <section class="rpg-panel finish-panel">
      <div class="panel-header">
        <span class="panel-eyebrow">${s.phase === "won" ? "AKT I UKOŃCZONY" : "KLĘSKA WYPRAWY"}</span>
        <h1 class="panel-title">${s.phase === "won" ? "Król poległ. Wyprawa zakończona sukcesem!" : "Zginąłeś w mroku katakumb"}</h1>
      </div>
      <p class="panel-subtitle">
        ${
          s.phase === "won"
            ? "Pokonałeś Króla Szkieletów w nowym systemie 3 PA. Kampania zostanie rozszerzona o kolejne akty i bossów."
            : "W nowej wyprawie wylosujesz inną mapę, odmienne gemy i keystone. Wyciągnij wnioski i spróbuj ponownie!"
        }
      </p>
      <button type="button" class="rpg-btn btn-gold btn-large" data-new>Rozpocznij nową wyprawę</button>
    </section>
  `;
}

function equipment() {
  const locked = s.phase === "combat" || s.phase === "dead";

  return `
    <section class="rpg-panel equipment-panel">
      <div class="panel-header">
        <span class="panel-eyebrow">4 FILARY EKWEPUNKU & SUPPORT GEMY</span>
        <h2 class="panel-title">Rynsztunek i gniazda wsparcia</h2>
      </div>
      <p class="panel-subtitle">${locked ? "⚠️ Ekwipunek i gemy są zablokowane podczas toczącej się walki." : "Poza walką możesz swobodnie przekładać gemy wsparcia i zakładać znaleziony rynsztunek."}</p>
      
      <div class="equipment-grid">
        ${Object.entries(s.equipment)
          .map(([slot, item]) =>
            itemCard(
              item,
              `
              <div class="item-card-actions">
                ${!locked && item.gem ? `<button type="button" class="rpg-btn btn-small" data-unsocket="${slot}">Wyjmij gem</button>` : ""}
                ${
                  !locked
                    ? `
                  <div class="socket-quick-picker">
                    ${s.gems
                      .map((id, i) =>
                        GEMS[id].slots.includes(slot)
                          ? `<button type="button" class="rpg-btn btn-small btn-gem" data-socket="${slot}:${i}" title="${esc(GEMS[id].text)}">
                               Włóż: ${GEMS[id].icon} ${esc(GEMS[id].name)}
                             </button>`
                          : ""
                      )
                      .join("")}
                  </div>
                `
                    : ""
                }
              </div>
            `
            )
          )
          .join("")}
      </div>

      <details class="backpack-details" ${s.inventory.length > 0 ? "open" : ""}>
        <summary class="backpack-summary">🎒 Plecak podróżnika (${s.inventory.length} przedmiotów, ${s.gems.length} wolnych gemów)</summary>
        <div class="backpack-content">
          ${s.inventory
            .map((it, i) =>
              itemCard(
                it,
                `<button type="button" class="rpg-btn btn-gold btn-small" data-equip="${i}" ${locked ? "disabled" : ""}>Załóż przedmiot</button>`
              )
            )
            .join("")}
          ${s.gems
            .map(
              (id) => `
              <article class="rpg-card gem-bag-card">
                <div class="gem-content">
                  <img src="${GEM_ICONS[id] || "../img/icons/ui/spark_chaos.png"}" class="gem-pixel-icon" alt="Gem" />
                  <div>
                    <b>${GEMS[id].icon} ${esc(GEMS[id].name)}</b>
                    <small>${esc(GEMS[id].text)}</small>
                  </div>
                </div>
              </article>
            `
            )
            .join("")}
          ${!s.inventory.length && !s.gems.length ? '<p class="empty-muted">Twój plecak jest obecnie pusty.</p>' : ""}
        </div>
      </details>
    </section>
  `;
}

function render() {
  const k = KEYSTONES[s.keystone];

  $("#app").innerHTML = `
    ${renderStoryBanner()}
    ${stats()}
    ${
      k
        ? `
      <div class="active-keystone-ribbon">
        <span class="keystone-tag">AKTYWNY KEYSTONE:</span>
        <b class="keystone-title">${k.icon} ${esc(k.name)} (${esc(k.path)})</b>
        <span class="keystone-desc">${esc(k.text)}</span>
      </div>
    `
        : ""
    }
    ${s.phase === "map" ? map() : s.phase === "combat" ? combat() : rooms()}
    ${
      s.combat
        ? `
      <details class="rpg-panel combat-log-panel" open>
        <summary class="log-summary">📜 Dziennik bitwy (${s.log.length} wpisów)</summary>
        <div class="log-content">
          ${s.log.map((r) => `<p class="log-entry log-${r.type}">${esc(r.text)}</p>`).join("")}
        </div>
      </details>
    `
        : ""
    }
    ${equipment()}
    <footer class="rpg-footer">
      <span>Konstelacje RPG · System 3 Punktów Akcji · Stan zapisany w pamięci lokalnej (Ziarno: ${s.seed})</span>
    </footer>
  `;

  persist();
}

// Interakcja i sterowanie myszką / klawiaturą
$("#app").addEventListener("mouseover", (e) => {
  const b = e.target.closest("[data-action]");
  if (b) {
    selected = b.dataset.action;
    const p = E.preview(s, selected, target);
    const forecastText = $("#forecast-text");
    const forecastLabel = $("#forecast-label");
    if (forecastText) forecastText.textContent = p.text;
    if (forecastLabel) forecastLabel.textContent = "🎯 PODGLĄD AKCJI: " + (E.actionInfo(s, selected).name || selected);
  }
});

$("#app").addEventListener("focusin", (e) => {
  const b = e.target.closest("[data-action]");
  if (b) {
    selected = b.dataset.action;
    const p = E.preview(s, selected, target);
    const forecastText = $("#forecast-text");
    const forecastLabel = $("#forecast-label");
    if (forecastText) forecastText.textContent = p.text;
    if (forecastLabel) forecastLabel.textContent = "🎯 PODGLĄD AKCJI: " + (E.actionInfo(s, selected).name || selected);
  }
});

$("#app").addEventListener("click", (e) => {
  if (s.phase === "combat") {
    const enemyBtn = e.target.closest("[data-target]");
    if (enemyBtn) {
      target = Number(enemyBtn.dataset.target);
      render();
      return;
    }

    const actionBtn = e.target.closest("[data-action]");
    if (actionBtn) {
      const act = actionBtn.dataset.action;
      selected = act;
      if (act === "attack") playSound("attack");
      else if (act === "defend") playSound("defend");
      else if (act === "potion") playSound("potion");
      else playSound("attack");

      try {
        E.step(s, act, target);
      } catch (err) {
        notify(err.message);
      }
      render();
      return;
    }

    if (e.target.closest("[data-end]")) {
      playSound("defend");
      E.step(s, "end");
      render();
      return;
    }
  }

  if (s.phase === "map") {
    const roomBtn = e.target.closest("[data-room]");
    if (roomBtn) {
      playSound("equip");
      E.enterRoom(s, Number(roomBtn.dataset.room));
      render();
      return;
    }

    const keyBtn = e.target.closest("[data-key]");
    if (keyBtn) {
      playSound("equip");
      E.chooseKeystone(s, keyBtn.dataset.key);
      render();
      return;
    }
  }

  if (s.phase === "reward") {
    const rewardBtn = e.target.closest("[data-reward]");
    if (rewardBtn) {
      playSound("coins");
      E.pickReward(s, Number(rewardBtn.dataset.reward));
      render();
      return;
    }
  }

  if (s.phase === "camp") {
    const choiceBtn = e.target.closest("[data-choice]");
    if (choiceBtn) {
      playSound("potion");
      E.campChoice(s, choiceBtn.dataset.choice);
      render();
      return;
    }
  }

  if (s.phase === "event") {
    const choiceBtn = e.target.closest("[data-choice]");
    if (choiceBtn) {
      playSound("attack");
      E.eventChoice(s, choiceBtn.dataset.choice);
      render();
      return;
    }
  }

  if (s.phase === "shop") {
    const buyBtn = e.target.closest("[data-buy]");
    if (buyBtn) {
      playSound("coins");
      E.buyItem(s, Number(buyBtn.dataset.buy));
      render();
      return;
    }

    const choiceBtn = e.target.closest("[data-choice]");
    if (choiceBtn) {
      if (choiceBtn.dataset.choice === "charge") playSound("potion");
      else playSound("equip");
      E.shopChoice(s, choiceBtn.dataset.choice);
      render();
      return;
    }
  }

  if (s.phase === "won" || s.phase === "dead") {
    if (e.target.closest("[data-new]")) {
      s = E.newRun();
      render();
      return;
    }
  }

  // Obsługa ekwipunku poza walką
  const equipBtn = e.target.closest("[data-equip]");
  if (equipBtn) {
    playSound("equip");
    E.equip(s, Number(equipBtn.dataset.equip));
    render();
    return;
  }

  const socketBtn = e.target.closest("[data-socket]");
  if (socketBtn) {
    playSound("equip");
    const [slot, gemIdx] = socketBtn.dataset.socket.split(":");
    E.socket(s, slot, Number(gemIdx));
    render();
    return;
  }

  const unsocketBtn = e.target.closest("[data-unsocket]");
  if (unsocketBtn) {
    playSound("equip");
    E.unsocket(s, unsocketBtn.dataset.unsocket);
    render();
    return;
  }
});

// Obsługa klawiatury w walce (Skróty Spacja, B, 1-3, H)
window.addEventListener("keydown", (e) => {
  if (s.phase !== "combat" || !s.combat) return;

  if (e.code === "Space") {
    e.preventDefault();
    const btn = $('[data-action="attack"]');
    if (btn && !btn.disabled) btn.click();
  } else if (e.key === "b" || e.key === "B") {
    e.preventDefault();
    const btn = $('[data-action="defend"]');
    if (btn && !btn.disabled) btn.click();
  } else if (e.key === "1") {
    e.preventDefault();
    const spells = ITEMS[s.equipment.grimoire.id]?.spells || [];
    if (spells[0]) {
      const btn = $(`[data-action="${spells[0]}"]`);
      if (btn && !btn.disabled) btn.click();
    }
  } else if (e.key === "2") {
    e.preventDefault();
    const spells = ITEMS[s.equipment.grimoire.id]?.spells || [];
    if (spells[1]) {
      const btn = $(`[data-action="${spells[1]}"]`);
      if (btn && !btn.disabled) btn.click();
    }
  } else if (e.key === "3") {
    e.preventDefault();
    const btn = $('[data-action="meditate"]');
    if (btn && !btn.disabled) btn.click();
  } else if (e.key === "h" || e.key === "H") {
    e.preventDefault();
    const btn = $('[data-action="potion"]');
    if (btn && !btn.disabled) btn.click();
  } else if (e.key === "Enter") {
    e.preventDefault();
    const btn = $("[data-end]");
    if (btn && !btn.disabled) btn.click();
  }
});

// Kontrola dźwięku
$("#toggle-audio")?.addEventListener("click", () => {
  audioMuted = !audioMuted;
  localStorage.setItem("rpg-sound-muted", String(audioMuted));
  $("#toggle-audio").textContent = audioMuted ? "🔇 Wyciszono" : "🔊 Dźwięk";
  notify(audioMuted ? "Dźwięki wyciszone" : "Dźwięki włączone");
});

$("#new-run")?.addEventListener("click", () => {
  if (confirm("Czy na pewno chcesz rozpocząć nową wyprawę?")) {
    s = E.newRun();
    render();
  }
});

render();
