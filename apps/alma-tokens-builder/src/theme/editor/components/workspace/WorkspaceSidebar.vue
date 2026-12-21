<template>
  <Sidebar class="workspace-sidebar" :class="{'is-collapsed':collapsed}" :width="collapsed ? 52 : 260" divider @keydown="navigationKeys">
    <WorkspaceSearchButton v-if="!collapsed" @search="$emit('search')"><template #leading-slot><Search aria-hidden="true"/></template></WorkspaceSearchButton>
    <nav class="workspace-sidebar__items" aria-label="Primary navigation">
      <section v-for="item in items" :key="item.id" class="workspace-sidebar__group">
        <Button class="workspace-sidebar__section" size="sm" intent="action" treatment="transparent" :title="item.label" :aria-label="item.label" :aria-description="typeof item.count==='number' ? undefined : `${item.count.failed} failed, ${item.count.unchecked} not checked`" :aria-current="active===item.id ? 'page' : undefined" :aria-expanded="!collapsed ? expanded.includes(item.id) : undefined" @click="activate(item.id)">
          <template #leading-slot><component :is="item.icon" aria-hidden="true"/></template>
          <span class="workspace-sidebar__label">{{item.label}}</span>
          <span v-if="!collapsed" class="workspace-sidebar__count">
            <template v-if="typeof item.count==='number'">{{item.count}}</template>
            <template v-else>
              <span v-if="item.count.failed" class="workspace-sidebar__error" title="Failed contrast checks">{{item.count.failed}}</span>
              <span v-if="item.count.unchecked" class="workspace-sidebar__warning" title="Contrast checks not performed">{{item.count.unchecked}}</span>
            </template>
          </span>
          <template v-if="!collapsed" #trailing-slot><ChevronRight aria-hidden="true" class="workspace-chevron" :class="{'is-open':expanded.includes(item.id)}"/></template>
        </Button>
        <div v-if="!collapsed && expanded.includes(item.id)" class="workspace-sidebar__children">
          <template v-if="item.id==='preview'">
            <Button v-for="mode in editorModes" :key="mode.id" class="workspace-sidebar__child" size="sm" intent="action" treatment="transparent"
              :aria-label="'Editor / ' + mode.label"
              :aria-current="active==='preview' && selection?.split('/')[0]===mode.id ? 'page' : undefined"
              @click="$emit('context','preview',mode.id)">{{ mode.label }}</Button>
          </template>
          <template v-else-if="item.id==='themes'">
            <section v-for="theme in themeExport.groups" :key="theme.id" class="workspace-catalog-group workspace-theme-group">
              <div class="workspace-theme-group__row">
                <Button class="workspace-sidebar__child workspace-catalog-group__heading workspace-theme-group__heading" size="sm" intent="action" treatment="transparent" :aria-expanded="expandedThemes.includes(theme.id)" @click="toggleTheme(theme.id)">
                  <template #leading-slot><ChevronDown aria-hidden="true" :class="{'is-closed':!expandedThemes.includes(theme.id)}"/></template>{{theme.label}}
                </Button>
                <label class="workspace-theme-group__export" :title="themeExport.locked(theme.id)?'Keep at least one theme for export':'Include '+theme.label+' in exports'">
                  <Checkbox :aria-label="'Export '+theme.label" :model-value="themeExport.checked(theme.id)" :disabled="themeExport.locked(theme.id)" @update:model-value="themeExport.toggle(theme.id,$event)"/>
                </label>
              </div>
              <div v-if="expandedThemes.includes(theme.id)" class="workspace-theme-group__entries">
                <Button v-for="context in themeBranches" :key="context.id" class="workspace-sidebar__child" size="sm" intent="action" treatment="transparent" :aria-current="active==='themes'&&activeTheme===theme.id&&(selection==='materials'||selection==='extensions'||selection==='gradients'?selection:'appearance')===context.id?'page':undefined" @click="selectTheme(theme.modes,context.id)">{{context.label}}</Button>
              </div>
            </section>
          </template>
          <template v-else-if="active===item.id">
            <Button v-for="context in contexts" :key="context.id" class="workspace-sidebar__child" size="sm" intent="action" treatment="transparent" :aria-current="context.id===selection ? 'page' : undefined" @click="$emit('context',item.id,context.id)">{{context.label}}</Button>
          </template>
        </div>
      </section>
    </nav>
    <template #bottom>
      <Button size="sm" intent="action" treatment="transparent" class="workspace-sidebar__collapse" :aria-expanded="!collapsed" :title="collapsed?'Expand navigation':'Collapse navigation'" :aria-label="collapsed?'Expand navigation':'Collapse navigation'" @click="$emit('update:collapsed',!collapsed)">
        <template #leading-slot><ChevronRight aria-hidden="true" :class="{'workspace-collapse-chevron':!collapsed}"/></template><span v-if="!collapsed" class="workspace-sidebar__label">Collapse</span>
      </Button>
    </template>
  </Sidebar>
</template>
<script setup lang="ts">
import {computed,ref,watch,type Component} from 'vue';
import {useThemeBuilderStore} from '../../store';
import {useThemeExport} from '../../themeExport';
import {Sidebar,Button,Checkbox} from '@alma-tokens/ds-vue';
import type {ContextItem} from './types';
import {editorModes,themeBranches} from '../../workspaceNavigation';
import ChevronRight from 'alma-icons/vue/icons/ArrowRightOutline400';
import ChevronDown from 'alma-icons/vue/icons/ArrowDownOutline400';
import Search from 'alma-icons/vue/icons/SearchOutline400';
import WorkspaceSearchButton from './WorkspaceSearchButton.vue';
const props=defineProps<{items:{id:string;label:string;icon:Component;count:number|{failed:number;unchecked:number}}[];active:string;collapsed:boolean;contexts:ContextItem[];selection?:string}>();
const emit=defineEmits<{'select':[id:string];'context':[section:string,id:string];'search':[];'update:collapsed':[value:boolean]}>();
const expanded=ref<string[]>(['preview','themes']);
const store=useThemeBuilderStore();
const themeExport=useThemeExport();
const activeTheme=computed(()=>themeExport.activeGroup.id);
const expandedThemes=ref(['alma','alma-frost']);
function toggleTheme(id:string){expandedThemes.value=expandedThemes.value.includes(id)?expandedThemes.value.filter(theme=>theme!==id):[...expandedThemes.value,id];}
function selectTheme(modes:string[],section:string){
 store.previewAppearance=modes.find(id=>store.config.axes!.appearance[id]?.colorMode===store.previewMode)??modes[0];
 emit('context','themes',section);
}
watch([()=>props.active,activeTheme],([active,theme])=>{if(active==='themes'&&!expandedThemes.value.includes(theme))expandedThemes.value.push(theme);},{immediate:true});
watch(()=>props.active,(id,previous)=>{
  if(previous&&previous!==id&&previous!=='themes'&&previous!=='preview')expanded.value=expanded.value.filter(item=>item!==previous);
  if(id==='colors')return;
  if(!expanded.value.includes(id))expanded.value.push(id);
},{immediate:true});
function activate(id:string){
  if(props.active===id&&!props.collapsed){expanded.value=expanded.value.includes(id)?expanded.value.filter(item=>item!==id):[...expanded.value,id];}
  else{if(id!=='colors'&&!expanded.value.includes(id))expanded.value.push(id);emit('select',id);}
}
function navigationKeys(event:KeyboardEvent){
  if(!(event.target instanceof HTMLButtonElement)||!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  const buttons=Array.from((event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('.workspace-sidebar__items button'));
  const index=buttons.indexOf(event.target);if(index<0)return;
  event.preventDefault();buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();
}
</script>
