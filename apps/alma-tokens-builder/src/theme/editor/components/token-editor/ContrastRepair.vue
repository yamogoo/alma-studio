<template>
 <section v-if="failures" class="matrix-contrast-repair">
  <Button size="sm" intent="action" treatment="subtle" :disabled="store.validating" @click="review">Review Surface contrast repair</Button>
  <template v-if="plan">
   <p v-if="!plan.length">No safe palette-based repair is available. Edit the affected relationship directly.</p>
   <template v-else><p>These local overrides change the failing Surface pairs using existing palette stops. Opacity and raw Figma values are preserved.</p>
    <div class="matrix-scroll"><table class="token-matrix"><colgroup><col style="width:60%"><col style="width:20%"><col style="width:20%"></colgroup><thead><tr><th>Token / mode</th><th>Current</th><th>Proposed</th></tr></thead><tbody><tr v-for="item in plan" :key="item.id+item.mode"><td><code :title="item.id">{{label(item)}}</code><small>{{item.mode}}</small></td><td>{{item.previous}}</td><td>{{item.value}}</td></tr></tbody></table></div>
    <Button size="sm" :disabled="store.validating" @click="apply">Apply contrast repair</Button>
   </template>
  </template>
 </section>
</template>
<script setup lang="ts">
import {Button} from '@alma-tokens/ds-vue';
import {computed,ref,watch} from 'vue';
import {useThemeBuilderStore} from '../../store';
import {findSurfaceContrastRepairs,type SurfaceContrastRepair} from '../../contrast';
import {semanticAxes} from '../../../semantic-path';
import {appearancePath} from '../../token-architecture';
import {writeAppearanceReference} from '../../token-authoring-mutations';
const store=useThemeBuilderStore(),plan=ref<SurfaceContrastRepair[]>();
const failures=computed(()=>store.contrast.filter(pair=>pair.status==='fail'&&pair.foreground.startsWith('theme/default/models/surface/')).length);
watch(()=>store.generated.canonicalTheme,()=>{plan.value=undefined;});
function label(item:SurfaceContrastRepair){const axes=semanticAxes(item.id);return `${axes.intent} / ${axes.treatment} / ${axes.prominence} / ${axes.state} / ${item.id.split('/').at(-1)}`;}
function review(){plan.value=findSurfaceContrastRepairs({theme:store.generated.canonicalTheme,colors:[...store.generated.colors,...store.generated.colorRoles],foundations:store.generated.foundations,opacity:store.config.opacity},store.config.themes.contrast,store.contrastLevel);}
function apply(){const changes=plan.value;if(!changes?.length||store.validating)return;const tokens=new Map(store.generated.canonicalTheme.map(token=>[appearancePath(token),token]));store.editTokens(()=>{for(const item of changes){const token=tokens.get(item.id);if(token)writeAppearanceReference(store.config,token,item.mode,item.value);}});plan.value=undefined;}
</script>
