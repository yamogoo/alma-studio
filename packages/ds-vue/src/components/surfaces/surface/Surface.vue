<script setup lang="ts">
import MaterialLayer from './MaterialLayer.vue'
import { useMaterial } from '../../../composables/material'
import type { MaterialValues } from '@alma-tokens/tokens/materials'
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
const props = withDefaults(defineProps<{ material?: string; materialOverrides?: Partial<MaterialValues>; as?:string;disabled?:boolean}>(),{as:'div'})
const surface = useMaterial('Surface', props)
</script>
<template><component :is="ark[as as keyof typeof ark]" :class="`${dsPrefix}-card ${dsPrefix}-surface`" :data-disabled="disabled"><MaterialLayer v-if="surface" :surface="surface" />
    <slot/></component></template>
