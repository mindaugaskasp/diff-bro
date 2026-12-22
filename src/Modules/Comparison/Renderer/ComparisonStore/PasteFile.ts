import type { LoadedSide } from './LoadedSide'

// A file in a pasted side. One carried over from the comparison is kept
// whole, so it compares linked to its snippet or its place on disk.
export interface PasteFile extends LoadedSide {
  readonly isCarried?: boolean | undefined
}
