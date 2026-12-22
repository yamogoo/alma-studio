<script setup lang="ts">
import {computed,ref} from 'vue';
import {Button,DeleteIcon,IconButton,InfoButton,PlusIcon,Select,Text,TextInput} from '@alma-tokens/ds-vue';
import {useThemeBuilderStore} from '../../store';
import {metaColors,surfaceColors,metaColorPath,metaColorUses,validMetaName,replaceKeyColor,saveKeyColors,type MetaColor} from '../../metaColors';
import {validateThemeColors} from '../../scopeColors';
import {hexToRgb,rgbToOklch} from '../../engines';
import {resolveBaseColor} from '../../interactiveInheritance';
import {SURFACE_MODEL_ROOT} from '../../../semanticPath';
import type {ThemeBuilderConfig} from '../../domain';
import TokenReferenceField from './TokenReferenceField.vue';

const props=defineProps<{query:string}>();
defineEmits<{reveal:[path:string]}>();
const store=useThemeBuilderStore();
const modes=['light','dark'] as const;
const name=ref(''),error=ref(''),removing=ref(''),replacement=ref('');
const defaults=computed(()=>surfaceColors(store.config));
const colors=computed(()=>metaColors(store.config));
const uses=computed(()=>metaColorUses(store.config));
const visible=computed(()=>colors.value.filter(row=>[row.label,row.name,'theme.color.'+row.name,row.light,row.dark].join(' ').toLowerCase().includes(props.query.trim().toLowerCase())));
const options=computed(()=>store.generated.colorRoles.map(token=>({value:token.name,label:token.name})));
const opacities=computed(()=>store.config.foundations.alphaSteps.map(step=>({value:'opacity/'+step,label:step+'%'})));
const key=computed(()=>name.value.trim().toLowerCase().replace(/\s+/g,'-'));
const problem=computed(()=>{
 if(!name.value)return '';
 if(!validMetaName(key.value)||key.value in Object.prototype)return 'Start with a letter and use letters, digits or hyphens.';
 return colors.value.some(color=>color.name===key.value)?'That name is already in use.':'';
});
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
function add(){
 if(!key.value||problem.value)return;
 const tone=options.value.find(option=>option.value===key.value+'/500')?.value ??
  options.value.find(option=>option.value.endsWith('/500'))?.value ?? options.value[0]?.value;
 if(tone&&update(config=>saveKeyColors(config,[...colors.value,{name:key.value,label:name.value.trim(),light:tone,dark:tone}])))name.value='';
}
function change(color:MetaColor,patch:Partial<MetaColor>) {
 for(const mode of modes)if(patch[mode])patch.fromSurface={...color.fromSurface,[mode]:false};
 update(config=>saveKeyColors(config,colors.value.map(row=>row.name===color.name?{...row,...patch}:row)));
}
function remove(id:string){
 if(update(config=>replaceKeyColor(config,id,replacement.value)))removing.value='';
}
function usedByButton(path:string,name:string) {
 const base=SURFACE_MODEL_ROOT+'/intent/accent/treatment/solid/prominence/high';
 return modes.some(mode=>{
  const link=resolveBaseColor(store.config.themes.surfaceBases,base,mode);
  return link?.source===path&&link.reference===metaColorPath(name);
 });
}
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
  <header>
   <Text as="h2" variant="title-md">Key Colors</Text>
   <form @submit.prevent="add">
    <TextInput v-model="name" size="sm" aria-label="New key color name" placeholder="Color name" :aria-invalid="!!problem"/>
    <Button type="submit" size="sm" intent="action" :disabled="!key||!!problem||!options.length"><template #leading-slot><PlusIcon/></template>Add color</Button>
    <small v-if="problem" role="alert">{{problem}}</small>
   </form>
  </header>
  <p v-if="error" role="alert">{{error}}</p>
  <div class="matrix-scroll">
   <table class="token-matrix" aria-label="Key colors">
    <thead><tr><th scope="col">Name</th><th scope="col">Light</th><th scope="col">Dark</th><th scope="col" aria-label="Actions"/></tr></thead>
    <tbody v-for="color in visible" :key="color.name" :data-workspace-token="metaColorPath(color.name)">
     <tr>
      <th scope="row">
       <div class="key-identity">
        <div>
         <input class="color-label" :aria-label="'Rename '+color.name" :value="color.label||color.name" @change="change(color,{label:($event.target as HTMLInputElement).value.trim()||color.name})"/>
         <small :title="'theme.color.'+color.name">theme.default.meta.color.<wbr>{{color.name}}</small>
        </div>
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
       </div>
      </th>
      <td v-for="mode in modes" :key="mode">
       <div class="tone" :title="details.get(color[mode])">
        <TokenReferenceField compact :model-value="color[mode]" :options="options" :mode="mode" :target="metaColorPath(color.name)"
         :resettable="!color.fromSurface?.[mode]&&defaults.some(row=>row.name===color.name)"
         @reset="change(color,{fromSurface:{...color.fromSurface,[mode]:true}})"
         :label="color.name+' '+mode+' tone'" @update:model-value="change(color,{[mode]:$event})"/>
        <Select size="sm" :aria-label="color.name+' '+mode+' opacity'" :items="opacities" :model-value="color[`${mode}OpacityRef`]??'opacity/100'"
         @update:model-value="change(color,{[mode+'OpacityRef']:$event})"/>
       </div>
      </td>
      <td><IconButton size="sm" intent="neutral" treatment="transparent" :label="'Remove '+color.name"
       @click="replacement='';removing=color.name"><DeleteIcon/></IconButton></td>
     </tr>
     <tr v-if="removing===color.name"><td colspan="4">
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
     </td></tr>
    </tbody>
   </table>
   <p v-if="!colors.length">Add a color or create one from a role in the template.</p>
  </div>
 </section>
</template>
<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.meta-library { display:grid; align-content:start; gap:$spacing-7; min-width:0; }
header,form { display:flex; gap:$spacing-5; flex-wrap:wrap; align-items:center; }
header { justify-content:space-between; }
header form {display:grid;grid-template-columns:minmax(120px,200px) auto}
header form small{grid-column:1/-1}
table.token-matrix { width:100%; min-width:644px; table-layout:fixed; }
.meta-library .token-matrix th:first-child { width:clamp(28%,234px,31%); overflow-wrap:anywhere; }
.meta-library .token-matrix td,.meta-library .token-matrix th { vertical-align:top; }
th:last-child { width:48px; }
.tone {display:grid; grid-template-columns:minmax(0,1fr) 72px; align-items:center; gap:$spacing-3}
.tone > * { min-width:0; }
.tone :deep([data-part=trigger]) { width:100%; }
.tone :deep(.token-value-trigger) { min-width:0; }
.key-identity { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:$spacing-2; }
.color-label, .color-uses button { display:block; width:100%; color:inherit; font:inherit; background:none; padding:0; border:none; text-align:start; }
small {display:block;font-size:11px;color:var(--workspace-muted);font-weight:400;line-height:1.5;}
.color-uses-title { font-weight:600; }
.color-uses { display:grid; gap:$spacing-1; list-style:none; margin:$spacing-2 0 0; padding:0; max-height:40vh; overflow:auto; overflow-wrap:anywhere; }
.color-uses span { display:block; }
.color-uses button { cursor:pointer; }
.color-uses button:is(:hover,:focus-visible) { text-decoration:underline; }
</style>
