import {computed,ref,shallowRef,watch} from 'vue';
import {useThemeBuilderStore} from './store';
import {requestService} from './services';
import {emptyScopes,type ThemeScopes} from './themeScopes';
import {activeSyntaxScopes,scopeRegistry,type ScopeData} from './scopeColors';

export function useScopeDefinitions(){
 const store=useThemeBuilderStore();
 const scopes=computed(()=>store.config.themes.default?.scopes??emptyScopes());
 const colors=computed(()=>[...store.generated.colors,...store.generated.colorRoles]);
 const registry=computed(()=>scopeRegistry(store.config,colors.value,scopes.value));
 const error=ref('');
 function edit(change:(draft:ThemeScopes)=>void){
  try{
   const draft:ThemeScopes=JSON.parse(JSON.stringify(scopes.value));
   change(draft);
   scopeRegistry(store.config,colors.value,draft);
   store.editTokens(()=>{(store.config.themes.default??={}).scopes=draft});
   error.value='';
   return true;
  }catch(e){error.value=String(e);return false}
 }
 return {scopes,registry,edit,error,colors};
}

export function useScopeColors(always:boolean|(()=>boolean)=false){
 const store=useThemeBuilderStore();
 const {scopes,registry,edit,error,colors}=useScopeDefinitions();
 const busy=ref(false);
 const styles=shallowRef<Omit<ScopeData,'scopes'>>();
 // Root choices and instance assignments never change the compiled definitions.
 const source=computed(()=>{
  if(!(typeof always==='function'?always():always)&&!store.config.themes.default?.scopes)return '';
  const {themes,...config}=store.config;
  const selected={...themes.default,scopes:{...emptyScopes(),definitions:scopes.value.definitions}};
  return JSON.stringify({...config,themes:{...themes,default:selected}});
 });
 watch(source,async (raw,_,cleanup)=>{
  if(!raw){styles.value=undefined;busy.value=false;return}
  const abort=new AbortController();
  cleanup(()=>abort.abort());
  busy.value=true;
  try {
   styles.value=await requestService('scopeStyles',JSON.parse(raw),abort.signal);
   error.value='';
  }catch(e){if(!abort.signal.aborted)error.value=String(e)}
  finally{if(!abort.signal.aborted)busy.value=false}
 },{immediate:true});
 const data=computed(()=>styles.value&&({...styles.value,scopes:activeSyntaxScopes(store.config,scopes.value)}));
 return {scopes,data,registry,busy,error,edit,colors};
}
