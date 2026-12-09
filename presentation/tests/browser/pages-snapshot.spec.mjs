import {test, expect} from '@playwright/test';

test.skip(!process.env.PAGES_BASE_PATH, 'Protected Rassan Pages build only');

test('signed-out protected routes neither request organizational data nor serve the legacy snapshot', async ({page, request})=>{
  const dataRequests=[];
  await page.route('**/rest/v1/**',async route=>{
    dataRequests.push(route.request().url());
    await route.abort();
  });

  for(const hash of ['', '#/organization/chart', '#/processes', '#/documents', '#/admin']){
    await page.goto('./'+hash);
    await expect(page.getByRole('heading',{name:'ورود به نما',exact:true})).toBeVisible();
    await expect(page.locator('.app')).toHaveCount(0);
  }

  expect(dataRequests).toEqual([]);
  for(const artifact of ['rassan-presentation.json','namayar-groq-test.html']){
    const response=await request.get('./'+artifact);
    expect(response.status()).toBe(404);
  }
});
