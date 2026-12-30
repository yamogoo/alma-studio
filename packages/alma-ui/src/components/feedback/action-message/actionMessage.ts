export type MessageIntent = 'neutral' | 'info' | 'success' | 'warning' | 'danger'
export type MessageDismissReason = 'manual' | 'timeout'

export interface ActionMessageOptions {
  label?: string
  title?: string
  description?: string
  intent?: MessageIntent
  size?: 'sm' | 'md'
  closable?: boolean
  duration?: number
  closeLabel?: string
}

export interface ActionMessageAction {
  id: string
  label: string
  disabled?: boolean
}

export interface ActionMessageItem extends ActionMessageOptions {
  id: string | number
  actions?: readonly ActionMessageAction[]
}
