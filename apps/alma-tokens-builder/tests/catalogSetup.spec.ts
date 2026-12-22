import { ref } from 'vue';
import { expect, it } from 'vitest';
import { catalogEntries, type CatalogId } from '../src/theme/editor/workbench/catalog/entries';
import { useCatalogSetup } from '../src/theme/editor/workbench/catalog/useCatalogSetup';

it('keeps choices typed, independent per example and separate from sizing and media controls', () => {
  const selected = ref<CatalogId>('separator');
  const setup = useCatalogSetup(selected);
  for (const entry of catalogEntries.filter(entry => !entry.tokenSpecimen)) {
    selected.value = entry.id;
    const fields = setup.fields.value;
    const keys = fields.map(field => field.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const field of fields) {
      expect(['typography', 'iconSize', 'logo']).not.toContain(field.key);
      expect(field.options.map(option => option.value)).toContain(field.value);
      for (const choice of field.choices) {
        setup.setField(field, String(choice));
        expect(setup.exampleProps.value).toHaveProperty(field.key, choice);
      }
    }
    setup.resetExample();
  }
});

it('restores an example from the canvas and releases pinned states on reset', () => {
  const selected = ref<CatalogId>('splitButton');
  const setup = useCatalogSetup(selected);
  setup.applyExample({ intent: 'accent', separatorTone: 'lighter', unrelated: true });
  expect(setup.stateOptions.value.map(option => option.label)).toEqual(['Default', 'Disabled']);
  setup.state.value = 'Disabled';
  expect(setup.exampleProps.value).toEqual({ intent: 'accent', separatorTone: 'lighter', disabled: true });
  selected.value = 'separator';
  expect(setup.state.value).toBe('Default');
  expect(setup.fields.value.map(field => field.key)).toEqual(['intent', 'orientation']);
  setup.applyExample({ intent: 'success', orientation: 'vertical' });
  expect(setup.exampleProps.value).toEqual({ intent: 'success', orientation: 'vertical' });
  selected.value = 'splitButton';
  expect(setup.state.value).toBe('Disabled');
  setup.state.value = 'Default';
  expect(setup.exampleProps.value).toEqual({ intent: 'accent', separatorTone: 'lighter' });
  setup.state.value = 'Disabled';
  setup.resetExample();
  expect(setup.state.value).toBe('Default');
  expect(setup.exampleProps.value).toBeUndefined();
  selected.value = 'separator';
  expect(setup.exampleProps.value).toEqual({ intent: 'success', orientation: 'vertical' });
});
