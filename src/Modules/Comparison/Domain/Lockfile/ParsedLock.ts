import type { LockPackage } from './LockPackage'

// A lockfile as the dependency set it describes, whatever it was written in.
export interface ParsedLock {
  readonly packages: LockPackage[]
  // The file says which packages were asked for.
  readonly hasDirectSplit: boolean
}
