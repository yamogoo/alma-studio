<script setup lang="ts">
import {computed,ref} from 'vue';
import {Button,Field,Select,LabeledCheckbox,PlusIcon} from '@alma-tokens/ds-vue';
import {minimum,sizeLabel,type Target} from './projectInteraction';
const props=defineProps<{target:Target;previewOnly?:boolean}>();
const emit=defineEmits<{edit:[]}>();
const show=ref(true),hits=ref([0,0]);
const size=computed(()=>minimum(props.target));
const px=computed(()=>size.value&&['px','CSS px'].includes(size.value.unit)?size.value.value:undefined);
const options=(items:string[])=>items.map(value=>({value,label:value}));
</script>
<template>
 <template v-if="!previewOnly">
  <div v-if="target.context.axis==='hmi'" class="settings-line">
   <Field label="Device type"><Select :model-value="target.context.device??'kiosk'" aria-label="Device type" :items="options(['watch','kiosk','automotive','tv'])" @update:model-value="target.context.device=$event as typeof target.context.device;emit('edit')"/></Field>
   <Field label="Viewing distance"><Select :model-value="target.context.distance??'30-50cm'" aria-label="Viewing distance" :items="options(['30-50cm','50-80cm','1-1.5m','2-3m','3m+','custom'])" @update:model-value="target.context.distance=$event as typeof target.context.distance;emit('edit')"/></Field>
   <label v-if="target.context.distance==='custom'">Custom distance (cm) <input v-model.number="target.context.cm" type="number" min="20" @input="emit('edit')"></label>
   <small>Distance is an estimate. Verify on the device.</small>
  </div>
  <strong>Minimum target size · {{sizeLabel(target)}}</strong>
  <div v-if="size" class="settings-line">
   <template v-if="target.overrides.minimum">
    <input type="number" min="0.01" step="0.01" aria-label="Minimum target size" v-model.number="target.overrides.minimum.value" @input="emit('edit')"/>
    <Select aria-label="Target unit" v-model="target.overrides.minimum.unit" :items="options(['px','CSS px','pt','dp','mm'])" @update:model-value="emit('edit')"/>
    <Button size="sm" @click="delete target.overrides.minimum;emit('edit')">Reset to preset</Button>
   </template>
   <Button v-else size="sm" @click="target.overrides.minimum={...size};emit('edit')">Set explicit value</Button>
  </div>
 </template>
 <template v-if="px">
  <LabeledCheckbox v-model="show" label="Show hit areas"/>
  <div class="hit-test" :class="{show}" :style="{'--project-min':px+'px'}">
   <button v-for="(_,i) of hits" :key="i" type="button" data-alma-hit :aria-label="'Test target '+(i+1)" @click="hits[i]++"><span><PlusIcon/></span></button>
  </div>
  <small aria-live="polite">Activations · {{hits.join(' / ')}} · 32 × 32 visual · {{Math.max(32,px)}} × {{Math.max(32,px)}} hit area</small>
 </template>
 <p v-else-if="size">Needs verification · This unit requires a calibrated or native adapter.</p>
 <small>Verify both dimensions, spacing, focus and clipping in the application.</small>
</template>
<style scoped>
.hit-test{display:flex;gap:8px;padding:6px;overflow:auto}
.hit-test button{display:grid;place-items:center;flex:none;padding:0;background:none;border:0;min-width:var(--project-min);min-height:var(--project-min);color:inherit}
.hit-test span{background:var(--shell-fill);width:32px;height:32px;border-radius:var(--shell-radius);display:grid;place-items:center}
.show button{outline:1px dashed var(--workspace-muted);outline-offset:-1px}
.hit-test button:focus-visible{outline:2px solid currentColor;outline-offset:2px}
</style>
