<template>
  <div class="background-effect-settings">
    <Field label="Background opacity limit">
      <EnumTokenCell :model-value="settings.opacity ?? 'inherit'" :options="opacityOptions" label="Background opacity limit" @update:model-value="write('opacity',$event)"/>
    </Field>
    <Field label="Backdrop blur">
      <EnumTokenCell :model-value="settings.blur ?? 'none'" :options="blurOptions" label="Backdrop blur" @update:model-value="write('blur',$event)"/>
    </Field>
  </div>
</template>
<script setup lang="ts">
import {computed} from 'vue';
import {Field} from '@alma-tokens/ds-vue';
import EnumTokenCell from './EnumTokenCell.vue';
import {useThemeBuilderStore} from '../../store';
import {backgroundEffectId,type BackgroundAppearance,type BackgroundEffectOwner} from '../../backgroundEffects';
const props=defineProps<{owner:BackgroundEffectOwner}>();
const store=useThemeBuilderStore();
const appearance=computed(()=>store.config.axes!.appearance[store.previewAppearance]!);
const settings=computed(()=>appearance.value.backgrounds?.[backgroundEffectId(props.owner)]??{});
const opacityOptions=computed(()=>[{value:'inherit',label:'Inherit'},...store.generated.foundations.filter(token=>token.kind==='opacity').map(token=>({value:token.name,label:`${Math.round(token.value*100)}% · ${token.name}`}))]);
const blurOptions=computed(()=>[
  {value:'none',label:'None'},
  ...store.generated.foundations
    .filter(token=>token.kind==='blur'||(token.kind==='sizing'&&token.name===settings.value.blur))
    .map(token=>({value:token.name,label:`${token.value}px · ${token.name}` }))
]);
function write(property:keyof BackgroundAppearance,reference:string){
  const options=property==='blur'?blurOptions.value:opacityOptions.value;
  if(!options.some(option=>option.value===reference))return;
  store.editTokens(()=>{
    const backgrounds=appearance.value.backgrounds??={};
    const current=backgrounds[backgroundEffectId(props.owner)]??={};
    if(reference==='inherit'||reference==='none')delete current[property];else current[property]=reference;
  });
}
</script>
<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.background-effect-settings {display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--#{$prefix}-sizing-spacing-7);}
</style>
