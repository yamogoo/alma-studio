<script setup lang="ts">
import { computed, ref, type CSSProperties } from 'vue';
import { Button, Surface, Text, dsPrefix } from '@alma-tokens/ds-vue';
import { ALMA_INTERACTION_STATES, extendedRoleTokenPath, type ExtendedSemanticRole, type InteractionState, type ThemeApplicabilityChannel } from '../../domain';
import { useThemeBuilderStore } from '../../store';
import { useTokenAuthoring } from '../../use-token-authoring';

const store=useThemeBuilderStore(),catalog=useTokenAuthoring();
const selected=ref(new Set<string>());
const channels:ThemeApplicabilityChannel[]=['background','foreground','border'];
function color(role:ExtendedSemanticRole,channel:ThemeApplicabilityChannel,state:InteractionState='default'){
 const fallback=channel==='foreground'?'var(--workspace-text)':'transparent';
 if(!role.channels.includes(channel))return fallback;
 const value=catalog.resolved(extendedRoleTokenPath(role,channel,state),store.previewMode);
 return typeof value==='string'?value:fallback;
}
const specimens=computed(()=>store.config.themes.extended.roles.map(role=>{
 const style:CSSProperties=role.interactive?Object.fromEntries(ALMA_INTERACTION_STATES.flatMap(state=>channels.map(channel=>[`--${dsPrefix}-button-surface-${state}-${channel}`,color(role,channel,state)]))):{
  backgroundColor:color(role,'background'),color:color(role,'foreground'),borderColor:color(role,'border'),
 };
 return {role,style};
}));
function toggle(id:string){if(selected.value.has(id))selected.value.delete(id);else selected.value.add(id);}
</script>

<template>
 <section class="extended-roles-preview" aria-label="Custom role preview">
  <template v-for="{role,style} in specimens" :key="role.id">
   <Button v-if="role.interactive" class="extended-preview-button" intent="neutral" treatment="solid" prominence="low" :style="style" :pressed="selected.has(role.id)" @click="toggle(role.id)">{{role.label}}</Button>
   <Surface v-else class="extended-preview-surface" :style="style">{{role.label}}</Surface>
  </template>
  <Text v-if="!specimens.length" color="secondary" variant="body-sm">Add a custom role to see its appearance here.</Text>
 </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.extended-roles-preview { display:grid; align-content:start; flex:1; gap:$spacing-5; padding:$spacing-5; min-width:0; background:var(--workspace-bg); }
.extended-preview-button,.extended-preview-surface { inline-size:100%; min-width:0; }
.extended-preview-surface { display:grid; place-items:center; padding:$spacing-6; border-style:solid; border-width:var(--#{$prefix}-sizing-strokewidth-2); text-align:center; overflow-wrap:anywhere; }
</style>
