export const VERSION = 1;
export const CAMPAIGN = {
  floors: 5,
  targetFloors: 25,
  startingHp: 100,
  startingMana: 6,
  startingGold: 25,
  charges: 2,
  enemyGrowthPerFloor: 0.1,
  // Each entry is one floor; nested arrays mean one seeded choice from that pool.
  route: [
    ["fight"],
    ["fight", ["event", "shop", "camp"], "elite"],
    ["fight", ["event", "shop", "camp"], "elite"],
    ["camp", "elite", "shop"],
    ["boss"],
  ],
};
export const ITEMS = {
  sword: {
    slot: "weapon",
    name: "Ostrze Wędrowca",
    icon: "⚔️",
    damage: 12,
    description: "12 obrażeń fizycznych za 1 PA.",
  },
  axe: {
    slot: "weapon",
    name: "Topór Przełamania",
    icon: "🪓",
    damage: 20,
    cost: 2,
    pierce: true,
    description: "20 obrażeń za 2 PA. Ignoruje pancerz.",
  },
  wand: {
    slot: "weapon",
    name: "Żarząca Różdżka",
    icon: "🔥",
    damage: 9,
    burn: 3,
    description: "9 obrażeń i Podpalenie 3 przez 2 tury. 1 PA.",
  },
  shield: {
    slot: "defense",
    name: "Tarcza Strażnika",
    icon: "🛡️",
    block: 13,
    description:
      "13 Bloku za 1 PA. Blok sumuje się i znika na początku twojej tury.",
  },
  cloak: {
    slot: "defense",
    name: "Płaszcz Odwetu",
    icon: "🌙",
    block: 8,
    riposte: 5,
    description:
      "8 Bloku i +5 obrażeń następnego ataku bronią. 1 PA. Przygotowanie nie kumuluje się.",
  },
  plate: {
    slot: "defense",
    name: "Płyta Bastionu",
    icon: "🏰",
    block: 19,
    cost: 2,
    description:
      "19 Bloku za 2 PA i 2 stałego pancerza przeciw bezpośrednim trafieniom.",
  },
  ember: {
    slot: "grimoire",
    name: "Księga Żaru",
    icon: "📕",
    spells: ["spark", "fireball"],
    description: "Iskra i Kula Ognia. Każdy czar raz na turę.",
  },
  frost: {
    slot: "grimoire",
    name: "Kodeks Szronu",
    icon: "📘",
    spells: ["frostbolt", "detonate"],
    description:
      "Szron i Detonacja. Przygotuj cel, potem zdecyduj, kiedy zużyć Podpalenie.",
  },
  blood: {
    slot: "grimoire",
    name: "Relikt Krwi",
    icon: "📜",
    spells: ["blood", "ward"],
    description: "Magia Krwi i Osłona. Życie jest skończonym zasobem wyprawy.",
  },
  belt: {
    slot: "belt",
    name: "Pas Podróżnika",
    icon: "🧪",
    description:
      "Mikstura: 50% maks. HP, 1 PA i 1 ładunek. Raz na walkę. Ładunki nie wracają po zwycięstwie.",
  },
};
export const SPELLS = {
  spark: {
    name: "Iskra",
    icon: "✨",
    ap: 1,
    mana: 2,
    damage: 15,
    text: "15 obrażeń. Bez statusu.",
  },
  fireball: {
    name: "Kula Ognia",
    icon: "🔥",
    ap: 2,
    mana: 3,
    damage: 19,
    burn: 5,
    text: "19 obrażeń i Podpalenie 5 przez 2 tury.",
  },
  frostbolt: {
    name: "Szron",
    icon: "❄️",
    ap: 1,
    mana: 2,
    damage: 8,
    chill: true,
    text: "8 obrażeń. Chill osłabia następny atak celu o 30%.",
  },
  detonate: {
    name: "Detonacja",
    icon: "💥",
    ap: 2,
    mana: 2,
    damage: 10,
    detonate: true,
    text: "10 obrażeń. Zużywa Podpalenie i natychmiast zadaje jego pozostałe obrażenia.",
  },
  blood: {
    name: "Magia Krwi",
    icon: "🩸",
    ap: 2,
    mana: 0,
    damage: 20,
    hp: 0.12,
    text: "20 obrażeń. Koszt: 12% maks. HP. Nie można opłacić ostatnim HP.",
  },
  ward: {
    name: "Osłona",
    icon: "🔷",
    ap: 1,
    mana: 2,
    block: 18,
    text: "18 Bloku do początku twojej następnej tury.",
  },
};
export const GEMS = {
  ignite: {
    name: "Żar",
    icon: "🔥",
    slots: ["weapon"],
    text: "Atak nakłada Podpalenie 3 przez 2 tury. Kolejne aplikacje odświeżają czas; mocniejsza zastępuje słabszą.",
  },
  echo: {
    name: "Podwójne Cięcie",
    icon: "⚔️",
    slots: ["weapon"],
    text: "Dwa trafienia po 60% mocy. Pancerz działa na każde trafienie; efekty przy akcji tylko raz.",
  },
  chain: {
    name: "Rozszczepienie",
    icon: "⛓️",
    slots: ["weapon"],
    text: "Trafia drugi żywy cel za 50% obrażeń głównego trafienia. Nie powiela statusów.",
  },
  chill: {
    name: "Lodowa Krawędź",
    icon: "❄️",
    slots: ["weapon"],
    text: "Atak nakłada Chill: następny atak wroga -30%.",
  },
  riposte: {
    name: "Kontratak",
    icon: "↩️",
    slots: ["defense"],
    text: "Po faktycznym pochłonięciu obrażeń Blokiem zadaje atakującemu 5 obrażeń. Raz na rundę.",
  },
  cast: {
    name: "Zaklęcie Osłony",
    icon: "🔮",
    slots: ["defense"],
    text: "Po pochłonięciu obrażeń Blokiem rzuca pierwszy czar grimuaru z 50% siły, płacąc Manę i limit użycia. Raz na rundę. Nie uruchamia kolejnych triggerów.",
  },
  focus: {
    name: "Skupienie",
    icon: "💠",
    slots: ["grimoire"],
    text: "Czary kosztują o 1 Manę mniej (min. 1, Magia Krwi pozostaje za 0 Many).",
  },
  cleanse: {
    name: "Oczyszczenie",
    icon: "🌿",
    slots: ["belt"],
    text: "Mikstura usuwa Podpalenie i daje 6 Bloku.",
  },
};
export const AFFIXES = {
  hunter: {
    slot: "weapon",
    name: "Łowcy",
    text: "Ręczny atak bronią: +4 obrażenia przeciw celowi z Podpaleniem.",
  },
  sacrifice: {
    slot: "weapon",
    name: "Ofiarniczy",
    text: "Ręczny atak bronią: +5 obrażeń, kosztuje dodatkowo 3 HP. Koszt nie może zabić.",
  },
  patient: {
    slot: "weapon",
    name: "Cierpliwy",
    text: "Ręczny atak bronią: +5 obrażeń, jeśli poprzednią akcją w tej turze była Obrona.",
  },
  steady: {
    slot: "defense",
    name: "Niezachwiany",
    text: "Pierwsza Obrona w turze daje dodatkowo 5 Bloku.",
  },
  thorn: {
    slot: "defense",
    name: "Ciernisty",
    text: "Obrona daje o 2 mniej Bloku; pochłonięcie trafienia odpala 4 obrażenia kontrataku, raz na rundę.",
  },
  frugal: {
    slot: "grimoire",
    name: "Oszczędny",
    text: "Pierwszy ręcznie rzucony czar w turze kosztuje o 1 Manę mniej. Magia Krwi bez zmian.",
  },
  ritual: {
    slot: "grimoire",
    name: "Rytualny",
    text: "Ręczny czar po ataku bronią: +4 obrażenia.",
  },
  reserve: {
    slot: "belt",
    name: "Przezorny",
    text: "Mikstura daje dodatkowo 10 Bloku, ale leczy 40% zamiast 50% maks. HP.",
  },
};
export const KEYSTONES = {
  furnace: {
    path: "Płomień",
    name: "Piec",
    icon: "🔥",
    text: "Twoje Podpalenie +2 obrażenia na turę. Bezpośrednie obrażenia broni i czarów -2.",
  },
  ash: {
    path: "Płomień",
    name: "Popielny Wybuch",
    icon: "💥",
    text: "Ręczny atak bronią zużywa Podpalenie celu i zadaje jego pozostałe obrażenia. Nie może w tej samej akcji nałożyć nowego Podpalenia.",
  },
  bastion: {
    path: "Bastion",
    name: "Twierdza",
    icon: "🏰",
    text: "Obrona +5 Bloku. Atak bronią -3 obrażenia.",
  },
  counter: {
    path: "Bastion",
    name: "Odwet",
    icon: "↩️",
    text: "Obrona przygotowuje +6 obrażeń następnego ataku bronią. Nie kumuluje się. Zaczynasz turę z 1 PA mniej, jeśli poprzednio nie użyłeś broni.",
  },
  weave: {
    path: "Tajemna",
    name: "Przeplot",
    icon: "✨",
    text: "Naprzemienne ręczne ataki bronią i czary: +5 obrażeń. Powtórzenie tej samej rodziny: -3 obrażenia.",
  },
  reservoir: {
    path: "Tajemna",
    name: "Rezerwuar",
    icon: "🔷",
    text: "Maks. Mana +3 i regeneracja Many +1 na turę. Obrona daje o 4 mniej Bloku.",
  },
};
export const ENEMIES = {
  raider: {
    name: "Topornik",
    hp: 38,
    armor: 0,
    sprite: "orc",
    intents: [
      { name: "Zamach", damage: 10 },
      { name: "Ciężkie cięcie", damage: 16 },
    ],
  },
  guard: {
    name: "Strażnik",
    hp: 45,
    armor: 2,
    sprite: "soldier",
    intents: [
      { name: "Pchnięcie", damage: 9 },
      { name: "Osłona", block: 10 },
      { name: "Szarża", damage: 17 },
    ],
  },
  cultist: {
    name: "Żarownik",
    hp: 30,
    armor: 0,
    sprite: "blood_monster",
    intents: [
      { name: "Płomień", damage: 8, burn: 3 },
      { name: "Pocisk", damage: 12 },
    ],
  },
  elite: {
    name: "Egzekutor",
    hp: 83,
    armor: 2,
    sprite: "demon",
    intents: [
      { name: "Rozdarcie", damage: 15 },
      { name: "Przygotowanie", block: 8 },
      { name: "Egzekucja", damage: 26 },
    ],
  },
  boss: {
    name: "Król Szkieletów",
    hp: 155,
    armor: 2,
    sprite: "boss_skeleton_king",
    intents: [
      { name: "Królewskie cięcie", damage: 18 },
      { name: "Kościana osłona", block: 14 },
      { name: "Wyrok", damage: 28 },
    ],
    phase2: [
      { name: "Furia króla", damage: 26 },
      { name: "Płonący wyrok", damage: 20, burn: 4 },
    ],
  },
};
export const SLOT_NAMES = {
  weapon: "Broń",
  defense: "Obrona",
  grimoire: "Grimuar",
  belt: "Pas",
};
