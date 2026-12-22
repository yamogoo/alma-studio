import { describe, expect, it } from 'vitest';
import { kitItem } from '../src/theme/editor/workbench/kitComposition';
import { buttonNeedsContainer, componentAt, type SlotComponent } from '../src/theme/editor/workbench/product/brand';
import { defaultContent } from '../src/theme/editor/workbench/specifications';

describe('UI Kit canvas documents', () => {
  const outlet: SlotComponent = {
    component: 'inline', name: 'Status', props: {}, outlet: true,
    slots: { default: { component: 'icon', name: 'check', props: {} } },
  };

  it('restores named outlets, ignoring runtime input values', () => {
    const restored = kitItem('button', {
      slots: { leading: outlet }, content: { label: 'Save', trailingGlyph: 'heart', value: 'private' },
    }, defaultContent());
    expect(restored.error).toBeUndefined();
    expect(componentAt(restored.item, [{ slot: 'leading' }])).toEqual(outlet);
    expect(restored.content).toMatchObject({ label: 'Save', trailingGlyph: 'heart', value: '' });
    expect(buttonNeedsContainer(restored.item.slots)).toBe(false);
    expect(buttonNeedsContainer({ leading: { ...outlet, slots: { default: { component: 'button' } } } })).toBe(true);
  });

  it('validates nested properties before rendering a stored slot', () => {
    const nested = { ...outlet, slots: { default: { component: 'button', name: 'Save', props: { onclick: 'invalid' } } } };
    const restored = kitItem('button', { slots: { leading: nested } }, defaultContent());
    expect(restored.error).toBeTruthy();
    expect(restored.item.slots).toBeUndefined();
  });
});
