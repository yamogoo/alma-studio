import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { useTheme } from '@alma-tokens/ds-vue';

import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './interface.scss';
import App from './theme/editor/App.vue';
import './theme/editor/app.scss';
import './theme/editor/layout.scss';
import './theme/editor/workspace.scss';
import './theme/editor/token-editor.scss';
import './theme/editor/specialized-editors.scss';
import './theme/editor/workbench.scss';
import './theme/editor/application-preview.scss';

useTheme({ defaultThemeMode: 'system', systemModeSource: 'os' }).initTheme();

const app = createApp(App)
app.use(createPinia())
app.mount('#app');
