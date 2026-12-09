import{groupPositions}from'../../portal/position-groups.ts';
import{test,expect}from'@playwright/test';import{backend}from'./pages-backend.mjs';import{readFile}from'node:fs/promises';
test.skip(!process.env.PAGES_BASE_PATH,'Pages build only');
const data=JSON.parse(await readFile('data/rassan-presentation.json','utf8'));
test('menu starts collapsed and persists preference, focused chart zoom fits grouped positions and dashboard restores',async({page})=>{await backend(page);await page.goto('./');await expect(page.getByRole('heading',{name:'داشبورد',exact:true})).toBeVisible();await expect(page.locator('.app')).toHaveClass(/sidebar-collapsed/);const compact=(await page.locator('.workspace').boundingBox()).width;await page.locator('.layout-menu-toggle').click();await expect(page.locator('.app')).not.toHaveClass(/sidebar-collapsed/);expect((await page.locator('.workspace').boundingBox()).width).toBeLessThan(compact);await page.reload();await expect(page.locator('.app')).not.toHaveClass(/sidebar-collapsed/);await page.getByRole('navigation',{name:'منوی اصلی'}).getByRole('link',{name:'چارت سازمانی',exact:true}).click();await expect(page.locator('.app')).toHaveClass(/chart-focus-mode/);await expect(page.locator('.side')).toBeVisible();await expect(page.locator('.app')).not.toHaveClass(/sidebar-collapsed/);await expect(page.locator('.topbar')).toBeVisible();await expect(page.locator('.org-position-node')).toHaveCount(41);
 const value=()=>page.locator('.react-flow__viewport').evaluate(e=>new DOMMatrixReadOnly(getComputedStyle(e).transform).a);await expect.poll(value).toBeLessThan(1.5);const fitted=await value();await page.getByRole('button',{name:'بزرگ‌نمایی چارت',exact:true}).click();await expect.poll(value).toBeGreaterThan(fitted);await page.getByRole('button',{name:'کوچک‌نمایی چارت',exact:true}).click();await page.locator('.interactive-chart').press('0');await expect.poll(value).toBe(1);await page.getByRole('button',{name:'نمایش کل چارت',exact:true}).click();await expect.poll(async()=>page.locator('.interactive-chart').evaluate(e=>{const box=e.getBoundingClientRect();return [...e.querySelectorAll('.react-flow__node')].every(n=>{const b=n.getBoundingClientRect();return b.left>=box.left&&b.right<=box.right&&b.top>=box.top&&b.bottom<=box.bottom;});})).toBe(true);await expect(page.getByRole('button',{name:'باز کردن منو و هدر',exact:true})).toHaveCount(0);await page.getByRole('navigation',{name:'منوی اصلی'}).getByRole('link',{name:'داشبورد',exact:true}).click();await expect(page.getByRole('heading',{name:'داشبورد',exact:true})).toBeVisible();await expect(page.locator('.topbar')).toBeVisible();await expect(page.locator('.app')).not.toHaveClass(/chart-focus-mode/);});
test('question icon opens a contextual spotlight on every public page with keyboard navigation and cleanup',async({page})=>{test.setTimeout(90000);await backend(page);const errors=[];page.on('pageerror',e=>errors.push(e.message));const routes=['/dashboard','/organization/chart','/architecture','/processes','/processes/3de185a6-083d-5a05-b6ba-73e2fcb6579f','/kpis','/kpis/'+data.kpis[0].id,'/documents','/login','/settings','/admin'];for(const path of routes){await page.goto('./#'+path);await expect(page.locator('#main')).toBeVisible();const launcher=page.getByRole('button',{name:'راهنمای این صفحه',exact:true});await launcher.click();await expect(page.locator('[data-tour-dialog]')).toBeVisible();await expect(page.locator('.tour-spotlight')).toBeVisible();expect(await page.locator('#app').evaluate(e=>e.inert)).toBe(true);expect(await page.locator('.tour-spotlight').evaluate(e=>getComputedStyle(e).boxShadow)).not.toBe('none');await page.getByRole('button',{name:'بعدی',exact:true}).click();await expect(page.locator('.tour-top')).toContainText('گام ۲');await page.getByRole('button',{name:'قبلی',exact:true}).click();await page.keyboard.press('Tab');expect(await page.evaluate(()=>Boolean(document.activeElement?.closest('[data-tour-dialog]')))).toBe(true);await page.keyboard.press('Escape');await expect(page.locator('[data-tour-dialog]')).toHaveCount(0);expect(await page.locator('#app').evaluate(e=>e.inert)).toBe(false);await expect(launcher).toBeFocused();}expect(errors).toEqual([]);});
test('process tour opens its target sections temporarily and restores the overview, with no mobile overflow',async({page})=>{await backend(page);await page.setViewportSize({width:390,height:844});await page.goto('./#/processes/3de185a6-083d-5a05-b6ba-73e2fcb6579f');await expect(page.locator('.process-section[open]')).toHaveCount(0);await page.getByRole('button',{name:'باز کردن نمایار',exact:true}).click();await page.getByRole('button',{name:'تور صفحه',exact:true}).click();for(let i=0;i<4;i++)await page.getByRole('button',{name:'بعدی',exact:true}).click();await expect(page.locator('#tour-title')).toHaveText('منابع و ارتباط‌ها');await page.getByRole('button',{name:'قبلی',exact:true}).click();await expect(page.locator('#tour-title')).toHaveText('ویدئوهای آموزشی');await expect(page.locator('details[data-section=videos]')).toHaveAttribute('open','');const box=await page.locator('.tour-popover').boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(390);await page.screenshot({path:'test-results/tour-mobile.png'});await page.getByRole('button',{name:'بستن راهنمای صفحه',exact:true}).click();await expect(page.locator('.process-section[open]')).toHaveCount(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);});
test('admin hub/settings tours and mobile chart remain usable',async({page})=>{await backend(page);await page.goto('./#/login');await page.getByLabel('نام کاربری یا ایمیل',{exact:true}).fill('administrator@example.invalid');await page.getByLabel('رمز عبور',{exact:true}).fill('synthetic-browser-password');await page.getByRole('button',{name:'ورود',exact:true}).click();await expect(page.getByRole('heading',{name:'پنل مدیریت',exact:true})).toBeVisible();for(const[path,title]of [['/admin','بخش‌های مدیریت'],['/settings','بخش‌های تنظیمات']]){await page.goto('./#'+path);await page.getByRole('button',{name:'راهنمای این صفحه',exact:true}).click();await expect(page.locator('#tour-title')).toHaveText(title);await page.getByRole('button',{name:'بستن راهنمای صفحه',exact:true}).click();}await page.setViewportSize({width:390,height:844});await page.goto('./#/organization/chart');await page.getByRole('radio',{name:'نمودار',exact:true}).click();await expect(page.locator('.org-position-node')).toHaveCount(41);await page.getByRole('button',{name:'نمایش کل چارت',exact:true}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:'test-results/chart-focused-mobile.png',fullPage:true});});

test('focused chart tour highlights visible targets through its final step',async({page})=>{await backend(page);await page.goto('./#/organization/chart');await expect(page.locator('.org-position-node')).toHaveCount(41);await page.getByRole('button',{name:'راهنمای این صفحه',exact:true}).click();await expect(page.locator('[data-tour-dialog]')).toBeVisible();let count=0;while(await page.locator('[data-tour-dialog]').count()){await expect.poll(async()=>{const box=await page.locator('.tour-spotlight').boundingBox();return Boolean(box&&box.width>0&&box.height>0);}).toBe(true);expect(++count).toBeLessThan(15);const finish=page.getByRole('button',{name:'پایان راهنما',exact:true});if(await finish.count())await finish.click();else await page.getByRole('button',{name:'بعدی',exact:true}).click();}expect(count).toBeGreaterThan(2);expect(await page.locator('#app').evaluate(e=>e.inert)).toBe(false);});

test('dashboard explains concepts and chart header contains its controls with stronger connectors',async({page})=>{await backend(page);await page.goto('./#/dashboard');const slider=page.getByRole('region',{name:'آشنایی با بخش‌های نما',exact:true});await slider.getByRole('button',{name:'توقف اسلایدر',exact:true}).click();for(const [path,name]of [['/organization/chart','چارت سازمانی'],['/architecture','فرآیندها'],['/kpis','شاخص‌ها'],['/okr','OKR']]){await slider.getByRole('button',{name,exact:true}).click();await expect(slider.getByRole('heading',{name,exact:true})).toBeVisible();await expect(slider.getByRole('link',{name:'مشاهده '+name,exact:true})).toHaveAttribute('href','#'+path);}await expect(page.locator('#main-sidebar .layout-menu-toggle')).toBeVisible();await page.goto('./#/organization/chart');await expect(page.locator('.chart-shell-page-title')).toContainText('چارت سازمانی');await expect(page.locator('.chart-header')).toBeVisible();for(const label of ['سمت‌های سازمانی','دپارتمان‌ها','افقی','عمودی'])await expect(page.locator('.chart-header').getByRole('radio',{name:label,exact:true})).toBeVisible();for(const label of ['تمرکز روی شاخهٔ انتخاب‌شده','نمایش کل چارت'])await expect(page.getByRole('group',{name:'کنترل‌های نقشه چارت',exact:true}).getByRole('button',{name:label,exact:true})).toBeVisible();await expect(page.locator('.heading')).toHaveCount(0);await expect(page.locator('.org-position-node')).toHaveCount(41);await page.locator('.interactive-chart').press('0');expect(await page.locator('.react-flow__edge-path').count()).toBeGreaterThan(30);expect(await page.locator('.react-flow__edge-path').evaluateAll(paths=>paths.every(p=>p.getAttribute('d')?.startsWith('M')))).toBe(true);await page.getByRole('radio',{name:'دپارتمان‌ها',exact:true}).click();await page.getByRole('button',{name:'نمایش کل چارت',exact:true}).click();await page.screenshot({path:'test-results/chart-header-desktop.png'});await page.goto('./#/dashboard');await page.screenshot({path:'test-results/dashboard-concepts.png',fullPage:true});});
test('position and department cards show their distinct stored KPI links and process owners',async({page})=>{
 const fixture=await backend(page);
 function related(unitId,position){
  const memberIds=new Set(position?position.members.map(member=>member.id):
   fixture.positions.filter(row=>row.org_unit_id===unitId).map(row=>row.id));
  const kpiIds=new Set(fixture.kpiOrgLinks.filter(link=>memberIds.has(link.position_id)||
   (!position&&link.org_unit_id===unitId)).map(link=>link.kpi_id));
  return {
   processes:fixture.nodes.filter(node=>node.kind==='PROCESS'&&node.owner_org_unit_id===unitId),
   kpis:fixture.kpis.filter(kpi=>kpiIds.has(kpi.id)),
  };
 }
 const position=groupPositions(fixture.positions).find(p=>{
  const {processes,kpis}=related(p.org_unit_id,p);
  return processes.length&&kpis.length;
 });
 const unit=fixture.units.find(row=>row.id===position.org_unit_id);
 const empty=fixture.units.find(row=>{const links=related(row.id);return !links.kpis.length&&!links.processes.length;});
 const chart=page.getByRole('region',{name:'نتایج جست‌وجوی چارت'});
 const search=page.getByLabel('یافتن واحد، سمت یا شخص در چارت');
 const detail=page.locator('.unit-detail');
 async function open(query){
  await search.fill(query);
  await chart.getByRole('button').first().click();
  await expect(detail.getByRole('heading',{name:query,exact:true})).toBeVisible();
 }
 async function check(related){
  for(const [tab,region,rows,path] of [[/^فرآیندها/,'فرآیندهای مرتبط',related.processes,'processes'],[/^شاخص‌ها/,'شاخص‌های مرتبط',related.kpis,'kpis']]){
   await detail.getByRole('radio',{name:tab}).click();
   const links=detail.getByRole('region',{name:region,exact:true});
   await expect(links.getByRole('link')).toHaveCount(rows.length);
   for(const row of rows)await expect(links.locator(`a[href="#/${path}/${row.id}"]`)).toContainText(row.name);
   if(!rows.length)await expect(links).toContainText(path==='processes'?'هنوز فرآیندی':'هنوز شاخصی');
  }
 }
 await page.goto('./#/organization/chart');
 await open(position.title);
 await check(related(unit.id,position));
 await detail.getByRole('region',{name:'شاخص‌های مرتبط',exact:true}).getByRole('link').first().click();
 await expect(page).toHaveURL(/#\/kpis\/[a-f0-9-]+$/);
 await page.goto('./#/organization/chart');
 await page.getByRole('radio',{name:'دپارتمان‌ها',exact:true}).click();
 await open(unit.name);
 await check(related(unit.id));
 await open(empty.name);
 await check(related(empty.id));
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
