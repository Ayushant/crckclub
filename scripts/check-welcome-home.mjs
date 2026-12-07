import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const base = process.env.QA_BASE_URL || 'http://localhost:3180';
const output = '.next/welcome-home-qa';
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const report = [];
try {
  for (const width of [320, 375, 768, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
    assert.equal(await page.getByRole('heading', { name: 'Explore our tools' }).count(), 1);
    if (width === 375) {
      await page.getByRole('button', { name: 'Show last tools' }).click();
      await page.waitForFunction(() => document.querySelector('#welcome-tool-rail').scrollLeft > 0);
      await page.getByRole('button', { name: 'Show first tools' }).click();
      await page.waitForFunction(() => document.querySelector('#welcome-tool-rail').scrollLeft < 2);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    await page.locator('img').evaluateAll(images => Promise.all(images.map(image => { image.loading = 'eager'; return image.decode(); })));
    assert.equal(await page.locator('img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0)), true);
    await page.screenshot({ path: `${output}/welcome-${width}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Continue with Email' }).click();
    await page.getByLabel('Email address').fill('player@example.com');
    assert.equal(await page.getByLabel('Email address').evaluate(input => input === document.activeElement), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    await page.screenshot({ path: `${output}/email-${width}.png`, fullPage: true });
    if (width === 375 && process.env.QA_EXPECT_UNCONFIGURED_AUTH === '1') {
      await page.getByRole('button', { name: 'Send sign-in link' }).click();
      await page.getByRole('alert').filter({ hasText: 'Sign-in is not configured' }).waitFor();
      await page.getByRole('button', { name: 'Continue with Google' }).click();
      await page.getByRole('alert').filter({ hasText: 'Sign-in is not configured' }).waitFor();
    }
    await page.getByRole('link', { name: 'Skip and continue as a guest' }).click();
    await page.waitForURL(`${base}/play`);
    await page.locator('.atk-tools-card').last().waitFor();
    assert.equal(await page.locator('.atk-tools-card').count(), 6);
    assert.equal(await page.getByRole('navigation').getByRole('link', { name: 'Tools', exact: true }).count(), 0);
    assert.equal(await page.getByRole('navigation').getByRole('link', { name: 'Home', exact: true }).getAttribute('aria-current'), 'page');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    await page.screenshot({ path: `${output}/home-${width}.png`, fullPage: true });
    if (width === 375) {
      for (const path of ['/tools', '/login?next=/tools/focus', '/tools/focus']) {
        await page.goto(base + path, { waitUntil: 'networkidle' });
        if (path === '/tools') assert.equal(new URL(page.url()).pathname, '/play');
        else {
          const url = new URL(page.url());
          assert.equal(url.pathname, '/');
          assert.equal(url.searchParams.get('next'), '/tools/focus');
          await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
          assert.equal(await page.locator('#auth').evaluate(section => section === document.activeElement), true);
        }
      }
      await page.goto(`${base}/auth/callback?error=access_denied&next=/profile`, { waitUntil: 'networkidle' });
      await page.getByRole('alert').filter({ hasText: 'Sign-in could not be completed' }).waitFor();
      assert.equal(new URL(page.url()).searchParams.get('next'), '/profile');
    }
    assert.deepEqual(errors, []);
    report.push({ width, passed: true, consoleErrors: errors });
    await page.close();
  }
  fs.writeFileSync(`${output}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally { await browser.close(); }
