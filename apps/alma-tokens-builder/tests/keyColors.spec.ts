import {it,expect,vi} from 'vitest';
import * as engines from '../src/theme/editor/engines';
import {applySystemPreset,defaultConfig,generateColors,generateColorRoles} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/normalizeConfig';
import {initialize} from '../src/theme/editor/engine/project';
import {scopeRegistry,validateThemeColors} from '../src/theme/editor/scopeColors';
import {emptyScopes} from '../src/theme/editor/themeScopes';
import {metaColorPath,offsetStep,replaceKeyColor,saveKeyColors,metaColors} from '../src/theme/editor/metaColors';
import {setInteractiveBase} from '../src/theme/editor/interactiveInheritance';
import {writeAppearanceReference} from '../src/theme/editor/tokenAuthoringMutations';
import {generateTokenDocument,importTokenDocument} from '../src/theme/editor/tokenIo';

const path='theme/default/models/surface/intent/accent/treatment/solid/prominence/high';
function fixture(){
 const config=defaultConfig();
 applySystemPreset(config,'alma-default');
 const draft=normalizeEditorConfig(config);
 const scopes=emptyScopes();
 scopes.definitions.push({id:'paper',domain:'ui',name:'Paper',values:{accent:'accent/600'}},
  {id:'copy',domain:'ui',name:'Copy',extends:'paper',values:{}});
 draft.themes.default!.scopes=scopes;
 saveKeyColors(draft,metaColors(draft).map(key=>key.name==='accent'?{name:'accent',label:'Accent',light:'accent/500',dark:'accent/400'}:key));
 setInteractiveBase(draft,path,'light','theme.color.accent');
 draft.themes.surfaceBases!.offsets={[path]:{light:{default:0,hover:1,pressed:2}}};
 for(const owner of ['indicator','highlight']){
  const id='theme/default/archetypes/'+owner+'/background';
  writeAppearanceReference(draft,{id,label:owner,light:'neutral/50',dark:'neutral/950'},'light','theme.color.accent');
 }
 return draft;
}

it('resolves stable authoring aliases, keeps UI domains independent, and never regenerates a palette on an edit',()=>{
 const spy=vi.spyOn(engines,'generateColors');
 try {
  const config=fixture();
  config.colors.sources[0].hex='#7960EF';
  const tokens=generateColors(config.colors);
  const roles=generateColorRoles(config.colors,tokens);
  const registry=scopeRegistry(config,[...roles,...tokens]);
  const theme=registry.authoring();
  expect(theme.color.accent).toMatchObject({keyId:'accent',kind:'roleStep',roleId:'accent',stepId:'500',path:metaColorPath('accent')});
  expect(registry.authoring('copy').color.accent).toMatchObject({stepId:'600',from:'paper'});
  expect(registry.authoring('dark').color.accent.stepId).toBe('400');
  expect(config.themes.surfaceBases!.branches[path].light).toBe(metaColorPath('accent'));
  const saved=config.themes.default!.meta!.color!.accent;
  const highlight='theme/default/archetypes/highlight/background';
  config.themes.transparency.overrides[highlight]={light:'alpha/40'};
  const before=generateTokenDocument(config,false);
  expect(before.theme.find(t=>t.id===highlight)?.light).toMatchObject({colorRef:metaColorPath('accent'),opacityRef:'opacity/40'});
  const count=spy.mock.calls.length;
  expect(count).toBeGreaterThan(0);
  saved.label='Primary brand';saved.light='accent/600';
  const after=generateTokenDocument(config,false);
  expect(after.theme.find(t=>t.id===highlight)?.light.opacityRef).toBe('opacity/40');
  expect(spy.mock.calls.length).toBe(count);
  expect(before.theme.find(row=>row.id===metaColorPath('accent'))!.light.colorRef).toBe('accent/500');
  expect(after.theme.find(row=>row.id===metaColorPath('accent'))!.light.colorRef).toBe('accent/600');
  const restored=importTokenDocument(JSON.stringify({config:after.config}));
  expect(restored.themes.default!.meta!.color!.accent).toMatchObject(saved);
  expect(restored.themes.transparency.overrides[highlight]?.light).toBe('alpha/40');
  const again=normalizeEditorConfig(restored,false);
  expect(generateTokenDocument(again,false).theme.find(t=>t.id===highlight)?.light.opacityRef).toBe('opacity/40');
  expect(restored.themes.surfaceBases!.offsets).toEqual(config.themes.surfaceBases!.offsets);
  expect(restored.themes.default!.scopes).toEqual(config.themes.default!.scopes);
  expect(restored.themes.componentOverrides??[]).toEqual([]);
 } finally {spy.mockRestore()}
},60000);

it('checks replacements and shifts against the actual scale of every named UI theme before commit',()=>{
 const config=fixture(),tokens=generateColors(config.colors),roles=generateColorRoles(config.colors,tokens);
 const verify=(draft:typeof config)=>validateThemeColors(draft,roles,tokens);
 const scopes=config.themes.default!.scopes!;
 scopes.definitions[0].values.danger='danger/1000';
 verify(config);
 const trial=structuredClone(config);
 replaceKeyColor(trial,'accent','danger');
 expect(()=>verify(trial)).toThrow(/danger.*Paper.*hover.*1000.*offset 1/);
 expect(config.themes.surfaceBases!.branches[path].light).toBe(metaColorPath('accent'));
 scopes.definitions[0].values.danger='danger/300';
 replaceKeyColor(config,'accent','danger');
 verify(config);
 expect(config.themes.surfaceBases!.branches[path].light).toBe(metaColorPath('danger'));
 expect(config.themes.default!.bindings!.every(row=>row.light===metaColorPath('danger'))).toBe(true);
 expect(()=>verify({...config,themes:{...config.themes,default:{...config.themes.default,meta:{color:{}}}}})).toThrow(/Missing key/);
 expect(()=>verify({...config,colors:config.colors,themes:{...config.themes,default:{...config.themes.default,
  meta:{color:{...config.themes.default!.meta!.color,danger:{light:'danger/4242',dark:'danger/400'}}}}}})).toThrow(/missing role step/);
 for(const [n,expected] of [[-1,400],[0,500],[1,550],[2,700]])expect(offsetStep('accent','accent/500',[400,500,550,700],n,path)).toBe('accent/'+expected);
 expect(()=>offsetStep('accent','accent/500',[400,500],.5,path)).toThrow();
});

it('restores projects without keys without introducing automatic bindings',()=>{
 const config=defaultConfig();
 applySystemPreset(config,'alma-default');
 const old=normalizeEditorConfig(config,false);
 const saved=initialize({draft:{version:2,config:old}}).config;
 expect(metaColors(saved)).toEqual([]);
 expect(saved.themes.surfaceBases?.defaults).toBeUndefined();
 const appearances=(input:typeof old)=>generateTokenDocument(input,false).theme.map(row=>[row.id,row.light,row.dark]);
 expect(appearances(saved)).toEqual(appearances(old));
},30000);

it('repairs the Button foreground locally without changing the shared source or its other consumers',async()=>{
 const {resolveSemanticForegrounds,evaluateContrast}=await import('../src/theme/editor/contrast');
 const key=metaColorPath('accent');
 const token=(id:string,light:string)=>({id,label:id,light,dark:light,lightOrigin:'user' as const,darkOrigin:'user' as const});
 const theme=[
  token(key,'accent/500'),
  token(path+'/state/default/background',key),
  {...token(path+'/state/default/foreground','neutral/0'),lightOrigin:'auto' as const,darkOrigin:'auto' as const},
  token('theme/default/archetypes/indicator/background',key),
  token('theme/default/archetypes/highlight/background',key),
 ];
 const graph={theme,foundations:[],opacity:[],colors:[
  {id:'white',name:'neutral/0',step:0,hex:'#FFFFFF'},
  {id:'lime',name:'accent/500',step:500,hex:'#D7F75B'},
  {id:'black',name:'neutral/1000',step:1000,hex:'#000000'},
 ]};
 const original=structuredClone(theme);
 const result=resolveSemanticForegrounds(graph,{strict:'AA',strictContrastTarget:'foreground'});
 expect(result[2].light).not.toBe('neutral/0');
 for(const i of [0,1,3,4])expect(result[i].light).toBe(original[i].light);
 expect(theme).toEqual(original);
 const pairs=evaluateContrast({...graph,theme:result}).filter(pair=>pair.foreground===theme[2].id);
 expect(pairs.length).toBeGreaterThan(0);
 expect(pairs.every(pair=>pair.status==='pass')).toBe(true);
});
