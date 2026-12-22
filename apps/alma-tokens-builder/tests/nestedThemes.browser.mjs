import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';

const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1540,height:920},colorScheme:'light'});
page.setDefaultTimeout(14000);
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const sidebar=page.getByRole('navigation',{name:'Primary navigation'});
const extensions=page.getByRole('navigation',{name:'Theme extensions'});
const button=(name,root=page)=>root.getByRole('button',{name,exact:true});
const choose=name=>button(name,extensions).click();
const keyword=page.locator('[data-role="code/syntax/keyword"]');
const shot=async name=>{
 if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png',animations:'disabled'});
};
async function setColor(value){
 await button('code/syntax/keyword').click();
 await page.locator('.token-picker input').first().fill(value);
 await page.locator('[data-reference-path="'+value+'"]').click();
}
async function create(name,parent){
 await button('Create child theme').click();
 await page.getByRole('textbox',{name:'Theme name',exact:true}).fill(name);
 await page.locator('[data-part=trigger][aria-label=Extends]').getByText(parent,{exact:true}).waitFor();
}
async function save(name,depth){
 await button('Save theme').click();
 const selected=button(name,extensions);
 await selected.waitFor();
 assert.equal(await selected.getAttribute('aria-current'),'page');
 assert.equal(await selected.getAttribute('data-depth'),String(depth));
}
try{
 await page.goto(server.resolvedUrls.local[0]);
 await button('extends',sidebar).first().click();
 await extensions.waitFor();
 const background=await page.locator('.editor-page').evaluate(el=>[el,document.querySelector('.workspace-sidebar')].map(node=>getComputedStyle(node).backgroundColor));
 assert.equal(background[0],background[1]);
 assert.match(background[0],/^(oklch\(1 0 0\)|rgb\(255, 255, 255\))$/);
 await choose('Code Colors');
 await page.locator('.code-color-matrix').waitFor();
 await choose('Custom roles');
 await button('Add role').waitFor();
 await choose('Night');
 await create('Midnight','Night');
 await setColor('danger/500');
 await save('Midnight',1);
 await create('Ocean','Midnight');
 await save('Ocean',2);
 await keyword.getByText('Midnight',{exact:true}).waitFor();
 await keyword.getByText('danger/500',{exact:true}).waitFor();
 await choose('Midnight');
 await button('Edit').click();
 const parent=page.locator('[data-part=trigger][aria-label=Extends]');
 await parent.click();
 assert.equal(await page.getByRole('option',{name:'Ocean',exact:true}).count(),0);
 await page.getByRole('option',{name:'Day',exact:true}).click();
 await setColor('success/600');
 await save('Midnight',1);
 await choose('Ocean');
 await keyword.getByText('success/600',{exact:true}).waitFor();
 await shot('nested-syntax');
 await button('Edit').click();
 await setColor('info/700');
 await keyword.getByText('Local',{exact:true}).waitFor();
 await button('code/syntax/keyword').click();
 await button('Reset to inherited').click();
 await keyword.getByText('Midnight',{exact:true}).waitFor();
 await save('Ocean',2);
 await choose('Dark');
 await create('Graphite','Dark');
 await save('Graphite',1);
 await page.locator('[data-role=accent]').getByText('Dark',{exact:true}).waitFor();
 await shot('nested-ui');
 await button('Open theme scopes').click();
 await page.locator('select[aria-label=Theme] option:checked').filter({hasText:'Graphite'}).waitFor({state:'attached'});
 await page.waitForTimeout(1500);
 await page.reload();
 await button('extends',sidebar).first().click();
 await choose('Ocean');
 await keyword.getByText('success/600',{exact:true}).waitFor();
 assert.equal(await button('Ocean',extensions).getAttribute('title'),'Day / Midnight / Ocean');
 assert.deepEqual(errors,[]);
} catch(error){
 console.log(errors,(await page.locator('body').innerText()).slice(-1250));
 await shot('nested-error');
 throw error;
} finally {
 await browser.close();
 await server.close();
}
