<template><span class="compact-token-path"><Button size="sm" intent="action" treatment="transparent" :title="path" :aria-label="`Inspect full path: ${path}`" @click="open=true"><span>{{label??path}}</span></Button><Teleport v-if="open" to="body"><WorkspaceDialog title="Token path" @close="open=false"><input class="token-path-full" :value="path" readonly aria-label="Full token path" @focus="($event.target as HTMLInputElement).select()"/><div class="matrix-tools"><Button size="sm" intent="action" treatment="subtle" @click="copy">Copy path</Button><Button v-if="navigable" size="sm" intent="action" treatment="transparent" @click="navigate">Go to source</Button><small role="status">{{message}}</small></div></WorkspaceDialog></Teleport></span></template>
<script setup lang="ts">
import {ref} from 'vue';import {Button} from '@alma-tokens/ds-vue';import WorkspaceDialog from '../workspace/WorkspaceDialog.vue';import {copyTokenText} from '../../token-clipboard';
const props=defineProps<{path:string;label?:string;navigable?:boolean;mode?:string}>(),open=ref(false),message=ref('');
async function copy(){message.value=await copyTokenText(props.path)?'Copied':'Select the path to copy.';}
function navigate(){open.value=false;window.dispatchEvent(new CustomEvent('alma:token-navigate',{detail:{path:props.path,mode:props.mode}}));}
</script>
