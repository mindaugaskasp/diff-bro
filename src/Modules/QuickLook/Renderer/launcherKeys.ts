import type { ComputedRef, Ref } from 'vue'
import { useRowKeys } from '../../../Shared/Ui/Keyboard/useRowKeys'
import { isSelectableRow } from '../Domain/isSelectableRow'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import { toolsDrill } from './toolsDrill'

interface Keyed {
  readonly results: ComputedRef<QuickLookRow[]>
  readonly current: ComputedRef<QuickLookRow | null>
  readonly isToolsOpen: Ref<boolean>
  readonly isLibraryOpen: Ref<boolean>
  readonly selected: Ref<number>
  readonly toggleFold: (fold: 'tools' | 'library') => void
  readonly choose: (row: number) => void
  readonly open: (row: number) => void
  readonly copy: (row: number) => Promise<void>
  readonly startCompose: () => void
  readonly dismiss: () => void
}

// The launcher's keys over its rows, with the drill into the tools.
export function launcherKeys(keyed: Keyed): { onKeydown: (pressed: KeyboardEvent) => void } {
  const { results } = keyed
  return useRowKeys({
    count: () => results.value.length,
    selected: keyed.selected,
    onChoose: keyed.choose,
    onDismiss: keyed.dismiss,
    onCopy: (row) => void keyed.copy(row),
    onOpen: keyed.open,
    onNew: keyed.startCompose,
    isSelectable: (row) => isSelectableRow(results.value[row]),
    ...toolsDrill(keyed)
  })
}
