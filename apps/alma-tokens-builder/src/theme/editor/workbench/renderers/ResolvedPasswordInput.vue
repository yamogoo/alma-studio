<template><ResolvedInput :item="item" v-model="value" :styles="styles" :content="content" :type="masked?'password':'text'" :invalid="invalid" :disabled="disabled" label="Password input specimen"><template #trailing-slot><Button class="resolved-inline-action" :style="actionStyle" :disabled="disabled" :aria-label="masked?'Show password':'Hide password'" :aria-pressed="!masked" @click="masked=!masked"><ResolvedIcon :name="masked?'eye':'eyeOff'" :style="styles.icon"/></Button></template></ResolvedInput></template>
<script setup lang="ts">
import type { Composition } from '../product/brand';

import {Button} from '@alma-tokens/ds-vue';import type {CSSProperties} from 'vue';import type {SpecimenContent} from '../specifications';import ResolvedInput from './ResolvedInput.vue';import ResolvedIcon from './ResolvedIcon.vue';
defineProps<{item?: Composition;styles:Record<string,CSSProperties>;content:SpecimenContent;disabled?:boolean;invalid?:boolean;actionStyle?:CSSProperties}>();const value=defineModel<string>({required:true}),masked=defineModel<boolean>('masked',{required:true});
</script>
