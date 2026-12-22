import type { Tolerance } from './Tolerance'

export interface DiffChoices {
  readonly tolerance?: Tolerance | null | undefined
  // Per sheet name: the display columns that name a row.
  readonly keyColumns?: ReadonlyMap<string, readonly number[]> | undefined
  readonly keyColumn?: number | undefined
  readonly maxProduct?: number | undefined
}
