import type { AppState } from './AppState'

export interface Apps {
  readonly code: AppState
  // Null where Claude Desktop does not ship.
  readonly desktop: AppState | null
}
