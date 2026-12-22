import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {mkdtemp,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';

const folder=await mkdtemp(join(tmpdir(),'alma-keys-'));
console.log(folder);
const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1650,height:1050},colorScheme:'light'});
page.setDefaultTimeout(13000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const button=name=>page.getByRole('button',{name,exact:true});
const tag=name=>page.getByRole('combobox',{name,exact:true});
const owner=name=>page.getByRole('navigation',{name:'Appearance archetypes'}).getByRole('button',{name,exact:true}).click();
const select=async(label,value)=>{
 await page.locator('[data-part=trigger][aria-label="'+label+'"]').first().click();
 await page.getByRole('option',{name:value,exact:true}).click();
};
const editor=name=>select('Default token editor',name);
const choose=async(field,ref)=>{
 await field.click();
 await page.locator('.token-picker input').first().fill(ref);
 await page.locator('[data-reference-path="'+ref+'"]').click();
};
const link='theme/default/meta/color/accent';
const cell=state=>page.locator('[data-state-row="'+state+'"] [data-workspace-token$="/background"]');
const path=p=>'[data-theme-path="article/'+p+'"]';
const sample=role=>'[data-sample="'+role+'"]';
const download=async(name,file)=>{
 const event=page.waitForEvent('download');
 await button(name).click();
 await (await event).saveAs(join(folder,file));
};
async function snapshot(step) {
 const section=page.locator('.scope-samples').first();
 const action=section.locator('button').first();
 const color=locator=>locator.evaluate(el=>getComputedStyle(el).backgroundColor);
 const pixels=(locator)=>locator.evaluate(el=>{
  const ctx=document.createElement('canvas').getContext('2d');
  ctx.fillStyle=getComputedStyle(el).backgroundColor;
  ctx.fillRect(0,0,1,1);
  return [...ctx.getImageData(0,0,1,1).data];
 });
 const palette=await section.evaluate(el=>Object.fromEntries(['accent-500','accent-600','accent-700','accent-800','neutral-400'].map(key=>{
  const ctx=document.createElement('canvas').getContext('2d');
  ctx.fillStyle=getComputedStyle(el).getPropertyValue('--alma-color-role-'+key);
  ctx.fillRect(0,0,1,1);
  return [key,[...ctx.getImageData(0,0,1,1).data].slice(0,3)];
 })));
 const read=async(el=action)=>{await page.waitForTimeout(250);return {css:await color(el),rgba:await pixels(el)}};
 await page.mouse.move(1,1);
 const normal=await read();
 await action.hover();
 const hover=await read();
 await page.mouse.down();
 const pressed=await read();
 await page.mouse.up();await page.mouse.move(1,1);
 const prev=await action.getAttribute('data-button-state');
 await action.evaluate(el=>el.setAttribute('data-button-state','disabled'));
 const disabled=await read();
 await action.evaluate((el,v)=>v===null?el.removeAttribute('data-button-state'):el.setAttribute('data-button-state',v),prev);
 const result={normal,hover,pressed,disabled};
 for(const role of ['indicator','highlight','reference'])result[role]=await read(section.locator(sample(role)));
 console.log(step,JSON.stringify(result));
 for(const [key,tone] of Object.entries({normal:'accent-'+step,hover:'accent-'+(step+100),pressed:'accent-'+(step+200),disabled:'neutral-400',indicator:'accent-'+step,highlight:'accent-'+step,reference:'accent-500'})){
  assert.ok(palette[tone].every((value,i)=>Math.abs(result[key].rgba[i]-value)<=3),key+' expected '+tone+' '+palette[tone]);
 }
 assert.equal(result.highlight.rgba[3],102);
 assert.equal(result.indicator.rgba[3],255);
 return result;
}
try{
 await page.goto(server.resolvedUrls.local[0]);
 await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'default',exact:true}).first().click();
 await editor('Key Colors');
 // The starter already owns Accent. Keep its existing consumers on a contrasting key
 // while the sample creates an independent Accent from the direct Surface binding.
 await page.getByLabel('New key color name',{exact:true}).fill('Focus');
 await button('Add color').click();
 await choose(button('focus light tone'),'neutral/600');
 await page.locator('.appearance-mode-select [data-part=trigger]').click();
 await page.getByRole('option',{name:'Dark',exact:true}).click();
 await choose(button('focus dark tone'),'neutral/400');
 await page.locator('.appearance-mode-select [data-part=trigger]').click();
 await page.getByRole('option',{name:'Light',exact:true}).click();
 await button('Remove accent').click();
 await page.locator('.meta-library .remove-color form select').selectOption('focus');
 await button('Delete color').click();
 await button('Remove accent').waitFor({state:'detached'});
 await owner('Surface');
 await select('State matrix intent','Accent');
 await page.locator('.surface-axis-controls').getByText('High',{exact:true}).click();
 await select('Base color scope','This prominence');
 const base=page.locator('.surface-base-settings');
 await choose(base.locator('.token-value-trigger').first(),'accent/500');
 const create=base.getByRole('button',{name:'Create key color'});
 await create.click();
 await base.getByRole('button',{name:'Cancel'}).click();
 await create.click();
 await page.getByLabel('Key color name',{exact:true}).fill('Accent');
 await button('Create and link').click();
 await base.getByText('meta/accent/color',{exact:true}).waitFor();
 await button('Undo').click();
 await base.getByText('accent/500',{exact:true}).waitFor();
 await button('Redo').click();
 for(const [state,n] of [['default',0],['hover',1],['pressed',2]]) {
  const more=cell(state).locator('.surface-cell-details summary');
  await more.click();
  const input=page.getByLabel(state+' Shift',{exact:true});
  await input.fill(String(n));await input.blur();await more.click();
 }
 await choose(cell('disabled').locator('.token-value-trigger').first(),'neutral/400');
 // Author the same variant independently in Dark, leaving all other variants intact.
 await page.locator('.appearance-mode-select [data-part=trigger]').first().click();
 await page.getByRole('option',{name:'Dark',exact:true}).click();
 await choose(base.locator('.token-value-trigger').first(),link);
 await page.locator('.appearance-mode-select [data-part=trigger]').first().click();
 await page.getByRole('option',{name:'Light',exact:true}).click();
 for(const name of ['Indicator','Highlight']){
  await owner(name);
  const field=page.locator('[data-workspace-token="theme/default/archetypes/'+name.toLowerCase()+'/background"]');
  await choose(field.locator('.token-value-trigger').first(),link);
  await field.getByText('meta/accent/color',{exact:true}).waitFor();
  if(name==='Highlight'){
   await field.locator('.appearance-opacity-control [data-part=trigger]').first().click();
   await page.getByRole('option',{name:'opacity/40',exact:true}).click();
   await field.locator('.token-value-trigger').first().click();
   await button('Open key color').click();
  }
 }
 await button('Where accent is used').click();
 const usage=page.getByRole('tooltip').filter({hasText:'Used by'});
 for(const name of ['Surface / Accent / Solid / High','Indicator / Background','Highlight / Background','↳ Button · Accent / Solid / High'])await usage.getByText(name,{exact:true}).waitFor();
 assert.equal(await usage.locator('li').count(),3);
 await page.screenshot({path:join(folder,'used-by.png'),animations:'disabled'});
 await page.keyboard.press('Escape');
 await page.locator('.appearance-mode-select [data-part=trigger]').click();
 await page.getByRole('option',{name:'Dark',exact:true}).click();
 await choose(button('accent dark tone'),'accent/400');
 await page.locator('.appearance-mode-select [data-part=trigger]').click();
 await page.getByRole('option',{name:'Light',exact:true}).click();
 await editor('Theme scopes');
 await tag('Domain').selectOption('ui');
 await button('Create theme').click();
 await page.getByLabel('Theme name',{exact:true}).fill('Paper');
 await page.locator('.scope-editor .role').filter({hasText:'accent'}).locator('.token-value-trigger').first().click();
 await page.locator('.token-picker input').first().fill('accent/600');
 await page.locator('[data-reference-path="accent/600"]').click();
 await button('Save theme').click();
 const paper=await tag('Theme').inputValue();
 await tag('Apply to').selectOption('article/playground');
 await tag('ui mode').selectOption('local');
 await tag('ui theme').selectOption('dark');
 await tag('Apply to').selectOption('article/example');
 await tag('ui mode').selectOption('root');
 await tag('Apply to').selectOption('article/sibling');
 await tag('Domain').selectOption('syntax');
 await button('Create theme').click();
 await page.getByLabel('Theme name',{exact:true}).fill('Midnight');
 await tag('Extends').selectOption('night');
 await button('Save theme').click();
 await button('Apply theme').click();
 await button('Export html').waitFor();
 await download('Export html','accent500.html');
 const initial=await snapshot(500);
 await editor('Key Colors');
 await choose(button('accent light tone'),'accent/600');
 await editor('Theme scopes');
 await download('Export html','accent600.html');
 await download('Export composition','composition.json');
 const doc=JSON.parse(await readFile(join(folder,'composition.json'),'utf8'));
 assert.deepEqual(doc.product.overrides,{});
 const changed=await snapshot(600);
 await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'Export',exact:true}).click();
 await select('Export format','Token graph');
 await download('Export Token graph','project.json');
 const graph=JSON.parse(await readFile(join(folder,'project.json'),'utf8'));
 assert.equal(graph.config.themes.default.meta.color.accent.light,'accent/600');
 assert.equal(graph.config.themes.componentOverrides?.length??0,0);
 assert.deepEqual(graph.config.themes.surfaceBases.offsets,doc.themes.surfaceBases.offsets);
 // Import in a clean browser context. A stale local draft cannot supply any keys.
 const fresh=await browser.newPage({viewport:{width:1650,height:1050}});
 fresh.setDefaultTimeout(20000);
 fresh.on('pageerror',e=>errors.push(e.message));
 await fresh.goto(server.resolvedUrls.local[0]);
 const nav=fresh.getByRole('navigation',{name:'Primary navigation'});
 const go=name=>nav.getByRole('button',{name,exact:true}).first().click();
 const pick=async(label,option)=>{
  await fresh.locator('[data-part=trigger][aria-label="'+label+'"]').first().click();
  await fresh.getByRole('option',{name:option,exact:true}).click();
 };
 await go('Export');
 await go('Import');
 await pick('Import action','Replace editable system');
 await fresh.locator('#alma-system-import').setInputFiles(join(folder,'project.json'));
 await fresh.locator('.import-review').getByRole('button',{name:'Replace editable system'}).click();
 await go('default');
 await pick('Default token editor','Key Colors');
 const tone=fresh.getByRole('button',{name:'accent light tone',exact:true});
 await tone.getByText('accent/600',{exact:true}).waitFor();
 await tone.click();
 await fresh.locator('.token-picker input').first().fill('accent/500');
 await fresh.locator('[data-reference-path="accent/500"]').click();
 await pick('Default token editor','Theme scopes');
 await fresh.locator('.scope-samples button').first().waitFor();
 await fresh.waitForFunction(css=>{
  const el=document.querySelector('.scope-samples [data-sample=indicator]');
  return el && getComputedStyle(el).backgroundColor===css;
 },initial.indicator.css);
 for(const role of ['highlight','indicator','reference']){
  assert.equal(await fresh.locator(sample(role)).first().evaluate(el=>getComputedStyle(el).backgroundColor),initial[role].css);
 }
 // A duplicate keeps its own authored values without changing the original Paper.
 const freshTag=name=>fresh.getByRole('combobox',{name,exact:true});
 await freshTag('Domain').selectOption('ui');
 await freshTag('Theme').selectOption(paper);
 await fresh.getByRole('button',{name:'Duplicate',exact:true}).click();
 const row=fresh.locator('.scope-editor .role').filter({hasText:'accent'}).first();
 await row.locator('.token-value-trigger').first().click();
 await fresh.locator('.token-picker input').first().fill('accent/400');
 await fresh.locator('[data-reference-path="accent/400"]').click();
 await fresh.getByRole('button',{name:'Save theme',exact:true}).click();
 await row.locator('code').waitFor({state:'attached'});
 assert.notEqual(await freshTag('Theme').inputValue(),paper);
 assert.equal(await row.locator('code').textContent(),'accent/400');
 await freshTag('Theme').selectOption(paper);
 assert.equal(await row.locator('code').textContent(),'accent/600');
 await fresh.close();
 await server.close();
 for(const [step,expected] of [[600,changed],[500,initial]]){
  await page.goto(pathToFileURL(join(folder,'accent'+step+'.html')).href);
  assert.deepEqual(await snapshot(step),expected);
  assert.equal(await page.evaluate(()=>document.querySelector('#app').theme.color.accent.stepId),String(step));
 }
 const matrix=()=>page.evaluate(()=>['article','playground','playgroundAction','example','sibling'].map(node=>{
  const app=document.querySelector('#app'),path='article/'+node;
  const el=app.querySelector('[data-theme-path="'+path+'"]');
  const style=getComputedStyle(el),key=app.themeAt(path).color.accent;
  const tone=style.getPropertyValue('--alma-color-role-accent-'+key.stepId).trim();
  return [key.stepId,style.getPropertyValue('--alma-color-meta-accent').trim()===tone];
 }));
 const check=async steps=>{
  assert.deepEqual(await matrix(),steps.map(step=>[String(step),true]));
  // Check the Button recipe including composition opacity, in addition to the parent variable.
  await page.waitForTimeout(300);
  const actual=await page.locator(path('playgroundAction')).evaluate(el=>{
   const ctx=document.createElement('canvas').getContext('2d');
   ctx.fillStyle=getComputedStyle(el).backgroundColor;
   ctx.fillRect(0,0,1,1);
   return [...ctx.getImageData(0,0,1,1).data];
  });
  const expected=await page.locator(path('playgroundAction')).evaluate((el,step)=>{
   const ctx=document.createElement('canvas').getContext('2d');
   ctx.fillStyle=getComputedStyle(el).getPropertyValue('--alma-color-role-accent-'+step);
   ctx.fillRect(0,0,1,1);
   return [...ctx.getImageData(0,0,1,1).data].slice(0,3);
  },steps[2]);
  assert.ok(expected.every((v,i)=>Math.abs(actual[i]-v)<=2),JSON.stringify({steps,actual,expected}));
 };
 await check([500,400,400,500,500]);
 await page.evaluate(id=>document.querySelector('#app').setRoot('ui',id),paper);
 await check([600,400,400,600,600]);
 await page.evaluate(()=>document.querySelector('#app').setScope('article/playground','ui',{mode:'inherit'}));
 await check([600,600,600,600,600]);
 assert.deepEqual(errors,[]);
 console.log('All key color checks passed');
} catch(error){
 console.log(errors,(await page.locator('body').innerText()).slice(-680));
 await page.screenshot({path:join(folder,'failure.png')}).catch(()=>{});
 throw error;
} finally {await browser.close();await server.close()}
