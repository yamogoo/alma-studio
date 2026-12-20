<template>
  <Section as="header" layout="content" spacing-x="none" class="workspace-header">
    <button type="button" class="workspace-header__identity" aria-label="Alma Tokens home" @click="$emit('home')">
      <span class="workspace-brand-mark" aria-hidden="true"><img :src="logo" alt=""/></span>
      <span class="workspace-brand-name"><span>Alma</span> Tokens</span>
    </button>
    <div class="workspace-header__actions"><slot/></div>
  </Section>
</template>
<script setup lang="ts">
import {Section} from '@alma-tokens/ds-vue';
import logo from '../../../../assets/almaLogo.svg';
defineEmits<{home:[]}>();
</script>
