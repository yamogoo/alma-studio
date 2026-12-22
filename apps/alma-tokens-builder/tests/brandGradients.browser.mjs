import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1620, height: 960 }, colorScheme: 'light' });
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const button = (name, root = page) => root.getByRole('button', { name, exact: true });
const nav = page.getByRole('navigation', { name: 'Appearance archetypes' });
const owner = name => button(name, nav).click();
const library = page.locator('.gradient-library');
const card = page.locator('[data-gradient-key="northern-lights"]');
const paint = locator => locator.evaluate(el => getComputedStyle(el).backgroundImage);
const choose = async (label, value) => {
  await page.locator('[data-part=trigger][aria-label="' + label + '"]').click();
  await page.getByRole('option', { name: value, exact: true }).click();
};
const shot = async name => {
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png', animations: 'disabled' });
};
try {
  await page.goto(server.resolvedUrls.local[0]);
  await owner('Accessibility');
  const focus = page.locator('.surface-state-specimen').filter({ hasText: 'Focus Ring' });
  assert.equal(await paint(focus), 'none');
  assert.equal(await paint(page.locator('.theme-appearance-preview')), 'none');
  await shot('focus-ring');
  await owner('Gradients');
  await page.getByRole('heading', { name: 'Brand Gradients' }).waitFor();
  await page.locator('[data-gradient-key=meadow]').waitFor();
  await page.getByRole('textbox', { name: 'New gradient name' }).fill('Northern Lights');
  await button('Add gradient', library).click();
  await card.getByText('Northern Lights').waitFor();
  await button('Add layer', library).click();
  const image = await paint(card.locator('.key-color-swatch span'));
  assert.match(image, /radial-gradient.*linear-gradient/);
  assert.equal(await paint(library.locator('.gradient-preview')), image);
  await shot('brand-gradients');
  const tabs = page.locator('.context-preview__tabs');
  await tabs.getByText('Code', { exact: true }).click();
  await page.locator('.theme-preview-code').filter({ hasText: '--alma-gradient-northern-lights' }).waitFor();
  await tabs.getByText('Preview', { exact: true }).click();
  await button('Edit states').click();
  await page.locator('[data-gradient-state=hover]').waitFor();
  assert.equal(await button('Northern Lights', library).getAttribute('aria-pressed'), 'true');
  await owner('Surface');
  await choose('Gradient background', 'Northern Lights');
  assert.equal(await paint(page.locator('.background-sample')), image);
  await choose('Default token editor', 'Brand Gradients');
  await card.waitFor();
  assert.equal(await button('Delete gradient', library).isDisabled(), true);
  await choose('Default token editor', 'Archetypes');
  await page.locator('.surface-state-list').waitFor();
  await page.waitForTimeout(1500);
  await page.reload();
  await owner('Gradients');
  assert.equal(await paint(card.locator('.key-color-swatch span')), image);
  await owner('Surface');
  assert.equal(await paint(page.locator('.background-sample')), image);
  assert.deepEqual(errors, []);
} catch (error) {
  console.log(errors);
  await shot('gradient-failure');
  throw error;
} finally {
  await browser.close();
  await server.close();
}
