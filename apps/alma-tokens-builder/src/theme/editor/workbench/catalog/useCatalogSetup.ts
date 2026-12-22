import { computed, reactive, ref, type Ref } from 'vue';
import { axesByComponent, stateColumns, type Axis } from '../product/axes';
import { isSizingAxis } from '../product/contentSizing';
import type { Values } from '../product/contracts/model';
import type { ImageContent } from '../../imageAsset';
import type { CatalogId } from './entries';

// Use the same editable choices and state combinations as the product canvas.
// Keep defaults implicit so an untouched example retains its own interactions.
export function useCatalogSetup(selected: Ref<CatalogId>,visible:(owner:string,contract:readonly string[])=>string[]=(_,values)=>[...values]) {
  const values = reactive<Partial<Record<CatalogId, Values>>>({});
  const states = reactive<Partial<Record<CatalogId, string>>>({});
  const image = ref<ImageContent>();
  const logo = ref('google_mark_default');
  const axes = computed(() => axesByComponent.get(selected.value)!.filter(axis =>
    !isSizingAxis(axis.key) && axis.key !== 'logo'));
  const fields = computed(() => axes.value.map(axis => ({
    ...axis,
    label: axis.key[0].toUpperCase() + axis.key.slice(1),
    value: String(values[selected.value]?.[axis.key] ?? axis.initial ?? ''),
    options: [
      ...(axis.initial === undefined ? [{ value: '', label: 'Default' }] : []),
      ...axis.choices.map(choice => ({ value: String(choice), label: String(choice) })),
    ],
  })));
  function setField(axis: Axis, value: string) {
    const props = { ...values[selected.value] };
    const choice = axis.choices.find(item => String(item) === value);
    if (choice === undefined) delete props[axis.key];
    else props[axis.key] = choice;
    values[selected.value] = props;
  }
  const columns = computed(() => (stateColumns[selected.value] ?? []).filter(col=>visible(selected.value,[col.label]).length));
  const stateOptions = computed(() => columns.value.map(({ label }) => ({ value: label, label })));
  const state = computed({
    get: () => columns.value.find(col=>col.label===states[selected.value])?.label ?? 'Default',
    set: (value: string) => { states[selected.value] = value; },
  });
  const exampleProps = computed(() => {
    const pinned = state.value === 'Default' ? undefined : columns.value.find(column => column.label === state.value);
    const props = { ...values[selected.value], ...pinned?.props };
    if (selected.value === 'image') return { ...props, ...image.value };
    if (selected.value === 'almaBrand') return { ...props, logo: logo.value };
    return Object.keys(props).length ? props : undefined;
  });

  function applyExample(selection: Values) {
    values[selected.value] = Object.fromEntries(axes.value
      .filter(axis => axis.choices.includes(selection[axis.key]))
      .map(axis => [axis.key, selection[axis.key]]));
    if (selected.value === 'almaBrand' && typeof selection.logo === 'string') logo.value = selection.logo;
    state.value = 'Default';
  }
  function resetExample() {
    delete values[selected.value];
    delete states[selected.value];
    if (selected.value === 'image') image.value = undefined;
    if (selected.value === 'almaBrand') logo.value = 'google_mark_default';
  }
  return { fields, setField, state, stateOptions, image, logo, exampleProps, applyExample, resetExample };
}
