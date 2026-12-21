import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({preview:{host:'127.0.0.1',port:0}});
const browser = await chromium.launch();
const page = await browser.newPage({viewport:{width:1500,height:960}, colorScheme:'light'});
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const button = name => page.getByRole('button', {name, exact:true});
const sidebar = page.getByRole('navigation', {name:'Primary navigation'});
const nav = name => sidebar.getByRole('button', {name, exact:true}).first().click();
const paint = element => element.evaluate(el => getComputedStyle(el).backgroundImage);
async function choose(label, name) {
  await page.getByRole('group',{name:label,exact:true}).locator('[data-part=trigger]').first().click();
  await page.getByRole('option',{name,exact:true}).click();
}
page.setDefaultTimeout(15000);
try {
  await page.goto(process.env.BUILDER_URL ?? server.resolvedUrls.local[0]);
  await nav('gradients');
  await button('Add gradient').click();
  await page.getByRole('textbox',{name:'Gradient name',exact:true}).fill('Aurora');
  await page.keyboard.press('Tab');
  await button('Add layer').click();
  await button('Add stop').first().click();
  const gradient = page.locator('.gradient-preview');
  assert.match(await paint(gradient), /radial-gradient.*linear-gradient/);
  await button('Move down').first().click();
  assert.match(await paint(gradient), /linear-gradient.*radial-gradient/);
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/gradients.png'});
  await nav('Assets');
  await nav('Patterns');
  await page.locator('.asset-library input[type=file]').setInputFiles({
    name:'dots.svg',mimeType:'image/svg+xml',
    buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" height="12" width="12"><circle cx="6" cy="6" r="3" fill="purple"/></svg>'),
  });
  await page.getByRole('img',{name:'dots.svg'}).waitFor();
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/assets.png'});
  await nav('BrandShapes');
  assert.equal(await page.locator('.asset-preview').count(),0);
  await nav('default');
  await choose('Gradient background','Aurora');
  await choose('Image background','Patterns / dots.svg');
  const sample = page.locator('[data-state-row=default] .surface-state-button').first();
  assert.match(await paint(sample), /linear-gradient.*radial-gradient.*data:image/);
  assert.match(await paint(page.locator('.appearance-surface-input').first()), /data:image/);
  await page.locator('[data-state-row=default] .surface-contrast-status').filter({hasText:'NOT CHECKED'}).first().waitFor();
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/surface.png'});
  await nav('gradients');
  assert.equal(await button('Delete gradient').isDisabled(),true);
  await nav('Assets');
  await nav('Patterns');
  assert.equal(await button('Delete').isDisabled(),true);
  await page.waitForTimeout(1300);
  await page.reload();
  await nav('default');
  assert.match(await paint(sample), /linear-gradient.*data:image/);
  await page.locator('[aria-label="Default token editor"][data-part=trigger]').click();
  await page.getByRole('option',{name:'Component appearance',exact:true}).click();
  await choose('Image background','None');
  assert.doesNotMatch(await paint(page.locator('.background-sample')), /data:image/);
  await choose('Image background','Inherit Surface');
  assert.match(await paint(page.locator('.background-sample')), /data:image/);
  await nav('Editor');
  const frame = page.frameLocator('iframe.system-preview-frame');
  const solid = frame.locator('button[data-button-treatment=solid]').first();
  await solid.waitFor({timeout:60000});
  await page.locator('.pending').waitFor({state:'hidden',timeout:60000});
  assert.match(await paint(solid), /linear-gradient.*radial-gradient.*data:image/);
  await solid.hover();
  assert.match(await paint(solid), /linear-gradient.*data:image/);
  assert.deepEqual(errors, []);
  console.log('Gradient layers, asset upload, references, persistence and the Vue preview passed.');
} catch (e) {
  console.error(errors, (await page.locator('body').innerText()).slice(0,1200));
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/error.png'});
  throw e;
} finally {
  await browser.close();
  await server?.close();
}
