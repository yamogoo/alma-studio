import {expect,it} from 'vitest'
import {initialize,generateTokenDocument,readRegistry} from '../src'
import {contextPath,initialContext,assertMatrix,attachOption} from '../src/editor/themeFacets'
import {reuseTheme} from '../src/editor/themeReuse'
import {visualId,visualSource,setVariantValue} from '../src/editor/visualStates'
import {resetAppearanceReference} from '../src/editor/tokenAuthoringMutations'
import {treeRoot} from '../src/editor/themeTree'
import type {ThemeBuilderConfig} from '../src/editor/domain'

const card='archetypes/cardSurface'
const directory=[{id:treeRoot,label:'Root',tokens:[card]}]
const reopen=(config:ThemeBuilderConfig)=>initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
const rows=(config:ThemeBuilderConfig)=>new Map(generateTokenDocument(config,false).theme.map(t=>[t.id,t]))

it('keeps 27 named pairs and all 1,296 Card channels including their appearance-specific opacity',()=>{
 const {config}=initialize({revision:52})
 const before=JSON.stringify(config)
 const result=reuseTheme({config,directory,id:card,action:'duplicate',label:'Panels'})
 expect(JSON.stringify(config)).toBe(before)
 const saved=reopen(result.candidate)
 const schema=saved.themes.extended.facets![result.id]
 const matrix=schema.matrix!
 const initial='intent/panel/treatment/solid'
 expect(initialContext(matrix)).toBe(initial)
 expect(Object.keys(matrix.pairs)).toHaveLength(27)
 expect(matrix.pairs['']).toBeUndefined()
 expect(schema.parent).toBeUndefined()
 expect(matrix.axes.intent!.choices).not.toContain('default')
 const table=saved.themes.extended.tables![result.id]
 const base=table.channels!.background
 expect(base).toBe(result.id+'/'+initial+'/background')
 const all=rows(saved)
 const copies=[...all.keys()].filter(k=>k.startsWith(result.id+'/'))
 expect(copies).toHaveLength(162*6)
 expect(copies.every(k=>k.startsWith(result.id+'/intent/'))).toBe(true)
 const pairs=Object.keys(matrix.pairs)
 const byPath=new Map<string,string>()
 for(const pair of pairs)for(const [channel,path] of Object.entries(table.channels!))
   for(const state of ['default',...schema.states!.active] as const)
     byPath.set('theme/default/'+card+'/'+pair+'/state/'+state+'/'+channel,visualId(contextPath(path,pair),state))
 const appearances:string[]=[]
 const registry=readRegistry(saved,'oklch',{onMaterial(appearance,material,mode){
   appearances.push(appearance)
   const errors:string[]=[]
   for(const [from,to] of byPath){
     const x=material.resolve(from,mode),y=material.resolve(to,mode)
     if(Math.max(Math.abs(x.r-y.r),Math.abs(x.g-y.g),Math.abs(x.b-y.b),Math.abs(x.a-y.a))>1e-6)errors.push(to)
   }
   expect(errors).toEqual([])
 }})
 expect(appearances.sort()).toEqual(['alma-frost-dark','alma-frost-light','dark','light'])
 expect(registry.diagnostics.filter(i=>i.severity==='error')).toEqual([])
 expect(result.shared.every(key=>!key.startsWith('theme/default/'+card+'/'))).toBe(true)
 const pair=attachOption(saved,result.id,'intent','Special',initial)
 expect(rows(saved).get(contextPath(base,pair))!.light.colorRef).toBe(base)
 const bad=structuredClone(matrix)
 bad.pairs[initial].parent=pairs[1]
 expect(()=>assertMatrix(result.id,bad)).toThrow(/identity/)
},120000)

it('links the first pair and sparse states, respects exceptions and detaches without a parent reference',()=>{
 const {config}=initialize({revision:52})
 const source='archetypes/inputSurface'
 const dir=[{...directory[0],tokens:[source]}]
 const {candidate,id}=reuseTheme({config,directory:dir,id:source,action:'extend',label:'Fields'})
 const saved=reopen(candidate)
 const base=id+'/intent/neutral/treatment/solid/background'
 const hover=visualId(base,'hover')
 const parent='theme/default/'+source+'/intent/neutral/treatment/solid/state/'
 const values=rows(saved)
 expect(values.get(base)!.light.colorRef).toBe(parent+'default/background')
 expect(values.get(hover)!.dark.colorRef).toBe(parent+'hover/background')
 expect([...values.keys()].filter(k=>k.startsWith(id+'/'))).toHaveLength(216)
 setVariantValue(saved,hover,'dark','neutral/100')
 expect(rows(saved).get(hover)!.dark.colorRef).toBe('neutral/100')
 resetAppearanceReference(saved,hover,'dark')
 expect(rows(saved).get(hover)!.dark.colorRef).toBe(parent+'hover/background')
 setVariantValue(saved,hover,'light','neutral/500')
 const detached=reuseTheme({config:saved,directory:saved.themes.extended.organization!.archetypes!,id,action:'detach'})
 const fresh=reopen(detached.candidate)
 expect(fresh.themes.extended.facets![id].parent).toBeUndefined()
 const independent=rows(fresh)
 expect(independent.get(hover)!.light.colorRef).toBe('neutral/500')
 expect(independent.get(hover)!.dark).toEqual(values.get(parent+'hover/background')!.dark)
},120000)

it('rebases Icon into the copied Text and preserves Scrollbar membership and channel labels',()=>{
 const {config}=initialize({revision:52})
 const id='group/content'
 const tokens=['icon','text','scrollbar','controlSurface'].map(k=>'archetypes/'+k)
 const dir=[{...directory[0],tokens:[id]},{id,label:'Content',tokens}]
 config.themes.extended.tables={'theme/default/archetypes/scrollbar/thumb':{names:{border:'Outer'}}}
 const copy=reuseTheme({config,directory:dir,action:'duplicate',id,label:'Reading'})
 const saved=reopen(copy.candidate)
 const prefix='themes/extends/reading-'
 const ext=saved.themes.extended
 const control=prefix+'controlsurface'
 const states=ext.facets![control].states!
 const first=initialContext(ext.facets![control].matrix)
 expect(visualSource(states,control+'/'+first,'focused')).toBe('selected')
 expect(ext.tables![prefix+'scrollbar/thumb'].names!.border).toBe('Outer')
 expect(ext.facets![prefix+'scrollbar'].elements).toEqual([prefix+'scrollbar/track',prefix+'scrollbar/thumb'])
 expect(rows(saved).get(prefix+'icon/primary/foreground')!.light.colorRef).toBe(prefix+'text/primary/foreground')
},120000)
