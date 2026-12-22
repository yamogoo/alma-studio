import {describe,expect,it} from 'vitest';
import {argbFromHex,hexFromArgb,Hct} from '@material/material-color-utilities';
import {createColorConfig,generateColors,generateColorRoles,EXTENDED_COLOR_STEPS,STANDARD_COLOR_STEPS,colorScaleSteps,moveScaleStep,colorAtStep,hexToRgb,rgbToOklch,hexToOklchColor,hexToOklchCss,type ColorConfig} from '../src/index.js';
describe('standalone Alma Colors',()=>{
 it('generates an ordered HCT palette by default without mutating configuration',()=>{
  const config=createColorConfig(),before=structuredClone(config),tokens=generateColors(config);
  expect(config.profile).toBe('hct');
  expect(tokens.length).toBeGreaterThan(10);
  expect(tokens.map(token=>token.step)).toEqual([...tokens.map(token=>token.step)].sort((a,b)=>a-b));
  expect(tokens.every(token=>/^#[\da-f]{6}$/i.test(token.hex))).toBe(true);
  expect(config).toEqual(before);
 });
 it('uses the same stops for every palette and role, including legacy mixed inputs',()=>{
  const legacy = {profile:'oklch' as const,sources:[
   {id:'a',name:'alpha',hex:'#6a40b9',role:'accent',scale:'standard' as const},
   {id:'n',name:'gray',hex:'#687076',role:'neutral',scale:'extended' as const},
  ]};
  const before=structuredClone(legacy);
  const scenarios: Array<[ColorConfig,readonly number[]]> = [[legacy,EXTENDED_COLOR_STEPS],[{...legacy,steps:[...STANDARD_COLOR_STEPS]},STANDARD_COLOR_STEPS]];
  for(const [config,expected] of scenarios){
   const palette=generateColors(config);
   const roles=generateColorRoles(config,palette);
   for(const family of ['alpha','gray'])expect(palette.filter(token=>token.name.startsWith(family+'/')).map(token=>token.step)).toEqual(expected);
   for(const family of ['accent','neutral'])expect(roles.filter(token=>token.name.startsWith(family+'/')).map(token=>token.step)).toEqual(expected);
  }
  expect(legacy).toEqual(before);
  const config=createColorConfig({sources:legacy.sources});
  expect(config.steps).toEqual(EXTENDED_COLOR_STEPS);
  expect(config.sources.every(source=>source.scale===undefined)).toBe(true);
 });
 it.each(['standard50','extended50'] as const)('adds intermediate tones on %s without moving existing colors', profile => {
  const steps=colorScaleSteps(profile);
  const expected=Array.from({length:21},(_,index)=>index*50);
  if(profile==='extended50')expected.push(25,975);
  expect(steps).toEqual(expected.sort((a,b)=>a-b));
  expect(moveScaleStep(600,1,steps)).toBe(650);
  expect(moveScaleStep(600,-1,steps)).toBe(550);
  for(const curve of ['oklch','hct'] as const){
   const base=colorScaleSteps(profile==='extended50'?'extended':'standard');
   const config=createColorConfig({profile:curve,steps:[...steps]});
   const colors=generateColors(config);
   expect(colors.map(token=>token.step)).toEqual(steps);
   expect(generateColorRoles(config,colors).map(token=>token.step)).toEqual(steps);
   expect(colors.filter(token=>base.includes(token.step))).toEqual(generateColors({...config,steps:[...base]}));
  }
 });
 it('guarantees true white and black extrema for every curve and custom scale',()=>{
  for(const profile of ['linear','perceptual','oklch','material','hct'] as const){
   const config=createColorConfig({profile,steps:[25,500,975]});
   expect(config.steps).toEqual([0,25,500,975,1000]);
   const palette=generateColors(config);
   expect(palette[0]).toMatchObject({step:0,hex:'#FFFFFF'});
   expect(palette.at(-1)).toMatchObject({step:1000,hex:'#000000'});
  }
 });
 it('generates HCT tones with the original seed, shared scale and Material gamut solver',()=>{
  const config=createColorConfig({profile:'hct',steps:[...EXTENDED_COLOR_STEPS],sources:[
   {id:'a',name:'accent',role:'accent',hex:'#6750A4'},
   {id:'b',name:'gray',role:'neutral',hex:'#687076'},
   {id:'c',name:'red',role:'danger',hex:'#FF0000'},
  ]});
  const colors=generateColors(config),roles=generateColorRoles(config,colors);
  for(const source of config.sources){
   const seed=Hct.fromInt(argbFromHex(source.hex)),palette=colors.filter(token=>token.name.startsWith(source.name+'/'));
   expect(palette.map(token=>token.step)).toEqual(EXTENDED_COLOR_STEPS);
   expect(palette.find(token=>token.step===500)?.hex).toBe(source.hex);
   const expected=hexFromArgb(Hct.from(seed.hue,seed.chroma,100+(seed.tone-100)*.4).toInt()).toUpperCase();
   expect(palette.find(token=>token.step===200)?.hex).toBe(expected);
   const tones=palette.map(token=>Hct.fromInt(argbFromHex(token.hex)).tone);
   for(let index=1;index<tones.length;index++)expect(tones[index]).toBeLessThanOrEqual(tones[index-1]+.2);
  }
  expect(roles.map(role=>role.sourceRef)).toEqual(colors.map(token=>token.name));
  expect(generateColors({...config,profile:'oklch'}).map(token=>token.name)).toEqual(colors.map(token=>token.name));
  expect(generateColors({...config,profile:'oklch'}).map(token=>token.hex)).not.toEqual(colors.map(token=>token.hex));
 });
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
