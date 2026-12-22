import { vueIcons } from './scripts/vueIcons.mts';
import { iconLibrary } from './scripts/iconLibrary.mts';
import vue from '@vitejs/plugin-vue';
import { defineConfig, searchForWorkspaceRoot } from 'vite';
import { fileURLToPath } from 'node:url';
import { componentApiDocumentation } from './scripts/componentApi.mts';

const metadata={author:{fullName:'Misha Grebennikov',name:'yamogoo',url:'https://github.com/yamogoo'},release:{date:{year:'2026'}},version:'0.1.0'};

// The editor renders its own canvas in a same-origin frame and generates theme styles at runtime.
const headers = {
  'Content-Security-Policy-Report-Only': [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "form-action 'self'",
    "script-src 'self'",
    "worker-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "connect-src 'self' https://api.fontsource.org",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};

export default defineConfig({
  preview: { headers },
  worker: { format: 'es' },
  plugins: [vue(), iconLibrary(), vueIcons(), componentApiDocumentation(fileURLToPath(new URL('../../packages/ds-vue',import.meta.url))), {
    name: 'builder-static-headers',
    apply: 'build',
    generateBundle() {
      const rules = Object.entries(headers).map(([key, value]) => '  ' + key + ': ' + value);
      this.emitFile({ type: 'asset', fileName: '_headers', source: ['/*', ...rules, ''].join('\n') });
    },
  }],
  resolve: { dedupe: ['vue', 'pinia'] },
  define: {
    __AUTHOR_NAME__: JSON.stringify(metadata.author.fullName),
    __AUTHOR_NICNAME__: JSON.stringify(metadata.author.name),
    __AUTHOR_GITHUB__: JSON.stringify(metadata.author.url),
    __APP_RELEASE_YEAR__: JSON.stringify(metadata.release.date.year),
    __APP_VERSION__: JSON.stringify(metadata.version),
    __SPLASH_SCREEN_MIN_LIFE_TIME__: JSON.stringify(''),
  },
  server: { fs: { allow: [searchForWorkspaceRoot(process.cwd())] } },
});
