import type { Preview } from '@storybook/vue3-vite';
import '@fontsource-variable/geist-mono';
import '../src/styles/index.scss';
import './preview.scss';

const preview: Preview = {
  tags: ['autodocs'],
  initialGlobals: { theme: 'light' },
  globalTypes: {
    theme: {
      description: 'Alma theme',
      toolbar: {
        title: 'Theme',
        icon: 'circlehollow',
        dynamicTitle: true,
        items: [
          { value: 'light', title: 'Light', icon: 'sun' },
          { value: 'dark', title: 'Dark', icon: 'moon' },
        ],
      },
    },
  },
  decorators: [(story, context) => {
    document.documentElement.dataset.theme = context.globals.theme === 'dark' ? 'dark' : 'light';
    return { components: { story }, template: '<div class="story-frame"><story /></div>' };
  }],
  parameters: {
    layout: 'padded',
    controls: { expanded: true, matchers: { color: /(color|hex)$/i } },
    backgrounds: { disable: true },
    // Existing components can be inspected in the Accessibility panel without
    // turning a visual catalog into an assertion of WCAG conformance.
    a11y: { test: 'todo' },
    options: { storySort: { order: ['Components'] } },
  },
};

export default preview;
