"use client"

// Adapted from the reviewed shadcn base-nova Select. Keep all interactive
// primitives and public slots. The recipe owns presentation and Geometry.
import * as React from "react"
import { Select as SelectPrimitive } from "@base-ui/react/select"
import { cn } from "cn"
import { ChevronDownIcon, CheckIcon, ChevronUpIcon } from "lucide-react"
import { PortalTarget, Scope } from "./portal.js"

function classes<State>(base: string, value: string | ((state: State) => string | undefined) | undefined) {
  return typeof value === "function" ? (state: State) => cn(base, value(state)) : cn(base, value)
}

type Radius = "system" | "full" | "harmonic"

function Select<Value, Multiple extends boolean | undefined = false>({
  radiusStrategy, ...props
}: SelectPrimitive.Root.Props<Value, Multiple> & { radiusStrategy?: Radius }) {
  return (
    <Scope className="alma-select" data-radius-strategy={radiusStrategy}>
      <SelectPrimitive.Root<Value, Multiple> {...props} />
    </Scope>
  )
}

function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
  return <SelectPrimitive.Group data-slot="select-group" className={classes("alma-select__group", className)} {...props}/>
}

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
  return <SelectPrimitive.Value data-slot="select-value" className={classes("alma-select__value", className)} {...props}/>
}

function SelectTrigger({
  className, children, indicator = <ChevronDownIcon/>, ...props
}: SelectPrimitive.Trigger.Props & { indicator?: React.ReactElement }) {
  return (
    <SelectPrimitive.Trigger data-slot="select-trigger" className={classes("alma-select__trigger", className)} {...props}>
      {children}
      <SelectPrimitive.Icon className="alma-select__indicator" render={indicator}/>
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({
  className, children, side = "bottom", sideOffset = 4, align = "center", alignOffset = 0,
  alignItemWithTrigger = true, ...props
}: SelectPrimitive.Popup.Props &
  Pick<SelectPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset" | "alignItemWithTrigger">) {
  const target = React.useContext(PortalTarget)
  if (!target) return null
  return (
    <SelectPrimitive.Portal container={target} className="alma-select">
      <SelectPrimitive.Positioner
        side={side} sideOffset={sideOffset} align={align} alignOffset={alignOffset}
        alignItemWithTrigger={alignItemWithTrigger} className="alma-select__positioner"
      >
        <SelectPrimitive.Popup
          data-slot="select-content" data-align-trigger={alignItemWithTrigger}
          className={classes("alma-select__content", className)} {...props}
        >
          <SelectScrollUpButton/>
          <SelectPrimitive.List className="alma-select__list">{children}</SelectPrimitive.List>
          <SelectScrollDownButton/>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

function SelectLabel({ className, ...props }: SelectPrimitive.GroupLabel.Props) {
  return <SelectPrimitive.GroupLabel data-slot="select-label" className={classes("alma-select__group-label", className)} {...props}/>
}

function SelectItem({
  className, children, indicator = <CheckIcon/>, ...props
}: SelectPrimitive.Item.Props & { indicator?: React.ReactNode }) {
  return (
    <SelectPrimitive.Item data-slot="select-item" className={classes("alma-select__item", className)} {...props}>
      <SelectPrimitive.ItemText className="alma-select__item-label">{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator render={<span className="alma-select__indicator"/>}>
        {indicator}
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}

function SelectSeparator({ className, ...props }: SelectPrimitive.Separator.Props) {
  return <SelectPrimitive.Separator data-slot="select-separator" className={classes("alma-select__separator", className)} {...props}/>
}

function SelectScrollUpButton({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.ScrollUpArrow>) {
  return (
    <SelectPrimitive.ScrollUpArrow data-slot="select-scroll-up-button" className={classes("alma-select__scroll", className)} {...props}>
      {children ?? <ChevronUpIcon/>}
    </SelectPrimitive.ScrollUpArrow>
  )
}

function SelectScrollDownButton({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.ScrollDownArrow>) {
  return (
    <SelectPrimitive.ScrollDownArrow data-slot="select-scroll-down-button" className={classes("alma-select__scroll", className)} {...props}>
      {children ?? <ChevronDownIcon/>}
    </SelectPrimitive.ScrollDownArrow>
  )
}

export {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectScrollDownButton,
  SelectScrollUpButton, SelectSeparator, SelectTrigger, SelectValue,
}
