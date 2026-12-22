<script lang="ts">
import { defineComponent, h, useId, type Component, type PropType, type VNodeChild } from 'vue'
import { recipeParts, type CompositionRecipe } from '@alma-tokens/tokens/compositions'
import Button from '../../actions/button/Button.vue'
import AlmaBrand from '../../data-display/alma-brand/AlmaBrand.vue'
import Link from '../../data-display/link/Link.vue'
import Text from '../../data-display/text/Text.vue'
import Label from '../../forms/label/Label.vue'
import Input from '../../forms/input/Input.vue'
import PasswordInput from '../../forms/password-input/PasswordInput.vue'
import Container from '../../layout/layout/Container.vue'
import Field from '../../layout/field/Field.vue'
import Form from '../../layout/form/Form.vue'
import Inline from '../../layout/inline/Inline.vue'
import Stack from '../../layout/stack/Stack.vue'
import type { AuthFormProps } from './authForm'

const adapters: Record<string, Component> = { form: Form, field: Field, stack: Stack, inline: Inline, container: Container,
  button: Button, almaBrand: AlmaBrand, input: Input, passwordInput: PasswordInput, label: Label, text: Text, link: Link }

export default defineComponent({
  props: {
    recipe: { type: Object as PropType<CompositionRecipe>, required: true },
    options: { type: Object as PropType<AuthFormProps>, required: true },
    copy: { type: Object as PropType<Record<string, string | undefined>>, required: true },
    links: { type: Object as PropType<Record<string, string | undefined>>, required: true },
    success: String, mismatch: String, hint: String, hideHint: Boolean,
  },
  emits: { submit: (_form: HTMLFormElement) => true, edit: () => true, providerClick: () => true },
  setup(props, { slots, emit }) {
    const prefix = useId() + '-'
    return () => {
      const { options, recipe } = props
      const loading = !!(options.pending || options.loading)
      const disabled = !!(options.disabled || props.success)
      const parts = recipeParts(recipe, {
        disabled, loading, showRecovery: !!(slots.recovery || props.links.recover),
        showProviders: options.showProviders ?? !!slots.provider,
        showRegistration: options.showRegistration ?? !!(slots.navigation || props.links.navigate),
        showFooter: !!slots.footer,
      })
      function render(id: string): VNodeChild {
        const part = parts.find(p => p.id === id)
        if (!part) return null
        if (slots[id] && !recipe.slots.some(slot => slot.owner === id && slot.outlet === 'default')) return slots[id]!()
        const attrs: Record<string, unknown> = { ...part.props, key: id }
        const outlets: Record<string, () => VNodeChild> = {}
        const label = props.copy[id] ?? part.label
        if (id === 'description' && !options.description) return null
        if (part.component === 'form') {
          attrs['aria-labelledby'] = prefix + 'heading'
          if (options.description) attrs['aria-describedby'] = prefix + 'description'
          attrs.onSubmit = (e: SubmitEvent) => emit('submit', e.currentTarget as HTMLFormElement)
        }
        if (part.component === 'text') attrs.id = prefix + id
        if (part.component === 'label') attrs.for = prefix + attrs.for
        if (part.component === 'link') attrs.href = props.links[id] ?? attrs.href
        if (part.component === 'input' || part.component === 'passwordInput') {
          attrs.id = prefix + id
          if (id === 'name') Object.assign(attrs, { maxlength: 100, pattern: '.*\\S.*' })
          if (part.component === 'passwordInput') {
            attrs.showLabel = options.showPasswordLabel ?? attrs.showLabel
            attrs.hideLabel = options.hidePasswordLabel ?? attrs.hideLabel
            if (id === 'password' && props.hint && !props.hideHint) attrs['aria-describedby'] = prefix + 'hint'
            if (id === 'confirm-password') {
              attrs.onInput = () => emit('edit')
              if (props.mismatch) Object.assign(attrs, { invalid: true, 'aria-describedby': prefix + 'mismatch' })
            }
          }
        } else if (label) outlets.default = () => label
        if (id === 'hint' && props.hideHint) attrs.hidden = true
        if (id === 'provider') attrs.onClick = () => emit('providerClick')
        if (attrs.type === 'submit' && loading) outlets.default = () => options.pendingLabel ?? 'Please wait…'
        for (const slot of recipe.slots.filter(s => s.owner === id)) {
          const key = slot.outlet === 'leading' ? 'leading-slot' : slot.outlet
          outlets[key] = () => {
            if (key === 'default' && slots[id]) return slots[id]!()
            const children = slot.content.map(render)
            if (key === 'default' && part.component === 'text' && label) children.unshift(label)
            if (id === 'confirm-passwordGroup' && props.mismatch)
              children.push(h(Text, { id: prefix + 'mismatch', color: 'error', role: 'alert' }, () => props.mismatch))
            if (id === 'actions') {
              if (options.error) children.unshift(h(Text, { role: 'alert', color: 'error' }, () => options.error))
              if (props.success) children.unshift(h(Text, { role: 'status', color: 'success' }, () => props.success))
            }
            return children
          }
        }
        return h(adapters[part.component], attrs, outlets)
      }
      return render(recipe.parts[0].id)
    }
  },
})
</script>
