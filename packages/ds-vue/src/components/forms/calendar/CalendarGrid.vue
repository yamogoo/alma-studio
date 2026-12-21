<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { DatePicker } from '@ark-ui/vue/date-picker'
import IconButton from '../../actions/icon-button/IconButton.vue'
import Text from '../../data-display/text/Text.vue'
import ArrowBackIcon from '../../../icons/glyphs/ArrowBackIcon.vue'

withDefaults(defineProps<{ previousLabel?: string; nextLabel?: string }>(), { previousLabel: 'Previous month', nextLabel: 'Next month' })
</script>

<template>
  <DatePicker.Context v-slot="api">
    <DatePicker.View view="day" :class="`${dsPrefix}-calendar`">
      <DatePicker.ViewControl :class="`${dsPrefix}-calendar__heading`">
        <DatePicker.PrevTrigger as-child><IconButton size="sm" :label="previousLabel"><ArrowBackIcon aria-hidden="true" /></IconButton></DatePicker.PrevTrigger>
        <Text variant="label-md" role="status">{{ api.visibleRangeText.formatted }}</Text>
        <DatePicker.NextTrigger as-child><IconButton size="sm" name="arrow-right" :label="nextLabel" /></DatePicker.NextTrigger>
      </DatePicker.ViewControl>
      <DatePicker.Table>
        <DatePicker.TableHead>
          <DatePicker.TableRow>
            <DatePicker.TableHeader v-for="day in api.weekDays" :key="day.long" :aria-label="day.long">{{ day.short }}</DatePicker.TableHeader>
          </DatePicker.TableRow>
        </DatePicker.TableHead>
        <DatePicker.TableBody>
          <DatePicker.TableRow v-for="week in api.weeks" :key="week[0].toString()">
            <DatePicker.TableCell v-for="day in week" :key="day.toString()" :value="day">
              <DatePicker.TableCellTrigger :class="`${dsPrefix}-calendar__day`">{{ day.day }}</DatePicker.TableCellTrigger>
            </DatePicker.TableCell>
          </DatePicker.TableRow>
        </DatePicker.TableBody>
      </DatePicker.Table>
    </DatePicker.View>
  </DatePicker.Context>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-calendar { inline-size: max-content; background: var(--#{$prefix}-color-canvas-bg); border: var(--#{$prefix}-sizing-strokewidth-2) solid var(--#{$prefix}-color-panel-border); padding: var(--#{$prefix}-sizing-spacing-6); border-radius: var(--#{$prefix}-sizing-radius-control); }
.#{$prefix}-calendar__heading { display: flex; align-items: center; justify-content: space-between; }
.#{$prefix}-calendar th { color: var(--#{$prefix}-color-text-secondary-fg); font-size: var(--#{$prefix}-typography-caption-md-fontsize); font-weight: var(--#{$prefix}-typography-caption-md-fontweight); }
.#{$prefix}-calendar__day {
  display: grid;
  place-items: center;
  inline-size: var(--#{$prefix}-sizing-archetype-control-sm-height);
  aspect-ratio: 1;
  border: 0;
  border-radius: var(--#{$prefix}-sizing-radius-2);
  cursor: pointer;
}
.#{$prefix}-calendar__day[data-outside-range], .#{$prefix}-calendar__day[data-disabled] { color: var(--#{$prefix}-color-text-disabled-fg); }
.#{$prefix}-calendar__day[data-disabled] { cursor: not-allowed; }
.#{$prefix}-calendar__day[data-today] { box-shadow: inset 0 0 0 var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) var(--#{$prefix}-color-separator-strong-border); }
.#{$prefix}-calendar__day:is(:hover, [data-in-range]):not([data-disabled]) { background: var(--#{$prefix}-color-control-secondary-bg); }
.#{$prefix}-calendar__day[data-selected] { background: var(--#{$prefix}-color-control-primary-bg); color: var(--#{$prefix}-color-control-primary-fg); }
</style>
