<template><article class="token-row" :class="{'token-row--comparison':comparison,'token-row--compact':compact}" :data-workspace-token="path">
 <div class="token-row__identity"><Checkbox v-if="selectable" :aria-label="`Select ${path}`" :model-value="!!selected" @update:model-value="$emit('select',$event)"/><ColorPaletteIcon v-if="compact&&type==='color'" class="token-row__type-icon" aria-hidden="true"/><RulerHorizontalIcon v-else-if="compact&&type==='dimension'" class="token-row__type-icon" aria-hidden="true"/><div><b>{{name}}</b></div></div>
 <template v-if="valueColumns?.length"><div v-for="mode in valueColumns" :key="mode" class="token-row__value"><slot name="cell" :mode="mode"/></div></template><template v-else><div class="token-row__value"><slot/></div><div v-if="comparison" class="token-row__value"><slot name="dark"/></div></template>
 <details class="token-row__actions"><summary :aria-label="`Actions for ${name}`">⋯</summary><TokenPath :path="path"/><Button size="sm" intent="action" treatment="transparent" type="button" @click="$emit('inspect')">Inspect</Button><Button size="sm" intent="action" treatment="transparent" type="button" @click="copy(path)">Copy path</Button><Button size="sm" intent="action" treatment="transparent" v-if="resolved!==undefined" type="button" @click="copy(formatTokenValue(resolved))">Copy value</Button><small role="status">{{copyStatus}}</small></details>
 </article></template>
<script setup lang="ts">
import {Button,Checkbox,ColorPaletteIcon,RulerHorizontalIcon} from '@alma-tokens/ds-vue';

import TokenPath from './TokenPath.vue';
import {ref} from 'vue';import {copyTokenText} from '../../token-clipboard';import {formatTokenValue,type EditorTokenType} from '../../token-authoring';
defineProps<{path:string;name:string;type:EditorTokenType;comparison?:boolean;resolved?:unknown;selectable?:boolean;selected?:boolean;compact?:boolean;valueColumns?:readonly string[]}>();defineEmits<{inspect:[];select:[selected:boolean]}>();const copyStatus=ref('');async function copy(value:string){copyStatus.value=await copyTokenText(value)?'Copied':'Clipboard unavailable; select the full path to copy.'}
</script>

<style scoped>
.token-row__type-icon { width: 16px; height: 16px; flex: none; color: var(--workspace-muted); }
</style>
