<template><div class="component-specimen" :data-component="id" :data-state="resolved.state"
 @pointerenter="hover=id!=='button'" @pointerleave="resetPointer" @pointercancel="resetPointer"
 @focusin="onFocus" @focusout="focused=false;pressed=false"
 @keydown.space="pressed=true" @keyup.space="pressed=false" @keydown.enter="pressed=true" @keyup.enter="pressed=false">
 <div v-if="resolved.errors.length" role="alert" class="workbench-resolution-errors"><p v-for="error in resolved.errors" :key="error">{{error}}</p></div>
 <ControlParent v-else-if="id==='button'||id==='input'" :parent-style="parentStyle">
  <ResolvedButton v-if="id==='button'" :size="variant.Size" :intent="variant.Intent" :prominence="variant.Prominence"
   :inset-inline-start="variant.InsetInlineStart" :inset-inline-end="variant.InsetInlineEnd"
   :treatment="variant.Treatment" :state="resolved.state" :styles="resolved.styles" :radius-strategy="variant.RadiusStrategy" :content="content" :disabled="resolved.disabled"
   @pointerenter="hover=true" @pointerleave="resetPointer" @pointerdown="focused=false;pressed=true" @pointerup="pressed=false"
   @activate="activations++"/>
  <ResolvedInput v-else v-model="content.value" :styles="resolved.styles" :radius-strategy="variant.RadiusStrategy"
   :content="content" :disabled="resolved.disabled" :invalid="variant.Variant==='error-outline'">
   <template v-if="content.actions" #trailing-slot>
    <Button class="resolved-inline-action" :style="actionStyle" :disabled="resolved.disabled" aria-label="Clear input value" @click="content.value=''">×</Button>
   </template>
  </ResolvedInput>
 </ControlParent>
 <ResolvedTextInput v-else-if="id==='textInput'" v-model="content.value" :styles="resolved.styles" :content="content" :disabled="resolved.disabled" :invalid="variant.IsError==='true'" :clearable="resolved.state==='selected'||resolved.focus" :action-style="actionStyle"/>
 <ResolvedPasswordInput v-else-if="id==='passwordInput'" v-model="content.value" :masked="variant.IsMasked==='true'" @update:masked="$emit('variant','IsMasked',String($event))" :styles="resolved.styles" :content="content" :invalid="variant.IsError==='true'" :action-style="actionStyle"/>
 <ResolvedIcon v-else-if="id==='icon'" :name="content.glyph" :data-size="variant.Size" :style="resolved.styles.root"/>
 <ResolvedTooltip v-else-if="id==='tooltip'" v-model:open="content.open" :styles="resolved.styles" :content="content" :trigger-style="buttonStyle"/>
 <ResolvedCard v-else-if="id==='card'" :styles="resolved.styles" :content="content"/>
 <span class="workbench-sr-only" role="status">{{activations?`Activated ${activations} times`:''}}</span>
 </div></template>
<script setup lang="ts">
import ControlParent from './renderers/ControlParent.vue';
import {CONTROL_SIZES} from '../../semanticPath';
import {computed,ref,watch} from 'vue';import {Button} from '@alma-tokens/ds-vue';import {useThemeBuilderStore} from '../store';import {resolveSpecimen,type SpecimenContext} from './resolveSpecimen';import {componentSpecification,type ComponentId,type Variant,type SpecimenContent} from './specifications';
import ResolvedButton from './renderers/ResolvedButton.vue';import ResolvedInput from './renderers/ResolvedInput.vue';import ResolvedTextInput from './renderers/ResolvedTextInput.vue';import ResolvedPasswordInput from './renderers/ResolvedPasswordInput.vue';import ResolvedIcon from './renderers/ResolvedIcon.vue';import ResolvedTooltip from './renderers/ResolvedTooltip.vue';import ResolvedCard from './renderers/ResolvedCard.vue';
const props=defineProps<{id:ComponentId;variant:Variant;content:SpecimenContent;natural:boolean;context:SpecimenContext}>(),emit=defineEmits<{variant:[axis:string,value:string];resolved:[value:ReturnType<typeof resolveSpecimen>]}>(),store=useThemeBuilderStore(),hover=ref(false),pressed=ref(false),focused=ref(false),activations=ref(0);
function resetPointer(){hover.value=false;pressed.value=false;}
function onFocus(event:FocusEvent){
 focused.value=props.id!=='button'||(event.target instanceof HTMLElement&&event.target.matches(':focus-visible'));
}
const runtimeState=computed(()=>!props.natural?undefined:props.id==='button'&&pressed.value?'pressed':focused.value?'focused':hover.value?'hover':'default');
const resolved=computed(()=>resolveSpecimen(props.id,props.variant,store.generated,store.config,{...props.context,runtimeState:runtimeState.value}));
const parentStyle=computed(()=>{
 if(props.variant.RadiusStrategy!=='harmonic')return;
 const index=CONTROL_SIZES.findIndex(size=>size===props.variant.Size);
 const size=CONTROL_SIZES[Math.min(index+1,CONTROL_SIZES.length-1)];
 const parent:Variant={...componentSpecification('button').defaults,Size:size,Intent:'neutral',Treatment:'subtle',Prominence:'high',RadiusStrategy:'system',State:'default'};
 const specimen=resolveSpecimen('button',parent,store.generated,store.config,{...props.context,runtimeState:'default'});
 return specimen.errors.length?undefined:specimen.styles.root;
});
const buttonStyle=computed(()=>{const variant:Variant={...componentSpecification('button').defaults,Size:'sm',Intent:'action',RadiusStrategy:'full'};return resolveSpecimen('button',variant,store.generated,store.config,props.context).styles.root;});
const actionStyle=computed(()=>({...buttonStyle.value,minHeight:'auto',paddingBlock:'0',paddingInlineStart:'0',paddingInlineEnd:'0'}));
watch(resolved,value=>emit('resolved',value),{immediate:true});watch(()=>props.id,()=>{hover.value=false;focused.value=false;pressed.value=false});
</script>
