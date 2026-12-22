<script setup lang="ts">
import { compositions } from '@alma-tokens/tokens/compositions'
import { nextTick, ref } from 'vue'
import AuthForm from './AuthForm.vue'
import type { AuthFormProps, RegistrationCredentials } from './authForm'

const props = withDefaults(defineProps<AuthFormProps & {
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
  showProviders: undefined,
  showRegistration: undefined,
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
const emit = defineEmits<{ providerClick: []; submit: [credentials: RegistrationCredentials] }>()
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
  <AuthForm :recipe="compositions.registrationForm" :options="props"
    :copy="{ heading: title, description, emailLabel, passwordLabel, submitButton: submitLabel,
      divider: emailDividerLabel, nameLabel, 'confirm-passwordLabel': confirmPasswordLabel, hint: passwordHint, navigate: loginLabel }"
    :links="{ navigate: loginHref }" :success="success" :mismatch="passwordMismatch ? passwordMismatchMessage : undefined"
    :hint="passwordHint" :hide-hint="showPasswordHint === false" @edit="passwordMismatch = false"
    @submit="submit" @provider-click="emit('providerClick')">

    <template v-if="$slots.provider" #provider><slot name="provider" /></template>
    <template v-if="$slots.navigation" #navigation><slot name="navigation" /></template>
    <template v-if="$slots.footer" #footer><slot name="footer" /></template>
  </AuthForm>
</template>
