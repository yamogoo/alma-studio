import { readCompositionTree } from './product/axes';
import { entries, type BrandItem, type Composition } from './product/brand';
import type { CatalogId } from './catalog/entries';
import type { SpecimenContent } from './specifications';

export const kitKey = 'alma.uiKit.v1';
// Only store authored content. In particular, never save values typed into the preview inputs.
const fields = ['leading', 'trailing', 'label', 'showLabel', 'glyph', 'leadingGlyph', 'trailingGlyph', 'placeholder', 'actions',
  'title', 'description', 'body', 'footer', 'header', 'showFooter'] as const;
export type KitContent = Pick<SpecimenContent, typeof fields[number]>;
export type KitPatch = Pick<Composition, 'slots' | 'parts'> & { content?: Partial<KitContent> };

export function kitEntries(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function kitItem(component: CatalogId, source: unknown, defaults: SpecimenContent) {
  const raw = kitEntries(source);
  const content = { leadingGlyph: '', trailingGlyph: '', ...defaults };
  const saved = kitEntries(raw.content);
  for (const key of fields) {
    if (typeof saved[key] === typeof content[key]) Object.assign(content, { [key]: saved[key] });
  }
  const item: BrandItem = { id: component, component, name: entries.get(component)!.label, annotation: '', axes: {} };
  try {
    Object.assign(item, readCompositionTree({ ...raw, component }));
    return { item, content };
  } catch {
    return { item, content, error: 'This composition contains unsupported components or properties. Reset the specimen to clear it.' };
  }
}
