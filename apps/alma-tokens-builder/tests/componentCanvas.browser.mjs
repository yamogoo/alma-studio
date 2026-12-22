import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1560, height: 920 } });
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => {
  if (message.type() === 'error' && /TypeError|ReferenceError/.test(message.text())) errors.push(message.text());
});
const button = name => page.getByRole('button', { name, exact: true });
const canvas = page.locator('.kit-canvas');
const stage = canvas.locator('.workbench-stage');
const tree = page.getByRole('tree', { name: 'Component layers' });
const navigation = page.getByRole('radiogroup', { name: 'Component navigation' });
const layer = name => tree.getByRole('treeitem', { name, exact: true });
const pick = async (side, component) => {
  await button('Insert into ' + side).click();
  await page.getByRole('option', { name: component, exact: true }).click();
};
async function rename(name) {
  const input = canvas.locator('.component-editor input');
  await input.fill(name);
  await input.press('Enter');
}
try {
  // First open a catalog frame. The cached workbench has never rendered a Button variant.
  await page.addInitScript(() => {
    if (!localStorage.getItem('alma.components.v1')) localStorage.setItem('alma.components.v1', JSON.stringify({ id: 'field' }));
  });
  await page.goto(process.env.BUILDER_URL ?? server.resolvedUrls.local[0]);
  await button('Editor / UI Kit').click();
  await page.locator('[data-catalog-id=field][aria-current=page]').waitFor();
  await button('All components').click();
  await button('Product DS').click();
  await button('Open Button in UI Kit').click();
  await page.locator('[data-catalog-id=button][aria-current=page]').waitFor();
  await navigation.getByText('Layers').click();
  await layer('Button').waitFor();
  await button('Edit canvas').click();
  await layer('Icon').first().click();
  await canvas.getByLabel('Icon glyph').waitFor();
  await stage.locator('[data-builtin=label]').dblclick();
  await tree.locator('[aria-selected=true][data-kind=element]').waitFor();
  await rename('Publish');
  await stage.locator('[data-builtin=leading]').click();
  await canvas.getByLabel('Icon glyph').selectOption('heart');
  await pick('Leading', 'Icon');
  await layer('Icon').nth(2).waitFor();
  await navigation.getByText('Library').click();
  await page.getByLabel('Leading icon', { exact: true }).selectOption('eye');
  const added = stage.locator('[data-product-slot=leading]');
  const middle = async el => {
    const box = await el.boundingBox();
    assert.ok(box?.height);
    return box.y + box.height / 2;
  };
  assert.ok(Math.abs(await middle(added) - await middle(stage.locator('.resolved-button'))) <= 0.5);
  await canvas.getByLabel('Move to slot').selectOption('trailing');
  assert.equal(await page.getByLabel('Trailing icon', { exact: true }).inputValue(), 'eye');
  await page.locator('[data-catalog-id=badge]').dragTo(button('Insert into Trailing'));
  await button('Move earlier').click();
  const items = stage.locator('[data-product-slot=trailing]');
  await items.nth(1).waitFor();
  assert.equal(await items.first().innerText(), 'Badge');
  await items.first().click();
  await page.keyboard.press('Delete');
  await items.nth(1).waitFor({ state: 'detached' });
  await button('Undo').click();
  await items.nth(1).waitFor();
  await button('Redo').click();
  await items.nth(1).waitFor({ state: 'detached' });

  await button('Insert into Content').click();
  await button('+ Add slot').click();
  await button('Edit Slot name').click();
  await rename('Status');
  await button('Status').click();
  await page.getByRole('option', { name: 'Badge', exact: true }).click();
  const badge = stage.locator('[data-outlet="Status"] [data-product-slot=default]');
  await badge.waitFor();
  await button('Done').click();
  const preview = stage.getByRole('button', { name: 'Publish', exact: true });
  await preview.click();
  await stage.getByText('Activated 1 times').waitFor({ state: 'attached' });

  for (const [id, side] of [['input', 'Leading'], ['card', 'Content'], ['badge', 'Content']]) {
    await page.locator('[data-catalog-id=' + id + ']').click();
    await button('Edit canvas').click();
    await pick(side, 'Icon');
    const view = id === 'badge' ? page.frameLocator('.workbench-demo-frame') : stage;
    const icon = view.locator('[data-product-slot],[data-card-child]').first();
    await icon.click();
    await button('Delete selection').click();
    await icon.waitFor({ state: 'detached' });
    await button('Done').click();
  }

  await page.locator('[data-catalog-id=button]').click();
  await badge.waitFor();
  await page.reload();
  await button('UI Kit').click();
  await badge.waitFor();
  await preview.waitFor();
  await button('Reset specimen').click();
  await badge.waitFor({ state: 'detached' });
  await button('Undo').click();
  await badge.waitFor();
  await page.locator('[data-catalog-id=iconButton]').click();
  await navigation.getByText('Layers').click();
  const frame = page.frameLocator('.workbench-demo-frame');
  await layer('svg').waitFor();
  assert.equal(await layer('Icon Button').getAttribute('aria-level'), '1');
  assert.equal(await layer('Button').getAttribute('aria-level'), '2');
  assert.equal(await layer('button').getAttribute('data-kind'), 'element');
  assert.equal(await layer('output').count(), 0);
  await layer('svg').hover();
  await frame.locator('svg[data-kit-highlight]').waitFor();
  await layer('Icon Button').press('ArrowLeft');
  assert.equal(await tree.getByRole('treeitem').count(), 1);
  await layer('Icon Button').press('ArrowRight');
  await layer('svg').click();
  await navigation.getByText('Library').click();
  await frame.locator('[data-kit-highlight]').waitFor({ state: 'detached' });

  await page.locator('[data-catalog-id=inputOTP]').click();
  await navigation.getByText('Layers').click();
  await layer('Input Group').waitFor();
  assert.equal(await layer('Input').count(), 4);
  assert.equal(await layer('input').count(), 4);
  await layer('input').nth(2).click();
  await frame.locator('input[data-index="2"][data-kit-highlight]').waitFor();
  assert.deepEqual(errors, []);
  console.log('UI Kit canvas insertion, selection, editing, reordering, history and reload passed.');
} finally {
  await browser.close();
  await server?.close();
}
