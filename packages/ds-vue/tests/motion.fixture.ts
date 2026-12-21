import { createApp, h, ref } from 'vue'
import {
  AnimatedContainer, Beam, MotionProvider, PageTransition, ProgressBar, SegmentedControl,
  Spinner, Switch, createAlmaMotion, Dialog,
} from '../src'

const enabled = ref(false)
const second = ref(false)
const opened = ref(false)
const items = [{ value: 'a', label: 'First' }, { value: 'b', label: 'Second choice' }]
const app = createApp({
  setup: () => () => h('main', [
    h('button', { id: 'toggle', onClick: () => { second.value = !second.value } }, 'Change'),
    h('button', { id: 'engine', onClick: () => { enabled.value = !enabled.value } }, 'Switch driver'),
    h('button', { id: 'open', onClick: () => { opened.value = true } }, 'Open'),
    h(Beam, { id: 'beam', paused: second.value, duration: 2000 }),
    h(Spinner, { id: 'spin', label: 'Waiting' }),
    h(MotionProvider, { enabled: false }, () => h(Spinner, { id: 'local' })),
    h(ProgressBar, { id: 'progress', value: second.value ? 0.5 : undefined }),
    h(Switch, { modelValue: second.value, label: 'Active' }),
    h(SegmentedControl, { modelValue: second.value ? 'b' : 'a', items, label: 'Choice' }),
    h(AnimatedContainer, { id: 'resize' }, () => h('div', { style: { height: second.value ? '120px' : '40px' } })),
    h(AnimatedContainer, { id: 'local-resize', driver: 'css' }, () => h('div', { style: { height: second.value ? '90px' : '30px' } })),
    h(PageTransition, { direction: 'forward' }, () => h('div', { key: Number(second.value), class: 'page' }, second.value ? 'Second' : 'First')),
    h(Dialog, { open: opened.value, title: 'Settings', 'onUpdate:open': (v: boolean) => { opened.value = v } }, () => 'Details'),
  ]),
})
if (location.search === '?css') app.use(createAlmaMotion({ enabled }))
app.mount('#app')
