import {finiteHexColor} from '../../colorMaterialization';
import {sameValue} from '../../valueEquality';
import {colorPrimitiveName, type ThemeBuilderConfig} from '../domain';
import {geometryCalibration, type GeometryDensity} from '../geometryAuthoring';
import {assertSafeEditableConfig, parseTokenJson} from '../importSafety';
import {appearanceMapping} from '../interactiveInheritance';
import {createThemeAxes, normalizeThemeAppearances} from '../themeAxes';
import {colorHex, CONTEXT_KEY, PROFILE_KEY, figmaTokens} from './figmaTokens';
import {flatten, pointerParts, put, resolveGraph} from './graph';
import {prepareRegistry, type PreparedPackage} from './package';
import {readRegistry} from './registry';
import {EXTENSION, isAlias, isObject, type Document, type SourceToken, type Token} from './types';

export interface SyncFile {name: string; text: string}
export interface SyncChange {path: string; before: string; after: string}
export interface SyncReview {
 config: ThemeBuilderConfig;
 changes: SyncChange[];
 skipped: {path: string; reason: string}[];
 unchanged: number;
 context: Record<string,string>;
}

function sources(files: SyncFile[], context: Record<string,string>) {
 const docs = new Map<string,Document>();
 for (const file of files) {
  const doc = parseTokenJson(file.text);
  if (!isObject(doc)) throw new Error(file.name + ' must contain a token tree.');
  assertSafeEditableConfig(doc);
  if (docs.has(file.name)) throw new Error('Duplicate filename ' + file.name);
  docs.set(file.name,doc);
 }
 const manifest = docs.get('manifest.json');
 if (!manifest) return [...docs.values()];
 if (!isObject(manifest.collections)) throw new Error('Expected a Design Token Manager manifest.');
 const selected = new Set<string>();
 for (const [name,collection] of Object.entries(manifest.collections)) {
  if (!isObject(collection) || !isObject(collection.modes)) throw new Error('Invalid modes in ' + name);
  const modes = Object.keys(collection.modes);
  const axis = name === 'Geometry' ? 'density' : name === 'Platform' ? 'platform' : 'appearance';
  const matches = modes.length === 1 ? modes : modes.filter(mode => mode.toLowerCase() === context[axis].toLowerCase());
  if (matches.length !== 1) throw new Error('Choose one mode file for ' + name + ' without the manifest.');
  const paths = collection.modes[matches[0]];
  if (!Array.isArray(paths)) throw new Error('Invalid file list in ' + name);
  for (const path of paths) {
   if (typeof path !== 'string' || !docs.has(path)) throw new Error('Missing mode file ' + String(path));
   selected.add(path);
  }
 }
 return [...selected].map(path => docs.get(path)!);
}

function aliasPath(value: unknown): string | undefined {
 if (typeof value === 'string' && /^\{[^{}]+\}$/.test(value)) return value.slice(1,-1);
 if (isObject(value) && typeof value.$ref === 'string') {
  const parts = pointerParts(value.$ref);
  if (parts.pop() === '$value') return parts.join('.');
 }
}

function normalize(token: Token, source: SourceToken, model: PreparedPackage): Token {
 const type = source.type;
 let value = token.$value;
 const target = aliasPath(value);
 if (token.$type !== type && !(target && !token.$type) &&
     !(token.$type === 'number' && ['dimension','fontWeight'].includes(type))) {
  throw new Error('Expected ' + type + ' for ' + source.metadata.id);
 }
 if (target) {
  if (isObject(value) && Object.keys(value).length !== 1) throw new Error('Unexpected reference fields for ' + source.metadata.id);
  const path = target.replaceAll('/','.');
  value = '{' + (model.names.byName.has(path + '.$root') ? path + '.$root' : path) + '}';
 }
 else if (type === 'color' && typeof value === 'string') {
  const {r,g,b,a} = finiteHexColor(value);
  value = {colorSpace:'srgb',components:[r,g,b],alpha:a};
 } else if (type === 'dimension' || type === 'duration') {
  const match = typeof value === 'string' && value.match(/^(-?(?:\d+\.?\d*|\.\d+))(px|ms|s)$/);
  if (match) value = {value:Number(match[1]),unit:match[2]};
  if (type === 'dimension' && typeof value === 'number') value = {value,unit:'px'};
  if (isObject(value) && value.unit === 's' && type === 'duration' && typeof value.value === 'number') {
   value = {value:value.value*1000,unit:'ms'};
  }
 }
 return {$type:type,$value:value};
}

function scalar(token: Token): string | number {
 const {$value:value,$type:type} = token;
 if (type === 'color') return colorHex(value);
 if (type === 'fontFamily' && typeof value === 'string' && value.trim()) return value;
 if (type === 'dimension' || type === 'duration') {
  if (isObject(value) && value.unit === (type === 'dimension' ? 'px' : 'ms') &&
      typeof value.value === 'number' && Number.isFinite(value.value)) return value.value;
 } else if (typeof value === 'number' && Number.isFinite(value)) return value;
 throw new Error('Invalid ' + type + ' value or unsupported unit.');
}

// The existing recovery model stores exact palette samples until the seed changes.
function sample(config: ThemeBuilderConfig, token: SourceToken, hex: string) {
 const {colors} = config;
 const name = token.metadata.semanticRole!.join('/');
 const step = token.metadata.property;
 const source = colors.sources.find(item => colorPrimitiveName(item.name) === colorPrimitiveName(name));
 if (!source || hex.length !== 7 || ['0','1000'].includes(step)) return false;
 const recovery = colors.recovery ??= {version:1,initialProfile:colors.profile,roles:[],palettes:[],unresolved:[]};
 let palette = recovery.palettes.find(item => item.name === name);
 if (recovery.initialProfile !== colors.profile || (palette && palette.seed.toLowerCase() !== source.hex.toLowerCase())) return false;
 if (!palette) {
  palette = {name,seed:source.hex,profile:colors.profile,stops:[],values:{},meanError:0,confidence:'exact',role:source.role,roleConfidence:'alias'};
  recovery.palettes.push(palette);
 }
 if (!palette.stops.includes(Number(step))) palette.stops.push(Number(step));
 palette.values[step] = hex;
 return true;
}

function bindRole(config: ThemeBuilderConfig, model: PreparedPackage, id: string, target: string) {
 const recovery = config.colors.recovery ??= {version:1,initialProfile:config.colors.profile,roles:[],palettes:[],unresolved:[]};
 const family = id.slice(0,id.lastIndexOf('/'));
 const role = family.slice('colors/roles/'.length);
 const otherRoles = recovery.roles.filter(row => row.name.slice(0,row.name.lastIndexOf('/')) !== role);
 // Recovery extrapolates a single binding across the entire scale. Keep the
 // sibling tones explicit when one tone is redirected to a different palette.
 for (const token of model.tokens) {
  const name = token.metadata.id;
  if (token.metadata.family !== 'role' || name.slice(0,name.lastIndexOf('/')) !== family || !isAlias(token.value)) continue;
  const local = name.slice('colors/roles/'.length);
  const existing = recovery.roles.find(row => row.name === local);
  const sourceRef = name === id ? target.slice('colors/primitive/'.length) : existing?.sourceRef ?? token.value.alias.slice('colors/primitive/'.length);
  otherRoles.push({...existing,name:local,sourceRef});
 }
 recovery.roles = otherRoles;
}

function binding(value: unknown, model: PreparedPackage) {
 const target = aliasPath(value);
 if (target) return {fill:model.names.byName.get(target),alpha:undefined};
 if (!isObject(value) || !Array.isArray(value.components) || value.components.length !== 3) return;
 const paths = value.components.map((component,index) => {
  if (!isObject(component) || typeof component.$ref !== 'string') return;
  const parts = pointerParts(component.$ref);
  if (parts.slice(-3).join('/') === '$value/components/' + index) return parts.slice(0,-3).join('.');
 });
 const alpha = model.names.byName.get(aliasPath(value.alpha) ?? '');
 if (alpha && paths[0] && paths.every(path => path === paths[0])) return {fill:model.names.byName.get(paths[0]),alpha};
}

function write(config: ThemeBuilderConfig, model: PreparedPackage, context: Record<string,string>,
 source: SourceToken, token: Token, value: string | number, previous: Token, before: string | number): boolean {
 const {id, family, category, property} = source.metadata;
 const target = model.names.byName.get(aliasPath(token.$value) ?? '');
 const axes = config.axes!;
 if (family === 'role' && target?.startsWith('colors/primitive/')) {
  bindRole(config,model,id,target);
  return true;
 }
 if (family === 'opacity') {
  const step = config.foundations.alphaSteps.find(n => n/100 === value);
  const ref = target ?? (step === undefined ? undefined : 'opacity/' + step);
  if (!ref || !/^opacity\/\d+$/.test(ref)) return false;
  config.opacity.find(role => role.id === id)!.reference = ref;
  return true;
 }
 if (family === 'geometry' && target && source.type === 'dimension') {
  const field = geometryCalibration(config,id,context.density as GeometryDensity);
  if (!field || !target.startsWith(String(field.reference).split('/')[0] + '/')) return false;
  field.set(target);
  return true;
 }
 if (family === 'appearance' && id.startsWith('theme/default/') && ['light','dark'].includes(context.appearance)) {
  const mode = context.appearance as 'light'|'dark';
  let link = binding(token.$value,model);
  // A legacy plugin may only return RGBA. Keep the fill if just the alpha changed.
  if (!link && typeof value === 'string' && typeof before === 'string' && value.slice(0,7) === before.slice(0,7)) {
   const fill = binding(previous.$value,model)?.fill;
   const step = config.foundations.alphaSteps.find(n => Math.round(n*255/100) === Math.round(finiteHexColor(value).a*255));
   if (fill && step !== undefined) link = {fill,alpha:'opacity/'+step};
  }
  if (!link?.fill || !/^(colors\/(primitive|roles)|theme\/default)\//.test(link.fill) ||
      (link.alpha && !link.alpha.startsWith('opacity/'))) return false;
  let override = appearanceMapping(config,id);
  if (!override) {
   override = {id,label:id,light:'',dark:'',lightOrigin:'auto',darkOrigin:'auto'};
   (config.themes.componentOverrides ??= []).push(override);
  }
  override[mode] = link.fill.replace(/^colors\/(primitive|roles)\//,'');
  override[`${mode}Origin`] = 'user';
  override[`${mode}OpacityRef`] = link.alpha;
  return true;
 }
 if (target) return false;
 if (family === 'foundation' && category !== 'opacity' && typeof value === 'number') {
  (config.foundations.values ??= {})[id] = value;
  return true;
 }
 if (family === 'palette' && typeof value === 'string') return sample(config,source,value);
 if (family === 'platform' && typeof value === 'number' && value > 0) {
  axes.platform[context.platform as keyof typeof axes.platform].minTargetSize = value;
  return true;
 }
 if (family === 'weight' && typeof value === 'number' && value > 0 && value <= 1000) {
  config.typography.weights[property] = value;
  return true;
 }
 if (family === 'typography' && (property === 'letterSpacing' || typeof value === 'string' || value > 0)) {
  const row = id.slice(0,id.lastIndexOf('/'));
  const calibration = config.typography.calibration ??= {};
  calibration[row] = {...calibration[row],[property]:value};
  return true;
 }
 if (family === 'typographyConfig') {
  const appearance = axes.appearance[context.appearance];
  if (property === 'baseSize' && typeof value === 'number' && value > 0) (appearance.typographyOverrides ??= {}).baseSize = value;
  else if (['sans','display','mono'].includes(property) && typeof value === 'string') {
   appearance.typographyOverrides = {...appearance.typographyOverrides,[property+'Font']:value};
  } else return false;
  return true;
 }
 return false;
}

function describe(token: Token, value: string | number, model: PreparedPackage) {
 const link = binding(token.$value,model);
 if (link?.fill) return [model.names.byId.get(link.fill), link.alpha && model.names.byId.get(link.alpha)].filter(Boolean).join(' + ');
 return String(value) + (token.$type === 'dimension' ? 'px' : token.$type === 'duration' ? 'ms' : '');
}

/** Merge explicitly bound values on a detached draft. Missing tokens never imply deletion. */
export function prepareFigmaSync(current: ThemeBuilderConfig, files: SyncFile[], selection: Record<string,string> = {}): SyncReview {
 const config: ThemeBuilderConfig = JSON.parse(JSON.stringify(current));
 config.axes = normalizeThemeAppearances(config.axes ?? createThemeAxes(config.components.dimensions,config.foundations.profile));
 const context: Record<string,string> = {...config.axes.selection,...selection};
 const documents = sources(files,context);
 const model = prepareRegistry(readRegistry(config,'srgb-linked'),{prefix:'alma'});
 const baseline = figmaTokens(model,context).document;
 const original = flatten(baseline), resolved = resolveGraph(baseline);
 const byId = new Map(model.tokens.map(token => [token.metadata.id,token]));
 const edits = new Map<string,Token>();
 const review: SyncReview = {config,context,changes:[],skipped:[],unchanged:0};
 for (const document of documents) {
  const extensions = isObject(document.$extensions) ? document.$extensions : {};
  if (extensions[PROFILE_KEY] !== undefined && !sameValue(extensions[PROFILE_KEY],model.registry.profile)) {
   throw new Error('Foundation profile mismatch. Open the project used for this export.');
  }
  const recorded = extensions[CONTEXT_KEY];
  if (isObject(recorded)) for (const [axis,mode] of Object.entries(context)) {
   if (recorded[axis] !== undefined && recorded[axis] !== mode) throw new Error('Select ' + axis + ' ' + String(recorded[axis]) + ' to match this file.');
  }
  for (const [name,token] of flatten(document)) {
   const normalized = name.replaceAll('/','.');
   const path = model.names.byName.has(normalized + '.$root') ? normalized + '.$root' : normalized;
   const id = model.names.byName.get(path);
   if (!id) {review.skipped.push({path,reason:'Unknown public path'});continue;}
   const meta = token.$extensions?.[EXTENSION];
   if (isObject(meta) && meta.id !== undefined && meta.id !== id) throw new Error('Conflicting identity for ' + path);
   if (edits.has(path)) throw new Error('Duplicate token ' + path + '. Select one mode per collection.');
   edits.set(path,normalize(token,byId.get(id)!,model));
  }
 }
 if (!edits.size && !review.skipped.length) throw new Error('No W3C tokens found.');
 const merged: Document = {};
 for (const [path,token] of original) put(merged,path,edits.get(path) ?? token);
 const incoming = resolveGraph(merged);
 for (const [path,token] of edits) {
  const source = byId.get(model.names.byName.get(path)!)!;
  const previous = original.get(path)!;
  if (sameValue(token.$value,previous.$value)) {review.unchanged++;continue;}
  const before = scalar(resolved.get(path)!);
  const after = scalar(incoming.get(path)!);
  if (source.metadata.category === 'opacity' && (typeof after !== 'number' || after < 0 || after > 1)) {
   throw new Error('Expected an opacity ratio from 0 to 1 for ' + path);
  }
  const link = binding(token.$value,model);
  if (before === after && (!link || sameValue(link,binding(previous.$value,model)))) {review.unchanged++;continue;}
  if (write(config,model,context,source,token,after,previous,before)) {
   review.changes.push({path,before:describe(previous,before,model),after:describe(token,after,model)});
  } else review.skipped.push({path,reason:'No compatible editable binding'});
 }
 if (review.changes.length) {
  const updated = prepareRegistry(readRegistry(config,'srgb-linked'),{prefix:'alma'});
  const doc = figmaTokens(updated,context).document;
  const actual = resolveGraph(doc), raw = flatten(doc);
  for (const {path} of review.changes) {
   const expected = edits.get(path)!;
   const link = binding(expected.$value,model);
   if (scalar(actual.get(path)!) !== scalar(incoming.get(path)!) ||
       (link && !sameValue(link,binding(raw.get(path)?.$value,updated)))) {
    throw new Error('Could not reproduce ' + path + ' with the current generator settings. No changes applied.');
   }
  }
 }
 return review;
}
