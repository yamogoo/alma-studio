<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import Tooltip from '../../overlays/tooltip/Tooltip.vue'
import IconButton from '../icon-button/IconButton.vue'
withDefaults(defineProps<{label?:string;disabled?:boolean;size?:'sm'|'md'|'lg'|'xl';radiusStrategy?:RadiusStrategy}>(),{label:'More information',size:'sm'})
</script>
<template><Tooltip open-on-click><IconButton name="help" :label="label" :disabled="disabled" :size="size" :radius-strategy="radiusStrategy"/><template #content><slot name="content"><slot/></slot></template></Tooltip></template>
