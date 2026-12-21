import { createPinia, setActivePinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';
import { fontOptions, googleFontCatalog, googleFontUrl, useFontCatalog } from '../src/theme/editor/fontCatalog';

const display = { type: 'google', family: 'Audiowide', weights: [400], styles: ['normal'], variable: false };
const mono = { ...display, family: 'Fira Code', weights: [300, 400, 500, 600, 700], variable: true };
const catalog = googleFontCatalog([display, mono]);
const project = reactive({
  config: { typography: { displayFont: 'AudioWide', sansFont: 'Geist', monoFont: 'Geist Mono' } },
  generated: { typography: [{ fontFamily: 'Private Font' }, { fontFamily: 'Fira Code' }] },
});
vi.mock('../src/theme/editor/store', () => ({ useThemeBuilderStore: () => project }));

afterEach(() => vi.unstubAllGlobals());

describe('font catalog', () => {
  it('keeps authored names and merges installed families and valid Google Fonts without duplicates', () => {
    const fonts = googleFontCatalog([display, mono, null, {}, { ...display, type: 'other', family: 'Other' },
      { ...display, family: 'Broken', weights: [NaN] }]);
    expect(fonts.size).toBe(2);
    const names = fontOptions(['AudioWide', 'Private Font'], ['Local Font', 'Local Font', 'geist'], fonts)
      .map(item => item.value);
    expect(names).toContain('Private Font');
    expect(names).toContain('Fira Code');
    expect(names.filter(name => name.toLowerCase() === 'audiowide')).toEqual(['AudioWide']);
    expect(names.filter(name => name === 'Local Font')).toHaveLength(1);
    expect(names.filter(name => name.toLowerCase() === 'geist')).toEqual(['Geist']);
  });

  it('uses the supported variable range or sorted static weights for each family', () => {
    const family = (font: typeof display) => new URL(googleFontUrl(font)).searchParams.get('family');
    expect(family(display)).toBe('Audiowide:wght@400');
    expect(family(mono)).toBe('Fira Code:wght@300..700');
    expect(family({ ...display, family: 'Lato', weights: [700, 400, 400] })).toBe('Lato:wght@400;700');
    expect(family({ ...display, family: 'Molle', styles: ['italic'] })).toBe('Molle:ital,wght@1,400');
    expect(new URL(googleFontUrl(display)).searchParams.get('display')).toBe('swap');
  });

  it('retries on failure and only links selected, non-local catalog families', async () => {
    setActivePinia(createPinia());
    const queryLocalFonts = vi.fn().mockRejectedValueOnce(new Error('denied'))
      .mockResolvedValue([{ family: 'Fira Code' }, { family: 'Local Font' }]);
    const fetch = vi.fn().mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(Response.json([...catalog.values(), { ...display, family: 'Geist' }, { ...display, family: 'Unused' }]));
    const links = new Set<HTMLLinkElement>();
    vi.stubGlobal('window', { queryLocalFonts });
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('document', {
      createElement: () => ({ remove() { links.delete(this as unknown as HTMLLinkElement); } }),
      head: { append: (link: HTMLLinkElement) => links.add(link) },
    });
    const fonts = useFontCatalog();
    await fonts.load();
    expect(fonts.status).toBe('error');
    expect(fonts.options.some(item => item.value === 'Private Font')).toBe(true);
    await Promise.all([fonts.load(), fonts.load()]);
    await nextTick();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(queryLocalFonts).not.toHaveBeenCalled();
    expect([...links].map(link => new URL(link.href).searchParams.get('family'))).toEqual([
      'Audiowide:wght@400', 'Fira Code:wght@300..700',
    ]);
    await fonts.loadLocal();
    expect(fonts.localStatus).toBe('error');
    await fonts.loadLocal();
    await nextTick();
    expect(fonts.options.some(item => item.value === 'Local Font')).toBe(true);
    expect(links.size).toBe(1);
    project.config.typography.displayFont = 'Geist';
    await nextTick();
    expect(links.size).toBe(0);
    fonts.$dispose();
  });
});
