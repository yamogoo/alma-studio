import {expect, it} from 'vitest';
import {applySystemPreset, defaultConfig, type ThemeMode} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/normalizeConfig';
import {metaColorAliases, metaColorPath, metaColors, metaColorUses, replaceKeyColor, saveKeyColors} from '../src/theme/editor/metaColors';
import {initialize} from '../src/theme/editor/engine/project';
import {generateTokenDocument} from '../src/theme/editor/tokenIo';
import {writeAppearanceReference, resetAppearanceReference} from '../src/theme/editor/tokenAuthoringMutations';
import {setInteractiveBase} from '../src/theme/editor/interactiveInheritance';
import {SURFACE_MODEL_ROOT} from '../src/theme/semanticPath';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {registryCss, contractCssName} from '../src/theme/editor/dtcg/css';
import {changeColorScale} from '../src/theme/editor/specializedEditors';
import {selectRecipeStyles} from '../src/theme/editor/recipeStyles';
import {buildTheme} from '../src/theme/editor/engine/theme';

const base = SURFACE_MODEL_ROOT + '/intent/accent';
const surface = (state:string) => base + '/treatment/solid/prominence/low/state/' + state + '/background';
const consumers = ['indicator','highlight'].map(owner => 'theme/default/archetypes/' + owner + '/background');
const accent = metaColorPath('accent');
const ring = 'theme/default/archetypes/accessibility/focusRing/border';
const indicator = consumers[0]!;

it('links Focus Ring and Indicator to Accent by default, including mode changes, reset and key replacement',()=>{
  const {config}=initialize({});
  const uses=metaColorUses(config).get(accent);
  for (const id of [ring,indicator]) expect(uses?.has(id)).toBe(true);
  Object.assign(config.themes.default!.meta!.color!.accent,{
    light:'accent/550', dark:'info/400', lightOpacityRef:'opacity/40', fromSurface:{},
  });
  const initial=generateTokenDocument(config);
  expect(initial.theme.find(row=>row.id===accent)).toMatchObject({
    light:{colorRef:'accent/550',opacityRef:'opacity/40'}, dark:{colorRef:'info/400'},
  });
  for (const id of [ring,indicator]) {
    expect(initial.theme.find(row=>row.id===id)).toMatchObject({light:{colorRef:accent},dark:{colorRef:accent}});
    writeAppearanceReference(config,{id,label:id,light:accent,dark:accent},'dark','neutral/700');
  }
  const restored=initialize({draft:{version:2,config}}).config;
  const edited=generateTokenDocument(restored);
  for (const id of [ring,indicator]) {
    expect(edited.theme.find(row=>row.id===id)).toMatchObject({light:{colorRef:accent},dark:{colorRef:'neutral/700'}});
    resetAppearanceReference(restored,id,'dark');
  }
  replaceKeyColor(restored,'accent','info');
  const saved=normalizeEditorConfig(restored);
  const replaced=generateTokenDocument(saved);
  const info=metaColorPath('info');
  for (const id of [ring,indicator]) {
    expect(replaced.theme.find(row=>row.id===id)).toMatchObject({light:{colorRef:info},dark:{colorRef:info}});
  }
},30000);

it('upgrades only untouched modes of saved Alma defaults once',()=>{
  const {config}=initialize({});
  const background=config.themes.aliases.find(row=>row.id==='indicator/background')!;
  Object.assign(background,{light:'action/500',lightOrigin:'user',dark:'action/400',darkOrigin:'auto'});
  const restored=initialize({draft:{version:2,config}});
  expect(restored.migrated).toBe(true);
  expect(restored.config.themes.aliases.find(row=>row.id===background.id)).toMatchObject({
    light:'action/500',lightOrigin:'user',dark:accent,darkOrigin:'preset',
  });
  expect(initialize({draft:{version:2,config:restored.config}}).migrated).toBe(false);
});

function project() {
  const config = defaultConfig();
  applySystemPreset(config,'alma-default');
  const draft = normalizeEditorConfig(config);
  saveKeyColors(draft,[{name:'accent',light:'accent/500',dark:'accent/500'}]);
  for (const mode of ['light','dark'] as const) {
    setInteractiveBase(draft, base, mode, accent);
    for (const id of consumers) {
      writeAppearanceReference(draft,{id,label:id,light:'neutral/50',dark:'neutral/950'},mode,accent);
    }
  }
  return draft;
}

it('keeps one alias across Surface, Indicator and Highlight while deriving adjacent states', () => {
  const config = project();
  config.themes.default!.meta!.color!.accent.dark = 'success/600';
  const saved = normalizeEditorConfig(config);
  const doc = generateTokenDocument(saved);
  const ref = (path:string,mode:ThemeMode) => doc.theme.find(token=>token.id===path)![mode].colorRef;
  expect(doc.issues.filter(issue=>issue.severity==='error').slice(0,2)).toEqual([]);
  expect(ref(accent,'light')).toBe('accent/500');
  expect(ref(accent,'dark')).toBe('success/600');
  for(const id of [surface('default'),...consumers]) {
    expect(ref(id,'light'),id).toBe(accent);
    expect(ref(id,'dark'),id).toBe(accent);
  }
  expect(ref(surface('hover'),'dark')).toMatch(/^success\//);
  expect(ref(surface('hover'),'dark')).not.toBe('success/600');
  const result = buildTheme(saved, 'dark');
  expect(result.issues.filter(issue=>issue.severity==='error' && issue.message.includes(accent))).toEqual([]);
  const shared = result.generated.canonicalTheme.find(row=>row.id===accent)!;
  for(const path of [surface('default'),...consumers]) {
    expect(result.generated.canonicalTheme.find(row=>(row.exportId??row.id)===path)?.darkHex).toBe(shared.darkHex);
  }
},30000);

it('exports shared references in CSS, including the Surface base', () => {
  const config = project();
  const css = registryCss(readRegistry(config),{prefix:'alma'});
  expect(css).toContain('--alma-color-meta-accent: var(--alma-color-role-accent-500)');
  for(const id of [surface('default'),ring,...consumers]) {
    expect(css.split('\n').filter(line=>line.includes(contractCssName(id,'color')+':')).join('\n')).toContain('var(--alma-color-meta-accent)');
  }
},30000);

it('rejects cycles and duplicate names, migrates removed tones, and allows a per-mode reset', () => {
  const config = project();
  const items = metaColors(config);
  items.push({...items[0]});
  expect(()=>saveKeyColors(config,items)).toThrow(/duplicate/);
  items.pop();
  config.themes.default!.meta!.color!.accent.light = accent;
  expect(()=>metaColorAliases(config)).toThrow(/palette/);
  config.themes.default!.meta!.color!.accent.light = 'accent/500';
  changeColorScale(config,config.colors.steps.filter(step=>step!==500));
  expect(metaColors(config)[0].light).not.toBe('accent/500');
  resetAppearanceReference(config,consumers[0],'dark');
  const local = config.themes.default!.bindings!.find(row=>row.id===consumers[0])!;
  expect(local.light).toBe(accent);
  expect(local.darkOrigin).toBe('auto');
});

it('keeps variant foreground and border separate from a shared base and respects manual states', () => {
  const config = project();
  const variant = base + '/treatment/solid/prominence/high';
  setInteractiveBase(config,variant,'light',accent);
  config.themes.surfaceBases!.offsets={[variant]:{light:{hover:1,pressed:2}}};
  writeAppearanceReference(config,{id:surface('hover'),label:'Hover',light:'accent/600',dark:'accent/400'},'light','danger/700');
  config.themes.default!.meta!.color!.accent.light = 'success/500';
  const doc = generateTokenDocument(config);
  const ref = (id:string) => doc.theme.find(row=>row.id===id)!.light.colorRef;
  expect(ref(surface('hover'))).toBe('danger/700');
  expect(ref(variant+'/state/default/background')).toBe(accent);
  const button = doc.componentRecipes.find(recipe=>recipe.id==='Button')!;
  expect(selectRecipeStyles(button.styles).root.background).toEqual({token:variant+'/state/default/background'});
  expect(ref(variant+'/state/hover/background')).toBe('success/600');
  for (const channel of ['foreground','border']) expect(ref(variant+'/state/default/'+channel)).not.toBe(accent);
},15000);

it('migrates linked colors and composes key opacity with slot opacity once',()=>{
 const config=project();
 const rows=metaColors(config);
 delete config.themes.default!.meta;
 config.themes.metaColors=[{...rows[0],lightOpacityRef:'opacity/40'}];
 const saved=normalizeEditorConfig(config);
 expect(saved.themes.default!.meta!.color!.accent.lightOpacityRef).toBe('opacity/40');
 expect(saved.themes.metaColors).toBeUndefined();
 expect(saved.themes.componentOverrides).toHaveLength(0);
 saved.themes.default!.bindings!.find(row=>row.id===consumers[1])!.lightOpacityRef='opacity/80';
 const doc=generateTokenDocument(saved);
 expect(doc.theme.find(row=>row.id===accent)?.light.opacityRef).toBe('opacity/40');
 const css=registryCss(readRegistry(saved),{prefix:'alma'});
 expect(css).toContain('oklch(from var(--alma-color-meta-accent) l c h / calc(alpha * var(--alma-opacity-alpha-80)))');
},30000);

it('seeds every Surface intent from its own Low Solid base, preserving independent edits',()=>{
 const config=defaultConfig();
 applySystemPreset(config,'alma-default');
 setInteractiveBase(config,base,'light','info/600');
 const saved=normalizeEditorConfig(config);
 const rows=metaColors(saved);
 expect(rows.map(row=>row.name)).toEqual(['neutral','neutral-inverse','accent','action','danger','success','warning','info']);
 expect(rows.find(row=>row.name==='accent')?.light).toBe('info/600');
 const accent=saved.themes.default!.meta!.color!.accent;
 accent.light='warning/300';
 accent.fromSurface!.light=false;
 expect(metaColors(normalizeEditorConfig(saved)).find(row=>row.name==='accent')?.light).toBe('warning/300');
 saveKeyColors(saved,[]);
 expect(metaColors(normalizeEditorConfig(saved))).toEqual([]);
});

it('opens mixed drafts without losing current bindings or either authored value, then stays stable',()=>{
 const config=project();
 config.themes.metaColors=[
  {name:'accent',light:'danger/500',dark:'danger/400'},
  {name:'brand',light:'info/500',dark:'info/400'},
 ];
 const first=normalizeEditorConfig(config);
 expect(first.themes.metaColors).toBeUndefined();
 expect(first.themes.default!.meta!.color).toMatchObject({
  accent:{light:'accent/500'},'accent-legacy':{light:'danger/500'},brand:{dark:'info/400'}
 });
 expect(first.themes.surfaceBases!.branches[base].light).toBe(accent);
 const second=normalizeEditorConfig(JSON.parse(JSON.stringify(first)));
 expect(second.themes.default).toEqual(first.themes.default);
 expect(buildTheme(second,'light').generated.canonicalTheme.some(row=>row.id===accent)).toBe(true);
},30000);

it('links every Low default to its key including the per-mode opacity, and keeps the other mode independent',()=>{
 const config=defaultConfig();
 applySystemPreset(config,'alma-default');
 const saved=normalizeEditorConfig(config);
 expect(Object.keys(saved.themes.surfaceBases!.defaults!)).toHaveLength(8);
 const keys=metaColors(saved);
 for(const color of keys) color.lightOpacityRef='opacity/40';
 saveKeyColors(saved,keys);
 const doc=generateTokenDocument(saved);
 for(const [intent,ref] of Object.entries(saved.themes.surfaceBases!.defaults!)){
  const path=intent+'/treatment/solid/prominence/low/state/default/background';
  const row=doc.theme.find(row=>row.id===path)!;
  expect(row.light.colorRef,path).toBe(ref);
  expect(doc.theme.find(t=>t.id===ref)?.light.opacityRef).toBe('opacity/40');
  expect(doc.theme.find(t=>t.id===ref)?.dark.opacityRef).toBeUndefined();
 }
},20000);

it('moves Button, Indicator and Highlight together while retaining manual Disabled, slot opacity and a direct control',()=>{
 const config=project(), variant=base+'/treatment/solid/prominence/high';
 setInteractiveBase(config,variant,'light',accent);
 config.themes.surfaceBases!.offsets={[variant]:{light:{default:0,hover:1,pressed:2}}};
 const disabled=variant+'/state/disabled/background';
 writeAppearanceReference(config,{id:disabled,label:'Disabled',light:'neutral/500',dark:'neutral/500'},'light','neutral/400');
 config.themes.default!.bindings!.find(row=>row.id===consumers[1])!.lightOpacityRef='opacity/40';
 const reference='theme/default/archetypes/caret/foreground';
 writeAppearanceReference(config,{id:reference,label:'Reference',light:'accent/500',dark:'accent/500'},'light','accent/500');
 for(const step of [500,600]){
  config.themes.default!.meta!.color!.accent.light='accent/'+step;
  const doc=generateTokenDocument(config,false);
  const ref=(id:string)=>doc.theme.find(row=>row.id===id)!.light;
  const read=(id:string):string=>ref(id).colorRef===accent?ref(accent).colorRef:ref(id).colorRef;
  expect(['default','hover','pressed','disabled'].map(state=>read(variant+'/state/'+state+'/background'))).toEqual(['accent/'+step,'accent/'+(step+100),'accent/'+(step+200),'neutral/400']);
  expect(consumers.map(read)).toEqual(['accent/'+step,'accent/'+step]);
  expect(ref(consumers[1]).opacityRef).toBe('opacity/40');
  expect(read(reference)).toBe('accent/500');
  expect(config.themes.componentOverrides).toHaveLength(0);
 }
},30000);
