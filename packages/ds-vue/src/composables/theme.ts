export type Theme = 'light' | 'dark'
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement, appearance: string = theme) {
  root.dataset.theme = appearance
  root.style.colorScheme = theme
}
export function preferredTheme(value: unknown, systemDark: boolean): Theme {
  return value === 'light' || value === 'dark' ? value : systemDark ? 'dark' : 'light'
}
