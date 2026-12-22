<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button, Field, TextInput } from '@alma-tokens/ds-vue';
import RecipeTokenPicker from '../workspace/RecipeTokenPicker.vue';
import EnumTokenCell from './EnumTokenCell.vue';
import { useThemeBuilderStore } from '../../store';
import { type RecipeDefinition } from '../../tokenArchitecture';
import { useTokenAuthoring } from '../../useTokenAuthoring';
import { propertyKind } from '@alma-tokens/tokens/recipe-token-kinds';
import { setRecipeToken } from '../../workbench/recipeMatrix';
import { recipeTokenProblem, type Selection } from '../../recipeStyles';

const props = defineProps<{recipe: RecipeDefinition}>();
const store = useThemeBuilderStore();
const appearance = computed(() => store.previewAppearance);
const conditions = ref<Selection>({});
const target = ref('');
const token = ref('');
const browsing = ref(false);
const catalog = useTokenAuthoring();
const property = computed(() => target.value.split('.')[1] ?? '');
const mode = computed(() => propertyKind(property.value) === 'color' ? store.previewMode : store.config.axes!.selection.density);
const problem = computed(() => {
  if (!token.value) return;
  const mismatch = recipeTokenProblem(property.value, token.value);
  if (mismatch) return mismatch;
  const entry = catalog.index.value.get(token.value);
  if (!entry || catalog.resolved(token.value, mode.value) === undefined) return 'Unknown or unresolved token.';
  if (propertyKind(property.value) === 'color' && entry.type !== 'color')
    return 'Choose a theme color.';
});
watch(target, () => { token.value = ''; browsing.value = false; });
const options = (values:string[]) => values.map(value => ({value,label:value}));
const axes = computed(() => {
  const {size,variants,states} = props.recipe.styles;
  return Object.entries({size,...variants,state:states}).map(([id,choices]) =>
    ({id,options:[{value:'',label:'Any'},...options(Object.keys(choices))]}));
});
const properties = computed(() => {
  const {base,size,variants,states,compoundVariants} = props.recipe.styles;
  const paths = new Set<string>();
  for (const slots of [base,...Object.values(size),...Object.values(variants).flatMap(choices=>Object.values(choices)),
    ...Object.values(states),...compoundVariants.map(rule => rule.set)]) {
    for (const [slot,values] of Object.entries(slots)) for (const [key,value] of Object.entries(values)) {
      if (typeof value==='object' && 'token' in value && !value.field && propertyKind(key)) paths.add(slot+'.'+key);
    }
  }
  return options([...paths].sort());
});
const rules = computed(() => store.config.components.recipeOverrides?.appearances[appearance.value]?.[props.recipe.id] ?? []);
watch(()=>props.recipe.id,()=>{
  conditions.value = Object.fromEntries(axes.value.map(axis=>[axis.id,'']));
  target.value = properties.value[0]?.value ?? '';
  token.value = '';
},{immediate:true});
function update(index?:number) {
  if (index === undefined) {
    if (!target.value || !token.value || problem.value) return;
    const when = Object.fromEntries(Object.entries(conditions.value).filter(([,value])=>value));
    const [slot,key] = target.value.split('.');
    store.editTokens(() => setRecipeToken(store.config, {
      id: props.recipe.id, appearance: appearance.value, size: when.size ?? '',
    }, when, { slot, property: key }, token.value));
    return;
  }
  store.editTokens(()=>{
    const config=store.config.components;
    const patches=config.recipeOverrides ??= {version:1,appearances:{}};
    const entries=patches.appearances[appearance.value] ??= {};
    const id=props.recipe.id;
    const list=entries[id] ??= [];
    list.splice(index,1);
    if(!list.length) delete entries[id];
    if(!Object.keys(entries).length) delete patches.appearances[appearance.value];
    if(!Object.keys(patches.appearances).length) delete config.recipeOverrides;
  });
}
</script>

<template>
  <details>
    <summary>Component overrides · {{ appearance }} ({{ rules.length }})</summary>
    <div class="matrix-tools">
      <Field v-for="axis in axes" :key="axis.id" :label="axis.id">
        <EnumTokenCell v-model="conditions[axis.id]" :label="'Override '+axis.id" :options="axis.options"/>
      </Field>
      <Field label="Property"><EnumTokenCell v-model="target" label="Override property" :options="properties"/></Field>
      <Field label="Token"><TextInput v-model="token" aria-label="Override token" :aria-invalid="!!problem"/><small v-if="problem" role="alert">{{problem}}</small></Field>
      <Button size="sm" intent="action" treatment="subtle" @click="browsing = true">Browse tokens</Button>
      <RecipeTokenPicker v-if="browsing" :label="recipe.id + ' · ' + target" :property="property"
        :mode="mode"
        :current="token" @close="browsing = false" @select="token = $event; browsing = false" />
      <Button size="sm" :disabled="!target || !token || !!problem" @click="update()">Apply override</Button>
    </div>
    <div v-for="(rule,index) in rules" :key="index" class="matrix-tools">
      <code>{{ JSON.stringify(rule.when) }} → {{ JSON.stringify(rule.set) }}</code>
      <Button size="sm" treatment="transparent" @click="update(index)">Reset</Button>
    </div>
  </details>
</template>

<style scoped>
.matrix-tools > code { min-width: 0; overflow-wrap: anywhere; white-space: normal; }
</style>
