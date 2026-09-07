const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../scripts/app.js'),'utf8');
const styles = fs.readFileSync(require.resolve('../style.css'),'utf8');
const AffixRules = require('../scripts/affixes.js');
function section(a,b) { return source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a))); }
function fixture() {
  const container={children:[],querySelectorAll(){return this.children;},appendChild(el){this.children.push(el);},set innerHTML(v){this.children=[];}};
  const tactical={attackMultiplier:1,manaDiscountTurns:0,cleanseImmunityTurns:0,shield:0,perfectBlockHits:0,venomHits:0,extraTurnCharges:0,fortuneGoldMultiplier:1,reflectTurns:0,phoenixReady:false,phoenixUsed:false};
  const c={AffixRules,container,gracz:{hp:50},mods:{buffmoddmg:1.25},wearingarray:[],combatStatus:{playerBurn:null},
    astrologyTree:{nodes:{lunarWard:{rank:25},starstrike:{rank:12}},rank(id){return this.nodes[id]?.rank||0;},description(id){return id+': '+this.rank(id)+'%';}},
    dungeonPathManager:{currentRewardModifier:{goldMultiplier:1.5,xpMultiplier:1.2}},
    affixCombatState:()=>({riposte:true,kills:2,cheatDeathUsed:false}),
    tactical,tacticalCombatState:()=>tactical,
    equipmentAffixes:()=>({bloodlust:true,cheatDeath:true}),save(){},
    tippy(el,options){ el.tooltipOptions=options; el._tippy={destroy(){},setContent(){},hide(){}}; return el._tippy; },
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
    section('function escapeBuffTooltipHtml(value)','function updatenumbers()')+
    'globalThis.Buff=Buff;',c);
  return c;
}
test('panel groups astrology and equipment details while keeping tactical round effects visible',()=>{
  const c=fixture(); c.wearingarray=[{hasitem:true,item:{title:'Sword',affixes:{prefixes:[{id:'one',name:'One',description:'A'},{id:'two',name:'Two',description:'B'}]},enchantment:{id:'soul_harvest',name:'Soul',description:'Heal'}}}];
  c.updateBuffsUI(); const ids=c.container.children.map(el=>el.dataset.buffId);
  for(const id of ['astrology-effects','equipment-effects','riposte','bloodlust','death-rescue','room-goldMultiplier']) assert.ok(ids.includes(id),id);
  for(const id of ['astro-lunarWard','astro-starstrike','item-one','item-two','enchant-soul_harvest']) assert.ok(!ids.includes(id),id+' grouped');
  const equipment=c.container.children.find(el=>el.dataset.buffId==='equipment-effects');
  assert.match(equipment.title,/One: A/); assert.match(equipment.title,/Two: B/); assert.match(equipment.title,/Soul: Heal/);
  assert.equal(equipment.tooltipOptions.allowHTML,true);
  assert.match(equipment.tooltipOptions.content,/buff-tooltip-item-name/);
  assert.match(c.container.children.find(el=>el.dataset.buffId==='riposte').title,/wykorzysta ripostę/);
});
test('equipment tooltip follows DOM slot order and escapes item-provided HTML',()=>{
  const c=fixture();
  const slot=(title,name)=>({hasitem:true,item:{title,affixes:{prefixes:[{id:name,name,description:'Effect'}]}}});
  c.wearingarray=[slot('Blade','SwordBuff'),slot('Armor','ArmorBuff'),slot('Ring','RingBuff'),slot('Gloves','GloveBuff'),slot('<Shield>','ShieldBuff')];
  c.updateBuffsUI();
  const html=c.container.children.find(el=>el.dataset.buffId==='equipment-effects').tooltipOptions.content;
  const positions=['Blade','&lt;Shield&gt;','Gloves','Armor','Ring'].map(value=>html.indexOf(value));
  assert.deepEqual([...positions].sort((a,b)=>a-b),positions);
  assert.doesNotMatch(html,/<Shield>/);
});
test('astrology tooltip separates paths and nodes into readable sections',()=>{
  const c=fixture(); c.astrologyTree.paths=[
    {id:'iron',name:'Droga Żelaza',color:'#dca777',nodes:[{id:'lunarWard'}]},
    {id:'shadow',name:'Droga Cienia',color:'#b894f6',nodes:[{id:'starstrike'}]},
  ];
  c.astrologyTree.nodeDefs={lunarWard:{name:'Impet',max:25},starstrike:{name:'Wyrok',max:25}};
  c.updateBuffsUI();
  const astrology=c.container.children.find(el=>el.dataset.buffId==='astrology-effects');
  assert.equal(astrology.tooltipOptions.allowHTML,true);
  assert.match(astrology.tooltipOptions.content,/Droga Żelaza/);
  assert.match(astrology.tooltipOptions.content,/Droga Cienia/);
  assert.match(astrology.tooltipOptions.content,/buff-tooltip-rank/);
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
  c.updateBuffsUI(); const grouped=c.container.children.find(e=>e.dataset.buffId==='equipment-effects');
  assert.equal(grouped.textContent,'💎 Ekwipunek ×1');
  assert.match(grouped.title,/<img>: <script>/);
  assert.doesNotMatch(grouped.tooltipOptions.content,/<img>/);
  assert.match(grouped.tooltipOptions.content,/&lt;img&gt;/);
});
test('Kamienna Skóra exposes remaining shield and perfect-block readiness in the buff bar',()=>{
  const c=fixture(); c.tactical.shield=73; c.tactical.perfectBlockHits=1; c.updateBuffsUI();
  const shield=c.container.children.find(el=>el.dataset.buffId==='potion-stone-shield');
  assert.equal(shield.textContent,'🪨 73 🛡️'); assert.match(shield.title,/Perfekcyjny blok: gotowy/);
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
test('tooltip CSS grows with content and remains capped by the viewport',()=>{
  assert.match(styles,/width:\s*max-content/);
  assert.match(styles,/max-width:\s*min\(460px, calc\(100vw - 24px\)\)/);
  assert.match(styles,/max-height:\s*calc\(100dvh - 24px\)/);
  assert.match(styles,/\.buff-badge\s*\{[\s\S]*?flex:\s*0 0 auto;[\s\S]*?white-space:\s*nowrap;/);
  assert.match(source,/name:\s*"preventOverflow"/);
  assert.match(source,/boundary:\s*"viewport"/);
});
