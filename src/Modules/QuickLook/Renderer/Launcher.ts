import type { ComputedRef, Ref } from 'vue'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import type { ConvertTool } from './ConvertTool'
import type { DiscardGuard } from './useDiscardGuard'
import type { useComposeSheet } from './useComposeSheet'
import type { CopyCue } from './useLauncherHandoff'
import type { CardSizeState } from './CardSizeState'

export interface Launcher {
  readonly query: Ref<string>
  readonly selected: Ref<number>
  readonly results: ComputedRef<QuickLookRow[]>
  readonly current: ComputedRef<QuickLookRow | null>
  readonly isToolsOpen: Ref<boolean>
  readonly isLibraryOpen: Ref<boolean>
  readonly isLibraryUnreadable: Ref<boolean>
  readonly convertTool: Ref<ConvertTool | null>
  readonly lastTool: Ref<ConvertTool | null>
  readonly compose: ReturnType<typeof useComposeSheet>
  readonly card: CardSizeState
  readonly isDraftKept: Ref<boolean>
  readonly discardGuard: DiscardGuard
  readonly isClosing: Ref<boolean>
  readonly copyCue: Ref<CopyCue>
  readonly isCopied: ComputedRef<boolean>
  readonly copiedIndex: Ref<number>
  choose: (row: number) => void
  // A snippet in the main window; nothing for any other row.
  open: (row: number) => void
  openFromSheet: () => Promise<void>
  startCompose: () => void
  copy: (row: number) => Promise<void>
  take: (text: string, name: string) => Promise<void>
  keepAsSnippet: (content: string, language: string) => void
  dismiss: () => void
  exitConvert: () => void
  // A summons of the launcher.
  refresh: () => void
  onKeydown: (pressed: KeyboardEvent) => void
}
