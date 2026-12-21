<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Clipboard } from '@ark-ui/vue/clipboard'
import Button from '../../actions/button/Button.vue'
import Text from '../text/Text.vue'
import Code from './Code.vue'
withDefaults(defineProps<{ code: string; language?: string; title?: string; lineNumbers?: boolean; startLine?: number; copyCode?: string; copyLabel?: string; copiedLabel?: string }>(), { lineNumbers: true, startLine: 1, copyLabel: 'Copy code', copiedLabel: 'Copied' })
</script>

<template>
  <figure :class="`${dsPrefix}-code-block`">
    <Clipboard.Root :model-value="copyCode ?? code">
      <figcaption :class="`${dsPrefix}-code-block__header`">
        <Text v-if="title || language" variant="label-md">{{ title ?? language }}</Text>
        <Clipboard.Context v-slot="api">
          <Clipboard.Trigger as-child>
            <Button size="sm" intent="action" treatment="transparent">{{ api.copied ? copiedLabel : copyLabel }}</Button>
          </Clipboard.Trigger>
        </Clipboard.Context>
      </figcaption>
    </Clipboard.Root>
    <Code :code="code" :language="language" :line-numbers="lineNumbers" :start-line="startLine" />
  </figure>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-code-block { display: grid; min-inline-size: 0; gap: var(--#{$prefix}-sizing-spacing-3); margin: 0; }
.#{$prefix}-code-block__header { display: flex; align-items: center; justify-content: space-between; }
.#{$prefix}-code-block__header > :last-child { margin-inline-start: auto; }
</style>
