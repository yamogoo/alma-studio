<script setup lang="ts" generic="Row extends {key: string; state: string}, Channel extends string">
import { IconButton } from '@alma-tokens/ds-vue';
import { channelLabel } from '../../appearanceChannels';

import {useThemeBuilderStore} from '../../store';
const store=useThemeBuilderStore();
function sources(path?:string){
  return path?store.project?.targets.filter(t=>t.enabled&&(t.overrides.cells?.[path]?.[store.previewMode]||t.overrides.opacity?.[path]?.[store.previewMode])).map(t=>t.name)??[]:[];
}
function reset(path?:string){
 if(!path||!store.activeTarget)return;
 const {overrides}=store.activeTarget;
 store.editTokens(()=>{for(const entries of [overrides.cells,overrides.opacity]){
  const pair=entries?.[path];
  if(!entries||!pair)continue;
  delete pair[store.previewMode];
  if(!Object.keys(pair).length)delete entries[path];
 }});
}
defineProps<{
  label: string;
  heading: string;
  rows: Row[];
  channels: Channel[];
  titleFor?: (channel: Channel) => string;
  rowPath?: (row: Row) => string;
  pathFor?: (row: Row, channel: Channel) => string | undefined;
  removable?: Channel[];
  activeState?: string;
}>();
defineEmits<{ remove: [channel: Channel]; select: [row: Row, channel: Channel] }>();
</script>

<template>
  <div class="surface-state-list" role="table" :class="{'has-two-fields':channels.length===2,'has-actions':!!$slots.actions}" :style="{'--state-columns':channels.length+1}" :aria-label="label">
    <div class="surface-state-header" role="row">
      <span role="columnheader">{{ heading }}</span>
      <span v-for="channel in channels" :key="channel" role="columnheader">
        {{ titleFor?.(channel) ?? channelLabel(channel) }}
        <IconButton v-if="removable?.includes(channel)" size="xs" intent="neutral" treatment="transparent"
          :label="`Remove ${channelLabel(channel)}`" name="close-small" @click="$emit('remove',channel)"/>
      </span>
      <span v-if="$slots.actions" role="columnheader" aria-label="Actions"/>
    </div>
    <template v-for="(row,index) in rows" :key="row.key">
      <div class="surface-state-row" :data-workspace-token="rowPath?.(row)" role="row" :data-state-row="row.state" :aria-current="row.state===activeState||undefined">
        <div class="surface-state-name" role="rowheader"><slot name="name" :row="row"/></div>
        <div v-for="channel in channels" :key="channel" class="surface-state-cell" role="cell"
          :data-workspace-token="pathFor?.(row,channel)" @focusin="$emit('select',row,channel)" @click.capture="$emit('select',row,channel)">
          <span class="surface-cell-label">
            {{ titleFor?.(channel) ?? channelLabel(channel) }}
            <IconButton v-if="index===0 && removable?.includes(channel)" size="xs" intent="neutral" treatment="transparent"
              :label="`Remove ${channelLabel(channel)}`" name="close-small" @click="$emit('remove',channel)"/>
          </span>
          <slot :row="row" :channel="channel"/>
          <template v-if="sources(pathFor?.(row,channel)).length">
            <button v-if="store.activeTarget&&sources(pathFor?.(row,channel)).includes(store.activeTarget.name)" type="button" @click="reset(pathFor?.(row,channel))">Reset to shared</button>
            <small v-else-if="!store.activeTarget">Mixed · {{sources(pathFor?.(row,channel)).join(', ')}}</small>
          </template>
        </div>
        <div v-if="$slots.actions" class="surface-row-actions" role="cell">
          <slot name="actions" :row="row"/>
        </div>
      </div>
      <slot name="detail" :row="row"/>
    </template>
  </div>
</template>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
@use "../../../../../../../packages/tokens/scss/foundation/typography/metrics.scss" as type;
.surface-state-list {
  container: state-list / inline-size;
  border-top: var(--#{$prefix}-sizing-strokewidth-2) solid var(--workspace-border);
}
.surface-state-row[aria-current=true] {
  box-shadow: inset 2px 0 var(--#{$prefix}-color-focus-border);
}
.surface-state-header, .surface-state-row {
  display: grid;
  grid-template-columns: repeat(var(--state-columns), minmax(0, 1fr));
  align-items: center;
  border-bottom: var(--#{$prefix}-sizing-strokewidth-2) solid var(--workspace-border);
}
.surface-state-header {
  min-height: $spacing-10 + $spacing-1;
  padding: $spacing-4;
  gap: $spacing-8;
  color: var(--workspace-muted);
  font-size: var(--#{$prefix}-typography-label-sm-fontsize);
}
.surface-state-row {
  min-height: $spacing-12 + $spacing-9;
  gap: $spacing-8;
  padding: $spacing-4;
}
.is-surface-setup .surface-state-row {
  align-items: start;
  padding-block: $spacing-6 $spacing-4;
}
.is-surface-setup .surface-state-cell { padding-block-start: $spacing-1; }
.is-surface-setup .surface-state-cell :deep(.appearance-color-field:not(.has-key-color)) { row-gap: $spacing-6; }
.surface-state-name, .surface-state-cell {
  min-width: 0;
  display: grid;
  align-content: center;
  gap: $spacing-2;
}
.surface-state-name :deep(small) { font-size: type.$font-size-2; color: var(--workspace-muted); }
.surface-state-cell { position: relative; }
.surface-cell-label { display: none; }
@container state-list (max-width: 760px) {
  .surface-state-header { display: none; }
  .surface-state-row { grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: $spacing-4; padding-block: $spacing-5; }
  .surface-state-name { grid-column: 1/-1; }
  .surface-cell-label { display: flex; font-size: type.$font-size-2; color: var(--workspace-muted); }
}
@container state-list (min-width: 570px) and (max-width: 760px) {
  .has-two-fields .surface-state-header, .has-two-fields .surface-state-row {
    display:grid;
    grid-template-columns:repeat(3,minmax(0,1fr));
    gap:$spacing-5;
  }
  .has-two-fields .surface-state-name {grid-column:auto}
  .has-two-fields .surface-cell-label {display:none}
}
@container state-list (min-width: 300px) and (max-width: 545px) {
  .is-linked .surface-state-row { grid-template-columns: minmax(0, 1fr); }
  .is-linked .surface-state-name {
    grid-template-columns: 76px minmax(0, 1fr);
    align-items: center;
  }
  .is-linked .surface-state-cell :deep(.appearance-color-field) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
  }
  .is-linked .surface-state-name :deep(small) { justify-self: end; }
}
@container state-list (min-width: 390px) and (max-width: 545px) {
  .is-linked .surface-state-cell {
    grid-template-columns: 76px minmax(0, 1fr);
    align-items: center;
  }
}

.surface-state-header > span, .surface-cell-label { align-items: center; justify-content: space-between; }
.surface-state-header > span { display: flex; }
.surface-cell-label { min-height: $spacing-6; }
@container editor (max-width: 380px) {
  .surface-state-row { grid-template-columns: minmax(0, 1fr); }
}
.surface-row-actions { display:flex; align-items:center; justify-content:flex-end; gap:$spacing-2; }
.has-actions .surface-state-row, .has-actions .surface-state-header {
  grid-template-columns:repeat(var(--state-columns), minmax(0, 1fr)) $spacing-12;
}
@container state-list (max-width:760px) {
  .has-actions .surface-state-header { display:grid; }
  .has-actions .surface-state-name { grid-column:auto; }
  .has-actions .surface-cell-label { display:none; }
  .has-actions .surface-state-header, .has-actions .surface-state-row { gap:$spacing-4; }
}
@container state-list (max-width:480px) {
  .has-actions .surface-state-header { display:none; }
  .has-actions .surface-state-row { grid-template-columns:minmax(0,1fr) auto; }
  .has-actions .surface-state-name { grid-column:1/-1; }
  .has-actions .surface-cell-label { display:flex; }
  .surface-row-actions { grid-column:2; grid-row:2; }
}
</style>
