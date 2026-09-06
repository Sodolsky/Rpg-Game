const test=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const s=fs.readFileSync(require.resolve('../scripts/app.js'),'utf8');
function part(a,b){return s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));}
function fixture(floor=3){
  const c={Math,gracz:{hp:100},stage:[1,floor],nroffight:3,mods:{enemymodatak:floor*6,enemymodhp:floor*45},wearingarray:[],
    generateRandomNumber:(min,max)=>min,obrazki:{classList:{add(){}}},updatefightstats(){},currentMonster:null};
  vm.createContext(c);
  vm.runInContext(part('const ENEMY_ARCHETYPES =','const healingpotiondisplay')+
    'class Monster { '+part('  generujArchetyp(', '  generujnowego(')+part('  rollIntent() {','  playAttackAnimation(')+'}\n'+
    'class Encounter { '+part('  spawnEncounter(','  selectTarget(')+'}\n'+
    'globalThis.Monster=Monster;globalThis.Encounter=Encounter;globalThis.arch=ENEMY_ARCHETYPES;',c);
  c.currentMonster=new c.Monster(); Object.assign(c.currentMonster,{bossExist:false,losujdzwiek(){},baseSoloHp:9999,baseSoloAtk:999});
  return c;
}
test('new elite generation replaces stale room pool on floors 1,2,3,5,8',()=>{
  for(const floor of [1,2,3,5,8]){
    const c=fixture(floor),m=c.currentMonster;
    m.generujArchetyp('elite');
    const early=floor<=3?.85:1;
    assert.equal(m.hp,Math.round((95+floor*45)*2.2*1.2*early));
    assert.equal(m.atak,Math.round((11+floor*6)*1.45*1.2*early));
    assert.equal(m.baseSoloHp,null);assert.equal(m.baseSoloAtk,null);
    assert.equal(m.intent.damage,Math.round(m.atak*1.5));
    m.baseSoloHp=m.hp;m.baseSoloAtk=m.atak;m.generujArchetyp('mage');
    assert.equal(m.baseSoloHp,null);assert.equal(m.baseSoloAtk,null);
  }
});
test('elite stays solo with full generated stats even when RNG requests a group',()=>{
  const c=fixture(),m=c.currentMonster;m.generujArchetyp('elite');const hp=m.hp,atk=m.atak;
  c.generateRandomNumber=()=>100;
  const e=new c.Encounter();e.selectTarget=()=>{};e.render=()=>{};
  e.spawnEncounter(false);
  assert.equal(e.enemies.length,1);assert.equal(m.hp,hp);assert.equal(m.atak,atk);assert.equal(m.bossExist,false);
});
test('40% crush boundary and shared combat multiplier remain consistent',()=>{
  const c=fixture(),m=c.currentMonster;m.generujArchetyp('elite');
  c.generateRandomNumber=()=>40;m.rollIntent();assert.equal(m.intent.type,'elite_crush');
  c.generateRandomNumber=()=>41;m.rollIntent();assert.equal(m.intent.type,'attack');
  assert.equal(c.arch.elite.armorReduction,.15);
  const attack=s.slice(s.indexOf('} else if (intent.type === "elite_crush")'),s.indexOf('} else if (arch.id === "mage")',s.indexOf('} else if (intent.type === "elite_crush")')));
  assert.ok(attack.includes('enemyDamageMultiplier = arch.crushMultiplier'));
});
test('inactive mutations are no longer generated or displayed',()=>{
  const map=fs.readFileSync(require.resolve('../scripts/dungeon_map.js'),'utf8');
  assert.ok(!map.includes('meta.mutation ='));assert.ok(!map.includes('Mutacja: ${meta.mutation}'));
});
