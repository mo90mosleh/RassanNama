import{test,expect}from'@playwright/test';
import{backend}from'./pages-backend.mjs';
test.skip(!process.env.PAGES_BASE_PATH,'Pages build only');
async function visitSearch(page,title){
 await page.getByLabel('یافتن واحد، سمت یا شخص در چارت').fill(title);
 const results=page.getByRole('region',{name:'نتایج جست‌وجوی چارت'});
 await results.getByRole('button',{name:new RegExp(title)}).first().click();
 await expect(page.locator('.chart-insight-popover h2')).toContainText(title);
}
test('organizational ancestry opens parent cards and preserves reporting context',async({page})=>{
 await backend(page);await page.goto('./#/organization/chart');
 await visitSearch(page,'مدیر فروش تهران');
 const chart=page.getByRole('navigation',{name:'مسیر سازمانی',exact:true});
 const current=chart.locator('button[aria-current="location"]');
 await expect(current).toHaveText('مدیر فروش تهران');
 const firstLink=page.url();
 const parent=chart.locator('button:not([aria-current])').last();
 const parentName=await parent.textContent();
 await parent.click();
 await expect(page.locator('.chart-insight-popover h2')).toHaveText(parentName);
 await expect(current).toHaveText(parentName);
 await visitSearch(page,'مدیر فروش تهران');
 await expect(page).toHaveURL(firstLink);
 expect(await page.locator('.flow-org-node.on-reporting-path').count()).toBeGreaterThan(0);
});
test('direct chart link loads chosen card with KPI-first popup in a fresh browser view',async({page,context})=>{
 await backend(page);await page.goto('./#/organization/chart');
 await visitSearch(page,'مدیر فروش تهران');
 const selectedUrl=page.url();
 expect(selectedUrl).toContain('node=');
 expect(selectedUrl).toContain('kind=position');
 const fresh=await context.newPage();
 await backend(fresh);
 await fresh.goto(selectedUrl);
 await expect(fresh.locator('.chart-insight-popover h2')).toHaveText('مدیر فروش تهران');
 await expect(fresh.getByRole('radiogroup',{name:'نمایش اطلاعات مرتبط'}).getByRole('radio',{name:/^شاخص‌ها/})).toHaveAttribute('aria-checked','true');
 await expect(fresh.locator('.flow-org-node.selected')).toHaveCount(1);
 await fresh.close();
});
