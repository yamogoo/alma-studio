<script setup lang="ts">
import { Select } from '@alma-tokens/ds-vue';
import { gradientEasings, type GradientMotion } from '@alma-tokens/tokens/backgrounds';
import NumericTokenCell from './NumericTokenCell.vue';
defineProps<{ motion: GradientMotion; idle?: boolean }>();
const emit = defineEmits<{change: [patch: Partial<GradientMotion> ]}>();
const options = gradientEasings.map(value => ({ value, label: value }));
</script>

<template>
  <div class="motion-controls">
    <strong>{{ idle ? 'Idle destination' : 'Position' }}</strong>
    <label v-for="axis in (['x', 'y'] as const)" :key="axis">
      {{ axis.toUpperCase() }}
      <NumericTokenCell :model-value="motion[axis]" @update:model-value="emit('change', { [axis]: $event })" :min="0" :max="100" unit="%"
        :aria-label="(idle ? 'Idle ' : 'Position ') + axis.toUpperCase()"/>
    </label>
    <label>{{ idle ? 'Half-cycle' : 'Transition' }}
      <NumericTokenCell class="duration" :model-value="motion.duration" @update:model-value="emit('change', { duration: $event })" :min="idle ? 1 : 0" :max="60000" unit="ms"
        :aria-label="idle ? 'Idle duration' : 'Transition duration'"/>
    </label>
    <Select size="sm" class="easing" :model-value="motion.easing" @update:model-value="emit('change', { easing: $event as GradientMotion['easing'] })" :items="options" :label="idle ? 'Idle easing' : 'Transition easing'"/>
  </div>
</template>

<style scoped>
.motion-controls, label { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
.motion-controls { gap:10px; }
.token-numeric-cell { width:64px; }
.duration { width:90px; }
.easing { width:118px; }
</style>
