import type { StoreDefinition } from 'pinia'
import type { LoadedSide } from '../ComparisonStore/ComparisonState'
import type { ComparisonStore } from '../ComparisonStore/ComparisonStore'

export interface PasteToComparePorts {
  readonly comparison: () => ComparisonStore
  readonly clipboard: {
    readText: () => Promise<string | null | undefined>
    files: () => Promise<readonly (LoadedSide | null)[]>
  }
}

export interface PasteToCompareState {
  // Which prompt is up: before the clipboard is read, or before a full
  // side is replaced.
  prompt: 'enter' | 'overwrite' | null
  // The clipboard's text, held between the two prompts.
  pendingText: string
}

export interface PasteToCompareActions {
  request: () => Promise<void>
  confirmEnter: () => Promise<void>
  confirmOverwrite: () => void
  cancel: () => void
}

export type PasteToCompareSelf = PasteToCompareState & PasteToCompareActions
export type PasteToCompareStoreDefinition = StoreDefinition<
  'pasteToCompare',
  PasteToCompareState,
  Record<string, never>,
  PasteToCompareActions
>
