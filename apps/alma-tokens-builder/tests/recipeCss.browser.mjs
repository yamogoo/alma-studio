import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const asset = path => readFile(new URL('../dist/system/'+path,import.meta.url),'utf8');
const browser=await chromium.launch();
try {
 const page=await browser.newPage({reducedMotion:'reduce'});
 const index=JSON.parse(await asset('recipes/index.json'));
 const recipes=await Promise.all(Object.values(index.recipes).map(async file=>JSON.parse(await asset('recipes/'+file))));
 await page.setContent('<section data-theme="light"><button class="alma-button">Test</button><i></i></section><main></main>');
 for(const file of ['tokens.css','themes.css','components.css']) await page.addStyleTag({content:await asset(file)});
 const old=process.env.ALMA_BASELINE_CSS;
 if(old) {
   const frame=await page.evaluateHandle(()=>document.body.appendChild(document.createElement('iframe')));
   const baseline=await frame.asElement().contentFrame();
   await baseline.addStyleTag({path:old});
 }
 const failures=await page.evaluate(({recipes,compare})=>{
   const errors=[];
   const main=document.querySelector('main');
   const kebab=key=>key.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase();
   const legacy=document.querySelector('iframe')?.contentDocument;
   const legacyProbe=legacy?.body.appendChild(legacy.createElement('div'));
   const probe=document.body.appendChild(document.createElement('div'));
   for(const {id,styles} of recipes){
     const el=main.appendChild(document.createElement('div'));
     el.className='alma-'+kebab(id==='Progressbar'?'ProgressBar':id);
     for(const part of Object.keys(styles.base).filter(key=>key!=='root')){
       el.appendChild(document.createElement('span')).className=el.className+'__'+kebab(part);
     }
     const measured=getComputedStyle(el);
     for(const size of Object.keys(styles.size)){
       el.dataset.size=size;
       const root={...styles.base.root,...styles.size[size].root};
       for(const key of ['display','alignItems','flexDirection','boxSizing','position','overflow','cursor']) {
         if(typeof root[key]==='string' && measured[key]!==root[key]) errors.push([id,size,key,measured[key],root[key]]);
       }
       if(compare) {
         for(const key of ['height','minHeight','gap','borderRadius']){
           const field=styles.size[size].root?.[key];
           if(!field || typeof field!=='object'|| !('token' in field))continue;
           const reference='--alma-recipe-'+id.toLowerCase()+'-size-'+size+'-root-'+key.toLowerCase();
           legacyProbe.removeAttribute('style');
           if(!getComputedStyle(legacyProbe).getPropertyValue(reference)) {
             if(id==='Input' && key==='minHeight') continue; // Added to the recipe after the reference export.
             errors.push(['Missing baseline',reference]);continue;
           }
           legacyProbe.style[key]='var('+reference+')';
           const expected=getComputedStyle(legacyProbe)[key];
           if(measured[key]!==expected)errors.push([id,size,key,measured[key],expected]);
         }
       }
     }
   }
   const button=main.querySelector('.alma-button');
   for(const {when} of recipes.find(r=>r.id==='Button').styles.compoundVariants){
     if(!when.intent)continue;
     Object.assign(button.dataset,when);
     const {intent,treatment,prominence,state}=when;
     const path=[intent.toLowerCase(),treatment,prominence,state].join('-');
     const target=compare?legacyProbe:probe;
     const ref=compare?'--alma-recipe-button-compound-intent-'+intent.toLowerCase()+'-treatment-'+treatment+'-prominence-'+prominence+'-state-'+state+'-root-':'--alma-color-surface-'+path+'-';
     target.style.backgroundColor='var('+ref+(compare?'background':'bg')+')';
     target.style.color='var('+ref+(compare?'color':'fg')+')';
     for(const key of ['backgroundColor','color'])if(getComputedStyle(button)[key]!==getComputedStyle(target)[key])errors.push([path,key]);
   }
   return errors;
 },{recipes,compare:!!old});
 assert.deepEqual(failures,[]);
 const button=page.locator('section button');
 const verify=async state=>{
   const [expected,actual]=await button.evaluate((el,state)=>{
     const probe=el.nextElementSibling;
     probe.style.backgroundColor='var(--alma-color-surface-accent-solid-high-'+state+'-bg)';
     return [getComputedStyle(probe).backgroundColor,getComputedStyle(el).backgroundColor];
   },state);
   assert.equal(actual,expected,state);
 };
 await button.evaluate(el=>el.setAttribute('aria-pressed','true'));
 await verify('selected');
 await button.hover();await verify('hover');
 await button.focus();await verify('focused');
 await page.mouse.down();await verify('pressed');await page.mouse.up();
 await button.evaluate(el=>el.disabled=true);await verify('disabled');
 await page.mouse.move(700,300);await verify('disabled');
 for(const theme of ['dark','light','alma-frost-dark','alma-frost-light']) {
   await button.evaluate((el,theme)=>el.parentElement.dataset.theme=theme,theme);
   await verify('disabled');
 }
 await page.evaluate(()=>{
   document.querySelector('main').innerHTML=`<div class="alma-group" data-gap="none"><div class="alma-group" data-gap="lg"></div></div>
    <div class="alma-slider" style="width:200px;--_alma-slider-progress:37%"><div class="alma-slider__active-track"></div>
      <div class="alma-slider"><div class="alma-slider__active-track"></div></div></div>
    <div class="alma-button" style="--alma-button-bg:red"></div><div class="alma-button" style="--alma-button-bg:blue"></div>`;
 });
 assert.deepEqual(await page.locator('main .alma-button').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).backgroundColor)),['rgb(255, 0, 0)','rgb(0, 0, 255)']);
 assert.deepEqual(await page.locator('.alma-slider__active-track').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).width)),['74px','0px']);
 for(const density of ['compact','comfortable','default'])for(const platform of ['desktop','web','mobile','hmi']){
   const [actual,expected]=await button.evaluate((el,context)=>{
     Object.assign(document.documentElement.dataset,context);
     return [getComputedStyle(el).height,getComputedStyle(el).getPropertyValue('--alma-sizing-archetype-control-lg-height').trim()];
   },{density,platform});
   assert.equal(actual,expected);
 }
 // Exercise each published sheet in isolation. Compare with the complete system
 // under a nested appearance, including a live change to the outer context.
 const isolated=await browser.newPage({reducedMotion:'reduce'});
 await isolated.setContent('<article data-theme="dark"><div></div><section data-theme="light"><div></div></section></article>');
 const base=await isolated.addStyleTag({content:await asset('tokens.css')});
 const themes=await isolated.addStyleTag({content:await asset('themes.css')});
 const roots=isolated.locator('article div');
 const sample=()=>roots.evaluateAll(nodes=>nodes.map(node=>{
   const style=getComputedStyle(node);
   return ['display','minHeight','gap','borderRadius','backgroundColor','color','fontSize'].map(key=>style[key]);
 }));
 const full=await isolated.addStyleTag({content:await asset('alma.css')});
 const enable=(style,on)=>style.evaluate((tag,on)=>tag.sheet.disabled=!on,on);
 for(const {id} of recipes){
   const name=id==='Progressbar'?'progress-bar':id.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase();
   await roots.evaluateAll((nodes,name)=>nodes.forEach(n=>n.className='alma-'+name),name);
   await enable(base,false);await enable(themes,false);await enable(full,true);
   const expected=await sample();
   await enable(full,false);await enable(base,true);await enable(themes,true);
   const individual=await isolated.addStyleTag({content:await asset('components/'+id.toLowerCase()+'.css')});
   assert.deepEqual(await sample(),expected,id+' standalone');
   if(id==='Button'){
     assert.notEqual(expected[0][4],expected[1][4]);
     await isolated.locator('article').evaluate(el=>el.dataset.theme='light');
     assert.deepEqual(await sample(),[expected[1],expected[1]]);
     await isolated.locator('article').evaluate(el=>el.dataset.theme='dark');
   }
   await individual.evaluate(tag=>tag.remove());
 }
 await isolated.close();
 console.log('Checked '+recipes.length+' recipes, Button Surface matrix, interaction, themes, density, platform and nesting.');
} finally {await browser.close()}
