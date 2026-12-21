<template>
 <section v-if="failures" class="matrix-contrast-repair">
  <Button size="sm" intent="action" treatment="subtle" :disabled="store.validating || !!store.buildError || busy" @click="review">Review Surface contrast repair</Button>
  <p v-if="error" role="alert">{{error}}</p>
  <template v-if="plan">
   <p v-if="!plan.length">No safe palette-based repair is available. Edit the affected relationship directly.</p>
   <template v-else><p>These local overrides change the failing Surface pairs using existing palette stops. Opacity and raw Figma values are preserved.</p>
    <div class="matrix-scroll"><table class="token-matrix"><colgroup><col style="width:60%"><col style="width:20%"><col style="width:20%"></colgroup><thead><tr><th>Token / mode</th><th>Current</th><th>Proposed</th></tr></thead><tbody><tr v-for="item in plan" :key="item.id+item.mode"><td><code :title="item.id">{{label(item)}}</code><small>{{item.mode}}</small></td><td>{{item.previous}}</td><td>{{item.value}}</td></tr></tbody></table></div>
    <Button size="sm" :disabled="store.validating || !!store.buildError || busy" @click="apply">Apply contrast repair</Button>
   </template>
  </template>
 </section>
</template>
<script setup lang="ts">
import {Button} from '@alma-tokens/ds-vue';
import {computed,ref,watch,onBeforeUnmount} from 'vue';
import {useThemeBuilderStore} from '../../store';
import {requestService,serviceMessage} from '../../services';
import type {SurfaceContrastRepair} from '../../contrast';
import {semanticAxes} from '../../../semanticPath';
import {appearancePath} from '../../tokenArchitecture';
import {writeAppearanceReference} from '../../tokenAuthoringMutations';
const store=useThemeBuilderStore(),plan=ref<SurfaceContrastRepair[]>();
const failures=computed(()=>store.contrast.filter(pair=>pair.status==='fail'&&pair.foreground.startsWith('theme/default/models/surface/')).length);
const busy=ref(false),error=ref('');
let request:AbortController|undefined;
watch(()=>store.validating,()=>{request?.abort();plan.value=undefined;error.value='';});
onBeforeUnmount(()=>request?.abort());
function label(item:SurfaceContrastRepair){const axes=semanticAxes(item.id);return `${axes.intent} / ${axes.treatment} / ${axes.prominence} / ${axes.state} / ${item.id.split('/').at(-1)}`;}
async function review(){
 request=new AbortController();
 const {signal}=request;
 busy.value=true;error.value='';
 try{
  const next=await requestService('repairs',{config:store.config,appearance:store.previewAppearance},signal);
  if(!signal.aborted)plan.value=next;
 }catch(e){if(!signal.aborted)error.value=serviceMessage(e);}
 finally{busy.value=false;}
}
function apply(){const changes=plan.value;if(!changes?.length||store.validating)return;const tokens=new Map(store.generated.canonicalTheme.map(token=>[appearancePath(token),token]));store.editTokens(()=>{for(const item of changes){const token=tokens.get(item.id);if(token)writeAppearanceReference(store.config,token,item.mode,item.value);}});plan.value=undefined;}
</script>
