<script setup lang="ts">
import { computed, onMounted, ref, watch, watchEffect } from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { glassOptions, useMaterialScene, type useMaterial } from '../../../composables/material'
import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import { attachGlass } from '../../../composables/glassRenderer'

const props = defineProps<{ surface: NonNullable<ReturnType<typeof useMaterial>['value']> }>()
const { source, reduced, revision } = useMaterialScene()
const { theme, mode, density } = useAlmaTheme()
const holder = ref<HTMLElement>()
const renderer = ref<'standard' | 'frostedGlass' | 'webgl'>('standard')
const reason = ref('')
const values = computed(() => props.surface.values)
const styles = computed(() => ({
  zIndex: -1,
  // Neutral protection is separate from tint so even a transparent state can keep text legible.
  [`--${dsPrefix}-material-protection`]: 'oklch(from currentColor clamp(0, (0.6 - l) * 100, 1) 0 0 / .56)',
  [`--${dsPrefix}-material-opacity`]: values.value.tintOpacity * 100 + '%',
  [`--${dsPrefix}-material-frost`]: values.value.frost * 100 + '%',
  [`--${dsPrefix}-material-filter`]: 'blur(' + values.value.blur.value + 'px) saturate(' + values.value.saturation + ')',
  [`--${dsPrefix}-material-saturation`]: values.value.saturation,
}))
onMounted(() => {
  const disabled = ref('')
  const hidden = ref(false)
  watchEffect(cleanup => {
    const hide = () => { hidden.value = true }
    const show = () => { hidden.value = false }
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', show)
    cleanup(() => {
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', show)
    })
  })
  const preferences = ['forced-colors: active', 'prefers-reduced-transparency: reduce']
    .map(q => window.matchMedia?.('(' + q + ')')).filter(Boolean)
  const sync = () => { disabled.value = preferences.find(q => q.matches)?.media ?? '' }
  watchEffect(cleanup => {
    sync()
    preferences.forEach(q => q.addEventListener('change', sync))
    cleanup(() => preferences.forEach(q => q.removeEventListener('change', sync)))
  })
  const blur = ['backdrop-filter', '-webkit-backdrop-filter'].some(key => window.CSS?.supports(key, 'blur(1px)'))
  watch([holder, source, disabled, reduced, hidden, () => props.surface.kind, () => props.surface.fallback],
    ([output, backdrop, preference, opaque, inactive, kind, fallback], _, cleanup) => {
      renderer.value = 'standard'
      reason.value = preference || (opaque ? 'reduced-transparency' : '')
      if (!output || preference || opaque || inactive) return
      function status(value: string) {
        const frosted = kind === 'frostedGlass' || fallback === 'frostedGlass'
        renderer.value = value === 'active' ? 'webgl' : frosted && blur ? 'frostedGlass' : 'standard'
        reason.value = value === 'active' ? '' : value || (blur ? '' : 'blur-unavailable')
      }
      if (kind === 'frostedGlass') return status('')
      if (!backdrop) return status('missing-backdrop')
      const panel = output.parentElement!
      if (panel.contains(backdrop) || backdrop.contains(panel) || backdrop.ownerDocument !== output.ownerDocument ||
          backdrop.matches('body, html, iframe, video') || backdrop.querySelector('iframe, video, [data-material-layer]'))
        return status('invalid-backdrop')
      status('pending')
      const connection = attachGlass(output, backdrop, geometry => glassOptions(values.value, geometry), status)
      const stop = watch([values, density], () => connection.update(), { flush: 'post' })
      const pixels = () => {
        const { tokens, modes, backgrounds, gradients } = theme.value.overrides
        return JSON.stringify([tokens, backgrounds, gradients, modes?.light?.tokens, modes?.dark?.tokens,
          modes?.light?.backgrounds, modes?.dark?.backgrounds])
      }
      const redraw = watch([mode, pixels, revision], () => connection.refresh(), { flush: 'post' })
      cleanup(() => { stop(); redraw(); connection.destroy() })
    }, { immediate: true, flush: 'post' })
})
</script>

<template>
  <span ref="holder" aria-hidden="true" data-material-layer :data-material="surface.id"
    :data-renderer="renderer" :data-material-reason="reason || undefined" :style="styles" />
</template>
