import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({preview:{host:'127.0.0.1',port:0}});
const browser = await chromium.launch();
const page = await browser.newPage({viewport:{width:1600,height:960},colorScheme:'light'});
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror',error=>errors.push(error.message));
const nav = name => page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name,exact:true}).first().click();
const button = name => page.getByRole('button',{name,exact:true});
const row = name => page.locator('[data-workspace-token="theme/default/meta/color/'+name+'"]');
try {
  await page.goto(process.env.BUILDER_URL ?? server.resolvedUrls.local[0]);
  await nav('default');
  const owners = page.getByRole('navigation',{name:'Appearance archetypes'});
  const owner = name => owners.getByRole('button',{name,exact:true}).click();
  async function checkBackgroundColumns() {
    const edges = selector => page.locator(selector+' [data-part=trigger]').evaluateAll(fields =>
      fields.map(field => {
        const {left,right} = field.getBoundingClientRect();
        return [Math.round(left),Math.round(right)];
      }));
    const effects = await edges('.background-effect-settings');
    assert.equal(effects.length,2);
    assert.deepEqual(await edges('.background-layers'),effects);
  }
  await owner('Surface');
  const tabs=page.locator('.appearance-section-tabs [role="tab"]');
  assert.deepEqual(await tabs.allInnerTexts(),['Setup','Global Settings','API']);
  await tabs.nth(1).click();
  const solid=page.getByRole('region',{name:'Solid Surface state tone offsets'});
  const matrix=()=>solid.locator('tbody tr').evaluateAll(rows=>rows.map(tr=>Array.from(tr.querySelectorAll('input'),el=>Number(el.value))));
  const defaults=[[0,1,2,1,1,-1],[0,3,2,1,1,-1],[-1,-3,1,0,0,-2]];
  assert.deepEqual(await matrix(),defaults);
  const hover=solid.getByLabel('Background hover tone offset',{exact:true});
  await hover.fill('4');
  await hover.blur();
  await solid.getByRole('button',{name:'Reset pattern'}).click();
  assert.deepEqual(await matrix(),defaults);
  await tabs.first().click();
  await checkBackgroundColumns();
  const base=page.locator('.surface-base-settings');
  await base.getByText('meta/action/color',{exact:true}).waitFor();
  await base.getByText('meta/action/opacity',{exact:true}).first().waitFor();
  const state = page.locator('[data-state-row="default"]');
  const background = state.locator('[data-workspace-token$="/background"]');
  const opacity = background.locator('.appearance-opacity-control [data-part="trigger"]');
  await background.locator('.token-value-trigger').getByText('meta/action/color',{exact:true}).waitFor();
  await opacity.getByText('meta/action/opacity',{exact:true}).waitFor();
  assert.match(await background.locator('.token-reference-cell small').innerText(),/^→ action\/\d+$/);
  assert.match(await background.locator('.appearance-opacity-control small').innerText(),/^→ opacity\/\d+$/);
  for (const selector of ['.token-value-trigger','.appearance-opacity-control [data-part="trigger"]']) {
    const tops = await state.locator(selector).evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().top));
    assert.equal(tops.length,3);
    assert.ok(Math.max(...tops)-Math.min(...tops)<=2);
  }
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/surface-action.png'});
  await opacity.click();
  await page.getByRole('option',{name:'opacity/40',exact:true}).click();
  await opacity.getByText('opacity/40',{exact:true}).waitFor();
  await background.getByText('Override',{exact:true}).waitFor();
  await opacity.click();
  await page.getByRole('option',{name:'Use inherited opacity',exact:true}).click();
  await opacity.getByText('meta/action/opacity',{exact:true}).waitFor();
  await base.locator('.token-value-trigger').first().click();
  await page.locator('.token-picker input').first().fill('accent/500');
  await page.locator('[data-reference-path="accent/500"]').click();
  await base.getByRole('button',{name:'Create key color'}).click();
  await page.getByLabel('Key color name',{exact:true}).fill('Brand');
  await button('Create and link').click();
  await base.getByText('meta/brand/color',{exact:true}).waitFor();
  await base.getByText('meta/brand/opacity',{exact:true}).first().waitFor();
  await button('Undo').click();
  await base.getByText('accent/500',{exact:true}).waitFor();
  await button('Redo').click();
  await base.getByText('meta/brand/color',{exact:true}).waitFor();
  await owner('Colors');
  await row('brand').waitFor();
  const cards=page.locator('.key-color-grid li');
  const accentCard=cards.filter({hasText:'Accent'});
  await cards.getByText('Brand',{exact:true}).waitFor();
  assert.equal(await cards.count(),await page.locator('.meta-library tbody').count());
  assert.equal(await page.locator('.application-scene').count(),0);
  assert.equal(await page.locator('.meta-library td > small, .meta-library .tone > small').count(),0);
  assert.equal(await page.getByText('Quick bindings').count(),0);
  for (const role of ['neutral','neutral-inverse','accent','action','danger','success','warning','info']) await row(role).waitFor();
  await row('accent').waitFor();
  async function tone(tone){
    await button('accent light tone').click();
    await page.locator('.token-picker input').first().fill(tone);
    await page.locator('[data-reference-path="'+tone+'"]').click();
    await button('accent light tone').getByText(tone,{exact:true}).waitFor();
  }
  async function select(label,value) {
    await page.locator('[data-part="trigger"][aria-label="'+label+'"]').first().click();
    await page.getByRole('option',{name:value,exact:true}).click();
  }
  await select('accent light opacity','40%');
  await accentCard.getByText(/40%/).waitFor();
  await page.waitForFunction(()=>document.querySelector('.meta-library [aria-label="accent light opacity"]')?.textContent.includes('40%'));
  const bounds=await row('accent').locator('.tone').first().evaluate(node=>[...node.children].slice(0,2).map(c=>c.getBoundingClientRect().top));
  assert.ok(Math.abs(bounds[0]-bounds[1])<5);
  for (const [name,path] of [['Accessibility','accessibility/focusRing/border'],['Indicator','indicator/background'],['Highlight','highlight/background']]){
    await owner(name);
    const field=page.locator('[data-workspace-token="theme/default/archetypes/'+path+'"]');
    if (name === 'Accessibility' || name === 'Indicator') {
      const backdrop=await page.locator('.surface-state-specimen').first().evaluate(el=>getComputedStyle(el).backgroundImage);
      if(name==='Accessibility')assert.equal(backdrop,'none');
      else assert.match(backdrop,/repeating-conic-gradient/);
    }
    if (name === 'Highlight') {
      await field.locator('.token-value-trigger').first().click();
      await page.locator('.token-picker').getByRole('button',{name:'Key Colors',exact:true}).click();
      await page.locator('[data-reference-path="theme/default/meta/color/accent"]').click();
    }
    await field.getByText('meta/accent/color',{exact:true}).waitFor();
    await field.getByText('meta/accent/opacity',{exact:true}).waitFor();
    await field.getByText('→ opacity/40',{exact:true}).waitFor();
  }
  await owner('Colors');
  const info=button('Where accent is used');
  const usage=page.getByRole('tooltip').filter({hasText:'Used by'});
  assert.equal(await row('accent').getByText('Indicator / Background',{exact:true}).count(),0);
  await info.click();
  await usage.getByText('Accessibility / Focus Ring / Border',{exact:true}).waitFor();
  await usage.getByText('Indicator / Background',{exact:true}).waitFor();
  await usage.getByText('Highlight / Background',{exact:true}).waitFor();
  assert.equal(await usage.getAttribute('data-size'),'sm');
  const metrics=node=>[getComputedStyle(node).fontSize,getComputedStyle(node).lineHeight];
  assert.deepEqual(await usage.evaluate(metrics),await row('accent').locator('small').first().evaluate(el=>{
    const shell=getComputedStyle(el.closest('.workspace-app'));
    return [shell.getPropertyValue('--shell-font-size').trim(),shell.getPropertyValue('--shell-line').trim()];
  }));
  if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/color-uses.png',animations:'disabled'});
  await page.keyboard.press('Escape');
  await usage.waitFor({state:'hidden'});
  const inheritedTone=await button('accent light tone').locator('.token-reference-label').innerText();
  await tone(inheritedTone==='accent/600'?'accent/500':'accent/600');
  if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/key-colors.png'});
  await button('accent light tone').click();
  await button('Reset to inherited').click();
  await button('accent light tone').getByText(inheritedTone,{exact:true}).waitFor();
  await button('Remove accent').click();
  assert.ok(await button('Delete color').isDisabled());
  await page.locator('.meta-library').getByRole('button',{name:'Cancel'}).click();
  await page.getByLabel('Rename accent',{exact:true}).focus();
  await page.keyboard.press('Tab');
  await usage.waitFor();
  assert.equal(await info.evaluate(el=>el===document.activeElement),true);
  await usage.getByText('Indicator / Background',{exact:true}).click();
  await page.locator('[data-workspace-token="theme/default/archetypes/indicator/background"]').waitFor();
  await checkBackgroundColumns();
  await page.setViewportSize({width:2200,height:960});
  await owner('Colors');
  const tableWidth=await page.getByRole('table',{name:'Key colors'}).evaluate(table=>table.getBoundingClientRect().width);
  await owner('Surface');
  await checkBackgroundColumns();
  assert.equal(tableWidth,await page.locator('.background-effect-settings').evaluate(row=>row.getBoundingClientRect().width));
  assert.deepEqual(errors,[]);
} catch (error) {
  console.error(errors,(await page.locator('body').innerText()).slice(-1100));
  throw error;
} finally {
  await browser.close();
  await server?.close();
}
