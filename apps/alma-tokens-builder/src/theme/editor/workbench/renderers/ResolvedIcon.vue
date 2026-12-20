<template><Icon class="resolved-icon" :style="style"><component v-if="glyph" :is="glyph.component"/><span v-else role="alert">Missing glyph: {{name}}</span></Icon></template>
<script setup lang="ts">
import {computed,type CSSProperties} from 'vue';
import {Icon} from '@alma-tokens/ds-vue';
import {WORKBENCH_GLYPHS} from '../icons';
const props=defineProps<{name:string;style?:CSSProperties}>();
const glyph=computed(()=>WORKBENCH_GLYPHS.find(glyph=>glyph.id===props.name));
</script>
