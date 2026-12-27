<script setup lang="ts">
import Lottie from '../../motion/Lottie.vue'
import {iconMapping} from '../../../icons/animated'
import {onBeforeUnmount,ref,watch} from 'vue'
import { ark } from '@ark-ui/vue/factory'
import { computed, toRaw, type Component } from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import type { IconSize } from '../../../contracts/visual'
import { icons, type AlmaIconName, type IconName } from '../../../icons'
import { useIconLookup } from '../../../icons/libraries'

const props = defineProps<{
  name?: IconName
  source?:string
  strokeWidth?:number
  controlled?:boolean
  icon?: Component
  label?: string
  /** Named sizes follow the theme density. A number sets a fixed pixel size. */
  size?: IconSize | number
  disabled?: boolean
}>()
const { theme } = useAlmaTheme()
const animated=computed(()=>props.source?.startsWith('module://lucideAnimated/')?iconMapping(props.source.split('/').at(-1)!):undefined)
const svg=ref<SVGSVGElement>()
let running:Animation[]=[]
function cancel(){running.forEach(a=>a.cancel());running=[]}
function play(){
 cancel()
 const entry=animated.value
 if(!entry||!svg.value||props.controlled||props.disabled||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const timing={duration:entry.duration,iterations:entry.iterations,easing:'ease-in-out'}
 if(entry.id==='heart')running.push(svg.value.animate({scale:[1,1.08,1]},timing))
 else {
   const [shaft,head]=svg.value.querySelectorAll('path')
   running.push(shaft.animate({scale:['1 1','0.642857 1','1 1']},timing),head.animate({translate:['0px','-3px','0px']},timing))
 }
}
watch([animated,()=>props.controlled],cancel)
onBeforeUnmount(cancel)
const lookup = useIconLookup()
const iconSize = computed(() => props.size ?? theme.value.components.Icon.size)
const dimension = computed(() => {
  const size = iconSize.value
  if (typeof size === 'number') return size
  return `var(--${dsPrefix}-icon-size)`
})
const box = computed(() => {
  const value = typeof dimension.value === 'number' ? dimension.value + 'px' : dimension.value
  return { width: value, height: value }
})
// Some libraries hardcode aria-hidden, so external icons share the slot's accessible wrapper.
const resolved = computed(() => {
  if(props.source?.startsWith('module://lucide/'))return {external:props.icon??lookup('lucide',props.source.slice(16))}
  if (props.icon) return { external: toRaw(props.icon) }
  if (!props.name) return {}
  const parts = props.name.split(':')
  const explicit = parts.length > 1
  const library = explicit ? parts[0] : theme.value.icons.library
  const name = explicit ? parts[1] : parts[0]
  if (library !== 'alma') {
    const external = lookup(library, name)
    if (external || explicit) return { external }
  }
  // A partial library must not remove built-in indicators from DS controls.
  return { builtin: Object.hasOwn(icons, name) ? icons[name as AlmaIconName] : undefined }
})
</script>
<template>
  <ark.span v-if="resolved.builtin" as-child :class="`${dsPrefix}-icon`">
    <component
      :is="resolved.builtin"
      :width="dimension"
      :height="dimension"
      :data-size="iconSize"
      :style="size == null ? undefined : box"
      :aria-label="label"
      :aria-hidden="label ? undefined : true"
      :role="label ? 'img' : undefined"
      :title="label"
      :decorative="!label"
      focusable="false"
      :data-disabled="disabled"
    />
  </ark.span>
  <ark.span v-else :class="`${dsPrefix}-icon`" :aria-label="label" :aria-hidden="label ? undefined : true"
    :role="label ? 'img' : undefined" :data-disabled="disabled"
    :style="size === undefined ? undefined : box"
    :data-size="iconSize">
    <Lottie v-if="source?.startsWith('assets://')" :source="source" :controlled="controlled"/>
    <svg v-else-if="animated" ref="svg" width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      :stroke-width="strokeWidth??2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" @pointerenter="play" @pointerleave="cancel">
     <path v-for="(d,i) in animated.paths" :key="d" :d="d" :style="{transformOrigin:animated.id==='heart'?'center':'5px 12px',
       transform:controlled?(animated.id==='heart'?'scale(calc(1 + .08 * var(--pulse)))':i?'translateX(calc(-3px * var(--pulse)))':'scaleX(calc(1 - .357143 * var(--pulse)))'):undefined,
       '--pulse':'min(calc(2 * var(--motion-progress,0)),calc(2 - 2 * var(--motion-progress,0)))'}"/>
    </svg>
    <component v-else-if="resolved.external" :stroke-width="strokeWidth" :is="resolved.external" aria-hidden="true" focusable="false" />
    <slot v-else />
  </ark.span>
</template>
