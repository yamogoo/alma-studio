<script setup lang="ts">
import { computed, onMounted, ref, watch, watchEffect } from 'vue'
import {useLightingScope} from '../../../composables/lighting'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { glassOptions, useMaterialScene, type useMaterial } from '../../../composables/material'
import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import { materialVariable } from '@alma-tokens/tokens/materials'
import { attachGlass, reserveSurface } from '../../../composables/glassRenderer'

declare const __ALMA_PROCEDURAL__:boolean
const loadProcedure=typeof __ALMA_PROCEDURAL__==='undefined'||__ALMA_PROCEDURAL__?
  ()=>import('../../../composables/proceduralRenderer'):undefined
declare const __ALMA_PAPER__: boolean
const loadMesh = typeof __ALMA_PAPER__==='undefined' || __ALMA_PAPER__
  ? ()=>import('../../../composables/paperRenderer') : undefined
const props = defineProps<{ surface: NonNullable<ReturnType<typeof useMaterial>['value']> }>()
const lights=useLightingScope()
const { quality,resolution,source, reduced, revision, paused, frame, fallback: simulateFallback } = useMaterialScene()
const { theme, mode, density } = useAlmaTheme()
const holder = ref<HTMLElement>()
const renderer = ref<'standard' | 'frostedGlass' | 'webgl' | 'css'>('standard')
const reason = ref('')
const refreshTokens = ref(0)
const resolved = computed(() => {
  const { bindings, mesh, values,procedure } = props.surface
  const host = holder.value
  if ((!bindings&&!procedure) || !host) return { mesh, values,procedure }
  // Read the nearest theme scope, including nested overrides and density.
  void refreshTokens.value
  void theme.value
  void mode.value
  void density.value
  const style = getComputedStyle(host)
  const optics={...values}
  const effect=procedure&&{...procedure,values:{...procedure.values},colors:[...procedure.colors]}
  const paper=mesh&&{...mesh,colors:[...mesh.colors]}
  if(effect)for(const key of ['speed','opacity']){
    const v=host.parentElement?.style.getPropertyValue('--motion-'+key)
    if(v)effect.values[key]=Number(v)
  }
  const palette=effect??paper
  for (const [key,path] of Object.entries(bindings??{})) {
    if (!path) continue
    const raw=style.getPropertyValue(materialVariable(dsPrefix+'.'+path)).trim()
    if (key==='blur' && /^\d+(\.\d+)?px$/.test(raw)) optics.blur={value:parseFloat(raw),unit:'px'}
    else if (key==='tintOpacity' && raw && Number(raw)>=0 && Number(raw)<=1) optics.tintOpacity=Number(raw)
    else if(key.startsWith('procedure.')&&effect&&Number.isFinite(parseFloat(raw))){
      const name=key.slice(10)
      const numeric=parseFloat(raw)
      effect.values[name]=name==='speed'?1/Math.max(.2,numeric*(raw.endsWith('ms')?.001:1)):numeric
    }
    else if (key.startsWith('colors.') && palette && CSS.supports('color',raw)) {
      const ctx=document.createElement('canvas').getContext('2d')
      if (!ctx) return {mesh,values,missing:path}
      ctx.fillStyle=raw
      ctx.fillRect(0,0,1,1)
      palette.colors[Number(key.slice(7))]='#'+Array.from(ctx.getImageData(0,0,1,1).data,
        channel=>channel.toString(16).padStart(2,'0')).join('')
    } else return {mesh,values,missing:path}
  }
  return {mesh:paper,values:optics,procedure:effect}
})
const values = computed(() => resolved.value.values)
const styles = computed(() => ({
  zIndex: -1,
  '--material-blur':values.value.blur.value+'px',
  // Neutral protection is separate from tint so even a transparent state can keep text legible.
  [`--${dsPrefix}-material-protection`]: 'oklch(from currentColor clamp(0, (0.6 - l) * 100, 1) 0 0 / .56)',
  [`--${dsPrefix}-material-opacity`]: values.value.tintOpacity * 100 + '%',
  [`--${dsPrefix}-material-frost`]: values.value.frost * 100 + '%',
  [`--${dsPrefix}-material-filter`]: 'blur(' + values.value.blur.value + 'px) saturate(' + values.value.saturation + ')',
  [`--${dsPrefix}-material-saturation`]: values.value.saturation,
}))
onMounted(() => {
  watchEffect(cleanup=>{
    if(!props.surface.bindings&&!props.surface.procedure)return
    const observer=new MutationObserver(()=>refreshTokens.value++)
    for(let el=holder.value?.parentElement;el;el=el.parentElement)
      observer.observe(el,{attributes:true,attributeFilter:['style','class','data-theme','data-density','data-alma-theme']})
    cleanup(()=>observer.disconnect())
  })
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
  watch([holder, source, disabled, reduced, hidden, () => props.surface.kind, () => props.surface.fallback,
    () => props.surface.unavailable, simulateFallback, () => resolved.value.missing,()=>!!props.surface.procedure],
    ([output, backdrop, preference, opaque, inactive, kind, fallback], _, cleanup) => {
      renderer.value = 'standard'
      reason.value = preference || (opaque ? 'reduced-transparency' : '')
      if (!output || preference || opaque || inactive) return
      function status(value: string) {
        const frosted = kind === 'frostedGlass' || fallback === 'frostedGlass'
        renderer.value = value === 'active' ? 'webgl' : frosted && blur ? 'frostedGlass' : 'standard'
        reason.value = value === 'active' ? '' : value || (blur ? '' : 'blur-unavailable')
      }
      if (resolved.value.missing) return status('unresolved-token: '+resolved.value.missing)
      if (simulateFallback.value) return status('fallback-preview')
      if (kind === 'frostedGlass') return status('')
      if (kind === 'procedural') {
        if(props.surface.unavailable)return status('module-disabled')
        if(props.surface.procedure){
          let ended=false
          let stop:(()=>void)|undefined
          if(!loadProcedure)return status('procedural-unavailable')
          void loadProcedure().then(({mountProcedure})=>{
            if(ended)return
            const adapter=mountProcedure(output,lights,(type,detail)=>{renderer.value=type;reason.value=detail})
            const cancel=watchEffect(()=>{
              const p=resolved.value.procedure
              if(p)adapter.set(p,{quality:quality.value,paused:paused.value,frame:frame.value,resolution:resolution.value})
            })
            stop=()=>{cancel();adapter.destroy()}
          }).catch(()=>{if(!ended)status('procedural-unavailable')})
          cleanup(()=>{ended=true;stop?.()})
          return
        }
        if (!loadMesh) return status('module-disabled')
        if (!window.WebGL2RenderingContext) return status('webgl-unavailable')
        const release=reserveSurface(output)
        if(!release)return status('surface-budget')
        let stopped=false
        let instance:ReturnType<typeof import('../../../composables/paperRenderer').mountMesh> | undefined
        const media=window.matchMedia?.('(prefers-reduced-motion: reduce)')
        const visible=ref(true)
        const sync=()=>{visible.value=!document.hidden&&!media?.matches}
        sync()
        document.addEventListener('visibilitychange',sync)
        media?.addEventListener('change',sync)
        let raf=0
        const stop=watch([resolved,paused,frame,visible],()=>{
          if(!instance||raf)return
          raf=requestAnimationFrame(()=>{
            raf=0
            if(instance && resolved.value.mesh)instance.update(resolved.value.mesh,visible.value&&!paused.value,frame.value)
          })
        },{flush:'post'})
        function dispose(){
          if(stopped)return
          stopped=true
          stop()
          cancelAnimationFrame(raf)
          document.removeEventListener('visibilitychange',sync)
          media?.removeEventListener('change',sync)
          output!.removeEventListener('webglcontextlost',lost,true)
          instance?.destroy()
          release!()
        }
        function lost(){dispose();status('webgl-context-lost')}
        cleanup(dispose)
        output.addEventListener('webglcontextlost',lost,true)
        status('pending')
        void loadMesh().then(({mountMesh})=>{
          if(stopped||!resolved.value.mesh)return
          instance=mountMesh(output,resolved.value.mesh,visible.value&&!paused.value,frame.value)
          status('active')
        }).catch(()=>{if(!stopped){dispose();status('webgl-unavailable')}})
        return
      }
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
  <template v-if="'layers' in surface">
    <MaterialLayer v-for="(layer,index) in surface.layers" :key="index" :surface="layer" />
  </template>
  <span v-else ref="holder" aria-hidden="true" data-material-layer :data-material="surface.id"
    :data-renderer="renderer" :data-material-reason="reason || undefined" :style="styles" />
</template>
