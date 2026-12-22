import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { useTheme } from '@alma-tokens/ds-vue';

import '@fontsource-variable/geist';
import './interface.scss';
import Projects from './Projects.vue';
import { inProjects, projectId } from './draftStorage';
import App from './theme/editor/WorkspaceRoot.vue';
import './theme/editor/app.scss';
import './theme/editor/layout.scss';
import './theme/editor/workspace.scss';
import './theme/editor/tokenEditor.scss';
import './theme/editor/specializedEditors.scss';
import './theme/editor/workbench.scss';
import './theme/editor/applicationPreview.scss';
import './theme/editor/shellControls.scss';

useTheme({ defaultThemeMode: 'system', systemModeSource: 'os' }).initTheme();

const app = createApp(inProjects && !projectId ? Projects : App)
app.use(createPinia())
app.mount('#app');
