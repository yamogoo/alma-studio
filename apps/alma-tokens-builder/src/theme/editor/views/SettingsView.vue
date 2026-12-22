<script setup lang="ts">
import { computed } from 'vue';
import { Code, Text } from '@alma-tokens/ds-vue';
import { useThemeBuilderStore } from '../store';
import { themeCode } from '../themeCode';
import { useThemeExport } from '../themeExport';

defineProps<{ workspace?: boolean }>();
defineExpose({ navigation: [{ id: 'defineTheme', label: 'defineTheme' }], selection: 'defineTheme' });

const store = useThemeBuilderStore();
const themes = useThemeExport();
const source = computed(() => {
  if (store.step !== 'settings' || store.validating) return;
  if (store.buildError) return { error: store.buildError };
  try {
    const group = themes.activeGroup;
    const brand = store.projectSettings.brand;
    return { code: themeCode(store.projectName || group.label, store.config, store.generated,
      group.modes, brand?.version === 3 ? brand.product : undefined) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
});
</script>

<template>
  <section class="tb-view theme-settings" aria-label="AlmaDS theme">
    <Text as="h2" variant="label-lg">AlmaDS · defineTheme</Text>
    <Text as="p" variant="body-sm" color="secondary">
      {{ themes.activeGroup.label }} preset for AlmaThemeProvider. Use Export for the full token set.
    </Text>
    <Text v-if="!source" role="status" variant="body-sm">Generating theme…</Text>
    <Text v-else-if="source.error" role="alert" variant="body-sm" color="error">{{ source.error }}</Text>
    <Code v-else :code="source.code" :language="source.code && source.code.length > 50000 ? '' : 'typescript'"
      title="alma.theme.ts" copy-label="Copy defineTheme" />
  </section>
</template>

<style scoped>
.theme-settings {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.theme-settings > :is(h2, p) { margin: 0; }
</style>
