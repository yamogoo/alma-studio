<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { computed, onMounted, shallowRef } from 'vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{ code?: string; language?: string; lineNumbers?: boolean; startLine?: number; size?: 'md'; inline?: boolean }>(), {
  code: '',
  language: '',
  lineNumbers: true,
  startLine: 1,
  size: 'md',
  inline: false,
})
const highlighter = shallowRef<typeof import('./syntaxHighlighting').highlightCode>()
const lines = computed(() => props.code.split(/\r\n|\r|\n/).length)
const html = computed(() => props.language && highlighter.value?.(props.code, props.language))

onMounted(async () => {
  try {
    highlighter.value = (await import('./syntaxHighlighting')).highlightCode
  } catch {
    // The original code remains readable if the highlighter cannot load.
  }
})
</script>

<template>
  <template v-if="inline">
    <code v-if="html" v-bind="$attrs" :class="`${dsPrefix}-code-inline`" :data-language="language" v-html="html" />
    <code v-else v-bind="$attrs" :class="`${dsPrefix}-code-inline`" :data-language="language">{{ code }}</code>
  </template>
  <ark.div v-else v-bind="$attrs" :class="`${dsPrefix}-code`" :data-size="size" :data-language="language">
    <div v-if="lineNumbers" :class="`${dsPrefix}-code__lines`" aria-hidden="true">
      <span v-for="line in lines" :key="line">{{ startLine + line - 1 }}</span>
    </div>
    <pre v-if="html"><code v-html="html" /></pre>
    <pre v-else><code>{{ code }}</code></pre>
  </ark.div>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;
@use "../../../../../tokens/scss/typography";

.#{$prefix}-code {
  display: flex;
  overflow: auto;
  min-inline-size: 0;
  max-inline-size: 100%;
  border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-extension-code-surface-border, var(--#{$prefix}-color-panel-border));
  color: var(--#{$prefix}-color-extension-code-surface-foreground, var(--#{$prefix}-color-text-primary-fg));
  background: var(--#{$prefix}-color-extension-code-surface-background, var(--#{$prefix}-color-panel-bg));
}
.#{$prefix}-code[data-size='md'] {
  gap: var(--#{$prefix}-sizing-spacing-8);
  padding: var(--#{$prefix}-sizing-archetype-card-md-padding);
  border-radius: var(--#{$prefix}-sizing-archetype-card-md-radius);
  @include typography.code;
}
pre { margin: 0; font: inherit; letter-spacing: inherit; min-inline-size: 0; }
code { font: inherit; letter-spacing: inherit; }
.#{$prefix}-code-inline { @include typography.code(sm); }
.#{$prefix}-code__lines { display: grid; align-content: start; text-align: end; user-select: none; color: var(--#{$prefix}-color-extension-code-surface-line-number, var(--#{$prefix}-color-text-secondary-fg)); }
.#{$prefix}-code :deep(::selection), .#{$prefix}-code-inline::selection, .#{$prefix}-code-inline :deep(::selection) {
  background: var(--#{$prefix}-color-extension-code-surface-selection, var(--#{$prefix}-color-highlight-bg));
  color: var(--#{$prefix}-color-extension-code-surface-foreground, var(--#{$prefix}-color-text-primary-fg));
}

// Prism emits a semantic token class and may also attach grammar-specific aliases.
$syntax-roles: (
  comment: (comment, prolog, doctype, cdata, blockquote),
  keyword: (keyword, atrule, important, directive, rule, statement, control-flow, title),
  function: (function, function-name, method),
  property: (property, literal-property, key),
  string: (string, char, attr-value, template-string, url, code),
  number: (number),
  boolean: (boolean),
  constant: (constant, symbol, enum-member),
  variable: (variable, interpolation, changed),
  parameter: (parameter),
  type: (type, builtin, primitive, type-definition),
  class: (class-name),
  namespace: (namespace),
  operator: (operator, entity),
  punctuation: (punctuation, punctuation-delimiter, list, hr),
  tag: (tag),
  attribute: (attr-name),
  regex: (regex),
  decorator: (decorator, annotation),
  selector: (selector),
  invalid: (invalid, error),
  inserted: (inserted, inserted-sign),
  deleted: (deleted, deleted-sign),
);
@each $role, $classes in $syntax-roles {
  @each $class in $classes {
    :deep(.token.#{$class}) {
      color: var(--#{$prefix}-color-extension-code-syntax-#{$role}, var(--#{$prefix}-color-text-primary-fg));
    }
  }
}
:deep(.token.bold), :deep(.token.important) { font-weight: var(--#{$prefix}-typography-label-md-fontweight); }
:deep(.token.italic) { font-style: italic; }
</style>
