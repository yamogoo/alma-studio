import {it,expect} from 'vitest'
import {initialize,generateTokenDocument,readRegistry} from '../src'
import {addColorChannel,addElement,removeElement,createColorToken} from '../src/editor/themeDefinitions'
import {scrollRoot,updateVisualPolicy,setVariantValue,visualId} from '../src/editor/visualStates'
import {attachOption,contextPath,enableAxis} from '../src/editor/themeFacets'
import {reviewThemeRemoval} from '../src/editor/themeRemoval'
import {reuseTheme} from '../src/editor/themeReuse'
import {tokenClosure} from '../src/editor/dtcg/tokenClosure'

it.each([false,true])('keeps a scalar token addressable through shared axes, treatment first = %s',reverse=>{
 const {config}=initialize({revision:53,starter:'empty'})
 const id=createColorToken(config,'Signal',reverse?'#123456':'neutral/100')
 const original=generateTokenDocument(config).theme
 expect(original).toHaveLength(1)
 const base=original[0].id
 const directory=[{id:'archetypes',label:'Root',tokens:[id]}]
 updateVisualPolicy(config,id,p=>{p.enabled=true;p.active=['hover']})
 const border=addColorChannel(config,id,'Border','neutral/400')
 const first=reverse?'treatment':'intent',second=reverse?'intent':'treatment'
 const names={intent:'Caution',treatment:'Tinted'}
 enableAxis(config,id,first)
 enableAxis(config,id,second)
 const single=attachOption(config,id,first,names[first],'')
 const context=attachOption(config,id,second,names[second],single)
 const part=id+'/'+context
 const target=contextPath(border,context)
 updateVisualPolicy(config,id,p=>{p.rows={[part]:{hover:{independent:true,targets:[target]}}}})
 const hover=visualId(target,'hover')
 setVariantValue(config,hover,'light','accent/600')
 const saved=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
 const rows=new Map(generateTokenDocument(saved).theme.map(row=>[row.id,row]))
 expect(rows.get(base)?.light).toEqual(original[0].light)
 expect(rows.get(hover)?.light.colorRef).toBe('accent/600')
 expect(rows.get(contextPath(border,single))?.light.colorRef).not.toBe('accent/600')
 expect(rows.get(border)?.light.colorRef).toBe('neutral/400')
 const closure=tokenClosure(readRegistry(saved),{prefix:'alma',layers:[]},[hover]).map(row=>row.metadata.id)
 expect(closure).toContain(hover)
 expect(closure).not.toContain(base)
 const copy=reuseTheme({config:saved,directory,id,action:'duplicate',label:'Copy'})
 expect(generateTokenDocument(copy.candidate).theme.some(t=>t.id===base.replace(id,copy.id))).toBe(true)
 const child=reuseTheme({config:saved,directory,id,action:'extend',label:'Child'})
 const linked=generateTokenDocument(child.candidate).theme.find(t=>t.id===base.replace(id,child.id))
 expect(linked?.light.colorRef).toBe(base)
 const deleted=reviewThemeRemoval({config:saved,directory,id})
 expect(deleted.conflicts).toEqual([])
 expect(generateTokenDocument(deleted.candidate!).theme).toEqual([])
},60000)

it('retains the removable authored parts of a preset table',()=>{
 const {config}=initialize({revision:53})
 const id=addElement(config,scrollRoot,'Marker',['border'],'neutral/100')
 const removed=removeElement(config,id)
 expect(removed.themes.extended.facets![scrollRoot].elements).toEqual([scrollRoot+'/track',scrollRoot+'/thumb'])
 expect(removed.themes.extended.tables?.[id]).toBeUndefined()
},30000)
