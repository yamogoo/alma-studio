import { defineComponent, provide, type InjectionKey, type PropType } from 'vue'

type Side = 'leading' | 'trailing'
export const controlSide: InjectionKey<Side> = Symbol('ItemControl side')

// Named slots own the logical side. A standalone control uses its own prop.
// This provider introduces no layout element or additional interactive host.
export const ControlOutlet = defineComponent({
  props: { side: { type: String as PropType<Side>, required: true } },
  setup(props, { slots }) {
    provide(controlSide, props.side)
    return () => slots.default?.()
  },
})
