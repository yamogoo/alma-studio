<script setup lang="ts">
import { useSlotHosts } from './slotHosts';
import { computed, ref } from 'vue';
import {
  ActionMessage, ActionMessageProvider, Alert, Badge, Button, EmptyStateBlock, Notice, NotificationSheet,
  NotificationSheetContent, NotificationSheetHeader, NotificationSheetProvider, ProgressBar, Skeleton,
  SplashScreen, Spinner, Tag, Text, type ActionMessageItem,
} from '@alma-tokens/ds-vue';
import type { CatalogExampleProps } from './entries';

const props = defineProps<CatalogExampleProps>();
const kit = useSlotHosts(props, {
  ActionMessage, ActionMessageProvider, Alert, Badge, EmptyStateBlock, Notice, NotificationSheet,
  NotificationSheetContent, NotificationSheetHeader, NotificationSheetProvider, SplashScreen, Tag,
});
const copy = {
  neutral: ['Shared collection', 'Changes are visible to your team.'],
  info: ['Export in progress', 'You can keep editing while the file is prepared.'],
  success: ['Changes saved', 'Your workspace is up to date.'],
  warning: ['Unsaved changes', 'Save this collection before closing the window.'],
  danger: ['Could not save changes', 'Your draft is still available. Check your connection and try again.'],
};
const message = computed(() => copy[props.variant?.intent as keyof typeof copy] ??
  (props.name === 'Notice' ? copy.neutral : props.name === 'ActionMessage' ? ['Palette saved', 'Your changes are available.'] : copy.success));

const open = ref(props.name === 'ActionMessage' || props.name === 'Notice');
const created = ref(false);
const messages = ref<ActionMessageItem[]>([]);
let nextId = 1;

function notify() {
  messages.value.push({ id: nextId++, title: 'Palette saved', description: 'Your changes are available.', intent: 'success' });
}
</script>

<template>
  <template v-if="name === 'ActionMessage' || name === 'Notice'">
    <kit.ActionMessage
      v-if="name === 'ActionMessage'" v-model="open" :title="message[0]"
      :description="message[1]" intent="success" closable v-bind="variant" />
    <kit.Notice v-else v-model="open" :title="message[0]" closable v-bind="variant">{{ message[1] }}</kit.Notice>
    <Button v-if="!open" size="md" @click="open = true">Show message</Button>
  </template>
  <kit.ActionMessageProvider v-else-if="name === 'ActionMessageProvider'" :messages="messages" @dismiss="messages = messages.filter(message => message.id !== $event.id)" v-bind="variant">
    <Button size="md" @click="notify">Show notification</Button>
  </kit.ActionMessageProvider>
  <kit.Alert v-else-if="name === 'Alert'" :title="message[0]" intent="success" v-bind="variant">{{ message[1] }}</kit.Alert>
  <kit.Badge v-else-if="name === 'Badge'" intent="success" v-bind="variant">{{ label && label !== 'Badge' ? label : 'Published' }}</kit.Badge>
  <template v-else-if="name === 'EmptyStateBlock'">
    <kit.EmptyStateBlock v-bind="variant" v-if="!created" title="No collections" description="Create a collection to group exports." action-label="New collection" @action="created = true" />
    <Text v-else role="status">Collection created.</Text>
  </template>
  <kit.NotificationSheetProvider v-else-if="name.startsWith('NotificationSheet')" class="example-notifications">
    <Button size="md" @click="open = true">Show notification sheet</Button>
    <kit.NotificationSheet v-bind="name === 'NotificationSheet' ? variant : undefined" v-model:open="open" label="Workspace update">
      <kit.NotificationSheetHeader v-bind="name === 'NotificationSheetHeader' ? variant : undefined" title="Palette updated" />
      <kit.NotificationSheetContent icon="check" label="The accent colors are ready." />
    </kit.NotificationSheet>
  </kit.NotificationSheetProvider>
  <template v-else-if="name === 'ProgressBar'">
    <ProgressBar v-bind="variant" :value="0.64" aria-label="Export progress" />
    <ProgressBar v-bind="variant" aria-label="Preparing download" />
  </template>
  <div v-else-if="name === 'Skeleton'" class="example-stack" role="status" aria-label="Loading collection">
    <Skeleton v-bind="variant" width="60%" />
    <Skeleton v-bind="variant" width="90%" />
    <Skeleton v-bind="variant" width="75%" />
  </div>
  <Spinner v-else-if="name === 'Spinner'" label="Preparing export" v-bind="variant" />
  <kit.SplashScreen v-else-if="name === 'SplashScreen'" title="Alma Tokens" status="Loading workspace" :progress="0.64" />
  <kit.Tag v-else-if="name === 'Tag'" v-bind="variant">Draft</kit.Tag>
</template>
