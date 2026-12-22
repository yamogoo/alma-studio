import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const origin = process.env.BUILDER_URL ?? server.resolvedUrls.local[0];
const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('request', request => {
  if (request.method() === 'POST') errors.push('Unexpected POST ' + request.url());
});

async function checkWorkspace() {
  const header = page.locator('.workspace-header');
  await header.getByLabel('Open settings').waitFor();
  assert.equal(await header.getByText(/^Projects/).count(), 0);
  assert.equal(await page.locator('.workspace-app > footer').count(), 0);
  const bottom = await page.locator('.workspace-header + div').evaluate(el => el.getBoundingClientRect().bottom);
  assert.equal(bottom, page.viewportSize().height);
}

const projectsUrl = new URL('?projects', origin).href;
try {
  await page.goto(origin);
  await checkWorkspace();
  await page.getByRole('button', { name: 'Validation', exact: true }).click();
  await page.getByRole('button', { name: 'Auto-fix errors' }).waitFor();
  await page.getByRole('button', { name: /^Diagnostics ·/ }).click();
  await page.getByRole('dialog', { name: 'Diagnostics' }).waitFor();
  await page.keyboard.press('Escape');
  await page.goto(projectsUrl);
  await page.getByLabel('Project name').fill('Ocean');
  await page.getByText('Create project', { exact: true }).click();
  await checkWorkspace();

  const stale = await context.newPage();
  await stale.goto(page.url());
  await stale.getByLabel('Open settings').click();
  await stale.getByRole('dialog').getByRole('button', {name:'Output',exact:true}).click();
  const option = 'Include axis names in token paths';
  await page.getByLabel('Open settings').click();
  await page.getByRole('dialog').getByRole('button', {name:'Output',exact:true}).click();
  await page.getByText(option).click();
  await page.getByRole('dialog').getByRole('button', {name:'Apply',exact:true}).click();
  await page.getByText('Project saved', { exact: true }).waitFor({ state: 'attached' });
  await page.goto(projectsUrl);
  await page.getByRole('link', { name: /Ocean/ }).waitFor();
  await stale.getByText(option).click();
  await stale.getByRole('dialog').getByRole('button', {name:'Apply',exact:true}).click();
  await stale.getByText(/Project changed in another tab/).waitFor();
  await stale.close();

  await page.getByRole('link', { name: /Ocean/ }).click();
  await page.getByLabel('Open settings').click();
  await page.getByRole('dialog').getByRole('button', {name:'Output',exact:true}).click();
  assert.equal(await page.getByRole('checkbox', { name: option }).isChecked(), false);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const themes = page.getByRole('group', { name: 'Themes to export' });
  await themes.getByText('AlmaFrost', { exact: true }).click();
  await page.getByText('Project saved', { exact: true }).waitFor({ state: 'attached' });
  await page.goto(projectsUrl);
  await page.getByRole('link', { name: /Ocean/ }).click();
  await themes.waitFor();
  assert.equal(await themes.getByRole('checkbox', { name: 'AlmaFrost' }).isChecked(), false);
  const [archive] = await Promise.all([
    page.waitForEvent('download', { timeout: 90000 }),
    page.getByRole('button', { name: 'Download ZIP' }).click(),
  ]);
  assert.equal(archive.suggestedFilename(), 'alma-dtcg.zip');
  assert.equal(await archive.failure(), null);
  assert.deepEqual(errors, []);
  console.log('Browser draft, projects, autosave, stale writes and export preferences passed.', origin);
} catch (error) {
  console.error(page.url(), errors, (await page.locator('body').innerText()).slice(-550));
  throw error;
} finally {
  await browser.close();
  await server?.close();
}
