<script setup lang="ts">
import { computed, ref } from 'vue';
import { Button, Code, ColorInput, Field, SegmentedControl, Select, Text, TextInput } from '@alma-tokens/ds-vue';
import { useThemeBuilderStore } from '../store';
import { paletteName, roleBindings, themeCode } from '../themeCode';
import { useThemeExport } from '../themeExport';
import { useFontCatalog } from '../fontCatalog';
import { setPaletteSeed } from '../specializedEditors';
import { resolveAppearanceValues } from '@alma-tokens/tokens/appearance';
import { colorPrimitiveName, sourceColorRoles, type SourceColor, type ThemeMode } from '../domain';
import NumericTokenCell from '../components/token-editor/NumericTokenCell.vue';
import TypographyTokenCell from '../components/token-editor/TypographyTokenCell.vue';

defineProps<{ workspace?: boolean }>();
defineExpose({ navigation: [{ id: 'defineTheme', label: 'defineTheme' }], selection: 'defineTheme' });

const store = useThemeBuilderStore();
const themes = useThemeExport();
const fonts = useFontCatalog();
const groups = computed(() => themes.groups.map(({ id, label }) => ({ value: id, label })));
const palettes = computed(() => {
  const items = new Map<string, SourceColor>();
  for (const item of store.config.colors.sources) {
    const name = paletteName(item.name);
    if (!items.has(name)) items.set(name, item);
  }
  return items;
});
const options = computed(() => [...palettes.value].map(([value, item]) => ({ value, label: item.name })));
const roleMode = ref<'default' | ThemeMode>('default');
const roleModes = [{ value: 'default', label: 'Default' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }];
const inherited = computed(() => Object.fromEntries(roleBindings(sourceColorRoles(store.config.colors, store.generated.colors))));
const roleRows = computed(() => {
  const colors = store.config.colors;
  const common = colors.roles;
  const current = roleMode.value === 'default' ? common : colors[roleMode.value]?.roles;
  const base = roleMode.value === 'default' ? inherited.value : resolveAppearanceValues(inherited.value, common, undefined);
  const effective = resolveAppearanceValues(base, undefined, current);
  return Object.entries(effective).map(([role, name]) => ({
    role, name: paletteName(name), inherited: base[role] && paletteName(base[role]),
    overridden: Object.hasOwn(current ?? {}, role),
  }));
});
const customRoles = computed(() => Object.entries(store.config.colors.roles ?? {}).filter(([role]) => !Object.hasOwn(inherited.value, role)));
const font = computed(() => store.config.typography);
const extensions = computed(() => store.projectSettings.themeExtensions ?? {});
const kind = ref<'roles' | 'tokens'>('roles');
const key = ref(''), palette = ref(''), value = ref(''), issue = ref('');
const drafts = ref<Record<string, string>>({});

function selectBase(id: string) {
  themes.selectGroup(id);
  const axes = store.config.axes;
  if (axes && axes.selection.appearance !== store.previewAppearance)
    store.editTokens(() => { axes.selection.appearance = store.previewAppearance; });
}
function setSeed(item: SourceColor, hex: string) {
  if (!/^#[\da-f]{6}$/i.test(hex)) {
    drafts.value[item.id] = hex;
    return;
  }
  delete drafts.value[item.id];
  if (hex !== item.hex) store.editTokens(() => setPaletteSeed(store.config, item, hex));
}
function assign(role: string, name: string) {
  const item = palettes.value.get(name);
  if (!item) return;
  store.editTokens(() => {
    const colors = store.config.colors;
    const target = roleMode.value === 'default' ? colors : colors[roleMode.value] ??= {};
    (target.roles ??= {})[role] = colorPrimitiveName(item.name);
  });
}
function resetRole(role: string, remove = false) {
  store.editTokens(() => {
    const colors = store.config.colors;
    const modes = remove ? ['default', 'light', 'dark'] as const : [roleMode.value];
    for (const mode of modes) {
      const target = mode === 'default' ? colors : colors[mode];
      if (!target?.roles) continue;
      delete target.roles[role];
      if (!Object.keys(target.roles).length) delete target.roles;
      if (mode !== 'default' && !Object.keys(target).length) delete colors[mode];
    }
  });
}
function setFont(next: string) {
  store.editTokens(() => {
    const type = font.value;
    if (type.headingFont === type.sansFont) type.headingFont = next;
    if (type.displayFont === type.sansFont) type.displayFont = next;
    type.sansFont = next;
  });
}
function generate(extra = extensions.value) {
  const group = themes.activeGroup;
  const brand = store.projectSettings.brand;
  return themeCode(store.projectName || group.label, store.config, store.generated,
    group.modes, brand?.version === 3 ? brand.product : undefined, extra);
}
function add() {
  const path = key.value.trim();
  const input = kind.value === 'roles' ? palette.value || options.value[0]?.value : value.value.trim();
  if (!path || !input) { issue.value = 'Enter a name and a value.'; return; }
  if (Object.hasOwn(extensions.value[kind.value] ?? {}, path) ||
      kind.value === 'roles' && roleRows.value.some(row => row.role === path.replaceAll('.', '/'))) {
    issue.value = 'This name is already in use.';
    return;
  }
  const entry = kind.value === 'tokens' && input.startsWith('$') ? { path: input.slice(1) } : input;
  const next = { ...extensions.value, [kind.value]: { ...extensions.value[kind.value], [path]: entry } };
  try {
    generate(next);
    if (kind.value === 'roles') {
      const item = palettes.value.get(input)!;
      store.editTokens(() => {
        (store.config.colors.roles ??= {})[path.replaceAll('.', '/')] = colorPrimitiveName(item.name);
      });
    } else store.editThemeExtensions(next);
    key.value = value.value = issue.value = '';
  } catch (error) {
    issue.value = error instanceof Error ? error.message : String(error);
  }
}
function remove(group: 'roles' | 'tokens', path: string) {
  const items = Object.fromEntries(Object.entries(extensions.value[group] ?? {}).filter(([name]) => name !== path));
  store.editThemeExtensions({ ...extensions.value, [group]: items });
  issue.value = '';
}
const source = computed(() => {
  if (store.step !== 'settings' || store.validating) return;
  if (store.buildError) return { error: store.buildError };
  try {
    return { code: generate() };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
});
</script>

<template>
  <section class="tb-view theme-settings" aria-label="AlmaDS theme">
    <div class="settings-form">
      <Text as="h2" variant="title-sm">Theme</Text>
      <Field label="Base theme">
        <Select :model-value="themes.activeGroup.id" :items="groups" aria-label="Base theme" @update:model-value="selectBase" />
      </Field>
      <Text as="h3" variant="label-lg">Font</Text>
      <div class="fields">
        <Field label="Sans"><TypographyTokenCell :model-value="font.sansFont" :options="fonts.options" label="Sans font" @update:model-value="setFont" /></Field>
        <Field label="Mono"><TypographyTokenCell v-model="font.monoFont" :options="fonts.options" label="Mono font" /></Field>
        <Field label="Display"><TypographyTokenCell v-model="font.displayFont" :options="fonts.options" label="Display font" /></Field>
        <Field label="Heading"><TypographyTokenCell :model-value="font.headingFont ?? font.sansFont" :options="fonts.options" label="Heading font" @update:model-value="font.headingFont = $event" /></Field>
        <Field label="Base size"><NumericTokenCell v-model="font.baseSize" :min="0.01" unit="px" aria-label="Base font size" /></Field>
        <Field label="Scale"><NumericTokenCell v-model="font.scale" :min="0.01" aria-label="Font scale" /></Field>
      </div>
      <Text as="h3" variant="label-lg">Colors</Text>
      <div class="fields">
        <Field v-for="[name, item] in palettes" :key="name" :label="item.name">
          <ColorInput :model-value="drafts[item.id] ?? item.hex" :aria-label="name + ' seed'" :aria-invalid="drafts[item.id] !== undefined"
            @update:model-value="setSeed(item, $event)" @focusout="delete drafts[item.id]" />
        </Field>
      </div>
      <Text as="h3" variant="label-lg">Roles</Text>
      <SegmentedControl v-model="roleMode" :items="roleModes" label="Role appearance" size="sm" width-strategy="fill" />
      <div class="fields">
        <div v-for="row in roleRows" :key="row.role" :data-role-binding="row.role" class="role-binding">
          <Field :label="row.role">
            <Select :model-value="row.name" :items="options" :aria-label="row.role + ' palette'" @update:model-value="assign(row.role, $event)" />
          </Field>
          <Text v-if="row.inherited" variant="body-sm" color="secondary">
            {{ row.overridden ? 'Inherited' : 'Inheriting' }} · {{ row.inherited }}
          </Text>
          <Button v-if="row.overridden && row.inherited" size="sm" intent="action" treatment="transparent"
            :aria-label="'Reset ' + row.role + ' to inherited'" @click="resetRole(row.role)">Reset to inherited</Button>
        </div>
      </div>
      <Text as="h3" variant="label-lg">Extends</Text>
      <Text as="p" variant="body-sm" color="secondary">Add roles and tokens to the Vue preset. Use $color.role.accent.500 to reference a token.</Text>
      <div v-for="[role, seed] in customRoles" :key="role" class="extension">
        <Text variant="body-sm">{{ role.replaceAll('/', '.') }} · {{ paletteName(seed) }}</Text>
        <Button size="sm" intent="action" treatment="transparent" :aria-label="'Remove ' + role" @click="resetRole(role, true)">Remove</Button>
      </div>
      <template v-for="group in (['roles', 'tokens'] as const)" :key="group">
        <div v-for="(entry, path) in extensions[group]" :key="path" class="extension">
          <Text variant="body-sm">{{ path }} · {{ typeof entry === 'object' ? '$' + entry.path : entry }}</Text>
          <Button size="sm" intent="action" treatment="transparent" :aria-label="'Remove ' + path" @click="remove(group, String(path))">Remove</Button>
        </div>
      </template>
      <form class="fields extension-fields" @submit.prevent="add">
        <Select v-model="kind" :items="[{ label: 'Role', value: 'roles' }, { label: 'Token', value: 'tokens' }]" aria-label="Extension type" />
        <TextInput v-model="key" :placeholder="kind === 'roles' ? 'promo' : 'brand.gap'" aria-label="Extension name" />
        <Select v-if="kind === 'roles'" :model-value="palette || options[0]?.value" :items="options" @update:model-value="palette = $event" placeholder="Palette" aria-label="Extension palette" />
        <TextInput v-else v-model="value" placeholder="8px" aria-label="Token value" />
        <Button type="submit" size="md" :disabled="store.validating">{{ kind === 'roles' ? 'Add role' : 'Add token' }}</Button>
      </form>
      <Text v-if="issue" role="alert" color="error" variant="body-sm">{{ issue }}</Text>
    </div>
    <div class="settings-code">
      <Text v-if="!source" role="status" variant="body-sm">Generating theme…</Text>
      <Text v-else-if="source.error" role="alert" variant="body-sm" color="error">{{ source.error }}</Text>
      <Code v-else :code="source.code" :language="source.code && source.code.length > 50000 ? '' : 'typescript'"
        title="alma.theme.ts" copy-label="Copy defineTheme" />
    </div>
  </section>
</template>

<style scoped>
.theme-settings { container-type: inline-size; display: flex; flex-wrap: wrap; height: 100%; }
.settings-form, .settings-code { min-width: 0; max-height: 100%; overflow: auto; }
.settings-form { flex: 1 1 320px; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 12px; padding: 0 12px 20px 0; }
.settings-form h3 { margin-top: 8px; }
.settings-code { flex: 2 1 400px; display: flex; flex-direction: column; }
.fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(134px, 100%), 1fr)); gap: 12px; }
.extension-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.fields > * { min-width: 0; }
.role-binding { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 4px; }
.extension { display: flex; align-items: center; justify-content: space-between; overflow-wrap: anywhere; }
@container (width < 750px) {
  .settings-form, .settings-code { flex-basis: 100%; max-height: none; overflow: visible; padding-right: 0; }
  .settings-code { height: 70vh; }
}
</style>
