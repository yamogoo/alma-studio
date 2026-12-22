<script setup lang="ts">
import type { CSSProperties } from 'vue';
import { slotList, type Composition } from '../product/brand';
import SlotContent from '../product/SlotContent.vue';

defineProps<{ item?: Composition; side: string; icon?: CSSProperties }>();
</script>

<template>
  <template v-if="item">
    <SlotContent v-for="child in slotList(item.slots?.[side])" :key="child.id ?? ''" :slot="child" :owner="item.component"
      :data-product-slot="side" :data-slot-item="child.id"
      :style="child.component === 'icon' && child.props.size == null ? icon : undefined" />
  </template>
</template>
