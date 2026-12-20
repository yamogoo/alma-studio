<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import {Switch} from '@ark-ui/vue/switch'
const model=defineModel<boolean>({default:false})
defineProps<{label:string;disabled?:boolean}>()
</script>
<template><Switch.Root v-model:checked="model" :disabled="disabled" :class="`${dsPrefix}-switch`"><Switch.Control :class="`${dsPrefix}-switch__control`"><Switch.Thumb :class="`${dsPrefix}-switch__thumb`"/></Switch.Control><Switch.Label>{{label}}</Switch.Label><Switch.HiddenInput role="switch" :aria-checked="model"/></Switch.Root></template>
