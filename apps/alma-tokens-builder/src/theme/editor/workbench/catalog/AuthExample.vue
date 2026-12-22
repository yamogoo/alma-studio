<script setup lang="ts">
import { useSlotHosts } from './slotHosts';

import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { LoginForm, RegistrationForm, Text, Link } from '@alma-tokens/ds-vue';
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
  const heading = example.value?.querySelector<HTMLElement>('h2');
  heading?.setAttribute('tabindex', '-1');
  heading?.focus();
}
</script>

<template>
  <div ref="example">
    <component
      :is="form" v-bind="{ ...copy, showProviders: true, ...variant }"
      @provider-click="notice = 'Google sign-in is unavailable in the preview.'"
      @submit="notice = 'Demo form submitted.'"
    >
      <template v-if="!registration" #recovery>
        <Link href="#forgot-password" @click.prevent="notice = 'Password recovery is unavailable in the preview.'">Forgot password?</Link>
      </template>
      <template #navigation>
        <template v-if="registration"><Text>Already have an account?</Text><Link href="#sign-in" @click.prevent="switchForm">Sign in</Link></template>
        <template v-else><Text>Don't have an account?</Text><Link href="#sign-up" @click.prevent="switchForm">Sign up</Link></template>
      </template>
      <template #footer>
        <Text v-if="registration" variant="body-sm" color="secondary">
          By creating an account or continuing with Google, you agree to our
          <Link href="#terms" @click.prevent="notice = 'Terms of Service are unavailable in the preview.'">Terms of Service</Link>.
          Learn how we collect and process your personal data in our
          <Link href="#privacy" @click.prevent="notice = 'Privacy Policy is unavailable in the preview.'">Privacy Policy</Link>.
        </Text>
        <Text v-else variant="body-sm" color="secondary">
          Information about how we process your personal data can be found in our
          <Link href="#privacy" @click.prevent="notice = 'Privacy Policy is unavailable in the preview.'">Privacy Policy</Link>.
        </Text>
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
