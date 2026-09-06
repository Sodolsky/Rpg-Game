const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../scripts/app.js'),'utf8');
const AffixRules = require('../scripts/affixes.js');
function section(a,b) { return source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a))); }
function fixture() {
  const container={children:[],querySelectorAll(){return this.children;},appendChild(el){this.children.push(el);},set innerHTML(v){this.children=[];}};
  const c={AffixRules,container,gracz:{hp:50},mods:{buffmoddmg:1.25},wearingarray:[],combatStatus:{playerBurn:null},
    astrologyTree:{nodes:{lunarWard:{rank:25},starstrike:{rank:12}},rank(id){return this.nodes[id]?.rank||0;},description(id){return id+': '+this.rank(id)+'%';}},
    dungeonPathManager:{currentRewardModifier:{goldMultiplier:1.5,xpMultiplier:1.2}},
    affixCombatState:()=>({riposte:true,kills:2,cheatDeathUsed:false}),
    equipmentAffixes:()=>({bloodlust:true,cheatDeath:true}),save(){},
    document:{querySelector:()=>container,createElement:()=>({dataset:{},setAttribute(){}})},
  };
  vm.createContext(c);
  vm.runInContext(`class Spell { static SpellsArray = []; }
    class Meditation { RecalculateDmg() {} }
    class Heal { RecalculateDmg() {} onBuffTick() { gracz.hp += 10; } }
    const medytacja = new Meditation(); const leczenie = new Heal();
    medytacja.turns = 4; leczenie.turns = 3;
    globalThis.medytacja=medytacja; globalThis.leczenie=leczenie;
    `+section('class Buff {','class Fireball extends')+
    section('function updateBuffsUI()','function updatenumbers()')+
    'globalThis.Buff=Buff;',c);
  return c;
}
test('panel includes astrology, every affix and enchant, round and room effects',()=>{
  const c=fixture(); c.wearingarray=[{hasitem:true,item:{title:'Sword',affixes:{prefixes:[{id:'one',name:'One',description:'A'},{id:'two',name:'Two',description:'B'}]},enchantment:{id:'soul_harvest',name:'Soul',description:'Heal'}}}];
  c.updateBuffsUI(); const ids=c.container.children.map(el=>el.dataset.buffId);
  for(const id of ['astro-lunarWard','astro-starstrike','item-one','item-two','enchant-soul_harvest','riposte','bloodlust','death-rescue','room-goldMultiplier']) assert.ok(ids.includes(id),id);
  assert.match(c.container.children.find(el=>el.dataset.buffId==='riposte').title,/50%/);
});
test('buff registration needs no DOM slot and Heal expiry preserves Meditation',()=>{
  const c=fixture(); new c.Buff(null,3,'Meditation','',c.medytacja); new c.Buff(null,1,'Heal','',c.leczenie);
  assert.equal(c.Buff.BuffsArray.length,2);
  assert.ok(c.container.children.some(el=>el.dataset.buffId==='spell-heal'));
  [...c.Buff.BuffsArray].forEach(b=>b.TickBuff());
  assert.equal(c.gracz.hp,60); assert.equal(c.mods.buffmoddmg,1.25);
  assert.equal(c.medytacja.iscasted,true); assert.equal(c.leczenie.iscasted,false);
});
test('JSON roundtrip restores timed buffs, counts and multiplier then expires cleanly',()=>{
  const c=fixture(); new c.Buff(null,2,'Meditation','',c.medytacja); new c.Buff(null,2,'Heal','',c.leczenie);
  const saved=JSON.parse(JSON.stringify(c.Buff.serialize())); c.Buff.restore(saved);
  assert.equal(c.mods.buffmoddmg,1.25); assert.equal(c.Buff.BuffsArray.length,2);
  for(let i=0;i<2;i++) [...c.Buff.BuffsArray].forEach(b=>b.TickBuff());
  assert.equal(c.mods.buffmoddmg,1); assert.equal(c.Buff.BuffsArray.length,0);
  assert.equal(c.gracz.hp,70);
  assert.ok(!c.container.children.some(el=>el.dataset.buffId==='spell-meditation'));
});
test('tooltip instances are disposed and effect text is rendered as text, not HTML',()=>{
  const c=fixture(); c.updateBuffsUI(); let destroyed=0;
  for(const el of c.container.children) el._tippy={destroy(){destroyed++;}};
  const count=c.container.children.length; c.updateBuffsUI(); assert.equal(destroyed,count);
  c.wearingarray=[{hasitem:true,item:{title:'Test',affixes:{prefixes:[{id:'x',name:'<img>',description:'<script>'}]}}}];
  c.updateBuffsUI(); assert.equal(c.container.children.find(e=>e.dataset.buffId==='item-x').textContent,'💎 <img>');
});
test('legacy missing buffs and malformed records do not create permanent boosts',()=>{
  const c=fixture(); c.Buff.restore(); assert.equal(c.mods.buffmoddmg,1);
  c.Buff.restore([{id:'meditation',turns:0},{id:'unknown',turns:4}]); assert.equal(c.Buff.BuffsArray.length,0);
});
test('save/load wiring includes solo DoTs, player burn, chill and timed buffs',()=>{
  const save=section('function save() {','function normalizeLegacyItemIcon');
  const load=section('function load() {','function red(');
  for(const key of ['timedBuffs','playerBurn','currentMonsterBurn','currentMonsterPoison','currentMonsterChill']) {
    assert.ok(save.includes(key+':'),key+' serialized'); assert.ok(load.includes('savedstate.'+key),key+' restored');
  }
});
