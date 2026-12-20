import {geometryModelPath} from "../semantic-path";
import type {SemanticAlias,ThemeDimensionConfig,ThemeBuilderConfig,PlatformConstraintToken,ThemeContractToken,ThemeMode} from "./domain";
import {resolveLayoutRelationships} from "./archetype-relationships";

export type AppearanceModeId=string;
export type DensityModeId="compact"|"default"|"comfortable";
export type PlatformModeId="web"|"desktop"|"mobile"|"hmi";
export interface AppearanceMode {id:AppearanceModeId;label:string;colorMode:"light"|"dark";colorOverrides:Record<string,string>;typographyOverrides?:Partial<Pick<ThemeBuilderConfig["typography"],"sansFont"|"displayFont"|"monoFont"|"baseSize"|"lineHeightMode">>}
export interface ThemeConfiguration {platform:PlatformModeId;appearance:AppearanceModeId;density:DensityModeId}
export interface ThemeAxes {selection:ThemeConfiguration;appearance:Record<string,AppearanceMode>;density:Record<DensityModeId,ThemeDimensionConfig>;platform:Record<PlatformModeId,{minTargetSize:number}>;presets:Array<{id:string;label:string;selection:ThemeConfiguration}>}
export interface ResolvedThemeAxes {context:ThemeConfiguration;aliases:SemanticAlias[];dimensions:ThemeDimensionConfig;platform:PlatformConstraintToken[];typography:ThemeBuilderConfig["typography"]}

const clone=<T>(value:T):T=>JSON.parse(JSON.stringify(value)) as T;
const FAMILY_MAX:Record<string,number>={spacing:9,sizing:8,radius:8,strokeWidth:4};
const materialFamilyMax:Record<string,number>={spacing:8,sizing:20,radius:6,strokeWidth:4};
export const remapFoundationReference=(reference:string,delta:-1|0|1,maxima:Record<string,number>=FAMILY_MAX):string=>{const match=reference.match(/^([^/]+)\/(\d+)$/);if(!match||delta===0)return reference;const family=match[1]!,slot=Number(match[2]),max=maxima[family];if(max===undefined||slot===0)return reference;return`${family}/${Math.max(1,Math.min(max,slot+delta))}`};
const remap=(source:ThemeDimensionConfig,delta:-1|0|1):ThemeDimensionConfig=>{const maxima=/"sizing\/(?:1\d|20)"/.test(JSON.stringify(source))?materialFamilyMax:/"radius\/(?:6|7|8)"/.test(JSON.stringify(source))?FAMILY_MAX:{...FAMILY_MAX,sizing:source.control.xl?.height==="sizing/9"?9:8,radius:5},shift=(value:unknown):unknown=>typeof value==="string"?remapFoundationReference(value,delta,maxima):value&&typeof value==="object"?Object.fromEntries(Object.entries(value).map(([key,nested])=>[key,shift(nested)])):value;return shift(clone(source)) as ThemeDimensionConfig};

export const CONTRAST_APPEARANCES={"light-contrast":"light","dark-contrast":"dark"} as const;
export function contrastSourceMode(appearance:string):ThemeMode|undefined {
 return Object.hasOwn(CONTRAST_APPEARANCES,appearance)?CONTRAST_APPEARANCES[appearance as keyof typeof CONTRAST_APPEARANCES]:undefined;
}
/** The derived contexts are regular appearance IDs, so older editable drafts retain their schema. */
export function withContrastAppearances(axes:ThemeAxes):ThemeAxes {
 const appearance={...axes.appearance};
 let changed=false;
 for(const [id,colorMode] of Object.entries(CONTRAST_APPEARANCES)){
  const existing=appearance[id];
  if(existing?.colorMode===colorMode)continue;
  appearance[id]=existing?{...existing,id,colorMode}:{id,label:colorMode==='light'?'Light contrast':'Dark contrast',colorOverrides:{},colorMode};
  changed=true;
 }
 return changed?{...axes,appearance}:axes;
}

export function createThemeAxes(dimensions:ThemeDimensionConfig):ThemeAxes{return withContrastAppearances({selection:{platform:"desktop",appearance:"light",density:"default"},appearance:{light:{id:"light",label:"Light",colorMode:"light",colorOverrides:{}},dark:{id:"dark",label:"Dark",colorMode:"dark",colorOverrides:{}}},density:{compact:remap(dimensions,-1),default:clone(dimensions),comfortable:remap(dimensions,1)},platform:{web:{minTargetSize:44},desktop:{minTargetSize:32},mobile:{minTargetSize:44},hmi:{minTargetSize:56}},presets:[{id:"web-light",label:"Web Light",selection:{platform:"web",appearance:"light",density:"default"}},{id:"hmi-dark",label:"HMI Dark",selection:{platform:"hmi",appearance:"dark",density:"default"}}]})}

export function resolveThemeAxes(config:ThemeBuilderConfig,axes:ThemeAxes,aliases:SemanticAlias[]):ResolvedThemeAxes{
 axes=withContrastAppearances(axes);
 const context=axes.selection,appearance=axes.appearance[context.appearance];
 if(!appearance)throw new Error(`Unknown appearance context ${context.appearance}`);
 const sourceMode=contrastSourceMode(context.appearance),base=sourceMode?axes.appearance[sourceMode]:undefined;
 const colorOverrides={...base?.colorOverrides,...appearance.colorOverrides};
 const typography={...config.typography,...base?.typographyOverrides,...appearance.typographyOverrides};
 const source=clone(axes.density[context.density]),dimensions=config.relationships?resolveLayoutRelationships(source,config.relationships,context.density):source;
 return{context,aliases:aliases.map(alias=>({...alias,[appearance.colorMode]:colorOverrides[alias.id]??alias[appearance.colorMode],[`${appearance.colorMode}Origin`]:colorOverrides[alias.id]!==undefined?"user":alias[`${appearance.colorMode}Origin`]})),dimensions,platform:[{id:"platform/interaction/minTargetSize",type:"number",value:axes.platform[context.platform].minTargetSize}],typography};
}

export function applyConfigurationPreset(axes:ThemeAxes,presetId:string):void{const preset=axes.presets.find(item=>item.id===presetId);if(preset)axes.selection={...preset.selection}}
export function densityContractTokens(tokens:ThemeContractToken[],dimensions:ThemeDimensionConfig):ThemeContractToken[]{return tokens.map(token=>{if(token.id.startsWith("component/default/archetypes/card/"))return token;const marker="component/default/archetypes/";if(!token.id.startsWith(marker))return token;const reference=geometryModelPath(token.id.slice(marker.length)).split("/").reduce<unknown>((value,key)=>value&&typeof value==="object"?(value as Record<string,unknown>)[key]:undefined,dimensions);return typeof reference==="string"?{...token,reference}:token})}
export function migrateThemeAxesDimensions(axes:ThemeAxes,fallback:ThemeDimensionConfig):void{for(const densityId of["compact","default","comfortable"]as const){const current=axes.density[densityId] as Partial<ThemeDimensionConfig>&{container?:ThemeDimensionConfig["card"]};const replacement=remap(fallback,densityId==="compact"?-1:densityId==="comfortable"?1:0);for(const key of Object.keys(replacement)as Array<keyof ThemeDimensionConfig>)if(current[key])Object.assign(replacement,{[key]:clone(current[key])});if(current.container)replacement.card=clone(current.container);axes.density[densityId]=replacement}}
