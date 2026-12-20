import {describe,expect,it} from 'vitest';
import {createColorConfig,generateColors,colorAtStep,hexToRgb,rgbToOklch,hexToOklchColor,hexToOklchCss} from '../src/index.js';
describe('standalone Alma Colors',()=>{
 it('generates an ordered OKLCH palette without mutating configuration',()=>{const config=createColorConfig(),before=structuredClone(config),tokens=generateColors(config);expect(tokens.length).toBeGreaterThan(10);expect(tokens.map(token=>token.step)).toEqual([...tokens.map(token=>token.step)].sort((a,b)=>a-b));expect(tokens.every(token=>/^#[\da-f]{6}$/i.test(token.hex))).toBe(true);expect(config).toEqual(before);});
 it('preserves the source at its anchor and keeps default configuration isolated',()=>{const a=createColorConfig(),b=createColorConfig();expect(colorAtStep(a.sources[0],'oklch',500)).toBe(a.sources[0].hex);a.sources[0].hex='#ff0000';expect(b.sources[0].hex).toBe('#6750A4');});
 it('keeps the perceptual lightness direction for an sRGB-gamut palette',()=>{const values=generateColors(createColorConfig()).map(token=>rgbToOklch(hexToRgb(token.hex)).l);for(let i=1;i<values.length;i++)expect(values[i]).toBeLessThanOrEqual(values[i-1]+.005);});
});

describe('OKLCH serialization',()=>{
 it('uses DTCG units and preserves opacity without changing the palette algorithm',()=>{
  const red=hexToOklchColor('#ff000080');
  expect(red.colorSpace).toBe('oklch');
  expect(red.components[0]).toBeCloseTo(0.62795536,7);
  expect(red.components[1]).toBeCloseTo(0.25768331,7);
  expect(red.components[2]).toBeCloseTo(29.233885,5);
  expect(red.alpha).toBe(128/255);
  expect(hexToOklchCss('#ffffff')).toBe('oklch(1 0 0)');
  expect(hexToOklchCss('#000000')).toBe('oklch(0 0 0)');
  expect(hexToOklchCss('#ff000080')).toBe(`oklch(${red.components.join(' ')} / ${128/255})`);
 });
});
