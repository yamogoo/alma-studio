<script setup lang="ts">
import { computed } from 'vue';
import { Button, Field, Input, Select } from '@alma-tokens/ds-vue';
import { gradientCss, type GradientLayer, type GradientStop } from '@alma-tokens/tokens/backgrounds';
import { useThemeBuilderStore } from '../../store';
import { backgroundUses, libraryId } from '../../backgroundLayers';
import NumericTokenCell from './NumericTokenCell.vue';

const selected = defineModel<string>({ required: true });
const store = useThemeBuilderStore();
const entries = computed(() => Object.entries(store.config.themes.gradients ?? {}));
const current = computed(() => entries.value.find(([id]) => id === selected.value) ?? entries.value[0]);
const gradient = computed(() => current.value?.[1]);
const uses = computed(() => current.value ? backgroundUses(store.config, 'gradient', current.value[0]) : []);
const types = ['linear', 'radial', 'conic'].map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
const keys = new WeakMap<object, number>();
let nextKey = 0;
function key(value: object) {
  if (!keys.has(value)) keys.set(value, ++nextKey);
  return keys.get(value)!;
}
function newLayer(overlay = false): GradientLayer {
  const roles = store.generated.colorRoles;
  const tone = (step: number) => roles.find(token => token.name === 'accent/' + step)?.hex
    ?? store.generated.colors.find(token => token.step === step)?.hex ?? store.config.colors.sources[0].hex;
  return {
    type: overlay ? 'radial' : 'linear', angle: 135, x: overlay ? 25 : 50, y: overlay ? 20 : 50,
    stops: [
      { color: tone(overlay ? 100 : 400), position: 0, opacity: 100 },
      { color: tone(overlay ? 100 : 800), position: 100, opacity: overlay ? 0 : 100 },
    ],
  };
}
function add() {
  store.editTokens(() => {
    const library = store.config.themes.gradients ??= {};
    const id = libraryId('gradient', 'gradient', library);
    library[id] = { name: id.replace('gradient', 'Gradient').replace('-', ' '), layers: [newLayer()] };
    selected.value = id;
  });
}
function remove() {
  if (!current.value || uses.value.length) return;
  const id = current.value[0];
  store.editTokens(() => { delete store.config.themes.gradients![id]; });
}
function move(index: number, offset: number) {
  const layers = gradient.value!.layers;
  store.editTokens(() => layers.splice(index + offset, 0, ...layers.splice(index, 1)));
}
function addStop(stops: GradientStop[]) {
  let at = 1;
  for (let i = 2; i < stops.length; i++)
    if (stops[i].position - stops[i - 1].position > stops[at].position - stops[at - 1].position) at = i;
  const position = (stops[at].position + stops[at - 1].position) / 2;
  store.editTokens(() => stops.splice(at, 0, { ...stops[at - 1], position }));
}
function updateColor(stop: GradientStop, event: Event) {
  const input = event.target as HTMLInputElement;
  if (/^#[\da-f]{6}$/i.test(input.value)) stop.color = input.value;
  else input.value = stop.color;
}
</script>

<template>
  <section class="gradient-library" aria-label="Gradients">
    <header>
      <div><h2>Gradients</h2><p>Shared across themes. Choose a gradient in a Surface or component background.</p></div>
      <Button size="md" @click="add">Add gradient</Button>
    </header>
    <div v-if="gradient" class="gradient-layout">
      <nav aria-label="Saved gradients">
        <button v-for="[id, item] in entries" :key="id" type="button" :aria-pressed="id === current[0]" @click="selected = id">
          <span class="swatch" :style="{backgroundImage: gradientCss(item)}"/>{{ item.name }}
        </button>
      </nav>
      <div class="gradient-detail" :key="current[0]">
        <div class="checker"><div class="gradient-preview" :style="{backgroundImage: gradientCss(gradient)}"/></div>
        <div class="row">
          <Field label="Gradient name"><Input :model-value="gradient.name" aria-label="Gradient name"
            @change="gradient.name = ($event.target as HTMLInputElement).value.trim() || gradient.name"/></Field>
          <Button size="sm" treatment="transparent" :disabled="!!uses.length" @click="remove">Delete gradient</Button>
        </div>
        <p v-if="uses.length">Used by {{ uses.join(', ') }}. Unlink to delete.</p>
        <header><div><h3>Layers</h3><p>The first layer is on top.</p></div>
          <Button size="sm" treatment="subtle" @click="store.editTokens(() => gradient.layers.unshift(newLayer(true)))">Add layer</Button>
        </header>
        <section v-for="(layer, i) in gradient.layers" :key="key(layer)" class="layer" :aria-label="'Layer ' + (i + 1)">
          <header>
            <div class="layer-title"><span class="swatch" :style="{backgroundImage: gradientCss({name: '', layers: [layer]})}"/>Layer {{ i + 1 }}</div>
            <div class="buttons">
              <Button size="sm" treatment="transparent" :disabled="!i" @click="move(i, -1)">Move up</Button>
              <Button size="sm" treatment="transparent" :disabled="i === gradient.layers.length - 1" @click="move(i, 1)">Move down</Button>
              <Button size="sm" treatment="transparent" :disabled="gradient.layers.length === 1" @click="gradient.layers.splice(i, 1)">Remove layer</Button>
            </div>
          </header>
          <div class="row">
            <Field label="Type"><Select :model-value="layer.type" :items="types" label="Gradient type" @update:model-value="layer.type = $event as GradientLayer['type']"/></Field>
            <Field v-if="layer.type !== 'radial'" label="Angle"><NumericTokenCell v-model="layer.angle" unit="°" aria-label="Angle"/></Field>
            <template v-if="layer.type !== 'linear'">
              <Field label="Center X"><NumericTokenCell v-model="layer.x" :min="0" :max="100" unit="%" aria-label="Center X"/></Field>
              <Field label="Center Y"><NumericTokenCell v-model="layer.y" :min="0" :max="100" unit="%" aria-label="Center Y"/></Field>
            </template>
          </div>
          <div class="stops">
            <span>Color</span><span>Position</span><span>Opacity</span><span/>
            <template v-for="(stop, j) in layer.stops" :key="key(stop)">
              <div class="color">
                <input type="color" :aria-label="'Pick stop ' + (j+1) + ' color'" :value="stop.color" @input="updateColor(stop, $event)"/>
                <Input :model-value="stop.color" :aria-label="'Stop ' + (j+1) + ' hex'" @change="updateColor(stop, $event)"/>
              </div>
              <NumericTokenCell v-model="stop.position" :min="layer.stops[j-1]?.position ?? 0" :max="layer.stops[j+1]?.position ?? 100" unit="%" :aria-label="'Stop ' + (j+1) + ' position'"/>
              <NumericTokenCell v-model="stop.opacity" :min="0" :max="100" unit="%" :aria-label="'Stop ' + (j+1) + ' opacity'"/>
              <Button size="sm" treatment="transparent" :aria-label="'Remove stop ' + (j+1)" :disabled="layer.stops.length <= 2" @click="layer.stops.splice(j, 1)">×</Button>
            </template>
          </div>
          <Button class="add-stop" size="sm" treatment="transparent" @click="addStop(layer.stops)">Add stop</Button>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '../../workbench/previewCheckerboard' as preview;
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing' as *;
.gradient-library, .gradient-detail, .layer { display:grid; min-width:0; gap:$spacing-7; align-content:start; }
.gradient-library { padding-block:$spacing-6; }
header, .row, .buttons, .color, .layer-title { display:flex; gap:$spacing-4; align-items:center; min-width:0; }
header, .row { flex-wrap:wrap; justify-content:space-between; }
.row { align-items:end; }
.row > :not(button) { flex:1 1 100px; min-width:0; }
h2,h3,p { margin:0; }
p,.stops > span { color:var(--workspace-muted); font-size:12px; }
.gradient-layout { display:grid; gap:$spacing-8; grid-template-columns:minmax(160px, 22%) minmax(0, 1fr); align-items:start; }
nav { display:grid; gap:$spacing-3; }
nav button { display:flex; align-items:center; gap:$spacing-5; border:0; padding:$spacing-4; color:inherit; font:inherit; border-radius:8px; background:transparent; cursor:pointer; overflow-wrap:anywhere; text-align:start; }
nav button:is(:hover,[aria-pressed=true]) { background:var(--workspace-control); }
.swatch { flex:none; width:36px; height:30px; border-radius:6px; }
.checker { @include preview.checkerboard; overflow:hidden; border-radius:12px; }
.gradient-preview { height:clamp(120px, 19vh, 230px); }
.layer { padding-block:$spacing-6; border-top:1px solid var(--workspace-border); }
.stops { display:grid; align-items:center; gap:$spacing-4; grid-template-columns:minmax(116px,1.5fr) repeat(2,minmax(64px,1fr)) auto; }
.stops > * { min-width:0; }
.color input[type=color] { padding:0; border:0; background:none; width:28px; height:32px; flex:none; cursor:pointer; }
.add-stop { justify-self:start; }
@container editor (max-width: 760px) {
  .gradient-layout { grid-template-columns:minmax(0,1fr); }
  nav { grid-template-columns:repeat(auto-fill,minmax(140px,1fr)); }
  .stops { gap:4px; }
}
</style>
