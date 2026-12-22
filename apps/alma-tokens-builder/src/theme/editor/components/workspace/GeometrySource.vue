<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import {activeTargets,sizeLabel} from '../../projectInteraction';
import { Button,ArrowForward } from '@alma-tokens/ds-vue';
import { useThemeBuilderStore } from '../../store';
import { useTokenAuthoring } from '../../useTokenAuthoring';
import { foundationUnit, thresholdProblem } from '../../specializedEditors';
import { intentLabel } from '../../workbench/catalog/entries';
import type { SpecimenContext } from '../../workbench/resolveSpecimen';
import ComponentGeometryMatrix from '../token-editor/ComponentGeometryMatrix.vue';
import NumericTokenCell from '../token-editor/NumericTokenCell.vue';

const props = defineProps<{
  path: string;
  density: SpecimenContext['density'];
  platform: NonNullable<SpecimenContext['platform']>;
  component: string;
}>();
defineEmits<{ back: [] }>();
const store = useThemeBuilderStore();
const catalog = useTokenAuthoring();
const content = ref<HTMLElement>();
const back = ref<HTMLButtonElement>();
const prefix = 'component/default/archetypes/';
// A materialized component token may point to a shared control through another alias.
const source = computed(() => {
  const seen = new Set<string>();
  let path = props.path;
  while (!path.startsWith(prefix) && !seen.has(path)) {
    seen.add(path);
    const refs = catalog.index.value.get(path)?.references;
    const next = refs?.[props.density] || refs?.reference;
    if (!next) break;
    path = next;
  }
  return path;
});
const owner = computed(() => source.value.startsWith(prefix) ? source.value.slice(prefix.length).split('/')[0] : '');
const foundation = computed(() => store.generated.foundations.find(item => item.name === source.value));
const steps = computed(() => store.generated.foundations.filter(item => item.kind === foundation.value?.kind));
const platformSettings = computed(() => store.config.axes!.platform[props.platform]);
const title = computed(() => owner.value ? 'Geometry · ' + intentLabel(owner.value) :
  foundation.value ? 'Foundations · ' + intentLabel(foundation.value.kind) : 'Geometry · Platform');
function editStep(path: string, value?: number) {
  store.editTokens(() => {
    const values = store.config.foundations.values ??= {};
    if (value === undefined) delete values[path];
    else values[path] = value;
  });
}
function editTarget(value: number) {
  store.editTokens(() => { platformSettings.value.minTargetSize = value; });
}
function reveal() {
  const area = content.value;
  const target = area?.querySelector<HTMLElement>('[aria-current="true"]');
  if (area && target) area.scrollTop += target.getBoundingClientRect().top - area.getBoundingClientRect().top - 48;
}
onMounted(() => {
  back.value?.focus({ preventScroll: true });
  reveal();
});
watch(source, reveal, { flush: 'post' });
</script>

<template>
  <section class="geometry-source" :aria-label="title" @keydown.esc.stop.prevent="$emit('back')">
    <button ref="back" type="button" class="back" @click="$emit('back')">
      <ArrowForward aria-hidden="true"/> Back to {{ component }}
    </button>
    <header><h4>{{ title }}</h4><span>{{ foundation ? foundationUnit(foundation.kind) : owner ? density + ' density' : platform }}</span></header>
    <p>Shared settings affect all components using these values.</p>
    <div ref="content" class="source-content">
      <ComponentGeometryMatrix v-if="owner" layout="inspector" :owner="owner" :selected="source" :preview-density="density" />
      <template v-else-if="foundation">
        <div v-for="step in steps" :key="step.name" class="step" :aria-current="step.name === source || undefined">
          <span>{{ step.name }}</span>
          <NumericTokenCell :model-value="step.value" :unit="foundationUnit(step.kind)" :aria-label="step.name"
            :min="step.kind === 'zIndex' ? undefined : 0" :resettable="store.config.foundations.values?.[step.name] !== undefined"
            :validate="value => ['breakpoint','window-width','window-height'].includes(step.kind) ? thresholdProblem(steps,step.name,value) : undefined"
            @update:model-value="editStep(step.name, $event)" @reset="editStep(step.name)" />
        </div>
      </template>
      <div v-else-if="source === 'platform/interaction/minTargetSize'" class="step">
        <span>Minimum target size</span>
        <template v-if="store.project">
          <span v-for="t in activeTargets(store.project,store.activeTarget?.id)" :key="t.id">{{t.name}} · {{sizeLabel(t)}}</span>
          <Button size="sm" @click="store.openSettings('Target Size')">Edit settings</Button>
        </template>
        <NumericTokenCell v-else :model-value="platformSettings.minTargetSize" :min="1" unit="px"
          aria-label="Minimum interaction target" @update:model-value="editTarget"/>
      </div>
      <p v-else>{{ source }} · {{ catalog.resolved(source, density) }} px</p>
    </div>
  </section>
</template>

<style scoped lang="scss">
.geometry-source { display: flex; flex-direction: column; min-height: 0; padding: 12px 16px; }
.back, header { display: flex; align-items: center; gap: 8px; }
.back {
  align-self: flex-start; background: none; border: 0; cursor: pointer; color: inherit;
  font: inherit; padding: 4px 0; margin-bottom: 12px;
  &:hover { text-decoration: underline; }
  svg { width: 15px; height: 15px; transform: rotate(180deg); }
}
header { justify-content: space-between; }
h4 { font-size: 13px; margin: 0; }
header span, p { color: var(--workspace-muted); }
p { line-height: 1.5; margin: 8px 0 12px; }
.source-content { overflow: auto; min-height: 0; border-top: 1px solid var(--workspace-border); }
.step {
  display: grid; grid-template-columns: 1fr minmax(100px, 46%); gap: 8px; align-items: center; padding: 6px;
  &[aria-current] { background: var(--workspace-hover); border-radius: var(--inspector-radius); }
}
</style>
