<script setup lang="ts">
import { ref } from 'vue';
import {
  ActionMessage, ActionMessageProvider, Alert, Badge, Button, EmptyStateBlock, Notice, NotificationSheet,
  NotificationSheetContent, NotificationSheetHeader, NotificationSheetProvider, ProgressBar, Skeleton,
  SplashScreen, Spinner, Tag, Text, type ActionMessageItem,
} from '@alma-tokens/ds-vue';
import type { ComponentName } from './entries';

const { name } = defineProps<{ name: ComponentName }>();

const open = ref(name === 'ActionMessage' || name === 'Notice');
const created = ref(false);
const messages = ref<ActionMessageItem[]>([]);
let nextId = 1;

function notify() {
  messages.value.push({ id: nextId++, title: 'Palette saved', description: 'Your changes are available.', intent: 'success' });
}
</script>

<template>
  <template v-if="name === 'ActionMessage' || name === 'Notice'">
    <ActionMessage
      v-if="name === 'ActionMessage'" v-model="open" title="Palette saved"
      description="Your changes are available." intent="success" closable
    />
    <Notice v-else v-model="open" title="Shared collection" closable>Changes are visible to your team.</Notice>
    <Button v-if="!open" size="md" @click="open = true">Show message</Button>
  </template>
  <ActionMessageProvider v-else-if="name === 'ActionMessageProvider'" :messages="messages" @dismiss="messages = messages.filter(message => message.id !== $event.id)">
    <Button size="md" @click="notify">Show notification</Button>
  </ActionMessageProvider>
  <Alert v-else-if="name === 'Alert'" title="Changes saved" intent="success">Your workspace is up to date.</Alert>
  <Badge v-else-if="name === 'Badge'" intent="success">Published</Badge>
  <template v-else-if="name === 'EmptyStateBlock'">
    <EmptyStateBlock v-if="!created" title="No collections" description="Create a collection to group exports." action-label="New collection" @action="created = true" />
    <Text v-else role="status">Collection created.</Text>
  </template>
  <NotificationSheetProvider v-else-if="name.startsWith('NotificationSheet')" class="example-notifications">
    <Button size="md" @click="open = true">Show notification sheet</Button>
    <NotificationSheet v-model:open="open" label="Workspace update">
      <NotificationSheetHeader title="Palette updated" />
      <NotificationSheetContent icon="check" label="The accent colors are ready." />
    </NotificationSheet>
  </NotificationSheetProvider>
  <template v-else-if="name === 'ProgressBar'">
    <ProgressBar :value="0.64" aria-label="Export progress" />
    <ProgressBar aria-label="Preparing download" />
  </template>
  <div v-else-if="name === 'Skeleton'" class="example-stack" role="status" aria-label="Loading collection">
    <Skeleton width="60%" />
    <Skeleton width="90%" />
    <Skeleton width="75%" />
  </div>
  <Spinner v-else-if="name === 'Spinner'" label="Preparing export" />
  <SplashScreen v-else-if="name === 'SplashScreen'" title="Alma Tokens" status="Loading workspace" :progress="0.64" />
  <Tag v-else-if="name === 'Tag'">Draft</Tag>
</template>
