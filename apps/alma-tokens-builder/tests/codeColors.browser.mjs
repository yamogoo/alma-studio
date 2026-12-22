import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';

const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1540,height:920},colorScheme:'light'});
page.setDefaultTimeout(15000);
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const sidebar=page.getByRole('navigation',{name:'Primary navigation'});
const modules=page.getByRole('navigation',{name:'Theme modules'});
const button=(name,root=page)=>root.getByRole('button',{name,exact:true});
const open=()=>button('modules',sidebar).first().click();
const section=name=>button(name,modules).click();
const rows=page.locator('.code-color-matrix tbody tr');
const keyword=page.locator('[data-workspace-token="theme/modules/code/syntax/keyword"]');
const toggle=page.getByText('Enable Code Colors',{exact:true});
const shot=async name=>{
 if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png',animations:'disabled'});
};
try{
 await page.goto(server.resolvedUrls.local[0]);
 await open();
 await keyword.waitFor();
 assert.equal(await button('modules',sidebar).first().getAttribute('aria-current'),'page');
 assert.ok((await modules.boundingBox()).x>(await rows.first().boundingBox()).x);
 const total=await rows.count();
 await section('Surface');
 assert.equal(await rows.count(),6);
 await section('Syntax');
 assert.equal(await rows.count(),total-6);
 await button('Code / Syntax / Keyword light').click();
 await page.locator('.token-picker input').first().fill('danger/700');
 await page.locator('[data-reference-path="danger/700"]').click();
 await keyword.getByText('danger/700',{exact:true}).waitFor();
 await shot('syntax');
 await button('Remove Code / Syntax / Keyword').click();
 await keyword.waitFor({state:'detached'});
 await section('Code Colors');
 assert.equal(await rows.count(),total-1);
 await shot('modules');
 await toggle.click();
 await rows.first().waitFor({state:'detached'});
 await page.waitForTimeout(1600);
 await page.reload();
 await open();
 await toggle.waitFor();
 assert.equal(await rows.count(),0);
 await toggle.click();
 await section('Removed tokens (1)');
 await button('Restore Code / Syntax / Keyword').click();
 await keyword.getByText('danger/700',{exact:true}).waitFor();
 assert.equal(await rows.count(),total);
 await button('Light',sidebar).first().click();
 await modules.waitFor({state:'detached'});
 assert.equal(await button('Remove Code / Syntax / Keyword').count(),0);
 assert.deepEqual(errors,[]);
} catch(error){
 console.log(errors,(await page.locator('body').innerText()).slice(-1200));
 await shot('code-error');
 throw error;
} finally {
 await browser.close();
 await server.close();
}
