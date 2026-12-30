import { createApp, h, reactive, ref, onMounted, defineComponent } from 'vue'
import { Button, Sidebar, provideMaterialScene } from '../src/index'
import MaterialExample from '../src/storybook/theme/MaterialExample.vue'
import '../src/styles/bundle.scss'

const actions = defineComponent({
  setup() {
    const source = ref<HTMLCanvasElement>()
    const pressed = ref(false)
    provideMaterialScene({ source })
    onMounted(() => {
      const ctx = source.value!.getContext('2d')!
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = i % 2 ? '#141414' : '#fcfcfc'
        ctx.fillRect(20 * i, 0, 20, 420)
      }
    })
    return () => h('div', { style: 'height:850px;position:relative' }, [
      h('canvas', { ref: source, width: 750, height: 420 }),
      h(Sidebar, { material: state.preset, width: 210, style: 'position:absolute;top:50px' },
        () => 'Collections'),
      h('div', { style: 'position:absolute;left:240px;top:56px;display:grid;grid-template-columns:repeat(4,auto)' },
        Array.from({ length: state.count }, (_, index) =>
          h(Button, { key: index, material: state.preset, intent: 'neutral', type: 'button',
            disabled: index === 1, pressed: pressed.value, onClick: () => { pressed.value = !pressed.value } },
          { default: () => 'Edit ' + index, 'leading-slot': () => '↶', 'trailing-slot': () => '↗' }))),
    ])
  },
})
const state = reactive({
  actions: false,
  mode: 'light' as const, preset: 'none', count: 1, disabledSource: false, reduced: false,
  config: { materials: { floatingChrome: { refraction: 0, blur: { value: 0, unit: 'px' as const }, frost: 0 } } },
})
Object.assign(window, { state })
createApp({ render: () => state.actions ? h(actions) : h(MaterialExample, { ...state, diagnostics: true }) }).mount('#app')
