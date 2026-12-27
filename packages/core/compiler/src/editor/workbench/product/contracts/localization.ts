import {componentApi,copy,get,mergeLayer,validId,type Context,type Diagnostic,type Product,type Value} from './model'
export type Direction='ltr'|'rtl'
export interface LocaleDefinition {
 id:string
 tag:string
 name:string
 enabled:boolean
 fallback?:string
 direction?:Direction
 fontFamily?:string
}
export interface TranslationParameter {
 type:'number'|'string'|'boolean'|'date'
 optional?:boolean
 format?:'number'|'percent'|'currency'|'date'|'time'|'dateTime'|'relative'|'unit'
 unit?:string
}
export interface TranslationEntry {
 id:string
 key:string
 values:Record<string,string>
 parameters?:Record<string,TranslationParameter>
 plural?:string
 description?:string
 notes?:string
}
export interface TranslationBinding {
 kind:'translation'
 entry:string
 parameters?:Record<string,Value|{source:string}>
}
export interface Localization {
 locales:Record<string,LocaleDefinition>
 defaultLocale:string
 missing:'fallback'|'show-key'|'diagnostic'
 entries:Record<string,TranslationEntry>
 bindings:Record<string,Record<string,TranslationBinding>>
 formatting?:{locale?:string;timeZone?:string;currency?:string}
 retain?:string[]
 dynamic?:boolean
}
export interface LocaleContext {
 locale?:string
 pseudo?:{factor:number;accent:boolean;delimiters:boolean;direction?:Direction}
}
export const validKey=(key:string)=>typeof key==='string'&&key.split('.').every(validId)
export function localeChain(l:Localization,id=l.defaultLocale){
 const seen=new Set<string>()
 while(id){
  const locale=get(l.locales,id)
  if(!locale?.enabled||seen.has(id))throw Error('Missing, disabled or cyclic locale · '+id)
  seen.add(id)
  if(!locale.fallback)break
  id=locale.fallback
 }
 seen.add(l.defaultLocale)
 return [...seen]
}
export function direction(locale:LocaleDefinition):Direction{
 const tag=new Intl.Locale(locale.tag)
 const info=tag as Intl.Locale&{getTextInfo?:()=>{direction:Direction};textInfo?:{direction:Direction}}
 return locale.direction??info.getTextInfo?.().direction??info.textInfo?.direction??
   (['Arab','Hebr','Syrc','Thaa','Nkoo','Adlm','Rohg'].includes(tag.maximize().script??'')?'rtl':'ltr')
}
export function localeContext(l:Localization,ctx:LocaleContext={}){
 const locale=get(l.locales,ctx.locale??l.defaultLocale)
 if(!locale?.enabled)throw Error('Unknown or disabled locale')
 const p=ctx.pseudo
 if(p&&(!Number.isFinite(p.factor)||p.factor<1||p.factor>2||typeof p.accent!=='boolean'||typeof p.delimiters!=='boolean'||
   p.direction&&!['ltr','rtl'].includes(p.direction)))throw Error('Invalid pseudo-locale')
 const dir=p?.direction??direction(locale)
 return {locale,dir,environment:{'env.system.locale':locale.tag,'env.system.direction':dir}}
}
export function translationTargets(product:Product,ctx:Context,owner:string){
 const d=get(mergeLayer(product).definitions,owner)
 if(!d||d.kitOwner)return []
 const exposed=new Set(Object.values(d.facets).map(f=>f.target))
 return d.parts.flatMap(part=>{
  const entry=get(ctx.catalog,part.component)
  if(!entry)return []
  const keys=new Set(Object.entries(entry.props??{}).filter(([,v])=>v.input?.scalar==='text'||v.type==='string'&&!v.input).map(([key])=>key))
  for(const [key,axis] of Object.entries(entry.axes))if(axis.scalar==='text')keys.add(key)
  if(part.label!==undefined)keys.add('label')
  return [...keys].flatMap(property=>{
   const path=part.id+'.'+property
   if(!validId(property)||d.locks[path]||d.bindings[path]||exposed.has(path)||property==='modelValue'||
     !/^(?:text|label|title|description|placeholder|tooltip|helperText|errorMessage|message|emptyText|accessibleName|accessibleDescription|ariaLabel|ariaDescription|aria-label|aria-description|alt|content|hint|caption|emptyMessage|showLabel|hideLabel)$/i.test(property))return []
   const value=property==='label'?part.label:part.settings?.[property]
   return [{path,value:typeof value==='string'?value:''}]
  })
 })
}
export function localizationIssues(p:Product,ctx:Context){
 const l=p.localization,issues:Diagnostic[]=[]
 if(!l)return issues
 function issue(address:string,reason:string,warning=false){
  issues.push({code:'LOCALIZATION',address,reason,warning,chain:[address],fix:'Review ProductDS localization'})
 }
 try{
  if(!get(l.locales,l.defaultLocale)?.enabled||!['fallback','show-key','diagnostic'].includes(l.missing))throw Error('Invalid default locale or policy')
  const tags=new Set<string>(),keys=new Set<string>(),used=new Set<string>()
  for(const [id,row] of Object.entries(l.locales)){
   const tag=Intl.getCanonicalLocales(row.tag)[0]
   if(typeof row.tag!=='string'||!tag||tags.has(tag)||id!==row.id||!validId(id)||!row.name.trim()||typeof row.enabled!=='boolean'||
    row.direction&&!['ltr','rtl'].includes(row.direction)||row.fontFamily&&/[;{}<>]|url\s*\(/i.test(row.fontFamily))throw Error('Invalid or duplicate locale · '+id)
   tags.add(tag)
   if(row.enabled)localeChain(l,id)
   else if(row.fallback)localeChain(l,row.fallback)
  }
  if(l.formatting){
   const {locale,timeZone,currency}=l.formatting
   new Intl.DateTimeFormat(locale,{timeZone})
   if(currency)new Intl.NumberFormat(locale,{style:'currency',currency})
  }
  for(const [id,e] of Object.entries(l.entries)){
   if(!validId(id)||id!==e.id||!validKey(e.key)||keys.has(e.key)||!e.values)throw Error('Invalid or duplicate translation key · '+e.key)
   keys.add(e.key)
   if(e.plural&&get(e.parameters,e.plural)?.type!=='number')issue(e.key,'Expected a numeric plural parameter')
   for(const [name,param] of Object.entries(e.parameters??{})){
    if(!validId(name)||!['number','date','string','boolean'].includes(param.type))issue(e.key,'Invalid parameter · '+name)
    if(param.format&&!(param.type==='number'?['number','currency','unit','relative','percent']:param.type==='date'?['date','time','dateTime']:[]).includes(param.format))issue(e.key,'Incompatible formatter · '+name)
    if(param.format==='currency'&&!l.formatting?.currency)issue(e.key,'Configure currency explicitly')
    if(param.format==='unit')new Intl.NumberFormat(l.formatting?.locale,{style:'unit',unit:param.unit})
   }
   for(const [key,text] of Object.entries(e.values))if(!get(l.locales,key)||typeof text!=='string')issue(e.key,'Invalid locale or message')
   for(const row of Object.values(l.locales))if(row.enabled&&!e.values[row.id]?.trim())
    issue(e.key,'Missing translation · '+row.tag,l.missing!=='diagnostic')
  }
  for(const key of keys){
   const path=key.split('.')
   while(path.length>1){path.pop();if(keys.has(path.join('.')))issue(key,'Conflicting namespace')}
  }
  const definitions=mergeLayer(p).definitions
  for(const [owner,bindings] of Object.entries(l.bindings)){
   const d=get(definitions,owner)
   if(!d){issue(owner,'Unknown local component');continue}
   const targets=new Set(translationTargets(p,ctx,owner).map(t=>t.path))
   const facets=componentApi(d,ctx).facets
   for(const [path,b] of Object.entries(bindings)){
    const address=owner+'/'+path,e=get(l.entries,b.entry)
    if(!e||b.kind!=='translation'||!targets.has(path)){issue(address,'Invalid translation target or reference');continue}
    used.add(b.entry)
    for(const name of Object.keys(b.parameters??{}))if(!get(e.parameters,name))issue(address,'Unknown parameter · '+name)
    for(const [name,param] of Object.entries(e.parameters??{})){
     const value=get(b.parameters,name)
     if(value===undefined&&param.optional)continue
     const type=param.type==='date'?'string':param.type
     if(value&&typeof value==='object'){
      const f=get(facets,value.source)
      if(!f||(f.scalar?f.scalar!==(type==='string'?'text':type):!f.choices.length||f.choices.some(x=>typeof x!==type)))issue(address,'Invalid parameter source · '+name)
     }else if(typeof value!==type||param.type==='date'&&!Number.isFinite(Date.parse(String(value))))issue(address,'Missing or incompatible parameter · '+name)
    }
   }
  }
  for(const e of Object.values(l.entries))if(!used.has(e.id)&&!l.dynamic&&!l.retain?.includes(e.key.split('.')[0]))issue(e.key,'Unused translation',true)
  for(const a of Object.values(p.applications??{})){
   for(const s of a.scenarios)localeContext(l,s.context)
   for(const action of a.actions)if(action.locale&&action.locale!=='reset')localeContext(l,{locale:action.locale})
  }
 }catch(error){issue('localization',String(error))}
 return issues
}
export function translationResources(l:Localization,id:string,namespace?:string){
 const data:Record<string,unknown>={}
 for(const e of Object.values(l.entries)){
  if(!validKey(e.key))throw Error('Unsafe translation key')
  const path=e.key.split('.')
  if(namespace&&path[0]!==namespace||e.values[id]===undefined)continue
  let node=data
  for(const segment of path.slice(0,-1))node=(node[segment]??={}) as Record<string,unknown>
  node[path.at(-1)!]=e.values[id]
 }
 return data
}
export function localizationBuild(source:Localization,graph:Record<string,string[]>,hidden:Set<string>){
 const l=copy(source),keep=new Set<string>()
 for(const [owner,bindings] of Object.entries(l.bindings)){
  if(hidden.has(owner)){delete l.bindings[owner];continue}
  for(const [path,b] of Object.entries(bindings)){
   const target='translation/'+b.entry
   const ref=owner+'/'+path
   graph[ref]=[...graph[ref]??[],target]
   graph[owner]=[...new Set([...graph[owner]??[],ref])]
   keep.add(b.entry)
  }
 }
 for(const row of Object.values(l.locales))if(!row.enabled)delete l.locales[row.id]
 for(const e of Object.values(l.entries)){
  if(!l.dynamic&&!keep.has(e.id)&&!l.retain?.includes(e.key.split('.')[0])){delete l.entries[e.id];continue}
  delete e.description
  delete e.notes
  for(const locale of Object.keys(e.values))if(!get(l.locales,locale))delete e.values[locale]
  graph['translation/'+e.id]=Object.keys(e.values).map(id=>'locale/'+id)
 }
 return l
}
