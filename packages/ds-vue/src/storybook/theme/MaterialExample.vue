<script setup lang="ts">
import { computed, onMounted, ref, watchEffect } from 'vue'
import { AlmaThemeProvider, Button, Popover, Surface, provideMaterialScene, type MaterialConfig } from '../../index'
import { presets } from '@alma-tokens/tokens/materials'

const props = withDefaults(defineProps<{
  mode?: 'light' | 'dark'
  config?: MaterialConfig
  preset?: string
  count?: number
  diagnostics?: boolean
  disabledSource?: boolean
  reduced?: boolean
}>(), { mode: 'light', preset: 'floatingChrome', count: 1 })
const selection = ref('')
const selected = computed(() => selection.value || props.preset)
const source = ref<HTMLElement>()
const scene = ref<HTMLElement>()
const inspect = ref(props.diagnostics)
const status = ref('')
const revision = ref(0)
const pressed = ref(false)
const names = ['Northwind', 'Blue hour', 'Clay', 'Orchid', 'Linen', 'Rain', 'Dune', 'Fern']
provideMaterialScene({ source: () => props.disabledSource ? null : source.value, reducedTransparency: () => props.reduced })
onMounted(() => watchEffect(cleanup => {
  if (!inspect.value) return
  const read = () => {
    status.value = Array.from(scene.value!.querySelectorAll<HTMLElement>('[data-material-layer]'),
      n => [n.dataset.renderer, n.dataset.materialReason].filter(Boolean).join(' · ')).join(' / ') || 'standard'
  }
  read()
  const observer = new MutationObserver(read)
  observer.observe(scene.value!, { subtree: true, childList: true, attributeFilter: ['data-renderer', 'data-material-reason'] })
  cleanup(() => observer.disconnect())
}))
</script>

<template>
  <div class="material-example">
    <div class="switches">
      <label>Surface
        <select v-model="selection" aria-label="Compare material">
          <option value="">Preset · {{ preset }}</option>
          <option value="none">Standard</option>
          <option v-for="(item, id) in presets(config ?? {})" :key="id" :value="id">{{ item.label || id }}</option>
        </select>
      </label>
      <button type="button" @click="revision++">Update rows</button>
      <label><input v-model="inspect" type="checkbox"> Diagnostics</label>
      <output v-if="inspect">{{ status }}</output>
    </div>
    <AlmaThemeProvider :mode="mode" :overrides="config">
      <div ref="scene" class="scene" :class="mode">
        <div class="scroll" tabindex="0" aria-label="Collections">
          <div ref="source" class="rows" :class="{ revised: revision % 2 }">
            <div v-for="i in 36" :key="i" class="row">
              <span>{{ String(i).padStart(2, '0') }}</span>
              <i :style="{ backgroundColor: 'hsl(' + (i * 47 + revision * 100) + ' 74% 52%)' }" />
              <b>{{ names[(i + revision) % names.length] }}</b>
              <span>{{ 37 + i * 3 }} items</span>
              <span>{{ i % 3 ? 'Published' : 'Draft' }}</span>
            </div>
          </div>
        </div>
        <Surface v-for="i in count" :key="i" as="section" class="toolbar" :material="selected"
          :style="{ top: 52 + (i - 1) * 84 + 'px' }" aria-label="FloatingToolbar">
          <Button material="none" intent="action" treatment="transparent" :pressed="pressed" @click="pressed = !pressed">
            <template #leading-slot>↶</template>Undo
          </Button>
          <Popover title="Settings" :material="config?.materialRecipes?.Popover?.material ?? config?.components?.Popover?.defaults?.material ?? selected">
            <template #trigger><Button material="none" intent="neutral" treatment="subtle">Settings</Button></template>
            <Button material="none" disabled>Archived</Button>
          </Popover>
          <Button material="none" intent="accent" @click="revision++">Save<template #trailing-slot>↗</template></Button>
        </Surface>
      </div>
    </AlmaThemeProvider>
  </div>
</template>

<style scoped>
.material-example { font: 14px/1.45 system-ui; min-width: 0; }
.switches, .switches label { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.switches { margin-block: 12px; }
.switches button, select { color: inherit; font: inherit; background: transparent; border: 1px solid #8887; border-radius: 6px; padding: 5px 8px; }
.scene { position: relative; isolation: isolate; color: #1b2330; --paper: #f8fafc; --rule: #38475c; }
.dark { color: #eef2f8; --paper: #141823; --rule: #bac6dd; }
.scroll { height: 380px; overflow: auto; border-radius: 12px; }
.rows { background: var(--paper); }
.row { height: 46px; display: grid; grid-template-columns: 26px 26px 1fr 1fr 1fr; gap: 10px; align-items: center; padding: 0 14px; border-bottom: 1px solid #8885; }
.row i { height: 26px; border-radius: 6px; }
.row:nth-child(3n) { background: repeating-linear-gradient(90deg,transparent 0 14px,var(--rule) 14px 16px); }
.revised .row:nth-child(3n) { background: #e56237; }
.row span, .row b { width: fit-content; background: var(--paper); }
.toolbar { position: absolute; left: 50%; transform: translateX(-50%); flex-direction: row; gap: 6px; align-items: center; padding: 12px; }
@media (max-width: 520px) { .row { grid-template-columns: 24px 24px 1fr 1fr; } .row span:last-child { display: none; } }
</style>
