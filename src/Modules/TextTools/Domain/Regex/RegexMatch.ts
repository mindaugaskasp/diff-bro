import type { RegexGroup } from './RegexGroup'

export interface RegexMatch {
  readonly index: number
  readonly text: string
  readonly groups: readonly RegexGroup[]
}
