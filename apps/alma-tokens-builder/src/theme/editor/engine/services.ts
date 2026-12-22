import {
  findSurfaceContrastRepairs,
  getStrictContrastMode,
  contrastLevelFor,
} from '../contrast';
import { alphaDeclarations, colorManifest } from '../runtimeColors';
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
  contrast: boolean;
  appearanceIds?: string[];
  figma: boolean;
  excludedFacets: FacetExclusions;
};
type PackageInput = Selection & { prefix: string };
type Download = PackageInput & { mode: string; context: Context; resolve?: boolean; baseline?: Document };

function registryFor(input: Selection) {
  return readRegistry(input.config, input.figma ? 'srgb-linked' : 'oklch', {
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
const previewMotion = `@media (prefers-reduced-motion: reduce) {
  :root, :root *, :root *::before, :root *::after { transition-property: none !important; }
}`;

import {scopeStyles} from './scopeStyles';
export const services = {
  scopeStyles,
  web: async (input: PackageInput & { selection: WebSelection; appearance:string; density:string }) => {
    const registry = readRegistry(input.config, input.selection.colorMode === 'static' ? 'srgb' : 'oklch', {
      appearanceIds:input.appearanceIds, contrast:input.contrast,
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
    return new Blob([new Uint8Array(zipFiles(files))], { type:'application/zip' });
  },
  initialize,
  edit: editProject,
  md3: (options: MaterialOptions) => generateMaterialTheme(options),
  build: ({ config, appearance }: Project & { appearance: string }) => buildTheme(config, appearance),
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
  preview: ({ config, prefix }: Project & { prefix: string }) => {
    const registry = readRegistry(config);
    return {
      css: renderTokens(registry, { prefix }, 'preview').css + alphaDeclarations(colorManifest(config.colors,prefix)) + previewMotion,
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
