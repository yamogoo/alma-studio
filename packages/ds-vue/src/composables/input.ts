import type { Ref } from 'vue'
export type InputHandle = { input?: HTMLInputElement; focus(): void; blur(): void; select(): void }
export function inputHandle(field: Ref<InputHandle | undefined>) {
  return {
    get input() {
      return field.value?.input
    },
    focus: () => field.value?.focus(),
    blur: () => field.value?.blur(),
    select: () => field.value?.select(),
  }
}
