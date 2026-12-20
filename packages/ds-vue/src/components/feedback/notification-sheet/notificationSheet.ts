import type { InjectionKey } from 'vue'

export type NotificationSheetCloseReason = 'manual' | 'timeout' | 'backdrop' | 'escape'
export const closeNotificationSheet: InjectionKey<() => void> = Symbol('closeNotificationSheet')
