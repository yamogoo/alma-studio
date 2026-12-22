<script setup lang="ts">
import {computed,ref} from 'vue';
import {Button,DeleteIcon,IconButton,InfoButton,Select,Text} from '@alma-tokens/ds-vue';
import {useThemeBuilderStore} from '../../store';
import {metaColors,surfaceColors,metaColorPath,metaColorUses,replaceKeyColor,saveKeyColors,type MetaColor} from '../../metaColors';
import {validateThemeColors} from '../../scopeColors';
import {hexToRgb,rgbToOklch} from '../../engines';
import {resolveBaseColor} from '../../interactiveInheritance';
import {SURFACE_MODEL_ROOT} from '../../../semanticPath';
import type {ExtensionGroup,ThemeBuilderConfig} from '../../domain';
import AppearanceChannelTable from './AppearanceChannelTable.vue';
import TokenReferenceField from './TokenReferenceField.vue';
import opacityIcon from '../../../../assets/navigation/opacityToken.svg';
import TokenCreator from './TokenCreator.vue';
import {groupContains,unlinkToken} from '../../themeTokens';

const props=defineProps<{query?:string;group?:ExtensionGroup}>();
defineEmits<{reveal:[path:string];created:[path:string]}>();
const store=useThemeBuilderStore();
const mode=computed(()=>store.previewMode);
const channels=['color'];
const opacities=computed(()=>store.config.foundations.alphaSteps.map(step=>({value:'opacity/'+step,label:step+'%'})));
const modes:('light'|'dark')[]=['light','dark'];
const error=ref(''),removing=ref(''),replacement=ref('');
const defaults=computed(()=>surfaceColors(store.config));
const colors=computed(()=>metaColors(store.config));
const uses=computed(()=>metaColorUses(store.config));
const visible=computed(()=>colors.value.filter(row=>groupContains(props.group,'color',row.name)&&[row.label,row.name,'theme.color.'+row.name,row[mode.value]].join(' ').toLowerCase().includes((props.query??'').trim().toLowerCase())).map(row=>({...row,key:row.name,state:row.name})));
const options=computed(()=>store.generated.colorRoles.map(token=>({value:token.name,label:token.name})));
function update(edit:(draft:ThemeBuilderConfig)=>void) {
 try {
  const draft:ThemeBuilderConfig=JSON.parse(JSON.stringify(store.config));
  edit(draft);
  validateThemeColors(draft,store.generated.colorRoles,store.generated.colors);
  store.editTokens(()=>edit(store.config));
  error.value='';
  return true;
 }catch(e){error.value=String(e);return false}
}
function change(color:MetaColor,patch:Partial<MetaColor>) {
 for(const mode of modes)if(patch[mode])patch.fromSurface={...color.fromSurface,[mode]:false};
 update(config=>saveKeyColors(config,colors.value.map(row=>row.name===color.name?{...row,...patch}:row)));
}
function remove(id:string){
 if(update(config=>{replaceKeyColor(config,id,replacement.value);unlinkToken(config,'color',id);}))removing.value='';
}
function usedByButton(path:string,name:string) {
 const base=SURFACE_MODEL_ROOT+'/intent/accent/treatment/solid/prominence/high';
 return modes.some(mode=>{
  const link=resolveBaseColor(store.config.themes.surfaceBases,base,mode);
  return link?.source===path&&link.reference===metaColorPath(name);
 });
}
const palette=computed(()=>new Map(store.generated.colorRoles.map(token=>[token.name,token.hex])));
const details=computed(()=>new Map(store.generated.colorRoles.map(token=>{
 const {l,c,h}=rgbToOklch(hexToRgb(token.hex));
 const oklch='oklch('+(l*100).toFixed(1)+'% '+c.toFixed(3)+' '+((h*180/Math.PI+360)%360).toFixed(1)+')';
 return [token.name,[token.hex,token.sourceRef,oklch].filter(Boolean).join(' · ')];
})));
function caption(path:string) {
 return path.replace(/^theme\/default\/(models|archetypes)\//,'').split('/').filter(k=>!['intent','prominence','treatment','state'].includes(k))
  .map(k=>k.charAt(0).toUpperCase()+k.slice(1).replace(/[A-Z]/g,c=>' '+c)).join(' / ');
}
</script>

<template>
 <section class="meta-library" aria-label="Key Colors">
  <TokenCreator v-if="!group" title="Key Colors" initial="color" @created="$emit('created',$event)"/>
  <p v-if="error" role="alert">{{error}}</p>
  <AppearanceChannelTable v-if="visible.length" label="Key colors" heading="Appearance"
    :rows="visible" :channels="channels" :row-path="row=>metaColorPath(row.name)">
    <template #name="{row:color}">
       <div class="key-identity">
        <input class="color-label" :aria-label="'Rename '+color.name" :value="color.label||color.name" @change="change(color,{label:($event.target as HTMLInputElement).value.trim()||color.name})"/>
        <Text as="small" variant="caption-sm" color="secondary" class="token-path" :title="'theme.default.meta.color.'+color.name">theme.default.meta.color.{{color.name}}</Text>
        <span class="color-preview" aria-hidden="true">
          <span :style="{backgroundColor:palette.get(color[mode]),opacity:Number((color[`${mode}OpacityRef`]??'opacity/100').split('/')[1])/100}"/>
        </span>
       </div>
    </template>
    <template #default="{row:color}">
      <div class="color-fields">
       <TokenReferenceField compact class="tone" :title="details.get(color[mode])" :model-value="color[mode]" :options="options" :mode="mode" :target="metaColorPath(color.name)"
         :resettable="!color.fromSurface?.[mode]&&defaults.some(row=>row.name===color.name)"
         @reset="change(color,{fromSurface:{...color.fromSurface,[mode]:true}})"
         :label="color.name+' '+mode+' tone'" @update:model-value="change(color,{[mode]:$event})"
       />
       <Select size="sm" class="token-field" :aria-label="color.name+' '+mode+' opacity'" :items="opacities"
         :model-value="color[`${mode}OpacityRef`]??'opacity/100'" @update:model-value="change(color,{[mode+'OpacityRef']:$event})">
         <template #trigger-leading><img :src="opacityIcon" alt=""/></template>
       </Select>
      </div>
    </template>
    <template #actions="{row:color}">
        <InfoButton size="sm" tooltip-size="sm" :label="'Where '+color.name+' is used'">
         <template #content>
          <template v-if="uses.has(metaColorPath(color.name))">
           <strong class="color-uses-title">Used by</strong>
           <ul class="color-uses">
            <li v-for="path in uses.get(metaColorPath(color.name))" :key="path">
             <button v-if="path.startsWith('theme/default/')" type="button" :title="path" @click="$emit('reveal',path)">{{caption(path)}}</button>
             <span v-else>{{caption(path)}}</span>
             <span v-if="usedByButton(path,color.name)">↳ Button · Accent / Solid / High</span>
            </li>
           </ul>
          </template>
          <span v-else>Not used yet</span>
         </template>
        </InfoButton>
        <IconButton size="sm" intent="neutral" treatment="transparent" :label="'Remove '+color.name"
         @click="replacement='';removing=color.name"><DeleteIcon/></IconButton>
    </template>
    <template #detail="{row:color}">
     <div v-if="removing===color.name" class="remove-color">
      <ul v-if="uses.has(metaColorPath(color.name))" class="color-uses">
       <li v-for="path in uses.get(metaColorPath(color.name))" :key="path">{{caption(path)}}</li>
      </ul>
      <form @submit.prevent="remove(color.name)">
       <label v-if="uses.has(metaColorPath(color.name))">Replace in all listed bindings
        <select v-model="replacement"><option value="">Choose color</option><option v-for="row in colors.filter(row=>row.name!==color.name)" :key="row.name" :value="row.name">{{row.label||row.name}}</option></select>
       </label>
       <Button type="submit" size="sm" :disabled="uses.has(metaColorPath(color.name))&&!replacement">Delete color</Button>
       <Button type="button" size="sm" treatment="transparent" @click="removing='';error=''">Cancel</Button>
      </form>
     </div>
    </template>
  </AppearanceChannelTable>
  <p v-else-if="!group">{{query?'No matching colors':'Add a color or create one from a role in the template.'}}</p>
 </section>
</template>
<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.meta-library { display:grid; align-content:start; gap:$spacing-7; min-width:0; }
form { display:flex; gap:$spacing-5; flex-wrap:wrap; align-items:center; }
.remove-color { padding:$spacing-5; border-bottom:1px solid var(--workspace-border); }
.key-identity, .color-fields { display:grid; grid-template-columns:minmax(0,1fr); }
.color-fields { gap:$spacing-4; }
.token-path { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.color-preview { display:flex; margin-block-start:$spacing-3; height:32px; border-radius:var(--shell-radius); overflow:hidden; border:1px solid var(--workspace-border); }
.color-preview span { flex:1; }
.color-label, .color-uses button { display:block; width:100%; color:inherit; font:inherit; background:none; padding:0; border:none; text-align:start; }
.color-label { min-width:0; font-weight:500; }
.color-uses-title { font-weight:600; }
.color-uses { display:grid; gap:$spacing-1; list-style:none; margin:$spacing-2 0 0; padding:0; max-height:40vh; overflow:auto; overflow-wrap:anywhere; }
.color-uses span { display:block; }
.color-uses button { cursor:pointer; }
.color-uses button:is(:hover,:focus-visible) { text-decoration:underline; }
</style>
