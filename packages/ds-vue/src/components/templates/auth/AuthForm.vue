<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { useId } from 'vue'
import Button from '../../actions/button/Button.vue'
import Text from '../../data-display/text/Text.vue'
import Separator from '../../layout/separator/Separator.vue'
import Card from '../../surfaces/card/Card.vue'

const props = withDefaults(defineProps<{
  title: string
  description?: string
  submitLabel: string
  pendingLabel?: string
  pending?: boolean
  error?: string
  success?: string
}>(), { pendingLabel: 'Please wait…' })
const emit = defineEmits<{ submit: [form: HTMLFormElement] }>()
const titleId = useId()
const descriptionId = useId()

function submit(event: SubmitEvent) {
  if (props.pending || props.success) return
  emit('submit', event.currentTarget as HTMLFormElement)
}
</script>

<template>
  <Card :class="`${dsPrefix}-auth-form`">
    <header :class="`${dsPrefix}-auth-form__header`">
      <Text :id="titleId" as="h2" variant="title-md">{{ title }}</Text>
      <Text v-if="description" :id="descriptionId" as="p" color="tertiary">{{ description }}</Text>
    </header>
    <form
      :class="`${dsPrefix}-auth-form__body`"
      method="post"
      :aria-labelledby="titleId"
      :aria-describedby="description ? descriptionId : undefined"
      :aria-busy="pending || undefined"
      @submit.prevent="submit"
    >
      <fieldset :class="`${dsPrefix}-auth-form__fields`" :disabled="pending || !!success">
        <slot />
        <Separator />
        <Text v-if="error" as="p" color="error" role="alert">{{ error }}</Text>
        <Text v-if="success" as="p" color="success" role="status">{{ success }}</Text>
        <Button type="submit" intent="accent" :disabled="pending || !!success">
          {{ pending ? pendingLabel : submitLabel }}
        </Button>
        <slot name="after-submit" />
      </fieldset>
    </form>
    <div v-if="$slots.navigation" :class="`${dsPrefix}-auth-form__navigation`">
      <Separator />
      <slot name="navigation" />
    </div>
    <footer v-if="$slots.footer" :class="`${dsPrefix}-auth-form__footer`">
      <slot name="footer" />
    </footer>
  </Card>
</template>

<style src="./authForm.scss" lang="scss"></style>
