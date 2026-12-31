import {it,expect} from 'vitest'
import {authoringLabels,strokeStyles,lineCaps,type TokenTypeId} from '@alma-tokens/core-tokens'
import {packageEntries} from "../src/editor/dtcg/package"
import {webFiles,addTheme,readRegistry,projectTokenExport,prepareRegistry,resolvePackage,registryStylesheet,registryTypeScript,reviewMetaEdit,commitPaintChange,initialize,exportTokenDocument,importTokenDocument,reviewAuthored,applyAuthored,resolveAuthored,exportAuthored,readAuthoredDocument,makeAuthoredToken,strokePattern,gradientCss} from '../src'
import {validateDocument} from '../src/editor/dtcg/validator'
import example from './authoringExample.json'

const px=(value:number)=>({value,unit:'px'})
const token=(semanticType:TokenTypeId,value:unknown,id:string=semanticType)=>makeAuthoredToken({id,semanticType,layer:'primitive'},value)
const values={
 assetReference:'picture',boolean:false,border:example.edge.$value,borderRadius:px(0),borderWidth:px(0),color:example.ink.$value,
 cubicBezier:[0,-2,.7,3],dimension:px(-1),duration:{value:0,unit:'s'},fontFamily:['Inter','sans-serif'],fontSize:px(0),
 fontWeight:'book',gradient:example.wash.$value,letterSpacing:px(-2),lineHeight:0,number:0,opacity:0,shadow:example.stack.$value,
 sizing:px(8),spacing:px(8),strokeStyle:example.pattern.$value,text:'',textCase:'uppercase',textDecoration:'underline overline',
 transition:example.fade.$value,typography:example.body.$value
}
const context={resourceAvailable:(id:string)=>id==='picture'}
it('imports the complete six-composite example, resolves nested aliases and validates strict output',()=>{
 const document=JSON.parse(exportAuthored(example,'strict').text)
 expect(document).toEqual(example)
 expect(validateDocument(document)).toEqual([])
 expect(resolveAuthored(document).resolved).toEqual(resolveAuthored(example).resolved)
})
it.each(Object.keys(authoringLabels) as (keyof typeof authoringLabels)[])('%s creates, aliases, edits and round-trips independently of naming',kind=>{
 const doc={...example,source:token(kind,values[kind]),linked:token(kind,'{source}','linked')}
 const before=resolveAuthored(doc,context).resolved.get('source')!.$value
 expect(resolveAuthored(doc,context).resolved.get('linked')?.$value).toEqual(before)
 const edited={...doc,linked:token(kind,values[kind],'linked')}
 const saved=exportAuthored(edited,'alma',context).text
 const copy=readAuthoredDocument(JSON.parse(saved))
 expect(copy).toEqual(edited)
 for(const format of ['css','ts','alma'] as const){
  const first=exportAuthored(copy,format,context).text
  expect(first).toContain('linked')
  expect(first).toBe(exportAuthored(edited,format,context).text)
 }
 if(['assetReference','boolean','text','textCase','textDecoration'].includes(kind))
  expect(()=>exportAuthored(doc,'strict',context)).toThrow(/linked|source/)
 else expect(JSON.parse(exportAuthored(doc,'strict',context).text).linked.$value).toBe('{source}')
})
it('keeps semantics, false, missing assets and mode diagnostics explicit',()=>{
 const base={step:token('dimension',px(8)),radius:token('borderRadius','{step}'),gap:token('spacing','{step}')}
 const copy=readAuthoredDocument(JSON.parse(exportAuthored(base,'alma').text))
 expect(copy).toEqual(base)
 expect(()=>resolveAuthored({...base,radius:token('borderRadius','{gap}')})).toThrow(/radius.*spacing/)
 expect(()=>resolveAuthored({asset:token('assetReference','missing')})).toThrow(/Missing Asset/)
 const {config}=initialize({starter:'empty',platformEnabled:false})
 const alpha=token('opacity','{source}')
 const source=makeAuthoredToken({id:'s',semanticType:'number',layer:'primitive',modes:{dark:2}},0)
 const plan=reviewAuthored(config,{source,alpha})
 expect(plan.diagnostics).toHaveLength(1)
 expect(plan.diagnostics[0]).toMatch(/dark.*alpha.*Opacity/)
 expect(()=>applyAuthored(config,plan)).toThrow()
 expect(config.authoredTokens).toBeUndefined()
 const project={...base,check:token('boolean',false),caption:token('text','  '),empty:token('text','','empty')}
 applyAuthored(config,reviewAuthored(config,project))
 expect(()=>applyAuthored(config,plan)).toThrow(/Stale/)
 expect(config.authoredTokens).toEqual(project)
},30000)
it('retains authored data through current Core project export and reopening',()=>{
 const {config}=initialize({})
 const doc={...example,patternName:token('text','  '),fraction:token('opacity',0)}
 applyAuthored(config,reviewAuthored(config,doc))
 const raw=exportTokenDocument(config)
 expect(importTokenDocument(raw).authoredTokens).toEqual(doc)
 expect(exportTokenDocument(config)).toBe(raw)
},90000)
it('distinguishes one stop from an array and composes linked opacity once',()=>{
 const red={colorSpace:'srgb',components:[1,0,0],alpha:.5}
 const wash=makeAuthoredToken({semanticType:'gradient',id:'w',layer:'primitive',stopOpacities:['{alpha}',null,null,null],
  geometry:{kind:'radial',center:[.4,.4],radii:[.2,.3],repeat:true,interpolation:'oklab'}},[
   {color:red,position:'{low}'},{color:'{ink}',position:0},{color:red,position:.8},{color:'{ink}',position:'{high}'}
  ])
 const doc={...example,wash,alpha:token('opacity',.4),low:token('number',-.2),high:token('number',1.4,'high'),
  single:token('gradient',[{$ref:'#/wash/$value/0'}],'single'),empty:token('gradient',[],'empty')}
 const result=resolveAuthored(doc)
 const stops=result.resolved.get('wash')!.$value as {position:number;color:{alpha:number}}[]
 expect(stops.map(row=>row.position)).toEqual([0,0,.8,1])
 expect(stops[0].color.alpha).toBe(.2)
 expect(result.resolved.get("single")!.$value).toEqual([stops[0]])
 expect(result.resolved.get('hero')!.$value).toEqual(stops)
 expect(()=>exportAuthored(doc,'strict')).toThrow(/empty.*one gradient stop/)
 const {empty,...native}=doc
 expect(exportAuthored(native,'strict').warnings.join(' ')).toContain('geometry')
 expect(readAuthoredDocument(JSON.parse(exportAuthored(doc,'alma').text))).toEqual(doc)
 expect(exportAuthored(doc,'css').text).toContain('repeating-radial-gradient')
 expect(gradientCss([])).toBe('none')
 expect(()=>resolveAuthored({...doc,bad:token('gradient',['{wash}'],'bad')})).toThrow(/bad.*\[0\].*array/)
})
it('checks stroke forms, explicit false and single shadows without flattening',()=>{
 for(const name of strokeStyles)resolveAuthored({...example,pattern:token('strokeStyle',name)})
 for(const lineCap of lineCaps)resolveAuthored({...example,pattern:token('strokeStyle',{dashArray:[px(2)],lineCap})})
 expect(strokePattern([px(2)])).toHaveLength(2)
 const doc={...example,on:token('boolean',false),one:token('shadow',[{...example.soft.$value,inset:'{on}'}])}
 expect(JSON.parse(exportAuthored(doc,'strict').text).one.$value[0].inset).toBe(false)
 expect(()=>resolveAuthored({...doc,bad:token('shadow',['{one}'],'bad')})).toThrow(/bad.*\[0\]/)
})
it('diagnoses nested fields and complete cycles',()=>{
 expect(()=>resolveAuthored({...example,mid:token('number',{$ref:'#/wash/$value/1/position'})})).toThrow(/cycle|circular/i)
 expect(()=>resolveAuthored({...example,wash:token('gradient',[{color:'{step}',position:0}])})).toThrow(/wash.\$value\[0\].color/)
 for(const k of ['edge','pattern','soft','body','wash','fade'] as const){
  const raw=example[k].$value
  const obj=Array.isArray(raw)?raw[0]:raw
  const key=Object.keys(obj)[0]
  for(const change of [{...obj,extra:true},Object.fromEntries(Object.entries(obj).slice(1))]){
   const doc={...example,[k]:{...example[k],$value:Array.isArray(raw)?[change]:change}}
   expect(()=>resolveAuthored(doc)).toThrow(new RegExp(k+'.*('+key+'|extra)'))
  }
 }
 expect(()=>resolveAuthored({...example,body:token('typography',{...example.body.$value,lineHeight:px(20)})})).toThrow(/lineHeight/)
})

it('projects only selected authored layers to the existing package and stylesheet exporters',()=>{
 const {config}=initialize({starter:'empty',platformEnabled:false})
 const [light,dark]=addTheme(config,'Campaign',['light','dark'])
 config.axes!.selection.appearance=light
 const step=makeAuthoredToken({id:'step',semanticType:'dimension',layer:'primitive',modes:{[dark]:px(16)}},px(8))
 const gap=makeAuthoredToken({id:'gap',semanticType:'spacing',layer:'semantic'},'{step}')
 applyAuthored(config,reviewAuthored(config,{step,gap}))
 const registry=readRegistry(config)
 const opts={prefix:'demo',layers:['semantic' as const]}
 const prepared=prepareRegistry(registry,opts)
 const projected=JSON.parse(packageEntries(prepared,opts).get('authored.json')!())
 expect(projected[light].gap.value).toEqual(px(8))
 expect(projected[dark].gap.value).toEqual(px(16))
 expect(projected[light].step).toBeUndefined()
 expect(resolvePackage(prepared,{appearance:dark}).$extensions).toMatchObject({'org.alma.authored':projected[dark]})
 expect(registryTypeScript(registry,opts)).toContain('export const authoredTokens')
 const css=registryStylesheet(registry,opts,'css')
 const files=webFiles(registry,opts)
 expect(files['tokens.css']).toContain('--demo-authored-gap: 8px')
 expect(files['themes.css']).toContain('--demo-authored-gap: 16px')
 expect(css).toContain('--demo-authored-gap: 16px')
 expect(css).not.toContain('--demo-authored-step')
 expect(projectTokenExport(config,'css',dark).text).toContain('--gap: 16px')
},120000)

it('keeps a Meta Color linked on rename, including a mode override, and protects it on removal',()=>{
 let {config}=initialize({})
 const plan=reviewMetaEdit(config,{kind:'add',key:'brand',label:'Brand',source:'accent/500'},'light')
 config=commitPaintChange(config,plan)
 const path='theme.default.meta.color.brand'
 const linked=makeAuthoredToken({semanticType:'color',id:'linked',layer:'component',modes:{dark:{$ref:'#/'+path.replaceAll('.','/')+'/$value'}}},'{'+path+'}')
 applyAuthored(config,reviewAuthored(config,{linked}))
 const before=projectTokenExport(config,'css','dark').text
 expect(()=>reviewMetaEdit(config,{kind:'remove',id:plan.id},'light')).toThrow(/replacement/)
 config=commitPaintChange(config,reviewMetaEdit(config,{kind:'rename',id:plan.id,key:'brand-two'},'light'))
 expect(config.authoredTokens?.linked).toMatchObject({$value:'{theme.default.meta.color.brand-two}'})
 expect(projectTokenExport(config,'css','dark').text).toBe(before.replaceAll('brand','brand-two'))
},120000)

it('refuses incompatible Core and invalid default values before writes, even when all appearances override them',()=>{
 const {config}=initialize({})
 const base=makeAuthoredToken({id:'base',semanticType:'number',layer:'primitive',modes:Object.fromEntries(Object.keys(config.axes!.appearance).map(k=>[k,.7]))},2)
 const plan=reviewAuthored(config,{base,alpha:token('opacity','{base}')})
 expect(plan.diagnostics).toHaveLength(1)
 expect(plan.diagnostics[0]).toMatch(/Default.*Opacity/)
 const valid=reviewAuthored(config,{base})
 config.themes.revision!.version--
 const copy=JSON.stringify(config)
 expect(()=>applyAuthored(config,valid)).toThrow(/Unsupported Core/)
 expect(()=>projectTokenExport(config,'alma')).toThrow(/Unsupported Core/)
 expect(JSON.stringify(config)).toBe(copy)
},30000)

it.each(['edge','pattern','soft','body','wash','fade'] as const)('rejects incompatible sources and cycles through the fields of %s',path=>{
 const row=example[path]
 const value=row.$value
 const nested=(link:string)=>Array.isArray(value)?[{...value[0],color:link}]:
  'dashArray' in value?{...value,dashArray:[link]}:
  {...value,[Object.keys(value)[0]]:link}
 const check=(link:string)=>resolveAuthored({...example,bad:token('text',''),[path]:{...row,$value:nested(link)}})
 expect(()=>check('{bad}')).toThrow(new RegExp(path+'.*bad'))
 expect(()=>check('{'+path+'}')).toThrow(new RegExp('Circular.*'+path+'.*value.*'+path))
})
it('guards alias shape, mixed units, named weights and lossless field metadata',()=>{
 expect(()=>resolveAuthored({'a.b':example.ink})).toThrow(/Invalid token name/)
 expect(()=>resolveAuthored({a:example.ink,b:{...example.step,child:example.ink}})).toThrow(/collision/)
 const leading=makeAuthoredToken({id:'leading',semanticType:'lineHeight',layer:'primitive',modes:{dark:px(24)}},1.5)
 const doc={leading,weight:token('fontWeight','book'),body:token('typography',{...example.body.$value,lineHeight:'{leading}'})}
 expect(exportAuthored(doc,'css').text).toContain('--weight: 400;')
 expect(()=>exportAuthored(doc,'strict',{mode:'dark'})).toThrow(/lineHeight/)
 expect(resolveAuthored({leading},{mode:'dark'}).resolved.get('leading')?.$type).toBe('dimension')
 expect(()=>resolveAuthored({a:token('cubicBezier',[.1,0,1.1,1])})).toThrow(/\[2\]/)
})
