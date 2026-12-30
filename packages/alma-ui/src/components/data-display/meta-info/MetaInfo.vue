<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
defineProps<{message?:string;version?:string}>()</script>
<template><ark.small :class="`${dsPrefix}-meta-info`">{{message}}<span v-if="version"> · {{version}}</span><slot/></ark.small></template>
