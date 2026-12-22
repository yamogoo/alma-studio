<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, useTemplateRef } from 'vue';
import { AlmaBrand, Dialog, SearchIcon, brandLogoIds, brandTitle, type BrandLogo } from '@alma-tokens/ds-vue';

const props = defineProps<{ logo?: string | number | boolean }>();
const emit = defineEmits<{ choose: [logo: BrandLogo] }>();
const open = ref(false);
const query = ref('');
// Warm the grid when the logo field appears, without loading the catalogue on app startup.
const thumbnails = shallowRef<Record<string, string>>();
onMounted(async () => {
  try {
    thumbnails.value = (await import('virtual:alma-logo-thumbnails')).default;
  } catch {
    // Fall back to individual DS components if the thumbnail bundle is unavailable.
    thumbnails.value = {};
  }
});
const search = useTemplateRef<HTMLInputElement>('search');
const logos = brandLogoIds.map(id => {
  const [company, variant, appearance] = id.split('_');
  return { id, company, title: brandTitle(id), variant, appearance };
});
const current = computed(() => logos.find(row => row.id === props.logo) ?? logos.find(row => row.id === 'google_mark_default')!);
const companyLogos = computed(() => logos.filter(row => row.company === current.value.company));
const variants = computed(() => [...new Set(companyLogos.value.map(row => row.variant))]);
const appearances = computed(() => companyLogos.value.filter(row => row.variant === current.value.variant));
const normalize = (value: string) => value.toLowerCase().replace(/[\s.-]+/g, '');
const companies = [...new Set(logos.map(row => row.company))].map(company => {
  const available = logos.filter(row => row.company === company);
  return { ...available[0], available };
}).sort((a, b) => a.title.localeCompare(b.title));
const matches = computed(() => companies.filter(row =>
  normalize(row.title).includes(normalize(query.value)) || normalize(row.company).includes(normalize(query.value))));
function choose(list: typeof logos, variant = current.value.variant) {
  const same = list.filter(row => row.variant === variant);
  const available = same.length ? same : list;
  const logo = available.find(row => row.appearance === current.value.appearance) ?? available[0];
  emit('choose', logo.id);
  open.value = false;
}
</script>

<template>
  <div class="logo-picker">
    <button type="button" class="trigger" aria-haspopup="dialog" aria-label="Choose logo"
      :aria-description="current.title" @click="query = ''; open = true">
      <AlmaBrand :logo="companyLogos.find(row => row.variant === 'mark')?.id ?? current.id" :size="16" decorative />
      <span>{{ current.title }}</span>
      <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" aria-hidden="true">
        <path d="m4 6 4 4 4-4" />
      </svg>
    </button>
    <label>Variant
      <select aria-label="Logo variant" :value="current.variant" :disabled="variants.length === 1"
        @change="choose(companyLogos, ($event.target as HTMLSelectElement).value)">
        <option v-for="v in variants" :key="v" :value="v">{{ v === 'mark' ? 'Mark' : 'Standard' }}</option>
      </select>
    </label>
    <label>Appearance
      <select aria-label="Logo appearance" :value="current.id" :disabled="appearances.length === 1"
        @change="emit('choose', ($event.target as HTMLSelectElement).value as BrandLogo)">
        <option v-for="row in appearances" :key="row.id" :value="row.id">{{ row.appearance === 'default' ? 'Default' : 'Monochrome' }}</option>
      </select>
    </label>
  </div>
  <Dialog v-if="open" :open="true" title="Choose logo" content-class="logo-picker-dialog"
    :initial-focus-el="() => search" @update:open="open = $event">
    <div class="logo-search">
      <SearchIcon />
      <input ref="search" v-model="query" type="search" aria-label="Search brands" placeholder="Search brands" autocomplete="off"
        @keydown.enter.prevent="matches.length && choose(matches[0].available)" />
      <small role="status">{{ matches.length }} / {{ companies.length }}</small>
    </div>
    <div class="logo-results" :key="query">
      <button v-for="company in matches" :key="company.company" type="button" :aria-pressed="company.company === current.company"
        @click="choose(company.available)">
        <span class="logo-swatch" aria-hidden="true">
          <span v-if="!thumbnails">{{ company.title[0] }}</span>
          <img v-else-if="thumbnails[company.company]" :src="thumbnails[company.company]" alt=""
            :class="{ wordmark: company.variant === 'standard' }" />
          <AlmaBrand v-else :logo="company.id" :size="company.variant === 'mark' ? 28 : 22" decorative />
        </span>
        <span>{{ company.title }}</span>
      </button>
      <p v-if="!matches.length">No brands found.</p>
    </div>
  </Dialog>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.logo-picker, label { display: grid; min-width: 0; gap: 4px; }
.logo-picker { gap: 6px; grid-template-columns: minmax(0, 1fr); }
label { color: var(--workspace-muted); font: var(--shell-font); }
.trigger, select {
  width: 100%; min-width: 0; min-height: var(--shell-height); padding: 3px 8px; border-radius: 6px; box-sizing: border-box;
  border: 1px solid var(--workspace-border); color: var(--workspace-text); background: var(--workspace-bg);
  font: var(--shell-font); cursor: pointer;
}
select:disabled { cursor: default; color: var(--workspace-muted); }
.trigger, .logo-search { display: flex; align-items: center; gap: 8px; }
.trigger > span:nth-child(2) { text-align: left; flex: 1; overflow-wrap: anywhere; }
.trigger:hover { background: var(--workspace-hover); }
:global(.#{$prefix}-dialog__content.logo-picker-dialog) {
  display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px;
  box-sizing: border-box; padding: 20px; width: min(506px, calc(100vw - 32px));
  max-height: calc(100dvh - 32px); overflow-y: auto; color: var(--#{$prefix}-color-text-primary-fg);
}
.logo-search {
  padding: 8px 10px; border-radius: 8px; font-size: 14px;
  border: 1px solid var(--#{$prefix}-color-separator-default-border);
}
.logo-search:focus-within { outline: 2px solid var(--#{$prefix}-color-focus-border); }
input { flex: 1; min-width: 0; background: none; font: inherit; color: inherit; outline: none; border: 0; }
.logo-results {
  display: grid; align-content: start; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 6px; height: min(52dvh, 382px); overflow-y: auto; overscroll-behavior: contain;
}
.logo-results button {
  display: grid; justify-items: center; align-items: center; grid-template-rows: 36px auto;
  min-height: 78px; padding: 8px 4px; gap: 4px; font: inherit; font-size: 12px;
  color: inherit; background: transparent; border: 1px solid transparent; border-radius: 8px; cursor: pointer;
}
.logo-swatch {
  display: grid; place-items: center; box-sizing: border-box; height: 36px; min-width: 36px;
  padding-inline: 4px; border-radius: 6px; overflow: hidden;
  color: var(--#{$prefix}-color-role-neutral-1000);
  background: var(--#{$prefix}-color-role-neutral-0);
  img { width: 28px; height: 28px; }
  // Standard logos have whitespace above and below the wordmark on a square artboard.
  img.wordmark { width: 76px; height: 36px; object-fit: cover; }
}
.logo-results button:is(:hover, :focus-visible, [aria-pressed=true]) { background: var(--#{$prefix}-color-control-secondary-bg); }
.logo-results button:is(:focus-visible, [aria-pressed=true]) { outline: none; border-color: var(--#{$prefix}-color-focus-border); }
p, small { color: var(--#{$prefix}-color-text-secondary-fg); }
p { grid-column: 1 / -1; text-align: center; }
</style>
