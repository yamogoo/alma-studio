<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button, PlusIcon, Select, Text, TextInput } from '@alma-tokens/ds-vue';
import { channelLabel } from '../../appearanceChannels';
import type { ExtensionGroup } from '../../domain';
import { effectTypes, type EffectType } from '../../metaEffects';
import { useThemeBuilderStore } from '../../store';
import { draftProblem, prepareToken, tokenKinds, type ThemeTokenKind } from '../../themeTokens';

const props = defineProps<{ title: string; initial: ThemeTokenKind; group?: ExtensionGroup }>();
const emit = defineEmits<{ created: [path: string] }>();
const store = useThemeBuilderStore();
const kind = ref(props.initial), effect = ref<EffectType>('shadow'), name = ref(''), error = ref('');
const kinds = tokenKinds.map(value => ({value, label:channelLabel(value)}));
const effects = effectTypes.map(value => ({value, label:channelLabel(value)}));
const names = {color:'New key color name', semantic:'New role name', gradient:'New gradient name', effect:'Effect name'};
const draft = computed(() => ({kind:kind.value, effect:effect.value, name:name.value}));
const problem = computed(() => draftProblem(store.config,draft.value));
watch(draft, () => { error.value = ''; });
function add() {
  if (problem.value) return;
  try {
    const token = prepareToken(store.config,draft.value,store.generated.colorRoles,store.generated.colors);
    store.editTokens(() => token.commit(props.group));
    name.value = '';
    error.value = '';
    emit('created',token.path);
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}
</script>

<template>
  <header class="token-creator">
    <Text as="h2" variant="title-md">{{title}}</Text>
    <form :class="{'has-subtype':kind==='effect'}" @submit.prevent="add">
      <Select v-model="kind" size="sm" aria-label="Token type" :items="kinds"/>
      <Select v-if="kind==='effect'" v-model="effect" size="sm" aria-label="Effect type" :items="effects"/>
      <TextInput v-model="name" size="sm" :aria-label="names[kind]" :placeholder="channelLabel(kind==='semantic'?'role':kind)+' name'"
        :aria-invalid="!!(name && problem)"/>
      <Button type="submit" size="sm" intent="action" :disabled="!!problem">
        <template #leading-slot><PlusIcon/></template>Add {{kind==='semantic'?'role':kind}}
      </Button>
    </form>
    <Text v-if="error || (name && problem)" variant="body-sm" color="error" role="alert">{{error || problem}}</Text>
  </header>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.token-creator,form { display:flex; align-items:center; gap:$spacing-4; flex-wrap:wrap; min-width:0; }
.token-creator { justify-content:space-between; }
h2 { margin:0; overflow-wrap:anywhere; }
form { flex:0 1 380px; max-width:100%; }
form.has-subtype { flex-basis:490px; }
form > * { min-width:0; }
form > :not(button) { flex:1 1 96px; }
form > :nth-last-child(2) { flex-basis:132px; }
[role=alert] { width:100%; text-align:end; }
@container editor (max-width:760px) { form { width:100%; } }
</style>
