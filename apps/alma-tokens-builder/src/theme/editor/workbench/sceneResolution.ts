import {semanticAxes} from '../../semanticPath';
import {previewLayers} from '../backgroundLayers';
import {backgroundEffectOwner,backgroundBlur} from '../backgroundEffects';
import type {CSSProperties} from 'vue';
import type {ThemeBuilderConfig} from '../domain';
import type {useThemeBuilderStore} from '../store';
import {appearancePath,surfaceOpacityRoleId,canonicalTokenPath,resolveGeometryToken} from '../tokenArchitecture';
import {createColorMaterializer} from '../../colorMaterialization';
import {SURFACE_MODEL_ROOT} from '../../semanticPath';
import type {SpecimenContext,SpecimenDependency} from './resolveSpecimen';
type Generated=ReturnType<typeof useThemeBuilderStore>['generated'];
export const SCENE_STATES=['default','hover','pressed','focused','selected','disabled'] as const;
export type SceneState=typeof SCENE_STATES[number];
export interface SceneResolution {styles:Record<string,CSSProperties>;navigation:Record<SceneState,CSSProperties>;cards:Record<SceneState,CSSProperties>;dependencies:SpecimenDependency[];errors:string[]}
/** Consumer composition. Values are exclusively read through the existing token resolvers. */
export function resolveApplicationScene(g:Generated,config:ThemeBuilderConfig,context:SpecimenContext):SceneResolution {
 const output:SceneResolution={styles:{},navigation:{} as SceneResolution['navigation'],cards:{} as SceneResolution['cards'],dependencies:[],errors:[]};
 const appearances=new Map(g.canonicalTheme.map(token=>[appearancePath(token),token])),geometry=[...g.components,...g.themeGeometry];
 const materializer=createColorMaterializer([...appearances].map(([id,token])=>({...token,id})),[...g.colors,...g.colorRoles],g.foundations,config.opacity);
 function color(slot:string,property:string,id:string){
  output.styles[slot]??={};id=canonicalTokenPath(id);const product=id.replace('/default/',`/${context.product}/`);if(context.product!=='default'&&appearances.has(product))id=product;
  const token=appearances.get(id);if(!token){output.errors.push(`Missing ${id}`);return;}
  try{const rgba=materializer.resolve(id,context.mode),value=`rgba(${rgba.r*255}, ${rgba.g*255}, ${rgba.b*255}, ${rgba.a})`;output.styles[slot][property as keyof CSSProperties]=value as never;if(property==='background'){const owner=backgroundEffectOwner(id);if(owner){Object.assign(output.styles[slot],previewLayers(config,g.context.appearance,owner,semanticAxes(id).state,g.colorRoles));const radius=backgroundBlur(config,g.context.appearance,owner,g.foundations);if(radius>0)output.styles[slot]['--preview-backdrop-filter']=`blur(${radius}px)`;}}const chain:string[]=[];let next=id;while(appearances.has(next)&&!chain.includes(next)){chain.push(next);next=appearances.get(next)![context.mode];}if(next)chain.push(next);const composition=token[`${context.mode}ColorValue`];output.dependencies.push({slot,property,path:id,value,reference:token[context.mode],colorRef:composition?.colorRef,opacityRef:composition?.opacityRef,opacity:composition?.opacityRef?materializer.resolveOpacityRatio(composition.opacityRef):undefined,chain,origin:token[`${context.mode}Origin`],source:'token'});}catch(error){output.errors.push(String(error));}
 }
 function dimension(slot:string,property:string,id:string){
  output.styles[slot]??={};const product=id.replace('/default/',`/${context.product}/`);if(context.product!=='default'&&geometry.some(t=>t.id===product))id=product;
  try{const value=resolveGeometryToken(geometry,g.foundations,id,context.density);output.styles[slot][property as keyof CSSProperties]=`${value}px` as never;const token=geometry.find(t=>t.id===id),chain:string[]=[];let next=id;while(next&&!chain.includes(next)){chain.push(next);const source=geometry.find(t=>t.id===next);if(!source)break;next=source.density?.[context.density]??source.reference??'';}output.dependencies.push({slot,property,path:id,value,reference:token?.density?.[context.density]??token?.reference,origin:token?.origin,chain,source:'token'});return value;}catch(error){output.errors.push(String(error));}
 }
 function type(slot:string,role:string,size:string){output.styles[slot]??={};const row=g.typography.find(t=>t.role===role&&t.size===size);if(!row){output.errors.push(`Missing typography ${role}/${size}`);return;}output.styles[slot]={...output.styles[slot],fontFamily:row.fontFamily,fontSize:row.fontSize+'px',fontWeight:row.fontWeight,lineHeight:row.lineHeight+'px',letterSpacing:row.letterSpacing+'px'};for(const property of ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing'] as const)output.dependencies.push({slot,property,path:row.id,value:row[property],chain:[row.id],source:'token'});}
 for(const [slot,owner]of [['page','page'],['sidebar','sidebar/mode/default']] as const){color(slot,'background',`theme/default/archetypes/${owner}/background`);color(slot,'color','theme/default/archetypes/text/primary/foreground');if(slot==='sidebar')color(slot,'borderColor',`theme/default/archetypes/${owner}/border`);}
 color('muted','color','theme/default/archetypes/text/secondary/foreground');color('separator','borderColor','theme/default/archetypes/separator/default');
 type('page','body','md');type('title','title','md');type('description','body','sm');type('identity','label','md');
 dimension('page','padding','component/default/archetypes/view/inset/size/lg');dimension('page','gap','component/default/archetypes/view/gap/size/lg');
 for(const property of ['inset','gap','radius'])dimension('sidebar',property==='inset'?'padding':property==='radius'?'borderRadius':'gap',`theme/default/composed/sidebar/${property}`);
 const stroke=dimension('sidebar','borderWidth','component/default/archetypes/separator/default/borderWidth');if(stroke!==undefined)output.styles.separator={...output.styles.separator,borderWidth:stroke+'px'};
 dimension('form','gap','component/default/archetypes/view/gap/size/sm');dimension('cards','gap','component/default/archetypes/view/gap/size/sm');
 color('focus','color','theme/default/archetypes/accessibility/focus-ring/border');const focusWidth=dimension('focus','borderWidth','component/default/archetypes/accessibility/focusRing/borderWidth'),focusOffset=dimension('focus','outlineOffset','component/default/archetypes/accessibility/focusRing/offset');
 for(const state of SCENE_STATES){
  for(const [kind,treatment,intent]of [['navigation','transparent','action'],['cards','solid','accent']] as const){
   const slot=kind+':'+state;
   for(const channel of ['background','foreground','border'])color(slot,channel==='foreground'?'color':channel==='border'?'borderColor':channel,`${SURFACE_MODEL_ROOT}/intent/${intent}/treatment/${treatment}/prominence/${kind==='cards'?'low':'medium'}/state/${state}/${channel}`);
   const root=surfaceOpacityRoleId(treatment,state,'root');
   const role=config.opacity.find(role=>role.id===root);
   if(role)try{
    const value=materializer.resolveOpacityRatio(root);
    output.styles[slot].opacity=value;
    output.dependencies.push({slot,property:'opacity',path:root,value,reference:role.reference,chain:[root,role.reference],source:'token'});
   }catch(error){output.errors.push(String(error));}
   type(slot,'label','md');dimension(slot,'borderWidth','component/default/archetypes/separator/default/borderWidth');
   if(kind==='navigation'){
    dimension(slot,'minHeight','component/default/archetypes/item/size/md/height');dimension(slot,'borderRadius','component/default/archetypes/item/size/md/radius');dimension(slot,'paddingInline','component/default/archetypes/view/inset/size/sm');dimension(slot,'paddingBlock','component/default/archetypes/view/inset/size/xs');
   }else for(const property of ['paddingInline','paddingBlock','radius'])dimension(slot,property==='radius'?'borderRadius':property,`component/default/archetypes/card/size/md/${property}`);
   output.styles[slot]['--ds-focus-ring']=output.styles.focus.color;
   if(state==='focused'){output.styles[slot].outline=`${focusWidth}px solid ${output.styles.focus.color}`;output.styles[slot].outlineOffset=`${focusOffset}px`;}
   output[kind][state]=output.styles[slot];
  }
 }
 output.errors=[...new Set(output.errors)];return output;
}
