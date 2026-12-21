<script setup lang="ts">
import { useSlotHosts } from './slotHosts';
import { dsPrefix } from '@alma-tokens/ds-vue'

import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { AlmaBrand, Button, LoginForm, RegistrationForm, Text } from '@alma-tokens/ds-vue';
import '@fontsource-variable/geist';
import type { CatalogExampleProps } from './entries';

const props = defineProps<CatalogExampleProps>();
const kit = useSlotHosts(props, {
  LoginForm, RegistrationForm,
});
const registration = ref(props.name === 'RegistrationForm');
const notice = ref('');
const example = useTemplateRef('example');

const form = computed(() => registration.value ? kit.RegistrationForm : kit.LoginForm);
const copy = computed(() => registration.value ? {
  title: 'Create your account',
  description: 'Begin with Quantum Academy',
  submitLabel: 'Create Account',
  passwordHint: 'Use 12–128 characters; avoid common passwords.',
} : {
  title: 'Login to your account',
  description: 'Enter your email below to login to your account',
  submitLabel: 'Login',
});

async function switchForm() {
  registration.value = !registration.value;
  notice.value = '';
  await nextTick();
  const heading = example.value?.querySelector<HTMLElement>(`.${dsPrefix}-auth-form__header h2`);
  heading?.setAttribute('tabindex', '-1');
  heading?.focus();
}
</script>

<template>
  <div ref="example">
    <component
      :is="form" v-bind="{ ...copy, ...variant }"
      @submit="notice = 'Demo form submitted.'"
    >
      <template v-if="!registration" #recovery>
        <a href="#forgot-password" :class="`${dsPrefix}-login-form__recovery`" @click.prevent="notice = 'Password recovery is unavailable in the preview.'">Forgot password?</a>
      </template>
      <template #provider>
        <Button variant="transparent" @click="notice = 'Google sign-in is unavailable in the preview.'">
          <template #leading-slot><AlmaBrand logo="google_mark_default" :size="14" decorative /></template>
          Login with Google
        </Button>
      </template>
      <template #navigation>
        <p v-if="registration">Already have an account? <a href="#sign-in" @click.prevent="switchForm">Sign in</a></p>
        <p v-else>Don't have an account? <a href="#sign-up" @click.prevent="switchForm">Sign up</a></p>
      </template>
      <template #footer>
        <p v-if="registration">
          By creating an account or continuing with Google, you agree to our
          <a href="#terms" @click.prevent="notice = 'Terms of Service are unavailable in the preview.'">Terms of Service</a>.
          Learn how we collect and process your personal data in our
          <a href="#privacy" @click.prevent="notice = 'Privacy Policy is unavailable in the preview.'">Privacy Policy</a>.
        </p>
        <p v-else>
          Information about how we process your personal data can be found in our
          <a href="#privacy" @click.prevent="notice = 'Privacy Policy is unavailable in the preview.'">Privacy Policy</a>.
        </p>
        <Text v-if="notice" as="p" role="status" class="auth-example-notice">{{ notice }}</Text>
      </template>
    </component>
  </div>
</template>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;

.auth-example-notice {
  margin-block-start: var(--#{$prefix}-sizing-spacing-7);
}
</style>
