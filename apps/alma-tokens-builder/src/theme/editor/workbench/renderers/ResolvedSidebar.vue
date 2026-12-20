<template><Sidebar class="resolved-sidebar" width="auto" :style="style"><header><slot name="identity"/></header><nav aria-label="Application navigation"><ResolvedActionSurface v-for="item in items" :key="item" :styles="itemStyles" :selected="selected===item" @activate="$emit('select',item)">{{item}}</ResolvedActionSurface></nav><template #bottom><slot name="bottom"/></template></Sidebar></template>
<script setup lang="ts">
import {Sidebar} from '@alma-tokens/ds-vue';import type {CSSProperties} from 'vue';import type {SceneState} from '../scene-resolution';import ResolvedActionSurface from './ResolvedActionSurface.vue';
defineProps<{style:CSSProperties;itemStyles:Record<SceneState,CSSProperties>;items:string[];selected:string}>();defineEmits<{select:[value:string]}>();
</script>
