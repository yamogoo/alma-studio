<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  AccordionContent, AccordionItem, AccordionTrigger, AlmaBrand, Avatar, Badge, Button, Checkbox, Icon, IconButton, Image, LabeledCheckbox, Link,
  MainMenuItem, RadioButton, Spinner, Switch, Tab, Text, Toggle,
} from '@alma-tokens/ds-vue';
import ProductCard from './ProductCard.vue';
import CatalogExample from '../catalog/CatalogExample.vue';
import { kitProps, useSizingAttrs } from './contentSizing';
import { buttonNeedsContainer, slotIcons, slotList, type SlotComponent } from './brand';

const props = defineProps<{ slot: SlotComponent; owner: string; fieldLabel?: string }>();
const sizing = useSizingAttrs(() => props.slot.component, () => props.slot.props);
const bindings = computed(() => ({ ...kitProps(props.slot.props), ...sizing.value }));
const pressed = ref(false);
</script>

<template>
  <span v-if="slot.outlet" class="kit-outlet" :data-outlet="slot.name">
    <SlotContent v-for="child in slotList(slot.slots?.default)" :key="child.id ?? ''" :slot="child"
      :owner="owner" data-product-slot="default" :data-slot-item="child.id" />
    <span v-if="!slot.slots?.default" class="empty-outlet">{{ slot.name }}</span>
  </span>
  <ProductCard v-else-if="slot.component === 'card'" :item="slot" v-bind="sizing" />
  <AlmaBrand v-else-if="slot.component === 'almaBrand'" v-bind="bindings" :decorative="owner === 'button' && $attrs['data-product-slot'] !== 'default'" />
  <Image v-else-if="slot.component === 'image'" v-bind="bindings" :src="slot.image?.src" :alt="slot.image?.alt" />
  <Button v-else-if="slot.component === 'button'" v-bind="bindings" :as="buttonNeedsContainer(slot.slots) ? 'div' : 'button'">
    <template v-if="slot.slots?.leading" #leading-slot>
      <SlotContent v-for="child in slotList(slot.slots.leading)" :key="child.id ?? ''" :slot="child"
        owner="button" data-product-slot="leading" :data-slot-item="child.id" />
    </template>
    <template v-if="slot.slots?.default">
      <SlotContent v-for="child in slotList(slot.slots.default)" :key="child.id ?? ''" :slot="child"
        owner="button" data-product-slot="default" :data-slot-item="child.id" />
    </template>
    <template v-else>{{ slot.name }}</template>
    <template v-if="slot.slots?.trailing" #trailing-slot>
      <SlotContent v-for="child in slotList(slot.slots.trailing)" :key="child.id ?? ''" :slot="child"
        owner="button" data-product-slot="trailing" :data-slot-item="child.id" />
    </template>
  </Button>
  <CatalogExample v-else-if="slot.slots || owner === 'field' && slot.component === 'input'" :class="{ 'slot-example': owner !== 'field' }"
    :id="slot.component" :variant="slot.props" :assignments="slot.slots" :label="slot.name" :field-label="fieldLabel" />
  <Icon v-else-if="slot.component === 'icon'" :name="slotIcons.find(name => name === slot.name)" class="slot-icon" :data-own-icon-size="slot.props.size != null || undefined"
    v-bind="bindings" />
  <IconButton v-else-if="slot.component === 'iconButton'" v-bind="bindings" name="check" :label="slot.name" />
  <Link v-else-if="slot.component === 'link'" v-bind="bindings" href="#preview" @click.prevent>{{ slot.name }}</Link>
  <label v-else-if="slot.component === 'checkbox'" class="example-row" v-bind="sizing">
    <Checkbox v-bind="kitProps(slot.props)" v-model="pressed" />{{ slot.name }}
  </label>
  <LabeledCheckbox v-else-if="slot.component === 'labeledCheckbox'" v-bind="bindings" v-model="pressed" :label="slot.name" />
  <Switch v-else-if="slot.component === 'switch'" v-bind="bindings" v-model="pressed" :label="slot.name" />
  <Toggle v-else-if="slot.component === 'toggle'" v-model="pressed" v-bind="bindings">{{ slot.name }}</Toggle>
  <Text v-else-if="slot.component === 'text'" class="slot-text" :data-own-typography="slot.props.variant != null || undefined" v-bind="bindings">{{ slot.name }}</Text>
  <Badge v-else-if="slot.component === 'badge'" v-bind="bindings">{{ slot.name }}</Badge>
  <Avatar v-else-if="slot.component === 'avatar'" v-bind="bindings" :label="slot.name" :initials="slot.name.slice(0, 2)" />
  <Spinner v-else-if="slot.component === 'spinner'" v-bind="bindings" :label="slot.name" />
  <RadioButton v-else-if="owner === 'radioGroup' && slot.component === 'radioButton'" v-bind="bindings" :value="slot.id ?? 'css'" :label="slot.name" />
  <Tab v-else-if="owner === 'tabs' && slot.component === 'tab'" v-bind="bindings" :value="slot.id ?? 'overview'">{{ slot.name }}</Tab>
  <MainMenuItem v-else-if="owner === 'mainMenu' && slot.component === 'mainMenuItem'" v-bind="bindings" :label="slot.name" />
  <AccordionItem v-else-if="owner === 'accordion' && slot.component === 'accordionItem'" v-bind="bindings" :value="slot.id ?? 'details'">
    <AccordionTrigger>{{ slot.name }}</AccordionTrigger><AccordionContent>Collection details</AccordionContent>
  </AccordionItem>
  <CatalogExample v-else class="slot-example" :id="slot.component" :variant="slot.props" :label="slot.name" />
</template>

<style scoped>
.kit-outlet { display: inline-flex; align-items: center; gap: inherit; }
.empty-outlet { padding: 2px 6px; font-size: 12px; line-height: 1.2; border: 1px dashed currentColor; border-radius: 4px; }
.slot-text { white-space: pre-wrap; }
.slot-icon { color: inherit; }
.slot-example { width: max-content; max-width: 100%; min-width: 0; }
</style>
