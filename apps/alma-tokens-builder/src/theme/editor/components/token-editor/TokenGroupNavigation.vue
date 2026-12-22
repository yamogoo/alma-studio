<template>
  <nav class="token-group-navigation" aria-label="Token groups">
    <header class="token-group-collection">
      <span>{{collection}}</span><span>{{total}}</span>
    </header>
    <div class="token-group-heading">
      <h2>Groups</h2>
      <IconButton size="xs" intent="action" treatment="transparent" :label="allExpanded?'Collapse groups':'Expand groups'" @click="allExpanded?expanded.clear():expandAll()"><ExpandAllIcon/></IconButton>
    </div>
    <div class="token-group-list" @keydown="navigationKeys">
      <Button size="sm" intent="action" treatment="transparent" class="token-group-all" :aria-current="!selection?'page':undefined" @click="selection=''">
        <span>All</span><span class="token-group-count">{{total}}</span>
      </Button>
      <div v-for="line in visibleGroups" :key="line.node.id" class="token-group-line" :class="{'is-selected':selection===line.node.id}" :style="{'--group-depth':Math.min(line.depth,6)}">
        <IconButton v-if="line.hasGroups" size="xs" intent="action" treatment="transparent" class="token-group-toggle" :label="`${expanded.has(line.node.id)?'Collapse':'Expand'} ${line.node.id}`" :aria-expanded="expanded.has(line.node.id)" @click="toggle(line.node.id)">
          <Icon name="arrow-down" :size="10" :class="{'is-closed':!expanded.has(line.node.id)}"/>
        </IconButton>
        <span v-else class="token-group-spacer" aria-hidden="true"/>
        <Button size="sm" intent="action" treatment="transparent" class="token-group-label" :aria-current="selection===line.node.id?'page':undefined" :title="line.node.id" @click="select(line.node.id)">
          <span class="token-group-name">{{line.node.label}}</span><span class="token-group-count">{{line.count}}</span>
        </Button>
      </div>
    </div>
  </nav>
</template>
<script setup lang="ts" generic="T">
import {computed,reactive,watch} from 'vue';
import {Button,IconButton,Icon,ExpandAllIcon} from '@alma-tokens/ds-vue';
import type {AxisNode} from '../../axisTree';
const props=defineProps<{nodes:AxisNode<T>[];collection:string}>();
const selection=defineModel<string>({required:true});
const expanded=reactive(new Set<string>());
const groups=computed(()=>{
  const entries:{node:AxisNode<T>;depth:number;count:number;hasGroups:boolean}[]=[];
  function visit(node:AxisNode<T>,depth:number):number{
    const entry={node,depth,count:node.token===undefined?0:1,hasGroups:node.children.some(child=>child.children.length>0)};
    if(node.children.length)entries.push(entry);
    for(const child of node.children)entry.count+=visit(child,depth+1);
    return entry.count;
  }
  const total=props.nodes.reduce((count,node)=>count+visit(node,0),0);
  return {entries,total};
});
const total=computed(()=>groups.value.total);
const visibleGroups=computed(()=>groups.value.entries.filter(({node})=>{
  const parts=node.id.split('/');
  return parts.slice(0,-1).every((_,index)=>expanded.has(parts.slice(0,index+1).join('/')));
}));
const allExpanded=computed(()=>groups.value.entries.filter(entry=>entry.hasGroups).every(entry=>expanded.has(entry.node.id)));
function toggle(path:string){if(expanded.has(path))expanded.delete(path);else expanded.add(path);}
function expandAll(){for(const entry of groups.value.entries)if(entry.hasGroups)expanded.add(entry.node.id);}
function select(path:string){selection.value=path;expanded.add(path);}
watch(()=>[props.nodes,selection.value]as const,([nodes,path])=>{
  for(const root of nodes)expanded.add(root.id);
  if(!path)return;
  const parts=path.split('/');
  for(let index=1;index<=parts.length;index++)expanded.add(parts.slice(0,index).join('/'));
},{immediate:true});
function navigationKeys(event:KeyboardEvent){
  if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  const buttons=Array.from((event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('.token-group-all,.token-group-label'));
  const index=buttons.indexOf(event.target as HTMLButtonElement);
  if(index<0)return;
  event.preventDefault();
  buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,index+(event.key==='ArrowDown'?1:-1)))]?.focus();
}
</script>
<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
.token-group-navigation {
  min-width: 0;
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 208px);
  padding: 20px 12px 8px 0;
  border-inline-end: 1px solid var(--workspace-border);
  color: var(--workspace-text);
  background: var(--workspace-bg);
}
.token-group-collection {
  display: flex; justify-content: space-between; gap: 8px;
  padding: 8px 12px 16px; font-size: var(--shell-font-size); font-weight: 500;
  border-bottom: 1px solid var(--workspace-border);
  span:last-child { color: var(--workspace-muted); font-weight: 400; }
}
.token-group-heading {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 12px 8px 8px 12px;
  h2 { margin: 0; font-size: var(--shell-font-size); font-weight: 500; text-transform: uppercase; letter-spacing: .06em; }
}
.token-group-list { overflow: auto; min-height: 0; scrollbar-width: thin; }
.token-group-line {
  display: flex; align-items: center; gap: 2px;
  min-width: 0; padding-inline-start: calc(var(--group-depth) * 10px); border-radius: 8px;
  &:hover, &.is-selected { background: var(--workspace-hover); }
  &.is-selected { box-shadow: inset 2px 0 var(--workspace-text); }
}
.token-group-toggle, .token-group-spacer { flex: 0 0 20px; width: 20px; min-width: 20px; height: var(--shell-height); }
.token-group-toggle { box-shadow: none; color: var(--workspace-muted); }
.is-closed { transform: rotate(-90deg); }
.token-group-all, .token-group-label {
  display: flex; flex: 1; justify-content: flex-start; min-width: 0; width: 100%; height: var(--shell-height); min-height: var(--shell-height);
  padding: 4px 8px; font: inherit; font-size: var(--shell-font-size); color: var(--workspace-text); box-shadow: none; border-radius: 8px;
  :deep(.#{$prefix}-button__label) { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-width: 0; }
}
.token-group-all[aria-current='page'] { background: var(--workspace-hover); box-shadow: inset 2px 0 var(--workspace-text); }
.token-group-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.token-group-count { flex: none; font-size: var(--shell-font-size); color: var(--workspace-muted); font-variant-numeric: tabular-nums; }
@container editor (max-width: 570px) {
  .token-group-navigation { position: static; max-height: 220px; border-inline-end: 0; border-bottom: 1px solid var(--workspace-border); padding: 0 0 12px; }
}
</style>
