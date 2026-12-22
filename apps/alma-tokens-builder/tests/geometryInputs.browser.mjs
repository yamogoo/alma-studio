import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { resolve, sep } from 'node:path';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1728, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const dist = resolve('dist');
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'builder.test') return route.abort();
    const path = resolve(dist, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!path.startsWith(dist + sep)) return route.abort();
    await route.fulfill({ path }).catch(() => route.abort());
  });
  page.setDefaultTimeout(10000);
  await page.goto('http://builder.test/');
  const sidebar = page.getByRole('navigation', { name: 'Primary navigation' });
  await sidebar.getByRole('button', { name: /^Geometry/ }).first().click();
  const nav = page.locator('[aria-label="Geometry archetypes"]');
  if (!await nav.isVisible() && await sidebar.getByRole('button', { name: /^Geometry/ }).count() > 1)
    await sidebar.getByRole('button', { name: /^Geometry/ }).last().click();
  await nav.getByText('Control', { exact: true }).click();
  const table = page.locator('.geometry-table');
  const cell = table.locator('[data-geometry-cell$="/md/height"]');
  const input = cell.getByRole('textbox');
  const link = cell.locator('.alma-input__trailing-slot button');
  await input.waitFor();
  assert.equal(await table.locator('input').count(), 28);
  assert.equal(await link.innerText(), 'sizing/7');
  assert.deepEqual(await table.locator('[data-geometry-cell$="/minWidth"] input').evaluateAll(
    fields => fields.map(field => field.value)), Array(4).fill('136px'));
  const original = await input.inputValue();
  const other = await table.locator('[data-geometry-cell$="/lg/height"] input').inputValue();
  await input.fill(other);
  await input.press('Enter');
  await link.getByText('sizing/8', { exact: true }).waitFor();
  await input.fill('spacing/5');
  await input.press('Enter');
  await cell.getByRole('alert').waitFor();
  await input.press('Escape');
  assert.equal(await input.inputValue(), other);
  await link.click();
  await page.locator('[data-reference-path="sizing/7"]').click();
  await link.getByText('sizing/7', { exact: true }).waitFor();
  assert.equal(await input.inputValue(), original);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
