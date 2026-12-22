import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const sidebar = page.getByRole('navigation', { name: 'Primary navigation' });
const nav = name => sidebar.getByRole('button', { name, exact: true }).first();
const code = page.locator('.theme-settings pre code');
try {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async value => { window.copied = value; };
  });
  await page.goto(server.resolvedUrls.local[0]);
  await nav('Config').click();
  const labels = await sidebar.locator('.workspace-sidebar__section').evaluateAll(els => els.map(el => el.ariaLabel));
  assert.deepEqual(labels.slice(-4), ['Geometry', 'Config', 'Settings', 'Export']);
  await code.waitFor();
  const source = await code.textContent();
  assert.match(source, /export const almaTheme = defineTheme\(\{/);
  assert.match(source, /base: defaultTheme/);
  assert.match(source, /font: \{\s+sans:/);
  assert.match(source, /roles: \{\s+accent: "/);
  assert.doesNotMatch(source, /"color\.(role|palette)\.\w+\.500"/);
  await page.getByRole('button', { name: 'Copy defineTheme' }).click();
  await page.waitForFunction(() => window.copied);
  assert.equal(await page.evaluate(() => window.copied), source);
  if (process.env.SHOTS) {
    await writeFile(process.env.SHOTS + '/alma.theme.ts', source);
    await page.evaluate(() => document.fonts.ready);
    await nav('Export').scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    for (const width of [1440, 768, 360]) {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: width === 768 ? 'dark' : 'light' });
      await page.waitForFunction(dark => document.documentElement.dataset.theme === (dark ? 'dark' : 'light'), width === 768);
      await code.waitFor();
      assert.ok(await page.locator('.theme-settings').evaluate(el => el.scrollWidth <= el.clientWidth));
      await page.screenshot({ path: process.env.SHOTS + '/settings-' + width + '.png', animations: 'disabled' });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await nav('Export').click();
  await page.locator('.export-workspace').waitFor();
  await page.getByRole('button', { name: 'Previous page' }).click();
  assert.equal(await code.textContent(), source);
  await page.reload();
  assert.equal(await code.textContent(), source);
  await nav('default').click();
  await page.locator('[aria-label="Default token editor"][data-part=trigger]').click();
  await page.getByRole('option', { name: 'Materials', exact: true }).click();
  const field = page.locator('.materials input[aria-label="refraction"]');
  await field.fill('0.22');
  await field.press('Tab');
  await nav('Config').click();
  await code.filter({ hasText: 'refraction: 0.22' }).waitFor();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.waitForFunction(original => document.querySelector('.theme-settings pre code')?.textContent === original, source);
  const choose = async (label, option) => {
    await page.locator(`.settings-form [aria-label="${label}"][data-part=trigger]`).click();
    await page.getByRole('option', { name: option, exact: true }).click();
  };
  await choose('Base theme', 'AlmaFrost');
  await code.filter({ hasText: 'base: almaFrostTheme' }).waitFor();
  await choose('Base theme', 'Alma');
  await code.filter({ hasText: 'base: defaultTheme' }).waitFor();
  const size = page.locator('.settings-form input[aria-label="Base font size"]');
  await size.fill('18');
  await size.press('Tab');
  await code.filter({ hasText: 'baseSize: 18' }).waitFor();
  const seed = page.locator('.settings-form input[aria-label="lime seed"]');
  await seed.fill('#123456');
  await seed.press('Tab');
  await code.filter({ hasText: 'lime: "#123456"' }).waitFor();
  await choose('accent palette', 'blue');
  await code.filter({ hasText: 'accent: "blue"' }).waitFor();
  const name = page.getByRole('textbox', { name: 'Extension name' });
  await name.fill('promo');
  await choose('Extension palette', 'lime');
  await page.getByRole('button', { name: 'Add role', exact: true }).click();
  await code.filter({ hasText: 'promo: "lime"' }).waitFor();
  await choose('Extension type', 'Token');
  await name.fill('brand.ink');
  await page.getByRole('textbox', { name: 'Token value' }).fill('$color.role.promo.500');
  await page.getByRole('button', { name: 'Add token', exact: true }).click();
  await code.filter({ hasText: 'path: "color.role.promo.500"' }).waitFor();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await code.filter({ hasText: 'tokens: {}' }).waitFor();
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await code.filter({ hasText: 'path: "color.role.promo.500"' }).waitFor();
  if (process.env.SHOTS) await writeFile(process.env.SHOTS + '/extended.theme.ts', await code.textContent());
  await page.waitForTimeout(900);
  await page.reload();
  await code.filter({ hasText: 'path: "color.role.promo.500"' }).waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
