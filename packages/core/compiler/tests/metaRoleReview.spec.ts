import {it,expect} from 'vitest'
import {initialize,reviewMetaEdit,commitPaintChange,buildTheme,normalizeEditorConfig,addTheme,readRegistry,type MetaEdit} from '../src'
import {metaColors,metaIdentity,metaColorPath} from '../src/editor/metaColors'

it('reviews role identity, unassigned drafts, scoped values and replacement as one transaction',()=>{
 let {config}=initialize({})
 const review=(edit:MetaEdit)=>reviewMetaEdit(config,edit,'light')
 const apply=(edit:MetaEdit)=>{
  const plan=review(edit)
  config=commitPaintChange(config,plan)
  return plan
 }
 const before=JSON.stringify(config)
 const create=review({kind:'add',key:'brand',label:'Brand'})
 expect(JSON.stringify(config)).toBe(before)
 expect(create.added).toEqual([])
 config=commitPaintChange(config,create)
 const id=create.id
 expect(()=>commitPaintChange(config,create)).toThrow(/Stale/)
 expect(()=>review({kind:'source',id,source:'spacing/3'})).toThrow()
 expect(()=>review({kind:'source',id,source:metaColorPath('brand')})).toThrow()
 const bound=apply({kind:'source',id,source:'accent/500'})
 expect(bound.added).toEqual([metaColorPath('brand')])
 const dark=apply({kind:'source',id,appearance:'dark',source:'neutral/700',opacity:'opacity/40'})
 const token=dark.preview.find(p=>p.id===metaColorPath('brand'))?.after
 expect(token?.light).toBe('accent/500')
 const get=(mode:string)=>buildTheme(config,mode).generated.canonicalTheme.find(t=>t.id===metaColorPath('brand'))
 expect(get('dark')?.dark).toBe('neutral/700')
 expect(get('dark')?.darkOpacityRef).toBe('opacity/40')
 expect(get('alma-frost-dark')?.dark).toBe('neutral/700')
 apply({kind:'source',id,appearance:'dark'})
 expect(get('dark')?.dark).toBe('accent/500')
 const usage=apply({kind:'intent',id,owner:'controlSurface',intent:'action'})
 expect(usage.changed.length).toBeGreaterThan(0)
 const copy=apply({kind:'duplicate',id,key:'brand-copy',label:'Brand'})
 expect(copy.id).not.toBe(id)
 apply({kind:'remove',id:copy.id})
 const renamed=apply({kind:'rename',id,key:'marketing'})
 expect(renamed.direct.length).toBeGreaterThan(0)
 expect(()=>review({kind:'remove',id})).toThrow(/replacement/)
 config=normalizeEditorConfig(JSON.parse(JSON.stringify(config)))
 expect(metaIdentity(metaColors(config).find(r=>r.name==='marketing')!)).toBe(id)
 const replacement=metaIdentity(metaColors(config).find(r=>r.name==='accent')!)
 apply({kind:'remove',id,replacement})
 expect(JSON.stringify(config)).not.toContain(metaColorPath('marketing'))
 expect(()=>review({kind:'remove',id:replacement})).toThrow(/Mandatory/)
},180000)

it('preserves an explicit shared role in a named blank theme and isolates an authored override',()=>{
 let {config}=initialize({starter:'empty'})
 const [a,b]=addTheme(config,'Campaign',['light','dark'])
 config.axes!.selection.appearance=a
 const plan=reviewMetaEdit(config,{kind:'add',key:'brand',label:'Brand',source:'accent/500'},a)
 config=commitPaintChange(config,plan)
 config=commitPaintChange(config,reviewMetaEdit(config,{kind:'source',id:plan.id,appearance:b,source:'neutral/300'},b))
 expect(buildTheme(config,a).generated.theme.find(r=>r.id===metaColorPath('brand'))?.light).toBe('accent/500')
 expect(buildTheme(config,b).generated.theme.find(r=>r.id===metaColorPath('brand'))?.dark).toBe('neutral/300')
 expect(readRegistry(config).tokens.filter(t=>t.metadata.family==='metaColor')).toHaveLength(1)
},60000)
