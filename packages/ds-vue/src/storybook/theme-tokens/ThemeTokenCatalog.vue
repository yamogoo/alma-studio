<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import tokenCss from '@alma-tokens/tokens/css?raw'
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import Swatch from '../../components/data-display/swatch/Swatch.vue'

const tokenNames = [...new Set(
  Array.from(tokenCss.matchAll(new RegExp(`^\\s*(--${dsPrefix}-(?:profile-)?theme-[\\w-]+)\\s*:`, 'gm')), ([, name]) => name),
)].sort()

const query = ref('')
const tokens = shallowRef<{ name: string; value: string; isColor: boolean }[]>([])
const matchingTokens = computed(() => {
  const search = query.value.trim().toLowerCase()
  return tokens.value.filter(({ name }) => name.includes(search))
})

let themeObserver: MutationObserver | undefined

onMounted(() => {
  const root = document.documentElement
  const readTokens = () => {
    const styles = getComputedStyle(root)
    tokens.value = tokenNames.map((name) => {
      const value = styles.getPropertyValue(name).trim()
      return { name, value, isColor: CSS.supports('color', value) }
    })
  }

  readTokens()
  themeObserver = new MutationObserver(readTokens)
  themeObserver.observe(root, { attributeFilter: ['data-theme'] })
})

onUnmounted(() => themeObserver?.disconnect())
</script>

<template>
  <section class="token-catalog" aria-labelledby="theme-tokens-heading">
    <h1 id="theme-tokens-heading">Theme Tokens</h1>
    <label class="token-search">
      Search by token name
      <input v-model="query" type="search" />
    </label>
    <p class="story-caption" role="status">{{ matchingTokens.length }} of {{ tokens.length }} tokens</p>
    <table v-if="matchingTokens.length" class="token-table" aria-labelledby="theme-tokens-heading">
      <thead>
        <tr>
          <th scope="col">Token</th>
          <th scope="col">Value</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="{ name, value, isColor } in matchingTokens" :key="name">
          <th scope="row"><code>{{ name }}</code></th>
          <td>
            <div class="token-value">
              <Swatch v-if="isColor" :hex="value" size="sm" aria-hidden="true" />
              <code v-if="value">{{ value }}</code>
              <span v-else>Unset</span>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else>No matching tokens.</p>
  </section>
</template>

<style scoped lang="scss">
@use "../../../../tokens/scss/prefix" as *;

.token-catalog {
  display: grid;
  gap: 16px;
}

.token-search {
  display: grid;
  gap: 6px;
  width: min(100%, 360px);
}

.token-search input {
  width: 100%;
  padding: 8px 12px;
  color: inherit;
  background: var(--#{$prefix}-color-canvas-bg);
  border: 1px solid var(--#{$prefix}-color-tertiary-border);
  border-radius: 6px;
}

.token-table {
  width: 100%;
  border-collapse: collapse;
  text-align: start;
}

.token-table th,
.token-table td {
  padding: 8px 12px;
  border-bottom: 1px solid var(--#{$prefix}-color-separator-default-border);
  text-align: start;
  overflow-wrap: anywhere;
}

.token-table th[scope='row'] {
  width: 70%;
  font-weight: normal;
}

.token-value {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
