import {
  applySystemPreset,
  applyAlmaCarrierPreset,
  defaultConfig,
  resolveColorSteps,
  systemPresets,
  type ThemeBuilderConfig,
  type SystemPresetId,
  type CarrierId,
  type HmiDeviceType,
  type ViewingDistance,
} from '../domain';
import { normalizeEditorConfig } from '../normalizeConfig';
import { normalizeThemeAppearances } from '../themeAxes';
import { defaultCompositionConfig } from '../composition';

function upgradeLightBackgrounds(config: ThemeBuilderConfig) {
  if (config.platform.adapter !== 'alma' || config.documentVariables ||
      config.systemPresetId === 'modern-ide' || config.foundations.profile === 'desktop-modern-ide') return false;

  const hasViewTone = resolveColorSteps(config.colors).includes(25);
  let changed = false;
  for (const alias of config.themes.aliases) {
    if (alias.lightOrigin !== 'auto' && alias.lightOrigin !== 'preset') continue;
    if ((alias.id === 'canvas/background' || alias.id === 'page/background') && alias.light === 'neutral/50') {
      alias.light = 'neutral/0';
      changed = true;
    } else if (hasViewTone && (
      (alias.id === 'view/primary/background' && alias.light === 'theme/default/archetypes/canvas/background') ||
      (alias.id === 'view/secondary/background' && alias.light === 'theme/default/archetypes/sidebar/mode/default/background')
    )) {
      alias.light = 'neutral/25';
      changed = true;
    }
  }
  return changed;
}

export function initialize({ draft }: { draft?: { version: 1 | 2; config: unknown } }) {
  const presets = systemPresets.map(({ id, name, description, typography, colors, foundations }) => ({
    id,
    name,
    description,
    typography: { sansFont: typography?.sansFont, baseSize: typography?.baseSize },
    colors: { sources: colors?.sources.slice(0, 4) ?? [] },
    foundations: { profile: foundations?.profile },
  }));
  if (!draft) {
    const initial = defaultConfig();
    applySystemPreset(initial, 'alma-default');
    return { config: normalizeEditorConfig(initial), presets, migrated: false };
  }
  const savedConfig = draft.config as ThemeBuilderConfig;
  const restored = normalizeEditorConfig(savedConfig);
  const removedSubheadCalibration = ['subhead-lg', 'subhead-md'].some((id) =>
    Object.hasOwn(savedConfig.typography?.calibration ?? {}, id),
  );
  const updatedAppearanceInventory =
    savedConfig.axes && normalizeThemeAppearances(savedConfig.axes) !== savedConfig.axes;
  const upgradedCodeColors =
    restored.systemPresetId === 'alma-default' && !restored.themes.extended.code.enabled;
  if (upgradedCodeColors) restored.themes.extended.code.enabled = true;
  if (draft.version === 1 && restored.foundations.alphaSteps.includes(4)) {
    // Only replace the former global default. Local opacity overrides and other authored values survive.
    for (const role of restored.opacity) {
      if (
        role.reference === 'opacity/0' &&
        role.id === 'opacity/surface/treatment/transparent/state/default/background'
      )
        role.reference = 'opacity/4';
    }
  }
  const transparentBase = restored.opacity.find(
    (role) => role.id === 'opacity/surface/treatment/transparent/state/default/background',
  );
  const upgradedDefaultOpacity =
    restored.systemPresetId === 'alma-default' &&
    transparentBase?.reference === 'opacity/4' &&
    restored.foundations.alphaSteps.includes(8);
  if (upgradedDefaultOpacity) transparentBase.reference = 'opacity/8';
  const previousBorderSteps = { default: 4, hover: 16, pressed: 24, focused: 40, selected: 24, disabled: 0 };
  const transparentBorders = Object.entries(previousBorderSteps).map(([state, step]) => ({
    state,
    step,
    role: restored.opacity.find(
      (role) => role.id === `opacity/surface/treatment/transparent/state/${state}/border`,
    ),
  }));
  // Upgrade the complete former default pattern while retaining custom global and local opacity overrides.
  const upgradedBorderOpacity =
    restored.foundations.alphaSteps.includes(100) &&
    transparentBorders.every(
      ({ state, step, role }) =>
        role?.reference === `opacity/${step}` || (state === 'default' && role?.reference === 'opacity/0'),
    );
  if (upgradedBorderOpacity)
    for (const { role } of transparentBorders) if (role) role.reference = 'opacity/100';

  const upgradedLightBackgrounds = upgradeLightBackgrounds(restored);
  const migrated = Boolean(
    upgradedLightBackgrounds ||
    draft.version === 1 ||
    upgradedDefaultOpacity ||
    upgradedBorderOpacity ||
    upgradedCodeColors ||
    updatedAppearanceInventory ||
    removedSubheadCalibration,
  );
  return { config: restored, presets, migrated };
}

export function preset({ config, id }: { config: ThemeBuilderConfig; id: SystemPresetId }) {
  if (!systemPresets.some((p) => p.id === id)) throw new Error('Unknown preset.');
  applySystemPreset(config, id);
  return normalizeEditorConfig(config);
}

export function carrier({
  config,
  carrier,
  device,
  distance,
}: {
  config: ThemeBuilderConfig;
  carrier: CarrierId;
  device: HmiDeviceType;
  distance: ViewingDistance;
}) {
  applyAlmaCarrierPreset(config, carrier, device, distance);
  if (config.composition?.profile !== config.foundations.profile) {
    const defaults = defaultCompositionConfig(config);
    config.composition = {
      ...defaults,
      ...config.composition,
      profile: defaults.profile,
      view: defaults.view,
    };
  }
  return config;
}
