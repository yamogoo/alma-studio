<script setup lang="ts">
import { computed, ref, watch, toRaw } from 'vue';
import { Button, IconButton, Input, PlusIcon, SegmentedControl, Text, TextInput } from '@alma-tokens/ds-vue';
import { defaultMotion, gradientCss, gradientStates, gradientVariant, roleVariable,
  type GradientLayer, type GradientMotion, type GradientState, type GradientVariant } from '@alma-tokens/tokens/backgrounds';
import { useThemeBuilderStore } from '../../store';
import { backgroundUses, libraryId, gradientPreview } from '../../backgroundLayers';
import { layerCss } from './gradientEditing';
import { gradientPresets, makeLayer } from '../../gradientSurface';
import GradientMotionEditor from './GradientMotionEditor.vue';
import GradientLayerEditor from './GradientLayerEditor.vue';
import NumericTokenCell from './NumericTokenCell.vue';

const emit = defineEmits<{preview: [id: string]; states: [id: string]}>();
const props = defineProps<{query?: string; brand?: boolean}>();
const newName = ref('');
const selected = defineModel<string>({ required: true });
const store = useThemeBuilderStore();
const entries = computed(() => Object.entries(store.config.themes.gradients ?? {}));
const filtered = computed(() => entries.value.filter(([, item]) => item.name.toLowerCase().includes(props.query?.trim().toLowerCase() ?? '')));
const current = computed(() => filtered.value.find(([id]) => id === selected.value) ?? filtered.value[0]);
const roles = computed(() => new Map(store.generated.colorRoles.map(role => [role.name, role.hex])));
const variables = computed(() => Object.fromEntries([...roles.value].map(([name, hex]) => [roleVariable(name), hex])));
const presets = computed(() => gradientPresets.filter(({layer}) => layer.stops.every(stop => roles.value.has(stop.color))));
const gradient = computed(() => current.value?.[1]);
const uses = computed(() => current.value ? backgroundUses(store.config, 'gradient', current.value[0]) : []);
const index = ref(0);
const state = ref<GradientState>('default');
const states = gradientStates.map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
const variant = computed(() => gradient.value && gradientVariant(gradient.value, state.value));
const layers = computed(() => variant.value?.layers ?? gradient.value?.layers ?? []);
const active = computed(() => layers.value[index.value]);
const motion = computed(() => variant.value?.motion ?? gradient.value?.motion ?? defaultMotion());
const inherited = computed(() => state.value !== 'default' && !variant.value?.layers);
function patch(change: GradientVariant) {
  const item = gradient.value!;
  store.editTokens(() => {
    if (state.value === 'default') Object.assign(item, change);
    else {
      const states = item.states ??= {};
      states[state.value] = { ...states[state.value], ...change };
    }
  });
}
function changeMotion(change: Partial<GradientMotion>) {
  patch({ motion: { ...motion.value, ...change } });
}
function customize() { patch({ layers: structuredClone(toRaw(gradient.value!.layers)) }); }
function resetState() {
  store.editTokens(() => {
    if (state.value !== 'default') delete gradient.value!.states?.[state.value];
  });
}
function toggleIdle() {
  const item = gradient.value!;
  store.editTokens(() => {
    if (item.idle) delete item.idle;
    else item.idle = { ...defaultMotion(), x: motion.value.x > 50 ? 0 : 100, y: motion.value.y, duration: 4000 };
  });
}
function preview(value: string) {
  return gradientPreview(gradient.value!, value);
}
const live = ref<GradientState>('default');
watch(() => current.value?.[0], id => {
  state.value = 'default';
  index.value = 0;
  emit('preview', id ?? '');
}, { immediate: true });
watch(state, () => { index.value = 0; });
watch(layers, items => { index.value = Math.max(0, Math.min(index.value, items.length - 1)); });
const keys = new WeakMap<GradientLayer, number>();
let nextKey = 0;
function key(layer: GradientLayer) {
  if (!keys.has(layer)) keys.set(layer, ++nextKey);
  return keys.get(layer)!;
}
function accent(step: number) {
  const name = 'accent/' + step;
  return roles.value.has(name) ? name : store.generated.colorRoles.find(role => role.step === step)?.name ?? store.generated.colorRoles[0].name;
}
function add(preset?: typeof gradientPresets[number]) {
  store.editTokens(() => {
    const library = store.config.themes.gradients ??= {};
    const label = newName.value.trim() || preset?.name;
    const id = libraryId(label || 'gradient', 'gradient', library);
    const name = label || id.replace('gradient', 'Gradient').replace('-', ' ');
    const layer = preset ? structuredClone(preset.layer) : makeLayer([accent(400), accent(800)], 135);
    library[id] = { name, layers: [layer] };
    selected.value = id;
  });
  newName.value = '';
}
function rename(event: Event) {
  const input = event.target as HTMLInputElement;
  const name = input.value.trim();
  if (name && name !== gradient.value!.name) store.editTokens(() => { gradient.value!.name = name; });
  input.value = gradient.value!.name;
}
function remove() {
  if (!current.value || uses.value.length) return;
  const id = current.value[0];
  store.editTokens(() => { delete store.config.themes.gradients![id]; });
}
function overlay() {
  const color = accent(100);
  const layer = makeLayer([color, color], 0, 'radial');
  layer.x = 25;
  layer.y = 20;
  layer.stops[1].opacity = 0;
  store.editTokens(() => layers.value.unshift(layer));
  index.value = 0;
}
function duplicate() {
  const layer = active.value;
  store.editTokens(() => layers.value.splice(index.value, 0, { ...layer, stops: layer.stops.map(stop => ({ ...stop })) }));
}
function move(offset: number) {
  const target = index.value + offset;
  store.editTokens(() => layers.value.splice(target, 0, ...layers.value.splice(index.value, 1)));
  index.value = target;
}
function removeLayer() {
  if (layers.value.length < 2) return;
  store.editTokens(() => layers.value.splice(index.value, 1));
  index.value = Math.min(index.value, layers.value.length - 1);
}
</script>

<template>
  <section class="gradient-library" :style="variables" :aria-label="brand ? 'Brand Gradients' : 'Gradient Surface'">
    <header v-if="brand">
      <Text as="h2" variant="title-md">Brand Gradients</Text>
      <form @submit.prevent="add()">
        <TextInput v-model="newName" size="sm" aria-label="New gradient name" placeholder="Gradient name"/>
        <Button type="submit" size="sm" intent="action" :disabled="!roles.size || !!query">
          <template #leading-slot><PlusIcon/></template>Add gradient
        </Button>
      </form>
    </header>
    <header v-else>
      <div><h2>Gradient Surface</h2><p>Assign a gradient in Surface or Button background settings.</p></div>
      <Button size="sm" :disabled="!roles.size || !!query" @click="add()">Add gradient</Button>
    </header>
    <template v-if="gradient">
      <nav aria-label="Saved gradients">
        <button v-for="[id, item] in filtered" :key="id" type="button" :aria-pressed="id === current[0]" @click="selected = id">
          <span class="swatch"><span :style="{backgroundImage: gradientCss(item)}"/></span>{{ item.name }}
        </button>
      </nav>
      <div class="gradient-detail" :key="current[0]">
        <div class="name">
          <Input :model-value="gradient.name" aria-label="Gradient name" @change="rename"
            @keydown.enter="($event.target as HTMLInputElement).blur()"/>
          <Button v-if="brand" size="sm" treatment="subtle" @click="emit('states', current[0])">Edit states</Button>
          <Button size="sm" treatment="transparent" :disabled="!!uses.length" @click="remove">Delete gradient</Button>
        </div>
        <p v-if="uses.length">Used by {{ uses.join(', ') }}. Unlink to delete.</p>
        <div v-if="!brand" class="state-bar">
          <SegmentedControl size="sm" :items="states" label="Gradient state" :model-value="state"
            @update:model-value="state = $event as GradientState"/>
          <Button v-if="variant" size="sm" treatment="transparent" @click="resetState">Reset state</Button>
        </div>
        <div class="checker">
          <div class="gradient-preview" :style="brand ? {backgroundImage: gradientCss(gradient)} : preview(state)"/>
        </div>
        <template v-if="!brand">
          <div class="state-bar">
            <button type="button" class="live-button" :style="preview(live)" aria-label="Try gradient"
              @pointerenter="live='hover'" @pointerdown="live='pressed'" @pointerup="live='hover'"
              @pointerleave="live='default'" @pointercancel="live='default'"
              @focus="($event.target as HTMLElement).matches(':focus-visible') && (live='focused')" @blur="live='default'"
              @keydown.space="live='pressed'" @keyup.space="live='focused'"><span>Try gradient</span></button>
            <small>Hover or press to test the transition</small>
          </div>
          <GradientMotionEditor :motion="motion" @change="changeMotion"/>
          <template v-if="state === 'default'">
            <div class="state-bar">
              <Button size="sm" treatment="subtle" :aria-pressed="!!gradient.idle" @click="toggleIdle">Idle loop · {{ gradient.idle ? 'On' : 'Off' }}</Button>
              <small>Move to the destination and back continuously</small>
            </div>
            <GradientMotionEditor v-if="gradient.idle" idle :motion="gradient.idle" @change="Object.assign(gradient.idle, $event)"/>
          </template>
        </template>
        <div v-if="inherited" class="state-bar">
          <p>Layers inherited from Default</p>
          <Button size="sm" treatment="subtle" @click="customize">Customize layers</Button>
        </div>
        <div v-else class="workspace">
          <section class="stack" aria-label="Gradient layers">
            <header>
              <strong>Layers · {{ layers.length }}</strong>
              <Button size="sm" treatment="subtle" @click="overlay">Add layer</Button>
            </header>
            <div class="layer-list">
              <div v-for="(layer,i) in layers" :key="key(layer)" class="layer" :class="{ active:i === index }">
                <button type="button" class="select-layer" :aria-pressed="i === index" :aria-label="'Layer ' + (i+1)" @click="index = i">
                  <span class="swatch"><span :style="{ backgroundImage: layerCss(layer) }"/></span>
                  <span>{{ layer.type }}</span>
                  <small>{{ layer.opacity ?? 100 }}%</small>
                </button>
                <IconButton size="sm" treatment="transparent" :name="layer.hidden ? 'eye-off' : 'eye'"
                  :label="(layer.hidden ? 'Show' : 'Hide') + ' layer ' + (i+1)"
                  @click="store.editTokens(() => layer.hidden = !layer.hidden)" />
              </div>
            </div>
            <div class="buttons">
              <IconButton size="sm" treatment="transparent" name="arrow-up" label="Move up" title="Move up" :disabled="!index" @click="move(-1)"/>
              <IconButton size="sm" treatment="transparent" name="arrow-down" label="Move down" title="Move down" :disabled="index === layers.length-1" @click="move(1)"/>
              <Button size="sm" treatment="transparent" @click="duplicate">Duplicate</Button>
              <IconButton size="sm" treatment="transparent" name="delete" label="Remove layer" title="Remove layer" :disabled="layers.length === 1" @click="removeLayer"/>
            </div>
            <div class="opacity">
              <label>Layer opacity
                <NumericTokenCell :model-value="active.opacity ?? 100" :min="0" :max="100" unit="%" aria-label="Layer opacity"
                  @update:model-value="active.opacity = $event" />
              </label>
              <input type="range" aria-label="Adjust layer opacity" min="0" max="100" :value="active.opacity ?? 100"
                @input="active.opacity = ($event.target as HTMLInputElement).valueAsNumber"/>
            </div>
            <p>{{ active.hidden ? 'This layer is hidden.' : 'The first layer is on top.' }}</p>
          </section>
          <GradientLayerEditor :key="key(active)" :layer="active"/>
        </div>
      </div>
    </template>
    <p v-else-if="query">No matching gradients</p>
    <p v-else-if="!roles.size">Assign color roles before creating gradients.</p>
    <section v-else class="empty">
      <h3>Start with a preset</h3>
      <div class="gallery">
        <button v-for="preset in presets" :key="preset.name" type="button" @click="add(preset)">
          <span :style="{ backgroundImage: layerCss(preset.layer) }"/>{{ preset.name }}
        </button>
      </div>
    </section>
  </section>
</template>

<style scoped lang="scss">
@use '../../workbench/previewCheckerboard' as preview;
.gradient-library, .gradient-detail, .stack, .empty { display:grid; grid-template-columns:minmax(0,1fr); min-width:0; gap:12px; align-content:start; }
.gradient-library { padding-block:8px; container:library / inline-size; }
header, .name, .buttons, nav, .layer, .opacity label { display:flex; gap:6px; align-items:center; min-width:0; }
header, nav, .name { flex-wrap:wrap; }
header form { display:grid; grid-template-columns:minmax(110px,200px) auto; gap:12px; align-items:center; }
header, .opacity label { justify-content:space-between; }
h2,h3,p { margin:0; }
p, small { color:var(--workspace-muted); font:var(--shell-font); }
.name > :first-child { flex:1; max-width:320px; }
nav { border-bottom:1px solid var(--workspace-border); padding-bottom:12px; }
nav button, .select-layer, .gallery button {
  display:flex; align-items:center; gap:8px; border:0; padding:5px 8px; color:inherit; font:inherit;
  border-radius:8px; background:transparent; cursor:pointer; overflow-wrap:anywhere; text-align:start;
}
nav button:is(:hover,[aria-pressed=true]), .layer.active, .gallery button:hover { background:var(--workspace-control); }
nav button[aria-pressed=true], .layer.active .select-layer { font-weight:600; }
.swatch, .checker { @include preview.checkerboard; overflow:hidden; border-radius:10px; }
.swatch { flex:none; width:30px; height:24px; border-radius:5px; }
.swatch span, .gradient-preview { display:block; height:100%; box-shadow:inset 0 0 0 1px var(--workspace-border); border-radius:inherit; }
.gradient-preview { height:clamp(100px,16vh,190px); }
.state-bar { display:flex; align-items:center; flex-wrap:wrap; gap:8px; overflow:auto; }
.state-bar small { margin:0; }
.live-button { border:0; border-radius:9px; padding:8px 20px; cursor:pointer; font:inherit; }
.live-button span { background:var(--workspace-bg); color:var(--workspace-text); padding:2px 6px; border-radius:5px; }
.workspace { display:grid; grid-template-columns:minmax(0,1fr) 215px; gap:20px; padding-block:8px; align-items:start; }
.stack { grid-area:1/2; border-left:1px solid var(--workspace-border); padding-left:16px; gap:8px; }
.layer-list { max-height:244px; overflow:auto; }
.layer { padding:3px 5px; border-radius:8px; }
.layer:hover { background:var(--workspace-hover); }
.select-layer { flex:1; padding:4px; text-transform:capitalize; }
small, .buttons > :last-child { margin-inline-start:auto; }
.opacity { display:grid; gap:8px; border-top:1px solid var(--workspace-border); padding-top:12px; }
.opacity input { accent-color:var(--workspace-text); margin:0; width:100%; }
.opacity :deep(.token-numeric-cell) { width:66px; }
.gallery { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; }
.gallery button { flex-direction:column; align-items:start; padding:8px; }
.gallery span { display:block; width:100%; border-radius:8px; height:clamp(90px,15vh,180px); }
@container library (max-width: 780px) {
  .workspace { grid-template-columns:minmax(0,1fr); }
  .stack { grid-area:auto; border:0; border-bottom:1px solid var(--workspace-border); padding:0 0 12px; grid-template-columns:minmax(0,1fr) 200px; gap:6px 16px; }
  .stack header, .layer-list { grid-column:1; }
  .buttons, .opacity { grid-column:2; }
  .buttons { grid-row:1; }
  .opacity { grid-row:2; align-self:start; }
}
@container library (max-width: 460px) {
  .stack { display:flex; flex-direction:column; }
  .gallery { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
</style>
