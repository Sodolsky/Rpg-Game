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

const SAVE = "rpg-prototype-v4";
let s,
  target = 0,
  selected = "attack",
  audioMuted = localStorage.getItem("rpg-sound-muted") === "true",
  draggedData = null,
  isResolvingTurn = false,
  actionFlash = "",
  resolutionToken = 0,
  flashToken = 0,
  turnPresentation = "idle",
  queuedTurnActions = [],
  turnEnemyFrames = [],
  resolutionActionIndex = -1,
  activePlayerAnimation = "idle";

const PLAYER_SHEETS = {
  combat: "../img/player/prototype/hero-combat-sheet.png",
  offensive: "../img/player/prototype/hero-offensive-magic-sheet.png",
  utility: "../img/player/prototype/hero-utility-sheet.png",
  reactions: "../img/player/prototype/hero-reactions-sheet.png",
};

const PLAYER_ANIMATIONS = {
  idle: { sheet: "combat", row: 0, rows: 4, label: "Gotowy" },
  attack: { sheet: "combat", row: 1, rows: 4, label: "Atak bronią" },
  defend: { sheet: "combat", row: 2, rows: 4, label: "Obrona tarczą" },
  riposte: { sheet: "combat", row: 3, rows: 4, label: "Riposta" },
  spark: { sheet: "offensive", row: 0, rows: 4, label: "Iskra" },
  fireball: { sheet: "offensive", row: 1, rows: 4, label: "Kula Ognia" },
  frostbolt: { sheet: "offensive", row: 2, rows: 4, label: "Szron" },
  detonate: { sheet: "offensive", row: 3, rows: 4, label: "Detonacja" },
  blood: { sheet: "utility", row: 0, rows: 4, label: "Magia Krwi" },
  ward: { sheet: "utility", row: 1, rows: 4, label: "Osłona" },
  meditate: { sheet: "utility", row: 2, rows: 4, label: "Medytacja" },
  potion: { sheet: "utility", row: 3, rows: 4, label: "Mikstura" },
  hurt: { sheet: "reactions", row: 1, rows: 5, label: "Trafienie" },
  dodge: { sheet: "reactions", row: 2, rows: 5, label: "Unik" },
  defeat: { sheet: "reactions", row: 3, rows: 5, label: "Porażka" },
  victory: { sheet: "reactions", row: 4, rows: 5, label: "Zwycięstwo" },
};

function playerAnimationSpec(id) {
  return PLAYER_ANIMATIONS[id] || PLAYER_ANIMATIONS.idle;
}

function snapshotEnemies(enemies) {
  return enemies.map((enemy) => ({
    ...enemy,
    burn: enemy.burn ? { ...enemy.burn } : null,
  }));
}

function playerSpriteStyle(id) {
  const animation = playerAnimationSpec(id);
  const rowPosition = animation.rows <= 1 ? 0 : (animation.row * 100) / (animation.rows - 1);
  return `--player-sheet: url('${PLAYER_SHEETS[animation.sheet]}'); --player-sheet-rows: ${animation.rows}; --player-row: ${rowPosition}%;`;
}

function enemySpriteMarkup(enemy, data, animationId, classNames = "") {
  const animation = data.animations?.[animationId] || data.animations?.idle;
  if (!animation) {
    const fallback = animationId === "special" ? "attack" : animationId;
    return `<img class="obrazki is-animated ${classNames}" src="../img/enemies/animated/${data.sprite}_${fallback}.png" alt="${esc(enemy.name)}" />`;
  }
  return `<div class="obrazki enemy-sheet-sprite ${animationId === "idle" ? "is-idle" : "is-playing"} ${classNames}"
               style="--enemy-sheet: url('../img/enemies/animated/${data.sprite}_${animationId}.png'); --enemy-duration: ${animation.duration}ms;"
               role="img" aria-label="${esc(enemy.name)}: ${esc(animationId)}"></div>`;
}

try {
  s = E.restore(localStorage.getItem(SAVE));
} catch {
  s = E.newRun();
}

const $ = (q) => document.querySelector(q),
  $$ = (q) => document.querySelectorAll(q),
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
  sword: "../img/icons/weapons/swords/rare/sword_1.png",
  axe: "../img/icons/weapons/swords/ignis_hammer.png",
  wand: "../img/icons/weapons/staves/rare/staff_1.png",
  shield: "../img/icons/shields/rare/shield_1.png",
  cloak: "../img/icons/armor/rare/armor_1.png",
  plate: "../img/icons/shields/epic/shield_1.png",
  ember: "../img/icons/ui/spellbook.png",
  frost: "../img/icons/ui/spellbook.png",
  blood: "../img/icons/spells/blood_magic.png",
  belt: "../img/icons/potions/healpot.png",
};

const SPELL_ICONS = {
  spark: "../img/icons/spells/spark.png",
  fireball: "../img/icons/spells/fireball.png",
  frostbolt: "../img/icons/spells/splash.png",
  detonate: "../img/icons/ui/spark_chaos.png",
  blood: "../img/icons/spells/blood_magic.png",
  ward: "../img/icons/shields/rare/shield_1.png",
};

const GEM_ICONS = {
  ignite: "../img/icons/spells/fireball.png",
  echo: "../img/icons/ui/attack_sword.png",
  chain: "../img/icons/spells/spark.png",
  chill: "../img/icons/spells/splash.png",
  riposte: "../img/icons/ui/attack_block.png",
  cast: "../img/icons/ui/spellbook.png",
  focus: "../img/icons/ui/mana.png",
  cleanse: "../img/icons/potions/healpot.png",
};

const KEYSTONE_ICONS = {
  furnace: "../img/icons/spells/fireball.png",
  ash: "../img/icons/ui/spark_chaos.png",
  bastion: "../img/icons/shields/rare/shield_1.png",
  counter: "../img/icons/ui/attack_block.png",
  weave: "../img/icons/ui/mana.png",
  reservoir: "../img/icons/ui/spellbook.png",
};

const ROOM_NAMES = {
  fight: "Walka",
  elite: "Elita",
  camp: "Obozowisko",
  shop: "Kupiec",
  event: "Wydarzenie",
  boss: "Boss etapu",
};

const ROOM_ICONS = {
  fight: "../img/icons/ui/attack_sword.png",
  elite: "../img/icons/weapons/swords/ignis_hammer.png",
  camp: "../img/icons/potions/healpot.png",
  shop: "../img/icons/ui/shop.png",
  event: "../img/icons/spells/spark.png",
  boss: "../img/icons/weapons/swords/rare/sword_1.png",
};

function getItemIcon(itemId) {
  if (ITEM_ICONS[itemId]) return ITEM_ICONS[itemId];
  const item = ITEMS[itemId];
  if (!item) return "../img/icons/ui/attack_sword.png";
  if (item.slot === "weapon") return "../img/icons/weapons/swords/rare/sword_1.png";
  if (item.slot === "defense") return "../img/icons/shields/rare/shield_1.png";
  if (item.slot === "grimoire") return "../img/icons/ui/spellbook.png";
  if (item.slot === "belt") return "../img/icons/potions/healpot.png";
  return "../img/icons/ui/attack_sword.png";
}

function getSpellIcon(spellId) {
  return SPELL_ICONS[spellId] || "../img/icons/ui/spellbook.png";
}

function getGemIcon(gemId) {
  return GEM_ICONS[gemId] || "../img/icons/ui/spark_chaos.png";
}

function getKeystoneIcon(kId) {
  return KEYSTONE_ICONS[kId] || "../img/icons/ui/spark_chaos.png";
}

function stageNumber() {
  return Math.max(1, Math.min(s.floor + 1, CAMPAIGN.floors));
}

function stageBoss(row = s.floor) {
  return ENEMIES[CAMPAIGN.bossOrder[row]];
}

function getRoomName(roomType, row) {
  return roomType === "boss" ? stageBoss(row)?.name || ROOM_NAMES.boss : ROOM_NAMES[roomType] || roomType;
}

function playQueuedPlayerActions(token, fallbackText, done) {
  const sequence = queuedTurnActions.length
    ? queuedTurnActions
    : [{ id: "idle", text: fallbackText }];
  let index = 0;

  const playNext = () => {
    if (token !== resolutionToken || s.phase !== "combat") return;
    if (index >= sequence.length) {
      activePlayerAnimation = s.combat.block > 0 ? "defend" : "idle";
      resolutionActionIndex = sequence.length;
      done();
      return;
    }
    const action = sequence[index];
    resolutionActionIndex = index;
    activePlayerAnimation = action.id;
    turnPresentation = "player";
    actionFlash = `▶ ${playerAnimationSpec(action.id).label} — ${action.text || "wykonano akcję"}`;
    if (action.id === "attack") playSound("attack");
    else if (action.id === "defend") playSound("defend");
    else if (action.id === "potion") playSound("potion");
    render();
    index += 1;
    setTimeout(playNext, 620);
  };

  playNext();
}

function scheduleEnemyTurn(playerText = "Twoje akcje zostały wykonane.") {
  if (isResolvingTurn || s.phase !== "combat") return;
  const token = ++resolutionToken;
  flashToken++;
  isResolvingTurn = true;
  playQueuedPlayerActions(token, playerText, () => {
    if (token !== resolutionToken || s.phase !== "combat") return;
    E.beginEnemyTurn(s);

    const finishResolution = () => {
      isResolvingTurn = false;
      actionFlash = "";
      turnPresentation = "idle";
      activePlayerAnimation = s.phase === "dead" ? "defeat" : "idle";
      queuedTurnActions = [];
      turnEnemyFrames = [];
      resolutionActionIndex = -1;
      target = s.phase === "combat" ? s.combat.enemies.find((enemy) => enemy.hp > 0)?.id ?? 0 : 0;
      render();
    };

    const playNextEnemy = () => {
      if (token !== resolutionToken || s.phase !== "combat") {
        finishResolution();
        return;
      }
      const action = E.currentEnemyAction(s);
      if (!action) {
        const hpBeforeBurn = s.hp;
        E.finishEnemyTurn(s);
        const burnDamage = Math.max(0, hpBeforeBurn - s.hp);
        if (s.phase === "combat" && burnDamage > 0) {
          activePlayerAnimation = "hurt";
          turnPresentation = "player";
          actionFlash = `🔥 Podpalenie zadaje Wędrowcowi ${burnDamage} obrażeń.`;
          render();
          setTimeout(finishResolution, 480);
        } else finishResolution();
        return;
      }

      const enemy = s.combat.enemies.find((candidate) => candidate.id === action.enemyId);
      if (!enemy) {
        E.resolveEnemyAction(s);
        playNextEnemy();
        return;
      }
      target = enemy.id;
      const animationName = action.intent.animation || (action.intent.damage ? "attack" : "special");
      const animation = ENEMIES[enemy.kind].animations?.[animationName] || {
        duration: 720,
        impactAt: 0.6,
      };
      const duration = Math.max(520, animation.duration || 720);
      const impactDelay = Math.max(220, Math.round(duration * (animation.impactAt || 0.6)));
      activePlayerAnimation = s.combat.block > 0 ? "defend" : "idle";
      turnPresentation = "enemy";
      actionFlash = `⚠ ${enemy.name} — ${action.intent.name}`;
      render();

      setTimeout(() => {
        if (token !== resolutionToken || s.phase !== "combat") {
          finishResolution();
          return;
        }
        if (action.intent.damage) playSound("attack");
        const result = E.resolveEnemyAction(s);
        const damageTaken = result?.damageTaken || 0;
        if (s.phase !== "combat") {
          finishResolution();
          return;
        }
        if (damageTaken > 0) {
          activePlayerAnimation = "hurt";
          turnPresentation = "player";
          actionFlash = `💥 ${enemy.name}: ${action.intent.name} — Wędrowiec traci ${damageTaken} HP.`;
          render();
        } else {
          actionFlash = `✓ ${enemy.name}: ${action.intent.name}`;
          render();
        }
        setTimeout(playNextEnemy, Math.max(260, duration - impactDelay));
      }, impactDelay);
    };

    playNextEnemy();
  });
}

function flashPlayerAction(text) {
  const token = ++flashToken;
  turnPresentation = "player";
  actionFlash = `✓ ${text}`;
  render();
  setTimeout(() => {
    if (token !== flashToken || isResolvingTurn) return;
    actionFlash = "";
    turnPresentation = "idle";
    render();
  }, 450);
}

function getRoomIcon(roomType, row) {
  if (roomType === "boss" && stageBoss(row)?.sprite) {
    return `../img/enemies/animated/${stageBoss(row).sprite}_idle.png`;
  }
  return ROOM_ICONS[roomType] || "../img/icons/ui/attack_sword.png";
}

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
  setTimeout(() => el.classList.remove("visible"), 2800);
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
    return "„Ignis pada przy wygasającym kowadle. Cztery pieczęcie Aktu I zostały przełamane — boss rush ukończony!”";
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
    return "„Krwawy Ołtarz Pradawnych. Szkarłatne runy płoną pradawnym ogniem, domagając się ofiary z krwi w zamian za zapomniany relikt.”";
  }
  if (s.phase === "combat" && s.combat) {
    const isBoss = s.combat.enemies.some((e) => ENEMIES[e.kind]?.isBoss);
    const boss = s.combat.enemies.find((e) => ENEMIES[e.kind]?.isBoss);
    if (isBoss && boss) {
      const data = ENEMIES[boss.kind];
      return `„${boss.enraged ? data.phase2Text : data.intro}”`;
    }
    const isElite = s.combat.enemies.some((e) => e.kind === "elite");
    if (isElite) {
      return "„Komnata Przeklętych. Ziemia drży pod kopytami potężnego Egzekutora. W powietrzu unosi się zapach spalenizny i krwi!”";
    }
    const floor = CAMPAIGN.floorDefs[s.floor];
    return `„Stage ${floor.id}, ${floor.name}. Komnata ${s.room + 1}/${CAMPAIGN.roomsPerFloor}: przeciwnicy zastępują ci drogę do ${ENEMIES[floor.boss].name}. Zaplanuj trzy PA.”`;
  }
  const nextBoss = stageBoss();
  return `„Przed tobą Stage 1-${stageNumber()}: ${nextBoss?.name || "nieznany władca"}. HP i ładunki mikstury pozostają z tobą przez całe piętro.”`;
}

/* ==========================================================================
   TIPPY.JS TOOLTIP INITIALIZER & HTML HELPERS
   ========================================================================== */

function itemTooltipHtml(item, isEquipped = false) {
  const d = ITEMS[item.id];
  const iconSrc = getItemIcon(item.id);
  const affix = item.affix ? AFFIXES[item.affix] : null;
  const gem = item.gem ? GEMS[item.gem] : null;

  return `
    <div class="tippy-tooltip-title">
      <img src="${iconSrc}" style="width: 20px; height: 20px; object-fit: contain;">
      ${esc(d.name)} <small>(${SLOT_NAMES[d.slot]})</small>
    </div>
    <div class="tippy-tooltip-desc">${esc(d.description)}</div>
    ${affix ? `<div class="tippy-tooltip-affix">✦ Afiks: <b>${esc(affix.name)}</b> — ${esc(affix.text)}</div>` : ""}
    ${gem ? `<div class="tippy-tooltip-gem">💎 Gem: <b>${esc(gem.name)}</b> — ${esc(gem.text)}</div>` : ""}
    <div class="tippy-tooltip-hint">${isEquipped ? "Założony w rynsztunku" : "Przeciągnij na slot po prawej lub kliknij, aby założyć"}</div>
  `;
}

function gemTooltipHtml(gemId) {
  const g = GEMS[gemId];
  const iconSrc = getGemIcon(gemId);
  const slotNames = g.slots.map((s) => SLOT_NAMES[s]).join(", ");

  return `
    <div class="tippy-tooltip-title">
      <img src="${iconSrc}" style="width: 20px; height: 20px; object-fit: contain;">
      ${esc(g.name)} <small>(Kamień Wsparcia)</small>
    </div>
    <div class="tippy-tooltip-desc">Pasuje do slotów: <b>${slotNames}</b></div>
    <div class="tippy-tooltip-gem">Efekt: ${esc(g.text)}</div>
    <div class="tippy-tooltip-hint">Przeciągnij na pasujący slot lub kliknij, aby osadzić w wolnym gnieździe</div>
  `;
}

function initTooltips() {
  if (typeof window.tippy !== "function") return;

  // Zniszcz stare instancje jeśli istnieją
  $$("[data-tippy-root]").forEach((el) => el._tippy?.destroy());

  window.tippy("[data-tippy-html]", {
    allowHTML: true,
    theme: "informacja",
    placement: "top",
    animation: "fade",
    content(reference) {
      return reference.getAttribute("data-tippy-html");
    },
  });

  window.tippy("[data-tippy-text]", {
    allowHTML: false,
    theme: "informacja",
    placement: "top",
    animation: "fade",
    content(reference) {
      return reference.getAttribute("data-tippy-text");
    },
  });
}

/* ==========================================================================
   RENDERERY OBSZARÓW SIATKI .grid
   ========================================================================== */

function renderGora1() {
  const currentFloor = s.floor;
  let ballsHtml = "";
  for (let i = 0; i < CAMPAIGN.floors; i++) {
    if (i < currentFloor) {
      ballsHtml += '<div class="kolka wypelnione" data-tippy-text="Piętro ukończone"></div>';
    } else if (i === currentFloor) {
      ballsHtml += '<div class="kolka kolorowekolka" data-tippy-text="Bieżące piętro lochu"></div>';
    } else {
      ballsHtml += '<div class="kolka" data-tippy-text="Nadchodzące piętro"></div>';
    }
  }

  return `
    <div class="gora1">
      <span class="stage">Stage: 1-${stageNumber()} · Komnata ${Math.min(s.room + 1, CAMPAIGN.roomsPerFloor)}/${CAMPAIGN.roomsPerFloor}</span>
      <span class="goldamount" data-tippy-text="Posiadane Yangi (waluta do zakupów u Wędrownego Kupca)">
        <img src="../img/icons/ui/coins.png" alt="Złoto" />
        ${s.gold} Yangów
      </span>
      <div class="flexballs" data-tippy-text="Postęp 4 walk z bossami Aktu I">
        ${ballsHtml}
      </div>
    </div>
  `;
}

function renderGora2() {
  if (s.phase === "combat" && s.combat) {
    const activeEnemy = s.combat.enemies.find((e) => e.id === target) || s.combat.enemies.find((e) => e.hp > 0);
    const intent = activeEnemy ? E.intent(activeEnemy, { combat: s.combat }) : null;
    const intentIcon = intent?.burn
      ? "../img/icons/spells/fireball.png"
      : intent?.block
      ? "../img/icons/ui/attack_block.png"
      : "../img/icons/ui/attack_sword.png";

    return `
      <div class="gora2">
        <div class="fight-grid">
          <img src="../img/icons/ui/heart.png" class="obrazkistats" alt="HP" />
          <span class="hp2">${activeEnemy ? `${activeEnemy.hp} / ${activeEnemy.maxHp}` : "0 / 0"}</span>
          <img src="../img/icons/ui/attack_sword.png" class="obrazkistats" alt="Atak" />
          <span class="atak2">${intent?.damage ? `${intent.damage} DMG` : intent?.block ? `${intent.block} BLK` : "Specjalny"}</span>
        </div>
        <div id="EnemyBadge" class="enemy-badge">
          ${activeEnemy ? `${activeEnemy.enraged ? "🔥 WŚCIEKŁY " : ""}${esc(activeEnemy.name)}` : "Pole Bitwy"}
        </div>
        ${
          intent
            ? `<div id="solo-enemy-intent" class="enemy-intent-badge" data-tippy-text="${esc(intent.name)}: ${esc(E.intentDescription(activeEnemy, s.combat))}">
                 <img src="${intentIcon}" class="intent-icon-img" alt="Intent" />
                 <span>${esc(intent.name)}</span>
                 ${intent.damage ? `<span class="intent-val">⚔ ${intent.damage}</span>` : ""}
                 ${intent.block ? `<span class="intent-blk">🛡 ${intent.block}</span>` : ""}
                 ${intent.burn ? `<span class="intent-val">🔥 ${intent.burn}</span>` : ""}
                 ${activeEnemy.chill && intent.damage ? `<small>[Chill -30%]</small>` : ""}
               </div>`
            : ""
        }
      </div>
    `;
  }

  const roomTitle =
    s.phase === "map"
      ? `🗺️ ${CAMPAIGN.floorDefs[s.floor].id} · ${CAMPAIGN.floorDefs[s.floor].name}`
      : s.phase === "reward"
      ? "🏆 ZWYCIĘSTWO W BITWIE"
      : s.phase === "camp"
      ? "⛺ SPOKOJNE OBOZOWISKO"
      : s.phase === "shop"
      ? "⚖️ KRAMIK WĘDROWNEGO KUPCA"
      : s.phase === "event"
      ? "🩸 KRWAWY OŁTARZ"
      : s.phase === "won"
      ? "👑 TRIUMF WYPRAWY"
      : "☠️ KLĘSKA W KATAKUMBACH";

  return `
    <div class="gora2">
      <div class="fight-grid">
        <span style="color: #ffd700; font-size: 1.35rem;">${roomTitle}</span>
      </div>
      <div id="EnemyBadge" class="enemy-badge">Stage 1-${stageNumber()}</div>
    </div>
  `;
}

function renderGora3() {
  return `
    <div class="gora3">
      <div class="turninfo" data-tippy-text="Twoja Mana — odnawia się w pełni na początku każdej walki">
        <span>Mana: <b>${s.mana} / ${E.maxMana(s)}</b></span>
        <img src="../img/icons/ui/mana.png" alt="Mana" />
      </div>
      <div class="top-actions-row">
        <button type="button" id="toggle-audio" class="retro-top-btn" data-tippy-text="Wycisz / Włącz efekty dźwiękowe">
          <img src="../img/mute.svg" class="btn-pixel-icon" alt="Audio" />
          ${audioMuted ? "Dźwięk: Wył" : "Dźwięk: Wł"}
        </button>
        <button type="button" id="new-run" class="retro-top-btn" data-tippy-text="Zresetuj obecną wyprawę i rozpocznij nową">
          <img src="../img/icons/ui/anvil.png" class="btn-pixel-icon" alt="Nowa gra" />
          Nowa Gra
        </button>
      </div>
    </div>
  `;
}

function renderLewo1() {
  const k = KEYSTONES[s.keystone];
  const ap = s.phase === "combat" && s.combat ? s.combat.ap : 3;
  const kIcon = s.keystone ? getKeystoneIcon(s.keystone) : "";

  return `
    <div class="lewo1">
      <div class="stats">
        <span class="statystyki-header" data-tippy-text="Panel statystyk i punktów akcji bohatera">
          <img src="../img/icons/ui/sheet.png" class="stat-header-icon" alt="Karta" />
          Statystyki
        </span>

        <span class="staty" data-tippy-text="Punkty Życia bohatera. Nie odnawiają się po walce — lecz się w Obozie lub miksturą!">
          <img src="../img/icons/ui/heart.png" alt="Zdrowie" />
          <span class="statynr">Zdrowie: <b>${s.hp} / ${s.maxHp}</b></span>
        </span>

        <span class="staty" data-tippy-text="Zasób Many — wykorzystywany przez zaklęcia z grimuaru.">
          <img src="../img/icons/ui/mana.png" alt="Mana" />
          <span class="statynr">Mana: <b>${s.mana} / ${E.maxMana(s)}</b></span>
        </span>

        <span class="staty" data-tippy-text="Ładunki mikstury leczniczej w pasie. Odnawiane w Obozie lub u Kupca.">
          <img src="../img/icons/potions/healpot.png" alt="Pas" />
          <span class="statynr">Pas: <b>${s.charges} / 2</b></span>
        </span>

        <span class="staty" data-tippy-text="Zgromadzone Yangi (złoto).">
          <img src="../img/icons/ui/coins.png" alt="Złoto" />
          <span class="statynr">Złoto: <b>${s.gold}</b></span>
        </span>

        <div class="ap-panel-section" data-tippy-text="System 3 Punktów Akcji (PA). Każdy atak, obrona lub czar zużywa 1 lub 2 PA. Wydanie ostatniego PA kończy twoją turę.">
          <span class="ap-header">PUNKTY AKCJI (3 PA)</span>
          <div class="ap-crystals-row">
            <span class="ap-crystal ${ap >= 1 ? "active" : ""}">◆</span>
            <span class="ap-crystal ${ap >= 2 ? "active" : ""}">◆</span>
            <span class="ap-crystal ${ap >= 3 ? "active" : ""}">◆</span>
          </div>
          <span class="ap-digits">${ap} / 3 PA</span>
        </div>

        ${
          k
            ? `
          <div class="keystone-sidebar-badge" data-tippy-html="<b>${esc(k.name)} (${esc(k.path)})</b><br>${esc(k.text)}">
            <b>
              <img src="${kIcon}" class="keystone-pixel-icon" alt="${esc(k.name)}" />
              ${esc(k.name)}
            </b>
            <small>${esc(k.path)}: ${esc(k.text)}</small>
          </div>
        `
            : `
          <div class="keystone-sidebar-badge" style="color: #94a3b8;">
            <small>Wybierz Keystone na mapie</small>
          </div>
        `
        }
      </div>
    </div>
  `;
}

function renderCombatArena() {
  const c = s.combat;
  if (!c.enemies.some((e) => e.id === target && e.hp > 0)) {
    target = c.enemies.find((e) => e.hp > 0)?.id ?? 0;
  }

  const visualEnemies =
    turnEnemyFrames.length && turnPresentation === "player"
      ? turnEnemyFrames[Math.min(resolutionActionIndex + 1, turnEnemyFrames.length - 1)]
      : turnEnemyFrames.length && !isResolvingTurn
        ? turnEnemyFrames[0]
        : c.enemies;
  const activeEnemy = visualEnemies.find((e) => e.id === target) || visualEnemies[0];
  const d = ENEMIES[activeEnemy.kind];
  const isBoss = Boolean(d.isBoss);
  const activeIntent = E.intent(activeEnemy, { combat: c });
  const enemyAnimation = turnPresentation === "enemy"
    ? activeIntent.animation || (activeIntent.damage ? "attack" : "special")
    : "idle";
  const shownPlayerAnimation =
    turnPresentation === "enemy" && c.block > 0 ? "defend" : activePlayerAnimation;
  const playerAnimation = playerAnimationSpec(shownPlayerAnimation);

  const grimoireSpells = ITEMS[s.equipment.grimoire.id].spells;

  const actions = [
    ["attack", getItemIcon(s.equipment.weapon.id), "Atak Bronią", ITEMS[s.equipment.weapon.id].description, "Spacja"],
    [grimoireSpells[0], getSpellIcon(grimoireSpells[0]), SPELLS[grimoireSpells[0]].name, SPELLS[grimoireSpells[0]].text, "1"],
    [grimoireSpells[1], getSpellIcon(grimoireSpells[1]), SPELLS[grimoireSpells[1]].name, SPELLS[grimoireSpells[1]].text, "2"],
    ["defend", getItemIcon(s.equipment.defense.id), "Obrona", ITEMS[s.equipment.defense.id].description, "B"],
    ["potion", "../img/icons/potions/healpot.png", "Mikstura Zdrowia", "Leczy 50% Max HP. Koszt: 1 PA, 1 ładunek. Raz na walkę.", "H"],
    ["meditate", "../img/icons/spells/meditation.png", "Medytacja", "Odzyskaj 2 Many. Koszt: 1 PA, 0 Many. Raz na turę.", "3"],
    ["end", "../img/icons/ui/sheet.png", "Zakończ Turę", "Oddaj inicjatywę potworowi i rozpocznij nową turę z 3 PA.", "Enter"],
  ];

  const p = E.preview(s, selected, target);

  return `
    <main class="blok-walki">
      <!-- Scena potwora z dyskretnym paskiem HP pod spodem -->
      <div class="arena-center-stage">
        ${
          visualEnemies.length > 1
            ? `
          <div style="display: flex; gap: 6px; margin-bottom: 2px;">
            ${visualEnemies
              .map(
                (e) => `
              <button type="button" class="retro-top-btn ${e.id === target ? "active" : ""}" data-target="${e.id}" ${e.hp <= 0 ? "disabled" : ""}>
                ${e.hp <= 0 ? "☠️" : "🎯"} ${esc(e.name)} (${e.hp} HP)
              </button>
            `,
              )
              .join("")}
          </div>
        `
            : ""
        }

        <div class="combatants-stage">
          <div class="player-actor ${turnPresentation === "enemy" && c.block > 0 ? "is-blocking-hit" : ""}">
            <div class="player-combat-sprite ${isResolvingTurn && shownPlayerAnimation !== "idle" ? "is-playing" : "is-idle"}"
                 style="${playerSpriteStyle(shownPlayerAnimation)}"
                 role="img" aria-label="Bohater: ${esc(playerAnimation.label)}"></div>
            <div class="combatant-name player-name">Wędrowiec · ${esc(playerAnimation.label)}</div>
          </div>

          <div class="enemy-actor">
            ${enemySpriteMarkup(activeEnemy, d, enemyAnimation, `${isBoss ? "is-boss" : ""} ${turnPresentation === "enemy" ? "enemy-preparing-attack" : ""}`)}
            <div class="combatant-name enemy-name">${esc(activeEnemy.name)}</div>
            <div class="enemy-hud-container">
              <div class="enemy-hp-track" data-tippy-text="Zdrowie potwora: ${activeEnemy.hp} / ${activeEnemy.maxHp} HP">
                <div class="enemy-hp-fill" style="width: ${Math.max(0, Math.min(100, (100 * activeEnemy.hp) / activeEnemy.maxHp))}%"></div>
              </div>

              <div class="enemy-status-chips">
                ${activeEnemy.armor ? `<span class="status-chip armor" data-tippy-text="Stały Pancerz: redukuje każde trafienie bezpośrednie o ${activeEnemy.armor}"><img src="../img/icons/shields/rare/shield_1.png" alt="Pancerz" />${activeEnemy.armor}</span>` : ""}
                ${activeEnemy.block ? `<span class="status-chip block" data-tippy-text="Aktywny Blok: pochłania do ${activeEnemy.block} nadchodzących obrażeń"><img src="../img/icons/ui/attack_block.png" alt="Blok" />${activeEnemy.block}</span>` : ""}
                ${activeEnemy.burn ? `<span class="status-chip burn" data-tippy-text="Podpalenie: zadaje ${activeEnemy.burn.damage} obrażeń na turę przez ${activeEnemy.burn.turns}t. Omija pancerz i blok!"><img src="../img/icons/spells/fireball.png" alt="Ogień" />${activeEnemy.burn.damage}/t</span>` : ""}
                ${activeEnemy.chill ? `<span class="status-chip chill" data-tippy-text="Chill: następny atak tego wroga zada o 30% mniej obrażeń"><img src="../img/icons/spells/splash.png" alt="Chill" />-30%</span>` : ""}
                ${activeEnemy.statuses?.aimed ? `<span class="status-chip aimed" data-tippy-text="Celowanie: następna Strzała Przebijająca ignoruje 50% Bloku gracza">🎯</span>` : ""}
                ${activeEnemy.statuses?.dodge ? `<span class="status-chip dodge" data-tippy-text="Zniknięcie: następne bezpośrednie trafienie zostanie uniknięte. Podpalenie nadal zadaje obrażenia.">🌑 1</span>` : ""}
                ${activeEnemy.statuses?.bell ? `<span class="status-chip bell" data-tippy-text="Tony Pustki: Requiem zada +6 obrażeń za każdy ton. Jedno bezpośrednie trafienie na turę usuwa 1 ton.">🔔 ${activeEnemy.statuses.bell}/2</span>` : ""}
                ${activeEnemy.statuses?.adaptType ? `<span class="status-chip adapt" data-tippy-text="Adaptacja: 35% redukcji obrażeń typu ${esc(activeEnemy.statuses.adaptType)}. Trafienie innym typem przełamuje ją i przeciąża Automat.">◈ ${esc(activeEnemy.statuses.adaptType)}</span>` : ""}
                ${activeEnemy.statuses?.stagger ? `<span class="status-chip stagger" data-tippy-text="Przeciążenie: następna akcja Automatu przepada.">💫</span>` : ""}
                ${activeEnemy.power ? `<span class="status-chip power" data-tippy-text="Wzmocnienie: następny atak zada o ${Math.round(activeEnemy.power * 100)}% więcej obrażeń">💀+${Math.round(activeEnemy.power * 100)}%</span>` : ""}
              </div>
            </div>
          </div>
        </div>

        ${actionFlash ? `<div class="turn-resolution-banner ${turnPresentation === "enemy" ? "active" : ""}" role="status">${esc(actionFlash)}</div>` : ""}

        <div class="turn-action-queue" aria-label="Kolejka akcji tej tury">
          <b>SEKWENCJA:</b>
          ${queuedTurnActions.length
            ? queuedTurnActions.map((action, index) => `<span class="queued-action ${index < resolutionActionIndex ? "done" : ""} ${index === resolutionActionIndex ? "active" : ""}">${index + 1}. ${esc(playerAnimationSpec(action.id).label)}</span>`).join("")
            : `<span class="queued-action empty">wybierz akcje</span>`}
        </div>
      </div>

      <!-- Wskaźnik obrony gracza w tej turze -->
      <div class="player-defense-ribbon" data-tippy-text="Twój Blok sumuje się i pochłania ciosy potwora. Zanika z początkiem twojej kolejnej tury.">
        <img src="../img/icons/ui/attack_block.png" style="width: 16px; height: 16px; object-fit: contain;" alt="Blok" />
        Twój Blok: <b>${c.block}</b>
        ${c.burn ? ` | <span style="color: #f97316; display: inline-flex; align-items: center; gap: 2px;"><img src="../img/icons/spells/fireball.png" style="width: 13px; height: 13px; vertical-align: middle;" alt="Ogień" />Podpalenie na tobie: ${c.burn.damage}/t (${c.burn.turns}t)</span>` : ""}
        ${c.riposte ? ` | <span style="color: #60a5fa; display: inline-flex; align-items: center; gap: 2px;"><img src="../img/icons/ui/attack_sword.png" style="width: 13px; height: 13px; vertical-align: middle;" alt="Miecz" />Kontratak: +${c.riposte} DMG</span>` : ""}
        ${c.defensePenalty ? ` | <span style="color: #c084fc;">🔮 Klątwa: następna Obrona −${c.defensePenalty} Bloku</span>` : ""}
        ${c.statuses?.heatedMark ? ` | <span style="color: #fb923c;">♨️ Rozgrzane Piętno: następne Rozpalone Kły +6 obrażeń</span>` : ""}
      </div>

      <!-- Czysty, okrągły hotbar akcji (.ataki) bez zaśmiecających napisów wewnątrz kółek -->
      <div class="ataki">
        ${actions
          .map(([id, iconSrc, name, desc, hotkey]) => {
            if (id === "end") {
              return `
                <div class="akcjawalka ${isResolvingTurn ? "disabled" : ""}" id="AkcjaKoniecTury" data-end
                     data-tippy-html="<b>Zakończ Turę [Enter]</b><br>Oddaj ruch przeciwnikowi i rozpocznij nową turę z 3 PA.">
                  <span class="action-hotkey-badge">[Enter]</span>
                  <img src="../img/icons/ui/sheet.png" class="akcjaobrazki" alt="Koniec Tury" />
                </div>
              `;
            }

            const a = E.actionInfo(s, id);
            const isSelected = selected === id;
            const isDisabled = Boolean(a.reason) || isResolvingTurn;
            const tipHtml = `
              <div class="tippy-tooltip-title"><img src="${iconSrc}" style="width: 18px; height: 18px; object-fit: contain;"> ${esc(name)} [${hotkey}]</div>
              <div class="tippy-tooltip-desc">${esc(desc)}</div>
              <div class="tippy-tooltip-hint">Koszt: <b>${a.ap} PA</b>${a.mana ? `, <b>${a.mana} Many</b>` : ""}${a.hp ? `, <b>${a.hp} HP</b>` : ""}${a.reason ? `<br><span style="color: #f87171;">⚠️ Niedostępne: ${a.reason}</span>` : ""}</div>
            `;

            return `
              <div class="akcjawalka ${isSelected ? "selected" : ""} ${isDisabled ? "disabled" : ""}"
                   data-action="${id}"
                   data-tippy-html="${esc(tipHtml)}">
                <span class="action-hotkey-badge">[${hotkey}]</span>
                <img src="${iconSrc}" class="akcjaobrazki" alt="${esc(name)}" />
                ${a.mana ? `<span class="action-cost-badge">${a.mana}M</span>` : ""}
              </div>
            `;
          })
          .join("")}
      </div>

      <!-- Kompaktowy pasek prognozy akcji -->
      <div class="forecast-box">
        <span class="forecast-header" id="forecast-label">🎯 PODGLĄD: ${esc(E.actionInfo(s, selected).name || selected)}</span>
        <div id="forecast-text">${esc(p.text)}</div>
      </div>

      <!-- Zwięzły dziennik bitwy -->
      <details class="combat-ledger-details">
        <summary>📜 Dziennik bitwy (${s.log.length} wpisów)</summary>
        <div class="combat-ledger-list">
          ${s.log.map((r) => `<div class="combat-ledger-row ${r.type}">${esc(r.text)}</div>`).join("")}
        </div>
      </details>
    </main>
  `;
}

function renderMap() {
  const currentFloor = CAMPAIGN.floorDefs[s.floor];
  const currentBoss = stageBoss();
  return `
    <main class="map-view-container">
      <div class="map-route-card">
        <h2 class="map-card-header">
          <img src="../img/icons/ui/attack_sword.png" style="width: 20px; height: 20px;" alt="Miecz" />
          STAGE ${esc(currentFloor.id)} · ${esc(currentFloor.name)}
        </h2>
        <p style="text-align: center; color: #94a3b8; font-size: 1.05rem; margin: 0;">
          Wybierz osiągalną komnatę. Na końcu piętra czeka ${esc(currentBoss.name)}. HP oraz ładunki przechodzą między walkami.
        </p>

        ${s.map
          .map((nodes, row) => `
            <div class="floor-row ${row === s.room ? "current-floor" : ""} ${row < s.room ? "completed-floor" : ""}">
              <span class="floor-row-title">KOMNATA ${row + 1}</span>
              <div class="floor-nodes-list">
                ${nodes
                  .map((n, i) => `
                    <button type="button" class="node-btn" data-room="${i}" ${row !== s.room || !s.reachable.includes(i) ? "disabled" : ""}
                            data-tippy-text="Komnata: ${getRoomName(n.type, s.floor)}">
                      <img src="${getRoomIcon(n.type, s.floor)}" class="node-icon-img" alt="${getRoomName(n.type, s.floor)}" />
                      <span>${getRoomName(n.type, s.floor)}</span>
                      ${s.visited.some((visit) => visit.floor === s.floor + 1 && visit.room === row + 1 && visit.index === i) ? " ✓" : ""}
                    </button>
                  `)
                  .join("")}
              </div>
            </div>
          `)
          .join("")}
      </div>

      ${
        !s.keystone
          ? `
        <div class="keystone-prompt-box">
          <h3 style="color: #ffd700; font-size: 1.35rem; margin-bottom: 2px;">
            ⭐ WYBIERZ KEYSTONE ASTROLOGII (1 NA WYPRAWĘ)
          </h3>
          <p style="color: #94a3b8; font-size: 1.05rem; margin-bottom: 4px;">Kształtuje reguły ekonomii 3 PA i synergie kamieni wsparcia.</p>
          <div class="keystones-options-grid">
            ${Object.entries(KEYSTONES)
              .map(
                ([id, k]) => `
                <div class="keystone-choice-card" data-key="${id}"
                     data-tippy-html="<b>${esc(k.name)} (${esc(k.path)})</b><br>${esc(k.text)}">
                  <div class="keystone-choice-title">
                    <img src="${getKeystoneIcon(id)}" alt="${esc(k.name)}" />
                    ${esc(k.name)}
                  </div>
                  <div class="keystone-choice-desc">${esc(k.text)}</div>
                  <button type="button" class="retro-top-btn" data-key="${id}" style="width: 100%; justify-content: center;">Przyjmij konstelację</button>
                </div>
              `,
              )
              .join("")}
          </div>
        </div>
      `
          : ""
      }
    </main>
  `;
}

function renderRooms() {
  if (s.phase === "reward") {
    return `
      <main class="map-view-container">
        <div class="room-dialog-box">
          <h2 class="room-dialog-title">
            <img src="../img/icons/ui/coins.png" style="width: 24px; height: 24px;" alt="Puchar" />
            ZWYCIĘSTWO! WYBIERZ NAGRODĘ
          </h2>
          <p class="room-dialog-desc">Wybierz jeden rynsztunek lub kamień wsparcia do swojego plecaka:</p>
          <div class="room-options-grid">
            ${s.reward
              .map((r, i) => {
                if (!r) return "";
                const isGem = r.type === "gem";
                const data = isGem ? GEMS[r.id] : ITEMS[r.id];
                const iconSrc = isGem
                  ? getGemIcon(r.id)
                  : getItemIcon(r.id);

                return `
                  <button type="button" class="room-choice-card" data-reward="${i}"
                          data-tippy-text="Kliknij, aby dodać ${data.name} do ekwipunku">
                    <img src="${iconSrc}" class="choice-icon-img" alt="${esc(data.name)}" />
                    <b style="color: #ffd700;">${isGem ? "💎 " : ""}${esc(data.name)}</b>
                    <small style="color: #cbd5e1;">${esc(data.text || data.description)}</small>
                    ${r.affix ? `<span style="color: #67e8f9; font-size: 0.9em;">✦ ${esc(AFFIXES[r.affix].name)}</span>` : ""}
                  </button>
                `;
              })
              .join("")}
          </div>
          <div>
            <button type="button" class="retro-top-btn" data-reward="-1">
              <img src="../img/icons/ui/attack_sword.png" class="btn-pixel-icon" alt="" />
              Pomiń nagrodę ➔
            </button>
          </div>
        </div>
      </main>
    `;
  }

  if (s.phase === "camp") {
    return `
      <main class="map-view-container">
        <div class="room-dialog-box">
          <h2 class="room-dialog-title">
            <img src="../img/icons/potions/healpot.png" style="width: 24px; height: 24px;" alt="Ognisko" />
            OBOZOWISKO W GŁĘBINACH
          </h2>
          <p class="room-dialog-desc">Blask ogniska daje wytchnienie. Wybierz dokładnie jedną korzyść:</p>
          <div class="room-options-grid">
            <button type="button" class="room-choice-card" data-choice="heal"
                    data-tippy-text="Natychmiast ulecz +25 Punktów Życia">
              <img src="../img/icons/ui/heart.png" class="choice-icon-img" alt="Leczenie" />
              <b style="color: #ef4444;">Opatrz Rany</b>
              <small>Odzyskaj +25 Zdrowia (HP)</small>
            </button>
            <button type="button" class="room-choice-card" data-choice="charge" ${s.charges >= 2 ? "disabled" : ""}
                    data-tippy-text="Odnawia 1 ładunek mikstury zdrowia (maksymalnie 2)">
              <img src="../img/icons/potions/healpot.png" class="choice-icon-img" alt="Mikstura" />
              <b style="color: #22c55e;">Napełnij Miksturę</b>
              <small>Odnów 1 ładunek w pasie (${s.charges}/2)</small>
            </button>
            <button type="button" class="room-choice-card" data-choice="gem"
                    data-tippy-text="Przeszukaj ruiny w poszukiwaniu rzadkiego kamienia wsparcia">
              <img src="../img/icons/ui/spark_chaos.png" class="choice-icon-img" alt="Gem" />
              <b style="color: #a855f7;">Wydobądź Kamień</b>
              <small>Zdobądź losowy Kamień Wsparcia</small>
            </button>
          </div>
        </div>
      </main>
    `;
  }

  if (s.phase === "event") {
    return `
      <main class="map-view-container">
        <div class="room-dialog-box">
          <h2 class="room-dialog-title">
            <img src="../img/icons/spells/blood_magic.png" style="width: 24px; height: 24px;" alt="Krew" />
            KRWAWY OŁTARZ PRADAWNYCH
          </h2>
          <p class="room-dialog-desc">Mroczny monolit żąda ofiary z twojej krwi w zamian za pradawne trofeum.</p>
          <div class="room-options-grid">
            <button type="button" class="room-choice-card" data-choice="risk" ${s.hp <= 12 ? "disabled" : ""}
                    data-tippy-text="Oddaj 12 HP w zamian za potężny przedmiot lub kamień wsparcia">
              <img src="../img/icons/spells/blood_magic.png" class="choice-icon-img" alt="Ofiara" />
              <b style="color: #ef4444;">Złóż Ofiarę (-12 HP)</b>
              <small>Oddaj krew w zamian za rzadki rynsztunek</small>
            </button>
            <button type="button" class="room-choice-card" data-choice="gold"
                    data-tippy-text="Zachowaj zdrowie i bezpiecznie zbierz złoto">
              <img src="../img/icons/ui/coins.png" class="choice-icon-img" alt="Złoto" />
              <b style="color: #ffd700;">Przeszukaj Otoczenie</b>
              <small>Bezpiecznie zabierz ze skrzyń +15 Yangów</small>
            </button>
          </div>
        </div>
      </main>
    `;
  }

  if (s.phase === "shop") {
    return `
      <main class="map-view-container">
        <div class="room-dialog-box">
          <h2 class="room-dialog-title">
            <img src="../img/icons/ui/shop.png" style="width: 24px; height: 24px;" alt="Sklep" />
            KRAMIK WĘDROWNEGO KUPCA
          </h2>
          <p class="room-dialog-desc">„Kupujesz za złoto, płacisz życiem...” (Posiadasz: <b>${s.gold} Yangów</b>)</p>
          <div class="room-options-grid">
            ${s.shop
              .map((r, i) => {
                if (!r) return '<div class="room-choice-card disabled">Wykupione</div>';
                const isGem = r.type === "gem";
                const data = isGem ? GEMS[r.id] : ITEMS[r.id];
                const iconSrc = isGem
                  ? getGemIcon(r.id)
                  : getItemIcon(r.id);
                const canAfford = s.gold >= 35;

                return `
                  <button type="button" class="room-choice-card" data-buy="${i}" ${!canAfford ? "disabled" : ""}
                          data-tippy-text="${canAfford ? "Kup ten przedmiot za 35 Yangów" : "Za mało Yangów (wymagane 35)"}">
                    <img src="${iconSrc}" class="choice-icon-img" alt="${esc(data.name)}" />
                    <b style="color: #ffd700;">${esc(data.name)}</b>
                    <small style="color: #cbd5e1;">${esc(data.text || data.description)}</small>
                    <span style="color: ${canAfford ? "#ffd700" : "#ef4444"}; font-weight: bold; margin-top: 2px;">Kup: 35 Yangów</span>
                  </button>
                `;
              })
              .join("")}
          </div>
          <div style="display: flex; justify-content: center; gap: 10px; margin-top: 6px;">
            <button type="button" class="retro-top-btn" data-choice="charge" ${s.gold < 30 || s.charges >= 2 || s.shopChargeBought ? "disabled" : ""}
                    data-tippy-text="Kup odnowienie mikstury zdrowia za 30 Yangów">
              <img src="../img/icons/potions/healpot.png" class="btn-pixel-icon" alt="Mikstura" />
              Napełnij Miksturę (30 Yangów)
            </button>
            <button type="button" class="retro-top-btn" data-choice="leave"
                    data-tippy-text="Opuść kram i ruszaj w dalszą drogę">
              <img src="../img/icons/ui/attack_sword.png" class="btn-pixel-icon" alt="" />
              Ruszaj w Dalszą Drogę ➔
            </button>
          </div>
        </div>
      </main>
    `;
  }

  // Won / Dead
  const won = s.phase === "won";
  return `
    <main class="map-view-container">
      <div class="room-dialog-box" style="border-color: ${won ? "#ffd700" : "#ef4444"};">
        <h2 class="room-dialog-title" style="color: ${won ? "#ffd700" : "#ef4444"};">
          ${won ? "👑 WYPRAWA ZAKOŃCZONA SUKCESEM!" : "☠️ ZGINĄŁEŚ W MROKU KATAKUMB"}
        </h2>
        <p class="room-dialog-desc">
          ${
            won
              ? "Pokonałeś Króla Szkieletów, Magmowego Kolosa, Cienistego Gargulca oraz Ignisa w systemie 3 Punktów Akcji. Prototyp Aktu I został ukończony."
              : "Twoje serce przestało bić. W nowej wyprawie wylosujesz inną mapę, odmienne gemy i keystone. Spróbuj ponownie!"
          }
        </p>
        <div style="margin-top: 8px;">
          <button type="button" class="retro-top-btn" data-new style="font-size: 1.35rem; padding: 6px 16px;">
            <img src="../img/icons/ui/anvil.png" class="btn-pixel-icon" alt="" />
            Rozpocznij Nową Wyprawę
          </button>
        </div>
      </div>
    </main>
  `;
}

function renderPrawo3() {
  const locked = s.phase === "combat" || s.phase === "dead";
  const slots = [
    { key: "weapon", name: "Broń", id: "slot-weapon" },
    { key: "defense", name: "Obrona", id: "slot-defense" },
    { key: "grimoire", name: "Grimuar", id: "slot-grimoire" },
    { key: "belt", name: "Pas", id: "slot-belt" },
  ];

  return `
    <div id="prawo3">
      <div class="Ubrane" data-tippy-text="Aktualnie założony rynsztunek bohatera. Przeciągnij przedmiot z plecaka, aby go założyć!">
        ${slots
          .map(({ key, name, id }) => {
            const item = s.equipment[key];
            const data = ITEMS[item.id];
            const iconSrc = getItemIcon(item.id);
            const hasGem = Boolean(item.gem);
            const gemData = hasGem ? GEMS[item.gem] : null;
            const tooltipHtml = itemTooltipHtml(item, true);

            return `
              <div class="sloty-wrapper">
                <span class="slot-label">${name}</span>
                <div class="sloty" id="${id}" data-eq-slot="${key}" data-tippy-html="${esc(tooltipHtml)}">
                  ${iconSrc ? `<img src="${iconSrc}" class="slot-item-icon" alt="${esc(data.name)}" />` : ""}
                </div>

                <!-- Intuicyjny pasek gniazda na gem z opcją włożenia/wyjęcia -->
                <div class="slot-gem-bar">
                  ${
                    hasGem
                      ? `
                    <div class="socketed-gem-chip" data-unsocket="${key}"
                         data-tippy-html="Osadzony gem: <b>${esc(gemData.name)}</b><br>${esc(gemData.text)}<br><span style='color: #f87171;'>${locked ? "Zablokowane w walce" : "Kliknij, aby wyjąć kamień"}</span>">
                      <img src="${getGemIcon(item.gem)}" class="socketed-gem-icon" alt="Gem" />
                      <span>${esc(gemData.name)}</span>
                      ${!locked ? '<span class="socket-remove-x">✕</span>' : ""}
                    </div>
                  `
                      : `
                    <div class="empty-gem-socket-btn" data-open-socket-picker="${key}"
                         data-tippy-html="Puste gniazdo wsparcia.<br>${locked ? "Zablokowane w walce" : "Kliknij, aby wybrać kamień z plecaka, lub upuść gem tutaj."}">
                      <img src="../img/icons/ui/spark_chaos.png" class="gem-socket-icon" alt="" />
                      + Włóż Gem
                    </div>
                  `
                  }
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    </div>
  `;
}

function renderDol1() {
  return `
    <div class="dol1">
      <div class="fabulanapisy">
        <h2 id="fabulanapis">${esc(getStoryLore())}</h2>
      </div>
    </div>
  `;
}

function renderDol2() {
  const locked = s.phase === "combat" || s.phase === "dead";
  const weaponDamage = ITEMS[s.equipment.weapon.id]?.damage || 0;

  // 10 slotów plecaka (2 rzędy po 5)
  const slotsHtml = [];
  for (let i = 0; i < 10; i++) {
    const it = s.inventory[i];
    if (it) {
      const d = ITEMS[it.id];
      const iconSrc = getItemIcon(it.id);
      const tipHtml = itemTooltipHtml(it, false);

      slotsHtml.push(`
        <div class="inventory-slots" id="inventory-slot${i}" data-inv-slot="${i}">
          <div class="inv-item" draggable="${!locked}" data-inv-index="${i}" data-slot-type="${d.slot}"
               data-tippy-html="${esc(tipHtml)}">
            <img src="${iconSrc}" class="inv-item-icon" alt="${esc(d.name)}" />
            ${it.affix ? `<span class="affix-indicator" title="Afiks">✦</span>` : ""}
            ${it.gem ? `<span class="gem-indicator" title="Włożony gem">💠</span>` : ""}
          </div>
        </div>
      `);
    } else {
      slotsHtml.push(`
        <div class="inventory-slots" id="inventory-slot${i}" data-inv-slot="${i}" data-tippy-text="Pusty slot w plecaku"></div>
      `);
    }
  }

  return `
    <div class="dol2">
      <!-- Pasek stanu gracza -->
      <div class="fight-grid" style="margin-bottom: 1px;">
        <img src="../img/icons/ui/heart.png" class="obrazkistats" alt="HP" />
        <span class="hp1">${s.hp} / ${s.maxHp}</span>
        <img src="../img/icons/ui/attack_sword.png" class="obrazkistats" alt="Atak" />
        <span class="atak1">${weaponDamage} DMG</span>
      </div>

      <!-- 10 Klasycznych Slotów Plecaka z Przeciąganiem Drag & Drop -->
      <div class="inventory">
        ${slotsHtml.join("")}
      </div>

      <!-- Półka z wolnymi Kamieniami Wsparcia w plecaku -->
      ${
        s.gems.length > 0
          ? `
        <div class="gem-shelf">
          <span class="gem-shelf-label">💎 Gemy:</span>
          ${s.gems
            .map((id, idx) => {
              const tipHtml = gemTooltipHtml(id);
              return `
                <div class="gem-bag-slot" draggable="${!locked}" data-gem-index="${idx}" data-gem-id="${id}"
                     data-tippy-html="${esc(tipHtml)}">
                  <img src="${getGemIcon(id)}" alt="${esc(GEMS[id].name)}" />
                </div>
              `;
            })
            .join("")}
        </div>
      `
          : ""
      }
    </div>
  `;
}

function renderDol3() {
  const canUsePotion = s.phase === "combat" && s.charges > 0 && !s.combat?.used?.includes("potion");

  return `
    <div class="dol3">
      <!-- Duża ikona mikstury leczącej z ładunkami -->
      <div class="ikonki healthpotion ${!canUsePotion && s.phase === "combat" ? "disabled" : ""}"
           id="quick-potion-btn"
           data-tippy-text="Mikstura Zdrowia: Leczy 50% Max HP. Koszt: 1 PA, 1 ładunek w pasie. Klawisz: H. Pozostało ładunków: ${s.charges}/2">
        <img src="../img/icons/potions/healpot.png" alt="Mikstura Zdrowia" />
        <span class="potion-charges-pill">${s.charges}/2</span>
      </div>

      <!-- Pasek szybkich skrótów -->
      <div class="flexicons">
        <div class="ikonki" id="quick-mute" data-tippy-text="Wycisz / Włącz dźwięki w grze">
          <img src="../img/mute.svg" alt="Audio" />
        </div>
        <div class="ikonki" id="quick-new" data-tippy-text="Resetuj wyprawę i zacznij nową">
          <img src="../img/icons/ui/anvil.png" alt="Restart" />
        </div>
      </div>
    </div>
  `;
}

/* ==========================================================================
   GŁÓWNY RENDER I INTEGRACJA SIATKI
   ========================================================================== */

function render() {
  const grid = $("#game-grid");
  if (!grid) return;

  if (s.phase !== "combat") {
    queuedTurnActions = [];
    turnEnemyFrames = [];
    resolutionActionIndex = -1;
    activePlayerAnimation = s.phase === "dead" ? "defeat" : "idle";
  }

  const floorTheme = CAMPAIGN.floorDefs[Math.min(s.floor, CAMPAIGN.floors - 1)];
  document.body.style.setProperty("--stage-bg", `url("${floorTheme.background}")`);
  document.body.style.setProperty("--stage-accent", floorTheme.accent);
  document.body.dataset.stage = floorTheme.id;

  grid.innerHTML = `
    ${renderGora1()}
    ${renderGora2()}
    ${renderGora3()}
    ${renderLewo1()}
    ${s.phase === "combat" ? renderCombatArena() : s.phase === "map" ? renderMap() : renderRooms()}
    ${renderPrawo3()}
    ${renderDol1()}
    ${renderDol2()}
    ${renderDol3()}
  `;

  attachDragAndDropHandlers();
  initTooltips();
  persist();
}

/* ==========================================================================
   OBSŁUGA PRZECIĄGANIA I UPUSZCZANIA (DRAG & DROP)
   ========================================================================== */

function attachDragAndDropHandlers() {
  if (s.phase === "combat" || s.phase === "dead") return;

  // 1. Elementy z plecaka
  $$(".inv-item").forEach((el) => {
    el.addEventListener("dragstart", (e) => {
      const index = Number(el.dataset.invIndex);
      const slotType = el.dataset.slotType;
      draggedData = { source: "inventory", index, slotType };

      try {
        e.dataTransfer.setData("text/plain", JSON.stringify(draggedData));
        e.dataTransfer.effectAllowed = "move";
      } catch {}

      el.classList.add("is-dragging");

      // Podświetl pasujący slot w .Ubrane
      $$(".sloty").forEach((slotEl) => {
        if (slotEl.dataset.eqSlot === slotType) {
          slotEl.classList.add("valid-drop-target");
        }
      });
    });

    el.addEventListener("dragend", () => {
      el.classList.remove("is-dragging");
      clearDropHighlights();
      draggedData = null;
    });
  });

  // 2. Gemy z półki w plecaku
  $$(".gem-bag-slot").forEach((el) => {
    el.addEventListener("dragstart", (e) => {
      const index = Number(el.dataset.gemIndex);
      const gemId = el.dataset.gemId;
      const validSlots = GEMS[gemId]?.slots || [];
      draggedData = { source: "gem", index, gemId, validSlots };

      try {
        e.dataTransfer.setData("text/plain", JSON.stringify(draggedData));
        e.dataTransfer.effectAllowed = "move";
      } catch {}

      el.classList.add("is-dragging");

      // Podświetl pasujące sloty w .Ubrane
      $$(".sloty").forEach((slotEl) => {
        if (validSlots.includes(slotEl.dataset.eqSlot)) {
          slotEl.classList.add("valid-drop-target");
        }
      });
    });

    el.addEventListener("dragend", () => {
      el.classList.remove("is-dragging");
      clearDropHighlights();
      draggedData = null;
    });
  });

  // 3. Sloty w .Ubrane jako cele upuszczenia
  $$(".sloty").forEach((slotEl) => {
    slotEl.addEventListener("dragover", (e) => {
      if (!draggedData) return;
      const targetSlot = slotEl.dataset.eqSlot;

      let isValid = false;
      if (draggedData.source === "inventory" && draggedData.slotType === targetSlot) {
        isValid = true;
      } else if (draggedData.source === "gem" && draggedData.validSlots.includes(targetSlot)) {
        isValid = true;
      }

      if (isValid) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        slotEl.classList.add("drag-over");
      }
    });

    slotEl.addEventListener("dragleave", () => {
      slotEl.classList.remove("drag-over");
    });

    slotEl.addEventListener("drop", (e) => {
      e.preventDefault();
      slotEl.classList.remove("drag-over");
      if (!draggedData) return;

      const targetSlot = slotEl.dataset.eqSlot;

      if (draggedData.source === "inventory" && draggedData.slotType === targetSlot) {
        playSound("equip");
        E.equip(s, draggedData.index);
        notify("Założono przedmiot!");
        render();
      } else if (draggedData.source === "gem" && draggedData.validSlots.includes(targetSlot)) {
        playSound("equip");
        E.socket(s, targetSlot, draggedData.index);
        notify(`Osadzono Kamień Wsparcia w ${SLOT_NAMES[targetSlot]}!`);
        render();
      }

      clearDropHighlights();
      draggedData = null;
    });
  });
}

function clearDropHighlights() {
  $$(".sloty").forEach((slotEl) => {
    slotEl.classList.remove("valid-drop-target", "drag-over");
  });
}

/* ==========================================================================
   GLOBALNE INTERAKCJE KLIKNIĘĆ I KONTROLERÓW
   ========================================================================== */

document.addEventListener("mouseover", (e) => {
  const b = e.target.closest("[data-action]");
  if (b && s.phase === "combat") {
    selected = b.dataset.action;
    const p = E.preview(s, selected, target);
    const forecastText = $("#forecast-text");
    const forecastLabel = $("#forecast-label");
    if (forecastText) forecastText.textContent = p.text;
    if (forecastLabel) {
      const a = E.actionInfo(s, selected);
      forecastLabel.textContent = "🎯 PODGLĄD: " + (a.name || selected);
    }
  }
});

document.addEventListener("click", (e) => {
  // 1. Zmiana celu w walce
  if (s.phase === "combat") {
    if (isResolvingTurn) return;
    const enemyBtn = e.target.closest("[data-target]");
    if (enemyBtn) {
      target = Number(enemyBtn.dataset.target);
      render();
      return;
    }

    // Wykonanie akcji walki
    const actionBtn = e.target.closest("[data-action]");
    if (actionBtn) {
      const actId = actionBtn.dataset.action;
      selected = actId;

      try {
        const beforeEvent = s.eventId || 0;
        const enemiesBefore = snapshotEnemies(s.combat.enemies);
        const success = E.act(s, actId, target, { deferEnemyTurn: true });
        const playerEvents = success
          ? s.log
              .filter((entry) => entry.id > beforeEvent)
              .reverse()
              .map((entry) => entry.text)
              .join(" ")
          : "";
        if (!success) {
          notify("Brak zasobów lub limit akcji w tej turze!");
        } else if (s.phase === "combat") {
          if (!queuedTurnActions.length) turnEnemyFrames = [enemiesBefore];
          queuedTurnActions.push({
            id: actId,
            text: playerEvents || playerAnimationSpec(actId).label,
          });
          turnEnemyFrames.push(snapshotEnemies(s.combat.enemies));
        }
        if (success && s.phase === "combat" && s.combat.awaitingEnemies) {
          scheduleEnemyTurn(playerEvents);
          return;
        } else if (success && s.phase === "combat") {
          actionFlash = `SEKWENCJA ${queuedTurnActions.length}/3 — ${playerAnimationSpec(actId).label} czeka na wykonanie.`;
          render();
          return;
        }
      } catch (err) {
        notify(err.message);
      }
      render();
      return;
    }

    // Zakończenie tury
    if (e.target.closest("[data-end]")) {
      playSound("defend");
      if (E.queueEndTurn(s)) scheduleEnemyTurn("Kończysz turę i przygotowujesz się na odpowiedź przeciwników.");
      return;
    }
  }

  // 2. Wejście do komnaty na mapie lochu
  if (s.phase === "map") {
    const roomBtn = e.target.closest("[data-room]");
    if (roomBtn) {
      const roomIdx = Number(roomBtn.dataset.room);
      playSound("equip");
      E.enter(s, roomIdx);
      render();
      return;
    }

    const keyBtn = e.target.closest("[data-key]");
    if (keyBtn) {
      playSound("equip");
      E.chooseKeystone(s, keyBtn.dataset.key);
      notify("Przyjęto konstelację!");
      render();
      return;
    }
  }

  // 3. Zbieranie nagrody
  if (s.phase === "reward") {
    const rewardBtn = e.target.closest("[data-reward]");
    if (rewardBtn) {
      playSound("coins");
      E.claim(s, Number(rewardBtn.dataset.reward));
      render();
      return;
    }
  }

  // 4. Wybory w Obozowisku
  if (s.phase === "camp") {
    const choiceBtn = e.target.closest("[data-choice]");
    if (choiceBtn) {
      playSound("potion");
      E.roomAction(s, choiceBtn.dataset.choice);
      render();
      return;
    }
  }

  // 5. Wybory przy Krwawym Ołtarzu
  if (s.phase === "event") {
    const choiceBtn = e.target.closest("[data-choice]");
    if (choiceBtn) {
      playSound("attack");
      E.roomAction(s, choiceBtn.dataset.choice);
      render();
      return;
    }
  }

  // 6. Zakupy u Kupca
  if (s.phase === "shop") {
    const buyBtn = e.target.closest("[data-buy]");
    if (buyBtn) {
      playSound("coins");
      const success = E.roomAction(s, Number(buyBtn.dataset.buy));
      if (!success) notify("Za mało Yangów!");
      render();
      return;
    }

    const choiceBtn = e.target.closest("[data-choice]");
    if (choiceBtn) {
      if (choiceBtn.dataset.choice === "charge") {
        playSound("potion");
        const success = E.roomAction(s, "charge");
        if (!success) notify("Za mało Yangów lub pas jest pełny!");
      } else {
        playSound("equip");
        E.roomAction(s, "leave");
      }
      render();
      return;
    }
  }

  // 7. Nowa gra po wygranej / przegranej
  if (s.phase === "won" || s.phase === "dead") {
    if (e.target.closest("[data-new]")) {
      s = E.newRun();
      render();
      return;
    }
  }

  // 8. Kliknięcie "+ Włóż Gem" pod slotem wyposażenia
  const openSocketBtn = e.target.closest("[data-open-socket-picker]");
  if (openSocketBtn && s.phase !== "combat" && s.phase !== "dead") {
    const targetSlot = openSocketBtn.dataset.openSocketPicker;
    // Znajdź kompatybilne gemy w plecaku
    const compatibleIdx = s.gems.findIndex((gId) => GEMS[gId]?.slots?.includes(targetSlot));
    if (compatibleIdx !== -1) {
      const gemId = s.gems[compatibleIdx];
      playSound("equip");
      E.socket(s, targetSlot, compatibleIdx);
      notify(`Osadzono ${GEMS[gemId].name} w ${SLOT_NAMES[targetSlot]}!`);
      render();
    } else {
      notify(`Brak w plecaku kamienia pasującego do ${SLOT_NAMES[targetSlot]}!`);
    }
    return;
  }

  // 9. Wyjmowanie kamienia ze slotu rynsztunku (kliknięcie w chip gemu lub ✕)
  const unsocketBtn = e.target.closest("[data-unsocket]");
  if (unsocketBtn && s.phase !== "combat" && s.phase !== "dead") {
    playSound("equip");
    E.unsocket(s, unsocketBtn.dataset.unsocket);
    notify("Wyjęto Kamień Wsparcia z gniazda.");
    render();
    return;
  }

  // 10. Kliknięcie gemu na półce w plecaku (automatyczne osadzenie w pierwszym pasującym gnieździe)
  const gemBagEl = e.target.closest(".gem-bag-slot");
  if (gemBagEl && s.phase !== "combat" && s.phase !== "dead") {
    const index = Number(gemBagEl.dataset.gemIndex);
    const gemId = gemBagEl.dataset.gemId;
    const validSlots = GEMS[gemId]?.slots || [];
    const availableSlot = validSlots.find((sl) => !s.equipment[sl]?.gem);

    if (availableSlot) {
      playSound("equip");
      E.socket(s, availableSlot, index);
      notify(`Osadzono ${GEMS[gemId].name} w ${SLOT_NAMES[availableSlot]}!`);
      render();
    } else {
      notify("Brak pustego pasującego gniazda! Wyjmij najpierw stary gem ze slotu.");
    }
    return;
  }

  // 11. Kliknięcie przedmiotu w plecaku poza walką (szybkie zakładanie / alternatywa dla drag-and-drop)
  const invItemEl = e.target.closest(".inv-item");
  if (invItemEl && s.phase !== "combat" && s.phase !== "dead") {
    const index = Number(invItemEl.dataset.invIndex);
    playSound("equip");
    E.equip(s, index);
    notify("Założono przedmiot!");
    render();
    return;
  }

  // 12. Szybki przycisk mikstury w dol3
  if (e.target.closest("#quick-potion-btn")) {
    if (s.phase === "combat") {
      const btn = $('[data-action="potion"]');
      if (btn && !btn.classList.contains("disabled")) {
        btn.click();
      } else {
        notify("Mikstura niedostępna w tej turze!");
      }
    } else {
      notify(`Posiadasz ${s.charges} ładunków mikstury. Możesz użyć w walce lub odnowić w Obozie.`);
    }
    return;
  }

  // 13. Przełączniki dźwięku i nowej gry
  if (e.target.closest("#toggle-audio") || e.target.closest("#quick-mute")) {
    audioMuted = !audioMuted;
    localStorage.setItem("rpg-sound-muted", String(audioMuted));
    notify(audioMuted ? "Dźwięki wyciszone" : "Dźwięki włączone");
    render();
    return;
  }

  if (e.target.closest("#new-run") || e.target.closest("#quick-new")) {
    if (confirm("Czy na pewno chcesz zresetować wyprawę i rozpocząć nową?")) {
      s = E.newRun();
      resolutionToken++;
      flashToken++;
      isResolvingTurn = false;
      actionFlash = "";
      turnPresentation = "idle";
      render();
    }
    return;
  }
});

/* ==========================================================================
   SKRÓTY KLAWIATUROWE W WALCE (Spacja, 1, 2, B, H, 3, Enter)
   ========================================================================== */

window.addEventListener("keydown", (e) => {
  if (s.phase !== "combat" || !s.combat) return;

  if (e.code === "Space") {
    e.preventDefault();
    const btn = $('[data-action="attack"]');
    if (btn && !btn.classList.contains("disabled")) btn.click();
  } else if (e.key === "b" || e.key === "B") {
    e.preventDefault();
    const btn = $('[data-action="defend"]');
    if (btn && !btn.classList.contains("disabled")) btn.click();
  } else if (e.key === "1") {
    e.preventDefault();
    const spells = ITEMS[s.equipment.grimoire.id]?.spells || [];
    if (spells[0]) {
      const btn = $(`[data-action="${spells[0]}"]`);
      if (btn && !btn.classList.contains("disabled")) btn.click();
    }
  } else if (e.key === "2") {
    e.preventDefault();
    const spells = ITEMS[s.equipment.grimoire.id]?.spells || [];
    if (spells[1]) {
      const btn = $(`[data-action="${spells[1]}"]`);
      if (btn && !btn.classList.contains("disabled")) btn.click();
    }
  } else if (e.key === "3") {
    e.preventDefault();
    const btn = $('[data-action="meditate"]');
    if (btn && !btn.classList.contains("disabled")) btn.click();
  } else if (e.key === "h" || e.key === "H") {
    e.preventDefault();
    const btn = $('[data-action="potion"]');
    if (btn && !btn.classList.contains("disabled")) btn.click();
  } else if (e.key === "Enter") {
    e.preventDefault();
    const btn = $("[data-end]");
    if (btn) btn.click();
  }
});

// Pierwsze uruchomienie
render();
if (s.phase === "combat" && s.combat?.awaitingEnemies) {
  scheduleEnemyTurn("Wznowiono oczekującą odpowiedź przeciwników.");
}
