import {readingProfile} from '../typographyMigration'
import {assertCurrentCore,isSparseVersion,latestCoreRevision} from '@alma-tokens/tokens/recipe-facets'
import {tokenInputs} from '../consumerScope';
import {newThemeRevision} from '../themeMigration';
import { initialInteraction } from '../projectInteraction';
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
import { DEFAULT_SURFACE_STATE_TONES, usesAlmaSurfacePattern } from '../surfaceModel';
import { stableJson } from '../dtcg/graph';
import { normalizeEditorConfig } from '../normalizeConfig';
import { linkAccentDefaults } from '../metaColors';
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

// Apply only on explicit creation. Restoring a project must not reintroduce removed roles.
const starterDescriptions: Record<string,string> = {
  "action": "Represents general interactive elements and secondary actions without strong visual emphasis.",
  "action-contrast": "Provides a visually distinct tonal alternative to Action for interfaces requiring additional emphasis or separation.",
  "action-inverse": "Represents the tonal counterpart of Action, used for interactive elements that require an inverted visual appearance.",
  "accent": "Expresses the product’s visual identity and highlights primary actions, selected elements, and key interface elements.",
  "danger": "Communicates errors, critical conditions, destructive actions, and negative outcomes.",
  "success": "Indicates successful operations, positive outcomes, confirmations, and valid states.",
  "warning": "Highlights potential issues, cautionary conditions, and situations requiring user attention.",
  "info": "Communicates contextual information, guidance, and non-critical notifications."
};

function almaStarter(config: ThemeBuilderConfig) {
  const roles = config.themes.default?.meta?.color;
  if (roles) {
    roles['action-contrast'] ??= {label:'Action Contrast',light:'action/400',dark:'action/600'};
    roles['action-inverse'] ??= {label:'Action Inverse',light:'action/800',dark:'action/200'};
    for (const [name, description] of Object.entries(starterDescriptions)) {
      if (roles[name]) roles[name].description ??= description;
    }
  }
  return config;
}

import {blankProject,openTokenProject,isTokenProject,type TokenProject} from '../tokenProject'

type ProjectOptions={platformEnabled?:boolean; starter?:'empty'|'tokens'; revision?:45|46|47|48|49|50|53; draft?:{version:1|2;config:unknown}}
type BlankOptions={starter:'blank';revision?:typeof latestCoreRevision;platformEnabled?:boolean;draft?:never}
type SavedTokens={draft:{version:2;config:TokenProject};revision?:typeof latestCoreRevision;platformEnabled?:never;starter?:never}
export function initialize(options:BlankOptions|SavedTokens):{config:TokenProject;presets:never[];migrated:false}
export function initialize(options:ProjectOptions):ReturnType<typeof initializeProfile>
export function initialize(options:ProjectOptions|BlankOptions|SavedTokens){
 const {starter,draft,revision=latestCoreRevision,platformEnabled}=options
 if(starter==='blank'||isTokenProject(draft?.config)){
  if(draft&&(starter!==undefined||platformEnabled!==undefined||draft.version!==2))throw Error('Cannot replace saved token architecture')
  if(revision!==latestCoreRevision)throw Error('Unsupported Core '+revision)
  return {config:draft?openTokenProject(draft.config):blankProject(platformEnabled),presets:[],migrated:false as const}
 }
 return initializeProfile(options as ProjectOptions)
}
function initializeProfile({draft,revision=latestCoreRevision,starter,platformEnabled}:ProjectOptions){
 const presets = systemPresets.map(({ id, name, description, typography, colors, foundations }) => ({
    id,
    name,
    description,
    typography: { sansFont: typography?.sansFont, baseSize: typography?.baseSize },
    colors: { sources: colors?.sources.slice(0, 4) ?? [] },
    foundations: { profile: foundations?.profile },
  }));
  if (platformEnabled !== undefined && (draft || revision !== latestCoreRevision || typeof platformEnabled !== 'boolean'))
    throw Error('Platform choice requires a new current project. Review changes to saved drafts first.')
  function created(config:ThemeBuilderConfig) {
    if (platformEnabled === false) {
      config.platformRecovery = {version:1,rows:[],readingProfile:config.typography.readingProfile}
      config.typography.readingProfile = readingProfile(config)
      config.platform.enabled = false
    } else if (platformEnabled) config.platform.enabled = true
    return {config,presets,migrated:false}
  }
  if(starter!==undefined){
    if(draft)throw Error('A starter cannot overwrite a saved draft')
    if(revision!==latestCoreRevision||!['empty','tokens'].includes(starter))throw Error('Token starters require Core '+latestCoreRevision)
  }
  if (!draft) {
    const initial = defaultConfig();
    applySystemPreset(initial, 'alma-default');
    initial.settings!.interaction=initialInteraction(initial);
    const preset = almaStarter(normalizeEditorConfig(initial));
    if (starter === 'empty') {
      // Retain the normal foundation, typography and density calibration. Do not
      // run preset migration, which generates the built-in appearance graph.
      preset.components.consumerScope = 'disconnected';
      const { themes } = preset;
      themes.aliases = [];
      themes.default = {};
      themes.revision = { version: latestCoreRevision, origin: 'new' };
      themes.modules = { version: 1, code: { enabled: false } };
      themes.extended = {
        roles: [],
        organization: { version: 1, sections: [], archetypes: [{ id: 'archetypes', label: 'Archetypes', tokens: [] }] },
      };
      themes.stateApplications = {};
      themes.stateOverrides = {};
      themes.transparency.overrides = {};
      delete themes.surfaceBases;
      preset.schemaVersion = 50;
      return created(normalizeEditorConfig(preset, false));
    }
    const config = revision === 45 || revision === 46 || isSparseVersion(revision) ? newThemeRevision(preset, revision) : preset;
    return created(starter === 'tokens' ? tokenInputs(config) : config)
  }
  assertCurrentCore(draft.config)
  const savedConfig = draft.config as ThemeBuilderConfig;
  const restored = normalizeEditorConfig(savedConfig,false);
  const removedSubheadCalibration = ['subhead-lg', 'subhead-md'].some((id) =>
    Object.hasOwn(savedConfig.typography?.calibration ?? {}, id),
  );
  const updatedAppearanceInventory =
    savedConfig.axes && normalizeThemeAppearances(savedConfig.axes) !== savedConfig.axes;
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

  // Only upgrade the former shared or complete preset pattern, never individual edited offsets.
  const { statePattern, surfaceModel } = restored.themes;
  const solid = statePattern.treatmentPatterns?.solid;
  const previousSolid = {
    strategy: 'auto',
    toneOffsets: { hover: -2, pressed: 2, focused: 1, selected: 1, disabled: -1 },
    channelToneOffsets: { foreground: { hover: 3 } },
    borderToneOffset: -1,
  };
  const upgradedSolid = usesAlmaSurfacePattern(restored) && !restored.documentVariables &&
    (!solid || stableJson(solid) === stableJson(previousSolid)) && !statePattern.channelToneOffsets &&
    statePattern.strategy === 'auto' && surfaceModel?.version === 3 && !surfaceModel.borderToneOffset &&
    Object.entries(DEFAULT_SURFACE_STATE_TONES).every(([key, offset]) =>
      statePattern.toneOffsets?.[key as keyof typeof DEFAULT_SURFACE_STATE_TONES] === offset);
  // Pin this historical upgrade to its original result across later preset changes.
  if (upgradedSolid) (statePattern.treatmentPatterns ??= {}).solid = {
    strategy:'auto',toneOffsets:{...DEFAULT_SURFACE_STATE_TONES},borderToneOffset:-1,
    channelToneOffsets:{foreground:{hover:3},border:{hover:-3}},
  };
  const upgradedLightBackgrounds = upgradeLightBackgrounds(restored);
  const upgradedAccent = linkAccentDefaults(restored);
  const migrated = Boolean(
    upgradedAccent ||
    upgradedSolid ||
    upgradedLightBackgrounds ||
    draft.version === 1 ||
    upgradedDefaultOpacity ||
    upgradedBorderOpacity ||
    !savedConfig.themes.modules ||
    updatedAppearanceInventory ||
    removedSubheadCalibration,
  );
  return { config: restored, presets, migrated };
}

export function preset({ config, id }: { config: ThemeBuilderConfig; id: SystemPresetId }) {
  if (!systemPresets.some((p) => p.id === id)) throw new Error('Unknown preset.');
  applySystemPreset(config, id);
  const result = normalizeEditorConfig(config);
  return id === 'alma-default' ? almaStarter(result) : result;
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
