<script setup lang="ts">
import { nextTick, computed, ref, watch } from 'vue'
import { Button, Field, LabeledCheckbox, SegmentedControl, Select, TextInput } from '@alma-tokens/ds-vue'
import MaterialExample from '@alma-tokens/ds-vue/material-example'
import { materialFields, materialOwners, materialParts, materialRanges, presets, resolveMaterial,
  standardMaterials, validateMaterials, type MaterialConfig, type MaterialField, type MaterialOwner,
  type MaterialValues } from '@alma-tokens/tokens/materials'
import { useThemeBuilderStore } from '../../store'
import NumericTokenCell from './NumericTokenCell.vue'

const props = defineProps<{ owner?: MaterialOwner }>()
const store = useThemeBuilderStore()
const config = computed<MaterialConfig>(() => store.config.themes.surfaceMaterials ?? {})
const library = computed(() => presets(config.value))
const selected = ref('floatingChrome')
const target = ref<MaterialOwner | ''>('')
const owner = computed(() => props.owner ?? target.value)
const scope = ref('base')
const mode = computed(() => store.previewMode)
const preset = computed(() => library.value[selected.value])
watch(library, list => { if (!list[selected.value]) selected.value = 'floatingChrome' })
const assignment = computed(() => owner.value ? config.value.materialRecipes?.[owner.value] : undefined)
const inherited = computed(() => owner.value ? config.value.components?.[owner.value]?.defaults?.material : undefined)
const effective = computed(() => owner.value ? resolveMaterial(config.value, owner.value, mode.value) :
  resolveMaterial({ ...config.value, materialRecipes: undefined, modes: scope.value === 'base' ? undefined : config.value.modes },
    'Surface', mode.value, { material: selected.value }))
const local = computed(() => owner.value ? assignment.value?.overrides : scope.value === 'base' ?
  config.value.materials?.[selected.value] : config.value.modes?.[mode.value]?.materials?.[selected.value])
const choices = computed(() => [{ value: 'none', label: 'None · standard' },
  ...Object.entries(library.value).map(([value, p]) => ({ value, label: (p.label || value) + ' · ' + value }))])
const owners = materialOwners.map(value => ({ value, label: value + ' · ' + materialParts[value] }))
const error = ref('')
const newId = ref('')
const used = computed(() => Object.fromEntries(Object.keys(library.value).map(id => {
  const links = materialOwners.filter(o => config.value.materialRecipes?.[o]?.material === id ||
    config.value.components?.[o]?.defaults?.material === id)
  const bases = Object.keys(library.value).filter(other => library.value[other].extends === id)
  const brand = store.projectSettings.brand
  const product = brand?.version === 3 && brand.product
  const compositions: string[] = []
  // A published choice, a binding and a slot constraint can each reference a preset.
  if (product) {
    for (const layer of [product, product.extends]) {
      if (!layer) continue
      for (const definition of Object.values(layer.definitions)) {
        if (JSON.stringify([definition.facets, definition.bindings, definition.slots, definition.parts.map(p => p.when)]).includes(JSON.stringify(id)))
          compositions.push(definition.name + ' · contract')
      }
      for (const [name, overrides] of [...Object.entries(layer.defaults), ...Object.entries(layer.overrides)]) {
        for (const [key, value] of Object.entries(overrides)) {
          if (value === id) compositions.push(name + ' · ' + key)
        }
      }
    }
  }
  return [id, { links, bases, compositions, count: links.length + bases.length + compositions.length }]
})))
function edit(change: (next: MaterialConfig) => void) {
  const next: MaterialConfig = JSON.parse(JSON.stringify(config.value))
  try {
    change(next)
    validateMaterials(next)
    store.config.themes.surfaceMaterials = next
    void nextTick(store.commitPending)
    error.value = ''
    return true
  } catch (e) { error.value = String(e); return false }
}
function add() {
  const id = newId.value.trim()
  if (Object.hasOwn(library.value, id) || !/^[a-zA-Z][\w-]*$/.test(id) || id in Object.prototype) {
    error.value = 'Choose an unused ID starting with a letter.'; return
  }
  if (edit(c => { (c.materials ??= {})[id] = { label: id, extends: selected.value } })) {
    selected.value = id
    newId.value = ''
  }
}
function remove() {
  const id = selected.value
  if (used.value[id].count || standardMaterials[id]) return
  edit(c => {
    delete c.materials?.[id]
    for (const patch of Object.values(c.modes ?? {})) delete patch.materials?.[id]
  })
}
function recipe(c: MaterialConfig) { return (c.materialRecipes ??= {})[owner.value as MaterialOwner] ??= {} }
function base(c: MaterialConfig) { return (c.materials ??= {})[selected.value] ??= {} }
function assign(value: string) {
  if (assignment.value?.locked?.material) return
  edit(c => {
    if (value === '$inherit') delete recipe(c).material
    else recipe(c).material = value
  })
}
function setDefault(value: string) {
  edit(c => {
    const entry = (c.components ??= {})[owner.value as MaterialOwner] ??= {}
    if (value === '$inherit') delete entry.defaults?.material
    else (entry.defaults ??= {}).material = value
  })
}
function lock(key: MaterialField | 'material', value: boolean) {
  edit(c => { (recipe(c).locked ??= {})[key] = value })
}
function change(key: MaterialField, value?: number) {
  if (assignment.value?.locked?.[key]) return
  edit(c => {
    const fields: Partial<MaterialValues> = owner.value ? recipe(c).overrides ??= {} : scope.value === 'base'
      ? base(c) : (((c.modes ??= {})[mode.value] ??= {}).materials ??= {})[selected.value] ??= {}
    if (value === undefined) delete fields[key]
    else if (key === 'blur') fields.blur = { value, unit: 'px' }
    else fields[key] = value
  })
}
function kind(id: string) {
  return resolveMaterial({ materials: config.value.materials }, 'Surface', mode.value, { material: id }).kind
}
</script>

<template>
  <div class="materials">
    <nav v-if="!props.owner" aria-label="Materials">
      <h3>Presets</h3>
      <Button v-for="(p, id) in library" :key="id" intent="action" size="md"
        :treatment="!owner && id === selected ? 'subtle' : 'transparent'" @click="target = ''; selected = id">
        {{ p.label || id }} · {{ kind(id) }} ({{ used[id].count }})
      </Button>
      <Field label="New preset ID"><TextInput v-model="newId" placeholder="inspectorGlass" /></Field>
      <Button intent="action" treatment="subtle" @click="target = ''; add()">Extend {{ selected }}</Button>
      <h3>Component recipes</h3>
      <Button v-for="o in owners" :key="o.value" size="sm" intent="action"
        :treatment="owner === o.value ? 'subtle' : 'transparent'" @click="target = o.value">{{ o.label }}</Button>
    </nav>
    <section>
      <template v-if="owner">
        <h3>{{ owner }} · {{ materialParts[owner] }}</h3>
        <Field label="Theme default">
          <Select :model-value="inherited ?? '$inherit'" :items="[{value:'$inherit',label:'Standard'}, ...choices]" @update:model-value="setDefault"/>
        </Field>
        <Field label="Material">
          <Select :model-value="assignment?.material ?? '$inherit'" :disabled="assignment?.locked?.material"
            :items="[{value:'$inherit',label:'Inherit · theme · ' + (inherited || 'standard')}, ...choices]" @update:model-value="assign"/>
        </Field>
        <LabeledCheckbox label="Lock material" :model-value="!!assignment?.locked?.material" @update:model-value="lock('material', $event)"/>
      </template>
      <template v-else-if="preset">
        <h3>{{ selected }} <small v-if="preset.extends">extends {{ preset.extends }}</small></h3>
        <Field label="Label"><TextInput :model-value="preset.label ?? selected" @change="edit(c => base(c).label = ($event.target as HTMLInputElement).value)"/></Field>
        <Field label="Material type">
          <Select :model-value="effective.kind" :items="[{value:'liquidGlass',label:'Liquid Glass'}, {value:'frostedGlass',label:'Frosted Glass'}]"
            @update:model-value="edit(c => base(c).kind = $event === 'liquidGlass' ? 'liquidGlass' : 'frostedGlass')"/>
        </Field>
        <Field v-if="effective.kind === 'liquidGlass'" label="Fallback">
          <Select :model-value="preset.fallback ?? '$inherit'"
            :items="[{value:'$inherit',label:'Inherit'}, {value:'frostedGlass',label:'Frosted Glass'}, {value:'none',label:'Standard'}]"
            @update:model-value="edit(c => { if ($event === '$inherit') delete base(c).fallback; else base(c).fallback = $event === 'none' ? 'none' : 'frostedGlass' })"/>
        </Field>
        <div class="links">
          <small>{{ used[selected].count }} uses</small>
          <Button v-for="o in used[selected].links" :key="o" intent="action" treatment="subtle" size="sm" @click="target = o">{{ o }}</Button>
          <Button v-for="id in used[selected].bases" :key="id" intent="action" treatment="subtle" size="sm" @click="selected = id">{{ id }}</Button>
          <small>{{ used[selected].compositions.join(', ') }}</small>
          <Button v-if="!standardMaterials[selected]" :disabled="!!used[selected].count" intent="danger" treatment="transparent" size="sm" @click="remove">Delete</Button>
        </div>
        <SegmentedControl v-model="scope" label="Parameter source" :items="[{value:'base',label:'Base'},{value:'mode',label:mode + ' override'}]"/>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>
      <template v-if="effective.values">
        <small v-if="effective.inactive.length">Refraction and dispersion are stored but inactive in Frosted Glass.</small>
        <div v-for="key in materialFields" :key="key" class="parameter">
          <div><b>{{ key }}</b><small>{{ effective.origins[key] }}</small></div>
          <NumericTokenCell :aria-label="key" :model-value="key === 'blur' ? effective.values.blur.value : effective.values[key]"
            v-bind="materialRanges[key]" :disabled="!!assignment?.locked?.[key] || effective.inactive.includes(key)"
            :resettable="local?.[key] !== undefined && !assignment?.locked?.[key]" @reset="change(key)" @update:model-value="change(key, $event)"/>
          <LabeledCheckbox v-if="owner" label="Lock" :model-value="!!assignment?.locked?.[key]" @update:model-value="lock(key, $event)"/>
        </div>
      </template>
      <MaterialExample v-if="!props.owner" :config="config" :mode="mode" :preset="owner ? effective.id ?? 'none' : selected" />
    </section>
  </div>
</template>

<style scoped>
.materials { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 24px; padding-block: 12px; }
nav, section { display: grid; gap: 12px; min-width: 0; }
nav { flex: 1 1 220px; }
nav > button { justify-content: start; }
section { flex: 3 1 390px; }
h3 { margin: 0; font-size: 15px; }
small { display: block; color: var(--workspace-muted); overflow-wrap: anywhere; font-size: 11px; }
.parameter { display: grid; grid-template-columns: minmax(90px,1fr) minmax(114px,1fr) auto; align-items: center; gap: 12px; font-size: 13px; }
.links { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
</style>
