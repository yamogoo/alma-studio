import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';

const server = await preview({preview:{host:'127.0.0.1',port:0}});
const browser = await chromium.launch();
const page = await browser.newPage({viewport:{width:1560,height:720}});
page.setDefaultTimeout(20000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const nav = page.getByRole('navigation',{name:'Appearance archetypes'});
const button = name => nav.getByRole('button',{name,exact:true});
const expanded = name => button(name).getAttribute('aria-expanded');
const search = page.locator('.appearance-search input');
const openEditor = async () => {
  await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'default',exact:true}).first().click();
  await nav.waitFor();
};
async function followLink() {
  await nav.evaluate(el => el.scrollTo(0,0));
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('alma:token-navigate',{
    detail:{path:'theme/default/archetypes/scrollbar/thumb/border'},
  })));
  const active = nav.locator('[aria-current=page]').filter({hasText:'Scrollbar'});
  await active.waitFor();
  assert.equal(await expanded('System'),'true');
  const bounds = await nav.boundingBox();
  const item = await active.boundingBox();
  // Scrolling rounds to whole CSS pixels while item bounds can be fractional.
  assert.ok(item.y >= bounds.y - 0.5 && item.y + item.height <= bounds.y + bounds.height + 0.5);
  assert.ok(item.x >= bounds.x - 0.5 && item.x + item.width <= bounds.x + bounds.width + 0.5);
}
try {
  await page.goto(server.resolvedUrls.local[0]);
  await openEditor();
  assert.equal((await nav.boundingBox()).width,176);
  assert.deepEqual((await nav.innerText()).split('\n'),[
    'META','Colors','Gradients','Effects','ARCHETYPES',
    'BASE','Surface','Gradient Surface',
    'LAYOUT','Canvas','Page','View','Sidebar','Panel',
    'CONTAINERS','Card','Modal','Popover','Tooltip','Message',
    'CONTENT','Text','Icon','Thumbnail','Separator',
    'INTERACTION','Track','Thumb','Indicator','Highlight','Caret',
    'SYSTEM','Overlay','Elevation','Accessibility','Scrollbar',
  ]);
  assert.equal(await nav.locator('[aria-expanded=true]').count(),6);
  const headings = nav.locator('h2 [data-color], h3 [data-color]');
  assert.deepEqual(await headings.evaluateAll(nodes => nodes.map(el => el.dataset.color)), [
    'primary','primary',...Array(6).fill('tertiary'),
  ]);
  assert.deepEqual(await headings.evaluateAll(nodes => nodes.map(el => getComputedStyle(el).letterSpacing)), Array(8).fill('0.5px'));
  const colors = await headings.evaluateAll(nodes => nodes.map(el => getComputedStyle(el).color));
  assert.notEqual(colors[0],colors[2]);
  await button('Content').press('Enter');
  await button('System').click();
  await page.reload();
  await openEditor();
  assert.equal(await expanded('Content'),'false');
  assert.equal(await expanded('System'),'false');
  await search.fill('thumbnail');
  assert.equal(await expanded('Content'),'true');
  assert.equal(await expanded('System'),'false');
  await search.fill('scrollbar/thumb');
  assert.equal(await expanded('Content'),'false');
  assert.equal(await expanded('System'),'true');
  await search.clear();
  assert.equal(await expanded('System'),'false');
  await followLink();
  await search.clear();
  assert.equal(await expanded('System'),'true');
  await button('System').click();
  await page.setViewportSize({width:1300,height:740});
  assert.equal((await nav.boundingBox()).width,150);
  assert.ok(await nav.evaluate(el => el.scrollWidth === el.clientWidth));
  assert.ok(await nav.locator('h3 button').evaluateAll(buttons => buttons.every(el => el.scrollWidth === el.clientWidth)));
  await page.setViewportSize({width:520,height:740});
  await followLink();
  assert.ok(await nav.evaluate(el => el.scrollLeft > 0));
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server.close();
}
