<script setup lang="ts">
import {useWorkspaceTheme} from '../../workspaceTheme';
import { computed } from 'vue';
import { Select } from '@alma-tokens/ds-vue';
import { useThemeBuilderStore } from '../../store';

const props = defineProps<{ allowCompare?:boolean }>();
const view = defineModel<'focus'|'compare'>('view',{default:'focus'});
const workspaceTheme = useWorkspaceTheme();
const store = useThemeBuilderStore();
const options = computed(() => props.allowCompare
  ? [...store.appearanceOptions,{value:'compare',label:'Light / Dark'}]
  : store.appearanceOptions);
function select(value:string) {
  if (props.allowCompare && value==='compare') view.value='compare';
  else if (store.appearanceOptions.some(item=>item.value===value)) {
    void workspaceTheme.selectAppearance(value);
    view.value='focus';
  }
}
</script>

<template>
  <Select class="appearance-mode-select" :model-value="allowCompare && view==='compare'?'compare':store.previewAppearance"
    :items="options" label="Theme appearance mode" @update:model-value="select"/>
</template>

<style scoped>
.appearance-mode-select { width:152px; min-width:0; }
</style>
