import type { EntryStatus } from '../Domain/Setup/entryStatus'

export interface AppState {
  readonly isAvailable: boolean
  // Whether its config starts this copy of the app, another, or none.
  readonly status: EntryStatus | 'unknown'
}
