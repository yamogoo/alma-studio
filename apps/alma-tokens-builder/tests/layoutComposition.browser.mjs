import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1728, height: 920 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const button = name => page.getByRole('button', { name, exact: true });
  await page.goto(process.env.BUILDER_URL ?? server.resolvedUrls.local[0]);
  await button('Editor / UI Kit').click();
  await page.locator('[data-catalog-id=loginForm]').click();
  const kit = page.frameLocator('.workbench-demo-frame').locator('form');
  const measure = async (form, name) => {
    const panel = form.locator('[data-preset=panel]');
    await panel.waitFor();
    const metrics = await panel.evaluate(el => ({
      color: getComputedStyle(el).backgroundColor,
      gap: parseFloat(getComputedStyle(el.firstElementChild).rowGap),
      width: el.offsetWidth, overflow: el.scrollWidth - el.clientWidth,
      labels: [...el.querySelectorAll('label')].filter(label => label.control).length,
    }));
    assert.ok(metrics.gap > 0 && metrics.overflow <= 1, JSON.stringify(metrics));
    assert.equal(metrics.labels, 2);
    if (process.env.SHOTS) await form.screenshot({ path: process.env.SHOTS + '/' + name + '.png', animations: 'disabled' });
    return metrics;
  };
  const light = await measure(kit, 'login-light');
  await page.locator('[aria-label="Editor theme"][data-part=trigger]').click();
  await page.getByRole('option', { name: 'Dark', exact: true }).click();
  await kit.evaluate(form => { form.dir = 'rtl'; form.style.inlineSize = '280px'; });
  const dark = await measure(kit, 'login-dark-rtl');
  assert.notEqual(light.color, dark.color);
  assert.ok(dark.width <= 280);
  await button('Product DS').click();
  await button('Insert Login Form').click();
  await page.getByRole('button', { name: /^Layers/ }).click();
  await page.locator('[data-layer-part=panel]').click();
  const frame = page.frameLocator('iframe[title="Alma component canvas"]');
  const form = frame.locator('[data-composition] form').first();
  assert.equal((await measure(form, 'login-product')).width, light.width);
  const preset = page.locator('[data-facet="panel.preset"]');
  await preset.locator('select').selectOption({ label: 'card' });
  await form.locator('[data-preset=card]').waitFor();
  assert.match(await preset.innerText(), /Configured · card/);
  await page.locator('[data-layer-part=description]').click();
  const count = await page.locator('[data-layer-part]').count();
  await button('Wrap in stack').click();
  assert.equal(await page.locator('[data-layer-part]').count(), count + 1);
  await button('Unwrap').click();
  assert.equal(await page.locator('[data-layer-part]').count(), count);
  await button('Save as pattern').click();
  await button('Remove from patterns').waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server?.close();
}
