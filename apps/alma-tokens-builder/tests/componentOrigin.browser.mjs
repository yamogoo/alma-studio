import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = process.env.BUILDER_URL ? undefined : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1728, height: 920 } });
page.setDefaultTimeout(8000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const button = name => page.getByRole('button', { name, exact: true });
const catalog = page.locator('.workbench-catalog');
const library = page.locator('.library');
const row = id => catalog.locator('[data-catalog-id=' + id + ']');
const select = async name => page.getByRole('menuitem', { name, exact: true }).click();
async function filter(name) {
  await button('Filter by component type').click();
  await select(name);
}
async function density(list) {
  const rows = await list.locator('[data-origin]').evaluateAll(nodes => nodes.map(n => n.offsetHeight));
  assert.ok(rows.length > 100);
  assert.deepEqual([...new Set(rows)], [24]);
  const overflow = await list.locator('.origin-label').evaluateAll(nodes => nodes
    .filter(n => n.scrollWidth > n.clientWidth + 1)
    .map(n => n.innerText));
  assert.deepEqual(overflow, []);
}
async function shot(name) {
  if (process.env.MAP_SHOTS) await page.screenshot({ path: process.env.MAP_SHOTS + '/' + name + '.png' });
}
try {
  await page.goto(process.env.BUILDER_URL ?? server.resolvedUrls.local[0]);
  await button('Editor / UI Kit').click();
  await row('button').click();
  await density(catalog);
  assert.equal(await row('button').getAttribute('data-origin'), 'Source');
  assert.equal(await row('iconButton').getAttribute('data-origin'), 'Derived');
  assert.ok(await row('iconButton').getAttribute('data-composite'));
  await row('iconButton').hover();
  const tip = page.locator('.origin-tip:popover-open');
  await tip.waitFor();
  assert.match(await tip.innerText(), /Icon Button → Button[\s\S]+Local overrides · [1-9]/);
  await shot('origin-kit');
  await filter('Alias');
  await row('inputGroup').waitFor();
  assert.equal(await row('button').count(), 0);
  await row('inputGroup').click({ button: 'right' });
  await select('Go to source');
  await row('input').and(page.locator('[aria-current=page]')).waitFor();
  await page.emulateMedia({ colorScheme: 'dark' });
  await button('Product DS').click();
  await button('Insert Button').waitFor();
  await density(library);
  await button('Add composition examples').click();
  await library.locator('[data-definition-id=searchBar]').waitFor();
  await filter('Composite');
  assert.equal(await button('Insert Button').count(), 0);
  assert.ok(await library.locator('[data-definition-id=searchBar]').isVisible());
  await button('Insert Icon Button').hover();
  await tip.waitFor();
  await shot('origin-product');
  await library.getByLabel('Search library').fill('icon button');
  await button('Insert Icon Button').press('Shift+F10');
  await select('Go to source');
  await row('button').and(page.locator('[aria-current=page]')).waitFor();
  assert.deepEqual(errors, []);
  console.log('Component origins, density, tooltips, filters and source navigation passed.');
} catch (error) {
  console.error(errors, await page.getByRole('menu').allInnerTexts());
  await shot('origin-error');
  throw error;
} finally {
  await browser.close();
  await server?.close();
}
