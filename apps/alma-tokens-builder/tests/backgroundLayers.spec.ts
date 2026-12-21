import { expect, it } from 'vitest';
import { assetCss, backgroundStyle, effectiveLayers, gradientCss, type ThemeGradient } from '@alma-tokens/tokens/backgrounds';
import { defaultConfig } from '../src/theme/editor/domain';
import { normalizeEditorConfig } from '../src/theme/editor/normalizeConfig';
import { prepareRegistry, resolvePackage } from '../src/theme/editor/dtcg/package';
import { registryTypeScript } from '../src/theme/editor/dtcg/typescript';
import { readRegistry } from '../src/theme/editor/dtcg/registry';
import { registryCss, registryStylesheet } from '../src/theme/editor/dtcg/css';
import { backgroundUses, previewLayers } from '../src/theme/editor/backgroundLayers';
import { generateTokenDocument } from '../src/theme/editor/tokenIo';

const stops = [{color:'#ffeedd',position:0,opacity:80},{color:'#666666',position:65,opacity:50},{color:'#000000',position:100,opacity:0}];
const sky: ThemeGradient = { name:'Sky', layers: [
  {type:'radial',x:12,y:35,angle:0,stops},
  {type:'conic',x:50,y:80,angle:25,stops},
  {type:'linear',x:40,y:90,angle:135,stops},
]};
const dots = {kind:'patterns' as const,name:'Dots.svg',src:'data:image/svg+xml;base64,PHN2Zy8+'};
function sample() {
  const config = normalizeEditorConfig(defaultConfig());
  config.themes.gradients = {sky:structuredClone(sky)};
  config.assets = {dots};
  config.axes!.appearance.light.backgroundLayers = {
    'surface/solid': {gradient:'sky',image:'dots'},
    'button/solid': {image:'none'},
    card:{gradient:'sky'},
  };
  return config;
}

it('composes gradients above tiled artwork with channel-level control overrides', () => {
  const config = normalizeEditorConfig(sample());
  const layers = config.axes!.appearance.light.backgroundLayers!;
  expect(effectiveLayers(layers,'input/solid')).toEqual(layers['surface/solid']);
  expect(effectiveLayers(layers,'button/solid')).toEqual({image:'none',gradient:'sky'});
  const preview = previewLayers(config,'light','input/solid')!;
  expect(preview.backgroundImage).toMatch(/^radial-gradient\(ellipse at 12% 35%, #ffeeddcc 0%, #66666680 65%, #00000000 100%\), conic-gradient\(from 25deg at 50% 80%.*linear-gradient\(135deg.*url\("data:image/);
  expect(preview.backgroundRepeat).toBe('no-repeat, no-repeat, no-repeat, repeat');
  expect(previewLayers(config,'light','button/solid')?.backgroundImage).toBe(gradientCss(sky));
  expect(previewLayers(config,'dark','button/solid')).toBeUndefined();
  config.themes.gradients!.sky.name = 'Dawn';
  config.themes.gradients!.sky.layers.shift();
  expect(previewLayers(config,'light','card')?.backgroundImage).toMatch(/^conic-gradient/);
  expect(backgroundUses(config,'gradient','sky')).toHaveLength(2);
  expect(backgroundStyle({assets:{dots:{...dots,kind:'brandShapes'}}},{image:'dots'}).backgroundSize).toBe('contain');
});

it('rejects unsafe CSS fragments, invalid stops and dangling links on import', () => {
  expect(() => assetCss({...dots,src:'javascript:alert(1)'})).toThrow();
  const config=sample();
  config.themes.gradients!.sky.layers[0].stops[0].color='#ffffff);color:red';
  expect(() => normalizeEditorConfig(config)).toThrow(/stop/);
  delete config.themes.gradients!.sky;
  expect(() => normalizeEditorConfig(config)).toThrow(/Unknown gradient/);
});

it('retains bindings in the editable graph and emits scoped aliases for the DS without replacing colors', () => {
  const config=sample();
  const document=generateTokenDocument(config);
  expect(document.contrast.some(check=>check.mode==='light'&&check.status==='unchecked'&&check.reason?.includes('gradient'))).toBe(true);
  expect(normalizeEditorConfig(document.config).axes!.appearance.light.backgroundLayers).toEqual(config.axes!.appearance.light.backgroundLayers);
  const registry=readRegistry(config,'oklch',{appearanceIds:['light','dark']});
  expect(Object.keys(registry.backgrounds!.appearances)).toEqual(['dark','light']);
  const resolved=resolvePackage(prepareRegistry(registry,{prefix:'brand'}));
  expect(resolved.$extensions).toMatchObject({'org.alma.backgrounds': {gradients:{sky},assets:{dots}}});
  expect(registryTypeScript(registry,{prefix:'brand'})).toContain('export const backgrounds =');
  const css=registryCss(registry,{prefix:'brand'});
  expect(css).toContain('--brand-gradient-sky: radial-gradient(');
  expect(css.match(/data:image/g)).toHaveLength(1);
  expect(css).toContain('--brand-effect-background-surface-treatment-solid-image: var(--brand-gradient-sky), var(--brand-asset-dots);');
  expect(css).toContain('--brand-effect-background-button-treatment-solid-image: var(--brand-gradient-sky);');
  expect(css).toContain('--brand-effect-background-surface-treatment-solid-image: none;');
  expect(css).toContain('--brand-effect-background-card-image: var(--brand-gradient-sky);');
  expect(css).toContain('--brand-color-surface-action-solid-low-default-bg:');
  const scss=registryStylesheet(registry,{prefix:'Alma'},'scss');
  expect(scss).toContain('--alma-asset-dots: url(');
  expect(scss).toContain('state-default-root-backgroundimage: var(--alma-effect-background-button-treatment-solid-image);');
},60000);
