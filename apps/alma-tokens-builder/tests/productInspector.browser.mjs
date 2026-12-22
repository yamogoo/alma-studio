import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1520,height:980}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.setDefaultTimeout(30000);
const button=name=>page.getByRole('button',{name,exact:true});
const frame=page.frameLocator('iframe.system-preview-frame');
const inspector=page.locator('.product-inspect');
const panel=async()=>{
  await page.getByRole('navigation',{name:'Product sheets'}).getByRole('button',{name:'Forms',exact:true}).click();
  await page.getByRole('button',{name:/Layers ·/}).click();
  await page.locator('.layer > div').filter({has:button('Short list')}).locator('button').last().click();
  await inspector.locator('summary').first().click();
};
try {
  await page.goto(new URL('?projects',server.resolvedUrls.local[0]).href);
  await page.getByLabel('Project name').fill('Responsive list');
  await button('Create project').click();
  await button('Editor').click();
  await panel();
  await button('Connect adaptive list').click();
  const view=async name=>inspector.locator('[data-presentation='+name+']').waitFor();
  await view('Sheet');
  if (process.env.ALMA_PRODUCT_SCREENSHOT) await inspector.screenshot({path:process.env.ALMA_PRODUCT_SCREENSHOT});
  await button('Compare from here').click();
  const width=inspector.getByLabel('Container px');
  await width.fill('800');await width.press('Tab');
  await view('Popover');
  await inspector.getByText('view · Sheet → Popover').waitFor();
  await width.fill('320');await width.press('Tab');
  await view('Sheet');
  await inspector.getByLabel('Local presentation').selectOption({label:'Popover'});
  await view('Popover');
  await button('Undo').click();
  await view('Sheet');
  await button('Redo').click();
  await view('Popover');
  await button('Reset branch').click();
  await view('Sheet');
  await inspector.getByLabel('Template presentation').selectOption({label:'Popover'});
  await view('Popover');
  await page.waitForTimeout(900); // Project autosave debounce
  await page.reload();
  await button('Editor').click();
  await frame.locator('main.product-canvas').waitFor();
  await panel();
  await view('Popover');
  await inspector.getByLabel('Template presentation').selectOption({label:'Sheet'});
  await view('Sheet');
  await button('Brand docs').click();
  const [file]=await Promise.all([page.waitForEvent('download'),button('Product JSON').click()]);
  const doc=JSON.parse(await readFile(await file.path(),'utf8'));
  assert.deepEqual(doc.product.responsive.select.overrides,{});
  assert.equal(doc.delivery.result.components.Select.presentation,'Sheet');
  assert.deepEqual(errors,[]);
  console.log('Inspector · preview, comparison, undo, redo, reset, reload and Product JSON passed');
} catch(e) {
  console.error(page.url(),(await page.locator('body').innerText()).slice(0,300),errors, await page.locator(".layer").allInnerTexts(),await inspector.innerText({timeout:500}).catch(()=>''),await page.getByRole('alert').allTextContents());
  throw e;
} finally {await browser.close();await server.httpServer.close();}
