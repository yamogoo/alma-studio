<template><div class="component-specimen" :data-component="id" :data-state="resolved.state" @pointerenter="hover=true" @pointerleave="hover=false;pressed=false" @pointerdown="pressed=true" @pointerup="pressed=false" @focusin="focused=true" @focusout="focused=false" @keydown.space="pressed=true" @keyup.space="pressed=false" @keydown.enter="pressed=true" @keyup.enter="pressed=false">
 <div v-if="resolved.errors.length" role="alert" class="workbench-resolution-errors"><p v-for="error in resolved.errors" :key="error">{{error}}</p></div>
 <ResolvedButton v-else-if="id==='button'" :styles="resolved.styles" :content="content" :disabled="resolved.disabled" @activate="activations++"/>
 <ResolvedInput v-else-if="id==='input'" v-model="content.value" :styles="resolved.styles" :content="content" :disabled="resolved.disabled" :invalid="variant.Variant==='error-outline'"><template v-if="content.actions" #trailing-slot><Button class="resolved-inline-action" :style="actionStyle" :disabled="resolved.disabled" aria-label="Clear input value" @click="content.value=''">×</Button></template></ResolvedInput>
 <ResolvedTextInput v-else-if="id==='textInput'" v-model="content.value" :styles="resolved.styles" :content="content" :disabled="resolved.disabled" :invalid="variant.IsError==='true'" :clearable="resolved.state==='selected'||resolved.focus" :action-style="actionStyle"/>
 <ResolvedPasswordInput v-else-if="id==='passwordInput'" v-model="content.value" :masked="variant.IsMasked==='true'" @update:masked="$emit('variant','IsMasked',String($event))" :styles="resolved.styles" :content="content" :invalid="variant.IsError==='true'" :action-style="actionStyle"/>
 <ResolvedIcon v-else-if="id==='icon'" :name="content.glyph" :style="resolved.styles.root"/>
 <ResolvedTooltip v-else-if="id==='tooltip'" v-model:open="content.open" :styles="resolved.styles" :content="content" :trigger-style="buttonStyle"/>
 <ResolvedCard v-else-if="id==='card'" :styles="resolved.styles" :content="content"/>
 <span class="workbench-sr-only" role="status">{{activations?`Activated ${activations} times`:''}}</span>
 </div></template>
<script setup lang="ts">
import {computed,ref,watch} from 'vue';import {Button} from '@alma-tokens/ds-vue';import {useThemeBuilderStore} from '../store';import {resolveSpecimen,type SpecimenContext} from './resolve-specimen';import {componentSpecification,type ComponentId,type Variant,type SpecimenContent} from './specifications';
import ResolvedButton from './renderers/ResolvedButton.vue';import ResolvedInput from './renderers/ResolvedInput.vue';import ResolvedTextInput from './renderers/ResolvedTextInput.vue';import ResolvedPasswordInput from './renderers/ResolvedPasswordInput.vue';import ResolvedIcon from './renderers/ResolvedIcon.vue';import ResolvedTooltip from './renderers/ResolvedTooltip.vue';import ResolvedCard from './renderers/ResolvedCard.vue';
const props=defineProps<{id:ComponentId;variant:Variant;content:SpecimenContent;natural:boolean;context:SpecimenContext}>(),emit=defineEmits<{variant:[axis:string,value:string];resolved:[value:ReturnType<typeof resolveSpecimen>]}>(),store=useThemeBuilderStore(),hover=ref(false),pressed=ref(false),focused=ref(false),activations=ref(0);
const runtimeState=computed(()=>!props.natural?undefined:props.id==='button'&&pressed.value?'pressed':focused.value?'focused':hover.value?'hover':'default');
const resolved=computed(()=>resolveSpecimen(props.id,props.variant,store.generated,store.config,{...props.context,runtimeState:runtimeState.value}));
const buttonStyle=computed(()=>{const variant={...componentSpecification('button').defaults,Size:'sm',Intent:'action',RadiusStrategy:'full'};return resolveSpecimen('button',variant,store.generated,store.config,props.context).styles.root;});
const actionStyle=computed(()=>({...buttonStyle.value,minHeight:'auto',paddingBlock:'0',paddingInline:'0'}));
watch(resolved,value=>emit('resolved',value),{immediate:true});watch(()=>props.id,()=>{hover.value=false;focused.value=false;pressed.value=false});
</script>
