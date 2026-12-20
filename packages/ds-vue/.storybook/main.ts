import type { StorybookConfig } from '@storybook/vue3-vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.ts'],
  staticDirs: [{ from: '../node_modules/alma-icons/icons', to: '/alma-gallery-icons' }],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-vitest'],
  framework: '@storybook/vue3-vite',
  core: { disableTelemetry: true },
};

export default config;
