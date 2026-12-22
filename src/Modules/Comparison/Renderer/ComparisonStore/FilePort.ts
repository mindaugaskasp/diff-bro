import type { LoadedSide } from './LoadedSide'

// Reading files, which main does. A closed picker and a declined load
// are null.
export interface FilePort {
  pick: (kind: string) => Promise<LoadedSide | null>
  read: (path: string, isQuiet: boolean) => Promise<LoadedSide | null>
}
