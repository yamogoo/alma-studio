import {metaEffects} from '../metaEffects';
import {paintPalette,projectPalettes,projectCss,runtimeModel} from '../projectPaint';
import runtimeSource from '../projectRuntime.js?raw';
import {projectContext,activeTargets,inputs,minimum} from '../projectInteraction';
import {
  findSurfaceContrastRepairs,
  getStrictContrastMode,
  contrastLevelFor,
} from '../contrast';
import { appearanceColors } from '../runtimeColors';
import { generateMaterialTheme, type MaterialOptions } from '@alma-tokens/md3';
import { initialize } from './project';
import { editProject } from './edit';
import { normalizeEditorConfig } from '../normalizeConfig';
import type { ThemeBuilderConfig } from '../domain';
import { compositionRecipes } from '../composition';
import { canvasCompositions } from './canvasCompositions';
import {
  prepareExport,
  prepareImport,
  prepareSelectedExport,
  EXPORT_FORMATS,
  type ExportFormat,
} from '../exportWorkspace';
import { readRegistry } from '../dtcg/registry';
import { componentSheets, webFiles, type WebSelection, type ComponentCache } from '../dtcg/recipeCss';
import { renderTokens } from '../dtcg/css';
import { assertValid, validateDocument } from '../dtcg/validator';
import {
  buildDiff,
  buildPackage,
  prepareRegistry,
  resolvePackage,
  selectTokens,
} from '../dtcg/package';
import {
  exportFacetGroups,
  facetValue,
  requestedToken,
  selectedRecipe,
  type FacetExclusions,
} from '../dtcg/facets';
import { COMPONENT_RECIPES_FILE } from '../dtcg/recipes';
import { stableJson } from '../dtcg/graph';
import { figmaTokens, pluginFiles } from '../dtcg/figmaTokens';
import { prepareFigmaSync, type SyncFile } from '../dtcg/figmaSync';
import { zipFiles } from '../dtcg/zip';
import type { Document } from '../dtcg/types';
import { buildTheme } from './theme';

type Project = { config: ThemeBuilderConfig };
type Context = Record<string, string>;
type Selection = Project & {
  targetId?:string;
  contrast: boolean;
  appearanceIds?: string[];
  figma: boolean;
  excludedFacets: FacetExclusions;
};
type PackageInput = Selection & { prefix: string };
type Download = PackageInput & { mode: string; context: Context; resolve?: boolean; baseline?: Document };

function registryFor(input: Selection) {
  const config=input.targetId?structuredClone(input.config):input.config;
  if(input.targetId)projectContext(config,input.targetId);
  return readRegistry(config, input.figma ? 'srgb-linked' : 'oklch', {
    contrast: input.contrast,
    appearanceIds: input.appearanceIds,
  });
}

function facets(input: Selection) {
  const registry = registryFor(input);
  const options = { prefix: 'alma', excludedFacets: input.excludedFacets };
  const groups = exportFacetGroups(registry);
  const ids = new Set(registry.tokens.filter((t) => requestedToken(t, options)).map((t) => t.metadata.id));
  const recipeCount = (registry.componentRecipes ?? []).filter((r) => selectedRecipe(r, options)).length;
  const required: Record<string, number> = {};
  let total = ids.size,
    dependencies = 0;
  if (ids.size || recipeCount) {
    const tokens = selectTokens(registry, options);
    total = tokens.length;
    for (const token of tokens) {
      if (ids.has(token.metadata.id)) continue;
      dependencies++;
      for (const group of groups) {
        const value = facetValue(token, group.id);
        if (value !== undefined && input.excludedFacets[group.id]?.includes(value)) {
          const key = JSON.stringify([group.id, value]);
          required[key] = (required[key] ?? 0) + 1;
        }
      }
    }
  }
  return { groups, required, total, dependencies, recipeCount, axes: registry.axes };
}

function prepare(input: PackageInput) {
  return prepareRegistry(registryFor(input), { prefix: input.prefix, excludedFacets: input.excludedFacets });
}

function inspect(input: PackageInput & { context: Context }) {
  const model = prepare(input);
  const context = Object.fromEntries(
    Object.entries(model.registry.axes).map(([axis, spec]) => [
      axis,
      spec.contexts.includes(input.context[axis]) ? input.context[axis] : spec.default,
    ]),
  );
  if (!input.figma) resolvePackage(model, context);
  return {
    context,
    axes: model.registry.axes,
    total: model.counts.total,
    recipes: model.componentRecipes?.recipes.length,
    diagnostics: model.diagnostics,
    names: input.figma ? [] : Array.from(model.names.byId),
    files: [
      ...Object.keys(model.files),
      'theme.resolver.json',
      'manifest.json',
      'naming-audit.json',
      ...(model.componentRecipes ? [COMPONENT_RECIPES_FILE] : []),
    ].sort(),
  };
}

async function download(input: Download) {
  const model = prepare(input);
  if (input.figma) {
    if (input.mode === 'modes') return zipFiles(pluginFiles(model));
    if (!['plugin', 'linked'].includes(input.mode)) throw new Error('Unknown Figma format.');
    return stableJson(figmaTokens(model, input.context, input.mode === 'plugin').document);
  }
  const options = { prefix: input.prefix, excludedFacets: input.excludedFacets };
  if (input.mode === 'package')
    return (await buildPackage(model, { ...options, timestamp: new Date().toISOString() })).zip;
  const document = resolvePackage(model, input.context, input.resolve ? 'resolve' : 'preserve');
  if (input.mode === 'resolved') return stableJson(document);
  if (input.mode !== 'diff' || !input.baseline) throw new Error('A baseline is required for a diff.');
  assertValid(validateDocument(input.baseline));
  return stableJson(await buildDiff(document, input.baseline, options));
}

const previewCache: ComponentCache = new Map();
// The DS uses a tiny non-zero duration for reduced motion. Avoid asking the
// browser to compare every inherited property for transitions on every drag.
const previewMotion = (prefix: string) => `
:root[data-workspace-theme-change] { --${prefix}-state-paint-properties: none; }
:root[data-workspace-theme-change] [data-theme] { --${prefix}-state-paint-properties: initial; }
@media (prefers-reduced-motion: reduce) {
  :root { --${prefix}-motion-duration-reduced: 0ms; }
}`;

import {scopeStyles} from './scopeStyles';
export const services = {
  scopeStyles,
  palettes:({config,targetId}:Project & {targetId?:string})=>{
    projectContext(config,targetId);
    return projectPalettes(config);
  },
  web: async (input: PackageInput & { selection: WebSelection; appearance:string; density:string }) => {
    const project=input.config.settings?.interaction;
    const outputs:Record<string,string>={};
    const ids=project?.output==='Targeted'?activeTargets(project).filter(t=>project.outputIds?.includes(t.id)).map(t=>t.id):[undefined];
    if(!ids.length)throw Error('Select an enabled output target in Project settings.');
    for(const id of ids){
    const config=structuredClone(input.config);
    projectContext(config,id);
    const palettes:ReturnType<typeof projectPalettes>={};
    const registry = readRegistry(config, input.selection.colorMode === 'static' ? 'srgb' : 'oklch', {
      appearanceIds:input.appearanceIds, contrast:input.contrast,
      onMaterial:project&&project.output!=='Legacy'?(key,m,mode)=>{palettes[key]=paintPalette(m.resolve,mode);}:undefined,
      includeRecipes: input.selection.recipes || input.selection.components || input.selection.overrides,
    });
    for (const axis of ['appearance','density'] as const) {
      if (registry.axes[axis].contexts.includes(input[axis])) registry.axes[axis].default = input[axis];
    }
    const files = webFiles(registry,{prefix:input.prefix,excludedFacets:input.excludedFacets},input.selection,input.config.colors);
    if (input.selection.colorMode === 'runtime') {
      files['runtime.js'] = (await import('@alma-tokens/colors/runtime?raw')).default;
      files['runtime.d.ts'] = (await import('@alma-tokens/colors/runtime.d.ts?raw')).default;
    }
    if(project&&project.output!=='Legacy'){
      const model=runtimeModel(project,palettes,id);
      model.initialTheme=registry.axes.appearance.default;
      const css=projectCss(project,id,input.prefix);
      if((activeTargets(project,id).length!==1||!activeTargets(project,id)[0].overrides.transition)&&project.themeTransition.durationRef){
        const ref=project.themeTransition.durationRef;
        const item=registry.tokens.find(t=>t.metadata.id===ref);
        if(!item?.value||typeof item.value!=='object'||!('value' in item.value))throw Error('Missing theme duration '+ref);
        model.transition.duration=Number(item.value.value);
      }
      files['project.css']=css;
      if(files['alma.css'])files['alma.css']+='\n'+css;
      files['project.js']=runtimeSource;
      files['project.json']=JSON.stringify({...model,targets:activeTargets(project,id).map(t=>({id:t.id,context:t.context,inputs:inputs(t),minimum:minimum(t)}))},null,2);
    }
    for(const [name,data] of Object.entries(files))outputs[id?id+'/'+name:name]=data;
    }
    return new Blob([new Uint8Array(zipFiles(outputs))], { type:'application/zip' });
  },
  initialize,
  edit: editProject,
  md3: (options: MaterialOptions) => generateMaterialTheme(options),
  build: ({ config, appearance,targetId }: Project & { appearance: string;targetId?:string }) => {
    const targets=config.settings?.interaction?.targets??[];
    const working=targets.length?structuredClone(config):config;
    projectContext(working,targetId);
    const result=buildTheme(working, appearance);
    // Validate even dormant bindings against the full palette, outside the
    // filtered recipe graph. A broken exception does not block another target.
    if(targets.some(t=>t.overrides.cells||t.overrides.opacity)){
      const g=result.generated;
      const colors=new Set([...g.colors,...g.colorRoles].map(c=>c.name));
      for(const token of g.canonicalTheme)colors.add(token.id);
      const effects=metaEffects(config);
      const opacity=new Set(['opaque','inherit',...config.foundations.alphaSteps.map(v=>'alpha/'+v)]);
      for(const t of targets)for(const kind of ['cells','opacity'] as const){
        for(const [path,pair] of Object.entries(t.overrides[kind]??{})){
          const effect=path.endsWith('/effect')||path.includes('/effect/');
          for(const [mode,value] of Object.entries(pair)){
            const valid=kind==='opacity'?opacity.has(value):effect?
              value==='none'||value==='inherit'||Object.hasOwn(effects,value):colors.has(value);
            if(!valid)result.issues.push({id:['target-ref',t.id,path,kind,mode].join('-'),path,severity:'error',
              message:t.name+' · '+mode+' · Unknown '+(effect?'effect':kind==='opacity'?'opacity':'color')+' reference '+value});
          }
        }
      }
    }
    return result;
  },
  repairs: ({ config, appearance }: Project & { appearance: string }) => {
    const { generated: g } = buildTheme(config, appearance);
    const mode = getStrictContrastMode(config.themes);
    return findSurfaceContrastRepairs(
      {
        theme: g.canonicalTheme,
        colors: [...g.colors, ...g.colorRoles],
        foundations: g.foundations,
        opacity: config.opacity,
      },
      config.themes.contrast,
      contrastLevelFor(mode),
      mode === 'off' ? 'auto' : config.themes.strictContrastTarget,
    );
  },
  preview: ({ config, prefix,targetId }: Project & { prefix: string;targetId?:string }) => {
    projectContext(config,targetId);
    const project=config.settings?.interaction;
    const enabled=project&&project.output!=='Legacy';
    const palettes:ReturnType<typeof projectPalettes>={};
    const registry=readRegistry(config,'oklch',{
      onMaterial:enabled?(key,m,mode)=>{palettes[key]=paintPalette(m.resolve,mode);}:undefined,
    });
    const alpha = appearanceColors(config.colors, prefix, registry);
    return {
      runtime:enabled?{...runtimeModel(project,palettes,targetId),initialTheme:registry.axes.appearance.default}:undefined,
      css:(enabled?projectCss(project,targetId,prefix):'')+ renderTokens(registry, { prefix }, 'preview').css + alpha.block + alpha.themes + previewMotion(prefix),
      sheets: componentSheets(registry,{ prefix },previewCache).map(({id,css,overrides})=>({id,css:css+overrides})),
      compositions: canvasCompositions(
        registry,
        compositionRecipes(config).map((recipe) => recipe.owner),
      ),
    };
  },
  facets,
  inspect,
  download,
  export: (
    input: PackageInput & {
      format: ExportFormat;
      appearance: string;
      density: 'default' | 'compact' | 'comfortable';
    },
  ) => {
    const { config, format, appearance, density, prefix, excludedFacets, contrast } = input;
    if(input.targetId&&(format==='css'||format==='scss'))projectContext(config,input.targetId);
    if (!EXPORT_FORMATS.some((item) => item.id === format)) throw new Error('Unknown export format.');
    return ['typescript', 'css', 'scss', 'component-recipes'].includes(format)
      ? prepareSelectedExport(format === 'css' || format === 'scss' ? readRegistry(config,'oklch',{appearanceIds:input.appearanceIds,contrast,includeRecipes:false}) : registryFor(input), format, appearance, density, prefix, excludedFacets)
      : prepareExport(config, format, appearance, density, prefix, {
          contrast,
          appearanceIds: input.appearanceIds,
        });
  },
  import: ({ raw }: { raw: string }) => normalizeEditorConfig(prepareImport(raw),false),
  baseline: ({ document }: { document: Document }) => {
    assertValid(validateDocument(document));
    return true;
  },
  sync: ({ config, files, context }: Project & { files: SyncFile[]; context: Context }) => {
    const review = prepareFigmaSync(config, files, context);
    return review;
  },
};
