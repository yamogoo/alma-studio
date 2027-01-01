import type {ClassicPattern,ClassicState,ClassicChannel,ThemeScope,Choice,StateSteps} from '@alma-tokens/core-tokens/theme'
import type {ResolvedAlias,ThemeBuilderConfig} from './domain'
import {resolveColorSteps} from './colorScales'
import {fieldChannel} from './validationPattern'
import {bind} from './sparseAppearance'
import {TOKEN_INTERACTION_STATES} from '@alma-tokens/tokens/recipe-token-kinds'

const control=TOKEN_INTERACTION_STATES.filter(s=>s!=='disabled')
const field=control.filter(s=>s!=='selected')
export const signatures={control,input:field,card:control,item:control}
type Owner=keyof typeof signatures
type Rule={statePattern?:ClassicPattern}
type Row=Rule&Partial<Record<ClassicChannel,Partial<Record<ClassicState,Choice>>>>
type Scope=ReturnType<typeof scopes>[number]

export function scopes(data:ThemeScope,mode:ThemeScope|undefined,owner:Owner,intent:string,treatment:string){
 const path='archetype.'+owner
 const level=(source?:ThemeScope)=>{
  const a=source?.archetype?.[owner]
  const i=a?.[intent] as Rule&Record<string,Row>|undefined
  return [source,a,i,i?.[treatment]] as const
 }
 const common=level(data), local=level(mode)
 return ['theme',path,path+'.'+intent,path+'.'+intent+'.'+treatment].map((key,index)=>({
  key,common:common[index] as Row|undefined,local:local[index] as Row|undefined,
 }))
}

export function winningSteps(levels:Scope[],channel:ClassicChannel,kind:'tone'|'alpha',order:ClassicState[]){
 for(let n=levels.length-1;n>=0;n--){
  const {key,common,local}=levels[n]
  for(const rule of [local,common]){
   const tuple=rule?.statePattern?.[channel]?.[kind]
   if(!tuple)continue
   if(tuple.length===order.length)return tuple
   if(n)throw Error(key+'.statePattern.'+channel+'.'+kind+' expects '+order.join(', '))
  }
 }
}

export function offset(scale:readonly number[],base:string,shift:number,where:string){
 if(!shift)return base
 const slash=base.lastIndexOf('/')
 const index=scale.indexOf(Number(base.slice(slash+1)))
 const step=scale[index+shift]
 if(slash<0||index<0||step===undefined)
  throw Error(where+' cannot shift '+base+' by '+shift+' on ['+scale.join(', ')+']. Bind an explicit scale step or override this state.')
 return base.slice(0,slash+1)+step
}
export function paint(value:string){
 return value==='transparent'?'#00000000':value.replace(/\.(\d+)$/,'/$1')
}
function checkRules(scope:ThemeScope,seen:Set<string>,used:Set<StateSteps>,mode:string){
 function check(rule:Rule,path:string){
  if(rule.statePattern===undefined)return
  if(!rule.statePattern||typeof rule.statePattern!=='object'||Array.isArray(rule.statePattern))throw Error(path+'.statePattern expects channel steps')
  for(const [key,pair] of Object.entries(rule.statePattern)){
   if(!['background','border','foreground'].includes(key)||!pair||typeof pair!=='object')
    throw Error(path+'.statePattern.'+key+' expected background, foreground or border')
   for(const [kind,tuple] of Object.entries(pair)){
    const at=mode+'.'+path+'.statePattern.'+key+'.'+kind
    if(!Array.isArray(tuple)||tuple[0]!==0||!tuple.every(Number.isSafeInteger)||!['tone','alpha'].includes(kind))
      throw Error(at+' expected integer steps starting with 0')
    if(!used.has(tuple as unknown as StateSteps))throw Error(at+' has no compatible target. Check channel, state order and active surfaces.')
   }
  }
 }
 check(scope,'theme')
 for(const [owner,a] of Object.entries(scope.archetype??{})){
  check(a,owner)
  for(const [intent,i] of Object.entries(a)){
   if(intent==='statePattern')continue
   check(i as Rule,owner+'.'+intent)
   for(const [treatment,row] of Object.entries(i)){
    if(treatment==='statePattern')continue
    const at=[owner,intent,treatment].join('.')
    check(row as Rule,at)
    for(const [channel,cells] of Object.entries(row as Row)){
     if(channel==='statePattern')continue
     for(const state of Object.keys(cells)){
      const path=at+'.'+channel+'.'+state
      if(!seen.has(path))throw Error(mode+'.archetype.'+path+' unavailable. Check active intent, treatment, channel and independent states.')
     }
    }
   }
  }
 }
}

/** Visit only registered paint coordinates. Missing columns (including linked
 * states) never acquire a token just because a tuple was supplied. */
export function applySteps(config:ThemeBuilderConfig,rows:ResolvedAlias[]){
 const theme=config.themeDefinition
 if(!theme||![theme,theme.modes?.light,theme.modes?.dark].some(x=>x?.archetype||x?.statePattern))return
 if(config.themes.states.join()!==TOKEN_INTERACTION_STATES.join())
  throw Error('Incompatible state order. Review tuple mapping for '+TOKEN_INTERACTION_STATES.join(', '))
 const tones=resolveColorSteps(config.colors),alpha=config.foundations.alphaSteps
 const opacity=new Map(config.opacity.map(o=>[o.id,o.reference]))
 const byId=new Map(rows.map(r=>[r.id,r]))
 const seen=new Set<string>(),used=new Set<StateSteps>()
 for(const base of rows){
  const match=/^theme\/default\/archetypes\/(control|item|card|input)Surface\/intent\/([^/]+)\/treatment\/([^/]+)\/state\/default\/(background|foreground|border)$/.exec(base.id)
  if(!match)continue
  const owner=match[1] as Owner,channel=match[4] as ClassicChannel
  const [, ,intent,treatment]=match
  const path=[owner,intent,treatment,channel].join('.')
  const order=signatures[owner]
  const cells=order.map(state=>byId.get(base.id.replace('/default/'+channel,'/'+state+'/'+channel)))
  const complete=cells.every(Boolean)
  const assignments=config.themes.revision?.input?.assignments?.[intent]?.[treatment]
  const localField=owner==='input'&&assignments&&Object.values(assignments).some(group=>
    Object.entries(group).some(([part,binding])=>binding.source==='local'&&fieldChannel[part as keyof typeof fieldChannel]===channel))
  for(const mode of ['light','dark'] as const){
   const levels=scopes(theme,theme.modes?.[mode],owner,intent,treatment)
   const {local,common}=levels[3]
   const tone=winningSteps(levels,channel,'tone',order)
   const opacitySteps=winningSteps(levels,channel,'alpha',order)
   if(complete||localField)for(const level of levels)for(const rule of [level.common,level.local]){
    const pair=rule?.statePattern?.[channel]
    for(const tuple of [pair?.tone,pair?.alpha])if(tuple?.length===order.length)used.add(tuple)
   }
   if(!complete&&!localField&&levels[3].common?.statePattern?.[channel])
    throw Error(path+' requires independent '+order.join(', ')+' states')
   if(!common?.[channel]&&!local?.[channel]&&(!complete||(!tone&&!opacitySteps)))continue
   const explicit=(state:ClassicState)=>local?.[channel]?.[state]??common?.[channel]?.[state]
   for(const [index,state] of order.entries()){
    const row=cells[index]
    if(!row)continue
    seen.add(path+'.'+state)
    const at=mode+'.archetype.'+path+'.'+state
    const value=explicit(state)
    if(value!==undefined){
     if(typeof value!=='string'&&(!value||typeof value.color!=='string'||Object.keys(value).some(k=>k!=='color'&&k!=='alpha')))throw Error('Invalid paint '+at)
     const ref=paint(typeof value==='string'?value:value.color)
     if(!/^#[a-f0-9]{6}([a-f0-9]{2})?$/i.test(ref)&&!/^([a-z][a-z0-9-]*\/)+\d+$/.test(ref))
       throw Error(at+' invalid '+ref+'. Use role.step, transparent or a hex literal.')
     const a=typeof value==='string'?undefined:value.alpha
     if(a!==undefined&&!alpha.includes(a))throw Error(at+' invalid alpha '+a+' expected '+alpha.join(', '))
     bind(row,mode,ref,a===undefined?undefined:'opacity/'+a)
     row[`${mode}Origin`]='user'
    }else if(index&&complete&&(tone||opacitySteps)&&row[`${mode}Origin`]!=='user'&&!config.themes.revision?.relative?.[row.id]?.[mode]){
     const ref=(r:ResolvedAlias)=>r[`${mode}ColorValue`]?.colorRef??r[mode]
     const op=(r:ResolvedAlias)=>r[`${mode}ColorValue`]?.opacityRef??r[`${mode}OpacityRef`]
     const anchor=op(base)??'opacity/100'
     let anchorColor=ref(base)
     if(tone?.[index]){
      const trail=new Set<string>()
      while(byId.has(anchorColor)){
       if(trail.has(anchorColor))throw Error(at+' cyclic scale reference '+anchorColor)
       trail.add(anchorColor)
       anchorColor=ref(byId.get(anchorColor)!)
      }
     }
     const color=tone?offset(tones,anchorColor,tone[index],at+'.tone'):ref(row)
     const a=opacitySteps?offset(alpha,opacity.get(anchor)??anchor,opacitySteps[index],at+'.alpha'):op(row)
     bind(row,mode,color,a)
     if(row.stateSource){row.stateSource={...row.stateSource};delete row.stateSource[mode]}
    }
   }
  }
 }
 checkRules(theme,seen,used,'default')
 for(const mode of ['light','dark'] as const)if(theme.modes?.[mode])checkRules(theme.modes[mode],seen,used,mode)
}
