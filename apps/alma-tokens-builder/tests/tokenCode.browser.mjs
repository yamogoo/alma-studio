import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const origin = process.env.BUILDER_URL ?? server.resolvedUrls.local[0];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const button = name => page.getByRole('button', { name, exact: true });
const editor = page.getByRole('region', { name: 'Token code editor' });
const frame = page.frameLocator('iframe.system-preview-frame');
const hover = frame.locator('td[data-state=Hover] button').first();
const line = path => editor.locator('.cm-line').filter({ hasText: path });
const press = key => page.keyboard.press(key);
const color = async () => {
  await page.locator('.pending').waitFor({ state: 'hidden' });
  return hover.evaluate(async element => {
    // Read the final authored color after the recipe's real transition.
    await Promise.allSettled(element.getAnimations().filter(animation=>animation instanceof CSSTransition)
      .map(animation=>animation.finished));
    return getComputedStyle(element).backgroundColor;
  });
};
const capture = async name => {
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/alma-code-' + name + '.png', animations: 'disabled' });
};

try {
  await page.goto(origin);
  await button('Editor').click();
  await button('Token code').waitFor();
  assert.equal(await editor.count(), 0);
  await button('Token code').click();
  const row = line('solid/background/hover');
  await row.waitFor();
  assert.match(await row.innerText(), /= 1$/);
  await button('State matrices').click();
  await hover.waitFor();
  const initial = await color();
  await capture('matrices');
  await row.click();
  await press('End');
  await press('Backspace');
  await page.keyboard.type('x');
  await editor.getByText(/Line 4 .*whole tone/).waitFor();
  assert.equal(await button('Apply').isDisabled(), true);
  assert.equal(await color(), initial);
  await button('Revert').click();

  await row.click();
  await press('Alt+ArrowUp');
  assert.match(await row.innerText(), /= 2$/);
  const edited = await color();
  assert.notEqual(edited, initial);
  assert.equal(await button('Undo').isDisabled(), true);
  await press('Escape');
  await editor.waitFor({ state: 'hidden' });
  assert.equal(await color(), initial);
  await button('Token code').click();
  await row.waitFor();
  assert.match(await row.innerText(), /= 2$/);
  await row.click();
  await press('ControlOrMeta+Enter');
  assert.equal(await button('Apply').isDisabled(), true);
  assert.equal(await color(), edited);
  await button('Undo').click();
  assert.equal(await color(), initial);
  assert.match(await row.innerText(), /= 1$/);
  await button('Redo').click();
  assert.equal(await color(), edited);
  assert.match(await row.innerText(), /= 2$/);

  await line('solid/strategy').click();
  await press('End');
  await press('Control+Space');
  await editor.getByRole('option', { name: 'alpha-overlay' }).waitFor();
  await press('Escape');
  await editor.getByLabel('Jump to token group').selectOption({ label: 'Solid · Opacity' });
  const root = line('solid/opacity/root/hover');
  await root.click();
  await press('End');
  for (let i=0;i<3;i++) await press('Backspace');
  await page.keyboard.type('40');
  await color();
  assert.equal(await hover.evaluate(element=>getComputedStyle(element).opacity),'0.4');
  await button('Revert').click();
  await color();
  assert.equal(await hover.evaluate(element=>getComputedStyle(element).opacity),'1');
  await editor.getByLabel('Jump to token group').selectOption({ label: 'Spacing' });
  await line('spacing/4').waitFor();
  await button('Expand token editor').click();
  await capture('spacing');
  await button('Restore split view').click();
  await button('UI Kit').click();
  await editor.waitFor({ state: 'hidden' });
  await button('All components').click();
  await editor.waitFor();
  await button('Product DS').click();
  await frame.locator('.product-canvas').waitFor();
  await capture('desktop');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(250);
  await capture('dark');
  for (const width of [768, 360]) {
    await page.setViewportSize({ width, height: 820 });
    await page.waitForTimeout(250);
    await capture(width);
    assert.ok(await editor.evaluate(el => el.scrollWidth <= el.clientWidth));
  }
  await button('Close token editor').click();
  await editor.waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
  console.log('Token code preview, validation, history, completion and responsive layout passed.');
} finally {
  await browser.close();
  server?.httpServer.close();
}
