<script setup lang="ts">
import { computed, ref } from 'vue';
import { Button, IconButton, SegmentedControl } from '@alma-tokens/ds-vue';
import { clamp } from '@alma-tokens/ds-vue/color';
import { roleVariable, type GradientLayer, type GradientStop } from '@alma-tokens/tokens/backgrounds';
import { useThemeBuilderStore } from '../../store';
import { dragging, gapMidpoint, layerCss, pointerPosition, sampleStop } from './gradientEditing';
import NumericTokenCell from './NumericTokenCell.vue';
import { gradientPresets } from '../../gradientSurface';
import TokenReferenceField from './TokenReferenceField.vue';

const props = defineProps<{ layer: GradientLayer }>();
const store = useThemeBuilderStore();
const types = ['linear', 'radial', 'conic'].map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
const selected = ref(0);
const stops = computed(() => props.layer.stops);
const active = computed(() => stops.value[selected.value]);
const ramp = computed(() => layerCss({ ...props.layer, type: 'linear', angle: 90, opacity: 100 }));
const keys = new WeakMap<GradientStop, number>();
let nextKey = 0;
function key(stop: GradientStop) {
  if (!keys.has(stop)) keys.set(stop, ++nextKey);
  return keys.get(stop)!;
}
function applyPreset(preset: GradientLayer) {
  selected.value = 0;
  store.editTokens(() => Object.assign(props.layer, structuredClone(preset)));
}
function addStop(position = gapMidpoint(stops.value)) {
  const stop = sampleStop(stops.value, position);
  const index = stops.value.findIndex(item => item.position > position);
  selected.value = index < 0 ? stops.value.length : index;
  store.editTokens(() => stops.value.splice(selected.value, 0, stop));
}
function removeStop(i: number) {
  if (stops.value.length <= 2) return;
  if (selected.value > i || selected.value === stops.value.length - 1) selected.value--;
  store.editTokens(() => stops.value.splice(i, 1));
}
function moveStop(i: number, position: number) {
  const stop = stops.value[i];
  stop.position = clamp(position, 0, 100);
  stops.value.sort((a, b) => a.position - b.position);
  selected.value = stops.value.indexOf(stop);
}
function trackPointer(event: PointerEvent) {
  if (!event.isPrimary || event.button > 0) return;
  const position = Math.round(pointerPosition(event).x * 1000) / 10;
  if (event.type === 'pointerdown') {
    const handle = (event.target as HTMLElement).closest<HTMLElement>('[data-stop]');
    if (handle) selected.value = Number(handle.dataset.stop);
    else addStop(position);
  } else moveStop(selected.value, position);
}
function setAngle(event: PointerEvent) {
  if (!event.isPrimary || event.button > 0) return;
  const { x, y } = pointerPosition(event);
  props.layer.angle = (Math.round(Math.atan2(x - .5, .5 - y) * 180 / Math.PI) + 360) % 360;
}
const roles = computed(() => store.generated.colorRoles.map(({name}) => ({value: name, label: name})));
const presets = computed(() => gradientPresets.filter(({layer}) =>
  layer.stops.every(stop => roles.value.some(item => item.value === stop.color))));
const paint = (color: string) => 'var(' + roleVariable(color) + ')';
</script>

<template>
  <section class="layer-editor" aria-label="Edit layer">
    <div class="layer-editor-grid">
      <div class="toolbar">
        <SegmentedControl size="sm" :items="types" label="Gradient type" :model-value="layer.type"
          @update:model-value="layer.type = $event as GradientLayer['type']"/>
        <div class="geometry">
          <template v-if="layer.type !== 'radial'">
            <div class="dial" aria-hidden="true" :style="{ transform: 'rotate(' + layer.angle + 'deg)' }"
              @pointerdown="setAngle" @pointermove="dragging($event) && setAngle($event)" />
            <NumericTokenCell v-model="layer.angle" aria-label="Angle" unit="°" />
          </template>
          <template v-if="layer.type !== 'linear'">
            X <NumericTokenCell v-model="layer.x" aria-label="Center X" :min="0" :max="100" unit="%" />
            Y <NumericTokenCell v-model="layer.y" aria-label="Center Y" :min="0" :max="100" unit="%" />
          </template>
        </div>
        <div class="presets">
          <button v-for="preset in presets" :key="preset.name" type="button"
            :aria-label="'Apply ' + preset.name + ' to layer'" :title="'Apply ' + preset.name + ' to layer'"
            :style="{ backgroundImage: layerCss(preset.layer) }" @click="applyPreset(preset.layer)" />
        </div>
      </div>
      <div class="track" title="Click to add a stop" @pointerdown="trackPointer" @pointermove="dragging($event) && trackPointer($event)">
        <div class="ramp" :style="{ backgroundImage: ramp }" />
        <button v-for="(stop,i) in stops" :key="key(stop)" type="button" :data-stop="i"
          role="slider" :aria-label="'Stop ' + (i+1)" :aria-valuenow="stop.position" :aria-valuetext="stop.position + '%'"
          :class="{ active: i === selected }" :style="{ left: stop.position + '%', backgroundColor: paint(stop.color) }"
          @focus="selected = i" @click="selected = i"
          @keydown.left.prevent="moveStop(i, stop.position - 1)" @keydown.down.prevent="moveStop(i, stop.position - 1)"
          @keydown.right.prevent="moveStop(i, stop.position + 1)" @keydown.up.prevent="moveStop(i, stop.position + 1)"
          @keydown.home.prevent="moveStop(i, 0)" @keydown.end.prevent="moveStop(i, 100)"
          @keydown.delete.prevent="removeStop(i)">
          <span>{{ +stop.position.toFixed(1) }}%</span>
        </button>
      </div>
    </div>
    <div class="details">
      <section class="selected-stop">
        <strong>Color role · Stop {{ selected + 1 }}</strong>
        <TokenReferenceField v-model="active.color" :options="roles" label="Stop color role"/>
        <label>Opacity <NumericTokenCell v-model="active.opacity" :min="0" :max="100" unit="%" aria-label="Stop opacity"/></label>
        <input type="range" min="0" max="100" v-model.number="active.opacity" aria-label="Adjust stop opacity"/>
      </section>
      <section class="stops">
        <header><strong>Stops</strong>
          <Button size="sm" treatment="transparent" @click="addStop()">Add stop</Button>
        </header>
        <div v-for="(stop,i) in stops" :key="key(stop)" class="stop" :class="{ active: i === selected }"
          @focusin="selected = i" @click="selected = i">
          <button type="button" class="swatch" :aria-label="'Select stop ' + (i+1)" :aria-pressed="i === selected">
            <span :style="{ backgroundColor: paint(stop.color), opacity: stop.opacity / 100 }"/>
          </button>
          <button type="button" class="stop-role" @click="selected = i">{{ stop.color }}</button>
          <NumericTokenCell :model-value="stop.position" :min="0" :max="100" unit="%" :aria-label="'Stop ' + (i+1) + ' position'"
            @update:model-value="moveStop(i, $event)" />
          <IconButton name="close-small" size="sm" treatment="transparent" :label="'Remove stop ' + (i+1)"
            :disabled="stops.length <= 2" @click.stop="removeStop(i)" />
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '../../workbench/previewCheckerboard' as preview;
.layer-editor { display:grid; grid-template-columns:minmax(0,1fr); gap:22px; container:gradient / inline-size; min-width:0; }
.layer-editor-grid { display:grid; gap:20px; }
.toolbar, .geometry, .presets, header { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.toolbar { gap:12px; }
.geometry > :deep(.token-numeric-cell) { width:60px; min-width:0; }
.presets { margin-inline-start:auto; gap:6px; }
button { border:0; padding:0; cursor:pointer; font:inherit; color:inherit; }
.presets button { width:28px; height:28px; border-radius:7px; }
.presets button:hover, .active .swatch { outline:1.5px solid currentColor; outline-offset:2px; }
.dial {
  width:26px; height:26px; border:1.5px solid currentColor; cursor:crosshair; touch-action:none; border-radius:50%;
  &::after { content:''; display:block; margin:2px auto; background:currentColor; width:6px; height:6px; border-radius:50%; }
}
.track {
  @include preview.checkerboard;
  position:relative; height:28px; margin:4px 22px 14px; cursor:copy; touch-action:none; border-radius:6px;
  .ramp { position:absolute; inset:0; border-radius:inherit; box-shadow:inset 0 0 0 1px var(--workspace-border); }
  button {
    position:absolute; top:50%; transform:translate(-50%,-50%); width:14px; height:36px;
    border:2px solid var(--workspace-bg); border-radius:7px; box-shadow:0 0 0 1.5px var(--workspace-text);
    cursor:ew-resize; touch-action:none;
    span {
      position:absolute; left:50%; top:calc(100% + 6px); transform:translateX(-50%);
      background:var(--workspace-bg); border-radius:4px; padding:1px 4px; pointer-events:none;
    }
    &.active, &:focus-visible {
      z-index:1; box-shadow:0 0 0 2px var(--workspace-text),0 0 0 5px color-mix(in srgb,currentColor 20%,transparent);
      span { font-weight:600; background:var(--workspace-text); color:var(--workspace-bg); }
    }
  }
}
.details { display:grid; grid-template-columns:minmax(0,1fr) minmax(255px,1.4fr); gap:18px; border-top:1px solid var(--workspace-border); padding-top:18px; }
.selected-stop { display:grid; align-content:start; gap:10px; min-width:0; }
.selected-stop label { display:flex; align-items:center; justify-content:space-between; gap:8px; }
.selected-stop :deep(.token-numeric-cell) { width:72px; }
.selected-stop input { width:100%; margin:0; accent-color:var(--workspace-text); }
.stop-role { text-align:start; overflow-wrap:anywhere; }
.stops { border-left:1px solid var(--workspace-border); padding-left:16px; }
header { justify-content:space-between; margin-bottom:4px; }
strong { color:var(--workspace-muted); }
.stop {
  display:grid; grid-template-columns:24px minmax(72px,1fr) minmax(56px,.65fr) 24px; gap:6px; padding:5px; border-radius:8px;
  align-items:center; cursor:pointer;
  &.active { background:var(--workspace-control); }
  > * { min-width:0; }
}
.swatch {
  @include preview.checkerboard;
  width:24px; height:24px; border-radius:5px; background-color:transparent;
  span { display:block; height:100%; border-radius:inherit; box-shadow:inset 0 0 0 1px var(--workspace-border); }
}
@container gradient (max-width: 640px) {
  .details { grid-template-columns:minmax(0,1fr); }
  .stops { border:0; padding:0; }
  .presets { margin-inline-start:0; }
}
@container gradient (min-width: 960px) {
  .layer-editor-grid { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:26px; align-items:center; }
  .toolbar { grid-area:1/2; max-width:560px; }
  .track { margin-block:10px 14px; }
  .presets { gap:8px; }
  .presets button { width:32px; height:32px; }
}
</style>
