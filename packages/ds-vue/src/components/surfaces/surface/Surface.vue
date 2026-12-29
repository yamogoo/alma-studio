<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import {useCardSurface,type CardTreatment,type ItemPaintState} from '../../../composables/cardSurface'
import {cardSeparator,provideSurfaceSeparator} from '../../../composables/surfaceBorder'
import MaterialLayer from './MaterialLayer.vue'
import { useMaterial } from '../../../composables/material'
import type { MaterialValues } from '@alma-tokens/tokens/materials'
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
const props = withDefaults(defineProps<{ intent?:string; paintState?:ItemPaintState; compositionIntent?:CompositionIntent; fillOpacity?:number; backgroundToken?:string; foregroundToken?:string; opacityToken?:string; treatment?:CardTreatment; material?: string; materialOverrides?: Partial<MaterialValues>; as?:string;disabled?:boolean}>(),{as:'div'})
const surface = useMaterial('Surface', props)
const channels=useCardSurface(props)
provideSurfaceSeparator(()=>cardSeparator(props.intent??'neutral',props.treatment??'solid',props.paintState,props.compositionIntent))
</script>
<template><component :is="ark[as as keyof typeof ark]" :class="`${dsPrefix}-card ${dsPrefix}-surface`" :data-disabled="disabled" :style="channels" :data-fill-opacity="fillOpacity" :data-card-surface="channels?'':undefined" :data-panel-treatment="treatment" :data-composition-intent="compositionIntent"><MaterialLayer v-if="surface" :surface="surface" />
    <slot/></component></template>

<style src="../../../styles/recipes/surface.scss" lang="scss" scoped />
