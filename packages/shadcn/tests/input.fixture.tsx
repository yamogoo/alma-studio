import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Input, type InputProps } from '@alma-tokens/shadcn'

type Example = InputProps & { id: string, label: string, controlled?: boolean }
function ExampleInput({ id, label, controlled, ...props }: Example) {
  const [value, setValue] = useState('')
  const [changes, setChanges] = useState(0)
  return <Input {...props} id={id} aria-label={label} placeholder={label}
    leading={id === 'title' ? <span aria-hidden="true">@</span> : undefined}
    value={controlled ? value : undefined} data-changes={changes}
    onValueChange={next => {
      if (controlled) setValue(next)
      setChanges(count => count + 1)
    }}/>
}
export function mount({ examples }: { examples: Example[] }) {
  createRoot(document.querySelector('#app')!).render(
    <div data-theme="light">
      <button id="before">Before</button>
      {examples.map(example => <ExampleInput {...example} key={example.id}/>)}
    </div>
  )
}
