import type { LoadedSide } from './LoadedSide'

// Reading files, which main does. A closed picker and a declined load
// are null.
export interface FilePort {
  pick: (kind: string) => Promise<LoadedSide | null>
  // The paths of one dialog for both sides, already readable; none when closed.
  pickPair: () => Promise<readonly string[]>
  read: (path: string, isQuiet: boolean) => Promise<LoadedSide | null>
}
