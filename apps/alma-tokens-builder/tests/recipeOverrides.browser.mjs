import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1536,height:960}});
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(server.resolvedUrls.local[0]);
 const button=name=>page.getByRole('button',{name,exact:true});
 await button('Editor / UI Kit').click();
 const specimen=page.locator('.resolved-button').first();
 await specimen.waitFor();
 const radius=()=>specimen.evaluate(el=>getComputedStyle(el).borderRadius);
 await page.waitForFunction(()=>document.adoptedStyleSheets.length>0);
 const initial=await radius();
 await page.locator('summary').filter({hasText:'Component overrides'}).click();
 await page.getByRole('combobox',{name:'Override property'}).click();
 await page.getByRole('option',{name:'root.borderRadius',exact:true}).click();
 const input = page.getByLabel('Override token',{exact:true});
 for (const path of ['sizing/3','spacing/3']) {
   await input.fill(path);
   await page.getByRole('alert').filter({hasText:'Expected a radius token'}).waitFor();
   assert.ok(await button('Apply override').isDisabled());
 }
 await button('Browse tokens').click();
 const picker = page.getByRole('dialog',{name:'Button · root.borderRadius'});
 const search = picker.getByRole('combobox');
 await search.fill('sizing/3');
 await picker.getByText('No matching radius tokens').waitFor();
 assert.equal(await picker.getByRole('option').count(),0);
 await search.fill('radius/3');
 await picker.getByRole('option').first().waitFor();
 await picker.getByRole('button',{name:'Cancel'}).click();
 await input.fill('radius/1');
 const start=Date.now();
 await button('Apply override').click();
 await page.waitForFunction(before=>getComputedStyle(document.querySelector('.resolved-button')).borderRadius!==before,initial);
 console.log('Apply to computed radius (ms)',Date.now()-start);
 assert.equal(await radius(),await specimen.evaluate(el=>getComputedStyle(el).getPropertyValue('--alma-sizing-radius-1').trim()));
 await page.locator('details').filter({hasText:'Component overrides'}).getByRole('button',{name:'Reset',exact:true}).click();
 await page.waitForFunction(before=>getComputedStyle(document.querySelector('.resolved-button')).borderRadius===before,initial);
 const state = async value => {
   await page.locator('.workbench-inspector [aria-label="Specimen state"][data-part=trigger]').click();
   await page.getByRole('listbox',{name:'Specimen state'}).getByRole('option',{name:value,exact:true}).click();
 };
 await state('focused');
 const ring = page.locator('.workbench-inspector .focus-settings');
 await ring.waitFor();
 const outline = () => specimen.evaluate(el => {
   const s = getComputedStyle(el);
   return [s.outlineWidth, s.outlineOffset, s.outlineColor];
 });
 await page.locator('.component-specimen[data-compiled] .resolved-button').waitFor();
 const original = await outline();
 for (const [name, value] of [['width','4'], ['offset','5']]) {
   const input = ring.getByRole('spinbutton',{name:'Focus ring '+name+' in pixels'});
   await input.fill(value);
   await input.press('Enter');
 }
 await ring.getByText('Auto · ' + (parseFloat(await radius()) + 5) + 'px').waitFor();
 await button('Focus ring color').click();
 const dialog = page.getByRole('dialog',{name:'Focus ring color'});
 await dialog.getByRole('combobox').fill('danger background default low solid');
 await dialog.getByRole('option',{name:'danger / solid / low / default / background',exact:true}).click();
 await dialog.getByRole('button',{name:'Apply token'}).click();
 await page.waitForFunction(before => {
   const el = document.querySelector('.component-specimen[data-compiled] .resolved-button');
   if (!el) return false;
   const s = getComputedStyle(el);
   return s.outlineColor !== before && s.outlineWidth === '4px' && s.outlineOffset === '5px';
 }, original[2]);
 assert.equal(await radius(),initial);
 for (const name of ['color','width','offset']) await button('Reset Focus ring '+name).click();
 await page.waitForFunction(before => {
   const el = document.querySelector('.component-specimen[data-compiled] .resolved-button');
   if (!el) return false;
   const s = getComputedStyle(el);
   return [s.outlineWidth,s.outlineOffset,s.outlineColor].every((v,i)=>v===before[i]);
 },original);
 await state('default');
 await ring.waitFor({state:'detached'});
 assert.deepEqual(errors,[]);
 console.log('Live Button radius, focus ring overrides and resets passed');
} finally {await browser.close();await server.close()}
