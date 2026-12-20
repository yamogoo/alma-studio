<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { nextTick, ref } from 'vue'
import Link from '../../data-display/link/Link.vue'
import Text from '../../data-display/text/Text.vue'
import Separator from '../../layout/separator/Separator.vue'
import AuthField from './AuthField.vue'
import AuthForm from './AuthForm.vue'
import type { AuthFormProps, RegistrationCredentials } from './authForm'

withDefaults(defineProps<AuthFormProps & {
  nameLabel?: string
  confirmPasswordLabel?: string
  passwordHint?: string
  showPasswordHint?: boolean
  passwordMismatchMessage?: string
  emailDividerLabel?: string
  loginHref?: string
  loginLabel?: string
  /** Confirmation supplied by the application after successful registration. */
  success?: string
}>(), {
  title: 'Create your account',
  nameLabel: 'Name',
  emailLabel: 'Email',
  passwordLabel: 'Password',
  confirmPasswordLabel: 'Confirm password',
  passwordHint: 'Use at least 12 characters.',
  passwordMismatchMessage: 'Passwords do not match.',
  emailDividerLabel: 'or continue with email',
  submitLabel: 'Create account',
  loginLabel: 'Log in',
})
const emit = defineEmits<{ submit: [credentials: RegistrationCredentials] }>()
const passwordMismatch = ref(false)

async function submit(form: HTMLFormElement) {
  const data = new FormData(form)
  const password = String(data.get('password'))
  passwordMismatch.value = password !== data.get('confirm-password')
  if (passwordMismatch.value) {
    const confirm = form.elements.namedItem('confirm-password')
    await nextTick()
    if (confirm instanceof HTMLInputElement) confirm.focus()
    return
  }
  emit('submit', {
    name: String(data.get('name')).trim(),
    email: String(data.get('email')),
    password,
  })
}
</script>

<template>
  <AuthForm
    :title="title"
    :description="description"
    :submit-label="submitLabel"
    :pending-label="pendingLabel"
    :pending="pending"
    :error="error"
    :success="success"
    @submit="submit"
  >
    <template v-if="$slots.provider">
      <div :class="`${dsPrefix}-auth-form__provider`"><slot name="provider" /></div>
      <div :class="`${dsPrefix}-registration-form__divider`">
        <Separator aria-hidden="true" />
        <Text variant="caption-md" color="tertiary">{{ emailDividerLabel }}</Text>
        <Separator aria-hidden="true" />
      </div>
    </template>
    <AuthField :label="nameLabel" name="name" autocomplete="name" required maxlength="100" pattern=".*\S.*" />
    <AuthField :label="emailLabel" name="email" type="email" autocomplete="email" required />
    <AuthField
      :label="passwordLabel"
      name="password"
      type="password"
      autocomplete="new-password"
      :show-password-label="showPasswordLabel"
      :hide-password-label="hidePasswordLabel"
      :hint="passwordHint"
      :show-hint="showPasswordHint"
      required
      minlength="12"
      maxlength="128"
      @input="passwordMismatch = false"
    />
    <AuthField
      :label="confirmPasswordLabel"
      name="confirm-password"
      type="password"
      autocomplete="new-password"
      :show-password-label="showPasswordLabel"
      :hide-password-label="hidePasswordLabel"
      :error="passwordMismatch ? passwordMismatchMessage : undefined"
      required
      minlength="12"
      maxlength="128"
      @input="passwordMismatch = false"
    />
    <template v-if="loginHref || $slots.navigation" #navigation>
      <slot name="navigation"><Link :href="loginHref">{{ loginLabel }}</Link></slot>
    </template>
    <template v-if="$slots.footer" #footer><slot name="footer" /></template>
  </AuthForm>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-registration-form__divider {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: var(--#{$prefix}-sizing-archetype-control-sm-paddingblock);
  color: var(--#{$prefix}-color-text-tertiary-fg);
  text-align: center;
}
</style>
