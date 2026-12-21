import { createApp } from 'vue'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import { createAlmaTauri } from '@alma-tokens/ds-vue/tauri'
import TauriExample from './TauriExample.vue'
import '@alma-tokens/ds-vue/runtime.css'

createApp(TauriExample).use(createAlmaTauri()).mount('#app')
