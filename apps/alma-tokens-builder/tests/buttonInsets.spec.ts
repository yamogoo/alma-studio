import { afterEach, expect, it, vi } from 'vitest';
import { defaultConfig } from '../src/theme/editor/domain';
import { buildTheme } from '../src/theme/editor/engine/theme';
import { normalizeEditorConfig } from '../src/theme/editor/normalizeConfig';
import { resolveSpecimen } from '../src/theme/editor/workbench/resolveSpecimen';
import { changeVariant, componentSpecification, readWorkbenchPreferences } from '../src/theme/editor/workbench/specifications';

const button = componentSpecification('button');
afterEach(() => vi.unstubAllGlobals());

it('restores both Button insets independently and preserves older selections', () => {
  const stored = { ...button.defaults, Size: 'lg', RadiusStrategy: 'full' };
  delete stored.InsetInlineStart;
  delete stored.InsetInlineEnd;
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ variants: { button: stored } }) });
  expect(readWorkbenchPreferences().variants.button).toEqual({
    ...stored, InsetInlineStart: 'insetVertical', InsetInlineEnd: 'insetVertical',
  });
  stored.InsetInlineEnd = 'default';
  expect(readWorkbenchPreferences().variants.button).toEqual({ ...stored, InsetInlineStart: 'insetVertical' });
});

it('merges legacy Natural into default without changing pinned previews', () => {
  const stored = { ...button.defaults, State: 'hover' };
  for (const natural of [true, false]) {
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ natural, variants: { button: stored } }) });
    expect(readWorkbenchPreferences().variants.button?.State).toBe(natural ? 'default' : 'hover');
  }
});

it('uses the chosen geometry token per edge at every size and density', () => {
  const config = normalizeEditorConfig(defaultConfig());
  const { generated } = buildTheme(config, 'light');
  for (const Size of ['sm', 'md', 'lg', 'xl']) {
    const original = { ...button.defaults, Size };
    const { selection, adjusted } = changeVariant(button, original, 'InsetInlineStart', 'default');
    expect(adjusted).toEqual([]);
    expect(selection).toEqual({ ...original, InsetInlineStart: 'default' });
    for (const density of ['compact', 'default', 'comfortable'] as const) {
      const context = { mode: 'light' as const, density, product: 'default' };
      const base = resolveSpecimen('button', original, generated, config, context);
      const mixed = resolveSpecimen('button', selection, generated, config, context);
      expect(mixed.errors).toEqual([]);
      expect(mixed.styles.root.paddingInlineEnd).toEqual(base.styles.root.paddingBlock);
      expect(mixed.styles.root.height).toEqual(base.styles.root.height);
      const path = (css: string) => mixed.dependencies.find(d => d.property === css)?.chain;
      expect(path('paddingInlineStart')).toContain(`component/default/archetypes/control/size/${Size}/paddingInline`);
      expect(path('paddingInlineEnd')).toContain(`component/default/archetypes/control/size/${Size}/paddingBlock`);
    }
  }
});
