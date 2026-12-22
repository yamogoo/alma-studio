import { computed } from 'vue';
import { previewLayers } from '../backgroundLayers';
import { contractCssName } from '../dtcg/css';
import { useThemeBuilderStore } from '../store';
import { useTokenAuthoring } from '../useTokenAuthoring';
import { appearanceLabel, previewPlaneBackground } from './appearancePalette';
import type { SpecimenContext } from './resolveSpecimen';
import { SPECIMEN_BACKGROUNDS } from './specifications';

export type PreviewBackground = typeof SPECIMEN_BACKGROUNDS[number];
export const backgroundOptions = SPECIMEN_BACKGROUNDS.map(value => ({ value, label: appearanceLabel(value) }));

export function usePreviewBackground(
  selected: () => PreviewBackground,
  context: () => Pick<SpecimenContext, 'mode' | 'product' | 'linkedColors'>,
) {
  const store = useThemeBuilderStore();
  const catalog = useTokenAuthoring();
  return computed(() => {
    const plane = selected();
    if (plane === 'default') return { backgroundColor: 'var(--workspace-view-bg)' };
    const { mode, product, linkedColors } = context();
    const backgroundColor = previewPlaneBackground(catalog.resolved, mode, product, plane === 'checker' ? 'canvas' : plane,
      linkedColors ? path => contractCssName(path, 'color', store.config) : undefined);
    if (plane === 'checker') return { backgroundColor };
    return { backgroundColor, ...previewLayers(store.config, store.previewAppearance, plane, 'default', store.generated.colorRoles) };
  });
}
