import { computed } from 'vue';
import { useThemeBuilderStore } from '../../store';
import { sizeLabel, type AxisValue } from './brand';
import type { Axis } from './axes';

// Show metrics for the active appearance. The document stores the style ID,
// so recalibrating a type scale never freezes an old pixel value in a set.
export function useSizingOptions() {
  const store = useThemeBuilderStore();
  const metrics = computed(() => new Map(store.generated.typography.map(row => [row.id, row])));
  function options(axis: Axis) {
    return axis.key === 'typography' ? axis.choices.filter(value => metrics.value.has(String(value))) : axis.choices;
  }
  function optionLabel(key: string, value: AxisValue) {
    if (key === 'typography') {
      const row = metrics.value.get(String(value));
      if (row) return row.id + ' · ' + row.fontSize + 'px / ' + row.lineHeight + 'px';
    }
    if (key === 'size' || key === 'iconSize') return sizeLabel(value);
    return typeof value === 'boolean' ? value ? 'On' : 'Off' : String(value);
  }
  return { options, optionLabel };
}
