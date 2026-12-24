//TODO DODAC SPELLE DALEJ
//const { followCursor } = require("tippy.js");
//const { default: tippy } = require("tippy.js")
//const Flatted = require("flatted");
//const Flatted = require("flatted");
//const Flatted = require("flatted");
//constFlatted = require("flatted");
// Keep tooltips above modal layers and inside the visible viewport. A fixed
// Popper strategy prevents transformed or scrolling modals from shifting them.
if (typeof tippy === "function" && tippy.setDefaultProps) {
  tippy.setDefaultProps({
    zIndex: 20050,
    appendTo: () => document.body,
    maxWidth: 460,
    popperOptions: {
      strategy: "fixed",
      modifiers: [
        {
          name: "flip",
          options: {
            fallbackPlacements: ["top", "bottom", "right", "left"],
            padding: 12,
          },
        },
        {
          name: "preventOverflow",
          options: {
            boundary: "viewport",
            rootBoundary: "viewport",
            padding: 12,
            altAxis: true,
            tether: true,
          },
        },
      ],
    },
  });
}
window.addEventListener("contextmenu", (e) => e.preventDefault());
let fightlock = false;
let muted = false;
let firstplayer = false;
let stage = [1, 1];
let nroffight = 1;
let level = 1;
let freepoints = 5;
let bossloot = false;
let RP = false;
let spendedonhealth = Number(0);
let isDraggingItem = false;
let isAttacking = false;
let isCombatResolving = false;
let turnsbeforepotion = 0;
let playerPotionBelt = [null, null];
let gold = {
  display: document.querySelector(".goldamount"),
  amount: Number(0),
};
let mods = {
  buffmoddmg: 1,
  enemymodhp: 1,
  enemymodatak: 1,
  eqmod: stage[1] / 10,
  RecalculateMods: () => {
    let calc;
    stage[0] === 1 ? (calc = 0) : (calc = (stage[0] - 1) * 10);
    mods.eqmod = (calc + stage[1]) / 10;
    mods.enemymodhp = (calc + stage[1]) * 45;
    mods.enemymodatak = (calc + stage[1]) * 6;
  },
};
let bossesbeaten = {
  First: false,
  Second: false,
  Third: false,
  Fourth: false,
  Fifth: false,
};
const freepointsdisplay = document.querySelector(".wolnepkt");
const activebuffs = document.querySelector(".activebuffs");
document.querySelector(".mutebutton").addEventListener("click", muteAudio);
const bazowestatystyki = document.querySelectorAll(".statynr");
const dodajstatystyki = document.querySelectorAll(".addpoint");
const RefreshShop = document.querySelector(".refreshshopwrapper");
const RefreshShopButton = document.querySelector(".odswiezsklep");
const goldsound = document.querySelector(".goldsound");
const goldsound2 = document.querySelector(".goldsound2");
let itemicons = document.querySelectorAll(".sklepitem");
let magia = 5;
let astrologia = 5;
let enemiesarray = [
  "img/enemies/animated/soldier_idle.png",
  "img/enemies/animated/orc_idle.png",
  "img/enemies/animated/demon_idle.png",
  "img/enemies/animated/blood_monster_idle.png"
];
function ChooseARandomEnemie() {
  let rand = generateRandomNumber(0, enemiesarray.length - 1);
  return enemiesarray[rand];
}

const ENEMY_ARCHETYPES = {
  tank: {
    id: "tank",
    name: "Strażnik",
    badgeText: "🛡️ Strażnik [Tank]",
    badgeBg: "#2c3e50",
    color: "#5dade2",
    hpMultiplier: 1.6,
    attackMultiplier: 0.85,
    armorReduction: 0.20,
    sound: "img/audio/shield_block.ogg",
    sprites: [
      "img/enemies/animated/soldier_idle.png"
    ],
    attackSprite: "img/enemies/animated/soldier_attack.png",
    hurtSprite: "img/enemies/animated/soldier_hurt.png",
    titles: ["Żelazny Strażnik", "Ciężki Żołnierz", "Gwardzista Podziemi", "Królewski Obrońca"],
    traits: [
      "❤️ +60% Maksymalnego HP",
      "🛡️ Twardy Pancerz (-20% dmg gracza)",
      "⚔️ Zmniejszony atak fizyczny"
    ],
    description: "Ciężki pancerz pochłania 20% obrażeń fizycznych gracza."
  },
  mage: {
    id: "mage",
    name: "Mag Cienia",
    badgeText: "🔮 Mag [Guślarz]",
    badgeBg: "#4a235a",
    color: "#bb8fce",
    hpMultiplier: 0.8,
    attackMultiplier: 1.25,
    armorReduction: 0,
    magicAttack: true,
    burnChance: 0.35,
    sound: "img/Monster3.mp3",
    sprites: [
      "img/enemies/animated/demon_idle.png"
    ],
    attackSprite: "img/enemies/animated/demon_attack.png",
    hurtSprite: "img/enemies/animated/demon_hurt.png",
    titles: ["Piekielny Demon", "Demon Ognia", "Płomienny Bies", "Czarnoksiężnik Piekieł"],
    traits: [
      "🔮 Zadaje potężne obrażenia magiczne",
      "🔥 35% szans na podpalenie gracza",
      "💀 Niskie zdrowie (-20% HP)"
    ],
    description: "Atakuje niszczycielską magią i podpala gracza."
  },
  rogue: {
    id: "rogue",
    name: "Skrytobójca",
    badgeText: "🗡️ Asasyn [Łotrzyk]",
    badgeBg: "#6e2c00",
    color: "#f39c12",
    hpMultiplier: 0.9,
    attackMultiplier: 1.1,
    armorReduction: 0,
    critChance: 0.30,
    critMultiplier: 1.5,
    sound: "img/audio/knifeSlice.ogg",
    sprites: [
      "img/enemies/animated/blood_monster_idle.png"
    ],
    attackSprite: "img/enemies/animated/blood_monster_attack.png",
    hurtSprite: "img/enemies/animated/blood_monster_hurt.png",
    titles: ["Krwawy Drapieżca", "Bestia Krwi", "Krwawy Łowca", "Nocny Koszmar"],
    traits: [
      "💥 30% szans na cios krytyczny (150% dmg)",
      "⚡ Błyskawiczne ciosy z zaskoczenia",
      "🩸 Niewielka odporność na ciosy"
    ],
    description: "Zabójca polujący na ciosy krytyczne z zaskoczenia."
  },
  berserker: {
    id: "berserker",
    name: "Wojownik",
    badgeText: "⚔️ Berserker [Zwiadowca]",
    badgeBg: "#78281f",
    color: "#e74c3c",
    hpMultiplier: 1.05,
    attackMultiplier: 1.0,
    armorReduction: 0,
    enrageThreshold: 0.40,
    enrageMultiplier: 1.30,
    sound: "img/audio/chop.ogg",
    sprites: [
      "img/enemies/animated/orc_idle.png"
    ],
    attackSprite: "img/enemies/animated/orc_attack.png",
    hurtSprite: "img/enemies/animated/orc_hurt.png",
    titles: ["Orkowy Rębacz", "Wściekły Topornik", "Wódz Orków", "Wojownik Klanu"],
    traits: [
      "💢 Szał Bojowy (+30% ataku poniżej 40% HP)",
      "⚖️ Zrównoważone zdrowie i obrażenia",
      "🌲 Standardowy dziki wojownik"
    ],
    description: "Wpada w szał bojowy (+30% ataku), gdy jego HP spadnie < 40%."
  },
  elite: {
    id: "elite",
    name: "Behemot",
    badgeText: "👑 Elita [Behemot]",
    badgeBg: "#7d6608",
    color: "#f1c40f",
    hpMultiplier: 2.2,
    attackMultiplier: 1.45,
    crushMultiplier: 1.50,
    armorReduction: 0.15,
    sound: "img/audio/chop.ogg",
    sprites: [
      "img/enemies/animated/orc_idle.png"
    ],
    attackSprite: "img/enemies/animated/orc_attack.png",
    hurtSprite: "img/enemies/animated/orc_hurt.png",
    titles: ["Starożytny Behemot", "Władca Podziemi", "Koszmar Głębin"],
    traits: [
      "👑 +120% HP, +45% ataku; samotny elitarny strażnik",
      "💎 Gwarantowana Skrzynia Skarbów (rzadkość zależy od piętra)",
      "⭐ Ogromna ilość doświadczenia"
    ],
    description: "Rzadki elitarny potwór. Po pokonaniu gwarantuje otwarcie Skrzyni Skarbów!"
  }
};
const healingpotiondisplay = document.querySelector(".healthpotion");
const stagedisplay = document.querySelector(".stage");
const leveldispay = document.querySelector(".level");
const xpvalue = document.querySelector(".xpvalue");
const elem = document.getElementById("myBar");
const fightgrid = document.querySelectorAll(".fight-grid");
const obrazki = document.querySelector(".obrazki");
const FirstHP = document.querySelector(".hp1");
const FirstATK = document.querySelector(".atak1");
const SecondHP = document.querySelector(".hp2");
const SecondATK = document.querySelector(".atak2");
const kulki = document.querySelectorAll(".kolka");
const ManaLeftDisplay = document.querySelector(".Mana-Left");
let inventoryarray = [];
let wearingarray = [];
let devToolsExtraMaxHp = 0;
const tytułymiecz = [
  [
    "Tępy",
    "Moczymordy",
    "Obszczymura",
    "Denata",
    "Parobka",
    "Zjeba",
    "Orła Jabola",
  ],
  [
    "Ostry",
    "Rzezimieszka",
    "Twojego taty",
    "Syna koleżanki twojej starej",
    "Rycerza",
    "Kamila Z",
    "Blowjobsa",
  ],
  [
    "Epicki",
    "Syna Kowala",
    "Księcia",
    "Odkrywcy",
    "Korisa",
    "Twojego Wujka",
    "Miśka z nadarzyna",
  ],
  [
    "Legendarny",
    "Kasteta THC",
    "Smoka",
    "Diabła",
    "Korisa Starego",
    "Jarka Lichwaly",
    "Tadka z Firmy",
  ],
];
const tytułystaff = [
  ["Sękaty", "Nowicjusza", "Włóczęgi", "Zjeba", "Obszczymura", "Denata", "Guślarza"],
  ["Mistyczny", "Zaklinacza", "Ognisty", "Twojego taty", "Runiczny", "Adepta"],
  ["Pradawny", "Arcymaga", "Piekielny", "Miśka z Nadarzyna", "Korisa", "Dusz"],
  ["Astralny", "Kasteta THC", "Jarka Lichwały", "Tadka z Firmy", "Gwiazd"],
];
const tytułyzbroja = [
  [
    "Stary",
    "Moczymordy",
    "Obszczymura",
    "Denata",
    "Parobka",
    "Zjeba",
    "Orła Jabola",
  ],
  [
    "Utwardzony",
    "Rzezimieszka",
    "Twojego taty",
    "Syna koleżanki twojej starej",
    "Rycerza",
    "Kamila Z",
    "Blowjobsa",
  ],
  [
    "Epicki",
    "Syna Kowala",
    "Księcia",
    "Odkrywcy",
    "Korisa",
    "Twojego Wujka",
    "Miśka z nadarzyna",
  ],
  [
    "Legendarny",
    "Kasteta THC",
    "Smoka",
    "Diabła",
    "Korisa Starego",
    "Jarka Lichwaly",
    "Tadka z Firmy",
  ],
];
const tytułyring = [
  [
    "Podniszczony",
    "Moczymordy",
    "Obszczymura",
    "Denata",
    "Parobka",
    "Zjeba",
    "Orła Jabola",
  ],
  [
    "Błyszczący",
    "Rzezimieszka",
    "Twojego taty",
    "Syna koleżanki twojej starej",
    "Rycerza",
    "Kamila Z",
    "Blowjobsa",
  ],
  [
    "Epicki",
    "Syna Kowala",
    "Księcia",
    "Odkrywcy",
    "Korisa",
    "Twojego Wujka",
    "Miśka z nadarzyna",
  ],
  [
    "Legendarny",
    "Kasteta THC",
    "Smoka",
    "Diabła",
    "Korisa Starego",
    "Jarka Lichwaly",
    "Tadka z Firmy",
  ],
];
const tytułyrekawice = [
  [
    "Skórzane",
    "Moczymordy",
    "Obszczymura",
    "Denata",
    "Parobka",
    "Zjeba",
    "Orła Jabola",
  ],
  [
    "Wzmacniane",
    "Rzezimieszka",
    "Twojego taty",
    "Syna koleżanki twojej starej",
    "Rycerza",
    "Kamila Z",
    "Blowjobsa",
  ],
  [
    "Płomienne",
    "Syna Kowala",
    "Księcia",
    "Odkrywcy",
    "Korisa",
    "Twojego Wujka",
    "Miśka z nadarzyna",
  ],
  [
    "Tytaniczne",
    "Kasteta THC",
    "Smoka",
    "Diabła",
    "Korisa Starego",
    "Jarka Lichwaly",
    "Tadka z Firmy",
  ],
];
const tytułytarcza = [
  [
    "Drewniana",
    "Moczymordy",
    "Obszczymura",
    "Pachołka",
    "Parobka",
    "Włóczęgi",
    "Jabola",
  ],
  [
    "Wzmocniona",
    "Rzezimieszka",
    "Twojego taty",
    "Rycerza",
    "Syna Kowala",
    "Strażnika",
    "Gwardzisty",
  ],
  [
    "Epicka",
    "Płytowa",
    "Księcia",
    "Odkrywcy",
    "Obrońcy",
    "Mistrza Stali",
    "Lorda",
  ],
  [
    "Legendarna",
    "Bastion",
    "Smocza",
    "Egida Bogów",
    "Ignisa",
    "Lichwaly",
    "Nieugięta",
  ],
];
const shieldlootPools = {
  Common: Array.from({ length: 6 }, (_, i) => `img/icons/shields/common/shield_${i + 1}.png`),
  Rare: Array.from({ length: 7 }, (_, i) => `img/icons/shields/rare/shield_${i + 1}.png`),
  Epic: Array.from({ length: 8 }, (_, i) => `img/icons/shields/epic/shield_${i + 1}.png`),
  Legendary: Array.from({ length: 7 }, (_, i) => `img/icons/shields/legendary/shield_${i + 1}.png`),
};
function wylosujlootshield(rarity = "Common") {
  const pool = shieldlootPools[rarity] || shieldlootPools.Common;
  return pool[generateRandomNumber(0, pool.length - 1)];
}
const gauntletAffixes = {
  titans_grip: {
    id: "titans_grip",
    name: "Uścisk Tytana",
    description: "+35% do obrażeń krytycznych (Starforged/Starstrike)",
    critDamageBonus: 0.35,
  },
  ignition_bands: {
    id: "ignition_bands",
    name: "Płomienne Karwasze",
    description: "+35% obrażeń podpalenia i +1 tura trwania (Emberbrand)",
    burnBonus: 0.35,
    extraBurnTurns: 1,
  },
  venom_claws: {
    id: "venom_claws",
    name: "Żmijowe Pazury",
    description: "+35% obrażeń trucizny i max 7 stosów (Viper Fang)",
    poisonBonus: 0.35,
    maxPoisonStacks: 7,
  },
  berserker_surge: {
    id: "berserker_surge",
    name: "Szał Berserkera",
    description: "Broń ładuje atak specjalny w 2 uderzeniach zamiast 3!",
    fasterCharge: true,
  },
};
function rollGauntletAffix(rarity) {
  const chanceByRarity = { Common: 35, Rare: 65, Epic: 90, Legendary: 100 };
  if (generateRandomNumber(1, 100) > (chanceByRarity[rarity] ?? 0)) return null;
  const affixes = Object.values(gauntletAffixes);
  return { ...affixes[generateRandomNumber(0, affixes.length - 1)] };
}
function gauntletAffixTooltip(affix) {
  if (!affix) return "";
  return `<span style="color:#ffcc00; font-weight:bold;">★ ${affix.name}</span><br><span style="color:#a8c7fa; font-size:12px;">${affix.description}</span><br>`;
}
let NrPerFloor = 0;
let wearing = [
  document.querySelector("#slot1"),
  document.querySelector("#slot2"),
  document.querySelector("#slot3"),
  document.querySelector("#slot4"),
  document.querySelector("#slot5"),
];
const swordlootPools = {
  Common: Array.from({ length: 10 }, (_, i) => `img/icons/weapons/swords/common/sword_${i + 1}.png`),
  Rare: Array.from({ length: 10 }, (_, i) => `img/icons/weapons/swords/rare/sword_${i + 1}.png`),
  Epic: Array.from({ length: 11 }, (_, i) => `img/icons/weapons/swords/epic/sword_${i + 1}.png`),
  Legendary: Array.from({ length: 11 }, (_, i) => `img/icons/weapons/swords/legendary/sword_${i + 1}.png`),
};
const swordloot = [
  ...swordlootPools.Common,
  ...swordlootPools.Rare,
  ...swordlootPools.Epic,
  ...swordlootPools.Legendary,
];
const swordEnchantments = {
  starforged: {
    id: "starforged",
    name: "Starforged",
    color: "#ffe775",
    description: "+10% szansy na krytyk i +0.5 do mnożnika. Co 3. atak: Celestial Slash, gwarantowany krytyk bazowo ×2.2.",
  },
  emberbrand: {
    id: "emberbrand",
    name: "Emberbrand",
    color: "#ff7a18",
    description: "Trafienia podpalają na 3 tury (25% Ataku/turę, skaluje się z Magią). Co 3. atak: Fala Ognia zadaje ×1.5 Ataku i nakłada silniejsze podpalenie.",
  },
  viperfang: {
    id: "viperfang",
    name: "Viper Fang",
    color: "#6de36c",
    description: "Trafienia nakładają jad (15% Ataku/turę na stos; limit zwiększają rękawice i astrologia). Co 3. atak: Wybuch Jadu detonuje wszystkie stosy.",
  },
};
function rollSwordEnchantment(rarity, force = false) {
  const chanceByRarity = { Common: 25, Rare: 50, Epic: 75, Legendary: 100 };
  if (!force && generateRandomNumber(1, 100) > (chanceByRarity[rarity] ?? 0)) return null;
  const enchantments = Object.values(swordEnchantments);
  return { ...enchantments[generateRandomNumber(0, enchantments.length - 1)] };
}
function swordEnchantmentTooltip(enchantment) {
  if (!enchantment) return "";
  return `<br>Enchant: <span style="color:${enchantment.color}; font-weight:bold;">${enchantment.name}</span><br><span>${enchantment.description}</span>`;
}
const staffEnchantments = Phase3Rules.STAFF_ENCHANTS;
function rollStaffEnchantment(rarity, force = false) {
  if (force) {
    const list = Object.values(staffEnchantments);
    return { ...list[generateRandomNumber(0, list.length - 1)] };
  }
  return Phase3Rules.rollStaffEnchant(rarity, Math.random);
}
function staffEnchantmentTooltip(enchantment) {
  if (!enchantment) return `<br><span class="inactive-effect">Enchant kostura: brak</span>`;
  return `<br>Enchant kostura: <span style="color:${enchantment.color}; font-weight:bold;">${enchantment.name}</span><br><span>${enchantment.description}</span>`;
}
const ringRuneRanges = {
  deep_resonance: { T3:[6,10], T2:[11,17], T1:[18,25] },
  emberfrost: { T3:[10,15], T2:[16,23], T1:[24,30] },
  storm_guide: { T3:[3,5], T2:[6,8], T1:[9,12] },
  saved_spark: { T3:[10,15], T2:[16,23], T1:[24,30] }
};
function rollRingRune(rarity, force = false) {
  const chance = { Common:35, Rare:65, Epic:90, Legendary:100 }[rarity] || 0;
  if (!force && generateRandomNumber(1,100) > chance) return null;
  const defs = Object.values(Phase3Rules.RING_RUNES);
  const def = defs[generateRandomNumber(0, defs.length - 1)];
  const tierRoll = generateRandomNumber(1,100);
  const tier = tierRoll <= (rarity === "Legendary" ? 45 : rarity === "Epic" ? 25 : 8) ? "T1" : tierRoll <= (rarity === "Common" ? 30 : 70) ? "T2" : "T3";
  const range = ringRuneRanges[def.id][tier];
  return { ...def, tier, value: generateRandomNumber(range[0], range[1]), range: [...range] };
}
function ringRuneTooltip(rune, enchantment = getEquippedStaffEnchantment()) {
  if (!rune) return `<span class="inactive-effect">Runa pierścienia: brak</span><br>`;
  const active = rune.applies === "all" || rune.applies === enchantment?.id;
  const suffix = active ? "AKTYWNA" : `nieaktywna — wymaga ${staffEnchantments[rune.applies]?.name || "enchantowanego kostura"}`;
  return `<span style="color:#79dccd;font-weight:bold;">◆ Runa ${rune.name} [${rune.tier}: ${rune.range?.join("–") || rune.value}%]</span><br><span class="${active ? "" : "inactive-effect"}">+${rune.value}% · ${suffix}</span><br>`;
}
const AFFIX_POOLS = {
  sword: {
    prefixes: [
      { id: "lifesteal", name: "Krwiożerczy", color: "#ff5252", description: "+12% Kradzieży Życia (Lifesteal)", lifestealPercent: 12 },
      { id: "vicious", name: "Okrutny", color: "#ff7043", description: "+10% Szansy na Krytyk, +35% Dmg Krytyka", critChance: 10, critDamageBonus: 0.35 },
      { id: "armor_pierce", name: "Przebijający", color: "#ffd54f", description: "Ignoruje 35% pancerza wroga", armorPierce: 0.35 },
      { id: "swift", name: "Błyskawiczny", color: "#4fc3f7", description: "25% szansy na dodatkowe cięcie (+60% obrażeń)", doubleStrikeChance: 25 },
      { id: "ancient", name: "Pradawny", color: "#ba68c8", description: "+25% do bazowego ataku broni", attackBonusPercent: 25 }
    ],
    suffixes: [
      { id: "souleater", name: "Pożeracza Dusz", color: "#00e5ff", description: "Ciosy przywracają +1 Many", manaOnHit: 1 },
      { id: "titan_smash", name: "Tytanicznego Ciosu", color: "#ffd700", description: "Obrażenia Ciosu Enchantu (co 3. uderzenie miecza): +40%", chargedDmgBonus: 0.40 },
      { id: "vampire", name: "Wampiryzmu", color: "#e91e63", description: "+10% dodatkowej kradzieży życia", extraLifesteal: 10 },
      { id: "execution", name: "Zagłady", color: "#e040fb", description: "Egzekucja zwykłego wroga mającego przed ciosem do 15% HP", executeThreshold: 0.15 }
    ]
  },
  staff: {
    prefixes: [
      { id: "archmage", name: "Arcymaga", color: "#bb86fc", description: "+25% Obrażeń Magicznych", spellDmgBonus: 0.25 },
      { id: "ignited", name: "Płomienny", color: "#ff7043", description: "35% szansy na podpalenie czarem: 25% zadanych obrażeń przez 3 tury", spellBurnChance: 0.35 },
      { id: "frostbound", name: "Kriomantyczny", color: "#64b5f6", description: "Czary osłabiają następną akcję ataku wroga o 20%", chillEnemy: true },
      { id: "aetheric", name: "Eteryczny", color: "#80deea", description: "Koszt czarów -1 Many (min. 1)", manaCostReduction: 1 }
    ],
    suffixes: [
      { id: "astral_flow", name: "Astralnego Przepływu", color: "#e040fb", description: "+25 Astrologii", bonusAstro: 25 },
      { id: "mana_surge", name: "Przeładowania", color: "#00e5ff", description: "Zabójstwo czarem odnawia 1 Manę", manaOnKill: 1 },
      { id: "mystic_pool", name: "Mistycznej Fontanny", color: "#ffd700", description: "+1 do Maksymalnej Many", maxManaBonus: 1 }
    ]
  },
  shield: {
    prefixes: [
      { id: "steadfast", name: "Niezłomna", color: "#38bdf8", description: "+15% szansy na Perfekcyjne Parowanie (0 dmg)", perfectBlockBonus: 15 },
      { id: "spiked", name: "Kolczasta", color: "#f87171", description: "Odbija 30% zablokowanego DMG we wroga (Kolce)", thornsPercent: 30 },
      { id: "runic", name: "Runiczna", color: "#c084fc", description: "+30% redukcji magii i 35% na +1 Manę przy bloku", runicAegis: true },
      { id: "towering", name: "Forteczna", color: "#fbbf24", description: "+50 dodatkowego HP", bonusHp: 50 }
    ],
    suffixes: [
      { id: "iron_will", name: "Żelaznej Woli", color: "#34d399", description: "Gdy HP < 30%, blok leczy 15% Max HP", lowHpHeal: 0.15 },
      { id: "riposte", name: "Zemsty", color: "#f43f5e", description: "Po udanym bloku kolejny atak zadaje +50% DMG", riposte: true },
      { id: "mirror", name: "Lustrzanego Odbicia", color: "#a78bfa", description: "25% szans na odbicie podpalenia we wroga", reflectDebuff: true }
    ]
  },
  ring: {
    prefixes: [
      { id: "lucky", name: "Szczęśliwy", color: "#fbbf24", description: "+25% Yang i lepszy drop", goldBonus: 0.25 },
      { id: "vampiric", name: "Wampiryczny", color: "#ef4444", description: "+6% Lifesteal z każdego ataku", lifestealPercent: 6 },
      { id: "swiftfoot", name: "Szybkonogi", color: "#38bdf8", description: "+15% szansy na całkowity unik (Dodge)", dodgeChance: 15 },
      { id: "deadly", name: "Zabójczy", color: "#f97316", description: "+12% szansy na cios krytyczny", critChance: 12 }
    ],
    suffixes: [
      { id: "liquid_mana", name: "Płynnej Many", color: "#60a5fa", description: "Co 4 tury regeneruje +1 Manę", passiveMana: true },
      { id: "iron_skin", name: "Twardej Skóry", color: "#9ca3af", description: "Zmniejsza każde otrzymane obrażenia o 6", flatReduction: 6 },
      { id: "wisdom", name: "Oświecenia", color: "#a855f7", description: "+25% więcej EXP", expBonus: 0.25 }
    ]
  },
  gauntlet: {
    prefixes: [
      { id: "titan", name: "Tytaniczne", color: "#f59e0b", description: "+10 do płaskiego ataku fizycznego", flatAttack: 10 },
      { id: "haste", name: "Błyskawiczne", color: "#38bdf8", description: "Po zwykłej miksturze: +15% Max HP bariery", potionBarrierBonus: 0.15 },
      { id: "flamefist", name: "Płonącej Pięści", color: "#ea580c", description: "+15 obrażeń od ognia przy ciosie", flatFireDmg: 15 },
      { id: "thief", name: "Złodziejskie", color: "#eab308", description: "20% szans na kradzież 10 Yang przy ataku", stealGold: 10 }
    ],
    suffixes: [
      { id: "crush", name: "Miażdżącego Cięcia", color: "#ef4444", description: "25% szans na 100% Armor Pierce", fullPierceChance: 25 },
      { id: "grip", name: "Mocnego Chwytu", color: "#60a5fa", description: "+10% dodatkowego Bloku Tarczy", extraBlock: 10 },
      { id: "bloodlust", name: "Rzeźnika", color: "#dc2626", description: "+10% Ataku za każdego wroga pokonanego w tym starciu", bloodlust: true }
    ]
  },
  chestplate: {
    prefixes: [
      { id: "reinforced", name: "Hartowana", color: "#94a3b8", description: "+15% stałej redukcji obrażeń", dmgReduction: 0.15 },
      { id: "fireproof", name: "Ognioodporna", color: "#f97316", description: "Całkowita odporność na podpalenie (Burn)", immuneBurn: true },
      { id: "barbed", name: "Kolczasty Pancerz", color: "#ef4444", description: "Wróg otrzymuje 20% siły swojego ciosu", reflectDmg: 0.20 }
    ],
    suffixes: [
      { id: "regrowth", name: "Regeneracji", color: "#22c55e", description: "Regeneruje 6 HP co rundę", regenHp: 6 },
      { id: "colossus", name: "Giganta", color: "#3b82f6", description: "+30% do HP ze zbroi", extraHpPercent: 0.30 },
      { id: "undying", name: "Niezłomności", color: "#ffd700", description: "Raz na starcie przetrwaj śmiertelny cios z 1 HP", cheatDeath: true }
    ]
  }
};

const SWORD_PREFIXES = AFFIX_POOLS.sword.prefixes;
const SWORD_SUFFIXES = AFFIX_POOLS.sword.suffixes;

const AFFIX_TIER_RANGES = { T3: [70, 85], T2: [86, 105], T1: [106, 125] };
function rollAffixTier(affix, rarity) {
  const roll = generateRandomNumber(1, 100);
  const t1Chance = { Common: 3, Rare: 10, Epic: 25, Legendary: 45, Special: 45 }[rarity] || 3;
  const t2Chance = { Common: 27, Rare: 50, Epic: 55, Legendary: 45, Special: 45 }[rarity] || 27;
  const tier = roll <= t1Chance ? "T1" : roll <= t1Chance + t2Chance ? "T2" : "T3";
  const range = AFFIX_TIER_RANGES[tier];
  const strength = generateRandomNumber(range[0], range[1]);
  return { ...affix, tier, rollMultiplier: strength / 100, rollStrengthPercent: strength, tierRange: [...range] };
}

function generateItemAffixes(itemType, rarity, stageNum = 1) {
  const pool = AFFIX_POOLS[itemType] || AFFIX_POOLS.sword;
  const prefixes = [];
  const suffixes = [];

  // Maksymalnie 2 prefiksy i 2 sufiksy (skalowane z rzadkością i etapem gry)
  let maxP = 0;
  let maxS = 0;

  if (stageNum <= 2) {
    // Wczesna faza (Stage 1-1 oraz 1-2):
    // Common: 0 affixów
    // Rare: 1 prefiks, 0 sufiksów (max 1 affix)
    // Epic: 1 prefiks, 25% szans na 1 sufiks (max 1-2 affixy)
    // Legendary / Special: 1 prefiks + 1 sufiks (max 2 affixy)
    // Nigdy 3 ani 4 affixy w early game!
    if (rarity === "Common") {
      maxP = 0;
      maxS = 0;
    } else if (rarity === "Rare") {
      maxP = 1;
      maxS = 0;
    } else if (rarity === "Epic") {
      maxP = 1;
      maxS = generateRandomNumber(1, 100) <= 25 ? 1 : 0;
    } else if (rarity === "Legendary" || rarity === "Special") {
      maxP = 1;
      maxS = 1;
    }
  } else if (stageNum <= 5) {
    // Środkowa faza Aktu 1 (Stage 1-3 do 1-5, do walki z Ignisem):
    // Common: 25% szans na 1 prefiks
    // Rare: 1 prefiks, 40% szans na 1 sufiks (1-2 affixy)
    // Epic: 1-2 prefiksy, 1 sufiks (2-3 affixy)
    // Legendary / Special: 2 prefiksy, 1 sufiks (3 affixy)
    if (rarity === "Common") {
      maxP = generateRandomNumber(1, 100) <= 25 ? 1 : 0;
      maxS = 0;
    } else if (rarity === "Rare") {
      maxP = 1;
      maxS = generateRandomNumber(1, 100) <= 40 ? 1 : 0;
    } else if (rarity === "Epic") {
      maxP = generateRandomNumber(1, 100) <= 50 ? 2 : 1;
      maxS = 1;
    } else if (rarity === "Legendary" || rarity === "Special") {
      maxP = 2;
      maxS = 1;
    }
  } else {
    // Późna faza (Stage 1-6+, po Ignisie i dalsze piętra):
    // Pełen potencjał affixów: Common 1, Rare 2, Epic 2-3, Legendary pełne 4 (2P + 2S)
    if (rarity === "Common") {
      maxP = generateRandomNumber(1, 100) <= 40 ? 1 : 0;
      maxS = 0;
    } else if (rarity === "Rare") {
      maxP = 1;
      maxS = 1;
    } else if (rarity === "Epic") {
      maxP = 2;
      maxS = generateRandomNumber(1, 100) <= 50 ? 2 : 1;
    } else if (rarity === "Legendary" || rarity === "Special") {
      maxP = 2;
      maxS = 2;
    }
  }

  // Wylosuj prefiksy bez powtórzeń
  const availableP = [...pool.prefixes];
  for (let i = 0; i < maxP && availableP.length > 0; i++) {
    const idx = generateRandomNumber(0, availableP.length - 1);
    prefixes.push(rollAffixTier(availableP[idx], rarity));
    availableP.splice(idx, 1);
  }

  // Wylosuj sufiksy bez powtórzeń
  const availableS = [...pool.suffixes];
  for (let i = 0; i < maxS && availableS.length > 0; i++) {
    const idx = generateRandomNumber(0, availableS.length - 1);
    suffixes.push(rollAffixTier(availableS[idx], rarity));
    availableS.splice(idx, 1);
  }

  return {
    prefixes,
    suffixes,
    prefix: prefixes[0] || null,
    suffix: suffixes[0] || null
  };
}

function rollSwordAffixes(rarity) {
  const curStageProg = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : 1;
  return generateItemAffixes("sword", rarity, curStageProg);
}

function formatItemAffixesTooltip(affixes) {
  if (!affixes) return "";
  let html = "";
  const prefixes = affixes.prefixes || (affixes.prefix ? [affixes.prefix] : []);
  const suffixes = affixes.suffixes || (affixes.suffix ? [affixes.suffix] : []);

  prefixes.forEach((p) => {
    const roll = p.tier ? ` <b>[${p.tier}: ${p.rollStrengthPercent}% siły · zakres ${p.tierRange?.join("–")}%]</b>` : "";
    html += `<span style="color:${p.color || '#38bdf8'}; font-weight:bold;">🔹 [P] ${p.name}</span>: <span style="color:#e2e8f0; font-size:12px;">${p.description}${roll}</span><br>`;
  });
  suffixes.forEach((s) => {
    const roll = s.tier ? ` <b>[${s.tier}: ${s.rollStrengthPercent}% siły · zakres ${s.tierRange?.join("–")}%]</b>` : "";
    html += `<span style="color:${s.color || '#fbbf24'}; font-weight:bold;">🔸 [S] ${s.name}</span>: <span style="color:#e2e8f0; font-size:12px;">${s.description}${roll}</span><br>`;
  });
  return html;
}

function swordAffixesTooltip(affixes) {
  return formatItemAffixesTooltip(affixes);
}

function generateItemComparisonHtml(item) {
  if (!item) return "";
  if (
    typeof wearingarray !== "undefined" &&
    wearingarray.some((w) => w && w.hasitem && w.item === item)
  ) {
    return `<div style="color:#2ecc71; font-size:12px; margin-top:4px; font-weight:bold;">[ZAŁOŻONY PRZEDMIOT]</div>`;
  }

  let slotIndex = -1;
  if (item.type === "sword") slotIndex = 0;
  else if (item.type === "chestplate") slotIndex = 1;
  else if (item.type === "ring") slotIndex = 2;
  else if (item.type === "gauntlet") slotIndex = 3;
  else if (item.type === "shield") slotIndex = 4;

  if (slotIndex === -1 || typeof wearingarray === "undefined") return "";

  const equipped = (wearingarray[slotIndex]?.hasitem && wearingarray[slotIndex]?.item)
    ? wearingarray[slotIndex].item
    : null;
  if (!equipped) {
    return `
      <div class="diablo-comparison">
        <div class="diablo-title">Porównanie z założonym:</div>
        <div class="stat-diff positive">+ Nowy ekwipunek (pusty slot)</div>
      </div>
    `;
  }

  const diffs = [];

  const itemAtk = item.atak || 0;
  const eqAtk = equipped.atak || 0;
  if (itemAtk !== eqAtk) {
    const diff = itemAtk - eqAtk;
    diffs.push(`<div class="stat-diff ${diff > 0 ? 'positive' : 'negative'}">Atak: ${diff > 0 ? '+' : ''}${diff}</div>`);
  }

  const itemHp = item.hp || 0;
  const eqHp = equipped.hp || 0;
  if (itemHp !== eqHp) {
    const diff = itemHp - eqHp;
    diffs.push(`<div class="stat-diff ${diff > 0 ? 'positive' : 'negative'}">HP: ${diff > 0 ? '+' : ''}${diff}</div>`);
  }

  const itemBlock = item.blockBonus || 0;
  const eqBlock = equipped.blockBonus || 0;
  if (itemBlock !== eqBlock) {
    const diff = itemBlock - eqBlock;
    diffs.push(`<div class="stat-diff ${diff > 0 ? 'positive' : 'negative'}">Blok: ${diff > 0 ? '+' : ''}${diff}%</div>`);
  }

  const itemMag = item.magia || 0;
  const eqMag = equipped.magia || 0;
  if (itemMag !== eqMag) {
    const diff = itemMag - eqMag;
    diffs.push(`<div class="stat-diff ${diff > 0 ? 'positive' : 'negative'}">Magia: ${diff > 0 ? '+' : ''}${diff}</div>`);
  }

  const itemAstro = item.astrologia || 0;
  const eqAstro = equipped.astrologia || 0;
  if (itemAstro !== eqAstro) {
    const diff = itemAstro - eqAstro;
    diffs.push(`<div class="stat-diff ${diff > 0 ? 'positive' : 'negative'}">Astrologia: ${diff > 0 ? '+' : ''}${diff}</div>`);
  }

  const itemEnchant = item.enchantBonusPercent || 0;
  const eqEnchant = equipped.enchantBonusPercent || 0;
  if (itemEnchant !== eqEnchant) {
    const diff = itemEnchant - eqEnchant;
    diffs.push(`<div class="stat-diff ${diff > 0 ? 'positive' : 'negative'}">Enchant: ${diff > 0 ? '+' : ''}${diff}%</div>`);
  }
  const itemSeal = item.staffEnchantPowerPercent || 0;
  const eqSeal = equipped.staffEnchantPowerPercent || 0;
  if (itemSeal !== eqSeal) {
    const diff = itemSeal - eqSeal;
    diffs.push(`<div class="stat-diff ${diff > 0 ? 'positive' : 'negative'}">Moc enchantu kostura: ${diff > 0 ? '+' : ''}${diff}%</div>`);
  }

  if (diffs.length === 0) {
    diffs.push(`<div class="stat-diff neutral">Identyczne bazowe statystyki</div>`);
  }

  return `
    <div class="diablo-comparison">
      <div class="diablo-title">Porównanie z założonym:</div>
      ${diffs.join("")}
    </div>
  `;
}
const armorlootPools = {
  Common: Array.from({ length: 7 }, (_, i) => `img/icons/armor/common/armor_${i + 1}.png`),
  Rare: Array.from({ length: 8 }, (_, i) => `img/icons/armor/rare/armor_${i + 1}.png`),
  Epic: Array.from({ length: 7 }, (_, i) => `img/icons/armor/epic/armor_${i + 1}.png`),
  Legendary: Array.from({ length: 7 }, (_, i) => `img/icons/armor/legendary/armor_${i + 1}.png`),
};
const chestloot = [
  ...armorlootPools.Common,
  ...armorlootPools.Rare,
  ...armorlootPools.Epic,
  ...armorlootPools.Legendary,
];

const ringlootPools = {
  Common: Array.from({ length: 2 }, (_, i) => `img/icons/rings/common/ring_${i + 1}.png`),
  Rare: Array.from({ length: 3 }, (_, i) => `img/icons/rings/rare/ring_${i + 1}.png`),
  Epic: Array.from({ length: 3 }, (_, i) => `img/icons/rings/epic/ring_${i + 1}.png`),
  Legendary: Array.from({ length: 4 }, (_, i) => `img/icons/rings/legendary/ring_${i + 1}.png`),
};
const ringloot = [
  ...ringlootPools.Common,
  ...ringlootPools.Rare,
  ...ringlootPools.Epic,
  ...ringlootPools.Legendary,
];

const gauntletlootPools = {
  Common: Array.from({ length: 3 }, (_, i) => `img/icons/gauntlets/common/gauntlet_${i + 1}.png`),
  Rare: Array.from({ length: 3 }, (_, i) => `img/icons/gauntlets/rare/gauntlet_${i + 1}.png`),
  Epic: Array.from({ length: 2 }, (_, i) => `img/icons/gauntlets/epic/gauntlet_${i + 1}.png`),
  Legendary: Array.from({ length: 2 }, (_, i) => `img/icons/gauntlets/legendary/gauntlet_${i + 1}.png`),
};
const gauntletloot = [
  ...gauntletlootPools.Common,
  ...gauntletlootPools.Rare,
  ...gauntletlootPools.Epic,
  ...gauntletlootPools.Legendary,
];

const stafflootPools = {
  Common: Array.from({ length: 7 }, (_, i) => `img/icons/weapons/staves/common/staff_${i + 1}.png`),
  Rare: Array.from({ length: 8 }, (_, i) => `img/icons/weapons/staves/rare/staff_${i + 1}.png`),
  Epic: Array.from({ length: 7 }, (_, i) => `img/icons/weapons/staves/epic/staff_${i + 1}.png`),
  Legendary: Array.from({ length: 7 }, (_, i) => `img/icons/weapons/staves/legendary/staff_${i + 1}.png`),
};

let inventoryslots = document.querySelectorAll(".inventory-slots");
let equipmentweapons = [];
let bronie = [];
function generateRandomNumber(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function setURL(styleof, geticon) {
  return (styleof.style.backgroundImage = "url(" + geticon + ")");
}
function wylosujlootsword(rarity = "Common") {
  const pool = swordlootPools[rarity] || swordlootPools.Common;
  return pool[generateRandomNumber(0, pool.length - 1)];
}
function wylosujlootchestplate(rarity = "Common") {
  const pool = armorlootPools[rarity] || armorlootPools.Common;
  return pool[generateRandomNumber(0, pool.length - 1)];
}
function wylosujlootring(rarity = "Common") {
  const pool = ringlootPools[rarity] || ringlootPools.Common;
  return pool[generateRandomNumber(0, pool.length - 1)];
}
function wylosujlootgauntlet(rarity = "Common") {
  const pool = gauntletlootPools[rarity] || gauntletlootPools.Common;
  return pool[generateRandomNumber(0, pool.length - 1)];
}
function wylosujlootstaff(rarity = "Common") {
  const pool = (typeof stafflootPools !== "undefined" && (stafflootPools[rarity] || stafflootPools.Common)) || [
    "img/icons/weapons/staves/common/staff_1.png",
  ];
  return pool[generateRandomNumber(0, pool.length - 1)];
}
function changeBackgroundImage(path, time = 0) {
  setTimeout(() => {
    document.body.style.backgroundImage = `url("${path}")`;
  }, time);
}

class Player {
  constructor(atak, hp, astrologia, magia) {
    this.atak = atak;
    this.hp = hp;
    this.astrologia = astrologia;
    this.magia = magia;
    this.mana = this.magia;
    this.MieczIkona = document.querySelector("#AtakMieczem");
    this.CzarIkony = [1, 2, 3].map((slot) => document.querySelector(`#SlotCzar${slot}`));
    this.BlokIkona = document.querySelector("#AtakBlok");
    this.PotkaIkona = document.querySelector("#AtakPotka");
    this.AtakiDisplay = document.querySelector(".ataki");
    this.AtakiIcons = document.querySelectorAll(".akcjawalka");
    this.AtakiImg = document.querySelectorAll(".akcjaobrazki");
    this.MieczIkona?.addEventListener("click", this.AtakMieczem.bind(this));
    this.CzarIkony.forEach((icon, index) => {
      icon?.closest(".akcjawalka")?.addEventListener("click", () => this.castPinnedSpell(index));
    });
    this.BlokIkona?.addEventListener("click", this.AtakBlok.bind(this));
    if (this.PotkaIkona) {
      this.PotkaIkona.addEventListener("click", () => {
        if (isDraggingItem || isAttacking || (typeof isCombatResolving !== "undefined" && isCombatResolving)) return;
        if (typeof Healpot !== "undefined" && Healpot) {
          Healpot.Heal();
        }
      });
    }
    this.AtakMieczemSound = document.querySelector("#knifeaudio");
  }
  AtakMieczem() {
    if (isDraggingItem || isAttacking || (typeof isCombatResolving !== "undefined" && isCombatResolving)) return;
    isAttacking = true;
    setTimeout(() => {
      isAttacking = false;
    }, 320);
    const swordAttack = prepareSwordAttack();
    walka(gracz, (typeof encounterManager !== "undefined" && encounterManager.currentTarget) || currentMonster, "normal", undefined, swordAttack);
    if (this.AtakMieczemSound) {
      this.AtakMieczemSound.currentTime = 0;
      this.AtakMieczemSound.play()?.catch(() => {});
    }
    [...Buff.BuffsArray].forEach((item) => item.TickBuff());
    Spell.SpellsArray.forEach((item) => item.RecalculateDmg());
  }
  wykonajBlok() {
    if (isDraggingItem || isAttacking || (typeof isCombatResolving !== "undefined" && isCombatResolving)) return;
    isAttacking = true;
    setTimeout(() => {
      isAttacking = false;
    }, 320);

    const shield = (typeof wearingarray !== "undefined" && wearingarray[4]?.hasitem) ? wearingarray[4].item : null;
    const shieldBonus = (shield?.blockBonus ?? 0) + (equipmentAffixes().extraBlock || 0);
    const totalBlockReduction = Math.min(0.95, 0.50 + (shieldBonus / 100));
    const blockPercent = Math.round(totalBlockReduction * 100);

    gracz.isBlockingThisRound = true;
    gracz.blockReductionRate = totalBlockReduction;

    showCombatEffect(`BLOK TARCZĄ! 🛡️ -${blockPercent}% DMG`, "status");
    Dialog.PokazNapisMain(`POSTAWA OBRONNA (-${blockPercent}%)`);
    document.querySelector(".swordsound")?.play();

    walka(gracz, (typeof encounterManager !== "undefined" && encounterManager.currentTarget) || currentMonster, "block", 0);
    [...Buff.BuffsArray].forEach((item) => item.TickBuff());
    Spell.SpellsArray.forEach((item) => item.RecalculateDmg());
  }
  AtakBlok() {
    this.wykonajBlok();
  }
  Blok() {
    this.wykonajBlok();
  }
  castPinnedSpell(index) {
    if (isDraggingItem || isAttacking || (typeof isCombatResolving !== "undefined" && isCombatResolving)) return;
    const spell = Spell.PinnedSpells[index];
    if (!spell) {
      $("#MagiaModal").modal("show");
      return;
    }
    const cost = getCombatSpellCost(spell);
    if (!spell.usesHealthCost && gracz.mana < cost) {
      showCombatEffect("BRAK MANY!", "status");
      return;
    }
    spell.Cast();
  }
  AtakAstrologia() {
    if (typeof Healpot !== "undefined" && Healpot) {
      Healpot.Heal();
    }
  }
}
class Monster {
  constructor(atak, hp) {
    this.atak = atak;
    this.hp = hp;
    this.maxhp = this.hp;
    this.bossExist = false;
    this.sounds = document.querySelectorAll(".monstersound");
    this.dzwiek = this.losujdzwiek();
    this.bosstype = "Normal";
    this.archetype = null;
    this.title = "Potwór";
    this.sprite = "";
    this.idleSprite = "";
    this.attackSprite = null;
    this.hurtSprite = null;
    this.isEnraged = false;
    this.isGroupScaled = false;
    this.burn = null;
    this.poison = { stacks: 0, damagePerStack: 0, turns: 0 };
    this.intent = null;
    this.potionCount = 1;
    this.rollIntent();
  }

  rollIntent() {
    if (this.bossExist) {
      if (this.bosstype === "Ignis") {
        const roll = generateRandomNumber(1, 100);
        if (roll <= 35) {
          const dmg = Math.round(this.atak * 1.15);
          this.intent = {
            type: "boss_burn",
            label: `🔥 Żar Kuźni [${dmg}]`,
            desc: "Potężny atak podpalający gracza",
            damage: dmg,
            color: "#fb923c"
          };
        } else if (roll <= 65) {
          const dmg = Math.round(this.atak * 1.35);
          this.intent = {
            type: "boss_heavy",
            label: `🔨 Młot Piekieł [${dmg}]`,
            desc: "Miażdżący cios kowalskim młotem",
            damage: dmg,
            color: "#ef4444"
          };
        } else {
          this.intent = {
            type: "boss_normal",
            label: `⚔️ Cios Ignisa [${Math.round(this.atak)}]`,
            desc: "Uderzenie ognistym orężem",
            damage: Math.round(this.atak),
            color: "#fed7aa"
          };
        }
      } else if (this.bosstype === "UFO") {
        const roll = generateRandomNumber(1, 100);
        if (roll <= 40) {
          const dmg = Math.round(this.atak * 1.4);
          this.intent = {
            type: "boss_beam",
            label: `👽 Wiązka Śmierci [${dmg}]`,
            desc: "Kosmiczny promień dezintegracji",
            damage: dmg,
            color: "#a855f7"
          };
        } else {
          this.intent = {
            type: "boss_normal",
            label: `🛸 Działo Plazmowe [${Math.round(this.atak)}]`,
            desc: "Wystrzał wiązki plazmowej",
            damage: Math.round(this.atak),
            color: "#38bdf8"
          };
        }
      } else {
        const variant = this.bossVariant || "SkeletonKing";
        const roll = generateRandomNumber(1, 100);
        if (variant === "SkeletonKing") {
          if (roll <= 40) {
            this.intent = {
              type: "boss_heavy",
              label: `💀 Cięcie Śmierci [${Math.round(this.atak * 1.35)}]`,
              desc: "Potężny zamach przeklętym mieczem",
              damage: Math.round(this.atak * 1.35),
              color: "#f87171"
            };
          } else if (roll <= 65) {
            const defDmg = Math.round(this.atak * 0.7);
            this.intent = {
              type: "boss_defend",
              label: `🛡️ Kościana Osłona [${defDmg}]`,
              desc: "Król zasłania się kościaną tarczą",
              damage: defDmg,
              color: "#38bdf8"
            };
          } else {
            this.intent = {
              type: "boss_normal",
              label: `⚔️ Cios Runiczny [${Math.round(this.atak)}]`,
              desc: "Zwykłe uderzenie orężem runicznym",
              damage: Math.round(this.atak),
              color: "#fed7aa"
            };
          }
        } else if (variant === "MagmaColossus") {
          if (roll <= 40) {
            this.intent = {
              type: "boss_heavy",
              label: `🌋 Tąpnięcie Magmy [${Math.round(this.atak * 1.4)}]`,
              desc: "Masywne zmiażdżenie rozgrzaną skałą",
              damage: Math.round(this.atak * 1.4),
              color: "#ea580c"
            };
          } else if (roll <= 65) {
            const burnDmg = Math.round(this.atak * 0.8);
            this.intent = {
              type: "boss_burn",
              label: `🔥 Płynna Lawa [${burnDmg}]`,
              desc: "Rozbryzg lawy podpalający gracza",
              damage: burnDmg,
              color: "#f97316"
            };
          } else {
            this.intent = {
              type: "boss_normal",
              label: `👊 Kamienna Pięść [${Math.round(this.atak)}]`,
              desc: "Ciężki cios bazaltowej pięści",
              damage: Math.round(this.atak),
              color: "#fed7aa"
            };
          }
        } else if (variant === "ShadowGargoyle") {
          if (roll <= 40) {
            this.intent = {
              type: "boss_heavy",
              label: `🌑 Rozdarcie Pustki [${Math.round(this.atak * 1.35)}]`,
              desc: "Cios przeszywający zasłonę cienia",
              damage: Math.round(this.atak * 1.35),
              color: "#a855f7"
            };
          } else if (roll <= 65) {
            const buffDmg = Math.round(this.atak * 0.75);
            this.intent = {
              type: "boss_buff",
              label: `🦇 Całun Cienia [${buffDmg}]`,
              desc: "Gargulec skrywa się w mroku",
              damage: buffDmg,
              color: "#c084fc"
            };
          } else {
            this.intent = {
              type: "boss_normal",
              label: `⚔️ Szpony Cienia [${Math.round(this.atak)}]`,
              desc: "Szybkie cięcie mrocznymi szponami",
              damage: Math.round(this.atak),
              color: "#fed7aa"
            };
          }
        } else {
          this.intent = {
            type: "boss_normal",
            label: `⚔️ Cios Bossa [${Math.round(this.atak)}]`,
            desc: "Atak władcy komnaty",
            damage: Math.round(this.atak),
            color: "#fed7aa"
          };
        }
      }
      return this.intent;
    }

    const arch = this.archetype || ENEMY_ARCHETYPES.berserker;
    const hpRatio = this.maxhp > 0 ? (this.hp / this.maxhp) : 1;

    if (arch.id === "tank") {
      const roll = generateRandomNumber(1, 100);
      if (roll <= 35) {
        const blockDmg = Math.max(4, Math.round(this.atak * 0.5));
        this.intent = {
          type: "tank_block",
          label: `🛡️ Blok Cierni [${blockDmg}]`,
          desc: "Pochłania 50% obrażeń gracza i odbija ciernie!",
          damage: blockDmg,
          color: "#60a5fa"
        };
      } else {
        this.intent = {
          type: "attack",
          label: `⚔️ Cięcie [${Math.round(this.atak)}]`,
          desc: "Zwykły cios strażnika",
          damage: Math.round(this.atak),
          color: "#fed7aa"
        };
      }
    } else if (arch.id === "mage") {
      if (hpRatio < 0.55 && (this.potionCount === undefined || this.potionCount > 0)) {
        const healRoll = generateRandomNumber(1, 100);
        if (healRoll <= 55) {
          const healAmt = Math.max(25, Math.round(this.maxhp * 0.30));
          this.intent = {
            type: "mage_heal",
            label: "🧪 Eliksir Odnowy",
            desc: `Mag wypija miksturę leczenia (+${healAmt} HP)`,
            healAmount: healAmt,
            damage: 0,
            color: "#4ade80"
          };
          return this.intent;
        }
      }
      const spellRoll = generateRandomNumber(1, 100);
      if (spellRoll <= 45) {
        const burnDmg = Math.max(3, Math.round(this.atak * 0.25));
        this.intent = {
          type: "mage_burn",
          label: `🔥 Płomień [${Math.round(this.atak)}]`,
          desc: `Zaklęcie ognia (zadaje obrażenia i podpala +${burnDmg}/turę)`,
          damage: Math.round(this.atak * 1.1),
          burnDamage: burnDmg,
          color: "#fb923c"
        };
      } else {
        this.intent = {
          type: "attack",
          label: `🔮 Mrok [${Math.round(this.atak)}]`,
          desc: "Pocisk mrocznej magii",
          damage: Math.round(this.atak),
          color: "#c084fc"
        };
      }
    } else if (arch.id === "berserker") {
      if (hpRatio <= (arch.enrageThreshold ?? 0.40) || this.isEnraged) {
        const frenzyDmg = Math.round(this.atak * (arch.enrageMultiplier ?? 1.35));
        this.intent = {
          type: "berserk_frenzy",
          label: `💢 Dziki Szał [${frenzyDmg}]`,
          desc: "Furia zranionego berserkera! Zwiększone obrażenia",
          damage: frenzyDmg,
          color: "#f87171"
        };
      } else {
        const roll = generateRandomNumber(1, 100);
        if (roll <= 35) {
          const heavyDmg = Math.round(this.atak * 1.25);
          this.intent = {
            type: "berserk_heavy",
            label: `🪓 Rozpłatanie [${heavyDmg}]`,
            desc: "Potężny zamach toporem",
            damage: heavyDmg,
            color: "#fb923c"
          };
        } else {
          this.intent = {
            type: "attack",
            label: `⚔️ Cios [${Math.round(this.atak)}]`,
            desc: "Podstawowy atak topornika",
            damage: Math.round(this.atak),
            color: "#fed7aa"
          };
        }
      }
    } else if (arch.id === "rogue") {
      const roll = generateRandomNumber(1, 100);
      if (roll <= 35) {
        const critDmg = Math.round(this.atak * (arch.critMultiplier ?? 1.50));
        this.intent = {
          type: "rogue_crit",
          label: `🗡️ Z Cienia [${critDmg}]`,
          desc: "Cios z zaskoczenia gwarantujący trafienie krytyczne!",
          damage: critDmg,
          color: "#f43f5e"
        };
      } else if (roll <= 60) {
        this.intent = {
          type: "rogue_dodge",
          label: `💨 Zwinny Unik [${Math.round(this.atak * 0.8)}]`,
          desc: "Zasłona cienia – 50% szans na uniknięcie ataku gracza!",
          damage: Math.round(this.atak * 0.8),
          color: "#38bdf8"
        };
      } else {
        this.intent = {
          type: "attack",
          label: `🗡️ Pchnięcie [${Math.round(this.atak)}]`,
          desc: "Szybkie pchnięcie sztyletem",
          damage: Math.round(this.atak),
          color: "#fed7aa"
        };
      }
    } else if (arch.id === "elite") {
      const roll = generateRandomNumber(1, 100);
      if (roll <= 40) {
        const crushDmg = Math.round(this.atak * arch.crushMultiplier);
        this.intent = {
          type: "elite_crush",
          label: `👑 Tąpnięcie [${crushDmg}]`,
          desc: "Wstrząsające uderzenie giganta",
          damage: crushDmg,
          color: "#facc15"
        };
      } else {
        this.intent = {
          type: "attack",
          label: `⚔️ Miażdżenie [${Math.round(this.atak)}]`,
          desc: "Zwykły cios elity",
          damage: Math.round(this.atak),
          color: "#fed7aa"
        };
      }
    } else {
      this.intent = {
        type: "attack",
        label: `⚔️ Atak [${Math.round(this.atak)}]`,
        desc: "Zwykły atak fizyczny",
        damage: Math.round(this.atak),
        color: "#fed7aa"
      };
    }
    return this.intent;
  }

  playAttackAnimation(cardImgEl = null) {
    if (this.attackSprite) {
      const targetImg = cardImgEl || (typeof encounterManager !== "undefined" && encounterManager?.enemies?.length > 1 ? null : obrazki);
      if (targetImg) {
        targetImg.src = this.attackSprite;
        setTimeout(() => {
          targetImg.src = this.idleSprite || this.sprite;
        }, 380);
      }
    }
    try {
      if (this.dzwiek) {
        const soundSrc = this.dzwiek.src || this.dzwiek.currentSrc || "audio";
        console.log(`%c[ENEMY AUDIO] 🔊 Atak potwora "${this.title}": ${soundSrc}`, "color: #eab308; font-weight: bold;");
        this.dzwiek.currentTime = 0;
        this.dzwiek.play()?.catch(() => {});
      }
    } catch (e) {}
  }

  playHurtAnimation(cardImgEl = null) {
    if (this.hurtSprite) {
      const targetImg = cardImgEl || (typeof encounterManager !== "undefined" && encounterManager?.enemies?.length > 1 ? null : obrazki);
      if (targetImg) {
        targetImg.src = this.hurtSprite;
        setTimeout(() => {
          targetImg.src = this.idleSprite || this.sprite;
        }, 220);
      }
    }
  }

  generujArchetyp(archetypeKey, specificSprite = null, specificTitle = null) {
    this.affixDeathCounted = false;
    this.affixChill = false;
    if (this.bossExist === false) {
      // A new archetype roll starts a new pool; never reuse the previous room.
      this.baseSoloHp = null;
      this.baseSoloAtk = null;
      this.nodeMutation = null;
      this.isEnraged = false;
      this.isGroupScaled = false;
      this.potionCount = 1;
      const arch = ENEMY_ARCHETYPES[archetypeKey] || ENEMY_ARCHETYPES.berserker;
      this.archetype = arch;
      
      const chamberMult = 1 + Math.max(0, (nroffight - 1)) * 0.10;
      const baseAtk = generateRandomNumber(11, 15) + mods.enemymodatak;
      const baseHp = generateRandomNumber(95, 130) + mods.enemymodhp;

      let earlyEqNerfMult = 1.0;
      const currentFloor = (typeof stage !== "undefined" && stage && stage[1]) ? stage[1] : 1;
      const currentWorld = (typeof stage !== "undefined" && stage && stage[0]) ? stage[0] : 1;
      const equippedCount = (typeof wearingarray !== "undefined")
        ? wearingarray.filter((slot) => slot && slot.hasitem && slot.item).length
        : 0;

      if (currentWorld === 1 && currentFloor <= 3) {
        if (equippedCount === 0) {
          earlyEqNerfMult = 0.85;
        } else if (equippedCount <= 2) {
          earlyEqNerfMult = 0.90;
        }
      }

      this.atak = Math.max(6, Math.round(baseAtk * arch.attackMultiplier * chamberMult * earlyEqNerfMult));
      this.hp = Math.max(50, Math.round(baseHp * arch.hpMultiplier * chamberMult * earlyEqNerfMult));
      this.maxhp = this.hp;
      this.dzwiek = this.losujdzwiek(arch);
      
      this.sprite = specificSprite || arch.sprites[generateRandomNumber(0, arch.sprites.length - 1)];
      this.idleSprite = this.sprite;
      this.attackSprite = arch.attackSprite || null;
      this.hurtSprite = arch.hurtSprite || null;
      this.title = specificTitle || arch.titles[generateRandomNumber(0, arch.titles.length - 1)];
      this.burn = null;
      this.poison = { stacks: 0, damagePerStack: 0, turns: 0 };
      this.affixChill = false;
      this.chillReduction = 0;
      this.chillSource = null;
      this.thawing = false;
      this.stunned = false;
      this.stunImmuneUntilAction = false;
      this.stunWeaken = false;
      this.shadowMarked = false;
      this.rollIntent();
      obrazki.src = this.sprite;
      obrazki.classList.add("is-animated");
      
      updatefightstats(gracz, currentMonster);
    }
  }
  generujnowego() {
    if (typeof Healpot !== "undefined" && Healpot) {
      Healpot.canheal = true;
      turnsbeforepotion = 0;
      Healpot.Odswiezinstancje?.();
    }
    phase3ApplyDividendBarrier();
    this.baseSoloHp = null;
    this.baseSoloAtk = null;
    this.bossExist = false;
    this.bosstype = null;
    this.bossVariant = null;
    this.specialCasted = false;
    const keys = ["berserker", "tank", "rogue", "mage"];
    const chosenKey = keys[generateRandomNumber(0, keys.length - 1)];
    this.generujArchetyp(chosenKey);
  }
  generujbossa() {
    if (nroffight === 6) {
      if (stage[0] === 1 && stage[1] === 10) {
        this.generujUFO();
      } else if (stage[0] === 1 && stage[1] === 5) {
        this.generujIgnisa();
      } else {
        this.bossExist = true;
        this.bosstype = "Normal";
        this.archetype = null;
        this.specialCasted = false;

        // Rotacja 3 bossów na zwykłych piętrach z animacjami idle, attack i hurt
        const bossPool = [
          {
            variant: "SkeletonKing",
            title: "Król Szkieletów",
            sprite: "img/enemies/animated/boss_skeleton_king_idle.png",
            idleSprite: "img/enemies/animated/boss_skeleton_king_idle.png",
            attackSprite: "img/enemies/animated/boss_skeleton_king_attack.png",
            hurtSprite: "img/enemies/animated/boss_skeleton_king_hurt.png",
            announcement: "KRÓL SZKIELETÓW POWSTAŁ! 💀👑",
            hpMult: 1.0,
            atkMult: 1.0,
          },
          {
            variant: "MagmaColossus",
            title: "Magmowy Kolos",
            sprite: "img/enemies/animated/boss_magma_colossus_idle.png",
            idleSprite: "img/enemies/animated/boss_magma_colossus_idle.png",
            attackSprite: "img/enemies/animated/boss_magma_colossus_attack.png",
            hurtSprite: "img/enemies/animated/boss_magma_colossus_hurt.png",
            announcement: "MAGMOWY KOLOS NADCHODZI! 🔥🌋",
            hpMult: 1.25,
            atkMult: 1.05,
          },
          {
            variant: "ShadowGargoyle",
            title: "Cień Otchłani",
            sprite: "img/enemies/animated/boss_shadow_gargoyle_idle.png",
            idleSprite: "img/enemies/animated/boss_shadow_gargoyle_idle.png",
            attackSprite: "img/enemies/animated/boss_shadow_gargoyle_attack.png",
            hurtSprite: "img/enemies/animated/boss_shadow_gargoyle_hurt.png",
            announcement: "CIEŃ OTCHŁANI SZYBUJE Z GÓRY! 🌑🦇",
            hpMult: 0.92,
            atkMult: 1.15,
          }
        ];

        const curFloor = (typeof stage !== "undefined" && stage && stage[1]) ? stage[1] : 1;
        const chosenBoss = bossPool[(curFloor - 1) % bossPool.length];

        this.bossVariant = chosenBoss.variant;
        this.title = chosenBoss.title;
        this.idleSprite = chosenBoss.idleSprite || chosenBoss.sprite;
        this.attackSprite = chosenBoss.attackSprite || null;
        this.hurtSprite = chosenBoss.hurtSprite || null;
        this.sprite = this.idleSprite;

        const randatak = Math.round((generateRandomNumber(26, 34) + mods.enemymodatak * 2) * chosenBoss.atkMult);
        const randhp = Math.round((generateRandomNumber(360, 480) + mods.enemymodhp * 3) * chosenBoss.hpMult);

        // Osłabienie bossa na piętrach 1-2 jeśli gracz ma mało EQ
        let bossNerfMult = 1.0;
        const curWorld = (typeof stage !== "undefined" && stage && stage[0]) ? stage[0] : 1;
        const eqCount = (typeof wearingarray !== "undefined")
          ? wearingarray.filter((slot) => slot && slot.hasitem && slot.item).length
          : 0;
        if (curWorld === 1 && curFloor <= 2 && eqCount <= 2) {
          bossNerfMult = 0.88;
        }

        this.atak = Math.max(14, Math.round(randatak * bossNerfMult));
        this.hp = Math.max(150, Math.round(randhp * bossNerfMult));
        this.maxhp = this.hp;
        this.potionCount = 0;
        this.rollIntent();
        updatefightstats(gracz, currentMonster);
        kulki.forEach((item) => item.classList.add("kolorowekolka"));
        obrazki.src = this.sprite;
        obrazki.classList.remove("is-animated");
        obrazki.style.display = "block";
        const bf = document.querySelector("#battlefield-enemies");
        if (bf) bf.style.display = "none";
        if (typeof encounterManager !== "undefined") {
          encounterManager.enemies = [{ id: 0, monster: this, isDead: false }];
          encounterManager.currentTargetIndex = 0;
        }
        updateSoloIntentUI(this);
        Dialog.PokazNapisMain(chosenBoss.title.toUpperCase());
        showCombatEffect(chosenBoss.announcement, "critical");
      }
    }
  }
  generujIgnisa() {
    this.bossExist = true;
    this.bosstype = "Ignis";
    this.bossVariant = "Ignis";
    this.archetype = null;
    this.specialCasted = false;
    this.title = "Ignis – Starożytny Kuźnik Dusz";
    this.sprite = "img/enemies/boss_ignis.jpg";
    this.attackSprite = null;
    this.hurtSprite = null;
    this.idleSprite = this.sprite;
    this.dzwiek = this.losujdzwiek();

    this.atak = Math.round(38 + mods.enemymodatak * 2.2);
    this.hp = Math.round(750 + mods.enemymodhp * 3.5);
    this.maxhp = this.hp;
    this.potionCount = 0;
    this.rollIntent();

    updatefightstats(gracz, currentMonster);
    kulki.forEach((item) => item.classList.add("kolorowekolka"));
    obrazki.src = this.sprite;
    obrazki.classList.remove("is-animated");
    obrazki.style.display = "block";
    const bf = document.querySelector("#battlefield-enemies");
    if (bf) bf.style.display = "none";
    if (typeof encounterManager !== "undefined") {
      encounterManager.enemies = [{ id: 0, monster: this, isDead: false }];
      encounterManager.currentTargetIndex = 0;
    }
    updateSoloIntentUI(this);

    Dialog.PokazNapisMain("IGNIS – KUŹNIK DUSZ!");
    showCombatEffect("🔥 KUŹNIK DUSZ PRZYBYŁ! 🔨", "critical");
    document.querySelector(".swordsound")?.play();
  }
  MajorBoss() {
    this.bossExist = true;
    RP = true;
    updatefightstats(gracz, currentMonster);
    kulki.forEach((item) => item.classList.add("kolorowekolka"));
    document.querySelector(".website").classList.toggle("Blackout"); // 2S Animacji
    setTimeout(() => obrazki.classList.toggle("FadeOut"), 2000); // 1S Animacji
    setTimeout(
      () =>
        (document.body.style.backgroundImage = 'url("img/UfoBackground.jpg")'),
      2500
    );
  }
  static wascasted = false;
  static ignisCasted = false;
  static stolendmg = 0;
  bossSpecialAtk(type) {
    if (this.hp >= Math.round(this.maxhp / 2)) {
      return;
    }
    const variant = this.bossVariant || type;
    if (variant === "Ignis") {
      if (Monster.ignisCasted === false) {
        Monster.ignisCasted = true;
        Dialog.PokazNapis(
          "*Ignis uderza gigantycznym młotem w kowadło dusz! Fala lawy i iskier przetacza się przez komnatę!*"
        );
        showCombatEffect("PŁOMIENNY MŁOT DUSZ! 🔥🔨", "critical");
        combatStatus?.applyPlayerBurn(Math.max(6, Math.round(this.atak * 0.35)), 3, this);
        document.querySelector("#fireboltaudio")?.play();
      }
    } else if (variant === "UFO") {
      if (Monster.wascasted === false) {
        Monster.wascasted = true;
        Dialog.PokazNapis(
          `*UFO zaczyna wydawac dziwne dzwieki, czujesz nagłe przyciąganie nie możesz się oprzeć.* UFO zabiera ci ${Math.floor(
            gracz.atak * 0.3
          )} Ataku`
        );
        setTimeout(() => {
          RP = true;
          Monster.stolendmg = Math.floor(gracz.atak * 0.3);
          animateValue(
            FirstATK,
            gracz.atak,
            gracz.atak - Monster.stolendmg,
            500
          );
          animateValue(
            SecondATK,
            currentMonster.atak,
            currentMonster.atak + Monster.stolendmg,
            500
          );
          gracz.atak -= Monster.stolendmg;
          currentMonster.atak += Monster.stolendmg;
        }, 2500);
        Dialog.PokazNapisMain("PORWANIE");
        Dialog.UkryjNapis(10000);
        setTimeout(() => {
          RP = false;
        }, 6000);
      }
    } else if (variant === "SkeletonKing") {
      if (!this.specialCasted) {
        this.specialCasted = true;
        Dialog.PokazNapis("*Król Szkieletów wznosi przeklęty miecz! Mroczna tarcza kości osłania władcę!*");
        showCombatEffect("TARCZA KOŚCI! 💀🛡️", "critical");
        this.hp = Math.min(this.maxhp, this.hp + Math.round(this.maxhp * 0.15));
        updatefightstats(gracz, this);
      }
    } else if (variant === "MagmaColossus") {
      if (!this.specialCasted) {
        this.specialCasted = true;
        Dialog.PokazNapis("*Magmowy Kolos uderza w ziemię! Płynna magma tryska spod posadzki!*");
        showCombatEffect("ERUPCJA MAGMY! 🔥🌋", "critical");
        combatStatus?.applyPlayerBurn(Math.max(8, Math.round(this.atak * 0.40)), 3, this);
      }
    } else if (variant === "ShadowGargoyle") {
      if (!this.specialCasted) {
        this.specialCasted = true;
        Dialog.PokazNapis("*Cień Otchłani wydaje przeraźliwy skowyt! Twoja mana zostaje wyssana!*");
        showCombatEffect("SKOWYT PUSTKI! 🌑👻", "critical");
        gracz.mana = Math.max(0, gracz.mana - 2);
        updateManaDisplay();
      }
    }
  }
  generujUFO() {
    this.MajorBoss(); // 3 sekundy za dialogami
    this.bossExist = true;
    this.bosstype = "UFO";
    this.bossVariant = "UFO";
    this.archetype = null;
    this.specialCasted = false;
    this.sprite = "img/enemies/UfoLichwaly.png";
    this.attackSprite = null;
    this.hurtSprite = null;
    this.idleSprite = this.sprite;
    Dialog.PokazNapis(
      "*Przeszukales cala jaskinie jednak po Piotrku nie ma ani sladu, widzisz wyjscie z jaskinii, jednak przy wyjsciu zauwazasz dziwne metalowe drzwi*",
      3000
    );
    Dialog.UkryjNapis(10000);
    Dialog.PokazNapis(
      "*Nagle do jaskinii od wejścia wlatuje UFO. Przypominasz sobie To jest UFO którym przyleciał Jarek Lichwala. Aby cie uratować.*",
      12000
    );
    Dialog.UkryjNapis(22000);
    Dialog.PokazNapis(
      "*UFO Podlatuje do ciebie Agresywnie, Kiedy jestes zajęty z drzwi wybiega Lichwala.*-Lichwala Stoj! *Zdaje sie ciebie ignorowac Ufo Wystrzeliwuje laser. Pokonaj Je!*",
      24000
    );
    Dialog.UkryjNapis(34000);
    setTimeout(() => {
      Dialog.PokazNapisMain("UFO Lichwaly");
      document.querySelector(".website").classList.toggle("Blackout");
    }, 36000);
    setTimeout(() => {
      obrazki.classList.add("FadeIn");
      obrazki.src = "img/enemies/UfoLichwaly.png";
      setTimeout(() => {
        obrazki.classList.remove("FadeOut");
        obrazki.classList.remove("FadeIn");
      }, 2000);
      this.atak = 60;
      this.hp = 1000;
      this.maxhp = this.hp;
      this.potionCount = 0;
      this.rollIntent();
      RP = false;
      firstplayer = false;
      updatefightstats(gracz, currentMonster);
    }, 38000);
    setTimeout(() => {
      Dialog.MainDisplay.classList.toggle("FadeIn");
      Dialog.MainDisplay.classList.toggle("FadeOut");
    }, 42000);
  }
  wyczyscpobossie() {
    if (this.bosstype === "UFO") {
      if (this.hp <= 0 && this.bossExist === true) {
        obrazki.classList.add("FadeOut");
        gracz.atak += Monster.stolendmg;
        animateValue(FirstATK, gracz.atak, gracz.atak + Monster.stolendmg, 500);
        this.bosstype = "Normal";
        this.bossVariant = null;
        this.specialCasted = false;
        stage[0]++;
        stage[1] = 1;
        mods.RecalculateMods();
        updatestage();
        for (let i of kulki) {
          i.classList.remove("wypelnione");
          i.classList.remove("kolorowekolka");
          this.bossExist = false;
          nroffight = 1;
          bossloot = true;
        }
        if (gracz.tempFloorAtk) gracz.atak = Math.max(1, gracz.atak - gracz.tempFloorAtk);
        if (gracz.tempFloorMagia) gracz.magia = Math.max(0, gracz.magia - gracz.tempFloorMagia);
        gracz.tempFloorAtk = 0;
        gracz.tempFloorMagia = 0;
        gracz.tempFloorGoldBonus = 0;
        gracz.holyWeaponBuff = false;
        if (typeof updateBuffsUI === "function") updateBuffsUI();
        ZmienPoziom(); //TODO Dodac nowe poziomy
        if (typeof dungeonMap !== "undefined" && dungeonMap) {
          dungeonMap.generateNewFloor(stage[0], stage[1]);
          setTimeout(() => {
            if (typeof dungeonMapUI !== "undefined" && dungeonMapUI) {
              dungeonMapUI.open(dungeonMap, false, onDungeonNodeSelected);
            }
          }, 1200);
        }
        save();
      }
    } else {
      if (this.hp <= 0 && this.bossExist === true) {
        this.bosstype = "Normal";
        this.bossVariant = null;
        this.specialCasted = false;
        Monster.ignisCasted = false;
        stage[1]++;
        updatestage();
        mods.RecalculateMods();
        for (let i of kulki) {
          i.classList.remove("wypelnione");
          i.classList.remove("kolorowekolka");
          this.bossExist = false;
          nroffight = 1;
          bossloot = true;
        }
        if (gracz.tempFloorAtk) gracz.atak = Math.max(1, gracz.atak - gracz.tempFloorAtk);
        if (gracz.tempFloorMagia) gracz.magia = Math.max(0, gracz.magia - gracz.tempFloorMagia);
        gracz.tempFloorAtk = 0;
        gracz.tempFloorMagia = 0;
        gracz.tempFloorGoldBonus = 0;
        gracz.holyWeaponBuff = false;
        if (typeof updateBuffsUI === "function") updateBuffsUI();
        dungeonPathManager?.onFloorReset();
        // Post-boss transition: Immediately generate new floor map and open dungeon map selection!
        if (typeof dungeonMap !== "undefined" && dungeonMap) {
          dungeonMap.generateNewFloor(stage[0], stage[1]);
          obrazki.style.display = "none";
          document.querySelector("#solo-enemy-intent")?.classList.add("hidden");
          setTimeout(() => {
            if (typeof dungeonMapUI !== "undefined" && dungeonMapUI) {
              dungeonMapUI.open(dungeonMap, false, onDungeonNodeSelected);
            }
          }, 400);
        }
        save();
      }
    }
    bossloot = true;
  }
  losujdzwiek(arch = null) {
    if (arch && arch.sound) {
      try {
        const audio = new Audio(arch.sound);
        audio.volume = 0.85;
        return audio;
      } catch (e) {}
    }
    if (this.bossExist) {
      if (this.bossVariant === "SkeletonKing") {
        try {
          const audio = new Audio("img/Monster3.mp3");
          audio.volume = 0.9;
          return audio;
        } catch (e) {}
      } else if (this.bossVariant === "MagmaColossus") {
        try {
          const audio = new Audio("img/Monster2.mp3");
          audio.volume = 0.9;
          return audio;
        } catch (e) {}
      } else if (this.bossVariant === "ShadowGargoyle") {
        try {
          const audio = new Audio("img/Monster1.mp3");
          audio.volume = 0.9;
          return audio;
        } catch (e) {}
      }
    }
    const rand = generateRandomNumber(0, 2);
    return this.sounds?.[rand] || new Audio("img/Monster1.mp3");
  }
}
function ZmienPoziom() {
  RP = true;
  document.querySelector(".website").classList.toggle("Blackout");
  changeBackgroundImage("img/Controlroom.jpg", 1500);
  obrazki.classList.add("FadeOut");
  setTimeout(() => {
    if (stage[0] === 2) {
      setTimeout(() => {
        Dialog.PokazNapis(
          "*UFO kupiło dużo czasu, otwierasz drzwi w których znajduje się pokój, nigdy nie widziales takiej technologii. znajdujesz na nim dziwnie wyglądającą broń. Lichwala zostawil swoj replikator atomomowy*"
        );
        setTimeout(function () {
          document.querySelector(".website").classList.toggle("Blackout");
        }, 6000);
        Dialog.UkryjNapis(10000);
        Dialog.PokazNapis(
          "*Wychodzisz z pomieszczenia, Zastanawisz sie gdzie się udał Jarosław Lichwała, dziwnie się zachowywał, wychodząć z  Jaskinii czujesz się dziwnie, to nie jest zwyczajny las. Czujesz się wyjątkowo nieswojo. *",
          11000
        );
        setTimeout(() => {
          AddItem(ReplikatorAtomowy);
        }, 8000);
        Dialog.UkryjNapis(20000);
        setTimeout(() => {
          document.querySelector(".website").classList.toggle("Blackout");
          changeBackgroundImage("img/Forest.jpg", 2000);
        }, 17000);
        setTimeout(() => {
          document.querySelector(".website").classList.toggle("Blackout");
          obrazki.classList.remove("FadeOut");
          RP = false;
          firstplayer = false;
          bossesbeaten.First = true;
          save();
        }, 20000);
      });
    }
  }, 3000);
}
let gracz = new Player(5, 100, 5, 5);
let currentMonster = new Monster(15, 80);
let astrologyTree;
let combatStatus;
let weaponCharge = 0;
let equippedEnchantmentId = null;
let treasureChestModal;
let dungeonPathManager;
let dungeonMap;
let dungeonMapUI;
let characterSheetModal;
class AstrologyTree {
  constructor() {
    this.killsSinceRenewal = 0;
    this.nodes = {
      starstrike: { prerequisite: null, rank: 0 },
      arcaneAlignment: { prerequisite: "starstrike", rank: 0 },
      manaSurge: { prerequisite: "arcaneAlignment", rank: 0 },
      lunarWard: { prerequisite: null, rank: 0 },
      vitalOrbit: { prerequisite: "lunarWard", rank: 0 },
      starlight: { prerequisite: "vitalOrbit", rank: 0 },
      gildedPath: { prerequisite: null, rank: 0 },
      sagesComet: { prerequisite: "gildedPath", rank: 0 },
      cosmicMerchant: { prerequisite: "sagesComet", rank: 0 },
    };
    this.maxRank = 25;
    this.pointDisplay = document.querySelector(".astrology-points");
    this.buttons = document.querySelectorAll(".astro-node");
    this.buttons.forEach((button) => {
      button.addEventListener("click", () => this.upgrade(button.dataset.astroNode));
      button.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        this.upgradeMax(button.dataset.astroNode);
      });
    });
    const resetBtn = document.querySelector(".reset-astrology-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => this.resetTree());
    }
    this.render();
  }
  rank(node) {
    return this.nodes[node]?.rank ?? 0;
  }
  totalPoints() {
    return Math.max(0, Math.floor(gracz.astrologia));
  }
  spentPoints() {
    return Object.values(this.nodes).reduce((total, node) => total + node.rank, 0);
  }
  availablePoints() {
    return Math.max(0, this.totalPoints() - this.spentPoints());
  }
  maximumMana() {
    return gracz.magia + this.rank("manaSurge");
  }
  get modifiers() {
    return {
      criticalChance: this.rank("starstrike"),
      magicDamageMultiplier: 1 + this.rank("arcaneAlignment") / 100,
      damageTakenMultiplier: 1 - this.rank("lunarWard") / 100,
      potionHealingMultiplier: 0.25 + this.rank("vitalOrbit") / 100,
      goldMultiplier: 1 + this.rank("gildedPath") / 100,
      xpMultiplier: 1 + this.rank("sagesComet") / 100,
      shopRefreshCost: 50 - this.rank("cosmicMerchant"),
    };
  }
  canUpgrade(node) {
    const skill = this.nodes[node];
    return (
      skill &&
      skill.rank < this.maxRank &&
      this.availablePoints() > 0 &&
      (!skill.prerequisite || this.rank(skill.prerequisite) >= this.maxRank)
    );
  }
  upgrade(node) {
    if (!this.canUpgrade(node)) return;
    this.nodes[node].rank++;
    this.render();
    if (typeof updateBuffsUI === "function") updateBuffsUI();
    updateManaDisplay();
    save();
  }
  upgradeMax(node) {
    if (!this.canUpgrade(node)) return;
    const skill = this.nodes[node];
    const pointsToAdd = Math.min(this.maxRank - skill.rank, this.availablePoints());
    if (pointsToAdd <= 0) return;
    skill.rank += pointsToAdd;
    this.render();
    if (typeof updateBuffsUI === "function") updateBuffsUI();
    updateManaDisplay();
    save();
    showCombatEffect(`+${pointsToAdd} ASTRAL POINTS ⭐`, "enchant");
  }
  validateSpentPoints() {
    const total = this.totalPoints();
    const spent = this.spentPoints();
    if (spent > total) {
      Object.keys(this.nodes).forEach((k) => {
        this.nodes[k].rank = 0;
      });
      if (typeof Spell !== "undefined" && Spell.SpellsArray) {
        Spell.SpellsArray.forEach((item) => item.RecalculateDmg?.());
      }
      if (gracz && typeof getPlayerMaxMana === "function" && gracz.mana > getPlayerMaxMana()) {
        gracz.mana = getPlayerMaxMana();
      }
      this.render();
      if (typeof updateManaDisplay === "function") updateManaDisplay();
      if (typeof save === "function") save();
      if (typeof Dialog !== "undefined" && typeof Dialog.PokazNapisMain === "function") {
        Dialog.PokazNapisMain("Astrologia się zmieniła! Punkty w drzewku zostały zresetowane – rozdaj je na nowo!");
      }
      if (typeof showCombatEffect === "function") {
        showCombatEffect("RESET KONSTELACJI! ⭐", "enchant");
      }
      const healAudio = document.querySelector("#HealAudio");
      if (healAudio && typeof healAudio.play === "function") {
        healAudio.play().catch(() => {});
      }
    }
  }
  resetTree(cost = 100) {
    if (this.spentPoints() === 0) {
      alert("Nie wydano jeszcze żadnych punktów Astrologii.");
      return;
    }
    if (gold.amount < cost) {
      alert(`Potrzebujesz ${cost} Yangów, aby zresetować konstelacje!`);
      return;
    }
    gold.amount -= cost;
    if (gold.display) {
      gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
    }
    Object.keys(this.nodes).forEach((node) => {
      this.nodes[node].rank = 0;
    });
    this.render();
    updateManaDisplay();
    save();
    showCombatEffect("CONSTELLATIONS RESET", "enchant");
    updateBuffsUI();
  }
  restore(savedNodes, savedKills) {
    if (savedNodes) {
      Object.keys(this.nodes).forEach((node) => {
        const savedRank = savedNodes[node];
        this.nodes[node].rank = Number.isFinite(savedRank)
          ? Math.min(this.maxRank, Math.max(0, savedRank))
          : savedRank === true
          ? 1
          : 0;
      });
    }
    this.killsSinceRenewal = savedKills ?? 0;
    this.render();
  }
  description(node) {
    const rank = this.rank(node);
    const descriptions = {
      starstrike: `${rank}% chance for sword attacks to deal double damage`,
      arcaneAlignment: `magic damage +${rank}%`,
      manaSurge: `maximum mana +${rank}`,
      lunarWard: `enemy damage reduced by ${rank}%`,
      vitalOrbit: `healing potions restore an extra ${rank}% max HP`,
      starlight: `every fourth kill heals ${rank}% max HP`,
      gildedPath: `gold from enemies +${rank}%`,
      sagesComet: `experience from enemies +${rank}%`,
      cosmicMerchant: `shop refresh costs ${50 - rank} gold`,
    };
    return descriptions[node];
  }
  render() {
    this.pointDisplay.innerHTML = `Astrology points: ${this.availablePoints()} available · ${this.spentPoints()}/${this.totalPoints()} invested`;
    if (RefreshShopButton) {
      const refreshCost = this.modifiers.shopRefreshCost;
      RefreshShopButton.innerHTML = `Refresh Shop<br>${refreshCost}<img src="img/coins.svg" alt="Coins image" />`;
    }
    this.buttons.forEach((button) => {
      const node = button.dataset.astroNode;
      const rank = this.rank(node);
      button.classList.toggle("is-unlocked", rank > 0);
      button.disabled = !this.canUpgrade(node);
      button.querySelector("small").innerHTML = `${rank} / ${this.maxRank} · ${this.description(node)}`;
    });
    document.querySelectorAll(".astro-link").forEach((link, index) => {
      const branches = [
        ["starstrike", "arcaneAlignment"],
        ["arcaneAlignment", "manaSurge"],
        ["lunarWard", "vitalOrbit"],
        ["vitalOrbit", "starlight"],
        ["gildedPath", "sagesComet"],
        ["sagesComet", "cosmicMerchant"],
      ];
      link.classList.toggle("is-powered", this.rank(branches[index][0]) >= this.maxRank);
    });
  }
  onEnemyDefeated() {
    if (this.rank("starlight") > 0) {
      this.killsSinceRenewal++;
      if (this.killsSinceRenewal >= 4) {
        this.killsSinceRenewal = 0;
        gracz.hp = Math.min(
          liczmaxhp(),
          gracz.hp + liczmaxhp() * (this.rank("starlight") / 100)
        );
        Dialog.PokazNapisMain("STARLIGHT RENEWAL");
      }
    }
  }
}
class Phase3AstrologyTree {
  constructor() {
    this.version = 3;
    this.paths = Phase3Rules.PATHS;
    this.nodeDefs = Object.fromEntries(this.paths.flatMap(path => path.nodes.map(node => [node.id, { ...node, pathId: path.id }])));
    this.nodes = Object.fromEntries(Object.keys(this.nodeDefs).map(id => [id, { rank: 0 }]));
    this.investmentOrder = [];
    this.activeMasteries = [];
    this.selectedPath = "iron";
    this.killsSinceRenewal = 0;
    this.pointDisplay = document.querySelector(".astrology-points");
    this.tree = document.querySelector(".astrology-tree");
    this.bind();
    this.render();
  }
  bind() {
    if (!this.tree) return;
    this.tree.addEventListener("click", event => {
      const pathButton = event.target.closest("[data-astro-path]");
      if (pathButton) { this.selectedPath = pathButton.dataset.astroPath; this.render(); return; }
      const masteryButton = event.target.closest("[data-toggle-mastery]");
      if (masteryButton) { this.toggleMastery(masteryButton.dataset.toggleMastery); return; }
      const nodeButton = event.target.closest("[data-astro-node]");
      if (nodeButton) this.upgrade(nodeButton.dataset.astroNode);
    });
    this.tree.addEventListener("contextmenu", event => {
      const nodeButton = event.target.closest("[data-astro-node]");
      if (!nodeButton) return;
      event.preventDefault();
      this.upgradeMax(nodeButton.dataset.astroNode);
    });
    document.querySelector(".reset-astrology-btn")?.addEventListener("click", () => this.resetTree());
  }
  totalPoints() { return Math.max(0, Math.floor(gracz.astrologia)); }
  purchasedRank(id) { return this.nodes[id]?.rank || 0; }
  spentPoints() { return this.investmentOrder.reduce((sum, id) => sum + (this.nodeDefs[id]?.cost || 1), 0); }
  availablePoints() { return Math.max(0, this.totalPoints() - this.spentPoints()); }
  effectiveRanks() {
    let remaining = this.totalPoints();
    const ranks = Object.fromEntries(Object.keys(this.nodes).map(id => [id, 0]));
    for (const id of this.investmentOrder) {
      const def = this.nodeDefs[id], cost = def?.cost || 1;
      if (!def || remaining < cost) continue;
      const path = this.paths.find(p => p.id === def.pathId);
      if (def.kind === "branch" && ranks[path.nodes.find(n => n.kind === "core").id] < 25) continue;
      if (def.kind === "mastery" && !path.nodes.filter(n => n.kind === "branch").some(n => ranks[n.id] >= 25)) continue;
      ranks[id]++;
      remaining -= cost;
    }
    return ranks;
  }
  rank(id) { return this.effectiveRanks()[id] || 0; }
  maximumMana() { return Math.max(1, gracz.magia + this.rank("arcaneMana")); }
  get modifiers() {
    return {
      criticalChance: this.rank("shadowCore") * .6,
      criticalDamageBonus: this.rank("shadowCrit") * .016,
      weakCritMultiplier: 1 + this.rank("shadowWeak") * .008,
      magicDamageMultiplier: 1 + this.rank("arcaneCore") / 100,
      magicCostMultiplier: 1 - this.rank("arcaneCost") * .006,
      physicalDamageMultiplier: 1,
      physicalPerMomentum: this.rank("ironCore") * .002,
      armorPierce: this.rank("ironPierce") * .012,
      chargedDamageMultiplier: 1 + this.rank("ironCharge") / 100,
      damageTakenMultiplier: Math.max(.25, 1 - this.rank("bastionCore") / 100),
      potionHealingMultiplier: 1,
      potionBarrierPercent: this.rank("alchemyCore") * .004,
      tacticalPotionMultiplier: 1 + this.rank("alchemyCatalyst") * .008,
      hotMultiplier: 1 + this.rank("alchemyHot") / 100,
      goldMultiplier: 1 + this.rank("wealthCore") / 100,
      xpMultiplier: 1,
      shopRefreshCost: 50,
      shopDiscountMultiplier: 1 - this.rank("wealthDiscount") * .006,
      burnDamageMultiplier: 1 + this.rank("flameCore") / 100,
      burnExtraTurns: this.rank("flameDuration") >= 25 ? 2 : this.rank("flameDuration") >= 10 ? 1 : 0,
      fireAgainstBurningMultiplier: 1 + this.rank("flameDirect") * .008,
      poisonDamageMultiplier: 1 + this.rank("venomCore") / 100,
      chillReduction: this.rank("frostCore") ? (.05 + (this.rank("frostCore") - 1) * .00625) : 0,
      frostPhysicalMultiplier: 1 + this.rank("frostPhysical") * .008,
      frostMagicMultiplier: 1 + this.rank("frostMagic") * .008
    };
  }
  prerequisitesMet(id, ranks = null) {
    const def = this.nodeDefs[id];
    if (!def) return false;
    const current = ranks || Object.fromEntries(Object.keys(this.nodes).map(key => [key, this.purchasedRank(key)]));
    const path = this.paths.find(p => p.id === def.pathId);
    if (def.kind === "core") return true;
    if (def.kind === "branch") return current[path.nodes.find(n => n.kind === "core").id] >= 25;
    return path.nodes.filter(n => n.kind === "branch").some(n => current[n.id] >= 25);
  }
  canUpgrade(id) {
    const def = this.nodeDefs[id];
    return Boolean(def && this.purchasedRank(id) < def.max && this.availablePoints() >= (def.cost || 1) && this.prerequisitesMet(id));
  }
  transact(id, amount) {
    const def = this.nodeDefs[id];
    let added = 0;
    while (added < amount && this.canUpgrade(id)) {
      this.nodes[id].rank++;
      this.investmentOrder.push(id);
      added++;
    }
    if (!added) return 0;
    if (def.kind === "mastery" && this.activeMasteries.length < 2) this.activeMasteries.push(id);
    this.activeMasteries = [...new Set(this.activeMasteries)].filter(key => this.rank(key) > 0).slice(0, 2);
    this.render();
    updateManaDisplay();
    if (typeof updateBuffsUI === "function") updateBuffsUI();
    showCombatEffect(added > 1 ? `+${added} RANG ✦` : "+1 RANGA ✦", def.kind === "mastery" ? "critical" : "enchant");
    save();
    return added;
  }
  upgrade(id) { return this.transact(id, 1); }
  upgradeMax(id) { return this.transact(id, this.nodeDefs[id]?.max || 0); }
  toggleMastery(id) {
    if (!this.rank(id)) return;
    if (this.activeMasteries.includes(id)) this.activeMasteries = this.activeMasteries.filter(key => key !== id);
    else { if (this.activeMasteries.length >= 2) this.activeMasteries.shift(); this.activeMasteries.push(id); }
    this.render();
    if (typeof updateBuffsUI === "function") updateBuffsUI();
    save();
  }
  masteryActive(id) { return this.activeMasteries.includes(id) && this.rank(id) > 0; }
  validateSpentPoints() { this.activeMasteries = this.activeMasteries.filter(id => this.rank(id) > 0).slice(0,2); this.render(); }
  resetTree(cost = 100) {
    if (!this.spentPoints()) return;
    if (gold.amount < cost) { alert(`Potrzebujesz ${cost} Yangów, aby zresetować konstelacje!`); return; }
    gold.amount -= cost;
    Object.values(this.nodes).forEach(node => node.rank = 0);
    this.investmentOrder = [];
    this.activeMasteries = [];
    this.render();
    updateManaDisplay();
    if (typeof updateBuffsUI === "function") updateBuffsUI();
    save();
    showCombatEffect("KONSTELACJE ZRESETOWANE ✦", "enchant");
  }
  restore(savedNodes, savedKills, savedOrder, savedMasteries, savedVersion) {
    Object.values(this.nodes).forEach(node => node.rank = 0);
    if (savedVersion >= 3 && savedNodes) {
      for (const [id, node] of Object.entries(this.nodes)) node.rank = Math.min(this.nodeDefs[id].max, Math.max(0, Number(savedNodes[id]) || 0));
      this.investmentOrder = Array.isArray(savedOrder) ? savedOrder.filter(id => this.nodeDefs[id]) : [];
      if (!this.investmentOrder.length) for (const path of this.paths) for (const def of path.nodes) for (let i=0;i<this.nodes[def.id].rank;i++) this.investmentOrder.push(def.id);
      this.activeMasteries = Array.isArray(savedMasteries) ? savedMasteries.filter(id => this.nodeDefs[id]?.kind === "mastery").slice(0,2) : [];
    } else {
      this.investmentOrder = [];
      this.activeMasteries = [];
    }
    this.killsSinceRenewal = savedKills || 0;
    this.validateSpentPoints();
  }
  description(id) { const def = this.nodeDefs[id]; return def ? def.effect(this.rank(id)) : ""; }
  onEnemyDefeated() {}
  render() {
    if (!this.tree) return;
    const active = this.paths.find(path => path.id === this.selectedPath) || this.paths[0];
    const effective = this.effectiveRanks();
    if (this.pointDisplay) this.pointDisplay.textContent = `Wolne: ${this.availablePoints()} · Zainwestowane: ${this.spentPoints()} · Mistrzostwa: ${this.activeMasteries.length}/2`;
    const nav = this.paths.map(path => {
      const spent = path.nodes.reduce((sum,node) => sum + this.purchasedRank(node.id) * (node.cost || 1),0);
      return `<button type="button" class="astro-path-card ${path.id === active.id ? "selected" : ""}" data-astro-path="${path.id}" style="--path-color:${path.color};background-image:linear-gradient(rgba(3,8,22,.38),rgba(3,8,22,.9)),url('${path.image}')"><strong>${path.name}</strong><small>${path.tagline}</small><span>${spent} pkt</span></button>`;
    }).join("");
    const nodeHtml = active.nodes.map(def => {
      const purchased = this.purchasedRank(def.id), rank = effective[def.id] || 0;
      const locked = !this.prerequisitesMet(def.id);
      const classes = ["astro-star", `kind-${def.kind}`, rank ? "is-unlocked" : "", purchased && rank < purchased ? "is-sleeping" : "", purchased >= def.max ? "is-maxed" : "", this.masteryActive(def.id) ? "is-active-mastery" : "", locked ? "is-locked" : ""].filter(Boolean).join(" ");
      const value = rank === purchased ? `${rank}/${def.max}` : `${rank} aktywne / ${purchased} zakupione`;
      return `<button type="button" class="${classes}" data-astro-node="${def.id}" style="--path-color:${active.color}" aria-label="${def.name}: ${value}"><span class="astro-star-core">✦</span><strong>${def.name}</strong><span class="astro-rank">${value}</span><small>${def.effect(rank)}</small>${locked ? `<em>🔒 ${def.kind === "mastery" ? "Wymaga specjalizacji 25/25" : "Wymaga fundamentu 25/25"}</em>` : ""}</button>`;
    }).join('<span class="astro-energy-line" aria-hidden="true"></span>');
    const mastery = active.nodes.find(n => n.kind === "mastery");
    const masteryToggle = this.purchasedRank(mastery.id) ? `<button type="button" class="astro-mastery-toggle" data-toggle-mastery="${mastery.id}">${this.masteryActive(mastery.id) ? "Dezaktywuj mistrzostwo" : "Aktywuj mistrzostwo"}</button>` : "";
    this.tree.innerHTML = `<nav class="astro-path-grid" aria-label="Dziewięć dróg astrologii">${nav}</nav><section class="astro-detail" style="--path-color:${active.color}"><div class="astro-scene" style="background-image:linear-gradient(rgba(3,8,22,.36),rgba(3,8,22,.76)),url('${active.image}')"><h6>${active.name}</h6><div class="astro-node-map">${nodeHtml}</div></div><aside class="astro-inspector"><h6>${active.tagline}</h6><p>Klik: +1 punkt · PPM: rozdaj maksimum. Fundament otwiera obie specjalizacje. Jedna ukończona specjalizacja otwiera mistrzostwo za 5 punktów.</p>${masteryToggle}<p class="astro-synergy">Synergie wywołują widoczne statusy i akcje w walce.</p></aside></section>`;
  }
}
function getPlayerMaxMana() {
  const base = astrologyTree?.maximumMana() ?? gracz?.magia ?? 5;
return base + (gracz?.bonusMana || 0) + (equipmentAffixes().maxManaBonus || 0);
}
function updateManaDisplay() {
  const base = getPlayerMaxMana() - (gracz?.bonusMana || 0);
  const bonus = gracz?.bonusMana || 0;
  gracz.mana = Math.min(gracz.mana, getPlayerMaxMana());
  if (ManaLeftDisplay) {
    if (bonus > 0) {
      ManaLeftDisplay.innerHTML = `${gracz?.mana ?? 0} / ${base} (+${bonus}) `;
    } else {
      ManaLeftDisplay.innerHTML = `${gracz?.mana ?? 0} / ${base} `;
    }
  }
  refreshCombatSpellSlots();
}
function getCombatSpellCost(spell, isFree = Boolean(gracz?.freeSpellBuff)) {
  if (!spell) return 0;
  if (spell.usesHealthCost) return Math.max(0, Math.floor(gracz.hp * 0.25));
  const baseCost = AffixRules.manaCost(spell.cost, equipmentAffixes(), isFree);
  if (baseCost === 0) return 0;
  const astrologyCost = Math.max(1, Math.ceil(baseCost * (astrologyTree?.modifiers.magicCostMultiplier ?? 1)));
  const converges = astrologyTree?.masteryActive?.("arcaneMastery") && phase3CombatState().arcaneResonance >= 3;
  return tacticalCombatState().manaDiscountTurns > 0 || converges ? Math.max(1, Math.ceil(astrologyCost * 0.5)) : astrologyCost;
}
function refreshCombatSpellSlots() {
  const pinned = (typeof Spell !== "undefined" && Array.isArray(Spell.PinnedSpells)) ? Spell.PinnedSpells : [];
  [1, 2, 3].forEach((slotNumber, index) => {
    const image = document.querySelector(`#SlotCzar${slotNumber}`);
    const wrapper = image?.closest(".combat-spell-slot");
    const badge = document.querySelector(`#SlotCzar${slotNumber}Koszt`);
    if (!image || !wrapper) return;
    const spell = pinned[index];
    if (!spell) {
      image.src = "img/icons/ui/spell_empty_slot.png";
      image.alt = `Pusty slot czaru ${slotNumber}`;
      image.classList.remove("no-mana");
      wrapper.classList.remove("no-mana");
      wrapper.title = `Slot czaru ${slotNumber}: brak przypiętego czaru (PPM w księdze czarów)`;
      if (badge) badge.textContent = "";
      return;
    }
    const cost = getCombatSpellCost(spell);
    const resource = spell.usesHealthCost ? "❤️" : "🔷";
    const lacksResource = spell.usesHealthCost ? gracz.hp < cost : gracz.mana < cost;
    image.src = spell.spellicon.src;
    image.alt = spell.name;
    image.classList.toggle("no-mana", lacksResource);
    wrapper.classList.toggle("no-mana", lacksResource);
    wrapper.title = `${spell.name} (Koszt: ${cost} ${spell.usesHealthCost ? "HP" : "Many"}; klawisz ${slotNumber})`;
    if (badge) badge.textContent = `${cost} ${resource}`;
  });
}
function refillMana() {
  const base = astrologyTree?.maximumMana() ?? gracz?.magia ?? 5;
gracz.mana = getPlayerMaxMana();
  updateManaDisplay();
  combatStatus?.renderPlayer();
}
function spawnDamageNumber(target, value, type = "phys") {
  const containerId = target === "player" ? "#player-floating-dmg" : "#enemy-floating-dmg";
  const container = document.querySelector(containerId);
  if (!container) return;

  const el = document.createElement("div");
  el.className = `floating-dmg ${type}`;
  el.textContent = typeof value === "number" ? `-${Math.round(value)}` : value;

  const offset = (Math.random() - 0.5) * 40;
  el.style.left = `calc(50% + ${offset}px)`;

  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 950);
}
function restartAnimation(element, className) {
  if (!element) return;
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
  setTimeout(() => element.classList.remove(className), 950);
}
function showCombatEffect(message, type = "status") {
  const effect = document.querySelector(".combat-effect");
  if (!effect) return;
  effect.innerHTML = message;
  effect.classList.remove("show-critical", "show-enchant", "show-status");
  void effect.offsetWidth;
  effect.classList.add(`show-${type}`);
  setTimeout(() => effect.classList.remove(`show-${type}`), 950);
}
function showCriticalEffect(multiplier = 2) {
  const sword = document.querySelector("#AtakMieczem");
  showCombatEffect(`STARSTRIKE ×${multiplier}`, "critical");
  if (sword) restartAnimation(sword, "sword-critical");
  if (obrazki) restartAnimation(obrazki, "enemy-critical-hit");
}
function playSwordHit() {
  const sword = document.querySelector("#AtakMieczem");
  if (sword) restartAnimation(sword, "sword-swing");
  if (obrazki) restartAnimation(obrazki, "enemy-hit");
}
function playEnemyAttack() {
  if (obrazki) restartAnimation(obrazki, "enemy-attack");
  if (FirstHP) restartAnimation(FirstHP, "player-hit");
}
function getEquippedSword() {
  const weapon = wearingarray[0]?.item;
  return weapon?.subtype === "sword" ? weapon : null;
}
function equipmentAffixes() {
  return AffixRules.bonuses(wearingarray.filter(s => s?.hasitem && s.item).map(s => s.item));
}
function createTacticalCombatState() {
  return {
    attackMultiplier: 1,
    critChance: 0,
    damageTakenMultiplier: 1,
    manaDiscountTurns: 0,
    cleanseImmunityTurns: 0,
    shield: 0,
    perfectBlockHits: 0,
    venomHits: 0,
    venomWeaken: .15,
    extraTurnCharges: 0,
    fortuneGoldMultiplier: 1,
    fortuneRareRolls: 1,
    reflectTurns: 0,
    reflectMultiplier: .5,
    phoenixReady: false,
    phoenixUsed: false,
    phoenixRestore: .45,
  };
}
function tacticalCombatState() {
  if (!gracz.tacticalCombat || typeof gracz.tacticalCombat !== "object") {
    gracz.tacticalCombat = createTacticalCombatState();
  } else {
    gracz.tacticalCombat = Object.assign(createTacticalCombatState(), gracz.tacticalCombat);
  }
  return gracz.tacticalCombat;
}
function phase3CombatState() {
  return gracz.phase3Combat || (gracz.phase3Combat = {
    ironMomentum: 0, arcaneResonance: 0, lastSpellId: null, staffCasts: 0, actionId: 0
  });
}
function phase3ShopPrice(price) {
  return Math.max(1, Math.round((Number(price) || 0) * (astrologyTree?.modifiers.shopDiscountMultiplier || 1)));
}
function phase3OnPurchase() {
  if (astrologyTree?.masteryActive?.("wealthMastery")) {
    gracz.dividendReady = true;
    showCombatEffect("DYWIDENDA: BARIERA GOTOWA NA NASTĘPNĄ WALKĘ 🪙", "enchant");
  }
}
function phase3ApplyDividendBarrier() {
  if (!gracz?.dividendReady) return false;
  tacticalCombatState().shield = Math.max(tacticalCombatState().shield, Math.round(liczmaxhp() * .10));
  gracz.dividendReady = false;
  showCombatEffect("DYWIDENDA: +10% BARIERY 🪙🛡️", "enchant");
  if (typeof updateBuffsUI === "function") updateBuffsUI();
  return true;
}
function phase3ConsumeRiposte(kind) {
  const state = affixCombatState();
  if (!state.riposte) return 1;
  const equipmentCanRiposte = kind === "physical" && Boolean(equipmentAffixes().riposte);
  const astrologyRank = astrologyTree?.rank?.("bastionRiposte") || 0;
  const astrologyCanRiposte = astrologyRank > 0 && (kind === "physical" || astrologyTree?.masteryActive?.("bastionMastery"));
  if (!equipmentCanRiposte && !astrologyCanRiposte) return 1;
  state.riposte = false;
  let multiplier = equipmentCanRiposte ? 1.5 : 1;
  if (astrologyCanRiposte) multiplier *= 1 + astrologyRank / 100;
  showCombatEffect(`${kind === "magic" ? "MAGICZNA " : ""}RIPOSTA ×${multiplier.toFixed(2)}! 🛡️`, "critical");
  if (astrologyTree?.masteryActive?.("bastionMastery")) {
    const tactical = tacticalCombatState();
    const cap = Math.round(liczmaxhp() * .05);
    const gained = Math.max(0, cap - tactical.shield);
    if (gained) {
      tactical.shield += gained;
      showCombatEffect(`TWIERDZA: +${gained} BARIERY 🛡️`, "status");
    }
  }
  if (typeof updateBuffsUI === "function") updateBuffsUI();
  return multiplier;
}
function phase3ConsumeShadowMark(target) {
  if (!target?.shadowMarked) return false;
  target.shadowMarked = false;
  showCombatEffect("WYROK: PANCERZ ZIGNOROWANY 🌑", "critical");
  spawnDamageNumber("enemy", "🌑 WYROK", "magic");
  return true;
}
function phase3ApplyShadowMark(target, isCritical) {
  if (!target || target.hp <= 0 || !isCritical || !astrologyTree?.masteryActive?.("shadowMastery")) return;
  target.shadowMarked = true;
  phase3StatusRefresh(target, "WYROK! Następne trafienie ignoruje pancerz 🌑", "status");
}
function phase3StatusRefresh(target, message, kind = "status") {
  if (message) {
    showCombatEffect(message, kind);
    Dialog.PokazNapisMain(message);
  }
  combatStatus?.render();
  encounterManager?.render?.();
  updatefightstats(gracz, target || currentMonster);
}
function phase3ApplyChill(target, reduction, source = "Astrologia") {
  if (!target || target.hp <= 0 || target.thawing) return false;
  target.affixChill = true;
  target.chillReduction = Math.max(target.chillReduction || 0, reduction || .2);
  target.chillSource = source;
  phase3StatusRefresh(target, `❄ CHILL! Następny atak -${Math.round(target.chillReduction * 100)}%`, "status");
  spawnDamageNumber("enemy", "❄ CHILLED", "magic");
  return true;
}
function phase3ApplyPlayerHitStatuses(target, damage, kind, isCritical = false, isCharged = false) {
  if (!target || target.hp <= 0 || damage <= 0) return;
  const astro = astrologyTree;
  const wasChilled = Boolean(target.affixChill);
  const existingBurnTick = target.burn?.damage || 0;
  if ((astro?.rank?.("flameCore") || 0) > 0) {
    const burn = Math.max(1, Math.round(damage * .10 * astro.modifiers.burnDamageMultiplier));
    combatStatus.applyBurn(burn, astro.modifiers.burnExtraTurns, target, "Astrologia: Żar");
  }
  if ((astro?.rank?.("venomCore") || 0) > 0) {
    const limit = typeof Phase3Rules !== "undefined" ? Phase3Rules.poisonLimit(astro, getEquippedGauntlet()) : 5;
    const poison = Math.max(1, Math.round(damage * .05 * astro.modifiers.poisonDamageMultiplier));
    combatStatus.addPoison(poison, limit, target, "Astrologia: Toksyna");
    if (astro?.masteryActive?.("venomMastery") && target.poison.stacks >= 3) target.poison.infected = true;
  }
  if (astro?.masteryActive?.("frostMastery") && wasChilled && (isCritical || isCharged)) {
    const shatter = Math.max(1, Math.round(damage * .3));
    target.hp = Math.max(0, target.hp - shatter);
    target.affixChill = false;
    target.thawing = true;
    spawnDamageNumber("enemy", `❄ -${shatter} PĘKNIĘCIE`, "magic");
    phase3StatusRefresh(target, `PĘKNIĘCIE! ❄ ${shatter} DMG`, "critical");
  }
  if ((astro?.rank?.("frostCore") || 0) > 0 && !target.thawing) phase3ApplyChill(target, astro.modifiers.chillReduction, "Astrologia: Szron");
  if (existingBurnTick > 0 && astro?.masteryActive?.("flameMastery")) {
    target.hp = Math.max(0, target.hp - existingBurnTick);
    spawnDamageNumber("enemy", `🔥 -${existingBurnTick} ROZGORZENIE`, "burn");
    phase3StatusRefresh(target, `ROZGORZENIE! 🔥 ${existingBurnTick} DMG`, "critical");
  }
}
function phase3StaffEnchantPower() {
  const ring = getEquippedRing();
  const enchant = getEquippedStaffEnchantment();
  let power = (ring?.staffEnchantPowerPercent || 0) / 100;
  if (ring?.ringRune?.id === "deep_resonance") power += (ring.ringRune.value || 0) / 100;
  return enchant ? power : 0;
}
function phase3PrepareMagicDamage(baseDamage) {
  const state = phase3CombatState();
  const converges = astrologyTree?.masteryActive?.("arcaneMastery") && state.arcaneResonance >= 3;
  if (converges) {
    state.arcaneResonance = 0;
    showCombatEffect("KONWERGENCJA! +25% OBRAŻEŃ ✦", "critical");
  }
  const spellId = gracz.lastSpellId || "czar";
  if ((astrologyTree?.rank?.("arcaneCore") || 0) > 0) {
    state.arcaneResonance = state.lastSpellId === spellId ? 0 : Math.min(3, state.arcaneResonance + 1);
    state.lastSpellId = spellId;
    if (state.arcaneResonance === 3) showCombatEffect("REZONANS 3/3 — KONWERGENCJA GOTOWA ✦", "enchant");
  }
  if (typeof updateBuffsUI === "function") updateBuffsUI();
  return Math.round(baseDamage * (converges ? 1.25 : 1) * phase3ConsumeRiposte("magic"));
}
function phase3ResolveStaffEnchant(target, baseDamage) {
  if (typeof getEquippedStaffEnchantment !== "function") return;
  const enchant = getEquippedStaffEnchantment();
  if (!enchant || !target || baseDamage <= 0) return;
  const state = phase3CombatState();
  const ring = getEquippedRing();
  const staff = getEquippedStaff();
  const setupToken = `${staff?.identyfikator ?? "staff"}|${staff?.title || "staff"}|${enchant.id}|${ring?.identyfikator ?? "no-ring"}|${ring?.title || "no-ring"}|${ring?.ringRune?.id || "no-rune"}`;
  if (state.staffSetupToken !== setupToken) {
    state.staffCasts = 0;
    state.staffSetupToken = setupToken;
  }
  const power = phase3StaffEnchantPower();
  let enchantManaRefund = 0;
  state.staffCasts++;
  if (enchant.id === "arcane_singularity" && state.staffCasts >= 3) {
    state.staffCasts = 0;
    const pulse = Math.max(1, Math.round(baseDamage * .5 * (1 + power)));
    const actual = Math.min(target.hp, pulse);
    target.hp = Math.max(0, target.hp - pulse);
    spawnDamageNumber("enemy", `✦ -${pulse}`, "magic");
    const refund = Math.min(2, gracz.lastSpellManaSpent || 0);
    affixMana(refund);
    enchantManaRefund = refund;
    phase3StatusRefresh(target, `OSOBLIWOŚĆ! ✦ ${actual} DMG · +${refund} Many`, "critical");
  } else if (enchant.id === "frostflame") {
    const runeBonus = ring?.ringRune?.id === "emberfrost" ? (ring.ringRune.value || 0) / 100 : 0;
    const burn = Math.max(1, Math.round(baseDamage * .1 * (1 + power + runeBonus) * (astrologyTree?.modifiers.burnDamageMultiplier ?? 1)));
    combatStatus.applyBurn(burn, astrologyTree?.modifiers.burnExtraTurns || 0, target, "Mroźny Płomień");
    phase3ApplyChill(target, .2, "Mroźny Płomień");
  } else if (enchant.id === "stormlord") {
    const rune = ring?.ringRune?.id === "storm_guide" ? (ring.ringRune.value || 0) / 100 : 0;
    const others = encounterManager?.aliveEnemies?.filter(entry => entry.monster !== target).slice(0,2) || [];
    if (others.length) others.forEach((entry,index) => {
      const coeff = ([.4,.2][index] + rune) * (1 + power);
      const hit = Math.max(1, Math.round(baseDamage * coeff));
      entry.monster.hp = Math.max(0, entry.monster.hp - hit);
      spawnDamageNumber("enemy", `⚡ -${hit}`, "magic");
    });
    else {
      const hit = Math.max(1, Math.round(baseDamage * (.25 + rune) * (1 + power)));
      target.hp = Math.max(0, target.hp - hit);
      spawnDamageNumber("enemy", `⚡ -${hit}`, "magic");
    }
    showCombatEffect("ŁAŃCUCH PIORUNÓW! ⚡", "enchant");
    if (!target.stunImmuneUntilAction && generateRandomNumber(1,100) <= 20) {
      if (target.bossExist) { target.stunWeaken = true; phase3StatusRefresh(target, "BOSS PORAŻONY: następny atak -20% ⚡"); }
      else { target.stunned = true; phase3StatusRefresh(target, "OGŁUSZENIE! Wróg traci następną akcję ⚡", "critical"); }
    }
  }
  if (ring?.ringRune?.id === "saved_spark" && enchantManaRefund < 2 && gracz.lastSpellManaSpent > 0 && generateRandomNumber(1,100) <= ring.ringRune.value) affixMana(1);
  combatStatus?.render();
  encounterManager?.render?.();
}
function resetTacticalCombatState() {
  gracz.tacticalCombat = createTacticalCombatState();
  if (typeof updateBuffsUI === "function") updateBuffsUI();
}
function affixCombatState() {
  return gracz.affixCombat || (gracz.affixCombat = { turns: 0, kills: 0, riposte: false, cheatDeathUsed: false });
}
function affixHeal(amount) {
  if (gracz.hp <= 0 || amount <= 0) return;
  const actual = Math.min(liczmaxhp() - gracz.hp, Math.round(amount));
  if (actual <= 0) return;
  gracz.hp += actual;
  spawnDamageNumber("player", `+${actual} HP`, "heal");
}
function affixMana(amount) {
  if (amount <= 0) return;
  const actual = Math.max(0, Math.min(amount, getPlayerMaxMana() - gracz.mana));
  gracz.mana += actual;
  if (actual) showCombatEffect(`+${actual} MANA`, "enchant");
  updateManaDisplay();
}
function affixPlayerDamage(amount, magic = false) {
  const b = equipmentAffixes();
  const tactical = tacticalCombatState();
  let damage = AffixRules.mitigate(amount * tactical.damageTakenMultiplier, b, magic);
  if (tactical.shield > 0 && damage > 0) {
    const absorbed = Math.min(tactical.shield, damage);
    tactical.shield -= absorbed;
    damage -= absorbed;
    showCombatEffect(`TARCZA POCHŁONĘŁA ${absorbed} DMG! 🪨`, "status");
    spawnDamageNumber("player", `🪨 TARCZA -${absorbed} (${tactical.shield} pozostało)`, "crit");
  }
  let next = Math.max(0, gracz.hp - damage);
  if (gracz.hp > 0 && next === 0 && b.cheatDeath && !affixCombatState().cheatDeathUsed) {
    next = 1;
    affixCombatState().cheatDeathUsed = true;
    showCombatEffect("NIEZŁOMNOŚĆ! 1 HP", "critical");
  }
  if (gracz.hp > 0 && next === 0 && tactical.phoenixReady && !tactical.phoenixUsed) {
    next = Math.max(1, Math.round(liczmaxhp() * (tactical.phoenixRestore || .45)));
    tactical.phoenixReady = false;
    tactical.phoenixUsed = true;
    showCombatEffect(`FENIKS! POWRÓT Z ${next} HP 🔥`, "critical");
    spawnDamageNumber("player", `🔥 +${next} HP`, "heal");
  }
  gracz.hp = next;
  if (typeof updateBuffsUI === "function") updateBuffsUI();
  return damage;
}
function affixOnHit(target, damage, magic = false) {
  if (damage <= 0) return;
  const b = equipmentAffixes();
  affixHeal(damage * ((b.lifestealPercent || 0) + (b.extraLifesteal || 0)) / 100);
  if (!magic) {
    affixMana(b.manaOnHit || 0);
    if (b.stealGold && generateRandomNumber(1, 100) <= 20) {
      gold.amount += b.stealGold;
      showCombatEffect(`SKRADZIONO ${b.stealGold} YANG`, "enchant");
      gold.display.innerHTML = `<img src="img/coins.svg">${gold.amount} Yangow`;
    }
  } else {
    if (target.hp <= 0) affixMana(b.manaOnKill || 0);
    if (target.hp > 0 && b.chillEnemy) {
      target.affixChill = true;
      showCombatEffect("CHŁÓD: -20% ATAKU (1 AKCJA)", "status");
    }
    if (target.hp > 0 && generateRandomNumber(1, 100) <= (b.spellBurnChance || 0) * 100)
      combatStatus.applyBurn(Math.max(1, Math.round(damage * 0.25)), 0, target);
  }
}
function affixEndRound(skipTacticalTimers = false) {
  const b = equipmentAffixes(), state = affixCombatState();
  state.turns++;
  affixHeal(b.regenHp || 0);
  if (b.passiveMana && state.turns % 4 === 0) affixMana(1);
  const tactical = tacticalCombatState();
  for (const key of ["manaDiscountTurns", "cleanseImmunityTurns", "reflectTurns"]) {
    if (!skipTacticalTimers && tactical[key] > 0) tactical[key]--;
  }
  const enemies = (typeof encounterManager !== "undefined" && encounterManager?.enemies?.length)
    ? encounterManager.enemies.map(entry => entry.monster)
    : [currentMonster];
  enemies.forEach(enemy => {
    if (enemy?.tacticalWeakenTurns > 0) enemy.tacticalWeakenTurns--;
  });
  if (typeof updateBuffsUI === "function") updateBuffsUI();
}
function affixBlockEffects(enemy, blocked, b) {
  if (blocked <= 0) return;
  if (b.riposte || (astrologyTree?.rank?.("bastionCore") || 0) > 0) affixCombatState().riposte = true;
  const barrierRank = astrologyTree?.rank?.("bastionBarrier") || 0;
  if (barrierRank > 0) {
    const cap = Math.round(liczmaxhp() * barrierRank * .004);
    const gained = Math.min(Math.max(0, cap - tacticalCombatState().shield), Math.max(1, Math.round(blocked * barrierRank / 100)));
    if (gained > 0) { tacticalCombatState().shield += gained; showCombatEffect(`STRAŻNIK: +${gained} BARIERY 🛡️`, "status"); }
  }
  if (b.lowHpHeal && gracz.hp < liczmaxhp() * 0.3) affixHeal(liczmaxhp() * b.lowHpHeal);
  if (b.runicAegis && generateRandomNumber(1, 100) <= 35) affixMana(1);
  if (b.thornsPercent) enemy.hp = Math.max(0, enemy.hp - Math.round(blocked * b.thornsPercent / 100));
  if (b.burnThornsPercent) combatStatus.applyBurn(Math.max(1, Math.round(blocked * b.burnThornsPercent / 100)), 0, enemy);
}
function refreshAffixItem(item, before = AffixRules.snapshot(item), clampHp = true) {
  AffixRules.refresh(item);
  if (wearingarray.some(s => s?.hasitem && s.item === item)) {
    for (const key of ["atak", "magia", "astrologia"]) gracz[key] += item[key] - before[key];
    // Changing gear must not heal, kill or transiently wrap current HP.
    if (clampHp) gracz.hp = Math.min(gracz.hp, liczmaxhp());
  }
}
function getEquippedSwordEnchantment() {
  const weapon = wearingarray[0]?.item;
  return weapon?.subtype === "sword" ? weapon.enchantment ?? null : null;
}
function getEquippedStaff() {
  const weapon = wearingarray[0]?.item;
  return weapon?.subtype === "staff" ? weapon : null;
}
function getEquippedStaffEnchantment() {
  return getEquippedStaff()?.enchantment ?? null;
}
function getEquippedRing() {
  const item = wearingarray[2]?.item;
  return item?.type === "ring" ? item : null;
}
function getEquippedGauntlet() {
  const item = wearingarray[3]?.item;
  return item?.type === "gauntlet" ? item : null;
}
function updateWeaponCharge() {
  const panel = document.querySelector(".weapon-charge");
  const label = document.querySelector(".weapon-charge-name");
  const fill = document.querySelector(".weapon-charge-fill");
  if (!panel || !label || !fill) return;

  const enchantment = getEquippedSwordEnchantment();
  const weapon = getEquippedSword();
  const gauntlet = getEquippedGauntlet();
  const isFasterCharge = Boolean(gauntlet?.affix?.fasterCharge);
  const maxCharge = isFasterCharge ? 2 : 3;

  const enchantmentToken = enchantment ? `${weapon?.identyfikator ?? "sword"}|${weapon?.title || "sword"}|${enchantment.id}` : null;
  if (enchantmentToken !== equippedEnchantmentId) {
    weaponCharge = 0;
    equippedEnchantmentId = enchantmentToken;
  }
  if (!enchantment) {
    panel.classList.remove("ready");
    panel.classList.remove("berserker-boost");
    label.innerHTML = "Brak enchantowanego miecza";
    fill.style.width = "0%";
    return;
  }
  const specialNames = {
    starforged: "Niebiańskie Cięcie",
    emberbrand: "Fala Ognia",
    viperfang: "Wybuch Jadu",
  };
  if (enchantment.id === "soul_harvest") {
    panel.classList.remove("ready", "berserker-boost");
    label.innerHTML = `${enchantment.name} · Pasywne: 20% szans na wyssanie życia`;
    fill.style.width = "100%";
    return;
  }
  const ready = weaponCharge >= maxCharge;
  panel.classList.toggle("ready", ready);
  panel.classList.toggle("berserker-boost", isFasterCharge);
  label.innerHTML = ready
    ? `${enchantment.name} · GOTOWE: ${specialNames[enchantment.id]}`
    : `${enchantment.name} · Ładunek ${weaponCharge}/${maxCharge}`;
  fill.style.width = `${Math.min(100, (weaponCharge / maxCharge) * 100)}%`;
}
function prepareSwordAttack() {
  updateWeaponCharge();
  const enchantment = getEquippedSwordEnchantment();
  if (!enchantment) return { enchantment: null, charged: false };
  if (enchantment.id === "soul_harvest") return { enchantment, charged: false };
  const gauntlet = getEquippedGauntlet();
  const maxCharge = gauntlet?.affix?.fasterCharge ? 2 : 3;
  weaponCharge++;
  const charged = weaponCharge >= maxCharge;
  weaponCharge = charged ? 0 : weaponCharge;
  updateWeaponCharge();
  return { enchantment, charged };
}
class CombatStatus {
  constructor() {
    this.playerBurn = null;
    this.display = document.querySelector(".enemy-statuses");
    this.playerDisplay = document.querySelector("#player-statuses");
    this.render();
    this.renderPlayer();
  }

  get _targetMonster() {
    return (typeof encounterManager !== "undefined" && encounterManager?.currentTarget) || (typeof currentMonster !== "undefined" ? currentMonster : null);
  }

  get burn() {
    return this._targetMonster?.burn || null;
  }

  set burn(val) {
    const m = this._targetMonster;
    if (m) m.burn = val;
  }

  get poison() {
    const m = this._targetMonster;
    if (!m) return { stacks: 0, damagePerStack: 0, turns: 0 };
    if (!m.poison) m.poison = { stacks: 0, damagePerStack: 0, turns: 0 };
    return m.poison;
  }

  set poison(val) {
    const m = this._targetMonster;
    if (m) m.poison = val;
  }

  reset() {
    this.playerBurn = null;
    if (typeof encounterManager !== "undefined" && encounterManager?.enemies) {
      encounterManager.enemies.forEach((entry) => {
        if (entry?.monster) {
          entry.monster.burn = null;
          entry.monster.poison = { stacks: 0, damagePerStack: 0, turns: 0 };
          entry.monster.affixChill = false;
          entry.monster.thawing = false;
          entry.monster.stunned = false;
          entry.monster.shadowMarked = false;
        }
      });
    }
    if (typeof currentMonster !== "undefined" && currentMonster) {
      currentMonster.burn = null;
      currentMonster.poison = { stacks: 0, damagePerStack: 0, turns: 0 };
      currentMonster.affixChill = false;
      currentMonster.thawing = false;
      currentMonster.stunned = false;
      currentMonster.shadowMarked = false;
    }
    this.render();
    this.renderPlayer();
  }

  applyBurn(damage, extraTurns = 0, targetMonster = null, source = "Efekt") {
    const m = targetMonster || this._targetMonster;
    if (!m) return;
    const stronger = damage >= (m.burn?.damage ?? 0);
    m.burn = { turns: Math.max(m.burn?.turns || 0, 3 + extraTurns), damage: Math.max(m.burn?.damage ?? 0, damage), source: stronger ? source : (m.burn?.source || source) };
    showCombatEffect(`🔥 PODPALENIE: ${m.burn.damage}/turę (${m.burn.turns}t)`, "enchant");
    spawnDamageNumber("enemy", "🔥 BURN", "burn");
    this.render();
    if (typeof encounterManager !== "undefined") {
      encounterManager.render();
    }
  }

  addPoison(damage, maxStacks = 5, targetMonster = null, source = "Efekt", applications = 1, allowSameActionExtra = false) {
    const m = targetMonster || this._targetMonster;
    if (!m) return;
    if (!m.poison) m.poison = { stacks: 0, damagePerStack: 0, turns: 0 };
    const actionId = gracz?.phase3Combat?.actionId || 0;
    const alreadyApplied = actionId > 0 && m.poisonAppliedActionId === actionId;
    const canAdd = !alreadyApplied || allowSameActionExtra;
    if (canAdd) m.poison.stacks = Math.min(maxStacks, m.poison.stacks + Math.max(1, applications));
    const stronger = damage >= m.poison.damagePerStack;
    m.poison.damagePerStack = Math.max(m.poison.damagePerStack, damage);
    m.poison.turns = 3;
    m.poison.maxStacks = Math.max(m.poison.maxStacks || 5, maxStacks);
    m.poison.source = stronger ? source : (m.poison.source || source);
    if (actionId > 0) m.poisonAppliedActionId = actionId;
    showCombatEffect(`☠ JAD: ${m.poison.stacks}/${m.poison.maxStacks} · ${m.poison.damagePerStack}/stos`, "status");
    spawnDamageNumber("enemy", `☠ ${m.poison.stacks} JADU`, "poison");
    this.render();
    if (typeof encounterManager !== "undefined") {
      encounterManager.render();
    }
  }

  consumePoison(multiplier, targetMonster = null) {
    const m = targetMonster || this._targetMonster;
    if (!m || !m.poison) return 0;
    const burstDamage = m.poison.stacks * multiplier;
    m.poison = { stacks: 0, damagePerStack: 0, turns: 0 };
    this.render();
    if (typeof encounterManager !== "undefined") {
      encounterManager.render();
    }
    return burstDamage;
  }

  applyPlayerBurn(damage, turns = 3, source = null) {
    const b = equipmentAffixes();
    if (tacticalCombatState().cleanseImmunityTurns > 0) {
      showCombatEffect("PANACEUM: ODPORNOŚĆ NA PODPALENIE! ✨", "status");
      return;
    }
    if (b.reflectDebuff && source && generateRandomNumber(1, 100) <= 25) {
      this.applyBurn(Math.max(1, Math.round(damage)), turns - 3, source);
      showCombatEffect("ODBICIE PODPALENIA!", "enchant");
      return;
    }
    if (b.immuneBurn) {
      showCombatEffect("ODPORNOŚĆ NA OGIEŃ!", "status");
      return;
    }
    const perTurn = Math.max(3, Math.round(damage));
    if (!this.playerBurn) {
      this.playerBurn = {
        stacks: 1,
        damagePerTurn: perTurn,
        turns: turns,
      };
    } else {
      this.playerBurn.stacks = Math.min(3, this.playerBurn.stacks + 1);
      this.playerBurn.damagePerTurn = Math.max(this.playerBurn.damagePerTurn, perTurn);
      this.playerBurn.turns = Math.max(this.playerBurn.turns, turns);
    }
    this.renderPlayer();
    showCombatEffect(`GRACZ PODPALONY! 🔥 (x${this.playerBurn.stacks})`, "enchant");
    spawnDamageNumber("player", `🔥 Podpalenie x${this.playerBurn.stacks}`, "burn");
  }

  tickPlayer() {
    if (equipmentAffixes().immuneBurn) { this.playerBurn = null; this.renderPlayer(); }
    if (!this.playerBurn) return 0;
    const totalDmg = this.playerBurn.stacks * this.playerBurn.damagePerTurn;
    this.playerBurn.turns--;
    if (this.playerBurn.turns <= 0) {
      this.playerBurn = null;
    }
    this.renderPlayer();
    if (totalDmg > 0) {
      const oldHp = gracz.hp;
      affixPlayerDamage(totalDmg, true);
      animateValue(FirstHP, oldHp, gracz.hp, 200);
      showCombatEffect(`🔥 PODPALENIE -${totalDmg} HP`, "status");
      spawnDamageNumber("player", `-${totalDmg} 🔥`, "burn");
      red(FirstHP);
      updatefightstats(gracz, currentMonster);
    }
    return totalDmg;
  }

  tick() {
    let totalDamage = 0;
    const messages = [];
    const encounter = typeof encounterManager !== "undefined" ? encounterManager : null;
    const aliveList = (encounter && encounter.enemies && encounter.enemies.length > 0)
      ? encounter.aliveEnemies.map((e) => e.monster)
      : [currentMonster];

    aliveList.forEach((m) => {
      if (!m || m.hp <= 0) return;
      let monsterDmg = 0;
      const mMsgs = [];

      if (m.burn) {
        const damage = m.burn.damage;
        monsterDmg += damage;
        mMsgs.push(`🔥 BURN ${Math.round(damage)}`);
        spawnDamageNumber("enemy", Math.round(damage), "burn");
        m.burn.turns--;
        if (m.burn.turns <= 0) m.burn = null;
      }

      if (m.poison && m.poison.stacks > 0) {
        const infectedMultiplier = m.poison.infected ? 1.5 : 1;
        const damage = Math.round(m.poison.stacks * m.poison.damagePerStack * infectedMultiplier);
        if (m.poison.infected) { m.poison.infected = false; mMsgs.push("🩸 ZAKAŻONA RANA"); }
        monsterDmg += damage;
        mMsgs.push(`☠ POISON ${Math.round(damage)}`);
        spawnDamageNumber("enemy", Math.round(damage), "poison");
        m.poison.turns = (m.poison.turns ?? 3) - 1;
        if (m.poison.turns <= 0) {
          m.poison = { stacks: 0, damagePerStack: 0, turns: 0 };
        }
      }

      if (monsterDmg > 0) {
        totalDamage += monsterDmg;
        const oldHp = m.hp;
        m.hp = Math.max(0, m.hp - monsterDmg);
        if (m === currentMonster) {
          animateValue(SecondHP, oldHp, m.hp, 200);
          messages.push(...mMsgs);
          restartAnimation(obrazki, "enemy-status-hit");
          red(SecondHP);
          updatefightstats(gracz, currentMonster);
        }
      }
    });

    this.render();
    if (encounter) {
      encounter.render();
    }
    if (messages.length > 0) {
      showCombatEffect(messages.join(" · "), "status");
    }
    return totalDamage;
  }

  render() {
    if (!this.display) {
      this.display = document.querySelector(".enemy-statuses");
    }
    if (!this.display) return;
    const m = this._targetMonster;
    const statuses = [];
    const maxP = m?.poison?.maxStacks || (typeof Phase3Rules !== "undefined" ? Phase3Rules.poisonLimit(astrologyTree, getEquippedGauntlet()) : 5);
    if (m?.burn) statuses.push(`<span class="enemy-status burn" title="${m.burn.source || "Efekt"}">🔥 Podpalenie: ${m.burn.damage}/turę · ${m.burn.turns}t</span>`);
    if (m?.affixChill) statuses.push(`<span class="enemy-status chill" title="${m.chillSource || "Efekt"}">❄ CHILLED: następny atak -${Math.round((m.chillReduction || .2)*100)}%</span>`);
    if (m?.thawing) statuses.push(`<span class="enemy-status thaw">💧 Odwilż: odporność na Chill do następnej akcji</span>`);
    if (m?.stunned) statuses.push(`<span class="enemy-status stun">⚡ Ogłuszony: traci akcję</span>`);
    if (m?.shadowMarked) statuses.push(`<span class="enemy-status shadow" title="Wyrok Cienia">🌑 Wyrok: następne trafienie ignoruje pancerz</span>`);
    if (m?.poison && m.poison.stacks > 0) statuses.push(`<span class="enemy-status poison" title="${m.poison.source || "Efekt"}">☠ Jad: ${m.poison.stacks}/${maxP} · ${m.poison.damagePerStack}/stos · ${m.poison.turns || 1}t${m.poison.infected ? " · ZAKAŻONA RANA" : ""}</span>`);
    this.display.innerHTML = statuses.join("");
  }
  renderPlayer() {
    if (!this.playerDisplay) {
      this.playerDisplay = document.querySelector("#player-statuses");
    }
    if (!this.playerDisplay) return;
    const statuses = [];
    if (this.playerBurn) {
      statuses.push(`<span class="player-status burn">🔥 Podpalenie (x${this.playerBurn.stacks}): ${this.playerBurn.turns} tur (${this.playerBurn.stacks * this.playerBurn.damagePerTurn} dmg)</span>`);
    }
    if (gracz?.bonusMana && gracz.bonusMana > 0) {
      statuses.push(`<span class="player-status mana-overcharge">⚡ Doładowanie Many (+${gracz.bonusMana})</span>`);
    }
    if (gracz?.freeSpellBuff) {
      statuses.push(`<span class="player-status mana-overcharge">🔮 Mistyczna Aura (+25% Czary, 0 Many)</span>`);
    }
    this.playerDisplay.innerHTML = statuses.join("");
    updateBuffsUI();
  }
}
class Spell {
  constructor(iconinmodal, cost, minimummagic, castsound) {
    this.MagicModal = document.querySelector("#MagiaModal");
    this.icon = iconinmodal;
    this.minimummagic = minimummagic;
    this.cost = cost;
    const spellNames = {
      fireball: "Kula Ognia",
      meditation: "Medytacja",
      spark: "Iskra",
      splash: "Chlapnięcie",
      Heal: "Uzdrowienie",
      BloodMagic: "Magia Krwi",
    };
    this.name = spellNames[this.icon.id] || "Czar";
    this.usesHealthCost = false;
    this.pinicon = this.icon.children[0].children[1];
    this.spellicon = this.icon.children[0].children[0].children[0];
    this.ispinned = false;
    this.Pin = this.Pin.bind(this);
    this.RemovePin = this.RemovePin.bind(this);
    this.pinicon.addEventListener("contextmenu", this.Pin);
    if (typeof tippy === "function") {
      tippy(this.pinicon, {
        content: "Prawy przycisk myszy (PPM), aby przypiąć do szybkiego menu",
        placement: "top",
      });
    }
    this.CastSound = castsound;
  }
  static SpellsArray = [];
  static PinnedSpells = [];
  static pinnedamount = 0;
  Pin(e) {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    if (this.ispinned === false && Spell.pinnedamount < 3) {
      this.pinicon.removeEventListener("contextmenu", this.Pin);
      this.pinicon.addEventListener("contextmenu", this.RemovePin);
      this.ispinned = true;
      Spell.pinnedamount++;
      this.pinicon.style.transform = "rotate(-45deg)";
      Spell.PinnedSpells = Spell.SpellsArray.filter((el) => {
        return el.ispinned === true;
      });
      refreshCombatSpellSlots();
      showCombatEffect("PRZYPIĘTO DO MENU! 📌", "enchant");
    }
  }
  RemovePin(e) {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    this.ispinned = false;
    this.pinicon.removeEventListener("contextmenu", this.RemovePin);
    Spell.pinnedamount--;
    this.pinicon.style.transform = "rotate(0deg)";
    Spell.PinnedSpells = Spell.SpellsArray.filter((el) => {
      return el.ispinned === true;
    });
    refreshCombatSpellSlots();
    this.pinicon.addEventListener("contextmenu", this.Pin);
    showCombatEffect("ODPIĘTO Z MENU 📌", "status");
  }
  consumeFreeSpellBuff() {
    if (gracz?.freeSpellBuff) {
      gracz.freeSpellBuff = false;
      combatStatus?.renderPlayer();
      showCombatEffect("MISTYCZNA AURA ZUŻYTA! ✨", "enchant");
      return { isFree: true };
    }
    return { isFree: false };
  }
  getEffectiveDamage(baseDmg, isFree = false) {
    const magicMult = astrologyTree?.modifiers.magicDamageMultiplier ?? 1;
    const bonusBuff = isFree ? 1.25 : 1.0;
const b = equipmentAffixes();
    return Math.round(baseDmg * magicMult * bonusBuff * (1 + (b.spellDmgBonus || 0)) * (1 + (b.allDamageBonus || 0)));
  }
  recordOffensiveCast(spentMana = 0) {
    gracz.lastSpellManaSpent = Math.max(0, Number(spentMana) || 0);
    gracz.lastSpellId = this.name;
  }
}
class Buff {
  constructor(DOMtarget, turns, description, img, exactspell) {
    this.exactspell = exactspell;
    this.turnsleft = Math.max(1, Math.floor(turns));
    this.description = description;
    this.img = img;
    this.id = exactspell instanceof Meditation ? "meditation" : "heal";
    exactspell.iscasted = true;
    exactspell.currentBuff = this;
    Buff.BuffsArray.push(this);
    updateBuffsUI();
  }
  static BuffsArray = [];
  RemoveBuff() {
    if (this.turnsleft <= 0) {
      if (this.id === "meditation") {
        this.exactspell.ownbuff = 1;
        mods.buffmoddmg = 1;
      }
      this.exactspell.iscasted = false;
      this.exactspell.currentBuff = null;
      this.Usun();
      Spell.SpellsArray.forEach(spell => spell.RecalculateDmg());
    }
    updateBuffsUI();
  }
  TickBuff() {
    if (this.turnsleft <= 0) return;
    if (gracz.hp > 0) this.exactspell.onBuffTick?.();
    this.turnsleft--;
    this.RemoveBuff();
    save();
  }
  Usun() {
    const index = Buff.BuffsArray.indexOf(this);
    if (index >= 0) Buff.BuffsArray.splice(index, 1);
  }
  static serialize() {
    return this.BuffsArray.map(b => ({ id: b.id, turns: b.turnsleft }));
  }
  static restore(saved = []) {
    this.BuffsArray = [];
    medytacja.iscasted = leczenie.iscasted = false;
    medytacja.currentBuff = leczenie.currentBuff = null;
    medytacja.ownbuff = mods.buffmoddmg = 1;
    for (const record of Array.isArray(saved) ? saved : []) {
      if (!Number.isFinite(record.turns) || record.turns <= 0) continue;
      const spell = record.id === "meditation" ? medytacja : record.id === "heal" ? leczenie : null;
      if (!spell || spell.iscasted) continue;
      if (record.id === "meditation") medytacja.ownbuff = mods.buffmoddmg = 1.25;
      new Buff(null, record.turns, record.id === "meditation" ? "+25% obrażeń miecza" : "Leczy 10% maks. HP co turę", spell.img, spell);
    }
    updateBuffsUI();
  }
}
class Fireball extends Spell {
  constructor(iconinmodal, cost, minimummagic, castsound) {
    super(iconinmodal, cost, minimummagic, castsound);
    this.CastCopy = this.Cast.bind(this);
    Spell.SpellsArray.push(this);
    this.icon.addEventListener("click", this.CastCopy);
    this.dmg = 21 + Math.floor(gracz.magia * 0.38);
    this.RecalculateDmg();
  }
  Cast() {
    if (this.iscasted) return;
    if (isAttacking || (typeof isCombatResolving !== "undefined" && isCombatResolving)) return;
    const buff = this.consumeFreeSpellBuff();
const effectiveCost = getCombatSpellCost(this, buff.isFree);
    if (gracz.mana >= effectiveCost) {
      isAttacking = true;
      setTimeout(() => { isAttacking = false; }, 320);
      $("#MagiaModal").modal("hide");
      gracz.mana -= effectiveCost;
      this.recordOffensiveCast(effectiveCost);
      updateManaDisplay();
      this.CastSound.play();
      const effectiveDmg = this.getEffectiveDamage(this.dmg, buff.isFree);
      walka(gracz, (typeof encounterManager !== "undefined" && encounterManager.currentTarget) || currentMonster, "magic", effectiveDmg);
      this.RecalculateDmg();
      [...Buff.BuffsArray].forEach((item) => item.TickBuff());
    }
  }
  RecalculateDmg() {
    this.dmg = 21 + Math.floor(gracz.magia * 0.38);
    const displayed = this.getEffectiveDamage(this.dmg);
    const el = document.querySelector(".fireballdmg");
    if (el) el.innerHTML = displayed;
  }
}
class Meditation extends Spell {
  constructor(iconinmodal, cost, minimummagic, castsound) {
    super(iconinmodal, cost, minimummagic, castsound);
    Spell.SpellsArray.push(this);
    this.CastCopy = this.Cast.bind(this);
    this.icon.addEventListener("click", this.CastCopy);
    this.dmg = 0;
    this.img = this.icon.children[0].children[0].children[0].src;
    this.turns = 4 + Math.floor(gracz.magia / 10);
    document.querySelector(".MeditationTurns").innerHTML = ` ${
      this.turns - 1
    } `;
    this.ownbuff = 1;
    this.iscasted = false;
  }
  Cast() {
    if (this.iscasted) return;
    if (isAttacking || (typeof isCombatResolving !== "undefined" && isCombatResolving)) return;
    const buff = this.consumeFreeSpellBuff();
const effectiveCost = getCombatSpellCost(this, buff.isFree);
    if (gracz.mana >= effectiveCost) {
      if (this.iscasted === false) {
        isAttacking = true;
        setTimeout(() => { isAttacking = false; }, 320);
        $("#MagiaModal").modal("hide");
        gracz.mana -= effectiveCost;
        updateManaDisplay();
        this.CastSound.play();
        this.ownbuff = 1.25;
        mods.buffmoddmg = this.ownbuff;
        this.AddBuff();
        Spell.SpellsArray.forEach((item) => item.RecalculateDmg());
        walka(gracz, (typeof encounterManager !== "undefined" && encounterManager.currentTarget) || currentMonster, "magic", this.dmg);
        [...Buff.BuffsArray].forEach((item) => item.TickBuff());
      }
    }
  }
  RecalculateDmg() {
    this.turns = 4 + Math.floor(gracz.magia / 10);
    const el = document.querySelector(".MeditationTurns");
    if (el) el.innerHTML = ` ${this.turns - 1}`;
  }
  AddBuff() {
    if (this.iscasted) return;
    this.currentBuff = new Buff(null, this.turns, "+25% obrażeń miecza", this.img, this);
  }
}
class Spark extends Spell {
  constructor(iconinmodal, cost, minimummagic, castsound) {
    super(iconinmodal, cost, minimummagic, castsound);
    this.CastCopy = this.Cast.bind(this);
    Spell.SpellsArray.push(this);
    this.icon.addEventListener("click", this.CastCopy);
    this.dmg = 10 + Math.floor(gracz.magia * 0.84);
    this.RecalculateDmg();
  }
  Cast() {
    if (this.iscasted) return;
    if (isAttacking || (typeof isCombatResolving !== "undefined" && isCombatResolving)) return;
    const buff = this.consumeFreeSpellBuff();
const effectiveCost = getCombatSpellCost(this, buff.isFree);
    if (gracz.mana >= effectiveCost) {
      isAttacking = true;
      setTimeout(() => { isAttacking = false; }, 320);
      $("#MagiaModal").modal("hide");
      gracz.mana -= effectiveCost;
      this.recordOffensiveCast(effectiveCost);
      updateManaDisplay();
      this.CastSound.play();
      const effectiveDmg = this.getEffectiveDamage(this.dmg, buff.isFree);
      walka(gracz, (typeof encounterManager !== "undefined" && encounterManager.currentTarget) || currentMonster, "magic", effectiveDmg);
      this.RecalculateDmg();
      [...Buff.BuffsArray].forEach((item) => item.TickBuff());
    }
  }
  RecalculateDmg() {
    this.dmg = 10 + Math.floor(gracz.magia * 0.84);
    const displayed = this.getEffectiveDamage(this.dmg);
    const el = document.querySelector(".sparkdmg");
    if (el) el.innerHTML = displayed;
  }
}
class Splash extends Spell {
  constructor(iconinmodal, cost, minimummagic, castsound) {
    super(iconinmodal, cost, minimummagic, castsound);
    this.CastCopy = this.Cast.bind(this);
    Spell.SpellsArray.push(this);
    this.icon.addEventListener("click", this.CastCopy);
    this.dmg = 18 + Math.floor(gracz.magia * 0.35);
    this.RecalculateDmg();
  }
  Cast() {
    if (this.iscasted) return;
    if (isAttacking || (typeof isCombatResolving !== "undefined" && isCombatResolving)) return;
    const buff = this.consumeFreeSpellBuff();
const effectiveCost = getCombatSpellCost(this, buff.isFree);
    if (gracz.mana >= effectiveCost) {
      isAttacking = true;
      setTimeout(() => { isAttacking = false; }, 320);
      $("#MagiaModal").modal("hide");
      gracz.mana -= effectiveCost;
      this.recordOffensiveCast(effectiveCost);
      updateManaDisplay();
      this.CastSound.play();
      const effectiveDmg = this.getEffectiveDamage(this.dmg, buff.isFree);
      walka(gracz, (typeof encounterManager !== "undefined" && encounterManager.currentTarget) || currentMonster, "magic_aoe", effectiveDmg);
      this.RecalculateDmg();
      [...Buff.BuffsArray].forEach((item) => item.TickBuff());
    }
  }
  RecalculateDmg() {
    this.dmg = 18 + Math.floor(gracz.magia * 0.35);
    const displayed = this.getEffectiveDamage(this.dmg);
    const el = document.querySelector(".splashdmg");
    if (el) el.innerHTML = displayed;
  }
}
class Heal extends Spell {
  constructor(iconinmodal, cost, minimummagic, castsound) {
    super(iconinmodal, cost, minimummagic, castsound);
    Spell.SpellsArray.push(this);

    this.CastCopy = this.Cast.bind(this);
    this.icon.addEventListener("click", this.CastCopy);
    this.dmg = 0;
    this.img = this.icon.children[0].children[0].children[0].src;
    this.turns = 3;
    this.iscasted = false;
    this.RecalculateDmg();
  }
  Cast() {
    if (this.iscasted) return;
    if (isAttacking || (typeof isCombatResolving !== "undefined" && isCombatResolving)) return;
    const buff = this.consumeFreeSpellBuff();
const effectiveCost = getCombatSpellCost(this, buff.isFree);
    if (gracz.mana >= effectiveCost) {
      if (this.iscasted === false) {
        isAttacking = true;
        setTimeout(() => { isAttacking = false; }, 320);
        $("#MagiaModal").modal("hide");
        gracz.mana -= effectiveCost;
        updateManaDisplay();
        this.CastSound.play();
        walka(gracz, (typeof encounterManager !== "undefined" && encounterManager.currentTarget) || currentMonster, "magic", this.dmg);
        this.RecalculateDmg();
        this.AddBuff();
        [...Buff.BuffsArray].forEach((item) => {
          if (item !== this.currentBuff) {
            item.TickBuff();
          }
        });
      }
    }
  }
  RecalculateDmg() {
    this.cost = 6;
    const costEl = document.querySelector("#healcost");
    if (costEl) costEl.innerHTML = this.cost;
    const healEl = document.querySelector(".healdmg");
    const percent = (6 + gracz.magia * .15) * (astrologyTree?.modifiers.hotMultiplier ?? 1);
    if (healEl) healEl.innerHTML = `${Number(percent.toFixed(1))}% × 3`;
  }
  AddBuff() {
    if (this.iscasted) return;
    const percent = (6 + gracz.magia * .15) * (astrologyTree?.modifiers.hotMultiplier ?? 1);
    this.currentBuff = new Buff(null, this.turns, `Leczy ${Number(percent.toFixed(1))}% Max HP przez 3 tury`, this.img, this);
  }
  onBuffTick() {
    if (this.iscasted) {
      const maxHp = liczmaxhp();
      const healPercent = (6 + gracz.magia * .15) / 100 * (astrologyTree?.modifiers.hotMultiplier ?? 1);
      const healAmount = Math.round(maxHp * healPercent);
      const oldHp = gracz.hp;
      gracz.hp = Math.min(maxHp, gracz.hp + healAmount);
      const actualHealed = Math.round(gracz.hp - oldHp);
      const overheal = Math.max(0, healAmount - actualHealed);
      if (overheal && astrologyTree?.masteryActive?.("alchemyMastery")) {
        const cap = Math.round(maxHp * .15);
        const gained = Math.min(Math.max(0, cap - tacticalCombatState().shield), overheal);
        if (gained > 0) { tacticalCombatState().shield += gained; showCombatEffect(`DRUGA SKÓRA: +${gained} BARIERY`, "enchant"); }
      }
      if (actualHealed > 0) {
        showCombatEffect(`+${actualHealed} HP (HoT)`, "enchant");
        spawnDamageNumber("player", `💖 +${actualHealed} HOТ`, "heal");
        if (FirstHP._animTimer) {
          clearInterval(FirstHP._animTimer);
          FirstHP._animTimer = null;
        }
        FirstHP.innerHTML = `HP:${Math.round(gracz.hp)}`;
        updatefightstats(gracz, currentMonster);
      }
    }
  }
}
class BloodMagic extends Spell {
  constructor(iconinmodal, cost, minimummagic, castsound) {
    super(iconinmodal, cost, minimummagic, castsound);
    this.usesHealthCost = true;
    this.CastCopy = this.Cast.bind(this);
    Spell.SpellsArray.push(this);
    this.icon.addEventListener("click", this.CastCopy);
    this.dmg = 22 + Math.floor(gracz.magia * 0.35);
    this.RecalculateDmg();
  }
  Cast() {
    if (this.iscasted) return;
    if (isAttacking || (typeof isCombatResolving !== "undefined" && isCombatResolving)) return;
    const buff = this.consumeFreeSpellBuff();
    this.cost = buff.isFree ? 0 : Math.floor(gracz.hp * 0.25);
    if (gracz.hp >= this.cost) {
      isAttacking = true;
      setTimeout(() => { isAttacking = false; }, 320);
      $("#MagiaModal").modal("hide");
      if (this.cost > 0) {
        animateValue(FirstHP, gracz.hp, gracz.hp - this.cost, 200);
        gracz.hp -= this.cost;
      }
      this.recordOffensiveCast(0);
      updateManaDisplay();
      this.CastSound.play();
      const effectiveDmg = this.getEffectiveDamage(this.dmg, buff.isFree);
      walka(gracz, (typeof encounterManager !== "undefined" && encounterManager.currentTarget) || currentMonster, "magic", effectiveDmg);
      this.RecalculateDmg();
      [...Buff.BuffsArray].forEach((item) => item.TickBuff());
    }
  }
  RecalculateDmg() {
    this.dmg = 22 + Math.floor(gracz.magia * 0.35);
    const displayed = this.getEffectiveDamage(this.dmg);
    const el = document.querySelector(".blooddmg");
    if (el) el.innerHTML = displayed;
  }
}
const kulaognista = new Fireball(
  document.querySelector("#fireball"),
  2,
  5,
  document.querySelector("#fireboltaudio")
);
const medytacja = new Meditation(
  document.querySelector("#meditation"),
  10,
  10,
  document.querySelector("#MeditationAudio")
);
const iska = new Spark(
  document.querySelector("#spark"),
  25,
  25,
  document.querySelector(".Electricsound")
);
const chlapniecie = new Splash(
  document.querySelector("#splash"),
  10,
  10,
  document.querySelector("#SplashAudio")
);
const leczenie = new Heal(
  document.querySelector("#Heal"),
  5,
  5,
  document.querySelector("#HealAudio")
);
const MagiaKrwi = new BloodMagic(
  document.querySelector("#BloodMagic"),
  Math.floor(gracz.hp * 0.25),
  Math.floor(gracz.hp * 0.25),
  document.querySelector("#BloodSound")
);
document.querySelector("#MagiaModal")?.addEventListener("show.bs.modal", () => {
  Spell.SpellsArray.forEach((item) => item.RecalculateDmg());
  refreshCombatSpellSlots();
});
refreshCombatSpellSlots();
function ProgressBar() {
  let i = 0;
  this.xp = 1000;
  this.basexp = 0;
  this.przelicznik = Math.floor(this.xp / 100);
  this.pendingXp = 0;
  this.grantXp = function (amount) {
    const val = Math.max(0, Math.round(Number(amount) || 0));
    if (val <= 0) return;
    this.pendingXp = (this.pendingXp || 0) + val;
  };
  this.move = function (xp, przelicznik, basexp) {
    if (i == 0) {
      i = 1;
      var width;
      width = 1;
      this.gainedxp = false;
      var id = setInterval(frame, 250);
      function frame() {
        if (bar.gainedxp) {
          let rand = generateRandomNumber(6, 8);
          const xpMultiplier =
            (astrologyTree?.modifiers.xpMultiplier ?? 1) *
(dungeonPathManager?.currentRewardModifier?.xpMultiplier ?? 1) * (1 + (equipmentAffixes().expBonus || 0));
          basexp += Math.floor((xp / rand) * xpMultiplier);
          bar.basexp = basexp;
          save();
          bar.gainedxp = false;
        }
        if (bar.pendingXp > 0) {
          const xpMultiplier =
            (astrologyTree?.modifiers.xpMultiplier ?? 1) * (1 + (equipmentAffixes().expBonus || 0));
          basexp += Math.max(1, Math.floor(bar.pendingXp * xpMultiplier));
          bar.pendingXp = 0;
          bar.basexp = basexp;
        }
        percentage = Math.floor(basexp / przelicznik);
        width = percentage;
        if (width >= 100) {
          clearInterval(id);
          elem.style.width = "1%";
          elem.innerHTML = "1%";
          i = 0;
          bar.rerender();
          xpvalue.innerHTML = basexp + "/" + xp;
        } else {
          xpvalue.innerHTML = Math.floor(basexp) + "/" + Math.floor(xp);
          elem.style.width = width + "%";
          elem.innerHTML = Math.floor(width) + "%";
        }
      }
    }
  };
  this.rerender = function () {
    clearInterval(timer);
    Math.floor((this.xp = this.xp * 1.06));
    this.basexp = 1;
    this.przelicznik = Math.floor(this.xp / 100);
    level++;
    freepoints += 2;
    checkforpoint();
    updatenumbers();
    updatelevel();
    this.move(this.xp, this.przelicznik, this.basexp);
  };
  this.loadlevel = function () {
    const placeholder = bar.basexp;
    for (let i = 1; i < level; i++) {
      Math.floor((this.xp = this.xp * 1.06));
      this.basexp = 1;
      this.przelicznik = Math.floor(this.xp / 100);
    }
    this.basexp = placeholder;
    this.move(this.xp, this.przelicznik, this.basexp);
  };
  let timer = setInterval(() => {
    this.move(this.xp, this.przelicznik, this.basexp);
  }, 1000);
}
let bar = new ProgressBar();
let phase3LootUpliftNextRoll = false;
function rollLootRarity(min, max) {
  let best = generateRandomNumber(min, max);
  const rolls = (typeof gracz !== "undefined" && gracz?.tacticalCombat?.fortuneRareRolls) || 1;
  for (let i = 1; i < rolls; i++) best = Math.max(best, generateRandomNumber(min, max));
  if (phase3LootUpliftNextRoll) {
    phase3LootUpliftNextRoll = false;
    const chance = (astrologyTree?.rank?.("wealthLoot") || 0) * .8;
    if (chance > 0 && generateRandomNumber(1, 1000) <= chance * 10) {
      best = best < 65 ? 65 : best <= 95 ? 96 : best < 100 ? 100 : best;
      showCombatEffect("POSZUKIWACZ: RZADKOŚĆ ŁUPU +1 🪙", "critical");
    }
  }
  return best;
}
class Miecz {
  constructor() {
    let rand = generateRandomNumber(1, 5);
    this.type = "sword";
    this.subtype = "sword";
    this.identyfikator = NrPerFloor;
    this.icon = wylosujlootsword();
    this.upgradeLevel = 0;
    this.wylosujstatystyki = function (MIN, MAX) {
      this.losowa = rollLootRarity(MIN, MAX);
      if (this.losowa < 65) {
        this.atak = Math.round(generateRandomNumber(3, 8) * (2 + mods.eqmod));
        this.price = generateRandomNumber(11, 20);
        this.rarity = "Common";
        this.kolor = "gray";
        this.title = `${tytułymiecz[0][0]} miecz ${tytułymiecz[0][rand]}`;
      } else if (this.losowa >= 65 && this.losowa <= 95) {
        this.atak = Math.round(generateRandomNumber(9, 12) * (2 + mods.eqmod));
        this.price = generateRandomNumber(35, 60);
        this.rarity = "Rare";
        this.kolor = "blue";
        this.title = `${tytułymiecz[1][0]} miecz ${tytułymiecz[1][rand]}`;
      } else if (this.losowa > 95 && this.losowa < 100) {
        this.atak = Math.round(generateRandomNumber(13, 18) * (2 + mods.eqmod));
        this.price = generateRandomNumber(120, 150);
        this.rarity = "Epic";
        this.kolor = "purple";
        this.title = `${tytułymiecz[2][0]} miecz ${tytułymiecz[2][rand]}`;
      } else if (this.losowa === 100) {
        this.atak = Math.round(generateRandomNumber(20, 25) * (2 + mods.eqmod));
        this.price = generateRandomNumber(300, 450);
        this.rarity = "Legendary";
        this.kolor = "orange";
        this.title = `${tytułymiecz[3][0]} miecz ${tytułymiecz[3][rand]}`;
      }
      this.icon = wylosujlootsword(this.rarity);
      const curStageProg = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : 1;
      this.affixes = generateItemAffixes("sword", this.rarity, curStageProg);
      AffixRules.refresh(this, true);
      this.enchantment = rollSwordEnchantment(this.rarity, bossloot === true);
    };
    this.getTooltipHtml = function () {
      const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${upgradeStr}<br>
        Atak: ${this.atak}<br>
        ${swordAffixesTooltip(this.affixes)}
        ${swordEnchantmentTooltip(this.enchantment)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor};">${this.rarity}</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}
class Staff {
  constructor() {
    this.type = "sword";
    this.subtype = "staff";
    this.identyfikator = NrPerFloor;
    this.icon = wylosujlootstaff();
    this.upgradeLevel = 0;
    this.wylosujstatystyki = function (MIN, MAX) {
      this.losowa = rollLootRarity(MIN, MAX);
      if (this.losowa < 65) {
        const rand = generateRandomNumber(1, tytułystaff[0].length - 1);
        this.magia = Math.round(generateRandomNumber(6, 10) * (1 + mods.eqmod));
        this.astrologia = Math.round(generateRandomNumber(6, 10) * (1 + mods.eqmod));
        this.price = generateRandomNumber(11, 20);
        this.rarity = "Common";
        this.kolor = "gray";
        this.title = `${tytułystaff[0][0]} kostur ${tytułystaff[0][rand]}`;
      } else if (this.losowa >= 65 && this.losowa <= 95) {
        const rand = generateRandomNumber(1, tytułystaff[1].length - 1);
        this.magia = Math.round(generateRandomNumber(12, 18) * (1 + mods.eqmod));
        this.astrologia = Math.round(generateRandomNumber(12, 18) * (1 + mods.eqmod));
        this.price = generateRandomNumber(35, 60);
        this.rarity = "Rare";
        this.kolor = "blue";
        this.title = `${tytułystaff[1][0]} kostur ${tytułystaff[1][rand]}`;
      } else if (this.losowa > 95 && this.losowa < 100) {
        const rand = generateRandomNumber(1, tytułystaff[2].length - 1);
        this.magia = Math.round(generateRandomNumber(20, 30) * (1 + mods.eqmod));
        this.astrologia = Math.round(generateRandomNumber(20, 30) * (1 + mods.eqmod));
        this.price = generateRandomNumber(120, 150);
        this.rarity = "Epic";
        this.kolor = "purple";
        this.title = `${tytułystaff[2][0]} kostur ${tytułystaff[2][rand]}`;
      } else if (this.losowa === 100) {
        const rand = generateRandomNumber(1, tytułystaff[3].length - 1);
        this.magia = Math.round(generateRandomNumber(35, 50) * (1 + mods.eqmod));
        this.astrologia = Math.round(generateRandomNumber(35, 50) * (1 + mods.eqmod));
        this.price = generateRandomNumber(300, 450);
        this.rarity = "Legendary";
        this.kolor = "orange";
        this.title = `${tytułystaff[3][0]} kostur ${tytułystaff[3][rand]}`;
      }
      this.icon = wylosujlootstaff(this.rarity);
      const curStageProg = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : 1;
      this.affixes = generateItemAffixes("staff", this.rarity, curStageProg);
      AffixRules.refresh(this, true);
      this.enchantment = rollStaffEnchantment(this.rarity, bossloot === true);
    };
    this.nazwa = this.identyfikator;
    this.getTooltipHtml = function () {
      const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${upgradeStr}<br>
        Astrologia: ${this.astrologia}<br>
        Magia: ${this.magia}<br>
        ${formatItemAffixesTooltip(this.affixes)}
        ${staffEnchantmentTooltip(this.enchantment)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor};">${this.rarity}</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
  wylosujlootstaff(rarity = "Common") {
    return wylosujlootstaff(rarity);
  }
}
class Chestplate {
  constructor() {
    let rand = generateRandomNumber(1, 5);
    this.type = "chestplate";
    this.subtype = "chestplate";
    this.identyfikator = NrPerFloor;
    this.icon = wylosujlootchestplate();
    this.upgradeLevel = 0;
    this.wylosujstatystyki = function (MIN, MAX) {
      this.losowa = rollLootRarity(MIN, MAX);
      if (this.losowa < 65) {
        this.hp = Math.round(generateRandomNumber(5, 30) * (2 + mods.eqmod));
        this.price = generateRandomNumber(11, 20);
        this.rarity = "Common";
        this.kolor = "gray";
        this.title = `${tytułyzbroja[0][0]} napiersnik ${tytułyzbroja[0][rand]}`;
      } else if (this.losowa >= 65 && this.losowa <= 95) {
        this.hp = Math.round(generateRandomNumber(31, 55) * (2 + mods.eqmod));
        this.price = generateRandomNumber(20, 35);
        this.rarity = "Rare";
        this.kolor = "blue";
        this.title = `${tytułyzbroja[1][0]} napiersnik ${tytułyzbroja[1][rand]}`;
      } else if (this.losowa > 95 && this.losowa < 100) {
        this.hp = Math.round(generateRandomNumber(56, 79) * (2 + mods.eqmod));
        this.price = generateRandomNumber(120, 150);
        this.rarity = "Epic";
        this.kolor = "purple";
        this.title = `${tytułyzbroja[2][0]} napiersnik ${tytułyzbroja[2][rand]}`;
      } else if (this.losowa === 100) {
        this.hp = Math.round(generateRandomNumber(80, 115) * (2 + mods.eqmod));
        this.price = generateRandomNumber(300, 450);
        this.rarity = "Legendary";
        this.kolor = "orange";
        this.title = `${tytułyzbroja[3][0]} napiersnik ${tytułyzbroja[3][rand]}`;
      }
      this.icon = wylosujlootchestplate(this.rarity);
      const curStageProg = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : 1;
      this.affixes = generateItemAffixes("chestplate", this.rarity, curStageProg);
      AffixRules.refresh(this, true);
    };
    this.nazwa = this.identyfikator;
    this.getTooltipHtml = function () {
      const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${upgradeStr}<br>
        HP: ${this.hp}<br>
        ${formatItemAffixesTooltip(this.affixes)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor};">${this.rarity}</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}
class Ring {
  constructor() {
    let rand = generateRandomNumber(1, 5);
    this.type = "ring";
    this.subtype = "ring";
    this.identyfikator = NrPerFloor;
    this.icon = wylosujlootring();
    this.upgradeLevel = 0;
    this.wylosujstatystyki = function (MIN, MAX) {
      this.losowa = rollLootRarity(MIN, MAX);
      if (this.losowa < 65) {
        this.astrologia = Math.round(generateRandomNumber(3, 6) * (1 + mods.eqmod));
        this.magia = Math.round(generateRandomNumber(3, 6) * (1 + mods.eqmod));
        this.price = generateRandomNumber(11, 20);
        this.rarity = "Common";
        this.kolor = "gray";
        this.title = `${tytułyring[0][0]} pierscien ${tytułyring[0][rand]}`;
      } else if (this.losowa >= 65 && this.losowa <= 95) {
        this.astrologia = Math.round(generateRandomNumber(7, 12) * (1 + mods.eqmod));
        this.magia = Math.round(generateRandomNumber(7, 12) * (1 + mods.eqmod));
        this.price = generateRandomNumber(35, 60);
        this.rarity = "Rare";
        this.kolor = "blue";
        this.title = `${tytułyring[1][0]} pierscien ${tytułyring[1][rand]}`;
      } else if (this.losowa > 95 && this.losowa < 100) {
        this.astrologia = Math.round(generateRandomNumber(14, 20) * (1 + mods.eqmod));
        this.magia = Math.round(generateRandomNumber(14, 20) * (1 + mods.eqmod));
        this.price = generateRandomNumber(120, 150);
        this.rarity = "Epic";
        this.kolor = "purple";
        this.title = `${tytułyring[2][0]} pierscien ${tytułyring[2][rand]}`;
      } else if (this.losowa === 100) {
        this.astrologia = Math.round(generateRandomNumber(22, 32) * (1 + mods.eqmod));
        this.magia = Math.round(generateRandomNumber(22, 32) * (1 + mods.eqmod));
        this.price = generateRandomNumber(300, 450);
        this.rarity = "Legendary";
        this.kolor = "orange";
        this.title = `${tytułyring[3][0]} pierscien ${tytułyring[3][rand]}`;
      }
      this.icon = wylosujlootring(this.rarity);
      const curStageProg = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : 1;
      this.affixes = generateItemAffixes("ring", this.rarity, curStageProg);
      AffixRules.refresh(this, true);
      const powerRange = Phase3Rules.RARITY_POWER[this.rarity] || [0, 0];
      this.staffEnchantPowerPercent = generateRandomNumber(powerRange[0], powerRange[1]);
      this.ringRune = rollRingRune(this.rarity);
      this.phase3RingVersion = 1;
    };
    this.nazwa = this.identyfikator;
    this.getTooltipHtml = function () {
      const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${upgradeStr}<br>
        Astrologia: ${this.astrologia}<br>
        Magia: ${this.magia}<br>
        Moc enchantu kostura: +${this.staffEnchantPowerPercent || 0}%<br>
        ${ringRuneTooltip(this.ringRune)}
        ${formatItemAffixesTooltip(this.affixes)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor};">${this.rarity}</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}
class Book {
  constructor() {
    this.type = "book";
    this.identyfikator = NrPerFloor;
    this.icon = "img/icons/ui/spellbook.png";
    this.price = 50;
    this.wylosujstatystyki = function (MIN, MAX) {
      this.losowa = generateRandomNumber(MIN, MAX);
      if (this.losowa < 25) {
        this.whatgives = "Atak";
      } else if (this.losowa >= 25 && this.losowa < 50) {
        this.whatgives = "Health";
      } else if (this.losowa >= 50 && this.losowa < 75) {
        this.whatgives = "Magia";
      } else if (this.losowa >= 75 && this.losowa <= 100) {
        this.whatgives = "Astrology";
      }
    };
    this.getTooltipHtml = function () {
      return `
        Book of knowledge<br>
        Grants 1 point into: ${this.whatgives}<br>
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}
class ReplikatorAtomowy {
  constructor() {
    this.title = "Replikator Atomowy";
    this.rarity = "Special";
    this.kolor = "#ff00ea";
    this.type = "sword";
    this.identyfikator = NrPerFloor;
    this.subtype = "Special";
    this.icon = "img/icons/weapons/staves/ufo_blaster.png";
    this.price = 1200;
    this.atak = 100;
    this.magia = 30;
    this.astrologia = 30;
    this.hp = 50;
    this.upgradeLevel = 0;
    this.wylosujstatystyki = function () {
      return;
    };
    this.getTooltipHtml = function () {
      const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        Replikator Atomowy${upgradeStr}<br>
        *To ten sam model którym Jarek Lichwała zreplikował atomy Małego Korisa.*<br>
        Rarity:<span class='Special'> Special</span><br>
        Atak: ${this.atak}<br>
        HP: ${this.hp}<br>
        Astrologia: ${this.astrologia}<br>
        Magia: ${this.magia}<br>
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "special",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}
class Gauntlet {
  constructor() {
    let rand = generateRandomNumber(1, 5);
    this.type = "gauntlet";
    this.subtype = "gauntlet";
    this.identyfikator = NrPerFloor;
    this.icon = wylosujlootgauntlet();
    this.upgradeLevel = 0;
    this.wylosujstatystyki = function (MIN, MAX) {
      this.losowa = rollLootRarity(MIN, MAX);
      if (this.losowa < 65) {
        this.atak = Math.round(generateRandomNumber(4, 7) * (1 + mods.eqmod));
        this.enchantBonusPercent = generateRandomNumber(10, 15);
        this.price = generateRandomNumber(12, 22);
        this.rarity = "Common";
        this.kolor = "gray";
        this.title = `${tytułyrekawice[0][0]} rękawice ${tytułyrekawice[0][rand]}`;
      } else if (this.losowa >= 65 && this.losowa <= 95) {
        this.atak = Math.round(generateRandomNumber(8, 12) * (1 + mods.eqmod));
        this.enchantBonusPercent = generateRandomNumber(16, 25);
        this.price = generateRandomNumber(35, 65);
        this.rarity = "Rare";
        this.kolor = "blue";
        this.title = `${tytułyrekawice[1][0]} rękawice ${tytułyrekawice[1][rand]}`;
      } else if (this.losowa > 95 && this.losowa < 100) {
        this.atak = Math.round(generateRandomNumber(13, 18) * (1 + mods.eqmod));
        this.enchantBonusPercent = generateRandomNumber(26, 40);
        this.price = generateRandomNumber(120, 160);
        this.rarity = "Epic";
        this.kolor = "purple";
        this.title = `${tytułyrekawice[2][0]} rękawice ${tytułyrekawice[2][rand]}`;
      } else if (this.losowa === 100) {
        this.atak = Math.round(generateRandomNumber(19, 26) * (1 + mods.eqmod));
        this.enchantBonusPercent = generateRandomNumber(45, 60);
        this.price = generateRandomNumber(300, 480);
        this.rarity = "Legendary";
        this.kolor = "orange";
        this.title = `${tytułyrekawice[3][0]} rękawice ${tytułyrekawice[3][rand]}`;
      }
      this.icon = wylosujlootgauntlet(this.rarity);
      this.affix = rollGauntletAffix(this.rarity);
      const curStageProg = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : 1;
      this.affixes = generateItemAffixes("gauntlet", this.rarity, curStageProg);
      AffixRules.refresh(this, true);
    };
    this.nazwa = this.identyfikator;
    this.getTooltipHtml = function () {
      const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${upgradeStr}<br>
        Atak: +${this.atak}<br>
        Bonus do Enchantów: +${this.enchantBonusPercent}%<br>
        ${gauntletAffixTooltip(this.affix)}
        ${formatItemAffixesTooltip(this.affixes)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor};">${this.rarity}</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}
class Shield {
  constructor() {
    let rand = generateRandomNumber(1, 5);
    this.type = "shield";
    this.subtype = "shield";
    this.identyfikator = NrPerFloor;
    this.icon = wylosujlootshield();
    this.upgradeLevel = 0;
    this.wylosujstatystyki = function (MIN, MAX) {
      this.losowa = rollLootRarity(MIN, MAX);
      if (this.losowa < 65) {
        this.hp = Math.round(generateRandomNumber(15, 35) * (1 + mods.eqmod));
        this.blockBonus = generateRandomNumber(10, 18);
        this.price = generateRandomNumber(15, 25);
        this.rarity = "Common";
        this.kolor = "gray";
        this.title = `${tytułytarcza[0][0]} tarcza ${tytułytarcza[0][rand]}`;
      } else if (this.losowa >= 65 && this.losowa <= 95) {
        this.hp = Math.round(generateRandomNumber(36, 65) * (1 + mods.eqmod));
        this.blockBonus = generateRandomNumber(19, 28);
        this.price = generateRandomNumber(35, 65);
        this.rarity = "Rare";
        this.kolor = "blue";
        this.title = `${tytułytarcza[1][0]} tarcza ${tytułytarcza[1][rand]}`;
      } else if (this.losowa > 95 && this.losowa < 100) {
        this.hp = Math.round(generateRandomNumber(66, 95) * (1 + mods.eqmod));
        this.blockBonus = generateRandomNumber(29, 38);
        this.price = generateRandomNumber(120, 160);
        this.rarity = "Epic";
        this.kolor = "purple";
        this.title = `${tytułytarcza[2][0]} tarcza ${tytułytarcza[2][rand]}`;
      } else if (this.losowa === 100) {
        this.hp = Math.round(generateRandomNumber(100, 140) * (1 + mods.eqmod));
        this.blockBonus = generateRandomNumber(39, 50);
        this.price = generateRandomNumber(300, 480);
        this.rarity = "Legendary";
        this.kolor = "orange";
        this.title = `${tytułytarcza[3][0]} tarcza ${tytułytarcza[3][rand]}`;
      }
      this.icon = wylosujlootshield(this.rarity);
      const curStageProg = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : 1;
      this.affixes = generateItemAffixes("shield", this.rarity, curStageProg);
      AffixRules.refresh(this, true);
    };
    this.nazwa = this.identyfikator;
    this.getTooltipHtml = function () {
      const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${upgradeStr}<br>
        Blok Tarczy: +${this.blockBonus}% (Łącznie: ${Math.min(100, 50 + this.blockBonus)}% redukcji)<br>
        HP: +${this.hp}<br>
        ${formatItemAffixesTooltip(this.affixes)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor};">${this.rarity}</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}
class KoronaWladcy {
  constructor() {
    this.type = "ring";
    this.subtype = "unique";
    this.identyfikator = NrPerFloor;
    this.icon = "img/icons/rings/ignis_ring.png";
    this.rarity = "Special";
    this.kolor = "#ff00ea";
    this.title = "Korona Władcy Podziemi";
    this.atak = 12;
    this.hp = 50;
    this.magia = 15;
    this.astrologia = 15;
    this.price = 500;
    this.upgradeLevel = 0;
    this.affixes = {
      prefixes: [{ id: "crown_rule", name: "Monarchy", color: "#ffd700", description: "+15% Obrażeń i +10% Szansy na Krytyk", critChance: 10, allDamageBonus: 0.15 }],
      suffixes: [{ id: "crown_glory", name: "Chwały", color: "#e040fb", description: "+20% więcej Yang z wrogów", goldBonus: 0.20 }],
      prefix: { id: "crown_rule", name: "Monarchy", color: "#ffd700", description: "+15% Obrażeń i +10% Szansy na Krytyk", critChance: 10, allDamageBonus: 0.15 },
      suffix: { id: "crown_glory", name: "Chwały", color: "#e040fb", description: "+20% więcej Yang z wrogów", goldBonus: 0.20 }
    };
    AffixRules.refresh(this, true);
    AffixRules.refresh(this, true);
    AffixRules.refresh(this, true);
    this.wylosujstatystyki = function () {};
    this.getTooltipHtml = function () {
      const up = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${up}<br>
        *Wykuta w otchłani korona pierwszego władcy katakumb.*<br>
        Rarity: <span style="color:${this.kolor}; font-weight:bold;">${this.rarity}</span><br>
        Atak: +${this.atak}<br>
        HP: +${this.hp}<br>
        Magia: +${this.magia}<br>
        Astrologia: +${this.astrologia}<br>
        ${formatItemAffixesTooltip(this.affixes)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "special",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}
class EgidaIgnisa {
  constructor() {
    this.type = "shield";
    this.subtype = "shield";
    this.identyfikator = NrPerFloor;
    this.icon = "img/icons/shields/ignis_shield.png";
    this.rarity = "Legendary";
    this.kolor = "orange";
    this.title = "Płomienna Egida Ignisa";
    this.blockBonus = 48;
    this.hp = 160;
    this.price = 650;
    this.upgradeLevel = 0;
    this.affixes = {
      prefixes: [{ id: "hellfire_guard", name: "Piekielnego Płomienia", color: "#ff5722", description: "+20% redukcji obrażeń i odbija 35% DMG w podpaleniu", burnThornsPercent: 35, dmgReduction: 0.20 }],
      suffixes: [{ id: "soulforged", name: "Kuźnika Dusz", color: "#ffd700", description: "+15% szansy na Perfect Block (0 dmg)", perfectBlockBonus: 15 }],
      prefix: { id: "hellfire_guard", name: "Piekielnego Płomienia", color: "#ff5722", description: "+20% redukcji obrażeń i odbija 35% DMG w podpaleniu", burnThornsPercent: 35, dmgReduction: 0.20 },
      suffix: { id: "soulforged", name: "Kuźnika Dusz", color: "#ffd700", description: "+15% szansy na Perfect Block (0 dmg)", perfectBlockBonus: 15 }
    };
    this.wylosujstatystyki = function () {};
    this.getTooltipHtml = function () {
      const up = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${up}<br>
        *Tarcza wykuta w żywym ogniu przez Ignisa, Kuźnika Dusz.*<br>
        Blok Tarczy: +${this.blockBonus}% (Łącznie: 98% redukcji!)<br>
        HP: +${this.hp}<br>
        ${formatItemAffixesTooltip(this.affixes)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor}; font-weight:bold;">${this.rarity}</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}
class SzczypceIgnisa {
  constructor() {
    this.type = "sword";
    this.subtype = "sword";
    this.identyfikator = NrPerFloor;
    this.icon = "img/icons/weapons/swords/ignis_hammer.png";
    this.rarity = "Legendary";
    this.kolor = "orange";
    this.title = "Piekielne Szczypce Ignisa";
    this.atak = 45;
    this.price = 650;
    this.upgradeLevel = 0;
    this.enchantment = {
      id: "emberbrand",
      name: "Emberbrand (Płomień Ignisa)",
      color: "#ff7a18",
      description: "Emberbrand: podpalenie na 3 tury (bazowo 25% Atk/turę, wzmacniane afiksami). Naładowany atak: 1.5× Atk i silniejsze podpalenie wybranego celu."
    };
    this.affixes = {
      prefixes: [{ id: "molten_core", name: "Płynnej Lawy", color: "#ff3d00", description: "+25% do bazowego ataku i podpalenia", attackBonusPercent: 25, burnDamageBonus: 0.25 }],
      suffixes: [{ id: "soul_temper", name: "Hartowania Dusz", color: "#ffd700", description: "Obrażenia Ciosu Enchantu (co 3. uderzenie miecza): +40%", chargedDmgBonus: 0.40 }],
      prefix: { id: "molten_core", name: "Płynnej Lawy", color: "#ff3d00", description: "+25% do bazowego ataku i podpalenia", attackBonusPercent: 25, burnDamageBonus: 0.25 },
      suffix: { id: "soul_temper", name: "Hartowania Dusz", color: "#ffd700", description: "Obrażenia Ciosu Enchantu (co 3. uderzenie miecza): +40%", chargedDmgBonus: 0.40 }
    };
    this.wylosujstatystyki = function () {};
    this.getTooltipHtml = function () {
      const up = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${up}<br>
        *Narzędzie pracy Ignisa, którym wykuwał pancerze demonów.*<br>
        Atak: ${this.atak}<br>
        ${formatItemAffixesTooltip(this.affixes)}
        ${swordEnchantmentTooltip(this.enchantment)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor}; font-weight:bold;">${this.rarity}</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}
class OstrzeZgladzonedoKrola {
  constructor() {
    this.type = "sword";
    this.subtype = "sword";
    this.identyfikator = NrPerFloor;
    this.icon = "img/icons/weapons/swords/legendary/sword_2.png";
    this.rarity = "Legendary";
    this.kolor = "orange";
    this.title = "Ostrze Zgładzonego Króla";
    this.atak = 38;
    this.price = 600;
    this.upgradeLevel = 0;
    this.enchantment = {
      id: "soul_harvest",
      name: "Żniwo Dusz (Król Szkieletów)",
      color: "#f87171",
      description: "Żniwo Dusz: Atak ma 20% szansy na wyssanie 15% zadanych obrażeń jako punkty zdrowia bohatera."
    };
    this.affixes = {
      prefixes: [{ id: "undead_cleave", name: "Kościanego Rozdarcia", color: "#f87171", description: "+15% szansy na krytyk i +35% mnożnika krytyka", critChance: 15, critDamageBonus: 0.35 }],
      suffixes: [{ id: "death_drain", name: "Potępionych Dusz", color: "#c084fc", description: "+20% dodatkowych obrażeń przeciwko wrogom", allDamageBonus: 0.20 }],
      prefix: { id: "undead_cleave", name: "Kościanego Rozdarcia", color: "#f87171", description: "+15% szansy na krytyk i +35% mnożnika krytyka", critChance: 15, critDamageBonus: 0.35 },
      suffix: { id: "death_drain", name: "Potępionych Dusz", color: "#c084fc", description: "+20% dodatkowych obrażeń przeciwko wrogom", allDamageBonus: 0.20 }
    };
    AffixRules.refresh(this, true);
    this.wylosujstatystyki = function () {};
    this.getTooltipHtml = function () {
      const up = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${up}<br>
        *Przeklęty oręż wykuty z kości i run potępienia przez Króla Szkieletów.*<br>
        Atak: +${this.atak}<br>
        ${formatItemAffixesTooltip(this.affixes)}
        ${swordEnchantmentTooltip(this.enchantment)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor}; font-weight:bold;">${this.rarity}</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}

class SerceWulkanu {
  constructor() {
    this.type = "ring";
    this.subtype = "unique";
    this.identyfikator = NrPerFloor;
    this.icon = "img/icons/rings/legendary/ring_2.png";
    this.rarity = "Legendary";
    this.kolor = "orange";
    this.title = "Serce Wulkanu";
    this.atak = 18;
    this.hp = 120;
    this.magia = 20;
    this.astrologia = 10;
    this.price = 620;
    this.upgradeLevel = 0;
    this.affixes = {
      prefixes: [{ id: "magma_surge", name: "Erupcji Magmy", color: "#ea580c", description: "+20% do wszystkich obrażeń i +35% do efektów podpalenia", allDamageBonus: 0.20, burnDamageBonus: 0.35 }],
      suffixes: [{ id: "obsidian_core", name: "Obsydianowego Rdzenia", color: "#f97316", description: "+15% redukcji otrzymywanych obrażeń", dmgReduction: 0.15 }],
      prefix: { id: "magma_surge", name: "Erupcji Magmy", color: "#ea580c", description: "+20% do wszystkich obrażeń i +35% do efektów podpalenia", allDamageBonus: 0.20, burnDamageBonus: 0.35 },
      suffix: { id: "obsidian_core", name: "Obsydianowego Rdzenia", color: "#f97316", description: "+15% redukcji otrzymywanych obrażeń", dmgReduction: 0.15 }
    };
    AffixRules.refresh(this, true);
    this.wylosujstatystyki = function () {};
    this.getTooltipHtml = function () {
      const up = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${up}<br>
        *Skrzepły rdzeń Magmowego Kolosa, pulsujący żarem jądra ziemi.*<br>
        Rarity: <span style="color:${this.kolor}; font-weight:bold;">${this.rarity}</span><br>
        Atak: +${this.atak}<br>
        HP: +${this.hp}<br>
        Magia: +${this.magia}<br>
        Astrologia: +${this.astrologia}<br>
        ${formatItemAffixesTooltip(this.affixes)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "special",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}

class PlaszczPustki {
  constructor() {
    this.type = "chestplate";
    this.subtype = "chestplate";
    this.identyfikator = NrPerFloor;
    this.icon = "img/icons/armor/legendary/armor_2.png";
    this.rarity = "Legendary";
    this.kolor = "orange";
    this.title = "Płaszcz Pustki";
    this.hp = 180;
    this.astrologia = 25;
    this.price = 640;
    this.upgradeLevel = 0;
    this.affixes = {
      prefixes: [{ id: "void_veil", name: "Całunu Pustki", color: "#a855f7", description: "+15% redukcji obrażeń i +10% szansy na uniknięcie ciosu", dmgReduction: 0.15, dodgeChance: 10 }],
      suffixes: [{ id: "shadow_step", name: "Kroku w Cieniu", color: "#c084fc", description: "+15% do wszystkich zadawanych obrażeń", allDamageBonus: 0.15 }],
      prefix: { id: "void_veil", name: "Całunu Pustki", color: "#a855f7", description: "+15% redukcji obrażeń i +10% szansy na uniknięcie ciosu", dmgReduction: 0.15, dodgeChance: 10 },
      suffix: { id: "shadow_step", name: "Kroku w Cieniu", color: "#c084fc", description: "+15% do wszystkich zadawanych obrażeń", allDamageBonus: 0.15 }
    };
    AffixRules.refresh(this, true);
    this.wylosujstatystyki = function () {};
    this.getTooltipHtml = function () {
      const up = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${up}<br>
        *Tkany ze zmaterializowanego mroku pancerz Cienia Otchłani.*<br>
        HP: +${this.hp}<br>
        Astrologia: +${this.astrologia}<br>
        ${formatItemAffixesTooltip(this.affixes)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor}; font-weight:bold;">${this.rarity}</span>
      `;
    };
    this.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
    this.usunopis = function () {
      this.nazwa.destroy();
    };
  }
}

function addSpecificItem(itemInstance) {
  for (let i = 0; i < inventoryarray.length; i++) {
    if (inventoryarray[i].hasitem === false) {
      inventoryarray[i].item = itemInstance;
      inventoryarray[i].hasitem = true;
      setURL(inventoryarray[i].slot, itemInstance.icon);
      itemInstance.opis(inventoryarray[i].slot);
      updateDraggableAttributes();
      save();
      return true;
    }
  }
  return false;
}
class Eqslot {
  constructor(visualslot, item) {
    this.hasitem = false;
    this.slot = visualslot;
    this.item = item;
    //To pod tym skraca ekwipowanie bo tam sie duzo kodu powtarza ale tutaj to bierze 2 parametry przec co kod jest suchy
    this.shortequip = function (wearslot) {
      this.hasitem = false;
      this.item.usunopis();
      wearslot.item = this.item;
      wearslot.item.opis(wearslot.slot);
      switch (wearslot.item.type) {
        case "chestplate":
          AddOrRemoveItemStats(this.item, "+");
          break;
        case "sword":
          AddOrRemoveItemStats(this.item, "+");
          break;
        case "ring":
          AddOrRemoveItemStats(this.item, "+");
          break;
        case "gauntlet":
          AddOrRemoveItemStats(this.item, "+");
          break;
        case "shield":
          AddOrRemoveItemStats(this.item, "+");
          break;
      }
      Spell.SpellsArray.forEach((item) => item.RecalculateDmg());
      updateWeaponCharge();
      updatefightstats(gracz, currentMonster);
      this.item = undefined;
      setURL(wearslot.slot, wearslot.item.icon);
      wearslot.hasitem = true;
      this.slot.style.backgroundImage = "none";
      updatenumbers();
      save();
    };
    this.swapitems = function (waeringslot) {
      let placeholder = waeringslot.item;
      switch (waeringslot.item.type) {
        case "sword":
          AddOrRemoveItemStats(waeringslot.item, "-");
          break;
        case "chestplate":
          AddOrRemoveItemStats(waeringslot.item, "-");
          break;
        case "ring":
          AddOrRemoveItemStats(waeringslot.item, "-");
          Spell.SpellsArray.forEach((item) => item.RecalculateDmg());
          break;
        case "gauntlet":
          AddOrRemoveItemStats(waeringslot.item, "-");
          break;
        case "shield":
          AddOrRemoveItemStats(waeringslot.item, "-");
          break;
      }
      this.item.usunopis();
      waeringslot.item.usunopis();
      waeringslot.item = this.item;
      switch (waeringslot.item.type) {
        case "sword":
          AddOrRemoveItemStats(waeringslot.item, "+");
          break;
        case "chestplate":
          AddOrRemoveItemStats(waeringslot.item, "+");
          break;
        case "ring":
          AddOrRemoveItemStats(waeringslot.item, "+");
          Spell.SpellsArray.forEach((item) => item.RecalculateDmg());
          break;
        case "gauntlet":
          AddOrRemoveItemStats(waeringslot.item, "+");
          break;
        case "shield":
          AddOrRemoveItemStats(waeringslot.item, "+");
          break;
      }
      waeringslot.item.opis(waeringslot.slot);
      setURL(waeringslot.slot, this.item.icon);
      this.item = placeholder;
      this.item.opis(this.slot);
      setURL(this.slot, placeholder.icon);
      updateWeaponCharge();
      save();
      updatenumbers();
      updatefightstats(gracz, currentMonster);
    };
    this.equip = function () {
      switch (this.item.type) {
        case "chestplate":
          this.shortequip(wearingarray[1]);
          break;
        case "sword":
          this.shortequip(wearingarray[0]);
          break;
        case "ring":
          this.shortequip(wearingarray[2]);
          break;
        case "gauntlet":
          this.shortequip(wearingarray[3]);
          break;
        case "shield":
          this.shortequip(wearingarray[4]);
          break;
      }
    };
    this.slot.addEventListener("click", () => {
      if (isDraggingItem) return;
      if (this.item != undefined) {
        switch (this.item.type) {
          case "chestplate":
            if (wearingarray[1].hasitem === true) {
              this.swapitems(wearingarray[1]);
            } else {
              this.equip();
            }
            break;
          case "sword":
            if (wearingarray[0].hasitem === true) {
              this.swapitems(wearingarray[0]);
            } else {
              this.equip();
            }
            break;
          case "ring":
            if (wearingarray[2].hasitem === true) {
              this.swapitems(wearingarray[2]);
            } else {
              this.equip();
            }
            break;
          case "gauntlet":
            if (wearingarray[3].hasitem === true) {
              this.swapitems(wearingarray[3]);
            } else {
              this.equip();
            }
            break;
          case "shield":
            if (wearingarray[4].hasitem === true) {
              this.swapitems(wearingarray[4]);
            } else {
              this.equip();
            }
            break;
          case "book":
            switch (this.item.whatgives) {
              case "Atak":
                gracz.atak += 2;
                break;
              case "Health":
                gracz.hp += 15;
                break;
              case "Magia":
                gracz.magia += 2;
                break;
              case "Astrology":
                gracz.astrologia += 2;
                break;
            }
            liczmaxhp();
            updatenumbers();
            updatefightstats(gracz, currentMonster);
            this.item.usunopis();
            this.slot.style.backgroundImage = "";
            delete this.item;
            this.hasitem = false;
            Spell.SpellsArray.forEach((item) => item.RecalculateDmg());
            save();
        }
      }
    });
  }
  SellItems() {
    if (this._saleBound) return;
    this._saleBound = true;
    this.slot.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (shop.isopen && this.hasitem) {
        this.item.usunopis?.();
        this.hasitem = false;
        this.slot.style.backgroundImage = "none";
        gold.amount += Math.max(0, Math.floor(Number(this.item.price) || 0));
        gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
        const shopGoldDisplay = document.querySelector("#shop-modal-gold");
        if (shopGoldDisplay) shopGoldDisplay.innerHTML = `<img src="img/coins.svg" alt="">${gold.amount} Yangów`;
        delete this.item;
        goldsound.play();
        updateDraggableAttributes();
        showCombatEffect("SPRZEDANO!", "enchant");
        save();
        updatenumbers();
      }
    });
  }
}
class Wearslot {
  constructor(visualslot, item) {
    this.hasitem = false;
    this.slot = visualslot;
    this.item = item;
    this.addlistenforunequip = function () {
      this.slot.addEventListener("click", () => {
        if (isDraggingItem) return;
        this.unequip();
      });
    };
    this.unequip = function () {
      if (this.hasitem === true) {
        for (const i of inventoryarray) {
          if (i.hasitem === false) {
            const unequippedItem = this.item;
            const itemType = unequippedItem.type;
            this.item.usunopis();
            this.hasitem = false;
            i.item = unequippedItem;
            i.hasitem = true;
            i.item.opis(i.slot);
            setURL(i.slot, i.item.icon);
            switch (itemType) {
              case "sword":
                this.slot.style.backgroundImage = 'url("img/protest.svg")';
                AddOrRemoveItemStats(unequippedItem, "-");
                break;
              case "chestplate":
                this.slot.style.backgroundImage =
                  'url("img/defaultchest.svg")';
                AddOrRemoveItemStats(unequippedItem, "-");
                break;
              case "ring":
                this.slot.style.backgroundImage =
                  'url("img/defaultring.svg")';
                AddOrRemoveItemStats(unequippedItem, "-");
                Spell.SpellsArray.forEach((item) => item.RecalculateDmg());
                break;
              case "gauntlet":
                this.slot.style.backgroundImage =
                  'url("img/defaultgauntlet.svg")';
                AddOrRemoveItemStats(unequippedItem, "-");
                break;
              case "shield":
                this.slot.style.backgroundImage =
                  'url("img/defaultshield.svg")';
                AddOrRemoveItemStats(unequippedItem, "-");
                break;
            }
            updateWeaponCharge();
            updatefightstats(gracz, currentMonster);
            this.item = undefined;
            break;
          }
        }
        save();
        updatenumbers();
      }
    };
    this.unequipToSlot = function (targetEqSlot) {
      if (!this.hasitem || !this.item) return;
      const unequippedItem = this.item;
      const itemType = unequippedItem.type;
      this.item.usunopis();
      this.hasitem = false;
      this.item = undefined;

      switch (itemType) {
        case "sword":
          this.slot.style.backgroundImage = 'url("img/protest.svg")';
          AddOrRemoveItemStats(unequippedItem, "-");
          break;
        case "chestplate":
          this.slot.style.backgroundImage = 'url("img/defaultchest.svg")';
          AddOrRemoveItemStats(unequippedItem, "-");
          break;
        case "ring":
          this.slot.style.backgroundImage = 'url("img/defaultring.svg")';
          AddOrRemoveItemStats(unequippedItem, "-");
          Spell.SpellsArray.forEach((item) => item.RecalculateDmg());
          break;
        case "gauntlet":
          this.slot.style.backgroundImage = 'url("img/defaultgauntlet.svg")';
          AddOrRemoveItemStats(unequippedItem, "-");
          break;
        case "shield":
          this.slot.style.backgroundImage = 'url("img/defaultshield.svg")';
          AddOrRemoveItemStats(unequippedItem, "-");
          break;
      }

      targetEqSlot.item = unequippedItem;
      targetEqSlot.hasitem = true;
      targetEqSlot.item.opis(targetEqSlot.slot);
      setURL(targetEqSlot.slot, unequippedItem.icon);

      updateWeaponCharge();
      updatefightstats(gracz, currentMonster);
      updatenumbers();
      save();
    };
  }
}
function AddOrRemoveItemStats(item, operation) {
  if (operation === "-") {
    gracz.atak = Math.max(0, gracz.atak - (item.atak ?? 0));
    gracz.hp = Math.max(0, gracz.hp - (item.hp ?? 0));
    gracz.astrologia = Math.max(0, gracz.astrologia - (item.astrologia ?? 0));
    gracz.magia = Math.max(0, gracz.magia - (item.magia ?? 0));
  } else if (operation === "+") {
    gracz.atak += item.atak ?? 0;
    gracz.hp += item.hp ?? 0;
    gracz.astrologia += item.astrologia ?? 0;
    gracz.magia += item.magia ?? 0;
  } else {
    throw Error(console.log("Blad"));
  }
}
class HealingPotion {
  constructor() {
    this.canheal = true;
    this.display = document.querySelector(".healthpotion");
    this.combatDisplay = document.querySelector("#AtakPotka");
    this.usageinfo = "Ready to use";
    this.tippyinstance = tippy(this.display, {
      theme: "informacjapotka",
      allowHTML: true,
      content: this.getTooltipContent(),
      onShow: (instance) => {
        instance.setContent(this.getTooltipContent());
      },
    });
    if (this.combatDisplay) {
      this.combattippyinstance = tippy(this.combatDisplay, {
        theme: "informacjapotka",
        allowHTML: true,
        content: this.getTooltipContent(),
        onShow: (instance) => {
          instance.setContent(this.getTooltipContent());
        },
      });
    }
    this.display.addEventListener("click", this.Heal.bind(this), false);
    this.updateCombatActionIcon();
  }
  getTooltipContent() {
    const maxHp = typeof liczmaxhp === "function" ? liczmaxhp() : 100;
    const coreBarrier = astrologyTree?.modifiers.potionBarrierPercent || 0;
    const gearBarrier = equipmentAffixes().potionBarrierBonus || 0;
    const masteryBarrier = astrologyTree?.masteryActive?.("alchemyMastery") ? .15 : 0;
    const barrierPercent = Math.round((coreBarrier + gearBarrier + masteryBarrier) * 100);
    const statusHtml = this.canheal
      ? `<span style="color:#2ecc71; font-weight:bold;">✅ Gotowa do użycia!</span>`
      : `<span style="color:#e74c3c; font-weight:bold;">⛔ Wykorzystana w tej walce</span>`;

    return `
      <div style="text-align:left; min-width:180px;">
        <b style="color:#e74c3c;">🧪 Mikstura Zdrowia</b><br>
        <span style="color:#a8c7fa;">Przywraca <b style="color:#2ecc71;">pełne HP</b>.</span><br>
        ${barrierPercent ? `<span style="color:#93c5fd;">Po użyciu: <b>+${barrierPercent}% Max HP bariery</b>${masteryBarrier ? " i oczyszczenie statusów" : ""}.</span><br>` : ""}
        <span style="color:#94a3b8; font-size:11px;">Limit: 1 użycie na całe starcie.</span><br>
        ${statusHtml}
      </div>
    `;
  }
  updateCombatActionIcon() {
    const potkaImg = document.querySelector("#AtakPotka");
    const potkaParent = potkaImg?.closest(".akcjawalka");
    if (potkaParent) {
      if (!this.canheal) {
        potkaParent.classList.add("notready");
      } else {
        potkaParent.classList.remove("notready");
      }
    }
  }
  Odswiezinstancje() {
    const content = this.getTooltipContent();
    this.tippyinstance?.setContent(content);
    this.combattippyinstance?.setContent(content);
    this.updateCombatActionIcon();
  }
  Heal() {
    if (this.canheal) {
      const maxHp = liczmaxhp();
      if (gracz.hp >= maxHp) {
        showCombatEffect("PEŁNE HP!", "status");
        return;
      }
      const oldHp = gracz.hp;
      gracz.hp = maxHp;
      const actualHealed = Math.round(gracz.hp - oldHp);
      const barrierPercent = (astrologyTree?.modifiers.potionBarrierPercent || 0) + (equipmentAffixes().potionBarrierBonus || 0) + (astrologyTree?.masteryActive?.("alchemyMastery") ? .15 : 0);
      const barrier = Math.round(maxHp * barrierPercent);
      if (barrier > 0) {
        tacticalCombatState().shield += barrier;
        showCombatEffect(`ALCHEMIA: +${barrier} BARIERY 🧪🛡️`, "enchant");
      }
      if (astrologyTree?.masteryActive?.("alchemyMastery")) {
        combatStatus.playerBurn = null;
        gracz.playerPoison = null;
        gracz.playerCurse = null;
        combatStatus.renderPlayer();
        showCombatEffect("DRUGA SKÓRA: OCZYSZCZENIE ✨", "status");
      }
      this.canheal = false;
      turnsbeforepotion = 0;
      this.usageinfo = `Turn count: ${turnsbeforepotion}`;
      this.Odswiezinstancje();
      document.querySelector("#potionaudio")?.play();
      if (actualHealed > 0) {
        showCombatEffect(`+${actualHealed} HP 🧪`, "enchant");
      }
      if (FirstHP._animTimer) {
        clearInterval(FirstHP._animTimer);
        FirstHP._animTimer = null;
      }
      animateValue(FirstHP, oldHp, gracz.hp, 200);
      save();
      updatefightstats(gracz, (typeof encounterManager !== "undefined" && encounterManager.currentTarget) || currentMonster);
      updatenumbers();
    } else {
      showCombatEffect("MIKSTURA WYKORZYSTANA W TEJ WALCE ⛔", "status");
    }
  }
  CheckforHeal() {
    this.usageinfo = this.canheal ? "Gotowa" : "Wykorzystana w tej walce";
    this.Odswiezinstancje();
  }
}

const TACTICAL_POTIONS = {
  berserker: { name: "Eliksir Berserka", icon: "💢", price: 75, rarity: "Rare", description: "+30% Ataku i +15% Krytyka w tej walce, ale +10% otrzymywanego DMG." },
  aether: { name: "Mikstura Czystego Eteru", icon: "🔷", price: 85, rarity: "Rare", description: "Odnawia 100% Many i zmniejsza koszt czarów o 50% przez 3 tury." },
  panacea: { name: "Oczyszczające Panaceum", icon: "✨", price: 70, rarity: "Rare", description: "Usuwa podpalenie, truciznę i klątwy oraz daje 2 tury odporności na nie." },
  stone_skin: { name: "Wyciąg z Kamiennej Skóry", icon: "🪨", price: 95, rarity: "Epic", description: "Daje tarczę 45–90 DMG i Perfekcyjny Blok na najbliższy cios." },
  liquid_fire: { name: "Płynny Ogień Alchemika", icon: "🔥", price: 105, rarity: "Epic", description: "Zadaje 40 DMG wszystkim wrogom i podpala ich na 3 tury (18 DMG/turę)." },
  wolf_venom: { name: "Ekstrakt z Wilczego Jadu", icon: "☠️", price: 90, rarity: "Rare", description: "3 kolejne ciosy nakładają truciznę (maks. 5) i osłabiają atak wroga o 15%." },
  void_hourglass: { name: "Klepsydra Pustki", icon: "⌛", price: 120, rarity: "Epic", description: "Następna akcja gracza nie wywołuje kontry przeciwników." },
  golden_fortune: { name: "Fiolka Złotej Fortuny", icon: "🪙", price: 100, rarity: "Epic", description: "+75% Yangów z tej walki i dwa rzuty na lepszą rzadkość dropu." },
  mirror: { name: "Eliksir Lustrzanego Odbicia", icon: "🪞", price: 110, rarity: "Epic", description: "Odbija 50% faktycznie otrzymanych obrażeń przez 2 tury." },
  phoenix: { name: "Krople Życia Feniksa", icon: "🪶", price: 140, rarity: "Legendary", description: "Jednorazowo ratuje przed śmiercią i przywraca 45% Max HP." },
};

function getCombatEnemies() {
  if (typeof encounterManager !== "undefined" && encounterManager?.enemies?.length) {
    return encounterManager.enemies.filter(entry => !entry.isDead && entry.monster?.hp > 0).map(entry => entry.monster);
  }
  return (typeof currentMonster !== "undefined" && currentMonster?.hp > 0) ? [currentMonster] : [];
}

class ConsumablePotion {
  constructor(id) {
    const definition = TACTICAL_POTIONS[id] || TACTICAL_POTIONS.berserker;
    this.id = TACTICAL_POTIONS[id] ? id : "berserker";
    Object.assign(this, definition);
    this.type = "consumable";
  }

  use() {
    const tactical = tacticalCombatState();
    const enemies = getCombatEnemies();
    const potency = typeof astrologyTree !== "undefined" ? (astrologyTree?.modifiers.tacticalPotionMultiplier || 1) : 1;
    if (!enemies.length || (typeof dungeonPathManager !== "undefined" && dungeonPathManager?.isChoosing)) {
      showCombatEffect("MIKSTURY TAKTYCZNE TYLKO W WALCE!", "status");
      return { used: false, usesTurn: false };
    }
    switch (this.id) {
      case "berserker":
        tactical.attackMultiplier = Math.max(tactical.attackMultiplier, 1 + .30 * potency);
        tactical.critChance = Math.max(tactical.critChance, 15 * potency);
        tactical.damageTakenMultiplier = Math.max(tactical.damageTakenMultiplier, 1.10);
        break;
      case "aether":
        gracz.mana = getPlayerMaxMana();
        tactical.manaDiscountTurns = 3;
        updateManaDisplay();
        break;
      case "panacea":
        combatStatus.playerBurn = null;
        gracz.playerPoison = null;
        gracz.playerCurse = null;
        tactical.cleanseImmunityTurns = 2;
        combatStatus.renderPlayer();
        break;
      case "stone_skin": {
        const shield = Math.round(generateRandomNumber(45, 90) * potency);
        tactical.shield += shield;
        tactical.perfectBlockHits = Math.max(1, tactical.perfectBlockHits);
        showCombatEffect(`KAMIENNA TARCZA: ${tactical.shield} DMG! 🪨🛡️`, "critical");
        break;
      }
      case "liquid_fire":
        enemies.forEach(enemy => {
          const hit = Math.round(40 * potency), burn = Math.round(18 * potency);
          enemy.hp = Math.max(0, enemy.hp - hit);
          combatStatus.applyBurn(burn, 0, enemy, "Płynny Ogień");
          spawnDamageNumber("enemy", `🔥 -${hit}`, "burn");
        });
        if (typeof encounterManager !== "undefined") encounterManager.render();
        break;
      case "wolf_venom":
        tactical.venomHits = 3;
        tactical.venomWeaken = .15 * potency;
        break;
      case "void_hourglass":
        tactical.extraTurnCharges = Math.max(1, tactical.extraTurnCharges);
        break;
      case "golden_fortune":
        tactical.fortuneGoldMultiplier = Math.max(tactical.fortuneGoldMultiplier, 1 + .75 * potency);
        tactical.fortuneRareRolls = Math.max(tactical.fortuneRareRolls, 2);
        break;
      case "mirror":
        tactical.reflectTurns = 2;
        tactical.reflectMultiplier = Math.min(.8, .5 * potency);
        break;
      case "phoenix":
        tactical.phoenixReady = true;
        tactical.phoenixUsed = false;
        tactical.phoenixRestore = Math.min(.75, .45 * potency);
        break;
    }
    document.querySelector("#potionaudio")?.play();
    showCombatEffect(`${this.name.toUpperCase()}! ${this.icon}`, "enchant");
    Dialog.PokazNapisMain(`Użyto: ${this.name}`);
    if (typeof updateBuffsUI === "function") updateBuffsUI();
    updatefightstats(gracz, (typeof encounterManager !== "undefined" && encounterManager.currentTarget) || currentMonster);
    // Tactical potions are a free combat action, matching the healing potion.
    // Their duration counters begin on the player's next real action.
    return { used: true, usesTurn: false };
  }
}

function addPotionToBelt(potionOrId) {
  const potion = potionOrId instanceof ConsumablePotion ? potionOrId : new ConsumablePotion(potionOrId);
  const emptyIndex = playerPotionBelt.findIndex(slot => !slot);
  if (emptyIndex < 0) return false;
  playerPotionBelt[emptyIndex] = potion;
  renderPotionBelt();
  return true;
}

function usePotionBeltSlot(index) {
  if (isDraggingItem || isAttacking || isCombatResolving) return false;
  const potion = playerPotionBelt[index];
  if (!potion) {
    showCombatEffect(`PUSTY SLOT PASA ${index + 1}!`, "status");
    return false;
  }
  const result = potion.use();
  if (!result.used) return false;
  playerPotionBelt[index] = null;
  renderPotionBelt();
  save();
  return true;
}

function renderPotionBelt() {
  playerPotionBelt.forEach((potion, index) => {
    const slotNumber = index + 1;
    const inventorySlot = document.querySelector(`#PotionBeltSlot${slotNumber}`);
    const combatIcon = document.querySelector(`#CombatPotionSlot${slotNumber}`);
    const combatSlot = document.querySelector(`#AkcjaPotkaTaktyczna${slotNumber}`);
    const elements = [inventorySlot, combatSlot].filter(Boolean);
    elements.forEach(el => el._tippy?.destroy());
    if (potion) {
      if (inventorySlot) {
        inventorySlot.textContent = potion.icon;
        inventorySlot.classList.remove("empty");
        inventorySlot.setAttribute("aria-label", `${potion.name}, slot ${slotNumber}`);
      }
      if (combatIcon) combatIcon.textContent = potion.icon;
      if (combatSlot) combatSlot.classList.remove("empty");
      elements.forEach(el => {
        el.title = `${potion.name}: ${potion.description}`;
        if (typeof tippy === "function") tippy(el, { content: `${potion.name}: ${potion.description}`, allowHTML: false, theme: "informacja", placement: "top" });
      });
    } else {
      if (inventorySlot) {
        inventorySlot.textContent = "＋";
        inventorySlot.classList.add("empty");
        inventorySlot.setAttribute("aria-label", `Pusty slot pasa ${slotNumber}`);
      }
      if (combatIcon) combatIcon.textContent = "＋";
      if (combatSlot) combatSlot.classList.add("empty");
      elements.forEach(el => { el.title = `Pusty slot Pasa Alchemicznego ${slotNumber}`; });
    }
  });
}

function restorePotionBelt(savedBelt) {
  playerPotionBelt = [null, null];
  if (Array.isArray(savedBelt)) {
    savedBelt.slice(0, 2).forEach((entry, index) => {
      const id = typeof entry === "string" ? entry : entry?.id;
      if (id && TACTICAL_POTIONS[id]) playerPotionBelt[index] = new ConsumablePotion(id);
    });
  }
  renderPotionBelt();
}

class Shopslot {
  constructor(visualslot, item) {
    this.hasitem = false;
    this.icon = visualslot;
    this.slot = visualslot;
    this.item = item;
    // One handler per visual slot, replaced on stock refresh.
    this.icon.onclick = () => {
      if (isDraggingItem || !this.hasitem || !this.item) return;
      const target = inventoryarray.findIndex(slot => !slot.hasitem);
      if (target < 0) { showCombatEffect("EKWIPUNEK PEŁNY!", "status"); return; }
      handleDropAction({ type: "shop", slotObj: this },
        { type: "inventory", index: target, slotObj: inventoryarray[target] });
    };
  }
}
class Shop {
  static enemyimg = obrazki.src;
  constructor() {
    this.icon = document.querySelector(".sklepicon");
    this.grid = document.querySelector(".sklep");
    this.potionShelf = document.querySelector("#shop-potion-shelf");
    this.items = new Array();
    this.shopslotarray = new Array();
    this.potionStock = [];
    this.isopen = false;
    this.firstGenerate = localStorage.getItem("firstGenerateItems") ?? false;
    if (this.firstGenerate === false) {
      this.additems();
      this.Saveshop();
      this.firstGenerate = true;
      localStorage.setItem("firstGenerateItems", this.firstGenerate);
    }
    this.generatePotionStock();
    this.grid.style.display = "none";
    this.icon.addEventListener("click", this.openshop.bind(this));
  }
  additems() {
    for (const i of itemicons) {
      const cointoss = generateRandomNumber(1, 5);
      switch (cointoss) {
        case 1:
          const rand = generateRandomNumber(1, 2);
          if (rand === 1) {
            this.items.push(new Staff());
          } else {
            this.items.push(new Miecz());
          }
          this.shopslotarray.push(
            new Shopslot(i, this.items[this.items.length - 1])
          );
          break;
        case 2:
          this.items.push(new Chestplate());
          this.shopslotarray.push(
            new Shopslot(i, this.items[this.items.length - 1])
          );
          break;
        case 3:
          this.items.push(new Ring());
          this.shopslotarray.push(
            new Shopslot(i, this.items[this.items.length - 1])
          );
          break;
        case 4:
          this.items.push(new Gauntlet());
          this.shopslotarray.push(
            new Shopslot(i, this.items[this.items.length - 1])
          );
          break;
        case 5:
          this.items.push(new Shield());
          this.shopslotarray.push(
            new Shopslot(i, this.items[this.items.length - 1])
          );
          break;
      }
      let inx = this.items.length - 1;
      const floor = (typeof stage !== "undefined" && stage) ? stage[1] : 1;
      let shopMin;
      let shopMax;
      let upgradeMin;
      let upgradeMax;
      if (floor <= 2) {
        shopMin = 1; shopMax = 95; upgradeMin = 1; upgradeMax = 2;
      } else if (floor <= 5) {
        shopMin = 65; shopMax = 99; upgradeMin = 2; upgradeMax = 3;
      } else {
        shopMin = 65; shopMax = 100; upgradeMin = 3; upgradeMax = 5;
      }
      this.shopslotarray[inx].item.wylosujstatystyki(shopMin, shopMax);
      applyItemPreUpgrade(this.shopslotarray[inx].item, upgradeMin, upgradeMax);
      this.shopslotarray[inx].item.price *= 2;
      this.shopslotarray[inx].item.priceBeforeAstrologyDiscount = this.shopslotarray[inx].item.price;
      this.shopslotarray[inx].item.price = phase3ShopPrice(this.shopslotarray[inx].item.price);
      this.shopslotarray[inx].hasitem = true;
      setURL(this.shopslotarray[inx].icon, this.shopslotarray[inx].item.icon);
      this.shopslotarray[inx].item.opis(this.shopslotarray[inx].icon);
    }
  }
  generatePotionStock() {
    const ids = Object.keys(TACTICAL_POTIONS);
    this.potionStock = [];
    while (this.potionStock.length < 3 && this.potionStock.length < ids.length) {
      const id = ids[generateRandomNumber(0, ids.length - 1)];
      if (!this.potionStock.some(potion => potion.id === id)) this.potionStock.push(new ConsumablePotion(id));
    }
    this.renderPotionStock();
  }
  renderPotionStock() {
    if (!this.potionShelf) return;
    this.potionShelf.innerHTML = "";
    this.potionStock.forEach((potion, index) => {
      const effectivePrice = phase3ShopPrice(potion.price);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "shop-potion-offer";
      button.innerHTML = `<span class="shop-potion-offer-icon">${potion.icon}</span><span class="shop-potion-offer-name">${potion.name}</span><span class="shop-potion-offer-price">${effectivePrice} Yangów${effectivePrice < potion.price ? ` <s>${potion.price}</s>` : ""}</span>`;
      button.title = potion.description;
      button.addEventListener("click", () => this.buyPotion(index));
      this.potionShelf.appendChild(button);
      if (typeof tippy === "function") tippy(button, { content: potion.description, allowHTML: false, theme: "informacja", placement: "top" });
    });
  }
  buyPotion(index) {
    const potion = this.potionStock[index];
    if (!potion) return false;
    const effectivePrice = phase3ShopPrice(potion.price);
    if (gold.amount < effectivePrice) {
      showCombatEffect("ZA MAŁO YANGÓW! 🪙", "status");
      return false;
    }
    if (!addPotionToBelt(potion)) {
      showCombatEffect("PAS ALCHEMICZNY PEŁNY! ⚗️", "status");
      return false;
    }
    gold.amount -= effectivePrice;
    phase3OnPurchase();
    gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
    const shopGoldDisplay = document.querySelector("#shop-modal-gold");
    if (shopGoldDisplay) shopGoldDisplay.innerHTML = `<img src="img/coins.svg" alt="">${gold.amount} Yangów`;
    this.potionStock.splice(index, 1);
    this.renderPotionStock();
    document.querySelector("#coinsaudio")?.play();
    showCombatEffect(`KUPIONO: ${potion.name}!`, "enchant");
    save();
    return true;
  }
  openshop() {
    if (this.isopen === false) {
      this.isopen = true;
      gracz.AtakiDisplay.style.display = "none";
      gracz.AtakiImg.forEach((item) => (item.onclick = ""));
      
      // Ukryj pole walki i intencje wrogów, aby nie nachodziły na sklep
      const bf = document.querySelector("#battlefield-enemies");
      if (bf) {
        bf.style.display = "none";
      }
      const soloIntent = document.querySelector("#solo-enemy-intent");
      if (soloIntent) {
        soloIntent.classList.add("hidden");
      }
      obrazki.style.display = "none";
      
      const shopModal = document.querySelector("#shop-modal");
      if (shopModal) {
        shopModal.classList.remove("hidden");
      }
      const shopGoldDisplay = document.querySelector("#shop-modal-gold");
      if (shopGoldDisplay) shopGoldDisplay.innerHTML = `<img src="img/coins.svg" alt="">${gold.amount} Yangów`;

      this.grid.style.display = "flex";
      this.renderPotionStock();
      RefreshShop.style.display = "flex";
      RefreshShopButton.onclick = this.RefreshShopForGold.bind(this);
      
      const closeBtn = document.querySelector("#shop-close-btn");
      if (closeBtn) {
        closeBtn.onclick = () => this.closeshop();
      }
      const overlay = document.querySelector("#shop-modal-overlay");
      if (overlay) {
        overlay.onclick = () => this.closeshop();
      }

      this._escHandler = (e) => {
        if (e.key === "Escape" && this.isopen) {
          this.closeshop();
        }
      };
      window.addEventListener("keydown", this._escHandler);

      if (this.shopslotarray) {
        this.shopslotarray.forEach((slotObj) => {
          if (slotObj.hasitem && slotObj.item) {
            normalizeLegacyItemIcon(slotObj.item);
            if (slotObj.icon && slotObj.item.icon) {
              setURL(slotObj.icon, slotObj.item.icon);
            }
          }
        });
      }
      this.mountTradeInventory();
      inventoryarray.forEach((item) => item.SellItems());
      initDragAndDrop();
      this.shopslotarray.forEach(slot => {
        if (!slot.hasitem || !slot.item) return;
        slot.icon._tippy?.destroy();
        slot.item.opis(slot.icon);
        slot.icon._tippy?.setProps({ zIndex: 20050, appendTo: () => document.body });
      });
      updateSlotRarityBorders();
    }
  }

  mountTradeInventory() {
    if (this._tradeNodes) return;
    this._tradeNodes = [];
    for (const [selector, hostId] of [[".inventory", "shop-inventory-host"], [".Ubrane", "shop-equipment-host"]]) {
      const node = document.querySelector(selector), host = document.getElementById(hostId);
      if (!node || !host) continue;
      const placeholder = document.createComment("shop-return");
      node.parentNode.insertBefore(placeholder, node);
      host.appendChild(node);
      this._tradeNodes.push({ node, placeholder });
    }
  }
  restoreTradeInventory() {
    for (const { node, placeholder } of this._tradeNodes || []) {
      placeholder.parentNode?.insertBefore(node, placeholder);
      placeholder.remove();
    }
    this._tradeNodes = null;
  }
  closeshop() {
    if (!this.isopen) return;
    this.restoreTradeInventory();
    if (typeof tippy === "function" && typeof tippy.hideAll === "function") tippy.hideAll();
    this.isopen = false;

    const shopModal = document.querySelector("#shop-modal");
    if (shopModal) {
      shopModal.classList.add("hidden");
    }

    if (this._escHandler) {
      window.removeEventListener("keydown", this._escHandler);
      this._escHandler = null;
    }

    // Przywróć pole walki i wrogów w zależności od trybu
    if (typeof encounterManager !== "undefined" && encounterManager.enemies && encounterManager.enemies.length > 1) {
      encounterManager.render();
    } else {
      obrazki.style.display = "block";
      updateSoloIntentUI(currentMonster);
    }

    gracz.AtakiDisplay.style.display = "flex";
    refreshCombatSpellSlots();
    if (typeof Healpot !== "undefined" && Healpot) Healpot.updateCombatActionIcon();
    fightgrid.forEach((item) => (item.style.opacity = "1"));
    if (typeof updateBuffsUI === "function") updateBuffsUI();
  }

  CloseShop() {
    this.closeshop();
  }
  RefreshShopForGold() {
    const refreshCost = astrologyTree?.modifiers.shopRefreshCost ?? 50;
    if (gold.amount >= refreshCost) {
      gold.amount -= refreshCost;
      gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
      const shopGoldDisplay = document.querySelector("#shop-modal-gold");
      if (shopGoldDisplay) shopGoldDisplay.innerHTML = `<img src="img/coins.svg" alt="">${gold.amount} Yangów`;
      shop.SwapOutItems();
    }
  }
  SwapOutItems() {
    this.shopslotarray.forEach((iteminarray) => {
      if (iteminarray.hasitem) {
        iteminarray.hasitem = false;
        iteminarray.item.usunopis();
        iteminarray.icon.style.backgroundImage = "none";
        delete iteminarray.item;
      }
    });
    this.shopslotarray.length = 0;
    this.items.length = 0;
    this.additems();
    this.generatePotionStock();
    initDragAndDrop();
    this.Saveshop();
  }
  Saveshop() {
    let shoparrayforsave = this.shopslotarray.filter((item) => {
      return item.hasitem === true;
    });
    localStorage.setItem("shopsave", Flatted.stringify(shoparrayforsave));
  }
}
let shop = new Shop();
const Healpot = new HealingPotion();
inventoryslots = document.querySelectorAll(".inventory-slots");
inventoryarray = [];
inventoryslots.forEach((slotEl) => {
  inventoryarray.push(new Eqslot(slotEl));
});
let weaponslot = new Wearslot(wearing[0]);
let chestslot = new Wearslot(wearing[1]);
let ringslot = new Wearslot(wearing[2]);
let gauntletslot = new Wearslot(wearing[3]);
let shieldslot = new Wearslot(wearing[4]);
wearingarray.push(weaponslot, chestslot, ringslot, gauntletslot, shieldslot);
[1, 2].forEach((slotNumber, index) => {
  document.querySelector(`#PotionBeltSlot${slotNumber}`)?.addEventListener("click", () => usePotionBeltSlot(index));
  document.querySelector(`#AkcjaPotkaTaktyczna${slotNumber}`)?.addEventListener("click", () => usePotionBeltSlot(index));
});
renderPotionBelt();

let draggedSlotInfo = null;

function updateDraggableAttributes() {
  if (typeof inventoryarray === "undefined" || typeof wearingarray === "undefined") return;
  inventoryarray.forEach((slotObj) => {
    if (slotObj.hasitem && slotObj.item) {
      slotObj.slot.setAttribute("draggable", "true");
      slotObj.slot.classList.add("has-draggable-item");
    } else {
      slotObj.slot.removeAttribute("draggable");
      slotObj.slot.classList.remove("has-draggable-item");
    }
  });
  wearingarray.forEach((slotObj) => {
    if (slotObj.hasitem && slotObj.item) {
      slotObj.slot.setAttribute("draggable", "true");
      slotObj.slot.classList.add("has-draggable-item");
    } else {
      slotObj.slot.removeAttribute("draggable");
      slotObj.slot.classList.remove("has-draggable-item");
    }
  });
  let activeShop = null;
  try {
    if (typeof shop !== "undefined") activeShop = shop;
    else if (typeof window !== "undefined" && window.shop) activeShop = window.shop;
  } catch (e) {}
  if (activeShop?.shopslotarray) {
    activeShop.shopslotarray.forEach((shopSlot) => {
      const el = shopSlot.slot || shopSlot.icon;
      if (shopSlot.hasitem && shopSlot.item && el) {
        el.setAttribute("draggable", "true");
        el.classList.add("has-draggable-item");
      } else if (el) {
        el.removeAttribute("draggable");
        el.classList.remove("has-draggable-item");
      }
    });
  }
  updateSlotRarityBorders();
}

function updateSlotRarityBorders() {
  if (typeof inventoryarray !== "undefined") {
    inventoryarray.forEach((slotObj) => {
      if (slotObj.hasitem && slotObj.item && slotObj.slot) {
        const col = slotObj.item.kolor || "#9ca3af";
        slotObj.slot.style.borderColor = col;
        slotObj.slot.style.boxShadow = `inset 0 0 6px ${col}44, 0 0 5px ${col}66`;
      } else if (slotObj.slot) {
        slotObj.slot.style.borderColor = "";
        slotObj.slot.style.boxShadow = "";
      }
    });
  }
  if (typeof wearingarray !== "undefined") {
    wearingarray.forEach((slotObj) => {
      if (slotObj.hasitem && slotObj.item && slotObj.slot) {
        const col = slotObj.item.kolor || "#9ca3af";
        slotObj.slot.style.borderColor = col;
        slotObj.slot.style.boxShadow = `inset 0 0 6px ${col}44, 0 0 5px ${col}66`;
      } else if (slotObj.slot) {
        slotObj.slot.style.borderColor = "";
        slotObj.slot.style.boxShadow = "";
      }
    });
  }
  let activeShopRarity = null;
  try {
    if (typeof shop !== "undefined") activeShopRarity = shop;
    else if (typeof window !== "undefined" && window.shop) activeShopRarity = window.shop;
  } catch (e) {}
  if (activeShopRarity?.shopslotarray) {
    activeShopRarity.shopslotarray.forEach((shopSlot) => {
      const el = shopSlot.slot || shopSlot.icon;
      if (shopSlot.hasitem && shopSlot.item && el) {
        const col = shopSlot.item.kolor || "#9ca3af";
        el.style.borderColor = col;
        el.style.boxShadow = `inset 0 0 8px ${col}44, 0 0 6px ${col}66`;
      } else if (el) {
        el.style.borderColor = "";
        el.style.boxShadow = "";
      }
    });
  }
}

function isValidDropTarget(targetSlotObj, targetType, targetIndex, sourceInfo) {
  if (!sourceInfo || !sourceInfo.slotObj || !sourceInfo.slotObj.item) return false;
  const sourceItem = sourceInfo.slotObj.item;

  if (sourceInfo.type === "shop") {
    if (targetType === "inventory") return true;
    if (targetType === "wearing") {
      if (targetIndex === 0) return sourceItem.type === "sword";
      if (targetIndex === 1) return sourceItem.type === "chestplate";
      if (targetIndex === 2) return sourceItem.type === "ring";
      if (targetIndex === 3) return sourceItem.type === "gauntlet";
      if (targetIndex === 4) return sourceItem.type === "shield";
    }
    return false;
  }

  if (targetType === "wearing") {
    if (sourceInfo.type === "wearing") return false;
    // targetIndex 0 = weapon (sword/staff), 1 = chest, 2 = ring, 3 = gauntlet, 4 = shield
    if (targetIndex === 0) return sourceItem.type === "sword";
    if (targetIndex === 1) return sourceItem.type === "chestplate";
    if (targetIndex === 2) return sourceItem.type === "ring";
    if (targetIndex === 3) return sourceItem.type === "gauntlet";
    if (targetIndex === 4) return sourceItem.type === "shield";
    return false;
  }

  if (targetType === "inventory") {
    if (sourceInfo.type === "wearing") return true;
    if (sourceInfo.type === "inventory") return sourceInfo.index !== targetIndex;
  }

  return false;
}

function highlightDropTargets(item, sourceType, sourceIndex) {
  if (!item) return;
  if (sourceType === "inventory") {
    inventoryarray.forEach((eqSlot, idx) => {
      if (idx !== sourceIndex) {
        eqSlot.slot.classList.add("valid-drop-target");
      }
    });
    if (item.type === "sword") {
      wearingarray[0]?.slot.classList.add("valid-drop-target");
    } else if (item.type === "chestplate") {
      wearingarray[1]?.slot.classList.add("valid-drop-target");
    } else if (item.type === "ring") {
      wearingarray[2]?.slot.classList.add("valid-drop-target");
    } else if (item.type === "gauntlet") {
      wearingarray[3]?.slot.classList.add("valid-drop-target");
    } else if (item.type === "shield") {
      wearingarray[4]?.slot.classList.add("valid-drop-target");
    }
  } else if (sourceType === "wearing") {
    inventoryarray.forEach((eqSlot) => {
      eqSlot.slot.classList.add("valid-drop-target");
    });
  } else if (sourceType === "shop") {
    inventoryarray.forEach((eqSlot) => {
      eqSlot.slot.classList.add("valid-drop-target");
    });
    if (item.type === "sword") wearingarray[0]?.slot.classList.add("valid-drop-target");
    else if (item.type === "chestplate") wearingarray[1]?.slot.classList.add("valid-drop-target");
    else if (item.type === "ring") wearingarray[2]?.slot.classList.add("valid-drop-target");
    else if (item.type === "gauntlet") wearingarray[3]?.slot.classList.add("valid-drop-target");
    else if (item.type === "shield") wearingarray[4]?.slot.classList.add("valid-drop-target");
  }
}

function clearDropTargetHighlights() {
  inventoryarray.forEach((s) => {
    s.slot.classList.remove("valid-drop-target", "drag-over", "is-dragging");
  });
  wearingarray.forEach((s) => {
    s.slot.classList.remove("valid-drop-target", "drag-over", "is-dragging");
  });
  if (typeof shop !== "undefined" && shop?.shopslotarray) {
    shop.shopslotarray.forEach((s) => {
      const el = s.slot || s.icon;
      if (el) el.classList.remove("valid-drop-target", "drag-over", "is-dragging");
    });
  }
}

function setupSlotDragAndDrop(slotObj, type, index) {
  const el = slotObj.slot || slotObj.icon;
  if (!el || el._hasDragDropListeners) return;
  el._hasDragDropListeners = true;

  el.addEventListener("dragstart", (e) => {
    const currentObj = type === "shop" ? (shop?.shopslotarray?.[index] ?? slotObj) : slotObj;
    if (!currentObj?.hasitem || !currentObj?.item) {
      e.preventDefault();
      return;
    }
    isDraggingItem = true;
    draggedSlotInfo = { type, index, slotObj: currentObj };

    if (window.tippy && typeof window.tippy.hideAll === "function") {
      window.tippy.hideAll();
    }

    try {
      e.dataTransfer.setData("text/plain", JSON.stringify({ type, index }));
      e.dataTransfer.effectAllowed = "move";
    } catch (err) {
      // ignore
    }

    el.classList.add("is-dragging");
    highlightDropTargets(currentObj.item, type, index);
  });

  el.addEventListener("dragend", () => {
    clearDropTargetHighlights();
    setTimeout(() => {
      isDraggingItem = false;
      draggedSlotInfo = null;
    }, 120);
  });

  el.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (!draggedSlotInfo) return;
    const currentObj = type === "shop" ? (shop?.shopslotarray?.[index] ?? slotObj) : slotObj;
    if (isValidDropTarget(currentObj, type, index, draggedSlotInfo)) {
      e.dataTransfer.dropEffect = "move";
      el.classList.add("drag-over");
    }
  });

  el.addEventListener("dragleave", () => {
    el.classList.remove("drag-over");
  });

  el.addEventListener("drop", (e) => {
    e.preventDefault();
    el.classList.remove("drag-over");
    if (!draggedSlotInfo) return;
    const currentObj = type === "shop" ? (shop?.shopslotarray?.[index] ?? slotObj) : slotObj;
    if (!isValidDropTarget(currentObj, type, index, draggedSlotInfo)) return;

    handleDropAction(draggedSlotInfo, { type, index, slotObj: currentObj });
  });
}

function handleDropAction(source, target) {
  const sourceSlot = source.slotObj;
  const targetSlot = target.slotObj;

  // Case 0: Shop -> Inventory or Equipment
  if (source.type === "shop") {
    const shopSlot = sourceSlot;
    const itemToBuy = shopSlot.item;
    if (!itemToBuy || !shopSlot.hasitem) return;

    if (gold.amount < itemToBuy.price) {
      showCombatEffect("ZA MAŁO YANGÓW! 🪙", "status");
      document.querySelector(".gameoversound")?.play();
      return;
    }

    if (target.type === "inventory") {
      let destSlot = targetSlot;
      if (destSlot.hasitem) {
        destSlot = inventoryarray.find((s) => !s.hasitem);
        if (!destSlot) {
          showCombatEffect("EKWIPUNEK PEŁNY! 🎒", "status");
          return;
        }
      }
      gold.amount -= itemToBuy.price;
      if (typeof phase3OnPurchase === "function") phase3OnPurchase();
      gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
      const shopGoldDisplay = document.querySelector("#shop-modal-gold");
      if (shopGoldDisplay) shopGoldDisplay.innerHTML = `<img src="img/coins.svg" alt="">${gold.amount} Yangów`;
      shopSlot.hasitem = false;
      itemToBuy.usunopis();
      destSlot.hasitem = true;
      destSlot.item = itemToBuy;
      destSlot.item.price = Math.floor(destSlot.item.price / 3);
      setURL(destSlot.slot, destSlot.item.icon);
      shopSlot.icon.style.backgroundImage = "none";
      destSlot.item.opis(destSlot.slot);
      shopSlot.item = undefined;
      document.querySelector(".goldsound")?.play();
      showCombatEffect("KUPIONO! 💰", "enchant");
      updateDraggableAttributes();
      zapiszeq();
      shop.Saveshop();
      save();
      return;
    }

    if (target.type === "wearing") {
      if (targetSlot.hasitem) {
        const emptyInv = inventoryarray.find((s) => !s.hasitem);
        if (!emptyInv) {
          showCombatEffect("BRAK MIEJSCA NA STARY ITEM! 🎒", "status");
          return;
        }
      }
      gold.amount -= itemToBuy.price;
      if (typeof phase3OnPurchase === "function") phase3OnPurchase();
      gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
      const shopGoldDisplay = document.querySelector("#shop-modal-gold");
      if (shopGoldDisplay) shopGoldDisplay.innerHTML = `<img src="img/coins.svg" alt="">${gold.amount} Yangów`;
      shopSlot.hasitem = false;
      itemToBuy.usunopis();
      shopSlot.icon.style.backgroundImage = "none";
      itemToBuy.price = Math.floor(itemToBuy.price / 3);

      if (targetSlot.hasitem) {
        targetSlot.unequip();
      }
      targetSlot.item = itemToBuy;
      targetSlot.hasitem = true;
      AddOrRemoveItemStats(itemToBuy, "+");
      targetSlot.item.opis(targetSlot.slot);
      setURL(targetSlot.slot, itemToBuy.icon);
      shopSlot.item = undefined;
      document.querySelector(".goldsound")?.play();
      showCombatEffect("KUPIONO I ZAŁOŻONO! ⚔️", "enchant");
      updateWeaponCharge();
      updateDraggableAttributes();
      zapiszeq();
      shop.Saveshop();
      updatenumbers();
      save();
      return;
    }
    return;
  }

  // Case 1: Inventory -> Equipment
  if (source.type === "inventory" && target.type === "wearing") {
    if (targetSlot.hasitem) {
      sourceSlot.swapitems(targetSlot);
      showCombatEffect("SWAPPED!", "enchant");
    } else {
      sourceSlot.shortequip(targetSlot);
      showCombatEffect("EQUIPPED!", "enchant");
    }
    updateDraggableAttributes();
    return;
  }

  // Case 2: Equipment -> Inventory
  if (source.type === "wearing" && target.type === "inventory") {
    if (targetSlot.hasitem) {
      if (targetSlot.item.type === sourceSlot.item.type) {
        targetSlot.swapitems(sourceSlot);
        showCombatEffect("SWAPPED!", "enchant");
      } else {
        sourceSlot.unequip();
        showCombatEffect("UNEQUIPPED", "status");
      }
    } else {
      sourceSlot.unequipToSlot(targetSlot);
      showCombatEffect("UNEQUIPPED", "status");
    }
    updateDraggableAttributes();
    return;
  }

  // Case 3: Inventory -> Inventory
  if (source.type === "inventory" && target.type === "inventory") {
    if (source.index !== target.index) {
      swapInventorySlots(sourceSlot, targetSlot);
      updateDraggableAttributes();
    }
    return;
  }
}

function swapInventorySlots(slotA, slotB) {
  if (slotA === slotB) return;
  const itemA = slotA.item;
  const itemB = slotB.item;

  if (itemA) itemA.usunopis();
  if (itemB) itemB.usunopis();

  slotA.item = itemB;
  slotA.hasitem = Boolean(itemB);
  if (itemB) {
    slotA.item.opis(slotA.slot);
    setURL(slotA.slot, itemB.icon);
  } else {
    slotA.slot.style.backgroundImage = "none";
  }

  slotB.item = itemA;
  slotB.hasitem = Boolean(itemA);
  if (itemA) {
    slotB.item.opis(slotB.slot);
    setURL(slotB.slot, itemA.icon);
  } else {
    slotB.slot.style.backgroundImage = "none";
  }

  updatenumbers();
  save();
}

function initDragAndDrop() {
  inventoryarray.forEach((slotObj, idx) => {
    setupSlotDragAndDrop(slotObj, "inventory", idx);
  });
  wearingarray.forEach((slotObj, idx) => {
    setupSlotDragAndDrop(slotObj, "wearing", idx);
  });
  if (typeof shop !== "undefined" && shop?.shopslotarray) {
    shop.shopslotarray.forEach((slotObj, idx) => {
      slotObj.slot = slotObj.icon;
      setupSlotDragAndDrop(slotObj, "shop", idx);
    });
  }
  updateDraggableAttributes();
}

function updatestage() {
  stagedisplay.innerHTML = `Stage: ${stage[0]}-${stage[1]}`;
  if (bossesbeaten.Fifth === true) {
    //
  } else if (bossesbeaten.Fourth === true) {
  } else if (bossesbeaten.Third === true) {
  } else if (bossesbeaten.Second === true) {
  } else if (bossesbeaten.First === true) {
    changeBackgroundImage("img/Forest.jpg", 0);
  } else {
    return;
  }
}
function updatelevel() {
  leveldispay.innerHTML = `Level: ${level}`;
}
let enemyDiedThisTurn = false;

function applyItemPreUpgrade(item, minLevel, maxLevel) {
  if (!item) return item;
  const level = (minLevel === maxLevel) ? minLevel : generateRandomNumber(minLevel, maxLevel);
  if (level <= 0) return item;

  AffixRules.initialize(item);
  item.upgradeLevel = (item.upgradeLevel || 0) + level;
  for (const key of ["atak", "magia", "astrologia", "hp"]) {
    if (item.affixBase && item.affixBase[key]) {
      item.affixBase[key] = Math.max(1, Math.round(item.affixBase[key] * Math.pow(1.08, level)));
    } else if (typeof item[key] === "number" && item[key] > 0) {
      item[key] = Math.max(1, Math.round(item[key] * Math.pow(1.08, level)));
    }
  }
  if (item.blockBonus) {
    item.blockBonus = Math.min(65, item.blockBonus + 2 * level);
  }
  if (item.price) {
    item.price = Math.round(item.price * Math.pow(1.25, level));
  }
  AffixRules.refresh(item, true);
  return item;
}

function getStageLootRollRange(stageNum, isEliteOrChest = false, isBoss = false) {
  const curStageNum = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : (stageNum || 1);
  if (curStageNum <= 2) {
    // Stage 1-1 to 1-2: Common and Rare only (scaled with shop, NO premature Epic/Legendary!)
    if (isBoss) return { min: 40, max: 90 };
    if (isEliteOrChest) return { min: 30, max: 88 };
    return { min: 1, max: 80 };
  } else if (curStageNum <= 5) {
    // Stage 1-3 to 1-5: Common, Rare, rare Epic
    if (isBoss) return { min: 65, max: 98 };
    if (isEliteOrChest) return { min: 45, max: 96 };
    return { min: 20, max: 96 };
  } else if (curStageNum <= 9) {
    // Stage 1-6 to 1-9: Rare, Epic, occasional Legendary
    if (isBoss) return { min: 80, max: 100 };
    if (isEliteOrChest) return { min: 60, max: 100 };
    return { min: 50, max: 100 };
  } else {
    // Stage 1-10+: High tier
    if (isBoss) return { min: 85, max: 100 };
    if (isEliteOrChest) return { min: 70, max: 100 };
    return { min: 75, max: 100 };
  }
}

class TreasureChestModal {
  constructor() {
    this.modal = document.querySelector("#treasure-chest-modal");
    this.container = document.querySelector("#treasure-cards-container");
    this.claimButton = document.querySelector("#claim-all-treasure");
    this.isOpen = false;
    this.onClaimCallback = null;
    this.loot = null;
    this.claimButton?.addEventListener("click", () => this.claimAll());
  }

  open(callback) {
    this.onClaimCallback = callback;
    this.isOpen = true;
    if (dungeonPathManager) dungeonPathManager.isChoosing = true;
    this.loot = this.generateLootPackage();
    this.renderLoot();
    this.modal.classList.remove("hidden");
  }

  close() {
    this.modal.classList.add("hidden");
    this.isOpen = false;
    if (dungeonPathManager) dungeonPathManager.isChoosing = false;
    if (typeof this.onClaimCallback === "function") {
      const cb = this.onClaimCallback;
      this.onClaimCallback = null;
      cb();
    }
  }

  renderLoot() {
    this.container.innerHTML = "";
    if (!this.loot) return;
    const cards = [
      { cls: "gold-loot", icon: "img/coins.svg", title: "Sakiewka Yangów", desc: `+${this.loot.gold} Yangów` },
      { cls: "equipment-loot", icon: this.loot.equipment.icon, title: `${this.loot.equipment.title} (+${this.loot.equipment.upgradeLevel || 0})`, desc: "Wykuty rynsztunek z pełnym porównaniem statystyk — najedź, aby sprawdzić szczegóły.", item: this.loot.equipment },
      this.loot.tactical.kind === "potion"
        ? { cls: "potion-loot", iconText: this.loot.tactical.potion.icon, title: this.loot.tactical.potion.name, desc: this.loot.tactical.potion.description }
        : { cls: "potion-loot", iconText: "🔮", title: "Relikt Skondensowanej Wiedzy", desc: "+2 stałe Wolne Punkty Statystyk (pas był pełny)." },
    ];
    cards.forEach((opt) => {
      const card = document.createElement("div");
      card.className = `treasure-card ${opt.cls}`;
      card.innerHTML = `
        <div class="treasure-card-icon-box">
          ${opt.icon ? `<img src="${opt.icon}" class="treasure-card-icon" alt="${opt.title}" />` : `<span class="treasure-card-icon-text">${opt.iconText}</span>`}
        </div>
        <div class="treasure-card-title">${opt.title}</div>
        <div class="treasure-card-desc">${opt.desc}</div>
      `;
      this.container.appendChild(card);
      if (opt.item && typeof tippy === "function") {
        tippy(card, {
          content: opt.item.getTooltipHtml(),
          allowHTML: true,
          theme: "informacja",
          placement: "auto",
          offset: [0, 10],
        });
      }
    });
  }

  generateLootPackage() {
    const floor = stage?.[1] || 1;
    const [minUp, maxUp] = floor <= 2 ? [1, 2] : floor <= 5 ? [2, 3] : [3, 5];
    const equipmentClasses = [Miecz, Gauntlet, Shield, Chestplate, Ring, Staff];
    const EquipmentClass = equipmentClasses[generateRandomNumber(0, equipmentClasses.length - 1)];
    const equipment = new EquipmentClass();
    const range = getStageLootRollRange(undefined, true, false);
    phase3LootUpliftNextRoll = true;
    equipment.wylosujstatystyki(range.min, range.max);
    applyItemPreUpgrade(equipment, minUp, maxUp);
    const goldReward = Math.floor(generateRandomNumber(40, 70) * floor * (astrologyTree?.modifiers.goldMultiplier ?? 1));
    const hasBeltSpace = playerPotionBelt.some(slot => !slot);
    const potionIds = Object.keys(TACTICAL_POTIONS);
    const potion = new ConsumablePotion(potionIds[generateRandomNumber(0, potionIds.length - 1)]);
    return {
      gold: goldReward,
      equipment,
      tactical: hasBeltSpace ? { kind: "potion", potion } : { kind: "relic" },
    };
  }

  claimAll() {
    if (!this.loot) return false;
    if (!inventoryarray.some(slot => !slot.hasitem)) {
      showCombatEffect("BRAK MIEJSCA NA WYKUTY RYNSZTUNEK! 🎒", "status");
      return false;
    }
    if (!addSpecificItem(this.loot.equipment)) return false;
    gold.amount += this.loot.gold;
    gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
    if (this.loot.tactical.kind === "potion") {
      if (!addPotionToBelt(this.loot.tactical.potion)) freepoints += 2;
    } else {
      freepoints += 2;
    }
    goldsound2?.play();
    Dialog.PokazNapisMain(`Zgarnięto łupy: +${this.loot.gold} Yang, ${this.loot.equipment.title}!`);
    showCombatEffect("CAŁA SKRZYNIA ZGARNIĘTA! 💰⚔️⚗️", "critical");
    this.loot = null;
    updatenumbers();
    save();
    this.close();
    return true;
  }
}

class DungeonPathManager {
  constructor() {
    this.modal = document.querySelector("#dungeon-path-modal");
    this.container = document.querySelector("#dungeon-cards-container");
    this.nodeProgressDisplay = document.querySelector("#dungeon-node-progress");
    this.isChoosing = false;
    this.currentRewardModifier = {
      type: "normal",
      xpMultiplier: 1.0,
      goldMultiplier: 1.0,
      hasChest: false,
    };
    this.hasShrineSpawnedThisFloor = false;
  }

  showPathSelection() {
    this.isChoosing = true;
    if (typeof dungeonMap !== "undefined" && typeof dungeonMapUI !== "undefined" && dungeonMap && dungeonMapUI) {
      dungeonMapUI.open(dungeonMap, false, onDungeonNodeSelected);
      return;
    }
    const nextChamber = nroffight;
    if (this.nodeProgressDisplay) {
      this.nodeProgressDisplay.innerHTML = `PIĘTRO ${stage[1]} • KOMNATA ${nextChamber}/5`;
    }
    const cards = this.generateChoices(nextChamber);
    this.renderCards(cards);
    this.modal.classList.remove("hidden");
  }

  generateChoices(chamberIndex) {
    const choices = [];
    const possibleTypes = ["treasure", "knowledge", "wealth"];
    if (
      chamberIndex >= 2 &&
      chamberIndex <= 4 &&
      !this.hasShrineSpawnedThisFloor &&
      Math.random() < 0.30
    ) {
      possibleTypes.push("shrine");
    }
    if (chamberIndex >= 4 && Math.random() < 0.45) {
      possibleTypes.push("elite");
    }

    const shuffledTypes = [];
    const pool = ["treasure", "knowledge", "wealth", "shrine", "elite"].filter((t) =>
      possibleTypes.includes(t)
    );
    while (shuffledTypes.length < 3) {
      const pick = pool[generateRandomNumber(0, pool.length - 1)];
      if (!shuffledTypes.includes(pick) || pool.length < 3) {
        shuffledTypes.push(pick);
      }
    }

    shuffledTypes.forEach((type) => {
      choices.push(this.buildCardData(type, chamberIndex));
    });

    return choices;
  }

  buildCardData(type, chamberIndex) {
    if (type === "shrine") {
      this.hasShrineSpawnedThisFloor = true;
      return {
        type: "shrine",
        ribbonClass: "ribbon-shrine",
        ribbonText: "⛩️ ŚWIĘTA FONTANNA",
        sprite: "img/Potion.svg",
        name: "Oaza Wytchnienia",
        badgeText: "⛩️ Kapliczka Życia",
        badgeBg: "#134e5e",
        badgeColor: "#71b280",
        traits: [
          "Regeneruje 50% Twojego Maksymalnego HP",
          "⚡ Przeładowanie Many: +3 Many na następną walkę (8/5)",
          "🔮 Mistyczna Aura: Następny czar kosztuje 0 Many i zadaje +25% DMG",
          "Bezpieczny odpoczynek bez walki",
        ],
        rewardDesc: "Odnów siły przed dalszą drogą!",
        rewardModifier: {
          type: "shrine",
          xpMultiplier: 1.0,
          goldMultiplier: 1.0,
          hasChest: false,
        },
      };
    }

    if (type === "elite") {
      const arch = ENEMY_ARCHETYPES.elite;
      const sprite = arch.sprites[generateRandomNumber(0, arch.sprites.length - 1)];
      const title = arch.titles[generateRandomNumber(0, arch.titles.length - 1)];
      return {
        type: "elite",
        archetypeKey: "elite",
        ribbonClass: "ribbon-elite",
        ribbonText: "👑 KOMNATA ELITY",
        sprite: sprite,
        name: title,
        badgeText: arch.badgeText,
        badgeBg: arch.badgeBg,
        badgeColor: arch.color,
        traits: arch.traits,
        rewardDesc: "Gwarantowana Skrzynia ze Skarbem!",
        rewardModifier: {
          type: "elite",
          xpMultiplier: 2.0,
          goldMultiplier: 2.0,
          hasChest: true,
        },
      };
    }

    if (type === "treasure") {
      const archKeys = ["tank", "rogue", "berserker"];
      const chosenArchKey = archKeys[generateRandomNumber(0, archKeys.length - 1)];
      const arch = ENEMY_ARCHETYPES[chosenArchKey];
      const sprite = arch.sprites[generateRandomNumber(0, arch.sprites.length - 1)];
      const title = arch.titles[generateRandomNumber(0, arch.titles.length - 1)];
      return {
        type: "treasure",
        archetypeKey: chosenArchKey,
        ribbonClass: "ribbon-treasure",
        ribbonText: "📦 ŚCIEŻKA SKARBU",
        sprite: sprite,
        name: title,
        badgeText: arch.badgeText,
        badgeBg: arch.badgeBg,
        badgeColor: arch.color,
        traits: arch.traits,
        rewardDesc: "Po walce: pełny zestaw łupów — Yang, ulepszony ekwipunek i mikstura lub relikt!",
        rewardModifier: {
          type: "treasure",
          xpMultiplier: 1.0,
          goldMultiplier: 1.0,
          hasChest: true,
        },
      };
    }

    if (type === "knowledge") {
      const archKeys = ["mage", "berserker"];
      const chosenArchKey = archKeys[generateRandomNumber(0, archKeys.length - 1)];
      const arch = ENEMY_ARCHETYPES[chosenArchKey];
      const sprite = arch.sprites[generateRandomNumber(0, arch.sprites.length - 1)];
      const title = arch.titles[generateRandomNumber(0, arch.titles.length - 1)];
      return {
        type: "knowledge",
        archetypeKey: chosenArchKey,
        ribbonClass: "ribbon-knowledge",
        ribbonText: "📜 ŚCIEŻKA WIEDZY",
        sprite: sprite,
        name: title,
        badgeText: arch.badgeText,
        badgeBg: arch.badgeBg,
        badgeColor: arch.color,
        traits: arch.traits,
        rewardDesc: "Nagroda: +125% Bonusowego EXP!",
        rewardModifier: {
          type: "knowledge",
          xpMultiplier: 2.25,
          goldMultiplier: 1.0,
          hasChest: false,
        },
      };
    }

    // Default: Wealth (Gold)
    {
      const archKeys = ["rogue", "berserker", "tank"];
      const chosenArchKey = archKeys[generateRandomNumber(0, archKeys.length - 1)];
      const arch = ENEMY_ARCHETYPES[chosenArchKey];
      const sprite = arch.sprites[generateRandomNumber(0, arch.sprites.length - 1)];
      const title = arch.titles[generateRandomNumber(0, arch.titles.length - 1)];
      return {
        type: "wealth",
        archetypeKey: chosenArchKey,
        ribbonClass: "ribbon-wealth",
        ribbonText: "💰 ŚCIEŻKA BOGACTWA",
        sprite: sprite,
        name: title,
        badgeText: arch.badgeText,
        badgeBg: arch.badgeBg,
        badgeColor: arch.color,
        traits: arch.traits,
        rewardDesc: "Nagroda: +100% Bonusowych Monet Yang!",
        rewardModifier: {
          type: "wealth",
          xpMultiplier: 1.0,
          goldMultiplier: 2.0,
          hasChest: false,
        },
      };
    }
  }

  renderCards(cards) {
    this.container.innerHTML = "";
    cards.forEach((card) => {
      const cardEl = document.createElement("div");
      cardEl.className = "dungeon-card";

      const traitsHtml = card.traits.map((t) => `<div>• ${t}</div>`).join("");

      cardEl.innerHTML = `
        <div class="card-reward-ribbon ${card.ribbonClass}">${card.ribbonText}</div>
        <div class="card-enemy-preview">
          <img src="${card.sprite}" class="card-enemy-img" alt="${card.name}" />
        </div>
        <div class="card-enemy-name">${card.name}</div>
        <div class="card-archetype-badge" style="background:${card.badgeBg}; color:${card.badgeColor};">${card.badgeText}</div>
        <div class="card-traits-list">${traitsHtml}</div>
        <div class="card-reward-desc">${card.rewardDesc}</div>
        <button class="btn-choose-path">WYBIERZ TĘ DROGĘ ➜</button>
      `;

      cardEl.addEventListener("click", () => {
        this.selectCard(card);
      });
      this.container.appendChild(cardEl);
    });
  }

  selectCard(card) {
    this.modal.classList.add("hidden");

    if (card.type === "shrine") {
      const healAmt = Math.round(liczmaxhp() * 0.5);
      gracz.hp = Math.min(liczmaxhp(), gracz.hp + healAmt);
      gracz.bonusMana = 3;
      gracz.freeSpellBuff = true;
      refillMana();
      combatStatus?.renderPlayer();
      document.querySelector("#HealAudio")?.play();
      Dialog.PokazNapisMain("BŁOGOSŁAWIEŃSTWO KAPLICZKI!");
      showCombatEffect(`UZDROWIENIE +${healAmt} HP & PRZEŁADOWANIE! ⚡`, "heal");
      updatefightstats(gracz, currentMonster);

      this.advanceNodeProgress();
      return;
    }

    this.currentRewardModifier = card.rewardModifier;
    currentMonster.generujArchetyp(card.archetypeKey, card.sprite, card.name);
    if (typeof encounterManager !== "undefined") {
      encounterManager.spawnEncounter(false, card);
    }
    this.isChoosing = false;
    Dialog.PokazNapisMain(card.name);
  }

  advanceNodeProgress() {
    for (let i = 0; i < kulki.length; i++) {
      if (!kulki[i].classList.contains("wypelnione")) {
        kulki[i].classList.add("wypelnione");
        break;
      }
    }

    if (nroffight < 5) {
      nroffight++;
      save();
      setTimeout(() => {
        this.showPathSelection();
      }, 700);
    } else if (nroffight === 5) {
      nroffight = 6;
      save();
      this.triggerBossChamber();
    }
  }

  onEnemyDefeated(u2) {
    const hasAnyItems = (typeof wearingarray !== "undefined" && wearingarray.some((s) => s?.hasitem && s?.item)) ||
                        (typeof inventoryarray !== "undefined" && inventoryarray.some((s) => s?.hasitem && s?.item));
    const isFloorOneStarter = (stage[0] === 1 && stage[1] === 1 && (!dungeonMap || dungeonMap.currentDepth <= 1));

    if (isFloorOneStarter || !hasAnyItems) {
      // 1. Gwarantowany drop ekwipunku ze startowego przeciwnika na 1. piętrze
      const starterPool = [Miecz, Chestplate, Gauntlet, Staff];
      const StarterItem = starterPool[generateRandomNumber(0, starterPool.length - 1)];
      AddItem(StarterItem);

      // 2. Bonusowa nagroda Yang
      const starterGoldBonus = generateRandomNumber(40, 65);
      gold.amount += starterGoldBonus;
      if (gold.display) {
        gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
      }
      showCombatEffect(`NAGRODA ZA 1. WROGA: +${starterGoldBonus} Yang & Ekwipunek! 🎁`, "enchant");
      Dialog.PokazNapisMain(`PIERWSZY WRÓG POKONANY! Zdobyto ekwipunek i +${starterGoldBonus} Yang!`);

      // 3. Otwórz Skrzynię Skarbów z 3 nagrodami do wyboru (gwarantowana nagroda ze skrzyni)
      treasureChestModal.open(() => {
        this.finishDefeatAndProceed(u2);
      });
      return;
    }

    if (this.currentRewardModifier.hasChest) {
      treasureChestModal.open(() => {
        this.finishDefeatAndProceed(u2);
      });
    } else {
      this.dropStandardLoot();
      this.finishDefeatAndProceed(u2);
    }
  }

  dropStandardLoot() {
    const equippedCount = (typeof wearingarray !== "undefined")
      ? wearingarray.filter((slot) => slot && slot.hasitem && slot.item).length
      : 0;
    const dropChance = (equippedCount <= 1) ? 2 : 4;
    const dropPercent = Math.min(100, 100 / dropChance * (1 + (equipmentAffixes().goldBonus || 0)));
    if (generateRandomNumber(1, 100) <= dropPercent) {
      const items = [Chestplate, Miecz, Staff, Ring, Book, Gauntlet, Shield];
      const chosen = items[generateRandomNumber(0, items.length - 1)];
      AddItem(chosen);
      Dialog.PokazNapisMain("Zdobyto przedmiot!");
    }
  }

  finishDefeatAndProceed(u2) {
    const currentNode = (typeof dungeonMap !== "undefined" && dungeonMap && dungeonMap.currentNodeId)
      ? dungeonMap.getNodeById(dungeonMap.currentNodeId)
      : null;

    if (currentNode && dungeonMap) {
      if (!dungeonMap.visitedNodeIds.includes(currentNode.id)) {
        dungeonMap.visitedNodeIds.push(currentNode.id);
      }
      dungeonMap.currentDepth = currentNode.depth;
      dungeonMap.updateVisibility();
    }

    const curDepth = (dungeonMap && dungeonMap.currentDepth) ? dungeonMap.currentDepth : nroffight;
    kulki.forEach((k, idx) => {
      if (idx < curDepth) {
        k.classList.add("wypelnione");
      }
    });

    if (typeof dungeonMap !== "undefined" && dungeonMap) {
      save();
      setTimeout(() => {
        if (typeof dungeonMapUI !== "undefined" && dungeonMapUI) {
          dungeonMapUI.open(dungeonMap, false, onDungeonNodeSelected);
        }
      }, 450);
      return;
    }

    if (nroffight < 5) {
      nroffight++;
      save();
      setTimeout(() => {
        this.showPathSelection();
      }, 500);
    } else if (nroffight === 5) {
      nroffight = 6;
      save();
      this.triggerBossChamber();
    }
  }

  triggerBossChamber() {
    this.isChoosing = false;
    kulki.forEach((k) => k.classList.add("kolorowekolka"));
    Dialog.PokazNapisMain("KOMNATA WŁADCY PIĘTRA!");
    showCombatEffect("WŁADCA PIĘTRA NADCHODZI! 👑", "critical");
    currentMonster.generujbossa();
    if (typeof encounterManager !== "undefined") {
      encounterManager.spawnEncounter(true);
    }
  }

  onFloorReset() {
    this.hasShrineSpawnedThisFloor = false;
    this.currentRewardModifier = {
      type: "normal",
      xpMultiplier: 1.0,
      goldMultiplier: 1.0,
      hasChest: false,
    };
  }
}

function onDungeonNodeSelected(node) {
  if (!node) return;
  if (dungeonPathManager) dungeonPathManager.isChoosing = false;
  nroffight = node.depth;

  kulki.forEach((k, idx) => {
    if (idx < node.depth - 1) {
      k.classList.add("wypelnione");
    } else {
      k.classList.remove("wypelnione");
    }
    k.classList.remove("kolorowekolka");
  });

  if (node.type === "combat") {
    if (dungeonPathManager) {
      dungeonPathManager.currentRewardModifier = {
        type: "normal",
        xpMultiplier: 1.0,
        goldMultiplier: 1.0,
        hasChest: false,
      };
    }
    const archKeys = ["tank", "berserker", "rogue", "mage"];
    const chosenArch = archKeys[generateRandomNumber(0, archKeys.length - 1)];
    currentMonster.generujArchetyp(chosenArch);
    if (typeof encounterManager !== "undefined") {
      encounterManager.spawnEncounter(false);
    }
    Dialog.PokazNapisMain(`WKROCZONO DO WALKI: ${currentMonster.title}`);
  } else if (node.type === "elite") {
    if (dungeonPathManager) {
      dungeonPathManager.currentRewardModifier = {
        type: "elite",
        xpMultiplier: 2.0,
        goldMultiplier: 2.0,
        hasChest: true,
      };
    }
    currentMonster.generujArchetyp("elite");
    if (typeof encounterManager !== "undefined") {
      encounterManager.spawnEncounter(false);
    }
    showCombatEffect("KOMNATA ELITARNEGO STRAŻNIKA! 💀👑", "critical");
    Dialog.PokazNapisMain(`ELITA: ${currentMonster.title}!`);
  } else if (node.type === "campfire") {
    if (dungeonPathManager) dungeonPathManager.isChoosing = true;
    CampfireUI.open(node, () => {
      if (dungeonPathManager) dungeonPathManager.isChoosing = false;
      onNonCombatNodeFinished(node);
    });
  } else if (node.type === "merchant") {
    if (dungeonPathManager) dungeonPathManager.isChoosing = true;
    shop.openshop();
    Dialog.PokazNapisMain("WĘDROWNY KUPIEC! Kramik lochu oferuje zaopatrzenie.");
    showCombatEffect("KRAMIK KUPIECKI! 🏪", "status");
    const checkShopClosed = setInterval(() => {
      if (!shop.isopen) {
        clearInterval(checkShopClosed);
        if (dungeonPathManager) dungeonPathManager.isChoosing = false;
        onNonCombatNodeFinished(node);
      }
    }, 400);
  } else if (node.type === "treasure") {
    if (dungeonPathManager) dungeonPathManager.isChoosing = true;
    treasureChestModal.open(() => {
      if (dungeonPathManager) dungeonPathManager.isChoosing = false;
      onNonCombatNodeFinished(node);
    });
  } else if (node.type === "event") {
    if (dungeonPathManager) dungeonPathManager.isChoosing = true;
    EventUI.open(node, () => {
      if (dungeonPathManager) dungeonPathManager.isChoosing = false;
      onNonCombatNodeFinished(node);
    });
  } else if (node.type === "boss") {
    nroffight = 6;
    kulki.forEach((k) => k.classList.add("kolorowekolka"));
    Dialog.PokazNapisMain("KOMNATA WŁADCY PIĘTRA!");
    showCombatEffect("WŁADCA PIĘTRA NADCHODZI! 👑", "critical");
    currentMonster.generujbossa();
  }
}

function onNonCombatNodeFinished(node) {
  if (dungeonMap) {
    if (!dungeonMap.visitedNodeIds.includes(node.id)) {
      dungeonMap.visitedNodeIds.push(node.id);
    }
    dungeonMap.currentDepth = node.depth;
    dungeonMap.updateVisibility();
  }

  kulki.forEach((k, idx) => {
    if (idx < node.depth) {
      k.classList.add("wypelnione");
    }
  });

  save();

  setTimeout(() => {
    if (typeof dungeonMapUI !== "undefined" && dungeonMapUI) {
      dungeonMapUI.open(dungeonMap, false, onDungeonNodeSelected);
    }
  }, 400);
}

function unlockBlacksmith() {
  localStorage.setItem("blacksmithUnlocked", "true");
  document.querySelector("#open-blacksmith-btn")?.classList.remove("hidden");
  showCombatEffect("STAROŻYTNA KUŹNIA ODBLOKOWANA! 🔨", "critical");
  Dialog.PokazNapisMain("Odblokowano Starożytną Kuźnię Ignisa! Naciśnij [K] lub kliknij ikonę kowadła.");
}

function handleMonsterDefeatRewards(u2) {
  NrPerFloor++;
  const target = u2 || currentMonster;
  if (target.bossExist === true || currentMonster.bossExist === true) {
    if (stage[0] === 1 && stage[1] === 1) {
      addSpecificItem(new KoronaWladcy());
      Dialog.PokazNapisMain("Zdobyto Koronę Władcy Podziemi! 👑");
      showCombatEffect("KORONA WŁADCY PODZIEMI! 👑", "critical");
    } else if ((stage[0] === 1 && stage[1] === 5) || target.bosstype === "Ignis" || (currentMonster.bossExist && currentMonster.bosstype === "Ignis")) {
      const roll = generateRandomNumber(1, 2);
      const item = roll === 1 ? new EgidaIgnisa() : new SzczypceIgnisa();
      addSpecificItem(item);
      unlockBlacksmith();
      const itemName = item.title || item.name || "Przedmiot Ignisa";
      Dialog.PokazNapisMain(`Zdobyto ${itemName}! 🔥`);
      showCombatEffect(`${itemName.toUpperCase()}! 🔥`, "critical");
    } else {
      const bVariant = target.bossVariant || currentMonster.bossVariant;
      if (bVariant === "SkeletonKing") {
        addSpecificItem(new OstrzeZgladzonedoKrola());
        Dialog.PokazNapisMain("Zdobyto Ostrze Zgładzonego Króla! 💀⚔️");
        showCombatEffect("OSTRZE ZGŁADZONEGO KRÓLA! 💀", "critical");
      } else if (bVariant === "MagmaColossus") {
        addSpecificItem(new SerceWulkanu());
        Dialog.PokazNapisMain("Zdobyto Serce Wulkanu! 🔥💎");
        showCombatEffect("SERCE WULKANU! 🔥", "critical");
      } else if (bVariant === "ShadowGargoyle") {
        addSpecificItem(new PlaszczPustki());
        Dialog.PokazNapisMain("Zdobyto Płaszcz Pustki! 🌑🛡️");
        showCombatEffect("PŁASZCZ PUSTKI! 🌑", "critical");
      } else {
        const bossRoll = generateRandomNumber(1, 3);
        const curStageNum = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : 1;
        const upMin = curStageNum <= 2 ? 2 : 3;
        const upMax = curStageNum <= 2 ? 3 : 5;
        if (bossRoll === 1) {
          AddItem(Gauntlet, upMin, upMax);
        } else if (bossRoll === 2) {
          AddItem(Shield, upMin, upMax);
        } else {
          AddItem(Miecz, upMin, upMax);
        }
      }
    }
    currentMonster.wyczyscpobossie();
  } else {
    dungeonPathManager.onEnemyDefeated(u2);
  }
}

class BlacksmithModal {
  constructor() {
    this.modal = document.querySelector("#blacksmith-modal");
    this.content = document.querySelector("#blacksmith-content");
    this.openBtn = document.querySelector("#open-blacksmith-btn");
    this.selectedItemLocation = null;
    this.init();
  }

  init() {
    this.openBtn?.addEventListener("click", () => this.open());
  }

  get isOpen() {
    return this.modal && !this.modal.classList.contains("hidden");
  }

  open() {
    if (localStorage.getItem("blacksmithUnlocked") !== "true") {
      Dialog.PokazNapisMain("Starożytna Kuźnia Ignisa jest zapieczętowana! Pokonaj bossa Ignisa (Stage 1-5).");
      return;
    }
    if (!this.modal) return;
    if (!this.getSelectedItem()) {
      const wearIdx = wearingarray.findIndex((w) => w && w.hasitem && w.item);
      if (wearIdx !== -1) {
        this.selectedItemLocation = { type: "wearing", index: wearIdx };
      } else {
        const invIdx = inventoryarray.findIndex((i) => i && i.hasitem && i.item);
        if (invIdx !== -1) {
          this.selectedItemLocation = { type: "inventory", index: invIdx };
        }
      }
    }
    this.render();
    this.modal.classList.remove("hidden");
  }

  close() {
    this.modal?.classList.add("hidden");
  }

  toggle() {
    if (this.isOpen) {
      this.close();
    } else {
      if (localStorage.getItem("blacksmithUnlocked") !== "true") {
        Dialog.PokazNapisMain("Starożytna Kuźnia Ignisa jest zapieczętowana! Pokonaj bossa Ignisa (Stage 1-5).");
        return;
      }
      this.open();
    }
  }

  getSelectedItem() {
    if (!this.selectedItemLocation) return null;
    const { type, index } = this.selectedItemLocation;
    if (type === "wearing") {
      return wearingarray[index]?.item || null;
    } else {
      return inventoryarray[index]?.item || null;
    }
  }

  render() {
    if (!this.content) return;
    const item = this.getSelectedItem();
    const playerGold = gold.amount || 0;

    let itemInfoHtml = "";
    let actionsHtml = "";

    if (item) {
      const upLevel = item.upgradeLevel || 0;
      const upgradeCost = upLevel >= 9 ? Math.round(150 * Math.pow(1.38, upLevel - 9)) : 30 + upLevel * 25;
      const reforgePrefixCost = 60;
      const reforgeSuffixCost = 60;
      const reforgeChaosCost = 110;

      let statSummary = "";
      if (item.atak) statSummary += `<img src="img/icons/ui/attack_sword.png" class="btn-pixel-icon" alt=""> Atak: ${item.atak} `;
      if (item.hp) statSummary += `<img src="img/icons/ui/heart.png" class="btn-pixel-icon" alt=""> HP: +${item.hp} `;
      if (item.blockBonus) statSummary += `<img src="img/icons/ui/attack_block.png" class="btn-pixel-icon" alt=""> Blok: +${item.blockBonus}% `;
      if (item.magia) statSummary += `<img src="img/icons/ui/mana.png" class="btn-pixel-icon" alt=""> Magia: +${item.magia} `;
      if (item.astrologia) statSummary += `✨ Astrologia: +${item.astrologia} `;
      if (item.subtype === "staff") statSummary += `<br>${staffEnchantmentTooltip(item.enchantment)}`;
      if (item.type === "ring") statSummary += `<br>Moc enchantu kostura: +${item.staffEnchantPowerPercent || 0}%<br>${ringRuneTooltip(item.ringRune)}`;

      let affixesSummary = formatItemAffixesTooltip(item.affixes);
      if (!affixesSummary) {
        affixesSummary = `<span style="color:#94a3b8; font-size:12px;">Brak afiksów</span>`;
      }

      itemInfoHtml = `
        <div class="blacksmith-anvil-area">
          <div class="anvil-slot" style="border-color:${item.kolor || '#ffd700'};">
            <img src="${item.icon}" style="width:56px; height:56px; object-fit:contain;" alt="${item.title}">
          </div>
          <div class="anvil-info">
            <div class="anvil-item-title" style="color:${item.kolor || '#ffd700'};">
              ${item.title} ${upLevel > 0 ? `<span style="color:#ffd700;">(+${upLevel})</span>` : ""}
            </div>
            <div class="anvil-item-stats">${statSummary}</div>
            <div class="anvil-item-affixes" style="margin-top:6px; line-height:1.3;">
              ${affixesSummary}
            </div>
          </div>
        </div>
      `;

      actionsHtml = `
        <div class="blacksmith-actions">
          <button class="btn-forge" id="btn-upgrade-item" ${playerGold < upgradeCost ? 'disabled' : ''}>
            <span class="btn-forge-title"><img src="img/icons/ui/hammer.png" class="btn-pixel-icon" alt=""> ULEPSZ PRZEDMIOT (+${upLevel + 1})</span>
            <span class="btn-forge-cost">Koszt: ${upgradeCost} Yang (+8% do statystyk)</span>
          </button>
          <button class="btn-forge" id="btn-reforge-prefixes" ${playerGold < reforgePrefixCost ? 'disabled' : ''}>
            <span class="btn-forge-title"><img src="img/icons/ui/prefix_reforge.png" class="btn-pixel-icon" alt=""> PRZETOP PREFIKSY</span>
            <span class="btn-forge-cost">Koszt: ${reforgePrefixCost} Yang (losuje 1–2 prefiksy)</span>
          </button>
          <button class="btn-forge" id="btn-reforge-suffixes" ${playerGold < reforgeSuffixCost ? 'disabled' : ''}>
            <span class="btn-forge-title"><img src="img/icons/ui/suffix_reforge.png" class="btn-pixel-icon" alt=""> PRZETOP SUFIKSY</span>
            <span class="btn-forge-cost">Koszt: ${reforgeSuffixCost} Yang (losuje 1–2 sufiksy)</span>
          </button>
          <button class="btn-forge" id="btn-reforge-chaos" ${playerGold < reforgeChaosCost ? 'disabled' : ''}>
            <span class="btn-forge-title"><img src="img/icons/ui/spark_chaos.png" class="btn-pixel-icon" alt=""> PEŁEN CHAOS (WSZYSTKO)</span>
            <span class="btn-forge-cost">Koszt: ${reforgeChaosCost} Yang (nowe prefiksy + sufiksy)</span>
          </button>
          ${(item.subtype === "staff" || item.type === "ring") ? `<button class="btn-forge" id="btn-reforge-phase3-special" ${playerGold < reforgeChaosCost ? 'disabled' : ''}>
            <span class="btn-forge-title"><img src="img/icons/ui/spark_chaos.png" class="btn-pixel-icon" alt=""> ${item.subtype === "staff" ? "ENCHANTUJ KOSTUR" : "PRZEKUJ RUNĘ PIERŚCIENIA"}</span>
            <span class="btn-forge-cost">Koszt: ${reforgeChaosCost} Yang (${item.subtype === "staff" ? "gwarantowany losowy enchant" : "gwarantowana runa i tier; Moc enchantu bez zmian"})</span>
          </button>` : ""}
        </div>
      `;
    } else {
      itemInfoHtml = `
        <div class="blacksmith-anvil-area">
          <div style="color:#fed7aa; font-family:'VT323', monospace; font-size:1.4rem;">
            Wybierz poniżej przedmiot z ekwipunku, aby położyć go na kowadle!
          </div>
        </div>
      `;
    }

    let itemSelectorsHtml = `
      <div style="margin-top: 14px; text-align: left;">
        <div style="font-family:'VT323', monospace; color:#ffd700; font-size:1.3rem; margin-bottom:6px;">
          WYBIERZ PRZEDMIOT DO PRZETOPU:
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
    `;

    const slotNames = ["Broń", "Zbroja", "Pierścień", "Rękawice", "Tarcza"];
    wearingarray.forEach((slot, idx) => {
      if (slot && slot.hasitem && slot.item) {
        const isSel = this.selectedItemLocation?.type === "wearing" && this.selectedItemLocation?.index === idx;
        itemSelectorsHtml += `
          <div class="blacksmith-item-thumb ${isSel ? 'selected' : ''}" data-type="wearing" data-index="${idx}"
               style="width:48px; height:48px; border:2px solid ${isSel ? '#ffd700' : '#555'}; border-radius:6px; background:#1e1410; display:flex; justify-content:center; align-items:center; cursor:pointer; position:relative;"
               title="Założony: ${slotNames[idx]} - ${slot.item.title}">
            <img src="${slot.item.icon}" style="width:36px; height:36px; object-fit:contain;">
            <span style="position:absolute; bottom:1px; right:3px; font-size:10px; color:#a8c7fa;">[E]</span>
          </div>
        `;
      }
    });

    inventoryarray.forEach((slot, idx) => {
      if (slot && slot.hasitem && slot.item) {
        const isSel = this.selectedItemLocation?.type === "inventory" && this.selectedItemLocation?.index === idx;
        itemSelectorsHtml += `
          <div class="blacksmith-item-thumb ${isSel ? 'selected' : ''}" data-type="inventory" data-index="${idx}"
               style="width:48px; height:48px; border:2px solid ${isSel ? '#ffd700' : '#333'}; border-radius:6px; background:#14101e; display:flex; justify-content:center; align-items:center; cursor:pointer; position:relative;"
               title="Plecak [${idx + 1}]: ${slot.item.title}">
            <img src="${slot.item.icon}" style="width:36px; height:36px; object-fit:contain;">
          </div>
        `;
      }
    });

    itemSelectorsHtml += `
        </div>
      </div>
    `;

    this.content.innerHTML = `
      <div class="blacksmith-layout">
        ${itemInfoHtml}
        ${actionsHtml}
        ${itemSelectorsHtml}
      </div>
    `;

    this.content.querySelectorAll(".blacksmith-item-thumb").forEach((el) => {
      el.addEventListener("click", () => {
        const type = el.getAttribute("data-type");
        const index = parseInt(el.getAttribute("data-index"), 10);
        this.selectedItemLocation = { type, index };
        this.render();
      });
    });

    this.content.querySelector("#btn-upgrade-item")?.addEventListener("click", () => this.upgradeItem());
    this.content.querySelector("#btn-reforge-prefixes")?.addEventListener("click", () => this.reforgePrefixes());
    this.content.querySelector("#btn-reforge-suffixes")?.addEventListener("click", () => this.reforgeSuffixes());
    this.content.querySelector("#btn-reforge-chaos")?.addEventListener("click", () => this.reforgeChaos());
    this.content.querySelector("#btn-reforge-phase3-special")?.addEventListener("click", () => this.reforgePhase3Special());
  }

  upgradeItem() {
    const item = this.getSelectedItem();
    if (!item) return;
    const upLevel = item.upgradeLevel || 0;
    const cost = upLevel >= 9 ? Math.round(150 * Math.pow(1.38, upLevel - 9)) : 30 + upLevel * 25;
    if (gold.amount < cost) return;

    gold.amount -= cost;
    if (gold.display) {
      gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
    }

    AffixRules.initialize(item);
    item.upgradeLevel = upLevel + 1;
    for (const key of ["atak", "magia", "astrologia", "hp"]) {
      if (item.affixBase[key]) item.affixBase[key] = Math.max(1, Math.round(item.affixBase[key] * 1.08));
    }
    if (item.blockBonus) item.blockBonus = Math.min(65, item.blockBonus + 2);
    item.price = Math.round(item.price * 1.25);

    document.querySelector(".swordsound")?.play();
    showCombatEffect(`ULEPSZONO DO +${item.upgradeLevel}! 🔨✨`, "critical");
    Dialog.PokazNapisMain(`Kowadło uderzyło! ${item.title} ulepszono do +${item.upgradeLevel}!`);

    this.onItemModified(item);
  }

  reforgePrefixes() {
    const item = this.getSelectedItem();
    if (!item || gold.amount < 60) return;

    gold.amount -= 60;
    if (gold.display) {
      gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
    }

    const currentStage = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : 1;
    AffixRules.initialize(item);
    const newAffixes = generateItemAffixes(item.subtype === "staff" ? "staff" : item.type, item.rarity, currentStage);

    item.affixes = item.affixes || {};
    item.affixes.prefixes = newAffixes.prefixes;
    item.affixes.prefix = newAffixes.prefixes[0] || null;

    document.querySelector(".swordsound")?.play();
    showCombatEffect("PRZETOPIONO PREFIKSY! 🔹", "enchant");
    Dialog.PokazNapisMain("Ignis przetopił esencję prefiksów Twojego przedmiotu!");

    this.onItemModified(item);
  }

  reforgeSuffixes() {
    const item = this.getSelectedItem();
    if (!item || gold.amount < 60) return;

    gold.amount -= 60;
    if (gold.display) {
      gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
    }

    const currentStage = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : 1;
    AffixRules.initialize(item);
    const newAffixes = generateItemAffixes(item.subtype === "staff" ? "staff" : item.type, item.rarity, currentStage);

    item.affixes = item.affixes || {};
    item.affixes.suffixes = newAffixes.suffixes;
    item.affixes.suffix = newAffixes.suffixes[0] || null;

    document.querySelector(".swordsound")?.play();
    showCombatEffect("PRZETOPIONO SUFIKSY! 🔸", "enchant");
    Dialog.PokazNapisMain("Młot Ignisa przekuł nowe sufiksy w orężu!");

    this.onItemModified(item);
  }

  reforgeChaos() {
    const item = this.getSelectedItem();
    if (!item || gold.amount < 110) return;

    gold.amount -= 110;
    if (gold.display) {
      gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
    }

    const currentStage = (typeof stage !== "undefined" && stage) ? ((stage[0] - 1) * 10 + stage[1]) : 1;
    AffixRules.initialize(item);
    item.affixes = generateItemAffixes(item.subtype === "staff" ? "staff" : item.type, item.rarity, currentStage);

    document.querySelector(".swordsound")?.play();
    showCombatEffect("PEŁEN CHAOS IGNISA! 💥", "critical");
    Dialog.PokazNapisMain("Ogień kuźni całkowicie odmienił naturę oręża!");

    this.onItemModified(item);
  }

  reforgePhase3Special() {
    const item = this.getSelectedItem();
    if (!item || gold.amount < 110 || (item.subtype !== "staff" && item.type !== "ring")) return;
    gold.amount -= 110;
    if (gold.display) gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
    if (item.subtype === "staff") {
      item.enchantment = rollStaffEnchantment(item.rarity, true);
      gracz.phase3Combat = null;
      showCombatEffect(`ENCHANT: ${item.enchantment.name}! 🔮`, "critical");
    } else {
      item.ringRune = rollRingRune(item.rarity, true);
      item.phase3RingVersion = 1;
      showCombatEffect(`RUNA: ${item.ringRune.name} [${item.ringRune.tier}]! ◆`, "critical");
    }
    document.querySelector(".swordsound")?.play();
    this.onItemModified(item);
  }

  onItemModified(item) {
    refreshAffixItem(item);
    Spell.SpellsArray.forEach(spell => spell.RecalculateDmg());
    if (this.selectedItemLocation?.type === "wearing") {
      const wearSlot = wearingarray[this.selectedItemLocation.index];
      wearSlot?.item?.opis?.(wearing[this.selectedItemLocation.index]);
    } else if (this.selectedItemLocation?.type === "inventory") {
      const invSlot = inventoryarray[this.selectedItemLocation.index];
      invSlot?.item?.opis?.(invSlot.slot);
    }
    updatefightstats(gracz, (typeof encounterManager !== "undefined" && encounterManager.currentTarget) || currentMonster);
    updatenumbers();
    save();
    this.render();
  }
}

function updateSoloIntentUI(monster) {
  const el = document.querySelector("#solo-enemy-intent");
  if (!el) return;
  const isMulti = typeof encounterManager !== "undefined" && encounterManager.enemies && encounterManager.enemies.length > 1;
  if (isMulti || !monster || monster.hp <= 0) {
    el.classList.add("hidden");
    if (el._tippy) {
      try { el._tippy.destroy(); } catch (e) {}
    }
    return;
  }
  if (!monster.intent) {
    monster.rollIntent();
  }
  el.classList.remove("hidden");
  const intentLabel = monster.intent?.label || `⚔️ ${Math.round(monster.atak)}`;
  const intentDesc = monster.intent?.desc || "Planowana akcja przeciwnika";
  const col = monster.intent?.color || "#fed7aa";

  el.innerHTML = intentLabel;
  el.style.borderColor = col;
  el.style.color = col;

  const tooltipHtml = `
    <div style="font-family: 'VT323', monospace; font-size: 1.15rem; text-align: center; padding: 2px 6px;">
      <div style="color: ${col}; font-weight: bold; font-size: 1.3rem;">${intentLabel}</div>
      <div style="color: #f1f5f9; margin-top: 3px;">${intentDesc}</div>
    </div>
  `;
  if (typeof tippy === "function") {
    if (el._tippy && typeof el._tippy.setContent === "function") {
      el._tippy.setContent(tooltipHtml);
    } else {
      tippy(el, {
        content: tooltipHtml,
        allowHTML: true,
        placement: "bottom",
        animation: "fade",
        theme: "dark"
      });
    }
  }
}

class EncounterManager {
  constructor() {
    this.enemies = [];
    this.currentTargetIndex = 0;
    this.container = document.querySelector("#battlefield-enemies");
  }

  get currentTarget() {
    if (!this.enemies.length) return currentMonster;
    const active = this.enemies[this.currentTargetIndex];
    if (active && !active.isDead) return active.monster;
    const firstAlive = this.enemies.find((e) => !e.isDead);
    return firstAlive ? firstAlive.monster : currentMonster;
  }

  get aliveEnemies() {
    return this.enemies.filter((e) => !e.isDead);
  }

  spawnEncounter(isBoss = false, card = null) {
    if (typeof resetTacticalCombatState === "function") resetTacticalCombatState();
    this.enemies = [];
    this.currentTargetIndex = 0;

    if (isBoss || currentMonster.bossExist || currentMonster.archetype?.id === "elite") {
      // Elites retain their freshly generated stats; no split into escort mobs.
      this.enemies.push({
        id: 0,
        monster: currentMonster,
        isDead: false,
      });
      this.selectTarget(0);
      this.render();
      return;
    }

    const curWorld = (typeof stage !== "undefined" && stage && stage[0]) ? stage[0] : 1;
    const curFloor = (typeof stage !== "undefined" && stage && stage[1]) ? stage[1] : 1;
    const isAfterIgnis = (typeof bossesbeaten !== "undefined" && bossesbeaten >= 1) || curWorld >= 2;

    // Obliczanie szans na liczbę wrogów (1, 2 lub 3)
    let chance1 = 75;
    let chance2 = 25;
    let chance3 = 0;

    if (!isAfterIgnis) {
      // Early game (przed pokonaniem Ignisa): 0% na 3 moby
      chance3 = 0;
      if (curFloor <= 2) {
        chance1 = 75;
        chance2 = 25;
      } else if (curFloor <= 4) {
        chance1 = 70;
        chance2 = 30;
      } else {
        chance1 = 65;
        chance2 = 35;
      }
    } else {
      // Midgame po pokonaniu Ignisa:
      // Startuje od 20% szans na 3 moby + 1% za każdy kolejny ukończony stage
      const stagesAfterIgnis = Math.max(0, (curWorld - 2) * 5 + (curFloor - 1));
      chance3 = Math.min(45, 20 + stagesAfterIgnis);
      chance1 = Math.max(15, 45 - stagesAfterIgnis);
      chance2 = 100 - chance3 - chance1;
    }

    const roll = generateRandomNumber(1, 100);
    let mobCount = 1;
    if (roll <= chance1) {
      mobCount = 1;
    } else if (roll <= chance1 + chance2) {
      mobCount = 2;
    } else {
      mobCount = 3;
    }

    // Pula bazowa statystyk (wygenerowana dla pojedynczego moba)
    const baseHp = Math.max(30, currentMonster.baseSoloHp || currentMonster.hp);
    const baseAtk = Math.max(4, currentMonster.baseSoloAtk || currentMonster.atak);
    currentMonster.baseSoloHp = baseHp;
    currentMonster.baseSoloAtk = baseAtk;

    const archKeys = ["tank", "rogue", "mage", "berserker"];

    if (mobCount === 1) {
      // 1 Mob: 100% mocy ataku i życia
      currentMonster.hp = baseHp;
      currentMonster.maxhp = baseHp;
      currentMonster.atak = baseAtk;
      currentMonster.isGroupScaled = false;
      currentMonster.rollIntent();

      this.enemies.push({
        id: 0,
        monster: currentMonster,
        isDead: false,
      });
    } else if (mobCount === 2) {
      // 2 Moby: 115% mocy rozdzielone 60% / 40% (jeden główny mob i drugi obstawa)
      const totalHp = baseHp * 1.15;
      const totalAtk = baseAtk * 1.15;

      const hp0 = Math.max(15, Math.round(totalHp * 0.60));
      const atk0 = Math.max(2, Math.round(totalAtk * 0.60));
      const hp1 = Math.max(15, Math.round(totalHp * 0.40));
      const atk1 = Math.max(2, Math.round(totalAtk * 0.40));

      currentMonster.hp = hp0;
      currentMonster.maxhp = hp0;
      currentMonster.atak = atk0;
      currentMonster.isGroupScaled = true;
      currentMonster.rollIntent();

      this.enemies.push({
        id: 0,
        monster: currentMonster,
        isDead: false,
      });

      const m1 = new Monster(0, 0);
      const pickArch = archKeys[generateRandomNumber(0, archKeys.length - 1)];
      const arch = ENEMY_ARCHETYPES[pickArch];
      const s = arch?.sprites ? arch.sprites[generateRandomNumber(0, arch.sprites.length - 1)] : null;
      const t = arch?.titles ? arch.titles[generateRandomNumber(0, arch.titles.length - 1)] : null;
      m1.generujArchetyp(pickArch, s, t);
      m1.hp = hp1;
      m1.maxhp = hp1;
      m1.atak = atk1;
      m1.isGroupScaled = true;
      m1.rollIntent();

      this.enemies.push({
        id: 1,
        monster: m1,
        isDead: false,
      });
    } else {
      // 3 Moby: 125% mocy rozdzielone na 3 (różne profile: 70/15/15, 33/33/33, 65/20/15)
      const totalHp = baseHp * 1.25;
      const totalAtk = baseAtk * 1.25;

      const profiles = [
        [0.70, 0.15, 0.15],
        [0.334, 0.333, 0.333],
        [0.65, 0.20, 0.15],
      ];
      const selectedSplit = profiles[generateRandomNumber(0, profiles.length - 1)];

      const hp0 = Math.max(15, Math.round(totalHp * selectedSplit[0]));
      const atk0 = Math.max(2, Math.round(totalAtk * selectedSplit[0]));
      currentMonster.hp = hp0;
      currentMonster.maxhp = hp0;
      currentMonster.atak = atk0;
      currentMonster.isGroupScaled = true;
      currentMonster.rollIntent();

      this.enemies.push({
        id: 0,
        monster: currentMonster,
        isDead: false,
      });

      for (let i = 1; i <= 2; i++) {
        const extraM = new Monster(0, 0);
        const pickArch = archKeys[generateRandomNumber(0, archKeys.length - 1)];
        const arch = ENEMY_ARCHETYPES[pickArch];
        const s = arch?.sprites ? arch.sprites[generateRandomNumber(0, arch.sprites.length - 1)] : null;
        const t = arch?.titles ? arch.titles[generateRandomNumber(0, arch.titles.length - 1)] : null;
        extraM.generujArchetyp(pickArch, s, t);

        const hpi = Math.max(15, Math.round(totalHp * selectedSplit[i]));
        const atki = Math.max(2, Math.round(totalAtk * selectedSplit[i]));
        extraM.hp = hpi;
        extraM.maxhp = hpi;
        extraM.atak = atki;
        extraM.isGroupScaled = true;
        extraM.rollIntent();

        this.enemies.push({
          id: i,
          monster: extraM,
          isDead: false,
        });
      }
    }

    this.selectTarget(0);
    this.render();
    if (typeof save === "function") {
      save();
    }
  }

  selectTarget(index) {
    if (index < 0 || index >= this.enemies.length) return;
    if (this.enemies[index].isDead) return;
    this.currentTargetIndex = index;
    const targetMonster = this.enemies[index].monster;
    currentMonster = targetMonster;
    if (this.enemies.length <= 1) {
      obrazki.src = targetMonster.sprite || ChooseARandomEnemie();
      updateSoloIntentUI(targetMonster);
    }
    updatefightstats(gracz, targetMonster);
    this.render();
  }

  cycleTarget() {
    const alive = this.enemies.map((e, idx) => ({ ...e, idx })).filter((e) => !e.isDead);
    if (alive.length <= 1) return;
    const currPos = alive.findIndex((e) => e.idx === this.currentTargetIndex);
    const nextPos = (currPos + 1) % alive.length;
    this.selectTarget(alive[nextPos].idx);
  }

  render() {
    if (!this.container) {
      this.container = document.querySelector("#battlefield-enemies");
    }
    if (!this.container) return;

    if (this.enemies.length <= 1) {
      this.container.innerHTML = "";
      this.container.style.display = "none";
      obrazki.style.display = "block";
      updateSoloIntentUI(this.enemies[0]?.monster || currentMonster);
      return;
    }

    this.container.style.display = "flex";
    obrazki.style.display = "none";
    document.querySelector("#solo-enemy-intent")?.classList.add("hidden");
    this.container.innerHTML = "";

    this.enemies.forEach((entry, idx) => {
      const card = document.createElement("div");
      const isTarget = idx === this.currentTargetIndex;
      card.className = `enemy-card ${isTarget ? "targeted" : ""} ${entry.isDead ? "dead" : ""}`;

      const m = entry.monster;
      if (!m.intent) {
        m.rollIntent();
      }
      const hpPercent = m.maxhp > 0 ? Math.max(0, Math.min(100, Math.round((m.hp / m.maxhp) * 100))) : 0;
      const title = m.bossExist
        ? (m.bosstype === "Ignis" ? "Ignis Kuźnik" : m.bosstype === "UFO" ? "UFO Lichwały" : "Władca Podziemi")
        : (m.title || "Wróg");

      let statusBadges = "";
      if (m.burn) {
        statusBadges += `<span class="enemy-card-status-badge burn" title="Podpalenie: ${m.burn.turns} tur">🔥${m.burn.turns}t</span>`;
      }
      if (m.poison && m.poison.stacks > 0) {
        statusBadges += `<span class="enemy-card-status-badge poison" title="Jad: ${m.poison.stacks}/${m.poison.maxStacks || 5}; ${m.poison.damagePerStack}/stos; ${m.poison.turns || 1} tur">☠${m.poison.stacks}</span>`;
      }
      if (m.affixChill) statusBadges += `<span class="enemy-card-status-badge chill" title="CHILLED: następny atak -${Math.round((m.chillReduction || .2)*100)}%">❄</span>`;
      if (m.thawing) statusBadges += `<span class="enemy-card-status-badge thaw" title="Odwilż: chwilowa odporność na Chill">💧</span>`;
      if (m.stunned) statusBadges += `<span class="enemy-card-status-badge stun" title="Ogłuszony: traci następną akcję">⚡</span>`;
      if (m.shadowMarked) statusBadges += `<span class="enemy-card-status-badge shadow" title="Wyrok: następne trafienie ignoruje pancerz">🌑</span>`;

      const intentColor = m.intent?.color || "#fed7aa";
      const intentLabel = m.intent?.label || `⚔️ ${Math.round(m.atak)}`;
      const intentDesc = m.intent?.desc || "Planowana akcja";

      card.innerHTML = `
        <div class="target-reticle">🎯 CEL</div>
        <div class="enemy-card-header">
          <div class="enemy-intent-badge" style="border-color: ${intentColor}; color: ${intentColor};">${intentLabel}</div>
          ${statusBadges ? `<div class="enemy-card-statuses">${statusBadges}</div>` : ""}
        </div>
        <div class="enemy-sprite-wrapper">
          <img src="${m.sprite || 'img/enemies/animated/orc_idle.png'}" class="enemy-card-sprite" alt="${title}" id="enemy-card-sprite-${idx}">
        </div>
        <div class="enemy-card-title" style="color:${m.archetype?.color || '#e2e8f0'}">${title} [${idx + 1}]</div>
        <div class="enemy-card-hp-container">
          <div class="enemy-card-hp-bar">
            <div class="enemy-card-hp-fill" style="width: ${hpPercent}%"></div>
          </div>
          <div class="enemy-card-hp-text">${Math.round(m.hp)}/${Math.round(m.maxhp)} HP</div>
        </div>
      `;

      const badgeEl = card.querySelector(".enemy-intent-badge");
      if (badgeEl && typeof tippy === "function") {
        const tooltipHtml = `
          <div style="font-family: 'VT323', monospace; font-size: 1.15rem; text-align: center; padding: 2px 6px;">
            <div style="color: ${intentColor}; font-weight: bold; font-size: 1.3rem;">${intentLabel}</div>
            <div style="color: #f1f5f9; margin-top: 3px;">${intentDesc}</div>
          </div>
        `;
        tippy(badgeEl, {
          content: tooltipHtml,
          allowHTML: true,
          placement: "top",
          animation: "fade",
          theme: "dark"
        });
      }

      if (!entry.isDead) {
        card.addEventListener("click", () => {
          this.selectTarget(idx);
        });
      }

      this.container.appendChild(card);
    });
  }

  checkEncounterStatus() {
    this.enemies.forEach((entry) => {
      if (entry.monster.hp <= 0 && !entry.isDead) {
        entry.isDead = true;
      }
    });

    if (this.enemies[this.currentTargetIndex]?.isDead) {
      const nextAliveIdx = this.enemies.findIndex((e) => !e.isDead);
      if (nextAliveIdx !== -1) {
        this.selectTarget(nextAliveIdx);
      }
    }
    this.render();
    return this.enemies.every((e) => e.isDead);
  }
}

window.blacksmithModal = new BlacksmithModal();
window.encounterManager = new EncounterManager();

window.addEventListener("keydown", (e) => {
  if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
  if (window.poeAutobattler?.handleKeydown?.(e)) return;

  if (e.key === "Tab") {
    e.preventDefault();
    window.encounterManager?.cycleTarget();
  } else if (e.key === "1") {
    e.preventDefault();
    gracz?.castPinnedSpell(0);
  } else if (e.key === "2") {
    e.preventDefault();
    gracz?.castPinnedSpell(1);
  } else if (e.key === "3") {
    e.preventDefault();
    gracz?.castPinnedSpell(2);
  } else if (e.key === "4") {
    e.preventDefault();
    usePotionBeltSlot(0);
  } else if (e.key === "5") {
    e.preventDefault();
    usePotionBeltSlot(1);
  } else if (e.key === " " || e.code === "Space") {
    e.preventDefault();
    gracz?.AtakMieczem();
  } else if (e.key === "b" || e.key === "B") {
    e.preventDefault();
    gracz?.AtakBlok();
  } else if (e.key === "h" || e.key === "H") {
    e.preventDefault();
    if (typeof Healpot !== "undefined" && Healpot) {
      Healpot.Heal();
    }
  } else if (e.key === "k" || e.key === "K") {
    e.preventDefault();
    if (localStorage.getItem("blacksmithUnlocked") !== "true") {
      Dialog.PokazNapisMain("Starożytna Kuźnia Ignisa jest zapieczętowana! Pokonaj bossa Ignisa (Stage 1-5).");
    } else {
      window.blacksmithModal?.toggle();
    }
  } else if (e.key === "Escape") {
    if (window.blacksmithModal?.isOpen) {
      window.blacksmithModal.close();
    }
  }
});

function handlePlayerDeath() {
  document.querySelector("#solo-enemy-intent")?.classList.add("hidden");
  document.querySelector(".gameoversound")?.play();
  setTimeout(function () {
    localStorage.clear();
    window.location.reload();
  }, 3000);
}

function handleEncounterVictory(defeatedMonster) {
  document.querySelector("#solo-enemy-intent")?.classList.add("hidden");
  gracz.bonusMana = 0;
  refillMana();
  bar.gainedxp = true;
  astrologyTree?.onEnemyDefeated();
  combatStatus?.reset();
  gracz.affixCombat = null;
  gracz.phase3Combat = null;
  Healpot.canheal = true;
  turnsbeforepotion = 0;
  Healpot.Odswiezinstancje?.();
  if (typeof encounterManager !== "undefined") {
    encounterManager.render();
  }
  handleMonsterDefeatRewards(defeatedMonster);
}

function checkEnemyDeaths() {
  let anyDied = false;
  if (typeof encounterManager !== "undefined" && encounterManager.enemies.length > 0) {
    encounterManager.enemies.forEach((entry) => {
      if (entry.monster.hp <= 0 && !entry.isDead) {
        entry.isDead = true;
        affixCombatState().kills++;
        anyDied = true;
        addGoldAfterKillingEnemy();
        bar.gainedxp = true;
        astrologyTree?.onEnemyDefeated();
      }
    });
    encounterManager.render();
  } else {
    if (currentMonster.hp <= 0 && !currentMonster.affixDeathCounted) {
      currentMonster.affixDeathCounted = true;
      affixCombatState().kills++;
      anyDied = true;
      addGoldAfterKillingEnemy();
      bar.gainedxp = true;
      astrologyTree?.onEnemyDefeated();
    }
  }
  return anyDied;
}

function resolvePlayerSwordAttack(u1, target, swordAttack) {
  if (target.intent?.type === "rogue_dodge" && !target.bossExist) {
    if (generateRandomNumber(1, 100) <= 50) {
      showCombatEffect("ZWINNY UNIK! 💨 CHYBIONO!", "status");
      spawnDamageNumber("enemy", "💨 UNIK!", "phys");
      const knifeAudio = document.querySelector("#knifeaudio");
      if (knifeAudio) {
        knifeAudio.currentTime = 0;
        knifeAudio.play()?.catch(() => {});
      }
      Dialog.PokazNapisMain(`${target.title} wykonał błyskawiczny unik!`);
      return;
    }
  }

  const b = equipmentAffixes();
  const state = affixCombatState();
  const holyMultiplier = gracz?.holyWeaponBuff ? 1.30 : 1;
  if (gracz?.holyWeaponBuff) {
    gracz.holyWeaponBuff = false;
    showCombatEffect("UŚWIĘCONY CIOS! ✨ +30% DMG", "critical");
    updateBuffsUI();
  }
  const tactical = tacticalCombatState();
  const phase3 = phase3CombatState();
  const targetWasNegative = typeof Phase3Rules === "undefined" || Phase3Rules.hasNegativeStatus(target);
  const ironCoreActive = (astrologyTree?.rank?.("ironCore") || 0) > 0;
  const momentumStacks = phase3.ironMomentum;
  const ironBreak = ironCoreActive && momentumStacks >= 3 && astrologyTree?.masteryActive?.("ironMastery");
  if (ironBreak) {
    phase3.ironMomentum = 0;
    showCombatEffect("PRZEŁAMANIE! +25% OBRAŻEŃ ⚔️", "critical");
  }
  const shadowPierce = phase3ConsumeShadowMark(target);
  const riposteMultiplier = phase3ConsumeRiposte("physical");
  const momentumMultiplier = 1 + momentumStacks * (astrologyTree?.modifiers.physicalPerMomentum || 0);
  const D = gracz.atak * mods.buffmoddmg * tactical.attackMultiplier * (1 + (b.allDamageBonus || 0)) * (1 + (b.bloodlust ? state.kills * 0.1 : 0)) * riposteMultiplier * (ironBreak ? 1.25 : 1) * momentumMultiplier * holyMultiplier * (astrologyTree?.modifiers.physicalDamageMultiplier || 1) * (target.affixChill ? (astrologyTree?.modifiers.frostPhysicalMultiplier || 1) : 1);
  const enchantment = swordAttack?.enchantment ?? getEquippedSwordEnchantment();
  const isCharged = swordAttack?.charged ?? false;
  const gauntlet = getEquippedGauntlet();
  const equippedSword = getEquippedSword();
  const enchantMultiplier = 1 + ((gauntlet?.enchantBonusPercent ?? 0) / 100);
  let normalDamage = D;
  let isCritical = false;

  if (isCharged && enchantment && ["starforged", "emberbrand", "viperfang"].includes(enchantment.id)) {
    if (enchantment.id === "starforged") {
      const bonusCritMult = gauntlet?.affix?.critDamageBonus ?? 0;
      const celestialMult = 2.2 + bonusCritMult + (astrologyTree?.modifiers.criticalDamageBonus || 0);
      normalDamage = Math.round(D * celestialMult * enchantMultiplier);
      isCritical = true;
      Dialog.PokazNapisMain("CELESTIAL SLASH!");
      showCombatEffect(`CELESTIAL SLASH ×${celestialMult.toFixed(1)}!`, "critical");
      restartAnimation(document.querySelector("#AtakMieczem"), "sword-critical");
      restartAnimation(obrazki, "enemy-critical-hit");
    } else if (enchantment.id === "emberbrand") {
      normalDamage = Math.round(D * 1.5 * enchantMultiplier);
      const magicMult = astrologyTree?.modifiers.magicDamageMultiplier ?? 1;
      const burnBonus = (1 + (gauntlet?.affix?.burnBonus ?? 0)) * (1 + (b.burnDamageBonus || 0)) * (isCharged ? 1 + (b.chargedDmgBonus || 0) : 1);
      const extraBurnTurns = gauntlet?.affix?.extraBurnTurns ?? 0;
      const burnDmg = Math.max(1, Math.round(D * 0.35 * magicMult * enchantMultiplier * burnBonus));
      combatStatus?.applyBurn(burnDmg, extraBurnTurns);
      Dialog.PokazNapisMain("FLAME WAVE!");
      showCombatEffect(`FLAME WAVE! 🔥${burnDmg}`, "enchant");
      restartAnimation(document.querySelector("#AtakMieczem"), "sword-critical");
      restartAnimation(obrazki, "enemy-critical-hit");
    } else if (enchantment.id === "viperfang") {
      const poisonBonus = 1 + (gauntlet?.affix?.poisonBonus ?? 0);
      const poisonStacks = combatStatus?.poison.stacks ?? 0;
      if (poisonStacks > 0) {
        const burstFromPoison = combatStatus.consumePoison(Math.round(D * 0.6 * enchantMultiplier * poisonBonus));
        normalDamage = Math.round(D + burstFromPoison);
        Dialog.PokazNapisMain("VENOM BURST!");
        showCombatEffect(`VENOM BURST ${normalDamage}!`, "status");
      } else {
        normalDamage = Math.round(D * 1.5 * enchantMultiplier);
        const maxStacks = typeof Phase3Rules !== "undefined" ? Phase3Rules.poisonLimit(astrologyTree, gauntlet) : (gauntlet?.affix?.maxPoisonStacks || 5);
        const pDmg = Math.max(1, Math.round(D * 0.15 * enchantMultiplier * poisonBonus));
        combatStatus?.addPoison(pDmg, maxStacks, target, "Viper Fang", 2, true);
        Dialog.PokazNapisMain("VENOM STRIKE!");
        showCombatEffect("VENOM STRIKE +2", "status");
      }
      restartAnimation(document.querySelector("#AtakMieczem"), "sword-critical");
      restartAnimation(obrazki, "enemy-critical-hit");
    }
  } else {
    let critChance = (astrologyTree?.modifiers.criticalChance ?? 0) + (b.critChance || 0);
    critChance += tactical.critChance;
    let critMultiplier = 2.0 + (b.critDamageBonus || 0) + (astrologyTree?.modifiers.criticalDamageBonus || 0);

    if (enchantment?.id === "starforged") {
      critChance += 10;
      critMultiplier += 0.5;
    }
    if (gauntlet?.affix?.critDamageBonus) {
      critMultiplier += gauntlet.affix.critDamageBonus;
    }

    isCritical = generateRandomNumber(1, 100) <= critChance;
    normalDamage = Math.round(D * (isCritical ? critMultiplier : 1));
    if (isCritical && targetWasNegative) normalDamage = Math.round(normalDamage * (astrologyTree?.modifiers.weakCritMultiplier || 1));

    if (enchantment?.id === "emberbrand") {
      const magicMult = astrologyTree?.modifiers.magicDamageMultiplier ?? 1;
      const burnBonus = (1 + (gauntlet?.affix?.burnBonus ?? 0)) * (1 + (b.burnDamageBonus || 0)) * (isCharged ? 1 + (b.chargedDmgBonus || 0) : 1);
      const extraBurnTurns = gauntlet?.affix?.extraBurnTurns ?? 0;
      const burnDmg = Math.max(1, Math.round(D * 0.25 * magicMult * enchantMultiplier * burnBonus));
      combatStatus?.applyBurn(burnDmg, extraBurnTurns);
      if (!isCritical) {
        showCombatEffect(`PODPALENIE 🔥${burnDmg}`, "enchant");
      }
    } else if (enchantment?.id === "viperfang") {
      const poisonBonus = 1 + (gauntlet?.affix?.poisonBonus ?? 0);
      const maxStacks = typeof Phase3Rules !== "undefined" ? Phase3Rules.poisonLimit(astrologyTree, gauntlet) : (gauntlet?.affix?.maxPoisonStacks || 5);
      const poisonDmg = Math.max(1, Math.round(D * 0.15 * enchantMultiplier * poisonBonus));
      combatStatus?.addPoison(poisonDmg, maxStacks);
      if (!isCritical) {
        showCombatEffect(`POISON ☠ (${combatStatus.poison.stacks}/${maxStacks})`, "status");
      }
    }

    if (isCritical) {
      Dialog.PokazNapisMain(`STARSTRIKE ×${critMultiplier.toFixed(1)}!`);
      showCriticalEffect(critMultiplier);
    } else {
      playSwordHit();
    }
  }

  if (isCharged) normalDamage *= (1 + (b.chargedDmgBonus || 0)) * (astrologyTree?.modifiers.chargedDamageMultiplier || 1);
  normalDamage += b.flatFireDmg || 0;
  normalDamage = Math.round(normalDamage);
  if (target.archetype?.armorReduction && !shadowPierce) {
    let reduction = target.archetype.armorReduction;
    reduction *= Math.max(0, 1 - Math.min(.95, (b.armorPierce || 0) + (astrologyTree?.modifiers.armorPierce || 0)));
    if (generateRandomNumber(1, 100) <= (b.fullPierceChance || 0)) reduction = 0;
    normalDamage = Math.max(1, Math.round(normalDamage * (1 - reduction)));
    showCombatEffect(`PANCERZ! -${Math.round(reduction * 100)}% 🛡️`, "status");
  }

  if (target.intent?.type === "tank_block" && !target.bossExist) {
    normalDamage = Math.max(1, Math.round(normalDamage * 0.50));
    showCombatEffect("BLOK CIERNI! -50% 🛡️", "status");
    const thornsDmg = Math.max(4, Math.round(target.atak * 0.40));
    const oldPlHp = gracz.hp;
    affixPlayerDamage(thornsDmg);
    spawnDamageNumber("player", `💥 CIERNIE -${thornsDmg}`, "crit");
    showCombatEffect(`CIERNIOWA ZEMSTA! 🛡️ -${thornsDmg} HP`, "status");
    const clashAudio = document.querySelector("#knifeaudio");
    if (clashAudio) {
      clashAudio.currentTime = 0;
      clashAudio.play()?.catch(() => {});
    }
    animateValue(FirstHP, oldPlHp, gracz.hp, 200);
    red(FirstHP);
    if (gracz.hp <= 0) {
      handlePlayerDeath();
      return;
    }
  }

  if (b.doubleStrikeChance && generateRandomNumber(1, 100) <= b.doubleStrikeChance) {
    const extraStrike = Math.round(normalDamage * 0.6);
    showCombatEffect("PODWÓJNE CIĘCIE! ⚡", "critical");
    spawnDamageNumber("enemy", extraStrike, "phys");
    normalDamage += extraStrike;
  }

  if (!target.bossExist && b.executeThreshold) {
    if (target.hp > 0 && target.hp <= target.maxhp * b.executeThreshold) {
      normalDamage = target.hp;
      showCombatEffect("KATASTROFALNA ZAGŁADA! 💀", "critical");
      spawnDamageNumber("enemy", "💀 EGZEKUCJA", "crit");
    }
  }

  spawnDamageNumber("enemy", normalDamage, (isCritical || isCharged) ? "crit" : "phys");

  const actualDamage = Math.min(target.hp, normalDamage);
  const targetHp = Math.max(0, Math.round(target.hp - normalDamage));
  animateValue(SecondHP, target.hp, targetHp, 200);
  target.hp = targetHp;
  if (tactical.venomHits > 0 && target.hp > 0) {
    const poisonDmg = Math.max(2, Math.round(gracz.atak * 0.12));
    combatStatus.addPoison(poisonDmg, 5, target);
    target.tacticalWeakenTurns = Math.max(target.tacticalWeakenTurns || 0, 3);
    tactical.venomHits--;
    showCombatEffect(`WILCZY JAD! ☠️ (${tactical.venomHits} ciosy)`, "status");
  }
  affixOnHit(target, actualDamage);
  phase3ApplyPlayerHitStatuses(target, actualDamage, "physical", isCritical, isCharged);
  phase3ApplyShadowMark(target, isCritical);
  if (ironCoreActive) {
    phase3.ironMomentum = Math.min(3, phase3.ironMomentum + 1);
    if (phase3.ironMomentum === 3 && astrologyTree?.masteryActive?.("ironMastery")) showCombatEffect("IMPET 3/3 — PRZEŁAMANIE GOTOWE ⚔️", "enchant");
    if (typeof updateBuffsUI === "function") updateBuffsUI();
  }
  if (enchantment?.id === "soul_harvest" && generateRandomNumber(1, 100) <= 20) {
    affixHeal(actualDamage * .15 * (1 + (gauntlet?.enchantBonusPercent || 0) / 100));
    showCombatEffect("ŻNIWO DUSZ!", "heal");
  }
  red(SecondHP);
  const targetCardImg = typeof encounterManager !== "undefined"
    ? document.querySelector(`#enemy-card-sprite-${encounterManager.currentTargetIndex}`)
    : null;
  target.playHurtAnimation?.(targetCardImg);
}

function resolvePlayerMagicAttack(u1, target, dmg) {
  if (target.intent?.type === "rogue_dodge" && !target.bossExist) {
    if (generateRandomNumber(1, 100) <= 50) {
      showCombatEffect("ZWINNY UNIK! 💨 CHYBIONO!", "status");
      spawnDamageNumber("enemy", "💨 UNIK!", "magic");
      const knifeAudio = document.querySelector("#knifeaudio");
      if (knifeAudio) {
        knifeAudio.currentTime = 0;
        knifeAudio.play()?.catch(() => {});
      }
      Dialog.PokazNapisMain(`${target.title} wymanewrował zaklęcie!`);
      return;
    }
  }

  const targetWasNegative = typeof Phase3Rules === "undefined" || Phase3Rules.hasNegativeStatus(target);
  phase3ConsumeShadowMark(target);
  dmg = phase3PrepareMagicDamage(dmg);
  let magicDamage = Math.round(dmg);
  const wasChilled = Boolean(target.affixChill);
  const magicCrit = magicDamage > 0 && generateRandomNumber(1, 100) <= ((equipmentAffixes().critChance || 0) + (astrologyTree?.modifiers.criticalChance || 0));
  if (magicCrit) magicDamage = Math.round(magicDamage * (2 + (astrologyTree?.modifiers.criticalDamageBonus || 0)));
  if (wasChilled) magicDamage = Math.round(magicDamage * (astrologyTree?.modifiers.frostMagicMultiplier || 1));
  if (target.burn && gracz.lastSpellId === "Kula Ognia") magicDamage = Math.round(magicDamage * (astrologyTree?.modifiers.fireAgainstBurningMultiplier || 1));
  if (magicCrit && targetWasNegative) magicDamage = Math.round(magicDamage * (astrologyTree?.modifiers.weakCritMultiplier || 1));
  if (target.intent?.type === "tank_block" && !target.bossExist) {
    magicDamage = Math.max(1, Math.round(magicDamage * 0.60));
    showCombatEffect("TARCZA OCHRONNA! -40% 🛡️", "status");
  }

  if (magicDamage > 0) {
    const actualDamage = Math.min(target.hp, magicDamage);
    const targetHp = Math.max(0, Math.round(target.hp - magicDamage));
    animateValue(SecondHP, target.hp, targetHp, 200);
    target.hp = targetHp;
    affixOnHit(target, actualDamage, true);
    phase3ApplyPlayerHitStatuses(target, actualDamage, "magic", magicCrit, Boolean(getEquippedStaffEnchantment()));
    phase3ApplyShadowMark(target, magicCrit);
    phase3ResolveStaffEnchant(target, Math.round(dmg));
    showCombatEffect(`${magicCrit ? "KRYTYK CZARU" : "MAGIA"} ${magicDamage}`, magicCrit ? "critical" : "enchant");
    spawnDamageNumber("enemy", magicDamage, magicCrit ? "crit" : "magic");
    restartAnimation(obrazki, "enemy-hit");
    red(SecondHP);
    const targetCardImg = typeof encounterManager !== "undefined"
      ? document.querySelector(`#enemy-card-sprite-${encounterManager.currentTargetIndex}`)
      : null;
    target.playHurtAnimation?.(targetCardImg);
  }
}

function resolvePlayerMagicAoe(u1, target, dmg) {
  const targetWasNegative = typeof Phase3Rules === "undefined" || Phase3Rules.hasNegativeStatus(target);
  phase3ConsumeShadowMark(target);
  dmg = phase3PrepareMagicDamage(dmg);
  const originalDmg = Math.round(dmg);
  const spellCrit = generateRandomNumber(1, 100) <= ((equipmentAffixes().critChance || 0) + (astrologyTree?.modifiers.criticalChance || 0));
  const critMultiplier = spellCrit ? 2 + (astrologyTree?.modifiers.criticalDamageBonus || 0) : 1;
  const aoeBaseDamage = Math.round(dmg * critMultiplier);
  let primaryDmg = aoeBaseDamage;
  if (target.affixChill) primaryDmg = Math.round(primaryDmg * (astrologyTree?.modifiers.frostMagicMultiplier || 1));
  if (target.burn && gracz.lastSpellId === "Kula Ognia") primaryDmg = Math.round(primaryDmg * (astrologyTree?.modifiers.fireAgainstBurningMultiplier || 1));
  if (spellCrit && targetWasNegative) primaryDmg = Math.round(primaryDmg * (astrologyTree?.modifiers.weakCritMultiplier || 1));
  if (primaryDmg > 0) {
    const actualDamage = Math.min(target.hp, primaryDmg);
    const targetHp = Math.max(0, Math.round(target.hp - primaryDmg));
    animateValue(SecondHP, target.hp, targetHp, 200);
    target.hp = targetHp;
    affixOnHit(target, actualDamage, true);
    phase3ApplyPlayerHitStatuses(target, actualDamage, "magic", spellCrit, Boolean(getEquippedStaffEnchantment()));
    phase3ApplyShadowMark(target, spellCrit);
    phase3ResolveStaffEnchant(target, originalDmg);
    showCombatEffect(`SPLASH AOE! 🌊 ${primaryDmg}`, "enchant");
    spawnDamageNumber("enemy", primaryDmg, "magic");
    restartAnimation(obrazki, "enemy-hit");
    red(SecondHP);
  }

  if (aoeBaseDamage > 0 && typeof encounterManager !== "undefined" && encounterManager.enemies.length > 1) {
    encounterManager.aliveEnemies.forEach((entry) => {
      if (entry.monster !== target && !entry.isDead && entry.monster.hp > 0) {
        const otherWasNegative = typeof Phase3Rules === "undefined" || Phase3Rules.hasNegativeStatus(entry.monster);
        phase3ConsumeShadowMark(entry.monster);
        let splashDmg = aoeBaseDamage;
        if (entry.monster.affixChill) splashDmg = Math.round(splashDmg * (astrologyTree?.modifiers.frostMagicMultiplier || 1));
        if (entry.monster.burn && gracz.lastSpellId === "Kula Ognia") splashDmg = Math.round(splashDmg * (astrologyTree?.modifiers.fireAgainstBurningMultiplier || 1));
        if (spellCrit && otherWasNegative) splashDmg = Math.round(splashDmg * (astrologyTree?.modifiers.weakCritMultiplier || 1));
        splashDmg = Math.max(1, Math.round(splashDmg * .70));
        const actualDamage = Math.min(entry.monster.hp, splashDmg);
        const otherHp = Math.max(0, Math.round(entry.monster.hp - splashDmg));
        entry.monster.hp = otherHp;
        affixOnHit(entry.monster, actualDamage, true);
        phase3ApplyPlayerHitStatuses(entry.monster, actualDamage, "magic", spellCrit, Boolean(getEquippedStaffEnchantment()));
        phase3ApplyShadowMark(entry.monster, spellCrit);
        spawnDamageNumber("enemy", splashDmg, "magic");
        // Death rewards are centralized in checkEnemyDeaths().
      }
    });
    encounterManager.render();
  }
}

function walka(u1, u2, type, dmg, swordAttack) {
  if (dungeonPathManager?.isChoosing) return;
  if (treasureChestModal?.isOpen) return;
  if (isCombatResolving) return;
  phase3ApplyDividendBarrier();
  const phase3Action = phase3CombatState();
  phase3Action.actionId++;
  if (type !== "normal" && phase3Action.ironMomentum > 0) {
    phase3Action.ironMomentum--;
    showCombatEffect(`IMPET SŁABNIE: ${phase3Action.ironMomentum}/3 ⚔️`, "status");
    if (typeof updateBuffsUI === "function") updateBuffsUI();
  }

  const currentEncounter = typeof encounterManager !== "undefined" ? encounterManager : null;
  const target = u2 || (currentEncounter ? currentEncounter.currentTarget : currentMonster);

  fightgrid[0].style.opacity = "1";
  fightgrid[1].style.opacity = "1";

  // 1. Tick player burn if any at beginning of round
  if (combatStatus) {
    combatStatus.tickPlayer();
    if (gracz.hp <= 0) {
      handlePlayerDeath();
      return;
    }
  }

  // 2. Resolve player action
  switch (type) {
    case "block": {
      gracz.isBlockingThisRound = true;
      const shieldAudio = document.querySelector("#shieldblockaudio");
      if (shieldAudio) {
        shieldAudio.currentTime = 0;
        shieldAudio.play()?.catch(() => {});
      } else {
        document.querySelector(".swordsound")?.play();
      }
      showCombatEffect("POSTAWA OBRONNA! 🛡️", "status");
      Dialog.PokazNapisMain("Przyjęto postawę obronną!");
      const blockIcon = document.querySelector("#AtakBlok");
      if (blockIcon) restartAnimation(blockIcon, "sword-critical");
      break;
    }
    case "normal": {
      resolvePlayerSwordAttack(u1, target, swordAttack);
      break;
    }
    case "magic": {
      resolvePlayerMagicAttack(u1, target, dmg);
      break;
    }
    case "magic_aoe": {
      resolvePlayerMagicAoe(u1, target, dmg);
      break;
    }
  }

  updatefightstats(u1, target);
  checkEnemyDeaths();

  const isEncounterOver = currentEncounter ? currentEncounter.checkEncounterStatus() : (target.hp <= 0);

  if (isEncounterOver) {
    isCombatResolving = false;
    gracz.isBlockingThisRound = false;
    handleEncounterVictory(target);
    return;
  }

  const tacticalAfterAction = tacticalCombatState();
  if (type !== "potion" && tacticalAfterAction.extraTurnCharges > 0) {
    tacticalAfterAction.extraTurnCharges--;
    isCombatResolving = false;
    showCombatEffect("KLEPSYDRA PUSTKI: BRAK KONTRY! ⌛", "critical");
    Dialog.PokazNapisMain("Czas zamarł — możesz wykonać kolejną akcję!");
    if (typeof updateBuffsUI === "function") updateBuffsUI();
    save();
    return;
  }

  // 3. Enemies counter-attack after a 350ms delay
  isCombatResolving = true;

  setTimeout(() => {
    // Tick enemy DoT
    if (combatStatus) {
      combatStatus.tick();
      checkEnemyDeaths();
      if (currentEncounter ? currentEncounter.checkEncounterStatus() : target.hp <= 0) {
        isCombatResolving = false;
        gracz.isBlockingThisRound = false;
        handleEncounterVictory(target);
        return;
      }
    }

    // Counter-attacks from all alive enemies
    const aliveEntries = currentEncounter ? currentEncounter.aliveEnemies : [{ id: 0, monster: target, isDead: target.hp <= 0 }];

    let blockMitigationPercent = 0;
    if (gracz.isBlockingThisRound) {
      const shield = (typeof wearingarray !== "undefined" && wearingarray[4]?.hasitem) ? wearingarray[4].item : null;
const shieldBonus = (shield?.blockBonus ?? 0) + (equipmentAffixes().extraBlock || 0);
      blockMitigationPercent = Math.min(95, 50 + shieldBonus);
      const shieldAudio = document.querySelector("#shieldblockaudio");
      if (shieldAudio) {
        shieldAudio.currentTime = 0;
        shieldAudio.play()?.catch(() => {});
      }
      showCombatEffect(`BLOK TARCZĄ! -${blockMitigationPercent}% 🛡️`, "critical");
    }

    const performSingleEnemyAttack = (entry) => {
      if (entry.isDead || entry.monster.hp <= 0) return;
      const enemy = entry.monster;
      const cardImg = document.querySelector(`#enemy-card-sprite-${entry.id}`);
      const intent = enemy.intent || enemy.rollIntent();

      if (enemy.stunned) {
        enemy.stunned = false;
        enemy.stunImmuneUntilAction = true;
        showCombatEffect(`${enemy.title} TRACI AKCJĘ — OGŁUSZENIE! ⚡`, "critical");
        spawnDamageNumber("enemy", "⚡ OGŁUSZONY", "magic");
        phase3StatusRefresh(enemy);
        return;
      }
      enemy.thawing = false;
      if (enemy.stunImmuneUntilAction) enemy.stunImmuneUntilAction = false;

      console.log(
        `%c[ENEMY ATTACK] ⚔️ "${enemy.title}" wykonuje akcję: "${intent?.label || intent?.type}" | Dźwięk bazowy potwora: ${enemy.dzwiek?.src || enemy.dzwiek?.currentSrc || "brak"}`,
        "color: #f97316; font-weight: bold; font-size: 12px;"
      );

      if (intent.type === "mage_heal") {
        const healAmt = intent.healAmount || Math.max(25, Math.round(enemy.maxhp * 0.30));
        enemy.hp = Math.min(enemy.maxhp, enemy.hp + healAmt);
        enemy.potionCount = Math.max(0, (enemy.potionCount || 1) - 1);
        showCombatEffect(`ELIKSIR ODNOWY! 🧪 +${healAmt} HP`, "heal");
        spawnDamageNumber("enemy", `+${healAmt} 💖`, "heal");
        const potionAudio = document.querySelector("#potionaudio");
        if (potionAudio) {
          console.log(`%c[ENEMY SFX] 🧪 Dźwięk mikstury (#potionaudio): ${potionAudio.src || potionAudio.currentSrc}`, "color: #10b981;");
          potionAudio.currentTime = 0;
          potionAudio.play()?.catch(() => {});
        }
        Dialog.PokazNapisMain(`${enemy.title} wypił Eliksir Odnowy (+${healAmt} HP)!`);
        enemy.playAttackAnimation(cardImg);
        if (currentEncounter) currentEncounter.render();
        updatefightstats(gracz, currentEncounter ? currentEncounter.currentTarget : enemy);
        return;
      }

      const b = equipmentAffixes();
      if (generateRandomNumber(1, 100) <= (b.dodgeChance || 0)) {
        showCombatEffect("UNIK!", "critical");
        return;
      }
      const tactical = tacticalCombatState();
      const tacticalPerfectBlock = tactical.perfectBlockHits > 0;
      const perfectBlock = tacticalPerfectBlock || (gracz.isBlockingThisRound && generateRandomNumber(1, 100) <= (b.perfectBlockBonus || 0));
      if (perfectBlock) {
        if (tacticalPerfectBlock) tactical.perfectBlockHits--;
        affixBlockEffects(enemy, enemy.atak, b);
        enemy.affixChill = false;
        showCombatEffect(tacticalPerfectBlock ? "KAMIENNA SKÓRA: PERFECT BLOCK! 0 DMG 🪨" : "PERFECT BLOCK! 0 DMG", "critical");
        if (typeof updateBuffsUI === "function") updateBuffsUI();
        return;
      }
      if (enemy.bossExist) {
        enemy.bossSpecialAtk(enemy.bossVariant || enemy.bosstype);
      }
      enemy.playAttackAnimation(cardImg);
      playEnemyAttack();

      let enemyDamageMultiplier = 1;
      let attackName = enemy.title || "Atak Wroga";
      let isEnemyCrit = false;
      let isEnemyMagic = false;

      if (enemy.bossExist) {
        if (intent.type === "boss_burn") {
          attackName = `${enemy.title} [PŁYNNA LAWA] 🔥`;
          isEnemyMagic = true;
          enemyDamageMultiplier = 1.15;
          showCombatEffect("PŁYNNA LAWA! 🔥", "enchant");
          combatStatus?.applyPlayerBurn(Math.max(4, Math.round(enemy.atak * 0.30)), 3, enemy);
          const fireAudio = document.querySelector("#fireboltaudio");
          console.log(`%c[ENEMY SFX] 🔥 Dźwięk żaru (#fireboltaudio): ${fireAudio?.src || fireAudio?.currentSrc}`, "color: #ef4444;");
          fireAudio?.play();
        } else if (intent.type === "boss_defend") {
          attackName = `${enemy.title} [KOŚCIANA OSŁONA] 🛡️`;
          enemyDamageMultiplier = 0.70;
          showCombatEffect("OSŁONA KOŚCI! 💀🛡️", "status");
        } else if (intent.type === "boss_buff") {
          attackName = `${enemy.title} [CAŁUN CIENIA] 🦇`;
          enemyDamageMultiplier = 0.75;
          showCombatEffect("CAŁUN CIENIA! 🌑🦇", "status");
        } else if (intent.type === "boss_heavy") {
          attackName = `${enemy.title} [POTĘŻNE UDERZENIE!] 🔨`;
          isEnemyCrit = true;
          enemyDamageMultiplier = 1.35;
          showCombatEffect("MIAŻDŻĄCY CIOS! 🔨💥", "critical");
          const chopAudio = document.querySelector("#chopaudio");
          if (chopAudio) {
            console.log(`%c[ENEMY SFX] 🔨 Dźwięk uderzenia bossa (#chopaudio): ${chopAudio.src || chopAudio.currentSrc}`, "color: #f59e0b;");
            chopAudio.currentTime = 0;
            chopAudio.play()?.catch(() => {});
          }
        } else if (intent.type === "boss_beam") {
          attackName = "Wiązka Śmierci UFO 👽";
          isEnemyMagic = true;
          enemyDamageMultiplier = 1.40;
          showCombatEffect("PROMIEŃ ŚMIERCI! 👽💥", "critical");
          const splashAudio = document.querySelector("#SplashAudio");
          console.log(`%c[ENEMY SFX] 👽 Dźwięk lasera UFO (#SplashAudio): ${splashAudio?.src || splashAudio?.currentSrc}`, "color: #8b5cf6;");
          splashAudio?.play();
        }
      } else if (enemy.archetype) {
        const arch = enemy.archetype;
        if (intent.type === "tank_block") {
          attackName = "Cierniowe Pchnięcie Tarczą 🛡️";
          enemyDamageMultiplier = 0.65;
          showCombatEffect("PCHNIĘCIE TARCZĄ! 🛡️", "status");
          const shieldAudio = document.querySelector("#shieldblockaudio") || document.querySelector("#knifeaudio");
          if (shieldAudio) {
            console.log(`%c[ENEMY SFX] 🛡️ Dźwięk tarczy tanka: ${shieldAudio.src || shieldAudio.currentSrc}`, "color: #3b82f6;");
            shieldAudio.currentTime = 0;
            shieldAudio.play()?.catch(() => {});
          }
        } else if (intent.type === "mage_burn") {
          isEnemyMagic = true;
          attackName = "Płomienny Pocisk 🔥";
          enemyDamageMultiplier = 1.15;
          showCombatEffect("PŁOMIENNA POŻOGA! 🔥", "enchant");
          const burnDmg = intent.burnDamage || Math.max(3, Math.round(enemy.atak * 0.25));
          combatStatus?.applyPlayerBurn(burnDmg, 3, enemy);
          const fireAudio = document.querySelector("#fireboltaudio");
          console.log(`%c[ENEMY SFX] 🔥 Dźwięk ognia maga (#fireboltaudio): ${fireAudio?.src || fireAudio?.currentSrc}`, "color: #ef4444;");
          fireAudio?.play();
        } else if (intent.type === "berserk_frenzy") {
          if (!enemy.isEnraged) {
            enemy.isEnraged = true;
          }
          isEnemyCrit = true;
          enemyDamageMultiplier = (arch.enrageMultiplier ?? 1.35);
          attackName = `${enemy.title} [DZIKI SZAŁ!] 💢`;
          showCombatEffect("DZIKI SZAŁ! 💢", "critical");
          const chopAudio = document.querySelector("#chopaudio");
          if (chopAudio) {
            console.log(`%c[ENEMY SFX] 💢 Dźwięk szału berserkera (#chopaudio): ${chopAudio.src || chopAudio.currentSrc}`, "color: #f59e0b;");
            chopAudio.currentTime = 0;
            chopAudio.play()?.catch(() => {});
          }
        } else if (intent.type === "berserk_heavy") {
          enemyDamageMultiplier = 1.25;
          attackName = "Rozpłatanie Toporem 🪓";
          showCombatEffect("POTĘŻNY ZAMACH! 🪓", "critical");
          const chopAudio = document.querySelector("#chopaudio");
          if (chopAudio) {
            console.log(`%c[ENEMY SFX] 🪓 Dźwięk topora (#chopaudio): ${chopAudio.src || chopAudio.currentSrc}`, "color: #f59e0b;");
            chopAudio.currentTime = 0;
            chopAudio.play()?.catch(() => {});
          }
        } else if (intent.type === "rogue_crit") {
          isEnemyCrit = true;
          enemyDamageMultiplier = (arch.critMultiplier ?? 1.50);
          showCombatEffect("KRYTYK Z CIENIA! 🗡️💥", "critical");
          attackName = "Cios w Plecy [KRYTYK!] 🗡️";
          const bloodAudio = document.querySelector("#BloodSound");
          console.log(`%c[ENEMY SFX] 🩸 Dźwięk krwi (#BloodSound): ${bloodAudio?.src || bloodAudio?.currentSrc}`, "color: #dc2626;");
          bloodAudio?.play();
          const knifeAudio = document.querySelector("#knifeaudio");
          if (knifeAudio) {
            console.log(`%c[ENEMY SFX] 🗡️ Dźwięk sztyletu (#knifeaudio): ${knifeAudio.src || knifeAudio.currentSrc}`, "color: #ec4899;");
            knifeAudio.currentTime = 0;
            knifeAudio.play()?.catch(() => {});
          }
        } else if (intent.type === "rogue_dodge") {
          attackName = "Szybkie Pchnięcie ze Zwinności 💨";
          enemyDamageMultiplier = 0.80;
          const knifeAudio = document.querySelector("#knifeaudio");
          if (knifeAudio) {
            console.log(`%c[ENEMY SFX] 💨 Dźwięk pchnięcia (#knifeaudio): ${knifeAudio.src || knifeAudio.currentSrc}`, "color: #ec4899;");
            knifeAudio.currentTime = 0;
            knifeAudio.play()?.catch(() => {});
          }
        } else if (intent.type === "elite_crush") {
          attackName = "Miażdżące Tąpnięcie Behemota! 👑";
          enemyDamageMultiplier = arch.crushMultiplier;
          showCombatEffect("TĄPNIĘCIE BEHEMOTA! 👑💥", "critical");
        } else if (arch.id === "mage") {
          isEnemyMagic = true;
          attackName = "Pocisk Mroku 🔮";
          showCombatEffect("MAGIA MROKU! 🔮", "enchant");
        }
      }

      Dialog.PokazNapisMain(attackName);

      let incomingDamage = Math.round(
        enemy.atak *
        enemyDamageMultiplier * (enemy.affixChill ? 1 - (enemy.chillReduction || .2) : 1) * (enemy.tacticalWeakenTurns > 0 ? 1 - (tactical.venomWeaken || .15) : 1) * (enemy.stunWeaken ? .8 : 1) *
        (enemy.poison?.stacks >= (enemy.poison?.maxStacks || 5) ? Math.max(.25, 1 - (astrologyTree?.rank?.("venomWeaken") || 0) * .006) : 1) *
        (astrologyTree?.modifiers.damageTakenMultiplier ?? 1)
      );

      enemy.affixChill = false;
      enemy.chillReduction = 0;
      enemy.stunWeaken = false;
      const beforeBlock = incomingDamage;
      if (blockMitigationPercent > 0) {
        incomingDamage = Math.max(0, Math.round(incomingDamage * (1 - blockMitigationPercent / 100)));
        const blockedDmg = beforeBlock - incomingDamage;
        affixBlockEffects(enemy, blockedDmg, b);
        spawnDamageNumber("player", "🛡️ ZABLOKOWANO " + blockedDmg + " DMG (Otrzymano: " + incomingDamage + ")", "crit");
      }
      if (b.reflectDmg) enemy.hp = Math.max(0, enemy.hp - Math.round(beforeBlock * b.reflectDmg));

      const dmgType = isEnemyCrit ? "crit" : isEnemyMagic ? "magic" : "phys";
      const oldPlayerHp = gracz.hp;
      incomingDamage = affixPlayerDamage(incomingDamage, isEnemyMagic);
      if (tactical.reflectTurns > 0 && incomingDamage > 0) {
        const reflected = Math.round(incomingDamage * (tactical.reflectMultiplier || .5));
        enemy.hp = Math.max(0, enemy.hp - reflected);
        spawnDamageNumber("enemy", `🪞 -${reflected}`, "magic");
        showCombatEffect(`LUSTRO ODBIJA ${reflected} DMG!`, "enchant");
      }
      if (blockMitigationPercent <= 0) spawnDamageNumber("player", incomingDamage, dmgType);
      animateValue(FirstHP, oldPlayerHp, gracz.hp, 200);
      red(FirstHP);
    };

    const finalizeCombatRound = () => {
      // Drinking a potion consumes the round, but its freshly applied duration
      // starts with the next player action rather than expiring immediately.
      affixEndRound(type === "potion");
      checkEnemyDeaths();
      // All surviving enemies roll their intent for next turn!
      aliveEntries.forEach((entry) => {
        if (!entry.isDead && entry.monster.hp > 0) {
          entry.monster.rollIntent();
        }
      });

      gracz.isBlockingThisRound = false;
      isCombatResolving = false;
      if (currentEncounter && currentEncounter.enemies.length > 1) {
        currentEncounter.render();
      } else {
        updateSoloIntentUI(currentEncounter ? currentEncounter.currentTarget : target);
      }
      updatefightstats(gracz, currentEncounter ? currentEncounter.currentTarget : target);

      if (gracz.hp <= 0) {
        handlePlayerDeath();
      } else if (currentEncounter ? currentEncounter.checkEncounterStatus() : target.hp <= 0) {
        handleEncounterVictory(target);
      }
      save();
    };

    let enemyIndex = 0;
    const processNextEnemy = () => {
      if (enemyIndex >= aliveEntries.length) {
        finalizeCombatRound();
        return;
      }
      const entry = aliveEntries[enemyIndex];
      enemyIndex++;

      if (entry.isDead || entry.monster.hp <= 0) {
        processNextEnemy();
        return;
      }

      performSingleEnemyAttack(entry);

      if (gracz.hp <= 0) {
        finalizeCombatRound();
        return;
      }

      const hasMoreAlive = aliveEntries.slice(enemyIndex).some((e) => !e.isDead && e.monster.hp > 0);
      if (hasMoreAlive) {
        setTimeout(processNextEnemy, 550);
      } else {
        setTimeout(finalizeCombatRound, 300);
      }
    };

    processNextEnemy();
  }, 350);
}
let ftime = false;
let ftimeeq = false;
function updatefightstats(u1, u2) {
    if (typeof updateBuffsUI === "function") updateBuffsUI();
  obrazki.classList.toggle("is-boss", Boolean(u2?.bossExist));
  //Updates stats in the fight
  const playerMaxHp = liczmaxhp();
  if (u1 && u1.hp > playerMaxHp) {
    u1.hp = playerMaxHp;
  }
  if (u2) {
    if (!u2.maxhp || u2.maxhp < u2.hp) {
      u2.maxhp = Math.round(u2.hp);
    }
  }
  const enemyMaxHp = Math.max(Math.round(u2?.maxhp || 0), Math.round(u2?.hp || 0));
  FirstHP.innerHTML = `HP: ${Math.round(u1.hp)} / ${playerMaxHp}`;
  SecondHP.innerHTML = `HP: ${Math.round(u2.hp)} / ${enemyMaxHp}`;
  FirstATK.innerHTML = `Atak:${Math.round(u1.atak * mods.buffmoddmg)}`;
  SecondATK.innerHTML = `Atak:${Math.round(u2.atak)}`;

  const soloIntentEl = document.querySelector("#solo-enemy-intent");
  if (soloIntentEl) {
    if (typeof encounterManager !== "undefined" && encounterManager.enemies && encounterManager.enemies.length > 1) {
      soloIntentEl.classList.add("hidden");
    } else if (u2 && u2.hp > 0) {
      updateSoloIntentUI(u2);
    } else {
      soloIntentEl.classList.add("hidden");
    }
  }

  const EnemyBadge = document.querySelector("#EnemyBadge");
  if (EnemyBadge) {
    if (u2.bossExist) {
      EnemyBadge.innerHTML = `<span style="color:#ff4d4d; font-weight:bold;">👑 BOSS: ${u2.bosstype === "UFO" ? "UFO Lichwały" : "Władca Podziemi"}</span>`;
    } else if (u2.archetype) {
      EnemyBadge.innerHTML = `<span style="color:${u2.archetype.color}; font-weight:bold;">${u2.title}</span> <span class="badge-archetype" style="background:${u2.archetype.badgeBg}; color:${u2.archetype.color};">${u2.archetype.badgeText}</span>`;
    } else {
      EnemyBadge.innerHTML = "";
    }
  }
  save();
}
function save() {
  updateBuffsUI();
  // Saves the game
  const isMultiEncounter = typeof encounterManager !== "undefined" && encounterManager.enemies && encounterManager.enemies.length > 1;
  let save = {
    bossesbeaten: bossesbeaten,
    gold: gold.amount,
    stageprimary: stage[0],
    stagesecondary: stage[1],
    healingpotioncanheal: Healpot.canheal,
    turnsbeforepotion: turnsbeforepotion,
    spendedonhealth: spendedonhealth,
    freepunkty: freepoints,
    graczatak: gracz.atak,
    graczmagia: gracz.magia,
    graczastro: gracz.astrologia,
    hp1: gracz.hp,
    hp2: currentMonster.hp,
    maxhp2: Math.max(Math.round(currentMonster.maxhp || 0), Math.round(currentMonster.hp || 0)),
    bonusMana: gracz.bonusMana ?? 0,
    freeSpellBuff: gracz.freeSpellBuff ?? false,
    tempFloorAtk: gracz.tempFloorAtk ?? 0,
    tempFloorMagia: gracz.tempFloorMagia ?? 0,
    tempFloorGoldBonus: gracz.tempFloorGoldBonus ?? 0,
    holyWeaponBuff: Boolean(gracz.holyWeaponBuff),
    affixCombat: gracz.affixCombat || null,
    phase3Combat: gracz.phase3Combat || null,
    weaponCharge,
    equippedEnchantmentId,
    dividendReady: Boolean(gracz.dividendReady),
    tacticalCombat: gracz.tacticalCombat || null,
    playerPotionBelt: playerPotionBelt.map(potion => potion?.id || null),
    timedBuffs: Buff.serialize(),
    playerBurn: combatStatus?.playerBurn || null,
    currentMonsterBurn: currentMonster.burn || null,
    currentMonsterPoison: currentMonster.poison || null,
    currentMonsterChill: Boolean(currentMonster.affixChill),
    currentMonsterChillReduction: currentMonster.chillReduction || 0,
    currentMonsterChillSource: currentMonster.chillSource || null,
    currentMonsterThawing: Boolean(currentMonster.thawing),
    currentMonsterStunned: Boolean(currentMonster.stunned),
    currentMonsterStunImmune: Boolean(currentMonster.stunImmuneUntilAction),
    currentMonsterStunWeaken: Boolean(currentMonster.stunWeaken),
    currentMonsterShadowMarked: Boolean(currentMonster.shadowMarked),
    currentMonsterTacticalWeakenTurns: currentMonster.tacticalWeakenTurns || 0,
    levelsaved: level,
    basexp: bar.basexp,
    nroffight: nroffight,
    bossExist: (nroffight === 6 && Boolean(currentMonster.bossExist)),
    bosstype: (nroffight === 6) ? (currentMonster.bosstype ?? null) : null,
    bossVariant: (nroffight === 6) ? (currentMonster.bossVariant ?? null) : null,
    bossSpecialCasted: (nroffight === 6) ? Boolean(currentMonster.specialCasted) : false,
    currentMonsterAtak: currentMonster.atak,
    currentMonsterIntent: currentMonster.intent ?? null,
    currentArchetypeKey: currentMonster.archetype?.id ?? null,
    currentMonsterTitle: currentMonster.title ?? null,
    currentMonsterSprite: currentMonster.sprite ?? null,
    encounterEnemies: isMultiEncounter
      ? encounterManager.enemies.map(e => ({
          id: e.id,
          hp: e.monster ? e.monster.hp : (e.hp ?? 0),
          maxhp: e.monster ? e.monster.maxhp : (e.maxhp ?? 0),
          atak: e.monster ? e.monster.atak : (e.atak ?? 10),
          isDead: Boolean(e.isDead || (e.monster && e.monster.hp <= 0)),
          archetypeKey: e.monster?.archetype?.id ?? null,
          sprite: e.monster?.sprite ?? e.sprite,
          title: e.monster?.title ?? e.title,
          intent: e.monster?.intent ?? null,
          burn: e.monster?.burn ?? null,
          affixChill: Boolean(e.monster?.affixChill),
          chillReduction: e.monster?.chillReduction || 0,
          chillSource: e.monster?.chillSource || null,
          thawing: Boolean(e.monster?.thawing),
          stunned: Boolean(e.monster?.stunned),
          stunImmuneUntilAction: Boolean(e.monster?.stunImmuneUntilAction),
          stunWeaken: Boolean(e.monster?.stunWeaken),
          shadowMarked: Boolean(e.monster?.shadowMarked),
          poison: e.monster?.poison ?? null,
          tacticalWeakenTurns: e.monster?.tacticalWeakenTurns || 0,
        }))
      : null,
    currentTargetIndex: typeof encounterManager !== "undefined" ? encounterManager.currentTargetIndex : 0,
    astrologyNodes: astrologyTree
      ? Object.fromEntries(Object.entries(astrologyTree.nodes).map(([name, node]) => [name, node.rank]))
      : undefined,
    astrologyKillsSinceRenewal: astrologyTree?.killsSinceRenewal,
    astrologyVersion: astrologyTree?.version || 1,
    astrologyInvestmentOrder: astrologyTree?.investmentOrder || [],
    astrologyActiveMasteries: astrologyTree?.activeMasteries || [],
    blacksmithUnlocked: localStorage.getItem("blacksmithUnlocked") === "true",
    devToolsExtraMaxHp: (typeof devToolsExtraMaxHp !== "undefined" ? devToolsExtraMaxHp : 0),
    dungeonMapState: (typeof dungeonMap !== "undefined" && dungeonMap) ? dungeonMap.serialize() : null,
  };
  let eq = zapiszeq();
  let equbrane = zapiszubrane();
  if (inventoryarray.some((slot) => slot?.item != undefined)) {
    ftime = true;
    localStorage.setItem("ftime", ftime);
  }
  if (
    wearingarray[0]?.item ||
    wearingarray[1]?.item ||
    wearingarray[2]?.item ||
    wearingarray[3]?.item ||
    wearingarray[4]?.item
  ) {
    ftimeeq = true;
    localStorage.setItem("ftimeeq", ftimeeq);
  }
  localStorage.setItem("firstvisit", firstvisit);
  localStorage.setItem("eqsave", Flatted.stringify(eq));
  localStorage.setItem("save", JSON.stringify(save));
  localStorage.setItem("equbrane", Flatted.stringify(equbrane));
}

function normalizeLegacyItemIcon(item) {
  if (!item) return;
  Phase3Rules.migrateRing(item);
  for (const affix of [item.affix, ...(item.affixes?.prefixes || []), ...(item.affixes?.suffixes || [])].filter(Boolean)) {
    if (affix.id === "haste" && (affix.potionResetChance || affix.potionHealingBonus)) {
      delete affix.potionResetChance;
      delete affix.potionHealingBonus;
      affix.potionBarrierBonus = .15;
      affix.description = "Po zwykłej miksturze: +15% Max HP bariery";
    }
    if (affix.id === "venom_claws" && affix.maxPoisonStacks === 7) {
      delete affix.maxPoisonStacks;
      affix.extraPoisonStacks = 2;
    }
  }
  const legacyMap = {
    // Old legacy assets
    "img/sword1.svg": "img/icons/weapons/swords/common/sword_1.png",
    "img/sword2.svg": "img/icons/weapons/swords/rare/sword_1.png",
    "img/sword3.svg": "img/icons/weapons/swords/epic/sword_1.png",
    "img/swords1.png": "img/icons/weapons/swords/common/sword_1.png",
    "img/swords2.png": "img/icons/weapons/swords/rare/sword_1.png",
    "img/swords3.png": "img/icons/weapons/swords/legendary/sword_1.png",
    "img/staff1.svg": "img/icons/weapons/staves/common/staff_1.png",
    "img/staff2.svg": "img/icons/weapons/staves/rare/staff_1.png",
    "img/staff3.svg": "img/icons/weapons/staves/epic/staff_1.png",
    "img/armor1.svg": "img/icons/armor/common/armor_1.png",
    "img/armor2.svg": "img/icons/armor/rare/armor_1.png",
    "img/armor3.svg": "img/icons/armor/epic/armor_1.png",
    "img/rekawice1.svg": "img/icons/gauntlets/common/gauntlet_1.png",
    "img/rekawice2.svg": "img/icons/gauntlets/rare/gauntlet_1.png",
    "img/rekawice3.svg": "img/icons/gauntlets/epic/gauntlet_1.png",
    "img/shield1.svg": "img/icons/shields/common/shield_1.png",
    "img/shield2.svg": "img/icons/shields/rare/shield_1.png",
    "img/shield3.svg": "img/icons/shields/ignis_shield.png",
    "img/ring1.png": "img/icons/rings/common/ring_1.png",
    "img/ring2.png": "img/icons/rings/rare/ring_1.png",
    "img/ring3.png": "img/icons/rings/ignis_ring.png",
    "img/space-gun.svg": "img/icons/weapons/staves/ufo_blaster.png",
    "img/book.svg": "img/icons/ui/spellbook.png",
    "img/Bronie/13.png": "img/icons/weapons/staves/rare/staff_1.png",
    // Fix transitional paths without nested folders
    "img/icons/weapons/staves/common_staff_1.png": "img/icons/weapons/staves/common/staff_1.png",
    "img/icons/weapons/staves/rare_staff_1.png": "img/icons/weapons/staves/rare/staff_1.png",
    "img/icons/weapons/staves/epic_staff_1.png": "img/icons/weapons/staves/epic/staff_1.png",
    "img/icons/weapons/swords/common_sword_1.png": "img/icons/weapons/swords/common/sword_1.png",
    "img/icons/weapons/swords/rare_sword_1.png": "img/icons/weapons/swords/rare/sword_1.png",
    "img/icons/weapons/swords/epic_sword_1.png": "img/icons/weapons/swords/epic/sword_1.png",
    "img/icons/weapons/swords/legendary_sword_1.png": "img/icons/weapons/swords/legendary/sword_1.png",
    "img/icons/armor/common_armor_1.png": "img/icons/armor/common/armor_1.png",
    "img/icons/armor/rare_armor_1.png": "img/icons/armor/rare/armor_1.png",
    "img/icons/armor/epic_armor_1.png": "img/icons/armor/epic/armor_1.png",
    "img/icons/gauntlets/common_gauntlet_1.png": "img/icons/gauntlets/common/gauntlet_1.png",
    "img/icons/gauntlets/rare_gauntlet_1.png": "img/icons/gauntlets/rare/gauntlet_1.png",
    "img/icons/gauntlets/epic_gauntlet_1.png": "img/icons/gauntlets/epic/gauntlet_1.png",
    "img/icons/shields/common_shield_1.png": "img/icons/shields/common/shield_1.png",
    "img/icons/shields/rare_shield_1.png": "img/icons/shields/rare/shield_1.png",
    "img/icons/rings/common_ring_1.png": "img/icons/rings/common/ring_1.png",
    "img/icons/rings/rare_ring_1.png": "img/icons/rings/rare/ring_1.png"
  };
  if (item.icon && legacyMap[item.icon]) {
    item.icon = legacyMap[item.icon];
  }
  // Safety check: if icon is missing or invalid, generate an appropriate icon
  if (!item.icon || typeof item.icon !== "string" || item.icon.trim() === "" || item.icon.includes("undefined")) {
    const rarity = item.rarity || "Common";
    if (item.subtype === "staff") {
      item.icon = wylosujlootstaff(rarity);
    } else if (item.type === "sword") {
      item.icon = wylosujlootsword(rarity);
    } else if (item.type === "chestplate") {
      item.icon = wylosujlootchestplate(rarity);
    } else if (item.type === "ring") {
      item.icon = wylosujlootring(rarity);
    } else if (item.type === "gauntlet") {
      item.icon = wylosujlootgauntlet(rarity);
    } else if (item.type === "shield") {
      item.icon = wylosujlootshield(rarity);
    }
  }
}

function load() {
  // Preserve the pre-migration save for manual recovery (never overwrite it).
  if (localStorage.getItem("save") && !localStorage.getItem("affixMigrationBackupV1")) {
    localStorage.setItem("affixMigrationBackupV1", JSON.stringify(Object.fromEntries(
      ["save", "eqsave", "equbrane", "shopsave"].map(key => [key, localStorage.getItem(key)]))));
  }
  // Loades the game
  let savedstate = JSON.parse(localStorage.getItem("save"));
  ftime = localStorage.getItem("ftime");
  ftimeeq = localStorage.getItem("ftimeeq");
  if (!savedstate) {
    obrazki.src = ChooseARandomEnemie();
    obrazki.classList.add("is-animated");
  }
  updateManaDisplay();
  if (ftime) {
    var savedeq = Flatted.parse(localStorage.getItem("eqsave"));
  }
  if (savedeq != undefined) {
    for (let i = 0; i < savedeq.length; i++) {
      if (!inventoryarray[i]) break;
      normalizeLegacyItemIcon(savedeq[i]);
      inventoryarray[i].item = savedeq[i];
      setURL(inventoryarray[i].slot, inventoryarray[i].item.icon);
      switch (inventoryarray[i].item.type) {
        case "sword":
          if (inventoryarray[i].item.subtype === "staff") {
            DodajOpis(inventoryarray[i], "sword", "staff");
          } else if (inventoryarray[i].item.subtype === "sword") {
            DodajOpis(inventoryarray[i], "sword", "sword");
          } else if (inventoryarray[i].item.subtype === "Special") {
            console.log(inventoryarray[i]);
            DodajOpis(inventoryarray[i], "sword", "Special");
          }
          break;
        case "chestplate":
          DodajOpis(inventoryarray[i], "chestplate", "chestplate");
          break;
        case "ring":
          DodajOpis(inventoryarray[i], "ring", "ring");
          break;
        case "gauntlet":
          DodajOpis(inventoryarray[i], "gauntlet", "gauntlet");
          break;
        case "shield":
          DodajOpis(inventoryarray[i], "shield", "shield");
          break;
        case "book":
          DodajOpis(inventoryarray[i], "book", "book");
          break;
        default:
          console.log("Error");
          break;
      }
      inventoryarray[i].hasitem = true;
      console.log(inventoryarray[i]);
      inventoryarray[i].item.opis(inventoryarray[i].slot);
    }
  }
  if (ftimeeq) {
    var savedubrane = Flatted.parse(localStorage.getItem("equbrane"));
    if (savedubrane != undefined) {
      for (let i = 0; i < savedubrane.length; i++) {
        var inx;
        switch (savedubrane[i].type) {
          case "sword":
            inx = 0;
            break;
          case "chestplate":
            inx = 1;
            break;
          case "ring":
            inx = 2;
            break;
          case "gauntlet":
            inx = 3;
            break;
          case "shield":
            inx = 4;
            break;
        }
        if (typeof inx !== "undefined" && wearingarray[inx]) {
          normalizeLegacyItemIcon(savedubrane[i]);
          wearingarray[inx].item = savedubrane[i];
          setURL(wearingarray[inx].slot, wearingarray[inx].item.icon);
          switch (wearingarray[inx].item.type) {
            case "sword":
              if (wearingarray[inx].item.subtype === "staff") {
                DodajOpis(wearingarray[inx], "sword", "staff");
              } else if (wearingarray[inx].item.subtype === "sword") {
                DodajOpis(wearingarray[inx], "sword", "sword");
              } else {
                DodajOpis(wearingarray[inx], "sword", "Special");
              }
              break;
            case "chestplate":
              DodajOpis(wearingarray[inx], "chestplate", "chestplate");
              break;
            case "ring":
              DodajOpis(wearingarray[inx], "ring", "chestringplate");
              break;
            case "gauntlet":
              DodajOpis(wearingarray[inx], "gauntlet", "gauntlet");
              break;
            case "shield":
              DodajOpis(wearingarray[inx], "shield", "shield");
              break;
          }
          updatefightstats(gracz, currentMonster);
          wearingarray[inx].hasitem = true;
          wearingarray[inx].item.opis(wearing[inx]);
        }
      }
    }
  }
  if (shop.firstGenerate === "true") {
    let savedshop = Flatted.parse(localStorage.getItem("shopsave"));
    savedshop.forEach((item, counter = 0) => {
      normalizeLegacyItemIcon(item.item);
      AffixRules.refresh(item.item);
      shop.shopslotarray.push(new Shopslot(itemicons[counter], item.item));
      setURL(itemicons[counter], item.item.icon);
      shop.shopslotarray[counter].hasitem = true;
      switch (shop.shopslotarray[counter].item.type) {
        case "sword":
          if (shop.shopslotarray[counter].item.subtype === "staff") {
            DodajOpis(shop.shopslotarray[counter], "sword", "staff");
          } else {
            DodajOpis(shop.shopslotarray[counter], "sword", "sword");
          }
          break;
        case "chestplate":
          DodajOpis(shop.shopslotarray[counter], "chestplate", "chestplate");
          break;
        case "ring":
          DodajOpis(shop.shopslotarray[counter], "ring", "ring");
          break;
        case "gauntlet":
          DodajOpis(shop.shopslotarray[counter], "gauntlet", "gauntlet");
          break;
        case "shield":
          DodajOpis(shop.shopslotarray[counter], "shield", "shield");
          break;
      }
      shop.shopslotarray[counter].item.opis(shop.shopslotarray[counter].slot);
    });
  }
  const isBlacksmithUnlocked = (savedstate && savedstate.blacksmithUnlocked === true) || localStorage.getItem("blacksmithUnlocked") === "true";
  const bsBtn = document.querySelector("#open-blacksmith-btn");
  if (isBlacksmithUnlocked) {
    localStorage.setItem("blacksmithUnlocked", "true");
    bsBtn?.classList.remove("hidden");
  } else {
    localStorage.removeItem("blacksmithUnlocked");
    bsBtn?.classList.add("hidden");
  }
  if (savedstate != null && savedstate != undefined) {
    gold.amount = savedstate.gold;
    Healpot.canheal = savedstate.healingpotioncanheal ?? true;
    turnsbeforepotion = savedstate.turnsbeforepotion;
    gracz.hp = savedstate.hp1;
    stage[0] = savedstate.stageprimary ?? 1;
    stage[1] = savedstate.stagesecondary ?? 1;
    currentMonster.hp = savedstate.hp2;
    currentMonster.maxhp = Math.max(
      Math.round(savedstate.maxhp2 || 0),
      Math.round(savedstate.hp2 || 0),
      Math.round(currentMonster.maxhp || 0)
    );
    gracz.bonusMana = savedstate.bonusMana ?? 0;
    gracz.freeSpellBuff = savedstate.freeSpellBuff ?? false;
    gracz.tempFloorAtk = savedstate.tempFloorAtk ?? 0;
    gracz.tempFloorMagia = savedstate.tempFloorMagia ?? 0;
    gracz.tempFloorGoldBonus = savedstate.tempFloorGoldBonus ?? 0;
    gracz.holyWeaponBuff = savedstate.holyWeaponBuff ?? false;
    gracz.affixCombat = savedstate.affixCombat || null;
    gracz.phase3Combat = savedstate.phase3Combat || null;
    weaponCharge = Math.max(0, Number(savedstate.weaponCharge) || 0);
    equippedEnchantmentId = savedstate.equippedEnchantmentId || null;
    gracz.dividendReady = Boolean(savedstate.dividendReady);
    gracz.tacticalCombat = Object.assign(createTacticalCombatState(), savedstate.tacticalCombat || {});
    restorePotionBelt(savedstate.playerPotionBelt);
    Buff.restore(savedstate.timedBuffs);
    combatStatus.playerBurn = savedstate.playerBurn || null;
    bar.basexp = savedstate.basexp;
    gracz.atak = savedstate.graczatak;
    gracz.astrologia = savedstate.graczastro;
    gracz.magia = savedstate.graczmagia;
    for (const slot of inventoryarray) if (slot?.item) AffixRules.refresh(slot.item);
    for (const slot of wearingarray) if (slot?.item) refreshAffixItem(slot.item, AffixRules.snapshot(slot.item), false);
    refillMana();
    Spell.SpellsArray.forEach((item) => item.RecalculateDmg());
    freepoints = savedstate.freepunkty;
    level = savedstate.levelsaved;
    spendedonhealth = savedstate.spendedonhealth ?? 0;
    if (typeof savedstate.devToolsExtraMaxHp !== "undefined") {
      devToolsExtraMaxHp = savedstate.devToolsExtraMaxHp;
    }
    gracz.hp = Math.min(gracz.hp, liczmaxhp());
    bossesbeaten = savedstate.bossesbeaten;
    astrologyTree?.restore(
      savedstate.astrologyNodes,
      savedstate.astrologyKillsSinceRenewal,
      savedstate.astrologyInvestmentOrder,
      savedstate.astrologyActiveMasteries,
      savedstate.astrologyVersion
    );
    bar.loadlevel();
    updatelevel();
    updatestage();
    nroffight = savedstate.nroffight ?? 1;
    kulki.forEach((k, idx) => {
      if (idx < nroffight - 1) {
        k.classList.add("wypelnione");
      } else {
        k.classList.remove("wypelnione");
      }
      k.classList.remove("kolorowekolka");
    });
    if (nroffight === 6 && currentMonster.bossExist) {
      kulki.forEach((k) => k.classList.add("kolorowekolka"));
    }
    const isBossFight = (savedstate.bossExist === true) || (savedstate.nroffight === 6 && (savedstate.bosstype || savedstate.bossVariant));
    if (isBossFight) {
      currentMonster.bossExist = true;
      currentMonster.bosstype = savedstate.bosstype || "Normal";
      currentMonster.bossVariant = savedstate.bossVariant || null;
      currentMonster.specialCasted = savedstate.bossSpecialCasted ?? false;
      currentMonster.title = savedstate.currentMonsterTitle || "Boss";
      currentMonster.sprite = savedstate.currentMonsterSprite || "img/enemies/animated/boss_skeleton_king_idle.png";
      if (currentMonster.bossVariant === "SkeletonKing") {
        currentMonster.idleSprite = "img/enemies/animated/boss_skeleton_king_idle.png";
        currentMonster.attackSprite = "img/enemies/animated/boss_skeleton_king_attack.png";
        currentMonster.hurtSprite = "img/enemies/animated/boss_skeleton_king_hurt.png";
        currentMonster.sprite = currentMonster.idleSprite;
      } else if (currentMonster.bossVariant === "MagmaColossus") {
        currentMonster.idleSprite = "img/enemies/animated/boss_magma_colossus_idle.png";
        currentMonster.attackSprite = "img/enemies/animated/boss_magma_colossus_attack.png";
        currentMonster.hurtSprite = "img/enemies/animated/boss_magma_colossus_hurt.png";
        currentMonster.sprite = currentMonster.idleSprite;
      } else if (currentMonster.bossVariant === "ShadowGargoyle") {
        currentMonster.idleSprite = "img/enemies/animated/boss_shadow_gargoyle_idle.png";
        currentMonster.attackSprite = "img/enemies/animated/boss_shadow_gargoyle_attack.png";
        currentMonster.hurtSprite = "img/enemies/animated/boss_shadow_gargoyle_hurt.png";
        currentMonster.sprite = currentMonster.idleSprite;
      } else {
        currentMonster.attackSprite = null;
        currentMonster.hurtSprite = null;
        currentMonster.idleSprite = currentMonster.sprite;
      }
      currentMonster.archetype = null;
      if (savedstate.currentMonsterAtak) currentMonster.atak = savedstate.currentMonsterAtak;
      currentMonster.hp = savedstate.hp2;
      currentMonster.burn = savedstate.currentMonsterBurn || null;
      currentMonster.poison = savedstate.currentMonsterPoison || null;
      currentMonster.affixChill = Boolean(savedstate.currentMonsterChill);
      currentMonster.chillReduction = savedstate.currentMonsterChillReduction || 0;
      currentMonster.chillSource = savedstate.currentMonsterChillSource || null;
      currentMonster.thawing = Boolean(savedstate.currentMonsterThawing);
      currentMonster.stunned = Boolean(savedstate.currentMonsterStunned);
      currentMonster.stunImmuneUntilAction = Boolean(savedstate.currentMonsterStunImmune);
      currentMonster.stunWeaken = Boolean(savedstate.currentMonsterStunWeaken);
      currentMonster.shadowMarked = Boolean(savedstate.currentMonsterShadowMarked);
      currentMonster.chillReduction = savedstate.currentMonsterChillReduction || 0;
      currentMonster.chillSource = savedstate.currentMonsterChillSource || null;
      currentMonster.thawing = Boolean(savedstate.currentMonsterThawing);
      currentMonster.stunned = Boolean(savedstate.currentMonsterStunned);
      currentMonster.stunImmuneUntilAction = Boolean(savedstate.currentMonsterStunImmune);
      currentMonster.stunWeaken = Boolean(savedstate.currentMonsterStunWeaken);
      currentMonster.chillReduction = savedstate.currentMonsterChillReduction || 0;
      currentMonster.chillSource = savedstate.currentMonsterChillSource || null;
      currentMonster.thawing = Boolean(savedstate.currentMonsterThawing);
      currentMonster.stunned = Boolean(savedstate.currentMonsterStunned);
      currentMonster.stunImmuneUntilAction = Boolean(savedstate.currentMonsterStunImmune);
      currentMonster.stunWeaken = Boolean(savedstate.currentMonsterStunWeaken);
      currentMonster.tacticalWeakenTurns = savedstate.currentMonsterTacticalWeakenTurns || 0;
      currentMonster.burn = savedstate.currentMonsterBurn || null;
      currentMonster.poison = savedstate.currentMonsterPoison || null;
      currentMonster.affixChill = Boolean(savedstate.currentMonsterChill);
      currentMonster.maxhp = Math.max(
        Math.round(savedstate.maxhp2 || 0),
        Math.round(savedstate.hp2 || 0),
        Math.round(currentMonster.maxhp || 0)
      );
      if (savedstate.currentMonsterIntent) {
        currentMonster.intent = savedstate.currentMonsterIntent;
      } else {
        currentMonster.rollIntent();
      }
      obrazki.src = currentMonster.sprite;
      obrazki.classList.remove("is-animated");
      obrazki.style.display = "block";
      const bf = document.querySelector("#battlefield-enemies");
      if (bf) bf.style.display = "none";
      if (typeof encounterManager !== "undefined") {
        encounterManager.enemies = [{ id: 0, monster: currentMonster, isDead: false }];
        encounterManager.currentTargetIndex = 0;
      }
      updateSoloIntentUI(currentMonster);
    } else if (savedstate.encounterEnemies && Array.isArray(savedstate.encounterEnemies) && savedstate.encounterEnemies.length > 1) {
      encounterManager.enemies = [];
      savedstate.encounterEnemies.forEach((savedE, idx) => {
        let m = (idx === 0) ? currentMonster : new Monster(0, 0);
        if (savedE.archetypeKey && ENEMY_ARCHETYPES[savedE.archetypeKey]) {
          m.generujArchetyp(savedE.archetypeKey, savedE.sprite, savedE.title);
        } else {
          m.title = savedE.title || "Wróg";
          m.sprite = savedE.sprite || "img/enemies/animated/orc_idle.png";
        }
        m.hp = Math.max(0, savedE.hp);
        m.maxhp = Math.max(m.hp, Math.max(15, savedE.maxhp));
        m.atak = savedE.atak || m.atak;
        m.burn = savedE.burn || null;
        m.affixChill = Boolean(savedE.affixChill);
        m.chillReduction = savedE.chillReduction || 0;
        m.chillSource = savedE.chillSource || null;
        m.thawing = Boolean(savedE.thawing);
        m.stunned = Boolean(savedE.stunned);
        m.stunImmuneUntilAction = Boolean(savedE.stunImmuneUntilAction);
        m.stunWeaken = Boolean(savedE.stunWeaken);
        m.shadowMarked = Boolean(savedE.shadowMarked);
        m.poison = savedE.poison || { stacks: 0, damagePerStack: 0, turns: 0 };
        m.tacticalWeakenTurns = savedE.tacticalWeakenTurns || 0;
        if (savedE.intent) {
          m.intent = savedE.intent;
        } else {
          m.rollIntent();
        }
        const isDead = Boolean(savedE.isDead || m.hp <= 0);
        if (isDead) {
          m.hp = 0;
        }
        encounterManager.enemies.push({
          id: savedE.id ?? idx,
          monster: m,
          isDead: isDead
        });
      });
      let targetIdx = savedstate.currentTargetIndex ?? 0;
      if (encounterManager.enemies[targetIdx]?.isDead) {
        const firstAlive = encounterManager.enemies.findIndex(e => !e.isDead);
        targetIdx = firstAlive >= 0 ? firstAlive : 0;
      }
      encounterManager.currentTargetIndex = targetIdx;
      currentMonster = encounterManager.enemies[targetIdx].monster;
      encounterManager.render();
    } else if (savedstate.currentArchetypeKey && ENEMY_ARCHETYPES[savedstate.currentArchetypeKey]) {
      currentMonster.generujArchetyp(
        savedstate.currentArchetypeKey,
        savedstate.currentMonsterSprite,
        savedstate.currentMonsterTitle
      );
      currentMonster.hp = savedstate.hp2;
      currentMonster.maxhp = Math.max(
        Math.round(savedstate.maxhp2 || currentMonster.maxhp || 0),
        Math.round(savedstate.hp2 || 0)
      );
      currentMonster.burn = savedstate.currentMonsterBurn || null;
      currentMonster.poison = savedstate.currentMonsterPoison || null;
      currentMonster.affixChill = Boolean(savedstate.currentMonsterChill);
      currentMonster.shadowMarked = Boolean(savedstate.currentMonsterShadowMarked);
      currentMonster.tacticalWeakenTurns = savedstate.currentMonsterTacticalWeakenTurns || 0;
      if (savedstate.currentMonsterAtak) currentMonster.atak = savedstate.currentMonsterAtak;
      if (savedstate.currentMonsterIntent) {
        currentMonster.intent = savedstate.currentMonsterIntent;
      } else {
        currentMonster.rollIntent();
      }
      obrazki.src = currentMonster.sprite;
      obrazki.classList.add("is-animated");
      obrazki.style.display = "block";
      const bf = document.querySelector("#battlefield-enemies");
      if (bf) bf.style.display = "none";
      if (typeof encounterManager !== "undefined") {
        encounterManager.enemies = [{ id: 0, monster: currentMonster, isDead: false }];
        encounterManager.currentTargetIndex = 0;
      }
      updateSoloIntentUI(currentMonster);
    }
    updatefightstats(gracz, currentMonster);
    //mods.enemymodhp=stage[0]*x
    mods.RecalculateMods();
    if (savedstate.dungeonMapState && typeof dungeonMap !== "undefined" && dungeonMap) {
      dungeonMap.deserialize(savedstate.dungeonMapState);
    } else if (typeof dungeonMap !== "undefined" && dungeonMap) {
      dungeonMap.generateNewFloor(stage[0], stage[1]);
    }
  } else {
    updatefightstats(gracz, currentMonster);
    if (typeof dungeonMap !== "undefined" && dungeonMap) {
      dungeonMap.generateNewFloor(stage[0], stage[1]);
    }
  }
  if (!savedstate) {
    gracz.astrologia = Math.max(gracz.astrologia, 25);
  }
  updateWeaponCharge();
  updatenumbers();
  updateSlotRarityBorders();
  updateDraggableAttributes();
  save();
}
//Reset
document.querySelector("#reset").addEventListener("click", () => {
  localStorage.clear();
  window.location.reload();
});
function red(myElement) {
  let aktualnykolor = getComputedStyle(myElement).color;
  myElement.style.color = "red";
  setTimeout(() => {
    myElement.style.color = aktualnykolor;
  }, 1000);
}
let empty = false;
function zapiszeq() {
  let arrayforsave = [];
  for (let i = 0; i < inventoryarray.length; i++) {
    if (inventoryarray[i].item != undefined) {
      arrayforsave.push(inventoryarray[i].item);
    }
  }
  return arrayforsave;
}
function zapiszubrane() {
  let arrayforsaveubrane = [];
  for (let i = 0; i < wearing.length; i++) {
    if (wearingarray[i].item != undefined) {
      arrayforsaveubrane.push(wearingarray[i].item);
    }
  }
  return arrayforsaveubrane;
}
function addbasestats() {
  checkforpoint();
  for (let i = 0; i < dodajstatystyki.length; i++) {
    switch (i) {
      case 0: {
        dodajstatystyki[0].addEventListener("click", () => {
          if (freepoints > 0) {
            gracz.atak += 3;
            updatefightstats(gracz, currentMonster);
            freepoints--;
            save();
            updatenumbers();
          }
        });
        break;
      }
      case 1: {
        dodajstatystyki[1].addEventListener("click", () => {
          if (freepoints > 0) {
            spendedonhealth++;
            gracz.hp += 10;
            updatefightstats(gracz, currentMonster);
            freepoints--;
            save();
            updatenumbers();
          }
        });
        break;
      }
      case 2: {
        dodajstatystyki[2].addEventListener("click", () => {
          if (freepoints > 0) {
            gracz.magia += 3;
            refillMana();
            Spell.SpellsArray.forEach((item) => item.RecalculateDmg());
            updateManaDisplay();
            updatefightstats(gracz, currentMonster);
            freepoints--;
            save();
            updatenumbers();
          }
        });
        break;
      }
      case 3: {
        dodajstatystyki[3].addEventListener("click", () => {
          if (freepoints > 0) {
            gracz.astrologia += 5;
            updatefightstats(gracz, currentMonster);
            freepoints--;
            save();
            updatenumbers();
          }
        });
        break;
      }
    }
  }
  if (typeof tippy === "function") {
    const statTooltips = [
      "+3 Atak za 1 wolny punkt",
      "+10 Zdrowie za 1 wolny punkt",
      "+3 Magia za 1 wolny punkt",
      "+5 Astrologia za 1 wolny punkt",
    ];
    dodajstatystyki.forEach((btn, idx) => {
      if (statTooltips[idx]) {
        tippy(btn, { content: statTooltips[idx], placement: "top" });
      }
    });
  }
}
function checkforpoint() {
  if (freepoints <= 0) {
    dodajstatystyki.forEach((item) => (item.disabled = true));
  } else {
    dodajstatystyki.forEach((item) => (item.disabled = false));
  }
  save();
}

function escapeBuffTooltipHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function buildAstrologyBuffTooltip() {
  const pathIcons = {
    iron: "⚔️", shadow: "🌑", flame: "🔥", venom: "☠️", arcane: "✦",
    frost: "❄️", bastion: "🛡️", alchemy: "⚗️", wealth: "🪙",
  };
  const configuredPaths = Array.isArray(astrologyTree?.paths) && astrologyTree.paths.length
    ? astrologyTree.paths
    : [{ id: "legacy", name: "Konstelacje", color: "#c4b5fd", nodes: Object.keys(astrologyTree?.nodes || {}).map(id => ({ id })) }];
  const groups = [];
  let count = 0;

  for (const path of configuredPaths) {
    const nodes = [];
    for (const pathNode of path.nodes || []) {
      const id = pathNode.id;
      const state = astrologyTree?.nodes?.[id];
      const allocated = Math.max(0, Number(state?.rank) || 0);
      if (!allocated) continue;
      const definition = astrologyTree?.nodeDefs?.[id] || pathNode;
      const active = Math.max(0, Number(astrologyTree.rank(id)) || 0);
      const maximum = Math.max(allocated, Number(definition?.max) || allocated);
      nodes.push({
        name: definition?.name || id,
        rank: active === allocated ? `${active}/${maximum}` : `${active} aktywne · ${allocated}/${maximum}`,
        description: astrologyTree.description(id),
      });
      count++;
    }
    if (nodes.length) groups.push({ ...path, nodes });
  }

  if (!count) return null;
  const text = groups.flatMap(group => [
    `${group.name}:`,
    ...group.nodes.map(node => `${node.name} (${node.rank}): ${node.description}`),
  ]).join("\n");
  const html = `
    <div class="buff-tooltip-panel astrology-buff-tooltip">
      <div class="buff-tooltip-heading"><span aria-hidden="true">🌌</span><span>Aktywne Konstelacje</span></div>
      ${groups.map(group => {
        const color = /^#[0-9a-f]{3,8}$/i.test(group.color || "") ? group.color : "#c4b5fd";
        return `<section class="buff-tooltip-section" style="--buff-section-color:${color}">
          <div class="buff-tooltip-section-title"><span aria-hidden="true">${pathIcons[group.id] || "✦"}</span><span>${escapeBuffTooltipHtml(group.name)}</span></div>
          ${group.nodes.map(node => `<div class="buff-tooltip-effect">
            <div class="buff-tooltip-effect-name"><span>${escapeBuffTooltipHtml(node.name)}</span><span class="buff-tooltip-rank">${escapeBuffTooltipHtml(node.rank)}</span></div>
            <div class="buff-tooltip-effect-desc">${escapeBuffTooltipHtml(node.description)}</div>
          </div>`).join("")}
        </section>`;
      }).join("")}
    </div>`;
  return { count, text, html };
}

function buildEquipmentBuffTooltip() {
  // This order mirrors .Ubrane in index.html.
  const slots = [
    { index: 0, label: "Broń", icon: "⚔️", color: "#fb7185" },
    { index: 4, label: "Tarcza", icon: "🛡️", color: "#60a5fa" },
    { index: 3, label: "Rękawice", icon: "🧤", color: "#c084fc" },
    { index: 1, label: "Pancerz", icon: "🦺", color: "#fbbf24" },
    { index: 2, label: "Pierścień", icon: "💍", color: "#34d399" },
  ];
  const groups = [];
  let count = 0;

  for (const slotMeta of slots) {
    const slot = wearingarray?.[slotMeta.index];
    if (!slot?.hasitem || !slot.item) continue;
    const item = slot.item;
    const effects = [];
    for (const affix of AffixRules.list(item)) effects.push({ name: affix.name, description: affix.description });
    for (const effect of [item.enchantment, item.affix].filter(Boolean)) effects.push({ name: effect.name, description: effect.description });
    if (item.enchantBonusPercent) effects.push({ name: "Siła enchantów", description: `+${item.enchantBonusPercent}%` });
    if (item.staffEnchantPowerPercent) effects.push({ name: "Moc enchantu kostura", description: `+${item.staffEnchantPowerPercent}%` });
    if (item.ringRune) effects.push({ name: `Runa ${item.ringRune.name} [${item.ringRune.tier}]`, description: `+${item.ringRune.value}%` });
    if (item.blockBonus) effects.push({ name: "Wzmocnienie bloku", description: `+${item.blockBonus}%` });
    if (!effects.length) continue;
    count += effects.length;
    groups.push({ ...slotMeta, itemName: item.title || item.name || slotMeta.label, effects });
  }

  if (!count) return null;
  const text = groups.flatMap(group => [
    `${group.label} — ${group.itemName}:`,
    ...group.effects.map(effect => `${effect.name}: ${effect.description}`),
  ]).join("\n");
  const html = `
    <div class="buff-tooltip-panel equipment-buff-tooltip">
      <div class="buff-tooltip-heading"><span aria-hidden="true">💎</span><span>Afiksy, sufiksy i enchanty</span></div>
      ${groups.map(group => `<section class="buff-tooltip-section" style="--buff-section-color:${group.color}">
        <div class="buff-tooltip-section-title"><span aria-hidden="true">${group.icon}</span><span>${escapeBuffTooltipHtml(group.label)}</span></div>
        <div class="buff-tooltip-item-name">${escapeBuffTooltipHtml(group.itemName)}</div>
        ${group.effects.map(effect => `<div class="buff-tooltip-effect">
          <div class="buff-tooltip-effect-name">${escapeBuffTooltipHtml(effect.name)}</div>
          <div class="buff-tooltip-effect-desc">${escapeBuffTooltipHtml(effect.description)}</div>
        </div>`).join("")}
      </section>`).join("")}
    </div>`;
  return { count, text, html };
}

function updateBuffsUI() {
  const container = document.querySelector("#player-active-buffs");
  if (!container) return;

  const buffs = [];

  if (gracz?.tempFloorAtk && gracz.tempFloorAtk > 0) {
    buffs.push({
      id: "floor-atk",
      icon: "⚔️",
      val: `+${gracz.tempFloorAtk}`,
      cls: "floor",
      title: "Naostrzony Oręż (Piętro)",
      desc: `+${gracz.tempFloorAtk} do Ataku do końca bieżącego piętra (z Ogniska).`
    });
  }

  if (gracz?.tempFloorMagia && gracz.tempFloorMagia > 0) {
    buffs.push({
      id: "floor-magia",
      icon: "🔮",
      val: `+${gracz.tempFloorMagia}`,
      cls: "floor",
      title: "Mistyczna Energia (Piętro)",
      desc: `+${gracz.tempFloorMagia} do Magii do końca bieżącego piętra (z Ogniska).`
    });
  }

  if (gracz?.tempFloorGoldBonus && gracz.tempFloorGoldBonus > 0) {
    const pct = Math.round(gracz.tempFloorGoldBonus * 100);
    buffs.push({
      id: "floor-gold",
      icon: "🪙",
      val: `+${pct}%`,
      cls: "floor",
      title: "Pomyślność Yang (Piętro)",
      desc: `Zyskujesz +${pct}% więcej Yangów z każdej walki do końca obecnego piętra.`
    });
  }

  if (gracz?.holyWeaponBuff) {
    buffs.push({
      id: "holy-weapon",
      icon: "✨",
      val: "+30%",
      cls: "magic",
      title: "Uświęcony Oręż",
      desc: "Następny udany atak mieczem zada +30% obrażeń."
    });
  }

  if (gracz?.freeSpellBuff) {
    buffs.push({
      id: "free-spell",
      icon: "🌟",
      val: "0 MP",
      cls: "magic",
      title: "Mistyczna Aura",
      desc: "Następne zaklęcie kosztuje 0 Many i zadaje +25% zwiększonych obrażeń!"
    });
  }

  if (gracz?.bonusMana && gracz.bonusMana > 0) {
    buffs.push({
      id: "bonus-mana",
      icon: "⚡",
      val: `+${gracz.bonusMana}`,
      cls: "mana",
      title: "Przeładowanie Many",
      desc: `Posiadasz +${gracz.bonusMana} dodatkowej Many z mikstury lub medytacji.`
    });
  }

  if (typeof combatStatus !== "undefined" && combatStatus?.playerBurn) {
    const b = combatStatus.playerBurn;
    buffs.push({
      id: "player-burn",
      icon: "🔥",
      val: `${b.turns}t`,
      cls: "debuff",
      title: "Podpalenie!",
      desc: `Otrzymujesz ${b.damagePerTurn * b.stacks} obrażeń co turę. Pozostało ${b.turns} tur.`
    });
  }

  if (typeof astrologyTree !== "undefined" && astrologyTree?.killsSinceRenewal > 0) {
    buffs.push({
      id: "astro-kills",
      icon: "🌌",
      val: `x${astrologyTree.killsSinceRenewal}`,
      cls: "magic",
      title: "Echo Gwiazd",
      desc: `Starlight: ${astrologyTree.killsSinceRenewal}/4 zabójstw do leczenia ${astrologyTree.rank("starlight")}% maks. HP.`
    });
  }

  const combatState = typeof affixCombatState === "function" ? affixCombatState() : null;
  if (combatState?.riposte) {
    const gearRiposte = equipmentAffixes().riposte ? 50 : 0;
    const astroRiposte = astrologyTree?.rank?.("bastionRiposte") || 0;
    buffs.push({
      id: "riposte",
      icon: "🛡️",
      val: "Riposta",
      cls: "floor",
      title: "Gotowa Riposta",
      desc: `Następny udany atak mieczem wykorzysta ripostę${gearRiposte ? ` (+${gearRiposte}% z ekwipunku)` : ""}${astroRiposte ? ` (+${astroRiposte}% z Bastionu)` : ""}${astrologyTree?.masteryActive?.("bastionMastery") ? "; może ją zużyć także czar i utworzy barierę" : ""}.`
    });
  }
  if (gracz?.dividendReady) buffs.push({ id:"wealth-dividend", icon:"🪙", val:"Gotowa", cls:"floor", title:"Dywidenda", desc:"Następna walka rozpocznie się z barierą równą 10% Max HP." });

  // Read real game state; passive effects never depend on spare DOM slots.
  if (typeof Buff !== "undefined") for (const buff of Buff.BuffsArray) {
    buffs.push({ id: "spell-" + buff.id, icon: buff.id === "heal" ? "💚" : "🔮",
      val: buff.turnsleft + "t", cls: "magic",
      title: buff.id === "heal" ? "Regeneracja" : "Medytacja",
      desc: buff.description + ". Pozostało tur: " + buff.turnsleft });
  }
  if (typeof astrologyTree !== "undefined" && astrologyTree) {
    const astrologyTooltip = buildAstrologyBuffTooltip();
    if (astrologyTooltip) buffs.push({ id: "astrology-effects", icon: "🌌", val: `Konstelacje ×${astrologyTooltip.count}`,
      cls: "passive grouped", title: "Aktywne Konstelacje", desc: astrologyTooltip.text, tooltipHtml: astrologyTooltip.html });
  }
  const equipmentTooltip = buildEquipmentBuffTooltip();
  if (equipmentTooltip) buffs.push({ id: "equipment-effects", icon: "💎", val: `Ekwipunek ×${equipmentTooltip.count}`,
    cls: "passive grouped", title: "Afiksy, sufiksy i enchanty", desc: equipmentTooltip.text, tooltipHtml: equipmentTooltip.html });
  const equipment = equipmentAffixes();
  const phase3State = typeof phase3CombatState === "function" ? phase3CombatState() : null;
  if (phase3State?.ironMomentum > 0) buffs.push({ id:"iron-momentum", icon:"⚔️", val:`${phase3State.ironMomentum}/3`, cls:"magic", title:"Impet Żelaza", desc:"Kolejne ataki mieczem budują Impet." });
  if (phase3State?.arcaneResonance > 0) buffs.push({ id:"arcane-resonance", icon:"✦", val:`${phase3State.arcaneResonance}/3`, cls:"mana", title:"Rezonans Tajemny", desc:"Różne czary przygotowują Konwergencję." });
  if (typeof getEquippedStaffEnchantment === "function" && getEquippedStaffEnchantment()?.id === "arcane_singularity") buffs.push({ id:"staff-charge", icon:"🔮", val:`${phase3State?.staffCasts || 0}/3`, cls:"mana", title:"Osobliwość Tajemna", desc:(phase3State?.staffCasts === 2 ? "Następny czar wyzwoli Osobliwość." : "Co trzeci czar wyzwala impuls eteryczny.") });
  if (combatState?.kills && equipment.bloodlust) buffs.push({ id: "bloodlust", icon: "🩸",
    val: "+" + combatState.kills * 10 + "%", cls: "magic", title: "Rzeźnika — aktywne stosy",
    desc: "Wzmocnienie ataku do końca starcia." });
  if (equipment.cheatDeath) buffs.push({ id: "death-rescue", icon: "💛",
    val: combatState?.cheatDeathUsed ? "Zużyta" : "Gotowa", cls: "magic",
    title: "Niezłomność", desc: "Ratunek przed śmiercią raz na starcie." });
  if (gracz.isBlockingThisRound) buffs.push({ id: "blocking", icon: "🛡️", val: "Blok",
    cls: "magic", title: "Postawa obronna", desc: "Blokujesz w bieżącej rundzie." });
  const tactical = typeof tacticalCombatState === "function" ? tacticalCombatState() : {
    attackMultiplier: 1, manaDiscountTurns: 0, cleanseImmunityTurns: 0,
    shield: 0, perfectBlockHits: 0, venomHits: 0, extraTurnCharges: 0,
    fortuneGoldMultiplier: 1, reflectTurns: 0, phoenixReady: false, phoenixUsed: false
  };
  if (tactical.attackMultiplier > 1) buffs.push({ id: "potion-berserker", icon: "💢", val: "+30% ATK", cls: "magic", title: "Eliksir Berserka", desc: "+30% Ataku, +15% Krytyka i +10% otrzymywanego DMG do końca walki." });
  if (tactical.manaDiscountTurns > 0) buffs.push({ id: "potion-aether", icon: "🔷", val: `-50% ${tactical.manaDiscountTurns}t`, cls: "mana", title: "Czysty Eter", desc: `Koszt czarów zmniejszony o 50%. Pozostało tur: ${tactical.manaDiscountTurns}.` });
  if (tactical.cleanseImmunityTurns > 0) buffs.push({ id: "potion-panacea", icon: "✨", val: `Odporność ${tactical.cleanseImmunityTurns}t`, cls: "magic", title: "Panaceum", desc: "Odporność na podpalenie, truciznę i klątwy." });
  if (tactical.shield > 0 || tactical.perfectBlockHits > 0) buffs.push({ id: "potion-stone-shield", icon: "🪨", val: `${tactical.shield} 🛡️`, cls: "floor", title: "Kamienna Skóra", desc: `Tarcza pochłonie ${tactical.shield} DMG. Perfekcyjny blok: ${tactical.perfectBlockHits > 0 ? "gotowy" : "zużyty"}.` });
  if (tactical.venomHits > 0) buffs.push({ id: "potion-venom", icon: "☠️", val: `${tactical.venomHits} ciosy`, cls: "magic", title: "Wilczy Jad", desc: "Pozostałe ciosy nakładające truciznę i -15% ataku wroga." });
  if (tactical.extraTurnCharges > 0) buffs.push({ id: "potion-hourglass", icon: "⌛", val: "Dodatkowa akcja", cls: "mana", title: "Klepsydra Pustki", desc: "Następna akcja nie wywoła kontry przeciwników." });
  if (tactical.fortuneGoldMultiplier > 1) buffs.push({ id: "potion-fortune", icon: "🪙", val: "+75% Yang", cls: "floor", title: "Złota Fortuna", desc: "+75% Yangów oraz dwa rzuty na rzadkość dropu w tej walce." });
  if (tactical.reflectTurns > 0) buffs.push({ id: "potion-mirror", icon: "🪞", val: `50% ${tactical.reflectTurns}t`, cls: "magic", title: "Lustrzane Odbicie", desc: "Odbija 50% otrzymanych obrażeń." });
  if (tactical.phoenixReady || tactical.phoenixUsed) buffs.push({ id: "potion-phoenix", icon: "🪶", val: tactical.phoenixReady ? "Gotowy" : "Zużyty", cls: "magic", title: "Życie Feniksa", desc: "Jednorazowy powrót z 45% maksymalnego HP." });
  const rewards = typeof dungeonPathManager !== "undefined" ? dungeonPathManager?.currentRewardModifier : null;
  for (const [key, label] of [["goldMultiplier", "Yang z komnaty"], ["xpMultiplier", "EXP z komnaty"]]) {
    if (rewards?.[key] && rewards[key] !== 1) buffs.push({ id: "room-" + key, icon: "🗺️",
      val: "×" + rewards[key], cls: "floor", title: label, desc: "Mnożnik nagród bieżącej komnaty." });
  }
  // Dispose detached tooltip instances before rebuilding.
  container.querySelectorAll(".buff-badge").forEach(el => el._tippy?.destroy());
  container.innerHTML = "";
  if (buffs.length === 0) {
    return;
  }

  buffs.forEach(b => {
    const badge = document.createElement("div");
    badge.className = `buff-badge ${b.cls}`;
    badge.dataset.buffId = b.id;
    badge.textContent = `${b.icon} ${b.val}`;
    badge.title = `${b.title}: ${b.desc}`;
    badge.setAttribute("aria-label", badge.title);
    badge.tabIndex = 0;
    container.appendChild(badge);

    if (typeof tippy === "function") {
      tippy(badge, {
        content: b.tooltipHtml || `${b.title}: ${b.desc}`,
        allowHTML: Boolean(b.tooltipHtml),
        placement: "top",
        theme: "informacja"
      });
    }
  });
}
function updatenumbers() {
  freepointsdisplay.innerHTML = `Wolne punkty: ${freepoints}`;
  bazowestatystyki[0].innerHTML = `Atak: ${gracz.atak}`;
  bazowestatystyki[1].innerHTML = `Health: ${Math.floor(liczmaxhp())}`;
  bazowestatystyki[2].innerHTML = `Magia: ${gracz.magia}`;
  bazowestatystyki[3].innerHTML = `Astro: ${gracz.astrologia}`;
  astrologyTree?.validateSpentPoints();
  astrologyTree?.render();
  updateManaDisplay();
  updateWeaponCharge();
  updateDraggableAttributes();
  updateBuffsUI();
}
function muteAudio() {
  const audio = document.querySelectorAll("audio");
  audio.forEach((item) => {
    if (muted === false) {
      item.pause();
      item.muted = true;
    } else {
      item.muted = false;
    }
  });
  if (muted === false) {
    muted = true;
  } else {
    muted = false;
  }
}
function liczmaxhp() {
  const equipmentHp = wearingarray.reduce((sum, slot) => sum + (slot?.hasitem ? slot.item?.hp || 0 : 0), 0);
  const spentHp = (typeof spendedonhealth !== "undefined" && spendedonhealth) ? spendedonhealth * 10 : 0;
  const devHp = (typeof devToolsExtraMaxHp !== "undefined") ? devToolsExtraMaxHp : 0;
  const maxhp = 100 + equipmentHp + spentHp + devHp;
  return maxhp;
}
function addGoldAfterKillingEnemy() {
  if (RP === false) {
    const rand = generateRandomNumber(10, 25);
    const goldMultiplier =
      (astrologyTree?.modifiers.goldMultiplier ?? 1) *
      (dungeonPathManager?.currentRewardModifier?.goldMultiplier ?? 1) * 
      (1 + (equipmentAffixes().goldBonus || 0)) *
      (1 + (gracz?.tempFloorGoldBonus || 0)) *
      (tacticalCombatState().fortuneGoldMultiplier || 1);
    gold.amount += Math.floor(rand * goldMultiplier);
    goldsound2.play();
    gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
  }
}
class Dialog {
  static isactive = false;
  static display = document.querySelector("#fabulanapis");
  static MainDisplay = document.querySelector("#AttackName");
  static PokazNapis(napis, time) {
    time = time + 1500 ?? 0;
    setTimeout(() => {
      this.display.innerHTML = napis;
      this.display.style.opacity = "1";
    }, time);
  }
  static PokazNapisMain(napis, time) {
    this.MainDisplay.innerHTML = napis;
    time = time + 1000 ?? 0; // 1000 Bo tutaj uzywam innej metody FadeIn
    setTimeout(() => {
      this.MainDisplay.classList.add("FadeIn");
    }, time);
  }
  static UkryjNapis(time) {
    setTimeout(() => {
      this.display.style.opacity = 0;
    }, time);
    setTimeout(() => {
      this.display.innerHTML = "";
    }, time + 1000);
  }
}
const isFirstVisitStored = localStorage.getItem("firstvisit");
let firstvisit = isFirstVisitStored === null || isFirstVisitStored === "true" || isFirstVisitStored === true;

function startNewGameIntroFlow() {
  const modal = document.querySelector("#intro-story-modal");
  const bodyEl = document.querySelector("#intro-story-body");
  const stepIndicator = document.querySelector("#intro-step-indicator");
  const nextBtn = document.querySelector("#intro-next-btn");
  const skipBtn = document.querySelector("#intro-skip-btn");

  if (!modal || !bodyEl) return;

  const slides = [
    {
      step: "Rozdział 1 z 3: Mroczne Przeznaczenie",
      text: "Planujesz zemstę na Piotrku Sodolskim, który zgładził Korisa Starego. Idąc jego tropem natrafiasz na ponurą jaskinię spowitą zapachem grzybów i prastarej magii. Postanawiasz wkroczyć w głąb podziemi i wymierzyć sprawiedliwość!"
    },
    {
      step: "Rozdział 2 z 3: Ekwipunek i Przetrwanie",
      text: "⚔️ Zdobywaj potężny rynsztunek i eliksiry. Klikaj <strong>LPM</strong> na przedmioty w ekwipunku, aby je założyć, lub <strong>PPM</strong> w Kramiku Kupca, aby je sprzedać.<br><br>🧪 Pamiętaj o używaniu Mikstury Zdrowia (Klawisz <strong>H</strong>) i przypinaniu zaklęć do Szybkiego Menu Magii!"
    },
    {
      step: "Rozdział 3 z 3: Runiczna Mapa Wyprawy",
      text: "🗺️ Twoim przewodnikiem jest <strong>Runiczna Mapa Wyprawy</strong>. Każde piętro to rozgałęziające się ścieżki: walki, groźne elity z ulepszonym lootem, sanktuaria ogniska i dylematy moralne. Wybierz mądrze swoją pierwszą komnatę!"
    }
  ];

  let currentSlide = 0;

  function renderSlide() {
    const s = slides[currentSlide];
    stepIndicator.textContent = s.step;
    bodyEl.innerHTML = s.text;
    if (currentSlide === slides.length - 1) {
      nextBtn.innerHTML = "Wkrocz do Lochu ➔";
    } else {
      nextBtn.innerHTML = "Dalej ➔";
    }
  }

  function finishIntro() {
    modal.classList.add("hidden");
    localStorage.setItem("firstvisit", "false");
    firstvisit = false;

    // Generowanie nowego piętra i natychmiastowe otwarcie mapy wyprawy
    if (typeof dungeonMap !== "undefined" && dungeonMap) {
      dungeonMap.generateNewFloor(1, 1);
      if (typeof dungeonMapUI !== "undefined" && dungeonMapUI) {
        dungeonMapUI.open(dungeonMap, false, onDungeonNodeSelected);
      }
    }
    save();
  }

  renderSlide();
  modal.classList.remove("hidden");

  nextBtn.onclick = () => {
    currentSlide++;
    if (currentSlide < slides.length) {
      renderSlide();
    } else {
      finishIntro();
    }
  };

  skipBtn.onclick = () => {
    finishIntro();
  };
}

if (firstvisit) {
  setTimeout(() => {
    startNewGameIntroFlow();
  }, 100);
}
function animateValue(obiekt, start, end, duration) {
  if (obiekt._animTimer) {
    clearInterval(obiekt._animTimer);
    obiekt._animTimer = null;
  }
  const isPlayer = obiekt === FirstHP;
  const maxVal = isPlayer
    ? liczmaxhp()
    : Math.max(Math.round(currentMonster?.maxhp || 0), Math.round(end), Math.round(start));
  const target = Math.round(end);
  let current = Math.round(start);
  if (current === target) {
    obiekt.innerHTML = `HP: ${target} / ${maxVal}`;
    return;
  }
  const increment = target > current ? 1 : -1;
  const stepTime = Math.max(1, Math.floor(duration / Math.abs(target - current)));
  const obj = obiekt;
  obj._animTimer = setInterval(function () {
    current += increment;
    obj.innerHTML = `HP: ${Math.round(current)} / ${maxVal}`;
    if ((increment > 0 && current >= target) || (increment < 0 && current <= target)) {
      current = target;
      obj.innerHTML = `HP: ${target} / ${maxVal}`;
      clearInterval(obj._animTimer);
      obj._animTimer = null;
      updatefightstats(gracz, currentMonster);
    }
  }, stepTime);
}

class CharacterSheetModal {
  constructor() {
    window.characterSheetModal = this;
    this.modal = document.querySelector("#character-sheet-modal");
    this.content = document.querySelector("#character-sheet-content");

    // Close buttons (bottom button and top header button)
    const closeButtons = new Set();
    document.querySelectorAll("#close-character-sheet-btn, .btn-close-character-sheet").forEach((btn) => {
      closeButtons.add(btn);
    });
    closeButtons.forEach((btn) => {
      if (btn.dataset.closeBound === "true") return;
      btn.dataset.closeBound = "true";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      });
    });

    // Close on backdrop click (overlay or outer modal wrapper)
    this.modal?.addEventListener("click", (e) => {
      if (e.target === this.modal || e.target?.classList.contains("dungeon-modal-overlay")) {
        this.close();
      }
    });

    // Keyboard shortcut: 'C' to toggle, 'Escape' to close
    window.addEventListener("keydown", (e) => {
      if (e.key === "c" || e.key === "C") {
        if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
        this.toggle();
      } else if (e.key === "Escape" && this.modal && !this.modal.classList.contains("hidden")) {
        this.close();
      }
    });

    // Bind all opening triggers
    this.bindTriggers();

    // Tooltips
    if (typeof tippy === "function") {
      tippy("#character-sheet-icon-bar", {
        content: "Karta Postaci (Klawisz C)",
        placement: "top",
      });
      tippy("#statystyki-header", {
        content: "Otwórz pełną Kartę Postaci (Klawisz C)",
        placement: "right",
      });
    }
  }

  bindTriggers() {
    const triggerSelectors = [
      "#open-character-sheet-btn",
      "#character-sheet-icon-bar",
      "#statystyki-header",
      ".btn-open-character-sheet",
      ".character-sheet-icon",
      ".statystyki-header",
    ];

    // Deduplicate DOM elements using a Set to prevent attaching multiple listeners to the same element
    const uniqueElements = new Set();
    triggerSelectors.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        if (el) uniqueElements.add(el);
      });
    });

    uniqueElements.forEach((el) => {
      if (el.dataset.sheetBound === "true") return;
      el.dataset.sheetBound = "true";
      el.style.cursor = "pointer";
      el.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.open();
      });
    });
  }

  toggle() {
    if (!this.modal) {
      this.modal = document.querySelector("#character-sheet-modal");
      this.content = document.querySelector("#character-sheet-content");
    }
    if (this.modal?.classList.contains("hidden")) {
      this.open();
    } else {
      this.close();
    }
  }

  open() {
    if (!this.modal) {
      this.modal = document.querySelector("#character-sheet-modal");
      this.content = document.querySelector("#character-sheet-content");
    }
    this.render();
    this.modal?.classList.remove("hidden");
  }

  close() {
    if (!this.modal) {
      this.modal = document.querySelector("#character-sheet-modal");
    }
    this.modal?.classList.add("hidden");
  }

  render() {
    if (!this.content) {
      this.content = document.querySelector("#character-sheet-content");
      if (!this.content) return;
    }

    try {
      const maxHp = typeof liczmaxhp === "function" ? Math.floor(liczmaxhp()) : 100;
      const currentHp = Math.round(gracz?.hp ?? 100);
      const baseAtk = gracz?.atak ?? 5;
      const buffMod = (typeof mods !== "undefined" && mods?.buffmoddmg) ? Number(mods.buffmoddmg) : 1;
      const effectiveAtk = Math.round(baseAtk * buffMod);
      const magicStat = gracz?.magia ?? 5;
      const astroStat = gracz?.astrologia ?? 5;
      const currentMana = gracz?.mana ?? 5;
      const astroTreeMana = (typeof astrologyTree !== "undefined" && typeof astrologyTree?.maximumMana === "function")
        ? astrologyTree.maximumMana()
        : magicStat;
      const bonusMana = gracz?.bonusMana || 0;
      const maxMana = getPlayerMaxMana();

      const equippedSword = (typeof wearingarray !== "undefined" && wearingarray[0]) ? wearingarray[0].item : null;
      const equippedArmor = (typeof wearingarray !== "undefined" && wearingarray[1]) ? wearingarray[1].item : null;
      const equippedRing = (typeof wearingarray !== "undefined" && wearingarray[2]) ? wearingarray[2].item : null;
      const equippedGauntlet = (typeof wearingarray !== "undefined" && wearingarray[3]) ? wearingarray[3].item : null;

      const astroCrit = (typeof astrologyTree !== "undefined" && astrologyTree?.modifiers?.criticalChance)
        ? astrologyTree.modifiers.criticalChance
        : 0;
      const swordCrit = (equipmentAffixes().critChance || 0) + (equippedSword?.enchantment?.id === "starforged" ? 10 : 0);
      const critChance = astroCrit + swordCrit;
      const enchantBonus = equippedGauntlet?.enchantBonusPercent || 0;

      const curFloor = (typeof stage !== "undefined" && stage && stage[1]) ? stage[1] : 1;
      const curWorld = (typeof stage !== "undefined" && stage && stage[0]) ? stage[0] : 1;
      const stageInfo = `Piętro ${curFloor}, Świat ${curWorld}`;
      const chamberNum = typeof nroffight !== "undefined" ? nroffight : 1;

      const spentHpYang = Number(typeof spendedonhealth !== "undefined" ? spendedonhealth : 0) * 10;
      const potionReady = typeof Healpot !== "undefined" && Healpot?.canheal;

      const swordDesc = equippedSword
        ? `${equippedSword.title || 'Broń'} <span style="color:${equippedSword.kolor || '#ffd700'}">[${equippedSword.rarity || 'Zwykły'}]</span> (+${equippedSword.atak || 0} Atak)`
        : '<span style="color:#777;">Pusty slot</span>';

      const armorDesc = equippedArmor
        ? `${equippedArmor.title || 'Zbroja'} <span style="color:${equippedArmor.kolor || '#ffd700'}">[${equippedArmor.rarity || 'Zwykły'}]</span> (+${equippedArmor.hp || 0} HP)`
        : '<span style="color:#777;">Pusty slot</span>';

      const ringDesc = equippedRing
        ? `${equippedRing.title || 'Pierścień'} <span style="color:${equippedRing.kolor || '#ffd700'}">[${equippedRing.rarity || 'Zwykły'}]</span> (+${equippedRing.astrologia || 0} Astro, +${equippedRing.magia || 0} Magia)`
        : '<span style="color:#777;">Pusty slot</span>';

      const gauntletDesc = equippedGauntlet
        ? `${equippedGauntlet.title || 'Rękawica'} <span style="color:${equippedGauntlet.kolor || '#ffd700'}">[${equippedGauntlet.rarity || 'Zwykły'}]</span> (+${equippedGauntlet.atak || 0} Atak, +${equippedGauntlet.enchantBonusPercent || 0}% Enchant)`
        : '<span style="color:#777;">Pusty slot</span>';

      this.content.innerHTML = `
        <div class="character-sheet-grid">
          <div class="sheet-section">
            <div class="sheet-section-title">❤️ Życie i Energia</div>
            <div class="stat-row"><span class="stat-name">Zdrowie (HP):</span><span class="stat-val ${currentHp <= maxHp * 0.3 ? 'negative' : 'positive'}">${currentHp} / ${maxHp}</span></div>
            <div class="stat-row"><span class="stat-name">Mana (MP):</span><span class="stat-val">${currentMana} / ${maxMana} ${bonusMana ? `<small style="color:#00e5ff;">(+${bonusMana})</small>` : ''}</span></div>
            <div class="stat-row"><span class="stat-name">Mikstura Leczenia:</span><span class="stat-val">${potionReady ? '<span class="positive">Gotowa (Spacja)</span>' : '<span class="negative">W odnowieniu</span>'}</span></div>
            <div class="stat-row"><span class="stat-name">Wydane Yang na HP:</span><span class="stat-val">${spentHpYang} Yang (+${spentHpYang} HP)</span></div>
          </div>

          <div class="sheet-section">
            <div class="sheet-section-title">⚔️ Bojowe i Magiczne</div>
            <div class="stat-row"><span class="stat-name">Atak Bazowy:</span><span class="stat-val">${baseAtk}</span></div>
            <div class="stat-row"><span class="stat-name">Atak Efektywny:</span><span class="stat-val positive">${effectiveAtk} (x${buffMod.toFixed(2)})</span></div>
            <div class="stat-row"><span class="stat-name">Magia (Czar):</span><span class="stat-val">${magicStat}</span></div>
            <div class="stat-row"><span class="stat-name">Astrologia:</span><span class="stat-val">${astroStat}</span></div>
            <div class="stat-row"><span class="stat-name">Szansa na Krytyk:</span><span class="stat-val">${critChance}%</span></div>
            <div class="stat-row"><span class="stat-name">Wzmocnienie Enchantów:</span><span class="stat-val positive">+${enchantBonus}%</span></div>
          </div>

          <div class="sheet-section" style="grid-column: 1 / -1;">
            <div class="sheet-section-title">🛡️ Założony Ekwipunek</div>
            <div class="stat-row">
              <span class="stat-name">🗡️ Broń:</span>
              <span class="stat-val">${swordDesc}</span>
            </div>
            <div class="stat-row">
              <span class="stat-name">🦺 Zbroja:</span>
              <span class="stat-val">${armorDesc}</span>
            </div>
            <div class="stat-row">
              <span class="stat-name">💍 Pierścień:</span>
              <span class="stat-val">${ringDesc}</span>
            </div>
            <div class="stat-row">
              <span class="stat-name">🥊 Rękawica:</span>
              <span class="stat-val">${gauntletDesc}</span>
            </div>
            <div class="stat-row" style="margin-top: 8px; border-top: 1px dashed rgba(255,255,255,0.2); padding-top: 6px;">
              <span class="stat-name">Lokalizacja / Postęp:</span>
              <span class="stat-val" style="color:#ffd700;">${stageInfo} • Komnata ${chamberNum}/5</span>
            </div>
          </div>
        </div>
      `;
    } catch (err) {
      console.error("Błąd generowania karty postaci:", err);
      this.content.innerHTML = `
        <div style="color: #ff6b6b; padding: 24px; font-size: 1.4rem; text-align: center;">
          Wystąpił błąd podczas ładowania statystyk bohatera.<br>
          <small style="color: #bbb;">${err.message}</small>
        </div>
      `;
    }
  }
}

combatStatus = new CombatStatus();
astrologyTree = new Phase3AstrologyTree();
treasureChestModal = new TreasureChestModal();
dungeonPathManager = new DungeonPathManager();
characterSheetModal = new CharacterSheetModal();
if (typeof DungeonMap !== "undefined") {
  dungeonMap = new DungeonMap();
}
if (typeof DungeonMapUI !== "undefined") {
  dungeonMapUI = new DungeonMapUI();
  dungeonMapUI.init();
}
load();
Healpot.CheckforHeal();
if (gold.amount != undefined) {
  gold.display.innerHTML = `<img src="img/coins.svg" alt="Amount of money">${gold.amount} Yangow`;
}
updatenumbers();
addbasestats();
wearingarray.forEach((item) => item.addlistenforunequip());
initDragAndDrop();
const hasRestoredEncounter = Boolean(
  typeof encounterManager !== "undefined" && 
  encounterManager.enemies && 
  encounterManager.enemies.length > 0
);

if (!hasRestoredEncounter && !firstvisit) {
  if (currentMonster.hp <= 0 || (!currentMonster.bossExist && !currentMonster.archetype)) {
    currentMonster.generujnowego();
    updatefightstats(gracz, currentMonster);
  }
  if (typeof encounterManager !== "undefined") {
    encounterManager.spawnEncounter(currentMonster.bossExist);
  }
}
// document.querySelector("#UFO").addEventListener("click", () => {
//   stage[0] = 1;
//   stage[1] = 10;
//   gracz.hp = 1000000000;
//   gracz.atak = 500;
//   nroffight = 5;
//   save();
// });
function DodajOpis(ArrayItem, type, subtype) {
  if (type === "sword") {
    if (subtype === "staff") {
      ArrayItem.item.getTooltipHtml = function () {
        const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
        return `
          ${this.title}${upgradeStr}<br>
          Astrologia: ${this.astrologia}<br>
          Magia: ${this.magia}<br>
          ${generateItemComparisonHtml(this)}
          <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
          Rarity: <span style="color:${this.kolor};">${this.rarity}</span>
        `;
      };
      ArrayItem.item.opis = function (parent) {
        this.nazwa = tippy(parent, {
          theme: "informacja",
          allowHTML: true,
          content: this.getTooltipHtml(),
          onShow: (instance) => {
            if (typeof this.getTooltipHtml === "function") {
              instance.setContent(this.getTooltipHtml());
            }
          },
        });
      };
    } else if (subtype === "sword") {
      ArrayItem.item.getTooltipHtml = function () {
        const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
        return `
          ${this.title}${upgradeStr}<br>
          Atak: ${this.atak}<br>
          ${swordAffixesTooltip(this.affixes)}
          ${swordEnchantmentTooltip(this.enchantment)}
          ${generateItemComparisonHtml(this)}
          <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
          Rarity: <span style="color:${this.kolor};">${this.rarity}</span>
        `;
      };
      ArrayItem.item.opis = function (parent) {
        this.nazwa = tippy(parent, {
          theme: "informacja",
          allowHTML: true,
          content: this.getTooltipHtml(),
          onShow: (instance) => {
            if (typeof this.getTooltipHtml === "function") {
              instance.setContent(this.getTooltipHtml());
            }
          },
        });
      };
    } else if (subtype === "Special") {
      ArrayItem.item.getTooltipHtml = function () {
        return `
          Replikator Atomowy<br>
          *To ten sam model którym Jarek Lichwała zreplikował atomy Małego Korisa.*<br>
          Rarity:<span class='Special'> Special</span><br>
          Atak: ${this.atak}<br>
          HP: ${this.hp}<br>
          Astrologia: ${this.astrologia}<br>
          Magia: ${this.magia}<br>
          ${generateItemComparisonHtml(this)}
          <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span>
        `;
      };
      ArrayItem.item.opis = function (parent) {
        this.nazwa = tippy(parent, {
          theme: "special",
          allowHTML: true,
          content: this.getTooltipHtml(),
          onShow: (instance) => {
            if (typeof this.getTooltipHtml === "function") {
              instance.setContent(this.getTooltipHtml());
            }
          },
        });
      };
    }
  } else if (type === "chestplate") {
    ArrayItem.item.getTooltipHtml = function () {
      const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${upgradeStr}<br>
        HP: ${this.hp}<br>
        ${formatItemAffixesTooltip(this.affixes)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor};">${this.rarity}</span>
      `;
    };
    ArrayItem.item.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
  } else if (type === "ring") {
    ArrayItem.item.getTooltipHtml = function () {
      const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${upgradeStr}<br>
        Astrologia: ${this.astrologia}<br>
        Magia: ${this.magia}<br>
        ${formatItemAffixesTooltip(this.affixes)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor};">${this.rarity}</span>
      `;
    };
    ArrayItem.item.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
  } else if (type === "gauntlet") {
    ArrayItem.item.getTooltipHtml = function () {
      const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${upgradeStr}<br>
        Atak: +${this.atak}<br>
        Bonus do Enchantów: +${this.enchantBonusPercent}%<br>
        ${gauntletAffixTooltip(this.affix)}
        ${formatItemAffixesTooltip(this.affixes)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor};">${this.rarity}</span>
      `;
    };
    ArrayItem.item.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
  } else if (type === "shield") {
    ArrayItem.item.getTooltipHtml = function () {
      const upgradeStr = this.upgradeLevel > 0 ? ` <span style="color:#ffd700;">(+${this.upgradeLevel})</span>` : "";
      return `
        ${this.title}${upgradeStr}<br>
        Blok Tarczy: +${this.blockBonus}% (Łącznie: ${Math.min(100, 50 + this.blockBonus)}% redukcji)<br>
        HP: +${this.hp}<br>
        ${formatItemAffixesTooltip(this.affixes)}
        ${generateItemComparisonHtml(this)}
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span><br>
        Rarity: <span style="color:${this.kolor};">${this.rarity}</span>
      `;
    };
    ArrayItem.item.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
  } else if (type === "book") {
    ArrayItem.item.getTooltipHtml = function () {
      return `
        Book of knowledge<br>
        Grants 1 point into: ${this.whatgives}<br>
        <span class='coins'><img src='img/coins.svg'>${this.price} Yangow</span>
      `;
    };
    ArrayItem.item.opis = function (parent) {
      this.nazwa = tippy(parent, {
        theme: "informacja",
        allowHTML: true,
        content: this.getTooltipHtml(),
        onShow: (instance) => {
          if (typeof this.getTooltipHtml === "function") {
            instance.setContent(this.getTooltipHtml());
          }
        },
      });
    };
  }
  ArrayItem.item.usunopis = function () {
    this.nazwa.destroy();
  };
}
function AddItem(itemobject, upgradeMin = 0, upgradeMax = 0) {
  const itemInstance = new itemobject();
  bronie.push(itemInstance);
  for (let i = 0; i < inventoryarray.length; i++) {
    if (inventoryarray[i].hasitem === false) {
      if (itemInstance.subtype !== "Special" && itemInstance.subtype !== "unique") {
        const isBoss = (bossloot === true);
        const isElite = (upgradeMax > 0);
        const range = getStageLootRollRange(undefined, isElite, isBoss);
        phase3LootUpliftNextRoll = true;
        itemInstance.wylosujstatystyki(range.min, range.max);
        bossloot = false;
      }
      if (upgradeMax > 0) {
        const upLevel = (upgradeMin === upgradeMax) ? upgradeMin : generateRandomNumber(upgradeMin, upgradeMax);
        if (upLevel > 0) {
          applyItemPreUpgrade(itemInstance, upLevel, upLevel);
        }
      }
      inventoryarray[i].item = itemInstance;
      setURL(inventoryarray[i].slot, inventoryarray[i].item.icon);
      inventoryarray[i].item.opis(inventoryarray[i].slot);
      inventoryarray[i].hasitem = true;
      updateDraggableAttributes();
      break;
    }
  }
}

class DevTools {
  constructor() {
    this.panel = document.querySelector("#dev-tools-panel");
    this.toggleBtn = document.querySelector("#dev-tools-toggle-btn");
    this.closeBtn = document.querySelector("#dev-tools-close");
    this.isOpen = false;
    this.init();
  }

  init() {
    this.toggleBtn?.addEventListener("click", () => this.toggle());
    this.closeBtn?.addEventListener("click", () => this.close());

    // Hotkey: F2 to toggle Dev Tools
    window.addEventListener("keydown", (e) => {
      if (e.key === "F2") {
        e.preventDefault();
        this.toggle();
      }
    });

    // Health (HP) Controls
    document.querySelector("#dev-hp-sub-50")?.addEventListener("click", () => this.adjustHp(-50));
    document.querySelector("#dev-hp-sub-10")?.addEventListener("click", () => this.adjustHp(-10));
    document.querySelector("#dev-hp-add-10")?.addEventListener("click", () => this.adjustHp(10));
    document.querySelector("#dev-hp-add-50")?.addEventListener("click", () => this.adjustHp(50));
    document.querySelector("#dev-hp-full")?.addEventListener("click", () => this.fullHp());
    document.querySelector("#dev-hp-set")?.addEventListener("click", () => {
      const val = parseInt(document.querySelector("#dev-hp-input")?.value, 10);
      if (!isNaN(val)) this.setHp(val);
    });
    document.querySelector("#dev-hp-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const val = parseInt(e.target.value, 10);
        if (!isNaN(val)) this.setHp(val);
      }
    });

    // Attack (Atak) Controls
    document.querySelector("#dev-atk-sub-20")?.addEventListener("click", () => this.adjustAtk(-20));
    document.querySelector("#dev-atk-sub-5")?.addEventListener("click", () => this.adjustAtk(-5));
    document.querySelector("#dev-atk-add-5")?.addEventListener("click", () => this.adjustAtk(5));
    document.querySelector("#dev-atk-add-20")?.addEventListener("click", () => this.adjustAtk(20));
    document.querySelector("#dev-atk-set")?.addEventListener("click", () => {
      const val = parseInt(document.querySelector("#dev-atk-input")?.value, 10);
      if (!isNaN(val)) this.setAtk(val);
    });
    document.querySelector("#dev-atk-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const val = parseInt(e.target.value, 10);
        if (!isNaN(val)) this.setAtk(val);
      }
    });

    // Magic / Mana Controls
    document.querySelector("#dev-mag-sub-20")?.addEventListener("click", () => this.adjustMagia(-20));
    document.querySelector("#dev-mag-sub-5")?.addEventListener("click", () => this.adjustMagia(-5));
    document.querySelector("#dev-mag-add-5")?.addEventListener("click", () => this.adjustMagia(5));
    document.querySelector("#dev-mag-add-20")?.addEventListener("click", () => this.adjustMagia(20));
    document.querySelector("#dev-mana-full")?.addEventListener("click", () => this.fullMana());
    document.querySelector("#dev-mag-set")?.addEventListener("click", () => {
      const val = parseInt(document.querySelector("#dev-mag-input")?.value, 10);
      if (!isNaN(val)) this.setMagia(val);
    });
    document.querySelector("#dev-mag-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const val = parseInt(e.target.value, 10);
        if (!isNaN(val)) this.setMagia(val);
      }
    });

    // Tactical potion shortcuts for repeatable manual QA.
    document.querySelectorAll("[data-dev-potion]").forEach(button => {
      button.addEventListener("click", () => {
        const potion = new ConsumablePotion(button.dataset.devPotion);
        if (addPotionToBelt(potion)) {
          showCombatEffect(`${potion.icon} ${potion.name}: DODANO DO PASA`, "enchant");
          save();
        } else {
          showCombatEffect("PAS MIKSTUR JEST PEŁNY", "status");
        }
      });
    });

    this.updateDisplay();
  }

  toggle() {
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  }

  open() {
    this.isOpen = true;
    this.panel?.classList.remove("hidden");
    this.updateDisplay();
  }

  close() {
    this.isOpen = false;
    this.panel?.classList.add("hidden");
  }

  adjustHp(amount) {
    if (!gracz) return;
    const baseMax = 100 + wearingarray.reduce((sum, slot) => sum + (slot?.hasitem ? slot.item?.hp || 0 : 0), 0) + ((typeof spendedonhealth !== "undefined" && spendedonhealth) ? spendedonhealth * 10 : 0);
    if (amount > 0) {
      const targetHp = Math.round(gracz.hp + amount);
      if (targetHp > baseMax + devToolsExtraMaxHp) {
        devToolsExtraMaxHp = targetHp - baseMax;
      }
      gracz.hp = targetHp;
    } else {
      gracz.hp = Math.max(1, Math.round(gracz.hp + amount));
    }
    this.sync();
  }

  setHp(val) {
    if (!gracz || val < 1) return;
    const baseMax = 100 + wearingarray.reduce((sum, slot) => sum + (slot?.hasitem ? slot.item?.hp || 0 : 0), 0) + ((typeof spendedonhealth !== "undefined" && spendedonhealth) ? spendedonhealth * 10 : 0);
    if (val > baseMax) {
      devToolsExtraMaxHp = val - baseMax;
    }
    gracz.hp = val;
    this.sync();
  }

  fullHp() {
    if (!gracz) return;
    gracz.hp = typeof liczmaxhp === "function" ? liczmaxhp() : 100;
    this.sync();
  }

  adjustAtk(amount) {
    if (!gracz) return;
    gracz.atak = Math.max(0, Math.round(gracz.atak + amount));
    this.sync();
  }

  setAtk(val) {
    if (!gracz || val < 0) return;
    gracz.atak = Math.round(val);
    this.sync();
  }

  adjustMagia(amount) {
    if (!gracz) return;
    gracz.magia = Math.max(0, Math.round(gracz.magia + amount));
    gracz.mana = Math.min(gracz.magia, Math.max(0, Math.round((gracz.mana ?? gracz.magia) + amount)));
    this.sync();
  }

  setMagia(val) {
    if (!gracz || val < 0) return;
    gracz.magia = Math.round(val);
    gracz.mana = Math.min(gracz.mana ?? val, gracz.magia);
    this.sync();
  }

  fullMana() {
    if (!gracz) return;
    gracz.mana = gracz.magia;
    this.sync();
  }

  sync() {
    if (typeof Spell !== "undefined" && Spell.SpellsArray) {
      Spell.SpellsArray.forEach((item) => item.RecalculateDmg?.());
    }
    if (typeof updatefightstats === "function" && typeof currentMonster !== "undefined") {
      updatefightstats(gracz, (typeof encounterManager !== "undefined" && encounterManager.currentTarget) || currentMonster);
    }
    if (typeof updatenumbers === "function") {
      updatenumbers();
    }
    if (typeof updateManaDisplay === "function") {
      updateManaDisplay();
    }
    if (window.characterSheetModal && window.characterSheetModal.isOpen) {
      window.characterSheetModal.render();
    }
    if (typeof save === "function") {
      save();
    }
    this.updateDisplay();
  }

  updateDisplay() {
    if (!gracz) return;
    const hpDisplay = document.querySelector("#dev-hp-display");
    const atkDisplay = document.querySelector("#dev-atk-display");
    const magDisplay = document.querySelector("#dev-mag-display");
    const maxHp = typeof liczmaxhp === "function" ? liczmaxhp() : 100;

    if (hpDisplay) hpDisplay.textContent = `${Math.round(gracz.hp)} / ${maxHp}`;
    if (atkDisplay) atkDisplay.textContent = `${Math.round(gracz.atak)}`;
    if (magDisplay) magDisplay.textContent = `${Math.round(gracz.mana ?? gracz.magia)} / ${Math.round(gracz.magia)}`;
  }
}

window.devTools = new DevTools();

window.RPG_GAME_BRIDGE = {
  get gracz() { return gracz; },
  get gold() { return gold; },
  get stage() { return stage; },
  set stage(val) { stage = val; },
  get level() { return level; },
  get freepoints() { return freepoints; },
  set freepoints(val) { freepoints = val; },
  get bar() { return bar; },
  get wearingarray() { return wearingarray; },
  get inventoryarray() { return inventoryarray; },
  get playerPotionBelt() { return playerPotionBelt; },
  get Healpot() { return Healpot; },
  get astrologyTree() { return astrologyTree; },
  get Spell() { return typeof Spell !== "undefined" ? Spell : null; },
  get shop() { return typeof sklep !== "undefined" ? sklep : null; },
  get blacksmithModal() { return window.blacksmithModal || null; },
  get Dialog() { return typeof Dialog !== "undefined" ? Dialog : null; },
  get ConsumablePotion() { return ConsumablePotion; },
  itemClasses: {
    Miecz,
    Staff,
    Chestplate,
    Ring,
    Gauntlet,
    Shield,
    KoronaWladcy: typeof KoronaWladcy !== "undefined" ? KoronaWladcy : null,
    EgidaIgnisa: typeof EgidaIgnisa !== "undefined" ? EgidaIgnisa : null,
    SzczypceIgnisa: typeof SzczypceIgnisa !== "undefined" ? SzczypceIgnisa : null,
    OstrzeZgladzonedoKrola: typeof OstrzeZgladzonedoKrola !== "undefined" ? OstrzeZgladzonedoKrola : null,
    SerceWulkanu: typeof SerceWulkanu !== "undefined" ? SerceWulkanu : null,
    PlaszczPustki: typeof PlaszczPustki !== "undefined" ? PlaszczPustki : null,
    ReplikatorAtomowy: typeof ReplikatorAtomowy !== "undefined" ? ReplikatorAtomowy : null
  },
  equipmentAffixes: () => equipmentAffixes(),
  liczmaxhp: () => liczmaxhp(),
  updatenumbers: () => updatenumbers(),
  updateManaDisplay: () => updateManaDisplay(),
  checkforpoint: () => checkforpoint(),
  updatelevel: () => typeof updatelevel === "function" && updatelevel(),
  updatestage: () => typeof updatestage === "function" && updatestage(),
  save: () => save(),
  unlockBlacksmith: () => unlockBlacksmith(),
  renderAlchemyBeltUI: () => typeof renderAlchemyBeltUI === "function" && renderAlchemyBeltUI(),
  renderActiveBuffs: () => typeof renderActiveBuffs === "function" && renderActiveBuffs(),
  addSpecificItem: (item) => addSpecificItem(item),
  getStageLootRollRange: (s, isElite, isBoss) => getStageLootRollRange(s, isElite, isBoss),
  applyItemPreUpgrade: (item, minLvl, maxLvl) => applyItemPreUpgrade(item, minLvl, maxLvl),
  generateRandomNumber: (min, max) => generateRandomNumber(min, max),
  setURL: (slot, url) => setURL(slot, url),
  updateDraggableAttributes: () => updateDraggableAttributes(),
  hasFreeInventorySlot: () => inventoryarray.some((s) => s && !s.hasitem),
  createRolledItem(className, stageNum, isElite, isBoss, upMin, upMax) {
    const Cls = this.itemClasses[className] || Miecz;
    const item = new Cls();
    if (typeof bronie !== "undefined" && Array.isArray(bronie)) bronie.push(item);
    if (item.subtype !== "Special" && item.subtype !== "unique") {
      const range = getStageLootRollRange(stageNum, isElite, isBoss);
      phase3LootUpliftNextRoll = true;
      item.wylosujstatystyki(range.min, range.max);
    }
    if (upMax > 0) {
      const lvl = upMin === upMax ? upMin : generateRandomNumber(upMin, upMax);
      if (lvl > 0) applyItemPreUpgrade(item, lvl, lvl);
    }
    return item;
  }
};
