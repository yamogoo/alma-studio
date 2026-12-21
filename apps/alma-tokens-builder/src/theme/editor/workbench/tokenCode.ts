import { ALMA_COLOR_TREATMENTS, ALMA_INTERACTION_STATES, colorPrimitiveName, generateFoundations,
  type StateColorStrategy, type ThemeBuilderConfig, type TransparencyPreset } from '../domain';
import { DEFAULT_SURFACE_BORDER_TONE_OFFSET, editableSurfaceTreatmentPattern, effectiveSurfaceTreatmentPattern, usesOpacityStateGeneration } from '../surfaceModel';
import { setPaletteSeed } from '../specializedEditors';
import { surfaceOpacityRoleId } from '../tokenArchitecture';

export type TokenEdit = (config: ThemeBuilderConfig) => void;
type Field = {
  type: string;
  value: string;
  options?: readonly string[];
  parse: (value: string) => TokenEdit | string;
};
export type TokenCode = ReturnType<typeof tokenCode>;
export type Problem = { line: number; message: string };
export const declaration = /^\s*(token)\s+([^\s:]+)\s*:\s*([\w-]+)\s*=\s*(\S*)\s*$/d;

function choice<T extends string>(type: string, value: string, options: readonly T[], write: (draft: ThemeBuilderConfig, v: T) => void): Field {
  return { type, value, options, parse(input) {
    const option = options.find(item => item === input);
    if (!option) return type === 'opacity' ? 'Choose a Foundation opacity reference.' : 'Expected ' + options.join(', ') + '.';
    return draft => write(draft, option);
  } };
}

function numeric(type: string, value: number, unit: string, write: (draft: ThemeBuilderConfig, n: number) => void): Field {
  return { type, value: String(value) + unit, parse(input) {
    const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(px|ms)?$/i.exec(input);
    const n = Number(match?.[1]);
    if (!Number.isFinite(n) || (match?.[2] ?? '') !== unit) return unit ? 'Expected a number in ' + unit + '.' : 'Expected a number.';
    if (type === 'font-weight' && (n < 1 || n > 1000)) return 'Font weight must be between 1 and 1000.';
    if (type === 'font-size' || type === 'scale') {
      if (n <= 0) return 'Expected a positive number.';
    } else if (n < 0) return 'Expected a non-negative number.';
    return draft => write(draft, n);
  } };
}

function tone(value: number | undefined, write: (draft: ThemeBuilderConfig, n: number) => void, inherit?: TokenEdit): Field {
  return { type: 'tone', value: value === undefined ? 'inherit' : String(value), options: inherit ? ['inherit'] : [], parse(input) {
    if (inherit && input === 'inherit') return inherit;
    if (!/^[+-]?\d+$/.test(input) || !Number.isSafeInteger(Number(input))) return 'Expected a whole tone offset' + (inherit ? ' or inherit.' : '.');
    return draft => write(draft, Number(input));
  } };
}

// Project the editable inputs only. No path from the text is used to traverse the config.
export function tokenCode(config: ThemeBuilderConfig) {
  const fields = new Map<string, Field & { line: number }>();
  const groups: { label: string; line: number }[] = [];
  const lines: string[] = [];
  function group(label: string) {
    if (lines.length) lines.push('');
    groups.push({ label, line: lines.length + 1 });
    lines.push('// ' + label);
  }
  function add(path: string, field: Field) {
    fields.set(path, { ...field, line: lines.length + 1 });
    lines.push(`token ${path} : ${field.type} = ${field.value}`);
  }

  const foundations = generateFoundations(config.foundations);
  const references = foundations.filter(token => token.kind === 'opacity').map(token => token.name);
  const roles = new Map(config.opacity.map(role => [role.id, role.reference]));
  const channels = ['background', 'foreground', 'border'] as const;
  for (const treatment of ALMA_COLOR_TREATMENTS) {
    const label = treatment[0].toUpperCase() + treatment.slice(1);
    const pattern = effectiveSurfaceTreatmentPattern(config.themes.statePattern, treatment, config.themes.transparency);
    const editable = (draft: ThemeBuilderConfig) => editableSurfaceTreatmentPattern(draft.themes, treatment);
    group(label + ' · State pattern');
    add(treatment + '/strategy', choice<StateColorStrategy>('strategy', pattern.strategy, ['auto', 'tone-shift', 'alpha-overlay'],
      (draft, value) => { editable(draft).strategy = value; }));
    for (const channel of channels) {
      lines.push('');
      for (const state of ALMA_INTERACTION_STATES) {
        const path = [treatment, channel, state].join('/');
        if (state === 'default') {
          if (channel === 'border') add(path, tone(pattern.borderToneOffset,
            (draft, n) => { editable(draft).borderToneOffset = n; },
            draft => { delete editable(draft).borderToneOffset; }));
        } else if (channel === 'background') {
          add(path, tone(pattern.toneOffsets[state], (draft, n) => { editable(draft).toneOffsets[state] = n; }));
        } else {
          add(path, tone(pattern.channelToneOffsets?.[channel]?.[state], (draft, n) => {
            const overrides = editable(draft).channelToneOffsets ??= {};
            (overrides[channel] ??= {})[state] = n;
          }, draft => { delete editable(draft).channelToneOffsets?.[channel]?.[state]; }));
        }
      }
    }
    group(label + ' · Opacity');
    for (const channel of channels) {
      if (channel !== 'background') lines.push('');
      for (const state of ALMA_INTERACTION_STATES) {
        const id = surfaceOpacityRoleId(treatment, state, channel);
        add([treatment, 'opacity', channel, state].join('/'), choice('opacity', roles.get(id) ?? 'unset', references, (draft, reference) => {
          const role = draft.opacity.find(row => row.id === id);
          if (role) role.reference = reference;
          else draft.opacity.push({ id, reference });
        }));
      }
    }
  }

  const model = config.themes.surfaceModel;
  if (model?.version === 3) {
    group('Surface · Prominence');
    for (const level of model.prominences) {
      add('surface/prominence/' + level, tone(model.tones[level], (draft, n) => {
        const target = draft.themes.surfaceModel;
        if (target?.version === 3) target.tones[level] = n;
      }));
    }
    add('surface/border/default', tone(model.borderToneOffset ?? DEFAULT_SURFACE_BORDER_TONE_OFFSET, (draft, n) => {
      const target = draft.themes.surfaceModel;
      if (target?.version === 3) target.borderToneOffset = n;
    }));
  }

  group('State generation defaults');
  const { statePattern, transparency } = config.themes;
  add('state/transparency', choice<TransparencyPreset>('preset', transparency.preset, ['opaque', 'subtle', 'layered', 'glass', 'custom'],
    (draft, value) => { draft.themes.transparency.preset = value; }));
  for (const key of ['hover', 'pressed', 'focused', 'disabledOpacity'] as const) {
    const percent = key === 'disabledOpacity' || usesOpacityStateGeneration(statePattern, transparency);
    const unit = percent ? '%' : '';
    const max = percent ? 100 : 4;
    add('state/' + key, {
      type: percent ? 'percentage' : 'tone',
      value: statePattern[key] + unit,
      parse(input) {
        const match = /^(\d+)(%?)$/.exec(input);
        if (!match || match[2] !== unit || Number(match[1]) > max) return `Expected a whole value from 0 to ${max}${unit}.`;
        return draft => { draft.themes.statePattern[key] = Number(match[1]); };
      },
    });
  }

  const palettes = new Map(config.colors.sources.map(source => [colorPrimitiveName(source.name), source]));
  if (palettes.size) group('Palette seeds');
  for (const [name, source] of palettes) {
    add('color/' + encodeURIComponent(name), { type: 'color', value: source.hex, parse(input) {
      if (!/^#[\da-f]{6}$/i.test(input)) return 'Expected a six-digit hex color.';
      return draft => setPaletteSeed(draft, source, input);
    } });
  }

  for (const kind of ['spacing', 'sizing', 'radius', 'strokeWidth', 'blur', 'elevation', 'motion']) {
    const tokens = foundations.filter(token => token.kind === kind);
    if (!tokens.length) continue;
    group(kind === 'strokeWidth' ? 'Stroke width' : kind[0].toUpperCase() + kind.slice(1));
    for (const token of tokens) {
      const duration = token.name.startsWith('motion/duration/');
      const field = numeric(duration ? 'duration' : kind, token.value, duration ? 'ms' : 'px', (draft, n) => {
        (draft.foundations.values ??= {})[token.name] = n;
      });
      if (config.foundations.values?.[token.name] !== undefined) {
        const parse = field.parse;
        field.options = ['inherit'];
        field.parse = input => input === 'inherit' ? draft => { delete draft.foundations.values?.[token.name]; } : parse(input);
      }
      add(token.name, field);
    }
  }
  group('Typography');
  const type = config.typography;
  add('type/base', numeric('font-size', type.baseSize, 'px', (draft, n) => { draft.typography.baseSize = n; }));
  add('type/scale', numeric('scale', type.scale, '', (draft, n) => { draft.typography.scale = n; }));
  add('type/lineHeight', choice('line-height', type.lineHeightMode, ['normal', 'grid-4', 'grid-8', 'optical'] as const,
    (draft, value) => { draft.typography.lineHeightMode = value; }));
  for (const [name, weight] of Object.entries(type.weights)) {
    add('weight/' + encodeURIComponent(name), numeric('font-weight', weight, '', (draft, n) => { draft.typography.weights[name] = n; }));
  }
  return { fields, groups, text: lines.join('\n') };
}

export function parseTokenCode(source: TokenCode, text: string) {
  const seen = new Set<string>();
  const edits: TokenEdit[] = [];
  const problems: Problem[] = [];
  const lines = text.split('\n');
  lines.forEach((raw, index) => {
    const line = index + 1;
    if (/^\s*(?:\/\/|$)/.test(raw)) return;
    const match = declaration.exec(raw);
    if (!match) return problems.push({ line, message: 'Expected token path : type = value' });
    const [, , path, type, value] = match;
    const field = source.fields.get(path);
    if (!field) return problems.push({ line, message: 'Unknown token ' + path });
    if (seen.has(path)) return problems.push({ line, message: 'Duplicate token ' + path });
    seen.add(path);
    if (type !== field.type) return problems.push({ line, message: 'Expected type ' + field.type });
    if (value === field.value) return;
    const change = field.parse(value);
    if (typeof change === 'string') problems.push({ line, message: change });
    else edits.push(change);
  });
  if (!problems.length && seen.size !== source.fields.size) {
    const missing = [...source.fields.keys()].find(path => !seen.has(path))!;
    problems.push({ line: Math.min(lines.length, source.fields.get(missing)!.line),
      message: 'Missing token ' + missing });
  }
  const apply: TokenEdit | undefined = !problems.length && edits.length ? draft => {
    for (const edit of edits) edit(draft);
  } : undefined;
  return { problems, apply, count: edits.length };
}
