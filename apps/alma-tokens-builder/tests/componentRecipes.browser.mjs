import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { compileString } from 'sass';
import { preview } from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(process.env.BUILDER_URL ?? server.resolvedUrls.local[0]);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  async function exportFile(format) {
    await page.getByRole('combobox', { name: 'Export format' }).click();
    await page.getByRole('option', { name: format, exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 60000 }),
      page.getByRole('button', { name: 'Export ' + format, exact: true }).click({ timeout: 60000 }),
    ]);
    return readFile(await download.path(), 'utf8');
  }
  const document = JSON.parse(await exportFile('Component recipes'));
  assert.equal(document.schemaVersion, 2);
  assert.equal(document.recipes.length, 12);
  const group = document.recipes.find(recipe => recipe.id === 'Group');
  assert.deepEqual(Object.keys(group.styles.variants.gap), ['none', 'sm', 'md', 'lg']);
  assert.equal(group.styles.variants.orientation.horizontal.root.flexDirection, 'row');
  assert.equal(group.styles.variants.widthStrategy.auto.root.width, 'fit-content');
  const icon = document.recipes.find(recipe => recipe.id === 'Icon');
  assert.deepEqual(Object.keys(icon.styles.size), ['sm', 'md', 'lg']);
  assert.equal(icon.styles.defaults.size, 'md');
  assert.equal(icon.styles.size.md.root.width.token, 'component/default/archetypes/icon/size/md/size');
  const button = document.recipes.find(recipe => recipe.id === 'Button');
  assert.equal(button.styles.base.root.display, 'inline-flex');
  assert.equal(button.styles.size.md.root.borderRadius.token, 'component/default/archetypes/control/size/lg/radius');
  assert.equal(button.styles.compoundVariants.filter(rule => rule.when.intent).length, 432);
  const scss = await exportFile('SCSS');
  const css = await exportFile('CSS');
  for (const { id } of document.recipes) {
    const name = '--alma-recipe-' + id.toLowerCase() + '-base-root-';
    assert.ok(scss.includes(name), id + ' missing from SCSS');
    assert.ok(css.includes(name), id + ' missing from CSS');
  }
  const consumer = await browser.newPage();
  await consumer.setContent(`
    <section data-theme="dark" data-density="compact">
      <div data-alma-recipe="Slider" style="--alma-recipe-slider-input-progress: 37%"></div>
    </section>
  `);
  await consumer.addStyleTag({ content: compileString(scss).css });
  for (const selector of [':root', 'section']) {
    const values = await consumer.locator(selector).evaluate(element => {
      const style = getComputedStyle(element);
      return [
        '--alma-recipe-button-size-md-root-height', '--alma-sizing-archetype-control-md-height',
        '--alma-recipe-button-compound-intent-accent-treatment-solid-prominence-high-state-hover-root-background',
        '--alma-color-surface-accent-solid-high-hover-bg',
      ].map(name => style.getPropertyValue(name).trim());
    });
    assert.ok(values[0] && values[2]);
    assert.equal(values[0], values[1]);
    assert.equal(values[2], values[3]);
  }
  const progress = await consumer.locator('div').evaluate(element =>
    getComputedStyle(element).getPropertyValue('--alma-recipe-slider-base-activetrack-width').trim());
  assert.equal(progress, '37%');
  assert.deepEqual(errors, []);
  console.log('Verified downloaded recipes in JSON, SCSS and CSS');
} finally {
  await browser.close();
  await server?.close();
}
