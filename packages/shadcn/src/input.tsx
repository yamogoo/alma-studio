// Adapted from the pinned shadcn base-nova input. Keep the ref and native
// input attributes on the Field control, independent of the surface.
import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

type InputProps = Omit<React.ComponentPropsWithRef<typeof InputPrimitive>, "size"> & {
  intent?: string
  treatment?: string
  size?: "sm" | "md" | "lg"
  radiusStrategy?: "system" | "full" | "harmonic"
  validation?: "none" | "invalid" | "success" | "warning" | "info"
  state?: "default" | "hover" | "focused" | "pressed" | "disabled"
  leading?: React.ReactNode
  trailing?: React.ReactNode
}

function Input({
  className, type = "text", size, intent, treatment, state, validation = "none",
  radiusStrategy, disabled, leading, trailing, value, defaultValue, onValueChange,
  "aria-invalid": ariaInvalid, ...props
}: InputProps) {
  const invalid = validation === "invalid" || ariaInvalid === true || ariaInvalid === "true"
  const inactive = disabled || state === "disabled"
  const [filled, setFilled] = React.useState(() => String(defaultValue ?? "").length > 0)
  return (
    <div
      className="alma-input"
      data-as="input"
      data-type={type}
      data-size={size}
      data-intent={intent}
      data-treatment={treatment}
      data-radius-strategy={radiusStrategy}
      data-validation={invalid ? "invalid" : validation}
      data-filled={value == null ? filled : String(value).length > 0}
      data-disabled={inactive || undefined}
      data-state={inactive ? "disabled" : state}
      data-static-state={state !== undefined || undefined}
    >
      {leading != null && <span className="alma-input__leading-slot alma-input__leading">{leading}</span>}
      <InputPrimitive
        type={type}
        data-slot="input"
        disabled={inactive}
        aria-invalid={invalid || ariaInvalid}
        value={value}
        defaultValue={defaultValue}
        onValueChange={(next, details) => {
          onValueChange?.(next, details)
          if (value == null && !details.isCanceled) setFilled(next.length > 0)
        }}
        className={context => cn("alma-input__input", typeof className === "function" ? className(context) : className)}
        {...props}
      />
      {trailing != null && <span className="alma-input__trailing-slot alma-input__trailing">{trailing}</span>}
    </div>
  )
}

export { Input, type InputProps }
