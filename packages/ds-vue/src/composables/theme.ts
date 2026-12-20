export type Theme = 'light' | 'dark'
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement) {
  root.dataset.theme = theme
  root.style.colorScheme = theme
}
export function preferredTheme(value: unknown, systemDark: boolean): Theme {
  return value === 'light' || value === 'dark' ? value : systemDark ? 'dark' : 'light'
}
