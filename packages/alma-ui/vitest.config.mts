import { defineConfig, mergeConfig } from 'vitest/config';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import viteConfig from './vite.config';

// The addon assigns a single project name when launched from the Storybook UI.
// CLI and CI runs use two projects to check every story in both themes.
const themes = process.env.VITEST_STORYBOOK === 'true' ? ['light'] : ['light', 'dark'];

export default mergeConfig(viteConfig, defineConfig({
  resolve: { dedupe: ['vue', '@vue/runtime-core', '@vue/runtime-dom', '@vue/reactivity', '@vue/shared'] },
  test: {
    maxWorkers: 2,
    projects: themes.map((theme) => ({
      extends: true,
      plugins: [storybookTest({
        configDir: new URL('./.storybook', import.meta.url).pathname,
        storybookScript: 'pnpm storybook',
        initialGlobals: { theme },
      })],
      test: {
        name: `storybook-${theme}`,
        browser: {
          enabled: true,
          headless: true,
          provider: playwright({
            launchOptions: {
              executablePath: process.env.STORYBOOK_CHROMIUM_EXECUTABLE_PATH || undefined,
            },
          }),
          instances: [{ browser: 'chromium' as const }],
        },
      },
    })),
  },
}));
