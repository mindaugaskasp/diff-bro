import type { ComputedRef, Ref } from 'vue'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import type { ConvertTool } from './ConvertTool'
import type { useComposeSheet } from './useComposeSheet'

export interface Launcher {
  readonly query: Ref<string>
  readonly selected: Ref<number>
  readonly results: ComputedRef<QuickLookRow[]>
  readonly current: ComputedRef<QuickLookRow | null>
  readonly isToolsOpen: Ref<boolean>
  readonly convertTool: Ref<ConvertTool | null>
  readonly lastTool: Ref<ConvertTool | null>
  readonly compose: ReturnType<typeof useComposeSheet>
  readonly isClosing: Ref<boolean>
  readonly isCopied: ComputedRef<boolean>
  readonly copiedName: Ref<string>
  readonly copiedIndex: Ref<number>
  choose: (row: number) => void
  // A snippet in the main window; nothing for any other row.
  open: (row: number) => void
  openFromSheet: () => Promise<void>
  copy: (row: number) => Promise<void>
  dismiss: () => void
  exitConvert: () => void
  // A summons of the launcher.
  refresh: () => void
  onKeydown: (pressed: KeyboardEvent) => void
}
