// Adapted from the pinned shadcn base-nova button. Alma owns the visual axes.
import type { ComponentPropsWithRef, ReactNode } from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva("alma-button", {
  variants: {
    size: { sm: "alma-button--sm", md: "alma-button--md", lg: "alma-button--lg", xl: "alma-button--xl" },
  },
})

type ButtonProps = ComponentPropsWithRef<typeof ButtonPrimitive> & {
  intent?: string
  treatment?: string
  size?: "sm" | "md" | "lg" | "xl"
  radiusStrategy?: "system" | "full" | "harmonic"
  insetInlineStart?: "default" | "insetVertical"
  insetInlineEnd?: "default" | "insetVertical"
  /** Omit for a momentary button. */
  pressed?: boolean
  /** Optional simulation. Live interaction is native when omitted. */
  state?: "default" | "hover" | "pressed" | "focused" | "selected" | "disabled"
  leading?: ReactNode
  trailing?: ReactNode
}

function Button({
  className, children, leading, trailing, size, intent, treatment, radiusStrategy,
  insetInlineStart, insetInlineEnd, pressed, disabled, state, ...props
}: ButtonProps) {
  // Omitted facets match the defaults of the installed recipe, including custom projects.
  return (
    <ButtonPrimitive
      data-slot="button"
      data-size={size}
      data-intent={intent}
      data-treatment={treatment}
      data-radius-strategy={radiusStrategy}
      data-inset-inline-start={insetInlineStart}
      data-inset-inline-end={insetInlineEnd}
      data-static-state={state !== undefined || undefined}
      data-state={disabled ? "disabled" : state}
      disabled={disabled || state === "disabled"}
      aria-pressed={pressed ?? (state === "selected" || undefined)}
      className={value => cn(buttonVariants({ size }), typeof className === "function" ? className(value) : className)}
      {...props}
    >
      {leading != null && <span className="alma-button__slot" data-slot="leading">{leading}</span>}
      {children != null && <span className="alma-button__label">{children}</span>}
      {trailing != null && <span className="alma-button__slot" data-slot="trailing">{trailing}</span>}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants, type ButtonProps }
