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
const app=page.locator('.workspace-app');
async function shell(mode){
  await page.locator('html[data-theme="'+mode+'"] .workspace-header').waitFor();
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-workspace-theme-change'));
  return app.evaluate(el=>getComputedStyle(el).backgroundColor);
}
async function trackTheme(){
  await app.evaluate(el=>{
    if(!window.themeFrames){
      document.addEventListener('animationstart',event=>{
        if(event.animationName!=='workspace-theme-out')return;
        const paint=document.getAnimations().filter(a=>a.transitionProperty?.match(/color|fill|stroke|shadow/));
        const surfaces=[el,el.querySelector('.workspace-header'),el.querySelector('.workspace-sidebar')];
        window.themeFrames.push({
          surfaces:surfaces.map(part=>getComputedStyle(part).backgroundColor),
          paint:paint.map(a=>a.transitionProperty),
          sample:el.querySelector('.appearance-palette-sample')&&getComputedStyle(el.querySelector('.appearance-palette-sample')).backgroundColor,
          duration:getComputedStyle(document.documentElement,'::view-transition-old(root)').animationDuration,
        });
      });
    }
    window.themeFrames=[];
  });
}
// Keep the pointer, focus and open surfaces in place while the command runs.
const activate=name=>page.locator(".workspace-theme-group").first().evaluate((group,text)=>[...group.querySelectorAll('button')].find(el=>el.innerText.trim()===text).click(),name);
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
  await trackTheme();
  await select('Light');
  const light=await shell('light');
  assert.notEqual(dark,light);
  const frames=await page.evaluate(()=>window.themeFrames);
  assert.equal(frames.length,1);
  assert.deepEqual(frames[0].surfaces,[light,light,light]);
  assert.deepEqual(frames[0].paint,[]);
  assert.equal(frames[0].duration,'0.24s');
  const sample=page.locator('.appearance-palette-sample').first();
  assert.equal(frames[0].sample,await sample.evaluate(el=>getComputedStyle(el).backgroundColor));
  assert.match(await sample.evaluate(el=>getComputedStyle(el).transitionProperty),/background-color/);

  // Supersede both pending captures and a running fade.
  await activate('Dark');
  await page.locator('html[data-theme=dark][data-workspace-theme-change]').waitFor();
  await sidebar.evaluate(group=>{
    for(const name of ['Light','Dark','Light']){
      [...group.querySelectorAll('button')].find(el=>el.innerText.trim()===name).click();
    }
  });
  assert.equal(await shell('light'),light);
  await sample.evaluate(el=>{
    window.original=el;
    // Independent geometry on the same control must survive the paint guard.
    el.style.transitionProperty='background-color, color, border-color, outline-color, box-shadow, fill, stroke, transform, scale, translate';
    el.style.transitionDuration='1s';
    el.style.transitionTimingFunction='linear';
    document.addEventListener('animationstart',event=>{
      if(event.animationName!=='workspace-theme-out')return;
      window.motion=el.getAnimations().map(a=>a.transitionProperty);
    },{once:true});
  });
  await sample.focus();
  await sample.hover();
  await page.mouse.down();
  await sample.evaluate(el=>Object.assign(el.style,{transform:'rotate(1deg)',scale:'0.97',translate:'1px'}));
  await activate('Dark');
  assert.equal(await shell('dark'),dark);
  assert.ok(await sample.evaluate(el=>el===window.original&&el.matches(':hover:active:focus')&&el.dataset.previewState==='pressed'));
  assert.deepEqual(await page.evaluate(()=>window.motion.sort()),['scale','transform','translate']);
  await page.mouse.up();
  await sample.evaluate(el=>{
    for(const key of ['transitionProperty','transitionDuration','transitionTimingFunction','transform','scale','translate'])el.style[key]='';
  });
  await picker.click();
  await activate('Light');
  assert.equal(await shell('light'),light);
  await page.getByRole('option',{name:'Dark',exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await button('Transitions').click();
  await dialog.getByRole('heading',{name:'Theme Transitions'}).waitFor();
  await dialog.locator('[data-part=trigger][aria-label="Theme transition mode"]').waitFor();
  await activate('Dark');
  assert.equal(await shell('dark'),dark);
  await dialog.waitFor();
  await activate('Light');
  assert.equal(await shell('light'),light);
  await button('Cancel',dialog).click();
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
  await page.waitForFunction(()=>document.querySelector('.appearance-mode-select [data-part=trigger]')?.innerText.includes('Dark'));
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
  await trackTheme();
  await page.emulateMedia({reducedMotion:'reduce'});
  await select('Dark');
  assert.equal(await shell('dark'),dark);
  assert.deepEqual(await page.evaluate(()=>window.themeFrames),[]);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(()=>Object.defineProperty(document,'startViewTransition',{value:undefined,configurable:true}));
  await activate('Light');
  assert.equal(await shell('light'),light);
  await activate('Dark');
  assert.equal(await shell('dark'),dark);
  assert.deepEqual(await page.evaluate(()=>window.themeFrames),[]);
  await page.evaluate(()=>delete document.startViewTransition);
  await button('Open settings').click();
  await button('Editor',dialog).click();
  await dialog.getByText('Smooth interface theme changes').click();
  await button('Design system transitions',dialog).click();
  await dialog.getByRole('heading',{name:'Theme Transitions'}).waitFor();
  await button('Apply',dialog).click();
  await dialog.waitFor({state:'hidden'});
  await page.reload();
  await select('Dark');
  await shell('dark');
  await trackTheme();
  await select('Light');
  assert.equal(await shell('light'),light);
  assert.deepEqual(await page.evaluate(()=>window.themeFrames),[]);
  // A pinned shell, a real matrix iframe and a portaled popover.
  await button('Open settings').click();
  await button('Editor',dialog).click();
  await dialog.getByText('Smooth interface theme changes').click();
  await dialog.getByRole('radiogroup',{name:'Interface theme'}).getByText('System',{exact:true}).click();
  await button('Apply',dialog).click();
  await dialog.waitFor({state:'hidden'});
  await shell('light');
  await button('Editor').click();
  await button('State matrices').click();
  const canvas=page.frameLocator('iframe.system-preview-frame');
  await canvas.locator('td[data-state=Hover] button').first().waitFor({timeout:30000});
  await page.evaluate(()=>{
    const frame=document.querySelector('iframe.system-preview-frame').contentDocument;
    window.matrixButton=frame.querySelector('td[data-state=Hover] button');
    document.addEventListener('animationstart',event=>{
      if(event.animationName!=='workspace-theme-out')return;
      window.matrixCapture=[
        document.documentElement.dataset.theme,frame.documentElement.dataset.theme,
        frame.documentElement.hasAttribute('data-workspace-theme-change'),
        frame.getAnimations().filter(a=>a.transitionProperty?.match(/color|fill|stroke|shadow/)).length,
      ];
    });
  });
  await page.locator('[data-part=trigger][aria-label="Editor theme"]').first().click();
  await page.getByRole('option',{name:'Dark',exact:true}).click();
  await canvas.locator('html[data-theme=dark]:not([data-workspace-theme-change])').waitFor();
  assert.equal(await shell('light'),light);
  assert.deepEqual(await page.evaluate(()=>window.matrixCapture),['light','dark',true,0]);
  assert.ok(await page.evaluate(()=>window.matrixButton.isConnected));
  await button('Runtime Colors').click();
  const popover=page.locator('.runtime-colors');
  await popover.waitFor();
  await page.emulateMedia({colorScheme:'dark'});
  assert.equal(await shell('dark'),dark);
  await popover.waitFor();
  await canvas.locator('html[data-theme=dark]').waitFor();
  console.log({light,dark});
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server.close();
}
