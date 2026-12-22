<script setup lang="ts">
import { computed } from 'vue';
import { Button, Menu, PlusIcon } from '@alma-tokens/ds-vue';
import { channelLabel, type AppearanceChannel } from '../../appearanceChannels';

const props = defineProps<{ available: AppearanceChannel[] }>();
const emit = defineEmits<{ add: [channel: AppearanceChannel] }>();
const items = computed(() => props.available.map(value => ({ value, label: channelLabel(value) })));
function select(value: string | number) {
  const channel = props.available.find(item => item === value);
  if (channel) emit('add', channel);
}
</script>

<template>
  <Menu v-if="items.length > 1" :items="items" label="Add channel" size="sm" align="start" @select="select($event.value)">
    <template #trigger>
      <Button size="sm" intent="neutral" treatment="subtle"><template #leading-slot><PlusIcon/></template>Add channel</Button>
    </template>
  </Menu>
  <Button v-else-if="items.length" size="sm" intent="neutral" treatment="subtle" @click="select(items[0].value)">
    <template #leading-slot><PlusIcon/></template>Add {{ items[0].label }}
  </Button>
</template>
