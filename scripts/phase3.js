/* Phase 3 data and deterministic rules shared by the browser and Node tests. */
(function (root) {
  const PATHS = [
    { id: "iron", name: "Droga Żelaza", image: "docs/phase3-astrology/assets/iron.png", color: "#dca777", tagline: "Impet, pancerz i naładowane cięcia", nodes: [
      { id: "ironCore", name: "Impet", kind: "core", max: 25, effect: r => `Ataki mieczem budują Impet (maks. 3); ${fmt(r * .6)}% obrażeń fizycznych za pełny Impet.` },
      { id: "ironPierce", name: "Rozłupywanie", kind: "branch", max: 25, effect: r => `Przebicie pancerza: ${fmt(r * 1.2)}%.` },
      { id: "ironCharge", name: "Ciężar Ostrza", kind: "branch", max: 25, effect: r => `Naładowany cios enchantu: +${fmt(r)}% obrażeń.` },
      { id: "ironMastery", name: "Przełamanie", kind: "mastery", max: 1, cost: 5, effect: r => r ? "3 Impetu odsłania cel: następne trafienie +25%." : "Zużyj 3 Impetu, aby odsłonić cel." }
    ]},
    { id: "shadow", name: "Droga Cienia", image: "docs/phase3-astrology/assets/shadow.png", color: "#b894f6", tagline: "Krytyki, egzekucje i oznaczanie słabości", nodes: [
      { id: "shadowCore", name: "Zabójczy Instynkt", kind: "core", max: 25, effect: r => `Szansa na krytyk ataków i czarów: +${fmt(r * .6)} pp.` },
      { id: "shadowCrit", name: "Egzekutor", kind: "branch", max: 25, effect: r => `Mnożnik krytyka: +${fmt(r * 1.6)} pp.` },
      { id: "shadowWeak", name: "Łowca Słabości", kind: "branch", max: 25, effect: r => `Krytyk przeciw celowi ze statusem: +${fmt(r * .8)}% obrażeń.` },
      { id: "shadowMastery", name: "Wyrok", kind: "mastery", max: 1, cost: 5, effect: r => r ? "Krytyk oznacza osłabiony cel; następne trafienie ignoruje pancerz." : "Odblokuj oznaczanie słabych celów." }
    ]},
    { id: "flame", name: "Droga Płomienia", image: "docs/phase3-astrology/assets/flame.png", color: "#ff9863", tagline: "Podpalenie, podtrzymanie i rozgorzenie", nodes: [
      { id: "flameCore", name: "Żar", kind: "core", max: 25, effect: r => `Podpalenie z astrologii; obrażenia podpalenia +${r}%.` },
      { id: "flameDuration", name: "Długi Żar", kind: "branch", max: 25, effect: r => `Czas podpalenia: +${r >= 25 ? 2 : r >= 10 ? 1 : 0} tur.` },
      { id: "flameDirect", name: "Podsycanie", kind: "branch", max: 25, effect: r => `Ogień przeciw płonącym: +${fmt(r * .8)}%.` },
      { id: "flameMastery", name: "Rozgorzenie", kind: "mastery", max: 1, cost: 5, effect: r => r ? "Trafienie płonącego celu uruchamia jeden dodatkowy tick na akcję." : "Odblokuj dodatkowy tick podpalenia." }
    ]},
    { id: "venom", name: "Droga Żmijowego Jadu", image: "docs/phase3-astrology/assets/venom.png", color: "#87dfa4", tagline: "Stosy trucizny, osłabienie i zakażone rany", nodes: [
      { id: "venomCore", name: "Toksyna", kind: "core", max: 25, effect: r => `Pierwsze trafienie akcji nakłada jad; obrażenia jadu +${r}%.` },
      { id: "venomStacks", name: "Silna Dawka", kind: "branch", max: 25, effect: r => `Limit jadu: +${r >= 25 ? 2 : r >= 10 ? 1 : 0}.` },
      { id: "venomWeaken", name: "Osłabienie", kind: "branch", max: 25, effect: r => `Pełne stosy zmniejszają atak do ${fmt(r * .6)}%.` },
      { id: "venomMastery", name: "Zakażona Rana", kind: "mastery", max: 1, cost: 5, effect: r => r ? "Trafienie przy 3 stosach wzmacnia następny tick jadu o 50%." : "Odblokuj zakażanie ran." }
    ]},
    { id: "arcane", name: "Droga Tajemna", image: "docs/phase3-astrology/assets/arcane.png", color: "#aaa0ff", tagline: "Rotacja czarów, rezonans i ekonomia many", nodes: [
      { id: "arcaneCore", name: "Rezonans", kind: "core", max: 25, effect: r => `Obrażenia czarów: +${r}%. Różne czary budują Rezonans.` },
      { id: "arcaneCost", name: "Oszczędne Formuły", kind: "branch", max: 25, effect: r => `Koszt many: -${fmt(r * .6)}%.` },
      { id: "arcaneMana", name: "Pojemne Źródło", kind: "branch", max: 25, effect: r => `Maksymalna mana: +${r}.` },
      { id: "arcaneMastery", name: "Konwergencja", kind: "mastery", max: 1, cost: 5, effect: r => r ? "Po 3 Rezonansu następny czar kosztuje połowę i zadaje +25%." : "Odblokuj Konwergencję." }
    ]},
    { id: "frost", name: "Droga Mrozu", image: "docs/phase3-astrology/assets/frost.png", color: "#98e8f5", tagline: "Chill, kruche cele i Pęknięcie", nodes: [
      { id: "frostCore", name: "Szron", kind: "core", max: 25, effect: r => `Chill zmniejsza następny atak o ${r ? fmt(5 + (r - 1) * .625) : 0}%.` },
      { id: "frostPhysical", name: "Kruchy Lód", kind: "branch", max: 25, effect: r => `Fizyczne obrażenia przeciw chilled: +${fmt(r * .8)}%.` },
      { id: "frostMagic", name: "Lodowa Soczewka", kind: "branch", max: 25, effect: r => `Czary przeciw chilled: +${fmt(r * .8)}%.` },
      { id: "frostMastery", name: "Pęknięcie", kind: "mastery", max: 1, cost: 5, effect: r => r ? "Krytyk lub enchant rozbija Chill za 30% trafienia; cel zyskuje Odwilż." : "Odblokuj rozbijanie Chill." }
    ]},
    { id: "bastion", name: "Droga Bastionu", image: "docs/phase3-astrology/assets/bastion.png", color: "#9abff3", tagline: "Redukcja, blok, riposta i bariery", nodes: [
      { id: "bastionCore", name: "Księżycowa Osłona", kind: "core", max: 25, effect: r => `Otrzymywane obrażenia: -${r}%.` },
      { id: "bastionRiposte", name: "Odwet", kind: "branch", max: 25, effect: r => `Następny atak po bloku: +${r}% obrażeń.` },
      { id: "bastionBarrier", name: "Strażnik", kind: "branch", max: 25, effect: r => `Blok tworzy barierę do ${fmt(r * .4)}% Max HP.` },
      { id: "bastionMastery", name: "Twierdza", kind: "mastery", max: 1, cost: 5, effect: r => r ? "Ripostę może zużyć czar; po niej bariera 5% Max HP." : "Odblokuj magiczną ripostę." }
    ]},
    { id: "alchemy", name: "Droga Alchemii", image: "docs/phase3-astrology/assets/alchemy.png", color: "#79dccd", tagline: "Mikstury, regeneracja i nadleczenie", nodes: [
      { id: "alchemyCore", name: "Pełne Naczynie", kind: "core", max: 25, effect: r => `Mikstura zdrowia odnawia całe HP raz na walkę i daje barierę ${fmt(r * .4)}% Max HP.` },
      { id: "alchemyHot", name: "Długie Działanie", kind: "branch", max: 25, effect: r => `Leczenie w czasie: +${r}% siły.` },
      { id: "alchemyCatalyst", name: "Katalizator", kind: "branch", max: 25, effect: r => `Dozwolona siła mikstur taktycznych: +${fmt(r * .8)}%.` },
      { id: "alchemyMastery", name: "Druga Skóra", kind: "mastery", max: 1, cost: 5, effect: r => r ? "Mikstura zdrowia oczyszcza statusy i dodaje 15% Max HP bariery; nadleczenie z Heal również tworzy barierę." : "Odblokuj oczyszczenie i barierę po miksturze." }
    ]},
    { id: "wealth", name: "Droga Bogactwa", image: "docs/phase3-astrology/assets/wealth.png", color: "#edcc7d", tagline: "Yangi, handel i lepszy łup", nodes: [
      { id: "wealthCore", name: "Złoty Szlak", kind: "core", max: 25, effect: r => `Yangi z nagród: +${r}%.` },
      { id: "wealthDiscount", name: "Kupiecki Instynkt", kind: "branch", max: 25, effect: r => `Ceny przedmiotów i mikstur: -${fmt(r * .6)}%.` },
      { id: "wealthLoot", name: "Poszukiwacz", kind: "branch", max: 25, effect: r => `Szansa podniesienia zwykłego łupu: ${fmt(r * .8)}%.` },
      { id: "wealthMastery", name: "Dywidenda", kind: "mastery", max: 1, cost: 5, effect: r => r ? "Zakup przygotowuje barierę 10% Max HP na następną walkę." : "Odblokuj Dywidendę." }
    ]}
  ];
  const STAFF_ENCHANTS = {
    arcane_singularity: { id: "arcane_singularity", name: "Osobliwość Tajemna", color: "#aaa0ff", description: "Co 3. czar ofensywny: eteryczny impuls +50% bazowych obrażeń i zwrot do 2 wydanej many." },
    frostflame: { id: "frostflame", name: "Mroźny Płomień", color: "#79dccd", description: "Czary ofensywne nakładają Podpalenie oraz Chill -20% na następny atak." },
    stormlord: { id: "stormlord", name: "Władca Piorunów", color: "#ffe775", description: "Czary tworzą błyskawice łańcuchowe i mają 20% szansy ogłuszyć główny cel." }
  };
  const RING_RUNES = {
    deep_resonance: { id: "deep_resonance", name: "Głębokiego Rezonansu", applies: "all", stat: "staffEnchantBonus" },
    emberfrost: { id: "emberfrost", name: "Żarzącego Szronu", applies: "frostflame", stat: "staffBurnBonus" },
    storm_guide: { id: "storm_guide", name: "Przewodnika Burzy", applies: "stormlord", stat: "chainBonus" },
    saved_spark: { id: "saved_spark", name: "Zachowanej Iskry", applies: "all", stat: "manaRefundChance" }
  };
  const RARITY_POWER = { Common: [10,15], Rare: [16,25], Epic: [26,40], Legendary: [45,60] };
  const LEGACY_POWER = { Common: 13, Rare: 21, Epic: 33, Legendary: 53 };
  function fmt(n) { return Number.isInteger(n) ? n : Number(n.toFixed(1)); }
  function rollInt(min, max, rng = Math.random) { return Math.floor(rng() * (max - min + 1)) + min; }
  function rollStaffEnchant(rarity, rng = Math.random) {
    const chance = { Common: .25, Rare: .5, Epic: .75, Legendary: 1 }[rarity] || 0;
    if (rng() >= chance) return null;
    const list = Object.values(STAFF_ENCHANTS);
    return { ...list[Math.min(list.length - 1, Math.floor(rng() * list.length))] };
  }
  function migrateRing(ring) {
    if (!ring || ring.type !== "ring") return ring;
    if (!Number.isFinite(ring.staffEnchantPowerPercent)) ring.staffEnchantPowerPercent = LEGACY_POWER[ring.rarity] || 0;
    if (typeof ring.ringRune === "undefined") ring.ringRune = null;
    ring.phase3RingVersion = 1;
    return ring;
  }
  function hasNegativeStatus(target) { return Boolean(target && (target.burn || target.affixChill || target.poison?.stacks > 0 || target.shadowMarked || target.stunned)); }
  function poisonLimit(astro, gauntlet) { return 5 + (gauntlet?.affix?.id === "venom_claws" ? 2 : 0) + (astro?.rank?.("venomStacks") >= 25 ? 2 : astro?.rank?.("venomStacks") >= 10 ? 1 : 0); }
  const api = { PATHS, STAFF_ENCHANTS, RING_RUNES, RARITY_POWER, LEGACY_POWER, rollInt, rollStaffEnchant, migrateRing, hasNegativeStatus, poisonLimit };
  root.Phase3Rules = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
