import type { StoreDefinition } from 'pinia'
import type { Comparable } from '../../Domain/Adapter/ComparisonAdapter'
import type { ComparisonView } from '../../Domain/ViewOption/ComparisonView'
import type { Lock } from '../../Domain/Lockfile/Lock'
import type { FormatBanner, FormatHint } from '../../Domain/FormatHint/mergeFormatBanner'
import type { StructureDiff } from '../../Domain/Structure/TreeRow'
import type {
  ComparisonSnapshot,
  ComparisonState,
  LoadedSide,
  SideName,
  SideSource
} from './ComparisonState'

export interface SideReaders {
  isReady: () => boolean
  // Anything is on screen: it decides whether an imported diff may take
  // over.
  hasActive: () => boolean
  // Two sides whose diff found nothing.
  isIdentical: () => boolean
  // Each pasted side holds text or a file; whitespace is text, as the diff
  // shows it.
  canComparePasted: () => boolean
  canSave: () => boolean
  hasUnsavedWork: () => boolean
  // What is on screen came out of the vault.
  isSavedDiff: () => boolean
  leftComparable: () => Comparable | null
  rightComparable: () => Comparable | null
  isSpreadsheet: () => boolean
  isStreamed: () => boolean
  isStreamedPairReady: () => boolean
}

export interface ViewReaders {
  // The format both sides are, or null where a tree is not on offer.
  structuredFormat: () => string | null
  delimitedFormat: () => string | null
  canCompareStructure: () => boolean
  canCompareDiagram: () => boolean
  canCompareDeps: () => boolean
  structureLabelKey: () => string
  structureDiff: () => StructureDiff | null
  lockPair: () => { left: Lock; right: Lock } | null
  semanticKind: () => string | null
  // The viewer the comparison is read by.
  comparableKind: () => string
  // What the view options read.
  view: () => ComparisonView
  gridSheets: () => { left: unknown[]; right: unknown[] }
  leftFormatHint: () => FormatHint | null
  rightFormatHint: () => FormatHint | null
  formatBanner: () => FormatBanner | null
}

export interface LoadActions {
  pick: (side: SideName) => Promise<void>
  drop: (side: SideName, path: string) => Promise<void>
  receive: (side: SideName, file: LoadedSide | null | undefined) => void
  // Main has begun to read the file a side asked for.
  markReading: () => void
  place: (side: SideName, source: SideSource) => Promise<void>
  dropFiles: (sources: readonly SideSource[], targetSide?: SideName | null) => Promise<void>
  loadReplacement: (sources: readonly SideSource[]) => Promise<void>
}

export interface PromptActions {
  confirmReplace: () => Promise<void>
  replaceAfterSaving: () => void
  finishReplaceAfterSave: () => Promise<void>
  cancelReplace: () => void
  confirmPick: () => void
  pickAfterSaving: () => void
  finishPickAfterSave: () => void
  cancelPick: () => void
}

export interface PasteActions {
  comparePasted: () => void
  // The inputs, with the one loaded side kept and the other empty to type.
  compareWithText: () => void
  togglePasteMode: () => void
  receivePasteFile: (side: SideName, file: LoadedSide | null | undefined) => void
  pastePickFile: (side: SideName) => Promise<void>
  clearPasteFile: (side: SideName) => void
}

export interface ClipboardActions {
  // Whether the text found an empty place.
  pasteText: (text: string) => 'placed' | 'full'
  overwriteLeft: (text: string) => void
  blockFiles: (blockedFiles: readonly unknown[], message: string) => void
}

export interface DiskActions {
  refreshFromDisk: () => Promise<void>
  showDiskNotice: (text: string) => void
  dismissDiskNotice: () => void
  showNotice: (text: string) => void
  dismissCliBlocked: () => void
}

export interface KeepActions {
  markSaved: () => void
  markUnsaved: () => void
  finishSave: (isPasted: boolean, ttlHours?: number | null) => Promise<void>
  swap: () => void
  snapshot: () => ComparisonSnapshot
  restore: (payload: ComparisonSnapshot) => void
  clear: () => void
}

export interface FormatActions {
  formatSide: (side: SideName) => void
  formatBoth: () => void
  dismissFormatHint: (side: SideName) => void
  dismissFormatHints: (sides: readonly SideName[]) => void
}

export interface OutletActions {
  copyDiff: () => Promise<void>
  copyDiffAsFile: () => Promise<void>
  copySide: (side: SideName) => Promise<void>
  patchedSides: () => Promise<{ left: LoadedSide; right: LoadedSide } | null>
  exportDiff: () => Promise<void>
  // The changes of a grid as CSV text, and how many there are.
  exportChangeRegister: (register: {
    readonly count: number
    readonly text: string
  }) => Promise<void>
}

// A way of showing a comparison that the reader turns on or off.
export type ViewOption =
  'renderSideBySide' | 'semanticView' | 'ignoreTrimWhitespace' | 'diagramFocus'

// What a viewer tells the comparison of what it drew.
export interface DrawActions {
  // The lines added and removed, or null before there is a diff to count.
  showStats: (stats: ComparisonState['stats']) => void
  // What is on screen is now what was asked for: a picture waits for this.
  markDrawn: () => void
  // Whether a tree shows its unchanged rows too.
  showAllStructure: (isWhole: boolean) => void
  setViewOption: (option: ViewOption, isOn: boolean) => void
  stepChange: (delta: 1 | -1) => void
}

export interface LibraryActions {
  importSnippets: () => Promise<void>
  dropSnippets: (ids: readonly string[], targetSide?: SideName | null) => Promise<void>
  saveClipboardSnippet: (text: unknown) => Promise<void>
  openFromQuickLook: (payload: unknown) => Promise<void>
}

type ComparisonActions = SideReaders &
  ViewReaders &
  LoadActions &
  PromptActions &
  PasteActions &
  ClipboardActions &
  DiskActions &
  KeepActions &
  FormatActions &
  OutletActions &
  DrawActions &
  LibraryActions

type NoGetters = Record<string, never>

export type ComparisonSelf = ComparisonState & ComparisonActions
export type ComparisonStoreDefinition = StoreDefinition<
  'diff',
  ComparisonState,
  NoGetters,
  ComparisonActions
>
export type ComparisonStore = ReturnType<ComparisonStoreDefinition>
