import type {ThemeBuilderConfig} from './domain'
import {addPresetChannel,elementName,rolePath} from './themeDefinitions'
import {contextKey,contextPath,initialContext,paintAxes,type ThemeMatrix} from './themeFacets'
import {authoredChannelName,editDefinition,visualId,visualOrder,type Variant,type VariantPaint} from './visualStates'
import {exportAppearances,generateTokenDocument} from './tokenIo'
import {semanticAxes} from '../semanticPath'
import type {SurfaceTreatment} from './intentPolicy'

export const presetRoot='theme/default/archetypes/'
const title=(name:string)=>name[0].toUpperCase()+name.slice(1)
type Token=ReturnType<typeof generateTokenDocument>['theme'][number]

// Read the actual sparse inventory once. A preset can own a single channel,
// several tables or a matrix with no unqualified scalar.
export function projectPresets(input:ThemeBuilderConfig,config:ThemeBuilderConfig,owners:Map<string,string>,linked:boolean,paths:Map<string,string>,detach=false){
 const canonical=input.settings?.includeSemanticAxis===false?{...input,settings:{...input.settings,includeSemanticAxis:true}}:input
 const documents=linked?undefined:exportAppearances(canonical,{includeRecipes:false}).documents
 const tokens=(documents?.get('light')??generateTokenDocument(canonical,false)).theme
 const dark=new Map(documents?.get('dark')?.theme.map(t=>[t.id,t.dark]))
 const originals=new Map(tokens.map(token=>[token.id,{...token,dark:dark.get(token.id)??token.dark}]))
 const ext=config.themes.extended
 const pending:Array<()=>void>=[]
 for(const [owner,target] of owners){
   const schema=ext.facets![target]
   const original=input.themes.extended
   const extras=new Map<string,{part:string;channel:string}>()
   for(const [part,table] of Object.entries(original.tables??{})){
     if(part!==owner&&!part.startsWith(owner+'/'))continue
     for(const [channel,path] of Object.entries(table.channels??{}))extras.set(path,{part,channel})
   }
   const rows=tokens.filter(t=>t.id.startsWith(owner+'/')||extras.has(t.id)).map(token=>{
     const axes=semanticAxes(token.id)
     const context={intent:axes.intent??'default',treatment:axes.treatment??'default'}
     const extra=extras.get(token.id)
     const parts=(extra?.part??token.id).slice(owner.length+1).split('/')
     const channel=extra?.channel??parts.pop()!
     const index=parts.findIndex(k=>['intent','treatment','state'].includes(k))
     const suffix=(index<0?parts:parts.slice(0,index)).filter(Boolean).join('/')
     const part=suffix?target+'/'+suffix.toLowerCase():target
     const state=visualOrder.find(s=>s===axes.state)??'default'
     return {token,part,source:suffix?owner+'/'+suffix:owner,channel,context,state}
   })
   if(!rows.length)throw Error('Missing preset '+owner)
   const matrix:ThemeMatrix={axes:{},pairs:{}}
   for(const axis of paintAxes){
     const choices=[...new Set(rows.map(r=>r.context[axis]).filter(c=>c!=='default'))]
     if(choices.length)matrix.axes[axis]={choices,initial:choices[0],labels:Object.fromEntries(choices.map(k=>[k,title(k)]))}
   }
   const first=initialContext(matrix)
   if(first){
     for(const {context} of rows){
       const key=contextKey(context)
       if(key)matrix.pairs[key]={...context,parent:first}
     }
     if(!detach)schema.matrix=matrix
   }
   if(!detach){
     const parts=[...new Set(rows.map(r=>r.part))]
     if(parts.length===1&&parts[0]===target)delete schema.elements
     else schema.elements=parts
     if(linked)schema.parent=owner
     const control=owner===presetRoot+'controlSurface'
     const active=visualOrder.filter((s):s is Variant=>s!=='default'&&(control||rows.some(r=>r.state===s)))
     if(active.length)schema.states={enabled:true,active,rows:{}}
     // Control keeps its paint inheritance even when the source has no
     // separate exported token for Focus or other dependent states.
     if(control){
       const policy=input.themes.revision?.surfaces?.controlSurface
       for(const [key,pair] of Object.entries(matrix.pairs)){
         const records=policy?.rows?.[pair.intent]?.[pair.treatment as SurfaceTreatment]
         const variants=schema.states!.rows![target+'/'+key]={} as Partial<Record<Variant,VariantPaint>>
         for(const state of active){
           const row=records?.[state]??policy?.states?.[state]
           if(row&&!row.independent)variants[state]={...row}
           else if(!row&&state==='focused')variants[state]={independent:false,source:'selected'}
         }
       }
     }
   }
   for(const {token,channel,part,source,state,context} of rows){
     const table=editDefinition(config,part)
     const key=contextKey(context)||first
     if(!detach&&state==='default'&&key===first){
       if(part!==target)table.label=elementName(input,source)
       addPresetChannel(config,part,channel,token.id)
     }
     const name=authoredChannelName(input,source,channel)
     if(!linked&&name!==undefined)(table.names??={})[channel]??=name
   }
   for(const {token,channel,part,state,context} of rows){
     const key=contextKey(context)||first
     const base=ext.tables![part]?.channels?.[channel]
     if(!base)throw Error('Missing channel '+part+' · '+channel)
     const current=contextPath(base,key)
     const path=visualId(current,state)
     paths.set(token.id,path)
     pending.push(()=>{
       const value=paint(originals.get(token.id)!,linked,paths)
       if(state==='default'){
         if(key===first){
           const role=ext.roles.find(r=>r.path===rolePath(config,part))!
           const storage=role.channels.find(k=>base.endsWith('/'+k))!
           role.values[storage]=value
         }else{
           const pair=schema.matrix!.pairs[key]
           ;(pair.copy??={})[base]=value
         }
         return
       }
       const coordinate=key?part+'/'+key:part
       const states=schema.states!.rows![coordinate]??={}
       const row:VariantPaint=states[state]??={independent:true,targets:[]}
       if(!detach)row.targets!.push(current)
       if(linked)return
       ;(row.copy??={})[current]=value
     })
   }
 }
 // Resolve group-internal links after every destination is known.
 for(const apply of pending)apply()
 // Authored appearances can override color and opacity independently. Store
 // only differences from the two base modes, using existing revision patches.
 if(documents)for(const [appearance,document] of documents){
   const mode=document.appearanceContext.colorMode
   for(const token of document.theme){
     const path=paths.get(token.id)
     if(!path)continue
     const value=token[mode],original=originals.get(token.id)![mode]
     if(value.colorRef===original.colorRef&&value.opacityRef===original.opacityRef)continue
     const patches=config.themes.revision!.appearanceBindings??={}
     ;(patches[appearance]??={})[path]={...value,colorRef:paths.get(value.colorRef)??value.colorRef}
   }
 }
}
function paint(token:Token,linked:boolean,paths:Map<string,string>){
 if(linked)return {light:token.id,dark:token.id}
 const {light,dark}=token
 return {light:paths.get(light.colorRef)??light.colorRef,dark:paths.get(dark.colorRef)??dark.colorRef,
   lightOpacityRef:light.opacityRef,darkOpacityRef:dark.opacityRef}
}
