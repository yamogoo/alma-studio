import { DirectionProvider } from '@base-ui/react/direction-provider'
import { flushSync } from 'react-dom'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@alma-tokens/shadcn'

interface Example { label: string, initial: string, controlled?: boolean, disabled?: boolean }
interface Item { value: string, label: string, disabled?: boolean }
export const events: string[] = []
function ExampleSelect({ example, items }: { example: Example, items: Item[] }) {
  const [selected, setSelected] = useState(example.initial)
  return (
    <Select<string> items={items} disabled={example.disabled}
      {...(example.controlled ? { value: selected } : { defaultValue: example.initial })}
      onOpenChange={open => events.push(open ? 'open' : 'close')}
      onValueChange={value => {
        if (value != null) {
          events.push(value)
          setSelected(value)
        }
      }}>
      <SelectTrigger aria-label={example.label}><SelectValue/></SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        {items.map(item => <SelectItem key={item.value} value={item.value} disabled={item.disabled}>{item.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
export let direction: (dir: 'ltr' | 'rtl') => void
function Preview({ cases, items }: { cases: Example[], items: Item[] }) {
  const [dir, setDir] = useState<'ltr' | 'rtl'>('ltr')
  direction = next => flushSync(() => setDir(next))
  return (
    <div data-theme="dark">
      <DirectionProvider direction={dir}>
        <section data-theme="light" id="nested" dir={dir}>
          <button id="before">Before</button>
          {cases.map(example => <ExampleSelect example={example} items={items} key={example.label}/>)}
          <button id="after">After</button>
        </section>
      </DirectionProvider>
    </div>
  )
}
export function mount({ examples }: { examples: { cases: Example[], items: Item[] } }) {
  createRoot(document.querySelector('#app')!).render(<Preview {...examples}/>)
}
