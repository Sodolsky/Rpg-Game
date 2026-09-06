const test=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../scripts/app.js'),'utf8');
function part(a,b){return source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));}
function element(){return {style:{},events:{},classList:{add(){},remove(){}},addEventListener(type,fn){(this.events[type]||=[]).push(fn);}};}
function fixture(){
  const noop=()=>{};
  const c={isDraggingItem:false,gold:{amount:100,display:{}},goldsound:{play:noop},inventoryarray:[],wearingarray:[],
    shop:{isopen:true,Saveshop:noop,shopslotarray:[]},updateDraggableAttributes:noop,zapiszeq:noop,save:noop,
    updatenumbers:noop,showCombatEffect:noop,setURL:(el,icon)=>{el.style.backgroundImage=icon;},document:{querySelector:()=>null}};
  vm.createContext(c);
  vm.runInContext(part('class Eqslot {','class Wearslot {')+part('class Shopslot {','class Shop {')+
    part('function handleDropAction(','function swapInventorySlots(')+
    part('function isValidDropTarget(','function highlightDropTargets(')+
    '\nglobalThis.Eqslot=Eqslot;globalThis.Shopslot=Shopslot;',c);
  c.inventoryarray=[new c.Eqslot(element())];
  c.item=()=>({type:'sword',price:60,icon:'sword.png',opis:noop,usunopis:noop});
  return c;
}
test('shop click buys exactly once, transfers item and uses resale price',()=>{
  const c=fixture(),slot=new c.Shopslot(element(),c.item());slot.hasitem=true;
  slot.icon.onclick();slot.icon.onclick();
  assert.equal(c.gold.amount,40);assert.equal(slot.hasitem,false);assert.equal(c.inventoryarray[0].item.price,20);
});
test('replacement stock replaces click callback; does not purchase stale item',()=>{
  const c=fixture(),el=element(),old=new c.Shopslot(el,c.item());old.hasitem=true;
  const fresh=new c.Shopslot(el,{...c.item(),price:30});fresh.hasitem=true;
  el.onclick();assert.equal(c.gold.amount,70);assert.equal(old.hasitem,true);assert.equal(fresh.hasitem,false);
});
test('drag purchase rejects insufficient funds and full inventory without removing stock',()=>{
  const c=fixture(),slot=new c.Shopslot(element(),c.item());slot.hasitem=true;c.gold.amount=0;
  const drag=()=>c.handleDropAction({type:'shop',slotObj:slot},{type:'inventory',slotObj:c.inventoryarray[0]});
  drag();assert.equal(slot.hasitem,true);assert.equal(c.gold.amount,0);
  c.gold.amount=100;c.inventoryarray[0].hasitem=true;drag();assert.equal(c.gold.amount,100);assert.equal(slot.hasitem,true);
});
test('PPM sale binds once, credits once, and works only with open shop',()=>{
  const c=fixture(),slot=c.inventoryarray[0];slot.item=c.item();slot.hasitem=true;
  slot.SellItems();slot.SellItems();assert.equal(slot.slot.events.contextmenu.length,1);
  const e={preventDefault(){},stopPropagation(){}};
  c.shop.isopen=false;slot.slot.events.contextmenu[0](e);assert.equal(c.gold.amount,100);
  c.shop.isopen=true;slot.slot.events.contextmenu[0](e);slot.slot.events.contextmenu[0](e);
  assert.equal(c.gold.amount,160);assert.equal(slot.hasitem,false);assert.equal(slot.item,undefined);
});
test('shop equipment drop only allows compatible slots',()=>{
  const c=fixture(),src={type:'shop',slotObj:{item:c.item()}};
  assert.equal(c.isValidDropTarget({},'wearing',0,src),true);
  assert.equal(c.isValidDropTarget({},'wearing',1,src),false);
});
