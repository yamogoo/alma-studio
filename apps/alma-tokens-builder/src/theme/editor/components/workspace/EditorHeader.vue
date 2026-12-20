<template>
  <SurfaceHeader class="editor-header" :divider="false">
    <template #title>
      <nav class="workspace-breadcrumb" aria-label="Breadcrumb">
        <button type="button" @click="$emit('home')">Home</button><img :src="chevron" alt="" class="workspace-navigation-asset"/>
        <h1 aria-current="page">{{title}}</h1>
      </nav>
    </template>
    <template v-if="context" #subtitle><Text as="small" variant="code-sm">{{context}}</Text></template>
    <template #actions><slot/></template>
  </SurfaceHeader>
</template>
<script setup lang="ts">
import {SurfaceHeader,Text} from '@alma-tokens/ds-vue';
import chevron from '../../../../assets/navigation/workspaceChevron.svg';
defineProps<{title:string;context?:string}>();
defineEmits<{home:[]}>();
</script>
