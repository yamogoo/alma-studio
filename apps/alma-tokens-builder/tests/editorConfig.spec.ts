import {describe,expect,it} from 'vitest';
import {defaultConfig,generateColors,generateColorRoles,generateFoundations,applySystemPreset,EXTENDED_COLOR_STEPS,STANDARD_COLOR_STEPS,systemPresets} from '../src/theme/editor/domain';
import {colorAtStep,hexToRgb} from '@alma-tokens/colors';
import {recoverProjectConfig} from '../src/theme/editor/configRecovery';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {changeColorScale,renamePalette,setPaletteSeed,paletteNameProblem} from '../src/theme/editor/specializedEditors';
import {generateTokenDocument} from '../src/theme/editor/tokenIo';
describe('editable project configuration',()=>{
 it('keeps authored primitive overrides while normalizing a stored project',()=>{const config=defaultConfig();config.foundations.values={'radius/2':13};const before=structuredClone(config),restored=normalizeEditorConfig(config);expect(restored.foundations.values?.['radius/2']).toBe(13);expect(config).toEqual(before);});
 it('adds Subhead to the previous complete typography set and preserves calibration',()=>{
  const legacy=defaultConfig();
  legacy.typography.enabledRoles=legacy.typography.enabledRoles.filter(role=>role!=='subhead');
  legacy.typography.calibration={'title-md':{fontSize:23},'subhead-lg':{fontSize:20},'subhead-md':{fontSize:14},'subhead-sm':{letterSpacing:2}};
  const restored=normalizeEditorConfig(legacy);
  expect(restored.typography.enabledRoles).toContain('subhead');
  expect(restored.typography.calibration).toEqual({'title-md':{fontSize:23},'subhead-sm':{letterSpacing:2}});
  expect(legacy.typography.calibration['subhead-lg']).toEqual({fontSize:20});
  expect(normalizeEditorConfig(restored).typography.enabledRoles.filter(role=>role==='subhead')).toHaveLength(1);
  legacy.typography.enabledRoles=['body'];
  expect(normalizeEditorConfig(legacy).typography.enabledRoles).toEqual(['body']);
 });
 it('migrates mixed seed scales into a common explicit tone inventory',()=>{
  const legacy=defaultConfig();
  legacy.schemaVersion=46;
  delete (legacy.colors as Partial<typeof legacy.colors>).steps;
  for(const source of legacy.colors.sources)source.scale=source.role==='Neutral'?'extended':'standard';
  const restored=normalizeEditorConfig(legacy);
  expect(restored.schemaVersion).toBe(49);
  expect(restored.colors.steps).toEqual(EXTENDED_COLOR_STEPS);
  expect(restored.colors.sources.every(source=>source.scale===undefined)).toBe(true);
  const palettes=generateColors(restored.colors);
  for(const source of restored.colors.sources)expect(palettes.filter(token=>token.name.startsWith(source.name+'/')).map(token=>token.step)).toEqual(EXTENDED_COLOR_STEPS);
  expect(normalizeEditorConfig(restored).colors.steps).toEqual(restored.colors.steps);
 });
 it('adds recovered authored stops to the shared generation without changing sampled colors',()=>{
  const legacy=defaultConfig();
  legacy.schemaVersion=46;
  delete (legacy.colors as Partial<typeof legacy.colors>).steps;
  const neutral=legacy.colors.sources.find(source=>source.role==='Neutral')!;
  legacy.colors.recovery={version:1,initialProfile:legacy.colors.profile,unresolved:[],roles:[{name:'neutral/150',sourceRef:neutral.name+'/150'}],palettes:[{
   name:neutral.name,seed:neutral.hex,profile:legacy.colors.profile,stops:[0,150,1000],values:{0:'#FAFAFA',150:'#C1C1C1',1000:'#060606'},meanError:0,confidence:'exact',role:'Neutral',roleConfidence:'alias',
  }]};
  const restored=normalizeEditorConfig(legacy);
  expect(restored.colors.steps).toContain(150);
  const palettes=generateColors(restored.colors);
  for(const source of restored.colors.sources)expect(palettes.filter(token=>token.name.startsWith(source.name+'/')).map(token=>token.step)).toEqual(restored.colors.steps);
  expect(palettes.find(token=>token.name===neutral.name+'/150')?.hex).toBe('#C1C1C1');
  expect(palettes.find(token=>token.name===neutral.name+'/0')?.hex).toBe('#FFFFFF');
  expect(palettes.find(token=>token.name===neutral.name+'/1000')?.hex).toBe('#000000');
  expect(restored.colors.recovery?.palettes[0].values['0']).toBe('#FAFAFA');
  expect(generateColorRoles(restored.colors,palettes).find(token=>token.name==='neutral/150')?.hex).toBe('#C1C1C1');
 });
 it('remaps removed stops in every generated theme and preserves the selected scale on reload',()=>{
  const config=normalizeEditorConfig(defaultConfig());
  const before=generateColorRoles(config.colors);
  expect(before.some(role=>role.step===25)).toBe(true);
  const removed=new Set(before.filter(role=>role.step===25||role.step===975).map(role=>role.name));
  changeColorScale(config,STANDARD_COLOR_STEPS);
  const restored=normalizeEditorConfig(config);
  expect(restored.colors.steps).toEqual(STANDARD_COLOR_STEPS);
  const refs=(value:unknown):string[]=>typeof value==='string'?[value]:value&&typeof value==='object'?Object.values(value).flatMap(refs):[];
  for(const value of [restored.themes,restored.axes?.appearance,restored.relationships]){
   expect(refs(value).filter(ref=>removed.has(ref))).toEqual([]);
  }
  for(const appearance of Object.keys(restored.axes!.appearance)){
   restored.axes!.selection.appearance=appearance;
   const document=generateTokenDocument(restored);
   const available=new Set([...document.colors,...document.colorRoles].map(token=>token.name));
   expect(document.colorRoles.every(role=>STANDARD_COLOR_STEPS.includes(role.step as never))).toBe(true);
   for(const token of document.theme)for(const mode of ['light','dark'] as const){
    const reference=token[mode].colorRef;
    expect(removed.has(reference)).toBe(false);
    if(/^([^/]+)\/\d+$/.test(reference))expect(available.has(reference),reference).toBe(true);
   }
  }
 },30000);
 it('uses actual recovered colors for remapping and preserves independently authored channels and opacity',()=>{
  const config=normalizeEditorConfig(defaultConfig());
  const neutral=config.colors.sources.find(source=>source.role==='Neutral')!;
  const family=neutral.name;
  config.colors.recovery={version:1,initialProfile:config.colors.profile,unresolved:[],roles:[
   {name:'neutral/25',sourceRef:`${family}/25`},
   {name:'neutral/50',sourceRef:`${family}/25`},
   {name:'neutral/975',sourceRef:`${family}/975`},
  ],palettes:[{
   name:family,seed:neutral.hex,profile:config.colors.profile,stops:[0,25,50,975,1000],values:{25:'#E6E6E6',50:'#E5E5E5',975:'#000000'},meanError:0,confidence:'exact',role:'Neutral',roleConfidence:'alias',
  }]};
  const values={light:'neutral/25',dark:'neutral/975',lightOpacityRef:'opacity/12',darkOpacityRef:'opacity/24'};
  const alias={id:'example',label:'neutral/25',...values,lightOrigin:'user' as const};
  config.themes.aliases.push(alias);
  config.themes.componentOverrides=[{...alias}];
  config.themes.stateOverrides={example:{...values}};
  config.themes.surfaceBases={version:1,branches:{example:{light:values.light,dark:values.dark}}};
  config.themes.extended.roles=[{id:'example',path:'example',label:'Example',interactive:false,statePattern:'alma-default',channels:['background'],values:{background:{...values}}}];
  config.themes.extended.code.overrides={example:{light:values.light,dark:values.dark}};
  config.axes!.appearance.light.colorOverrides.example=values.light;
  config.products=[{id:'example',name:'Example',slug:'example',tokens:[{id:'example',path:'example',type:'color',light:{ref:values.light,opacityRef:'opacity/12'},dark:{ref:'generated/alpha/neutral/975/24'}}]}];
  config.relationships!.content.card.contentNeutralBase={light:values.light,dark:values.dark};
  const samples=structuredClone(config.colors.recovery.palettes);
  changeColorScale(config,STANDARD_COLOR_STEPS);
  const expected={...values,light:'neutral/50',dark:'neutral/1000'};
  expect(alias).toMatchObject({...expected,label:'neutral/25',lightOrigin:'user'});
  expect(config.themes.componentOverrides[0]).toMatchObject(expected);
  expect(config.themes.stateOverrides.example).toEqual(expected);
  expect(config.themes.surfaceBases.branches.example).toEqual({light:expected.light,dark:expected.dark});
  expect(config.themes.extended.roles[0].values.background).toEqual(expected);
  expect(config.themes.extended.code.overrides.example).toEqual({light:expected.light,dark:expected.dark});
  expect(config.axes!.appearance.light.colorOverrides.example).toBe(expected.light);
  expect(config.products[0].tokens[0].light).toEqual({ref:expected.light,opacityRef:'opacity/12'});
  expect(config.products[0].tokens[0].dark.ref).toBe('generated/alpha/neutral/1000/24');
  expect(config.relationships!.content.card.contentNeutralBase).toEqual({light:expected.light,dark:expected.dark});
  expect(config.colors.recovery!.palettes).toEqual(samples);
  expect(generateColorRoles(config.colors).find(role=>role.name==='neutral/50')).toMatchObject({step:50,sourceRef:`${family}/50`,hex:'#E5E5E5'});
  expect(generateColorRoles(config.colors).some(role=>role.name==='neutral/25')).toBe(false);
 });
 it('defaults to HCT in new Alma projects and presets',()=>{
  const config=defaultConfig();
  expect(config.colors.profile).toBe('hct');
  for(const preset of ['alma-default','modern-ide'] as const){
   config.colors.profile='oklch';
   applySystemPreset(config,preset);
   expect(normalizeEditorConfig(config).colors.profile).toBe('hct');
  }
 });
 it('links Action and Neutral until a role is given a different palette name',()=>{
  const draft=defaultConfig();
  expect(draft.colors.sources.find(s=>s.id==='action')?.hex).toBe(draft.colors.sources.find(s=>s.id==='neutral')?.hex);
  applySystemPreset(draft,'alma-default');
  const config=normalizeEditorConfig(draft);
  const action=config.colors.sources.find(s=>s.id==='action')!;
  const neutral=config.colors.sources.find(s=>s.id==='neutral')!;
  for(const source of [action,neutral])expect(source).toMatchObject({name:'gray',hex:'#687076'});
  const tones=(role:string)=>generateColorRoles(config.colors).filter(token=>token.name.startsWith(role+'/')).map(token=>token.hex);
  const gray=tones('neutral');
  expect(gray.length).toBeGreaterThan(0);
  expect(tones('action')).toEqual(gray);
  setPaletteSeed(config,action,'#8E4EC6');
  expect(tones('action')).not.toEqual(gray);
  expect(tones('neutral')).toEqual(tones('action'));
  renamePalette(config,action,'ocean');
  setPaletteSeed(config,action,'#2E90FA');
  expect(neutral).toMatchObject({name:'gray',hex:'#8E4EC6'});
  expect(tones('action')).not.toEqual(tones('neutral'));
  expect(paletteNameProblem(config,action,'Gray')).toBeUndefined();
  renamePalette(config,action,' Gray ');
  expect(action).toMatchObject({name:'gray',role:'Action',hex:neutral.hex});
  expect(tones('action')).toEqual(tones('neutral'));
  expect(generateColors(config.colors).filter(token=>token.name==='gray/500')).toHaveLength(1);
  expect(normalizeEditorConfig(config).colors.sources).toEqual(config.colors.sources);
 });
 it('keeps semantic neutral references when linking a palette named neutral',()=>{
  const config=defaultConfig();
  const neutral=config.colors.sources.find(s=>s.id==='neutral')!;
  const before=structuredClone(config.themes.aliases);
  renamePalette(config,neutral,'accent');
  expect(config.themes.aliases).toEqual(before);
  expect(generateColorRoles(config.colors).find(t=>t.name==='neutral/0')?.sourceRef).toBe('accent/0');
 });
 it('prefers HCT for an ambiguous seed while recognizing sampled OKLCH tones',()=>{
  const seed=defaultConfig().colors.sources[0];
  const recover=(steps:number[])=>recoverProjectConfig({
   collections:[{id:'colors',name:'Colors',defaultModeId:'base',modes:[{modeId:'base',name:'Base'}]}],
   variables:steps.map(step=>{
    const {r,g,b}=hexToRgb(colorAtStep(seed,'oklch',step));
    return {id:String(step),name:'blue/'+step,collectionId:'colors',resolvedType:'COLOR',
     valuesByMode:{base:{r:r/255,g:g/255,b:b/255}}};
   }),
  }).colors;
  expect(recover([500]).profile).toBe('hct');
  expect(recover([200,500,800]).profile).toBe('oklch');
 });
 it('preserves saved OKLCH palettes and keeps their role names when switching to HCT',()=>{
  const config=normalizeEditorConfig(defaultConfig());
  config.colors.profile='oklch';
  const original=generateColorRoles(config.colors);
  const saved=normalizeEditorConfig(config);
  expect(saved.colors.profile).toBe('oklch');
  expect(generateColorRoles(saved.colors)).toEqual(original);
  config.colors.profile='hct';
  const restored=normalizeEditorConfig(config);
  expect(restored.colors.profile).toBe('hct');
  const generated=generateColorRoles(restored.colors);
  expect(generated.map(token=>token.name)).toEqual(original.map(token=>token.name));
  expect(generated.map(token=>token.hex)).not.toEqual(original.map(token=>token.hex));
  expect(restored.themes.aliases).toEqual(config.themes.aliases);
  for(const appearance of Object.keys(restored.axes!.appearance)){
   restored.axes!.selection.appearance=appearance;
   const document=generateTokenDocument(restored);
   expect(document.issues.filter(issue=>issue.severity==='error')).toEqual([]);
   if(appearance.endsWith('-contrast'))expect(document.appearanceContext.checks.fail).toBe(0);
  }
 },30000);
 it('retires the Material system preset and retains legacy editable color calibration',()=>{
  expect(systemPresets.map(preset=>preset.id)).toEqual(['alma-default','modern-ide','ios']);
  const config=defaultConfig();
  config.systemPresetId='material';config.platform.starter='material';config.platform.adapter='material3';config.colors.profile='material';
  const palettes=generateColors(config.colors);
  const restored=normalizeEditorConfig(config);
  expect(restored.systemPresetId).toBe('custom');
  expect(restored.platform.starter).toBe('custom');
  expect(restored.colors.profile).toBe('material');
  expect(generateColors(restored.colors)).toEqual(palettes);
 });
 it('migrates the desktop sizing insertion without changing authored geometry or Foundation values',()=>{
  const draft=defaultConfig();applySystemPreset(draft,'alma-default');
  const current=normalizeEditorConfig(draft);
  current.foundations.values={...current.foundations.values,'sizing/4':18};
  const geometry=generateTokenDocument(current);
  const legacy=JSON.parse(JSON.stringify(current).replace(/"sizing\/([4-9])"/g,(_,step)=>`"sizing/${Number(step)-1}"`)) as typeof current;
  legacy.schemaVersion=47;
  const restored=normalizeEditorConfig(legacy);
  expect(restored.schemaVersion).toBe(49);
  expect(restored.foundations.values?.['sizing/4']).toBe(18);
  expect(generateFoundations(restored.foundations).find(token=>token.name==='sizing/3')?.value).toBe(12);
  expect(restored.components.dimensions).toEqual(current.components.dimensions);
  expect(restored.axes!.density).toEqual(current.axes!.density);
  expect(generateTokenDocument(restored).components).toEqual(geometry.components);
  expect(normalizeEditorConfig(restored).components.dimensions).toEqual(restored.components.dimensions);
 });
 it('retains profile-local sizing overrides while migrating HMI and web projects',()=>{
  for(const [profile,expected] of [['hmi','sizing/5'],['web','sizing/3']] as const){
   const legacy=defaultConfig();legacy.schemaVersion=47;legacy.foundations.profile=profile;
   legacy.foundations.values={'sizing/3':26};
   legacy.components.dimensions.control.md.height='sizing/3';
   legacy.components.dimensions.control.md.minHeight='sizing/3';
   const restored=normalizeEditorConfig(legacy);
   expect(restored.foundations.values?.[expected]).toBe(26);
   expect(restored.components.dimensions.control.md.height).toBe(expected);
  }
 });
 it('rejects newer projects before changing their contents',()=>{const config=defaultConfig();config.schemaVersion=999;const before=structuredClone(config);expect(()=>normalizeEditorConfig(config)).toThrow('newer');expect(config).toEqual(before);});
 it('migrates legacy AA flags and preserves an explicitly selected AAA mode',()=>{
  const legacy=defaultConfig();legacy.schemaVersion=45;delete legacy.themes.strictContrast;legacy.themes.enforceWcagAA=true;
  const restored=normalizeEditorConfig(legacy);
  expect(restored.schemaVersion).toBe(49);
  expect(restored.themes.strictContrast).toBe('AA');
  expect(restored.themes.enforceWcagAA).toBeUndefined();
  expect(legacy.themes.enforceWcagAA).toBe(true);
  restored.themes.strictContrast='AAA';
  expect(normalizeEditorConfig(restored).themes.strictContrast).toBe('AAA');
  legacy.themes.enforceWcagAA=false;
  expect(normalizeEditorConfig(legacy).themes.strictContrast).toBe('off');
 });
});
