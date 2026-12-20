<script setup lang="ts">
import { computed } from 'vue'
import { DatePicker } from '@ark-ui/vue/date-picker'
import CalendarGrid from './CalendarGrid.vue'
import { parseCalendarDate, parseCalendarDates, type CalendarSelection } from './calendarDates'
const props = withDefaults(defineProps<{ label: string; locale?: string; min?: string; max?: string; selection?: CalendarSelection; disabled?: boolean; previousLabel?: string; nextLabel?: string }>(), { selection: 'single' })
const model = defineModel<string[]>({ default: () => [] })
const dates = computed(() => parseCalendarDates(model.value))
</script>

<template>
  <DatePicker.Root
    inline role="group" :aria-label="label" :model-value="dates" :min="parseCalendarDate(props.min)" :max="parseCalendarDate(props.max)"
    :locale="locale" :selection-mode="selection" :disabled="disabled" @value-change="model = $event.value.map(date => date.toString())"
  >
    <CalendarGrid :previous-label="previousLabel" :next-label="nextLabel" />
  </DatePicker.Root>
</template>
