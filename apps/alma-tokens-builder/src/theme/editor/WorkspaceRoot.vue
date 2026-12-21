<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/ds-vue';
import { projectId } from '../../draftStorage';
import App from './App.vue';
import { useThemeBuilderStore } from './store';

const store = useThemeBuilderStore();
</script>

<template>
  <App v-if="store.ready" />
  <div v-else-if="store.validating" role="status">Preparing theme…</div>
  <span v-if="store.ready" role="status" :class="`${dsPrefix}-sr-only`">{{ store.message }}</span>
  <div v-if="store.saveError" role="alert" class="service-error">
    {{ store.saveError }}
    <button type="button" @click="store.retrySave">Retry save</button>
  </div>
  <div v-else-if="store.editError" role="alert" class="service-error">
    {{ store.editError }}
    <button type="button" @click="store.editError=''">Dismiss</button>
  </div>
  <div v-else-if="store.buildError" role="alert" class="service-error">
    {{ store.ready ? 'Showing the last completed theme.' : 'Could not load the theme.' }}
    {{ store.buildError }}
    <a v-if="!store.ready && projectId" href="?projects">Projects</a>
    <button type="button" @click="store.retryBuild">Retry</button>
  </div>
</template>

<style scoped>
.service-error {
  position: fixed;
  inset: auto 1rem 1rem;
  z-index: 10000;
  padding: 1rem;
  color: CanvasText;
  background: Canvas;
  border: 1px solid currentColor;
}
</style>
