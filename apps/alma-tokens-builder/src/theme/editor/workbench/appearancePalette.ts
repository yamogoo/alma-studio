import { dsPrefix } from '@alma-tokens/tokens/prefix';
import {COLOR_TREATMENTS,PROMINENCES,SEMANTIC_AXES,SURFACE_INTENTS,semanticAxes} from '../../semanticPath';
import type {ResolvedAlias,ThemeMode} from '../domain';
import {appearancePath,APPEARANCE_OWNERS} from '../tokenArchitecture';
import {colorSwatchValue} from '../tokenAuthoring';
import type {PreviewSelection} from '../components/workspace/types';
import {SCENE_STATES,type SceneState} from './sceneResolution';

export type AppearanceOwner=typeof APPEARANCE_OWNERS[number];
export type AppearancePreviewOwner=AppearanceOwner|'meta/color'|'meta/gradient'|'meta/effects';
export type AppearanceChannel='background'|'foreground'|'border'|'icon'|'color';
export type AppearancePaths=Partial<Record<AppearanceChannel,string>>;
export interface AppearanceVariant {
 key:string;
 label:string;
 intent?:string;
 treatment?:string;
 prominence?:string;
 states:Partial<Record<SceneState,AppearancePaths>>;
}

export function appearancePreviewOwner(selection?:PreviewSelection):AppearancePreviewOwner|undefined {
 if(!selection||selection.entity==='states')return 'models/surface';
 if(selection?.entity!=='appearance')return;
 const [,product,kind,owner]=selection.path?.split('/')??[];
 if(product==='default'&&kind==='meta'&&(owner==='color'||owner==='gradient'||owner==='effects'))return `meta/${owner}`;
 if(!kind||kind==='models'&&owner==='surface')return 'models/surface';
 return APPEARANCE_OWNERS.find(value => value === kind + '/' + owner);
}

export function appearanceLabel(value:string){
 return value.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/-/g,' ').replace(/^./,char=>char.toUpperCase());
}

export function appearancePreviewRole(resolve:(path:string,mode:ThemeMode)=>unknown,mode:ThemeMode,product:string,role:string):string|undefined {
 const value=resolve(`theme/${product}/archetypes/${role}`,mode)??resolve(`theme/default/archetypes/${role}`,mode);
 return typeof value==='string'?value:undefined;
}

// These samples render in the Builder document, outside the generated theme scope.
export function previewFocusRing(resolve:(path:string,mode:string)=>unknown, mode:ThemeMode, product:string, density:string) {
 const width=resolve('component/default/archetypes/accessibility/focusRing/borderWidth',density);
 const offset=resolve('component/default/archetypes/accessibility/focusRing/offset',density);
 return {
  [`--${dsPrefix}-color-accessibility-focusring-border`]:appearancePreviewRole(resolve,mode,product,'accessibility/focusRing/border'),
  [`--${dsPrefix}-sizing-archetype-accessibility-focusring-borderwidth`]:typeof width==='number'?width+'px':undefined,
  [`--${dsPrefix}-sizing-archetype-accessibility-focusring-offset`]:typeof offset==='number'?offset+'px':undefined,
 };
}

/** Composite translucent preview planes over their theme instead of the editor chrome. */
export function previewPlaneBackground(resolve:(path:string,mode:ThemeMode)=>unknown,mode:ThemeMode,product:string,plane:string,cssName?:(path:string)=>string):string {
 const role=(name:string,base?:string)=>{
  const path=`theme/${product}/archetypes/${name}/background`;
  const target=resolve(path,mode)==null?`theme/default/archetypes/${name}/background`:path;
  const color=resolve(target,mode);
  if(typeof color!=='string')return base;
  const value=cssName?'var('+cssName(target)+', '+color+')':color;
  const swatch=colorSwatchValue(color);
  if(!base || !swatch || swatch.alpha===1)return value;
  const opaque=cssName?'rgb(from '+value+' r g b / 1)':swatch.hex;
  return `color-mix(in srgb, ${opaque} ${swatch.alpha*100}%, ${base})`;
 };
 const canvas=role('canvas')??'var(--workspace-bg)';
 if(plane==='canvas')return canvas;
 const page=role('page',canvas)??canvas;
 const owner=plane==='view'?'view/primary':plane==='card'?'card/intent/neutral/treatment/subtle':
  plane==='sidebar'?'sidebar/mode/default':plane;
 return plane==='page'?page:role(owner,page)??page;
}

/** Use the shell View for the default backdrop and preserve dark page compositing. */
export function appearancePreviewBackground(resolve:(path:string,mode:ThemeMode)=>unknown,mode:ThemeMode,product='default'):string {
 if(mode==='light')return 'var(--workspace-view-bg)';
 return previewPlaneBackground(resolve,mode,product,'page');
}

const defaultPath=(path:string)=>path.replace(/^theme\/[^/]+\//,'theme/default/');
const colorChannels=['background','foreground','border','icon'] as const;

/** Group existing appearance identities, overlaying the selected product's declared roles. */
export function appearancePalette(tokens:readonly ResolvedAlias[],owner:AppearanceOwner,product:string):AppearanceVariant[]{
 const root=`theme/default/${owner}`,productRoot=`theme/${product}/${owner}`;
 const paths=new Map<string,string>();
 for(const token of tokens){
  const path=appearancePath(token);
  if(!path.startsWith(root+'/')&&!path.startsWith(productRoot+'/'))continue;
  const identity=defaultPath(path);
  if(!paths.has(identity)||path.startsWith(productRoot+'/'))paths.set(identity,path);
 }
 const variants=new Map<string,AppearanceVariant>();
 for(const [identity,path]of paths){
  const axes=semanticAxes(identity),last=identity.split('/').at(-1)!;
  const channel:AppearanceChannel=colorChannels.find(value=>value===last)??'color';
  const state=SCENE_STATES.find(value=>value===axes.state)??'default';
  let key=channel==='color'?identity:identity.slice(0,identity.lastIndexOf('/'));
  if(axes.state===state&&key.endsWith(`/state/${state}`))key=key.slice(0,-`/state/${state}`.length);
  let variant=variants.get(key);
  if(!variant){
   const suffix=key.slice(root.length).split('/').filter(Boolean);
   const label=suffix.filter(part=>!SEMANTIC_AXES.some(axis=>axis===part&&axis in axes)).map(appearanceLabel).join(' / ')||appearanceLabel(owner.split('/')[1]);
   variant={key,label,intent:axes.intent,treatment:axes.treatment,prominence:axes.prominence,states:{}};
   variants.set(key,variant);
  }
  (variant.states[state]??={})[channel]=path;
 }
 const result=[...variants.values()];
 if(owner==='models/surface'){
  const order=(values:readonly string[],value?:string)=>values.indexOf(value??'');
  result.sort((a,b)=>order(SURFACE_INTENTS,a.intent)-order(SURFACE_INTENTS,b.intent)||order(COLOR_TREATMENTS,a.treatment)-order(COLOR_TREATMENTS,b.treatment)||order(PROMINENCES,a.prominence)-order(PROMINENCES,b.prominence));
 }
 return result;
}

export function appearanceStatePaths(variant:AppearanceVariant,state:SceneState):AppearancePaths {
 return variant.states[state]??variant.states.default??Object.values(variant.states)[0]??{};
}
