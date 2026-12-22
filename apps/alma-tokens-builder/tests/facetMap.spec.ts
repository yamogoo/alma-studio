import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import { axesByComponent, newComponent, productCatalog } from '../src/theme/editor/workbench/product/axes';
import { promote } from '../src/theme/editor/workbench/product/contracts/canvas';
import { mapValue } from '../src/theme/editor/workbench/product/contracts/binding';
import { addInput, applyPattern, combine, link, overrideValue, patternsFor, selectPattern, setPair } from '../src/theme/editor/workbench/product/contracts/facetMap';
import { mappingTypescript } from '../src/theme/editor/workbench/product/contracts/mappingExport';
import { decisions, pack, unpack, validate } from '../src/theme/editor/workbench/product/contracts/document';
import { previewCall, setDirect } from '../src/theme/editor/workbench/product/contracts/componentApi';
import { axesFor, componentApi, definition, emptyProduct, type Context } from '../src/theme/editor/workbench/product/contracts/model';
import { resolve, resolvePublic } from '../src/theme/editor/workbench/product/contracts/resolve';

const context: Context = { catalog: productCatalog, dimensions: {}, variants: {} };
function start(component: 'button' | 'input' | 'textInput' | 'badge') {
  const p = emptyProduct();
  const d = promote(p, newComponent(component));
  const original = resolve(p, context, d.id);
  const source = component === 'badge' ? '' :
    applyPattern(p, context, d.id, 'root', component === 'button' ? 'status' : 'validation', original.values);
  return { p, d, source, original };
}
describe('component facet maps', () => {
  it('derives direct inputs while keeping authored names, bindings and private defaults authoritative', () => {
    const { p, d, source } = start('input');
    const inputs = () => componentApi(d, context).facets;
    const names = Object.values(inputs()).map(f => f.name);
    expect(names).toEqual(expect.arrayContaining(['validation', 'size', 'disabled', 'readonly', 'modelValue']));
    expect(names).not.toContain('invalid');
    expect(names).not.toContain('success');
    const call = resolvePublic(p, context, d.id, { props: { size: 'lg', validation: 'error', readonly: true, modelValue: 'Test' } });
    expect(call.issues).toEqual([]);
    expect(call.roots[0].props).toMatchObject({ size: 'lg', readonly: true, invalid: true, modelValue: 'Test' });
    expect(Object.keys(d.facets)).toEqual([source]);
    const key = Object.keys(inputs()).find(id => inputs()[id].name === 'readonly')!;
    setDirect(d, 'root.readonly', false);
    d.facets[source].private = true;
    const saved = unpack(pack(p));
    const denied = resolvePublic(saved, context, d.id, { props: { readonly: true, validation: 'error' } });
    expect(denied.issues.map(i => i.code)).toEqual(['private', 'private']);
    expect(denied.roots[0].props.readonly).toBeUndefined();
    expect(denied.roots[0].props.invalid).toBe(false);
    expect(previewCall(componentApi(d, context), { props: { [source]: 'error', [key]: true } }).props).toEqual({});
    expect(axesFor(saved, context, d.id)[key]).toBeUndefined();
    setDirect(d, 'root.readonly', true);
    p.definitions.host = definition('host', 'Host', [{ id: 'child', name: 'Child', component: d.id }]);
    p.overrides.host = { ['child.' + key]: true };
    const nested = resolve(p, context, 'host');
    expect(nested.issues).toEqual([]);
    expect(nested.children.child.roots[0].props.readonly).toBe(true);
    d.locks['root.readonly'] = 'value';
    p.overrides[d.id] = { 'root.readonly': false };
    expect(inputs()[key]).toBeUndefined();
    expect(resolve(p, context, 'host').issues.some(i => i.code === 'private')).toBe(true);
  });
  it('reverses independent choices, preserves overrides and distinguishes competing routes', () => {
    const p = emptyProduct();
    const d = promote(p, newComponent('button'));
    p.overrides[d.id] = { 'root.intent': 'warning' };
    const values = resolve(p, context, d.id).values;
    const pattern = (name: string) => patternsFor(p, context, d.id, 'root', values).find(r => r.name === name)!;
    const choose = (name: string) => selectPattern(p, context, d.id, 'root', pattern(name), values);
    const status = choose('status');
    const size = choose('size');
    expect(pattern('status').source).toBe(status.source);
    expect(pattern('intent').source).toBeUndefined();
    expect(pattern('intent').unavailable).toBe('Mapped by status');
    expect(status.undo()).toBe(true);
    expect(p.overrides[d.id]['root.intent']).toBe('warning');
    expect(pattern('intent').unavailable).toBeFalsy();
    expect(pattern('size').source).toBe(size.source);
    setPair(d.bindings['root.size'], d.facets[size.source], 'sm', 'lg');
    expect(size.undo()).toBe(false);
    expect(pattern('size').source).toBe(size.source);
  });

  it('keeps private state mappings available internally without publishing state overrides', () => {
    const { p, d, original } = start('button');
    const key = applyPattern(p, context, d.id, 'root', 'state', original.values);
    d.facets[key].private = true;
    expect(validate(p, context).filter(i => !i.warning)).toEqual([]);
    expect(resolvePublic(p, context, d.id, { state: { state: 'hover' } }).issues.map(i => i.code)).toContain('private');
    const call = { state: { [key]: 'hover' } };
    expect(previewCall(d, call).state).toEqual({});
    expect(resolve(p, context, d.id, call).roots[0].props.state).toBe('hover');
  });

  it('offers patterns without guessing, and keeps native inputs separate from mapped state outputs', () => {
    const p = emptyProduct();
    const d = promote(p, newComponent('button'));
    const values = resolve(p, context, d.id).values;
    expect(patternsFor(p, context, d.id, 'root', values).map(r => r.name)).toContain('state');
    expect(d.facets).toEqual({});
    const key = applyPattern(p, context, d.id, 'root', 'state', values);
    expect(d.facets[key].choices).toEqual(['default', 'hover', 'pressed', 'focused', 'selected', 'disabled']);
    expect(d.facets[key].initial).toBe('default');
    expect(d.bindings['root.intent']).toBeUndefined();
    expect(() => applyPattern(p, context, d.id, 'root', 'state', values)).toThrow(/already/);
    setPair(d.bindings['root.state'], d.facets[key], 'hover', 'selected');
    const saved = unpack(pack(p));
    for (const state of d.facets[key].choices) {
      const tree = resolvePublic(saved, context, d.id, { state: { state } });
      expect(tree.issues).toEqual([]);
      expect(tree.roots[0].props.state).toBe(state === 'hover' ? 'selected' : state);
    }
    d.facets[key].interactionPart = 'missing';
    expect(validate(p, context).some(i => i.code === 'state')).toBe(true);
  });
  it('keeps base ownership across self-state overrides, resets and JSON round trips', () => {
    const { p, d, source, original } = start('button');
    const axes = productCatalog.button.axes;
    const id = applyPattern(p, context, d.id, 'root', 'state', original.values);
    setPair(d.bindings['root.state'], d.facets[id], 'hover', 'pressed');
    for (const [axis, value] of Object.entries({ intent: 'danger', treatment: 'subtle', prominence: 'high' }))
      overrideValue(d, id, 'root.' + axis, axes[axis], 'hover', value);
    const saved = unpack(pack(p));
    const props = (state: string) => resolvePublic(saved, context, d.id, { props: { status: 'success' }, state: { state } }).roots[0].props;
    expect(props('hover')).toMatchObject({ intent: 'danger', treatment: 'subtle', prominence: 'high', state: 'pressed' });
    expect(props('pressed')).toMatchObject({ intent: 'success', treatment: 'solid', prominence: 'low', state: 'pressed' });
    expect(d.bindings['root.intent'].source).toBe(source);
    overrideValue(saved.definitions[d.id], id, 'root.intent', axes.intent, 'hover');
    expect(props('hover')).toMatchObject({ intent: 'success', treatment: 'subtle', prominence: 'high' });
    const combined = combine(saved, d.id, 'root.state', source);
    expect(saved.definitions[d.id].variantOverrides?.['root.treatment'].source).toBe(combined);
    expect(props('hover')).toMatchObject({ intent: 'success', treatment: 'subtle', prominence: 'high', state: 'pressed' });
    expect(props('default')).toMatchObject({ intent: 'success', treatment: 'solid', prominence: 'low', state: 'default' });
    d.locks['root.intent'] = 'binding';
    expect(validate(p, context).some(i => i.code === 'lock')).toBe(true);
    expect(() => overrideValue(d, id, 'root.intent', axes.intent, 'hover', 'warning')).toThrow(/Unlock/);
  });

  it.each(['input', 'textInput'] as const)('maps validation to native %s flags, leaving the specimen interactive', component => {
    const { p, d, source } = start(component);
    expect(axesByComponent.get(component)?.some(a => a.key === 'invalid')).toBe(false);
    expect(context.catalog[component].axes.intent.choices).not.toContain('danger');
    expect(d.facets[source].name).toBe('validation');
    expect(validate(p, context)).toEqual([]);
    for (const validation of ['default', 'error', 'success']) {
      const tree = resolvePublic(unpack(pack(p)), context, d.id, { props: { validation } });
      expect(tree.issues).toEqual([]);
      expect(tree.roots[0].props).toMatchObject({ invalid: validation === 'error', success: validation === 'success' });
    }
  });

  it('splits one target by a second axis, preserving unrelated links and the original values', () => {
    const { p, d, source, original } = start('button');
    const busy = addInput(d, 'busy', '', true);
    link(p, context, d.id, busy, 'root.disabled', original.values);
    link(p, context, d.id, source, 'root.treatment', original.values);
    const id = combine(p, d.id, 'root.intent', busy);
    expect(decisions(p, context, d, id).rows).toHaveLength(6);
    setPair(d.bindings['root.intent'], d.facets[id], 'error × true', 'warning');
    expect(d.bindings['root.treatment'].source).toBe(source);
    expect(validate(p, context)).toEqual([]);
    const saved = unpack(pack(p));
    for (const flag of [true, false]) {
      const tree = resolvePublic(saved, context, d.id, { props: { status: 'error' }, state: { busy: flag } });
      expect(tree.issues).toEqual([]);
      expect(tree.roots[0].props).toMatchObject({ disabled: flag, intent: flag ? 'warning' : 'danger' });
    }
    expect(resolve(saved, context, d.id).values['root.intent']).toBe(original.values['root.intent']);
  });

  it('works for arbitrary axes, protects existing owners and checks missing rows', () => {
    const { p, d, original } = start('badge');
    const source = addInput(d, 'priority', '1, 2, 3');
    expect(() => addInput(d, 'priority', 'a,b')).toThrow(/unique/);
    expect(() => addInput(d, 'flag', 'true,true')).toThrow(/distinct/);
    d.locks['root.intent'] = 'value';
    expect(() => link(p, context, d.id, source, 'root.intent', original.values)).toThrow(/owner/);
    delete d.locks['root.intent'];
    link(p, context, d.id, source, 'root.intent', original.values);
    expect(() => link(p, context, d.id, source, 'root.intent', original.values)).toThrow(/owner/);
    const binding = d.bindings['root.intent'];
    const options = context.catalog.badge.axes.intent.choices;
    setPair(binding, d.facets[source], 3, options.at(-1)!);
    setPair(binding, d.facets[source], 1, undefined);
    expect(() => mappingTypescript(p, context)).toThrow(/Incomplete mapping/);
    binding.fallback = options[0];
    expect(validate(p, context)).toEqual([]);
    expect(mapValue(binding, 1)).toBe(options[0]);
    expect(mapValue(binding, 3)).toBe(options.at(-1));
    expect(mapValue(binding, undefined)).toBe(options[0]);
  });

  it('blocks export when a non-default mapping row violates the target contract', () => {
    const { p, d, source } = start('button');
    setPair(d.bindings['root.intent'], d.facets[source], 'error', 'debug');
    expect(validate(p, context)).toEqual([]);
    expect(() => mappingTypescript(p, context)).toThrow(/error · Debug requires high prominence/);
    expect(() => mappingTypescript(unpack(pack(p)), context)).toThrow(/high prominence/);
  });

  it('exports strict, self-contained TypeScript with literal domains and the same value lookup', () => {
    const { p, d } = start('input');
    d.name = 'Input "sample"\n` + $' + '{value}';
    const button = promote(p, newComponent('button'));
    applyPattern(p, context, button.id, 'root', 'status', resolve(p, context, button.id).values);
    const busy = addInput(button, 'busy', '', true);
    const both = combine(p, button.id, 'root.intent', busy);
    setPair(button.bindings['root.intent'], button.facets[both], 'error × true', 'warning');
    const self = applyPattern(p, context, button.id, 'root', 'state', resolve(p, context, button.id).values);
    overrideValue(button, self, 'root.intent', productCatalog.button.axes.intent, 'hover', 'action');
    overrideValue(button, self, 'root.treatment', productCatalog.button.axes.treatment, 'hover', 'subtle');
    setPair(button.bindings['root.state'], button.facets[self], 'hover', 'focused');
    setDirect(d, 'root.readonly', false);
    const code = mappingTypescript(p, context);
    const source = code + '\nconst sample = mappingSchemes[' + JSON.stringify(d.id) + '];\n' +
      'mapInputs(sample, { modelValue: "test", size: "lg" });\n' +
      '// @ts-expect-error private base prop\nmapInputs(sample, { readonly: true });\n' +
      'mapFacet(sample, "validation", "error");\n' +
      'const action = mappingSchemes[' + JSON.stringify(button.id) + '];\n' +
      'mapInputs(action, { status: "error", busy: true });\n' +
      '// @ts-expect-error invalid state\nmapInputs(action, { busy: "disabled" });\n' +
      '// @ts-expect-error read-only computation\nmapInputs(action, { status_busy: "error × true" });\n' +
      '// @ts-expect-error invalid value\nmapFacet(sample, "validation", "danger");\n' +
      '// @ts-expect-error unknown facet\nmapFacet(sample, "tone", "error");';
    const options: ts.CompilerOptions = { strict: true, noEmit: true, skipLibCheck: true, types: [], target: ts.ScriptTarget.ES2022 };
    const host = ts.createCompilerHost(options);
    const read = host.readFile;
    host.readFile = path => path === 'facet-mappings.ts' ? source : read(path);
    const program = ts.createProgram(['facet-mappings.ts'], options, host);
    expect(ts.getPreEmitDiagnostics(program).map(d => d.messageText)).toEqual([]);
    const js = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
    const out = {};
    Function('exports', js.outputText)(out);
    const { mapFacet, mapInputs, mappingSchemes } = out as any;
    const direct = mapInputs(mappingSchemes[d.id], { size: 'lg', modelValue: 'test', readonly: true });
    expect(direct).toMatchObject({ 'root.size': 'lg', 'root.modelValue': 'test' });
    expect(direct['root.readonly']).toBeUndefined();
    expect(mappingSchemes[d.id].name).toBe(d.name);
    expect(mapFacet(mappingSchemes[d.id], 'validation', 'error')).toEqual({ 'root.invalid': true, 'root.success': false });
    for (const busy of [true, false]) for (const state of ['default', 'hover', 'focused']) {
      const mapped = mapInputs(mappingSchemes[button.id], { status: 'error', busy, state });
      const tree = resolvePublic(p, context, button.id, { props: { status: 'error' }, state: { busy, state } });
      for (const axis of ['root.intent', 'root.treatment', 'root.state']) expect(mapped[axis]).toBe(tree.values[axis]);
    }
  }, 15000);
});
