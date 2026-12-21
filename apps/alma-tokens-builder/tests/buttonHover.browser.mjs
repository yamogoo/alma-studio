import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 960 } });
  await page.goto(process.env.BUILDER_URL ?? server.resolvedUrls.local[0]);

  const samples = page.locator('.appearance-palette-sample.is-surface');
  const sample = samples.first();
  const leave = () => page.mouse.move(10, 10);
  const color = (control, property = 'backgroundColor') => control.evaluate(async (element, property) => {
    await Promise.all(element.getAnimations().map(animation => animation.finished));
    return getComputedStyle(element)[property];
  }, property);
  const initial = await color(sample);
  const fields = page.locator('.appearance-surface-input');
  assert.equal(await fields.count(), await samples.count());
  const neutral = samples.filter({ hasText: /^Neutral$/ });
  const neutralBackground = await color(neutral);
  const neutralText = await color(neutral, 'color');
  assert.ok(await samples.evaluateAll((buttons, { neutralBackground, neutralText }) => buttons.every(button => {
    const field = button.previousElementSibling;
    if (!field?.querySelector('input')) return false;
    const left = field.getBoundingClientRect(), right = button.getBoundingClientRect();
    return left.right < right.left && left.top === right.top && left.height === right.height
      && getComputedStyle(field).backgroundColor === neutralBackground
      && getComputedStyle(field).color === neutralText;
  }), { neutralBackground, neutralText }));
  const accent = page.locator('.appearance-surface-pair').filter({ hasText: 'Accent' });
  // The field and Button share the intent stroke. The fill has its own opacity.
  const stroke = await accent.locator('button').evaluate(el => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--alma-button-surface-border)';
    el.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  assert.equal(await color(accent.locator('.appearance-surface-input'), 'borderTopColor'), stroke);

  const field = fields.first();
  const input = field.getByRole('textbox');
  const border = await color(field, 'borderTopColor');
  await input.hover();
  assert.notEqual(await color(field, 'borderTopColor'), border);
  assert.equal(await color(sample), initial);
  await input.fill('Preview');
  await leave();
  assert.equal(await input.inputValue(), 'Preview');
  assert.equal(await sample.getAttribute('data-preview-state'), 'default');
  await input.blur();
  assert.equal(await color(field), neutralBackground);

  await sample.hover();
  assert.equal(await sample.getAttribute('data-preview-state'), 'hover');
  assert.notEqual(await color(sample), initial);
  await sample.click();
  await leave();
  assert.equal(await sample.getAttribute('data-preview-state'), 'default');
  assert.equal(await color(sample), initial);

  await page.getByText('Setup', { exact: true }).first().click();
  await page.locator('[data-state-row="hover"] .surface-state-button').first().click();
  await leave();
  await sample.waitFor();
  assert.ok(await samples.evaluateAll(buttons => buttons.every(button => button.dataset.previewState === 'default')));

  await page.locator('[data-state-row="disabled"] .surface-state-cell').first().click({ position: { x: 1, y: 1 } });
  assert.ok(await input.isDisabled());
  assert.ok(await sample.isDisabled());
  assert.equal(await color(field), await color(neutral));

  // Compare displayed sRGB values. The matrix, resolver and CSS profile can
  // serialize the very same color as rgba(), oklab() or relative oklch().
  const surface = element => element.evaluate(async el => {
    await Promise.allSettled(el.getAnimations().map(animation => animation.finished));
    const style = getComputedStyle(el);
    const ctx = document.createElement('canvas').getContext('2d');
    const rgba = value => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data);
    };
    const border = document.createElement('span');
    border.style.color = 'var(--alma-button-surface-border)';
    el.append(border);
    const stroke = rgba(getComputedStyle(border).color);
    border.remove();
    return { background: rgba(style.backgroundColor), text: rgba(style.color), stroke, opacity: style.opacity };
  });
  const intent = page.getByLabel('State matrix intent', { exact: true }).first();
  await intent.locator('[data-part=trigger]').click();
  await page.getByRole('option', { name: 'Accent', exact: true }).first().click();
  const matrix = state => page.locator('[data-state-row="' + state + '"] .surface-state-button[data-button-intent=accent][data-button-prominence=low]').first();
  const expected = {};
  for (const state of ['default', 'hover', 'pressed', 'focused']) expected[state] = await surface(matrix(state));

  await page.getByRole('button', { name: 'Editor', exact: true }).click();
  await page.getByRole('button', { name: 'UI Kit', exact: true }).click();
  const frame = page.frameLocator('iframe.system-preview-frame');
  await page.getByRole('heading', { name: 'UI Kit / Button' }).waitFor();
  const button = page.locator('.resolved-button').first();
  const state = () => page.locator('.component-specimen[data-component="button"]').getAttribute('data-state');
  assert.deepEqual(await surface(button), expected.default);
  await button.hover();
  assert.equal(await state(), 'hover');
  assert.deepEqual(await surface(button), expected.hover);
  const box = await button.boundingBox();
  await page.mouse.move(box.x - 12, box.y + box.height / 2);
  assert.equal(await state(), 'default');
  await button.click();
  await leave();
  assert.equal(await state(), 'default');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await state(), 'focused');
  assert.deepEqual(await surface(button), expected.focused);
  const positions = control => control.evaluate(el => [el, ...el.children].map(node => {
    const { x, y, width, height } = node.getBoundingClientRect();
    return { x, y, width, height };
  }));
  const focusedPositions = await positions(button);
  await page.keyboard.down('Space');
  assert.equal(await state(), 'pressed');
  assert.deepEqual(await surface(button), expected.pressed);
  assert.deepEqual(await positions(button), focusedPositions, 'Space keeps Button and its contents stationary');
  await page.keyboard.up('Space');
  assert.equal(await state(), 'focused');
  await page.keyboard.press('Tab');
  assert.equal(await state(), 'default');

  const geometry = el => {
    const style = getComputedStyle(el);
    return [style.height, style.paddingInlineStart, style.paddingBlockStart, style.gap,
      style.borderRadius, style.fontSize, style.fontWeight, style.lineHeight];
  };
  const sizes = ['sm', 'md', 'lg', 'xl'];
  const specimens = [];
  for (const size of sizes) {
    await page.getByLabel('Button Size', { exact: true }).first().locator('[data-part=trigger]').click();
    await page.getByRole('option', { name: size, exact: true }).first().click();
    await page.locator('.resolved-button.alma-button--' + size).first().waitFor();
    const metrics = await button.evaluate(geometry);
    assert.equal(metrics[1], metrics[2], 'Equal Button padding at ' + size);
    specimens.push(metrics);
  }

  await page.locator('[data-catalog-id="icon"]').first().click();
  const glyph = page.locator('.component-specimen .resolved-icon svg');
  const iconSizes = new Map();
  for (const name of ['sm', 'md', 'lg']) {
    await page.getByRole('combobox', { name: 'Icon Size' }).click();
    await page.getByRole('option', { name, exact: true }).click();
    iconSizes.set(name, await glyph.evaluate(el => getComputedStyle(el).width));
  }
  assert.equal(new Set(iconSizes.values()).size, 3);
  await page.getByRole('button', { name: 'Reset specimen' }).click();
  assert.equal(await glyph.evaluate(el => getComputedStyle(el).width), iconSizes.get('md'));
  await page.getByRole('button', { name: 'Product DS', exact: true }).click();
  const mode = page.getByRole('group', { name: 'Canvas mode' });
  const id = await frame.locator('article[data-selected=true]').getAttribute('data-set-id');
  await mode.getByRole('button', { name: 'Interact' }).click();
  await frame.locator('.product-canvas[data-mode=interactive]').waitFor();
  const primary = frame.locator('article[data-set-id="' + id + '"] button[data-button-intent=accent]').nth(2);
  await primary.waitFor();
  await leave();
  assert.equal(await primary.getAttribute('data-button-state'), null);
  assert.deepEqual(await surface(primary), expected.default);
  await primary.hover();
  assert.deepEqual(await surface(primary), expected.hover);
  const hoverPositions = await positions(primary);
  await page.mouse.down();
  assert.deepEqual(await surface(primary), expected.pressed);
  assert.deepEqual(await positions(primary), hoverPositions, 'Pointer press keeps Button and its contents stationary');
  await page.mouse.up();
  await leave();
  await primary.press('Tab');
  await page.keyboard.press('Shift+Tab');
  assert.deepEqual(await surface(primary), expected.focused);
  await mode.getByRole('button', { name: 'Edit' }).click();
  await frame.locator('.product-canvas[data-mode=edit]').waitFor();
  await page.getByRole('button', { name: 'xl', exact: true }).click();
  for (const [index, size] of sizes.entries()) {
    const example = frame.locator('article[data-selected=true] button.alma-button--' + size);
    assert.deepEqual(await example.evaluate(geometry), specimens[index], 'Button ' + size);
  }
  await page.getByRole('navigation', { name: 'Product sheets' }).getByRole('button', { name: 'Data display' }).click();
  for (const [size, width] of iconSizes) {
    const sample = frame.locator('article [data-component=icon] svg[data-size="' + size + '"]').first();
    assert.deepEqual(await sample.evaluate(el => [getComputedStyle(el).width, getComputedStyle(el).height]), [width, width]);
  }
  console.log('Theme, UI Kit and live Product DS surfaces and sizes match.');
} finally {
  await browser.close();
  await server?.close();
}
