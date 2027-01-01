import {paintPatches,scopedPaints,layerDependencies} from '../channelPaint'
import {authoredStyles} from './authoredDelivery'
import {cornerCss,cornerContract} from '@alma-tokens/tokens/corners'
import {shapeCss} from '../shapeAssets'
import { semanticAxes } from '../../semanticPath';
import { gradientStates, type GradientState, backgroundCssName, backgroundDeclarations, parentSurface, type BackgroundTarget } from '@alma-tokens/tokens/backgrounds';
import {propertyKind} from '@alma-tokens/tokens/recipe-token-kinds';
import { compileRecipePart, supportsRecipeProperty, compileRecipe, recipeClass, type WebOptions } from '@alma-tokens/tokens/recipe-css';
import { assertCssTokenName, declarationBlock, references, type Declarations } from '@alma-tokens/core-tokens/css-scopes';
import { orderedPatches, validateRecipeBindings } from '../recipeStyles';
import { backgroundTarget } from '../backgroundLayers';
import type { ComponentRecipeRecord } from '../componentRecipes';
import { appearanceColors } from '../runtimeColors';
import { cssName, cssValue, renderTokens, type ColorOutput } from './css';
import { publicName, segment } from './naming';
import { canonicalComponentRecipes, projectedRecipes } from './recipes';
import { selectTokens } from './package';
import { splitButtonTones } from './splitButtonTones';
import { isAlias, type ExportOptions, type Registry } from './types';

export interface WebSelection {
  foundations: boolean;
  semantic: boolean;
  themes: boolean;
  recipes: boolean;
  components: boolean;
  overrides: boolean;
  /** Opt in to paired Panel and Item paint without changing the historical token export. */
  compositionIntents?: boolean;
  /** Omit the historical companion rules for a kit with no SplitButton. */
  splitButton?: boolean;
  selected?: string[];
  colorMode?: Exclude<ColorOutput,'preview'>;
}
export const fullSystem: WebSelection = {
  foundations: true, semantic: true, themes: true, recipes: true, components: true, overrides: true,
};

function scope(axis: string, value: string, fallback: boolean, css: string) {
  const attr = 'data-' + (axis === 'appearance' ? 'theme' : axis);
  const selector = '[' + attr + '=' + JSON.stringify(value) + ']' + (fallback ? ',:root:not([' + attr + '])' : '');
  return '@scope (' + selector + ') to ([' + attr + ']) {\n' + css + '}\n';
}

// The renderer knows the DOM aliases for native controls. Recipes only name parts.
export function webParts(prefix: string): Record<string, WebOptions['parts']> {
  return {
    Button: { leading: [' > [data-slot=leading]'], trailing: [' > [data-slot=trailing]'] },
    Input: {
      icon: [' > .' + prefix + '-input__leading-slot > .' + prefix + '-icon', ' > .' + prefix + '-input__trailing-slot > .' + prefix + '-icon'],
      input: [' > input', ' .' + prefix + '-input__trigger-label'], placeholder: [' > input::placeholder'],
      stepper: [' .' + prefix + '-input__number-stepper'], stepButton: [' .' + prefix + '-input__number-stepper > button'],
    },
    Slider: { track: ['::-webkit-slider-runnable-track', '::-moz-range-track'],
      thumb: ['::-webkit-slider-thumb', '::-moz-range-thumb'], activeTrack: ['::-moz-range-progress'] },
    Progressbar: { track: ['::-webkit-progress-bar'], fill: ['::-webkit-progress-value', '::-moz-progress-bar'] },
  };
}

export type ComponentCache = Map<string, { key: string; css: string; overrides:string }>;
export function componentSheets(registry: Registry, options: ExportOptions, cache?: ComponentCache, target: 'export' | 'preview' = 'export', splitButton = true, inlinePaint = false) {
  validateRecipeBindings(registry.recipeOverrides);
  const tokens = selectTokens(registry, options);
  const recipes = projectedRecipes(registry, options, tokens, false);
  const prefix = segment(options.prefix, 'components');
  const names = new Map(tokens.map(({metadata}) => [metadata.id, cssName(publicName(metadata, options))]));
  const byId = new Map(tokens.map(t => [t.metadata.id, t]));
  const library = registry.backgrounds;
  const targets = new Set(Object.values(library?.appearances ?? {}).flatMap(b => Object.keys(b) as BackgroundTarget[]));
  const parts = webParts(prefix);

  function sheet(recipe: ComponentRecipeRecord) {
    const name = recipeClass(recipe.id, prefix);
    const selector = '.' + name;
    const local = new Map<string, string>();
    const contextual: string[] = [];
    const visited = new Set<string>();
    // Collapse only concrete indirections. Never resolve semantic aliases to literals.
    function resolve(id: string): string | undefined {
      const token = byId.get(id);
      if (!token) return;
      const property = names.get(id)!;
      if (token.metadata.layer !== 'component' || local.has(property)) return 'var(' + property + ')';
      if (visited.has(id)) throw Error('Circular recipe alias ' + id);
      visited.add(id);
      const expression = (value: unknown) => {
        if (!isAlias(value)) return cssValue(token, value, names);
        const result = resolve(value.alias);
        if (!result) throw Error('Missing component target ' + value.alias);
        return result;
      };
      const value = expression(token.value);
      for (const [axis, variants] of Object.entries(token.variants ?? {})) {
        for (const [context, alternative] of Object.entries(variants)) {
          const computed = expression(alternative);
          if (computed === value) continue;
          local.set(property, value);
          contextual.push(scope(axis, context, registry.axes[axis].default === context,
            declarationBlock(selector, new Map([[property, computed]]), prefix)));
        }
      }
      visited.delete(id);
      return local.has(property) ? 'var(' + property + ')' : value;
    }
    const own = [...targets].filter(target => parentSurface(target) && target.startsWith(recipe.contract?.id + '/'));
    if (library && own.length) {
      for (const [context, bindings] of Object.entries(library.appearances)) {
        const layers = backgroundDeclarations(library, bindings, own, prefix);
        contextual.push(scope('appearance', context, registry.axes.appearance.default === context,
          declarationBlock(selector, layers, prefix)));
      }
    }
    let sourcePaint=false
    const typed=recipe.tokenRefs.appearance.concat(recipe.tokenRefs.materialized).some(id=>byId.get(id)?.extensions?.['org.alma.background'])
    let buttonPaint = false;
    const adapter: WebOptions = {
      conditionalHover:!!registry.interaction&&registry.interaction.output!=='Legacy',
      prefix, resolve, parts: parts[recipe.id],
      overrides: recipe.id === 'Button' ? { 'root.background': 'bg' } : undefined,
      background(id): Record<string,string>|undefined {
        // Follow the same resolved action state as the actual fill. Only
        // compound recipes consume this paint. No public pair-state axis.
        const divider:Record<string,string>={}
        if(splitButton&&recipe.id==='Button'&&id.includes('/controlSurface/')&&id.endsWith('/background')){
          const owner='theme/default/archetypes'+id.slice(id.indexOf('/controlSurface/'),-10)
          const channel=owner+'borderSeparator'
          const ref=names.get(channel)
          if(ref)divider['--'+prefix+'-control-divider']='var('+ref+')'
        }
        if(typed){
          const key=names.get(id)
          if(key&&byId.get(id)?.extensions?.['org.alma.background']){
            sourcePaint=true
            return {...divider,backgroundColor:'var('+key+'-paint-color)',
              ['--'+prefix+'-fill-image']:'var('+key+'-image)',
              ['--'+prefix+'-fill-size']:'var('+key+'-size)',
              ['--'+prefix+'-fill-position']:'var('+key+'-position)',
              ['--'+prefix+'-fill-repeat']:'var('+key+'-repeat)',
              ['--'+prefix+'-fill-opacity']:'var('+key+'-paint-opacity)'}
          }
        }
        const target = backgroundTarget(id, recipe.contract?.id);
        const owner = target && (targets.has(target) ? target : parentSurface(target));
        const reset=typed?{...divider,['--'+prefix+'-fill-image']:'none'}:divider
        if (!owner || !targets.has(owner)) return reset;
        const root = backgroundCssName(owner, prefix);
        const state = semanticAxes(id).state as GradientState;
        const animated = recipe.id === 'Button';
        const active = animated && state !== 'default' && gradientStates.includes(state);
        const key = active ? root + '-' + state : root;
        if (animated) buttonPaint = true;
        return {...reset,backgroundImage:'var('+key+'-image)',backgroundSize:'var('+key+'-size)',
          backgroundRepeat:'var('+key+'-repeat)',backgroundPosition:'var('+key+'-position)',
          ...(animated ? {['--' + prefix + '-gradient-idle-target']:'var('+root+'-idle-position)', transition:'var('+key+'-transition)', animation:active ? 'none' : 'var('+root+'-animation)'} : {})};
      },
    };
    const patches = Object.entries(registry.recipeOverrides?.appearances ?? {})
      .filter(([appearance, entries]) => registry.axes.appearance.contexts.includes(appearance) && entries[recipe.id]?.length)
      .map(([appearance, entries]) => [appearance, entries[recipe.id]] as const);
    const key = cache && !patches.some(([,rules])=>rules.some(r=>r.paint)) && JSON.stringify([prefix,adapter.conditionalHover,recipe.contract?.id,recipe.styles,recipe.responsive,patches,[...targets],own.length && library,typed&&recipe.tokenRefs.appearance.concat(recipe.tokenRefs.materialized).filter(id=>byId.get(id)?.extensions?.['org.alma.background']),
      registry.axes.appearance.default,registry.axes.density.default,patches.length && [...byId.values()].filter(t=>t.metadata.component).map(t=>t.variants),
      Object.values(recipe.tokenRefs).flat().map(id => [names.get(id),byId.get(id)?.metadata.component && byId.get(id)?.variants])]);
    const hit = cache?.get(recipe.id);
    const file = assertCssTokenName(recipe.id.toLowerCase());
    if (hit && hit.key === key) return {id:recipe.id,file,css:hit.css,overrides:hit.overrides};
    const base = compileRecipe(recipe, adapter);
    const overrides = patches.map(([appearance, compoundVariants]) => {
      for (const {set} of compoundVariants) for (const slot of Object.keys(set))
        if (!recipe.slots.includes(slot)) throw Error('Unknown override slot ' + slot);
      const styles = { ...recipe.styles, base:{}, states:{}, compoundVariants:compoundVariants.some(rule=>rule.paint)
        ? paintPatches(compoundVariants,{registry,appearance,prefix,styles:recipe.styles,tokens:byId,names,inline:inlinePaint})
        : orderedPatches(compoundVariants) };
      const blank = (values: Record<string, unknown>) => Object.fromEntries(Object.keys(values).map(key => [key, {}]));
      styles.size = blank(styles.size);
      styles.variants = Object.fromEntries(Object.entries(styles.variants).map(([axis,values]) => [axis,blank(values)]));
      const patch = compileRecipe({...recipe, styles}, compoundVariants.some(r=>r.paint)?{...adapter,patch:true}:adapter);
      return scope('appearance', appearance, registry.axes.appearance.default === appearance, patch);
    }).join('');
    if(sourcePaint){
      // Composite the stack first. Stop opacity and content stay independent.
      contextual.push(selector+'{position:relative;isolation:isolate;--'+prefix+'-fill-image:none}'+selector+'::before{content:"";pointer-events:none;position:absolute;inset:0;z-index:-1;border-radius:inherit;'+
        ['image','size','position','repeat'].map(key=>'background-'+key+':var(--'+prefix+'-fill-'+key+');').join('')+'opacity:var(--'+prefix+'-fill-opacity,1)}')
    }
    if (buttonPaint) {
      contextual.push('@keyframes ' + prefix + '-gradient-idle{to{background-position:var(--' + prefix + '-gradient-idle-target)}}\n');
      contextual.push('@media (prefers-reduced-motion:reduce){' + selector + '{animation:none!important;transition:none!important}}\n');
    }
    const css = (local.size ? declarationBlock(selector,local,prefix)+'\n' : '') + contextual.join('') + base;
    if (cache && key) cache.set(recipe.id, {key,css,overrides});
    return {id:recipe.id,file,css,overrides};
  }
  return recipes.map(recipe => {
    const compiled = sheet(recipe);
    if (!splitButton || recipe.id !== 'Button') return compiled;
    // A palette edit can change the divider even when the cached recipe is unchanged.
    const tones = registry.axes.appearance.contexts.map(appearance => {
      // Preserve the historical CSS archives. The live adapter can render a
      // revision without a prominence axis even on a historical pin.
      const allowWithoutProminence = registry.coreVersion >= 47 || target === 'preview';
      const css = splitButtonTones(recipe.styles, byId, names, prefix, appearance, allowWithoutProminence, registry.coreVersion);
      return css ? scope('appearance', appearance, appearance === registry.axes.appearance.default, css) : '';
    }).join('');
    return { ...compiled, css: compiled.css + tones };
  });
}

export function webFiles(registry: Registry, options: ExportOptions, selection: WebSelection = registry.consumerScope === 'disconnected' ? {...fullSystem, components:false, recipes:false, overrides:false} : fullSystem, colors?: import('../domain').ThemeBuilderConfig['colors'], profile?:RecipeProfile) {
  if(registry.consumerScope==='disconnected'){
    if(selection.selected?.length || profile || registry.componentRecipes?.length || selection.components || selection.recipes || selection.overrides)
      throw Error('Component output requires a connected consumer')
  }
  const files: Record<string,string> = {};
  let combined = '';
  if(registry.cornerGeometry?.enabled&&selection.recipes){
    files['corners.css']=cornerCss(registry.cornerGeometry,options.prefix)
    files['corners.json']=JSON.stringify({...cornerContract,settings:registry.cornerGeometry},null,2)
  }
  if(registry.shapes&&selection.recipes){
    files['shapes.json']=JSON.stringify(registry.shapes,null,2)
    files['shapes.css']=shapeCss(registry.shapes,options.prefix)
  }
  const filtered = selection.selected ? {...registry, componentRecipes:registry.componentRecipes?.filter(r=>selection.selected!.includes(r.id))} : registry;
  if (selection.foundations || selection.semantic || selection.themes) {
    const tokenOptions:ExportOptions=selection.semantic||selection.themes?options:{...options,layers:['primitive']}
    const paints=selection.selected&&selection.overrides&&filtered.componentRecipes?.some(r=>r.id==='Button')?
      Object.values(registry.recipeOverrides?.appearances??{}).flatMap(rows=>rows.Button?.filter(r=>r.paint)??[]):[]
    const deps=paints.flatMap(rule=>layerDependencies(rule.paint!,registry.backgrounds,rule.when.state))
    const global = renderTokens(paints.length?scopedPaints(registry):registry,tokenOptions,selection.colorMode,selection.compositionIntents,deps)
    if(registry.authored){
      global.base=authoredStyles(registry,tokenOptions,global.base,'base')
      if(selection.themes){
        global.themes=authoredStyles(registry,tokenOptions,global.themes,'themes')
        global.css=authoredStyles(registry,tokenOptions,global.css)
      }
    }
    combined = selection.themes ? global.css : global.base;
    if (selection.colorMode === 'runtime' && (!colors || !selection.semantic && !selection.themes))
      throw Error('Runtime colors require semantic tokens.');
    if (colors && selection.colorMode) {
      const { manifest, block, themes } = appearanceColors(colors, options.prefix, registry, global.names);
      global.base += block;
      global.themes += themes;
      combined += block + (selection.themes ? themes : '');
      if (selection.colorMode === 'runtime') {
        if (!block) throw Error('Select at least one color role.');
        files['colors.manifest.json'] = JSON.stringify(manifest,null,2);
        if (!selection.themes) {
          global.base += global.boundary;
          combined += global.boundary;
        }
      }
    }
    files['tokens.css'] = global.base;
    if (global.base.includes('#{')) throw Error('Unsafe Sass interpolation');
    files['tokens.scss'] = global.base;
    if (selection.themes) files['themes.css'] = global.themes;
  }
  const extra=profile?profileSheets(profile,registry,options,selection):[];
  if (selection.recipes) {
    if(profile)files['recipes/'+assertCssTokenName(profile.profile)+'.json']=JSON.stringify(profileDocument(profile,registry,selection));
    const {recipes,...manifest} = canonicalComponentRecipes(filtered,options,selectTokens(filtered,options));
    const index: Record<string,string> = {};
    for (const recipe of recipes) {
      const file = assertCssTokenName(recipe.id.toLowerCase()) + '.json';
      index[recipe.id] = file;
      files['recipes/'+file] = JSON.stringify(recipe);
    }
    files['recipes/index.json'] = JSON.stringify({...manifest,recipes:index});
  }
  if (selection.components || selection.overrides) {
    const sheets = componentSheets(filtered,options,undefined,'export',selection.splitButton,!!selection.selected||!selection.themes);
    for(const sheet of extra)sheets.push({...sheet,file:sheet.id.replace('.','-').toLowerCase()});
    if (!sheets.length) throw Error('Select at least one component.');
    for (const sheet of sheets) {
      if(sheet.css)files['components/'+sheet.file+'.css'] = sheet.css;
      if (selection.overrides && sheet.overrides) files['overrides/'+sheet.file+'.css'] = sheet.overrides;
    }
    files['components.css'] = sheets.map(sheet=>sheet.css+(selection.overrides ? sheet.overrides : '')).join('');
    if (files['tokens.css']) files['alma.css'] = combined+files['components.css'];
  }
  if (selection.colorMode === 'runtime' && !files['colors.manifest.json']) throw Error('Runtime colors require semantic tokens.');
  if (!Object.keys(files).length) throw Error('Select at least one layer.');
  return files;
}

/** A trusted build adapter supplies the declarations, never the editable project.
 * Persist only the adapter rule identity and ordinary typed recipe bindings. */
export interface ProfileRule {
  id:string;
  selector:string;
  declarations:string[][];
  /** A trusted adapter can route color fields to its native state variables. */
  colorVariables?:Record<string,Record<string,string>>;
  context?:string[][];
}
export interface RecipeProfile {
  profile:string;
  version:number;
  components:Record<string,{rules?:number[];parts?:string[];uses?:string[];tokens?:string[];layout?:Record<string,string[]>}>;
  declarations:ProfileRule[];
}

export function profileProperty(rule:ProfileRule, name:string) {
  // CSS confined to the original SFC, keyframes and browser workarounds
  // cannot safely be re-emitted as document-wide overrides.
  if(!rule.selector.split(/,(?![^(]*\))/).every(part=>part.includes('.alma-')) ||
     /:(?:deep|global|slotted)\(/.test(rule.selector) ||
     rule.context?.some(([type])=>!['media','supports','container','layer'].includes(type)))return;
  const property=name.replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase());
  if(supportsRecipeProperty(property) && propertyKind(property))return property;
}

/** Only for trusted profile selectors and declarations produced by the recipe writer. */
export function profileRuleCss(rule:ProfileRule,prefix:string,body:string){
  // Match Vue's extra scoped attribute specificity without depending on generated IDs.
  const selector=rule.selector.replace(/\.alma-[\w-]+/g,'$&$&')
  let css=selector.replaceAll('alma-',prefix+'-')+'{'+body+'}';
  for(const [name,params] of [...rule.context??[]].reverse())css='@'+name+' '+params+'{'+css+'}';
  return css;
}
export function profileSheets(profile:RecipeProfile,registry:Registry,options:ExportOptions,selection?:WebSelection) {
  const patches=registry.recipeOverrides;
  if(!patches)return [];
  validateRecipeBindings(patches);
  const prefix=segment(options.prefix,'components');
  const names=new Map(selectTokens(registry,options).map(({metadata})=>[metadata.id,cssName(publicName(metadata,options))]));
  const colors=new Set(registry.tokens.filter(t=>t.type==='color').map(t=>t.metadata.id));
  const sheets=new Map<string,string>();
  for(const appearance of registry.axes.appearance.contexts) {
    for(const [key,entries] of Object.entries(patches.appearances[appearance]??{})){
      if(!key.startsWith(profile.profile+'.'))continue;
      const id=key.slice(profile.profile.length+1);
      const owner=profile.components[id];
      if(!owner?.rules)throw Error('Missing recipe '+key);
      if(selection?.selected && !selection.selected.includes(id))continue;
      const rules=new Map(owner.rules.map(index=>profile.declarations[index]).map(rule=>[rule.id,rule]));
      const seen=new Set<string>();
      const declarations=entries.map(({when,set})=>{
        const rule=rules.get(when.rule);
        if(!rule||Object.keys(when).length!==1)throw Error('Unreachable recipe rule '+key);
        const allowed=new Set(rule.declarations.map(([name])=>profileProperty(rule,name)));
        let body='';
        for(const [part,values] of Object.entries(set)){
          if(!owner.parts?.includes(part))throw Error('Invalid recipe part '+part);
          for(const property of Object.keys(values)){
            if(!allowed.has(property))throw Error('Unsupported profile property '+property);
            const path=JSON.stringify([rule.id,rule.colorVariables?part:'',property]);
            if(rule.colorVariables){
              const variable=rule.colorVariables[part]?.[property]
              const value=values[property]
              if(!variable||!/^--_[a-z][a-z0-9-]*$/.test(variable)||propertyKind(property)!=='color'||
                !value||typeof value!=='object'||!('token' in value)||!colors.has(value.token)||!names.has(value.token))
                throw Error('Invalid color field '+path)
              body+=variable+':var('+names.get(value.token)+');'
            }
            if(seen.has(path))throw Error('Conflicting bindings '+path);
            seen.add(path);
          }
          if(!rule.colorVariables)body+=compileRecipePart(id,part,values,{prefix,resolve:token=>names.has(token)?'var('+names.get(token)+')':undefined})+';';
        }
        return profileRuleCss(rule,prefix,body);
      }).join('\n');
      sheets.set(key,(sheets.get(key)??'')+scope('appearance',appearance,appearance===registry.axes.appearance.default,declarations));
    }
  }
  return [...sheets].map(([id,overrides])=>({id,css:'',overrides}));
}

export function profileDocument(profile:RecipeProfile, registry:Registry, selection:WebSelection) {
  const selected=new Set(selection.selected??Object.keys(profile.components));
  for(const id of selected)for(const child of profile.components[id]?.uses??[])selected.add(child);
  const indices=new Map<number,number>();
  const components=Object.fromEntries(Object.entries(profile.components).filter(([id])=>selected.has(id)).map(([id,owner])=>
    [id,{...owner,rules:owner.rules?.map(index=>{
      if(!indices.has(index))indices.set(index,indices.size);
      return indices.get(index);
    })}]));
  const overrides=Object.fromEntries(registry.axes.appearance.contexts.map(appearance=>[appearance,Object.fromEntries(
    Object.entries(registry.recipeOverrides?.appearances[appearance]??{}).filter(([key])=>key.startsWith(profile.profile+'.')&&selected.has(key.slice(profile.profile.length+1)))
  )]));
  return {...profile,components,declarations:[...indices.keys()].map(index=>profile.declarations[index]),overrides};
}

/** Add only the composition aliases consumed by these sheets. Keep Core
 * declarations in the independently delivered theme, including nested scopes. */
export function componentTokenStyles(registry: Registry, standalone: Registry, options: ExportOptions, sheets: string) {
  if (registry.consumerScope === 'disconnected' || standalone.consumerScope !== 'disconnected' ||
      registry.coreVersion !== standalone.coreVersion)
    throw Error('Expected a connected kit and standalone tokens from the same Core revision.')
  const core = renderTokens(standalone, options)
  const {tokens, names, declarations, conditions} = renderTokens(registry, options)
  const compositions = new Set(tokens.filter(t => t.metadata.family === 'composition')
    .map(t => names.get(t.metadata.id)!))
  const required = new Set<string>()
  const scopes = new Map([[':root', declarations], ...conditions])
  function include(name: string) {
    if (core.declarations.has(name) || required.has(name)) return
    if (!compositions.has(name)) throw Error('Missing token dependency ' + name)
    required.add(name)
    for (const scope of scopes.values()) {
      const value = scope.get(name)
      if (value) for (const dependency of references(value)) include(dependency)
    }
  }
  for (const name of references(sheets)) {
    // Adapter-local variables (e.g. anchor width) have no registry owner.
    if (declarations.has(name)) include(name)
  }
  const blocks: string[] = []
  for (const [selector, scope] of scopes) {
    const selected: Declarations = new Map([...scope].filter(([name]) => required.has(name)))
    if (selected.size) blocks.push(declarationBlock(selector, selected, options.prefix))
  }
  return blocks.join('\n')
}
