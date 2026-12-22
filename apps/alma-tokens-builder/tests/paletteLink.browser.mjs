import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 960 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(process.env.BUILDER_URL ?? server.resolvedUrls.local[0]);
  const navigation = page.getByRole('navigation', { name: 'Primary navigation' });
  const colors = navigation.getByRole('button', { name: 'Colors', exact: true });
  await colors.click();
  const card = id => page.locator(`[data-palette-id="${id}"]`);
  const name = id => card(id).locator('.palette-name input');
  const linked = id => card(id).getByRole('img', { name: /^Linked to / });
  const seed = id => card(id).locator('.palette-seed-button');

  await linked('action').waitFor();
  await linked('neutral').waitFor();
  const cards = page.locator('[data-palette-id]:visible');
  const scales = page.locator('.color-scale:visible');
  const warning = page.locator('.color-scale[aria-label="Warning"]');
  await warning.waitFor();
  const paletteCount = await cards.count();
  assert.ok(paletteCount > 1);
  const checkPalette = async () => {
    assert.equal(await cards.count(), paletteCount);
    assert.equal(await scales.count(), paletteCount);
  };
  const inspectWarning = async () => {
    await warning.getByRole('button').filter({ hasText: /^500$/ }).click();
    await page.locator('.palette-swatch-inspector').getByText('yellow/500').waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
  };
  await inspectWarning();
  await checkPalette();
  await colors.click();
  await navigation.getByRole('button', { name: /^warning · yellow$/i }).click();
  await checkPalette();
  const search = page.locator('.palette-toolbar input');
  await search.fill('warning');
  await inspectWarning();
  assert.equal(await search.inputValue(), 'warning');
  assert.equal(await cards.count(), 1);
  assert.equal(await scales.count(), 1);
  await search.fill('');
  await checkPalette();

  const scale = page.getByLabel('Scale for all colors', { exact: true }).first();
  for (const [label, count] of [['Step 50 · 21 tones', 21], ['Step 50 + 25 and 975 · 23 tones', 23]]) {
    await scale.click();
    await page.getByRole('option', { name: label, exact: true }).click();
    await seed('accent').click();
    const tones = page.getByRole('dialog').locator('[data-layout="grid"] button');
    await tones.first().waitFor();
    assert.equal(await tones.count(), count);
    await tones.filter({ hasText: /^650$/ }).click();
    await page.locator('.palette-swatch-inspector').getByText(/Tone 650/).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
  }
  await card('accent').locator('.palette-name button').click();
  const gray = page.getByRole('option', { name: 'gray', exact: true });
  await gray.waitFor();
  assert.equal(await gray.count(), 1);
  await gray.click();
  await linked('accent').waitFor();
  assert.match(await seed('accent').innerText(), /#687076/);

  await name('action').fill('mist');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  assert.equal(await name('action').inputValue(), 'gray');
  await name('action').fill('ocean');
  await page.keyboard.press('Enter');
  await linked('action').waitFor({ state: 'detached' });
  assert.equal(await name('action').inputValue(), 'ocean');

  await seed('neutral').click();
  const color = page.locator('.palette-detail-settings input');
  await color.fill('#112233');
  await color.blur();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  for (const id of ['accent', 'neutral']) assert.match(await seed(id).innerText(), /#112233/);
  assert.match(await seed('action').innerText(), /#687076/);

  await name('action').fill('gray');
  await page.keyboard.press('Tab');
  await linked('action').waitFor();
  assert.match(await seed('action').innerText(), /#112233/);
  await name('action').fill('ye');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await linked('warning').waitFor();
  assert.equal(await name('action').inputValue(), 'yellow');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server?.close();
}
