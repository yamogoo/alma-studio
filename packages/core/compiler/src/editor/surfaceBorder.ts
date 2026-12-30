import {supportsMetaBindings} from '@alma-tokens/tokens/recipe-facets'
import {CARD_SURFACE_ROOT,controlPath,CONTROL_SURFACE_ROOT,canonicalSemanticPath,semanticAxes,SURFACE_MODEL_ROOT} from '../semanticPath';
import {extensionInputs,stateShift,intentDefinitions} from './intentPolicy';
import {offsetStep,isMetaColor} from './metaColors';
import {resolveBaseColor,isExplicitValue} from './interactiveInheritance';
import {effectiveSurfaceStateTones,colorChannels,shiftSurfaceTone,usesOpacityStateGeneration,effectiveSurfaceBorderToneOffset,type SurfaceStateToneOffsets} from './surfaceModel';
import type {ColorToken,ColorTreatment,ResolvedAlias,ThemeBuilderConfig,ThemeMode} from './domain';

/** Derive Surface borders after background overrides and prominence have resolved. */
export function deriveSurfaceBorders(config:ThemeBuilderConfig,theme:ResolvedAlias[],colors:ColorToken[]):ResolvedAlias[] {
 const revision=config.themes.revision;
 const model=config.themes.surfaceModel;if(model?.version!==3)return theme;
 const output=theme.map(token=>({...token})),byId=new Map(output.map(token=>[canonicalSemanticPath(token.exportId??token.id),token]));
 const palette=new Map(colors.map(color=>[color.name,color]));
 const configured=new Map(config.themes.aliases.map(token=>[controlPath(canonicalSemanticPath(token.id),revision),token]));
 const inputs=config.themes.statePattern.disabledSource?extensionInputs(config):config.themes;
 const states=new Map(Object.entries(inputs.stateOverrides??{}).map(([id,value])=>[controlPath(canonicalSemanticPath(id),revision),value]));
 const resolveColor=(reference:string,mode:ThemeMode,seen=new Set<string>()):ColorToken|undefined=>{
  if(palette.has(reference))return palette.get(reference);
  const id=canonicalSemanticPath(reference);if(seen.has(id))return;seen.add(id);
  const token=byId.get(id);return token?resolveColor(token[`${mode}ColorValue`]?.colorRef??token[mode],mode,seen):undefined;
 };
 const opacity=(token:ResolvedAlias,mode:ThemeMode,seen=new Set<string>()):string|undefined=>{
  const direct=token[`${mode}ColorValue`]?.opacityRef??token[`${mode}OpacityRef`]??token[`${mode}AlphaRef`];if(direct)return direct;
  if(seen.has(token.id))return;seen.add(token.id);const source=byId.get(canonicalSemanticPath(token[mode]));return source?opacity(source,mode,seen):undefined;
 };
 const statePattern=config.themes.statePattern;
 const borders=output.filter(token=>{
  const id=canonicalSemanticPath(token.exportId??token.id);
  return id.endsWith('/border')&&token.extension!=='custom'&&id.startsWith((revision?CONTROL_SURFACE_ROOT:SURFACE_MODEL_ROOT)+'/');
 });
 const controls=new Map(borders.length&&revision&&(statePattern.disabledSource==='default'||supportsMetaBindings(revision.version))
   ?intentDefinitions(config,'controlSurface').map(d=>[d.name,d]):[]);
 for(const token of borders){
  const id=canonicalSemanticPath(token.exportId??token.id);
  if(statePattern.disabledSource==='default'&&semanticAxes(id).state==='disabled')continue;
  const backgroundId=id.replace(/\/border$/,'/background');
  const background=byId.get(backgroundId);if(!background)continue;
  const seed=configured.get(id.replace(/\/state\/[^/]+/,'')),state=states.get(id);
  const axes=semanticAxes(id),treatment=axes.treatment as ColorTreatment,stateName=axes.state;
  const tones=effectiveSurfaceBorderToneOffset(model,statePattern,treatment);
  const treatmentPattern=statePattern.treatmentPatterns?.[treatment];
  const channelPatterns=treatmentPattern?treatmentPattern.channelToneOffsets:statePattern.channelToneOffsets;
  const borderOffsets=usesOpacityStateGeneration(statePattern,config.themes.transparency,treatment)?undefined:channelPatterns?.border;
  const stateOffset=stateName&&stateName!=='default'?borderOffsets?.[stateName as keyof SurfaceStateToneOffsets]:undefined;
  const defaultBackground=stateOffset!==undefined?byId.get(backgroundId.replace(/\/state\/[^/]+\//,'/state/default/')):undefined;
  for(const mode of ['light','dark']as const){
   if(token[`${mode}Origin`]==='user'||isExplicitValue(seed,mode)||isExplicitValue(state,mode))continue;
   // The state generator already shifted this channel from its own authored
   // seed. Only unbound borders should be derived again from the background.
   if(supportsMetaBindings(revision?.version)&&controls.get(axes.intent)?.bindings[mode+'.'+treatment+'.border'])continue;
   const protection=config.themes.surfaceModel?.protectedSources;
   if(protection?.[id]?.[mode]||protection?.[background.id]?.[mode]||token.prominenceDerivation?.modes[mode]?.status==='unresolved'||background.prominenceDerivation?.modes[mode]?.status==='unresolved')continue;
   const defaultSource=defaultBackground?resolveColor(defaultBackground[`${mode}ColorValue`]?.colorRef??defaultBackground[mode],mode):undefined;
   const source=defaultSource??resolveColor(background[`${mode}ColorValue`]?.colorRef??background[mode],mode);if(!source)continue;
   const family=source.name.slice(0,source.name.lastIndexOf('/')),scale=colors.filter(color=>(!color.supplemental || color.name===source.name) && color.name.startsWith(family+'/'));
   // Preserve the existing border contrast direction, including inverse surfaces.
   const direction=source.step<500?1:source.step>500?-1:mode==='light'?1:-1;
   const offset=defaultSource?stateOffset!:tones;
   const shifted=shiftSurfaceTone(scale,source.name,offset*direction,'light');
   const opacityRef=opacity(token,mode);
   token[mode]=shifted.reference;token[`${mode}Origin`]='inherited';token[`${mode}Hex`]=palette.get(shifted.reference)?.hex;
   token[`${mode}ColorValue`]=opacityRef?{colorRef:shifted.reference,opacityRef}:undefined;
   token[`${mode}OpacityRef`]=opacityRef;token[`${mode}Materialized`]=undefined;
   if(!revision||revision.prominence?.enabled)token.prominenceDerivation={version:3,source:defaultSource?defaultBackground!.id:background.id,channel:'border',modes:{...token.prominenceDerivation?.modes,[mode]:{status:shifted.status,from:source.name,to:shifted.reference,toneOffset:offset,...shifted.status==='boundary'?{reason:'Border offset clamped to the available palette boundary'}:{}}}};
  }
 }
 if(statePattern.disabledSource!=='default')return output;
 // Work on the same post-override graph as Border, after every Default has
 // its own palette, prominence and contrast adjustments. Never shift a sibling.
 const roots=revision?[CONTROL_SURFACE_ROOT,CARD_SURFACE_ROOT]:[SURFACE_MODEL_ROOT];
 const bases=inputs.surfaceBases;
 const project=<T>(entries:Record<string,T>)=>Object.fromEntries(Object.entries(entries).map(([path,value])=>[controlPath(path,revision),value]));
 const branches=revision&&bases?{...bases,branches:project(bases.branches),defaults:project(bases.defaults??{}),offsets:project(bases.offsets??{})}:bases;
 const scales=new Map<string,ColorToken[]>();
 for(const color of palette.values()){
  const family=color.name.slice(0,color.name.lastIndexOf('/'));
  if(!scales.has(family))scales.set(family,[]);
  scales.get(family)!.push(color);
 }
 for(const [id,token] of byId){
  if(!id.includes('/state/disabled/')||!roots.some(root=>id.startsWith(root+'/')))continue;
  const channel=colorChannels.find(key=>id.endsWith('/'+key));
  const anchor=id.replace('/state/disabled/','/state/default/');
  const source=byId.get(anchor);
  if(!source||!channel)continue;
  const axes=semanticAxes(id),treatment=axes.treatment as ColorTreatment;
  const card=id.startsWith(CARD_SURFACE_ROOT+'/');
  const policy=card?undefined:controls.get(axes.intent)?.pattern;
  const pattern=policy&&revision?.generation?.patterns?.[policy];
  const reverse=pattern?.direction?pattern.direction==='reverse':policy==='inverse';
  const alpha=usesOpacityStateGeneration(statePattern,inputs.transparency,treatment);
  const amount=alpha?0:stateShift(pattern,channel,'disabled',effectiveSurfaceStateTones(statePattern,inputs.transparency,channel,treatment).disabled);
  for(const mode of ['light','dark'] as const){
   const authored=states.get(id);
   if(isExplicitValue(authored,mode)||authored?.[`${mode}Origin`]==='preset'||token[`${mode}Origin`]==='user'||model.protectedSources?.[id]?.[mode])continue;
   const reference=source[`${mode}ColorValue`]?.colorRef??source[mode];
   const seen=new Set<string>();
   const base=resolveColor(reference,mode,seen);
   if(seen.has(id))throw Error('Cyclic Disabled state source '+anchor+' → '+id);
   if(!base)continue;
   const family=base.name.slice(0,base.name.lastIndexOf('/'));
   const scale=scales.get(family)!.filter(c=>!c.supplemental||c.name===base.name);
   const binding=channel==='background'&&!card?resolveBaseColor(branches,id,mode):undefined;
   const local=binding&&isMetaColor(binding.reference)?branches?.offsets?.[binding.source]?.[mode]?.disabled:undefined;
   // Local Meta shifts use ordered scale positions. Reverse intents already
   // mirrored Default, so only reverse their direction here.
   const shift=local??(reverse?-amount:amount);
   const shifted=shiftSurfaceTone(scale,base.name,shift,local!==undefined||reverse?'light':mode);
   const next=local!==undefined&&shifted.status==='boundary'
     ?offsetStep(binding!.reference,base.name,[...new Set(scale.map(c=>c.step))].sort((a,b)=>a-b),shift,id)
     :shifted.reference;
   // The existing opacity resolver owns the per-state semantic role and
   // explicit opacity. Inherit Default only when there is no such binding.
   const opacityRef=opacity(token,mode)??opacity(source,mode);
   token[mode]=next;
   token[`${mode}Hex`]=palette.get(next)?.hex;
   token[`${mode}Origin`]='inherited';
   token[`${mode}OpacityRef`]=opacityRef;
   token[`${mode}ColorValue`]=opacityRef?{colorRef:next,opacityRef}:undefined;
   token[`${mode}Materialized`]=undefined;
   token.stateSource={...token.stateSource,[mode]:anchor};
  }
 }
 return output;
}
