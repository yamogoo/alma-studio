<template>
  <Sidebar class="workspace-sidebar" :class="{'is-collapsed':collapsed}" :width="collapsed ? 52 : 260" divider @keydown="navigationKeys">
    <WorkspaceSearchButton v-if="!collapsed" @search="$emit('search')"/>
    <nav class="workspace-sidebar__items" aria-label="Primary navigation">
      <section v-for="item in items" :key="item.id" class="workspace-sidebar__group">
        <Button class="workspace-sidebar__section" size="sm" intent="action" treatment="transparent" :title="item.label" :aria-label="item.label" :aria-current="active===item.id ? 'page' : undefined" :aria-expanded="!collapsed ? expanded.includes(item.id) : undefined" @click="activate(item.id)">
          <template #leading-slot><img v-if="item.asset" :src="item.asset" alt="" class="workspace-navigation-asset"/><component v-else :is="item.icon" aria-hidden="true"/></template>
          <span class="workspace-sidebar__label">{{item.label}}</span><span v-if="!collapsed" class="workspace-sidebar__count">{{item.count}}</span>
          <template v-if="!collapsed" #trailing-slot><img :src="chevron" alt="" class="workspace-navigation-asset workspace-chevron" :class="{'is-open':expanded.includes(item.id)}"/></template>
        </Button>
        <div v-if="!collapsed && expanded.includes(item.id)" class="workspace-sidebar__children">
          <template v-if="item.id==='components'">
            <section v-for="group in navigationGroups" :key="group.group" class="workspace-catalog-group">
              <Button class="workspace-sidebar__child workspace-catalog-group__heading" size="sm" intent="action" treatment="transparent" :aria-expanded="componentGroups.includes(group.group)" @click="toggleComponentGroup(group.group)">
                <template #leading-slot><Icon name="arrow-down" :class="{'is-closed':!componentGroups.includes(group.group)}"/></template>
                {{group.group}}
              </Button>
              <div v-if="componentGroups.includes(group.group)" class="workspace-catalog-group__entries">
                <Button v-for="entry in group.entries" :key="entry.id" class="workspace-sidebar__child" size="sm" intent="action" treatment="transparent" :data-catalog-id="entry.id" :aria-current="active==='components'&&selection===entry.id ? 'page' : undefined" @click="$emit('context','components',entry.id)"><template v-if="entryIcons[entry.id]" #leading-slot><img :src="entryIcons[entry.id]" alt="" class="workspace-navigation-asset"/></template><span>{{entry.label}}</span></Button>
              </div>
            </section>
          </template>
          <template v-else-if="item.id==='themes'">
            <Button class="workspace-sidebar__child" size="sm" intent="action" treatment="transparent" :aria-current="active==='themes'&&selection==='appearance' ? 'page' : undefined" @click="$emit('context','themes','appearance')">Default</Button>
            <template v-if="active==='themes'">
              <Button class="workspace-sidebar__child workspace-catalog-group__heading" size="sm" intent="action" treatment="transparent" :aria-expanded="themeSectionsOpen" @click="themeSectionsOpen=!themeSectionsOpen">
                <template #leading-slot><Icon name="arrow-down" :class="{'is-closed':!themeSectionsOpen}"/></template>More
              </Button>
              <div v-if="themeSectionsOpen" class="workspace-catalog-group__entries">
                <Button v-for="context in contexts.filter(item=>item.id!=='appearance')" :key="context.id" class="workspace-sidebar__child" size="sm" intent="action" treatment="transparent" :aria-current="selection===context.id?'page':undefined" @click="$emit('context','themes',context.id)">{{context.label}}</Button>
              </div>
            </template>
          </template>
          <Button v-else-if="item.id==='icons'" class="workspace-sidebar__child" size="sm" intent="action" treatment="transparent" @click="$emit('context','components','icon')">Icon library</Button>
          <template v-else-if="active===item.id">
            <Button v-for="context in contexts" :key="context.id" class="workspace-sidebar__child" size="sm" intent="action" treatment="transparent" :aria-current="context.id===selection ? 'page' : undefined" @click="$emit('context',item.id,context.id)">{{context.label}}</Button>
          </template>
        </div>
      </section>
    </nav>
    <template #bottom>
      <Button size="sm" intent="action" treatment="transparent" class="workspace-sidebar__collapse" :aria-expanded="!collapsed" :title="collapsed?'Expand navigation':'Collapse navigation'" @click="$emit('update:collapsed',!collapsed)">
        <span aria-hidden="true">{{collapsed?'›':'‹'}}</span><span v-if="!collapsed" class="workspace-sidebar__label">Collapse</span>
      </Button>
    </template>
  </Sidebar>
</template>
<script setup lang="ts">
import {ref,watch} from 'vue';
import {Sidebar,Button,Icon} from '@alma-tokens/ds-vue';
import type {Component} from 'vue';
import type {ContextItem} from './types';
import {catalogEntries,catalogGroups,type CatalogId} from '../../workbench/catalog/entries';
import chevron from '../../../../assets/navigation/workspaceChevron.svg';
import colorPicker from '../../../../assets/navigation/colorPicker.svg';
import field from '../../../../assets/navigation/field.svg';
import input from '../../../../assets/navigation/input.svg';
import inputGroup from '../../../../assets/navigation/inputGroup.svg';
import inputOTP from '../../../../assets/navigation/inputOTP.svg';
import label from '../../../../assets/navigation/label.svg';
import numberInput from '../../../../assets/navigation/numberInput.svg';
import passwordInput from '../../../../assets/navigation/passwordInput.svg';
import questionnaire from '../../../../assets/navigation/questionnaire.svg';
import textarea from '../../../../assets/navigation/textarea.svg';
import WorkspaceSearchButton from './WorkspaceSearchButton.vue';
const props=defineProps<{items:{id:string;label:string;icon:Component;count:number;asset?:string}[];active:string;collapsed:boolean;contexts:ContextItem[];selection?:string}>();
const emit=defineEmits<{'select':[id:string];'context':[section:string,id:string];'search':[];'update:collapsed':[value:boolean]}>();
const expanded=ref<string[]>(['themes','components']);
const themeSectionsOpen=ref(false);
watch([()=>props.active,()=>props.selection],([active,selection])=>{if(active==='themes'&&['composed','opacity','contracts','relationships','extensions','states'].includes(selection??''))themeSectionsOpen.value=true;},{immediate:true});
const entryIcons:Partial<Record<CatalogId,string>>={colorPicker,field,input,inputGroup,inputOTP,label,numberInput,passwordInput,questionnaire,textarea};
const inputIds=new Set<CatalogId>(['colorInput','colorPicker','field','input','inputGroup','inputOTP','label','numberInput','opacityInput','passwordInput','questionnaire','searchField','searchInput','textInput','textarea']);
const navigationGroups=[
  {group:'Inputs',entries:[...inputIds].flatMap(id=>catalogEntries.filter(entry=>entry.id===id))},
  ...catalogGroups.map(({group,entries})=>({group:group==='Forms'?'Form controls':group,entries:entries.filter(entry=>!inputIds.has(entry.id))})),
];
const componentGroups=ref<string[]>(['Inputs']);
watch(()=>props.active,(id,previous)=>{
  if(previous&&previous!==id&&previous!=='themes'&&previous!=='components')expanded.value=expanded.value.filter(item=>item!==previous);
  if(!expanded.value.includes(id))expanded.value.push(id);
},{immediate:true});
watch([()=>props.active,()=>props.selection],([active,selection])=>{
  if(active!=='components')return;
  const group=navigationGroups.find(group=>group.entries.some(entry=>entry.id===selection))?.group;
  if(group&&!componentGroups.value.includes(group))componentGroups.value.push(group);
},{immediate:true});
function activate(id:string){
  if(id==='icons'){if(!expanded.value.includes(id))expanded.value.push(id);emit('context','components','icon');return;}
  if(props.active===id&&!props.collapsed){expanded.value=expanded.value.includes(id)?expanded.value.filter(item=>item!==id):[...expanded.value,id];}
  else{if(!expanded.value.includes(id))expanded.value.push(id);emit('select',id);}
}
function toggleComponentGroup(group:string){componentGroups.value=componentGroups.value.includes(group)?componentGroups.value.filter(item=>item!==group):[...componentGroups.value,group];}
function navigationKeys(event:KeyboardEvent){
  if(!(event.target instanceof HTMLButtonElement)||!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  const buttons=Array.from((event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('.workspace-sidebar__items button'));
  const index=buttons.indexOf(event.target);if(index<0)return;
  event.preventDefault();buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();
}
</script>
