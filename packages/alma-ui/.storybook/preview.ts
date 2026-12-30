import type { Preview } from '@storybook/vue3-vite';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import { computed } from 'vue';
import { MotionProvider } from '../src/composables/motion';
import '../src/styles/index.scss';
import './preview.scss';

const preview: Preview = {
  tags: ['autodocs'],
  initialGlobals: { theme: 'light', motionDriver: 'motion' },
  globalTypes: {
    motionDriver: {
      description: 'Animation driver',
      toolbar: {
        title: 'Motion',
        icon: 'play',
        dynamicTitle: true,
        items: [
          { value: 'motion', title: 'Motion' },
          { value: 'css', title: 'CSS only' },
        ],
      },
    },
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
    return {
      components: { story, MotionProvider },
      setup: () => ({ enabled: computed(() => context.globals.motionDriver !== 'css') }),
      template: '<MotionProvider :enabled="enabled"><div class="story-frame"><story /></div></MotionProvider>',
    };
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
