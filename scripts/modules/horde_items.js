/* Moduł Fabryki Przedmiotów, Unikatów i Normalizacji Statystyk (Horda Podziemi).
 * Odpowiada za: losowanie sprzętu (generateItem), generowanie Unikatów Bossów/Świata, migrację starych zapisów i wyliczanie statystyk efektywnych.
 * Przyjmuje: dane z Game.Config, Game.Data, Game.Math oraz ContentCatalog; nie przechowuje ani nie mutuje globalnego stanu gry.
 * Eksportuje: window.Game.Items (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.Items = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const Config = (root && root.Game && root.Game.Config)
    || (typeof require === "function" ? require("./horde_config.js") : null);
  const Data = (root && root.Game && root.Game.Data)
    || (typeof require === "function" ? require("./horde_data.js") : null);
  const MathUtil = (root && root.Game && root.Game.Math)
    || (typeof require === "function" ? require("./horde_math.js") : null);

  const {
    MAX_PLAYER_LEVEL,
    ContentCatalog,
    WEAPON_CLASS_IDS,
    getMapMonsterLevel,
    computeScaledArmorRating
  } = Config;
  const {
    ENEMIES,
    EXPANSION_ENEMIES,
    RARITIES,
    ITEM_NAMES
  } = Data;
  const { clamp, pick } = MathUtil;

  function getWeaponClassDef(id) {
    if (ContentCatalog && typeof ContentCatalog.resolveWeaponClass === "function") {
      return ContentCatalog.resolveWeaponClass(id || "sword");
    }
    return {
      id: id || "sword",
      name: id === "staff" ? "Kostur" : "Miecz",
      attackStyle: id === "staff" ? "bolt" : "cleave",
      range: id === "staff" ? 380 : 135,
      attackSpeedMul: id === "staff" ? 0.88 : 1.0,
      damageScale: { atkMul: id === "staff" ? 0.62 : 1.0, spellMul: id === "staff" ? 1.35 : 0.55, critBonus: 2, critDmgBonus: 0 },
      attackParams: { arcDeg: 125, maxTargets: 4, knockback: 26, projectileSpeed: id === "staff" ? 540 : 0, pierceCount: 0, hitsPerSwing: 1, slamRadius: id === "staff" ? 48 : 0 },
      svgIcon: id === "staff" ? "staff" : "sword",
      accentColor: id === "staff" ? "#a78bfa" : "#fb923c"
    };
  }

  function getEnemyDef(key) {
    return ENEMIES[key] || EXPANSION_ENEMIES[key] || ENEMIES.crypt_guard;
  }

  function itemIconFor(slot, rarityKey, isStaff, rng, weaponClassId, offhandSubtype) {
    if (ContentCatalog && typeof ContentCatalog.getGearIcon === "function") {
      return ContentCatalog.getGearIcon(slot, rarityKey, {
        weaponClass: weaponClassId || (isStaff ? "staff" : "sword"),
        isStaff,
        offhandSubtype
      }, rng);
    }
    const n = (max) => 1 + Math.floor(rng() * max);
    if (slot === "weapon") {
      return isStaff
        ? `img/icons/v2/staves/staff_${n(8)}.png`
        : `img/icons/v2/swords/sword_${n(8)}.png`;
    }
    if (slot === "shield") return `img/icons/v2/shields/shield_${n(8)}.png`;
    if (slot === "helmet") return `img/icons/v2/helmets/helmet_${n(8)}.png`;
    if (slot === "armor") return `img/icons/v2/armors/armor_${n(8)}.png`;
    if (slot === "boots") return `img/icons/v2/boots/boots_${n(8)}.png`;
    if (slot === "amulet") return `img/icons/v2/amulets/amulet_${n(8)}.png`;
    return `img/icons/v2/rings/ring_${n(8)}.png`;
  }

  function generateItem(tier, forcedSlot, isElite, isBoss, rng, opts = {}) {
    const slot = forcedSlot || pick(["weapon", "shield", "helmet", "armor", "boots", "amulet", "ring"], rng);
    // v0.6.0 True ARPG Economy & Rarity Rebalance:
    // -90% drop spam, Epic ~1 per 3-4 Nightmare runs, Legendary ~1 per 6-8 Nightmare runs (~50 runs Full Legendary, ~100 BiS!)
    const diffId = opts.difficulty || "normal";
    const diffRarityMul = diffId === "nightmare" ? 1.0 : diffId === "hard" ? 0.78 : 0.58;
    const baseMLvl = Number.isFinite(opts.itemLevel)
      ? Math.max(1, Math.round(opts.itemLevel))
      : Math.max(1, getMapMonsterLevel(tier || 1, diffId) + (isBoss ? 2 : isElite ? 1 : 0));
    const reqLevel = opts.isStarter
      ? 1
      : clamp(baseMLvl <= 2 ? 1 : Math.floor(baseMLvl * 0.86), 1, MAX_PLAYER_LEVEL);

    const rarBonus = Math.max(0, opts.rarityBonus || 0);
    const modFactor = 1 + Math.min(0.45, rarBonus * 0.02);
    const minRare = Boolean(opts.minRare || opts.forceEmpowered);
    let legChance = 0;
    let epicChance = 0;
    let rareChance = 0;

    if (opts.forcedRarityKey === "legendary") {
      legChance = 1; epicChance = 0; rareChance = 1;
    } else if (opts.forcedRarityKey === "epic") {
      legChance = 0; epicChance = 1; rareChance = 1;
    } else if (opts.forcedRarityKey === "rare") {
      legChance = 0; epicChance = 0; rareChance = 1;
    } else if (opts.forcedRarityKey === "common") {
      legChance = 0; epicChance = 0; rareChance = 0;
    } else if (isBoss) {
      // Boss drop: Nightmare ~7.0% Legendary, ~12.5% Epic, always >= Rare
      legChance = clamp(0.068 * diffRarityMul * modFactor, 0.015, 0.11);
      epicChance = clamp(0.125 * diffRarityMul * modFactor, 0.04, 0.20);
      rareChance = 1.0;
    } else if (isElite && !opts.isMagicOnly) {
      // Champion / Elite / Vendor: Nightmare ~2.1% Legendary, ~4.8% Epic
      legChance = clamp(0.021 * diffRarityMul * modFactor, 0.005, 0.04);
      epicChance = clamp(0.048 * diffRarityMul * modFactor, 0.015, 0.095);
      rareChance = minRare ? 1.0 : clamp(0.42 * modFactor, 0.35, 0.78);
    } else if (opts.isMagicOnly) {
      legChance = 0;
      epicChance = clamp(0.014 * diffRarityMul * modFactor, 0.004, 0.032);
      rareChance = minRare ? 1.0 : clamp(0.24 * modFactor, 0.20, 0.45);
    } else {
      legChance = 0;
      epicChance = clamp(0.007 * diffRarityMul * modFactor, 0.002, 0.018);
      rareChance = minRare ? 1.0 : clamp(0.14 * modFactor, 0.12, 0.30);
    }

    if (opts.noLegendary) {
      legChance = 0;
    }
    if (typeof opts.epicChanceMul === "number" && opts.forcedRarityKey !== "epic") {
      epicChance = Math.max(0, epicChance * opts.epicChanceMul);
    }

    const r = rng();
    let rar = RARITIES[0];
    if (r < legChance) rar = RARITIES[3];
    else if (r < legChance + epicChance) rar = RARITIES[2];
    else if (r < legChance + epicChance + rareChance || opts.minRare || (isBoss && !opts.forcedRarityKey)) rar = RARITIES[1];

    let weaponClass = null;
    let wc = null;
    let offhandSubtype = null;
    let name;

    if (slot === "weapon") {
      weaponClass = opts.forcedWeaponClass || pick(WEAPON_CLASS_IDS, rng);
      wc = getWeaponClassDef(weaponClass);
      const wcNames = (ContentCatalog && typeof ContentCatalog.getWeaponNamePool === "function")
        ? ContentCatalog.getWeaponNamePool(weaponClass, rar.key)
        : ITEM_NAMES.weapon[rar.key];
      name = pick(wcNames && wcNames.length > 0 ? wcNames : ITEM_NAMES.weapon[rar.key], rng);
    } else if (slot === "shield") {
      offhandSubtype = opts.forcedOffhandSubtype || pick(["shield", "quiver", "focus"], rng);
      if (offhandSubtype === "shield") {
        name = pick(ITEM_NAMES.shield[rar.key], rng);
      } else if (ContentCatalog && typeof ContentCatalog.getExtraGearNamePool === "function") {
        const pool = ContentCatalog.getExtraGearNamePool("offhand", rar.key, offhandSubtype);
        name = pick(pool && pool.length > 0 ? pool : ITEM_NAMES.shield[rar.key], rng);
      } else {
        name = offhandSubtype === "quiver" ? "Kołczan Łowcy" : "Fokus Tajemny";
      }
    } else if (slot === "helmet" || slot === "boots" || slot === "amulet") {
      const pool = (ContentCatalog && typeof ContentCatalog.getExtraGearNamePool === "function")
        ? ContentCatalog.getExtraGearNamePool(slot, rar.key)
        : null;
      name = pick(pool && pool.length > 0 ? pool : ITEM_NAMES.armor[rar.key], rng);
    } else {
      name = pick((ITEM_NAMES[slot] || ITEM_NAMES.ring)[rar.key], rng);
    }

    const isStaff = slot === "weapon" && weaponClass === "staff";
    // Flattened iLvl-based stat scaling (iLvl 1 -> 1.0x, iLvl 25 -> 1.91x, iLvl 50 -> 3.17x, iLvl 100 -> 6.99x)
    const dLvl = Math.max(0, baseMLvl - 1);
    const scale = (1 + dLvl * 0.026) * Math.pow(1.0068, dLvl) * rar.mult;
    const endgameVit = 1 + Math.max(0, baseMLvl - 50) * 0.0045;

    // v0.6.1 ULTRA-RARE GLOWING EMPOWERED ITEMS ("Przedmioty z Poświatą" — ~1 per 2-3 runs; 5× rarer at Vendor!):
    // Normal Rare/Epic items are clean stat bases; ONLY Empowered (glowing) items roll special Item Powers & Traits!
    const eco = ContentCatalog?.ECONOMY_V06 || { EMPOWERED_CHANCE_BASE: 0.095, EMPOWERED_CHANCE_BOSS: 0.145 };
    const empBaseChance = isBoss ? eco.EMPOWERED_CHANCE_BOSS : eco.EMPOWERED_CHANCE_BASE;
    const empMul = typeof opts.empoweredChanceMul === "number" ? opts.empoweredChanceMul : 1.0;
    const empSeal = Number.isFinite(opts.sealEmpoweredBonus) ? opts.sealEmpoweredBonus : 0;
    const empChance = rar.key === "common" ? 0 : Math.min(0.65, ((rar.key === "legendary" ? Math.min(0.45, empBaseChance * 2.4) : empBaseChance) * empMul) + empSeal);
    const isEmpowered = Boolean(
      rar.key !== "common" && (opts.forceEmpowered === true || (opts.forceEmpowered !== false && rng() < empChance))
    );

    let trait = null;
    let secondTrait = null;
    const traitSlot = (slot === "amulet" || slot === "boots" || slot === "helmet") ? "ring" : slot;
    if (isEmpowered && (slot === "weapon" || slot === "ring" || slot === "amulet" || slot === "boots") && ContentCatalog && typeof ContentCatalog.getTraitsForItem === "function") {
      const candidates = ContentCatalog.getTraitsForItem(traitSlot, weaponClass, rar.key);
      if (candidates.length > 0) {
        const pickedTrait = pick(candidates, rng);
        trait = {
          id: pickedTrait.id, name: pickedTrait.name, shortDesc: pickedTrait.shortDesc,
          desc: pickedTrait.desc, color: pickedTrait.color, svgIcon: pickedTrait.svgIcon,
          statusId: pickedTrait.statusId, effect: pickedTrait.effect
        };
        if (rar.key === "legendary" && candidates.length > 1) {
          const rest = candidates.filter((c) => c.id !== pickedTrait.id);
          const t2 = pick(rest, rng);
          secondTrait = {
            id: t2.id, name: t2.name, shortDesc: t2.shortDesc, desc: t2.desc,
            color: t2.color, svgIcon: t2.svgIcon, statusId: t2.statusId, effect: t2.effect
          };
        }
      }
    }

    const power = (isEmpowered && ContentCatalog && typeof ContentCatalog.rollItemPower === "function")
      ? ContentCatalog.rollItemPower(slot, rar.key, rng)
      : null;

    const svgBySlot = {
      shield: offhandSubtype === "quiver" ? "bow" : offhandSubtype === "focus" ? "staff" : "shield",
      helmet: "crown",
      armor: "armor",
      boots: "speed",
      amulet: "star",
      ring: "ring"
    };

    const baseMapGold = Math.round(500 * (1 + (baseMLvl - 1) * 0.085));
    const rarPriceMul = rar.key === "legendary" ? 3.1 : rar.key === "epic" ? 1.85 : rar.key === "rare" ? 0.72 : 0.34;
    const price = Math.max(45, Math.round(baseMapGold * rarPriceMul * (isEmpowered ? 1.55 : 1.0)));

    const item = {
      id: `it_${Date.now()}_${Math.floor(rng() * 1e6)}`,
      slot,
      offhandSubtype,
      isStaff,
      weaponClass: weaponClass || null,
      weaponClassName: wc ? wc.name : (offhandSubtype === "quiver" ? "Kołczan" : offhandSubtype === "focus" ? "Fokus" : null),
      attackStyle: wc ? wc.attackStyle : null,
      svgIcon: wc ? wc.svgIcon : (svgBySlot[slot] || "ring"),
      accentColor: wc ? wc.accentColor : rar.color,
      name,
      rarity: rar.id,
      rarityKey: rar.key,
      color: rar.color,
      icon: itemIconFor(slot, rar.key, isStaff, rng, weaponClass, offhandSubtype),
      itemLevel: baseMLvl,
      reqLevel,
      isEmpowered,
      forgeTier: 0,
      maxForgeTier: isEmpowered ? 5 : 3,
      upgrade: isBoss ? 1 : 0,
      atk: 0,
      spell: 0,
      hp: 0,
      armor: 0,
      crit: 0,
      leech: 0,
      movePct: 0,
      cdrPct: 0,
      manaFlat: 0,
      manaRegen: 0,
      manaLeechPct: 0,
      manaOnKill: 0,
      trait,
      secondTrait,
      power,
      _v095ArmorRating: true,
      price
    };

    // v0.6.0 Tightened Crit Economy: hard to reach high crit without dedicated endgame BiS rolls!
    const critRarBonus = rar.key === "legendary" ? 2 : rar.key === "epic" ? 1 : 0;
    const manaILvlRatio = clamp((baseMLvl - 1) / 99, 0, 1);
    const rollManaFlat = (lo, hi) => Math.max(8, Math.round((lo + (hi - lo) * manaILvlRatio) * (0.85 + rar.mult * 0.18)));
    const mRoll1 = (r * 97.31) % 1;
    const mRoll2 = (r * 193.73) % 1;
    if (slot === "weapon") {
      const ds = (wc && wc.damageScale) || { atkMul: 1, spellMul: 0.55, critBonus: 2 };
      const twoHandMul = (weaponClass === "daggers" || weaponClass === "warhammer") ? 1.18 : 1.0;
      item.atk = Math.max(4, Math.round(12 * ds.atkMul * twoHandMul * scale));
      item.spell = Math.max(3, Math.round(11 * ds.spellMul * scale));
      if (rar.key !== "common") item.crit = Math.min(7, Math.round(1.5 + (ds.critBonus || 0) * 0.22 + rng() * 2.2 + critRarBonus));
      if (rar.key === "epic" || rar.key === "legendary") item.leech = Math.round(1 + rng() * 2);
    } else if (slot === "shield") {
      if (offhandSubtype === "quiver") {
        item.atk = Math.round(6 * scale);
        item.crit = rar.key === "common" ? 1 : Math.min(6, Math.round(1.5 + rng() * 2.2 + critRarBonus));
        item.movePct = Math.round(4 + 2.2 * rar.mult);
      } else if (offhandSubtype === "focus") {
        item.spell = Math.round(10 * scale);
        item.cdrPct = Math.min(16, Math.round(3 + 2.8 * rar.mult));
        item.hp = Math.round(12 * scale * endgameVit);
        item.manaFlat = Math.min(35, rollManaFlat(12, 30));
        item.manaRegen = Math.round((0.8 + manaILvlRatio * 2.2 * rar.mult) * 10) / 10;
        if (rar.key !== "common" && mRoll1 < 0.55) item.manaLeechPct = clamp(Math.round(1 + mRoll2 * 2.2 + (rar.key === "legendary" ? 1 : 0)), 1, 4);
      } else {
        item.hp = Math.round(24 * scale * endgameVit);
        item.armor = computeScaledArmorRating("shield", offhandSubtype, baseMLvl, rar.mult);
      }
    } else if (slot === "helmet") {
      item.hp = Math.round(26 * scale * endgameVit);
      item.armor = computeScaledArmorRating("helmet", null, baseMLvl, rar.mult);
      item.spell = Math.round(4 * scale);
      item.manaFlat = Math.min(30, rollManaFlat(8, 22));
      if (rar.key !== "common" && mRoll1 < 0.45) item.manaOnKill = Math.max(1, Math.round(1 + manaILvlRatio * 2.5));
      if (rar.key === "epic" || rar.key === "legendary") item.crit = Math.min(4, Math.round(1 + critRarBonus + rng() * 1.2));
    } else if (slot === "armor") {
      item.hp = Math.round(44 * scale * endgameVit);
      item.armor = computeScaledArmorRating("armor", null, baseMLvl, rar.mult);
    } else if (slot === "boots") {
      item.hp = Math.round(18 * scale * endgameVit);
      item.armor = computeScaledArmorRating("boots", null, baseMLvl, rar.mult);
      item.movePct = Math.min(26, Math.round(5 + 4.2 * rar.mult));
    } else if (slot === "amulet") {
      item.spell = Math.round(7 * scale);
      item.atk = Math.round(5 * scale);
      item.cdrPct = Math.min(18, Math.round(4 + 3.2 * rar.mult));
      item.manaFlat = Math.min(35, rollManaFlat(10, 28));
      item.manaRegen = Math.round((0.6 + manaILvlRatio * 1.8 * rar.mult) * 10) / 10;
      if (rar.key !== "common") item.crit = Math.min(6, Math.round(1.5 + rng() * 2.0 + critRarBonus));
      if (rar.key === "epic" || rar.key === "legendary") item.manaLeechPct = clamp(Math.round(1 + mRoll2 * 2.2), 1, 4);
    } else if (slot === "ring") {
      item.atk = Math.round(4 * scale);
      item.spell = Math.round(6 * scale);
      item.crit = rar.key === "common" ? 1 : Math.min(5, Math.round(1.2 + rng() * 1.8 + critRarBonus));
      item.manaFlat = Math.min(28, rollManaFlat(8, 22));
      if (rar.key !== "common" && mRoll1 < 0.5) item.manaLeechPct = clamp(Math.round(1 + mRoll2 * 2.0), 1, 4);
      if (rar.key !== "common" && mRoll2 < 0.45) item.manaOnKill = Math.max(1, Math.round(1 + manaILvlRatio * 2.2));
      if (rar.key === "epic" || rar.key === "legendary") item.leech = Math.round(1 + rng() * 1.8);
    }
    return item;
  }

  function computeUniqueBaseStats(u, baseMLvl) {
    const slot = u?.slot || "weapon";
    const lvl = Math.max(1, Math.round(baseMLvl || 1));
    const dLvl = Math.max(0, lvl - 1);
    const uniqueScale = (1 + dLvl * 0.026) * Math.pow(1.0068, dLvl) * 1.52;
    const endgameVit = 1 + Math.max(0, lvl - 50) * 0.0045;
    const rarMult = 1.52;
    const manaILvlRatio = clamp((lvl - 1) / 99, 0, 1);
    const out = { atk: 0, spell: 0, hp: 0, armor: 0, crit: 0, leech: 0, movePct: 0, cdrPct: 0, manaFlat: 0, manaRegen: 0, manaLeechPct: 0, manaOnKill: 0 };

    if (slot === "weapon") {
      const weaponClass = u.weaponClass || "sword";
      const wc = getWeaponClassDef(weaponClass);
      const ds = (wc && wc.damageScale) || { atkMul: 1, spellMul: 0.55, critBonus: 2 };
      const twoHandMul = (weaponClass === "daggers" || weaponClass === "warhammer") ? 1.18 : 1.0;
      out.atk = Math.max(4, Math.round(12 * ds.atkMul * twoHandMul * uniqueScale));
      out.spell = Math.max(3, Math.round(11 * ds.spellMul * uniqueScale));
      out.crit = Math.min(7, Math.round(1.5 + (ds.critBonus || 0) * 0.22 + 2));
      out.leech = 1;
    } else if (slot === "shield") {
      const sub = u.offhandSubtype || "shield";
      if (sub === "quiver") {
        out.atk = Math.round(6 * uniqueScale);
        out.crit = Math.min(6, Math.round(1.5 + 1.1 + 1.5));
        out.movePct = Math.round(4 + 2.2 * rarMult);
      } else if (sub === "focus") {
        out.spell = Math.round(10 * uniqueScale);
        out.cdrPct = Math.min(16, Math.round(3 + 2.8 * rarMult));
        out.hp = Math.round(12 * uniqueScale * endgameVit);
        out.manaFlat = Math.min(35, Math.round((12 + 18 * manaILvlRatio) * 1.10));
        out.manaRegen = Math.round((0.8 + manaILvlRatio * 2.2 * rarMult) * 10) / 10;
      } else {
        out.hp = Math.round(24 * uniqueScale * endgameVit);
        out.armor = computeScaledArmorRating("shield", sub, lvl, rarMult);
      }
    } else if (slot === "helmet") {
      out.hp = Math.round(26 * uniqueScale * endgameVit);
      out.armor = computeScaledArmorRating("helmet", null, lvl, rarMult);
      out.spell = Math.round(4 * uniqueScale);
      out.crit = 3;
      out.manaFlat = Math.min(30, Math.round((8 + 14 * manaILvlRatio) * 1.10));
    } else if (slot === "armor") {
      out.hp = Math.round(44 * uniqueScale * endgameVit);
      out.armor = computeScaledArmorRating("armor", null, lvl, rarMult);
    } else if (slot === "boots") {
      out.hp = Math.round(18 * uniqueScale * endgameVit);
      out.armor = computeScaledArmorRating("boots", null, lvl, rarMult);
      out.movePct = Math.min(26, Math.round(5 + 4.2 * rarMult));
    } else if (slot === "amulet") {
      out.spell = Math.round(7 * uniqueScale);
      out.atk = Math.round(5 * uniqueScale);
      out.cdrPct = Math.min(18, Math.round(4 + 3.2 * rarMult));
      out.crit = 4;
      out.manaFlat = Math.min(35, Math.round((10 + 18 * manaILvlRatio) * 1.10));
      out.manaRegen = Math.round((0.6 + manaILvlRatio * 1.8 * rarMult) * 10) / 10;
    } else if (slot === "ring") {
      out.atk = Math.round(4 * uniqueScale);
      out.spell = Math.round(6 * uniqueScale);
      out.crit = 3;
      out.leech = 1;
      out.manaFlat = Math.min(28, Math.round((8 + 14 * manaILvlRatio) * 1.10));
    }
    return out;
  }

  function _resolveUniqueCatalogEntry(uniqueId) {
    if (!uniqueId || !ContentCatalog) return null;
    if (typeof ContentCatalog.getUniqueById === "function") {
      return ContentCatalog.getUniqueById(uniqueId);
    }
    const all = [
      ...(Array.isArray(ContentCatalog.BOSS_UNIQUES) ? ContentCatalog.BOSS_UNIQUES : []),
      ...(Array.isArray(ContentCatalog.WORLD_UNIQUES) ? ContentCatalog.WORLD_UNIQUES : [])
    ];
    return all.find((u) => u.id === uniqueId) || null;
  }

  function generateUniqueItemById(uniqueId, tier, rng = Math.random, diffId = "normal", opts = {}) {
    const u = _resolveUniqueCatalogEntry(uniqueId);
    if (!u) return null;
    const randFn = typeof rng === "function" ? rng : Math.random;
    const wc = u.weaponClass ? getWeaponClassDef(u.weaponClass) : null;
    const baseMLvl = Number.isFinite(opts.itemLevel)
      ? Math.max(1, Math.round(opts.itemLevel))
      : Math.max(1, getMapMonsterLevel(tier || 1, diffId) + (u.bossId ? 2 : 1));
    const reqLevel = clamp(baseMLvl <= 2 ? 1 : Math.floor(baseMLvl * 0.86), 1, MAX_PLAYER_LEVEL);
    const stats = computeUniqueBaseStats(u, baseMLvl);
    const traitPool = (u.traitIds || []).map((id) => ContentCatalog.getWeaponTrait(id)).filter(Boolean);
    const mapTrait = (tr) => tr ? {
      id: tr.id,
      name: tr.name,
      shortDesc: tr.shortDesc,
      desc: tr.desc,
      color: tr.color,
      svgIcon: tr.svgIcon,
      statusId: tr.statusId,
      effect: tr.effect
    } : null;
    const firstTrait = traitPool[0] || null;
    const secondTrait = traitPool[1] || null;
    const baseMapGold = Math.round(500 * (1 + (baseMLvl - 1) * 0.085));
    const offhandSubtype = u.offhandSubtype || (u.slot === "shield" ? "shield" : null);
    return {
      id: `uniq_${u.id}_${Date.now()}_${Math.floor(randFn() * 1e5)}`,
      uniqueId: u.id,
      bossId: u.bossId || null,
      slot: u.slot,
      offhandSubtype,
      isStaff: u.weaponClass === "staff",
      weaponClass: u.weaponClass || null,
      weaponClassName: wc ? wc.name : (offhandSubtype === "shield" ? "Tarcza" : null),
      attackStyle: wc ? wc.attackStyle : null,
      svgIcon: u.svgIcon || (wc ? wc.svgIcon : "star"),
      accentColor: u.color || "#f97316",
      name: u.name,
      flavor: u.flavor,
      rarity: "Unikat",
      rarityKey: "legendary",
      isUnique: true,
      isEmpowered: false,
      itemLevel: baseMLvl,
      reqLevel,
      forgeTier: 0,
      maxForgeTier: 5,
      color: "#f97316",
      icon: u.icon,
      upgrade: 0,
      atk: stats.atk,
      spell: stats.spell,
      hp: stats.hp,
      armor: stats.armor,
      crit: stats.crit,
      leech: stats.leech,
      movePct: stats.movePct,
      cdrPct: stats.cdrPct,
      manaFlat: stats.manaFlat || 0,
      manaRegen: stats.manaRegen || 0,
      manaLeechPct: stats.manaLeechPct || 0,
      manaOnKill: stats.manaOnKill || 0,
      trait: mapTrait(firstTrait),
      secondTrait: mapTrait(secondTrait),
      uniquePassive: u.uniquePassive || null,
      power: null,
      _v091PoENorm: true,
      _v095ArmorRating: true,
      price: Math.round(baseMapGold * 3.8)
    };
  }

  function generateWorldUniqueItem(tier, rng = Math.random, diffId = "normal", opts = {}) {
    const pool = (ContentCatalog && Array.isArray(ContentCatalog.WORLD_UNIQUES))
      ? ContentCatalog.WORLD_UNIQUES
      : [];
    if (pool.length === 0) return null;
    const randFn = typeof rng === "function" ? rng : Math.random;
    const picked = opts.forcedUniqueId
      ? (pool.find((u) => u.id === opts.forcedUniqueId) || pool[0])
      : pick(pool, randFn);
    return picked ? generateUniqueItemById(picked.id, tier, randFn, diffId, opts) : null;
  }

  function generateBossUniqueItem(bossId, tier, rng = Math.random, diffId = "normal", opts = {}) {
    if (!ContentCatalog || typeof ContentCatalog.getBossUniqueByBossId !== "function") return null;
    const u = ContentCatalog.getBossUniqueByBossId(bossId, rng);
    if (!u) return null;
    return generateUniqueItemById(u.id, tier, rng, diffId, {
      ...opts,
      itemLevel: Number.isFinite(opts.itemLevel)
        ? opts.itemLevel
        : Math.max(1, getMapMonsterLevel(tier || 1, diffId) + 2)
    });
  }

  function normalizeLegacyUniqueItem(it) {
    if (!it || !it.isUnique || it._v091PoENorm) return it;
    const u = _resolveUniqueCatalogEntry(it.uniqueId);
    const itemLevel = Math.max(1, Math.round(it.itemLevel || 1));
    const targetMeta = u || {
      slot: it.slot || "weapon",
      weaponClass: it.weaponClass || null,
      offhandSubtype: it.offhandSubtype || (it.slot === "shield" ? "shield" : null),
      baseStats: { leech: it.leech || 2 }
    };
    const stats = computeUniqueBaseStats(targetMeta, itemLevel);
    it.atk = stats.atk;
    it.spell = stats.spell;
    it.hp = stats.hp;
    it.armor = stats.armor;
    it.crit = stats.crit;
    it.leech = stats.leech;
    it.movePct = stats.movePct;
    it.cdrPct = stats.cdrPct;
    it.upgrade = 0;
    it.isEmpowered = false;
    it.power = null;
    it.maxForgeTier = 5;
    it.rarity = "Unikat";
    it.rarityKey = "legendary";
    it.color = "#f97316";
    it._v091PoENorm = true;
    it._v095ArmorRating = true;
    if (u && u.uniquePassive) it.uniquePassive = u.uniquePassive;
    return it;
  }

  function normalizeLegacyArmorItem(it) {
    if (!it || typeof it !== "object" || it._v095ArmorRating) return it;
    if (it.armor > 0) {
      const rarObj = RARITIES.find((r) => r.key === it.rarityKey) || RARITIES[0];
      const rarMult = it.isUnique ? 1.52 : (rarObj?.mult || 1.0);
      const scaled = computeScaledArmorRating(it.slot, it.offhandSubtype, it.itemLevel || 1, rarMult);
      if (scaled > 0) it.armor = scaled;
    }
    it._v095ArmorRating = true;
    return it;
  }

  function getEffectiveItemStats(it) {
    if (!it) return { atk: 0, spell: 0, hp: 0, armor: 0, crit: 0, leech: 0, movePct: 0, cdrPct: 0, manaFlat: 0, manaRegen: 0, manaLeechPct: 0, manaOnKill: 0, power: 0, offense: 0, defense: 0, tempo: 0 };
    const upMul = 1 + (it.upgrade || 0) * 0.14;
    const forgeMul = 1 + (it.forgeTier || 0) * 0.07; // v0.8.0 Kuźnia Ignisa: +7% per Poziom Kuźni!
    const statMul = upMul * forgeMul;
    const atk = Math.round((it.atk || 0) * statMul);
    const spell = Math.round((it.spell || 0) * statMul);
    const hp = Math.round((it.hp || 0) * statMul);
    const armor = Math.round((it.armor || 0) * (1 + (it.upgrade || 0) * 0.06 + (it.forgeTier || 0) * 0.07));
    const crit = it.crit || 0;
    const leech = it.leech || 0;
    const movePct = it.movePct || 0;
    const cdrPct = it.cdrPct || 0;
    const manaFlat = Math.round((it.manaFlat || 0) * (1 + (it.forgeTier || 0) * 0.05));
    const manaRegen = Math.round((it.manaRegen || 0) * 10) / 10;
    const manaLeechPct = it.manaLeechPct || 0;
    const manaOnKill = it.manaOnKill || 0;
    const power = atk * 2.2 + spell * 2.1 + hp * 0.55 + armor * 3.0 + crit * 2.4 + leech * 4.0 + movePct * 2.2 + cdrPct * 2.6 + manaFlat * 0.5 + manaRegen * 2.0 + manaLeechPct * 2.5 + manaOnKill * 1.8;
    const offense = Math.round(atk * 2.4 + spell * 2.3 + crit * 3.0);
    const defense = Math.round(hp * 0.7 + armor * 3.6 + leech * 4.2);
    const tempo = Math.round(movePct * 3.0 + cdrPct * 3.4 + manaFlat * 0.4 + manaRegen * 1.8);
    return { atk, spell, hp, armor, crit, leech, movePct, cdrPct, manaFlat, manaRegen, manaLeechPct, manaOnKill, power, offense, defense, tempo };
  }


  return {
    getWeaponClassDef,
    getEnemyDef,
    itemIconFor,
    generateItem,
    computeUniqueBaseStats,
    _resolveUniqueCatalogEntry,
    generateUniqueItemById,
    generateWorldUniqueItem,
    generateBossUniqueItem,
    normalizeLegacyUniqueItem,
    normalizeLegacyArmorItem,
    getEffectiveItemStats
  };
});
