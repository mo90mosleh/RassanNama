import {test,expect} from '@playwright/test';
import {backend} from './pages-backend.mjs';

test('desktop chart uses the shared sidebar without losing navigation state',async({page})=>{
 await page.setViewportSize({width:1440,height:844});
 await backend(page);
 await page.goto('./#/organization/chart');
 await expect(page.getByRole('link',{name:'بازگشت به داشبورد',exact:true})).toHaveCount(0);
 const toggle=page.locator('button[aria-controls="main-sidebar"]');
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 await toggle.focus();
 await page.keyboard.press('Enter');
 await expect(toggle).toHaveAttribute('aria-expanded','true');
 await page.getByRole('navigation',{name:'منوی اصلی',exact:true}).getByRole('link',{name:'مدیریت فرآیندها',exact:true}).click();
 await expect(page).toHaveURL(/#\/architecture$/);
 await page.goBack();
 await expect(toggle).toHaveAttribute('aria-expanded','true');
 await toggle.click();
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 const version=page.locator('.candidate-version');
 const assistant=page.getByRole('button',{name:'باز کردن نمایار',exact:true});
 await expect(version).toBeVisible();
 await expect(assistant).toBeVisible();
 const bounds=await version.boundingBox();
 expect(bounds.y+bounds.height).toBeLessThan((await assistant.boundingBox()).y);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('mobile chart uses the shared account drawer and restores keyboard focus',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await backend(page);
 await page.goto('./#/organization/chart');
 const toggle=page.getByRole('button',{name:'حساب و بخش‌های بیشتر',exact:true});
 await toggle.click();
 const drawer=page.getByRole('dialog',{name:'حساب و بخش‌های بیشتر'});
 await expect(drawer).toBeVisible();
 await expect(drawer.getByRole('button',{name:'بستن منوی موبایل',exact:true})).toBeFocused();
 await page.keyboard.press('Shift+Tab');
 expect(await drawer.evaluate(el=>el.contains(document.activeElement))).toBe(true);
 await page.keyboard.press('Escape');
 await expect(drawer).toBeHidden();
 await expect(toggle).toBeFocused();
 await toggle.click();
 await drawer.getByRole('link',{name:'مستندات',exact:true}).click();
 await expect(page).toHaveURL(/#\/documents$/);
 await page.goBack();
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
