<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Button from '../../actions/button/Button.vue'
withDefaults(defineProps<{label?:string;active?:boolean;disabled?:boolean;isLabelShown?:boolean}>(),{isLabelShown:true})
</script>
<template><Button :class="`${dsPrefix}-main-menu__item`" intent="action" :treatment="active?'subtle':'transparent'" size="md" :pressed="active" :disabled="disabled" :aria-current="active?'page':undefined"><template v-if="$slots['leading-slot']" #leading-slot><slot name="leading-slot"/></template><slot v-if="isLabelShown">{{label}}</slot></Button></template>
