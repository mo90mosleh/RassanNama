import{test,expect}from'@playwright/test';import{backend}from'./pages-backend.mjs';
test.skip(!process.env.PAGES_BASE_PATH,'Pages build only');
test('Namayar follows the approved desktop dock and mobile header on protected routes',async({page})=>{
 test.setTimeout(90000);
 const fixture=await backend(page);
 const process=fixture.nodes.find(node=>node.kind==='PROCESS');
 const paths=['/dashboard','/processes','/processes/'+process.id,'/kpis','/kpis/'+fixture.kpis[0].id,'/organization/chart','/architecture','/documents','/okr'];
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:844});
  for(const path of paths){
   await page.goto('./#'+path);
   const launcher=page.getByRole('button',{name:'باز کردن نمایار',exact:true});
   const topbar=page.locator('.topbar');
   const tour=topbar.getByRole('button',{name:'راهنمای این صفحه',exact:true});
   await expect(launcher).toBeVisible();
   if(width>760){
    const launcherBox=await launcher.boundingBox();
    const sidebar=await page.locator('#main-sidebar').boundingBox();
    expect(launcherBox.y).toBeGreaterThan(760);
    expect(launcherBox.x+launcherBox.width/2).toBeGreaterThan(sidebar.x);
    await expect(tour).toBeVisible();
   }else{
    await expect(topbar.getByRole('button',{name:'باز کردن نمایار',exact:true})).toBeVisible();
    await expect(tour).toHaveCount(0);
    const app=await page.locator('#app').boundingBox();
    const nav=await page.locator('.mobile-bottom-nav').boundingBox();
    expect(app.y+app.height).toBeLessThanOrEqual(nav.y);
   }
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
 }
});
test('chat uses broom, no readiness/warning or red focus; mobile chat is smaller than desktop',async({page})=>{await backend(page);await page.goto('./#/dashboard');await page.getByRole('button',{name:'باز کردن نمایار',exact:true}).click();const dialog=page.getByRole('dialog',{name:'گفتگو با نمایار'});await expect(dialog.getByText('آماده',{exact:true})).toHaveCount(0);await expect(dialog.getByText('اطلاعات حساس را در گفتگو وارد نکنید.',{exact:true})).toHaveCount(0);await expect(dialog.locator('.lucide-brush-cleaning')).toHaveCount(1);const desktop=await dialog.boundingBox();const input=page.getByRole('textbox',{name:'سؤال از نمایار'});await input.fill('سلام');await page.getByRole('button',{name:'ارسال سؤال',exact:true}).click();await expect(page.locator('.namayar-message.assistant')).toHaveCount(1);await expect(input).toHaveCSS('outline-style','none');await expect(page.getByRole('button',{name:'پاک کردن گفتگو',exact:true})).toBeEnabled();await page.getByRole('button',{name:'پاک کردن گفتگو',exact:true}).click();await expect(page.locator('.namayar-message')).toHaveCount(0);await page.setViewportSize({width:390,height:844});const mobile=await dialog.boundingBox();expect(mobile.width).toBeLessThan(desktop.width);expect(mobile.height).toBeLessThan(desktop.height);expect(mobile.height).toBeLessThanOrEqual(440);await page.screenshot({path:'test-results/assistance-mobile-chat.png'});});
test('all catalog dropdown filters match sizes and retain neutral focus after selection',async({page})=>{await backend(page);for(const width of [1440,390]){await page.setViewportSize({width,height:844});for(const path of ['/processes','/kpis']){await page.goto('./#'+path);if(path==='/kpis')await page.getByRole('button',{name:'شناسنامه شاخص‌ها',exact:true}).click();if(width<=760)await page.locator('.mobile-filter-disclosure summary').click();const unit=page.getByLabel('فیلتر دپارتمان',{exact:true}),position=page.getByLabel('فیلتر سمت سازمانی',{exact:true});await expect(unit).toBeVisible();await expect(position).toBeVisible();const boxes=[await unit.locator('..').boundingBox(),await position.locator('..').boundingBox()];expect(boxes[0].width).toBe(boxes[1].width);expect(boxes[0].height).toBe(boxes[1].height);if(width>760)expect(boxes[0].y).toBe(boxes[1].y);await unit.selectOption({label:'فروش شهرستان'});await expect(unit).toHaveCSS('outline-style','none');await expect(position).toBeVisible();if(path==='/kpis'){const status=await page.getByLabel('وضعیت آمادگی',{exact:true}).boundingBox();expect(status.height).toBe(boxes[0].height);expect(status.width).toBe(boxes[0].width);}}}});
