import { createRoot } from 'react-dom/client'
import { Check } from 'lucide-react'
import { Button, type ButtonProps } from '@alma-tokens/shadcn'

type Example = ButtonProps & { id: string, label: string }
export function mount({ examples }: { examples: Example[] }) {
  createRoot(document.querySelector('#app')!).render(
    <div data-theme="light">
      <button id="before">Before</button>
      {examples.map(({id, label, ...props}) => (
        <Button {...props} key={id} id={id}
          render={id === 'submit' ? <button data-composed="true" /> : undefined}
          leading={id === "submit" ? <Check className="alma-button__icon" aria-hidden="true"/> : undefined}
          onClick={event => {
            const node = event.currentTarget
            node.dataset.clicks = String(Number(node.dataset.clicks || 0) + 1)
          }}>{label}</Button>
      ))}
    </div>
  )
}
