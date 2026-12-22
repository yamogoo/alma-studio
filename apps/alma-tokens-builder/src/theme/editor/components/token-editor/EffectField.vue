<script setup lang="ts">
import {computed} from 'vue';
import {Select,Text} from '@alma-tokens/ds-vue';
import type {InteractionState,ThemeMode} from '../../domain';
import {effectReference,metaEffects,type EffectBindings} from '../../metaEffects';
import {useThemeBuilderStore} from '../../store';

const props=defineProps<{bindings?:EffectBindings;state:InteractionState;mode:ThemeMode;label:string;fallback?:string}>();
const emit=defineEmits<{change:[value:EffectBindings]}>();
const store=useThemeBuilderStore();
const library=computed(()=>metaEffects(store.config));
const value=computed(()=>props.bindings?.[props.state]?.[props.mode]??(props.state==='default'?props.fallback??'none':'inherit'));
const selected=computed(()=>library.value[effectReference(props.bindings,props.state,props.mode,props.fallback)]);
const items=computed(()=>[
  ...(props.state!=='default'?[{value:'inherit',label:'Default · '+(library.value[props.bindings?.default?.[props.mode]??'']?.label??'None')}]:[]),
  ...(!props.fallback?[{value:'none',label:'None'}]:[]),
  ...Object.entries(library.value).filter(([,effect])=>!props.fallback||effect.type==='shadow')
    .map(([value,effect])=>({value,label:effect.label,metaLabel:effect.type})),
]);
function write(value:string){
  const bindings={...props.bindings},pair={...bindings[props.state]};
  if(value==='inherit'||value===props.fallback)delete pair[props.mode];
  else pair[props.mode]=value;
  if(Object.keys(pair).length)bindings[props.state]=pair;
  else delete bindings[props.state];
  emit('change',bindings);
}
</script>
<template>
  <Select size="sm" :aria-label="label" :model-value="value" :items="items" @update:model-value="write"/>
  <Text v-if="selected" variant="body-sm" color="secondary">{{selected.type}} · {{selected[mode].blur}}{{selected.level?'× depth':'px'}}</Text>
</template>
