import type { Result } from '../../../../Shared/Kernel/Result'
import type { ComparisonSnapshot } from './ComparisonSnapshot'
import type { LoadedSide } from './LoadedSide'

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
