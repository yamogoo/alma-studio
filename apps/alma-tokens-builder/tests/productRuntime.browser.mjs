import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { build } from 'vite';
import vue from '@vitejs/plugin-vue';

const { delivery } = JSON.parse(await readFile('tests/fixtures/adaptive.json','utf8'));
const { output } = await build({ configFile:false, plugins:[vue()], resolve:{dedupe:['vue']},logLevel:'error',
  build:{ write:false,minify:false,cssCodeSplit:false,rollupOptions:{ input:'tests/productConsumer.ts',output:{ format:'iife',inlineDynamicImports:true } } } });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ reducedMotion:'reduce',viewport:{width:1100,height:900} });
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  await page.setContent('<section data-theme="dark" data-density="compact" data-alma-foundation-profile="mobile"><div id="app"></div></section>');
  await page.evaluate(data=>window.delivery=data,delivery);
  await page.addStyleTag({ content:output.find(f=>f.fileName.endsWith('.css')).source+'\n*{transition:none!important;animation:none!important}' });
  await page.addScriptTag({ content:output.find(f=>f.type==='chunk').code });
  assert.deepEqual(errors,[]);
  assert.match(await page.evaluate(()=>window.negative()),/Missing binding Input.md.root.height/);
  const update = change => page.evaluate(async change=>{
    window.update(change);
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  },change);
  const trigger=page.getByRole('button',{name:'Choose',exact:true});
  const events=()=>page.evaluate(()=>window.events);
  const list=page.getByRole('listbox');
  for (const [profile, threshold, normal, compact, font] of [['desktop',600,36,28,16],['mobile',360,44,32,17]]) {
    for (const density of ['default','compact']) for (const appearance of ['light','dark']) for (const textScale of [1,2])
      for (const container of [320,threshold-1,threshold,800]) {
        await update({profile,density,appearance,textScale,container});
        const actual=await page.evaluate(()=>{
          const css=s=>getComputedStyle(document.querySelector(s));
          const control=css('.alma-input'), input=css('.alma-input input');
          const {Button,Input,Select}=window.resolved.components;
          return {
            button:parseFloat(css('.alma-button').height),input:parseFloat(control.height),
            select:parseFloat(css('.alma-select__trigger').height), presentation:document.querySelector('[data-presentation]').dataset.presentation,
            font:parseFloat(input.fontSize), line:parseFloat(input.lineHeight), padding:parseFloat(control.paddingTop),
            label:parseFloat(css('.alma-field__label').fontSize), message:parseFloat(css('#error').fontSize),
            overflow:['.alma-field__label','#error'].some(s=>{const el=document.querySelector(s);return el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1}),
            expected:[Button.properties['root.height'].value,Input.height,Select.properties['trigger.height'].value,
              Select.presentation,Input.properties['input.fontSize'].value,Input.properties['input.lineHeight'].value,
              Input.properties['root.paddingBlock'].value,Input.properties['label.fontSize'].value,Input.properties['message.fontSize'].value],
          };
        });
        const {expected,overflow,...measured}=actual;
        assert.deepEqual(Object.values(measured),expected,JSON.stringify({profile,density,textScale,actual}));
        assert.equal(overflow,false);
        assert.equal(actual.button,density==='default'?normal:compact);
        assert.equal(actual.font,font*textScale);
        assert.equal(actual.presentation,container<threshold?'Sheet':'Popover');
      }
  }
  await update({profile:'desktop',density:'default',appearance:'light',textScale:1,container:320});
  await update({touch:false});
  assert.equal(await page.locator('[data-presentation]').getAttribute('data-presentation'),'Popover');
  await update({touch:true,supported:['Popover']});
  assert.equal(await page.locator('[data-presentation]').getAttribute('data-presentation'),'Popover');
  assert.equal(await page.evaluate(()=>window.resolved.components.Select.overlay.reason),'unsupported by adapter');
  await update({supported:['Popover','Sheet']});
  const first=page.getByRole('button',{name:'First'}),second=page.getByRole('button',{name:'Second'});
  await page.keyboard.press('Tab');
  assert.ok(await first.evaluate(el=>document.activeElement===el && el.matches(':focus-visible')));
  const a=await first.boundingBox(), b=await second.boundingBox();
  assert.equal(a.height,36);
  for (const [x,y] of [[a.x-3,a.y-3],[a.x+a.width+3,a.y+39],[a.x+a.width+8,a.y+15],[b.x-3,b.y+15]])
    await page.mouse.click(x,y);
  const disabled=await page.getByRole('button',{name:'Disabled'}).boundingBox();
  await page.mouse.click(disabled.x+4,disabled.y+5);
  assert.deepEqual(await events(),['First','First','Second']);
  await second.focus(); await page.keyboard.press('Tab');
  assert.ok(await page.locator('.alma-input').evaluate(el=>el.contains(document.activeElement)&&parseFloat(getComputedStyle(el).outlineWidth)>0));
  await trigger.click();
  await list.waitFor();
  assert.equal(await page.locator('[data-side=bottom] [role=listbox]').count(),1);
  assert.equal(await list.getByRole('option').first().evaluate(el=>getComputedStyle(el).minHeight),'36px');
  await list.getByRole('option',{name:'Gone'}).click({force:true});
  assert.equal(await list.count(),1);
  await update({container:800});
  await page.locator('[data-popover-size] [role=listbox]').waitFor();
  assert.equal(await list.count(),1);
  assert.equal(await list.getByRole('option',{selected:true}).innerText(),'Alpha');
  assert.equal(await list.getByRole('option').count(),3);
  assert.ok(await list.evaluate(el=>document.activeElement===el));
  await page.keyboard.press('Escape');
  await list.waitFor({state:'detached'});
  await update({});
  assert.ok(await trigger.evaluate(el=>document.activeElement===el));
  await trigger.click();
  await list.waitFor();
  await update({container:320});
  await list.getByRole('option',{name:'Beta'}).click();
  await list.waitFor({state:'detached'});
  assert.deepEqual((await events()).slice(3),['open','close','open','b','close']);
  assert.match(await trigger.innerText(),/Beta/);
  assert.deepEqual(errors,[]);
  console.log('Public ProductDS consumer · 64 browser contexts, slots, clicks, focus and overlay transfer passed');
} finally { await browser.close(); }
