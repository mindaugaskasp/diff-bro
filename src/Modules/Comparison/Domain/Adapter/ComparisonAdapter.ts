import type { Comparable } from './Comparable'
import type { LoadedFile } from './LoadedFile'
// Reads one kind of file. It turns a loaded file into what a viewer
// compares, and says what "unchanged on disk" means for that kind.
export interface ComparisonAdapter<TFile extends LoadedFile = LoadedFile> {
  readonly id: string
  // The kind of what it hands a viewer.
  readonly kind: string
  isMatch(file: TFile | null | undefined): boolean
  comparableOf(file: TFile): Comparable
  isSameContent(first: TFile | null | undefined, second: TFile | null | undefined): boolean
}
