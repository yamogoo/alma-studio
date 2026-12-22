import { sampleStop } from '../src/theme/editor/components/token-editor/gradientEditing';
import {componentSheets} from '../src/theme/editor/dtcg/recipeCss';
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

const stops = [{color:'info/400',position:0,opacity:80},{color:'success/400',position:65,opacity:50},{color:'accent/400',position:100,opacity:0}];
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
  expect(preview.backgroundImage).toMatch(/^radial-gradient\(ellipse at 12% 35%, color-mix\(in srgb, var\(--alma-color-role-info-400\) 80%, transparent\) 0%, .*50%, transparent\) 65%, .*0%, transparent\) 100%\), conic-gradient\(from 25deg at 50% 80%.*linear-gradient\(135deg.*url\("data:image/);
  expect(preview.backgroundRepeat).toBe('no-repeat, no-repeat, no-repeat, repeat');
  expect(previewLayers(config,'light','button/solid')?.backgroundImage).toBe(gradientCss(sky));
  expect(previewLayers(config,'dark','button/solid')).toBeUndefined();
  config.themes.gradients!.sky.name = 'Dawn';
  config.themes.gradients!.sky.layers.shift();
  expect(previewLayers(config,'light','card')?.backgroundImage).toMatch(/^conic-gradient/);
  expect(backgroundUses(config,'gradient','sky')).toHaveLength(2);
  expect(backgroundStyle({assets:{dots:{...dots,kind:'brandShapes'}}},{image:'dots'}).backgroundSize).toBe('contain');
});

it('samples adjacent role references and preserves sharp transitions', () => {
  const ramp = [
    { color:'danger/500', opacity:100, position:0 },
    { color:'neutral/0', opacity:0, position:50 },
    { color:'info/500', opacity:100, position:50 },
  ];
  expect(sampleStop(ramp, 25)).toEqual({color:'danger/500', opacity:50, position:25});
  expect(sampleStop(ramp, 50)).toEqual(ramp[2]);
  expect(sampleStop(ramp, 95)).toEqual({...ramp[2], position:95});
});

it('keeps layer alpha, visibility and image sizing in sync in previews and CSS', () => {
  const config = sample();
  const gradient = config.themes.gradients!.sky;
  gradient.layers[0].opacity = 50;
  gradient.layers[1].hidden = true;
  const restored = normalizeEditorConfig(config);
  const preview = previewLayers(restored, 'light', 'surface/solid')!;
  expect(preview.backgroundImage).toMatch(/^radial-gradient.*40%, transparent\) 0%, .*25%, transparent\) 65%.*linear-gradient.*url/);
  expect(preview.backgroundImage).not.toContain('conic-gradient');
  expect(preview.backgroundSize).toBe('cover, cover, auto');
  const css = registryCss(readRegistry(restored, 'oklch', {appearanceIds:['light']}), {prefix:'brand'});
  expect(css).toContain('--brand-gradient-sky: ' + gradientCss(gradient, 'brand') + ';');
  expect(gradient.layers[0].stops[0].opacity).toBe(80);
  for (const layer of gradient.layers) layer.hidden = true;
  expect(gradientCss(gradient)).toBe('none');
  expect(previewLayers(config, 'light', 'surface/solid')?.backgroundRepeat).toBe('no-repeat, repeat');
  gradient.layers[0].opacity = 101;
  expect(() => normalizeEditorConfig(config)).toThrow(/layer settings/);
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
  expect(css).not.toContain('--brand-effect-background-button-');
  expect(css).toContain('--brand-effect-background-surface-treatment-solid-image: none;');
  expect(css).toContain('--brand-effect-background-card-image: var(--brand-gradient-sky);');
  expect(css).toContain('--brand-color-surface-action-solid-low-default-bg:');
  const scss=registryStylesheet(registry,{prefix:'Alma'},'scss');
  expect(scss).toContain('--alma-asset-dots: url(');
  const button=componentSheets(registry,{prefix:'Alma'}).find(sheet=>sheet.id==='Button')!.css;
  expect(button).toContain('background-image:var(--alma-effect-background-button-treatment-solid-image)');
  expect(button).toContain('--alma-effect-background-button-treatment-solid-image: var(--alma-gradient-sky);');
},60000);

it('seeds one hand-authored surface, migrates literals and keeps explicit deletions', () => {
  const config = normalizeEditorConfig(defaultConfig());
  expect(Object.keys(config.themes.gradients!)).toEqual(['meadow']);
  const meadow = config.themes.gradients!.meadow;
  meadow.layers[0].stops[0].color = '#123456';
  expect(() => gradientCss(meadow)).toThrow(/role/);
  const restored = normalizeEditorConfig(config);
  expect(restored.themes.gradients!.meadow.layers[0].stops[0].color).toMatch(/^[a-z]+\/\d+$/);
  meadow.layers[0].stops[0].color = 'missing/500';
  expect(() => normalizeEditorConfig(config)).toThrow(/Unknown role/);
  config.themes.gradients = {};
  expect(normalizeEditorConfig(config).themes.gradients).toEqual({});
});

it('inherits layers separately from position and keeps artwork centered during idle and hover', () => {
  const config = sample();
  const item = config.themes.gradients!.sky;
  const idle = {x:95,y:50,duration:4000,easing:'linear' as const};
  item.idle = idle;
  item.states = {hover:{motion:{...idle,x:70,duration:350}},pressed:{layers:[item.layers[2]]}};
  const normal = previewLayers(config,'light','surface/solid')!;
  const hover = previewLayers(config,'light','surface/solid','hover')!;
  const pressed = previewLayers(config,'light','surface/solid','pressed')!;
  expect(normal).toMatchObject({animation:'alma-gradient-idle 4000ms linear infinite alternate',
    '--alma-gradient-idle-target':'95% 50%, 95% 50%, 95% 50%, center'});
  expect(hover).toMatchObject({animation:'none',transition:'background-position 350ms linear',
    backgroundPosition:'70% 50%, 70% 50%, 70% 50%, center',backgroundImage:normal.backgroundImage});
  expect(pressed.backgroundImage).toMatch(/^linear-gradient/);
  const registry=readRegistry(config,'oklch',{appearanceIds:['light','dark']});
  const css=registryCss(registry,{prefix:'demo'});
  expect(css).toContain('--demo-state-pressed-gradient-sky: linear-gradient');
  expect(css).toContain('--demo-effect-background-surface-treatment-solid-hover-transition: background-position 350ms linear');
  const button=componentSheets(registry,{prefix:'demo'}).find(sheet=>sheet.id==='Button')!.css;
  expect(button).toContain('background-image:var(--demo-effect-background-button-treatment-solid-pressed-image)');
  expect(button).toContain('@keyframes demo-gradient-idle');
  expect(button).toContain('prefers-reduced-motion');
  idle.duration = -1;
  expect(() => normalizeEditorConfig(config)).toThrow(/motion/);
},60000);
