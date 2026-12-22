import type { EdgeRow } from './EdgeRow'
import type { NodeRow } from './NodeRow'

export interface GraphDiff {
  readonly nodes: readonly NodeRow[]
  readonly edges: readonly EdgeRow[]
}
