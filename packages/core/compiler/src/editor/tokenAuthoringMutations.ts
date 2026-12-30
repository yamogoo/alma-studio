import {localAppearance} from './themeAxes'
import {visualRow,visualBase,setVariantValue} from './visualStates'
import {archetypeColorPath,isClassicChannel,keyColorReference} from './keyColorReference';
import { assertBinding, tokenKind } from '@alma-tokens/tokens/recipe-token-kinds';
/** UI commands write existing configuration records, never resolved values. */
import type {ResolvedAlias,ThemeBuilderConfig,ThemeMode} from './domain';
import {appearanceMapping,isExplicitValue,configuredForegroundOverride,setInteractiveValue,resetInteractiveValue,resetAppearanceMapping} from './interactiveInheritance';
import {appearancePath} from './tokenArchitecture';
import {semanticAxes,SURFACE_MODEL_ROOT} from '../semanticPath';
export function appearanceColorIsOverridden(config:ThemeBuilderConfig,path:string,mode:ThemeMode,appearanceId?:string):boolean {
 const local=localAppearance(config,appearanceId,mode)
 if(local)return !!config.themes.revision?.appearanceBindings?.[local.id]?.[path]?.local||Object.hasOwn(local.colorOverrides,path)
 if(config.themes.revision?.version===53&&config.themes.revision.relative?.[path]?.[mode])return true
 if(visualRow(config,path)?.values?.[visualBase(path)]?.[mode])return true
 const override=appearanceMapping(config,path,mode)??config.themes.stateOverrides?.[path];
 return isExplicitValue(override,mode)||Boolean(configuredForegroundOverride(config,path,mode));
}
export function appearanceIsOverridden(config:ThemeBuilderConfig,path:string,mode:ThemeMode,appearanceId?:string):boolean {
 const local=localAppearance(config,appearanceId,mode)
 return appearanceColorIsOverridden(config,path,mode,appearanceId)||Boolean(local?local.opacityOverrides?.[path]:config.themes.transparency.overrides[path]?.[mode]);
}
export function writeAppearanceReference(config:ThemeBuilderConfig,token:ResolvedAlias,mode:ThemeMode,reference:string,appearanceId?:string){
 reference=keyColorReference(reference);
 if(token.borderDerivation)throw Error('Edit the base Border or its pattern')
 const identity=appearancePath(token);
 const local=localAppearance(config,appearanceId,mode)
 if(local){
  if(config.themes.revision?.version===53&&archetypeColorPath(identity)){
   const bindings=config.themes.revision.appearanceBindings??={}
   const patch=bindings[local.id]??={}
   const opacityRef=patch[identity]?.opacityRef
   patch[identity]={colorRef:reference,local:true,...opacityRef?{opacityRef}:{}}
  }else local.colorOverrides[token.id]=reference
  return
 }
 if(visualRow(config,identity))return setVariantValue(config,identity,mode,reference)
 const revision=config.themes.revision
 if(revision?.version===53&&archetypeColorPath(identity)&&
   (isClassicChannel(identity)||archetypeColorPath(reference)||archetypeColorPath(token[mode])||reference.startsWith('#')||
     identity.startsWith('themes/extends/')||revision.relative?.[identity]?.[mode]||(!semanticAxes(identity).state&&!appearanceMapping(config,identity)))){
   const mappings=revision.relative??={}
   const prior=mappings[identity]?.[mode]
   const opacityRef=prior?.mode==='manual'?prior.opacityRef:
     isClassicChannel(identity)?token[`${mode}ColorValue`]?.opacityRef??token[`${mode}OpacityRef`]:undefined
   ;(mappings[identity]??={})[mode]={mode:'manual',ref:reference,...opacityRef?{opacityRef}:{}}
   return
 }
 // Local palette names are resolved by the color catalog.
 if(tokenKind(reference))assertBinding(identity,reference,'color');
 if(identity.startsWith(SURFACE_MODEL_ROOT+'/')){setInteractiveValue(config,identity,mode,reference,token);return}
 config.themes.componentOverrides??=[];let record=appearanceMapping(config,identity);
 if(!record){record={id:identity,label:token.label,light:token.light,dark:token.dark,lightOrigin:'auto',darkOrigin:'auto'};if(identity.startsWith('theme/default/archetypes/'))
   ((config.themes.default??={}).bindings??=[]).push(record);
  else config.themes.componentOverrides.push(record)}
 record[mode]=reference;record[`${mode}Origin`]='user';
}
export function resetAppearanceReference(config:ThemeBuilderConfig,path:string,mode:ThemeMode,resetOpacity=true,appearanceId?:string){
 const local=localAppearance(config,appearanceId,mode)
 if(local){
  const patch=config.themes.revision?.appearanceBindings?.[local.id]
  if(patch?.[path]?.local)delete patch[path]
  delete local.colorOverrides[path]
  if(resetOpacity)delete local.opacityOverrides?.[path]
  return
 }
 if(visualRow(config,path))return setVariantValue(config,path,mode)
 const revision=config.themes.revision
 const mappings=revision?.relative
 if(revision?.version===53&&mappings?.[path]?.[mode]){
   delete mappings[path][mode]
   if(!Object.keys(mappings[path]).length)delete mappings[path]
   if(!Object.keys(mappings).length)delete revision.relative
 }else if(path.startsWith(SURFACE_MODEL_ROOT+'/')){resetInteractiveValue(config,path,mode,resetOpacity);return}
 else resetAppearanceMapping(config,path,mode);
 const opacity=config.themes.transparency.overrides[path];if(resetOpacity&&opacity){delete opacity[mode];if(!Object.keys(opacity).length)delete config.themes.transparency.overrides[path]}
}
