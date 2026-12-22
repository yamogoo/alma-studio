<script setup lang="ts">
import { compositions } from '@alma-tokens/tokens/compositions'
import AuthForm from './AuthForm.vue'
import type { AuthFormProps, LoginCredentials } from './authForm'

const props = withDefaults(defineProps<AuthFormProps & {
  forgotPasswordHref?: string
  forgotPasswordLabel?: string
  registerHref?: string
  registerLabel?: string
}>(), {
  showProviders: undefined,
  showRegistration: undefined,
  title: 'Log in to your account',
  emailLabel: 'Email',
  passwordLabel: 'Password',
  submitLabel: 'Log in',
  forgotPasswordLabel: 'Forgot password?',
  registerLabel: 'Create an account',
})
const emit = defineEmits<{ providerClick: []; submit: [credentials: LoginCredentials] }>()

function submit(form: HTMLFormElement) {
  const data = new FormData(form)
  emit('submit', { email: String(data.get('email')), password: String(data.get('password')) })
}
</script>

<template>
  <AuthForm :recipe="compositions.loginForm" :options="props"
    :copy="{ heading: title, description, emailLabel, passwordLabel, submitButton: submitLabel,
      recover: forgotPasswordLabel, navigate: registerLabel }"
    :links="{ recover: forgotPasswordHref, navigate: registerHref }"
    @submit="submit" @provider-click="emit('providerClick')">
    <template v-if="$slots.recovery" #recovery><slot name="recovery" /></template>
    <template v-if="$slots.provider" #provider><slot name="provider" /></template>
    <template v-if="$slots.navigation" #navigation><slot name="navigation" /></template>
    <template v-if="$slots.footer" #footer><slot name="footer" /></template>
  </AuthForm>
</template>
