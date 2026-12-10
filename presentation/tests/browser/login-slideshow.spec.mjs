import {test, expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {backend} from './pages-backend.mjs';

test.skip(!process.env.PAGES_BASE_PATH, 'Protected Pages build only');

const config = JSON.parse(await readFile(new URL('../../pages-config.json', import.meta.url), 'utf8'));
const fixture = {
  organization: {name: 'سازمان آزمایشی ورود', display_name: 'نما', primary_color: '#bd2739'},
  nodes: [], units: [], kpis: [], documents: [], positions: [], persons: [], assignments: [],
  profiles: [], links: [], relations: [], references: [], requirements: [],
};
const slides = ['چارت سازمانی', 'فرآیندها', 'شاخص‌ها', 'OKR'];

for (const [layout, viewport] of [
  ['desktop', {width: 1440, height: 900}],
  ['mobile', {width: 390, height: 844}],
]) {
  test(`protected sign-in introduces the product and signs in at ${layout} width`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({reducedMotion: 'reduce'});
    await backend(page, {fixture, signedIn: false});
    const apiRequests = [];
    page.on('request', request => {
      if (new URL(request.url()).origin === new URL(config.url).origin) apiRequests.push(request.url());
    });
    await page.goto('./#/login');
    await expect(page.getByRole('heading', {name: 'ورود به نما', exact: true})).toBeVisible();
    await expect(page.getByRole('img', {name: 'راسان', exact: true})).toBeVisible();
    const slideshow = page.getByRole('region', {name: 'آشنایی با بخش‌های نما', exact: true});
    await expect(slideshow.getByRole('link')).toHaveCount(0);
    await expect(page.getByText(fixture.organization.name, {exact: true})).toHaveCount(0);
    await expect(slideshow.getByRole('button', {name: 'پخش اسلایدر', exact: true})).toBeVisible();
    await slideshow.getByRole('button', {name: 'پخش اسلایدر', exact: true}).click();
    await slideshow.getByRole('button', {name: 'توقف اسلایدر', exact: true}).click();
    for (const name of slides) {
      const selector = slideshow.getByRole('button', {name, exact: true});
      await selector.click();
      await expect(selector).toHaveAttribute('aria-pressed', 'true');
      await expect(slideshow.getByRole('heading', {name, exact: true})).toBeVisible();
      await expect.poll(() => slideshow.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    }
    const form = await page.locator('.login-page').boundingBox();
    const introduction = await slideshow.boundingBox();
    if (layout === 'mobile') {
      expect(introduction.y).toBeGreaterThanOrEqual(form.y + form.height);
      const controls = await slideshow.locator('.dashboard-slide-controls').boundingBox();
      const scrollport = await page.locator('#app').boundingBox();
      expect(controls.y + controls.height).toBeLessThanOrEqual(scrollport.y + scrollport.height);
      await page.setViewportSize({width: 320, height: 720});
      expect(await page.evaluate(() => document.getElementById('app').scrollWidth)).toBeLessThanOrEqual(320);
      await page.setViewportSize(viewport);
    } else {
      expect(introduction.x + introduction.width).toBeLessThanOrEqual(form.x);
    }
    expect(apiRequests).toEqual([]);

    const screenshots = process.env.RASSAN_LOGIN_SCREENSHOT_DIR;
    if (screenshots) {
      await slideshow.getByRole('button', {name: 'چارت سازمانی', exact: true}).click();
      await expect.poll(() => slideshow.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
      await page.evaluate(() => document.fonts.ready);
      await page.getByRole('heading', {name: 'ورود به نما', exact: true}).scrollIntoViewIfNeeded();
      await page.screenshot({path: join(screenshots, `${layout}.png`), fullPage: true, animations: 'disabled'});
    }

    await page.getByLabel('نام کاربری یا ایمیل', {exact: true}).fill('Viewer');
    await page.getByLabel('رمز عبور', {exact: true}).fill('synthetic-browser-password');
    await page.getByRole('button', {name: 'ورود', exact: true}).click();
    await expect(page).toHaveURL(/#\/organization\/chart$/);
    await expect(page.locator('[data-role=VIEWER]')).toBeVisible();
  });
}
