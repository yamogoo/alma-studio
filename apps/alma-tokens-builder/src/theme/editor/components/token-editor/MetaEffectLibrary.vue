<script setup lang="ts">
import { computed } from 'vue';
import { Button, Field, Text, TextInput } from '@alma-tokens/ds-vue';
import { useThemeBuilderStore } from '../../store';
import { useEffectPreview } from '../../useEffectPreview';
import { effectRoot, effectInUse, saveEffect, type MetaEffect } from '../../metaEffects';
import { channelLabel } from '../../appearanceChannels';
import { groupContains, unlinkToken } from '../../themeTokens';
import type { ExtensionGroup } from '../../domain';
import AppearanceChannelTable from './AppearanceChannelTable.vue';
import NumericTokenCell from './NumericTokenCell.vue';
import TokenCreator from './TokenCreator.vue';
import TokenReferenceField from './TokenReferenceField.vue';

const props = defineProps<{query?:string; group?:ExtensionGroup}>();
defineEmits<{created:[path:string]}>();
const store=useThemeBuilderStore(), {effects,preview}=useEffectPreview();
const mode=computed(()=>store.previewMode);
const channels=['geometry','color'];
const colors=computed(()=>store.generated.colorRoles.map(token=>({value:token.name,label:token.name})));
const visible=computed(()=>Object.entries(effects.value)
  .filter(([id,item])=>groupContains(props.group,'effect',id) &&
    (item.label+' '+id).toLowerCase().includes((props.query??'').toLowerCase().trim()))
  .sort(([,a],[,b])=>Number(!!a.level)-Number(!!b.level))
  .map(([key,effect])=>({key,state:key,effect,inUse:effectInUse(store.config,key)})));
const fields={shadow:['x','y','blur','spread'],glow:['blur','spread'],blur:['blur']} as const;
function update(id:string,patch:Partial<MetaEffect>){
  store.editTokens(()=>saveEffect(store.config,id,{...effects.value[id],...patch}));
}
function remove(id:string){
  const entries=store.config.themes.default?.meta?.effects;
  const reset=effects.value[id].level;
  if(entries && (reset || !effectInUse(store.config,id)))store.editTokens(()=>{
    delete entries[id];
    if(!reset)unlinkToken(store.config,'effect',id);
  });
}
</script>
<template>
  <section class="effects" aria-label="Meta effects">
    <TokenCreator v-if="!group" initial="effect" title="Effects" @created="$emit('created',$event)"/>
    <AppearanceChannelTable v-if="visible.length" label="Effects" heading="Appearance" :channels="channels"
      :rows="visible" :row-path="row=>effectRoot+row.key">
      <template #name="{row:{key:id,effect,inUse}}">
        <div class="sample"><span :style="preview(id,store.previewMode)"/></div>
        <div class="identity">
          <TextInput size="sm" :aria-label="'Rename '+id" :model-value="effect.label"
            @change="update(id,{label:($event.target as HTMLInputElement).value.trim()||effect.label})"/>
          <Button size="sm" intent="neutral" treatment="transparent"
            :disabled="effect.level ? !store.config.themes.default?.meta?.effects?.[id] : inUse"
            :aria-label="(effect.level?'Reset ':'Remove ')+effect.label" @click="remove(id)">
            {{effect.level?'Reset':inUse?'In use':'Remove'}}
          </Button>
        </div>
        <small :title="effect.level?'Dimensions multiply the inherited elevation depth. Shadow color follows Elevation.':undefined">
          meta.effects.{{id.replace('/','.')}}
        </small>
      </template>
      <template #default="{row:{key:id,effect},channel}">
        <div v-if="channel==='color'" class="paint">
          <small v-if="effect.level">Elevation · {{effect.level}}</small>
          <small v-else-if="effect.type==='blur'">No color</small>
          <TokenReferenceField v-if="!effect.level&&effect.type!=='blur'" compact class="color" :mode="mode"
            :model-value="effect[mode].color" :options="colors" :label="effect.label+' '+mode+' color'"
            @update:model-value="update(id,{[mode]:{...effect[mode],color:$event}})"/>
          <Field v-if="effect.type!=='blur'" label="Opacity">
            <NumericTokenCell size="sm" :model-value="effect[mode].opacity" unit="%" :min="0" :max="100"
              :aria-label="effect.label+' '+mode+' opacity'" @update:model-value="update(id,{[mode]:{...effect[mode],opacity:$event}})"/>
          </Field>
        </div>
        <div v-else class="parameters">
          <Field v-for="field in fields[effect.type]" :key="field" :label="channelLabel(field)">
            <NumericTokenCell size="sm" :model-value="effect[mode][field]" :unit="effect.level?'×':'px'"
              :min="field==='blur'?0:undefined" :aria-label="effect.label+' '+mode+' '+field"
              @update:model-value="update(id,{[mode]:{...effect[mode],[field]:$event}})"/>
          </Field>
        </div>
      </template>
    </AppearanceChannelTable>
    <Text v-else-if="!group" variant="body-sm" color="secondary">No matching effects</Text>
  </section>
</template>
<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
.effects {display:grid;grid-template-columns:minmax(0,1fr);gap:$spacing-7}
.identity {display:grid;align-items:center;grid-template-columns:minmax(0,1fr) auto;gap:$spacing-2}
.paint {display:grid;gap:$spacing-4}
.parameters {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:end;gap:$spacing-4}
.parameters > * {min-width:0}
.parameters > :only-child {grid-column:1/-1}
.sample {display:grid;place-items:center;overflow:hidden;min-height:52px}
.sample span {background:var(--workspace-hover);width:72%;height:28px;border-radius:var(--shell-radius)}
small {overflow-wrap:anywhere}
</style>
