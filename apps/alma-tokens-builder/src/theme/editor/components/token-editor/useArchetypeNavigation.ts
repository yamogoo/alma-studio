import {computed, nextTick, ref, watch, type Ref} from 'vue';
import {APPEARANCE_GROUPS, appearancePath, type AppearanceGroupId} from '../../tokenArchitecture';
import type {ResolvedAlias} from '../../domain';
import {useThemeBuilderStore} from '../../store';

const storageKey = 'alma.workspace.collapsedArchetypes.v1';
const groupByOwner = new Map<string, AppearanceGroupId>();
for (const group of APPEARANCE_GROUPS) {
  for (const owner of group.owners) groupByOwner.set(owner, group.id);
}

function savedGroups() {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (Array.isArray(saved)) return new Set(APPEARANCE_GROUPS.map(group => group.id).filter(id => saved.includes(id)));
  } catch { /* Storage is optional. */ }
  return new Set<AppearanceGroupId>();
}

function ownerFromPath(path: string) {
  return path.split('/').slice(2, 4).join('/');
}

export function ownerOf(token: ResolvedAlias) {
  return ownerFromPath(appearancePath(token));
}

export function useArchetypeNavigation(
  options: Ref<{value: string; label: string}[]>,
  tokens: Ref<Map<string, ResolvedAlias>>,
  query: Ref<string>,
) {
  const store = useThemeBuilderStore();
  const navigation = ref<HTMLElement>();
  const collapsed = ref(savedGroups());
  const revealed = ref<AppearanceGroupId>();
  const groups = computed(() => APPEARANCE_GROUPS.map(({id, label}) => ({
    id, label, items: options.value.filter(item => groupByOwner.get(item.value) === id),
  })).filter(group => group.items.length));
  // Keep product-specific owners accessible without assigning them a Core classification.
  const ungrouped = computed(() => options.value.filter(item => !groupByOwner.has(item.value)));

  const searchIndex = computed(() => {
    const entries = new Map<AppearanceGroupId, string[]>();
    for (const {id, label, items} of groups.value) {
      entries.set(id, [label, ...items.map(item => item.label)].map(text => text.toLowerCase()));
    }
    function add(owner: string, text: string) {
      const group = groupByOwner.get(owner);
      if (group) entries.get(group)?.push(text.toLowerCase());
    }
    for (const [path, token] of tokens.value) add(ownerFromPath(path), path + ' ' + token.label);
    for (const item of Object.values(store.config.themes.gradients ?? {})) add('archetypes/gradientSurface', item.name);
    return entries;
  });
  const matches = computed(() => {
    const found = new Set<AppearanceGroupId>();
    const search = query.value.trim().toLowerCase();
    if (!search) return found;
    const terms = search.split(/\s+/);
    for (const [id, entries] of searchIndex.value) {
      if (entries.some(text => terms.every(term => text.includes(term)))) found.add(id);
    }
    return found;
  });

  // Search and navigation temporarily override manual preferences.
  const hiddenMatches = ref(new Set<AppearanceGroupId>());
  watch(query, () => hiddenMatches.value.clear());
  function expanded(id: AppearanceGroupId) {
    return !collapsed.value.has(id) || revealed.value === id || (matches.value.has(id) && !hiddenMatches.value.has(id));
  }
  function toggleGroup(id: AppearanceGroupId) {
    if (expanded(id)) {
      collapsed.value.add(id);
      if (revealed.value === id) revealed.value = undefined;
      if (matches.value.has(id)) hiddenMatches.value.add(id);
    } else {
      collapsed.value.delete(id);
      hiddenMatches.value.delete(id);
    }
    try { localStorage.setItem(storageKey, JSON.stringify([...collapsed.value])); } catch { /* Session only. */ }
  }
  async function revealOwner(owner: string) {
    revealed.value = groupByOwner.get(owner);
    await nextTick();
    navigation.value?.querySelector('[aria-current="page"]')?.scrollIntoView({block:'nearest', inline:'nearest'});
  }
  return {navigation, groups, ungrouped, expanded, toggleGroup, revealOwner};
}
