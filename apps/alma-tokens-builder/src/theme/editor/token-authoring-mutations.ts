/** UI commands write existing configuration records, never resolved values. */
import type {ResolvedAlias,ThemeBuilderConfig,ThemeMode} from './domain';
import {appearanceMapping,isExplicitValue,configuredForegroundOverride,setInteractiveValue,resetInteractiveValue,resetAppearanceMapping} from './interactive-inheritance';
import {appearancePath} from './token-architecture';
import {SURFACE_MODEL_ROOT} from '../semantic-path';
export function appearanceColorIsOverridden(config:ThemeBuilderConfig,path:string,mode:ThemeMode):boolean {
 const override=appearanceMapping(config,path,mode)??config.themes.stateOverrides?.[path];
 return isExplicitValue(override,mode)||Boolean(configuredForegroundOverride(config,path,mode));
}
export function appearanceIsOverridden(config:ThemeBuilderConfig,path:string,mode:ThemeMode):boolean {
 return appearanceColorIsOverridden(config,path,mode)||Boolean(config.themes.transparency.overrides[path]?.[mode]);
}
export function writeAppearanceReference(config:ThemeBuilderConfig,token:ResolvedAlias,mode:ThemeMode,reference:string){
 const identity=appearancePath(token);
 if(identity.startsWith(SURFACE_MODEL_ROOT+'/')){setInteractiveValue(config,identity,mode,reference,token);return}
 config.themes.componentOverrides??=[];let record=appearanceMapping(config,identity);
 if(!record){record={id:identity,label:token.label,light:token.light,dark:token.dark,lightOrigin:'auto',darkOrigin:'auto'};config.themes.componentOverrides.push(record)}
 record[mode]=reference;record[`${mode}Origin`]='user';
}
export function resetAppearanceReference(config:ThemeBuilderConfig,path:string,mode:ThemeMode,resetOpacity=true){
 if(path.startsWith(SURFACE_MODEL_ROOT+'/')){resetInteractiveValue(config,path,mode,resetOpacity);return}
 resetAppearanceMapping(config,path,mode);
 const opacity=config.themes.transparency.overrides[path];if(resetOpacity&&opacity){delete opacity[mode];if(!Object.keys(opacity).length)delete config.themes.transparency.overrides[path]}
}
