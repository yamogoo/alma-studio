<script setup lang="ts">
import { Input } from '@alma-tokens/ds-vue';
import { computed, ref, useId, watch } from 'vue';
import { formatTokenValue, type ReferenceCandidate } from '../../tokenAuthoring';

const props = defineProps<{
  label?: string;
  reference?: string;
  resolved?: unknown;
  candidates: readonly ReferenceCandidate[] | (() => readonly ReferenceCandidate[]);
  readonly?: boolean;
  invalid?: boolean;
  open: boolean;
}>();
const emit = defineEmits<{ select: [path: string]; pick: [] }>();
const draft = ref<string>();
const error = ref('');
const errorId = useId();
const display = computed(() => formatTokenValue(props.resolved, 'px'));

function cancel() {
  draft.value = undefined;
  error.value = '';
}
watch(() => [props.reference, props.resolved], cancel);

function commit() {
  if (draft.value === undefined) return;
  const text = draft.value.trim();
  const pixels = /^(\d+(?:[.,]\d+)?|[.,]\d+)\s*(?:px)?$/i.exec(text);
  const value = pixels ? Number(pixels[1].replace(',', '.')) : undefined;
  if (text === props.reference || value !== undefined && value === props.resolved) return cancel();

  const candidates = typeof props.candidates === 'function' ? props.candidates() : props.candidates;
  const matches = candidates.filter(item => item.compatible !== false &&
    (value === undefined ? item.path === text : item.resolved === value));
  if (matches.length !== 1) {
    error.value = matches.length ? 'Several tokens match. Choose a reference.' : 'Choose a value or token from this scale.';
    return;
  }
  emit('select', matches[0].path);
  cancel();
}
</script>

<template>
  <div class="geometry-value">
    <Input size="sm" :model-value="draft ?? display" :readonly="readonly"
      :aria-label="label" :aria-describedby="error ? errorId : undefined"
      :invalid="invalid || !!error" autocomplete="off" spellcheck="false"
      @update:model-value="draft = $event; error = ''"
      @blur="commit" @keydown.enter.prevent="commit" @keydown.esc.stop="cancel">
      <template #trailing-slot>
        <button class="geometry-reference" type="button" :disabled="readonly" :title="reference"
          :aria-label="label + ' reference'" aria-haspopup="dialog" :aria-expanded="open"
          @click="cancel(); emit('pick')">{{ reference?.split('/').slice(-2).join('/') }}</button>
      </template>
    </Input>
    <small v-if="error" :id="errorId" role="alert">{{ error }}</small>
  </div>
</template>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
.geometry-value {
  min-width: 0;
  max-width: 200px;
  :deep(input) { font-variant-numeric: tabular-nums; }
  :deep(.#{$prefix}-input__trailing-slot) { max-width: 60%; }
  small { color: var(--#{$prefix}-color-text-error-fg); }
}
.geometry-reference {
  background: none;
  border: 0;
  padding: 0;
  color: var(--workspace-muted);
  font: inherit;
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  &:enabled { cursor: pointer; }
  &:enabled:hover, &:focus-visible { color: var(--workspace-text); text-decoration: underline; }
}
</style>
