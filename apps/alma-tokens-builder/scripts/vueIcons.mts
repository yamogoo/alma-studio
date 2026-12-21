import type { Plugin } from 'vite';
import { h, type Component } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { collections } from '../src/theme/editor/icons/collections';

// Build previews from the pinned packages. Avoid shipping thousands of Vue
// components or running a separate request for each SVG in the browser.
async function readIcons(source: string): Promise<Record<string, Component>> {
  const module = await import(source);
  return module.icons ?? module;
}

export function vueIcons(): Plugin {
  const id = 'virtual:vue-icons';
  const chunkSize = 256;
  return {
    name: 'vue-icons',
    resolveId(source) {
      if (source === id || source.startsWith(id + '/')) return '\0' + source;
    },
    async load(source) {
      if (source === '\0' + id) {
        const loaders = collections.map(({ value }, index) =>
          `'${value}': () => import('${id}/${index}').then(m => m.default)`);
        return `export default {${loaders.join(',')}}`;
      }
      if (!source.startsWith('\0' + id + '/')) return;
      const [, index, chunk] = source.split('/');
      const icons = await readIcons(collections[Number(index)].value);
      const names = Object.keys(icons).sort();
      if (chunk === undefined) {
        const pages = [];
        for (let start = 0; start < names.length; start += chunkSize) {
          const keys = names.slice(start, start + chunkSize);
          pages.push(`{ names: ${JSON.stringify(keys)}, load: () => import('${id}/${index}/${pages.length}').then(m => m.default) }`);
        }
        return `export default [${pages.join(',')}]`;
      }
      const start = Number(chunk) * chunkSize;
      const images: Record<string, string> = {};
      for (const key of names.slice(start, start + chunkSize)) {
        images[key] = await renderToString(h(icons[key]));
      }
      return `export default ${JSON.stringify(images)}`;
    },
  };
}
