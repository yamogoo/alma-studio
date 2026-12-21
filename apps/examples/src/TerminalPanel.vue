<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { Button, Code, IconButton, Input, Layout, PlusIcon, Resizable, ScrollView, Tabs, Text } from '@alma-tokens/ds-vue';

export interface ConsoleLine { text: string; kind: 'command' | 'success' | 'info' | 'error' }
const props = defineProps<{ lines: readonly ConsoleLine[]; checksRun: boolean; output: string }>();
const emit = defineEmits<{ command: [command:string]; clear: []; close: []; run: [] }>();
const tab = defineModel<string>('tab', { required: true });
const command = ref('');
const bottom = ref<HTMLElement>();
const items = [{value:'problems',label:'Problems'}, {value:'output',label:'Output'}, {value:'terminal',label:'Terminal'}];
const terminalSplit=ref([56,44]);
const localTerminal=ref(false);
function submit() {
  if (!command.value.trim()) return;
  emit('command',command.value.trim()); command.value='';
}
watch(() => props.lines.length, async () => { await nextTick(); bottom.value?.scrollIntoView({block:'end'}); });
</script>

<template>
  <section class="console-panel" aria-label="Output panel" data-archetype="panel">
    <div class="console-header">
      <Tabs v-model="tab" :items="items" label="Output panel tabs" size="md" list-only panel-id="console-content" class="console-tabs" />
      <Layout orientation="horizontal" align-items="center" gap="xs">
        <IconButton intent="neutral" label="Start local demo terminal" size="sm" @click="localTerminal=true; tab='terminal'"><PlusIcon /></IconButton>
        <IconButton intent="neutral" name="delete" label="Clear terminal" size="sm" :disabled="tab!=='terminal'" @click="emit('clear')" />
        <IconButton intent="neutral" name="close" label="Hide output panel" size="sm" @click="emit('close')" />
      </Layout>
    </div>
    <div id="console-content" role="tabpanel" :aria-label="tab" class="console-content">
      <div v-if="tab==='terminal' && !localTerminal" class="terminal-unavailable"><Text variant="body-sm">Terminals are available in the local demo. Use the terminal toolbar to start a session.</Text></div>
      <Resizable v-else-if="tab==='terminal'" v-model:size="terminalSplit" orientation="horizontal" :first-min="25" :second-min="20" label="Resize terminal sessions" class="terminal-split">
        <template #first>
          <div class="terminal-session">
            <div class="session-label"><IconButton label="Build terminal" name="console" size="sm" intent="neutral" treatment="transparent" disabled /><Text variant="caption-sm" color="secondary">pnpm · alma-workbench</Text></div>
            <ScrollView class="console-scroll" label="Terminal log">
              <div role="log" aria-live="polite" class="console-lines">
                <Text v-for="(line, index) in lines" :key="index" as="div" variant="code-sm" :color="line.kind==='success'?'success':line.kind==='error'?'error':line.kind==='command'?'primary':'secondary'">{{ line.text }}</Text>
                <div ref="bottom" aria-hidden="true" />
              </div>
            </ScrollView>
            <form @submit.prevent="submit" class="console-form">
              <Text variant="code-sm" color="accent">❯</Text>
              <Input v-model="command" size="sm" treatment="subtle" aria-label="Terminal command" placeholder="Type help" class="console-command" />
              <Button size="sm" type="submit" intent="neutral" treatment="transparent" :disabled="!command.trim()">Enter</Button>
            </form>
          </div>
        </template>
        <template #second>
          <div class="terminal-session watch-session">
            <div class="session-label"><IconButton label="Watch terminal" name="console" size="sm" intent="neutral" treatment="transparent" disabled /><Text variant="caption-sm" color="secondary">pnpm · watch</Text></div>
            <ScrollView label="Watch log" class="console-scroll">
              <div class="console-lines">
                <Text as="div" variant="code-sm" color="secondary">[alma-examples] development session</Text>
                <Text as="div" variant="code-sm" color="success">  ✓ Runtime tokens loaded</Text>
                <Text as="div" variant="code-sm" color="success">  ✓ Vue components ready</Text>
                <Text as="div" variant="code-sm">[watch] Workspace example mounted</Text>
                <Text as="div" variant="code-sm" color="secondary">[watch] Waiting for local file edits</Text>
                <Text v-if="checksRun" as="div" variant="code-sm" color="success">  ✓ Demo checks passed</Text>
              </div>
            </ScrollView>
          </div>
        </template>
      </Resizable>
      <Code v-else-if="tab==='output'" :code="output || 'Run the demo checks to inspect the output.'" :line-numbers="false" title="Output" class="console-output" />
      <div v-else-if="tab==='problems'" class="console-problems">
        <Text variant="label-md" :color="checksRun?'success':'secondary'">{{ checksRun ? 'No problems in the demo checks.' : 'Run checks to view results.' }}</Text>
        <Button v-if="!checksRun" size="sm" intent="accent" treatment="subtle" @click="emit('run')">Run demo checks</Button>
      </div>
      <div v-else class="console-problems"><Text variant="caption-md" color="secondary">{{ tab==='ports'?'No forwarded demo ports.':'No debugger attached.' }}</Text></div>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use "@alma-tokens/tokens/scss/prefix" as *;
.console-panel { border:var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-panel-border); border-radius:var(--#{$prefix}-sizing-archetype-panel-md-radius); overflow:hidden; display: flex; flex-direction: column; min-width: 0; min-height: 0; height: 100%; background: var(--#{$prefix}-color-sidebar-default-bg); color: var(--#{$prefix}-color-text-primary-fg); }
.console-header { display:flex; align-items:center; justify-content:space-between; gap:var(--#{$prefix}-sizing-archetype-inline-sm-gap); flex: none; background:var(--#{$prefix}-color-panel-bg); padding-inline: var(--#{$prefix}-sizing-archetype-panel-md-paddinginlinestart); border-block-end: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-separator-default-border); }
.console-tabs { --#{$prefix}-sizing-tab-paddingblock:var(--#{$prefix}-sizing-spacing-5); --#{$prefix}-sizing-tab-paddinginline:var(--#{$prefix}-sizing-spacing-8); --#{$prefix}-sizing-tabs-gap:var(--#{$prefix}-sizing-spacing-0); --#{$prefix}-color-tab-inactive-fg:var(--#{$prefix}-color-text-secondary-fg); flex: 1; min-width: 0; }
.console-tabs :deep(.#{$prefix}-tab[data-selected]) { background:var(--#{$prefix}-color-sidebar-default-bg); border-radius:var(--#{$prefix}-sizing-archetype-control-sm-radius) var(--#{$prefix}-sizing-archetype-control-sm-radius) 0 0; }
.console-content { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.terminal-split { flex:1; min-width:0; min-height:0; block-size:100%; }
.terminal-session { display:flex; flex-direction:column; height:100%; min-width:0; min-height:0; }
.session-label { flex:none; display:flex; align-items:center; gap:var(--#{$prefix}-sizing-archetype-inline-sm-gap); padding-inline:var(--#{$prefix}-sizing-archetype-panel-md-paddinginlinestart); border-bottom:var(--#{$prefix}-sizing-archetype-separator-thin-borderwidth) solid var(--#{$prefix}-color-separator-subtle-border); }
.console-scroll { flex: 1; min-height:0; }
.console-lines { white-space:pre-wrap; overflow-wrap:anywhere; padding:var(--#{$prefix}-sizing-archetype-panel-sm-paddingblock) var(--#{$prefix}-sizing-archetype-panel-md-paddinginlinestart); }
.console-form { flex: none; display: flex; align-items: center; gap: var(--#{$prefix}-sizing-archetype-inline-sm-gap); padding: var(--#{$prefix}-sizing-archetype-panel-sm-paddingblock) var(--#{$prefix}-sizing-archetype-panel-md-paddinginlinestart); }
.console-command { flex: 1; min-width: 0; }
.terminal-unavailable { padding:var(--#{$prefix}-sizing-spacing-7) var(--#{$prefix}-sizing-spacing-8); }
.console-output { flex: 1; min-block-size: 0; }
.console-problems { display:grid; justify-items:start; gap:var(--#{$prefix}-sizing-archetype-stack-sm-gap); align-items: start; padding: var(--#{$prefix}-sizing-archetype-panel-md-paddingblock) var(--#{$prefix}-sizing-archetype-panel-md-paddinginlinestart); }
</style>
