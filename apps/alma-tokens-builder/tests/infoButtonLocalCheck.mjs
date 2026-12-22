import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { resolve, sep } from 'node:path';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1728, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const dist = resolve('dist');
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'builder.test') return route.abort();
    const path = resolve(dist, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!path.startsWith(dist + sep)) return route.abort();
    await route.fulfill({ path }).catch(() => route.abort());
  });
  page.setDefaultTimeout(10000);
  await page.goto('http://builder.test/');
  const sidebar = page.getByRole('navigation', { name: 'Primary navigation' });
  await sidebar.getByRole('button',{name:'default',exact:true}).first().click();
  await page.getByRole('navigation',{name:'Appearance archetypes'}).getByRole('button',{name:'Colors',exact:true}).click();
  const info = page.getByRole('button',{name:'Where accent is used',exact:true});
  await info.waitFor();
  const icons = await page.locator('.meta-library button[aria-label^="Where "]').evaluateAll(buttons => buttons.map(b=>{
    const svg=b.querySelector('svg');
    return [b.dataset.iconButtonSize,svg.getBoundingClientRect().width,svg.getBoundingClientRect().height,svg.querySelector('path').getAttribute('d').startsWith('M24 12')];
  }));
  console.log(icons);
  assert(icons.length>=8);
  for (const icon of icons) assert.deepEqual(icon,['sm',12,12,true]);
  await info.click();
  await page.getByRole('tooltip').filter({hasText:'Used by'}).waitFor();
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
