import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../../presentation/package.json',import.meta.url));
const {chromium}=require('playwright');
const base=new URL(process.argv[2]);
if(base.hostname!=='127.0.0.1') throw Error('Run against the loopback server serving the public review directory');
const browser=await chromium.launch({executablePath:process.env.NAMA_CHROMIUM_PATH});
try{
  for(const [username,width,height] of [['reviewer',390,844],['steward',1440,900]]){
    const page=await browser.newPage({viewport:{width,height}});
    const external=[];
    await page.route('**/*',route=>{
      if(route.request().url().startsWith(base.href)) return route.continue();
      external.push(new URL(route.request().url()).origin);
      return route.abort();
    });
    await page.goto(base.href);
    await page.locator('input[name=username]').fill(username);
    await page.locator('input[name=password]').fill('Review-Only-1405');
    await page.locator('form .primary').click();
    await page.locator('#main').waitFor();
    assert.equal(await page.locator('.feedback-history').count(),0);
    for(const [route,label] of [['/organization/chart','چارت'],['/kpis','شاخص'],['/processes','معماری'],['/okr','اهداف']]){
      await page.evaluate(route=>{location.hash=route;},route);
      await page.waitForFunction(label=>document.querySelector('#main')?.textContent.includes(label),label);
    }
    await page.getByRole('button',{name:'باز کردن نمایار',exact:true}).click();
    const panel=page.getByRole('dialog',{name:'گفتگو با نمایار'});
    await panel.locator('textarea').fill('من چه سمتی دارم؟');
    await panel.getByRole('button',{name:'ارسال سؤال'}).click();
    await panel.getByText('شخص سازمانی به این حساب متصل نیست.',{exact:false}).first().waitFor();
    assert.deepEqual(external,[]);
    await page.close();
  }
}finally{await browser.close();}
console.log('Synthetic viewer and administrator, navigation, local Namayar and network isolation passed.');
