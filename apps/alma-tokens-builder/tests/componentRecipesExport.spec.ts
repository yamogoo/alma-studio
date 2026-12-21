import {expect,it} from 'vitest';
import {selectRecipeStyles} from '../src/theme/editor/recipeStyles';
import type {ComponentRecipeRecord} from '../src/theme/editor/componentRecipes';
import {applySystemPreset,defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {CONCRETE_COMPONENTS,RECIPES} from '../src/theme/editor/tokenArchitecture';
import {generateTokenDocument,exportComponentRecipes,exportTokenStylesheet} from '../src/theme/editor/tokenIo';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {prepareSelectedExport} from '../src/theme/editor/exportWorkspace';
import {prepareRegistry,resolvePackage,buildPackage,buildDiff} from '../src/theme/editor/dtcg/package';
import {canonicalComponentRecipes,COMPONENT_RECIPES_EXTENSION,COMPONENT_RECIPES_FILE} from '../src/theme/editor/dtcg/recipes';
import {flatten} from '../src/theme/editor/dtcg/graph';
import {validateDocument} from '../src/theme/editor/dtcg/validator';
import {sha256} from '../src/theme/editor/dtcg/zip';

function checkStyleReferences(recipe: ComponentRecipeRecord) {
 const refs=new Set(Object.values(recipe.tokenRefs).flat());
 function visit(value:unknown) {
  if(!value||typeof value!=='object')return;
  if('token' in value) expect(refs.has(String(value.token)),recipe.id+' '+value.token).toBe(true);
  for(const child of Object.values(value))visit(child);
 }
 visit(recipe.styles);
}

it('exports declared component recipes with real token references, including recipes without materialized aliases',async()=>{
 const config=normalizeEditorConfig(defaultConfig());
 const graph=generateTokenDocument(config);
 expect(graph.componentRecipes.map(recipe=>recipe.id)).toEqual(RECIPES.map(recipe=>recipe.id));
 expect(graph.componentRecipes.flatMap(recipe=>recipe.contract?[recipe.contract.id]:[])).toEqual(CONCRETE_COMPONENTS.map(component=>component.id));
 const graphIds=new Set([...graph.foundations.map(token=>token.name),...graph.backgroundEffects.map(token=>token.id),...graph.components.map(token=>token.id),...graph.theme.map(token=>token.id),...graph.themeGeometry.map(token=>token.id),...graph.typography.map(token=>`typography/${token.id}`)]);
 for(const recipe of graph.componentRecipes){
  checkStyleReferences(recipe);
  expect(recipe.styles.partial,recipe.id).toBeUndefined();
  expect(recipe.styles.base.root).toBeDefined();
  expect(recipe.styles.size[recipe.styles.defaults.size]).toBeDefined();
  expect(Object.keys(recipe.styles.base)).toEqual(recipe.slots);
  for(const id of Object.values(recipe.tokenRefs).flat())expect(graphIds.has(id),id).toBe(true);
  for(const binding of recipe.contract?.appearanceBindings??[])expect(recipe.tokenRefs.appearance).toContain(binding.source);
 }
 expect(graph.componentRecipes.find(recipe=>recipe.id==='Button')?.tokenRefs.materialized.length).toBeGreaterThan(0);
 const menu=graph.componentRecipes.find(recipe=>recipe.id==='Menu')!;
 expect(menu.contract?.enabled).toBe(false);
 expect(menu.tokenRefs.materialized).toEqual([]);
 expect(menu.tokenRefs.appearance.length).toBeGreaterThan(0);
 const downloaded=JSON.parse(exportComponentRecipes(config));
 expect(downloaded.schemaVersion).toBe(2);
 const input=selectRecipeStyles(graph.componentRecipes.find(r=>r.id==='Input')!.styles,{treatment:'solid',validation:'invalid',state:'focused'});
 expect(input.placeholder.color).toEqual({token:'theme/default/control/input/treatment/solid/intent/danger/placeholder/state/focused/foreground'});
 expect(downloaded.recipes).toEqual(JSON.parse(JSON.stringify(graph.componentRecipes)));

 const registry=readRegistry(config);
 expect(registry.axes.appearance.contexts).toEqual(expect.arrayContaining(['light','dark']));
 expect(registry.axes.appearance.contexts).toHaveLength(4);
 expect(Object.keys(registry.appearanceContexts!).sort()).toEqual(['alma-frost-dark','alma-frost-light','dark','light']);
 const options={prefix:'alma',layers:['component'] as const};
 const exportOptions={...options,layers:[...options.layers]};
 const prepared=prepareRegistry(registry,exportOptions);
 const recipes=prepared.componentRecipes!;
 expect(recipes.recipes.length).toBe(RECIPES.length);
 for(const record of recipes.recipes)checkStyleReferences(record);
 const button=recipes.recipes.find(r=>r.id==='Button')!;
 expect(button.styles.base.root.fontSize).toEqual({token:'label-md/font-size'});
 expect(button.styles.base.root.fontFamily).toEqual({token:'label-md/font-family'});
 expect(button.styles.size.md.root.borderRadius).toEqual({token:'component/default/control/button/size/lg/radius'});
 for(const [size, {root}] of Object.entries(button.styles.size)){
  expect(root.paddingInline).toEqual(root.paddingBlock);
  expect(root.paddingBlock).toEqual({token:`component/default/control/button/size/${size}/paddingBlock`});
  const inline = {token:`component/default/control/button/size/${size}/paddingInline`};
  const leading = selectRecipeStyles(button.styles, {size, insetInlineStart:'default'}).root;
  expect(leading.paddingInlineStart).toEqual(inline);
  expect(leading.paddingInlineEnd).toBeUndefined();
  const trailing = selectRecipeStyles(button.styles, {size, insetInlineEnd:'default'}).root;
  expect(trailing.paddingInlineStart).toBeUndefined();
  expect(trailing.paddingInlineEnd).toEqual(inline);
 }
 expect(button.tokenRefs.effects).toHaveLength(3);
 expect(selectRecipeStyles(button.styles).root.background).toEqual({token:'theme/default/control/button/intent/accent/treatment/solid/prominence/high/state/default/background'});
 const doc=resolvePackage(prepared);
 const resolved=resolvePackage(prepared,{},'resolve');
 for(const appearance of ['light','dark']){
  const contrast=resolvePackage(prepared,{appearance},'resolve');
  expect(contrast.$extensions).toMatchObject({'org.alma.appearance':{id:appearance}});
  expect(validateDocument(contrast)).toEqual([]);
 }
 expect(doc.$extensions).toMatchObject({[COMPONENT_RECIPES_EXTENSION]:recipes});
 expect(resolved.$extensions).toMatchObject({[COMPONENT_RECIPES_EXTENSION]:recipes});
 expect(validateDocument(resolved)).toEqual([]);
 const publicNames=new Set(flatten(doc).keys());
 for(const recipe of recipes.recipes)for(const id of Object.values(recipe.tokenRefs).flat())expect(publicNames.has(recipes.publicNames![id]),id).toBe(true);
 expect(recipes.recipes.find(recipe=>recipe.id==='Button')?.tokenRefs.typography.length).toBeGreaterThan(0);
 const { $extensions:_, ...baseline}=doc;
 expect((await buildDiff(doc,baseline)).metadata.componentRecipes).toEqual(recipes);

 // Exercise the complete archive pipeline with a smaller self-contained geometry inventory.
 const geometryRegistry={...registry,tokens:registry.tokens.filter(token=>token.metadata.family==='foundation'||token.metadata.archetype==='control'&&token.metadata.category==='sizing')};
 const packageResult=await buildPackage(prepareRegistry(geometryRegistry,exportOptions),exportOptions);
 const file=packageResult.files[COMPONENT_RECIPES_FILE];
 for(const record of JSON.parse(file).recipes){
  expect(record.styles.partial).toBe(true);
  checkStyleReferences(record);
 }
 expect(JSON.parse(file).recipes.length).toBe(RECIPES.length);
 expect(packageResult.manifest.componentRecipes).toMatchObject({file:COMPONENT_RECIPES_FILE,count:RECIPES.length});
 expect(packageResult.manifest.checksums[COMPONENT_RECIPES_FILE]).toBe(await sha256(file));
 expect(new TextDecoder().decode(packageResult.zip)).toContain(`alma-dtcg/${COMPONENT_RECIPES_FILE}`);
},60000);

it('selects Group direction, View gap and width independently',()=>{
 const group=RECIPES.find(recipe=>recipe.id==='Group')!;
 expect(group.slots).toEqual(['root']);
 expect(group.styles.defaults).toEqual({size:'md',state:'default',orientation:'vertical',gap:'md',widthStrategy:'fill'});
 for(const orientation of ['vertical','horizontal'])for(const gap of ['none','sm','md','lg'])for(const widthStrategy of ['fill','auto']){
  const {root}=selectRecipeStyles(group.styles,{orientation,gap,widthStrategy});
  expect(root).toMatchObject({
   display:'flex',flexDirection:orientation==='vertical'?'column':'row',
   gap:{token:'component/default/archetypes/view/gap/size/'+gap},
   width:widthStrategy==='fill'?'100%':'fit-content',
  });
 }
});

it('keeps Icon geometry aliases separate from the composed icon surface',()=>{
 const config=normalizeEditorConfig(defaultConfig());
 config.components.enabled.push('icon');
 const registry=readRegistry(config);
 const icon=registry.componentRecipes!.find(recipe=>recipe.id==='Icon')!;
 expect(icon.contract?.category).toBe('primitive');
 expect(icon.styles.defaults.size).toBe('md');
 expect(icon.styles.base.root.color).toBe('inherit');
 const byId=new Map(registry.tokens.map(token=>[token.metadata.id,token.metadata]));
 expect(byId.get('theme/default/composed/icon/foreground')?.family).toBe('composition');
 for(const size of ['sm','md','lg']){
  const token='component/default/primitive/icon/size/'+size+'/size';
  expect(byId.get(token)).toMatchObject({component:'icon',size,property:'size'});
  expect(selectRecipeStyles(icon.styles,{size}).root).toMatchObject({width:{token},height:{token}});
 }
 const css=prepareSelectedExport(registry,'css','light','default','demo',{});
 expect(css).toContain('--demo-recipe-icon-size-md-root-width: var(--demo-sizing-icon-md-size);');
 expect(css).toContain('--demo-sizing-icon-md-size: var(--demo-sizing-archetype-icon-md-size);');
},60000);

it('exports recipe properties in both stylesheet formats without requiring component aliases',()=>{
 const config=defaultConfig();
 applySystemPreset(config,'alma-default');
 const registry=readRegistry(config);
 const scss=prepareSelectedExport(registry,'scss','light','default','demo',{});
 const css=exportTokenStylesheet(config,'light','css','demo');
 expect(scss.slice(scss.indexOf('\n')+1)).toBe(css);
 expect(css).not.toContain('--alma-');
 expect(css).toContain('--demo-recipe-group-variant-gap-md-root-gap: var(--demo-sizing-archetype-view-md-gap);');
 expect(css).toContain('--demo-recipe-group-variant-widthstrategy-auto-root-width: fit-content;');
 expect(css).toContain('--demo-recipe-button-default-size: lg;');
 expect(css).toContain('--demo-recipe-button-base-root-fontsize: var(--demo-typography-label-md-fontsize);');
 expect(css).toContain('--demo-recipe-button-size-md-root-height: var(--demo-sizing-archetype-control-md-height);');
 expect(css).toContain('--demo-recipe-button-size-md-root-paddinginline: var(--demo-sizing-archetype-control-md-paddingblock);');
 expect(css).toContain('--demo-recipe-button-size-xl-icon-width: calc(var(--demo-sizing-size-4) + var(--demo-sizing-spacing-2));');
 expect(css).toContain('--demo-recipe-button-variant-treatment-solid-root-backdropblur: var(--demo-effect-background-surface-treatment-solid-blur);');
 expect(css).toContain('--demo-recipe-button-state-pressed-root-transitionduration: 80ms;');
 expect(css.match(/--demo-recipe-button-compound-intent-.*-root-background:/g)).toHaveLength(432);
 expect(css).toContain('--demo-recipe-progressbar-state-indeterminate-track-background: linear-gradient(to right, var(--demo-color-track-bg) 30%,');
 expect(css).toContain('--demo-recipe-slider-base-thumb-inlineposition: var(--demo-recipe-slider-input-progress);');
 const properties=new Set([...css.matchAll(/(--[\w-]+):/g)].map(m=>m[1]));
 const references=[...css.matchAll(/var\((--[\w-]+)/g)].map(m=>m[1]);
 expect(references.filter(name=>!properties.has(name))).toEqual([]);

 const filtered=prepareSelectedExport(registry,'css','dark','compact','demo',{
  recipe:['Input'],component:['slider'],size:['xl'],state:['hover'],intent:['accent'],
 });
 expect(filtered).not.toMatch(/--demo-recipe-(input|slider)-/);
 expect(filtered).toContain('--demo-recipe-button-partial: true;');
 expect(filtered).not.toMatch(/--demo-recipe-button-.*(?:size-xl|state-hover|intent-accent)/);
 expect(filtered).toContain('--demo-recipe-button-size-md-root-height:');
 const tokens=prepareSelectedExport(registry,'scss','light','default','demo',{layer:['component']});
 expect(tokens).not.toContain('--demo-recipe-');
 expect(tokens).toContain('--demo-sizing-archetype-control-md-height:');
},60000);

it('selects every Button surface and applies independent size, state and motion rules without aliases',()=>{
 const config=defaultConfig();
 applySystemPreset(config,'alma-default');
 const {componentRecipes}=generateTokenDocument(config);
 const button=componentRecipes.find(r=>r.id==='Button')!;
 expect(button.tokenRefs.materialized).toEqual([]);
 expect(button.contract?.appearanceBindings).toHaveLength(1296);
 const {styles}=button;
 const axes=styles.variants;
 const mixed=selectRecipeStyles(styles,{size:'md',insetInlineStart:'insetVertical',insetInlineEnd:'default'});
 expect(mixed.root.paddingInline).toEqual({token:'component/default/archetypes/control/size/md/paddingBlock'});
 expect(mixed.root.paddingInlineEnd).toEqual({token:'component/default/archetypes/control/size/md/paddingInline'});
 for(const intent of Object.keys(axes.intent))for(const treatment of Object.keys(axes.treatment))
  for(const prominence of Object.keys(axes.prominence))for(const state of styles.statePriority){
   const {root}=selectRecipeStyles(styles,{intent,treatment,prominence,state});
   const path=`theme/default/models/surface/intent/${intent}/treatment/${treatment}/prominence/${prominence}/state/${state}/`;
   expect(root).toMatchObject({background:{token:path+'background'},color:{token:path+'foreground'},strokeColor:{token:path+'border'},
    backdropBlur:{token:`effect/background/surface/treatment/${treatment}/blur`}});
  }
 const pressed=selectRecipeStyles(styles,{size:'xl',radiusStrategy:'full',density:'compact'},['pressed','selected','focused','hover']);
 expect(pressed.root).toMatchObject({display:'inline-flex',borderRadius:{token:'radius/full'},strokeWidth:{token:'strokeWidth/1'},
  transitionDuration:'80ms',fontSize:{token:'typography/label-lg',field:'fontSize'},outlineStyle:'solid'});
 expect(pressed.icon.width).toEqual({op:'add',args:[{token:'sizing/4'},{token:'spacing/2'}]});
 expect(pressed.root.background).toEqual({token:expect.stringMatching(/pressed\/background$/)});
 const inactive=selectRecipeStyles(styles,{},['disabled','pressed']);
 expect(inactive.root.background).toEqual({token:expect.stringMatching(/disabled\/background$/)});
 expect(inactive.root.cursor).toBe('not-allowed');
 expect(selectRecipeStyles(styles,{state:'pressed',motion:'reduced'}).root.transitionDuration).toBe('0ms');
 const progress=componentRecipes.find(r=>r.id==='Progressbar')!;
 expect(selectRecipeStyles(progress.styles,{state:'indeterminate',motion:'reduced'}).track.animation).toBe('none');
 const split=componentRecipes.find(r=>r.id==='SplitView')!;
 expect(selectRecipeStyles(split.styles,{viewport:'mobile'}).root.flexDirection).toBe('column');
},30000);

it('projects choices and nested calculations consistently into filtered public and canonical recipes',()=>{
 const config=defaultConfig();
 applySystemPreset(config,'alma-default');
 const registry=readRegistry(config);
 const options={prefix:'test',excludedFacets:{recipe:RECIPES.map(r=>r.id).filter(id=>id!=='Button'),
  state:['hover'],intent:['accent'],treatment:['solid'],size:['xl'],family:['foundation'],property:['fontWeight']}};
 const prepared=prepareRegistry(registry,options);
 const canonical=canonicalComponentRecipes(registry,options,prepared.tokens);
 expect(canonical.recipes[0].styles.base.root.fontSize).toEqual({token:'typography/label-md',field:'fontSize'});
 for(const doc of [canonical,prepared.componentRecipes!]){
  expect(doc.recipes).toHaveLength(1);
  const [recipe]=doc.recipes;
  checkStyleReferences(recipe);
  const {styles}=recipe;
  expect(styles.partial).toBe(true);
  expect(styles.base.root.fontWeight).toBeUndefined();
  expect(styles.statePriority).not.toContain('hover');
  expect(styles.variants.intent.accent).toBeUndefined();
  expect(styles.defaults.intent).not.toBe('accent');
  expect(styles.size.xl).toBeUndefined();
  expect(styles.size.md.icon?.width).toBeUndefined();
  expect(styles.compoundVariants.some(rule=>rule.when.intent==='accent'||rule.when.state==='hover'||rule.when.treatment==='solid')).toBe(false);
  expect(selectRecipeStyles(styles).root.background).toBeDefined();
 }
},60000);

it('uses the profile typography vocabulary and respects disabled custom roles',()=>{
 const config=defaultConfig();
 applySystemPreset(config,'ios');
 const apple=generateTokenDocument(config).componentRecipes;
 expect(apple.filter(recipe=>recipe.styles.partial)).toEqual([]);
 expect(apple.find(r=>r.id==='Button')!.styles.base.root.fontSize).toEqual({token:'typography/headline',field:'fontSize'});
 expect(apple.find(r=>r.id==='Menu')!.styles.base.meta.fontSize).toEqual({token:'typography/caption',field:'fontSize'});
 applySystemPreset(config,'alma-default');
 config.typography.model='material3';
 const material=generateTokenDocument(config).componentRecipes;
 expect(material.filter(recipe=>recipe.styles.partial)).toEqual([]);
 expect(material.find(r=>r.id==='Select')!.styles.base.meta.fontSize).toEqual({token:'typography/body-sm',field:'fontSize'});
 config.typography.model='advanced-ds';
 config.typography.enabledRoles=config.typography.enabledRoles.filter(role=>role!=='label');
 const button=generateTokenDocument(config).componentRecipes.find(r=>r.id==='Button')!;
 expect(button.styles.partial).toBe(true);
 expect(button.styles.base.root.fontSize).toBeUndefined();
 checkStyleReferences(button);
},30000);
