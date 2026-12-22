import {computed} from 'vue';
import {useThemeBuilderStore} from './store';
import {useTokenAuthoring} from './useTokenAuthoring';
import {effectStyle,metaEffects} from './metaEffects';
import type {ThemeMode} from './domain';

export function useEffectPreview() {
  const store=useThemeBuilderStore(),catalog=useTokenAuthoring();
  const effects=computed(()=>metaEffects(store.config));
  function preview(key:string,mode:ThemeMode,density:string=store.config.axes!.selection.density) {
    return effectStyle(effects.value[key],mode,id=>{
      const value=catalog.resolved(id.replace(/^colors\/roles\//,''),id.startsWith('component/')?density:mode);
      if(typeof value==='number'||typeof value==='string')return value;
    });
  }
  return {effects,preview};
}
