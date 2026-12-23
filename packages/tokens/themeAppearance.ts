/** Resolve one named collection. A local default also supersedes a parent's mode-specific value. */
export function resolveAppearanceValues<T>(
  inherited: Readonly<Record<string, T>> | undefined,
  defaults: Readonly<Record<string, T>> | undefined,
  overrides: Readonly<Record<string, T>> | undefined,
): Record<string, T> {
  return { ...inherited, ...defaults, ...overrides }
}

export type RoleBindings = Readonly<Record<string, string>>

export function validateRoleBindings(bindings: RoleBindings | undefined, path: string,
  hasPalette: (name: string) => boolean, hasRole?: (name: string) => boolean) {
  if (bindings === undefined) return
  if (!bindings || typeof bindings !== 'object' || Array.isArray(bindings)) throw Error(path + ': expected object')
  for (const [role, palette] of Object.entries(bindings)) {
    if (hasRole && !hasRole(role)) throw Error(path + ': unknown role ' + role)
    if (typeof palette !== 'string' || !hasPalette(palette))
      throw Error(path + ': Unknown palette for ' + role + ': ' + palette)
  }
}
