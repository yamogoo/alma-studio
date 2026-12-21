import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { componentApiDocumentation } from './scripts/componentApi.mts';

export default defineConfig({
  plugins: [componentApiDocumentation(fileURLToPath(new URL('../../packages/ds-vue', import.meta.url)))],
  test: { include: ['tests/**/*.spec.ts'] },
});
