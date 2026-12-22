import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';

const server = await preview({preview:{host:'127.0.0.1',port:0}});
const browser = await chromium.launch();
const page = await browser.newPage({viewport:{width:1680,height:1040},colorScheme:'light'});
page.setDefaultTimeout(7500);
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const button=(name,root=page)=>root.getByRole('button',{name,exact:true});
const nav=name=>button(name,page.getByRole('navigation',{name:'Primary navigation'})).first().click();
const owner=name=>button(name,page.getByRole('navigation',{name:'Appearance archetypes'})).click();
const mode=async name=>{
  await page.locator('.appearance-mode-select [data-part=trigger]').click();
  await page.getByRole('option',{name,exact:true}).click();
};
const shot=async name=>{if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png',animations:'disabled'});};
async function choose(field,name){
  const trigger=field.locator('[data-part=trigger]').first();
  await trigger.click();
  const list=await trigger.getAttribute('aria-controls');
  await page.locator(`[id="${list}"]`).getByRole('option').filter({hasText:name}).first().click();
}
try{
  await page.goto(server.resolvedUrls.local[0]);
  await nav('default');
  await owner('Effects');
  const library=page.getByRole('region',{name:'Meta effects'});
  await library.getByLabel('Effect name',{exact:true}).fill('Floating');
  await button('Add effect',library).click();
  const blur=library.getByLabel('Floating light blur',{exact:true});
  await blur.fill('21');
  await blur.blur();
  for(const [type,name] of [['Glow','Beacon'],['Blur','Frost']]){
    await library.locator('[data-part=trigger][aria-label="Effect type"]').click();
    await page.getByRole('option',{name:type,exact:true}).click();
    await library.getByLabel('Effect name',{exact:true}).fill(name);
    await button('Add effect',library).click();
    await mode('Dark');
    await library.getByLabel(name+' dark blur',{exact:true}).waitFor();
    assert.equal(await library.getByLabel(name+' light blur',{exact:true}).count(),0);
    await mode('Light');
  }
  await shot('effects');
  await owner('Elevation');
  const elevation=page.locator('[data-workspace-token$="/elevation/low/effect"]');
  await choose(elevation,'Floating');
  assert.match(await page.locator('.surface-state-list .elevation-sample').first().evaluate(el=>getComputedStyle(el).boxShadow),/21px/);
  await owner('Surface');
  await button('Add Effect').click();
  const hover=page.locator('[data-state-row=hover]');
  await choose(hover.locator('[data-workspace-token$="/effect"]'),'Floating');
  assert.match(await hover.locator('.surface-state-button').evaluate(el=>getComputedStyle(el).boxShadow),/21px/);
  await shot('surfaceEffects');
  await button('Remove Effect').click();
  assert.equal(await hover.locator('[role=cell]').count(),3);
  await nav('extends');
  await button('Custom roles').click();
  await button('Add role').click();
  const card=page.locator('.extended-role-card').first();
  const samples=card.locator('.role-sample');
  assert.deepEqual(await samples.allTextContents(),['']);
  assert.equal(await page.locator('.extended-preview-surface').first().textContent(),'');
  for(const name of ['Foreground','Effect']){
    await button('Add channel',card).click();
    await page.getByRole('menuitem',{name,exact:true}).click();
  }
  assert.deepEqual(await samples.allTextContents(),['Light']);
  await button('Add Border',card).click();
  assert.equal(await card.locator('[role=cell]').count(),4);
  await choose(card.locator('[data-workspace-token$="/effect"]').first(),'Floating');
  await card.getByText('Interactive',{exact:true}).click();
  await card.locator('[data-state-row=hover]').waitFor();
  assert.equal(await card.locator('[role=cell]').count(),24);
  await shot('customEffects');
  await mode('Dark');
  await choose(card.locator('[data-state-row=default] [data-workspace-token*="/effect/"]'),'Frost');
  assert.match(await samples.first().evaluate(el=>getComputedStyle(el).filter),/blur/);
  await mode('Light');
  assert.match(await samples.first().evaluate(el=>getComputedStyle(el).boxShadow),/21px/);
  const state=card.locator('[data-state-row=hover]');
  await state.locator('.token-value-trigger').first().click();
  await page.locator('.token-picker input').first().fill('danger/500');
  await page.locator('[data-reference-path="danger/500"]').click();
  await state.locator('.token-value-trigger').first().getByText('danger/500',{exact:true}).waitFor();
  await button('Add nested role',card).click();
  await page.locator('.extended-role-card').nth(1).locator('[data-state-row=hover]').getByText('danger/500',{exact:true}).first().waitFor();
  await button('Remove Effect',card).click();
  assert.equal(await card.locator('[role=cell]').count(),18);
  await button('Remove Foreground',card).click();
  assert.deepEqual(await samples.allTextContents(),Array(6).fill(''));
  assert.equal((await page.locator('.extended-preview-button').first().innerText()).trim(),'');
  await shot('unpaired');
  assert.deepEqual(errors,[]);
} catch(e) {
  console.error(errors);
  await shot('effectsFailure');
  throw e;
} finally {await browser.close();server.httpServer.close();}
