import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 920 }, colorScheme: 'light' });
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const panel = page.locator('.context-preview');
const stage = panel.locator('.theme-appearance-preview');
const picker = panel.locator('[data-part=trigger][aria-label="Preview background"]');
const list = page.getByRole('listbox', { name: 'Preview background' });
const options = ['Checker', 'Default', 'Page', 'View', 'Canvas', 'Card', 'Panel', 'Sidebar'];
const paint = locator => locator.evaluate(node => {
  const style = getComputedStyle(node);
  return [style.backgroundImage, style.backgroundColor];
});
const owner = name => page.getByRole('navigation', { name: 'Appearance archetypes' })
  .getByRole('button', { name, exact: true }).click();
const open = async () => {
  await page.getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('button', { name: 'default', exact: true }).first().click();
  await owner('Surface');
  await picker.waitFor();
};
const select = async name => {
  await picker.click();
  await list.getByRole('option', { name, exact: true }).click();
  await stage.and(page.locator('[data-background=' + name.toLowerCase() + ']')).waitFor();
};
const shot = async name => {
  if (process.env.SHOTS) await panel.screenshot({ path: process.env.SHOTS + '/' + name + '.png', animations: 'disabled' });
};
try {
  await page.goto(server.resolvedUrls.local[0]);
  await open();
  const editor = page.locator('.editor-page');
  const shell = await paint(editor);
  assert.match((await paint(stage))[0], /repeating-conic-gradient/);
  await picker.click();
  await list.waitFor();
  assert.deepEqual(await list.getByRole('option').allTextContents(), options);
  await shot('theme-background-options');
  await page.keyboard.press('Escape');
  const paints = {};
  for (const name of options.slice(1)) {
    await select(name);
    paints[name] = await paint(stage);
    assert.equal(paints[name][0], 'none');
    assert.deepEqual(await paint(editor), shell);
  }
  assert.deepEqual(paints.Default, shell);
  assert.notDeepEqual(paints.View, paints.Page);
  await select('Checker');
  assert.match((await paint(stage))[0], /repeating-conic-gradient/);
  await select('Page');
  await shot('theme-background-page');
  await panel.locator('.context-preview__tabs').getByText('Code', { exact: true }).click();
  await panel.locator('.theme-preview-code').waitFor();
  assert.equal(await picker.count(), 0);
  await panel.locator('.context-preview__tabs').getByText('Preview', { exact: true }).click();
  await owner('Colors');
  await panel.locator('.key-color-grid').waitFor();
  assert.deepEqual(await paint(stage), paints.Page);
  await owner('Surface');
  await page.locator('.appearance-mode-select [data-part=trigger]').click();
  await page.getByRole('option', { name: 'Dark', exact: true }).click();
  await page.waitForFunction(light => getComputedStyle(document.querySelector('.theme-appearance-preview')).backgroundColor !== light, paints.Page[1]);
  await panel.getByRole('separator', { name: 'Resize preview' }).press('Home');
  await select('Sidebar');
  await shot('theme-background-dark');
  assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth));
  await panel.getByRole('button', { name: 'Open preview full screen' }).click();
  await select('View');
  await panel.getByRole('button', { name: 'Restore preview' }).click();
  await page.reload();
  await open();
  assert.equal(await stage.getAttribute('data-background'), 'view');
  assert.deepEqual(errors, []);
} catch (error) {
  console.log(errors);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/theme-background-error.png' });
  throw error;
} finally {
  await browser.close();
  await server.close();
}
