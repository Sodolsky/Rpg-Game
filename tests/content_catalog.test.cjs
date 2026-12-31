const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const Catalog = require("../scripts/content_catalog.js");
const IconLibrary = require("../scripts/icon_library.js");
const HordeGame = require("../scripts/horde_game.js");

const REPO_ROOT = path.resolve(__dirname, "..");

const FORBIDDEN_JARGON = [
  /\bIIQ\b/i,
  /\bIIR\b/i,
  /\bCWDT\b/i,
  /\bCoC\b/i,
  /\bAPS\b/i,
  /\bProliferacj[aąeęi]\b/i,
  /Alch\s*&\s*Go/i
];

function collectPlayerFacingTexts() {
  const texts = [];

  for (const wc of Object.values(Catalog.WEAPON_CLASSES)) {
    texts.push(["WEAPON_CLASSES." + wc.id + ".name", wc.name]);
    texts.push(["WEAPON_CLASSES." + wc.id + ".tagline", wc.tagline]);
    texts.push(["WEAPON_CLASSES." + wc.id + ".desc", wc.desc]);
    if (wc.classPassive) {
      texts.push(["WEAPON_CLASSES." + wc.id + ".classPassive.name", wc.classPassive.name]);
      texts.push(["WEAPON_CLASSES." + wc.id + ".classPassive.shortDesc", wc.classPassive.shortDesc]);
      texts.push(["WEAPON_CLASSES." + wc.id + ".classPassive.desc", wc.classPassive.desc]);
      if (Array.isArray(wc.classPassive.details)) {
        wc.classPassive.details.forEach((line, idx) => {
          texts.push([`WEAPON_CLASSES.${wc.id}.classPassive.details[${idx}]`, line]);
        });
      }
    }
    for (const eff of wc.baseEffects) {
      texts.push(["WEAPON_CLASSES." + wc.id + ".baseEffect.name", eff.name]);
      texts.push(["WEAPON_CLASSES." + wc.id + ".baseEffect.desc", eff.desc]);
    }
    for (const [rar, names] of Object.entries(wc.namePools)) {
      for (const n of names) {
        texts.push([`WEAPON_CLASSES.${wc.id}.namePools.${rar}`, n]);
      }
    }
  }

  for (const st of Object.values(Catalog.STATUS_EFFECTS)) {
    texts.push(["STATUS_EFFECTS." + st.id + ".name", st.name]);
    texts.push(["STATUS_EFFECTS." + st.id + ".shortDesc", st.shortDesc]);
    texts.push(["STATUS_EFFECTS." + st.id + ".desc", st.desc]);
  }

  for (const tr of Catalog.WEAPON_TRAITS) {
    texts.push(["WEAPON_TRAITS." + tr.id + ".name", tr.name]);
    texts.push(["WEAPON_TRAITS." + tr.id + ".shortDesc", tr.shortDesc]);
    texts.push(["WEAPON_TRAITS." + tr.id + ".desc", tr.desc]);
  }

  for (const slot of Object.values(Catalog.GEAR_SLOTS)) {
    texts.push(["GEAR_SLOTS." + slot.id + ".name", slot.name]);
    texts.push(["GEAR_SLOTS." + slot.id + ".shortName", slot.shortName]);
    texts.push(["GEAR_SLOTS." + slot.id + ".desc", slot.desc]);
  }

  for (const gear of Object.values(Catalog.EXTRA_GEAR_CATALOG)) {
    texts.push(["EXTRA_GEAR_CATALOG." + gear.slot + ".name", gear.name]);
    texts.push(["EXTRA_GEAR_CATALOG." + gear.slot + ".desc", gear.desc]);
    for (const [rar, names] of Object.entries(gear.namePools || {})) {
      for (const n of names) {
        texts.push([`EXTRA_GEAR_CATALOG.${gear.slot}.namePools.${rar}`, n]);
      }
    }
    for (const sub of Object.values(gear.subtypes || {})) {
      texts.push([`EXTRA_GEAR_CATALOG.${gear.slot}.subtypes.${sub.id}.name`, sub.name]);
      texts.push([`EXTRA_GEAR_CATALOG.${gear.slot}.subtypes.${sub.id}.desc`, sub.desc]);
      for (const [rar, names] of Object.entries(sub.namePools || {})) {
        for (const n of names) {
          texts.push([`EXTRA_GEAR_CATALOG.${gear.slot}.subtypes.${sub.id}.namePools.${rar}`, n]);
        }
      }
    }
  }

  for (const role of Object.values(Catalog.ENEMY_ROLES)) {
    texts.push(["ENEMY_ROLES." + role.id + ".name", role.name]);
    texts.push(["ENEMY_ROLES." + role.id + ".desc", role.desc]);
  }

  for (const en of Object.values(Catalog.EXPANSION_ENEMIES)) {
    texts.push(["EXPANSION_ENEMIES." + en.id + ".name", en.name]);
    texts.push(["EXPANSION_ENEMIES." + en.id + ".roleLabel", en.roleLabel]);
    texts.push(["EXPANSION_ENEMIES." + en.id + ".desc", en.desc]);
  }

  for (const u of Catalog.BOSS_UNIQUES) {
    texts.push(["BOSS_UNIQUES." + u.id + ".name", u.name]);
    texts.push(["BOSS_UNIQUES." + u.id + ".flavor", u.flavor]);
    texts.push(["BOSS_UNIQUES." + u.id + ".bossName", u.bossName]);
    texts.push(["BOSS_UNIQUES." + u.id + ".uniquePassive.name", u.uniquePassive.name]);
    texts.push(["BOSS_UNIQUES." + u.id + ".uniquePassive.desc", u.uniquePassive.desc]);
  }

  for (const u of Catalog.WORLD_UNIQUES || []) {
    texts.push(["WORLD_UNIQUES." + u.id + ".name", u.name]);
    texts.push(["WORLD_UNIQUES." + u.id + ".flavor", u.flavor]);
    texts.push(["WORLD_UNIQUES." + u.id + ".uniquePassive.name", u.uniquePassive.name]);
    texts.push(["WORLD_UNIQUES." + u.id + ".uniquePassive.desc", u.uniquePassive.desc]);
  }

  for (const [clsId, rule] of Object.entries(Catalog.OFFHAND_RULES || {})) {
    texts.push(["OFFHAND_RULES." + clsId + ".label", rule.label]);
  }

  for (const mod of Catalog.MAP_MODS_V2 || []) {
    texts.push(["MAP_MODS_V2." + mod.id + ".name", mod.name]);
    texts.push(["MAP_MODS_V2." + mod.id + ".categoryLabel", mod.categoryLabel]);
    texts.push(["MAP_MODS_V2." + mod.id + ".desc", mod.desc]);
  }

  for (const tier of Object.values(Catalog.MAP_TIERS_RARITY || {})) {
    texts.push(["MAP_TIERS_RARITY." + tier.id + ".name", tier.name]);
    texts.push(["MAP_TIERS_RARITY." + tier.id + ".shortName", tier.shortName]);
    texts.push(["MAP_TIERS_RARITY." + tier.id + ".desc", tier.desc]);
  }

  for (const ev of Object.values(Catalog.MAP_EVENTS || {})) {
    texts.push(["MAP_EVENTS." + ev.id + ".name", ev.name]);
    texts.push(["MAP_EVENTS." + ev.id + ".badge", ev.badge]);
    texts.push(["MAP_EVENTS." + ev.id + ".shortDesc", ev.shortDesc]);
    texts.push(["MAP_EVENTS." + ev.id + ".desc", ev.desc]);
  }

  for (const rx of Object.values(Catalog.ELEMENTAL_REACTIONS || {})) {
    texts.push(["ELEMENTAL_REACTIONS." + rx.id + ".name", rx.name]);
    texts.push(["ELEMENTAL_REACTIONS." + rx.id + ".shortTag", rx.shortTag]);
    texts.push(["ELEMENTAL_REACTIONS." + rx.id + ".triggerDesc", rx.triggerDesc]);
    texts.push(["ELEMENTAL_REACTIONS." + rx.id + ".effectDesc", rx.effectDesc]);
  }

  for (const card of Catalog.BREAKTHROUGH_CARDS || []) {
    texts.push(["BREAKTHROUGH_CARDS." + card.id + ".name", card.name]);
    texts.push(["BREAKTHROUGH_CARDS." + card.id + ".bonusDesc", card.bonusDesc]);
    if (card.riskDesc) {
      texts.push(["BREAKTHROUGH_CARDS." + card.id + ".riskDesc", card.riskDesc]);
    }
  }

  for (const bounty of Catalog.BOUNTY_CONTRACTS || []) {
    texts.push(["BOUNTY_CONTRACTS." + bounty.id + ".name", bounty.name]);
    texts.push(["BOUNTY_CONTRACTS." + bounty.id + ".desc", bounty.desc]);
    if (bounty.reward && bounty.reward.label) {
      texts.push(["BOUNTY_CONTRACTS." + bounty.id + ".reward.label", bounty.reward.label]);
    }
  }

  for (const st of Catalog.HIDEOUT_STATIONS || []) {
    texts.push(["HIDEOUT_STATIONS." + st.id + ".name", st.name]);
    texts.push(["HIDEOUT_STATIONS." + st.id + ".shortLabel", st.shortLabel]);
    texts.push(["HIDEOUT_STATIONS." + st.id + ".desc", st.desc]);
  }

  (Catalog.IGNIS_TEASER_LINES || []).forEach((line, idx) => {
    texts.push([`IGNIS_TEASER_LINES[${idx}]`, line]);
  });

  return texts;
}

test("ContentCatalog exports expected v0.5.5 sections and helper API", () => {
  assert.equal(Catalog.CATALOG_VERSION, "v0.5.5");
  assert.equal(typeof Catalog.GEAR_ICON_POOLS, "object");
  assert.equal(typeof Catalog.OFFHAND_RULES, "object");
  assert.equal(typeof Catalog.VFX_SHEETS, "object");
  assert.equal(typeof Catalog.HERO_DIR_SHEETS, "object");
  assert.equal(typeof Catalog.WEAPON_CLASSES, "object");
  assert.equal(typeof Catalog.STATUS_EFFECTS, "object");
  assert.ok(Array.isArray(Catalog.WEAPON_TRAITS));
  assert.equal(typeof Catalog.GEAR_SLOTS, "object");
  assert.equal(typeof Catalog.EXTRA_GEAR_CATALOG, "object");
  assert.equal(typeof Catalog.ENEMY_ROLES, "object");
  assert.equal(typeof Catalog.EXPANSION_ENEMIES, "object");
  assert.ok(Array.isArray(Catalog.BOSS_UNIQUES));

  // New v0.5.0 sections
  assert.ok(Array.isArray(Catalog.MAP_MODS_V2));
  assert.equal(typeof Catalog.MAP_TIERS_RARITY, "object");
  assert.equal(typeof Catalog.MAP_EVENTS, "object");
  assert.equal(typeof Catalog.ELEMENTAL_REACTIONS, "object");
  assert.ok(Array.isArray(Catalog.BREAKTHROUGH_CARDS));
  assert.ok(Array.isArray(Catalog.BOUNTY_CONTRACTS));
  assert.ok(Array.isArray(Catalog.HIDEOUT_STATIONS));
  assert.ok(Array.isArray(Catalog.IGNIS_TEASER_LINES));

  for (const fn of [
    "getGearIcon",
    "isOffhandCompatible",
    "getOffhandRuleLabel",
    "getWeaponClass",
    "resolveWeaponClass",
    "getStatusEffect",
    "getWeaponTrait",
    "getGearSlot",
    "getExtraGearDef",
    "getExtraGearIconPool",
    "getExtraGearNamePool",
    "getExpansionEnemy",
    "getBossUniqueByBossId",
    "getWeaponIconPool",
    "getWeaponNamePool",
    "getTraitsForItem",
    "getExpansionEnemiesForBiome",
    "listAssetPaths",
    "getMapMod",
    "getMapModsByCategory",
    "getMapEvent",
    "getElementalReaction",
    "getBreakthroughCardsForWeapon",
    "getHideoutStation"
  ]) {
    assert.equal(typeof Catalog[fn], "function", `Expected helper function ${fn}`);
  }
});

test("GEAR_ICON_POOLS covers all 92 v2 dark-fantasy icons on disk and getGearIcon resolves every slot/rarity", () => {
  const expectedCategories = {
    sword: { folder: "swords", prefix: "sword", count: 8 },
    staff: { folder: "staves", prefix: "staff", count: 8 },
    armor: { folder: "armors", prefix: "armor", count: 8 },
    shield: { folder: "shields", prefix: "shield", count: 8 },
    ring: { folder: "rings", prefix: "ring", count: 8 },
    helmet: { folder: "helmets", prefix: "helmet", count: 8 },
    boots: { folder: "boots", prefix: "boots", count: 8 },
    amulet: { folder: "amulets", prefix: "amulet", count: 8 },
    bow: { folder: "bows", prefix: "bow", count: 6 },
    daggers: { folder: "daggers", prefix: "dagger", count: 6 },
    warhammer: { folder: "warhammers", prefix: "hammer", count: 6 },
    quiver: { folder: "quivers", prefix: "quiver", count: 5 },
    focus: { folder: "focuses", prefix: "focus", count: 5 }
  };

  assert.deepEqual(Object.keys(Catalog.GEAR_ICON_POOLS).sort(), Object.keys(expectedCategories).sort());

  const allPoolIcons = new Set();
  const expectedAll92 = new Set();

  for (const [cat, spec] of Object.entries(expectedCategories)) {
    const poolByRarity = Catalog.GEAR_ICON_POOLS[cat];
    const catIcons = new Set();

    for (let i = 1; i <= spec.count; i++) {
      const expectedPath = `img/icons/v2/${spec.folder}/${spec.prefix}_${i}.png`;
      expectedAll92.add(expectedPath);
      const fullPath = path.join(REPO_ROOT, expectedPath);
      assert.ok(fs.existsSync(fullPath), `Missing v2 icon on disk: ${expectedPath}`);
      assert.ok(fs.statSync(fullPath).size > 0, `Empty v2 icon on disk: ${expectedPath}`);
    }

    for (const rar of ["common", "rare", "epic", "legendary"]) {
      const list = poolByRarity[rar];
      assert.ok(Array.isArray(list) && list.length === 2, `GEAR_ICON_POOLS.${cat}.${rar} must have 2 variants`);
      for (const p of list) {
        assert.ok(p.startsWith(`img/icons/v2/${spec.folder}/`), `Icon '${p}' must be in img/icons/v2/${spec.folder}/`);
        catIcons.add(p);
        allPoolIcons.add(p);
      }
    }

    assert.equal(catIcons.size, spec.count, `Category ${cat} should reference all ${spec.count} v2 icons`);
  }

  assert.equal(expectedAll92.size, 92, "Expected exactly 92 v2 icons");
  assert.equal(allPoolIcons.size, 92, "GEAR_ICON_POOLS must cover all 92 unique v2 icons");

  // Verify 8-icon 1,5 / 2,6 / 3,7 / 4,8 mapping
  assert.deepEqual(Catalog.GEAR_ICON_POOLS.sword.common, [
    "img/icons/v2/swords/sword_1.png",
    "img/icons/v2/swords/sword_5.png"
  ]);
  assert.deepEqual(Catalog.GEAR_ICON_POOLS.armor.legendary, [
    "img/icons/v2/armors/armor_4.png",
    "img/icons/v2/armors/armor_8.png"
  ]);

  // Verify getGearIcon across slots, weaponClasses, offhand subtypes, rarities and rng variants
  assert.equal(Catalog.getGearIcon("weapon", "common", { weaponClass: "sword" }, () => 0), "img/icons/v2/swords/sword_1.png");
  assert.equal(Catalog.getGearIcon("weapon", "common", { weaponClass: "sword" }, () => 0.9), "img/icons/v2/swords/sword_5.png");
  assert.equal(Catalog.getGearIcon("weapon", "epic", { weaponClass: "bow" }, () => 0), "img/icons/v2/bows/bow_4.png");
  assert.equal(Catalog.getGearIcon("weapon", "legendary", { weaponClass: "daggers" }, () => 0.9), "img/icons/v2/daggers/dagger_6.png");
  assert.equal(Catalog.getGearIcon("weapon", "unique", { weaponClass: "warhammer" }, () => 0.9), "img/icons/v2/warhammers/hammer_6.png");
  assert.equal(Catalog.getGearIcon("weapon", "rare", { isStaff: true }, () => 0), "img/icons/v2/staves/staff_2.png");
  assert.equal(Catalog.getGearIcon("offhand", "common", { offhandSubtype: "quiver" }, () => 0), "img/icons/v2/quivers/quiver_1.png");
  assert.equal(Catalog.getGearIcon("shield", "legendary", { offhandSubtype: "focus" }, () => 0.9), "img/icons/v2/focuses/focus_5.png");
  assert.equal(Catalog.getGearIcon("shield", "rare", {}, () => 0.9), "img/icons/v2/shields/shield_6.png");
  assert.equal(Catalog.getGearIcon("helmet", "epic", {}, () => 0), "img/icons/v2/helmets/helmet_3.png");
  assert.equal(Catalog.getGearIcon("boots", "legendary", {}, () => 0.9), "img/icons/v2/boots/boots_8.png");
  assert.equal(Catalog.getGearIcon("amulet", "rare", {}, () => 0), "img/icons/v2/amulets/amulet_2.png");
  assert.equal(Catalog.getGearIcon("ring2", "epic", {}, () => 0.9), "img/icons/v2/rings/ring_7.png");
});

test("OFFHAND_RULES, isOffhandCompatible and getOffhandRuleLabel enforce exact offhand compatibility", () => {
  const expectedMatrix = {
    sword: { shield: true, quiver: false, focus: false, twoHanded: false },
    staff: { shield: true, quiver: false, focus: true, twoHanded: false },
    bow: { shield: false, quiver: true, focus: false, twoHanded: false },
    daggers: { shield: false, quiver: false, focus: false, twoHanded: true },
    warhammer: { shield: false, quiver: false, focus: false, twoHanded: true }
  };

  assert.deepEqual(Object.keys(Catalog.OFFHAND_RULES).sort(), Object.keys(expectedMatrix).sort());

  for (const [cls, spec] of Object.entries(expectedMatrix)) {
    const rule = Catalog.OFFHAND_RULES[cls];
    assert.equal(rule.twoHanded, spec.twoHanded, `${cls}.twoHanded mismatch`);
    assert.equal(Catalog.isOffhandCompatible(cls, "shield"), spec.shield, `${cls} + shield`);
    assert.equal(Catalog.isOffhandCompatible(cls, "quiver"), spec.quiver, `${cls} + quiver`);
    assert.equal(Catalog.isOffhandCompatible(cls, "focus"), spec.focus, `${cls} + focus`);
    assert.equal(Catalog.isOffhandCompatible(cls, null), false, `${cls} + null`);

    const label = Catalog.getOffhandRuleLabel(cls);
    assert.equal(typeof label, "string");
    assert.ok(label.length >= 15, `${cls} offhand rule label too short`);
  }

  assert.equal(Catalog.isOffhandCompatible("unknown_weapon", "shield"), false);
  assert.equal(Catalog.getOffhandRuleLabel("unknown_weapon"), Catalog.OFFHAND_RULES.sword.label);
});

test("VFX_SHEETS and HERO_DIR_SHEETS point to existing assets on disk", () => {
  assert.deepEqual(Catalog.VFX_SHEETS, {
    primary: "img/vfx/spell_vfx_1.png",
    secondary: "img/vfx/spell_vfx_2.png"
  });
  assert.deepEqual(Catalog.HERO_DIR_SHEETS, {
    se: "img/player/prototype/hero-run-se-sheet.png",
    ne: "img/player/prototype/hero-run-ne-sheet.png",
    side: "img/player/prototype/hero-walk-weapons-sheet.png",
    run6f: "img/player/v3/hero_run_6f.png"
  });

  const listed = new Set(Catalog.listAssetPaths());
  for (const relPath of [...Object.values(Catalog.VFX_SHEETS), ...Object.values(Catalog.HERO_DIR_SHEETS)]) {
    assert.ok(listed.has(relPath), `listAssetPaths() must include ${relPath}`);
    const fullPath = path.join(REPO_ROOT, relPath);
    assert.ok(fs.existsSync(fullPath), `Missing sheet on disk: ${relPath}`);
    assert.ok(fs.statSync(fullPath).size > 0, `Empty sheet on disk: ${relPath}`);
  }
});

test("WEAPON_CLASSES defines all 5 WASD archetypes with dedicated non-recycled icons, classPassive, and Polish humor", () => {
  const expectedStyles = {
    sword: "cleave",
    staff: "bolt",
    bow: "pierce_arrow",
    daggers: "rapid_flurry",
    warhammer: "ground_slam"
  };

  const keys = Object.keys(Catalog.WEAPON_CLASSES);
  assert.deepEqual(keys.sort(), Object.keys(expectedStyles).sort());

  const seenWeaponIcons = new Map();
  const seenPassives = new Set();
  const allNames = [];

  for (const [id, expectedStyle] of Object.entries(expectedStyles)) {
    const wc = Catalog.WEAPON_CLASSES[id];
    assert.equal(wc.id, id);
    assert.equal(wc.attackStyle, expectedStyle);
    assert.ok(wc.name.length > 0);
    assert.ok(wc.desc.length >= 20);
    assert.ok(wc.range > 50, `${id} range should be positive`);
    assert.ok(wc.attackSpeedMul > 0.3 && wc.attackSpeedMul <= 2.5, `${id} attackSpeedMul out of range`);
    assert.ok(IconLibrary.has(wc.svgIcon), `Missing IconLibrary icon '${wc.svgIcon}' for weapon ${id}`);
    assert.ok(Array.isArray(wc.baseEffects) && wc.baseEffects.length >= 2, `${id} needs >= 2 baseEffects`);

    // Verify classPassive on every weapon class including concrete numeric details
    const cp = wc.classPassive;
    assert.ok(cp && cp.id && cp.name && cp.shortDesc && cp.desc, `${id} missing classPassive fields`);
    assert.ok(/\d/.test(cp.desc), `${id}.classPassive.desc must contain concrete numbers`);
    assert.ok(Array.isArray(cp.details) && cp.details.length >= 2, `${id}.classPassive.details must have >= 2 concrete bullet points`);
    for (const detailLine of cp.details) {
      assert.equal(typeof detailLine, "string");
      assert.ok(detailLine.trim().length >= 15, `${id}.classPassive.details item too short: ${detailLine}`);
      assert.ok(/\d/.test(detailLine), `${id}.classPassive.details item must include concrete numbers: ${detailLine}`);
    }
    assert.ok(!seenPassives.has(cp.id), `Duplicate classPassive id: ${cp.id}`);
    seenPassives.add(cp.id);
    assert.ok(IconLibrary.has(cp.svgIcon), `Missing IconLibrary icon '${cp.svgIcon}' on ${id}.classPassive`);
    assert.equal(typeof cp.params, "object");

    for (const eff of wc.baseEffects) {
      assert.ok(eff.id && eff.name && eff.desc);
      if (eff.statusId) {
        assert.ok(Catalog.STATUS_EFFECTS[eff.statusId], `Unknown statusId '${eff.statusId}' on ${id}`);
      }
    }

    assert.deepEqual(wc.icons, wc.iconPools, `${id}.icons must match ${id}.iconPools`);

    for (const rar of ["common", "rare", "epic", "legendary"]) {
      assert.ok(Array.isArray(wc.iconPools[rar]) && wc.iconPools[rar].length >= 2, `${id} iconPools.${rar} must have >= 2 v2 variants`);
      assert.ok(Array.isArray(wc.namePools[rar]) && wc.namePools[rar].length >= 3, `${id} namePools.${rar} too small`);
      allNames.push(...wc.namePools[rar]);

      for (const iconPath of wc.iconPools[rar]) {
        assert.ok(iconPath.startsWith("img/icons/v2/"), `Weapon ${id} icon '${iconPath}' must use img/icons/v2/`);
        if (seenWeaponIcons.has(iconPath)) {
          assert.equal(
            seenWeaponIcons.get(iconPath),
            id,
            `Recycled weapon icon '${iconPath}' shared between ${seenWeaponIcons.get(iconPath)} and ${id}`
          );
        }
        seenWeaponIcons.set(iconPath, id);
      }
    }
  }

  // Dedicated v0.4.0 v2 icon pools for all 5 weapon classes + clean arrow sprite
  assert.deepEqual(Catalog.WEAPON_CLASSES.bow.iconPools.legendary, [
    "img/icons/v2/bows/bow_5.png",
    "img/icons/v2/bows/bow_6.png"
  ]);
  assert.deepEqual(Catalog.WEAPON_CLASSES.daggers.iconPools.legendary, [
    "img/icons/v2/daggers/dagger_5.png",
    "img/icons/v2/daggers/dagger_6.png"
  ]);
  assert.deepEqual(Catalog.WEAPON_CLASSES.warhammer.iconPools.legendary, [
    "img/icons/v2/warhammers/hammer_5.png",
    "img/icons/v2/warhammers/hammer_6.png"
  ]);
  assert.equal(Catalog.WEAPON_CLASSES.bow.attackParams.projectileSprite, "img/projectiles/arrow01.png");

  // Signature classPassive mechanics
  assert.equal(Catalog.WEAPON_CLASSES.sword.classPassive.params.guardCdSec, 7.0);
  assert.ok(Math.abs(Catalog.WEAPON_CLASSES.sword.classPassive.params.guardCdMul - 7.0 / 8.5) < 1e-9);
  assert.equal(Catalog.WEAPON_CLASSES.sword.classPassive.params.barrierMaxHpPct, 10);
  assert.equal(Catalog.WEAPON_CLASSES.sword.classPassive.params.fullShieldBonus, true);
  assert.equal(Catalog.WEAPON_CLASSES.bow.classPassive.params.moveSpeedBonus, 0.10);
  assert.equal(Catalog.WEAPON_CLASSES.bow.classPassive.params.volleyEveryN, 4);
  assert.equal(Catalog.WEAPON_CLASSES.bow.classPassive.params.volleyArrowCount, 5);
  assert.equal(Catalog.WEAPON_CLASSES.daggers.classPassive.params.shadowStepOnGuard, true);
  assert.equal(Catalog.WEAPON_CLASSES.daggers.classPassive.params.shadowStepSpeedBonus, 0.35);
  assert.equal(Catalog.WEAPON_CLASSES.daggers.classPassive.params.shadowStepDurationSec, 2.5);
  assert.equal(Catalog.WEAPON_CLASSES.daggers.classPassive.params.frenzyOnCrit, true);
  assert.equal(Catalog.WEAPON_CLASSES.warhammer.classPassive.params.maxHpBonus, 0.2);
  assert.equal(Catalog.WEAPON_CLASSES.warhammer.classPassive.params.slamEveryNHits, 3);
  assert.equal(Catalog.WEAPON_CLASSES.warhammer.classPassive.params.slamAtkMul, 1.45);
  assert.equal(Catalog.WEAPON_CLASSES.staff.classPassive.params.manaRegenBonus, 0.35);
  assert.equal(Catalog.WEAPON_CLASSES.staff.classPassive.params.spellPowerBonus, 0.3);
  assert.equal(Catalog.WEAPON_CLASSES.staff.classPassive.params.echoChance, 0.25);
  assert.equal(Catalog.WEAPON_CLASSES.staff.classPassive.params.echoDmgMul, 0.75);

  const joined = allNames.join(" | ");
  for (const staple of ["Kastet", "Lichwały", "Nadarzyna", "Tadka z Firmy", "Obszczymura", "Twojego Taty", "Denata", "Korisa"]) {
    assert.ok(joined.includes(staple), `Weapon names should preserve Polish humor reference: ${staple}`);
  }
});

test("GEAR_SLOTS and EXTRA_GEAR_CATALOG define 8-slot Equipment 2.5 with dedicated icons and Polish humor", () => {
  const expectedSlots = ["helmet", "amulet", "weapon", "armor", "offhand", "ring", "ring2", "boots"];
  assert.deepEqual(Object.keys(Catalog.GEAR_SLOTS).sort(), expectedSlots.sort());

  const orders = new Set();
  for (const id of expectedSlots) {
    const slot = Catalog.GEAR_SLOTS[id];
    assert.equal(slot.id, id);
    assert.ok(slot.name.length > 0 && slot.shortName.length > 0 && slot.desc.length >= 15);
    assert.ok(IconLibrary.has(slot.svgIcon), `Missing IconLibrary icon '${slot.svgIcon}' for gear slot ${id}`);
    assert.ok(!orders.has(slot.order), `Duplicate order ${slot.order} on gear slot ${id}`);
    orders.add(slot.order);
  }
  assert.equal(Catalog.getGearSlot("shield").id, "offhand");

  // EXTRA_GEAR_CATALOG covers helmet, boots, amulet, offhand
  assert.deepEqual(Object.keys(Catalog.EXTRA_GEAR_CATALOG).sort(), ["amulet", "boots", "helmet", "offhand"]);

  const extraNames = [];
  for (const rar of ["common", "rare", "epic", "legendary"]) {
    assert.deepEqual(Catalog.EXTRA_GEAR_CATALOG.helmet.iconPools[rar], Catalog.GEAR_ICON_POOLS.helmet[rar]);
    assert.deepEqual(Catalog.EXTRA_GEAR_CATALOG.boots.iconPools[rar], Catalog.GEAR_ICON_POOLS.boots[rar]);
    assert.deepEqual(Catalog.EXTRA_GEAR_CATALOG.amulet.iconPools[rar], Catalog.GEAR_ICON_POOLS.amulet[rar]);
    extraNames.push(...Catalog.EXTRA_GEAR_CATALOG.helmet.namePools[rar]);
    extraNames.push(...Catalog.EXTRA_GEAR_CATALOG.boots.namePools[rar]);
    extraNames.push(...Catalog.EXTRA_GEAR_CATALOG.amulet.namePools[rar]);
    extraNames.push(...Catalog.EXTRA_GEAR_CATALOG.offhand.namePools[rar]);
  }

  // Offhand subtypes: shield, quiver, focus + unified v2 offhand icons
  const offhand = Catalog.EXTRA_GEAR_CATALOG.offhand;
  assert.deepEqual(Object.keys(offhand.subtypes).sort(), ["focus", "quiver", "shield"]);
  assert.ok(offhand.iconPools.common.includes("img/icons/v2/quivers/quiver_1.png"));
  assert.ok(offhand.iconPools.rare.includes("img/icons/v2/focuses/focus_2.png"));
  assert.ok(offhand.iconPools.epic.includes("img/icons/v2/quivers/quiver_4.png"));
  assert.ok(offhand.iconPools.legendary.includes("img/icons/v2/focuses/focus_5.png"));

  for (const sub of Object.values(offhand.subtypes)) {
    assert.ok(IconLibrary.has(sub.svgIcon), `Missing IconLibrary icon '${sub.svgIcon}' for offhand subtype ${sub.id}`);
    for (const rar of ["common", "rare", "epic", "legendary"]) {
      assert.ok(sub.iconPools[rar].length >= 2);
      for (const p of sub.iconPools[rar]) {
        assert.ok(p.startsWith("img/icons/v2/"), `Offhand subtype ${sub.id} icon '${p}' must use img/icons/v2/`);
      }
      assert.ok(sub.namePools[rar].length >= 3);
      extraNames.push(...sub.namePools[rar]);
    }
  }

  const joined = extraNames.join(" | ");
  for (const humorRef of [
    "Hełm Twojego Taty",
    "Klapki Obszczymura",
    "Amulet Jarka Lichwały",
    "Kołczan Miśka z Nadarzyna",
    "Fokus Tadka z Firmy"
  ]) {
    assert.ok(joined.includes(humorRef), `EXTRA_GEAR_CATALOG should include Polish humor item: ${humorRef}`);
  }
});

test("STATUS_EFFECTS defines all 9 required statuses with concrete numbers, valid IconLibrary icons, and key mechanics", () => {
  const required = ["burn", "chill", "poison", "bleed", "shock", "sunder", "frenzy", "shadow_step", "stun"];
  assert.deepEqual(Object.keys(Catalog.STATUS_EFFECTS).sort(), required.sort());

  for (const id of required) {
    const st = Catalog.STATUS_EFFECTS[id];
    assert.equal(st.id, id);
    assert.ok(st.name.length > 0);
    assert.ok(st.shortDesc.length > 10);
    assert.ok(st.desc.length > 20);
    assert.ok(/\d/.test(st.shortDesc), `STATUS_EFFECTS.${id}.shortDesc must contain concrete numbers`);
    assert.ok(/\d/.test(st.desc), `STATUS_EFFECTS.${id}.desc must contain concrete numbers`);
    assert.match(st.color, /^#[0-9a-f]{6}$/i);
    assert.ok(IconLibrary.has(st.svgIcon), `Missing IconLibrary icon '${st.svgIcon}' for status ${id}`);
    assert.ok(st.maxStacks >= 1);
    assert.ok(st.duration > 0);
    assert.equal(typeof st.params, "object");
  }

  assert.equal(Catalog.STATUS_EFFECTS.bleed.params.movingDpsMul, 2.25, "Bleed must deal 2.25x damage while moving");
  assert.equal(Catalog.STATUS_EFFECTS.shock.params.damageTakenBonus, 0.25, "Shock must grant +25% damage taken");
  assert.equal(Catalog.STATUS_EFFECTS.sunder.params.armorReductionPerStack, 0.06, "Sunder must reduce armor by 6% per stack");
  assert.equal(Catalog.STATUS_EFFECTS.frenzy.kind, "buff");
  assert.equal(Catalog.STATUS_EFFECTS.frenzy.params.attackSpeedPerStack, 0.08);
  assert.equal(Catalog.STATUS_EFFECTS.frenzy.params.damagePerStack, 0.06);
  assert.equal(Catalog.STATUS_EFFECTS.shadow_step.kind, "buff");
  assert.equal(Catalog.STATUS_EFFECTS.shadow_step.params.moveSpeedBonus, 0.35);
  assert.equal(Catalog.STATUS_EFFECTS.stun.params.immobilize, true);
});

test("WEAPON_TRAITS defines 12 unique traits with concrete numeric descriptions, valid schema, icons, and item filtering", () => {
  assert.equal(Catalog.WEAPON_TRAITS.length, 12);
  const seenIds = new Set();
  const validSlots = ["weapon", "ring", "shield", "offhand", "armor", "helmet", "boots", "amulet"];

  for (const tr of Catalog.WEAPON_TRAITS) {
    assert.ok(!seenIds.has(tr.id), `Duplicate trait id: ${tr.id}`);
    seenIds.add(tr.id);

    assert.ok(tr.name.length > 0);
    assert.ok(tr.shortDesc.length > 10);
    assert.ok(tr.desc.length > 20);
    assert.ok(/\d/.test(tr.shortDesc), `WEAPON_TRAITS.${tr.id}.shortDesc must include concrete numbers`);
    assert.ok(/\d/.test(tr.desc), `WEAPON_TRAITS.${tr.id}.desc must include concrete numbers`);
    assert.ok(Array.isArray(tr.slots) && tr.slots.length >= 1);
    for (const s of tr.slots) {
      assert.ok(validSlots.includes(s), `Invalid slot ${s} on trait ${tr.id}`);
    }
    assert.ok(Catalog.RARITY_ORDER.includes(tr.minRarity), `Invalid minRarity ${tr.minRarity} on trait ${tr.id}`);
    assert.ok(IconLibrary.has(tr.svgIcon), `Missing IconLibrary icon '${tr.svgIcon}' for trait ${tr.id}`);
    if (tr.statusId) {
      assert.ok(Catalog.STATUS_EFFECTS[tr.statusId], `Unknown statusId '${tr.statusId}' on trait ${tr.id}`);
    }
    assert.equal(typeof tr.effect, "object");
    assert.ok(tr.effect.type);
  }

  const commonSwordTraits = Catalog.getTraitsForItem("weapon", "sword", "common");
  assert.equal(commonSwordTraits.length, 0, "Common weapons should not roll rare+ traits");
  const epicBowTraits = Catalog.getTraitsForItem("weapon", "bow", "epic");
  assert.ok(epicBowTraits.some((t) => t.id === "ricochet_barrage"));
  const legendaryRingTraits = Catalog.getTraitsForItem("ring", null, "legendary");
  assert.ok(legendaryRingTraits.some((t) => t.id === "fortune_strike"));
  const epicBootsTraits = Catalog.getTraitsForItem("boots", null, "epic");
  assert.ok(epicBootsTraits.some((t) => t.id === "shadow_step"));
});

test("EXPANSION_ENEMIES defines 40 tactical roster units (5 roles x 8 biomes) + 9 legacy v2 mobs + 2 Apex Predators (51 total), ZERO Tiny RPG paths", () => {
  const expectedTacticalByBiome = {
    throne_of_bones: ["bone_wheeler", "bone_gravedigger", "catacomb_marshal", "crypt_necromancer", "tomb_wraith"],
    burning_abyss: ["magma_roller", "lava_geomancer", "abyss_warchief", "magma_salamander", "ember_sapper"],
    shadow_cathedral: ["shadow_spinner", "shadow_weaver", "blood_inquisitor", "blood_cultist", "dread_lancer"],
    forge_of_souls: ["iron_ripper", "forge_cagesmith", "furnace_overseer", "soul_ballista", "spark_cauldron"],
    ufo_orbit: ["plasma_gyro", "field_custodian", "astral_commander", "orbital_drone", "plasma_tick"],
    amber_plague_mire: ["mire_shell_roller", "root_weaver", "swamp_shaman", "spore_spitter", "mud_leecher"],
    eternal_frost_bastion: ["avalanche_yeti", "frost_sculptor", "ice_guard_jarl", "crystal_sniper", "frost_shadow_wolf"],
    golden_chancery_of_time: ["brass_cog_roller", "hourglass_warden", "eternity_auditor", "debt_scribe", "clockwork_spider"]
  };
  const legacyCompatKeys = [
    "bone_shieldbearer", "ripper_ghoul", "infernal_charger", "obsidian_mauler",
    "abyssal_spider", "cathedral_gargoyle", "hellforge_smith", "cosmic_knight", "void_acolyte"
  ];
  const apexPredatorKeys = ["apex_bloodhound", "phantom_interceptor"];
  const allExpectedKeys = [...Object.values(expectedTacticalByBiome).flat(), ...legacyCompatKeys, ...apexPredatorKeys];

  const keys = Object.keys(Catalog.EXPANSION_ENEMIES);
  assert.equal(keys.length, 51, `Expected 51 EXPANSION_ENEMIES (40 tactical + 9 legacy v2 + 2 Apex Predators), got ${keys.length}`);
  assert.deepEqual(keys.slice().sort(), allExpectedKeys.slice().sort());

  const validBiomes = new Set([...HordeGame.BIOMES, ...(HordeGame.ACT2_BIOMES || [])].map((b) => b.id));
  const coveredRoles = new Set();

  for (const [key, enemy] of Object.entries(Catalog.EXPANSION_ENEMIES)) {
    assert.equal(enemy.id, key);
    assert.equal(enemy.key, key);
    assert.ok(Catalog.ENEMY_ROLES[enemy.role], `Unknown enemy role '${enemy.role}' on ${key}`);
    coveredRoles.add(enemy.role);
    assert.equal(enemy.roleLabel, Catalog.ENEMY_ROLES[enemy.role].name);

    assert.ok(Array.isArray(enemy.biomes) && enemy.biomes.length >= 1);
    for (const b of enemy.biomes) {
      assert.ok(validBiomes.has(b), `Unknown biome '${b}' on enemy ${key}`);
    }

    assert.ok(enemy.hpMul > 0 && enemy.dmgMul > 0 && enemy.speed > 0 && enemy.range > 0 && enemy.atkCd > 0 && enemy.xp > 0);
    assert.ok(enemy.armor >= 0 && enemy.size >= 80);
    assert.ok(IconLibrary.has(enemy.svgIcon), `Missing IconLibrary icon '${enemy.svgIcon}' for enemy ${key}`);
    if (enemy.statusOnHit) {
      assert.ok(Catalog.STATUS_EFFECTS[enemy.statusOnHit], `Unknown statusOnHit '${enemy.statusOnHit}' on ${key}`);
    }

    // Strict v2/v3 768x256 (3 frames x 256x256, faces left) sprite sheet contract
    assert.ok(enemy.sprites, `Missing sprites on ${key}`);
    assert.ok(enemy.sprites.sheet && /^img\/enemies\/v[23]\//.test(enemy.sprites.sheet), `${key} sheet must start with img/enemies/v2/ or v3/, got ${enemy.sprites.sheet}`);
    assert.equal(enemy.sprites.idle, enemy.sprites.sheet);
    assert.equal(enemy.sprites.walk, enemy.sprites.sheet);
    assert.equal(enemy.sprites.attack, enemy.sprites.sheet);
    assert.equal(enemy.sprites.frameWidth, 256);
    assert.equal(enemy.sprites.frameHeight, 256);
    assert.equal(enemy.sprites.frames, 3);
    assert.equal(enemy.sprites.facesLeft, true);
    assert.equal(typeof enemy.behavior, "object");
  }

  for (const role of ["roller", "cage_architect", "commander", "bruiser", "charger", "volatile_bomber", "totem_summoner", "heavy_ranged", "ranged", "caster"]) {
    assert.ok(coveredRoles.has(role), `EXPANSION_ENEMIES must cover role: ${role}`);
  }

  // Exact 5 tactical units covering all 5 tactical roles per biome via getBiomeTacticalRoster()
  for (const [biomeId, expectedKeys] of Object.entries(expectedTacticalByBiome)) {
    const roster = Catalog.getBiomeTacticalRoster(biomeId);
    assert.equal(roster.length, 5, `Biome ${biomeId} tactical roster must have 5 units, got ${roster.length}`);
    assert.deepEqual(roster.map((e) => e.key).sort(), expectedKeys.slice().sort());
    assert.deepEqual(
      roster.map((e) => e.tacticalRole).sort(),
      ["cage_architect", "commander", "pressure", "roller", "specialist"]
    );
  }

  // Key individual mob specs & preserved legacy contracts
  assert.equal(Catalog.EXPANSION_ENEMIES.bone_shieldbearer.armor, 0.24);
  assert.equal(Catalog.EXPANSION_ENEMIES.bone_shieldbearer.hasTelegraph, true);
  assert.equal(Catalog.EXPANSION_ENEMIES.crypt_necromancer.role, "totem_summoner");
  assert.equal(Catalog.EXPANSION_ENEMIES.crypt_necromancer.statusOnHit, "shock");
  assert.equal(Catalog.EXPANSION_ENEMIES.soul_ballista.behavior.projectileSprite, "img/projectiles/arrow01.png");
  assert.equal(Catalog.EXPANSION_ENEMIES.void_acolyte.behavior.totemStatus, "chill");
  assert.equal(Catalog.EXPANSION_ENEMIES.void_acolyte.behavior.allyHasteMul, 1.2);
  assert.equal(Catalog.EXPANSION_ENEMIES.orbital_drone.behavior.isLaserBeam, true);
  for (const bruiserKey of ["bone_shieldbearer", "obsidian_mauler", "cathedral_gargoyle", "hellforge_smith"]) {
    assert.equal(Catalog.EXPANSION_ENEMIES[bruiserKey].role, "bruiser");
    assert.equal(Catalog.EXPANSION_ENEMIES[bruiserKey].hasTelegraph, true);
  }
});

test("BOSS_UNIQUES defines 11 iconic WASD-changing uniques (5 Act I + 6 Act II) with unified v2 icons", () => {
  assert.equal(Catalog.BOSS_UNIQUES.length, 11);
  const gameBossIds = new Set([...HordeGame.BIOMES, ...(HordeGame.ACT2_BIOMES || [])].map((b) => b.boss.id));
  const seenIds = new Set();
  const seenBosses = new Set();
  const seenPassives = new Set();

  for (const uniq of Catalog.BOSS_UNIQUES) {
    assert.ok(!seenIds.has(uniq.id), `Duplicate unique id: ${uniq.id}`);
    seenIds.add(uniq.id);

    assert.ok(gameBossIds.has(uniq.bossId), `Unique ${uniq.id} references unknown bossId: ${uniq.bossId}`);
    seenBosses.add(uniq.bossId);

    assert.equal(uniq.rarityKey, "unique");
    assert.ok(
      uniq.icon.startsWith("img/items/act1/") || uniq.icon.startsWith("img/items/act2/") || uniq.icon.startsWith("img/icons/v2/"),
      `Unique ${uniq.id} icon '${uniq.icon}' must use img/items/act1/, img/items/act2/ or img/icons/v2/`
    );
    assert.ok(fs.existsSync(path.join(REPO_ROOT, uniq.icon)), `Missing icon on disk for unique ${uniq.id}: ${uniq.icon}`);
    assert.ok(IconLibrary.has(uniq.svgIcon), `Missing IconLibrary icon '${uniq.svgIcon}' for unique ${uniq.id}`);
    if (uniq.slot === "weapon") {
      assert.ok(Catalog.WEAPON_CLASSES[uniq.weaponClass], `Invalid weaponClass '${uniq.weaponClass}' on ${uniq.id}`);
    }

    assert.ok(Array.isArray(uniq.traitIds) && uniq.traitIds.length >= 1);
    for (const tid of uniq.traitIds) {
      assert.ok(Catalog.getWeaponTrait(tid), `Unknown traitId '${tid}' on unique ${uniq.id}`);
    }

    assert.ok(uniq.uniquePassive && uniq.uniquePassive.id && uniq.uniquePassive.name && uniq.uniquePassive.desc);
    assert.ok(!seenPassives.has(uniq.uniquePassive.id), `Duplicate uniquePassive id: ${uniq.uniquePassive.id}`);
    seenPassives.add(uniq.uniquePassive.id);
    assert.ok(uniq.uniquePassive.desc.length >= 30);

    assert.ok(Catalog.getBossUniqueByBossId(uniq.bossId), `getBossUniqueByBossId must resolve for ${uniq.bossId}`);
  }

  assert.equal(seenBosses.size, gameBossIds.size, "Every boss should have at least one dedicated unique");
  assert.equal(Catalog.getBossUniqueByBossId("SkeletonKing").icon, "img/items/act1/unique_skeletal_bow.png");
  assert.equal(Catalog.getBossUniqueByBossId("MagmaColossus").icon, "img/items/act1/unique_magma_aegis.png");
  assert.equal(Catalog.getBossUniqueByBossId("ShadowGargoyle").icon, "img/items/act1/unique_gargoyle_fangs.png");
  assert.equal(Catalog.getBossUniqueByBossId("Ignis").icon, "img/items/act1/unique_ignis_hammer.png");
  assert.equal(Catalog.getBossUniqueByBossId("UfoLichwaly").icon, "img/items/act1/unique_lichwala_staff.png");
});

test("all player-facing names and descriptions are clean Polish with ZERO forbidden jargon", () => {
  const texts = collectPlayerFacingTexts();
  assert.ok(texts.length >= 180, `Expected rich Polish catalog texts, found ${texts.length}`);

  let polishDiacriticsHits = 0;
  for (const [loc, value] of texts) {
    assert.equal(typeof value, "string", `${loc} must be a string`);
    assert.ok(value.trim().length > 0, `${loc} must not be empty`);

    for (const rx of FORBIDDEN_JARGON) {
      assert.equal(rx.test(value), false, `Forbidden jargon matched ${rx} in ${loc}: "${value}"`);
    }
    if (/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/.test(value)) {
      polishDiacriticsHits++;
    }
  }

  assert.ok(polishDiacriticsHits >= 95, `Expected natural Polish diacritics across descriptions, got ${polishDiacriticsHits}`);
});

test("100% of referenced asset paths exist on disk with ZERO Tiny RPG or legacy icon paths", () => {
  const paths = Catalog.listAssetPaths();
  assert.ok(paths.length >= 115, `Expected >= 115 verified asset paths (92 icons + 20 mobs + VFX + Hero + arrow), got ${paths.length}`);

  const legacyIconRx = /^img\/icons\/(?!v2\/|gems\/prototype\/)/;
  for (const relPath of paths) {
    assert.equal(typeof relPath, "string");
    assert.ok(!path.isAbsolute(relPath), `Asset path must be relative: ${relPath}`);
    assert.equal(/Tiny\s*RPG/i.test(relPath), false, `Forbidden Tiny RPG path found: ${relPath}`);
    assert.equal(/Sounds and Sprites/i.test(relPath), false, `Old external pack path found: ${relPath}`);
    assert.equal(legacyIconRx.test(relPath), false, `Legacy pre-v2 icon path found: ${relPath}`);

    const full = path.join(REPO_ROOT, relPath);
    assert.ok(fs.existsSync(full), `Missing asset on disk: ${relPath}`);
    const stat = fs.statSync(full);
    assert.ok(stat.isFile() && stat.size > 0, `Asset must be a non-empty file: ${relPath}`);
  }
});

test("lookup helpers handle valid and unknown keys safely", () => {
  assert.equal(Catalog.getWeaponClass("bow").name, "Łuk");
  assert.equal(Catalog.getWeaponClass("unknown_weapon"), null);
  assert.equal(Catalog.resolveWeaponClass("unknown_weapon").id, "sword");

  assert.equal(Catalog.getStatusEffect("shock").name, "Porażenie");
  assert.equal(Catalog.getStatusEffect("shadow_step").name, "Krok Cienia");
  assert.equal(Catalog.getStatusEffect("unknown_status"), null);

  assert.equal(Catalog.getWeaponTrait("blood_edge").name, "Krwawa Krawędź");
  assert.equal(Catalog.getWeaponTrait("unknown_trait"), null);

  assert.equal(Catalog.getExpansionEnemy("bone_shieldbearer").name, "Kościany Tarczownik");
  assert.equal(Catalog.getExpansionEnemy("orc_berserker"), null);
  assert.equal(Catalog.getExpansionEnemy("unknown_enemy"), null);

  assert.equal(Catalog.getBossUniqueByBossId("Ignis").id, "ignis_worldbreaker_hammer");
  assert.equal(Catalog.getBossUniqueByBossId("UnknownBoss"), null);

  assert.deepEqual(Catalog.getWeaponIconPool("warhammer", "legendary"), [
    "img/icons/v2/warhammers/hammer_5.png",
    "img/icons/v2/warhammers/hammer_6.png"
  ]);
  assert.deepEqual(Catalog.getWeaponIconPool("bow", "unique"), [
    "img/icons/v2/bows/bow_5.png",
    "img/icons/v2/bows/bow_6.png"
  ]);
  assert.ok(Catalog.getWeaponNamePool("daggers", "common").length >= 3);

  assert.deepEqual(Catalog.getExtraGearIconPool("helmet", "epic"), [
    "img/icons/v2/helmets/helmet_3.png",
    "img/icons/v2/helmets/helmet_7.png"
  ]);
  assert.deepEqual(Catalog.getExtraGearIconPool("offhand", "epic", "quiver"), [
    "img/icons/v2/quivers/quiver_3.png",
    "img/icons/v2/quivers/quiver_4.png"
  ]);
  assert.deepEqual(Catalog.getExtraGearIconPool("offhand", "legendary", "focus"), [
    "img/icons/v2/focuses/focus_4.png",
    "img/icons/v2/focuses/focus_5.png"
  ]);
  assert.ok(Catalog.getExtraGearNamePool("boots", "common").includes("Klapki Obszczymura"));
  assert.equal(Catalog.getExtraGearDef("unknown_slot"), null);
});

test("MAP_MODS_V2 defines 21 map mods across environment (10), horde (7), and treasure (4)", () => {
  assert.equal(Catalog.MAP_MODS_V2.length, 21);

  const expectedByCategory = {
    environment: ["meteor_shower", "frost_gale", "acid_fissures", "solar_pylons", "blood_eclipse", "lightning_conduits", "gravity_wells", "spore_bloom", "frost_mirrors", "time_dilation"],
    horde: ["dense_swarms", "immortal_escort", "volatile_blood", "shadow_hunters", "iron_carapace", "cursed_haste", "berserk_elites"],
    treasure: ["ancient_caches", "gold_rush", "gem_seal", "forge_bounty"]
  };

  const seenIds = new Set();
  for (const mod of Catalog.MAP_MODS_V2) {
    assert.ok(!seenIds.has(mod.id), `Duplicate map mod id: ${mod.id}`);
    seenIds.add(mod.id);
    assert.ok(mod.name.length > 0);
    assert.ok(["environment", "horde", "treasure"].includes(mod.category), `Invalid category: ${mod.category}`);
    assert.ok(mod.categoryLabel.length > 0);
    assert.match(mod.color, /^#[0-9a-f]{6}$/i);
    assert.ok(IconLibrary.has(mod.svgIcon), `Missing IconLibrary icon '${mod.svgIcon}' on map mod ${mod.id}`);
    assert.ok(mod.desc.length >= 25 && /\d/.test(mod.desc), `Map mod ${mod.id} needs concrete numeric description`);
    assert.equal(typeof mod.lootBonus, "number");
    assert.equal(typeof mod.goldBonus, "number");
    assert.equal(typeof mod.gemBonus, "number");
    assert.equal(typeof mod.rarityBonus, "number");
    assert.ok(mod.effects && typeof mod.effects === "object" && Object.keys(mod.effects).length >= 2);
    assert.equal(Catalog.getMapMod(mod.id).id, mod.id);
  }

  for (const [cat, expectedIds] of Object.entries(expectedByCategory)) {
    const list = Catalog.getMapModsByCategory(cat);
    assert.equal(list.length, expectedIds.length, `Category ${cat} expected ${expectedIds.length} mods`);
    assert.deepEqual(list.map((m) => m.id), expectedIds);
  }

  assert.deepEqual(Catalog.getMapModsByCategory("unknown_cat"), []);
  assert.equal(Catalog.getMapMod("unknown_mod"), null);
  assert.equal(Catalog.getMapMod("meteor_shower").lootBonus, 0.30);
  assert.equal(Catalog.getMapMod("blood_eclipse").gemBonus, 0.12);
  assert.equal(Catalog.getMapMod("gold_rush").goldBonus, 0.60);
  assert.equal(Catalog.getMapMod("gem_seal").effects.guaranteedBossExtraGems, 1);
});

test("MAP_TIERS_RARITY defines normal, magic, rare, and cursed tiers with exact costs and rules", () => {
  assert.deepEqual(Object.keys(Catalog.MAP_TIERS_RARITY), ["normal", "magic", "rare", "cursed"]);

  for (const [key, tier] of Object.entries(Catalog.MAP_TIERS_RARITY)) {
    assert.equal(tier.id, key);
    assert.ok(tier.name.length > 0 && tier.shortName.length > 0 && tier.desc.length >= 20);
    assert.match(tier.color, /^#[0-9a-f]{6}$/i);
    assert.ok(IconLibrary.has(tier.svgIcon), `Missing IconLibrary icon '${tier.svgIcon}' on map tier ${key}`);
  }

  assert.equal(Catalog.MAP_TIERS_RARITY.normal.modCount, 0);
  assert.equal(Catalog.MAP_TIERS_RARITY.normal.goldCost, 0);

  assert.equal(Catalog.MAP_TIERS_RARITY.magic.modCount, 2);
  assert.equal(Catalog.MAP_TIERS_RARITY.magic.goldCost, 35);
  assert.equal(Catalog.MAP_TIERS_RARITY.magic.lootBonus, 0.15);

  assert.equal(Catalog.MAP_TIERS_RARITY.rare.modCount, 4);
  assert.equal(Catalog.MAP_TIERS_RARITY.rare.goldCost, 85);
  assert.equal(Catalog.MAP_TIERS_RARITY.rare.lootBonus, 0.35);
  assert.equal(Catalog.MAP_TIERS_RARITY.rare.guaranteedBossMinRarity, "rare");

  assert.equal(Catalog.MAP_TIERS_RARITY.cursed.modCount, 5);
  assert.equal(Catalog.MAP_TIERS_RARITY.cursed.minTreasureMods, 1);
  assert.equal(Catalog.MAP_TIERS_RARITY.cursed.goldCost, 160);
  assert.equal(Catalog.MAP_TIERS_RARITY.cursed.lootBonus, 0.60);
  assert.equal(Catalog.MAP_TIERS_RARITY.cursed.gemBonus, 0.25);
  assert.ok(Catalog.MAP_TIERS_RARITY.cursed.uniqueBonus > Catalog.MAP_TIERS_RARITY.rare.uniqueBonus);
});

test("MAP_EVENTS defines 6 animated arena events with valid icons and timers", () => {
  const expectedIds = [
    "blood_ritual",
    "storm_obelisk",
    "treasure_goblin",
    "breach_v2",
    "twin_shrines",
    "executioner_contract"
  ];
  assert.deepEqual(Object.keys(Catalog.MAP_EVENTS), expectedIds);

  for (const id of expectedIds) {
    const ev = Catalog.MAP_EVENTS[id];
    assert.equal(ev.id, id);
    assert.ok(ev.name.length > 0 && ev.badge.length > 0);
    assert.match(ev.color, /^#[0-9a-f]{6}$/i);
    assert.ok(IconLibrary.has(ev.svgIcon), `Missing IconLibrary icon '${ev.svgIcon}' on event ${id}`);
    assert.ok(ev.shortDesc.length >= 20 && ev.desc.length >= 30);
    assert.ok(Number.isFinite(ev.durationSec) && ev.durationSec >= 10);
    assert.equal(Catalog.getMapEvent(id).id, id);
  }
  assert.equal(Catalog.getMapEvent("unknown_event"), null);
});

test("ELEMENTAL_REACTIONS defines 6 status/element reactions with lookup helper", () => {
  const expected = {
    frost_shatter: ["chill", "crit_or_hammer"],
    hellfire_burst: ["burn", "shock"],
    acid_detonation: ["poison", "burn"],
    open_vein: ["bleed", "sunder"],
    blood_storm: ["shock", "bleed"],
    frozen_chains: ["chill", "bleed"]
  };
  assert.deepEqual(Object.keys(Catalog.ELEMENTAL_REACTIONS), Object.keys(expected));

  for (const [id, expectedStatuses] of Object.entries(expected)) {
    const rx = Catalog.ELEMENTAL_REACTIONS[id];
    assert.equal(rx.id, id);
    assert.deepEqual(rx.statuses, expectedStatuses);
    assert.ok(rx.name.length > 0 && rx.shortTag.length > 0);
    assert.match(rx.color, /^#[0-9a-f]{6}$/i);
    assert.ok(IconLibrary.has(rx.svgIcon), `Missing IconLibrary icon '${rx.svgIcon}' on reaction ${id}`);
    assert.ok(rx.triggerDesc.length >= 15 && rx.effectDesc.length >= 25 && /\d/.test(rx.effectDesc));
    assert.equal(Catalog.getElementalReaction(id).id, id);
  }
  assert.equal(Catalog.getElementalReaction("unknown_reaction"), null);
});

test("BREAKTHROUGH_CARDS defines 10 weapon-class cards (2 per class) + 5 universal risk/power pacts", () => {
  assert.equal(Catalog.BREAKTHROUGH_CARDS.length, 15);

  const weaponClasses = ["sword", "bow", "daggers", "warhammer", "staff"];
  const expectedPacts = ["blood_pact", "golden_vow", "arcane_frenzy", "glass_cannon", "juggernaut_oath"];

  const seenIds = new Set();
  for (const card of Catalog.BREAKTHROUGH_CARDS) {
    assert.ok(!seenIds.has(card.id), `Duplicate breakthrough card id: ${card.id}`);
    seenIds.add(card.id);
    assert.ok(card.name.length > 0 && card.bonusDesc.length >= 20 && /\d/.test(card.bonusDesc));
    assert.ok(card.rarity === "breakthrough" || card.rarity === "pact");
    assert.match(card.color, /^#[0-9a-f]{6}$/i);
    assert.ok(IconLibrary.has(card.svgIcon), `Missing IconLibrary icon '${card.svgIcon}' on card ${card.id}`);
    assert.ok(card.effect && typeof card.effect === "object" && card.effect.type);

    if (card.rarity === "breakthrough") {
      assert.ok(weaponClasses.includes(card.weaponClass), `Invalid weaponClass on card ${card.id}`);
    } else {
      assert.equal(card.weaponClass, null);
      assert.ok(typeof card.riskDesc === "string" && card.riskDesc.length >= 15 && /\d/.test(card.riskDesc));
    }
  }

  for (const wc of weaponClasses) {
    const classOnly = Catalog.getBreakthroughCardsForWeapon(wc, false);
    assert.equal(classOnly.length, 2, `Weapon ${wc} must have exactly 2 breakthrough cards`);
    const withPacts = Catalog.getBreakthroughCardsForWeapon(wc, true);
    assert.equal(withPacts.length, 7, `Weapon ${wc} pool with pacts should have 7 cards`);
  }

  const pacts = Catalog.BREAKTHROUGH_CARDS.filter((c) => c.rarity === "pact");
  assert.deepEqual(pacts.map((p) => p.id), expectedPacts);
});

test("BOUNTY_CONTRACTS defines 18 varied daily contracts with rewards", () => {
  assert.equal(Catalog.BOUNTY_CONTRACTS.length, 18);

  const seenIds = new Set();
  const goalTypes = new Set();
  let gemRewards = 0;
  let itemRewards = 0;

  for (const b of Catalog.BOUNTY_CONTRACTS) {
    assert.ok(!seenIds.has(b.id), `Duplicate bounty id: ${b.id}`);
    seenIds.add(b.id);
    assert.ok(b.name.length > 0 && b.desc.length >= 20);
    assert.match(b.color, /^#[0-9a-f]{6}$/i);
    assert.ok(IconLibrary.has(b.svgIcon), `Missing IconLibrary icon '${b.svgIcon}' on bounty ${b.id}`);
    assert.ok(b.goalType && Number.isFinite(b.target) && b.target >= 1);
    goalTypes.add(b.goalType);

    assert.ok(b.reward && b.reward.gold > 0 && b.reward.label.length > 0);
    if (b.reward.gemCount > 0) gemRewards++;
    if (b.reward.itemMinRarity) {
      assert.ok(Catalog.RARITY_ORDER.includes(b.reward.itemMinRarity));
      itemRewards++;
    }
  }

  assert.ok(goalTypes.size >= 6, `Expected varied bounty goalTypes, got ${goalTypes.size}`);
  assert.ok(gemRewards >= 3, "At least 3 bounties should reward Gems");
  assert.ok(itemRewards >= 4, "At least 4 bounties should reward Rare+ items");
});

test("HIDEOUT_STATIONS (7 stations on 1280x720) and IGNIS_TEASER_LINES (5 lines) are valid", () => {
  const expectedIds = [
    "map_device",
    "vendor",
    "ignis_forge",
    "stash",
    "contract_board",
    "weapon_rack",
    "training_dummy"
  ];
  assert.equal(Catalog.HIDEOUT_STATIONS.length, 7);
  assert.deepEqual(Catalog.HIDEOUT_STATIONS.map((s) => s.id).sort(), expectedIds.slice().sort());

  for (const st of Catalog.HIDEOUT_STATIONS) {
    assert.ok(st.name.length > 0 && st.shortLabel.length > 0 && st.desc.length >= 20);
    assert.ok(st.x >= 100 && st.x <= 1180, `Station ${st.id} x=${st.x} out of 1280 bounds`);
    assert.ok(st.y >= 180 && st.y <= 660, `Station ${st.id} y=${st.y} out of 720 floor bounds`);
    assert.ok(st.interactRadius >= 60 && st.interactRadius <= 120);
    assert.match(st.color, /^#[0-9a-f]{6}$/i);
    assert.ok(IconLibrary.has(st.svgIcon), `Missing IconLibrary icon '${st.svgIcon}' on station ${st.id}`);
    assert.equal(Catalog.getHideoutStation(st.id).id, st.id);
  }

  // Ensure stations have clean spatial separation on 1280x720 canvas
  for (let i = 0; i < Catalog.HIDEOUT_STATIONS.length; i++) {
    for (let j = i + 1; j < Catalog.HIDEOUT_STATIONS.length; j++) {
      const a = Catalog.HIDEOUT_STATIONS[i];
      const b = Catalog.HIDEOUT_STATIONS[j];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(dist >= 160, `Hideout stations ${a.id} and ${b.id} are too close (${Math.round(dist)}px)`);
    }
  }

  assert.equal(Catalog.getHideoutStation("ignis_forge").lockedUntilVersion, null, "Ignis Forge is unlocked in v0.8.0");
  assert.equal(Catalog.getHideoutStation("unknown_station"), null);

  assert.equal(Catalog.IGNIS_TEASER_LINES.length, 5);
  for (const line of Catalog.IGNIS_TEASER_LINES) {
    assert.equal(typeof line, "string");
    assert.ok(line.length >= 35);
    assert.ok(line.includes("v0.6.0"), `Ignis teaser line should mention v0.6.0: "${line}"`);
  }
});


test("v0.5.5 V055_ASSETS (31+ multi-frame/UI PNGs), NANO_BANANA_SWAP_LIST, and 8 ITEM_POWERS are valid and present on disk", () => {
  assert.equal(typeof Catalog.V055_ASSETS, "object");
  assert.ok(Array.isArray(Catalog.NANO_BANANA_SWAP_LIST));

  const listed = new Set(Catalog.listAssetPaths());
  const allEntries = [
    Catalog.V055_ASSETS.hero.run6f,
    ...Object.values(Catalog.V055_ASSETS.props),
    ...Object.values(Catalog.V055_ASSETS.vfx),
    ...Object.values(Catalog.V055_ASSETS.ui)
  ];
  assert.ok(allEntries.length >= 31, "v0.5.5+ must register at least 31 multi-frame/UI PNG assets (incl. boss_bar_frame)");
  const expectedPending = allEntries.filter((e) => e.needsNanoBanana).length;
  assert.equal(Catalog.NANO_BANANA_SWAP_LIST.length, expectedPending, "Swap list must match exact needsNanoBanana entries");
  for (const entry of allEntries) {
    assert.ok(entry && entry.src && entry.src.endsWith(".png"), `Invalid V055_ASSETS entry: ${JSON.stringify(entry)}`);
    assert.ok(listed.has(entry.src), `listAssetPaths() missing ${entry.src}`);
    const full = path.join(REPO_ROOT, entry.src);
    assert.ok(fs.existsSync(full), `Missing v0.5.5 PNG on disk: ${entry.src}`);
    assert.ok(fs.statSync(full).size > 0, `Empty v0.5.5 PNG on disk: ${entry.src}`);
  }

  // Verify all 8 Item Powers (build-changing procs with elemental PNG backdrop & chips!)
  assert.equal(typeof Catalog.ITEM_POWERS, "object");
  const powerList = Object.values(Catalog.ITEM_POWERS);
  assert.equal(powerList.length, 8, "v0.5.5 must define 8 distinct Item Powers");
  for (const p of powerList) {
    assert.ok(p.id && p.name && p.triggerChip && p.effectChip && p.richDesc);
    assert.ok(p.bgArt && fs.existsSync(path.join(REPO_ROOT, p.bgArt)), `Missing Item Power bgArt: ${p.bgArt}`);
    assert.ok(Array.isArray(p.slots) && p.slots.length > 0);
    assert.equal(Catalog.getItemPower(p.id).id, p.id);
  }

  // rollItemPower returns null for common and valid power for rare/epic/legendary
  assert.equal(Catalog.rollItemPower("weapon", "common", () => 0.1), null);
  const rolled = Catalog.rollItemPower("weapon", "rare", () => 0.25);
  assert.ok(rolled && rolled.id && rolled.bgArt, "Rare weapon must roll an Item Power");
});

test("v0.7.0 V070_ASSETS, 4-theme MAP_MODS_V2 rich metadata, and rebalanced corpse_explosion_30 are valid", () => {
  assert.equal(typeof Catalog.V070_ASSETS, "object");
  assert.equal(typeof Catalog.V070_ASSETS.ui, "object");
  const listed = new Set(Catalog.listAssetPaths());
  const uiAssets = Object.values(Catalog.V070_ASSETS.ui);
  assert.ok(uiAssets.length >= 5, "V070_ASSETS.ui must register at least 5 Batch A UI asset entries");
  for (const entry of uiAssets) {
    assert.ok(entry.fallbackSrc && entry.fallbackSrc.endsWith(".png"));
    assert.ok(fs.existsSync(path.join(REPO_ROOT, entry.fallbackSrc)), `Missing V070 fallbackSrc on disk: ${entry.fallbackSrc}`);
    assert.ok(listed.has(entry.fallbackSrc), `listAssetPaths() missing V070 fallbackSrc: ${entry.fallbackSrc}`);
    if (entry.slotFallbacks) {
      for (const sPath of Object.values(entry.slotFallbacks)) {
        assert.ok(fs.existsSync(path.join(REPO_ROOT, sPath)), `Missing slotFallback on disk: ${sPath}`);
      }
    }
  }

  assert.equal(Catalog.MAP_MODS_V2.length, 21, "MAP_MODS_V2 must contain all 21 mods (18 Act I + 3 Act II)");
  const validThemes = new Set(["cataclysm", "environment", "horde", "treasure"]);
  for (const mod of Catalog.MAP_MODS_V2) {
    assert.ok(validThemes.has(mod.visualTheme), `Invalid visualTheme '${mod.visualTheme}' on ${mod.id}`);
    assert.ok(typeof mod.themeLabel === "string" && mod.themeLabel.length > 0, `Missing themeLabel on ${mod.id}`);
    assert.ok(typeof mod.richDesc === "string" && mod.richDesc.includes("mkw-"), `Missing .mkw-* richDesc on ${mod.id}`);
    assert.ok(typeof mod.riskLabel === "string" && mod.riskLabel.length > 0, `Missing riskLabel on ${mod.id}`);
    assert.ok(typeof mod.rewardLabel === "string" && mod.rewardLabel.length > 0, `Missing rewardLabel on ${mod.id}`);
    assert.ok(mod.bgArt && fs.existsSync(path.join(REPO_ROOT, mod.bgArt)), `Missing MAP_MODS_V2 bgArt on disk: ${mod.bgArt}`);
  }

  const ce = Catalog.ITEM_POWERS.corpse_explosion_30;
  assert.ok(ce && ce.name.includes("4.5%–7% HP"), `corpse_explosion_30 name should reflect 4.5%–7% HP, got ${ce?.name}`);
  assert.equal(ce.params.hpPct, 0.045);
  assert.equal(ce.params.synergyHpPct, 0.07);
});

test("v0.7.0 M2 Batch B V070_ASSETS (5 biome tiles + 8 VFX sheets + 5 obstacle fallbacks), V070_SWAP_LIST, and OBSTACLE_TEMPLATES clearance invariants", () => {
  assert.equal(typeof Catalog.V070_ASSETS.tiles, "object");
  assert.equal(typeof Catalog.V070_ASSETS.vfx, "object");
  assert.equal(typeof Catalog.V070_ASSETS.obstacles, "object");
  assert.ok(Array.isArray(Catalog.V070_SWAP_LIST));

  const listed = new Set(Catalog.listAssetPaths());
  const expectedBiomes = ["throne_of_bones", "burning_abyss", "shadow_cathedral", "forge_of_souls", "ufo_orbit"];
  for (const bId of expectedBiomes) {
    const tile = Catalog.V070_ASSETS.tiles[bId];
    assert.ok(tile && tile.batch === "B", `Missing Batch B tile for ${bId}`);
    assert.ok(tile.fallbackSrc && fs.existsSync(path.join(REPO_ROOT, tile.fallbackSrc)), `Missing tile fallback: ${tile?.fallbackSrc}`);
    assert.ok(listed.has(tile.fallbackSrc), `listAssetPaths missing tile fallback: ${tile.fallbackSrc}`);

    const obs = Catalog.V070_ASSETS.obstacles[bId];
    assert.ok(obs && obs.fallbackSrc && fs.existsSync(path.join(REPO_ROOT, obs.fallbackSrc)), `Missing obstacle fallback for ${bId}`);
  }

  const expectedBatchBVfx = [
    "meteor_crater_sheet", "acid_geyser_sheet", "solar_pylon_sheet", "solar_beam_sheet",
    "frost_gale_sheet", "volatile_blood_orb_sheet", "eclipse_brazier_sheet", "enemy_totem_sheet"
  ];
  for (const k of expectedBatchBVfx) {
    const entry = Catalog.V070_ASSETS.vfx[k];
    assert.ok(entry && entry.batch === "B", `Missing Batch B VFX entry ${k}`);
    assert.ok(entry.targetSrc && entry.targetSrc.endsWith(".png"));
    assert.ok(entry.fallbackSrc && fs.existsSync(path.join(REPO_ROOT, entry.fallbackSrc)), `Missing Batch B VFX fallback ${entry?.fallbackSrc}`);
    assert.ok(listed.has(entry.fallbackSrc), `listAssetPaths missing Batch B VFX fallback ${entry.fallbackSrc}`);
  }

  const expectedPendingV070 = Object.values(Catalog.V070_ASSETS)
    .flatMap((grp) => Object.values(grp))
    .filter((e) => e && e.needsNanoBanana).length;
  assert.equal(Catalog.V070_SWAP_LIST.length, expectedPendingV070, "V070_SWAP_LIST must match all pending needsNanoBanana entries");

  // Validate OBSTACLE_TEMPLATES across all 5 biomes inside 3420x1860 ARENA_BOX (90..3330, 380..1760)
  const ARENA = { minX: 90, maxX: 3330, minY: 380, maxY: 1760 };
  const HERO_START = { x: 1710, y: 1070 };
  for (const bId of expectedBiomes) {
    const templates = Catalog.getObstacleTemplatesForBiome(bId);
    assert.ok(Array.isArray(templates) && templates.length >= 4, `Biome ${bId} must define >= 4 obstacle templates`);
    for (const tmpl of templates) {
      assert.ok(tmpl.id && tmpl.name && Array.isArray(tmpl.obstacles) && tmpl.obstacles.length >= 4);
      for (let i = 0; i < tmpl.obstacles.length; i++) {
        const a = tmpl.obstacles[i];
        assert.ok(a.radius >= 46 && a.radius <= 64, `Obstacle radius must be 46..64, got ${a.radius}`);
        assert.ok(a.sprite && fs.existsSync(path.join(REPO_ROOT, a.sprite)), `Missing obstacle sprite on disk: ${a.sprite}`);
        assert.ok(
          a.x - ARENA.minX >= 220 && ARENA.maxX - a.x >= 220 &&
          a.y - ARENA.minY >= 220 && ARENA.maxY - a.y >= 220,
          `Obstacle (${a.x},${a.y}) in ${tmpl.id} violates >=220px ARENA_BOX edge margin`
        );
        assert.ok(
          Math.hypot(a.x - HERO_START.x, a.y - HERO_START.y) >= 200,
          `Obstacle (${a.x},${a.y}) in ${tmpl.id} violates >=200px hero start clearance`
        );
        for (let j = i + 1; j < tmpl.obstacles.length; j++) {
          const b = tmpl.obstacles[j];
          const edgeClearance = Math.hypot(a.x - b.x, a.y - b.y) - a.radius - b.radius;
          assert.ok(
            edgeClearance >= 260,
            `Obstacles ${i} & ${j} in ${tmpl.id} have ${edgeClearance.toFixed(1)}px edge clearance (< 260px)`
          );
        }
      }
    }
  }
});

test("v0.7.0 M3 Batch C & D V070_ASSETS, 5 tactical roles per biome, and disk fallbacks are valid", () => {
  const v070 = Catalog.V070_ASSETS;
  assert.ok(v070.vfx.cage_exit_chevron_sheet && v070.vfx.cage_exit_chevron_sheet.batch === "C");
  assert.ok(v070.vfx.commander_banner_sheet && v070.vfx.commander_banner_sheet.batch === "C");
  assert.ok(v070.vfx.commander_aura_sheet && v070.vfx.commander_aura_sheet.batch === "C");
  assert.ok(v070.cages && Object.keys(v070.cages).length >= 8, "Must define Act I + Act II biome cage sheets");
  for (const act2Id of ["amber_plague_mire", "eternal_frost_bastion", "golden_chancery_of_time"]) {
    assert.ok(v070.cages[act2Id] && !v070.cages[act2Id].needsNanoBanana, `Act II cage sheet must be ready for ${act2Id}`);
    assert.ok(fs.existsSync(path.join(REPO_ROOT, v070.cages[act2Id].targetSrc)), `Missing Act II cage PNG: ${v070.cages[act2Id].targetSrc}`);
    assert.ok(v070.obstacles[act2Id] && !v070.obstacles[act2Id].needsNanoBanana, `Act II obstacle sheet must be ready for ${act2Id}`);
    assert.ok(fs.existsSync(path.join(REPO_ROOT, v070.obstacles[act2Id].targetSrc)), `Missing Act II obstacle PNG: ${v070.obstacles[act2Id].targetSrc}`);
  }
  for (const p0Key of ["runic_mine_sheet", "staff_supernova_beam_sheet", "sword_cyclone_sheet"]) {
    const entry = v070.vfx[p0Key];
    assert.ok(entry && !entry.needsNanoBanana, `P0 VFX sheet must be ready: ${p0Key}`);
    assert.ok(fs.existsSync(path.join(REPO_ROOT, entry.targetSrc)), `Missing P0 VFX PNG: ${entry.targetSrc}`);
  }

  const expectedBatchCDEnemies = [
    "catacomb_marshal", "abyss_warchief", "blood_inquisitor", "furnace_overseer", "astral_commander",
    "bone_wheeler", "magma_roller", "shadow_spinner", "plasma_gyro",
    "bone_gravedigger", "lava_geomancer", "shadow_weaver", "forge_cagesmith", "field_custodian"
  ];
  for (const ek of expectedBatchCDEnemies) {
    const entry = v070.enemies[ek];
    assert.ok(entry && (entry.batch === "C" || entry.batch === "D"), `Missing Batch C/D enemy in V070_ASSETS.enemies: ${ek}`);
    if (entry.needsNanoBanana) {
      assert.ok(entry.fallbackSrc && fs.existsSync(path.join(REPO_ROOT, entry.fallbackSrc)), `Missing fallbackSrc on disk for ${ek}: ${entry && entry.fallbackSrc}`);
      assert.ok(Catalog.V070_SWAP_LIST.some((s) => s.key === ek && s.group === "enemies"), `Missing ${ek} in V070_SWAP_LIST`);
    } else {
      assert.ok(entry.targetSrc && fs.existsSync(path.join(REPO_ROOT, entry.targetSrc)), `Missing generated targetSrc on disk for ${ek}: ${entry && entry.targetSrc}`);
    }
  }

  for (const ck of ["throne_of_bones", "burning_abyss", "shadow_cathedral", "forge_of_souls", "ufo_orbit"]) {
    const cage = v070.cages[ck];
    assert.ok(cage && cage.batch === "C");
    const activeSrc = cage.needsNanoBanana ? cage.fallbackSrc : cage.targetSrc;
    assert.ok(activeSrc && fs.existsSync(path.join(REPO_ROOT, activeSrc)), `Missing cage asset on disk: ${activeSrc}`);
  }

  // Zero forbidden jargon across newly added M3 unit & role descriptions
  const jargonRe = /\b(APS|IIQ|IIR|CWDT|DPS meter|Alch\s*&\s*Go|Proliferacja)\b/i;
  for (const r of Object.values(Catalog.ENEMY_ROLES)) {
    assert.ok(!jargonRe.test(r.name), `Forbidden jargon in role name: ${r.name}`);
  }
  for (const e of Object.values(Catalog.EXPANSION_ENEMIES)) {
    assert.ok(!jargonRe.test(`${e.name} ${e.desc} ${e.roleLabel}`), `Forbidden jargon in ${e.key}`);
  }
});



test("v0.8.0 FORGE_CURRENCIES, IGNIS_FORGE_RECIPES (6 equipment + 6 gem), and Daggers rebalance are valid", () => {
  assert.ok(Catalog.FORGE_CURRENCIES?.ignis_ember && Catalog.FORGE_CURRENCIES?.rune_essence);
  assert.equal(Catalog.FORGE_CURRENCIES.ignis_ember.field, "ignisEmbers");
  assert.equal(Catalog.FORGE_CURRENCIES.rune_essence.field, "runeEssence");

  const recipes = Catalog.IGNIS_FORGE_RECIPES;
  assert.ok(recipes && Array.isArray(recipes.equipment) && Array.isArray(recipes.gems));
  assert.equal(recipes.equipment.length, 6);
  assert.equal(recipes.gems.length, 6);

  const unlockTiers = new Set([...recipes.equipment, ...recipes.gems].map((r) => r.unlockTier));
  for (const t of [1, 3, 5, 6, 8, 10, 12, 14]) {
    assert.ok(unlockTiers.has(t), `Expected Forge recipe milestone unlock tier ${t}`);
  }
  const daggers = Catalog.WEAPON_CLASSES.daggers;
  assert.ok(daggers.damageScale.atkMul >= 0.95, `v0.8.0 Daggers atkMul should be >= 0.95 (got ${daggers.damageScale.atkMul})`);
  assert.ok(daggers.attackSpeedMul >= 1.6, `v0.8.0 Daggers attackSpeedMul should be >= 1.6 (got ${daggers.attackSpeedMul})`);

  const salv = recipes.equipment.find((r) => r.id === "salvage_item");
  assert.deepEqual(salv.yields, { common: 2, rare: 4, epic: 7, empowered: 14, legendary: 14, unique: 18 });
  const crush = recipes.gems.find((r) => r.id === "gem_crush");
  assert.equal(crush.yieldPerTier, 5);
});

test("v0.9.1 WORLD_UNIQUES defines 6 iconic Polish world-drop uniques with valid v2 icons on disk", () => {
  assert.ok(Array.isArray(Catalog.WORLD_UNIQUES));
  assert.equal(Catalog.WORLD_UNIQUES.length, 6);
  const expectedIds = new Set([
    "kastety_thc",
    "miecz_tadka_z_firmy",
    "helm_korony_obszczymura",
    "zbroja_twojego_taty_prime",
    "buty_miska_z_nadarzyna",
    "pierscien_wiecznego_korisa"
  ]);
  const seenPassives = new Set();
  for (const uniq of Catalog.WORLD_UNIQUES) {
    assert.ok(expectedIds.has(uniq.id), `Unexpected world unique id: ${uniq.id}`);
    expectedIds.delete(uniq.id);
    assert.equal(uniq.rarityKey, "unique");
    assert.ok(
      uniq.icon.startsWith("img/items/act1/") || uniq.icon.startsWith("img/icons/v2/"),
      `World unique ${uniq.id} must use img/items/act1/ or img/icons/v2/`
    );
    assert.ok(fs.existsSync(path.join(REPO_ROOT, uniq.icon)), `Missing icon on disk for ${uniq.id}: ${uniq.icon}`);
    assert.ok(IconLibrary.has(uniq.svgIcon), `Missing IconLibrary icon '${uniq.svgIcon}' for ${uniq.id}`);
    if (uniq.slot === "weapon") {
      assert.ok(Catalog.WEAPON_CLASSES[uniq.weaponClass], `Invalid weaponClass '${uniq.weaponClass}' on ${uniq.id}`);
    }
    for (const tid of (uniq.traitIds || [])) {
      assert.ok(Catalog.getWeaponTrait(tid), `Unknown traitId '${tid}' on ${uniq.id}`);
    }
    assert.ok(uniq.uniquePassive && uniq.uniquePassive.id && uniq.uniquePassive.name && uniq.uniquePassive.desc);
    assert.ok(!seenPassives.has(uniq.uniquePassive.id), `Duplicate uniquePassive id: ${uniq.uniquePassive.id}`);
    seenPassives.add(uniq.uniquePassive.id);
    assert.equal(Catalog.getUniqueById(uniq.id)?.id, uniq.id);
  }
  assert.equal(expectedIds.size, 0, "All 6 WORLD_UNIQUES must be present");
  assert.equal(Catalog.getAllUniques().length, 17, "getAllUniques must return 11 BOSS_UNIQUES + 6 WORLD_UNIQUES");
});
