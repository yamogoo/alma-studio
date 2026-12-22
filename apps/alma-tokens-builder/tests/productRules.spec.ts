import { beforeAll, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { adaptiveSelect, resolveProduct, resolvePresentation, validatePresentation, type ProductRules } from '@alma-tokens/core-tokens/product';
import { mapInputs } from '@alma-tokens/core-tokens/binding';
import { defaultConfig } from '../src/theme/editor/domain';
import { normalizeEditorConfig } from '../src/theme/editor/normalizeConfig';
import { buildTheme } from '../src/theme/editor/engine/theme';
import { productRules, productDelivery } from '../src/theme/editor/workbench/product/contracts/productRules';
import { emptyProduct } from '../src/theme/editor/workbench/product/contracts/model';
import { pack, unpack } from '../src/theme/editor/workbench/product/contracts/document';
import { starterBrand, readProduct } from '../src/theme/editor/workbench/product/axes';

const env = { viewport: 1024, container: 320, pointer: true, touch: true, keyboard: true, supported: ['Sheet','Popover'] as ('Sheet'|'Popover')[] };
const product = { ...emptyProduct(), responsive: adaptiveSelect() };
let rules: ProductRules;
beforeAll(() => {
  const config = normalizeEditorConfig(defaultConfig());
  const { generated } = buildTheme(config, 'light');
  rules = productRules(config, generated, product);
}, 60000);

it('ships a portable slice of the existing document', () => {
  const sheets = starterBrand().sheets.flatMap(sheet => {
    const sections = sheet.sections.filter(s => ['Button','Input','Select'].includes(s.title));
    return sections.length ? [{ ...sheet, sections }] : [];
  });
  const old = { format: 'alma.product', version: 3, name: 'Adaptive controls', sheets };
  expect(readProduct(JSON.stringify(old)).product?.responsive).toBeUndefined();
  const doc = { ...old, product: pack(product), delivery: productDelivery(rules, env, normalizeEditorConfig(defaultConfig())) };
  const { paint } = doc.delivery.theme;
  for (const component of Object.values(doc.delivery.result.components))
    for (const ref of Object.values(component.paint)) expect(paint).toHaveProperty([ref]);
  expect(Object.keys(paint).some(id=>id.includes('/intent/warning/'))).toBe(false);
  expect(readProduct(JSON.stringify(doc)).product).toEqual(product);
  if (process.env.ALMA_PRODUCT_OUT) {
    writeFileSync(process.env.ALMA_PRODUCT_OUT, JSON.stringify(doc, null, 2) + '\n');
    console.log('Product bytes', Buffer.byteLength(JSON.stringify(old,null,2)), Buffer.byteLength(JSON.stringify(doc,null,2)));
  } else {
    const fixture = JSON.parse(readFileSync('tests/fixtures/adaptive.json','utf8'));
    expect(fixture.delivery).toEqual(JSON.parse(JSON.stringify(doc.delivery)));
  }
},60000);
it('uses the same profile, aliased dimensions, responsive slot and independent capabilities', () => {
  for (const [profile, height, compact, breakpoint] of [['desktop',36,28,600],['mobile',44,32,360]] as const) {
    for (const width of [breakpoint-1,breakpoint,breakpoint+1]) for (const touch of [true,false]) {
      const context = { ...env, profile, container: width, touch };
      const { Button, Select } = resolveProduct(rules,context).components;
      expect(Button.properties['root.height'].value).toBe(height);
      expect(Select.presentation).toBe(touch && width<breakpoint?'Sheet':'Popover');
      expect(resolveProduct(rules,{...context,density:'compact'}).components.Button.properties['root.height'].value).toBe(compact);
    }
  }
  const copy = structuredClone(rules);
  const min = copy.recipes.Input.bindings['root.minHeight'];
  copy.tokens[min].value = 'sizing/8';
  const input = resolveProduct(copy,env).components.Input;
  expect(input.properties['root.height'].value).toBe(36);
  expect(input.height).toBe(44);
  expect(input.reason).toBe('minimum height');
  copy.profiles.desktop!.values['sizing/7'] = 49;
  expect(resolveProduct(copy,env).components.Input.properties['root.height'].value).toBe(49);
  copy.tokens['component/default/archetypes/control/size/md/height'].density!.default = 'component/default/archetypes/control/size/md/height';
  expect(()=>resolveProduct(copy,env)).toThrow(/Alias cycle/);
  const fallback = resolveProduct(rules, { ...env, supported: ['Popover'] });
  expect(fallback.components.Select.overlay?.reason).toBe('unsupported by adapter');
  expect(()=>resolveProduct(rules,{...env,supported:[]})).toThrow(/no usable fallback/);
});
it('keeps self, inherited and local cells distinct and rejects ambiguous or locked edits', () => {
  const p = unpack(pack(product)), r = p.responsive!;
  const choose = () => resolvePresentation(r,env,600);
  const rule = r.templates.compactList.rules[0];
  r.select.overrides.touchList = 'self';
  expect(unpack(pack(p)).responsive?.select.overrides.touchList).toBe('self');
  expect(choose().view).toBe('Popover');
  rule.then = 'Popover';
  r.select.overrides.touchList = 'Sheet';
  expect(choose().view).toBe('Sheet');
  rule.lock = 'Base';
  expect(choose).toThrow(/locked by Base/);
  delete r.select.overrides.touchList;
  expect(choose().view).toBe('Popover');
  r.templates.compactList.rules.push({...rule,id:'other'});
  expect(choose).toThrow(/conflict/);
  expect(()=>validatePresentation(r)).toThrow(/touchList/);
  r.templates.compactList.extends='compactList';
  expect(choose).toThrow(/extends cycle/);
  expect(()=>mapInputs({ facets:{}, bindings:{a:{source:'b'}, b:{source:'a'}}, variantOverrides:{}, initial:{}, inherited:{} },{})).toThrow(/Bind cycle/);
});

it('rejects forbidden variants and handles missing input facts conservatively', () => {
  const doc = adaptiveSelect();
  expect(resolvePresentation(doc,{ viewport: 320 },600).view).toBe('Popover');
  delete doc.select.fallback;
  expect(() => resolvePresentation(doc,{...env,supported:['Popover']},600)).toThrow(/no usable fallback/);
  doc.select.slot.accept[0].variants = [{ side:['end'] }];
  expect(() => resolvePresentation(doc,env,600)).toThrow(/forbidden variant/);
});
it('uses preset provenance, explicit profiles, and sparse recipe edits without materializing component aliases', () => {
  const config = normalizeEditorConfig(defaultConfig());
  config.components.materialization = {button:'none',input:'none'};
  const placeholder = 'theme/default/models/surface/intent/accent/treatment/subtle/prominence/low/state/default/foreground';
  config.components.recipeOverrides = { version:1, appearances:{dark:{
    Button:[{when:{size:'md'},set:{root:{height:{token:'sizing/8'}}}}],
    Input:[{when:{treatment:'solid',state:'default'},set:{placeholder:{color:{token:placeholder}},root:{paddingBlock:'7.5px'}}}],
  }} };
  config.typography.calibration = { 'label-md': {fontSize:19,lineHeight:27,fontWeight:500,letterSpacing:0} };
  const { generated } = buildTheme(config,'light');
  const data = productRules(config,generated,product);
  expect(resolveProduct(data,{...env,appearance:'dark'}).components.Input.properties['root.paddingBlock'].value).toBe(7.5);
  expect(resolveProduct(data,{...env,appearance:'dark'}).components.Input.paint['placeholder.color']).toBe(placeholder);
  expect(resolveProduct(data,{...env,appearance:'light'}).components.Input.paint['placeholder.color']).not.toBe(placeholder);
  expect(productDelivery(data,{...env,appearance:'dark'},config).theme.paint).toHaveProperty([placeholder]);
  expect(data.recipes.Button.bindings['root.height']).toBe('component/default/archetypes/control/size/md/height');
  expect(resolveProduct(data,{...env,appearance:'dark'}).components.Button.properties['root.height'].value).toBe(44);
  expect(resolveProduct(data,{...env,platform:'mobile'}).components.Button.properties['root.height'].value).toBe(36);
  expect(resolveProduct(data,{...env,profile:'mobile'}).components.Input.properties['input.fontSize'].value).toBe(19);
  expect(resolveProduct(data,{...env,profile:'hmi'}).components.Button.properties['root.height'].value).toBe(56);
  delete config.foundations.profile;
  config.axes!.selection.platform = 'mobile';
  const legacy = productRules(config,generated,product);
  expect(legacy.profileSource).toBe('axes.selection.platform');
  expect(resolveProduct(legacy,env).components.Button.properties['root.height'].value).toBe(44);
},60000);

it('preserves a local branch when a parent template changes, and exposes unsupported facts', () => {
  const r = adaptiveSelect();
  r.templates.child = { extends: 'compactList', rules: [] };
  r.select.extends = 'child';
  const choose = () => resolvePresentation(r, env, 600);
  expect(choose().view).toBe('Sheet');
  r.select.overrides.touchList = 'Sheet';
  r.templates.compactList.rules[0].then = 'Popover';
  expect(choose().view).toBe('Sheet');
  expect(choose().overridden).toContain('compactList.touchList local override');
  delete r.select.overrides.touchList;
  expect(choose().view).toBe('Popover');
  expect(choose().source).toBe('compactList');
  const result = resolveProduct(rules,{ ...env, keyboardHeight: 192, safeArea: 22 });
  expect(result.context.unsupported).toEqual(['safeArea','keyboardHeight']);
  expect(result.components.Button.properties['root.height'].chain).toBeUndefined();
  expect(()=>resolveProduct(rules,{...env, touch: 'unknown' as unknown as boolean})).toThrow(/Select.overlay invalid input touch/);
});
