<script setup lang="ts">
import { computed, ref } from 'vue';
import { CodeBlock, Select } from '@alma-tokens/ds-vue';

const samples = [
 {value:'typescript',label:'TypeScript',code:`// Semantic surface
interface Surface {
  intent: string;
  opacity: number;
}

const surface: Surface = {
  intent: 'action',
  opacity: 0.8,
};

function isVisible(
  value: Surface
): boolean {
  return value.opacity > 0;
}`},
 {value:'css',label:'CSS',code:`/* Surface styling */
:root {
  --surface-opacity: 0.8;
}

.surface:hover {
  opacity: var(--surface-opacity);
  display: block !important;
}`},
 {value:'markup',label:'HTML',code:`<!-- Action surface -->
<button
  type="button"
  aria-pressed="false"
>
  Save &amp; close
</button>`},
 {value:'json',label:'JSON',code:`{
  "intent": "action",
  "opacity": 0.8,
  "enabled": true,
  "fallback": null
}`},
 {value:'diff',label:'Diff',code:`@@ -1,3 +1,3 @@
 const surface = {
-  opacity: 0.8,
+  opacity: 1,
 };`},
] as const;
const language=ref<string>('typescript');
const sample=computed(()=>samples.find(item=>item.value===language.value)??samples[0]);
</script>

<template>
 <section class="code-colors-preview" aria-label="Syntax preview">
  <Select v-model="language" :items="samples" aria-label="Syntax language"/>
  <CodeBlock :code="sample.code" :language="sample.value" :title="sample.label" :line-numbers="false"/>
 </section>
</template>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
.code-colors-preview {display:grid;gap:$spacing-5;padding:$spacing-5;min-inline-size:0;}
.code-colors-preview :deep(pre) {white-space:pre-wrap;overflow-wrap:anywhere;}
</style>
