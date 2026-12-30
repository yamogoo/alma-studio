import { Collapsible } from '@ark-ui/vue/collapsible'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { defineComponent, h, mergeProps, type PropType } from 'vue'
import type { TraceStep } from './Trace.vue'

const part = (name: string) => ({ class: dsPrefix + '-' + name, 'data-slot': name })

export const TraceCollapsible = defineComponent({
  name: 'TraceCollapsible',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h(Collapsible.Root, mergeProps(part('trace-collapsible'), attrs), slots)
  },
})

export const TraceCollapsibleTrigger = defineComponent({
  name: 'TraceCollapsibleTrigger',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h(Collapsible.Trigger, mergeProps(part('trace-collapsible-trigger'), attrs), slots)
  },
})

export const TraceCollapsibleContent = defineComponent({
  name: 'TraceCollapsibleContent',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h(Collapsible.Content, mergeProps(part('trace-collapsible-content'), attrs), {
      default: () => h('div', part('trace-collapsible-content-inner'), slots.default?.()),
    })
  },
})

export const TraceLine = defineComponent({
  name: 'TraceLine',
  props: { status: String as PropType<TraceStep['status']> },
  setup(props, { slots }) {
    return () => h('span', { ...part('trace-line'), 'data-status': props.status }, slots.default?.())
  },
})

function traceText(name: string, slot: string) {
  return defineComponent({
    name,
    setup(_, { slots }) {
      return () => h('span', part(slot), slots.default?.())
    },
  })
}

export const TraceIcon = traceText('TraceIcon', 'trace-icon')
export const TraceTitle = traceText('TraceTitle', 'trace-title')
export const TraceDescription = traceText('TraceDescription', 'trace-description')
