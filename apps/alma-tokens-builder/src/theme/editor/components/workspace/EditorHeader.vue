<template>
  <SurfaceHeader class="editor-header" :class="{'has-trail':trail?.length}" :divider="false">
    <template #title>
      <nav class="workspace-breadcrumb" aria-label="Breadcrumb">
        <button type="button" @click="$emit('home')">Home</button>
        <span v-if="trail?.length" class="workspace-navigation-asset breadcrumb-chevron" aria-hidden="true"/>
        <img v-else :src="chevron" alt="" class="workspace-navigation-asset"/>
        <h1 :aria-current="trail?.length ? undefined : 'page'">{{title}}</h1>
        <template v-for="crumb in trail" :key="crumb.label">
          <span class="workspace-navigation-asset breadcrumb-chevron" aria-hidden="true"/>
          <Menu :items="crumb.items" :selected-value="crumb.value" :label="crumb.label" size="sm" align="start"
            @select="crumb.select(String($event.value))">
            <template #trigger>
              <button type="button" :aria-current="crumb===trail?.at(-1)?'page':undefined">
                {{crumb.items.find(item=>item.value===crumb.value)?.label}}
              </button>
            </template>
          </Menu>
        </template>
      </nav>
    </template>
    <template v-if="context" #subtitle><Text as="small" variant="code-sm">{{context}}</Text></template>
    <template #actions><slot/></template>
  </SurfaceHeader>
</template>
<script setup lang="ts">
import type {BreadcrumbMenu} from './types';
import {Menu,SurfaceHeader,Text} from '@alma-tokens/ds-vue';
import chevron from '../../../../assets/navigation/workspaceChevron.svg';
defineProps<{title:string;context?:string;trail?:BreadcrumbMenu[]}>();
defineEmits<{home:[]}>();
</script>
