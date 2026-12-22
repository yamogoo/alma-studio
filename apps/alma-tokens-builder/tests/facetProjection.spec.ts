import { expect, it } from 'vitest';
import ts from 'typescript';
import { newComponent, productCatalog, readProduct } from '../src/theme/editor/workbench/product/axes';
import { emptyProduct, definition, copy, type Context } from '../src/theme/editor/workbench/product/contracts/model';
import { promote } from '../src/theme/editor/workbench/product/contracts/canvas';
import { setDirect } from '../src/theme/editor/workbench/product/contracts/componentApi';
import { pack, unpack, validate } from '../src/theme/editor/workbench/product/contracts/document';
import { examples, part } from '../src/theme/editor/workbench/product/contracts/examples';
import { applyPattern } from '../src/theme/editor/workbench/product/contracts/facetMap';
import { vueModule } from '../src/theme/editor/workbench/product/contracts/mappingExport';
import { importApi, kitId, kitProduct, publicContract, declaration } from '../src/theme/editor/workbench/product/contracts/publication';
import { projectValue, removeProjection } from '../src/theme/editor/workbench/product/contracts/projection';
import { resolve, resolvePublic } from '../src/theme/editor/workbench/product/contracts/resolve';
import { mapInputs } from '@alma-tokens/core-tokens/binding';

const ctx: Context = { catalog: productCatalog, dimensions: {}, variants: {} };
function setup(component = 'button') {
  const p = kitProduct(emptyProduct(), ctx, component);
  const id = kitId(component);
  const d = p.definitions[id];
  const edge = projectValue(p, ctx, id, 'root.state', 'disabled', 'disabled');
  const key = d.projections![edge].source;
  return { p, id, d, edge, key };
}

it.each(['button', 'iconButton'])('reuses the native input and releases to self state on %s', component => {
  const { p, id, d, edge, key } = setup(component);
  expect(key).toBe('prop_root_disabled');
  expect(publicContract(p, ctx, id).properties.filter(f => f.name === 'disabled')).toHaveLength(1);
  expect(declaration(publicContract(p, ctx, id))).not.toContain('"state"');
  setDirect(d, 'root.pressed', true);
  applyPattern(p, ctx, id, 'root', 'state', resolve(p, ctx, id).values);
  for (const state of ['hover', 'pressed', 'focused', 'selected']) {
    const render = (disabled?: boolean) => resolvePublic(p, ctx, id, { props: { disabled, pressed: true, ...(component === 'iconButton' && { label: 'Save' }) }, state: { state } });
    expect(render(true).issues).toEqual([]);
    expect(render(true).roots[0].props).toMatchObject({ state: 'disabled', disabled: true, pressed: true });
    expect(render(false).roots[0].props).toMatchObject({ state, pressed: true });
    expect(render().roots[0].props).toMatchObject({ state });
  }
  d.facets[key].initial = true;
  expect(resolvePublic(p, ctx, id, { props: { disabled: undefined } }).roots[0].props.disabled).toBe(true);
  expect(resolvePublic(p, ctx, id, { props: { disabled: false } }).roots[0].props.disabled).toBeUndefined();
  removeProjection(d, edge);
  expect(d.facets[key]).toBeUndefined();
  expect(publicContract(p, ctx, id).properties.find(f => f.name === 'disabled')?.kind).toBe('Exposed');
});

it('publishes Input value, appearance and validation through the same API used in Interact and Vue export', () => {
  const p = kitProduct(emptyProduct(), ctx, 'input');
  const id = kitId('input');
  const api = publicContract(p, ctx, id);
  expect(api.issues).toEqual([]);
  expect(api.members?.models).toContain('modelValue');
  expect(api.members?.slots).toEqual(expect.arrayContaining(['leading-slot', 'trailing-slot', 'control']));
  const props = { modelValue: '0123', intent: 'accent', treatment: 'subtle', prominence: 'high', readonly: true, placeholder: 'Code' };
  const tree = resolvePublic(p, ctx, id, { props });
  expect(tree.issues).toEqual([]);
  expect(tree.roots[0].props).toMatchObject(props);
  expect(api.properties.map(f => f.name)).not.toContain('as');
  for (const key of ['size', 'intent', 'treatment', 'prominence']) {
    for (const component of ['inputGroup', 'inputOTP']) {
      expect(ctx.catalog[component].axes[key]).toMatchObject({
        choices: ctx.catalog.input.axes[key].choices, initial: ctx.catalog.input.axes[key].initial,
      });
    }
  }
  const code = vueModule(p, ctx, id);
  expect(code).toContain('"modelValue"?: string | number');
  const scheme = JSON.parse(code.split('export const mappingSchemes = ')[1].split(' as const;')[0])[id];
  expect(mapInputs(scheme, props)).toMatchObject({ 'root.modelValue': '0123', 'root.prominence': 'high' });
});

it('projects a shared flag into a search field and clear action without losing local restrictions', () => {
  const p = examples();
  const search = (disabled: boolean) => resolvePublic(p, ctx, 'searchBar', { props: { disabled }, state: { hasValue: true } });
  expect(search(true).values).toMatchObject({ 'field.disabled': true, 'clearAction.disabled': true, 'clearAction.state': 'disabled' });
  expect(search(false).values['field.disabled']).toBeUndefined();
  (p.overrides.searchBar ??= {})['clearAction.disabled'] = true;
  expect(search(false).values['clearAction.disabled']).toBe(true);
  expect(search(false).values.trailingMode).toBe('clear');
});

it('preserves a nested public boundary and pins an inherited API without changing the parent', () => {
  const { p, d, key } = setup();
  const original = copy(d);
  const save = promote(p, newComponent('button'));
  save.name = 'SaveButton';
  save.facets[key].name = 'blocked';
  save.locks['root.intent'] = 'value';
  save.locks['root.treatment'] = 'value';
  Object.assign(p.overrides[save.id] ??= {}, { 'root.intent': 'accent', 'root.treatment': 'solid' });
  for (const name of ['prominence', 'type']) setDirect(save, 'root.' + name, false);
  expect(publicContract(p, ctx, save.id).properties.map(f => f.name).sort()).toEqual(['blocked', 'size']);
  const parent = p.definitions.parent = definition('parent', 'Parent', [part('child', save.id)]);
  projectValue(p, ctx, parent.id, 'child.' + key, true, 'busy');
  const snapshot = readProduct(JSON.stringify({ format: 'alma.product', version: 3,
    sheets: [{ id: 'sheet', title: 'Test', sections: [] }], product: pack(p) })).product!;
  expect(resolvePublic(snapshot, ctx, parent.id, { props: { busy: true } }).children.child.roots[0].props.disabled).toBe(true);
  expect(resolvePublic(snapshot, ctx, parent.id, { props: { busy: false } }).children.child.roots[0].props.disabled).toBeUndefined();
  expect(d).toEqual(original);
});

it('rejects ambiguous, invalid, locked and unsupported connections before rendering', () => {
  const { p, d, id, edge } = setup();
  const codes = () => validate(p, ctx).map(i => i.code);
  const second = projectValue(p, ctx, id, 'root.state', 'focused', 'isFocused');
  expect(codes()).toContain('conflict');
  const routes = d.projections!;
  routes[second].priority = 1;
  routes[edge].priority = 2;
  const input = { props: { disabled: true, isFocused: true } };
  expect(resolvePublic(p, ctx, id, input).values['root.state']).toBe('disabled');
  d.projections = Object.fromEntries(Object.entries(routes).reverse());
  expect(resolvePublic(p, ctx, id, input).values['root.state']).toBe('disabled');
  routes[second].target = 'missing.value';
  expect(codes()).toContain('projection');
  routes[second].target = 'root.state';
  routes[second].value = 'absent';
  expect(codes()).toContain('projection');
  routes[second].value = 'focused';
  routes[edge].behavior = 'unknown';
  expect(codes()).toContain('capability');
  d.locks['root.disabled'] = 'value';
  expect(codes()).toContain('lock');
  d.projections.duplicate = copy(routes[second]);
  expect(codes()).toContain('duplicate');
  Object.assign(routes[edge], { execute: 'anything' });
  expect(() => unpack(pack(p))).toThrow(/Invalid component API/);
});

it('derives changed domains and defaults from the live catalog across API, inspector, preview and export', () => {
  const { p, id } = setup();
  const next = copy(ctx);
  const size = next.catalog.button.axes.size;
  size.choices = ['sm', 'lg'];
  size.initial = 'lg';
  const api = publicContract(p, next, id);
  expect(api.facets.prop_root_size.choices).toEqual(size.choices);
  expect(api.properties.find(f => f.name === 'size')).toMatchObject({
    type: { kind: 'enum', values: size.choices }, default: 'lg',
  });
  expect(resolvePublic(p, next, id, {}).roots[0].props.size).toBe('lg');
  expect(declaration(api)).toContain('"size"?: "sm" | "lg"');
  expect(vueModule(p, next, id)).toContain('"size"?: "sm" | "lg"');
  expect(resolvePublic(p, next, id, { props: { size: 'md' } }).issues.length).toBeGreaterThan(0);
});

it('checks native behavior priorities including implicit targets', () => {
  const { p, d, id, edge } = setup();
  const secondary = projectValue(p, ctx, id, 'root.disabled', false, 'enable');
  const edges = d.projections!;
  edges[edge].priority = 1;
  edges[secondary].priority = 2;
  expect(validate(p, ctx).some(issue => issue.code === 'conflict')).toBe(true);
  edges[secondary].priority = 0;
  expect(validate(p, ctx)).toEqual([]);
  expect(resolvePublic(p, ctx, id, { props: { disabled: true, enable: true } }).roots[0].props.disabled).toBe(true);
});

it('round trips the source and ignores stale resolved fields', () => {
  const { p, d, id } = setup();
  const raw = JSON.stringify({ format: 'alma.component-api', version: 1, source: d, resolved: { properties: [] } });
  const imported = unpack(pack(importApi(raw, emptyProduct(), ctx, 'button')));
  expect(publicContract(imported, ctx, id)).toEqual(publicContract(p, ctx, id));
  expect(() => importApi(raw, p, ctx, 'iconButton')).toThrow();
});

it('generates a strict Vue adapter and projects the exact same API in the portable lookup', () => {
  const { p, id, d, key } = setup();
  d.facets[key].name = 'blocked';
  const code = vueModule(p, ctx, id);
  const source = code + '\nconst ok: ButtonProps = { blocked: true };\n' +
    '// @ts-expect-error internal preview only\nconst denied: ButtonProps = { state: "hover" };';
  const options: ts.CompilerOptions = { strict: true, noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, types: ['vite/client'], module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022 };
  const host = ts.createCompilerHost(options);
  const read = host.readFile;
  host.readFile = path => path === 'buttonApi.ts' ? source : path === 'kit.d.ts'
    ? "declare module '*.vue' { const component: import('vue').Component; export default component }" : read(path);
  const program = ts.createProgram(['buttonApi.ts', 'kit.d.ts'], options, host);
  expect(ts.getPreEmitDiagnostics(program, program.getSourceFile('buttonApi.ts')).map(d => ts.flattenDiagnosticMessageText(d.messageText, ' '))).toEqual([]);
  const text = code.split('export const mappingSchemes = ')[1].split(' as const;')[0];
  const scheme = JSON.parse(text)[id];
  expect(mapInputs(scheme, { blocked: true })).toMatchObject({ 'root.disabled': true, 'root.state': 'disabled' });
  expect(mapInputs(scheme, { blocked: false })['root.state']).toBeUndefined();
});
