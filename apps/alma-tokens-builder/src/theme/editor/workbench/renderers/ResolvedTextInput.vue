<template><ResolvedInput :item="item" v-model="value" :styles="styles" :content="content" :disabled="disabled" :invalid="invalid" label="Text input specimen"><template v-if="clearable&&value&&!disabled" #trailing-slot><Button class="resolved-inline-action" :style="actionStyle" aria-label="Clear input" @click="value=''">×</Button></template></ResolvedInput></template>
<script setup lang="ts">
import type { Composition } from '../product/brand';

import {Button} from '@alma-tokens/ds-vue';import type {CSSProperties} from 'vue';import type {SpecimenContent} from '../specifications';import ResolvedInput from './ResolvedInput.vue';
defineProps<{item?: Composition;styles:Record<string,CSSProperties>;content:SpecimenContent;disabled?:boolean;invalid?:boolean;clearable?:boolean;actionStyle?:CSSProperties}>();const value=defineModel<string>({required:true});
</script>
