import type { SCOPES } from './scopes'

export type Scope = (typeof SCOPES)[number]

// What the user allowed. Every scope is off while the connection itself is.
export interface Grant {
  readonly isEnabled: boolean
  readonly scopes: Readonly<Record<Scope, boolean>>
}
