import{test}from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';import{layoutChart,visibleChartItems}from'../portal/chart-layout.ts';import{groupPositions}from'../portal/position-groups.ts';
const data=JSON.parse(await readFile(new URL('../data/rassan-presentation.json',import.meta.url),'utf8'));
for(const direction of ['horizontal','vertical'])for(const mode of ['units','positions'])test(`interactive ${direction} ${mode} layout has no overlapping nodes and preserves every stored hierarchy edge`,()=>{
 const source=mode==='units'?data.units:groupPositions(data.positions);const items=source.map(n=>({id:n.id,parentId:n.parent_id??null,label:n.name??n.title,kind:mode==='units'?'unit':'position',closed:false,childCount:0,selected:false})),layout=layoutChart(items,false,direction),byId=new Map(layout.map(n=>[n.id,n]));assert.equal(layout.length,items.length);
 for(let i=0;i<layout.length;i++){const a=layout[i];assert.ok(Number.isFinite(a.x)&&Number.isFinite(a.y));for(const b of layout.slice(i+1))assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y,`${a.label} overlaps ${b.label}`);if(a.parentId){const parent=byId.get(a.parentId);assert.ok(parent,'source parent must exist');if(mode==='units')assert.ok(direction==='vertical'?parent.y+parent.height<a.y:parent.x>a.x+a.width,'reporting line must follow the selected layout direction');}}
 const root=items.find(n=>!n.parentId),closed=visibleChartItems(items,new Set([root.id]),null);assert.ok(!closed.some(n=>n.parentId===root.id));const focused=visibleChartItems(items,new Set(),root.id);assert.ok(focused.some(n=>n.id===root.id));assert.ok(focused.every(n=>{let current=n;const seen=new Set();while(current&&!seen.has(current.id)){if(current.id===root.id)return true;seen.add(current.id);current=byId.get(current.parentId);}return false;}));
});

for(const direction of ['horizontal','vertical'])test(`direct reports align by position level in the ${direction} chart`,()=>{
 const titles=['معاون بازاریابی و فروش','مدیر فروش تهران','مدیر بازاریابی','سرپرست صادرات','کارشناس فروش'];
 const items=titles.map((label,index)=>({id:String(index),parentId:index?'0':null,label,kind:'position',closed:false,childCount:0,selected:false}));
 const [vicePresident,manager,peer,supervisor,specialist]=layoutChart(items,false,direction);
 const reports=[manager,peer,supervisor,specialist];
 const rank=direction==='vertical'?'y':'x';
 assert.ok(reports.every(item=>item[rank]===manager[rank]));
 assert.ok(direction==='vertical'?vicePresident.y<manager.y:vicePresident.x>manager.x);
 assert.deepEqual([manager,peer,supervisor,specialist].map(item=>item.parentId),['0','0','0','0']);
});

test('approved portrait clearance keeps physical cards apart in both chart directions',()=>{
 const person={id:'synthetic-person',display_name:'Synthetic person',email:null,phone:null};
 const items=[
  {id:'root',parentId:null,label:'Synthetic root',kind:'position',closed:false,childCount:2,selected:false,people:[person]},
  {id:'report-a',parentId:'root',label:'Synthetic report A',kind:'position',closed:false,childCount:0,selected:false,people:[person]},
  {id:'report-b',parentId:'root',label:'Synthetic report B',kind:'position',closed:false,childCount:0,selected:false,people:[person]},
 ];
 const clearance=38;
 for(const direction of ['horizontal','vertical']){
  const layout=layoutChart(items,false,direction);
  for(let i=0;i<layout.length;i++){
   const a=layout[i];
   for(const b of layout.slice(i+1)){
    assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y-clearance||b.y+b.height<=a.y-clearance);
   }
  }
  assert.deepEqual(layout.slice(1).map(node=>node.parentId),['root','root']);
 }
});
