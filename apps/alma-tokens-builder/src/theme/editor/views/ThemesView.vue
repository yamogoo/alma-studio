<template><Section as="div" layout="content" class="tb-view themes-matrix-editor">
 <div v-if="tab!=='appearance'&&tab!=='contracts'" class="theme-global-options"><WcagStrictControl/></div>
 <Tabs v-if="!workspace" v-model="tab" :items="tabs" label="Editor sections" list-only/>
 <aside v-if="activeFailure" class="matrix-active-relationship"><b>Selected relationship · {{activeFailure.mode}} · {{activeFailure.status}}</b><code>{{activeFailure.foreground}} → {{activeFailure.background}}</code><span>{{activeFailure.ratio===null?'Not evaluated':activeFailure.ratio.toFixed(2)+':1'}} / {{activeFailure.minimum}}:1 required · {{activeFailure.kind}}</span><small v-if="activeFailure.reason">{{activeFailure.reason}}</small><Button size="sm" intent="action" treatment="transparent" @click="selectedFailure=undefined">Dismiss</Button></aside>
 <KeepAlive :max="12"><ThemeMappingMatrix v-if="tab==='appearance'" :key="'appearance:'+namespace" ref="matrix" v-model:query="query" :namespace="namespace" v-model:view="view" v-model:active-mode="activeMode" @selection="selectedPath=$event"/></KeepAlive>
 <div v-if="tab==='contracts'" class="theme-component-selector"><Field label="Component"><EnumTokenCell v-model="component" :options="componentOptions" label="Appearance component"/></Field></div>
 <KeepAlive :max="12"><ThemeMappingMatrix v-if="tab==='contracts'" :key="'contracts:'+namespace+':'+component" ref="componentMatrix" v-model:query="query" :namespace="namespace" v-model:view="view" v-model:active-mode="activeMode" :component-id="component" @selection="selectedPath=$event"/></KeepAlive>
 <KeepAlive><ComposedMappings @selection="selectedPath=$event" v-if="tab==='composed'" :key="namespace" :namespace="namespace" :owner-filter="query.match(/\/composed\/([^/]+)/)?.[1]"/></KeepAlive>
 <KeepAlive><OpacityMatrix v-if="tab==='opacity'" v-model:query="query"/></KeepAlive>
 <section v-if="tab==='states'" class="theme-state-editor"><div class="matrix-axis-slice"><Field label="Transparency"><EnumTokenCell v-model="store.config.themes.transparency.preset" :options="transparencyPresets" label="Transparency policy"/></Field><Field v-for="setting in patternSettings" :key="setting" :label="legacyPatternLabel(setting)"><NumericTokenCell :model-value="store.config.themes.statePattern[setting]" :min="0" :max="setting==='disabledOpacity'||legacyOpacityPattern?100:4" :unit="setting==='disabledOpacity'||legacyOpacityPattern?'%':undefined" :aria-label="setting+' generator parameter'" @update:model-value="setPattern(setting,$event)"/></Field></div><section><AccordionSection :title="'Surface global base mapping'" size="sm" spacing="none" :content-padding="false"><InteractiveBaseControl :path="ALMA_SURFACE_MODEL_ROOT" :options="options" :modes="view==='compare'?['light','dark']:[activeMode]"/></AccordionSection></section><SurfaceStateMatrix :mode="activeMode" initial-tab="pattern" @selection="selectedPath=$event"/></section>
    <template v-if="tab==='relationships'">
      <Tabs v-model="relationshipDomain" :items="relationshipDomains" label="Editor sections" list-only/>
      <section><AccordionSection :title="'Declared contrast relationships'" size="sm" spacing="none" :content-padding="false"><section v-for="pair in store.config.themes.contrast?.pairs??[]" :key="pair.id" class="matrix-relationship-edit"><Field label="Foreground"><TokenReferenceField v-model="pair.foreground" :options="contrastTokens"/></Field><Field label="Background"><TokenReferenceField v-model="pair.background" :options="contrastTokens"/></Field><Field label="Underlay"><TokenReferenceField v-model="pair.backdrop" :options="contrastTokens" clearable @clear="delete pair.backdrop"/></Field><Field label="Requirement"><Select v-model="pair.kind" :items="contrastKinds"/></Field><LabeledCheckbox v-model="pair.inactive" label="Inactive — exempt"/><Button size="sm" intent="action" treatment="transparent" @click="removeContrastPair(pair.id)">Remove relationship</Button></section><Button size="sm" intent="action" treatment="transparent" @click="addContrastPair">Add relationship</Button></AccordionSection></section>
      <template v-if="relationshipDomain==='content'">
        <Text as="div" variant="body-sm" disabled>Color palettes → overlapping Surface Model roles or the neutral content base → Card. Surface Model is the Content color reference only where semantic roles overlap.</Text>
        <section class="tb-extension-card"><SectionHeader title="Card" subtitle="Accent/Info overlap Surface Model; Neutral resolves directly from its palette" size="md"/><div class="tb-extension-values"><Field label="Neutral base · Light"><TokenReferenceField compact v-model="contentRelationships.card.contentNeutralBase.light" :options="neutralOptions"/></Field><Field label="Neutral base · Dark"><TokenReferenceField compact v-model="contentRelationships.card.contentNeutralBase.dark" mode="dark" :options="neutralOptions"/></Field><Field label="Solid tone offset"><Select :model-value="String(contentRelationships.card.solidToneOffset??0)" @update:model-value="contentRelationships.card.solidToneOffset=offsetValue($event)" :items="cardOffsetOptions"/></Field><Field label="Border tone offset"><Select :model-value="String(contentRelationships.card.borderToneOffset??0)" @update:model-value="contentRelationships.card.borderToneOffset=offsetValue($event)" :items="cardOffsetOptions"/></Field></div></section>
        <section class="tb-extension-card"><SectionHeader title="Popover Polarity" subtitle="Default relates to Panel · inverse keeps its opposite neutral anchor" size="md"/><div class="tb-extension-values"><Text variant="label-md">Default</Text><Field label="Panel contrast"><Select :model-value="String(contentRelationships.popover.panelToneOffset??0)" @update:model-value="contentRelationships.popover.panelToneOffset=offsetValue($event)" :items="popoverOffsetOptions"/></Field><Text>Light resolves lighter; Dark resolves darker.</Text></div><div class="tb-extension-values"><Text variant="label-md">Inverse</Text><Field label="Light anchor"><TokenReferenceField compact v-model="contentRelationships.popover.surfaceAnchors.inverse.light" :options="neutralOptions"/></Field><Field label="Dark anchor"><TokenReferenceField compact v-model="contentRelationships.popover.surfaceAnchors.inverse.dark" mode="dark" :options="neutralOptions"/></Field></div><Text as="div" variant="body-sm" disabled>Polarity default is not interaction state default. Size and polarity are independent axes.</Text></section>
      </template>
      <template v-else>
        <Text as="div" variant="body-sm" disabled>System contains cross-cutting semantics. These are existing contracts, not a new namespace.</Text>
        <section class="tb-extension-card"><SectionHeader title="System" subtitle="Text · Separator · Scrollbar · Highlight · Caret · Accessibility · Elevation color" size="md"/></section>
      </template>
    </template>
    <template v-if="tab==='extensions'">
      <section class="tb-extension-card">
        <LabeledCheckbox v-model="store.config.themes.extended.code.enabled" label="Code semantic colors"/>
        <CodeColorMatrix v-if="store.config.themes.extended.code.enabled"/>
      </section>
      <section class="tb-extension-card" v-for="(role,index) in store.config.themes.extended.roles" :key="role.id">
        <div class="tb-extension-title"><TextInput v-model="role.label" placeholder="Role label"/><TextInput v-model="role.path" placeholder="chart/axis"/><Button intent="action" treatment="subtle" @click="removeRole(index)">Remove</Button></div>
        <div class="tb-extension-channels">
          <LabeledCheckbox v-for="channel in channels" :key="channel" :model-value="role.channels.includes(channel)" :label="humanize(channel)" @update:model-value="toggleChannel(role,channel,$event)"/>
          <LabeledCheckbox v-model="role.interactive" label="Interactive"/>
        </div>
        <Field v-if="role.interactive" label="Alma state pattern"><Select v-model="role.statePattern" :items="statePatternOptions"/></Field>
        <div class="tb-extension-values" v-for="channel in role.channels" :key="channel">
          <Text variant="label-md">{{humanize(channel)}}</Text>
          <TokenReferenceField compact v-model="role.values[channel]!.light" :options="options" mode="light"/>
          <TokenReferenceField compact v-model="role.values[channel]!.dark" :options="options" mode="dark"/>
        </div>
        <Button intent="action" treatment="subtle" @click="addNestedRole(role)">Add nested role / tone</Button>
      </section>
      <Button intent="action" treatment="subtle" @click="addRole">Add semantic role</Button>
      <Text as="div" variant="body-sm" disabled>Core roles retain their declared structure. Custom roles use the existing themes.extends namespace.</Text>
    </template>

 <details v-if="tab!=='appearance'" open class="theme-workspace-settings"><summary>Theme options</summary>
 <div class="theme-workspace-toolbar">
  <Field v-if="themeOptions.length>1" label="Theme"><EnumTokenCell v-model="namespace" :options="themeOptions" label="Theme selector"/></Field>
  <SegmentedControl v-if="tab!=='appearance'&&tab!=='contracts'" v-model="activeMode" :items="[{value:'light',label:'Light'},{value:'dark',label:'Dark'}]" label="Active theme mode"/>
  <EnumTokenCell v-if="tab!=='appearance'&&tab!=='contracts'" v-model="view" :options="[{value:'focus',label:'Single mode'},{value:'compare',label:'Light / Dark'}]" label="Theme comparison view"/>
  <details class="theme-editor-advanced"><summary>Options<span v-if="contrastFailureCount" class="theme-issue-count" :title="contrastFailureCount+' contrast issues'">{{contrastFailureCount}}</span></summary><div class="theme-options-content"><small>Strict AA and AAA adjust generated foregrounds when a passing candidate exists. Authored colors are preserved.</small><ContrastDiagnostics :namespace="namespace" :active-mode="activeMode" @navigate="navigateFailure"/></div></details>
 </div>
 </details>

 </Section></template>
<script setup lang="ts">
import {Section,AccordionSection,Button,Field,SegmentedControl,LabeledCheckbox,SectionHeader,Select,Tabs,Text,TextInput} from '@alma-tokens/ds-vue';

import{computed,ref,nextTick,watch}from 'vue';
import {usesOpacityStateGeneration} from '../surface-model';
import ThemeMappingMatrix from '../components/token-editor/ThemeMappingMatrix.vue';import ContrastDiagnostics from '../components/token-editor/ContrastDiagnostics.vue';import OpacityMatrix from '../components/token-editor/OpacityMatrix.vue';import SurfaceStateMatrix from '../components/token-editor/SurfaceStateMatrix.vue';import EnumTokenCell from '../components/token-editor/EnumTokenCell.vue';import NumericTokenCell from '../components/token-editor/NumericTokenCell.vue';import WcagStrictControl from '../components/token-editor/WcagStrictControl.vue';import TokenReferenceField from '../components/token-editor/TokenReferenceField.vue';import ComposedMappings from '../components/ComposedMappings.vue';import InteractiveBaseControl from '../components/InteractiveBaseControl.vue';
import CodeColorMatrix from '../components/token-editor/CodeColorMatrix.vue';
import{useThemeBuilderStore}from '../store';import{CONCRETE_COMPONENTS}from '../token-architecture';import{interactiveAppearanceAliases}from '../interactive-inheritance';import{ALMA_SURFACE_MODEL_ROOT,type ExtendedSemanticRole,type ThemeApplicabilityChannel,type ThemeMode}from '../domain';import type{ContrastResult,ContrastKind}from '../contrast';
defineProps<{workspace?:boolean}>();const store=useThemeBuilderStore(),namespace=ref('default'),tab=ref('appearance'),view=ref<'compare'|'focus'>('focus'),query=ref(''),component=ref('button'),selectedPath=ref(''),selectedFailure=ref<{id:string;mode:ThemeMode}>(),matrix=ref<{reveal:(path:string,mode:ThemeMode)=>void}>(),componentMatrix=ref<{reveal:(path:string,mode:ThemeMode)=>void}>();
const activeMode=computed({get:()=>store.previewMode,set:(value:ThemeMode)=>{store.previewMode=value}}),themeOptions=computed(()=>[{value:'default',label:'Default'},...store.config.products.map(product=>({value:product.slug,label:product.name}))]),componentOptions=CONCRETE_COMPONENTS.map(component=>({value:component.id,label:component.recipe}));
const tabs=[{value:'appearance',label:'Appearance'},{value:'composed',label:'Composed'},{value:'opacity',label:'Opacity'},{value:'contracts',label:'Component appearance'},{value:'relationships',label:'Relationships'},{value:'extensions',label:'Extensions'},{value:'states',label:'State patterns'}];
const contrastFailureCount=computed(()=>store.contrast.filter(pair=>pair.status==='fail'||pair.status==='unchecked').length);
const activeFailure=computed(()=>selectedFailure.value?store.contrast.find(result=>result.id===selectedFailure.value!.id&&result.mode===selectedFailure.value!.mode):undefined);
async function reveal(path:string,mode:ThemeMode=activeMode.value){selectedPath.value=path;const parts=path.split('/');if(path.startsWith('opacity/'))tab.value='opacity';else if(parts[2]==='composed'&&!CONCRETE_COMPONENTS.some(component=>component.id===parts[3]))tab.value='composed';else if(['control','primitive','composed'].includes(parts[2])&&CONCRETE_COMPONENTS.some(component=>component.id===parts[3])){tab.value='contracts';component.value=parts[3]}else tab.value='appearance';if(themeOptions.value.some(theme=>theme.value===parts[1]))namespace.value=parts[1];activeMode.value=mode;query.value=path;await nextTick();(tab.value==='contracts'?componentMatrix.value:matrix.value)?.reveal(path,mode)}
async function navigateFailure(result:ContrastResult){view.value='focus';await reveal(result.foreground,result.mode);selectedFailure.value={id:result.id,mode:result.mode}}
watch(namespace,()=>{selectedPath.value='';selectedFailure.value=undefined});
watch(tab,value=>{if(value!=='appearance'&&value!=='contracts'&&store.isContrastAppearance)store.previewAppearance=store.previewMode;});
const surfaceTokenCount=computed(()=>interactiveAppearanceAliases(store.generated.theme,ALMA_SURFACE_MODEL_ROOT).length),patternSettings=['hover','pressed','focused','disabledOpacity']as const;
const transparencyPresets=[{value:'opaque',label:'Opaque'},{value:'subtle',label:'Subtle states'},{value:'layered',label:'Layered surfaces'},{value:'glass',label:'Glass'},{value:'custom',label:'Custom rules'}];
const legacyOpacityPattern=computed(()=>usesOpacityStateGeneration(store.config.themes.statePattern,store.config.themes.transparency));
function legacyPatternLabel(setting:typeof patternSettings[number]){
 if(setting==='disabledOpacity')return 'Disabled opacity';
 return legacyOpacityPattern.value?humanize(setting)+' opacity':'Extended '+setting+' tone';
}
function setPattern(setting:typeof patternSettings[number],value:number){if(Number.isFinite(value))store.config.themes.statePattern[setting]=Math.max(0,Math.min(setting==='disabledOpacity'||legacyOpacityPattern.value?100:4,Math.round(value)))}
const humanize=(value:string)=>value.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,x=>x.toUpperCase()),options=computed(()=>[...new Set([...store.generated.colorRoles,...store.generated.colors].map(token=>token.name))].map(value=>({value,label:value}))),neutralOptions=computed(()=>options.value.filter(option=>option.value.startsWith('neutral/')));
function offsetValue(value:string){return value==='-1'?-1:value==='1'?1:value==='2'?2:0}
const relationshipDomain=ref('content'),relationshipDomains=[{value:'content',label:'Content'},{value:'system',label:'System'}],contentRelationships=computed(()=>store.config.relationships!.content),cardOffsetOptions=[-1,0,1].map(value=>({value:String(value),label:value>0?`+${value} tone`:`${value} tone`})),popoverOffsetOptions=[0,1,2].map(value=>({value:String(value),label:value===0?'Same as Panel':`${value} tones`}));
watch(()=>[contentRelationships.value.card.solidToneOffset,contentRelationships.value.card.borderToneOffset]as const,([solid,border])=>{store.config.platform.cardContrast=solid;store.config.platform.cardBorderContrast=border},{immediate:true});
const channels:ThemeApplicabilityChannel[]=['background','foreground','border'],statePatternOptions=[{value:'alma-default',label:'Alma default'}];
function newRole(path='custom-role'):ExtendedSemanticRole{return{id:`role-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,label:path.split('/').at(-1)??'Custom role',path,channels:['background'],interactive:false,statePattern:'alma-default',values:{background:{light:'neutral/100',dark:'neutral/900'}}}}
function addRole(){store.config.themes.extended.roles.push(newRole(`custom-role-${store.config.themes.extended.roles.length+1}`))}function addNestedRole(parent:ExtendedSemanticRole){let index=1,path=`${parent.path}/tone-${index}`;while(store.config.themes.extended.roles.some(role=>role.path===path))path=`${parent.path}/tone-${++index}`;const role=newRole(path);role.channels=[...parent.channels];role.interactive=parent.interactive;role.values=Object.fromEntries(role.channels.map(channel=>[channel,{...(parent.values[channel]??{light:'neutral/100',dark:'neutral/900'})}]))as ExtendedSemanticRole['values'];store.config.themes.extended.roles.push(role)}function removeRole(index:number){store.config.themes.extended.roles.splice(index,1)}
function toggleChannel(role:ExtendedSemanticRole,channel:ThemeApplicabilityChannel,enabled:boolean){if(enabled&&!role.channels.includes(channel)){role.channels.push(channel);role.values[channel]??={light:channel==='foreground'?'neutral/950':'neutral/100',dark:channel==='foreground'?'neutral/50':'neutral/900'}}else if(!enabled)role.channels=role.channels.filter(value=>value!==channel)}
const contrastTokens=computed(()=>store.generated.canonicalTheme.map(token=>({value:token.exportId??token.id,label:token.exportId??token.id}))),contrastKinds=computed<Array<{value:ContrastKind;label:string}>>(()=>[{value:'text',label:`Text · ${store.contrastLevel==='AAA'?7:4.5}:1`},{value:'largeText',label:`Large text · ${store.contrastLevel==='AAA'?4.5:3}:1`},{value:'nonText',label:'Required graphical indicator · 3:1'}]);
function addContrastPair(){store.config.themes.contrast??={pairs:[],backdrops:{}};store.config.themes.contrast.pairs.push({id:`contrast-${Date.now()}`,foreground:'',background:'',kind:'text'})}function removeContrastPair(id:string){if(store.config.themes.contrast)store.config.themes.contrast.pairs=store.config.themes.contrast.pairs.filter(pair=>pair.id!==id)}
defineExpose({preview:computed(()=>({path:selectedPath.value||`theme/${namespace.value}`,entity:tab.value,label:tab.value})),navigation:computed(()=>tabs.map(tab=>({id:tab.value,label:tab.label}))),selection:tab,navigate:(id:string)=>{if(tabs.some(tab=>tab.value===id)){tab.value=id;query.value='';selectedPath.value=''}},reveal});
</script>

<style scoped lang="scss">
@use "../../../../../../packages/tokens/scss/prefix" as *;

@use '../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.theme-global-options{display:flex;justify-content:flex-end;}
.theme-workspace-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:$spacing-5;min-width:0;}
.theme-workspace-toolbar>.#{$prefix}-segmented-control{width:auto;min-width:160px;}
.theme-workspace-toolbar>.#{$prefix}-select{width:150px;}
.theme-editor-advanced{font-size:11px;color:var(--workspace-muted);max-width:260px;}
.theme-editor-advanced>summary{cursor:pointer;padding-block:$spacing-4;display:flex;gap:$spacing-4;align-items:center;}
.theme-options-content{display:grid;gap:$spacing-5;padding-block:$spacing-5;}
.theme-issue-count{font-variant-numeric:tabular-nums;color:var(--workspace-muted);font-size:10px;}
.theme-editor-advanced>small{display:block;line-height:1.5;}
.theme-contrast-review{font-size:11px;color:var(--workspace-muted);}
.theme-contrast-review>summary{cursor:pointer;width:fit-content;}
.theme-workspace-toolbar{margin-block-end:0;}
</style>
