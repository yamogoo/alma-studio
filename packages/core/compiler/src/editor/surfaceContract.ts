import {isClassicVersion} from '@alma-tokens/tokens/recipe-facets'
import {activeTreatments,inputIntents,type SurfaceOwner} from './intentPolicy'
import {isSparseVersion,itemOnlyCardStates} from '@alma-tokens/tokens/recipe-facets'
import {componentId} from './workbench/product/contracts/model'
import {projectMaterials} from './materialAssets'
import {COLOR_TREATMENTS} from '@alma-tokens/tokens/recipe-facets'
import {materialOwners, materialParts, presets} from '@alma-tokens/tokens/materials'
import {borderContracts} from './borderPattern'
import {cardStates,canonicalTreatments,surfaceAxes,intentDefinitions,type ThemeRevision} from './intentPolicy'
import type {ThemeBuilderConfig} from './domain'
import {CARD_SURFACE_ROOT,CONTROL_SURFACE_ROOT,semanticAxes} from '../semanticPath'

export {CARD_SURFACE_ROOT}
export const activeLevels=(revision:ThemeRevision)=>revision.prominence?.enabled?['low','high'] as const:[] as const
/** The same part may bind a Card intent or the independent Item profile. */
export function componentSurface(component:string,intent?:string):SurfaceOwner|undefined{
  switch(componentId(component)){
    case 'button': case 'iconButton': case 'splitButton': case 'toggle': case 'segmentedControl':
      return 'controlSurface'
    case 'input': case 'textInput': case 'passwordInput': case 'inputGroup': case 'inputOTP':
    case 'textarea': case 'nativeSelect':
      return 'inputSurface'
    case 'item': case 'listItem':
      return !intent||intent==='item'?'itemSurface':'cardSurface'
    case 'card': case 'interactiveCard': case 'surface': case 'shape': case 'panel': case 'listGroup':
      return 'cardSurface'
  }
}
export function surfaceContracts(config:ThemeBuilderConfig){
  const revision=config.themes.revision
  if(!revision)return
  const capability=revision.prominence??{enabled:false}
  if(typeof capability.enabled!=='boolean'||!capability.enabled&&'defaultValue' in capability)
    throw Error('Inactive ControlSurface Prominence cannot have a value')
  const classic=isClassicVersion(revision.version)
  const sparse=isSparseVersion(revision.version)
  const shared={treatments:sparse?canonicalTreatments:COLOR_TREATMENTS,states:config.themes.states,
    backgroundSources:['color','gradient'],border:borderContracts(revision)}
  const intents=(owner:'cardSurface'|'controlSurface')=>intentDefinitions(config,owner).filter(row=>row.active).map(row=>row.name)
  const extensions=(owner:'cardSurface'|'controlSurface')=>config.themes.extended.archetypes?.[owner]?.length?{
    extensionPolicy:{operations:['add','override'],adjustable:['roleRef','bindings'],structure:'closed',source:'themes.extended.archetypes'},
    intentSources:intentDefinitions(config,owner).filter(d=>d.active).map(({name,id,operation,sourceId,roleRef,chain,bindings,pattern})=>
      ({name,id,operation:operation??'system',sourceId,roleRef,chain,bindings,pattern}))
  }:{}
  return {
    ...(classic?{
      inputSurface:{root:'theme/default/archetypes/inputSurface',intents:inputIntents(config).names,treatments:activeTreatments(revision,'inputSurface'),
        states:config.themes.states.filter(s=>s!=='selected'),channels:['background','border','border.contrast','foreground','foreground.placeholder','foreground.subtle']},
      itemSurface:{...shared,treatments:activeTreatments(revision,'itemSurface'),root:'theme/default/archetypes/itemSurface',intents:['item'],channels:['background','foreground','border']},
    }:{}),
    tooltip:{root:'theme/default/archetypes/tooltip',intents:['inverse'] as const,defaultIntent:'inverse' as const,
      channels:['background','foreground','border']},
    controlSurface:{...shared,...(revision.version===51?{treatments:activeTreatments(revision,'controlSurface')}:{}),...extensions('controlSurface'),root:CONTROL_SURFACE_ROOT,axes:surfaceAxes('controlSurface',revision),
      channels:classic?['background','foreground','border']:['background','foreground','border','effect'],intents:intents('controlSurface'),
      ...(sparse?{defaultIntent:'neutral',sources:Object.fromEntries(intentDefinitions(config,'controlSurface').map(d=>[d.name,d.roleRef]))}:
        {prominence:{...capability,supported:true,values:activeLevels(revision),transition:'reviewProminence',requiresChangeSet:true}})},
    cardSurface:{...shared,...(revision.version===51?{treatments:activeTreatments(revision,'cardSurface')}:{}),...extensions('cardSurface'),root:CARD_SURFACE_ROOT,axes:surfaceAxes('cardSurface',revision),
      channels:classic?['background','foreground','foreground.low','border','effect','material']:sparse?['background','foreground','border','effect','material']:['background','foreground','border'],intents:intents('cardSurface').filter(name=>!classic||name!=='item'),
      ...(sparse?{statesByIntent:Object.fromEntries(intents('cardSurface').filter(name=>!classic||name!=='item').map(name=>[name,cardStates(name,config.themes.states,revision.version)]))}:{}),
      materials:['none',...Object.keys(presets(projectMaterials(config)??{}))],
      recipes:{Card:{states:['default'],materialOwner:'Surface'},InteractiveCard:{states:config.themes.states,materialOwner:'Surface'}}}
  }
}

// These roots expose an existing recipe part. A shared archetype does not
// grant the capability to every component consuming its color tokens.
export function surfaceMaterialTarget(config:ThemeBuilderConfig, root:string, channel:string){
  if(!config.themes.revision || channel!=='background')return
  const recipe=root===CONTROL_SURFACE_ROOT?'Button':
    root===CARD_SURFACE_ROOT?surfaceContracts(config)?.cardSurface.recipes.Card.materialOwner:
    root==='theme/default/archetypes/popover'?'Popover':
    root===(isSparseVersion(config.themes.revision.version)?'theme/default/archetypes/layout/sidebar':'theme/default/archetypes/sidebar')?'Sidebar':undefined
  const owner=materialOwners.find(name=>name===recipe)
  if(owner)return {owner,part:materialParts[owner]}
}

export function validateSurfacePath(path:string,revision:ThemeRevision){
  const card=path.startsWith(CARD_SURFACE_ROOT+'/')
  if(!card&&!path.startsWith(CONTROL_SURFACE_ROOT+'/')&&!path.startsWith('theme/default/control/button/controlSurface/'))return
  const {prominence,state,treatment}=semanticAxes(path)
  if(isClassicVersion(revision.version)){
    if(!card&&/\/(foregroundLow|borderLow|borderMedium|borderHigh|borderSeparator|borderContrast|foregroundSubtle|foregroundPlaceholder)$/.test(path))
      throw Error('Unsupported ControlSurface channel '+path)
    if(card&&semanticAxes(path).intent==='item')throw Error('Use ItemSurface '+path)
  }
  if(isSparseVersion(revision.version)){
    if(treatment&&!canonicalTreatments.some(key=>key===treatment))throw Error('Unavailable treatment '+path)
    if(card&&state&&state!=='default'&&itemOnlyCardStates(revision.version)&&semanticAxes(path).intent!=='item')throw Error('Unavailable CardSurface state '+path)
  }
  const enabled=!card&&revision.prominence?.enabled
  if(prominence&&(!enabled||!['low','high'].includes(prominence))||enabled&&state&&treatment&&!prominence)
    throw Error('Incompatible Prominence reference '+path)
}
