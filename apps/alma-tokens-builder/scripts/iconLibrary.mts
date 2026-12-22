import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { brandFullNames } from 'alma-brands/metadata';
import { sections } from '../src/theme/editor/icons/iconLibrary';

// One lazy module per section keeps thousands of individual SVG requests out of dev and production.
export function iconLibrary(): Plugin {
  const id = 'virtual:alma-icon-library';
  const thumbnails = 'virtual:alma-logo-thumbnails';
  return {
    name: 'alma-icon-library',
    resolveId(source) {
      if (source === thumbnails || source === id || source.startsWith(id + '/')) return '\0' + source;
    },
    load(source) {
      if (source === '\0' + thumbnails) {
        // Match the picker's first published artwork per company. Keep each SVG's IDs isolated.
        const images: Record<string, string> = {};
        for (const key of brandFullNames) {
          const [company] = key.split('_');
          if (Object.hasOwn(images, company)) continue;
          const file = new URL(import.meta.resolve(`alma-brands/icons/svg/${key}.svg`));
          images[company] = 'data:image/svg+xml,' + encodeURIComponent(readFileSync(file, 'utf8'));
        }
        return `export default ${JSON.stringify(images)}`;
      }
      if (source === '\0' + id) {
        const loaders = sections.map(({ title }, index) =>
          `${JSON.stringify(title)}: () => import('${id}/${index}').then(module => module.default)`);
        return `export default {${loaders.join(',')}}`;
      }
      if (!source.startsWith('\0' + id + '/')) return;
      const section = sections[Number(source.split('/').pop())];
      const images: Record<string, string> = {};
      for (const { variants } of section.rows) {
        for (const key of variants) {
          if (!key) continue;
          const file = new URL(import.meta.resolve(`alma-icons/icons/svg/${key}.svg`));
          images[key] = readFileSync(file, 'utf8');
        }
      }
      return `export default ${JSON.stringify(images)}`;
    },
  };
}
