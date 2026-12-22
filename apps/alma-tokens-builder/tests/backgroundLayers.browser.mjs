import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
  if (server) {
    await page.exposeFunction('recordViolation', directive => errors.push('CSP: ' + directive));
    await page.addInitScript(() => document.addEventListener('securitypolicyviolation', event => {
      window.recordViolation(event.effectiveDirective);
    }));
  }
  const response = await page.goto(process.env.BUILDER_URL ?? server.resolvedUrls.local[0]);
  if (server) {
    const policy = response.headers()['content-security-policy-report-only'];
    assert.match(policy, /script-src 'self';/);
    assert.match(policy, /frame-ancestors 'self';/);
    const headers = await readFile(new URL('../dist/_headers', import.meta.url), 'utf8');
    assert.ok(headers.includes('Content-Security-Policy-Report-Only: ' + policy + '\n'));
  }
  await nav('default');
  await button('Gradient Surface').click();
  await button('Meadow').click();
  await page.locator('[data-gradient-state=hover]').waitFor();
  assert.equal(await page.locator('[data-gradient-state]').count(), 6);
  await button('Add gradient').click();
  await page.getByRole('textbox',{name:'Gradient name',exact:true}).fill('Aurora');
  await page.keyboard.press('Tab');
  const library = page.locator('.gradient-library');
  const field = name => library.getByRole('textbox', {name, exact:true});
  async function change(name, value) {
    await field(name).fill(value);
    await field(name).press('Tab');
  }
  await button('Apply Meadow to layer').click();
  assert.equal(await field('Angle').inputValue(), '90');
  const track = library.locator('.track');
  const bounds = await track.boundingBox();
  await track.click({ position:{x:bounds.width / 4, y:10} });
  assert.equal(await library.locator('[data-stop]').count(), 4);
  const handle = library.locator('[data-stop="1"]');
  await handle.hover();
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * .36, bounds.y + 12, {steps:5});
  await page.mouse.up();
  assert.ok(Math.abs(Number(await handle.getAttribute('aria-valuenow')) - 36) < .3);
  await handle.press('End');
  assert.equal(await library.locator('[data-stop].active').getAttribute('aria-valuenow'), '100');
  await library.locator('[data-stop].active').press('Delete');
  assert.equal(await library.locator('[data-stop]').count(), 3);
  await button('Select stop 1').click();
  await button('Stop color role').click();
  await page.locator('[data-reference-path="info/500"]').first().click();
  assert.equal(await library.locator('.stop-role').first().innerText(), 'info/500');
  await change('Stop opacity', '60');
  await button('Add layer').click();
  await button('Add stop').first().click();
  const gradient = page.locator('.gradient-preview');
  assert.match(await paint(gradient), /radial-gradient.*linear-gradient/);
  await change('Layer opacity', '40');
  assert.match(await paint(gradient), /radial-gradient.*0\.4\).*linear-gradient.*0\.6\)/);
  await button('Hide layer 1').click();
  assert.doesNotMatch(await paint(gradient), /radial-gradient/);
  await button('Show layer 1').click();
  await library.getByRole('button', {name:'Duplicate',exact:true}).click();
  await button('Apply Ember to layer').click();
  assert.match(await paint(gradient), /linear-gradient.*radial-gradient.*linear-gradient/);
  await button('Remove layer').click();
  await button('Move down').first().click();
  assert.match(await paint(gradient), /linear-gradient.*radial-gradient/);
  await button('Idle loop · Off').click();
  await change('Idle duration', '2400');
  assert.equal(await gradient.evaluate(el => getComputedStyle(el).animationDuration), '2.4s');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await gradient.evaluate(el => getComputedStyle(el).animationName), 'none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  const switchState = value => library.getByRole('radiogroup',{name:'Gradient state'}).getByText(value,{exact:true}).click();
  await switchState('Hover');
  await change('Position X', '90');
  await change('Transition duration', '320');
  await button('Customize layers').click();
  await button('Apply Orbit to layer').click();
  assert.doesNotMatch(await paint(gradient), /linear-gradient/);
  assert.doesNotMatch(await paint(page.locator('[data-gradient-state=hover]')), /linear-gradient/);
  await switchState('Default');
  assert.match(await paint(gradient), /linear-gradient.*radial-gradient/);
  const live = button('Try gradient');
  await live.hover();
  await page.waitForTimeout(450);
  assert.match(await live.evaluate(el => getComputedStyle(el).backgroundPosition), /^90%/);
  assert.doesNotMatch(await paint(live), /linear-gradient/);
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/gradients.png'});
  await nav('Assets');
  await nav('Patterns');
  const picker = page.locator('.asset-library input[type=file]');
  const svg = size => ({
    name: 'square.svg', mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '"/>'),
  });
  await picker.setInputFiles([svg(12), svg(4097)]);
  await page.getByRole('alert').filter({ hasText: '16,777,216 pixels' }).waitFor();
  assert.equal(await page.locator('.asset-preview').count(), 0);
  await picker.setInputFiles({
    name:'dots.svg',mimeType:'image/svg+xml',
    buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" height="12" width="12"><circle cx="6" cy="6" r="3" fill="purple"/></svg>'),
  });
  await page.getByRole('img',{name:'dots.svg'}).waitFor();
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/assets.png'});
  await nav('BrandShapes');
  assert.equal(await page.locator('.asset-preview').count(),0);
  await nav('default');
  await button('Surface').first().click();
  await choose('Gradient background','Aurora');
  await choose('Image background','Patterns / dots.svg');
  const sample = page.locator('[data-state-row=default] .surface-state-button').first();
  assert.match(await paint(sample), /linear-gradient.*radial-gradient.*data:image/);
  assert.match(await paint(page.locator('.appearance-surface-input').first()), /data:image/);
  await page.locator('[data-state-row=default] .surface-contrast-status').filter({hasText:'NOT CHECKED'}).first().waitFor();
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/surface.png'});
  await nav('default');
  await button('Gradient Surface').click();
  await button('Aurora').click();
  assert.equal(await button('Delete gradient').isDisabled(),true);
  await nav('Assets');
  await nav('Patterns');
  assert.equal(await button('Delete').isDisabled(),true);
  await page.waitForTimeout(1300);
  await page.reload();
  await nav('default');
  await button('Gradient Surface').click();
  await button('Aurora').click();
  assert.match(await paint(gradient), /linear-gradient.*0\.6\).*radial-gradient.*0\.4\)/);
  await nav('default');
  await button('Surface').first().click();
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
  assert.equal(await solid.evaluate(el => getComputedStyle(el).animationName), 'alma-gradient-idle');
  await solid.hover();
  await page.waitForTimeout(450);
  assert.doesNotMatch(await paint(solid), /linear-gradient/);
  assert.match(await paint(solid), /radial-gradient.*data:image/);
  assert.match(await solid.evaluate(el => getComputedStyle(el).backgroundPosition), /^90%/);
  assert.equal(await solid.evaluate(el => getComputedStyle(el).transitionDuration), '0.32s');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.mouse.move(0, 0);
  assert.equal(await solid.evaluate(el => getComputedStyle(el).animationName), 'none');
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
