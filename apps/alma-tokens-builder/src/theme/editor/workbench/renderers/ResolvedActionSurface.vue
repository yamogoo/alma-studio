<template><Button class="resolved-action-surface" :style="styles[state]" :disabled="disabled" :aria-current="selected?'page':undefined" @pointerenter="hover=true" @pointerleave="hover=false;pressed=false" @pointerdown="pressed=true" @pointerup="pressed=false" @focus="focused=true" @blur="focused=false;pressed=false" @keydown.space="pressed=true" @keyup.space="pressed=false" @keydown.enter="pressed=true" @keyup.enter="pressed=false" @click="$emit('activate')"><slot/></Button></template>
<script setup lang="ts">
import {computed,ref,type CSSProperties} from 'vue';import {Button} from '@alma-tokens/ds-vue';import type {SceneState} from '../scene-resolution';
const props=defineProps<{styles:Record<SceneState,CSSProperties>;selected?:boolean;disabled?:boolean}>();defineEmits<{activate:[]}>();const hover=ref(false),pressed=ref(false),focused=ref(false);
const state=computed(()=>props.disabled?'disabled':pressed.value?'pressed':focused.value?'focused':hover.value?'hover':props.selected?'selected':'default');
</script>
