const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const rules = require('../scripts/phase3.js');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'scripts/app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'classic.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');

test('nine independent paths expose core, two branches and one mastery', () => {
  assert.equal(rules.PATHS.length, 9);
  assert.equal(new Set(rules.PATHS.map(p => p.id)).size, 9);
  for (const pathDef of rules.PATHS) {
    assert.equal(pathDef.nodes.length, 4, pathDef.id);
    assert.deepEqual(pathDef.nodes.map(n => n.kind), ['core', 'branch', 'branch', 'mastery']);
    assert.equal(pathDef.nodes[3].cost, 5);
    assert.ok(fs.existsSync(path.join(root, pathDef.image)), pathDef.image);
  }
});

test('staff enchant rarity chances and deterministic ring migration are stable', () => {
  assert.equal(rules.rollStaffEnchant('Common', () => .99), null);
  assert.equal(rules.rollStaffEnchant('Legendary', () => .99).id, 'stormlord');
  const ring = { type:'ring', rarity:'Epic' };
  rules.migrateRing(ring);
  assert.equal(ring.staffEnchantPowerPercent, 33);
  assert.equal(ring.ringRune, null);
  ring.staffEnchantPowerPercent = 39;
  rules.migrateRing(ring);
  assert.equal(ring.staffEnchantPowerPercent, 39);
});

test('poison limit composes base, gauntlet and astrology without replacing either', () => {
  const astro = { rank:id => id === 'venomStacks' ? 25 : 0 };
  assert.equal(rules.poisonLimit(astro, { affix:{ id:'venom_claws' } }), 9);
  assert.equal(rules.poisonLimit(astro, null), 7);
});

test('phase 3 UI and runtime expose every visible status and persisted state', () => {
  for (const token of ['Podpalenie:', 'CHILLED:', 'Jad:', 'Odwilż:', 'Ogłuszony:', 'Wyrok:']) assert.ok(app.includes(token), token);
  for (const field of ['phase3Combat', 'astrologyInvestmentOrder', 'astrologyActiveMasteries', 'currentMonsterChillReduction', 'stunImmuneUntilAction']) assert.ok(app.includes(field), field);
  assert.ok(html.includes('scripts/phase3.js'));
  assert.ok(css.includes('.enemy-status.chill'));
  assert.ok(css.includes('.enemy-card-status-badge.stun'));
});

test('potion, Heal, sword charge and unlimited forge use Phase 3 contracts', () => {
  assert.match(app, /this\.canheal = false;/);
  assert.match(app, /gracz\.hp = maxHp;/);
  assert.match(rules.PATHS.find(pathDef => pathDef.id === 'alchemy').nodes[0].effect(25), /całe HP/);
  assert.match(app, /this\.cost = 6;/);
  assert.match(app, /6 \+ gracz\.magia \* \.15/);
  assert.match(app, /weaponCharge\+\+;[\s\S]*weaponCharge >= maxCharge/);
  assert.doesNotMatch(app, /if \(upLevel >= 10\) return/);
  assert.match(app, /150 \* Math\.pow\(1\.38, upLevel - 9\)/);
  assert.match(app, /reforgePhase3Special\(\)/);
  assert.match(app, /rollStaffEnchantment\(item\.rarity, true\)/);
  assert.match(app, /rollRingRune\(item\.rarity, true\)/);
  assert.equal((app.match(/this\.recordOffensiveCast\(/g) || []).length, 4);
  assert.match(app, /AFFIX_TIER_RANGES/);
});
