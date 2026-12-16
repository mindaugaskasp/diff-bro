import type { Result } from '../../../../Shared/Kernel/Result'
import type { Comparable } from '../../Domain/Adapter/ComparisonAdapter'
import type { Lock } from '../../Domain/Lockfile/Lock'
import type { FormatHint } from '../../Domain/FormatHint/mergeFormatBanner'
import type { StructureDiff } from '../../Domain/Structure/TreeRow'
import type { ComparisonSnapshot, LoadedSide } from './ComparisonState'

// Reading files, which main does. A closed picker and a declined load
// are null.
export interface FilePort {
  pick: (kind: string) => Promise<LoadedSide | null>
  read: (path: string, isQuiet: boolean) => Promise<LoadedSide | null>
}

// Whether something left the app.
interface Left {
  readonly ok: boolean
}

// An export that main could not write where the person chose.
interface Exported extends Left {
  readonly isUnwritable?: boolean
}

// What leaves the app, through main. A copied file answers with the name
// it left under, or null.
export interface OutletPort {
  copyText: (text: string) => Promise<Left>
  copyFile: (name: string, content: string) => Promise<string | null>
  exportText: (asked: { text: string; format: string; name: string }) => Promise<Exported>
  patchFileName: (leftName: string) => string
}

// What reads a side as the kind of file it is.
export interface AdapterPort {
  // The kind a viewer compares it as, without reading it through.
  kindOf: (file: LoadedSide) => string
  comparableOf: (file: LoadedSide) => Comparable
  isSameContent: (file: LoadedSide, current: LoadedSide) => boolean
}

// The comparisons of two sides as what they are, bound to the app's
// parsers.
export interface SemanticPort {
  structuredFormat: (left: LoadedSide, right: LoadedSide) => string | null
  structureDiff: (...asked: [LoadedSide, LoadedSide, string | null]) => StructureDiff | null
  lockPair: (
    left: LoadedSide | null,
    right: LoadedSide | null
  ) => { left: Lock; right: Lock } | null
  delimiter: (left: LoadedSide, right: LoadedSide) => string | null
  // A side of delimited text as the sheets of a grid.
  gridOf: (file: LoadedSide | null, delimiter: string) => unknown[]
  detectLanguage: (text: string) => string
}

export interface FormatPort {
  hintOf: (file: LoadedSide | null, dismissed: unknown) => FormatHint | null
  pretty: (kind: FormatHint['kind'], text: string) => string
}

// The snippet library and the saved diffs, which other stores own.
export interface LibraryPort {
  importFromFile: () => Promise<Result<number, string>>
  // A snippet as a side to compare: 'secret' for a hidden one, null for
  // one the library does not hold.
  sourceOf: (id: string) => Promise<LoadedSide | 'secret' | null>
  keepClipboard: (text: string, language: string) => Promise<void>
  openSnippet: (id: string) => void
  savedDiff: (id: string) => Promise<ComparisonSnapshot | null>
}

export interface ComparisonStorePorts {
  readonly files: FilePort
  readonly outlet: OutletPort
  readonly adapters: AdapterPort
  readonly semantics: SemanticPort
  readonly formatter: FormatPort
  readonly library: LibraryPort
}
