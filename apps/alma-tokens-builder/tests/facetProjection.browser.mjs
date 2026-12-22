import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';

const server = process.env.BUILDER_URL ? undefined : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const origin = process.env.BUILDER_URL ?? server.resolvedUrls.local[0];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(12000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const button = name => page.getByRole('button', { name, exact: true });
const tab = name => page.getByRole('tab', { name, exact: true }).click();
const dialog = page.getByRole('dialog', { name: 'Facet map' });
async function download() {
  const file = page.waitForEvent('download');
  await button('Export API JSON').click();
  return JSON.parse(await readFile(await (await file).path(), 'utf8'));
}
// Build the actual download against the workspace package in memory. Exercise
// Vue's boolean shorthand and ensure private attrs cannot force a visual state.
async function mountAdapter(module) {
  const entry = resolve('tests/Button.api.ts');
  const bundle = await build({
    configFile: false, publicDir: false, logLevel: 'error', define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    plugins: [vue(), {
      name: 'test-downloaded-api',
      resolveId: id => id === entry ? entry : null,
      load: id => id === entry ? module + `
        import { createApp } from 'vue';
        createApp({ render: () => h('div', [
          h(Button, { disabled: '' }, () => 'Blocked'),
          h(Button, { disabled: false, state: 'disabled' }, () => 'Available')
        ]) }).mount('#app');
      ` : null,
    }],
    build: { write: false, minify: false, lib: { entry, formats: ['es'] }, rollupOptions: { output: { inlineDynamicImports: true } } },
  });
  const sample = await browser.newPage();
  try {
    sample.on('pageerror', error => errors.push(error.message));
    await sample.setContent('<main id="app"></main>');
    await sample.addScriptTag({ type: 'module', content: [bundle].flat().flatMap(b => b.output).find(chunk => chunk.isEntry).code });
    assert.ok(await sample.getByRole('button', { name: 'Blocked' }).isDisabled({ timeout: 5000 }));
    assert.ok(await sample.getByRole('button', { name: 'Available' }).isEnabled({ timeout: 5000 }));
  } finally { await sample.close(); }
}

const inspector = page.getByLabel('Public properties');
const live = page.locator('.workbench-stage .composition-preview button');
try {
  await page.goto(new URL('?projects', origin).href);
  await page.getByLabel('Project name').fill('Component APIs');
  await button('Create project').click();
  await button('Editor / UI Kit').click();
  for (const [component, scheme] of [['button', 'light'], ['iconButton', 'dark']]) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.locator('[data-catalog-id=' + component + ']').click();
    await tab('API');
    await button('Facet map').click();
    const state = dialog.locator('details.enum').filter({ hasText: '.state' }).first();
    await state.locator('summary').click();
    await state.getByRole('button', { name: /state.disabled$/ }).click();
    await button('Expose as boolean').click();
    await dialog.getByText('Remove projection').waitFor();
    await button('Component API').click();
    await dialog.getByText(/disabled · Projected/).waitFor();
    assert.equal(await dialog.getByLabel('Try disabled', { exact: true }).count(), 1);
    await dialog.frameLocator('iframe').locator('.composition-preview button').first().waitFor();
    if (process.env.MAP_SHOTS) await page.screenshot({ path: process.env.MAP_SHOTS + '/' + scheme + '.png' });
    await button('Apply changes').click();
    await dialog.waitFor({ state: 'hidden' });
    const rows = page.locator('.reference-api-group').first().locator('summary > code:first-child');
    const names = await rows.allTextContents();
    assert.equal(names.filter(n => n === 'disabled').length, 1);
    assert.ok(!names.includes('state'));
    if (component === 'button') {
      const saved = await download();
      const generated = page.waitForEvent('download');
      await button('Export Vue TS').click();
      const types = await readFile(await (await generated).path(), 'utf8');
      const publicProps = types.match(/export interface ButtonProps [^}]+}/)?.[0];
      assert.ok(publicProps && !publicProps.includes('"state"'));
      await mountAdapter(types);
      assert.equal(saved.resolved.properties.find(p => p.name === 'disabled').kind, 'Projected');
      await button('Facet map').click();
      await button('Component API').click();
      await dialog.getByText(/disabled · Projected/).click();
      await button('Remove projection').click();
      await button('Apply changes').click();
      await dialog.waitFor({ state: 'hidden' });
      const routes = async () => (await download()).resolved.projections;
      assert.deepEqual(await routes(), []);
      await button('Undo').click();
      assert.deepEqual(await routes(), saved.resolved.projections);
      await button('Redo').click();
      assert.deepEqual(await routes(), []);
      const chooser = page.waitForEvent('filechooser');
      await button('Import API JSON').click();
      await (await chooser).setFiles({ name: 'Button.api.json', mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(saved)) });
      assert.deepEqual((await download()).source, saved.source);
      await page.waitForTimeout(900);
      await page.reload();
      const catalog = page.locator('[data-catalog-id=button]');
      await catalog.or(button('Editor')).first().waitFor();
      if (!await catalog.isVisible()) {
        await button('Editor').click();
        await button('UI Kit').click();
      }
      await catalog.click();
      await tab('API');
      assert.deepEqual((await download()).source, saved.source);
    }
    await tab('Setup');
    await button('Interact').click();
    const flag = inspector.getByText('disabled', { exact: true });
    await flag.click();
    await live.and(page.locator(':disabled')).waitFor();
    assert.equal(await live.getAttribute('data-button-state'), 'disabled');
    assert.equal(await live.evaluate(el => {
      let hit = false;
      el.addEventListener('click', () => { hit = true; }, { once: true });
      el.click();
      return hit;
    }), false);
    await flag.click();
    await live.and(page.locator(':enabled')).waitFor();
    await live.hover();
    assert.equal(await live.getAttribute('data-static-state'), null);
    await live.evaluate(el => { el.addEventListener('click', () => el.dataset.hit = 'yes'); });
    await live.press('Enter');
    assert.equal(await live.getAttribute('data-hit'), 'yes');
    await button('Back to Setup').click();
  }
  assert.deepEqual(errors, []);
  console.log('Button and IconButton API, graph and native activation passed');
} catch (error) {
  console.error(errors, (await page.locator('body').innerText()).slice(0, 900));
  throw error;
} finally {
  await browser.close();
  await server?.close();
}
