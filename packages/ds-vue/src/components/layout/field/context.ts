import type { InjectionKey, Ref } from 'vue'
export const fieldLabelKey: InjectionKey<Readonly<Ref<string | undefined>>> = Symbol('fieldLabel')
