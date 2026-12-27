import {it,expect} from 'vitest'
import {makeShape,cornerParameters,resolveShape,shapePresets,shapeStyle,validateContour,validateShape} from '@alma-tokens/tokens/shapes'
import {shapeBindings,shapeLibrary,shapeManifest,initialize,readRegistry,webFiles,normalizeEditorConfig} from '../src'
it('normalizes only intersecting radii and preserves physical corner ownership',()=>{
  const s=makeShape('corners','test',cornerParameters(['convex','sharp'],[12,0]))
  expect(resolveShape(s,1200,20).radii).toEqual([12,0,12,0])
  s.parameters=cornerParameters(['convex'],[20])
  expect(resolveShape(s,500,16).radii).toEqual([8,8,8,8])
  s.parameters=cornerParameters(['sharp','concave','chamfer','convex'],[0,8,5,4])
  const mixed=resolveShape(s,1200,16)
  expect(shapeStyle(mixed).clipPath).toContain('1192px')
  expect(mixed.interaction).toEqual(mixed.layout)
  expect(mixed.radii).toBeUndefined()
  expect(()=>resolveShape(s,-5,80)).toThrow()
})
it('resolves every system preset deterministically at extreme bounds',()=>{
  expect(Object.keys(shapePresets)).toHaveLength(48)
  for(const asset of Object.values(shapePresets))for(const [w,h] of [[800,8],[10,500],[48,48]]){
    const shape=resolveShape(asset,w,h)
    expect(shape.points.flat().every(Number.isFinite)).toBe(true)
    expect(shape.points).toEqual(resolveShape(structuredClone(asset),w,h).points)
    expect(shape.points.every(([x,y])=>x>=-1e-6&&x<=w+1e-6&&y>=-1e-6&&y<=h+1e-6)).toBe(true)
  }
  expect(resolveShape(shapePresets['shape.technical.hexagonal'],800,8).points[0]).toEqual([12,0])
  expect(()=>validateContour([[0,0],[1,1],[0,1],[1,0]])).toThrow(/intersect/)
  expect(()=>validateShape(makeShape('wing','invalid',{indent:-2}))).toThrow()
  expect(()=>validateShape({...makeShape('wing','Invalid'),content:{x:0,y:0,width:2,height:1}})).toThrow()
})
it('honors modules, geometry inheritance, registry validation and recipe delivery',()=>{
  const {config}=initialize({})
  const ref='shape.custom.edge'
  config.modules={technicalShapes:true}
  config.assetFiles={images:{},datasets:{},folders:['shapes'],shapes:{[ref]:makeShape('wing','Edge',{indent:'sizing.radius.2'})}}
  const geometry={shapes:{badge:{ref}}}
  ;(config.themes.default??={}).geometry=geometry
  expect(shapeLibrary(config)['shape.technical.chevron']).toBeTruthy()
  expect(shapeLibrary(config)['shape.basic.pill']).toBeUndefined()
  const nested={shapes:{badge:{ref,parameters:{indent:0}}}}
  expect(shapeBindings([{geometry},{geometry:nested}])).toEqual(nested.shapes)
  const next=normalizeEditorConfig(structuredClone(config))
  expect(next.themes.default?.geometry?.shapes).toEqual(geometry.shapes)
  const registry=readRegistry(next)
  expect(registry.shapes?.graph[ref]).toContain('sizing.radius.2')
  const files=webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,recipes:true,components:true,overrides:true})
  expect(files['shapes.css']).toContain('var(--alma-sizing-radius-2)')
  expect(JSON.parse(files['shapes.json'])).toEqual(shapeManifest(config))
  geometry.shapes.badge.ref='unknown'
  expect(()=>shapeManifest(config)).toThrow(/Unavailable/)
})
it('resolves continuous corners once per logical size, including asymmetric and token inputs',()=>{
  const asset=makeShape('squircle','App icon',{topLeftRadius:0,bottomRightRadius:'sizing.radius.2',cornerSmoothing:'opacity.alpha.48'})
  const resolve=(k:string)=>k==='sizing.radius.2'?120:.48
  const contour=resolveShape(asset,160,50,resolve)
  expect(contour.path).toMatch(/^M.*Z$/)
  expect(shapeStyle(contour).clipPath).toContain(contour.path)
  expect(resolveShape(JSON.parse(JSON.stringify(asset)),160,50,resolve)).toEqual(contour)
  expect(resolveShape(asset,161,50,resolve).path).not.toBe(contour.path)
  expect(()=>resolveShape(asset,0,2,resolve)).toThrow()
  expect(()=>resolveShape(asset,10,2,()=>1.2)).toThrow()
  for(const cornerSmoothing of [0,.3,.6,1])for(const radius of [0,24,999])for(const preserveSmoothing of ['on','off']){
    const s=makeShape('squircle','Icon',{topLeftRadius:radius,bottomLeftRadius:radius,topRightRadius:radius,bottomRightRadius:radius,cornerSmoothing,preserveSmoothing})
    expect(resolveShape(s,48,48).path).not.toMatch(/NaN|Infinity/)
  }
  const {config}=initialize({})
  config.assetFiles={images:{},datasets:{},folders:['shapes'],shapes:{'shape.custom.icon':asset}}
  expect(readRegistry(config).shapes?.graph['shape.custom.icon']).toContain('opacity.alpha.48')
})
