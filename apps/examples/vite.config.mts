import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig, searchForWorkspaceRoot } from 'vite';

export default defineConfig(({ mode }) => ({
  plugins: [vue()],
  ...(mode === 'tauri' ? {
    root: fileURLToPath(new URL('./tauri/', import.meta.url)),
    build: { outDir: fileURLToPath(new URL('./tauri/dist/', import.meta.url)), emptyOutDir: true },
  } : {}),
  resolve: { dedupe: ['vue'] },
  server: { fs: { allow: [searchForWorkspaceRoot(process.cwd())] } },
}));
