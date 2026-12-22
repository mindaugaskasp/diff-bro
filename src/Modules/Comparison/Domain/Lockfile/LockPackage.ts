// One package a lockfile pins. A name can be installed at more than one
// version at once.
export interface LockPackage {
  readonly name: string
  readonly version: string
  // The manifest asked for it; it did not merely come along.
  readonly isDirect: boolean
  readonly isDev: boolean
  readonly license: string
  readonly resolved: string
}
