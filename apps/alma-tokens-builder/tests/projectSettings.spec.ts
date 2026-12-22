import {effectCollection,effectRoot} from '../src/theme/editor/metaEffects';
import {extendedRoleTokenPath,type ExtendedSemanticRole} from '../src/theme/editor/domain';
import {it,expect} from 'vitest';
import {ALMA_INTERACTION_STATES as states,defaultConfig} from '../src/theme/editor/domain';
import {RECIPES} from '../src/theme/editor/tokenArchitecture';
import {createTarget,initialInteraction,resolveStates,deviceInput,inputs,decide,minimum,projectContext,problems} from '../src/theme/editor/projectInteraction';
import {normalizeEditorConfig} from '../src/theme/editor/normalizeConfig';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {componentSheets} from '../src/theme/editor/dtcg/recipeCss';
import {services} from '../src/theme/editor/engine/services';
import {fullSystem} from '../src/theme/editor/dtcg/recipeCss';
import {writeFileSync} from 'node:fs';

it('resolves each owner independently and ignores order and disabled targets',()=>{
 const p=initialInteraction(defaultConfig());
 const hybrid=createTarget('desktop');
 hybrid.profile='Hybrid';
 expect(minimum(hybrid)).toEqual({value:44,unit:'px'});
 const mobile=createTarget('mobile');
 p.targets.push(mobile);
 const expected:Record<string,number[]>={Button:[6,5],Input:[5,4],Menu:[7,6],Slider:[3,3],Icon:[1,1]};
 for(const [owner,counts] of Object.entries(expected)){
  const contract=RECIPES.find(r=>r.id===owner)!.stateModel;
  const result=resolveStates(p,owner,contract);
  expect([resolveStates(p,owner,contract,'desktop').shared.length,resolveStates(p,owner,contract,'mobile').shared.length,result.shared.length],owner+' '+contract).toEqual([counts[0],counts[1],counts[1]]);
  expect(resolveStates({...p,targets:[...p.targets].reverse()},owner,contract).shared).toEqual(result.shared);
 }
 expect(['desktop','mobile',undefined].map(id=>resolveStates(p,'Surface',states,id).shared.length)).toEqual([6,5,5]);
 const same=createTarget('mobile','mobile-2');
 p.targets.push(same);
 expect(resolveStates(p,'Surface',states).shared).toEqual(states.filter(s=>s!=='hover'));
 same.enabled=false;
 const hmi=createTarget('rotary');
 p.targets.push(hmi);
 expect(minimum(hmi)).toBeUndefined();
 expect(decide(p,hmi,'focused','Surface').required).toBe(true);
 hmi.overrides.inputs=[{...deviceInput('rotary'),hold:false}];
 expect(decide(p,hmi,'pressed','Surface').allowed).toBe(false);
 mobile.overrides.inputs=[...inputs(mobile),{...deviceInput('mouse'),optional:true}];
 expect(decide(p,mobile,'hover','Surface').conditional).toBe(true);
 expect(resolveStates(p,'Surface',states).extra).toEqual(['hover','pressed']);
 hmi.enabled=false;
 expect(resolveStates(p,'Surface',states).shared).toEqual(states);
 p.states.focused='off';expect(problems(p).join()).toContain('Required');
 for(const t of p.targets)t.enabled=false;
 expect(resolveStates(p,'Surface',states).shared).toEqual([]);
 expect(problems(p).length).toBeGreaterThan(0);
});
it('preserves legacy sizes, user metadata and canonical states across restore',()=>{
 const {config}=services.initialize({});
 delete config.settings!.interaction;
 config.platform.interaction.minTargetSize=37;
 const legacy=initialInteraction(config,true);
 expect(legacy.conflict).toEqual({platform:37,axis:32});
 expect(resolveStates(legacy,'Surface',states).shared).toEqual(states);
 const before=structuredClone(config);
 const project=initialInteraction(config);
 config.settings!.interaction=project;
 delete project.conflict;
 project.targets.push(createTarget('mobile'));
 project.targets[1].overrides.minimum={value:57,unit:'px'};
 project.targets[1].overrides.cells={'theme/default/models/surface/intent/action/treatment/solid/prominence/low/state/hover/background':{light:'danger/500'}};
 const next=normalizeEditorConfig(config,false);
 expect(normalizeEditorConfig(next,false).settings).toEqual(next.settings);
 expect(next.settings!.interaction).toEqual(project);
 expect(next.themes.states).toEqual(states);
 expect(next.foundations).toEqual(before.foundations);
 const working=structuredClone(next);
 projectContext(working,'mobile');
 expect(working.platform.interaction.minTargetSize).toBe(57);
 expect(working.axes!.platform.mobile.minTargetSize).toBe(57);
 expect(next.platform.interaction.minTargetSize).toBe(37);
 expect(next.axes!.platform.mobile.minTargetSize).toBe(before.axes!.platform.mobile.minTargetSize);
 project.targets[0].preset.version=99;
 expect(()=>normalizeEditorConfig(config,false)).toThrow(/preset version/);
});
it('restores scoped overrides and inherits the correct default effect even for nested interactive roles',()=>{
 const {config}=services.initialize({});
 const project=config.settings!.interaction!;
 project.targets.push(createTarget('mobile'));
 const desktop=project.targets[0];
 const root='theme/default/models/surface/intent/action/treatment/solid/prominence/low';
 const role:ExtendedSemanticRole={id:'axis',path:'chart/axis',label:'Axis',channels:['foreground','effect'],
   values:{foreground:{light:'neutral/950',dark:'neutral/50'}},interactive:true,statePattern:'alma-default',
   effect:{default:{light:'shadow/elevation-low'}}};
 config.themes.extended.roles.push(role);
 config.themes.default!.surfaceEffects={[root]:{default:{light:'shadow/elevation-low'}}};
 const hover=root+'/state/hover/effect',pressed=root+'/state/pressed/effect';
 const nested=extendedRoleTokenPath(role,'effect','default');
 desktop.overrides.cells={
   [root+'/state/default/effect']:{light:'shadow/elevation-medium'},
   [hover]:{light:'shadow/elevation-high'},
   [pressed]:{light:'inherit'},
   [nested]:{light:'shadow/elevation-high'},
 };
 const restored=normalizeEditorConfig(config,false);
 expect(restored.settings!.interaction!.targets[0].overrides.cells).toEqual(desktop.overrides.cells);
 const shared=effectCollection(restored);
 expect(shared.tokens[hover]).toBeUndefined();
 expect(shared.tokens[pressed].light).toBe(effectRoot+'shadow/elevation-low');
 const working=structuredClone(restored);
 projectContext(working,'desktop');
 const scoped=effectCollection(working);
 desktop.enabled=false;
 project.defaultTargetId='mobile';
 desktop.overrides.cells[hover].dark='glow/missing';
 const built=services.build({config,appearance:'light',targetId:'mobile'});
 expect(built.issues.filter(i=>i.message.includes('glow/missing'))).toHaveLength(1);
 expect(config.settings!.interaction!.targets).toHaveLength(2);
 expect(scoped.tokens[hover].light).toBe(effectRoot+'shadow/elevation-high');
 expect(scoped.tokens[pressed].light).toBe(effectRoot+'shadow/elevation-medium');
 expect(scoped.tokens[extendedRoleTokenPath(role,'effect','pressed')].light).toBe(effectRoot+'shadow/elevation-high');
});
it('filters active recipe rules before generating CSS and keeps all authoring data',async()=>{
 const {config}=services.initialize({});
 const project=config.settings!.interaction!;
 project.targets.push(createTarget('mobile'));
 const source=JSON.stringify(config);
 for(const id of ['mobile','desktop',undefined]){
  const copy=structuredClone(config);
  projectContext(copy,id);
  const registry=readRegistry(copy,'srgb',{appearanceIds:['light']});
  const button=registry.componentRecipes!.find(r=>r.id==='Button')!;
  expect(button.stateModel.includes('hover')).toBe(id==='desktop');
  expect(button.styles.compoundVariants.some(c=>c.when.state==='hover')).toBe(id==='desktop');
  const sheet=componentSheets({...registry,componentRecipes:[button]},{prefix:'alma'})[0];
  expect(sheet.css.includes(':hover')).toBe(id==='desktop');
 }
 expect(JSON.stringify(config)).toEqual(source);
 if(process.env.PROJECT_ZIP){
  Object.assign(project.themeTransition,{duration:400,easing:'linear',mode:'Blend'});
  project.output='Targeted';project.outputIds=['desktop','mobile'];
  const blob=await services.web({config,selection:{...fullSystem,selected:['Button','Input','Menu']},appearance:'light',density:'default',prefix:'alma',contrast:false,appearanceIds:['light','dark']});
  writeFileSync(process.env.PROJECT_ZIP,new Uint8Array(await blob.arrayBuffer()));
 }
},90000);
