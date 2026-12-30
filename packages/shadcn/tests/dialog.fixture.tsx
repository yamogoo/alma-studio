import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { DirectionProvider } from '@alma-tokens/shadcn'
import {
  Button, Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription,
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@alma-tokens/shadcn'

interface Example { id: string, name: string, controlled: boolean }
interface Fixture {
  cases: Example[]
  description: string
  nested: { label: string, initial: string }
  items: { label: string, value: string, disabled?: boolean }[]
}
export const events: string[] = []
function ExampleDialog({ example, fixture }: { example: Example, fixture: Fixture }) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(fixture.nested.initial)
  return (
    <Dialog {...(example.controlled && { open })} onOpenChange={next => {
      events.push(next ? 'dialog.open' : 'dialog.close')
      setOpen(next)
    }}>
      <DialogTrigger render={<Button intent="neutral" size="md" treatment="solid"/>}>{example.name}</DialogTrigger>
      <DialogContent>
        <DialogTitle>{example.name}</DialogTitle>
        <DialogDescription>{fixture.description}</DialogDescription>
        <Select<string> items={fixture.items} value={value}
          onOpenChange={next => events.push(next ? 'list.open' : 'list.close')}
          onValueChange={next => { if (next != null) { events.push(next); setValue(next) } }}>
          <SelectTrigger aria-label={fixture.nested.label}><SelectValue/></SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {fixture.items.map(item => <SelectItem key={item.value} value={item.value} disabled={item.disabled}>{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </DialogContent>
    </Dialog>
  )
}
let root: ReturnType<typeof createRoot>
export function mount({ examples }: { examples: Fixture }) {
  root = createRoot(document.querySelector('#app')!)
  root.render(
    <div data-theme="dark">
      {examples.cases.map((example, i) => {
        const dir = i ? 'rtl' : 'ltr'
        return <DirectionProvider key={example.id} direction={dir}>
          <section id={example.id} dir={dir} data-theme="light" data-density="default">
            <ExampleDialog example={example} fixture={examples}/>
          </section>
        </DirectionProvider>
      })}
    </div>
  )
}
export function dispose() { root.unmount() }
