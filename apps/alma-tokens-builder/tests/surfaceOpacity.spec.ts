import {expect,it} from 'vitest';
import {createColorMaterializer} from '../src/theme/colorMaterialization';
import {SURFACE_MODEL_ROOT} from '../src/theme/semanticPath';
import {applySystemPreset,defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {generateTokenDocument} from '../src/theme/editor/tokenIo';
import {appearanceColorIsOverridden,resetAppearanceReference,writeAppearanceReference} from '../src/theme/editor/tokenAuthoringMutations';

it('shares state opacity globally and preserves independent local opacity overrides',()=>{
 const config=normalizeEditorConfig(defaultConfig());
 config.themes.statePattern.strategy='alpha-overlay';
 config.components.enabled=[];
 const role=config.opacity.find(token=>token.id==='opacity/surface/treatment/solid/state/hover/background')!;
 role.reference='opacity/80';
 const path=(intent:string,prominence:string,state='hover')=>`${SURFACE_MODEL_ROOT}/intent/${intent}/treatment/solid/prominence/${prominence}/state/${state}/background`;
 const low=path('action','low'), high=path('danger','high'), shared=path('success','medium');
 config.themes.transparency.overrides[low]={light:'alpha/80'};
 config.themes.transparency.overrides[high]={dark:'alpha/80'};
 writeAppearanceReference(config,{id:low,label:'Background',light:'action/500',dark:'action/500'},'light','action/600');
 expect(appearanceColorIsOverridden(config,low,'light')).toBe(true);
 resetAppearanceReference(config,low,'light',false);
 expect(appearanceColorIsOverridden(config,low,'light')).toBe(false);
 expect(config.themes.transparency.overrides[low].light).toBe('alpha/80');
 // Authored opacity remains fixed even if it initially equals the shared role.
 role.reference='opacity/64';
 const document=generateTokenDocument(config);
 const materializer=createColorMaterializer(document.theme.map(token=>({id:token.id,light:token.light.colorRef,dark:token.dark.colorRef,lightColorValue:token.light,darkColorValue:token.dark})),[...document.colors,...document.colorRoles],document.foundations,document.opacity);
 expect(materializer.resolve(low,'light').a).toBeCloseTo(.8);
 expect(materializer.resolve(low,'dark').a).toBeCloseTo(.64);
 expect(materializer.resolve(high,'dark').a).toBeCloseTo(.8);
 expect(materializer.resolve(high,'light').a).toBeCloseTo(.64);
 expect(materializer.resolve(shared,'light').a).toBeCloseTo(.64);
 const {a:_,...hoverColor}=materializer.resolve(low,'light');
 const {a:__,...defaultColor}=materializer.resolve(path('action','low','default'),'light');
 expect(hoverColor).toEqual(defaultColor);

 delete config.themes.transparency.overrides[low];
 delete config.themes.transparency.overrides[high];
 const reset=generateTokenDocument(config);
 expect(reset.theme.find(token=>token.id===low)?.light.opacityRef).toBe(role.id);
 expect(reset.theme.find(token=>token.id===high)?.dark.opacityRef).not.toBe('opacity/80');
},15000);


it.each(['light','dark'] as const)('caps Alma %s Surface backgrounds at 80% across all prominence levels',mode=>{
 const draft=defaultConfig();
 applySystemPreset(draft,'alma-default');
 const config=normalizeEditorConfig(draft);
 const defaults={solid:100,subtle:12,transparent:8};
 for(const [treatment,opacity] of Object.entries(defaults))expect(config.opacity.find(role=>role.id===`opacity/surface/treatment/${treatment}/state/default/background`)?.reference).toBe(`opacity/${opacity}`);
 const transparentBorderRoles=config.opacity.filter(role=>/^opacity\/surface\/treatment\/transparent\/state\/[^/]+\/border$/.test(role.id));
 expect(transparentBorderRoles).toHaveLength(6);
 for(const role of transparentBorderRoles)expect(role.reference).toBe('opacity/100');
 config.axes!.selection.appearance=mode;
 const document=generateTokenDocument(config);
 const materializer=createColorMaterializer(document.theme.map(token=>({id:token.id,light:token.light.colorRef,dark:token.dark.colorRef,lightColorValue:token.light,darkColorValue:token.dark})),[...document.colors,...document.colorRoles],document.foundations,document.opacity);
 for(const [treatment,opacity] of Object.entries(defaults)){
  const backgrounds=document.theme.filter(token=>token.id.startsWith(SURFACE_MODEL_ROOT+'/')&&token.id.includes(`/treatment/${treatment}/`)&&token.id.endsWith('/state/default/background'));
  expect(backgrounds).toHaveLength(24);
  for(const token of backgrounds)expect(materializer.resolve(token.id,mode).a).toBeCloseTo(Math.min(opacity,80)/100);
 }
 const transparentBorders=document.theme.filter(token=>token.id.startsWith(SURFACE_MODEL_ROOT+'/')&&token.id.includes('/treatment/transparent/')&&token.id.endsWith('/border'));
 expect(transparentBorders).toHaveLength(144);
 for(const token of transparentBorders)expect(materializer.resolve(token.id,mode).a).toBe(1);
 const hover=`${SURFACE_MODEL_ROOT}/intent/action/treatment/transparent/prominence/low/state/hover/background`;
 expect(materializer.resolve(hover,mode).a).toBeCloseTo(.08);
},15000);

it('backfills only missing root roles and keeps the entire group separate from color alpha',()=>{
 const draft=defaultConfig();
 const id='opacity/surface/treatment/transparent/state/hover/root';
 draft.opacity=draft.opacity.filter(role=>!role.id.endsWith('/root'));
 draft.opacity.push({id,reference:'opacity/40'});
 const restored=normalizeEditorConfig(normalizeEditorConfig(draft));
 const roots=restored.opacity.filter(role=>role.id.endsWith('/root'));
 expect(roots).toHaveLength(18);
 expect(roots.filter(role=>role.reference!=='opacity/100')).toEqual([{id,reference:'opacity/40'}]);
 expect(restored.opacity.filter(role=>!role.id.endsWith('/root'))).toEqual(draft.opacity.filter(role=>!role.id.endsWith('/root')));
 const document=generateTokenDocument(restored,false);
 expect(document.opacity.find(role=>role.id===id)).toMatchObject({reference:'opacity/40',$type:'number'});
 expect(document.theme.some(row=>row.light.opacityRef===id||row.dark.opacityRef===id)).toBe(false);
},15000);
