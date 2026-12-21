<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {Button, Dialog} from '@alma-tokens/ds-vue';
import {useThemeBuilderStore} from '../../store';

const store = useThemeBuilderStore();
const open = ref(false);
const disabled = computed(() => store.validating || !!store.buildError || !store.resetCount);
const title = computed(() => {
  const count = store.resetCount;
  return `Reset overrides on ${count} ${count === 1 ? 'token' : 'tokens'}?`;
});
watch(() => store.validating, checking => { if (checking) open.value = false; });

function confirmReset() {
  if (!open.value || disabled.value) return;
  open.value = false;
  void store.applyProjectEdit({kind:'reset',appearance:store.previewAppearance});
}
</script>

<template>
  <Dialog v-model:open="open" role="alertdialog" :title="title"
    description="This resets all color and opacity overrides for foregrounds and backgrounds that failed contrast checks. It includes every appearance, even results hidden by filters.">
    <template #trigger>
      <Button size="sm" intent="action" treatment="subtle" :disabled="disabled"
        :title="disabled && !store.validating ? 'No failed contrast checks with overrides to reset' : undefined">Auto-fix errors</Button>
    </template>
    <p>We’ll check contrast again. You can undo the reset in one step.</p>
    <template #footer>
      <div class="validation-actions">
        <Button size="sm" intent="action" treatment="transparent" @click="open = false">Cancel</Button>
        <Button size="sm" intent="danger" treatment="solid" :disabled="disabled" @click="confirmReset">Reset overrides</Button>
      </div>
    </template>
  </Dialog>
</template>

<style scoped>
.validation-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; }
</style>
