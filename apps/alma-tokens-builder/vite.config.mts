import { vueIcons } from './scripts/vueIcons.mts';
import { iconLibrary } from './scripts/iconLibrary.mts';
import vue from '@vitejs/plugin-vue';
import { defineConfig, searchForWorkspaceRoot } from 'vite';
import { fileURLToPath } from 'node:url';
import { componentApiDocumentation } from './scripts/componentApi.mts';

const metadata={author:{fullName:'Misha Grebennikov',name:'yamogoo',url:'https://github.com/yamogoo'},release:{date:{year:'2026'}},version:'0.1.0'};

export default defineConfig({
  plugins: [vue(), iconLibrary(), vueIcons(), componentApiDocumentation(fileURLToPath(new URL('../../packages/ds-vue',import.meta.url)))],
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
