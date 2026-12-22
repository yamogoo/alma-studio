import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({preview:{host:'127.0.0.1',port:0}});
const browser = await chromium.launch();
const page = await browser.newPage({viewport:{width:1728,height:960}, colorScheme:'light'});
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(20000);
try {
  await page.goto(process.env.BUILDER_URL ?? server.resolvedUrls.local[0]);
  await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'default',exact:true}).first().click();
  const navigation = page.getByRole('navigation',{name:'Appearance archetypes'});
  for (const mode of ['Light','Dark']) {
    const select = page.locator('.appearance-mode-select [data-part=trigger]');
    await select.click();
    await page.getByRole('option',{name:mode,exact:true}).click();
    for (const owner of ['Text','Icon']) {
      await navigation.getByRole('button',{name:owner,exact:true}).click();
      const table = page.getByRole('table',{name:`${owner} ${mode} colors`});
      await table.waitFor();
      const tones = [];
      for (const role of ['contrast','primary','secondary','tertiary','disabled','inverse']) {
        const cell = table.locator(`[data-workspace-token="theme/default/archetypes/${owner.toLowerCase()}/${role}/foreground"]`);
        const label = await cell.locator('.token-reference-label').first().textContent();
        assert.match(label, /^neutral\/\d+$/);
        tones.push(label);
      }
      assert.equal(new Set(tones).size, 6, owner+' '+mode+' '+tones.join(', '));
      if (owner === 'Icon') assert.ok(await table.locator('.archetype-state-swatch svg').count() >= 6);
      console.log(owner, mode, tones.join(' '));
    }
  }
  assert.deepEqual(errors, []);
} catch (error) {
  console.error(errors, (await page.locator('body').innerText()).slice(0, 1500));
  throw error;
} finally {
  await browser.close();
  await server?.close();
}
