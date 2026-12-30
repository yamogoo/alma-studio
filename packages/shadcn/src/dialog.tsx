"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cn } from "cn"
import { XIcon } from "lucide-react"
import { Button } from "./button.js"
import { PortalTarget, Scope } from "./portal.js"

// Adapted from the reviewed shadcn base-nova Dialog.
function Dialog<Payload = unknown>(props: DialogPrimitive.Root.Props<Payload>) {
  return (
    <Scope className="alma-dialog">
      <DialogPrimitive.Root data-slot="dialog" {...props}/>
    </Scope>
  )
}

function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props}/>
}

function DialogPortal({ container, ...props }: DialogPrimitive.Portal.Props) {
  const target = React.useContext(PortalTarget)
  if (!container && !target) return null
  return <DialogPrimitive.Portal data-slot="dialog-portal" container={container ?? target} {...props}/>
}

function DialogClose(props: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props}/>
}

function DialogOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop data-slot="dialog-overlay" data-dialog-surface=""
      className={state => cn("alma-dialog__backdrop", typeof className === "function" ? className(state) : className)}
      {...props}/>
  )
}

function DialogContent({
  className, children, showCloseButton = true, closeLabel = "Close", closeIcon, ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
  closeLabel?: string
  closeIcon?: React.ReactNode
}) {
  return (
    <DialogPortal>
      <DialogOverlay/>
      <div className="alma-dialog__positioner" data-dialog-surface="">
        <DialogPrimitive.Popup data-slot="dialog-content" data-dialog-surface="" data-alma-scope=""
          className={state => cn("alma-dialog__content", typeof className === "function" ? className(state) : className)}
          {...props}>
          {children}
          {showCloseButton && (
            <DialogClose aria-label={closeLabel} render={<Button size="sm" treatment="outline" className="alma-dialog__close"/>}>
              {closeIcon ?? <XIcon className="alma-button__icon" aria-hidden="true"/>}
            </DialogClose>
          )}
        </DialogPrimitive.Popup>
      </div>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="dialog-header" className={cn("alma-dialog__header", className)} {...props}/>
}

function DialogFooter({
  className, showCloseButton = false, closeLabel = "Close", children, ...props
}: React.ComponentProps<"div"> & { showCloseButton?: boolean, closeLabel?: string }) {
  return (
    <div data-slot="dialog-footer" className={cn("alma-dialog__footer", className)} {...props}>
      {children}
      {showCloseButton && <DialogClose render={<Button treatment="outline"/>}>{closeLabel}</DialogClose>}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return <DialogPrimitive.Title data-slot="dialog-title"
    className={state => cn("alma-dialog__title", typeof className === "function" ? className(state) : className)}
    {...props}/>
}

function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  return <DialogPrimitive.Description data-slot="dialog-description"
    className={state => cn("alma-dialog__description", typeof className === "function" ? className(state) : className)}
    {...props}/>
}

export { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader,
  DialogOverlay, DialogPortal, DialogTitle, DialogTrigger }
