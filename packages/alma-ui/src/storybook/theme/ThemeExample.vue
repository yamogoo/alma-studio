<script setup lang="ts">
import { AlmaThemeProvider, Button, Dialog, Input, type Density, type ThemeMode } from '@alma-tokens/alma-ui'
import { brandTheme, editorTheme } from './alma.theme'

defineProps<{ mode: ThemeMode, density: Density }>()
</script>

<template>
  <div class="theme-example">
    <section>
      <h3>Alma</h3>
      <Button>Alma</Button>
    </section>
    <AlmaThemeProvider as="section" :theme="brandTheme">
      <h3>Brand</h3>
      <Button>Сохранить</Button>
    </AlmaThemeProvider>
    <AlmaThemeProvider as="section" :theme="editorTheme" :mode="mode" :density="density">
      <h3>Editor</h3>
      <Input aria-label="Название" placeholder="Название" />
      <Button>Запустить</Button>
      <Button size="lg" intent="danger">Удалить</Button>
      <AlmaThemeProvider :overrides="{ components: { Button: { defaults: { size: 'md' } } } }">
        <Dialog title="Подтверждение" description="Сохранить изменения в редакторе?">
          <template #trigger><Button>Подтвердить</Button></template>
          <Button>Сохранить изменения</Button>
        </Dialog>
      </AlmaThemeProvider>
    </AlmaThemeProvider>
  </div>
</template>

<style lang="scss">
@use "../../../../tokens/scss/prefix" as *;
.theme-example {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
  gap: 1rem;

  > section {
    display: flex;
    flex-wrap: wrap;
    align-content: start;
    align-items: center;
    gap: 1rem;
    padding: 1.5rem;
    background: var(--#{$prefix}-color-canvas-bg);
    color: var(--#{$prefix}-color-text-primary-fg);
    border: 1px solid var(--#{$prefix}-color-separator-default-border);
    border-radius: 1rem;
  }
  h3 { width: 100%; margin: 0; }
}
</style>
