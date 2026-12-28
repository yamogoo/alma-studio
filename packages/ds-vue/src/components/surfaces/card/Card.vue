<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import {cardSeparator,provideSurfaceSeparator} from '../../../composables/surfaceBorder'
import {useAlmaTheme} from '../../../composables/useAlmaTheme'
import Surface from '../surface/Surface.vue'
defineOptions({ name: 'Card' })
const {theme}=useAlmaTheme()
const props=defineProps<{intent?:string;treatment?:import('../../../composables/cardSurface').CardTreatment;material?:string}>()
provideSurfaceSeparator(()=>cardSeparator(props.intent??'neutral',props.treatment??'solid'))
defineSlots<{ default(): unknown }>()
</script>
<template>
  <Surface v-if="intent || treatment || material || theme.overrides.cardSurface?.revision===50" :intent="intent" data-slot="card" :treatment="treatment" :material="material"><slot /></Surface>
  <ark.div v-else data-slot="card" :class="`${dsPrefix}-card`"><slot /></ark.div>
</template>
