import { computed, ref, watch } from 'vue';
import { defineStore } from 'pinia';
import { useThemeBuilderStore } from './store';
import type { TypographyCalibration, TypographyRow } from './domain';

export const typographyRoleOrder = ['display', 'heading', 'title', 'body', 'label', 'caption', 'code'];
export const typographyRoleLabel = (role: string) => role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Typography';
export const typographyRowLabel = (row: TypographyRow) => row.size === 'semantic' ? typographyRoleLabel(row.role) : `${typographyRoleLabel(row.role)} ${row.size.toUpperCase()}`;

const defaultTrackingPresets = { tighter: -.05, tight: -.025, normal: 0, wide: .025, wider: .05, widest: .1 };
type TrackingPreset = keyof typeof defaultTrackingPresets;

function savedTrackingPresets() {
  try {
    const saved = JSON.parse(localStorage.getItem('alma.typography.tracking-presets') ?? '{}');
    return Object.fromEntries(Object.entries(defaultTrackingPresets).map(([key, value]) => [
      key, typeof saved[key] === 'number' && Number.isFinite(saved[key]) ? saved[key] : value,
    ])) as typeof defaultTrackingPresets;
  } catch {
    return { ...defaultTrackingPresets };
  }
}

/** Workspace controls use the existing calibrated typography rows. Preset choices
 * are editor preferences; applied values are saved in the authored calibration. */
export const useTypographyWorkspace = defineStore('typography-workspace', () => {
  const store = useThemeBuilderStore();
  const specimenText = ref('');
  const trackingPresets = ref(savedTrackingPresets());
  const rows = computed(() => store.generated.typography);
  const tracking = computed(() => {
    const first = rows.value[0];
    if (!first || !first.fontSize) return 0;
    const value = first.letterSpacing / first.fontSize;
    return rows.value.every(row => Math.abs(row.letterSpacing / row.fontSize - value) < .000001) ? Number(value.toFixed(6)) : 0;
  });

  function setTracking(value: number) {
    if (!Number.isFinite(value)) return;
    store.editTokens(() => {
      for (const row of rows.value) setCalibration(row.id, 'letterSpacing', Number((row.fontSize * value).toFixed(6)));
    });
  }

  function setTrackingPreset(key: TrackingPreset, value: number) {
    if (Number.isFinite(value)) trackingPresets.value[key] = value;
  }
  watch(trackingPresets, value => {
    try { localStorage.setItem('alma.typography.tracking-presets', JSON.stringify(value)); } catch { /* Session-only preferences remain available. */ }
  }, { deep: true });

  function setCalibration(id: string, property: keyof TypographyCalibration, value: string | number) {
    if (!String(value).trim()) return;
    const parsed = property === 'fontFamily' ? String(value) : Number(value);
    if (typeof parsed === 'number' && (!Number.isFinite(parsed) || (property !== 'letterSpacing' && parsed <= 0))) return;
    const typography = store.config.typography;
    typography.calibration ??= {};
    typography.calibration[id] ??= {};
    (typography.calibration[id] as Record<string, string | number>)[property] = parsed;
  }

  function resetCalibration(id: string, property?: keyof TypographyCalibration) {
    const calibration = store.config.typography.calibration;
    if (!calibration?.[id]) return;
    if (property) delete calibration[id][property];
    if (!property || !Object.keys(calibration[id]).length) delete calibration[id];
  }

  function fontOptions(current: string) {
    return [...new Set([current, 'Geist', 'Geist Mono', ...store.fontFamilies])].sort().map(value => ({ value, label: value }));
  }
  const standardWeights = [
    { key: 'thin', label: 'thin', value: 100 },
    { key: 'extraLight', label: 'extralight', value: 200 },
    { key: 'light', label: 'light', value: 300 },
    { key: 'regular', label: 'normal', value: 400 },
    { key: 'medium', label: 'medium', value: 500 },
    { key: 'semiBold', label: 'semibold', value: 600 },
    { key: 'bold', label: 'bold', value: 700 },
    { key: 'extraBold', label: 'extrabold', value: 800 },
    { key: 'black', label: 'black', value: 900 },
  ];
  const weightRows = computed(() => [
    ...standardWeights.map(weight => ({ ...weight, value: store.config.typography.weights[weight.key] ?? weight.value })),
    ...Object.entries(store.config.typography.weights).filter(([key]) => !standardWeights.some(weight => weight.key === key))
      .map(([key, value]) => ({ key, label: key, value })),
  ]);
  function weightOptions(current: number, currentAlias?: string) {
    const options = [...weightRows.value];
    const currentKey = currentAlias?.replace(/^weight\//, '');
    const selected = options.find(option => option.key === currentKey && option.value === current)
      ?? options.find(option => option.value === current);
    return {
      selected: selected?.key ?? String(current),
      items: [...options.map(option => ({ value: option.key, label: option.label })), ...(!selected ? [{ value: String(current), label: String(current) }] : [])],
    };
  }
  function setWeight(id: string, selection: string | number) {
    const weight = weightRows.value.find(option => option.key === selection);
    if (!weight) { setCalibration(id, 'fontWeight', selection); return; }
    store.editTokens(() => {
      store.config.typography.weights[weight.key] ??= weight.value;
      setCalibration(id, 'fontWeight', weight.value);
    });
  }

  function metricOptions(row: TypographyRow, property: 'fontSize' | 'lineHeight' | 'letterSpacing') {
    const current = row[property];
    const values = property === 'letterSpacing'
      ? Object.values(trackingPresets.value).map(value => Number((row.fontSize * value).toFixed(6)))
      : rows.value.map(item => item[property]);
    return [...new Set([current, ...values])].sort((a, b) => a - b).map(value => ({ value: String(value), label: String(value) }));
  }

  return { specimenText, trackingPresets, tracking, setTracking, setTrackingPreset, setCalibration, resetCalibration, fontOptions, weightRows, weightOptions, setWeight, metricOptions };
});
