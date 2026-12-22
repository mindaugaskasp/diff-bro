import type { Left } from './Left'

// An export that main could not write where the person chose.
export interface Exported extends Left {
  readonly isUnwritable?: boolean
}
