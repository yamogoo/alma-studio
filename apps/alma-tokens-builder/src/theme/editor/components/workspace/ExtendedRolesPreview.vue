<script setup lang="ts">
import { computed, ref, type CSSProperties } from 'vue';
import { gradientCss, roleVariable } from '@alma-tokens/tokens/backgrounds';
import { metaColors, metaColorPath } from '../../metaColors';
import { Button, Surface, Text, dsPrefix } from '@alma-tokens/ds-vue';
import { ALMA_INTERACTION_STATES, extendedRoleTokenPath, type ExtendedSemanticRole, type InteractionState, type ThemeApplicabilityChannel } from '../../domain';
import { useThemeBuilderStore } from '../../store';
import {colorChannels,hasColorPair} from '../../appearanceChannels';
import {effectReference} from '../../metaEffects';
import {useEffectPreview} from '../../useEffectPreview';
import { useTokenAuthoring } from '../../useTokenAuthoring';

const store=useThemeBuilderStore(),catalog=useTokenAuthoring();
const selected=ref(new Set<string>());
const props=defineProps<{extensionId?:string}>();
const {preview,effects}=useEffectPreview();
const members=computed(()=>{
 const sections=store.config.themes.extended.organization?.sections??[];
 const groups=sections.find(item=>item.id===props.extensionId)?.groups ??
   sections.flatMap(item=>item.groups).filter(group=>group.id===props.extensionId);
 return props.extensionId==='roles'||!props.extensionId ? undefined : new Set(groups.flatMap(group=>group.tokens));
});
const variables=computed(()=>Object.fromEntries(store.generated.colorRoles.map(role=>[roleVariable(role.name),role.hex])));
const samples=computed(()=>{
 const keys=members.value,mode=store.previewMode;
 if(!keys)return [];
 return [
  ...metaColors(store.config).filter(item=>keys.has('color:'+item.name)).map(item=>({
   key:'color:'+item.name,label:item.label||item.name,style:{backgroundColor:(catalog.resolved(metaColorPath(item.name),mode)??catalog.resolved(item[mode],mode)) as string}
  })),
  ...Object.entries(effects.value).filter(([id])=>keys.has('effect:'+id)).map(([id,item])=>({
   key:'effect:'+id,label:item.label,style:{backgroundColor:'var(--workspace-hover)',...preview(id,mode)}
  })),
  ...Object.entries(store.config.themes.gradients??{}).filter(([id])=>keys.has('gradient:'+id)).map(([id,item])=>({
   key:'gradient:'+id,label:item.name,style:{backgroundImage:gradientCss(item)}
  })),
 ];
});
const hovered=ref(''),pressed=ref(''),focused=ref('');
function state(id:string):InteractionState {
 return pressed.value===id?'pressed':focused.value===id?'focused':hovered.value===id?'hover':selected.value.has(id)?'selected':'default';
}
function color(role:ExtendedSemanticRole,channel:ThemeApplicabilityChannel,state:InteractionState='default'){
 const fallback=channel==='foreground'?'var(--workspace-text)':'transparent';
 if(!role.channels.includes(channel))return fallback;
 const value=catalog.resolved(extendedRoleTokenPath(role,channel,state),store.previewMode)??catalog.resolved(role.values[channel]?.[store.previewMode]??'',store.previewMode);
 return typeof value==='string'?value:fallback;
}
const specimens=computed(()=>store.config.themes.extended.roles.filter(role=>!members.value||members.value.has('semantic:'+role.id)).map(role=>{
 const style:CSSProperties=role.interactive?Object.fromEntries(ALMA_INTERACTION_STATES.flatMap(state=>colorChannels.map(channel=>[`--${dsPrefix}-button-surface-${state}-${channel}`,color(role,channel,state)]))):{
  backgroundColor:color(role,'background'),color:color(role,'foreground'),borderColor:color(role,'border'),
 };
 if(!role.channels.includes('background')&&role.channels.includes('foreground')){
  if(role.interactive)for(const s of ALMA_INTERACTION_STATES)Object.assign(style,{[`--${dsPrefix}-button-surface-${s}-background`]:color(role,'foreground',s)});
  else style.backgroundColor=color(role,'foreground');
 }
 if(role.interactive)style.opacity=catalog.surfaceRootOpacity('solid',state(role.id));
 if(role.channels.includes('effect'))Object.assign(style,preview(effectReference(role.effect,role.interactive?state(role.id):'default',store.previewMode),store.previewMode));
 return {role,style,paired:hasColorPair(role)};
}));
function toggle(id:string){if(selected.value.has(id))selected.value.delete(id);else selected.value.add(id);}
</script>

<template>
 <section class="extended-roles-preview" aria-label="Custom role preview">
  <div v-for="{role,style,paired} in specimens" :key="role.id" class="role-preview">
   <Text v-if="!paired" variant="label-sm" color="secondary">{{role.label}}</Text>
   <Button v-if="role.interactive" class="extended-preview-button" :aria-label="role.label" intent="neutral" treatment="solid" prominence="low" :style="style" :pressed="selected.has(role.id)" @pointerenter="hovered=role.id" @pointerleave="hovered=pressed=''" @pointerdown="pressed=role.id" @pointerup="pressed=''" @pointercancel="pressed=''" @focus="focused=role.id" @blur="focused=''" @click="toggle(role.id)">{{paired?role.label:''}}</Button>
   <Surface v-else class="extended-preview-surface" :style="style">{{paired?role.label:''}}</Surface>
  </div>
  <div v-for="sample in samples" :key="sample.key" class="role-preview" :style="variables">
   <Text variant="label-sm" color="secondary">{{sample.label}}</Text>
   <div class="group-sample" :style="sample.style"/>
  </div>
  <Text v-if="!specimens.length&&!samples.length" color="secondary" variant="body-sm">Add a token to see its appearance here.</Text>
 </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.extended-roles-preview { display:grid; align-content:start; flex:1; gap:$spacing-5; padding:$spacing-5; min-width:0; background:var(--workspace-bg); }
.group-sample {min-height:36px;border-radius:var(--shell-radius)}
.role-preview { display:grid; gap:$spacing-2; min-width:0; }
.extended-preview-button,.extended-preview-surface { min-height:var(--#{$prefix}-sizing-size-7); inline-size:100%; min-width:0; }
.extended-preview-surface { display:grid; place-items:center; padding:$spacing-6; border-style:solid; border-width:var(--#{$prefix}-sizing-strokewidth-2); text-align:center; overflow-wrap:anywhere; }
</style>
