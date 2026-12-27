<script setup lang="ts">
import type {RouterDefinition} from '@alma-tokens/compiler/editor/workbench/product/contracts/navigation'
import {provideRouter} from './router'
const props=defineProps<{definition:RouterDefinition}>()
const {state,dispatch}=provideRouter(()=>props.definition)
defineExpose({state,dispatch})
</script>
<template><slot :state="state" :dispatch="dispatch"/></template>
