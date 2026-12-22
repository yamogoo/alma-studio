<script setup lang="ts">
import { computed, nextTick, useId, useTemplateRef } from 'vue';
import { Tabs } from '@alma-tokens/ds-vue';
import ApiDocumentation from './ApiDocumentation.vue';
import type { ReferenceDocumentation } from './types';

const props = withDefaults(defineProps<{ motion?:boolean; documentation?: ReferenceDocumentation; label: string; scrollOnChange?: boolean }>(), { scrollOnChange: true });
const section = defineModel<string>({ default: 'setup' });
const sections = computed(()=>[{ value:'setup', label:'Setup' }, ...(props.motion?[{value:'motion',label:'Motion'}]:[]), {value:'api',label:'API'}]);
const panelId = `${useId()}-documentation-panel`;
const tabIds = { trigger: (value: string) => `${panelId}-${value}` };
const panel = useTemplateRef<HTMLElement>('panel');

async function selectSection(value: string) {
  section.value = value;
  if (!props.scrollOnChange) return;
  await nextTick();
  panel.value?.scrollIntoView({ block: 'start', behavior: 'instant' });
}
</script>

<template>
  <Tabs v-if="documentation" :model-value="section" @update:model-value="selectSection" :items="sections" :label="label" list-only :panel-id="panelId" :ids="tabIds" class="documentation-section-tabs" />
  <div ref="panel" :id="documentation ? panelId : undefined" :role="documentation ? 'tabpanel' : undefined" :aria-labelledby="documentation ? tabIds.trigger(section) : undefined" class="documentation-section-panel">
    <div v-show="!documentation || section !== 'api'" class="documentation-setup-panel"><slot /></div>
    <slot v-if="section === 'api'" name="api-actions" />
    <ApiDocumentation v-if="documentation && section === 'api'" :key="documentation.title" :documentation="documentation" />
  </div>
</template>

<style scoped lang="scss">
@use '../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
@use '../components/token-editor/tokenEditorLayout' as layout;

.documentation-section-tabs {
  @include layout.section-tabs;
  position: sticky;
  top: calc(-1 * var(--token-editor-content-padding-top, 0px));
  z-index: 3;
  padding-block: $spacing-4;
  background: var(--workspace-bg);
}
.documentation-section-panel, .documentation-setup-panel {
  display: grid;
  align-content: start;
  min-width: 0;
  gap: inherit;
}
.documentation-section-panel { scroll-margin-block-start: $spacing-12; }
</style>
