import { parseDate } from '@ark-ui/vue/date-picker'

export type CalendarSelection = 'single' | 'multiple' | 'range'

export function parseCalendarDate(value?: string) {
  if (!value) return undefined
  try {
    return parseDate(value)
  } catch {
    return undefined
  }
}

export function parseCalendarDates(values: readonly string[]) {
  return values.flatMap((value) => {
    const date = parseCalendarDate(value)
    return date ? [date] : []
  })
}
