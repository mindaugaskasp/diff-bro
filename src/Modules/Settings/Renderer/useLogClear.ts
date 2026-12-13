import { type ComputedRef, type Ref, computed, ref } from 'vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useArmedAction } from '../../../Shared/Ui/Control/useArmedAction'

const CLEARED_MS = 1500

export interface LogClear {
  readonly isArmed: Ref<boolean>
  readonly label: ComputedRef<string>
  readonly request: () => void
}

// Two presses: deleting the logs cannot be undone.
export function useLogClear(clear: () => Promise<void>): LogClear {
  const isCleared = ref(false)
  const run = async (): Promise<void> => {
    await clear()
    isCleared.value = true
    window.setTimeout(() => {
      isCleared.value = false
    }, CLEARED_MS)
  }
  const { armed, trigger } = useArmedAction(() => void run())
  const label = computed((): string => {
    if (isCleared.value) return t('logSettings.cleared')
    return armed.value ? t('logSettings.confirmClear') : t('logSettings.clearLogs')
  })
  return { isArmed: armed, label, request: trigger }
}
