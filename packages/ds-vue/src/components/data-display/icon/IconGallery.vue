<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { iconFullNames, legacyIconFullNames } from 'alma-icons/metadata'
import { computed, ref, useId, watch } from 'vue'
import license from '../../../../node_modules/alma-icons/LICENSE?raw'
import Button from '../../actions/button/Button.vue'
import Input from '../../forms/input/Input.vue'

withDefaults(defineProps<{ size?: number }>(), { size: 24 })

const icons = [...new Set([...iconFullNames, ...legacyIconFullNames])]
  .sort((left, right) => left.localeCompare(right, 'en'))
const assetDirectory = import.meta.env.DEV ? '/node_modules/alma-icons/icons' : './alma-gallery-icons'
const entries = icons.map(name => ({
  name,
  searchName: name.toLowerCase(),
  mask: `url("${assetDirectory}/${encodeURIComponent(name)}.svg")`,
}))
const licenseUrl = `data:text/plain;charset=utf-8,${encodeURIComponent(license)}`
const pageSize = 96
const searchId = useId()
const query = ref('')
const page = ref(1)
const matches = computed(() => {
  const terms = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return entries.filter(entry => terms.every(term => entry.searchName.includes(term)))
})
const pageCount = computed(() => Math.ceil(matches.value.length / pageSize))
const visible = computed(() => matches.value.slice((page.value - 1) * pageSize, page.value * pageSize))

watch(query, () => { page.value = 1 })
</script>

<template>
  <ark.section class="icon-gallery" aria-label="Alma Icons gallery">
    <div class="icon-gallery__toolbar">
      <div class="icon-gallery__search">
        <label :for="searchId">Search icons</label>
        <Input :id="searchId" v-model="query" type="search" />
      </div>
      <nav v-if="pageCount > 1" class="icon-gallery__pages" aria-label="Icon pages">
        <Button size="sm" intent="action" treatment="transparent" :disabled="page === 1" @click="page--">Previous</Button>
        <Button size="sm" intent="action" treatment="transparent" :disabled="page === pageCount" @click="page++">Next</Button>
      </nav>
    </div>
    <p class="story-caption" role="status">
      {{ matches.length.toLocaleString('en') }} of {{ entries.length.toLocaleString('en') }} icons
      <template v-if="pageCount > 1"> · Page {{ page }} of {{ pageCount }}</template>
    </p>
    <ul v-if="visible.length" class="icon-gallery__grid" aria-label="Icon variants">
      <li v-for="{ name, mask } in visible" :key="name" class="icon-gallery__item">
        <span
          class="icon-gallery__preview"
          :style="{ '--gallery-icon-mask': mask, '--gallery-icon-size': `${size}px` }"
          aria-hidden="true"
        />
        <code>{{ name }}</code>
      </li>
    </ul>
    <p v-else>No matching icons.</p>
    <a class="story-caption" :href="licenseUrl" download="alma-icons-LICENSE.txt">Alma Icons license</a>
  </ark.section>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/typography";
@use "../../../../../tokens/scss/prefix" as *;

.icon-gallery {
  display: grid;
  gap: var(--#{$prefix}-sizing-spacing-7);
}

.icon-gallery__toolbar,
.icon-gallery__pages {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: var(--#{$prefix}-sizing-spacing-6);
}

.icon-gallery__toolbar { justify-content: space-between; }

.icon-gallery__search {
  display: grid;
  gap: var(--#{$prefix}-sizing-spacing-4);
  inline-size: min(100%, var(--#{$prefix}-sizing-icon-gallery));
}

.icon-gallery__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--#{$prefix}-sizing-icon-column)), 1fr));
  gap: var(--#{$prefix}-sizing-spacing-5);
  padding: 0;
  margin: 0;
  list-style: none;
}

.icon-gallery__item {
  display: grid;
  place-items: center;
  align-content: center;
  gap: var(--#{$prefix}-sizing-spacing-6);
  min-inline-size: 0;
  padding: var(--#{$prefix}-sizing-archetype-card-sm-padding);
  border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-panel-border);
  border-radius: var(--#{$prefix}-sizing-archetype-card-sm-radius);
  text-align: center;
  overflow-wrap: anywhere;
}

.icon-gallery__preview {
  inline-size: var(--gallery-icon-size);
  block-size: var(--gallery-icon-size);
  max-inline-size: 100%;
  background: currentColor;
  -webkit-mask: var(--gallery-icon-mask) center / contain no-repeat;
  mask: var(--gallery-icon-mask) center / contain no-repeat;
}

.icon-gallery__item code { @include typography.code(sm); }
.icon-gallery > a { justify-self: start; }
</style>
