import type { TabSnapshot } from '../Tab/TabSnapshot'

export interface LiveDocument {
  readonly snapshot: TabSnapshot
  readonly ['diffSaved']: boolean
}
