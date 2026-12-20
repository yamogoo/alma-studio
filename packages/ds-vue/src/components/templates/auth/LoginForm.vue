<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Link from '../../data-display/link/Link.vue'
import AuthField from './AuthField.vue'
import AuthForm from './AuthForm.vue'
import type { AuthFormProps, LoginCredentials } from './authForm'

withDefaults(defineProps<AuthFormProps & {
  forgotPasswordHref?: string
  forgotPasswordLabel?: string
  registerHref?: string
  registerLabel?: string
}>(), {
  title: 'Log in to your account',
  emailLabel: 'Email',
  passwordLabel: 'Password',
  submitLabel: 'Log in',
  forgotPasswordLabel: 'Forgot password?',
  registerLabel: 'Create an account',
})
const emit = defineEmits<{ submit: [credentials: LoginCredentials] }>()

function submit(form: HTMLFormElement) {
  const data = new FormData(form)
  emit('submit', { email: String(data.get('email')), password: String(data.get('password')) })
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
    @submit="submit"
  >
    <AuthField :label="emailLabel" name="email" type="email" autocomplete="username" required />
    <AuthField
      :label="passwordLabel"
      name="password"
      type="password"
      autocomplete="current-password"
      :show-password-label="showPasswordLabel"
      :hide-password-label="hidePasswordLabel"
      required
      maxlength="128"
    />
    <slot name="recovery">
      <Link v-if="forgotPasswordHref" :class="`${dsPrefix}-login-form__recovery`" :href="forgotPasswordHref">
        {{ forgotPasswordLabel }}
      </Link>
    </slot>
    <template v-if="$slots.provider" #after-submit>
      <div :class="`${dsPrefix}-auth-form__provider`"><slot name="provider" /></div>
    </template>
    <template v-if="registerHref || $slots.navigation" #navigation>
      <slot name="navigation"><Link :href="registerHref">{{ registerLabel }}</Link></slot>
    </template>
    <template v-if="$slots.footer" #footer><slot name="footer" /></template>
  </AuthForm>
</template>
