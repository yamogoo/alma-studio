import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {build} from 'vite';
import {chromium} from 'playwright';
const zip=process.env.PROJECT_ZIP;
assert.ok(zip,'Run projectSettings.spec.ts with PROJECT_ZIP first');
const read=path=>execFileSync('unzip',['-p',zip,path],{encoding:'utf8',maxBuffer:24e6});
const {output}=await build({logLevel:'error',build:{write:false,minify:false,rollupOptions:{
 input:'tests/projectRuntime.fixture.ts',output:{format:'iife',inlineDynamicImports:true}}}});
const browser=await chromium.launch();
try{
 const page=await browser.newPage({hasTouch:true});
 page.setDefaultTimeout(6000);
 page.on('pageerror',e=>{throw e});
 await page.setContent('<main id="root" data-theme="light"></main>');
 await page.addStyleTag({content:read('desktop/alma.css')});
 await page.addStyleTag({content:`
 #sample{--project-hover-duration:120ms;--project-pressed-duration:80ms;--project-state-easing:linear;
 --project-state-transition:transform 80ms linear;transform:scale(1)}
 #sample:active{transform:scale(.93)}`});
 await page.addScriptTag({content:output.find(f=>f.type==='chunk').code});
 const model=JSON.parse(read('desktop/project.json'));
 assert.deepEqual([model.transition.duration,model.transition.easing,model.transition.mode],[400,'linear','Blend']);
 await page.evaluate(async({source,model})=>{
  const {mountProject}=await import('data:text/javascript,'+encodeURIComponent(source));
  const root=document.querySelector('#root');
  const b=document.querySelector('#sample');
  window.owner=b;
  window.calls=0;
  b.addEventListener('click',()=>window.calls++);
  window.runs=[];
  b.addEventListener('transitionrun',e=>window.runs.push(e.propertyName));
  window.controller=mountProject(root,model);
 },{source:read('desktop/project.js'),model});
 const button=page.locator('#sample');
 await button.hover();
 await button.evaluate(b=>{
  const hover=b.getAnimations().find(a=>a.transitionProperty==='--project-weight-hover');
  if(!hover)throw Error('Hover transition missing: '+getComputedStyle(b).transition);
  hover.pause();hover.currentTime=40;
  controller.seek('light','dark',0);
  controller.play();
  if(b.getAnimations().find(a=>a.transitionProperty==='--project-weight-hover')!==hover)throw Error('Hover restarted');
  hover.currentTime=120;hover.finish();
  controller.seek('light','dark',.5);
 });
 await page.mouse.down();
 const frames=await button.evaluate(b=>{
  const animations=b.getAnimations().filter(a=>['transform','--project-weight-pressed'].includes(a.transitionProperty));
  if(animations.length!==2)throw Error('Missing state animations '+getComputedStyle(b).transition);
  return [40,80].map(ms=>{
   controller.seek('light','dark',(200+ms)/400);
   for(const a of animations){a.pause();a.currentTime=ms}
   const css=getComputedStyle(b);
   return [controller.progress,parseFloat(css.getPropertyValue('--project-weight-pressed')),new DOMMatrix(css.transform).a,css.backgroundColor];
  });
 });
 console.log('Theme, pressed %, scale, color',frames);
 assert.deepEqual(frames.map(r=>r.slice(0,3)),[[.6,50,.965],[.7,100,.93]]);
 assert.notEqual(frames[0][3],frames[1][3]);
 await page.evaluate(()=>{controller.switchTheme('light');controller.switchTheme('dark');});
 await page.mouse.up();
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.waitForFunction(()=>controller.progress===1);
 assert.ok(await button.evaluate(b=>b===owner&&calls===1));
 await page.keyboard.press('Tab');
 assert.ok(await page.locator('input').first().evaluate(el=>el===document.activeElement));
 await page.locator('#menu').click();
 await page.getByRole('menuitem').first().waitFor();
 await page.evaluate(()=>controller.switchTheme('light'));
 assert.ok(await page.getByRole('menuitem').first().isVisible());
 assert.equal(await page.locator('#root section').getAttribute('data-theme'),'dark');
 await page.keyboard.press('Escape');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await button.tap();
 assert.ok(!await page.locator('#root').evaluate(r=>r.hasAttribute('data-alma-hover')));
 await page.mouse.move(1,1);
 await button.hover();
 assert.ok(await page.locator('#root').evaluate(r=>r.hasAttribute('data-alma-hover')));
 // Profile an actual style and paint pass on a repeatable matrix of Vue button nodes.
 await page.evaluate(()=>{
   const matrix=document.createElement('div');
   matrix.style.display='grid';
   matrix.style.gridTemplateColumns='repeat(12,1fr)';
   for(let i=0;i<240;i++){
     const clone=owner.cloneNode(true);
     clone.removeAttribute('id');
     matrix.append(clone);
   }
   document.querySelector('#root').append(matrix);
   controller.seek('light','dark',0);
 });
 const client=await page.context().newCDPSession(page);
 const events=[];
 client.on('Tracing.dataCollected',({value})=>events.push(...value));
 await client.send('Tracing.start',{categories:'devtools.timeline',transferMode:'ReportEvents'});
 await page.evaluate(async()=>{
   for(let frame=1;frame<=20;frame++){
     await new Promise(requestAnimationFrame);
     controller.seek('light','dark',frame/20);
   }
   await new Promise(requestAnimationFrame);
 });
 const complete=new Promise(resolve=>client.once('Tracing.tracingComplete',resolve));
 await client.send('Tracing.end');
 await complete;
 for(const name of ['UpdateLayoutTree','Paint']){
   const cost=events.filter(e=>e.name===name&&e.ph==='X').reduce((sum,e)=>sum+e.dur,0)/20000;
   console.log(name,'ms per step on 240 samples',cost.toFixed(2));
 }
 await page.evaluate(()=>controller.dispose());
 assert.ok(!read('mobile/components/button.css').includes(':hover'));
 assert.equal(JSON.parse(read('mobile/project.json')).minimum,44);
}finally{await browser.close()}
