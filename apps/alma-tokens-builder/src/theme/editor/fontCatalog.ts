import { defineStore } from 'pinia';
import { computed, markRaw, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useThemeBuilderStore } from './store';

const bundled = ['Geist', 'Geist Mono'];
const fallback = [...bundled, 'Arial', 'Inter', 'Roboto', 'IBM Plex Sans', 'IBM Plex Mono'];
const catalogUrl = 'https://api.fontsource.org/v1/fonts?type=google';

type GoogleFont = { family: string; weights: number[]; variable: boolean; styles: string[]; type: string };

export function googleFontCatalog(data: unknown) {
  const catalog = new Map<string, GoogleFont>();
  if (!Array.isArray(data)) return catalog;
  for (const font of data) {
    if (font?.type !== 'google' || typeof font.family !== 'string' || !font.family.trim()
      || !Array.isArray(font.weights) || !font.weights.length
      || !font.weights.every((weight: number) => Number.isInteger(weight) && weight > 0 && weight <= 1000)
      || !Array.isArray(font.styles) || !font.styles.length) continue;
    catalog.set(font.family.toLowerCase(), font);
  }
  return catalog;
}

export function googleFontUrl(font: GoogleFont) {
  const weights = [...new Set(font.weights)].sort((a, b) => a - b);
  const italic = !font.styles.includes('normal');
  const values = font.variable && weights.length > 1 ? [`${weights[0]}..${weights.at(-1)}`] : weights;
  const axis = italic ? 'ital,wght' : 'wght';
  const styles = values.map(value => italic ? `1,${value}` : value).join(';');
  const url = new URL('https://fonts.googleapis.com/css2');
  url.searchParams.set('family', `${font.family}:${axis}@${styles}`);
  url.searchParams.set('display', 'swap');
  return url.href;
}

export function fontOptions(authored: string[], local: string[], google: Map<string, GoogleFont>) {
  // Keep the exact spelling of existing values, including imported project fonts.
  const names = new Set(authored);
  const known = new Set(authored.map(name => name.toLowerCase()));
  for (const name of [...fallback, ...local, ...Array.from(google.values(), font => font.family)]) {
    if (!known.has(name.toLowerCase())) names.add(name);
    known.add(name.toLowerCase());
  }
  return [...names].sort((a, b) => a.localeCompare(b)).map(value => ({ value, label: value }));
}

export const useFontCatalog = defineStore('font-catalog', () => {
  const store = useThemeBuilderStore();
  const google = shallowRef(new Map<string, GoogleFont>());
  const local = shallowRef<string[]>([]);
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const localStatus = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const browser = window as Window & { queryLocalFonts?: () => Promise<{ family: string }[]> };
  const supportsLocal = typeof browser.queryLocalFonts === 'function';

  async function load() {
    if (status.value === 'loading' || status.value === 'ready') return;
    status.value = 'loading';
    try {
      const response = await fetch(catalogUrl, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error('Font catalog unavailable');
      const fonts = googleFontCatalog(await response.json());
      if (!fonts.size) throw new Error('Empty font catalog');
      google.value = fonts;
      status.value = 'ready';
    } catch {
      status.value = 'error';
    }
  }

  async function loadLocal() {
    if (!browser.queryLocalFonts || localStatus.value === 'loading') return;
    localStatus.value = 'loading';
    try {
      const faces = await browser.queryLocalFonts();
      local.value = [...new Set(faces.map(face => face.family))];
      localStatus.value = local.value.length ? 'ready' : 'error';
    } catch {
      localStatus.value = 'error';
    }
  }

  const selected = computed<string[]>(previous => {
    const { displayFont, headingFont, sansFont, monoFont } = store.config.typography;
    const names = [...new Set([displayFont, headingFont ?? sansFont, sansFont, monoFont,
      ...store.generated.typography.map(row => row.fontFamily)])];
    return previous?.length === names.length && names.every((name, i) => name === previous[i]) ? previous : names;
  });
  const options = computed(() => markRaw(fontOptions(selected.value, local.value, google.value)));

  // The browser loads only the faces used by the preview. Never send custom family names.
  const links = new Map<string, HTMLLinkElement>();
  const failed = ref(new Set<string>());
  watch([selected, google, local], ([families, catalog, installed]) => {
    const available = new Set([...bundled, ...installed].map(name => name.toLowerCase()));
    const requested = new Set(families.map(name => name.toLowerCase()).filter(name => !available.has(name)));
    for (const [key, link] of links) {
      if (requested.has(key)) continue;
      link.remove();
      links.delete(key);
      failed.value.delete(key);
    }
    for (const key of requested) {
      const font = catalog.get(key);
      if (!font || links.has(key)) continue;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = googleFontUrl(font);
      link.onerror = () => { if (links.get(key) === link) failed.value.add(key); };
      links.set(key, link);
      document.head.append(link);
    }
  }, { immediate: true });
  onScopeDispose(() => { for (const link of links.values()) link.remove(); });

  return { options, status, load, supportsLocal, localStatus, loadLocal, failed };
});
