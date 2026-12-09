import {test,expect} from '@playwright/test';
import {backend} from './pages-backend.mjs';

const id=(group,index)=>group+'0000000-0000-4000-8000-'+String(index).padStart(12,'0');
const units=['مالی آزمایشی','فروش آزمایشی','خدمات آزمایشی'].map((name,index)=>({
  id:id('2',index+1),name,sort_order:index,parent_id:null,
}));
const nodes=Array.from({length:44},(_,index)=>({
  id:id('3',index+1),name:'فرآیند آزمایشی '+(index+1),code:'SYN-'+String(index+1).padStart(2,'0'),
  kind:'PROCESS',parent_id:null,content_status:'DRAFT',owner_org_unit_id:units[index<5?0:index<22?1:2].id,
}));
const documents=[...nodes.flatMap((process,index)=>['BPMN2_PDF','EDUCATIONAL_PDF'].map((doc_type,offset)=>({
  id:id('4',index*2+offset+1),process_id:process.id,doc_type,
  title:'سند آزمایشی '+(index*2+offset+1),external_url:'https://files.example.invalid/document-'+(index*2+offset+1),
}))),...['مرجع اول آزمایشی','مرجع دوم آزمایشی'].map((title,index)=>({
  id:id('4',89+index),process_id:nodes[0].id,doc_type:'REFERENCE',title,
}))];
const kpis=[{id:id('5',1),name:'شاخص آزمایشی واردسازی',code:'SYN-KPI',readiness_status:'GAP'}];
const fixture={
  organization:{id:id('1',1),name:'سازمان آزمایشی',display_name:'نما',primary_color:'#bd2739'},
  nodes,units,kpis,documents,positions:[],persons:[],assignments:[],profiles:[],links:[],relations:[],
  references:nodes.map(process=>({process_id:process.id,main_steps:'گام اول آزمایشی\nگام دوم آزمایشی'})),
  requirements:Array.from({length:3},(_,index)=>({id:id('6',index+1),kpi_id:kpis[0].id,
    required_for:'نیاز آزمایشی '+(index+1),field_or_event_name:'رویداد آزمایشی'})),
};

test('authenticated Viewer reviews the synthetic 44-process and 90-document package',async({page})=>{
  test.setTimeout(45000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await backend(page,{role:'VIEWER',fixture});
  await page.goto('./#/processes');
  await expect(page.locator('tbody tr')).toHaveCount(44);
  for(const index of [0,18,37]){
    const process=nodes[index];
    const owner=units.find(unit=>unit.id===process.owner_org_unit_id);
    const doc=documents.find(row=>row.process_id===process.id&&row.doc_type==='BPMN2_PDF');
    await page.goto('./#/processes');
    await page.getByLabel('جست‌وجو در فرآیندها').fill(process.code);
    await page.getByRole('link',{name:process.name,exact:true}).click();
    await expect(page.getByRole('heading',{name:process.name,exact:true})).toBeVisible();
    await expect(page.locator('.process-meta')).toContainText(owner.name);
    await expect(page.locator('.draft-note')).toContainText('پیش‌نویس');
    await page.locator('details[data-section=steps] > summary').click();
    await expect(page.locator('.linear-step')).toHaveCount(2);
    await page.locator('details[data-section=documents] > summary').click();
    await expect(page.locator('.document-list a[href="'+doc.external_url+'"]')).toContainText('باز کردن سند');
    await expect(page.getByRole('button',{name:'ویرایش شناسنامه',exact:true})).toHaveCount(0);
  }
  await page.goto('./#/processes');
  await page.getByLabel('فیلتر دپارتمان',{exact:true}).selectOption(units[0].id);
  await expect(page.locator('tbody tr')).toHaveCount(5);
  await page.goto('./#/kpis/'+kpis[0].id);
  await expect(page.locator('.requirement')).toHaveCount(3);
  await expect(page.locator('main')).toContainText('تعیین نشده');
  await page.goto('./#/documents');
  await expect(page.locator('.document-list article')).toHaveCount(90);
  expect(errors).toEqual([]);
});

test('desktop process catalogue scrolls rows under an opaque sticky table header',async({page})=>{
  await page.setViewportSize({width:1280,height:800});
  await backend(page,{role:'VIEWER',fixture});
  await page.goto('./#/processes');
  const tableRegion=page.getByRole('region',{name:'جدول شناسنامه فرآیندها',exact:true});
  await expect(tableRegion.getByRole('row')).toHaveCount(45);
  const header=tableRegion.getByRole('columnheader').first();
  await expect(header).toHaveCSS('position','sticky');
  const background=await header.evaluate(cell=>getComputedStyle(cell).backgroundColor);
  expect(background).toMatch(/^rgb\(/);
  const firstPosition=(await header.boundingBox()).y;
  await tableRegion.focus();
  await page.keyboard.press('PageDown');
  await expect.poll(()=>tableRegion.evaluate(region=>region.scrollTop)).toBeGreaterThan(0);
  expect(Math.abs((await header.boundingBox()).y-firstPosition)).toBeLessThan(2);
});
