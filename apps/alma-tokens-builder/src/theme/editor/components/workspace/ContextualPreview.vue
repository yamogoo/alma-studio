<template><TypographySetupPanel v-if="section==='typography'&&pane!=='code'"/><TypographyCodePanel v-else-if="section==='typography'" :selection="selection"/><ColorScalesPreview v-else-if="section==='colors'" :selection="selection" :pane="pane" @select="emit('select-color',$event)"/><ComponentPreview v-else-if="section==='preview'" :selection="selection"/><ExtendedRolesPreview v-else-if="section==='themes'&&selection?.entity==='extended-roles'"/><CodeColorsPreview v-else-if="section==='themes'&&selection?.entity==='extensions'&&store.config.themes.extended.code.enabled"/><ApplicationPreview v-else-if="section!=='export'" :section="section" :selection="selection" :pane="pane"/><section v-else class="export-preview"><b>{{format?.label}}</b><code>{{format?.filename}}</code></section></template>
<script setup lang="ts">
import {computed} from 'vue';import CodeColorsPreview from './CodeColorsPreview.vue';import {useThemeBuilderStore} from '../../store';import TypographySetupPanel from './TypographySetupPanel.vue';import TypographyCodePanel from './TypographyCodePanel.vue';import ApplicationPreview from './ApplicationPreview.vue';import {EXPORT_FORMATS} from '../../exportWorkspace';import type {PreviewSelection} from './types';import type {StepId} from '../../domain';
import ExtendedRolesPreview from './ExtendedRolesPreview.vue';
import ComponentPreview from './ComponentPreview.vue';
import ColorScalesPreview from './ColorScalesPreview.vue';
const store=useThemeBuilderStore();
const emit=defineEmits<{'select-color':[path:string]}>();
const props=defineProps<{section:StepId;selection?:PreviewSelection;context?:string;pane?:string}>();const format=computed(()=>props.selection?.entity==='dtcg-public'?{label:'DTCG 2025.10',filename:'alma-dtcg.zip · alma-resolved.tokens.json'}:props.selection?.entity==='figma'?{label:'Figma Variables',filename:'alma-figma-variables.zip'}:EXPORT_FORMATS.find(format=>format.id===props.selection?.entity)??EXPORT_FORMATS[0]);
</script>
