import {geometryModelPath} from '../semantic-path';
import type {ThemeBuilderConfig,GeometryReference} from './domain';
import type {ComponentToken} from './token-architecture';
import {defaultCompositionConfig,VIEW_SIZES,type ViewSize} from './composition';
export type GeometryDensity='default'|'compact'|'comfortable';

export function viewGeometryField(identity:string):{kind:'inset'|'gap';size:ViewSize}|undefined{
 const match=identity.match(/^component\/default\/archetypes\/view\/(inset|gap)\/size\/([^/]+)$/);
 if(!match||!VIEW_SIZES.includes(match[2] as ViewSize))return;
 return {kind:match[1] as 'inset'|'gap',size:match[2] as ViewSize};
}

/** Locate an existing calibration field; unknown paths never create a property or owner. */
export function geometryCalibration(config:ThemeBuilderConfig,identity:string,density:GeometryDensity){
 const prefix='component/default/archetypes/';if(!identity.startsWith(prefix))return;
 const view=viewGeometryField(identity);
 if(view){
  const profile=config.foundations.profile??'web';
  const current=config.composition;
  const matches=!!current&&(!current.profile||current.profile===profile);
  const calibration=matches?current!.view:defaultCompositionConfig(config).view;
  return {reference:calibration[view.kind][view.size],set:(reference:string)=>{
   const composition=config.composition??=defaultCompositionConfig(config);
   if(composition.profile&&composition.profile!==profile){composition.view=defaultCompositionConfig(config).view;composition.profile=profile;}
   composition.view[view.kind][view.size]=reference;
  }};
 }
 const keys=geometryModelPath(identity.slice(prefix.length)).split('/');
 let value:unknown=keys[0]==='card'?config.components.card?.density[density]:config.axes?.density[density];
 const path=keys[0]==='card'?keys.slice(1):keys;
 for(const key of path.slice(0,-1)){if(!value||typeof value!=='object')return;value=(value as Record<string,unknown>)[key]}
 const key=path.at(-1)!;if(!value||typeof value!=='object'||!(key in value))return;
 const parent=value as Record<string,unknown>;return {reference:parent[key] as GeometryReference,set:(reference:string)=>{parent[key]=reference}};
}

export function writeGeometryReference(config:ThemeBuilderConfig,token:ComponentToken,density:GeometryDensity,reference:string){
 const override=config.components.overrides.find(record=>record.id===token.id);
 if(override){if(viewGeometryField(token.id)&&!override.density){override.reference=reference;delete override.value;}else{override.density??={};override.density[density]=reference;}override.origin='user';return}
 const calibration=geometryCalibration(config,token.id,density);if(!calibration)throw new Error('No editable calibration for '+token.id);calibration.set(reference);
}

/** A ComponentToken override is a whole record; its origin is not mode-scoped in the current schema. */
export function resetGeometryReference(config:ThemeBuilderConfig,identity:string,density:GeometryDensity,profileReference:string){
 if(config.components.overrides.some(record=>record.id===identity)){config.components.overrides=config.components.overrides.filter(record=>record.id!==identity);return}
 geometryCalibration(config,identity,density)?.set(profileReference);
}
