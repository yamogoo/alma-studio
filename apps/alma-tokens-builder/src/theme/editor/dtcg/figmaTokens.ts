import {collectionName} from './figma';
import {flatten, put, resolveGraph, stableJson} from './graph';
import {resolvePackage, type PreparedPackage} from './package';
import {isObject, type Document, type Token} from './types';

export const CONTEXT_KEY = 'org.alma.context';
export const PROFILE_KEY = 'org.alma.foundationProfile';

export function colorHex(value: unknown): string {
 if (!isObject(value) || value.colorSpace !== 'srgb' || !Array.isArray(value.components) || value.components.length !== 3) {
  throw new Error('Expected a resolved sRGB color.');
 }
 const channels = [...value.components, ...(value.alpha === undefined || value.alpha === 1 ? [] : [value.alpha])];
 return '#' + channels.map(channel => {
  if (typeof channel !== 'number' || !Number.isFinite(channel) || channel < 0 || channel > 1) throw new Error('Invalid sRGB channel.');
  return Math.round(channel * 255).toString(16).padStart(2,'0');
 }).join('').toUpperCase();
}

// Older DTCG drafts used strings for colors and dimensions. Keep ordinary aliases
// intact so a palette edit in Figma can still propagate through the role layer.
function pluginToken(token: Token, resolved: Token): Token {
 const {$type, $value} = token;
 if (typeof $value === 'string' && /^\{[^{}]+\}$/.test($value)) return {$type, $value};
 if ($type === 'color') return {$type, $value: colorHex(resolved.$value)};
 if (($type === 'dimension' || $type === 'duration') && isObject($value)) {
  return {$type, $value: String($value.value) + $value.unit};
 }
 return {$type, $value};
}

export function figmaTokens(prepared: PreparedPackage, context: Record<string,string>, plugin = false) {
 const document = resolvePackage(prepared, context);
 const selected = Object.fromEntries(Object.entries(prepared.registry.axes).map(([axis, spec]) => [axis, context[axis] ?? spec.default]));
 document.$extensions = {...isObject(document.$extensions) ? document.$extensions : {}, [CONTEXT_KEY]: selected, [PROFILE_KEY]: prepared.registry.profile};
 const tokens = flatten(document);
 const summary = {count: tokens.size, composed: 0, aliases: 0};
 const resolved = plugin ? resolveGraph(document) : undefined;
 const output: Document = {};
 for (const [path, token] of tokens) {
  if (token.$type === 'color' && isObject(token.$value) && isObject(token.$value.alpha)) summary.composed++;
  if (typeof token.$value === 'string' && token.$value.startsWith('{')) summary.aliases++;
  if (resolved) put(output, path, pluginToken(token, resolved.get(path)!));
 }
 return {...summary, document: plugin ? output : document};
}

/** Design Token Manager's collection manifest. Each axis varies independently. */
export function pluginFiles(prepared: PreparedPackage) {
 const groups = new Map<string, typeof prepared.tokens>();
 for (const token of prepared.tokens) {
  const name = collectionName(token);
  const group = groups.get(name) ?? [];
  group.push(token);
  groups.set(name, group);
 }
 const files: Record<string,string> = {};
 const collections: Record<string, {modes: Record<string,string[]>}> = {};
 const cache = new Map<string, Map<string,Token>>();
 for (const [name, group] of groups) {
  const axes = new Set(group.flatMap(token => Object.keys(token.variants ?? {})));
  if (axes.size > 1) throw new Error('Multiple independent axes in ' + name);
  const [axis] = axes;
  const spec = prepared.registry.axes[axis];
  const modes = spec ? [spec.default, ...spec.contexts.filter(id => id !== spec.default)] : ['default'];
  const entries: Record<string,string[]> = {};
  for (const mode of modes) {
   const context = !spec || mode === spec.default ? {} : {[axis]: mode};
   const key = JSON.stringify(context);
   if (!cache.has(key)) cache.set(key, flatten(figmaTokens(prepared, context, true).document));
   const tokens = cache.get(key)!;
   const doc: Document = {};
   for (const token of group) {
    const path = prepared.names.byId.get(token.metadata.id)!;
    put(doc, path, tokens.get(path)!);
   }
   const file = name + '.' + encodeURIComponent(mode) + '.tokens.json';
   files[file] = stableJson(doc);
   entries[mode] = [file];
  }
  collections[name] = {modes: entries};
 }
 files['manifest.json'] = JSON.stringify({name: 'Alma', collections}, null, 2);
 return files;
}
