import type { ComputedRef, InjectionKey } from 'vue'

export type TabSize = 'md' | 'lg' | 'xl'
export const tabSizeKey: InjectionKey<ComputedRef<TabSize>> = Symbol('alma-tab-size')
