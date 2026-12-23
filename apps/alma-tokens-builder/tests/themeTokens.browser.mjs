import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';

const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1680,height:980},colorScheme:'light'});
page.setDefaultTimeout(12000);
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const button=(name,root=page)=>root.getByRole('button',{name,exact:true});
const sidebar=page.getByRole('navigation',{name:'Primary navigation'}).locator('.workspace-theme-group').first();
const nav=async name=>{
 await button(name,sidebar).click();
 if(name==='Light'||name==='Dark')await sidebar.locator('button[aria-current=page]').filter({hasText:name}).waitFor();
};
const input=name=>page.getByRole('textbox',{name,exact:true});
const extensions=page.getByRole('navigation',{name:'Theme extensions'});
const shot=async name=>{if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png',animations:'disabled'});};
async function choose(label,name){
 await page.locator('[data-part=trigger][aria-label="'+label+'"]').click();
 await page.getByRole('option',{name,exact:true}).filter({visible:true}).click();
}
async function tone(name,value){
 await button(name).click();
 await page.locator('.token-picker input').first().fill(value);
 await page.locator('[data-reference-path="'+value+'"]').click();
}
try {
 await page.goto(server.resolvedUrls.local[0]);
 await nav('Dark');
 await button('Colors',page.getByRole('navigation',{name:'Appearance archetypes'})).click();
 const initial=await button('accent dark tone').innerText();
 await nav('Duplicate Dark in Alma');
 await input('Theme name').fill('Night sky');
 await tone('accent','accent/400');
 await button('Save theme').click();
 await button('Edit theme').waitFor();
 await shot('copy');
 await nav('Dark');
 assert.equal(await button('accent dark tone').innerText(),initial);
 await nav('Night sky');
 await button('Edit theme').click();
 await button('accent').getByText('accent/400',{exact:true}).waitFor();
 await button('Cancel').click();
 await nav('Light');
 assert.equal(await button('Delete theme').count(),0);
 await input('New key color name').fill('Marker');
 await choose('Token type','Semantic');
 assert.equal(await input('New role name').inputValue(),'Marker');
 await button('Add role').click();
 await input('Role name').waitFor();
 assert.equal(await input('Role name').inputValue(),'Marker');
 await button('Add section',extensions).click();
 await input('Section name').fill('Charts');
 await button('Create section').click();
 await input('Group name').fill('Tooltip data');
 await button('Create group').click();
 await button('Manage tokens').click();
 await page.getByText('Marker · semantic',{exact:true}).click();
 await button('Done').click();
 await input('Role name').waitFor();
 for(const [kind,name,label] of [['Color','Plum','New key color name'],['Effect','Flare','Effect name'],['Gradient','Bloom','New gradient name']]){
   await choose('Token type',kind);
   await input(label).fill(name);
   await button('Add '+kind.toLowerCase()).click();
 }
 await input('Gradient name').waitFor();
 await button('plum light tone').waitFor();
 await page.getByLabel('Flare light blur',{exact:true}).waitFor();
 await page.locator('.organization').scrollIntoViewIfNeeded();
 await shot('group');
 await button('Rename group').click();
 await input('Group name').fill('Highlights');
 await button('Save group').click();
 await button('Highlights',extensions).waitFor();
 await page.waitForTimeout(1200);
 await page.reload();
 await nav('extends');
 await button('Highlights',extensions).click();
 await button('plum light tone').waitFor();
 await input('Gradient name').waitFor();
 await input('Role name').waitFor();
 await page.getByLabel('Flare light blur',{exact:true}).waitFor();
 await button('Delete group').click();
 await button('Confirm delete').click();
 await button('Highlights',extensions).waitFor({state:'detached'});
 await button('Undo').click();
 await button('Highlights',extensions).waitFor();
 await nav('Night sky');
 await button('Delete theme').click();
 await button('Confirm delete').click();
 await button('Night sky',sidebar).waitFor({state:'detached'});
 await nav('Light');
 await button('Colors',page.getByRole('navigation',{name:'Appearance archetypes'})).click();
 await button('plum light tone').waitFor();
 for(const width of [1440,768,360]){
  await page.setViewportSize({width,height:900});
  await page.waitForTimeout(250);
  await shot('colors-'+width);
  const overflow=await page.locator('.meta-library').evaluate(el=>el.scrollWidth-el.clientWidth);
  assert.ok(overflow<=2,'overflow at '+width+': '+overflow);
 }
 await button('Duplicate current theme').click();
 assert.equal(await input('Theme name').inputValue(),'Light copy');
 await button('Cancel').click();
 await button('plum light tone').waitFor();
 assert.deepEqual(errors,[]);
} catch(error) {
 console.error(errors);
 await shot('themeTokensFailure');
 throw error;
} finally {await browser.close();await server.close();}
