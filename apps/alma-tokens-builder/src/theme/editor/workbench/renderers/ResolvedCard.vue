<template><article class="resolved-card" :style="styles.root"><header v-if="item?.parts?.header || content.header">
    <template v-if="item?.parts?.header">
      <SlotContent v-for="child in item.parts.header" :key="child.id" :slot="child" owner="card" :data-card-child="child.id" />
    </template>
    <slot v-else name="header"><h2 :style="styles.title">{{content.title}}</h2><p :style="styles.description">{{content.description}}</p></slot><slot name="actions"/></header><div class="resolved-card__body" :style="styles.body">
    <template v-if="item?.parts?.content">
      <SlotContent v-for="child in item.parts.content" :key="child.id" :slot="child" owner="card" :data-card-child="child.id" />
    </template>
    <slot v-else>{{content.body}}</slot></div><footer v-if="item?.parts?.footer || content.showFooter" :style="styles.footer">
    <template v-if="item?.parts?.footer">
      <SlotContent v-for="child in item.parts.footer" :key="child.id" :slot="child" owner="card" :data-card-child="child.id" />
    </template>
    <slot v-else name="footer">{{content.footer}}</slot></footer></article></template>
<script setup lang="ts">
import SlotContent from '../product/SlotContent.vue';
import type { Composition } from '../product/brand';
import type {CSSProperties} from 'vue';import type {SpecimenContent} from '../specifications';defineProps<{item?: Composition;styles:Record<string,CSSProperties>;content:SpecimenContent}>();</script>
