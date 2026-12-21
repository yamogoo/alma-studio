import { createApp, h, ref } from 'vue'
import {
  Avatar, Badge, Button, Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, Checkbox, CodeBlock, CodeBlockContent, Icon, Input, InputOTP, Kbd, NativeSelect,
  ProgressBar, Resizable, ResizablePanelGroup, ResizablePanel, ResizableHandle, Select, Switch, Textarea, Trace,
  TraceCollapsible, TraceCollapsibleTrigger, TraceCollapsibleContent, TraceLine, TraceTitle, TraceIcon,
} from '../src'

const size = ref([35, 65])
const output = '<b>untracked</b>\n' + 'folder/'.repeat(40)
createApp({
  render: () => [
    h(Trace, {}, () => h(TraceCollapsible, {}, () => [
      h(TraceCollapsibleTrigger, {}, () => h(TraceLine, {}, () => [
        h(TraceIcon, {}, () => h(Icon, { name: 'console' })),
        h(TraceTitle, {}, () => 'Ran git status --short'),
      ])),
      h(TraceCollapsibleContent, {}, () => h(CodeBlock, { size: 'sm' }, () =>
        h(CodeBlockContent, { wrap: true }, () => output))),
    ])),
    h(ResizablePanelGroup, {
      size: size.value, 'onUpdate:size': (value: number[]) => { size.value = value },
      style: { width: '100%', height: '200px' },
    }, () => [
      h(ResizablePanel, { minSize: 20 }, () => 'Files'),
      h(ResizableHandle, { label: 'Resize files', withHandle: true }),
      h(ResizablePanel, { minSize: 25 }, () => h(Resizable, { orientation: 'vertical', label: 'Resize preview' }, {
        first: () => 'Preview', second: () => 'Output',
      })),
    ]),
    h(Button, {}, () => 'Button'), h(Badge, {}, () => 'Badge'), h(Avatar, { label: 'Jane' }),
    h(Input), h(Textarea), h(Checkbox), h(Kbd, {}, () => 'K'), h(Switch, { label: 'Switch' }),
    h(NativeSelect), h(Select, { items: [], modelValue: '' }), h(InputOTP, { label: 'Pin' }),
    h(Card, {}, () => [
      h(CardHeader, {}, () => [h(CardTitle, {}, () => 'Title'), h(CardDescription, {}, () => 'Description')]),
      h(CardContent, {}, () => 'Body'), h(CardFooter, {}, () => 'Footer'),
    ]), h(ProgressBar, { value: 0.4 }),
  ],
}).mount('#app')
