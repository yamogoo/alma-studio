import type {EffectBindings} from '../../metaEffects';
import type {InteractionState, ThemeMode} from '../../domain';
import type {Target} from '../../projectInteraction';
export function targetEffects(target:Target|undefined,bindings:EffectBindings|undefined,state:InteractionState,mode:ThemeMode,path:(key:InteractionState)=>string){
  if(!target)return bindings;
  const result={...bindings};
  for(const key of ['default',state] as const){
    const value=target.overrides.cells?.[path(key)]?.[mode];
    if(value===undefined)continue;
    const pair={...bindings?.[key]};
    if(value==='inherit')delete pair[mode];
    else pair[mode]=value;
    result[key]=pair;
  }
  return result;
}
