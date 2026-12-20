<template><Section as="div" layout="content" spacing-x="none" spacing-y="none" :class="`${dsPrefix}-shell`"><slot name="header"/><div :class="`${dsPrefix}-shell__workspace`"><slot/></div><slot name="status"/><slot name="overlays"/></Section></template>
<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/ds-vue'
import{Section}from '@alma-tokens/ds-vue';</script>
