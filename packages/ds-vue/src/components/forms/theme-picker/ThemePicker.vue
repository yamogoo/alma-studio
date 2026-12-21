<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import SegmentedControl from '../segmented-control/SegmentedControl.vue'
import type {ThemeMode} from '../../../composables/useTheme'
const model=defineModel<ThemeMode>({required:true})
withDefaults(defineProps<{isSystemMode?:boolean;systemLabel?:string;radiusStrategy?:RadiusStrategy}>(),{isSystemMode:true,systemLabel:'System'})
</script>
<template><SegmentedControl :radius-strategy="radiusStrategy" :model-value="model" label="Interface theme" size="md" :items="[{value:'light',label:'Light'},{value:'dark',label:'Dark'},...(isSystemMode?[{value:'system',label:systemLabel}]:[])]" @update:model-value="model=$event as ThemeMode"/></template>
