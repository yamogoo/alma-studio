import {expect,it} from 'vitest';
import {createColorMaterializer} from '../src/theme/color-materialization';
import {SURFACE_MODEL_ROOT} from '../src/theme/semantic-path';
import {applySystemPreset,defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {generateTokenDocument} from '../src/theme/editor/token-io';
import {appearanceColorIsOverridden,resetAppearanceReference,writeAppearanceReference} from '../src/theme/editor/token-authoring-mutations';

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


it('gives Surface defaults 100%, 12% and 8% background opacity across all prominence levels',()=>{
 const draft=defaultConfig();
 applySystemPreset(draft,'alma-default');
 const config=normalizeEditorConfig(draft);
 const defaults={solid:100,subtle:12,transparent:8};
 for(const [treatment,opacity] of Object.entries(defaults))expect(config.opacity.find(role=>role.id===`opacity/surface/treatment/${treatment}/state/default/background`)?.reference).toBe(`opacity/${opacity}`);
 const transparentBorderRoles=config.opacity.filter(role=>/^opacity\/surface\/treatment\/transparent\/state\/[^/]+\/border$/.test(role.id));
 expect(transparentBorderRoles).toHaveLength(6);
 for(const role of transparentBorderRoles)expect(role.reference).toBe('opacity/100');
 const document=generateTokenDocument(config);
 const materializer=createColorMaterializer(document.theme.map(token=>({id:token.id,light:token.light.colorRef,dark:token.dark.colorRef,lightColorValue:token.light,darkColorValue:token.dark})),[...document.colors,...document.colorRoles],document.foundations,document.opacity);
 for(const [treatment,opacity] of Object.entries(defaults)){
  const backgrounds=document.theme.filter(token=>token.id.startsWith(SURFACE_MODEL_ROOT+'/')&&token.id.includes(`/treatment/${treatment}/`)&&token.id.endsWith('/state/default/background'));
  expect(backgrounds).toHaveLength(24);
  for(const token of backgrounds)for(const mode of ['light','dark'] as const)expect(materializer.resolve(token.id,mode).a).toBeCloseTo(opacity/100);
 }
 const transparentBorders=document.theme.filter(token=>token.id.startsWith(SURFACE_MODEL_ROOT+'/')&&token.id.includes('/treatment/transparent/')&&token.id.endsWith('/border'));
 expect(transparentBorders).toHaveLength(144);
 for(const token of transparentBorders)for(const mode of ['light','dark'] as const)expect(materializer.resolve(token.id,mode).a).toBe(1);
 const hover=`${SURFACE_MODEL_ROOT}/intent/action/treatment/transparent/prominence/low/state/hover/background`;
 expect(materializer.resolve(hover,'light').a).toBeCloseTo(.08);
},15000);
