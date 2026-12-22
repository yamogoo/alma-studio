import './componentLayers.scss';
import type { FunctionDirective, VNode } from 'vue';
import { catalogEntries, type CatalogId } from './catalog/entries';
import { dsPrefix } from '@alma-tokens/tokens/prefix';

export interface ComponentLayer {
  label: string;
  kind: 'component' | 'element';
  element: Element;
  children: ComponentLayer[];
  id?: CatalogId;
}

// Keep the live VNode at the preview boundary only. The catalog frame loads
// a separate Vue bundle, so use a shared symbol and avoid realm-specific instanceof.
const source = Symbol.for('alma.kit.layers');
type Preview = Element & { [source]?: VNode };
export const vLayerSource: FunctionDirective<Preview> = (el, _, vnode) => { el[source] = vnode; };

const catalog = new Map<string, typeof catalogEntries[number]>(catalogEntries.map(entry => [entry.name, entry]));
function elementLabel(el: Element) {
  if (el.hasAttribute('data-motion-visual')) return 'Visual · ' + el.localName;
  const slot = el.getAttribute('data-slot');
  const outlet = el.getAttribute('data-outlet');
  if (el.getAttribute('data-builtin') === 'label') return 'Text · ' + el.localName;
  const part = el.getAttribute('data-builtin') || el.getAttribute('data-part') ||
    [...el.classList].find(name => name.startsWith(dsPrefix + '-') && name.includes('__'))?.split('__')[1];
  const name = outlet || (slot ? slot + ' slot' : part?.replaceAll('-', ' '));
  if (name && name !== 'root' && name !== el.localName) return name[0].toUpperCase() + name.slice(1) + ' · ' + el.localName;
  return el.localName;
}

function collect(node: VNode, root: Element): ComponentLayer[] {
  const el = node.el?.nodeType === 1 ? node.el as Element : undefined;
  if (el && (!root.contains(el) || el.matches('[hidden],input[type=hidden],input[aria-hidden=true],script,style,.workbench-sr-only'))) return [];
  if (node.component) {
    const { type, subTree } = node.component;
    const children = collect(subTree, root);
    const name = type.__name ?? type.name ?? '';
    const entry = catalog.get(name);
    const glyph = name.endsWith('Icon') && el?.localName === 'svg';
    if ((!entry && !glyph) || !children.length) return children;
    return [{ label: entry?.label ?? name, id: entry?.id, kind: 'component', element: el ?? children[0].element, children }];
  }
  // Slots are already resolved in subTree. Never invoke slot functions or read form values.
  const children = el?.localName !== 'svg' && Array.isArray(node.children)
    ? node.children.flatMap(child => typeof child === 'object' && child ? collect(child as VNode, root) : [])
    : [];
  if (!el || typeof node.type !== 'string' || el === root) return children;
  return [{ label: elementLabel(el), kind: 'element', element: el, children }];
}

export function componentLayers(root: Preview, id: CatalogId): ComponentLayer[] {
  const entry = catalogEntries.find(item => item.id === id);
  if (!root[source] || !entry) return [];
  const layers = collect(root[source], root);
  // Examples may wrap the specimen in a demo form or render sibling counters.
  function instances(rows: ComponentLayer[]): ComponentLayer[] {
    return rows.flatMap(row => row.id === id ? [row] : instances(row.children));
  }
  const matches = instances(layers);
  if (matches.length) return matches;
  return layers.length ? [{ label: entry.label, kind: 'component', element: layers[0].element, children: layers }] : [];
}
