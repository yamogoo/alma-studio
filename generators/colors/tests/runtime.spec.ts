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

it.each(colorAlgorithms)('regenerates both bound scales from one seed with %s',algorithm=>{
  const source=structuredClone(manifest)
  const distribution=algorithm==='hct'||algorithm==='oklch'?{type:'power' as const,exponent:1.3}:undefined
  Object.assign(source.seeds.a,{algorithm,distribution,samples:{475:'#ABCDEF'}})
  const live=createColorRuntime({manifest:source})
  const hex='#8B5CF6'
  live.setSeed('a',hex)
  for(const id of ['brand','shared']){
    const fresh=generateColors({steps,profile:algorithm,sources:[{id:'a',name:'a',hex,role:id,distribution}]})
    const {solid,alpha}=live.getScale(id)
    for(const {step,hex:generated} of fresh){
      expect(solid[step]).toBe(step===475?'#ABCDEF':generated)
      expect(alpha[step].toUpperCase()).toBe(hex+foundationAlpha(step).toString(16).padStart(2,'0').toUpperCase())
    }
  }
  expect(live.getChanges()).toEqual({})
  expect(source.seeds.a.hex).toBe('#112233')
  live.resetSeed('a')
  expect(live.getScale('brand').solid[475]).toBe('#112233')
})

it('round trips explicit colors, rebindings and overrides independently of current seed values',()=>{
  const source=structuredClone(manifest)
  source.seeds.b.samples={500:'#111111'}
  const live=createColorRuntime({manifest:source})
  live.setSeed('a','#448800')
  live.set('brand','#448800')
  live.setSeed('a','#123456')
  expect(live.get('brand').hex).toBe('#448800')
  live.setSeed('b','#666666')
  live.setRoleSeed('shared','b')
  expect(live.get('shared')).toEqual({algorithm:'linear',seedId:'b',hex:'#666666'})
  expect(live.getScale('shared').solid[500]).not.toBe('#111111')
  live.setRoleSeed('shared','b',{algorithm:'hct'})
  expect(live.getScale('shared').solid[500]).toBe('#111111')
  live.setSeed('b','#558800')
  expect(live.getChanges().shared.hex).toBe('#778899')
  const copy=createColorRuntime({manifest:source})
  copy.update(live.getChanges())
  copy.updateSeeds(live.getSeedChanges())
  for(const id of ['brand','shared'])expect(copy.getScale(id)).toEqual(live.getScale(id))
  copy.reset('brand')
  expect(copy.get('brand')).toEqual({hex:'#123456',seedId:'a',algorithm:'linear'})
  copy.resetSeed('b')
  expect(copy.get('shared')).toEqual({algorithm:'hct',seedId:'b',hex:'#778899'})
  copy.resetAll()
  expect(copy.getChanges()).toEqual({})
  expect(copy.getSeedChanges()).toEqual({})
  expect(copy.get('shared').seedId).toBe('a')
})

it('validates before committing, batches affected roles and restores a late target',()=>{
  const first='--test-color-role-brand-0'
  const style={getPropertyValue:(key:string)=>key===first?'prior':'',getPropertyPriority:()=> 'important',
    setProperty:vi.fn(),removeProperty:vi.fn()}
  const target={hasAttribute:()=>true,setAttribute:vi.fn(),removeAttribute:vi.fn(),style}
  const live=createColorRuntime({manifest})
  const onChange=vi.fn()
  live.subscribe(onChange)
  live.setSeed('a','#abcdef')
  live.attach(target)
  expect(style.setProperty).toHaveBeenCalledTimes(steps.length*4)
  style.setProperty.mockClear()
  live.setSeed('a','#ABCDEF')
  expect(()=>live.updateSeeds({a:'#000000',b:'invalid'})).toThrow()
  expect(()=>live.setSeed('missing','#000000')).toThrow()
  expect(()=>live.setSeed('a',null as never)).toThrow()
  expect(live.getSeedChanges()).toEqual({a:'#ABCDEF'})
  expect(style.setProperty).not.toHaveBeenCalled()
  expect(onChange.mock.calls).toEqual([[['brand','shared']]])
  live.setRoleSeed('brand','b')
  onChange.mockClear()
  live.updateSeeds({a:'#440000',b:'#004400'})
  expect(onChange.mock.calls).toEqual([[['brand','shared']]])
  live.resetAll()
  expect(onChange).toHaveBeenCalledTimes(2)
  expect(style.setProperty).toHaveBeenCalledWith(first,'prior','important')
  live.setSeed('a','#abcdef')
  live.detach(target)
  expect(style.setProperty).toHaveBeenLastCalledWith(first,'prior','important')
  expect(target.removeAttribute).not.toHaveBeenCalled()
})

it('keeps an unused seed for a later rebind and never fans out by matching hex',()=>{
  const source=structuredClone(manifest)
  source.seeds.b.hex=source.seeds.a.hex
  source.seeds.b.distribution={type:'power',exponent:2}
  const live=createColorRuntime({manifest:source})
  const changed=vi.fn()
  live.subscribe(changed)
  live.setSeed('b','#3774AC')
  expect(changed).not.toHaveBeenCalled()
  live.setRoleSeed('shared','b',{algorithm:'hct'})
  const expected=generateColors({steps,profile:'hct',sources:[{
    id:'b',name:'B',hex:'#3774AC',role:'shared',distribution:source.seeds.b.distribution,
  }]})
  expect(live.getScale('shared').solid).toEqual(Object.fromEntries(expected.map(t=>[t.step,t.hex])))
  live.setSeed('a','#998811')
  expect(changed.mock.calls).toEqual([[['shared']],[['brand']]])
  expect(live.get('shared').hex).toBe('#3774AC')
  live.resetAll()
  expect(live.get('shared').seedId).toBe('a')
})

it('keeps v1 legacy updates and rejects malformed or impossible choices before publication',()=>{
  const variable='--test-color-auto-example'
  const choice={variable,role:'brand',from:25,minimum:4.5,underlay:0,layers:[[500,0.8] as [number,number]]}
  const runtime=(row:typeof choice)=>createColorRuntime({manifest:{...manifest,choices:[row]}})
  expect(()=>runtime({...choice,from:17})).toThrow(/choice/)
  expect(()=>runtime({...choice,layers:[[500,2]]})).toThrow(/choice/)
  expect(()=>runtime({...choice,variable:'--test-color-role-brand-0'})).toThrow(/choice/)
  const legacy=createColorRuntime({manifest})
  const failed=runtime({...choice,minimum:21})
  const listener=vi.fn()
  failed.subscribe(listener)
  expect(()=>failed.setSeed('a','#426781')).toThrow(/No passing tone.*21/)
  expect(listener).not.toHaveBeenCalled()
  expect(failed.get('shared')).toEqual(legacy.get('shared'))
  for(const algorithm of colorAlgorithms){
    const next=runtime(choice)
    legacy.set('brand','#716C80',{algorithm})
    next.set('brand','#716C80',{algorithm})
    expect(next.getScale('brand')).toEqual(legacy.getScale('brand'))
  }
})
