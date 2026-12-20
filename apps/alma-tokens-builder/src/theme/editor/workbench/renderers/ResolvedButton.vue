<template><Button class="resolved-button" :style="styles.root" :disabled="disabled" :aria-label="content.label||'Button'" @click="$emit('activate')"><template v-if="content.leading" #leading-slot><ResolvedIcon :name="content.glyph" :style="styles.icon"/></template><span v-if="content.showLabel">{{content.label}}</span><template v-if="content.trailing" #trailing-slot><ResolvedIcon :name="content.glyph" :style="styles.icon"/></template></Button></template>
<script setup lang="ts">
import {Button} from '@alma-tokens/ds-vue';
import type {CSSProperties} from 'vue';
import type {SpecimenContent} from '../specifications';
import ResolvedIcon from './ResolvedIcon.vue';
defineProps<{styles:Record<string,CSSProperties>;content:SpecimenContent;disabled?:boolean}>();defineEmits<{activate:[]}>();
</script>
