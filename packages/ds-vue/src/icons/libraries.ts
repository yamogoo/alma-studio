import { computed, inject, provide, toRaw, type Component, type ComputedRef, type InjectionKey } from 'vue'

export interface IconLibrary {
  readonly name: string
  readonly icons: Readonly<Record<string, Component>>
}

/** Keep only the components explicitly imported by the application. */
export function defineIconLibrary<const N extends string, const K extends string>(
  name: N, icons: Readonly<Record<K, Component>>,
) {
  if (!/^[a-z][a-z0-9-]*$/.test(name) || name === 'alma') {
    throw Error(`Invalid or reserved icon library name "${name}"`)
  }
  for (const [key, component] of Object.entries(icons)) {
    if (!key || key.includes(':') || !component || !['object', 'function'].includes(typeof component)) {
      throw Error(`Expected a Vue icon component at ${name}:${key}`)
    }
  }
  return Object.freeze({
    name,
    icons: Object.freeze({ ...icons }),
    icon: (key: K): `${N}:${K}` => `${name}:${key}`,
  })
}

const key: InjectionKey<ComputedRef<ReadonlyMap<string, IconLibrary>>> = Symbol('Alma icon libraries')

export function provideIconLibraries(read: () => readonly IconLibrary[] | undefined) {
  const parent = inject(key, null)
  provide(key, computed(() => {
    const libraries = new Map(parent?.value)
    for (const library of read() ?? []) libraries.set(library.name, library)
    return libraries
  }))
}

export function useIconLookup() {
  const libraries = inject(key, null)
  return (library: string, name: string) => {
    const icons = libraries?.value.get(library)?.icons
    return icons && Object.hasOwn(icons, name) ? toRaw(icons[name]) : undefined
  }
}
