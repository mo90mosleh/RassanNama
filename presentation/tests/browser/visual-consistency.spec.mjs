import{test,expect}from'@playwright/test';import{backend}from'./pages-backend.mjs';
test.skip(!process.env.PAGES_BASE_PATH,'Pages build only');
const radius='16px';
const contrast=(fg,bg)=>{const l=s=>{const rgb=s.match(/[\d.]+/g).slice(0,3).map(v=>{v=Number(v)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};return(Math.max(l(fg),l(bg))+.05)/(Math.min(l(fg),l(bg))+.05);};
test('shared typography, surfaces, header guidance and no overflow across protected routes',async({page})=>{
 test.setTimeout(90000);
 const fixture=await backend(page);
 const process=fixture.nodes.find(node=>node.kind==='PROCESS');
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 for(const width of [320,390,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  for(const path of ['/dashboard','/processes','/processes/'+process.id,'/kpis','/kpis/'+fixture.kpis[0].id,'/architecture','/organization/chart','/documents','/settings','/admin']){
   await page.goto('./#'+path);
   const title=page.getByRole('heading',{level:1}).first();
   await expect(title).toBeVisible();
   const typography=await title.evaluate(el=>({font:getComputedStyle(el).fontFamily,size:parseFloat(getComputedStyle(el).fontSize)}));
   expect(typography.font).toContain('Vazirmatn');
   expect(typography.size).toBeGreaterThanOrEqual(12);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' '+path).toBe(true);
   const panel=page.locator('main .panel:visible').first();
   if(await panel.count())await expect(panel).toHaveCSS('border-top-left-radius',path==='/organization/chart'?'0px':radius);
   if(width<=760){
    await expect(page.locator('.topbar .tour-launcher')).toHaveCount(0);
    await expect(page.locator('.topbar .namayar-launcher')).toBeVisible();
    const main=await page.locator('#app').boundingBox();
    const nav=await page.locator('.mobile-bottom-nav').boundingBox();
    expect(main.y+main.height).toBeLessThanOrEqual(nav.y);
   }else{
    await expect(page.getByRole('button',{name:'راهنمای این صفحه',exact:true})).toBeVisible();
   }
  }
 }
 expect(errors).toEqual([]);
});
test('shared action and input sizes and legible dashboard actions',async({page})=>{const fixture=await backend(page);for(const width of[1366,390]){await page.setViewportSize({width,height:900});const size=width<=760?48:44;await page.goto('./#/dashboard');const action=page.locator('.dashboard-tour .dashboard-view-link');await expect(action).toHaveCSS('min-height','44px');await expect(action).toHaveCSS('background-color','rgb(30, 52, 76)');await expect(action).toHaveCSS('color','rgb(255, 255, 255)');expect(contrast('rgb(255, 255, 255)','rgb(30, 52, 76)')).toBeGreaterThanOrEqual(4.5);await page.goto('./#/login');const button=page.getByRole('button',{name:'ورود',exact:true});await expect(button).toHaveCSS('min-height',size+'px');const colors=await button.evaluate(el=>{const c=getComputedStyle(el),ctx=document.createElement('canvas').getContext('2d');const rgb=value=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=value;ctx.fillRect(0,0,1,1);return 'rgb('+[...ctx.getImageData(0,0,1,1).data].slice(0,3).join(',')+')';};return[rgb(c.color),rgb(c.backgroundColor)];});expect(contrast(...colors)).toBeGreaterThanOrEqual(4.5);const input=page.getByLabel('نام کاربری یا ایمیل',{exact:true});expect((await input.boundingBox()).height).toBe(size);await page.goto('./#/architecture');const root=fixture.nodes.find(node=>node.kind==='GROUP'&&!node.parent_id);await page.getByRole('button',{name:'باز کردن گروه '+root.name,exact:true}).click();const secondary=page.getByRole('navigation',{name:'مسیر معماری فرآیندها'}).getByRole('button',{name:'کل معماری',exact:true});await expect(secondary).toBeVisible();await secondary.click();await expect(secondary).toHaveAttribute('aria-current','page');await page.goto('./#/processes');if(width<=760)await page.locator('.mobile-filter-disclosure summary').click();await expect(page.getByLabel('فیلتر دپارتمان',{exact:true})).toBeVisible();const labels=await page.locator('.organization-filters label').evaluateAll(es=>es.map(el=>{const r=el.getBoundingClientRect();return{height:r.height,width:r.width};}));expect(labels[0]).toEqual(labels[1]);expect(labels[0].height).toBe(44);await page.getByLabel('فیلتر دپارتمان',{exact:true}).selectOption({label:'فروش شهرستان'});const clear=page.getByRole('button',{name:'پاک کردن فیلتر سازمانی',exact:true});expect((await clear.boundingBox()).height).toBe(44);await clear.click();await expect(page.getByLabel('فیلتر دپارتمان',{exact:true})).toHaveValue('');}});
test('admin forms, success, validation errors, modal and process sections use shared visual states',async({page})=>{await backend(page);await page.goto('./#/login');await page.getByLabel('نام کاربری یا ایمیل',{exact:true}).fill('administrator@example.invalid');await page.getByLabel('رمز عبور',{exact:true}).fill('wrong-password');await page.getByRole('button',{name:'ورود',exact:true}).click();await expect(page.locator('.alert.error')).toBeVisible();await expect(page.locator('.alert.error')).toHaveCSS('background-color','rgb(255, 240, 242)');await page.getByLabel('رمز عبور',{exact:true}).fill('synthetic-browser-password');await page.getByRole('button',{name:'ورود',exact:true}).click();await expect(page).toHaveURL(/#\/admin$/);await page.goto('./#/settings');await expect(page.locator('#organization-identity-panel')).toHaveCSS('border-radius',radius);const fields=page.locator('input[name=name],input[name=display_name]');for(const field of await fields.all()){expect((await field.boundingBox()).height).toBe(44);await expect(field).toHaveCSS('border-radius','10px');}await page.getByRole('button',{name:'ذخیره تغییرات'}).click();await expect(page.locator('.alert.success')).toBeVisible();await expect(page.locator('.alert.success')).toHaveCSS('background-color','rgb(234, 246, 239)');await page.goto('./#/organization/chart');await page.getByRole('button',{name:'افزودن واحد',exact:true}).click();await expect(page.locator('.entity-dialog')).toBeVisible();await expect(page.locator('.entity-dialog')).toHaveCSS('border-radius','20px');await page.getByRole('button',{name:'بستن فرم',exact:true}).click();});
