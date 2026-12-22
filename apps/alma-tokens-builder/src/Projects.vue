<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Button, TextInput } from '@alma-tokens/ds-vue';
import { requestService, serviceMessage } from './theme/editor/services';
import { createDraftStorage, projectDocument } from './draftStorage';
import logo from './assets/almaLogo.svg';

const storage = createDraftStorage();
const projects = ref<{ id: string; name: string }[]>([]);
const name = ref('');
const busy = ref(true);
const error = ref('');

onMounted(async () => {
  try { projects.value = await storage.projects(); }
  catch (cause) { error.value = serviceMessage(cause); }
  finally { busy.value = false; }
});

async function create() {
  if (!name.value.trim() || busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    const { config } = await requestService('initialize', {});
    const id = await storage.create(name.value, projectDocument(config));
    location.assign('?project=' + id);
  } catch (cause) {
    error.value = serviceMessage(cause);
    busy.value = false;
  }
}
</script>

<template>
  <main class="projects">
    <section>
      <header>
        <img :src="logo" alt="" width="26" height="26" />
        <strong>Alma Tokens</strong>
        <a href="./">Open draft</a>
      </header>
      <h1>My projects</h1>
      <p>Projects are saved in this browser. Export a copy to keep a backup.</p>
      <form class="create" @submit.prevent="create">
        <TextInput size="sm" v-model="name" aria-label="Project name" placeholder="Project name" maxlength="100" required />
        <Button size="sm" type="submit" :disabled="busy || !name.trim()">Create project</Button>
      </form>
      <p v-if="error" role="alert">{{ error }} <a href="?projects">Reload</a></p>
      <p v-else-if="busy" role="status">Preparing projects…</p>
      <p v-else-if="!projects.length">Create a project to start editing tokens.</p>
      <a v-for="item in projects" :key="item.id" class="project" :href="'?project=' + item.id">
        {{ item.name }} <span aria-hidden="true">→</span>
      </a>
    </section>
  </main>
</template>

<style scoped>
main { height: 100%; overflow: auto; font-family: 'Geist Variable', sans-serif; }
section { max-width: 42rem; margin: auto; padding: 2rem 1.25rem; }
header, .project { display: flex; align-items: center; gap: .65rem; }
header a { margin-left: auto; }
header, .project { font: var(--shell-font); }
h1 { margin-top: 12vh; letter-spacing: -.04em; }
.create { display: grid; align-items: center; grid-template-columns: minmax(0, 1fr) auto; gap: .75rem; margin-bottom: 2rem; }
a { color: inherit; }
.project { border-top: 1px solid var(--app-color-border); padding: .5rem; justify-content: space-between; overflow-wrap: anywhere; text-decoration: none; }
.project:hover { text-decoration: underline; }
p { color: var(--app-color-text-secondary); font-size: .9rem; }
</style>
