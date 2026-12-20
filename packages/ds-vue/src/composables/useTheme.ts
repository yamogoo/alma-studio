import { applyTheme } from './theme';
import {computed,ref,watch,type ComputedRef,type Ref} from 'vue';
export type ThemeMode='light'|'dark'|'system';
export type ResolvedTheme='light'|'dark';
export type SystemModeSource='os';
export interface UseThemeOptions{systemModeSource?:SystemModeSource;defaultThemeMode?:ThemeMode;}
export interface UseThemeReturn{themeMode:Ref<ThemeMode>;resolvedTheme:ComputedRef<ResolvedTheme>;isLight:ComputedRef<boolean>;isDark:ComputedRef<boolean>;setThemeMode:(mode:ThemeMode)=>void;toggleTheme:()=>void;initTheme:()=>void;}
const themeMode=ref<ThemeMode>('system'),osDark=ref(false);
const resolvedTheme=computed<ResolvedTheme>(()=>themeMode.value==='system'?(osDark.value?'dark':'light'):themeMode.value);
let initialized=false;
const valid=(value:unknown):value is ThemeMode=>value==='light'||value==='dark'||value==='system';
function apply(){if(typeof document==='undefined')return;applyTheme(resolvedTheme.value);}
export function useTheme(options:UseThemeOptions={}):UseThemeReturn{
 function initTheme(){if(initialized||typeof window==='undefined')return;initialized=true;try{const saved=localStorage.getItem('alma.theme-mode');themeMode.value=valid(saved)?saved:options.defaultThemeMode??'system';}catch{themeMode.value=options.defaultThemeMode??'system';}const media=window.matchMedia('(prefers-color-scheme: dark)');osDark.value=media.matches;media.addEventListener('change',event=>{osDark.value=event.matches;apply();});watch(themeMode,()=>{try{localStorage.setItem('alma.theme-mode',themeMode.value);}catch{}apply();});apply();}
 function setThemeMode(mode:ThemeMode){if(valid(mode))themeMode.value=mode;}
 return{themeMode,resolvedTheme,isLight:computed(()=>resolvedTheme.value==='light'),isDark:computed(()=>resolvedTheme.value==='dark'),setThemeMode,toggleTheme:()=>setThemeMode(resolvedTheme.value==='light'?'dark':'light'),initTheme};
}
