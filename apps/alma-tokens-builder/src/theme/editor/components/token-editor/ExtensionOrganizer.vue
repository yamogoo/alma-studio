<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { Button, LabeledCheckbox, PlusIcon, SearchInput, Text, TextInput } from '@alma-tokens/ds-vue';
import type { ExtensionGroup, ExtensionSection } from '../../domain';
import { useThemeBuilderStore } from '../../store';
import { tokenInventory, type ThemeTokenKind } from '../../themeTokens';
import ExtendedRolesEditor from './ExtendedRolesEditor.vue';
import GradientLibrary from './GradientLibrary.vue';
import MetaColorLibrary from './MetaColorLibrary.vue';
import MetaEffectLibrary from './MetaEffectLibrary.vue';
import TokenCreator from './TokenCreator.vue';

const props = defineProps<{ parent?:ExtensionSection; group?:ExtensionGroup }>();
const emit = defineEmits<{ select:[id:string]; reveal:[path:string]; states:[id:string] }>();
const store = useThemeBuilderStore();
const root = ref<HTMLElement>();
const mode = ref<'create'|'rename'|'delete'|'manage'>();
const label = ref(''), search = ref(''), gradientId = ref('');
const target = computed(() => props.group ?? props.parent);
const creatingSection = computed(() => !props.parent);
const noun = computed(() => props.group || (props.parent && mode.value==='create') ? 'group' : 'section');
const siblings = computed(() => noun.value==='group' ? props.parent!.groups : store.config.themes.extended.organization?.sections ?? []);
const duplicate = computed(() => siblings.value.some(item => item.id!==target.value?.id &&
  item.label.toLowerCase()===label.value.trim().toLowerCase()));
const inventory = computed(() => tokenInventory(store.config).filter(item =>
  (item.label+' '+item.key).toLowerCase().includes(search.value.trim().toLowerCase())));
const has = (kind:ThemeTokenKind) => props.group?.tokens.some(key=>key.startsWith(kind+':'));

async function start(action:'create'|'rename'|'delete'|'manage') {
  label.value = action==='rename' ? target.value!.label : '';
  search.value = '';
  mode.value = action;
  await nextTick();
  root.value?.querySelector<HTMLInputElement>('.edit input, .members input')?.focus();
}
onMounted(()=>{ if (!props.group) void start('create'); });
function save() {
  const name = label.value.trim();
  if (!name || duplicate.value) return;
  if (mode.value==='rename') {
    store.editTokens(()=>{target.value!.label=name;});
    mode.value=undefined;
    return;
  }
  const id = noun.value+'-'+crypto.randomUUID();
  store.editTokens(()=>{
    if (props.parent) props.parent.groups.push({id,label:name,tokens:[]});
    else {
      const organization = store.config.themes.extended.organization ??= {version:1,sections:[]};
      organization.sections.push({id,label:name,groups:[]});
    }
  });
  emit('select',id);
}
function remove() {
  store.editTokens(()=>{
    if (props.group) props.parent!.groups=props.parent!.groups.filter(item=>item.id!==props.group!.id);
    else {
      const organization=store.config.themes.extended.organization!;
      organization.sections=organization.sections.filter(item=>item.id!==props.parent!.id);
    }
  });
  emit('select',props.group ? props.parent!.id : 'roles');
}
function membership(key:string,checked:boolean) {
  const group=props.group!;
  store.editTokens(()=>{
    if (checked) group.tokens.push(key);
    else group.tokens=group.tokens.filter(item=>item!==key);
  });
}
async function created(path:string) {
  mode.value=undefined;
  if (path.startsWith('gradients/')) gradientId.value=path.slice('gradients/'.length);
  await nextTick();
  const selector=path.startsWith('gradients/') ? '.gradient-detail' : `[data-workspace-token="${CSS.escape(path)}"]`;
  const item=root.value?.querySelector(selector);
  const row=item?.closest('.extended-role-card')??item;
  row?.scrollIntoView({block:'nearest'});
  row?.querySelector<HTMLInputElement>('input')?.focus();
}
</script>

<template>
  <section ref="root" class="organization" aria-label="Organize tokens" @keydown.esc="mode=undefined">
    <div v-if="target" class="tools">
      <Button v-if="group" size="sm" treatment="transparent" @click="emit('select',parent!.id)">{{parent!.label}}</Button>
      <Text v-else as="h2" variant="title-md">{{target.label}}</Text>
      <Button v-if="group" size="sm" treatment="subtle" :aria-expanded="mode==='manage'"
        @click="mode==='manage'?mode=undefined:start('manage')">Manage tokens</Button>
      <Button size="sm" treatment="transparent" @click="start('rename')">Rename {{group?'group':'section'}}</Button>
      <Button size="sm" treatment="transparent" @click="start('delete')">Delete {{group?'group':'section'}}</Button>
    </div>
    <Text v-else as="h2" variant="title-md">New section</Text>
    <form v-if="creatingSection || mode==='create' || mode==='rename'" class="edit" @submit.prevent="save">
      <TextInput v-model="label" size="sm" :aria-label="noun==='section'?'Section name':'Group name'"
        :placeholder="noun==='section'?'Section name':'Group name'" :aria-invalid="duplicate"/>
      <Button type="submit" size="sm" :disabled="!label.trim() || duplicate">
        <template v-if="mode!=='rename'" #leading-slot><PlusIcon/></template>{{mode==='rename'?'Save':'Create'}} {{noun}}
      </Button>
      <Button v-if="creatingSection || mode==='rename'" type="button" treatment="transparent" size="sm"
        @click="creatingSection?emit('select','roles'):mode=undefined">Cancel</Button>
      <Text v-if="duplicate" variant="body-sm" role="alert" color="error">That name is already in use.</Text>
    </form>
    <div v-else-if="mode==='delete'" class="tools">
      <Text variant="body-sm">Delete {{target!.label}}? Its tokens will stay in their libraries.</Text>
      <Button size="sm" intent="danger" @click="remove">Confirm delete</Button>
      <Button size="sm" treatment="transparent" @click="mode=undefined">Cancel</Button>
    </div>
    <Button v-else-if="!group" size="sm" treatment="subtle" @click="start('create')">Add group</Button>
    <template v-if="parent && !group">
      <Button v-for="item in parent.groups" :key="item.id" class="group" size="sm" treatment="transparent" @click="emit('select',item.id)">
        {{item.label}} · {{item.tokens.length}}
      </Button>
    </template>
    <template v-if="group">
      <div v-if="mode==='manage'" class="members">
        <SearchInput v-model="search" aria-label="Search existing tokens" placeholder="Search existing tokens" size="sm"/>
        <Text variant="body-sm" color="secondary">Select existing tokens. Unchecking only removes them from this group.</Text>
        <div class="choices">
          <LabeledCheckbox v-for="item in inventory" :key="item.key" :model-value="group.tokens.includes(item.key)"
            :label="item.label+' · '+item.key.split(':')[0]" :title="item.key" @update:model-value="membership(item.key,$event)"/>
        </div>
        <Button size="sm" treatment="subtle" @click="mode=undefined">Done</Button>
      </div>
      <TokenCreator :title="group.label" initial="semantic" :group="group" @created="created"/>
      <Text v-if="!group.tokens.length" variant="body-sm" color="secondary">Create a token or use Manage tokens to add existing ones.</Text>
      <template v-if="has('semantic')">
        <Text as="h3" variant="label-md">Semantic</Text>
        <ExtendedRolesEditor :group="group"/>
      </template>
      <template v-if="has('color')">
        <Text as="h3" variant="label-md">Colors</Text>
        <MetaColorLibrary :group="group" @reveal="emit('reveal',$event)"/>
      </template>
      <template v-if="has('effect')">
        <Text as="h3" variant="label-md">Effects</Text>
        <MetaEffectLibrary :group="group"/>
      </template>
      <template v-if="has('gradient')">
        <Text as="h3" variant="label-md">Gradients</Text>
        <GradientLibrary v-model="gradientId" brand :group="group" @states="emit('states',$event)"/>
      </template>
    </template>
  </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.organization,.members {display:grid;gap:$spacing-6;grid-template-columns:minmax(0,1fr)}
.tools,.edit {display:flex;align-items:center;flex-wrap:wrap;gap:$spacing-4}
.tools > :first-child {margin-inline-end:auto}
.edit > :first-child {flex:1 1 180px;min-width:0}
h2,h3 {margin:0;overflow-wrap:anywhere}
.group {justify-content:start}
.choices {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:$spacing-4;max-height:32vh;overflow:auto;padding:$spacing-2}
.members {border-block:1px solid var(--workspace-border);padding-block:$spacing-5}
.members button {justify-self:end}
</style>
