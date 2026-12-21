import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';

const read = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const ajv = new Ajv2020({ strict: true, allErrors: true });
const patch = ajv.compile(read('schemas/patch.schema.json'));
const build = ajv.compile(read('schemas/build.schema.json'));
const result = ajv.compile(read('schemas/result.schema.json'));

function accepts(validate, value) {
  assert.equal(validate(value), true, ajv.errorsText(validate.errors));
}
function rejects(validate, value) {
  assert.equal(validate(value), false, JSON.stringify(value));
}

test('the existing Modern IDE patch and the multi-format build remain valid', () => {
  accepts(patch, read('examples/modernIde.patch.json'));
  accepts(build, read('examples/build.json'));
});

test('patches use typed fields and distinguish axis selection from Foundation settings', () => {
  accepts(patch, {
    patchVersion: 1,
    selection: { platform: 'hmi', appearance: 'custom.dark' },
    foundations: { radiusBase: 0, strokeBase: 1 },
    themes: { strictContrast: 'AAA', strictContrastTarget: 'solid-white' },
    typography: { scale: 1.2, lineHeightMode: 'grid-4' }
  });
  for (const fields of [
    {}, { patchVersion: 2, selection: { density: 'compact' } }, { colors: {} },
    { colors: { seeds: { accent: '#ff' } } }, { selection: { density: 'spacious' } },
    { foundations: { profile: 'mobile' } }, { foundations: { spacingBase: 0 } },
    { typography: { scale: '1.2' } }, { typography: { monoFont: ' ' } },
    { themes: { strictContrast: true } }, { themes: { strictContrastTarget: 'both' } }
  ]) rejects(patch, { patchVersion: 1, ...fields });
});

test('bindings select exactly one axis and allow explicit reset', () => {
  const binding = { target: 'owner/token', reference: 'source/token' };
  const edit = fields => ({ patchVersion: 1, bindings: [{ ...binding, ...fields }] });
  accepts(patch, edit({ colorMode: 'dark' }));
  accepts(patch, edit({ density: 'compact', reference: null }));
  for (const fields of [{}, { colorMode: 'dark', density: 'compact' }, { colorMode: 'dark', extra: 1 },
    { density: 'custom' }, { colorMode: 'light', reference: '' }]) rejects(patch, edit(fields));
});

const buildWith = target => ({ buildVersion: 1, targets: [{ format: 'css', out: 'theme.css', ...target }] });

test('output paths stay relative and use portable separators', () => {
  accepts(build, buildWith({ out: 'web/v1.0/theme.css' }));
  for (const out of ['', ' ', '.', '..', '../a', 'x/..', 'a/../b', './a', '/a', 'a//b', 'a/', 'C:/a', 'x\\y'])
    rejects(build, buildWith({ out }));
});

test('format capabilities constrain each build target', () => {
  accepts(build, buildWith({ exclude: { layer: ['component'] } }));
  accepts(build, buildWith({ format: 'figma', appearance: 'dark-contrast', contrast: true }));
  for (const target of [
    { format: 'unknown' }, { format: 'graph', exclude: { layer: ['component'] } },
    { format: 'composition', prefix: 'app' }, { format: 'document', contrast: true },
    { format: 'component-recipes', contrast: true }, { format: 'dtcg', density: 'compact' },
    { platform: 'desktop' }, { exclude: { layer: [] } }, { overwrite: true }
  ]) rejects(build, buildWith(target));
  rejects(build, { buildVersion: 1, targets: [] });
});

test('success and failure envelopes are distinguishable even with warnings', () => {
  const error = { severity: 'error', code: 'UNKNOWN_SOURCE', message: 'Unknown source.' };
  const failure = { version: 1, command: 'plan', ok: false, data: null, diagnostics: [error] };
  accepts(result, failure);
  rejects(result, { ...failure, diagnostics: [] });
  rejects(result, { ...failure, data: {} });
  const success = { version: 1, command: 'inspect', ok: true, data: {}, diagnostics: [] };
  accepts(result, { ...success, diagnostics: [{ ...error, severity: 'warning' }] });
  rejects(result, { ...success, diagnostics: [error] });
});

test('reviewed edits carry a revision, consistent changes and per-appearance counts', () => {
  const data = {
    planId: 'p1', baseRevision: 'r1', changed: true, affectedTokens: { light: 0, dark: 1 },
    changes: [{ path: '/config/axes/selection/appearance', before: 'light', after: 'dark' }]
  };
  const plan = { version: 1, command: 'plan', ok: true, data, diagnostics: [] };
  accepts(result, plan);
  accepts(result, { ...plan, data: { ...data, changed: false, changes: [], affectedTokens: {} } });
  rejects(result, { ...plan, command: 'apply' });
  accepts(result, { ...plan, command: 'apply', data: { ...data, revision: 'r2' } });
  for (const fields of [{ changed: false }, { changes: [] }, { planId: '' }, { affectedTokens: { dark: -1 } },
    { changes: [{ path: '/config/foo~2', after: 1 }] }, { changes: [{ path: '/config/foo' }] }])
    rejects(result, { ...plan, data: { ...data, ...fields } });
});
