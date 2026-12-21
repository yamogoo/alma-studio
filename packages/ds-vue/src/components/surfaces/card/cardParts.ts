import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { defineComponent, h } from 'vue'

function cardPart(name: string, slot: string) {
  return defineComponent({
    name,
    setup(_, { slots }) {
      return () => h('div', { class: dsPrefix + '-' + slot, 'data-slot': slot }, slots.default?.())
    },
  })
}

export const CardHeader = cardPart('CardHeader', 'card-header')
export const CardTitle = cardPart('CardTitle', 'card-title')
export const CardDescription = cardPart('CardDescription', 'card-description')
export const CardAction = cardPart('CardAction', 'card-action')
export const CardContent = cardPart('CardContent', 'card-content')
export const CardFooter = cardPart('CardFooter', 'card-footer')
