import {visualModuleLabels,type ThemeBuilderConfig} from './domain'
import {appearanceScopes,appearanceSections,assignedThemeModules,effectiveModules,moduleDependents,themeModuleIds,type AppearanceSection} from './themeModules'

export type SectionChange={add:AppearanceSection[]}|{remove:AppearanceSection}
export interface SectionEntry {id:string;name:string;detail:string}

export function reviewSections(config:ThemeBuilderConfig,id:string,change:SectionChange){
 const mode=config.axes?.appearance[id]
 if(!mode)throw Error('Unknown appearance '+id)
 const present=mode.sections??appearanceSections
 const available=appearanceSections.filter(key=>!present.includes(key))
 const entries:SectionEntry[]=[]
 if('add' in change){
  if(!change.add.length||new Set(change.add).size!==change.add.length||change.add.some(section=>!available.includes(section)))
    throw Error('Choose missing sections only.')
 }else{
  if(!present.includes(change.remove))throw Error('Section no longer exists.')
  if(change.remove==='modules'){
   const assigned=assignedThemeModules(config,id)
   const effective=effectiveModules(config,id)
   for(const key of themeModuleIds){
    const uses=moduleDependents(config,id,key)
    if(!assigned.includes(key)&&!uses.length)continue
    const name=key==='code'?'Code Colors':visualModuleLabels[key]
    const entry=effective[key]
    const info=[entry?.enabled?'Enabled':'Disabled',Object.keys(entry?.overrides??{}).length+' overrides']
    if(uses.length)info.push('Used by '+uses.map(row=>row.name).join(', '))
    entries.push({id:'modules/'+key,name,detail:info.join(' · ')})
   }
  }
  if(change.remove==='extensions'){
   const scopes=appearanceScopes(config,id)
   for(const def of scopes.definitions)entries.push({id:'extensions/'+def.id,name:def.name,detail:Object.keys(def.values).length+' overrides'})
   if(Object.keys(scopes.rootThemes).length||Object.values(scopes.instances).some(bindings=>Object.keys(bindings).length))
     entries.push({id:'scopes',name:'Theme scopes',detail:'Review root and instance assignments'})
  }
 }
 const next=appearanceSections.filter(key=>'add' in change?present.includes(key)||change.add.includes(key):present.includes(key)&&key!==change.remove)
 const signature=JSON.stringify([id,mode,change,entries])
 return {id,change,next,entries,signature}
}

/** Re-evaluate the exact reviewed scope before performing a single history mutation. */
export function applySections(config:ThemeBuilderConfig,plan:ReturnType<typeof reviewSections>){
 const current=reviewSections(config,plan.id,plan.change)
 if(current.signature!==plan.signature)throw Error('Appearance changed. Review the sections again.')
 if(current.entries.length)throw Error('Remove assignments and references before removing this section.')
 const mode=config.axes!.appearance[plan.id]
 const local=new Set(mode.localSections)
 const change=plan.change
 if('add' in change){
  for(const key of change.add)if(key!=='appearance')local.add(key)
 }else if(change.remove!=='appearance')local.delete(change.remove)
 mode.sections=current.next
 if(local.size)mode.localSections=[...local]
 else delete mode.localSections
}
