import {it,expect,vi} from 'vitest';
import {colorAlgorithms,createColorRuntime,generateColors,foundationAlpha,colorEngineVersion,type ColorManifest} from '../src/index.js';

const steps=[0,25,100,475,500,750,975,1000];
const manifest:ColorManifest={
  schemaVersion:1,engineVersion:colorEngineVersion,gamut:'srgb',prefix:'test',
  seeds:{a:{name:'A',hex:'#112233',algorithm:'linear'},b:{name:'B',hex:'#778899',algorithm:'hct'}},
  roles:Object.fromEntries(['brand','shared'].map(id=>[id,{seedId:'a',stops:steps.map(step=>({
    step,hex:'#112233',alphaByte:foundationAlpha(step),sourceRef:'a/'+step,
    variable:'--test-color-role-'+id+'-'+step,alphaVariable:'--test-color-alpha-'+id+'-'+step
  }))}]))
};

it.each(colorAlgorithms)('matches Foundation and alpha with %s',algorithm=>{
  const runtime=createColorRuntime({manifest:JSON.parse(JSON.stringify(manifest))});
  const hex='#8B5CF6';
  runtime.set('brand',hex,{algorithm});
  const {solid,alpha}=runtime.getScale('brand');
  const expected=generateColors({steps,profile:algorithm,sources:[{id:'a',name:'a',hex,role:'brand'}]});
  expect(solid).toEqual(Object.fromEntries(expected.map(t=>[t.step,t.hex])));
  expect(Object.keys(alpha)).toEqual(Object.keys(solid));
  expect(alpha[500]).toBe('#8B5CF620');
  expect(alpha[975]).toBe('#8B5CF6D9');
  expect(runtime.get('shared').hex).toBe('#112233');
  runtime.setRoleSeed('brand','b');
  expect(runtime.get('brand')).toEqual({seedId:'b',algorithm:'linear',hex:'#778899'});
  runtime.reset('brand');
  expect(runtime.getScale('brand').solid[500]).toBe('#112233');
});

it('validates a whole batch before writes, notifies once, restores owned keys',()=>{
  const first='--test-color-role-brand-0';
  const data=new Map([[first,'prior']]);
  const target={
    hasAttribute:()=>false,setAttribute:vi.fn(),removeAttribute:vi.fn(),
    style:{getPropertyValue:(key:string)=>data.get(key)??'',getPropertyPriority:()=> 'important',
      setProperty:vi.fn((key:string,v:string)=>{data.set(key,v)}),
      removeProperty:(key:string)=>{data.delete(key);return ''}}
  };
  const runtime=createColorRuntime({manifest,target});
  const listener=vi.fn(),off=runtime.subscribe(listener);
  expect(()=>runtime.update({brand:'#000000',shared:'invalid'})).toThrow();
  expect(()=>runtime.setRoleSeed('brand','missing')).toThrow();
  expect(()=>runtime.set('unknown','#111111')).toThrow();
  expect(data.size).toBe(1);
  expect(runtime.getChanges()).toEqual({});
  runtime.update({brand:'#AAAAAA',shared:'#888888'});
  expect(listener.mock.calls).toEqual([[['brand','shared']]]);
  target.style.setProperty.mockClear();
  runtime.update({brand:'#aaaaaa'});
  expect(target.style.setProperty).not.toHaveBeenCalled();
  runtime.set('brand','#992244');
  expect(target.style.setProperty.mock.calls.every(([k])=>k.includes('-brand-'))).toBe(true);
  off();
  runtime.resetAll();
  expect(data).toEqual(new Map([[first,'prior']]));
  expect(target.style.setProperty).toHaveBeenCalledWith(first,'prior','important');
  runtime.set('brand','#009922');
  runtime.destroy();
  expect(data.size).toBe(1);
  expect(listener).toHaveBeenCalledTimes(2);
  expect(target.removeAttribute).toHaveBeenCalledWith('data-test-colors');
  expect(()=>runtime.get('brand')).toThrow();
});
