import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport:{width:1728,height:940}, reducedMotion:'reduce' });
const errors = [];
page.on('pageerror',error=>errors.push(error.message));
const button = name => page.getByRole('button',{name,exact:true});
const choose = async (label,name) => {
  await page.locator('[data-part=trigger][aria-label="'+label+'"]').first().click();
  await page.getByRole('listbox',{name:label,exact:true}).getByRole('option',{name,exact:true}).click();
};
const url = process.env.BUILDER_URL ?? server.resolvedUrls.local[0];
try {
  await page.goto(url);
  await button('Editor / UI Kit').click();
  const stage=page.locator('.workbench-stage');
  const specimen=stage.locator('.resolved-button').first();
  const colors=button('Runtime Colors');
  const field=page.locator('[data-runtime-role=accent] input').first();
  const css=(locator,key)=>locator.evaluate((el,key)=>getComputedStyle(el).getPropertyValue(key).trim(),key);
  const accent='--alma-color-role-accent-500';
  const neutral='--alma-color-role-neutral-500';
  await page.waitForFunction(()=>document.adoptedStyleSheets.some(sheet=>sheet.cssRules[0]?.cssText.includes('.workbench-stage')));
  await specimen.waitFor();
  const shell=await css(page.locator('html'),accent);
  const original=await css(stage,accent);
  const other=await css(stage,neutral);
  const swatches=async()=>specimen.evaluate(el=>Object.fromEntries(['default','hover','pressed','selected','focused','disabled'].map(state=>[state,
    getComputedStyle(el).getPropertyValue('--alma-color-surface-accent-solid-low-'+state+'-bg')])));
  const states=await swatches();
  const before=await specimen.screenshot({animations:'disabled'});
  await colors.click();
  await button('Pick accent').click();
  await page.locator('.alma-color-picker__surface').click({position:{x:208,y:55}});
  await button('Close color picker').click();
  assert.notEqual(await css(stage,accent),original);
  await choose('Runtime algorithm','OKLCH');
  await choose('Runtime seed','blue');
  await page.waitForFunction(()=>document.querySelector('.workbench-stage').style.getPropertyValue('--alma-color-role-accent-500').toLowerCase()==='#2e90fa');
  await button('Reset all').click();
  await field.fill('#8B5CF6');
  await page.locator('.runtime-colors [role=status]').waitFor();
  assert.match(await page.locator('.runtime-colors [role=status]').innerText(), /[1-9]\d* affected pairs/);
  assert.equal(await css(stage,accent),'#8B5CF6');
  assert.equal(await css(stage,neutral),other);
  assert.equal(await css(page.locator('html'),accent),shell);
  assert.equal(await colors.innerText(),'Colors • 1');
  for(const [state,value] of Object.entries(await swatches()))assert.notEqual(value,states[state],state);
  await colors.click();
  const purple=await specimen.screenshot({animations:'disabled'});
  assert.ok(!purple.equals(before));
  await colors.click();
  await button('Reset all').click();
  await colors.click();
  assert.equal(await css(stage,accent),original);
  assert.ok((await specimen.screenshot({animations:'disabled'})).equals(before));
  await colors.click();
  await field.fill('#8B5CF6');
  await colors.click();
  await choose('Editor theme','Dark');
  await page.locator('.workbench-stage[data-theme=dark]').waitFor();
  assert.equal(await css(stage,accent),'#8B5CF6');
  await button('Product DS').click();
  const frame=page.frameLocator('.system-preview-frame');
  await frame.locator('.product-canvas').waitFor();
  await frame.locator('html[data-alma-colors]').waitFor();
  await page.locator('.pending').waitFor({state:'hidden'});
  assert.equal(await css(frame.locator('html'),accent),'#8B5CF6');
  await colors.click();
  await page.waitForTimeout(950); // allow the canvas to finish mounting fonts and examples before sampling
  const metrics=await field.evaluate(async input=>{
    const doc=document.querySelector('.system-preview-frame').contentDocument;
    const sample=doc.querySelector('button[data-button-intent=accent]');
    const time=[],flush=[],seen=new Set();
    const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    await next();
    for(let n=0;n<36;n++){
      const start=performance.now();
      for(let i=0;i<3;i++){
        input.value='#'+(0x112233+n*0x030205+i).toString(16);
        input.dispatchEvent(new Event('input',{bubbles:true}));
      }
      await next();
      const styleStart=performance.now();
      seen.add(getComputedStyle(sample).backgroundColor);
      flush.push(performance.now()-styleStart);
      time.push(performance.now()-start);
    }
    time.sort((a,b)=>a-b);
    return {frames:document.querySelectorAll("iframe").length,nodes:doc.querySelectorAll('.product-canvas *').length,buttons:doc.querySelectorAll('.product-canvas button').length,
      styleMedian:flush.sort((a,b)=>a-b)[18],connected:sample.isConnected,colors:seen.size,median:time[18],p95:time[34]};
  });
  console.log('Product DS, input to computed style in ms',metrics);
  assert.ok(metrics.connected && metrics.colors>10);
  assert.equal(await css(frame.locator('html'),accent),'#'+(0x112233+35*0x030205+2).toString(16).toUpperCase());
  await button('Reset all').click();
  await field.fill('#8B5CF6');
  await button('Apply to project').click();
  await page.locator('.runtime-colors small').filter({hasText:/Foundation.*8B5CF6/i}).waitFor();
  assert.equal(await colors.innerText(),'Colors');
  await colors.click();
  await button('Undo').click();
  await colors.click();
  await page.locator('.runtime-colors small').filter({hasText:/Foundation.*d7f75b/i}).waitFor();
  await colors.click();
  await button('Redo').click();
  await colors.click();
  await page.locator('.runtime-colors small').filter({hasText:/Foundation.*8B5CF6/i}).waitFor();
  assert.deepEqual(errors,[]);
  await page.goto(url);
  await button('Export').click();
  await choose('Export format','CSS');
  await page.getByText('Web package (ZIP)',{exact:true}).click();
  await choose('Color output','Runtime');
  const [zip] = await Promise.all([page.waitForEvent('download',{timeout:90000}),button('Export Web package').click()]);
  const bytes=await readFile(await zip.path());
  const files={};
  for(let i=0;bytes.readUInt32LE(i)===0x04034b50;){
    const start=i+30+bytes.readUInt16LE(i+26);
    const end=start+bytes.readUInt32LE(i+18);
    files[bytes.toString('utf8',i+30,start)]=bytes.toString('utf8',start,end);
    i=end;
  }
  const manifest=JSON.parse(files['colors.manifest.json']);
  assert.match(files['runtime.d.ts'],/createColorRuntime/);
  const sizes=Object.fromEntries(['runtime.js','colors.manifest.json','alma.css'].map(key=>[key,[Buffer.byteLength(files[key]),gzipSync(files[key]).length]]));
  console.log('ZIP bytes [raw, gzip]',sizes,manifest.roles.accent.seedId,manifest.roles.accent.stops.find(s=>s.step===500));
  const consumer=await browser.newPage();
  await consumer.setContent('<section data-theme="light"><div id="a"><div data-theme="dark"><div id="b"></div></div></div><div id="c"></div></section>');
  await consumer.addStyleTag({content:files['alma.css']});
  const result=await consumer.evaluate(async ({manifest,js})=>{
    const {createColorRuntime}=await import(URL.createObjectURL(new Blob([js],{type:'text/javascript'})));
    const targets=['html','#a','#b','#c'].map(id=>document.querySelector(id));
    const [root,a,b]=targets.map(target=>createColorRuntime({manifest,target}));
    const read=()=>targets.map(el=>{
      const sample=document.createElement('span');
      sample.style.color='var(--alma-color-surface-accent-solid-low-default-bg)';
      el.append(sample);
      const color=getComputedStyle(sample).color;
      sample.remove();
      return color;
    });
    const base=read();
    root.set('accent','#822AFF');
    const global=read();
    a.set('accent','#FA42AA');
    const local=read();
    b.set('accent','#88FF22');
    const inner=read();
    b.destroy();
    const reset=read();
    return {base,global,local,inner,reset};
  },{manifest,js:files['runtime.js']});
  assert.equal(manifest.seeds[manifest.roles.accent.seedId].hex.toUpperCase(),'#8B5CF6');
  for(const i of [0,1,2,3])assert.notEqual(result.base[i],result.global[i]);
  for(const i of [1,2])assert.notEqual(result.local[i],result.global[i]);
  for(const i of [0,3])assert.equal(result.local[i],result.global[i]);
  assert.notEqual(result.inner[2],result.local[2]);
  assert.deepEqual(result.reset,result.local);
  await consumer.close();
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server?.close();
}
