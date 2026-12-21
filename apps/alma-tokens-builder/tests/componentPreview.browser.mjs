import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1536, height: 960 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const button = name => page.getByRole('button', { name, exact: true });
const panel = page.locator('.component-preview');
const tab = name => panel.getByRole('tab', { name, exact: true }).click();
const shot = async name => {
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png', animations: 'disabled' });
};
const choose = async (axis, value) => {
  await page.getByLabel('Button ' + axis, { exact: true }).first().locator('[data-part=trigger]').click();
  await page.getByRole('listbox', { name: 'Button ' + axis, exact: true }).getByRole('option', { name: value, exact: true }).click();
};
const padding = button => button.evaluate(el => {
  const s = getComputedStyle(el);
  return [s.paddingInlineStart, s.paddingInlineEnd, s.paddingBlockStart, s.height];
});

try {
  await page.goto(process.env.BUILDER_URL ?? server.resolvedUrls.local[0]);
  assert.equal(await button('Components').count(), 0);
  await button('Editor / UI Kit').click();
  const picker = page.getByRole('combobox', { name: 'UI Kit component', exact: true });
  const kitHeading = name => page.getByRole('heading', { name: 'UI Kit / ' + name, exact: true });
  await kitHeading('Button').waitFor();
  assert.equal(await picker.inputValue(), 'Button');
  await picker.fill('Text Input');
  await page.getByRole('option', { name: 'Text Input', exact: true }).click();
  await kitHeading('Text Input').waitFor();
  await button('Product DS').click();
  await button('UI Kit').click();
  await kitHeading('Text Input').waitFor();
  await button('Product DS').click();
  assert.equal(await button('Core DS').count(), 0);
  const frame = page.frameLocator('iframe.system-preview-frame');
  await frame.locator('.product-canvas').waitFor();
  await page.locator('.pending').waitFor({ state: 'hidden' });
  const platform = page.locator('[data-part=trigger][aria-label="Editor platform"]');
  for (const [name, size] of [['Mobile', 44], ['Web', 44], ['Desktop', 32], ['HMI', 56]]) {
    await platform.click();
    await page.getByRole('option', { name, exact: true }).click();
    const root = frame.locator(`html[data-platform="${name.toLowerCase()}"]`);
    assert.equal(await root.evaluate(el =>
      getComputedStyle(el).getPropertyValue('--alma-platform-interaction-mintargetsize').trim()), size + 'px');
  }
  const smallButton = frame.locator('article[data-selected=true] button[data-button-intent=accent].alma-button--sm').first();
  const [start, end, block, heightBefore] = await padding(smallButton);
  assert.equal(start, block);
  assert.equal(end, block);
  await page.locator('[data-axis=insetInlineEnd] select').selectOption({ label: 'default' });
  await smallButton.and(frame.locator('[data-button-inset-end=default]')).waitFor();
  const inline = await smallButton.evaluate(el =>
    getComputedStyle(el).getPropertyValue('--alma-sizing-archetype-control-sm-paddinginline').trim());
  assert.notEqual(inline, block);
  assert.deepEqual(await padding(smallButton), [block, inline, block, heightBefore]);
  assert.deepEqual(await smallButton.evaluate(el => {
    const dir = el.dir;
    el.dir = 'rtl';
    const { paddingLeft, paddingRight } = getComputedStyle(el);
    el.dir = dir;
    return [paddingLeft, paddingRight];
  }), [inline, block]);
  await smallButton.click();
  await button('Select set').waitFor();
  await shot('component-selected');
  await button('Open Button in UI Kit').click();
  await kitHeading('Button').waitFor();
  const specimen = page.locator('.resolved-button.alma-button--sm');
  await specimen.waitFor();
  assert.deepEqual(await padding(specimen), [block, inline, block, heightBefore]);
  await choose('InsetInlineStart', 'default');
  assert.deepEqual(await padding(specimen), [inline, inline, block, heightBefore]);
  await choose('InsetInlineEnd', 'insetVertical');
  assert.deepEqual(await padding(specimen), [inline, block, block, heightBefore]);
  assert.equal(await button('UI Kit').getAttribute('aria-pressed'), 'true');
  assert.match(await platform.innerText(), /\bhmi\b/i);
  const current = page.locator('[data-catalog-id=button][aria-current=page]');
  await current.waitFor();
  assert.ok(await current.evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  }), 'The selected component is visible in the catalog');
  await panel.waitFor();
  await shot('component-theme');
  const rows = panel.locator('[data-state-row]');
  await rows.nth(5).waitFor();
  assert.equal(await rows.count(), 6);
  await page.locator('.resolved-button').first().hover();
  await panel.locator('[data-state-row=hover][aria-current=true]').waitFor();
  await choose('Treatment', 'subtle');
  await panel.locator('[data-workspace-token*="/treatment/subtle/"]').first().waitFor();
  await tab('State pattern');
  await panel.getByText('Interactive state pattern · Subtle', { exact: true }).waitFor();
  await shot('component-pattern');
  await tab('Geometry');
  const height = panel.locator('[data-linked-token$="/height"]').first();
  await choose('Size', 'sm');
  await panel.locator('[data-linked-token$="/size/sm/height"]').waitFor();
  const small = await height.innerText();
  await choose('Size', 'lg');
  await panel.locator('[data-linked-token$="/size/lg/height"]').waitFor();
  assert.notEqual(await height.innerText(), small);
  await shot('component-geometry');
  await height.click();
  await page.getByRole('heading', { name: 'Geometry', exact: true }).waitFor();
  await button('Previous page').click();
  await page.locator('[data-catalog-id=button][aria-current=page]').waitFor();
  await tab('Code');
  await panel.getByText('components/actions/button/Button.vue', { exact: true }).waitFor();
  await tab('Theme');
  await page.locator('[data-catalog-id=field]').first().click();
  await panel.locator('[data-linked-token="theme/default/archetypes/text/primary/foreground"]').waitFor();
  assert.equal(await rows.count(), 0);
  await tab('Geometry');
  await panel.locator('[data-linked-token="spacing/6"]').waitFor();
  await shot('component-field');
  await tab('Theme');
  await page.locator('[data-catalog-id=button]').first().click();
  await panel.locator('.surface-link').click();
  await page.getByRole('heading', { name: 'Themes', exact: true }).waitFor();
  await page.locator('[data-workspace-token*="/treatment/subtle/"]').first().waitFor();
  // A component is an Editor destination, including when opened from other sections.
  await page.keyboard.press('Control+k');
  const search = page.locator('.workspace-command-palette input');
  await search.fill('UIKit Button');
  await search.press('Enter');
  await current.waitFor();
  assert.equal(await button('Editor').getAttribute('aria-current'), 'page');
  assert.equal(await button('UI Kit').getAttribute('aria-pressed'), 'true');
  await current.press('ArrowDown');
  await page.locator('[data-catalog-id=buttonGroup][aria-current=page]').waitFor();
  await button('Previous page').click();
  await current.waitFor();
  await button('Next page').click();
  await page.locator('[data-catalog-id=buttonGroup][aria-current=page]').waitFor();
  await button('All components').click();
  const filter = page.getByLabel('Search editor', { exact: true });
  await filter.fill('button');
  const tile = frame.locator('.component-preview-tile[data-component-id=button]');
  await tile.waitFor();
  await shot('kit-overview');
  await tile.getByRole('button', { name: 'Open Button', exact: true }).press('Enter');
  await current.waitFor();
  await page.getByRole('tab', { name: 'API', exact: true }).click();
  await page.getByRole('tab', { name: 'Setup', exact: true }).click();
  await button('Previous page').click();
  assert.equal(await filter.inputValue(), 'button');
  await tile.getByRole('button', { name: 'Add Button to Product DS' }).click();
  await frame.locator('article[data-selected=true][data-component-id=button]').waitFor();
  assert.equal(await button('Product DS').getAttribute('aria-pressed'), 'true');
  const inserted = await frame.locator('article[data-selected=true]').getAttribute('data-set-id');
  await button('Undo').click();
  await frame.locator(`article[data-set-id="${inserted}"]`).waitFor({ state: 'detached' });
  await button('UI Kit').click();
  await current.waitFor();
  await page.emulateMedia({ colorScheme: 'dark' });
  await shot('dark-kit-component');
  for (const width of [768, 360]) {
    await page.setViewportSize({ width, height: 844 });
    await button('Parameters').waitFor();
    assert.ok(await page.locator('.system-preview-view').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await shot('kit-' + width);
    await button('Parameters').click();
    await panel.waitFor();
    await button('Close preview').click();
  }
  await picker.fill('Field');
  await page.getByRole('option', { name: 'Field', exact: true }).click();
  await kitHeading('Field').waitFor();
  await button('All components').click();
  await tile.waitFor();
  await shot('kit-overview-360');
  await page.evaluate(() => {
    localStorage.setItem('alma.workspace.section.v2', 'components');
    localStorage.setItem('alma.components.v1', JSON.stringify({ id: 'field' }));
  });
  await page.reload();
  await kitHeading('Field').waitFor();
  await page.frameLocator('.workbench-demo-frame').getByRole('textbox', { name: 'Collection name' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('alma.workspace.section.v2')), 'preview');
  assert.deepEqual(errors, []);
  console.log('Linked theme, state pattern, geometry, navigation and component source passed.');
} catch (error) {
  await shot('component-failure');
  console.error(errors, await panel.allInnerTexts());
  throw error;
} finally {
  await browser.close();
  await server?.close();
}
