import type { Measurement } from './measurementOf.ts'
import type { Channel } from './Surface.ts'

export interface Finding extends Measurement {
  readonly theme: string
  readonly surface: string
  readonly what: string
  readonly floor: number
  readonly channel: Channel
}
