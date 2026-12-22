import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { chromium } from 'playwright';

// The registry supplies identities and alias edges. Only the independent Vue
// distribution is installed in the browser, never a Builder stylesheet.
const { outputFiles } = await build({ stdin:{ resolveDir:process.cwd(),contents:`
  import {defaultConfig} from './src/theme/editor/domain';
  import {normalizeEditorConfig} from './src/theme/editor/normalizeConfig';
  import {readRegistry} from './src/theme/editor/dtcg/registry';
  import {publicName} from './src/theme/editor/dtcg/naming';
  import {cssName} from './src/theme/editor/dtcg/css';
  const r=readRegistry(normalizeEditorConfig(defaultConfig()));
  export const names=r.tokens.map(t=>[t.metadata.id,cssName(publicName(t.metadata,{prefix:'alma'}))]);
  export const tokens=r.tokens.filter(t=>t.type==='dimension').map(t=>[t.metadata.id,t.value,t.variants]);
  export const recipes=r.componentRecipes.map(r=>[r.id,r.tokenRefs.appearance.filter(id=>id.includes('/models/surface/')).length]);
  export const version={core:r.coreVersion,profile:r.profile,preset:defaultConfig().systemPresetId,appearance:'light',density:'default'};
` },bundle:true,platform:'node',format:'esm',write:false });
const registry=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const read=path=>readFile(path,'utf8');
const base=await read('../../packages/tokens/css/alma.css');
const runtime=await read('../../packages/ds-vue/dist/runtime.css');
const {components}=JSON.parse(await read('../../packages/ds-vue/contracts/components.json'));
const byId=new Map(registry.names);
const byCss=new Map(registry.names.map(([id,css])=>[css,id]));
const aliases=new Map([['--alma-sizing-control-mintouch','sizing/8']]);
const raw=new Map(registry.tokens.map(([id,value])=>[id,value]));
const declarations=new Map();
for (const [,name,value] of base.matchAll(/(--alma-[\w-]+): ([^;]+);/g)) {
  if (!declarations.has(name)) declarations.set(name,new Set());
  declarations.get(name).add(value);
}
function classify(css) {
  const chain=[];
  let name=css;
  while (!byCss.has(name) && !aliases.has(name)) {
    if (chain.includes(name)) throw Error('Vue alias cycle '+chain.join(' → '));
    chain.push(name);
    const sources=[...declarations.get(name)??[]];
    const target=sources.length===1 && /^var\((--alma-[\w-]+)\)$/.exec(sources[0]);
    if (target) { name=target[1];continue; }
    if (!sources.length) return {status:'stale reference',chain};
    if (/^--alma-color-palette-/.test(name)) return {status:'adapter palette',chain,sources};
    return {status:'missing link',chain,sources};
  }
  const id=byCss.get(name)??aliases.get(name);
  return {id,status:chain.length || aliases.has(name)?'adapter alias':'public projection',chain:[...chain,name]};
}
const direct={};
for (const [component,row] of Object.entries(components)) for (const css of row.tokens) {
  const record=direct[css]??={...classify(css),components:[]};
  record.components.push(component);
}
function resolve(id,path=[]) {
  if(path.includes(id)) throw Error('Alias cycle '+path.join(' → '));
  const value=raw.get(id);
  assert.ok(value,'Missing '+id);
  if (value.alias) return resolve(value.alias,[...path,id]);
  assert.equal(value.unit,'px');
  return value.value;
}
const browser=await chromium.launch();
try {
  const page=await browser.newPage();
  async function audit(theme,css) {
    await page.setContent('<style>'+theme+'\n'+css+'</style><div id="profile" data-theme="light" data-density="default" data-alma-foundation-profile="desktop"></div>');
    const measure=async width=>{
      await page.setViewportSize({width,height:800});
      return page.evaluate(()=>{
        const sample=el=>{
          const style=getComputedStyle(el);
          return Object.fromEntries(Array.from(style).filter(k=>k.startsWith('--alma-')).map(k=>[k,style.getPropertyValue(k).trim()]));
        };
        return [sample(document.documentElement),sample(document.querySelector('#profile'))];
      });
    };
    const [plain,profile]=await measure(1200);
    const [mobile]=await measure(320);
    const dimensions=registry.tokens.map(([id])=>{
      const css=byId.get(id),expected=resolve(id);
      function compare(value) {
        if (!value) return 'missing link';
        if (!/^-?[\d.]+px$/.test(value)) return 'different representation';
        return parseFloat(value)===expected?'match':'difference';
      }
      return {id,css,expected,unit:'px',standalone:plain[css],actual:profile[css],baseStatus:compare(plain[css]),status:compare(profile[css])};
    });
    const widthChanges=Object.keys(plain).filter(k=>mobile[k]!==plain[k]);
    // No component props or inline overrides. Exercise the optional CSS alone.
    const scopes=[];
    for (const width of [320,1200]) {
      await page.setViewportSize({width,height:800});
      scopes.push(...await page.evaluate(width=>{
        const scope=document.querySelector('#profile');
        scope.innerHTML='<div data-theme="dark" data-density="compact"><span data-density="default"></span></div>';
        const size=el=>getComputedStyle(el).getPropertyValue('--alma-sizing-archetype-control-md-height').trim();
        return ['desktop','mobile'].map(profile=>{
          scope.dataset.almaFoundationProfile=profile;
          return {width,profile,height:size(scope),compact:size(scope.firstChild),nested:size(scope.querySelector('span')),
            font:getComputedStyle(scope).getPropertyValue('--alma-typography-body-md-fontsize').trim()};
        });
      },width));
    }
    const stats=field=>Object.fromEntries(['match','difference','different representation','missing link'].map(key=>[key,dimensions.filter(row=>row[field]===key).length]));
    return {scopes,bytes:{theme:Buffer.byteLength(theme),runtime:Buffer.byteLength(css)},standalone:stats('baseStatus'),explicit:stats('status'),widthChanges,dimensions};
  }
  const after=await audit(base,runtime);
  const before=process.env.ALMA_OLD_RUNTIME ? await audit(await read(process.env.ALMA_OLD_THEME),await read(process.env.ALMA_OLD_RUNTIME)) : undefined;
  const exports=Object.keys(components);
  const recipes=registry.recipes.filter(([name])=>exports.includes(name));
  const report={version:registry.version,platformVariants:registry.tokens.filter(([, ,v])=>v?.platform).map(([id])=>id),
    exports:exports.length,recipes,surfaceCatalog:registry.recipes.filter(([,n])=>n===Math.max(...registry.recipes.map(([,n])=>n))).length,
    usage:Object.fromEntries([...new Set(Object.values(direct).map(r=>r.status))].map(status=>[status,Object.values(direct).filter(r=>r.status===status).length])),
    direct,withoutSameName:Object.keys(direct).filter(key=>!byCss.has(key)).length,unlinked:Object.values(direct).filter(r=>!r.id).length,before,after};
  const dir=process.env.ALMA_AUDIT_DIR || '../../reports/product';
  await mkdir(dir,{recursive:true});
  await writeFile(dir+'/parity.json',JSON.stringify(report,null,2)+'\n');
  console.log('Vue parity',after.standalone,after.explicit,report.unlinked);
  for (const row of after.scopes) {
    const {height,compact,nested,font}=row;
    assert.deepEqual([height,compact,nested,font],row.profile==='desktop'?['36px','28px','36px','16px']:['44px','32px','44px','17px'],JSON.stringify(row));
  }
  assert.equal(after.explicit.difference,0,'Dimension differences in parity.json');
  assert.equal(report.usage['stale reference']??0,0);
  for (const id of ['label-md/font-size','label-md/line-height','body-md/font-size','body-sm/font-size','body-sm/line-height','component/default/archetypes/control/size/md/height','spacing/4','spacing/5','spacing/6','sizing/8','breakpoint/sm']) {
    assert.equal(after.dimensions.find(row=>row.id===id)?.status,'match',id);
  }
} finally { await browser.close(); }
