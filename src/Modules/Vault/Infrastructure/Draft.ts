import type { Fields } from './Fields'

export interface Draft {
  readonly kind: string
  readonly body: Fields
  readonly now: number
}
