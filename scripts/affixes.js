/* Pure equipment rules, shared by the browser and deterministic Node tests. */
(function (root) {
  const stats = ["atak", "hp", "astrologia", "magia"];
  function list(item) {
    const a = item?.affixes || {};
    return [...(a.prefixes ?? (a.prefix ? [a.prefix] : [])),
      ...(a.suffixes ?? (a.suffix ? [a.suffix] : []))].filter(Boolean);
  }
  function bonuses(items) {
    const result = {};
    for (const item of items.filter(Boolean)) for (const affix of list(item)) {
      const multiplier = Number.isFinite(affix.rollMultiplier) ? affix.rollMultiplier : 1;
      for (const [key, value] of Object.entries(affix)) {
        if (["rollMultiplier", "rollStrengthPercent"].includes(key)) continue;
        if (typeof value === "number" && Number.isFinite(value)) result[key] = (result[key] || 0) + value * multiplier;
        if (typeof value === "boolean") result[key] = Boolean(result[key] || value);
      }
    }
    return result;
  }
  function snapshot(item) {
    return Object.fromEntries(stats.map(key => [key, Number(item[key]) || 0]));
  }
  // Legacy saves baked only the FIRST stat affix. Recover that baseline once.
  // A previously reforged legacy item has no recoverable historical baseline.
  function initialize(item, fresh = false) {
    if (item.affixBase) return;
    item.affixBase = snapshot(item);
    const p = item.affixes?.prefix, s = item.affixes?.suffix;
    const unique = item.subtype === "unique" || list(item).some(a => ["molten_core", "hellfire_guard"].includes(a.id));
    if (!fresh && !unique) {
      if (item.type === "sword" && item.subtype !== "staff" && p?.attackBonusPercent)
        item.affixBase.atak /= 1 + p.attackBonusPercent / 100;
      if (item.type === "gauntlet") item.affixBase.atak -= p?.flatAttack || 0;
      if (item.type === "chestplate") item.affixBase.hp /= 1 + (s?.extraHpPercent || 0);
      if (item.type === "shield") item.affixBase.hp -= p?.bonusHp || 0;
      if (item.subtype === "staff") item.affixBase.astrologia -= s?.bonusAstro || 0;
    }
    item.affixBaseTitle = item.title || "";
    if (!unique) {
      if (p && item.affixBaseTitle.startsWith(p.name + " ")) item.affixBaseTitle = item.affixBaseTitle.slice(p.name.length + 1);
      if (s && item.affixBaseTitle.endsWith(" " + s.name)) item.affixBaseTitle = item.affixBaseTitle.slice(0, -s.name.length - 1);
    }
    item.affixVersion = 1;
  }
  function refresh(item, fresh = false) {
    initialize(item, fresh);
    const b = bonuses([item]), base = item.affixBase;
    item.atak = Math.max(0, Math.round(base.atak * (1 + (b.attackBonusPercent || 0) / 100) + (b.flatAttack || 0)));
    item.hp = Math.max(0, Math.round(base.hp * (1 + (b.extraHpPercent || 0)) + (b.bonusHp || 0)));
    item.astrologia = Math.max(0, Math.round(base.astrologia + (b.bonusAstro || 0)));
    item.magia = base.magia;
    if (item.subtype !== "unique" && !list(item).some(a => ["molten_core", "hellfire_guard"].includes(a.id))) {
      const a = item.affixes || {};
      item.title = [...(a.prefixes ?? (a.prefix ? [a.prefix] : [])).map(x => x.name), item.affixBaseTitle,
        ...(a.suffixes ?? (a.suffix ? [a.suffix] : [])).map(x => x.name)].join(" ");
    }
    return item;
  }
  function mitigate(damage, b, magic = false) {
    return Math.max(0, Math.round(damage * Math.max(0, 1 - (b.dmgReduction || 0)) *
      (magic && b.runicAegis ? 0.7 : 1) - (b.flatReduction || 0)));
  }
  function manaCost(base, b, free = false) {
    return free ? 0 : Math.max(base > 0 ? 1 : 0, base - (b.manaCostReduction || 0));
  }
  const api = { list, bonuses, snapshot, initialize, refresh, mitigate, manaCost };
  root.AffixRules = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
