<script setup lang="ts">
import { computed, ref } from 'vue'
import '@fontsource-variable/geist'
import AlmaBrand from '../../components/data-display/alma-brand/AlmaBrand.vue'
import Button from '../../components/actions/button/Button.vue'
import LoginForm from '../../components/templates/auth/LoginForm.vue'
import RegistrationForm from '../../components/templates/auth/RegistrationForm.vue'

defineOptions({ inheritAttrs: false })
const { kind, loginHref, registerHref } = defineProps<{
  kind: 'login' | 'registration'
  loginHref?: string
  registerHref?: string
}>()
const form = computed(() => kind === 'registration' ? RegistrationForm : LoginForm)
const notice = ref('')
</script>

<template>
  <div class="auth-story-stage">
    <component :is="form" v-bind="$attrs">
      <template #provider>
        <Button variant="transparent" @click="notice = 'Google sign-in is unavailable in this example.'">
          <template #leading-slot><AlmaBrand logo="google_mark_default" :size="14" decorative /></template>
          Login with Google
        </Button>
      </template>
      <template v-if="kind === 'registration' ? loginHref : registerHref" #navigation>
        <p v-if="kind === 'registration'">Already have an account? <a :href="loginHref">Sign in</a></p>
        <p v-else>Don't have an account? <a :href="registerHref">Sign up</a></p>
      </template>
      <template #footer>
        <p v-if="kind === 'registration'">
          By creating an account or continuing with Google, you agree to our
          <a href="#terms" @click.prevent="notice = 'Terms of Service are unavailable in this example.'">Terms of Service</a>.
          Learn how we collect and process your personal data in our
          <a href="#privacy" @click.prevent="notice = 'Privacy Policy is unavailable in this example.'">Privacy Policy</a>.
        </p>
        <p v-else>
          Information about how we process your personal data can be found in our
          <a href="#privacy" @click.prevent="notice = 'Privacy Policy is unavailable in this example.'">Privacy Policy</a>.
        </p>
        <p v-if="notice" class="auth-story-stage__notice" role="status">{{ notice }}</p>
      </template>
    </component>
  </div>
</template>

<style lang="scss">
@use "../../../../tokens/scss/prefix" as *;

.story-frame:has(> .auth-story-stage) {
  max-inline-size: none;
}

.auth-story-stage {
  display: grid;
  align-items: safe center;
  padding: var(--#{$prefix}-sizing-archetype-card-md-paddinginline) var(--#{$prefix}-sizing-archetype-control-lg-paddinginline);
  background: var(--#{$prefix}-color-page-bg);
}

.auth-story-stage:not(#storybook-docs *) {
  min-block-size: 100dvh;
}

.auth-story-stage .auth-story-stage__notice {
  margin-block-start: var(--#{$prefix}-sizing-spacing-7);
}
</style>
