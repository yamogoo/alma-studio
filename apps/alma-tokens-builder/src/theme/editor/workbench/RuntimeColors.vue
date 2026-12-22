<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button, ColorPicker, Input, Popover } from '@alma-tokens/ds-vue';
import { colorAlgorithms, type ColorChange } from '@alma-tokens/colors';
import EnumTokenCell from '../components/token-editor/EnumTokenCell.vue';
import { contrastRegistry, createContrastEvaluator, contrastLevelFor, getStrictContrastMode } from '../contrast';
import { useThemeBuilderStore } from '../store';
import type { RuntimeColors } from './useRuntimeColors';

const props = defineProps<{ colors: RuntimeColors }>();
const { changes, manifest } = props.colors;
const store = useThemeBuilderStore();
const open = ref(false);
const active = ref('');
const error = ref('');
const drafts = ref<Record<string,string>>({});
const ids = computed(() => Object.keys(manifest.value.roles));
const count = computed(() => Object.keys(changes.value).length);
const current = computed(() => ids.value.includes(active.value) ? active.value : ids.value[0]);
const original = (id: string) => manifest.value.seeds[manifest.value.roles[id].seedId];
const value = (id: string) => changes.value[id] ?? {hex:original(id).hex,seedId:manifest.value.roles[id].seedId};
const algorithms = [{value:'inherit',label:'Inherit'}, ...colorAlgorithms.map(a => ({value:a,label:a.toUpperCase()}))];
const seeds = computed(() => {
  const list = Object.entries(manifest.value.seeds);
  return [{value:'',label:'Custom'}, ...list.map(([value,s]) => ({
    value, label:list.some(([key,item])=>key!==value && item.name===s.name) ? s.name+' · '+value : s.name,
  }))];
});
const scale = computed(() => {
  if (!open.value || !current.value) return;
  const id = current.value;
  void changes.value[id];
  return props.colors.scale(id);
});
function input(id:string,hex:string) {
  active.value = id;
  drafts.value[id] = hex;
  if (!/^#?[a-f\d]{6}$/i.test(hex)) return;
  props.colors.queue(id,{hex:hex.startsWith('#')?hex:'#'+hex,algorithm:changes.value[id]?.algorithm});
}
const invalid = computed(() => Object.values(drafts.value).some(v=>!/^#?[a-f\d]{6}$/i.test(v)));
function select(id:string,key:'seedId'|'algorithm',choice:string) {
  props.colors.flush();
  const next: ColorChange = {...value(id)};
  if (key === 'seedId') {
    next.seedId = choice || undefined;
    if (choice) next.hex = manifest.value.seeds[choice].hex;
    delete drafts.value[id];
  } else next.algorithm = choice === 'inherit' ? undefined : choice as ColorChange['algorithm'];
  props.colors.queue(id,next.seedId === manifest.value.roles[id].seedId && !next.algorithm ? null : next);
}
function reset(id?:string) {
  error.value = '';
  if (id) { delete drafts.value[id]; props.colors.queue(id,null); }
  else { drafts.value = {}; props.colors.resetAll(); }
}
function apply() {
  try { props.colors.apply(); drafts.value = {}; error.value = ''; }
  catch (e) { error.value = String(e); }
}
const report = ref('');
watch([changes,open,()=>store.generated,()=>store.previewMode], ([patch,visible,g,mode],_,cleanup) => {
  report.value = '';
  if (!visible || !g || !Object.keys(patch).length) return;
  const timer = setTimeout(() => {
    const scales = new Map(Object.keys(patch).map(id=>[id,props.colors.scale(id).solid]));
    const changed = new Set<string>();
    const roles = g.colorRoles.map(token => {
      const hex = scales.get(token.name.slice(0,token.name.lastIndexOf('/')))?.[token.step];
      if (hex) changed.add(token.name);
      return hex ? {...token,hex} : token;
    });
    const level = contrastLevelFor(getStrictContrastMode(store.config.themes));
    const registry = contrastRegistry(g.canonicalTheme,store.config.themes.contrast);
    const evaluate = createContrastEvaluator({theme:g.canonicalTheme, colors:[...g.colors,...roles], foundations:g.foundations,
      opacity:store.config.opacity},registry,level);
    const checks = evaluate(new Set(registry.pairs.map(pair=>pair.id+'|'+mode)),undefined,changed);
    report.value = 'WCAG ' + level + ' · ' + checks.filter(c=>c.status==='fail').length + ' failed · ' +
      checks.filter(c=>c.status==='unchecked').length + ' unchecked · ' + checks.length + ' affected pairs';
  },180);
  cleanup(()=>clearTimeout(timer));
});
watch(manifest,()=>{ drafts.value = {}; });
</script>
<template>
  <div class="colors-tool">
    <Popover v-model:open="open" title="Runtime Colors" placement="bottom-end" size="lg">
      <template #trigger>
        <Button size="sm" treatment="subtle" aria-label="Runtime Colors" :disabled="!ids.length">
          Colors{{ count ? ' • ' + count : '' }}
        </Button>
      </template>
      <div v-if="current" class="runtime-colors">
        <small>Preview only · {{ store.previewAppearance }}</small>
        <div class="roles">
          <div v-for="id in ids" :key="id" v-memo="[current===id,drafts[id],changes[id],manifest]" class="role" :data-runtime-role="id" :data-active="id===current"
            @focusin="active=id" @pointerdown="active=id">
            <button class="name" :aria-pressed="id===current" @click="active=id">{{ id }}{{ changes[id] ? ' •' : '' }}</button>
            <Input size="sm" intent="plain" :aria-label="'Runtime '+id"
              :model-value="drafts[id] ?? value(id).hex" @update:model-value="input(id,$event)">
              <template #leading-slot>
                <ColorPicker trigger-mode="swatch" variant="advanced" size="sm" :show-alpha="false"
                  :swatch-aria-label="'Pick '+id" :model-value="value(id).hex" @update:model-value="input(id,$event)" />
              </template>
            </Input>
            <Button size="sm" treatment="transparent" :disabled="!changes[id] && drafts[id]===undefined" @click="reset(id)">Reset</Button>
          </div>
        </div>
        <small>Foundation · {{ original(current).name }} · {{ original(current).hex }} · {{ original(current).algorithm }}</small>
        <div class="settings" v-memo="[current,manifest,value(current).seedId,changes[current]?.algorithm]">
          <label>Runtime seed<EnumTokenCell label="Runtime seed" :options="seeds" :model-value="value(current).seedId ?? ''" @update:model-value="select(current,'seedId',$event)"/></label>
          <label>Generation<EnumTokenCell label="Runtime algorithm" :options="algorithms" :model-value="changes[current]?.algorithm ?? 'inherit'" @update:model-value="select(current,'algorithm',$event)"/></label>
        </div>
        <div v-for="(tones,key) in scale" :key="key">
          <small>{{ key }} · {{ current }}</small>
          <div class="tones" :aria-label="key + ' scale'">
            <span v-for="(color,step) in tones" :key="step" :style="{background:color}" :title="step+' · '+color" />
          </div>
        </div>
        <small v-if="report" role="status">{{ report }}</small>
        <small v-if="invalid || error" role="alert">{{ error || 'Enter a six-digit HEX color.' }}</small>
        <div class="actions">
          <Button size="sm" treatment="transparent" @click="reset()">Reset all</Button>
          <Button size="sm" intent="accent" :disabled="!count || invalid" @click="apply">Apply to project</Button>
        </div>
      </div>
    </Popover>
  </div>
</template>
<style scoped>
.colors-tool { display:flex; align-items:center; }
.colors-tool :deep([data-popover-size]) { width:min(352px,calc(100vw - 24px)); max-width:none; }
.runtime-colors { display:grid; gap:10px; min-width:0; font-size:12px; }
.roles { max-height:min(34vh,280px); overflow:auto; }
.role { display:grid; align-items:center; grid-template-columns:minmax(72px,1fr) minmax(118px,1.4fr) auto; gap:6px; padding:3px; border-radius:6px; }
.role[data-active=true] { background:var(--workspace-hover); }
.name { font:inherit; color:inherit; border:0; background:none; text-align:start; cursor:pointer; text-transform:capitalize; overflow:hidden; text-overflow:ellipsis; }
.name[aria-pressed=true] { font-weight:600; }
.settings { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
.settings label { display:grid; gap:4px; min-width:0; }
.tones { display:flex; height:20px; border-radius:4px; overflow:hidden; background:repeating-conic-gradient(var(--workspace-border) 0 25%,transparent 0 50%) 0 0/8px 8px; }
.tones span { flex:1; }
small { font-size:11px; color:var(--workspace-muted); }
.actions { display:flex; justify-content:space-between; border-top:1px solid var(--workspace-border); padding-top:10px; }
</style>
