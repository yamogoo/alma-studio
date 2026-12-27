import {buildTheme} from './engine/theme'
import type {ThemeBuilderConfig} from './domain'
import {type ContrastResult,threshold} from './contrast'
import {channelInventory} from './namedChannels'
import {surfaceContracts,validateSurfacePath} from './surfaceContract'
import {appearancePath} from './tokenArchitecture'
import {projectMaterials} from './materialAssets'
import {materialDocument} from './materials'
import {scopeRegistry,uiThemeConfig} from './scopeColors'
import {scopeStyles} from './engine/scopeStyles'
import {selectRecipeStyles} from './recipeStyles'
import {readRegistry} from './dtcg/registry'
import {componentSheets,type ComponentCache} from './dtcg/recipeCss'
import {prepareRegistry,resolvePackage,verifyContexts,exportDiagnostics} from './dtcg/package'
import {traceDependencies,dependencyIndex,type DependencyIndex} from './dtcg/tokenClosure'
import type {Registry} from './dtcg/types'

export type ValidationProfile='live'|'core'|'product'|'production'|'release'|'transaction'
export type CheckStatus='pass'|'fail'|'blocked'|'exempt'|'notApplicable'|'notChecked'|'needsReview'
type Level='fatal'|'error'|'warning'|'info'|'advisory'
type Method='static'|'resolved'|'runtime'|'manual'
function rule(domain:string,description:string,method:Method,dependencies:string[]=[],scope='all'){
 return {version:1,domain,description,method,dependencies,scope}
}
export const validationRules={
 theme:rule('Integrity','Foundation, geometry, semantic references, palette and theme parity','resolved'),
 channels:rule('Archetypes','Unique named channels and active Surface axes','static'),
 materials:rule('Materials','Material assignments and asset presets','static'),
 nested:rule('Themes','Scope lineage, modules and nested UI themes','resolved',['theme']),
 contrast:rule('Accessibility','WCAG pairs on resolved backgrounds','resolved',['theme']),
 composition:rule('ProductDS','Composition, usage, facets, states, responsive, motion and navigation constraints','static',[],'product'),
 registry:rule('Compiler','Typed source registry and dependency closure','resolved'),
 recipes:rule('Recipes','Recipe definitions, defaults, sizes, states and emitted styles','resolved',['registry']),
 export:rule('Export','Resolve serialized DTCG against the production registry','resolved',['registry']),
 interaction:rule('Accessibility','Rendered target geometry, focus order, keyboard and motion','runtime'),
 assistive:rule('Accessibility','Reading order, alternatives and assistive technology review','manual'),
}
type Rule=keyof typeof validationRules
type Range='exhaustive'|'representative'|'partial'|'none'
interface Finding {
 id:string;rule:Rule;status:CheckStatus;severity:Level;path:string;actual:string;expected:string
 context:string;action:string;blocking:boolean;affected:string[];cause?:string
}
export interface AuditInput {
 config:ThemeBuilderConfig;profile:ValidationProfile;revision:string;coreRevision:string;scope:string
 productIssues?:{code:string;address:string;reason:string;fix?:string;warning?:boolean}[]
 evidence?:Partial<Record<'interaction'|'assistive',{status:'pass'|'fail'|'needsReview';reference:string;scope:string;revision:string;coreRevision:string}>>
}
export interface MatrixCheck extends ContrastResult {consumers?:string[];appearance:string;scopeId:string}
export function requiredContrastIssue(pair:Pick<ContrastResult,'status'|'required'>){
 return !!pair.required && (pair.status==='fail'||pair.status==='unchecked')
}
export function textContrastMinimum(px:number,weight:number,level:'AA'|'AAA'){
 if(!Number.isFinite(px)||px<=0||!Number.isFinite(weight)||weight<=0)throw Error('Missing effective typography')
 return threshold(px>=24||weight>=700&&px>=14*96/72?'largeText':'text',level)
}
export function targetSizeStatus(width:number,height:number,policy:'AA'|'AAA',exception?:string):CheckStatus{
 if(![width,height].every(n=>Number.isFinite(n)&&n>0))return 'notChecked'
 if(Math.min(width,height)>=(policy==='AA'?24:44))return 'pass'
 return exception?.trim()?'needsReview':'fail'
}
export interface ValidationCache {key?:string;index?:DependencyIndex;styles?:ComponentCache}
export function validateSystem(input:AuditInput,project?:(source:Registry)=>Registry,cache?:ValidationCache){
 const {scope,revision,coreRevision,profile}=input
 const release=profile==='release',product=scope!=='core'
 const config=structuredClone(input.config)
 const findings:Finding[]=[],matrix:MatrixCheck[]=[]
 const coverage:Partial<Record<Rule,{range:Range;checked:number;status:CheckStatus}>>={}
 const recipes:{id:string;samples:number;states:string[];sizes:string[];replayed:boolean}[]=[]
 const gate=release||profile==='production'||profile==='transaction'
 const key=JSON.stringify([scope,revision,coreRevision,profile,config.platform])
 if(cache&&cache.key!==key)Object.assign(cache,{key,index:undefined,styles:new Map()})
 function add(id:Rule,path:string,actual:string,status:CheckStatus='fail',severity:Level='error',
   context='',action='Inspect source',affected:string[]=[],cause?:string,identity=path,required=true){
  const blocking=required&&['fail','blocked','needsReview','notChecked'].includes(status)&&
   (severity==='fatal'||severity==='error'||release&&status!=='fail')
  findings.push({id:JSON.stringify([id,identity,context]),rule:id,status,severity,path,context,actual,
   expected:validationRules[id].description,action,affected,cause,blocking})
 }
 function run(id:Rule,fn:()=>number,range:Range='exhaustive',applicable=true){
  const start=findings.length
  const dep=validationRules[id].dependencies.find(d=>findings.some(f=>f.rule===d&&(f.severity==='fatal'||f.status==='blocked'||d==='registry'&&f.blocking)))
  let checked=0
  if(!applicable){coverage[id]={range:'none',checked,status:'notApplicable'};return}
  if(dep)add(id,id,'Prerequisite failed','blocked','error','','Repair '+dep,[],dep)
  else try{checked=fn()}catch(error){
   for(const d of exportDiagnostics(error))add(id,d.path??d.id,d.message,'fail','fatal','',d.correction,[],undefined,d.code+'/'+d.id)
  }
  const entries=findings.slice(start)
  const status=(['fail','blocked','notChecked','needsReview'] as const).find(s=>entries.some(f=>f.status===s))??(checked?'pass':'notApplicable')
  coverage[id]={checked,range:checked?range:'none',status}
 }
 function observe(scopeId:string,mode?:string){
  return (appearance:string,checks:ContrastResult[])=>{
   if(mode&&mode!==appearance)return
   for(const check of checks)matrix.push({...check,appearance,scopeId,...(check.ratio===null?{effective:undefined,apca:undefined}:{})})
  }
 }
 let result:ReturnType<typeof buildTheme>|undefined
 function issues(data:ReturnType<typeof buildTheme>,context:string){
  for(const issue of data.issues)if(!issue.id.startsWith('wcag-'))
   add(context?'nested':'theme',issue.path??issue.id,issue.message,issue.severity==='error'?'fail':'needsReview',issue.severity,context,'Inspect source',[],undefined,issue.id,issue.severity==='error')
 }
 run('theme',()=>{
  result=buildTheme(config,'light',observe('root'))
  issues(result,'')
  return result.generated.canonicalTheme.length+result.generated.foundations.length
 })
 run('channels',()=>{
  const channels=channelInventory(config)
  if(config.themes.revision){
   surfaceContracts(config)
   for(const token of result?.generated.canonicalTheme??[])validateSurfacePath(appearancePath(token),config.themes.revision)
  }
  return Object.keys(channels).length+(result?.generated.canonicalTheme.length??0)
 })
 run('materials',()=>{
  const materials=projectMaterials(config)
  if(!materials)return 0
  materialDocument(materials)
  return 1
 })
 run('nested',()=>{
  if(config.themes.default?.scopes?.definitions.length)scopeStyles(config)
  const {colors,colorRoles}=result!.generated
  const registry=scopeRegistry(config,[...colors,...colorRoles])
  for(const def of registry.definitions){
   registry.lineage(def)
   if(def.domain!=='ui'||['light','dark'].includes(def.id))continue
   const {draft,mode}=uiThemeConfig(config,registry,def)
   issues(buildTheme(draft,mode,observe(def.id,mode)),def.id)
  }
  return registry.definitions.length
 },'partial',profile!=='live')
 run('contrast',()=>{
  if(!matrix.length)add('contrast','pairs','No resolved checks','notChecked')
  for(const pair of matrix){
   if(pair.status==='pass'||pair.status==='exempt')continue
   const required=release||requiredContrastIssue(pair)
   add('contrast',pair.foreground,pair.reason??pair.ratio+' / '+pair.minimum,
    pair.status==='unchecked'?'notChecked':'fail',required?'error':'warning',JSON.stringify([pair.scopeId,pair.appearance]),
    'Inspect foreground and backdrop',[pair.background],undefined,pair.id,required)
  }
  return matrix.length
 },'partial')
 run('composition',()=>{
  if(!product||!coreRevision||!input.productIssues)add('composition',scope,'Pinned contract or production manifest unavailable','notChecked')
  for(const issue of input.productIssues??[])add('composition',issue.address,issue.reason,issue.warning?'needsReview':'fail',
   issue.warning?'warning':'error','',issue.fix,[],undefined,issue.code+'/'+issue.address,!issue.warning)
  return input.productIssues?1:0
 },'partial',product||profile==='product')
 let registry:Registry|undefined
 const options={prefix:'alma'}
 run('registry',()=>{
  const source=readRegistry(config)
  if(product&&!project)throw Error('Product projection required')
  registry=project?project(source):source
  const index=dependencyIndex(registry.tokens,cache?.index)
  if(cache)cache.index=index
  for(const [target] of index.reverse)if(!index.forward.has(target)){
   const consumers=traceDependencies(new Set([target]),id=>index.reverse.get(id)??[])
   consumers.delete(target)
   add('registry',target,'Missing dependency','fail','error','','Restore the referenced token',[...consumers])
  }
  const seen=new Set<string>()
  for(const d of registry.diagnostics){
   if(d.code==='source-validation'&&d.severity!=='error'&&/^Contrast (not checked|[0-9])/.test(d.message))continue
   const identity=JSON.stringify([d.code,d.id,d.path,d.message])
   if(seen.has(identity))continue
   seen.add(identity)
   add('registry',d.path??d.id,d.message,d.severity==='error'?'fail':'needsReview',
   d.severity,'',d.correction,[],undefined,identity,d.severity==='error')
  }
  return registry.tokens.length
 },'exhaustive',profile!=='live')
 run('recipes',()=>{
  if(!registry!.componentRecipes?.length&& !product)throw Error('Missing component registry')
  // Consumers come from the selected recipe registry, including revisions
  // whose components inherit a shared pair without a component-local token.
  const consumers=new Map<string,Set<string>>()
  for(const recipe of registry!.componentRecipes??[])for(const path of recipe.tokenRefs.appearance){
   const group=consumers.get(path)??new Set<string>()
   group.add(recipe.id)
   consumers.set(path,group)
  }
  for(const row of matrix)row.consumers=[...consumers.get(row.foreground)??[]]
  const sheets=componentSheets(registry!,options,cache?.styles)
  const replay=release?componentSheets(registry!,options):undefined
  for(const recipe of registry!.componentRecipes??[]){
   const styles=recipe.styles
   if(!styles){add('recipes',recipe.id,'Missing portable style declaration','notChecked');continue}
   const states=Object.keys(styles.states),sizes=Object.keys(styles.size)
   const cases=[selectRecipeStyles(styles),...sizes.map(size=>selectRecipeStyles(styles,{size})),
    ...states.map(state=>selectRecipeStyles(styles,{},[state]))]
   const sheet=sheets.find(s=>s.id===recipe.id)
   if(!sheet?.css.trim()||/\b(?:NaN|Infinity|undefined)\b/.test(sheet.css+sheet.overrides)||
     cases.some(value=>JSON.stringify(value,(_,v)=>{if(typeof v==='number'&&!Number.isFinite(v))throw Error(recipe.id+' non-finite output');return v})==='{}'))
    add('recipes',recipe.id,'Invalid or empty output')
   if(replay&&JSON.stringify(sheet)!==JSON.stringify(replay.find(s=>s.id===recipe.id)))add('recipes',recipe.id,'Unstable output')
   recipes.push({id:recipe.id,samples:cases.length,sizes,states,replayed:!!replay})
  }
  return recipes.reduce((n,r)=>n+r.samples,0)
 },'representative',profile!=='live')
 run('export',()=>{
  const pkg=prepareRegistry(registry!,options)
  resolvePackage(pkg,{},'resolve')
  return release?verifyContexts(pkg).tokenComparisons:1
 },release?'exhaustive':'representative',profile!=='live')
 for(const id of ['interaction','assistive'] as const)run(id,()=>{
  const proof=input.evidence?.[id]
  if(!proof?.reference?.trim()||!['pass','fail','needsReview'].includes(proof.status)||proof.scope!==scope||proof.revision!==revision||proof.coreRevision!==coreRevision||revision==='working')
   add(id,id,'No matching evidence','notChecked',release?'error':'info','','Collect evidence',[],undefined,id,release)
  else add(id,id,proof.reference,proof.status,proof.status==='pass'?'info':'error')
  return proof?.reference&&revision!=='working'?1:0
 },'partial')
 const counts={pass:0,fail:0,unchecked:0,exempt:0}
 for(const row of matrix)counts[row.status]++
 const blockers=findings.filter(f=>f.blocking)
 return {version:1,profile,scope,revision,coreRevision,coverage,findings,recipes,matrix,counts,
  gate:!gate?'preview':blockers.length?'blocked':'pass',blockers:blockers.length}
}

export type SystemReport=ReturnType<typeof validateSystem>
export function compareValidation(before:SystemReport,after:SystemReport){
 if(before.profile!==after.profile||before.scope!==after.scope||before.version!==after.version)throw Error('Incompatible validation reports')
 const old=new Map(before.findings.map(f=>[f.id,f])),next=new Map(after.findings.map(f=>[f.id,f]))
 return {added:after.findings.filter(f=>!old.has(f.id)),existing:after.findings.filter(f=>old.has(f.id)),
  resolved:before.findings.filter(f=>!next.has(f.id)&&after.coverage[f.rule]?.status==='pass'),
  changed:after.findings.filter(f=>{const prior=old.get(f.id);return prior&&(f.status!==prior.status||f.severity!==prior.severity)}),
  blocked:after.findings.filter(f=>f.blocking&&!old.get(f.id)?.blocking),
  coverage:Object.keys(validationRules).filter(id=>JSON.stringify(before.coverage[id as Rule])!==JSON.stringify(after.coverage[id as Rule]))}
}
