import {rgbToOklch} from "./domain";
import {appearanceReference,canonicalSemanticPath,relationshipModelPath,semanticAxes,SURFACE_MODEL_ROOT} from "../semantic-path";
import type {ColorToken,FoundationToken,ResolvedAlias,ThemeBuilderConfig,ThemeMode,ValidationIssue} from "./domain";
import {appearancePath,canonicalTokenPath,CONCRETE_COMPONENTS,concreteAppearanceSlots} from "./token-architecture";

export const CONTRAST_CONTRACT_VERSION=1;
export const FOREGROUND_PAIRING_VERSION=2;
export type ContrastLevel="AA"|"AAA";
export type StrictContrastMode="off"|ContrastLevel;
export type ContrastKind="text"|"largeText"|"nonText";
export interface ContrastPair {id:string;foreground:string;background:string;backdrop?:string;kind:ContrastKind;inactive?:boolean;required?:boolean}
export interface ContrastConfig {pairs:ContrastPair[];backdrops:Record<string,string>}
export interface ContrastResult extends ContrastPair {mode:ThemeMode;minimum:number;ratio:number|null;status:"pass"|"fail"|"unchecked"|"exempt";reason?:string}
export interface ContrastGraph {theme:ResolvedAlias[];colors:ColorToken[];foundations:FoundationToken[];opacity:ThemeBuilderConfig["opacity"]}
const root="theme/default/archetypes/";
export const contrastPath=(path:string)=>appearanceReference(canonicalTokenPath(path));
/** Legacy drafts enabled AA via a boolean. Explicit modes take precedence. */
export function getStrictContrastMode(themes:Pick<ThemeBuilderConfig["themes"],"strictContrast"|"enforceWcagAA">):StrictContrastMode {
  return themes.strictContrast??(themes.enforceWcagAA?"AA":"off");
}
export function contrastLevelFor(mode:StrictContrastMode):ContrastLevel {return mode==="AAA"?"AAA":"AA";}
const threshold=(kind:ContrastKind,level:ContrastLevel)=>kind==="nonText"?3:kind==="largeText"?(level==="AAA"?4.5:3):(level==="AAA"?7:4.5);
const surfaces=["canvas/background","page/background","sidebar/mode/default/background","view/primary/background","view/secondary/background","panel/background","modal/background","popover/default/background",...(["neutral","accent","info"] as const).map(tone=>`card/${tone}/subtle/background`)];

/** Relationships declared by Alma. Custom/product ownership requires explicit declarations. */
export function contrastRegistry(theme:ResolvedAlias[],custom?:ContrastConfig){
  const tokens=new Map(theme.map(token=>[appearancePath(token),token])),pairs:ContrastPair[]=[],backdrops:Record<string,string>={};
  const add=(foreground:string,background:string,kind:ContrastKind,inactive=false)=>pairs.push({id:`${foreground}|${background}|${kind}`,foreground,background,kind,inactive});
  for(const path of tokens.keys())if(path.startsWith(root)||path.startsWith(SURFACE_MODEL_ROOT+'/')){
    const local=relationshipModelPath(path).slice(path.startsWith(SURFACE_MODEL_ROOT+'/')?'theme/default/models/'.length:root.length),owner=local.split("/")[0];
    if(local.endsWith("/background")||local.includes("/background/")){
      if(["page","sidebar","view","panel","card","modal","popover","tooltip","message","surface","track","thumb","indicator","highlight"].includes(owner))backdrops[path]=contrastPath(owner==="page"||owner==="sidebar"?"canvas/background":owner==="popover"?"card/neutral/subtle/background":"page/background");
    }
    if(owner==="text"||local==="icon/foreground"){for(const surface of local.startsWith("text/inverse/")?["popover/inverse/background","tooltip/background"]:surfaces)if(tokens.has(contrastPath(surface)))add(path,contrastPath(surface),owner==="text"?"text":"nonText",/(^|\/)disabled(\/|$)/.test(local));}
    else if(owner==="code"&&local!=="code/surface/background"&&/\/(foreground|keyword|function|variable|property|string|number|boolean|operator|comment|punctuation|tag|attribute|type)$/.test(local))add(path,contrastPath("code/surface/background"),"text");
    else if(["surface","card","message","popover","modal","tooltip","highlight","indicator"].includes(owner)&&/\/(foreground|icon)(\/[^/]+)?$/.test(local)){
      const channel=local.includes("/foreground")?"foreground":"icon",background=contrastPath(relationshipModelPath(path).replace(new RegExp(`/${channel}(?=/|$)`),"/background"));
      if(tokens.has(background))add(path,background,channel==="icon"||owner==="indicator"?"nonText":"text",local.endsWith("/disabled"));
    }
    if(local==="accessibility/focusRing/border"||local==="accessibility/focus-ring/border")for(const surface of ["canvas/background","page/background","sidebar/mode/default/background"])if(tokens.has(contrastPath(surface)))add(path,contrastPath(surface),"nonText");
  }
  for(const token of theme)if(token.extension==="code"&&!/\/(background|border|selection)$/.test(token.id)){
    const background=theme.find(item=>item.id==="code/surface/background");
    if(background)add(appearancePath(token),appearancePath(background),"text");
  }
  for(const token of theme)if(token.id==="code/surface/background")backdrops[appearancePath(token)]=contrastPath("page/background");
  for(const token of theme)if(token.extension==="material"&&/\/foreground\/[^/]+$/.test(token.id)){
    const background=theme.find(item=>item.id===token.id.replace("/foreground/","/background/"));if(background)add(appearancePath(token),appearancePath(background),"text",token.id.endsWith("/disabled"));
  }
  const base=[...pairs];
  for(const component of CONCRETE_COMPONENTS){
    const prefix=`theme/default/${component.category}/${component.id}/`,bindings=new Map(concreteAppearanceSlots(component.id).map(binding=>[canonicalSemanticPath(prefix+binding.slot),binding]));
    for(const [path,token]of tokens){if(!path.startsWith(prefix))continue;
    const suffix=path.slice(prefix.length),archetype=component.appearanceOwners.length===1?`${component.appearanceOwners[0]}/${suffix}`:suffix,source=tokens.has(contrastPath(archetype))?contrastPath(archetype):token.light===token.dark&&token.light.startsWith(root)?token.light:contrastPath(archetype);
    const binding=bindings.get(path);
    if(binding?.backgroundSlot){
      const background=canonicalSemanticPath(prefix+binding.backgroundSlot),kind=binding.contrastKind??"text";
      if(tokens.has(background))add(path,background,kind,/\/state\/disabled\//.test(path));
    }
    for(const pair of base.filter(pair=>!binding?.backgroundSlot&&pair.foreground===source)){
      const backgroundSource=pair.background.slice(pair.background.startsWith(SURFACE_MODEL_ROOT+'/')?'theme/default/models/'.length:root.length),owner=backgroundSource.split("/")[0],local=component.appearanceOwners.length===1?backgroundSource.slice(owner.length+1):backgroundSource,candidate=prefix+local,background=tokens.has(candidate)?candidate:pair.background;
      pairs.push({...pair,id:`${path}|${background}|${pair.kind}`,foreground:path,background});
      if(backdrops[pair.background])backdrops[background]=backdrops[pair.background];
    }
    // Transparent relational backgrounds preserve their declared archetype context.
    for(const mode of ["light","dark"] as const)if(backdrops[token[mode]])backdrops[path]=backdrops[token[mode]];
  }
  }
  for(const pair of custom?.pairs??[])pairs.push({...pair,foreground:contrastPath(pair.foreground),background:contrastPath(pair.background),backdrop:pair.backdrop?contrastPath(pair.backdrop):undefined});
  for(const [path,parent]of Object.entries(custom?.backdrops??{}))backdrops[contrastPath(path)]=contrastPath(parent);
  return{version:CONTRAST_CONTRACT_VERSION,pairs,backdrops};
}

type RGBA={r:number;g:number;b:number;a:number};
const parse=(hex:string):RGBA|undefined=>{if(!/^#[\da-f]{6}([\da-f]{2})?$/i.test(hex))return;return{r:parseInt(hex.slice(1,3),16)/255,g:parseInt(hex.slice(3,5),16)/255,b:parseInt(hex.slice(5,7),16)/255,a:hex.length===9?parseInt(hex.slice(7),16)/255:1}};
const over=(front:RGBA,back:RGBA):RGBA=>({r:front.r*front.a+back.r*(1-front.a),g:front.g*front.a+back.g*(1-front.a),b:front.b*front.a+back.b*(1-front.a),a:1});
const luminance=(color:RGBA)=>{const linear=(c:number)=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;return .2126*linear(color.r)+.7152*linear(color.g)+.0722*linear(color.b)};

export function evaluateContrast(graph:ContrastGraph,custom?:ContrastConfig,level:ContrastLevel="AA"):ContrastResult[]{
  return evaluateRegistered(graph,contrastRegistry(graph.theme,custom),level);
}

function evaluateRegistered(graph:ContrastGraph,registry:ReturnType<typeof contrastRegistry>,level:ContrastLevel,selection?:Set<string>):ContrastResult[]{
  return createContrastEvaluator(graph,registry,level)(selection);
}

function createContrastEvaluator(graph:ContrastGraph,registry:ReturnType<typeof contrastRegistry>,level:ContrastLevel="AA"){
  let replacement: {path:string;mode:ThemeMode;value:string}|undefined;
  const tokens=new Map(graph.theme.map(token=>[appearancePath(token),token])),colors=new Map(graph.colors.map(color=>[color.name,color.hex])),numeric=new Map(graph.foundations.map(token=>[token.name,token.value])),opacity=new Map(graph.opacity.map(token=>[token.id,token.reference]));
  const color=(path:string,mode:ThemeMode,seen=new Set<string>()):RGBA|undefined=>{
    if(seen.has(path))return;const next=new Set(seen);next.add(path);
    const literal=parse(path)||parse(colors.get(path)??"");if(literal)return literal;
    const token=tokens.get(path)??tokens.get(contrastPath(path));if(!token)return;
    const composition=token[`${mode}ColorValue`],reference=replacement?.path===path&&replacement.mode===mode?replacement.value:composition?.colorRef??token[mode],value=color(reference,mode,next);if(!value)return;
    const opacityRef=composition?.opacityRef??token[`${mode}OpacityRef`];
    const alpha=opacityRef?numeric.get(opacity.get(opacityRef)??opacityRef):reference.startsWith("theme/")?1:token[`${mode}Alpha`]??1;
    return alpha!==undefined&&Number.isFinite(alpha)&&alpha>=0&&alpha<=1?{...value,a:value.a*alpha}:undefined;
  };
  const surface=(path:string,mode:ThemeMode,parentOverride?:string,seen=new Set<string>()):RGBA|undefined=>{
    if(seen.has(path))return;const next=new Set(seen);next.add(path);
    const token=tokens.get(path);if(token&&!token[`${mode}ColorValue`]&&!token[`${mode}OpacityRef`]&&token[mode].startsWith("theme/"))return surface(token[mode],mode,parentOverride,next);
    const value=color(path,mode);if(!value)return;if(value.a===1)return value;
    const parent=parentOverride??registry.backdrops[path];if(!parent)return;const background=surface(parent,mode,undefined,next);return background?over(value,background):undefined;
  };
  const entries=registry.pairs.flatMap(pair=>(["light","dark"] as const).map(mode=>({pair,mode})));
  const byKey=new Map<string,typeof entries>();
  for(const entry of entries){const key=`${entry.pair.id}|${entry.mode}`,items=byKey.get(key)??[];items.push(entry);byKey.set(key,items);}
  const evaluate=(selection?:Set<string>,override?:typeof replacement):ContrastResult[]=>{
    replacement=override;
    const selected=selection?[...selection].flatMap(key=>byKey.get(key)??[]):entries;
    return selected.map(({pair,mode})=>{
    const minimum=threshold(pair.kind,level),base={...pair,mode,minimum,ratio:null};
    if(!["text","largeText","nonText"].includes(pair.kind))return{...base,status:"unchecked" as const,reason:"Unknown contrast requirement"};
    if(pair.inactive||pair.required===false)return{...base,status:"exempt" as const,reason:pair.inactive?"Inactive UI":"No contrast requirement declared"};
    const background=surface(pair.background,mode,pair.backdrop),foreground=color(pair.foreground,mode);
    if(!background||!foreground)return{...base,status:"unchecked" as const,reason:!background?"Background or its underlay is unresolved":"Foreground or opacity is unresolved"};
    const a=luminance(over(foreground,background)),b=luminance(background),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    return{...base,ratio,status:ratio>=minimum?"pass" as const:"fail" as const};
    });
  };
  return Object.assign(evaluate,{color,surface});
}

/** Diagnostic export uses the very same foreground and compositing evaluator as WCAG validation. */
export function contrastReport(graph:ContrastGraph,custom?:ContrastConfig,level:ContrastLevel="AA"){
  const registry=contrastRegistry(graph.theme,custom),evaluate=createContrastEvaluator(graph,registry,level);
  return evaluate().map(result=>({
    tokenPath:result.foreground,theme:result.mode,surfaceContext:result.backdrop??registry.backdrops[result.background]??result.background,
    foregroundPath:result.foreground,backgroundPath:result.background,kind:result.kind,
    foreground:evaluate.color(result.foreground,result.mode)??null,
    background:evaluate.color(result.background,result.mode)??null,
    compositedBackground:evaluate.surface(result.background,result.mode,result.backdrop)??null,
    contrastRatio:result.ratio,requiredRatio:result.minimum,status:result.status,reason:result.reason,
  }));
}

export function contrastIssues(results:ContrastResult[]):ValidationIssue[]{return results.filter(result=>result.status==="fail"||result.status==="unchecked").map(result=>({id:`wcag-${result.id}-${result.mode}`,severity:"warning",path:`${result.foreground}/${result.mode}`,message:result.status==="unchecked"?`Contrast not checked against ${result.background}: ${result.reason}`:`Contrast ${result.ratio!.toFixed(2)}:1 against ${result.background} is below ${result.minimum}:1 (${result.kind})`}))}

/** One resolver for generated defaults, recommendations and strict enforcement.
 * Candidates use the same evaluator, alpha and declared underlays as validation.
 * Only foreground dependencies are editable; unknown contexts remain visible.
 */
export function findContrastCorrections(graph:ContrastGraph,custom:ContrastConfig|undefined,editable:string[],modes:readonly ThemeMode[]=["light","dark"],level:ContrastLevel="AA"):Array<{id:string;mode:ThemeMode;value:string}>{
  graph={...graph,theme:graph.theme.map(token=>({...token}))};
  const registry=contrastRegistry(graph.theme,custom),updates:Array<{id:string;mode:ThemeMode;value:string}>=[],tokens=new Map(graph.theme.map(token=>[appearancePath(token),token]));
  const evaluate=createContrastEvaluator(graph,registry,level);
  const prominenceCache={light:new Map<string,string|undefined>(),dark:new Map<string,string|undefined>()};
  const prominence=(path:string,mode:ThemeMode,seen=new Set<string>()):string|undefined=>{
    if(prominenceCache[mode].has(path))return prominenceCache[mode].get(path);
    if(seen.has(path))return;seen.add(path);
    const token=tokens.get(path),level=semanticAxes(path).prominence??(token?prominence(token[`${mode}ColorValue`]?.colorRef??token[mode],mode,seen):undefined);
    prominenceCache[mode].set(path,level);return level;
  };
  for(const id of editable){
    const path=contrastPath(id),token=tokens.get(path);if(!token)continue;
    const depends=(source:string,target:string,mode:ThemeMode,seen=new Set<string>()):boolean=>{if(source===target)return true;if(seen.has(source))return false;seen.add(source);const item=tokens.get(source);return Boolean(item&&depends(item[`${mode}ColorValue`]?.colorRef??item[mode],target,mode,seen))};
    const primitive=(reference:string,mode:ThemeMode,seen=new Set<string>()):string=>{if(seen.has(reference))return reference;seen.add(reference);const item=tokens.get(reference);return item?primitive(item[`${mode}ColorValue`]?.colorRef??item[mode],mode,seen):reference};
    for(const mode of modes){
      // Each prominence repairs its own declared context. A consumer without an
      // explicit axis follows its Surface alias, rather than constraining Low
      // with a different prominence's background.
      const level=prominence(path,mode);
      const foregroundSelection=new Set(registry.pairs.filter(pair=>{const other=prominence(pair.foreground,mode);return(!level||!other||level===other)&&depends(pair.foreground,path,mode)}).map(pair=>`${pair.id}|${mode}`));
      if(!foregroundSelection.size)continue;
      const affected=evaluate(foregroundSelection).filter(result=>result.status!=="exempt");
      // Never change a shared background to repair an unrelated foreground.
      if(!affected.length||affected.some(result=>result.status==="unchecked")||registry.pairs.some(pair=>depends(pair.background,path,mode)))continue;
      const current=token[`${mode}ColorValue`]?.colorRef??token[mode];
      if(!affected.some(result=>result.status==="fail"))continue;
      const family=(reference:string)=>reference.slice(0,reference.lastIndexOf("/"));
      const intended=primitive(current,mode),intendedColor=parse(graph.colors.find(color=>color.name===intended)?.hex??intended);
      const preferredFamily=family(intended),selection=new Set(affected.map(pair=>`${pair.id}|${mode}`));
      // Keep candidates at the authored reference layer; never bypass theme or role ownership.
      const sourceColor=graph.colors.find(color=>color.name===current);
      const candidates:ColorToken[]=current.startsWith("theme/")
        ? [...tokens].filter(([name])=>name!==path&&name.startsWith(current.split("/").slice(0,3).join("/")+"/")&&name.endsWith("/"+current.split("/").at(-1))&&!depends(name,path,mode)).flatMap(([name])=>{
            const source=primitive(name,mode),color=graph.colors.find(color=>color.name===source),hex=color?.hex??source;
            return parse(hex)?[{id:name,name,hex,step:color?.step??0}]:[];
          })
        : [...new Map(graph.colors.filter(color=>Boolean("sourceRef" in color)===Boolean(sourceColor&&"sourceRef" in sourceColor)).map(color=>[color.name,color])).values()];
      const perceptual=(color:RGBA)=>{const value=rgbToOklch({r:color.r*255,g:color.g*255,b:color.b*255});return [value.l,value.c*Math.cos(value.h),value.c*Math.sin(value.h)]};
      const intendedLab=intendedColor?perceptual(intendedColor):undefined;
      const intendedStep=graph.colors.find(color=>color.name===intended)?.step;
      const tier=(candidate:ColorToken)=>{const candidateFamily=family(primitive(candidate.name,mode));return candidateFamily===preferredFamily?0:candidateFamily==="neutral"?1:2};
      let viable:Array<{candidate:ColorToken;familyRank:number;distance:number;stepDistance:number}>=[];
      for(const familyTier of [0,1,2]){
      viable=candidates.filter(candidate=>tier(candidate)===familyTier).flatMap(candidate=>{
        const checked=evaluate(selection,{path,mode,value:candidate.name});
        if(!checked.length||checked.some(result=>result.status!=="pass"))return [];
        const value=parse(candidate.hex);if(!value)return [];
        const candidateFamily=family(primitive(candidate.name,mode)),lab=perceptual(value);
        const distance=intendedLab?Math.hypot(...lab.map((channel,index)=>channel-intendedLab[index])):0;
        const familyRank=candidateFamily===preferredFamily?0:candidateFamily==="neutral"?1:2;
        return [{candidate,familyRank,distance,stepDistance:intendedStep===undefined?0:Math.abs(candidate.step-intendedStep)}];
      }).sort((a,b)=>a.familyRank-b.familyRank||a.distance-b.distance||a.stepDistance-b.stepDistance||a.candidate.name.localeCompare(b.candidate.name));
      if(viable.length)break;
      }
      const chosen=viable[0]?.candidate;if(!chosen||chosen.name===current)continue;
      updates.push({id,mode,value:chosen.name});
      token[mode]=chosen.name;if(token[`${mode}ColorValue`])token[`${mode}ColorValue`]={...token[`${mode}ColorValue`]!,colorRef:chosen.name};
    }
  }
  return updates;
}

const foregroundCache=new Map<string,ResolvedAlias[]>();
export interface SurfaceContrastRepair {id:string;mode:ThemeMode;value:string;previous:string}

/** Explicit authoring command. Unlike strict foreground pairing, this may change
 * the failing Surface's own background. Shared Page/custom backgrounds are never candidates. */
export function findSurfaceContrastRepairs(graph:ContrastGraph,custom?:ContrastConfig,level:ContrastLevel="AA"):SurfaceContrastRepair[]{
 const before=evaluateContrast(graph,custom,level),changes:SurfaceContrastRepair[]=[];
 let theme=copyTheme(graph.theme);
 const apply=(updates:Array<{id:string;mode:ThemeMode;value:string}>)=>applyForegroundUpdates(theme,updates,graph.colors);
 for(const failure of before.filter(pair=>pair.status==='fail'&&pair.foreground.startsWith(SURFACE_MODEL_ROOT+'/'))){
  const current=evaluateContrast({...graph,theme},custom,level).find(pair=>pair.id===failure.id&&pair.mode===failure.mode);if(current?.status!=='fail')continue;
  const background=theme.find(token=>appearancePath(token)===failure.background);
  if(!background||!failure.background.startsWith(SURFACE_MODEL_ROOT+'/'))continue;
  const mode=failure.mode,reference=background[`${mode}ColorValue`]?.colorRef??background[mode];
  const color=graph.colors.find(item=>item.name===reference);
  // An alias-owned/native composition needs its own declared editor; never flatten it.
  if(!color)continue;
  const family=reference.slice(0,reference.lastIndexOf('/'));
  const candidates=graph.colors.filter(item=>item.name.startsWith(family+'/')&&item.name.slice(0,item.name.lastIndexOf('/'))===family).sort((a,b)=>Math.abs(a.step-color.step)-Math.abs(b.step-color.step)||a.step-b.step);
  for(const candidate of candidates){
   const backgroundUpdate={id:failure.background,mode,value:candidate.name};
   const proposed=apply([backgroundUpdate]);
   const foregroundUpdates=findContrastCorrections({...graph,theme:proposed},custom,[failure.foreground],[mode],level);
   const finalTheme=applyForegroundUpdates(proposed,foregroundUpdates,graph.colors),checked=evaluateContrast({...graph,theme:finalTheme},custom,level);
   if(checked.find(pair=>pair.id===failure.id&&pair.mode===mode)?.status!=='pass')continue;
   // Refuse a repair that breaks any previously passing pair, including aliases and Products.
   if(checked.some(pair=>before.some(old=>old.id===pair.id&&old.mode===pair.mode&&old.status==='pass')&&pair.status!=='pass'))continue;
   for(const update of [backgroundUpdate,...foregroundUpdates]){
    const original=graph.theme.find(token=>appearancePath(token)===update.id);if(!original)continue;
    const previous=original[`${mode}ColorValue`]?.colorRef??original[mode];
    const existing=changes.findIndex(item=>item.id===update.id&&item.mode===mode);if(existing>=0)changes.splice(existing,1);if(update.value!==previous)changes.push({...update,previous});
   }
   theme=finalTheme;break;
  }
 }
 return changes;
}

const copyTheme=(theme:ResolvedAlias[]):ResolvedAlias[]=>theme.map(token=>({...token,lightColorValue:token.lightColorValue?{...token.lightColorValue}:undefined,darkColorValue:token.darkColorValue?{...token.darkColorValue}:undefined}));
export interface ForegroundResolutionOptions {strict?:boolean|ContrastLevel;contrast?:ContrastConfig;automatic?:boolean}

/** Pure generation: authored config is never mutated to implement a recommendation. */
export function resolveSemanticForegrounds(graph:ContrastGraph,options:ForegroundResolutionOptions={}):ResolvedAlias[]{
  if(options.automatic===false&&!options.strict)return copyTheme(graph.theme);
  const key=JSON.stringify({graph,options}),cached=foregroundCache.get(key);if(cached)return copyTheme(cached);
  let theme=copyTheme(graph.theme);
  const foregroundPaths=new Set(contrastRegistry(theme,options.contrast).pairs.map(pair=>pair.foreground));
  if(options.automatic!==false)for(const mode of ["light","dark"] as const){
    const editable=theme.filter(token=>foregroundPaths.has(appearancePath(token))&&token[`${mode}Origin`]==="auto"&&!token[mode].startsWith("theme/")).map(token=>appearancePath(token));
    const updates=findContrastCorrections({...graph,theme},options.contrast,editable,[mode]);
    theme=applyForegroundUpdates(theme,updates,graph.colors);
  }
  if(options.strict){
    const level=options.strict===true?"AA":options.strict;
    const tokensByPath=new Map(theme.map(token=>[appearancePath(token),token]));
    const updates=(["light","dark"] as const).flatMap(mode=>{
      const editable=[...foregroundPaths].filter(path=>tokensByPath.get(path)?.[`${mode}Origin`]!=="user");
      return findContrastCorrections({...graph,theme},options.contrast,editable,[mode],level);
    });
    theme=applyForegroundUpdates(theme,updates,graph.colors,true);
  }
  if(foregroundCache.size>=32)foregroundCache.delete(foregroundCache.keys().next().value!);
  foregroundCache.set(key,copyTheme(theme));
  return theme;
}

function applyForegroundUpdates(theme:ResolvedAlias[],updates:Array<{id:string;mode:ThemeMode;value:string}>,colors:ColorToken[],strict=false):ResolvedAlias[]{
  const byPath=new Map(theme.map(token=>[appearancePath(token),{...token}]));
  for(const update of updates){const token=byPath.get(contrastPath(update.id));if(!token)continue;token[update.mode]=update.value;token[`${update.mode}Hex`]=colors.find(color=>color.name===update.value)?.hex??(parse(update.value)?update.value:undefined);delete token[`${update.mode}Materialized`];if(token[`${update.mode}ColorValue`])token[`${update.mode}ColorValue`]={...token[`${update.mode}ColorValue`]!,colorRef:update.value};if(strict)token[`${update.mode}A11yAdjusted`]=true}
  const hex=(reference:string,mode:ThemeMode,seen=new Set<string>()):string|undefined=>{if(seen.has(reference))return;seen.add(reference);const color=colors.find(color=>color.name===reference)?.hex;if(color)return color;if(parse(reference))return reference;const token=byPath.get(reference);return token?hex(token[`${mode}ColorValue`]?.colorRef??token[mode],mode,seen):undefined};
  for(const token of byPath.values())for(const mode of ["light","dark"]as const)token[`${mode}Hex`]=hex(token[`${mode}ColorValue`]?.colorRef??token[mode],mode);
  return [...byPath.values()];
}

interface ContrastCandidate {reference:string;hex:string;luminance:number;family:string;step:number}

/** Generate a separate AAA appearance. Source configuration and the other mode stay intact. */
export function deriveContrastAppearance(graph:ContrastGraph,mode:ThemeMode,custom?:ContrastConfig):ResolvedAlias[]{
 const registry=contrastRegistry(graph.theme,custom);
 const pairs=registry.pairs.filter(pair=>!pair.inactive&&pair.required!==false);
 const allKeys=new Set(pairs.map(pair=>`${pair.id}|${mode}`));
 const initial=evaluateRegistered(graph,registry,'AAA',allKeys);
 if(!initial.some(pair=>pair.status==='fail'))return copyTheme(graph.theme);
 const groups=new Map<string,ContrastPair[]>();
 for(const pair of pairs){const list=groups.get(pair.foreground)??[];list.push(pair);groups.set(pair.foreground,list);}
 // First apply the normal palette-based foreground policy to the derived copy,
 // including authored foregrounds, since the authored theme is still separate.
 const initialUpdates=findContrastCorrections(graph,custom,[...groups.keys()],[mode],'AAA');
 const theme=applyForegroundUpdates(graph.theme,initialUpdates,graph.colors,true);
 const tokens=new Map(theme.map(token=>[appearancePath(token),token]));
 const evaluator=createContrastEvaluator({...graph,theme},registry,'AAA');
 const palette=new Map<string,ContrastCandidate>();
 for(const token of graph.colors){
  const color=parse(token.hex);if(!color)continue;
  palette.set(token.name,{reference:token.name,hex:token.hex,luminance:luminance(color),family:token.name.slice(0,token.name.lastIndexOf('/')),step:token.step});
 }
 // The two absolute endpoints are a last resort when the configured palette
 // has no sufficiently light or dark tone. They belong only to this context.
 const endpoints:ContrastCandidate[]=[{reference:'#000000',hex:'#000000',luminance:0,family:'',step:1000},{reference:'#FFFFFF',hex:'#FFFFFF',luminance:1,family:'',step:0}];
 const roles=new Map(graph.opacity.map(role=>[role.id,role.reference]));
 const numeric=new Map(graph.foundations.map(token=>[token.name,token.value]));
 const opacityRatio=(reference:string)=>numeric.get(roles.get(reference)??reference);
 const fullOpacity=numeric.get('opacity/100')===1?'opacity/100':undefined;
 const referenceOf=(token:ResolvedAlias)=>token[`${mode}ColorValue`]?.colorRef??token[mode];
 function chain(path:string){
  const result:ResolvedAlias[]=[],seen=new Set<string>();
  let token=tokens.get(path);
  while(token&&!seen.has(appearancePath(token))){seen.add(appearancePath(token));result.push(token);token=tokens.get(referenceOf(token));}
  return result;
 }
 function sourceReference(path:string){const items=chain(path);return items.length?referenceOf(items.at(-1)!):path;}
 function preservedOpacity(path:string){
  const alpha=evaluator.color(path,mode)?.a;
  for(const token of chain(path)){
   const reference=token[`${mode}ColorValue`]?.opacityRef??token[`${mode}OpacityRef`]??token[`${mode}AlphaRef`];
   if(reference&&Math.abs((opacityRatio(reference)??-1)-(alpha??-2))<1e-9)return reference;
  }
  if(alpha===undefined||alpha===1)return;
  return graph.foundations.filter(token=>token.kind==='opacity').sort((a,b)=>Math.abs(a.value-alpha)-Math.abs(b.value-alpha))[0]?.name;
 }
 function ordered(path:string){
  const reference=sourceReference(path),current=palette.get(reference),color=evaluator.color(path,mode),family=current?.family;
  const rank=(candidate:ContrastCandidate)=>candidate.family===family?0:candidate.family==='neutral'?1:candidate.family?2:3;
  const distance=(candidate:ContrastCandidate)=>current&&candidate.family===family?Math.abs(candidate.step-current.step)/1000:color?Math.abs(candidate.luminance-luminance(color)):0;
  return [...palette.values(),...endpoints].sort((a,b)=>rank(a)-rank(b)||distance(a)-distance(b)||a.reference.localeCompare(b.reference));
 }
 function update(path:string,candidate:ContrastCandidate,opacityRef:string|undefined){
  const token=tokens.get(path)!;
  const before={...token};
  token[mode]=candidate.reference;token[`${mode}Hex`]=candidate.hex;
  token[`${mode}ColorValue`]=opacityRef?{colorRef:candidate.reference,opacityRef}:undefined;
  token[`${mode}OpacityRef`]=opacityRef;token[`${mode}AlphaRef`]=opacityRef?roles.get(opacityRef)??opacityRef:undefined;
  const alpha=opacityRef?opacityRatio(opacityRef):undefined;
  token[`${mode}Alpha`]=alpha===1?undefined:alpha;token[`${mode}Materialized`]=undefined;
  token[`${mode}Origin`]='auto';token[`${mode}A11yAdjusted`]=true;
  return ()=>Object.assign(token,{[mode]:before[mode],[`${mode}Hex`]:before[`${mode}Hex`],[`${mode}ColorValue`]:before[`${mode}ColorValue`],[`${mode}OpacityRef`]:before[`${mode}OpacityRef`],[`${mode}AlphaRef`]:before[`${mode}AlphaRef`],[`${mode}Alpha`]:before[`${mode}Alpha`],[`${mode}Materialized`]:before[`${mode}Materialized`],[`${mode}Origin`]:before[`${mode}Origin`],[`${mode}A11yAdjusted`]:before[`${mode}A11yAdjusted`]});
 }
 const keysFor=(items:ContrastPair[])=>new Set(items.map(pair=>`${pair.id}|${mode}`));
 const passes=(items:ContrastResult[])=>items.every(pair=>pair.status==='pass'||pair.status==='exempt');
 const failureCount=()=>evaluator(allKeys).filter(pair=>pair.status==='fail'||pair.status==='unchecked').length;
 function repairBackground(path:string,keys:Set<string>,protectedKeys:Set<string>){
  if(!tokens.has(path))return;
  const opacityRef=preservedOpacity(path),candidates=ordered(path);
  for(const required of [new Set([...keys,...protectedKeys]),keys]){
   for(const opacity of [...new Set([opacityRef,fullOpacity])])for(const candidate of candidates){
    const undo=update(path,candidate,opacity);
    if(passes(evaluator(required)))return undo;
    undo();
   }
  }
 }
 // Shared text roles establish the page polarity first. The remaining groups
 // repair their own surfaces using the closest available tone and opacity.
 const orderedGroups=[...groups].sort((a,b)=>b[1].length-a[1].length||chain(a[0]).length-chain(b[0]).length||a[0].localeCompare(b[0]));
 let remaining=failureCount();
 for(let pass=0;pass<3&&remaining;pass++){
  const startFailures=remaining;
  for(const [foreground,relationships]of orderedGroups){
   if(!tokens.has(foreground))continue;
   const keys=keysFor(relationships),checks=evaluator(keys);
   if(passes(checks)||checks.some(pair=>pair.status==='unchecked'))continue;
   const opacityRef=preservedOpacity(foreground),candidates=ordered(foreground);
   let corrected=false;
   for(const opacity of [...new Set([opacityRef,fullOpacity])]){
    for(const candidate of candidates){
     const undo=update(foreground,candidate,opacity);
     if(passes(evaluator(keys))){const next=failureCount();if(next<remaining){remaining=next;corrected=true;break;}}
     undo();
    }
    if(corrected)break;
   }
   if(corrected)continue;
   // A mid-tone background can make 7:1 mathematically impossible. Try the
   // closest very dark/light foreground and repair that pair's backgrounds.
   const currentForeground=evaluator.color(foreground,mode),preferredDark=(currentForeground?luminance(currentForeground):0)<.5;
   const extremes=[candidates.find(candidate=>candidate.luminance<=.025)??endpoints[0],candidates.find(candidate=>candidate.luminance>=.9)??endpoints[1]];
   if(!preferredDark)extremes.reverse();
   const before=evaluator(allKeys),passing=new Set(before.filter(pair=>pair.status==='pass').map(pair=>`${pair.id}|${pair.mode}`));
   for(const candidate of extremes){
    const undos=[update(foreground,candidate,fullOpacity)];
    const failing=evaluator(keys).filter(pair=>pair.status==='fail');
    let possible=true;
    for(const path of new Set(failing.map(pair=>pair.background))){
     if(path===foreground){possible=false;break;}
     const ownKeys=keysFor(relationships.filter(pair=>pair.background===path));
     const protectedKeys=new Set(pairs.filter(pair=>pair.background===path&&passing.has(`${pair.id}|${mode}`)&&!keys.has(`${pair.id}|${mode}`)).map(pair=>`${pair.id}|${mode}`));
     const undo=repairBackground(path,ownKeys,protectedKeys);
     if(!undo){possible=false;break;}undos.push(undo);
    }
    if(possible&&passes(evaluator(keys))){const next=failureCount();if(next<remaining){remaining=next;corrected=true;break;}}
    for(const undo of undos.reverse())undo();
   }
  }
  if(remaining===startFailures)break;
 }
 return applyForegroundUpdates(theme,[],graph.colors,true);
}
