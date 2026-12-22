export interface ShimStatus {
  readonly isInstalled: boolean
  readonly target: string
  readonly isOnPath: boolean
  // Installed, but no longer what would be written now.
  readonly isStale: boolean
}
