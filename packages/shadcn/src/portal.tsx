import * as React from "react"

// Portals inherit live token variables from the same boundary as their trigger.
const boundary = "[data-alma-scope],[data-alma-foundation-profile],[data-alma-theme],[data-theme],[data-density],[data-platform],[data-viewport]"
export const PortalTarget = React.createContext<HTMLElement | null>(null)

export function Scope({ children, ...props }: React.ComponentProps<"div">) {
  const [target, setTarget] = React.useState<HTMLElement | null>(null)
  const anchor = React.useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    const scope = node.parentElement?.closest<HTMLElement>(boundary)
    setTarget(scope && scope !== node.ownerDocument.documentElement ? scope : node.ownerDocument.body)
  }, [])
  return (
    <PortalTarget.Provider value={target}>
      <div {...props} ref={anchor}>{children}</div>
    </PortalTarget.Provider>
  )
}
