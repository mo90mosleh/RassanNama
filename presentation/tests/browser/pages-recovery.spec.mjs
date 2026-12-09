import {test,expect} from '@playwright/test';

test.skip(!process.env.PAGES_BASE_PATH,'Protected Rassan Pages build only');

test.beforeEach(async({page})=>{
  await page.route(url=>url.origin==='http://127.0.0.1:4175'&&url.pathname===process.env.PAGES_BASE_PATH,async route=>{
    if(!route.request().isNavigationRequest())return route.continue();
    const response=await route.fetch();
    const html=(await response.text()).replace('"passwordRecoveryEnabled":false','"passwordRecoveryEnabled":true');
    expect(html).toContain('"passwordRecoveryEnabled":true');
    await route.fulfill({response,body:html});
  });
});

test('staged self recovery asks for the exact account and gives a neutral response',async({page})=>{
  const calls=[];
  await page.route('**/functions/v1/rassan-mail-settings/recovery',async route=>{
    expect(route.request().headers().authorization).toBeUndefined();
    calls.push(route.request().postDataJSON());
    await route.fulfill({status:202,json:{accepted:true}});
  });
  await page.goto('./#/login');
  await page.getByRole('link',{name:'فراموشی رمز عبور'}).click();
  await page.getByLabel('نام کاربری',{exact:true}).fill('Viewer');
  await page.getByLabel('ایمیل تأییدشدهٔ همین حساب').fill('shared+viewer@example.invalid');
  await page.getByRole('button',{name:'درخواست پیوند بازیابی',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('اگر نام کاربری و ایمیل');
  expect(calls).toEqual([{action:'request',username:'Viewer',email:'shared+viewer@example.invalid'}]);
});

test('staged recovery clears the challenge from the address and changes no browser session',async({page})=>{
  const challenge='signed-synthetic-fixture';
  const password='synthetic-recovery-password-42';
  const requests=[];
  await page.route('**/auth/v1/**',route=>{requests.push(route.request().method());return route.abort();});
  await page.route('**/functions/v1/rassan-mail-settings/recovery',async route=>{
    expect(route.request().headers().authorization).toBeUndefined();
    expect(route.request().postDataJSON()).toEqual({action:'complete',challenge,password});
    await route.fulfill({json:{ok:true}});
  });
  await page.goto('./#/account/recovery?challenge='+challenge);
  await expect(page.getByRole('heading',{name:'ثبت رمز جدید',exact:true})).toBeVisible();
  await expect(page).toHaveURL(/#\/account\/recovery$/);
  await page.getByLabel('رمز جدید',{exact:true}).fill(password);
  await page.getByLabel('تکرار رمز جدید',{exact:true}).fill(password);
  await page.getByRole('button',{name:'ثبت رمز جدید',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('رمز جدید ثبت شد');
  expect(requests).toEqual([]);
  expect(await page.evaluate(()=>localStorage.getItem('nama-auth-v1'))).toBeNull();
});
