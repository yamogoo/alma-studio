import {expect,it} from 'vitest';
import {applySystemPreset,defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {generateTokenDocument} from '../src/theme/editor/tokenIo';
import {createColorMaterializer} from '../src/theme/colorMaterialization';
import {generateFoundations} from '../src/theme/editor/foundationGeneration';
import {backgroundBlur,backgroundEffectId} from '../src/theme/editor/backgroundEffects';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {registryCss} from '../src/theme/editor/dtcg/css';
import {SURFACE_MODEL_ROOT} from '../src/theme/semanticPath';

it('keeps Frost blur independent of sizing and supports per-step edits',()=>{
 const config=normalizeEditorConfig(defaultConfig());
 const appearance='alma-frost-light';
 const foundations=generateFoundations({...config.foundations,sizingBase:2,values:{'blur/2':18}});
 expect(backgroundBlur(config,appearance,'surface/solid',foundations)).toBe(12);
 expect(backgroundBlur(config,appearance,'card',foundations)).toBe(18);
 expect(backgroundBlur(config,appearance,'modal',foundations)).toBe(24);
 expect(backgroundBlur(config,'light','card',foundations)).toBe(0);
});

it('migrates matching legacy radii and preserves a custom sizing value',()=>{
 const input=normalizeEditorConfig(defaultConfig());
 const appearance='alma-frost-dark';
 const effects=input.axes!.appearance[appearance]!.backgrounds!;
 effects[backgroundEffectId('page')]!.blur='sizing/0';
 effects[backgroundEffectId('surface/solid')]!.blur='sizing/3';
 effects[backgroundEffectId('card')]!.blur='sizing/4';
 input.foundations.values={...input.foundations.values,'sizing/4':19};
 const config=normalizeEditorConfig(input);
 const migrated=config.axes!.appearance[appearance]!.backgrounds!;
 expect(migrated[backgroundEffectId('page')]!.blur).toBeUndefined();
 expect(migrated[backgroundEffectId('surface/solid')]!.blur).toBe('blur/1');
 expect(backgroundBlur(config,appearance,'card',generateFoundations(config.foundations))).toBe(19);
 expect(effects[backgroundEffectId('surface/solid')]!.blur).toBe('sizing/3');
});

it('inherits Alma colors, limits plane opacity and exports independent, Foundation-backed backdrop effects',()=>{
 const input=defaultConfig();applySystemPreset(input,'alma-default');
 const config=normalizeEditorConfig(input),before=structuredClone(config);
 const make=(appearance:string)=>generateTokenDocument({...config,axes:{...config.axes!,selection:{...config.axes!.selection,appearance}}});
 const colorResolver=(document:ReturnType<typeof make>)=>createColorMaterializer(document.theme.map(token=>({id:token.id,light:token.light.colorRef,dark:token.dark.colorRef,lightColorValue:token.light,darkColorValue:token.dark})),[...document.colors,...document.colorRoles],document.foundations,document.opacity);
 const background=`${SURFACE_MODEL_ROOT}/intent/accent/treatment/solid/prominence/low/state/default/background`;
 const foreground=background.replace('/background','/foreground');
 for(const mode of ['light','dark'] as const){
  const backgrounds=config.axes!.appearance[`alma-frost-${mode}`]!.backgrounds!;
  for(const [id,effect] of Object.entries(backgrounds)){
   expect(effect.opacity,id).toBe('opacity/40');
   expect(config.axes!.appearance[mode]!.backgrounds?.[id],id).toEqual({opacity:'opacity/80'});
  }
  const alma=make(mode),frost=make(`alma-frost-${mode}`),original=colorResolver(alma),glass=colorResolver(frost);
  expect(original.resolve(background,mode).a).toBe(.8);
  expect(glass.resolve(background,mode)).toEqual({...original.resolve(background,mode),a:.4});
  expect(glass.resolve(foreground,mode).a).toBe(original.resolve(foreground,mode).a);
  const subtle=background.replace('/solid/','/subtle/');
  expect(glass.resolve(subtle,mode).a).toBe(Math.min(original.resolve(subtle,mode).a,.4));
  for(const path of ['card/intent/neutral/treatment/solid/background','view/primary/background','panel/background','modal/background','popover/polarity/default/background'])expect(glass.resolve(`theme/default/archetypes/${path}`,mode).a,path).toBeLessThanOrEqual(.4);
  expect(alma.backgroundEffects.find(token=>token.id===backgroundEffectId('surface/solid'))?.value).toBe(0);
  expect(frost.backgroundEffects.find(token=>token.id===backgroundEffectId('surface/solid'))?.reference).toBe('blur/1');
 }
 expect(config).toEqual(before);
 const registry=readRegistry(config);
 const effect=registry.tokens.find(token=>token.metadata.id===backgroundEffectId('surface/solid'))!;
 expect(effect.variants?.appearance).toMatchObject({light:{value:0,unit:'px'},dark:{value:0,unit:'px'},'alma-frost-light':{alias:'blur/1'},'alma-frost-dark':{alias:'blur/1'}});
 const css=registryCss(registry,{prefix:'alma'});
 expect(css).toContain('--alma-effect-background-surface-treatment-solid-blur: var(--alma-effect-blur-1)');
 expect(css).toContain('--alma-effect-background-surface-treatment-solid-filter: blur(var(--alma-effect-background-surface-treatment-solid-blur))');
 expect(css).toContain('--alma-effect-background-surface-treatment-solid-filter: none');
 expect(css).toContain('[data-theme="alma-frost-dark"]');
},60000);
