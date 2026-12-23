import {computed,ref,watch} from 'vue';
import {defineStore} from 'pinia';
import {useThemeBuilderStore} from './store';

const storageKey='alma.workspace.excludedThemes.v1';
function savedExclusions():string[] {
 try {
  const saved:unknown=JSON.parse(localStorage.getItem(storageKey)??'[]');
  if(Array.isArray(saved)&&saved.every(id=>typeof id==='string'))return saved;
 } catch { /* Browser storage is optional. */ }
 return [];
}

export const useThemeExport=defineStore('theme-export',()=>{
 const store=useThemeBuilderStore();
 const excluded=ref(store.projectName ? store.projectSettings.excludedThemes ?? [] : savedExclusions());
 const groups=computed(()=>{
  const groups=[
   {id:'alma',label:'Alma',modes:['light','dark']},
   {id:'alma-frost',label:'AlmaFrost',modes:['alma-frost-light','alma-frost-dark']},
  ];
  for(const {value,label} of store.appearanceOptions){
   if(!groups.some(group=>group.modes.includes(value)))groups.push({id:'custom:'+value,label,modes:[value]});
  }
  return groups;
 });
 const uiThemes=computed(()=>[
  {id:'light',name:'Light'},{id:'dark',name:'Dark'},
  ...(store.config.themes.default?.scopes?.definitions.filter(item=>item.domain==='ui')??[]),
 ]);
 const activeGroup=computed(()=>groups.value.find(theme=>theme.modes.includes(store.previewAppearance))??groups.value[0]);
 function groupAppearance(id:string,mode=store.previewMode){
  const group=groups.value.find(item=>item.id===id);
  return group?.modes.find(key=>store.config.axes!.appearance[key]?.colorMode===mode)??group?.modes[0]??store.previewAppearance;
 }
 function selectGroup(id:string){
  store.previewAppearance=groupAppearance(id);
 }
 const included=computed(()=>{
  const selected=groups.value.filter(group=>!excluded.value.includes(group.id));
  return selected.length?selected:groups.value;
 });
 const appearances=computed(()=>store.appearanceOptions.filter(option=>included.value.some(group=>group.modes.includes(option.value))));
 function checked(id:string){return included.value.some(group=>group.id===id);}
 function locked(id:string){return checked(id)&&included.value.length===1;}
 function toggle(id:string,enabled:boolean){
  if(!enabled&&locked(id))return;
  excluded.value=groups.value.filter(group=>group.id===id?!enabled:!checked(group.id)).map(group=>group.id);
 }
 watch(excluded,ids=>{
  if(store.projectName){store.projectSettings.excludedThemes=ids;return;}
  try {localStorage.setItem(storageKey,JSON.stringify(ids));} catch { /* Keep the in-memory choice. */ }
 });
 return {groups,uiThemes,activeGroup,groupAppearance,selectGroup,appearances,checked,locked,toggle};
});
