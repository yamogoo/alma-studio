<template>
  <Sidebar class="workspace-sidebar" :class="{'is-collapsed':collapsed}" width="var(--shell-sidebar-width)" divider @keydown="navigationKeys">
    <WorkspaceSearchButton v-if="!collapsed" @search="$emit('search')"><template #leading-slot><Search aria-hidden="true"/></template></WorkspaceSearchButton>
    <nav class="workspace-sidebar__items" aria-label="Primary navigation">
      <template v-for="item in items" :key="item.id">
      <section v-if="item.id==='export'" class="workspace-sidebar__group">
        <Button class="workspace-sidebar__section" size="sm" intent="action" treatment="transparent" title="Settings" aria-label="Settings" aria-haspopup="dialog" @click="$emit('select','projectSettings')">
          <template #leading-slot><SettingsIcon/></template><span class="workspace-sidebar__label">Settings</span>
        </Button>
      </section>
      <section class="workspace-sidebar__group">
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
                <Button class="workspace-sidebar__child" size="sm" intent="action" treatment="transparent"
                  :aria-expanded="expandedDefaults.includes(theme.id)" @click="openDefault(theme.id)">
                  <template #leading-slot><ChevronDown aria-hidden="true" :class="{'is-closed':!expandedDefaults.includes(theme.id)}"/></template>default
                </Button>
                <template v-if="expandedDefaults.includes(theme.id)">
                  <div v-for="item in themeExport.uiThemes" :key="item.id" class="workspace-theme-group__row workspace-theme-mode">
                    <Button class="workspace-sidebar__child" size="sm" intent="action" treatment="transparent" :title="item.name"
                      :aria-current="active==='themes'&&activeTheme===theme.id&&activeMode===item.id?'page':undefined"
                      @click="selectTheme(theme.id,'ui/'+item.id)"><span>{{item.name}}</span></Button>
                    <IconButton size="sm" intent="neutral" treatment="transparent" :label="'Duplicate '+item.name+' in '+theme.label"
                      :title="'Duplicate '+item.name" @click="selectTheme(theme.id,'duplicate/'+item.id)"><CopyIcon/></IconButton>
                  </div>
                </template>
                <Button v-for="branch in themeBranches.slice(1)" :key="branch.id" class="workspace-sidebar__child" size="sm" intent="action" treatment="transparent"
                  :aria-current="active==='themes'&&activeTheme===theme.id&&selection===branch.id?'page':undefined"
                  @click="selectTheme(theme.id,branch.id)">{{branch.label}}</Button>
              </div>
            </section>
          </template>
          <template v-else-if="active===item.id">
            <Button v-for="context in contexts" :key="context.id" class="workspace-sidebar__child" size="sm" intent="action" treatment="transparent" :aria-current="context.id===selection ? 'page' : undefined" @click="$emit('context',item.id,context.id)">{{context.label}}</Button>
          </template>
        </div>
      </section>
      </template>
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
import {useWorkspaceTheme} from '../../workspaceTheme';
import {useThemeExport} from '../../themeExport';
import {useThemeBuilderStore} from '../../store';
import {SettingsIcon,Sidebar,Button,Checkbox,CopyIcon,IconButton} from '@alma-tokens/ds-vue';
import type {ContextItem} from './types';
import {editorModes,themeBranches} from '../../workspaceNavigation';
import ChevronRight from 'alma-icons/vue/icons/ArrowRightOutline400';
import ChevronDown from 'alma-icons/vue/icons/ArrowDownOutline400';
import Search from 'alma-icons/vue/icons/SearchOutline400';
import WorkspaceSearchButton from './WorkspaceSearchButton.vue';
const props=defineProps<{items:{id:string;label:string;icon:Component;count:number|{failed:number;unchecked:number}}[];active:string;collapsed:boolean;contexts:ContextItem[];selection?:string}>();
const emit=defineEmits<{'select':[id:string];'context':[section:string,id:string];'search':[];'update:collapsed':[value:boolean]}>();
const expanded=ref<string[]>(['preview','themes']);
const themeExport=useThemeExport(),workspaceTheme=useWorkspaceTheme();
const store=useThemeBuilderStore();
const activeMode=computed(()=>props.selection==='extensions'||props.selection==='modules' ? '' :
 props.selection?.startsWith('ui/') ? props.selection.slice(3) : store.previewMode);
const expandedDefaults=ref([themeExport.activeGroup.id]);
function openDefault(id:string){
 if(expandedDefaults.value.includes(id)&&activeTheme.value===id&&props.active==='themes'&&activeMode.value){
  expandedDefaults.value=expandedDefaults.value.filter(item=>item!==id);
 }else if(!expandedDefaults.value.includes(id))expandedDefaults.value.push(id);
 selectTheme(id,'appearance');
}
const activeTheme=computed(()=>themeExport.activeGroup.id);
const expandedThemes=ref(['alma','alma-frost']);
function toggleTheme(id:string){expandedThemes.value=expandedThemes.value.includes(id)?expandedThemes.value.filter(theme=>theme!==id):[...expandedThemes.value,id];}
let selectionRequest=0;
async function selectTheme(id:string,section:string){
 const request=++selectionRequest;
 const mode=section==='ui/dark'?'dark':section==='ui/light'?'light':store.previewMode;
 await workspaceTheme.selectAppearance(themeExport.groupAppearance(id,mode));
 if(request!==selectionRequest)return;
 emit('context','themes',section);
}
watch([activeTheme,activeMode],([id,mode])=>{
 if(mode && !expandedDefaults.value.includes(id))expandedDefaults.value.push(id);
});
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
