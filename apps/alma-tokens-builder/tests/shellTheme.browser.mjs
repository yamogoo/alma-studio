import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';

const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1560,height:900},colorScheme:'dark'});
page.setDefaultTimeout(12000);
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const sidebar=page.getByRole('navigation',{name:'Primary navigation'}).locator('.workspace-theme-group').first();
const select=name=>sidebar.getByRole('button',{name,exact:true}).click();
const dialog=page.getByRole('dialog',{name:'Settings',exact:true});
const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true});
const picker=page.locator('.appearance-mode-select [data-part=trigger]').first();
async function shell(mode){
  await page.locator('html[data-theme="'+mode+'"] .workspace-header').waitFor();
  return page.locator('.workspace-app').evaluate(el=>getComputedStyle(el).backgroundColor);
}
async function preference(name,action='Apply'){
  await button('Open settings').click();
  await button('Editor',dialog).click();
  await dialog.getByRole('radiogroup',{name:'Interface theme'}).getByText(name,{exact:true}).click();
  await button(action,dialog).click();
  await dialog.waitFor({state:'hidden'});
}
try{
  await page.goto(server.resolvedUrls.local[0]);
  await select('Dark');
  const dark=await shell('dark');
  await select('Light');
  const light=await shell('light');
  assert.notEqual(dark,light);
  await picker.click();
  await page.getByRole('option',{name:'Dark',exact:true}).click();
  assert.equal(await shell('dark'),dark);
  await preference('Light','Cancel');
  assert.equal(await shell('dark'),dark);
  await preference('Light');
  assert.equal(await shell('light'),light);
  assert.match(await picker.innerText(),/Dark/);
  await page.reload();
  await select('Dark');
  assert.equal(await shell('light'),light);
  await preference('System');
  assert.equal(await shell('dark'),dark);
  await page.emulateMedia({colorScheme:'light'});
  assert.equal(await shell('light'),light);
  assert.match(await picker.innerText(),/Dark/);
  await preference('Follow preview');
  assert.equal(await shell('dark'),dark);
  await select('Light');
  assert.equal(await shell('light'),light);
  console.log({light,dark});
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server.close();
}
