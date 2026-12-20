<script setup lang="ts">
import { LocaleProvider } from '@ark-ui/vue/locale'
defineProps<{ dir: 'ltr' | 'rtl'; locale: string }>()
</script>

<template>
  <div :dir="dir" :lang="locale">
    <LocaleProvider :locale="locale"><slot /></LocaleProvider>
  </div>
</template>
