<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
defineProps<{title?: string; description?: string}>()</script>
<template><ark.header :class="`${dsPrefix}-section-header`"><div :class="`${dsPrefix}-section-header__title`"><slot name="leading"/><slot name="title"><h3 v-if="title">{{title}}</h3></slot><slot/><slot name="subtitle"><p v-if="description">{{description}}</p></slot></div><div v-if="$slots.actions" :class="`${dsPrefix}-inline`"><slot name="actions"/></div></ark.header></template>
