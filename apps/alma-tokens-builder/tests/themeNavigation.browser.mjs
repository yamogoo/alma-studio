import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';

const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1716,height:940},colorScheme:'light'});
page.setDefaultTimeout(12000);
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const header=page.locator('.editor-header');
const trail=header.getByRole('navigation',{name:'Breadcrumb'});
const button=(name,root=header)=>root.getByRole('button',{name,exact:true});
const previous=button('Previous page');
const next=button('Next page');
const choose=async (from,to)=>{
  await button(from,trail).click();
  await page.getByRole('menuitem',{name:to,exact:true}).click();
  await button(to,trail).waitFor();
};
const shot=async name=>{
  if(process.env.SHOTS)await header.screenshot({path:process.env.SHOTS+'/'+name+'.png',animations:'disabled'});
};
const sidebar=page.getByRole('navigation',{name:'Primary navigation'});
const current=async (group,branch)=>{
  await button(group,trail).waitFor();
  await button(branch,trail).waitFor();
  assert.equal(await trail.locator('[aria-current=page]').innerText(),branch==='Default'?'Light':branch);
  assert.equal(await sidebar.locator('.workspace-theme-group:has([aria-current=page]) .workspace-theme-group__heading').innerText(),group);
};
try{
  await page.goto(server.resolvedUrls.local[0]);
  await current('Alma','Default');
  await choose('Alma','AlmaFrost');
  await current('AlmaFrost','Default');
  await choose('AlmaFrost','Alma');
  await current('Alma','Default');
  await page.mouse.move(0,0);
  await header.getByRole('heading').click();
  await page.evaluate(()=>document.fonts.ready);
  await shot('theme-trail');
  assert.equal((await header.boundingBox()).height,40);
  const icons=await header.locator('.breadcrumb-chevron,[data-part=indicator],.theme-back,.theme-forward').evaluateAll(nodes=>nodes.map(node=>{
    const {width,height}=node.getBoundingClientRect();
    return [width,height,getComputedStyle(node).backgroundImage!=='none'];
  }));
  assert.deepEqual(icons,[14,14,14,14,12,16,16].map(size=>[size,size,true]));
  assert.ok(await previous.isEnabled());
  assert.ok(await next.isDisabled());
  await choose('Default','Extends');
  await current('Alma','Extends');
  await page.getByRole('navigation',{name:'Theme extensions'}).waitFor();
  await previous.click();
  await current('Alma','Default');
  await previous.click();
  await current('AlmaFrost','Default');
  await next.click();
  await current('Alma','Default');
  await next.click();
  await current('Alma','Extends');
  await button('default',sidebar).nth(1).click();
  await current('AlmaFrost','Default');
  await previous.click();
  await current('Alma','Extends');
  await choose('Extends','Default');
  assert.ok(await next.isDisabled());
  await header.locator('[data-part=trigger][aria-label="Default token editor"]').click();
  await page.getByRole('option',{name:'Theme scopes',exact:true}).click();
  await current('Alma','Default');
  await previous.click();
  await page.setViewportSize({width:375,height:760});
  await page.emulateMedia({colorScheme:'dark'});
  await button('Preview',header).click();
  await button('Close preview',page).click();
  await page.locator('.context-preview').waitFor({state:'hidden'});
  await shot('theme-trail-compact');
  assert.ok(await header.evaluate(el=>el.scrollWidth<=el.clientWidth));
  await button('Alma',trail).press('Enter');
  await page.getByRole('menuitem',{name:'AlmaFrost',exact:true}).click();
  await button('AlmaFrost',trail).waitFor();
  await button('Home',trail).click();
  await trail.getByRole('heading',{name:'Platform'}).waitFor();
  assert.equal(await trail.locator('button').count(),1);
  assert.deepEqual(errors,[]);
} catch(error){
  console.log(errors,await header.allInnerTexts());
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/trail-failure.png'});
  throw error;
} finally{
  await browser.close();
  await server.close();
}
