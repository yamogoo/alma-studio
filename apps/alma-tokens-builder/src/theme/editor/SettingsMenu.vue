<template>
  <Dialog :open="modelValue" title="Alma Token Framework settings" content-class="workspace-settings" @update:open="emit('update:modelValue',$event)">
    <List layout="content" width-mode="container" spacing-top="lg" spacing-bottom="lg">
      <ListItem divider orientation="horizontal" justify-content="space-between">
        <LabeledCheckbox :model-value="previewOpen" size="sm" label="Show live preview" @update:model-value="emit('update:previewOpen',$event)"/>
        <InfoButton size="sm" tooltip-size="sm" label="About live preview"><template #content>Shows the generated platform theme, foundations and typography while editing.</template></InfoButton>
      </ListItem>
      <ListItem v-if="!store.projectName" divider orientation="horizontal" justify-content="space-between">
        <LabeledCheckbox v-model="store.config.settings!.persistLocalConfig" size="sm" label="Save draft on this device"/>
        <InfoButton size="sm" tooltip-size="sm" label="About project configuration"><template #content>Saves the editable project in this browser. Export a project file to move it to another device.</template></InfoButton>
      </ListItem>
      <ListItem divider orientation="horizontal" justify-content="space-between">
        <LabeledCheckbox v-model="store.config.settings!.includeSemanticAxis" size="sm" label="Include axis names in token paths"/>
        <InfoButton size="sm" tooltip-size="sm" label="About explicit axes"><template #content>Generate self-describing paths such as control.size.md.height instead of control.md.height. Semantic identity and values stay unchanged.</template></InfoButton>
      </ListItem>
      <ListItem v-for="issue in store.issues.filter(issue=>issue.message.includes('paths would collide'))" :key="issue.id"><Text>{{issue.message}}</Text></ListItem>
      <ListItem>
        <Field label="Interface theme"><ThemePicker v-model="themeModeModel" size="sm"/></Field>
      </ListItem>
    </List>
    <ListItem orientation="horizontal" :spacing-top="false"><MetaInfo align-vertical="center" message="Misha Grebennikov" version="0.1.0"/></ListItem>
  </Dialog>
</template>

<script setup lang="ts">
import{computed}from"vue";
import type{ThemeMode}from"@alma-tokens/ds-vue";
import{Text,Dialog,Field,InfoButton,LabeledCheckbox,List,ListItem,MetaInfo,ThemePicker,useTheme}from"@alma-tokens/ds-vue";
import{useThemeBuilderStore}from"./store";
defineProps<{modelValue:boolean;previewOpen:boolean}>();
const emit=defineEmits<{(event:"update:modelValue",value:boolean):void;(event:"update:previewOpen",value:boolean):void}>(),store=useThemeBuilderStore(),{themeMode,setThemeMode}=useTheme({defaultThemeMode:"system"});
const themeModeModel=computed<ThemeMode>({get:()=>themeMode.value,set:value=>setThemeMode(value)});
const close=()=>emit("update:modelValue",false);
</script>
