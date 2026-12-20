export type MenuValue = string | number

export interface MenuItem {
  value: MenuValue
  label: string
  metaLabel?: string
  disabled?: boolean
  hidden?: boolean
  dividerBefore?: boolean
  groupTitle?: string
}
