import {effectRoot,metaEffects} from './metaEffects';
import {isMetaColor} from './metaColors';
import {assetSections} from './backgroundLayers';
import {CONCRETE_COMPONENTS,appearancePath} from './tokenArchitecture';
import {isUnassignedColorRole} from './colorRole';
import type {StepId,ThemeBuilderConfig} from './domain';
import type {useThemeBuilderStore} from './store';
import {catalogEntries,type CatalogId} from './workbench/catalog/entries';
export interface SearchDestination {section:StepId;id:string;label:string;detail:string;contextId?:string;rawVariableId?:string}
type Generated=ReturnType<typeof useThemeBuilderStore>['generated'];
export const editorModes = [
  { id: 'kit', label: 'UI Kit' },
  { id: 'canvas', label: 'Product DS' },
  { id: 'matrices', label: 'State matrices' },
  { id: 'materials', label: 'Materials' },
  { id: 'docs', label: 'Brand docs' },
] as const;
export const kitOverview = 'kit/overview';
export function kitContext(id: CatalogId) { return 'kit/' + id; }
export const themeBranches=[{id:'appearance',label:'default'},{id:'modules',label:'modules'},{id:'extensions',label:'extends'}];
export const defaultThemeEditors=[
 {value:'key-colors',label:'Key Colors'},
 {value:'brand-gradients',label:'Brand Gradients'},
 {value:'effects',label:'Effects'},
 {value:'appearance',label:'Archetypes'},
 {value:'scopes',label:'Theme scopes'},
 {value:'materials',label:'Materials'},
 {value:'composed',label:'Composition mappings'},
 {value:'opacity',label:'Opacity roles'},
 {value:'contracts',label:'Component appearance'},
 {value:'relationships',label:'Relationships'},
];
/** A view index over existing editor entities, never a second token registry. */
export function workspaceSearch(generated:Generated,config:ThemeBuilderConfig,query:string,limit=60):{items:SearchDestination[];total:number}{
 const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean),matches:SearchDestination[]=[];
 const add=(entry:SearchDestination,aliases='')=>{if(words.every(word=>(entry.id+' '+entry.label+' '+entry.detail+' '+aliases).toLowerCase().includes(word)))matches.push(entry)};
 // Make the kit reachable even when hundreds of token paths contain the same component name.
 for(const mode of editorModes)add({section:'preview',id:'',contextId:mode.id,label:mode.label,detail:'Editor'},mode.id==='kit'?'UIKit':'');
 add({section:'preview',id:'',contextId:kitOverview,label:'All components',detail:'Editor · UI Kit'},'UIKit');
 for(const entry of catalogEntries)add({section:'preview',id:'',contextId:kitContext(entry.id),label:entry.label,detail:`Editor · UI Kit · ${entry.group}${entry.aliases?' · '+entry.aliases:''}`},'UIKit '+entry.name);
 for(const section of assetSections)add({section:'assets',id:'',contextId:section.id,label:section.label,detail:'Assets'});
 for(const [id,asset] of Object.entries(config.assets??{}))add({section:'assets',id,contextId:asset.kind,label:asset.name,detail:'Assets · '+asset.kind});
 for(const [id,effect] of Object.entries(metaEffects(config)))add({section:'themes',id:effectRoot+id,contextId:'appearance',label:effect.label,detail:'Meta · Effects · '+effect.type});
 for(const [id,gradient] of Object.entries(config.themes.gradients??{}))add({section:'themes',id:'gradients/'+id,contextId:'appearance',label:gradient.name,detail:'Meta · Brand Gradients'});
 for(const token of generated.foundations)add({section:'foundations',id:token.name,label:token.name,detail:'Foundations · '+token.kind});
 for(const row of generated.typography)add({section:'typography',id:row.id,label:row.id,detail:'Typography · '+row.role});
 for(const source of config.colors.sources)add({section:'colors',id:source.id,label:(isUnassignedColorRole(source.role)?'None':source.role)+' · '+source.name,detail:'Colors · '+source.hex});
 for(const token of generated.colors){const source=config.colors.sources.find(source=>token.name.startsWith(source.name+'/'));if(source)add({section:'colors',id:token.name,label:token.name,detail:'Primitive color · '+token.hex})}
 for(const token of generated.colorRoles){const source=config.colors.sources.find(source=>source.role.toLowerCase()===token.name.split('/')[0].toLowerCase())??config.colors.sources.find(source=>token.sourceRef.startsWith(source.name+'/'));if(source)add({section:'colors',id:source.id,label:token.name,detail:'Color role · '+token.sourceRef})}
 for(const token of generated.canonicalTheme){const id=appearancePath(token);add({section:'themes',id,label:isMetaColor(id)?'theme.default.meta.color.'+id.split('/').at(-1):id,detail:'Themes'},isMetaColor(id)?'Key Colors theme.color.'+id.split('/').at(-1):'')}
 for(const token of generated.themeGeometry)add({section:'themes',id:token.id,label:token.id,detail:'Themes · Composed geometry'});
 for(const token of config.opacity)add({section:'themes',id:token.id,label:token.id,detail:'Themes · Opacity'});
 for(const token of generated.components)add({section:'geometry',id:token.id,label:token.id,detail:'Geometry'});
 for(const component of CONCRETE_COMPONENTS)add({section:'geometry',id:'',contextId:'contracts:'+component.id,label:component.recipe,detail:'Component contract · '+component.id});
 for(const [contextId,label]of [['environment','Platform environment'],['baseline','Platform baseline'],['presets','System and visual presets']])add({section:'platform',id:'',contextId,label,detail:'Settings'});
 add({section:'settings',id:'',contextId:'defineTheme',label:'defineTheme',detail:'Config · AlmaDS'},'Vue theme code');
 for(const [contextId,label]of [['export','Export system'],['import','Import system'],['document','Figma snapshot']])add({section:'export',id:'',contextId,label,detail:'Data workflow'});
 for(const [id,name] of [['alma','Alma'],['alma-frost','AlmaFrost']])for(const branch of themeBranches)add({section:'themes',id:'',contextId:`${id}/${branch.id}`,label:`${name} / ${branch.label}`,detail:branch.id==='extensions'?'Custom roles':branch.id==='modules'?'Code Colors':'Theme settings'});
 add({section:'themes',id:'',contextId:'code-colors',label:'Code Colors',detail:'Themes / modules'},'syntax');
 add({section:'themes',id:'',contextId:'nested-themes',label:'Nested themes',detail:'Alma / extends'},'UI syntax child inheritance');
 for(const editor of defaultThemeEditors)add({section:'themes',id:'',contextId:editor.value,label:editor.label,detail:'Alma / default'});
 add({section:'validation',id:'',contextId:'errors',label:'Validation / Errors',detail:'WCAG accessibility · Contrast failures and unchecked pairs'});
 add({section:'themes',id:'',contextId:'states',label:'Surface state patterns',detail:'Alma / default · Surface global settings'});
 for(const variable of config.documentVariables?.variables??[])if(variable.managed!==true)add({section:'export',id:'',rawVariableId:variable.id,contextId:'document',label:variable.name,detail:'Document variable · '+variable.id});
 return {items:matches.slice(0,limit),total:matches.length};
}
export const WORKSPACE_LAYOUT_STORAGE_KEY='alma.workspace.v2';
export function loadWorkspaceLayout():{collapsed:boolean;preview:boolean;width:number}{
 try{const saved=localStorage.getItem(WORKSPACE_LAYOUT_STORAGE_KEY),value=JSON.parse(saved??localStorage.getItem('alma.workspace.v1')??'{}');return {collapsed:value.collapsed===true,preview:saved===null||value.preview!==false,width:Number.isFinite(value.width)?Math.max(300,Math.min(720,value.width)):360}}catch{return {collapsed:false,preview:true,width:360}}
}
